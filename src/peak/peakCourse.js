// FROM THE SEA TO THE SUMMIT: the centre line of the way over the island,
// sampled every half metre, and the island itself: one height for every point
// (x, z), made from the way: the water runs under the steps, the paths lie on
// the ground, the slopes between two passes of the way join them.
//
// Along the way it is one of two kinds, in turns:
//   the steps: over the water (the sea, the river, the mist), it is the drop;
//   a path: firm ground to run on, the water beside it (land(x, z)).
// And nowhere does the land lead on past the steps: on the coast every path is
// a cove of its own between cliffs that fall into the sea, further up it is an
// island in the river, its banks steep (`shaped`: laid over the ground once
// the steps stand on it, so that not one of them moves).
import { SC, POINTS } from './peakConfig.js';

export const DS = 0.5;
const TAU = Math.PI * 2;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;
export const SEA = 0, BEACH = 1, MEADOW = 2, FOREST = 3, GORGE = 4, ROCKS = 5, CLOUDS = 6, SNOW = 7;

// ------------------------------------------------------------------ noise
function hash2(i, j) {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  let xf = x - xi, zf = z - zi;
  xf = xf * xf * (3 - 2 * xf); zf = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * xf + (c - a) * zf + (a - b - c + d) * xf * zf;
}
export function fbm(x, z, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x, z); n += a; x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; a *= 0.5; }
  return s / n;
}

// ------------------------------------------------------------------ the centre line
const LINE = (() => {
  const P = POINTS.map(([x, z]) => [x * SC, z * SC]);
  const raw = [], at = [0];
  let len = 0, last = null;
  // (centripetal Catmull-Rom through the points, in small steps)
  for (let i = 0; i + 1 < P.length; i++) {
    const p1 = P[i], p2 = P[i + 1];
    const p0 = i ? P[i - 1] : [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]], p3 = i + 2 < P.length ? P[i + 2] : [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
    const d = (a, b) => Math.sqrt(Math.hypot(a[0] - b[0], a[1] - b[1]));
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    const N = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.25);
    for (let k = 0; k < N; k++) {
      const t = t1 + ((t2 - t1) * k) / N, q = [0, 0];
      for (let c = 0; c < 2; c++) {
        const a1 = ((t1 - t) * p0[c] + (t - t0) * p1[c]) / (t1 - t0), a2 = ((t2 - t) * p1[c] + (t - t1) * p2[c]) / (t2 - t1), a3 = ((t3 - t) * p2[c] + (t - t2) * p3[c]) / (t3 - t2);
        const b1 = ((t2 - t) * a1 + (t - t0) * a2) / (t2 - t0), b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1);
        q[c] = ((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1);
      }
      if (last) len += Math.hypot(q[0] - last[0], q[1] - last[1]);
      raw.push([q[0], q[1], len]); last = q;
    }
    at.push(len);
  }
  return { raw, at, len };
})();
export const S_END = Math.floor(LINE.len / 10) * 10 - 10;
// where the zones start along the way
export const ZONES = Object.freeze(POINTS.flatMap((p, i) => (p[3] === undefined ? [] : [Object.freeze({ s0: i ? Math.round(LINE.at[i]) : 0 })])));
export function peakZoneAt(s) {
  let z = 0;
  for (let i = 0; i < ZONES.length; i++) if (s >= ZONES[i].s0 - 0.01) z = i;
  return z;
}

// round the border of two zones one passes into the other: { a, b, k } (k: how much of b)
const JOIN = 24;
function zoneMix(s, out) {
  const z = peakZoneAt(s);
  out.a = out.b = z; out.k = 0;
  if (z + 1 < ZONES.length && s > ZONES[z + 1].s0 - JOIN) { out.b = z + 1; out.k = smooth(-JOIN, JOIN, s - ZONES[z + 1].s0); }
  else if (z > 0 && s < ZONES[z].s0 + JOIN) { out.a = z - 1; out.k = smooth(-JOIN, JOIN, s - ZONES[z].s0); }
  return out;
}

