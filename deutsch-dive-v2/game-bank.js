const fs = require("fs");
const path = require("path");
const { normalize } = require("./entry-pipeline");
const { bareKey, displayBare, letterLength, hasActualUmlaut, showFor } = require("./scoring");
const core = require("./game-core");
const { reviewSourceConflicts } = require("./source-conflicts");

const POINT_VALUES = Object.freeze([10, 15, 30, 60, 85, 100]);
const ARTICLE_BY_SLUG = Object.freeze({ der: "der", die: "die", das: "das" });
const MODAL_VERBS = new Set(["koennen", "duerfen", "muessen", "sollen", "wollen", "moegen", "wissen"]);
const SEPARABLE_PREFIX = /^(an|auf|aus|bei|ein|mit|nach|vor|zu|zurueck|ab|fort|weiter|her|hin|los|weg|rum|zusammen)/;
const PREPOSITIONS = new Set(["an", "auf", "bei", "fuer", "in", "mit", "nach", "ueber", "um", "von", "vor", "zu"]);

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function reverseUmlaut(value) {
  return value.replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü");
}

function displayFor(prompt, key) {
  return showFor(prompt, key);
}

function serializePrompt(prompt) {
  return "window.PROMPTS=window.PROMPTS||[];window.PROMPTS.push(" + JSON.stringify(prompt) + ");\n";
}

function serializeManifest(manifest) {
  return "window.DD_MANIFEST = " + JSON.stringify(manifest) + ";\n";
}

function readManifest(root) {
  const file = path.join(root, "data", "manifest.js");
  const source = fs.readFileSync(file, "utf8");
  const match = source.match(/^window\.DD_MANIFEST = ([\s\S]*);\r?\n?$/);
  if (!match) throw new Error("Invalid generated manifest format: " + file);
  const manifest = JSON.parse(match[1]);
  if (!Array.isArray(manifest)) throw new Error("Manifest must be an array: " + file);
  return manifest;
}

function readPrompt(root, slug) {
  const file = path.join(root, "data", slug + ".js");
  const source = fs.readFileSync(file, "utf8");
  const match = source.match(/^window\.PROMPTS=window\.PROMPTS\|\|\[\];window\.PROMPTS\.push\(([\s\S]*)\);\r?\n?$/);
  if (!match) throw new Error("Invalid generated prompt format: " + file);
  const prompt = JSON.parse(match[1]);
  if (!prompt || Array.isArray(prompt) || typeof prompt !== "object") throw new Error("Prompt must be an object: " + file);
  return prompt;
}

function parsePrompt(prompt) {
  const issues = [];
  const packEntries = [];
  const packAnswers = Object.create(null);
  const answers = Object.create(null);
  const compressedEntries = [];
  const compressed = new Set();
  const aliasEntries = [];
  const aliases = Object.create(null);
  const issue = (code, message, key) => issues.push({ code, message, ...(key === undefined ? {} : { key }) });

  for (const pair of typeof prompt.pack === "string" && prompt.pack ? prompt.pack.split("|") : []) {
    if (!pair) {
      issue("empty-pack-pair", "Empty answer pair");
      continue;
    }
    const index = pair.lastIndexOf(":");
    if (index <= 0 || index === pair.length - 1) {
      issue("malformed-pack-pair", "Malformed answer pair: " + pair);
      continue;
    }
    const key = pair.slice(0, index);
    const rawPoints = pair.slice(index + 1);
    const points = Number(rawPoints);
    const entry = { key, points, rawPoints };
    packEntries.push(entry);
    if (hasOwn(packAnswers, key)) issue("duplicate-pack-key", "Duplicate answer key: " + key, key);
    packAnswers[key] = points;
    answers[key] = points;
  }

  for (const [head, list] of Object.entries(prompt.compounds || {})) {
    if (typeof list !== "string") {
      issue("malformed-compound-list", "Compound list must be a string: " + head, head);
      continue;
    }
    for (const part of list.split(",")) {
      const first = part.indexOf(":");
      const last = part.lastIndexOf(":");
      if (first <= 0 || last <= first || last === part.length - 1) {
        issue("malformed-compound-part", "Malformed compound part: " + part, head);
        continue;
      }
      const key = head + part.slice(0, first) + part.slice(first + 1, last);
      const rawPoints = part.slice(last + 1);
      const points = Number(rawPoints);
      const entry = { key, points, rawPoints, head, part };
      compressedEntries.push(entry);
      if (compressed.has(key)) issue("duplicate-compound-key", "Duplicate compound key: " + key, key);
      compressed.add(key);
      answers[key] = points;
    }
  }

  for (const pair of typeof prompt.aliasPack === "string" && prompt.aliasPack ? prompt.aliasPack.split("|") : []) {
    if (!pair) {
      issue("empty-alias-pair", "Empty alias pair");
      continue;
    }
    const index = pair.lastIndexOf(":");
    if (index <= 0 || index === pair.length - 1) {
      issue("malformed-alias-pair", "Malformed alias pair: " + pair);
      continue;
    }
    const alias = pair.slice(0, index);
    const target = pair.slice(index + 1);
    aliasEntries.push({ alias, target });
    if (hasOwn(aliases, alias)) issue("duplicate-alias", "Duplicate alias: " + alias, alias);
    aliases[alias] = target;
  }

  return { packEntries, packAnswers, answers, compressedEntries, compressed, aliasEntries, aliases, issues };
}

