var PROMPTS = [];

const CORE = window.DD.core;
const SAVE = window.DD.save;
const CAMPAIGN = window.DD.campaign;
const CAMPAIGN_STORE = window.DD.campaignStore;
const CAMPAIGN_CONTENT = window.DD_CAMPAIGN;
const SECONDS_PER_PROMPT = CORE.SECONDS_PER_PROMPT;
const MAX_TOTAL = CORE.MAX_TOTAL;

const TIERS = [
  { min: 100, label: "1 von einer Krillion" },
  { min: 85, label: "Äußerst selten" },
  { min: 60, label: "Selten" },
  { min: 30, label: "Gebräuchlich" },
  { min: 15, label: "Häufig" },
  { min: 10, label: "Alltäglich" },
];

const TIER_COLORS = { 100: "#ffd700", 85: "#c77dff", 60: "#4dabf7", 30: "#69db7c", 15: "#ffa94d", 10: "#ced4da" };

const CRUISE_CURVE = CORE.CRUISE_CURVE;

const CRUISE_TIERS = [
  { min: 100, label: "Alltäglich" },
  { min: 80, label: "Häufig" },
  { min: 60, label: "Gebräuchlich" },
  { min: 40, label: "Selten" },
  { min: 20, label: "Äußerst selten" },
  { min: 10, label: "1 von einer Krillion" },
];

const CRUISE_TIER_COLORS = { 100: "#ffd700", 80: "#ffa94d", 60: "#69db7c", 40: "#4dabf7", 20: "#c77dff", 10: "#ced4da" };

const ZONES = [
  { max: 200, name: "Sonnenlichtzone" },
  { max: 1000, name: "Dämmerzone" },
  { max: 4000, name: "Mitternachtzone" },
  { max: 6000, name: "Abyssalzone" },
  { max: 11000, name: "Hadopelagial" },
];

const OCEANS = [
  { max: 800, name: "Nordsee" },
  { max: 2000, name: "Ostsee" },
  { max: 4000, name: "Nordatlantik" },
  { max: 6500, name: "Südatlantik" },
  { max: 9500, name: "Indischer Ozean" },
  { max: 12000, name: "Pazifik" },
];

const MILESTONES = [
  { depth: 1000, code: "01", zone: "Mitternachtzone (1000–4000 m)", title: "das vs. dass", fact: "Ersatzprobe: „das Haus“ → „welches Haus“ (Artikel), „dass es regnet“ → „weil es regnet“ (Konjunktion)." },
  { depth: 4000, code: "02", zone: "Abyssalzone (4000–6000 m)", title: "Fugen-s im Kompositum", fact: "In zusammengesetzten Substantiven steht meist ein Fugen-s: Sicherheitsausrüstung, Arbeitszeit. Nach -s/-ß/-x/-z fällt es weg: Flussboot." },
  { depth: 10000, code: "03", zone: "Hadopelagial (6000–11000 m)", title: "Komma bei Infinitivgruppen", fact: "Seit der Rechtschreibreform 2024 trennt ein Komma satzwertige Infinitivgruppen immer ab: „Er ging, ohne sich zu verabschieden.“" },
];

const PORTS = [
  { distance: 2000, code: "01", ocean: "Nordatlantik (2000–4000 sm)", port: "Brest", title: "das vs. dass", fact: "Ersatzprobe: „das Haus“ → „welches Haus“ (Artikel), „dass es regnet“ → „weil es regnet“ (Konjunktion)." },
  { distance: 6500, code: "02", ocean: "Südatlantik (4000–6500 sm)", port: "Dakar", title: "Fugen-s im Kompositum", fact: "In zusammengesetzten Substantiven steht meist ein Fugen-s: Sicherheitsausrüstung, Arbeitszeit. Nach -s/-ß/-x/-z fällt es weg: Flussboot." },
  { distance: 9500, code: "03", ocean: "Indischer Ozean (6500–9500 sm)", port: "Sydney", title: "Komma bei Infinitivgruppen", fact: "Seit der Rechtschreibreform 2024 trennt ein Komma satzwertige Infinitivgruppen immer ab: „Er ging, ohne sich zu verabschieden.“" },
];

const MAX_DEPTH = CORE.MAX_DEPTH;
const MAX_DISTANCE = CORE.MAX_DISTANCE;

function activeTiers() {
  return state.gameMode === "cruise" ? CRUISE_TIERS : TIERS;
}

function activeTierColors() {
  return state.gameMode === "cruise" ? CRUISE_TIER_COLORS : TIER_COLORS;
}

function activeZones() {
  return state.gameMode === "cruise" ? OCEANS : ZONES;
}

function activeMilestones() {
  return state.gameMode === "cruise" ? PORTS : MILESTONES;
}

function activeMax() {
  return state.gameMode === "cruise" ? MAX_DISTANCE : MAX_DEPTH;
}

function tierColor(points) {
  const tiers = activeTiers();
  const colors = activeTierColors();
  for (const t of tiers) {
    if (points >= t.min) return colors[t.min];
  }
  return colors[tiers[tiers.length - 1].min];
}

function cruisePoints(divePoints) {
  return CRUISE_CURVE[divePoints] || divePoints;
}

function currentDepth() {
  return Math.round((state.score / MAX_TOTAL) * MAX_DEPTH);
}

function currentDistance() {
  return Math.round((state.score / MAX_TOTAL) * MAX_DISTANCE);
}

function currentProgress() {
  return state.gameMode === "cruise" ? currentDistance() : currentDepth();
}



const mulberry32 = CORE.mulberry32;

function dateString() {
  const now = new Date();
  return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
}

function pickDailySlugs(manifest, dateStr) {
  return CORE.pickDailySlugs(manifest, dateStr, state.diveMode);
}

function loadCategory(slug) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "data/" + slug + ".js";
    s.onload = () => {
      for (const prompt of window.PROMPTS || []) {
        if (!prompt.slug) prompt.slug = slug;
      }
      resolve();
    };
    s.onerror = () => reject(new Error("failed to load data/" + slug + ".js"));
    document.head.appendChild(s);
  });
}

function parsePacks(list) {
  for (const p of list) {
    if (p.pack && !p.answers) {
      p.answers = {};
      for (const pair of p.pack.split("|")) {
        const i = pair.lastIndexOf(":");
        if (i > 0) p.answers[pair.slice(0, i)] = parseInt(pair.slice(i + 1), 10);
      }
      delete p.pack;
    }
    if (p.aliasPack) {
      p.aliases = p.aliases || {};
      for (const pair of p.aliasPack.split("|")) {
        const i = pair.lastIndexOf(":");
        if (i > 0) p.aliases[pair.slice(0, i)] = pair.slice(i + 1);
      }
      delete p.aliasPack;
    }
    if (p.compounds) {
      p.answers = p.answers || {};
      for (const [head, cl] of Object.entries(p.compounds)) {
        for (const part of cl.split(",")) {
          const i = part.indexOf(":");
          const j = part.lastIndexOf(":");
          if (i > 0 && j > i) p.answers[head + part.slice(0, i) + part.slice(i + 1, j)] = parseInt(part.slice(j + 1), 10);
        }
      }
      delete p.compounds;
    }
  }
}

function normalize(s) {
  return s
    .toLowerCase()
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/ß/g, "ss")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue");
}

function display(s) {
  return s
    .replace(/ae/g, "ä")
    .replace(/oe/g, "ö")
    .replace(/ue/g, "ü")
    .replace(/^(der|die|das|den) (.)/, (m, a, c) => a + " " + c.toUpperCase());
}

function showFor(p, key) {
  const attested = p.show && typeof p.show[key] === "string" && p.show[key].trim();
  let s = attested ? p.show[key] : display(key);
  if (p.caps && !attested) s = s.replace(/(^|\s)([a-zäöüß])/g, (m, pre, c) => pre + c.toUpperCase());
  return s;
}

function tierFor(points) {
  for (const t of activeTiers()) {
    if (points >= t.min) return t.label;
  }
  return "";
}

const state = {
  screen: "start",
  dateStr: "",
  gameMode: "dive",
  diveMode: "schnupper",
  prompts: [],
  index: 0,
  score: 0,
  results: [],
  timerId: null,
  timeLeft: SECONDS_PER_PROMPT,
  mode: "solo",
  team: "",
  ueben: false,
  shownMilestones: new Set(),
  race: null,
  campaignRun: false,
  campaignSite: null,
  campaignView: "map",
  campaignDebrief: null,
  campaignLoading: false,
  campaignRequest: 0,
  interactionDraft: { find: new Set(), categories: {} },
  interactionButtons: [],
};

function updateSave(mutator) {
  const data = SAVE.update(mutator);
  renderSaveMeta();
  return data;
}

function loadPersonalVault() {
  return SAVE.get().vault.filter((entry) => entry.gameMode === state.gameMode);
}

function vaultDescription() {
  return state.gameMode === "cruise"
    ? "Dein Stammwortschatz — häufige Wörter, die du sicher beherrschst."
    : "Seltene Wörter ab 85 Punkten und verpasste Expeditionswörter im Fundarchiv.";
}

function vaultMinimumPoints() {
  return CORE.vaultMinimumPoints(state.gameMode);
}

function addToPersonalVault(show, points, prompt) {
  if (points < vaultMinimumPoints()) return;
  updateSave((data) => {
    const existing = data.vault.find((entry) => entry.gameMode === state.gameMode && entry.word.toLowerCase() === show.toLowerCase());
    if (existing && existing.points === 0) Object.assign(existing, { points, prompt, date: state.dateStr });
    else if (!existing) data.vault.push({ word: show, points, prompt, date: state.dateStr, gameMode: state.gameMode });
    data.vault = data.vault.slice(-200);
  });
}

