'use strict';

// ---------- Object sprites ----------

function addCracks(sprite, color, r) {
  const g = sprite.getContext('2d'), m = sprite.width / 2;
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = color;
  for (let k = 0; k < 2; k++) {
    let x = m + rand(-r / 2, r / 2), y = m + rand(-r / 2, r / 2);
    for (let s = 0; s < r * 0.7; s++) {
      g.fillRect(x | 0, y | 0, 1, 1);
      x += rand(-1, 1);
      y += rand(0, 1);
    }
  }
}

function overgrow(sprite, amount) {
  const g = sprite.getContext('2d');
  g.globalCompositeOperation = 'source-atop';
  for (let k = 0; k < amount; k++) {
    let x = rand(0, sprite.width), y = rand(0, sprite.height);
    const steps = rand(6, 16);
    for (let s = 0; s < steps; s++) {
      g.fillStyle = pick(LEAF_COLORS);
      g.fillRect(x | 0, y | 0, 1, 1);
      if (Math.random() < 0.4) g.fillRect((x + pick([-1, 1])) | 0, y | 0, 1, 1);
      x += rand(-1.2, 1.2);
      y += rand(-1.2, 1.2);
    }
    if (Math.random() < 0.6) {
      g.fillStyle = pick(FLOWER_COLORS);
      g.fillRect(x | 0, y | 0, 1, 1);
    }
  }
}

const LEAF_TEAL = ['#1a8a6a', '#2ab08a', '#0e5a44'];

function makeRock(r = Math.floor(rand(6, 12))) {
  const bumps = Array.from({ length: 9 }, () => rand(-0.9, 0.9));
  const pal = ['#3a2e34', '#6e5e64', '#9a8a88', '#cbb8a8'];
  const moss = Math.random() < 0.75;
  const sprite = paintCircle(r + 1, (dx, dy, d) => {
    const seg = Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 9) % 9;
    const R = r + bumps[seg];
    if (d > R) return null;
    if (d > R - 1) return pal[0];
    const s = lightOf(dx, dy, r) + rand(-0.15, 0.15);
    if (moss && s > 0.2 && Math.random() < 0.6) {
      if (Math.random() < 0.06) return pick(FLOWER_COLORS);
      return pick(LEAF_COLORS);
    }
    return pal[s > 0.35 ? 3 : s > -0.25 ? 2 : 1];
  });
  addCracks(sprite, pal[0], r);
  return { shape: 'circle', r, sprite, chip: moss ? '#7ae03a' : '#cbb8a8' };
}

function makeRockCluster() {
  return Array.from({ length: 3 }, (_, k) => {
    const a = k * Math.PI * 2 / 3 + rand(-0.4, 0.4);
    return Object.assign(makeRock(Math.floor(rand(5, 8))), { ox: Math.cos(a) * 16, oy: Math.sin(a) * 12 });
  });
}

function makeBeam() {
  const len = Math.floor(rand(34, 60)), horiz = Math.random() < 0.6;
  const w = horiz ? len : 8, h = horiz ? 8 : len, T = 8;
  const grain = Array.from({ length: T }, () => ({ on: Math.random() < 0.5, off: Math.floor(rand(0, 11)) }));
  const sprite = paint(w, h, (x, y) => {
    const u = horiz ? x : y, v = horiz ? y : x;
    if (v === 0 || v === T - 1 || u === 0 || u === len - 1) return '#3e2410';
    if ((u === 3 || u === len - 4) && v === T >> 1) return '#e0e0e8';
    if (v === 1) return '#d89a5a';
    if (v === T - 2) return '#7a4a20';
    if (grain[v].on && (u + grain[v].off) % 11 < 5) return '#9a6434';
    return '#b47a40';
  });
  overgrow(sprite, 3);
  return { shape: 'rect', w, h, sprite, chip: '#d89a5a' };
}

function makeCrate() {
  const s = Math.floor(rand(13, 19));
  const sprite = paint(s, s, (x, y) => {
    if (x === 0 || y === 0 || x === s - 1 || y === s - 1) return '#3a220c';
    if ((x === 1 || x === s - 2) && (y === 1 || y === s - 2)) return '#e0e0e8';
    if (x < 3 || y < 3 || x > s - 4 || y > s - 4) return x < 2 || y < 2 ? '#e0a060' : '#8a5a2a';
    if (Math.abs(x - y) < 1.2 || Math.abs(x + y - (s - 1)) < 1.2) return '#c88a4a';
    if (Math.abs(x - y) < 2 || Math.abs(x + y - (s - 1)) < 2) return '#5e3a1a';
    return y % 4 === 0 ? '#7a5028' : '#a06e38';
  });
  overgrow(sprite, 2);
  return { shape: 'rect', w: s, h: s, sprite, chip: '#e0a060' };
}

