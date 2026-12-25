// What the menu's little worlds are built of: plain shapes put together into
// one mesh for each island, with their colours, their shine and the soft shade
// of the corners kept in the points themselves. So an island is one draw, all
// of them share one material, and there is no picture to load.
//
// A place to put things on is a node: { k: the kit (the mesh being built), m: where }.
import * as THREE from 'three';

const PI = Math.PI, TAU = PI * 2;
let seed = 7;
export const srand = (s) => { seed = s; };
export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

// ------------------------------------------------------------ shapes
// (each made once; a shape is { p, n, i }: points, normals, triangles)
const made = new Map();
const once = (key, f) => { let g = made.get(key); if (!g) made.set(key, g = f()); return g; };
const take = (g) => ({ p: g.attributes.position.array, n: g.attributes.normal.array, i: g.index ? g.index.array : null });
export const cyl = (a, b, h, n = 24, open = false) => once(`c${a}|${b}|${h}|${n}|${open}`, () => take(new THREE.CylinderGeometry(a, b, h, n, 1, open)));
export const cone = (a, h, n = 20) => once(`k${a}|${h}|${n}`, () => take(new THREE.ConeGeometry(a, h, n)));
export const ball = (a, n = 16) => once(`b${a}|${n}`, () => take(new THREE.SphereGeometry(a, n, Math.max(6, Math.round(n * 0.7)))));
export const dome = (a, n, arc) => once(`d${a}|${n}|${arc}`, () => take(new THREE.SphereGeometry(a, n, Math.round(n * 0.4), 0, TAU, 0, arc)));
export const tor = (R, a, n = 40, q = 7, arc = TAU) => once(`t${R}|${a}|${n}|${q}|${arc}`, () => take(new THREE.TorusGeometry(R, a, q, n, arc)));
export const disc = (R, n = 28) => once(`o${R}|${n}`, () => take(new THREE.CircleGeometry(R, n).rotateX(-PI / 2)));
/** a box with its edges cut a little; the light runs over them as if they were round */
export const box = (w, h, d, q = 0.05) => once(`x${w}|${h}|${d}|${q}`, () => {
  const r = Math.min(q, w / 2.02, h / 2.02, d / 2.02), H = [w / 2, h / 2, d / 2], p = [], n = [], i = [];
  const at = {}; // (point of face `a` side `s` at the corner of the signs c)
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (let c = 0; c < 8; c++) {
    const sg = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1];
    if (sg[a] !== s) continue;
    at[a + '|' + c] = p.length / 3;
    for (let k = 0; k < 3; k++) { p.push(sg[k] * (k === a ? H[k] : H[k] - r)); n.push(k === a ? s : 0); }
  }
  const tri = (x, y, z) => {   // (always seen from outside)
    const P = (v, k) => p[v * 3 + k], u = [0, 1, 2].map((k) => P(y, k) - P(x, k)), v = [0, 1, 2].map((k) => P(z, k) - P(x, k)), m = [0, 1, 2].map((k) => P(x, k) + P(y, k) + P(z, k));
    const N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (N[0] * m[0] + N[1] * m[1] + N[2] * m[2] >= 0) i.push(x, y, z); else i.push(x, z, y);
  };
  for (let a = 0; a < 3; a++) for (const s of [0, 1]) {
    const A = 1 << a, B = 1 << ((a + 1) % 3), D = 1 << ((a + 2) % 3), o = s ? A : 0, v = [o, o | B, o | B | D, o | D].map((c) => at[a + '|' + c]);
    tri(v[0], v[1], v[2]); tri(v[0], v[2], v[3]);
    for (const t of [0, 1]) {   // (the edge between this face and the next)
      const b = (a + 1) % 3, e = o | (t ? B : 0), q1 = at[a + '|' + e], q2 = at[a + '|' + (e | D)], q3 = at[b + '|' + (e | D)], q4 = at[b + '|' + e];
      tri(q1, q2, q3); tri(q1, q3, q4);
    }
  }
  for (let c = 0; c < 8; c++) tri(at['0|' + c], at['1|' + c], at['2|' + c]);
  return { p, n, i };
});
/** a stone: a ball of flat faces, its points pushed in and out (always the same few stones) */
export const rock = (kind = 0, detail = 1, k = 0.18) => once(`r${kind}|${detail}|${k}`, () => {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position.array, was = seed, h = new Map();
  seed = 131 + kind * 77;
  for (let i = 0; i < p.length; i += 3) {
    const q = `${p[i].toFixed(3)},${p[i + 1].toFixed(3)},${p[i + 2].toFixed(3)}`;
    if (!h.has(q)) h.set(q, 1 + rnd(-k, k));
    const f = h.get(q); p[i] *= f; p[i + 1] *= f; p[i + 2] *= f;
  }
  seed = was;
  return { p, n: g.attributes.normal.array, i: null };
});
/** a flat outline (points [x, y]) of some thickness, its edges plain */
export const plate = (key, pts, depth) => once(`p${key}|${depth}`, () => {
  const s = new THREE.Shape(); pts.forEach(([x, y], k) => (k ? s.lineTo(x, y) : s.moveTo(x, y)));
  return take(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }));
});
/** any other shape, made by f: a THREE geometry */
export const shape = (key, f) => once(key, () => take(f()));

