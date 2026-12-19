const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { fetchDwdsSnapshot } = require("./adapters/dwds");

function response(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => payload };
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dd-dwds-"));
  try {
    const checkpointFile = path.join(temp, "dwds-checkpoint.json");
    const contact = "contact@example.test";
    const calls = [];
    const delays = [];
    let time = 1000;
    const snapshot = await fetchDwdsSnapshot({
      query: "Bank",
      categories: ["der", "die", "das"],
      contact,
      termsAcknowledged: true,
      checkpointFile,
      now: () => time,
      delay: async (ms) => {
        delays.push(ms);
        time += ms;
      },
      fetchImpl: async (url, request) => {
        calls.push({ url, request });
        const parsed = new URL(url);
        if (parsed.pathname === "/api/wb/snippet") {
          assert.equal(parsed.searchParams.get("q"), "Bank");
          return response([
            { input: "Bank", lemma: "Bank", wortart: "Substantiv", url: "https://www.dwds.de/wb/Bank#1" },
            { input: "Bank", lemma: "Bank", wortart: "Substantiv", url: "https://www.dwds.de/wb/Bank#2" },
          ]);
        }
        assert.equal(parsed.pathname, "/api/frequency");
        return response({ q: "Bank", lemma: "Bank", total: "53523826132", hits: 19336074, frequency: 5 });
      },
    });
    assert.equal(snapshot.source, "dwds");
    assert.equal(snapshot.complete, true);
    assert.equal(snapshot.entries.length, 2);
    assert.deepEqual(snapshot.entries.map((entry) => entry.pageUrl), ["https://www.dwds.de/wb/Bank#1", "https://www.dwds.de/wb/Bank#2"]);
    assert.notEqual(snapshot.entries[0].sourceId, snapshot.entries[1].sourceId);
    assert.equal(snapshot.entries.every((entry) => entry.metadata.frequencyAvailable && entry.metadata.frequencyClass === 5 && entry.metadata.frequencyScope === "lemma-not-sense"), true);
    assert.equal(snapshot.entries.every((entry) => entry.aliases.length === 0), true);
    assert.deepEqual(snapshot.entries[0].categories, ["der", "die", "das"]);
    assert.equal(snapshot.metadata.licenseReviewRequired, true);
    assert.equal(snapshot.metadata.attributionRequired, true);
    assert.deepEqual(delays, [1100]);
    assert.equal(calls[0].request.headers["User-Agent"].includes(contact), true);
    assert.equal(JSON.stringify(snapshot).includes(contact), false);
    assert.equal(fs.readFileSync(checkpointFile, "utf8").includes(contact), false);

    const frequencyOnly = await fetchDwdsSnapshot({
      query: "Häuser",
      includeDictionary: false,
      termsAcknowledged: true,
      requestIntervalMs: 1000,
      now: () => 0,
      delay: async () => {},
      fetchImpl: async (url) => {
        assert.equal(new URL(url).pathname, "/api/frequency");
        return response({ q: "Häuser", lemma: "Haus", total: "1000000", hits: 100, frequency: 4 });
      },
    });
    assert.equal(frequencyOnly.entries.length, 1);
    assert.equal(frequencyOnly.entries[0].value, "Haus");
    assert.equal(frequencyOnly.entries[0].metadata.entryType, "frequency-only");
    assert.equal(frequencyOnly.entries[0].metadata.reviewRequired, true);
    assert.equal(frequencyOnly.entries[0].metadata.frequencyPerMillion, 100);

    const unavailable = await fetchDwdsSnapshot({
      query: "Haus",
      termsAcknowledged: true,
      fetchImpl: async (url) => {
        if (new URL(url).pathname === "/api/wb/snippet") {
          return response([{ input: "Haus", lemma: "Haus", wortart: "Substantiv", url: "https://www.dwds.de/wb/Haus" }]);
        }
        return response({ message: "not found" }, 404);
      },
    });
    assert.equal(unavailable.entries.length, 1);
    assert.equal(unavailable.entries[0].metadata.frequencyAvailable, false);
    assert.deepEqual(unavailable.metadata.frequencyUnavailable, ["Haus"]);
    assert.deepEqual(unavailable.metadata.unmatchedQueries, []);

    const unmatched = await fetchDwdsSnapshot({
      query: "Krmbmbl",
      termsAcknowledged: true,
      fetchImpl: async (url) => {
        if (new URL(url).pathname === "/api/wb/snippet") return response([]);
        return response({ q: "Krmbmbl", lemma: "Krmbmbl", total: "1000000", hits: 0, frequency: 0 });
      },
    });
    assert.equal(unmatched.entries.length, 0);
    assert.deepEqual(unmatched.metadata.dictionaryMisses, ["Krmbmbl"]);
    assert.deepEqual(unmatched.metadata.unmatchedQueries, ["Krmbmbl"]);

    const resumeCheckpoint = path.join(temp, "resume-checkpoint.json");
    const resumeCalls = [];
    const resumeOptions = {
      queries: ["Haus", "Baum"],
      includeDictionary: false,
      termsAcknowledged: true,
      checkpointFile: resumeCheckpoint,
      maxQueries: 1,
      fetchImpl: async (url) => {
        const query = new URL(url).searchParams.get("q");
        resumeCalls.push(query);
        return response({ q: query, lemma: query, total: "1000000", hits: 10, frequency: 3 });
      },
    };
    const first = await fetchDwdsSnapshot(resumeOptions);
    assert.equal(first.complete, false);
    assert.deepEqual(first.continuation, { nextQuery: 1, phase: "frequency" });
    assert.deepEqual(first.entries.map((entry) => entry.value), ["Haus"]);
    const resumed = await fetchDwdsSnapshot(resumeOptions);
    assert.equal(resumed.complete, true);
    assert.deepEqual(resumed.entries.map((entry) => entry.value), ["Haus", "Baum"]);
    assert.deepEqual(resumeCalls, ["Haus", "Baum"]);
    await assert.rejects(
      () => fetchDwdsSnapshot({ ...resumeOptions, queries: ["Different", "Queries"] }),
      (error) => error.code === "checkpoint-mismatch"
    );
    assert.equal(resumeCalls.length, 2);

    await assert.rejects(
      () => fetchDwdsSnapshot({
        query: "Bank",
        limit: 1,
        termsAcknowledged: true,
        fetchImpl: async () => response([
          { lemma: "Bank", url: "https://www.dwds.de/wb/Bank#1" },
          { lemma: "Bank", url: "https://www.dwds.de/wb/Bank#2" },
        ]),
      }),
      (error) => error.code === "result-limit"
    );
    await assert.rejects(
      () => fetchDwdsSnapshot({
        query: "Haus",
        includeDictionary: false,
        termsAcknowledged: true,
        fetchImpl: async () => response({ lemma: "Haus", total: "1000", hits: -1, frequency: 2 }),
      }),
      (error) => error.code === "invalid-response"
    );
    await assert.rejects(() => fetchDwdsSnapshot({ query: "Haus" }), (error) => error.code === "terms-required");
    await assert.rejects(() => fetchDwdsSnapshot({ query: "Haus|Baum", termsAcknowledged: true }), (error) => error.code === "invalid-options");
    await assert.rejects(() => fetchDwdsSnapshot({ queries: ["Haus", "Haus"], termsAcknowledged: true }), (error) => error.code === "invalid-options");
    await assert.rejects(() => fetchDwdsSnapshot({ query: "Haus", termsAcknowledged: true, requestIntervalMs: 500 }), (error) => error.code === "invalid-options");
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log("DWDS adapter tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
