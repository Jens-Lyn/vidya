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
    calls: { fillRect: [], clearRect: [], drawImage: [] },
    fillStyle: "",
    imageSmoothingEnabled: true,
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
assert(sea.ctx.calls.drawImage.length >= 1, "ocean background is rendered");
assert(minimap.ctx.calls.fillRect.length > 50, "minimap and depth grid are rendered");
assert(callbacks.size === 1, "animation starts with one pending frame");
assert(typeof listeners.resize === "function", "resize handler is registered");

const fillCount = sea.ctx.calls.fillRect.length;
graphics.setDepth(5500, 11000);
graphics.setDepth(11000, 11000);
graphics.burst(12, { getBoundingClientRect: () => ({ left: 100, top: 100, width: 192, height: 72 }) });
assert(sea.ctx.calls.fillRect.length > fillCount, "depth changes and answer bursts render new pixels");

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
graphics.stop();

graphics.setMode("cruise");
const cruiseSea = makeCanvas(320, 180);
const cruiseShip = makeCanvas(192, 72);
const cruiseMinimap = makeCanvas(176, 104);
graphics.init({ sea: cruiseSea, submarine: cruiseShip, minimap: cruiseMinimap });
graphics.setMode("cruise");
assert(cruiseShip.ctx.calls.fillRect.length > 40, "cruise ship sprite is drawn from pixel rectangles");
assert(cruiseShip.ctx.calls.fillRect.some((call) => call.color === "#3d4d5d"), "cruise ship uses naval hull grey");
assert(cruiseShip.ctx.calls.fillRect.some((call) => call.color === "#8d3d3d"), "cruise ship has red turret accents");
assert(cruiseShip.ctx.calls.fillRect.some((call) => call.y <= 50 && call.h >= 1), "cruise ship sits at the waterline");
assert(cruiseMinimap.ctx.calls.fillRect.length > 30, "cruise minimap renders horizontal route");
graphics.setDepth(6000, 12000);
assert(cruiseSea.ctx.calls.drawImage.length >= 1, "cruise ocean background is rendered");
graphics.setMode("dive");
assert(typeof graphics.setMode === "function", "mode can switch back to dive");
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
assert(html.includes('id="btn-mode-switch"'), "mode switcher button exists");
assert(html.includes('data-game-mode="dive"'), "body carries initial game mode");
const readme = fs.readFileSync(path.join(__dirname, "README.md"), "utf8");
assert(html.includes("TYPE IX"), "console uses Type IX branding");
assert([html, game, graphicsCode, readme].every((source) => !source.includes("U-96")), "old U-96 branding is removed");

console.log(passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
