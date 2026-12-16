var PROMPTS = [];

const SECONDS_PER_PROMPT = 25;
const PROMPTS_PER_DAY = 7;
const MAX_TOTAL = PROMPTS_PER_DAY * 100;

const TIERS = [
  { min: 100, label: "1 von einer Krillion" },
  { min: 85, label: "Äußerst selten" },
  { min: 60, label: "Selten" },
  { min: 30, label: "Gebräuchlich" },
  { min: 15, label: "Häufig" },
  { min: 10, label: "Alltäglich" },
];

const TIER_COLORS = { 100: "#ffd700", 85: "#c77dff", 60: "#4dabf7", 30: "#69db7c", 15: "#ffa94d", 10: "#ced4da" };

const ZONES = [
  { max: 200, name: "Sonnenlichtzone" },
  { max: 1000, name: "Dämmerzone" },
  { max: 4000, name: "Midnight Zone" },
  { max: 6000, name: "Abyssalzone" },
  { max: 11000, name: "Hadopelagial" },
];

const MILESTONES = [
  { depth: 1000, emoji: "🦑", zone: "Midnight Zone (1000–4000 m)", title: "Tiefsee-Anglerfisch", fact: "In der Midnight Zone ist es stockdunkel. Der Tiefsee-Anglerfisch lockt Beute mit einem leuchtenden Köder an." },
  { depth: 4000, emoji: "🐙", zone: "Abyssalzone (4000–6000 m)", title: "Riesenkalmar", fact: "Erst 2004 gelang es, einen lebenden Riesenkalmar zu filmen. Hier unten jagt er in der Abyssalzone." },
  { depth: 10000, emoji: "🐌", zone: "Hadopelagial (6000–11000 m)", title: "Marianengraben", fact: "Selbst im tiefsten Graben der Erde leben noch Tiere: Seegurken, Schnecken und der Dumbo-Oktopus." },
];

const MAX_DEPTH = 11000;

function tierColor(points) {
  for (const t of TIERS) {
    if (points >= t.min) return TIER_COLORS[t.min];
  }
  return TIER_COLORS[10];
}

function currentDepth() {
  return Math.round((state.score / MAX_TOTAL) * MAX_DEPTH);
}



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
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dateString() {
  const now = new Date();
  return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
}

const SCHNUPPER_SLUGS = new Set(["tiere", "obst", "b", "s", "lang", "der", "die", "das", "personen", "staedte", "lebensmittel", "verben", "adjektive", "sch", "umlaut"]);

function pickDailySlugs(manifest, dateStr) {
  const rng = mulberry32(hashString("deutschdive2:" + dateStr));
  const pool = manifest
    .filter((m) => state.diveMode !== "schnupper" || SCHNUPPER_SLUGS.has(m.slug))
    .map((m) => ({ slug: m.slug, w: 1 / Math.sqrt(m.count) }));
  const picked = [];
  while (picked.length < PROMPTS_PER_DAY && pool.length > 0) {
    let total = 0;
    for (const item of pool) total += item.w;
    let r = rng() * total;
    let idx = 0;
    for (; idx < pool.length; idx++) {
      r -= pool[idx].w;
      if (r <= 0) break;
    }
    if (idx >= pool.length) idx = pool.length - 1;
    picked.push(pool.splice(idx, 1)[0].slug);
  }
  return picked;
}

function loadCategory(slug) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "data/" + slug + ".js";
    s.onload = resolve;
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
  }
}

function normalize(s) {
  return s
    .toLowerCase()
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
    .replace(/^(der|die|das) (.)/, (m, a, c) => a + " " + c.toUpperCase());
}

function showFor(p, key) {
  return (p.show && p.show[key]) || display(key);
}

function tierFor(points) {
  for (const t of TIERS) {
    if (points >= t.min) return t.label;
  }
  return "";
}

const state = {
  screen: "start",
  dateStr: "",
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
};

const VAULT_KEY = "deutschdive2:vault";

