// Build script: regenerates data/*.js from src/*.csv plus the existing
// answer banks (so hand-added entries are preserved). Run: node build.js
const fs = require("fs");
const path = require("path");
const { applyAliasMap, approvedGemKey, normalize, reviewedPoints } = require("./entry-pipeline");
const { bareKey, displayBare, letterLength, createLengthScorer, hasActualUmlaut, spellingRank, preferredDisplay, displayForm, showFor } = require("./scoring");
const { categoryViolation } = require("./game-bank");
const { readManualEntries, groupManualEntries } = require("./manual-entries");
const CAMPAIGN = require("./campaign");
const { loadCampaignSource } = require("./campaign-source");

const SRC = path.join(__dirname, "src");
const DATA = path.join(__dirname, "data");
const REVIEW_FILE = path.join(SRC, "entry-reviews.json");
const ENTRY_REVIEWS = fs.existsSync(REVIEW_FILE) ? JSON.parse(fs.readFileSync(REVIEW_FILE, "utf8")) : {};

function readCsvLines(file) {
  return fs.readFileSync(path.join(SRC, file), "utf8").split(/\r?\n/).map((l) => l.replace(/^﻿/, "").trim()).filter(Boolean);
}

function reverseUmlaut(s) {
  return s.replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü");
}

