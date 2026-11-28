'use strict';

const W = 320, H = 180;
const HUD_H = 14;
const PLAYER_R = 5;
const MAX_LIVES = 5;
const SWORD_R = 17;
const SWORD_ARC = 1.15;
const SWING_TIME = 0.22;
const SWING_ACTIVE_START = 0.02;
const SWING_ACTIVE_END = 0.16;
const SWING_COOLDOWN = 0.38;
const INVULN_TIME = 1.1;
const PASS_TIME = 0.35;
const FLOOR = 150;
const START_KEYS = ['Space', 'Enter', 'NumpadEnter'];

const CS_LOSER_START = 0.4, CS_LOSER_LAND = 1.0;
const CS_WIN_START = 1.6, CS_WIN_LAND = 1.95;
const CS_STAND = 3.1, CS_TEXT = 3.7;

const CONTROLS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', attack: ['Space'] },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', attack: ['Enter', 'NumpadEnter'] },
];

const STYLE = [
  { name: 'ROT', body: '#e04a4a', light: '#ff9a8a', dark: '#701428', text: '#ff6a6a' },
  { name: 'BLAU', body: '#4a7ae0', light: '#9ac4ff', dark: '#142a70', text: '#6aa0ff' },
];

const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

function resize() {
  const f = Math.min(innerWidth / W, innerHeight / H);
  const s = f >= 1 ? Math.floor(f) : f;
  canvas.style.width = W * s + 'px';
  canvas.style.height = H * s + 'px';
}
addEventListener('resize', resize);
resize();

const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const easeOutBack = k => 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2;

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// ---------- Input ----------

const keys = new Set();
const pressed = new Set();
const GAME_KEYS = new Set(CONTROLS.flatMap(c => [c.up, c.down, c.left, c.right, ...c.attack]));

addEventListener('keydown', e => {
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (!keys.has(e.code)) pressed.add(e.code);
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const anyPressed = list => list.some(k => pressed.has(k));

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

function silhouette(sprite, color) {
  const c = createCanvas(sprite.width, sprite.height);
  const g = c.getContext('2d');
  g.drawImage(sprite, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

const GHOST_BODY = [
  '....OOOO....',
  '..OOLLLBOO..',
  '.OLLLBBBBBO.',
  '.OLBBBBBBBO.',
  'OLBBBBBBBBBO',
  'OLBBBBBBBBBO',
  'OBBBBBBBBBBO',
  'OBBBBBBBBBBO',
  'OBBBBBBBBBDO',
  'OBBBBBBBBBDO',
  'OBBBBBBBBDDO',
];
const GHOST_TAILS = [
  ['OBBOOBBOOBBO', '.OO..OO..OO.'],
  ['OBBBOOBBOOBO', '.OOO..OO..O.'],
];

const ghostSprites = STYLE.map(st => GHOST_TAILS.map(tail =>
  spriteFromRows([...GHOST_BODY, ...tail], { O: st.dark, B: st.body, L: st.light, D: st.dark })));
const ghostWhite = ghostSprites.map(frames => silhouette(frames[0], '#ffffff'));

const HEART_ROWS = ['.HH.HH.', 'HLHHHHH', 'HHHHHHH', '.HHHHH.', '..HHH..', '...H...'];
const heartFull = STYLE.map(st => spriteFromRows(HEART_ROWS, { H: st.body, L: '#ffffff' }));
const heartEmpty = spriteFromRows(HEART_ROWS, { H: '#3a3448', L: '#3a3448' });

const SWORD_SPRITE = spriteFromRows([
  '..O..',
  '.OWO.',
  '.OSO.',
  '.OSO.',
  '.OSO.',
  '.OSO.',
  '.OSO.',
  '.OSO.',
  'OGGGO',
  '.OHO.',
  '.OHO.',
  '..O..',
], { O: '#1a1030', W: '#ffffff', S: '#c8d0dc', G: '#e8b030', H: '#7a4a20' });

function makeRockSprite(r) {
  const size = r * 2 + 3, c = createCanvas(size, size), g = c.getContext('2d');
  const bumps = Array.from({ length: 9 }, () => rand(-0.9, 0.9));
  const cols = ['#2a2532', '#4e4658', '#6f6680', '#9a90a8'];
  const m = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - m, dy = y + 0.5 - m, d = Math.hypot(dx, dy);
      const seg = Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 9) % 9;
      const R = r + bumps[seg];
      if (d > R) continue;
      let idx = 0;
      if (d <= R - 1) {
        const shade = (-dx - dy) / (Math.SQRT2 * r) + rand(-0.15, 0.15);
        idx = shade > 0.35 ? 3 : shade > -0.25 ? 2 : 1;
      }
      g.fillStyle = cols[idx];
      g.fillRect(x, y, 1, 1);
    }
  }
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = cols[0];
  for (let k = 0; k < 2; k++) {
    let x = m + rand(-r / 2, r / 2), y = m + rand(-r / 2, r / 2);
    for (let s = 0; s < r * 0.7; s++) {
      g.fillRect(x | 0, y | 0, 1, 1);
      x += rand(-1, 1);
      y += rand(0, 1);
    }
  }
  return c;
}

function makeBeamSprite(w, h) {
  const c = createCanvas(w, h), g = c.getContext('2d');
  const horiz = w >= h, L = horiz ? w : h, T = horiz ? h : w;
  const grain = Array.from({ length: T }, () => ({ on: Math.random() < 0.5, off: Math.floor(rand(0, 11)) }));
  for (let u = 0; u < L; u++) {
    for (let v = 0; v < T; v++) {
      let col;
      if (v === 0 || v === T - 1 || u === 0 || u === L - 1) col = '#2e1a0c';
      else if ((u === 3 || u === L - 4) && v === T >> 1) col = '#c8c8d0';
      else if (v === 1) col = '#b47c46';
      else if (v === T - 2) col = '#5a3618';
      else if (grain[v].on && (u + grain[v].off) % 11 < 5) col = '#74482a';
      else col = '#8c5c30';
      g.fillStyle = col;
      g.fillRect(horiz ? u : v, horiz ? v : u, 1, 1);
    }
  }
  return c;
}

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

function rectOutline(x, y, w, h, t, color) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, t);
  ctx.fillRect(x, y + h - t, w, t);
  ctx.fillRect(x, y, t, h);
  ctx.fillRect(x + w - t, y, t, h);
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

