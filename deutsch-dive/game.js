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
      hund: 10, katze: 10, fisch: 10, pferd: 10, kuh: 10, schwein: 10, schaf: 10,
      huhn: 10, ente: 10, hase: 10, esel: 15, maus: 15, vogel: 15, fuchs: 15, wolf: 15,
      biene: 15, loewe: 15, igel: 30, adler: 30, eule: 30, echse: 30, kroete: 30,
      schlange: 30, delfin: 30, hai: 30, schmetterling: 30, storch: 30, dachs: 60,
      murmeltier: 60, seehund: 60, fledermaus: 60, kaenguru: 60, tiger: 60, elefant: 60,
      giraffe: 60, zebra: 60, nashorn: 60, pinguin: 60, papagei: 60, stachelschwein: 85,
      guerteltier: 85, wombat: 85, schnabeltier: 100, okapi: 100,
    },
  },
  {
    text: "Nenne ein deutsches Obst!",
    hint: "Name a German fruit.",
    answers: {
      apfel: 10, banane: 10, birne: 10, orange: 10, apfelsine: 10, pflaume: 10,
      pfirsich: 10, aprikose: 10, melone: 10, zitrone: 10, limette: 10, kirsche: 15,
      kiwi: 15, mango: 15, ananas: 15, granatapfel: 15, feige: 15, dadel: 15,
      erdbeere: 30, himbeere: 30, brombeere: 30, blaubeere: 30, papaya: 30,
      passionsfrucht: 30, cranberry: 30, stachelbeere: 60, litschi: 60, jackfrucht: 60,
      physalis: 60, mangostan: 60, durian: 85, cherimoya: 85, kumquat: 85,
      rambutan: 100, salak: 100, brotfrucht: 100,
    },
  },
  {
    text: "Nenne ein deutsches Wort, das mit „B“ beginnt!",
    hint: "Name a German word starting with B.",
    answers: {
      buch: 10, brot: 10, baum: 10, bett: 10, ball: 10, bier: 10, banane: 10, biene: 10,
      bein: 10, bart: 10, bauch: 10, backe: 10, hut: 10, becher: 10, teller: 10,
      messer: 10, loeffel: 10, topf: 10, ofen: 10, herd: 10, koffer: 10, kissen: 10,
      bus: 15, bahn: 15, blume: 15, brief: 15, berg: 15, birne: 15, brille: 15, bote: 15,
      boot: 15, bucht: 15, beere: 15, bruecke: 30, brunnen: 30, bild: 30, bleistift: 30,
      badewanne: 30, balkon: 30, burg: 30, brust: 30, braten: 30, bohne: 30, bombe: 30,
      brezel: 60, bumerang: 60, burste: 60, buchbinder: 85, blitzableiter: 100,
    },
  },
  {
    text: "Nenne ein deutsches Wort, das mit „S“ beginnt!",
    hint: "Name a German word starting with S.",
    answers: {
      strasse: 10, sonne: 10, schule: 10, stuhl: 10, schiff: 10, suppe: 10, salz: 10,
      schuh: 10, see: 10, stadt: 10, stern: 10, stein: 10, socke: 10, sarg: 10, spiel: 10,
      schild: 10, saat: 10, senf: 10, schaf: 10, sack: 10, salat: 10, schokolade: 15,
      spiegel: 15, schwester: 15, sofa: 15, schere: 15, tasche: 15, schwan: 15, seil: 15,
      seife: 15, sekt: 15, schatten: 15, schluessel: 30, schmetterling: 30, schnecke: 30,
      schinken: 30, schaukel: 30, sessel: 30, schublade: 30, sonnenbrille: 30,
      schultasche: 30, schlafzimmer: 30, spielzeug: 30, streichholz: 60, stechmuecke: 60,
      schneckenhaus: 60, schornstein: 60, schluesselbund: 60, schlafanzug: 60,
      spielzeugladen: 60, schwiegermutter: 60, saegezahn: 85, schneckentempo: 85,
      schornsteinfeger: 85, siebenmeilenstiefel: 100, schlingel: 100,
    },
  },
  {
    text: "Nenne ein langes deutsches Wort!",
    hint: "Name a long German word.",
    answers: {
      schmetterling: 15, kuehlschrank: 15, bundesliga: 15, zahnfleisch: 15, zahnbuerste: 15,
      regenschirm: 15, spuelmaschine: 15, waschmaschine: 15, staubsauger: 15, fernseher: 15,
      krankenhaus: 15, flughafen: 15, umweltschutz: 30, schadenfreude: 30, wortschatz: 30,
      krankenversicherung: 30, unabhaengigkeit: 30, fahrschule: 30, schreibmaschine: 30,
      geburtstag: 30, mittagessen: 30, fernbedienung: 30, videorekorder: 30,
      industriegebiet: 30, rindfleischetikettierung: 60, unabhaengigkeitserklaerung: 60,
      kraftfahrzeugschein: 60, umweltverschmutzung: 60, sozialversicherung: 60,
      windschutzscheibe: 85, krankenversicherungskarte: 85, rechtsschutzversicherung: 85,
      kraftfahrzeughaftpflichtversicherung: 100, donaudampfschifffahrtsgesellschaft: 100,
      rindfleischetikettierungsueberwachungsaufgabenuebertragungsgesetz: 100,
    },
  },
  {
    text: "Nenne ein deutsches Nomen mit dem Artikel „der“!",
    hint: "Name a German noun with article „der“ — type e.g. „der Tisch“.",
    article: "der",
    answers: {
      "der tisch": 10, "der stuhl": 10, "der hund": 10, "der baum": 10, "der apfel": 10,
      "der mann": 10, "der tag": 10, "der hut": 10, "der becher": 10, "der teller": 10,
      "der messer": 10, "der loeffel": 10, "der topf": 10, "der ofen": 10, "der herd": 10,
      "der koffer": 10, "der kissen": 10, "der wagen": 15, "der zug": 15, "der berg": 15,
      "der computer": 15, "der fernseher": 15, "der schrank": 15, "der spiegel": 15,
      "der garten": 15, "der balkon": 15, "der keller": 15, "der zaun": 15, "der brief": 30,
      "der schluessel": 30, "der kuehlschrank": 30, "der bleistift": 30, "der teppich": 30,
      "der dachboden": 60, "der vorhang": 60, "der kamin": 60, "der heizkoerper": 60,
      "der briefkasten": 60, "der fussboden": 60, "der schornstein": 85, "der dachziegel": 100,
    },
  },
  {
    text: "Nenne ein deutsches Nomen mit dem Artikel „die“!",
    hint: "Name a German noun with article „die“ — type e.g. „die Katze“.",
    article: "die",
    answers: {
      "die katze": 10, "die strasse": 10, "die schule": 10, "die sonne": 10, "die frau": 10,
      "die suppe": 10, "die tuer": 15, "die uhr": 15, "die blume": 15, "die schwester": 15,
      "die lampe": 15, "die tasche": 15, "die hose": 15, "die jacke": 15, "die decke": 15,
      "die pfanne": 15, "die bruecke": 30, "die kirche": 30, "die zahnbueste": 30,
      "die briefmarke": 30, "die fernbedienung": 30, "die treppe": 30, "die wand": 30,
      "die muenze": 30, "die flasche": 30, "die tasse": 30, "die gabel": 30, "die feder": 30,
      "die gluehbirne": 60, "die steckdose": 60, "die bibliothek": 60, "die mikrowelle": 60,
      "die spuelmaschine": 60, "die waschmaschine": 60, "die dachrinne": 85,
      "die satellitenschuessel": 100,
    },
  },
  {
    text: "Nenne ein deutsches Nomen mit dem Artikel „das“!",
    hint: "Name a German noun with article „das“ — type e.g. „das Haus“.",
    article: "das",
    answers: {
      "das haus": 10, "das auto": 10, "das buch": 10, "das bett": 10, "das brot": 10,
      "das kind": 10, "das wasser": 10, "das bier": 10, "das glas": 10, "das ei": 10,
      "das huhn": 10, "das pferd": 10, "das hemd": 10, "das heft": 10, "das kissen": 10,
      "das zimmer": 10, "das licht": 10, "das pult": 10, "das fenster": 15, "das fahrrad": 15,
      "das handy": 15, "das gemuese": 15, "das fernsehgeraet": 15, "das radio": 15,
      "das foto": 15, "das mikrofon": 15, "das tablett": 15, "das paket": 15,
      "das geschenk": 15, "das bild": 30, "das spielzeug": 30, "das dachfenster": 60,
      "das handtuch": 60, "das ladegeraet": 60, "das streichholz": 60, "das buegeleisen": 60,
      "das fernglas": 60, "das papiertaschentuch": 60, "das waschbecken": 60,
      "das badezimmer": 60, "das fernrohr": 85, "das spielzeugauto": 85, "das teleskop": 85,
    },
  },
  {
    text: "Nenne eine deutsche Person!",
    hint: "Name a famous German person.",
    answers: {
      goethe: 10, schiller: 10, beethoven: 10, mozart: 10, bach: 10, einstein: 10, luther: 10,
      roentgen: 10, planck: 10, kepler: 10, kant: 15, merkel: 15, "karl marx": 15,
      wagner: 15, brecht: 15, "thomas mann": 15, "anne frank": 15, "albert schweitzer": 15,
      heisenberg: 15, "max born": 15, "willy brandt": 30, "friedrich nietzsche": 30,
      "johann sebastian bach": 30, "johannes gutenberg": 30, "otto lilienthal": 30,
      "robert koch": 30, "friedrich engels": 30, "konrad lorenz": 30,
      "erich maria remarque": 30, "wilhelm roentgen": 30, "otto von bismarck": 60,
      "konrad adenauer": 60, "hannah arendt": 60, "sophie scholl": 60, "marlene dietrich": 60,
      "karl friedrich gauss": 60, "werner von siemens": 60, "rosa luxemburg": 85,
      "dietrich bonhoeffer": 85, "hildegard von bingen": 100, "gottfried wilhelm leibniz": 100,
    },
  },
  {
    text: "Nenne eine deutsche Stadt!",
    hint: "Name a German city.",
    answers: {
      berlin: 10, hamburg: 10, muenchen: 10, koeln: 10, bonn: 10, mainz: 10, essen: 10,
      dortmund: 10, bochum: 10, wuppertal: 10, frankfurt: 15, stuttgart: 15,
      duesseldorf: 15, leipzig: 15, dresden: 15, nuernberg: 15, hannover: 15, duisburg: 15,
      kiel: 15, magdeburg: 15, erfurt: 15, potsdam: 15, bremen: 30, heidelberg: 30,
      freiburg: 30, mannheim: 30, karlsruhe: 30, augsburg: 30, wiesbaden: 30, krefeld: 30,
      oldenburg: 30, osnabrueck: 30, solingen: 30, darmstadt: 30, regensburg: 30,
      rostock: 60, trier: 60, jena: 60, weimar: 60, koblenz: 60, aachen: 60, bayreuth: 85,
      rothenburg: 85, quedlinburg: 100,
    },
  },
  {
    text: "Nenne ein deutsches Gericht!",
    hint: "Name a German dish.",
    answers: {
      brot: 10, wurst: 10, kaese: 10, pizza: 10, suppe: 10, salat: 10, reis: 10, nudeln: 10,
      kartoffeln: 10, eier: 10, doener: 15, schnitzel: 15, bratwurst: 15, pommes: 15,
      burger: 15, kuchen: 15, torte: 15, eis: 15, lachs: 15, gyros: 15, spaetzle: 30,
      sauerkraut: 30, brezel: 30, kartoffelsalat: 30, apfelstrudel: 30, kaesespaetzle: 30,
      rouladen: 30, eintopf: 30, goulasch: 30, frikadellen: 30, leberwurst: 30,
      blutwurst: 30, raclette: 30, fondue: 30, zwiebelkuchen: 30,
      "schwarzwaelder kirschtorte": 60, maultaschen: 60, leberkaese: 60, sauerbraten: 60,
      schweinshaxe: 60, eisbein: 60, labskaus: 60, "koenigsberger klopse": 60,
      "pfaelzer saumagen": 85, "thueringer rostbratwurst": 85, handkaes: 100, dibbelabbes: 100,
    },
  },
  {
    text: "Nenne ein deutsches Verb im Infinitiv!",
    hint: "Name a German verb in infinitive form.",
    answers: {
      machen: 10, gehen: 10, kommen: 10, essen: 10, trinken: 10, schlafen: 10, lernen: 10,
      arbeiten: 10, sehen: 10, sprechen: 10, fahren: 15, kaufen: 15, lachen: 15, singen: 15,
      tanzen: 15, schwimmen: 15, schreiben: 15, lesen: 15, horen: 15, spielen: 15,
      wohnen: 15, kochen: 15, verstehen: 30, einladen: 30, fernsehen: 30, "sich freuen": 30,
      bringen: 30, denken: 30, kennen: 30, nennen: 30, rennen: 30, sitzen: 30, stehen: 30,
      finden: 30, geben: 30, nehmen: 30, verabschieden: 60, umziehen: 60, vorschlagen: 60,
      versprechen: 60, erklaeren: 60, "sich befinden": 60, widersprechen: 85,
      dazwischenfunken: 100,
    },
  },
  {
    text: "Nenne ein deutsches Adjektiv!",
    hint: "Name a German adjective.",
    answers: {
      gross: 10, klein: 10, schnell: 10, langsam: 10, schoen: 10, gut: 10, neu: 10, alt: 10,
      jung: 10, dick: 10, duenn: 10, stark: 10, schwach: 10, warm: 15, kalt: 15, hell: 15,
      dunkel: 15, laut: 15, leise: 15, hart: 15, weich: 15, sauer: 15, suess: 15,
      bitter: 15, salzig: 15, unheimlich: 30, gemuetlich: 30, lustig: 30, traurig: 30,
      froehlich: 30, muede: 30, krank: 30, gesund: 30, reich: 30, arm: 30, klug: 30,
      dumm: 30, unvergesslich: 60, eifersuechtig: 60, grosszuegig: 60, zuverlaessig: 60,
      geduldig: 60, unerschwinglich: 85, unfassbar: 100,
    },
  },
  {
    text: "Nenne ein deutsches Wort mit „sch“!",
    hint: "Name a German word containing „sch“.",
    answers: {
      schule: 10, schiff: 10, schuh: 10, schoen: 15, schokolade: 15, schreiben: 15,
      schrank: 15, schere: 15, schwan: 15, schatten: 15, schmerz: 30, schmetterling: 30,
      schnecke: 30, schluessel: 30, schinken: 30, schaukel: 30, sessel: 30, schublade: 30,
      sonnenbrille: 30, schultasche: 30, schlafzimmer: 30, spielzeug: 30, streichholz: 60,
      schornstein: 60, schneckenhaus: 60, schluesselbund: 60, schlafanzug: 60,
      spielzeugladen: 60, schwiegermutter: 60, schneckentempo: 85, schornsteinfeger: 85,
      saegezahn: 85, schlingel: 100, schluesselloch: 100,
    },
  },
  {
    text: "Nenne ein deutsches Wort mit Umlaut (ä, ö oder ü)!",
    hint: "Name a German word containing ä, ö or ü (ae/oe/ue also accepted).",
    answers: {
      moegen: 10, koennen: 10, muessen: 10, schoen: 10, wuenschen: 10, gruessen: 10,
      luegen: 10, fliegen: 10, biegen: 10, ziehen: 10, aergern: 15, oel: 15, ueben: 15,
      aepfel: 15, ueber: 15, tuer: 15, glueck: 15, buecher: 15, muetze: 15, kueche: 15,
      gruen: 15, suess: 15, muell: 15, uebel: 30, oede: 30, wuerfel: 30, fuehren: 30,
      bluehen: 30, stroemung: 30, muesli: 30, huegel: 30, schueler: 30, pruefen: 30,
      ruecken: 30, druecken: 30, aehre: 60, oedipus: 60, aetzend: 60, oesterreich: 60,
      preussen: 60, muenchen: 60, koeln: 60, duesseldorf: 60, uebermut: 85, aequinoctium: 100,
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
