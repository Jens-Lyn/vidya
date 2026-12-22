const fs = require("fs");
const path = require("path");

let passed = 0;
let failed = 0;
function assert(condition, name) {
  if (condition) passed++;
  else {
    failed++;
    console.error("FAIL: " + name);
  }
}

function makeContext() {
  return {
    calls: { fillRect: [], clearRect: [], drawImage: [], polygons: [] },
    fillStyle: "",
    imageSmoothingEnabled: true,
    currentPath: [],
    beginPath() { this.currentPath = []; },
    moveTo(x, y) { this.currentPath.push([x, y]); },
    lineTo(x, y) { this.currentPath.push([x, y]); },
    closePath() {},
    fill() { this.calls.polygons.push({ points: this.currentPath.slice(), color: this.fillStyle }); },
    fillRect(x, y, w, h) {
      this.calls.fillRect.push({ x, y, w, h, color: this.fillStyle });
    },
    clearRect(x, y, w, h) {
      this.calls.clearRect.push({ x, y, w, h });
    },
    drawImage(image, x, y) {
      this.calls.drawImage.push({ image, x, y });
    },
  };
}

function makeCanvas(width, height) {
  const ctx = makeContext();
  return {
    width,
    height,
    ctx,
    getContext(type) {
      return type === "2d" ? ctx : null;
    },
  };
}

function hasRect(calls, x, y, w, h, color) {
  return calls.some((call) => call.x === x && call.y === y && call.w === w && call.h === h && (!color || call.color === color));
}

function rightEdge(calls) {
  return Math.max(...calls.map((call) => call.x + call.w));
}

function leftEdge(calls) {
  return Math.min(...calls.map((call) => call.x));
}

function countColor(calls, color) {
  return calls.filter((call) => call.color === color).length;
}

const listeners = {};
const callbacks = new Map();
let nextFrame = 1;
const windowStub = {
  innerWidth: 1280,
  innerHeight: 720,
  matchMedia: () => ({ matches: false }),
  requestAnimationFrame(callback) {
    const id = nextFrame++;
    callbacks.set(id, callback);
    return id;
  },
  cancelAnimationFrame(id) {
    callbacks.delete(id);
  },
  addEventListener(type, callback) {
    listeners[type] = callback;
  },
  removeEventListener(type, callback) {
    if (listeners[type] === callback) delete listeners[type];
  },
};
const documentStub = {
  createElement(tag) {
    assert(tag === "canvas", "only canvas elements are created");
    return makeCanvas(0, 0);
  },
};

const graphicsCode = fs.readFileSync(path.join(__dirname, "graphics.js"), "utf8");
new Function("window", "document", graphicsCode)(windowStub, documentStub);
const graphics = windowStub.DD.graphics;
assert(graphics && typeof graphics.init === "function", "graphics API exists");
assert(typeof graphics.setDepth === "function", "depth API exists");
assert(typeof graphics.setMode === "function", "setMode API exists");
assert(typeof graphics.getSpriteName === "function", "getSpriteName API exists");
assert(typeof graphics.cycleSprite === "function", "cycleSprite API exists");
assert(typeof graphics.burst === "function", "burst API exists");
assert(typeof graphics.stop === "function", "stop API exists");

