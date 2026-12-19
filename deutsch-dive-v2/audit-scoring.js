const fs = require("fs");
const path = require("path");
const { normalize } = require("./entry-pipeline");
const { bareKey, displayBare, letterLength, hasActualUmlaut } = require("./scoring");

const ROOT = __dirname;
const FREQ = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "freq-de.json"), "utf8"));
const COMMON = new Set(fs.readFileSync(path.join(ROOT, "src", "common-words.csv"), "utf8").split(/\r?\n/).map(normalize).filter(Boolean));
const REVIEWS = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "entry-reviews.json"), "utf8"));
const POINTS = new Set([10, 15, 30, 60, 85, 100]);

function reverseUmlaut(value) {
  return value.replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü");
}

function zipfToPoints(zipf) {
  if (zipf >= 6.5) return 10;
  if (zipf >= 5.5) return 15;
  if (zipf >= 4.5) return 30;
  if (zipf >= 3.75) return 60;
  if (zipf >= 2.75) return 85;
  return 100;
}

function zipfOf(key) {
  const bare = bareKey(key);
  const umlaut = reverseUmlaut(bare);
  const values = [FREQ[bare], umlaut === bare ? undefined : FREQ[umlaut]].filter((value) => value !== undefined);
  return values.length ? Math.max(...values) : null;
}

function readPrompt(slug) {
  const sandbox = { window: { PROMPTS: [] } };
  new Function("window", fs.readFileSync(path.join(ROOT, "data", slug + ".js"), "utf8"))(sandbox.window);
  return sandbox.window.PROMPTS[0];
}

function parsePrompt(prompt) {
  const answers = {};
  const packAnswers = {};
  for (const pair of (prompt.pack || "").split("|")) {
    const index = pair.lastIndexOf(":");
    if (index <= 0) continue;
    const key = pair.slice(0, index);
    answers[key] = Number(pair.slice(index + 1));
    packAnswers[key] = answers[key];
  }
  const compressed = new Set();
  for (const [head, list] of Object.entries(prompt.compounds || {})) {
    for (const part of list.split(",")) {
      const first = part.indexOf(":");
      const last = part.lastIndexOf(":");
      if (first <= 0 || last <= first) continue;
      const key = head + part.slice(0, first) + part.slice(first + 1, last);
      answers[key] = Number(part.slice(last + 1));
      compressed.add(key);
    }
  }
  const aliases = {};
  for (const pair of (prompt.aliasPack || "").split("|")) {
    const index = pair.lastIndexOf(":");
    if (index > 0) aliases[pair.slice(0, index)] = pair.slice(index + 1);
  }
  return { answers, packAnswers, compressed, aliases };
}

function approvedKeys(slug, aliases) {
  const approved = new Set();
  for (const [rawKey, decision] of Object.entries((REVIEWS.rarity || {})[slug] || {})) {
    if (decision.status !== "approved") continue;
    const normalized = normalize(rawKey);
    approved.add(aliases[normalized] || normalized);
  }
  const gem = (REVIEWS.gems || {})[slug];
  if (gem && gem.status === "approved") {
    const normalized = normalize(gem.key);
    approved.add(aliases[normalized] || normalized);
  }
  return approved;
}

function displayFor(prompt, key) {
  return prompt.show && typeof prompt.show[key] === "string" ? prompt.show[key] : reverseUmlaut(key);
}

function filterViolation(slug, key, display) {
  if (slug === "b") return !key.startsWith("b");
  if (slug === "s") return !key.startsWith("s");
  if (slug === "sch") return !key.includes("sch");
  if (slug === "lang") return letterLength(displayBare(key, display)) <= 15;
  if (slug === "umlaut") return !hasActualUmlaut(display);
  return false;
}