function drawGhostSprite(i, frame, ex, ey, dead) {
  ctx.drawImage(ghostSprites[i][frame], 0, 0);
  ctx.fillStyle = '#1a1030';
  if (dead) {
    for (const ox of [2, 7]) {
      for (const [a, b] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) ctx.fillRect(ox + a, 4 + b, 1, 1);
    }
    return;
  }
  const lx = 3 + ex, rx = 7 + ex, ty = 4 + ey;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(lx, ty, 2, 3);
  ctx.fillRect(rx, ty, 2, 3);
  ctx.fillStyle = '#1a1030';
  const py = ty + (ey < 0 ? 0 : 1);
  ctx.fillRect(lx + (ex < 0 ? 0 : 1), py, 1, 2);
  ctx.fillRect(rx + (ex > 0 ? 1 : 0), py, 1, 2);
}

function drawSwordLine(x, y, a, r0, r1) {
  const c = Math.cos(a), s = Math.sin(a);
  for (let r = r0 + 1; r <= r1; r++) px(x + c * r, y + s * r, r === r1 ? '#ffffff' : '#c8d0dc');
  px(x + c * r0 - s * 1.5, y + s * r0 + c * 1.5, '#e8b030');
  px(x + c * r0 + s * 1.5, y + s * r0 - c * 1.5, '#e8b030');
  px(x + c * r0, y + s * r0, '#e8b030');
}

// ---------- Falling shaft background ----------

const rings = Array.from({ length: 12 }, (_, i) => ({ d: 0.9 + i * (8 / 12) }));
const newSpeck = d => ({ a: rand(0, Math.PI * 2), r: rand(0.25, 1.3), d: d ?? rand(0.9, 8.9) });
const specks = Array.from({ length: 50 }, () => newSpeck());
const RING_COLORS = ['#1c1932', '#231f3e', '#2b264b', '#352f5a', '#40396a'];

function updateShaft(dt) {
  for (const r of rings) {
    r.d -= dt * 2.2;
    if (r.d < 0.9) r.d += 8;
  }
  for (let k = 0; k < specks.length; k++) {
    specks[k].d -= dt * 2.2;
    if (specks[k].d < 0.5) specks[k] = newSpeck(8.9);
  }
}

function drawShaft() {
  ctx.fillStyle = '#141226';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2 + 6;
  const fw = (W / 2) / 8.9, fh = (H / 2) / 8.9;
  ctx.fillStyle = '#05040c';
  ctx.fillRect(Math.round(cx - fw), Math.round(cy - fh), Math.round(fw * 2), Math.round(fh * 2));
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    pixelLine(cx + sx * fw, cy + sy * fh, sx < 0 ? 0 : W - 1, sy < 0 ? 0 : H - 1, '#221e3a');
  }
  for (const r of [...rings].sort((a, b) => b.d - a.d)) {
    const hw = (W / 2 + 6) / r.d, hh = (H / 2 + 6) / r.d;
    const t = 1 - (r.d - 0.9) / 8;
    rectOutline(cx - hw, cy - hh, hw * 2, hh * 2, r.d < 1.6 ? 2 : 1, RING_COLORS[Math.min(4, Math.floor(t * 5))]);
  }
  for (const s of specks) {
    const color = s.d < 3 ? '#6a6290' : '#3a3458';
    const x = cx + Math.cos(s.a) * s.r * (W / 2) / s.d, y = cy + Math.sin(s.a) * s.r * (H / 2) / s.d;
    px(x, y, color);
    if (s.d < 2) px(cx + Math.cos(s.a) * s.r * (W / 2) / (s.d + 0.12), cy + Math.sin(s.a) * s.r * (H / 2) / (s.d + 0.12), color);
  }
}

