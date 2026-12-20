const TIERS = [
  { id: "alltaeglich", points: 10, label: "Alltäglich" },
  { id: "haeufig", points: 15, label: "Häufig" },
  { id: "gebraeuchlich", points: 30, label: "Gebräuchlich" },
  { id: "selten", points: 60, label: "Selten" },
  { id: "aeusserst-selten", points: 85, label: "Äußerst selten" },
  { id: "krillion", points: 100, label: "1 von einer Krillion" },
];

const POINTS = new Set(TIERS.map((tier) => tier.points));

function normalize(value) {
  return String(value === null || value === undefined ? "" : value)
    .toLowerCase()
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/ß/g, "ss")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue");
}

function comparisonKey(value) {
  return normalize(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
}

function reverseUmlaut(value) {
  return value.replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü");
}

function bareKey(value) {
  return value.replace(/^(der|die|das|den) /, "");
}

function normalizeMap(map) {
  const out = {};
  for (const [key, value] of Object.entries(map || {})) {
    if (typeof value !== "string") throw new Error("Mapped values must be strings: " + key);
    out[normalize(key)] = normalize(value);
  }
  return out;
}

function aggregateSources(sources) {
  const candidates = [];
  for (const source of sources) {
    if (!source || !source.name) throw new Error("Every source needs a name");
    const rows = typeof source.entries === "function" ? source.entries() : source.entries;
    if (!Array.isArray(rows)) throw new Error("Source entries must be an array or a function returning one: " + source.name);
    rows.forEach((row, index) => {
      const candidate = typeof row === "string" ? { value: row } : row;
      if (!candidate || typeof candidate.value !== "string") {
        throw new Error("Invalid candidate in " + source.name + " at row " + (index + 1));
      }
      candidates.push({
        ...candidate,
        source: source.name,
        sourceId: String(candidate.sourceId === undefined ? (candidate.id === undefined ? index + 1 : candidate.id) : candidate.sourceId),
      });
    });
  }
  return candidates;
}

function singularVariants(key) {
  const variants = new Set();
  const add = (value) => {
    if (value.length >= 4 && value !== key) variants.add(value);
  };
  if (key.endsWith("ies")) add(key.slice(0, -3) + "y");
  if (key.endsWith("en")) add(key.slice(0, -2));
  if (key.endsWith("ern")) add(key.slice(0, -3));
  if (key.endsWith("er")) add(key.slice(0, -2));
  if (key.endsWith("es")) add(key.slice(0, -2));
  if (key.endsWith("e")) add(key.slice(0, -1));
  if (key.endsWith("n")) add(key.slice(0, -1));
  if (key.endsWith("s") && !key.endsWith("ss")) add(key.slice(0, -1));
  return [...variants];
}

function mergeEntries(candidates, options = {}) {
  const aliases = normalizeMap(options.aliases);
  const plurals = normalizeMap(options.plurals);
  const priority = options.sourcePriority || [];
  const nodes = candidates.map((candidate, index) => ({
    candidate,
    index,
    key: normalize(candidate.value),
    compare: comparisonKey(candidate.value),
    source: candidate.source,
    target: null,
  }));
  const parent = nodes.map((node, index) => index);
  const find = (index) => {
    let root = index;
    while (parent[root] !== root) root = parent[root];
    while (parent[index] !== index) {
      const next = parent[index];
      parent[index] = root;
      index = next;
    }
    return root;
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };
  const byKey = new Map();
  nodes.forEach((node, index) => {
    const explicit = node.candidate.canonical || node.candidate.aliasOf;
    const target = explicit || aliases[node.key] || aliases[node.compare] || plurals[node.key] || plurals[node.compare];
    node.target = target ? normalize(target) : null;
    if (!byKey.has(node.key)) byKey.set(node.key, []);
    byKey.get(node.key).push(index);
  });
  for (const indices of byKey.values()) {
    for (let i = 1; i < indices.length; i++) union(indices[0], indices[i]);
  }
  for (const [index, node] of nodes.entries()) {
    if (!node.target) continue;
    const targets = byKey.get(node.target);
    if (!targets) throw new Error("Alias target is missing from the candidates: " + node.target);
    union(index, targets[0]);
  }
  if (options.diacritics !== false) {
    const byComparison = new Map();
    nodes.forEach((node, index) => {
      if (!byComparison.has(node.compare)) byComparison.set(node.compare, []);
      byComparison.get(node.compare).push(index);
    });
    for (const indices of byComparison.values()) {
      for (let i = 1; i < indices.length; i++) union(indices[0], indices[i]);
    }
  }
  if (options.automaticPlurals !== false) {
    const variantOwners = new Map();
    nodes.forEach((node, index) => {
      for (const variant of singularVariants(node.key)) {
        if (!variantOwners.has(variant)) variantOwners.set(variant, []);
        variantOwners.get(variant).push(index);
      }
    });
    for (const [variant, owners] of variantOwners) {
      const targets = byKey.get(variant) || [];
      const ownerRoots = new Set(owners.map(find));
      const targetRoots = new Set(targets.map(find));
      if (ownerRoots.size === 1 && targetRoots.size === 1) {
        const owner = ownerRoots.values().next().value;
        const target = targetRoots.values().next().value;
        if (owner !== target) union(owner, target);
      }
    }
  }
  const groups = new Map();
  nodes.forEach((node, index) => {
    const root = find(index);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(node);
  });
  const sourceRank = (node) => {
    const index = priority.indexOf(node.source);
    return index === -1 ? priority.length : index;
  };
  const entries = [];
  const entryByRoot = new Map();
  for (const [root, group] of groups) {
    const targets = new Set(group.map((node) => node.target).filter(Boolean));
    if (targets.size > 1) throw new Error("Conflicting canonical targets: " + [...targets].join(", "));
    const keys = group.map((node) => node.key).sort((a, b) => a.length - b.length || a.localeCompare(b));
    const key = targets.size ? targets.values().next().value : keys[0];
    const sorted = group.slice().sort((a, b) => sourceRank(a) - sourceRank(b) || a.index - b.index);
    const displayNode = sorted.find((node) => node.key === key) || sorted[0];
    const aliasMap = new Map();
    for (const node of sorted) {
      if (node.key === key) continue;
      if (!aliasMap.has(node.key)) aliasMap.set(node.key, { key: node.key, display: node.candidate.value.trim(), sources: new Set() });
      aliasMap.get(node.key).sources.add(node.source);
    }
    const entry = {
      key,
      display: displayNode.candidate.value.trim(),
      sources: [...new Set(sorted.map((node) => node.source))].sort((a, b) => {
        const ai = priority.indexOf(a);
        const bi = priority.indexOf(b);
        const rank = (ai === -1 ? priority.length : ai) - (bi === -1 ? priority.length : bi);
        return rank || a.localeCompare(b);
      }),
      aliases: [],
      provenance: sorted.map((node) => ({ value: node.candidate.value, source: node.source, sourceId: node.sourceId })),
      aliasMap,
    };
    entries.push(entry);
    entryByRoot.set(root, entry);
  }
  const addConfiguredAliases = (map) => {
    for (const [rawAlias, rawTarget] of Object.entries(map || {})) {
      const alias = normalize(rawAlias);
      const target = normalize(rawTarget);
      const targetIndices = byKey.get(target);
      if (!targetIndices) throw new Error("Alias target is missing from the candidates: " + target);
      const entry = entryByRoot.get(find(targetIndices[0]));
      if (!entry || alias === entry.key) continue;
      if (!entry.aliasMap.has(alias)) entry.aliasMap.set(alias, { key: alias, display: rawAlias.trim(), sources: new Set() });
    }
  };
  addConfiguredAliases(options.aliases);
  addConfiguredAliases(options.plurals);
  return entries.map((entry) => ({
    key: entry.key,
    display: entry.display,
    sources: entry.sources,
    aliases: [...entry.aliasMap.values()].map((alias) => ({ key: alias.key, display: alias.display, sources: [...alias.sources].sort() })).sort((a, b) => a.key.localeCompare(b.key)),
    provenance: entry.provenance,
  })).sort((a, b) => a.key.localeCompare(b.key));
}

function frequencyValue(frequency, entry) {
  if (!frequency) return null;
  if (typeof frequency === "function") {
    const value = frequency(entry);
    return typeof value === "number" ? value : null;
  }
  const bare = bareKey(entry.key);
  const keys = [entry.key, bare, reverseUmlaut(bare)];
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(frequency, key)) continue;
    const value = frequency[key];
    const zipf = typeof value === "object" && value !== null ? value.zipf : value;
    if (typeof zipf === "number") return zipf;
  }
  return null;
}

