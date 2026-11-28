'use strict';

// ---------- Sky ----------

const skyCanvas = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#4aa8ec');
  grd.addColorStop(1, '#a8dcff');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  return c;
})();

function makeCloud() {
  const w = Math.floor(rand(22, 42)), h = Math.floor(w * 0.45);
  const puffs = Array.from({ length: 5 }, (_, k) => ({ x: (k + 0.5) * w / 5 + rand(-2, 2), y: h * 0.6 + rand(-2, 1), r: rand(h * 0.3, h * 0.55) }));
  return paint(w, h, (x, y) => {
    const d = Math.min(...puffs.map(p => Math.hypot(x - p.x, y - p.y) - p.r));
    if (d > 0) return null;
    return y > h * 0.68 ? '#d4ecfc' : d > -1.2 ? '#eef8ff' : '#ffffff';
  });
}

const clouds = Array.from({ length: 8 }, () => ({ x: rand(-40, W), y: rand(-6, H - 8), speed: rand(3, 8), sprite: makeCloud() }));
let birds = [], birdTimer = rand(2, 5);

function updateSky(dt) {
  for (const c of clouds) {
    c.x += c.speed * dt;
    if (c.x > W + 4) {
      c.x = -c.sprite.width - rand(0, 30);
      c.y = rand(-6, H - 8);
    }
  }
  birdTimer -= dt;
  if (birdTimer <= 0) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    birds.push({ x: dir > 0 ? -14 : W + 14, y: rand(8, H - 8), vx: dir * rand(35, 55), vy: rand(-8, 8), t: rand(0, 1) });
    birdTimer = rand(6, 14);
  }
  for (const b of birds) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.t += dt;
  }
  birds = birds.filter(b => b.x > -20 && b.x < W + 20);
}

function drawSky() {
  ctx.drawImage(skyCanvas, 0, 0);
  for (const c of clouds) ctx.drawImage(c.sprite, Math.round(c.x), Math.round(c.y));
}

function drawBirds() {
  for (const b of birds) {
    const spr = BIRD_FRAMES[Math.floor(b.t * 6) % 2];
    ctx.save();
    ctx.translate(Math.round(b.x), Math.round(b.y));
    if (b.vx < 0) ctx.scale(-1, 1);
    ctx.drawImage(spr, -5, -2);
    ctx.restore();
  }
}

// ---------- Tower ----------

