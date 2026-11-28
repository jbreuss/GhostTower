'use strict';

// ---------- Sprites ----------

function spriteFromRows(rows, palette) {
  const c = createCanvas(rows[0].length, rows.length);
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = palette[row[x]];
      if (col) {
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  });
  return c;
}

function paint(w, h, fn) {
  const c = createCanvas(w, h), g = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const col = fn(x, y);
      if (col) {
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  return c;
}

function paintCircle(r, fn) {
  return paint(r * 2 + 1, r * 2 + 1, (x, y) => {
    const dx = x - r, dy = y - r, d = Math.hypot(dx, dy);
    return d <= r + 0.3 ? fn(dx, dy, d) : null;
  });
}

const lightOf = (dx, dy, r) => (-dx - dy) / (Math.SQRT2 * r);

function silhouette(sprite, color) {
  const c = createCanvas(sprite.width, sprite.height);
  const g = c.getContext('2d');
  g.drawImage(sprite, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

const HEART_ROWS = ['.HH.HH.', 'HLHHHHH', 'HHHHHHH', '.HHHHH.', '..HHH..', '...H...'];
const heartFull = STYLE.map(st => spriteFromRows(HEART_ROWS, { H: st.body, L: '#ffffff' }));
const heartEmpty = spriteFromRows(HEART_ROWS, { H: '#4a3644', L: '#4a3644' });

const BIRD_FRAMES = [
  ['WWD.....DWW', '...WWGWW...', '.....G.....', '.....O.....'],
  ['...........', '.DWWWGWWWD.', '.W...G...W.', '.....O.....'],
].map(rows => spriteFromRows(rows, { W: '#ffffff', D: '#7a8a9a', G: '#d8dce4', O: '#ffa030' }));

const vignette = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d');
  const grd = g.createRadialGradient(W / 2, H / 2, 90, W / 2, H / 2, 200);
  grd.addColorStop(0, 'rgba(0,0,0,0)');
  grd.addColorStop(1, 'rgba(0,20,40,0.3)');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  return c;
})();

// ---------- Pixel font (3x5) ----------

const FONT = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010',
  8: '111101111101111', 9: '111101111001110',
  '!': '010010010000010', '.': '000000000000010', ':': '000010000010000', '-': '000000111000000',
  '/': '001001010100100', '+': '000010111010000', ',': '000000000010100', '?': '110001010000010',
};

const textWidth = (str, s) => (str.length * 4 - 1) * s;

function drawTextRaw(str, x, y, s, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < str.length; i++) {
    const g = FONT[str[i]];
    if (!g) continue;
    for (let p = 0; p < 15; p++) {
      if (g[p] === '1') ctx.fillRect(x + (i * 4 + p % 3) * s, y + Math.floor(p / 3) * s, s, s);
    }
  }
}

function drawText(str, x, y, s = 1, color = '#ffffff', align = 'left', shadow = '#000000') {
  if (align === 'center') x -= textWidth(str, s) / 2;
  else if (align === 'right') x -= textWidth(str, s);
  x = Math.round(x);
  y = Math.round(y);
  if (shadow) drawTextRaw(str, x + Math.max(1, s >> 1), y + Math.max(1, s >> 1), s, shadow);
  drawTextRaw(str, x, y, s, color);
}

// ---------- Drawing helpers ----------

function px(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}

function pixelLine(x0, y0, x1, y1, color) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = color;
  for (;;) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

function drawSpriteCentered(sprite, cx, cy, scale = 1, alpha = 1) {
  const w = Math.round(sprite.width * scale), h = Math.round(sprite.height * scale);
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h);
  ctx.globalAlpha = 1;
}

const blurCanvas = createCanvas(1, 1);
const blurCtx = blurCanvas.getContext('2d');

function drawBlurred(sprite, cx, cy, scale, blur, alpha) {
  const dw = Math.max(1, Math.round(sprite.width * scale)), dh = Math.max(1, Math.round(sprite.height * scale));
  blurCanvas.width = Math.max(1, Math.round(dw / blur));
  blurCanvas.height = Math.max(1, Math.round(dh / blur));
  blurCtx.imageSmoothingEnabled = true;
  blurCtx.drawImage(sprite, 0, 0, blurCanvas.width, blurCanvas.height);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(blurCanvas, Math.round(cx - dw / 2), Math.round(cy - dh / 2), dw, dh);
  ctx.restore();
}

const glowCache = new Map();

function glowSprite(color, r) {
  const key = color + r;
  let c = glowCache.get(key);
  if (c) return c;
  c = createCanvas(r * 2, r * 2);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, hexA(color, 1));
  grd.addColorStop(0.35, hexA(color, 0.35));
  grd.addColorStop(1, hexA(color, 0));
  g.fillStyle = grd;
  g.fillRect(0, 0, r * 2, r * 2);
  glowCache.set(key, c);
  return c;
}

function drawGlow(x, y, color, r, alpha = 1) {
  r = Math.max(2, Math.round(r));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(glowSprite(color, r), Math.round(x - r), Math.round(y - r));
  ctx.restore();
}

function drawFlower(x, y, color, big) {
  x = Math.round(x);
  y = Math.round(y);
  if (big) {
    ctx.fillStyle = color;
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillRect(x, y - 1, 1, 3);
    px(x, y, '#fff27a');
  } else {
    px(x, y, color);
  }
}

const GHOST_ROWS = [
  '......KK....',
  '.....KKK....',
  '.....KDRK...',
  '....KRWRK...',
  '...KRWWRK...',
  '..KRWWWWRK..',
  '.KRWWWPWWRK.',
  'KRWWWWWWWWRK',
  'KRWWRWWWWWRK',
  'KRWWWWWWPWRK',
  'KRRWWWWWWRRK',
  '.KRRWWWWRRK.',
  '..KRRRRRRK..',
  '...KKKKKK...',
];
const GHOST_PIVOT_X = 6, GHOST_PIVOT_Y = 8.5, GHOST_ROTATIONS = 32, GHOST_CANVAS = 22;

