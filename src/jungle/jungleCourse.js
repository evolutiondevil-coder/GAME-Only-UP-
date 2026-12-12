// THE JUNGLE: the centre line of the way, sampled every half metre (as the
// river's course), with how far to the side the hero may go and the land
// round it as drawn: the river or the swamp under the way, the banks of
// forest, the walls of the firefly gorge, the temple's lake.
//
// "s" is the distance along the centre line, "d" the signed distance to the
// side of it (positive = to the left).
import { JUNGLE, JS, wayHeight } from './jungleConfig.js';

export const DS = 0.5;
const TAU = Math.PI * 2;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;

export const PLAN = Object.freeze({
  S0: -60, S1: JUNGLE.S_END + 90,
  CAMP: 0,
  CANOPY: JS(505),       // up into the trees
  DESCENT: JS(930),      // down the zip lines to the river
  RIVER: JS(1000),
  GORGE: JS(1520),
  TEMPLE: JS(2000),
  LAKE: JS(2290),        // the temple stands in its lake
  END: JUNGLE.S_END,
});

// the way winds about, but never back on itself
function heading(s) {
  return 0.5 * Math.sin(TAU * s / 1100 + 0.6) + 0.42 * Math.sin(TAU * s / 430 + 1.9) + 0.13 * Math.sin(TAU * s / 170 + 0.4);
}
// how wide the water is to either side (the forest starts there)
function waterHalf(s) {
  const P = PLAN;
  let w = 20 + 4 * Math.sin(s / 37);
  w = mix(w, 15, smooth(P.CANOPY - 30, P.CANOPY + 20, s));        // the swamp under the trees: narrower, the trunks close in
  w = mix(w, 30 + 6 * Math.sin(s / 53), smooth(P.RIVER - 40, P.RIVER, s));   // the wide river
  w = mix(w, 15 + 2 * Math.sin(s / 29), smooth(P.GORGE - 30, P.GORGE + 10, s)); // the gorge
  w = mix(w, 46, smooth(P.LAKE - 60, P.LAKE + 20, s));             // the temple's lake
  return w;
}
// the land beyond the water: low forest banks, the high walls of the gorge
function bankHeight(s) {
  const P = PLAN;
  let b = 2.2;
  b = mix(b, 3.5, smooth(P.CANOPY - 30, P.CANOPY + 20, s));
  b = mix(b, 2.0, smooth(P.RIVER - 40, P.RIVER, s));
  b = mix(b, 48, smooth(P.GORGE - 40, P.GORGE + 20, s));
  b = mix(b, 6, smooth(P.TEMPLE - 50, P.TEMPLE + 40, s));
  b = mix(b, 3, smooth(P.LAKE - 40, P.LAKE, s));
  return b;
}

