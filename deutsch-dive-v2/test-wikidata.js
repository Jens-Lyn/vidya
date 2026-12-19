const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { fetchWikidataSnapshot } = require("./adapters/wikidata");

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dd-wikidata-"));
  try {
    const checkpointFile = path.join(temp, "wikidata-checkpoint.json");
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      const parsed = new URL(url);
      if (parsed.searchParams.get("continue") === "0") {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            search: [{
              id: "Q140",
              title: "Q140",
              label: "Schwertwal",
              description: "Art der Wale",
              aliases: ["Orca", "Killerwal"],
              match: { text: "Schwertwal", language: "de" },
              url: "//www.wikidata.org/wiki/Q140",
            }],
            "search-continue": 1,
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          search: [{ id: "Q152", title: "Q152", label: "Fisch", match: { text: "Fisch", language: "de" } }],
        }),
      };
    };
    const options = {
      query: "wal",
      language: "de",
      categories: ["tiere"],
      checkpointFile,
      fetchImpl,
      delay: async () => {},
    };
    const first = await fetchWikidataSnapshot({ ...options, limit: 1 });
    assert.equal(first.source, "wikidata");
    assert.equal(first.license, "CC0-1.0");
    assert.equal(first.complete, false);
    assert.equal(first.continuation, 1);
    assert.equal(first.entries.length, 1);
    assert.equal(first.entries[0].externalId, "Q140");
    assert.deepEqual(first.entries[0].aliases, ["Orca", "Killerwal"]);
    assert.deepEqual(first.entries[0].categories, ["tiere"]);
    assert.equal(first.entries[0].pageUrl, "https://www.wikidata.org/wiki/Q140");
    assert.equal(fs.existsSync(checkpointFile), true);
    assert.equal(new URL(calls[0]).searchParams.get("limit"), "1");

    const resumed = await fetchWikidataSnapshot({ ...options, limit: 2 });
    assert.equal(resumed.complete, true);
    assert.equal(resumed.continuation, null);
    assert.deepEqual(resumed.entries.map((entry) => entry.externalId), ["Q140", "Q152"]);
    assert.equal(calls.length, 2);
    assert.equal(new URL(calls[1]).searchParams.get("continue"), "1");
    assert.equal(new URL(calls[1]).searchParams.get("action"), "wbsearchentities");

    await assert.rejects(
      () => fetchWikidataSnapshot({ ...options, query: "different", limit: 2 }),
      (error) => error.code === "checkpoint-mismatch"
    );
    assert.equal(calls.length, 2);

    await assert.rejects(
      () => fetchWikidataSnapshot({
        query: "test",
        fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ error: { info: "bad query" } }) }),
      }),
      /bad query/
    );
    await assert.rejects(
      () => fetchWikidataSnapshot({
        query: "test",
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          json: async () => ({ search: [{ id: "Q1", label: "One" }], "search-continue": 0 }),
        }),
      }),
      (error) => error.code === "pagination-stalled"
    );
    await assert.rejects(() => fetchWikidataSnapshot({ query: "" }), (error) => error.code === "invalid-options");
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log("Wikidata adapter tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
