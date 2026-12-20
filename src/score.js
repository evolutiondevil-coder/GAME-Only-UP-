// Points and the series: a reward for every step of the climb, on every map,
// alone and in a multiplayer room.
//
// - Every platform stood on is worth points the first time on each way up:
//   after a fall (back to a flag, a long drop) the whole way counts again, as
//   many times as you climb it. (Back and forth between platforms without a
//   fall: nothing, so there is nothing to farm.)
// - A clean landing: from a jump, in the middle of a platform that is not a
//   huge one. A bonus on top.
// - The series: new platforms one after another, each within WINDOW seconds
//   of the last. The longer it runs, the higher the multiplier (up to ×5) for
//   all the points that follow. A fall (any drop of FALL_LOSS m or more onto
//   what was already climbed), or too long without a new platform, ends it:
//   the multiplier starts again from ×1.
// - The comeback: after a fall, climbing back to where you fell from is worth
//   a bonus for the way you had to do again.
// - Tricks: a jump onto a new platform that leaves out a step of the way (or
//   more), a long flight under the paraglider, a triple jump, a high jump
//   (the rocket or the moon). Two or more in one jump: a combo, worth more.
// - A new flag, a new zone, a find (probe, crystal, idol), the finish and a
//   finish without a fall are worth points of their own; the first time a map
//   is climbed to the end (and the first time in Hardcore) a big bonus on top.
//   Hardcore counts the whole run half as much again at the end.
//
// This module only counts. The game (main.js) tells it what happens and shows
// what it says: the events in `ev` ({ t: 'pts' | 'tier' | 'end' | 'back', ... }).

export const SCORE = Object.freeze({
  STEP: 10,          // a new platform
  CLEAN: 15,         // a clean landing on top of that
  HOLD: 10,          // the jungle: a new liana or zip line caught
  FLAG: 50,          // a new flag
  ZONE: 250,         // a new zone
  FIND: 200,         // a probe, a crystal, an idol found
  FINISH: 3000,      // at the top
  FLAWLESS: 2000,    // ...without a fall
  FIRST: 10000,      // the first time this map is climbed to the end
  FIRST_HARD: 10000, // ...and the first time in Hardcore
  // tricks (times the multiplier)
  SKIP: 40,          // each step of the way left out (up to SKIP_MAX)
  SKIP_MAX: 3,
  SKIP_DROP: 2.5,    // m: landing lower than the take-off by more than this is no skip (a drop)
  GLIDE_MIN: 1.2,    // s under the paraglider
  GLIDE: 25, GLIDE_S: 15, GLIDE_MAX: 100,
  TRIPLE: 40,        // both jumps in the air used (the triple jump)
  HIGH: 40,          // the rocket or the moon: landed this high above the take-off
  HIGH_RISE: 2.5,
  COMBO_K: 1.5,      // two tricks or more in one jump
  HARD_K: 1.5,       // Hardcore: the whole run counts this much more at the end
  WINDOW: 9,         // s from one new platform to the next, or the series ends
  // [series length, multiplier]
  TIERS: Object.freeze([[0, 1], [5, 1.5], [12, 2], [22, 3], [35, 4], [55, 5]]),
  CLEAN_IN: 0.4,     // how far from the middle a landing is still clean (share of the half size)
  CLEAN_BIG: 4.5,    // m: platforms with a half size over this are too big for it
  AIR_MIN: 0.35,     // s in the air: a real jump
  BACK_MIN: 15,      // m: a fall that cost at least this much has a comeback
  BACK_BASE: 50, BACK_K: 2, BACK_MAX: 600,
  FALL_LOSS: 3,      // m: down this far onto a platform already climbed is a fall (the series ends)
});
// colliders that are not platforms of the climb
const NOT_STEP = new Set(['ground', 'spire']);

export const multOf = (n) => { let m = 1; for (const [s, k] of SCORE.TIERS) if (n >= s) m = k; return m; };
export const tierOf = (n) => { let i = 0; SCORE.TIERS.forEach(([s], k) => { if (n >= s) i = k; }); return i; };

const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
const fromB64 = (s, n) => {
  const out = new Uint8Array(n);
  try { const b = atob(s); for (let i = 0; i < Math.min(n, b.length); i++) out[i] = b.charCodeAt(i); } catch { /* a broken save: start empty */ }
  return out;
};

/** is the landing at (x, z) on collider c a clean one (near its middle)? */
export function cleanSpot(c, x, z) {
  const dx = x - c.x, dz = z - c.z;
  if (c.shape === 'cyl') {
    if (!(c.r > 0) || c.r > SCORE.CLEAN_BIG) return false;
    return Math.hypot(dx, dz) <= c.r * SCORE.CLEAN_IN + 0.12;
  }
  if (!(c.hx > 0 && c.hz > 0) || Math.max(c.hx, c.hz) > SCORE.CLEAN_BIG) return false;
  const cs = Math.cos(c.yaw || 0), sn = Math.sin(c.yaw || 0);
  const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
  return Math.abs(lx) <= c.hx * SCORE.CLEAN_IN + 0.12 && Math.abs(lz) <= c.hz * SCORE.CLEAN_IN + 0.12;
}

