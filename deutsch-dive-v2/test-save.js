const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const {
  FORMAT,
  SAVE_VERSION,
  SAVE_KEY,
  BACKUP_KEY,
  CORRUPT_KEY,
  LEGACY_KEYS,
  defaultData,
  stableStringify,
  integrityHash,
  checksumBody,
  normalizeData,
  createEnvelope,
  parseEnvelope,
  createSaveStore,
} = require("./save");

const NOW = () => "2026-01-01T00:00:00.000Z";

function storageStub(initial) {
  const values = new Map(Object.entries(initial || {}));
  return {
    values,
    failKey: null,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) {
      if (this.failKey === key) throw new Error("quota exceeded");
      values.set(key, String(value));
    },
  };
}

function vaultEntry(word) {
  return { word: word || "Hund", points: 85, prompt: "Nenne ein Tier!", date: "2025-12-31", gameMode: "dive" };
}

function rankingEntry(team, score) {
  return { team: team || "Team A", score: score === undefined ? 100 : score, depth: 1000, date: "2025-12-31", gameMode: "dive" };
}

function versionedEnvelope(version, data) {
  const envelope = { format: FORMAT, version, updatedAt: NOW(), data };
  envelope.checksum = integrityHash(checksumBody(envelope));
  return envelope;
}

assert.equal(stableStringify({ b: 1, a: { d: 2, c: 3 } }), stableStringify({ a: { c: 3, d: 2 }, b: 1 }));
assert.equal(integrityHash("abc"), integrityHash("abc"));
assert.notEqual(integrityHash("abc"), integrityHash("abd"));
assert.deepEqual(defaultData(), { settings: { gameMode: "dive", diveMode: "schnupper", muted: false, voice: null }, vault: [], ranking: [] });

{
  const storage = storageStub();
  const store = createSaveStore(storage, { now: NOW });
  assert.deepEqual(store.get(), defaultData());
  assert.equal(store.getMeta().source, "default");
  assert.equal(JSON.parse(storage.values.get(SAVE_KEY)).version, SAVE_VERSION);
  assert.ok(storage.values.get(BACKUP_KEY));
  store.update((data) => {
    data.settings.diveMode = "tief";
    data.vault.push(vaultEntry());
    data.ranking.push(rankingEntry());
  });
  const firstPrimary = storage.values.get(SAVE_KEY);
  store.update((data) => { data.settings.muted = true; });
  const backup = JSON.parse(storage.values.get(BACKUP_KEY));
  assert.equal(backup.data.settings.muted, false);
  assert.equal(backup.data.settings.diveMode, "tief");
  assert.equal(backup.data.vault.length, 1);
  assert.notEqual(storage.values.get(SAVE_KEY), firstPrimary);
  const reloaded = createSaveStore(storage, { now: NOW });
  assert.equal(reloaded.get().settings.muted, true);
  assert.equal(reloaded.get().settings.diveMode, "tief");
  assert.equal(reloaded.getMeta().source, "primary");

  const tampered = JSON.parse(storage.values.get(SAVE_KEY));
  tampered.data.settings.muted = false;
  tampered.data.vault[0].word = "Tampered";
  storage.values.set(SAVE_KEY, JSON.stringify(tampered));
  const recovered = createSaveStore(storage, { now: NOW });
  const recoveredData = recovered.get();
  assert.equal(recovered.getMeta().source, "backup");
  assert.equal(recoveredData.settings.muted, false);
  assert.equal(recoveredData.settings.diveMode, "tief");
  assert.equal(recoveredData.vault[0].word, "Hund");
  assert.ok(recovered.getMeta().issues.some((issue) => issue.includes("Primary save rejected")));
  assert.ok(storage.values.get(CORRUPT_KEY));
  assert.equal(parseEnvelope(storage.values.get(SAVE_KEY)).data.vault[0].word, "Hund");
}

{
  const storage = storageStub();
  const initial = createSaveStore(storage, { now: NOW });
  initial.update((data) => { data.settings.diveMode = "tief"; });
  const validPrimary = storage.values.get(SAVE_KEY);
  storage.values.set(BACKUP_KEY, "not json");
  const repaired = createSaveStore(storage, { now: NOW });
  assert.equal(repaired.getMeta().source, "primary");
  assert.ok(repaired.getMeta().issues.some((issue) => issue.includes("repaired")));
  assert.equal(parseEnvelope(storage.values.get(BACKUP_KEY)).data.settings.diveMode, "tief");
  assert.equal(storage.values.get(SAVE_KEY), validPrimary);
}

{
  const storage = storageStub({
    [LEGACY_KEYS.vault]: JSON.stringify([vaultEntry(), { word: "", points: 85, prompt: "bad", date: "bad" }]),
    [LEGACY_KEYS.ranking]: JSON.stringify([rankingEntry("Team A", 50), rankingEntry("Team A", 100), rankingEntry("Team B", 75)]),
    [LEGACY_KEYS.gameMode]: "cruise",
    [LEGACY_KEYS.muted]: "1",
    [LEGACY_KEYS.voice]: "Anna",
  });
  const legacyVault = storage.values.get(LEGACY_KEYS.vault);
  const store = createSaveStore(storage, { now: NOW });
  const data = store.get();
  assert.equal(store.getMeta().source, "legacy");
  assert.equal(store.getMeta().migratedFrom, 0);
  assert.equal(data.settings.gameMode, "cruise");
  assert.equal(data.settings.diveMode, "schnupper");
  assert.equal(data.settings.muted, true);
  assert.equal(data.settings.voice, "Anna");
  assert.equal(data.vault.length, 1);
  assert.equal(data.vault[0].gameMode, "dive");
  assert.equal(data.ranking.length, 2);
  assert.equal(data.ranking[0].score, 100);
  assert.ok(store.getMeta().issues.some((issue) => issue.includes("vault")));
  assert.equal(storage.values.get(LEGACY_KEYS.vault), legacyVault, "legacy keys remain as a safety copy");
  assert.equal(JSON.parse(storage.values.get(SAVE_KEY)).version, SAVE_VERSION);
}

