// Test: exception CSVs produce the expected entries in the generated data files.
// Run: node test-exceptions.js
const fs = require("fs");
const path = require("path");

function normalize(s) {
  return s.toLowerCase().trim().replace(/\s+/g, " ").replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue");
}

function readCsv(file) {
  return fs.readFileSync(path.join(__dirname, "src", file), "utf8").split(/\r?\n/).map((l) => l.replace(/^﻿/, "").trim()).filter(Boolean);
}

function reverseUmlaut(s) {
  return s.replace(/ae/g, "ä").replace(/oe/g, "ö").replace(/ue/g, "ü");
}

function displayForm(k) {
  return reverseUmlaut(k).replace(/^(der|die|das|den) (.)/, (m, a, c) => a + " " + c.toUpperCase());
}

function loadAnswers(slug) {
  const code = fs.readFileSync(path.join(__dirname, "data", slug + ".js"), "utf8");
  const sandbox = { window: {} };
  new Function("window", code)(sandbox.window);
  const p = sandbox.window.PROMPTS[0];
  if (p.pack && !p.answers) {
    p.answers = {};
    for (const pair of p.pack.split("|")) {
      const i = pair.lastIndexOf(":");
      if (i > 0) p.answers[pair.slice(0, i)] = parseInt(pair.slice(i + 1), 10);
    }
    delete p.pack;
  }
  return p;
}

function showFor(p, key) {
  return (p.show && p.show[key]) || displayForm(key);
}

let failures = 0;
function check(cond, msg) {
  if (cond) console.log("ok  - " + msg);
  else { failures++; console.error("FAIL - " + msg); }
}

// 1) plural-exceptions.csv: every plural must exist in the die bank as "die <plural>"
const die = loadAnswers("die");
const umlaut = loadAnswers("umlaut");
for (const line of readCsv("plural-exceptions.csv")) {
  const parts = line.split(",");
  const plural = parts.slice(1).join(",").trim();
  const key = normalize("die " + plural);
  check(Object.prototype.hasOwnProperty.call(die.answers, key), "plural exception in die bank: die " + plural);
  if (/[äöüß]/i.test(plural)) {
    check(Object.prototype.hasOwnProperty.call(umlaut.answers, normalize(plural)), "umlaut plural in umlaut bank: " + plural);
  }
}

// 2) derivation-exceptions.csv: format + presence in generated banks
const steigerung = loadAnswers("steigerung");
const seen = new Set();
for (const line of readCsv("derivation-exceptions.csv")) {
  const parts = line.split(",");
  if (parts[0] === "adj") continue;
  check(parts.length === 3, "derivation row has 3 columns: " + line);
  const [adj, derived, type] = parts.map((p) => p.trim());
  const id = adj + "|" + type;
  check(!seen.has(id), "no duplicate derivation exception: " + id);
  seen.add(id);
  if (type === "heit") {
    check(Object.prototype.hasOwnProperty.call(die.answers, normalize("die " + derived)), "heit exception in die bank: die " + derived);
  } else if (type === "comparative") {
    check(Object.prototype.hasOwnProperty.call(steigerung.answers, normalize(derived)), "comparative in steigerung bank: " + derived);
  } else if (type === "superlative") {
    check(Object.prototype.hasOwnProperty.call(steigerung.answers, normalize(derived)), "superlative in steigerung bank: " + derived);
  } else {
    check(false, "unknown exception type: " + type);
  }
}

// 3) spot-check known umlaut derivations end to end
check(showFor(die, normalize("die Größe")) === "die Größe", "show form keeps umlaut: die Größe");
check(showFor(steigerung, normalize("größer")) === "größer", "show form keeps umlaut: größer");
const dativplural = loadAnswers("dativplural");
for (const key of ["die lehrr", "die mantl", "die maeandr"]) {
  check(!Object.prototype.hasOwnProperty.call(die.answers, key), "unverified e-deletion plural is removed: " + key);
}
check(!Object.prototype.hasOwnProperty.call(umlaut.answers, "maeandr"), "unverified e-deletion umlaut plural is removed: maeandr");
for (const key of ["den lehrrn", "den mantln", "den maeandrn"]) {
  check(!Object.prototype.hasOwnProperty.call(dativplural.answers, key), "unverified e-deletion dative plural is removed: " + key);
}
check(Object.prototype.hasOwnProperty.call(dativplural.answers, normalize("den Kindern")), "dativ plural uses den: den Kindern");
check(!Object.prototype.hasOwnProperty.call(dativplural.answers, normalize("die Kindern")), "legacy die dativ plural is removed");
check(showFor(dativplural, normalize("den Kindern")) === "den Kindern", "dativ plural display keeps den and capitalization");
check(Object.keys(dativplural.answers).every((key) => key.startsWith("den ") && key.endsWith("n")), "every dativ plural uses den and ends in -n");

console.log(failures === 0 ? "\nALL TESTS PASSED" : "\n" + failures + " FAILURES");
process.exit(failures === 0 ? 0 : 1);
