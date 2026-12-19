const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { fetchLeipzigSnapshot } = require("./adapters/leipzig");

function response(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => payload };
}

function corpusPayload(name = "deu_news_2012_1M") {
  return {
    corpusName: name,
    description: "German news test corpus",
    numberOfSentences: 1000000,
    numberOfTypes: 500000,
    numberOfTokens: 20000000,
    thanksTo: "Test source",
  };
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dd-leipzig-"));
  try {
    const checkpointFile = path.join(temp, "leipzig-checkpoint.json");
    const calls = [];
    const delays = [];
    let time = 1000;
    const snapshot = await fetchLeipzigSnapshot({
      query: "Haus",
      corpus: "deu_news_2012_1M",
      categories: ["der"],
      termsAcknowledged: true,
      checkpointFile,
      now: () => time,
      delay: async (ms) => {
        delays.push(ms);
        time += ms;
      },
      fetchImpl: async (url) => {
        calls.push(url);
        const parsed = new URL(url);
        if (parsed.pathname === "/ws/corpora") return response([corpusPayload()]);
        assert.equal(parsed.pathname, "/ws/words/deu_news_2012_1M/word/Haus");
        return response({ id: 843, word: "Haus", freq: 2122, wordRank: 743, frequencyClass: 8 });
      },
    });
    assert.equal(snapshot.source, "leipzig");
    assert.equal(snapshot.complete, true);
    assert.equal(snapshot.entries.length, 1);
    assert.equal(snapshot.entries[0].value, "Haus");
    assert.equal(snapshot.entries[0].sourceId, "deu_news_2012_1M:843");
    assert.equal(snapshot.entries[0].metadata.frequency, 2122);
    assert.equal(snapshot.entries[0].metadata.wordRank, 743);
    assert.equal(snapshot.entries[0].metadata.frequencyClass, 8);
    assert.ok(Math.abs(snapshot.entries[0].metadata.frequencyPerMillion - 106.1) < 1e-10);
    assert.equal(snapshot.entries[0].metadata.frequencyScope, "case-sensitive-word-form-not-lemma");
    assert.deepEqual(snapshot.entries[0].categories, ["der"]);
    assert.equal(snapshot.metadata.corpus.numberOfTokens, 20000000);
    assert.equal(snapshot.metadata.caseSensitive, true);
    assert.equal(snapshot.metadata.apiDeclaredLicense, "CC BY 4.0");
    assert.equal(snapshot.metadata.licenseReviewRequired, true);
    assert.deepEqual(delays, [1100]);
    assert.equal(calls.length, 2);

    const resumeCheckpoint = path.join(temp, "resume-checkpoint.json");
    const resumeCalls = [];
    const resumeOptions = {
      queries: ["Haus", "Häuser"],
      corpus: "deu_news_2012_1M",
      termsAcknowledged: true,
      checkpointFile: resumeCheckpoint,
      maxQueries: 1,
      fetchImpl: async (url) => {
        const parsed = new URL(url);
        if (parsed.pathname === "/ws/corpora") {
          resumeCalls.push("corpora");
          return response([corpusPayload()]);
        }
        const query = decodeURIComponent(parsed.pathname.split("/").pop());
        resumeCalls.push(query);
        return response({ id: query === "Haus" ? 843 : 844, word: query, freq: 10, wordRank: 100, frequencyClass: 5 });
      },
    };
    const first = await fetchLeipzigSnapshot(resumeOptions);
    assert.equal(first.complete, false);
    assert.deepEqual(first.continuation, { nextQuery: 1, phase: "word" });
    assert.deepEqual(first.entries.map((entry) => entry.value), ["Haus"]);
    const resumed = await fetchLeipzigSnapshot(resumeOptions);
    assert.equal(resumed.complete, true);
    assert.deepEqual(resumed.entries.map((entry) => entry.value), ["Haus", "Häuser"]);
    assert.deepEqual(resumeCalls, ["corpora", "Haus", "Häuser"]);
    await assert.rejects(
      () => fetchLeipzigSnapshot({ ...resumeOptions, corpus: "deu_news_2013_1M" }),
      (error) => error.code === "checkpoint-mismatch"
    );
    assert.equal(resumeCalls.length, 3);

    const unmatched = await fetchLeipzigSnapshot({
      query: "haus",
      corpus: "deu_news_2012_1M",
      termsAcknowledged: true,
      fetchImpl: async (url) => {
        if (new URL(url).pathname === "/ws/corpora") return response([corpusPayload()]);
        return response({ message: "not found" }, 404);
      },
    });
    assert.equal(unmatched.entries.length, 0);
    assert.deepEqual(unmatched.metadata.unmatchedQueries, ["haus"]);
    assert.equal(unmatched.complete, true);

    let unknownCorpusCalls = 0;
    await assert.rejects(
      () => fetchLeipzigSnapshot({
        query: "Haus",
        corpus: "missing_corpus",
        termsAcknowledged: true,
        fetchImpl: async () => {
          unknownCorpusCalls += 1;
          return response([corpusPayload()]);
        },
      }),
      (error) => error.code === "unknown-corpus"
    );
    assert.equal(unknownCorpusCalls, 1);

    await assert.rejects(
      () => fetchLeipzigSnapshot({
        query: "haus",
        corpus: "deu_news_2012_1M",
        termsAcknowledged: true,
        fetchImpl: async (url) => {
          if (new URL(url).pathname === "/ws/corpora") return response([corpusPayload()]);
          return response({ id: 843, word: "Haus", freq: 10, wordRank: 100, frequencyClass: 5 });
        },
      }),
      (error) => error.code === "response-mismatch"
    );
    await assert.rejects(
      () => fetchLeipzigSnapshot({
        query: "Haus",
        corpus: "deu_news_2012_1M",
        termsAcknowledged: true,
        fetchImpl: async (url) => {
          if (new URL(url).pathname === "/ws/corpora") return response([corpusPayload()]);
          return response({ id: 843, word: "Haus", freq: -1, wordRank: 100, frequencyClass: 5 });
        },
      }),
      (error) => error.code === "invalid-response"
    );
    await assert.rejects(() => fetchLeipzigSnapshot({ query: "Haus", corpus: "deu_news_2012_1M" }), (error) => error.code === "terms-required");
    await assert.rejects(() => fetchLeipzigSnapshot({ query: "Haus", corpus: "../secret", termsAcknowledged: true }), (error) => error.code === "invalid-options");
    await assert.rejects(() => fetchLeipzigSnapshot({ queries: ["Haus", "Haus"], corpus: "deu_news_2012_1M", termsAcknowledged: true }), (error) => error.code === "invalid-options");
    await assert.rejects(() => fetchLeipzigSnapshot({ query: "Haus", corpus: "deu_news_2012_1M", termsAcknowledged: true, requestIntervalMs: 500 }), (error) => error.code === "invalid-options");
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log("Leipzig adapter tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
