const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { bareKey, displayBare, reverseUmlaut, displayForm, showFor, letterLength, scoreByLength, createLengthScorer, hasActualUmlaut, spellingRank, preferredDisplay } = require("./scoring");
const { displayFor } = require("./game-bank");

assert.equal(bareKey("die Häuser"), "Häuser");
assert.equal(bareKey("Die Häuser"), "Häuser");
assert.equal(bareKey("den Kindern"), "Kindern");
assert.equal(displayBare("der haeuser", "der Häuser"), "Häuser");
assert.equal(displayBare("bauer", "Bauer"), "Bauer");
assert.equal(displayBare("strasse"), "strasse");
assert.equal(reverseUmlaut("der schoen"), "der schön");
assert.equal(displayForm("der schoen"), "der Schön");
assert.equal(displayForm("den kindern"), "den Kindern");
assert.equal(showFor({ caps: true }, "bad muenstereifel"), "Bad Münstereifel");
assert.equal(showFor({ caps: true, show: { achim: "Achim von Arnim" } }, "achim"), "Achim von Arnim");
assert.equal(showFor({ show: { strasse: "Straße" } }, "strasse"), "Straße");
assert.equal(letterLength("Straße"), 6);
assert.equal(letterLength("strasse"), 7);
assert.equal(letterLength("Bad Münstereifel"), 15);
assert.equal(letterLength("Baden-Baden"), 10);
assert.equal(letterLength("A\u0308"), 1);
assert.equal(scoreByLength("Straße", [[6, 10], [7, 15]]), 10);
assert.equal(scoreByLength("strasse", [[6, 10], [7, 15]]), 15);
const scorer = createLengthScorer([[3, 10], [4, 15], [99, 30]]);
assert.equal(scorer("fuer", "für"), 10);
assert.equal(scorer("fuer", "fuer"), 15);
assert.equal(scorer("der haeuser", "der Häuser"), 30);
assert.equal(hasActualUmlaut("Bauer"), false);
assert.equal(hasActualUmlaut("baür"), true);
assert.equal(hasActualUmlaut("für"), true);
assert.equal(hasActualUmlaut("Straße"), false);
assert.equal(hasActualUmlaut(""), false);
assert.equal(hasActualUmlaut(undefined), false);
assert.equal(preferredDisplay("aeusserst", ["aeusserst", "Äußerst"]), "Äußerst");
assert.equal(preferredDisplay("bauer", ["bauer", "Bauer"]), "bauer");
assert.equal(preferredDisplay("weisse", ["weisse", "weiße"]), "weiße");
assert.equal(preferredDisplay("loessig", ["lössig", "lößig"]), "lößig");
assert.equal(spellingRank("lößig") > spellingRank("lössig"), true);
assert.equal(hasActualUmlaut("weiß"), false, "ß alone does not satisfy the umlaut category");
assert.equal(preferredDisplay("der baum", []), "baum");

function readPrompt(slug) {
  const sandbox = { window: { PROMPTS: [] } };
  new Function("window", fs.readFileSync(path.join(__dirname, "data", slug + ".js"), "utf8"))(sandbox.window);
  const prompt = sandbox.window.PROMPTS[0];
  const answers = {};
  for (const pair of prompt.pack.split("|")) {
    const index = pair.lastIndexOf(":");
    answers[pair.slice(0, index)] = Number(pair.slice(index + 1));
  }
  return { prompt, answers };
}

const animals = readPrompt("tiere");
assert.equal(animals.answers.guerteltier, 30);
const cities = readPrompt("staedte");
assert.equal(cities.answers.buehl, 85);
assert.equal(displayFor(cities.prompt, "buehl"), "Bühl");
const verbs = readPrompt("verben");
assert.equal(verbs.answers.ausschliessen, 60);
const letters = readPrompt("b");
assert.equal(Object.prototype.hasOwnProperty.call(letters.answers, "hut"), false);
const longWords = readPrompt("lang");
assert.equal(Object.prototype.hasOwnProperty.call(longWords.answers, "schmetterling"), false);
assert.equal(longWords.prompt.show.feuerpolizeilich, "feuerpolizeilich");
assert.equal(longWords.prompt.show.frauenfreundlich, "frauenfreundlich");
assert.equal(displayFor(longWords.prompt, "geaneinanderdraengt"), "geaneinanderdrängt");
const sharpS = readPrompt("s");
assert.equal(sharpS.prompt.show.strasse, "Straße");
const umlauts = readPrompt("umlaut");
for (const key of ["bauer", "dauern", "feuer", "preussen", "schliessen", "fliegen"]) assert.equal(Object.prototype.hasOwnProperty.call(umlauts.answers, key), false, key);
for (const key of ["aeusserst", "oedipus", "waehrend", "aequinoctium"]) assert.equal(Object.prototype.hasOwnProperty.call(umlauts.answers, key), true, key);

const report = JSON.parse(execFileSync(process.execPath, [path.join(__dirname, "audit-scoring.js"), "--json"], { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 }));
assert.equal(Object.keys(report.categories).length, 22);
const manifestSandbox = { window: {} };
new Function("window", fs.readFileSync(path.join(__dirname, "data", "manifest.js"), "utf8"))(manifestSandbox.window);
for (const entry of manifestSandbox.window.DD_MANIFEST) assert.equal(report.categories[entry.slug].count, entry.count, entry.slug);
for (const [slug, result] of Object.entries(report.categories)) {
  assert.equal(result.invalidPoints, 0, slug);
  assert.equal(result.compressedMismatch, 0, slug);
  assert.equal(result.filterViolationCount, 0, slug);
  assert.ok(result.unknownPercent >= 0 && result.unknownPercent <= 100, slug);
}
assert.deepEqual(report.modes.cruiseCurve, { 10: 100, 15: 80, 30: 60, 60: 40, 85: 20, 100: 10 });
assert.equal(report.modes.beginnerSlugs.length, 15);
assert.equal(report.modes.deepSlugs.length, 7);
assert.deepEqual(report.modes.vaultMinimumPoints, { dive: 85, cruise: 80 });
assert.deepEqual(report.modes.sharedGrading, ["solo", "team", "ueben", "wettbewerb"]);
console.log("Scoring display-form and audit tests passed");
