const { normalize } = require("../entry-pipeline");
const {
  AdapterError,
  buildUrl,
  createFetcher,
  createSnapshot,
  loadCheckpoint,
  resolveLimit,
  saveCheckpoint,
} = require("./source-utils");

const ENDPOINT = "https://www.openthesaurus.de/synonyme/search";
const TERMS_URL = "https://www.openthesaurus.de/about/api";

function queriesFrom(options) {
  const queries = options.queries || [options.query];
  if (!Array.isArray(queries) || queries.length === 0 || queries.some((query) => typeof query !== "string" || !query.trim())) {
    throw new AdapterError("query or a non-empty queries array is required", { code: "invalid-options" });
  }
  return queries.map((query) => query.trim());
}

function matchingTerm(terms, query, baseforms) {
  const queryKey = normalize(query);
  const basekeys = new Set((baseforms || []).map(normalize));
  return terms.find((term) => normalize(term.term) === queryKey) || terms.find((term) => basekeys.has(normalize(term.term))) || null;
}

async function fetchOpenThesaurusSnapshot(options = {}) {
  const queries = queriesFrom(options);
  const limit = resolveLimit(options, "limit", 50, 250);
  const maxQueries = resolveLimit(options, "maxQueries", 10, 100);
  const requestIntervalMs = options.requestIntervalMs === undefined ? 1100 : options.requestIntervalMs;
  if (!Number.isInteger(requestIntervalMs) || requestIntervalMs < 1000 || requestIntervalMs > 60000) {
    throw new AdapterError("requestIntervalMs must be an integer between 1000 and 60000", { code: "invalid-options" });
  }
  const categories = options.categories || [];
  const baseform = options.baseform === true;
  const similar = options.similar === true;
  const fingerprint = JSON.stringify({ source: "openthesaurus", queries, limit, categories, baseform, similar, requestIntervalMs });
  const state = loadCheckpoint(options.checkpointFile, {
    fingerprint,
    nextQuery: 0,
    entries: [],
    unmatchedQueries: [],
    similarTerms: [],
    baseforms: [],
    license: "CC BY-SA 4.0 or LGPL 2.1 (see source terms)",
    lastRequestAt: 0,
    finished: false,
  });
  if (!Array.isArray(state.entries) || !Array.isArray(state.unmatchedQueries)) throw new AdapterError("Invalid OpenThesaurus checkpoint state", { code: "invalid-checkpoint" });
  const fetchJson = createFetcher(options);
  const now = options.now || Date.now;
  const delay = options.delay || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  let requestsThisRun = 0;

  while (state.nextQuery < queries.length && requestsThisRun < maxQueries && !state.finished) {
    const query = queries[state.nextQuery];
    if (state.lastRequestAt) {
      const wait = Math.max(0, requestIntervalMs - (now() - state.lastRequestAt));
      if (wait > 0) await delay(wait);
    }
    const url = buildUrl(ENDPOINT, {
      q: query,
      format: "application/json",
      baseform: baseform ? "true" : undefined,
      similar: similar ? "true" : undefined,
    });
    state.lastRequestAt = now();
    saveCheckpoint(options.checkpointFile, state);
    const payload = await fetchJson(url);
    if (payload.error) throw new AdapterError(payload.error.message || "OpenThesaurus API error", { code: "api-error" });
    if (payload.license) state.license = payload.license;
    const synsets = Array.isArray(payload.synsets) ? payload.synsets : [];
    if (synsets.length > limit) {
      throw new AdapterError("OpenThesaurus returned " + synsets.length + " synsets, exceeding limit " + limit + "; increase the limit or use the database download", { code: "result-limit" });
    }
    const baseforms = Array.isArray(payload.baseforms) ? payload.baseforms : [];
    let matched = false;
    for (const synset of synsets) {
      const terms = Array.isArray(synset.terms) ? synset.terms : [];
      const canonicalTerm = matchingTerm(terms, query, baseforms);
      if (!canonicalTerm) continue;
      matched = true;
      const canonical = canonicalTerm.term;
      const canonicalKey = normalize(canonical);
      for (const term of terms) {
        if (!term || typeof term.term !== "string" || !term.term.trim()) continue;
        const value = term.term.trim();
        if (normalize(value) === canonicalKey) continue;
        const synsetId = String(synset.id);
        const sourceId = synsetId + ":" + normalize(value);
        state.entries.push({
          value,
          id: sourceId,
          sourceId,
          externalId: "openthesaurus:term:" + sourceId,
          pageUrl: buildUrl("https://www.openthesaurus.de/synonyme/search", { q: query }),
          aliases: [],
          categories: [...categories],
          metadata: {
            synsetId,
            query,
            proposedCanonical: canonical,
            relationship: "synonym",
            nameType: "synonym-review",
            reviewRequired: true,
            level: term.level || "",
            sourceCategories: synset.categories || [],
          },
        });
      }
    }
    if (!matched) state.unmatchedQueries.push(query);
    if (similar && Array.isArray(payload.similarTerms)) {
      state.similarTerms.push(...payload.similarTerms.map((term) => ({ ...term, query })));
    }
    state.baseforms.push(...baseforms.map((value) => ({ query, value })));
    state.nextQuery += 1;
    state.finished = state.nextQuery >= queries.length;
    state.lastRequestAt = now();
    requestsThisRun += 1;
    saveCheckpoint(options.checkpointFile, state);
  }

  return createSnapshot({
    source: "openthesaurus",
    license: state.license,
    termsUrl: TERMS_URL,
    complete: state.finished,
    continuation: state.finished ? null : { nextQuery: state.nextQuery },
    metadata: {
      queries,
      returned: state.entries.length,
      completedQueries: state.nextQuery,
      unmatchedQueries: state.unmatchedQueries,
      similarTerms: state.similarTerms,
      baseforms: state.baseforms,
      reviewRequired: true,
      attributionRequired: true,
      attributionUrl: "https://www.openthesaurus.de/",
    },
    entries: state.entries,
  });
}

module.exports = { fetchOpenThesaurusSnapshot, OPENTHESAURUS_ENDPOINT: ENDPOINT };