function addCampaignFindsToVault(results) {
  const missed = results.filter((result) => result.points === 0 && result.example);
  if (missed.length === 0) return;
  updateSave((data) => {
    for (const result of missed) {
      const existing = data.vault.find((entry) => entry.gameMode === "dive" && entry.word.toLowerCase() === result.example.toLowerCase());
      if (existing && existing.points === 0) Object.assign(existing, { prompt: result.prompt, date: state.dateStr });
      else if (!existing) data.vault.push({ word: result.example, points: 0, prompt: result.prompt, date: state.dateStr, gameMode: "dive" });
    }
    data.vault = data.vault.slice(-200);
  });
}

function resolveFundarchiv(reviewKey) {
  if (!reviewKey) return;
  updateSave((data) => {
    data.vault = data.vault.filter((entry) => !(entry.gameMode === state.gameMode && entry.points === 0 && normalize(entry.word) === reviewKey));
  });
}

function fundarchivPrompts() {
  if (state.gameMode !== "dive") return [];
  return SAVE.get().vault
    .filter((entry) => entry.gameMode === state.gameMode && entry.points === 0)
    .slice(-CORE.PROMPTS_PER_DAY)
    .reverse()
    .map((entry) => {
      const key = normalize(entry.word);
      const article = entry.word.match(/^(der|die|das|den)\s/i);
      return {
        text: "Fundarchiv: " + entry.prompt,
        slug: "fundarchiv",
        answers: { [key]: 10 },
        aliases: {},
        show: { [key]: entry.word },
        article: article ? article[1].toLowerCase() : null,
        reviewKey: key,
      };
    });
}

function renderVault() {
  const entries = loadPersonalVault();
  const review = state.gameMode === "dive" ? entries.filter((entry) => entry.points === 0) : [];
  const own = state.gameMode === "dive" ? entries.filter((entry) => entry.points > 0) : entries;
  el.vaultList.innerHTML = "";
  if (entries.length === 0) {
    const p = document.createElement("p");
    p.className = "muted";
    const minimum = vaultMinimumPoints();
    p.textContent = state.gameMode === "cruise"
      ? "Noch keine Einträge. Ab " + minimum + " Punkten landet eine Antwort hier."
      : "Noch keine Wörter. Seltene Funde ab " + minimum + " Punkten und verpasste Expeditionswörter erscheinen hier.";
    el.vaultList.appendChild(p);
    return;
  }
  const appendGroup = (title, items, isReview) => {
    const group = document.createElement("div");
    group.className = "vault-group";
    const heading = document.createElement("h4");
    heading.textContent = title + " (" + items.length + ")";
    group.appendChild(heading);
    if (isReview) {
      const explanation = document.createElement("p");
      explanation.className = "muted";
      explanation.textContent = "Diese Wörter kommen in Üben vor. Eine richtige Antwort entfernt sie aus dem Fundarchiv.";
      group.appendChild(explanation);
    }
    const wrap = document.createElement("div");
    wrap.className = "vault-words";
    for (const entry of items.slice().reverse()) {
      const chip = document.createElement("span");
      chip.className = "vault-chip own";
      chip.textContent = entry.word;
      if (!isReview) {
        const points = document.createElement("span");
        points.className = "pts";
        points.textContent = "+" + entry.points;
        chip.appendChild(points);
      }
      wrap.appendChild(chip);
    }
    group.appendChild(wrap);
    el.vaultList.appendChild(group);
  };
  if (review.length > 0) appendGroup("Fundarchiv", review, true);
  if (own.length > 0) appendGroup("Deine Funde", own, false);
}

var DAILY_PROMPTS = [];
var PRACTICE_PROMPTS = [];

const el = {
  diveDate: document.getElementById("dive-date"),
  start: document.getElementById("screen-start"),
  game: document.getElementById("screen-game"),
  result: document.getElementById("screen-result"),
  campaign: document.getElementById("screen-campaign"),
  campaignContent: document.getElementById("campaign-content"),
  campaignStatus: document.getElementById("campaign-status"),
  btnExpedition: document.getElementById("btn-expedition"),
  campaignDiveBriefing: document.getElementById("campaign-dive-briefing"),
  campaignDiveReport: document.getElementById("campaign-dive-report"),
  campaignDiveGlossary: document.getElementById("campaign-dive-glossary"),
  btnSolo: document.getElementById("btn-solo"),
  btnTeam: document.getElementById("btn-team"),
  btnSchnupper: document.getElementById("btn-schnupper"),
  btnTief: document.getElementById("btn-tief"),
  teamSetup: document.getElementById("team-setup"),
  teamName: document.getElementById("team-name"),
  btnTeamStart: document.getElementById("btn-team-start"),
  rankingStart: document.getElementById("ranking-start"),
  rankingStartWrap: document.getElementById("ranking-start-wrap"),
  rankingResultWrap: document.getElementById("ranking-result-wrap"),
  rankingResult: document.getElementById("ranking-result"),
  btnAgain: document.getElementById("btn-again"),
  btnMute: document.getElementById("btn-mute"),
  voiceSelect: document.getElementById("voice-select"),
  btnUeben: document.getElementById("btn-ueben"),
  btnRace: document.getElementById("btn-race"),
  btnVault: document.getElementById("btn-vault"),
  vaultCard: document.getElementById("vault-card"),
  vaultList: document.getElementById("vault-list"),
  btnVaultClose: document.getElementById("btn-vault-close"),
  btnExport: document.getElementById("btn-export"),
  exportStatus: document.getElementById("export-status"),
  btnSaveExport: document.getElementById("btn-save-export"),
  btnSaveImport: document.getElementById("btn-save-import"),
  saveImportFile: document.getElementById("save-import-file"),
  saveStatus: document.getElementById("save-status"),
  hudPlayer: document.getElementById("hud-player"),
  milestoneCard: document.getElementById("milestone-card"),
  milestoneCode: document.getElementById("milestone-code"),
  milestoneTitle: document.getElementById("milestone-title"),
  milestoneZone: document.getElementById("milestone-zone"),
  milestoneFact: document.getElementById("milestone-fact"),
  btnMilestoneContinue: document.getElementById("btn-milestone-continue"),
  oceanView: document.getElementById("ocean-view"),
  scorePop: document.getElementById("score-pop"),
  submarine: document.getElementById("submarine"),
  submarineSprite: document.getElementById("submarine-sprite"),
  spriteName: document.getElementById("sprite-name"),
  spriteHint: document.getElementById("sprite-hint"),
  depthReadout: document.getElementById("depth-readout"),
  depthMarker: document.getElementById("depth-marker"),
  depthGauge: document.getElementById("depth-gauge"),
  currentZone: document.getElementById("current-zone"),
  minimap: document.getElementById("minimap"),
  minimapDepth: document.getElementById("minimap-depth"),
  consoleStatus: document.getElementById("console-status"),
  zoneLabels: document.getElementById("zone-labels"),
  loadStatus: document.getElementById("load-status"),
  hudRound: document.getElementById("hud-round"),
  hudScore: document.getElementById("hud-score"),
  timerFill: document.getElementById("timer-fill"),
  promptText: document.getElementById("prompt-text"),
  promptPassage: document.getElementById("prompt-passage"),
  choiceOptions: document.getElementById("choice-options"),
  interactionHint: document.getElementById("interaction-hint"),
  interactionOptions: document.getElementById("interaction-options"),
  answerSubmit: document.getElementById("answer-submit"),
  form: document.getElementById("answer-form"),
  input: document.getElementById("answer-input"),
  feedback: document.getElementById("feedback"),
  resultTitle: document.getElementById("result-title"),
  resultDepth: document.getElementById("result-depth"),
  resultTotal: document.getElementById("result-total"),
  resultList: document.getElementById("result-list"),
  btnModeSwitch: document.getElementById("btn-mode-switch"),
  brandKicker: document.querySelector(".brand-kicker"),
  brandTitle: document.querySelector("h1"),
  tagline: document.querySelector(".tagline"),
  viewportLabel: document.querySelector(".viewport-label"),
  lead: document.querySelector(".lead"),
  vaultTitle: document.getElementById("vault-title"),
  vaultDesc: document.querySelector("#vault-card .muted"),
  depthPanelHeading: document.querySelector(".depth-panel .panel-heading span"),
  zonePanelHeading: document.querySelector(".zone-panel .panel-heading span"),
  mapPanelHeading: document.querySelector(".map-panel .panel-heading span"),
  gaugeTicks: document.querySelector(".gauge-ticks"),
  milestoneSectionLabel: document.querySelector("#milestone-card .section-label"),
  btnMilestoneContinueLabel: document.getElementById("btn-milestone-continue"),
  footerRight: document.getElementById("footer-brand"),
};

function currentSpriteName() {
  if (window.DD && DD.graphics && DD.graphics.getSpriteName) return DD.graphics.getSpriteName();
  return state.gameMode === "cruise" ? "KM Bismarck" : "Type IX";
}

function updateSpriteLabels() {
  const name = currentSpriteName();
  const isCruise = state.gameMode === "cruise";
  if (el.brandKicker) el.brandKicker.textContent = name.toUpperCase() + (isCruise ? " // SPRACH-KREUZFAHRTSSYSTEM" : " // SPRACH-TAUCHSYSTEM");
  if (el.viewportLabel) el.viewportLabel.textContent = "Live // " + name;
  if (el.spriteName) el.spriteName.textContent = name.toUpperCase();
  if (el.spriteHint) el.spriteHint.textContent = "Klick = Sprite wechseln";
  if (el.footerRight) el.footerRight.textContent = "8-BIT // " + name;
  if (el.submarineSprite) {
    el.submarineSprite.setAttribute("aria-label", "Sprite wechseln. Aktuell: " + name);
    el.submarineSprite.title = name + " — klicken für das nächste Sprite";
  }
}

