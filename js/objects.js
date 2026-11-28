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

const STONE_COLORS = ['#8a8a96', '#a0a0ac', '#6e6e7a', '#9a8a90', '#8a9a8a'];
const LEAF_TEAL = ['#1a8a6a', '#2ab08a', '#0e5a44'];

function makeChunk() {
  const wood = Math.random() < 0.45;
  const unit = 5, cols = 4 + Math.floor(rand(0, 3)), rows = 3 + Math.floor(rand(0, 3));
  const cells = Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) =>
    !(x === 0 || y === 0 || x === cols - 1 || y === rows - 1) || Math.random() > 0.28));
  const isolateCorner = (x, y, nx, ny) => {
    if (cells[y][x] && !cells[y][nx] && !cells[ny][x]) cells[y][x] = false;
  };
  isolateCorner(0, 0, 1, 1);
  isolateCorner(cols - 1, 0, cols - 2, 1);
  isolateCorner(0, rows - 1, 1, rows - 2);
  isolateCorner(cols - 1, rows - 1, cols - 2, rows - 2);
  const w = cols * unit, h = rows * unit, M = 3;
  const parts = [];
  cells.forEach((row, y) => row.forEach((on, x) => {
    if (on) parts.push({ dx: x * unit - w / 2, dy: y * unit - h / 2, w: unit, h: unit });
  }));
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && cells[Math.floor(y / unit)][Math.floor(x / unit)];
  const knots = Array.from({ length: 2 }, () => [rand(2, w - 2), rand(2, h - 2)]);
  const horiz = w >= h, mottle = Math.floor(rand(0, 5));
  const sprite = paint(w + M * 2, h + M * 2, (sx, sy) => {
    const x = sx - M, y = sy - M;
    if (!inside(x, y)) return null;
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) return '#14100e';
    const lit = !inside(x - 2, y) || !inside(x, y - 2), shade = !inside(x + 2, y) || !inside(x, y + 2);
    if (wood) {
      if (lit) return '#f0d060';
      if (shade) return '#7a5a18';
      if (knots.some(([kx, ky]) => Math.abs(Math.hypot(x - kx, y - ky) - 1.5) < 0.6)) return '#6a4a14';
      const u = horiz ? x : y, v = horiz ? y : x;
      const g = Math.sin(v * 1.4 + Math.sin(u * 0.25) * 1.8);
      return g > 0.7 ? '#9a7220' : g > 0.2 ? '#c8a030' : '#dcb444';
    }
    if (lit) return '#d0d0dc';
    if (shade) return '#4a4a56';
    return STONE_COLORS[(Math.floor(x / 2) * 7 + Math.floor(y / 2) * 13 + mottle) % STONE_COLORS.length];
  });
  if (wood || Math.random() < 0.5) {
    const g = sprite.getContext('2d');
    const side = Math.floor(rand(0, 4));
    const [ix, iy] = [[0, 1], [-1, 0], [0, -1], [1, 0]][side];
    for (let k = 0; k < 6; k++) {
      let x = side === 1 ? w - 1 : side === 3 ? 0 : rand(0, w), y = side === 0 ? 0 : side === 2 ? h - 1 : rand(0, h);
      let n = 0;
      while (!inside(Math.floor(x), Math.floor(y)) && n++ < 30) { x += ix; y += iy; }
      if (n >= 30) continue;
      const lx = Math.round(x + M - 1 - ix * rand(0, 2)), ly = Math.round(y + M - 1 - iy * rand(0, 2));
      g.fillStyle = '#0a2a20';
      g.fillRect(lx - 1, ly - 1, 4, 4);
      g.fillStyle = pick(LEAF_TEAL);
      g.fillRect(lx, ly, 2, 2);
      g.fillStyle = '#5ad8a8';
      g.fillRect(lx, ly, 1, 1);
    }
  }
  return { shape: 'rect', w, h, parts, sprite, chip: wood ? '#dcb444' : '#a0a0ac' };
}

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