// ---------- Game state ----------

let state = 'title', stateTime = 0, globalTime = 0;
let players = [], objects = [], projectiles = [], particles = [];
let roundTime = 0, spawnTimer = 0, shake = 0, hitstop = 0;
let koLoser = null, cs = null;

function makePlayer(i) {
  return {
    i, x: i === 0 ? 100 : 220, y: 100, vx: 0, vy: 0, kx: 0, ky: 0,
    fx: i === 0 ? 1 : -1, fy: 0, lives: MAX_LIVES, invuln: 0, flash: 0,
    cooldown: 0, swing: null, dead: false, bob: i * 2.1,
  };
}

const titleGhosts = [makePlayer(0), makePlayer(1)];
titleGhosts[0].x = 130; titleGhosts[1].x = 190;
titleGhosts.forEach(g => { g.y = 82; });

function setState(s) {
  state = s;
  stateTime = 0;
}

function startRound() {
  players = [makePlayer(0), makePlayer(1)];
  objects = [];
  projectiles = [];
  particles = [];
  roundTime = 0;
  spawnTimer = 1.2;
  shake = 0;
  hitstop = 0;
  koLoser = null;
  cs = null;
  setState('countdown');
}

// ---------- Particles ----------

function addParticle(o) {
  particles.push(Object.assign({ vx: 0, vy: 0, grav: 0, drag: 0, size: 1, life: 1, fade: true, floor: null }, o, { max: o.life ?? 1 }));
}

function burst(x, y, colors, n, speed) {
  for (let k = 0; k < n; k++) {
    const a = rand(0, Math.PI * 2), s = rand(speed * 0.3, speed);
    addParticle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: pick(colors), life: rand(0.25, 0.6), drag: 3 });
  }
}

function updateParticles(dt) {
  particles = particles.filter(p => {
    p.life -= dt;
    if (p.life <= 0) return false;
    p.vy += p.grav * dt;
    const dr = Math.exp(-p.drag * dt);
    p.vx *= dr;
    p.vy *= dr;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.floor !== null && p.y > p.floor) {
      p.y = p.floor;
      p.vy *= -0.35;
      p.vx *= 0.6;
    }
    return true;
  });
}

function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = p.fade ? clamp(p.life / p.max * 1.5, 0, 1) : 1;
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

// ---------- Objects ----------

function spawnObject() {
  const o = { t: 0, approach: Math.max(1.1, 2.0 - roundTime * 0.008), solidTime: rand(1.6, 2.4), phase: 'approach', hitFlash: 0, landFlash: 0 };
  if (Math.random() < 0.6) {
    o.kind = 'rock';
    o.r = Math.floor(rand(6, 12));
    o.sprite = makeRockSprite(o.r);
    o.x = rand(o.r + 6, W - o.r - 6);
    o.y = rand(HUD_H + o.r + 4, H - o.r - 4);
  } else {
    o.kind = 'beam';
    const len = Math.floor(rand(34, 66));
    [o.w, o.h] = Math.random() < 0.5 ? [len, 8] : [8, len];
    o.sprite = makeBeamSprite(o.w, o.h);
    o.x = rand(o.w / 2 + 4, W - o.w / 2 - 4);
    o.y = rand(HUD_H + o.h / 2 + 2, H - o.h / 2 - 2);
  }
  o.white = silhouette(o.sprite, '#ffffff');
  o.shadow = silhouette(o.sprite, '#000000');
  objects.push(o);
}

function updateObjects(dt) {
  for (const o of objects) {
    o.t += dt;
    o.hitFlash = Math.max(0, o.hitFlash - dt);
    o.landFlash = Math.max(0, o.landFlash - dt);
    const prev = o.phase;
    const end = o.approach + o.solidTime;
    o.phase = o.t < o.approach ? 'approach' : o.t < end ? 'solid' : o.t < end + PASS_TIME ? 'pass' : 'gone';
    if (o.phase === 'solid' && prev !== 'solid') o.landFlash = 0.18;
  }
  objects = objects.filter(o => o.phase !== 'gone');
}

function closestPoint(o, x, y) {
  if (o.kind === 'rock') {
    const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy);
    if (d <= o.r) return { x, y, inside: true };
    return { x: o.x + dx / d * o.r, y: o.y + dy / d * o.r, inside: false };
  }
  const cx = clamp(x, o.x - o.w / 2, o.x + o.w / 2), cy = clamp(y, o.y - o.h / 2, o.y + o.h / 2);
  return { x: cx, y: cy, inside: cx === x && cy === y };
}

