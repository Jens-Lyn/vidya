// Build script: regenerates data/*.js from src/*.csv plus the existing
// answer banks (so hand-added entries are preserved). Run: node build.js
const fs = require("fs");
const path = require("path");
const { applyAliasMap, approvedGemKey, normalize, reviewedPoints } = require("./entry-pipeline");
const { bareKey, displayBare, letterLength, createLengthScorer, hasActualUmlaut, preferredDisplay } = require("./scoring");
const { loadKlugeEntries } = require("./kluge-source");

const SRC = path.join(__dirname, "src");
const DATA = path.join(__dirname, "data");
const REVIEW_FILE = path.join(SRC, "entry-reviews.json");
const ENTRY_REVIEWS = fs.existsSync(REVIEW_FILE) ? JSON.parse(fs.readFileSync(REVIEW_FILE, "utf8")) : {};
const KLUGES_FILE = path.join(SRC, "kluge", "entries.json");
const KLUGES = fs.existsSync(KLUGES_FILE) ? loadKlugeEntries(KLUGES_FILE) : { byCategory: {} };

function readCsvLines(file) {
  return fs.readFileSync(path.join(SRC, file), "utf8").split(/\r?\n/).map((l) => l.replace(/^﻿/, "").trim()).filter(Boolean);
}

function reverseUmlaut(s) {
  return s.replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü");
}

