'use strict';

// ---------- Game state ----------

let state = 'title', stateTime = 0, globalTime = 0;
let players = [], objects = [], projectiles = [], particles = [], waves = [];
let roundTime = 0, spawnTimer = 0, hitstop = 0;
let koLoser = null, cs = null, deathFx = null, soloMode = false;

function makePlayer(i) {
  return {
    i, x: i === 0 ? ACX - 50 : ACX + 50, y: ACY, vx: 0, vy: 0, kx: 0, ky: 0,
    fx: i === 0 ? 1 : -1, fy: 0, lives: MAX_LIVES, invuln: 0, flash: 0,
    cooldown: 0, swing: null, dead: false, bob: i * 2.1,
    ang: i === 0 ? 0 : Math.PI, tail: null,
  };
}

const TAIL_RADII = Array.from({ length: 7 }, (_, k) => lerp(4.5, 1.5, k / 6));
const TAIL_GAP = 2.2;
const TAIL_ANCHOR = 4;

function animateGhost(p, dt) {
  const target = Math.atan2(p.fy, p.fx);
  p.ang += Math.atan2(Math.sin(target - p.ang), Math.cos(target - p.ang)) * Math.min(1, dt * 14);
  const c = Math.cos(p.ang), s = Math.sin(p.ang);
  if (!p.tail) p.tail = TAIL_RADII.map((_, k) => ({ x: p.x - c * (TAIL_ANCHOR + k * TAIL_GAP), y: p.y - s * (TAIL_ANCHOR + k * TAIL_GAP) }));
  p.tail[0].x = p.x - c * TAIL_ANCHOR;
  p.tail[0].y = p.y - s * TAIL_ANCHOR;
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
titleGhosts[0].x = ACX - 32;
titleGhosts[1].x = ACX + 32;
titleGhosts.forEach(g => { g.y = ACY - 38; });

function setState(s) {
  state = s;
  stateTime = 0;
  Sound.play(s === 'cutscene' ? 'off' : 'loop');
}

function returnToTitle() {
  netClose();
  net.lobby = null;
  objects = [];
  projectiles = [];
  particles = [];
  waves = [];
  cs = deathFx = koLoser = null;
  setState('title');
}

function startRound() {
  players = [makePlayer(0), makePlayer(1)];
  players[1].ai = soloMode ? makeAI() : null;
  objects = [];
  projectiles = [];
  particles = [];
  waves = [];
  roundTime = 0;
  spawnTimer = 0.8;
  hitstop = 0;
  koLoser = null;
  cs = null;
  deathFx = null;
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
    if (p.glow) drawGlow(p.x, p.y, p.color, p.size * 3 + 4, a * 0.3);
    if (!p.core) continue;
    ctx.globalAlpha = a;
    if (p.streak) {
      pixelLine(p.x + 1, p.y + 1, p.x + 1 - p.vx * 0.045, p.y + 1 - p.vy * 0.045, EFFECT_SHADOW);
      pixelLine(p.x, p.y, p.x - p.vx * 0.045, p.y - p.vy * 0.045, p.color);
    } else {
      const x = Math.round(p.x - p.size / 2), y = Math.round(p.y - p.size / 2);
      if (p.outline || p.size >= 2) {
        ctx.fillStyle = EFFECT_SHADOW;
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
      px(w.x + c * (r + 1), w.y + s * (r + 1), EFFECT_SHADOW);
      px(w.x + c * r, w.y + s * r, w.color);
      if (w.maxR > 20) px(w.x + c * (r - 1), w.y + s * (r - 1), w.color);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- Players & combat ----------

function clampToArena(p) {
  [p.x, p.y] = clampToShape(p.x, p.y, R_ARENA - 7);
}

function swingAngle(s) {
  const prog = clamp((s.t - SWING_ACTIVE_START) / (SWING_ACTIVE_END - SWING_ACTIVE_START), 0, 1);
  return s.angle - SWORD_ARC + 2 * SWORD_ARC * (1 - (1 - prog) ** 2);
}

function readInput(p) {
  if (p.ai) return p.ai.input;
  if (net.role === 'host' && p.i === 1) return takeRemoteInput();
  const sets = soloMode || net.role ? CONTROLS : [CONTROLS[p.i]];
  let ix = 0, iy = 0;
  for (const c of sets) {
    ix += (keys.has(c.right) ? 1 : 0) - (keys.has(c.left) ? 1 : 0);
    iy += (keys.has(c.down) ? 1 : 0) - (keys.has(c.up) ? 1 : 0);
  }
  return { ix: clamp(ix, -1, 1), iy: clamp(iy, -1, 1), attack: sets.some(c => anyPressed(c.attack)) };
}

function updatePlayer(p, dt) {
  const input = readInput(p);
  let ix = input.ix, iy = input.iy;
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

  p.invuln = Math.max(0, p.invuln - dt);
  p.flash = Math.max(0, p.flash - dt);
  p.cooldown = Math.max(0, p.cooldown - dt);
  if (p.swing) {
    p.swing.t += dt;
    if (p.swing.t >= SWING_TIME) p.swing = null;
  }
  if (p.cooldown <= 0 && input.attack) {
    p.swing = { t: 0, angle: Math.atan2(p.fy, p.fx), hitPlayer: false, clashed: false };
    p.cooldown = SWING_COOLDOWN;
    addShake(0.08, p.fx * 1.5, p.fy * 1.5);
    Sound.sfx('swing');
  }
  animateGhost(p, dt);
  if (swingActive(p)) {
    const a = swingAngle(p.swing), st = STYLE[p.i];
    for (let n = 0; n < 2; n++) {
      const r = SWORD_R - rand(0, 8);
      addParticle({
        x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r,
        vx: Math.cos(a) * rand(20, 60) - Math.sin(a) * 40, vy: Math.sin(a) * rand(20, 60) + Math.cos(a) * 40,
        color: pick([st.body, st.edge, st.dark]), size: 2, life: rand(0.3, 0.6), drag: 3, outline: true,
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
  const cols = [STYLE[p.i].body, STYLE[p.i].edge, '#b060f0', '#ffffff'];
  burst(p.x, p.y, cols, 36, 150);
  flashGlow(p.x, p.y, '#b060f0', 12, 0.3);
  addWave(p.x, p.y, '#b060f0', 30, 0.35);
  addShake(0.5, dx / d * 4, dy / d * 4);
  hitstop = 0.08;
  Sound.sfx(p.lives <= 0 ? 'ko' : 'hit');
  if (p.lives <= 0) {
    p.dead = true;
    p.swing = null;
    koLoser = p;
    deathFx = makeDeathFx(p);
    burst(p.x, p.y, cols, 70, 220);
    flashGlow(p.x, p.y, '#ffffff', 10, 0.3);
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
    const a = base + (k - 1.5) * 0.12 + rand(-0.03, 0.03), s = rand(80, 95);
    projectiles.push({ x: cp.x, y: cp.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, owner: p.i, life: 3.2, color: o.chip });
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
      if (o.phase !== 'solid' || o.splintered) continue;
      const cp = closestPoint(o, p.x, p.y);
      if (inSwing(p, cp.x, cp.y)) {
        o.splintered = true;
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
  const st = pr.owner < 0 ? NEUTRAL_STYLE : STYLE[pr.owner];
  drawGlow(pr.x, pr.y, st.body, 13, 0.85);
  addLight(pr.x, pr.y, 30, st.glow, 0.7);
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
  if (s.clashed) return;
  const a0 = s.angle - SWORD_ARC, cur = swingAngle(s);
  addLight(x + Math.cos(s.angle) * 18, y + Math.sin(s.angle) * 18, 55, st.edge, 0.7);
  if (cur <= a0) return;
  const fade = s.t > SWING_ACTIVE_END ? 1 - (s.t - SWING_ACTIVE_END) / (SWING_TIME - SWING_ACTIVE_END) : 1;
  const mid = (a0 + cur) / 2;
  drawGlow(x + Math.cos(mid) * 20, y + Math.sin(mid) * 20, st.body, 16, 0.35 * fade);
  ctx.globalAlpha = fade;
  for (let a = a0; a <= cur; a += 0.03) {
    const thick = Math.max(1, Math.round(Math.sin(Math.PI * (a - a0) / (2 * SWORD_ARC)) * 9));
    px(x + Math.cos(a) * (SWORD_R + 1), y + Math.sin(a) * (SWORD_R + 1), EFFECT_SHADOW);
    px(x + Math.cos(a) * (SWORD_R - thick), y + Math.sin(a) * (SWORD_R - thick), EFFECT_SHADOW);
    for (let k = 0; k < thick; k++) {
      const r = SWORD_R - k;
      px(x + Math.cos(a) * r, y + Math.sin(a) * r, k < 2 ? st.edge : k >= thick - 2 ? st.dark : st.body);
    }
  }
  ctx.globalAlpha = 1;
}

function disk(x, y, r, color) {
  const cx = Math.round(x), cy = Math.round(y), R = Math.floor(r);
  ctx.fillStyle = color;
  for (let dy = -R; dy <= R; dy++) {
    const w = Math.floor(Math.sqrt(r * r - dy * dy));
    ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1);
  }
}

const HIT_RAY_COLORS = ['#6a3ae0', '#d040b0', '#a050f0', '#8a2ad0'];
const HIT_WAVE_LIFE = 0.8, HIT_WAVE_RADIUS = 60, HIT_RAYS = 36;

function drawBubble(p, x, y) {
  const t = (INVULN_TIME - p.invuln) / HIT_WAVE_LIFE;
  if (t >= 1) return;
  const R = lerp(6, HIT_WAVE_RADIUS, 1 - (1 - t) ** 2.5);
  ctx.globalAlpha = 1 - t * t;
  for (let n = 0; n < HIT_RAYS; n++) {
    const a = n / HIT_RAYS * Math.PI * 2 + (n % 3) * 0.05, r0 = R * (0.15 + (n % 4) * 0.08);
    pixelLine(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * R, y + Math.sin(a) * R, HIT_RAY_COLORS[n % 4]);
  }
  for (const [rr, col] of [[R, '#7a2ad8'], [R + 1, '#d050c0'], [R + 2, EFFECT_SHADOW]]) {
    for (let a = 0; a < Math.PI * 2; a += 0.6 / rr) px(x + Math.cos(a) * rr, y + Math.sin(a) * rr, col);
  }
  ctx.globalAlpha = 1;
  drawGlow(x, y, '#ffffff', R * 0.6, (1 - t) * 0.8);
}

function drawPlayer(p) {
  if (p.dead && deathFx) return;
  const x = Math.round(p.x), y = Math.round(p.y) + Math.round(Math.sin(globalTime * 4 + p.bob));
  if (!p.dead) {
    drawGlow(x, y, STYLE[p.i].glow, 20, 0.6);
    addLight(x, y, 80, STYLE[p.i].glow, 0.9);
  }
  if (p.invuln > 0 && !p.dead) drawBubble(p, x, y);
  if (p.tail) {
    const ox = x - p.x, oy = y - p.y;
    drawGhostShape(p.i, x, y, p.ang, p.tail.map(t => ({ x: t.x + ox, y: t.y + oy })), p.dead, p.flash > 0);
  }
  if (p.swing && !p.dead) drawSwing(p, x, y);
}

function drawHud() {
  const red = net.role === 'host' ? 'ROT (DU)' : 'ROT';
  const blue = soloMode ? 'BLAU (KI)' : net.role === 'guest' ? 'BLAU (DU)' : 'BLAU';
  const redX = 3 + textWidth(red, 1) + 4, blueX = W - 3 - textWidth(blue, 1) - 4 - MAX_LIVES * 9;
  drawText(red, 3, 4, 1, STYLE[0].text, 'left', '#1a1030');
  drawText(blue, W - 3, 4, 1, STYLE[1].text, 'right', '#1a1030');
  for (let k = 0; k < MAX_LIVES; k++) {
    ctx.drawImage(k < players[0].lives ? heartFull[0] : heartEmpty, redX + k * 9, 2);
    ctx.drawImage(MAX_LIVES - 1 - k < players[1].lives ? heartFull[1] : heartEmpty, blueX + k * 9, 2);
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
  for (const p of players) if (p.ai) updateAI(p, dt);
  applyPull(dt);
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
  ctx.drawImage(towerShadow, 8, 8);
  renderWalls();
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
  drawDeathFx();
}

const DEATH_SUCK = 0.5, DEATH_BLAST = 0.7, DEATH_INK = '#0a0608';

function makeDeathFx(p) {
  return {
    x: p.x, y: p.y, i: p.i, t: 0,
    tendrils: Array.from({ length: 14 }, (_, k) => ({ a: k / 14 * Math.PI * 2 + rand(-0.2, 0.2), r: rand(30, 50), w: pick([1, 2]) })),
  };
}

function pixelRing(x, y, r, col) {
  if (r < 1) return;
  for (let a = 0; a < Math.PI * 2; a += 0.7 / r) px(x + Math.cos(a) * r, y + Math.sin(a) * r, col);
}

function drawDeathFx() {
  if (!deathFx) return;
  const f = deathFx, st = STYLE[f.i], p = players[f.i];
  if (f.t < DEATH_SUCK) {
    const k = f.t / DEATH_SUCK;
    ctx.save();
    ctx.translate(Math.round(f.x), Math.round(f.y));
    ctx.scale(1 - k, 1 - k);
    drawGhostShape(f.i, 0, 0, p.ang, p.tail.map(t => ({ x: t.x - p.x, y: t.y - p.y })), true, false);
    ctx.restore();
    for (const t of f.tendrils) {
      const r0 = t.r * (1 - k), wob = Math.sin(f.t * 20 + t.a * 3) * 3 * (1 - k);
      for (let w = 0; w < t.w; w++) {
        pixelLine(f.x + Math.cos(t.a) * (r0 + 12) + wob + w, f.y + Math.sin(t.a) * (r0 + 12), f.x + Math.cos(t.a) * r0 + w, f.y + Math.sin(t.a) * r0, DEATH_INK);
      }
    }
  } else if (f.t < DEATH_SUCK + DEATH_BLAST) {
    const k = (f.t - DEATH_SUCK) / DEATH_BLAST, r = lerp(2, 60, 1 - (1 - k) ** 3);
    ctx.globalAlpha = 1 - k;
    for (let n = 0; n < 4; n++) pixelRing(f.x, f.y, r - n, DEATH_INK);
    pixelRing(f.x, f.y, r + 1, st.edge);
    pixelRing(f.x, f.y, r - 4, st.body);
    ctx.globalAlpha = 1;
    drawGlow(f.x, f.y, st.glow, 26, (1 - k) * 0.8);
  }
}

// ---------- Title ----------

function renderTitleOverlay() {
  const x0 = W / 2 - textWidth('GHOSTTOWER', 4) / 2;
  drawText('GHOST', x0, 20, 4, STYLE[0].text, 'left', '#1a1030');
  drawText('TOWER', x0 + 5 * 16, 20, 4, STYLE[1].text, 'left', '#1a1030');
  ctx.fillStyle = '#ffc040';
  ctx.fillRect(W / 2 - 70, 45, 140, 1);
  ctx.fillRect(W / 2 - 1, 44, 2, 3);
  for (let k = 0; k < 9; k++) {
    const x = W / 2 - 70 + k * 17.5;
    px(x, 46, '#3fa82a');
    px(x + 1, 47, '#7ae03a');
    if (k % 2 === 0) drawFlower(x + 1, 48, FLOWER_COLORS[k % FLOWER_COLORS.length], true);
  }
  drawText('GEISTER-DUELL FUER 2 SPIELER', W / 2, 52, 1, '#ffffff', 'center', '#1a1030');
  const py = ACY - 8;
  ctx.fillStyle = 'rgba(26,16,48,0.55)';
  ctx.fillRect(W / 2 - 112, py, 224, 83);
  drawText('ROT: WASD + LEERTASTE', W / 2, py + 5, 1, STYLE[0].text, 'center', '#1a1030');
  drawText('BLAU: PFEILTASTEN + ENTER', W / 2, py + 13, 1, STYLE[1].text, 'center', '#1a1030');
  drawText('WEICH DEN BLOECKEN AUS, WENN SIE AUFTAUCHEN.', W / 2, py + 25, 1, '#ffffff', 'center', '#1a1030');
  drawText('SCHLAG SIE AN - DIE SPLITTER TREFFEN DEN GEGNER.', W / 2, py + 33, 1, '#ffffff', 'center', '#1a1030');
  drawText('ANGRIFFE BLOCKEN ANGRIFFE UND SPLITTER.', W / 2, py + 41, 1, '#ffffff', 'center', '#1a1030');
  drawText('1: GEGEN KI      2: ZWEI SPIELER', W / 2, py + 55, 1, '#fff27a', 'center', '#1a1030');
  drawText('3: ONLINE ERSTELLEN      4: ONLINE BEITRETEN', W / 2, py + 64, 1, '#fff27a', 'center', '#1a1030');
  drawText(`KI-STUFE: ${AI_LEVELS[aiLevel].name} - TASTE K`, W / 2, py + 73, 1, '#c8e8ff', 'center', '#1a1030');
  drawText(`MUSIK ${Sound.isMuted() ? 'AUS' : 'AN'} - TASTE M`, W - 3, H - 7, 1, '#ffffff', 'right', '#1a1030');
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
  if (state !== 'title' && pressed.has('Escape')) {
    returnToTitle();
    return;
  }
  if (net.role === 'guest') {
    if (state === 'lobby') updateLobby();
    guestUpdate(dt);
    return;
  }
  switch (state) {
    case 'title':
      titleGhosts.forEach(g => animateGhost(g, dt));
      if (pressed.has('KeyK')) aiLevel = (aiLevel + 1) % AI_LEVELS.length;
      if (anyPressed(['Digit1', 'Numpad1'])) soloMode = true;
      if (anyPressed(['Digit2', 'Numpad2'])) soloMode = false;
      if (anyPressed(['Digit1', 'Numpad1', 'Digit2', 'Numpad2', ...START_KEYS])) startRound();
      else if (anyPressed(['Digit3', 'Numpad3'])) netHost();
      else if (anyPressed(['Digit4', 'Numpad4'])) netJoinStart();
      break;
    case 'lobby':
      titleGhosts.forEach(g => animateGhost(g, dt));
      updateLobby();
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
      if (deathFx) deathFx.t += dt;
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
  if (state === 'cutscene') {
    renderCutsceneScene();
    applyLighting(paintCutsceneAmbient);
  } else {
    renderWorld(state === 'title' || state === 'lobby' ? () => titleGhosts.forEach(drawPlayer) : drawPlayActors);
    applyLighting();
    drawGodRays();
  }
  ctx.restore();

  ctx.drawImage(vignette, 0, 0);
  switch (state) {
    case 'lobby':
      renderLobbyOverlay();
      break;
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
  netUpdate(dt);
  pressed.clear();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
