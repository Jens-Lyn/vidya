const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { runPipeline } = require("./entry-pipeline");
const {
  PipelineValidationError,
  STAGES,
  planPipeline,
  validateMerging,
} = require("./pipeline-plan");
const { planConfig, runConfig } = require("./pipeline-cli");
const { serializeManifest, serializePrompt } = require("./game-bank");

const sources = [
  {
    name: "wikipedia",
    entries: [
      { value: "Fisch", id: "F1" },
      "Fische",
      "Orca",
      "Fisch (Begriffsklärung)",
    ],
  },
  {
    name: "wikidata",
    entries: [
      { value: "fisch", id: "Q152" },
      { value: "Schwertwal", id: "Q140" },
      "Fisches",
    ],
  },
];
const options = {
  aliases: { Orca: "Schwertwal" },
  frequency: { fisch: 4.6, schwertwal: 3.5 },
  existingEntries: [{ key: "fisch", points: 30, aliases: [] }],
  existingAnswers: { schwertwal: 60 },
};
const report = planPipeline(sources, options);

assert.equal(report.mode, "dry-run");
assert.equal(report.status, "review-required");
assert.equal(report.applyApproved, false);
assert.equal(report.gameBankWrites, "none");
assert.deepEqual(report.gates.map((gate) => gate.stage), STAGES);
assert.equal(report.gates.every((gate) => gate.status === "pass"), true);
assert.deepEqual(report.entries, runPipeline(sources, options).entries);
assert.equal(report.summary.candidates, 7);
assert.equal(report.summary.acceptedEntries, 3);
assert.equal(report.summary.newEntries, 1);
assert.equal(report.summary.existingEntries, 2);
assert.equal(report.summary.newAliases, 2);
assert.equal(report.summary.proposedMerges, 2);
assert.equal(report.summary.ambiguousMerges, 1);
assert.equal(report.summary.rejectedEntries, 1);
assert.equal(report.summary.rarityChanges, 1);
assert.equal(report.summary.duplicateRows, 1);
assert.equal(report.summary.crossSourceDuplicates, 1);
assert.deepEqual(report.newEntries.map((entry) => entry.key), ["fische"]);
assert.deepEqual(report.existingEntries.map((entry) => entry.key).sort(), ["fisch", "schwertwal"]);
assert.deepEqual(report.newAliases.map((alias) => alias.alias).sort(), ["fisches", "orca"]);
assert.equal(report.duplicateGroups.length, 1);
assert.equal(report.duplicateGroups[0].key, "fisch");
assert.equal(report.duplicateGroups[0].crossSource, true);
assert.deepEqual(report.rarityChanges, [{ key: "schwertwal", from: 60, to: 85, method: "corpus" }]);
assert.deepEqual(report.ambiguousMerges[0].keys, ["fisch", "fische"]);
assert.equal(report.rejected[0].reason, "disambiguation");
assert.equal(report.warnings.some((warning) => warning.code === "ambiguous-merge"), true);
assert.equal(report.warnings.some((warning) => warning.code === "rarity-change"), true);
assert.equal(report.warnings.some((warning) => warning.code === "unknown-frequency"), true);
assert.doesNotThrow(() => JSON.stringify(report));

const unambiguous = planPipeline([{ name: "test", entries: ["Fisch", "Fische"] }], {
  frequency: { fisch: 4.6 },
});
assert.equal(unambiguous.entries.length, 1);
assert.deepEqual(unambiguous.entries[0].aliases.map((alias) => alias.key), ["fische"]);
assert.equal(unambiguous.ambiguousMerges.length, 0);

assert.throws(
  () => planPipeline([{
    name: "duplicate-ids",
    entries: [{ value: "Fisch", id: "same" }, { value: "Hund", id: "same" }],
  }]),
  (error) => {
    assert.equal(error instanceof PipelineValidationError, true);
    assert.equal(error.stage, "aggregation");
    assert.equal(error.issues[0].code, "conflicting-source-id");
    assert.equal(error.gates.length, 1);
    assert.equal(error.gates[0].status, "fail");
    return true;
  }
);

assert.throws(
  () => planPipeline([{ name: "test", entries: ["Fisch"] }], {
    aliases: { Orca: "Schwertwal" },
  }),
  (error) => {
    assert.equal(error instanceof PipelineValidationError, true);
    assert.equal(error.stage, "merging");
    assert.equal(error.issues[0].code, "stage-error");
    assert.deepEqual(error.gates.map((gate) => gate.status), ["pass", "fail"]);
    return true;
  }
);

assert.throws(
  () => planPipeline([{ name: "test", entries: ["Fisch"] }], { fallback: 77 }),
  (error) => {
    assert.equal(error.stage, "rarity");
    assert.deepEqual(error.gates.map((gate) => gate.status), ["pass", "pass", "pass", "fail"]);
    return true;
  }
);

assert.throws(
  () => planPipeline([{ name: "test", entries: ["Fisch"] }], {
    gem: { status: "approved", key: "Missing", reviewer: "Jens" },
  }),
  (error) => {
    assert.equal(error.stage, "tiering");
    assert.deepEqual(error.gates.map((gate) => gate.status), ["pass", "pass", "pass", "pass", "fail"]);
    return true;
  }
);

const collisionIssues = validateMerging([
  { key: "a", aliases: [{ key: "b" }], provenance: [{}] },
  { key: "b", aliases: [], provenance: [{}] },
]);
assert.equal(collisionIssues.some((issue) => issue.code === "alias-canonical-collision"), true);