// Display form derivable from the key alone: reverse umlaut folding, and
// capitalize the noun after an article (German noun capitalization).
function displayForm(k) {
  return reverseUmlaut(k).replace(/^(der|die|das) (.)/, (m, a, c) => a + " " + c.toUpperCase());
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
    const files = fs.readdirSync(dataDir).filter((f) => f.endsWith(".js") && f !== "vault.js" && f !== "manifest.js");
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

function pluralOf(noun, article, exceptions) {
  const n = normalize(noun);
  if (exceptions[n]) return exceptions[n];
  if (article === "die") return noun.replace(/e$/, "") + "en"; // E2/E4 fem -> -en
  if (/[aeiou]$/.test(n) && !n.endsWith("e")) return noun + "s"; // E5 -> -s
  if (n.endsWith("e")) return noun.slice(0, -1) + "en"; // E4 -> -en
  if (/e(l|n|r)$/.test(n)) return noun.replace(/e(l|n|r)$/, "$1"); // E3 e-deletion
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
        out.push({ key: n, show: item.show, score });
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
  const adj = readCsvLines("adjektive.csv").map(normalize).filter((a) => a.length >= 3);
  const verbs = readCsvLines("verben.csv").map(normalize).filter((v) => v.length >= 5);
  const nouns = readCsvLines("substantive.csv").map((l) => {
    const parts = l.split(",");
    return { noun: parts.slice(0, -1).join(",").trim(), art: parts[parts.length - 1].trim().toLowerCase() };
  });
  const heit = [];   // die <adj>heit / -keit
  const lich = [];   // <adj>lich -> adjective bank
  const ung = [];    // die <verb stem>ung
  const seenH = new Set(), seenL = new Set(), seenU = new Set();
  for (const a of adj) {
    if (/e$/.test(a)) continue;
    const h = exc.heit[a] || a + (/[dt]$/.test(a) ? "keit" : "heit");
    const hKey = normalize("die " + h);
    if (!seenH.has(hKey)) { seenH.add(hKey); heit.push({ key: hKey, show: "die " + h[0].toUpperCase() + h.slice(1), score: freqScoreOr(hKey, 30) }); }
    const l = a + "lich";
    if (!seenL.has(l)) { seenL.add(l); lich.push({ key: l, show: l, score: freqScoreOr(l, 30) }); }
  }
  for (const v of verbs) {
    const stem = v.replace(/(en|n)$/, "");
    if (stem.length < 4) continue;
    const u = stem + "ung";
    if (!seenU.has(u)) { seenU.add(u); ung.push({ key: normalize("die " + u), show: "die " + u[0].toUpperCase() + u.slice(1), score: freqScoreOr(normalize("die " + u), 30) }); }
  }
  return { heit, lich, ung };
}

// --- Item 9: Komparation (regular -er / am -sten, umlaut via exceptions) ---
function buildKomparation() {
  const exc = loadDerivationExceptions();
  const adj = readCsvLines("adjektive.csv").map(normalize).filter((a) => a.length >= 3 && !/e$/.test(a));
  const comp = [];   // comparative
  const sup = [];    // superlative "am Xsten"
  const seenC = new Set(), seenS = new Set();
  for (const a of adj) {
    const c = exc.comparative[a] || a + "er";
    const cKey = normalize(c);
    if (!seenC.has(cKey) && cKey.length <= 16) { seenC.add(cKey); comp.push({ key: cKey, show: c, score: freqScoreOr(cKey, 30) }); }
    const s = exc.superlative[a] || "am " + a + "sten";
    const sKey = normalize(s);
    if (!seenS.has(sKey) && sKey.length <= 20) { seenS.add(sKey); sup.push({ key: sKey, show: s, score: freqScoreOr(sKey, 60) }); }
  }
  return { comp, sup };
}

// --- Item 10: verb subcategories ---
const MODALVERBEN = ["können", "dürfen", "müssen", "sollen", "wollen", "mögen", "wissen"];
const REFLEXIV = ["sich freuen", "sich ärgern", "sich interessieren", "sich verlieben", "sich beeilen", "sich entspannen", "sich erinnern", "sich unterhalten", "sich waschen", "sich anziehen", "sich setzen", "sich legen", "sich fühlen", "sich streiten", "sich verlieben", "sich beeilen", "sich beschweren", "sich erkälten", "sich langweilen", "sich schämen", "sich wundern", "sich vorbereiten", "sich duschen", "sich rasieren", "sich kammen", "sich schminken", "sich bewegen", "sich ändern", "sich verlieben"];
const VERB_PRAEP = ["warten auf", "denken an", "glauben an", "sich interessieren für", "sprechen über", "sprechen mit", "fragen nach", "suchen nach", "sich freuen auf", "sich freuen über", "sich ärgern über", "sich kümmern um", "sich beschweren über", "träumen von", "erzählen von", "erzählen über", "telefonieren mit", "schreiben an", "lesen über", "diskutieren über", "sich unterhalten über", "sich streiten über", "sich verlieben in", "sich verliebt sein in", "achten auf", "achten Sie auf", "achten auf", "sich bedanken für", "bitten um", "danken für", "sich entschuldigen für", "gratulieren zu", "helfen bei", "sich beschäftigen mit", "sich bewerben um", "sich bewerben bei", "teilnehmen an", "zweifeln an", "sich gewöhnen an", "sich erinnern an", "sich vorbereiten auf", "sich konzentrieren auf", "sich verlassen auf", "sich verlieben in"];
function buildVerbSubcats() {
  const verbs = readCsvLines("verben.csv").map(normalize);
  const TRENNPRAEFIX = /^(an|auf|aus|bei|ein|mit|nach|vor|zu|zurück|ab|fort|weiter|her|hin|los|weg|rum|zusammen)/;
  const trennbar = verbs.filter((v) => TRENNPRAEFIX.test(v) && v.length <= 16).slice(0, 4000)
    .map((v) => ({ key: v, show: v, score: freqScoreOr(v, 30) }));
  const modal = MODALVERBEN.map((v) => ({ key: normalize(v), show: v, score: freqScoreOr(normalize(v), 15) }));
  const reflexiv = REFLEXIV.map((v) => ({ key: normalize(v), show: v, score: freqScoreOr(normalize(v), 30) }));
  const praep = VERB_PRAEP.map((v) => ({ key: normalize(v), show: v, score: freqScoreOr(normalize(v), 30) }));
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
    const key = normalize("die " + d);
    if (seenD.has(key)) continue;
    seenD.add(key);
    out.push({ key, show: "die " + d, score: freqScoreOr(key, 60) });
  }
  return out;
}