function makeColumn() {
  const L = Math.floor(rand(36, 54)), T = 12, horiz = Math.random() < 0.6;
  const jagA = Array.from({ length: T }, () => Math.floor(rand(0, 3)));
  const jagB = Array.from({ length: T }, () => Math.floor(rand(0, 3)));
  const sprite = paint(horiz ? L : T, horiz ? T : L, (x, y) => {
    const u = horiz ? x : y, v = horiz ? y : x;
    if (u < jagA[v] || u > L - 1 - jagB[v]) return null;
    if (v === 0 || v === T - 1 || u === jagA[v] || u === L - 1 - jagB[v]) return '#3e3a38';
    if (v === 1) return '#fff8e8';
    if (v === T - 2) return '#7a746a';
    if (v % 3 === 0) return '#9a948a';
    return v < T / 2 ? '#e0d8c8' : '#c0b8a8';
  });
  overgrow(sprite, 6);
  return { shape: 'rect', w: horiz ? L : T, h: horiz ? T : L, sprite, chip: '#e0d8c8' };
}

function makeBell() {
  const r = Math.floor(rand(8, 11));
  const pal = ['#7a5418', '#c89430', '#f0c050', '#fff0a0'];
  const sprite = paintCircle(r, (dx, dy, d) => {
    if (d > r - 0.6) return '#3a2408';
    if (Math.abs(d - (r - 2)) < 0.5) return '#8a6020';
    if (d < 1.6) return '#2a1808';
    const s = lightOf(dx, dy, r);
    return pal[s > 0.55 ? 3 : s > 0.1 ? 2 : s > -0.4 ? 1 : 0];
  });
  return { shape: 'circle', r, sprite, chip: '#ffd060', glow: [{ dx: 0, dy: 0, r: r + 8, color: '#ffc040', a: 0.35 }] };
}

function makeChandelier() {
  const r = Math.floor(rand(11, 14));
  const candles = Array.from({ length: 6 }, (_, k) => ({
    x: Math.round(Math.cos(k * Math.PI / 3) * (r - 2)),
    y: Math.round(Math.sin(k * Math.PI / 3) * (r - 2)),
  }));
  const sprite = paintCircle(r, (dx, dy, d) => {
    for (const c of candles) {
      if (Math.abs(dx - c.x) <= 1 && Math.abs(dy - c.y) <= 1) return dx === c.x && dy === c.y ? '#fff0b0' : '#f8ecd0';
    }
    const ring = Math.abs(d - (r - 2)) < 1.1;
    const spoke = d < r - 2 && Math.min(Math.abs(dx), Math.abs(dy)) < 0.8;
    if (ring || spoke || d < 2.2) return lightOf(dx, dy, r) > 0.2 ? '#a0a0b0' : '#4a4a58';
    return null;
  });
  return {
    shape: 'circle', r: r - 1, sprite, chip: '#fff0b0',
    glow: candles.map(c => ({ dx: c.x, dy: c.y, r: 10, color: '#ffb040', a: 0.8, flicker: true })),
  };
}

const HERALDRY = [['#e02a3a', '#fff0c8'], ['#2a6aff', '#ffd040'], ['#2ac04a', '#ffffff'], ['#a03aff', '#ffd040']];

function makeShield() {
  const r = Math.floor(rand(8, 11));
  const [c1, c2] = pick(HERALDRY);
  const split = Math.random() < 0.5;
  const sprite = paintCircle(r, (dx, dy, d) => {
    if (d > r - 0.6) return '#3a2808';
    if (d > r - 2) return lightOf(dx, dy, r) > 0 ? '#ffd870' : '#c09038';
    if (d < 2.2) return lightOf(dx, dy, 2) > 0 ? '#ffffff' : '#b0b8c8';
    if (split) return dx < 0 ? c1 : c2;
    return (dx < 0) !== (dy < 0) ? c1 : c2;
  });
  return { shape: 'circle', r, sprite, chip: '#ffd870' };
}

function makeSpikeball() {
  const core = 5, R = 8;
  const pal = ['#2a2a34', '#555564', '#8a8a9a', '#d0d0e0'];
  const sprite = paintCircle(R, (dx, dy, d) => {
    if (d <= core) {
      if (d > core - 0.8) return pal[0];
      const s = lightOf(dx, dy, core);
      return pal[s > 0.4 ? 3 : s > -0.2 ? 2 : 1];
    }
    const a = Math.atan2(dy, dx), near = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
    if (Math.abs(Math.sin(a - near)) * d < (R - d) * 0.45 + 0.3) return lightOf(dx, dy, R) > 0 ? '#e0e0f0' : '#6a6a7a';
    return null;
  });
  return { shape: 'circle', r: 6, sprite, chip: '#e0e0f0', drift: true };
}

function makeChest() {
  const w = 20, h = 14;
  const sprite = paint(w, h, (x, y) => {
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return '#3a200c';
    if (x >= 8 && x <= 11 && y >= 5 && y <= 8) return (x === 9 || x === 10) && y === 7 ? '#2a1808' : '#ffd860';
    if (x === 3 || x === 4 || x === w - 4 || x === w - 5) return y === 1 ? '#fff8c0' : '#f0b840';
    if (y === 5) return '#5a3418';
    if (y === 1) return '#e0a060';
    if (y < 5) return '#b47a40';
    return x % 5 === 0 ? '#7a5028' : '#9a6434';
  });
  overgrow(sprite, 1);
  return { shape: 'rect', w, h, sprite, chip: '#ffd860', glow: [{ dx: 0, dy: 0, r: 14, color: '#ffd060', a: 0.3 }] };
}

