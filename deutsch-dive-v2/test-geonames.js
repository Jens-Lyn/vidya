const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { fetchGeonamesSnapshot } = require("./adapters/geonames");

function response(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dd-geonames-"));
  const previousUsername = process.env.GEONAMES_USERNAME;
  try {
    const checkpointFile = path.join(temp, "geonames-checkpoint.json");
    const calls = [];
    const berlin = {
      geonameId: 1,
      name: "Berlin",
      toponymName: "Berlin",
      countryCode: "DE",
      featureClass: "P",
      featureCode: "PPLC",
      population: 3500000,
      alternateNames: "Berlin,Berolina",
      adminName1: "Berlin",
    };
    const smallville = {
      geonameId: 2,
      name: "Smallville",
      toponymName: "Smallville",
      countryCode: "DE",
      featureClass: "P",
      featureCode: "PPL",
      population: 1000,
      alternateNames: "",
    };
    const fetchImpl = async (url) => {
      calls.push(url);
      const startRow = new URL(url).searchParams.get("startRow");
      return response({
        geonames: [startRow === "0" ? berlin : smallville],
        totalResultsCount: 2,
      });
    };
    const options = {
      username: "secret-user",
      query: "Ber",
      country: "DE",
      checkpointFile,
      fetchImpl,
      maxRetries: 0,
    };
    const first = await fetchGeonamesSnapshot({ ...options, limit: 1 });
    assert.equal(first.complete, false);
    assert.equal(first.continuation.startRow, 1);
    assert.equal(first.entries.length, 1);
    assert.equal(first.entries[0].value, "Berlin");
    assert.equal(first.entries[0].externalId, "geonames:1");
    assert.deepEqual(first.entries[0].categories, ["staedte"]);
    assert.deepEqual(first.entries[0].metadata.alternateNames, ["Berlin", "Berolina"]);
    assert.equal(first.entries[0].metadata.reviewRequired, false);
    assert.equal(JSON.stringify(first).includes("secret-user"), false);
    assert.equal(fs.readFileSync(checkpointFile, "utf8").includes("secret-user"), false);

    const resumed = await fetchGeonamesSnapshot({ ...options, limit: 2 });
    assert.equal(resumed.complete, true);
    assert.equal(resumed.entries.length, 2);
    assert.equal(resumed.entries[1].value, "Smallville");
    assert.equal(resumed.entries[1].metadata.reviewRequired, true);
    assert.equal(resumed.metadata.reviewPlaces, 1);
    assert.deepEqual(calls.map((url) => new URL(url).searchParams.get("startRow")), ["0", "1"]);
    assert.equal(new URL(calls[0]).searchParams.get("country"), "DE");
    assert.equal(new URL(calls[0]).searchParams.get("featureClass"), "P");

    const alternate = await fetchGeonamesSnapshot({
      username: "secret-user",
      query: "Berlin",
      limit: 1,
      includeAlternateNames: true,
      fetchImpl: async () => response({ geonames: [berlin], totalResultsCount: 1 }),
    });
    assert.equal(alternate.entries.length, 2);
    assert.equal(alternate.entries[1].value, "Berolina");
    assert.equal(alternate.entries[1].metadata.nameType, "alternate-name-review");
    assert.equal(alternate.entries[1].metadata.reviewRequired, true);
    assert.equal(alternate.entries[1].aliasOf, undefined);

    const filtered = await fetchGeonamesSnapshot({
      username: "secret-user",
      query: "test",
      limit: 10,
      fetchImpl: async () => response({
        geonames: [
          { ...berlin, geonameId: 3, countryCode: "US" },
          { ...smallville, geonameId: 4, featureCode: "PPLL" },
        ],
        totalResultsCount: 2,
      }),
    });
    assert.equal(filtered.entries.length, 0);
    const populationFiltered = await fetchGeonamesSnapshot({
      username: "secret-user",
      query: "test",
      minPopulation: 5000,
      limit: 10,
      fetchImpl: async () => response({ geonames: [smallville], totalResultsCount: 1 }),
    });
    assert.equal(populationFiltered.entries.length, 0);

    await assert.rejects(
      () => fetchGeonamesSnapshot({
        username: "secret-user",
        query: "test",
        maxRetries: 0,
        fetchImpl: async () => ({ ok: false, status: 401 }),
      }),
      (error) => {
        assert.equal(error.message.includes("secret-user"), false);
        assert.equal(error.message.includes("username"), false);
        return true;
      }
    );
    await assert.rejects(
      () => fetchGeonamesSnapshot({
        username: "secret-user",
        query: "test",
        fetchImpl: async () => response({ status: { message: "invalid user secret-user" } }),
      }),
      (error) => {
        assert.equal(error.message.includes("secret-user"), false);
        assert.equal(error.message.includes("[redacted]"), true);
        return true;
      }
    );
    await assert.rejects(() => fetchGeonamesSnapshot({ username: "secret-user" }), (error) => error.code === "invalid-options");
    delete process.env.GEONAMES_USERNAME;
    await assert.rejects(() => fetchGeonamesSnapshot({ query: "Berlin" }), /GeoNames username/);
  } finally {
    if (previousUsername === undefined) delete process.env.GEONAMES_USERNAME;
    else process.env.GEONAMES_USERNAME = previousUsername;
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log("GeoNames adapter tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
