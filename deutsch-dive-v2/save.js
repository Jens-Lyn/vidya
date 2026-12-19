(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    let storage = null;
    try { storage = root.localStorage; } catch (error) {}
    root.DD = root.DD || {};
    root.DD.save = api.createSaveStore(storage);
  }
})(typeof window !== "undefined" ? window : null, function () {
  const FORMAT = "deutschdive-save";
  const SAVE_VERSION = 2;
  const SAVE_KEY = "deutschdive2:save";
  const BACKUP_KEY = "deutschdive2:save:backup";
  const CORRUPT_KEY = "deutschdive2:save:corrupt";
  const LEGACY_KEYS = Object.freeze({
    vault: "deutschdive2:vault",
    ranking: "deutschdive2:ranking",
    gameMode: "deutschdive2:gameMode",
    muted: "deutschdive2:muted",
    voice: "deutschdive2:voice",
  });
  const GAME_MODES = new Set(["dive", "cruise"]);
  const DIVE_MODES = new Set(["schnupper", "tief"]);

  function plainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function defaultData() {
    return {
      settings: { gameMode: "dive", diveMode: "schnupper", muted: false, voice: null },
      vault: [],
      ranking: [],
    };
  }

  function stableStringify(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stableStringify(value[key])).join(",") + "}";
  }

  function integrityHash(value) {
    const text = typeof value === "string" ? value : stableStringify(value);
    let first = 0x811c9dc5;
    let second = 0x9e3779b9;
    for (let index = 0; index < text.length; index++) {
      const code = text.charCodeAt(index);
      first = Math.imul(first ^ code, 16777619);
      second = Math.imul(second ^ code, 2246822519);
      second ^= second >>> 13;
    }
    return (first >>> 0).toString(16).padStart(8, "0") + (second >>> 0).toString(16).padStart(8, "0") + text.length.toString(16);
  }

  function checksumBody(envelope) {
    return stableStringify({
      format: envelope.format,
      version: envelope.version,
      updatedAt: envelope.updatedAt,
      data: envelope.data,
    });
  }

  function text(value, maximum, label, allowEmpty) {
    if (typeof value !== "string" || (!allowEmpty && !value.trim()) || value.length > maximum || /[\u0000-\u001f]/.test(value)) {
      throw new Error("Invalid " + label);
    }
    return allowEmpty ? value : value.trim();
  }

  function normalizeVaultEntry(entry, strict) {
    try {
      if (!plainObject(entry)) throw new Error("Invalid vault entry");
      const points = entry.points;
      if (!Number.isInteger(points) || points < 0 || points > 100) throw new Error("Invalid vault points");
      const gameMode = entry.gameMode || "dive";
      if (!GAME_MODES.has(gameMode)) throw new Error("Invalid vault game mode");
      return {
        word: text(entry.word, 200, "vault word", false),
        points,
        prompt: text(entry.prompt, 500, "vault prompt", true),
        date: text(entry.date, 200, "vault date", false),
        gameMode,
      };
    } catch (error) {
      if (strict) throw error;
      return null;
    }
  }

  function normalizeRankingEntry(entry, strict) {
    try {
      if (!plainObject(entry)) throw new Error("Invalid ranking entry");
      const score = entry.score;
      const depth = entry.depth;
      if (!Number.isInteger(score) || score < 0 || score > 700) throw new Error("Invalid ranking score");
      if (!Number.isFinite(depth) || depth < 0 || depth > 12000) throw new Error("Invalid ranking progress");
      const gameMode = entry.gameMode || "dive";
      if (!GAME_MODES.has(gameMode)) throw new Error("Invalid ranking game mode");
      return {
        team: text(entry.team, 100, "team name", false),
        score,
        depth,
        date: text(entry.date, 200, "ranking date", false),
        gameMode,
      };
    } catch (error) {
      if (strict) throw error;
      return null;
    }
  }

  function normalizeData(data, options) {
    const opts = options || {};
    const strict = opts.strict !== false;
    if (!plainObject(data) || !plainObject(data.settings) || !Array.isArray(data.vault) || !Array.isArray(data.ranking)) {
      throw new Error("Invalid save data shape");
    }
    if (strict && (data.vault.length > 200 || data.ranking.length > 50)) throw new Error("Save collections exceed their limits");
    const settings = data.settings;
    const gameMode = settings.gameMode || "dive";
    const diveMode = settings.diveMode || "schnupper";
    if (!GAME_MODES.has(gameMode) || !DIVE_MODES.has(diveMode) || typeof settings.muted !== "boolean") throw new Error("Invalid save settings");
    if (settings.voice !== null && settings.voice !== undefined && typeof settings.voice !== "string") throw new Error("Invalid voice setting");
    const voice = settings.voice === undefined ? null : settings.voice;
    if (voice !== null) text(voice, 200, "voice setting", true);
    const vault = [];
    const vaultKeys = new Set();
    const vaultSource = strict ? data.vault : data.vault.slice(-200);
    for (const raw of vaultSource) {
      const entry = normalizeVaultEntry(raw, strict);
      if (!entry) continue;
      const key = entry.gameMode + ":" + entry.word.toLowerCase();
      if (vaultKeys.has(key)) continue;
      vaultKeys.add(key);
      vault.push(entry);
    }
    const rankingByTeam = new Map();
    const rankingSource = strict ? data.ranking : data.ranking.slice(0, 100);
    for (const raw of rankingSource) {
      const entry = normalizeRankingEntry(raw, strict);
      if (!entry) continue;
      const key = entry.gameMode + ":" + entry.team.toLowerCase();
      const previous = rankingByTeam.get(key);
      if (!previous || entry.score > previous.score) rankingByTeam.set(key, entry);
    }
    const ranking = [...rankingByTeam.values()].sort((a, b) => b.score - a.score || a.team.localeCompare(b.team)).slice(0, 50);
    return {
      settings: { gameMode, diveMode, muted: settings.muted, voice },
      vault: vault.slice(-200),
      ranking,
    };
  }

  function migrateData(data, fromVersion) {
    if (!Number.isInteger(fromVersion) || fromVersion < 0 || fromVersion > SAVE_VERSION) throw new Error("Unsupported save version");
    let migrated = clone(data);
    if (fromVersion === 0) {
      migrated = {
        settings: {
          gameMode: migrated.gameMode || (migrated.settings && migrated.settings.gameMode) || "dive",
          muted: migrated.muted === true || Boolean(migrated.settings && migrated.settings.muted === true),
          voice: migrated.voice || (migrated.settings && migrated.settings.voice) || null,
        },
        vault: Array.isArray(migrated.vault) ? migrated.vault : [],
        ranking: Array.isArray(migrated.ranking) ? migrated.ranking : [],
      };
      fromVersion = 1;
    }
    if (fromVersion === 1) {
      migrated = {
        settings: {
          gameMode: migrated.settings.gameMode || "dive",
          diveMode: migrated.settings.diveMode || "schnupper",
          muted: migrated.settings.muted === true,
          voice: migrated.settings.voice || null,
        },
        vault: migrated.vault.map((entry) => ({ ...entry, gameMode: entry.gameMode || "dive" })),
        ranking: migrated.ranking.map((entry) => ({ ...entry, gameMode: entry.gameMode || "dive" })),
      };
    }
    return normalizeData(migrated, { strict: true });
  }

  function createEnvelope(data, now) {
    const normalized = normalizeData(data, { strict: true });
    const timestamp = new Date(now()).toISOString();
    const envelope = { format: FORMAT, version: SAVE_VERSION, updatedAt: timestamp, data: normalized };
    envelope.checksum = integrityHash(checksumBody(envelope));
    return envelope;
  }

  function parseEnvelope(raw) {
    const envelope = typeof raw === "string" ? JSON.parse(raw) : clone(raw);
    if (!plainObject(envelope)) throw new Error("Save must be an object");
    if (envelope.format === undefined && envelope.version === undefined) {
      const version = envelope.settings && envelope.settings.diveMode ? 1 : 0;
      return { data: migrateData(envelope, version), version, updatedAt: null };
    }
    if (envelope.format !== FORMAT) throw new Error("Unknown save format");
    if (!Number.isInteger(envelope.version) || envelope.version < 0 || envelope.version > SAVE_VERSION) throw new Error("Unsupported save version");
    if (typeof envelope.updatedAt !== "string" || Number.isNaN(new Date(envelope.updatedAt).getTime())) throw new Error("Invalid save timestamp");
    if (typeof envelope.checksum !== "string" || envelope.checksum !== integrityHash(checksumBody(envelope))) throw new Error("Save checksum mismatch");
    if (!plainObject(envelope.data)) throw new Error("Invalid save data");
    return {
      data: migrateData(envelope.data, envelope.version),
      version: envelope.version,
      updatedAt: envelope.updatedAt,
    };
  }

  function memoryStorage() {
    const values = new Map();
    return {
      getItem(key) { return values.has(key) ? values.get(key) : null; },
      setItem(key, value) { values.set(key, String(value)); },
      removeItem(key) { values.delete(key); },
    };
  }

  function createSaveStore(storage, options) {
    const opts = options || {};
    const now = opts.now || (() => new Date().toISOString());
    const store = storage && typeof storage.getItem === "function" && typeof storage.setItem === "function" ? storage : memoryStorage();
    let cache = null;
    let lastValidRaw = null;
    let meta = { loaded: false, source: "default", migratedFrom: null, issues: [], lastPersisted: null };

    function read(key) {
      try { return store.getItem(key); } catch (error) { return null; }
    }

    function write(key, value) {
      try { store.setItem(key, value); return true; } catch (error) { return false; }
    }

    function persist(data, previousRaw) {
      const serialized = JSON.stringify(createEnvelope(data, now));
      parseEnvelope(serialized);
      if (previousRaw && previousRaw !== serialized && !write(BACKUP_KEY, previousRaw)) return { persisted: false, serialized };
      const persisted = write(SAVE_KEY, serialized);
      if (persisted && !previousRaw) write(BACKUP_KEY, serialized);
      return { persisted, serialized };
    }

    function quarantine(primary, backup) {
      write(CORRUPT_KEY, JSON.stringify({ updatedAt: new Date(now()).toISOString(), primary, backup }));
    }

    function legacyData() {
      const raw = {
        vault: read(LEGACY_KEYS.vault),
        ranking: read(LEGACY_KEYS.ranking),
        gameMode: read(LEGACY_KEYS.gameMode),
        muted: read(LEGACY_KEYS.muted),
        voice: read(LEGACY_KEYS.voice),
      };
      const found = Object.values(raw).some((value) => value !== null);
      if (!found) return { found: false, data: null, issues: [] };
      const issues = [];
      const parseArray = (value, label) => {
        if (value === null) return [];
        try {
          const parsed = JSON.parse(value);
          if (!Array.isArray(parsed)) throw new Error("not an array");
          return parsed;
        } catch (error) {
          issues.push("Invalid legacy " + label + " ignored");
          return [];
        }
      };
      const rawVault = parseArray(raw.vault, "vault");
      const rawRanking = parseArray(raw.ranking, "ranking");
      const vault = rawVault.map((entry) => normalizeVaultEntry(entry, false)).filter(Boolean);
      const ranking = rawRanking.map((entry) => normalizeRankingEntry(entry, false)).filter(Boolean);
      if (vault.length !== rawVault.length) issues.push("Invalid legacy vault entries ignored");
      if (ranking.length !== rawRanking.length) issues.push("Invalid legacy ranking entries ignored");
      const gameMode = GAME_MODES.has(raw.gameMode) ? raw.gameMode : "dive";
      if (raw.gameMode !== null && !GAME_MODES.has(raw.gameMode)) issues.push("Invalid legacy game mode ignored");
      return {
        found: true,
        data: {
          settings: { gameMode, muted: raw.muted === "1", voice: raw.voice || null },
          vault,
          ranking,
        },
        issues,
      };
    }

    function load() {
      if (cache) return clone(cache);
      const primary = read(SAVE_KEY);
      const backup = read(BACKUP_KEY);
      const issues = [];
      let source = "default";
      let migratedFrom = null;
      if (primary) {
        try {
          const parsed = parseEnvelope(primary);
          cache = parsed.data;
          lastValidRaw = primary;
          source = "primary";
          migratedFrom = parsed.version;
          if (!backup) write(BACKUP_KEY, primary);
          else {
            try { parseEnvelope(backup); } catch (error) {
              issues.push("Backup save rejected and repaired: " + error.message);
              quarantine(null, backup);
              write(BACKUP_KEY, primary);
            }
          }
          if (parsed.version !== SAVE_VERSION) {
            const result = persist(cache, lastValidRaw);
            meta.lastPersisted = result.persisted;
            if (result.persisted) lastValidRaw = result.serialized;
          }
        } catch (error) {
          issues.push("Primary save rejected: " + error.message);
          quarantine(primary, null);
          cache = null;
          lastValidRaw = null;
        }
      }
      if (!cache && backup) {
        try {
          const parsed = parseEnvelope(backup);
          cache = parsed.data;
          lastValidRaw = backup;
          source = "backup";
          migratedFrom = parsed.version;
          const result = persist(cache, lastValidRaw);
          meta.lastPersisted = result.persisted;
          if (result.persisted) lastValidRaw = result.serialized;
        } catch (error) {
          issues.push("Backup save rejected: " + error.message);
          quarantine(primary, backup);
          cache = null;
          lastValidRaw = null;
        }
      }
      if (!cache) {
        const legacy = legacyData();
        issues.push(...legacy.issues);
        if (legacy.found) {
          cache = migrateData(legacy.data, 0);
          source = "legacy";
          migratedFrom = 0;
        } else {
          cache = defaultData();
        }
        const result = persist(cache, null);
        meta.lastPersisted = result.persisted;
        if (result.persisted) lastValidRaw = result.serialized;
      }
      meta = { loaded: true, source, migratedFrom, issues, lastPersisted: meta.lastPersisted };
      return clone(cache);
    }

    function update(mutator) {
      load();
      const draft = clone(cache);
      const result = mutator(draft);
      const normalized = normalizeData(result === undefined ? draft : result, { strict: true });
      const persisted = persist(normalized, lastValidRaw);
      cache = normalized;
      meta.lastPersisted = persisted.persisted;
      if (persisted.persisted) lastValidRaw = persisted.serialized;
      return clone(cache);
    }

    function importSave(raw) {
      load();
      const parsed = parseEnvelope(raw);
      const persisted = persist(parsed.data, lastValidRaw);
      if (!persisted.persisted) throw new Error("Import could not be persisted");
      cache = parsed.data;
      lastValidRaw = persisted.serialized;
      meta = { loaded: true, source: "import", migratedFrom: parsed.version, issues: [], lastPersisted: true };
      return clone(cache);
    }

    return {
      load,
      get: load,
      getMeta() { load(); return clone(meta); },
      update,
      export() { load(); return JSON.stringify(createEnvelope(cache, now), null, 2); },
      import: importSave,
      keys: { SAVE_KEY, BACKUP_KEY, CORRUPT_KEY, LEGACY_KEYS },
    };
  }

  return {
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
    migrateData,
    createEnvelope,
    parseEnvelope,
    memoryStorage,
    createSaveStore,
  };
});