function capitalizeWord(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function lowerFirstWord(value) {
  return value.charAt(0).toLowerCase() + value.slice(1);
}

// --- Real rarity from actual German word frequencies ---
// src/freq-de.json maps lowercase word -> zipf (log10 occurrences per billion),
// derived from the OpenSubtitles 2018 German top-50k list (FrequencyWords,
// CC BY-SA 4.0) — the same corpus family the `wordfreq` library defaults to.
const FREQ = JSON.parse(fs.readFileSync(path.join(SRC, "freq-de.json"), "utf8"));
// Curated ultra-common words (subtitle corpus undercounts spoken/food words
// like "döner"): force them to the lowest tier regardless of corpus zipf.
const COMMON = new Set(readCsvLines("common-words.csv").map(normalize));
function freqZipf(n) {
  const bare = bareKey(n);
  const uml = reverseUmlaut(bare);
  const zs = [FREQ[bare], uml !== bare ? FREQ[uml] : undefined].filter((z) => z !== undefined);
  return zs.length ? Math.max(...zs) : null;
}
function zipfToPoints(z) {
  if (z >= 6.5) return 10;
  if (z >= 5.5) return 15;
  if (z >= 4.5) return 30;
  if (z >= 3.75) return 60;
  if (z >= 2.75) return 85;
  return 100;
}
function withFreq(fallback) {
  return (n, display) => {
    const bare = bareKey(n);
    if (COMMON.has(bare) || COMMON.has(reverseUmlaut(bare))) return 10;
    const z = freqZipf(n);
    return z === null ? fallback(bare, displayBare(n, display)) : zipfToPoints(z);
  };
}

// Generic length-based scorer: [maxLen, points] bands, last band = fallback
const lenBands = (b) => createLengthScorer(b);

const CATEGORIES = [
  { slug: "tiere", text: "Nenne ein deutsches Tier!", caps: true, csv: "tiere.csv", score: lenBands([[5, 15], [10, 30], [14, 60], [20, 85], [999, 100]]) },
  { slug: "obst", text: "Nenne ein deutsches Obst!", caps: true, csv: "obst.csv", score: lenBands([[6, 15], [11, 30], [18, 60], [24, 85], [999, 100]]) },
  { slug: "b", text: "Nenne ein deutsches Wort, das mit „B“ beginnt!", master: true, filter: (n) => n.startsWith("b"), score: lenBands([[4, 10], [6, 15], [10, 30], [15, 60], [20, 85], [999, 100]]) },
  { slug: "s", text: "Nenne ein deutsches Wort, das mit „S“ beginnt!", master: true, filter: (n) => n.startsWith("s"), score: lenBands([[4, 10], [6, 15], [10, 30], [15, 60], [20, 85], [999, 100]]) },
  { slug: "lang", text: "Nenne ein langes Wort (länger als 15 Buchstaben)", caps: true, master: true, filter: (n, display) => letterLength(displayBare(n, display)) > 15, score: lenBands([[20, 60], [25, 85], [999, 100]]) },
  { slug: "der", text: "Nenne ein deutsches Nomen mit dem Artikel „der“!", article: "der", csv: "substantive.csv", csvArticle: true, score: lenBands([[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]]) },
  { slug: "die", text: "Nenne ein deutsches Nomen mit dem Artikel „die“!", article: "die", csv: "substantive.csv", csvArticle: true, score: lenBands([[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]]) },
  { slug: "das", text: "Nenne ein deutsches Nomen mit dem Artikel „das“!", article: "das", csv: "substantive.csv", csvArticle: true, score: lenBands([[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]]) },
  { slug: "personen", text: "Nenne eine deutsche Person!", caps: true, csv: "personen.csv", score: (n, display) => { const text = display || n; const p = text.split(" ").length; if (p >= 4) return letterLength(text) > 30 ? 100 : 85; if (p === 3) return letterLength(text) > 26 ? 85 : 60; if (letterLength(text) <= 14) return 30; if (letterLength(text) <= 22) return 60; return 85; } },
  { slug: "staedte", text: "Nenne eine deutsche Stadt!", caps: true, csv: "staedte.csv", score: (n, display) => { const text = display || n; if (text.includes("-")) return letterLength(text) > 18 ? 100 : 85; if (letterLength(text) <= 4) return 85; if (letterLength(text) > 16) return 85; if (letterLength(text) > 8) return 60; return 30; } },
  { slug: "lebensmittel", text: "Deutsche Gerichte und Lebensmittel", caps: true, csv: "lebensmittel.csv", score: lenBands([[6, 15], [11, 30], [18, 60], [24, 85], [999, 100]]) },
  { slug: "verben", text: "Nenne ein deutsches Verb im Infinitiv!", csv: "verben.csv", score: lenBands([[5, 30], [12, 60], [16, 85], [999, 100]]), generateParticiples: true },
  { slug: "adjektive", text: "Nenne ein deutsches Adjektiv!", csv: "adjektive.csv", score: lenBands([[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]]) },
  { slug: "sch", text: "Nenne ein deutsches Wort mit „sch“!", master: true, filter: (n) => n.includes("sch"), score: lenBands([[6, 15], [10, 30], [15, 60], [22, 85], [999, 100]]) },
  { slug: "umlaut", text: "Nenne ein deutsches Wort mit Umlaut (ä, ö oder ü)!", master: true, filter: (n, display) => hasActualUmlaut(display), score: lenBands([[5, 10], [7, 15], [10, 30], [14, 60], [20, 85], [999, 100]]) },
  { slug: "kompositum", text: "Nenne ein zusammengesetztes deutsches Wort (Kompositum)!" },
  { slug: "steigerung", text: "Nenne eine Steigerungsform eines Adjektivs (Komparativ/Superlativ)!" },
  { slug: "trennbar", text: "Nenne ein trennbares Verb!" },
  { slug: "modalverb", text: "Nenne ein deutsches Modalverb!" },
  { slug: "reflexiv", text: "Nenne ein reflexives Verb (z. B. „sich freuen“)!" },
  { slug: "verbpraep", text: "Nenne ein Verb mit Präposition (z. B. „warten auf“)!" },
  { slug: "dativplural", text: "Nenne ein Nomen im Dativ Plural mit -n (z. B. „den Kindern“)!" },
];
const manualEntries = readManualEntries(__dirname, new Set(CATEGORIES.map((category) => category.slug)));
const manualBySlug = groupManualEntries(manualEntries);

// Load existing banks as base so regeneration never loses hand-added entries.
// Base = data/*.js if present, else legacy data.js.
function parsePack(p) {
  if (p.pack && !p.answers) {
    p.answers = {};
    for (const pair of p.pack.split("|")) {
      const i = pair.lastIndexOf(":");
      if (i > 0) p.answers[pair.slice(0, i)] = parseInt(pair.slice(i + 1), 10);
    }
    delete p.pack;
  }
  if (p.aliasPack) {
    p.aliases = p.aliases || {};
    for (const pair of p.aliasPack.split("|")) {
      const i = pair.lastIndexOf(":");
      if (i > 0) p.aliases[pair.slice(0, i)] = pair.slice(i + 1);
    }
    delete p.aliasPack;
  }
  if (p.compounds) {
    p.answers = p.answers || {};
    for (const [head, list] of Object.entries(p.compounds)) {
      for (const part of list.split(",")) {
        const i = part.indexOf(":");
        const j = part.lastIndexOf(":");
        if (i > 0 && j > i) p.answers[head + part.slice(0, i) + part.slice(i + 1, j)] = parseInt(part.slice(j + 1), 10);
      }
    }
    delete p.compounds;
  }
}

function loadBase() {
  const dataDir = path.join(__dirname, "data");
  if (fs.existsSync(dataDir)) {
    const files = fs.readdirSync(dataDir).filter((f) => f.endsWith(".js") && !["vault.js", "manifest.js", "campaign.js"].includes(f));
    if (files.length > 0) {
      const sandbox = { window: {} };
      for (const f of files) {
        const code = fs.readFileSync(path.join(dataDir, f), "utf8");
        new Function("window", code)(sandbox.window);
      }
      const list = sandbox.window.PROMPTS || null;
      if (list) for (const p of list) parsePack(p);
      return list;
    }
  }
  const oldData = path.join(__dirname, "data.js");
  if (fs.existsSync(oldData)) {
    const src = fs.readFileSync(oldData, "utf8");
    const s = src.indexOf("var PROMPTS = [");
    const e = src.indexOf("];", s) + 2;
    return eval(src.slice(s, e).replace("var PROMPTS =", ""));
  }
  return null;
}

function canonicalBaseKey(slug, key) {
  const normalized = normalize(key);
  if (slug === "dativplural" && normalized.startsWith("die ")) return "den " + normalized.slice(4);
  return normalized;
}

function needsCanonicalMigration(cat, old) {
  if (cat.slug === "dativplural") return true;
  const keys = [
    ...Object.keys(old.answers || {}),
    ...Object.keys(old.aliases || {}),
    ...Object.values(old.aliases || {}),
  ];
  return keys.some((key) => key !== normalize(key));
}

function canonicalBasePrompt(cat, old) {
  const answers = {};
  const aliases = {};
  const show = {};
  for (const [rawKey, points] of Object.entries(old.answers || {})) {
    const key = canonicalBaseKey(cat.slug, rawKey);
    if (Object.prototype.hasOwnProperty.call(answers, key) && answers[key] !== points && !cat.score) {
      throw new Error("Conflicting preserved scores in " + cat.slug + ": " + key);
    }
    answers[key] = Object.prototype.hasOwnProperty.call(answers, key) ? Math.max(answers[key], points) : points;
    const preserved = old.show && typeof old.show[rawKey] === "string" ? old.show[rawKey] : displayForm(rawKey);
    const candidate = cat.slug === "dativplural" ? preserved.replace(/^(der|die|das|den)\s+/i, "den ") : preserved;
    show[key] = preferredDisplay(key, [show[key], candidate]);
  }
  for (const [rawAlias, rawTarget] of Object.entries(old.aliases || {})) {
    const alias = canonicalBaseKey(cat.slug, rawAlias);
    const target = canonicalBaseKey(cat.slug, rawTarget);
    if (alias === target) continue;
    if (Object.prototype.hasOwnProperty.call(aliases, alias) && aliases[alias] !== target) {
      throw new Error("Conflicting preserved aliases in " + cat.slug + ": " + alias);
    }
    aliases[alias] = target;
  }
  return { answers, aliases, show };
}

const base = loadBase();
fs.mkdirSync(DATA, { recursive: true });

// Duden rules (Die Grammatik, pp. 665-674): weak verbs form Partizip II as
// ge- + stem + -t (-et after t/d stems); verbs with unstressed prefixes
// (be-, ver-, er-, ent-, ...) and -ieren verbs get no ge-. Strong verbs
// need Ablaut and are NOT generated here (handled by runtime stem-match).
const INSEPARABLE = /^(be|ver|er|ent|emp|zer|miss|durch|über|unter|wider|voll|ge)/;
function participleOf(inf) {
  if (inf.endsWith("ieren")) return inf.slice(0, -3) + "t"; // gratulieren -> gratuliert
  const stem = inf.replace(/(en|n)$/, "");
  if (stem.length < 3) return null;
  if (INSEPARABLE.test(inf)) {
    return stem + (/^(.*[td])$/.test(stem) ? "et" : "t"); // bereisen -> bereist
  }
  return "ge" + stem + (/^(.*[td])$/.test(stem) ? "et" : "t"); // schulen -> geschult
}

// --- Plural generation (Duden pp. 703-712, rules E1-E9 + umlaut) ---
// Exceptions are curated in src/plural-exceptions.csv (singular,plural).
// Plural article is always "die" regardless of gender (Duden §1214).
function loadPluralExceptions() {
  const map = {};
  for (const line of readCsvLines("plural-exceptions.csv")) {
    const parts = line.split(",");
    if (parts.length < 2) continue;
    map[normalize(parts[0].trim())] = parts.slice(1).join(",").trim();
  }
  return map;
}

function hasUncuratedEDeletion(noun, article, exceptions) {
  const n = normalize(noun);
  return (article === "der" || article === "das") && !exceptions[n] && /e(l|n|r)$/.test(n);
}

function pluralOf(noun, article, exceptions) {
  const n = normalize(noun);
  if (exceptions[n]) return exceptions[n];
  if (article === "die") return noun.replace(/e$/, "") + "en"; // E2/E4 fem -> -en
  if (/[aeiou]$/.test(n) && !n.endsWith("e")) return noun + "s"; // E5 -> -s
  if (n.endsWith("e")) return noun.slice(0, -1) + "en"; // E4 -> -en
  if (hasUncuratedEDeletion(noun, article, exceptions)) return null;
  return noun + "e"; // E1 default masc/neut -> -e (umlaut cases in exceptions)
}

function buildPlurals() {
  const exceptions = loadPluralExceptions();
  const out = [];
  const seenP = new Set();
  for (const line of readCsvLines("substantive.csv")) {
    const parts = line.split(",");
    if (parts.length < 2) continue;
    const noun = parts.slice(0, -1).join(",").trim();
    const art = parts[parts.length - 1].trim().toLowerCase();
    if (!["der", "die", "das"].includes(art)) continue;
    const plural = pluralOf(noun, art, exceptions);
    if (!plural) continue;
    const key = normalize("die " + plural);
    if (seenP.has(key)) continue;
    seenP.add(key);
    const show = "die " + plural;
    const score = freqScoreOr(key, (bare, text) => letterLength(text) <= 9 ? 15 : 30, show);
    out.push({ key, show, score });
  }
  return out;
}

let grandTotal = 0;
const manifest = [];
const builtBanks = new Map();
const pluralEntries = buildPlurals();

// --- Item 7: Komposita detection (split nouns into two known nouns) ---
function buildKomposita() {
  const nouns = readCsvLines("substantive.csv").map((line) => {
    const parts = line.split(",");
    const show = parts.slice(0, -1).join(",").trim();
    return { key: normalize(show), show };
  }).filter((item) => item.key.length >= 5);
  const known = new Set(nouns.map((item) => item.key));
  const out = [];
  const seenC = new Set();
  for (const item of nouns) {
    const n = item.key;
    for (let i = 3; i <= n.length - 3; i++) {
      const a = n.slice(0, i);
      const b = n.slice(i);
      if (known.has(a) && known.has(b) && !seenC.has(n)) {
        seenC.add(n);
        const score = freqScoreOr(n, (bare, text) => letterLength(text) <= 12 ? 30 : letterLength(text) <= 18 ? 60 : 85, item.show);
        out.push({ key: n, show: item.show, score, priority: true });
        break;
      }
    }
    if (out.length >= 6000) break;
  }
  return out;
}

// --- Item 8: Derivations (regular suffixes only; umlaut cases excluded) ---
function loadDerivationExceptions() {
  const map = { heit: {}, comparative: {}, superlative: {} };
  for (const line of readCsvLines("derivation-exceptions.csv")) {
    const parts = line.split(",");
    if (parts.length < 3 || parts[0] === "adj") continue;
    const adj = normalize(parts[0].trim());
    map[parts[2].trim()] && (map[parts[2].trim()][adj] = parts[1].trim());
  }
  return map;
}

function buildDerivations() {
  const exc = loadDerivationExceptions();
  const adj = readCsvLines("adjektive.csv").map((display) => ({ display, a: normalize(display) })).filter((item) => item.a.length >= 3);
  const verbs = readCsvLines("verben.csv").map((display) => ({ display, a: normalize(display) })).filter((item) => item.a.length >= 5);
  const heit = [];
  const lich = [];
  const ung = [];
  const seenH = new Set(), seenL = new Set(), seenU = new Set();
  for (const item of adj) {
    const { a, display } = item;
    if (/e$/.test(a)) continue;
    const h = exc.heit[a] || display + (/[dt]$/.test(a) ? "keit" : "heit");
    const hKey = normalize("die " + h);
    if (!seenH.has(hKey)) {
      seenH.add(hKey);
      heit.push({ key: hKey, show: "die " + h[0].toUpperCase() + h.slice(1), score: freqScoreOr(hKey, 30), priority: true });
    }
    const l = display + "lich";
    const lKey = normalize(l);
    if (!seenL.has(lKey)) {
      seenL.add(lKey);
      lich.push({ key: lKey, show: l, score: freqScoreOr(lKey, 30, l), priority: true });
    }
  }
  for (const item of verbs) {
    const stem = item.a.replace(/(en|n)$/, "");
    if (stem.length < 4) continue;
    const displayStem = item.display.replace(/(en|n)$/, "");
    const u = displayStem + "ung";
    const uKey = normalize("die " + u);
    if (!seenU.has(uKey)) {
      seenU.add(uKey);
      ung.push({ key: uKey, show: "die " + u[0].toUpperCase() + u.slice(1), score: freqScoreOr(uKey, 30, u), priority: true });
    }
  }
  return { heit, lich, ung };
}

// --- Item 9: Komparation (regular -er / am -sten, umlaut via exceptions) ---
function buildKomparation() {
  const exc = loadDerivationExceptions();
  const adj = readCsvLines("adjektive.csv").map((display) => ({ display, a: normalize(display) })).filter((item) => item.a.length >= 3 && !/e$/.test(item.a));
  const comp = [];
  const sup = [];
  const seenC = new Set(), seenS = new Set();
  for (const item of adj) {
    const { a, display } = item;
    const c = exc.comparative[a] || display + "er";
    const cKey = normalize(c);
    if (!seenC.has(cKey) && cKey.length <= 16) {
      seenC.add(cKey);
      comp.push({ key: cKey, show: c, score: freqScoreOr(cKey, 30, c), priority: true });
    }
    const s = exc.superlative[a] || "am " + display + "sten";
    const sKey = normalize(s);
    if (!seenS.has(sKey) && sKey.length <= 20) {
      seenS.add(sKey);
      sup.push({ key: sKey, show: s, score: freqScoreOr(sKey, 60, s), priority: true });
    }
  }
  return { comp, sup };
}

// --- Item 10: verb subcategories ---
const MODALVERBEN = ["können", "dürfen", "müssen", "sollen", "wollen", "mögen", "wissen"];
const REFLEXIV = ["sich freuen", "sich ärgern", "sich interessieren", "sich verlieben", "sich beeilen", "sich entspannen", "sich erinnern", "sich unterhalten", "sich waschen", "sich anziehen", "sich setzen", "sich legen", "sich fühlen", "sich streiten", "sich beschweren", "sich erkälten", "sich langweilen", "sich schämen", "sich wundern", "sich vorbereiten", "sich duschen", "sich rasieren", "sich kammen", "sich schminken", "sich bewegen", "sich ändern"];
const VERB_PRAEP = ["warten auf", "denken an", "glauben an", "sich interessieren für", "sprechen über", "sprechen mit", "fragen nach", "suchen nach", "sich freuen auf", "sich freuen über", "sich ärgern über", "sich kümmern um", "sich beschweren über", "träumen von", "erzählen von", "erzählen über", "telefonieren mit", "schreiben an", "lesen über", "diskutieren über", "sich unterhalten über", "sich streiten über", "sich verlieben in", "sich verliebt sein in", "achten auf", "sich bedanken für", "bitten um", "danken für", "sich entschuldigen für", "gratulieren zu", "helfen bei", "sich beschäftigen mit", "sich bewerben um", "sich bewerben bei", "teilnehmen an", "zweifeln an", "sich gewöhnen an", "sich erinnern an", "sich vorbereiten auf", "sich konzentrieren auf", "sich verlassen auf"];
function buildVerbSubcats() {
  const verbs = readCsvLines("verben.csv").map((display) => ({ display, a: normalize(display) }));
  const TRENNPRAEFIX = /^(an|auf|aus|bei|ein|mit|nach|vor|zu|zurück|ab|fort|weiter|her|hin|los|weg|rum|zusammen)/;
  const trennbar = verbs.filter((item) => TRENNPRAEFIX.test(item.a) && item.a.length <= 16).slice(0, 4000)
    .map((item) => ({ key: item.a, show: item.display, score: freqScoreOr(item.a, 30, item.display), priority: true }));
  const modal = MODALVERBEN.map((v) => ({ key: normalize(v), show: v, score: freqScoreOr(normalize(v), 15), priority: true }));
  const reflexiv = REFLEXIV.map((v) => ({ key: normalize(v), show: v, score: freqScoreOr(normalize(v), 30), priority: true }));
  const praep = VERB_PRAEP.map((v) => ({ key: normalize(v), show: v, score: freqScoreOr(normalize(v), 30), priority: true }));
  return { trennbar, modal, reflexiv, praep };
}

// --- Item 11: Dativ-Plural -n (Duden §6.5, p. 720) ---
function buildDativPlural() {
  const out = [];
  const seenD = new Set();
  for (const p of pluralEntries) {
    const bare = p.show.replace(/^die /, "");
    if (/[ns]$/i.test(bare)) continue; // no extra -n after -n/-s
    const d = bare + "n";
    const key = normalize("den " + d);
    if (seenD.has(key)) continue;
    seenD.add(key);
    out.push({ key, show: "den " + d, score: freqScoreOr(key, 60), priority: true });
  }
  return out;
}

function legacyEDeletionKeys() {
  const exceptions = loadPluralExceptions();
  const keys = { die: new Set(), dativplural: new Set(), umlaut: new Set() };
  for (const line of readCsvLines("substantive.csv")) {
    const parts = line.split(",");
    if (parts.length < 2) continue;
    const noun = parts.slice(0, -1).join(",").trim();
    const article = parts[parts.length - 1].trim().toLowerCase();
    if (!hasUncuratedEDeletion(noun, article, exceptions)) continue;
    const plural = noun.replace(/e(l|n|r)$/, "$1");
    keys.die.add(normalize("die " + plural));
    keys.umlaut.add(normalize(plural));
    if (!/[ns]$/i.test(plural)) keys.dativplural.add(normalize("den " + plural + "n"));
  }
  return keys;
}

// --- Master wordlist: union of every word source, used to derive the
// letter/umlaut/sch/long-word categories so one noun lands in 5 banks ---
function buildMaster() {
  const forms = new Map();
  const add = (raw) => {
    const key = normalize(raw);
    if (!key) return;
    const previous = forms.get(key);
    if (previous === undefined || spellingRank(raw) > spellingRank(previous)) forms.set(key, raw);
  };
  const addBare = (f) => {
    for (const line of readCsvLines(f)) add(line);
  };
  for (const f of ["verben.csv", "adjektive.csv", "tiere.csv", "obst.csv", "personen.csv", "staedte.csv", "lebensmittel.csv", "b.csv", "s.csv", "sch.csv", "umlaut.csv", "lang.csv"]) {
    try { addBare(f); } catch (e) {}
  }
  for (const line of readCsvLines("substantive.csv")) {
    const parts = line.split(",");
    if (parts.length < 2) continue;
    add(parts.slice(0, -1).join(",").trim());
  }
  return [...forms].map(([key, show]) => ({ key, show }));
}

// --- Agent nouns (der Lehrer <- lehren) and diminutives (das Hündchen) ---
function freqScoreOr(key, fallback, display) {
  const bare = bareKey(key);
  if (COMMON.has(bare) || COMMON.has(reverseUmlaut(bare))) return 10;
  const z = freqZipf(key);
  return z === null ? (typeof fallback === "function" ? fallback(bare, displayBare(key, display)) : fallback) : zipfToPoints(z);
}
function buildAgentNouns() {
  const out = [];
  const seen = new Set();
  for (const item of readCsvLines("verben.csv").map((display) => ({ display, a: normalize(display) }))) {
    const stem = item.a.replace(/(en|n)$/, "");
    if (stem.length < 3) continue;
    const noun = stem + "er";
    const key = normalize("der " + noun);
    if (seen.has(key)) continue;
    seen.add(key);
    const displayNoun = item.display.replace(/(en|n)$/, "") + "er";
    const show = "der " + capitalizeWord(displayNoun);
    out.push({ key, show, score: freqScoreOr(key, 30, show), priority: true });
    if (out.length >= 5000) break;
  }
  return out;
}
function buildDiminutives() {
  const out = [];
  const seen = new Set();
  for (const l of readCsvLines("substantive.csv")) {
    const parts = l.split(",");
    if (parts.length < 2) continue;
    const displayNoun = parts.slice(0, -1).join(",").trim();
    const noun = normalize(displayNoun);
    if (noun.length < 3 || noun.length > 18) continue;
    const suffixes = /l$|er$/.test(noun) ? ["chen", "lein"] : ["chen"];
    for (const suf of suffixes) {
      const key = normalize("das " + noun + suf);
      if (seen.has(key)) continue;
      seen.add(key);
      const show = "das " + capitalizeWord(displayNoun + suf);
      out.push({ key, show, score: freqScoreOr(key, 30, show), priority: true });
    }
    if (out.length >= 8000) break;
  }
  return out;
}

const masterList = buildMaster();
const agentNouns = buildAgentNouns();
const diminutives = buildDiminutives();

// --- Compound nouns (Duden Komposition): modifier + Fugen-s/es + head ---
// Heads are curated productive nouns; modifiers come from the master list
// (most frequent first). Stored stem-compressed: {head: "fugen:mod:pts,..."}
// and expanded at load time to keep data files small.
const COMPOUND_HEADS = [
  ["Sicherheit", "die"], ["Verkehr", "der"], ["Umwelt", "die"], ["Klima", "das"],
  ["Gesundheit", "die"], ["Bildung", "die"], ["Versicherung", "die"], ["Verwaltung", "die"],
  ["Arbeit", "die"], ["Wohnung", "die"], ["Straße", "die"], ["Schule", "die"],
  ["Universität", "die"], ["Regierung", "die"], ["Polizei", "die"], ["Feuerwehr", "die"],
  ["Landwirtschaft", "die"], ["Industrie", "die"], ["Technik", "die"], ["Wirtschaft", "die"],
  ["Kultur", "die"], ["Sport", "der"], ["Tourismus", "der"], ["Handel", "der"],
  ["Bank", "die"], ["Recht", "das"], ["Gesetz", "das"], ["Vertrag", "der"],
  ["Gericht", "das"], ["Medizin", "die"], ["Forschung", "die"], ["Technologie", "die"],
  ["Unterricht", "der"], ["Militär", "das"], ["Energie", "die"], ["Wasser", "das"],
  ["Luft", "die"], ["Haus", "das"],
];
function fugenFor(mod) {
  return /s$|ss$|x$|z$/.test(mod) ? "es" : "s";
}
function buildCompounds() {
  const nounDisplays = new Map();
  for (const line of readCsvLines("substantive.csv")) {
    const parts = line.split(",");
    if (parts.length < 2) continue;
    const display = parts.slice(0, -1).join(",").trim();
    const key = normalize(display);
    if (key && (!nounDisplays.has(key) || spellingRank(display) > spellingRank(nounDisplays.get(key)))) nounDisplays.set(key, display);
  }
  const mods = [...nounDisplays]
    .map(([w, display]) => ({ w, display, z: freqZipf(w) }))
    .filter((item) => item.w.length >= 4 && item.w.length <= 12)
    .sort((a, b) => (b.z === null ? -1 : b.z) - (a.z === null ? -1 : a.z))
    .slice(0, 250);
  const out = {};
  const displays = new Map();
  for (const [headRaw, article] of COMPOUND_HEADS) {
    const h = normalize(headRaw);
    const hz = freqZipf(h);
    const parts = [];
    for (const item of mods) {
      if (item.w === h) continue;
      const fugen = fugenFor(item.w);
      const comp = h + fugen + item.w;
      if (comp.length <= 15) continue;
      const pts = hz === null
        ? (comp.length <= 20 ? 60 : comp.length <= 26 ? 85 : 100)
        : zipfToPoints(hz - 1);
      const display = article + " " + headRaw + fugen + lowerFirstWord(item.display);
      if (normalize(display) !== article + " " + comp) throw new Error("Compound display does not match key: " + display);
      displays.set(article + " " + comp, display);
      parts.push(fugen + ":" + item.w + ":" + pts);
      if (parts.length >= 200) break;
    }
    if (parts.length > 0) out[article + " " + h] = parts.join(",");
  }
  return { out, displays };
}
const compoundBuild = buildCompounds();
const compounds = compoundBuild.out;
const compoundDisplays = compoundBuild.displays;
console.log("master=" + masterList.length + " agentNouns=" + agentNouns.length + " diminutives=" + diminutives.length + " compoundHeads=" + Object.keys(compounds).length);
const komposita = buildKomposita();
const deriv = buildDerivations();
const kompar = buildKomparation();
const verbcats = buildVerbSubcats();
const dativPlural = buildDativPlural();
const GENERATED_BY_SLUG = {
  kompositum: komposita,
  steigerung: [...kompar.comp, ...kompar.sup],
  trennbar: verbcats.trennbar,
  modalverb: verbcats.modal,
  reflexiv: verbcats.reflexiv,
  verbpraep: verbcats.praep,
  dativplural: dativPlural,
};
// --- Adjective declension ( Deklination): base + common endings,
// comparative -er, superlative -st- / am ..sten (with umlaut where usual) ---
const ADJ_ENDINGS = ["", "e", "en", "er", "es", "em"];
function umlautStem(s) {
  const umlauts = { a: "ä", o: "ö", u: "ü" };
  return s.replace(/(?<![aeiouäöü])([aou])([^aeiouyäöü]|$)/g, (match, vowel, suffix) => umlauts[vowel] + suffix);
}
// Suppletive comparative/superlative stems (gut -> besser/best, ...)
const SUPPLETIVE = { gut: ["besser", "best"], viel: ["mehr", "meist"], gern: ["lieber", "liebst"], hoch: ["hoeher", "hoechst"], nah: ["naeher", "naechst"] };
function buildAdjectiveForms() {
  const out = [];
  const seen = new Set();
  const adjectives = readCsvLines("adjektive.csv")
    .map((display) => ({ display, a: normalize(display) }))
    .filter((item) => item.a && item.a.length <= 12)
    .map((item) => ({ ...item, z: freqZipf(item.a) }))
    .sort((x, y) => (y.z === null ? -1 : y.z) - (x.z === null ? -1 : x.z))
    .slice(0, 2500);
  const push = (form, display) => {
    const key = normalize(form);
    const show = display || form;
    if (normalize(show) !== key) throw new Error("Adjective display does not match key: " + show + " / " + key);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({ key, show, score: freqScoreOr(key, 30, show), priority: true });
  };
  for (const item of adjectives) {
    const { a, display } = item;
    for (const e of ADJ_ENDINGS) push(a + e, display + e);
    const supp = SUPPLETIVE[a];
    const comp = supp ? supp[0] : umlautStem(a) + "er";
    const sup = supp ? supp[1] : umlautStem(a) + "st";
    const compDisplay = supp ? reverseUmlaut(supp[0]) : umlautStem(display) + "er";
    const supDisplay = supp ? reverseUmlaut(supp[1]) : umlautStem(display) + "st";
    for (const e of ADJ_ENDINGS) {
      push(comp + e, compDisplay + e);
      push(sup + e, supDisplay + e);
    }
    push("am " + sup + "en", "am " + supDisplay + "en");
  }
  return out;
}

const adjectiveForms = buildAdjectiveForms();

function legacyUmlautStem(s) {
  return s.replace(/a([^aeiouy]|$)/g, "ä$1").replace(/o([^aeiouy]|$)/g, "ö$1").replace(/u([^aeiouy]|$)/g, "ü$1");
}

function legacyAdjectiveFormKeys() {
  const keys = new Set();
  const adjectives = readCsvLines("adjektive.csv")
    .map(normalize)
    .filter((a) => a && a.length <= 12)
    .map((a) => ({ a, z: freqZipf(a) }))
    .sort((x, y) => (y.z === null ? -1 : y.z) - (x.z === null ? -1 : x.z))
    .slice(0, 2500)
    .map((item) => item.a);
  for (const a of adjectives) {
    for (const e of ADJ_ENDINGS) keys.add(normalize(a + e));
    const supp = SUPPLETIVE[a];
    const comp = supp ? supp[0] : legacyUmlautStem(a) + "er";
    const sup = supp ? supp[1] : legacyUmlautStem(a) + "st";
    for (const e of ADJ_ENDINGS) {
      keys.add(normalize(comp + e));
      keys.add(normalize(sup + e));
    }
    keys.add(normalize("am " + sup + "en"));
  }
  return keys;
}

const currentAdjectiveFormKeys = new Set(adjectiveForms.map((entry) => entry.key));
const staleAdjectiveFormKeys = [...legacyAdjectiveFormKeys()].filter((key) => !currentAdjectiveFormKeys.has(key));
console.log("staleAdjectiveForms=" + staleAdjectiveFormKeys.length);

// Legendary long words: always in the lang bank at 100 points
const LEGENDARY_WORDS = new Set([
  "bruttosozialprodukt", "supercalifragilisticexpialigetisch",
  "donaudampfschiffahrtsgesellschaftskapitan", "gleichgewichtsdichtegradientenzentrifugation",
  "verkehrsinfrastrukturfinanzierungsgesellschaft", "verkehrswegeplanungsbeschleunigungsgesetz",
  "grundstuecksverkehrsgenehmigungszustaendigkeitsuebertragungsverordnung",
  "donaudampfschifffahrtselektrizitaetenhauptbetriebswerkbauunterbeamtengesellschaft",
  "rinderkennzeichnungsfleischetikettierungsueberwachungsaufgabenuebertragungsgesetz",
].map(normalize));

const EXTRA_INTO = { die: [...deriv.heit, ...deriv.ung], adjektive: [...deriv.lich, ...adjectiveForms], der: agentNouns, das: diminutives };
const legacyPluralKeys = legacyEDeletionKeys();
const currentDieKeys = new Set(pluralEntries.map((entry) => entry.key));
const currentDativKeys = new Set(dativPlural.map((entry) => entry.key));
const currentUmlautKeys = new Set([
  ...masterList.map((entry) => entry.key),
  ...pluralEntries.map((entry) => normalize(entry.show.replace(/^die /, ""))),
]);
const staleEDeletionKeys = {
  die: new Set([...legacyPluralKeys.die].filter((key) => !currentDieKeys.has(key))),
  dativplural: new Set([...legacyPluralKeys.dativplural].filter((key) => !currentDativKeys.has(key))),
  umlaut: new Set([...legacyPluralKeys.umlaut].filter((key) => !currentUmlautKeys.has(key))),
};
console.log("staleEDeletionForms=" + Object.values(staleEDeletionKeys).reduce((sum, keys) => sum + keys.size, 0));
console.log("generated: komposita=" + komposita.length + " heit=" + deriv.heit.length + " lich=" + deriv.lich.length + " ung=" + deriv.ung.length + " comp=" + kompar.comp.length + " sup=" + kompar.sup.length + " trennbar=" + verbcats.trennbar.length + " dativPl=" + dativPlural.length);
const participles = readCsvLines("verben.csv")
  .map((raw) => {
    const generated = participleOf(normalize(raw));
    if (!generated) return null;
    const rawDisplay = participleOf(raw);
    const show = rawDisplay && normalize(rawDisplay) === normalize(generated) ? rawDisplay : generated;
    return { key: normalize(generated), show, priority: true };
  })
  .filter(Boolean);
for (const cat of CATEGORIES) {
  let answers = {};
  let aliases = {};
  const show = {};
  const setShow = (key, display, priority) => {
    show[key] = priority && typeof display === "string" && display.trim() ? display : preferredDisplay(key, [show[key], display]);
  };
  const displayFor = (key) => show[key] === undefined ? reverseUmlaut(key) : show[key];
  let added = 0;
  const scoreFn = cat.score ? withFreq(cat.score) : null;
  if (base) {
    const old = base.find((p) => p.text === cat.text);
    if (old) {
      const preserved = needsCanonicalMigration(cat, old) ? canonicalBasePrompt(cat, old) : old;
      const staleKeys = staleEDeletionKeys[cat.slug];
      if (staleKeys) {
        preserved.answers = { ...preserved.answers };
        preserved.aliases = { ...preserved.aliases };
        preserved.show = { ...preserved.show };
        for (const key of staleKeys) {
          delete preserved.answers[key];
          delete preserved.aliases[key];
          delete preserved.show[key];
        }
        for (const [alias, target] of Object.entries(preserved.aliases)) {
          if (staleKeys.has(target)) delete preserved.aliases[alias];
        }
      }
      if (cat.slug === "adjektive") {
        preserved.answers = { ...preserved.answers };
        preserved.aliases = { ...preserved.aliases };
        preserved.show = { ...preserved.show };
        for (const key of staleAdjectiveFormKeys) {
          delete preserved.answers[key];
          delete preserved.aliases[key];
          delete preserved.show[key];
        }
        for (const key of Object.keys(preserved.aliases)) {
          if (staleAdjectiveFormKeys.includes(preserved.aliases[key])) delete preserved.aliases[key];
        }
      }
      Object.assign(answers, preserved.answers);
      Object.assign(aliases, preserved.aliases);
      Object.assign(show, preserved.show);
    }
  }
  const seen = new Set();
  if (cat.master) {
    for (const item of masterList) {
      const key = item.key;
      if (seen.has(key)) continue;
      const display = preferredDisplay(key, [item.show]);
      setShow(key, display, true);
      if (cat.filter && !cat.filter(key, display)) continue;
      seen.add(key);
      answers[key] = scoreFn ? scoreFn(key, display) : 30;
      added++;
    }
  } else if (cat.csv) for (const line of readCsvLines(cat.csv)) {    let key, original;
    if (cat.csvArticle) {
      const parts = line.split(",");
      if (parts.length < 2) continue;
      const noun = parts.slice(0, -1).join(",").trim();
      const art = parts[parts.length - 1].trim().toLowerCase();
      if (art !== cat.article) continue;
      key = normalize(art + " " + noun);
      original = art + " " + noun;
    } else {
      key = normalize(line);
      original = line;
    }
    if (!key || seen.has(key)) continue;
    const display = preferredDisplay(key, [original]);
    setShow(key, display, true);
    if (cat.filter && !cat.filter(key, display)) continue;
    seen.add(key);
    answers[key] = scoreFn ? scoreFn(key, display) : 30;
    added++;
  }
  if (cat.filter && cat.slug !== "verben") {
    for (const p of participles) {
      if (seen.has(p.key)) continue;
      const display = preferredDisplay(p.key, [p.show]);
      setShow(p.key, display, true);
      if (cat.filter && !cat.filter(p.key, display)) continue;
      seen.add(p.key);
      answers[p.key] = 60;
      added++;
    }
  }
  if (cat.slug === "die") {
    for (const p of pluralEntries) {
      if (seen.has(p.key)) continue;
      seen.add(p.key);
      answers[p.key] = p.score;
      setShow(p.key, p.show, true);
      added++;
    }
  }
  if (cat.slug === "umlaut") {
    for (const p of pluralEntries) {
      const bare = p.show.replace(/^die /, "");
      const key = normalize(bare);
      const display = preferredDisplay(key, [bare]);
      if (!hasActualUmlaut(display)) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      answers[key] = 30;
      setShow(key, display, true);
      added++;
    }
  }
  const gen = GENERATED_BY_SLUG[cat.slug];
  if (gen) {
    for (const e of gen) {
      if (seen.has(e.key)) continue;
      seen.add(e.key);
      answers[e.key] = e.score;
      setShow(e.key, e.show, e.priority);
      added++;
    }
  }
  const extra = EXTRA_INTO[cat.slug];
  if (extra) {
    for (const e of extra) {
      if (seen.has(e.key)) continue;
      seen.add(e.key);
      answers[e.key] = e.score;
      setShow(e.key, e.show, e.priority);
      added++;
    }
  }
  for (const [key, display] of compoundDisplays) {
    if (Object.prototype.hasOwnProperty.call(answers, key)) setShow(key, display, true);
  }
  const manualPoints = new Map();
  for (const entry of manualBySlug.get(cat.slug) || []) {
    const display = preferredDisplay(entry.key, [entry.display]);
    const violation = categoryViolation(cat.slug, entry.key, display);
    if (violation) throw new Error("Manual entry violates category " + cat.slug + ": " + entry.key + " (" + violation + ")");
    if (!Object.prototype.hasOwnProperty.call(answers, entry.key)) {
      answers[entry.key] = entry.points;
      added++;
    }
    seen.add(entry.key);
    setShow(entry.key, display, true);
    manualPoints.set(entry.key, entry.points);
  }
  if (cat.filter) {
    for (const key of Object.keys(answers)) if (!cat.filter(key, displayFor(key))) delete answers[key];
    for (const key of Object.keys(aliases)) {
      if (!Object.prototype.hasOwnProperty.call(answers, aliases[key]) || !cat.filter(key, displayFor(key))) delete aliases[key];
    }
  }
  for (const key of Object.keys(answers)) if (/[|,:\u0000-\u001f]/.test(key)) delete answers[key];
  for (const key of Object.keys(aliases)) {
    if (/[|,:\u0000-\u001f]/.test(key) || /[|,:\u0000-\u001f]/.test(aliases[key])) delete aliases[key];
  }
  const excluded = new Set([
    ...(ENTRY_REVIEWS.excludeAll || []),
    ...((ENTRY_REVIEWS.exclude || {})[cat.slug] || []),
  ].map(normalize));
  for (const key of Object.keys(answers)) if (excluded.has(key)) delete answers[key];
  for (const key of Object.keys(aliases)) {
    if (excluded.has(key) || excluded.has(aliases[key])) delete aliases[key];
  }
  const merged = applyAliasMap(answers, aliases, (ENTRY_REVIEWS.aliases || {})[cat.slug] || {});
  answers = merged.answers;
  aliases = merged.aliases;
  for (const key of Object.keys(show)) {
    if (!Object.prototype.hasOwnProperty.call(answers, key)) delete show[key];
  }
  // Rescore everything (incl. preserved base entries) so stale scores never survive
  if (scoreFn) for (const k of Object.keys(answers)) answers[k] = scoreFn(k, displayFor(k));
  for (const [key, points] of manualPoints) if (Object.prototype.hasOwnProperty.call(answers, key)) answers[key] = points;
  for (const k of Object.keys(answers)) if (LEGENDARY_WORDS.has(k)) answers[k] = 100;
  const rarityReviews = (ENTRY_REVIEWS.rarity || {})[cat.slug] || {};
  for (const [rawKey, decision] of Object.entries(rarityReviews)) {
    const points = reviewedPoints(decision);
    if (points === null) continue;
    let key = normalize(rawKey);
    if (aliases[key]) key = aliases[key];
    if (!Object.prototype.hasOwnProperty.call(answers, key)) throw new Error("Rarity review target is missing in " + cat.slug + ": " + key);
    answers[key] = points;
  }
  let gemKey = approvedGemKey((ENTRY_REVIEWS.gems || {})[cat.slug]);
  if (gemKey && aliases[gemKey]) gemKey = aliases[gemKey];
  if (gemKey) {
    if (!Object.prototype.hasOwnProperty.call(answers, gemKey)) throw new Error("Gem target is missing in " + cat.slug + ": " + gemKey);
    answers[gemKey] = 100;
  }
  builtBanks.set(cat.slug, { answers: { ...answers }, aliases: { ...aliases } });
  const count = Object.keys(answers).length;
  grandTotal += count;
  const manifestEntry = { slug: cat.slug, text: cat.text, count };
  if (Object.keys(aliases).length > 0) manifestEntry.aliases = Object.keys(aliases).length;
  if (gemKey) manifestEntry.gem = gemKey;
  manifest.push(manifestEntry);
  // Compact format: one packed "key:points|…" string; `show` only for keys
  // whose display form differs from the runtime fallback.
  const pack = Object.keys(answers).map((k) => k + ":" + answers[k]).join("|");
  const showObj = {};
  for (const k of Object.keys(show)) {
    if (show[k] !== showFor({ caps: cat.caps }, k)) showObj[k] = show[k];
  }
  const obj = { text: cat.text };
  if (cat.caps) obj.caps = true;
  if (cat.article) obj.article = cat.article;
  obj.pack = pack;
  const aliasPack = Object.keys(aliases).sort().map((key) => key + ":" + aliases[key]).join("|");
  if (aliasPack) obj.aliasPack = aliasPack;
  if (gemKey) obj.gem = gemKey;
  if (Object.keys(showObj).length > 0) obj.show = showObj;
  if (cat.slug === "lang" || cat.article) {
    const compField = {};
    for (const [k, v] of Object.entries(compounds)) {
      if (cat.slug !== "lang" && !k.startsWith(cat.article + " ")) continue;
      const head = cat.slug === "lang" ? k.replace(/^(der|die|das) /, "") : k;
      const parts = [];
      for (const part of v.split(",")) {
        const i = part.indexOf(":");
        const j = part.lastIndexOf(":");
        if (i <= 0 || j <= i) continue;
        const key = head + part.slice(0, i) + part.slice(i + 1, j);
        if (!Object.prototype.hasOwnProperty.call(answers, key)) continue;
        parts.push(part.slice(0, j + 1) + answers[key]);
      }
      if (parts.length > 0) compField[head] = parts.join(",");
    }
    if (Object.keys(compField).length > 0) obj.compounds = compField;
  }
  const out = "window.PROMPTS=window.PROMPTS||[];window.PROMPTS.push(" + JSON.stringify(obj) + ");\n";
  fs.writeFileSync(path.join(DATA, cat.slug + ".js"), out);
  console.log(cat.slug + ": " + count + " answers, " + Object.keys(aliases).length + " aliases (+" + added + " from CSV, show exceptions: " + Object.keys(showObj).length + ")");
}
fs.writeFileSync(path.join(DATA, "manifest.js"), "window.DD_MANIFEST = " + JSON.stringify(manifest) + ";\n");
const campaignContent = loadCampaignSource(__dirname);
const campaignIssues = CAMPAIGN.contentIssues(campaignContent, new Set(CATEGORIES.map((category) => category.slug)));
const easterEggKey = normalize(campaignContent.easterEgg && campaignContent.easterEgg.word);
const easterEggFound = [...builtBanks.values()].some((bank) => bank.answers[easterEggKey] === 100);
if (!easterEggFound) campaignIssues.push("Easter-egg word must be a 100-point answer in the generated game bank");
if (campaignIssues.length > 0) throw new Error("Invalid campaign content:\n- " + campaignIssues.join("\n- "));
fs.writeFileSync(path.join(DATA, "campaign.js"), "window.DD_CAMPAIGN = " + JSON.stringify(campaignContent) + ";\n");
console.log("campaign: " + CAMPAIGN.flatSites(campaignContent).length + " sites in " + campaignContent.segments.length + " segments");
console.log("TOTAL: " + grandTotal);
