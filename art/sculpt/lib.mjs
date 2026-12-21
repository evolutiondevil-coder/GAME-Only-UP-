// The heroes' sculptor: shapes as signed distance functions (metres; x right,
// y up, z forward), blended with smooth unions into one closed surface, meshed
// (surface nets), thinned where it hardly bends, cut into the parts that hang
// on different joints (the cuts are the seams of the clothes), and packed with
// the exact normals, the weights of the two joints that move each point and
// how open to the light it is. tools/sculpt.mjs runs the sculptures and writes
// what the game loads (src/heroes/).
import { MeshoptSimplifier as MS } from 'meshoptimizer';

// ------------------------------------------------------------------ vectors
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
};
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bump = (x, c, w) => { const t = (x - c) / w; return Math.exp(-t * t); };

// ------------------------------------------------------------------ noise
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), c = w * w * (3 - 2 * w);
  const l = (t, p, q) => p + (q - p) * t;
  return l(c, l(b, l(a, hash(i, j, k), hash(i + 1, j, k)), l(a, hash(i, j + 1, k), hash(i + 1, j + 1, k))),
    l(b, l(a, hash(i, j, k + 1), hash(i + 1, j, k + 1)), l(a, hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1)))) * 2 - 1;
}

// ------------------------------------------------------------------ shapes
export const ball = (c, r) => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
export const ell = (c, r) => {
  const [cx, cy, cz] = c, [a, b, d] = r, m = Math.min(a, b, d);
  return (x, y, z) => {
    const X = (x - cx) / a, Y = (y - cy) / b, Z = (z - cz) / d, k0 = Math.hypot(X, Y, Z);
    const k1 = Math.hypot(X / a, Y / b, Z / d);
    return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -m;
  };
};
/** a cone with round ends from a (radius ra) to b (rb) */
export const cone = (a, b, ra, rb) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2, [ax, ay, az] = a;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az, yv = px * bx + py * by + pz * bz, zv = yv - l2;
    const qx = px * l2 - bx * yv, qy = py * l2 - by * yv, qz = pz * l2 - bz * yv;
    const x2 = qx * qx + qy * qy + qz * qz, y2 = yv * yv * l2, z2 = zv * zv * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zv) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - ra;
  };
};
/** a cone with an oval section: squashed by k along the direction n */
export const oval = (a, b, ra, rb, n, k) => {
  const g = (p) => { const d = V.dot(p, n); return V.add(p, V.mul(n, d * (1 / k - 1))); };
  const f = cone(g(a), g(b), ra, rb), [nx, ny, nz] = n, q = 1 / k - 1, s = Math.min(1, k);
  return (x, y, z) => { const d = (x * nx + y * ny + z * nz) * q; return f(x + nx * d, y + ny * d, z + nz * d) * s; };
};
export const box = (c, h, r) => (x, y, z) => {
  const X = Math.abs(x - c[0]) - h[0] + r, Y = Math.abs(y - c[1]) - h[1] + r, Z = Math.abs(z - c[2]) - h[2] + r;
  return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - r;
};
/** a ring round the axis n through c (unit), sx: stretched along the direction u by k */
export const ring = (c, n, R, r) => (x, y, z) => {
  const px = x - c[0], py = y - c[1], pz = z - c[2], h = px * n[0] + py * n[1] + pz * n[2];
  const q = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - h * h)) - R;
  return Math.hypot(q, h) - r;
};
export const plane = (p, n) => { const m = V.norm(n), d = V.dot(p, m); return (x, y, z) => x * m[0] + y * m[1] + z * m[2] - d; };
/** a chain of cones along points [x, y, z, r] */
export const path = (pts, k = 0) => {
  const s = [];
  for (let i = 0; i < pts.length - 1; i++) s.push(cone(pts[i], pts[i + 1], pts[i][3], pts[i + 1][3]));
  return U(k, ...s);
};
/** points [x, y, z, r] along a smooth curve through the given ones */
export function curve(pts, n = 6) {
  const out = [];
  const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) {
    const t = j / n, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
  }
  out.push(pts[pts.length - 1]);
  return out;
}