function makeGhostRotations(palette) {
  const base = spriteFromRows(GHOST_ROWS, palette);
  return Array.from({ length: GHOST_ROTATIONS }, (_, k) => {
    const c = createCanvas(GHOST_CANVAS, GHOST_CANVAS), g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.translate(GHOST_CANVAS / 2, GHOST_CANVAS / 2);
    g.rotate(k / GHOST_ROTATIONS * Math.PI * 2);
    g.drawImage(base, -GHOST_PIVOT_X, -GHOST_PIVOT_Y);
    return c;
  });
}

const ghostRotations = STYLE.map(st => ({
  normal: makeGhostRotations({ K: '#14060a', D: st.dark, R: st.body, W: '#ffffff', P: st.light }),
  white: makeGhostRotations({ K: '#ffffff', D: '#ffffff', R: '#ffffff', W: '#ffffff', P: '#ffffff' }),
  dead: makeGhostRotations({ K: '#14060a', D: '#2a1018', R: st.dark, W: '#4a3a40', P: '#3a2a30' }),
}));

function drawGhostShape(i, x, y, ang, tail, dead, white) {
  const outline = white ? '#ffffff' : '#14060a';
  for (let k = tail.length - 1; k >= 0; k--) disk(tail[k].x, tail[k].y, TAIL_RADII[k] + 1, outline);
  for (let k = tail.length - 1; k >= 0; k--) {
    disk(tail[k].x, tail[k].y, TAIL_RADII[k], k === 0 && !white ? (dead ? '#2a1018' : STYLE[i].dark) : outline);
  }
  const turns = (ang - Math.PI / 2) / (Math.PI * 2) * GHOST_ROTATIONS;
  const idx = ((Math.round(turns) % GHOST_ROTATIONS) + GHOST_ROTATIONS) % GHOST_ROTATIONS;
  const set = ghostRotations[i][white ? 'white' : dead ? 'dead' : 'normal'];
  ctx.drawImage(set[idx], Math.round(x) - GHOST_CANVAS / 2, Math.round(y) - GHOST_CANVAS / 2);
}

function drawBanner(cx, y0, w, len, color, dir = 1) {
  w = Math.max(2, Math.round(w));
  len = Math.max(2, Math.round(len));
  const x0 = Math.round(cx - w / 2);
  for (let i = 0; i < len; i++) {
    const f = i / len, y = Math.round(y0 + dir * i);
    const notch = f > 0.78 ? Math.round(w * (f - 0.78) * 2.2) : 0;
    const a = Math.floor((w - notch) / 2);
    ctx.fillStyle = i === 0 ? '#5a3a14' : color;
    if (notch > 0) {
      ctx.fillRect(x0, y, a, 1);
      ctx.fillRect(x0 + w - a, y, a, 1);
    } else {
      ctx.fillRect(x0, y, w, 1);
    }
    if (i > 0 && a > 0) {
      ctx.fillStyle = '#ffc040';
      ctx.fillRect(x0, y, 1, 1);
      ctx.fillRect(x0 + w - 1, y, 1, 1);
    }
  }
  const es = Math.max(1, Math.round(w / 4));
  ctx.fillStyle = '#ffe060';
  ctx.fillRect(Math.round(cx - es / 2), Math.round(y0 + dir * len * 0.4 - es / 2), es, es);
}

function drawTorch(x, y, k, seed) {
  const flicker = Math.sin(globalTime * 20 + seed * 3) * 0.5 + 0.5;
  drawGlow(x, y, '#ff9a30', (32 + flicker * 6) * k, 0.7);
  const fw = Math.max(1, Math.round(3 * k)), fh = Math.max(1, Math.round(5 * k));
  ctx.fillStyle = '#3a2410';
  ctx.fillRect(Math.round(x - fw / 2), Math.round(y + fh / 2), fw, Math.max(1, Math.round(fh * 0.6)));
  ctx.fillStyle = flicker > 0.5 ? '#ff8a20' : '#ffb030';
  ctx.fillRect(Math.round(x - fw / 2), Math.round(y - fh / 2), fw, fh);
  if (fw > 1) {
    ctx.fillStyle = '#fff4a0';
    ctx.fillRect(Math.round(x - fw / 4), Math.round(y - fh / 6), Math.max(1, fw >> 1), Math.max(1, fh >> 1));
  }
}

function drawHangingVine(x, y0, len, seed, flower) {
  let vx = x;
  for (let i = 0; i < len; i++) {
    const sway = Math.sin(i * 0.12 + globalTime * 1.6 + seed) * (i / len) * 3;
    vx = x + sway;
    const y = y0 + i;
    px(vx, y, '#2a7a22');
    if (i % 3 === 0) {
      const s = (i / 3) % 2 ? 1 : -1;
      px(vx + s, y, '#7ae03a');
      px(vx + s * 2, y - 1, '#c8ff6a');
    }
  }
  if (flower) {
    drawGlow(vx, y0 + len, flower, 9, 0.6);
    drawFlower(vx, y0 + len, flower, true);
  }
}

function drawShroomCluster(x, y, color) {
  drawGlow(x, y - 4, color, 20, 0.7);
  [[-4, 3], [0, 5], [4, 2]].forEach(([dx, h]) => {
    ctx.fillStyle = '#f8f0e0';
    ctx.fillRect(x + dx, y - h, 1, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + dx - 2, y - h - 2, 5, 2);
    px(x + dx - 1, y - h - 2, '#ffffff');
  });
}
