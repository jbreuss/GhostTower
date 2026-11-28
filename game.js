'use strict';

const W = 320, H = 180;
const HUD_H = 14;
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
const FALL_SPEED = 2.0;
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

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

// ---------- Music ----------

const Sound = (() => {
  const VOLUME = 0.5;
  const STEP = 60 / 150 / 2;
  const LEAD = ('D5 . A4 D5 F5 E5 D5 C5  A4 - - . G4 A4 C5 .  D5 . A4 D5 F5 G5 A5 G5  F5 E5 D5 C5 D5 - - . ' +
    'F5 . G5 A5 . A5 C6 A5  G5 . F5 E5 . C5 D5 E5  F5 E5 D5 C5 A4 . C5 .  D5 - - - . . . .').trim().split(/\s+/);
  const BASS_ROOTS = ['D3', 'C3', 'D3', 'A2', 'F2', 'C3', 'A2', 'D3'];
  const BASS_PATTERN = { 0: 0, 2: 12, 3: 0, 4: 0, 6: 12, 7: 0 };
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = n => {
    const m = /^([A-G])(#?)(\d)$/.exec(n);
    return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] ? 1 : 0);
  };
  const freq = m => 440 * 2 ** ((m - 69) / 12);
  const lead = LEAD.map((tok, i) => {
    if (tok === '.' || tok === '-') return null;
    let len = 1;
    while (LEAD[i + len] === '-') len++;
    return { m: midi(tok), len };
  });

  let ac = null, master = null, musicBus = null, sfxBus = null, leadBus = null, noiseBuf = null, droneGain = null;
  let timer = null, drone = [], nextTime = 0, step = 0, wanted = 'off', muted = false;
  try { muted = localStorage.getItem('ghosttower-muted') === '1'; } catch { }

  function unlock() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = VOLUME;
      master.connect(ac.destination);
      musicBus = ac.createGain();
      musicBus.gain.value = muted ? 0 : 1;
      musicBus.connect(master);
      sfxBus = ac.createGain();
      sfxBus.connect(master);
      leadBus = ac.createBiquadFilter();
      leadBus.type = 'lowpass';
      leadBus.frequency.value = 2600;
      leadBus.connect(musicBus);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    apply();
  }

  function tone(type, f, t, dur, vol, dest = musicBus, f1 = 0) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.setValueAtTime(vol, t + Math.max(0.02, dur * 0.6));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(t, cutoff, dur, vol, dest = musicBus, type = 'highpass', cutoffEnd = 0) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf;
    s.loop = true;
    f.type = type;
    f.frequency.setValueAtTime(cutoff, t);
    if (cutoffEnd) f.frequency.exponentialRampToValueAtTime(cutoffEnd, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(dest);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  function kick(t, dest = musicBus, vol = 0.35) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + 0.2);
  }

  function playStep(s, t) {
    const bar = Math.floor(s / 8), b = s % 8;
    const n = lead[s];
    if (n) {
      const dur = n.len * STEP * 0.95;
      tone('square', freq(n.m), t, dur, 0.05, leadBus);
      tone('triangle', freq(n.m - 12), t, dur, 0.04, leadBus);
    }
    if (b in BASS_PATTERN) tone('triangle', freq(midi(BASS_ROOTS[bar]) + BASS_PATTERN[b]), t, STEP * 0.9, 0.16);
    if (b === 0 || b === 4) kick(t);
    if (b === 2 || b === 6) noise(t, 1800, 0.12, 0.09);
    if (b % 2 === 1) noise(t, 7000, 0.04, 0.035);
  }

  function schedule() {
    while (nextTime < ac.currentTime + 0.15) {
      playStep(step, nextTime);
      nextTime += STEP;
      step = (step + 1) % lead.length;
    }
  }

  function startLoop() {
    step = 0;
    nextTime = ac.currentTime + 0.05;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    droneGain = ac.createGain();
    droneGain.gain.setValueAtTime(0.0001, ac.currentTime);
    droneGain.gain.exponentialRampToValueAtTime(0.03, ac.currentTime + 1);
    f.connect(droneGain);
    droneGain.connect(musicBus);
    drone = ['D2', 'A2'].map(n => {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq(midi(n));
      o.connect(f);
      o.start();
      return o;
    });
    schedule();
    timer = setInterval(schedule, 25);
  }

  function stopLoop() {
    clearInterval(timer);
    timer = null;
    const t = ac.currentTime;
    droneGain.gain.setTargetAtTime(0.0001, t, 0.15);
    drone.forEach(o => o.stop(t + 0.8));
    drone = [];
  }

  function apply() {
    if (!ac) return;
    if (wanted === 'loop' && !timer) startLoop();
    if (wanted !== 'loop' && timer) stopLoop();
  }

  function fanfare() {
    if (!ac) return;
    const t = ac.currentTime + 0.05, u = 0.13;
    for (const [n, s, l] of [['D5', 0, 1], ['F#5', 1, 1], ['A5', 2, 1], ['D6', 3, 6]]) {
      tone('square', freq(midi(n)), t + s * u, l * u, 0.06, leadBus);
      tone('triangle', freq(midi(n) - 12), t + s * u, l * u, 0.05, leadBus);
    }
    tone('square', freq(midi('A4')), t + 3 * u, 6 * u, 0.03, leadBus);
    tone('square', freq(midi('F#4')), t + 3 * u, 6 * u, 0.03, leadBus);
    tone('triangle', freq(midi('D3')), t + 3 * u, 6 * u, 0.18);
    kick(t + 3 * u);
    noise(t + 3 * u, 1500, 0.5, 0.1);
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('ghosttower-muted', muted ? '1' : '0'); } catch { }
    if (musicBus) musicBus.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.05);
  }

  const SFX = {
    swing: t => noise(t, 900, 0.14, 0.16, sfxBus, 'bandpass', 3500),
    hit: t => {
      kick(t, sfxBus, 0.5);
      noise(t, 3000, 0.18, 0.2, sfxBus, 'lowpass', 300);
      tone('square', 220, t, 0.12, 0.06, sfxBus, 90);
    },
    clash: t => {
      tone('square', 1320, t, 0.3, 0.05, sfxBus);
      tone('square', 1975, t, 0.25, 0.035, sfxBus);
      noise(t, 4000, 0.08, 0.15, sfxBus);
    },
    splinter: t => {
      noise(t, 1200, 0.16, 0.22, sfxBus, 'bandpass', 300);
      tone('square', 180, t, 0.06, 0.05, sfxBus, 90);
    },
    block: t => {
      tone('square', 1500, t, 0.07, 0.04, sfxBus, 2200);
      noise(t, 5000, 0.05, 0.08, sfxBus);
    },
    land: t => tone('sine', 110, t, 0.18, 0.12, sfxBus, 45),
    ko: t => {
      tone('square', 660, t, 0.7, 0.06, sfxBus, 80);
      tone('triangle', 330, t, 0.7, 0.08, sfxBus, 40);
    },
    thud: t => {
      kick(t, sfxBus, 0.5);
      noise(t, 800, 0.25, 0.15, sfxBus, 'lowpass', 100);
    },
    explosion: t => {
      kick(t, sfxBus, 0.7);
      noise(t, 2500, 1.4, 0.6, sfxBus, 'lowpass', 80);
      tone('sawtooth', 90, t, 0.8, 0.12, sfxBus, 30);
    },
    beep: t => tone('square', 660, t, 0.12, 0.06, sfxBus),
    go: t => tone('square', 990, t, 0.3, 0.07, sfxBus),
  };

  return {
    unlock, fanfare, toggleMute,
    sfx(name) { if (ac) SFX[name](ac.currentTime + 0.005); },
    play(mode) { wanted = mode; apply(); },
    isMuted: () => muted,
  };
})();

