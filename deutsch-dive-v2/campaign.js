(function (root, factory) {
  const core = typeof module === "object" && module.exports ? require("./game-core") : root.DD.core;
  const api = factory(core);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    let storage = null;
    try { storage = root.localStorage; } catch (error) {}
    root.DD = root.DD || {};
    root.DD.campaign = api;
    root.DD.campaignStore = api.createCampaignStore(storage, root.DD_CAMPAIGN || { segments: [] });
  }
})(typeof window !== "undefined" ? window : null, function (core) {
  const STORAGE_KEY = "deutschdive2:campaign";
  const PROMPTS_PER_SITE = core.PROMPTS_PER_DAY;
  const VERSION = 1;
  const POINT_VALUES = new Set([10, 15, 30, 60, 85, 100]);
  const WORD_CATEGORIES = new Set(["verb", "noun", "adjective"]);
  const CATEGORY_LABELS = Object.freeze({ verb: "Verb", noun: "Substantiv", adjective: "Adjektiv" });

  function answerKey(value) {
    return String(value === undefined || value === null ? "" : value)
      .toLowerCase()
      .normalize("NFC")
      .trim()
      .replace(/\s+/g, " ")
      .replace(/ß/g, "ss")
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue");
  }

  function tokenKey(value) {
    return answerKey(String(value === undefined || value === null ? "" : value)
      .replace(/^[^\p{L}\p{N}]+/u, "")
      .replace(/[^\p{L}\p{N}]+$/u, ""));
  }

  function sentenceTokens(sentence) {
    return String(sentence || "").trim().split(/\s+/).filter(Boolean).map((text, index) => ({
      text,
      key: tokenKey(text),
      index,
    }));
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function plainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function flatSites(content) {
    const sites = [];
    for (const [segmentIndex, segment] of (content.segments || []).entries()) {
      for (const [siteIndex, site] of (segment.sites || []).entries()) {
        sites.push({ site, segment, segmentIndex, siteIndex, index: sites.length });
      }
    }
    return sites;
  }

  function validateFindQuestion(question, label, issues, text) {
    text(question.sentence, label + " sentence");
    if (question.instruction !== undefined) text(question.instruction, label + " instruction");
    if (!WORD_CATEGORIES.has(question.target)) issues.push(label + " has an invalid find target");
    if (!Array.isArray(question.answer) || question.answer.length === 0) {
      issues.push(label + " needs at least one find answer");
      return;
    }
    if (question.answer.length > 4) issues.push(label + " has too many find answer words");
    if (question.target !== "verb" && question.answer.length !== 1) issues.push(label + " needs one noun or adjective answer");
    const tokens = sentenceTokens(question.sentence);
    let previous = -1;
    const used = new Set();
    for (const answer of question.answer) {
      text(answer, label + " find answer");
      const key = tokenKey(answer);
      const matches = tokens.filter((token) => token.key === key);
      if (matches.length !== 1) {
        issues.push(label + " find answer must occur exactly once in the sentence: " + answer);
        continue;
      }
      const index = matches[0].index;
      if (used.has(index)) issues.push(label + " has a duplicate find answer: " + answer);
      if (index <= previous) issues.push(label + " find answers must follow sentence order");
      previous = index;
      used.add(index);
    }
  }

  function validateCategorizeQuestion(question, label, issues, text) {
    if (question.instruction !== undefined) text(question.instruction, label + " instruction");
    if (!Array.isArray(question.words) || question.words.length < 3 || question.words.length > 6) {
      issues.push(label + " needs three to six categorization words");
      return;
    }
    const keys = new Set();
    const categories = new Set();
    for (const [index, entry] of question.words.entries()) {
      const entryLabel = label + ", word " + (index + 1);
      if (!plainObject(entry)) {
        issues.push(entryLabel + " must be an object");
        continue;
      }
      text(entry.word, entryLabel + " word");
      if (!WORD_CATEGORIES.has(entry.category)) issues.push(entryLabel + " has an invalid category");
      else categories.add(entry.category);
      const key = answerKey(entry.word);
      if (keys.has(key)) issues.push(entryLabel + " has a duplicate word: " + entry.word);
      keys.add(key);
    }
    if (categories.size !== WORD_CATEGORIES.size) issues.push(label + " must include verbs, nouns, and adjectives");
  }

  function validateQuestions(site, label, allowed, issues, text) {
    if (site.questions === undefined) {
      if (!Array.isArray(site.categoryPool) || site.categoryPool.length === 0) issues.push(label + " needs a categoryPool or questions");
      return;
    }
    if (!Array.isArray(site.questions) || site.questions.length !== PROMPTS_PER_SITE) {
      issues.push(label + " needs exactly " + PROMPTS_PER_SITE + " questions");
      return;
    }
    if (site.readingPassage !== undefined) text(site.readingPassage, label + " readingPassage");
    for (const [index, question] of site.questions.entries()) {
      const questionLabel = label + ", question " + (index + 1);
      if (!plainObject(question)) {
        issues.push(questionLabel + " must be an object");
        continue;
      }
      text(question.prompt, questionLabel + " prompt");
      text(question.explanation, questionLabel + " explanation");
      if (question.type === "bank") {
        if (typeof question.category !== "string" || (allowed.size > 0 && !allowed.has(question.category))) issues.push(questionLabel + " has unknown bank category: " + question.category);
        if (question.category === "trennbar") issues.push(questionLabel + " uses excluded separable verbs");
        continue;
      }
      if (!POINT_VALUES.has(question.points)) issues.push(questionLabel + " has invalid points");
      if (question.type === "typed") {
        if (!Array.isArray(question.answers) || question.answers.length === 0) {
          issues.push(questionLabel + " needs typed answers");
          continue;
        }
        const keys = new Set();
        for (const answer of question.answers) {
          text(answer, questionLabel + " answer");
          const key = answerKey(answer);
          if (keys.has(key)) issues.push(questionLabel + " has duplicate normalized answer: " + answer);
          keys.add(key);
        }
      } else if (question.type === "choice") {
        if (!Array.isArray(question.options) || question.options.length < 2 || question.options.length > 4) {
          issues.push(questionLabel + " needs two to four options");
          continue;
        }
        const keys = new Set();
        for (const option of question.options) {
          text(option, questionLabel + " option");
          const key = answerKey(option);
          if (keys.has(key)) issues.push(questionLabel + " has duplicate normalized option: " + option);
          keys.add(key);
        }
        text(question.answer, questionLabel + " answer");
        if (!question.options.includes(question.answer)) issues.push(questionLabel + " answer must exactly match one option");
      } else if (question.type === "find") {
        validateFindQuestion(question, questionLabel, issues, text);
      } else if (question.type === "categorize") {
        validateCategorizeQuestion(question, questionLabel, issues, text);
      } else {
        issues.push(questionLabel + " has unknown type: " + question.type);
      }
    }
  }

  function contentIssues(content, categorySlugs) {
    const issues = [];
    const allowed = categorySlugs instanceof Set ? categorySlugs : new Set(categorySlugs || []);
    const text = (value, label) => {
      if (typeof value !== "string" || !value.trim()) issues.push(label + " must be non-empty text");
    };
    if (!plainObject(content)) return ["Campaign content must be an object"];
    text(content.title, "Campaign title");
    if (!plainObject(content.intro)) issues.push("Campaign intro must be an object");
    else {
      text(content.intro.title, "Intro title");
      text(content.intro.text, "Intro text");
    }
    if (typeof content.easterEggThreshold !== "number" || content.easterEggThreshold < 0 || content.easterEggThreshold > 1) {
      issues.push("easterEggThreshold must be between 0 and 1");
    }
    if (!plainObject(content.ending)) issues.push("Campaign ending must be an object");
    else {
      text(content.ending.title, "Ending title");
      text(content.ending.text, "Ending text");
    }
    if (!plainObject(content.easterEgg)) issues.push("Easter egg must be an object");
    else {
      text(content.easterEgg.word, "Easter-egg word");
      text(content.easterEgg.etymology, "Easter-egg etymology");
      text(content.easterEgg.line, "Easter-egg line");
      text(content.easterEgg.teaser, "Easter-egg teaser");
      text(content.easterEgg.source, "Easter-egg source");
      text(content.easterEgg.license, "Easter-egg license");
    }
    if (!Array.isArray(content.segments) || content.segments.length === 0) {
      issues.push("Campaign needs at least one segment");
      return issues;
    }
    const segmentIds = new Set();
    const siteIds = new Set();
    for (const [segmentIndex, segment] of content.segments.entries()) {
      const label = "Segment " + (segmentIndex + 1);
      if (!plainObject(segment)) {
        issues.push(label + " must be an object");
        continue;
      }
      if (typeof segment.id !== "string" || !/^[a-z0-9-]+$/.test(segment.id)) issues.push(label + " has an invalid id");
      else if (segmentIds.has(segment.id)) issues.push("Duplicate segment id: " + segment.id);
      else segmentIds.add(segment.id);
      text(segment.name, label + " name");
      text(segment.depth, label + " depth");
      if (!plainObject(segment.explanations)) issues.push(label + " explanations must be an object");
      if (!Array.isArray(segment.sites) || segment.sites.length === 0) {
        issues.push(label + " needs at least one site");
        continue;
      }
      for (const [siteIndex, site] of segment.sites.entries()) {
        const siteLabel = label + ", site " + (siteIndex + 1);
        if (!plainObject(site)) {
          issues.push(siteLabel + " must be an object");
          continue;
        }
        if (typeof site.id !== "string" || !/^[a-z0-9-]+$/.test(site.id)) issues.push(siteLabel + " has an invalid id");
        else if (siteIds.has(site.id)) issues.push("Duplicate site id: " + site.id);
        else siteIds.add(site.id);
        text(site.name, siteLabel + " name");
        text(site.illustration, siteLabel + " illustration");
        text(site.focus, siteLabel + " focus");
        if (!["realistic", "mythic"].includes(site.kind)) issues.push(siteLabel + " kind must be realistic or mythic");
        if (!Number.isFinite(site.depthMeters) || site.depthMeters < 0) issues.push(siteLabel + " has invalid depthMeters");
        text(site.report, siteLabel + " report");
        text(site.briefing, siteLabel + " briefing");
        text(site.debrief, siteLabel + " debrief");
        if (site.categoryPool !== undefined) {
          if (!Array.isArray(site.categoryPool) || site.categoryPool.length === 0) issues.push(siteLabel + " has an invalid categoryPool");
          else for (const slug of site.categoryPool) {
            if (typeof slug !== "string" || (allowed.size > 0 && !allowed.has(slug))) issues.push(siteLabel + " has unknown category: " + slug);
            if (slug === "trennbar") issues.push(siteLabel + " uses excluded separable verbs");
          }
        }
        validateQuestions(site, siteLabel, allowed, issues, text);
        if (!Array.isArray(site.glossary) || site.glossary.length !== 3) issues.push(siteLabel + " needs exactly three glossary entries");
        else for (const entry of site.glossary) {
          if (!plainObject(entry)) issues.push(siteLabel + " has an invalid glossary entry");
          else {
            text(entry.word, siteLabel + " glossary word");
            text(entry.hint, siteLabel + " glossary hint");
          }
        }
        if (!plainObject(site.find)) issues.push(siteLabel + " find must be an object");
        else {
          text(site.find.title, siteLabel + " find title");
          text(site.find.text, siteLabel + " find text");
        }
        if (!plainObject(site.card)) issues.push(siteLabel + " card must be an object");
        else {
          const expectedCard = site.kind === "mythic" ? "legende" : "landgang";
          if (site.card.type !== expectedCard) issues.push(siteLabel + " card type must be " + expectedCard);
          text(site.card.title, siteLabel + " card title");
          text(site.card.text, siteLabel + " card text");
          text(site.card.source, siteLabel + " card source");
          text(site.card.license, siteLabel + " card license");
          if (!Array.isArray(site.card.questions) || site.card.questions.length === 0) issues.push(siteLabel + " card needs comprehension questions");
          else for (const question of site.card.questions) text(question, siteLabel + " card question");
          if (site.card.url !== undefined) text(site.card.url, siteLabel + " card URL");
        }
      }
    }
    return issues;
  }

  function emptyRecord() {
    return { attempts: 0, surveyed: false, bestCorrect: 0, lastCorrect: 0 };
  }

  function defaultProgress() {
    return { version: VERSION, sites: {} };
  }

  function normalizeProgress(raw, content) {
    const progress = defaultProgress();
    if (!plainObject(raw) || raw.version !== VERSION || !plainObject(raw.sites)) return progress;
    for (const { site } of flatSites(content)) {
      const record = raw.sites[site.id];
      if (!plainObject(record)) continue;
      const clean = emptyRecord();
      clean.attempts = Number.isInteger(record.attempts) && record.attempts >= 0 ? record.attempts : 0;
      clean.surveyed = record.surveyed === true;
      clean.bestCorrect = Number.isInteger(record.bestCorrect) ? Math.max(0, Math.min(PROMPTS_PER_SITE, record.bestCorrect)) : 0;
      clean.lastCorrect = Number.isInteger(record.lastCorrect) ? Math.max(0, Math.min(PROMPTS_PER_SITE, record.lastCorrect)) : 0;
      progress.sites[site.id] = clean;
    }
    return progress;
  }

  function summarize(content, progress) {
    const entries = flatSites(content);
    const normalized = normalizeProgress(progress, content);
    const surveyedSites = entries.filter(({ site }) => normalized.sites[site.id] && normalized.sites[site.id].surveyed).length;
    const correctAssignments = entries.reduce((sum, { site }) => sum + (normalized.sites[site.id] ? normalized.sites[site.id].bestCorrect : 0), 0);
    const totalAssignments = entries.length * PROMPTS_PER_SITE;
    const accuracy = totalAssignments > 0 ? correctAssignments / totalAssignments : 0;
    const complete = entries.length > 0 && surveyedSites === entries.length;
    return {
      totalSites: entries.length,
      surveyedSites,
      totalAssignments,
      correctAssignments,
      accuracy,
      complete,
      easterEgg: complete && accuracy >= content.easterEggThreshold,
    };
  }

  function siteStatuses(content, progress) {
    const normalized = normalizeProgress(progress, content);
    return flatSites(content).map((entry, index, entries) => {
      const record = normalized.sites[entry.site.id] || emptyRecord();
      const previous = index > 0 ? normalized.sites[entries[index - 1].site.id] : null;
      return {
        ...entry,
        record: clone(record),
        unlocked: index === 0 || Boolean(previous && previous.surveyed),
      };
    });
  }

  function nextSite(content, progress) {
    return siteStatuses(content, progress).find((entry) => entry.unlocked && !entry.record.surveyed) || null;
  }

  function memoryStorage() {
    const values = new Map();
    return {
      getItem(key) { return values.has(key) ? values.get(key) : null; },
      setItem(key, value) { values.set(key, String(value)); },
      removeItem(key) { values.delete(key); },
    };
  }

  function createCampaignStore(storage, content, options) {
    const opts = options || {};
    const store = storage && typeof storage.getItem === "function" && typeof storage.setItem === "function" ? storage : memoryStorage();
    let cache = null;
    let lastPersisted = null;

    function load() {
      if (cache) return clone(cache);
      let raw = null;
      try { raw = store.getItem(opts.storageKey || STORAGE_KEY); } catch (error) {}
      if (raw) {
        try { cache = normalizeProgress(JSON.parse(raw), content); }
        catch (error) { cache = defaultProgress(); }
      } else cache = defaultProgress();
      return clone(cache);
    }

    function persist() {
      try {
        store.setItem(opts.storageKey || STORAGE_KEY, JSON.stringify(cache));
        lastPersisted = true;
      } catch (error) {
        lastPersisted = false;
      }
    }

    function recordSurvey(siteId, results) {
      const entry = flatSites(content).find((candidate) => candidate.site.id === siteId);
      if (!entry) throw new Error("Unknown campaign site: " + siteId);
      if (!Array.isArray(results) || results.length !== PROMPTS_PER_SITE) throw new Error("A campaign survey needs exactly " + PROMPTS_PER_SITE + " answers");
      load();
      const previous = cache.sites[siteId] || emptyRecord();
      const correct = results.filter((result) => result && result.points > 0).length;
      cache.sites[siteId] = {
        attempts: previous.attempts + 1,
        surveyed: true,
        bestCorrect: Math.max(previous.bestCorrect, correct),
        lastCorrect: correct,
      };
      persist();
      return {
        correct,
        total: PROMPTS_PER_SITE,
        bestCorrect: cache.sites[siteId].bestCorrect,
        progress: clone(cache),
        summary: summarize(content, cache),
      };
    }

    return {
      get: load,
      recordSurvey,
      getMeta() { load(); return { lastPersisted }; },
    };
  }

  function pickSiteSlugs(site, manifest, count) {
    const total = count === undefined ? PROMPTS_PER_SITE : count;
    const available = new Map((manifest || []).filter((entry) => entry.count > 0).map((entry) => [entry.slug, entry]));
    const eligible = (site.categoryPool || []).filter((slug) => available.has(slug));
    if (eligible.length === 0) throw new Error("Campaign site has no available categories: " + site.id);
    const rng = core.mulberry32(core.hashString("deutschdive2:campaign:" + site.id));
    const picked = [];
    let pool = [];
    while (picked.length < total) {
      if (pool.length === 0) pool = eligible.map((slug) => ({ slug, weight: 1 / Math.sqrt(available.get(slug).count) }));
      const weight = pool.reduce((sum, entry) => sum + entry.weight, 0);
      let draw = rng() * weight;
      let index = 0;
      for (; index < pool.length; index++) {
        draw -= pool[index].weight;
        if (draw <= 0) break;
      }
      if (index >= pool.length) index = pool.length - 1;
      picked.push(pool.splice(index, 1)[0].slug);
    }
    return picked;
  }

  return {
    STORAGE_KEY,
    PROMPTS_PER_SITE,
    VERSION,
    flatSites,
    contentIssues,
    defaultProgress,
    normalizeProgress,
    summarize,
    siteStatuses,
    nextSite,
    memoryStorage,
    createCampaignStore,
    pickSiteSlugs,
    tokenKey,
    sentenceTokens,
    CATEGORY_LABELS,
  };
});
