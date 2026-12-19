function bareKey(value) {
  return String(value === undefined || value === null ? "" : value).replace(/^(der|die|das|den)\s+/i, "");
}

function displayBare(key, display) {
  if (typeof display !== "string" || !display.trim()) return bareKey(key);
  return bareKey(display.trim());
}

function reverseUmlaut(value) {
  return String(value).replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü");
}

function displayForm(key) {
  return reverseUmlaut(key).replace(/^(der|die|das|den) (.)/, (match, article, character) => article + " " + character.toUpperCase());
}

function showFor(prompt, key) {
  const attested = prompt.show && typeof prompt.show[key] === "string" && prompt.show[key].trim();
  let display = attested ? prompt.show[key] : displayForm(key);
  if (prompt.caps && !attested) display = display.replace(/(^|\s)([a-zäöüß])/g, (match, prefix, character) => prefix + character.toUpperCase());
  return display;
}

function letterLength(value) {
  return Array.from(String(value === undefined || value === null ? "" : value)).filter((character) => /\p{L}/u.test(character)).length;
}

function scoreByLength(value, bands) {
  const length = letterLength(value);
  for (const [max, points] of bands) if (length <= max) return points;
  return bands[bands.length - 1][1];
}

function createLengthScorer(bands) {
  return (key, display) => scoreByLength(displayBare(key, display), bands);
}

function hasActualUmlaut(display) {
  return typeof display === "string" && /[äöü]/i.test(display);
}

function spellingRank(value) {
  return (/[äöü]/i.test(value) ? 1 : 0) + (/ß/i.test(value) ? 1 : 0);
}

function preferredDisplay(key, displays) {
  const forms = displays.filter((display) => typeof display === "string" && display.trim());
  let best = forms[0] || bareKey(key);
  for (const form of forms.slice(1)) if (spellingRank(form) > spellingRank(best)) best = form;
  return best;
}

module.exports = { bareKey, displayBare, reverseUmlaut, displayForm, showFor, letterLength, scoreByLength, createLengthScorer, hasActualUmlaut, spellingRank, preferredDisplay };
