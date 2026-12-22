const assert = require("assert/strict");
const fs = require("fs");
const path = require("path");
const core = require("./game-core");
const save = require("./save");

function classList() {
  const values = new Set();
  return {
    add(...names) { names.forEach((name) => values.add(name)); },
    remove(...names) { names.forEach((name) => values.delete(name)); },
    contains(name) { return values.has(name); },
    toggle(name, force) {
      const enabled = force === undefined ? !values.has(name) : Boolean(force);
      if (enabled) values.add(name);
      else values.delete(name);
      return enabled;
    },
  };
}

function element(tag, id) {
  const listeners = {};
  const attributes = {};
  const stub = {
    tagName: tag.toUpperCase(),
    id: id || "",
    children: [],
    style: {},
    dataset: {},
    classList: classList(),
    className: "",
    textContent: "",
    value: "",
    disabled: false,
    files: [],
    offsetWidth: 100,
    listeners,
    attributes,
    set innerHTML(value) { this._innerHTML = value; this.children = []; },
    get innerHTML() { return this._innerHTML || ""; },
    appendChild(child) { this.children.push(child); child.parentNode = this; return child; },
    setAttribute(name, value) { attributes[name] = String(value); },
    getAttribute(name) { return attributes[name] === undefined ? null : attributes[name]; },
    addEventListener(type, handler) { (listeners[type] = listeners[type] || []).push(handler); },
    async dispatch(type, event) {
      const results = [];
      for (const handler of listeners[type] || []) results.push(await handler(event || { preventDefault() {}, key: "" }));
      return results;
    },
    click() { return this.dispatch("click", { preventDefault() {} }); },
    focus() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 192, height: 72 }; },
  };
  return stub;
}

