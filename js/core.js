'use strict';

const W = 576, H = 324;
const PLAYER_R = 5;
const MAX_LIVES = 10;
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
const PROJECTILE_HOMING = 0.9;
const FALL_SPEED = 1.0;
const FLOOR = H - 34;
const START_KEYS = ['Space', 'Enter', 'NumpadEnter'];

const TOWER_SIZE = 316, ROOF = 18, FACE = 40, TOWER_CHAMFER = 0.66;
const ACX = W / 2, ACY = H / 2;
const R_OUT = TOWER_SIZE / 2, R_IN = R_OUT - ROOF, R_ARENA = R_IN - FACE;
const AHW = R_ARENA, AHH = R_ARENA;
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
  { name: 'ROT', body: '#e8343c', light: '#ffc0b0', dark: '#7a1420', edge: '#ff8a3a', rim: '#ff8a7a', glow: '#ff4a5a', text: '#ff7a84' },
  { name: 'BLAU', body: '#2e7cf0', light: '#c0e8ff', dark: '#14306a', edge: '#5ae8ff', rim: '#7ab8ff', glow: '#4a9aff', text: '#7ab8ff' },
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

/** Distance measure whose level sets are the tower's chamfered octagon. */
const towerMetric = (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy), (Math.abs(dx) + Math.abs(dy)) * TOWER_CHAMFER);

function towerNormal(dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if ((ax + ay) * TOWER_CHAMFER >= Math.max(ax, ay)) return [Math.sign(dx) / Math.SQRT2, Math.sign(dy) / Math.SQRT2];
  return ax >= ay ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
}

function clampToShape(x, y, lim) {
  let dx = clamp(x - ACX, -lim, lim), dy = clamp(y - ACY, -lim, lim);
  const excess = Math.abs(dx) + Math.abs(dy) - lim / TOWER_CHAMFER;
  if (excess > 0) {
    dx -= Math.sign(dx) * excess / 2;
    dy -= Math.sign(dy) * excess / 2;
  }
  return [ACX + dx, ACY + dy];
}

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
