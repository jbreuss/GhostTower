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

const hash2 = (a, b) => {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const LIGHT_DIR = [0.6, 0.8];
const ROOF_TILE = '#c84a32', ROOF_RIDGE = '#d8c8a0';

function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map(v => clamp(Math.round(v * f), 0, 255)).join(',')})`;
}

function towerPoint(ang, m) {
  const dx = Math.cos(ang), dy = Math.sin(ang), k = m / towerMetric(dx, dy);
  return [ACX + dx * k, ACY + dy * k];
}

const U_SCALE = (() => {
  const k = Math.round(2 * Math.PI * 1.25 * R_IN / 12);
  return k * 12 / (2 * Math.PI);
})();
const angleU = (dx, dy) => (Math.atan2(dy, dx) + Math.PI) * U_SCALE;

const towerShadow = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = 'rgba(20,40,90,0.28)';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) if (towerMetric(x + 0.5 - ACX, y + 0.5 - ACY) < R_OUT) g.fillRect(x, y, 1, 1);
  }
  return c;
})();

const towerCanvas = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d'), rnd = seeded(77);
  const dot = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - ACX, dy = y + 0.5 - ACY, m = towerMetric(dx, dy);
      if (m < R_IN || m >= R_OUT) continue;
      const t = m - R_IN, [nx, ny] = towerNormal(dx, dy);
      const sun = 0.86 + 0.24 * (-nx * LIGHT_DIR[0] - ny * LIGHT_DIR[1]);
      let col;
      if (t < 1 || m >= R_OUT - 1) col = '#2a0a0a';
      else if (t < 3) col = shadeHex(ROOF_RIDGE, sun * (t < 2 ? 1.1 : 0.85));
      else if (m >= R_OUT - 2.5) col = shadeHex('#5a1a10', sun);
      else {
        const row = Math.floor((t - 3) / 4), ry = t - 3 - row * 4, U = angleU(dx, dy) * (m / R_IN);
        const tu = (U + (row % 2) * 3) % 6;
        const vary = 0.92 + hash2(row, Math.floor((U + (row % 2) * 3) / 6)) * 0.16;
        col = shadeHex(ROOF_TILE, sun * (ry < 1 ? 1.18 : ry > 3 ? 0.62 : 1) * (tu < 0.8 ? 0.72 : 1) * vary);
      }
      dot(x, y, col);
    }
  }
  for (let k = 0; k < 50; k++) {
    const [x, y] = towerPoint(rnd() * Math.PI * 2, R_IN + 5 + rnd() * (ROOF - 8));
    dot(Math.round(x) - 1, Math.round(y) + 1, '#1a0a10');
    dot(Math.round(x), Math.round(y), '#1a0a10');
    dot(Math.round(x) + 1, Math.round(y) + 1, '#1a0a10');
  }
  for (const ang of [-3 * Math.PI / 4, -Math.PI / 4, Math.PI / 4, 3 * Math.PI / 4]) {
    const [x, y] = towerPoint(ang, R_IN + ROOF * 0.5), r = 15;
    g.fillStyle = 'rgba(20,10,30,0.35)';
    for (let yy = -r; yy <= r; yy++) {
      for (let xx = -r; xx <= r; xx++) if (Math.hypot(xx, yy) <= r) g.fillRect(Math.round(x + xx + 2), Math.round(y + yy + 3), 1, 1);
    }
    for (let yy = -r; yy <= r; yy++) {
      for (let xx = -r; xx <= r; xx++) {
        const d = Math.hypot(xx, yy);
        if (d > r) continue;
        if (d > r - 1) {
          dot(Math.round(x + xx), Math.round(y + yy), '#2a0a0a');
          continue;
        }
        const a = Math.atan2(yy, xx), sun = 0.8 + 0.35 * (-Math.cos(a) * LIGHT_DIR[0] - Math.sin(a) * LIGHT_DIR[1]);
        const ring = Math.floor(d / 3), seam = ((a + ring * 0.3) * 8 / Math.PI) % 1 < 0.15;
        dot(Math.round(x + xx), Math.round(y + yy), shadeHex(ROOF_TILE, sun * (seam ? 0.7 : 1) * (d % 3 < 0.8 ? 1.15 : 1)));
      }
    }
    g.fillStyle = '#2a1808';
    g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
    g.fillStyle = '#ffd060';
    g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
  }
  return c;
})();

const WALL_SCALE = 120;
const WALL_FALL_SPEED = 22;
const WALL_DMAX = R_IN / R_ARENA;
let wallFall = 0;
const wallCanvas = createCanvas(W, H), wallCtx = wallCanvas.getContext('2d');
const wallImage = wallCtx.createImageData(W, H), wallPix = new Uint32Array(wallImage.data.buffer);
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const WALL_COL = {
  stone: ['#a8c890', '#98b880', '#b4d49a'].map(rgb), highlight: rgb('#c8e4b0'), mortar: rgb('#6a8a58'),
  winOutline: rgb('#2a2a3a'), pane: rgb('#b8d4ee'), paneHi: rgb('#eef6ff'), slit: rgb('#1a1a24'),
  zig1: rgb('#ffd060'), zig2: rgb('#f09a20'), zig3: rgb('#b86a10'), gold: rgb('#ffd060'),
  frieze: rgb('#7a9a68'), rosette: rgb('#efe6cc'), rosetteCore: rgb('#d07a30'), leaf: LEAF_COLORS.map(rgb),
};
const FOG_RGB = rgb(FOG);

const wallMap = (() => {
  const map = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - ACX, dy = y + 0.5 - ACY, m = towerMetric(dx, dy);
      if (m < R_ARENA || m >= R_IN) continue;
      const d = R_IN / m, [nx, ny] = towerNormal(dx, dy);
      map.push({
        i: y * W + x, U: angleU(dx, dy), Y: (d - 1) * WALL_SCALE,
        ySpan: (R_IN / Math.max(0.5, m - 0.5) - R_IN / (m + 0.5)) * WALL_SCALE,
        light: (0.9 + 0.2 * (nx * LIGHT_DIR[0] + ny * LIGHT_DIR[1])) * (m > R_IN - 3 ? 0.7 : 1),
        fog: ((d - 1) / (WALL_DMAX - 1)) ** 1.4 * 0.8,
      });
    }
  }
  return map;
})();

function windowTexel(U, Y) {
  const row = Math.floor(Y / 48), wy = Y - row * 48;
  if (wy < 12 || wy > 32) return null;
  const off = (row % 2) * 35, s = Math.floor((U + off) / 70);
  if (hash2(row, s) > 0.8) return null;
  const du = Math.abs(U + off - (s * 70 + 35));
  if (hash2(s, row + 5) < 0.4) {
    if (du > 1.6 || wy < 14 || wy > 30) return null;
    return du > 0.8 ? WALL_COL.winOutline : WALL_COL.slit;
  }
  if (du > 6) return null;
  if (wy < 18 && Math.hypot(du, wy - 18) > 6) return null;
  if (du > 5 || wy > 31 || (wy < 18 && Math.hypot(du, wy - 18) > 5)) return WALL_COL.winOutline;
  if (row % 2 === 0 ? du < 0.7 || Math.abs(wy - 23) < 0.7 : Math.abs(wy - 21) < 0.7 || Math.abs(wy - 26) < 0.7) return WALL_COL.winOutline;
  return wy < 20 ? WALL_COL.paneHi : WALL_COL.pane;
}

function friezeTexel(U, Y) {
  const r = Math.floor((Y + 24) / 48), zy = Y + 24 - r * 48;
  if (zy < 0 || zy >= 10) return null;
  const tri = Math.abs((((U % 12) + 12) % 12) - 6) * 0.42;
  if (zy >= 2 + tri && zy < 6 + tri) {
    const f = (zy - 2 - tri) / 4;
    return f < 0.34 ? WALL_COL.zig1 : f < 0.67 ? WALL_COL.zig2 : WALL_COL.zig3;
  }
  if ((zy < 1.5 || zy > 8.5) && ((U % 6) + 6) % 6 < 1.5) return WALL_COL.gold;
  const rd = Math.hypot((((U % 36) + 36) % 36) - 18, zy - 5);
  if (rd < 1.2) return WALL_COL.rosetteCore;
  if (rd < 2.6) return WALL_COL.rosette;
  return WALL_COL.frieze;
}

function brickTexel(U, Y) {
  const row = Math.floor(Y / 6), ry = Y - row * 6;
  const off = (row % 2) * 6, col = Math.floor((U + off) / 12), bx = U + off - col * 12;
  if (ry < 1 || bx < 1) return WALL_COL.mortar;
  const hb = hash2(row * 13, col);
  if (hb < 0.1 && ry > 3.5) return WALL_COL.leaf[Math.floor(hash2(Math.floor(U), row) * 4)];
  return ry < 2 ? WALL_COL.highlight : WALL_COL.stone[Math.floor(hb * 3)];
}

const wallTexel = (U, Y) => windowTexel(U, Y) || friezeTexel(U, Y) || brickTexel(U, Y);
const WALL_SAMPLES = [-0.25, 0.25];

const TORCH_SPRITE = spriteFromRows(['.YY.', 'YOOY', 'OOOO', '.OO.', '.BB.', 'BBBB'], { Y: '#fff4a0', O: '#ff8a20', B: '#3a2410' });
const WALL_TORCHES = [{ u: 0.33, period: 96, phase: 30 }, { u: 0.83, period: 96, phase: 78 }];

function drawWallTorches() {
  const span = 2 * Math.PI * U_SCALE, yMax = (WALL_DMAX - 1) * WALL_SCALE;
  for (const t of WALL_TORCHES) {
    for (let rep = 0; rep < 4; rep++) {
      const ang = ((t.u + rep * 0.25) % 1) * span / U_SCALE - Math.PI;
      for (let rel = ((t.phase + rep * 23 - wallFall) % t.period + t.period) % t.period; rel < yMax; rel += t.period) {
        const depth = 1 + rel / WALL_SCALE, [x, y] = towerPoint(ang, R_IN / depth);
        const scale = 1.3 / depth, fade = ((depth - 1) / (WALL_DMAX - 1)) ** 1.4 * 0.8;
        const w = Math.max(1, Math.round(TORCH_SPRITE.width * scale)), h = Math.max(1, Math.round(TORCH_SPRITE.height * scale));
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        ctx.rotate(ang + Math.PI / 2);
        ctx.globalAlpha = 1 - fade;
        ctx.drawImage(TORCH_SPRITE, -Math.round(w / 2), 2, w, h);
        ctx.restore();
        const flicker = 0.85 + Math.sin(globalTime * 20 + rel) * 0.15;
        const lx = x - Math.cos(ang) * (h / 2 + 2), ly = y - Math.sin(ang) * (h / 2 + 2);
        drawGlow(lx, ly, '#ff9030', (14 / depth + 4) * flicker, 0.6 * (1 - fade));
        addLight(lx, ly, 60 / depth * flicker, '#ffa040', 0.85 * (1 - fade));
      }
    }
  }
}

function renderWalls() {
  for (const m of wallMap) {
    let sr = 0, sg = 0, sb = 0;
    for (const sy of WALL_SAMPLES) {
      const c = wallTexel(m.U, m.Y + wallFall + sy * m.ySpan);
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
  drawWallTorches();
}

// ---------- Fog ----------

const fogBase = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d');
  const grd = g.createRadialGradient(ACX, ACY, 4, ACX, ACY, R_ARENA * 1.1);
  grd.addColorStop(0, '#9a68b0');
  grd.addColorStop(0.55, '#dca8d0');
  grd.addColorStop(1, '#f8dcea');
  g.fillStyle = grd;
  g.fillRect(ACX - R_ARENA, ACY - R_ARENA, R_ARENA * 2, R_ARENA * 2);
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

const ARENA_PATH = (() => {
  const p = new Path2D(), r = R_ARENA, c = r / TOWER_CHAMFER - r;
  [[r, -c], [r, c], [c, r], [-c, r], [-r, c], [-r, -c], [-c, -r], [c, -r]].forEach(([x, y], k) => {
    if (k) p.lineTo(ACX + x, ACY + y);
    else p.moveTo(ACX + x, ACY + y);
  });
  p.closePath();
  return p;
})();

function clipArena() {
  ctx.save();
  ctx.clip(ARENA_PATH);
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
