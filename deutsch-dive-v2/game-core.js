(function (root, factory) {
  const core = factory();
  if (typeof module === "object" && module.exports) module.exports = core;
  if (root) {
    root.DD = root.DD || {};
    root.DD.core = core;
  }
})(typeof window !== "undefined" ? window : null, function () {
  const SECONDS_PER_PROMPT = 25;
  const PROMPTS_PER_DAY = 7;
  const MAX_TOTAL = PROMPTS_PER_DAY * 100;
  const MAX_DEPTH = 11000;
  const MAX_DISTANCE = 12000;
  const CRUISE_CURVE = Object.freeze({ 10: 100, 15: 80, 30: 60, 60: 40, 85: 20, 100: 10 });
  const SCHNUPPER_SLUGS = Object.freeze(["tiere", "obst", "b", "s", "lang", "der", "die", "das", "personen", "staedte", "lebensmittel", "verben", "adjektive", "sch", "umlaut"]);
  const VAULT_MINIMUM_POINTS = Object.freeze({ dive: 85, cruise: 80 });
  const MILESTONE_PROGRESS = Object.freeze({
    dive: Object.freeze([1000, 4000, 10000]),
    cruise: Object.freeze([2000, 6500, 9500]),
  });

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function eligibleManifest(manifest, diveMode) {
    const beginner = new Set(SCHNUPPER_SLUGS);
    return manifest.filter((entry) => diveMode !== "schnupper" || beginner.has(entry.slug));
  }

  function pickDailySlugs(manifest, dateStr, diveMode) {
    const rng = mulberry32(hashString("deutschdive2:" + dateStr));
    const pool = eligibleManifest(manifest, diveMode)
      .map((entry) => ({ slug: entry.slug, w: 1 / Math.sqrt(entry.count) }));
    const picked = [];
    while (picked.length < PROMPTS_PER_DAY && pool.length > 0) {
      let total = 0;
      for (const item of pool) total += item.w;
      let r = rng() * total;
      let index = 0;
      for (; index < pool.length; index++) {
        r -= pool[index].w;
        if (r <= 0) break;
      }
      if (index >= pool.length) index = pool.length - 1;
      picked.push(pool.splice(index, 1)[0].slug);
    }
    return picked;
  }

  function pickPracticeSlugs(manifest, rng, diveMode) {
    const pool = eligibleManifest(manifest, diveMode).map((entry) => entry.slug);
    const picked = [];
    while (picked.length < PROMPTS_PER_DAY && pool.length > 0) {
      picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
    }
    return picked;
  }

  function cruisePoints(divePoints) {
    return CRUISE_CURVE[divePoints] || divePoints;
  }

  function vaultMinimumPoints(gameMode) {
    return VAULT_MINIMUM_POINTS[gameMode] || VAULT_MINIMUM_POINTS.dive;
  }

  function scoreToProgress(score, gameMode) {
    const maximum = gameMode === "cruise" ? MAX_DISTANCE : MAX_DEPTH;
    return Math.round((score / MAX_TOTAL) * maximum);
  }

  return {
    SECONDS_PER_PROMPT,
    PROMPTS_PER_DAY,
    MAX_TOTAL,
    MAX_DEPTH,
    MAX_DISTANCE,
    CRUISE_CURVE,
    SCHNUPPER_SLUGS,
    VAULT_MINIMUM_POINTS,
    MILESTONE_PROGRESS,
    hashString,
    mulberry32,
    eligibleManifest,
    pickDailySlugs,
    pickPracticeSlugs,
    cruisePoints,
    vaultMinimumPoints,
    scoreToProgress,
  };
});