function cleanEntries(entries, options = {}) {
  const excluded = new Set((options.exclude || []).map(normalize));
  const accepted = [];
  const rejected = [];
  for (const entry of entries) {
    const display = entry.display || entry.key;
    const folded = comparisonKey(display);
    let reason = null;
    if (!entry.key) reason = "empty";
    else if (excluded.has(entry.key)) reason = "excluded";
    else if (entry.key.length > (options.maxLength || 200)) reason = "too-long";
    else if (/[|\r\n]/.test(entry.key)) reason = "unsafe-delimiter";
    else if (/https?:\/\/|www\./i.test(display)) reason = "not-an-answer";
    else if (/begriffsklaerung|disambiguation/.test(folded)) reason = "disambiguation";
    else if (/^(kategorie|category|liste|list|vorlage|template)[: ]/.test(folded)) reason = "not-an-answer";
    else if (options.filter && !options.filter(entry)) reason = "outside-intent";
    else if (options.obscureBelow !== undefined) {
      const zipf = frequencyValue(options.frequency, entry);
      if (zipf === null || zipf < options.obscureBelow) reason = "obscure";
    }
    if (reason) rejected.push({ key: entry.key, display, reason, sources: entry.sources });
    else accepted.push(entry);
  }
  return { entries: accepted, rejected };
}