function listFiles(directory, base = directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return listFiles(absolute, base);
    return [path.relative(base, absolute)];
  }).sort();
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "deutsch-dive-plan-"));
try {
  fs.writeFileSync(path.join(temp, "source.json"), JSON.stringify(["Fisch", "Fische"]));
  const config = {
    sources: [{ name: "snapshot", file: "source.json" }],
    frequency: { fisch: 4.6 },
    output: "forbidden/result.json",
    reviewOutput: "forbidden/queue.json",
  };
  const configPath = path.join(temp, "config.json");
  fs.writeFileSync(configPath, JSON.stringify(config));
  const before = listFiles(temp);
  const planned = planConfig(configPath);
  assert.equal(planned.output, null);
  assert.equal(planned.report.mode, "dry-run");
  assert.deepEqual(listFiles(temp), before);
  assert.equal(fs.existsSync(path.join(temp, "forbidden")), false);

  const cli = spawnSync(process.execPath, [path.join(__dirname, "pipeline-cli.js"), "plan", configPath], { encoding: "utf8" });
  assert.equal(cli.status, 0, cli.stderr);
  assert.equal(JSON.parse(cli.stdout).mode, "dry-run");
  assert.deepEqual(listFiles(temp), before);
  assert.throws(() => planConfig(configPath, "config.json"), /Refusing to overwrite pipeline input/);
  assert.throws(() => planConfig(configPath, "reports/plan.txt"), /must use a .json extension/);
  assert.throws(() => planConfig(configPath, path.join(__dirname, "src", "plan.json")), /game-content directories/);
  assert.deepEqual(listFiles(temp), before);

  const written = planConfig(configPath, "reports/plan.json");
  assert.equal(written.output, path.join(temp, "reports", "plan.json"));
  assert.equal(fs.existsSync(written.output), true);
  assert.equal(fs.existsSync(path.join(temp, "forbidden")), false);
  const saved = JSON.parse(fs.readFileSync(written.output, "utf8"));
  assert.equal(saved.applyApproved, false);
  assert.equal(saved.gameBankWrites, "none");
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

const bankTemp = fs.mkdtempSync(path.join(os.tmpdir(), "deutsch-dive-existing-bank-"));
try {
  const bankRoot = path.join(bankTemp, "bank");
  fs.mkdirSync(path.join(bankRoot, "data"), { recursive: true });
  const manifest = [
    { slug: "one", text: "One", pack: "fisch:30|unbenutzt:60", aliasPack: "fische:fisch" },
    { slug: "two", text: "Two", pack: "fisch:60|anderer:10", aliasPack: "" },
  ];
  for (const entry of manifest) {
    const prompt = { text: entry.text, pack: entry.pack, aliasPack: entry.aliasPack, show: { fisch: "Fisch" } };
    fs.writeFileSync(path.join(bankRoot, "data", entry.slug + ".js"), serializePrompt(prompt));
  }
  fs.writeFileSync(path.join(bankRoot, "data", "manifest.js"), serializeManifest(manifest.map((entry) => ({
    slug: entry.slug,
    text: entry.text,
    count: entry.pack.split("|").length,
    aliases: entry.aliasPack ? entry.aliasPack.split("|").length : 0,
  }))));
  const bankSources = [{ name: "phond2", entries: [{ value: "Fisch", id: "1" }, { value: "Fische", id: "2" }, { value: "Neu", id: "3" }] }];
  const bankOptions = {
    existingBankRoot: bankRoot,
    frequency: { fisch: 4.6, fische: 4.5, neu: 3.2 },
    automaticPlurals: false,
    diacritics: false,
  };
  const bankReport = planPipeline(bankSources, bankOptions);
  assert.equal(bankReport.summary.newEntries, 1);
  assert.equal(bankReport.summary.existingEntries, 2);
  assert.deepEqual(bankReport.newEntries.map((entry) => entry.key), ["neu"]);
  assert.equal(bankReport.existingEntries.some((entry) => entry.key === "unbenutzt" || entry.key === "anderer"), false);
  const canonical = bankReport.existingEntries.find((entry) => entry.key === "fisch");
  assert.equal(canonical.existingPoints, null);
  assert.deepEqual(canonical.categories, ["one", "two"]);
  assert.deepEqual(canonical.pointsByCategory, { one: 30, two: 60 });
  const alias = bankReport.existingEntries.find((entry) => entry.key === "fische");
  assert.equal(alias.matchedKey, "fisch");
  assert.equal(alias.matchedViaAlias, true);
  assert.equal(bankReport.scoreConflicts.length, 2);
  assert.equal(bankReport.scoreConflicts[0].points, null);
  assert.deepEqual(bankReport.scoreConflicts[0].pointsByCategory, { one: 30, two: 60 });

  fs.writeFileSync(path.join(bankTemp, "source.json"), JSON.stringify(bankSources[0].entries));
  const configPath = path.join(bankTemp, "config.json");
  fs.writeFileSync(configPath, JSON.stringify({
    sources: [{ name: "phond2", file: "source.json" }],
    existingBankRoot: "bank",
    frequency: bankOptions.frequency,
    automaticPlurals: false,
    diacritics: false,
    output: "forbidden.json",
  }));
  const configured = planConfig(configPath);
  assert.equal(configured.report.summary.existingEntries, 2);
  assert.equal(configured.report.scoreConflicts.length, 2);
  assert.throws(() => runConfig(configPath), /dry-run-only/);
  assert.equal(fs.existsSync(path.join(bankTemp, "forbidden.json")), false);
} finally {
  fs.rmSync(bankTemp, { recursive: true, force: true });
}

console.log("Pipeline dry-run and stage-gate tests passed");