// --- Master wordlist: union of every word source, used to derive the
// letter/umlaut/sch/long-word categories so one noun lands in 5 banks ---
function buildMaster() {
  const forms = new Map();
  const add = (raw) => {
    const key = normalize(raw);
    if (!key) return;
    const previous = forms.get(key);
    if (previous === undefined || (!hasActualUmlaut(previous) && hasActualUmlaut(raw))) forms.set(key, raw);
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
  for (const v of readCsvLines("verben.csv").map(normalize)) {
    const stem = v.replace(/(en|n)$/, "");
    if (stem.length < 3) continue;
    const noun = stem + "er";
    const key = normalize("der " + noun);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ key, show: displayForm(key), score: freqScoreOr(key, 30) });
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
    const noun = normalize(parts.slice(0, -1).join(",").trim());
    if (noun.length < 3 || noun.length > 18) continue;
    const suffixes = /l$|er$/.test(noun) ? ["chen", "lein"] : ["chen"];
    for (const suf of suffixes) {
      const key = normalize("das " + noun + suf);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, show: displayForm(key), score: freqScoreOr(key, 30) });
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
  const nounSet = new Set();
  for (const l of readCsvLines("substantive.csv")) {
    const parts = l.split(",");
    if (parts.length < 2) continue;
    const n = normalize(parts.slice(0, -1).join(",").trim());
    if (n) nounSet.add(n);
  }
  const mods = [...nounSet]
    .filter((w) => w.length >= 4 && w.length <= 12)
    .map((w) => ({ w, z: freqZipf(w) }))
    .sort((a, b) => (b.z === null ? -1 : b.z) - (a.z === null ? -1 : a.z))
    .slice(0, 250)
    .map((m) => m.w);
  const out = {};
  for (const [headRaw, article] of COMPOUND_HEADS) {
    const h = normalize(headRaw);
    const hz = freqZipf(h);
    const parts = [];
    for (const m of mods) {
      if (m === h) continue;
      const fugen = fugenFor(m);
      const comp = h + fugen + m;
      if (comp.length <= 15) continue;
      const pts = hz === null
        ? (comp.length <= 20 ? 60 : comp.length <= 26 ? 85 : 100)
        : zipfToPoints(hz - 1); // compound one rarity band above its head
      parts.push(fugen + ":" + m + ":" + pts);
      if (parts.length >= 200) break;
    }
    if (parts.length > 0) out[article + " " + h] = parts.join(",");
  }
  return out;
}
const compounds = buildCompounds();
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
  return s.replace(/a([^aeiouy]|$)/g, "ä$1").replace(/o([^aeiouy]|$)/g, "ö$1").replace(/u([^aeiouy]|$)/g, "ü$1");
}
// Suppletive comparative/superlative stems (gut -> besser/best, ...)
const SUPPLETIVE = { gut: ["besser", "best"], viel: ["mehr", "meist"], gern: ["lieber", "liebst"], hoch: ["hoeher", "hoechst"], nah: ["naeher", "naechst"] };
function buildAdjectiveForms() {
  const out = [];
  const seen = new Set();
  const adjectives = readCsvLines("adjektive.csv")
    .map(normalize)
    .filter((a) => a && a.length <= 12)
    .map((a) => ({ a, z: freqZipf(a) }))
    .sort((x, y) => (y.z === null ? -1 : y.z) - (x.z === null ? -1 : x.z))
    .slice(0, 2500)
    .map((x) => x.a);
  const push = (form) => {
    const key = normalize(form);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({ key, show: reverseUmlaut(key), score: freqScoreOr(key, 30) });
  };
  for (const a of adjectives) {
    for (const e of ADJ_ENDINGS) push(a + e);
    const supp = SUPPLETIVE[a];
    const comp = supp ? supp[0] : umlautStem(a) + "er";
    const sup = supp ? supp[1] : umlautStem(a) + "st";
    for (const e of ADJ_ENDINGS) { push(comp + e); push(sup + e); }
    push("am " + sup + "en");
  }
  return out;
}

const adjectiveForms = buildAdjectiveForms();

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
console.log("generated: komposita=" + komposita.length + " heit=" + deriv.heit.length + " lich=" + deriv.lich.length + " ung=" + deriv.ung.length + " comp=" + kompar.comp.length + " sup=" + kompar.sup.length + " trennbar=" + verbcats.trennbar.length + " dativPl=" + dativPlural.length);
const participles = readCsvLines("verben.csv")
  .map((v) => participleOf(normalize(v)))
  .filter(Boolean)
  .map((p) => ({ key: normalize(p), show: p }));
