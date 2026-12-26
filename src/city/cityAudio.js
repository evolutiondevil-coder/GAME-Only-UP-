// THE CITY: its sounds, synthesised on the shared Sound:
//   • what one hears about: birds and a bicycle bell in the park, cars that
//     pass and their horns, a tune out of a café, trains and doors under the
//     ground, an echo in the garage, hammers and a digger, gulls and a ship's
//     horn, a crowd that sings, steps in the museum, a call at the airport and
//     what takes off, the wind over the roofs and a siren far below;
//   • by night crickets sing instead of the birds, and all of it is quieter;
//   • what moves near the hero, and what he does himself.
import { CITY, ZONES, S_END, cityZoneAt, PARK, STREET, METRO, CROSS, GARAGE, BUILD, HARBOR, STADIUM, MUSEUM, AIRPORT, ROOFS, ZENITH } from './cityConfig.js';
import { LOOKS } from './cityKit.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12), rnd = (a, b) => a + Math.random() * (b - a), any = (a) => a[Math.floor(Math.random() * a.length)];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const inside = (s, a, b, w = 18) => smooth(a - w, a + w, s) * (1 - smooth(b - w, b + w, s));
const at = (s, k) => inside(s, k ? ZONES[k].s0 : -500, k < ZENITH ? ZONES[k + 1].s0 : S_END + 500);