function auditCategory(slug, cruiseCurve) {
  const prompt = readPrompt(slug);
  const { answers, packAnswers, compressed, aliases } = parsePrompt(prompt);
  const approved = approvedKeys(slug, aliases);
  const tiers = { 10: 0, 15: 0, 30: 0, 60: 0, 85: 0, 100: 0 };
  const frequentExamples = [];
  const commonExamples = [];
  const filterExamples = [];
  let unknownFrequency = 0;
  let frequentHigh = 0;
  let commonMismatch = 0;
  let filterViolationCount = 0;
  let invalidPoints = 0;
  let compressedMismatch = 0;
  let diveTotal = 0;
  let cruiseTotal = 0;
  for (const [key, points] of Object.entries(answers)) {
    if (!POINTS.has(points)) invalidPoints += 1;
    else tiers[points] += 1;
    diveTotal += points;
    cruiseTotal += cruiseCurve[points] || points;
    const zipf = zipfOf(key);
    const bare = bareKey(key);
    const common = COMMON.has(bare) || COMMON.has(reverseUmlaut(bare));
    if (zipf === null) unknownFrequency += 1;
    if (common && points !== 10) {
      commonMismatch += 1;
      if (commonExamples.length < 10) commonExamples.push({ key, points });
    }
    if (!common && !approved.has(key) && !compressed.has(key) && zipf !== null && points > zipfToPoints(zipf)) {
      frequentHigh += 1;
      if (frequentExamples.length < 10) frequentExamples.push({ key, points, expected: zipfToPoints(zipf), zipf });
    }
    const display = displayFor(prompt, key);
    if (filterViolation(slug, key, display)) {
      filterViolationCount += 1;
      if (filterExamples.length < 10) filterExamples.push({ key, display });
    }
  }
  for (const key of compressed) {
    if (Object.prototype.hasOwnProperty.call(packAnswers, key) && packAnswers[key] !== answers[key]) compressedMismatch += 1;
  }
  const count = Object.keys(answers).length;
  return {
    count,
    tiers,
    unknownFrequency,
    unknownPercent: count ? Number((100 * unknownFrequency / count).toFixed(2)) : 0,
    frequentHigh,
    commonMismatch,
    filterViolationCount,
    invalidPoints,
    compressedMismatch,
    diveAverage: count ? Number((diveTotal / count).toFixed(2)) : 0,
    cruiseAverage: count ? Number((cruiseTotal / count).toFixed(2)) : 0,
    frequentExamples,
    commonExamples,
    filterExamples,
  };
}

function modeAudit(manifest) {
  const gameSource = fs.readFileSync(path.join(ROOT, "game.js"), "utf8");
  const curveSource = gameSource.slice(gameSource.indexOf("const CRUISE_CURVE"), gameSource.indexOf("const CRUISE_TIERS"));
  const cruiseCurve = new Function(curveSource + "; return CRUISE_CURVE;")();
  const slugSource = gameSource.slice(gameSource.indexOf("const SCHNUPPER_SLUGS"), gameSource.indexOf("function eligibleManifest"));
  const beginner = [...new Function(slugSource + "; return SCHNUPPER_SLUGS;")()];
  const vaultSource = gameSource.slice(gameSource.indexOf("function vaultMinimumPoints"), gameSource.indexOf("function addToPersonalVault"));
  const vaultMinimum = (gameMode) => new Function("state", vaultSource + "; return vaultMinimumPoints;")({ gameMode })();
  return {
    cruiseCurve,
    beginnerSlugs: beginner,
    deepSlugs: manifest.map((entry) => entry.slug).filter((slug) => !beginner.includes(slug)),
    vaultMinimumPoints: { dive: vaultMinimum("dive"), cruise: vaultMinimum("cruise") },
    sharedGrading: ["solo", "team", "ueben", "wettbewerb"],
  };
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json");
  const requested = args.filter((arg) => arg !== "--json");
  const manifestSandbox = { window: {} };
  new Function("window", fs.readFileSync(path.join(ROOT, "data", "manifest.js"), "utf8"))(manifestSandbox.window);
  const manifest = manifestSandbox.window.DD_MANIFEST;
  const selected = requested.length ? manifest.filter((entry) => requested.includes(entry.slug)) : manifest;
  if (selected.length !== (requested.length || manifest.length)) throw new Error("Unknown category slug");
  const modes = modeAudit(manifest);
  const categories = {};
  for (const { slug } of selected) categories[slug] = auditCategory(slug, modes.cruiseCurve);
  const report = { categories, modes };
  if (json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  for (const [slug, result] of Object.entries(categories)) {
    console.log(slug + ": " + result.count + " entries; unknown frequency " + result.unknownPercent + "%; frequent-high " + result.frequentHigh + "; common mismatch " + result.commonMismatch + "; filter violations " + result.filterViolationCount + "; invalid points " + result.invalidPoints + "; compressed mismatch " + result.compressedMismatch + "; averages Dive/Cruise " + result.diveAverage + "/" + result.cruiseAverage);
    for (const example of result.frequentExamples) console.log("  frequent-high " + example.key + ": " + example.points + " > " + example.expected + " at zipf " + example.zipf);
    for (const example of result.filterExamples) console.log("  filter " + example.key + " displayed as " + example.display);
  }
  console.log("Modes: " + JSON.stringify(modes));
}

if (require.main === module) main();

module.exports = { auditCategory, modeAudit, parsePrompt, filterViolation };
