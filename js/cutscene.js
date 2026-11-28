'use strict';

// ---------- Cutscene ----------

const CS_WALL = 56;
const WIN_Y0 = 40, WIN_Y1 = 200, WIN_HALF = 40, WIN_ARCH = WIN_Y0 + WIN_HALF, TRANSOM = 130;
const CS_WINDOWS = [W / 2 - 120, W / 2, W / 2 + 120];
const LAND_Y = 74;

const HERO_ROWS = [
  '......OOOO......',
  '....OOLLLBOO....',
  '...OLLBBBBBBO...',
  '..OLBBBBBBBBBO..',
  '..OLBBBBBBBBBO..',
  '.OLBBFFFFFFBBBO.',
  '.OLBFFFFFFFFFBO.',
  '.OBBFEEFFFEEFBO.',
  '.OBBFEGFFFEGFBO.',
  '.OBBFFFFFFFFFBO.',
  '.OBBBFFFFFFFBBO.',
  'OSSSSSSSSSSSSSSO',
  'OsSSSSSSSSSSSSsO',
  '.OBBBBBBBBBBBBO.',
  'OHBBBBBBBBBBBBHO',
  'OLBBBBBBBBBBBBDO',
  'OLBBBBBBBBBBBDDO',
  'OBBBBBBBBBBBDDDO',
];
const HERO_TAILS = [
  ['OBBBOOBBBOOBBDDO', '.OOO..OOO..OOOO.'],
  ['OBBOOBBBBOOBBBDO', '.OO..OOOO..OOOO.'],
];

function makeHero(i, frame, dead) {
  const st = STYLE[i];
  const spr = spriteFromRows([...HERO_ROWS, ...HERO_TAILS[frame]], {
    O: '#14060a', B: dead ? st.dark : st.body, L: dead ? st.body : st.light, D: dead ? '#2a1018' : st.dark,
    F: '#1a0c18', E: dead ? '#1a0c18' : '#ffffff', G: dead ? '#1a0c18' : st.edge,
    S: dead ? st.dark : st.edge, s: dead ? '#2a1018' : st.dark, H: dead ? st.body : st.light,
  });
  if (dead) {
    const g = spr.getContext('2d');
    g.fillStyle = '#8a7a80';
    g.fillRect(5, 8, 2, 1);
    g.fillRect(10, 8, 2, 1);
  }
  return spr;
}

const heroSprites = STYLE.map((_, i) => [0, 1].map(f => makeHero(i, f, false)));
const heroDead = STYLE.map((_, i) => makeHero(i, 0, true));

function drawHero(i, dead) {
  ctx.drawImage(dead ? heroDead[i] : heroSprites[i][Math.floor(globalTime * 5) % 2], -8, -20);
  if (dead) return;
  const st = STYLE[i];
  for (let k = 1; k <= 6; k++) {
    ctx.fillStyle = k >= 5 ? st.dark : st.edge;
    ctx.fillRect(7 + k, -9 + Math.round(Math.sin(globalTime * 9 - k * 0.9) * k * 0.35), 1, k >= 5 ? 1 : 2);
  }
  drawGlow(-2, -12, st.edge, 5, 0.7);
  drawGlow(3, -12, st.edge, 5, 0.7);
}

