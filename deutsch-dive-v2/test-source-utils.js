const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  AdapterError,
  buildUrl,
  createFetcher,
  createTextFetcher,
  createSnapshot,
  loadCheckpoint,
  sanitizeUrl,
  saveCheckpoint,
  writeJsonAtomic,
} = require("./adapters/source-utils");

async function main() {
  const url = buildUrl("https://example.test/api", { q: "Schwertwal", country: ["DE", "AT"], skip: null });
  assert.equal(url.includes("q=Schwertwal"), true);
  assert.equal(url.includes("country=DE&country=AT"), true);
  assert.equal(url.includes("skip"), false);
  const sanitized = sanitizeUrl("https://example.test/api?username=secret&q=Fisch&token=abc123", ["abc123"]);
  assert.equal(sanitized.includes("secret"), false);
  assert.equal(sanitized.includes("abc123"), false);
  assert.equal(sanitized.includes("username"), false);
  assert.equal(sanitized.includes("token"), false);
  assert.equal(sanitized.includes("q=Fisch"), true);

  let calls = 0;
  const delays = [];
  const fetchJson = createFetcher({
    maxRetries: 1,
    retryDelayMs: 5,
    delay: async (ms) => delays.push(ms),
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) return { ok: false, status: 429, headers: { get: () => "0" } };
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
  });
  assert.deepEqual(await fetchJson("https://example.test/api"), { ok: true });
  assert.equal(calls, 2);
  assert.deepEqual(delays, [0]);
  assert.throws(() => createFetcher({ userAgent: "bad\nagent" }), /Invalid user agent/);
  assert.throws(() => createFetcher({ responseType: "xml" }), /Unsupported response type/);
  const fetchText = createTextFetcher({
    maxRetries: 0,
    fetchImpl: async (url, request) => {
      assert.equal(request.headers.Accept, "text/html, text/plain;q=0.9");
      return { ok: true, status: 200, text: async () => "<html>Fisch</html>" };
    },
  });
  assert.equal(await fetchText("https://example.test/lemma"), "<html>Fisch</html>");
  const invalidText = createTextFetcher({
    maxRetries: 0,
    secrets: ["abc123"],
    fetchImpl: async () => ({ ok: true, status: 200, text: async () => { throw new Error("abc123"); } }),
  });
  await assert.rejects(() => invalidText("https://example.test/?token=abc123"), (error) => {
    assert.equal(error.code, "invalid-text");
    assert.equal(error.message.includes("abc123"), false);
    return true;
  });

  const failing = createFetcher({
    maxRetries: 0,
    secrets: ["abc123"],
    fetchImpl: async () => ({ ok: false, status: 401 }),
  });
  await assert.rejects(
    () => failing("https://example.test/api?username=secret&token=abc123"),
    (error) => {
      assert.equal(error instanceof AdapterError, true);
      assert.equal(error.message.includes("secret"), false);
      assert.equal(error.message.includes("abc123"), false);
      assert.equal(error.status, 401);
      return true;
    }
  );

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dd-source-utils-"));
  try {
    const checkpoint = path.join(temp, "checkpoint.json");
    saveCheckpoint(checkpoint, { fingerprint: "one", continuation: 4, entries: [] });
    assert.equal(loadCheckpoint(checkpoint, { fingerprint: "one" }).continuation, 4);
    assert.throws(() => loadCheckpoint(checkpoint, { fingerprint: "two" }), /does not match/);
    const output = path.join(temp, "nested", "snapshot.json");
    writeJsonAtomic(output, { ok: true });
    assert.deepEqual(JSON.parse(fs.readFileSync(output, "utf8")), { ok: true });
    const snapshot = createSnapshot({
      source: "test",
      license: "CC0",
      termsUrl: "https://example.test/terms",
      entries: [{ value: " Fisch ", id: "Q152" }],
    });
    assert.equal(snapshot.entries[0].value, "Fisch");
    assert.equal(snapshot.entries[0].sourceId, "Q152");
    assert.throws(() => createSnapshot({ source: "test", license: "CC0", termsUrl: "x", entries: [{ value: "Fisch" }] }), /sourceId/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
  console.log("Source utility tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
