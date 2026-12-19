const {
  TIERS,
  aggregateSources,
  assignRarity,
  cleanEntries,
  comparisonKey,
  mergeEntries,
  normalize,
  selectGem,
  singularVariants,
} = require("./entry-pipeline");

const STAGES = ["aggregation", "merging", "cleaning", "rarity", "tiering"];
const POINTS = new Set(TIERS.map((tier) => tier.points));

class PipelineValidationError extends Error {
  constructor(stage, issues, gates) {
    super("Pipeline validation failed at " + stage + ": " + issues.map((issue) => issue.message).join("; "));
    this.name = "PipelineValidationError";
    this.stage = stage;
    this.issues = issues;
    this.gates = gates;
  }
}

function runGate(gates, stage, operation, validate) {
  try {
    const value = operation();
    const issues = validate(value);
    gates.push({ stage, status: issues.length ? "fail" : "pass", issues });
    if (issues.length) throw new PipelineValidationError(stage, issues, gates.slice());
    return value;
  } catch (error) {
    if (error instanceof PipelineValidationError) throw error;
    const issues = [{ code: "stage-error", message: error.message }];
    gates.push({ stage, status: "fail", issues });
    throw new PipelineValidationError(stage, issues, gates.slice());
  }
}

function validateAggregation(candidates) {
  const issues = [];
  const seen = new Map();
  candidates.forEach((candidate, index) => {
    if (!candidate || typeof candidate.value !== "string") {
      issues.push({ code: "invalid-candidate", message: "Invalid candidate at row " + (index + 1) });
      return;
    }
    if (!candidate.source || candidate.sourceId === undefined || candidate.sourceId === null || candidate.sourceId === "") {
      issues.push({ code: "missing-provenance", message: "Missing source provenance at row " + (index + 1) });
      return;
    }
    const id = candidate.source + "\u0000" + candidate.sourceId;
    if (seen.has(id) && seen.get(id) !== candidate.value) {
      issues.push({
        code: "conflicting-source-id",
        message: "Source ID " + candidate.sourceId + " has conflicting values in " + candidate.source,
        source: candidate.source,
        sourceId: candidate.sourceId,
      });
    }
    seen.set(id, candidate.value);
  });
  return issues;
}

function validateMerging(entries) {
  const issues = [];
  const canonical = new Set();
  const aliases = new Map();
  for (const entry of entries) {
    if (!entry.key || canonical.has(entry.key)) {
      issues.push({ code: "duplicate-canonical-key", message: "Duplicate or empty canonical key: " + entry.key });
    }
    canonical.add(entry.key);
    if (!Array.isArray(entry.provenance) || entry.provenance.length === 0) {
      issues.push({ code: "missing-provenance", message: "Canonical entry has no provenance: " + entry.key });
    }
    for (const alias of entry.aliases || []) {
      if (!alias.key || alias.key === entry.key) {
        issues.push({ code: "invalid-alias", message: "Invalid alias on " + entry.key });
      }
      if (aliases.has(alias.key) && aliases.get(alias.key) !== entry.key) {
        issues.push({ code: "alias-collision", message: "Alias " + alias.key + " points to multiple canonical entries" });
      }
      aliases.set(alias.key, entry.key);
    }
  }
  for (const [alias, target] of aliases) {
    if (canonical.has(alias) && alias !== target) {
      issues.push({ code: "alias-canonical-collision", message: "Alias " + alias + " is also a canonical key" });
    }
    if (!canonical.has(target)) {
      issues.push({ code: "missing-alias-target", message: "Alias " + alias + " has no canonical target" });
    }
  }
  return issues;
}

function validateCleaning(result) {
  const issues = [];
  const accepted = new Set(result.entries.map((entry) => entry.key));
  const rejected = new Set(result.rejected.map((entry) => entry.key));
  for (const key of accepted) {
    if (!key || /[|\r\n]/.test(key)) issues.push({ code: "unsafe-accepted-key", message: "Unsafe accepted key: " + key });
    if (rejected.has(key)) issues.push({ code: "cleaning-overlap", message: "Key is both accepted and rejected: " + key });
  }
  return issues;
}