function makeCauldron() {
  const r = Math.floor(rand(9, 12));
  const bubbles = Array.from({ length: 4 }, () => [Math.round(rand(-r / 2, r / 2)), Math.round(rand(-r / 2, r / 2))]);
  const sprite = paintCircle(r, (dx, dy, d) => {
    if (d > r - 0.6) return '#16161e';
    if (d > r - 2.2) return lightOf(dx, dy, r) > 0.1 ? '#9a9aaa' : '#4a4a58';
    if (bubbles.some(([bx, by]) => Math.abs(dx - bx) + Math.abs(dy - by) <= 1)) return '#e0ffc8';
    if (d > r - 3.2) return '#2a9a3a';
    return lightOf(dx, dy, r) > 0.3 ? '#9aff7a' : '#4ad850';
  });
  return {
    shape: 'circle', r, sprite, chip: '#9aff7a',
    glow: [{ dx: 0, dy: 0, r: r + 14, color: '#40ff60', a: 0.45, flicker: true }],
  };
}

function makeBush() {
  const r = Math.floor(rand(8, 12));
  const bumps = Array.from({ length: 12 }, () => rand(-1.5, 1));
  const flowers = Array.from({ length: Math.floor(rand(3, 7)) }, () =>
    [Math.round(rand(-r * 0.7, r * 0.7)), Math.round(rand(-r * 0.7, r * 0.7))]);
  const fc = pick(FLOWER_COLORS);
  const sprite = paintCircle(r + 1, (dx, dy, d) => {
    const seg = Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 12) % 12;
    const R = r + bumps[seg];
    if (d > R) return null;
    for (const [fx, fy] of flowers) {
      if (dx === fx && dy === fy) return '#fff27a';
      if (Math.abs(dx - fx) + Math.abs(dy - fy) === 1) return fc;
    }
    if (d > R - 1) return '#1e4a18';
    const s = lightOf(dx, dy, r) + rand(-0.3, 0.3);
    return s > 0.45 ? '#c8ff6a' : s > 0.05 ? '#7ae03a' : s > -0.4 ? '#3fa82a' : '#2a7a22';
  });
  return {
    shape: 'circle', r, sprite, chip: '#8af04a',
    glow: flowers.slice(0, 2).map(([x, y]) => ({ dx: x, dy: y, r: 7, color: fc, a: 0.6 })),
  };
}

function makeBloom() {
  const r = Math.floor(rand(10, 13));
  const [c1, c2] = pick([['#ff5ab4', '#ffc0e8'], ['#c07aff', '#ecd8ff'], ['#ff8a3a', '#ffe0a0'], ['#5af0ff', '#d8fcff']]);
  const petals = 6 + Math.floor(rand(0, 3));
  const rot = rand(0, Math.PI);
  const sprite = paintCircle(r, (dx, dy, d) => {
    if (d < 2.5) return d < 1.2 ? '#ffffff' : '#ffe04a';
    if (d < 3.5) return '#f0a020';
    const a = Math.atan2(dy, dx) + rot;
    const edge = r * (0.55 + 0.45 * Math.abs(Math.cos(a * petals / 2)));
    if (d > edge) return null;
    if (d > edge - 1) return '#4a1a3a';
    return d < edge * 0.6 ? c1 : (lightOf(dx, dy, r) > 0 ? c2 : c1);
  });
  return {
    shape: 'circle', r: r - 2, sprite, chip: c1,
    glow: [{ dx: 0, dy: 0, r: r + 12, color: c1, a: 0.5, flicker: true }],
  };
}

// ---------- Detailed objects ----------

const objHash = (x, y, s) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const pickH = (arr, v) => arr[Math.floor(v * arr.length) % arr.length];

function drawLeaves(g, spots) {
  for (const [x, y, k] of spots) {
    g.fillStyle = '#0a2a20';
    g.fillRect(x - 1, y - 1, 4, 4);
    g.fillStyle = LEAF_TEAL[k % 3];
    g.fillRect(x, y, 2, 2);
    g.fillStyle = '#6ae0b0';
    g.fillRect(x, y, 1, 1);
  }
}

function fineCracks(spr, col, n, seed) {
  const g = spr.getContext('2d'), R = seeded(seed), m = spr.width / 2;
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = col;
  for (let k = 0; k < n; k++) {
    let x = m + (R() - 0.5) * m, y = m + (R() - 0.5) * m;
    for (let s = 0; s < 7; s++) {
      g.fillRect(x | 0, y | 0, 1, 1);
      x += R() * 2 - 1;
      y += R() * 1.6 - 0.4;
    }
  }
  g.restore();
}

const newSeed = () => Math.floor(rand(1, 1e6));

