// THE SUPERMARKET: its sounds, synthesised on the shared Sound:
//   • the car park: birds, a car that goes by, far-off trolleys;
//   • the halls: the hum of the air and of the cold shelves, the murmur of
//     the shoppers, the two notes before a call; the oven's bell among the
//     bread, bottles that touch, a toy's few notes, the tills, the fork truck
//     of the store room;
//   • the roof: the wind and the evening's city;
//   • a string caught and let go, a cable's trolley, a golden token found.
import { MARKET, ZONES, S_END, smooth, marketZoneAt, PARK, FRUIT, BAKERY, DAIRY, MEAT, LOCAL, DRINKS, SWEETS, FROZEN, TILLS, STORE, ROOF } from './marketConfig.js';

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const inside = (s, a, b, w = 20) => smooth(a - w, a + w, s) * (1 - smooth(b - w, b + w, s));
const at = (s, k) => inside(s, ZONES[k].s0, k < ROOF ? ZONES[k + 1].s0 : S_END + 500);

export class MarketAudio {
  constructor(sound, level) {
    this.s = sound; this.level = level; this.ready = false; this.hint = -1; this.t = 0;
    this.next = { small: 2, call: 14, car: 6, beep: 1 };
  }
  init() {
    const s = this.s, ctx = s.ctx;
    this.airF = s.loop('lowpass', 210, 0.4).g;                          // the air through the ducts
    const talk = s.loop('bandpass', 520, 1.1); this.talkG = talk.g; this.talkF = talk.fl;   // the murmur of many
    const wind = s.loop('bandpass', 430, 0.7); this.windG = wind.g;
    this.cityG = s.loop('lowpass', 150, 0.5).g;
    const wl = ctx.createOscillator(), wg = ctx.createGain(); wl.frequency.value = 0.08; wg.gain.value = 170; wl.connect(wg).connect(wind.fl.frequency); wl.start();
    const zip = s.loop('bandpass', 1400, 3); this.zipG = zip.g; this.zipF = zip.fl;
    this.swG = s.loop('bandpass', 480, 0.6).g;
    this.beltG = s.loop('bandpass', 170, 2.2).g;                        // the works of an escalator
    this.ready = true;
  }
  every(key, dt, lo, hi) { this.next[key] -= dt; if (this.next[key] > 0) return false; this.next[key] = lo + Math.random() * (hi - lo); return true; }

