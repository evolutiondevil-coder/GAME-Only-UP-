// THE NIGHT FAIR: its sounds, synthesised on the shared Sound:
//   • what one hears about: the night wind and the hum of the lamps, corn that
//     pops, a barrel organ from afar, bells and the bleeps of the machines,
//     bumping cars, an owl and what else haunts, a laughing box, water, the
//     clatter of the great coaster, fireworks over the last place;
//   • what the rides do near the hero: cars on their rails, boats that swing;
//   • what he does: a pad that throws, a rope, a wire, a golden ticket.
import { FAIR, ZONES, S_END, fairZoneAt, GATE, SWEET, CAROUSEL, GAMES, BUMPER, GHOST, FUN, SPLASH, COASTER, WHEEL } from './fairConfig.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), any = (a) => a[Math.floor(Math.random() * a.length)];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const inside = (s, a, b, w = 20) => smooth(a - w, a + w, s) * (1 - smooth(b - w, b + w, s));
const at = (s, k) => inside(s, k ? ZONES[k].s0 : -500, k < WHEEL ? ZONES[k + 1].s0 : S_END + 500);

export class FairAudio {
  constructor(sound, level) {
    this.s = sound; this.level = level; this.ready = false; this.hint = -1; this.t = 0;
    this.next = { small: 2, far: 9, tick: 1, works: 1 }; const c = level.colliders, f = level.features;
    this.cars = f.tracks.flatMap((t) => t.ids.map((i) => c[i])); this.ships = f.turns.map((t) => c[t.id]); this.last = new Map();
  }
  init() {
    const s = this.s, ctx = s.ctx;
    this.humG = s.loop('lowpass', 210, 0.5).g;                           // the lamps, the engines somewhere under it all
    const wind = s.loop('bandpass', 420, 0.7); this.windG = wind.g;
    const wl = ctx.createOscillator(), wg = ctx.createGain(); wl.frequency.value = 0.06; wg.gain.value = 170; wl.connect(wg).connect(wind.fl.frequency); wl.start();
    const water = s.loop('lowpass', 900, 0.5); this.waterG = water.g; this.sprayG = s.loop('highpass', 2600, 0.4).g;
    const ride = s.loop('bandpass', 320, 1.1); this.rideG = ride.g; this.rideF = ride.fl;
    const swing = s.loop('bandpass', 520, 0.7); this.shipG = swing.g; this.shipF = swing.fl;
    const zip = s.loop('bandpass', 1200, 1.5); this.zipG = zip.g; this.zipF = zip.fl;
    this.swG = s.loop('bandpass', 620, 0.6).g;
    this.ready = true;
  }
  every(key, dt, lo, hi) { this.next[key] -= dt; if (this.next[key] > 0) return false; this.next[key] = rnd(lo, hi); return true; }
  /** how near and how fast the loudest of these is */
  loud(list, f, dt, far) { let n = 0, v = 0; for (const c of list) { const p = this.last.get(c.id), d = Math.hypot(c.x - f.x, c.y - f.y, c.z - f.z), q = p ? Math.hypot(c.x - p[0], c.y - p[1], c.z - p[2]) / Math.max(dt, 1e-3) : 0; this.last.set(c.id, [c.x, c.y, c.z]); const k = Math.max(0, 1 - d / far); if (q < 30 && k * q > n * v) { n = k; v = q; } } return [n, v]; }

