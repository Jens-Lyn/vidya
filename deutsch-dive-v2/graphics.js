window.DD = window.DD || {};

window.DD.graphics = (function () {
  const ZONE_LIMITS = [200, 1000, 4000, 6000, 11000];
  const CRUISE_ZONE_LIMITS = [800, 2000, 4000, 6500, 9500, 12000];
  const PALETTES = [
    { top: "#164b5d", bottom: "#082337", dither: "#1d5363", ray: "rgba(151,213,216,0.12)", floor: "#07171d", creature: ["#07141b", "#2f6f78", "#83b6b3", "#e7b85a"] },
    { top: "#102f49", bottom: "#071a30", dither: "#173c52", ray: "rgba(102,174,190,0.07)", floor: "#08151d", creature: ["#050d18", "#285369", "#5d96a3", "#e7b85a"] },
    { top: "#091a30", bottom: "#030b18", dither: "#0b1d30", ray: "rgba(70,130,160,0.025)", floor: "#050d13", creature: ["#02060d", "#173a50", "#4f8b96", "#e7b85a"] },
    { top: "#0b1226", bottom: "#030611", dither: "#0d1426", ray: "rgba(70,100,140,0.015)", floor: "#0b1018", creature: ["#03050c", "#292d4b", "#686d8d", "#c77dff"] },
    { top: "#050911", bottom: "#010307", dither: "#081019", ray: "rgba(60,90,110,0)", floor: "#0b141a", creature: ["#020407", "#1d3138", "#4f7d78", "#7ef0c1"] },
  ];
  const CRUISE_PALETTES = [
    { skyTop: "#8fb8cc", skyBottom: "#c4d8e0", seaTop: "#3d6b7d", seaBottom: "#1d3d4d", dither: "#4d7b8d", sun: "rgba(255,240,200,0.15)", creature: ["#1d2d35", "#3d5d6d", "#6d8d9d", "#e7b85a"] },
    { skyTop: "#7db8d4", skyBottom: "#b8dce8", seaTop: "#2d6b8d", seaBottom: "#1d4d6d", dither: "#3d7b9d", sun: "rgba(255,240,200,0.2)", creature: ["#1d2d3d", "#3d5d7d", "#6d8dad", "#e7b85a"] },
    { skyTop: "#4d8db8", skyBottom: "#8dc4dc", seaTop: "#1d4d7d", seaBottom: "#0d2d4d", dither: "#2d5d8d", sun: "rgba(255,230,180,0.25)", creature: ["#0d1d2d", "#2d4d6d", "#5d7d9d", "#e7b85a"] },
    { skyTop: "#5db8d4", skyBottom: "#a8e0e8", seaTop: "#1d8d9d", seaBottom: "#0d5d6d", dither: "#2d9dad", sun: "rgba(255,240,200,0.3)", creature: ["#0d2d3d", "#2d5d6d", "#5d8d9d", "#ffd700"] },
    { skyTop: "#e8a85d", skyBottom: "#f4d4a8", seaTop: "#1d4d6d", seaBottom: "#0d2d4d", dither: "#2d5d7d", sun: "rgba(255,200,120,0.35)", creature: ["#1d1d2d", "#3d3d5d", "#6d6d8d", "#ff8b82"] },
    { skyTop: "#2d3d6d", skyBottom: "#8d5d8d", seaTop: "#0d1d3d", seaBottom: "#050d1d", dither: "#1d2d4d", sun: "rgba(200,150,255,0.2)", creature: ["#0d0d1d", "#2d2d4d", "#5d5d7d", "#c77dff"] },
  ];
  const CRUISE_SPRITES = [
    [
      "..dddd..",
      ".dmmmmd.",
      "dmmllmmd",
      "dmmmmmmd",
      ".dddddd.",
      "..d..d..",
    ],
    [
      "...dd...",
      "..dmmd..",
      ".dmmmmd.",
      "dmmllmmd",
      "dmmmmmmd",
      ".dddddd.",
      "..d..d..",
    ],
    [
      "....a...",
      "...ddd..",
      "..dmmmd.",
      ".dmmmmmd",
      "dmmllmmd",
      "dmmmmmmd",
      ".dddddd.",
    ],
    [
      "..dddd..",
      ".dmmmmd.",
      "dmmllmmd",
      "dmmmmmmd",
      ".dddddd.",
      "..d..d..",
      ".d....d.",
    ],
    [
      "...aa...",
      "..dmmd..",
      ".dmmmmd.",
      "dmmllmmd",
      "dmmmmmmd",
      ".dddddd.",
    ],
    [
      "..d..d..",
      ".dmmmmd.",
      "dmmllmmd",
      "dmmmmmmd",
      ".dddddd.",
      "..d..d..",
    ],
  ];
  const CREATURE_SPRITES = [
    [
      "...dd.......",
      "..dmmd......",
      "ddmmmmdddd..",
      "dmmmlmmmmmmd",
      "ddmmmmdddd..",
      "..dmmd......",
      "...dd.......",
    ],
    [
      "...dddd...",
      "..dmmmmd..",
      ".dmlmmlmd.",
      "dmlmmmmlmd",
      ".dddddddd.",
      "...d..d...",
      "..d....d..",
      ".d......d.",
    ],
    [
      "......a.......",
      "......d.......",
      "...ddddd......",
      "..dmmmmmdd....",
      "ddmmlmmmmmmd..",
      "..dmmmmmmdd...",
      "...ddddd......",
    ],
    [
      "...dddd...",
      "..dmmmmd..",
      ".dmllmmd..",
      "dmmmmmmmd.",
      ".dddddddd.",
      "...d..d...",
      "..d....d..",
    ],
    [
      "..d...d...",
      ".dmmdmmd..",
      "dmmmmmmmd.",
      ".d.d.d.d..",
      "d..d..d...",
    ],
  ];
  const FONT = {
    "I": ["111", "010", "010", "010", "111"],
    "X": ["101", "101", "010", "101", "101"],
    "D": ["110", "101", "101", "101", "110"],
    "C": ["111", "100", "100", "100", "111"],
  };

  let sea = null;
  let seaCtx = null;
  let submarine = null;
  let submarineCtx = null;
  let minimap = null;
  let minimapCtx = null;
  let background = null;
  let backgroundCtx = null;
  let width = 320;
  let height = 180;
  let depth = 0;
  let maxDepth = 11000;
  let mode = "dive";
  let particles = [];
  let creatures = [];
  let bursts = [];
  let creatureZone = -1;
  let frame = 0;
  let seed = 0x96096;
  let rafId = null;
  let running = false;
  let lastTime = 0;
  let reducedMotion = false;
  let resizeHandler = null;

  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function noise(x, y) {
    let n = Math.imul(x + 11, 374761393) + Math.imul(y + 17, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function zoneIndex() {
    const limits = mode === "cruise" ? CRUISE_ZONE_LIMITS : ZONE_LIMITS;
    for (let i = 0; i < limits.length; i++) {
      if (depth <= limits[i]) return i;
    }
    return limits.length - 1;
  }

  function setMode(m) {
    if (m !== "dive" && m !== "cruise") return;
    mode = m;
    creatureZone = -1;
    if (!backgroundCtx) return;
    rebuildBackground();
    createCreatures(true);
    drawScene();
  }

  function progress() {
    return maxDepth > 0 ? Math.max(0, Math.min(1, depth / maxDepth)) : 0;
  }

  function channels(hex) {
    const value = parseInt(hex.slice(1), 16);
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  }

  function mixColor(a, b, amount) {
    const aa = channels(a);
    const bb = channels(b);
    const values = aa.map((value, i) => Math.round(value + (bb[i] - value) * amount));
    return "rgb(" + values.join(",") + ")";
  }

  function resize() {
    const viewWidth = window.innerWidth || 320;
    const viewHeight = window.innerHeight || 180;
    const aspect = viewWidth / Math.max(1, viewHeight);
    width = Math.max(120, Math.min(480, Math.round(180 * aspect)));
    height = 180;
    sea.width = width;
    sea.height = height;
    seaCtx.imageSmoothingEnabled = false;
    background = document.createElement("canvas");
    background.width = width;
    background.height = height;
    backgroundCtx = background.getContext("2d");
    backgroundCtx.imageSmoothingEnabled = false;
    particles = [];
    for (let i = 0; i < 26; i++) {
      particles.push({
        x: random() * width,
        y: random() * height,
        speed: 0.5 + random() * 2.5,
        size: random() > 0.82 ? 2 : 1,
        drift: random() > 0.5 ? 1 : -1,
        phase: random() * 20,
      });
    }
  }

  function rebuildBackground() {
    if (!backgroundCtx) return;
    if (mode === "cruise") {
      rebuildCruiseBackground();
      return;
    }
    const palette = PALETTES[zoneIndex()];
    for (let y = 0; y < height; y += 3) {
      const amount = Math.round((y / height) * 8) / 8;
      backgroundCtx.fillStyle = mixColor(palette.top, palette.bottom, amount);
      backgroundCtx.fillRect(0, y, width, 3);
    }
    backgroundCtx.fillStyle = palette.dither;
    for (let y = 0; y < height; y += 4) {
      for (let x = 0; x < width; x += 4) {
        if (noise(x, y) > 0.9) backgroundCtx.fillRect(x, y, 1, 1);
      }
    }
    if (zoneIndex() < 2) {
      backgroundCtx.fillStyle = palette.ray;
      for (let i = 0; i < 6; i++) {
        const baseX = Math.floor((i * 89 + 23) % (width + 80)) - 40;
        for (let y = 0; y < height * 0.78; y += 2) {
          const x = baseX + Math.floor(y * 0.24);
          backgroundCtx.fillRect(x, y, i % 2 === 0 ? 4 : 2, 2);
        }
      }
    }
    if (progress() > 0.45) {
      const base = height - 18 - Math.floor(progress() * 6);
      for (let x = 0; x < width; x += 2) {
        const ridge = Math.round(Math.sin(x * 0.11) * 2 + Math.sin(x * 0.037) * 3);
        const top = base + ridge;
        backgroundCtx.fillStyle = palette.floor;
        backgroundCtx.fillRect(x, top, 2, height - top);
        if (x % 4 === 0) {
          backgroundCtx.fillStyle = palette.dither;
          backgroundCtx.fillRect(x, top, 2, 1);
        }
      }
    }
  }

  function rebuildCruiseBackground() {
    if (!backgroundCtx) return;
    const palette = CRUISE_PALETTES[zoneIndex()];
    const horizon = Math.round(height * 0.52);
    for (let y = 0; y < horizon; y += 3) {
      const amount = Math.round((y / horizon) * 8) / 8;
      backgroundCtx.fillStyle = mixColor(palette.skyTop, palette.skyBottom, amount);
      backgroundCtx.fillRect(0, y, width, 3);
    }
    for (let y = horizon; y < height; y += 3) {
      const amount = Math.round(((y - horizon) / (height - horizon)) * 8) / 8;
      backgroundCtx.fillStyle = mixColor(palette.seaTop, palette.seaBottom, amount);
      backgroundCtx.fillRect(0, y, width, 3);
    }
    backgroundCtx.fillStyle = palette.sun;
    const sunX = Math.round(width * 0.72);
    const sunY = Math.round(horizon * 0.35);
    for (let r = 12; r > 0; r -= 3) {
      backgroundCtx.fillRect(sunX - r, sunY - r, r * 2, r * 2);
    }
    backgroundCtx.fillStyle = palette.dither;
    for (let y = 0; y < height; y += 4) {
      for (let x = 0; x < width; x += 4) {
        if (noise(x, y) > 0.92) backgroundCtx.fillRect(x, y, 1, 1);
      }
    }
    for (let x = 0; x < width; x += 2) {
      const wave = Math.round(Math.sin(x * 0.08 + frame * 0.03) * 2 + Math.sin(x * 0.03) * 3);
      const top = horizon + wave;
      backgroundCtx.fillStyle = palette.seaTop;
      backgroundCtx.fillRect(x, top, 2, 1);
      if (x % 6 === 0) {
        backgroundCtx.fillStyle = mixColor(palette.seaTop, "#ffffff", 0.3);
        backgroundCtx.fillRect(x, top, 3, 1);
      }
    }
  }

  function createCreatures(force) {
    const zone = zoneIndex();
    if (!force && zone === creatureZone) return;
    creatureZone = zone;
    const counts = mode === "cruise" ? [2, 3, 2, 3, 2, 1] : [3, 2, 1, 2, 1];
    creatures = [];
    for (let i = 0; i < counts[zone]; i++) {
      const direction = random() > 0.25 ? 1 : -1;
      const horizon = mode === "cruise" ? Math.round(height * 0.52) : 0;
      creatures.push({
        x: random() * width,
        y: mode === "cruise"
          ? 8 + random() * Math.max(20, horizon - 20)
          : 18 + random() * Math.max(20, height - 70),
        speed: direction * (0.25 + random() * 0.55),
        phase: random() * 12,
      });
    }
  }

  function drawSprite(ctx, sprite, x, y, colors, scale) {
    const size = scale || 1;
    for (let row = 0; row < sprite.length; row++) {
      for (let col = 0; col < sprite[row].length; col++) {
        const color = colors[sprite[row][col]];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x) + col * size, Math.round(y) + row * size, size, size);
      }
    }
  }

  function drawPixelText(ctx, text, x, y, color, scale) {
    const size = scale || 1;
    ctx.fillStyle = color;
    for (let i = 0; i < text.length; i++) {
      const glyph = FONT[text[i]];
      if (!glyph) continue;
      for (let row = 0; row < glyph.length; row++) {
        for (let col = 0; col < glyph[row].length; col++) {
          if (glyph[row][col] === "1") ctx.fillRect(x + (i * 4 + col) * size, y + row * size, size, size);
        }
      }
    }
  }

  function drawSubmarine() {
    if (!submarineCtx) return;
    const ctx = submarineCtx;
    const colors = {
      outline: "#050a0d",
      dark: "#1c292e",
      mid: "#4c5b5f",
      light: "#89979a",
      deck: "#a7afa9",
      lower: "#6f4438",
      lowerDark: "#3d2c2a",
      white: "#c4d0d2",
    };
    function rect(x, y, w, h, color) {
      ctx.fillStyle = colors[color] || color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }
    function line(x0, y0, x1, y1, color, thickness) {
      const size = thickness || 1;
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        rect(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, size, size, color);
      }
    }
    function boundary(points, y) {
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i];
        const b = points[i + 1];
        if (y >= a[0] && y <= b[0]) {
          const t = (y - a[0]) / (b[0] - a[0]);
          return Math.round(a[1] + (b[1] - a[1]) * t);
        }
      }
      return points[points.length - 1][1];
    }
    ctx.clearRect(0, 0, 192, 72);
    if (frame % 2 === 0) {
      rect(6, 28, 2, 10, "mid");
      rect(4, 32, 8, 2, "light");
      rect(6, 46, 2, 10, "mid");
      rect(4, 50, 8, 2, "light");
    } else {
      rect(8, 26, 2, 14, "mid");
      rect(4, 30, 8, 2, "light");
      rect(4, 38, 8, 2, "light");
      rect(8, 44, 2, 14, "mid");
      rect(4, 46, 8, 2, "light");
      rect(4, 56, 8, 2, "light");
    }
    rect(8, 36, 16, 2, "mid");
    rect(8, 46, 20, 2, "dark");
    rect(18, 32, 4, 22, "outline");
    rect(20, 52, 10, 4, "outline");
    rect(20, 34, 2, 16, "mid");
    rect(10, 30, 16, 2, "outline");
    rect(10, 54, 18, 2, "outline");
    const leftPoints = [[26, 36], [30, 28], [34, 22], [38, 20], [42, 22], [46, 28], [50, 38], [54, 52], [58, 80]];
    const rightPoints = [[26, 192], [30, 192], [34, 192], [38, 192], [42, 192], [46, 188], [50, 180], [54, 164], [58, 112]];
    for (let y = 26; y <= 58; y++) {
      const left = boundary(leftPoints, y);
      const right = boundary(rightPoints, y);
      rect(left, y, right - left, 1, "outline");
      if (y === 26 || y === 58) continue;
      let color = "lowerDark";
      if (y < 30) color = "deck";
      else if (y < 36) color = "light";
      else if (y < 40) color = "mid";
      else if (y === 40) color = "dark";
      else if (y < 50) color = "lower";
      rect(left + 2, y, right - left - 4, 1, color);
    }
    for (const x of [28, 42, 56, 70, 84, 98, 112, 126, 140, 154]) rect(x, 32, 5, 2, "outline");
    line(36, 26, 186, 26, "outline", 4);
    line(36, 26, 186, 26, "deck", 2);
    for (const [x, w] of [[38, 12], [76, 6], [114, 10], [152, 12]]) {
      line(x, 22, x + w, 22, "mid", 1);
      for (let px = x; px <= x + w; px += 6) rect(px, 22, 1, 5, "dark");
    }
    rect(172, 32, 12, 8, "deck");
    rect(175, 34, 6, 4, "outline");
    rect(172, 42, 12, 8, "deck");
    rect(175, 44, 6, 4, "outline");
    rect(80, 22, 32, 8, "outline");
    rect(84, 14, 24, 10, "outline");
    rect(88, 8, 16, 8, "outline");
    rect(92, 5, 8, 4, "outline");
    rect(82, 24, 28, 4, "mid");
    rect(86, 16, 20, 6, "mid");
    rect(90, 10, 12, 4, "light");
    rect(94, 6, 4, 2, "deck");
    rect(86, 18, 6, 8, "dark");
    rect(102, 16, 6, 4, "light");
    rect(76, 28, 40, 3, "outline");
    rect(98, 1, 2, 5, "light");
    rect(108, 1, 2, 7, "light");
    rect(78, 18, 2, 10, "mid");
    rect(112, 18, 2, 10, "mid");
    rect(78, 18, 36, 2, "light");
    rect(90, 18, 20, 12, "dark");
    drawPixelText(ctx, "IX", 92, 19, colors.white, 2);
    rect(52, 24, 22, 4, "outline");
    rect(54, 24, 18, 2, "mid");
    rect(60, 19, 6, 5, "mid");
    line(62, 20, 42, 16, "outline", 2);
    rect(40, 14, 2, 4, "outline");
    rect(126, 24, 24, 4, "outline");
    rect(128, 24, 20, 2, "mid");
    rect(134, 19, 7, 5, "mid");
    line(138, 20, 162, 15, "outline", 2);
    rect(162, 13, 2, 4, "outline");
    rect(160, 52, 24, 2, "outline");
    rect(176, 48, 12, 4, "mid");
  }

  function drawShip() {
    if (!submarineCtx) return;
    const ctx = submarineCtx;
    const colors = {
      outline: "#0a0f14",
      dark: "#2d3d4d",
      mid: "#4d5d6d",
      light: "#8d9daa",
      deck: "#a8b8c0",
      hull: "#3d4d5d",
      hullDark: "#1d2d3d",
      white: "#d4e0e4",
      red: "#8d3d3d",
      stack: "#1d2d3d",
    };
    function rect(x, y, w, h, color) {
      ctx.fillStyle = colors[color] || color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }
    function line(x0, y0, x1, y1, color, thickness) {
      const size = thickness || 1;
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        rect(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, size, size, color);
      }
    }
    ctx.clearRect(0, 0, 192, 72);
    const waterline = 50;
    rect(4, waterline, 184, 2, "outline");
    for (let x = 8; x < 188; x += 4) {
      const wave = Math.round(Math.sin(x * 0.15 + frame * 0.1) * 1.5);
      rect(x, waterline + wave, 3, 1, "light");
    }
    const hullTop = 38;
    const hullBottom = waterline;
    for (let y = hullTop; y <= hullBottom; y++) {
      const t = (y - hullTop) / (hullBottom - hullTop);
      const inset = Math.round(t * t * 12);
      const bowInset = y < hullTop + 4 ? Math.round((hullTop + 4 - y) * 3) : 0;
      rect(8 + inset + bowInset, y, 176 - inset * 2 - bowInset * 2, 1, y < hullTop + 3 ? "deck" : (y < waterline - 4 ? "hull" : "hullDark"));
    }
    rect(6, hullTop, 4, hullBottom - hullTop, "outline");
    rect(182, hullTop + 4, 4, hullBottom - hullTop - 4, "outline");
    rect(10, hullTop - 2, 172, 2, "outline");
    rect(12, hullTop - 2, 168, 1, "deck");
    rect(70, 20, 52, 18, "outline");
    rect(73, 22, 46, 14, "mid");
    rect(76, 24, 40, 10, "dark");
    rect(80, 14, 32, 8, "outline");
    rect(83, 16, 26, 5, "mid");
    rect(88, 8, 16, 8, "outline");
    rect(90, 10, 12, 5, "light");
    rect(95, 4, 2, 6, "mid");
    rect(92, 2, 8, 2, "outline");
    rect(96, 0, 1, 4, "light");
    rect(74, 26, 8, 6, "dark");
    rect(110, 26, 8, 6, "dark");
    rect(84, 28, 24, 6, "stack");
    rect(86, 26, 20, 2, "outline");
    if (frame % 4 < 2) {
      rect(88, 22, 3, 4, "light");
      rect(96, 20, 3, 6, "light");
      rect(104, 22, 3, 4, "light");
    }
    rect(30, 30, 20, 6, "outline");
    rect(32, 31, 16, 4, "mid");
    rect(36, 26, 8, 5, "mid");
    line(40, 27, 22, 22, "outline", 2);
    rect(20, 20, 2, 4, "outline");
    rect(142, 30, 20, 6, "outline");
    rect(144, 31, 16, 4, "mid");
    rect(148, 26, 8, 5, "mid");
    line(152, 27, 170, 22, "outline", 2);
    rect(170, 20, 2, 4, "outline");
    rect(56, 32, 8, 4, "outline");
    rect(58, 33, 4, 2, "red");
    rect(128, 32, 8, 4, "outline");
    rect(130, 33, 4, 2, "red");
    for (const x of [20, 36, 52, 68, 124, 140, 156, 172]) {
      rect(x, hullTop + 1, 3, 2, "outline");
    }
    rect(14, hullTop + 2, 2, 6, "mid");
    rect(176, hullTop + 6, 2, 6, "mid");
    drawPixelText(ctx, "D", 92, 17, colors.white, 1);
    drawPixelText(ctx, "C", 100, 17, colors.white, 1);
  }

  function drawMinimap() {
    if (!minimapCtx || !minimap) return;
    if (mode === "cruise") {
      drawCruiseMinimap();
      return;
    }
    const ctx = minimapCtx;
    const w = minimap.width;
    const h = minimap.height;
    ctx.fillStyle = "#02090e";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#17333d";
    for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 1);
    ctx.fillStyle = "#0d222c";
    for (let y = 12; y < h; y += 24) {
      for (let x = 12; x < w - 8; x += 4) {
        const yy = y + Math.round(Math.sin(x * 0.09 + y) * 2);
        ctx.fillRect(x, yy, 3, 1);
      }
    }
    const f = progress();
    const markerX = Math.round(w * 0.64) + (frame % 8 < 4 ? 0 : 1);
    const markerY = 8 + Math.round(f * (h - 18)) + (frame % 16 < 8 ? 0 : 1);
    ctx.fillStyle = "#2c6672";
    for (let y = 8; y < markerY; y += 4) ctx.fillRect(markerX, y, 1, 2);
    for (const milestone of [1000, 4000, 10000]) {
      const y = 8 + Math.round((milestone / maxDepth) * (h - 18));
      ctx.fillStyle = depth >= milestone ? "#e7b85a" : "#31434b";
      ctx.fillRect(8, y, 3, 3);
    }
    ctx.fillStyle = "#e7b85a";
    ctx.fillRect(markerX - 5, markerY - 1, 11, 3);
    ctx.fillRect(markerX - 1, markerY - 3, 4, 2);
    ctx.fillRect(markerX + 6, markerY, 2, 1);
    ctx.fillStyle = "#fff0c2";
    ctx.fillRect(markerX - 3, markerY - 1, 5, 1);
    ctx.fillStyle = "#60737b";
    ctx.fillRect(0, 0, w, 1);
    ctx.fillRect(0, 0, 1, h);
    ctx.fillStyle = "#02060a";
    ctx.fillRect(0, h - 1, w, 1);
    ctx.fillRect(w - 1, 0, 1, h);
  }

  function drawCruiseMinimap() {
    if (!minimapCtx || !minimap) return;
    const ctx = minimapCtx;
    const w = minimap.width;
    const h = minimap.height;
    ctx.fillStyle = "#0a1a2d";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#1d3d5d";
    for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 1);
    const routeY = Math.round(h * 0.5);
    ctx.fillStyle = "#2d5d7d";
    for (let x = 4; x < w - 4; x += 3) {
      ctx.fillRect(x, routeY + Math.round(Math.sin(x * 0.1) * 2), 2, 1);
    }
    const f = progress();
    const markerX = 8 + Math.round(f * (w - 20)) + (frame % 8 < 4 ? 0 : 1);
    const markerY = routeY + (frame % 16 < 8 ? -1 : 1);
    ctx.fillStyle = "#3d6d8d";
    for (let x = 8; x < markerX; x += 4) ctx.fillRect(x, routeY, 2, 1);
    for (const port of [2000, 6500, 9500]) {
      const x = 8 + Math.round((port / maxDepth) * (w - 20));
      ctx.fillStyle = depth >= port ? "#e7b85a" : "#31434b";
      ctx.fillRect(x - 1, routeY - 4, 3, 3);
      ctx.fillRect(x, routeY - 6, 1, 2);
    }
    ctx.fillStyle = "#e7b85a";
    ctx.fillRect(markerX - 4, markerY - 1, 9, 3);
    ctx.fillRect(markerX - 1, markerY - 3, 3, 2);
    ctx.fillStyle = "#fff0c2";
    ctx.fillRect(markerX - 2, markerY - 1, 4, 1);
    ctx.fillStyle = "#4d6d8d";
    ctx.fillRect(0, 0, w, 1);
    ctx.fillRect(0, 0, 1, h);
    ctx.fillStyle = "#050d1a";
    ctx.fillRect(0, h - 1, w, 1);
    ctx.fillRect(w - 1, 0, 1, h);
  }

  function drawScene() {
    if (!seaCtx || !background) return;
    const zone = zoneIndex();
    const isCruise = mode === "cruise";
    const palette = isCruise ? CRUISE_PALETTES[zone] : PALETTES[zone];
    const sprites = isCruise ? CRUISE_SPRITES : CREATURE_SPRITES;
    seaCtx.imageSmoothingEnabled = false;
    seaCtx.drawImage(background, 0, 0);
    const creatureColors = { d: palette.creature[0], m: palette.creature[1], l: palette.creature[2], a: palette.creature[3] };
    for (const creature of creatures) {
      const bob = reducedMotion ? 0 : (Math.floor(frame / 4 + creature.phase) % 2) * 2;
      drawSprite(seaCtx, sprites[zone], creature.x, creature.y + bob, creatureColors, 1);
    }
    for (const particle of particles) {
      seaCtx.fillStyle = isCruise ? (zone < 3 ? "#a8d4e0" : "#6d8d9d") : (zone < 2 ? "#6ea8b5" : "#53717d");
      seaCtx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.size, particle.size);
      if (particle.size > 1) {
        seaCtx.fillStyle = isCruise ? "#d4e8ec" : "#b4d5d8";
        seaCtx.fillRect(Math.round(particle.x), Math.round(particle.y), 1, 1);
      }
    }
    for (let i = 0; i < bursts.length; i++) {
      const burst = bursts[i];
      seaCtx.fillStyle = i % 3 === 0 ? "#e7b85a" : (isCruise ? "#a8d4e0" : "#7fc7d4");
      const size = burst.life > 8 ? 2 : 1;
      seaCtx.fillRect(Math.round(burst.x), Math.round(burst.y), size, size);
    }
    if (isCruise) {
      drawShip();
    } else {
      drawSubmarine();
    }
    drawMinimap();
  }

  function update() {
    frame++;
    const zone = zoneIndex();
    const isCruise = mode === "cruise";
    for (const particle of particles) {
      if (isCruise) {
        particle.x += particle.speed * 0.6;
        if (particle.x > width + 3) particle.x = -3;
        if (frame % 6 === 0) particle.y += particle.drift * 0.3;
        if (particle.y < -2) particle.y = height + 2;
        if (particle.y > height + 2) particle.y = -2;
      } else if (zone >= 3) {
        particle.y += particle.speed * 0.35;
        if (particle.y > height + 3) particle.y = -3;
      } else {
        particle.y -= particle.speed;
        if (particle.y < -3) particle.y = height + 3;
      }
      if (!isCruise && frame % 4 === 0) particle.x += particle.drift;
      if (!isCruise && particle.x < -2) particle.x = width + 2;
      if (!isCruise && particle.x > width + 2) particle.x = -2;
    }
    for (const creature of creatures) {
      creature.x += creature.speed;
      if (creature.x > width + 18) creature.x = -18;
      if (creature.x < -18) creature.x = width + 18;
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const burst = bursts[i];
      burst.x += burst.vx;
      burst.y += burst.vy;
      burst.vy += 0.08;
      burst.life--;
      if (burst.life <= 0) bursts.splice(i, 1);
    }
  }

  function loop(time) {
    if (!running) return;
    rafId = window.requestAnimationFrame(loop);
    if (time - lastTime < 80) return;
    lastTime = time;
    update();
    drawScene();
  }

  function setDepth(value, maximum) {
    const nextMaximum = Number(maximum);
    const nextDepth = Number(value);
    if (Number.isFinite(nextMaximum) && nextMaximum > 0) maxDepth = nextMaximum;
    depth = Number.isFinite(nextDepth) ? Math.max(0, Math.min(maxDepth, nextDepth)) : 0;
    if (!backgroundCtx) return;
    rebuildBackground();
    createCreatures(false);
    drawScene();
  }

  function burst(count, element) {
    if (!seaCtx) return;
    let cx = width - 40;
    let cy = height * 0.3;
    if (element && element.getBoundingClientRect) {
      const rect = element.getBoundingClientRect();
      const viewWidth = window.innerWidth || width;
      const viewHeight = window.innerHeight || height;
      cx = ((rect.left + rect.width / 2) / viewWidth) * width;
      cy = ((rect.top + rect.height / 2) / viewHeight) * height;
    }
    const total = Math.max(1, Math.min(30, Math.round(count) || 1));
    for (let i = 0; i < total; i++) {
      bursts.push({
        x: cx,
        y: cy,
        vx: (random() - 0.5) * 3,
        vy: -0.5 - random() * 2,
        life: 8 + Math.floor(random() * 8),
      });
    }
    if (reducedMotion) drawScene();
  }

  function stop() {
    running = false;
    if (rafId !== null && window.cancelAnimationFrame) window.cancelAnimationFrame(rafId);
    rafId = null;
    if (resizeHandler) window.removeEventListener("resize", resizeHandler);
    resizeHandler = null;
  }

  function init(elements) {
    stop();
    sea = elements.sea;
    submarine = elements.submarine;
    minimap = elements.minimap;
    if (!sea || !submarine || !minimap) return false;
    seaCtx = sea.getContext("2d");
    submarineCtx = submarine.getContext("2d");
    minimapCtx = minimap.getContext("2d");
    if (!seaCtx || !submarineCtx || !minimapCtx) return false;
    submarineCtx.imageSmoothingEnabled = false;
    minimapCtx.imageSmoothingEnabled = false;
    reducedMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    seed = 0x96096;
    frame = 0;
    bursts = [];
    creatureZone = -1;
    resize();
    createCreatures(true);
    rebuildBackground();
    drawScene();
    resizeHandler = function () {
      resize();
      createCreatures(true);
      rebuildBackground();
      drawScene();
    };
    window.addEventListener("resize", resizeHandler);
    if (!reducedMotion) {
      running = true;
      lastTime = 0;
      rafId = window.requestAnimationFrame(loop);
    }
    return true;
  }

  return { init, setDepth, setMode, burst, stop };
})();
