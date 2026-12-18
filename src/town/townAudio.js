// THE TOWN: its sounds, synthesised on the shared Sound (no files):
//   • the night: a cold wind that rises and falls, crickets in the grass,
//     the hum of the street lights on the main street;
//   • now and then far off: a howl, a crow, a door creaking somewhere, a
//     church bell's single toll (in the cemetery), a low whisper out of the
//     fog when you stand close above it;
//   • the dawn at the end: the wind drops, a bird or two;
//   • a rope caught and let go, the whirr of a zip line's trolley,
//     an old key found (a cold, glassy chime).
import { TOWN, townZoneAt } from './townConfig.js';
import { PLAN } from './townCourse.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class TownAudio {
  constructor(sound, level, world) {
    this.s = sound;
    this.level = level;
    this.world = world;
    this.ready = false;
    this.hint = -1;
    this.farT = 5;
    this.creakT = 9;
    this.crowT = 4;
    this.whisperT = 6;
    this.birdT = 3;
  }

  init() {
    const s = this.s, ctx = s.ctx;
    // the wind: low noise that swells
    const wind = s.loop('bandpass', 380, 0.6);
    this.windG = wind.g;
    const wl = ctx.createOscillator(); wl.frequency.value = 0.07;
    const wg = ctx.createGain(); wg.gain.value = 180;
    wl.connect(wg).connect(wind.fl.frequency); wl.start();
    // crickets: a thin high band that pulses
    const cr = s.loop('highpass', 5200, 0.9);
    this.crG = cr.g;
    const cl = ctx.createOscillator(); cl.frequency.value = 9;
    const cg = ctx.createGain(); cg.gain.value = 1800;
    cl.connect(cg).connect(cr.fl.frequency); cl.start();
    // the street lights' hum
    this.humG = s.loop('lowpass', 120, 2).g;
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
    const z = townZoneAt(pr.s), y = Math.max(0, f.y - TOWN.WATER);
    const dawn = Math.max(0, Math.min(1, (pr.s - (PLAN.END - 500)) / 500));
    const street = z === 1 || z === 2;
    s.glide(this.windG.gain, amb * (0.05 + Math.min(1, y / 20) * 0.05) * (1 - dawn * 0.6), 1.2);
    s.glide(this.crG.gain, amb * (z === 3 || z === 0 ? 0.012 : z === 4 ? 0.006 : 0.009) * (1 - dawn), 0.8);
    s.glide(this.humG.gain, amb * (street ? 0.03 : 0), 1.0);
    // holding on: the whirr of the trolley, the rush of air on a swing
    const zip = hold && hold.kind === 'zip' ? Math.min(1, hold.v / TOWN.ZIP.VMAX) : 0;
    s.glide(this.zipG.gain, fx * zip * 0.09, 0.08);
    if (zip) s.glide(this.zipF.frequency, 900 + zip * 1600, 0.1);
    const sw = hold && hold.kind === 'swing' ? Math.min(1, Math.abs(hold.w * hold.R) / 10) : 0;
    s.glide(this.airG.gain, fx * sw * 0.12, 0.1);
    if (amb <= 0) return;
    // far off: a howl in the forest, a bell in the cemetery
    this.farT -= dt;
    if (this.farT <= 0) {
      this.farT = 14 + Math.random() * 18;
      if (dawn < 0.5) {
        if (z === 3 && Math.random() < 0.5) this.bell();
        else if (z >= 3 || Math.random() < 0.4) this.howl(0.6 + Math.random() * 0.4);
      }
    }
    // a crow
    this.crowT -= dt;
    if (this.crowT <= 0) { this.crowT = 6 + Math.random() * 14; if (dawn < 0.8) this.crow(); }
    // a door, a board, a swing creaks somewhere
    this.creakT -= dt;
    if (this.creakT <= 0) { this.creakT = 10 + Math.random() * 16; if (z <= 2 || z === 5) this.creak(); }
    // close above the fog it whispers
    if (y < 1.6 && dawn < 0.5) {
      this.whisperT -= dt;
      if (this.whisperT <= 0) { this.whisperT = 5 + Math.random() * 9; this.whisper(0.6 + (1.6 - y) * 0.25); }
    }
    // the dawn: the first birds
    if (dawn > 0.4) {
      this.birdT -= dt;
      if (this.birdT <= 0) { this.birdT = 1.6 + Math.random() * 3; s.chirp(); }
    }
  }

  howl(k) {
    const s = this.s;
    s.tone('sine', 300, 520, 1.1, 0.03 * k);
    s.tone('sine', 520, 380, 1.6, 0.028 * k, 1.0);
    s.tone('triangle', 600, 430, 1.4, 0.01 * k, 1.1);
  }
  bell() {
    const s = this.s;
    s.tone('sine', NOTE(45), NOTE(45), 3.2, 0.05);
    s.tone('sine', NOTE(57) * 1.01, NOTE(57), 2.6, 0.02);
    s.tone('triangle', NOTE(64), NOTE(64), 1.8, 0.008);
  }
  crow() {
    const s = this.s;
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      s.tone('sawtooth', 620, 380, 0.22, 0.018, i * 0.32);
      s.noiseHit(1100, 1.2, 0.18, 0.04, i * 0.32);
    }
  }
  creak() {
    const s = this.s;
    const f0 = 160 + Math.random() * 120;
    s.tone('sawtooth', f0, f0 * 1.6, 0.6, 0.012);
    s.tone('square', f0 * 1.3, f0 * 0.9, 0.5, 0.006, 0.5);
  }
  whisper(k) {
    const s = this.s;
    for (let i = 0; i < 4; i++) s.noiseHit(2400 + Math.random() * 1600, 4, 0.28, 0.035 * k, i * 0.3 + Math.random() * 0.1);
  }
  // a rope caught: a creak of old hemp
  grab() {
    const s = this.s;
    if (!s.ctx) return;
    s.noiseHit(900, 1.2, 0.18, 0.12);
    s.tone('triangle', 200, 150, 0.22, 0.06);
  }
  whoosh() {
    const s = this.s;
    if (!s.ctx) return;
    s.noiseHit(800, 0.6, 0.45, 0.16);
    s.tone('sine', 260, 520, 0.28, 0.04);
  }
  zipOn() {
    const s = this.s;
    if (!s.ctx) return;
    s.noiseHit(3200, 3, 0.08, 0.22);
    s.tone('triangle', 1200, 900, 0.1, 0.05);
    s.tone('sawtooth', 220, 600, 0.35, 0.03, 0.05);
  }
  zipOff(end) {
    const s = this.s;
    if (!s.ctx) return;
    if (end) { s.noiseHit(400, 1, 0.22, 0.24); s.tone('triangle', 300, 180, 0.15, 0.06); }
    else this.whoosh();
  }
  monkey() {}
  // an old key: a cold, glassy chime that falls, and a faint sparkle
  idol() {
    const s = this.s;
    if (!s.ctx) return;
    [84, 79, 76, 72, 67].forEach((n, i) => s.tone('sine', NOTE(n), NOTE(n) * 0.998, 0.6, 0.06, i * 0.07));
    s.tone('triangle', NOTE(60), NOTE(60), 0.9, 0.03, 0.35);
    s.noiseHit(7000, 1.5, 0.4, 0.04, 0.3);
  }
}