export class Score {
  /** @param {number} nCols how many colliders the level has */
  constructor(nCols, order = null) {
    this.n = nCols;
    this.order = order;    // collider id -> its step on the way (-1: none): the skips
    this.ev = [];
    this.reset();
  }

  reset() {
    this.pts = 0;          // the run's points
    this.gained = 0;       // points not yet passed on (to the player's experience)
    this.series = 0;       // new platforms in a row now
    this.win = 0;          // s left for the next one
    this.best = 0;         // the longest series of the run
    this.clean = 0;        // clean landings
    this.backs = 0;        // comebacks
    this.steps = 0;        // new platforms
    this.team = 0;         // co-op: the friends' series, added for the multiplier
    this.seen = new Uint8Array(Math.ceil(this.n / 8) + 1);
    this.holds = new Set();
    this.back = null;      // a fall to make good: { from, low }
    this.air = 0;
    this.tricks = 0;       // tricks landed
    this.tk = { from: -1, y: 0, glide: 0, used: 0, high: false, assist: false };   // the jump now
    this.done = false;     // the finish counted
    // where the points came from (the finish screen)
    this.by = { step: 0, clean: 0, trick: 0, flag: 0, zone: 0, find: 0, back: 0, finish: 0, flawless: 0, first: 0, hard: 0 };
    this.ev.length = 0;
  }

  get mult() { return multOf(this.series + this.team); }

  add(v, why) {
    v = Math.round(v);
    if (!(v > 0)) return 0;
    this.pts += v; this.gained += v;
    this.by[why] = (this.by[why] || 0) + v;
    return v;
  }

  /** every physics step, after the player's events */
  step(dt, p) {
    const k = this.tk;
    if (p.grounded || p.hang || p.hold) {
      this.air = 0;
      // the take-off: where the next jump starts from
      const c = p.grounded ? p.ground : p.hang ? p.hang.c : null;
      k.from = c ? this.stepOf(c) : -1;
      k.y = p.y; k.glide = 0; k.used = 0; k.high = false; k.assist = !!p.hold;
    } else {
      this.air += dt;
      if (p.gliding) k.glide += dt;
      const m = p.mods;
      if (m) {
        const u = m.airJumps - p.airJumps;
        if (u > k.used) k.used = u;
        if (m.jump > 1.05 || m.grav < 0.95) k.high = true;
      }
      if (p.boost > 0) k.assist = true;
    }
    if (p.grounded && p.ground) this.touch(p.ground, false);
    if (this.series > 0) {
      this.win -= dt;
      if (this.win <= 0) this.endSeries('time');
    }
  }

  /** a landing (the physics' land event): a new platform, maybe a clean one */
  land(c, x, z, y) {
    if (!c || this.isSeen(c.id)) return;
    const jumped = this.air >= SCORE.AIR_MIN;
    const clean = jumped && cleanSpot(c, x, z);
    const isStep = this.isNew(c);
    this.touch(c, clean);
    if (jumped && isStep) this.trick(c, y);
  }

  /** a bounce pad or a booster threw the hero: no skip and no high jump this time */
  assist() { this.tk.assist = true; }

  /** the step of the way a collider is (-1: none) */
  stepOf(c) {
    const o = this.order, id = c && c.id;
    return o && Number.isInteger(id) && id >= 0 && id < o.length ? o[id] : -1;
  }

  /** landed on a new platform from a jump: what tricks it was */
  trick(c, y) {
    const k = this.tk, S = SCORE, parts = [];
    let v = 0;
    const to = this.stepOf(c);
    const dy = Number.isFinite(y) ? y - k.y : 0;
    if (!k.assist && k.from >= 0 && to >= 0 && dy >= -S.SKIP_DROP) {
      const n = to - k.from - 1;
      if (n >= 1) { v += S.SKIP * Math.min(n, S.SKIP_MAX); parts.push(n > 1 ? 'skip' + Math.min(n, 9) : 'skip'); }
    }
    if (k.glide >= S.GLIDE_MIN) { v += Math.min(S.GLIDE_MAX, S.GLIDE + S.GLIDE_S * k.glide); parts.push('glide'); }
    if (k.used >= 2) { v += S.TRIPLE; parts.push('triple'); }
    if (k.high && !k.assist && dy >= S.HIGH_RISE) { v += S.HIGH; parts.push('high'); }
    if (!parts.length) return;
    if (parts.length > 1) v *= S.COMBO_K;
    this.tricks++;
    const got = this.add(v * this.mult, 'trick');
    this.ev.push({ t: 'trick', v: got, parts });
  }

  isSeen(id) { return !!(this.seen[id >> 3] & (1 << (id & 7))); }

  /** would standing on c be a new platform of the climb (points, one more in the series)? */
  isNew(c) {
    const id = c && c.id;
    return Number.isInteger(id) && id >= 0 && id < this.n && !this.isSeen(id) && !NOT_STEP.has(c.kind);
  }