const sea = makeCanvas(300, 150);
const submarine = makeCanvas(192, 72);
const minimap = makeCanvas(176, 104);
const initialized = graphics.init({ sea, submarine, minimap });
assert(initialized === true, "renderer initializes");
assert(sea.width === 320 && sea.height === 180, "ocean uses a low-resolution 16:9 canvas");
assert(submarine.width === 192 && submarine.height === 72, "Type IX sprite keeps its native pixel dimensions");
assert(submarine.ctx.calls.fillRect.length > 60, "Type IX sprite is drawn from original pixel rectangles");
assert(submarine.ctx.calls.fillRect.every((call) => [call.x, call.y, call.w, call.h].every(Number.isInteger)), "submarine drawing stays on the pixel grid");
assert(submarine.ctx.calls.fillRect.filter((call) => call.color === "#7fc7d4").length === 0, "Type IX removes the Type VIIC cyan portholes");
assert(submarine.ctx.calls.fillRect.filter((call) => call.y === 32 && call.w === 5 && call.h === 2 && call.color === "#050a0d").length === 10, "Type IX has ten dark deck slots");
assert(submarine.ctx.calls.fillRect.some((call) => call.color === "#6f4438"), "Type IX uses a rust-brown lower hull");
assert(submarine.ctx.calls.fillRect.filter((call) => call.x === 175 && call.w === 6 && call.h === 4 && call.color === "#050a0d").length === 2, "Type IX has two rimmed bow torpedo openings");
assert(submarine.ctx.calls.fillRect.some((call) => call.x === 88 && call.y === 8 && call.w === 16 && call.h === 8) && submarine.ctx.calls.fillRect.some((call) => call.x === 80 && call.y === 22 && call.w === 32 && call.h === 8), "Type IX tower has a stepped silhouette");
assert(submarine.ctx.calls.fillRect.some((call) => call.x === 8 && call.y === 36 && call.w === 16 && call.h === 2 && call.color === "#4c5b5f") && submarine.ctx.calls.fillRect.some((call) => call.x === 8 && call.y === 46 && call.w === 20 && call.h === 2 && call.color === "#1c292e"), "Type IX stern has twin shafts");
assert(submarine.ctx.calls.fillRect.some((call) => call.x === 36 && call.y === 26 && call.w === 156 && call.h === 1 && call.color === "#050a0d") && submarine.ctx.calls.fillRect.some((call) => call.x === 80 && call.y === 58 && call.w === 32 && call.h === 1 && call.color === "#050a0d"), "Type IX hull has a full bow and rounded keel contour");
assert(submarine.ctx.calls.fillRect.some((call) => call.x === 180 && call.y === 26 && call.w === 2 && call.h === 2 && call.color === "#a7afa9") && !submarine.ctx.calls.fillRect.some((call) => call.x > 148 && call.y < 26 && call.color === "#a7afa9"), "Type IX deck remains level all the way to the bow");
const diveOrder = ["Gato-class", "Kaichū", "V-class", "M-class", "Yellow Submarine", "Sperm Whale", "Type IX"];
submarine.ctx.calls.fillRect = [];
graphics.setMode("dive");
const diveSignatures = new Set([JSON.stringify(submarine.ctx.calls.fillRect)]);
const diveFrames = {};
for (const expected of diveOrder) {
  submarine.ctx.calls.fillRect = [];
  const actual = graphics.cycleSprite();
  assert(actual === expected, "Dive cycle reaches " + expected);
  assert(submarine.ctx.calls.fillRect.length > 40, expected + " draws a complete sprite");
  diveFrames[expected] = submarine.ctx.calls.fillRect.slice();
  diveSignatures.add(JSON.stringify(diveFrames[expected]));
}
assert(diveSignatures.size === 7, "all seven Dive sprites have distinct pixel output");
assert(graphics.getSpriteName() === "Type IX", "Dive cycle wraps to the original sprite");
assert(rightEdge(diveFrames["M-class"]) < rightEdge(diveFrames["V-class"]) && rightEdge(diveFrames["V-class"]) < rightEdge(diveFrames["Kaichū"]) && rightEdge(diveFrames["Kaichū"]) < rightEdge(diveFrames["Gato-class"]), "Dive skins follow the shared-scale hull-length order");
assert(Object.values(diveFrames).every((calls) => calls.every((call) => call.x >= 0 && call.y >= 0 && call.x + call.w <= 192 && call.y + call.h <= 72)), "Dive skins stay inside the native sprite canvas");
assert(countColor(diveFrames["Gato-class"], "#20262a") > 8 && countColor(diveFrames["Gato-class"], "#f4f1dd") > 20, "Gato has a dark lower hull and SS-214 marking pixels");
assert(countColor(diveFrames["Gato-class"], "#c4d0d2") >= 4, "Gato renders twin propeller assemblies");
assert(countColor(diveFrames["Kaichū"], "#8d3338") > 8 && countColor(diveFrames["Kaichū"], "#b34a4a") >= 1 && countColor(diveFrames["Kaichū"], "#f4f1dd") > 12, "Kaichū has a broad red lower hull, waterline, and 033 marking pixels");
assert(diveFrames["Kaichū"].filter((call) => call.w === 2 && call.color === "#7f8584" && call.y <= 9).length === 3, "Kaichū renders three prominent mast tubes");
assert(countColor(diveFrames["V-class"], "#111417") > 15 && countColor(diveFrames["V-class"], "#d4d7c8") > 3, "V-class keeps the black-hull/light-deck contrast");
assert(diveFrames["V-class"].filter((call) => call.w === 2 && call.color === "#a7b1a1" && call.y <= 4).length === 2, "V-class renders two prominent masts");
assert(countColor(diveFrames["M-class"], "#6f4438") > 8 && countColor(diveFrames["M-class"], "#c4515a") > 20, "M-class has a reddish-brown lower hull and M-172 marking pixels");
assert(diveFrames["M-class"].filter((call) => call.w === 2 && call.color === "#7f8582" && call.y <= 12).length === 2, "M-class renders one periscope and one mast");
assert(countColor(diveFrames["Yellow Submarine"], "#f4d35e") > 20 && countColor(diveFrames["Yellow Submarine"], "#fff4d6") > 10 && countColor(diveFrames["Yellow Submarine"], "#c94c4c") > 20 && countColor(diveFrames["Yellow Submarine"], "#5f8fa3") > 0 && countColor(diveFrames["Yellow Submarine"], "#ef8fa3") > 0, "Yellow Submarine uses its yellow hull, white tower, red stripe, and pink-blue emblem");
assert([[78,6,8,10],[92,6,8,10],[106,6,8,10]].every(([x,y,w,h]) => hasRect(diveFrames["Yellow Submarine"], x, y, w, h, "#fff4d6")) && diveFrames["Yellow Submarine"].filter((call) => call.color === "#c94c4c" && call.w === 6 && call.h === 2 && call.y === 4).length === 3, "Yellow Submarine renders exactly three red-white stacks");
assert(diveFrames["Yellow Submarine"].filter((call) => call.color === "#4a2c28" && call.w === 5 && call.h === 1).length === 6, "Yellow Submarine renders one row of six dark portholes");
assert(!diveFrames["Yellow Submarine"].some((call) => call.color === "#c94c4c" && call.y === 12) && countColor(diveFrames["Yellow Submarine"], "#e88b3a") === 0, "Yellow Submarine removes railings, periscopes, and extra hull fittings");
assert(leftEdge(diveFrames["Sperm Whale"]) === 10 && rightEdge(diveFrames["Sperm Whale"]) >= 188, "Sperm Whale keeps its blunt left head and broad right flukes");
assert(hasRect(diveFrames["Sperm Whale"], 20, 22, 12, 4, "#a79a86") && hasRect(diveFrames["Sperm Whale"], 22, 23, 8, 2, "#2d2927") && hasRect(diveFrames["Sperm Whale"], 24, 29, 8, 2, "#2d2927") && hasRect(diveFrames["Sperm Whale"], 40, 34, 2, 2, "#171414"), "Sperm Whale renders its pale-outlined S-shaped blowhole and small eye");
assert(countColor(diveFrames["Sperm Whale"], "#5b5148") > 20 && countColor(diveFrames["Sperm Whale"], "#a79a86") > 3 && countColor(diveFrames["Sperm Whale"], "#e6ddc4") === 0, "Sperm Whale uses dark gray-brown skin, pale jaw-belly patches, and no teeth");
assert(diveFrames["Sperm Whale"].filter((call) => call.color === "#3d3734" && call.h === 1 && call.w >= 8).length >= 8 && hasRect(diveFrames["Sperm Whale"], 44, 38, 22, 1, "#3d3734"), "Sperm Whale renders darker wrinkle rows across its flanks and tail stock");
assert(countColor(diveFrames["Sperm Whale"], "#6f6258") > 3, "Sperm Whale renders its small paddle-shaped flipper");
assert(sea.ctx.calls.drawImage.length >= 1, "ocean background is rendered");
assert(minimap.ctx.calls.fillRect.length > 50, "minimap and depth grid are rendered");
assert(callbacks.size === 1, "animation starts with one pending frame");
assert(typeof listeners.resize === "function", "resize handler is registered");