// ---------- Input ----------

const keys = new Set();
const pressed = new Set();
const GAME_KEYS = new Set(CONTROLS.flatMap(c => [c.up, c.down, c.left, c.right, ...c.attack]));

addEventListener('keydown', e => {
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  Sound.unlock();
  if (e.code === 'KeyM' && !e.repeat) Sound.toggleMute();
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

const GHOST_BODY = [
  '......PP......',
  '.....PLLP.....',
  '....KKPPKK....',
  '...KHHHHHHK...',
  '..KHMMMMMMHK..',
  '..KMMMMMMMMK..',
  '.KGGGGGGGGGGK.',
  '.OBBBBBBBBBBO.',
  'OLBBBBBBBBBBBO',
  'OLBBBBBBBBBBBO',
  'OBBBBBBBBBBBBO',
  'OBBBBBBBBBBBDO',
  'OBBBBBBBBBBBDO',
  'OBBBBBBBBBBDDO',
];
const GHOST_TAILS = [
  ['OBBBOOBBOOBBBO', '.OOO..OO..OOO.'],
  ['OBBOOBBBBOOBBO', '.OO..OOOO..OO.'],
];

const ghostSprites = STYLE.map(st => GHOST_TAILS.map(tail => spriteFromRows([...GHOST_BODY, ...tail], {
  O: st.dark, B: st.body, L: st.light, D: st.dark, P: st.body,
  K: '#2a2a36', H: '#e0e4f0', M: '#9098b0', G: '#d4a030',
})));
const ghostWhite = ghostSprites.map(frames => silhouette(frames[0], '#ffffff'));
const ghostTint = STYLE.map((st, i) => silhouette(ghostSprites[i][0], st.light));

const HEART_ROWS = ['.HH.HH.', 'HLHHHHH', 'HHHHHHH', '.HHHHH.', '..HHH..', '...H...'];
const heartFull = STYLE.map(st => spriteFromRows(HEART_ROWS, { H: st.body, L: '#ffffff' }));
const heartEmpty = spriteFromRows(HEART_ROWS, { H: '#3a2c34', L: '#3a2c34' });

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
  '.OGO.',
  '..O..',
], { O: '#1a1030', W: '#ffffff', S: '#c8d0dc', G: '#e8b030', H: '#7a4a20' });

const vignette = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d');
  const grd = g.createRadialGradient(W / 2, H / 2, 70, W / 2, H / 2, 200);
  grd.addColorStop(0, 'rgba(0,0,0,0)');
  grd.addColorStop(1, 'rgba(0,0,0,0.65)');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  return c;
})();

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

function makeRock(r = Math.floor(rand(6, 12))) {
  const bumps = Array.from({ length: 9 }, () => rand(-0.9, 0.9));
  const pal = ['#241c20', '#4e4046', '#76666a', '#a39088'];
  const moss = Math.random() < 0.4;
  const sprite = paintCircle(r + 1, (dx, dy, d) => {
    const seg = Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 9) % 9;
    const R = r + bumps[seg];
    if (d > R) return null;
    if (d > R - 1) return pal[0];
    const s = lightOf(dx, dy, r) + rand(-0.15, 0.15);
    if (moss && s > 0.3 && Math.random() < 0.5) return Math.random() < 0.5 ? '#4a6a34' : '#6a8a44';
    return pal[s > 0.35 ? 3 : s > -0.25 ? 2 : 1];
  });
  addCracks(sprite, pal[0], r);
  return { shape: 'circle', r, sprite, chip: '#a39088' };
}

function makeRockCluster() {
  return Array.from({ length: 3 }, (_, k) => {
    const a = k * Math.PI * 2 / 3 + rand(-0.4, 0.4);
    return Object.assign(makeRock(Math.floor(rand(5, 8))), { ox: Math.cos(a) * 16, oy: Math.sin(a) * 12 });
  });
}

function makeBeam() {
  const len = Math.floor(rand(34, 66)), horiz = Math.random() < 0.5;
  const w = horiz ? len : 8, h = horiz ? 8 : len, T = 8;
  const grain = Array.from({ length: T }, () => ({ on: Math.random() < 0.5, off: Math.floor(rand(0, 11)) }));
  const sprite = paint(w, h, (x, y) => {
    const u = horiz ? x : y, v = horiz ? y : x;
    if (v === 0 || v === T - 1 || u === 0 || u === len - 1) return '#2e1a0c';
    if ((u === 3 || u === len - 4) && v === T >> 1) return '#c8c8d0';
    if (v === 1) return '#b47c46';
    if (v === T - 2) return '#5a3618';
    if (grain[v].on && (u + grain[v].off) % 11 < 5) return '#74482a';
    return '#8c5c30';
  });
  return { shape: 'rect', w, h, sprite, chip: '#c08850' };
}

function makeBarrel() {
  const r = Math.floor(rand(7, 10));
  const sprite = paintCircle(r, (dx, dy, d) => {
    if (d > r - 0.6) return '#24160c';
    const s = lightOf(dx, dy, r);
    if (Math.abs(d - (r - 1.8)) < 0.7) return s > 0.2 ? '#a8aebc' : '#5e6270';
    if (Math.abs(d - (r - 3.2)) < 0.5) return '#3a2412';
    if (d < 1) return '#1a0e06';
    if (s > 0.5) return '#a8743e';
    return Math.floor((dx + r) / 3) % 2 ? '#8c5c30' : '#7a4e28';
  });
  return { shape: 'circle', r, sprite, chip: '#a8743e', drift: true };
}

function makeCrate() {
  const s = Math.floor(rand(13, 19));
  const sprite = paint(s, s, (x, y) => {
    if (x === 0 || y === 0 || x === s - 1 || y === s - 1) return '#2a180a';
    if ((x === 1 || x === s - 2) && (y === 1 || y === s - 2)) return '#c8c8d0';
    if (x < 3 || y < 3 || x > s - 4 || y > s - 4) return x < 2 || y < 2 ? '#b07a44' : '#6a4420';
    if (Math.abs(x - y) < 1.2 || Math.abs(x + y - (s - 1)) < 1.2) return '#a06a38';
    if (Math.abs(x - y) < 2 || Math.abs(x + y - (s - 1)) < 2) return '#4a2c14';
    return y % 4 === 0 ? '#5e3c1c' : '#7e5228';
  });
  return { shape: 'rect', w: s, h: s, sprite, chip: '#b07a44' };
}