function makeStoneChunk(seed = newSeed()) {
  const R = seeded(seed), r = 11, lumps = Array.from({ length: 7 }, () => R() * 2 - 1);
  const shapeR = a => r + lumps[Math.floor((a + Math.PI) / (Math.PI * 2) * 7) % 7] * 1.5 + Math.sin(a * 3 + seed) * 0.7;
  const PAL = ['#3e3a4c', '#5a5468', '#7a7488', '#9a94a8', '#c4bed0'];
  const sz = r * 2 + 6, m = sz / 2;
  const spr = paint(sz, sz, (x, y) => {
    const dx = x + 0.5 - m, dy = y + 0.5 - m, d = Math.hypot(dx, dy), rr = shapeR(Math.atan2(dy, dx));
    if (d > rr) return null;
    const lit = (-dx * 0.6 - dy * 0.8) / r;
    let l = lit + (objHash(x >> 1, y >> 1, seed) - 0.5) * 0.4;
    if (d > rr - 1.3) l += lit > 0 ? 0.45 : -0.35;
    if (lit > 0.35 && objHash(x, y, seed + 9) < 0.5) return pickH(['#2a8a6a', '#3aaa7a', '#6ad0a0'], objHash(x, y, 3));
    return PAL[clamp(Math.floor((l + 1) / 2 * 5), 0, 4)];
  });
  fineCracks(spr, '#2a2636', 3, seed);
  drawLeaves(spr.getContext('2d'), [[m + 7, m + 4, 0], [m + 9, m + 1, 1], [m + 5, m + 7, 2], [m + 8, m + 7, 1]]);
  return { shape: 'circle', r: 10, sprite: withOutline(spr), chip: '#c4bed0' };
}

function makeWoodChunk(seed = newSeed()) {
  const R = seeded(seed), w = 30, h = 14;
  const jagL = Array.from({ length: h }, () => Math.floor(R() * 5)), jagR = Array.from({ length: h }, () => Math.floor(R() * 5));
  const knot = [8 + R() * 14, 4 + R() * 6];
  const spr = paint(w, h, (x, y) => {
    if (x < jagL[y] || x >= w - jagR[y]) return null;
    if (x === jagL[y] || x === w - jagR[y] - 1) return '#f4d890';
    if (y >= h - 2) return objHash(x, y, seed) < 0.5 ? '#4a2e14' : '#5e3a1a';
    const kd = Math.hypot((x - knot[0]) * 0.8, y - knot[1]);
    if (kd < 1.2) return '#7a5420';
    if (kd < 2.2) return '#5a3a12';
    let g = Math.sin(y * 1.5 + Math.sin(x * 0.22 + seed) * 1.6 + kd * 0.4) + (objHash(x, y, seed) - 0.5) * 0.4;
    g += y < 2 ? 1.2 : y > h - 5 ? -0.6 : 0;
    return ['#6a4614', '#94682a', '#b88a3c', '#d8aa50', '#f0c868'][clamp(Math.floor((g + 1.4) / 2.8 * 5), 0, 4)];
  });
  drawLeaves(spr.getContext('2d'), [[w - 8, 0, 0], [w - 5, 2, 1], [w - 10, 2, 2], [w - 6, -1, 1]]);
  return { shape: 'rect', w: 26, h: 12, sprite: withOutline(spr), chip: '#f0c868' };
}

function makeBrickChunk(seed = newSeed()) {
  const R = seeded(seed), w = 26, h = 19;
  const bites = Array.from({ length: 4 }, () => [R() < 0.5 ? R() * 6 : w - R() * 6, R() < 0.5 ? R() * 5 : h - R() * 5, 3 + R() * 3]);
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !bites.some(([bx, by, br]) => Math.hypot(x - bx, y - by) < br);
  const spr = paint(w, h, (x, y) => {
    if (!inside(x, y)) return null;
    const row = Math.floor(y / 5), ry = y % 5, bx = (x + (row % 2) * 5) % 10;
    if (ry === 4 || bx === 9) return '#4a1424';
    if (!inside(x + 1, y) || !inside(x, y + 1)) return '#5a1a2a';
    if (ry === 0 || bx === 0) return '#c25e70';
    if (y < 3 && objHash(x, y, seed) < 0.45) return pickH(['#3fa82a', '#7ae03a', '#c8ff6a'], objHash(x, 1, seed));
    return pickH(['#86303f', '#9a3a4c', '#7a2a38'], objHash(Math.floor((x + (row % 2) * 5) / 10), row, seed));
  });
  const g = spr.getContext('2d');
  for (let k = 0; k < 6; k++) {
    const x = Math.floor(R() * w);
    if (!inside(x, 1)) continue;
    g.fillStyle = '#2a7a22';
    g.fillRect(x, 0, 1, 2);
    g.fillStyle = '#7ae03a';
    g.fillRect(x + (k % 2 ? 1 : -1), 0, 1, 1);
  }
  return { shape: 'rect', w: 24, h: 17, sprite: withOutline(spr), chip: '#c25e70' };
}