// ------------------------------------------------------------ paint
/** a paint: its colour, how rough; o: metal, glow (how much it shines by itself), flat (plain faces), two (seen from both sides), tint (takes the colour of each one of a swarm) */
export const M = (c, rough = 0.65, o = {}) => ({ c, rough, metal: o.metal || 0, glow: o.glow || 0, flat: !!o.flat, two: !!o.two, tint: o.tint ? 1 : 0 });
export const flat = (c, rough = 0.9) => M(c, rough, { flat: true });
export const E = (c, glow = 0.8) => M(c, 0.6, { glow });

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();

export class Kit {
  constructor(cap = 6000) { this.cap = cap; this.nv = 0; this.ni = 0; this.P = new Float32Array(cap * 3); this.N = new Float32Array(cap * 3); this.C = new Uint8Array(cap * 4); this.X = new Uint8Array(cap * 4); this.I = new Uint32Array(cap * 4); this.movers = []; this.top = { k: this, m: new THREE.Matrix4() }; }
  room(v, i) {
    if (this.nv + v > this.cap) { this.cap = Math.max(this.cap * 2, this.nv + v); for (const [k, n] of [['P', 3], ['N', 3]]) { const a = new Float32Array(this.cap * n); a.set(this[k]); this[k] = a; } for (const k of ['C', 'X']) { const a = new Uint8Array(this.cap * 4); a.set(this[k]); this[k] = a; } }
    if (this.ni + i > this.I.length) { const a = new Uint32Array(Math.max(this.I.length * 2, this.ni + i)); a.set(this.I); this.I = a; }
  }
  add(g, mat, M4, two) {
    const n = g.p.length / 3, idx = g.i, cnt = idx ? idx.length : n, det = M4.determinant() < 0, wide = mat.flat || !idx;
    const times = mat.two || two ? 2 : 1;
    this.room((wide ? cnt : n) * times, cnt * times);
    _nm.getNormalMatrix(M4);
    _c.set(mat.c);   // (kept in the colours of the screen: eight bits are enough there; the shader makes light of them)
    _c.convertLinearToSRGB();
    const cr = Math.round(_c.r * 255), cg = Math.round(_c.g * 255), cb = Math.round(_c.b * 255), xr = Math.round(mat.rough * 255), xm = Math.round(mat.metal * 255), xg = Math.round(Math.min(1, mat.glow / 4) * 255);
    for (let side = 0; side < times; side++) {
      const flip = side ? -1 : 1, v0 = this.nv;
      const put = (s, nx, ny, nz) => {
        const v = this.nv++, o = v * 3;
        _p.set(g.p[s * 3], g.p[s * 3 + 1], g.p[s * 3 + 2]).applyMatrix4(M4);
        this.P[o] = _p.x; this.P[o + 1] = _p.y; this.P[o + 2] = _p.z;
        this.N[o] = nx * flip; this.N[o + 1] = ny * flip; this.N[o + 2] = nz * flip;
        this.C[v * 4] = cr; this.C[v * 4 + 1] = cg; this.C[v * 4 + 2] = cb; this.C[v * 4 + 3] = 255;
        this.X[v * 4] = xr; this.X[v * 4 + 1] = xm; this.X[v * 4 + 2] = xg; this.X[v * 4 + 3] = mat.tint * 255;
      };
      if (wide) {
        for (let k = 0; k < cnt; k += 3) {
          const s = [k, k + 1, k + 2].map((q) => (idx ? idx[q] : q));
          const at = (o, q) => o.set(g.p[q * 3], g.p[q * 3 + 1], g.p[q * 3 + 2]).applyMatrix4(M4);
          at(_a, s[0]); at(_b, s[1]); at(_d, s[2]); _b.sub(_a); _d.sub(_a); _b.cross(_d);
          if (_b.lengthSq() < 1e-14) continue;
          _b.normalize(); if (det) _b.negate();
          const o = this.nv; for (const q of s) put(q, _b.x, _b.y, _b.z);
          if (det !== (side === 1)) this.I.set([o, o + 2, o + 1], this.ni); else this.I.set([o, o + 1, o + 2], this.ni);
          this.ni += 3;
        }
      } else {
        for (let s = 0; s < n; s++) { _d.set(g.n[s * 3], g.n[s * 3 + 1], g.n[s * 3 + 2]).applyMatrix3(_nm).normalize(); put(s, _d.x, _d.y, _d.z); }
        for (let k = 0; k < cnt; k += 3) { const rev = det !== (side === 1); this.I[this.ni++] = v0 + idx[k]; this.I[this.ni++] = v0 + idx[k + (rev ? 2 : 1)]; this.I[this.ni++] = v0 + idx[k + (rev ? 1 : 2)]; }
      }
    }
  }

