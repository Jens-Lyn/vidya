const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const {
  PROFILES,
  createWeightedSampler,
  simulateBalance,
  markdownReport,
  outputPath,
  dateForRound,
  percentile,
} = require("./balance-simulator");
const core = require("./game-core");

function averageSample(profile, gameMode, seed) {
  const sampler = createWeightedSampler(["common", "rare"], [10, 100], PROFILES[profile][gameMode]);
  const rng = core.mulberry32(seed);
  let total = 0;
  const rounds = 4000;
  for (let index = 0; index < rounds; index++) total += sampler.points[sampler.sample(rng)];
  return total / rounds;
}

const casualDive = averageSample("casual", "dive", 12345);
const strategicDive = averageSample("strategic", "dive", 12345);
assert.ok(strategicDive > casualDive, "strategic Dive sampling favors rarer base answers");
const casualCruise = averageSample("casual", "cruise", 12345);
const expertCruise = averageSample("expert", "cruise", 12345);
assert.ok(expertCruise < casualCruise, "expert Cruise sampling favors more common base answers");
assert.ok(core.cruisePoints(10) > core.cruisePoints(100), "Cruise rewards common answers");
assert.equal(percentile([0, 100], 0.1), 10);
assert.equal(percentile([0, 100], 0.5), 50);
assert.equal(percentile([0, 100], 0.9), 90);
const zeroWeight = createWeightedSampler(["disabled", "enabled"], [10, 100], { 10: 0, 100: 1 });
assert.equal(zeroWeight.sample(() => 0), 1);
const boundarySampler = createWeightedSampler(["first", "second"], [10, 100], { 10: 1, 100: 1 });
assert.equal(boundarySampler.sample(() => 0), 0);
assert.equal(boundarySampler.sample(() => 0.5), 1);
assert.equal(boundarySampler.sample(() => 0.999999), 1);
assert.equal(dateForRound("2026-02-28", 1), "2026-03-01");
assert.equal(dateForRound("2028-02-28", 1), "2028-02-29");
assert.throws(() => dateForRound("2026-02-30", 0), /Invalid start date/);
assert.throws(() => simulateBalance({ rounds: 0 }), /rounds/);
assert.throws(() => simulateBalance({ profiles: "unknown" }), /Invalid profiles/);
assert.throws(() => simulateBalance({ startDate: "2026-02-30" }), /Invalid start date/);

const options = {
  root: __dirname,
  rounds: 2,
  seed: 99173,
  startDate: "2026-01-01",
  now: "2026-01-01T00:00:00.000Z",
};
const first = simulateBalance(options);
const second = simulateBalance(options);
assert.deepEqual(first, second, "same seed and options produce identical reports");
assert.equal(first.scenariosRun, 32);
assert.equal(first.totalRounds, 64);
assert.equal(first.totalAnswers, 448);
assert.equal(first.generatedAt, options.now);
for (const scenario of first.scenarios) {
  assert.equal(scenario.rounds, 2);
  assert.equal(scenario.answers, 14);
  assert.ok(scenario.minScore >= 0 && scenario.maxScore <= core.MAX_TOTAL);
  assert.ok(scenario.averageScore >= 0 && scenario.averageScore <= core.MAX_TOTAL);
  assert.ok(scenario.zeroScoreRounds >= 0 && scenario.zeroScoreRounds <= 100);
  assert.ok(scenario.repeatAnswerRounds >= 0 && scenario.repeatAnswerRounds <= 100);
  assert.equal(Object.keys(scenario.categoryAppearanceRates).length, 22);
  assert.equal(Object.keys(scenario.milestoneRates).length, 3);
}

for (const schedule of ["daily", "practice"]) {
  for (const diveMode of ["schnupper", "tief"]) {
    const group = first.scenarios.filter((scenario) => scenario.schedule === schedule && scenario.diveMode === diveMode);
    assert.equal(group.length, 8);
    for (const scenario of group.slice(1)) {
      assert.deepEqual(scenario.categoryAppearanceRates, group[0].categoryAppearanceRates, "category draws are controlled across player and game modes");
    }
  }
}

const markdown = markdownReport(first);
assert.ok(markdown.includes("Model boundaries"));
assert.ok(markdown.includes("not measured human behavior"));
assert.ok(markdown.includes("daily | schnupper | dive | random"));
assert.throws(() => outputPath(__dirname, "data/report.json"), /cannot be inside/);
assert.throws(() => outputPath(__dirname, "src/report.json"), /cannot be inside/);

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "deutschdive-balance-test-"));
try {
  const jsonFile = path.join(temp, "balance.json");
  const markdownFile = path.join(temp, "balance.md");
  const cli = spawnSync(process.execPath, [
    path.join(__dirname, "balance-simulator.js"),
    "--rounds", "1",
    "--seed", "77",
    "--profiles", "casual",
    "--game-modes", "dive",
    "--dive-modes", "tief",
    "--schedules", "daily",
    "--output", jsonFile,
    "--markdown", markdownFile,
  ], { encoding: "utf8" });
  assert.equal(cli.status, 0, cli.stderr);
  const report = JSON.parse(fs.readFileSync(jsonFile, "utf8"));
  assert.equal(report.scenariosRun, 1);
  assert.equal(report.totalRounds, 1);
  assert.equal(report.scenarios[0].profile, "casual");
  assert.ok(fs.readFileSync(markdownFile, "utf8").includes("Balance simulation") || fs.readFileSync(markdownFile, "utf8").includes("balance simulation"));
  const protectedOutput = spawnSync(process.execPath, [path.join(__dirname, "balance-simulator.js"), "--rounds", "1", "--output", "data/forbidden.json"], { encoding: "utf8" });
  assert.equal(protectedOutput.status, 1);
  assert.ok(protectedOutput.stderr.includes("cannot be inside"));
  const invalidRoot = spawnSync(process.execPath, [path.join(__dirname, "balance-simulator.js"), "--root", temp, "--rounds", "1"], { encoding: "utf8" });
  assert.equal(invalidRoot.status, 1);
  assert.ok(invalidRoot.stderr.includes("Game-bank validation failed"));
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

console.log("Balance simulator determinism, sampling, CLI, and real-bank tests passed");
