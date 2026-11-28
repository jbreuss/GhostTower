'use strict';

const W = 320, H = 180;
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
const MAX_OBJECTS = 11;
const PROJECTILE_HOMING = 1.6;
const FALL_SPEED = 1.0;
const FLOOR = 150;
const START_KEYS = ['Space', 'Enter', 'NumpadEnter'];

const TOWER = { x0: 36, y0: 14, x1: 284, y1: 178 };
const CROWN = 10, FACE = 9;
const INNER = { x0: TOWER.x0 + CROWN, y0: TOWER.y0 + CROWN, x1: TOWER.x1 - CROWN, y1: TOWER.y1 - CROWN };
const ARENA = { x0: INNER.x0 + FACE, y0: INNER.y0 + FACE, x1: INNER.x1 - FACE, y1: INNER.y1 - FACE };
const ACX = (ARENA.x0 + ARENA.x1) / 2, ACY = (ARENA.y0 + ARENA.y1) / 2;
const AHW = (ARENA.x1 - ARENA.x0) / 2, AHH = (ARENA.y1 - ARENA.y0) / 2;
const FOG = '#f6d2e2';

const CS_LOSER_START = 0.4, CS_LOSER_LAND = 1.0;
const CS_WIN_START = 1.6, CS_WIN_LAND = 1.95;
const CS_STAND = 3.1, CS_TEXT = 3.7;

const CONTROLS = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', attack: ['Space'] },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', attack: ['Enter', 'NumpadEnter'] },
];

const STYLE = [
  { name: 'ROT', body: '#ff4d5e', light: '#ffb3a8', dark: '#8a1830', text: '#ff7a84' },
  { name: 'BLAU', body: '#3d8bff', light: '#aee0ff', dark: '#1a3a8a', text: '#7ab8ff' },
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

// ---------- Sound ----------

const Sound = (() => {
  const VOLUME = 0.5;
  const EIGHTH = 60 / 84 / 2;
  const MUSIC_GAIN = 2.5;
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = n => {
    const m = /^([A-G])(#?)(\d)$/.exec(n);
    return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] ? 1 : 0);
  };
  const freq = m => 440 * 2 ** ((m - 69) / 12);
  const CHORDS = {
    Dm: ['D3', 'A3', 'D4', 'F4'], Bb: ['A#2', 'F3', 'A#3', 'D4'], F: ['F2', 'C3', 'F3', 'A3'],
    C: ['C3', 'G3', 'C4', 'E4'], Gm: ['G2', 'D3', 'G3', 'A#3'], A: ['A2', 'E3', 'A3', 'C#4'],
  };
  const PROG_A = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A'];
  const PROG_B = ['Bb', 'F', 'Gm', 'Dm', 'Bb', 'F', 'Gm', 'A'];
  const MEL_A = 'A4:2 F4:1 D5:2 C5:1 C5:1 A4:1 F4:1 G4:2 E4:1 A4:2 D5:1 F5:1.5 E5:0.5 D5:1 D5:1 A#4:1 G4:1 A4:3';
  const MEL_B = 'F5:2 D5:1 C5:1 F5:1 A5:1 G5:2 F5:1 D5:3 D5:1 F5:1 A#5:1 A5:2 G5:1 G5:1 F5:1 E5:1 C#5:2 E5:1';
  const parseMelody = s => {
    const events = {};
    let pos = 0;
    for (const tok of s.split(' ')) {
      const [n, beats] = tok.split(':');
      events[pos] = { m: midi(n), len: +beats * 2 };
      pos += +beats * 2;
    }
    return events;
  };
  const SECTIONS = [
    { prog: PROG_A, mel: parseMelody(MEL_A), pad: false, bell: false, drum: false, bellMelody: false },
    { prog: PROG_B, mel: parseMelody(MEL_B), pad: true, bell: true, drum: false, bellMelody: false },
    { prog: PROG_A, mel: parseMelody(MEL_A), pad: true, bell: false, drum: true, bellMelody: true },
    { prog: PROG_B, mel: parseMelody(MEL_B), pad: true, bell: true, drum: true, bellMelody: false },
  ];
  const BAR = 6, SECTION_STEPS = 8 * BAR, TOTAL_STEPS = SECTIONS.length * SECTION_STEPS;
  const ARP = [0, 1, 2, 3, 2, 1];

  let ac = null, master = null, musicBus = null, sfxBus = null, verbIn = null, noiseBuf = null;
  let timer = null, nextTime = 0, step = 0, wanted = 'off', muted = false;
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
      musicBus.gain.value = muted ? 0 : MUSIC_GAIN;
      musicBus.connect(master);
      sfxBus = ac.createGain();
      sfxBus.connect(master);
      verbIn = ac.createGain();
      const verb = ac.createConvolver(), len = Math.floor(ac.sampleRate * 2.8);
      const ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
      }
      verb.buffer = ir;
      const verbOut = ac.createGain();
      verbOut.gain.value = 0.6;
      verbIn.connect(verb);
      verb.connect(verbOut);
      verbOut.connect(musicBus);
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

  function send(node, amount) {
    node.connect(musicBus);
    const g = ac.createGain();
    g.gain.value = amount;
    node.connect(g);
    g.connect(verbIn);
  }

  function piano(m, t, vol, dur) {
    const f = freq(m), out = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(9000, f * 10), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 2.5), t + dur);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    out.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.35);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(out);
    send(out, 0.35);
    for (const [n, a] of [[1, 1], [2, 0.45], [3, 0.2], [4, 0.1], [6, 0.04]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f * n * (1 + 0.0003 * n * n);
      g.gain.value = a;
      o.connect(g);
      g.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }

  function pad(ms, t, dur) {
    const lp = ac.createBiquadFilter(), out = ac.createGain();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.022, t + 0.7);
    out.gain.setValueAtTime(0.022, t + dur - 0.3);
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    lp.connect(out);
    send(out, 0.6);
    for (const m of ms) {
      for (const det of [-7, 7]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = freq(m);
        o.detune.value = det;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.7);
      }
    }
  }

  function bell(m, t, vol) {
    const f = freq(m), out = ac.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    send(out, 0.7);
    for (const [n, a] of [[1, 1], [4.2, 0.25]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = f * n;
      g.gain.value = a;
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + 1.5);
    }
  }

  function bass(m, t, dur) {
    tone('triangle', freq(m), t, dur, 0.12);
  }

  function drum(t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(95, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.25);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g);
    send(g, 0.4);
    o.start(t);
    o.stop(t + 0.45);
  }

  function playStep(s, t) {
    const sec = SECTIONS[Math.floor(s / SECTION_STEPS)], local = s % SECTION_STEPS;
    const bar = Math.floor(local / BAR), e = local % BAR;
    const chord = CHORDS[sec.prog[bar]].map(midi);
    piano(chord[ARP[e]], t, e === 0 ? 0.11 : 0.07, EIGHTH * 4);
    if (e === 0) {
      bass(chord[0] - 12, t, EIGHTH * 5);
      if (sec.pad) pad(chord.slice(1), t, EIGHTH * BAR + 0.4);
      if (sec.drum) drum(t);
    }
    if (sec.drum && (e === 2 || e === 4)) noise(t, 3000, 0.08, 0.012, musicBus, 'bandpass', 1500);
    const n = sec.mel[local];
    if (n) {
      piano(n.m, t, 0.16, n.len * EIGHTH + 1.2);
      if (sec.bellMelody) bell(n.m + 12, t, 0.05);
    }
    if (sec.bell && (e === 3 || e === 5)) bell(chord[e === 3 ? 3 : 2] + 24, t, 0.035);
  }

  function schedule() {
    while (nextTime < ac.currentTime + 0.15) {
      playStep(step, nextTime);
      nextTime += EIGHTH;
      step = (step + 1) % TOTAL_STEPS;
    }
  }

  function startLoop() {
    step = 0;
    nextTime = ac.currentTime + 0.1;
    schedule();
    timer = setInterval(schedule, 25);
  }

  function stopLoop() {
    clearInterval(timer);
    timer = null;
  }

  function apply() {
    if (!ac) return;
    if (wanted === 'loop' && !timer) startLoop();
    if (wanted !== 'loop' && timer) stopLoop();
  }

  function fanfare() {
    if (!ac) return;
    const t = ac.currentTime + 0.05, u = 0.16;
    ['D4', 'F#4', 'A4', 'D5', 'F#5', 'A5'].forEach((n, k) => piano(midi(n), t + k * u, 0.13, 2.5));
    ['D6', 'A5', 'F#6'].forEach((n, k) => bell(midi(n), t + 6 * u + k * 0.12, 0.06));
    pad(['D4', 'F#4', 'A4'].map(midi), t + 5 * u, 2.4);
    bass(midi('D2'), t + 5 * u, 2);
    drum(t + 5 * u);
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('ghosttower-muted', muted ? '1' : '0'); } catch { }
    if (musicBus) musicBus.gain.setTargetAtTime(muted ? 0 : MUSIC_GAIN, ac.currentTime, 0.05);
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