async function createRuntime() {
  const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  const elements = Object.fromEntries(ids.map((id) => [id, element("div", id)]));
  const selectors = new Map();
  const document = {
    body: element("body", "body"),
    head: element("head", "head"),
    title: "",
    getElementById(id) { return elements[id] || null; },
    querySelector(selector) {
      if (!selectors.has(selector)) {
        const stub = element("div", selector);
        if (selector === ".gauge-ticks") stub.children = Array.from({ length: 6 }, () => element("span"));
        selectors.set(selector, stub);
      }
      return selectors.get(selector);
    },
    createElement(tag) {
      const stub = element(tag);
      if (tag === "a") {
        stub.click = () => { runtime.downloads.push({ href: stub.href, download: stub.download }); };
      }
      if (tag === "canvas") {
        const calls = [];
        const context = {
          fillStyle: "",
          imageSmoothingEnabled: true,
          fillRect(...args) { calls.push(["fillRect", ...args, context.fillStyle]); },
          beginPath() { calls.push(["beginPath"]); },
          moveTo(...args) { calls.push(["moveTo", ...args]); },
          lineTo(...args) { calls.push(["lineTo", ...args]); },
          closePath() { calls.push(["closePath"]); },
          fill() { calls.push(["fill", context.fillStyle]); },
        };
        stub.getContext = () => context;
        stub.contextCalls = calls;
        runtime.canvases.push(stub);
      }
      return stub;
    },
  };
  const storage = save.memoryStorage();
  const saveStore = save.createSaveStore(storage, { now: () => "2026-01-01T00:00:00.000Z" });
  const bursts = [];
  const audioCalls = [];
  let muted = false;
  const audio = {
    sfx: new Proxy({}, { get: (target, name) => (...args) => audioCalls.push([name, ...args]) }),
    unlock() {},
    startAmbient() {},
    stopAmbient() {},
    speak() {},
    listVoices() { return []; },
    currentVoiceURI() { return null; },
    setVoice() {},
    setMuted(value) { muted = Boolean(value); saveStore.update((data) => { data.settings.muted = muted; }); },
    syncSettings() { muted = saveStore.get().settings.muted; audioCalls.push(["syncSettings"]); },
    isMuted() { return muted; },
  };
  const graphics = {
    init() { return true; },
    setMode() {},
    setDepth() {},
    getSpriteName() { return "Type IX"; },
    cycleSprite() { return "Gato-class"; },
    burst(count, target, options) { bursts.push({ count, options }); },
    stop() {},
  };
  const timeouts = [];
  const window = {
    DD: { core, save: saveStore, audio, graphics },
    innerWidth: 1280,
    innerHeight: 720,
    matchMedia: () => ({ matches: true }),
    confirm: () => true,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    addEventListener() {},
    removeEventListener() {},
  };
  const runtime = {
    window,
    document,
    elements,
    saveStore,
    storage,
    bursts,
    audioCalls,
    timeouts,
    downloads: [],
    clipboard: [],
    canvases: [],
  };
  document.head.appendChild = (script) => {
    if (script.tagName === "SCRIPT" && script.src) {
      const file = path.join(__dirname, script.src);
      new Function("window", fs.readFileSync(file, "utf8"))(window);
      script.onload();
    }
    return script;
  };
  new Function("window", fs.readFileSync(path.join(__dirname, "data", "manifest.js"), "utf8"))(window);
  const localStorage = {
    getItem: (key) => storage.getItem(key),
    setItem: (key, value) => storage.setItem(key, value),
  };
  window.localStorage = localStorage;
  new Function("window", fs.readFileSync(path.join(__dirname, "data", "campaign.js"), "utf8"))(window);
  new Function("window", "module", fs.readFileSync(path.join(__dirname, "campaign-art.js"), "utf8"))(window, undefined);
  new Function("window", "module", fs.readFileSync(path.join(__dirname, "campaign.js"), "utf8"))(window, undefined);
  const navigator = { clipboard: { writeText: async (text) => { runtime.clipboard.push(text); } } };
  class BlobStub {
    constructor(parts, options) { this.parts = parts; this.type = options.type; }
  }
  const URLStub = { createObjectURL: () => "blob:test", revokeObjectURL() {} };
  const setTimeoutStub = (handler, delay) => { timeouts.push({ handler, delay }); return timeouts.length; };
  const setIntervalStub = () => 1;
  const clearIntervalStub = () => {};
  const performanceStub = { now: () => 0 };
  let gameCode = fs.readFileSync(path.join(__dirname, "game.js"), "utf8");
  gameCode = gameCode.replace("(async function init() {", "window.__initPromise = (async function init() {");
  gameCode += "\n;window.__test = { state, el, startGame, submitAnswer, toggleGameMode, renderResults, saveTeamScore, rankingForMode, loadRanking, renderMuteBtn, showFor, openCampaign, openCampaignBriefing, startCampaignSite, startUeben, fundarchivPrompts };";
  new Function(
    "window", "document", "localStorage", "navigator", "Blob", "URL", "DD",
    "setTimeout", "setInterval", "clearInterval", "performance", "requestAnimationFrame",
    gameCode
  )(
    window, document, localStorage, navigator, BlobStub, URLStub, window.DD,
    setTimeoutStub, setIntervalStub, clearIntervalStub, performanceStub, window.requestAnimationFrame
  );
  await window.__initPromise;
  runtime.test = window.__test;
  runtime.runTimeout = (delay) => {
    const index = timeouts.findIndex((item) => item.delay === delay);
    assert.ok(index >= 0, "missing timeout " + delay);
    timeouts.splice(index, 1)[0].handler();
  };
  return runtime;
}

