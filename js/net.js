'use strict';

// ---------- Online multiplayer ----------

const NET_PREFIX = 'ghosttower-', NET_SEND_INTERVAL = 1 / 30, NET_SNAP_DISTANCE = 40, NET_MAX_BUFFERED = 64 * 1024, NET_TIMEOUT_MS = 6000;
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const net = {
  role: null, peer: null, conn: null, lobby: null,
  events: [], sendTimer: 0, lastRecv: 0, cracksSent: false, relayInstalled: false,
  remote: { ix: 0, iy: 0, attack: false },
  remoteObjects: new Map(),
};

function netQueue(tag, args) {
  net.events.push({ f: tag, a: args });
}

function netSend(msg) {
  if (net.conn?.open) net.conn.send(msg);
}

/** Mirrors every visual side effect of the host simulation into the event stream for the guest. */
function installRelay() {
  if (net.relayInstalled) return;
  net.relayInstalled = true;
  for (const [name, tag] of [['addParticle', 'p'], ['addWave', 'w'], ['addShake', 'k']]) {
    const orig = window[name];
    window[name] = (...args) => {
      if (net.role === 'host') netQueue(tag, args);
      return orig(...args);
    };
  }
  const sfx = Sound.sfx, fanfare = Sound.fanfare;
  Sound.sfx = name => {
    if (net.role === 'host') netQueue('s', [name]);
    sfx(name);
  };
  Sound.fanfare = () => {
    if (net.role === 'host') netQueue('F', []);
    fanfare();
  };
}

function serializeObject(o) {
  return {
    id: o.id, shape: o.shape, r: o.r, w: o.w, h: o.h, parts: o.parts, glow: o.glow, special: o.special, chip: o.chip,
    approach: o.approach, solidTime: o.solidTime, x: o.x, y: o.y, sprite: o.sprite.toDataURL(), sw: o.sprite.width, sh: o.sprite.height,
  };
}

function spawnRemoteObject(d) {
  const sprite = createCanvas(d.sw, d.sh), blank = createCanvas(d.sw, d.sh);
  const o = { ...d, sprite, white: blank, shadow: blank, fogTint: blank, t: 0, phase: 'approach', landFlash: 0, hitFlash: 0, vx: 0, vy: 0 };
  const img = new Image();
  img.onload = () => {
    sprite.getContext('2d').drawImage(img, 0, 0);
    o.white = silhouette(sprite, '#ffffff');
    o.shadow = silhouette(sprite, '#000000');
    o.fogTint = silhouette(sprite, FOG);
  };
  img.src = d.sprite;
  net.remoteObjects.set(d.id, o);
}

function errorText(e) {
  if (e.type === 'peer-unavailable') return 'RAUM NICHT GEFUNDEN';
  if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) return 'KEINE VERBINDUNG ZUM SERVER';
  return 'VERBINDUNGSFEHLER';
}

function attachConnection(conn, role) {
  net.conn = conn;
  conn.on('open', () => {
    net.role = role;
    net.lastRecv = performance.now();
    if (role === 'host') {
      installRelay();
      soloMode = false;
      startRound();
    } else {
      net.lobby.status = 'VERBUNDEN - WARTE AUF HOST';
    }
  });
  conn.on('data', handleNetMessage);
  conn.on('close', netDisconnected);
  conn.on('error', netDisconnected);
}

function netHost() {
  if (typeof Peer === 'undefined') {
    net.lobby = { mode: 'info', status: 'ONLINE NICHT VERFUEGBAR' };
    setState('lobby');
    return;
  }
  const code = Array.from({ length: 4 }, () => pick([...CODE_LETTERS])).join('');
  net.lobby = { mode: 'host', code, status: 'VERBINDE MIT SERVER...' };
  setState('lobby');
  const peer = new Peer(NET_PREFIX + code.toLowerCase(), { debug: 0 });
  net.peer = peer;
  peer.on('open', () => { net.lobby.status = 'WARTE AUF MITSPIELER...'; });
  peer.on('connection', conn => {
    if (net.conn) conn.close();
    else attachConnection(conn, 'host');
  });
  peer.on('error', e => {
    if (e.type === 'unavailable-id') {
      peer.destroy();
      netHost();
    } else if (net.lobby) {
      net.lobby.status = errorText(e);
    }
  });
}