// ---------- Camera shake ----------

let trauma = 0, kickX = 0, kickY = 0;

function addShake(amount, dirX = 0, dirY = 0) {
  trauma = Math.min(1, trauma + amount);
  kickX += dirX;
  kickY += dirY;
}

const shakeNoise = (t, seed) => Math.sin(t + seed) * 0.6 + Math.sin(t * 2.3 + seed * 1.7) * 0.4;

function updateShake(dt) {
  trauma = Math.max(0, trauma - dt * 1.6);
  const k = Math.exp(-dt * 12);
  kickX *= k;
  kickY *= k;
}

function applyShake() {
  const s = trauma * trauma;
  const ox = s * 12 * shakeNoise(globalTime * 25, 1) + kickX;
  const oy = s * 12 * shakeNoise(globalTime * 25, 7) + kickY;
  const rot = s * 0.06 * shakeNoise(globalTime * 20, 13);
  const zoom = 1 + Math.abs(rot) * 3 + s * 0.04;
  ctx.translate(W / 2 + Math.round(ox), H / 2 + Math.round(oy));
  ctx.rotate(rot);
  ctx.scale(zoom, zoom);
  ctx.translate(-W / 2, -H / 2);
}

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
  K: '#3a3a4a', H: '#f0f4ff', M: '#a8b0c8', G: '#ffc040',
})));

const HEART_ROWS = ['.HH.HH.', 'HLHHHHH', 'HHHHHHH', '.HHHHH.', '..HHH..', '...H...'];
const heartFull = STYLE.map(st => spriteFromRows(HEART_ROWS, { H: st.body, L: '#ffffff' }));
const heartEmpty = spriteFromRows(HEART_ROWS, { H: '#4a3644', L: '#4a3644' });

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
], { O: '#1a1030', W: '#ffffff', S: '#d8e0ec', G: '#ffc040', H: '#8a5a28' });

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

const BLOCK_COLORS = [
  ['#d8d8e4', '#a0a0b0', '#6a6a7a'],
  ['#f0c860', '#c89a38', '#7a5a1c'],
  ['#6a7ae0', '#3a4aa8', '#1a2460'],
  ['#e08070', '#b05040', '#6a2a20'],
];
const BLOCK_TEMPLATES = [
  [[0, 0, 3, 2]], [[0, 0, 2, 2]], [[0, 0, 4, 1]], [[0, 0, 3, 1]],
  [[0, 0, 3, 1], [0, 1, 2, 1]], [[0, 0, 1, 2], [1, 1, 2, 1]], [[0, 0, 3, 1], [1, 1, 1, 1]], [[0, 0, 4, 1], [2, 1, 2, 1]],
];