function applyGameMode() {
  const isCruise = state.gameMode === "cruise";
  document.body.dataset.gameMode = state.gameMode;
  document.title = isCruise ? "DeutschCruise · Schiffskonsole" : "DeutschDive · Tauchkonsole";
  if (el.brandTitle) el.brandTitle.textContent = isCruise ? "DeutschCruise" : "DeutschDive";
  if (el.tagline) el.tagline.innerHTML = (isCruise ? "die tägliche Kreuzfahrt" : "der tägliche Tauchgang") + ' <span id="dive-date"></span>';
  el.diveDate = document.getElementById("dive-date");
  if (el.lead) el.lead.innerHTML = isCruise
    ? "7 Aufgaben. 25 Sekunden pro Antwort. Antworte auf <strong>Deutsch</strong> — je häufiger dein Wort, desto weiter kommst du."
    : "7 Aufgaben. 25 Sekunden pro Antwort. Antworte auf <strong>Deutsch</strong> — je seltener dein Wort, desto tiefer tauchst du.";
  if (el.btnSchnupper) el.btnSchnupper.textContent = isCruise ? "Küstenfahrt" : "Schnuppertauchen";
  if (el.btnTief) el.btnTief.textContent = isCruise ? "Hochsee" : "Tieftauchen";
  if (el.btnSchnupper) el.btnSchnupper.classList.toggle("selected", state.diveMode === "schnupper");
  if (el.btnTief) el.btnTief.classList.toggle("selected", state.diveMode === "tief");
  if (el.btnSolo) el.btnSolo.textContent = isCruise ? "SoloCruise" : "SoloDive";
  if (el.btnTeam) el.btnTeam.textContent = isCruise ? "TeamCruise" : "TeamDive";
  if (el.btnTeamStart) el.btnTeamStart.textContent = isCruise ? "TeamCruise starten" : "TeamDive starten";
  if (el.btnModeSwitch) el.btnModeSwitch.textContent = isCruise ? "⚓ Zu DeutschDive" : "🚢 Zu DeutschCruise";
  if (el.btnExpedition) el.btnExpedition.classList.toggle("hidden", isCruise);
  if (el.vaultTitle) el.vaultTitle.textContent = isCruise ? "Stammwortschatz — häufige Wörter" : "Tiefstand — seltene Wörter";
  if (el.vaultDesc) el.vaultDesc.textContent = vaultDescription();
  if (el.depthPanelHeading) el.depthPanelHeading.textContent = isCruise ? "Entfernung" : "Tauchtiefe";
  if (el.zonePanelHeading) el.zonePanelHeading.textContent = isCruise ? "Ozeane // Kurs" : "Zonen // Sonar";
  if (el.mapPanelHeading) el.mapPanelHeading.textContent = isCruise ? "Seekarte" : "Tauchkarte";
  if (el.milestoneSectionLabel) el.milestoneSectionLabel.textContent = isCruise ? "Hafenprotokoll" : "Tiefenprotokoll";
  if (el.btnMilestoneContinueLabel) el.btnMilestoneContinueLabel.textContent = isCruise ? "Weiterfahren ⚓" : "Weitertauchen ↓";
  if (el.gaugeTicks) {
    const ticks = isCruise ? ["0", "800", "2.000", "4.000", "6.500", "12.000 SM"] : ["0", "200", "1.000", "4.000", "6.000", "11.000 M"];
    const spans = el.gaugeTicks.children;
    for (let i = 0; i < spans.length && i < ticks.length; i++) spans[i].textContent = ticks[i];
  }
  const zones = activeZones();
  if (el.zoneLabels) {
    el.zoneLabels.innerHTML = "";
    for (const z of zones) {
      const d = document.createElement("span");
      d.className = "zone-label";
      d.textContent = z.name;
      el.zoneLabels.appendChild(d);
    }
  }
  if (window.DD && DD.graphics && DD.graphics.setMode) DD.graphics.setMode(state.gameMode);
  updateSpriteLabels();
  updateDepth();
}

function toggleGameMode() {
  stopTimer();
  el.loadStatus.classList.add("hidden");
  if (state.screen === "game" || state.screen === "campaign") state.screen = "start";
  state.gameMode = state.gameMode === "dive" ? "cruise" : "dive";
  state.shownMilestones = new Set();
  state.score = 0;
  state.index = 0;
  state.results = [];
  state.race = null;
  state.campaignRun = false;
  state.campaignSite = null;
  state.campaignDebrief = null;
  state.campaignView = "map";
  state.campaignLoading = false;
  state.campaignRequest++;
  updateSave((data) => { data.settings.gameMode = state.gameMode; });
  applyGameMode();
  if (window.DD && DD.audio) DD.audio.sfx.click();
  render();
}

function render() {
  el.start.classList.toggle("hidden", state.screen !== "start");
  el.game.classList.toggle("hidden", state.screen !== "game");
  el.result.classList.toggle("hidden", state.screen !== "result");
  el.campaign.classList.toggle("hidden", state.screen !== "campaign");
  const isCruise = state.gameMode === "cruise";
  el.consoleStatus.textContent = state.screen === "game"
    ? state.campaignRun ? "Expedition aktiv" : (isCruise ? "Kreuzfahrt aktiv" : "Tauchgang aktiv")
    : state.screen === "campaign"
      ? "Expedition // Wracks und Wörter"
      : state.screen === "result"
        ? (isCruise ? "Kreuzfahrt beendet" : "Tauchgang beendet")
        : "System bereit";
  if (state.screen === "game") {
    if (!maybeShowMilestone()) renderPrompt();
  } else if (state.screen === "result") renderResults();
  else if (state.screen === "campaign") renderCampaignView();
}

function maybeShowMilestone() {
  if (state.campaignRun) return false;
  const progress = currentProgress();
  const milestones = activeMilestones();
  const isCruise = state.gameMode === "cruise";
  for (const m of milestones) {
    const key = isCruise ? m.distance : m.depth;
    if (progress >= key && !state.shownMilestones.has(key)) {
      state.shownMilestones.add(key);
      el.milestoneCode.textContent = m.code;
      el.milestoneTitle.textContent = m.title;
      if (isCruise) {
        el.milestoneZone.textContent = "Hafen " + m.port + " · " + m.ocean + " · " + m.distance.toLocaleString("de-DE") + " sm";
      } else {
        el.milestoneZone.textContent = m.zone + " · " + m.depth.toLocaleString("de-DE") + " m";
      }
      el.milestoneFact.textContent = m.fact;
      el.milestoneCard.classList.remove("hidden");
      if (window.DD && DD.audio) DD.audio.sfx.milestone();
      seaFx.burst(18, { color: "#e7b85a", shape: "diamond", gravity: 0 });
      return true;
    }
  }
  return false;
}

function loadRanking() {
  return SAVE.get().ranking;
}

function rankingForMode(ranking) {
  return ranking.filter((entry) => entry.gameMode === state.gameMode);
}

function saveTeamScore(team, score, depth, dateStr) {
  updateSave((data) => {
    const existing = data.ranking.find((entry) => entry.team.toLowerCase() === team.toLowerCase() && entry.gameMode === state.gameMode);
    if (existing) {
      if (score > existing.score) {
        existing.score = score;
        existing.depth = depth;
        existing.date = dateStr;
      }
    } else {
      data.ranking.push({ team, score, depth, date: dateStr, gameMode: state.gameMode });
    }
    data.ranking.sort((a, b) => b.score - a.score);
    data.ranking = data.ranking.slice(0, 50);
  });
  return loadRanking();
}

function mixColor(a, b, f) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * f)).join(",");
}

function updateDepth() {
  const isCruise = state.gameMode === "cruise";
  const progress = currentProgress();
  const max = activeMax();
  const zones = activeZones();
  const f = Math.min(1, progress / max);
  const foundZone = zones.findIndex((zone) => progress <= zone.max);
  const zoneIndex = foundZone === -1 ? zones.length - 1 : foundZone;
  const label = progress.toLocaleString("de-DE") + (isCruise ? " SM" : " M");
  if (isCruise) {
    document.body.style.background =
      "linear-gradient(180deg, rgb(" + mixColor([135, 206, 235], [25, 55, 109], f) + ") 0%, rgb(" + mixColor([64, 164, 223], [10, 25, 47], f) + ") 75%)";
  } else {
    document.body.style.background =
      "linear-gradient(180deg, rgb(" + mixColor([22, 75, 93], [1, 3, 7], f) + ") 0%, rgb(" + mixColor([8, 35, 55], [1, 3, 7], f) + ") 75%)";
  }
  document.body.dataset.zone = String(zoneIndex);
  document.body.dataset.gameMode = state.gameMode;
  if (el.submarine) {
    el.submarine.style.top = isCruise ? "calc(52% - var(--waterline-offset) + " + Math.round(f * 8) + "px)" : (6 + f * 68) + "%";
  }
  if (el.depthReadout) el.depthReadout.textContent = label;
  if (el.depthMarker) el.depthMarker.style.top = (f * 100) + "%";
  if (el.depthGauge) el.depthGauge.setAttribute("aria-label", (isCruise ? "Entfernung " : "Tauchtiefe ") + label);
  if (el.currentZone) el.currentZone.textContent = zones[zoneIndex].name.toUpperCase();
  if (el.minimapDepth) el.minimapDepth.textContent = label;
  if (el.minimap) el.minimap.setAttribute("aria-label", (isCruise ? "Seekarte: " : "Tauchkarte: ") + currentSpriteName() + " auf " + label);
  if (el.zoneLabels) {
    const labels = el.zoneLabels.children;
    for (let i = 0; i < zones.length; i++) {
      if (labels[i]) labels[i].classList.toggle("active", i === zoneIndex);
    }
  }
  if (window.DD && DD.graphics) DD.graphics.setDepth(progress, max);
}

const seaFx = {
  burst: function (n, options) {
    if (!window.DD || !DD.graphics) return;
    const opts = options || {};
    DD.graphics.burst(n, opts.element || el.submarine, opts);
  },
};

function showScorePop(points, color) {
  if (!el.scorePop) return;
  el.scorePop.textContent = "+" + points;
  el.scorePop.style.color = color;
  el.scorePop.classList.remove("show");
  void el.scorePop.offsetWidth;
  el.scorePop.classList.add("show");
}

