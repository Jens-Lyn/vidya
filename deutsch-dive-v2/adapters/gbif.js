const { normalize } = require("../entry-pipeline");
const {
  AdapterError,
  buildUrl,
  createFetcher,
  createSnapshot,
  loadCheckpoint,
  requiredString,
  resolveLimit,
  saveCheckpoint,
} = require("./source-utils");

const ENDPOINT = "https://api.gbif.org/v1/species";
const TERMS_URL = "https://www.gbif.org/terms";

function languageCode(value) {
  const languages = { de: "deu", en: "eng", ger: "deu", eng: "eng", deu: "deu" };
  return languages[value] || value;
}

function taxonIdentity(taxon, useNubKey) {
  return String(useNubKey && taxon.nubKey ? taxon.nubKey : taxon.key);
}

async function fetchVernacularNames(fetchJson, taxonKey, language, limit, maxPages) {
  const names = [];
  let offset = 0;
  let finished = false;
  let pages = 0;
  while (!finished && names.length < limit) {
    if (pages >= maxPages) throw new AdapterError("GBIF vernacular-name page limit reached for taxon " + taxonKey, { code: "page-limit" });
    const pageLimit = Math.min(100, limit - names.length);
    const url = buildUrl(ENDPOINT + "/" + encodeURIComponent(taxonKey) + "/vernacularNames", { limit: pageLimit, offset });
    const payload = await fetchJson(url);
    if (payload.error) throw new AdapterError(payload.error.message || "GBIF vernacular-name API error", { code: "api-error" });
    const rows = Array.isArray(payload.results) ? payload.results : [];
    if (rows.length === 0 && !payload.endOfRecords) throw new AdapterError("GBIF vernacular-name pagination did not advance", { code: "pagination-stalled" });
    names.push(...rows);
    offset += rows.length;
    finished = Boolean(payload.endOfRecords) || rows.length === 0;
    pages += 1;
  }
  const unique = new Map();
  for (const name of names) {
    if (!name || typeof name.vernacularName !== "string" || languageCode(name.language) !== language) continue;
    const value = name.vernacularName.trim();
    const key = normalize(value);
    if (!key || unique.has(key)) continue;
    unique.set(key, { value, preferred: Boolean(name.preferred), language: name.language });
  }
  return [...unique.values()].sort((a, b) => Number(b.preferred) - Number(a.preferred));
}

function taxonEntry(taxon, entityKey, value, options, nameType, aliasOf, reviewRequired = false) {
  const language = languageCode(options.language || "deu");
  const sourceId = entityKey + ":" + language + ":" + nameType + ":" + normalize(value);
  return {
    value,
    id: sourceId,
    sourceId,
    externalId: "gbif:" + entityKey,
    pageUrl: "https://www.gbif.org/species/" + encodeURIComponent(entityKey),
    aliasOf,
    aliases: [],
    categories: [...(options.categories || ["tiere"])],
    metadata: {
      taxonKey: entityKey,
      scientificName: taxon.scientificName || "",
      canonicalName: taxon.canonicalName || "",
      rank: taxon.rank || "",
      taxonomicStatus: taxon.taxonomicStatus || "",
      nameType,
      language,
      reviewRequired,
    },
  };
}