function makeBlock() {
  const [light, base, dark] = pick(BLOCK_COLORS);
  const unit = Math.floor(rand(7, 10));
  const flip = Math.random() < 0.5, mirror = Math.random() < 0.5;
  let cells = pick(BLOCK_TEMPLATES).map(([x, y, w, h]) => flip ? [y, x, h, w] : [x, y, w, h]);
  const cols = Math.max(...cells.map(([x, , w]) => x + w)), rows = Math.max(...cells.map(([, y, , h]) => y + h));
  if (mirror) cells = cells.map(([x, y, w, h]) => [cols - x - w, y, w, h]);
  const w = cols * unit, h = rows * unit;
  const parts = cells.map(([x, y, cw, ch]) => ({ dx: x * unit - w / 2, dy: y * unit - h / 2, w: cw * unit, h: ch * unit }));
  const inside = (x, y) => parts.some(p => x >= p.dx + w / 2 && x < p.dx + w / 2 + p.w && y >= p.dy + h / 2 && y < p.dy + h / 2 + p.h);
  const sprite = paint(w, h, (x, y) => {
    if (!inside(x, y)) return null;
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) return '#1e1622';
    if (!inside(x - 2, y) || !inside(x, y - 2)) return light;
    if (!inside(x + 2, y) || !inside(x, y + 2)) return dark;
    if ((x % unit === 0 && y % 2 === 0) || Math.random() < 0.06) return dark;
    return Math.random() < 0.12 ? light : base;
  });
  overgrow(sprite, 2);
  return { shape: 'rect', w, h, parts, sprite, chip: light };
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
  [5, makeBlock], [2, () => makeRock()], [1, makeRockCluster], [1.5, makeBeam], [1.5, makeBarrel], [1.5, makeCrate],
  [1, makeColumn], [0.8, makeBell], [0.8, makeChandelier], [0.8, makeShield], [1.2, makeSpikeball],
  [0.8, makeChest], [0.8, makeCauldron], [1.5, makeBush], [0.8, makeStump], [1, makeBloom],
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
  px(x + c * (r0 - 2), y + s * (r0 - 2), '#ffc040');
  px(x + c * (r0 - 1), y + s * (r0 - 1), '#8a5a28');
  for (let k = -2; k <= 2; k++) px(x + c * r0 - s * k, y + s * r0 + c * k, k === 0 ? '#fff4b0' : '#ffb030');
  for (let r = r0 + 1; r <= r1; r++) {
    const tip = r >= r1 - 1;
    px(x + c * r - s * 0.8, y + s * r + c * 0.8, tip ? '#ffffff' : '#a8b4c8');
    px(x + c * r, y + s * r, tip ? '#ffffff' : '#eef4ff');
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
        dot(x, y, '#3a0c1c');
        continue;
      }
      const row = Math.floor((y - TOWER.y0) / 5);
      if ((y - TOWER.y0) % 5 === 0 || (x + row * 5) % 10 === 0) dot(x, y, '#5a1a2a');
      else dot(x, y, rnd() < 0.15 ? '#a24456' : rnd() < 0.1 ? '#6a2232' : '#842e40');
    }
  }

  const FACE_COLORS = ['#b4d49a', '#9cbe82', '#a8ca8e', '#88ac70'];
  const tri = v => Math.abs((((v % 10) + 10) % 10) - 5);
  for (let y = INNER.y0; y < INNER.y1; y++) {
    for (let x = INNER.x0; x < INNER.x1; x++) {
      if (x >= ARENA.x0 && x < ARENA.x1 && y >= ARENA.y0 && y < ARENA.y1) continue;
      const dt = y - INNER.y0, db = INNER.y1 - 1 - y, dl = x - INNER.x0, dr = INNER.x1 - 1 - x;
      const m = Math.min(dt, db, dl, dr);
      const face = m === dt ? 0 : m === db ? 3 : m === dl ? 1 : 2;
      const along = face === 0 || face === 3 ? x : y;
      const t = m / FACE;
      const zig = Math.floor(2 + tri(along) * 0.8);
      let col = mixHex(FACE_COLORS[face], FOG, t * 0.55);
      const onDiag = (dt === dl || dt === dr || db === dl || db === dr) && m < FACE;
      if (onDiag) col = '#4a6a3a';
      else if (Math.floor(along / 26) % 3 !== 2 && (m === zig || m === zig + 1)) col = m === zig ? '#ffc848' : '#f09a20';
      else if (m % 3 === 2) col = mixHex('#6a8a58', FOG, t * 0.5);
      else if ((along + Math.floor(m / 3) * 4) % 8 === 0) col = mixHex('#7a9a64', FOG, t * 0.5);
      else if (rnd() < 0.08) col = pickR(LEAF_COLORS);
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }

  const WINDOW = spriteFromRows([
    '..WWW..',
    '.WDWDW.',
    'WDDWDDW',
    'WWWWWWW',
    'WDDWDDW',
    'WDDWDDW',
    'WWWWWWW',
  ], { W: '#f4f0e4', D: '#2a2a48' });
  for (const x of [104, 214]) g.drawImage(WINDOW, x - 3, INNER.y0 + 1);
  for (const x of [160]) g.drawImage(WINDOW, x - 3, ARENA.y1 + 1);
  for (const y of [78]) g.drawImage(WINDOW, INNER.x0 + 1, y - 3);
  for (const y of [104]) g.drawImage(WINDOW, ARENA.x1 + 1, y - 3);

  for (let k = 0; k < 26; k++) {
    const side = Math.floor(rnd() * 4);
    let x, y;
    if (side < 2) { x = Math.floor(lerp(INNER.x0 + 10, INNER.x1 - 10, rnd())); y = side === 0 ? INNER.y0 : ARENA.y1; }
    else { y = Math.floor(lerp(INNER.y0 + 10, INNER.y1 - 10, rnd())); x = side === 2 ? INNER.x0 : ARENA.x1; }
    const len = 3 + Math.floor(rnd() * (FACE - 2));
    for (let i = 0; i < len; i++) {
      const vx = side < 2 ? x + (i % 4 === 1 ? 1 : 0) : (side === 2 ? x + i : x + FACE - 1 - i);
      const vy = side < 2 ? (side === 0 ? y + i : y + FACE - 1 - i) : y + (i % 4 === 1 ? 1 : 0);
      dot(vx, vy, '#2a7a22');
      if (i % 2 === 0) dot(vx + (side < 2 ? 1 : 0), vy + (side < 2 ? 0 : 1), pickR(LEAF_COLORS));
    }
    if (rnd() < 0.5) dot(x, y, pickR(FLOWER_COLORS));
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

// ---------- Fog ----------

const fogBase = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d');
  const grd = g.createRadialGradient(ACX, ACY, 4, ACX, ACY, AHW * 1.1);
  grd.addColorStop(0, '#d8a8d8');
  grd.addColorStop(0.6, '#f0c8e0');
  grd.addColorStop(1, '#fbe2ee');
  g.fillStyle = grd;
  g.fillRect(ARENA.x0, ARENA.y0, ARENA.x1 - ARENA.x0, ARENA.y1 - ARENA.y0);
  return c;
})();

const WISP_COLORS = ['#ffffff', '#ffe0f0', '#ecd4fa'];
const wispSprites = WISP_COLORS.map(col => {
  const c = createCanvas(64, 64), g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, hexA(col, 0.9));
  grd.addColorStop(0.5, hexA(col, 0.4));
  grd.addColorStop(1, hexA(col, 0));
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return c;
});

const newWisp = d => ({ a: rand(0, Math.PI * 2), r: rand(0.1, 0.9), d: d ?? rand(0.6, 4), size: rand(40, 80), sprite: pick(wispSprites), spin: rand(-0.2, 0.2) });
const wisps = Array.from({ length: 16 }, () => newWisp());
const newMote = d => ({ a: rand(0, Math.PI * 2), r: rand(0.1, 1), d: d ?? rand(0.6, 4), color: pick([...FLOWER_COLORS, ...LEAF_COLORS, '#ffffff']), spark: Math.random() < 0.3, seed: rand(0, 10) });
const motes = Array.from({ length: 26 }, () => newMote());

