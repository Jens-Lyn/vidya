const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const core = require("./game-core");
const { loadGameBank } = require("./game-bank");

const gameSource = fs.readFileSync(path.join(__dirname, "game.js"), "utf8");
const parserStart = gameSource.indexOf("function parsePacks");
const parserEnd = gameSource.indexOf("function display", parserStart);
const helperStart = gameSource.indexOf("function levenshtein");
const graderEnd = gameSource.indexOf("function sampleAnswer", helperStart);
assert.ok(parserStart >= 0 && parserEnd > parserStart && helperStart >= 0 && graderEnd > helperStart);
const recognitionSource = gameSource.slice(parserStart, parserEnd) + "\n" + gameSource.slice(helperStart, graderEnd);

function createGrader(prompt, gameMode = "dive") {
  const state = { prompts: [prompt], index: 0, gameMode };
  const api = new Function("state", "cruisePoints", recognitionSource + "; return { parsePacks, gradeAnswer, normalize, stemMatch, closestAnswer };")(state, core.cruisePoints);
  api.parsePacks(state.prompts);
  return {
    state,
    prompt,
    api,
    grade: (raw) => api.gradeAnswer(raw),
    closest: (raw) => api.closestAnswer(prompt, api.normalize(raw)),
    stem: (raw) => api.stemMatch(prompt, api.normalize(raw)),
  };
}

{
  const grader = createGrader({ pack: "schwertwal:30" });
  assert.deepEqual(grader.grade("  SCHWERTWAL "), { points: 30, accepted: "schwertwal" });
  assert.deepEqual(grader.grade(""), { points: 0, accepted: null, reason: "empty" });
  assert.deepEqual(grader.grade("   "), { points: 0, accepted: null, reason: "empty" });
  assert.deepEqual(grader.grade("schwertwql"), { points: 0, accepted: null, reason: "unknown", suggestion: "schwertwal" });
}

{
  const grader = createGrader({ pack: "schoen:60|weiss:30|strasse:15" });
  assert.deepEqual(grader.grade("Schön"), { points: 60, accepted: "schoen" });
  assert.deepEqual(grader.grade("scho\u0308n"), { points: 60, accepted: "schoen" });
  assert.deepEqual(grader.grade("SCHO\u0308N"), { points: 60, accepted: "schoen" });
  assert.deepEqual(grader.grade("Weiß"), { points: 30, accepted: "weiss" });
  assert.deepEqual(grader.grade("STRASSE"), { points: 15, accepted: "strasse" });
}

{
  const grader = createGrader({ pack: "schwertwal:30", aliasPack: "orca:schwertwal|killerwal:schwertwal" });
  assert.deepEqual(grader.grade(" Orca "), { points: 30, accepted: "schwertwal", alias: "orca" });
  assert.deepEqual(grader.grade("Killerwal"), { points: 30, accepted: "schwertwal", alias: "killerwal" });
}

{
  const grader = createGrader({ article: "der", pack: "der tisch:10" });
  assert.deepEqual(grader.grade("Der Tisch"), { points: 10, accepted: "der tisch" });
  assert.deepEqual(grader.grade("Tisch"), { points: 0, accepted: null, reason: "article" });
  assert.deepEqual(grader.grade("die tisch"), { points: 0, accepted: null, reason: "article" });
  assert.deepEqual(grader.grade("den tisch"), { points: 0, accepted: null, reason: "article" });
  assert.equal(grader.grade("die unbekannt").reason, "unknown");
}

{
  const grader = createGrader({ pack: "mal:30" });
  assert.deepEqual(grader.grade("Mal"), { points: 30, accepted: "mal" });
  assert.deepEqual(grader.grade("ma"), { points: 0, accepted: null, reason: "unknown", suggestion: null });
}

{
  const medium = createGrader({ slug: "verben", pack: "machen:10" });
  assert.equal(medium.closest("ma"), null);
  assert.equal(medium.closest("mach"), null);
  assert.equal(medium.closest("mache"), "machen");
  const long = createGrader({ slug: "verben", pack: "schwertwal:30" });
  assert.equal(long.closest("schwertw"), "schwertwal");
  assert.deepEqual(long.grade("schwertwql"), { points: 0, accepted: null, reason: "unknown", suggestion: "schwertwal" });
  const ambiguous = createGrader({ slug: "verben", pack: "ball:30|balk:30" });
  assert.equal(ambiguous.closest("balm"), null);
  assert.deepEqual(ambiguous.grade("balm"), { points: 0, accepted: null, reason: "unknown", suggestion: null });
}

{
  const grader = createGrader({ pack: "schwertwal:30", aliasPack: "orca:schwertwal" }, "cruise");
  assert.deepEqual(grader.grade("Orca"), { points: 60, accepted: "schwertwal", alias: "orca" });
}

