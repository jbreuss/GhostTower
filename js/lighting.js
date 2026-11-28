'use strict';

// ---------- Lighting ----------

const LIGHT_RES = 0.5;
const AMBIENT_SKY = '#d8dcf4', AMBIENT_WALL = '#8a80b8', AMBIENT_DEEP = '#6a5ca0';
const lightCanvas = createCanvas(Math.round(W * LIGHT_RES), Math.round(H * LIGHT_RES));
const lightCtx = lightCanvas.getContext('2d');
let frameLights = [];

function addLight(x, y, r, color, intensity = 1) {
  frameLights.push({ x, y, r, color, intensity });
}

function paintTowerAmbient(g, s) {
  g.fillStyle = AMBIENT_SKY;
  g.fillRect(0, 0, lightCanvas.width, lightCanvas.height);
  const shaft = g.createRadialGradient(ACX * s, ACY * s, R_ARENA * 0.4 * s, ACX * s, ACY * s, R_OUT * 1.05 * s);
  shaft.addColorStop(0, AMBIENT_DEEP);
  shaft.addColorStop(0.7, AMBIENT_WALL);
  shaft.addColorStop(1, AMBIENT_SKY);
  g.fillStyle = shaft;
  g.fillRect(0, 0, lightCanvas.width, lightCanvas.height);
  addLight(ACX, ACY, R_ARENA * 1.1, '#b070e0', 0.45 + Math.sin(globalTime * 1.5) * 0.08);
}

function paintCutsceneAmbient(g, s) {
  g.fillStyle = '#5e5280';
  g.fillRect(0, 0, lightCanvas.width, lightCanvas.height);
  g.fillStyle = '#c8bca8';
  for (const cx of CS_WINDOWS) {
    g.beginPath();
    g.moveTo((cx - WIN_HALF) * s, WIN_ARCH * s);
    g.lineTo((cx + WIN_HALF) * s, WIN_ARCH * s);
    g.lineTo((cx + WIN_HALF + 46) * s, FLOOR * s);
    g.lineTo((cx - WIN_HALF + 46) * s, FLOOR * s);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#ffffff';
  for (const cx of CS_WINDOWS) {
    g.beginPath();
    g.arc(cx * s, WIN_ARCH * s, WIN_HALF * s, Math.PI, 0);
    g.rect((cx - WIN_HALF) * s, WIN_ARCH * s, WIN_HALF * 2 * s, (WIN_Y1 - WIN_ARCH) * s);
    g.fill();
  }
}

function applyLighting(paintAmbient = paintTowerAmbient) {
  const g = lightCtx, s = LIGHT_RES;
  g.globalCompositeOperation = 'source-over';
  paintAmbient(g, s);
  g.globalCompositeOperation = 'lighter';
  for (const l of frameLights) {
    const grd = g.createRadialGradient(l.x * s, l.y * s, 0, l.x * s, l.y * s, l.r * s);
    grd.addColorStop(0, hexA(l.color, clamp(l.intensity, 0, 1)));
    grd.addColorStop(0.5, hexA(l.color, clamp(l.intensity * 0.35, 0, 1)));
    grd.addColorStop(1, hexA(l.color, 0));
    g.fillStyle = grd;
    g.fillRect((l.x - l.r) * s, (l.y - l.r) * s, l.r * 2 * s, l.r * 2 * s);
  }

  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(lightCanvas, 0, 0, W, H);
  ctx.restore();
  for (const l of frameLights) drawGlow(l.x, l.y, l.color, l.r * 0.45, 0.22 * l.intensity);
  frameLights = [];
}

function drawGodRays() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 6; k++) {
    const x0 = k * 110 - 80 + Math.sin(globalTime * 0.25 + k * 1.3) * 24, w = 22 + (k % 3) * 16;
    const a = 0.05 + 0.03 * Math.sin(globalTime * 0.6 + k * 1.7);
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, `rgba(255,240,210,${a})`);
    grd.addColorStop(1, 'rgba(255,240,210,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + w, 0);
    ctx.lineTo(x0 + w + H * 0.55, H);
    ctx.lineTo(x0 + H * 0.55, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
