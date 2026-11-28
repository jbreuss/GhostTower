'use strict';

// ---------- Computer opponent ----------

const AI_DODGE_LOOKAHEAD = 70, AI_DODGE_WIDTH = 12;

/** `notice`: chance to see a threat per decision; `aggro`: scales attack chances; `dangerAt`: approach progress at which falling blocks are avoided. */
const AI_LEVELS = [
  { name: 'LEICHT', think: [0.38, 0.55], notice: 0.3, aggro: 0.2, block: 0.08, shotTravel: 40, dangerAt: 0.7 },
  { name: 'MITTEL', think: [0.24, 0.38], notice: 0.5, aggro: 0.35, block: 0.18, shotTravel: 70, dangerAt: 0.55 },
  { name: 'SCHWER', think: [0.15, 0.24], notice: 0.75, aggro: 0.6, block: 0.35, shotTravel: 110, dangerAt: 0.45 },
];
let aiLevel = 1;

function makeAI() {
  return { input: { ix: 0, iy: 0, attack: false }, think: 0, side: Math.random() < 0.5 ? 1 : -1, level: AI_LEVELS[aiLevel] };
}

const AI_MELEE_RANGE = 45, AI_SHOT_MIN_TIME = 0.8;

/** Chooses an unused solid object and the spot behind it from which a swing sends its splinters at the foe. */
function pickSplinterShot(ai, p, foe) {
  let best = null, bestCost = ai.level.shotTravel;
  for (const o of objects) {
    if (o.phase !== 'solid' || o.splintered || o.special?.kind === 'pull') continue;
    if (o.approach + o.solidTime - o.t < AI_SHOT_MIN_TIME) continue;
    const fx = o.x - foe.x, fy = o.y - foe.y, fd = Math.hypot(fx, fy) || 1;
    if (fd < 35) continue;
    const [hx, hy] = objHalf(o), reach = Math.max(hx, hy) + 11;
    const x = o.x + fx / fd * reach, y = o.y + fy / fd * reach;
    if (!fitsArena(x, y, PLAYER_R, PLAYER_R)) continue;
    const cost = Math.hypot(x - p.x, y - p.y) - (o === ai.shotTarget ? 30 : 0);
    if (cost < bestCost) {
      bestCost = cost;
      best = { o, x, y };
    }
  }
  ai.shotTarget = best?.o ?? null;
  return best;
}

function aiAttack(ai, dx, dy) {
  const d = Math.hypot(dx, dy) || 1;
  ai.input.ix = dx / d;
  ai.input.iy = dy / d;
  ai.input.attack = true;
}

function updateAI(p, dt) {
  const ai = p.ai, L = ai.level, inp = ai.input, foe = players[1 - p.i];
  inp.attack = false;
  ai.think -= dt;
  if (ai.think > 0) return;
  ai.think = rand(...L.think);
  if (Math.random() < 0.05) ai.side *= -1;

  let mx = 0, my = 0;
  for (const o of objects) {
    const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1;
    if (o.special?.kind === 'pull' && o.phase === 'solid' && d < PULL_RADIUS) {
      mx += dx / d * 2;
      my += dy / d * 2;
      continue;
    }
    if (o.phase !== 'approach') continue;
    if (o.special?.kind === 'heal') {
      if (p.lives < MAX_LIVES) {
        mx -= dx / d * 4;
        my -= dy / d * 4;
      }
      continue;
    }
    if (o.t / o.approach < L.dangerAt || Math.random() > L.notice) continue;
    const [hx, hy] = objHalf(o), reach = Math.max(hx, hy) + PLAYER_R + 6;
    if (d < reach) {
      mx += dx / d * 3;
      my += dy / d * 3;
    }
  }

  for (const pr of projectiles) {
    if (pr.owner === p.i) continue;
    const sp = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / sp, uy = pr.vy / sp;
    const rx = p.x - pr.x, ry = p.y - pr.y, along = rx * ux + ry * uy, perp = -rx * uy + ry * ux;
    if (along < 0 || along > AI_DODGE_LOOKAHEAD || Math.abs(perp) > AI_DODGE_WIDTH || Math.random() > L.notice) continue;
    if (along < 22 && p.cooldown <= 0 && Math.random() < L.block) {
      aiAttack(ai, -ux, -uy);
      return;
    }
    const s = perp >= 0 ? 1 : -1;
    mx += -uy * s * 3;
    my += ux * s * 3;
  }

  if (!foe.dead) {
    const dx = foe.x - p.x, dy = foe.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (p.cooldown <= 0) {
      if (foe.swing && d < SWORD_R * 1.6 && Math.random() < 0.5 * L.aggro) return aiAttack(ai, dx, dy);
      if (d < SWORD_R + 3 && Math.random() < 0.7 * L.aggro) return aiAttack(ai, dx, dy);
    }
    const shot = d > AI_MELEE_RANGE ? pickSplinterShot(ai, p, foe) : null;
    if (shot) {
      const cp = closestPoint(shot.o, p.x, p.y), cx = cp.x - p.x, cy = cp.y - p.y;
      const aimed = angDiff(Math.atan2(cy, cx), Math.atan2(foe.y - cp.y, foe.x - cp.x)) < 1.2;
      if (p.cooldown <= 0 && Math.hypot(cx, cy) < SWORD_R - 4 && aimed && Math.random() < L.aggro) return aiAttack(ai, cx, cy);
      const tx = shot.x - p.x, ty = shot.y - p.y, td = Math.hypot(tx, ty) || 1;
      mx += tx / td * 1.5;
      my += ty / td * 1.5;
    } else if (d > 24) {
      mx += dx / d;
      my += dy / d;
    } else {
      mx += -dx / d * 0.5 - dy / d * 0.6 * ai.side;
      my += -dy / d * 0.5 + dx / d * 0.6 * ai.side;
    }
  }

  const len = Math.hypot(mx, my);
  inp.ix = len > 0.1 ? mx / len : 0;
  inp.iy = len > 0.1 ? my / len : 0;
}
