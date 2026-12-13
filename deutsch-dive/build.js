// Build script: regenerates data/*.js from src/*.csv plus the existing
// answer banks (so hand-added entries are preserved). Run: node build.js
const fs = require("fs");
const path = require("path");

const SRC = path.join(__dirname, "src");
const DATA = path.join(__dirname, "data");

function normalize(s) {
  return s.toLowerCase().trim().replace(/\s+/g, " ").replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue");
}

function readCsvLines(file) {
  return fs.readFileSync(path.join(SRC, file), "utf8").split(/\r?\n/).map((l) => l.replace(/^﻿/, "").trim()).filter(Boolean);
}

function scoreByLength(n, bands) {
  for (const [max, pts] of bands) if (n.length <= max) return pts;
  return bands[bands.length - 1][1];
}

function reverseUmlaut(s) {
  return s.replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü");
}

// Generic length-based scorer: [maxLen, points] bands, last band = fallback
const lenBands = (b) => (n) => scoreByLength(n, b);

const CATEGORIES = [
  { slug: "tiere", text: "Nenne ein deutsches Tier!", csv: "tiere.csv", score: lenBands([[5, 15], [10, 30], [14, 60], [20, 85], [999, 100]]) },
  { slug: "obst", text: "Nenne ein deutsches Obst!", csv: "obst.csv", score: lenBands([[6, 15], [11, 30], [18, 60], [24, 85], [999, 100]]) },
  { slug: "b", text: "Nenne ein deutsches Wort, das mit „B“ beginnt!", csv: "b.csv", filter: (n) => n.startsWith("b"), score: lenBands([[4, 10], [6, 15], [10, 30], [15, 60], [20, 85], [999, 100]]) },
  { slug: "s", text: "Nenne ein deutsches Wort, das mit „S“ beginnt!", csv: "s.csv", filter: (n) => n.startsWith("s"), score: lenBands([[4, 10], [6, 15], [10, 30], [15, 60], [20, 85], [999, 100]]) },
  { slug: "lang", text: "Nenne ein langes Wort (länger als 15 Buchstaben)", csv: "lang.csv", filter: (n) => n.length > 15, score: lenBands([[20, 60], [25, 85], [999, 100]]) },
  { slug: "der", text: "Nenne ein deutsches Nomen mit dem Artikel „der“!", article: "der", csv: "substantive.csv", csvArticle: true, score: lenBands([[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]]) },
  { slug: "die", text: "Nenne ein deutsches Nomen mit dem Artikel „die“!", article: "die", csv: "substantive.csv", csvArticle: true, score: lenBands([[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]]) },
  { slug: "das", text: "Nenne ein deutsches Nomen mit dem Artikel „das“!", article: "das", csv: "substantive.csv", csvArticle: true, score: lenBands([[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]]) },
  { slug: "personen", text: "Nenne eine deutsche Person!", csv: "personen.csv", score: (n) => { const p = n.split(" ").length; if (p >= 4) return n.length > 30 ? 100 : 85; if (p === 3) return n.length > 26 ? 85 : 60; if (n.length <= 14) return 30; if (n.length <= 22) return 60; return 85; } },
  { slug: "staedte", text: "Nenne eine deutsche Stadt!", csv: "staedte.csv", score: (n) => { if (n.includes("-")) return n.length > 18 ? 100 : 85; if (n.length <= 4) return 85; if (n.length > 16) return 85; if (n.length > 8) return 60; return 30; } },
  { slug: "lebensmittel", text: "Deutsche Gerichte und Lebensmittel", csv: "lebensmittel.csv", score: lenBands([[6, 15], [11, 30], [18, 60], [24, 85], [999, 100]]) },
  { slug: "verben", text: "Nenne ein deutsches Verb im Infinitiv!", csv: "verben.csv", score: lenBands([[5, 30], [12, 60], [16, 85], [999, 100]]), generateParticiples: true },
  { slug: "adjektive", text: "Nenne ein deutsches Adjektiv!", csv: "adjektive.csv", score: lenBands([[5, 15], [9, 30], [15, 60], [22, 85], [999, 100]]) },
  { slug: "sch", text: "Nenne ein deutsches Wort mit „sch“!", csv: "sch.csv", filter: (n) => n.includes("sch"), score: lenBands([[6, 15], [10, 30], [15, 60], [22, 85], [999, 100]]) },
  { slug: "umlaut", text: "Nenne ein deutsches Wort mit Umlaut (ä, ö oder ü)!", csv: "umlaut.csv", filter: (n) => /ae|oe|ue/.test(n), score: lenBands([[5, 10], [7, 15], [10, 30], [14, 60], [20, 85], [999, 100]]) },
];

