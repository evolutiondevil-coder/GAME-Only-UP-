// The river's course: a smooth centre line that winds upstream from a lake in
// the valley to a spring above a waterfall, sampled every half metre, with the
// water level, the width of the water and the height of the banks along it.
//
// "s" is the distance along the centre line (0 = the start pier on the lake),
// "d" is the signed distance to the side of it (positive = left bank).
import { TAU } from '../config.js';

export const DS = 0.5;

// The river was first laid out about a kilometre long. Its first four parts
// (the lake, the ford, the rapids and the flooded forest) are now 5.25 times
// as long (1.7 before), and the pool and the stream to the spring have a
// little more room: about 6 km of way in all. RS() turns a place on the first
// plan into the same place on the longer river.
export const RIVER_SCALE = 5.25;
export const RS = (s) => s * RIVER_SCALE;

// The plan of the route (metres along the river).
const WEIR = Math.round(RS(392)), POOL = Math.round(RS(880)), FALL = POOL + 100, SPRING = FALL + 64;
export const PLAN = Object.freeze({
  S0: -150, S1: SPRING + 78,
  LAKE_END: RS(190),      // zone 2: the ford
  WEIR,                   // the mill weir (the water wheel lifts you over it)
  RAPIDS: WEIR + 4,       // zone 3: the rapids (from the mill dock)
  FOREST: RS(650),        // zone 4: the flooded forest
  POOL,                   // zone 5: the waterfall pool
  FALL,                   // front of the waterfall
  RECESS: 3.5,            // the hollow behind the falling water
  SPRING,                 // the spring basin (the goal)
  WEIR_H: 5.5,
  FALL_H: 32,
});
// steps in the rapids (none near the rope bridge at RS(598))
export const CASCADES = Object.freeze([[RS(429), 1.2], [RS(460), 1.5], [RS(492), 1.3], [RS(523), 1.6], [RS(554), 1.3], [RS(584), 1.4], [RS(626), 1.1]]);

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lin = (a, b, x) => clamp01((x - a) / (b - a));
const step = (s, c, w) => smooth(c - w / 2, c + w / 2, s);
const mix = (a, b, k) => a + (b - a) * k;

function heading(s) {
  // nearly straight across the lake and up to the falls, winding in between
  const amp = 0.12 + 0.88 * smooth(RS(150), RS(240), s) - 0.72 * smooth(PLAN.POOL - 30, PLAN.POOL + 35, s);
  return -Math.PI / 2 + amp * (0.55 * Math.sin(TAU * s / 330 + 0.4) + 0.32 * Math.sin(TAU * s / 150 + 2.1));
}

// water level without the waterfall (shared by the drawn and the deadly water)
function baseWater(s) {
  const P = PLAN;
  let w = 2.4 * lin(P.LAKE_END, P.WEIR - 4, s);
  w += P.WEIR_H * step(s, P.WEIR, 0.8);
  w += 4.0 * lin(P.WEIR + 10, P.FOREST, s);
  for (const [sc, h] of CASCADES) w += h * step(s, sc, 2.4);
  w += 3.0 * lin(P.FOREST, P.POOL, s);
  w += 1.2 * lin(P.FALL + 6, P.SPRING, s);
  return w;
}

function halfWidth(s) {
  const P = PLAN;
  // the lake: an oval
  const u = (s - RS(85)) / RS(97);
  const lake = Math.abs(u) < 1 ? 52 * Math.sqrt(1 - u * u) : 0;
  let w = 14 + 1.5 * Math.sin(s / 19);
  w = mix(w, 16, smooth(P.WEIR - 24, P.WEIR - 2, s));                 // mill pond
  w = mix(w, 10 + 1.2 * Math.sin(s / 23), smooth(P.WEIR + 6, P.WEIR + 33, s));
  w = mix(w, 24 + 2 * Math.sin(s / 31), smooth(P.FOREST - 10, P.FOREST + 22, s)); // flooded forest
  w = mix(w, 29, smooth(P.POOL - 8, P.POOL + 25, s));                 // the pool under the falls
  if (s >= P.FALL + P.RECESS) {
    w = mix(6.5, 3.2, smooth(P.FALL + 8, P.FALL + 22, s));    // the stream from the spring
    const v = (s - P.SPRING) / 6;
    if (s > P.SPRING) w = Math.abs(v) < 1 ? Math.max(3.2 * (1 - v), 6 * Math.sqrt(1 - v * v)) : 0;
    else if (Math.abs(v) < 1) w = Math.max(w, 6 * Math.sqrt(1 - v * v));
  }
  return Math.max(lake, w * smooth(RS(150), RS(176), s));
}