const fillCount = sea.ctx.calls.fillRect.length;
graphics.setDepth(5500, 11000);
graphics.setDepth(11000, 11000);
graphics.burst(12, { getBoundingClientRect: () => ({ left: 100, top: 100, width: 192, height: 72 }) });
assert(sea.ctx.calls.fillRect.length > fillCount, "depth changes and answer bursts render new pixels");
sea.ctx.calls.fillRect = [];
graphics.burst(4, null, { color: "#ffd700", shape: "diamond", gravity: 0 });
graphics.setDepth(5000, 11000);
const diamondPixels = sea.ctx.calls.fillRect.filter((call) => call.color === "#ffd700");
assert(diamondPixels.length >= 20, "tier-colored diamond bursts render pixel clusters");
assert(diamondPixels.every((call) => [call.x, call.y, call.w, call.h].every(Number.isInteger)), "diamond bursts stay on the integer pixel grid");
sea.ctx.calls.fillRect = [];
graphics.burst(2, null, { color: "#ff8b82", shape: "glitch", gravity: 0 });
graphics.setDepth(5000, 11000);
const glitchPixels = sea.ctx.calls.fillRect.filter((call) => call.color === "#ff8b82");
assert(glitchPixels.some((call) => call.w === 4 && call.h === 1), "error feedback uses stepped glitch pixels");
assert(glitchPixels.every((call) => [call.x, call.y, call.w, call.h].every(Number.isInteger)), "glitch bursts stay on the integer pixel grid");