function makeMossRock(seed = newSeed()) {
  const r = 10, sz = r * 2 + 4, m = sz / 2;
  const MOSS = ['#4a7a30', '#6a9a38', '#9ac040', '#c8d848', '#e8f070'];
  const STONE = ['#4a4250', '#625a6a', '#7e7686'];
  const spr = paint(sz, sz, (x, y) => {
    const dx = x + 0.5 - m, dy = y + 0.5 - m, d = Math.hypot(dx, dy) / (r + Math.sin(Math.atan2(dy, dx) * 4 + seed) * 0.6);
    if (d > 1) return null;
    const lit = (-dx * 0.6 - dy * 0.8) / r, n = objHash(x >> 1, y >> 1, seed) - 0.5;
    if (lit + n * 0.5 > -0.25) {
      if (objHash(x, y, seed + 5) < 0.04) return pickH(['#ffffff', '#ff8ac8', '#fff27a'], objHash(y, x, 2));
      return MOSS[clamp(Math.floor((lit + n * 0.3 + 1) / 2 * 5 + (d > 0.85 && lit > 0 ? 1 : 0)), 0, 4)];
    }
    return STONE[clamp(Math.floor((lit + 1.2) * 1.6), 0, 2)];
  });
  return { shape: 'circle', r: 9, sprite: withOutline(spr), chip: '#c8d848' };
}

function makeCrystalChunk(seed = newSeed()) {
  const R = seeded(seed), sz = 28, m = sz / 2;
  const C = R() < 0.5 ? ['#ff6ae0', '#ffc0f4', '#b03aa0'] : ['#5af0ff', '#c8fcff', '#2a9ac8'];
  const shards = Array.from({ length: 4 }, (_, k) => ({ a: -Math.PI / 2 + (k - 1.5) * 0.55 + (R() - 0.5) * 0.2, len: 8 + R() * 5, w: 2.4 + R() }));
  const spr = paint(sz, sz, (x, y) => {
    const dx = x + 0.5 - m, dy = y + 0.5 - m;
    for (const s of shards) {
      const along = dx * Math.cos(s.a) + dy * Math.sin(s.a), perp = -dx * Math.sin(s.a) + dy * Math.cos(s.a);
      const lim = s.w * (1 - Math.max(0, along - s.len * 0.6) / (s.len * 0.4));
      if (along > 0 && along < s.len && Math.abs(perp) < lim) return perp < -0.3 ? C[1] : perp > lim - 1 ? C[2] : C[0];
    }
    if (Math.hypot(dx, dy - 4) < 8 + Math.sin(Math.atan2(dy, dx) * 5 + seed)) {
      const l = (-dx * 0.6 - (dy - 4) * 0.8) / 8 + (objHash(x, y, seed) - 0.5) * 0.4;
      return ['#2e2a3e', '#433c58', '#5c5478', '#7a7298'][clamp(Math.floor((l + 1) * 2), 0, 3)];
    }
    return null;
  });
  return { shape: 'circle', r: 9, sprite: withOutline(spr), chip: C[0], glow: [{ dx: 1, dy: -4, r: 16, color: C[0], a: 0.6, flicker: true }] };
}

function makeStumpChunk(seed = newSeed()) {
  const r = 10, sz = r * 2 + 6, m = sz / 2;
  const caps = [[-0.8, pick(MUSHROOM_COLORS)], [2.2, pick(MUSHROOM_COLORS)]];
  const spr = paint(sz, sz, (x, y) => {
    const dx = x + 0.5 - m, dy = y + 0.5 - m, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    for (const [ca, col] of caps) {
      const cx = Math.cos(ca) * (r - 1), cy = Math.sin(ca) * (r - 1);
      if (Math.abs(dx - cx) <= 2 && dy - cy >= -1 && dy - cy <= 0) return dx - cx === -1.5 && dy - cy === -0.5 ? '#ffffff' : col;
      if (Math.abs(dx - cx) < 0.6 && dy - cy > 0 && dy - cy < 2.5) return '#f8f0e0';
    }
    if (d > r + Math.sin(a * 9 + seed) * 0.6) return null;
    if (d > r - 2) {
      if ((-dx * 0.6 - dy * 0.8) / r > 0.3 && objHash(x, y, seed) < 0.5) return pickH(['#3aaa7a', '#6ad0a0'], objHash(y, x, 1));
      return objHash(x, y, seed) < 0.5 ? '#4a2e14' : '#6a4422';
    }
    if (Math.abs(Math.sin(a - 0.6)) * d < 0.6 && Math.cos(a - 0.6) > 0) return '#5a3a12';
    if (d < 1.2) return '#8a5a2a';
    return Math.floor(d * 0.9) % 2 ? '#e0b070' : '#c8945a';
  });
  return {
    shape: 'circle', r: 10, sprite: withOutline(spr), chip: '#e0b070',
    glow: caps.map(([ca, col]) => ({ dx: Math.cos(ca) * (r - 1), dy: Math.sin(ca) * (r - 1), r: 9, color: col, a: 0.7, flicker: true })),
  };
}