// Load existing banks as base so regeneration never loses hand-added entries.
// Base = data/*.js if present, else legacy data.js.
function loadBase() {
  const dataDir = path.join(__dirname, "data");
  if (fs.existsSync(dataDir)) {
    const files = fs.readdirSync(dataDir).filter((f) => f.endsWith(".js"));
    if (files.length > 0) {
      const sandbox = { window: {} };
      for (const f of files) {
        const code = fs.readFileSync(path.join(dataDir, f), "utf8");
        new Function("window", code)(sandbox.window);
      }
      return sandbox.window.PROMPTS || null;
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
    const score = key.length <= 9 ? 15 : 30;
    out.push({ key, show: "die " + plural, score });
  }
  return out;
}

let grandTotal = 0;
const manifest = [];
const pluralEntries = buildPlurals();
const participles = readCsvLines("verben.csv")
  .map((v) => participleOf(normalize(v)))
  .filter(Boolean)
  .map((p) => ({ key: normalize(p), show: p }));
for (const cat of CATEGORIES) {
  const answers = {};
  const show = {};
  let added = 0;
  if (base) {
    const old = base.find((p) => p.text === cat.text);
    if (old) {
      Object.assign(answers, old.answers);
      for (const k of Object.keys(old.answers)) show[k] = reverseUmlaut(k);
    }
  }
  const seen = new Set(Object.keys(answers));
  for (const line of readCsvLines(cat.csv)) {
    let key, original;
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
    if (cat.filter && !cat.filter(key)) continue;
    seen.add(key);
    answers[key] = cat.score(key);
    show[key] = original;
    added++;
  }
  if (cat.filter && cat.slug !== "verben") {
    for (const p of participles) {
      if (seen.has(p.key)) continue;
      if (cat.filter && !cat.filter(p.key)) continue;
      seen.add(p.key);
      answers[p.key] = 60;
      show[p.key] = p.show;
      added++;
    }
  }
  if (cat.slug === "die") {
    for (const p of pluralEntries) {
      if (seen.has(p.key)) continue;
      seen.add(p.key);
      answers[p.key] = p.score;
      show[p.key] = p.show;
      added++;
    }
  }
  if (cat.slug === "umlaut") {
    for (const p of pluralEntries) {
      const bare = p.show.replace(/^die /, "");
      if (!/[äöüß]/i.test(bare)) continue;
      const key = normalize(bare);
      if (seen.has(key)) continue;
      seen.add(key);
      answers[key] = 30;
      show[key] = bare;
      added++;
    }
  }
  const count = Object.keys(answers).length;
  grandTotal += count;
  manifest.push({ slug: cat.slug, text: cat.text, count });
  const answerLines = Object.keys(answers).map((k) => '      "' + k + '": ' + answers[k] + ",");
  const showLines = Object.keys(show).map((k) => '      "' + k + '": ' + JSON.stringify(show[k]) + ",");
  const out =
    "window.PROMPTS = window.PROMPTS || [];\nwindow.PROMPTS.push({\n  \"text\": " + JSON.stringify(cat.text) + ",\n" +
    (cat.article ? '  "article": "' + cat.article + '",\n' : "") +
    '  "answers": {\n' + answerLines.join("\n") + "\n  },\n" +
    '  "show": {\n' + showLines.join("\n") + "\n  }\n});\n";
  fs.writeFileSync(path.join(DATA, cat.slug + ".js"), out);
  console.log(cat.slug + ": " + count + " answers (+" + added + " from CSV)");
}
fs.writeFileSync(path.join(DATA, "manifest.js"), "window.DD_MANIFEST = " + JSON.stringify(manifest) + ";\n");
console.log("TOTAL: " + grandTotal);