const pending = Array.from(callbacks.entries())[0];
callbacks.delete(pending[0]);
pending[1](1000);
assert(callbacks.size === 1, "animation schedules its next frame");
windowStub.innerWidth = 600;
windowStub.innerHeight = 800;
listeners.resize();
assert(sea.width === 135 && sea.height === 180, "resize preserves the low-resolution aspect ratio");
graphics.stop();
assert(callbacks.size === 0, "stop cancels the pending animation frame");
assert(!listeners.resize, "stop removes the resize handler");

windowStub.matchMedia = () => ({ matches: true });
const reducedSea = makeCanvas(320, 180);
const reducedSubmarine = makeCanvas(192, 72);
const reducedMinimap = makeCanvas(176, 104);
graphics.init({ sea: reducedSea, submarine: reducedSubmarine, minimap: reducedMinimap });
assert(callbacks.size === 0, "reduced motion disables the animation loop");
graphics.setDepth(1000, 11000);
graphics.burst(4);
assert(reducedSea.ctx.calls.drawImage.length >= 2, "reduced motion still renders depth and feedback frames");
graphics.burst(4, null, { color: "#ff00aa", shape: "cross" });
assert(reducedSea.ctx.calls.fillRect.some((call) => call.color === "#ff00aa"), "reduced motion renders one static feedback frame");
reducedSea.ctx.calls.fillRect = [];
graphics.setDepth(1000, 11000);
assert(!reducedSea.ctx.calls.fillRect.some((call) => call.color === "#ff00aa"), "static reduced-motion particles do not persist into later frames");
graphics.stop();