function makeRootTangle(seed = newSeed()) {
  const R = seeded(seed), w = 30, h = 22;
  const c = createCanvas(w, h), g = c.getContext('2d');
  const curves = Array.from({ length: 5 }, () => {
    const p0 = [R() * w, R() * h], p1 = [R() * w, R() * h], p2 = [R() * w, R() * h];
    return t => [lerp(lerp(p0[0], p1[0], t), lerp(p1[0], p2[0], t), t), lerp(lerp(p0[1], p1[1], t), lerp(p1[1], p2[1], t), t)];
  });
  const blob = (x, y, r, col) => {
    g.fillStyle = col;
    for (let yy = -Math.ceil(r); yy <= r; yy++) {
      for (let xx = -Math.ceil(r); xx <= r; xx++) if (xx * xx + yy * yy <= r * r) g.fillRect(Math.round(x) + xx, Math.round(y) + yy, 1, 1);
    }
  };
  for (const [col, grow, off] of [['#7a4e2a', 0, 0], ['#a8743e', -0.8, -0.6]]) {
    for (const f of curves) {
      for (let t = 0; t <= 1; t += 0.02) {
        const [x, y] = f(t), th = lerp(2.4, 0.8, t) + grow;
        if (th > 0.3) blob(x + off, y + off, th, col);
      }
    }
  }
  const sprite = withOutline(c);
  drawLeaves(sprite.getContext('2d'), curves.slice(0, 3).map((f, k) => { const [x, y] = f(1); return [Math.round(x), Math.round(y), k]; }));
  return { shape: 'circle', r: 10, sprite, chip: '#a8743e' };
}

function makeSlateChunk(seed = newSeed()) {
  const R = seeded(seed), w = 24, h = 18;
  const bites = Array.from({ length: 3 }, () => [R() < 0.5 ? R() * 5 : w - R() * 5, R() * h, 3 + R() * 3]);
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !bites.some(([bx, by, br]) => Math.hypot(x - bx, y - by) < br);
  const PAL = ['#2e3a58', '#46587e', '#6278a4', '#8aa0c8'];
  const spr = paint(w, h, (x, y) => {
    if (!inside(x, y)) return null;
    const row = Math.floor(y / 5), ry = y % 5, lx = (x + (row % 2) * 3) % 6;
    if (ry === 4 && (lx === 0 || lx === 5)) return '#1e2638';
    if (ry === 4) return objHash(x, row, seed) < 0.3 ? pickH(['#2a8a6a', '#3aaa7a'], objHash(row, x, 1)) : '#26304a';
    if (lx === 0) return '#2a344e';
    if (ry === 0 || lx === 1) return PAL[3];
    return PAL[clamp(Math.floor(objHash(Math.floor((x + (row % 2) * 3) / 6), row, seed) * 3), 0, 2)];
  });
  return { shape: 'rect', w: 22, h: 16, sprite: withOutline(spr), chip: '#8aa0c8' };
}

function makeBarrel() {
  const r = 10, sz = r * 2 + 2, m = sz / 2;
  const spr = paint(sz, sz, (x, y) => {
    const dx = x + 0.5 - m, dy = y + 0.5 - m, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (d > r) return null;
    const lit = (-dx * 0.6 - dy * 0.8) / r;
    if (d > r - 1.8) {
      if (Math.abs(Math.sin(a * 4)) < 0.12) return '#ffffff';
      return lit > 0.2 ? '#d8dee8' : lit > -0.3 ? '#9aa0b0' : '#6a7080';
    }
    if (d > r - 3.4) {
      const f = (a + Math.PI) / (Math.PI * 2) * 14, stave = Math.floor(f);
      if (f - stave < 0.12) return '#4a2e14';
      return stave % 2 ? '#a8743e' : '#94642e';
    }
    if (d > r - 4.2) return '#5a3618';
    if (d < 1.2) return '#2a1808';
    if (Math.floor((dy + r) / 3.2) !== Math.floor((dy + r + 0.6) / 3.2)) return '#6a4420';
    return lit > 0.4 ? '#e0a868' : lit > -0.2 ? '#c08a50' : '#a07040';
  });
  return { shape: 'circle', r: 10, sprite: withOutline(spr), chip: '#e0a868', drift: true };
}

const PULL_RADIUS = 90, PULL_ACCEL = 110;

function makeVortexStone(seed = newSeed()) {
  const r = 10, sz = r * 2 + 4, m = sz / 2;
  const spr = paint(sz, sz, (x, y) => {
    const dx = x + 0.5 - m, dy = y + 0.5 - m, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (d > r + Math.sin(a * 6 + seed) * 0.6) return null;
    const spiral = Math.abs(((a + d * 0.55) % Math.PI + Math.PI) % Math.PI - Math.PI / 2);
    if (d > 1.5 && d < r - 1.5 && spiral < 0.32) return d < r * 0.5 ? '#c8fcff' : '#5ae8ff';
    if (d <= 1.5) return '#ffffff';
    const l = (-dx * 0.6 - dy * 0.8) / r + (objHash(x >> 1, y >> 1, seed) - 0.5) * 0.3;
    return ['#1a1a34', '#2a2a4e', '#3e3c6a', '#5a5888'][clamp(Math.floor((l + 1) * 2), 0, 3)];
  });
  return {
    shape: 'circle', r, sprite: withOutline(spr), chip: '#7af0ff', pull: true,
    glow: [{ dx: 0, dy: 0, r: 22, color: '#5ae8ff', a: 0.6, flicker: true }],
  };
}