function coercePoints(value) {
  if (typeof value === "string" && !/^\d+$/.test(value)) {
    const tier = TIERS.find((item) => item.id === value);
    if (!tier) throw new Error("Unknown rarity tier: " + value);
    return tier.points;
  }
  const points = Number(value);
  if (!POINTS.has(points)) throw new Error("Rarity points must be one of " + [...POINTS].join(", "));
  return points;
}

function tierForPoints(points) {
  const tier = TIERS.find((item) => item.points === coercePoints(points));
  if (!tier) throw new Error("Unknown points: " + points);
  return tier;
}

function zipfToPoints(zipf) {
  if (zipf >= 6.5) return 10;
  if (zipf >= 5.5) return 15;
  if (zipf >= 4.5) return 30;
  if (zipf >= 3.75) return 60;
  if (zipf >= 2.75) return 85;
  return 100;
}

function reviewedPoints(decision) {
  if (!decision || decision.status !== "approved") return null;
  if (!decision.reviewer || !decision.reviewer.trim()) throw new Error("Approved rarity decisions need a reviewer");
  if (! ["manual", "llm"].includes(decision.proposedBy)) throw new Error("Approved rarity decisions need proposedBy manual or llm");
  if (decision.points === undefined && decision.tier === undefined) throw new Error("Approved rarity decisions need points or tier");
  return coercePoints(decision.points === undefined ? decision.tier : decision.points);
}

function normalizeDecisions(decisions) {
  const out = {};
  for (const [key, decision] of Object.entries(decisions || {})) out[normalize(key)] = decision;
  return out;
}

function assignRarity(entries, options = {}) {
  const reviews = normalizeDecisions(options.reviews);
  const common = new Set((options.common || []).map(normalize));
  const fallback = options.fallback || ((entry) => entry.points || 30);
  return entries.map((entry) => {
    const zipf = frequencyValue(options.frequency, entry);
    const bare = bareKey(entry.key);
    let points;
    let method;
    if (common.has(entry.key) || common.has(bare) || common.has(reverseUmlaut(bare))) {
      points = 10;
      method = "common-list";
    } else if (zipf !== null) {
      points = zipfToPoints(zipf);
      method = "corpus";
    } else {
      points = coercePoints(typeof fallback === "function" ? fallback(entry) : fallback);
      method = "fallback";
    }
    const decision = reviews[entry.key] || reviews[comparisonKey(entry.key)];
    const reviewed = reviewedPoints(decision);
    if (reviewed !== null) {
      points = reviewed;
      method = decision.proposedBy === "llm" ? "llm+manual" : "manual";
    }
    const tier = tierForPoints(points);
    return {
      ...entry,
      points,
      rarity: {
        points,
        tier: tier.id,
        tierLabel: tier.label,
        zipf,
        method,
        reviewStatus: decision ? (decision.status || "pending") : "automatic",
      },
    };
  });
}