function pushOut(p, o, cp, d) {
  if (o.kind === 'rock') {
    let dx = p.x - o.x, dy = p.y - o.y, dd = Math.hypot(dx, dy);
    if (dd < 0.001) { dx = 0; dy = -1; dd = 1; }
    p.x = o.x + dx / dd * (o.r + PLAYER_R);
    p.y = o.y + dy / dd * (o.r + PLAYER_R);
  } else if (!cp.inside) {
    p.x = cp.x + (p.x - cp.x) / d * PLAYER_R;
    p.y = cp.y + (p.y - cp.y) / d * PLAYER_R;
  } else if (o.w >= o.h) {
    p.y = p.y < o.y ? o.y - o.h / 2 - PLAYER_R : o.y + o.h / 2 + PLAYER_R;
  } else {
    p.x = p.x < o.x ? o.x - o.w / 2 - PLAYER_R : o.x + o.w / 2 + PLAYER_R;
  }
}

function collidePlayersWithObjects() {
  for (const p of players) {
    for (const o of objects) {
      if (o.phase !== 'solid') continue;
      const cp = closestPoint(o, p.x, p.y);
      const d = Math.hypot(p.x - cp.x, p.y - cp.y);
      if (!cp.inside && d >= PLAYER_R) continue;
      const src = o.kind === 'rock' ? o : (o.w >= o.h ? { x: p.x, y: o.y } : { x: o.x, y: p.y });
      hurt(p, src.x, src.y);
      pushOut(p, o, cp, d);
      clampToArena(p);
    }
  }
}

function drawObject(o) {
  if (o.phase === 'approach') {
    const k = o.t / o.approach;
    drawBlurred(o.sprite, o.x, o.y, 0.4 + 0.6 * k * k, 1 + (1 - k) * 7, 0.15 + 0.6 * k);
  } else if (o.phase === 'solid') {
    drawSpriteCentered(o.shadow, o.x + 2, o.y + 3, 1, 0.35);
    drawSpriteCentered(o.sprite, o.x, o.y);
    const f = Math.max(o.landFlash / 0.18, o.hitFlash / 0.1);
    if (f > 0) drawSpriteCentered(o.white, o.x, o.y, 1, f * 0.8);
  } else {
    const k = (o.t - o.approach - o.solidTime) / PASS_TIME;
    drawBlurred(o.sprite, o.x, o.y, 1 + k * 0.9, 1 + k * 3, (1 - k) * 0.9);
  }
}

// ---------- Players & combat ----------

function clampToArena(p) {
  p.x = clamp(p.x, 8, W - 8);
  p.y = clamp(p.y, HUD_H + 7, H - 8);
}

function updatePlayer(p, dt) {
  const c = CONTROLS[p.i];
  let ix = (keys.has(c.right) ? 1 : 0) - (keys.has(c.left) ? 1 : 0);
  let iy = (keys.has(c.down) ? 1 : 0) - (keys.has(c.up) ? 1 : 0);
  const len = Math.hypot(ix, iy);
  if (len) {
    ix /= len;
    iy /= len;
    if (!p.swing) { p.fx = ix; p.fy = iy; }
  }
  const speed = p.swing ? 45 : 78;
  const k = Math.min(1, dt * 14);
  p.vx += (ix * speed - p.vx) * k;
  p.vy += (iy * speed - p.vy) * k;
  p.x += (p.vx + p.kx) * dt;
  p.y += (p.vy + p.ky) * dt;
  const decay = Math.exp(-dt * 8);
  p.kx *= decay;
  p.ky *= decay;
  clampToArena(p);

  p.invuln = Math.max(0, p.invuln - dt);
  p.flash = Math.max(0, p.flash - dt);
  p.cooldown = Math.max(0, p.cooldown - dt);
  if (p.swing) {
    p.swing.t += dt;
    if (p.swing.t >= SWING_TIME) p.swing = null;
  }
  if (p.cooldown <= 0 && anyPressed(c.attack)) {
    p.swing = { t: 0, angle: Math.atan2(p.fy, p.fx), hitPlayer: false, hitObjects: new Set(), clashed: false };
    p.cooldown = SWING_COOLDOWN;
  }
}

function separatePlayers() {
  const [a, b] = players;
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (d < PLAYER_R * 2 && d > 0.001) {
    const push = (PLAYER_R * 2 - d) / 2;
    a.x -= dx / d * push; a.y -= dy / d * push;
    b.x += dx / d * push; b.y += dy / d * push;
  }
}

function swingActive(p) {
  const s = p.swing;
  return !!s && !s.clashed && s.t >= SWING_ACTIVE_START && s.t <= SWING_ACTIVE_END;
}

function inSwing(p, x, y, extra = 0) {
  const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
  if (d > SWORD_R + extra) return false;
  return d < 4 || angDiff(Math.atan2(dy, dx), p.swing.angle) <= SWORD_ARC;
}

