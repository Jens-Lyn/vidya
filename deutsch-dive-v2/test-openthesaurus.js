const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { fetchOpenThesaurusSnapshot } = require("./adapters/openthesaurus");

function response(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dd-openthesaurus-"));
  try {
    const contact = "contact@example.test";
    const checkpointFile = path.join(temp, "single-checkpoint.json");
    let requestHeaders;
    const single = await fetchOpenThesaurusSnapshot({
      query: "Auto",
      contact,
      checkpointFile,
      categories: ["general"],
      similar: true,
      fetchImpl: async (url, request) => {
        requestHeaders = request.headers;
        assert.equal(new URL(url).searchParams.get("q"), "Auto");
        assert.equal(new URL(url).searchParams.get("format"), "application/json");
        return response({
          license: "CC BY-SA 4.0",
          synsets: [
            {
              id: 1,
              categories: ["Fahrzeug"],
              terms: [{ term: "Auto", level: "umgangssprachlich" }, { term: "Wagen" }, { term: "Karre" }],
            },
            { id: 2, categories: [], terms: [{ term: "Auto" }, { term: "Automobil" }] },
          ],
          similarTerms: [{ term: "Autobahn", distance: 2 }],
          baseforms: ["Auto"],
        });
      },
    });
    assert.equal(single.complete, true);
    assert.equal(single.license, "CC BY-SA 4.0");
    assert.deepEqual(single.entries.map((entry) => entry.value).sort(), ["Automobil", "Karre", "Wagen"]);
    assert.equal(single.entries.every((entry) => entry.metadata.reviewRequired && entry.metadata.relationship === "synonym" && !entry.aliasOf), true);
    assert.equal(single.entries.every((entry) => entry.metadata.proposedCanonical === "Auto"), true);
    assert.deepEqual(single.entries[0].categories, ["general"]);
    assert.equal(single.metadata.similarTerms.length, 1);
    assert.equal(single.entries.some((entry) => entry.value === "Autobahn"), false);
    assert.equal(single.metadata.attributionRequired, true);
    assert.equal(requestHeaders["User-Agent"].includes(contact), true);
    assert.equal(JSON.stringify(single).includes(contact), false);
    assert.equal(fs.readFileSync(checkpointFile, "utf8").includes(contact), false);

    const rateCheckpoint = path.join(temp, "rate-checkpoint.json");
    let time = 1000;
    const delays = [];
    const rateOptions = {
      queries: ["Auto", "Fahren"],
      checkpointFile: rateCheckpoint,
      requestIntervalMs: 1000,
      now: () => time,
      delay: async (ms) => {
        delays.push(ms);
        time += ms;
      },
      fetchImpl: async (url) => {
        const query = new URL(url).searchParams.get("q");
        return response({
          license: "test-license",
          synsets: [{
            id: query === "Auto" ? 10 : 20,
            categories: [],
            terms: [{ term: query }, { term: query === "Auto" ? "Wagen" : "rennen" }],
          }],
          baseforms: [],
        });
      },
    };
    const first = await fetchOpenThesaurusSnapshot({ ...rateOptions, maxQueries: 1 });
    assert.equal(first.complete, false);
    assert.equal(first.continuation.nextQuery, 1);
    assert.equal(first.entries.length, 1);
    time = 1500;
    const resumed = await fetchOpenThesaurusSnapshot({ ...rateOptions, maxQueries: 2 });
    assert.equal(resumed.complete, true);
    assert.equal(resumed.entries.length, 2);
    assert.deepEqual(delays, [500]);
    assert.equal(resumed.metadata.completedQueries, 2);
    await assert.rejects(
      () => fetchOpenThesaurusSnapshot({ ...rateOptions, queries: ["Different"], maxQueries: 1 }),
      (error) => error.code === "checkpoint-mismatch"
    );

    const unmatched = await fetchOpenThesaurusSnapshot({
      query: "Auto",
      fetchImpl: async () => response({ synsets: [{ id: 1, categories: [], terms: [{ term: "Something else" }] }], baseforms: [] }),
    });
    assert.equal(unmatched.entries.length, 0);
    assert.deepEqual(unmatched.metadata.unmatchedQueries, ["Auto"]);

    await assert.rejects(
      () => fetchOpenThesaurusSnapshot({
        query: "Auto",
        limit: 1,
        fetchImpl: async () => response({
          synsets: [
            { id: 1, categories: [], terms: [{ term: "Auto" }, { term: "Wagen" }] },
            { id: 2, categories: [], terms: [{ term: "Auto" }, { term: "Automobil" }] },
          ],
        }),
      }),
      (error) => error.code === "result-limit"
    );
    await assert.rejects(
      () => fetchOpenThesaurusSnapshot({
        query: "Auto",
        fetchImpl: async () => response({ error: { message: "bad word" } }),
      }),
      /bad word/
    );
    await assert.rejects(() => fetchOpenThesaurusSnapshot({ query: "Auto", requestIntervalMs: 500 }), (error) => error.code === "invalid-options");
    await assert.rejects(() => fetchOpenThesaurusSnapshot({}), (error) => error.code === "invalid-options");
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log("OpenThesaurus adapter tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
