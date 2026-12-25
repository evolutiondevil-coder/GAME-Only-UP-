// THE SPACE STATION: its sounds, synthesised on the shared Sound:
//   • what one hears about: the air that is pumped round, the hum of the deck
//     under tension, a call over the loudspeakers, cups and a cat, drops and
//     bees that are not there, flasks that boil, metal arms, the great ring,
//     the reactor's heart, keys and calls from far off;
//   • outside there is no air: all of it goes away, and one hears his own
//     breath in the helmet, and the radio;
//   • what moves near the hero, the doors, and what he does himself.
import { STATION, ZONES, S_END, OUT, stationZoneAt, HANGAR, LIVING, GREEN, LAB, SPACE, ROBOT, RING, REACTOR, CONTROL, MAST } from './stationConfig.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), any = (a) => a[Math.floor(Math.random() * a.length)];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const inside = (s, a, b, w = 14) => smooth(a - w, a + w, s) * (1 - smooth(b - w, b + w, s));
const at = (s, k) => inside(s, k ? ZONES[k].s0 : -500, k < MAST ? ZONES[k + 1].s0 : S_END + 500);

export class StationAudio {
  constructor(sound, level, world) {
    this.s = sound; this.level = level; this.ready = false; this.hint = -1; this.t = 0;
    this.next = { small: 2, far: 7, tick: 1, breath: 1, spark: 1 }; const c = level.colliders, f = level.features;
    this.cars = (f.tracks || []).flatMap((t) => t.ids.map((i) => c[i])); this.arms = (f.turns || []).map((t) => c[t.id]); this.last = new Map();
    if (world) world.onDoor = () => this.door();
  }
  init() {
    const s = this.s, ctx = s.ctx;
    const air = s.loop('bandpass', 380, 0.6); this.airG = air.g;                             // the air that is pumped round
    this.humG = s.loop('lowpass', 130, 0.7).g;                                              // the deck
    const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = 0.09; g.gain.value = 120; l.connect(g).connect(air.fl.frequency); l.start();
    const core = s.loop('lowpass', 240, 1.2); this.coreG = core.g; this.coreF = core.fl;      // the reactor
    const breath = s.loop('bandpass', 900, 0.9); this.breathG = breath.g; this.breathF = breath.fl;
    const ride = s.loop('bandpass', 300, 1.4); this.rideG = ride.g; this.rideF = ride.fl;
    const arm = s.loop('bandpass', 640, 1.1); this.armG = arm.g; this.armF = arm.fl;
    const zip = s.loop('bandpass', 900, 1.6); this.zipG = zip.g; this.zipF = zip.fl;
    this.swG = s.loop('bandpass', 560, 0.6).g;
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
    const S = pr.s, z = stationZoneAt(S), t = this.t, out = Math.max(at(S, SPACE), at(S, MAST)), air = 1 - out;
    s.glide(this.airG.gain, amb * air * (0.035 + 0.02 * at(S, LIVING) + 0.02 * at(S, CONTROL)), 0.8);
    s.glide(this.humG.gain, amb * (air * (0.055 + 0.03 * at(S, ROBOT) + 0.03 * at(S, RING)) + 0.02 * out), 0.8);
    const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 2.4), 3); s.glide(this.coreG.gain, amb * at(S, REACTOR) * (0.05 + 0.13 * beat), 0.12); s.glide(this.coreF.frequency, 160 + 160 * beat, 0.12);
    // the breath in the helmet: in, and slowly out
    const b = (t % 4.4) / 4.4, inn = b < 0.36 ? Math.sin((b / 0.36) * Math.PI) : 0, ex = b > 0.44 && b < 0.92 ? Math.sin(((b - 0.44) / 0.48) * Math.PI) : 0; s.glide(this.breathG.gain, amb * out * (0.055 * inn + 0.075 * ex), 0.08); s.glide(this.breathF.frequency, inn > 0 ? 1250 : 620, 0.1);
    const [n1, v1] = this.loud(this.cars, f, dt, 30), [n2, v2] = this.loud(this.arms, f, dt, 26), hush = 1 - 0.75 * out;
    s.glide(this.rideG.gain, fx * hush * n1 * Math.min(1, v1 / 7) * 0.2, 0.12); s.glide(this.rideF.frequency, 260 + 70 * v1, 0.15);
    s.glide(this.armG.gain, fx * hush * n2 * Math.min(1, v2 / 9) * 0.12, 0.15); s.glide(this.armF.frequency, 480 + 60 * v2, 0.15);
    const zip = hold && hold.kind === 'zip' ? Math.min(1, hold.v / STATION.ZIP.VMAX) : 0;
    s.glide(this.zipG.gain, fx * zip * 0.13, 0.12); if (zip) s.glide(this.zipF.frequency, 500 + zip * 1200, 0.1);
    s.glide(this.swG.gain, fx * (hold && hold.kind === 'swing' ? Math.min(1, Math.abs(hold.w * hold.R) / 10) : 0) * 0.11, 0.1);
    if (amb <= 0) return;
    // the floor spits when one is low over it
    if (air > 0.5 && this.every('spark', dt, 1.6, 5)) { const h = f.y - this.level.course.W(S); if (h < 7) this.spark(0.4 + 0.6 * (1 - h / 7)); }
    if (this.every('far', dt, 12, 28)) this.far(z);
    if (!this.every('small', dt, 2.6, 7.5)) return;
    [() => this.clank(), () => this.home(), () => this.drops(), () => this.bubbles(), () => this.radio(), () => this.servo(), () => this.ring(), () => this.steam(), () => this.keys(), () => this.stars()][z]();
  }
  // ---- what one hears about
  spark(k = 1) { const s = this.s, n = 3 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) s.noiseHit(rnd(2600, 5200), 2.2, 0.025, 0.03 * k * rnd(0.4, 1), i * rnd(0.02, 0.07)); s.tone('sawtooth', 100, 98, 0.16, 0.012 * k); }
  clank() { const s = this.s, k = Math.random(); if (k < 0.5) { s.noiseHit(900, 5, 0.3, 0.035); s.tone('triangle', 330, 322, 0.6, 0.012); s.tone('sine', 847, 840, 0.5, 0.006); } else { for (let i = 0; i < 4; i++) s.noiseHit(1700, 4, 0.05, 0.02, i * 0.11); s.tone('sine', 90, 60, 0.4, 0.03, 0.4); } }
  home() { const s = this.s, k = Math.random(); if (k < 0.34) { s.tone('triangle', 700, 940, 0.16, 0.014); s.tone('triangle', 930, 560, 0.34, 0.014, 0.15); } else if (k < 0.67) for (let i = 0; i < 3; i++) { const q = rnd(2100, 2900); s.tone('sine', q, q, 0.14, 0.007, i * rnd(0.08, 0.24)); } else { s.noiseHit(1500, 0.8, 1.1, 0.018); for (let i = 0; i < 5; i++) { const q = rnd(260, 480); s.tone('sine', q, q * 1.5, 0.08, 0.008, 0.2 + i * 0.13); } } }
  drops() { const s = this.s; if (Math.random() < 0.6) for (let i = 0; i < 4; i++) { const q = rnd(700, 1500); s.tone('sine', q, q * 1.7, 0.06, 0.012, i * rnd(0.12, 0.34)); } else { s.tone('sawtooth', 214, 232, 0.9, 0.004); s.tone('sawtooth', 221, 206, 0.8, 0.004, 0.3); } }
  bubbles() { const s = this.s; for (let i = 0; i < 7; i++) { const q = rnd(300, 900); s.tone('sine', q, q * 2, 0.06, 0.012, i * rnd(0.05, 0.13)); } if (Math.random() < 0.4) for (const d of [0, 0.16]) s.tone('sine', 1760, 1760, 0.09, 0.008, 0.9 + d); }
  radio() { const s = this.s; s.noiseHit(1700, 1.4, 0.06, 0.04); const n = 4 + Math.floor(Math.random() * 6); for (let i = 0; i < n; i++) { const q = rnd(420, 720); s.tone('square', q, q * rnd(0.85, 1.15), rnd(0.05, 0.12), 0.005, 0.1 + i * 0.12); } s.tone('sine', 2475, 2475, 0.2, 0.009, 0.2 + n * 0.12); }
  servo() { const s = this.s, a = rnd(180, 320); s.tone('sawtooth', a, a * 1.6, 0.3, 0.008); s.tone('sawtooth', a * 1.6, a * 1.1, 0.2, 0.007, 0.34); s.noiseHit(1200, 2, 0.06, 0.04, 0.56); if (Math.random() < 0.5) for (const m of any([[79, 84], [84, 79, 86], [76, 76, 83]])) s.tone('square', NOTE(m), NOTE(m), 0.08, 0.006, 0.8 + rnd(0, 0.3)); }
  ring() { const s = this.s, q = NOTE(any([40, 43, 47])); s.tone('sine', q, q * 1.03, 2.2, 0.022); s.tone('triangle', q * 3, q * 3.06, 1.8, 0.004, 0.1); }
  steam() { const s = this.s; s.noiseHit(2600, 0.6, rnd(0.5, 1.1), 0.035); if (Math.random() < 0.4) for (const d of [0, 0.42]) { s.tone('sawtooth', 520, 520, 0.28, 0.006, 0.7 + d); } }
  keys() { const s = this.s, n = 5 + Math.floor(Math.random() * 7); for (let i = 0; i < n; i++) s.noiseHit(rnd(2400, 3600), 3, 0.02, 0.014, i * rnd(0.05, 0.13)); if (Math.random() < 0.5) for (const [m, d] of [[88, 0], [91, 0.1]]) s.tone('sine', NOTE(m), NOTE(m), 0.12, 0.008, n * 0.1 + d); }
  stars() { const s = this.s, b = any([[76, 83, 88], [73, 80, 85], [71, 78, 83]]); b.forEach((m, i) => s.tone('sine', NOTE(m), NOTE(m), 1.6, 0.007, i * 0.3)); }
  /** from further off: a call over the loudspeakers, a wave that passes, a thud in the hull */
  far(z) {
    const s = this.s; if (OUT.has(z)) { this.radio(); return; }
    if (z === RING || z === REACTOR || Math.random() < 0.35) { s.noiseHit(120, 0.7, 0.9, 0.09); s.tone('sine', 62, 44, 1.0, 0.04); return; }
    for (const [m, d] of [[79, 0], [76, 0.28], [72, 0.56]]) s.tone('sine', NOTE(m), NOTE(m), 0.5, 0.011, d); if (z === HANGAR || z === GREEN || z === LAB || z === CONTROL || z === LIVING || z === ROBOT) { const n = 6 + Math.floor(Math.random() * 6); for (let i = 0; i < n; i++) { const q = rnd(300, 520); s.tone('triangle', q, q * rnd(0.86, 1.16), 0.09, 0.006, 1.1 + i * 0.13); } }
  }
  /** a round door slides open */
  door() { const s = this.s; if (!s.ctx || !s.sfxOn) return; s.noiseHit(1900, 0.6, 0.7, 0.13); s.tone('sine', 130, 210, 0.75, 0.05); s.noiseHit(320, 1.2, 0.18, 0.2, 0.78); for (const [m, d] of [[79, 0], [84, 0.12]]) s.tone('sine', NOTE(m), NOTE(m), 0.16, 0.02, d); }

  // ---- what the hero does
  grab() { const s = this.s; if (!s.ctx) return; s.noiseHit(1500, 1.2, 0.12, 0.12); s.tone('triangle', 320, 250, 0.14, 0.045); }
  whoosh() { const s = this.s; if (!s.ctx) return; s.noiseHit(1000, 0.6, 0.45, 0.14); s.tone('sine', 300, 700, 0.3, 0.035); }
  zipOn() { const s = this.s; if (!s.ctx) return; s.tone('sawtooth', 160, 620, 0.35, 0.02); s.noiseHit(1500, 0.9, 0.5, 0.12, 0.05); s.tone('triangle', 300, 760, 0.4, 0.04, 0.05); }
  zipOff(end) { const s = this.s; if (!s.ctx) return; if (end) { s.tone('sawtooth', 520, 140, 0.3, 0.016); s.noiseHit(1300, 0.9, 0.2, 0.16); } else this.whoosh(); }
  /** a pad throws the hero up */
  thrown(zone) {
    const s = this.s; if (!s.ctx) return;
    s.tone('sawtooth', 90, 520, 0.3, 0.03); s.noiseHit(260, 0.7, 0.35, 0.26); s.tone('sine', 130, 48, 0.3, 0.1); s.tone('sine', 420, 1300, 0.5, 0.035, 0.05); if (zone === GREEN || zone === LIVING) s.tone('triangle', 200, 660, 0.25, 0.07); if (zone === REACTOR) s.noiseHit(1800, 0.5, 0.6, 0.12, 0.05);
  }
  /** a panel tips over and lies across the gap */
  topple(down) { const s = this.s; if (!s.ctx) return; if (!down) { for (let i = 0; i < 5; i++) s.noiseHit(1500, 4, 0.05, 0.03, i * 0.1); s.tone('sawtooth', 210, 120, 0.8, 0.014); s.noiseHit(700, 0.8, 0.7, 0.07); } else { s.noiseHit(300, 0.9, 0.35, 0.34); s.tone('sine', 120, 52, 0.28, 0.1); s.tone('triangle', 415, 405, 0.7, 0.03, 0.02); } }
  monkey() { this.whoosh(); }
  /** an energy cell: it charges up and rings */
  idol() { const s = this.s; if (!s.ctx) return; s.tone('sine', 240, 1300, 0.32, 0.035); [76, 80, 83, 88].forEach((n, i) => { s.tone('triangle', NOTE(n), NOTE(n), 0.2 + i * 0.16, 0.045, 0.14 + i * 0.07); s.tone('sine', NOTE(n + 12), NOTE(n + 12), 0.3, 0.016, 0.14 + i * 0.07); }); }
}
void HANGAR;