function makeColumn() {
  const L = Math.floor(rand(38, 58)), T = 12, horiz = Math.random() < 0.5;
  const jagA = Array.from({ length: T }, () => Math.floor(rand(0, 3)));
  const jagB = Array.from({ length: T }, () => Math.floor(rand(0, 3)));
  const sprite = paint(horiz ? L : T, horiz ? T : L, (x, y) => {
    const u = horiz ? x : y, v = horiz ? y : x;
    if (u < jagA[v] || u > L - 1 - jagB[v]) return null;
    if (v === 0 || v === T - 1 || u === jagA[v] || u === L - 1 - jagB[v]) return '#2e2a28';
    if (v === 1) return '#d8d0c0';
    if (v === T - 2) return '#5a544c';
    if (v % 3 === 0) return '#7a746a';
    return v < T / 2 ? '#b0a898' : '#948c7e';
  });
  return { shape: 'rect', w: horiz ? L : T, h: horiz ? T : L, sprite, chip: '#c8c0b0' };
}

function makeBell() {
  const r = Math.floor(rand(8, 11));
  const pal = ['#5a3c10', '#a07424', '#d4a440', '#ffe08a'];
  const sprite = paintCircle(r, (dx, dy, d) => {
    if (d > r - 0.6) return '#2a1806';
    if (Math.abs(d - (r - 2)) < 0.5) return '#6a4a14';
    if (d < 1.6) return '#1a1008';
    const s = lightOf(dx, dy, r);
    return pal[s > 0.55 ? 3 : s > 0.1 ? 2 : s > -0.4 ? 1 : 0];
  });
  return { shape: 'circle', r, sprite, chip: '#ffd060', glow: [{ dx: 0, dy: 0, r: r + 6, color: '#ffc040', a: 0.25 }] };
}

function makeChandelier() {
  const r = Math.floor(rand(11, 14));
  const candles = Array.from({ length: 6 }, (_, k) => ({
    x: Math.round(Math.cos(k * Math.PI / 3) * (r - 2)),
    y: Math.round(Math.sin(k * Math.PI / 3) * (r - 2)),
  }));
  const sprite = paintCircle(r, (dx, dy, d) => {
    for (const c of candles) {
      if (Math.abs(dx - c.x) <= 1 && Math.abs(dy - c.y) <= 1) return dx === c.x && dy === c.y ? '#fff0b0' : '#e8dcc0';
    }
    const ring = Math.abs(d - (r - 2)) < 1.1;
    const spoke = d < r - 2 && Math.min(Math.abs(dx), Math.abs(dy)) < 0.8;
    if (ring || spoke || d < 2.2) return lightOf(dx, dy, r) > 0.2 ? '#7a7a88' : '#3a3a46';
    return null;
  });
  return {
    shape: 'circle', r: r - 1, sprite, chip: '#fff0b0',
    glow: candles.map(c => ({ dx: c.x, dy: c.y, r: 8, color: '#ffb040', a: 0.7, flicker: true })),
  };
}

const HERALDRY = [['#a02828', '#e8d8b0'], ['#284ca0', '#e8c040'], ['#2a7a3a', '#e8e8e8'], ['#5a2a8a', '#e8c040']];

function makeShield() {
  const r = Math.floor(rand(8, 11));
  const [c1, c2] = pick(HERALDRY);
  const split = Math.random() < 0.5;
  const sprite = paintCircle(r, (dx, dy, d) => {
    if (d > r - 0.6) return '#2a1c08';
    if (d > r - 2) return lightOf(dx, dy, r) > 0 ? '#e8c060' : '#a07a30';
    if (d < 2.2) return lightOf(dx, dy, 2) > 0 ? '#ffffff' : '#9aa0b0';
    if (split) return dx < 0 ? c1 : c2;
    return (dx < 0) !== (dy < 0) ? c1 : c2;
  });
  return { shape: 'circle', r, sprite, chip: '#e8c060' };
}

function makeSpikeball() {
  const core = 5, R = 8;
  const pal = ['#22222a', '#44444f', '#6c6c7a', '#a8a8b8'];
  const sprite = paintCircle(R, (dx, dy, d) => {
    if (d <= core) {
      if (d > core - 0.8) return pal[0];
      const s = lightOf(dx, dy, core);
      return pal[s > 0.4 ? 3 : s > -0.2 ? 2 : 1];
    }
    const a = Math.atan2(dy, dx), near = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
    if (Math.abs(Math.sin(a - near)) * d < (R - d) * 0.45 + 0.3) return lightOf(dx, dy, R) > 0 ? '#b8b8c8' : '#5a5a68';
    return null;
  });
  return { shape: 'circle', r: 6, sprite, chip: '#b8b8c8', drift: true };
}

function makeChest() {
  const w = 20, h = 14;
  const sprite = paint(w, h, (x, y) => {
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) return '#24140a';
    if (x >= 8 && x <= 11 && y >= 5 && y <= 8) return (x === 9 || x === 10) && y === 7 ? '#1a0e06' : '#f0c850';
    if (x === 3 || x === 4 || x === w - 4 || x === w - 5) return y === 1 ? '#fff0a0' : '#d4a440';
    if (y === 5) return '#3a2210';
    if (y === 1) return '#b07a44';
    if (y < 5) return '#8c5c30';
    return x % 5 === 0 ? '#5e3c1c' : '#7a4e28';
  });
  return { shape: 'rect', w, h, sprite, chip: '#f0c850', glow: [{ dx: 0, dy: 0, r: 12, color: '#ffd060', a: 0.15 }] };
}

function makeCauldron() {
  const r = Math.floor(rand(9, 12));
  const bubbles = Array.from({ length: 4 }, () => [Math.round(rand(-r / 2, r / 2)), Math.round(rand(-r / 2, r / 2))]);
  const sprite = paintCircle(r, (dx, dy, d) => {
    if (d > r - 0.6) return '#121218';
    if (d > r - 2.2) return lightOf(dx, dy, r) > 0.1 ? '#7a7a88' : '#3a3a46';
    if (bubbles.some(([bx, by]) => Math.abs(dx - bx) + Math.abs(dy - by) <= 1)) return '#b8ff9a';
    if (d > r - 3.2) return '#1a6a2a';
    return lightOf(dx, dy, r) > 0.3 ? '#6ae060' : '#3ab040';
  });
  return {
    shape: 'circle', r, sprite, chip: '#8aff7a',
    glow: [{ dx: 0, dy: 0, r: r + 12, color: '#40ff60', a: 0.35, flicker: true }],
  };
}

const OBJECT_TYPES = [
  [3, () => makeRock()], [1, makeRockCluster], [2, makeBeam], [2, makeBarrel], [2, makeCrate],
  [1.5, makeColumn], [1, makeBell], [1, makeChandelier], [1, makeShield], [1.5, makeSpikeball],
  [1, makeChest], [1, makeCauldron],
];
const OBJECT_WEIGHT = OBJECT_TYPES.reduce((s, [w]) => s + w, 0);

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

