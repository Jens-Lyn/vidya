const fs = require("fs");
const path = require("path");
const { loadGameBank, categoryViolation } = require("./game-bank");
const { normalize } = require("./entry-pipeline");
const { bareKey, displayBare, letterLength, hasActualUmlaut, spellingRank, createLengthScorer, reverseUmlaut } = require("./scoring");
const { writeJsonAtomic } = require("./adapters/source-utils");

const SLUGS = ["b", "s", "lang", "der", "die", "das", "verben", "adjektive", "sch", "umlaut", "kompositum", "steigerung", "trennbar", "modalverb", "dativplural"];
const SEPARABLE_PREFIX = /^(an|auf|aus|bei|ein|mit|nach|vor|zu|zurueck|ab|fort|weiter|her|hin|los|weg|rum|zusammen)/;
const MODAL_VERBS = new Set(["koennen", "duerfen", "muessen", "sollen", "wollen", "moegen", "wissen"]);
const LATIN_SUFFIX = /(?:us|um|ae|am|arum|orum|ibus|os|is|es|io|or|ex|ix|ax|go|ma|a)$/;
const GERMAN_MEDICAL_SUFFIXES = ["itis", "osis", "ie", "ik", "ung", "heit", "keit", "schaft", "tät", "ion", "sion", "logie", "graphie", "skopie", "tomie", "plastik", "pathie", "phobie", "philie", "trophie", "ur", "ase", "mus", "ikum", "ium", "kum", "volumen", "zentrum", "reflex", "eurysma", "psis", "bus", "tor", "gam", "phanomen", "phänomen", "wachsum", "cortex", "kortex", "index", "asthma", "ävus", "avus", "stoma", "komplex", "dio", "logo", "tumor", "sor", "ror", "virus", "sinus", "bolus", "angina", "diabetes", "pruritus", "serum", "typhus", "zyklus", "diskus", "plexus", "illus", "this", "itex", "pathia", "rhexis", "ascites", "asthima"];
const SCORE_BANDS = {
  b: [[4, 10], [6, 15], [10, 30], [15, 60], [20, 85], [999, 100]],
  s: [[4, 10], [6, 15], [10, 30], [15, 60], [20, 85], [999, 100]],
  lang: [[20, 60], [25, 85], [999, 100]],
  der: [[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]],
  die: [[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]],
  das: [[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]],
  verben: [[5, 30], [12, 60], [16, 85], [999, 100]],
  adjektive: [[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]],
  sch: [[6, 15], [10, 30], [15, 60], [22, 85], [999, 100]],
  umlaut: [[5, 10], [7, 15], [10, 30], [14, 60], [20, 85], [999, 100]],
};
const LENGTH_SCORERS = Object.fromEntries(Object.entries(SCORE_BANDS).map(([slug, bands]) => [slug, createLengthScorer(bands)]));
const GENDER_SUFFIX_RULES = [
  ["phanomen", "das"], ["phänomen", "das"], ["wachsum", "das"], ["volumen", "das"], ["zentrum", "das"], ["eurysma", "das"], ["asthima", "das"], ["asthma", "das"], ["ikum", "das"], ["ium", "das"], ["kum", "das"], ["serum", "das"], ["stoma", "das"], ["dio", "das"], ["logo", "das"],
  ["schaft", "die"], ["heit", "die"], ["keit", "die"], ["ung", "die"], ["itis", "die"], ["osis", "die"], ["logie", "die"], ["graphie", "die"], ["skopie", "die"], ["tomie", "die"], ["plastik", "die"], ["pathie", "die"], ["pathia", "die"], ["phobie", "die"], ["philie", "die"], ["trophie", "die"], ["sion", "die"], ["tion", "die"], ["tät", "die"], ["psis", "die"], ["rhexis", "die"], ["angina", "die"], ["ion", "die"], ["ie", "die"], ["ik", "die"],
  ["reflex", "der"], ["komplex", "der"], ["cortex", "der"], ["kortex", "der"], ["index", "der"], ["typhus", "der"], ["zyklus", "der"], ["diskus", "der"], ["plexus", "der"], ["pruritus", "der"], ["ascites", "der"], ["illus", "der"], ["tumor", "der"], ["sinus", "der"], ["bolus", "der"], ["diabetes", "der"], ["mus", "der"], ["sor", "der"], ["ror", "der"], ["bus", "der"], ["ävus", "der"],
].sort((a, b) => b[0].length - a[0].length);

function readLines(file) {
  return fs.readFileSync(file, "utf8").split(/\r?\n/).map((line) => line.replace(/^﻿/, "").trim()).filter(Boolean);
}