for (const cat of CATEGORIES) {
  let answers = {};
  let aliases = {};
  const show = {};
  const klugeRows = KLUGES.byCategory[cat.slug] || [];
  let priorKlugeKeys = new Set();
  let priorKlugeDisplays = {};
  const setShow = (key, display) => { show[key] = preferredDisplay(key, [show[key], display]); };
  const displayFor = (key) => show[key] === undefined ? reverseUmlaut(key) : show[key];
  let added = 0;
  const scoreFn = cat.score ? withFreq(cat.score) : null;
  if (base) {
    const old = base.find((p) => p.text === cat.text);
    if (old) {
      Object.assign(answers, old.answers);
      Object.assign(aliases, old.aliases || {});
      if (old.show) Object.assign(show, old.show);
      priorKlugeKeys = new Set(old.klugePack || []);
      priorKlugeDisplays = { ...(old.show || {}) };
    }
  }
  const currentKlugeKeys = new Set(klugeRows.map((item) => item.key));
  const staleKlugeKeys = [...priorKlugeKeys].filter((key) => !currentKlugeKeys.has(key));
  if (staleKlugeKeys.length > 0) throw new Error("Kluge source no longer contains prior keys in " + cat.slug + ": " + staleKlugeKeys.join(", "));
  const seen = new Set();
  if (cat.master) {
    for (const item of masterList) {
      const key = item.key;
      if (seen.has(key)) continue;
      const display = preferredDisplay(key, [show[key], item.show]);
      setShow(key, display);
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
    const display = preferredDisplay(key, [show[key], original]);
    setShow(key, display);
    if (cat.filter && !cat.filter(key, display)) continue;
    seen.add(key);
    answers[key] = scoreFn ? scoreFn(key, display) : 30;
    added++;
  }
  if (cat.filter && cat.slug !== "verben") {
    for (const p of participles) {
      if (seen.has(p.key)) continue;
      const display = preferredDisplay(p.key, [show[p.key], p.show]);
      setShow(p.key, display);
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
      setShow(p.key, p.show);
      added++;
    }
  }
  if (cat.slug === "umlaut") {
    for (const p of pluralEntries) {
      const bare = p.show.replace(/^die /, "");
      const key = normalize(bare);
      const display = preferredDisplay(key, [show[key], bare]);
      if (!hasActualUmlaut(display)) continue;
      if (seen.has(key)) continue;
      seen.add(key);
      answers[key] = 30;
      setShow(key, display);
      added++;
    }
  }
  const gen = GENERATED_BY_SLUG[cat.slug];
  if (gen) {
    for (const e of gen) {
      if (seen.has(e.key)) { setShow(e.key, e.show); continue; }
      seen.add(e.key);
      answers[e.key] = e.score;
      setShow(e.key, e.show);
      added++;
    }
  }
  const extra = EXTRA_INTO[cat.slug];
  if (extra) {
    for (const e of extra) {
      if (seen.has(e.key)) { setShow(e.key, e.show); continue; }
      seen.add(e.key);
      answers[e.key] = e.score;
      setShow(e.key, e.show);
      added++;
    }
  }
  for (const item of klugeRows) {
    if (aliases[item.key]) throw new Error("Kluge key is already an alias in " + cat.slug + ": " + item.key);
    if (Object.prototype.hasOwnProperty.call(answers, item.key)) {
      if (!priorKlugeKeys.has(item.key)) throw new Error("Kluge collision in " + cat.slug + ": " + item.key);
      const existingDisplay = priorKlugeDisplays[item.key] === undefined ? displayForm(item.key) : priorKlugeDisplays[item.key];
      if (existingDisplay !== item.show) throw new Error("Kluge display collision in " + cat.slug + ": " + item.key);
      seen.add(item.key);
      setShow(item.key, item.show);
      continue;
    }
    if (seen.has(item.key)) throw new Error("Kluge generated-form collision in " + cat.slug + ": " + item.key);
    seen.add(item.key);
    answers[item.key] = scoreFn ? scoreFn(item.key, item.show) : 30;
    setShow(item.key, item.show);
    added++;
  }
  if (cat.filter) {
    for (const key of Object.keys(answers)) if (!cat.filter(key, displayFor(key))) delete answers[key];
    for (const key of Object.keys(aliases)) {
      if (!Object.prototype.hasOwnProperty.call(answers, aliases[key]) || !cat.filter(key, displayFor(key))) delete aliases[key];
    }
  }
  const excluded = new Set(((ENTRY_REVIEWS.exclude || {})[cat.slug] || []).map(normalize));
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
  const count = Object.keys(answers).length;
  grandTotal += count;
  const manifestEntry = { slug: cat.slug, text: cat.text, count };
  if (Object.keys(aliases).length > 0) manifestEntry.aliases = Object.keys(aliases).length;
  if (gemKey) manifestEntry.gem = gemKey;
  manifest.push(manifestEntry);
  // Compact format: one packed "key:points|…" string; `show` only for keys
  // whose display form differs from reverseUmlaut(key) (e.g. capitalization).
  const pack = Object.keys(answers).map((k) => k + ":" + answers[k]).join("|");
  const showObj = {};
  for (const k of Object.keys(show)) {
    if (show[k] !== displayForm(k)) showObj[k] = show[k];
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
  const builtKlugeKeys = klugeRows.map((item) => item.key).filter((key) => Object.prototype.hasOwnProperty.call(answers, key));
  if (builtKlugeKeys.length > 0) obj.klugePack = builtKlugeKeys;
  const out = "window.PROMPTS=window.PROMPTS||[];window.PROMPTS.push(" + JSON.stringify(obj) + ");\n";
  fs.writeFileSync(path.join(DATA, cat.slug + ".js"), out);
  console.log(cat.slug + ": " + count + " answers, " + Object.keys(aliases).length + " aliases (+" + added + " from CSV, show exceptions: " + Object.keys(showObj).length + ")");
}
fs.writeFileSync(path.join(DATA, "manifest.js"), "window.DD_MANIFEST = " + JSON.stringify(manifest) + ";\n");
console.log("TOTAL: " + grandTotal);
