// FROM THE SEA TO THE SUMMIT: its sounds, synthesised on the shared Sound:
//   • the sea: waves that come in and draw back, gulls; a whale now and then;
//   • the river beside the way (louder where it falls), birds, bees over the
//     flowers, a sheep, a cuckoo in the woods, a woodpecker;
//   • the falls of the gorge, stones that roll high on the mountain, a goat;
//   • in the clouds the wind, rain and a far thunder; on the snow the wind
//     alone, and at the very top the quiet with the spring's bells;
//   • a liana caught and let go, a zip line's trolley, a drop found.
import { PEAK } from './peakConfig.js';
import { ZONES, S_END, peakZoneAt, smooth, SEA, BEACH, MEADOW, FOREST, GORGE, ROCKS, CLOUDS, SNOW } from './peakCourse.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const Z = (k) => ZONES[k].s0;
// how much of [a, b] we are in, with soft ends of w metres
const inside = (s, a, b, w = 60) => smooth(a - w, a + w, s) * (1 - smooth(b - w, b + w, s));

export class PeakAudio {
  constructor(sound, level, world) {
    this.s = sound;
    this.level = level;
    this.world = world;
    this.ready = false;
    this.hint = -1;
    this.t = 0;
    this.next = { bird: 2, sea: 4, herd: 6, far: 9, bell: 3 };
  }

  init() {
    const s = this.s, ctx = s.ctx;
    // the waves: broad noise that swells and draws back, and the hiss of the foam
    const sea = s.loop('lowpass', 520, 0.4); this.seaG = sea.g; this.seaF = sea.fl;
    this.foamG = s.loop('highpass', 3400, 0.4).g;
    // running water, and the falls under it
    const river = s.loop('bandpass', 900, 0.5); this.rivG = river.g; this.rivF = river.fl;
    this.fallG = s.loop('lowpass', 420, 0.5).g;
    // the wind of the heights
    const wind = s.loop('bandpass', 430, 0.7); this.windG = wind.g;
    const wl = ctx.createOscillator(); wl.frequency.value = 0.09;
    const wg = ctx.createGain(); wg.gain.value = 190;
    wl.connect(wg).connect(wind.fl.frequency); wl.start();
    // rain
    this.rainG = s.loop('highpass', 2600, 0.5).g;
    // the trolley of a zip line, the air of a swing
    const zip = s.loop('bandpass', 1400, 3); this.zipG = zip.g; this.zipF = zip.fl;
    this.airG = s.loop('bandpass', 480, 0.6).g;
    this.ready = true;
  }

  every(key, dt, lo, hi) {
    this.next[key] -= dt;
    if (this.next[key] > 0) return false;
    this.next[key] = lo + Math.random() * (hi - lo);
    return true;
  }

  // f: where the hero (or the menu's camera) is; on: how much is heard (1 in a run)
  update(dt, f, on, hold) {
    const s = this.s;
    if (!s.ctx) return;
    if (!this.ready) this.init();
    this.t += dt;
    const amb = s.ambOn ? on : 0, fx = s.sfxOn ? on : 0, C = this.level.course;
    const pr = C.project(f.x, f.z, this.hint);
    this.hint = pr.i;
    const S = pr.s, z = peakZoneAt(S), up = Math.max(0, f.y - C.W(S));
    const sea = 1 - smooth(Z(MEADOW) - 160, Z(MEADOW) + 120, S), low = 1 / (1 + up * 0.05);
    const wave = 0.5 + 0.5 * Math.sin(this.t * 0.72 + Math.sin(this.t * 0.23) * 1.3);
    s.glide(this.seaG.gain, amb * sea * low * (0.05 + 0.1 * wave), 0.5);
    s.glide(this.seaF.frequency, 380 + 420 * wave, 0.5);
    s.glide(this.foamG.gain, amb * sea * low * 0.014 * Math.max(0, Math.sin(this.t * 0.72 - 1.1 + Math.sin(this.t * 0.23) * 1.3)), 0.4);
    // the river: by how steep it is here
    const run = inside(S, Z(MEADOW), Z(CLOUDS), 40), steep = Math.min(1, Math.max(0, (C.W(S + 6) - C.W(S - 6)) / 12) * 2.4);
    s.glide(this.rivG.gain, amb * run * (0.035 + 0.05 * steep) / (1 + up * 0.09), 0.6);
    s.glide(this.rivF.frequency, 760 + 500 * steep, 0.8);
    // the nearest of the falls
    let d2 = 1e9;
    for (const q of (this.world && this.world.falls) || []) d2 = Math.min(d2, (q.x - f.x) ** 2 + (q.y - f.y) ** 2 + (q.z - f.z) ** 2);
    s.glide(this.fallG.gain, amb * 0.17 / (1 + d2 / 260), 0.5);
    const high = smooth(Z(ROCKS) - 200, Z(CLOUDS), S);
    s.glide(this.windG.gain, amb * (0.014 + 0.06 * high) * (1 - 0.45 * smooth(S_END - 200, S_END - 20, S)), 1.2);
    s.glide(this.rainG.gain, amb * 0.045 * (this.world && this.world.rainAt ? this.world.rainAt(S) : 0), 0.8);
    // holding on: the whirr of the trolley, the rush of air on a swing
    const zip = hold && hold.kind === 'zip' ? Math.min(1, hold.v / PEAK.ZIP.VMAX) : 0;
    s.glide(this.zipG.gain, fx * zip * 0.09, 0.08);
    if (zip) s.glide(this.zipF.frequency, 900 + zip * 1600, 0.1);
    const sw = hold && hold.kind === 'swing' ? Math.min(1, Math.abs(hold.w * hold.R) / 10) : 0;
    s.glide(this.airG.gain, fx * sw * 0.12, 0.1);
    if (amb <= 0) return;

    if (z <= BEACH && this.every('sea', dt, 4, 11)) { if (z === SEA && Math.random() < 0.25) this.whale(); else this.gull(); }
    if ((z === MEADOW || z === FOREST) && this.every('bird', dt, 1.1, 3.6)) {
      if (z === FOREST && Math.random() < 0.2) this.cuckoo();
      else if (z === FOREST && Math.random() < 0.16) this.pecker();
      else s.chirp();
    }
    if ((z === MEADOW || z === ROCKS) && this.every('herd', dt, 7, 16)) this.bleat(z === ROCKS);
    if (z === ROCKS && this.every('far', dt, 9, 20)) this.stones();
    if (z === CLOUDS && this.every('far', dt, 9, 18) && this.world && this.world.rainAt(S) > 0.4) this.thunder();
    if (z === GORGE && this.every('bird', dt, 4, 9)) s.chirp();
    if (z === SNOW && this.every('bell', dt, 3, 7)) this.chime(0.4 + 0.6 * smooth(S_END - 500, S_END, S));
  }

