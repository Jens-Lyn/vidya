const {
  AdapterError,
  buildUrl,
  createFetcher,
  createSnapshot,
  loadCheckpoint,
  resolveLimit,
  saveCheckpoint,
} = require("./source-utils");

const ENDPOINT = "https://www.dwds.de/api";
const TERMS_URL = "https://www.dwds.de/d/nutzungsbedingungen";
const LICENSE = "Restrictive DWDS terms; permission, reuse, and attribution review required";
const FREQUENCY_SCALE = "DWDS rounded log10(hits / totalTokens * 1000000) + 2, clamped to 0..6";

function queriesFrom(options) {
  const queries = options.queries || [options.query];
  if (!Array.isArray(queries) || queries.length === 0 || queries.some((query) => typeof query !== "string" || !query.trim())) {
    throw new AdapterError("query or a non-empty queries array is required", { code: "invalid-options" });
  }
  const normalized = queries.map((query) => query.trim());
  if (normalized.some((query) => query.includes("|"))) {
    throw new AdapterError("DWDS queries must be single lemmata; pipe-separated frequency queries are ambiguous", { code: "invalid-options" });
  }
  if (new Set(normalized).size !== normalized.length) {
    throw new AdapterError("DWDS queries must be unique", { code: "invalid-options" });
  }
  return normalized;
}

function validateFrequency(payload, query) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AdapterError("Invalid DWDS frequency response for " + query, { code: "invalid-response" });
  }
  const hits = Number(payload.hits);
  const total = Number(payload.total);
  const frequencyClass = Number(payload.frequency);
  if (!Number.isSafeInteger(hits) || hits < 0 || !Number.isSafeInteger(total) || total <= 0 || !Number.isInteger(frequencyClass) || frequencyClass < 0 || frequencyClass > 6 || typeof payload.lemma !== "string" || !payload.lemma.trim()) {
    throw new AdapterError("Invalid DWDS frequency values for " + query, { code: "invalid-response" });
  }
  return { hits, total, frequencyClass, lemma: payload.lemma.trim() };
}

function dictionaryPageUrl(value, query) {
  let url;
  try {
    url = new URL(value, "https://www.dwds.de");
  } catch {
    throw new AdapterError("Invalid DWDS dictionary URL for " + query, { code: "invalid-response" });
  }
  if (url.protocol !== "https:" || url.hostname !== "www.dwds.de") {
    throw new AdapterError("Unexpected DWDS dictionary URL for " + query, { code: "invalid-response" });
  }
  return url.toString();
}