// ------------------------------------------------------------------ joining
export const smin = (a, b, k) => { if (k <= 0) return a < b ? a : b; const h = Math.max(k - Math.abs(a - b), 0) / k; return (a < b ? a : b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export function U(k, ...s) {
  const n = s.length;
  return (x, y, z) => { let d = s[0](x, y, z); for (let i = 1; i < n; i++) d = smin(d, s[i](x, y, z), k); return d; };
}
export const cut = (k, a, b) => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);       // a without b
export const both = (k, a, b) => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
/** f only near the ball (c, R) that holds all of it: far away the distance to the ball does */
export const near = (c, R, f) => (x, y, z) => { const d = Math.hypot(x - c[0], y - c[1], z - c[2]) - R; return d > 0.03 ? d : f(x, y, z); };
/** where the ray from the front (along -z) meets the surface at (x, y) */
export const front = (sd, x, y, z1 = 0.16, z0 = 0) => { let z = z1; for (let i = 0; i < 80; i++) { const d = sd(x, y, z); if (d < 1e-5) break; z -= Math.max(d * 0.8, 2e-5); if (z < z0) return z0; } return z; };
export const grow = (a, t) => (typeof t === 'function' ? (x, y, z) => a(x, y, z) - t(x, y, z) : (x, y, z) => a(x, y, z) - t);
export const sym = (a) => (x, y, z) => a(Math.abs(x), y, z);
/** in another frame: m = { o: origin, X, Y, Z: its axes in the world, s: scale } */
export const inFrame = (m, f) => {
  const { o, X, Y, Z, s = 1 } = m, i = 1 / s;
  return (x, y, z) => {
    const a = (x - o[0]) * i, b = (y - o[1]) * i, c = (z - o[2]) * i;
    return f(a * X[0] + b * X[1] + c * X[2], a * Y[0] + b * Y[1] + c * Y[2], a * Z[0] + b * Z[1] + c * Z[2]) * s;
  };
};
export const toLocal = (m, x, y, z) => {
  const { o, X, Y, Z, s = 1 } = m, a = (x - o[0]) / s, b = (y - o[1]) / s, c = (z - o[2]) / s;
  return [a * X[0] + b * X[1] + c * X[2], a * Y[0] + b * Y[1] + c * Y[2], a * Z[0] + b * Z[1] + c * Z[2]];
};
export const toWorld = (m, p) => {
  const { o, X, Y, Z, s = 1 } = m;
  return [0, 1, 2].map((i) => o[i] + s * (p[0] * X[i] + p[1] * Y[i] + p[2] * Z[i]));
};

// ------------------------------------------------------------------ meshing
const gradient = (sd, x, y, z, e = 0.0004) => {
  const gx = sd(x + e, y, z) - sd(x - e, y, z), gy = sd(x, y + e, z) - sd(x, y - e, z), gz = sd(x, y, z + e) - sd(x, y, z - e);
  return [gx / (2 * e), gy / (2 * e), gz / (2 * e)];
};
/** the surface of sd inside box [x0, x1, y0, y1, z0, z1], in cells of h */
export function mesh(sd, bx, h) {
  const nx = Math.ceil((bx[1] - bx[0]) / h) + 1, ny = Math.ceil((bx[3] - bx[2]) / h) + 1, nz = Math.ceil((bx[5] - bx[4]) / h) + 1;
  const D = new Float32Array(nx * ny * nz).fill(NaN), at = (i, j, k) => i + nx * (j + ny * k);
  const B = 6, act = [], half = (B / 2 + 0.5) * h * 1.75;
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    const d = sd(bx[0] + (i + B / 2) * h, bx[2] + (j + B / 2) * h, bx[4] + (k + B / 2) * h);
    if (Math.abs(d) < half * 1.7) act.push(i, j, k);
  }
  const val = (i, j, k) => { const q = at(i, j, k); let d = D[q]; if (d !== d) { d = sd(bx[0] + i * h, bx[2] + j * h, bx[4] + k * h); D[q] = d; } return d; };
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], cells = [];
  for (let a = 0; a < act.length; a += 3) for (let k = act[a + 2]; k < Math.min(nz - 1, act[a + 2] + B); k++) for (let j = act[a + 1]; j < Math.min(ny - 1, act[a + 1] + B); j++) for (let i = act[a]; i < Math.min(nx - 1, act[a] + B); i++) {
    let m = 0; const c = [];
    for (let q = 0; q < 8; q++) { const d = val(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)); c.push(d); if (d < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, n = 0;
    for (const [p, q] of EDGES) if (((m >> p) & 1) !== ((m >> q) & 1)) {
      const t = c[p] / (c[p] - c[q]);
      X += (p & 1) + ((q & 1) - (p & 1)) * t; Y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t; Z += (p >> 2) + ((q >> 2) - (p >> 2)) * t; n++;
    }
    let x = bx[0] + (i + X / n) * h, y = bx[2] + (j + Y / n) * h, z = bx[4] + (k + Z / n) * h;
    for (let it = 0; it < 2; it++) {       // onto the surface itself
      const d = sd(x, y, z), g = gradient(sd, x, y, z), l2 = Math.max(0.25, g[0] ** 2 + g[1] ** 2 + g[2] ** 2), s = clamp(d / l2, -h * 0.6, h * 0.6);
      x -= g[0] * s; y -= g[1] * s; z -= g[2] * s;
    }
    id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); cells.push(i, j, k);
  }
  for (let q = 0; q < cells.length; q += 3) {
    const i = cells[q], j = cells[q + 1], k = cells[q + 2], d0 = val(i, j, k) < 0;
    const quad = (d1, a, b, c) => {
      if (d0 === d1 || a < 0 || b < 0 || c < 0) return;
      const o = id[at(i, j, k)];
      if (d0) idx.push(o, a, b, o, b, c); else idx.push(o, b, a, o, c, b);
    };
    if (j && k) quad(val(i + 1, j, k) < 0, id[at(i, j - 1, k)], id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)]);
    if (i && k) quad(val(i, j + 1, k) < 0, id[at(i, j, k - 1)], id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)]);
    if (i && j) quad(val(i, j, k + 1) < 0, id[at(i - 1, j, k)], id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)]);
  }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
}
const EDGES = [];
for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) EDGES.push([a, a | b]);