function makeBarrel() {
  const r = Math.floor(rand(7, 10));
  const sprite = paintCircle(r, (dx, dy, d) => {
    if (d > r - 0.6) return '#3a2210';
    const s = lightOf(dx, dy, r);
    if (Math.abs(d - (r - 1.8)) < 0.7) return s > 0.2 ? '#d0d6e4' : '#7a8090';
    if (Math.abs(d - (r - 3.2)) < 0.5) return '#5a3618';
    if (d < 1) return '#2a1808';
    if (s > 0.5) return '#d89a5a';
    return Math.floor((dx + r) / 3) % 2 ? '#b47a40' : '#9a6434';
  });
  overgrow(sprite, 1);
  return { shape: 'circle', r, sprite, chip: '#d89a5a', drift: true };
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

function makeStump() {
  const r = Math.floor(rand(9, 12));
  const caps = Array.from({ length: 3 }, () => {
    const a = rand(0, Math.PI * 2);
    return { x: Math.round(Math.cos(a) * (r - 1)), y: Math.round(Math.sin(a) * (r - 1)), c: pick(MUSHROOM_COLORS) };
  });
  const sprite = paintCircle(r + 1, (dx, dy, d) => {
    for (const c of caps) {
      const m = Math.abs(dx - c.x) + Math.abs(dy - c.y);
      if (m === 0) return '#ffffff';
      if (m <= 2 && Math.abs(dy - c.y) <= 1) return c.c;
    }
    if (d > r) return null;
    if (d > r - 1.5) return lightOf(dx, dy, r) > 0 ? '#9a6838' : '#5a3418';
    if (d < 1) return '#7a4a20';
    return Math.floor(d) % 2 ? '#f0c080' : '#d8a060';
  });
  return {
    shape: 'circle', r, sprite, chip: '#f0c080',
    glow: caps.map(c => ({ dx: c.x, dy: c.y, r: 10, color: c.c, a: 0.7, flicker: true })),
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

const OBJECT_TYPES = [
  [7, makeChunk], [2, () => makeRock()], [1, makeRockCluster], [1.5, makeBeam], [1.5, makeBarrel], [1.5, makeCrate],
  [1, makeColumn], [0.8, makeBell], [0.8, makeChandelier], [0.8, makeShield], [1.2, makeSpikeball],
  [0.8, makeChest], [0.8, makeCauldron], [1.5, makeBush], [0.8, makeStump], [1, makeBloom],
];
const OBJECT_WEIGHT = OBJECT_TYPES.reduce((s, [w]) => s + w, 0);

// ---------- Objects ----------

const objHalf = o => o.shape === 'circle' ? [o.r + 1, o.r + 1] : [o.w / 2, o.h / 2];

function spawnObject() {
  let roll = rand(0, OBJECT_WEIGHT), make = OBJECT_TYPES[0][1];
  for (const [w, fn] of OBJECT_TYPES) {
    if ((roll -= w) <= 0) { make = fn; break; }
  }
  const made = [].concat(make());
  const approach = Math.max(1.1, 2.0 - roundTime * 0.008), solidTime = rand(1.8, 2.8);
  const bx = rand(ARENA.x0 + 26, ARENA.x1 - 26), by = rand(ARENA.y0 + 20, ARENA.y1 - 20);
  made.forEach((m, k) => {
    const o = Object.assign(m, {
      t: 0, approach: approach + k * 0.15, solidTime, phase: 'approach', hitFlash: 0, landFlash: 0, vx: 0, vy: 0,
    });
    if (o.shape === 'rect' && !o.parts) o.parts = [{ dx: -o.w / 2, dy: -o.h / 2, w: o.w, h: o.h }];
    const [hx, hy] = objHalf(o);
    if (made.length > 1) {
      o.x = clamp(bx + m.ox, ARENA.x0 + hx + 2, ARENA.x1 - hx - 2);
      o.y = clamp(by + m.oy, ARENA.y0 + hy + 2, ARENA.y1 - hy - 2);
    } else {
      o.x = rand(ARENA.x0 + hx + 3, ARENA.x1 - hx - 3);
      o.y = rand(ARENA.y0 + hy + 3, ARENA.y1 - hy - 3);
    }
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
      if (o.x < ARENA.x0 + hx + 2 || o.x > ARENA.x1 - hx - 2) { o.vx *= -1; o.x = clamp(o.x, ARENA.x0 + hx + 2, ARENA.x1 - hx - 2); }
      if (o.y < ARENA.y0 + hy + 2 || o.y > ARENA.y1 - hy - 2) { o.vy *= -1; o.y = clamp(o.y, ARENA.y0 + hy + 2, ARENA.y1 - hy - 2); }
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
