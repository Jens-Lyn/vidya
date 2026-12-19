function bareKey(value) {
  return String(value === undefined || value === null ? "" : value).replace(/^(der|die|das)\s+/i, "");
}

function displayBare(key, display) {
  if (typeof display !== "string" || !display.trim()) return bareKey(key);
  return bareKey(display.trim());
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

function preferredDisplay(key, displays) {
  const forms = displays.filter((display) => typeof display === "string" && display.trim());
  return forms.find(hasActualUmlaut) || forms[0] || bareKey(key);
}

module.exports = { bareKey, displayBare, letterLength, scoreByLength, createLengthScorer, hasActualUmlaut, preferredDisplay };