function bankHeight(s) {
  const P = PLAN;
  let b = 1.1;
  b = mix(b, 1.6, smooth(RS(170), RS(200), s));
  b = mix(b, 2.8, smooth(P.WEIR - 17, P.WEIR + 3, s));
  b = mix(b, 4.2, smooth(P.WEIR + 8, P.WEIR + 38, s));
  b = mix(b, 0.9, smooth(P.FOREST - 10, P.FOREST + 20, s));
  b = mix(b, 31, smooth(P.POOL, P.FALL - 27, s));
  if (s >= P.FALL + P.RECESS) b = mix(2.2, 1.6, smooth(P.FALL + 10, P.SPRING, s));
  return b;
}
function bankWidth(s) {
  const P = PLAN;
  let w = 7;
  w = mix(w, 5, smooth(RS(170), RS(200), s));
  w = mix(w, 3.2, smooth(P.WEIR + 8, P.WEIR + 38, s));
  w = mix(w, 7, smooth(P.FOREST - 10, P.FOREST + 20, s));
  w = mix(w, 9, smooth(P.POOL, P.FALL - 27, s));
  if (s >= P.FALL + P.RECESS) w = 3;
  return w;
}

export class Course {
  constructor() {
    const P = PLAN;
    this.S0 = P.S0; this.S1 = P.S1;
    const n = this.n = Math.round((this.S1 - this.S0) / DS) + 1;
    this.px = new Float64Array(n); this.pz = new Float64Array(n);
    this.tx = new Float64Array(n); this.tz = new Float64Array(n);
    this.hw = new Float32Array(n); this.bk = new Float32Array(n); this.bw = new Float32Array(n);
    this.wl = new Float32Array(n);   // drawn water level
    this.wd = new Float32Array(n);   // water level that counts as "fell in" (the hollow behind the falls is low)
    this.cw = new Float32Array(n);   // how far to the side the hero may go
    const i0 = Math.round(-this.S0 / DS);
    for (let i = 0; i < n; i++) {
      const s = this.sAt(i), a = heading(s);
      this.tx[i] = Math.cos(a); this.tz[i] = Math.sin(a);
      this.hw[i] = halfWidth(s); this.bk[i] = bankHeight(s); this.bw[i] = bankWidth(s);
      const b = baseWater(s);
      this.wl[i] = b + P.FALL_H * step(s, P.FALL, 0.6);
      this.wd[i] = b + (s >= P.FALL + P.RECESS ? P.FALL_H : 0);
    }
    // integrate the centre line out from s = 0 (midpoint rule)
    this.px[i0] = 0; this.pz[i0] = 0;
    for (let i = i0 + 1; i < n; i++) {
      const a = heading(this.sAt(i) - DS / 2);
      this.px[i] = this.px[i - 1] + Math.cos(a) * DS; this.pz[i] = this.pz[i - 1] + Math.sin(a) * DS;
    }
    for (let i = i0 - 1; i >= 0; i--) {
      const a = heading(this.sAt(i) + DS / 2);
      this.px[i] = this.px[i + 1] - Math.cos(a) * DS; this.pz[i] = this.pz[i + 1] - Math.sin(a) * DS;
    }
    for (let i = 0; i < n; i++) this.cw[i] = this.hw[i] + 0.6;
    this.sMin = -9; this.sMax = P.SPRING + 7;
    this.hint = i0;
  }