function validateRarity(entries) {
  const issues = [];
  for (const entry of entries) {
    if (!POINTS.has(entry.points) || !entry.rarity || entry.rarity.points !== entry.points) {
      issues.push({ code: "invalid-rarity", message: "Invalid rarity for " + entry.key });
    }
    if (entry.rarity && entry.rarity.zipf !== null && !Number.isFinite(entry.rarity.zipf)) {
      issues.push({ code: "invalid-frequency", message: "Invalid zipf frequency for " + entry.key });
    }
    if (entry.rarity && entry.rarity.reviewStatus === "approved" && !["manual", "llm+manual"].includes(entry.rarity.method)) {
      issues.push({ code: "unverified-approval", message: "Approved rarity lacks a manual method for " + entry.key });
    }
  }
  return issues;
}

function validateTiering(entries) {
  const issues = [];
  const gems = entries.filter((entry) => entry.gem);
  if (gems.length > 1) issues.push({ code: "multiple-gems", message: "More than one gem was selected" });
  for (const gem of gems) {
    if (gem.points !== 100 || gem.rarity.method !== "manual-gem" || gem.rarity.reviewStatus !== "approved") {
      issues.push({ code: "invalid-gem", message: "Gem is not an approved 100-point manual selection: " + gem.key });
    }
  }
  return issues;
}

function resolveCanonicalMap(entries) {
  const map = new Map();
  for (const entry of entries) {
    map.set(entry.key, entry.key);
    for (const alias of entry.aliases || []) map.set(alias.key, entry.key);
  }
  return map;
}

function findAmbiguousMerges(candidates, entries, options) {
  if (options.automaticPlurals === false) return [];
  const canonical = resolveCanonicalMap(entries);
  const byKey = new Map();
  candidates.forEach((candidate) => {
    const key = normalize(candidate.value);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(candidate);
  });
  const resolve = (key) => canonical.get(key) || key;
  const pairs = new Map();
  for (const candidate of candidates) {
    const key = normalize(candidate.value);
    for (const variant of singularVariants(key)) {
      if (!byKey.has(variant)) continue;
      const from = resolve(key);
      const to = resolve(variant);
      if (from === to) continue;
      const keys = [from, to].sort();
      const id = keys.join("\u0000");
      if (!pairs.has(id)) pairs.set(id, { kind: "possible-plural-merge", keys, variant, candidates: [] });
      const report = pairs.get(id);
      for (const row of [...byKey.get(key), ...byKey.get(variant)]) {
        if (report.candidates.length >= 12) break;
        if (!report.candidates.some((item) => item.source === row.source && item.sourceId === row.sourceId && item.value === row.value)) {
          report.candidates.push({ value: row.value, source: row.source, sourceId: row.sourceId });
        }
      }
    }
  }
  return [...pairs.values()].sort((a, b) => a.keys.join(" ").localeCompare(b.keys.join(" ")));
}

function normalizeExisting(options) {
  const existing = new Map();
  const add = (key, value) => {
    const normalized = normalize(key);
    if (!normalized) return;
    const previous = existing.get(normalized) || { aliases: new Set() };
    if (value && typeof value === "object") {
      if (value.points !== undefined) previous.points = value.points;
      for (const alias of value.aliases || []) previous.aliases.add(normalize(typeof alias === "string" ? alias : alias.key));
    } else if (value !== undefined) {
      previous.points = value;
    }
    existing.set(normalized, previous);
  };
  for (const entry of options.existingEntries || []) add(entry.key || entry.value, entry);
  for (const [key, points] of Object.entries(options.existingAnswers || {})) add(key, points);
  return existing;
}

function entrySummary(entry) {
  return {
    key: entry.key,
    display: entry.display,
    points: entry.points,
    sources: entry.sources,
    aliases: entry.aliases,
    rarity: entry.rarity,
  };
}

