const { normalize } = require("../entry-pipeline");
const {
  AdapterError,
  buildUrl,
  createFetcher,
  createSnapshot,
  loadCheckpoint,
  requiredString,
  resolveLimit,
  sanitizeText,
  saveCheckpoint,
} = require("./source-utils");

const ENDPOINT = "https://api.geonames.org/searchJSON";
const TERMS_URL = "https://www.geonames.org/export/";
const DEFAULT_FEATURE_CODES = ["PPL", "PPLA", "PPLA2", "PPLA3", "PPLA4", "PPLC"];

function queryParameters(options) {
  const params = {
    q: options.query,
    name: options.name,
    name_equals: options.nameEquals,
    name_startsWith: options.nameStartsWith,
  };
  const supplied = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && String(value).length > 0);
  if (supplied.length !== 1) throw new AdapterError("Exactly one of query, name, nameEquals, or nameStartsWith is required", { code: "invalid-options" });
  return { [supplied[0][0]]: supplied[0][1] };
}

function alternateNames(place) {
  if (typeof place.alternateNames !== "string") return [];
  const seen = new Set();
  const names = [];
  for (const value of place.alternateNames.split(",")) {
    const name = value.trim();
    const key = normalize(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return names;
}

function placeEntry(place, options, reviewRequired) {
  const id = String(place.geonameId);
  const value = place.toponymName || place.name;
  const population = Number(place.population) || 0;
  return {
    value,
    id,
    sourceId: id,
    externalId: "geonames:" + id,
    pageUrl: "https://www.geonames.org/" + encodeURIComponent(id) + "/",
    aliases: [],
    categories: [...(options.categories || ["staedte"])],
    metadata: {
      geonameId: id,
      countryCode: place.countryCode || "",
      featureClass: place.featureClass || "",
      featureCode: place.featureCode || "",
      population,
      localizedName: place.name || "",
      alternateNames: alternateNames(place),
      adminName1: place.adminName1 || "",
      nameType: "populated-place",
      reviewRequired,
    },
  };
}

function reviewEntry(place, value, options, nameType) {
  const id = String(place.geonameId);
  const sourceId = id + ":" + nameType + ":" + normalize(value);
  return {
    value,
    id: sourceId,
    sourceId,
    externalId: "geonames:" + id,
    pageUrl: "https://www.geonames.org/" + encodeURIComponent(id) + "/",
    aliases: [],
    categories: [...(options.categories || ["staedte"])],
    metadata: {
      geonameId: id,
      countryCode: place.countryCode || "",
      featureClass: place.featureClass || "",
      featureCode: place.featureCode || "",
      population: Number(place.population) || 0,
      nameType,
      reviewRequired: true,
    },
  };
}

async function fetchGeonamesSnapshot(options = {}) {
  const username = requiredString(options.username || process.env.GEONAMES_USERNAME, "GeoNames username (option or GEONAMES_USERNAME)");
  const query = queryParameters(options);
  const country = options.country === undefined ? "DE" : options.country;
  if (country && !/^[A-Za-z]{2}$/.test(country)) throw new AdapterError("country must be a two-letter code or null", { code: "invalid-options" });
  const normalizedCountry = country ? country.toUpperCase() : null;
  const featureClass = options.featureClass || "P";
  const featureCodes = options.featureCodes || DEFAULT_FEATURE_CODES;
  if (!Array.isArray(featureCodes) || featureCodes.length === 0 || featureCodes.some((code) => typeof code !== "string" || !code)) {
    throw new AdapterError("featureCodes must be a non-empty array of strings", { code: "invalid-options" });
  }
  const limit = resolveLimit(options, "limit", 100, 1000);
  const maxPages = resolveLimit(options, "maxPages", 100, 10000);
  const minPopulation = options.minPopulation === undefined ? 0 : options.minPopulation;
  const reviewPopulationBelow = options.reviewPopulationBelow === undefined ? 10000 : options.reviewPopulationBelow;
  if (!Number.isInteger(minPopulation) || minPopulation < 0 || !Number.isInteger(reviewPopulationBelow) || reviewPopulationBelow < 0) {
    throw new AdapterError("Population thresholds must be non-negative integers", { code: "invalid-options" });
  }
  const language = options.lang || "de";
  const categories = options.categories || ["staedte"];
  const includeAlternateNames = options.includeAlternateNames === true;
  const fingerprint = JSON.stringify({ source: "geonames", query, country: normalizedCountry, featureClass, featureCodes, minPopulation, reviewPopulationBelow, language, categories, includeAlternateNames });
  const state = loadCheckpoint(options.checkpointFile, {
    fingerprint,
    startRow: options.startRow || 0,
    entries: [],
    processed: 0,
    processedIds: [],
    reviewPlaces: 0,
    pages: 0,
    finished: false,
  });
  if (!Array.isArray(state.entries) || !Array.isArray(state.processedIds)) throw new AdapterError("Invalid GeoNames checkpoint state", { code: "invalid-checkpoint" });
  const fetchJson = createFetcher({ ...options, secrets: [...(options.secrets || []), username] });
  const normalizedOptions = { ...options, categories };

  while (!state.finished && state.processed < limit) {
    if (state.pages >= maxPages) throw new AdapterError("GeoNames page limit reached; resume with the saved startRow", { code: "page-limit" });
    const pageLimit = Math.min(1000, limit - state.processed);
    const url = buildUrl(ENDPOINT, {
      ...query,
      country: normalizedCountry,
      featureClass,
      lang: language,
      style: "FULL",
      maxRows: pageLimit,
      startRow: state.startRow,
      username,
    });
    const payload = await fetchJson(url);
    if (payload.status && payload.status.message) {
      throw new AdapterError(sanitizeText(payload.status.message, [username]), { code: "api-error" });
    }
    const rows = Array.isArray(payload.geonames) ? payload.geonames : [];
    const total = Number(payload.totalResultsCount) || 0;
    if (rows.length === 0 && state.startRow < total) throw new AdapterError("GeoNames pagination did not advance", { code: "pagination-stalled" });
    const pageIds = new Set();
    for (const place of rows) {
      if (!place.geonameId) continue;
      const id = String(place.geonameId);
      if (state.processedIds.includes(id) || pageIds.has(id)) continue;
      pageIds.add(id);
      if (normalizedCountry && place.countryCode !== normalizedCountry) continue;
      if (place.featureClass !== featureClass || !featureCodes.includes(place.featureCode)) continue;
      const population = Number(place.population) || 0;
      if (population < minPopulation) continue;
      if (!place.toponymName && !place.name) continue;
      const reviewRequired = place.featureCode === "PPL" && population < reviewPopulationBelow;
      state.entries.push(placeEntry(place, normalizedOptions, reviewRequired));
      if (reviewRequired) state.reviewPlaces += 1;
      if (includeAlternateNames) {
        const canonical = normalize(place.toponymName || place.name);
        for (const name of alternateNames(place)) {
          if (normalize(name) === canonical) continue;
          state.entries.push(reviewEntry(place, name, normalizedOptions, "alternate-name-review"));
        }
      }
      state.processed += 1;
      state.processedIds.push(id);
    }
    state.startRow += rows.length;
    state.finished = rows.length === 0 || (total > 0 ? state.startRow >= total : rows.length < pageLimit);
    state.pages += 1;
    saveCheckpoint(options.checkpointFile, state);
  }

  return createSnapshot({
    source: "geonames",
    license: "CC-BY-4.0",
    termsUrl: TERMS_URL,
    complete: state.finished,
    continuation: state.finished ? null : { startRow: state.startRow },
    metadata: {
      query,
      country: normalizedCountry,
      featureClass,
      featureCodes,
      placesExamined: state.processed,
      reviewPlaces: state.reviewPlaces,
      pages: state.pages,
      returned: state.entries.length,
    },
    entries: state.entries,
  });
}

module.exports = { fetchGeonamesSnapshot, GEONAMES_ENDPOINT: ENDPOINT, DEFAULT_FEATURE_CODES };
