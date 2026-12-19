const { comparisonKey } = require("./entry-pipeline");

const POLICY_MODES = new Set(["review", "nationality", "birthplace", "nationality-or-birthplace", "nationality-and-birthplace"]);
const DEFAULT_POLICY = {
  mode: "review",
  germanCountryIds: ["Q183"],
  germanCountryCodes: ["DE"],
  historicalCountryIds: [],
  requireHuman: true,
  requireCategory: true,
  licenseReviewRequired: true,
};
const NAME_STOPWORDS = new Set(["von", "van", "der", "den", "de", "del", "di", "da"]);

function asArray(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function claimId(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  return value.id || value.qid || value.countryId || value.value?.id || value.mainsnak?.datavalue?.value?.id || value.datavalue?.value?.id || "";
}

function claimCode(value) {
  if (!value || typeof value !== "object") return "";
  return value.countryCode || value.code || value.value?.code || value.mainsnak?.datavalue?.value?.code || value.datavalue?.value?.code || "";
}

function claimValues(claims, property) {
  return asArray(claims && claims[property]);
}

function countryFrom(value) {
  if (typeof value === "string") {
    if (/^Q\d+$/.test(value)) return { id: value, code: "", label: "", historical: false, structured: true };
    if (/^[A-Za-z]{2}$/.test(value)) return { id: "", code: value.toUpperCase(), label: "", historical: false, structured: true };
    return { id: "", code: "", label: value, historical: false, structured: false };
  }
  if (!value || typeof value !== "object") return { id: "", code: "", label: "", historical: false, structured: false };
  const id = claimId(value);
  const code = claimCode(value).toUpperCase();
  const structured = value.structured === undefined ? Boolean(id || code) : value.structured === true && Boolean(id || code);
  return {
    id,
    code,
    label: value.label || value.name || "",
    historical: value.historical === true,
    structured,
  };
}

function countryMatches(country, policy) {
  return Boolean(country.id && policy.germanCountryIds.includes(country.id)) || Boolean(country.code && policy.germanCountryCodes.includes(country.code));
}

function dimension(values, kind, policy, missing = 0) {
  const reasons = [];
  if (missing > 0) reasons.push(kind + "-country-unresolved");
  if (values.length === 0) {
    if (missing === 0) reasons.push(kind + "-unknown");
    return { status: "review", reasons: unique(reasons), countries: [] };
  }
  if (values.some((country) => !country.structured)) {
    reasons.push(kind + "-unstructured");
    return { status: "review", reasons: unique(reasons), countries: values };
  }
  if (values.some((country) => country.historical || policy.historicalCountryIds.includes(country.id))) {
    reasons.push(kind + "-historical-review");
    return { status: "review", reasons: unique(reasons), countries: values };
  }
  const german = values.filter((country) => countryMatches(country, policy)).length;
  const foreign = values.length - german;
  if (german > 0 && foreign > 0) {
    reasons.push(kind === "citizenship" ? "multiple-citizenships" : "multiple-birthplace-countries");
    return { status: "review", reasons: unique(reasons), countries: values };
  }
  if (reasons.length > 0) return { status: "review", reasons: unique(reasons), countries: values };
  return { status: german === values.length ? "match" : "no-match", reasons, countries: values };
}

function resolvePlace(placeId, placeClaims, visited = new Set()) {
  if (!placeId) return { id: "", countries: [] };
  if (visited.has(placeId)) return { id: placeId, countries: [] };
  const nextVisited = new Set(visited);
  nextVisited.add(placeId);
  const claims = placeClaims[placeId] || {};
  const direct = claimValues(claims, "P17").map(countryFrom);
  if (direct.length > 0) return { id: placeId, countries: direct };
  const parents = claimValues(claims, "P131").map(claimId).filter(Boolean);
  const countries = parents.flatMap((parent) => resolvePlace(parent, placeClaims, nextVisited).countries);
  return { id: placeId, countries };
}

function structuredBirthplace(place) {
  if (!place || typeof place !== "object") return { id: "", countries: [countryFrom(place)] };
  if (place.countries !== undefined) return { ...place, countries: asArray(place.countries).map(countryFrom) };
  if (place.country !== undefined) return { ...place, countries: asArray(place.country).map(countryFrom) };
  if (place.countryId !== undefined || place.countryCode !== undefined) {
    return { ...place, countries: [countryFrom({ id: place.countryId, code: place.countryCode, historical: place.historical })] };
  }
  return { ...place, countries: [] };
}

function evidenceFrom(entry) {
  const metadata = entry.metadata || {};
  if (metadata.evidence) {
    const evidence = metadata.evidence;
    return {
      instanceOf: asArray(evidence.instanceOf).map(claimId).filter(Boolean),
      citizenships: asArray(evidence.citizenships || evidence.nationalities).map(countryFrom),
      birthplaces: asArray(evidence.birthplaces || (evidence.birthplace ? [evidence.birthplace] : [])).map(structuredBirthplace),
    };
  }
  const claims = metadata.claims || entry.claims || {};
  const placeClaims = metadata.placeClaims || {};
  return {
    instanceOf: claimValues(claims, "P31").map(claimId).filter(Boolean),
    citizenships: claimValues(claims, "P27").map(countryFrom),
    birthplaces: claimValues(claims, "P19").map((claim) => resolvePlace(claimId(claim), placeClaims)),
  };
}

function normalizePolicy(input = {}) {
  const policy = { ...DEFAULT_POLICY, ...input };
  if (!POLICY_MODES.has(policy.mode)) throw new Error("Unknown people policy mode: " + policy.mode);
  for (const key of ["germanCountryIds", "germanCountryCodes", "historicalCountryIds"]) {
    if (!Array.isArray(policy[key]) || policy[key].some((value) => typeof value !== "string" || !value)) throw new Error(key + " must be an array of nonempty strings");
  }
  policy.germanCountryCodes = policy.germanCountryCodes.map((code) => code.toUpperCase());
  return policy;
}

function evaluatePolicy(evidence, inputPolicy = {}) {
  const policy = normalizePolicy(inputPolicy);
  const nationality = dimension(evidence.citizenships, "citizenship", policy);
  const birthplaceCountries = evidence.birthplaces.flatMap((place) => place.countries || []);
  const missingBirthplaceCountries = evidence.birthplaces.filter((place) => !place.countries || place.countries.length === 0).length;
  const birthplace = dimension(birthplaceCountries, "birthplace", policy, missingBirthplaceCountries);
  let human = { status: "match", reasons: [] };
  if (policy.requireHuman) {
    if (evidence.instanceOf.length === 0) human = { status: "review", reasons: ["human-status-unknown"] };
    else if (!evidence.instanceOf.includes("Q5")) human = { status: "excluded", reasons: ["not-human"] };
  }
  const needsNationality = ["nationality", "nationality-or-birthplace", "nationality-and-birthplace"].includes(policy.mode);
  const needsBirthplace = ["birthplace", "nationality-or-birthplace", "nationality-and-birthplace"].includes(policy.mode);
  let status = "review";
  let reasons = [];
  if (policy.mode === "review") {
    reasons = ["policy-not-configured"];
  } else if (human.status !== "match") {
    status = human.status;
    reasons = human.reasons;
  } else if (policy.mode === "nationality" || policy.mode === "birthplace") {
    const result = policy.mode === "nationality" ? nationality : birthplace;
    status = result.status === "no-match" ? "excluded" : result.status;
    reasons = result.status === "no-match" ? [policy.mode + "-not-german"] : result.reasons;
  } else {
    const results = [needsNationality ? nationality : null, needsBirthplace ? birthplace : null].filter(Boolean);
    if (results.some((result) => result.status === "review")) {
      status = "review";
      reasons = results.flatMap((result) => result.reasons);
    } else if (policy.mode === "nationality-or-birthplace" && results.some((result) => result.status === "match")) {
      status = "match";
    } else if (policy.mode === "nationality-and-birthplace" && results.every((result) => result.status === "match")) {
      status = "match";
    } else if (results.every((result) => result.status === "no-match")) {
      status = "excluded";
      reasons = ["no-german-evidence"];
    } else {
      status = "review";
      reasons = ["conflicting-german-evidence"];
    }
  }
  return {
    status,
    reasons: unique(reasons),
    evidence: { human, nationality, birthplace },
    needsNationality,
    needsBirthplace,
  };
}

function identityFor(candidate, source, sourceId, index) {
  const explicit = candidate.metadata && candidate.metadata.wikidataId;
  const externalId = String(candidate.externalId || candidate.id || sourceId || "");
  const wikidataId = explicit || (/^Q\d+$/.test(externalId) ? externalId : "");
  if (wikidataId) return "wikidata:" + wikidataId;
  if (externalId) return source + ":" + externalId;
  return "row:" + index;
}

function aliasValues(candidate) {
  return asArray(candidate.aliases).map((alias) => typeof alias === "string" ? alias : alias.display || alias.value || alias.key).filter((value) => typeof value === "string" && value.trim());
}

function normalizeExisting(options) {
  const records = [];
  const add = (value, externalId, aliases, source) => {
    if (typeof value !== "string" || !value.trim()) return;
    const candidate = { value: value.trim(), externalId, metadata: {} };
    records.push({
      value: value.trim(),
      nameKey: comparisonKey(value),
      identity: externalId ? identityFor(candidate, source || "existing", externalId, records.length) : "",
      externalId: externalId || "",
      aliases: asArray(aliases).map((alias) => typeof alias === "string" ? alias : alias.display || alias.value || alias.key).filter(Boolean),
    });
  };
  for (const entry of options.existingEntries || []) {
    add(entry.display || entry.value || entry.key, entry.externalId || entry.wikidataId || entry.id, entry.aliases, entry.source);
  }
  for (const [key, value] of Object.entries(options.existingAnswers || {})) {
    add(key, "", value && typeof value === "object" ? value.aliases : [], "existing");
  }
  return records;
}

function possibleVariant(left, right) {
  if (!left || !right || left === right) return false;
  const [shorter, longer] = left.length <= right.length ? [left, right] : [right, left];
  if (shorter.length < 4 || NAME_STOPWORDS.has(shorter) || !longer.includes(" ")) return false;
  return longer.startsWith(shorter + " ") || longer.endsWith(" " + shorter);
}

function groupSummary(group) {
  return {
    identity: group.identity,
    display: group.display,
    nameKey: group.nameKey,
    displayVariants: group.displayVariants,
    aliases: group.aliases.map((alias) => ({ key: comparisonKey(alias), display: alias, reviewRequired: true })),
    status: group.status,
    policyStatus: group.policyStatus,
    identityStatus: group.identityStatus,
    reasons: group.reasons,
    reviewRequired: true,
    approved: false,
    provenance: group.provenance,
    existingMatches: group.existingMatches,
    evidence: group.evidence,
  };
}

function planPeopleEntries(candidates, options = {}) {
  if (!Array.isArray(candidates)) throw new Error("People candidates must be an array");
  const policy = normalizePolicy(options.policy || {});
  const existing = normalizeExisting(options);
  const rows = candidates.map((candidate, index) => {
    const value = typeof candidate.value === "string" ? candidate.value.trim() : "";
    const source = candidate.source || "unknown";
    const sourceId = String(candidate.sourceId === undefined ? (candidate.id === undefined ? "" : candidate.id) : candidate.sourceId);
    const evidence = evidenceFrom(candidate);
    const policyResult = evaluatePolicy(evidence, policy);
    const categories = asArray(candidate.categories);
    const issues = [];
    let categoryExcluded = false;
    if (!value) issues.push("invalid-candidate");
    if (!sourceId) issues.push("missing-provenance");
    if (policy.requireCategory) {
      if (categories.length === 0) issues.push("category-unconfirmed");
      else if (!categories.includes("personen")) {
        issues.push("outside-people-category");
        categoryExcluded = true;
      }
    }
    if (policy.licenseReviewRequired) issues.push("license-review-required");
    return {
      candidate,
      value,
      source,
      sourceId,
      identity: identityFor(candidate, source, sourceId, index),
      nameKey: comparisonKey(value),
      aliases: unique(aliasValues(candidate).filter((alias) => comparisonKey(alias) !== comparisonKey(value))),
      evidence,
      policyResult,
      issues,
      categoryExcluded,
      index,
    };
  });
  const byIdentity = new Map();
  for (const row of rows) {
    if (!byIdentity.has(row.identity)) byIdentity.set(row.identity, []);
    byIdentity.get(row.identity).push(row);
  }
  const groups = [...byIdentity.values()].map((groupRows) => {
    const first = groupRows[0];
    const statuses = groupRows.map((row) => row.policyResult.status);
    const policyStatus = statuses.every((status) => status === "match") ? "match" : statuses.every((status) => status === "excluded") ? "excluded" : "review";
    const issues = unique(groupRows.flatMap((row) => row.issues));
    if (new Set(statuses).size > 1) issues.push("identity-policy-conflict");
    if (new Set(groupRows.map((row) => row.nameKey)).size > 1) issues.push("identity-display-variant");
    if (groupRows.some((row) => row.identity.startsWith("row:"))) issues.push("missing-stable-identity");
    const policyReasons = unique(groupRows.flatMap((row) => row.policyResult.reasons));
    return {
      identity: first.identity,
      rows: groupRows,
      display: first.value,
      nameKey: first.nameKey,
      displayVariants: unique(groupRows.map((row) => row.value)),
      aliases: unique(groupRows.flatMap((row) => row.aliases)),
      policyStatus,
      policyReasons,
      issues,
      categoryExcluded: groupRows.some((row) => row.categoryExcluded),
      identityStatus: "unique",
      existingMatches: [],
      provenance: groupRows.map((row) => ({ value: row.value, source: row.source, sourceId: row.sourceId, externalId: row.candidate.externalId || row.candidate.id || row.sourceId, pageUrl: row.candidate.pageUrl || "" })),
      evidence: first.policyResult.evidence,
      status: "review-required",
      reasons: [],
    };
  });
  const nameOwners = new Map();
  const addNameOwner = (key, groupIndex, kind) => {
    if (!key) return;
    if (!nameOwners.has(key)) nameOwners.set(key, []);
    nameOwners.get(key).push({ groupIndex, kind });
  };
  groups.forEach((group, groupIndex) => {
    for (const value of group.displayVariants) addNameOwner(comparisonKey(value), groupIndex, "canonical");
    for (const alias of group.aliases) addNameOwner(comparisonKey(alias), groupIndex, "alias");
  });
  for (const owners of nameOwners.values()) {
    const groupIndices = new Set(owners.map((owner) => owner.groupIndex));
    if (groupIndices.size < 2) continue;
    for (const owner of owners) {
      const group = groups[owner.groupIndex];
      group.identityStatus = "review";
      group.issues.push(owner.kind === "canonical" ? "ambiguous-name-identity" : "ambiguous-alias-identity");
    }
  }
  const existingByIdentity = new Map();
  const existingByName = new Map();
  for (const record of existing) {
    if (record.identity) {
      if (!existingByIdentity.has(record.identity)) existingByIdentity.set(record.identity, []);
      existingByIdentity.get(record.identity).push(record);
    }
    for (const value of [record.value, ...record.aliases]) {
      const key = comparisonKey(value);
      if (!existingByName.has(key)) existingByName.set(key, []);
      existingByName.get(key).push(record);
    }
  }
  for (const group of groups) {
    const identityMatches = existingByIdentity.get(group.identity) || [];
    if (identityMatches.length > 0) {
      group.identityStatus = "duplicate-existing";
      group.issues.push("existing-identity-duplicate");
      group.existingMatches.push(...identityMatches.map((record) => ({ value: record.value, externalId: record.externalId, match: "stable-identity" })));
      continue;
    }
    const names = [...group.displayVariants, ...group.aliases];
    const nameMatches = [...new Map(names.flatMap((value) => existingByName.get(comparisonKey(value)) || []).map((record) => [record.value + "\u0000" + record.externalId, record])).values()];
    if (nameMatches.length > 0) {
      group.identityStatus = "review";
      const conflicting = nameMatches.some((record) => record.identity && record.identity !== group.identity);
      group.issues.push(conflicting ? "existing-identity-conflict" : "existing-name-review");
      group.existingMatches.push(...nameMatches.map((record) => ({ value: record.value, externalId: record.externalId, match: conflicting ? "conflicting-identity" : "name-only" })));
    }
  }
  const possibleVariants = [];
  const variantPairs = new Set();
  const maxPossibleVariants = options.maxPossibleVariants === undefined ? 100 : options.maxPossibleVariants;
  if (!Number.isInteger(maxPossibleVariants) || maxPossibleVariants < 0 || maxPossibleVariants > 1000) throw new Error("maxPossibleVariants must be an integer between 0 and 1000");
  const allNames = [];
  groups.forEach((group, groupIndex) => {
    for (const value of [...group.displayVariants, ...group.aliases]) allNames.push({ value, key: comparisonKey(value), groupIndex, identity: group.identity });
  });
  for (const record of existing) {
    for (const value of [record.value, ...record.aliases]) allNames.push({ value, key: comparisonKey(value), groupIndex: -1, identity: record.identity || "existing" });
  }
  for (let leftIndex = 0; leftIndex < allNames.length && possibleVariants.length < maxPossibleVariants; leftIndex += 1) {
    const left = allNames[leftIndex];
    if (left.groupIndex < 0) continue;
    for (let rightIndex = 0; rightIndex < allNames.length && possibleVariants.length < maxPossibleVariants; rightIndex += 1) {
      const right = allNames[rightIndex];
      if (left.groupIndex === right.groupIndex || !possibleVariant(left.key, right.key)) continue;
      const pairKey = [left.identity + ":" + left.key, right.identity + ":" + right.key].sort().join("\u0000");
      if (variantPairs.has(pairKey)) continue;
      variantPairs.add(pairKey);
      possibleVariants.push({ left: { identity: left.identity, value: left.value }, right: { identity: right.identity, value: right.value }, relation: "token-subset", reviewRequired: true });
      groups[left.groupIndex].identityStatus = "review";
      groups[left.groupIndex].issues.push("possible-name-variant");
      if (right.groupIndex >= 0) {
        groups[right.groupIndex].identityStatus = "review";
        groups[right.groupIndex].issues.push("possible-name-variant");
      }
    }
  }
  for (const group of groups) {
    group.issues = unique(group.issues);
    group.reasons = unique([...group.policyReasons, ...group.issues]);
    if (group.categoryExcluded) group.status = "excluded";
    else if (group.identityStatus === "duplicate-existing") group.status = "duplicate-existing";
    else if (group.identityStatus === "review" || group.issues.length > 0 || group.policyStatus === "review") group.status = "review-required";
    else if (group.policyStatus === "excluded") group.status = "excluded";
    else group.status = "eligible-for-review";
  }
  const summaries = groups.map(groupSummary);
  const duplicateGroups = groups.filter((group) => group.provenance.length > 1).map((group) => ({
    identity: group.identity,
    display: group.display,
    rowCount: group.provenance.length,
    duplicateRows: group.provenance.length - 1,
    crossSource: new Set(group.provenance.map((row) => row.source)).size > 1,
    provenance: group.provenance,
  }));
  const reviewQueue = summaries.filter((group) => ["review-required", "eligible-for-review"].includes(group.status)).map((group) => ({ ...group, status: "pending" }));
  const duplicates = summaries.filter((group) => group.status === "duplicate-existing");
  const excluded = summaries.filter((group) => group.status === "excluded");
  const eligibleForReview = summaries.filter((group) => group.status === "eligible-for-review");
  return {
    mode: "dry-run",
    status: "review-required",
    applyApproved: false,
    gameBankWrites: "none",
    humanApprovalRequired: true,
    policy,
    summary: {
      candidates: rows.length,
      identityGroups: groups.length,
      policyMatches: groups.filter((group) => group.policyStatus === "match").length,
      eligibleForReview: eligibleForReview.length,
      reviewRequired: reviewQueue.length,
      excluded: excluded.length,
      duplicates: duplicates.length,
      duplicateRows: duplicateGroups.reduce((total, group) => total + group.duplicateRows, 0),
      crossSourceDuplicates: duplicateGroups.filter((group) => group.crossSource).length,
      ambiguousIdentities: groups.filter((group) => group.issues.some((issue) => issue.startsWith("ambiguous-"))).length,
      possibleVariants: possibleVariants.length,
      appliedEntries: 0,
    },
    groups: summaries,
    eligibleForReview,
    reviewQueue,
    duplicateGroups,
    duplicates,
    excluded,
    possibleVariants,
    approvedEntries: [],
    appliedEntries: [],
  };
}

module.exports = {
  DEFAULT_POLICY,
  POLICY_MODES,
  countryFrom,
  evidenceFrom,
  evaluatePolicy,
  identityFor,
  possibleVariant,
  planPeopleEntries,
  resolvePlace,
};