function loadGameBank(root) {
  const projectRoot = root || __dirname;
  const manifest = readManifest(projectRoot);
  const files = fs.readdirSync(path.join(projectRoot, "data"))
    .filter((file) => file.endsWith(".js") && !["manifest.js", "campaign.js"].includes(file))
    .sort();
  const categories = manifest.map((manifestEntry, index) => {
    const slug = manifestEntry && typeof manifestEntry.slug === "string" ? manifestEntry.slug : "index-" + index;
    if (!/^[a-z0-9-]+$/.test(slug)) throw new Error("Invalid category slug in manifest: " + slug);
    const prompt = readPrompt(projectRoot, slug);
    return { slug, manifestEntry, prompt, parsed: parsePrompt(prompt) };
  });
  return { root: projectRoot, manifest, files, categories };
}

function categoryViolation(slug, key, display) {
  if (slug === "b" && !key.startsWith("b")) return "Answer does not begin with b";
  if (slug === "s" && !key.startsWith("s")) return "Answer does not begin with s";
  if (slug === "sch" && !key.includes("sch")) return "Answer does not contain sch";
  if (slug === "lang" && letterLength(displayBare(key, display)) <= 15) return "Answer has at most 15 letters";
  if (slug === "umlaut" && !hasActualUmlaut(display)) return "Display form has no actual umlaut";
  if (ARTICLE_BY_SLUG[slug] && !key.startsWith(ARTICLE_BY_SLUG[slug] + " ")) return "Answer has the wrong or missing article";
  if (slug === "dativplural" && (!key.startsWith("den ") || !bareKey(key).endsWith("n"))) return "Dativ plural must use den and end in -n";
  if (slug === "reflexiv" && !key.startsWith("sich ")) return "Reflexive answer must begin with sich";
  if (slug === "trennbar" && !SEPARABLE_PREFIX.test(key)) return "Answer has no recognized separable prefix";
  if (slug === "modalverb" && !MODAL_VERBS.has(key)) return "Answer is not in the approved modal-verb set";
  if (slug === "verben" && !key.endsWith("n")) return "Verb answer is not an infinitive ending in -n";
  if (slug === "kompositum" && letterLength(displayBare(key, display)) < 6) return "Compound is too short";
  if (slug === "steigerung" && !key.startsWith("am ") && !key.endsWith("er") && key !== "mehr") return "Answer is not a recognized comparative or superlative form";
  if (slug === "verbpraep") {
    if (/(^|\s)sie(\s|$)/.test(key)) return "Verb-preposition answer contains the formal pronoun Sie";
    const words = key.split(" ");
    if (words.length < 2 || !words.some((word) => PREPOSITIONS.has(word))) return "Answer has no recognized verb preposition";
  }
  return null;
}