function loadPersonalVault() {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function addToPersonalVault(show, points, prompt) {
  if (points < 60) return;
  const arr = loadPersonalVault();
  if (!arr.some((e) => e.word === show)) {
    arr.push({ word: show, points: points, prompt: prompt, date: state.dateStr });
    try { localStorage.setItem(VAULT_KEY, JSON.stringify(arr.slice(-200))); } catch (e) {}
  }
}

function renderVault() {
  const own = loadPersonalVault();
  const ownWords = new Set(own.map((e) => e.word));
  el.vaultPersonal.innerHTML = "";
  if (own.length > 0) {
    const g = document.createElement("div");
    g.className = "vault-group";
    const h = document.createElement("h4");
    h.textContent = "Deine Funde (" + own.length + ")";
    const wrap = document.createElement("div");
    wrap.className = "vault-words";
    for (const e of own.slice().reverse()) {
      const c = document.createElement("span");
      c.className = "vault-chip own";
      c.textContent = e.word;
      const p = document.createElement("span");
      p.className = "pts";
      p.textContent = "+" + e.points;
      c.appendChild(p);
      wrap.appendChild(c);
    }
    g.appendChild(h);
    g.appendChild(wrap);
    el.vaultPersonal.appendChild(g);
  }
  el.vaultList.innerHTML = "";
  const vault = window.DD_VAULT || [];
  for (const group of vault) {
    const g = document.createElement("div");
    g.className = "vault-group";
    const h = document.createElement("h4");
    h.textContent = group.prompt;
    const wrap = document.createElement("div");
    wrap.className = "vault-words";
    for (const [word, pts] of group.entries) {
      const c = document.createElement("span");
      c.className = "vault-chip" + (ownWords.has(word) ? " own" : "");
      c.textContent = word;
      const p = document.createElement("span");
      p.className = "pts";
      p.textContent = "+" + pts;
      c.appendChild(p);
      wrap.appendChild(c);
    }
    g.appendChild(h);
    g.appendChild(wrap);
    el.vaultList.appendChild(g);
  }
}

var DAILY_PROMPTS = [];
var PRACTICE_PROMPTS = [];

const el = {
  diveDate: document.getElementById("dive-date"),
  start: document.getElementById("screen-start"),
  game: document.getElementById("screen-game"),
  result: document.getElementById("screen-result"),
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
  vaultPersonal: document.getElementById("vault-personal"),
  vaultList: document.getElementById("vault-list"),
  btnVaultClose: document.getElementById("btn-vault-close"),
  btnExport: document.getElementById("btn-export"),
  exportStatus: document.getElementById("export-status"),
  hudPlayer: document.getElementById("hud-player"),
  milestoneCard: document.getElementById("milestone-card"),
  milestoneEmoji: document.getElementById("milestone-emoji"),
  milestoneTitle: document.getElementById("milestone-title"),
  milestoneZone: document.getElementById("milestone-zone"),
  milestoneFact: document.getElementById("milestone-fact"),
  btnMilestoneContinue: document.getElementById("btn-milestone-continue"),
  submarine: document.getElementById("submarine"),
  lightRays: document.getElementById("light-rays"),
  seaFloor: document.getElementById("sea-floor"),
  zoneLabels: document.getElementById("zone-labels"),
  loadStatus: document.getElementById("load-status"),
  hudRound: document.getElementById("hud-round"),
  hudScore: document.getElementById("hud-score"),
  timerFill: document.getElementById("timer-fill"),
  promptText: document.getElementById("prompt-text"),
  form: document.getElementById("answer-form"),
  input: document.getElementById("answer-input"),
  feedback: document.getElementById("feedback"),
  resultTitle: document.getElementById("result-title"),
  resultDepth: document.getElementById("result-depth"),
  resultTotal: document.getElementById("result-total"),
  resultList: document.getElementById("result-list"),
};

function render() {
  el.start.classList.toggle("hidden", state.screen !== "start");
  el.game.classList.toggle("hidden", state.screen !== "game");
  el.result.classList.toggle("hidden", state.screen !== "result");
  if (state.screen === "game") {
    if (!maybeShowMilestone()) renderPrompt();
  } else if (state.screen === "result") renderResults();
}

function maybeShowMilestone() {
  const depth = currentDepth();
  for (const m of MILESTONES) {
    if (depth >= m.depth && !state.shownMilestones.has(m.depth)) {
      state.shownMilestones.add(m.depth);
      el.milestoneEmoji.textContent = m.emoji;
      el.milestoneTitle.textContent = m.title;
      el.milestoneZone.textContent = m.zone + " · " + m.depth.toLocaleString("de-DE") + " m";
      el.milestoneFact.textContent = m.fact;
      el.milestoneCard.classList.remove("hidden");
      return true;
    }
  }
  return false;
}

const RANKING_KEY = "deutschdive2:ranking";

function loadRanking() {
  try {
    const raw = localStorage.getItem(RANKING_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function saveTeamScore(team, score, depth, dateStr) {
  const arr = loadRanking();
  const existing = arr.find((e) => e.team === team);
  if (existing) {
    if (score > existing.score) {
      existing.score = score;
      existing.depth = depth;
      existing.date = dateStr;
    }
  } else {
    arr.push({ team, score, depth, date: dateStr });
  }
  arr.sort((a, b) => b.score - a.score);
  try {
    localStorage.setItem(RANKING_KEY, JSON.stringify(arr.slice(0, 50)));
  } catch (e) {}
  return arr;
}

function mixColor(a, b, f) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * f)).join(",");
}

function updateDepth() {
  const depth = currentDepth();
  const f = Math.min(1, depth / MAX_DEPTH);
  document.body.style.background =
    "linear-gradient(180deg, rgb(" + mixColor([10, 42, 68], [1, 6, 16], f) + ") 0%, rgb(" + mixColor([4, 18, 31], [1, 4, 10], f) + ") 70%)";
  if (el.submarine) el.submarine.style.top = (6 + f * 70) + "vh";
  if (el.lightRays) el.lightRays.style.opacity = String(1 - f * 0.95);
  if (el.seaFloor) el.seaFloor.style.opacity = String(Math.max(0, Math.min(1, (f - 0.55) / 0.45)));
  if (el.zoneLabels) {
    const labels = el.zoneLabels.children;
    for (let i = 0; i < ZONES.length; i++) {
      const inZone = depth <= ZONES[i].max && (i === 0 || depth > ZONES[i - 1].max);
      labels[i].classList.toggle("active", inZone);
    }
  }
}

function setupCssBubbles() {
  const wrap = document.getElementById("bubbles");
  for (let i = 0; i < 12; i++) {
    const s = document.createElement("span");
    const size = 6 + Math.random() * 22;
    s.style.width = s.style.height = size + "px";
    s.style.left = Math.random() * 100 + "%";
    s.style.animationDuration = 6 + Math.random() * 10 + "s";
    s.style.animationDelay = -Math.random() * 12 + "s";
    wrap.appendChild(s);
  }
}

const seaFx = { burst: function () {} };

function setupSea() {
  const canvas = document.getElementById("sea");
  const ctx = canvas.getContext("2d");
  let bubbles = [];
  let bursts = [];
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);
  function spawn() {
    return { x: Math.random() * canvas.width, y: canvas.height + 20, r: 2 + Math.random() * 5, v: 0.4 + Math.random() * 1.2 };
  }
  for (let i = 0; i < 20; i++) bubbles.push(spawn());
  seaFx.burst = function (n) {
    const sub = el.submarine;
    const rect = sub ? sub.getBoundingClientRect() : null;
    const cx = rect ? rect.left + rect.width / 2 : canvas.width - 80;
    const cy = rect ? rect.top + rect.height / 2 : canvas.height * 0.3;
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 3;
      bursts.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        r: 2 + Math.random() * 5,
        life: 1,
      });
    }
  };
  (function loop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const target = Math.min(150, 20 + state.score);
    while (bubbles.length < target) bubbles.push(spawn());
    if (bubbles.length > target) bubbles.length = target;
    const speed = 1 + state.score / 100;
    for (const b of bubbles) {
      b.y -= b.v * speed;
      if (b.y < -20) Object.assign(b, spawn());
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(53,195,243,0.25)";
      ctx.fill();
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx;
      b.y += b.vy;
      b.vy -= 0.05;
      b.life -= 0.02;
      if (b.life <= 0) { bursts.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * b.life, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(126,240,193," + (0.5 * b.life) + ")";
      ctx.fill();
    }
    requestAnimationFrame(loop);
  })();
}