  touch(c, clean) {
    const id = c.id;
    if (!Number.isInteger(id) || id < 0 || id >= this.n || this.isSeen(id)) return;
    this.seen[id >> 3] |= 1 << (id & 7);
    if (NOT_STEP.has(c.kind)) return;
    this.next();
    const m = this.mult;
    const v = this.add(SCORE.STEP * m, 'step');
    this.steps++;
    if (clean) {
      this.clean++;
      const b = this.add(SCORE.CLEAN * m, 'clean');
      this.ev.push({ t: 'pts', v: b + v, why: 'clean' });
    }
  }

  /** one more in the series (and the multiplier, if it went up) */
  next() {
    const before = tierOf(this.series + this.team);
    this.series++;
    this.win = SCORE.WINDOW;
    if (this.series > this.best) this.best = this.series;
    const after = tierOf(this.series + this.team);
    if (after > before) this.ev.push({ t: 'tier', m: multOf(this.series + this.team), n: this.series + this.team });
  }

  /** the jungle: a liana or a zip line caught (key: 'r12', 'z3') */
  hold(key) {
    if (this.holds.has(key)) return;
    this.holds.add(key);
    this.next();
    this.add(SCORE.HOLD * this.mult, 'step');
  }

  flag() { const v = this.add(SCORE.FLAG * this.mult, 'flag'); this.ev.push({ t: 'pts', v, why: 'flag' }); }
  zone() { const v = this.add(SCORE.ZONE, 'zone'); this.ev.push({ t: 'pts', v, why: 'zone' }); }
  find() { const v = this.add(SCORE.FIND, 'find'); this.ev.push({ t: 'pts', v, why: 'find' }); }

  endSeries(why) {
    if (this.series === 0) return;
    const n = this.series;
    this.series = 0; this.win = 0;
    this.ev.push({ t: 'end', n, why });
  }

  /** a fall (back to a flag, or a long drop): the series ends; the way lost can be made good */
  fall(prog) {
    this.endSeries('fall');
    // the way climbed again after a fall is worth its points again
    this.seen.fill(0);
    this.holds.clear();
    if (!this.back) this.back = { from: prog, low: prog };
    else this.back.from = Math.max(this.back.from, prog);
  }

  /** co-op: a friend fell: the team's series is over */
  teamBreak() { this.endSeries('team'); }

  /** the distance along the way now (every step): a comeback? */
  progress(prog) {
    const b = this.back;
    if (!b) return;
    if (prog < b.low) b.low = prog;
    if (prog < b.from) return;
    const lost = b.from - b.low;
    this.back = null;
    if (lost < SCORE.BACK_MIN) return;
    this.backs++;
    const v = this.add(Math.min(SCORE.BACK_MAX, SCORE.BACK_BASE + lost * SCORE.BACK_K), 'back');
    this.ev.push({ t: 'back', v, lost });
  }

  /**
   * at the top: the finish, a clean run, Hardcore; first: { map, hard } the
   * first time this map (or Hardcore on it) is climbed to the end
   */
  finish(falls, hard, first) {
    if (this.done) return;
    this.done = true;
    this.add(SCORE.FINISH, 'finish');
    if (falls === 0) this.add(SCORE.FLAWLESS, 'flawless');
    if (hard) this.add(this.pts * (SCORE.HARD_K - 1), 'hard');
    if (first && first.map) this.add(SCORE.FIRST, 'first');
    if (first && first.hard) this.add(SCORE.FIRST_HARD, 'first');
    this.endSeries('finish');
    this.ev.length = 0;
  }

  /** the numbers others see (multiplayer): [points, clean, best series, comebacks, series now] */
  stats() { return [this.pts, this.clean, this.best, this.backs, this.series]; }

  save() {
    return {
      p: this.pts, s: this.series, w: +this.win.toFixed(2), b: this.best, c: this.clean, k: this.backs, st: this.steps, tk: this.tricks,
      sn: toB64(this.seen), h: [...this.holds], bk: this.back, by: this.by, d: this.done,
    };
  }

  load(o) {
    this.reset();
    if (!o || typeof o !== 'object') return;
    const num = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
    this.pts = Math.round(num(o.p)); this.series = Math.round(num(o.s)); this.win = Math.min(SCORE.WINDOW, num(o.w));
    this.best = Math.round(num(o.b)); this.clean = Math.round(num(o.c)); this.backs = Math.round(num(o.k)); this.steps = Math.round(num(o.st)); this.tricks = Math.round(num(o.tk));
    if (typeof o.sn === 'string') this.seen = fromB64(o.sn, this.seen.length);
    if (Array.isArray(o.h)) for (const k of o.h) if (typeof k === 'string') this.holds.add(k);
    if (o.bk && Number.isFinite(o.bk.from) && Number.isFinite(o.bk.low)) this.back = { from: o.bk.from, low: o.bk.low };
    if (o.by && typeof o.by === 'object') for (const k of Object.keys(this.by)) this.by[k] = Math.round(num(o.by[k]));
    this.done = !!o.d;
    if (this.series > 0 && this.win <= 0) this.series = 0;
  }
}
