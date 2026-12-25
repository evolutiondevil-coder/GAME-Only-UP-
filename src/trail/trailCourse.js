// THE LONG WAYS: the centre line of one, sampled every half metre (the same
// interface as the jungle's). "s" along the way, "d" to the side (positive = to
// the hero's right). A map gives the bends (the middle of each, how long it is,
// how far it turns in radians), the ground floorAt(s), the height the steps
// keep to wayAt(s) and how wide it is to either side hwAt(s).
import { JungleCourse, DS } from '../jungle/jungleCourse.js';

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class TrailCourse extends JungleCourse {
  constructor({ BENDS, S_END, floorAt, wayAt, hwAt }) {
    super();
    const heading = (s) => { let a = 0; for (const [m, w, k] of BENDS) a += k * smooth(m - w / 2, m + w / 2, s); return a; };
    this.heading = heading; this.floor = floorAt;
    this.S0 = -200; this.S1 = S_END + 260;
    const n = this.n = Math.round((this.S1 - this.S0) / DS) + 1, F = () => new Float64Array(n), f = () => new Float32Array(n);
    this.px = F(); this.pz = F(); this.tx = F(); this.tz = F();
    this.hw = f(); this.bk = f(); this.cw = f(); this.wt = f(); this.wy = f();
    for (let i = 0; i < n; i++) { const s = this.sAt(i), a = heading(s); this.tx[i] = Math.cos(a); this.tz[i] = Math.sin(a); this.hw[i] = hwAt(s); this.cw[i] = 7; this.wy[i] = wayAt(s); }
    const i0 = Math.round(-this.S0 / DS);
    this.px[i0] = this.pz[i0] = 0;
    for (let i = i0 + 1; i < n; i++) { const a = heading(this.sAt(i) - DS / 2); this.px[i] = this.px[i - 1] + Math.cos(a) * DS; this.pz[i] = this.pz[i - 1] + Math.sin(a) * DS; }
    for (let i = i0 - 1; i >= 0; i--) { const a = heading(this.sAt(i) + DS / 2); this.px[i] = this.px[i + 1] - Math.cos(a) * DS; this.pz[i] = this.pz[i + 1] - Math.sin(a) * DS; }
    this.sMin = -14; this.sMax = S_END + 16;
    this.hint = i0;
  }
  /** the ground (whoever touches it goes back to the last flag) */
  W(s) { return this.floor(s); }
  Wd(s) { return this.floor(s); }
  waterAt(s) { return this.floor(s); }
  way(s) { return this.lerp(this.wy, s); }
  ceiling() { return 1000; }
  height(x, z, hint = -1) { return this.floor(this.project(x, z, hint).s); }
  bank() { return 0; }
  groundH(s) { return this.floor(s); }
}

/** the height the steps keep to: over(z, first): how high over its ground a zone begins; RUN: [[part of the zone, over its ground], …] of each; flat: how far on either side of a border it stays level */
export function wayOf(ZONES, S_END, RUN, gate, flat = 24) {
  const WAY = [];
  ZONES.forEach((z, k) => {
    const e = k + 1 < ZONES.length ? ZONES[k + 1].s0 : S_END - 2, L = e - z.s0;
    if (k) WAY.push([z.s0 - flat, z.floor + gate], [z.s0 + flat, z.floor + gate]);
    for (const [f, h] of RUN[k]) WAY.push([z.s0 + f * L, z.floor + h]);
  });
  return (s) => {
    let k = 0; while (k < WAY.length - 2 && s > WAY[k + 1][0]) k++;
    const [a, u] = WAY[k], [b, v] = WAY[k + 1];
    return u + (v - u) * smooth(a, b, s);
  };
}