  update(dt, f, on, hold) {
    const s = this.s;
    if (!s.ctx) return;
    if (!this.ready) this.init();
    this.t += dt;
    const amb = s.ambOn ? on : 0, fx = s.sfxOn ? on : 0, pr = this.level.course.project(f.x, f.z, this.hint); this.hint = pr.i;
    const S = pr.s, z = marketZoneAt(S), hall = smooth(ZONES[FRUIT].s0 - 30, ZONES[FRUIT].s0 + 20, S) * (1 - smooth(ZONES[ROOF].s0 - 14, ZONES[ROOF].s0 + 4, S)), cold = at(S, DAIRY) + at(S, MEAT) + at(S, FROZEN) * 1.6;
    s.glide(this.airF.gain, amb * hall * (0.05 + 0.045 * cold), 0.8);
    const t = this.t, m = 0.6 + 0.25 * Math.sin(t * 0.9) + 0.2 * Math.sin(t * 2.3 + 1) * Math.sin(t * 0.37);
    s.glide(this.talkG.gain, amb * hall * (1 - 0.75 * at(S, STORE)) * (at(S, TILLS) * 0.02 + 0.026) * m, 0.25);
    s.glide(this.talkF.frequency, 460 + 140 * Math.sin(t * 1.7) + 90 * Math.sin(t * 4.1), 0.12);
    s.glide(this.windG.gain, amb * (0.05 * at(S, ROOF) + 0.014 * at(S, PARK)), 1);
    s.glide(this.cityG.gain, amb * (0.1 * at(S, ROOF) + 0.05 * at(S, PARK)), 1);
    let d2 = 1e9; for (const e of this.level.features.stairs) { const k = Math.max(0, Math.min(1, ((f.x - e.ax) * e.ux + (f.z - e.az) * e.uz) / e.Lx)); d2 = Math.min(d2, (e.ax + e.ux * e.Lx * k - f.x) ** 2 + (e.az + e.uz * e.Lx * k - f.z) ** 2 + (e.y0 + e.H * k - f.y) ** 2); }
    s.glide(this.beltG.gain, amb * 0.13 / (1 + d2 / 60), 0.4);
    const zip = hold && hold.kind === 'zip' ? Math.min(1, hold.v / MARKET.ZIP.VMAX) : 0;
    s.glide(this.zipG.gain, fx * zip * 0.09, 0.08); if (zip) s.glide(this.zipF.frequency, 900 + zip * 1600, 0.1);
    s.glide(this.swG.gain, fx * (hold && hold.kind === 'swing' ? Math.min(1, Math.abs(hold.w * hold.R) / 10) : 0) * 0.12, 0.1);
    if (amb <= 0) return;

    if (hall > 0.6 && this.every('call', dt, 26, 60)) this.call();
    if (z === PARK || z === ROOF) { if (this.every('small', dt, 1.6, 5)) s.chirp(); if (this.every('car', dt, 9, 22)) this.car(z === ROOF ? 0.4 : 1); return; }
    if (z === TILLS && this.every('beep', dt, 0.5, 2.2)) this.beep(0.3 + Math.random() * 0.7);
    if (!this.every('small', dt, 3, 9)) return;
    if (z === BAKERY) { if (Math.random() < 0.4) this.bell(); else this.crackle(); } else if (z === DRINKS || z === LOCAL) this.clink(); else if (z === SWEETS) this.toy(); else if (z === FROZEN || z === DAIRY) this.door(); else if (z === STORE) { if (Math.random() < 0.5) this.reverse(); else this.clank(); } else if (z === TILLS) this.coins(); else if (z === MEAT) this.chop(); else this.trolley();
  }
  // ---- what one hears about
  call() { const s = this.s; s.tone('sine', NOTE(76), NOTE(76), 0.9, 0.022); s.tone('sine', NOTE(72), NOTE(72), 1.3, 0.022, 0.5); for (let i = 0; i < 9; i++) { const f = 180 + Math.random() * 90; s.tone('triangle', f, f * (0.85 + Math.random() * 0.3), 0.13, 0.009, 1.7 + i * 0.17 + Math.random() * 0.05); } }
  car(k) { const s = this.s; s.noiseHit(300, 0.6, 2.4, 0.07 * k); s.noiseHit(190, 0.7, 2.2, 0.09 * k, 0.7); }
  beep(k) { this.s.tone('square', 1480, 1480, 0.07, 0.006 * k); }
  bell() { const s = this.s; for (const q of [0, 0.28]) { s.tone('sine', NOTE(93), NOTE(93), 0.7, 0.014, q); s.tone('sine', NOTE(105), NOTE(105), 0.35, 0.005, q); } }
  crackle() { for (let i = 0; i < 7; i++) this.s.noiseHit(2400 + Math.random() * 2000, 4, 0.02, 0.03, Math.random() * 0.7); }
  clink() { const s = this.s, n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const f = 2300 + Math.random() * 1500; s.tone('sine', f, f, 0.22, 0.008, i * 0.11); s.tone('sine', f * 2.76, f * 2.76, 0.1, 0.003, i * 0.11); } }
  toy() { const s = this.s, set = [84, 88, 91, 86, 93], n = 3 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const q = NOTE(set[Math.floor(Math.random() * 5)]); s.tone('triangle', q, q, 0.3, 0.009, i * 0.19); } }
  door() { const s = this.s; s.noiseHit(260, 0.9, 0.35, 0.05); s.noiseHit(170, 1, 0.2, 0.08, 0.5); }
  reverse() { for (let i = 0; i < 4; i++) this.s.tone('square', 990, 990, 0.24, 0.005, i * 0.5); }
  clank() { const s = this.s; s.noiseHit(900, 3, 0.18, 0.06); s.tone('triangle', 420, 390, 0.6, 0.012); s.tone('triangle', 420, 390, 0.6, 0.005, 0.28); }
  coins() { for (let i = 0; i < 5; i++) { const f = 3200 + Math.random() * 1800; this.s.tone('sine', f, f, 0.12, 0.006, i * 0.06 + Math.random() * 0.03); } }
  chop() { for (let i = 0; i < 3; i++) { this.s.noiseHit(420, 1.6, 0.05, 0.07, i * 0.3); this.s.tone('triangle', 190, 120, 0.07, 0.025, i * 0.3); } }
  trolley() { for (let i = 0; i < 9; i++) this.s.noiseHit(1500 + Math.random() * 900, 5, 0.03, 0.02 * (1 - i / 12), i * 0.085); }

  // ---- what the hero does
  grab() { const s = this.s; if (!s.ctx) return; s.noiseHit(900, 1.2, 0.16, 0.12); s.tone('triangle', 230, 170, 0.18, 0.06); }
  whoosh() { const s = this.s; if (!s.ctx) return; s.noiseHit(900, 0.6, 0.45, 0.16); s.tone('sine', 300, 620, 0.28, 0.04); }
  zipOn() { const s = this.s; if (!s.ctx) return; s.noiseHit(3200, 3, 0.08, 0.2); s.tone('triangle', 1200, 900, 0.1, 0.05); s.tone('sawtooth', 220, 600, 0.35, 0.025, 0.05); }
  zipOff(end) { const s = this.s; if (!s.ctx) return; if (end) { s.noiseHit(400, 1, 0.22, 0.22); s.tone('triangle', 300, 180, 0.15, 0.06); } else this.whoosh(); }
  /** a pad throws the hero up: a toaster, a cork, a spring */
  thrown(zone) {
    const s = this.s; if (!s.ctx) return;
    if (zone === DRINKS) { s.tone('sine', 320, 900, 0.09, 0.12); s.noiseHit(2600, 0.8, 0.5, 0.12, 0.05); return; }
    s.tone('triangle', 170, 520, 0.16, 0.09); s.tone('sine', 520, 380, 0.4, 0.035, 0.1); s.noiseHit(zone === BAKERY ? 2400 : 800, 1.2, 0.09, 0.2);
  }
  /** a tall box goes over, and comes down */
  topple(down) { const s = this.s; if (!s.ctx) return; if (!down) { s.noiseHit(500, 0.8, 0.7, 0.1); s.tone('sine', 150, 70, 0.8, 0.05); } else { s.noiseHit(190, 0.7, 0.35, 0.34); s.noiseHit(1200, 0.8, 0.12, 0.12); s.tone('sine', 90, 46, 0.3, 0.14); } }
  monkey() { this.whoosh(); }
  /** a golden token: it rings like a coin on the counter */
  idol() { const s = this.s; if (!s.ctx) return; [83, 88, 95].forEach((n, i) => { s.tone('triangle', NOTE(n), NOTE(n), 0.12 + i * 0.22, 0.05, i * 0.075); s.tone('sine', NOTE(n) * 2, NOTE(n) * 2, 0.2 + i * 0.1, 0.016, i * 0.075); }); }
}