function hurt(p, fromX, fromY) {
  if (state !== 'play' || p.invuln > 0 || p.dead) return false;
  p.lives--;
  p.invuln = INVULN_TIME;
  p.flash = 0.12;
  let dx = p.x - fromX, dy = p.y - fromY, d = Math.hypot(dx, dy);
  if (d < 0.001) { dx = 0; dy = -1; d = 1; }
  p.kx = dx / d * 170;
  p.ky = dy / d * 170;
  burst(p.x, p.y, [STYLE[p.i].body, STYLE[p.i].light, '#ffffff'], 14, 80);
  shake = Math.max(shake, 4);
  hitstop = 0.08;
  if (p.lives <= 0) {
    p.dead = true;
    p.swing = null;
    koLoser = p;
    burst(p.x, p.y, [STYLE[p.i].body, STYLE[p.i].light, '#ffffff'], 30, 140);
    shake = 6;
    setState('ko');
  }
  return true;
}

function clash(a, b) {
  a.swing.clashed = b.swing.clashed = true;
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
  a.kx -= dx / d * 140; a.ky -= dy / d * 140;
  b.kx += dx / d * 140; b.ky += dy / d * 140;
  burst((a.x + b.x) / 2, (a.y + b.y) / 2, ['#fff6a0', '#ffffff', '#ffd040'], 16, 130);
  shake = Math.max(shake, 3);
  hitstop = 0.06;
}

function splinter(o, cp, p) {
  const dist = Math.hypot(cp.x - p.x, cp.y - p.y);
  const base = dist > 1 ? Math.atan2(cp.y - p.y, cp.x - p.x) : p.swing.angle;
  const color = o.kind === 'rock' ? '#b0a8b8' : '#c08850';
  for (let k = 0; k < 4; k++) {
    const a = base + (k - 1.5) * 0.3 + rand(-0.08, 0.08), s = rand(105, 140);
    projectiles.push({ x: cp.x, y: cp.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, owner: p.i, life: 1.8, color });
  }
  burst(cp.x, cp.y, [color, '#ffffff'], 8, 60);
  o.hitFlash = 0.1;
  shake = Math.max(shake, 2);
}

function resolveCombat() {
  const [a, b] = players;
  if (swingActive(a) && swingActive(b) && !a.swing.hitPlayer && !b.swing.hitPlayer) {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const ab = Math.atan2(b.y - a.y, b.x - a.x);
    if (d < SWORD_R * 2 && angDiff(a.swing.angle, ab) < 1.4 && angDiff(b.swing.angle, ab + Math.PI) < 1.4) clash(a, b);
  }
  for (const p of players) {
    if (!swingActive(p)) continue;
    const q = players[1 - p.i];
    if (!p.swing.hitPlayer && inSwing(p, q.x, q.y, PLAYER_R)) {
      p.swing.hitPlayer = true;
      hurt(q, p.x, p.y);
    }
    for (const o of objects) {
      if (o.phase !== 'solid' || p.swing.hitObjects.has(o)) continue;
      const cp = closestPoint(o, p.x, p.y);
      if (inSwing(p, cp.x, cp.y)) {
        p.swing.hitObjects.add(o);
        splinter(o, cp, p);
      }
    }
    projectiles = projectiles.filter(pr => {
      if (pr.owner === p.i || !inSwing(p, pr.x, pr.y, 2)) return true;
      burst(pr.x, pr.y, ['#ffffff', '#fff6a0'], 6, 90);
      return false;
    });
  }
}

function updateProjectiles(dt) {
  projectiles = projectiles.filter(pr => {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (pr.life <= 0 || pr.x < -10 || pr.x > W + 10 || pr.y < -10 || pr.y > H + 10) return false;
    for (const p of players) {
      if (p.i === pr.owner) continue;
      if (Math.hypot(p.x - pr.x, p.y - pr.y) < PLAYER_R + 1.5 && hurt(p, pr.x - pr.vx, pr.y - pr.vy)) return false;
    }
    return true;
  });
}

function drawProjectile(pr) {
  const d = Math.hypot(pr.vx, pr.vy) || 1;
  const tx = pr.x - pr.vx / d * 3, ty = pr.y - pr.vy / d * 3;
  px(tx, ty, STYLE[pr.owner].body);
  px(pr.x - pr.vx / d * 1.5, pr.y - pr.vy / d * 1.5, STYLE[pr.owner].light);
  ctx.fillStyle = pr.color;
  ctx.fillRect(Math.round(pr.x) - 1, Math.round(pr.y) - 1, 2, 2);
  px(pr.x, pr.y, '#ffffff');
}

