const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { fetchConfig } = require("./pipeline-cli");
const { ADAPTERS } = require("./adapters");

function response(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

async function main() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dd-adapter-cli-"));
  try {
    assert.equal(typeof ADAPTERS.dwds, "function");
    assert.equal(typeof ADAPTERS.leipzig, "function");
    assert.equal(typeof ADAPTERS.phond2, "function");
    const config = {
      query: "Schwertwal",
      language: "de",
      categories: ["tiere"],
      limit: 1,
      checkpointFile: "checkpoints/wikidata.json",
      output: "forbidden.json",
    };
    const configPath = path.join(temp, "wikidata-config.json");
    fs.writeFileSync(configPath, JSON.stringify(config));
    let calls = 0;
    const fetchImpl = async () => {
      calls += 1;
      return response({
        search: [{ id: "Q140", label: "Schwertwal", aliases: ["Orca"], match: { text: "Schwertwal" } }],
      });
    };
    const fetched = await fetchConfig("wikidata", configPath, null, { fetchImpl });
    assert.equal(fetched.output, null);
    assert.equal(fetched.snapshot.entries[0].externalId, "Q140");
    assert.equal(calls, 1);
    assert.equal(fs.existsSync(path.join(temp, "forbidden.json")), false);
    assert.equal(fs.existsSync(path.join(temp, "checkpoints", "wikidata.json")), true);

    const written = await fetchConfig("wikidata", configPath, "snapshots/wikidata.json", { fetchImpl });
    assert.equal(written.output, path.join(temp, "snapshots", "wikidata.json"));
    assert.equal(fs.existsSync(written.output), true);
    assert.equal(fs.existsSync(path.join(temp, "forbidden.json")), false);
    assert.deepEqual(fs.readdirSync(path.join(temp, "snapshots")), ["wikidata.json"]);
    assert.equal(calls, 1);

    await assert.rejects(() => fetchConfig("unknown", configPath, null, {}), /Unknown adapter/);
    await assert.rejects(() => fetchConfig("wikidata", configPath, configPath, { fetchImpl }), /Refusing to overwrite pipeline input/);
    await assert.rejects(() => fetchConfig("wikidata", configPath, "checkpoints/wikidata.json", { fetchImpl }), /must be different/);
    await assert.rejects(() => fetchConfig("wikidata", configPath, "snapshots/output.txt", { fetchImpl }), /Snapshots must use a .json extension/);

    const checkpointConfig = { ...config, checkpointFile: "checkpoint-config.json" };
    const checkpointConfigPath = path.join(temp, "checkpoint-config.json");
    fs.writeFileSync(checkpointConfigPath, JSON.stringify(checkpointConfig));
    await assert.rejects(() => fetchConfig("wikidata", checkpointConfigPath, null, { fetchImpl }), /Refusing to overwrite pipeline input with a checkpoint/);

    const secretConfigPath = path.join(temp, "secret-config.json");
    fs.writeFileSync(secretConfigPath, JSON.stringify({ username: "secret-user", query: "Berlin" }));
    await assert.rejects(
      () => fetchConfig("geonames", secretConfigPath, null, {
        adapter: async () => ({ source: "geonames", entries: [], metadata: { leak: "secret-user" } }),
      }),
      (error) => {
        assert.equal(error.message.includes("credential material"), true);
        assert.equal(error.message.includes("secret-user"), false);
        return true;
      }
    );

    await assert.rejects(
      () => fetchConfig("wikidata", configPath, null, { adapter: async () => null }),
      /invalid snapshot/
    );
    const previousEnvUsername = process.env.GEONAMES_USERNAME;
    process.env.GEONAMES_USERNAME = "env-secret";
    try {
      await assert.rejects(
        () => fetchConfig("geonames", secretConfigPath, null, {
          adapter: async () => ({ source: "geonames", entries: [], metadata: { leak: "env-secret" } }),
        }),
        (error) => {
          assert.equal(error.message.includes("credential material"), true);
          assert.equal(error.message.includes("env-secret"), false);
          return true;
        }
      );
    } finally {
      if (previousEnvUsername === undefined) delete process.env.GEONAMES_USERNAME;
      else process.env.GEONAMES_USERNAME = previousEnvUsername;
    }

    const geoConfigPath = path.join(temp, "geo-config.json");
    fs.writeFileSync(geoConfigPath, JSON.stringify({
      username: "secret-user",
      query: "Berlin",
      checkpointFile: "checkpoints/geo.json",
    }));
    const geo = await fetchConfig("geonames", geoConfigPath, null, {
      fetchImpl: async () => response({
        geonames: [{ geonameId: 1, name: "Berlin", toponymName: "Berlin", countryCode: "DE", featureClass: "P", featureCode: "PPLC", population: 3500000 }],
        totalResultsCount: 1,
      }),
    });
    assert.equal(geo.snapshot.entries[0].value, "Berlin");
    assert.equal(JSON.stringify(geo.snapshot).includes("secret-user"), false);
    assert.equal(fs.readFileSync(path.join(temp, "checkpoints", "geo.json"), "utf8").includes("secret-user"), false);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log("Adapter CLI integration tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
