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

async function fetchWiktionarySnapshot(options = {}) {
  const wiki = options.wiki || "de";
  if (!/^[a-z][a-z-]*$/.test(wiki)) throw new AdapterError("Invalid Wiktionary wiki", { code: "invalid-options" });
  const rawCategory = requiredString(options.category, "category").replace(/^(Kategorie|Category):/i, "");
  const category = (wiki === "de" ? "Kategorie:" : "Category:") + rawCategory;
  const namespaces = options.namespaces || [0];
  if (!Array.isArray(namespaces) || namespaces.length === 0 || namespaces.some((namespace) => !Number.isInteger(namespace) || namespace < 0)) {
    throw new AdapterError("namespaces must be an array of non-negative integers", { code: "invalid-options" });
  }
  const limit = resolveLimit(options, "limit", 100, 1000);
  const maxPages = resolveLimit(options, "maxPages", 100, 10000);
  const categories = options.categories || [];
  const endpoint = "https://" + wiki + ".wiktionary.org/w/api.php";
  const fingerprint = JSON.stringify({ source: "wiktionary", wiki, category, namespaces, categories });
  const state = loadCheckpoint(options.checkpointFile, {
    fingerprint,
    continuation: options.continue || null,
    entries: [],
    pages: 0,
    finished: false,
  });
  const fetchJson = createFetcher(options);
  const seen = new Set(state.entries.map((entry) => entry.externalId));

  while (!state.finished && state.entries.length < limit) {
    if (state.pages >= maxPages) throw new AdapterError("Wiktionary page limit reached; resume with the saved continuation", { code: "page-limit" });
    const pageLimit = Math.min(500, limit - state.entries.length);
    const url = buildUrl(endpoint, {
      action: "query",
      list: "categorymembers",
      cmtitle: category,
      cmnamespace: namespaces.join("|"),
      cmprop: "ids|title",
      cmlimit: pageLimit,
      format: "json",
      formatversion: 2,
      continue: state.continuation,
    });
    const payload = await fetchJson(url);
    if (payload.error) throw new AdapterError(payload.error.info || "Wiktionary API error", { code: "api-error" });
    const rows = payload.query && Array.isArray(payload.query.categorymembers) ? payload.query.categorymembers : [];
    for (const item of rows) {
      if (!namespaces.includes(item.ns) || !item.pageid || !item.title) continue;
      const externalId = wiki + "wiktionary:" + item.pageid;
      if (seen.has(externalId)) continue;
      state.entries.push({
        value: item.title,
        id: String(item.pageid),
        sourceId: wiki + ":" + item.pageid,
        externalId,
        pageUrl: "https://" + wiki + ".wiktionary.org/wiki/" + encodeURIComponent(item.title.replace(/ /g, "_")),
        aliases: [],
        categories: [...categories],
        metadata: { wiki, sourceCategory: category, namespace: item.ns },
      });
      seen.add(externalId);
      if (state.entries.length >= limit) break;
    }
    const previousContinuation = state.continuation;
    const next = payload.continue && payload.continue.cmcontinue;
    state.continuation = next || null;
    state.finished = !next || rows.length === 0;
    state.pages += 1;
    if (state.continuation !== null && String(state.continuation) === String(previousContinuation)) {
      throw new AdapterError("Wiktionary pagination did not advance", { code: "pagination-stalled" });
    }
    saveCheckpoint(options.checkpointFile, state);
  }

  return createSnapshot({
    source: "wiktionary",
    license: "CC BY-SA (see source terms)",
    termsUrl: "https://" + wiki + ".wiktionary.org/wiki/Wiktionary:Copyrights",
    complete: state.finished,
    continuation: state.continuation,
    metadata: { wiki, category, returned: state.entries.length, pages: state.pages },
    entries: state.entries,
  });
}

module.exports = { fetchWiktionarySnapshot };
