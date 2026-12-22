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
  const SPRITE_SETS = {
    dive: ["Type IX", "Gato-class", "Kaichū", "V-class", "M-class", "Yellow Submarine", "Sperm Whale"],
    cruise: ["KM Bismarck", "USS Iowa", "HMS Dreadnought", "CSS Virginia", "USS Monitor", "Rubber Duck", "Flimsy Raft"],
  };
  const spriteIndexes = { dive: 0, cruise: 0 };
  const FONT = {
    "I": ["111", "010", "010", "010", "111"],
    "X": ["101", "101", "010", "101", "101"],
    "D": ["110", "101", "101", "101", "110"],
    "C": ["111", "100", "100", "100", "111"],
    "S": ["111", "100", "111", "001", "111"],
    "M": ["101", "111", "111", "101", "101"],
    "0": ["111", "101", "101", "101", "111"],
    "1": ["010", "110", "010", "010", "111"],
    "2": ["111", "001", "111", "100", "111"],
    "3": ["111", "001", "111", "001", "111"],
    "4": ["101", "101", "111", "001", "001"],
    "6": ["111", "100", "111", "101", "111"],
    "7": ["111", "001", "010", "010", "010"],
    "-": ["000", "000", "111", "000", "000"],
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
    drawCruiseConfig(BISMARCK_CONFIG);
  }

  function paintVariant(ctx, colors, paint) {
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
    paint(rect, line);
  }

  function pixelEllipse(rect, cx, cy, rx, ry, color) {
    for (let y = -ry; y <= ry; y++) {
      const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      rect(cx - span, cy + y, span * 2 + 1, 1, color);
    }
  }

  function pixelPolygon(rect, points, color) {
    const minY = Math.floor(Math.min(...points.map((point) => point[1])));
    const maxY = Math.ceil(Math.max(...points.map((point) => point[1])));
    for (let y = minY; y < maxY; y++) {
      const scanY = y + 0.5;
      const intersections = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        if ((a[1] <= scanY && b[1] > scanY) || (b[1] <= scanY && a[1] > scanY)) {
          intersections.push(a[0] + ((scanY - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      intersections.sort((a, b) => a - b);
      for (let i = 0; i + 1 < intersections.length; i += 2) {
        const x0 = Math.ceil(intersections[i]);
        const x1 = Math.floor(intersections[i + 1]);
        if (x1 >= x0) rect(x0, y, x1 - x0 + 1, 1, color);
      }
    }
  }

  function drawYellowSubmarine() {
    if (!submarineCtx) return;
    const ctx = submarineCtx;
    const colors = {
      outline: "#3a2328", yellow: "#f4d35e", light: "#ffe58a", red: "#c94c4c",
      cream: "#fff1c7", white: "#fff4d6", pink: "#ef8fa3", blue: "#5f8fa3", port: "#4a2c28",
    };
    ctx.clearRect(0, 0, 192, 72);
    paintVariant(ctx, colors, (rect, line) => {
      rect(14, 27, 24, 22, "outline");
      rect(17, 30, 18, 16, "yellow");
      rect(20, 32, 12, 12, "cream");
      pixelPolygon(rect, [[32,30],[58,30],[62,52],[34,48]], "outline");
      pixelPolygon(rect, [[35,33],[55,33],[58,49],[37,45]], "yellow");
      pixelPolygon(rect, [[34,28],[70,28],[88,32],[140,32],[162,34],[176,40],[182,48],[178,56],[168,62],[154,65],[118,66],[82,64],[62,60],[48,54],[38,46],[34,38]], "outline");
      pixelPolygon(rect, [[38,31],[70,31],[90,35],[140,35],[160,37],[172,42],[178,48],[174,54],[165,60],[152,62],[118,63],[84,61],[62,57],[50,52],[42,46],[38,38]], "yellow");
      rect(72, 33, 16, 2, "light");
      line(40, 40, 176, 40, "red", 3);
      line(46, 42, 58, 54, "red", 2);
      line(176, 40, 180, 47, "red", 2);
      rect(48, 31, 20, 9, "outline");
      rect(50, 33, 16, 5, "cream");
      const tubes = [
        [[88,20],[88,12],[84,7]],
        [[98,19],[98,9],[96,3]],
        [[108,19],[108,10],[114,5]],
        [[116,21],[116,14],[122,11]],
      ];
      for (const tube of tubes) {
        for (let i = 0; i < tube.length - 1; i++) {
          line(tube[i][0], tube[i][1], tube[i + 1][0], tube[i + 1][1], "outline", 3);
          line(tube[i][0], tube[i][1], tube[i + 1][0], tube[i + 1][1], "yellow", 1);
        }
        const tip = tube[tube.length - 1];
        pixelEllipse(rect, tip[0], tip[1], 5, 3, "outline");
        pixelEllipse(rect, tip[0], tip[1], 4, 2, "red");
        rect(tip[0] - 1, tip[1] - 2, 2, 1, "white");
      }
      pixelPolygon(rect, [[74,43],[76,24],[82,18],[112,18],[120,24],[124,34],[124,43]], "outline");
      pixelPolygon(rect, [[78,41],[80,26],[85,21],[109,21],[116,26],[120,35],[120,41]], "cream");
      rect(74, 40, 50, 4, "red");
      line(82, 16, 112, 16, "red", 1);
      for (const x of [84, 94, 104, 112]) rect(x, 16, 1, 5, "red");
      pixelEllipse(rect, 99, 30, 10, 10, "pink");
      rect(89, 30, 20, 12, "pink");
      pixelEllipse(rect, 99, 31, 6, 7, "blue");
      rect(93, 31, 12, 10, "blue");
      rect(96, 36, 6, 6, "outline");
      rect(91, 22, 3, 3, "red");
      rect(104, 22, 3, 3, "red");
      rect(108, 27, 3, 3, "red");
      const porthole = (x, y) => {
        pixelEllipse(rect, x, y, 5, 4, "outline");
        pixelEllipse(rect, x, y, 4, 3, "red");
        pixelEllipse(rect, x, y, 2, 2, "port");
        rect(x - 1, y - 1, 1, 1, "light");
      };
      for (const x of [128, 140, 152, 164, 176]) porthole(x, 46);
      for (const x of [82, 96, 110, 124]) porthole(x, 55);
      pixelPolygon(rect, [[142,63],[142,54],[146,52],[164,52],[168,55],[168,63]], "outline");
      pixelPolygon(rect, [[145,61],[145,55],[148,54],[162,54],[165,56],[165,61]], "cream");
      rect(94, 60, 26, 5, "outline");
      rect(97, 62, 20, 2, "cream");
      rect(35, 48, 2, 10, "red");
      pixelEllipse(rect, 36, 53, 4, 2, "red");
      pixelEllipse(rect, 36, 59, 3, 2, "red");
    });
  }

  function drawSpermWhale() {
    if (!submarineCtx) return;
    const ctx = submarineCtx;
    const colors = {
      outline: "#252c32", wrinkle: "#3b444b", head: "#4c545b", mid: "#626d75",
      rear: "#7b878f", light: "#9aa7af", eye: "#11181d",
    };
    ctx.clearRect(0, 0, 192, 72);
    paintVariant(ctx, colors, (rect, line) => {
      pixelPolygon(rect, [[28,38],[18,36],[8,26],[4,24],[4,34],[8,40],[4,46],[4,56],[8,54],[18,44],[28,43]], "outline");
      pixelPolygon(rect, [[27,40],[18,38],[10,30],[7,28],[7,34],[11,40],[7,46],[7,52],[10,50],[18,42],[27,42]], "rear");
      pixelEllipse(rect, 64, 34, 12, 7, "outline");
      pixelEllipse(rect, 64, 34, 10, 5, "mid");
      pixelPolygon(rect, [[26,38],[44,32],[64,28],[88,25],[122,23],[166,23],[178,26],[182,32],[182,52],[178,58],[166,61],[120,61],[88,58],[64,53],[44,47],[26,44]], "outline");
      pixelPolygon(rect, [[30,39],[46,35],[66,31],[90,28],[122,26],[164,26],[175,29],[179,33],[179,51],[175,55],[164,58],[120,58],[90,55],[66,50],[46,45],[30,42]], "rear");
      pixelPolygon(rect, [[60,33],[86,29],[112,26],[104,34],[104,49],[112,58],[82,55],[66,49]], "mid");
      pixelPolygon(rect, [[112,26],[164,26],[175,29],[179,33],[179,51],[175,55],[164,58],[112,58],[104,49],[104,34]], "head");
      pixelEllipse(rect, 48, 36, 4, 2, "head");
      pixelEllipse(rect, 36, 39, 3, 2, "head");
      const wrinkles = [
        [[50,37],[48,42]], [[58,34],[56,40]], [[66,33],[64,39]],
        [[74,32],[72,38]], [[82,31],[80,37]], [[90,31],[88,37]],
        [[54,43],[52,47]], [[64,42],[62,48]], [[74,41],[72,47]],
        [[84,40],[82,46]], [[94,39],[92,45]],
      ];
      for (const wrinkle of wrinkles) line(wrinkle[0][0], wrinkle[0][1], wrinkle[1][0], wrinkle[1][1], "wrinkle", 1);
      pixelPolygon(rect, [[122,50],[132,52],[126,60],[116,66],[108,65],[114,58]], "outline");
      pixelPolygon(rect, [[122,53],[127,54],[122,60],[116,63],[113,63],[118,57]], "light");
      rect(148, 37, 5, 5, "mid");
      rect(150, 39, 2, 2, "eye");
      rect(134, 50, 44, 1, "outline");
    });
  }

  function drawRubberDuck() {
    if (!submarineCtx) return;
    const ctx = submarineCtx;
    const colors = {
      outline: "#8a5a16", yellow: "#f6c945", light: "#ffe47a", shade: "#e2ae2f",
      orange: "#e87f2d", orangeLight: "#ffab45", orangeDark: "#b8541f",
      eye: "#171410", white: "#fff4d6", water: "#d8f0ef", wake: "#8fb8c0",
    };
    ctx.clearRect(0, 0, 192, 72);
    paintVariant(ctx, colors, (rect) => {
      pixelPolygon(rect, [[58,42],[46,30],[38,26],[34,29],[36,38],[42,47],[54,52]], "outline");
      pixelPolygon(rect, [[55,43],[46,33],[40,29],[38,31],[40,38],[45,45],[54,49]], "yellow");
      pixelEllipse(rect, 39, 30, 6, 6, "outline");
      pixelEllipse(rect, 39, 30, 4, 4, "yellow");
      pixelEllipse(rect, 98, 46, 50, 17, "outline");
      pixelEllipse(rect, 98, 45, 47, 14, "yellow");
      pixelEllipse(rect, 92, 47, 18, 7, "shade");
      pixelEllipse(rect, 92, 46, 15, 4, "yellow");
      pixelEllipse(rect, 134, 27, 19, 18, "outline");
      pixelEllipse(rect, 134, 26, 16, 15, "yellow");
      pixelEllipse(rect, 128, 15, 5, 3, "light");
      pixelEllipse(rect, 141, 22, 4, 5, "white");
      rect(141, 21, 3, 5, "eye");
      pixelPolygon(rect, [[148,28],[172,26],[180,30],[178,35],[164,38],[148,37]], "orangeDark");
      pixelPolygon(rect, [[151,30],[170,29],[176,31],[164,33],[151,33]], "orange");
      pixelPolygon(rect, [[151,35],[164,34],[175,35],[172,36],[164,37],[151,37]], "orangeLight");
      rect(151, 34, 24, 1, "orangeDark");
      rect(20, 50, 24, 1, "water");
      rect(50, 50, 20, 1, "water");
      rect(122, 50, 18, 1, "water");
      rect(154, 50, 24, 1, "water");
      rect(26, 56, 18, 1, "wake");
      rect(158, 56, 18, 1, "wake");
      rect(38, 61, 16, 1, "water");
      rect(146, 61, 20, 1, "water");
    });
  }

  function drawFlimsyRaft() {
    if (!submarineCtx) return;
    const ctx = submarineCtx;
    const colors = {
      outline: "#2b2523", log: "#a47750", logLight: "#c49a6a", logDark: "#76513a",
      rope: "#5f433a", sail: "#e5e1d3", sailLight: "#f4f0e6", sailEdge: "#8d9394",
      sailPattern: "#b5b7ae", water: "#d8f0ef", wake: "#8fb8c0",
    };
    ctx.clearRect(0, 0, 192, 72);
    paintVariant(ctx, colors, (rect, line) => {
      rect(20, 50, 10, 1, "water");
      rect(162, 50, 18, 1, "water");
      rect(24, 54, 14, 1, "wake");
      rect(164, 55, 16, 1, "wake");
      rect(28, 58, 12, 1, "water");
      rect(160, 59, 14, 1, "water");
      line(98, 12, 80, 44, "rope", 1);
      line(148, 14, 160, 44, "rope", 1);
      rect(32, 44, 128, 13, "outline");
      rect(35, 45, 122, 11, "log");
      rect(35, 46, 122, 2, "logLight");
      rect(35, 49, 122, 1, "logDark");
      rect(35, 50, 122, 2, "log");
      rect(35, 52, 122, 1, "logDark");
      rect(35, 53, 122, 2, "logLight");
      rect(35, 55, 122, 1, "logDark");
      for (const x of [54, 96, 138]) {
        rect(x, 44, 2, 13, "rope");
        rect(x - 2, 47, 6, 1, "rope");
        rect(x - 2, 53, 6, 1, "rope");
      }
      rect(40, 40, 26, 4, "outline");
      rect(42, 40, 22, 2, "logLight");
      rect(43, 44, 3, 4, "logDark");
      rect(60, 44, 3, 4, "logDark");
      rect(67, 38, 12, 9, "outline");
      rect(69, 40, 8, 6, "logLight");
      rect(69, 41, 8, 1, "rope");
      rect(69, 44, 8, 1, "rope");
      rect(82, 41, 12, 6, "outline");
      rect(84, 42, 8, 4, "log");
      rect(84, 44, 8, 1, "rope");
      rect(95, 8, 3, 38, "logDark");
      pixelPolygon(rect, [[102,10],[146,10],[150,14],[150,36],[146,40],[102,40],[100,36],[100,14]], "sailEdge");
      pixelPolygon(rect, [[104,13],[143,13],[147,16],[147,34],[143,37],[104,37],[103,34],[103,16]], "sail");
      rect(143, 16, 4, 18, "sail");
      rect(104, 13, 38, 2, "sailLight");
      pixelEllipse(rect, 120, 23, 5, 5, "sailPattern");
      pixelEllipse(rect, 120, 23, 3, 3, "sail");
      pixelEllipse(rect, 135, 31, 3, 3, "sailPattern");
      pixelEllipse(rect, 135, 31, 1, 1, "sail");
    });
  }

  function variantBoundary(points, y) {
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

  const DIVE_VARIANTS = [
    {
      colors: { outline: "#050a0d", dark: "#1c292e", mid: "#4c5b5f", light: "#89979a", deck: "#a7afa9", lower: "#20262a", lowerDark: "#11171b", waterline: "#11171b", accent: "#8a5a40", marking: "#f4f1dd", propeller: "#c4d0d2", white: "#d4ddda" },
      left: [[25,20],[29,16],[34,12],[40,10],[46,12],[52,16],[57,24],[61,36],[65,70]],
      right: [[25,182],[29,186],[34,189],[40,190],[46,188],[52,184],[57,176],[61,158],[65,112]],
      top: 25, bottom: 60, waterlineY: 40, sternX: 2, deckY: 25, deckStart: 20, deckEnd: 186, slotY: 31,
      slots: [24,38,52,66,80,94,108,122,136,150,164], rails: [[24,14],[70,8],[140,14],[164,12]],
      tower: [[92,22,34,9],[96,14,26,10],[100,8,18,8],[104,5,10,4]],
      periscopes: [[106,1,2,6],[118,1,2,8]],
      guns: [
        { x: 44, y: 23, w: 24, barrel: [56,19,34,14] },
        { x: 136, y: 23, w: 25, barrel: [149,19,173,13] },
      ],
      torpedo: [172,33], panels: [], stripe: null, antennas: [], propellers: [[8,32],[8,50]],
      markings: [{ text: "SS-214", x: 138, y: 36, color: "marking", scale: 1 }],
      weathering: [[28,43,8,2,"accent"],[116,47,11,2,"accent"],[148,38,5,2,"accent"]], details: [[104,17,5,5,"dark"]],
    },
    {
      colors: { outline: "#050a0d", dark: "#343b3d", mid: "#5c6466", light: "#7f8584", deck: "#9a9d96", lower: "#8d3338", lowerDark: "#5d252a", waterline: "#b34a4a", accent: "#b7b9a6", marking: "#f4f1dd", propeller: "#c4d0d2", white: "#d4d7c8" },
      left: [[27,42],[31,36],[36,31],[42,29],[48,31],[54,36],[60,46],[65,58],[69,76]],
      right: [[27,174],[31,179],[36,182],[42,183],[48,181],[54,176],[60,166],[65,148],[69,112]],
      top: 27, bottom: 61, waterlineY: 44, sternX: 18, deckY: 27, deckStart: 42, deckEnd: 180, slotY: 33,
      slots: [46,62,78,94,110,126,142,158], rails: [],
      tower: [[96,24,28,7],[100,19,20,7],[104,16,12,5]],
      periscopes: [[100,7,2,9],[108,4,2,12],[116,9,2,7]],
      guns: [{ x: 136, y: 23, w: 22, barrel: [147,20,166,16] }],
      torpedo: [168,36], panels: [], stripe: null, antennas: [], propellers: [[24,43]],
      markings: [{ text: "033", x: 104, y: 25, color: "marking", scale: 1 }],
      weathering: [[74,52,12,2,"lowerDark"],[142,49,8,2,"lowerDark"]], details: [],
    },
    {
      colors: { outline: "#050a0d", dark: "#1d2b2c", mid: "#7f9188", light: "#a7b1a1", deck: "#d4d7c8", lower: "#111417", lowerDark: "#050709", waterline: "#111417", accent: "#d4d7c8", marking: "#f4f1dd", propeller: "#c4d0d2", white: "#e2e5d8" },
      left: [[26,50],[30,44],[36,40],[42,39],[48,41],[54,46],[60,56],[64,72]],
      right: [[26,164],[30,168],[36,171],[42,172],[48,170],[54,164],[60,152],[64,116]],
      top: 26, bottom: 58, waterlineY: 34, sternX: 28, deckY: 26, deckStart: 50, deckEnd: 170, slotY: 32,
      slots: [52,66,80,94,108,122,136,150], rails: [[52,12],[142,14]],
      tower: [[94,21,28,8],[98,15,20,8],[102,10,12,6]],
      periscopes: [[102,2,2,8],[110,4,2,6]],
      guns: [{ x: 126, y: 23, w: 24, barrel: [138,20,160,14] }],
      torpedo: [158,34], panels: [], stripe: null,
      antennas: [[108,10,46,19],[108,10,166,19]], propellers: [[34,39]], markings: [],
      weathering: [[112,46,12,2,"lowerDark"],[154,40,7,2,"dark"]], details: [[98,18,5,5,"dark"]],
    },
    {
      colors: { outline: "#050a0d", dark: "#3d4643", mid: "#5c6462", light: "#7f8582", deck: "#a7aaa0", lower: "#6f4438", lowerDark: "#3d2c2a", waterline: "#6f4438", accent: "#8d3d3d", marking: "#c4515a", propeller: "#c4d0d2", white: "#d4d7ca" },
      left: [[32,68],[36,62],[42,59],[48,60],[54,64],[60,74],[64,88]],
      right: [[32,150],[36,154],[42,157],[48,158],[54,154],[60,144],[64,120]],
      top: 32, bottom: 60, waterlineY: 45, sternX: 46, deckY: 32, deckStart: 68, deckEnd: 156, slotY: 37,
      slots: [70,84,98,112,126,140], rails: [],
      tower: [[97,26,26,6],[101,21,18,6],[105,18,10,4]],
      periscopes: [[108,6,2,12],[116,12,2,6]],
      guns: [{ x: 126, y: 29, w: 18, barrel: [137,26,150,21] }],
      torpedo: null, panels: [], stripe: null,
      antennas: [[110,18,64,25],[110,18,154,25]], propellers: [[52,43]],
      markings: [{ text: "M-172", x: 100, y: 27, color: "marking", scale: 1 }],
      weathering: [[82,50,8,2,"lowerDark"],[126,52,10,2,"lowerDark"]], details: [[103,23,5,4,"dark"]],
    },
  ];

  function drawDiveVariant(index) {
    const c = DIVE_VARIANTS[index - 1];
    if (!c || !submarineCtx) return;
    const ctx = submarineCtx;
    ctx.clearRect(0, 0, 192, 72);
    paintVariant(ctx, c.colors, (rect, line) => {
      for (const [x, y] of c.propellers || []) {
        rect(x, y, 2, 5, "propeller");
        rect(x - 2, y + 1, 6, 1, "propeller");
        rect(x - 1, y - 1, 1, 7, "mid");
      }
      rect(c.sternX, c.top + 3, 3, 9, "mid");
      rect(c.sternX - 2, c.top + 6, 8, 2, "light");
      rect(c.sternX, c.bottom - 12, 3, 9, "mid");
      rect(c.sternX - 2, c.bottom - 10, 8, 2, "light");
      rect(c.sternX + 5, c.top + 11, 16, 2, "mid");
      if ((c.propellers || []).length > 1) rect(c.sternX + 5, c.bottom - 13, 16, 2, "mid");
      rect(c.sternX + 13, c.top + 6, 5, c.bottom - c.top - 12, "outline");
      for (let y = c.top; y <= c.bottom; y++) {
        const x0 = variantBoundary(c.left, y);
        const x1 = variantBoundary(c.right, y);
        rect(x0, y, x1 - x0, 1, "outline");
        if (y === c.top || y === c.bottom) continue;
        const surfaceBottom = c.waterlineY || c.bottom;
        const t = (y - c.top) / Math.max(1, surfaceBottom - c.top);
        let color = "dark";
        if (c.waterlineY && y >= c.waterlineY) {
          color = y === c.waterlineY ? "waterline" : (y >= c.bottom - 3 ? "lowerDark" : "lower");
        } else if (t < 0.18) color = "deck";
        else if (t < 0.45) color = "light";
        else if (t < 0.78) color = "mid";
        rect(x0 + 2, y, x1 - x0 - 4, 1, color);
      }
      line(c.deckStart, c.deckY, c.deckEnd, c.deckY, "outline", 4);
      line(c.deckStart, c.deckY, c.deckEnd, c.deckY, "deck", 2);
      for (const x of c.slots) rect(x, c.slotY, 6, 2, "outline");
      for (const [x, w] of c.rails) {
        line(x, c.deckY - 4, x + w, c.deckY - 4, "mid");
        for (let px = x; px <= x + w; px += 6) rect(px, c.deckY - 4, 1, 5, "dark");
      }
      for (const antenna of c.antennas || []) line(antenna[0], antenna[1], antenna[2], antenna[3], "dark", 1);
      c.tower.forEach((part, i) => {
        const [x, y, w, h] = part;
        rect(x, y, w, h, "outline");
        if (w > 4 && h > 4) rect(x + 2, y + 2, w - 4, h - 4, i % 2 === 0 ? "mid" : "light");
      });
      for (const [x, y, w, h] of c.periscopes) rect(x, y, w, h, "light");
      for (const gun of c.guns) {
        rect(gun.x, gun.y, gun.w, 4, "outline");
        rect(gun.x + 2, gun.y, gun.w - 4, 2, "mid");
        rect(gun.x + Math.floor(gun.w / 2) - 3, gun.y - 5, 6, 5, "mid");
        line(gun.barrel[0], gun.barrel[1], gun.barrel[2], gun.barrel[3], "outline", 2);
      }
      if (c.torpedo) {
        const [x, y] = c.torpedo;
        rect(x, y, 10, 6, "mid"); rect(x + 3, y + 2, 5, 2, "outline");
        rect(x, y + 9, 10, 6, "mid"); rect(x + 3, y + 11, 5, 2, "outline");
      }
      for (const [x, y, w, h] of c.panels) {
        rect(x, y, w, h, "accent"); rect(x + 4, y + 1, Math.max(1, w - 8), h - 2, "dark");
      }
      if (c.stripe) rect(c.stripe[0], c.stripe[1], c.stripe[2], c.stripe[3], "accent");
      for (const [x, y, w, h, color] of c.weathering) rect(x, y, w, h, color);
      for (const [x, y, w, h, color] of c.details) rect(x, y, w, h, color);
    });
    for (const marking of c.markings || []) {
      drawPixelText(ctx, marking.text, marking.x, marking.y, c.colors[marking.color] || marking.color, marking.scale || 1);
    }
  }

  const BISMARCK_CONFIG = {
    colors: { outline: "#101214", dark: "#343a3d", mid: "#626b6e", light: "#8d9494", deck: "#747b7d", hull: "#3b3f42", hullDark: "#24282b", lower: "#6b3528", lowerDark: "#3d211c", bootTop: "#17191b", accent: "#8d3d3d", white: "#d4d7d8" },
    hullLeft: 4, hullRight: 178, hullTop: 38, waterline: 50, profile: "standard", underwater: { keelY: 66, bootTop: 2 }, clipperBow: true, funnelRake: 4, railedDeck: true,
    mast: [[142,6,142,28],[134,10,150,10],[136,14,148,14],[70,14,70,38],[64,20,76,20],[66,26,74,26]],
    towers: [[112,24,24,14],[116,16,18,10],[118,8,12,10],[120,2,8,8],[56,28,20,10],[62,22,12,8]], armor: [],
    funnels: [[92,20,14,18]],
    turrets: [
      { x: 24, y: 33, w: 18, h: 6, barrels: [[32,34,12,29],[32,37,12,40]] },
      { x: 42, y: 26, w: 18, h: 6, barrels: [[50,27,28,22],[50,30,28,33]] },
      { x: 132, y: 26, w: 18, h: 6, barrels: [[142,27,164,22],[142,30,164,33]] },
      { x: 150, y: 33, w: 18, h: 6, barrels: [[160,34,180,29],[160,37,180,40]] },
    ],
    secondaryTurrets: [[76,39,9],[90,39,9],[104,39,9]],
    aaGuns: [[18,36,1],[36,34,-1],[54,36,1],[72,34,-1],[88,36,1],[110,34,-1],[128,36,1],[146,34,-1],[164,36,-1],[178,36,-1]],
    boats: [], aircraft: [], flags: [], markings: [],
    details: [[138,6,10,4,"dark"],[140,7,6,1,"light"],[118,12,12,4,"dark"],[122,4,4,3,"light"],[64,24,8,3,"dark"],[16,40,3,2,"outline"],[40,40,3,2,"outline"],[80,40,3,2,"outline"],[120,40,3,2,"outline"],[160,40,3,2,"outline"],[176,40,3,2,"outline"]], ram: false,
  };

  const CRUISE_VARIANTS = [
    {
      colors: { outline: "#0a0f14", dark: "#2d3d4d", mid: "#5d6f7d", light: "#8d9daa", deck: "#27465e", hull: "#3d4d5d", hullDark: "#2c3f50", lower: "#a33b3f", lowerDark: "#6e272d", bootTop: "#10151a", accent: "#8d3d3d", white: "#d4e0e4" },
      hullLeft: 6, hullRight: 186, hullTop: 38, waterline: 50, profile: "standard", underwater: { keelY: 66, bootTop: 2, bulbousBow: 8 },
      mast: [[88,2,88,14],[80,8,96,8],[82,12,94,12],[12,18,30,8]],
      towers: [[64,20,48,18],[74,14,30,8],[84,8,16,8]], armor: [],
      funnels: [[72,25,12,8],[100,25,12,8]],
      turrets: [
        { x: 44, y: 30, w: 20, h: 6, barrels: [[52,31,30,26],[52,33,28,30],[52,35,30,38]] },
        { x: 122, y: 33, w: 20, h: 5, barrels: [[132,33,158,28],[132,35,162,33],[132,37,158,40]] },
        { x: 140, y: 25, w: 20, h: 6, barrels: [[150,26,180,21],[150,28,184,26],[150,30,180,34]] },
      ],
      aaGuns: [[36,36,1],[58,36,-1],[112,36,1],[164,36,-1],[176,36,-1],[48,34,1]],
      boats: [[46,36,10],[102,36,10]], aircraft: [[12,29]], flags: [],
      markings: [{ text: "61", x: 170, y: 41, color: "white", scale: 1 }],
      details: [[84,2,10,4,"dark"],[86,3,6,1,"light"],[10,16,3,20,"mid"],[16,40,3,2,"outline"],[120,40,3,2,"outline"],[172,40,3,2,"outline"],[76,18,20,4,"dark"]], ram: false,
    },
    {
      colors: { outline: "#11100e", dark: "#24282a", mid: "#6f7776", light: "#a5aaa0", deck: "#b5b0a0", hull: "#151619", hullDark: "#0b0d10", lower: "#7d2c32", lowerDark: "#4e1c22", bootTop: "#0d1012", accent: "#a88b4f", white: "#dedcc8" },
      hullLeft: 26, hullRight: 166, hullTop: 38, waterline: 50, profile: "standard", underwater: { keelY: 66, bootTop: 2 }, clipperBow: true, funnelRim: "light",
      mast: [[110,0,110,24],[96,8,124,8],[100,14,120,14],[104,4,116,4],[66,14,66,34],[60,20,72,20]],
      towers: [[92,22,28,16],[100,14,14,8]], armor: [],
      funnels: [[82,24,10,12],[122,24,10,12]],
      turrets: [
        { x: 34, y: 33, w: 16, h: 5, barrels: [[42,33,24,28],[42,36,22,39]] },
        { x: 50, y: 26, w: 16, h: 6, barrels: [[58,27,34,21],[58,30,32,29]] },
        { x: 70, y: 34, w: 14, h: 5, barrels: [[77,34,62,29],[77,37,60,40]] },
        { x: 104, y: 34, w: 14, h: 5, barrels: [[111,34,126,29],[111,37,128,40]] },
        { x: 136, y: 30, w: 18, h: 6, barrels: [[145,31,164,25],[145,34,166,33]] },
      ],
      aaGuns: [[46,36,1],[62,36,-1],[88,36,1],[118,36,-1],[150,36,-1],[158,36,-1]],
      boats: [], aircraft: [], flags: [], markings: [],
      details: [[106,4,8,3,"dark"],[108,5,4,1,"light"],[34,40,3,2,"outline"],[62,40,3,2,"outline"],[130,40,3,2,"outline"],[156,40,3,2,"outline"]], ram: false,
    },
    {
      colors: { outline: "#101214", dark: "#252a2d", mid: "#41484b", light: "#626a6d", deck: "#7a8182", hull: "#2d3336", hullDark: "#171c1f", lower: "#1d2326", lowerDark: "#101416", bootTop: "#101214", accent: "#8a5a40", white: "#d4d7d8" },
      hullLeft: 38, hullRight: 146, hullTop: 44, waterline: 52, profile: "low", underwater: { keelY: 58, bootTop: 1 },
      mast: [[58,14,88,26],[134,14,100,26]], towers: [[112,24,12,8]], armor: [],
      casemate: { top: 28, bottom: 42, left: [[28,66],[32,62],[36,56],[42,50]], right: [[28,122],[32,126],[36,132],[42,138]] },
      funnels: [[88,14,12,16]], turrets: [], aaGuns: [], boats: [], aircraft: [], markings: [],
      flags: [{ x: 58, y: 12, w: 5, h: 3, color: "white", pole: 30 }, { x: 134, y: 12, w: 5, h: 3, color: "accent", pole: 30 }],
      details: [[66,33,6,3,"outline"],[82,35,6,3,"outline"],[100,35,6,3,"outline"],[118,33,6,3,"outline"],[72,41,12,2,"accent"]], ram: true,
    },
    {
      colors: { outline: "#100d0c", dark: "#2d2525", mid: "#55504a", light: "#767068", deck: "#3a2928", hull: "#5d2828", hullDark: "#3d1c1f", lower: "#8a4a3c", lowerDark: "#5d322c", bootTop: "#241d1d", accent: "#5f8b83", signal: "#b34a4a", white: "#d8c7a8" },
      hullLeft: 40, hullRight: 150, hullTop: 46, waterline: 52, profile: "low", underwater: { keelY: 62, bootTop: 2 },
      mast: [], towers: [[130,38,10,8]],
      armor: [[80,28,30,4]], funnels: [[54,34,7,12]],
      turrets: [{ x: 78, y: 32, w: 30, h: 12, barrels: [] }], aaGuns: [], boats: [], aircraft: [], markings: [],
      flags: [{ x: 42, y: 24, w: 5, h: 3, color: "white", pole: 28 }, { x: 92, y: 14, w: 8, h: 2, color: "signal", pole: 20 }, { x: 146, y: 24, w: 5, h: 3, color: "accent", pole: 28 }],
      details: [[88,36,3,5,"outline"],[98,36,3,5,"outline"],[46,45,5,4,"dark"],[136,45,5,4,"dark"],[47,46,3,2,"mid"],[137,46,3,2,"mid"],[133,40,4,2,"dark"],[82,28,26,1,"light"]], ram: false,
    },
  ];

  function drawCruiseConfig(c) {
    if (!c || !submarineCtx) return;
    const ctx = submarineCtx;
    ctx.clearRect(0, 0, 192, 72);
    paintVariant(ctx, c.colors, (rect, line) => {
      const waterline = c.waterline;
      const hullWidth = c.hullRight - c.hullLeft;
      if (c.underwater) {
        const start = waterline + 2;
        const depth = c.underwater.keelY - start;
        for (let y = start; y <= c.underwater.keelY; y++) {
          const t = (y - start) / Math.max(1, depth);
          const inset = Math.round(t * t * Math.min(18, hullWidth * 0.18));
          const width = hullWidth - inset * 2;
          const bulb = c.underwater.bulbousBow ? Math.round(Math.sin(t * Math.PI) * c.underwater.bulbousBow) : 0;
          const color = y < start + (c.underwater.bootTop || 1) ? "bootTop" : (y >= c.underwater.keelY - 2 ? "lowerDark" : "lower");
          if (width + bulb > 0) rect(c.hullLeft + inset, y, width + bulb, 1, color);
        }
      }
      rect(c.hullLeft - 2, waterline, hullWidth + 4, 2, "outline");
      for (let x = c.hullLeft; x < c.hullRight; x += 4) {
        const wave = Math.round(Math.sin(x * 0.15 + frame * 0.1) * 1.5);
        rect(x, waterline + wave, 3, 1, "light");
      }
      for (let y = c.hullTop; y <= waterline; y++) {
        const t = (y - c.hullTop) / (waterline - c.hullTop);
        const inset = Math.round(t * t * Math.min(c.profile === "low" ? 8 : 12, hullWidth / 4));
        const bowInset = c.profile === "standard" && y < c.hullTop + 4 ? Math.round((c.hullTop + 4 - y) * 3) : 0;
        const color = y < c.hullTop + 3 ? "deck" : (y < waterline - 4 ? "hull" : "hullDark");
        const width = hullWidth - inset * 2 - bowInset * 2;
        if (c.clipperBow) {
          const extension = y < c.hullTop + 4 ? (c.hullTop + 4 - y) * 2 : 0;
          const clipperWidth = hullWidth - inset - bowInset + extension;
          if (clipperWidth > 0) rect(c.hullLeft + inset + bowInset, y, clipperWidth, 1, color);
        } else if (width > 0) rect(c.hullLeft + inset + bowInset, y, width, 1, color);
      }
      const deckRight = c.hullRight + (c.clipperBow ? 8 : 0);
      rect(c.hullLeft - 2, c.hullTop, 4, waterline - c.hullTop, "outline");
      rect(deckRight - 2, c.hullTop + 4, 4, waterline - c.hullTop - 4, "outline");
      rect(c.hullLeft + 2, c.hullTop - 2, deckRight - c.hullLeft - 4, 2, "outline");
      rect(c.hullLeft + 4, c.hullTop - 2, deckRight - c.hullLeft - 8, 1, "deck");
      if (c.railedDeck) {
        line(c.hullLeft + 6, c.hullTop - 4, c.hullRight - 6, c.hullTop - 4, "light", 1);
        for (let x = c.hullLeft + 6; x <= c.hullRight - 6; x += 8) rect(x, c.hullTop - 4, 1, 4, "mid");
      }
      for (const mast of c.mast) line(mast[0], mast[1], mast[2], mast[3], "mid", 1);
      if (c.casemate) {
        const armor = c.casemate;
        for (let y = armor.top; y <= armor.bottom; y++) {
          const x0 = variantBoundary(armor.left, y);
          const x1 = variantBoundary(armor.right, y);
          rect(x0, y, x1 - x0, 1, "outline");
          if (y > armor.top && y < armor.bottom) rect(x0 + 2, y, x1 - x0 - 4, 1, y === armor.top + 1 ? "light" : "mid");
        }
        line(armor.left[0][1], armor.top, armor.right[0][1], armor.top, "deck", 2);
      }
      for (const parts of [c.towers, c.armor]) {
        parts.forEach((part, i) => {
          const [x, y, w, h] = part;
          rect(x, y, w, h, "outline");
          if (w > 4 && h > 4) rect(x + 2, y + 2, w - 4, h - 4, i % 2 === 0 ? "mid" : "light");
        });
      }
      for (const [x, y, w, h] of c.funnels) {
        if (c.funnelRake) {
          for (let row = 0; row < h; row++) {
            const offset = Math.round((h - 1 - row) / Math.max(1, h - 1) * c.funnelRake);
            rect(x + offset, y + row, w, 1, row < 2 ? (c.funnelCap || "dark") : "outline");
            if (row >= 2 && row < h - 1) rect(x + offset + 2, y + row, w - 4, 1, "mid");
          }
          if (c.funnelRim) rect(x + c.funnelRake, y, w, 1, c.funnelRim);
        } else {
          rect(x, y, w, h, "outline");
          rect(x + 2, y + 2, w - 4, h - 2, "mid");
          rect(x, y, w, 2, c.funnelCap || "dark");
          if (c.funnelRim) rect(x, y, w, 1, c.funnelRim);
        }
      }
      for (const turret of c.turrets) {
        rect(turret.x, turret.y, turret.w, turret.h, "outline");
        rect(turret.x + 2, turret.y + 2, turret.w - 4, Math.max(1, turret.h - 4), "mid");
        for (const barrel of turret.barrels || []) line(barrel[0], barrel[1], barrel[2], barrel[3], "outline", 2);
      }
      for (const [x, y, w] of c.secondaryTurrets || []) {
        rect(x, y, w, 4, "outline");
        rect(x + 2, y + 1, w - 4, 2, "dark");
        line(x + 3, y + 4, x + 3, y + 7, "outline", 1);
        line(x + w - 3, y + 4, x + w - 3, y + 7, "outline", 1);
      }
      for (const [x, y, direction] of c.aaGuns || []) {
        rect(x, y, 4, 2, "dark");
        line(x + 2, y, x + 2 + direction * 6, y - 2, "outline", 1);
      }
      for (const [x, y, w] of c.boats || []) {
        rect(x, y, w, 3, "outline");
        rect(x + 2, y, w - 4, 1, "light");
      }
      for (const [x, y] of c.aircraft || []) {
        rect(x, y, 18, 3, "dark");
        rect(x + 7, y - 3, 3, 9, "light");
        rect(x + 15, y - 1, 5, 1, "mid");
        rect(x + 2, y + 3, 3, 2, "outline");
      }
      for (const flag of c.flags || []) {
        line(flag.x, flag.y, flag.x, flag.y + flag.pole, "mid", 1);
        rect(flag.x + 1, flag.y, flag.w, flag.h, flag.color);
      }
      for (const [x, y, w, h, color] of c.details) rect(x, y, w, h, color);
      if (c.ram) {
        rect(c.hullRight - 10, waterline - 6, 14, 4, "outline");
        rect(c.hullRight + 2, waterline - 5, 6, 2, "light");
        rect(c.hullRight - 14, waterline - 2, 18, 2, "dark");
      }
    });
    for (const marking of c.markings || []) {
      drawPixelText(ctx, marking.text, marking.x, marking.y, c.colors[marking.color] || marking.color, marking.scale || 1);
    }
  }

  function drawCruiseVariant(index) {
    drawCruiseConfig(CRUISE_VARIANTS[index - 1]);
  }

  function drawDiveSprite() {
    const name = SPRITE_SETS.dive[spriteIndexes.dive];
    if (name === "Yellow Submarine") drawYellowSubmarine();
    else if (name === "Sperm Whale") drawSpermWhale();
    else if (spriteIndexes.dive === 0) drawSubmarine();
    else drawDiveVariant(spriteIndexes.dive);
  }

  function drawCruiseSprite() {
    const name = SPRITE_SETS.cruise[spriteIndexes.cruise];
    if (name === "Rubber Duck") drawRubberDuck();
    else if (name === "Flimsy Raft") drawFlimsyRaft();
    else if (spriteIndexes.cruise === 0) drawShip();
    else drawCruiseVariant(spriteIndexes.cruise);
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
      seaCtx.fillStyle = burst.color || (i % 3 === 0 ? "#e7b85a" : (isCruise ? "#a8d4e0" : "#7fc7d4"));
      const x = Math.round(burst.x);
      const y = Math.round(burst.y);
      const size = burst.life > 8 ? 2 : 1;
      if (burst.shape === "cross") {
        seaCtx.fillRect(x - 1, y, 3, 1);
        seaCtx.fillRect(x, y - 1, 1, 3);
      } else if (burst.shape === "diamond") {
        seaCtx.fillRect(x, y - 2, 1, 1);
        seaCtx.fillRect(x - 1, y - 1, 3, 1);
        seaCtx.fillRect(x - 2, y, 5, 1);
        seaCtx.fillRect(x - 1, y + 1, 3, 1);
        seaCtx.fillRect(x, y + 2, 1, 1);
      } else if (burst.shape === "glitch") {
        seaCtx.fillRect(x, y, 4, 1);
        seaCtx.fillRect(x + 2, y + 2, 3, 1);
        seaCtx.fillRect(x - 1, y + 4, 2, 1);
      } else {
        seaCtx.fillRect(x, y, size, size);
      }
    }
    if (isCruise) {
      drawCruiseSprite();
    } else {
      drawDiveSprite();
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
      burst.vy += burst.gravity;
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

  function getSpriteName() {
    return SPRITE_SETS[mode][spriteIndexes[mode]];
  }

  function cycleSprite() {
    const sprites = SPRITE_SETS[mode];
    spriteIndexes[mode] = (spriteIndexes[mode] + 1) % sprites.length;
    drawScene();
    return getSpriteName();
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

  function burst(count, element, options) {
    if (!seaCtx) return;
    const opts = options || {};
    let cx = width - 40;
    let cy = height * 0.3;
    if (element && element.getBoundingClientRect) {
      const rect = element.getBoundingClientRect();
      const viewWidth = window.innerWidth || width;
      const viewHeight = window.innerHeight || height;
      cx = ((rect.left + rect.width / 2) / viewWidth) * width;
      cy = ((rect.top + rect.height / 2) / viewHeight) * height;
    }
    const requested = Math.max(1, Math.min(30, Math.round(count) || 1));
    const total = reducedMotion ? Math.min(4, requested) : requested;
    const color = typeof opts.color === "string" && /^#[0-9a-f]{6}$/i.test(opts.color) ? opts.color : null;
    const shape = ["square", "cross", "diamond", "glitch"].includes(opts.shape) ? opts.shape : "square";
    const gravity = Number.isFinite(opts.gravity) ? opts.gravity : 0.08;
    for (let i = 0; i < total; i++) {
      bursts.push({
        x: Math.round(cx),
        y: Math.round(cy),
        vx: reducedMotion ? 0 : (random() - 0.5) * 3,
        vy: reducedMotion ? 0 : -0.5 - random() * 2,
        gravity,
        color,
        shape,
        life: reducedMotion ? 1 : 8 + Math.floor(random() * 8),
      });
    }
    if (bursts.length > 240) bursts.splice(0, bursts.length - 240);
    if (reducedMotion) {
      drawScene();
      bursts = [];
    }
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
    spriteIndexes.dive = 0;
    spriteIndexes.cruise = 0;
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

  return { init, setDepth, setMode, getSpriteName, cycleSprite, burst, stop };
})();
