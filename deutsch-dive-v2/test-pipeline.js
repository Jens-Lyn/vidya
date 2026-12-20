const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  applyAliasMap,
  assignRarity,
  cleanEntries,
  createReviewQueue,
  mergeEntries,
  normalize,
  reviewedPoints,
  runPipeline,
  selectGem,
} = require("./entry-pipeline");
const { runConfig } = require("./pipeline-cli");

assert.equal(normalize("  Schön   fisk "), "schoen fisk");
assert.equal(normalize("  SCHO\u0308N  "), "schoen");

const sources = [
  {
    name: "wikipedia",
    entries: [
      { value: "Fisch", id: "fish-article" },
      "Fische",
      "Fisch (Begriffsklärung)",
      "Orca",
      "Café",
      "https://example.test/Fisch",
    ],
  },
  {
    name: "wikidata",
    entries: [
      { value: "fisch", id: "Q152" },
      { value: "Schwertwal", id: "Q140" },
      { value: "Killerwal", id: "Q140-alias" },
      "Cafe",
    ],
  },
];
const reviews = {
  fisch: { status: "pending", proposedBy: "llm", points: 100, reviewer: "", note: "Needs review" },
  schwertwal: { status: "approved", proposedBy: "llm", points: 85, reviewer: "Jens", note: "Confirmed" },
};
const result = runPipeline(sources, {
  aliases: { Orca: "Schwertwal", Killerwal: "Schwertwal" },
  frequency: { fisch: 4.6, schwertwal: 3.9, cafe: 5.0 },
  fallback: 60,
  reviews,
  sourcePriority: ["wikidata", "wikipedia"],
});

assert.equal(result.stats.aggregation.candidates, 10);
assert.equal(result.stats.aggregation.sources, 2);
assert.equal(result.stats.cleaning.rejected, 2);
assert.deepEqual(result.entries.map((entry) => entry.key), ["cafe", "fisch", "schwertwal"]);
const fish = result.entries.find((entry) => entry.key === "fisch");
assert.equal(fish.points, 30);
assert.equal(fish.rarity.method, "corpus");
assert.equal(fish.rarity.reviewStatus, "pending");
assert.deepEqual(fish.sources, ["wikidata", "wikipedia"]);
assert.deepEqual(fish.aliases.map((alias) => alias.key), ["fische"]);
assert.equal(fish.provenance.length, 3);
const whale = result.entries.find((entry) => entry.key === "schwertwal");
assert.equal(whale.display, "Schwertwal");
assert.equal(whale.points, 85);
assert.equal(whale.rarity.method, "llm+manual");
assert.deepEqual(whale.aliases.map((alias) => alias.key), ["killerwal", "orca"]);
const cafe = result.entries.find((entry) => entry.key === "cafe");
assert.deepEqual(cafe.aliases.map((alias) => alias.key), ["café"]);
assert.deepEqual(result.rejected.map((entry) => entry.reason).sort(), ["disambiguation", "not-an-answer"]);

const gemmed = selectGem(result.entries, { status: "approved", key: "Schwertwal", reviewer: "Jens" });
assert.equal(gemmed.filter((entry) => entry.gem).length, 1);
assert.equal(gemmed.find((entry) => entry.key === "schwertwal").points, 100);
assert.equal(gemmed.find((entry) => entry.key === "schwertwal").rarity.method, "manual-gem");
assert.throws(() => selectGem(result.entries, { status: "approved", key: "missing", reviewer: "Jens" }), /not a cleaned canonical entry/);
assert.throws(() => selectGem(result.entries, { status: "approved", key: "fisch", reviewer: "" }), /needs a reviewer/);

const explicitPlural = mergeEntries([
  { value: "Hund", source: "one", sourceId: "1" },
  { value: "Hunde", source: "two", sourceId: "2" },
], { automaticPlurals: false, plurals: { Hunde: "Hund" } });
assert.equal(explicitPlural.length, 1);
assert.equal(explicitPlural[0].key, "hund");
assert.deepEqual(explicitPlural[0].aliases.map((alias) => alias.key), ["hunde"]);

const obscured = cleanEntries([{ key: "unbekannt", display: "Unbekannt", sources: ["test"] }], {
  obscureBelow: 2,
  frequency: {},
});
assert.equal(obscured.entries.length, 0);
assert.equal(obscured.rejected[0].reason, "obscure");
const outsideIntent = cleanEntries([{ key: "hund", display: "Hund", sources: ["test"] }], {
  filter: () => false,
});
assert.equal(outsideIntent.rejected[0].reason, "outside-intent");