function trainSuffixModel(entries, minLength, maxLength) {
  const suffixes = new Map();
  for (const [value, label] of entries) {
    const key = normalize(value);
    for (let length = minLength; length <= maxLength; length++) {
      if (key.length < length) continue;
      const suffix = key.slice(-length);
      if (!suffixes.has(suffix)) suffixes.set(suffix, new Map());
      const counts = suffixes.get(suffix);
      counts.set(label, (counts.get(label) || 0) + 1);
    }
  }
  return { suffixes, minLength, maxLength };
}

function predictSuffix(model, value, fallback, minSupport, dominance) {
  const key = normalize(value);
  for (let length = model.maxLength; length >= model.minLength; length--) {
    if (key.length < length) continue;
    const counts = model.suffixes.get(key.slice(-length));
    if (!counts) continue;
    const support = [...counts.values()].reduce((sum, count) => sum + count, 0);
    const [label, count] = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    const share = count / support;
    if (support >= minSupport && share >= dominance) return { label, evidence: { suffix: key.slice(-length), suffixLength: length, support, dominance: share } };
  }
  return { label: fallback, evidence: null };
}

function createClassifier(root) {
  const nounEntries = [];
  const knownNouns = new Set();
  for (const line of readLines(path.join(root, "src", "substantive.csv"))) {
    const parts = line.split(",");
    const article = parts[parts.length - 1].trim();
    if (!["der", "die", "das"].includes(article)) continue;
    const display = parts.slice(0, -1).join(",").trim();
    nounEntries.push([display, article]);
    knownNouns.add(normalize(display));
  }
  const posEntries = [
    ...readLines(path.join(root, "src", "adjektive.csv")).filter((value) => /^\p{Ll}/u.test(value)).map((value) => [value, "adjektive"]),
    ...readLines(path.join(root, "src", "verben.csv")).filter((value) => /^\p{Ll}/u.test(value)).map((value) => [value, "verben"]),
  ];
  return {
    genderModel: trainSuffixModel(nounEntries, 3, 10),
    posModel: trainSuffixModel(posEntries, 2, 8),
    knownNouns,
    knownVerbs: new Set(readLines(path.join(root, "src", "verben.csv")).map(normalize)),
    positiveAdjectives: new Set(readLines(path.join(root, "src", "adjektive.csv")).map(normalize)),
    approvedComparatives: new Set(readLines(path.join(root, "src", "derivation-exceptions.csv")).map((line) => line.split(",").map((part) => part.trim())).filter((parts) => parts[2] === "comparative").map((parts) => normalize(parts[1]))),
  };
}

function collectAbbreviations(lines) {
  const abbreviations = new Set();
  for (const raw of lines) {
    if (!/\d|\.|^[A-ZÄÖÜ]{2,}$/.test(raw)) continue;
    for (const token of raw.match(/[A-ZÄÖÜ]{2,}/g) || []) abbreviations.add(token.toLowerCase());
  }
  return abbreviations;
}

function caseKind(value) {
  if (/^\p{Lu}$/u.test(value)) return "initial";
  if (/^\p{Lu}\p{Ll}+$/u.test(value)) return "capitalized";
  if (/^\p{Ll}+$/u.test(value)) return "lowercase";
  return "other";
}

function isNounLike(form) {
  return /^\p{Lu}/u.test(form) || form.split("-").slice(1).some((segment) => /^\p{Lu}/u.test(segment));
}

function cleanRow(raw, abbreviations, germanForms = new Set()) {
  let form = raw.trim().normalize("NFC");
  let label = null;
  const labeled = form.match(/^(.*?)\s+\*?\s*(m|f|nt|n|adj|v|pl)\.?$/);
  if (labeled) {
    form = labeled[1];
    label = labeled[2];
  }
  form = form.replace(/[*!]/g, "").trim();
  if (form.includes("/")) {
    const parts = form.split("/");
    const syllabified = !/\s/.test(form) && form !== "m/nt" && parts.every((part) => /^\p{L}+$/u.test(part)) && parts.some((part) => part.length <= 3);
    if (!syllabified) return { rejection: /\s/.test(form) ? "multiword" : "alternative-or-formatting" };
    form = parts.join("");
  }
  if (!form) return { rejection: "empty" };
  if (/\d/.test(form)) return { rejection: "abbreviation" };
  if (/,/.test(form)) return { rejection: "multi-form" };
  if (/\s/.test(form)) return { rejection: "multiword" };
  if (/\./.test(form)) return { rejection: "abbreviation" };
  if (/^-|-$/.test(form)) return { rejection: "affix" };
  if (!/^\p{L}+(?:-\p{L}+)*$/u.test(form)) return { rejection: "formatting" };
  if (form.length < 2) return { rejection: "abbreviation" };
  const segments = form.split("-");
  const kinds = segments.map(caseKind);
  if (kinds.some((kind) => kind === "other")) return { rejection: "abbreviation" };
  if (segments.length > 1 && kinds.every((kind) => kind === "initial")) return { rejection: "abbreviation" };
  if (segments.some((segment) => segment.length > 1 && abbreviations.has(segment.toLowerCase()))) return { rejection: "abbreviation" };
  const lower = form.toLowerCase();
  const lastSegment = segments[segments.length - 1].toLowerCase();
  const germanMedical = GERMAN_MEDICAL_SUFFIXES.some((suffix) => lastSegment.endsWith(suffix));
  if (isNounLike(form) && !germanMedical && !germanForms.has(normalize(form)) && LATIN_SUFFIX.test(lastSegment)) return { rejection: "direct-latin", lower };
  return { form, label, lower };
}

