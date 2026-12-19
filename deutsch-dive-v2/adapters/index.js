const { fetchWikidataSnapshot } = require("./wikidata");
const { fetchWiktionarySnapshot } = require("./wiktionary");
const { fetchGbifSnapshot } = require("./gbif");
const { fetchGeonamesSnapshot } = require("./geonames");
const { fetchOpenThesaurusSnapshot } = require("./openthesaurus");

const ADAPTERS = {
  wikidata: fetchWikidataSnapshot,
  wiktionary: fetchWiktionarySnapshot,
  gbif: fetchGbifSnapshot,
  geonames: fetchGeonamesSnapshot,
  openthesaurus: fetchOpenThesaurusSnapshot,
};

function getAdapter(name) {
  const adapter = ADAPTERS[name];
  if (!adapter) throw new Error("Unknown adapter " + name + ". Expected: " + Object.keys(ADAPTERS).join(", "));
  return adapter;
}

module.exports = { ADAPTERS, getAdapter };