function drawSwing(p, x, y) {
  const s = p.swing;
  const prog = clamp((s.t - SWING_ACTIVE_START) / (SWING_ACTIVE_END - SWING_ACTIVE_START), 0, 1);
  const cur = s.angle - SWORD_ARC + 2 * SWORD_ARC * (1 - (1 - prog) ** 2);
  if (!s.clashed) {
    const fade = s.t > SWING_ACTIVE_END ? 1 - (s.t - SWING_ACTIVE_END) / (SWING_TIME - SWING_ACTIVE_END) : 1;
    for (let a = s.angle - SWORD_ARC; a <= cur; a += 0.09) {
      ctx.globalAlpha = clamp(fade * (1 - (cur - a) / (2 * SWORD_ARC)) * 0.85, 0, 1);
      for (let r = 10; r <= SWORD_R; r++) px(x + Math.cos(a) * r, y + Math.sin(a) * r, r >= SWORD_R - 1 ? '#ffffff' : STYLE[p.i].light);
    }
    ctx.globalAlpha = 1;
  }
  drawSwordLine(x, y, cur, 6, 14);
}

function drawPlayer(p) {
  const x = Math.round(p.x), y = Math.round(p.y) + Math.round(Math.sin(globalTime * 4 + p.bob));
  const blink = p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0;
  const behind = p.fy < -0.3;
  const facing = Math.atan2(p.fy, p.fx);
  if (!p.swing && !p.dead && behind) drawSwordLine(x, y, facing, 7, 11);
  if (!blink) {
    ctx.save();
    ctx.globalAlpha = p.dead ? 0.7 : 0.92;
    ctx.translate(x - 6, y - 7);
    drawGhostSprite(p.i, Math.floor(globalTime * 4 + p.i) % 2, Math.round(p.fx), Math.round(p.fy), p.dead);
    if (p.flash > 0) {
      ctx.globalAlpha = 1;
      ctx.drawImage(ghostWhite[p.i], 0, 0);
    }
    ctx.restore();
  }
  if (p.dead) return;
  if (p.swing) drawSwing(p, x, y);
  else if (!behind) drawSwordLine(x, y, facing, 7, 11);
}

function drawHud() {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, W, HUD_H);
  drawText('ROT', 4, 5, 1, STYLE[0].text);
  drawText('BLAU', W - 4, 5, 1, STYLE[1].text, 'right');
  for (let k = 0; k < MAX_LIVES; k++) {
    ctx.drawImage(k < players[0].lives ? heartFull[0] : heartEmpty, 20 + k * 9, 4);
    ctx.drawImage(MAX_LIVES - 1 - k < players[1].lives ? heartFull[1] : heartEmpty, W - 67 + k * 9, 4);
  }
}

// ---------- Play loop ----------

function updatePlay(dt) {
  if (hitstop > 0) {
    hitstop -= dt;
    return;
  }
  roundTime += dt;
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    if (objects.length < 9) spawnObject();
    spawnTimer = Math.max(0.55, 1.4 - roundTime * 0.01) * rand(0.7, 1.3);
  }
  for (const p of players) updatePlayer(p, dt);
  separatePlayers();
  updateObjects(dt);
  resolveCombat();
  collidePlayersWithObjects();
  updateProjectiles(dt);
  updateParticles(dt);
}

function renderPlay() {
  drawShaft();
  for (const o of objects) if (o.phase === 'approach') drawObject(o);
  for (const o of objects) if (o.phase === 'solid') drawObject(o);
  for (const pr of projectiles) drawProjectile(pr);
  for (const p of players) drawPlayer(p);
  for (const o of objects) if (o.phase === 'pass') drawObject(o);
  drawParticles();
  drawHud();
}

// ---------- Cutscene ----------

function startCutscene() {
  cs = { t: 0, loser: koLoser.i, winner: 1 - koLoser.i, loserLanded: false, boom: false, stood: false, flash: 0, ring: -1, cracks: [] };
  particles = [];
  projectiles = [];
  setState('cutscene');
}

function dust(x, y, n) {
  for (let k = 0; k < n; k++) {
    addParticle({ x: x + rand(-8, 8), y, vx: rand(-40, 40), vy: rand(-30, -8), grav: 40, drag: 2, color: pick(['#8a84a0', '#6a6680']), life: rand(0.5, 0.9), size: 2 });
  }
}

function explode(x, y) {
  cs.flash = 1;
  cs.ring = 0;
  shake = 8;
  for (let k = 0; k < 60; k++) {
    const a = rand(-Math.PI, 0), s = rand(40, 170);
    addParticle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grav: 160, drag: 1.5, color: pick(['#fff6c0', '#ffd040', '#ff8020', '#e04010']), life: rand(0.3, 0.9), size: pick([1, 2, 2, 3]), floor: FLOOR });
  }
  for (let k = 0; k < 18; k++) {
    const a = rand(-Math.PI * 0.9, -Math.PI * 0.1), s = rand(80, 200);
    addParticle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grav: 380, color: pick(['#5a5078', '#3a3352', '#8a84a0']), life: rand(1.2, 2), size: 2, floor: FLOOR - 1 });
  }
  for (let k = 0; k < 26; k++) {
    addParticle({ x: x + rand(-14, 14), y: y + rand(-6, 4), vx: rand(-15, 15), vy: rand(-25, -6), drag: 0.5, color: pick(['#4a4660', '#6a6680', '#8a86a0']), life: rand(1.2, 2.6), size: 3 });
  }
  for (let n = 0; n < 6; n++) {
    let cx = x + rand(-6, 6), cy = FLOOR + 1;
    const dir = n % 2 ? 1 : -1, steps = rand(8, 24);
    for (let s = 0; s < steps && cy < H; s++) {
      cs.cracks.push([cx | 0, cy | 0]);
      cx += dir * (Math.random() < 0.8 ? 1 : 0);
      cy += Math.random() < 0.3 ? 1 : 0;
    }
  }
}