function renderRanking(olEl, ranking) {
  olEl.innerHTML = "";
  if (ranking.length === 0) {
    const li = document.createElement("li");
    li.textContent = "Noch keine Team-Ergebnisse.";
    olEl.appendChild(li);
    return;
  }
  for (const entry of ranking.slice(0, 10)) {
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = entry.team;
    const pts = document.createElement("span");
    pts.className = "pts";
    pts.textContent = entry.score + " P · " + entry.depth.toLocaleString("de-DE") + " m";
    li.appendChild(name);
    li.appendChild(pts);
    olEl.appendChild(li);
  }
}

function startGame(mode, team) {
  state.prompts = (state.ueben ? PRACTICE_PROMPTS : DAILY_PROMPTS).slice();
  state.index = 0;
  state.score = 0;
  state.results = [];
  state.shownMilestones = new Set();
  state.mode = mode;
  state.team = team || "";
  state.race = mode === "race" ? [{ name: "Spieler 1", score: 0, time: 0 }, { name: "Spieler 2", score: 0, time: 0 }] : null;
  el.diveDate.textContent = state.ueben
    ? "· Übungs-Tauchgang"
    : mode === "race"
      ? "· Wettbewerb " + state.dateStr
      : "· Tauchgang " + state.dateStr + " · " + (state.diveMode === "schnupper" ? "Schnuppertauchen" : "Tieftauchen") + (mode === "team" && team ? " · Team „" + team + "“" : "");
  state.screen = "game";
  if (window.DD && DD.audio) {
    DD.audio.unlock();
    DD.audio.sfx.select();
    DD.audio.startAmbient();
  }
  render();
}

