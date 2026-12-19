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

const ENDPOINT = "https://api.wortschatz-leipzig.de/ws";
const TERMS_URL = "https://wortschatz-leipzig.de/en/usage";
const LICENSE = "License review required; reconcile API metadata with Wortschatz usage terms";

function queriesFrom(options) {
  const queries = options.queries || [options.query];
  if (!Array.isArray(queries) || queries.length === 0 || queries.some((query) => typeof query !== "string" || !query.trim())) {
    throw new AdapterError("query or a non-empty queries array is required", { code: "invalid-options" });
  }
  const normalized = queries.map((query) => query.trim());
  if (new Set(normalized).size !== normalized.length) {
    throw new AdapterError("Leipzig queries must be unique", { code: "invalid-options" });
  }
  return normalized;
}

function validateCorpus(payload, corpus) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AdapterError("Invalid Leipzig corpus metadata", { code: "invalid-response" });
  }
  const tokens = Number(payload.numberOfTokens);
  const sentences = Number(payload.numberOfSentences);
  if (!Number.isSafeInteger(tokens) || tokens <= 0 || !Number.isSafeInteger(sentences) || sentences < 0) {
    throw new AdapterError("Invalid Leipzig corpus totals for " + corpus, { code: "invalid-response" });
  }
  return {
    corpusName: corpus,
    description: typeof payload.description === "string" ? payload.description : "",
    numberOfSentences: sentences,
    numberOfTypes: Number.isSafeInteger(Number(payload.numberOfTypes)) ? Number(payload.numberOfTypes) : null,
    numberOfTokens: tokens,
    thanksTo: typeof payload.thanksTo === "string" ? payload.thanksTo : "",
  };
}

function validateWord(payload, query) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new AdapterError("Invalid Leipzig word response for " + query, { code: "invalid-response" });
  }
  const id = Number(payload.id);
  const frequency = Number(payload.freq);
  const wordRank = Number(payload.wordRank);
  const frequencyClass = Number(payload.frequencyClass);
  if (!Number.isSafeInteger(id) || !Number.isSafeInteger(frequency) || frequency < 0 || !Number.isSafeInteger(wordRank) || wordRank < 1 || !Number.isInteger(frequencyClass) || frequencyClass < 0 || typeof payload.word !== "string" || !payload.word) {
    throw new AdapterError("Invalid Leipzig word values for " + query, { code: "invalid-response" });
  }
  if (payload.word !== query) {
    throw new AdapterError("Leipzig returned a different word form for " + query + "; case-sensitive lookup was not preserved", { code: "response-mismatch" });
  }
  return { id, frequency, wordRank, frequencyClass, word: payload.word };
}

async function fetchLeipzigSnapshot(options = {}) {
  if (options.termsAcknowledged !== true) {
    throw new AdapterError("Review and acknowledge the Wortschatz Leipzig terms with termsAcknowledged: true before fetching", { code: "terms-required" });
  }
  const queries = queriesFrom(options);
  const corpus = requiredString(options.corpus, "corpus");
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(corpus)) {
    throw new AdapterError("corpus must be a valid Leipzig corpus name", { code: "invalid-options" });
  }
  const categories = options.categories || [];
  const maxQueries = resolveLimit(options, "maxQueries", 10, 100);
  const requestIntervalMs = options.requestIntervalMs === undefined ? 1100 : options.requestIntervalMs;
  if (!Number.isInteger(requestIntervalMs) || requestIntervalMs < 1000 || requestIntervalMs > 60000) {
    throw new AdapterError("requestIntervalMs must be an integer between 1000 and 60000", { code: "invalid-options" });
  }
  const fingerprint = JSON.stringify({ source: "leipzig", queries, corpus, categories });
  const state = loadCheckpoint(options.checkpointFile, {
    fingerprint,
    nextQuery: 0,
    phase: "corpora",
    corpusInfo: null,
    entries: [],
    unmatchedQueries: [],
    lastRequestAt: 0,
    finished: false,
  });
  if (!Array.isArray(state.entries) || !Array.isArray(state.unmatchedQueries) || !Number.isInteger(state.nextQuery) || state.nextQuery < 0 || state.nextQuery > queries.length || !["corpora", "word", "done"].includes(state.phase)) {
    throw new AdapterError("Invalid Leipzig checkpoint state", { code: "invalid-checkpoint" });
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
    if (state.phase === "corpora") {
      const payload = await request(buildUrl(ENDPOINT + "/corpora"));
      if (!Array.isArray(payload)) throw new AdapterError("Invalid Leipzig corpora response", { code: "invalid-response" });
      const selected = payload.find((item) => item && item.corpusName === corpus);
      if (!selected) throw new AdapterError("Unknown Leipzig corpus " + corpus, { code: "unknown-corpus" });
      state.corpusInfo = validateCorpus(selected, corpus);
      state.phase = "word";
      saveCheckpoint(options.checkpointFile, state);
    }

    const queryIndex = state.nextQuery;
    const query = queries[queryIndex];
    if (state.phase === "word") {
      if (!state.corpusInfo) throw new AdapterError("Leipzig checkpoint is missing corpus metadata", { code: "invalid-checkpoint" });
      const url = ENDPOINT + "/words/" + encodeURIComponent(corpus) + "/word/" + encodeURIComponent(query);
      let payload = null;
      try {
        payload = await request(url);
      } catch (error) {
        if (error.status !== 404) throw error;
        if (!state.unmatchedQueries.includes(query)) state.unmatchedQueries.push(query);
      }
      if (payload !== null) {
        const word = validateWord(payload, query);
        const sourceId = corpus + ":" + word.id;
        state.entries.push({
          value: word.word,
          id: sourceId,
          sourceId,
          externalId: "leipzig:" + sourceId,
          pageUrl: url,
          aliases: [],
          categories: [...categories],
          metadata: {
            query,
            queryIndex,
            corpus,
            wordId: word.id,
            entryType: "corpus-word-form",
            frequency: word.frequency,
            wordRank: word.wordRank,
            frequencyClass: word.frequencyClass,
            frequencyPerMillion: word.frequency / state.corpusInfo.numberOfTokens * 1000000,
            frequencyScope: "case-sensitive-word-form-not-lemma",
            corpusTokens: state.corpusInfo.numberOfTokens,
            corpusSentences: state.corpusInfo.numberOfSentences,
          },
        });
      }
      state.phase = "done";
      saveCheckpoint(options.checkpointFile, state);
    }

    if (state.phase === "done") {
      state.nextQuery += 1;
      state.phase = "word";
      completedThisRun += 1;
      saveCheckpoint(options.checkpointFile, state);
    }
  }

  state.finished = state.nextQuery >= queries.length;
  saveCheckpoint(options.checkpointFile, state);
  return createSnapshot({
    source: "leipzig",
    license: LICENSE,
    termsUrl: TERMS_URL,
    complete: state.finished,
    continuation: state.finished ? null : { nextQuery: state.nextQuery, phase: state.phase },
    metadata: {
      queries,
      corpus: state.corpusInfo,
      returned: state.entries.length,
      completedQueries: state.nextQuery,
      unmatchedQueries: state.unmatchedQueries,
      caseSensitive: true,
      frequencyScope: "Case-sensitive corpus word forms, not lemmata; frequencies from different corpora must not be mixed",
      apiDeclaredLicense: "CC BY 4.0",
      licenseReviewRequired: true,
      attributionRequired: true,
      attribution: "Leipzig Corpora Collection / Wortschatz Leipzig",
    },
    entries: state.entries,
  });
}

module.exports = { fetchLeipzigSnapshot, LEIPZIG_ENDPOINT: ENDPOINT };