{
  const grader = createGrader({ slug: "verben", text: "Nenne ein deutsches Verb im Infinitiv!", pack: "machen:10|malen:30" });
  assert.deepEqual(grader.grade("machen"), { points: 10, accepted: "machen" });
  assert.deepEqual(grader.grade("malen"), { points: 30, accepted: "malen" });
  assert.deepEqual(grader.grade("mach"), { points: 0, accepted: null, reason: "unknown", suggestion: null });
  assert.deepEqual(grader.grade("mache"), { points: 0, accepted: null, reason: "unknown", suggestion: "machen" });
  const ambiguous = createGrader({ slug: "verben", pack: "machen:10|macht:15" });
  assert.equal(ambiguous.grade("mach").points, 0);
  assert.equal(ambiguous.grade("mach").reason, "unknown");
}

{
  const cases = [
    ["steigerung", "aalglatter", "aalglattere"],
    ["modalverb", "koennen", "koennene"],
    ["verbpraep", "warten auf", "warten aufst"],
    ["dativplural", "den kindern", "den kinderne"],
  ];
  for (const [slug, canonical, mutation] of cases) {
    const grader = createGrader({ slug, pack: canonical + ":30" });
    assert.deepEqual(grader.grade(canonical), { points: 30, accepted: canonical });
    const result = grader.grade(mutation);
    assert.equal(result.points, 0, slug + " rejects a category-invalid stem");
    assert.equal(result.reason, "unknown", slug + " does not accept a category-invalid stem");
  }
}

{
  const grader = createGrader({ text: "Nenne ein deutsches Tier!", pack: "hund:30" });
  assert.equal(grader.stem("hunde"), "hund");
  assert.deepEqual(grader.grade("hunde"), { points: 30, accepted: "hunde", stem: "hund" });
}

{
  const prefix = createGrader({ pack: "schwertwal:30" });
  assert.equal(prefix.stem("schwertw"), null);
  assert.deepEqual(prefix.grade("schwertw"), { points: 0, accepted: null, reason: "unknown", suggestion: "schwertwal" });
  const ambiguous = createGrader({ pack: "machen:10|macht:15" });
  assert.equal(ambiguous.stem("machten"), null);
  assert.equal(ambiguous.grade("machten").points, 0);
  assert.equal(ambiguous.grade("machten").reason, "unknown");
}

const bank = loadGameBank(__dirname);
assert.equal(bank.categories.length, 22);
const exactOnlyMutations = {
  verben: "mach",
  steigerung: "aalglattere",
  modalverb: "koennene",
  verbpraep: "warten aufst",
  dativplural: "den a-cappella-chorene",
};
let canonicalCases = 0;
let negativeCases = 0;
let aliasCases = 0;
let compoundCases = 0;
for (const category of bank.categories) {
  const grader = createGrader({ ...category.prompt, slug: category.slug });
  const keys = Object.keys(grader.prompt.answers);
  assert.ok(keys.length > 0, category.slug + " has answers");
  const key = keys[0];
  assert.deepEqual(grader.grade(key), { points: grader.prompt.answers[key], accepted: key }, category.slug + " canonical answer");
  canonicalCases += 1;
  const rejected = grader.grade("zzqqxxyyzzqqxxyyzzqq");
  assert.equal(rejected.points, 0, category.slug + " rejects an unknown answer");
  assert.equal(rejected.accepted, null, category.slug + " has no accepted unknown answer");
  negativeCases += 1;
  const exactOnlyMutation = exactOnlyMutations[category.slug];
  if (exactOnlyMutation) {
    const result = grader.grade(exactOnlyMutation);
    assert.equal(result.points, 0, category.slug + " rejects a category-invalid stem");
    assert.equal(result.reason, "unknown", category.slug + " does not accept a category-invalid stem");
  }
  if (grader.prompt.article) {
    const article = grader.prompt.article;
    const bare = key.slice(article.length + 1);
    const wrongArticle = article === "der" ? "die" : "der";
    const wrongResult = grader.grade(wrongArticle + " " + bare);
    assert.equal(wrongResult.points, 0, category.slug + " rejects a wrong article");
    assert.equal(wrongResult.reason, "article", category.slug + " explains a wrong article");
  }
  for (const alias of category.parsed.aliasEntries) {
    assert.deepEqual(grader.grade(alias.alias), {
      points: grader.prompt.answers[alias.target],
      accepted: alias.target,
      alias: alias.alias,
    }, category.slug + " alias " + alias.alias);
    aliasCases += 1;
  }
  for (const compound of category.parsed.compressedEntries.slice(0, 1)) {
    assert.deepEqual(grader.grade(compound.key), {
      points: grader.prompt.answers[compound.key],
      accepted: compound.key,
    }, category.slug + " compound " + compound.key);
    compoundCases += 1;
  }
}
assert.equal(aliasCases, 2);
assert.ok(compoundCases > 0);
console.log("Answer recognition tests passed: " + canonicalCases + " canonical, " + negativeCases + " negative, " + aliasCases + " alias, and " + compoundCases + " compound cases");