  update(dt, f, on, hold) {
    const s = this.s;
    if (!s.ctx) return;
    if (!this.ready) this.init();
    this.t += dt;
    const amb = s.ambOn ? on : 0, fx = s.sfxOn ? on : 0, pr = this.level.course.project(f.x, f.z, this.hint); this.hint = pr.i;
    const S = pr.s, z = fairZoneAt(S), t = this.t;
    s.glide(this.humG.gain, amb * (0.035 + 0.05 * at(S, BUMPER) + 0.03 * at(S, COASTER)), 1);
    s.glide(this.windG.gain, amb * (0.014 + 0.05 * at(S, GHOST) + 0.02 * at(S, WHEEL)), 1);
    const w = 0.5 + 0.5 * Math.sin(t * 0.7); s.glide(this.waterG.gain, amb * at(S, SPLASH) * (0.07 + 0.05 * w), 0.4); s.glide(this.sprayG.gain, amb * at(S, SPLASH) * (0.008 + 0.01 * (1 - w)), 0.4);
    const [n1, v1] = this.loud(this.cars, f, dt, 34), [n2, v2] = this.loud(this.ships, f, dt, 26);
    s.glide(this.rideG.gain, fx * n1 * Math.min(1, v1 / 7) * 0.3, 0.12); s.glide(this.rideF.frequency, 240 + 60 * v1, 0.15);
    s.glide(this.shipG.gain, fx * n2 * Math.min(1, v2 / 9) * 0.2, 0.15); s.glide(this.shipF.frequency, 300 + 50 * v2, 0.15);
    if (fx > 0 && n1 * v1 > 1.2) { this.next.tick -= dt * v1 / 5; if (this.next.tick <= 0) { this.next.tick = 0.19; s.noiseHit(1900, 3, 0.03, 0.035 * n1); } }
    const zip = hold && hold.kind === 'zip' ? Math.min(1, hold.v / FAIR.ZIP.VMAX) : 0;
    s.glide(this.zipG.gain, fx * zip * 0.13, 0.12); if (zip) s.glide(this.zipF.frequency, 700 + zip * 1100, 0.1);
    s.glide(this.swG.gain, fx * (hold && hold.kind === 'swing' ? Math.min(1, Math.abs(hold.w * hold.R) / 10) : 0) * 0.12, 0.1);
    if (amb <= 0) return;
    if (z === WHEEL && this.every('works', dt, 1.1, 3.2)) this.works();
    if (this.every('far', dt, 13, 30)) this.far(z);
    if (!this.every('small', dt, 2.4, 7)) return;
    [() => this.bell(), () => this.corn(), () => this.organ(), () => this.bleeps(), () => this.bump(), () => this.haunt(), () => this.laugh(), () => this.drops(), () => this.brake(), () => this.bell()][z]();
  }
  // ---- what one hears about
  bell() { const q = NOTE(any([84, 86, 88, 91])); for (let i = 0; i < 3; i++) this.s.tone('sine', q * 1.5, q * 1.5, 0.5, 0.006, i * 0.12); }
  corn() { for (let i = 0; i < 9; i++) this.s.noiseHit(rnd(1500, 2800), 2.4, 0.03, rnd(0.012, 0.03), i * rnd(0.05, 0.16)); }
  organ(k = 1) { const s = this.s, m = any([[76, 79, 84, 79], [72, 76, 79, 76], [77, 81, 84, 81]]); [48, 60, 60].forEach((n, i) => s.tone('square', NOTE(n), NOTE(n), 0.18, 0.004 * k, i * 0.22)); m.forEach((n, i) => { s.tone('square', NOTE(n), NOTE(n), 0.2, 0.005 * k, i * 0.22); s.tone('triangle', NOTE(n + 12), NOTE(n + 12), 0.2, 0.005 * k, i * 0.22); }); }
  bleeps() { const s = this.s, b = NOTE(any([72, 74, 77])), n = 3 + Math.floor(Math.random() * 5), up = Math.random() < 0.6 ? 1 : -1; for (let i = 0; i < n; i++) { const q = b * Math.pow(2, (up * i * 4) / 12); s.tone('square', q, q, 0.07, 0.006, i * 0.08); } }
  bump() { const s = this.s; s.noiseHit(200, 0.8, 0.16, 0.07); s.tone('sine', 120, 60, 0.16, 0.04); if (Math.random() < 0.5) for (const d of [0, 0.2]) s.tone('sawtooth', 340, 330, 0.13, 0.008, 0.5 + d); }
  haunt() { const s = this.s, k = Math.random(); if (k < 0.35) for (const [d, l] of [[0, 0.18], [0.3, 0.7]]) s.tone('sine', 440, 380, l, 0.018, d); else if (k < 0.7) { s.tone('sine', 300, 620, 1.1, 0.012); s.tone('sine', 306, 540, 1.2, 0.01, 0.12); } else { s.tone('sawtooth', 90, 130, 0.9, 0.008); s.noiseHit(500, 6, 0.8, 0.02); } }
  laugh() { const s = this.s, n = 5 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) s.tone('sawtooth', 420 - i * 22, 330 - i * 20, 0.1, 0.007, i * 0.15); }
  drops() { const s = this.s; for (let i = 0; i < 4; i++) { const q = rnd(500, 1100); s.tone('sine', q, q * 1.8, 0.07, 0.012, i * rnd(0.08, 0.24)); } if (Math.random() < 0.3) { s.tone('square', 620, 560, 0.09, 0.012, 0.6); s.tone('square', 640, 540, 0.11, 0.012, 0.78); } }
  brake() { const s = this.s; s.noiseHit(3000, 0.5, 0.7, 0.03); for (let i = 0; i < 8; i++) s.noiseHit(1500, 3, 0.03, 0.018, 0.5 + i * 0.09); }
  works() { const s = this.s, k = rnd(0.4, 1); s.tone('sine', 700, 1700, 0.7, 0.006 * k); s.noiseHit(150, 0.6, 0.5, 0.12 * k, 0.85); s.tone('sine', 90, 40, 0.4, 0.05 * k, 0.85); for (let i = 0; i < 8; i++) s.noiseHit(rnd(2500, 4200), 2, 0.05, 0.014 * k, 1.1 + i * rnd(0.04, 0.11)); }
  /** from further off: the organ, a horn, a train that howls, a crowd that is not there */
  far(z) {
    const s = this.s;
    if (z === GHOST) { s.tone('sawtooth', 660, 640, 0.9, 0.006); s.tone('sawtooth', 550, 535, 0.9, 0.006); } else if (z === COASTER || z === BUMPER) { for (const q of [392, 494, 587]) s.tone('sawtooth', q, q * 0.99, 0.8, 0.004); } else if (z === WHEEL) this.bell(); else if (z === GATE || z === SWEET || z === CAROUSEL || z === FUN || z === GAMES) this.organ(0.7); else s.noiseHit(700, 0.5, 1.4, 0.03);
  }

  // ---- what the hero does
  grab() { const s = this.s; if (!s.ctx) return; s.noiseHit(1300, 1, 0.16, 0.12); s.tone('triangle', 240, 190, 0.16, 0.05); }
  whoosh() { const s = this.s; if (!s.ctx) return; s.noiseHit(1100, 0.6, 0.45, 0.15); s.tone('sine', 320, 640, 0.28, 0.035); }
  zipOn() { const s = this.s; if (!s.ctx) return; s.noiseHit(3000, 1.6, 0.08, 0.16); s.noiseHit(1400, 0.8, 0.5, 0.12, 0.06); s.tone('triangle', 260, 520, 0.4, 0.04, 0.05); }
  zipOff(end) { const s = this.s; if (!s.ctx) return; if (end) { s.noiseHit(1500, 0.9, 0.2, 0.18); s.tone('triangle', 300, 190, 0.14, 0.05); } else this.whoosh(); }
  /** a pad throws the hero up: a boom of a cannon, a spring, a splash */
  thrown(zone) {
    const s = this.s; if (!s.ctx) return;
    if (zone === GAMES || zone === FUN || zone === SWEET) { s.tone('triangle', 170, 620, 0.2, 0.09); s.tone('triangle', 620, 380, 0.3, 0.035, 0.16); } else { s.noiseHit(170, 0.7, 0.4, 0.34); s.tone('sine', 140, 44, 0.35, 0.12); s.noiseHit(1500, 0.6, 0.4, 0.1, 0.04); }
    if (zone === SPLASH) s.noiseHit(1500, 0.5, 0.7, 0.14, 0.05); s.tone('sine', 500, 1100, 0.45, 0.03, 0.08);
  }
  /** what falls over with a creak, and lies */
  topple(down) { const s = this.s; if (!s.ctx) return; if (!down) { for (let i = 0; i < 6; i++) s.tone('sawtooth', 130 + i * 16, 120 + i * 18, 0.09, 0.012, i * 0.12); s.noiseHit(900, 0.8, 0.8, 0.08); } else { s.noiseHit(260, 0.7, 0.3, 0.34); s.tone('sine', 110, 50, 0.25, 0.09); s.tone('sine', 1320, 1320, 0.8, 0.03, 0.04); } }
  monkey() { this.whoosh(); }
  /** a golden ticket: a fanfare of three bells */
  idol() { const s = this.s; if (!s.ctx) return; [76, 81, 85, 88].forEach((n, i) => { s.tone('triangle', NOTE(n), NOTE(n), 0.18 + i * 0.18, 0.05, i * 0.08); s.tone('sine', NOTE(n + 12), NOTE(n + 12), 0.3, 0.018, i * 0.08); }); }
}