export class CityAudio {
  constructor(sound, level, world) {
    this.s = sound; this.level = level; this.world = world; this.ready = false; this.hint = -1; this.t = 0; this.night = LOOKS.neon;
    this.next = { small: 2, far: 9, tick: 1, works: 1, pass: 3, song: 5 }; const c = level.colliders, f = level.features;
    this.cars = (f.tracks || []).flatMap((t) => t.ids.map((i) => c[i])); this.arms = [...(f.turns || []), ...(f.lifts || [])].map((t) => c[t.id]).filter(Boolean); this.last = new Map();
  }
  init() {
    const s = this.s, ctx = s.ctx;
    this.roadG = s.loop('lowpass', 230, 0.6).g;                                              // the traffic, far and near
    const pass = s.loop('bandpass', 520, 0.6); this.passG = pass.g; this.passF = pass.fl;     // a car that goes by
    const wind = s.loop('bandpass', 420, 0.6); this.windG = wind.g;
    const l = ctx.createOscillator(), g = ctx.createGain(); l.frequency.value = 0.07; g.gain.value = 180; l.connect(g).connect(wind.fl.frequency); l.start();
    this.leafG = s.loop('highpass', 2600, 0.4).g;                                            // leaves; a sprinkler
    this.seaG = s.loop('lowpass', 620, 0.5).g;
    const crowd = s.loop('bandpass', 720, 0.55); this.crowdG = crowd.g; this.crowdF = crowd.fl;
    const train = s.loop('bandpass', 260, 0.9); this.trainG = train.g; this.trainF = train.fl;
    this.hallG = s.loop('lowpass', 170, 0.6).g;                                              // the air in the garage, the lamps under the ground
    const jet = s.loop('bandpass', 900, 0.5); this.jetG = jet.g; this.jetF = jet.fl;
    const ride = s.loop('bandpass', 320, 1.2); this.rideG = ride.g; this.rideF = ride.fl;
    const zip = s.loop('bandpass', 1100, 1.5); this.zipG = zip.g; this.zipF = zip.fl;
    this.swG = s.loop('bandpass', 600, 0.6).g;
    this.pass = null; this.jet = null; this.ready = true;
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
    const S = pr.s, z = cityZoneAt(S), t = this.t, hush = this.night ? 0.6 : 1, open = 1 - Math.max(at(S, METRO), at(S, MUSEUM)), swell = 0.5 + 0.5 * Math.sin(t * 0.55) * Math.sin(t * 0.17 + 1);
    s.glide(this.roadG.gain, amb * hush * open * (0.03 + 0.08 * at(S, STREET) + 0.11 * at(S, CROSS) + 0.03 * at(S, GARAGE) + 0.04 * at(S, ROOFS) + 0.03 * at(S, ZENITH)), 1);
    s.glide(this.windG.gain, amb * open * (0.01 + 0.03 * at(S, BUILD) + 0.025 * at(S, HARBOR) + 0.025 * at(S, AIRPORT) + 0.05 * at(S, ROOFS) + 0.06 * at(S, ZENITH)), 1);
    s.glide(this.leafG.gain, amb * at(S, PARK) * (0.004 + 0.006 * swell), 0.8);
    s.glide(this.seaG.gain, amb * at(S, HARBOR) * (0.05 + 0.07 * swell), 0.8);
    s.glide(this.crowdG.gain, amb * at(S, STADIUM) * (0.05 + 0.05 * swell + (this.cheer > 0 ? 0.13 * Math.min(1, this.cheer) : 0)), 0.35); s.glide(this.crowdF.frequency, 640 + 260 * swell, 0.8); if (this.cheer > 0) this.cheer -= dt * 0.45;
    s.glide(this.hallG.gain, amb * (0.09 * at(S, METRO) + 0.1 * at(S, GARAGE) + 0.03 * at(S, MUSEUM)), 1);
    // a car that goes by, from one ear's worth of near to the other
    if (!this.pass && this.every('pass', dt, z === CROSS ? 1.6 : 3, z === CROSS ? 5 : 8)) this.pass = { t: 0, T: rnd(1.6, 2.8), k: rnd(0.5, 1) };
    let pv = 0; if (this.pass) { this.pass.t += dt / this.pass.T; if (this.pass.t >= 1) this.pass = null; else { pv = Math.pow(Math.sin(this.pass.t * Math.PI), 2) * this.pass.k; s.glide(this.passF.frequency, 760 - 380 * smooth(0.3, 0.7, this.pass.t), 0.1); } }
    s.glide(this.passG.gain, amb * hush * pv * (0.09 * at(S, STREET) + 0.1 * at(S, CROSS)), 0.12);
    // a train: from where the world has it
    let tn = 0; if (z === METRO && this.world && this.world.trains) for (const q of this.world.trains) tn = Math.max(tn, Math.max(0, 1 - Math.abs(q - S) / 110));
    s.glide(this.trainG.gain, amb * tn * tn * 0.32, 0.15); s.glide(this.trainF.frequency, 200 + 160 * tn, 0.2);
    if (amb > 0 && tn > 0.35) { this.next.tick -= dt; if (this.next.tick <= 0) { const two = this.two = !this.two; this.next.tick = two ? 0.11 : 0.42; s.noiseHit(260, 1.6, 0.07, 0.07 * tn); } }
    // one that takes off, and is gone
    if (!this.jet && z === AIRPORT && this.every('works', dt, 14, 26)) this.jet = { t: 0 };
    let jv = 0; if (this.jet) { this.jet.t += dt / 9; if (this.jet.t >= 1) this.jet = null; else { jv = Math.sin(Math.pow(this.jet.t, 0.6) * Math.PI); s.glide(this.jetF.frequency, 500 + 900 * jv, 0.3); } }
    s.glide(this.jetG.gain, amb * at(S, AIRPORT) * jv * 0.12, 0.3);
    const [n1, v1] = this.loud(this.cars, f, dt, 32), [n2, v2] = this.loud(this.arms, f, dt, 26);
    const rn = n1 * v1 > n2 * v2 ? n1 : n2, rv = Math.max(n1 ? v1 : 0, n2 ? v2 : 0); s.glide(this.rideG.gain, fx * rn * Math.min(1, rv / 7) * 0.2, 0.12); s.glide(this.rideF.frequency, 240 + 60 * rv, 0.15);
    const zip = hold && hold.kind === 'zip' ? Math.min(1, hold.v / CITY.ZIP.VMAX) : 0;
    s.glide(this.zipG.gain, fx * zip * 0.13, 0.12); if (zip) s.glide(this.zipF.frequency, 650 + zip * 1150, 0.1);
    s.glide(this.swG.gain, fx * (hold && hold.kind === 'swing' ? Math.min(1, Math.abs(hold.w * hold.R) / 10) : 0) * 0.11, 0.1);
    if (amb <= 0) return;
    if (z === ZENITH && S > S_END - 170 && this.every('song', dt, 1.2, 3.4)) this.works();
    if (this.every('far', dt, 13, 30)) this.far(z);
    if (!this.every('small', dt, z === PARK || z === HARBOR ? 1.8 : 2.6, z === MUSEUM ? 6 : 7)) return;
    [() => this.park(), () => this.street(), () => this.metro(), () => this.crossing(), () => this.garage(), () => this.build(), () => this.gulls(), () => this.stadium(), () => this.museum(), () => this.airport(), () => this.roofs(), () => this.roofs()][z]();
  }
  // ---- what one hears about
  bird() { const s = this.s, b = rnd(2100, 3300), n = 2 + Math.floor(Math.random() * 4), k = rnd(0.004, 0.011); for (let i = 0; i < n; i++) s.tone('sine', b * rnd(0.92, 1.1), b * rnd(1.05, 1.3), rnd(0.05, 0.11), k, i * rnd(0.09, 0.16)); }
  cricket() { const s = this.s, q = rnd(3900, 4500); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) s.tone('sine', q, q, 0.025, 0.005, j * 0.34 + i * 0.045); }
  bike() { const s = this.s; for (const d of [0, 0.09, 0.18]) { s.tone('sine', 2093, 2085, 0.35, 0.008, d); s.tone('sine', 3140, 3130, 0.2, 0.004, d); } }
  park() { const k = Math.random(), s = this.s; if (this.night) return k < 0.75 ? this.cricket() : this.owl(); if (k < 0.72) this.bird(); else if (k < 0.86) this.bike(); else for (let i = 0; i < 2; i++) { const q = rnd(420, 520); s.tone('sawtooth', q, q * 0.72, 0.1, 0.008, i * 0.2); s.tone('square', q * 1.02, q * 0.7, 0.09, 0.004, i * 0.2); } }   // (a duck)
  owl() { const s = this.s; for (const [d, l] of [[0, 0.18], [0.3, 0.7]]) s.tone('sine', 440, 385, l, 0.012, d); }
  horn(k = 1) { const s = this.s, q = any([349, 392, 440]), two = Math.random() < 0.5; for (const d of two ? [0, 0.2] : [0]) { s.tone('sawtooth', q, q * 0.99, two ? 0.11 : 0.28, 0.006 * k, d); s.tone('sawtooth', q * 1.26, q * 1.25, two ? 0.11 : 0.28, 0.005 * k, d); } }
  cafe() { const s = this.s, m = any([[69, 72, 76, 81], [72, 76, 79, 84], [67, 71, 74, 79]]); m.forEach((n, i) => { s.tone('triangle', NOTE(n), NOTE(n), 0.3, 0.01, i * 0.17); s.tone('square', NOTE(n), NOTE(n), 0.22, 0.0016, i * 0.17); }); for (let i = 0; i < 2; i++) { const q = rnd(2300, 2900); s.tone('sine', q, q, 0.12, 0.006, 0.8 + i * 0.2); } }
  street() { const k = Math.random(); if (k < 0.35) this.cafe(); else if (k < 0.6) this.horn(0.7); else if (k < 0.8) this.bike(); else if (!this.night) this.bird(); else this.cafe(); }
  chime() { const s = this.s; [[76, 0], [72, 0.24], [79, 0.48]].forEach(([n, d]) => { s.tone('sine', NOTE(n), NOTE(n), 0.55, 0.014, d); s.tone('triangle', NOTE(n + 12), NOTE(n + 12), 0.3, 0.003, d); }); }
  /** somebody says something over the loudspeakers */
  call(d0 = 1.1, n = 8) { const s = this.s; for (let i = 0; i < n; i++) { const q = rnd(280, 480); s.tone('triangle', q, q * rnd(0.86, 1.16), 0.1, 0.006, d0 + i * 0.13); } }
  metro() { const s = this.s, k = Math.random(); if (k < 0.35) { this.chime(); this.call(); } else if (k < 0.6) for (const d of [0, 0.16, 0.32]) s.tone('sine', 988, 988, 0.1, 0.012, d); else if (k < 0.8) { s.noiseHit(1600, 0.6, 0.5, 0.05); s.noiseHit(260, 1.2, 0.14, 0.09, 0.5); } else { const q = rnd(800, 1300); s.tone('sine', q, q * 1.7, 0.06, 0.012); s.tone('sine', q, q * 1.7, 0.06, 0.004, 0.22); } }
  crossing() { const s = this.s, k = Math.random(); if (k < 0.4) this.horn(1.2); else if (k < 0.7) for (let i = 0; i < 6; i++) s.tone('square', 880, 880, 0.05, 0.004, i * 0.22); else { s.noiseHit(2400, 0.5, 0.35, 0.03); s.noiseHit(1500, 3, 0.05, 0.03, 0.35); } }   // (a horn; the crossing ticks green; a bus lets its air out)
  garage() { const s = this.s, k = Math.random(); if (k < 0.4) for (let i = 0; i < 4; i++) s.tone('sawtooth', rnd(1500, 1700), rnd(1900, 2100), 0.13, 0.004, i * 0.05); else if (k < 0.7) { for (const d of [0, 0.14]) s.tone('square', 1480, 1480, 0.06, 0.006, d); s.tone('square', 1480, 1480, 0.06, 0.002, 0.42); } else { const q = rnd(700, 1100); for (const [d, g] of [[0, 0.016], [0.24, 0.007], [0.48, 0.003]]) s.tone('sine', q, q * 1.8, 0.07, g, d); } }
  build() { const s = this.s, k = Math.random(); if (k < 0.4) { const n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { s.noiseHit(1700, 4, 0.05, 0.045, i * 0.34); s.tone('triangle', 880, 860, 0.12, 0.008, i * 0.34); } } else if (k < 0.65) for (let i = 0; i < 4; i++) s.tone('square', 1050, 1050, 0.18, 0.005, i * 0.46); else if (k < 0.85) { s.tone('sawtooth', 62, 84, 0.9, 0.028); s.noiseHit(220, 0.8, 0.9, 0.05); } else { for (let i = 0; i < 12; i++) s.noiseHit(420, 1.4, 0.04, 0.05, i * 0.07); } }
  gull(k = 1) { const s = this.s, b = rnd(900, 1150), n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { s.tone('sawtooth', b * 1.25, b * 0.85, 0.2, 0.0045 * k, i * 0.27); s.tone('sine', b * 1.25, b * 0.85, 0.22, 0.008 * k, i * 0.27); } }
  gulls() { const s = this.s, k = Math.random(); if (k < (this.night ? 0.15 : 0.5)) this.gull(); else if (k < 0.75) { for (const d of [0, 0.7]) { s.tone('sine', 988, 982, 0.9, 0.012, d); s.tone('sine', 2640, 2630, 0.5, 0.003, d); } } else { s.noiseHit(700, 0.5, 0.6, 0.06); s.tone('sawtooth', 130, 118, 0.4, 0.008, 0.2); } }   // (gulls; the bell of a buoy; a wave and a rope that creaks)
  shipHorn() { const s = this.s; for (const q of [98, 123.5, 147]) s.tone('sawtooth', q, q * 0.99, 1.8, 0.012); }
  stadium() { const s = this.s, k = Math.random(); if (k < 0.35) { this.cheer = 1.6; s.noiseHit(1100, 0.4, 1.6, 0.05, 0.05); } else if (k < 0.65) { for (const d of [0, 0.5, 1.0, 1.25, 1.5]) { s.noiseHit(180, 1, 0.09, 0.09, d); s.noiseHit(1500, 1.2, 0.05, 0.05, d); } } else if (k < 0.85) { for (const [l, d] of [[0.12, 0], [0.45, 0.18]]) { s.tone('square', 2350, 2310, l, 0.005, d); s.tone('sine', 2330, 2350, l, 0.01, d); } } else [67, 72, 76, 79, 76, 79].forEach((n, i) => s.tone('sawtooth', NOTE(n), NOTE(n), i === 5 ? 0.5 : 0.13, 0.006, i * 0.15 + (i === 5 ? 0.08 : 0))); }
  museum() { const s = this.s, k = Math.random(); if (k < 0.5) for (let i = 0; i < 5; i++) { s.noiseHit(950, 2, 0.04, 0.026, i * 0.5); s.noiseHit(950, 2, 0.05, 0.007, i * 0.5 + 0.13); } else if (k < 0.7) { for (let i = 0; i < 8; i++) s.noiseHit(2100, 4, 0.02, 0.014, i * 0.5); } else if (k < 0.85) { const m = any([[57, 64, 69], [55, 62, 67]]); m.forEach((n, i) => s.tone('sine', NOTE(n), NOTE(n), 1.8, 0.012, i * 0.3)); } else { s.tone('sine', 523, 520, 2.2, 0.018); s.tone('sine', 1395, 1390, 1.1, 0.006); } }
  airport() { const k = Math.random(), s = this.s; if (k < 0.5) { for (const [n, d] of [[72, 0], [76, 0.2], [79, 0.4], [84, 0.6]]) s.tone('sine', NOTE(n), NOTE(n), 0.5, 0.012, d); this.call(1.2, 9); } else if (k < 0.75) for (let i = 0; i < 5; i++) s.tone('square', 1250, 1250, 0.14, 0.004, i * 0.34); else { for (let i = 0; i < 9; i++) s.noiseHit(rnd(700, 1100), 2, 0.03, 0.03, i * 0.09); } }
  roofs() { const s = this.s, k = Math.random(); if (k < 0.3) for (let i = 0; i < 4; i++) { const q = rnd(300, 360); s.tone('sine', q, q * 1.15, 0.13, 0.012, i * 0.2); s.tone('sine', q * 1.15, q * 0.9, 0.12, 0.01, i * 0.2 + 0.1); } else if (k < 0.5) { for (const d of [0, 0.5]) s.tone('sawtooth', 700, 420, 0.3, 0.005, d); } else if (k < 0.75) this.cafe(); else { s.noiseHit(300, 1.5, 0.5, 0.05); s.tone('triangle', 190, 184, 0.6, 0.012, 0.04); } }   // (doves; a cat; music out of a window; a vent)
  siren() { const s = this.s; for (let i = 0; i < 4; i++) { s.tone('sine', 520, 720, 0.45, 0.005, i * 0.9); s.tone('sine', 720, 520, 0.45, 0.005, i * 0.9 + 0.45); } }
  works() { const s = this.s, k = rnd(0.4, 1); s.tone('sine', 700, 1700, 0.7, 0.006 * k); s.noiseHit(150, 0.6, 0.5, 0.12 * k, 0.85); s.tone('sine', 90, 40, 0.4, 0.05 * k, 0.85); for (let i = 0; i < 8; i++) s.noiseHit(rnd(2500, 4200), 2, 0.05, 0.014 * k, 1.1 + i * rnd(0.04, 0.11)); }
  /** from further off: a clock tower, a siren, a ship, a train that calls */
  far(z) {
    const s = this.s;
    if (z === HARBOR || z === BUILD) return this.shipHorn();
    if (z === CROSS || z === ROOFS || z === ZENITH || z === GARAGE) return this.siren();
    if (z === METRO) { for (const q of [330, 415]) s.tone('sawtooth', q, q * 0.98, 0.7, 0.005); return; }
    if (z === MUSEUM) { s.noiseHit(180, 0.8, 1.2, 0.05); return; }
    if (z === AIRPORT) { this.call(0, 12); return; }
    for (const [n, d] of [[76, 0], [72, 0.7], [74, 1.4], [67, 2.1]]) { s.tone('sine', NOTE(n), NOTE(n) * 0.998, 1.5, 0.01, d); s.tone('sine', NOTE(n) * 2.76, NOTE(n) * 2.75, 0.7, 0.002, d); }   // (the clock of the town hall)
  }

  // ---- what the hero does
  grab() { const s = this.s; if (!s.ctx) return; s.noiseHit(1300, 1, 0.16, 0.12); s.tone('triangle', 240, 190, 0.16, 0.05); }
  whoosh() { const s = this.s; if (!s.ctx) return; s.noiseHit(1050, 0.6, 0.45, 0.15); s.tone('sine', 310, 650, 0.28, 0.035); }
  zipOn() { const s = this.s; if (!s.ctx) return; s.noiseHit(3000, 1.6, 0.08, 0.16); s.noiseHit(1400, 0.8, 0.5, 0.12, 0.06); s.tone('triangle', 260, 560, 0.4, 0.04, 0.05); }
  zipOff(end) { const s = this.s; if (!s.ctx) return; if (end) { s.noiseHit(1500, 0.9, 0.2, 0.18); s.tone('triangle', 300, 190, 0.14, 0.05); } else this.whoosh(); }
  /** a pad throws the hero up: a spring, a trampoline, a valve that blows */
  thrown(zone) {
    const s = this.s; if (!s.ctx) return;
    if (zone === GARAGE || zone === BUILD || zone === ROOFS || zone === AIRPORT) { s.noiseHit(1700, 0.6, 0.45, 0.18); s.noiseHit(200, 0.7, 0.3, 0.26); s.tone('sine', 140, 48, 0.3, 0.1); } else { s.tone('triangle', 170, 640, 0.2, 0.09); s.tone('triangle', 640, 380, 0.3, 0.035, 0.16); s.noiseHit(240, 0.8, 0.2, 0.16); }
    s.tone('sine', 480, 1150, 0.45, 0.03, 0.08); if (zone === STADIUM) this.cheer = 1.4;
  }
  /** a mast or a board that tips over, and lies across */
  topple(down) { const s = this.s; if (!s.ctx) return; if (!down) { for (let i = 0; i < 6; i++) s.tone('sawtooth', 130 + i * 16, 120 + i * 18, 0.09, 0.012, i * 0.12); s.noiseHit(900, 0.8, 0.8, 0.08); } else { s.noiseHit(270, 0.8, 0.32, 0.34); s.tone('sine', 115, 50, 0.26, 0.09); s.tone('triangle', 400, 392, 0.6, 0.03, 0.03); } }
  monkey() { this.whoosh(); }
  /** a golden key of the city: it turns, and four bells */
  idol() { const s = this.s; if (!s.ctx) return; for (const d of [0, 0.06]) s.noiseHit(2600, 4, 0.03, 0.08, d); [72, 79, 84, 88].forEach((n, i) => { s.tone('triangle', NOTE(n), NOTE(n), 0.18 + i * 0.18, 0.05, 0.1 + i * 0.08); s.tone('sine', NOTE(n + 12), NOTE(n + 12), 0.3, 0.018, 0.1 + i * 0.08); }); }
}