function updateCutscene(dt) {
  cs.t += dt;
  cs.flash = Math.max(0, cs.flash - dt * 2.5);
  if (cs.ring >= 0) cs.ring += dt;
  if (!cs.loserLanded && cs.t >= CS_LOSER_LAND) {
    cs.loserLanded = true;
    dust(W / 2, FLOOR, 10);
    shake = 2;
  }
  if (!cs.boom && cs.t >= CS_WIN_LAND) {
    cs.boom = true;
    explode(W / 2, FLOOR - 10);
  }
  if (!cs.stood && cs.t >= CS_STAND) {
    cs.stood = true;
    dust(W / 2, FLOOR, 6);
  }
  updateParticles(dt);
  if (cs.t >= CS_TEXT && anyPressed(START_KEYS)) startRound();
}

function drawTowerInterior() {
  ctx.fillStyle = '#17142a';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1f1b36';
  for (let y = 0; y < FLOOR; y += 8) {
    for (let x = ((y / 8) % 2) * 8 - 8; x < W; x += 16) ctx.fillRect(x + 1, y + 1, 14, 6);
  }
  ctx.fillStyle = 'rgba(255,255,220,0.05)';
  for (let y = 0; y < FLOOR; y += 2) {
    const hw = Math.round(14 + y * 0.15);
    ctx.fillRect(W / 2 - hw, y, hw * 2, 2);
  }
  ctx.fillStyle = '#0f0d1c';
  ctx.fillRect(0, 0, 26, FLOOR);
  ctx.fillRect(W - 26, 0, 26, FLOOR);
  ctx.fillStyle = '#2a2546';
  ctx.fillRect(26, 0, 2, FLOOR);
  ctx.fillRect(W - 28, 0, 2, FLOOR);

  ctx.fillStyle = '#3a3352';
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  ctx.fillStyle = '#5a5078';
  ctx.fillRect(0, FLOOR, W, 1);
  ctx.fillStyle = '#2a2440';
  for (let r = 0; FLOOR + r * 7 < H; r++) {
    ctx.fillRect(0, FLOOR + 6 + r * 7, W, 1);
    for (let x = (r % 2) * 10; x < W; x += 20) ctx.fillRect(x, FLOOR + 1 + r * 7, 1, 5);
  }
  if (cs.boom) {
    ctx.fillStyle = '#241e36';
    ctx.fillRect(W / 2 - 22, FLOOR, 44, 2);
    ctx.fillStyle = '#140f20';
    for (const [x, y] of cs.cracks) ctx.fillRect(x, y, 1, 1);
  }
}

