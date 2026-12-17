// THE TITAN'S GYM: its sounds, synthesised on the shared Sound (no files):
//   • far-off clanks of weights put down in the free-weights hall;
//   • the hum of the treadmills in the cardio hall;
//   • thuds of a punch bag in the fight hall;
//   • a fan's whirr as you pass it, the hiss of the air over a vent;
//   • the wind on the roof.
import { gymZoneAt } from './gymConfig.js';

export class GymAudio {
  constructor(sound, level) {
    this.s = sound;
    this.fans = level.fans || [];
    this.vents = level.fields || [];
    this.ready = false;
    this.hitT = 1;
    this.seed = 7;
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  init() {
    const s = this.s, ctx = s.ctx;
    // the treadmills: a motor's whine over a low hum
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 520; fl.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0;
    for (const [f, v] of [[60, 1], [120, 0.4], [372, 0.12]]) {
      const o = ctx.createOscillator(); o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = v;
      o.connect(og).connect(fl); o.start();
    }
    fl.connect(g).connect(s.sfx);
    this.humG = g;
    const fan = s.loop('bandpass', 460, 0.8);
    this.fanG = fan.g;
    const beat = ctx.createOscillator(); beat.frequency.value = 11;
    const bg = ctx.createGain(); bg.gain.value = 120;
    beat.connect(bg).connect(fan.fl.frequency); beat.start();
    this.airG = s.loop('highpass', 1900, 0.5).g;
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
    const z = gymZoneAt(f.y);
    s.glide(this.humG.gain, z === 1 ? amb * 0.03 : 0, 0.8);
    let fd = 1e9;
    for (const q of this.fans) fd = Math.min(fd, Math.hypot(q.x - f.x, q.y - f.y, q.z - f.z));
    s.glide(this.fanG.gain, amb * Math.max(0, 1 - fd / 24) * 0.1, 0.3);
    let vd = 1e9;
    for (const v of this.vents) if (f.y > v.fy0 - 8 && f.y < v.fy1 + 4) vd = Math.min(vd, Math.hypot(v.x - f.x, v.z - f.z));
    s.glide(this.airG.gain, amb * Math.max(0, 1 - vd / 16) * 0.06, 0.3);
    s.glide(this.windG.gain, amb * (z === 4 ? 0.055 : 0), 1.2);
    // now and then, far off: plates set down (hall 1, a little in hall 3), a punch bag (hall 4)
    if (amb > 0 && (z === 0 || z === 2 || z === 3)) {
      this.hitT -= dt;
      if (this.hitT <= 0) {
        this.hitT = 1.6 + this.rnd() * 3.2;
        const v = 0.05 * amb;
        if (z === 3) {
          const n = 1 + Math.floor(this.rnd() * 3);
          for (let i = 0; i < n; i++) { s.noiseHit(180, 1.2, 0.12, v * 1.2, i * 0.22); s.tone('sine', 90, 55, 0.14, v * 0.8, i * 0.22); }
        } else {
          s.tone('triangle', 1800 + this.rnd() * 900, 1500, 0.45, v * 0.35);
          s.tone('square', 240, 200, 0.08, v * 0.3);
          s.noiseHit(1200, 2, 0.1, v);
        }
      }
    } else this.hitT = 0.8;
  }
}