function validateGameBank(root) {
  const projectRoot = root || __dirname;
  const issues = [];
  const add = (severity, code, message, slug, key, details) => issues.push({
    severity,
    code,
    message,
    ...(slug === undefined ? {} : { slug }),
    ...(key === undefined ? {} : { key }),
    ...(details === undefined ? {} : { details }),
  });
  let bank;
  try {
    bank = loadGameBank(projectRoot);
  } catch (error) {
    add("error", "bank-load", error.message);
    return { ok: false, issues, errors: issues, warnings: [], summary: { errors: 1, warnings: 0 } };
  }

  const slugs = new Set();
  const texts = new Set();
  const expectedFiles = new Set();
  for (const entry of bank.manifest) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      add("error", "manifest-entry", "Manifest entry must be an object");
      continue;
    }
    const { slug, text, count, aliases } = entry;
    if (typeof slug !== "string" || !/^[a-z0-9-]+$/.test(slug)) add("error", "manifest-slug", "Invalid category slug", slug);
    else if (slugs.has(slug)) add("error", "duplicate-manifest-slug", "Duplicate category slug: " + slug, slug);
    else slugs.add(slug);
    if (typeof text !== "string" || !text.trim()) add("error", "manifest-text", "Missing prompt text", slug);
    else if (texts.has(text)) add("error", "duplicate-prompt-text", "Duplicate prompt text: " + text, slug);
    else texts.add(text);
    if (!Number.isInteger(count) || count < 0) add("error", "manifest-count", "Invalid manifest count", slug);
    if (aliases !== undefined && (!Number.isInteger(aliases) || aliases < 0)) add("error", "manifest-aliases", "Invalid manifest alias count", slug);
    if (typeof slug === "string" && /^[a-z0-9-]+$/.test(slug)) expectedFiles.add(slug + ".js");
  }
  for (const file of bank.files) {
    if (!expectedFiles.has(file)) add("error", "unexpected-data-file", "Data file is absent from the manifest: " + file);
  }
  for (const file of expectedFiles) {
    if (!bank.files.includes(file)) add("error", "missing-data-file", "Manifest data file is missing: " + file);
  }

  const totals = { categories: bank.categories.length, answers: 0, aliases: 0, tiers: Object.fromEntries(POINT_VALUES.map((points) => [points, 0])) };
  for (const category of bank.categories) {
    const { slug, manifestEntry, prompt, parsed } = category;
    for (const issue of parsed.issues) add("error", issue.code, issue.message, slug, issue.key);
    if (!prompt || typeof prompt.text !== "string" || !prompt.text.trim()) add("error", "prompt-text", "Missing prompt text", slug);
    if (prompt.text !== manifestEntry.text) add("error", "prompt-text-mismatch", "Prompt text differs from manifest", slug);
    if (prompt.caps !== undefined && typeof prompt.caps !== "boolean") add("error", "prompt-caps", "caps must be boolean", slug);
    if (prompt.article !== undefined && !["der", "die", "das"].includes(prompt.article)) add("error", "prompt-article", "Invalid prompt article", slug);
    if (ARTICLE_BY_SLUG[slug] && prompt.article !== ARTICLE_BY_SLUG[slug]) add("error", "prompt-article-mismatch", "Prompt article does not match category", slug);
    if (typeof prompt.pack !== "string") add("error", "missing-pack", "Prompt pack must be a string", slug);
    if (prompt.aliasPack !== undefined && typeof prompt.aliasPack !== "string") add("error", "alias-pack-type", "aliasPack must be a string", slug);
    if (prompt.compounds !== undefined && (!prompt.compounds || Array.isArray(prompt.compounds) || typeof prompt.compounds !== "object")) add("error", "compounds-type", "compounds must be an object", slug);
    if (prompt.show !== undefined && (!prompt.show || Array.isArray(prompt.show) || typeof prompt.show !== "object")) add("error", "show-type", "show must be an object", slug);

    const answerKeys = Object.keys(parsed.answers);
    totals.answers += answerKeys.length;
    totals.aliases += parsed.aliasEntries.length;
    if (answerKeys.length === 0) add("error", "empty-category", "Category has no answers", slug);
    if (answerKeys.length < core.PROMPTS_PER_DAY) add("warning", "small-category", "Category has fewer than seven answers", slug, undefined, { count: answerKeys.length });
    if (manifestEntry.count !== answerKeys.length) add("error", "count-mismatch", "Manifest count " + manifestEntry.count + " does not match " + answerKeys.length, slug);
    if ((manifestEntry.aliases || 0) !== parsed.aliasEntries.length) add("error", "alias-count-mismatch", "Manifest alias count does not match aliasPack", slug);

    const normalizedKeys = new Map();
    for (const entry of parsed.packEntries) {
      const { key, points, rawPoints } = entry;
      const normalized = normalize(key);
      if (normalizedKeys.has(normalized) && normalizedKeys.get(normalized) !== key) {
        add("error", "normalized-key-collision", "Canonical keys collide after normalization: " + normalizedKeys.get(normalized) + " and " + key, slug, key);
      } else {
        normalizedKeys.set(normalized, key);
      }
      if (!key || key !== key.trim() || key !== normalize(key)) add("error", "non-normalized-key", "Answer key is not normalized: " + key, slug, key);
      if (key.normalize("NFC") !== key) add("error", "non-nfc-key", "Answer key is not NFC normalized", slug, key);
      if (/[|,:\u0000-\u001f]/.test(key)) add("error", "unsafe-key", "Answer key contains a reserved delimiter or control character", slug, key);
      if (!/^\d+$/.test(rawPoints) || !POINT_VALUES.includes(points)) add("error", "invalid-points", "Invalid point value: " + rawPoints, slug, key);
      else totals.tiers[points] += 1;
      const violation = categoryViolation(slug, key, displayFor(prompt, key));
      if (violation) add("error", "category-violation", violation, slug, key);
    }

    for (const entry of parsed.compressedEntries) {
      const { key, points, rawPoints } = entry;
      if (!hasOwn(parsed.packAnswers, key)) add("error", "compound-not-in-pack", "Compound answer is missing from pack", slug, key);
      else if (parsed.packAnswers[key] !== points) add("error", "compound-score-mismatch", "Compound and pack scores differ", slug, key, { pack: parsed.packAnswers[key], compound: points });
      if (!/^\d+$/.test(rawPoints) || !POINT_VALUES.includes(points)) add("error", "invalid-compound-points", "Invalid compound point value: " + rawPoints, slug, key);
      if (key.includes(",")) add("error", "unsafe-compound-key", "Compound key contains a comma", slug, key);
    }

    for (const entry of parsed.aliasEntries) {
      const { alias, target } = entry;
      if (!alias || alias !== normalize(alias)) add("error", "non-normalized-alias", "Alias is not normalized: " + alias, slug, alias);
      if (!target || target !== normalize(target)) add("error", "non-normalized-alias-target", "Alias target is not normalized: " + target, slug, alias);
      if (/[|,:\u0000-\u001f]/.test(alias) || /[|,:\u0000-\u001f]/.test(target)) add("error", "unsafe-alias", "Alias contains a reserved delimiter or control character", slug, alias);
      if (hasOwn(parsed.answers, alias)) add("error", "alias-answer-collision", "Alias is also a canonical answer", slug, alias);
      if (!hasOwn(parsed.answers, target)) add("error", "missing-alias-target", "Alias target is missing: " + target, slug, alias);
      if (hasOwn(parsed.aliases, target)) add("error", "alias-chain", "Alias target is another alias: " + target, slug, alias);
      if (alias === target) add("error", "alias-cycle", "Alias points to itself", slug, alias);
    }

    for (const [key, show] of Object.entries(prompt.show || {})) {
      if (!hasOwn(parsed.answers, key)) add("error", "orphan-show", "Display form has no canonical answer", slug, key);
      if (typeof show !== "string" || !show.trim() || /[\u0000-\u001f]/.test(show)) add("error", "invalid-show", "Invalid display form", slug, key);
      else if (normalize(show) !== key) add("error", "show-key-mismatch", "Display form normalizes to a different key: " + show, slug, key);
    }

    if (prompt.gem !== undefined) {
      if (typeof prompt.gem !== "string" || !hasOwn(parsed.answers, prompt.gem)) add("error", "missing-gem", "Gem target is missing", slug, prompt.gem);
      else if (parsed.answers[prompt.gem] !== 100) add("error", "gem-points", "Gem must have 100 points", slug, prompt.gem);
      if (manifestEntry.gem !== prompt.gem) add("error", "gem-manifest-mismatch", "Gem differs from manifest", slug, prompt.gem);
    } else if (manifestEntry.gem !== undefined) {
      add("error", "gem-manifest-mismatch", "Manifest names a gem absent from the prompt", slug, manifestEntry.gem);
    }
  }

  for (const conflict of reviewSourceConflicts(projectRoot)) {
    if (!conflict.quarantined) {
      add("error", "unreviewed-source-conflict", "Source spellings collide after normalization: " + conflict.variants.join(" / "), conflict.file, conflict.key, { requiredExclusions: conflict.requiredExclusions });
    }
  }

  const errors = issues.filter((issue) => issue.severity === "error");
  const warnings = issues.filter((issue) => issue.severity === "warning");
  return { ok: errors.length === 0, issues, errors, warnings, summary: { ...totals, errors: errors.length, warnings: warnings.length } };
}

module.exports = {
  POINT_VALUES,
  ARTICLE_BY_SLUG,
  hasOwn,
  reverseUmlaut,
  displayFor,
  serializePrompt,
  serializeManifest,
  readManifest,
  readPrompt,
  parsePrompt,
  loadGameBank,
  categoryViolation,
  validateGameBank,
};