function approvedGemKey(decision) {
  if (!decision || decision.status !== "approved") return null;
  if (!decision.reviewer || !decision.reviewer.trim()) throw new Error("An approved gem needs a reviewer");
  const key = normalize(decision.key);
  if (!key) throw new Error("An approved gem needs a key");
  return key;
}

function selectGem(entries, decision) {
  const key = approvedGemKey(decision);
  if (!key) return entries;
  if (!entries.some((entry) => entry.key === key)) throw new Error("Gem is not a cleaned canonical entry: " + key);
  return entries.map((entry) => {
    if (entry.key !== key) return { ...entry, gem: false };
    const tier = tierForPoints(100);
    return {
      ...entry,
      points: 100,
      gem: true,
      rarity: { ...entry.rarity, points: 100, tier: tier.id, tierLabel: tier.label, method: "manual-gem", reviewStatus: "approved" },
    };
  });
}

function createReviewQueue(entries, options = {}) {
  const reviews = normalizeDecisions(options.reviews);
  const selected = entries
    .filter((entry) => entry.rarity.zipf === null || reviews[entry.key])
    .sort((a, b) => Number(a.rarity.zipf !== null) - Number(b.rarity.zipf !== null) || a.key.localeCompare(b.key))
    .slice(0, options.limit || 100);
  const queue = {};
  for (const entry of selected) {
    const existing = reviews[entry.key] || {};
    queue[entry.key] = {
      status: existing.status || "pending",
      proposedBy: existing.proposedBy || "llm",
      points: existing.points === undefined ? null : existing.points,
      suggestedPoints: entry.points,
      reviewer: existing.reviewer || "",
      note: existing.note || "",
    };
  }
  return queue;
}

function runPipeline(sources, options = {}) {
  const candidates = aggregateSources(sources);
  const merged = mergeEntries(candidates, options);
  const cleaned = cleanEntries(merged, options);
  const scored = assignRarity(cleaned.entries, options);
  const entries = selectGem(scored, options.gem);
  const tiers = {};
  for (const entry of entries) tiers[entry.points] = (tiers[entry.points] || 0) + 1;
  return {
    entries,
    rejected: cleaned.rejected,
    stats: {
      aggregation: { candidates: candidates.length, sources: new Set(candidates.map((candidate) => candidate.source)).size },
      merging: { entries: merged.length, duplicates: candidates.length - merged.length },
      cleaning: { accepted: cleaned.entries.length, rejected: cleaned.rejected.length },
      rarity: tiers,
      tiering: { gem: entries.find((entry) => entry.gem) ? entries.find((entry) => entry.gem).key : null },
    },
  };
}

function applyAliasMap(answers, aliases, aliasMap) {
  const nextAnswers = { ...answers };
  const nextAliases = { ...aliases };
  for (const [rawAlias, rawCanonical] of Object.entries(aliasMap || {})) {
    const alias = normalize(rawAlias);
    const canonical = normalize(rawCanonical);
    if (!alias || !canonical) throw new Error("Aliases and canonical answers must not be empty");
    if (alias === canonical) {
      delete nextAliases[alias];
      continue;
    }
    nextAliases[alias] = canonical;
    delete nextAnswers[alias];
  }
  for (const alias of Object.keys(nextAliases)) {
    const seen = new Set([alias]);
    let canonical = nextAliases[alias];
    while (nextAliases[canonical]) {
      if (seen.has(canonical)) throw new Error("Alias cycle detected: " + alias);
      seen.add(canonical);
      canonical = nextAliases[canonical];
    }
    if (!Object.prototype.hasOwnProperty.call(nextAnswers, canonical)) throw new Error("Alias target is missing: " + canonical);
    nextAliases[alias] = canonical;
    delete nextAnswers[alias];
  }
  return { answers: nextAnswers, aliases: nextAliases };
}

module.exports = {
  TIERS,
  aggregateSources,
  applyAliasMap,
  approvedGemKey,
  assignRarity,
  cleanEntries,
  comparisonKey,
  createReviewQueue,
  frequencyValue,
  mergeEntries,
  normalize,
  reviewedPoints,
  runPipeline,
  selectGem,
  singularVariants,
  tierForPoints,
  zipfToPoints,
};
