// THE VOLCANO: its sounds, synthesised on the shared Sound (no files):
//   • the jungle: insects and birds, the roar of a waterfall as you pass it;
//   • the mountain's deep rumble (louder higher up, loudest in the crater);
//   • the hiss of a geyser as it blows, of a vent of gas, the roar of a fall of lava;
//   • the wind in the cloud of ash, thunder after the lightning;
//   • a bomb of lava coming down, the sizzle of a fall into lava, a crystal found.
import { VOLCANO } from './volcanoConfig.js';

const K = VOLCANO.CRATER;

export class VolcanoAudio {
  constructor(sound, level, world) {
    this.s = sound;
    this.level = level;
    this.world = world;
    this.ready = false;
    this.chirpT = 2;
    this.boltSeen = null;
    this.boomI = 0;
    this.popT = 0;
  }

  init() {
    const s = this.s, ctx = s.ctx;
    this.rumbleG = s.loop('lowpass', 85, 0.8).g;
    const ins = s.loop('highpass', 5200, 0.7);
    this.insectG = ins.g;
    // insects: the sound pulses
    const lfo = ctx.createOscillator(); lfo.frequency.value = 7.5;
    const lg = ctx.createGain(); lg.gain.value = 1800;
    lfo.connect(lg).connect(ins.fl.frequency); lfo.start();
    this.waterG = s.loop('bandpass', 650, 0.55).g;
    this.hissG = s.loop('highpass', 2600, 0.6).g;
    this.roarG = s.loop('bandpass', 240, 0.9).g;
    const wind = s.loop('bandpass', 560, 0.5);
    this.windG = wind.g;
    const wl = ctx.createOscillator(); wl.frequency.value = 0.07;
    const wg = ctx.createGain(); wg.gain.value = 260;
    wl.connect(wg).connect(wind.fl.frequency); wl.start();
    this.ready = true;
  }

  // f: where the hero (or the menu's camera) is; on: how much is heard (1 in a run)
  update(dt, f, on) {
    const s = this.s;
    if (!s.ctx) return;
    if (!this.ready) this.init();
    const amb = s.ambOn ? on : 0, fx = s.sfxOn ? on : 0;
    const y = f.y, L = this.level, W = this.world;
    const jungle = Math.max(0, 1 - y / 190);
    const crater = y > 780 ? 1 : 0;
    const ash = y > 600 && y < 820 ? 1 : 0;
    s.glide(this.insectG.gain, amb * jungle * 0.02, 0.8);
    s.glide(this.rumbleG.gain, amb * (0.04 + Math.min(1, y / 700) * 0.1 + crater * 0.12), 1.2);
    s.glide(this.windG.gain, amb * ash * 0.06, 1.5);
    // a waterfall near
    let wd = 1e9;
    for (const w of W.waterfalls || []) if (y < w.top + 30) wd = Math.min(wd, Math.hypot(w.x - f.x, w.z - f.z) * 0.6 + Math.max(0, y - w.top));
    s.glide(this.waterG.gain, amb * Math.max(0, 1 - wd / 70) * 0.13, 0.5);
    // geysers blowing, vents of gas near
    let hiss = 0;
    for (const q of L.fields) {
      if (q.heat || q.off) continue;
      const d = Math.hypot(q.x - f.x, q.z - f.z) + Math.max(0, Math.abs(y - (q.fy0 + q.fy1) / 2) - 5);
      hiss = Math.max(hiss, Math.max(0, 1 - d / 26));
    }
    for (const v of L.fans) hiss = Math.max(hiss, 0.4 * Math.max(0, 1 - Math.hypot(v.x - f.x, v.y - f.y, v.z - f.z) / 18));
    s.glide(this.hissG.gain, fx * hiss * 0.09, 0.15);
    // the roar of a fall of lava, a fountain
    let roar = 0;
    for (const q of L.lavafalls) if (q.on) roar = Math.max(roar, Math.max(0, 1 - Math.hypot(q.x - f.x, Math.max(0, Math.abs(y - (q.y0 + q.y1) / 2) - 8), q.z - f.z) / 30));
    for (const q of L.fountains) if (q.on) roar = Math.max(roar, Math.max(0, 1 - Math.hypot(q.x - f.x, q.z - f.z) / 30) * (Math.abs(q.y1 - y) < 20 ? 1 : 0));
    s.glide(this.roarG.gain, fx * roar * 0.16, 0.25);
    // the lava pools bubble
    if (fx > 0) {
      this.popT -= dt;
      if (this.popT <= 0) {
        this.popT = 0.25 + Math.random() * 0.5;
        let pd = 1e9;
        for (const p of L.pools) pd = Math.min(pd, Math.hypot(p.x - f.x, (p.level || p.y0) - y, p.z - f.z));
        if (y < K.LAKE_Y + 40 && y > K.LAKE_Y - 5) pd = Math.min(pd, y - K.LAKE_Y);
        const k = Math.max(0, 1 - pd / 22);
        if (k > 0) s.tone('sine', 110 + Math.random() * 120, 50, 0.12, 0.05 * k);
      }
    }
    // birds in the jungle
    if (jungle > 0.3 && amb > 0) {
      this.chirpT -= dt;
      if (this.chirpT <= 0) { this.chirpT = 1.5 + Math.random() * 4; s.chirp(); }
    }
    // thunder after the lightning (later the further it struck)
    const b = W.lastBolt;
    if (b && b !== this.boltSeen) {
      this.boltSeen = b;
      if (fx > 0) {
        const delay = Math.min(1.4, b.d / 340), v = 0.32 * Math.max(0.3, 1 - b.d / 300);
        s.noiseHit(90, 0.6, 2.4, v, delay);
        s.noiseHit(200, 0.8, 1.2, v * 0.6, delay + 0.08);
      }
    }
    // bombs coming down
    while (W.booms && W.booms.length) {
      const e = W.booms.shift();
      if (fx > 0 && e.d < 120) this.boom(Math.max(0.15, 1 - e.d / 120));
    }
  }

  boom(k) {
    const s = this.s;
    s.noiseHit(120, 0.7, 0.9, 0.45 * k);
    s.noiseHit(700, 0.9, 0.35, 0.18 * k, 0.02);
    s.tone('sine', 90, 35, 0.6, 0.2 * k);
  }
  // into lava: a hiss and a sizzle
  burn() {
    const s = this.s;
    if (!s.ctx) return;
    s.noiseHit(3400, 0.5, 0.7, 0.32);
    s.noiseHit(1200, 0.7, 0.45, 0.2, 0.03);
    s.tone('sawtooth', 240, 60, 0.45, 0.06);
  }
  // a geyser blowing as you ride it
  whoosh() { this.s.noiseHit(1600, 0.5, 0.8, 0.18); }
  // a fire crystal found: a warm rising chime
  crystal() {
    const s = this.s;
    if (!s.ctx) return;
    [523, 659, 784, 1046].forEach((f, i) => s.tone('triangle', f, f * 1.01, 0.4, 0.07, i * 0.07));
    s.tone('sine', 2093, 2093, 0.6, 0.03, 0.3);
  }
}