function drawGhostSprite(i, frame, ex, ey, dead) {
  ctx.drawImage(ghostSprites[i][frame], 0, 0);
  ctx.fillStyle = '#1a1030';
  if (dead) {
    for (const ox of [3, 8]) {
      for (const [a, b] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) ctx.fillRect(ox + a, 8 + b, 1, 1);
    }
    return;
  }
  const lx = 4 + ex, rx = 8 + ex, ty = 8 + ey;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(lx, ty, 2, 3);
  ctx.fillRect(rx, ty, 2, 3);
  ctx.fillStyle = '#1a1030';
  const py = ty + (ey < 0 ? 0 : 1);
  ctx.fillRect(lx + (ex < 0 ? 0 : 1), py, 1, 2);
  ctx.fillRect(rx + (ex > 0 ? 1 : 0), py, 1, 2);
}

function drawBlade(x, y, a, r0, r1) {
  const c = Math.cos(a), s = Math.sin(a);
  px(x + c * (r0 - 2), y + s * (r0 - 2), '#e8b030');
  px(x + c * (r0 - 1), y + s * (r0 - 1), '#6a3a18');
  for (let k = -2; k <= 2; k++) px(x + c * r0 - s * k, y + s * r0 + c * k, k === 0 ? '#fff0a0' : '#d49a28');
  for (let r = r0 + 1; r <= r1; r++) {
    const tip = r >= r1 - 1;
    px(x + c * r - s * 0.8, y + s * r + c * 0.8, tip ? '#ffffff' : '#8a94a8');
    px(x + c * r, y + s * r, tip ? '#ffffff' : '#d8e0ea');
  }
}

function drawBanner(cx, y0, w, len, color, dir = 1) {
  w = Math.max(2, Math.round(w));
  len = Math.max(2, Math.round(len));
  const x0 = Math.round(cx - w / 2);
  for (let i = 0; i < len; i++) {
    const f = i / len, y = Math.round(y0 + dir * i);
    const notch = f > 0.78 ? Math.round(w * (f - 0.78) * 2.2) : 0;
    const a = Math.floor((w - notch) / 2);
    ctx.fillStyle = i === 0 ? '#3a2a10' : color;
    if (notch > 0) {
      ctx.fillRect(x0, y, a, 1);
      ctx.fillRect(x0 + w - a, y, a, 1);
    } else {
      ctx.fillRect(x0, y, w, 1);
    }
    if (i > 0 && a > 0) {
      ctx.fillStyle = '#d4a030';
      ctx.fillRect(x0, y, 1, 1);
      ctx.fillRect(x0 + w - 1, y, 1, 1);
    }
  }
  const es = Math.max(1, Math.round(w / 4));
  ctx.fillStyle = '#e8c040';
  ctx.fillRect(Math.round(cx - es / 2), Math.round(y0 + dir * len * 0.4 - es / 2), es, es);
}

function drawTorch(x, y, k, seed) {
  const flicker = Math.sin(globalTime * 20 + seed * 3) * 0.5 + 0.5;
  drawGlow(x, y, '#ff9030', (26 + flicker * 4) * k, 0.6);
  const fw = Math.max(1, Math.round(3 * k)), fh = Math.max(1, Math.round(5 * k));
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(Math.round(x - fw / 2), Math.round(y + fh / 2), fw, Math.max(1, Math.round(fh * 0.6)));
  ctx.fillStyle = flicker > 0.5 ? '#ff8020' : '#ffa030';
  ctx.fillRect(Math.round(x - fw / 2), Math.round(y - fh / 2), fw, fh);
  if (fw > 1) {
    ctx.fillStyle = '#ffe890';
    ctx.fillRect(Math.round(x - fw / 4), Math.round(y - fh / 6), Math.max(1, fw >> 1), Math.max(1, fh >> 1));
  }
}

// ---------- Falling tower shaft ----------

const CX = W / 2, CY = H / 2 + 6;
const hwAt = d => (W / 2 + 8) / d;
const hhAt = d => (H / 2 + 8) / d;
const rings = Array.from({ length: 8 }, (_, i) => ({ d: 0.9 + i, id: i }));
const newSpeck = d => ({ a: rand(0, Math.PI * 2), r: rand(0.3, 1.2), d: d ?? rand(0.9, 8.9), ember: Math.random() < 0.3 });
const specks = Array.from({ length: 50 }, () => newSpeck());
const BANNER_COLORS = ['#8a1a2a', '#1a3a8a', '#1a5a2a', '#4a1a6a'];

function wallColor(d, bright = 0) {
  const t = clamp((d - 0.9) / 8, 0, 1) ** 0.6;
  return `rgb(${Math.round(lerp(74, 16, t) + bright)},${Math.round(lerp(60, 11, t) + bright)},${Math.round(lerp(58, 18, t) + bright)})`;
}

function updateShaft(dt) {
  for (const r of rings) {
    r.d -= dt * FALL_SPEED;
    if (r.d < 0.9) {
      r.d += 8;
      r.id += 8;
    }
  }
  for (let k = 0; k < specks.length; k++) {
    specks[k].d -= dt * FALL_SPEED;
    if (specks[k].d < 0.5) specks[k] = newSpeck(8.9);
  }
}

function fillDepthRect(d, color) {
  const hw = hwAt(d), hh = hhAt(d);
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(CX - hw), Math.round(CY - hh), Math.round(hw * 2), Math.round(hh * 2));
}

function drawJoints(d0, d1, seed, color) {
  const ox = hwAt(d0), oy = hhAt(d0), ix = hwAt(d1), iy = hhAt(d1);
  const step = 14 / d0, off = (seed % 2) * step / 2;
  ctx.fillStyle = color;
  const th = Math.max(1, Math.round(oy - iy)), tw = Math.max(1, Math.round(ox - ix));
  for (let x = CX - ix + off; x < CX + ix; x += step) {
    ctx.fillRect(Math.round(x), Math.round(CY - oy), 1, th);
    ctx.fillRect(Math.round(x), Math.round(CY + iy), 1, th);
  }
  for (let y = CY - iy + off; y < CY + iy; y += step) {
    ctx.fillRect(Math.round(CX - ox), Math.round(y), tw, 1);
    ctx.fillRect(Math.round(CX + ix), Math.round(y), tw, 1);
  }
}

function drawRingDecor(r) {
  const dm = r.d + 0.5;
  if (r.d < 0.95) return;
  if (r.id % 2 === 0) {
    const along = ((r.id * 37) % 50) / 50 - 0.5;
    const side = (r.id >> 1) % 4;
    let tx, ty;
    if (side < 2) {
      tx = CX + along * 1.6 * hwAt(dm);
      ty = side === 0 ? CY - hhAt(dm) : CY + hhAt(dm);
    } else {
      tx = side === 2 ? CX - hwAt(dm) : CX + hwAt(dm);
      ty = CY + along * 1.6 * hhAt(dm);
    }
    if (tx > -10 && tx < W + 10 && ty > -10 && ty < H + 10) drawTorch(tx, ty, 1 / dm, r.id);
  }
  if (r.id % 3 === 1) {
    const along = ((r.id * 53) % 40) / 40 - 0.5;
    const top = Math.floor(r.id / 3) % 2 === 0;
    const y0 = top ? CY - hhAt(r.d) : CY + hhAt(r.d);
    const len = hhAt(r.d) - hhAt(r.d + 0.4);
    drawBanner(CX + along * 1.4 * hwAt(r.d), y0, 12 / r.d, len, BANNER_COLORS[r.id % 4], top ? 1 : -1);
  }
}