function buildImpact(merged, entries, rejected, ambiguities, options) {
  const existing = normalizeExisting(options);
  const newEntries = [];
  const existingEntries = [];
  const newAliases = [];
  const rarityChanges = [];
  for (const entry of entries) {
    const current = existing.get(entry.key);
    if (!current) {
      newEntries.push(entrySummary(entry));
    } else {
      existingEntries.push({
        key: entry.key,
        display: entry.display,
        existingPoints: current.points === undefined ? null : current.points,
        proposedPoints: entry.points,
        sources: entry.sources,
      });
      if (current.points !== undefined && current.points !== entry.points) {
        rarityChanges.push({ key: entry.key, from: current.points, to: entry.points, method: entry.rarity.method });
      }
    }
    for (const alias of entry.aliases || []) {
      if (!current || !current.aliases.has(alias.key)) {
        newAliases.push({ canonicalKey: entry.key, alias: alias.key, display: alias.display, sources: alias.sources });
      }
    }
  }
  const duplicateGroups = [];
  for (const entry of merged) {
    const rowsByKey = new Map();
    for (const row of entry.provenance) {
      const key = normalize(row.value);
      if (!rowsByKey.has(key)) rowsByKey.set(key, []);
      rowsByKey.get(key).push(row);
    }
    for (const [key, rows] of rowsByKey) {
      if (rows.length < 2) continue;
      const sources = [...new Set(rows.map((row) => row.source))].sort();
      duplicateGroups.push({
        canonicalKey: entry.key,
        key,
        rowCount: rows.length,
        duplicateRows: rows.length - 1,
        crossSource: sources.length > 1,
        sources,
        provenance: rows,
      });
    }
  }
  const proposedMerges = merged
    .filter((entry) => new Set(entry.provenance.map((row) => normalize(row.value))).size > 1 || (entry.aliases || []).length > 0)
    .map((entry) => ({
      canonicalKey: entry.key,
      display: entry.display,
      rowCount: entry.provenance.length,
      aliases: entry.aliases,
      sources: entry.sources,
      provenance: entry.provenance,
    }));
  const warnings = [];
  for (const ambiguity of ambiguities) warnings.push({ code: "ambiguous-merge", message: "Review possible merge: " + ambiguity.keys.join(" / ") });
  for (const change of rarityChanges) warnings.push({ code: "rarity-change", message: "Rarity would change for " + change.key + ": " + change.from + " → " + change.to });
  for (const alias of newAliases) warnings.push({ code: "new-alias", message: "New alias " + alias.alias + " → " + alias.canonicalKey });
  for (const entry of entries) {
    if (entry.rarity.zipf === null) warnings.push({ code: "unknown-frequency", message: "No corpus frequency for " + entry.key });
    if (entry.rarity.reviewStatus === "pending") warnings.push({ code: "pending-rarity-review", message: "Pending rarity review for " + entry.key });
  }
  return {
    newEntries,
    existingEntries,
    newAliases,
    rarityChanges,
    duplicateGroups,
    proposedMerges,
    ambiguousMerges: ambiguities,
    rejected,
    warnings,
  };
}

function planPipeline(sources, options = {}) {
  const gates = [];
  const candidates = runGate(gates, STAGES[0], () => aggregateSources(sources), validateAggregation);
  const merged = runGate(gates, STAGES[1], () => mergeEntries(candidates, options), validateMerging);
  const cleaned = runGate(gates, STAGES[2], () => cleanEntries(merged, options), validateCleaning);
  const scored = runGate(gates, STAGES[3], () => assignRarity(cleaned.entries, options), validateRarity);
  const entries = runGate(gates, STAGES[4], () => selectGem(scored, options.gem), validateTiering);
  const ambiguities = findAmbiguousMerges(candidates, merged, options);
  const impact = buildImpact(merged, entries, cleaned.rejected, ambiguities, options);
  return {
    mode: "dry-run",
    status: impact.warnings.length ? "review-required" : "ready-for-human-review",
    applyApproved: false,
    gameBankWrites: "none",
    gates,
    summary: {
      candidates: candidates.length,
      mergedEntries: merged.length,
      acceptedEntries: entries.length,
      newEntries: impact.newEntries.length,
      existingEntries: impact.existingEntries.length,
      newAliases: impact.newAliases.length,
      proposedMerges: impact.proposedMerges.length,
      ambiguousMerges: impact.ambiguousMerges.length,
      rejectedEntries: impact.rejected.length,
      rarityChanges: impact.rarityChanges.length,
      duplicateRows: impact.duplicateGroups.reduce((total, group) => total + group.duplicateRows, 0),
      crossSourceDuplicates: impact.duplicateGroups.filter((group) => group.crossSource).length,
      warnings: impact.warnings.length,
    },
    ...impact,
    entries,
  };
}

module.exports = {
  PipelineValidationError,
  STAGES,
  findAmbiguousMerges,
  planPipeline,
  validateAggregation,
  validateCleaning,
  validateMerging,
  validateRarity,
  validateTiering,
};