  // ---------------------------------------------------------- the soft shade of the corners
  /**
   * How much of the sky each point sees: the island as small cubes (1 where
   * something is), and a few looks from every point out through them.
   * (floor: a height under which all is taken for full, or null)
   */
  shade(cell = 0.17, far = 7, k = 1) {
    const { P, N, nv } = this, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    if (!nv) return this;
    for (let i = 0; i < nv * 3; i++) { const a = i % 3, v = P[i]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    const pad = cell * 2, D = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a] + pad * 2) / cell) + 1), O = lo.map((v) => v - pad), full = new Uint8Array(D[0] * D[1] * D[2]), sx = D[0], sxy = D[0] * D[1];
    const I = this.I;
    for (let t = 0; t < this.ni; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const L = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)), n = Math.min(60, Math.max(1, Math.ceil(L / (cell * 0.75))));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
        const u = i / n, v = j / n, x = (P[a] + ux * u + vx * v - O[0]) / cell | 0, y = (P[a + 1] + uy * u + vy * v - O[1]) / cell | 0, z = (P[a + 2] + uz * u + vz * v - O[2]) / cell | 0;
        full[x + y * sx + z * sxy] = 1;
      }
    }
    const R = [1.6, 2.6, 4, 5.6, 7.6].filter((r) => r <= far), W = R.map((r) => 1 - (r / (far + 1.5)) ** 1.2);
    for (let v = 0; v < nv; v++) {
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
      let sum = 0, all = 0;
      for (let d = 0; d < DIR.length; d += 3) {
        const dx = DIR[d], dy = DIR[d + 1], dz = DIR[d + 2], c = dx * nx + dy * ny + dz * nz;
        if (c < 0.12) continue;
        all += c;
        for (let r = 0; r < R.length; r++) {
          const q = R[r] * cell, X = (x + nx * cell * 0.9 + dx * q - O[0]) / cell | 0, Y = (y + ny * cell * 0.9 + dy * q - O[1]) / cell | 0, Z = (z + nz * cell * 0.9 + dz * q - O[2]) / cell | 0;
          if (X < 0 || Y < 0 || Z < 0 || X >= D[0] || Y >= D[1] || Z >= D[2]) break;
          if (full[X + Y * sx + Z * sxy]) { sum += c * W[r]; break; }
        }
      }
      this.C[v * 4 + 3] = Math.round(255 * Math.max(0.12, 1 - k * (all ? sum / all : 0)));
    }
    return this;
  }
  /** the mesh's geometry (eight bits a colour, a normal: 24 bytes a point) */
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.nv, nn = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) nn[i * 4 + a] = Math.round(this.N[i * 3 + a] * 127);
    g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
    g.setAttribute('aC', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4, true));
    g.setAttribute('aX', new THREE.BufferAttribute(this.X.slice(0, n * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.I.slice(0, this.ni) : new Uint16Array(this.I.subarray(0, this.ni)), 1));
    g.computeBoundingSphere();
    return g;
  }
}
// where the looks go: evenly over a ball
const DIR = (() => { const a = [], n = 34; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), f = i * 2.39996; a.push(Math.cos(f) * r, y, Math.sin(f) * r); } return a; })();

// ------------------------------------------------------------ putting together
const mat4 = (out, x, y, z, rx, ry, rz, s) => { if (Array.isArray(s)) _s.set(...s); else _s.setScalar(s); return out.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s); };
/** put a shape on a node */
export function put(o, g, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { o.k.add(g, mat, mat4(_m, x, y, z, rx, ry, rz, s).premultiply(o.m)); }
/** a node on a node */
export function group(o, x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) { return { k: o.k, m: mat4(new THREE.Matrix4(), x, y, z, rx, ry, rz, s).premultiply(o.m) }; }
/** a part that moves by itself: a mesh of its own at that place (of the node); run(object, t) is called each frame while it is in view */
export function mover(o, x, y, z, run, s = 1, ry = 0) {
  const k = new Kit(1200);
  o.k.movers.push({ kit: k, m: o.m.clone(), at: [x, y, z, ry, s], run });
  return k.top;
}
/** many of one kind in one draw; run(object, t, i) places the i-th each frame, color(i): its colour (M's tint) */
export function swarm(o, n, run, color = null) {
  const k = new Kit(600);
  o.k.movers.push({ kit: k, m: o.m.clone(), run, n, color });
  return k.top;
}