const csLandscape = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d'), rnd = seeded(777);
  const grd = g.createLinearGradient(0, 0, 0, 130 + LAND_Y);
  grd.addColorStop(0, '#4aa8ec');
  grd.addColorStop(1, '#d8f0ff');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  const sunX = Math.round(W * 0.66), sunY = 46 + LAND_Y;
  for (let y = -9; y <= 9; y++) {
    for (let x = -9; x <= 9; x++) {
      const d = Math.hypot(x, y);
      if (d > 8.5) continue;
      g.fillStyle = d > 7 ? '#fff0a0' : '#fffbe0';
      g.fillRect(sunX + x, sunY + y, 1, 1);
    }
  }
  const layer = (yAt, colorAt, top) => {
    for (let x = 0; x < W; x++) {
      const y = Math.round(yAt(x)), falling = yAt(x + 1) > yAt(x);
      g.fillStyle = colorAt(falling);
      g.fillRect(x, y, 1, H - y);
      if (top) top(x, y, falling);
    }
  };
  const far = x => LAND_Y + 96 - Math.abs(Math.sin(x * 0.028 + 1.3)) ** 1.6 * 30 - Math.abs(Math.sin(x * 0.071 + 0.4)) * 9;
  const mid = x => LAND_Y + 104 - Math.abs(Math.sin(x * 0.045 + 2.1)) ** 1.3 * 18 - Math.sin(x * 0.13) * 3;
  const hill = x => LAND_Y + 112 - Math.sin(x * 0.022 + 0.7) * 6 - Math.sin(x * 0.07 + 1) * 3 - 6;
  const meadow = x => LAND_Y + 120 - Math.sin(x * 0.04 + 2) * 2;
  layer(far, f => f ? '#7a8ad2' : '#9aaae6', (x, y, f) => {
    if (y >= 78 + LAND_Y) return;
    g.fillStyle = f ? '#d8e0f4' : '#ffffff';
    g.fillRect(x, y, 1, Math.round((78 + LAND_Y - y) * 0.5) + 1);
  });
  layer(mid, f => f ? '#5a78c0' : '#6a8ad0');
  layer(hill, f => f ? '#3e9a4c' : '#4fb058', (x, y) => {
    g.fillStyle = '#7ad66a';
    g.fillRect(x, y, 1, 1);
  });
  for (let k = 0; k < 16; k++) {
    const tx = Math.floor(rnd() * W), ty = Math.round(hill(tx)) + 3;
    for (let r = 0; r < 7; r++) {
      const w = 1 + Math.floor(r / 2) * 2;
      g.fillStyle = '#2a6a3a';
      g.fillRect(tx - (w >> 1), ty - 8 + r, w, 1);
      g.fillStyle = '#3a8a4a';
      g.fillRect(tx - (w >> 1), ty - 8 + r, 1, 1);
    }
    g.fillStyle = '#5a3a20';
    g.fillRect(tx, ty - 1, 1, 2);
  }
  layer(meadow, () => '#62c452', (x, y) => {
    g.fillStyle = '#9ae870';
    g.fillRect(x, y, 1, 1);
  });
  for (let k = 0; k < 220; k++) {
    const x = Math.floor(rnd() * W), y = Math.floor(lerp(meadow(x) + 2, WIN_Y1 + 2, rnd()));
    g.fillStyle = rnd() < 0.35 ? FLOWER_COLORS[Math.floor(rnd() * FLOWER_COLORS.length)] : '#4aa83e';
    g.fillRect(x, y, 1, 1);
  }
  return c;
})();

function inWindow(x, y) {
  if (y >= WIN_Y1 || y < WIN_Y0) return 0;
  for (const cx of CS_WINDOWS) {
    const dx = x + 0.5 - cx;
    if (Math.abs(dx) >= WIN_HALF) continue;
    if (y >= WIN_ARCH || Math.hypot(dx, y + 0.5 - WIN_ARCH) < WIN_HALF) return cx;
  }
  return 0;
}