function impact(kind) {
  if (!el.oceanView) return;
  const className = kind === "good" ? "impact-good" : "impact-bad";
  el.oceanView.classList.remove("impact-good", "impact-bad");
  void el.oceanView.offsetWidth;
  el.oceanView.classList.add(className);
  setTimeout(() => el.oceanView.classList.remove(className), 320);
}

function setupSea() {
  if (!window.DD || !DD.graphics) return;
  DD.graphics.init({
    sea: document.getElementById("sea"),
    submarine: el.submarineSprite,
    minimap: el.minimap,
  });
  updateSpriteLabels();
}

function renderRanking(olEl, ranking) {
  olEl.innerHTML = "";
  const filtered = rankingForMode(ranking);
  if (filtered.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Noch keine Team-Ergebnisse.";
    olEl.appendChild(li);
    return;
  }
  const isCruise = state.gameMode === "cruise";
  const unit = isCruise ? " sm" : " m";
  for (const entry of filtered.slice(0, 10)) {
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = entry.team;
    const pts = document.createElement("span");
    pts.className = "pts";
    pts.textContent = entry.score + " P · " + entry.depth.toLocaleString("de-DE") + unit;
    li.appendChild(name);
    li.appendChild(pts);
    olEl.appendChild(li);
  }
}

function startGame(mode, team, campaign) {
  const campaignSite = campaign && campaign.site;
  state.prompts = campaignSite ? campaign.prompts.slice() : (state.ueben ? PRACTICE_PROMPTS : DAILY_PROMPTS).slice();
  state.index = 0;
  state.score = 0;
  state.results = [];
  state.shownMilestones = new Set();
  state.mode = campaignSite ? "campaign" : mode;
  state.team = team || "";
  state.race = !campaignSite && mode === "race" ? [{ name: "Spieler 1", score: 0, time: 0 }, { name: "Spieler 2", score: 0, time: 0 }] : null;
  state.campaignRun = Boolean(campaignSite);
  state.campaignSite = campaignSite || null;
  state.campaignDebrief = null;
  if (!campaignSite) state.campaignRequest++;
  const isCruise = state.gameMode === "cruise";
  const diveLabel = isCruise ? "Kreuzfahrt" : "Tauchgang";
  const uebenLabel = isCruise ? "Übungs-Kreuzfahrt" : "Übungs-Tauchgang";
  const depthLabel = isCruise
    ? (state.diveMode === "schnupper" ? "Küstenfahrt" : "Hochsee")
    : (state.diveMode === "schnupper" ? "Schnuppertauchen" : "Tieftauchen");
  el.diveDate.textContent = campaignSite
    ? "· Expedition · " + campaignSite.name
    : state.ueben
      ? "· " + uebenLabel
      : mode === "race"
        ? "· Wettbewerb " + state.dateStr
        : "· " + diveLabel + " " + state.dateStr + " · " + depthLabel + (mode === "team" && team ? " · Team „" + team + "“" : "");
  if (el.campaignDiveBriefing) {
    el.campaignDiveBriefing.classList.toggle("hidden", !campaignSite);
    if (campaignSite) {
      el.campaignDiveReport.textContent = campaignSite.report;
      el.campaignDiveGlossary.innerHTML = "";
      for (const entry of campaignSite.glossary) {
        const item = document.createElement("li");
        item.textContent = entry.word + " — " + entry.hint;
        el.campaignDiveGlossary.appendChild(item);
      }
    }
  }
  state.screen = "game";
  if (window.DD && DD.audio) {
    DD.audio.unlock();
    DD.audio.sfx.select();
    DD.audio.startAmbient();
  }
  updateDepth();
  render();
}

async function startUeben() {
  const request = ++state.campaignRequest;
  if (window.DD && DD.audio) {
    DD.audio.unlock();
    DD.audio.sfx.select();
    DD.audio.startAmbient();
  }
  el.loadStatus.textContent = "Wortschatz wird geladen …";
  el.loadStatus.classList.remove("hidden");
  const manifest = window.DD_MANIFEST || [];
  const rng = mulberry32((Math.random() * 0xffffffff) >>> 0);
  const reviewPrompts = fundarchivPrompts();
  const needed = Math.max(0, CORE.PROMPTS_PER_DAY - reviewPrompts.length);
  const picked = CORE.pickPracticeSlugs(manifest, rng, state.diveMode).slice(0, needed);
  window.PROMPTS = [];
  await Promise.all(picked.map(loadCategory));
  if (request !== state.campaignRequest) return;
  const categoryPrompts = window.PROMPTS || [];
  parsePacks(categoryPrompts);
  PRACTICE_PROMPTS = reviewPrompts.concat(categoryPrompts);
  PROMPTS = PRACTICE_PROMPTS;
  el.loadStatus.classList.add("hidden");
  state.ueben = true;
  startGame("solo", "");
}

function renderPrompt() {
  const p = state.prompts[state.index];
  const choice = Array.isArray(p.options);
  const find = p.interaction === "find";
  const categorize = p.interaction === "categorize";
  const custom = find || categorize;
  state.interactionDraft = { find: new Set(), categories: {} };
  state.interactionButtons = [];
  el.hudRound.textContent = "Aufgabe " + (state.index + 1) + "/" + state.prompts.length;
  el.hudScore.textContent = state.score + " Punkte";
  el.hudPlayer.textContent = state.race ? "> " + state.race[state.index % 2].name : "";
  el.promptPassage.textContent = p.passage || "";
  el.promptPassage.classList.toggle("hidden", !p.passage);
  el.promptText.textContent = p.text;
  el.interactionHint.textContent = p.instruction || "";
  el.interactionHint.classList.toggle("hidden", !p.instruction);
  el.choiceOptions.innerHTML = "";
  el.choiceOptions.classList.toggle("hidden", !choice);
  el.interactionOptions.innerHTML = "";
  el.interactionOptions.classList.toggle("hidden", !custom);
  el.form.classList.toggle("hidden", choice);
  el.input.classList.toggle("hidden", custom);
  el.answerSubmit.disabled = false;
  el.answerSubmit.textContent = categorize ? "Kategorien prüfen" : "Abschicken";
  el.feedback.textContent = "";
  el.feedback.className = "feedback";
  el.feedback.style.color = "";
  if (el.scorePop) {
    el.scorePop.classList.remove("show");
    el.scorePop.textContent = "";
  }
  if (el.oceanView) el.oceanView.classList.remove("impact-good", "impact-bad");
  el.input.value = "";
  el.input.disabled = false;
  if (choice) {
    for (const [index, option] of p.options.entries()) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn choice-option";
      button.textContent = String.fromCharCode(65 + index) + ") " + option;
      button.addEventListener("click", () => {
        if (el.input.disabled) return;
        submitAnswer(option);
      });
      el.choiceOptions.appendChild(button);
    }
    if (el.choiceOptions.children.length > 0) el.choiceOptions.children[0].focus();
  } else if (find) {
    const words = document.createElement("div");
    words.className = "find-words";
    for (const token of p.tokens) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn find-word";
      button.textContent = token.text;
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => {
        if (el.input.disabled) return;
        const selected = state.interactionDraft.find;
        if (selected.has(token.index)) selected.delete(token.index);
        else selected.add(token.index);
        const active = selected.has(token.index);
        button.classList.toggle("selected", active);
        button.setAttribute("aria-pressed", String(active));
      });
      state.interactionButtons.push(button);
      words.appendChild(button);
    }
    el.interactionOptions.appendChild(words);
    if (state.interactionButtons.length > 0) state.interactionButtons[0].focus();
  } else if (categorize) {
    for (const [index, item] of p.items.entries()) {
      const row = document.createElement("div");
      row.className = "categorize-row";
      const word = document.createElement("span");
      word.className = "categorize-word";
      word.textContent = item.word;
      const choices = document.createElement("div");
      choices.className = "categorize-choices";
      row.appendChild(word);
      row.appendChild(choices);
      for (const category of Object.keys(CAMPAIGN.CATEGORY_LABELS)) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-small categorize-choice";
        button.textContent = CAMPAIGN.CATEGORY_LABELS[category];
        button.dataset.category = category;
        button.setAttribute("aria-pressed", "false");
        button.addEventListener("click", () => {
          if (el.input.disabled) return;
          state.interactionDraft.categories[index] = category;
          for (const sibling of choices.children) {
            const active = sibling.dataset.category === category;
            sibling.classList.toggle("selected", active);
            sibling.setAttribute("aria-pressed", String(active));
          }
        });
        state.interactionButtons.push(button);
        choices.appendChild(button);
      }
      el.interactionOptions.appendChild(row);
    }
    if (state.interactionButtons.length > 0) state.interactionButtons[0].focus();
  } else {
    el.input.focus();
  }
  startTimer();
}

function stopTimer() {
  clearInterval(state.timerId);
  state.timerId = null;
}

function tick() {
  state.timeLeft -= 0.1;
  if (state.timeLeft <= 0) {
    stopTimer();
    onTimeout();
  } else if (state.timeLeft <= 5 && Math.abs(state.timeLeft % 1) < 0.1 && window.DD && DD.audio) {
    DD.audio.sfx.tick();
  }
  updateTimerBar();
}

function startTimer() {
  stopTimer();
  state.timeLeft = SECONDS_PER_PROMPT;
  updateTimerBar();
  state.timerId = setInterval(tick, 100);
}

function resumeTimer() {
  stopTimer();
  state.timerId = setInterval(tick, 100);
}

function updateTimerBar() {
  const pct = Math.max(0, (state.timeLeft / SECONDS_PER_PROMPT) * 100);
  el.timerFill.style.width = pct + "%";
  el.timerFill.classList.toggle("low", pct < 25);
}

