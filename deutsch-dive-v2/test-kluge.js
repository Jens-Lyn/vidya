const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const { normalize } = require("./entry-pipeline");
const { auditKluge } = require("./kluge-audit");
const {
  assertCategoryMembership,
  categoryDisplay,
  categoryKey,
  loadKlugeEntries,
  validateEntry,
} = require("./kluge-source");

const ROOT = __dirname;
const ENTRIES_FILE = path.join(ROOT, "src", "kluge", "entries.json");

function fixture(overrides = {}) {
  return {
    headword: "Bär",
    key: "baer",
    pos: "m.",
    targetCategories: ["der", "b", "umlaut"],
    reviewRequired: false,
    source: { name: "Kluge", printedPage: 1, pdfPage: 71 },
    validation: {
      status: "verified",
      dwds: { pos: "Substantiv", url: "https://www.dwds.de/wb/Baer" },
      wiktionary: { pos: ["Substantiv"], genders: ["m"], url: "https://de.wiktionary.org/wiki/Baer" },
    },
    ...overrides,
  };
}

assert.equal(normalize("Aperçu"), "aperçu");
assert.equal(categoryKey(fixture(), "der"), "der baer");
assert.equal(categoryDisplay(fixture(), "der"), "der Bär");
assert.equal(categoryKey(fixture(), "b"), "baer");
assert.deepEqual(validateEntry(fixture(), 0).map((target) => target.category), ["der", "b", "umlaut"]);
assert.throws(() => validateEntry(fixture({ pos: "f.", targetCategories: ["die"] }), 0), /gender|POS|target/i);
assert.throws(() => validateEntry(fixture({ targetCategories: ["die"] }), 0), /POS\/target/);
assert.throws(() => validateEntry(fixture({ validation: { ...fixture().validation, wiktionary: { ...fixture().validation.wiktionary, genders: ["f"] } } }), 0), /gender/);
assert.throws(() => validateEntry(fixture({ reviewRequired: true }), 0), /verified/);
assert.throws(() => validateEntry(fixture({ source: { name: "Kluge" } }), 0), /provenance/);
assert.throws(() => validateEntry(fixture({ headword: "bad|word", key: "bad|word" }), 0), /delimiter/);
assert.throws(() => assertCategoryMembership(fixture({ headword: "Aal", key: "aal", pos: "m.", targetCategories: ["b"] }), "b"), /b-category/);

const tempFile = path.join(ROOT, "src", "kluge", ".test-entries.json");
try {
  fs.writeFileSync(tempFile, JSON.stringify([fixture(), fixture()]));
  assert.throws(() => loadKlugeEntries(tempFile), /Duplicate Kluge headword/);
} finally {
  fs.rmSync(tempFile, { force: true });
}

const { entries, byCategory } = loadKlugeEntries(ENTRIES_FILE);
const report = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "kluge", "report.json"), "utf8"));
assert.equal(entries.length, 431);
assert.equal(Object.values(byCategory).reduce((sum, rows) => sum + rows.length, 0), 595);
assert.equal(report.import.entries, entries.length);
assert.equal(report.import.canonicalOnly, true);
assert.equal(report.import.generatedFormsAdded, 0);
assert.deepEqual(report.import.semanticCategoriesAdded, []);
for (const entry of entries) {
  assert.equal(entry.reviewRequired, false);
  assert.equal(entry.validation.status, "verified");
  assert.equal(entry.source.name, "Kluge");
  assert.equal(Object.prototype.hasOwnProperty.call(entry, "line"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(entry, "rest"), false);
  for (const category of entry.targetCategories) {
    assert.equal(["der", "die", "das", "verben", "adjektive", "b", "s", "sch", "umlaut", "lang"].includes(category), true);
  }
}

function readPrompt(slug) {
  const sandbox = { window: {} };
  new Function("window", fs.readFileSync(path.join(ROOT, "data", slug + ".js"), "utf8"))(sandbox.window);
  return sandbox.window.PROMPTS[0];
}

function answerKeys(prompt) {
  const keys = new Set();
  for (const pair of (prompt.pack || "").split("|")) {
    const index = pair.lastIndexOf(":");
    if (index > 0) keys.add(pair.slice(0, index));
  }
  for (const [head, listing] of Object.entries(prompt.compounds || {})) {
    for (const part of listing.split(",")) {
      const first = part.indexOf(":");
      const last = part.lastIndexOf(":");
      if (first > 0 && last > first) keys.add(head + part.slice(0, first) + part.slice(first + 1, last));
    }
  }
  return keys;
}

for (const [slug, rows] of Object.entries(byCategory)) {
  const prompt = readPrompt(slug);
  const keys = answerKeys(prompt);
  const indexed = new Set(prompt.klugePack || []);
  for (const row of rows) {
    assert.equal(keys.has(row.key), true, slug + " missing Kluge answer " + row.key);
    assert.equal(indexed.has(row.key), true, slug + " missing Kluge provenance index " + row.key);
  }
}

for (const name of ["review-queue.json", "duplicates.json", "alias-proposals.json"]) {
  const rows = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "kluge", name), "utf8"));
  for (const row of rows) {
    assert.equal(Object.prototype.hasOwnProperty.call(row, "line"), false, name + " leaked OCR line");
    assert.equal(Object.prototype.hasOwnProperty.call(row, "rest"), false, name + " leaked OCR rest");
  }
}
const aliasProposals = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "kluge", "alias-proposals.json"), "utf8"));
assert.equal(aliasProposals.every((row) => row.reviewRequired === true && row.automaticAlias === false), true);
assert.equal(auditKluge("verify", ROOT).ok, true);

console.log("Kluge source, dedupe, provenance, and generated-data tests passed");
