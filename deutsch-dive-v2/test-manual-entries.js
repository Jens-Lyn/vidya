const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { readManualEntries, groupManualEntries } = require("./manual-entries");
const { loadGameBank, displayFor } = require("./game-bank");

const root = fs.mkdtempSync(path.join(os.tmpdir(), "deutschdive-manual-entries-"));
try {
  fs.mkdirSync(path.join(root, "src"));
  const file = path.join(root, "src", "manual-entries.csv");
  assert.deepEqual(readManualEntries(root), []);
  fs.writeFileSync(file, "slug,display,points\ndie,die Tonsillitis,60\nb,Baum,30\n");
  const entries = readManualEntries(root, new Set(["die", "b"]));
  assert.equal(entries.length, 2);
  assert.equal(entries[0].key, "die tonsillitis");
  assert.equal(entries[1].key, "baum");
  assert.equal(groupManualEntries(entries).get("die").length, 1);
  const invalid = [
    "die,die X\n",
    "unknown,X,30\n",
    "die,X,31\n",
    "die,X,3.5\n",
    "die,X|Y,30\n",
    "die,X:Y,30\n",
    "die,,30\n",
    "die,die X,60\ndie,die X,85\n",
    "die,die Ähre,60\ndie,die Aehre,85\n",
  ];
  for (const content of invalid) {
    fs.writeFileSync(file, content);
    assert.throws(() => readManualEntries(root, new Set(["die", "b"])), undefined, content);
  }
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}

const realEntries = readManualEntries(__dirname);
if (realEntries.length) {
  const bank = loadGameBank(__dirname);
  const categories = new Map(bank.categories.map((category) => [category.slug, category]));
  for (const entry of realEntries) {
    const category = categories.get(entry.slug);
    assert.ok(category, entry.slug);
    assert.equal(category.parsed.answers[entry.key], entry.points, entry.slug + " " + entry.key);
    assert.equal(displayFor(category.prompt, entry.key), entry.display, entry.slug + " display " + entry.key);
  }
  const reportPath = path.join(__dirname, "reports", "medizin-import-summary.json");
  if (fs.existsSync(reportPath)) {
    const report = JSON.parse(fs.readFileSync(reportPath, "utf8"));
    assert.equal(report.summary.newPlacements, realEntries.length);
    assert.equal(report.summary.unplacedForms, report.unplaced.length);
    const bySlug = {};
    for (const entry of realEntries) bySlug[entry.slug] = (bySlug[entry.slug] || 0) + 1;
    assert.deepEqual(bySlug, report.summary.bySlug);
  }
}

console.log("Manual-entry validation" + (realEntries.length ? " and generated-bank synchronization" : "") + " tests passed");