function lockInput() {
  el.input.disabled = true;
  el.answerSubmit.disabled = true;
  for (const button of el.choiceOptions.children) button.disabled = true;
  for (const button of state.interactionButtons) button.disabled = true;
  if (state.race) {
    const pl = state.race[state.index % 2];
    pl.time += Math.max(0, SECONDS_PER_PROMPT - state.timeLeft);
  }
  stopTimer();
}

function levenshtein(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const n = b.length;
  const dp = new Array(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[n];
}

function stemMatch(p, norm) {
  if (!p._idx) {
    p._idx = {};
    for (const key of Object.keys(p.answers)) {
      const f = key[0];
      (p._idx[f] = p._idx[f] || []).push(key);
    }
  }
  const cands = [];
  if (norm.startsWith("ge") && norm.length > 6) cands.push(norm.slice(2));
  for (const suf of ["test", "tet", "ten", "te", "st", "et", "en", "t", "e"]) {
    if (norm.endsWith(suf) && norm.length - suf.length >= 4) cands.push(norm.slice(0, -suf.length));
  }
  const matches = new Set();
  for (const c of cands) {
    if (c.length < 4) continue;
    const bucket = p._idx[c[0]] || [];
    for (const key of bucket) {
      if (key.length >= 4 && (key === c || key.startsWith(c) || c.startsWith(key))) matches.add(key);
    }
  }
  return matches.size === 1 ? [...matches][0] : null;
}

function closestAnswer(p, norm) {
  if (norm.length < 4) return null;
  if (!p._idx) {
    p._idx = {};
    for (const key of Object.keys(p.answers)) {
      const f = key[0];
      (p._idx[f] = p._idx[f] || []).push(key);
    }
  }
  const candidates = p._idx[norm[0]] || Object.keys(p.answers);
  const maximumDistance = norm.length >= 8 ? 2 : 1;
  let best = null;
  let bestDist = maximumDistance + 1;
  let ambiguous = false;
  for (const key of candidates) {
    const d = levenshtein(norm, key);
    if (d < bestDist) {
      bestDist = d;
      best = key;
      ambiguous = false;
    } else if (d === bestDist && best !== null && key !== best) {
      ambiguous = true;
    }
  }
  return ambiguous ? null : best;
}

const EXACT_ONLY_SLUGS = new Set(["verben", "steigerung", "modalverb", "verbpraep", "dativplural", "fundarchiv"]);

function interactionAnswer(p) {
  if (p.interaction === "find") return [...state.interactionDraft.find];
  if (p.interaction === "categorize") return { ...state.interactionDraft.categories };
  return el.input.value;
}

function promptResultText(p) {
  return p.resultText || p.text;
}

function gradeAnswer(raw) {
  const p = state.prompts[state.index];
  const curve = state.gameMode === "cruise" ? cruisePoints : (x) => x;
  if (p.interaction === "find") {
    const selected = raw instanceof Set ? [...raw] : Array.isArray(raw) ? raw : [];
    if (selected.length === 0) return { points: 0, accepted: null, reason: "incomplete", message: "Wähle zuerst ein Wort aus." };
    const indices = [...new Set(selected)].filter((index) => Number.isInteger(index) && p.tokens[index]).sort((a, b) => a - b);
    const correct = p.answerIndices;
    const match = indices.length === correct.length && indices.every((index, position) => index === correct[position]);
    const given = indices.map((index) => p.tokens[index].text).join(" ") || "—";
    if (match) return { points: curve(p.points), accepted: p.answerKey };
    return { points: 0, accepted: null, reason: "find", given };
  }
  if (p.interaction === "categorize") {
    const selected = p.items.map((item, index) => Array.isArray(raw) ? raw[index] : raw && raw[index]);
    if (selected.some((category) => !CAMPAIGN.CATEGORY_LABELS[category])) {
      return { points: 0, accepted: null, reason: "incomplete", message: "Kategorisiere zuerst alle Wörter." };
    }
    const given = p.items.map((item, index) => item.word + " = " + CAMPAIGN.CATEGORY_LABELS[selected[index]]).join("; ");
    const match = selected.every((category, index) => category === p.items[index].category);
    if (match) return { points: curve(p.points), accepted: p.answerKey };
    return { points: 0, accepted: null, reason: "categorize", given };
  }
  const norm = normalize(raw);
  if (!norm) return { points: 0, accepted: null, reason: "empty" };
  if (p.options) {
    const correct = normalize(p.answer);
    if (norm === correct) return { points: curve(p.answers[correct]), accepted: correct };
    return { points: 0, accepted: null, reason: "choice" };
  }
  const answerKey = p.aliases && Object.prototype.hasOwnProperty.call(p.aliases, norm) ? p.aliases[norm] : norm;
  if (Object.prototype.hasOwnProperty.call(p.answers, answerKey)) {
    const result = { points: curve(p.answers[answerKey]), accepted: answerKey };
    if (answerKey !== norm) result.alias = norm;
    return result;
  }
  if (p.article) {
    const keys = Object.keys(p.answers);
    for (const key of keys) {
      if (key.endsWith(" " + norm)) return { points: 0, accepted: null, reason: "article" };
    }
    for (const article of ["der", "die", "das", "den"]) {
      const prefix = article + " ";
      if (!norm.startsWith(prefix)) continue;
      const bare = norm.slice(prefix.length);
      for (const key of keys) {
        if (key.endsWith(" " + bare)) return { points: 0, accepted: null, reason: "article" };
      }
    }
  }
  if (!p.article && !p.exact && !EXACT_ONLY_SLUGS.has(p.slug)) {
    const stem = stemMatch(p, norm);
    if (stem) return { points: curve(p.answers[stem]), accepted: norm, stem: stem };
  }
  return { points: 0, accepted: null, reason: "unknown", suggestion: closestAnswer(p, norm) };
}

function sampleAnswer() {
  const p = state.prompts[state.index];
  const keys = Object.keys(p.answers);
  return keys[Math.floor(Math.random() * keys.length)];
}

function submitAnswer(raw) {
  const p = state.prompts[state.index];
  const g = gradeAnswer(raw);
  if (g.reason === "incomplete") {
    el.feedback.textContent = g.message;
    el.feedback.className = "feedback bad";
    return;
  }
  lockInput();
  if (g.points > 0) {
    state.score += g.points;
    if (state.race) state.race[state.index % 2].score += g.points;
    if (p.reviewKey) resolveFundarchiv(p.reviewKey);
    addToPersonalVault(showFor(p, g.accepted), g.points, p.text);
    updateDepth();
    el.hudScore.textContent = state.score + " Punkte";
    el.feedback.textContent = "+" + g.points + " Punkte · " + tierFor(g.points) + " · „" + showFor(p, g.accepted) + "“";
    el.feedback.className = "feedback good";
    const color = tierColor(g.points);
    el.feedback.style.color = color;
    state.results.push({ prompt: promptResultText(p), answer: showFor(p, g.accepted), points: g.points, slug: p.slug, explanation: p.explanation });
    showScorePop(g.points, color);
    seaFx.burst(Math.max(4, Math.round(g.points / 10)), { color, shape: g.points >= 85 ? "diamond" : "cross" });
    impact("good");
    if (window.DD && DD.audio) {
      DD.audio.sfx.correct(g.points);
      DD.audio.speak(showFor(p, g.accepted));
    }
    scheduleNext(1400);
  } else if (g.reason === "article") {
    el.feedback.textContent = "Fast! Bitte mit Artikel: „" + p.article + " …“";
    el.feedback.className = "feedback bad";
    el.input.disabled = false;
    el.answerSubmit.disabled = false;
    el.input.classList.add("shake");
    setTimeout(() => el.input.classList.remove("shake"), 350);
    el.input.focus();
    if (window.DD && DD.audio) DD.audio.sfx.articleHint();
    resumeTimer();
  } else {
    const example = sampleAnswer();
    const hint = g.suggestion ? " Vielleicht hast du „" + showFor(p, g.suggestion) + "“ gemeint?" : "";
    el.feedback.textContent = "Nicht erkannt." + hint + " Ein gültiges Beispiel: „" + showFor(p, example) + "“";
    el.feedback.className = "feedback bad";
    state.results.push({ prompt: promptResultText(p), answer: g.given || "—", points: 0, slug: p.slug, explanation: p.explanation, example: showFor(p, example) });
    seaFx.burst(8, { element: el.input, color: "#ff8b82", shape: "glitch", gravity: 0 });
    impact("bad");
    if (window.DD && DD.audio) {
      DD.audio.sfx.wrong();
      DD.audio.speak(showFor(p, example));
    }
    scheduleNext(1800);
  }
}

function onTimeout() {
  const p = state.prompts[state.index];
  lockInput();
  const example = sampleAnswer();
  el.feedback.textContent = "Zeit abgelaufen! Ein gültiges Beispiel: „" + showFor(p, example) + "“";
  el.feedback.className = "feedback bad";
  state.results.push({ prompt: promptResultText(p), answer: "ZEIT", points: 0, slug: p.slug, explanation: p.explanation, example: showFor(p, example) });
  seaFx.burst(12, { element: el.input, color: "#ff8b82", shape: "glitch", gravity: 0 });
  impact("bad");
  if (window.DD && DD.audio) {
    DD.audio.sfx.timeout();
    DD.audio.speak(showFor(p, example));
  }
  setTimeout(next, 1800);
}

function scheduleNext(delay) {
  const request = state.campaignRequest;
  setTimeout(() => {
    if (request === state.campaignRequest) next();
  }, delay);
}

function next() {
  state.index++;
  if (state.index >= state.prompts.length) {
    if (state.campaignRun) {
      finishCampaignSurvey();
      return;
    }
    state.screen = "result";
    render();
  } else {
    render();
  }
}

function finishCampaignSurvey() {
  const site = state.campaignSite;
  const entry = CAMPAIGN.flatSites(CAMPAIGN_CONTENT).find((candidate) => candidate.site.id === site.id);
  const survey = CAMPAIGN_STORE.recordSurvey(site.id, state.results);
  addCampaignFindsToVault(state.results);
  state.campaignDebrief = {
    site,
    segment: entry.segment,
    results: state.results.slice(),
    survey,
    summary: survey.summary,
  };
  state.campaignRun = false;
  state.campaignView = "debrief";
  state.screen = "campaign";
  stopTimer();
  if (window.DD && DD.audio) {
    DD.audio.stopAmbient();
    DD.audio.sfx.fanfare(state.score, MAX_TOTAL);
  }
  render();
}

function renderResults() {
  updateDepth();
  const isCruise = state.gameMode === "cruise";
  const progress = currentProgress();
  if (window.DD && DD.audio) {
    DD.audio.stopAmbient();
    DD.audio.sfx.fanfare(state.score, MAX_TOTAL);
  }
  el.resultTitle.textContent = isCruise ? "Kreuzfahrt beendet" : "Tauchgang beendet";
  if (state.race) {
    const [a, b] = state.race;
    const winner = a.score !== b.score
      ? (a.score > b.score ? a : b)
      : (a.time <= b.time ? a : b);
    el.resultTitle.textContent = winner.name + " gewinnt den Wettbewerb!";
    el.resultTotal.textContent = a.name + ": " + a.score + " P · " + a.time.toFixed(1) + " s   —   " + b.name + ": " + b.score + " P · " + b.time.toFixed(1) + " s";
  } else {
    el.resultTotal.textContent = state.score + " / " + MAX_TOTAL + " Punkte";
  }
  const resultLabel = (isCruise ? "Entfernung: " : "Tauchtiefe: ") + progress.toLocaleString("de-DE") + (isCruise ? " sm" : " m");
  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) {
    el.resultDepth.textContent = resultLabel;
  } else {
    const t0 = performance.now();
    const dur = 1200;
    (function countUp(t) {
      const k = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      el.resultDepth.textContent = (isCruise ? "Entfernung: " : "Tauchtiefe: ") + Math.round(progress * eased).toLocaleString("de-DE") + (isCruise ? " sm" : " m");
      if (k < 1) requestAnimationFrame(countUp);
    })(t0);
  }
  el.resultList.innerHTML = "";
  for (const r of state.results) {
    const li = document.createElement("li");
    const left = document.createElement("span");
    const tier = r.points > 0 ? " · " + tierFor(r.points) : "";
    left.textContent = r.prompt + " → " + r.answer;
    const right = document.createElement("span");
    right.className = "pts";
    right.textContent = "+" + r.points;
    const tierSpan = document.createElement("span");
    tierSpan.className = "tier";
    tierSpan.textContent = tier;
    right.appendChild(tierSpan);
    li.appendChild(left);
    li.appendChild(right);
    el.resultList.appendChild(li);
  }
  if (state.mode === "team" && state.team) {
    const ranking = saveTeamScore(state.team, state.score, progress, state.dateStr);
    el.rankingResultWrap.classList.remove("hidden");
    renderRanking(el.rankingResult, ranking);
  } else {
    el.rankingResultWrap.classList.add("hidden");
  }
}

