const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { fetchGbifSnapshot } = require("./adapters/gbif");
const { planPipeline } = require("./pipeline-plan");

function response(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dd-gbif-"));
  try {
    const checkpointFile = path.join(temp, "gbif-checkpoint.json");
    const calls = [];
    const taxa = {
      "0": { key: 11, nubKey: 101, scientificName: "Orcinus orca", canonicalName: "Orcinus orca", kingdom: "Animalia", rank: "SPECIES", taxonomicStatus: "ACCEPTED" },
      "1": { key: 13, nubKey: 103, scientificName: "Quercus robur", canonicalName: "Quercus robur", kingdom: "Plantae", rank: "SPECIES", taxonomicStatus: "ACCEPTED" },
      "2": { key: 12, nubKey: 102, scientificName: "Felis catus", canonicalName: "Felis catus", kingdom: "Animalia", rank: "SPECIES", taxonomicStatus: "ACCEPTED" },
    };
    const fetchImpl = async (url) => {
      calls.push(url);
      const parsed = new URL(url);
      if (parsed.pathname === "/v1/species/search") {
        const offset = parsed.searchParams.get("offset");
        return response({ results: [taxa[offset]], endOfRecords: offset === "2", offset: Number(offset) });
      }
      if (parsed.pathname === "/v1/species/101/vernacularNames") {
        return response({
          results: [
            { vernacularName: "Orca", language: "deu" },
            { vernacularName: "Schwertwal", language: "deu", preferred: true },
            { vernacularName: "Killerwal", language: "deu" },
            { vernacularName: "Killer whale", language: "eng" },
          ],
          endOfRecords: true,
        });
      }
      if (parsed.pathname === "/v1/species/102/vernacularNames") {
        return response({
          results: [
            { vernacularName: "Katze", language: "deu" },
            { vernacularName: "Hauskatze", language: "deu", preferred: true },
          ],
          endOfRecords: true,
        });
      }
      throw new Error("Unexpected URL " + url);
    };
    const options = { query: "orca", checkpointFile, fetchImpl, categories: ["tiere"] };
    const first = await fetchGbifSnapshot({ ...options, limit: 1 });
    assert.equal(first.complete, false);
    assert.equal(first.continuation.offset, 1);
    assert.equal(first.entries.length, 3);
    assert.equal(first.entries[0].value, "Schwertwal");
    assert.equal(first.entries[0].externalId, "gbif:101");
    assert.deepEqual(first.entries.slice(1).map((entry) => entry.aliasOf), ["Schwertwal", "Schwertwal"]);
    assert.equal(first.entries.some((entry) => entry.value === "Killer whale"), false);
    assert.equal(first.metadata.taxaExamined, 1);

    const resumed = await fetchGbifSnapshot({ ...options, limit: 2 });
    assert.equal(resumed.complete, true);
    assert.equal(resumed.entries.length, 5);
    assert.equal(resumed.metadata.taxaExamined, 2);
    assert.equal(resumed.metadata.taxaWithNames, 2);
    assert.equal(resumed.entries.some((entry) => entry.value === "Quercus robur"), false);
    assert.deepEqual(resumed.entries.filter((entry) => entry.metadata.nameType === "vernacular").map((entry) => entry.value), ["Schwertwal", "Hauskatze"]);
    const searchOffsets = calls.filter((url) => new URL(url).pathname === "/v1/species/search").map((url) => new URL(url).searchParams.get("offset"));
    assert.deepEqual(searchOffsets, ["0", "1", "2"]);
    assert.equal(calls.some((url) => new URL(url).pathname === "/v1/species/101/vernacularNames"), true);
    assert.equal(calls.some((url) => new URL(url).pathname === "/v1/species/11/vernacularNames"), false);

    const planned = planPipeline([{ name: "gbif", entries: resumed.entries }], {
      frequency: { schwertwal: 3.5, hauskatze: 5.0, orca: 4.0, killerwal: 4.0, katze: 5.0 },
    });
    const whale = planned.entries.find((entry) => entry.key === "schwertwal");
    assert.equal(whale.key, "schwertwal");
    assert.deepEqual(whale.aliases.map((alias) => alias.key).sort(), ["killerwal", "orca"]);
    assert.equal(planned.entries.some((entry) => entry.key === "orca"), false);

    const reviewFetch = async (url) => {
      const parsed = new URL(url);
      if (parsed.pathname === "/v1/species/search") {
        return response({
          results: [{ key: 31, nubKey: 301, scientificName: "Orcinus orca", canonicalName: "Orcinus orca", kingdom: "Animalia", rank: "SPECIES", taxonomicStatus: "ACCEPTED" }],
          endOfRecords: true,
        });
      }
      return response({
        results: [
          { vernacularName: "Butskopf", language: "deu" },
          { vernacularName: "Schwertwal", language: "deu" },
        ],
        endOfRecords: true,
      });
    };
    const review = await fetchGbifSnapshot({ query: "orca", limit: 1, fetchImpl: reviewFetch });
    assert.equal(review.entries.length, 2);
    assert.equal(review.metadata.reviewTaxa, 1);
    assert.equal(review.entries.every((entry) => entry.metadata.nameType === "vernacular-review" && entry.metadata.reviewRequired && !entry.aliasOf), true);

    const emptyFetch = async (url) => {
      const parsed = new URL(url);
      if (parsed.pathname === "/v1/species/search") {
        return response({
          results: [{ key: 21, nubKey: 201, scientificName: "Felis catus", canonicalName: "Felis catus", kingdom: "Animalia", rank: "SPECIES", taxonomicStatus: "ACCEPTED" }],
          endOfRecords: true,
        });
      }
      return response({ results: [], endOfRecords: true });
    };
    const withoutNames = await fetchGbifSnapshot({ query: "cat", limit: 1, fetchImpl: emptyFetch });
    assert.equal(withoutNames.entries.length, 0);
    assert.equal(withoutNames.metadata.unmatchedTaxa, 1);
    const withScientific = await fetchGbifSnapshot({ query: "cat", limit: 1, fetchImpl: emptyFetch, includeScientificName: true });
    assert.equal(withScientific.entries.length, 1);
    assert.equal(withScientific.entries[0].value, "Felis catus");
    assert.equal(withScientific.entries[0].metadata.nameType, "scientific");

    await assert.rejects(
      () => fetchGbifSnapshot({
        query: "test",
        fetchImpl: async () => response({ error: { message: "bad taxon" } }),
      }),
      /bad taxon/
    );
    await assert.rejects(() => fetchGbifSnapshot({ query: "test", ranks: [] }), (error) => error.code === "invalid-options");
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log("GBIF adapter tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
