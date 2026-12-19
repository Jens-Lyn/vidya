window.DD = window.DD || {};

(function () {
  const SAVE = window.DD.save || null;
  const MUTE_KEY = "deutschdive2:muted";
  const VOICE_KEY = "deutschdive2:voice";

  let ctx = null;
  let master = null;
  let ambientNodes = null;
  let ambientRequested = false;
  let muted = false;
  let speechVoice = null;

  if (SAVE) {
    muted = SAVE.get().settings.muted;
  } else {
    try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch (e) {}
  }

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function now() {
    return ctx ? ctx.currentTime : 0;
  }

  function env(gainNode, t, peak, attack, decay) {
    const g = gainNode.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(peak, t + attack);
    g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  function tone(freq, opts) {
    if (muted || !ensureCtx()) return;
    const o = opts || {};
    const t = o.at !== undefined ? o.at : now();
    const dur = o.dur || 0.2;
    const peak = o.peak || 0.15;
    const type = o.type || "sine";
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (o.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.slideTo), t + dur);
    }
    const g = ctx.createGain();
    env(g, t, peak, o.attack || 0.005, dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.1);
  }

  function noiseBurst(opts) {
    if (muted || !ensureCtx()) return;
    const o = opts || {};
    const t = o.at !== undefined ? o.at : now();
    const dur = o.dur || 0.3;
    const peak = o.peak || 0.1;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = o.filterType || "lowpass";
    filt.frequency.value = o.freq || 400;
    const g = ctx.createGain();
    env(g, t, peak, o.attack || 0.01, dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(t);
  }

  function startAmbient() {
    ambientRequested = true;
    if (muted || !ensureCtx() || ambientNodes) return;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.value = 320;
    filt.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain);
    lfoGain.connect(filt.frequency);
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start();
    lfo.start();
    ambientNodes = { src, lfo, g, filt };
  }

  function stopAmbient() {
    ambientRequested = false;
    if (!ambientNodes) return;
    try { ambientNodes.src.stop(); } catch (e) {}
    try { ambientNodes.lfo.stop(); } catch (e) {}
    ambientNodes.g.disconnect();
    ambientNodes.filt.disconnect();
    ambientNodes = null;
  }

  const sfx = {
    click() {
      tone(760, { dur: 0.06, peak: 0.08, type: "triangle" });
    },
    select() {
      tone(520, { dur: 0.07, peak: 0.09, type: "triangle" });
      tone(780, { dur: 0.09, peak: 0.09, type: "triangle", at: now() + 0.06 });
    },
    correct(points) {
      const base = 440;
      const steps = Math.min(5, 1 + Math.floor(points / 20));
      for (let i = 0; i < steps; i++) {
        tone(base * Math.pow(1.26, i), {
          dur: 0.12,
          peak: 0.08,
          type: i % 2 ? "triangle" : "square",
          at: now() + i * 0.055,
        });
      }
      if (points >= 100) sfx.gem();
      else if (points >= 85) {
        tone(base * Math.pow(1.26, steps), { dur: 0.24, peak: 0.08, type: "triangle", at: now() + steps * 0.055 });
      }
    },
    gem() {
      [523, 659, 784, 1047].forEach((frequency, index) => {
        tone(frequency, { dur: 0.14, peak: 0.08, type: "square", at: now() + index * 0.07 });
      });
      tone(1568, { dur: 0.32, peak: 0.06, type: "triangle", at: now() + 0.28 });
    },
    milestone() {
      tone(392, { dur: 0.12, peak: 0.08, type: "square" });
      tone(523, { dur: 0.12, peak: 0.08, type: "square", at: now() + 0.1 });
      tone(784, { dur: 0.28, peak: 0.07, type: "triangle", at: now() + 0.2 });
    },
    wrong() {
      tone(160, { dur: 0.18, peak: 0.09, type: "square", slideTo: 90 });
      noiseBurst({ dur: 0.1, peak: 0.04, freq: 300 });
    },
    articleHint() {
      tone(600, { dur: 0.07, peak: 0.07, type: "square" });
      tone(600, { dur: 0.07, peak: 0.07, type: "square", at: now() + 0.12 });
    },
    timeout() {
      tone(500, { dur: 0.35, peak: 0.08, type: "triangle", slideTo: 140 });
    },
    tick() {
      tone(1000, { dur: 0.035, peak: 0.035, type: "square" });
    },
    fanfare(score, maxTotal) {
      const ratio = maxTotal > 0 ? score / maxTotal : 0;
      const notes = ratio >= 0.64 ? [523, 659, 784, 1047]
        : ratio >= 0.36 ? [440, 554, 659]
        : ratio >= 0.14 ? [392, 494]
        : [330, 262];
      notes.forEach((f, i) => {
        tone(f, { dur: 0.3, peak: 0.13, type: "triangle", at: now() + i * 0.15 });
      });
    },
  };

  function isGermanVoice(v) {
    return !!v && typeof v.lang === "string" && v.lang.toLowerCase().startsWith("de");
  }

  function pickVoice() {
    if (!window.speechSynthesis) return null;
    const voices = speechSynthesis.getVoices();
    if (!voices.length) return null;
    try {
      const saved = SAVE ? SAVE.get().settings.voice : localStorage.getItem(VOICE_KEY);
      if (saved) {
        const v = voices.find((x) => x.voiceURI === saved || x.name === saved);
        if (v) return v;
      }
    } catch (e) {}
    return (
      voices.find((v) => v.lang === "de-DE" && /female|samantha|zira|anna|petra|marlene/i.test(v.name)) ||
      voices.find((v) => v.lang === "de-DE") ||
      voices.find((v) => v.lang === "de-AT") ||
      voices.find((v) => v.lang === "de-CH") ||
      voices.find((v) => isGermanVoice(v)) ||
      null
    );
  }

  function listVoices() {
    if (!window.speechSynthesis) return [];
    return speechSynthesis.getVoices().map((v) => ({
      uri: v.voiceURI || v.name,
      name: v.name,
      lang: v.lang,
      german: isGermanVoice(v),
    }));
  }

  function setVoice(uri) {
    if (SAVE) SAVE.update((data) => { data.settings.voice = uri || null; });
    else {
      try { localStorage.setItem(VOICE_KEY, uri); } catch (e) {}
    }
    speechVoice = null;
  }

  function currentVoiceURI() {
    const v = speechVoice || pickVoice();
    return v ? (v.voiceURI || v.name) : null;
  }

  // German -> English-phonetic respelling so a non-German fallback voice
  // approximates German pronunciation (umlauts, w->v, z->ts, ch->kh, ...).
  const PHONETIC_RULES = [
    [/sch/g, "sh"],
    [/(^|\s)sp/g, "$1shp"],
    [/(^|\s)st/g, "$1sht"],
    [/ei/g, "eye"],
    [/ie/g, "ee"],
    [/eu/g, "oy"],
    [/äu/g, "oy"],
    [/au/g, "ow"],
    [/qu/g, "kv"],
    [/ung/g, "oong"],
    [/ch/g, "kh"],
    [/ß/g, "ss"],
    [/ä/g, "eh"],
    [/ö/g, "er"],
    [/ü/g, "ew"],
    [/ck/g, "k"],
    [/v/g, "f"],
    [/w/g, "v"],
    [/z/g, "ts"],
    [/j/g, "y"],
    [/([aeiou])e($|\s|[.,!?;:])/g, "$1eh$2"],
  ];

  function phoneticDE(text) {
    let s = text.toLowerCase();
    for (const [re, rep] of PHONETIC_RULES) s = s.replace(re, rep);
    return s;
  }

  function speak(text) {
    if (muted || !window.speechSynthesis || !text) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (!speechVoice) speechVoice = pickVoice();
      const voice = speechVoice;
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang || "de-DE";
      } else {
        u.lang = "de-DE";
      }
      u.rate = 0.85;
      u.pitch = 1.0;
      if (!voice || !isGermanVoice(voice)) {
        u.text = phoneticDE(text);
        if (!voice) u.lang = "en-US";
      }
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  if (window.speechSynthesis) {
    speechSynthesis.onvoiceschanged = function () {
      speechVoice = pickVoice();
    };
  }

  function applyMuteState() {
    if (master) master.gain.setTargetAtTime(muted ? 0 : 1, now(), 0.05);
    if (muted && window.speechSynthesis) {
      try { speechSynthesis.cancel(); } catch (e) {}
    }
    if (!muted && ambientRequested && !ambientNodes) startAmbient();
  }

  function setMuted(m) {
    muted = Boolean(m);
    if (SAVE) SAVE.update((data) => { data.settings.muted = muted; });
    else {
      try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch (e) {}
    }
    applyMuteState();
  }

  function syncSettings() {
    if (!SAVE) return;
    const settings = SAVE.get().settings;
    muted = settings.muted;
    speechVoice = null;
    applyMuteState();
  }

  window.DD.audio = {
    sfx: sfx,
    speak: speak,
    phoneticDE: phoneticDE,
    listVoices: listVoices,
    setVoice: setVoice,
    currentVoiceURI: currentVoiceURI,
    isGermanVoice: isGermanVoice,
    startAmbient: startAmbient,
    stopAmbient: stopAmbient,
    setMuted: setMuted,
    syncSettings: syncSettings,
    isMuted: function () { return muted; },
    unlock: function () { ensureCtx(); },
  };
})();