const csInterior = (() => {
  const c = createCanvas(W, H), g = c.getContext('2d'), rnd = seeded(99);
  const dot = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const near = (x, y, r) => inWindow(x - r, y) || inWindow(x + r, y) || inWindow(x, y - r) || inWindow(x, y + r);
  for (let y = 0; y < FLOOR; y++) {
    for (let x = 0; x < W; x++) {
      const win = inWindow(x, y);
      if (win) {
        const dx = x + 0.5 - win;
        if (Math.abs(dx) < 1.5 || Math.abs(y - TRANSOM) < 1.5) dot(x, y, Math.abs(dx) < 0.5 || y === TRANSOM + 1 ? '#a89c88' : '#e8e0cc');
        continue;
      }
      const sill = CS_WINDOWS.find(cx => Math.abs(x + 0.5 - cx) < WIN_HALF + 5);
      if (sill && y >= WIN_Y1 && y < WIN_Y1 + 5) {
        dot(x, y, y === WIN_Y1 ? '#fff8e8' : y < WIN_Y1 + 3 ? '#e0d6c0' : '#8a7e68');
        continue;
      }
      if (near(x, y, 1)) { dot(x, y, '#5a5040'); continue; }
      if (near(x, y, 4)) { dot(x, y, near(x, y, 2) ? '#b8ac96' : '#ece4d0'); continue; }
      const row = Math.floor(y / 6), ry = y % 6, bx = (x + (row % 2) * 6) % 12;
      let col;
      if (x === CS_WALL - 1 || x === W - CS_WALL) col = '#1e2a1e';
      else if (x < CS_WALL - 10 || x >= W - CS_WALL + 10) {
        col = ry === 0 || bx === 0 ? '#2e4430' : ry === 1 ? '#5a7a52' : rnd() < 0.15 ? '#3e5a3c' : '#4a6a46';
      } else if (x < CS_WALL) col = ry === 0 ? '#7a9a68' : '#a8c890';
      else if (x >= W - CS_WALL) col = ry === 0 ? '#4a6a40' : '#6a8a5a';
      else if (ry === 0 || bx === 0) col = '#5a7a4c';
      else if (ry === 1) col = '#b4d49a';
      else if (rnd() < 0.06) col = LEAF_COLORS[Math.floor(rnd() * LEAF_COLORS.length)];
      else col = rnd() < 0.2 ? '#8aaa74' : '#98b880';
      dot(x, y, mixHex(col, '#1a1020', clamp((40 - y) / 120, 0, 0.3)));
    }
  }
  for (let y = FLOOR; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const r = Math.floor((y - FLOOR) / 7), ry = (y - FLOOR) % 7, bx = (x + (r % 2) * 10) % 20;
      let col = y === FLOOR ? '#d8cac0' : ry === 6 || bx === 0 ? '#6e625c' : ry === 0 ? '#c8bab0' : '#a89a90';
      const lit = CS_WINDOWS.some(cx => Math.abs(x - cx - 40) < 30);
      if (lit) col = mixHex(col, '#fff0d0', 0.2);
      dot(x, y, col);
    }
  }
  return c;
})();

