'use strict';

// ---------- Game state ----------

let state = 'title', stateTime = 0, globalTime = 0;
let players = [], objects = [], projectiles = [], particles = [], waves = [];
let roundTime = 0, spawnTimer = 0, hitstop = 0;
let koLoser = null, cs = null, deathFx = null;

function makePlayer(i) {
  return {
    i, x: i === 0 ? ACX - 50 : ACX + 50, y: ACY, vx: 0, vy: 0, kx: 0, ky: 0,
    fx: i === 0 ? 1 : -1, fy: 0, lives: MAX_LIVES, invuln: 0, flash: 0,
    cooldown: 0, swing: null, dead: false, bob: i * 2.1, trail: [], trailTimer: 0,
    ang: i === 0 ? 0 : Math.PI, tail: null,
  };
}

const TAIL_RADII = [4, 3.5, 3, 2.5, 2, 1.5];
const TAIL_GAP = 2.0;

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
titleGhosts[0].x = ACX - 32;
titleGhosts[1].x = ACX + 32;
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
    deathFx = makeDeathFx(p, dx / d, dy / d);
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
  if (s.clashed) return;
  const a0 = s.angle - SWORD_ARC, cur = swingAngle(s);
  if (cur <= a0) return;
  const fade = s.t > SWING_ACTIVE_END ? 1 - (s.t - SWING_ACTIVE_END) / (SWING_TIME - SWING_ACTIVE_END) : 1;
  const mid = (a0 + cur) / 2;
  drawGlow(x + Math.cos(mid) * 20, y + Math.sin(mid) * 20, st.body, 16, 0.35 * fade);
  ctx.globalAlpha = fade;
  for (let a = a0; a <= cur; a += 0.03) {
    const thick = Math.max(1, Math.round(Math.sin(Math.PI * (a - a0) / (2 * SWORD_ARC)) * 9));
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

function drawBubble(p, x, y) {
  const grow = clamp((INVULN_TIME - p.invuln) / 0.15, 0, 1);
  const fade = clamp(p.invuln / 0.3, 0, 1);
  const R = 15 * grow + Math.sin(globalTime * 20) * 0.6;
  const cols = ['#6a3ae0', '#d040b0', '#a050f0', '#8a2ad0'];
  drawGlow(x, y, '#a050f0', R + 8, 0.4 * fade);
  ctx.globalAlpha = 0.85 * fade;
  for (let n = 0; n < 18; n++) {
    const a = n / 18 * Math.PI * 2 + globalTime * 1.5, r0 = 3 + (n % 3);
    pixelLine(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * R, y + Math.sin(a) * R, cols[n % 4]);
  }
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    px(x + Math.cos(a) * R, y + Math.sin(a) * R, '#7a2ad8');
    px(x + Math.cos(a) * (R + 1), y + Math.sin(a) * (R + 1), '#d050c0');
  }
  ctx.globalAlpha = 1;
}