function campaignNode(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function campaignIllustration(site, className) {
  const canvas = campaignNode("canvas", className);
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Silhouette: " + site.name);
  if (window.DD && DD.campaignArt) DD.campaignArt.drawSite(canvas, site);
  return canvas;
}

function campaignAction(label, handler, disabled) {
  const button = campaignNode("button", "btn", label);
  button.type = "button";
  button.disabled = Boolean(disabled);
  button.addEventListener("click", () => {
    clickSfx();
    handler();
  });
  return button;
}

function campaignActions(buttons) {
  const row = campaignNode("div", "mode-row campaign-actions");
  for (const button of buttons) if (button) row.appendChild(button);
  return row;
}

function resetCampaignContent() {
  el.campaignContent.innerHTML = "";
  el.campaignStatus.textContent = CAMPAIGN_STORE.getMeta().lastPersisted === false
    ? "Speichern fehlgeschlagen; der Fortschritt gilt nur für diese Sitzung."
    : "";
}

function openCampaign() {
  if (state.gameMode !== "dive" || !CAMPAIGN_CONTENT) return;
  state.campaignRequest++;
  state.campaignLoading = false;
  stopTimer();
  state.campaignRun = false;
  state.campaignSite = null;
  state.campaignDebrief = null;
  state.campaignView = "map";
  state.screen = "campaign";
  if (window.DD && DD.audio) DD.audio.stopAmbient();
  render();
}

function leaveCampaign() {
  state.campaignRequest++;
  state.campaignLoading = false;
  stopTimer();
  el.loadStatus.classList.add("hidden");
  state.campaignRun = false;
  state.campaignSite = null;
  state.campaignDebrief = null;
  state.campaignView = "map";
  state.screen = "start";
  if (window.DD && DD.audio) DD.audio.stopAmbient();
  render();
}

function openCampaignBriefing(siteId) {
  const status = CAMPAIGN.siteStatuses(CAMPAIGN_CONTENT, CAMPAIGN_STORE.get()).find((entry) => entry.site.id === siteId);
  if (!status || !status.unlocked) return;
  state.campaignRequest++;
  state.campaignLoading = false;
  state.campaignRun = false;
  state.campaignSite = status.site;
  state.campaignDebrief = null;
  state.campaignView = "briefing";
  state.screen = "campaign";
  render();
}

function renderCampaignView() {
  if (state.campaignView === "briefing" && state.campaignSite) renderCampaignBriefing(state.campaignSite);
  else if (state.campaignView === "debrief" && state.campaignDebrief) renderCampaignDebrief(state.campaignDebrief);
  else renderCampaignMap();
}

function appendGlossary(container, glossary) {
  const list = campaignNode("ul", "campaign-glossary");
  for (const entry of glossary) list.appendChild(campaignNode("li", "", entry.word + " — " + entry.hint));
  container.appendChild(list);
}

function appendCampaignEnding(container, summary) {
  if (!summary.complete) return;
  const card = campaignNode("section", "campaign-story-card campaign-ending");
  card.appendChild(campaignNode("h3", "", CAMPAIGN_CONTENT.ending.title));
  card.appendChild(campaignNode("p", "", CAMPAIGN_CONTENT.ending.text));
  const egg = CAMPAIGN_CONTENT.easterEgg;
  if (summary.easterEgg) {
    card.appendChild(campaignNode("h4", "campaign-egg-title", "Zusatzseite: " + egg.word));
    card.appendChild(campaignNode("p", "", egg.etymology));
    card.appendChild(campaignNode("p", "campaign-egg-line", egg.line));
    card.appendChild(campaignNode("p", "", egg.teaser));
    card.appendChild(campaignNode("p", "campaign-source", egg.source));
    card.appendChild(campaignNode("p", "campaign-source", egg.license));
    if (egg.url) {
      const link = campaignNode("a", "", "Etymologie bei DWDS nachschlagen");
      link.href = egg.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      card.appendChild(link);
    }
  } else {
    const threshold = Math.round(CAMPAIGN_CONTENT.easterEggThreshold * 100);
    const accuracy = Math.round(summary.accuracy * 100);
    card.appendChild(campaignNode("p", "muted", "Zusatzseite ab " + threshold + " % richtigen Aufgaben: Deine beste Quote ist " + accuracy + " %. Du kannst einzelne Orte wiederholen."));
  }
  container.appendChild(card);
}

function renderCampaignMap() {
  resetCampaignContent();
  const progress = CAMPAIGN_STORE.get();
  const summary = CAMPAIGN.summarize(CAMPAIGN_CONTENT, progress);
  const statuses = CAMPAIGN.siteStatuses(CAMPAIGN_CONTENT, progress);
  el.campaignContent.appendChild(campaignNode("h2", "", CAMPAIGN_CONTENT.title));
  el.campaignContent.appendChild(campaignNode("h3", "", CAMPAIGN_CONTENT.intro.title));
  el.campaignContent.appendChild(campaignNode("p", "lead", CAMPAIGN_CONTENT.intro.text));
  el.campaignContent.appendChild(campaignNode("p", "campaign-progress", summary.surveyedSites + "/" + summary.totalSites + " Orte vermessen · " + summary.correctAssignments + "/" + summary.totalAssignments + " Aufgaben in der besten Quote richtig"));
  const next = CAMPAIGN.nextSite(CAMPAIGN_CONTENT, progress);
  const reviewCount = SAVE.get().vault.filter((entry) => entry.gameMode === "dive" && entry.points === 0).length;
  const actions = [next ? campaignAction("Expedition fortsetzen", () => openCampaignBriefing(next.site.id)) : null];
  actions.push(campaignAction("Fundarchiv üben (" + reviewCount + ")", () => {
    state.campaignRequest++;
    state.campaignRun = false;
    state.campaignSite = null;
    el.campaignStatus.textContent = "Fundarchiv wird geladen …";
    startUeben();
  }, reviewCount === 0));
  actions.push(campaignAction("Zurück zum Daily Dive", leaveCampaign));
  el.campaignContent.appendChild(campaignActions(actions));
  appendCampaignEnding(el.campaignContent, summary);
  for (const segment of CAMPAIGN_CONTENT.segments) {
    const section = campaignNode("section", "campaign-segment");
    section.appendChild(campaignNode("h3", "", segment.name));
    section.appendChild(campaignNode("p", "muted", segment.depth));
    const list = campaignNode("div", "campaign-site-list");
    for (const status of statuses.filter((entry) => entry.segment.id === segment.id)) {
      const row = campaignNode("div", "campaign-site");
      row.appendChild(campaignIllustration(status.site, "campaign-site-art campaign-site-art-small"));
      const button = campaignAction(status.site.name, () => openCampaignBriefing(status.site.id), !status.unlocked);
      button.classList.add("campaign-site-button");
      row.appendChild(button);
      row.appendChild(campaignNode("p", "muted", status.site.depthMeters.toLocaleString("de-DE") + " M"));
      row.appendChild(campaignNode("p", "campaign-site-exercise", status.site.focus + " — " + status.site.briefing));
      list.appendChild(row);
    }
    section.appendChild(list);
    el.campaignContent.appendChild(section);
  }
}

function renderCampaignBriefing(site) {
  resetCampaignContent();
  const entry = CAMPAIGN.flatSites(CAMPAIGN_CONTENT).find((candidate) => candidate.site.id === site.id);
  el.campaignContent.appendChild(campaignNode("h2", "", site.name));
  el.campaignContent.appendChild(campaignNode("p", "campaign-site-meta", entry.segment.name + " · " + site.depthMeters.toLocaleString("de-DE") + " M"));
  el.campaignContent.appendChild(campaignIllustration(site, "campaign-site-art campaign-site-art-large"));
  el.campaignContent.appendChild(campaignNode("p", "campaign-focus", "Sprachfokus: " + site.focus));
  const report = campaignNode("section", "campaign-briefing-section");
  report.appendChild(campaignNode("h3", "", "Lagebericht"));
  report.appendChild(campaignNode("p", "lead", site.report));
  appendGlossary(report, site.glossary);
  report.appendChild(campaignActions([campaignAction("Bericht vorlesen", () => {
    if (window.DD && DD.audio) DD.audio.speak(site.report);
  })]));
  el.campaignContent.appendChild(report);
  const briefing = campaignNode("section", "campaign-briefing-section");
  briefing.appendChild(campaignNode("h3", "", "Fundbriefing"));
  briefing.appendChild(campaignNode("p", "", site.briefing));
  el.campaignContent.appendChild(briefing);
  const card = campaignNode("details", "campaign-story-card");
  card.appendChild(campaignNode("summary", "", site.card.title));
  card.appendChild(campaignNode("p", "", site.card.text));
  card.appendChild(campaignNode("h4", "", "Fragen zum Text"));
  const questions = campaignNode("ul", "campaign-glossary");
  for (const question of site.card.questions) questions.appendChild(campaignNode("li", "", question));
  card.appendChild(questions);
  card.appendChild(campaignNode("p", "campaign-source", site.card.source));
  card.appendChild(campaignNode("p", "campaign-source", site.card.license));
  if (site.card.url) {
    const link = campaignNode("a", "", "Quelle zum Kartenthema öffnen");
    link.href = site.card.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    card.appendChild(link);
  }
  el.campaignContent.appendChild(card);
  el.campaignContent.appendChild(campaignActions([
    campaignAction("Tauchgang beginnen", () => startCampaignSite(site.id)),
    campaignAction("Zurück zur Karte", () => {
      state.campaignView = "map";
      state.campaignSite = null;
      render();
    }),
  ]));
}

function campaignQuestionPrompt(question, site, bankPrompt) {
  if (question.type === "bank") {
    return {
      ...bankPrompt,
      text: question.prompt || bankPrompt.text,
      passage: question.passage || site.readingPassage || "",
      explanation: question.explanation,
    };
  }
  const base = {
    text: question.prompt,
    passage: question.passage || site.readingPassage || "",
    slug: "campaign-" + question.type,
    points: question.points,
    answers: {},
    show: {},
    aliases: {},
    exact: true,
    explanation: question.explanation,
    instruction: question.instruction || "",
  };
  if (question.type === "typed" || question.type === "choice") {
    const values = question.type === "choice" ? [question.answer] : question.answers;
    for (const value of values) {
      const key = normalize(value);
      base.answers[key] = question.points;
      base.show[key] = value;
    }
    return {
      ...base,
      slug: question.type === "choice" ? "campaign-choice" : "campaign-typed",
      options: question.type === "choice" ? question.options.slice() : undefined,
      answer: question.type === "choice" ? question.answer : undefined,
    };
  }
  if (question.type === "find") {
    const tokens = CAMPAIGN.sentenceTokens(question.sentence);
    const answerIndices = [];
    const used = new Set();
    for (const answer of question.answer) {
      const key = CAMPAIGN.tokenKey(answer);
      const token = tokens.find((candidate) => !used.has(candidate.index) && candidate.key === key);
      if (token) {
        answerIndices.push(token.index);
        used.add(token.index);
      }
    }
    if (answerIndices.length !== question.answer.length) throw new Error("Die Markierung passt nicht zum Satz: " + question.prompt);
    const display = question.answer.join(" ");
    const key = normalize(display);
    base.answers[key] = question.points;
    base.show[key] = display;
    return {
      ...base,
      interaction: "find",
      target: question.target,
      sentence: question.sentence,
      tokens,
      answerIndices,
      answerKey: key,
      answerDisplay: display,
      resultText: question.prompt + " „" + question.sentence + "“",
    };
  }
  if (question.type === "categorize") {
    const items = question.words.map((entry) => ({ word: entry.word, category: entry.category }));
    const display = items.map((item) => item.word + " = " + CAMPAIGN.CATEGORY_LABELS[item.category]).join("; ");
    const key = normalize(display);
    base.answers[key] = question.points;
    base.show[key] = display;
    return {
      ...base,
      interaction: "categorize",
      items,
      answerKey: key,
      answerDisplay: display,
      resultText: question.prompt + " " + items.map((item) => item.word).join(", "),
    };
  }
  return base;
}

async function startCampaignSite(siteId) {
  if (state.campaignLoading || state.gameMode !== "dive") return;
  const status = CAMPAIGN.siteStatuses(CAMPAIGN_CONTENT, CAMPAIGN_STORE.get()).find((entry) => entry.site.id === siteId);
  if (!status || !status.unlocked) return;
  const request = ++state.campaignRequest;
  state.campaignLoading = true;
  el.campaignStatus.textContent = "Wortschatz für den Tauchplatz wird geladen …";
  try {
    const questions = status.site.questions;
    if (questions && questions.length !== CORE.PROMPTS_PER_DAY) throw new Error("Ein Tauchplatz braucht genau " + CORE.PROMPTS_PER_DAY + " Aufgaben");
    const slugs = questions
      ? questions.filter((question) => question.type === "bank").map((question) => question.category)
      : CAMPAIGN.pickSiteSlugs(status.site, window.DD_MANIFEST || []);
    window.PROMPTS = [];
    await Promise.all([...new Set(slugs)].map(loadCategory));
    if (request !== state.campaignRequest) return;
    const loaded = window.PROMPTS || [];
    parsePacks(loaded);
    const bySlug = new Map(loaded.map((prompt) => [prompt.slug, prompt]));
    const prompts = questions
      ? questions.map((question) => {
        if (question.type === "bank" && !bySlug.has(question.category)) throw new Error("Die Kategorie " + question.category + " konnte nicht geladen werden");
        return campaignQuestionPrompt(question, status.site, bySlug.get(question.category));
      })
      : slugs.map((slug) => bySlug.get(slug));
    if (prompts.some((prompt) => !prompt)) throw new Error("Ein Kategoriepool konnte nicht geladen werden");
    state.ueben = false;
    startGame("solo", "", { site: status.site, prompts });
  } catch (error) {
    if (request === state.campaignRequest) el.campaignStatus.textContent = "Tauchplatz konnte nicht geladen werden: " + error.message;
  } finally {
    if (request === state.campaignRequest) {
      state.campaignLoading = false;
      if (state.screen !== "campaign") el.campaignStatus.textContent = "";
    }
  }
}

function renderCampaignDebrief(data) {
  resetCampaignContent();
  const { site, segment, results, survey, summary } = data;
  el.campaignContent.appendChild(campaignNode("h2", "", "Bergungs-Debriefing // " + site.name));
  el.campaignContent.appendChild(campaignNode("p", "total", survey.correct + "/" + survey.total + " Aufgaben richtig · beste Quote " + survey.bestCorrect + "/" + survey.total));
  el.campaignContent.appendChild(campaignNode("p", "lead", site.debrief));
  const find = campaignNode("section", "campaign-story-card");
  find.appendChild(campaignNode("h3", "", "Fund // " + site.find.title));
  find.appendChild(campaignNode("p", "", site.find.text));
  el.campaignContent.appendChild(find);
  const list = campaignNode("ul", "results campaign-results");
  for (const result of results) {
    const item = campaignNode("li");
    const left = campaignNode("span");
    left.textContent = result.prompt + " → " + result.answer + (result.points === 0 && result.example ? " · Fund: " + result.example : "");
    const explanation = result.explanation || site.explanations && site.explanations[result.slug] || segment.explanations && segment.explanations[result.slug] || site.debrief;
    left.appendChild(campaignNode("span", "campaign-explanation", explanation));
    const right = campaignNode("span", "pts", "+" + result.points);
    right.appendChild(campaignNode("span", "tier", result.points > 0 ? tierFor(result.points) : "im Fundarchiv"));
    item.appendChild(left);
    item.appendChild(right);
    list.appendChild(item);
  }
  el.campaignContent.appendChild(list);
  if (survey.correct < survey.total) {
    const scaffold = campaignNode("section", "campaign-story-card campaign-scaffold");
    scaffold.appendChild(campaignNode("h3", "", "Stütze für den zweiten Tauchgang"));
    scaffold.appendChild(campaignNode("p", "", site.briefing));
    appendGlossary(scaffold, site.glossary);
    el.campaignContent.appendChild(scaffold);
  }
  appendCampaignEnding(el.campaignContent, summary);
  const next = CAMPAIGN.nextSite(CAMPAIGN_CONTENT, CAMPAIGN_STORE.get());
  el.campaignContent.appendChild(campaignActions([
    campaignAction(survey.correct < survey.total ? "Zweiter Tauchgang mit Lagebericht" : "Tauchplatz wiederholen", () => openCampaignBriefing(site.id)),
    next ? campaignAction("Nächsten Tauchplatz öffnen", () => openCampaignBriefing(next.site.id)) : null,
    campaignAction("Expeditionskarte", () => {
      state.campaignView = "map";
      state.campaignSite = null;
      state.campaignDebrief = null;
      render();
    }),
  ]));
}

function clickSfx() {
  if (window.DD && DD.audio) DD.audio.sfx.click();
}

function cycleSprite() {
  if (!window.DD || !DD.graphics || !DD.graphics.cycleSprite) return;
  clickSfx();
  DD.graphics.cycleSprite();
  updateSpriteLabels();
  updateDepth();
}

el.btnSolo.addEventListener("click", () => { clickSfx(); state.ueben = false; startGame("solo", ""); });
el.btnUeben.addEventListener("click", () => { clickSfx(); startUeben(); });
el.btnRace.addEventListener("click", () => { clickSfx(); state.ueben = false; startGame("race", ""); });
el.btnSchnupper.addEventListener("click", () => {
  clickSfx();
  state.diveMode = "schnupper";
  updateSave((data) => { data.settings.diveMode = state.diveMode; });
  el.btnSchnupper.classList.add("selected");
  el.btnTief.classList.remove("selected");
});
el.btnTief.addEventListener("click", () => {
  clickSfx();
  state.diveMode = "tief";
  updateSave((data) => { data.settings.diveMode = state.diveMode; });
  el.btnTief.classList.add("selected");
  el.btnSchnupper.classList.remove("selected");
});
el.btnTeam.addEventListener("click", () => {
  clickSfx();
  el.teamSetup.classList.remove("hidden");
  el.teamName.focus();
});
el.btnTeamStart.addEventListener("click", () => {
  const team = el.teamName.value.trim() || "Team";
  state.ueben = false;
  startGame("team", team);
});
el.btnMilestoneContinue.addEventListener("click", () => {
  clickSfx();
  el.milestoneCard.classList.add("hidden");
  render();
});
el.btnVault.addEventListener("click", () => {
  clickSfx();
  renderVault();
  el.vaultCard.classList.remove("hidden");
});
el.btnVaultClose.addEventListener("click", () => {
  clickSfx();
  el.vaultCard.classList.add("hidden");
});

function buildReport() {
  const isCruise = state.gameMode === "cruise";
  return {
    game: isCruise ? "DeutschCruise" : "DeutschDive",
    version: 2,
    date: state.dateStr,
    gameMode: state.gameMode,
    mode: state.mode,
    team: state.team || null,
    diveMode: state.diveMode,
    score: state.score,
    maxScore: MAX_TOTAL,
    depthM: isCruise ? null : currentDepth(),
    distanceSM: isCruise ? currentDistance() : null,
    race: state.race ? state.race.map((p) => ({ name: p.name, score: p.score, totalTimeS: Math.round(p.time * 10) / 10 })) : null,
    results: state.results,
    ranking: rankingForMode(loadRanking()),
  };
}

el.btnExport.addEventListener("click", async () => {
  const report = buildReport();
  const json = JSON.stringify(report, null, 2);
  el.exportStatus.textContent = "Bericht wird erstellt …";
  let ok = false;
  try {
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "deutsch" + (state.gameMode === "cruise" ? "cruise" : "dive") + "-bericht-" + state.dateStr + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    ok = true;
  } catch (e) {}
  try {
    await navigator.clipboard.writeText(json);
    ok = true;
  } catch (e) {}
  el.exportStatus.textContent = ok ? "Bericht exportiert (Download + Zwischenablage)." : "Export fehlgeschlagen.";
});
el.btnAgain.addEventListener("click", () => {
  clickSfx();
  state.campaignRequest++;
  state.prompts = state.prompts.slice();
  state.index = 0;
  state.score = 0;
  state.results = [];
  state.shownMilestones = new Set();
  state.mode = "solo";
  state.team = "";
  state.race = null;
  state.screen = "game";
  const isCruise = state.gameMode === "cruise";
  el.diveDate.textContent = state.ueben
    ? (isCruise ? "· Übungs-Kreuzfahrt" : "· Übungs-Tauchgang")
    : (isCruise ? "· Kreuzfahrt " : "· Tauchgang ") + state.dateStr;
  if (window.DD && DD.audio) {
    DD.audio.unlock();
    DD.audio.sfx.select();
    DD.audio.startAmbient();
  }
  updateDepth();
  render();
});

if (el.submarineSprite) {
  el.submarineSprite.addEventListener("click", cycleSprite);
  el.submarineSprite.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    cycleSprite();
  });
}
if (el.btnModeSwitch) {
  el.btnModeSwitch.addEventListener("click", toggleGameMode);
}
if (el.btnExpedition) {
  el.btnExpedition.addEventListener("click", () => {
    clickSfx();
    openCampaign();
  });
}
el.form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (el.input.disabled) return;
  submitAnswer(interactionAnswer(state.prompts[state.index]));
});

