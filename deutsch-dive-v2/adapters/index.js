const { fetchWikidataSnapshot } = require("./wikidata");
const { fetchWiktionarySnapshot } = require("./wiktionary");
const { fetchGbifSnapshot } = require("./gbif");
const { fetchGeonamesSnapshot } = require("./geonames");
const { fetchOpenThesaurusSnapshot } = require("./openthesaurus");
const { fetchDwdsSnapshot } = require("./dwds");
const { fetchLeipzigSnapshot } = require("./leipzig");
const { fetchPhond2Snapshot } = require("./phond2");

const ADAPTERS = {
  wikidata: fetchWikidataSnapshot,
  wiktionary: fetchWiktionarySnapshot,
  gbif: fetchGbifSnapshot,
  geonames: fetchGeonamesSnapshot,
  openthesaurus: fetchOpenThesaurusSnapshot,
  dwds: fetchDwdsSnapshot,
  leipzig: fetchLeipzigSnapshot,
  phond2: fetchPhond2Snapshot,
};

function getAdapter(name) {
  const adapter = ADAPTERS[name];
  if (!adapter) throw new Error("Unknown adapter " + name + ". Expected: " + Object.keys(ADAPTERS).join(", "));
  return adapter;
}

module.exports = { ADAPTERS, getAdapter };
