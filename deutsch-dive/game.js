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

const PROMPTS = [
  {
    text: "Nenne ein deutsches Tier!",
    hint: "Name a German animal.",
    answers: {
      hund: 10, katze: 10, fisch: 10, vogel: 15, pferd: 10, kuh: 10, schwein: 10,
      maus: 15, igel: 30, fuchs: 15, wolf: 15, biene: 15, adler: 30, eule: 30,
      dachs: 60, murmeltier: 60, seehund: 60, fledermaus: 60, echse: 30,
      stachelschwein: 85, guerteltier: 85, schnabeltier: 100,
    },
  },
  {
    text: "Nenne ein deutsches Obst!",
    hint: "Name a German fruit.",
    answers: {
      apfel: 10, banane: 10, birne: 10, orange: 10, apfelsine: 10, kirsche: 15,
      erdbeere: 15, himbeere: 30, brombeere: 30, blaubeere: 30, kiwi: 15, mango: 15,
      papaya: 30, johannisbeere: 60, stachelbeere: 60, litschi: 60, durian: 85, rambutan: 100,
    },
  },
  {
    text: "Nenne ein deutsches Wort, das mit „B“ beginnt!",
    hint: "Name a German word starting with B.",
    answers: {
      buch: 10, brot: 10, baum: 10, bett: 10, ball: 10, bier: 10, bus: 15, bahn: 15,
      blume: 15, brief: 15, berg: 15, birne: 15, bruecke: 30, brunnen: 30, bild: 30,
      bleistift: 30, brezel: 60, bumerang: 60, burste: 60, blitzableiter: 100, buchbinder: 85,
    },
  },
  {
    text: "Nenne ein deutsches Wort, das mit „S“ beginnt!",
    hint: "Name a German word starting with S.",
    answers: {
      strasse: 10, sonne: 10, schule: 10, stuhl: 10, schiff: 10, suppe: 10, salz: 10,
      schuh: 10, schokolade: 15, spiegel: 15, schluessel: 30, schmetterling: 30,
      schnecke: 30, streichholz: 60, stechmuecke: 60, schneckenhaus: 60,
      saegezahn: 85, siebenmeilenstiefel: 100,
    },
  },
  {
    text: "Wie sagt man „butterfly“ auf Deutsch?",
    hint: "What is „butterfly“ in German?",
    answers: { schmetterling: 30 },
  },
  {
    text: "Wie sagt man „toothbrush“ auf Deutsch?",
    hint: "What is „toothbrush“ in German?",
    answers: { zahnbuerste: 30 },
  },
  {
    text: "Wie sagt man „junk mail“ auf Deutsch?",
    hint: "What is „junk mail“ in German?",
    answers: { werbepost: 60 },
  },
  {
    text: "Nenne ein deutsches Verb mit trennbarem Präfix!",
    hint: "Name a German separable verb (e.g. einkaufen).",
    answers: {
      einkaufen: 10, aufstehen: 10, anfangen: 10, mitkommen: 15, zurueckkommen: 15,
      aussehen: 15, zuhoeren: 15, fernsehen: 30, einladen: 15, aufwachen: 15,
      mitnehmen: 30, weitermachen: 60, vorbeikommen: 60, auseinandernehmen: 100,
    },
  },
  {
    text: "Nenne ein deutsches Nomen mit dem Artikel „der“!",
    hint: "Name a German noun with article „der“ — type e.g. „der Tisch“.",
    article: "der",
    answers: {
      "der tisch": 10, "der stuhl": 10, "der hund": 10, "der baum": 10, "der apfel": 10,
      "der mann": 10, "der tag": 10, "der wagen": 15, "der zug": 15, "der berg": 15,
      "der computer": 15, "der brief": 30, "der schluessel": 30, "der kuehlschrank": 30,
      "der bleistift": 30, "der dachboden": 60, "der vorhang": 60, "der kamin": 60,
      "der schornstein": 85, "der dachziegel": 100,
    },
  },
  {
    text: "Nenne ein deutsches Nomen mit dem Artikel „die“!",
    hint: "Name a German noun with article „die“ — type e.g. „die Katze“.",
    article: "die",
    answers: {
      "die katze": 10, "die strasse": 10, "die schule": 10, "die sonne": 10, "die frau": 10,
      "die tuer": 15, "die uhr": 15, "die blume": 15, "die suppe": 10, "die schwester": 15,
      "die bruecke": 30, "die kirche": 30, "die zahnbueste": 30, "die briefmarke": 30,
      "die fernbedienung": 30, "die gluehbirne": 60, "die steckdose": 60,
      "die dachrinne": 85, "die satellitenschuessel": 100,
    },
  },
  {
    text: "Nenne ein deutsches Nomen mit dem Artikel „das“!",
    hint: "Name a German noun with article „das“ — type e.g. „das Haus“.",
    article: "das",
    answers: {
      "das haus": 10, "das auto": 10, "das buch": 10, "das bett": 10, "das brot": 10,
      "das kind": 10, "das wasser": 10, "das bier": 10, "das fenster": 15, "das fahrrad": 15,
      "das handy": 15, "das gemuese": 15, "das bild": 30, "das spielzeug": 30,
      "das dachfenster": 60, "das handtuch": 60, "das ladegeraet": 60,
      "das streichholz": 60, "das buegeleisen": 60, "das fernglas": 60, "das papiertaschentuch": 60,
      "das fernrohr": 85, "das spielzeugauto": 85, "das teleskop": 85,
    },
  },
  {
    text: "Nenne ein deutsches Kompositum (zusammengesetztes Wort)!",
    hint: "Name a German compound word (e.g. Handschuh).",
    answers: {
      handschuh: 10, kuehlschrank: 10, zahnarzt: 10, schultasche: 10, bahnhof: 10,
      krankenhaus: 10, flughafen: 15, sonnenbrille: 15, fahrkarte: 30, regenschirm: 30,
      gluehbirne: 30, handtuch: 30, staubsauger: 60, krankenwagen: 60, feuerwehr: 85,
      donaudampfschifffahrtsgesellschaft: 100,
    },
  },
  {
    text: "Nenne eine deutsche Stadt!",
    hint: "Name a German city.",
    answers: {
      berlin: 10, hamburg: 10, muenchen: 10, koeln: 10, frankfurt: 15, stuttgart: 15,
      duesseldorf: 15, leipzig: 15, dresden: 15, nuernberg: 15, bremen: 30, hannover: 30,
      heidelberg: 30, freiburg: 30, kiel: 30, rostock: 60, luebeck: 60, trier: 60,
      rothenburg: 85, bayreuth: 85, quedlinburg: 100,
    },
  },
  {
    text: "Nenne ein deutsches Gericht!",
    hint: "Name a German dish.",
    answers: {
      brot: 10, wurst: 10, kaese: 10, pizza: 10, suppe: 10, salat: 10, doener: 15,
      schnitzel: 15, bratwurst: 15, spaetzle: 30, sauerkraut: 30, brezel: 30,
      kartoffelsalat: 30, apfelstrudel: 30, "schwarzwälder kirschtorte": 60, maultaschen: 60,
      leberkaese: 60, käsespaetzle: 30, handkaes: 100,
    },
  },
  {
    text: "Nenne ein deutsches Verb im Infinitiv!",
    hint: "Name a German verb in infinitive form.",
    answers: {
      machen: 10, gehen: 10, kommen: 10, essen: 10, trinken: 10, schlafen: 10,
      lernen: 10, arbeiten: 10, fahren: 15, sehen: 10, hoeren: 10, sprechen: 10,
      verstehen: 15, "sich freuen": 30, einladen: 15, fernsehen: 30,
      verabschieden: 60, widersprechen: 85, dazwischenfunken: 100,
    },
  },
  {
    text: "Nenne ein deutsches Adjektiv!",
    hint: "Name a German adjective.",
    answers: {
      gross: 10, klein: 10, schnell: 10, langsam: 10, schoen: 10, gut: 10, neu: 10,
      alt: 10, warm: 15, kalt: 15, hell: 15, dunkel: 15, unheimlich: 30, gemuetlich: 30,
      unvergesslich: 60, eifersuechtig: 60, unerschwinglich: 85, unfassbar: 100,
    },
  },
  {
    text: "Nenne ein deutsches Wort mit „sch“!",
    hint: "Name a German word containing „sch“.",
    answers: {
      schule: 10, schiff: 10, schuh: 10, schoen: 15, schokolade: 15, schreiben: 15,
      schrank: 15, schmerz: 30, schmetterling: 30, schnecke: 30, schluessel: 30,
      streichholz: 60, schornstein: 60, schneckenhaus: 60, schneckentempo: 85, schlingel: 100,
    },
  },
  {
    text: "Nenne ein deutsches Wort mit Umlaut (ä, ö oder ü)!",
    hint: "Name a German word containing ä, ö or ü (ae/oe/ue also accepted).",
    answers: {
      aergern: 15, oel: 15, ueben: 15, aepfel: 15, ueber: 15, moegen: 10, koennen: 10,
      muessen: 10, schoen: 10, tuer: 15, glueck: 15, wuerfel: 30, uebel: 30, oede: 30,
      aehre: 60, oedipus: 60, aetzend: 60, aequinoctium: 100,
    },
  },
];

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