graphics.setMode("cruise");
const cruiseSea = makeCanvas(320, 180);
const cruiseShip = makeCanvas(192, 72);
const cruiseMinimap = makeCanvas(176, 104);
graphics.init({ sea: cruiseSea, submarine: cruiseShip, minimap: cruiseMinimap });
graphics.setMode("cruise");
assert(cruiseShip.ctx.calls.fillRect.length > 40, "cruise ship sprite is drawn from pixel rectangles");
assert(cruiseShip.ctx.calls.fillRect.some((call) => call.color === "#3b3f42"), "KM Bismarck uses a dark Kriegsmarine hull grey");
assert(cruiseShip.ctx.calls.fillRect.some((call) => call.color === "#6b3528"), "KM Bismarck uses reddish-brown anti-fouling");
assert(cruiseShip.ctx.calls.fillRect.some((call) => call.y <= 50 && call.h >= 1), "cruise ship sits at the waterline");
const cruiseOrder = ["USS Iowa", "HMS Dreadnought", "CSS Virginia", "USS Monitor", "Rubber Duck", "Flimsy Raft", "KM Bismarck"];
cruiseShip.ctx.calls.fillRect = [];
graphics.setMode("cruise");
const cruiseSignatures = new Set([JSON.stringify(cruiseShip.ctx.calls.fillRect)]);
const cruiseFrames = {};
for (const expected of cruiseOrder) {
  cruiseShip.ctx.calls.fillRect = [];
  const actual = graphics.cycleSprite();
  assert(actual === expected, "Cruise cycle reaches " + expected);
  assert(cruiseShip.ctx.calls.fillRect.length > 40, expected + " draws a complete sprite");
  cruiseFrames[expected] = cruiseShip.ctx.calls.fillRect.slice();
  cruiseSignatures.add(JSON.stringify(cruiseFrames[expected]));
}
assert(cruiseSignatures.size === 7, "all seven Cruise sprites have distinct pixel output");
assert(graphics.getSpriteName() === "KM Bismarck", "Cruise cycle wraps to the original sprite");
assert(rightEdge(cruiseFrames["USS Monitor"]) < rightEdge(cruiseFrames["CSS Virginia"]) && rightEdge(cruiseFrames["CSS Virginia"]) < rightEdge(cruiseFrames["HMS Dreadnought"]) && rightEdge(cruiseFrames["HMS Dreadnought"]) < rightEdge(cruiseFrames["USS Iowa"]), "Cruise skins follow the shared-scale hull-length order");
assert(Object.values(cruiseFrames).every((calls) => calls.every((call) => call.x >= 0 && call.y >= 0 && call.x + call.w <= 192 && call.y + call.h <= 72)), "Cruise skins stay inside the native sprite canvas");
assert([[24,33,18,6],[42,26,18,6],[132,26,18,6],[150,33,18,6]].every(([x,y,w,h]) => hasRect(cruiseFrames["KM Bismarck"], x, y, w, h, "#101214")), "Bismarck renders two mirrored twin-turret pairs");
assert([[76,39,9,4],[90,39,9,4],[104,39,9,4]].every(([x,y,w,h]) => hasRect(cruiseFrames["KM Bismarck"], x, y, w, h, "#101214")), "Bismarck renders three visible secondary twin mounts");
assert(hasRect(cruiseFrames["KM Bismarck"], 96, 20, 14, 1, "#343a3d") && hasRect(cruiseFrames["KM Bismarck"], 92, 37, 14, 1, "#101214"), "Bismarck renders one slightly raked funnel");
assert(hasRect(cruiseFrames["KM Bismarck"], 120, 2, 8, 8, "#101214") && hasRect(cruiseFrames["KM Bismarck"], 62, 22, 12, 8, "#101214") && hasRect(cruiseFrames["KM Bismarck"], 138, 6, 10, 4, "#343a3d") && hasRect(cruiseFrames["KM Bismarck"], 142, 6, 1, 1, "#626b6e") && hasRect(cruiseFrames["KM Bismarck"], 70, 14, 1, 1, "#626b6e"), "Bismarck renders a peak forward tower, smaller aft tower, and two visible masts");
assert(hasRect(cruiseFrames["KM Bismarck"], 10, 34, 1, 1, "#8d9494") && hasRect(cruiseFrames["KM Bismarck"], 18, 34, 1, 4, "#626b6e") && countColor(cruiseFrames["KM Bismarck"], "#6b3528") > 8 && hasRect(cruiseFrames["KM Bismarck"], 184, 42, 4, 8, "#101214"), "Bismarck renders deck railings, reddish-brown anti-fouling, and its clipper bow");
assert(hasRect(cruiseFrames["USS Iowa"], 44, 30, 20, 6, "#0a0f14") && hasRect(cruiseFrames["USS Iowa"], 122, 33, 20, 5, "#0a0f14") && hasRect(cruiseFrames["USS Iowa"], 140, 25, 20, 6, "#0a0f14"), "Iowa renders one aft and two forward triple-turret mounts");
assert(hasRect(cruiseFrames["USS Iowa"], 72, 25, 12, 8, "#0a0f14") && hasRect(cruiseFrames["USS Iowa"], 100, 25, 12, 8, "#0a0f14"), "Iowa keeps two wide, short funnels");
assert(countColor(cruiseFrames["USS Iowa"], "#a33b3f") > 8 && countColor(cruiseFrames["USS Iowa"], "#10151a") >= 2 && countColor(cruiseFrames["USS Iowa"], "#d4e0e4") > 5, "Iowa renders its red underwater hull, dark boot-top, and 61 marking");
assert(cruiseFrames["USS Iowa"].some((call) => call.color === "#a33b3f" && call.x + call.w > 186), "Iowa renders a bulbous bow below the waterline");
assert(hasRect(cruiseFrames["USS Iowa"], 84, 2, 10, 4, "#2d3d4d") && hasRect(cruiseFrames["USS Iowa"], 12, 29, 18, 3, "#2d3d4d") && hasRect(cruiseFrames["USS Iowa"], 46, 36, 10, 3, "#0a0f14"), "Iowa renders radar, stern aircraft, and lifeboats");
assert([[34,33,16,5],[50,26,16,6],[70,34,14,5],[104,34,14,5],[136,30,18,6]].every(([x,y,w,h]) => hasRect(cruiseFrames["HMS Dreadnought"], x, y, w, h, "#11100e")), "Dreadnought renders one forward, two aft, and two wing turret mounts");
assert(hasRect(cruiseFrames["HMS Dreadnought"], 82, 24, 10, 12, "#11100e") && hasRect(cruiseFrames["HMS Dreadnought"], 122, 24, 10, 12, "#11100e") && hasRect(cruiseFrames["HMS Dreadnought"], 82, 24, 10, 1, "#a5aaa0") && hasRect(cruiseFrames["HMS Dreadnought"], 122, 24, 10, 1, "#a5aaa0"), "Dreadnought renders two equal funnels with light rims and dark caps");
assert(hasRect(cruiseFrames["HMS Dreadnought"], 110, 0, 1, 1, "#6f7776") && hasRect(cruiseFrames["HMS Dreadnought"], 96, 8, 1, 1, "#6f7776") && hasRect(cruiseFrames["HMS Dreadnought"], 66, 14, 1, 1, "#6f7776"), "Dreadnought renders fore and aft pole masts with yards");
assert(countColor(cruiseFrames["HMS Dreadnought"], "#151619") > 4 && countColor(cruiseFrames["HMS Dreadnought"], "#7d2c32") > 8 && hasRect(cruiseFrames["HMS Dreadnought"], 172, 42, 4, 8, "#11100e"), "Dreadnought renders its black hull, red underwater hull, and clipper-bow overhang");
assert(hasRect(cruiseFrames["CSS Virginia"], 66, 28, 56, 1, "#101214") && hasRect(cruiseFrames["CSS Virginia"], 50, 42, 88, 1, "#101214") && hasRect(cruiseFrames["CSS Virginia"], 148, 47, 6, 2, "#626a6d"), "Virginia renders a continuous sloped casemate and ram");
assert(hasRect(cruiseFrames["CSS Virginia"], 88, 14, 12, 16, "#101214") && hasRect(cruiseFrames["CSS Virginia"], 59, 12, 5, 3, "#d4d7d8") && hasRect(cruiseFrames["CSS Virginia"], 135, 12, 5, 3, "#8a5a40"), "Virginia renders one stack and two flagpoles");
assert(leftEdge(cruiseFrames["USS Monitor"]) === 38 && rightEdge(cruiseFrames["USS Monitor"]) === 152, "Monitor deck extends in both directions");
assert(hasRect(cruiseFrames["USS Monitor"], 80, 28, 30, 4, "#100d0c") && hasRect(cruiseFrames["USS Monitor"], 82, 28, 26, 1, "#767068") && hasRect(cruiseFrames["USS Monitor"], 78, 32, 30, 12, "#100d0c") && hasRect(cruiseFrames["USS Monitor"], 88, 36, 3, 5, "#100d0c") && hasRect(cruiseFrames["USS Monitor"], 98, 36, 3, 5, "#100d0c"), "Monitor renders one completely flat turret roof and two ports");
assert(!hasRect(cruiseFrames["USS Monitor"], 86, 26, 14, 4, "#100d0c") && !hasRect(cruiseFrames["USS Monitor"], 82, 29, 22, 5, "#100d0c") && !hasRect(cruiseFrames["USS Monitor"], 94, 34, 2, 2, "#100d0c") && !hasRect(cruiseFrames["USS Monitor"], 94, 39, 2, 2, "#100d0c"), "Monitor removes stepped roof layers and protruding barrels");
assert(hasRect(cruiseFrames["USS Monitor"], 54, 34, 7, 12, "#100d0c") && hasRect(cruiseFrames["USS Monitor"], 130, 38, 10, 8, "#100d0c") && hasRect(cruiseFrames["USS Monitor"], 46, 45, 5, 4, "#2d2525") && hasRect(cruiseFrames["USS Monitor"], 136, 45, 5, 4, "#2d2525"), "Monitor renders its small stack, pilothouse, and two vent boxes");
assert(hasRect(cruiseFrames["USS Monitor"], 43, 24, 5, 3, "#d8c7a8") && hasRect(cruiseFrames["USS Monitor"], 93, 14, 8, 2, "#b34a4a") && hasRect(cruiseFrames["USS Monitor"], 147, 24, 5, 3, "#5f8b83") && countColor(cruiseFrames["USS Monitor"], "#8a4a3c") >= 4, "Monitor renders three signal flags and its lighter underwater hull");
assert(countColor(cruiseFrames["Rubber Duck"], "#f6c945") > 20 && hasRect(cruiseFrames["Rubber Duck"], 86, 21, 2, 2, "#171410") && hasRect(cruiseFrames["Rubber Duck"], 104, 21, 2, 2, "#171410") && !hasRect(cruiseFrames["Rubber Duck"], 66, 23, 3, 3, "#171410"), "Rubber Duck renders its yellow body and two high black eyes");
assert(hasRect(cruiseFrames["Rubber Duck"], 80, 30, 32, 7, "#b8541f") && hasRect(cruiseFrames["Rubber Duck"], 82, 31, 28, 5, "#e87f2d") && hasRect(cruiseFrames["Rubber Duck"], 82, 33, 28, 1, "#b8541f"), "Rubber Duck renders a broad flat centered beak with a mouth line");
assert(hasRect(cruiseFrames["Rubber Duck"], 41, 43, 23, 1, "#8a5a16") && hasRect(cruiseFrames["Rubber Duck"], 129, 43, 23, 1, "#8a5a16") && cruiseFrames["Rubber Duck"].some((call) => call.color === "#f6c945" && call.x > 145), "Rubber Duck renders two raised wing bumps and a small rear tail flick");
assert(cruiseFrames["Rubber Duck"].some((call) => call.y === 50 && call.color === "#d8f0ef"), "Rubber Duck uses the shared cruise waterline");
assert(hasRect(cruiseFrames["Flimsy Raft"], 32, 44, 128, 13, "#2b2523") && hasRect(cruiseFrames["Flimsy Raft"], 95, 8, 3, 38, "#76513a"), "Flimsy Raft renders a square low bamboo hull and one slender mast");
assert(countColor(cruiseFrames["Flimsy Raft"], "#e5e1d3") > 20 && hasRect(cruiseFrames["Flimsy Raft"], 143, 16, 4, 18, "#e5e1d3") && countColor(cruiseFrames["Flimsy Raft"], "#b5b7ae") > 4 && countColor(cruiseFrames["Flimsy Raft"], "#8d9394") > 5, "Flimsy Raft renders a rectangular off-white sail with circular patches");
assert(hasRect(cruiseFrames["Flimsy Raft"], 40, 40, 26, 4, "#2b2523") && hasRect(cruiseFrames["Flimsy Raft"], 67, 38, 12, 9, "#2b2523") && hasRect(cruiseFrames["Flimsy Raft"], 82, 41, 12, 6, "#2b2523") && countColor(cruiseFrames["Flimsy Raft"], "#5f433a") > 12, "Flimsy Raft renders its rear platform, cargo, and dark lashings");
assert(countColor(cruiseFrames["Flimsy Raft"], "#d8a077") === 0 && countColor(cruiseFrames["Flimsy Raft"], "#a9d4df") === 0, "Flimsy Raft removes the previous passengers and triangular blue sail");
assert(cruiseFrames["Flimsy Raft"].some((call) => call.y === 50 && call.color === "#d8f0ef") && cruiseFrames["Flimsy Raft"].some((call) => call.y >= 58 && call.color === "#d8f0ef"), "Flimsy Raft uses the shared waterline and subtle wave pixels");
assert(cruiseMinimap.ctx.calls.fillRect.length > 30, "cruise minimap renders horizontal route");
graphics.setDepth(6000, 12000);
assert(cruiseSea.ctx.calls.drawImage.length >= 1, "cruise ocean background is rendered");
graphics.setMode("dive");
assert(typeof graphics.setMode === "function", "mode can switch back to dive");
graphics.cycleSprite();
graphics.setMode("cruise");
assert(graphics.getSpriteName() === "KM Bismarck", "Cruise keeps an independent sprite position");
graphics.cycleSprite();
graphics.setMode("dive");
assert(graphics.getSpriteName() === "Gato-class", "Dive remembers its sprite after a mode switch");
graphics.stop();