function netJoinStart() {
  net.lobby = { mode: 'join', code: '', status: 'RAUMCODE EINGEBEN' };
  setState('lobby');
}

function netConnect(code) {
  if (typeof Peer === 'undefined') {
    net.lobby.status = 'ONLINE NICHT VERFUEGBAR';
    return;
  }
  net.lobby.status = 'VERBINDE...';
  const peer = new Peer({ debug: 0 });
  net.peer = peer;
  peer.on('open', () => attachConnection(peer.connect(NET_PREFIX + code.toLowerCase(), { reliable: true, serialization: 'binary' }), 'guest'));
  peer.on('error', e => {
    net.lobby.status = errorText(e);
    peer.destroy();
    net.peer = null;
    net.conn = null;
  });
}

function netClose() {
  const conn = net.conn, peer = net.peer;
  Object.assign(net, { role: null, conn: null, peer: null, events: [], cracksSent: false });
  net.remoteObjects.clear();
  conn?.close();
  peer?.destroy();
}

function netDisconnected() {
  if (!net.role) return;
  netClose();
  net.lobby = { mode: 'info', status: 'VERBINDUNG GETRENNT' };
  setState('lobby');
}

function updateLobby() {
  if (anyPressed(['Escape'])) {
    netClose();
    net.lobby = null;
    setState('title');
    return;
  }
  const L = net.lobby;
  if (L?.mode !== 'join' || net.peer) return;
  for (const code of pressed) if (/^Key[A-Z]$/.test(code) && L.code.length < 4) L.code += code[3];
  if (pressed.has('Backspace')) L.code = L.code.slice(0, -1);
  if (L.code.length === 4 && anyPressed(START_KEYS)) netConnect(L.code);
}

function makeSnapshot() {
  if (!cs) net.cracksSent = false;
  const snap = {
    t: 's', ev: net.events.splice(0), st: state, stt: stateTime,
    pl: players.map(p => ({
      x: p.x, y: p.y, fx: p.fx, fy: p.fy, l: p.lives, inv: p.invuln, fl: p.flash, d: p.dead,
      sw: p.swing && { t: p.swing.t, angle: p.swing.angle, clashed: p.swing.clashed },
    })),
    ob: objects.map(o => ({ id: o.id, x: o.x, y: o.y, t: o.t, ph: o.phase, lf: o.landFlash, hf: o.hitFlash, sp: !!o.splintered })),
    pr: projectiles.map(pr => ({ x: pr.x, y: pr.y, vx: pr.vx, vy: pr.vy, o: pr.owner, c: pr.color })),
    df: deathFx,
    cs: cs && { ...cs, cracks: undefined },
  };
  if (cs?.boom && !net.cracksSent) {
    snap.cs.cracks = cs.cracks;
    net.cracksSent = true;
  }
  return snap;
}

function applyRemoteState(st) {
  if (st === state) return;
  state = st;
  Sound.play(st === 'cutscene' ? 'off' : 'loop');
  if (st === 'countdown') {
    particles = [];
    waves = [];
    players = [makePlayer(0), makePlayer(1)];
  }
}

function applySnapshot(s) {
  for (const e of s.ev) {
    if (e.f === 'p') addParticle(...e.a);
    else if (e.f === 'w') addWave(...e.a);
    else if (e.f === 'k') addShake(...e.a);
    else if (e.f === 's') Sound.sfx(...e.a);
    else if (e.f === 'F') Sound.fanfare();
    else if (e.f === 'o') spawnRemoteObject(e.a);
  }
  applyRemoteState(s.st);
  stateTime = s.stt;
  if (players.length !== 2) players = [makePlayer(0), makePlayer(1)];
  s.pl.forEach((d, i) => {
    const p = players[i];
    if (p.tx === undefined || Math.hypot(d.x - p.x, d.y - p.y) > NET_SNAP_DISTANCE) {
      p.x = d.x;
      p.y = d.y;
    }
    Object.assign(p, { tx: d.x, ty: d.y, fx: d.fx, fy: d.fy, lives: d.l, invuln: d.inv, flash: d.fl, dead: d.d });
    p.swing = d.sw && { ...d.sw, hitPlayer: true };
  });
  const alive = new Set();
  objects = s.ob.flatMap(d => {
    const o = net.remoteObjects.get(d.id);
    if (!o) return [];
    alive.add(d.id);
    return [Object.assign(o, { x: d.x, y: d.y, t: d.t, phase: d.ph, landFlash: d.lf, hitFlash: d.hf, splintered: d.sp })];
  });
  for (const id of net.remoteObjects.keys()) if (!alive.has(id)) net.remoteObjects.delete(id);
  projectiles = s.pr.map(d => ({ x: d.x, y: d.y, vx: d.vx, vy: d.vy, owner: d.o, color: d.c, life: 1 }));
  deathFx = s.df;
  if (!s.cs) {
    cs = null;
  } else {
    const { cracks, ...rest } = s.cs;
    cs = Object.assign(cs ?? { cracks: [] }, rest);
    if (cracks) cs.cracks = cracks;
  }
}