/** fewer triangles: the surface may move by err metres; keep(x, y, z): 0..1, how much finer there */
export async function thin(m, sd, { err = 0.001, tris = 8000, nw = 0.004 } = {}) {
  await MS.ready;
  const n = m.pos.length / 3, N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const g = V.norm(gradient(sd, m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2])); N.set(g, i * 3); }
  const [out, e] = MS.simplifyWithAttributes(m.idx, m.pos, 3, N, 3, [nw, nw, nw], null, tris * 3, err, ['ErrorAbsolute', 'Prune']);
  const map = new Int32Array(n).fill(-1), P = [];
  const idx = new Uint32Array(out.length);
  for (let i = 0; i < out.length; i++) { const v = out[i]; if (map[v] < 0) { map[v] = P.length / 3; P.push(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]); } idx[i] = map[v]; }
  return { pos: Float32Array.from(P), idx, err: e };
}

/** cut the mesh into parts: cuts = [{ from, to, f(x, y, z) }]: what is in `from` and has f > 0 goes to `to` */
export function split(m, first, cuts) {
  const P = Array.from(m.pos);
  let tris = [];
  for (let i = 0; i < m.idx.length; i += 3) tris.push([m.idx[i], m.idx[i + 1], m.idx[i + 2], first]);
  for (const c of cuts) {
    const val = new Map(), mid = new Map(), out = [];
    const f = (v) => { let d = val.get(v); if (d === undefined) { d = c.f(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); if (Math.abs(d) < 1e-5) d = 1e-5; val.set(v, d); } return d; };
    const at = (a, b) => {
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      if (mid.has(key)) return mid.get(key);
      let t0 = 0, t1 = 1;                       // (where f turns, on the edge itself)
      const s = Math.sign(f(a)), p = (t) => [0, 1, 2].map((q) => P[a * 3 + q] + (P[b * 3 + q] - P[a * 3 + q]) * t);
      for (let i = 0; i < 24; i++) { const t = (t0 + t1) / 2, q = p(t); if (Math.sign(c.f(q[0], q[1], q[2])) === s) t0 = t; else t1 = t; }
      const v = P.length / 3; P.push(...p((t0 + t1) / 2)); mid.set(key, v); val.set(v, 1e-5);
      return v;
    };
    for (const t of tris) {
      if (t[3] !== c.from) { out.push(t); continue; }
      const s = [f(t[0]) > 0, f(t[1]) > 0, f(t[2]) > 0], n = s[0] + s[1] + s[2];
      if (n === 3) { out.push([t[0], t[1], t[2], c.to]); continue; }
      if (n === 0) { out.push(t); continue; }
      const one = n === 1 ? s.indexOf(true) : s.indexOf(false), a = t[one], b = t[(one + 1) % 3], d = t[(one + 2) % 3];
      const ab = at(a, b), ad = at(a, d), A = n === 1 ? c.to : c.from, B = n === 1 ? c.from : c.to;
      out.push([a, ab, ad, A], [ab, b, d, B], [ab, d, ad, B]);
    }
    tris = out;
  }
  return { pos: Float32Array.from(P), tris };
}

