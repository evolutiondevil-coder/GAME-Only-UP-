// THE LIVING BOOK: its sounds, synthesised on the shared Sound:
//   • what one hears about: the clock on the desk and a pencil at work, birds
//     of the wood, a pipe from afar in the tale, the sea and the gulls, rain on
//     the town of ink, the claps of the comic, bells in the wind, the hum of
//     the stars, a pencil that draws, an old music box;
//   • paper: a page that turns near the hero, a strip that folds out, a
//     ribbon caught and let go, the plane, a letter found.
import { BOOK, ZONES, S_END, smooth, bookZoneAt, DESK, FOREST, APPLE, SEA, INK, COMIC, ORIGAMI, SPACE, SKETCH, LAST } from './bookConfig.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a);
const inside = (s, a, b, w = 20) => smooth(a - w, a + w, s) * (1 - smooth(b - w, b + w, s));
const at = (s, k) => inside(s, k ? ZONES[k].s0 : -500, k < LAST ? ZONES[k + 1].s0 : S_END + 500);

export class BookAudio {
  constructor(sound, level) {
    this.s = sound; this.level = level; this.ready = false; this.hint = -1; this.t = 0;
    this.next = { small: 2, tick: 1, far: 8, drop: 0.2 }; this.turned = level.features.turns.map(() => 0);
  }
  init() {
    const s = this.s, ctx = s.ctx;
    this.roomG = s.loop('lowpass', 240, 0.4).g;                          // a quiet room; the page's own rustle
    const wind = s.loop('bandpass', 460, 0.7); this.windG = wind.g;
    const sea = s.loop('lowpass', 620, 0.5); this.seaG = sea.g; this.seaF = sea.fl;
    this.rainG = s.loop('highpass', 3400, 0.5).g; this.rainL = s.loop('bandpass', 900, 0.6).g;
    const wl = ctx.createOscillator(), wg = ctx.createGain(); wl.frequency.value = 0.07; wg.gain.value = 180; wl.connect(wg).connect(wind.fl.frequency); wl.start();
    const zip = s.loop('bandpass', 1100, 1.4); this.zipG = zip.g; this.zipF = zip.fl;
    this.swG = s.loop('bandpass', 620, 0.6).g;
    const page = s.loop('bandpass', 1500, 0.8); this.pageG = page.g; this.pageF = page.fl;   // the page that turns
    this.ready = true;
  }
  every(key, dt, lo, hi) { this.next[key] -= dt; if (this.next[key] > 0) return false; this.next[key] = rnd(lo, hi); return true; }