function dailyPrompts() {
  const now = new Date();
  const dateStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
  const rng = mulberry32(hashString("deutschdive:" + dateStr));
  const pool = PROMPTS.slice();
  const picked = [];
  while (picked.length < PROMPTS_PER_DAY && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return { prompts: picked, dateStr };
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

function tierFor(points) {
  for (const t of TIERS) {
    if (points >= t.min) return t.label;
  }
  return "";
}

const state = {
  prompts: [],
  index: 0,
  score: 0,
  results: [],
  timerId: null,
  timeLeft: SECONDS_PER_PROMPT,
};

const el = {
  diveDate: document.getElementById("dive-date"),
  start: document.getElementById("screen-start"),
  game: document.getElementById("screen-game"),
  result: document.getElementById("screen-result"),
  btnStart: document.getElementById("btn-start"),
  btnAgain: document.getElementById("btn-again"),
  hudRound: document.getElementById("hud-round"),
  hudScore: document.getElementById("hud-score"),
  timerFill: document.getElementById("timer-fill"),
  promptText: document.getElementById("prompt-text"),
  promptHint: document.getElementById("prompt-hint"),
  form: document.getElementById("answer-form"),
  input: document.getElementById("answer-input"),
  feedback: document.getElementById("feedback"),
  resultTitle: document.getElementById("result-title"),
  resultDepth: document.getElementById("result-depth"),
  resultTotal: document.getElementById("result-total"),
  resultList: document.getElementById("result-list"),
};

function show(screen) {
  el.start.classList.add("hidden");
  el.game.classList.add("hidden");
  el.result.classList.add("hidden");
  screen.classList.remove("hidden");
}

function startGame() {
  const daily = dailyPrompts();
  state.prompts = daily.prompts;
  state.index = 0;
  state.score = 0;
  state.results = [];
  el.diveDate.textContent = "· Tauchgang " + daily.dateStr;
  show(el.game);
  renderPrompt();
}

function renderPrompt() {
  const p = state.prompts[state.index];
  el.hudRound.textContent = "Prompt " + (state.index + 1) + "/" + state.prompts.length;
  el.hudScore.textContent = state.score + " Punkte";
  el.promptText.textContent = p.text;
  el.promptHint.textContent = p.hint;
  el.feedback.textContent = "";
  el.feedback.className = "feedback";
  el.input.value = "";
  el.input.disabled = false;
  el.input.focus();
  startTimer();
}

function startTimer() {
  clearInterval(state.timerId);
  state.timeLeft = SECONDS_PER_PROMPT;
  updateTimerBar();
  state.timerId = setInterval(() => {
    state.timeLeft -= 0.1;
    if (state.timeLeft <= 0) {
      clearInterval(state.timerId);
      onTimeout();
    }
    updateTimerBar();
  }, 100);
}

function updateTimerBar() {
  const pct = Math.max(0, (state.timeLeft / SECONDS_PER_PROMPT) * 100);
  el.timerFill.style.width = pct + "%";
  el.timerFill.classList.toggle("low", pct < 25);
}

function lockInput() {
  el.input.disabled = true;
  clearInterval(state.timerId);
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
  return { points: 0, accepted: null, reason: "unknown" };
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
    el.hudScore.textContent = state.score + " Punkte";
    el.feedback.textContent = "+" + g.points + " Punkte · " + tierFor(g.points) + " · „" + g.accepted + "“";
    el.feedback.className = "feedback good";
    state.results.push({ prompt: p.text, answer: g.accepted, points: g.points });
    setTimeout(next, 1400);
  } else if (g.reason === "article") {
    el.feedback.textContent = "Fast! Bitte mit Artikel: „" + p.article + " …“";
    el.feedback.className = "feedback bad";
    el.input.disabled = false;
    el.input.classList.add("shake");
    setTimeout(() => el.input.classList.remove("shake"), 350);
    el.input.focus();
    state.timerId = setInterval(() => {
      state.timeLeft -= 0.1;
      if (state.timeLeft <= 0) {
        clearInterval(state.timerId);
        onTimeout();
      }
      updateTimerBar();
    }, 100);
  } else {
    el.feedback.textContent = "Nicht erkannt. Ein gültiges Beispiel: „" + sampleAnswer() + "“";
    el.feedback.className = "feedback bad";
    state.results.push({ prompt: p.text, answer: "—", points: 0 });
    setTimeout(next, 1800);
  }
}

function onTimeout() {
  const p = state.prompts[state.index];
  lockInput();
  el.feedback.textContent = "Zeit abgelaufen! Ein gültiges Beispiel: „" + sampleAnswer() + "“";
  el.feedback.className = "feedback bad";
  state.results.push({ prompt: p.text, answer: "⏱", points: 0 });
  setTimeout(next, 1800);
}

function next() {
  state.index++;
  if (state.index >= state.prompts.length) {
    showResults();
  } else {
    renderPrompt();
  }
}

function showResults() {
  show(el.result);
  const depth = Math.round((state.score / MAX_TOTAL) * 11000);
  el.resultTitle.textContent = "Tauchgang beendet · Dive complete";
  el.resultDepth.textContent = "Tauchtiefe: " + depth.toLocaleString("de-DE") + " m";
  el.resultTotal.textContent = state.score + " / " + MAX_TOTAL + " Punkte";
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
}

el.btnStart.addEventListener("click", startGame);
el.btnAgain.addEventListener("click", () => {
  state.prompts = PROMPTS.slice();
  state.index = 0;
  state.score = 0;
  state.results = [];
  show(el.game);
  renderPrompt();
});
el.form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (el.input.disabled) return;
  submitAnswer(el.input.value);
});

(function init() {
  const daily = dailyPrompts();
  el.diveDate.textContent = "· Tauchgang " + daily.dateStr;
})();