function drawShaft() {
  ctx.fillStyle = '#0c080e';
  ctx.fillRect(0, 0, W, H);
  const sorted = [...rings].sort((a, b) => a.d - b.d);
  const list = [{ d: sorted[0].d - 1, id: sorted[0].id - 1 }, ...sorted];
  for (const r of list) {
    if (r.d > 0.1) fillDepthRect(r.d, wallColor(r.d));
    for (let k = 0; k < 4; k++) {
      const dc = r.d + k * 0.25;
      if (dc < 0.2) continue;
      const line = wallColor(dc, -14);
      if (k > 0) rectOutline(CX - hwAt(dc), CY - hhAt(dc), hwAt(dc) * 2, hhAt(dc) * 2, 1, line);
      if (dc < 4) drawJoints(dc, dc + 0.25, k + r.id, line);
    }
    if (r.d > 0.2) {
      const t = r.d < 1.5 ? 3 : r.d < 3 ? 2 : 1;
      rectOutline(CX - hwAt(r.d), CY - hhAt(r.d), hwAt(r.d) * 2, hhAt(r.d) * 2, t, wallColor(r.d, 26));
    }
  }
  fillDepthRect(sorted[sorted.length - 1].d + 1, '#07040a');
  drawGlow(CX, CY, '#7a3ac0', 44 + Math.sin(globalTime * 2) * 4, 0.45);
  for (const r of sorted) drawRingDecor(r);
  for (const s of specks) {
    const x = CX + Math.cos(s.a) * s.r * (W / 2) / s.d, y = CY + Math.sin(s.a) * s.r * (H / 2) / s.d;
    if (s.ember) {
      if (s.d < 4) drawGlow(x, y, '#ff7020', 10 / s.d, 0.5);
      px(x, y, '#ffb050');
    } else {
      px(x, y, s.d < 3 ? '#7a6a6a' : '#3e3238');
    }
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
    cooldown: 0, swing: null, dead: false, bob: i * 2.1, trail: [], trailTimer: 0,
  };
}

const titleGhosts = [makePlayer(0), makePlayer(1)];
titleGhosts[0].x = 128;
titleGhosts[1].x = 192;
titleGhosts.forEach(g => { g.y = 78; });

function setState(s) {
  state = s;
  stateTime = 0;
  Sound.play(s === 'cutscene' ? 'off' : 'loop');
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
  particles.push(Object.assign({
    vx: 0, vy: 0, grav: 0, drag: 0, size: 2, life: 1, fade: true, floor: null,
    glow: false, streak: false, outline: false, core: true,
  }, o, { max: o.life ?? 1 }));
}

function burst(x, y, colors, n, speed, opts = {}) {
  for (let k = 0; k < n; k++) {
    const a = rand(0, Math.PI * 2), s = rand(speed * 0.3, speed);
    addParticle(Object.assign({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: pick(colors),
      life: rand(0.35, 0.8), drag: 2.5, size: pick([2, 2, 3]), glow: true, streak: Math.random() < 0.4,
    }, opts));
  }
}

