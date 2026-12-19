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
const DEFAULT_CLAIM_PROPERTIES = ["P31", "P27", "P19", "P17", "P131", "P106"];

function claimEntityId(claim) {
  if (typeof claim === "string") return claim;
  if (!claim || typeof claim !== "object") return "";
  return claim.id || claim.qid || claim.value?.id || claim.mainsnak?.datavalue?.value?.id || claim.datavalue?.value?.id || "";
}

function claimValues(claims, property) {
  const value = claims && claims[property];
  return Array.isArray(value) ? value : value === undefined || value === null ? [] : [value];
}

function filterClaims(claims, properties) {
  return Object.fromEntries(properties.filter((property) => claims && claims[property] !== undefined).map((property) => [property, claims[property]]));
}

async function fetchClaims(ids, fetchJson, properties) {
  if (ids.length === 0) return {};
  const url = buildUrl(ENDPOINT, {
    action: "wbgetentities",
    ids: ids.join("|"),
    props: "claims",
    format: "json",
  });
  const payload = await fetchJson(url);
  if (payload.error) throw new AdapterError(payload.error.info || "Wikidata claims API error", { code: "api-error" });
  const entities = payload.entities || {};
  return Object.fromEntries(ids.map((id) => [id, filterClaims(entities[id] && entities[id].claims, properties)]));
}

function claimOptions(options) {
  const includeClaims = options.includeClaims === true;
  const claimProperties = options.claimProperties || DEFAULT_CLAIM_PROPERTIES;
  if (!Array.isArray(claimProperties) || claimProperties.length === 0 || claimProperties.some((property) => typeof property !== "string" || !/^P\d+$/.test(property))) {
    throw new AdapterError("claimProperties must be a nonempty array of Wikidata property IDs", { code: "invalid-options" });
  }
  const birthplaceDepth = options.birthplaceDepth === undefined ? 2 : options.birthplaceDepth;
  if (!Number.isInteger(birthplaceDepth) || birthplaceDepth < 0 || birthplaceDepth > 5) throw new AdapterError("birthplaceDepth must be an integer between 0 and 5", { code: "invalid-options" });
  const maxClaimRequests = options.maxClaimRequests === undefined ? 20 : options.maxClaimRequests;
  if (!Number.isInteger(maxClaimRequests) || maxClaimRequests < 1 || maxClaimRequests > 100) throw new AdapterError("maxClaimRequests must be an integer between 1 and 100", { code: "invalid-options" });
  return { includeClaims, claimProperties: [...new Set(claimProperties)], birthplaceDepth, maxClaimRequests };
}

async function fetchWikidataSnapshot(options = {}) {
  const query = requiredString(options.query || options.search, "query");
  const language = options.language || "de";
  const limit = resolveLimit(options, "limit", 50, 250);
  const maxPages = resolveLimit(options, "maxPages", 100, 10000);
  const categories = options.categories || [];
  const { includeClaims, claimProperties, birthplaceDepth, maxClaimRequests } = claimOptions(options);
  const fingerprint = JSON.stringify({
    source: "wikidata",
    query,
    language,
    categories,
    ...(includeClaims ? { includeClaims, claimProperties, birthplaceDepth } : {}),
  });
  const state = loadCheckpoint(options.checkpointFile, {
    fingerprint,
    continuation: options.continue === undefined ? 0 : options.continue,
    entries: [],
    pages: 0,
    finished: false,
    claimRequests: 0,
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
    const pending = [];
    const pendingIds = new Set();
    for (const item of rows) {
      if (!item.id || seen.has(item.id) || pendingIds.has(item.id)) continue;
      const value = item.label || (item.match && item.match.text) || item.title;
      if (!value) continue;
      const aliases = (item.aliases || []).filter((alias) => typeof alias === "string" && alias.trim() && alias.trim() !== value);
      pending.push({
        item,
        entry: {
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
        },
      });
      pendingIds.add(item.id);
      if (state.entries.length + pending.length >= limit) break;
    }
    if (includeClaims && pending.length > 0) {
      let requestCount = state.claimRequests || 0;
      const request = async (ids, properties) => {
        if (requestCount >= maxClaimRequests) throw new AdapterError("Wikidata claim request limit reached; resume with a larger maxClaimRequests", { code: "claim-request-limit" });
        requestCount += 1;
        return fetchClaims(ids, fetchJson, properties);
      };
      const peopleClaims = await request(pending.map(({ item }) => item.id), claimProperties);
      const placeClaims = {};
      const placeProperties = [...new Set([...claimProperties, "P17", "P131"])];
      let frontier = [...new Set(pending.flatMap(({ item }) => claimValues(peopleClaims[item.id], "P19").map(claimEntityId).filter(Boolean)))];
      const visited = new Set();
      for (let depth = 0; depth <= birthplaceDepth && frontier.length > 0; depth += 1) {
        const ids = frontier.filter((id) => !visited.has(id));
        if (ids.length === 0) break;
        const claims = await request(ids, placeProperties);
        Object.assign(placeClaims, claims);
        for (const id of ids) visited.add(id);
        frontier = [...new Set(ids.flatMap((id) => claimValues(claims[id], "P131").map(claimEntityId).filter(Boolean)))];
      }
      for (const { item, entry } of pending) {
        entry.metadata.claims = peopleClaims[item.id] || {};
        entry.metadata.placeClaims = placeClaims;
        state.entries.push(entry);
        seen.add(item.id);
      }
      state.claimRequests = requestCount;
    } else {
      for (const { item, entry } of pending) {
        state.entries.push(entry);
        seen.add(item.id);
      }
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
    metadata: {
      query,
      language,
      returned: state.entries.length,
      pages: state.pages,
      ...(includeClaims ? { includeClaims, claimProperties, birthplaceDepth, claimRequests: state.claimRequests || 0 } : {}),
    },
    entries: state.entries,
  });
}

module.exports = {
  DEFAULT_CLAIM_PROPERTIES,
  WIKIDATA_ENDPOINT: ENDPOINT,
  claimEntityId,
  fetchClaims,
  fetchWikidataSnapshot,
};
