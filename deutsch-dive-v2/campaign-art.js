(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) {
    root.DD = root.DD || {};
    root.DD.campaignArt = api;
  }
})(typeof window !== "undefined" ? window : null, function () {
  const WIDTH = 320;
  const HEIGHT = 144;
  const ILLUSTRATIONS = Object.freeze([
    "ms-gutfrieden",
    "fischkutter",
    "seegras-feld",
    "hafenkeller",
    "atlantis",
    "alte-bruecke",
    "wortfabrik",
    "seegras-muehle",
    "maschinenraum",
    "sprach-observatorium",
    "marianengraben",
  ]);

  function rect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function poly(ctx, points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
    for (const point of points.slice(1)) ctx.lineTo(Math.round(point[0]), Math.round(point[1]));
    ctx.closePath();
    ctx.fill();
  }

  function line(ctx, x0, y0, x1, y1, color, thickness) {
    const size = thickness || 1;
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let index = 0; index <= steps; index++) {
      const amount = index / steps;
      rect(ctx, x0 + (x1 - x0) * amount, y0 + (y1 - y0) * amount, size, size, color);
    }
  }

  function circle(ctx, cx, cy, radius, color) {
    for (let y = -radius; y <= radius; y++) {
      const span = Math.floor(Math.sqrt(radius * radius - y * y));
      rect(ctx, cx - span, cy + y, span * 2 + 1, 1, color);
    }
  }

  function hash(value) {
    let result = 2166136261;
    for (let index = 0; index < value.length; index++) result = Math.imul(result ^ value.charCodeAt(index), 16777619);
    return result >>> 0;
  }

  function paletteFor(depth) {
    if (depth < 200) return {
      sky: ["#3d8fae", "#62b7c8", "#a4d9d5", "#e3e2bd"],
      water: "#1c6377", ground: "#0b3542", line: "#2d5d66", dither: "#d5e5d5",
      sil: "#06131b", mid: "#173642", accent: "#e7b85a",
    };
    if (depth < 1000) return {
      sky: ["#263b60", "#385777", "#58788e", "#8ca5a5"],
      water: "#102f47", ground: "#081e2d", line: "#294b5b", dither: "#8aa5b5",
      sil: "#050e18", mid: "#17303f", accent: "#e7b85a",
    };
    if (depth < 6000) return {
      sky: ["#071a2d", "#0d2940", "#173b50", "#285463"],
      water: "#071a29", ground: "#030e17", line: "#17333f", dither: "#4f7d88",
      sil: "#01070d", mid: "#102c38", accent: "#7fc7d4",
    };
    return {
      sky: ["#02051a", "#071133", "#0d1c42", "#1b2d50"],
      water: "#030719", ground: "#01030c", line: "#17233d", dither: "#686d8d",
      sil: "#01030a", mid: "#111d35", accent: "#c77dff",
    };
  }

  function drawBackground(ctx, palette, key) {
    rect(ctx, 0, 0, WIDTH, HEIGHT, palette.sky[0]);
    rect(ctx, 6, 24, WIDTH - 12, 20, palette.sky[1]);
    rect(ctx, 6, 44, WIDTH - 12, 20, palette.sky[2]);
    rect(ctx, 6, 64, WIDTH - 12, 20, palette.sky[3]);
    rect(ctx, 6, 84, WIDTH - 12, 54, palette.water);
    rect(ctx, 6, 100, WIDTH - 12, 38, palette.ground);
    poly(ctx, [[6, 104], [64, 92], [132, 99], [202, 90], [314, 102], [314, 138], [6, 138]], palette.ground);
    line(ctx, 22, 138, 146, 96, palette.line, 1);
    line(ctx, 298, 138, 174, 96, palette.line, 1);
    line(ctx, 92, 138, 154, 98, palette.line, 1);
    line(ctx, 228, 138, 166, 98, palette.line, 1);
    let seed = hash(key);
    for (let index = 0; index < 30; index++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const x = 10 + seed % 300;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const y = 10 + seed % 112;
      rect(ctx, x, y, index % 4 === 0 ? 2 : 1, 1, index % 3 === 0 ? palette.accent : palette.dither);
    }
  }

  function fish(ctx, x, y, scale, palette) {
    poly(ctx, [[x, y], [x + 12 * scale, y - 5 * scale], [x + 24 * scale, y], [x + 12 * scale, y + 5 * scale]], palette.sil);
    poly(ctx, [[x, y], [x - 8 * scale, y - 6 * scale], [x - 8 * scale, y + 6 * scale]], palette.sil);
    rect(ctx, x + 17 * scale, y - 2 * scale, 2 * scale, 2 * scale, palette.accent);
  }

  function person(ctx, x, y, scale, palette) {
    circle(ctx, x, y - 12 * scale, 3 * scale, palette.sil);
    rect(ctx, x - 3 * scale, y - 8 * scale, 6 * scale, 10 * scale, palette.sil);
    rect(ctx, x - 3 * scale, y - 8 * scale, scale, 10 * scale, palette.mid);
    line(ctx, x - 3 * scale, y - 5 * scale, x - 8 * scale, y + 1 * scale, palette.sil, 2 * scale);
    line(ctx, x + 3 * scale, y - 5 * scale, x + 8 * scale, y - 1 * scale, palette.sil, 2 * scale);
    line(ctx, x - 2 * scale, y + 2 * scale, x - 4 * scale, y + 10 * scale, palette.sil, 2 * scale);
    line(ctx, x + 2 * scale, y + 2 * scale, x + 4 * scale, y + 10 * scale, palette.sil, 2 * scale);
  }

  function crate(ctx, x, y, w, h, palette) {
    rect(ctx, x, y, w, h, palette.sil);
    rect(ctx, x + 2, y + 2, w - 4, 2, palette.mid);
    line(ctx, x + 3, y + 3, x + w - 3, y + h - 3, palette.mid, 1);
    line(ctx, x + w - 3, y + 3, x + 3, y + h - 3, palette.mid, 1);
  }

  function column(ctx, x, y, h, palette, broken) {
    rect(ctx, x - 5, y, 10, 4, palette.sil);
    rect(ctx, x - 3, y + 4, 6, h - 8, palette.sil);
    rect(ctx, x - 5, y + h - 4, 10, 4, palette.sil);
    rect(ctx, x - 2, y + 6, 2, h - 12, palette.mid);
    if (broken) poly(ctx, [[x - 5, y], [x, y - 5], [x + 5, y + 2], [x + 5, y + 4], [x - 5, y + 4]], palette.sil);
  }

  function gear(ctx, cx, cy, radius, palette, paddles) {
    circle(ctx, cx, cy, radius, palette.sil);
    for (let index = 0; index < 8; index++) {
      const angle = index * Math.PI / 4;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (paddles) rect(ctx, x - 4, y - 3, 8, 6, palette.sil);
      else circle(ctx, x, y, 3, palette.sil);
      line(ctx, cx, cy, x, y, palette.mid, 2);
    }
    circle(ctx, cx, cy, Math.max(4, radius - 7), palette.water);
    circle(ctx, cx, cy, 4, palette.accent);
  }

  function drawCargoShip(ctx, p) {
    poly(ctx, [[44, 86], [276, 86], [254, 112], [80, 112], [58, 100]], p.sil);
    rect(ctx, 66, 78, 190, 8, p.sil);
    rect(ctx, 88, 62, 34, 16, p.sil);
    rect(ctx, 126, 66, 34, 12, p.sil);
    rect(ctx, 150, 48, 15, 30, p.sil);
    rect(ctx, 147, 45, 21, 4, p.sil);
    line(ctx, 110, 78, 110, 40, p.sil, 3);
    line(ctx, 110, 44, 140, 58, p.sil, 2);
    line(ctx, 224, 78, 224, 38, p.sil, 4);
    line(ctx, 224, 40, 264, 40, p.sil, 3);
    line(ctx, 254, 40, 254, 66, p.sil, 2);
    crate(ctx, 246, 66, 16, 14, p);
    for (let x = 92; x <= 228; x += 22) rect(ctx, x, 94, 4, 3, p.accent);
    rect(ctx, 42, 114, 238, 3, p.mid);
    fish(ctx, 26, 126, 1, p);
  }

  function drawFishingCutter(ctx, p) {
    poly(ctx, [[80, 88], [240, 88], [218, 110], [104, 110], [90, 100]], p.sil);
    rect(ctx, 128, 66, 54, 22, p.sil);
    poly(ctx, [[122, 66], [138, 56], [176, 56], [188, 66]], p.sil);
    rect(ctx, 140, 72, 10, 8, p.accent);
    rect(ctx, 160, 72, 10, 8, p.accent);
    line(ctx, 164, 56, 164, 30, p.sil, 3);
    line(ctx, 164, 36, 214, 56, p.sil, 2);
    line(ctx, 214, 56, 250, 106, p.mid, 1);
    line(ctx, 214, 56, 182, 106, p.mid, 1);
    line(ctx, 182, 106, 250, 106, p.mid, 2);
    line(ctx, 194, 82, 238, 82, p.mid, 1);
    line(ctx, 188, 94, 246, 94, p.mid, 1);
    circle(ctx, 74, 116, 4, p.accent);
    circle(ctx, 254, 116, 4, p.accent);
    fish(ctx, 36, 126, 1, p);
  }

  function drawSeagrass(ctx, p) {
    for (let index = 0; index < 13; index++) {
      const x = 28 + index * 22;
      const y = 126 - index % 3 * 5;
      line(ctx, x, y, x - 5 + index % 4 * 3, y - 34 - index % 5 * 4, p.sil, 3);
      poly(ctx, [[x - 2, y - 12], [x - 18, y - 28], [x - 16, y - 14], [x - 4, y - 6]], p.sil);
      poly(ctx, [[x, y - 20], [x + 16, y - 38], [x + 12, y - 20], [x + 2, y - 12]], p.mid);
      poly(ctx, [[x - 3, y - 28], [x + 2, y - 46], [x + 5, y - 26]], p.sil);
    }
    fish(ctx, 74, 54, 1, p);
    fish(ctx, 214, 44, 1, p);
    circle(ctx, 164, 116, 9, p.sil);
    for (const side of [-1, 1]) {
      line(ctx, 164 + side * 7, 116, 164 + side * 18, 110, p.sil, 2);
      line(ctx, 164 + side * 7, 120, 164 + side * 20, 124, p.sil, 2);
      circle(ctx, 164 + side * 20, 108, 4, p.sil);
    }
    rect(ctx, 158, 110, 3, 3, p.accent);
    rect(ctx, 168, 110, 3, 3, p.accent);
  }

  function drawCellar(ctx, p) {
    rect(ctx, 38, 28, 244, 84, p.sil);
    rect(ctx, 44, 34, 232, 5, p.mid);
    for (const center of [88, 160, 232]) {
      poly(ctx, [[center - 30, 112], [center - 30, 72], [center - 26, 58], [center - 16, 48], [center, 44], [center + 16, 48], [center + 26, 58], [center + 30, 72], [center + 30, 112]], p.mid);
      poly(ctx, [[center - 21, 112], [center - 21, 76], [center - 17, 64], [center - 9, 56], [center, 53], [center + 9, 56], [center + 17, 64], [center + 21, 76], [center + 21, 112]], p.water);
    }
    for (const x of [48, 124, 196, 272]) rect(ctx, x, 44, 4, 68, p.mid);
    crate(ctx, 74, 88, 28, 24, p);
    crate(ctx, 104, 96, 24, 16, p);
    crate(ctx, 226, 88, 30, 24, p);
    rect(ctx, 6, 112, 308, 26, p.water);
    for (let y = 118; y < 138; y += 8) rect(ctx, 20 + y % 17, y, 250 - y, 2, p.line);
    line(ctx, 160, 6, 160, 26, p.sil, 2);
    circle(ctx, 160, 32, 6, p.accent);
    poly(ctx, [[154, 38], [138, 70], [182, 70], [166, 38]], p.mid);
  }

  function drawAtlantis(ctx, p) {
    rect(ctx, 46, 112, 228, 8, p.sil);
    rect(ctx, 58, 104, 204, 8, p.sil);
    rect(ctx, 70, 96, 180, 8, p.sil);
    for (const x of [84, 116, 148, 180, 212, 244]) column(ctx, x, 56, 40, p, x === 244);
    poly(ctx, [[62, 56], [160, 26], [258, 56]], p.sil);
    poly(ctx, [[90, 52], [160, 34], [230, 52]], p.mid);
    rect(ctx, 148, 42, 24, 10, p.sil);
    column(ctx, 282, 76, 34, p, true);
    column(ctx, 38, 82, 28, p, true);
    for (let y = 122; y < 138; y += 6) rect(ctx, 28 + y % 13, y, 264 - y, 2, p.line);
  }

  function drawBridge(ctx, p) {
    poly(ctx, [[26, 68], [294, 68], [294, 84], [26, 84]], p.sil);
    rect(ctx, 44, 84, 24, 42, p.sil);
    rect(ctx, 252, 84, 24, 42, p.sil);
    poly(ctx, [[68, 126], [68, 108], [82, 88], [110, 88], [126, 108], [126, 126]], p.water);
    poly(ctx, [[194, 126], [194, 108], [208, 88], [236, 88], [252, 108], [252, 126]], p.water);
    rect(ctx, 126, 84, 68, 42, p.sil);
    poly(ctx, [[142, 126], [142, 108], [160, 92], [178, 108], [178, 126]], p.water);
    for (let x = 38; x <= 282; x += 22) rect(ctx, x, 56, 4, 12, p.sil);
    rect(ctx, 30, 54, 260, 4, p.sil);
    rect(ctx, 145, 60, 30, 12, p.mid);
    rect(ctx, 149, 63, 22, 2, p.accent);
  }

  function drawWordFactory(ctx, p) {
    rect(ctx, 58, 66, 204, 54, p.sil);
    poly(ctx, [[58, 66], [86, 46], [86, 66], [122, 46], [122, 66], [158, 46], [158, 66]], p.sil);
    rect(ctx, 78, 30, 18, 38, p.sil);
    rect(ctx, 222, 24, 20, 44, p.sil);
    circle(ctx, 87, 24, 8, p.mid);
    circle(ctx, 232, 16, 10, p.mid);
    gear(ctx, 122, 94, 22, p, false);
    gear(ctx, 192, 94, 28, p, false);
    line(ctx, 36, 124, 284, 124, p.sil, 5);
    for (let x = 48; x < 280; x += 34) rect(ctx, x, 112 - x % 3 * 3, 20, 10, p.mid);
    rect(ctx, 102, 72, 8, 8, p.accent);
    rect(ctx, 214, 72, 8, 8, p.accent);
  }

  function drawSeagrassMill(ctx, p) {
    for (let index = 0; index < 6; index++) {
      const y = 92 + index * 7;
      line(ctx, 18, y + 12, 104, y - 4, p.mid, 2);
      for (let x = 28; x < 100; x += 18) line(ctx, x, y + 4, x + 2, y - 8, p.sil, 2);
    }
    rect(ctx, 120, 54, 92, 60, p.sil);
    poly(ctx, [[108, 54], [166, 28], [224, 54]], p.sil);
    rect(ctx, 154, 82, 22, 32, p.mid);
    rect(ctx, 134, 64, 14, 12, p.accent);
    gear(ctx, 230, 96, 30, p, true);
    person(ctx, 86, 104, 2, p);
    person(ctx, 112, 116, 1, p);
    crate(ctx, 100, 88, 14, 14, p);
    crate(ctx, 258, 112, 18, 14, p);
    rect(ctx, 116, 126, 176, 3, p.line);
  }

  function drawEngineRoom(ctx, p) {
    poly(ctx, [[6, 6], [42, 6], [30, 42], [44, 78], [26, 138], [6, 138]], p.sil);
    poly(ctx, [[314, 6], [278, 6], [290, 42], [276, 78], [294, 138], [314, 138]], p.sil);
    line(ctx, 40, 38, 116, 38, p.sil, 7);
    line(ctx, 116, 38, 116, 70, p.sil, 7);
    line(ctx, 204, 58, 280, 58, p.sil, 7);
    line(ctx, 280, 58, 280, 112, p.sil, 7);
    line(ctx, 40, 38, 116, 38, p.mid, 2);
    line(ctx, 204, 58, 280, 58, p.mid, 2);
    gear(ctx, 160, 84, 36, p, false);
    rect(ctx, 52, 98, 62, 28, p.sil);
    for (let x = 60; x <= 100; x += 10) circle(ctx, x, 108, 2, x % 20 === 0 ? p.accent : p.mid);
    circle(ctx, 238, 92, 12, p.sil);
    circle(ctx, 238, 92, 8, p.mid);
    line(ctx, 238, 92, 244, 86, p.accent, 2);
  }

  function drawObservatory(ctx, p) {
    rect(ctx, 76, 102, 168, 22, p.sil);
    poly(ctx, [[104, 102], [108, 70], [124, 48], [160, 36], [196, 48], [212, 70], [216, 102]], p.sil);
    rect(ctx, 154, 40, 12, 62, p.mid);
    line(ctx, 160, 76, 230, 42, p.sil, 10);
    line(ctx, 230, 42, 250, 32, p.sil, 14);
    line(ctx, 160, 78, 140, 112, p.sil, 4);
    line(ctx, 160, 78, 184, 112, p.sil, 4);
    circle(ctx, 248, 30, 5, p.accent);
    for (const [x, y] of [[52, 42], [70, 66], [256, 70], [272, 48], [42, 88]]) {
      rect(ctx, x, y, 8, 8, p.mid);
      rect(ctx, x + 2, y + 2, 2, 2, p.accent);
    }
    fish(ctx, 34, 124, 1, p);
  }

  function drawMarianaTrench(ctx, p) {
    poly(ctx, [[6, 6], [82, 6], [68, 38], [92, 68], [70, 102], [112, 138], [6, 138]], p.sil);
    poly(ctx, [[314, 6], [238, 6], [252, 38], [228, 68], [250, 102], [208, 138], [314, 138]], p.sil);
    line(ctx, 82, 6, 68, 38, p.mid, 5);
    line(ctx, 68, 38, 92, 68, p.mid, 5);
    line(ctx, 92, 68, 70, 102, p.mid, 5);
    line(ctx, 70, 102, 112, 138, p.mid, 5);
    line(ctx, 238, 6, 252, 38, p.mid, 5);
    line(ctx, 252, 38, 228, 68, p.mid, 5);
    line(ctx, 228, 68, 250, 102, p.mid, 5);
    line(ctx, 250, 102, 208, 138, p.mid, 5);
    line(ctx, 82, 6, 68, 38, p.dither, 1);
    line(ctx, 238, 6, 252, 38, p.dither, 1);
    poly(ctx, [[142, 78], [178, 78], [188, 86], [178, 94], [142, 94], [132, 86]], p.dither);
    rect(ctx, 146, 81, 28, 7, p.sil);
    rect(ctx, 174, 82, 5, 5, p.accent);
    poly(ctx, [[179, 86], [220, 98], [220, 108], [179, 92]], p.mid);
    rect(ctx, 126, 132, 68, 6, p.mid);
    for (let index = 0; index < 12; index++) rect(ctx, 112 + index * 9, 116 + index % 4 * 4, 2, 2, p.dither);
  }

  function drawFallback(ctx, p) {
    poly(ctx, [[70, 92], [250, 92], [224, 116], [96, 116]], p.sil);
    rect(ctx, 124, 66, 72, 26, p.sil);
    line(ctx, 160, 66, 160, 36, p.sil, 3);
    poly(ctx, [[6, 6], [44, 6], [30, 50], [46, 94], [24, 138], [6, 138]], p.sil);
    poly(ctx, [[314, 6], [276, 6], [290, 50], [274, 94], [296, 138], [314, 138]], p.sil);
    fish(ctx, 42, 126, 1, p);
  }

  const SCENES = {
    "ms-gutfrieden": drawCargoShip,
    fischkutter: drawFishingCutter,
    "seegras-feld": drawSeagrass,
    hafenkeller: drawCellar,
    atlantis: drawAtlantis,
    "alte-bruecke": drawBridge,
    wortfabrik: drawWordFactory,
    "seegras-muehle": drawSeagrassMill,
    maschinenraum: drawEngineRoom,
    "sprach-observatorium": drawObservatory,
    marianengraben: drawMarianaTrench,
    wrack: drawFallback,
  };

  function drawFrame(ctx) {
    rect(ctx, 0, 0, WIDTH, 6, "#3b281c");
    rect(ctx, 0, HEIGHT - 6, WIDTH, 6, "#3b281c");
    rect(ctx, 0, 0, 6, HEIGHT, "#3b281c");
    rect(ctx, WIDTH - 6, 0, 6, HEIGHT, "#3b281c");
    rect(ctx, 2, 2, WIDTH - 4, 2, "#c69a5b");
    rect(ctx, 2, HEIGHT - 4, WIDTH - 4, 2, "#c69a5b");
    rect(ctx, 2, 2, 2, HEIGHT - 4, "#c69a5b");
    rect(ctx, WIDTH - 4, 2, 2, HEIGHT - 4, "#c69a5b");
    rect(ctx, 4, 4, WIDTH - 8, 2, "#f0cf8a");
    rect(ctx, 4, HEIGHT - 6, WIDTH - 8, 2, "#f0cf8a");
    rect(ctx, 4, 4, 2, HEIGHT - 8, "#f0cf8a");
    rect(ctx, WIDTH - 6, 4, 2, HEIGHT - 8, "#f0cf8a");
    for (const [x, y] of [[3, 3], [WIDTH - 6, 3], [3, HEIGHT - 6], [WIDTH - 6, HEIGHT - 6]]) rect(ctx, x, y, 3, 3, "#e7b85a");
  }

  function drawSite(canvas, site) {
    if (!canvas || typeof canvas.getContext !== "function") return false;
    if (canvas.width !== WIDTH) canvas.width = WIDTH;
    if (canvas.height !== HEIGHT) canvas.height = HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.imageSmoothingEnabled = false;
    const key = site && (site.illustration || site.id) || "wrack";
    const depth = site && Number.isFinite(site.depthMeters) ? site.depthMeters : 0;
    const palette = paletteFor(depth);
    drawBackground(ctx, palette, key);
    (SCENES[key] || drawFallback)(ctx, palette);
    drawFrame(ctx);
    return true;
  }

  return { WIDTH, HEIGHT, ILLUSTRATIONS, drawSite };
});
