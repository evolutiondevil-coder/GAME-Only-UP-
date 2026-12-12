// The neon city's route: a centre line through the night megapolis, from the
// rooftops of the old quarter, along the neon avenue and the skyway, through
// the club district to the Zenith tower, sampled every half metre.
//
// "s" is the distance along the centre line (0 = the first roof), "d" the
// signed distance to the side of it (positive = left). The streets far below
// are the drop: falling under the "void level" of a place is a fall, as the
// water is on the river.
export const DS = 0.5;

// The route was first laid out about 860 m long, to the Zenith tower. The
// streets before the tower (the roofs, the avenue, the skyway and the club
// district) are now 6.2 times as long (1.64 before), about 6 km of way in
// all; the tower and its plaza keep their size. CS() turns a place on the
// first plan into the same place now.
export const CITY_SCALE = 6.2;
export const CS = (s) => s * CITY_SCALE;

// The plan of the route (metres along the centre line).
const ZENITH = CS(812);
export const CPLAN = Object.freeze({
  S0: -90, S1: ZENITH + 198,
  AVENUE: CS(205),  // zone 2: the neon avenue (holo billboards, signs, flying cars, drones)
  SKYWAY: CS(400),  // zone 3: the skyway (deck pieces, cars along the lanes, boosters, grav beams)
  BEAT: CS(615),    // zone 4: the club district (tiles that play to the beat, speakers)
  ZENITH,           // zone 5: the plaza of the Zenith tower
  TOWER_S: ZENITH + 50, // the centre of the tower
  TOWER_A: 10,      // half the width of the tower
  PLAZA_R: 31,      // the open space round the tower
});

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;

// straight streets with rounded corners: north, east, north, then west to the tower
const TURNS = [[CS(150), CS(186), Math.PI / 2], [CS(372), CS(404), -Math.PI / 2], [CS(585), CS(621), -Math.PI / 2], [ZENITH - 52, ZENITH - 22, 0.35]];
function heading(s) {
  let a = -Math.PI / 2;
  for (const [s0, s1, da] of TURNS) a += da * smooth(s0, s1, s);
  // a gentle wander inside the streets
  return a + 0.05 * Math.sin(s / 41) * (1 - smooth(ZENITH - 32, ZENITH, s));
}

// half the width of the open air the route may use
function halfWidth(s) {
  const P = CPLAN;
  let w = 9.5;
  w = mix(w, 14, smooth(P.AVENUE - 7, P.AVENUE + 17, s));     // the avenue
  w = mix(w, 12.5, smooth(P.SKYWAY - 4, P.SKYWAY + 20, s));   // the skyway
  w = mix(w, 11.5, smooth(P.BEAT - 5, P.BEAT + 19, s));       // the club district
  const u = (s - P.TOWER_S) / P.PLAZA_R;
  if (Math.abs(u) < 1) w = Math.max(w, P.PLAZA_R * Math.sqrt(1 - u * u));
  return w;
}

// where the route means to be in height (the generator follows it; lifts and
// cars take the big steps)
export function heightPlan(s) {
  const P = CPLAN;
  let h = 26 + 1.8 * Math.sin(s / 23);
  h = mix(h, 31 + 2.5 * Math.sin(s / 29), smooth(P.AVENUE - 10, P.AVENUE + 25, s));
  h = mix(h, 34, smooth(P.SKYWAY - 5, P.SKYWAY + 20, s));
  h = mix(h, 34 + 2.2 * Math.sin((s - P.BEAT) / 17), smooth(P.BEAT, P.BEAT + 25, s) * (1 - smooth(P.ZENITH - 32, P.ZENITH - 7, s)));
  return h;
}

export class CityCourse {
  constructor() {
    const P = CPLAN;
    this.S0 = P.S0; this.S1 = P.S1;
    const n = this.n = Math.round((this.S1 - this.S0) / DS) + 1;
    this.px = new Float64Array(n); this.pz = new Float64Array(n);
    this.tx = new Float64Array(n); this.tz = new Float64Array(n);
    this.hw = new Float32Array(n);
    this.cw = new Float32Array(n);   // how far to the side the hero may go
    this.vd = new Float32Array(n);   // the void level: lower than this is a fall
    const i0 = Math.round(-this.S0 / DS);
    for (let i = 0; i < n; i++) {
      const s = this.sAt(i), a = heading(s);
      this.tx[i] = Math.cos(a); this.tz[i] = Math.sin(a);
      this.hw[i] = halfWidth(s);
      this.vd[i] = -50;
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
    for (let i = 0; i < n; i++) this.cw[i] = this.hw[i] + 0.6;
    this.sMin = -8; this.sMax = P.TOWER_S + P.PLAZA_R - 3;
    this.hint = i0;
  }

  sAt(i) { return this.S0 + i * DS; }
  fi(s) { return Math.max(0, Math.min(this.n - 1.0001, (s - this.S0) / DS)); }
  lerp(arr, s) { const f = this.fi(s), i = Math.floor(f), k = f - i; return arr[i] + (arr[i + 1] - arr[i]) * k; }
  halfW(s) { return this.lerp(this.hw, s); }
  Vd(s) { return this.lerp(this.vd, s); }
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
      // stuck in the wrong part of the route (the point jumped far): search it all
      const far = this.hw[i] + 30;
      if (d0 > far * far) return this.project(x, z, -1);
    }
    const dx = x - this.px[i], dz = z - this.pz[i];
    const s = this.sAt(i) + dx * this.tx[i] + dz * this.tz[i];
    const d = -dx * this.tz[i] + dz * this.tx[i];
    return { s, d, i };
  }

  // keep the hero inside the open air of the route: the facades are walls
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

  // the void level at a point (falls, camera floor, the rescue bubble)
  voidAt(x, z, hint) {
    const pr = this.project(x, z, hint === undefined ? this.hint : hint);
    return this.Vd(pr.s);
  }

  // widen the side limit where the route itself goes
  coverPlatforms(cols) {
    const extra = new Float32Array(this.n);
    for (const c of cols) {
      if (!c.route) continue;
      const b = c.bnd || { x: c.x, z: c.z, r: c.br };
      const pr = this.project(b.x, b.z);
      const reach = Math.abs(pr.d) + b.r + 1.2;
      const i0 = Math.max(0, Math.floor(this.fi(pr.s - b.r - 1))), i1 = Math.min(this.n - 1, Math.ceil(this.fi(pr.s + b.r + 1)));
      for (let i = i0; i <= i1; i++) if (reach > extra[i]) extra[i] = reach;
    }
    for (let i = 0; i < this.n; i++) this.cw[i] = Math.max(this.hw[i] + 0.6, extra[i]);
  }

  // The void level from the route: a few metres under the lowest step near
  // each place (looked for a little way along the route both ways).
  setVoid(tops) {
    const low = new Float32Array(this.n).fill(Infinity);
    for (const t of tops) {
      const i0 = Math.max(0, Math.floor(this.fi(t.s - 14))), i1 = Math.min(this.n - 1, Math.ceil(this.fi(t.s + 14)));
      for (let i = i0; i <= i1; i++) if (t.top < low[i]) low[i] = t.top;
    }
    let last = 20;
    for (let i = 0; i < this.n; i++) { if (low[i] === Infinity) low[i] = last; else last = low[i]; }
    for (let i = this.n - 1; i >= 0; i--) if (!Number.isFinite(low[i])) low[i] = 20;
    for (let i = 0; i < this.n; i++) this.vd[i] = low[i] - 4.5;
  }
}
