'use strict';

const W = 384, H = 216;
const PLAYER_R = 5;
const MAX_LIVES = 5;
const MAX_SPEED = 88;
const SWING_SPEED = 55;
const ACCEL = 4.5;
const SWORD_R = 26;
const SWORD_ARC = 1.4;
const SWING_TIME = 0.26;
const SWING_ACTIVE_START = 0.03;
const SWING_ACTIVE_END = 0.19;
const SWING_COOLDOWN = 0.42;
const INVULN_TIME = 1.1;
const PASS_TIME = 0.35;
const MAX_OBJECTS = 9;
const PROJECTILE_HOMING = 1.6;
const FALL_SPEED = 1.0;
const FLOOR = H - 34;
const START_KEYS = ['Space', 'Enter', 'NumpadEnter'];

const TOWER_SIZE = 206;
const TOWER = { x0: (W - TOWER_SIZE) / 2, y0: (H - TOWER_SIZE) / 2, x1: (W + TOWER_SIZE) / 2, y1: (H + TOWER_SIZE) / 2 };
const CROWN = 9, FACE = 22;
const INNER = { x0: TOWER.x0 + CROWN, y0: TOWER.y0 + CROWN, x1: TOWER.x1 - CROWN, y1: TOWER.y1 - CROWN };
const ARENA = { x0: INNER.x0 + FACE, y0: INNER.y0 + FACE, x1: INNER.x1 - FACE, y1: INNER.y1 - FACE };
const ACX = (ARENA.x0 + ARENA.x1) / 2, ACY = (ARENA.y0 + ARENA.y1) / 2;
const AHW = (ARENA.x1 - ARENA.x0) / 2, AHH = (ARENA.y1 - ARENA.y0) / 2;
const FOG = '#f6d2e2';
const EFFECT_SHADOW = '#1a0a18';

const CS_LOSER_START = 0.4, CS_LOSER_LAND = 1.0;
const CS_WIN_START = 1.6, CS_WIN_LAND = 1.95;
const CS_STAND = 3.1, CS_TEXT = 3.7;

const CONTROLS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', attack: ['Space'] },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', attack: ['Enter', 'NumpadEnter'] },
];

const STYLE = [
  { name: 'ROT', body: '#e8343c', light: '#ffc0b0', dark: '#7a1420', edge: '#ff8a3a', text: '#ff7a84' },
  { name: 'BLAU', body: '#2e7cf0', light: '#c0e8ff', dark: '#14306a', edge: '#5ae8ff', text: '#7ab8ff' },
];

const LEAF_COLORS = ['#3fa82a', '#7ae03a', '#c8ff6a', '#2a7a22'];
const FLOWER_COLORS = ['#ff5ab4', '#ffe04a', '#5af0ff', '#ffffff', '#ff8a3a', '#c07aff'];
const MUSHROOM_COLORS = ['#ff4adf', '#3affe0', '#ffe040', '#7aff5a'];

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

function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

function mixHex(a, b, t) {
  const na = parseInt(a.slice(1), 16), nb = parseInt(b.slice(1), 16);
  const ch = s => Math.round(lerp((na >> s) & 255, (nb >> s) & 255, t));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}
