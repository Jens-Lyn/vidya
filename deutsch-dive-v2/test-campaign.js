const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const campaign = require("./campaign");
const core = require("./game-core");
const { loadGameBank, readManifest } = require("./game-bank");
const { normalize } = require("./entry-pipeline");
const { loadCampaignSource } = require("./campaign-source");

const content = loadCampaignSource(__dirname);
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

for (const { site } of sites) {
  assert.equal(site.questions.length, core.PROMPTS_PER_DAY, site.id + " has seven authored tasks");
  if (site.categoryPool) {
    const first = campaign.pickSiteSlugs(site, manifest);
    const second = campaign.pickSiteSlugs(site, manifest);
    assert.deepEqual(first, second, "Site seed must be deterministic: " + site.id);
    assert.equal(first.length, core.PROMPTS_PER_DAY);
    assert.ok(first.every((slug) => site.categoryPool.includes(slug)));
  }
}
assert.ok(sites.slice(0, 3).every(({ site }) => site.focus === "Grundwortschatz und Infinitive"));
assert.ok(sites.slice(0, 3).every(({ site }) => site.questions.some((question) => question.type === "bank") && site.questions.some((question) => question.type === "typed")));
for (const { site } of sites.slice(3, 6)) {
  assert.equal(site.questions.filter((question) => question.type === "bank").length, 1, site.id + " keeps a Krillion bank task");
  assert.ok(site.questions.some((question) => question.type === "typed"), site.id + " keeps typed practice");
  assert.ok(site.questions.some((question) => question.type === "find"), site.id + " has find-word practice");
  assert.ok(site.questions.some((question) => question.type === "categorize"), site.id + " has categorization practice");
}
const middleQuestions = sites.slice(3, 6).flatMap(({ site }) => site.questions);
for (const target of ["verb", "noun", "adjective"]) {
  assert.ok(middleQuestions.some((question) => question.type === "find" && question.target === target), "Missing find target: " + target);
}
const complexVerbs = sites[5].site.questions.filter((question) => question.type === "find" && question.target === "verb" && question.answer.length > 1);
assert.equal(complexVerbs.length, 2, "Site 6 has modal and auxiliary verb phrases");
assert.ok(complexVerbs.some((question) => question.answer.includes("musst") && question.answer.includes("finden")));
assert.ok(complexVerbs.some((question) => question.answer.includes("sind") && question.answer.includes("gegangen")));
for (const question of middleQuestions.filter((question) => question.type === "categorize")) {
  assert.deepEqual(new Set(question.words.map((entry) => entry.category)), new Set(["verb", "noun", "adjective"]));
}
assert.ok(sites.slice(6, 8).every(({ site }) => site.focus === "Lesen und Verstehen" && site.readingPassage && site.questions.every((question) => question.type === "choice")));
assert.ok(sites.slice(8, 10).every(({ site }) => site.focus.startsWith("Etymologie") && site.questions.every((question) => question.type === "choice" && question.points === 60)));
assert.ok(sites[10].site.focus.startsWith("Story-Climax") && sites[10].site.readingPassage);
const typedAnswers = sites.flatMap(({ site }) => site.questions).filter((question) => question.type === "typed").flatMap((question) => question.answers);
for (const answer of ["schwimmen", "können", "fischen", "müssen", "wachsen", "wollen", "bin", "musst", "wirst", "alt", "groß"]) {
  assert.ok(typedAnswers.includes(answer), "Missing required verb or adjective form: " + answer);
}
const questionText = JSON.stringify(sites.map(({ site }) => site.questions));
for (const word of ["sein", "haben", "werden", "lesen", "gehen"]) {
  assert.ok(questionText.includes(word), "Missing full or auxiliary verb: " + word);
}
assert.ok(!questionText.includes("trennbar") && !questionText.includes("aufstehen"), "Separable verbs stay out of the campaign");
assert.ok(sites[8].site.questions.some((question) => question.prompt.includes("verwandt")), "Etymology uses related-word multiple choice");
assert.ok(sites[9].site.questions.some((question) => question.prompt.includes("Herkunft") || question.prompt.includes("griechischen") || question.prompt.includes("lateinischen")), "Etymology also checks word origins");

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

const badChoice = clone(content);
const readingSite = badChoice.segments.flatMap((segment) => segment.sites).find((site) => site.id === "wortfabrik");
readingSite.questions[0].options = ["A", "A"];
readingSite.questions[0].answer = "B";
const choiceIssues = campaign.contentIssues(badChoice, categorySlugs).join("\n");
assert.match(choiceIssues, /duplicate normalized option/);
assert.match(choiceIssues, /answer must exactly match one option/);
const shortSite = clone(content);
shortSite.segments[0].sites[0].questions = shortSite.segments[0].sites[0].questions.slice(0, 6);
assert.match(campaign.contentIssues(shortSite, categorySlugs).join("\n"), /needs exactly 7 questions/);
const separableSite = clone(content);
separableSite.segments[0].sites[0].categoryPool.push("trennbar");
assert.match(campaign.contentIssues(separableSite, categorySlugs).join("\n"), /excluded separable verbs/);
const badFind = clone(content);
const findSite = badFind.segments.flatMap((segment) => segment.sites).find((site) => site.id === "hafenkeller");
findSite.questions.find((question) => question.type === "find").answer = ["nicht"];
assert.match(campaign.contentIssues(badFind, categorySlugs).join("\n"), /occur exactly once in the sentence/);
const badCategorize = clone(content);
const categorizeSite = badCategorize.segments.flatMap((segment) => segment.sites).find((site) => site.id === "hafenkeller");
const categorizeQuestion = categorizeSite.questions.find((question) => question.type === "categorize");
categorizeQuestion.words = categorizeQuestion.words.map((entry) => ({ ...entry, category: "verb" }));
assert.match(campaign.contentIssues(badCategorize, categorySlugs).join("\n"), /must include verbs, nouns, and adjectives/);
assert.equal(campaign.tokenKey("„Schlüssel.“"), "schluessel");
assert.deepEqual(campaign.sentenceTokens("Du musst finden.").map((token) => token.key), ["du", "musst", "finden"]);

const generated = {};
new Function("window", fs.readFileSync(path.join(__dirname, "data", "campaign.js"), "utf8"))(generated);
assert.deepEqual(generated.DD_CAMPAIGN, content, "Generated campaign data must match its JSON source");
const bank = loadGameBank(__dirname);
const easterEggKey = normalize(content.easterEgg.word);
assert.ok(bank.categories.some((category) => category.parsed.answers[easterEggKey] === 100), "Easter-egg word must be a real 100-point bank answer");

const gameSource = fs.readFileSync(path.join(__dirname, "game.js"), "utf8");
assert.ok(!gameSource.includes("\"Realistisches Szenario\""));
assert.ok(!gameSource.includes("\"Legende\""));
assert.ok(!gameSource.includes("nach dem vorherigen Fund") && !gameSource.includes("stateLabel"));
assert.ok(gameSource.includes("toLocaleString(\"de-DE\") + \" M\""), "Scenario depth uses a capital M");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const footer = html.match(/<footer class="console-footer">[\s\S]*?<\/footer>/)[0];
assert.ok(footer.indexOf("btn-expedition") < footer.indexOf("btn-mode-switch"), "Expedition belongs opposite the Cruise button");
assert.ok(html.indexOf("data/campaign.js") < html.indexOf("campaign.js"));
assert.ok(html.indexOf("campaign.js") < html.indexOf("game.js"));

console.log("Campaign content, deterministic selection, progress, retries, ending, and generated-data tests passed");