function renderMuteBtn() {
  if (!el.btnMute) return;
  const muted = Boolean(window.DD && DD.audio && DD.audio.isMuted());
  el.btnMute.textContent = muted ? "TON: AUS" : "TON: AN";
  el.btnMute.setAttribute("aria-pressed", String(muted));
}

function renderVoiceSelect() {
  if (!el.voiceSelect || !window.DD || !DD.audio) return;
  const voices = DD.audio.listVoices();
  if (!voices.length) {
    el.voiceSelect.classList.add("hidden");
    return;
  }
  el.voiceSelect.classList.remove("hidden");
  const current = DD.audio.currentVoiceURI();
  el.voiceSelect.innerHTML = "";
  for (const v of voices) {
    const opt = document.createElement("option");
    opt.value = v.uri;
    opt.textContent = (v.german ? "DE // " : "") + v.name + " (" + v.lang + ")";
    if (v.uri === current) opt.selected = true;
    el.voiceSelect.appendChild(opt);
  }
}

if (el.voiceSelect) {
  el.voiceSelect.addEventListener("change", () => {
    if (window.DD && DD.audio) {
      DD.audio.setVoice(el.voiceSelect.value);
      DD.audio.speak("Guten Tag!");
    }
  });
}

if (window.speechSynthesis) {
  speechSynthesis.onvoiceschanged = function () {
    renderVoiceSelect();
  };
}