function updateFog(dt) {
  for (let k = 0; k < wisps.length; k++) {
    wisps[k].d -= dt * FALL_SPEED;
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
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  for (const w of wisps) {
    if ((w.d < 1.4) !== near) continue;
    const x = ACX + Math.cos(w.a) * w.r * AHW / w.d * 1.2, y = ACY + Math.sin(w.a) * w.r * AHH / w.d * 1.2;
    const s = w.size / w.d;
    ctx.globalAlpha = clamp((4 - w.d) / 1.5, 0, 1) * clamp((w.d - 0.6) / 0.5, 0, 1) * (near ? 0.3 : 0.6);
    ctx.drawImage(w.sprite, Math.round(x - s / 2), Math.round(y - s / 2), Math.round(s), Math.round(s));
  }
  ctx.restore();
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

// ---------- Game state ----------

let state = 'title', stateTime = 0, globalTime = 0;
let players = [], objects = [], projectiles = [], particles = [], waves = [];
let roundTime = 0, spawnTimer = 0, hitstop = 0;
let koLoser = null, cs = null;

function makePlayer(i) {
  return {
    i, x: i === 0 ? ACX - 50 : ACX + 50, y: ACY, vx: 0, vy: 0, kx: 0, ky: 0,
    fx: i === 0 ? 1 : -1, fy: 0, lives: MAX_LIVES, invuln: 0, flash: 0,
    cooldown: 0, swing: null, dead: false, bob: i * 2.1, trail: [], trailTimer: 0,
    ang: i === 0 ? 0 : Math.PI, tail: null,
  };
}

const TAIL_RADII = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5];
const TAIL_GAP = 2.3;

function animateGhost(p, dt) {
  const target = Math.atan2(p.fy, p.fx);
  p.ang += Math.atan2(Math.sin(target - p.ang), Math.cos(target - p.ang)) * Math.min(1, dt * 14);
  const c = Math.cos(p.ang), s = Math.sin(p.ang);
  if (!p.tail) p.tail = TAIL_RADII.map((_, k) => ({ x: p.x - c * (4 + k * TAIL_GAP), y: p.y - s * (4 + k * TAIL_GAP) }));
  p.tail[0].x = p.x - c * 4;
  p.tail[0].y = p.y - s * 4;
  for (let k = 1; k < p.tail.length; k++) {
    const n = p.tail[k], prev = p.tail[k - 1];
    const back = p.ang + Math.PI + Math.sin(globalTime * 5 - k * 0.8 + p.bob) * 0.5;
    n.x += Math.cos(back) * 30 * dt;
    n.y += Math.sin(back) * 30 * dt;
    const dx = n.x - prev.x, dy = n.y - prev.y, d = Math.hypot(dx, dy);
    if (d > TAIL_GAP) {
      n.x = prev.x + dx / d * TAIL_GAP;
      n.y = prev.y + dy / d * TAIL_GAP;
    }
  }
}

const titleGhosts = [makePlayer(0), makePlayer(1)];
titleGhosts[0].x = 128;
titleGhosts[1].x = 192;
titleGhosts.forEach(g => { g.y = 76; });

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
  waves = [];
  roundTime = 0;
  spawnTimer = 0.8;
  hitstop = 0;
  koLoser = null;
  cs = null;
  setState('countdown');
}

// ---------- Particles & shockwaves ----------

function addParticle(o) {
  particles.push(Object.assign({
    vx: 0, vy: 0, grav: 0, drag: 0, size: 2, life: 1, fade: true, floor: null,
    glow: false, streak: false, outline: false, core: true, flutter: false, seed: rand(0, 10),
  }, o, { max: o.life ?? 1 }));
}

function burst(x, y, colors, n, speed, opts = {}) {
  for (let k = 0; k < n; k++) {
    const a = rand(0, Math.PI * 2), s = rand(speed * 0.3, speed);
    addParticle(Object.assign({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: pick(colors),
      life: rand(0.4, 0.95), drag: 2.5, size: pick([2, 3, 3, 4]), glow: true, streak: Math.random() < 0.4,
    }, opts));
  }
}

function leafBurst(x, y, n, speed) {
  for (let k = 0; k < n; k++) {
    const a = rand(0, Math.PI * 2), s = rand(speed * 0.3, speed);
    addParticle({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: pick([...LEAF_COLORS, ...FLOWER_COLORS]),
      life: rand(0.6, 1.3), drag: 2.2, size: 2, flutter: true, outline: true,
    });
  }
}

function flashGlow(x, y, color, size, life = 0.2) {
  addParticle({ x, y, color, size, life, glow: true, core: false });
}

function addWave(x, y, color, maxR, life = 0.35, flat = 1) {
  waves.push({ x, y, color, maxR, life, flat, t: 0 });
}

