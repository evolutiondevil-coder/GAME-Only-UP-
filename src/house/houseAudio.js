// THE GIANT'S HOUSE: its sounds, synthesised on the shared Sound (no files):
//   • the fridge humming in the kitchen;
//   • the grandfather clock ticking in the living room;
//   • a fan's whirr as you pass it, the hiss of the warm air over a vent;
//   • the wind outside, up on the roof (a little of it in the attic).
import { houseZoneAt } from './houseConfig.js';

export class HouseAudio {
  constructor(sound, level) {
    this.s = sound;
    this.fans = level.fans || [];
    this.vents = level.fields || [];
    this.ready = false;
    this.tickT = 0;
    this.tock = false;
  }

  init() {
    const s = this.s, ctx = s.ctx;
    // the fridge: a low mains hum and its overtones, softened
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 240; fl.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0;
    for (const [f, v] of [[50, 1], [100, 0.45], [150, 0.18]]) {
      const o = ctx.createOscillator(); o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = v;
      o.connect(og).connect(fl); o.start();
    }
    fl.connect(g).connect(s.sfx);
    this.humG = g;
    // a fan: a band of noise with the beat of its blades
    const fan = s.loop('bandpass', 460, 0.8);
    this.fanG = fan.g;
    const beat = ctx.createOscillator(); beat.frequency.value = 11;
    const bg = ctx.createGain(); bg.gain.value = 120;
    beat.connect(bg).connect(fan.fl.frequency); beat.start();
    // the warm air: a soft hiss
    this.airG = s.loop('highpass', 1900, 0.5).g;
    // the wind on the roof, breathing slowly
    const wind = s.loop('bandpass', 720, 0.5);
    this.windG = wind.g;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08;
    const lg = ctx.createGain(); lg.gain.value = 320;
    lfo.connect(lg).connect(wind.fl.frequency); lfo.start();
    this.ready = true;
  }

  // f: where the hero (or the menu's camera) is; on: how much is heard (1 in a run)
  update(dt, f, on) {
    const s = this.s;
    if (!s.ctx) return;
    if (!this.ready) this.init();
    const amb = s.ambOn ? on : 0;
    const z = houseZoneAt(f.y);
    s.glide(this.humG.gain, z === 0 ? amb * 0.035 : 0, 0.8);
    let fd = 1e9;
    for (const q of this.fans) fd = Math.min(fd, Math.hypot(q.x - f.x, q.y - f.y, q.z - f.z));
    s.glide(this.fanG.gain, amb * Math.max(0, 1 - fd / 24) * 0.1, 0.3);
    let vd = 1e9;
    for (const v of this.vents) if (f.y > v.fy0 - 8 && f.y < v.fy1 + 4) vd = Math.min(vd, Math.hypot(v.x - f.x, v.z - f.z));
    s.glide(this.airG.gain, amb * Math.max(0, 1 - vd / 16) * 0.06, 0.3);
    s.glide(this.windG.gain, amb * (z === 4 ? 0.055 : z === 3 ? 0.012 : 0), 1.2);
    // tick... tock
    if (z === 1 && amb > 0) {
      this.tickT -= dt;
      if (this.tickT <= 0) {
        this.tickT += 1.0;
        this.tock = !this.tock;
        s.tone('square', this.tock ? 1350 : 1800, this.tock ? 1250 : 1700, 0.022, 0.01 * amb);
      }
    } else this.tickT = 0.2;
  }
}
