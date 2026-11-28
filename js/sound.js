'use strict';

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
  try { muted = localStorage.getItem('ghosttower-music-off') === '1'; } catch { }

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
    try { localStorage.setItem('ghosttower-music-off', muted ? '1' : '0'); } catch { }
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
    heal: t => {
      [784, 988, 1319].forEach((f, k) => tone('sine', f, t + k * 0.07, 0.35, 0.09, sfxBus));
      tone('triangle', 1568, t + 0.21, 0.5, 0.05, sfxBus);
    },
    fire: t => {
      noise(t, 2500, 0.2, 0.25, sfxBus, 'bandpass', 600);
      tone('square', 320, t, 0.15, 0.06, sfxBus, 140);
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