function predictGender(form, classifier) {
  const key = normalize(form);
  if ((key.endsWith("men") || key.endsWith("ieren")) && classifier.knownVerbs.has(key)) return { label: "das", evidence: { rule: "nominalized-verb" } };
  const lower = form.toLowerCase();
  const rule = GENDER_SUFFIX_RULES.find(([suffix]) => lower.endsWith(suffix));
  if (rule) return { label: rule[1], evidence: { rule: "suffix", suffix: rule[0] } };
  return predictSuffix(classifier.genderModel, form, null, 5, 0.9);
}

function classifyForm(cleaned, classifier) {
  const { form, label } = cleaned;
  if (["m", "f", "nt", "n", "pl"].includes(label)) {
    return { pos: "noun", gender: label === "m" ? "der" : label === "f" || label === "pl" ? "die" : "das", plural: label === "pl", posEvidence: "explicit", genderEvidence: "explicit" };
  }
  if (label === "adj") return { pos: "adjective", gender: null, plural: false, posEvidence: "explicit", genderEvidence: null };
  if (label === "v") return { pos: "verb", gender: null, plural: false, posEvidence: "explicit", genderEvidence: null };
  if (!isNounLike(form)) {
    const prediction = predictSuffix(classifier.posModel, form, cleaned.lower.endsWith("en") ? "verben" : "adjektive", 5, 0.8);
    return { pos: prediction.label === "verben" ? "verb" : "adjective", gender: null, plural: false, posEvidence: prediction.evidence || "default", genderEvidence: null };
  }
  const prediction = predictGender(form, classifier);
  return { pos: "noun", gender: prediction.label, plural: false, posEvidence: "capitalization", genderEvidence: prediction.evidence };
}

function isCompound(form, key, classifier) {
  if (form.includes("-")) return form.split("-").every((segment) => normalize(segment).length >= 3);
  for (let index = 3; index <= key.length - 3; index++) {
    if (classifier.knownNouns.has(key.slice(0, index)) && classifier.knownNouns.has(key.slice(index))) return true;
  }
  return false;
}

function zipfToPoints(zipf) {
  if (zipf >= 6.5) return 10;
  if (zipf >= 5.5) return 15;
  if (zipf >= 4.5) return 30;
  if (zipf >= 3.75) return 60;
  if (zipf >= 2.75) return 85;
  return 100;
}

function createScoring(root) {
  const frequency = JSON.parse(fs.readFileSync(path.join(root, "src", "freq-de.json"), "utf8"));
  const common = new Set(readLines(path.join(root, "src", "common-words.csv")).map(normalize));
  return function score(slug, key, display) {
    const bare = bareKey(key);
    const umlaut = reverseUmlaut(bare);
    if (common.has(bare) || common.has(umlaut)) return 10;
    const values = [frequency[bare], umlaut === bare ? undefined : frequency[umlaut]].filter((value) => value !== undefined);
    if (values.length) return zipfToPoints(Math.max(...values));
    if (LENGTH_SCORERS[slug]) return LENGTH_SCORERS[slug](key, display);
    const text = displayBare(key, display);
    if (slug === "kompositum") return letterLength(text) <= 12 ? 30 : letterLength(text) <= 18 ? 60 : 85;
    if (slug === "modalverb") return 15;
    if (slug === "dativplural") return 60;
    return 30;
  };
}

