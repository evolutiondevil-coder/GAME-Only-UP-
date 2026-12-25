// THE LIVING BOOK: the centre line of the way over the pages, sampled every
// half metre (the same interface as the jungle's). "s" along the way, "d" to
// the side (positive = to the hero's right).
import { JungleCourse, DS } from '../jungle/jungleCourse.js';
import { ZONES, S_END, HW, smooth, floorAt, wayAt } from './bookConfig.js';

export * from './bookConfig.js';

// the bends: the middle of each, how long it is, how far it turns (radians); none near a page that turns
const BENDS = [
  [170, 130, 0.45], [360, 120, -0.6], [820, 140, 0.7], [1090, 140, -0.75], [1520, 140, -0.6], [1810, 150, 0.8], [2240, 140, 0.55], [2520, 150, -0.8],
  [2960, 140, -0.5], [3250, 140, 0.75], [3690, 150, 0.6], [3970, 140, -0.8], [4410, 150, 0.7], [4690, 140, -0.65], [5130, 150, -0.6], [5420, 150, 0.8],
  [5860, 140, 0.6], [6140, 140, -0.75], [6590, 150, 0.65], [6860, 130, -0.45],
];
const heading = (s) => { let a = 0; for (const [m, w, k] of BENDS) a += k * smooth(m - w / 2, m + w / 2, s); return a; };

export class BookCourse extends JungleCourse {
  constructor() {
    super();
    this.S0 = -160; this.S1 = S_END + 220;
    const n = this.n = Math.round((this.S1 - this.S0) / DS) + 1, F = () => new Float64Array(n), f = () => new Float32Array(n);
    this.px = F(); this.pz = F(); this.tx = F(); this.tz = F();
    this.hw = f(); this.bk = f(); this.cw = f(); this.wt = f(); this.wy = f();
    for (let i = 0; i < n; i++) {
      const s = this.sAt(i), a = heading(s);
      this.tx[i] = Math.cos(a); this.tz[i] = Math.sin(a);
      this.hw[i] = HW; this.cw[i] = 7; this.wy[i] = wayAt(s);
    }
    const i0 = Math.round(-this.S0 / DS);
    this.px[i0] = this.pz[i0] = 0;
    for (let i = i0 + 1; i < n; i++) { const a = heading(this.sAt(i) - DS / 2); this.px[i] = this.px[i - 1] + Math.cos(a) * DS; this.pz[i] = this.pz[i - 1] + Math.sin(a) * DS; }
    for (let i = i0 - 1; i >= 0; i--) { const a = heading(this.sAt(i) + DS / 2); this.px[i] = this.px[i + 1] - Math.cos(a) * DS; this.pz[i] = this.pz[i + 1] - Math.sin(a) * DS; }
    this.sMin = -14; this.sMax = S_END + 14;
    this.hint = i0;
  }
  /** the page (whoever touches it goes back to the last flag) */
  W(s) { return floorAt(s); }
  Wd(s) { return floorAt(s); }
  waterAt(s) { return floorAt(s); }
  /** the height the steps keep to */
  way(s) { return this.lerp(this.wy, s); }
  ceiling() { return 1000; }
  heading(s) { return heading(s); }
  height(x, z, hint = -1) { return floorAt(this.project(x, z, hint).s); }
  bank() { return 0; }
  groundH(s) { return floorAt(s); }
}
void ZONES;