const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
const game = fs.readFileSync(path.join(__dirname, "game.js"), "utf8");
const ids = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]));
const references = Array.from(game.matchAll(/document\.getElementById\("([^"]+)"\)/g), (match) => match[1]);
const missing = references.filter((id) => !ids.has(id));
assert(missing.length === 0, "all game DOM references exist in index.html" + (missing.length ? ": " + missing.join(", ") : ""));
assert(html.indexOf('src="graphics.js"') < html.indexOf('src="game.js"'), "graphics load before the game controller");
assert(html.includes('id="depth-gauge"') && html.includes('id="minimap"'), "console depth gauge and minimap exist");
assert(html.includes('id="ocean-view"') && html.includes('id="submarine-sprite"'), "dedicated submarine viewport exists");
assert(html.includes('id="submarine-sprite" width="192" height="72"'), "sprite canvas uses high-resolution native dimensions");
assert(/id="submarine-sprite"[^>]*role="button"[^>]*tabindex="0"/.test(html), "sprite canvas is a keyboard-focusable button");
assert(html.includes('id="sprite-name"') && html.includes('id="sprite-hint"'), "active sprite name and click hint exist");
assert(game.includes('el.submarineSprite.addEventListener("click", cycleSprite)'), "clicking the sprite invokes the cycle handler");
assert(game.includes('el.submarineSprite.addEventListener("keydown"') && game.includes('event.key !== "Enter" && event.key !== " "'), "Enter and Space invoke the cycle handler");
assert(game.includes("DD.graphics.cycleSprite()"), "the game handler advances the graphics sprite set");
assert(html.includes('id="btn-mode-switch"'), "mode switcher button exists");
assert(html.includes('data-game-mode="dive"'), "body carries initial game mode");
assert(html.includes('id="score-pop"'), "pixel score-pop viewport element exists");
assert(html.includes('id="btn-save-export"') && html.includes('id="btn-save-import"') && html.includes('id="save-import-file"'), "save export and import controls exist");
assert(html.indexOf('src="game-core.js"') < html.indexOf('src="game.js"'), "shared game core loads before the controller");
assert(html.indexOf('src="save.js"') < html.indexOf('src="audio.js"'), "save store loads before audio settings");
assert(game.includes("DD.audio.sfx.milestone()"), "milestones invoke the chiptune sonar cue");
assert(game.includes('el.btnMute.setAttribute("aria-pressed"'), "mute button exposes its pressed state");
const css = fs.readFileSync(path.join(__dirname, "style.css"), "utf8");
assert(game.includes("calc(52% - var(--waterline-offset)"), "cruiser placement aligns the sprite waterline with the ocean horizon");
assert(css.includes("--waterline-offset: 50px") && css.includes("--waterline-offset: 25px"), "waterline offset scales for desktop and small canvases");
assert(css.includes("@keyframes scorePop") && css.includes("steps(5, end)"), "score feedback uses stepped pixel animation");
assert(!css.includes("rotate(-0.5deg)") && !css.includes("rotate(0.5deg)"), "ship bob no longer uses subpixel rotation");
const readme = fs.readFileSync(path.join(__dirname, "README.md"), "utf8");
assert(html.includes("TYPE IX"), "console uses Type IX branding");
assert([html, game, graphicsCode, readme].every((source) => !source.includes("U-96")), "old U-96 branding is removed");

const campaignArt = require("./campaign-art");
const campaignContent = JSON.parse(fs.readFileSync(path.join(__dirname, "src", "campaign", "content.json"), "utf8"));
const campaignSites = campaignContent.segments.flatMap((segment) => segment.sites);
const campaignSignatures = new Set();
for (const site of campaignSites) {
  assert(campaignArt.ILLUSTRATIONS.includes(site.illustration), site.id + " has a registered silhouette");
  const canvas = makeCanvas(0, 0);
  assert(campaignArt.drawSite(canvas, site) === true, site.id + " silhouette renders");
  assert(canvas.width === 320 && canvas.height === 144, site.id + " uses the shared low-resolution frame");
  assert(canvas.ctx.imageSmoothingEnabled === false, site.id + " disables smoothed scaling");
  assert(canvas.ctx.calls.fillRect.length > 80 && canvas.ctx.calls.polygons.length > 0, site.id + " has a complete pixel scene");
  assert(canvas.ctx.calls.fillRect.every((call) => [call.x, call.y, call.w, call.h].every(Number.isInteger)), site.id + " stays on the integer pixel grid");
  assert(canvas.ctx.calls.fillRect.every((call) => call.x >= 0 && call.y >= 0 && call.x + call.w <= 320 && call.y + call.h <= 144), site.id + " stays inside its frame");
  const signature = JSON.stringify(canvas.ctx.calls);
  campaignSignatures.add(signature);
  canvas.ctx.calls.fillRect = [];
  canvas.ctx.calls.polygons = [];
  campaignArt.drawSite(canvas, site);
  assert(JSON.stringify(canvas.ctx.calls) === signature, site.id + " renders deterministically");
}
assert(campaignSignatures.size === campaignSites.length, "every campaign site has distinct pixel output");
assert(html.indexOf('src="campaign-art.js"') < html.indexOf('src="game.js"'), "campaign artwork loads before the game controller");
assert(game.includes("campaignIllustration(site") && game.includes("campaign-site-art-large"), "briefing places campaign artwork in the scenario flow");

console.log(passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