function isComparative(cleaned, classifier) {
  const lower = cleaned.lower;
  if (lower === "mehr" || classifier.approvedComparatives.has(normalize(cleaned.form))) return true;
  if (!lower.endsWith("er")) return false;
  const stem = lower.slice(0, -2);
  const unumlauted = stem.replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u");
  return classifier.positiveAdjectives.has(normalize(stem)) || classifier.positiveAdjectives.has(normalize(unumlauted));
}

function placementsFor(cleaned, classification, classifier) {
  const { form } = cleaned;
  const key = normalize(form);
  const placements = [];
  const add = (slug, display = form) => placements.push({ slug, display });
  if (key.startsWith("b")) add("b");
  if (key.startsWith("s")) add("s");
  if (key.includes("sch")) add("sch");
  if (letterLength(displayBare(key, form)) > 15) add("lang");
  if (hasActualUmlaut(form)) add("umlaut");
  if (classification.pos === "adjective") {
    add("adjektive");
    if (isComparative(cleaned, classifier)) add("steigerung");
  } else if (classification.pos === "verb") {
    if (key.endsWith("n")) {
      add("verben");
      if ((classification.posEvidence === "explicit" || cleaned.lower.endsWith("ieren")) && SEPARABLE_PREFIX.test(key) && key.length <= 16) add("trennbar");
      if (MODAL_VERBS.has(key)) add("modalverb");
    }
  } else {
    if (classification.gender) add(classification.gender, classification.gender + " " + form);
    if (isCompound(form, key, classifier)) add("kompositum");
  }
  return placements;
}

function candidateRank(candidate) {
  return [spellingRank(candidate.display), candidate.explicit ? 1 : 0, -candidate.sourceRow];
}

function compareCandidateRank(a, b) {
  const left = candidateRank(a);
  const right = candidateRank(b);
  for (let index = 0; index < left.length; index++) {
    if (left[index] !== right[index]) return left[index] - right[index];
  }
  return 0;
}

function planImport(lines, options = {}) {
  const root = options.root || __dirname;
  const bank = options.bank || loadGameBank(root);
  const classifier = options.classifier || createClassifier(root);
  const score = options.score || createScoring(root);
  const categories = new Map(bank.categories.map((category) => [category.slug, category]));
  const abbreviations = collectAbbreviations(lines);
  const candidates = new Map();
  const rejected = [];
  const unplaced = [];
  const existingSamples = [];
  const rejectionCounts = {};
  const classificationCounts = {};
  const existingBySlug = {};
  const violationCounts = {};
  let existingPlacements = 0;
  let duplicatePlacements = 0;
  let unplacedForms = 0;
  const importedFormKeys = new Set();
  const existingOnlyFormKeys = new Set();

  lines.forEach((raw, index) => {
    const sourceRow = index + 1;
    const cleaned = cleanRow(raw, abbreviations, classifier.knownNouns);
    if (cleaned.rejection) {
      rejectionCounts[cleaned.rejection] = (rejectionCounts[cleaned.rejection] || 0) + 1;
      rejected.push({ sourceRow, raw, reason: cleaned.rejection });
      return;
    }
    const classification = classifyForm(cleaned, classifier);
    const evidence = classification.pos === "noun" ? classification.genderEvidence : classification.posEvidence;
    const evidenceKey = typeof evidence === "string" ? evidence : evidence ? "suffix" : "unknown";
    const classKey = classification.pos + ":" + (classification.gender || "unknown") + ":" + evidenceKey;
    classificationCounts[classKey] = (classificationCounts[classKey] || 0) + 1;
    const placements = placementsFor(cleaned, classification, classifier);
    let accepted = false;
    let existing = false;
    let violated = false;
    for (const placement of placements) {
      const key = normalize(placement.display);
      const violation = categoryViolation(placement.slug, key, placement.display);
      if (violation) {
        violated = true;
        violationCounts[placement.slug] = (violationCounts[placement.slug] || 0) + 1;
        continue;
      }
      const category = categories.get(placement.slug);
      if (!category) throw new Error("Unknown category: " + placement.slug);
      if (Object.hasOwn(category.parsed.answers, key) || Object.hasOwn(category.parsed.aliases, key)) {
        existing = true;
        existingPlacements++;
        existingBySlug[placement.slug] = (existingBySlug[placement.slug] || 0) + 1;
        if (existingSamples.length < 200) existingSamples.push({ sourceRow, raw, slug: placement.slug, key });
        continue;
      }
      accepted = true;
      const id = placement.slug + "\u0000" + key;
      const candidate = {
        slug: placement.slug,
        display: placement.display,
        key,
        points: score(placement.slug, key, placement.display),
        sourceRow,
        sourceRows: [sourceRow],
        pos: classification.pos,
        gender: classification.gender,
        posEvidence: classification.posEvidence,
        genderEvidence: classification.genderEvidence,
        explicit: Boolean(cleaned.label),
      };
      const previous = candidates.get(id);
      if (previous) {
        duplicatePlacements++;
        candidate.sourceRows = [...new Set([...previous.sourceRows, sourceRow])].sort((a, b) => a - b);
        if (compareCandidateRank(candidate, previous) > 0) candidates.set(id, candidate);
        else previous.sourceRows = candidate.sourceRows;
      } else {
        candidates.set(id, candidate);
      }
    }
    const formKey = normalize(cleaned.form);
    if (accepted) importedFormKeys.add(formKey);
    else if (existing) existingOnlyFormKeys.add(formKey);
    else {
      unplacedForms++;
      unplaced.push({ sourceRow, raw, form: cleaned.form, reason: violated ? "category-violation" : placements.length ? "existing-or-duplicate" : "no-compatible-category", pos: classification.pos, gender: classification.gender });
    }
  });

  const entries = [...candidates.values()].sort((a, b) => SLUGS.indexOf(a.slug) - SLUGS.indexOf(b.slug) || a.key.localeCompare(b.key));
  const bySlug = {};
  const tiers = {};
  for (const entry of entries) {
    bySlug[entry.slug] = (bySlug[entry.slug] || 0) + 1;
    tiers[entry.points] = (tiers[entry.points] || 0) + 1;
  }
  const manualCsv = "slug,display,points\n" + entries.map((entry) => entry.slug + "," + entry.display + "," + entry.points).join("\n") + (entries.length ? "\n" : "");
  const summary = {
    rows: lines.length,
    rejectedRows: rejected.length,
    rejectionCounts,
    classificationCounts,
    importedForms: importedFormKeys.size,
    existingOnlyForms: existingOnlyFormKeys.size,
    unplacedForms,
    newPlacements: entries.length,
    bySlug,
    tiers,
    existingPlacements,
    existingBySlug,
    duplicatePlacements,
    violationCounts,
  };
  return { report: { summary, entries, rejected, unplaced, existingSamples }, manualCsv };
}

