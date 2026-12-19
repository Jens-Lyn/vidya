// Headless smoke test for audio.js with stubbed browser globals.
// Run: node test-audio.js
const fs = require("fs");
const path = require("path");

let passed = 0, failed = 0;
function assert(cond, name) {
  if (cond) { passed++; }
  else { failed++; console.error("FAIL: " + name); }
}

// --- stubs ---
const store = {};
global.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
};

function makeParam() {
  return {
    value: 0,
    cancelScheduledValues() {},
    setValueAtTime() {},
    setTargetAtTime() {},
    exponentialRampToValueAtTime() {},
  };
}
function makeNode() {
  return {
    connect() {}, disconnect() {}, start() {}, stop() {},
    gain: makeParam(), frequency: makeParam(), Q: makeParam(),
    type: "", buffer: null, loop: false,
  };
}
let oscillatorCount = 0;
global.AudioContext = function () {
  this.state = "running";
  this.currentTime = 0;
  this.sampleRate = 44100;
  this.destination = makeNode();
  this.createGain = () => makeNode();
  this.createOscillator = () => { oscillatorCount++; return makeNode(); };
  this.createBiquadFilter = () => makeNode();
  this.createBufferSource = () => makeNode();
  this.createBuffer = (ch, len, sr) => ({ getChannelData: () => new Float32Array(len) });
  this.resume = () => {};
};
global.window = global;
const spoken = [];
global.speechSynthesis = {
  speak: (u) => spoken.push(u.text),
  cancel: () => {},
  getVoices: () => [{ name: "Anna", lang: "de-DE" }],
  onvoiceschanged: null,
};
global.SpeechSynthesisUtterance = function (text) { this.text = text; this.lang = ""; this.rate = 1; this.pitch = 1; this.voice = null; };

const saveCode = fs.readFileSync(path.join(__dirname, "save.js"), "utf8");
new Function("window", "module", saveCode)(global, undefined);

// --- load audio.js ---
const code = fs.readFileSync(path.join(__dirname, "audio.js"), "utf8");
new Function("window", "localStorage", "speechSynthesis", "SpeechSynthesisUtterance", "AudioContext", code)(
  global, global.localStorage, global.speechSynthesis, global.SpeechSynthesisUtterance, global.AudioContext
);

assert(typeof DD.audio === "object", "DD.audio exists");
assert(typeof DD.audio.sfx.correct === "function", "sfx.correct exists");
assert(typeof DD.audio.sfx.gem === "function", "sfx.gem exists");
assert(typeof DD.audio.sfx.milestone === "function", "sfx.milestone exists");
assert(DD.audio.isMuted() === false, "starts unmuted");

DD.audio.unlock();
DD.audio.startAmbient();
DD.audio.sfx.click();
DD.audio.sfx.select();
DD.audio.sfx.correct(100);
DD.audio.sfx.correct(10);
DD.audio.sfx.gem();
DD.audio.sfx.milestone();
DD.audio.sfx.wrong();
DD.audio.sfx.articleHint();
DD.audio.sfx.timeout();
DD.audio.sfx.tick();
DD.audio.sfx.fanfare(700, 700);
DD.audio.speak("der Hund");
assert(spoken.length === 1 && spoken[0] === "der Hund", "speak pronounces text");

DD.audio.setMuted(true);
assert(DD.audio.isMuted() === true, "muted after setMuted(true)");
assert(DD.save.get().settings.muted === true, "mute persisted to the versioned save");
DD.audio.speak("der Hund");
assert(spoken.length === 1, "no speech while muted");
const mutedOscillators = oscillatorCount;
DD.audio.sfx.correct(60);
DD.audio.sfx.gem();
assert(oscillatorCount === mutedOscillators, "muted effects create no oscillators");
DD.audio.setMuted(false);
assert(DD.audio.isMuted() === false, "unmuted after setMuted(false)");
DD.audio.stopAmbient();

// --- voice selection + phonetic fallback ---
assert(DD.audio.phoneticDE("schön") === "shern", "phonetic: schön -> shern, got " + DD.audio.phoneticDE("schön"));
assert(DD.audio.phoneticDE("Straße") === "shtrasse", "phonetic: Straße -> shtrasse, got " + DD.audio.phoneticDE("Straße"));
assert(DD.audio.phoneticDE("Danke") === "danke", "phonetic: Danke -> danke, got " + DD.audio.phoneticDE("Danke"));
assert(DD.audio.phoneticDE("Zug") === "tsug", "phonetic: Zug -> tsug, got " + DD.audio.phoneticDE("Zug"));
assert(DD.audio.phoneticDE("winken") === "vinken", "phonetic: winken -> vinken, got " + DD.audio.phoneticDE("winken"));
const voices = DD.audio.listVoices();
assert(voices.length === 1 && voices[0].german === true && voices[0].lang === "de-DE", "listVoices marks de-DE voice german");
assert(DD.audio.isGermanVoice({ lang: "de-AT" }) === true, "isGermanVoice de-AT");
assert(DD.audio.isGermanVoice({ lang: "en-US" }) === false, "isGermanVoice en-US false");
assert(DD.audio.currentVoiceURI() !== null, "currentVoiceURI returns a voice");
DD.audio.setVoice("Anna");
assert(DD.save.get().settings.voice === "Anna", "voice persisted to the versioned save");
spoken.length = 0;
DD.audio.speak("der Hund");
assert(spoken.length === 1, "speak with german voice uses raw text");

// no german voice available -> phonetic fallback with en-US
global.speechSynthesis.getVoices = () => [{ name: "Daniel", lang: "en-GB", voiceURI: "Daniel" }];
spoken.length = 0;
DD.audio.speak("der Hund");
assert(spoken.length === 1, "speak without german voice still speaks");
DD.save.update((data) => { data.settings.muted = true; });
DD.audio.syncSettings();
assert(DD.audio.isMuted() === true, "audio synchronizes imported mute settings");
DD.audio.setMuted(false);

console.log(passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