if (el.btnMute) {
  el.btnMute.addEventListener("click", () => {
    if (!window.DD || !DD.audio) return;
    DD.audio.unlock();
    DD.audio.setMuted(!DD.audio.isMuted());
    renderMuteBtn();
    renderSaveMeta();
  });
}

function renderSaveMeta() {
  if (!el.saveStatus) return;
  const meta = SAVE.getMeta();
  const messages = [];
  if (meta.source === "backup") messages.push("Spielstand aus dem Backup wiederhergestellt.");
  if (meta.source === "legacy") messages.push("Älterer Spielstand migriert.");
  if (meta.source === "import") messages.push("Spielstand importiert.");
  if (meta.issues.length) messages.push(meta.issues.join(" "));
  if (meta.lastPersisted === false) messages.push("Speichern fehlgeschlagen; die Änderung gilt nur für diese Sitzung.");
  el.saveStatus.textContent = messages.join(" ");
}

function applySaveSettings() {
  const settings = SAVE.get().settings;
  state.gameMode = settings.gameMode;
  state.diveMode = settings.diveMode;
  if (window.DD && DD.audio && DD.audio.syncSettings) DD.audio.syncSettings();
  applyGameMode();
  renderMuteBtn();
  renderVoiceSelect();
  const ranking = rankingForMode(loadRanking());
  el.rankingStartWrap.classList.toggle("hidden", ranking.length === 0);
  renderRanking(el.rankingStart, ranking);
}

el.btnSaveExport.addEventListener("click", () => {
  clickSfx();
  const json = SAVE.export();
  try {
    const blob = new Blob([json], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "deutschdive-spielstand-" + state.dateStr + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    el.saveStatus.textContent = "Spielstand exportiert.";
  } catch (error) {
    el.saveStatus.textContent = "Export fehlgeschlagen: " + error.message;
  }
});

el.btnSaveImport.addEventListener("click", () => {
  clickSfx();
  el.saveImportFile.click();
});

el.saveImportFile.addEventListener("change", async () => {
  const file = el.saveImportFile.files && el.saveImportFile.files[0];
  if (!file) return;
  if (typeof window.confirm === "function" && !window.confirm("Aktuellen Spielstand durch die ausgewählte Datei ersetzen?")) {
    el.saveImportFile.value = "";
    return;
  }
  try {
    SAVE.import(await file.text());
    applySaveSettings();
    renderSaveMeta();
  } catch (error) {
    el.saveStatus.textContent = "Import fehlgeschlagen: " + error.message;
  } finally {
    el.saveImportFile.value = "";
  }
});

(async function init() {
  state.dateStr = dateString();
  const settings = SAVE.get().settings;
  state.gameMode = settings.gameMode;
  state.diveMode = settings.diveMode;
  applyGameMode();
  el.diveDate.textContent = (state.gameMode === "cruise" ? "· Kreuzfahrt " : "· Tauchgang ") + state.dateStr;
  renderMuteBtn();
  renderVoiceSelect();
  renderSaveMeta();
  setupSea();
  updateDepth();
  const ranking = rankingForMode(loadRanking());
  el.rankingStartWrap.classList.toggle("hidden", ranking.length === 0);
  renderRanking(el.rankingStart, ranking);
  const manifest = window.DD_MANIFEST || [];
  const slugs = pickDailySlugs(manifest, state.dateStr);
  await Promise.all(slugs.map(loadCategory));
  PROMPTS = window.PROMPTS || [];
  parsePacks(PROMPTS);
  DAILY_PROMPTS = PROMPTS.slice();
  el.loadStatus.classList.add("hidden");
  el.btnSolo.disabled = false;
  el.btnTeam.disabled = false;
  el.btnUeben.disabled = false;
  el.btnRace.disabled = false;
  el.btnExpedition.disabled = false;
  updateDepth();
})();