function handleNetMessage(m) {
  net.lastRecv = performance.now();
  if (net.role === 'guest' && m.t === 's') applySnapshot(m);
  else if (net.role === 'host' && m.t === 'i') {
    net.remote.ix = m.ix;
    net.remote.iy = m.iy;
    if (m.a) net.remote.attack = true;
  } else if (net.role === 'host' && m.t === 'r' && state === 'cutscene' && cs?.t >= CS_TEXT) {
    startRound();
  }
}

function takeRemoteInput() {
  const r = { ...net.remote };
  net.remote.attack = false;
  return r;
}

function guestUpdate(dt) {
  const k = Math.min(1, dt * 18);
  for (const p of players) {
    if (p.tx !== undefined) {
      p.x += (p.tx - p.x) * k;
      p.y += (p.ty - p.y) * k;
    }
    if (p.swing) p.swing.t += dt;
    animateGhost(p, dt);
  }
  for (const pr of projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
  }
  for (const o of objects) o.t += dt;
  if (deathFx) deathFx.t += dt;
  if (cs) {
    cs.t += dt;
    updateCutsceneClouds(dt);
  }
  updateParticles(dt);
  const inp = readInput({ i: 1 });
  netSend({ t: 'i', ix: inp.ix, iy: inp.iy, a: inp.attack });
  if (state === 'cutscene' && cs?.t >= CS_TEXT && anyPressed(START_KEYS)) netSend({ t: 'r' });
}

/** WebRTC often never reports an abruptly closed peer, so silence is treated as a disconnect. */
function netUpdate(dt) {
  if (net.role && performance.now() - net.lastRecv > NET_TIMEOUT_MS) netDisconnected();
  if (net.role !== 'host' || !net.conn?.open) return;
  net.sendTimer += dt;
  if (net.sendTimer < NET_SEND_INTERVAL || net.conn.dataChannel?.bufferedAmount > NET_MAX_BUFFERED) return;
  net.sendTimer = 0;
  netSend(makeSnapshot());
}

function renderLobbyOverlay() {
  const L = net.lobby ?? {}, py = ACY - 34;
  ctx.fillStyle = 'rgba(26,16,48,0.7)';
  ctx.fillRect(W / 2 - 120, py, 240, 72);
  if (L.mode === 'host') {
    drawText('ONLINE-SPIEL ERSTELLT', W / 2, py + 6, 1, '#ffffff', 'center', '#1a1030');
    drawText(`RAUMCODE: ${L.code}`, W / 2, py + 18, 2, '#fff27a', 'center', '#1a1030');
  } else if (L.mode === 'join') {
    drawText('RAUMCODE EINGEBEN', W / 2, py + 6, 1, '#ffffff', 'center', '#1a1030');
    drawText((L.code + '----').slice(0, 4).split('').join(' '), W / 2, py + 18, 2, '#fff27a', 'center', '#1a1030');
  }
  drawText(L.status ?? '', W / 2, py + 40, 1, '#c8e8ff', 'center', '#1a1030');
  drawText(L.mode === 'join' && !net.peer ? 'ENTER: VERBINDEN   ESC: ZURUECK' : 'ESC: ZURUECK', W / 2, py + 58, 1, '#c8b8a0', 'center', '#1a1030');
}