function flashGlow(x, y, color, size, life = 0.2) {
  addParticle({ x, y, color, size, life, glow: true, core: false });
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
    const a = p.fade ? clamp(p.life / p.max * 1.5, 0, 1) : 1;
    if (p.glow) drawGlow(p.x, p.y, p.color, p.size * 2.5 + 3, a * 0.55);
    if (!p.core) continue;
    ctx.globalAlpha = a;
    if (p.streak) {
      pixelLine(p.x, p.y, p.x - p.vx * 0.035, p.y - p.vy * 0.035, p.color);
    } else {
      const x = Math.round(p.x - p.size / 2), y = Math.round(p.y - p.size / 2);
      if (p.outline) {
        ctx.fillStyle = '#0a0610';
        ctx.fillRect(x - 1, y - 1, p.size + 2, p.size + 2);
      }
      ctx.fillStyle = p.color;
      ctx.fillRect(x, y, p.size, p.size);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- Objects ----------

const objHalf = o => o.shape === 'circle' ? [o.r + 1, o.r + 1] : [o.w / 2, o.h / 2];

function spawnObject() {
  let roll = rand(0, OBJECT_WEIGHT), make = OBJECT_TYPES[0][1];
  for (const [w, fn] of OBJECT_TYPES) {
    if ((roll -= w) <= 0) { make = fn; break; }
  }
  const made = [].concat(make());
  const approach = Math.max(1.1, 2.0 - roundTime * 0.008), solidTime = rand(1.6, 2.4);
  const bx = rand(34, W - 34), by = rand(HUD_H + 30, H - 28);
  made.forEach((m, k) => {
    const o = Object.assign(m, {
      t: 0, approach: approach + k * 0.15, solidTime, phase: 'approach', hitFlash: 0, landFlash: 0, vx: 0, vy: 0,
    });
    const [hx, hy] = objHalf(o);
    if (made.length > 1) {
      o.x = clamp(bx + m.ox, hx + 2, W - hx - 2);
      o.y = clamp(by + m.oy, HUD_H + hy + 2, H - hy - 2);
    } else {
      o.x = rand(hx + 4, W - hx - 4);
      o.y = rand(HUD_H + hy + 3, H - hy - 3);
    }
    if (o.drift) {
      const a = rand(0, Math.PI * 2), s = rand(8, 18);
      o.vx = Math.cos(a) * s;
      o.vy = Math.sin(a) * s;
    }
    o.white = silhouette(o.sprite, '#ffffff');
    o.shadow = silhouette(o.sprite, '#000000');
    objects.push(o);
  });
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
      if (o.x < hx + 2 || o.x > W - hx - 2) { o.vx *= -1; o.x = clamp(o.x, hx + 2, W - hx - 2); }
      if (o.y < HUD_H + hy + 2 || o.y > H - hy - 2) { o.vy *= -1; o.y = clamp(o.y, HUD_H + hy + 2, H - hy - 2); }
    }
    const prev = o.phase;
    const end = o.approach + o.solidTime;
    o.phase = o.t < o.approach ? 'approach' : o.t < end ? 'solid' : o.t < end + PASS_TIME ? 'pass' : 'gone';
    if (o.phase === 'solid' && prev !== 'solid') {
      o.landFlash = 0.18;
      Sound.sfx('land');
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
  const cx = clamp(x, o.x - o.w / 2, o.x + o.w / 2), cy = clamp(y, o.y - o.h / 2, o.y + o.h / 2);
  return { x: cx, y: cy, inside: cx === x && cy === y };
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
    const l = p.x - (o.x - o.w / 2), r = o.x + o.w / 2 - p.x, t = p.y - (o.y - o.h / 2), b = o.y + o.h / 2 - p.y;
    const m = Math.min(l, r, t, b);
    if (m === l) p.x = o.x - o.w / 2 - PLAYER_R;
    else if (m === r) p.x = o.x + o.w / 2 + PLAYER_R;
    else if (m === t) p.y = o.y - o.h / 2 - PLAYER_R;
    else p.y = o.y + o.h / 2 + PLAYER_R;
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
      const e = closestPoint(o, p.x, p.y);
      hurt(p, e.x, e.y);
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
    drawBlurred(o.sprite, o.x, o.y, 0.4 + 0.6 * k * k, 1 + (1 - k) * 7, 0.15 + 0.6 * k);
    drawObjectGlow(o, k * 0.6);
  } else if (o.phase === 'solid') {
    drawSpriteCentered(o.shadow, o.x + 2, o.y + 3, 1, 0.35);
    drawSpriteCentered(o.sprite, o.x, o.y);
    drawObjectGlow(o, 1);
    const f = Math.max(o.landFlash / 0.18, o.hitFlash / 0.1);
    if (f > 0) {
      drawSpriteCentered(o.white, o.x, o.y, 1, f * 0.8);
      drawGlow(o.x, o.y, '#ffffff', Math.max(o.sprite.width, o.sprite.height) * 0.8, f * 0.35);
    }
  } else {
    const k = (o.t - o.approach - o.solidTime) / PASS_TIME;
    drawBlurred(o.sprite, o.x, o.y, 1 + k * 0.9, 1 + k * 3, (1 - k) * 0.9);
    drawObjectGlow(o, 1 - k);
  }
}

// ---------- Players & combat ----------

function clampToArena(p) {
  p.x = clamp(p.x, 8, W - 8);
  p.y = clamp(p.y, HUD_H + 9, H - 8);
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
  const speed = p.swing ? SWING_SPEED : MAX_SPEED;
  const k = 1 - Math.exp(-dt * ACCEL);
  p.vx += (ix * speed - p.vx) * k;
  p.vy += (iy * speed - p.vy) * k;
  p.x += (p.vx + p.kx) * dt;
  p.y += (p.vy + p.ky) * dt;
  const decay = Math.exp(-dt * 6);
  p.kx *= decay;
  p.ky *= decay;
  clampToArena(p);

  p.trailTimer += dt;
  if (p.trailTimer >= 0.035) {
    p.trailTimer = 0;
    if (Math.hypot(p.vx + p.kx, p.vy + p.ky) > 30) p.trail.push({ x: p.x, y: p.y });
    else p.trail.shift();
    if (p.trail.length > 5) p.trail.shift();
  }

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
    Sound.sfx('swing');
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
  return d < 5 || angDiff(Math.atan2(dy, dx), p.swing.angle) <= SWORD_ARC;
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
  const cols = [STYLE[p.i].body, STYLE[p.i].light, '#ffffff'];
  burst(p.x, p.y, cols, 24, 110);
  flashGlow(p.x, p.y, STYLE[p.i].light, 8, 0.3);
  shake = Math.max(shake, 4);
  hitstop = 0.08;
  Sound.sfx(p.lives <= 0 ? 'ko' : 'hit');
  if (p.lives <= 0) {
    p.dead = true;
    p.swing = null;
    koLoser = p;
    burst(p.x, p.y, cols, 40, 160);
    flashGlow(p.x, p.y, '#ffffff', 14, 0.6);
    shake = 6;
    setState('ko');
  }
  return true;
}

function clash(a, b) {
  a.swing.clashed = b.swing.clashed = true;
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
  a.kx -= dx / d * 150; a.ky -= dy / d * 150;
  b.kx += dx / d * 150; b.ky += dy / d * 150;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  burst(mx, my, ['#fff6a0', '#ffffff', '#ffd040'], 26, 170, { streak: true });
  flashGlow(mx, my, '#fff6a0', 10, 0.25);
  shake = Math.max(shake, 3);
  hitstop = 0.06;
  Sound.sfx('clash');
}

function splinter(o, cp, p) {
  const dist = Math.hypot(cp.x - p.x, cp.y - p.y);
  const base = dist > 1 ? Math.atan2(cp.y - p.y, cp.x - p.x) : p.swing.angle;
  for (let k = 0; k < 4; k++) {
    const a = base + (k - 1.5) * 0.3 + rand(-0.08, 0.08), s = rand(115, 150);
    projectiles.push({ x: cp.x, y: cp.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, owner: p.i, life: 1.8, color: o.chip });
  }
  for (let k = 0; k < 12; k++) {
    const a = base + rand(-1.2, 1.2), s = rand(30, 110);
    addParticle({
      x: cp.x, y: cp.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: o.chip,
      life: rand(0.4, 0.9), drag: 3, size: pick([2, 3]), outline: true,
    });
  }
  burst(cp.x, cp.y, ['#ffffff', '#fff6a0'], 6, 90, { streak: true });
  flashGlow(cp.x, cp.y, '#ffffff', 6, 0.15);
  o.hitFlash = 0.1;
  Sound.sfx('splinter');
  shake = Math.max(shake, 2);
}

function resolveCombat() {
  const [a, b] = players;
  if (swingActive(a) && swingActive(b) && !a.swing.hitPlayer && !b.swing.hitPlayer) {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const ab = Math.atan2(b.y - a.y, b.x - a.x);
    if (d < SWORD_R * 2 && angDiff(a.swing.angle, ab) < 1.5 && angDiff(b.swing.angle, ab + Math.PI) < 1.5) clash(a, b);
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
      burst(pr.x, pr.y, ['#ffffff', '#fff6a0'], 10, 120, { streak: true });
      Sound.sfx('block');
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
      if (Math.hypot(p.x - pr.x, p.y - pr.y) < PLAYER_R + 2 && hurt(p, pr.x - pr.vx, pr.y - pr.vy)) return false;
    }
    return true;
  });
}

function drawProjectile(pr) {
  const st = STYLE[pr.owner];
  drawGlow(pr.x, pr.y, st.body, 9, 0.8);
  const d = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / d, uy = pr.vy / d;
  px(pr.x - ux * 5, pr.y - uy * 5, st.dark);
  px(pr.x - ux * 4, pr.y - uy * 4, st.body);
  px(pr.x - ux * 3, pr.y - uy * 3, st.body);
  px(pr.x - ux * 2, pr.y - uy * 2, st.light);
  const x = Math.round(pr.x), y = Math.round(pr.y);
  ctx.fillStyle = '#0a0610';
  ctx.fillRect(x - 2, y - 2, 4, 4);
  ctx.fillStyle = pr.color;
  ctx.fillRect(x - 1, y - 1, 2, 2);
  px(pr.x - 1, pr.y - 1, '#ffffff');
}

