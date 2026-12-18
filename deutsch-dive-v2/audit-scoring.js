// Audit scoring: flag suspicious entries per category.
// Suspicious = high score (>=60) but corpus-frequent (zipf >= 4.0) or very short.
// Run: node audit-scoring.js [slug ...]
const fs = require("fs");
const path = require("path");

const SRC = path.join(__dirname, "src");
const DATA = path.join(__dirname, "data");
const FREQ = JSON.parse(fs.readFileSync(path.join(SRC, "freq-de.json"), "utf8"));
const COMMON = new Set(fs.readFileSync(path.join(SRC, "common-words.csv"), "utf8").split(/\r?\n/).map((l) => l.trim().toLowerCase()).filter(Boolean));

function normalize(s) {
  return s.toLowerCase().trim().replace(/\s+/g, " ").replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue");
}
function rev(s) { return s.replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü"); }
function zipfOf(key) {
  const bare = key.replace(/^(der|die|das) /, "");
  if (FREQ[bare] !== undefined) return FREQ[bare];
  const u = rev(bare);
  if (u !== bare && FREQ[u] !== undefined) return FREQ[u];
  return null;
}
function loadPack(slug) {
  const code = fs.readFileSync(path.join(DATA, slug + ".js"), "utf8");
  const sandbox = { window: {} };
  new Function("window", code)(sandbox.window);
  const p = sandbox.window.PROMPTS[0];
  const a = {};
  for (const pair of p.pack.split("|")) {
    const i = pair.lastIndexOf(":");
    a[pair.slice(0, i)] = parseInt(pair.slice(i + 1), 10);
  }
  return a;
}

const slugs = process.argv.slice(2);
const list = slugs.length ? slugs : fs.readdirSync(DATA).filter((f) => f.endsWith(".js") && f !== "manifest.js").map((f) => f.replace(/\.js$/, ""));

for (const slug of list) {
  const answers = loadPack(slug);
  const flagged = [];
  for (const [key, pts] of Object.entries(answers)) {
    if (pts < 60) continue;
    const z = zipfOf(key);
    const bare = key.replace(/^(der|die|das) /, "");
    const isCommon = COMMON.has(bare) || COMMON.has(rev(bare));
    // suspicious: common word, or corpus-frequent, or very short word scoring 85+
    if (isCommon || (z !== null && z >= 4.0) || (bare.length <= 6 && pts >= 85)) {
      flagged.push({ key, pts, zipf: z === null ? "n/a" : z.toFixed(2), common: isCommon });
    }
  }
  flagged.sort((a, b) => (b.zipf === "n/a" ? -1 : b.zipf) - (a.zipf === "n/a" ? -1 : a.zipf));
  console.log("\n== " + slug + " (" + Object.keys(answers).length + " entries, " + flagged.length + " flagged) ==");
  for (const f of flagged.slice(0, 25)) console.log("  " + f.pts + "  " + f.key + "  zipf=" + f.zipf + (f.common ? "  [COMMON-LIST]" : ""));
}