function applyPull(dt) {
  for (const o of objects) {
    if (!o.pull || o.phase !== 'solid') continue;
    for (const p of players) {
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy);
      if (d < 1 || d > PULL_RADIUS) continue;
      const f = PULL_ACCEL * (1 - d / PULL_RADIUS) * dt;
      p.kx += dx / d * f;
      p.ky += dy / d * f;
    }
    if (Math.random() < 0.6) {
      const a = rand(0, Math.PI * 2), r = rand(30, PULL_RADIUS * 0.8);
      addParticle({
        x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r,
        vx: -Math.cos(a) * 45 - Math.sin(a) * 30, vy: -Math.sin(a) * 45 + Math.cos(a) * 30,
        color: pick(['#5ae8ff', '#c8fcff', '#ffffff']), size: 1, life: r / 55, drag: 0.5, glow: true,
      });
    }
  }
}

function drawPullRings(o) {
  for (let k = 0; k < 3; k++) {
    const r = ((globalTime * 22 + k * 25) % 75) + 15;
    ctx.globalAlpha = 0.4 * (1 - r / 90);
    for (let a = 0; a < Math.PI * 2; a += 0.35) {
      const aa = a + globalTime * 1.5 + k;
      px(o.x + Math.cos(aa) * r, o.y + Math.sin(aa) * r, '#7af0ff');
    }
  }
  ctx.globalAlpha = 1;
}

const OBJECT_TYPES = [
  [1.6, makeVortexStone],
  [3, makeStoneChunk], [3, makeWoodChunk], [2, makeBrickChunk], [2, makeMossRock], [1, makeCrystalChunk],
  [1, makeStumpChunk], [1.5, makeRootTangle], [1.5, makeSlateChunk], [1.5, makeBarrel],
  [1.5, () => makeRock()], [1, makeRockCluster], [1.2, makeBeam], [1.2, makeCrate],
  [1, makeColumn], [0.8, makeBell], [0.8, makeChandelier], [0.8, makeShield], [1.2, makeSpikeball],
  [0.8, makeChest], [0.8, makeCauldron], [1.2, makeBush], [1, makeBloom],
];
const OBJECT_WEIGHT = OBJECT_TYPES.reduce((s, [w]) => s + w, 0);

// ---------- Objects ----------

const objHalf = o => o.shape === 'circle' ? [o.r + 1, o.r + 1] : [o.w / 2, o.h / 2];

const fitsArena = (x, y, hx, hy) =>
  [[-hx, -hy], [hx, -hy], [-hx, hy], [hx, hy]].every(([a, b]) => towerMetric(x + a - ACX, y + b - ACY) <= R_ARENA - 2);

function randomArenaPoint(hx, hy) {
  for (let k = 0; k < 40; k++) {
    const x = rand(ACX - R_ARENA + hx, ACX + R_ARENA - hx), y = rand(ACY - R_ARENA + hy, ACY + R_ARENA - hy);
    if (fitsArena(x, y, hx, hy)) return [x, y];
  }
  return [ACX, ACY];
}

function spawnObject() {
  let roll = rand(0, OBJECT_WEIGHT), make = OBJECT_TYPES[0][1];
  for (const [w, fn] of OBJECT_TYPES) {
    if ((roll -= w) <= 0) { make = fn; break; }
  }
  const made = [].concat(make());
  const approach = Math.max(1.1, 2.0 - roundTime * 0.008), solidTime = rand(1.8, 2.8);
  const [bx, by] = randomArenaPoint(26, 20);
  made.forEach((m, k) => {
    const o = Object.assign(m, {
      t: 0, approach: approach + k * 0.15, solidTime, phase: 'approach', hitFlash: 0, landFlash: 0, vx: 0, vy: 0,
    });
    if (o.shape === 'rect' && !o.parts) o.parts = [{ dx: -o.w / 2, dy: -o.h / 2, w: o.w, h: o.h }];
    const [hx, hy] = objHalf(o);
    if (made.length > 1) [o.x, o.y] = clampToShape(bx + m.ox, by + m.oy, R_ARENA - Math.hypot(hx, hy) - 2);
    else [o.x, o.y] = randomArenaPoint(hx, hy);
    if (o.drift) {
      const a = rand(0, Math.PI * 2), s = rand(8, 18);
      o.vx = Math.cos(a) * s;
      o.vy = Math.sin(a) * s;
    }
    o.white = silhouette(o.sprite, '#ffffff');
    o.shadow = silhouette(o.sprite, '#000000');
    o.fogTint = silhouette(o.sprite, FOG);
    objects.push(o);
  });
}

function landOnPlayers(o) {
  for (const p of players) {
    const cp = closestPoint(o, p.x, p.y);
    const d = Math.hypot(p.x - cp.x, p.y - cp.y);
    if (!cp.inside && d >= PLAYER_R) continue;
    pushOut(p, o, cp, d);
    clampToArena(p);
    const e = closestPoint(o, p.x, p.y);
    hurt(p, e.x, e.y);
  }
}