export class JungleCourse {
  constructor() {
    const P = PLAN;
    this.S0 = P.S0; this.S1 = P.S1;
    const n = this.n = Math.round((this.S1 - this.S0) / DS) + 1;
    this.px = new Float64Array(n); this.pz = new Float64Array(n);
    this.tx = new Float64Array(n); this.tz = new Float64Array(n);
    this.hw = new Float32Array(n); this.bk = new Float32Array(n);
    this.cw = new Float32Array(n);     // how far to the side the hero may go
    const i0 = Math.round(-this.S0 / DS);
    for (let i = 0; i < n; i++) {
      const s = this.sAt(i), a = heading(s);
      this.tx[i] = Math.cos(a); this.tz[i] = Math.sin(a);
      this.hw[i] = waterHalf(s); this.bk[i] = bankHeight(s);
      this.cw[i] = 7;
    }
    this.px[i0] = 0; this.pz[i0] = 0;
    for (let i = i0 + 1; i < n; i++) {
      const a = heading(this.sAt(i) - DS / 2);
      this.px[i] = this.px[i - 1] + Math.cos(a) * DS; this.pz[i] = this.pz[i - 1] + Math.sin(a) * DS;
    }
    for (let i = i0 - 1; i >= 0; i--) {
      const a = heading(this.sAt(i) + DS / 2);
      this.px[i] = this.px[i + 1] - Math.cos(a) * DS; this.pz[i] = this.pz[i + 1] - Math.sin(a) * DS;
    }
    this.sMin = -14; this.sMax = P.END + 30;
    this.hint = i0;
  }
  sAt(i) { return this.S0 + i * DS; }
  fi(s) { return Math.max(0, Math.min(this.n - 1.0001, (s - this.S0) / DS)); }
  lerp(arr, s) { const f = this.fi(s), i = Math.floor(f), k = f - i; return arr[i] + (arr[i + 1] - arr[i]) * k; }
  // (the same interface as the river's: the water is level everywhere)
  W() { return JUNGLE.WATER; }
  Wd() { return JUNGLE.WATER; }
  halfW(s) { return this.lerp(this.hw, s); }
  bank(s) { return this.lerp(this.bk, s); }
  way(s) { return wayHeight(s); }
  frame(s) {
    const f = this.fi(s), i = Math.floor(f), k = f - i;
    const tx = this.tx[i] + (this.tx[i + 1] - this.tx[i]) * k, tz = this.tz[i] + (this.tz[i + 1] - this.tz[i]) * k;
    const l = Math.hypot(tx, tz) || 1;
    return { x: this.px[i] + (this.px[i + 1] - this.px[i]) * k, z: this.pz[i] + (this.pz[i + 1] - this.pz[i]) * k, tx: tx / l, tz: tz / l };
  }
  toWorld(s, d) {
    const f = this.frame(s);
    return { x: f.x - f.tz * d, z: f.z + f.tx * d, tx: f.tx, tz: f.tz };
  }
  dist2(i, x, z) { const dx = x - this.px[i], dz = z - this.pz[i]; return dx * dx + dz * dz; }
  project(x, z, hint = -1) {
    let i = hint;
    if (i < 0 || i >= this.n) {
      let best = Infinity;
      for (let j = 0; j < this.n; j += 16) { const d = this.dist2(j, x, z); if (d < best) { best = d; i = j; } }
      for (let j = Math.max(0, i - 16); j <= Math.min(this.n - 1, i + 16); j++) { const d = this.dist2(j, x, z); if (d < best) { best = d; i = j; } }
    } else {
      let d0 = this.dist2(i, x, z);
      for (let stepK = 8; stepK >= 1; stepK >>= 1) {
        for (;;) {
          const a = i + stepK < this.n ? this.dist2(i + stepK, x, z) : Infinity;
          const b = i - stepK >= 0 ? this.dist2(i - stepK, x, z) : Infinity;
          if (a < d0 && a <= b) { i += stepK; d0 = a; } else if (b < d0) { i -= stepK; d0 = b; } else break;
        }
      }
    }
    const dx = x - this.px[i], dz = z - this.pz[i];
    const s = this.sAt(i) + dx * this.tx[i] + dz * this.tz[i];
    const d = -dx * this.tz[i] + dz * this.tx[i];
    return { s, d, i };
  }
  // keep the hero near the way: past the side limit an unseen wall
  clampPlayer(p) {
    const far = this.lx === undefined || Math.abs(p.x - this.lx) + Math.abs(p.z - this.lz) > 4;
    const pr = this.project(p.x, p.z, far ? -1 : this.hint);
    this.hint = pr.i;
    const f = this.frame(pr.s);
    const nx = -f.tz, nz = f.tx;
    const lim = this.lerp(this.cw, pr.s);
    if (Math.abs(pr.d) > lim) {
      const sg = Math.sign(pr.d), over = Math.abs(pr.d) - lim;
      p.x -= nx * sg * over; p.z -= nz * sg * over;
      const vn = (p.vx * nx + p.vz * nz) * sg;
      if (vn > 0) { p.vx -= nx * sg * vn; p.vz -= nz * sg * vn; }
    }
    let ds = 0;
    if (pr.s < this.sMin) ds = this.sMin - pr.s; else if (pr.s > this.sMax) ds = this.sMax - pr.s;
    if (ds) {
      p.x += f.tx * ds; p.z += f.tz * ds;
      const vt = p.vx * f.tx + p.vz * f.tz;
      if (vt * ds < 0) { p.vx -= f.tx * vt; p.vz -= f.tz * vt; }
    }
    this.lx = p.x; this.lz = p.z;
  }
  waterAt() { return JUNGLE.WATER; }
  // the land as drawn at (s, d): the bed of the water, then the banks (or the gorge's walls)
  groundH(s, d) {
    const a = Math.abs(d), hw = this.halfW(s);
    if (a < hw) {
      const k = a / Math.max(1, hw);
      return -0.6 - 2.2 * (1 - k * k);
    }
    const e = a - hw, bh = this.bank(s);
    const gorge = smooth(PLAN.GORGE - 40, PLAN.GORGE + 20, s) * (1 - smooth(PLAN.TEMPLE - 50, PLAN.TEMPLE + 40, s));
    // a gorge rises as a cliff; the forest banks gently
    const rise = mix(smooth(0, 9, e), smooth(0, 3.5, e), gorge);
    let h = -0.6 + (bh + 0.6) * rise;
    h += e * 0.05 * (1 - gorge) + 6 * smooth(30, 140, e) + 14 * smooth(120, 320, e);
    return h;
  }
  // widen the side limit where the platforms are (and a little round them)
  // (air: points the hero flies or swings through, { x, z, r })
  coverPlatforms(cols, air = []) {
    const extra = new Float32Array(this.n);
    const list = [];
    for (const c of cols) {
      if (!c.render || c.kind === 'ground' || c.kind === 'wall') continue;
      list.push(c.bnd || { x: c.x, z: c.z, r: c.br });
    }
    for (const a of air) list.push(a);
    for (const b of list) {
      const pr = this.project(b.x, b.z);
      const reach = Math.abs(pr.d) + b.r + 1.6;
      const i0 = Math.max(0, Math.floor(this.fi(pr.s - b.r - 2))), i1 = Math.min(this.n - 1, Math.ceil(this.fi(pr.s + b.r + 2)));
      for (let i = i0; i <= i1; i++) if (reach > extra[i]) extra[i] = reach;
    }
    // (smoothed along the way: no sudden notches in the unseen wall)
    for (let i = 0; i < this.n; i++) {
      let m = 0;
      for (let j = Math.max(0, i - 8); j <= Math.min(this.n - 1, i + 8); j++) if (extra[j] > m) m = extra[j];
      this.cw[i] = Math.max(6, m);
    }
  }
}
