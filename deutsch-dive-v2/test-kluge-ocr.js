const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  cleanLine,
  parsePageLines,
  headerForLines,
  parseAndFilter,
  runCli,
} = require("./kluge-ocr");

assert.equal(cleanLine(" **Aal**   m. 'Fisch' "), "Aal m. 'Fisch'");
assert.equal(cleanLine("--- Page 1 ---"), "");
assert.equal(cleanLine("\\frac{1}{2}"), "");

const variantRows = parsePageLines(["Knan m., Knän m. 'Vater', arch."], 451);
assert.equal(variantRows.length, 2);
assert.equal(variantRows[0].headword, "Knan");
assert.equal(variantRows[1].headword, "Knän");
assert.equal(variantRows[1].secondary, true);
assert.equal(variantRows[1].primaryHeadword, "Knan");
assert.equal(variantRows[1].printedPage, 381);

const result = parseAndFilter([
  { globalPage: 71, lines: ["a", "1", "aas", "Aal m. 'Fisch'", "Aas m. 'Orte'"] },
  { globalPage: 72, lines: ["Aal", "2", "Aas", "Aas m. 'Orte'", "Aal m. 'Fisch'", "Zoo m. 'Tierpark'"] },
  { globalPage: 73, lines: ["Knan", "3", "Knan", "Knan m., Knän m. 'Vater'"] },
]);
assert.equal(result.report.inputRows, 7);
assert.equal(result.report.acceptedRows, 5);
assert.equal(result.report.rejectedRows, 2);
assert.deepEqual(result.report.rejectionReasons, { "alphabetical-order": 1, "outside-page-bounds": 1 });
assert.equal(result.accepted.filter((row) => row.globalPage === 73).length, 2);
assert.equal(result.rejected.find((row) => row.headword === "Zoo").reason, "outside-page-bounds");
assert.equal(headerForLines(["# broken", "not-a-page"], 72).valid, false);

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "kluge-ocr-test-"));
try {
  const input = path.join(temp, "input");
  const output = path.join(temp, "output");
  fs.mkdirSync(input);
  fs.writeFileSync(path.join(input, "page-1.md"), "a\n1\naas\nAal m. 'Fisch'\n");
  const report = runCli([output, "71=" + input]);
  assert.equal(report.inputRows, 1);
  assert.equal(fs.existsSync(path.join(output, "candidates-accepted.json")), true);
  assert.equal(fs.existsSync(path.join(output, "filter-report.json")), true);
  assert.throws(() => runCli([path.join(__dirname, "src", "kluge", "raw-ocr")]), /outside the repository/);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

console.log("Kluge OCR parser, page-filter, and output-safety tests passed");
