// THE TOWN: the centre line of the way, sampled every half metre (as the
// jungle's), with how far to the side the hero may go and the land round it:
// flat ground under the fog where the town and the clearings are, the
// forest's hills rising further out.
//
// "s" is the distance along the centre line, "d" the signed distance to the
// side of it (positive = to the left).
import { TOWN, townHeight } from './townConfig.js';

export const DS = 0.5;
const TAU = Math.PI * 2;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;

const Z = TOWN.ZONES;
export const PLAN = Object.freeze({
  S0: -60, S1: TOWN.S_END + 90,
  ROAD: 0, MAIN: Z[1].s0, HOUSES: Z[2].s0, CEMETERY: Z[3].s0, FOREST: Z[4].s0, MILL: Z[5].s0, TOWERS: Z[6].s0,
  END: TOWN.S_END,
});

// the way winds about, but never back on itself (straighter down the main street)
function heading(s) {
  const P = PLAN;
  const street = smooth(P.MAIN - 60, P.MAIN, s) * (1 - smooth(P.HOUSES - 80, P.HOUSES, s));
  const k = 1 - 0.7 * street;
  return k * (0.5 * Math.sin(TAU * s / 1300 + 0.6) + 0.38 * Math.sin(TAU * s / 470 + 1.9) + 0.12 * Math.sin(TAU * s / 180 + 0.4)) + 0.25 * street;
}
// how far to the side the way may weave (the flat ground under the fog)
function flatHalf(s) {
  const P = PLAN;
  let w = 18 + 3 * Math.sin(s / 41);
  w = mix(w, 15, smooth(P.MAIN - 40, P.MAIN, s) * (1 - smooth(P.HOUSES - 40, P.HOUSES, s)));  // between the shop fronts
  w = mix(w, 22, smooth(P.HOUSES, P.HOUSES + 60, s) * (1 - smooth(P.CEMETERY - 40, P.CEMETERY, s)));
  w = mix(w, 20, smooth(P.FOREST - 40, P.FOREST + 40, s));
  w = mix(w, 26, smooth(P.TOWERS - 40, P.TOWERS + 40, s));
  return w;
}
// the hills beyond: low in the town, higher round the forest and the towers' hill
function bankHeight(s) {
  const P = PLAN;
  let b = 6;
  b = mix(b, 2, smooth(P.MAIN - 60, P.MAIN, s) * (1 - smooth(P.CEMETERY - 60, P.CEMETERY, s)));
  b = mix(b, 14, smooth(P.FOREST - 60, P.FOREST + 60, s) * (1 - smooth(P.MILL - 80, P.MILL, s)));
  b = mix(b, 10, smooth(P.TOWERS - 60, P.TOWERS + 60, s));
  return b;
}

export class TownCourse {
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
      this.hw[i] = flatHalf(s); this.bk[i] = bankHeight(s);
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
  W() { return TOWN.WATER; }
  Wd() { return TOWN.WATER; }
  halfW(s) { return this.lerp(this.hw, s); }
  bank(s) { return this.lerp(this.bk, s); }
  way(s) { return townHeight(s); }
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
  waterAt() { return TOWN.WATER; }
  // the land as drawn at (s, d): the flat ground under the fog, then the hills
  groundH(s, d) {
    const a = Math.abs(d), hw = this.halfW(s);
    const e = a - hw - 14;
    let h = TOWN.GROUND;
    if (e > 0) h += this.bank(s) * smooth(0, 70, e) + 16 * smooth(60, 260, e);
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
