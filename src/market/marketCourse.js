// THE SUPERMARKET: the centre line of the way through the store, sampled every
// half metre (the same interface as the jungle's): straight aisles with bends
// between them, never back on itself; the floor under it; how far apart the
// shelves stand. "s" along the way, "d" to the side (positive = to the left).
import { JungleCourse, DS } from '../jungle/jungleCourse.js';
import { ZONES, S_END, smooth, floorAt, wayOver, marketZoneAt, ROOF, ROOF_Y, ROOF_S0, HATCH, STORE } from './marketConfig.js';

export * from './marketConfig.js';

// the bends: the middle of each, how long it is, how far it turns (radians)
const BENDS = [
  [236, 130, 0.4], [378, 90, -0.4], [803, 110, 0.7], [1418, 100, -0.9], [1862, 100, -0.5], [2145, 110, 0.9], [2693, 110, -0.8],
  [3118, 100, 0.6], [3411, 110, -0.9], [3846, 110, 0.9], [4111, 100, -0.5], [4527, 120, -0.7], [4772, 110, 0.9], [5188, 110, -0.8],
  [5424, 90, 0.5], [5840, 110, 0.6], [6313, 100, -0.9], [6549, 90, 0.5], [6889, 120, 0.4],
];
const heading = (s) => { let a = 0; for (const [m, w, k] of BENDS) a += k * smooth(m - w / 2, m + w / 2, s); return a; };

export class MarketCourse extends JungleCourse {
  constructor() {
    super();
    this.S0 = -80; this.S1 = S_END + 120;
    const n = this.n = Math.round((this.S1 - this.S0) / DS) + 1, F = () => new Float64Array(n), f = () => new Float32Array(n);
    this.px = F(); this.pz = F(); this.tx = F(); this.tz = F();
    this.hw = f(); this.bk = f(); this.cw = f(); this.wt = f(); this.fl = f(); this.wy = f(); this.top = f();
    for (let i = 0; i < n; i++) {
      const s = this.sAt(i), a = heading(s), z = marketZoneAt(s);
      this.tx[i] = Math.cos(a); this.tz[i] = Math.sin(a);
      this.hw[i] = ZONES[z].hw; this.cw[i] = 7;
      this.fl[i] = floorAt(s); this.wy[i] = this.fl[i] + wayOver(s);
      this.top[i] = ZONES[z].top ? ZONES[z].floor + ZONES[z].top : 400;
    }
    const i0 = Math.round(-this.S0 / DS);
    this.px[i0] = this.pz[i0] = 0;
    for (let i = i0 + 1; i < n; i++) { const a = heading(this.sAt(i) - DS / 2); this.px[i] = this.px[i - 1] + Math.cos(a) * DS; this.pz[i] = this.pz[i - 1] + Math.sin(a) * DS; }
    for (let i = i0 - 1; i >= 0; i--) { const a = heading(this.sAt(i) + DS / 2); this.px[i] = this.px[i + 1] - Math.cos(a) * DS; this.pz[i] = this.pz[i + 1] - Math.sin(a) * DS; }
    this.sMin = -14; this.sMax = S_END + 14;
    this.hint = i0;
  }
  /** the floor (whoever touches it goes back to the last flag) */
  W(s) { return this.lerp(this.fl, s); }
  Wd(s) { return this.lerp(this.fl, s); }
  waterAt(s) { return this.lerp(this.fl, s); }
  /** the floor under a point as high as y: past the store room there are two, one over the other */
  floorBelow(s, d, y) {
    if (s < ROOF_S0) return this.lerp(this.fl, s);
    const open = s > HATCH[0] && s < HATCH[1] && Math.abs(d) < HATCH[2];
    return y > ROOF_Y - 3 && !open ? ROOF_Y : s < ZONES[ROOF].s0 + 6 ? ZONES[STORE].floor : ROOF_Y;
  }
  /** the height the steps keep to */
  way(s) { return this.lerp(this.wy, s); }
  ceiling(s) { return this.top[Math.round(this.fi(s))]; }
  heading(s) { return heading(s); }
  /** the ground at (x, z): the floor, and past the shelves nothing one could cross */
  height(x, z, hint = -1) { const p = this.project(x, z, hint), hw = this.halfW(p.s); return this.lerp(this.fl, p.s) + (Math.abs(p.d) > hw - 1.2 ? 60 : 0); }
  bank() { return 0; }
  groundH(s) { return this.lerp(this.fl, s); }
}
