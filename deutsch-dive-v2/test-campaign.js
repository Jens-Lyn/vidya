const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const campaign = require("./campaign");
const core = require("./game-core");
const { loadGameBank, readManifest } = require("./game-bank");
const { normalize } = require("./entry-pipeline");

const content = JSON.parse(fs.readFileSync(path.join(__dirname, "src", "campaign", "content.json"), "utf8"));
const manifest = readManifest(__dirname);
const categorySlugs = new Set(manifest.map((entry) => entry.slug));
const clone = (value) => JSON.parse(JSON.stringify(value));
const answers = (correct) => Array.from({ length: core.PROMPTS_PER_DAY }, (_, index) => ({ points: index < correct ? 10 : 0 }));

assert.deepEqual(campaign.contentIssues(content, categorySlugs), []);
const sites = campaign.flatSites(content);
assert.equal(sites.length, 11);
assert.equal(content.segments.length, 5);
const siteIds = new Set(sites.map(({ site }) => site.id));
for (const id of ["atlantis", "seegras-muehle", "marianengraben"]) assert.ok(siteIds.has(id));
for (const id of ["versunkenes-dorf", "muehle-am-meeresgrund", "wortfossil-hoehle", "archiv-von-ralswiek"]) assert.ok(!siteIds.has(id));
assert.equal(content.segments.find((segment) => segment.id === "hadopelagial").sites.length, 1);
assert.equal(content.ending.title, "Der Marianengraben");

for (const { site } of campaign.flatSites(content)) {
  const first = campaign.pickSiteSlugs(site, manifest);
  const second = campaign.pickSiteSlugs(site, manifest);
  assert.deepEqual(first, second, "Site seed must be deterministic: " + site.id);
  assert.equal(first.length, core.PROMPTS_PER_DAY);
  assert.ok(first.every((slug) => site.categoryPool.includes(slug)));
}

const wideSite = { id: "wide-test", categoryPool: manifest.map((entry) => entry.slug) };
const widePick = campaign.pickSiteSlugs(wideSite, manifest);
assert.equal(new Set(widePick).size, core.PROMPTS_PER_DAY, "Large pools select without replacement");
assert.throws(() => campaign.pickSiteSlugs({ id: "empty", categoryPool: ["missing"] }, manifest), /no available categories/);

const tiny = clone(content);
tiny.segments = [tiny.segments[0]];
tiny.segments[0].sites = tiny.segments[0].sites.slice(0, 2);
assert.deepEqual(campaign.contentIssues(tiny, categorySlugs), [], "A different segment count must be valid");

const storage = campaign.memoryStorage();
const store = campaign.createCampaignStore(storage, tiny);
let statuses = campaign.siteStatuses(tiny, store.get());
assert.equal(statuses[0].unlocked, true);
assert.equal(statuses[1].unlocked, false);
assert.equal(campaign.summarize(tiny, store.get()).surveyedSites, 0);

let survey = store.recordSurvey(tiny.segments[0].sites[0].id, answers(0));
assert.equal(survey.correct, 0);
assert.equal(survey.summary.surveyedSites, 1);
statuses = campaign.siteStatuses(tiny, store.get());
assert.equal(statuses[1].unlocked, true, "A weak survey must not block progress");
survey = store.recordSurvey(tiny.segments[0].sites[0].id, answers(6));
assert.equal(survey.bestCorrect, 6);
assert.equal(store.get().sites[tiny.segments[0].sites[0].id].attempts, 2);
store.recordSurvey(tiny.segments[0].sites[1].id, answers(0));
let summary = campaign.summarize(tiny, store.get());
assert.equal(summary.complete, true, "Every player reaches the ending");
assert.equal(summary.easterEgg, false);
store.recordSurvey(tiny.segments[0].sites[1].id, answers(7));
summary = campaign.summarize(tiny, store.get());
assert.equal(summary.easterEgg, true);
assert.ok(summary.accuracy >= tiny.easterEggThreshold);
assert.throws(() => store.recordSurvey(tiny.segments[0].sites[0].id, answers(6).slice(0, 6)), /exactly 7/);
assert.throws(() => store.recordSurvey("unknown-site", answers(7)), /Unknown campaign site/);

const reloaded = campaign.createCampaignStore(storage, tiny);
assert.deepEqual(reloaded.get(), store.get());
const changed = clone(tiny);
changed.segments[0].sites[0].id = "replacement-site";
assert.deepEqual(campaign.contentIssues(changed, categorySlugs), []);
const changedProgress = campaign.normalizeProgress(reloaded.get(), changed);
assert.equal(changedProgress.sites["replacement-site"], undefined);
assert.equal(changedProgress.sites[tiny.segments[0].sites[0].id], undefined, "Old IDs must not leak into replacement content");

const corruptStorage = campaign.memoryStorage();
corruptStorage.setItem(campaign.STORAGE_KEY, "not-json");
const corruptStore = campaign.createCampaignStore(corruptStorage, tiny);
assert.deepEqual(corruptStore.get(), campaign.defaultProgress());

const bad = clone(tiny);
bad.segments[0].sites[0].categoryPool = ["not-a-category"];
bad.segments[0].sites[0].glossary = [];
bad.segments[0].sites[0].card.type = "legende";
bad.segments[0].sites[1].id = bad.segments[0].sites[0].id;
const issueText = campaign.contentIssues(bad, categorySlugs).join("\n");
assert.match(issueText, /unknown category/);
assert.match(issueText, /exactly three glossary entries/);
assert.match(issueText, /card type must be landgang/);
assert.match(issueText, /Duplicate site id/);

const generated = {};
new Function("window", fs.readFileSync(path.join(__dirname, "data", "campaign.js"), "utf8"))(generated);
assert.deepEqual(generated.DD_CAMPAIGN, content, "Generated campaign data must match its JSON source");
const bank = loadGameBank(__dirname);
const easterEggKey = normalize(content.easterEgg.word);
assert.ok(bank.categories.some((category) => category.parsed.answers[easterEggKey] === 100), "Easter-egg word must be a real 100-point bank answer");

const gameSource = fs.readFileSync(path.join(__dirname, "game.js"), "utf8");
assert.ok(!gameSource.includes("\"Realistisches Szenario\""));
assert.ok(!gameSource.includes("\"Legende\""));
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const footer = html.match(/<footer class="console-footer">[\s\S]*?<\/footer>/)[0];
assert.ok(footer.indexOf("btn-expedition") < footer.indexOf("btn-mode-switch"), "Expedition belongs opposite the Cruise button");
assert.ok(html.indexOf("data/campaign.js") < html.indexOf("campaign.js"));
assert.ok(html.indexOf("campaign.js") < html.indexOf("game.js"));

console.log("Campaign content, deterministic selection, progress, retries, ending, and generated-data tests passed");
