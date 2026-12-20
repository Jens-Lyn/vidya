const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync, execFileSync } = require("child_process");
const {
  serializePrompt,
  serializeManifest,
  parsePrompt,
  loadGameBank,
  validateGameBank,
} = require("./game-bank");
const { auditGameBank, crossCategoryAudit, outputPath } = require("./audit-game-bank");
const { normalize } = require("./entry-pipeline");
const { reviewSourceConflicts } = require("./source-conflicts");

function baseEntries() {
  return [
    {
      slug: "tiere",
      prompt: {
        text: "Nenne ein Tier!",
        pack: "hund:30|katze:30|schwertwal:85|fisch:10|vogel:30|wolf:60|biber:60",
        aliasPack: "orca:schwertwal",
        compounds: { h: "u:nd:30" },
        show: { hund: "Hund" },
      },
    },
    {
      slug: "s",
      prompt: {
        text: "Nenne ein Wort mit S!",
        pack: "schwertwal:60|sand:60|sonne:60|stuhl:60|suppe:60|salz:60|see:60",
      },
    },
  ];
}

function writeFixture(root, entries) {
  fs.mkdirSync(path.join(root, "data"), { recursive: true });
  fs.mkdirSync(path.join(root, "src"), { recursive: true });
  const manifest = entries.map((entry) => {
    const parsed = parsePrompt(entry.prompt);
    const computed = {
      slug: entry.slug,
      text: entry.prompt.text,
      count: Object.keys(parsed.answers).length,
      aliases: parsed.aliasEntries.length,
    };
    fs.writeFileSync(path.join(root, "data", entry.slug + ".js"), serializePrompt(entry.prompt));
    return { ...computed, ...(entry.manifest || {}) };
  });
  fs.writeFileSync(path.join(root, "data", "manifest.js"), serializeManifest(manifest));
}