async function fetchGbifSnapshot(options = {}) {
  const query = requiredString(options.query || options.search, "query");
  const language = languageCode(options.language || "deu");
  const limit = resolveLimit(options, "limit", 10, 100);
  const vernacularLimit = resolveLimit(options, "vernacularLimit", 200, 1000);
  const maxPages = resolveLimit(options, "maxPages", 100, 10000);
  const maxVernacularPages = resolveLimit(options, "maxVernacularPages", 20, 1000);
  const ranks = options.ranks || ["SPECIES", "SUBSPECIES"];
  if (!Array.isArray(ranks) || ranks.length === 0 || ranks.some((rank) => typeof rank !== "string" || !rank)) {
    throw new AdapterError("ranks must be a non-empty array of strings", { code: "invalid-options" });
  }
  const acceptedOnly = options.acceptedOnly !== false;
  const animalOnly = options.animalOnly !== false;
  const includeScientificName = options.includeScientificName === true;
  const useNubKey = options.useNubKey !== false;
  const categories = options.categories || ["tiere"];
  const normalizedOptions = { ...options, language, categories };
  const fingerprint = JSON.stringify({ source: "gbif", query, language, vernacularLimit, ranks, acceptedOnly, animalOnly, includeScientificName, useNubKey, categories });
  const state = loadCheckpoint(options.checkpointFile, {
    fingerprint,
    offset: options.offset || 0,
    queue: [],
    entries: [],
    processed: 0,
    processedTaxonIds: [],
    taxaWithNames: 0,
    unmatchedTaxa: 0,
    reviewTaxa: 0,
    pages: 0,
    finished: false,
  });
  if (!Array.isArray(state.queue) || !Array.isArray(state.entries) || !Array.isArray(state.processedTaxonIds)) {
    throw new AdapterError("Invalid GBIF checkpoint state", { code: "invalid-checkpoint" });
  }
  const fetchJson = createFetcher(options);

  while (state.processed < limit && (!state.finished || state.queue.length > 0)) {
    if (state.queue.length === 0) {
      if (state.pages >= maxPages) throw new AdapterError("GBIF species page limit reached; resume with the saved offset", { code: "page-limit" });
      const pageLimit = Math.min(100, limit - state.processed);
      const url = buildUrl(ENDPOINT + "/search", { q: query, limit: pageLimit, offset: state.offset });
      const payload = await fetchJson(url);
      if (payload.error) throw new AdapterError(payload.error.message || "GBIF species API error", { code: "api-error" });
      const rows = Array.isArray(payload.results) ? payload.results : [];
      if (rows.length === 0 && !payload.endOfRecords) throw new AdapterError("GBIF species pagination did not advance", { code: "pagination-stalled" });
      const queuedIds = new Set([...state.processedTaxonIds, ...state.queue.map((taxon) => taxonIdentity(taxon, useNubKey))]);
      for (const taxon of rows) {
        if (!taxon.key) continue;
        if (animalOnly && taxon.kingdom !== "Animalia") continue;
        if (acceptedOnly && taxon.taxonomicStatus && taxon.taxonomicStatus !== "ACCEPTED") continue;
        if (!ranks.includes(taxon.rank)) continue;
        const identity = taxonIdentity(taxon, useNubKey);
        if (queuedIds.has(identity)) continue;
        state.queue.push(taxon);
        queuedIds.add(identity);
      }
      state.offset += rows.length;
      state.finished = Boolean(payload.endOfRecords) || rows.length === 0;
      state.pages += 1;
      saveCheckpoint(options.checkpointFile, state);
      continue;
    }

    const taxon = state.queue[0];
    const entityKey = taxonIdentity(taxon, useNubKey);
    const names = await fetchVernacularNames(fetchJson, entityKey, language, vernacularLimit, maxVernacularPages);
    const newEntries = [];
    const preferred = names.filter((name) => name.preferred);
    const canonicalName = preferred.length === 1 ? preferred[0].value : (names.length === 1 ? names[0].value : null);
    const reviewRequired = names.length > 1 && !canonicalName;
    if (canonicalName) {
      newEntries.push(taxonEntry(taxon, entityKey, canonicalName, normalizedOptions, "vernacular", undefined));
      for (const name of names) {
        if (name.value !== canonicalName) newEntries.push(taxonEntry(taxon, entityKey, name.value, normalizedOptions, "vernacular-alias", canonicalName));
      }
    } else {
      for (const name of names) newEntries.push(taxonEntry(taxon, entityKey, name.value, normalizedOptions, "vernacular-review", undefined, true));
    }
    if (names.length > 0) state.taxaWithNames += 1;
    else state.unmatchedTaxa += 1;
    if (reviewRequired) state.reviewTaxa = (state.reviewTaxa || 0) + 1;
    if (includeScientificName) {
      const scientific = taxon.canonicalName || taxon.scientificName;
      if (scientific) {
        newEntries.push(taxonEntry(
          taxon,
          entityKey,
          scientific,
          normalizedOptions,
          reviewRequired ? "scientific-review" : "scientific",
          canonicalName || undefined,
          reviewRequired
        ));
      }
    }
    state.entries.push(...newEntries);
    state.queue.shift();
    state.processed += 1;
    state.processedTaxonIds.push(entityKey);
    saveCheckpoint(options.checkpointFile, state);
  }

  const complete = state.finished && state.queue.length === 0;
  return createSnapshot({
    source: "gbif",
    license: "Dataset-specific; see GBIF terms",
    termsUrl: TERMS_URL,
    complete,
    continuation: complete ? null : { offset: state.offset, queuedTaxa: state.queue.length },
    metadata: {
      query,
      language,
      taxaExamined: state.processed,
      taxaWithNames: state.taxaWithNames,
      unmatchedTaxa: state.unmatchedTaxa,
      reviewTaxa: state.reviewTaxa || 0,
      pages: state.pages,
      returned: state.entries.length,
    },
    entries: state.entries,
  });
}

module.exports = { fetchGbifSnapshot, fetchVernacularNames, GBIF_ENDPOINT: ENDPOINT };