async function startUeben() {
  if (window.DD && DD.audio) {
    DD.audio.unlock();
    DD.audio.sfx.select();
    DD.audio.startAmbient();
  }
  el.loadStatus.textContent = "Wortschatz wird geladen …";
  el.loadStatus.classList.remove("hidden");
  const manifest = window.DD_MANIFEST || [];
  const rng = mulberry32((Math.random() * 0xffffffff) >>> 0);
  const pool = manifest.map((m) => m.slug);
  const picked = [];
  while (picked.length < PROMPTS_PER_DAY && pool.length > 0) {
    picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  window.PROMPTS = [];
  await Promise.all(picked.map(loadCategory));
  PRACTICE_PROMPTS = window.PROMPTS || [];
  parsePacks(PRACTICE_PROMPTS);
  PROMPTS = PRACTICE_PROMPTS;
  el.loadStatus.classList.add("hidden");
  state.ueben = true;
  startGame("solo", "");
}

function renderPrompt() {
  const p = state.prompts[state.index];
  el.hudRound.textContent = "Aufgabe " + (state.index + 1) + "/" + state.prompts.length;
  el.hudScore.textContent = state.score + " Punkte";
  el.hudPlayer.textContent = state.race ? "🎯 " + state.race[state.index % 2].name : "";
  el.promptText.textContent = p.text;
  el.feedback.textContent = "";
  el.feedback.className = "feedback";
  el.feedback.style.color = "";
  el.input.value = "";
  el.input.disabled = false;
  el.input.focus();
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
  cands.push(norm);
  for (const c of cands) {
    if (c.length < 4) continue;
    const bucket = p._idx[c[0]] || [];
    for (const key of bucket) {
      if (key.length >= 4 && (key === c || key.startsWith(c) || c.startsWith(key))) return key;
    }
  }
  return null;
}

function closestAnswer(p, norm) {
  if (!p._idx) {
    p._idx = {};
    for (const key of Object.keys(p.answers)) {
      const f = key[0];
      (p._idx[f] = p._idx[f] || []).push(key);
    }
  }
  const candidates = p._idx[norm[0]] || Object.keys(p.answers);
  let best = null;
  let bestDist = 3;
  for (const key of candidates) {
    const d = levenshtein(norm, key);
    if (d < bestDist) {
      bestDist = d;
      best = key;
    }
  }
  return best;
}

function gradeAnswer(raw) {
  const p = state.prompts[state.index];
  const norm = normalize(raw);
  if (!norm) return { points: 0, accepted: null, reason: "empty" };
  if (Object.prototype.hasOwnProperty.call(p.answers, norm)) {
    return { points: p.answers[norm], accepted: norm };
  }
  if (p.article) {
    const bare = p.answers;
    for (const key of Object.keys(bare)) {
      if (key.endsWith(" " + norm) || key === p.article + " " + norm) {
        return { points: 0, accepted: null, reason: "article" };
      }
    }
    const withArticle = p.article + " " + norm;
    for (const key of Object.keys(bare)) {
      if (key.endsWith(" " + norm)) {
        return { points: 0, accepted: null, reason: "article" };
      }
    }
    void withArticle;
  }
  if (!p.article) {
    const stem = stemMatch(p, norm);
    if (stem) return { points: p.answers[stem], accepted: norm, stem: stem };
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
  lockInput();
  if (g.points > 0) {
    state.score += g.points;
    if (state.race) state.race[state.index % 2].score += g.points;
    addToPersonalVault(showFor(p, g.accepted), g.points, p.text);
    updateDepth();
    el.hudScore.textContent = state.score + " Punkte";
    el.feedback.textContent = "+" + g.points + " Punkte · " + tierFor(g.points) + " · „" + showFor(p, g.accepted) + "“";
    el.feedback.className = "feedback good";
    el.feedback.style.color = tierColor(g.points);
    state.results.push({ prompt: p.text, answer: showFor(p, g.accepted), points: g.points });
    if (g.points >= 60) seaFx.burst(Math.round(g.points / 10));
    if (window.DD && DD.audio) {
      DD.audio.sfx.correct(g.points);
      DD.audio.speak(showFor(p, g.accepted));
    }
    setTimeout(next, 1400);
  } else if (g.reason === "article") {
    el.feedback.textContent = "Fast! Bitte mit Artikel: „" + p.article + " …“";
    el.feedback.className = "feedback bad";
    el.input.disabled = false;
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
    state.results.push({ prompt: p.text, answer: "—", points: 0 });
    if (window.DD && DD.audio) {
      DD.audio.sfx.wrong();
      DD.audio.speak(showFor(p, example));
    }
    setTimeout(next, 1800);
  }
}

function onTimeout() {
  const p = state.prompts[state.index];
  lockInput();
  const example = sampleAnswer();
  el.feedback.textContent = "Zeit abgelaufen! Ein gültiges Beispiel: „" + showFor(p, example) + "“";
  el.feedback.className = "feedback bad";
  state.results.push({ prompt: p.text, answer: "⏱", points: 0 });
  if (window.DD && DD.audio) {
    DD.audio.sfx.timeout();
    DD.audio.speak(showFor(p, example));
  }
  setTimeout(next, 1800);
}

function next() {
  state.index++;
  if (state.index >= state.prompts.length) {
    state.screen = "result";
    render();
  } else {
    render();
  }
}

function renderResults() {
  updateDepth();
  const depth = currentDepth();
  if (window.DD && DD.audio) {
    DD.audio.stopAmbient();
    DD.audio.sfx.fanfare(state.score, MAX_TOTAL);
  }
  el.resultTitle.textContent = "Tauchgang beendet";
  if (state.race) {
    const [a, b] = state.race;
    const winner = a.score !== b.score
      ? (a.score > b.score ? a : b)
      : (a.time <= b.time ? a : b);
    el.resultTitle.textContent = "🏆 " + winner.name + " gewinnt den Wettbewerb!";
    el.resultTotal.textContent = a.name + ": " + a.score + " P · " + a.time.toFixed(1) + " s   —   " + b.name + ": " + b.score + " P · " + b.time.toFixed(1) + " s";
  } else {
    el.resultTotal.textContent = state.score + " / " + MAX_TOTAL + " Punkte";
  }
  const t0 = performance.now();
  const dur = 1200;
  (function countUp(t) {
    const k = Math.min(1, (t - t0) / dur);
    const eased = 1 - Math.pow(1 - k, 3);
    el.resultDepth.textContent = "Tauchtiefe: " + Math.round(depth * eased).toLocaleString("de-DE") + " m";
    if (k < 1) requestAnimationFrame(countUp);
  })(t0);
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
    const ranking = saveTeamScore(state.team, state.score, depth, el.diveDate.textContent.replace("· Tauchgang ", ""));
    el.rankingResultWrap.classList.remove("hidden");
    renderRanking(el.rankingResult, ranking);
  } else {
    el.rankingResultWrap.classList.add("hidden");
  }
}

function clickSfx() {
  if (window.DD && DD.audio) DD.audio.sfx.click();
}

el.btnSolo.addEventListener("click", () => { clickSfx(); state.ueben = false; startGame("solo", ""); });
el.btnUeben.addEventListener("click", () => { clickSfx(); startUeben(); });
el.btnRace.addEventListener("click", () => { clickSfx(); state.ueben = false; startGame("race", ""); });
el.btnSchnupper.addEventListener("click", () => {
  clickSfx();
  state.diveMode = "schnupper";
  el.btnSchnupper.classList.add("selected");
  el.btnTief.classList.remove("selected");
});
el.btnTief.addEventListener("click", () => {
  clickSfx();
  state.diveMode = "tief";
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
el.btnVault.addEventListener("click", async () => {
  clickSfx();
  if (!window.DD_VAULT) {
    try { await loadCategory("vault"); } catch (e) {}
  }
  renderVault();
  el.vaultCard.classList.remove("hidden");
});
el.btnVaultClose.addEventListener("click", () => {
  clickSfx();
  el.vaultCard.classList.add("hidden");
});

function buildReport() {
  return {
    game: "DeutschDive",
    version: 2,
    date: state.dateStr,
    mode: state.mode,
    team: state.team || null,
    diveMode: state.diveMode,
    score: state.score,
    maxScore: MAX_TOTAL,
    depthM: currentDepth(),
    race: state.race ? state.race.map((p) => ({ name: p.name, score: p.score, totalTimeS: Math.round(p.time * 10) / 10 })) : null,
    results: state.results,
    ranking: loadRanking(),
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
    a.download = "deutschdive-bericht-" + state.dateStr + ".json";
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
  state.prompts = state.prompts.slice();
  state.index = 0;
  state.score = 0;
  state.results = [];
  state.shownMilestones = new Set();
  state.mode = "solo";
  state.team = "";
  state.race = null;
  state.screen = "game";
  el.diveDate.textContent = state.ueben ? "· Übungs-Tauchgang" : "· Tauchgang " + state.dateStr;
  if (window.DD && DD.audio) {
    DD.audio.unlock();
    DD.audio.sfx.select();
    DD.audio.startAmbient();
  }
  render();
});
el.form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (el.input.disabled) return;
  submitAnswer(el.input.value);
});

function renderMuteBtn() {
  if (!el.btnMute) return;
  el.btnMute.textContent = (window.DD && DD.audio && DD.audio.isMuted()) ? "🔇" : "🔊";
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
    opt.textContent = (v.german ? "🇩🇪 " : "") + v.name + " (" + v.lang + ")";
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
  });
}

(async function init() {
  state.dateStr = dateString();
  el.diveDate.textContent = "· Tauchgang " + state.dateStr;
  renderMuteBtn();
  renderVoiceSelect();
  const ranking = loadRanking();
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
  if (el.zoneLabels) {
    el.zoneLabels.innerHTML = "";
    for (const z of ZONES) {
      const d = document.createElement("span");
      d.className = "zone-label";
      d.textContent = z.name;
      el.zoneLabels.appendChild(d);
    }
  }
  setupCssBubbles();
  setupSea();
  updateDepth();
})();
