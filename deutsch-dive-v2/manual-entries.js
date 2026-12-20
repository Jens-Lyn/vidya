const fs = require("fs");
const path = require("path");
const { normalize } = require("./entry-pipeline");

const POINT_VALUES = new Set([10, 15, 30, 60, 85, 100]);

function readManualEntries(root, allowedSlugs) {
  const file = path.join(root, "src", "manual-entries.csv");
  if (!fs.existsSync(file)) return [];
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/).map((line) => line.replace(/^﻿/, "").trim()).filter(Boolean);
  const entries = [];
  const seen = new Set();
  lines.forEach((line, index) => {
    if (index === 0 && line === "slug,display,points") return;
    const parts = line.split(",");
    if (parts.length !== 3) throw new Error("Invalid manual-entry row " + (index + 1) + ": expected slug,display,points");
    const [slug, display, rawPoints] = parts.map((part) => part.trim());
    const points = Number(rawPoints);
    if (!/^[a-z0-9-]+$/.test(slug) || (allowedSlugs && !allowedSlugs.has(slug))) throw new Error("Invalid manual-entry category on row " + (index + 1) + ": " + slug);
    if (!display || /[|,:\u0000-\u001f]/.test(display)) throw new Error("Unsafe manual-entry display on row " + (index + 1));
    if (!/^\d+$/.test(rawPoints) || !POINT_VALUES.has(points)) throw new Error("Invalid manual-entry points on row " + (index + 1) + ": " + rawPoints);
    const key = normalize(display);
    if (!key) throw new Error("Empty manual-entry key on row " + (index + 1));
    const id = slug + "\u0000" + key;
    if (seen.has(id)) throw new Error("Duplicate manual-entry key on row " + (index + 1) + ": " + slug + " " + key);
    seen.add(id);
    entries.push({ slug, display, points, key, sourceRow: index + 1 });
  });
  return entries;
}

function groupManualEntries(entries) {
  const grouped = new Map();
  for (const entry of entries) {
    if (!grouped.has(entry.slug)) grouped.set(entry.slug, []);
    grouped.get(entry.slug).push(entry);
  }
  return grouped;
}

module.exports = { POINT_VALUES, readManualEntries, groupManualEntries };