function drawSwing(p, x, y) {
  const s = p.swing, st = STYLE[p.i];
  const prog = clamp((s.t - SWING_ACTIVE_START) / (SWING_ACTIVE_END - SWING_ACTIVE_START), 0, 1);
  const cur = s.angle - SWORD_ARC + 2 * SWORD_ARC * (1 - (1 - prog) ** 2);
  if (!s.clashed && prog > 0) {
    const fade = s.t > SWING_ACTIVE_END ? 1 - (s.t - SWING_ACTIVE_END) / (SWING_TIME - SWING_ACTIVE_END) : 1;
    for (let a = s.angle - SWORD_ARC; a <= cur; a += 0.3) {
      const age = (cur - a) / (2 * SWORD_ARC);
      drawGlow(x + Math.cos(a) * 20, y + Math.sin(a) * 20, st.light, 9, fade * (1 - age) * 0.35);
    }
    for (let a = s.angle - SWORD_ARC; a <= cur; a += 0.05) {
      const age = (cur - a) / (2 * SWORD_ARC);
      const inner = SWORD_R - Math.round((1 - age) * 13);
      ctx.globalAlpha = clamp(fade * (1 - age) * 0.9, 0, 1);
      for (let r = inner; r <= SWORD_R; r++) {
        const col = r >= SWORD_R - 1 ? '#ffffff' : r >= SWORD_R - 4 ? st.light : st.body;
        px(x + Math.cos(a) * r, y + Math.sin(a) * r, col);
      }
    }
    ctx.globalAlpha = 1;
  }
  drawBlade(x, y, cur, 7, 24);
  drawGlow(x + Math.cos(cur) * 23, y + Math.sin(cur) * 23, '#ffffff', 8, 0.5);
}

function drawPlayer(p) {
  const st = STYLE[p.i];
  const x = Math.round(p.x), y = Math.round(p.y) + Math.round(Math.sin(globalTime * 4 + p.bob));
  const blink = p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0;
  const behind = p.fy < -0.3;
  const facing = Math.atan2(p.fy, p.fx);
  if (!p.dead) drawGlow(x, y, st.body, 17 + Math.sin(globalTime * 3 + p.bob) * 2, 0.4);
  p.trail.forEach((t, k) => {
    ctx.globalAlpha = 0.12 + 0.06 * k;
    ctx.drawImage(ghostTint[p.i], Math.round(t.x) - 7, Math.round(t.y) - 9);
  });
  ctx.globalAlpha = 1;
  if (!p.swing && !p.dead && behind) drawBlade(x, y, facing, 9, 17);
  if (!blink) {
    ctx.save();
    ctx.globalAlpha = p.dead ? 0.7 : 0.95;
    ctx.translate(x - 7, y - 9);
    drawGhostSprite(p.i, Math.floor(globalTime * 4 + p.i) % 2, Math.round(p.fx), Math.round(p.fy), p.dead);
    if (p.flash > 0) {
      ctx.globalAlpha = 1;
      ctx.drawImage(ghostWhite[p.i], 0, 0);
    }
    ctx.restore();
  }
  if (p.dead) return;
  if (p.swing) drawSwing(p, x, y);
  else if (!behind) drawBlade(x, y, facing, 9, 17);
}

function drawHud() {
  ctx.fillStyle = '#140c12';
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = '#8a6a2a';
  ctx.fillRect(0, HUD_H - 1, W, 1);
  ctx.fillStyle = '#3a2a1a';
  ctx.fillRect(0, HUD_H, W, 1);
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
  ctx.drawImage(vignette, 0, 0);
  drawHud();
}

// ---------- Cutscene ----------

function startCutscene() {
  cs = {
    t: 0, loser: koLoser.i, winner: 1 - koLoser.i, loserLanded: false, boom: false, stood: false,
    fanfare: false, flash: 0, boomGlow: 0, ring: -1, cracks: [],
  };
  particles = [];
  projectiles = [];
  setState('cutscene');
}

function dust(x, y, n) {
  for (let k = 0; k < n; k++) {
    addParticle({
      x: x + rand(-8, 8), y, vx: rand(-45, 45), vy: rand(-30, -8), grav: 40, drag: 2,
      color: pick(['#8a84a0', '#6a6680']), life: rand(0.5, 0.9), size: 3,
    });
  }
}