function drawPlayer(p) {
  const st = STYLE[p.i];
  const x = Math.round(p.x), y = Math.round(p.y) + Math.round(Math.sin(globalTime * 4 + p.bob));
  if (!p.dead) drawGlow(x, y, st.body, 20 + Math.sin(globalTime * 3 + p.bob) * 3, 0.4);
  p.trail.forEach((t, k) => {
    ctx.globalAlpha = 0.15 + 0.07 * k;
    disk(t.x, t.y, 5.5, st.light);
  });
  ctx.globalAlpha = 1;
  if (p.invuln > 0 && !p.dead) drawBubble(p, x, y);
  if (p.tail) {
    const ox = x - p.x, oy = y - p.y;
    drawGhostShape(p.i, x, y, p.ang, p.tail.map(t => ({ x: t.x + ox, y: t.y + oy })), p.dead, p.flash > 0);
  }
  if (p.swing && !p.dead) drawSwing(p, x, y);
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
  ctx.fillStyle = 'rgba(20,40,90,0.28)';
  ctx.fillRect(TOWER.x0 + 7, TOWER.y0 + 7, TOWER_SIZE, TOWER_SIZE);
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

function makeDeathFx(p, dx, dy) {
  const ang = Math.hypot(dx, dy) > 0.1 ? Math.atan2(dy, dx) : -0.6;
  return {
    x: p.x, y: p.y, ang, i: p.i, t: 0,
    streaks: Array.from({ length: 22 }, (_, k) => ({
      off: rand(-16, 16), len: rand(50, 150), shift: rand(-20, 20), w: pick([1, 2, 2, 3, 4]), black: k % 3 !== 0,
    })),
  };
}

function drawDeathFx() {
  if (!deathFx) return;
  const f = deathFx, st = STYLE[f.i];
  const grow = 1 - (1 - clamp(f.t / 0.3, 0, 1)) ** 3;
  const c = Math.cos(f.ang), s = Math.sin(f.ang);
  ctx.globalAlpha = clamp((1.8 - f.t) / 0.5, 0, 1);
  for (const k of f.streaks) {
    const half = k.len * grow / 2;
    const cx = f.x + c * k.shift - s * k.off, cy = f.y + s * k.shift + c * k.off;
    const col = k.black ? '#0a0608' : k.w > 1 ? st.body : st.edge;
    for (let w = 0; w < k.w; w++) {
      pixelLine(cx - c * half - s * w, cy - s * half + c * w, cx + c * half - s * w, cy + s * half + c * w, col);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- Cutscene ----------

const CS_VINES = Array.from({ length: Math.floor((W - 68) / 16) }, (_, k) => ({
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
  drawBanner(W * 0.24, 0, 18, 46, STYLE[0].body);
  drawBanner(W * 0.76, 0, 18, 46, STYLE[1].body);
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
  drawTorch(38, 84, 1.4, 1);
  drawTorch(W - 38, 84, 1.4, 2);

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
    drawStaticGhost(cs.loser, 0, 0, lerp(Math.PI / 2, 0, k), true);
    ctx.restore();
  }

  if (t >= CS_WIN_START) {
    const st = STYLE[cs.winner];
    const land = FLOOR - 12;
    let bottom = land, sx = 1, sy = 1, ang = Math.PI / 2;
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
      ang = lerp(Math.PI / 2, -Math.PI / 2, clamp(k * 1.5, 0, 1));
    }
    drawGlow(cx, bottom - 8, st.body, 28, 0.55);
    ctx.save();
    ctx.translate(cx, Math.round(bottom));
    ctx.scale(sx, sy);
    drawStaticGhost(cs.winner, 0, -7, ang, false);
    ctx.restore();
    if (t >= CS_TEXT) drawGlow(cx, Math.round(bottom) - 7, st.edge, 18 + Math.sin(globalTime * 6) * 3, 0.5);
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
  ctx.fillStyle = 'rgba(26,16,48,0.55)';
  ctx.fillRect(W / 2 - 112, 102, 224, 66);
  drawText('ROT: WASD + LEERTASTE', W / 2, 107, 1, STYLE[0].text, 'center', '#1a1030');
  drawText('BLAU: PFEILTASTEN + ENTER', W / 2, 115, 1, STYLE[1].text, 'center', '#1a1030');
  drawText('WEICH DEN BLOECKEN AUS, WENN SIE AUFTAUCHEN.', W / 2, 127, 1, '#ffffff', 'center', '#1a1030');
  drawText('SCHLAG SIE AN - DIE SPLITTER TREFFEN DEN GEGNER.', W / 2, 135, 1, '#ffffff', 'center', '#1a1030');
  drawText('ANGRIFFE BLOCKEN ANGRIFFE UND SPLITTER.', W / 2, 143, 1, '#ffffff', 'center', '#1a1030');
  if (Math.floor(globalTime * 2.5) % 2 === 0) drawText('LEERTASTE ODER ENTER ZUM STARTEN', W / 2, 157, 1, '#fff27a', 'center', '#1a1030');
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