(async () => {
  const runtime = await createRuntime();
  const { test, elements, saveStore, bursts, storage } = runtime;
  assert.equal(test.state.screen, "start");
  assert.equal(test.state.prompts.length, 0);
  assert.equal(elements["btn-solo"].disabled, false);
  assert.equal(elements["btn-team"].disabled, false);
  assert.equal(elements["btn-ueben"].disabled, false);
  assert.equal(elements["btn-race"].disabled, false);
  assert.equal(elements["btn-expedition"].disabled, false);
  assert.ok(storage.getItem(save.SAVE_KEY));
  assert.equal(test.showFor({ caps: true, show: { achim: "Achim von Arnim" } }, "achim"), "Achim von Arnim");
  assert.equal(test.showFor({ caps: true }, "bad muenstereifel"), "Bad Münstereifel");

  test.startGame("solo", "");
  assert.equal(test.state.screen, "game");
  assert.equal(test.state.prompts.length, core.PROMPTS_PER_DAY);
  const manifestSlugs = new Set(runtime.window.DD_MANIFEST.map((entry) => entry.slug));
  assert.ok(test.state.prompts.every((entry) => manifestSlugs.has(entry.slug)));
  const prompt = test.state.prompts[0];
  const answer = Object.keys(prompt.answers).sort((a, b) => prompt.answers[b] - prompt.answers[a])[0];
  const expectedPoints = prompt.answers[answer];
  test.submitAnswer(answer);
  assert.equal(test.state.score, expectedPoints);
  assert.equal(test.state.results.length, 1);
  assert.equal(test.state.results[0].points, expectedPoints);
  assert.ok(bursts.some((burst) => burst.options && burst.options.color));
  if (expectedPoints >= core.VAULT_MINIMUM_POINTS.dive) assert.equal(saveStore.get().vault.length, 1);
  runtime.runTimeout(1400);
  assert.equal(test.state.index, 1);

  test.submitAnswer("not-a-valid-german-answer");
  assert.equal(test.state.results.length, 2);
  assert.equal(test.state.results[1].points, 0);
  assert.ok(bursts.some((burst) => burst.options && burst.options.shape === "glitch"));

  test.toggleGameMode();
  assert.equal(test.state.gameMode, "cruise");
  assert.equal(test.state.screen, "start");
  assert.equal(saveStore.get().settings.gameMode, "cruise");
  assert.equal(runtime.document.body.dataset.gameMode, "cruise");
  assert.equal(elements.submarine.style.top, "calc(52% - var(--waterline-offset) + 0px)");

  await elements["btn-mute"].click();
  assert.equal(elements["btn-mute"].getAttribute("aria-pressed"), "true");
  assert.equal(saveStore.get().settings.muted, true);

  await elements["btn-save-export"].click();
  assert.equal(runtime.downloads.length, 1);
  assert.ok(runtime.downloads[0].download.includes("deutschdive-spielstand"));
  assert.equal(elements["save-status"].textContent, "Spielstand exportiert.");

  const imported = save.createEnvelope({
    settings: { gameMode: "dive", diveMode: "tief", muted: false, voice: null },
    vault: saveStore.get().vault,
    ranking: saveStore.get().ranking,
  }, () => "2026-01-02T00:00:00.000Z");
  elements["save-import-file"].files = [{ text: async () => JSON.stringify(imported) }];
  await elements["save-import-file"].dispatch("change");
  assert.equal(test.state.gameMode, "dive");
  assert.equal(test.state.diveMode, "tief");
  assert.equal(saveStore.get().settings.diveMode, "tief");
  assert.equal(saveStore.get().settings.muted, false);
  assert.ok(runtime.audioCalls.some((call) => call[0] === "syncSettings"));

  test.state.screen = "result";
  test.state.score = 300;
  test.state.mode = "solo";
  test.renderResults();
  assert.ok(elements["result-depth"].textContent.includes("4.714") || elements["result-depth"].textContent.includes("4714"));

  test.saveTeamScore("Team", 100, 1000, "2026-01-01");
  assert.equal(test.rankingForMode(test.loadRanking()).length, 1);
  test.toggleGameMode();
  test.saveTeamScore("Team", 200, 2000, "2026-01-02");
  assert.equal(test.loadRanking().length, 2);
  assert.equal(test.rankingForMode(test.loadRanking())[0].gameMode, "cruise");

  {
    const campaignRuntime = await createRuntime();
    const { test, elements, saveStore } = campaignRuntime;
    const content = campaignRuntime.window.DD_CAMPAIGN;
    const campaignStore = campaignRuntime.window.DD.campaignStore;
    const firstSite = content.segments[0].sites[0];
    test.openCampaign();
    assert.equal(test.state.screen, "campaign");
    assert.equal(test.state.campaignView, "map");
    assert.ok(elements["campaign-content"].children.length > 0);
    assert.ok(campaignRuntime.canvases.length >= content.segments.reduce((sum, segment) => sum + segment.sites.length, 0));
    assert.ok(campaignRuntime.canvases.every((canvas) => canvas.contextCalls.length > 0));

    test.openCampaignBriefing(firstSite.id);
    const briefingChildren = elements["campaign-content"].children;
    const artIndex = briefingChildren.findIndex((child) => child.className.includes("campaign-site-art-large"));
    const reportIndex = briefingChildren.findIndex((child) => child.className.includes("campaign-briefing-section"));
    assert.ok(artIndex >= 0 && reportIndex > artIndex, "Briefing artwork appears above its report and exercise");
    assert.equal(briefingChildren[artIndex].getAttribute("role"), "img");
    assert.ok(briefingChildren[artIndex].getAttribute("aria-label").includes(firstSite.name));
    assert.ok(briefingChildren[reportIndex].children.some((child) => child.textContent === firstSite.report));

    await test.startCampaignSite(firstSite.id);
    assert.equal(test.state.screen, "game");
    assert.equal(test.state.campaignRun, true);
    assert.equal(test.state.prompts.length, core.PROMPTS_PER_DAY);
    assert.deepEqual(test.state.prompts.slice(0, 5).map((prompt) => prompt.slug), ["tiere", "obst", "lebensmittel", "b", "s"]);
    assert.ok(test.state.prompts.slice(5).every((prompt) => prompt.slug === "campaign-typed" && prompt.exact));
    assert.equal(elements["campaign-dive-briefing"].classList.contains("hidden"), false);
    for (let index = 0; index < core.PROMPTS_PER_DAY; index++) {
      const prompt = test.state.prompts[test.state.index];
      test.submitAnswer(Object.keys(prompt.answers)[0]);
      campaignRuntime.runTimeout(1400);
    }
    assert.equal(test.state.screen, "campaign");
    assert.equal(test.state.campaignView, "debrief");
    assert.equal(campaignStore.get().sites[firstSite.id].bestCorrect, core.PROMPTS_PER_DAY);
    assert.equal(campaignStore.get().sites[firstSite.id].attempts, 1);

    await test.startCampaignSite(firstSite.id);
    for (let index = 0; index < core.PROMPTS_PER_DAY; index++) {
      test.submitAnswer("not-a-valid-german-answer");
      campaignRuntime.runTimeout(1800);
    }
    assert.equal(campaignStore.get().sites[firstSite.id].attempts, 2);
    assert.equal(campaignStore.get().sites[firstSite.id].lastCorrect, 0);
    assert.equal(campaignStore.get().sites[firstSite.id].bestCorrect, core.PROMPTS_PER_DAY);
    const missed = saveStore.get().vault.filter((entry) => entry.gameMode === "dive" && entry.points === 0);
    assert.ok(missed.length > 0);

    await test.startUeben();
    const reviews = test.state.prompts.filter((prompt) => prompt.slug === "fundarchiv");
    assert.equal(reviews.length, Math.min(missed.length, core.PROMPTS_PER_DAY));
    const beforeReview = saveStore.get().vault.filter((entry) => entry.points === 0).length;
    test.submitAnswer(reviews[0].reviewKey);
    const afterReview = saveStore.get().vault.filter((entry) => entry.points === 0).length;
    assert.equal(afterReview, beforeReview - 1);

    test.toggleGameMode();
    assert.equal(test.state.gameMode, "cruise");
    assert.equal(test.state.campaignRun, false);
    assert.equal(elements["btn-expedition"].classList.contains("hidden"), true);
    test.openCampaign();
    assert.equal(test.state.screen, "start");
    test.toggleGameMode();
    assert.equal(elements["btn-expedition"].classList.contains("hidden"), false);
  }

  {
    const languageRuntime = await createRuntime();
    const { test, elements } = languageRuntime;
    const content = languageRuntime.window.DD_CAMPAIGN;
    const campaignStore = languageRuntime.window.DD.campaignStore;
    const sites = content.segments.flatMap((segment) => segment.sites);
    const unlock = (index) => {
      for (const site of sites.slice(0, index)) {
        if (campaignStore.get().sites[site.id] && campaignStore.get().sites[site.id].surveyed) continue;
        campaignStore.recordSurvey(site.id, Array.from({ length: core.PROMPTS_PER_DAY }, () => ({ points: 10 })));
      }
    };

    unlock(3);
    await test.startCampaignSite("hafenkeller");
    assert.equal(test.state.prompts[0].slug, "modalverb");
    const bankAnswer = Object.keys(test.state.prompts[0].answers)[0];
    test.submitAnswer(bankAnswer);
    assert.ok(test.state.score > 0);
    languageRuntime.runTimeout(1400);
    assert.equal(test.state.index, 1);
    assert.equal(test.state.prompts[1].text, "Ergänze: ich ___ (sein).");

    unlock(6);
    await test.startCampaignSite("wortfabrik");
    const reading = test.state.prompts[0];
    assert.equal(reading.options.length, 3);
    assert.ok(reading.passage.includes("Wortfabrik"));
    assert.equal(elements["choice-options"].children.length, 3);
    assert.equal(elements["answer-form"].classList.contains("hidden"), true);
    assert.equal(elements["prompt-passage"].classList.contains("hidden"), false);
    test.submitAnswer(reading.options.find((option) => option !== reading.answer));
    assert.equal(test.state.results[0].points, 0);
    assert.equal(test.state.results[0].example, reading.answer);
    languageRuntime.runTimeout(1800);
    const secondReading = test.state.prompts[test.state.index];
    test.submitAnswer(secondReading.answer);
    assert.equal(test.state.results[1].points, 30);
    languageRuntime.runTimeout(1400);

    unlock(8);
    await test.startCampaignSite("maschinenraum");
    const etymology = test.state.prompts[0];
    assert.equal(etymology.options.length, 4);
    assert.ok(etymology.text.includes("etymologisch"));
    test.submitAnswer(etymology.answer);
    assert.equal(test.state.score, 60);
    languageRuntime.runTimeout(1400);

    unlock(10);
    await test.startCampaignSite("marianengraben");
    assert.ok(test.state.prompts[0].passage.includes("Challengertief"));
    assert.ok(test.state.prompts.every((prompt) => Array.isArray(prompt.options)));
    assert.ok(sites[10].focus.startsWith("Story-Climax"));
  }

  {
    const interactionRuntime = await createRuntime();
    const { test, elements } = interactionRuntime;
    const content = interactionRuntime.window.DD_CAMPAIGN;
    const campaignStore = interactionRuntime.window.DD.campaignStore;
    const sites = content.segments.flatMap((segment) => segment.sites);
    const unlock = (index) => {
      for (const site of sites.slice(0, index)) {
        if (campaignStore.get().sites[site.id] && campaignStore.get().sites[site.id].surveyed) continue;
        campaignStore.recordSurvey(site.id, Array.from({ length: core.PROMPTS_PER_DAY }, () => ({ points: 10 })));
      }
    };
    const submitForm = () => elements["answer-form"].dispatch("submit", { preventDefault() {} });
    const lastResult = () => test.state.results[test.state.results.length - 1];

    unlock(3);
    await test.startCampaignSite("hafenkeller");
    assert.deepEqual(test.state.prompts.map((prompt) => prompt.slug), [
      "modalverb", "campaign-typed", "campaign-typed", "campaign-find", "campaign-find", "campaign-find", "campaign-categorize",
    ]);
    test.submitAnswer(Object.keys(test.state.prompts[0].answers)[0]);
    interactionRuntime.runTimeout(1400);
    test.submitAnswer("bin");
    interactionRuntime.runTimeout(1400);
    test.submitAnswer("alt");
    interactionRuntime.runTimeout(1400);

    let prompt = test.state.prompts[test.state.index];
    assert.equal(prompt.interaction, "find");
    assert.equal(prompt.target, "verb");
    assert.equal(elements["interaction-options"].classList.contains("hidden"), false);
    assert.equal(elements["answer-input"].classList.contains("hidden"), true);
    assert.equal(test.state.interactionButtons.length, prompt.tokens.length);
    const beforeEmptyFind = test.state.results.length;
    await submitForm();
    assert.equal(test.state.results.length, beforeEmptyFind, "An empty find selection is not graded");
    assert.match(elements.feedback.textContent, /Wähle/);
    await test.state.interactionButtons[prompt.answerIndices[0]].click();
    await submitForm();
    assert.equal(lastResult().points, 30);
    assert.equal(lastResult().answer, "liegt");
    assert.ok(test.state.interactionButtons.every((button) => button.disabled));
    interactionRuntime.runTimeout(1400);

    prompt = test.state.prompts[test.state.index];
    assert.equal(prompt.target, "noun");
    test.submitAnswer([0]);
    assert.equal(lastResult().points, 0);
    assert.equal(lastResult().answer, "Du");
    interactionRuntime.runTimeout(1800);

    prompt = test.state.prompts[test.state.index];
    assert.equal(prompt.target, "adjective");
    test.submitAnswer(prompt.answerIndices);
    assert.equal(lastResult().points, 30);
    interactionRuntime.runTimeout(1400);

    prompt = test.state.prompts[test.state.index];
    assert.equal(prompt.interaction, "categorize");
    const beforeIncomplete = test.state.results.length;
    await submitForm();
    assert.equal(test.state.results.length, beforeIncomplete, "Incomplete categorization is not graded");
    assert.match(elements.feedback.textContent, /Kategorisiere/);
    const rows = elements["interaction-options"].children;
    assert.equal(rows.length, prompt.items.length);
    for (const [index, item] of prompt.items.entries()) {
      const button = rows[index].children[1].children.find((candidate) => candidate.dataset.category === item.category);
      await button.click();
    }
    await submitForm();
    assert.equal(lastResult().points, 30);
    assert.equal(lastResult().answer, prompt.answerDisplay);
    interactionRuntime.runTimeout(1400);
    assert.equal(test.state.screen, "campaign");

    unlock(5);
    await test.startCampaignSite("alte-bruecke");
    test.submitAnswer(Object.keys(test.state.prompts[0].answers)[0]);
    interactionRuntime.runTimeout(1400);
    test.submitAnswer("wirst");
    interactionRuntime.runTimeout(1400);

    prompt = test.state.prompts[test.state.index];
    assert.equal(prompt.interaction, "find");
    assert.equal(prompt.answerIndices.length, 2);
    assert.ok(prompt.sentence.includes("musst"));
    await test.state.interactionButtons[prompt.answerIndices[0]].click();
    await submitForm();
    assert.equal(lastResult().points, 0, "A partial modal verb phrase is not correct");
    interactionRuntime.runTimeout(1800);

    prompt = test.state.prompts[test.state.index];
    assert.equal(prompt.answerDisplay, "sind gegangen");
    for (const index of prompt.answerIndices) await test.state.interactionButtons[index].click();
    await submitForm();
    assert.equal(lastResult().points, 30);
    assert.equal(lastResult().answer, "sind gegangen");
    interactionRuntime.runTimeout(1400);
  }

  {
    const articleRuntime = await createRuntime();
    const { test, elements } = articleRuntime;
    test.startGame("solo", "");
    test.state.prompts[0] = {
      text: "Nenne das Nomen mit Artikel.",
      slug: "der",
      answers: { "der tisch": 30 },
      show: { "der tisch": "der Tisch" },
      aliases: {},
      article: "der",
    };
    test.submitAnswer("tisch");
    assert.equal(elements["answer-input"].disabled, false);
    assert.equal(elements["answer-submit"].disabled, false, "Article hints leave the submit button available");
    test.submitAnswer("der tisch");
    assert.equal(test.state.results[0].points, 30);
  }

  {
    const cancellationRuntime = await createRuntime();
    const { test } = cancellationRuntime;
    const firstSite = cancellationRuntime.window.DD_CAMPAIGN.segments[0].sites[0];
    await test.startCampaignSite(firstSite.id);
    const pendingIndex = test.state.index;
    test.submitAnswer(Object.keys(test.state.prompts[pendingIndex].answers)[0]);
    test.openCampaign();
    cancellationRuntime.runTimeout(1400);
    assert.equal(test.state.screen, "campaign");
    assert.equal(test.state.index, pendingIndex, "Leaving a dive must cancel its delayed next prompt");
    const loading = test.startUeben();
    test.toggleGameMode();
    await loading;
    assert.equal(test.state.gameMode, "cruise");
    assert.equal(test.state.screen, "start", "A cancelled practice load must not start in Cruise");
  }

  console.log("Game controller initialization, answers, effects, modes, campaign, Fundarchiv, and save UI tests passed");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
