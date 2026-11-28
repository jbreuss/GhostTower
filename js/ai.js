'use strict';

// ---------- Computer opponent ----------

const AI_THINK_MIN = 0.08, AI_THINK_MAX = 0.16;
const AI_DODGE_LOOKAHEAD = 70, AI_DODGE_WIDTH = 12;

function makeAI() {
  return { input: { ix: 0, iy: 0, attack: false }, think: 0, side: Math.random() < 0.5 ? 1 : -1 };
}

function aiAttack(ai, dx, dy) {
  const d = Math.hypot(dx, dy) || 1;
  ai.input.ix = dx / d;
  ai.input.iy = dy / d;
  ai.input.attack = true;
}

function updateAI(p, dt) {
  const ai = p.ai, inp = ai.input, foe = players[1 - p.i];
  inp.attack = false;
  ai.think -= dt;
  if (ai.think > 0) return;
  ai.think = rand(AI_THINK_MIN, AI_THINK_MAX);
  if (Math.random() < 0.05) ai.side *= -1;

  let mx = 0, my = 0;
  for (const o of objects) {
    if (o.phase !== 'approach' || o.t / o.approach < 0.35) continue;
    const [hx, hy] = objHalf(o), reach = Math.max(hx, hy) + PLAYER_R + 6;
    const dx = p.x - o.x, dy = p.y - o.y, d = Math.hypot(dx, dy) || 1;
    if (d < reach) {
      mx += dx / d * 3;
      my += dy / d * 3;
    }
  }

  for (const pr of projectiles) {
    if (pr.owner === p.i) continue;
    const sp = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / sp, uy = pr.vy / sp;
    const rx = p.x - pr.x, ry = p.y - pr.y, along = rx * ux + ry * uy, perp = -rx * uy + ry * ux;
    if (along < 0 || along > AI_DODGE_LOOKAHEAD || Math.abs(perp) > AI_DODGE_WIDTH) continue;
    if (along < 22 && p.cooldown <= 0 && Math.random() < 0.6) {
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
      if (foe.swing && d < SWORD_R * 1.6 && Math.random() < 0.5) return aiAttack(ai, dx, dy);
      if (d < SWORD_R + 3 && Math.random() < 0.7) return aiAttack(ai, dx, dy);
      if (d > 60) {
        for (const o of objects) {
          if (o.phase !== 'solid' || o.splintered) continue;
          const ox = o.x - p.x, oy = o.y - p.y;
          if (Math.hypot(ox, oy) < SWORD_R && angDiff(Math.atan2(oy, ox), Math.atan2(dy, dx)) < 0.7) return aiAttack(ai, ox, oy);
        }
      }
    }
    if (d > 24) {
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