function updateParticles(dt) {
  particles = particles.filter(p => {
    p.life -= dt;
    if (p.life <= 0) return false;
    p.vy += p.grav * dt;
    if (p.flutter) p.vx += Math.sin(p.life * 12 + p.seed) * 90 * dt;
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
  waves = waves.filter(w => (w.t += dt) < w.life);
}

function drawParticles() {
  for (const p of particles) {
    const a = p.fade ? clamp(p.life / p.max * 1.5, 0, 1) : 1;
    if (p.glow) drawGlow(p.x, p.y, p.color, p.size * 3 + 4, a * 0.6);
    if (!p.core) continue;
    ctx.globalAlpha = a;
    if (p.streak) {
      pixelLine(p.x, p.y, p.x - p.vx * 0.045, p.y - p.vy * 0.045, p.color);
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

function drawWaves() {
  for (const w of waves) {
    const k = w.t / w.life, r = w.maxR * (1 - (1 - k) ** 2);
    ctx.globalAlpha = 1 - k;
    const step = clamp(1 / Math.max(r, 1), 0.02, 0.3);
    for (let a = 0; a < Math.PI * 2; a += step) {
      const c = Math.cos(a), s = Math.sin(a) * w.flat;
      px(w.x + c * r, w.y + s * r, w.color);
      if (w.maxR > 20) px(w.x + c * (r - 1), w.y + s * (r - 1), w.color);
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

// ---------- Players & combat ----------

function clampToArena(p) {
  p.x = clamp(p.x, ARENA.x0 + 6, ARENA.x1 - 6);
  p.y = clamp(p.y, ARENA.y0 + 8, ARENA.y1 - 6);
}

function swingAngle(s) {
  const prog = clamp((s.t - SWING_ACTIVE_START) / (SWING_ACTIVE_END - SWING_ACTIVE_START), 0, 1);
  return s.angle - SWORD_ARC + 2 * SWORD_ARC * (1 - (1 - prog) ** 2);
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
    addShake(0.08, p.fx * 1.5, p.fy * 1.5);
    Sound.sfx('swing');
  }
  animateGhost(p, dt);
  if (swingActive(p)) {
    const a = swingAngle(p.swing);
    for (let n = 0; n < 2; n++) {
      addParticle({
        x: p.x + Math.cos(a) * SWORD_R, y: p.y + Math.sin(a) * SWORD_R,
        vx: -Math.sin(a) * 70 + rand(-25, 25), vy: Math.cos(a) * 70 + rand(-25, 25),
        color: pick([STYLE[p.i].light, '#ffffff', '#fff27a']), size: 2, life: rand(0.2, 0.45), drag: 4, glow: true,
      });
    }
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
  const cols = [STYLE[p.i].body, STYLE[p.i].light, '#ffffff', '#fff27a'];
  burst(p.x, p.y, cols, 36, 150);
  flashGlow(p.x, p.y, STYLE[p.i].light, 12, 0.3);
  addWave(p.x, p.y, STYLE[p.i].light, 34, 0.35);
  addShake(0.5, dx / d * 4, dy / d * 4);
  hitstop = 0.08;
  Sound.sfx(p.lives <= 0 ? 'ko' : 'hit');
  if (p.lives <= 0) {
    p.dead = true;
    p.swing = null;
    koLoser = p;
    burst(p.x, p.y, cols, 70, 220);
    flashGlow(p.x, p.y, '#ffffff', 22, 0.6);
    addWave(p.x, p.y, '#ffffff', 90, 0.6);
    addShake(1);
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
  burst(mx, my, ['#fff6a0', '#ffffff', '#ffd040', '#5af0ff'], 40, 230, { streak: true });
  flashGlow(mx, my, '#fff6a0', 16, 0.3);
  addWave(mx, my, '#fff6a0', 46, 0.4);
  addShake(0.55);
  hitstop = 0.06;
  Sound.sfx('clash');
}

function splinter(o, cp, p) {
  const dist = Math.hypot(cp.x - p.x, cp.y - p.y);
  const hitDir = dist > 1 ? Math.atan2(cp.y - p.y, cp.x - p.x) : p.swing.angle;
  const q = players[1 - p.i];
  const toEnemy = Math.atan2(q.y - cp.y, q.x - cp.x);
  const base = angDiff(hitDir, toEnemy) < Math.PI / 2 ? toEnemy : hitDir;
  for (let k = 0; k < 4; k++) {
    const a = base + (k - 1.5) * 0.12 + rand(-0.03, 0.03), s = rand(140, 170);
    projectiles.push({ x: cp.x, y: cp.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, owner: p.i, life: 1.8, color: o.chip });
  }
  for (let k = 0; k < 18; k++) {
    const a = base + rand(-1.3, 1.3), s = rand(40, 150);
    addParticle({
      x: cp.x, y: cp.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: o.chip,
      life: rand(0.5, 1.0), drag: 3, size: pick([2, 3, 3]), outline: true,
    });
  }
  leafBurst(cp.x, cp.y, 6, 90);
  burst(cp.x, cp.y, ['#ffffff', '#fff6a0'], 10, 130, { streak: true });
  flashGlow(cp.x, cp.y, '#ffffff', 9, 0.18);
  addWave(cp.x, cp.y, o.chip, 22, 0.3);
  o.hitFlash = 0.1;
  addShake(0.3, Math.cos(base) * 2, Math.sin(base) * 2);
  Sound.sfx('splinter');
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
      burst(pr.x, pr.y, ['#ffffff', '#fff6a0', '#5af0ff'], 16, 160, { streak: true });
      addWave(pr.x, pr.y, '#ffffff', 16, 0.25);
      addShake(0.15);
      Sound.sfx('block');
      return false;
    });
  }
}

function updateProjectiles(dt) {
  projectiles = projectiles.filter(pr => {
    const q = players[1 - pr.owner];
    if (q && !q.dead) {
      const cur = Math.atan2(pr.vy, pr.vx), want = Math.atan2(q.y - pr.y, q.x - pr.x);
      const diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
      if (Math.abs(diff) < Math.PI / 2) {
        const a = cur + clamp(diff, -PROJECTILE_HOMING * dt, PROJECTILE_HOMING * dt), sp = Math.hypot(pr.vx, pr.vy);
        pr.vx = Math.cos(a) * sp;
        pr.vy = Math.sin(a) * sp;
      }
    }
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
  drawGlow(pr.x, pr.y, st.body, 13, 0.85);
  const d = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / d, uy = pr.vy / d;
  for (let k = 7; k >= 2; k--) px(pr.x - ux * k, pr.y - uy * k, k > 5 ? st.dark : k > 3 ? st.body : st.light);
  const x = Math.round(pr.x), y = Math.round(pr.y);
  ctx.fillStyle = '#0a0610';
  ctx.fillRect(x - 2, y - 2, 5, 5);
  ctx.fillStyle = pr.color;
  ctx.fillRect(x - 1, y - 1, 3, 3);
  px(pr.x - 1, pr.y - 1, '#ffffff');
}

function drawSwing(p, x, y) {
  const s = p.swing, st = STYLE[p.i];
  const prog = clamp((s.t - SWING_ACTIVE_START) / (SWING_ACTIVE_END - SWING_ACTIVE_START), 0, 1);
  const cur = swingAngle(s);
  if (!s.clashed && prog > 0) {
    const fade = s.t > SWING_ACTIVE_END ? 1 - (s.t - SWING_ACTIVE_END) / (SWING_TIME - SWING_ACTIVE_END) : 1;
    for (let a = s.angle - SWORD_ARC; a <= cur; a += 0.25) {
      const age = (cur - a) / (2 * SWORD_ARC);
      drawGlow(x + Math.cos(a) * 20, y + Math.sin(a) * 20, st.light, 13, fade * (1 - age) * 0.45);
    }
    for (let a = s.angle - SWORD_ARC; a <= cur; a += 0.04) {
      const age = (cur - a) / (2 * SWORD_ARC);
      const inner = SWORD_R - Math.round((1 - age) * 16);
      ctx.globalAlpha = clamp(fade * (1 - age) * 0.95, 0, 1);
      for (let r = inner; r <= SWORD_R + 1; r++) {
        const col = r >= SWORD_R ? '#ffffff' : r >= SWORD_R - 4 ? st.body : r <= inner + 1 ? st.dark : st.light;
        px(x + Math.cos(a) * r, y + Math.sin(a) * r, col);
      }
    }
    ctx.globalAlpha = 1;
  }
  drawBlade(x, y, cur, 7, 24);
  drawGlow(x + Math.cos(cur) * 23, y + Math.sin(cur) * 23, '#ffffff', 12, 0.7);
}

function disk(x, y, r, color) {
  const cx = Math.round(x), cy = Math.round(y), R = Math.floor(r);
  ctx.fillStyle = color;
  for (let dy = -R; dy <= R; dy++) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy));
    ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
  }
}

function drawGhostTopDown(p, x, y) {
  const st = STYLE[p.i], white = p.flash > 0;
  const body = white ? '#ffffff' : st.body, light = white ? '#ffffff' : st.light, dark = white ? '#ffffff' : st.dark;
  const c = Math.cos(p.ang), s = Math.sin(p.ang);
  const ox = x - p.x, oy = y - p.y, tail = p.tail;
  for (let k = tail.length - 1; k >= 0; k--) disk(tail[k].x + ox, tail[k].y + oy, TAIL_RADII[k] + 1, dark);
  disk(x, y, 7, dark);
  for (let k = tail.length - 1; k >= 0; k--) {
    disk(tail[k].x + ox, tail[k].y + oy, TAIL_RADII[k], body);
    if (k < 5) px(tail[k].x + ox - 1, tail[k].y + oy - 1, light);
  }
  disk(x, y, 6, body);
  disk(x - 2, y - 2, 2, light);
  const hx = x - c * 2, hy = y - s * 2;
  disk(hx, hy, 4, white ? '#ffffff' : '#ffc040');
  disk(hx, hy, 3, white ? '#ffffff' : '#a8b0c8');
  px(hx - 1, hy - 1, '#f0f4ff');
  for (let k = 1; k <= 4; k++) {
    const wave = Math.sin(globalTime * 10 - k) * 0.2 * k;
    px(hx - c * (k + 2) - s * wave, hy - s * (k + 2) + c * wave, k < 3 ? light : body);
  }
  for (const side of [-1, 1]) {
    const ex = x + c * 4 - s * side * 2.2, ey = y + s * 4 + c * side * 2.2;
    if (p.dead) {
      for (const [a, b] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) px(ex + a, ey + b, '#1a1030');
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 2, 2);
      px(ex - 0.5 + c * 0.9, ey - 0.5 + s * 0.9, '#1a1030');
    }
  }
}

function drawPlayer(p) {
  const st = STYLE[p.i];
  const x = Math.round(p.x), y = Math.round(p.y) + Math.round(Math.sin(globalTime * 4 + p.bob));
  const blink = p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0;
  if (!p.dead) drawGlow(x, y, st.body, 22 + Math.sin(globalTime * 3 + p.bob) * 3, 0.45);
  p.trail.forEach((t, k) => {
    ctx.globalAlpha = 0.15 + 0.07 * k;
    disk(t.x, t.y, 6, st.light);
  });
  ctx.globalAlpha = p.dead ? 0.7 : 1;
  if (!blink && p.tail) drawGhostTopDown(p, x, y);
  ctx.globalAlpha = 1;
  if (p.dead) return;
  if (p.swing) drawSwing(p, x, y);
  else drawBlade(x, y, p.ang, 9, 17);
}

function drawHud() {
  drawText('ROT', 3, 4, 1, STYLE[0].text, 'left', '#1a1030');
  drawText('BLAU', W - 3, 4, 1, STYLE[1].text, 'right', '#1a1030');
  for (let k = 0; k < MAX_LIVES; k++) {
    ctx.drawImage(k < players[0].lives ? heartFull[0] : heartEmpty, 19 + k * 8, 3);
    ctx.drawImage(MAX_LIVES - 1 - k < players[1].lives ? heartFull[1] : heartEmpty, W - 62 + k * 8, 3);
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
    const count = 1 + (Math.random() < Math.min(0.7, 0.25 + roundTime * 0.01) ? 1 : 0)
      + (Math.random() < Math.min(0.4, roundTime * 0.008) ? 1 : 0);
    for (let k = 0; k < count && objects.length < MAX_OBJECTS; k++) spawnObject();
    spawnTimer = Math.max(0.45, 1.1 - roundTime * 0.01) * rand(0.7, 1.3);
  }
  for (const p of players) updatePlayer(p, dt);
  separatePlayers();
  updateObjects(dt);
  resolveCombat();
  collidePlayersWithObjects();
  updateProjectiles(dt);
  updateParticles(dt);
}

function renderWorld(drawActors) {
  drawSky();
  ctx.drawImage(towerCanvas, 0, 0);
  drawFogBack();
  drawActors();
  drawBirds();
}

function drawPlayActors() {
  for (const o of objects) if (o.phase === 'approach') drawObject(o);
  drawFogFront();
  for (const o of objects) if (o.phase === 'solid') drawObject(o);
  for (const pr of projectiles) drawProjectile(pr);
  for (const p of players) drawPlayer(p);
  for (const o of objects) if (o.phase === 'pass') drawObject(o);
  drawWaves();
  drawParticles();
}

// ---------- Cutscene ----------

const CS_VINES = Array.from({ length: 16 }, (_, k) => ({
  x: 34 + k * 16 + rand(-4, 4), len: rand(12, 64), seed: rand(0, 10),
  flower: Math.random() < 0.65 ? pick(FLOWER_COLORS) : null,
}));
const CS_GRASS = [];
for (let x = 0; x < W; x += 2) {
  if (Math.random() < 0.85) {
    CS_GRASS.push({
      x, h: Math.floor(rand(1, 6)), c: pick(LEAF_COLORS), seed: rand(0, 6),
      flower: Math.random() < 0.12 ? pick(FLOWER_COLORS) : null,
    });
  }
}

function startCutscene() {
  cs = {
    t: 0, loser: koLoser.i, winner: 1 - koLoser.i, loserLanded: false, boom: false, stood: false,
    fanfare: false, flash: 0, boomGlow: 0, cracks: [],
  };
  particles = [];
  projectiles = [];
  waves = [];
  setState('cutscene');
}

function dust(x, y, n) {
  for (let k = 0; k < n; k++) {
    addParticle({
      x: x + rand(-10, 10), y, vx: rand(-60, 60), vy: rand(-40, -10), grav: 40, drag: 2,
      color: pick(['#c8b8b0', '#a898a0']), life: rand(0.5, 1.0), size: 3,
    });
  }
}

function explode(x, y) {
  cs.flash = 1;
  cs.boomGlow = 1;
  addShake(1, 0, 6);
  addWave(x, FLOOR - 3, '#fff2b0', 160, 0.6, 0.25);
  addWave(x, FLOOR - 3, '#ff9a40', 110, 0.45, 0.25);
  addWave(x, y, '#ffffff', 60, 0.3);
  for (let k = 0; k < 120; k++) {
    const a = rand(-Math.PI, 0), s = rand(50, 240);
    addParticle({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grav: 160, drag: 1.4,
      color: pick(['#fff6c0', '#ffd040', '#ff8020', '#ff4a20', '#ffffff']), life: rand(0.5, 1.2),
      size: pick([2, 3, 3, 4]), floor: FLOOR, glow: true, streak: Math.random() < 0.3,
    });
  }
  for (let k = 0; k < 30; k++) {
    const a = rand(-Math.PI * 0.9, -Math.PI * 0.1), s = rand(90, 240);
    addParticle({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grav: 380,
      color: pick(['#a8988e', '#8a7a80', '#d0c0b0']), life: rand(1.2, 2.2), size: pick([2, 3, 4]),
      floor: FLOOR - 1, outline: true,
    });
  }
  for (let k = 0; k < 40; k++) {
    const a = rand(-Math.PI * 0.95, -Math.PI * 0.05), s = rand(60, 200);
    addParticle({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grav: 50, drag: 1.6,
      color: pick([...FLOWER_COLORS, ...LEAF_COLORS]), life: rand(2, 3.2), size: 2, flutter: true, outline: true,
    });
  }
  for (let k = 0; k < 40; k++) {
    addParticle({
      x: x + rand(-18, 18), y: y + rand(-6, 4), vx: rand(-20, 20), vy: rand(-30, -6), drag: 0.5,
      color: pick(['#8a86a0', '#a8a4b8', '#c8c4d0']), life: rand(1.2, 2.6), size: pick([4, 5]),
    });
  }
  for (let n = 0; n < 8; n++) {
    let cx = x + rand(-6, 6), cy = FLOOR + 1;
    const dir = n % 2 ? 1 : -1, steps = rand(10, 30);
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
  cs.boomGlow = Math.max(0, cs.boomGlow - dt * 0.7);
  if (!cs.loserLanded && cs.t >= CS_LOSER_LAND) {
    cs.loserLanded = true;
    dust(W / 2, FLOOR, 16);
    addWave(W / 2, FLOOR - 2, '#ffffff', 40, 0.3, 0.25);
    addShake(0.45, 0, 3);
    Sound.sfx('thud');
  }
  if (!cs.boom && cs.t >= CS_WIN_LAND) {
    cs.boom = true;
    explode(W / 2, FLOOR - 10);
    Sound.sfx('explosion');
  }
  if (!cs.stood && cs.t >= CS_STAND) {
    cs.stood = true;
    dust(W / 2, FLOOR, 10);
  }
  if (!cs.fanfare && cs.t >= CS_TEXT - 0.3) {
    cs.fanfare = true;
    Sound.fanfare();
    leafBurst(W / 2, 40, 30, 160);
  }
  updateParticles(dt);
  if (cs.t >= CS_TEXT && anyPressed(START_KEYS)) startRound();
}

function drawTowerInterior() {
  ctx.fillStyle = '#4a1c2a';
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < FLOOR; y += 8) {
    for (let x = ((y / 8) % 2) * 8 - 8; x < W; x += 16) {
      ctx.fillStyle = '#7a2c3e';
      ctx.fillRect(x + 1, y + 1, 14, 6);
      ctx.fillStyle = '#94384c';
      ctx.fillRect(x + 1, y + 1, 14, 1);
    }
  }
  drawBanner(78, 0, 18, 46, STYLE[0].body);
  drawBanner(242, 0, 18, 46, STYLE[1].body);
  for (const v of CS_VINES) drawHangingVine(v.x, 0, v.len, v.seed, v.flower);
  ctx.fillStyle = 'rgba(255,240,200,0.08)';
  for (let y = 0; y < FLOOR; y += 2) {
    const hw = Math.round(14 + y * 0.15);
    ctx.fillRect(W / 2 - hw, y, hw * 2, 2);
  }
  ctx.fillStyle = '#5a7a4a';
  ctx.fillRect(0, 0, 26, FLOOR);
  ctx.fillRect(W - 26, 0, 26, FLOOR);
  ctx.fillStyle = '#9cbe82';
  ctx.fillRect(26, 0, 2, FLOOR);
  ctx.fillRect(W - 28, 0, 2, FLOOR);
  drawHangingVine(27, 0, 110, 1.3, '#ff5ab4');
  drawHangingVine(W - 28, 0, 95, 4.1, '#5af0ff');
  drawHangingVine(12, 0, 70, 2.2, '#ffe04a');
  drawHangingVine(W - 13, 0, 80, 5.5, '#c07aff');
  drawTorch(38, 70, 1.4, 1);
  drawTorch(W - 38, 70, 1.4, 2);

  ctx.fillStyle = '#8a7a7a';
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  ctx.fillStyle = '#b8a8a8';
  ctx.fillRect(0, FLOOR, W, 1);
  ctx.fillStyle = '#6a5a5a';
  for (let r = 0; FLOOR + r * 7 < H; r++) {
    ctx.fillRect(0, FLOOR + 6 + r * 7, W, 1);
    for (let x = (r % 2) * 10; x < W; x += 20) ctx.fillRect(x, FLOOR + 1 + r * 7, 1, 5);
  }
  if (cs.boom) {
    ctx.fillStyle = '#4a3a3a';
    ctx.fillRect(W / 2 - 24, FLOOR, 48, 2);
    ctx.fillStyle = '#2a1e1e';
    for (const [x, y] of cs.cracks) ctx.fillRect(x, y, 1, 1);
  }
  for (const g of CS_GRASS) {
    if (cs.boom && Math.abs(g.x - W / 2) < 26) continue;
    const sw = Math.round(Math.sin(globalTime * 3 + g.seed) * 0.7);
    ctx.fillStyle = g.c;
    ctx.fillRect(g.x, FLOOR - g.h, 1, g.h);
    px(g.x + sw, FLOOR - g.h - 1, g.c);
    if (g.flower) {
      drawGlow(g.x + sw, FLOOR - g.h - 1, g.flower, 5, 0.5);
      drawFlower(g.x + sw, FLOOR - g.h - 2, g.flower, true);
    }
  }
  drawShroomCluster(44, FLOOR, '#3affe0');
  drawShroomCluster(W - 44, FLOOR, '#ff4adf');
}

function renderCutsceneScene() {
  drawTowerInterior();
  const t = cs.t, cx = W / 2;

  if (t >= CS_LOSER_START) {
    const k = clamp((t - CS_LOSER_START) / (CS_LOSER_LAND - CS_LOSER_START), 0, 1);
    const cy = lerp(-20, FLOOR - 7, k * k);
    if (k < 1) for (const dx of [-3, 3]) pixelLine(cx + dx, cy - 24, cx + dx, cy - 10, STYLE[cs.loser].light);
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
      for (const dx of [-6, -3, 0, 3, 6]) pixelLine(cx + dx, bottom - 60 + Math.abs(dx) * 3, cx + dx, bottom - 17, st.light);
      drawGlow(cx, bottom - 30, st.light, 24, 0.5);
    } else if (t < CS_STAND) {
      sx = 1.35;
      sy = 0.55;
    } else {
      const k = clamp((t - CS_STAND) / 0.4, 0, 1), e = easeOutBack(k);
      sx = lerp(1.35, 1, e);
      sy = lerp(0.55, 1, e);
      bottom = land - Math.sin(k * Math.PI) * 6;
    }
    drawGlow(cx, bottom - 8, st.body, 28, 0.55);
    ctx.save();
    ctx.translate(cx, Math.round(bottom));
    ctx.scale(sx, sy);
    ctx.translate(-7, -16);
    drawGhostSprite(cs.winner, Math.floor(globalTime * 4) % 2, 0, 0, false);
    ctx.restore();
    if (t >= CS_TEXT) {
      const lift = Math.round(clamp((t - CS_TEXT) / 0.25, 0, 1) * 6);
      const sy0 = Math.round(bottom) - 22 - lift;
      drawGlow(cx + 11, sy0 + 2, '#ffffff', 14, 0.5 + Math.sin(globalTime * 6) * 0.2);
      ctx.drawImage(SWORD_SPRITE, cx + 9, sy0);
    }
  }

  drawParticles();
  if (cs.boomGlow > 0) drawGlow(cx, FLOOR - 10, '#ff9a40', 110, cs.boomGlow * 0.85);
  drawWaves();
}

function renderCutsceneOverlay() {
  const t = cs.t;
  if (cs.flash > 0) {
    ctx.fillStyle = `rgba(255,250,230,${cs.flash * 0.8})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (t >= CS_TEXT) {
    const st = STYLE[cs.winner];
    drawGlow(W / 2, 38, st.body, 80, 0.4);
    drawText(`${st.name} GEWINNT!`, W / 2, 28, 4, st.text, 'center');
    if (Math.floor(globalTime * 2) % 2 === 0) drawText('LEERTASTE / ENTER: NEUE RUNDE', W / 2, 58, 1, '#fff4d8', 'center');
  }
  if (t < 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${1 - t / 0.5})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- Title ----------

function renderTitleOverlay() {
  const x0 = W / 2 - textWidth('GHOSTTOWER', 4) / 2;
  drawText('GHOST', x0, 22, 4, STYLE[0].text, 'left', '#1a1030');
  drawText('TOWER', x0 + 5 * 16, 22, 4, STYLE[1].text, 'left', '#1a1030');
  ctx.fillStyle = '#ffc040';
  ctx.fillRect(W / 2 - 70, 47, 140, 1);
  ctx.fillRect(W / 2 - 1, 46, 2, 3);
  for (let k = 0; k < 9; k++) {
    const x = W / 2 - 70 + k * 17.5;
    px(x, 48, '#3fa82a');
    px(x + 1, 49, '#7ae03a');
    if (k % 2 === 0) drawFlower(x + 1, 50, FLOWER_COLORS[k % FLOWER_COLORS.length], true);
  }
  drawText('GEISTER-DUELL FUER 2 SPIELER', W / 2, 54, 1, '#ffffff', 'center', '#1a1030');
  drawText('ROT: WASD + LEERTASTE', W / 2, 96, 1, STYLE[0].text, 'center', '#1a1030');
  drawText('BLAU: PFEILTASTEN + ENTER', W / 2, 104, 1, STYLE[1].text, 'center', '#1a1030');
  drawText('WEICH DEN BLOECKEN AUS, WENN SIE AUFTAUCHEN.', W / 2, 116, 1, '#ffffff', 'center', '#1a1030');
  drawText('SCHLAG SIE AN - DIE SPLITTER TREFFEN DEN GEGNER.', W / 2, 124, 1, '#ffffff', 'center', '#1a1030');
  drawText('ANGRIFFE BLOCKEN ANGRIFFE UND SPLITTER.', W / 2, 132, 1, '#ffffff', 'center', '#1a1030');
  if (Math.floor(globalTime * 2.5) % 2 === 0) drawText('LEERTASTE ODER ENTER ZUM STARTEN', W / 2, 146, 1, '#fff27a', 'center', '#1a1030');
  drawText(Sound.isMuted() ? 'M: MUSIK AN' : 'M: MUSIK AUS', W - 3, H - 7, 1, '#ffffff', 'right', '#1a1030');
}

// ---------- Main loop ----------

function update(dt) {
  globalTime += dt;
  stateTime += dt;
  updateShake(dt);
  if (state !== 'cutscene') {
    updateSky(dt);
    updateFog(dt);
  }
  switch (state) {
    case 'title':
      titleGhosts.forEach(g => animateGhost(g, dt));
      if (anyPressed(START_KEYS)) startRound();
      break;
    case 'countdown': {
      players.forEach(p => animateGhost(p, dt));
      const n = Math.floor(stateTime / 0.7);
      if (n <= 3 && (stateTime === dt || n !== Math.floor((stateTime - dt) / 0.7))) {
        Sound.sfx(n === 3 ? 'go' : 'beep');
        if (n === 3) addShake(0.3);
      }
      updateParticles(dt);
      if (stateTime >= 2.8) setState('play');
      break;
    }
    case 'play':
      updatePlay(dt);
      break;
    case 'ko': {
      const sdt = dt * 0.3;
      players.forEach(p => animateGhost(p, sdt));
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
  applyShake();
  if (state === 'title') renderWorld(() => titleGhosts.forEach(drawPlayer));
  else if (state === 'cutscene') renderCutsceneScene();
  else renderWorld(drawPlayActors);
  ctx.restore();

  ctx.drawImage(vignette, 0, 0);
  switch (state) {
    case 'title':
      renderTitleOverlay();
      break;
    case 'countdown': {
      drawHud();
      const n = 3 - Math.floor(stateTime / 0.7);
      drawGlow(W / 2, H / 2, '#ffd070', 50, 0.4);
      drawText(n > 0 ? String(n) : 'LOS!', W / 2, H / 2 - 15, 6, '#fff4c8', 'center', '#1a1030');
      break;
    }
    case 'play':
      drawHud();
      break;
    case 'ko':
      drawHud();
      drawGlow(W / 2, H / 2, '#ffffff', 60, 0.4);
      drawText('K.O.', W / 2, H / 2 - 15, 6, '#ffffff', 'center', '#1a1030');
      if (stateTime > 1.3) {
        ctx.fillStyle = `rgba(255,255,255,${clamp((stateTime - 1.3) / 0.5, 0, 1)})`;
        ctx.fillRect(0, 0, W, H);
      }
      break;
    case 'cutscene':
      renderCutsceneOverlay();
      break;
  }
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