function main(argv) {
  const args = [...argv];
  const forceIndex = args.indexOf("--force");
  const force = forceIndex >= 0;
  if (force) args.splice(forceIndex, 1);
  const writeIndex = args.indexOf("--write");
  let writePath = null;
  if (writeIndex >= 0) {
    writePath = args[writeIndex + 1];
    args.splice(writeIndex, 2);
  }
  const [input, reportPath] = args;
  if (!input || !reportPath || args.length > 2 || (writeIndex >= 0 && !writePath)) throw new Error("Usage: node medizin-import.js <Medizin.txt> <report.json> [--write deutsch-dive-v2/src/manual-entries.csv] [--force]");
  const resolvedInput = path.resolve(input);
  const resolvedReport = path.resolve(reportPath);
  if (resolvedInput === resolvedReport) throw new Error("Report must differ from input");
  if (path.extname(resolvedReport).toLowerCase() !== ".json") throw new Error("Report must use a .json extension");
  const contentDirectories = [path.join(__dirname, "src"), path.join(__dirname, "data")];
  if (contentDirectories.some((directory) => resolvedReport === directory || resolvedReport.startsWith(directory + path.sep))) throw new Error("Report cannot be inside game-content directories");
  let expected = null;
  if (writePath) {
    expected = path.join(__dirname, "src", "manual-entries.csv");
    if (path.resolve(writePath) !== expected) throw new Error("Manual entries can only be written to " + expected);
    if (resolvedReport === expected) throw new Error("Report must differ from manual entries");
    if (fs.existsSync(expected) && !force) throw new Error("Manual entries already exist; refusing to overwrite without --force");
  }
  const result = planImport(readLines(resolvedInput), { root: __dirname });
  if (expected && result.report.summary.newPlacements === 0 && fs.existsSync(expected)) {
    const existing = fs.readFileSync(expected, "utf8").trim();
    if (existing && existing !== "slug,display,points") throw new Error("Refusing to replace non-empty manual entries with an empty plan");
  }
  writeJsonAtomic(resolvedReport, result.report);
  if (expected) {
    const temporary = expected + ".tmp";
    fs.writeFileSync(temporary, result.manualCsv);
    fs.renameSync(temporary, expected);
  }
  console.log(JSON.stringify(result.report.summary, null, 2));
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { SLUGS, cleanRow, collectAbbreviations, classifyForm, createClassifier, createScoring, isComparative, isCompound, isNounLike, main, placementsFor, planImport, predictGender, predictSuffix, trainSuffixModel };
