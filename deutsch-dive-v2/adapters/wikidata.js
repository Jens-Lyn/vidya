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

const ENDPOINT = "https://www.wikidata.org/w/api.php";
const TERMS_URL = "https://www.wikidata.org/wiki/Wikidata:Data_access";

async function fetchWikidataSnapshot(options = {}) {
  const query = requiredString(options.query || options.search, "query");
  const language = options.language || "de";
  const limit = resolveLimit(options, "limit", 50, 250);
  const maxPages = resolveLimit(options, "maxPages", 100, 10000);
  const categories = options.categories || [];
  const fingerprint = JSON.stringify({ source: "wikidata", query, language, categories });
  const state = loadCheckpoint(options.checkpointFile, {
    fingerprint,
    continuation: options.continue === undefined ? 0 : options.continue,
    entries: [],
    pages: 0,
    finished: false,
  });
  const fetchJson = createFetcher(options);
  const seen = new Set(state.entries.map((entry) => entry.externalId));

  while (!state.finished && state.entries.length < limit) {
    if (state.pages >= maxPages) throw new AdapterError("Wikidata page limit reached; resume with the saved continuation", { code: "page-limit" });
    const pageLimit = Math.min(50, limit - state.entries.length);
    const url = buildUrl(ENDPOINT, {
      action: "wbsearchentities",
      search: query,
      language,
      uselang: language,
      format: "json",
      type: "item",
      limit: pageLimit,
      continue: state.continuation,
    });
    const payload = await fetchJson(url);
    if (payload.error) throw new AdapterError(payload.error.info || "Wikidata API error", { code: "api-error" });
    const rows = Array.isArray(payload.search) ? payload.search : [];
    for (const item of rows) {
      if (!item.id || seen.has(item.id)) continue;
      const value = item.label || (item.match && item.match.text) || item.title;
      if (!value) continue;
      const aliases = (item.aliases || []).filter((alias) => typeof alias === "string" && alias.trim() && alias.trim() !== value);
      state.entries.push({
        value,
        id: item.id,
        sourceId: item.id,
        externalId: item.id,
        pageUrl: item.url ? new URL(item.url, "https://www.wikidata.org").toString() : "https://www.wikidata.org/wiki/" + encodeURIComponent(item.id),
        description: item.description || "",
        aliases,
        categories: [...categories],
        metadata: {
          title: item.title || item.id,
          match: item.match || null,
          labelMissing: !item.label,
        },
      });
      seen.add(item.id);
      if (state.entries.length >= limit) break;
    }
    const previousContinuation = state.continuation;
    const next = payload["search-continue"];
    state.continuation = next === undefined || next === null ? null : next;
    state.finished = !next || rows.length === 0;
    state.pages += 1;
    if (state.continuation !== null && String(state.continuation) === String(previousContinuation)) {
      throw new AdapterError("Wikidata pagination did not advance", { code: "pagination-stalled" });
    }
    saveCheckpoint(options.checkpointFile, state);
  }

  return createSnapshot({
    source: "wikidata",
    license: "CC0-1.0",
    termsUrl: TERMS_URL,
    complete: state.finished,
    continuation: state.continuation,
    metadata: { query, language, returned: state.entries.length, pages: state.pages },
    entries: state.entries,
  });
}

module.exports = { fetchWikidataSnapshot, WIKIDATA_ENDPOINT: ENDPOINT };