  sAt(i) { return this.S0 + i * DS; }
  fi(s) { return Math.max(0, Math.min(this.n - 1.0001, (s - this.S0) / DS)); }
  lerp(arr, s) { const f = this.fi(s), i = Math.floor(f), k = f - i; return arr[i] + (arr[i + 1] - arr[i]) * k; }
  W(s) { return this.lerp(this.wl, s); }
  Wd(s) { return this.lerp(this.wd, s); }
  halfW(s) { return this.lerp(this.hw, s); }
  bank(s) { return this.lerp(this.bk, s); }
  // highest water in [s0, s1] (to see a cascade coming)
  maxW(s0, s1) {
    let m = -Infinity;
    for (let i = Math.floor(this.fi(s0)), e = Math.ceil(this.fi(s1)); i <= e; i++) if (this.wd[i] > m) m = this.wd[i];
    return m;
  }
  // point on the centre line and its unit tangent
  frame(s) {
    const f = this.fi(s), i = Math.floor(f), k = f - i;
    const tx = this.tx[i] + (this.tx[i + 1] - this.tx[i]) * k, tz = this.tz[i] + (this.tz[i + 1] - this.tz[i]) * k;
    const l = Math.hypot(tx, tz) || 1;
    return { x: this.px[i] + (this.px[i + 1] - this.px[i]) * k, z: this.pz[i] + (this.pz[i + 1] - this.pz[i]) * k, tx: tx / l, tz: tz / l };
  }
  // (s, d) -> world; the left normal is (-tz, tx)
  toWorld(s, d) {
    const f = this.frame(s);
    return { x: f.x - f.tz * d, z: f.z + f.tx * d, tx: f.tx, tz: f.tz };
  }
  dist2(i, x, z) { const dx = x - this.px[i], dz = z - this.pz[i]; return dx * dx + dz * dz; }
  // world -> (s, d). With a hint (the sample found last time) it only walks
  // downhill from there, which is all a moving hero ever needs.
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

  // keep the hero inside the river valley: the banks are walls
  clampPlayer(p) {
    // after a jump across the map (a checkpoint, a loaded save, a zone in
    // practice) the walk from the last sample could stop in the wrong street:
    // then look along the whole route again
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

  // "fell into the water" level at a point (camera floor, splash, rescue)
  waterAt(x, z, hint) {
    const pr = this.project(x, z, hint === undefined ? this.hint : hint);
    return this.Wd(pr.s);
  }

  // Height of the ground (river bed, banks, hills) at (s, d). The far terrain
  // follows a blurred water level, so the step of the falls becomes a long
  // escarpment far from the river instead of a wall across the whole valley.
  groundH(s, d) {
    const a = Math.abs(d), hw = this.halfW(s), bw = this.lerp(this.bw, s);
    const w = this.Wd(s);
    if (a < hw) {
      const k = a / Math.max(1, hw);
      return w - 0.5 - 1.3 * (1 - k * k) * Math.min(1, hw / 8);
    }
    const e = a - hw;
    const bh = this.bank(s);
    let h = w - 0.5 + (bh + 0.5) * smooth(0, bw, e);
    if (e > bw) {
      const f = e - bw;
      h += f * 0.04 + 16 * smooth(25, 160, f) + 30 * smooth(140, 320, f);
    }
    return h;
  }

  // widen the side limit where the route itself goes (pillar, bridges)
  coverPlatforms(cols) {
    const extra = new Float32Array(this.n);
    for (const c of cols) {
      if (!c.render || c.kind === 'ground') continue;
      const b = c.bnd || { x: c.x, z: c.z, r: c.br };
      const pr = this.project(b.x, b.z);
      const reach = Math.abs(pr.d) + b.r + 1.2;
      const i0 = Math.max(0, Math.floor(this.fi(pr.s - b.r - 1))), i1 = Math.min(this.n - 1, Math.ceil(this.fi(pr.s + b.r + 1)));
      for (let i = i0; i <= i1; i++) if (reach > extra[i]) extra[i] = reach;
    }
    for (let i = 0; i < this.n; i++) this.cw[i] = Math.max(this.hw[i] + 0.6, extra[i]);
  }
}