function updateObjects(dt) {
  for (const o of objects) {
    o.t += dt;
    o.hitFlash = Math.max(0, o.hitFlash - dt);
    o.landFlash = Math.max(0, o.landFlash - dt);
    if (o.vx || o.vy) {
      const [hx, hy] = objHalf(o);
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (!fitsArena(o.x, o.y, hx, hy)) {
        o.x -= o.vx * dt;
        o.y -= o.vy * dt;
        const [nx, ny] = towerNormal(o.x - ACX, o.y - ACY), dot = o.vx * nx + o.vy * ny;
        if (dot > 0) {
          o.vx -= 2 * dot * nx;
          o.vy -= 2 * dot * ny;
        }
      }
    }
    const prev = o.phase;
    const end = o.approach + o.solidTime;
    o.phase = o.t < o.approach ? 'approach' : o.t < end ? 'solid' : o.t < end + PASS_TIME ? 'pass' : 'gone';
    if (o.phase === 'solid' && prev !== 'solid') {
      o.landFlash = 0.18;
      const [hx, hy] = objHalf(o);
      addWave(o.x, o.y, '#ffffff', Math.max(hx, hy) + 12, 0.3);
      leafBurst(o.x, o.y, 6, 70);
      addShake(0.1);
      Sound.sfx('land');
      landOnPlayers(o);
    }
  }
  objects = objects.filter(o => o.phase !== 'gone');
}

function closestPoint(o, x, y) {
  if (o.shape === 'circle') {
    const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy);
    if (d <= o.r) return { x, y, inside: true };
    return { x: o.x + dx / d * o.r, y: o.y + dy / d * o.r, inside: false };
  }
  let best = null;
  for (const part of o.parts) {
    const x0 = o.x + part.dx, y0 = o.y + part.dy;
    const cx = clamp(x, x0, x0 + part.w), cy = clamp(y, y0, y0 + part.h);
    const inside = cx === x && cy === y, d = Math.hypot(x - cx, y - cy);
    if (!best || inside || d < best.d) best = { x: cx, y: cy, inside, d, part };
    if (inside) break;
  }
  return best;
}

function pushOut(p, o, cp, d) {
  if (o.shape === 'circle') {
    let dx = p.x - o.x, dy = p.y - o.y, dd = Math.hypot(dx, dy);
    if (dd < 0.001) { dx = 0; dy = -1; dd = 1; }
    p.x = o.x + dx / dd * (o.r + PLAYER_R);
    p.y = o.y + dy / dd * (o.r + PLAYER_R);
  } else if (!cp.inside) {
    p.x = cp.x + (p.x - cp.x) / d * PLAYER_R;
    p.y = cp.y + (p.y - cp.y) / d * PLAYER_R;
  } else {
    const x0 = o.x + cp.part.dx, y0 = o.y + cp.part.dy, x1 = x0 + cp.part.w, y1 = y0 + cp.part.h;
    const l = p.x - x0, r = x1 - p.x, t = p.y - y0, b = y1 - p.y;
    const m = Math.min(l, r, t, b);
    if (m === l) p.x = x0 - PLAYER_R;
    else if (m === r) p.x = x1 + PLAYER_R;
    else if (m === t) p.y = y0 - PLAYER_R;
    else p.y = y1 + PLAYER_R;
  }
}

function collidePlayersWithObjects() {
  for (const p of players) {
    for (const o of objects) {
      if (o.phase !== 'solid') continue;
      const cp = closestPoint(o, p.x, p.y);
      const d = Math.hypot(p.x - cp.x, p.y - cp.y);
      if (!cp.inside && d >= PLAYER_R) continue;
      pushOut(p, o, cp, d);
      clampToArena(p);
    }
  }
}

function drawObjectGlow(o, alpha) {
  if (!o.glow) return;
  for (const g of o.glow) {
    const f = g.flicker ? 0.8 + Math.sin(globalTime * 17 + g.dx * 3 + g.dy) * 0.2 : 1;
    drawGlow(o.x + g.dx, o.y + g.dy, g.color, g.r * f, g.a * alpha);
    addLight(o.x + g.dx, o.y + g.dy, g.r * 3 * f, g.color, g.a * alpha);
  }
}

function drawObject(o) {
  if (o.phase === 'approach') {
    const k = o.t / o.approach;
    const scale = 0.4 + 0.6 * k * k, blur = 1 + (1 - k) * 7;
    drawBlurred(o.sprite, o.x, o.y, scale, blur, 0.25 + 0.65 * k);
    drawBlurred(o.fogTint, o.x, o.y, scale, blur, (1 - k) * 0.85);
    drawObjectGlow(o, k * 0.6);
  } else if (o.phase === 'solid') {
    if (o.pull) drawPullRings(o);
    drawSpriteCentered(o.shadow, o.x + 2, o.y + 3, 1, 0.3);
    drawSpriteCentered(o.sprite, o.x, o.y);
    drawObjectGlow(o, 1);
    const f = Math.max(o.landFlash / 0.18, o.hitFlash / 0.1);
    if (f > 0) {
      drawSpriteCentered(o.white, o.x, o.y, 1, f * 0.8);
      drawGlow(o.x, o.y, '#ffffff', Math.max(o.sprite.width, o.sprite.height), f * 0.45);
    }
  } else {
    const k = (o.t - o.approach - o.solidTime) / PASS_TIME;
    drawBlurred(o.sprite, o.x, o.y, 1 + k * 0.9, 1 + k * 3, (1 - k) * 0.9);
    drawObjectGlow(o, 1 - k);
  }
}