const towerCanvas = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d');
  const rnd = seeded(4242);
  const pickR = arr => arr[Math.floor(rnd() * arr.length)];
  const dot = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const NOTCH = 5;
  const inTower = (x, y) => {
    if (x < TOWER.x0 || x >= TOWER.x1 || y < TOWER.y0 || y >= TOWER.y1) return false;
    const nx = x < TOWER.x0 + NOTCH || x >= TOWER.x1 - NOTCH, ny = y < TOWER.y0 + NOTCH || y >= TOWER.y1 - NOTCH;
    if (!(nx && ny)) return true;
    const cx = x < TOWER.x0 + NOTCH ? x - TOWER.x0 : TOWER.x1 - 1 - x;
    const cy = y < TOWER.y0 + NOTCH ? y - TOWER.y0 : TOWER.y1 - 1 - y;
    return cx >= 3 && cy >= 3 || (cx >= 3 && cy >= 0 && cx + cy >= 6) || (cy >= 3 && cx + cy >= 6);
  };
  const inInner = (x, y) => x >= INNER.x0 && x < INNER.x1 && y >= INNER.y0 && y < INNER.y1;
  const inCrown = (x, y) => inTower(x, y) && !inInner(x, y);

  for (let y = TOWER.y0; y < TOWER.y1; y++) {
    for (let x = TOWER.x0; x < TOWER.x1; x++) {
      if (!inCrown(x, y)) continue;
      if (!inCrown(x - 1, y) || !inCrown(x + 1, y) || !inCrown(x, y - 1) || !inCrown(x, y + 1)) {
        dot(x, y, inInner(x + 1, y) || inInner(x, y + 1) || inInner(x - 1, y) || inInner(x, y - 1) ? '#24060e' : '#2a0812');
        continue;
      }
      const ry = y - TOWER.y0, row = Math.floor(ry / 5), by = ry % 5;
      const bx = (x - TOWER.x0 + row * 5) % 10;
      let col;
      if (by === 0 || bx === 0) col = '#4a1424';
      else if (by === 1 || bx === 1) col = '#b84e60';
      else if (by === 4 || bx === 9) col = '#661c2c';
      else col = rnd() < 0.12 ? '#9a3a4c' : '#86303f';
      const sx = (x - TOWER.x0) / TOWER_SIZE, sy = (y - TOWER.y0) / TOWER_SIZE;
      dot(x, y, mixHex(col, sx + sy < 0.6 ? '#ffd8c8' : '#2a0818', sx + sy < 0.6 ? (0.6 - sx - sy) * 0.25 : (sx + sy - 0.6) * 0.18));
    }
  }

  const clump = (cx, cy) => {
    for (let k = 0; k < 5; k++) {
      const x = Math.round(cx + (rnd() - 0.5) * 9), y = Math.round(cy + (rnd() - 0.5) * 7);
      g.fillStyle = pickR(['#1a6a4a', '#2a8a5e', '#0e4a34']);
      g.fillRect(x, y, 3, 3);
      dot(x, y, '#3aa070');
    }
  };
  for (const [x, y] of [[INNER.x0 + 3, INNER.y0 + 3], [INNER.x1 - 4, INNER.y0 + 3], [INNER.x0 + 3, INNER.y1 - 4], [INNER.x1 - 4, INNER.y1 - 4]]) clump(x, y);
  for (let k = 0; k < 6; k++) {
    const side = Math.floor(rnd() * 4);
    const x = side < 2 ? lerp(INNER.x0 + 20, INNER.x1 - 20, rnd()) : side === 2 ? INNER.x0 - 2 : INNER.x1 + 1;
    const y = side >= 2 ? lerp(INNER.y0 + 20, INNER.y1 - 20, rnd()) : side === 0 ? INNER.y0 - 2 : INNER.y1 + 1;
    clump(x, y);
  }

  for (let k = 0; k < 90; k++) {
    const x = Math.floor(lerp(TOWER.x0 + 2, TOWER.x1 - 3, rnd())), y = Math.floor(lerp(TOWER.y0 + 2, TOWER.y1 - 3, rnd()));
    if (!inCrown(x, y) || !inCrown(x - 1, y + 1) || !inCrown(x + 1, y + 1)) continue;
    const col = pickR(LEAF_COLORS);
    dot(x - 1, y + 1, '#2a7a22');
    dot(x, y, col);
    dot(x + 1, y + 1, '#2a7a22');
    if (rnd() < 0.5) dot(x + 2, y, pickR(LEAF_COLORS));
    if (rnd() < 0.2) dot(x, y - 1, pickR(FLOWER_COLORS));
  }
  return c;
})();

const WALL_SCALE = 120;
const WALL_FALL_SPEED = 22;
const WALL_SPAN = INNER.x1 - INNER.x0;
let wallFall = 0;
const wallCanvas = createCanvas(W, H), wallCtx = wallCanvas.getContext('2d');
const wallImage = wallCtx.createImageData(W, H), wallPix = new Uint32Array(wallImage.data.buffer);
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const WALL_COL = {
  stone: ['#a8c890', '#98b880', '#b4d49a'].map(rgb), highlight: rgb('#c8e4b0'), mortar: rgb('#6a8a58'),
  frame: rgb('#f4f0e4'), glass: rgb('#2a2a48'), zig1: rgb('#ffc848'), zig2: rgb('#f09a20'),
  vine: rgb('#2a7a22'), leaf: LEAF_COLORS.map(rgb), flower: FLOWER_COLORS.map(rgb),
};
const FOG_RGB = rgb(FOG);

const hash2 = (a, b) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const wallMap = (() => {
  const cx = (INNER.x0 + INNER.x1) / 2, cy = (INNER.y0 + INNER.y1) / 2, hr = WALL_SPAN / 2, dMax = hr / (hr - FACE);
  const map = [];
  for (let y = INNER.y0; y < INNER.y1; y++) {
    for (let x = INNER.x0; x < INNER.x1; x++) {
      if (x >= ARENA.x0 && x < ARENA.x1 && y >= ARENA.y0 && y < ARENA.y1) continue;
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, h = Math.max(Math.abs(dx), Math.abs(dy));
      const vertical = Math.abs(dy) >= Math.abs(dx);
      const face = vertical ? (dy < 0 ? 0 : 3) : (dx < 0 ? 1 : 2);
      const d = hr / h;
      const light = [0.72, 0.82, 1.08, 1.0][face] * (h > hr - 3 ? 0.7 : 1) * (Math.abs(Math.abs(dx) - Math.abs(dy)) < 1.2 ? 0.75 : 1);
      map.push({
        i: y * W + x, face, U: ((vertical ? dx : dy) / h + 1) * hr, Y: (d - 1) * WALL_SCALE,
        uSpan: hr / h, ySpan: (hr / Math.max(0.5, h - 0.5) - hr / (h + 0.5)) * WALL_SCALE,
        light, fog: ((d - 1) / (dMax - 1)) ** 1.4 * 0.8,
      });
    }
  }
  return map;
})();