  update(dt, f, on, hold) {
    const s = this.s;
    if (!s.ctx) return;
    if (!this.ready) this.init();
    this.t += dt;
    const amb = s.ambOn ? on : 0, fx = s.sfxOn ? on : 0, pr = this.level.course.project(f.x, f.z, this.hint); this.hint = pr.i;
    const S = pr.s, z = bookZoneAt(S), t = this.t;
    s.glide(this.roomG.gain, amb * (0.05 * at(S, DESK) + 0.03 * at(S, SKETCH) + 0.05 * at(S, SPACE)), 1);
    s.glide(this.windG.gain, amb * (0.018 + 0.03 * at(S, ORIGAMI) + 0.02 * at(S, APPLE) + 0.025 * at(S, LAST)) * (1 - at(S, DESK)) * (1 - 0.7 * at(S, SPACE)), 1);
    const w = 0.5 + 0.5 * Math.sin(t * 0.62), w2 = 0.5 + 0.5 * Math.sin(t * 0.41 + 2);
    s.glide(this.seaG.gain, amb * at(S, SEA) * (0.05 + 0.11 * w * w + 0.05 * w2), 0.3); s.glide(this.seaF.frequency, 380 + 620 * w * w, 0.3);
    s.glide(this.rainG.gain, amb * at(S, INK) * 0.02, 1); s.glide(this.rainL.gain, amb * at(S, INK) * 0.03, 1);
    // the pages that turn: a long rustle, louder as they are quick and near
    let near = 0, v = 0; this.level.features.turns.forEach((e, i) => { const c = this.level.colliders[e.id], d = Math.hypot(e.x - f.x, e.y + 5 - f.y, e.z - f.z), q = Math.abs((c.turn || 0) - this.turned[i]) / Math.max(dt, 1e-3); this.turned[i] = c.turn || 0; if (d < 46) { const n = 1 / (1 + (d / 12) ** 2); if (n > near) { near = n; v = Math.min(1, q * 1.6); } } });
    s.glide(this.pageG.gain, fx * near * v * 0.3, 0.12); s.glide(this.pageF.frequency, 900 + 1500 * v, 0.15);
    const zip = hold && hold.kind === 'zip' ? Math.min(1, hold.v / BOOK.ZIP.VMAX) : 0;
    s.glide(this.zipG.gain, fx * zip * 0.13, 0.12); if (zip) s.glide(this.zipF.frequency, 600 + zip * 900, 0.1);
    s.glide(this.swG.gain, fx * (hold && hold.kind === 'swing' ? Math.min(1, Math.abs(hold.w * hold.R) / 10) : 0) * 0.12, 0.1);
    if (amb <= 0) return;

    if (z === DESK) { this.next.tick -= dt; if (this.next.tick <= 0) { this.next.tick += 1; this.odd = !this.odd; s.tone('triangle', this.odd ? 1900 : 1500, this.odd ? 1500 : 1200, 0.03, 0.008); } }
    if (z === INK && this.every('drop', dt, 0.1, 0.6)) { const q = rnd(700, 1900); s.tone('sine', q, q * 0.8, 0.05, 0.006); }
    if (this.every('far', dt, 14, 34)) this.far(z);
    if (!this.every('small', dt, 2.6, 7.5)) return;
    if (z === DESK || z === SKETCH) this.pencil(z === SKETCH ? 1.6 : 1); else if (z === FOREST) s.chirp(); else if (z === APPLE) { if (Math.random() < 0.6) s.chirp(); else this.bells(); } else if (z === SEA) this.gull(); else if (z === INK) this.drip(); else if (z === COMIC) this.pop(); else if (z === ORIGAMI) this.chime(); else if (z === SPACE) this.star(); else this.box();
  }
  // ---- what one hears about
  pencil(k = 1) { const s = this.s, n = 4 + Math.floor(Math.random() * 6); for (let i = 0; i < n; i++) s.noiseHit(rnd(2600, 3600), 2.2, rnd(0.05, 0.12), 0.018 * k, i * 0.12 + Math.random() * 0.03); }
  bells() { for (let i = 0; i < 4; i++) { const f = rnd(1900, 2600); this.s.tone('sine', f, f, 0.5, 0.004, i * rnd(0.14, 0.3)); } }
  gull() { const s = this.s, n = 2 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) s.tone('triangle', rnd(1150, 1300), rnd(760, 860), 0.26, 0.01, i * 0.34); }
  drip() { const s = this.s, q = rnd(500, 700); s.tone('sine', q, q * 1.9, 0.09, 0.022); s.tone('sine', q * 1.1, q * 2, 0.07, 0.008, 0.16); }
  pop() { const s = this.s; if (Math.random() < 0.5) { s.noiseHit(1200, 0.8, 0.12, 0.05); s.tone('square', 260, 90, 0.14, 0.012); } else { s.tone('triangle', 300, 900, 0.16, 0.018); s.tone('triangle', 900, 500, 0.12, 0.012, 0.16); } }
  chime() { const set = [74, 76, 79, 81, 84, 86], n = 3 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const q = NOTE(set[Math.floor(Math.random() * 6)] + 12); this.s.tone('sine', q, q, 1.1, 0.006, i * rnd(0.1, 0.24)); } }
  star() { const q = NOTE([81, 86, 88, 93][Math.floor(Math.random() * 4)]); this.s.tone('sine', q, q * 1.005, 1.6, 0.008); this.s.tone('sine', q * 1.5, q * 1.5, 1.2, 0.004, 0.2); }
  box() { const set = [79, 83, 86, 88, 91], n = 4 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const q = NOTE(set[Math.floor(Math.random() * 5)]); this.s.tone('triangle', q, q, 0.5, 0.008, i * 0.24); this.s.tone('sine', q * 3, q * 3, 0.18, 0.002, i * 0.24); } }
  /** from further off: an owl, a pipe, a ship's bell, thunder, a siren, a drum, a comet, a page */
  far(z) {
    const s = this.s;
    if (z === FOREST) { for (const [d, l] of [[0, 0.16], [0.24, 0.16], [0.5, 0.5]]) s.tone('sine', 420, 380, l, 0.016, d); } else if (z === APPLE) { [74, 76, 77, 76, 74, 69].forEach((n, i) => s.tone('sine', NOTE(n), NOTE(n), 0.34, 0.012, i * 0.27)); } else if (z === SEA) { for (const d of [0, 0.34]) { s.tone('sine', 880, 880, 1.3, 0.014, d); s.tone('sine', 2210, 2210, 0.6, 0.005, d); } } else if (z === INK) { s.noiseHit(120, 0.5, 2.4, 0.16); s.noiseHit(210, 0.6, 1.3, 0.06, 0.4); } else if (z === COMIC) { for (let i = 0; i < 3; i++) s.tone('sine', 620, 900, 0.5, 0.006, i * 0.55); } else if (z === ORIGAMI) { for (const d of [0, 0.5, 0.8]) { s.tone('sine', 130, 90, 0.4, 0.05, d); s.noiseHit(300, 1, 0.1, 0.03, d); } } else if (z === SPACE) s.tone('sine', 1800, 500, 1.8, 0.008); else s.noiseHit(1900, 0.7, 0.5, 0.05);
  }

  // ---- what the hero does
  grab() { const s = this.s; if (!s.ctx) return; s.noiseHit(1400, 1, 0.16, 0.12); s.tone('triangle', 250, 190, 0.16, 0.05); }
  whoosh() { const s = this.s; if (!s.ctx) return; s.noiseHit(1100, 0.6, 0.45, 0.15); s.tone('sine', 320, 640, 0.28, 0.035); }
  zipOn() { const s = this.s; if (!s.ctx) return; s.noiseHit(2600, 1.2, 0.12, 0.16); s.noiseHit(1300, 0.7, 0.5, 0.12, 0.08); s.tone('sine', 260, 520, 0.4, 0.04, 0.05); }
  zipOff(end) { const s = this.s; if (!s.ctx) return; if (end) { s.noiseHit(1500, 0.9, 0.2, 0.18); s.tone('triangle', 300, 190, 0.14, 0.05); } else this.whoosh(); }
  /** a pad throws the hero up */
  thrown(zone) {
    const s = this.s; if (!s.ctx) return;
    s.tone('triangle', 180, 560, 0.16, 0.09); s.tone('sine', 560, 400, 0.4, 0.035, 0.1); s.noiseHit(zone === COMIC ? 700 : 1700, 1, 0.1, 0.18);
    if (zone === COMIC) { s.noiseHit(260, 0.7, 0.3, 0.24); s.tone('square', 220, 60, 0.2, 0.03); } else if (zone === SEA) s.noiseHit(1400, 0.5, 0.7, 0.12, 0.05); else if (zone === SPACE) s.tone('sine', 700, 1900, 0.5, 0.03, 0.06);
  }
  /** a strip of paper folds out: leaf by leaf, and lies */
  topple(down) { const s = this.s; if (!s.ctx) return; if (!down) for (let i = 0; i < 9; i++) { s.noiseHit(1500 + i * 130, 1.4, 0.07, 0.13, i * 0.085); s.tone('triangle', 260 + i * 34, 300 + i * 34, 0.05, 0.014, i * 0.085); } else { s.noiseHit(700, 0.7, 0.16, 0.22); s.tone('sine', 190, 110, 0.18, 0.07); } }
  monkey() { this.whoosh(); }
  /** a lost letter: three notes of an old music box */
  idol() { const s = this.s; if (!s.ctx) return; [79, 86, 91, 95].forEach((n, i) => { s.tone('triangle', NOTE(n), NOTE(n), 0.2 + i * 0.2, 0.045, i * 0.085); s.tone('sine', NOTE(n) * 3, NOTE(n) * 3, 0.14, 0.01, i * 0.085); }); }
}
