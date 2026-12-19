window.DD = window.DD || {};

window.DD.graphics = (function () {
  const ZONE_LIMITS = [200, 1000, 4000, 6000, 11000];
  const PALETTES = [
    { top: "#164b5d", bottom: "#082337", dither: "#1d5363", ray: "rgba(151,213,216,0.12)", floor: "#07171d", creature: ["#07141b", "#2f6f78", "#83b6b3", "#e7b85a"] },
    { top: "#102f49", bottom: "#071a30", dither: "#173c52", ray: "rgba(102,174,190,0.07)", floor: "#08151d", creature: ["#050d18", "#285369", "#5d96a3", "#e7b85a"] },
    { top: "#091a30", bottom: "#030b18", dither: "#0b1d30", ray: "rgba(70,130,160,0.025)", floor: "#050d13", creature: ["#02060d", "#173a50", "#4f8b96", "#e7b85a"] },
    { top: "#0b1226", bottom: "#030611", dither: "#0d1426", ray: "rgba(70,100,140,0.015)", floor: "#0b1018", creature: ["#03050c", "#292d4b", "#686d8d", "#c77dff"] },
    { top: "#050911", bottom: "#010307", dither: "#081019", ray: "rgba(60,90,110,0)", floor: "#0b141a", creature: ["#020407", "#1d3138", "#4f7d78", "#7ef0c1"] },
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
    "U": ["101", "101", "101", "101", "111"],
    "-": ["000", "000", "111", "000", "000"],
    "9": ["111", "101", "111", "001", "111"],
    "6": ["011", "100", "111", "101", "111"],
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
    for (let i = 0; i < ZONE_LIMITS.length; i++) {
      if (depth <= ZONE_LIMITS[i]) return i;
    }
    return ZONE_LIMITS.length - 1;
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

  function createCreatures(force) {
    const zone = zoneIndex();
    if (!force && zone === creatureZone) return;
    creatureZone = zone;
    const counts = [3, 2, 1, 2, 1];
    creatures = [];
    for (let i = 0; i < counts[zone]; i++) {
      const direction = random() > 0.25 ? 1 : -1;
      creatures.push({
        x: random() * width,
        y: 18 + random() * Math.max(20, height - 70),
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

  function drawPixelText(ctx, text, x, y, color) {
    ctx.fillStyle = color;
    for (let i = 0; i < text.length; i++) {
      const glyph = FONT[text[i]];
      if (!glyph) continue;
      for (let row = 0; row < glyph.length; row++) {
        for (let col = 0; col < glyph[row].length; col++) {
          if (glyph[row][col] === "1") ctx.fillRect(x + i * 4 + col, y + row, 1, 1);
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
      deck: "#66767a",
      lower: "#3b3b35",
      lowerDark: "#242a28",
      cyan: "#7fc7d4",
      white: "#c4d0d2",
    };
    function rect(x, y, w, h, color) {
      ctx.fillStyle = colors[color] || color;
      ctx.fillRect(x, y, w, h);
    }
    ctx.clearRect(0, 0, 96, 36);
    if (frame % 2 === 0) {
      rect(1, 16, 2, 10, "mid");
      rect(0, 19, 5, 2, "light");
    } else {
      rect(2, 15, 1, 12, "mid");
      rect(0, 18, 5, 1, "light");
      rect(0, 24, 5, 1, "light");
    }
    rect(6, 22, 3, 10, "outline");
    rect(8, 25, 6, 3, "outline");
    rect(7, 23, 1, 7, "mid");
    rect(11, 16, 12, 2, "outline");
    rect(8, 14, 8, 2, "mid");
    rect(13, 12, 66, 2, "outline");
    rect(8, 14, 78, 2, "outline");
    rect(5, 16, 86, 8, "outline");
    rect(8, 24, 80, 4, "outline");
    rect(15, 28, 64, 2, "outline");
    rect(25, 30, 44, 2, "outline");
    rect(91, 17, 4, 6, "outline");
    rect(14, 14, 66, 2, "mid");
    rect(9, 16, 80, 3, "light");
    rect(7, 19, 84, 3, "mid");
    rect(9, 22, 80, 4, "lower");
    rect(13, 26, 72, 2, "lowerDark");
    rect(20, 28, 56, 2, "lowerDark");
    rect(92, 18, 3, 4, "mid");
    rect(95, 19, 1, 2, "light");
    rect(18, 12, 60, 2, "deck");
    rect(78, 13, 10, 1, "deck");
    rect(16, 15, 50, 1, "white");
    rect(12, 25, 70, 1, "outline");
    rect(38, 4, 22, 11, "outline");
    rect(41, 2, 16, 2, "outline");
    rect(40, 6, 18, 8, "mid");
    rect(43, 4, 12, 2, "light");
    rect(41, 7, 4, 6, "dark");
    rect(51, 5, 5, 4, "light");
    rect(36, 14, 26, 2, "outline");
    rect(45, 0, 2, 4, "outline");
    rect(47, 0, 4, 1, "mid");
    rect(54, 1, 2, 4, "outline");
    rect(54, 1, 4, 1, "mid");
    rect(36, 5, 2, 9, "mid");
    rect(60, 5, 2, 9, "mid");
    rect(36, 5, 26, 1, "light");
    rect(66, 9, 8, 3, "outline");
    rect(68, 7, 5, 2, "mid");
    rect(72, 7, 12, 1, "outline");
    rect(83, 6, 2, 2, "outline");
    rect(66, 12, 2, 3, "dark");
    rect(78, 23, 13, 2, "outline");
    rect(85, 21, 7, 2, "mid");
    rect(19, 17, 2, 2, "cyan");
    rect(25, 17, 2, 2, "cyan");
    rect(73, 17, 2, 2, "cyan");
    rect(79, 17, 2, 2, "cyan");
    drawPixelText(ctx, "U-96", 43, 8, colors.white);
  }

  function drawMinimap() {
    if (!minimapCtx || !minimap) return;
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

  function drawScene() {
    if (!seaCtx || !background) return;
    const zone = zoneIndex();
    const palette = PALETTES[zone];
    seaCtx.imageSmoothingEnabled = false;
    seaCtx.drawImage(background, 0, 0);
    const creatureColors = { d: palette.creature[0], m: palette.creature[1], l: palette.creature[2], a: palette.creature[3] };
    for (const creature of creatures) {
      const bob = reducedMotion ? 0 : (Math.floor(frame / 4 + creature.phase) % 2) * 2;
      drawSprite(seaCtx, CREATURE_SPRITES[zone], creature.x, creature.y + bob, creatureColors, 1);
    }
    for (const particle of particles) {
      seaCtx.fillStyle = zone < 2 ? "#6ea8b5" : "#53717d";
      seaCtx.fillRect(Math.round(particle.x), Math.round(particle.y), particle.size, particle.size);
      if (particle.size > 1) {
        seaCtx.fillStyle = "#b4d5d8";
        seaCtx.fillRect(Math.round(particle.x), Math.round(particle.y), 1, 1);
      }
    }
    for (let i = 0; i < bursts.length; i++) {
      const burst = bursts[i];
      seaCtx.fillStyle = i % 3 === 0 ? "#e7b85a" : "#7fc7d4";
      const size = burst.life > 8 ? 2 : 1;
      seaCtx.fillRect(Math.round(burst.x), Math.round(burst.y), size, size);
    }
    drawSubmarine();
    drawMinimap();
  }

  function update() {
    frame++;
    const zone = zoneIndex();
    for (const particle of particles) {
      if (zone >= 3) {
        particle.y += particle.speed * 0.35;
        if (particle.y > height + 3) particle.y = -3;
      } else {
        particle.y -= particle.speed;
        if (particle.y < -3) particle.y = height + 3;
      }
      if (frame % 4 === 0) particle.x += particle.drift;
      if (particle.x < -2) particle.x = width + 2;
      if (particle.x > width + 2) particle.x = -2;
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

  return { init, setDepth, burst, stop };
})();