function renderCutscene() {
  drawTowerInterior();
  const t = cs.t, cx = W / 2;

  if (t >= CS_LOSER_START) {
    const k = clamp((t - CS_LOSER_START) / (CS_LOSER_LAND - CS_LOSER_START), 0, 1);
    const cy = lerp(-20, FLOOR - 6, k * k);
    if (k < 1) for (const dx of [-3, 3]) pixelLine(cx + dx, cy - 22, cx + dx, cy - 9, STYLE[cs.loser].dark);
    ctx.save();
    ctx.translate(cx, FLOOR);
    if (cs.boom) ctx.scale(1.15, 0.75);
    ctx.translate(0, Math.round(cy - FLOOR));
    ctx.rotate(-Math.PI / 2 * k);
    ctx.translate(-6, -7);
    drawGhostSprite(cs.loser, 0, 0, 0, true);
    ctx.restore();
  }

  if (t >= CS_WIN_START) {
    const land = FLOOR - 9;
    let bottom = land, sx = 1, sy = 1;
    if (t < CS_WIN_LAND) {
      const k = (t - CS_WIN_START) / (CS_WIN_LAND - CS_WIN_START);
      bottom = lerp(-10, land, k * k);
      for (const dx of [-5, -2, 2, 5]) pixelLine(cx + dx, bottom - 50 + Math.abs(dx) * 3, cx + dx, bottom - 15, STYLE[cs.winner].light);
    } else if (t < CS_STAND) {
      sx = 1.35;
      sy = 0.55;
    } else {
      const k = clamp((t - CS_STAND) / 0.4, 0, 1), e = easeOutBack(k);
      sx = lerp(1.35, 1, e);
      sy = lerp(0.55, 1, e);
      bottom = land - Math.sin(k * Math.PI) * 5;
    }
    ctx.save();
    ctx.translate(cx, Math.round(bottom));
    ctx.scale(sx, sy);
    ctx.translate(-6, -13);
    drawGhostSprite(cs.winner, Math.floor(globalTime * 4) % 2, 0, 0, false);
    ctx.restore();
    if (t >= CS_TEXT) {
      const lift = Math.round(clamp((t - CS_TEXT) / 0.25, 0, 1) * 6);
      ctx.drawImage(SWORD_SPRITE, cx + 7, Math.round(bottom) - 18 - lift);
      if (Math.floor(globalTime * 3) % 3 === 0) px(cx + 9, Math.round(bottom) - 19 - lift, '#ffffff');
    }
  }

  drawParticles();

  if (cs.ring >= 0 && cs.ring < 0.5) {
    const rr = cs.ring / 0.5 * 90;
    ctx.globalAlpha = 1 - cs.ring / 0.5;
    for (let a = 0; a < Math.PI * 2; a += 0.04) px(cx + Math.cos(a) * rr, FLOOR - 4 + Math.sin(a) * rr * 0.25, '#fff2b0');
    ctx.globalAlpha = 1;
  }
  if (cs.flash > 0) {
    ctx.fillStyle = `rgba(255,250,230,${cs.flash * 0.8})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (t >= CS_TEXT) {
    drawText(`${STYLE[cs.winner].name} GEWINNT!`, W / 2, 28, 4, STYLE[cs.winner].text, 'center');
    if (Math.floor(globalTime * 2) % 2 === 0) drawText('LEERTASTE / ENTER: NEUE RUNDE', W / 2, 58, 1, '#dddddd', 'center');
  }
  if (t < 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${1 - t / 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- Title ----------

function renderTitle() {
  drawShaft();
  const x0 = W / 2 - textWidth('GHOSTTOWER', 4) / 2;
  drawText('GHOST', x0, 26, 4, STYLE[0].text, 'left', '#000000');
  drawText('TOWER', x0 + 5 * 16, 26, 4, STYLE[1].text, 'left', '#000000');
  drawText('GEISTER-DUELL FUER 2 SPIELER', W / 2, 52, 1, '#b8b0d8', 'center');
  for (const g of titleGhosts) drawPlayer(g);
  drawText('ROT: WASD + LEERTASTE', W / 2, 104, 1, STYLE[0].text, 'center');
  drawText('BLAU: PFEILTASTEN + ENTER', W / 2, 112, 1, STYLE[1].text, 'center');
  drawText('WEICHE DEN OBJEKTEN AUS, SOBALD SIE SCHARF WERDEN.', W / 2, 126, 1, '#a8a0c8', 'center');
  drawText('SCHLAG SIE AN - DIE SPLITTER TREFFEN DEN GEGNER.', W / 2, 134, 1, '#a8a0c8', 'center');
  drawText('ANGRIFFE BLOCKEN ANGRIFFE UND SPLITTER.', W / 2, 142, 1, '#a8a0c8', 'center');
  if (Math.floor(globalTime * 2.5) % 2 === 0) drawText('LEERTASTE ODER ENTER ZUM STARTEN', W / 2, 160, 1, '#ffffff', 'center');
}

// ---------- Main loop ----------

function update(dt) {
  globalTime += dt;
  stateTime += dt;
  shake = Math.max(0, shake - dt * 18);
  if (state !== 'cutscene') updateShaft(dt);
  switch (state) {
    case 'title':
      if (anyPressed(START_KEYS)) startRound();
      break;
    case 'countdown':
      updateParticles(dt);
      if (stateTime >= 2.8) setState('play');
      break;
    case 'play':
      updatePlay(dt);
      break;
    case 'ko': {
      const sdt = dt * 0.3;
      updateObjects(sdt);
      updateProjectiles(sdt);
      updateParticles(sdt);
      if (stateTime >= 1.8) startCutscene();
      break;
    }
    case 'cutscene':
      updateCutscene(dt);
      break;
  }
}

function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  if (shake > 0) ctx.translate(Math.round(rand(-shake, shake)), Math.round(rand(-shake, shake)));
  switch (state) {
    case 'title':
      renderTitle();
      break;
    case 'countdown': {
      renderPlay();
      const n = 3 - Math.floor(stateTime / 0.7);
      drawText(n > 0 ? String(n) : 'LOS!', W / 2, H / 2 - 15, 6, '#ffffff', 'center');
      break;
    }
    case 'play':
      renderPlay();
      break;
    case 'ko':
      renderPlay();
      drawText('K.O.', W / 2, H / 2 - 15, 6, '#ffffff', 'center');
      if (stateTime > 1.3) {
        ctx.fillStyle = `rgba(255,255,255,${clamp((stateTime - 1.3) / 0.5, 0, 1)})`;
        ctx.fillRect(0, 0, W, H);
      }
      break;
    case 'cutscene':
      renderCutscene();
      break;
  }
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  pressed.clear();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