{
  const storage = storageStub();
  const store = createSaveStore(storage, { now: NOW });
  const v1 = versionedEnvelope(1, {
    settings: { gameMode: "cruise", muted: false, voice: null },
    vault: [{ word: "Hund", points: 85, prompt: "Tier", date: "2025-01-01" }],
    ranking: [{ team: "Team A", score: 100, depth: 1000, date: "2025-01-01" }],
  });
  const migrated = store.import(JSON.stringify(v1));
  assert.equal(store.getMeta().migratedFrom, 1);
  assert.equal(migrated.settings.diveMode, "schnupper");
  assert.equal(migrated.vault[0].gameMode, "dive");
  assert.equal(migrated.ranking[0].gameMode, "dive");
  const future = versionedEnvelope(SAVE_VERSION + 1, defaultData());
  assert.throws(() => store.import(JSON.stringify(future)), /Unsupported save version/);
  const current = store.get();
  const tampered = JSON.parse(store.export());
  tampered.data.settings.gameMode = "dive";
  assert.throws(() => store.import(JSON.stringify(tampered)), /checksum mismatch/);
  assert.deepEqual(store.get(), current, "failed import leaves current data unchanged");
}

{
  const storage = storageStub();
  const source = createSaveStore(storage, { now: NOW });
  source.update((data) => {
    data.settings.gameMode = "cruise";
    data.settings.diveMode = "tief";
    data.vault.push(vaultEntry("Orca"));
    data.ranking.push(rankingEntry("Team C", 300));
  });
  const exported = source.export();
  const targetStorage = storageStub();
  const target = createSaveStore(targetStorage, { now: NOW });
  const imported = target.import(exported);
  assert.deepEqual(imported, source.get());
  assert.equal(target.getMeta().source, "import");
  assert.deepEqual(parseEnvelope(exported).data, source.get());
  const unversioned = JSON.parse(exported).data;
  const legacyImport = createSaveStore(storageStub(), { now: NOW });
  assert.deepEqual(legacyImport.import(unversioned), source.get());
}

{
  assert.throws(() => normalizeData({ settings: { gameMode: "bad", diveMode: "schnupper", muted: false, voice: null }, vault: [], ranking: [] }), /Invalid save settings/);
  assert.throws(() => normalizeData({ settings: { gameMode: "dive", diveMode: "schnupper", muted: false, voice: null }, vault: [vaultEntry()], ranking: [rankingEntry("A", 701)] }), /Invalid ranking score/);
  assert.throws(() => normalizeData({ settings: { gameMode: "dive", diveMode: "schnupper", muted: false, voice: null }, vault: [{ ...vaultEntry(), points: "85" }], ranking: [] }), /Invalid vault points/);
  assert.throws(() => normalizeData({ settings: { gameMode: "dive", diveMode: "schnupper", muted: false, voice: null }, vault: [{ ...vaultEntry(), word: "Bad\nWord" }], ranking: [] }), /Invalid vault word/);
  assert.throws(() => normalizeData({ settings: { gameMode: "dive", diveMode: "schnupper", muted: false, voice: null }, vault: Array.from({ length: 201 }, () => vaultEntry()), ranking: [] }), /limits/);
  const deduped = normalizeData({
    settings: { gameMode: "dive", diveMode: "schnupper", muted: false, voice: null },
    vault: [vaultEntry("Hund"), vaultEntry("hund")],
    ranking: [rankingEntry("Team", 10), rankingEntry("Team", 20)],
  });
  assert.equal(deduped.vault.length, 1);
  assert.equal(deduped.ranking.length, 1);
  assert.equal(deduped.ranking[0].score, 20);
}

{
  const storage = storageStub();
  const store = createSaveStore(storage, { now: NOW });
  store.update((data) => { data.settings.diveMode = "tief"; });
  const primaryBefore = storage.values.get(SAVE_KEY);
  storage.failKey = BACKUP_KEY;
  store.update((data) => { data.settings.muted = true; });
  assert.equal(store.getMeta().lastPersisted, false);
  assert.equal(storage.values.get(SAVE_KEY), primaryBefore, "backup failure aborts primary replacement");
  assert.equal(store.get().settings.muted, true, "in-memory state remains usable");
  storage.failKey = null;
  store.update((data) => { data.settings.voice = "Anna"; });
  assert.equal(store.getMeta().lastPersisted, true);
  const beforeFailedImport = store.get();
  storage.failKey = SAVE_KEY;
  assert.throws(() => store.import(createEnvelope(defaultData(), NOW)), /could not be persisted/);
  assert.deepEqual(store.get(), beforeFailedImport);
}

{
  const windowStub = { localStorage: storageStub() };
  const code = fs.readFileSync(path.join(__dirname, "save.js"), "utf8");
  new Function("window", "module", code)(windowStub, undefined);
  assert.ok(windowStub.DD.save);
  assert.deepEqual(windowStub.DD.save.get(), defaultData());
}

console.log("Save integrity, migration, recovery, import/export, and failure tests passed");
