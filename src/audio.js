// All sound is synthesised with WebAudio: no audio files, nothing to download.
// Music lives in music.js (one piece per map, built up by the climb); here are the effects, the wind
// that grows with falling speed and a quiet ambience.
import { Music } from './music.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class Sound {
  constructor() {
    this.ctx = null;
    this.sfxOn = true;
    this.musicOn = true;
    this.ambOn = true;
    this.piece = 'menu';
    this.nextPiece = null;   // the piece likely to be wanted next: its instruments are made ready in the menu
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // a somewhat larger output buffer than the default lowest-latency one: on
    // a busy phone the smallest buffer runs dry now and then, and that is heard
    // as the music cutting out; 'balanced' adds only a few milliseconds
    let ctx;
    try { ctx = new AC({ latencyHint: 'balanced' }); } catch (e) { ctx = new AC(); }
    this.ctx = ctx;
    // the system can suspend the audio on its own (another app takes the
    // sound, a call, a notification): take it back as soon as the page may
    ctx.onstatechange = () => { if (ctx.state !== 'running') this.retry(); };
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.gain.value = this.sfxOn ? 0.8 : 0; this.sfx.connect(this.master);
    this.music = ctx.createGain(); this.music.gain.value = this.musicOn ? 0.8 : 0; this.music.connect(this.master);

    // noise buffer
    const len = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // wind loop
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 500; this.windFilter.Q.value = 0.7;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    src.connect(this.windFilter).connect(this.windGain).connect(this.sfx);
    src.start();
  }

  resume() {
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    this.wanted = true;
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    if (this.musicOn) this.startMusic();
  }
  // the audio was suspended without us asking: try again shortly (and again on
  // the next touch, through resume())
  retry() {
    if (!this.wanted || this.retryT || document.hidden) return;
    this.retryT = setTimeout(() => {
      this.retryT = 0;
      if (this.wanted && !document.hidden && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    }, 400);
  }

  suspend() {
    this.wanted = false;
    this.stopMusic();
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  // move a level smoothly, but only when it really changes: these are called
  // every frame and every call adds an event to the audio thread's timeline
  glide(param, v, tau) {
    if (param._v === v || (param._v !== undefined && v !== 0 && Math.abs(param._v - v) < 0.002 + v * 0.02)) return;
    param._v = v;
    param.setTargetAtTime(v, this.ctx.currentTime, tau);
  }

  setSfx(on) { this.sfxOn = on; if (this.sfx) this.sfx.gain.value = on ? 0.8 : 0; }
  setMusic(on) {
    this.musicOn = on;
    if (this.music) this.music.gain.value = on ? 0.8 : 0;
    if (on) this.startMusic(); else this.stopMusic();
  }

  setWind(amount) {
    if (!this.ctx) return;
    this.glide(this.windGain.gain, amount * 0.5, 0.08);
    this.glide(this.windFilter.frequency, 400 + amount * 900, 0.1);
  }

  tone(type, f0, f1, dur, vol, when = 0, dest = this.sfx) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }

  noiseHit(freq, q, dur, vol, when = 0) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime + when;
    const s = ctx.createBufferSource(); s.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfx);
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  jump() { this.tone('triangle', 330, 660, 0.13, 0.14); this.noiseHit(1400, 0.8, 0.12, 0.06); }
  doubleJump() { this.tone('triangle', 520, 1040, 0.16, 0.14); this.tone('sine', 1040, 1560, 0.14, 0.06, 0.03); this.noiseHit(2400, 0.7, 0.18, 0.06); }
  land(strength) {
    const s = Math.min(1, strength);
    this.noiseHit(180 + s * 200, 1.2, 0.08 + s * 0.12, 0.25 + s * 0.5);
    this.tone('sine', 120, 50, 0.1 + s * 0.1, 0.2 + s * 0.3);
  }
  bounce() { this.tone('sine', 180, 900, 0.32, 0.35); this.tone('square', 360, 1400, 0.2, 0.06); }
  // the city: a booster's whoosh and the hum of a grav beam
  boost() { this.tone('sawtooth', 140, 1100, 0.45, 0.07); this.tone('sine', 220, 1500, 0.4, 0.2); this.noiseHit(2600, 0.6, 0.5, 0.12, 0.03); }
  lift() { this.tone('sine', 160, 640, 0.9, 0.16); this.tone('triangle', 320, 1280, 0.8, 0.04, 0.1); }
  crumble() { this.noiseHit(900, 3, 0.35, 0.25); this.noiseHit(400, 2, 0.5, 0.2, 0.1); }
  // a note of a jingle, written in C: moved into the key the music is in just now
  k(n) { return NOTE(n + (this.mus && this.musicOn ? this.mus.key : 0)); }
  checkpoint() { [72, 76, 79, 84].forEach((n, i) => { this.tone('sine', this.k(n), this.k(n), 0.7, 0.13, i * 0.08); this.tone('sine', this.k(n + 12), this.k(n + 12), 0.4, 0.03, i * 0.08); }); }
  fall() { this.tone('triangle', 420, 90, 0.7, 0.12); }
  powerUp() { [76, 79, 83, 88].forEach((n, i) => { this.tone('triangle', this.k(n), this.k(n + 12), 0.18, 0.09, i * 0.05); this.tone('sine', this.k(n + 24), this.k(n + 24), 0.25, 0.03, i * 0.05 + 0.02); }); this.noiseHit(5200, 1.5, 0.3, 0.05, 0.05); }
  powerEnd() { this.tone('sine', 880, 330, 0.3, 0.08); this.tone('sine', 660, 250, 0.3, 0.05, 0.08); }
  grab() { this.noiseHit(700, 1.4, 0.07, 0.3); this.tone('triangle', 200, 150, 0.08, 0.1); }
  climb() { this.noiseHit(900, 1.1, 0.12, 0.18); this.tone('triangle', 260, 420, 0.16, 0.08, 0.05); }
  bubble() { this.tone('sine', 300, 900, 0.35, 0.12); this.tone('sine', 600, 1400, 0.3, 0.05, 0.06); }
  /** the parachute opens: a rustle, the clap of the cloth, the pull */
  chuteOpen() { this.noiseHit(2600, 0.6, 0.28, 0.16); this.noiseHit(420, 0.9, 0.42, 0.5, 0.16); this.noiseHit(1200, 0.7, 0.5, 0.14, 0.2); this.tone('sine', 150, 62, 0.4, 0.3, 0.16); }
  pop() { this.noiseHit(3200, 2, 0.08, 0.25); this.tone('sine', 1200, 500, 0.1, 0.08); }
  click() { this.tone('sine', 1200, 900, 0.05, 0.07); }
  // points: the series' multiplier up, the series over, a comeback, a new level
  // (a clean landing has no sound: it comes on nearly every step)
  tier(k) { const b = 70 + k * 2; [0, 4, 7, 12].forEach((d, i) => { this.tone('triangle', this.k(b + d), this.k(b + d), 0.22, 0.07, i * 0.055); this.tone('sine', this.k(b + d + 12), this.k(b + d + 12), 0.2, 0.02, i * 0.055); }); }
  seriesEnd() { this.tone('sine', this.k(76), this.k(69), 0.32, 0.045); this.tone('sine', this.k(72), this.k(64), 0.36, 0.03, 0.08); }
  trick(n) { [74, 79, 83, 86].slice(0, 2 + Math.min(2, n)).forEach((m, i) => this.tone('triangle', this.k(m), this.k(m + 2), 0.18, 0.06, i * 0.05)); }
  comeback() { [67, 71, 74, 79, 83].forEach((n, i) => this.tone('triangle', this.k(n), this.k(n), 0.3, 0.07, i * 0.06)); this.tone('sine', this.k(91), this.k(91), 0.5, 0.03, 0.3); }
  levelUp() {
    [72, 76, 79, 84, 88, 91].forEach((n, i) => { this.tone('triangle', this.k(n), this.k(n), 0.32, 0.09, i * 0.075); this.tone('sine', this.k(n + 12), this.k(n + 12), 0.3, 0.03, i * 0.075); });
    [84, 88, 91, 96].forEach((n) => this.tone('sine', this.k(n), this.k(n), 1.1, 0.05, 0.5));
    this.noiseHit(6000, 1.5, 0.5, 0.04, 0.48);
  }
  zone() { if (this.mus) this.mus.zoneUp(); [67, 72, 76, 79].forEach((n, i) => this.tone('sine', this.k(n), this.k(n), 0.9, 0.08, i * 0.09)); }
  // fireworks: the whoosh of a rocket, the thump of a burst and its crackle
  fwLaunch() {
    this.noiseHit(1500, 0.7, 0.7, 0.035);
    this.tone('sine', 500, 1700, 0.65, 0.018);
  }
  fwBoom(big) {
    const v = big ? 0.42 : 0.28;
    this.noiseHit(140, 0.8, big ? 1.1 : 0.75, v);
    this.tone('sine', 85, 38, 0.45, v * 0.7);
    const n = big ? 16 : 8;
    for (let i = 0; i < n; i++) this.noiseHit(2800 + Math.random() * 3500, 4, 0.05, 0.03 + Math.random() * 0.05, 0.3 + Math.random() * 0.9);
  }

  win() {
    const seq = [72, 76, 79, 84, 79, 84, 88, 91];
    seq.forEach((n, i) => this.tone('triangle', this.k(n), this.k(n), 0.3, 0.13, i * 0.12));
    this.tone('triangle', this.k(60), this.k(60), 1.6, 0.2, 0.96);
  }

  // --- music -------------------------------------------------------------
  setPiece(id) { this.piece = id; if (this.mus) this.mus.setPiece(id); }
  /** how far up the climb the hero is (0..1): the music builds with it */
  setLevel(x) { this.level = x; if (this.mus) this.mus.setLevel(x); }
  // Keep the music on the beat of the city's tiles: T is the clock of the
  // moving platforms (null: let the music run free). The time the platforms'
  // beat 0 was heard is smoothed, so frame jitter does not nudge the music.
  beatLock(T) {
    const m = this.mus, ctx = this.ctx;
    if (!m || !ctx) return;
    if (T == null) { m.lockT0 = null; return; }
    const lat = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    const t0 = ctx.currentTime - T - lat;
    if (m.lockT0 == null || Math.abs(t0 - m.lockT0) > 0.12) m.lockT0 = t0;
    else m.lockT0 += (t0 - m.lockT0) * 0.05;
  }
  startMusic() {
    if (!this.ctx || !this.musicOn) return;
    if (!this.mus) { this.mus = new Music(this.ctx, this.music); this.mus.setLevel(this.level || 0); this.mus.setPiece(this.piece || 'menu'); if (this.nextPiece) this.mus.need(this.nextPiece); }
    this.mus.start();
  }
  stopMusic() { if (this.mus) this.mus.stop(); }

  // the river: a murmur near calm water and a rushing roar by the rapids and the falls
  setWater(calm, rush) {
    if (!this.ctx) return;
    if (!this.waterGain) { if (calm + rush < 0.01) return; this.initWater(); }
    this.glide(this.waterGain.gain, this.ambOn ? calm * 0.11 : 0, 0.6);
    this.glide(this.rushGain.gain, this.ambOn ? rush * 0.16 : 0, 0.6);
  }
  splash() {
    this.noiseHit(700, 0.7, 0.55, 0.42); this.noiseHit(2600, 1.2, 0.3, 0.16, 0.04);
    this.tone('sine', 320, 70, 0.35, 0.12);
  }
  sinkStep() { this.tone('sine', 240, 150, 0.22, 0.07); this.noiseHit(520, 1.2, 0.18, 0.08, 0.05); }
  // a small bird somewhere in the trees: two to four quick whistles
  chirp() {
    if (!this.ctx || !this.sfxOn) return;
    const n = 2 + Math.floor(Math.random() * 3), f = 2600 + Math.random() * 1600, v = 0.012 + Math.random() * 0.014;
    for (let i = 0; i < n; i++) this.tone('sine', f * (1 + 0.1 * (i % 2)), f * 1.25, 0.07, v, i * 0.11 + Math.random() * 0.03);
  }

  // quiet background ambience: city hum near the ground, birds/air higher up
  // (each map only builds the loops it uses: a loop runs on the audio thread
  // even while it is silent)
  setAmbience(height) {
    if (!this.ctx) return;
    const city = Math.max(0, 1 - height / 60), air = Math.min(1, height / 160);
    if (!this.cityGain) this.initCity();
    this.glide(this.cityGain.gain, this.ambOn ? city * 0.05 : 0, 0.5);
    this.glide(this.airGain.gain, this.ambOn ? air * 0.035 : 0, 0.5);
  }
  loop(type, f, q) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(fl).connect(g).connect(this.sfx);
    src.start(0, Math.random());
    return { g, fl };
  }
  initWater() {
    const ctx = this.ctx;
    // running water: a band of noise that wobbles (the murmur) and a broad roar
    const water = this.loop('bandpass', 620, 0.9); this.waterGain = water.g;
    const wl = ctx.createOscillator(); wl.frequency.value = 0.31;
    const wg = ctx.createGain(); wg.gain.value = 260;
    wl.connect(wg).connect(water.fl.frequency); wl.start();
    const wl2 = ctx.createOscillator(); wl2.frequency.value = 1.7;
    const wg2 = ctx.createGain(); wg2.gain.value = 90;
    wl2.connect(wg2).connect(water.fl.frequency); wl2.start();
    const rush = this.loop('lowpass', 1100, 0.4); this.rushGain = rush.g;
  }
  initCity() {
    const ctx = this.ctx;
    const city = this.loop('lowpass', 260, 0.5); this.cityGain = city.g;
    const air = this.loop('bandpass', 900, 0.4); this.airGain = air.g;
    // the high-altitude air breathes slowly
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lg = ctx.createGain(); lg.gain.value = 500;
    lfo.connect(lg).connect(air.fl.frequency); lfo.start();
  }
}