const csClouds = Array.from({ length: 5 }, () => ({ x: rand(0, W), y: rand(28, 62), speed: rand(2, 5), sprite: makeCloud() }));
const CS_VINES = Array.from({ length: 12 }, (_, k) => ({
  x: CS_WALL + 6 + k * (W - 2 * CS_WALL - 12) / 11 + rand(-4, 4), len: rand(8, 40), seed: rand(0, 10),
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

function updateCutsceneClouds(dt) {
  for (const c of csClouds) {
    c.x += c.speed * dt;
    if (c.x > W) c.x = -c.sprite.width;
  }
}

function updateCutscene(dt) {
  cs.t += dt;
  cs.flash = Math.max(0, cs.flash - dt * 2.5);
  cs.boomGlow = Math.max(0, cs.boomGlow - dt * 0.7);
  updateCutsceneClouds(dt);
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

function drawLightShafts() {
  for (const cx of CS_WINDOWS) {
    ctx.fillStyle = 'rgba(255,244,214,0.08)';
    ctx.beginPath();
    ctx.moveTo(cx - WIN_HALF, WIN_ARCH);
    ctx.lineTo(cx + WIN_HALF, WIN_ARCH);
    ctx.lineTo(cx + WIN_HALF + 46, FLOOR);
    ctx.lineTo(cx - WIN_HALF + 46, FLOOR);
    ctx.closePath();
    ctx.fill();
    for (let k = 0; k < 6; k++) {
      const t = (globalTime * 0.05 + k * 0.17) % 1, y = lerp(WIN_ARCH, FLOOR, t);
      ctx.globalAlpha = Math.sin(t * Math.PI) * 0.7;
      px(cx - WIN_HALF + (k * 23) % (WIN_HALF * 2) + (y - WIN_ARCH) * 46 / (FLOOR - WIN_ARCH), y, '#fff8e0');
    }
    ctx.globalAlpha = 1;
  }
}

function drawTowerInterior() {
  ctx.drawImage(csLandscape, 0, 0);
  for (const c of csClouds) ctx.drawImage(c.sprite, Math.round(c.x), Math.round(c.y));
  ctx.drawImage(csInterior, 0, 0);
  drawLightShafts();
  drawBanner(W / 2 - 60, 0, 18, 60, STYLE[0].body);
  drawBanner(W / 2 + 60, 0, 18, 60, STYLE[1].body);
  for (const v of CS_VINES) drawHangingVine(v.x, 0, v.len, v.seed, v.flower);
  drawHangingVine(CS_WALL - 3, 0, 120, 1.3, '#ff5ab4');
  drawHangingVine(W - CS_WALL + 2, 0, 105, 4.1, '#5af0ff');
  drawHangingVine(14, 0, 80, 2.2, '#ffe04a');
  drawHangingVine(W - 15, 0, 90, 5.5, '#c07aff');
  drawTorch(CS_WALL - 5, 96, 1.4, 1);
  drawTorch(W - CS_WALL + 5, 96, 1.4, 2);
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
  drawShroomCluster(CS_WALL + 14, FLOOR, '#3affe0');
  drawShroomCluster(W - CS_WALL - 14, FLOOR, '#ff4adf');
}

function renderCutsceneScene() {
  drawTowerInterior();
  const t = cs.t, cx = W / 2;

  if (t >= CS_LOSER_START) {
    const k = clamp((t - CS_LOSER_START) / (CS_LOSER_LAND - CS_LOSER_START), 0, 1);
    const cy = lerp(-20, FLOOR - 8, k * k);
    if (k < 1) for (const dx of [-3, 3]) pixelLine(cx + dx, cy - 26, cx + dx, cy - 12, STYLE[cs.loser].light);
    ctx.save();
    ctx.translate(cx, FLOOR);
    if (cs.boom) ctx.scale(1.15, 0.75);
    ctx.translate(0, Math.round(cy - FLOOR));
    ctx.rotate(-Math.PI / 2 * k);
    ctx.translate(0, 10);
    drawHero(cs.loser, true);
    ctx.restore();
  }

  if (t >= CS_WIN_START) {
    const st = STYLE[cs.winner];
    const land = FLOOR - 12;
    let bottom = land, sx = 1, sy = 1;
    if (t < CS_WIN_LAND) {
      const k = (t - CS_WIN_START) / (CS_WIN_LAND - CS_WIN_START);
      bottom = lerp(-10, land, k * k);
      for (const dx of [-6, -3, 0, 3, 6]) pixelLine(cx + dx, bottom - 64 + Math.abs(dx) * 3, cx + dx, bottom - 21, st.light);
      drawGlow(cx, bottom - 34, st.light, 24, 0.5);
    } else if (t < CS_STAND) {
      sx = 1.35;
      sy = 0.55;
    } else {
      const k = clamp((t - CS_STAND) / 0.4, 0, 1), e = easeOutBack(k);
      sx = lerp(1.35, 1, e);
      sy = lerp(0.55, 1, e);
      bottom = land - Math.sin(k * Math.PI) * 6;
    }
    drawGlow(cx, bottom - 10, st.body, 28, 0.55);
    ctx.save();
    ctx.translate(cx, Math.round(bottom));
    ctx.scale(sx, sy);
    drawHero(cs.winner, false);
    ctx.restore();
    if (t >= CS_TEXT) drawGlow(cx, Math.round(bottom) - 10, st.edge, 20 + Math.sin(globalTime * 6) * 3, 0.5);
  }

  drawParticles();
  if (cs.boomGlow > 0) {
    drawGlow(cx, FLOOR - 10, '#ff9a40', 110, cs.boomGlow * 0.85);
    addLight(cx, FLOOR - 10, 180, '#ffa040', cs.boomGlow);
  }
  if (t >= CS_WIN_START) addLight(cx, t < CS_WIN_LAND ? lerp(-10, FLOOR - 12, ((t - CS_WIN_START) / (CS_WIN_LAND - CS_WIN_START)) ** 2) - 10 : FLOOR - 22, 80, STYLE[cs.winner].glow, 0.9);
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
