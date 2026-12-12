// THE JUNGLE: its sounds, synthesised on the shared Sound (no files):
//   • the forest: insects (louder at dusk in the gorge), birds, a parrot's call,
//     the leaves of the canopy high up, frogs by the river;
//   • the water: a murmur that grows as you come down to it;
//   • the temple's low hum near the end;
//   • a liana caught and let go, the whirr of a zip line's trolley,
//     a monkey's chatter as it throws you, a golden idol, the combo.
import { JUNGLE } from './jungleConfig.js';
import { jungleZoneAt } from './jungleConfig.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class JungleAudio {
  constructor(sound, level, world) {
    this.s = sound;
    this.level = level;
    this.world = world;
    this.ready = false;
    this.hint = -1;
    this.chirpT = 1.5;
    this.callT = 6;
    this.frogT = 2;
    this.chatT = 3;
  }

  init() {
    const s = this.s, ctx = s.ctx;
    // insects: a high band of noise that pulses
    const ins = s.loop('highpass', 4600, 0.7);
    this.insectG = ins.g;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 6.5;
    const lg = ctx.createGain(); lg.gain.value = 1500;
    lfo.connect(lg).connect(ins.fl.frequency); lfo.start();
    // the water's murmur
    const water = s.loop('bandpass', 560, 0.8);
    this.waterG = water.g;
    const wl = ctx.createOscillator(); wl.frequency.value = 0.27;
    const wg = ctx.createGain(); wg.gain.value = 220;
    wl.connect(wg).connect(water.fl.frequency); wl.start();
    // the leaves of the canopy in the breeze
    const leaves = s.loop('bandpass', 1500, 0.5);
    this.leafG = leaves.g;
    const ll = ctx.createOscillator(); ll.frequency.value = 0.11;
    const lgn = ctx.createGain(); lgn.gain.value = 500;
    ll.connect(lgn).connect(leaves.fl.frequency); ll.start();
    // the temple's hum
    this.humG = s.loop('lowpass', 110, 1.2).g;
    // the trolley of a zip line, the air of a swing
    const zip = s.loop('bandpass', 1400, 3);
    this.zipG = zip.g; this.zipF = zip.fl;
    this.airG = s.loop('bandpass', 480, 0.6).g;
    this.ready = true;
  }

  // f: where the hero (or the menu's camera) is; on: how much is heard (1 in a run)
  update(dt, f, on, hold) {
    const s = this.s;
    if (!s.ctx) return;
    if (!this.ready) this.init();
    const amb = s.ambOn ? on : 0, fx = s.sfxOn ? on : 0;
    const C = this.level.course;
    const pr = C.project(f.x, f.z, this.hint);
    this.hint = pr.i;
    const z = jungleZoneAt(pr.s), y = Math.max(0, f.y - JUNGLE.WATER);
    const dusk = z >= 3 ? 1 : 0;
    s.glide(this.insectG.gain, amb * (0.012 + dusk * 0.018), 0.8);
    s.glide(this.waterG.gain, amb * Math.max(0, 1 - y / 26) * (z === 2 ? 0.13 : 0.07), 0.6);
    s.glide(this.leafG.gain, amb * Math.min(1, y / 25) * 0.05, 1.0);
    s.glide(this.humG.gain, amb * Math.max(0, Math.min(1, (pr.s - (JUNGLE.S_END - 300)) / 250)) * 0.08, 1.2);
    // holding on: the whirr of the trolley, the rush of air on a swing
    const zip = hold && hold.kind === 'zip' ? Math.min(1, hold.v / JUNGLE.ZIP.VMAX) : 0;
    s.glide(this.zipG.gain, fx * zip * 0.09, 0.08);
    if (zip) s.glide(this.zipF.frequency, 900 + zip * 1600, 0.1);
    const sw = hold && hold.kind === 'swing' ? Math.min(1, Math.abs(hold.w * hold.R) / 10) : 0;
    s.glide(this.airG.gain, fx * sw * 0.12, 0.1);
    if (amb <= 0) return;
    // birds: more in the treetops, fewer at dusk
    this.chirpT -= dt;
    if (this.chirpT <= 0) {
      this.chirpT = (z === 1 ? 0.8 : 1.6) + Math.random() * (dusk ? 6 : 3.5);
      s.chirp();
    }
    // now and then a parrot calls across the forest
    this.callT -= dt;
    if (this.callT <= 0) {
      this.callT = 7 + Math.random() * 12;
      if (!dusk) this.parrot(0.5 + Math.random() * 0.5);
    }
    // frogs by the river
    if (z === 2 && y < 8) {
      this.frogT -= dt;
      if (this.frogT <= 0) {
        this.frogT = 0.6 + Math.random() * 2.2;
        const f0 = 130 + Math.random() * 60, n = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) s.tone('square', f0, f0 * 0.8, 0.09, 0.018, i * 0.14);
      }
    }
    // a monkey near chatters
    let md = 1e9;
    for (const m of this.world.monkeys || []) {
      const p = m.root.position;
      md = Math.min(md, Math.hypot(p.x - f.x, p.y - f.y, p.z - f.z));
    }
    if (md < 16 && fx > 0) {
      this.chatT -= dt;
      if (this.chatT <= 0) { this.chatT = 2.5 + Math.random() * 3; this.chatter(0.5 * (1 - md / 16) + 0.15); }
    }
  }

  parrot(k) {
    const s = this.s;
    s.tone('sawtooth', 900, 1500, 0.12, 0.02 * k);
    s.tone('sawtooth', 1400, 800, 0.16, 0.018 * k, 0.13);
  }
  chatter(k) {
    const s = this.s;
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const f = 520 + Math.random() * 260;
      s.tone('square', f, f * 1.5, 0.07, 0.025 * k, i * 0.09);
    }
  }
  // a liana caught: the rustle of leaves and a creak of the vine
  grab() {
    const s = this.s;
    if (!s.ctx) return;
    s.noiseHit(1800, 0.8, 0.2, 0.14);
    s.noiseHit(500, 1.4, 0.12, 0.2);
    s.tone('triangle', 180, 140, 0.18, 0.06);
  }
  // let go: a rush of air
  whoosh() {
    const s = this.s;
    if (!s.ctx) return;
    s.noiseHit(800, 0.6, 0.45, 0.16);
    s.tone('sine', 260, 520, 0.28, 0.04);
  }
  // onto a zip line: the click of the handle on the cable
  zipOn() {
    const s = this.s;
    if (!s.ctx) return;
    s.noiseHit(3200, 3, 0.08, 0.22);
    s.tone('triangle', 1200, 900, 0.1, 0.05);
    s.tone('sawtooth', 220, 600, 0.35, 0.03, 0.05);
  }
  // off it: at the end the stop's thud, in the middle a jump away
  zipOff(end) {
    const s = this.s;
    if (!s.ctx) return;
    if (end) { s.noiseHit(400, 1, 0.22, 0.24); s.tone('triangle', 300, 180, 0.15, 0.06); }
    else this.whoosh();
  }
  // a monkey throws you: its whoop and the rush of the flight
  monkey() {
    const s = this.s;
    if (!s.ctx) return;
    [0, 0.12, 0.24].forEach((w, i) => s.tone('square', 480 + i * 90, 820 + i * 140, 0.1, 0.04, w));
    s.noiseHit(1200, 0.5, 0.6, 0.18, 0.05);
    s.tone('sine', 200, 900, 0.5, 0.12, 0.05);
  }
  // a golden idol: a warm chime that rises, and a sparkle
  idol() {
    const s = this.s;
    if (!s.ctx) return;
    [67, 71, 74, 79, 83].forEach((n, i) => s.tone('triangle', NOTE(n), NOTE(n) * 1.01, 0.5, 0.07, i * 0.06));
    s.tone('sine', NOTE(91), NOTE(91), 0.7, 0.03, 0.32);
    s.noiseHit(6000, 1.5, 0.4, 0.05, 0.3);
  }
  // the combo: one note higher each time
  combo(n) {
    const s = this.s;
    if (!s.ctx) return;
    const k = Math.min(14, n - JUNGLE.COMBO.MIN), scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33];
    const m = 72 + scale[k];
    s.tone('triangle', NOTE(m), NOTE(m), 0.2, 0.07);
    s.tone('sine', NOTE(m + 12), NOTE(m + 12), 0.16, 0.025, 0.03);
  }
}