function explode(x, y) {
  cs.flash = 1;
  cs.boomGlow = 1;
  cs.ring = 0;
  shake = 8;
  for (let k = 0; k < 60; k++) {
    const a = rand(-Math.PI, 0), s = rand(40, 170);
    addParticle({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grav: 160, drag: 1.5,
      color: pick(['#fff6c0', '#ffd040', '#ff8020', '#e04010']), life: rand(0.4, 1.0),
      size: pick([2, 2, 3]), floor: FLOOR, glow: true, streak: Math.random() < 0.3,
    });
  }
  for (let k = 0; k < 18; k++) {
    const a = rand(-Math.PI * 0.9, -Math.PI * 0.1), s = rand(80, 200);
    addParticle({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grav: 380,
      color: pick(['#7a6a70', '#5a4a50', '#a8988e']), life: rand(1.2, 2), size: pick([2, 3]),
      floor: FLOOR - 1, outline: true,
    });
  }
  for (let k = 0; k < 26; k++) {
    addParticle({
      x: x + rand(-14, 14), y: y + rand(-6, 4), vx: rand(-15, 15), vy: rand(-25, -6), drag: 0.5,
      color: pick(['#4a4660', '#6a6680', '#8a86a0']), life: rand(1.2, 2.6), size: 4,
    });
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
  cs.boomGlow = Math.max(0, cs.boomGlow - dt * 0.8);
  if (cs.ring >= 0) cs.ring += dt;
  if (!cs.loserLanded && cs.t >= CS_LOSER_LAND) {
    cs.loserLanded = true;
    dust(W / 2, FLOOR, 12);
    shake = 2;
    Sound.sfx('thud');
  }
  if (!cs.boom && cs.t >= CS_WIN_LAND) {
    cs.boom = true;
    explode(W / 2, FLOOR - 10);
    Sound.sfx('explosion');
  }
  if (!cs.stood && cs.t >= CS_STAND) {
    cs.stood = true;
    dust(W / 2, FLOOR, 8);
  }
  if (!cs.fanfare && cs.t >= CS_TEXT - 0.3) {
    cs.fanfare = true;
    Sound.fanfare();
  }
  updateParticles(dt);
  if (cs.t >= CS_TEXT && anyPressed(START_KEYS)) startRound();
}

function drawTowerInterior() {
  ctx.fillStyle = '#1a1216';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2a1e22';
  for (let y = 0; y < FLOOR; y += 8) {
    for (let x = ((y / 8) % 2) * 8 - 8; x < W; x += 16) ctx.fillRect(x + 1, y + 1, 14, 6);
  }
  drawBanner(78, 0, 18, 52, STYLE[0].dark);
  drawBanner(242, 0, 18, 52, STYLE[1].dark);
  ctx.fillStyle = 'rgba(255,240,200,0.05)';
  for (let y = 0; y < FLOOR; y += 2) {
    const hw = Math.round(14 + y * 0.15);
    ctx.fillRect(W / 2 - hw, y, hw * 2, 2);
  }
  ctx.fillStyle = '#120c10';
  ctx.fillRect(0, 0, 26, FLOOR);
  ctx.fillRect(W - 26, 0, 26, FLOOR);
  ctx.fillStyle = '#3a2c30';
  ctx.fillRect(26, 0, 2, FLOOR);
  ctx.fillRect(W - 28, 0, 2, FLOOR);
  drawTorch(36, 70, 1.3, 1);
  drawTorch(W - 36, 70, 1.3, 2);

  ctx.fillStyle = '#3e3236';
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  ctx.fillStyle = '#6a585a';
  ctx.fillRect(0, FLOOR, W, 1);
  ctx.fillStyle = '#2a2024';
  for (let r = 0; FLOOR + r * 7 < H; r++) {
    ctx.fillRect(0, FLOOR + 6 + r * 7, W, 1);
    for (let x = (r % 2) * 10; x < W; x += 20) ctx.fillRect(x, FLOOR + 1 + r * 7, 1, 5);
  }
  if (cs.boom) {
    ctx.fillStyle = '#20161a';
    ctx.fillRect(W / 2 - 22, FLOOR, 44, 2);
    ctx.fillStyle = '#100a0e';
    for (const [x, y] of cs.cracks) ctx.fillRect(x, y, 1, 1);
  }
}

function renderCutscene() {
  drawTowerInterior();
  const t = cs.t, cx = W / 2;

  if (t >= CS_LOSER_START) {
    const k = clamp((t - CS_LOSER_START) / (CS_LOSER_LAND - CS_LOSER_START), 0, 1);
    const cy = lerp(-20, FLOOR - 7, k * k);
    if (k < 1) for (const dx of [-3, 3]) pixelLine(cx + dx, cy - 24, cx + dx, cy - 10, STYLE[cs.loser].dark);
    ctx.save();
    ctx.translate(cx, FLOOR);
    if (cs.boom) ctx.scale(1.15, 0.75);
    ctx.translate(0, Math.round(cy - FLOOR));
    ctx.rotate(-Math.PI / 2 * k);
    ctx.translate(-7, -8);
    drawGhostSprite(cs.loser, 0, 0, 0, true);
    ctx.restore();
  }

  if (t >= CS_WIN_START) {
    const st = STYLE[cs.winner];
    const land = FLOOR - 11;
    let bottom = land, sx = 1, sy = 1;
    if (t < CS_WIN_LAND) {
      const k = (t - CS_WIN_START) / (CS_WIN_LAND - CS_WIN_START);
      bottom = lerp(-10, land, k * k);
      for (const dx of [-5, -2, 2, 5]) pixelLine(cx + dx, bottom - 54 + Math.abs(dx) * 3, cx + dx, bottom - 17, st.light);
    } else if (t < CS_STAND) {
      sx = 1.35;
      sy = 0.55;
    } else {
      const k = clamp((t - CS_STAND) / 0.4, 0, 1), e = easeOutBack(k);
      sx = lerp(1.35, 1, e);
      sy = lerp(0.55, 1, e);
      bottom = land - Math.sin(k * Math.PI) * 5;
    }
    drawGlow(cx, bottom - 8, st.body, 20, 0.45);
    ctx.save();
    ctx.translate(cx, Math.round(bottom));
    ctx.scale(sx, sy);
    ctx.translate(-7, -16);
    drawGhostSprite(cs.winner, Math.floor(globalTime * 4) % 2, 0, 0, false);
    ctx.restore();
    if (t >= CS_TEXT) {
      const lift = Math.round(clamp((t - CS_TEXT) / 0.25, 0, 1) * 6);
      const sy0 = Math.round(bottom) - 22 - lift;
      drawGlow(cx + 11, sy0 + 2, '#ffffff', 10, 0.4 + Math.sin(globalTime * 6) * 0.15);
      ctx.drawImage(SWORD_SPRITE, cx + 9, sy0);
    }
  }

  drawParticles();

  if (cs.boomGlow > 0) drawGlow(cx, FLOOR - 10, '#ff9a40', 70, cs.boomGlow * 0.8);
  if (cs.ring >= 0 && cs.ring < 0.5) {
    const rr = cs.ring / 0.5 * 90;
    ctx.globalAlpha = 1 - cs.ring / 0.5;
    for (let a = 0; a < Math.PI * 2; a += 0.04) px(cx + Math.cos(a) * rr, FLOOR - 4 + Math.sin(a) * rr * 0.25, '#fff2b0');
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(vignette, 0, 0);
  if (cs.flash > 0) {
    ctx.fillStyle = `rgba(255,250,230,${cs.flash * 0.8})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (t >= CS_TEXT) {
    const st = STYLE[cs.winner];
    drawGlow(W / 2, 38, st.body, 60, 0.3);
    drawText(`${st.name} GEWINNT!`, W / 2, 28, 4, st.text, 'center');
    if (Math.floor(globalTime * 2) % 2 === 0) drawText('LEERTASTE / ENTER: NEUE RUNDE', W / 2, 58, 1, '#e8dcc0', 'center');
  }
  if (t < 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${1 - t / 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- Title ----------

function renderTitle() {
  drawShaft();
  ctx.drawImage(vignette, 0, 0);
  const x0 = W / 2 - textWidth('GHOSTTOWER', 4) / 2;
  drawGlow(W / 2 - 40, 32, STYLE[0].body, 50, 0.35);
  drawGlow(W / 2 + 40, 32, STYLE[1].body, 50, 0.35);
  drawText('GHOST', x0, 22, 4, STYLE[0].text, 'left', '#000000');
  drawText('TOWER', x0 + 5 * 16, 22, 4, STYLE[1].text, 'left', '#000000');
  ctx.fillStyle = '#d4a030';
  ctx.fillRect(W / 2 - 70, 47, 140, 1);
  ctx.fillRect(W / 2 - 1, 46, 2, 3);
  drawText('GEISTER-DUELL FUER 2 SPIELER', W / 2, 51, 1, '#e8dcc0', 'center');
  for (const g of titleGhosts) drawPlayer(g);
  drawText('ROT: WASD + LEERTASTE', W / 2, 98, 1, STYLE[0].text, 'center');
  drawText('BLAU: PFEILTASTEN + ENTER', W / 2, 106, 1, STYLE[1].text, 'center');
  drawText('WEICHE DEN OBJEKTEN AUS, SOBALD SIE SCHARF WERDEN.', W / 2, 120, 1, '#c8b890', 'center');
  drawText('SCHLAG SIE AN - DIE SPLITTER TREFFEN DEN GEGNER.', W / 2, 128, 1, '#c8b890', 'center');
  drawText('ANGRIFFE BLOCKEN ANGRIFFE UND SPLITTER.', W / 2, 136, 1, '#c8b890', 'center');
  if (Math.floor(globalTime * 2.5) % 2 === 0) drawText('LEERTASTE ODER ENTER ZUM STARTEN', W / 2, 154, 1, '#ffffff', 'center');
  drawText(Sound.isMuted() ? 'M: MUSIK AN' : 'M: MUSIK AUS', W - 4, H - 8, 1, '#8a7a6a', 'right');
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
    case 'countdown': {
      const n = Math.floor(stateTime / 0.7);
      if (n <= 3 && (stateTime === dt || n !== Math.floor((stateTime - dt) / 0.7))) Sound.sfx(n === 3 ? 'go' : 'beep');
      updateParticles(dt);
      if (stateTime >= 2.8) setState('play');
      break;
    }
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
      drawGlow(W / 2, H / 2, '#ffd070', 40, 0.3);
      drawText(n > 0 ? String(n) : 'LOS!', W / 2, H / 2 - 15, 6, '#fff0c0', 'center');
      break;
    }
    case 'play':
      renderPlay();
      break;
    case 'ko':
      renderPlay();
      drawGlow(W / 2, H / 2, '#ffffff', 50, 0.3);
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

Sound.play('loop');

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
