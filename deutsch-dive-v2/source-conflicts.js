const fs = require("fs");
const path = require("path");
const { normalize } = require("./entry-pipeline");
const { bareKey } = require("./scoring");

const IGNORED_FILES = new Set(["common-words.csv", "plural-exceptions.csv", "derivation-exceptions.csv"]);

function variantName(raw) {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

function collectSourceDisplays(root) {
  const src = path.join(root, "src");
  const displays = new Map();
  if (!fs.existsSync(src)) return displays;
  const add = (raw) => {
    const display = raw.trim();
    const key = normalize(display);
    if (!key) return;
    if (!displays.has(key)) displays.set(key, new Set());
    displays.get(key).add(display);
  };
  const files = fs.readdirSync(src).filter((file) => file.endsWith(".csv") && file !== "common-words.csv").sort();
  for (const file of files) {
    const lines = fs.readFileSync(path.join(src, file), "utf8").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    for (const line of lines) {
      if (file === "substantive.csv") {
        const parts = line.split(",");
        if (parts.length < 2) continue;
        const article = parts[parts.length - 1].trim().toLowerCase();
        if (!["der", "die", "das"].includes(article)) continue;
        const noun = parts.slice(0, -1).join(",").trim();
        add(article + " " + noun);
        add(noun);
      } else if (file === "plural-exceptions.csv") {
        const parts = line.split(",");
        if (parts.length < 2) continue;
        add(parts[0]);
        add(parts.slice(1).join(","));
      } else if (file === "derivation-exceptions.csv") {
        const parts = line.split(",");
        if (parts.length < 2 || (normalize(parts[0]) === "adj" && normalize(parts[1]) === "derived")) continue;
        add(parts[0]);
        add(parts[1]);
      } else {
        add(line);
      }
    }
  }
  return displays;
}

function hasAttestedDisplay(displays, key, display) {
  return displays.has(key) && displays.get(key).has(display);
}

function collectSourceConflicts(root) {
  const src = path.join(root, "src");
  if (!fs.existsSync(src)) return [];
  const conflicts = [];
  const files = fs.readdirSync(src).filter((file) => file.endsWith(".csv") && !IGNORED_FILES.has(file)).sort();
  for (const file of files) {
    const groups = new Map();
    const lines = fs.readFileSync(path.join(src, file), "utf8").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    for (const line of lines) {
      let raw = line;
      if (file === "substantive.csv") {
        const parts = line.split(",");
        if (parts.length < 2) continue;
        const article = parts[parts.length - 1].trim().toLowerCase();
        if (!["der", "die", "das"].includes(article)) continue;
        raw = article + " " + parts.slice(0, -1).join(",").trim();
      }
      const key = normalize(raw);
      if (!key) continue;
      if (!groups.has(key)) groups.set(key, new Set());
      groups.get(key).add(variantName(raw));
    }
    for (const [key, variants] of groups) {
      if (variants.size < 2) continue;
      const requiredExclusions = new Set([key, normalize(bareKey(key))]);
      conflicts.push({
        key,
        file,
        variants: [...variants].sort(),
        requiredExclusions: [...requiredExclusions].sort(),
      });
    }
  }
  return conflicts.sort((a, b) => a.key.localeCompare(b.key) || a.file.localeCompare(b.file));
}

function reviewSourceConflicts(root) {
  const reviewFile = path.join(root, "src", "entry-reviews.json");
  const reviews = fs.existsSync(reviewFile) ? JSON.parse(fs.readFileSync(reviewFile, "utf8")) : {};
  const excluded = new Set((reviews.excludeAll || []).map(normalize));
  return collectSourceConflicts(root).map((conflict) => ({
    ...conflict,
    quarantined: conflict.requiredExclusions.every((key) => excluded.has(key)),
  }));
}

module.exports = { collectSourceConflicts, collectSourceDisplays, hasAttestedDisplay, reviewSourceConflicts, variantName };
