const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  cleanRow,
  collectAbbreviations,
  classifyForm,
  createClassifier,
  createScoring,
  placementsFor,
  planImport,
  main,
} = require("./medizin-import");
const { loadGameBank } = require("./game-bank");
const { normalize } = require("./entry-pipeline");

const root = __dirname;
const classifier = createClassifier(root);
const score = createScoring(root);
const bank = loadGameBank(root);
const importBank = {
  ...bank,
  categories: bank.categories.map((category) => ({
    ...category,
    parsed: { ...category.parsed, answers: { ...category.parsed.answers }, aliases: { ...category.parsed.aliases } },
  })),
};
for (const category of importBank.categories) {
  for (const key of ["adlreinolstaltisch", "das atmen", "die laelvulloise"]) {
    delete category.parsed.answers[key];
    delete category.parsed.aliases[key];
  }
}
const abbreviations = collectAbbreviations(["AIDS", "ABO", "2,3-DIPG", "A."]);

function cleaned(raw) {
  const result = cleanRow(raw, abbreviations, classifier.knownNouns);
  assert.equal(result.rejection, undefined, raw + ": " + result.rejection);
  return result;
}

function slugs(raw) {
  const result = cleaned(raw);
  return placementsFor(result, classifyForm(result, classifier), classifier).map((entry) => entry.slug);
}

assert.equal(cleaned("Bairy**to**l**se *f").form, "Bairytolse");
assert.equal(cleaned("Bairy**to**l**se *f").label, "f");
assert.equal(cleaned("Allve/o/le").form, "Allveole");
assert.equal(cleaned("Alt/ru/is/mus").form, "Altruismus");
assert.equal(cleanRow("Calcium/Phosphor-Quotient", abbreviations, classifier.knownNouns).rejection, "alternative-or-formatting");
assert.equal(cleanRow("Ablatio placentae", abbreviations, classifier.knownNouns).rejection, "multiword");
assert.equal(cleanRow("-ämie", abbreviations, classifier.knownNouns).rejection, "affix");
assert.equal(cleanRow("Acantho-, acantho-", abbreviations, classifier.knownNouns).rejection, "multi-form");
assert.equal(cleanRow("AIDS", abbreviations, classifier.knownNouns).rejection, "abbreviation");
assert.equal(cleanRow("Aids-Virus", abbreviations, classifier.knownNouns).rejection, "abbreviation");
assert.equal(cleanRow("ABO-System", abbreviations, classifier.knownNouns).rejection, "abbreviation");
assert.equal(cleanRow("2,3-DIPG", abbreviations, classifier.knownNouns).rejection, "abbreviation");
assert.equal(cleanRow("Abscessus", abbreviations, classifier.knownNouns).rejection, "direct-latin");
assert.equal(cleanRow("Ampulla", abbreviations, classifier.knownNouns).rejection, "direct-latin");
assert.equal(cleanRow("Angina", abbreviations, classifier.knownNouns).rejection, undefined);
assert.equal(cleanRow("Tonsillitis", abbreviations, classifier.knownNouns).rejection, undefined);

assert.equal(classifyForm(cleaned("Base**line *nt"), classifier).gender, "das");
assert.equal(classifyForm(cleaned("Base**line *nt"), classifier).genderEvidence, "explicit");
assert.equal(classifyForm(cleaned("Dotter m"), classifier).gender, "der");
assert.equal(classifyForm(cleaned("origalnoigen adj"), classifier).pos, "adjective");
assert.equal(classifyForm(cleaned("origalnoigen adj"), classifier).posEvidence, "explicit");
assert.equal(classifyForm(cleaned("perkultieren** *v"), classifier).pos, "verb");
assert.equal(classifyForm(cleaned("Atmen"), classifier).gender, "das");
assert.equal(classifyForm(cleaned("Atmen"), classifier).genderEvidence.rule, "nominalized-verb");
assert.equal(classifyForm(cleaned("Adlreinalin"), classifier).gender, null);

