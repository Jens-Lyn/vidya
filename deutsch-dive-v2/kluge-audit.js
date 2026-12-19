const fs = require("fs");
const path = require("path");
const { loadKlugeEntries } = require("./kluge-source");

function readPrompt(root, slug) {
  const sandbox = { window: {} };
  new Function("window", fs.readFileSync(path.join(root, "data", slug + ".js"), "utf8"))(sandbox.window);
  return sandbox.window.PROMPTS[0];
}

function promptKeys(prompt) {
  const answers = new Set();
  const aliases = new Set();
  for (const pair of (prompt.pack || "").split("|")) {
    const index = pair.lastIndexOf(":");
    if (index > 0) answers.add(pair.slice(0, index));
  }
  for (const [head, listing] of Object.entries(prompt.compounds || {})) {
    for (const part of listing.split(",")) {
      const first = part.indexOf(":");
      const last = part.lastIndexOf(":");
      if (first > 0 && last > first) answers.add(head + part.slice(0, first) + part.slice(first + 1, last));
    }
  }
  for (const pair of (prompt.aliasPack || "").split("|")) {
    const index = pair.lastIndexOf(":");
    if (index > 0) aliases.add(pair.slice(0, index));
  }
  return { answers, aliases };
}

function auditKluge(mode = "plan", root = __dirname) {
  if (!["plan", "verify"].includes(mode)) throw new Error("Kluge audit mode must be plan or verify");
  const { entries, byCategory } = loadKlugeEntries(path.join(root, "src", "kluge", "entries.json"));
  const collisions = [];
  const missing = [];
  const indexMissing = [];
  const unexpectedIndex = [];
  const indexWithoutAnswer = [];
  const wouldAdd = [];
  let targets = 0;
  for (const [slug, rows] of Object.entries(byCategory)) {
    const prompt = readPrompt(root, slug);
    const { answers, aliases } = promptKeys(prompt);
    const indexed = new Set(prompt.klugePack || []);
    for (const row of rows) {
      targets += 1;
      const exists = answers.has(row.key);
      const alias = aliases.has(row.key);
      if (alias || (mode === "plan" && exists)) collisions.push({ category: slug, key: row.key, headword: row.entry.headword, answer: exists, alias });
      if (mode === "plan" && !exists && !alias) wouldAdd.push({ category: slug, key: row.key });
      if (mode === "verify" && !exists) missing.push({ category: slug, key: row.key });
      if (mode === "verify" && !indexed.has(row.key)) indexMissing.push({ category: slug, key: row.key });
    }
    if (mode === "verify") {
      const expected = new Set(rows.map((row) => row.key));
      for (const key of indexed) {
        if (!expected.has(key)) unexpectedIndex.push({ category: slug, key });
        if (!answers.has(key)) indexWithoutAnswer.push({ category: slug, key });
      }
    }
  }
  const report = {
    mode,
    applyApproved: false,
    gameBankWrites: "none",
    entries: entries.length,
    targets,
    wouldAdd: wouldAdd.length,
    collisions,
    missing,
    indexMissing,
    unexpectedIndex,
    indexWithoutAnswer,
    ok: collisions.length === 0 && missing.length === 0 && indexMissing.length === 0 && unexpectedIndex.length === 0 && indexWithoutAnswer.length === 0,
  };
  return report;
}

function main() {
  const mode = process.argv[2] || "plan";
  const report = auditKluge(mode);
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exitCode = 1;
}

if (require.main === module) main();

module.exports = { auditKluge, promptKeys, readPrompt };