  gull() {
    const s = this.s, n = 2 + Math.floor(Math.random() * 3), f = 1150 + Math.random() * 350;
    for (let i = 0; i < n; i++) { s.tone('triangle', f * 0.8, f * 1.18, 0.12, 0.014, i * 0.34); s.tone('triangle', f * 1.18, f * 0.7, 0.2, 0.014, i * 0.34 + 0.12); }
  }
  whale() {
    const s = this.s;
    s.tone('sine', 130, 220, 1.5, 0.035); s.tone('sine', 220, 150, 1.8, 0.03, 1.4); s.tone('sine', 330, 470, 1.1, 0.012, 2.6);
  }
  cuckoo() { for (let i = 0; i < 3; i++) { this.s.tone('sine', NOTE(79), NOTE(79), 0.2, 0.02, i * 1.1); this.s.tone('sine', NOTE(75), NOTE(75), 0.32, 0.02, i * 1.1 + 0.32); } }
  pecker() { for (let i = 0; i < 9; i++) this.s.noiseHit(1500, 5, 0.035, 0.06, i * 0.055); }
  bleat(goat) {
    const s = this.s, f = (goat ? 420 : 330) * (0.9 + Math.random() * 0.2);
    for (let i = 0; i < 7; i++) s.tone('sawtooth', f * (i % 2 ? 1.08 : 0.96), f * (i % 2 ? 0.98 : 1.04), 0.085, 0.008, i * 0.075);
  }
  stones() { let t = 0; for (let i = 0; i < 7; i++) { this.s.noiseHit(500 + Math.random() * 700, 2, 0.07, 0.05 * (1 - i / 9), t); t += 0.09 + Math.random() * 0.2; } }
  thunder() {
    const s = this.s;
    s.noiseHit(130, 0.5, 2.4, 0.2, 0.2); s.noiseHit(90, 0.6, 3.2, 0.16, 0.9);
  }
  chime(k) {
    const s = this.s, set = [72, 74, 76, 79, 81, 84], n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) { const q = NOTE(set[Math.floor(Math.random() * set.length)] + 12); s.tone('sine', q, q, 1.6, 0.008 * k, i * 0.23); }
  }

  // a rope caught, let go
  grab() { const s = this.s; if (!s.ctx) return; s.noiseHit(900, 1.2, 0.16, 0.12); s.tone('triangle', 230, 170, 0.18, 0.06); }
  whoosh() { const s = this.s; if (!s.ctx) return; s.noiseHit(900, 0.6, 0.45, 0.16); s.tone('sine', 300, 620, 0.28, 0.04); }
  zipOn() { const s = this.s; if (!s.ctx) return; s.noiseHit(3200, 3, 0.08, 0.2); s.tone('triangle', 1200, 900, 0.1, 0.05); s.tone('sawtooth', 220, 600, 0.35, 0.025, 0.05); }
  zipOff(end) { const s = this.s; if (!s.ctx) return; if (end) { s.noiseHit(400, 1, 0.22, 0.22); s.tone('triangle', 300, 180, 0.15, 0.06); } else this.whoosh(); }
  /** something throws the hero up: a whale's spout, a geyser, a goat, a little storm, a snow cannon */
  thrown(zone) {
    const s = this.s;
    if (!s.ctx) return;
    if (zone === ROCKS) { s.noiseHit(260, 1, 0.14, 0.34); this.bleat(true); return; }
    s.noiseHit(zone === CLOUDS ? 700 : 1500, 0.5, 0.7, 0.24); s.tone('sine', 180, 620, 0.4, 0.05);
  }
  monkey() { this.whoosh(); }
  // a drop of the spring: a clear, wet run upwards
  idol() {
    const s = this.s;
    if (!s.ctx) return;
    [72, 76, 79, 84, 88].forEach((n, i) => { s.tone('sine', NOTE(n) * 0.94, NOTE(n), 0.09, 0.07, i * 0.075); s.tone('sine', NOTE(n), NOTE(n), 0.5, 0.045, i * 0.075 + 0.05); });
    s.noiseHit(5200, 2, 0.25, 0.035, 0.3);
  }
}
