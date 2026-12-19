'use strict';
/* core.js — math helpers, input and synthesized sound for "לוקו" */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const dist2 = (ax, ay, bx, by) => (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
function angDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d < -Math.PI) d += TAU;
  return d;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const fmtMoney = n => '$' + Math.floor(n).toLocaleString('en-US');

/* ---------------- input ---------------- */
const Input = {
  keys: Object.create(null),
  pressed: Object.create(null),
  mx: 0, my: 0, mdown: false, wheel: 0,
  touch: false,
  L: { on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 },
  R: { on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0 },
  down(c) { return !!this.keys[c]; },
  hit(c) { return !!this.pressed[c]; },
  press(c) { this.keys[c] = true; this.pressed[c] = true; },
  release(c) { this.keys[c] = false; },
  end() { this.pressed = Object.create(null); this.wheel = 0; },
};
const BLOCK_KEYS = ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
addEventListener('keydown', e => {
  if (BLOCK_KEYS.includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  Input.press(e.code);
  Snd.init();
});
addEventListener('keyup', e => Input.release(e.code));
addEventListener('blur', () => { Input.keys = Object.create(null); Input.mdown = false; });

/* ---------------- sound (all synthesized with WebAudio) ---------------- */
const Snd = {
  ctx: null, musicOn: true, sfxOn: true, intensity: 0, radio: false,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try { this.ctx = new C(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.8; this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.gain.value = 0.75; this.sfx.connect(this.master);
    this.musBus = c.createGain(); this.musBus.gain.value = 0.2;
    this.musFilter = c.createBiquadFilter(); this.musFilter.type = 'lowpass'; this.musFilter.frequency.value = 2400;
    this.musBus.connect(this.musFilter); this.musFilter.connect(this.master);
    const len = c.sampleRate * 1.2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b;
    // engine hum
    this.eng = c.createOscillator(); this.eng.type = 'sawtooth'; this.eng.frequency.value = 40;
    this.engF = c.createBiquadFilter(); this.engF.type = 'lowpass'; this.engF.frequency.value = 300;
    this.engG = c.createGain(); this.engG.gain.value = 0;
    this.eng.connect(this.engF); this.engF.connect(this.engG); this.engG.connect(this.sfx); this.eng.start();
    // siren
    this.sir = c.createOscillator(); this.sir.type = 'square'; this.sir.frequency.value = 700;
    this.sirF = c.createBiquadFilter(); this.sirF.type = 'lowpass'; this.sirF.frequency.value = 1600;
    this.sirG = c.createGain(); this.sirG.gain.value = 0;
    this.sir.connect(this.sirF); this.sirF.connect(this.sirG); this.sirG.connect(this.sfx); this.sir.start();
    this.mstep = 0; this.mnext = c.currentTime + 0.15;
    this.mtimer = setInterval(() => this.schedule(), 30);
  },
  vol(x, y) {
    if (x === undefined || !window.G || !G.cam) return 1;
    return clamp(1 - dist(x, y, G.cam.x, G.cam.y) / 1100, 0, 1);
  },
  burst(dur, freq, q, v, type = 'bandpass', t0, slide) {
    const c = this.ctx, t = t0 ?? c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  },
  tone(freq, dur, type, v, slide, dest, t0) {
    const c = this.ctx, t = t0 ?? c.currentTime;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest || this.sfx); o.start(t); o.stop(t + dur + 0.02);
  },
  ok() { return this.ctx && this.sfxOn && this.ctx.state === 'running'; },
  shot(kind, x, y) {
    if (!this.ok()) return;
    const v = this.vol(x, y); if (v < 0.03) return;
    if (kind === 'shotgun') { this.burst(0.35, 900, 0.7, 0.9 * v, 'lowpass', null, 120); this.tone(90, 0.2, 'sine', 0.7 * v, 40); }
    else if (kind === 'rifle') { this.burst(0.18, 1600, 0.8, 0.7 * v, 'bandpass', null, 400); this.tone(120, 0.12, 'sine', 0.5 * v, 50); }
    else if (kind === 'sniper') { this.burst(0.5, 1200, 0.6, 1.0 * v, 'lowpass', null, 150); this.tone(80, 0.35, 'sine', 0.8 * v, 30); }
    else if (kind === 'magnum') { this.burst(0.24, 1100, 0.8, 0.85 * v, 'lowpass', null, 200); this.tone(100, 0.16, 'sine', 0.6 * v, 40); }
    else if (kind === 'rocket') { this.burst(0.6, 700, 0.6, 0.7 * v, 'bandpass', null, 2400); this.tone(220, 0.4, 'sawtooth', 0.12 * v, 90); }
    else if (kind === 'uzi') { this.burst(0.09, 2200, 1, 0.45 * v, 'bandpass'); this.tone(160, 0.06, 'square', 0.15 * v, 60); }
    else { this.burst(0.14, 1800, 0.9, 0.6 * v, 'bandpass', null, 500); this.tone(140, 0.1, 'sine', 0.45 * v, 60); }
  },
  boom(x, y, big = 1) {
    if (!this.ok()) return;
    const v = this.vol(x, y) * big; if (v < 0.03) return;
    this.burst(1.2, 600, 0.5, 1.0 * v, 'lowpass', null, 60);
    this.tone(70, 0.8, 'sine', 0.9 * v, 25);
  },
  hit(x, y) { if (this.ok()) this.burst(0.06, 500, 2, 0.35 * this.vol(x, y), 'bandpass'); },
  ping(x, y) { if (this.ok()) this.tone(2400, 0.08, 'triangle', 0.12 * this.vol(x, y), 1800); },
  glass() { if (!this.ok()) return; for (let i = 0; i < 4; i++) this.tone(rand(2500, 5000), rand(0.1, 0.3), 'triangle', 0.08, rand(1500, 3000), null, this.ctx.currentTime + i * 0.03); this.burst(0.3, 5000, 1, 0.3, 'highpass'); },
  cash() { if (!this.ok()) return; const t = this.ctx.currentTime; this.tone(1320, 0.12, 'square', 0.08, null, null, t); this.tone(1760, 0.2, 'square', 0.08, null, null, t + 0.08); },
  horn() { if (!this.ok()) return; const t = this.ctx.currentTime; this.tone(415, 0.32, 'square', 0.07, null, null, t); this.tone(523, 0.32, 'square', 0.06, null, null, t); },
  nitro() { if (this.ok()) this.burst(0.5, 300, 0.7, 0.4, 'lowpass', null, 1400); },
  beep() { if (this.ok()) this.tone(1600, 0.06, 'square', 0.06); },
  pick() { if (this.ok()) this.tone(660, 0.15, 'triangle', 0.15, 990); },
  ui() { if (this.ok()) this.tone(520, 0.07, 'triangle', 0.12, 700); },
  click() { if (this.ok()) this.tone(300, 0.04, 'square', 0.08, 200); },
  crash(x, y, v = 1) { if (this.ok()) this.burst(0.25, 400, 0.8, 0.6 * v * this.vol(x, y), 'lowpass', null, 100); },
  screech(x, y) { if (this.ok()) this.tone(rand(900, 1200), 0.18, 'sawtooth', 0.025 * this.vol(x, y), 700); },
  punch() { if (this.ok()) this.burst(0.1, 300, 1, 0.5, 'lowpass'); },
  alarm() { if (!this.ok()) return; const t = this.ctx.currentTime; for (let i = 0; i < 6; i++) this.tone(i % 2 ? 880 : 1175, 0.25, 'square', 0.06, null, null, t + i * 0.26); },
  laugh() { if (!this.ok()) return; const t = this.ctx.currentTime; for (let i = 0; i < 5; i++) this.tone(300 - i * 20, 0.12, 'sawtooth', 0.07, 200 - i * 15, null, t + i * 0.14); },
  setEngine(on, sp) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engG.gain.setTargetAtTime(on && this.sfxOn ? 0.05 + sp * 0.05 : 0, t, 0.1);
    this.eng.frequency.setTargetAtTime(38 + sp * 90, t, 0.1);
    this.engF.frequency.setTargetAtTime(250 + sp * 700, t, 0.1);
  },
  setSiren(level) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sirG.gain.setTargetAtTime(this.sfxOn ? level * 0.04 : 0, t, 0.2);
    this.sir.frequency.setTargetAtTime(700 + Math.sin(t * 5) * 260, t, 0.05);
  },
  /* ---- music: a small step sequencer in A minor ---- */
  schedule() {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const spb = 60 / 94 / 4;
    if (this.mnext < c.currentTime) this.mnext = c.currentTime + 0.05;
    while (this.mnext < c.currentTime + 0.16) { this.step(this.mstep, this.mnext); this.mnext += spb; this.mstep = (this.mstep + 1) % 64; }
  },
  step(s, t) {
    if (!this.musicOn) return;
    const I = this.intensity, st = s % 16, bar = s >> 4;
    const roots = [55, 43.65, 65.41, 49];
    const root = roots[bar];
    const c = this.ctx, out = this.musBus;
    if (st === 0 || st === 7 || st === 10 || (I > 0.5 && st === 13)) { // kick
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.18);
      g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.32);
    }
    if (st % 2 === 0 || (I > 0.4 && Math.random() < 0.35)) { // hat
      const sN = c.createBufferSource(); sN.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
      const g = c.createGain(); const v = st % 4 === 2 ? 0.22 : 0.12;
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      sN.connect(f); f.connect(g); g.connect(out); sN.start(t, Math.random()); sN.stop(t + 0.06);
    }
    if (I > 0.25 && (st === 4 || st === 12)) { // clap
      const sN = c.createBufferSource(); sN.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.8;
      const g = c.createGain(); g.gain.setValueAtTime(0.45, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      sN.connect(f); f.connect(g); g.connect(out); sN.start(t, Math.random()); sN.stop(t + 0.18);
    }
    if ([0, 3, 6, 8, 11, 14].includes(st)) { // bass
      const n = st === 11 ? root * 1.5 : st === 14 ? root * 2 : root;
      const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = n;
      f.type = 'lowpass'; f.frequency.setValueAtTime(300 + I * 700, t); f.frequency.exponentialRampToValueAtTime(120, t + 0.2);
      g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + 0.26);
    }
    if (I > 0.55 && st % 2 === 0 && Math.random() < 0.55) { // lead arp, minor pentatonic
      const pent = [1, 1.189, 1.335, 1.498, 1.782, 2];
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'square'; o.frequency.value = 220 * pick(pent) * (Math.random() < 0.3 ? 2 : 1);
      g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.15);
    }
    if (st === 0 && I < 0.6) { // soft pad chord
      [1, 1.189, 1.498].forEach(m => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle'; o.frequency.value = root * 4 * m;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035, t + 0.4); g.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + 2.5);
      });
    }
  },
  setMusicMix(inCar) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musBus.gain.setTargetAtTime(this.musicOn ? (inCar ? 0.32 : 0.17) : 0, t, 0.3);
    this.musFilter.frequency.setTargetAtTime(inCar ? 9000 : 1800, t, 0.3);
  },
};