// ------------------------------------------------------------------ packing
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const oct = (n) => {
  const s = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) || 1;
  let x = n[0] / s, y = n[1] / s;
  if (n[2] < 0) { const u = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), v = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = u; y = v; }
  return [Math.round(clamp(x, -1, 1) * 32767), Math.round(clamp(y, -1, 1) * 32767)];
};
/** the light a point gets: 1 open, 0 deep in a fold (from the distances out along its normal) */
export function openness(sd, p, n, R = 0.09) {
  let o = 0, w = 1, tw = 0;
  for (let i = 1; i <= 5; i++) { const d = R * (i / 5) ** 1.6; o += w * clamp(1 - Math.max(0, sd(p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d)) / d); tw += w; w *= 0.8; }
  return clamp(1 - (o / tw) * 1.15);
}
/**
 * one piece ready for the game.
 *   sd: its surface; whole: the hero around it (for the shade); parts: names of the joints in use;
 *   join(part, x, y, z): [the other joint, its share 0..0.5]; aux(x, y, z): a value 0..1 of the piece's own
 */
export function pack(m, sd, { whole = sd, join = null, aux = null, shade = 1, reach = 0.09, under = null } = {}) {
  // under: the surface before it was cut off (a normal at the cut is that of the whole)
  const names = [...new Set(m.tris.map((t) => t[3]))].sort();
  const all = [...names], ref = (n) => { let i = all.indexOf(n); if (i < 0) { i = all.length; all.push(n); } return i; };
  const pos = [], nrm = [], ao = [], ws = [], second = [], ax = [], parts = [], idx = [];
  const nc = new Map();
  const nOf = (v) => { if (!nc.has(v)) { let p = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]], n = V.norm(gradient(sd, ...p, 0.0005));
    const d = sd(...p); if (Math.abs(d) < 0.004) { p = V.add(p, V.mul(n, -d)); n = V.norm(gradient(sd, ...p, 0.0005)); if (under && Math.abs(under(...p)) < 0.0012) n = V.norm(gradient(under, ...p, 0.0005)); }      // (a cut runs along flat triangles: back out on the surface)
    nc.set(v, { p, n, a: mix(1, openness(whole, p, n, reach), shade) }); } return nc.get(v); };
  for (const name of names) {
    const map = new Map(), i0 = idx.length, v0 = pos.length / 3;
    for (const t of m.tris) if (t[3] === name) {
      const A = nOf(t[0]).p, Bp = nOf(t[1]).p, C = nOf(t[2]).p;
      if (V.len(V.cross(V.sub(Bp, A), V.sub(C, A))) < 1e-9) continue;
      for (let q = 0; q < 3; q++) {
        const v = t[q];
        if (!map.has(v)) {
          const { p, n, a } = nOf(v), j = join ? join(name, ...p) : null;
          map.set(v, pos.length / 3);
          pos.push(...p); nrm.push(...oct(n)); ao.push(Math.round(a * 255));
          second.push(j ? ref(j[0]) : names.indexOf(name)); ws.push(j ? Math.round(clamp(j[1], 0, 1) * 254) : 0);
          if (aux) ax.push(Math.round(clamp(aux(...p, name)) * 255));
        }
        idx.push(map.get(v));
      }
    }
    parts.push([name, v0, pos.length / 3 - v0, i0, idx.length - i0]);
  }
  // packed: whole steps of STEP metres, each number told as the difference from the one before it, small ones in one byte
  const B = [[], [], [], []], put = (k, v) => { let z = v < 0 ? -2 * v - 1 : 2 * v; while (z > 127) { B[k].push((z & 127) | 128); z >>>= 7; } B[k].push(z); };
  for (const [, v0, nv, i0, ni] of parts) {
    let l = [0, 0, 0], o = [0, 0], top = 0;
    for (let v = v0; v < v0 + nv; v++) {
      for (let q = 0; q < 3; q++) { const w = Math.round(pos[v * 3 + q] / STEP); put(0, w - l[q]); l[q] = w; }
      for (let q = 0; q < 2; q++) { const w = Math.round(nrm[v * 2 + q] / 32767 * NQ); put(1, w - o[q]); o[q] = w; }
    }
    for (let i = i0; i < i0 + ni; i++) { const w = idx[i] - v0; put(2, top - w); if (w === top) top++; }
  }
  const o = { j: all, s: parts, p: b64(Uint8Array.from(B[0])), n: b64(Uint8Array.from(B[1])), i: b64(Uint8Array.from(B[2])), a: b64(Uint8Array.from(ao)), k: b64(Uint8Array.from(second)), w: b64(Uint8Array.from(ws)) };
  if (aux) o.x = b64(Uint8Array.from(ax));
  return o;
}
const STEP = 0.00015, NQ = 400;   // (src/heroes/skin.js: unpack)
/** thin(), and if the surface is too fine for the number asked for, a little rougher */
async function fewer(m, sd, o, less) { let t = await thin(m, sd, o); for (let e = o.err * 1.5; less < 1 && t.idx.length / 3 > o.tris * 1.08 && e < o.err * 5; e *= 1.5) t = await thin(m, sd, { ...o, err: e }); return t; }
/** the whole way: a sculpture to a packed piece */
export async function piece(sd, { box: bx, h = 0.004, err = 0.0006, tris = 8000, less = 1, nw, first, cuts = [], ...o }) {
  const t0 = Date.now(), m = mesh(sd, bx, h), n0 = m.idx.length / 3, t = await fewer(m, sd, { err, tris: Math.round(tris * less), nw }, less), s = split(t, first, cuts), q = pack(s, sd, o);
  const nv = Buffer.from(q.a, 'base64').length, nt = q.s.reduce((a, b) => a + b[4] / 3, 0);
  console.log(`    ${(o.name || '').padEnd(12)} ${n0} -> ${nt} triangles, ${nv} points, ${(JSON.stringify(q).length / 1024) | 0} KB, ${Date.now() - t0} ms`);
  return q;
}
