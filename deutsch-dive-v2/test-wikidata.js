const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { fetchWikidataSnapshot } = require("./adapters/wikidata");
const { planPeopleEntries } = require("./people-entry-policy");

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
    assert.equal(first.entries[0].metadata.claims, undefined);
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
    const claimCalls = [];
    const claimFetch = async (url) => {
      claimCalls.push(url);
      const parsed = new URL(url);
      const action = parsed.searchParams.get("action");
      if (action === "wbsearchentities") {
        return { ok: true, status: 200, json: async () => ({ search: [{ id: "Q200", label: "Claim Person", aliases: [] }] }) };
      }
      const ids = (parsed.searchParams.get("ids") || "").split("|");
      const entities = {};
      for (const id of ids) {
        if (id === "Q200") entities[id] = { claims: { P31: [{ mainsnak: { datavalue: { value: { id: "Q5" } } } }], P27: [{ mainsnak: { datavalue: { value: { id: "Q30" } } } }], P19: [{ mainsnak: { datavalue: { value: { id: "Q300" } } } }] } };
        if (id === "Q300") entities[id] = { claims: { P131: [{ mainsnak: { datavalue: { value: { id: "Q400" } } } }] } };
        if (id === "Q400") entities[id] = { claims: { P17: [{ mainsnak: { datavalue: { value: { id: "Q183" } } } }] } };
      }
      return { ok: true, status: 200, json: async () => ({ entities }) };
    };
    const enriched = await fetchWikidataSnapshot({
      query: "claim",
      categories: ["personen"],
      includeClaims: true,
      birthplaceDepth: 2,
      limit: 1,
      fetchImpl: claimFetch,
      delay: async () => {},
    });
    assert.equal(enriched.entries.length, 1);
    assert.equal(enriched.entries[0].metadata.claims.P27.length, 1);
    assert.equal(enriched.entries[0].metadata.placeClaims.Q400.P17.length, 1);
    assert.equal(enriched.metadata.claimRequests, 3);
    assert.equal(claimCalls.filter((url) => new URL(url).searchParams.get("action") === "wbgetentities").length, 3);
    const enrichedPlan = planPeopleEntries(enriched.entries, { policy: { mode: "birthplace", licenseReviewRequired: false } });
    assert.equal(enrichedPlan.groups[0].status, "eligible-for-review");
    assert.equal(enrichedPlan.appliedEntries.length, 0);

    await assert.rejects(
      () => fetchWikidataSnapshot({ query: "claim", includeClaims: true, maxClaimRequests: 1, limit: 1, fetchImpl: claimFetch, delay: async () => {} }),
      (error) => error.code === "claim-request-limit"
    );
    await assert.rejects(() => fetchWikidataSnapshot({ query: "claim", includeClaims: true, birthplaceDepth: 6 }), (error) => error.code === "invalid-options");
    await assert.rejects(() => fetchWikidataSnapshot({ query: "claim", includeClaims: true, claimProperties: ["bad"] }), (error) => error.code === "invalid-options");
    const resumeFile = path.join(temp, "claim-resume.json");
    const noPlaceFetch = async (url) => {
      const action = new URL(url).searchParams.get("action");
      if (action === "wbsearchentities") return { ok: true, status: 200, json: async () => ({ search: [{ id: "Q201", label: "Resume Person" }] }) };
      return { ok: true, status: 200, json: async () => ({ entities: { Q201: { claims: { P31: [{ mainsnak: { datavalue: { value: { id: "Q5" } } } }] } } } }) };
    };
    const resumeOptions = { query: "resume", includeClaims: true, limit: 1, checkpointFile: resumeFile, fetchImpl: noPlaceFetch, delay: async () => {} };
    await fetchWikidataSnapshot({ ...resumeOptions, maxClaimRequests: 1 });
    const resumedClaims = await fetchWikidataSnapshot({ ...resumeOptions, maxClaimRequests: 2 });
    assert.equal(resumedClaims.metadata.claimRequests, 1);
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
