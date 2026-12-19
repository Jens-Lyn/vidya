const fs = require("fs");
const { normalize } = require("./entry-pipeline");
const { displayBare, letterLength, hasActualUmlaut } = require("./scoring");

const BASE_CATEGORIES = {
  der: { pos: "m.", article: "der" },
  die: { pos: "f.", article: "die" },
  das: { pos: "n.", article: "das" },
  verben: { pos: ["swV.", "stV."] },
  adjektive: { pos: "Adj." },
};
const MASTER_CATEGORIES = new Set(["b", "s", "sch", "umlaut", "lang"]);
const CATEGORIES = new Set([...Object.keys(BASE_CATEGORIES), ...MASTER_CATEGORIES]);
const WIKTIONARY_POS = {
  "m.": "Substantiv",
  "f.": "Substantiv",
  "n.": "Substantiv",
  "swV.": "Verb",
  "stV.": "Verb",
  "Adj.": "Adjektiv",
  "Adv.": "Adverb",
  "Interj.": "Interjektion",
  "Konj.": "Konjunktion",
  "Präp.": "Präposition",
  "Pron.": "Pronomen",
};
const GENDERS = { "m.": "m", "f.": "f", "n.": "n" };

function compatibleDwdsPos(klugePos, dwdsPos) {
  if (GENDERS[klugePos]) return dwdsPos === "Substantiv";
  if (["swV.", "stV."].includes(klugePos)) return dwdsPos === "Verb";
  if (klugePos === "Adj.") return ["Adjektiv", "partizipiales Adjektiv"].includes(dwdsPos);
  return WIKTIONARY_POS[klugePos] === dwdsPos || (klugePos === "Konj." && dwdsPos === "Konjunktion");
}

function categoryKey(entry, category) {
  const article = BASE_CATEGORIES[category] && BASE_CATEGORIES[category].article;
  return normalize((article ? article + " " : "") + entry.headword);
}

function categoryDisplay(entry, category) {
  const article = BASE_CATEGORIES[category] && BASE_CATEGORIES[category].article;
  return (article ? article + " " : "") + entry.headword;
}

function assertCategoryMembership(entry, category) {
  if (!CATEGORIES.has(category)) throw new Error("Unsupported Kluge target category: " + category);
  const key = categoryKey(entry, category);
  const display = categoryDisplay(entry, category);
  const base = BASE_CATEGORIES[category];
  if (base) {
    const expected = Array.isArray(base.pos) ? base.pos : [base.pos];
    if (!expected.includes(entry.pos)) throw new Error("Kluge POS/target mismatch: " + entry.headword + " -> " + category);
  }
  if (category === "b" && !key.startsWith("b")) throw new Error("Kluge b-category violation: " + entry.headword);
  if (category === "s" && !key.startsWith("s")) throw new Error("Kluge s-category violation: " + entry.headword);
  if (category === "sch" && !key.includes("sch")) throw new Error("Kluge sch-category violation: " + entry.headword);
  if (category === "umlaut" && !hasActualUmlaut(display)) throw new Error("Kluge umlaut-category violation: " + entry.headword);
  if (category === "lang" && letterLength(displayBare(key, display)) <= 15) throw new Error("Kluge lang-category violation: " + entry.headword);
  return { key, show: display };
}

function validateEntry(entry, index) {
  const label = "Kluge entry " + (index + 1);
  if (!entry || typeof entry.headword !== "string" || !entry.headword.trim() || entry.headword !== entry.headword.trim()) {
    throw new Error(label + " has an invalid headword");
  }
  if (/[|\r\n]/.test(entry.headword)) throw new Error(label + " contains an unsafe delimiter");
  if (!WIKTIONARY_POS[entry.pos]) throw new Error(label + " has unsupported POS: " + entry.pos);
  if (entry.key !== undefined && entry.key !== normalize(entry.headword)) throw new Error(label + " has a stale normalized key");
  if (!Array.isArray(entry.targetCategories) || entry.targetCategories.length === 0 || new Set(entry.targetCategories).size !== entry.targetCategories.length) {
    throw new Error(label + " needs unique, nonempty target categories");
  }
  if (entry.reviewRequired !== false || !entry.validation || entry.validation.status !== "verified") {
    throw new Error(label + " is not cross-source verified");
  }
  if (!entry.source || entry.source.name !== "Kluge" || !Number.isInteger(entry.source.printedPage) || entry.source.printedPage < 1 || !Number.isInteger(entry.source.pdfPage)) {
    throw new Error(label + " lacks Kluge page provenance");
  }
  const dwds = entry.validation.dwds;
  const wiktionary = entry.validation.wiktionary;
  if (!dwds || typeof dwds.url !== "string" || !dwds.url.startsWith("https://www.dwds.de/") || !compatibleDwdsPos(entry.pos, dwds.pos)) {
    throw new Error(label + " lacks compatible DWDS validation");
  }
  if (!wiktionary || typeof wiktionary.url !== "string" || !wiktionary.url.startsWith("https://de.wiktionary.org/") || !Array.isArray(wiktionary.pos) || !wiktionary.pos.includes(WIKTIONARY_POS[entry.pos])) {
    throw new Error(label + " lacks compatible Wiktionary validation");
  }
  if (GENDERS[entry.pos]) {
    if (!Array.isArray(wiktionary.genders) || wiktionary.genders.length !== 1 || wiktionary.genders[0] !== GENDERS[entry.pos]) {
      throw new Error(label + " lacks an unambiguous Wiktionary gender");
    }
  }
  const targets = entry.targetCategories.map((category) => ({ category, ...assertCategoryMembership(entry, category) }));
  return targets;
}

function loadKlugeEntries(file) {
  const entries = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(entries)) throw new Error("Kluge entries must be an array");
  const byCategory = {};
  const headwords = new Set();
  const categoryKeys = new Set();
  entries.forEach((entry, index) => {
    const headwordKey = normalize(entry && entry.headword);
    if (headwords.has(headwordKey)) throw new Error("Duplicate Kluge headword: " + entry.headword);
    headwords.add(headwordKey);
    for (const target of validateEntry(entry, index)) {
      const id = target.category + "\0" + target.key;
      if (categoryKeys.has(id)) throw new Error("Duplicate Kluge category key: " + target.category + " " + target.key);
      categoryKeys.add(id);
      if (!byCategory[target.category]) byCategory[target.category] = [];
      byCategory[target.category].push({ entry, key: target.key, show: target.show });
    }
  });
  for (const rows of Object.values(byCategory)) rows.sort((a, b) => a.key.localeCompare(b.key));
  return { entries, byCategory };
}

module.exports = {
  BASE_CATEGORIES,
  MASTER_CATEGORIES,
  WIKTIONARY_POS,
  compatibleDwdsPos,
  categoryKey,
  categoryDisplay,
  assertCategoryMembership,
  validateEntry,
  loadKlugeEntries,
};