for (const slug of ["adjektive", "lang", "sch"]) assert.ok(slugs("adlreinolstaltisch").includes(slug), slug);
assert.equal(slugs("adlreinolstaltisch").includes("verben"), false);
assert.equal(slugs("zirkumvasikullär").includes("steigerung"), false);
assert.equal(slugs("billifer").includes("steigerung"), false);
assert.ok(slugs("kleiner").includes("steigerung"));
assert.ok(slugs("größer").includes("steigerung"));
assert.equal(classifyForm(cleaned("β-Lactamasehemmer"), classifier).pos, "noun");
assert.equal(slugs("β-Lactamasehemmer").includes("steigerung"), false);
assert.equal(slugs("β-Lactamasehemmer").includes("adjektive"), false);
assert.equal(slugs("anlaelrolgen").includes("trennbar"), false);
assert.ok(slugs("anlaelrolgen *v").includes("trennbar"));
assert.ok(slugs("abklingen *v").includes("verben"));
assert.ok(slugs("abklingen *v").includes("trennbar"));
assert.ok(slugs("Schambein").includes("kompositum"));
assert.ok(slugs("Balsal**z**e**l**l**en *pl").includes("die"));

const lines = ["adlreinolstaltisch", "Tonsillitis", "AIDS", "Abscessus", "Atmen", "Dotter m", "Adlreinalin", "Lälvulloise", "Laelvulloise"];
const first = planImport(lines, { root, classifier, score, bank: importBank });
const second = planImport(lines, { root, classifier, score, bank: importBank });
assert.equal(first.manualCsv, second.manualCsv);
assert.deepEqual(first.report.summary, second.report.summary);
assert.ok(first.report.entries.some((entry) => entry.slug === "adjektive" && entry.key === "adlreinolstaltisch"));
assert.ok(first.report.entries.some((entry) => entry.slug === "das" && entry.key === "das atmen"));
assert.equal(first.report.entries.some((entry) => entry.key === "die tonsillitis"), false);
assert.equal(first.report.entries.some((entry) => entry.key.includes("abscessus")), false);
assert.equal(first.report.entries.some((entry) => entry.key.includes("aids")), false);
assert.equal(first.report.entries.some((entry) => entry.key.includes("adlreinalin") && ["der", "die", "das"].includes(entry.slug)), false);
const duplicate = first.report.entries.filter((entry) => entry.key === "die laelvulloise");
assert.equal(duplicate.length, 1);
assert.equal(duplicate[0].display, "die Lälvulloise");
assert.deepEqual(duplicate[0].sourceRows, [8, 9]);
assert.equal(first.report.summary.violationCounts && Object.keys(first.report.summary.violationCounts).length, 0);
assert.equal(first.manualCsv.split("\n")[0], "slug,display,points");
assert.equal(first.manualCsv.trim().split("\n").length, first.report.entries.length + 1);
const ids = first.report.entries.map((entry) => entry.slug + "\u0000" + entry.key);
assert.equal(new Set(ids).size, ids.length);
for (const entry of first.report.entries) {
    assert.equal(entry.key, normalize(entry.display));
    assert.ok([10, 15, 30, 60, 85, 100].includes(entry.points));
}

const input = path.join(root, "src", "manual-entries.csv");
assert.throws(() => main([input, input]), /Report must differ from input/);
assert.throws(() => main([input, path.join(os.tmpdir(), "medizin-report.txt")]), /\.json extension/);
assert.throws(() => main([input, path.join(root, "src", "report.json")]), /game-content directories/);
assert.throws(() => main([input, path.join(os.tmpdir(), "medizin-report.json"), "--write", path.join(os.tmpdir(), "manual.csv")]), /can only be written/);
assert.throws(() => main([input, path.join(os.tmpdir(), "medizin-existing-report.json"), "--write", input]), /without --force/);
const emptyInput = path.join(os.tmpdir(), "medizin-empty-" + process.pid + ".txt");
const emptyReport = path.join(os.tmpdir(), "medizin-empty-" + process.pid + ".json");
const manualBefore = fs.readFileSync(input, "utf8");
fs.writeFileSync(emptyInput, "adlreinolstaltisch\n");
fs.rmSync(emptyReport, { force: true });
assert.throws(() => main([emptyInput, emptyReport, "--write", input, "--force"]), /empty plan/);
assert.equal(fs.readFileSync(input, "utf8"), manualBefore);
assert.equal(fs.existsSync(emptyReport), false);
fs.rmSync(emptyInput, { force: true });

console.log("Medizin import cleaning, classification, deduplication, and overwrite-safety tests passed");