async function fetchDwdsSnapshot(options = {}) {
  if (options.termsAcknowledged !== true) {
    throw new AdapterError("Review and acknowledge the restrictive DWDS terms with termsAcknowledged: true before fetching", { code: "terms-required" });
  }
  const queries = queriesFrom(options);
  const categories = options.categories || [];
  const includeDictionary = options.includeDictionary !== false;
  const includeFrequency = options.includeFrequency !== false;
  if (!includeDictionary && !includeFrequency) throw new AdapterError("At least one of includeDictionary or includeFrequency must be enabled", { code: "invalid-options" });
  const limit = resolveLimit(options, "limit", 50, 250);
  const maxQueries = resolveLimit(options, "maxQueries", 10, 100);
  const requestIntervalMs = options.requestIntervalMs === undefined ? 1100 : options.requestIntervalMs;
  if (!Number.isInteger(requestIntervalMs) || requestIntervalMs < 1000 || requestIntervalMs > 60000) {
    throw new AdapterError("requestIntervalMs must be an integer between 1000 and 60000", { code: "invalid-options" });
  }
  const initialPhase = includeDictionary ? "dictionary" : "frequency";
  const fingerprint = JSON.stringify({ source: "dwds", queries, categories, includeDictionary, includeFrequency });
  const state = loadCheckpoint(options.checkpointFile, {
    fingerprint,
    nextQuery: 0,
    phase: initialPhase,
    entries: [],
    dictionaryMisses: [],
    frequencyUnavailable: [],
    unmatchedQueries: [],
    lastRequestAt: 0,
    finished: false,
  });
  if (!Array.isArray(state.entries) || !Array.isArray(state.dictionaryMisses) || !Array.isArray(state.frequencyUnavailable) || !Array.isArray(state.unmatchedQueries) || !Number.isInteger(state.nextQuery) || state.nextQuery < 0 || state.nextQuery > queries.length || !["dictionary", "frequency", "done"].includes(state.phase)) {
    throw new AdapterError("Invalid DWDS checkpoint state", { code: "invalid-checkpoint" });
  }
  const fetchJson = createFetcher(options);
  const now = options.now || Date.now;
  const delay = options.delay || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  let completedThisRun = 0;

  async function request(url) {
    if (state.lastRequestAt) {
      const wait = Math.max(0, requestIntervalMs - (now() - state.lastRequestAt));
      if (wait > 0) await delay(wait);
    }
    state.lastRequestAt = now();
    saveCheckpoint(options.checkpointFile, state);
    return fetchJson(url);
  }

  while (state.nextQuery < queries.length && completedThisRun < maxQueries && !state.finished) {
    const queryIndex = state.nextQuery;
    const query = queries[queryIndex];

    if (state.phase === "dictionary") {
      const payload = await request(buildUrl(ENDPOINT + "/wb/snippet", { q: query }));
      if (!Array.isArray(payload)) throw new AdapterError("Invalid DWDS dictionary response for " + query, { code: "invalid-response" });
      if (payload.length > limit) throw new AdapterError("DWDS returned " + payload.length + " dictionary rows for " + query + ", exceeding limit " + limit, { code: "result-limit" });
      if (payload.length === 0) state.dictionaryMisses.push(query);
      const seen = new Set();
      for (const row of payload) {
        if (!row || typeof row.lemma !== "string" || !row.lemma.trim() || typeof row.url !== "string" || !row.url.trim()) {
          throw new AdapterError("Invalid DWDS dictionary row for " + query, { code: "invalid-response" });
        }
        const pageUrl = dictionaryPageUrl(row.url, query);
        const sourceId = queryIndex + ":" + pageUrl;
        if (seen.has(sourceId)) continue;
        seen.add(sourceId);
        state.entries.push({
          value: row.lemma.trim(),
          id: sourceId,
          sourceId,
          externalId: "dwds:" + sourceId,
          pageUrl,
          aliases: [],
          categories: [...categories],
          metadata: {
            query,
            queryIndex,
            input: typeof row.input === "string" ? row.input : query,
            partOfSpeech: typeof row.wortart === "string" ? row.wortart : null,
            entryType: "dictionary-entry",
            frequencyAvailable: false,
            frequencyScope: "lemma-not-sense",
          },
        });
      }
      state.phase = includeFrequency ? "frequency" : "done";
      saveCheckpoint(options.checkpointFile, state);
    }

    if (state.phase === "frequency") {
      let payload = null;
      try {
        payload = await request(buildUrl(ENDPOINT + "/frequency", { q: query }));
      } catch (error) {
        if (error.status !== 404) throw error;
        state.frequencyUnavailable.push(query);
      }
      const matching = state.entries.filter((entry) => entry.metadata && entry.metadata.queryIndex === queryIndex);
      if (payload !== null) {
        const frequency = validateFrequency(payload, query);
        for (const entry of matching) {
          entry.metadata.frequencyAvailable = true;
          entry.metadata.frequencyClass = frequency.frequencyClass;
          entry.metadata.frequencyHits = frequency.hits;
          entry.metadata.frequencyTotalTokens = frequency.total;
          entry.metadata.frequencyPerMillion = frequency.hits / frequency.total * 1000000;
          entry.metadata.frequencyLemma = frequency.lemma;
          entry.metadata.frequencyScale = FREQUENCY_SCALE;
        }
        if (matching.length === 0 && frequency.hits > 0) {
          const pageUrl = dictionaryPageUrl("https://www.dwds.de/wb/" + encodeURIComponent(frequency.lemma), query);
          const sourceId = queryIndex + ":frequency:" + frequency.lemma;
          state.entries.push({
            value: frequency.lemma,
            id: sourceId,
            sourceId,
            externalId: "dwds:" + sourceId,
            pageUrl,
            aliases: [],
            categories: [...categories],
            metadata: {
              query,
              queryIndex,
              input: query,
              partOfSpeech: null,
              entryType: "frequency-only",
              reviewRequired: true,
              frequencyAvailable: true,
              frequencyClass: frequency.frequencyClass,
              frequencyHits: frequency.hits,
              frequencyTotalTokens: frequency.total,
              frequencyPerMillion: frequency.hits / frequency.total * 1000000,
              frequencyLemma: frequency.lemma,
              frequencyScale: FREQUENCY_SCALE,
              frequencyScope: "lemma-not-sense",
            },
          });
        }
      }
      state.phase = "done";
      saveCheckpoint(options.checkpointFile, state);
    }

    if (state.phase === "done") {
      const found = state.entries.some((entry) => entry.metadata && entry.metadata.queryIndex === queryIndex);
      if (!found && !state.unmatchedQueries.includes(query)) state.unmatchedQueries.push(query);
      state.nextQuery += 1;
      state.phase = initialPhase;
      completedThisRun += 1;
      saveCheckpoint(options.checkpointFile, state);
    }
  }

  state.finished = state.nextQuery >= queries.length;
  saveCheckpoint(options.checkpointFile, state);
  return createSnapshot({
    source: "dwds",
    license: LICENSE,
    termsUrl: TERMS_URL,
    complete: state.finished,
    continuation: state.finished ? null : { nextQuery: state.nextQuery, phase: state.phase },
    metadata: {
      queries,
      returned: state.entries.length,
      completedQueries: state.nextQuery,
      dictionaryMisses: state.dictionaryMisses,
      frequencyUnavailable: state.frequencyUnavailable,
      unmatchedQueries: state.unmatchedQueries,
      frequencyScale: FREQUENCY_SCALE,
      frequencyScope: "Lemma-level and not sense-specific; unavailable for some multiword expressions, affixes, and lemmatization-problematic entries",
      licenseReviewRequired: true,
      attributionRequired: true,
      attribution: "Digitales Wörterbuch der deutschen Sprache (DWDS)",
    },
    entries: state.entries,
  });
}

module.exports = { fetchDwdsSnapshot, DWDS_ENDPOINT: ENDPOINT, DWDS_FREQUENCY_SCALE: FREQUENCY_SCALE };
