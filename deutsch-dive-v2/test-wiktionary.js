const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { fetchWiktionarySnapshot } = require("./adapters/wiktionary");

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dd-wiktionary-"));
  try {
    const checkpointFile = path.join(temp, "checkpoint.json");
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(url);
      const parsed = new URL(url);
      if (!parsed.searchParams.get("continue")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            query: {
              categorymembers: [
                { pageid: 1, ns: 0, title: "Fisch" },
                { pageid: 2, ns: 14, title: "Kategorie:Fische" },
              ],
            },
            continue: { cmcontinue: "page2" },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          query: { categorymembers: [{ pageid: 3, ns: 0, title: "Schwertwal" }] },
        }),
      };
    };
    const options = {
      wiki: "de",
      category: "Substantiv (Deutsch)",
      categories: ["der", "die", "das"],
      checkpointFile,
      fetchImpl,
    };
    const first = await fetchWiktionarySnapshot({ ...options, limit: 1 });
    assert.equal(first.complete, false);
    assert.equal(first.continuation, "page2");
    assert.equal(first.entries.length, 1);
    assert.equal(first.entries[0].value, "Fisch");
    assert.equal(first.entries[0].externalId, "dewiktionary:1");
    assert.equal(first.entries[0].sourceId, "de:1");
    assert.deepEqual(first.entries[0].categories, ["der", "die", "das"]);
    assert.equal(first.entries[0].metadata.sourceCategory, "Kategorie:Substantiv (Deutsch)");
    assert.equal(new URL(calls[0]).searchParams.get("cmtitle"), "Kategorie:Substantiv (Deutsch)");
    assert.equal(new URL(calls[0]).searchParams.get("cmnamespace"), "0");

    const resumed = await fetchWiktionarySnapshot({ ...options, limit: 2 });
    assert.equal(resumed.complete, true);
    assert.deepEqual(resumed.entries.map((entry) => entry.value), ["Fisch", "Schwertwal"]);
    assert.equal(resumed.entries.some((entry) => entry.value.includes("Kategorie:")), false);
    assert.equal(new URL(calls[1]).searchParams.get("continue"), "page2");
    assert.equal(resumed.entries[1].pageUrl, "https://de.wiktionary.org/wiki/Schwertwal");

    const english = await fetchWiktionarySnapshot({
      wiki: "en",
      category: "English nouns",
      limit: 1,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ query: { categorymembers: [{ pageid: 9, ns: 0, title: "fish" }] } }),
      }),
    });
    assert.equal(english.entries[0].externalId, "enwiktionary:9");
    assert.equal(english.entries[0].metadata.sourceCategory, "Category:English nouns");

    await assert.rejects(() => fetchWiktionarySnapshot({ wiki: "de;invalid", category: "Test" }), (error) => error.code === "invalid-options");
    await assert.rejects(
      () => fetchWiktionarySnapshot({
        category: "Test",
        fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ error: { info: "bad category" } }) }),
      }),
      /bad category/
    );
    await assert.rejects(
      () => fetchWiktionarySnapshot({
        category: "Test",
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          json: async () => ({
            query: { categorymembers: [{ pageid: 1, ns: 0, title: "Fisch" }] },
            continue: { cmcontinue: "same" },
          }),
        }),
        continue: "same",
      }),
      (error) => error.code === "pagination-stalled"
    );
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log("Wiktionary adapter tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