function wallTexel(face, U, Y) {
  const wRow = Math.floor(Y / 44), wy = Y - wRow * 44;
  if (wy > 12 && wy < 30) {
    const du = Math.abs(U - (20 + hash2(face * 31 + 7, wRow) * (WALL_SPAN - 40)));
    if (du < 6 && !(wy < 15 && du > 6 - (wy - 12) * 1.6)) {
      const frame = du > 4.6 || wy < 13.5 || wy > 28.5 || du < 0.7 || Math.abs(wy - 21) < 0.7;
      return frame ? WALL_COL.frame : WALL_COL.glass;
    }
  }
  const zRow = Math.floor((Y + 22) / 44), zy = Y + 22 - zRow * 44;
  const tri = Math.abs((((U % 10) + 10) % 10) - 5) * 0.6;
  if (zy >= 2 + tri && zy < 4.5 + tri) return zy < 3.2 + tri ? WALL_COL.zig1 : WALL_COL.zig2;
  const vcol = Math.floor(U / 3);
  if (hash2(face * 97 + vcol, 1) < 0.07) {
    const seg = Math.floor(Y / 3);
    if (hash2(vcol, seg) < 0.75) return seg % 2 ? WALL_COL.vine : WALL_COL.leaf[Math.floor(hash2(seg, vcol) * 4)];
  }
  const row = Math.floor(Y / 6), ry = Y - row * 6;
  const off = (row % 2) * 6, col = Math.floor((U + off) / 12), bx = U + off - col * 12;
  if (ry < 1 || bx < 1) return WALL_COL.mortar;
  const hb = hash2(row * 13 + face, col);
  if (hb < 0.12 && ry > 3.5) return WALL_COL.leaf[Math.floor(hash2(Math.floor(U), row) * 4)];
  if (hb > 0.96 && ry > 2 && ry < 4 && bx > 4 && bx < 7) return WALL_COL.flower[Math.floor(hb * 1000) % FLOWER_COLORS.length];
  return ry < 2 ? WALL_COL.highlight : WALL_COL.stone[Math.floor(hb * 3)];
}

const WALL_SAMPLES = [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]];

function renderWalls() {
  for (const m of wallMap) {
    let sr = 0, sg = 0, sb = 0;
    for (const [su, sy] of WALL_SAMPLES) {
      const c = wallTexel(m.face, m.U + su * m.uSpan, m.Y + wallFall + sy * m.ySpan);
      sr += c[0];
      sg += c[1];
      sb += c[2];
    }
    const k = m.light / WALL_SAMPLES.length;
    const r = lerp(Math.min(255, sr * k), FOG_RGB[0], m.fog) | 0;
    const g = lerp(Math.min(255, sg * k), FOG_RGB[1], m.fog) | 0;
    const b = lerp(Math.min(255, sb * k), FOG_RGB[2], m.fog) | 0;
    wallPix[m.i] = 0xff000000 | (b << 16) | (g << 8) | r;
  }
  wallCtx.putImageData(wallImage, 0, 0);
  ctx.drawImage(wallCanvas, 0, 0);
}

// ---------- Fog ----------

const fogBase = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d');
  const grd = g.createRadialGradient(ACX, ACY, 4, ACX, ACY, AHW * 1.1);
  grd.addColorStop(0, '#9a68b0');
  grd.addColorStop(0.55, '#dca8d0');
  grd.addColorStop(1, '#f8dcea');
  g.fillStyle = grd;
  g.fillRect(ARENA.x0, ARENA.y0, ARENA.x1 - ARENA.x0, ARENA.y1 - ARENA.y0);
  return c;
})();