// a smooth curve through [s, v] that never overshoots
function pchip(X, V) {
  const n = X.length, D = [], M = [];
  for (let i = 0; i + 1 < n; i++) D.push((V[i + 1] - V[i]) / Math.max(1e-6, X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) M.push(i === 0 ? D[0] : i === n - 1 ? D[n - 2] : D[i - 1] * D[i] <= 0 ? 0 : 2 / (1 / D[i - 1] + 1 / D[i]));
  return (x) => {
    if (x <= X[0]) return V[0];
    if (x >= X[n - 1]) return V[n - 1];
    let i = 0; while (x > X[i + 1]) i++;
    const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t;
    return V[i] * (2 * t3 - 3 * t2 + 1) + h * M[i] * (t3 - 2 * t2 + t) + V[i + 1] * (3 * t2 - 2 * t3) + h * M[i + 1] * (t3 - t2);
  };
}
const waterOf = pchip(LINE.at, POINTS.map((p) => p[2]));

// ------------------------------------------------------------------ the paths: where you run on the ground
// (shares of each zone; `side`: on which side of the path the water runs)
const PATH_SHARES = [
  [],
  [[0.02, 0.088], [0.16, 0.245], [0.36, 0.43], [0.53, 0.62], [0.73, 0.80], [0.90, 0.975]],
  [[0.12, 0.18], [0.33, 0.40], [0.56, 0.625], [0.79, 0.855]],
  [[0.03, 0.085], [0.27, 0.325], [0.52, 0.58], [0.76, 0.815]],
  [[0.02, 0.06], [0.49, 0.535], [0.93, 0.985]],
  [[0.12, 0.19], [0.36, 0.43], [0.60, 0.67], [0.84, 0.90]],
  [],
  [[0.018, 0.062], [0.20, 0.25], [0.42, 0.475], [0.66, 0.71], [0.86, 0.905]],
];
const HALF = [0, 6.2, 4.6, 3.8, 3.4, 4.2, 0, 4.0];      // half the width of a path
export const PATHS = Object.freeze(PATH_SHARES.flatMap((list, z) => {
  const s0 = ZONES[z].s0, s1 = z + 1 < ZONES.length ? ZONES[z + 1].s0 : S_END;
  return list.map(([a, b], k) => Object.freeze({ zone: z, s0: Math.round(s0 + (s1 - s0) * a), s1: Math.round(s0 + (s1 - s0) * b), half: HALF[z], side: z === BEACH ? 1 : k % 2 ? 1 : -1 }));
}));
export const pathAt = (s) => PATHS.find((p) => s >= p.s0 && s <= p.s1) || null;

// how high over the water the steps go, by zone: up and down all the while
const LIFT_LO = [0.5, 0.7, 0.6, 1.0, 1.6, 1.6, 2.8, 1.4], LIFT_HI = [2.3, 3.0, 3.0, 6.5, 6.5, 7.0, 6.4, 5.0];
// the water under the steps and beside a path (half its width), its banks (by zone)
const WIDE = [10, 10, 10, 9.5, 8.5, 9.5, 9, 8.5], NARROW = [4.6, 4.6, 4.6, 4.6, 4, 4.6, 4.6, 5], BANKS = [1.7, 1.7, 1.7, 2.4, 4.5, 3.6, 3.4, 3.4];
const RAMP = 16;       // m before a path the way comes down to it
const LAND_UP = 0.9;   // a path lies this high over its water
// the cliffs of the coast: how far from the middle of the way they begin at the ends of a cove, and how much further in the midst of it
const CLIFF = 11, COVE = 15;
const STEEP = [0, 0, 1.3, 1.5, 0, 0.8, 0, 0];      // m the banks of the river rise higher than they were laid (by zone)

export class PeakCourse {
  constructor() {
    this.S0 = -70; this.S1 = S_END + 60;
    const n = this.n = Math.round((this.S1 - this.S0) / DS) + 1;
    const F = () => new Float64Array(n), G = () => new Float32Array(n);
    this.px = F(); this.pz = F(); this.tx = F(); this.tz = F();
    this.lv = G();      // the water's level
    this.wy = G();      // the height the way aims for
    this.wt = G();      // 1 on a path, 0 over the water (the water goes round it)
    this.gd = G();      // the same for its ground (it ends in a short bank)
    this.gh = G();      // how high its ground is
    this.of = G();      // m past the ends of the nearest path (0 on it)
    this.ro = G();      // the middle of the water beside that path, off the way (and the same on its other side)
    this.inn = G();     // m from the nearest end of the path one is on (0 off it)
    this.shaped = false;
    this.hw = G();      // half the width of the water under the steps
    this.hs = G();      // ...and beside a path
    this.bh = G();      // how high its banks are
    this.th = G();      // half the width of the path
    this.cw = G();      // how far to the side the hero may go
    this.zn = new Uint8Array(n);
    this.sMin = -8; this.sMax = S_END + 5.5;
    this.layLine();
    this.layLevels();
    this.layField();
    this.hint = Math.round(-this.S0 / DS);
  }

  layLine() {
    const { raw } = LINE, n = this.n;
    let k = 0;
    for (let i = 0; i < n; i++) {
      const s = this.sAt(i);
      if (s <= 0) { const a = raw[0], b = raw[8], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.px[i] = a[0] + (b[0] - a[0]) / l * s; this.pz[i] = a[1] + (b[1] - a[1]) / l * s; continue; }
      if (s >= LINE.len) { const a = raw[raw.length - 9], b = raw[raw.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.px[i] = b[0] + (b[0] - a[0]) / l * (s - LINE.len); this.pz[i] = b[1] + (b[1] - a[1]) / l * (s - LINE.len); continue; }
      while (k + 2 < raw.length && raw[k + 1][2] < s) k++;
      const a = raw[k], b = raw[k + 1], u = (s - a[2]) / Math.max(1e-9, b[2] - a[2]);
      this.px[i] = a[0] + (b[0] - a[0]) * u; this.pz[i] = a[1] + (b[1] - a[1]) * u;
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), x = this.px[b] - this.px[a], z = this.pz[b] - this.pz[a], l = Math.hypot(x, z) || 1;
      this.tx[i] = x / l; this.tz[i] = z / l;
    }
  }

  layLevels() {
    const n = this.n;
    let k = 0;
    const m = {};
    for (let i = 0; i < n; i++) {
      const s = this.sAt(i);
      zoneMix(s, m);
      const by = (list) => mix(list[m.a], list[m.b], m.k);
      this.zn[i] = peakZoneAt(s);
      this.lv[i] = waterOf(s);
      // how near a path is (1 on it)
      while (k + 1 < PATHS.length && s > (PATHS[k].s1 + PATHS[k + 1].s0) / 2) k++;
      const p = PATHS[k], off = Math.max(p.s0 - s, s - p.s1, 0);
      const wt = 1 - smooth(1, RAMP, off);
      this.wt[i] = wt;
      this.gd[i] = 1 - smooth(0.3, 2.4, off);
      this.gh[i] = waterOf(Math.min(s, p.s1)) + LAND_UP;     // (past its end it does not climb on)
      this.th[i] = p.half;
      this.of[i] = Math.min(off, 60);
      this.inn[i] = Math.max(0, Math.min(s - p.s0, p.s1 - s));
      this.hw[i] = by(WIDE);
      this.hs[i] = by(NARROW);
      this.ro[i] = p.side * (p.half + by(NARROW) + 3.6);
      this.bh[i] = by(BANKS);
      // up and down, never the same twice; down to the ground at a path
      const w = 0.5 + 0.34 * Math.sin(TAU * s / 173 + 1.9) + 0.22 * Math.sin(TAU * s / 79 + 1.3);
      const up = mix(by(LIFT_LO), by(LIFT_HI), clamp01(w));
      // (a little ahead of the water where a path begins: the steps come up to its level in time)
      const lead = s < p.s0 ? (waterOf(p.s0) - this.lv[i]) * (1 - smooth(3, 34, off)) : 0;
      this.wy[i] = this.lv[i] + lead + mix(up, LAND_UP, 1 - smooth(4, 42, off));
    }
    // (the start's deck and the summit: a little calmer)
    for (let i = 0; i < n; i++) {
      const s = this.sAt(i);
      if (s < 40) this.wy[i] = mix(1.2, this.wy[i], smooth(6, 40, s));
      // (the summit stands free: the walls beside the way go down, one sees all round)
      if (s > S_END - 95) this.bh[i] = mix(this.bh[i], -2.2, smooth(S_END - 95, S_END - 22, s));
      if (s > S_END - 60) this.wy[i] = mix(this.wy[i], waterOf(S_END) + 4.5, smooth(S_END - 60, S_END - 6, s));
    }
    for (let i = 0; i < n; i++) this.cw[i] = this.wt[i] > 0.5 ? this.th[i] + 1.2 : 8;
  }

  // ------------------------------------------------------------------ the land between the passes of the way:
  // the heights of its banks, blurred over the map (each point as the nearest passes have it)
  layField() {
    const G = 18, gx0 = -1130, gz0 = -1150, nx = Math.ceil(2260 / G) + 1, nz = Math.ceil(2560 / G) + 1;
    const top = new Float32Array(nx * nz), dist = new Float32Array(nx * nz), near = new Int32Array(nx * nz);
    const S = [];
    for (let i = 0; i < this.n; i += 24) {
      const z = this.zn[i];
      S.push({ i, x: this.px[i], z: this.pz[i], T: z === SEA ? -7 : z === BEACH ? 3.2 : z === CLOUDS ? this.lv[i] - 70 : this.lv[i] + mix(this.bh[i], LAND_UP, this.wt[i]) });
    }
    const sig2 = 2 * 78 * 78;     // (wide: from one pass up to the next a slope, not a wall)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = gx0 + i * G, z = gz0 + j * G, o = j * nx + i;
      let dm = Infinity, m = 0;
      for (let k = 0; k < S.length; k++) { const dx = S[k].x - x, dz = S[k].z - z, d = dx * dx + dz * dz; if (d < dm) { dm = d; m = k; } }
      let w = 0, t = 0;
      const lim = dm + sig2 * 7;
      for (let k = 0; k < S.length; k++) {
        const dx = S[k].x - x, dz = S[k].z - z, d = dx * dx + dz * dz;
        if (d > lim) continue;
        const e = Math.exp(-(d - dm) / sig2);
        w += e; t += e * S[k].T;
      }
      top[o] = t / w; dist[o] = Math.sqrt(dm); near[o] = S[m].i;
      // (the outer side of the beach is the open sea)
      const q = S[m].i, dq = -(x - this.px[q]) * this.tz[q] + (z - this.pz[q]) * this.tx[q];
      top[o] = mix(top[o], -9, this.seaSide(this.sAt(q)) * smooth(0, 60, dq));
    }
    this.F = { gx0, gz0, G, nx, nz, top, dist, near };
  }
  field(arr, x, z) {
    const F = this.F;
    const fx = Math.max(0, Math.min(F.nx - 1.001, (x - F.gx0) / F.G)), fz = Math.max(0, Math.min(F.nz - 1.001, (z - F.gz0) / F.G));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, o = j * F.nx + i;
    return (arr[o] * (1 - u) + arr[o + 1] * u) * (1 - v) + (arr[o + F.nx] * (1 - u) + arr[o + F.nx + 1] * u) * v;
  }
  /** how much the outer side of the way is the open sea at s (the bay, the beach, the river's mouth) */
  seaSide(s) { return s < ZONES[MEADOW].s0 + JOIN ? 1 : 1 - smooth(JOIN, 130, s - ZONES[MEADOW].s0); }
  /** a place on the way near (x, z), to start looking from */
  nearIndex(x, z) {
    const F = this.F;
    const i = Math.max(0, Math.min(F.nx - 1, Math.round((x - F.gx0) / F.G))), j = Math.max(0, Math.min(F.nz - 1, Math.round((z - F.gz0) / F.G)));
    return F.near[j * F.nx + i];
  }

  // ------------------------------------------------------------------ along the way
  sAt(i) { return this.S0 + i * DS; }
  fi(s) { return Math.max(0, Math.min(this.n - 1.0001, (s - this.S0) / DS)); }
  lerp(arr, s) { const f = this.fi(s), i = Math.floor(f), k = f - i; return arr[i] + (arr[i + 1] - arr[i]) * k; }
  // (the names the river, the jungle and the town know them by)
  W(s) { return this.lerp(this.lv, s); }
  Wd(s) { return this.lerp(this.lv, s); }
  halfW(s) { return this.lerp(this.hw, s); }
  bank(s) { return this.lerp(this.bh, s); }
  way(s) { return this.lerp(this.wy, s); }
  zoneAt(s) { return this.zn[Math.round(this.fi(s))]; }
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
    // (anew: from the nearest sample of the map, then round it)
    if (i < 0 || i >= this.n) i = this.nearIndex(x, z);
    let d0 = this.dist2(i, x, z);
    for (let k = hint < 0 ? 32 : 8; k >= 1; k >>= 1) {
      for (;;) {
        const a = i + k < this.n ? this.dist2(i + k, x, z) : Infinity;
        const b = i - k >= 0 ? this.dist2(i - k, x, z) : Infinity;
        if (a < d0 && a <= b) { i += k; d0 = a; } else if (b < d0) { i -= k; d0 = b; } else break;
      }
    }
    const dx = x - this.px[i], dz = z - this.pz[i];
    return { s: this.sAt(i) + dx * this.tx[i] + dz * this.tz[i], d: -dx * this.tz[i] + dz * this.tx[i], i };
  }

  // ------------------------------------------------------------------ the island
  /** the ground by the way: at s along it and d to the side */
  near(s, d, x, z) {
    const m = zoneMix(s, this.zm || (this.zm = {}));
    const h = this.cross(m.k < 1 ? m.a : m.b, s, d, x, z);
    return m.k > 0 && m.k < 1 ? h + (this.cross(m.b, s, d, x, z) - h) * m.k : h;
  }
  cross(zone, s, d, x, z) {
    const f = this.fi(s), i = Math.floor(f), k = f - i, j = i + 1;
    const L = (a) => a[i] + (a[j] - a[i]) * k;
    const lv = L(this.lv), wt = L(this.wt), gd = L(this.gd), th = L(this.th), wy = L(this.gh);
    if (zone === SEA) return -6.5 - 2.2 * (vnoise(x * 0.02, z * 0.02) - 0.5) * 2;
    if (zone === CLOUDS) return lv - 70;
    // the path itself: a band of even ground
    const onPath = gd * (1 - smooth(th + 0.8, th + 6, Math.abs(d)));
    const wave = (vnoise(x * 0.16, z * 0.16) - 0.5);
    if (zone === BEACH) {
      // the shore: land to the left of the line u = 0, the sea to the right of it; under the steps the sea comes in
      const u = mix(-13, th + 5.5, Math.exp(-Math.max(0, L(this.of) - 0.3) / 4.5)) + 5 * (vnoise(s * 0.03, 7.7) - 0.5) - d;
      let h = u < 0 ? Math.max(-6.5, 0.02 + u * 0.13 - Math.max(0, -u - 18) * 0.08) : 0.02 + u * 0.075 + 2.6 * smooth(16, 46, u) + 2.2 * smooth(20, 34, u) * (vnoise(x * 0.05, z * 0.05) - 0.35);
      if (this.shaped && d < 0) {
        // (the sea reaches the foot of the cliffs: no strip of sand to walk along)
        const of = L(this.of), sea = smooth(6.5, 10, -d) * smooth(5, 13, of);
        h = Math.max(h + (Math.min(h, -1.1) - h) * sea, this.cliff(s, d, x, z, L(this.inn), of));
      }
      const flat = wy + wave * 0.22;
      return h + (flat - h) * onPath;
    }
    // the water: under the steps it ends in a round pool at a path, and goes on beside it
    const hw = L(this.hw), hs = L(this.hs), of = L(this.of), bh = L(this.bh);
    // (an island: the water runs down both sides of a path)
    const ro = this.ro[i], beside = this.shaped ? Math.abs(d) - Math.abs(ro) : d - ro;
    const e = Math.min((of >= hw ? Math.abs(d) : Math.hypot(d, hw - of)) - hw, of > 30 ? 99 : Math.hypot(beside, Math.max(0, of - 5)) - hs)
      + (vnoise(x * 0.09 + 9, z * 0.09) - 0.5) * 2.4 * (1 - onPath);
    const deep = zone === SNOW ? 15 : zone === GORGE ? 1.6 : 1.3;
    const bw = zone === GORGE ? 5 : zone === SNOW ? 5 : this.shaped ? 4.6 : 6;
    const top = lv + bh + wave * 0.5 + (this.shaped ? STEEP[zone] * smooth(5, 9, Math.abs(d)) : 0);
    const land = top + (wy + wave * 0.16 - top) * onPath;
    const low = lv - (zone === SNOW ? 3 : 0.35);
    if (e < 0) { const q = Math.max(0, 1 + e / 6); return low - deep * (1 - q * q * q * q) * (1 - onPath) + (land - low) * onPath; }
    return low + (land - low) * Math.max(onPath, smooth(0, bw, e));
  }
  /** the coast where it falls into the sea: rock from the foot up, grass on top (inn, of: how far into the cove, how far past its end) */
  cliff(s, d, x, z, inn, of) {
    const n = vnoise(x * 0.045, z * 0.045), wide = COVE * smooth(2, 36, inn), open = smooth(14, 60, of);
    const q = -d - CLIFF - wide - 7 * open * vnoise(s * 0.028, 21.3) - 2.6 * n;
    if (q < -1) return -99;
    // (one wall, without a ledge: nobody walks along it)
    const H = mix(9.5 + 6 * vnoise(s * 0.017, 4.4), 11, smooth(8, 40, inn)) + 3 * (vnoise(x * 0.11, z * 0.11) - 0.5);
    return -2.2 + (H + 2.2) * smooth(-1, 5.8, q) * (1 - 0.35 * smooth(18, 60, q));
  }
  /** the height of the land at any point (last: what the way is like there) */
  height(x, z, hint = -1) {
    let fd = this.field(this.F.dist, x, z);
    let far = this.field(this.F.top, x, z);
    const last = this.last || (this.last = { s: 0, d: 0, near: false, hint: -1 });
    last.near = false; last.hint = -1;
    // down to the sea beyond the outer passes (a ragged coast); crags and hills between them
    const wild = smooth(16, 60, fd), high = smooth(60, 330, far);
    const bay = (fbm(x * 0.0042 + 5, z * 0.0042, 3) - 0.5) * 2;
    far -= (far + 9) * smooth(70, 300, fd + bay * 150 * smooth(50, 120, fd));
    const rid = 1 - Math.abs(2 * fbm(x * 0.0105 + 3, z * 0.0105 - 5, 4) - 1);
    // (gullies down the steep sides, each its own way: the mountain is no cake of layers)
    const gul = 1 - Math.abs(2 * fbm(x * 0.0052 - 11, z * 0.0052 + 4, 3) - 1);
    if (far > -6) far += wild * ((gul - 0.7) * 62 * high * smooth(24, 90, fd) + (fbm(x * 0.012, z * 0.012, 3) - 0.45) * mix(16, 34, high) + (rid - 0.62) * mix(4, 78, high)) * smooth(-6, 6, far);
    if (fd > 130) return far;
    const pr = this.project(x, z, hint), i = pr.i;
    last.s = pr.s; last.d = pr.d; last.near = true; last.hint = i;
    const a = Math.abs(pr.d), m = zoneMix(pr.s, this.zm || (this.zm = {}));
    // (on the outer side of the beach, and by the river's mouth: the open sea)
    const shore = this.seaSide(pr.s);
    const sea = m.a === SEA ? 1 - (m.b === SEA ? 0 : m.k) : 0;
    if (shore > 0 && (pr.d > 0 || sea > 0)) far += (-9 - far) * shore * Math.max(sea, smooth(0, 40, pr.d)) * (1 - smooth(76, 128, fd));
    // (behind the cliffs of the coast firm land, no pools of the sea in it)
    if (this.shaped && m.a === BEACH && pr.d < 0 && far < 7) far += (7 - far) * 0.8 * smooth(20, 40, -pr.d) * (1 - smooth(95, 128, fd));
    const reach = (q) => (q === BEACH ? 34 : q === SEA ? 45 : q === CLOUDS ? 0 : mix(this.hw[i], Math.abs(this.ro[i]) + this.hs[i], this.wt[i]) + (q === SNOW ? 10 : 5));
    const wide = (q) => (q === BEACH || q === SEA ? 60 : q === SNOW ? 22 : 30);
    const e = a - mix(reach(m.a), reach(m.b), m.k);
    // (under the clouds the slope falls away far below the way)
    const abyss = m.a === CLOUDS ? 1 - (m.b === CLOUDS ? 0 : m.k) : m.b === CLOUDS ? m.k : 0;
    if (abyss > 0) far = mix(far, Math.min(far, this.lv[i] - 42 + Math.max(0, a - 20) * 1.6), abyss);
    if (m.a === CLOUDS && m.b === CLOUDS) return far;
    const h = this.near(pr.s, pr.d, x, z);
    let out = h + (far - h) * smooth(0, mix(wide(m.a), wide(m.b), m.k), e);
    // the gorge: walls of rock on both sides
    if (m.a === GORGE || m.b === GORGE) {
      const g0 = ZONES[GORGE].s0, g1 = ZONES[ROCKS].s0;
      const w = smooth(-3, 9, e) * (1 - smooth(20, 52, e)) * smooth(g0, g0 + 90, pr.s) * (1 - smooth(g1 - 60, g1, pr.s)) * (1 - 0.75 * this.wt[i]);
      out += w * (16 + 20 * fbm(x * 0.03, z * 0.03, 3));
    }
    return out;
  }
  /** firm ground to stand on at (x, z): its height, or -Infinity where the steps go over the water */
  land(x, z) {
    const pr = this.project(x, z, this.landHint === undefined ? -1 : this.landHint);
    this.landHint = pr.d * pr.d > 3600 ? -1 : pr.i;
    if (this.gd[pr.i] < 0.3 || Math.abs(pr.d) > this.th[pr.i] + 4) return -Infinity;
    const h = this.near(pr.s, pr.d, x, z);
    return h > this.lv[pr.i] + 0.12 ? h : -Infinity;
  }

  // ------------------------------------------------------------------ the hero stays near the way
  clampPlayer(p) {
    const far = this.lx === undefined || Math.abs(p.x - this.lx) + Math.abs(p.z - this.lz) > 4;
    const pr = this.project(p.x, p.z, far ? -1 : this.hint);
    this.hint = pr.i;
    const f = this.frame(pr.s), nx = -f.tz, nz = f.tx;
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
  // widen the side limit where the platforms are (and a little round them)
  // (air: points the hero flies or swings through, { x, z, r })
  coverPlatforms(cols, air = []) {
    const extra = new Float32Array(this.n), list = [];
    for (const c of cols) { if (!c.render || c.kind === 'ground') continue; list.push(c.bnd || { x: c.x, z: c.z, r: c.br }); }
    for (const a of air) list.push(a);
    for (const b of list) {
      const pr = this.project(b.x, b.z);
      const reach = Math.abs(pr.d) + b.r + 1.6;
      const i0 = Math.max(0, Math.floor(this.fi(pr.s - b.r - 2))), i1 = Math.min(this.n - 1, Math.ceil(this.fi(pr.s + b.r + 2)));
      for (let i = i0; i <= i1; i++) if (reach > extra[i]) extra[i] = reach;
    }
    for (let i = 0; i < this.n; i++) {
      let m = 0;
      for (let j = Math.max(0, i - 8); j <= Math.min(this.n - 1, i + 8); j++) if (extra[j] > m) m = extra[j];
      this.cw[i] = Math.max(this.wt[i] > 0.5 ? this.th[i] + 1.2 : 6, m);
    }
  }
}