const aliasedAnswers = applyAliasMap(
  { schwertwal: 30, orca: 30, killerwal: 30 },
  {},
  { Orca: "Schwertwal", Killerwal: "Orca" }
);
assert.deepEqual(aliasedAnswers.answers, { schwertwal: 30 });
assert.deepEqual(aliasedAnswers.aliases, { orca: "schwertwal", killerwal: "schwertwal" });
assert.throws(() => applyAliasMap({ fisch: 30 }, {}, { Orca: "Schwertwal" }), /target is missing/);
assert.throws(() => applyAliasMap({ fisch: 30 }, { a: "b", b: "a" }, {}), /cycle/);

assert.equal(reviewedPoints({ status: "pending", points: 100 }), null);
assert.equal(reviewedPoints({ status: "approved", proposedBy: "manual", tier: "selten", reviewer: "Jens" }), 60);
assert.throws(() => reviewedPoints({ status: "approved", proposedBy: "llm", points: 100, reviewer: "" }), /reviewer/);
const queueEntries = assignRarity([{ key: "unbekannt", display: "Unbekannt", sources: [] }], { fallback: 60 });
const queue = createReviewQueue(queueEntries, { limit: 10 });
assert.equal(queue.unbekannt.status, "pending");
assert.equal(queue.unbekannt.proposedBy, "llm");
assert.equal(queue.unbekannt.suggestedPoints, 60);

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "deutsch-dive-pipeline-"));
try {
  fs.writeFileSync(path.join(temp, "source.json"), JSON.stringify(["Fisch", "Fische"]));
  fs.writeFileSync(path.join(temp, "frequency.json"), JSON.stringify({ fisch: 4.6 }));
  fs.writeFileSync(path.join(temp, "reviews.json"), JSON.stringify({ fisch: reviews.fisch }));
  const config = {
    sources: [{ name: "snapshot", file: "source.json" }],
    frequencyFile: "frequency.json",
    reviewsFile: "reviews.json",
    output: "artifacts/result.json",
    reviewOutput: "artifacts/review/queue.json",
  };
  const configPath = path.join(temp, "config.json");
  fs.writeFileSync(configPath, JSON.stringify(config));
  const cli = runConfig(configPath);
  assert.equal(cli.result.entries.length, 1);
  assert.equal(fs.existsSync(cli.output), true);
  const writtenQueue = JSON.parse(fs.readFileSync(path.join(temp, "artifacts", "review", "queue.json"), "utf8"));
  assert.equal(writtenQueue.fisch.status, "pending");
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

const gameSource = fs.readFileSync(path.join(__dirname, "game.js"), "utf8");
const parserSource = gameSource.slice(gameSource.indexOf("function parsePacks"), gameSource.indexOf("function display"));
const graderSource = gameSource.slice(gameSource.indexOf("function gradeAnswer"), gameSource.indexOf("function sampleAnswer"));
function readPrompt(slug) {
  const sandbox = { window: {} };
  new Function("window", fs.readFileSync(path.join(__dirname, "data", slug + ".js"), "utf8"))(sandbox.window);
  return sandbox.window.PROMPTS[0];
}
for (const slug of ["lang", "der", "die", "das"]) {
  const compoundPrompt = readPrompt(slug);
  const packed = {};
  for (const pair of compoundPrompt.pack.split("|")) {
    const i = pair.lastIndexOf(":");
    packed[pair.slice(0, i)] = Number(pair.slice(i + 1));
  }
  for (const [head, list] of Object.entries(compoundPrompt.compounds || {})) {
    for (const part of list.split(",")) {
      const i = part.indexOf(":");
      const j = part.lastIndexOf(":");
      const key = head + part.slice(0, i) + part.slice(i + 1, j);
      assert.equal(packed[key], Number(part.slice(j + 1)), slug + " compound score matches pack: " + key);
    }
  }
}
const prompt = readPrompt("tiere");
const state = { prompts: [prompt], index: 0, gameMode: "dive" };
const runtime = new Function("state", "cruisePoints", "stemMatch", "closestAnswer", parserSource + graderSource + "; return { parsePacks, gradeAnswer };")(
  state,
  (points) => points,
  () => null,
  () => null
);
runtime.parsePacks(state.prompts);
const canonicalPoints = prompt.answers.schwertwal;
assert.equal(typeof canonicalPoints, "number");
assert.equal(Object.prototype.hasOwnProperty.call(prompt.answers, "orca"), false);
assert.equal(Object.prototype.hasOwnProperty.call(prompt.answers, "killerwal"), false);
assert.deepEqual(runtime.gradeAnswer(" Orca "), { points: canonicalPoints, accepted: "schwertwal", alias: "orca" });
assert.deepEqual(runtime.gradeAnswer("Killerwal"), { points: canonicalPoints, accepted: "schwertwal", alias: "killerwal" });
assert.deepEqual(runtime.gradeAnswer("Schwertwal"), { points: canonicalPoints, accepted: "schwertwal" });
state.gameMode = "cruise";
const cruiseRuntime = new Function("state", "cruisePoints", "stemMatch", "closestAnswer", parserSource + graderSource + "; return { gradeAnswer };")(
  state,
  (points) => ({ 10: 100, 15: 80, 30: 60, 60: 40, 85: 20, 100: 10 })[points] || points,
  () => null,
  () => null
);
assert.equal(cruiseRuntime.gradeAnswer("Orca").points, ({ 10: 100, 15: 80, 30: 60, 60: 40, 85: 20, 100: 10 })[canonicalPoints] || canonicalPoints);

const manifestSandbox = { window: {} };
new Function("window", fs.readFileSync(path.join(__dirname, "data", "manifest.js"), "utf8"))(manifestSandbox.window);
const manifest = manifestSandbox.window.DD_MANIFEST;
const core = require("./game-core");
const beginnerPool = core.eligibleManifest(manifest, "schnupper");
const deepPool = core.eligibleManifest(manifest, "tief");
assert.equal(beginnerPool.length, 15);
assert.equal(deepPool.length, 22);
assert.deepEqual(beginnerPool.map((entry) => entry.slug), manifest.slice(0, 15).map((entry) => entry.slug));
assert.deepEqual(core.pickDailySlugs(manifest, "2026-01-01", "tief"), core.pickDailySlugs(manifest, "2026-01-01", "tief"));
const practiceSource = gameSource.slice(gameSource.indexOf("async function startUeben"), gameSource.indexOf("function renderPrompt"));
assert.equal(practiceSource.includes("CORE.pickPracticeSlugs(manifest, rng, state.diveMode)"), true);

function vaultRuntime(gameMode) {
  const save = require("./save");
  const store = save.createSaveStore(save.memoryStorage(), { now: () => "2026-01-01T00:00:00.000Z" });
  const vaultSource = gameSource.slice(gameSource.indexOf("function updateSave"), gameSource.indexOf("function renderVault"));
  const runtime = new Function("state", "SAVE", "CORE", "renderSaveMeta", vaultSource + "; return { addToPersonalVault, vaultMinimumPoints, loadPersonalVault };")(
    { gameMode, dateStr: "2026-01-01" },
    store,
    core,
    () => {}
  );
  return { runtime, store };
}
const cruiseVault = vaultRuntime("cruise");
assert.equal(cruiseVault.runtime.vaultMinimumPoints(), 80);
cruiseVault.runtime.addToPersonalVault("häufig", 60, "test");
assert.equal(cruiseVault.store.get().vault.length, 0);
cruiseVault.runtime.addToPersonalVault("häufig", 80, "test");
assert.equal(cruiseVault.store.get().vault[0].points, 80);
assert.equal(cruiseVault.store.get().vault[0].gameMode, "cruise");
assert.equal(cruiseVault.runtime.loadPersonalVault().length, 1);
const diveVault = vaultRuntime("dive");
assert.equal(diveVault.runtime.vaultMinimumPoints(), 85);
diveVault.runtime.addToPersonalVault("selten", 80, "test");
assert.equal(diveVault.store.get().vault.length, 0);
diveVault.runtime.addToPersonalVault("selten", 85, "test");
assert.equal(diveVault.store.get().vault[0].points, 85);
assert.equal(diveVault.store.get().vault[0].gameMode, "dive");
{
  const save = require("./save");
  const store = save.createSaveStore(save.memoryStorage(), { now: () => "2026-01-01T00:00:00.000Z" });
  const state = { gameMode: "dive" };
  const updateSource = gameSource.slice(gameSource.indexOf("function updateSave"), gameSource.indexOf("function loadPersonalVault"));
  const rankingSource = gameSource.slice(gameSource.indexOf("function loadRanking"), gameSource.indexOf("function mixColor"));
  const runtime = new Function("state", "SAVE", "renderSaveMeta", updateSource + rankingSource + "; return { saveTeamScore, loadRanking, rankingForMode };")(state, store, () => {});
  runtime.saveTeamScore("Team", 100, 1000, "2026-01-01");
  runtime.saveTeamScore("Team", 50, 500, "2026-01-01");
  assert.equal(store.get().ranking[0].score, 100, "lower team score does not replace a high score");
  state.gameMode = "cruise";
  runtime.saveTeamScore("Team", 200, 2000, "2026-01-02");
  assert.equal(store.get().ranking.length, 2, "Dive and Cruise leaderboards remain separate");
  assert.equal(runtime.rankingForMode(store.get().ranking).length, 1);
  assert.equal(runtime.rankingForMode(store.get().ranking)[0].gameMode, "cruise");
}
assert.equal(gameSource.includes("\"Noch keine Einträge. Ab \" + minimum + \" Punkten landet eine Antwort hier.\""), true);

console.log("Entry pipeline and alias runtime tests passed");