const FOG_TONES = ['#ffffff', '#f8d8ea', '#e0aad0', '#b884b8'];

function makeFogCloud() {
  const w = Math.floor(rand(16, 30)), h = Math.floor(w * rand(0.45, 0.6));
  const puffs = Array.from({ length: 4 + Math.floor(rand(0, 3)) }, () => ({ x: rand(w * 0.2, w * 0.8), y: rand(h * 0.4, h * 0.65), r: rand(h * 0.25, h * 0.5) }));
  return paint(w, h, (x, y) => {
    const d = Math.min(...puffs.map(p => Math.hypot(x + 0.5 - p.x, (y + 0.5 - p.y) * 1.3) - p.r));
    if (d > 0) return null;
    return FOG_TONES[Math.min(3, Math.floor((y / h + (d > -1.5 ? 0.25 : 0)) * 3.2))];
  });
}

const fogCloudSprites = Array.from({ length: 6 }, makeFogCloud);
const newWisp = d => ({ a: rand(0, Math.PI * 2), r: rand(0.05, 0.95), d: d ?? rand(0.6, 4), sprite: pick(fogCloudSprites), spin: rand(-0.15, 0.15), seed: rand(0, 10) });
const wisps = Array.from({ length: 18 }, () => newWisp());
const newMote = d => ({ a: rand(0, Math.PI * 2), r: rand(0.1, 1), d: d ?? rand(0.6, 4), color: pick([...FLOWER_COLORS, ...LEAF_COLORS, '#ffffff']), spark: Math.random() < 0.3, seed: rand(0, 10) });
const motes = Array.from({ length: 26 }, () => newMote());

function updateFog(dt) {
  wallFall += dt * WALL_FALL_SPEED;
  for (let k = 0; k < wisps.length; k++) {
    wisps[k].d -= dt * FALL_SPEED * 0.6;
    wisps[k].a += dt * wisps[k].spin;
    if (wisps[k].d < 0.6) wisps[k] = newWisp(4);
  }
  for (let k = 0; k < motes.length; k++) {
    motes[k].d -= dt * FALL_SPEED * 1.3;
    if (motes[k].d < 0.6) motes[k] = newMote(4);
  }
}

function clipArena() {
  ctx.save();
  ctx.beginPath();
  ctx.rect(ARENA.x0, ARENA.y0, ARENA.x1 - ARENA.x0, ARENA.y1 - ARENA.y0);
  ctx.clip();
}

function drawWisps(near) {
  for (const w of wisps) {
    if ((w.d < 1.3) !== near) continue;
    const x = ACX + Math.cos(w.a) * w.r * AHW / w.d * 1.3 + Math.sin(globalTime * 0.9 + w.seed) * 2 / w.d;
    const y = ACY + Math.sin(w.a) * w.r * AHH / w.d * 1.3 + Math.cos(globalTime * 0.7 + w.seed) / w.d;
    const s = 1.6 / w.d * (1 + Math.sin(globalTime * 1.3 + w.seed) * 0.05);
    const sw = Math.round(w.sprite.width * s), sh = Math.round(w.sprite.height * s);
    ctx.globalAlpha = clamp((4 - w.d) / 1.5, 0, 1) * clamp((w.d - 0.6) / 0.4, 0, 1) * (near ? 0.35 : 0.85);
    ctx.drawImage(w.sprite, Math.round(x - sw / 2), Math.round(y - sh / 2), sw, sh);
  }
  ctx.globalAlpha = 1;
}

function drawFogBack() {
  clipArena();
  ctx.drawImage(fogBase, 0, 0);
  drawWisps(false);
  for (const m of motes) {
    const x = ACX + Math.cos(m.a) * m.r * AHW / m.d, y = ACY + Math.sin(m.a) * m.r * AHH / m.d;
    ctx.globalAlpha = clamp((4 - m.d) / 1.5, 0, 1);
    if (m.spark) {
      drawGlow(x, y, m.color, 6 / m.d + 2, 0.5 + Math.sin(globalTime * 8 + m.seed) * 0.3);
      px(x, y, '#ffffff');
    } else {
      ctx.fillStyle = m.color;
      const s = m.d < 1.5 ? 2 : 1;
      ctx.fillRect(Math.round(x), Math.round(y), s, s);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawFogFront() {
  clipArena();
  drawWisps(true);
  ctx.restore();
}
