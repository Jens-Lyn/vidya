const assert = require("assert");
const {
  compactGroups,
  fetchPhond2Snapshot,
  parsePhond2LemmaRows,
  PHOND2_ENDPOINT,
} = require("./adapters/phond2");
const { AdapterError } = require("./adapters/source-utils");

function lemmaHtml(rows) {
  const columns = [[], [], [], [], []];
  rows.forEach((row, index) => {
    const [value, lexicalClass = "L", pos = "SUBST", stts = "NN", href = "lemma-" + (index + 1) + ".html"] = row;
    columns[0].push(index + 1);
    columns[1].push("<a href = '" + href + "'>" + value + "</a>");
    columns[2].push(lexicalClass);
    columns[3].push(pos);
    columns[4].push(stts);
  });
  return "<html><script type=\"application/json\">" + JSON.stringify({ x: { data: columns } }) + "</script></html>";
}

const rows = [
  ["Abend"],
  ["abend", "L", "SUBST", "NN", "abend.html"],
  ["laufen", "L", "VERB", "VVINF"],
  ["schön", "L", "ADJ", "ADJA"],
  ["zu Hause", "L", "ADV", "ADV"],
  ["Fisch|Hund"],
  ["ge", "G", "PART", "PTKAA"],
  ["Muell"],
  ["Müll", "L", "SUBST", "NN", "muell.html"],
  ["Fragment", "L", "JUNK", "JUNK"],
];
const html = lemmaHtml(rows);
const parsed = parsePhond2LemmaRows(html);
assert.equal(parsed.length, rows.length);
assert.equal(parsed[0].value, "Abend");
assert.equal(parsed[0].pageUrl, "https://www.regionalsprache.de/phonD2/lemma-1.html");
assert.throws(() => parsePhond2LemmaRows("<html></html>"), /dataset was not found/);
assert.throws(() => parsePhond2LemmaRows("<script type=\"application/json\">not json</script>"), /dataset was not found/);
assert.throws(() => parsePhond2LemmaRows(lemmaHtml([["Abend", "L", "SUBST", "NN", "https://example.test/abend"]])), /Unexpected PhonD2 lemma link/);
assert.throws(() => parsePhond2LemmaRows(lemmaHtml([["<b>Abend</b>"]])), /Invalid PhonD2 lemma row/);
assert.equal(parsePhond2LemmaRows(lemmaHtml([["Mu\u0308ll"]]))[0].value, "Müll");

const compact = compactGroups(parsed, false);
assert.equal(compact.groups.length, 4);
assert.deepEqual(compact.excluded, { grammemes: 1, multiword: 1, unsafe: 1, junk: 1 });
const withColon = compactGroups([...parsed, { ...parsed[0], row: 11, value: "Fisch:Hund" }], false);
assert.equal(withColon.excluded.unsafe, 2);
assert.equal(withColon.groups.length, 4);
const abend = compact.groups.find((group) => group.key === "abend");
assert.equal(abend.rows.length, 2);
assert.deepEqual(abend.rows.map((row) => row.row), [1, 2]);
const muell = compact.groups.find((group) => group.key === "muell");
assert.deepEqual(muell.rows.map((row) => row.value), ["Muell", "Müll"]);
assert.equal(compactGroups(parsed, true).groups.length, 5);

async function main() {
  await assert.rejects(() => fetchPhond2Snapshot({ fetchImpl: async () => ({ ok: true, text: async () => html }) }), (error) => {
    assert.equal(error instanceof AdapterError, true);
    assert.equal(error.code, "terms-required");
    return true;
  });
  await assert.rejects(() => fetchPhond2Snapshot({ termsAcknowledged: true, checkpointFile: "unused.json" }), /does not support checkpoints/);
  let requests = 0;
  const options = {
    termsAcknowledged: true,
    retrievedAt: "2026-01-02T03:04:05.000Z",
    fetchImpl: async (url, request) => {
      requests += 1;
      assert.equal(url, PHOND2_ENDPOINT);
      assert.equal(request.headers.Accept, "text/html, text/plain;q=0.9");
      return { ok: true, status: 200, text: async () => html };
    },
  };
  const first = await fetchPhond2Snapshot({ ...options, limit: 2 });
  assert.equal(requests, 1);
  assert.equal(first.source, "phond2");
  assert.equal(first.retrievedAt, options.retrievedAt);
  assert.equal(first.complete, false);
  assert.equal(first.continuation, 2);
  assert.equal(first.entries.length, 2);
  assert.equal(first.metadata.rowsRead, rows.length);
  assert.equal(first.metadata.uniqueForms, 4);
  assert.equal(first.metadata.duplicatesCollapsed, 2);
  assert.equal(first.metadata.meaningVerificationRequired, true);
  assert.equal(first.metadata.licenseReviewRequired, true);
  assert.equal(first.entries[0].metadata.reviewRequired, true);
  assert.equal(first.entries[0].metadata.meaningVerified, false);
  assert.deepEqual(first.entries[0].metadata.displayForms, ["Abend", "abend"]);
  assert.deepEqual(first.entries[0].metadata.sourceRows, [1, 2]);
  assert.equal(first.entries[0].metadata.alternatePageUrls.length, 1);
  const second = await fetchPhond2Snapshot({ ...options, limit: 2, offset: 1 });
  assert.equal(second.complete, false);
  assert.equal(second.continuation, 3);
  assert.deepEqual(second.entries.find((entry) => entry.value === "laufen").categories, ["verben"]);
  assert.deepEqual(second.entries.find((entry) => entry.value === "schön").categories, ["adjektive"]);
  const last = await fetchPhond2Snapshot({ ...options, limit: 2, offset: 3 });
  assert.equal(last.complete, true);
  assert.equal(last.continuation, null);
  assert.equal(last.entries.length, 1);
  assert.equal(last.entries[0].value, "Muell");
  assert.deepEqual(last.entries[0].metadata.displayForms, ["Muell", "Müll"]);
  const withGrammemes = await fetchPhond2Snapshot({ ...options, includeGrammemes: true });
  assert.equal(withGrammemes.metadata.uniqueForms, 5);
  assert.equal(withGrammemes.entries.some((entry) => entry.value === "ge"), true);
  await assert.rejects(() => fetchPhond2Snapshot({ ...options, offset: -1 }), /offset/);
  await assert.rejects(() => fetchPhond2Snapshot({ ...options, limit: 0 }), /limit/);
  console.log("PhonD2 adapter tests passed");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
