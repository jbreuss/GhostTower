'use strict';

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