function withFixture(mutator, callback) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "deutschdive-bank-"));
  try {
    const entries = baseEntries();
    if (mutator) mutator(entries, root);
    writeFixture(root, entries);
    return callback(root, entries);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function codes(report) {
  return new Set(report.issues.map((issue) => issue.code));
}

withFixture(null, (root) => {
  const report = validateGameBank(root);
  assert.equal(report.ok, true, JSON.stringify(report.issues, null, 2));
  assert.equal(report.summary.answers, 14);
  assert.equal(report.summary.aliases, 1);
  const cross = crossCategoryAudit(loadGameBank(root));
  assert.equal(cross.summary.uniqueKeys, 13);
  assert.equal(cross.summary.sharedKeys, 1);
  assert.equal(cross.summary.scoreConflictKeys, 1);
  assert.deepEqual(cross.largestGroups[0].categories, ["tiere", "s"]);
  const audit = auditGameBank({ root, now: "2026-01-01T00:00:00.000Z" });
  assert.equal(audit.generatedAt, "2026-01-01T00:00:00.000Z");
  assert.equal(audit.dataChangesApplied, false);
  assert.equal(audit.summary.answers, 14);
  assert.equal(audit.summary.validationErrors, 0);
  assert.equal(audit.contentReview.counts["single-tier"], 1);
  assert.throws(() => outputPath(root, "data/report.json"), /cannot be inside/);
  assert.throws(() => outputPath(root, "src/report.json"), /cannot be inside/);
  assert.equal(outputPath(root, "reports/report.json"), path.join(root, "reports", "report.json"));
});

withFixture((entries) => { entries[0].prompt.pack += "|hund:60"; }, (root) => {
  assert.equal(codes(validateGameBank(root)).has("duplicate-pack-key"), true);
});

withFixture((entries) => { entries[0].prompt.pack += "|Hund:30"; }, (root) => {
  const report = validateGameBank(root);
  assert.equal(codes(report).has("normalized-key-collision"), true);
  assert.equal(codes(report).has("non-normalized-key"), true);
});

withFixture((entries) => { entries[0].prompt.pack += "|hund,katze:30"; }, (root) => {
  assert.equal(codes(validateGameBank(root)).has("unsafe-key"), true);
});

withFixture((entries) => { entries[0].prompt.pack = entries[0].prompt.pack.replace("hund:30", "hund:31"); }, (root) => {
  assert.equal(codes(validateGameBank(root)).has("invalid-points"), true);
});

withFixture((entries) => { entries[0].prompt.aliasPack = "orca:missing"; }, (root) => {
  assert.equal(codes(validateGameBank(root)).has("missing-alias-target"), true);
});

withFixture((entries) => { entries[0].prompt.aliasPack = "hund:schwertwal"; }, (root) => {
  assert.equal(codes(validateGameBank(root)).has("alias-answer-collision"), true);
});

withFixture((entries) => { entries[0].prompt.aliasPack = "orca:schwertwal|schwertwal:hund"; }, (root) => {
  assert.equal(codes(validateGameBank(root)).has("alias-chain"), true);
});

withFixture((entries) => { entries[0].manifest = { count: 99 }; }, (root) => {
  assert.equal(codes(validateGameBank(root)).has("count-mismatch"), true);
});

withFixture((entries) => { entries[0].prompt.compounds = { h: "u:nd:60" }; }, (root) => {
  assert.equal(codes(validateGameBank(root)).has("compound-score-mismatch"), true);
});

withFixture((entries) => { entries[1].prompt.pack = entries[1].prompt.pack.replace("sand:60", "hund:60"); }, (root) => {
  assert.equal(codes(validateGameBank(root)).has("category-violation"), true);
});

withFixture((entries) => { entries[0].prompt.show = { hund: "Katze", missing: "Missing" }; }, (root) => {
  const report = validateGameBank(root);
  assert.equal(codes(report).has("show-key-mismatch"), true);
  assert.equal(codes(report).has("orphan-show"), true);
});

withFixture((entries) => {
  entries[0].prompt.pack = "hund:30";
  entries[0].prompt.aliasPack = "";
  entries[0].prompt.compounds = {};
}, (root) => {
  const report = validateGameBank(root);
  assert.equal(report.ok, true, JSON.stringify(report.issues, null, 2));
  assert.equal(report.warnings.some((issue) => issue.code === "small-category"), true);
  const cli = spawnSync(process.execPath, [path.join(__dirname, "validate-game-bank.js"), "--root", root, "--max-warnings", "0"], { encoding: "utf8" });
  assert.equal(cli.status, 1, cli.stderr);
});

withFixture((entries) => {
  entries[0].prompt.gem = "hund";
  entries[0].manifest = { gem: "hund" };
}, (root) => {
  assert.equal(codes(validateGameBank(root)).has("gem-points"), true);
});

withFixture(null, (root) => {
  fs.writeFileSync(path.join(root, "data", "extra.js"), serializePrompt({ text: "Extra", pack: "hund:30" }));
  assert.equal(codes(validateGameBank(root)).has("unexpected-data-file"), true);
});

withFixture(null, (root) => {
  const cli = spawnSync(process.execPath, [path.join(__dirname, "validate-game-bank.js"), "--root", root, "--json"], { encoding: "utf8" });
  assert.equal(cli.status, 0, cli.stderr);
  assert.equal(JSON.parse(cli.stdout).ok, true);
});

{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "deutschdive-invalid-manifest-"));
  try {
    fs.mkdirSync(path.join(root, "data"), { recursive: true });
    fs.writeFileSync(path.join(root, "data", "manifest.js"), serializeManifest([{ slug: "../outside", text: "Bad", count: 1 }]));
    assert.equal(codes(validateGameBank(root)).has("bank-load"), true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

withFixture((entries) => {
  entries[1].prompt.pack = "soziooekonomisch:30";
}, (root) => {
  fs.writeFileSync(path.join(root, "src", "s.csv"), "sozioökonomisch\n");
  let audit = auditGameBank({ root, now: "2026-01-01T00:00:00.000Z" });
  assert.equal(audit.contentReview.counts["umlaut-boundary"] || 0, 0);
  fs.writeFileSync(path.join(root, "src", "s.csv"), "soziooekonomisch\n");
  audit = auditGameBank({ root, now: "2026-01-01T00:00:00.000Z" });
  assert.equal(audit.contentReview.counts["umlaut-boundary"], 1);
});

withFixture(null, (root) => {
  fs.writeFileSync(path.join(root, "src", "verben.csv"), "bosseln\r\nboßeln\r\n");
  const unreviewed = validateGameBank(root);
  assert.equal(codes(unreviewed).has("unreviewed-source-conflict"), true);
  fs.writeFileSync(path.join(root, "src", "entry-reviews.json"), JSON.stringify({ excludeAll: ["bosseln"] }));
  const reviewed = validateGameBank(root);
  assert.equal(codes(reviewed).has("unreviewed-source-conflict"), false);
  assert.equal(reviewSourceConflicts(root)[0].quarantined, true);
});

{
  const report = validateGameBank(__dirname);
  assert.equal(report.ok, true, JSON.stringify(report.issues.slice(0, 20), null, 2));
  assert.equal(report.summary.categories, 22);
  assert.ok(report.summary.answers > 490000);
  const conflicts = reviewSourceConflicts(__dirname);
  assert.equal(conflicts.length, 12);
  assert.ok(conflicts.every((conflict) => conflict.quarantined));
  const bank = loadGameBank(__dirname);
  const openEntries = {
    der: ["der sacklpicker"],
    die: ["die tonsillitis", "die tonsillitiden", "die urtikaria"],
    s: ["sacklpicker"],
    lang: ["akute-phase-reaktion", "akute-phase-proteine", "aktivitaetshypertrophie", "allgemeinanaesthesie"],
    umlaut: ["aktivitaetshypertrophie", "allgemeinanaesthesie"],
  };
  for (const [slug, keys] of Object.entries(openEntries)) {
    const category = bank.categories.find((entry) => entry.slug === slug);
    for (const key of keys) assert.equal(Object.hasOwn(category.parsed.answers, key), true, slug + " open-licence entry: " + key);
  }
  const dieCategory = bank.categories.find((entry) => entry.slug === "die");
  for (const key of ["die tonsillitisen", "die urtikariaen"]) {
    assert.equal(Object.hasOwn(dieCategory.parsed.answers, key), false, "unattested regularized plural: " + key);
  }
  const derCategory = bank.categories.find((entry) => entry.slug === "der");
  assert.equal(derCategory.parsed.aliases[normalize("der Oasch")], normalize("der Arsch"), "reviewed Oasch alias");
  for (const category of bank.categories) {
    for (const key of Object.keys(category.parsed.answers)) {
      assert.equal(key, normalize(key), category.slug + " normalized key: " + key);
      assert.equal(key.includes(","), false, category.slug + " comma-free key");
    }
    if (category.slug === "dativplural") {
      assert.ok(Object.keys(category.parsed.answers).every((key) => key.startsWith("den ") && key.endsWith("n")));
    }
    if (category.slug === "verben") assert.equal(Object.hasOwn(category.parsed.answers, "sich"), false);
    if (category.slug === "verbpraep") assert.equal(Object.hasOwn(category.parsed.answers, "achten sie auf"), false);
  }
}

{
  const source = fs.readFileSync(path.join(__dirname, "build.js"), "utf8");
  for (const name of ["MODALVERBEN", "REFLEXIV", "VERB_PRAEP"]) {
    const start = source.indexOf("const " + name);
    const end = source.indexOf(";", start);
    const values = new Function(source.slice(start, end + 1) + "; return " + name)();
    const normalized = values.map(normalize);
    assert.equal(new Set(normalized).size, normalized.length, name + " has no duplicate rows");
    assert.equal(normalized.some((value) => /(^|\s)sie(\s|$)/.test(value)), false, name + " has no formal-pronoun row");
  }
}

const realCli = execFileSync(process.execPath, [path.join(__dirname, "validate-game-bank.js"), "--json"], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
assert.equal(JSON.parse(realCli).ok, true);
console.log("Game-bank validator, audit, CLI, and legacy regression tests passed");
