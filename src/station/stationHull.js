// THE SPACE STATION: its halls. Each is a long vault made of bays; every place
// has its own panels, ribs and windows (they are openings: one looks out at the
// sky behind). The floor is live: plates under tension with the light of all
// lamps on it, worked out once when the map is made, and small arcs that run
// over it. Between two places stands a bulkhead with a round door that slides
// open as the hero comes; what lies behind a shut one is not drawn at all.
// Outside there is neither floor nor wall, only the shells of the halls one
// came out of and will go into.
import * as THREE from 'three';
import { trailMaterial, Kit } from '../trail/trailMesh.js';
import { L, PAL, LIGHT, TAU, part } from './stationKit.js';
import { ZONES, S_END, WALL, HALL, DOOR, OUT, stationZoneAt, HANGAR, LIVING, GREEN, LAB, SPACE, ROBOT, RING, REACTOR, CONTROL, MAST } from './stationConfig.js';

const V3 = THREE.Vector3;
export const BACK = -46;                           // (here the hangar is open to space)
export const BAY = 8;
/** the profile of a hall over its floor: [d, y], from the floor up to the ridge */
export const PROFILE = [[WALL, 0], [WALL, 4.2], [WALL, 10.8], [WALL, HALL.wall], ...[15, 30, 45, 60, 75, 90].map((a) => { const t = (a * Math.PI) / 180; return [WALL * Math.cos(t), HALL.wall + (HALL.top - HALL.wall) * Math.sin(t)]; })];
/** how high the vault is over the floor at d */
export const vaultAt = (d) => { const a = Math.min(1, Math.abs(d) / WALL); return HALL.wall + (HALL.top - HALL.wall) * Math.sqrt(1 - a * a); };

// ---------------------------------------------------------------- openings, in the unit square of a panel (x along the way, y up)
const rnd = (x0, y0, x1, y1, rx, ry, n = 4) => { const P = []; for (const [cx, cy, a] of [[x1 - rx, y1 - ry, 0], [x0 + rx, y1 - ry, 1], [x0 + rx, y0 + ry, 2], [x1 - rx, y0 + ry, 3]]) for (let k = 0; k <= n; k++) { const e = ((a + k / n) * Math.PI) / 2; P.push([cx + Math.cos(e) * rx, cy + Math.sin(e) * ry]); } return P; };
const disc = (cx, cy, rx, ry, n = 16, t = 0) => Array.from({ length: n }, (_, k) => { const e = ((k + t) / n) * TAU; return [cx + Math.cos(e) * rx, cy + Math.sin(e) * ry]; });
const HOLES = {
  none: [], wide: [rnd(0.08, 0.1, 0.92, 0.9, 0.12, 0.16)], full: [rnd(0.035, 0.05, 0.965, 0.95, 0.05, 0.07, 2)], two: [disc(0.27, 0.52, 0.19, 0.24), disc(0.73, 0.52, 0.19, 0.24)], round: [disc(0.5, 0.5, 0.36, 0.44, 20)], hex: [disc(0.29, 0.5, 0.22, 0.32, 6), disc(0.71, 0.5, 0.22, 0.32, 6)], slit: [rnd(0.1, 0.55, 0.9, 0.82, 0.05, 0.1, 3)], strip: [rnd(0.02, 0.25, 0.98, 0.75, 0.03, 0.1, 2)], four: [rnd(0.04, 0.06, 0.48, 0.94, 0.05, 0.07, 1), rnd(0.52, 0.06, 0.96, 0.94, 0.05, 0.07, 1)],
  four1: [[[0.04, 0.06], [0.48, 0.06], [0.48, 0.94], [0.04, 0.94]], [[0.52, 0.06], [0.96, 0.06], [0.96, 0.94], [0.52, 0.94]]],
};
const TRI = {};
function plan(key) { // the panel round its openings: its corners and triangles
  if (TRI[key]) return TRI[key]; const holes = HOLES[key], v = (l) => l.map(([x, y]) => new THREE.Vector2(x, y)), outer = [[0, 0], [1, 0], [1, 1], [0, 1]], all = [...outer, ...holes.flat()], tri = holes.length ? THREE.ShapeUtils.triangulateShape(v(outer), holes.map(v)) : [[0, 1, 2], [0, 2, 3]];
  return (TRI[key] = { all, tri: tri.map(([a, b, c]) => { const [p, q, r] = [all[a], all[b], all[c]]; return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0 ? [a, b, c] : [a, c, b]; }), holes });
}

// ---------------------------------------------------------------- what the halls are made of. panel: [picture, colour, rough, metal, metres, how light]
const A = (l, c, r = 0.5, m = 0.2, t = 3, g = 0.42) => [l, c, r, m, t, g];
const alt = (k, n, a, b) => (((k % n) + n) % n === 0 ? a : b);
const STYLE = {
  [HANGAR]: { low: (k) => alt(k, 3, A(L.hazard, '#ffffff', 0.6, 0, 3, 0.3), A(L.greeb, '#c8d0dc', 0.6, 0.3, 4)), mid: () => A(L.panel, '#c8d4e0', 0.5, 0.25, 4), top: (k, i) => alt(k + i, 4, A(L.vent, '#b8c4d4', 0.5, 0.4, 3, 0.36), A(L.panel, '#a8b4c4', 0.5, 0.3, 4, 0.36)), win: (k, i) => (i === 1 ? alt(k, 2, 'wide', 'none') : i === 6 ? alt(k, 3, 'strip', 'none') : 'none'), rib: (k) => (((k % 3) + 3) % 3 ? ['#dfe6f0', 0.45, 0.8, L.panel] : ['#ffc21c', 0.55, 1.0, L.hazard]), light: '#ffc890', floor: [L.floor, 6, 0.34, 0.45], bay: 8 },
  [LIVING]: { low: (k) => alt(k, 2, A(L.books, '#ffffff', 0.8, 0, 4.2), A(L.panelW, '#ff9a7a', 0.6, 0, 4)), mid: () => A(L.panelW, '#fff0dc', 0.6, 0, 4), top: (k, i) => (i < 5 ? A(L.quilt, '#ffe8d0', 0.8, 0, 3.4, 0.4) : A(L.panelW, i % 2 ? '#fff4e4' : '#a8dcd4', 0.6, 0, 4, 0.4)), win: (k, i) => (i === 1 ? 'two' : i === 5 ? alt(k, 3, 'round', 'none') : 'none'), rib: ['#ffffff', 0.4, 0.8, 0], light: '#ffd8a0', floor: [L.floor, 6, 0.36, 0.4], bay: 8 },
  [GREEN]: { low: (k) => alt(k, 2, A(L.ferns, '#ffffff', 0.9, 0, 4), A(L.panelW, '#f0fff0', 0.5, 0, 4)), mid: () => A(0, '#e8f4ec', 0.4, 0.1), top: () => A(0, '#dcf0e4', 0.4, 0.1), win: (k, i) => (i === 0 || i === 2 ? 'none' : 'four'), rib: ['#f4fff4', 0.35, 0.5, 0], light: '#e0a0ff', floor: [L.floor, 6, 0.34, 0.6], bay: 8 },
  [LAB]: { low: (k) => alt(k, 3, A(L.panelW, '#9adcec', 0.4, 0.05, 4), A(L.panelW, '#ffffff', 0.4, 0.05, 4)), mid: () => A(L.panelW, '#f0faff', 0.4, 0.05, 4), top: (k, i) => (i === 4 ? A(L.vent, '#e0f0f8', 0.4, 0.2, 3) : A(L.panelW, '#ffffff', 0.4, 0.05, 4)), win: (k, i) => (i === 1 ? alt(k, 3, 'none', 'hex') : i === 6 ? alt(k, 2, 'wide', 'none') : 'none'), rib: ['#2aa0c8', 0.4, 0.7, 0], light: '#c0f0ff', floor: [L.floor, 6, 0.4, 0.7], bay: 8 },
  [ROBOT]: { low: (k) => alt(k, 2, A(L.greeb, '#b8a890', 0.6, 0.35, 4), A(L.vent, '#8a8a90', 0.5, 0.4, 4)), mid: (k) => alt(k, 4, A(L.chip, '#d8e8d8', 0.5, 0.1, 6.6, 0.4), A(L.panel, '#8a8e98', 0.5, 0.35, 4)), top: (k, i) => (i % 3 ? A(L.panel, '#6a7080', 0.5, 0.4, 4, 0.34) : A(L.greeb, '#9a8a78', 0.55, 0.4, 4, 0.36)), win: (k, i) => (i === 1 ? alt(k, 4, 'none', 'slit') : i === 5 ? alt(k, 2, 'wide', 'none') : 'none'), rib: ['#ff9a1c', 0.5, 0.95, L.steel], light: '#ffb84a', floor: [L.floor, 6, 0.32, 0.4], bay: 8 },
  [RING]: { low: () => A(L.panel, '#5a5ac8', 0.35, 0.4, 4), mid: (k) => alt(k, 2, A(L.hexg, '#8a6af0', 0.4, 0.2, 5, 0.7), A(L.panel, '#6a6ae0', 0.35, 0.4, 4)), top: (k, i) => (i === 5 ? A(L.lines, '#5ad0ff', 0.4, 0.2, 6, 0.8) : A(L.panel, '#5a50c0', 0.35, 0.4, 4, 0.4)), win: (k, i) => (i === 1 ? alt(k, 2, 'none', 'round') : i === 3 || i === 7 ? 'four' : 'none'), rib: ['#3a3a8a', 0.3, 0.8, 0], light: '#ff7af0', floor: [L.floor, 6, 0.32, 0.75], bay: 8 },
  [REACTOR]: { low: (k) => alt(k, 2, A(L.pipe, '#b08a70', 0.5, 0.4, 3.4), A(L.greeb, '#a8887a', 0.6, 0.35, 4)), mid: (k) => alt(k, 3, A(L.plasma, '#ffb060', 0.5, 0, 6.6, 1.5), A(L.panel, '#8a7874', 0.55, 0.4, 4)), top: (k, i) => (i === 4 ? A(L.pipe, '#c86a4a', 0.5, 0.4, 3.4) : A(L.panel, '#6a5a5c', 0.55, 0.4, 4, 0.36)), win: (k, i) => (i === 1 ? alt(k, 3, 'none', alt(k, 2, 'round', 'none')) : i === 6 ? alt(k, 2, 'strip', 'none') : 'none'), rib: ['#5a5e6a', 0.5, 1.0, L.steel], light: '#ff9a4a', floor: [L.floor, 6, 0.3, 0.45], bay: 8 },
  [CONTROL]: { low: (k) => alt(k, 2, A(L.vent, '#6a8ac8', 0.45, 0.35, 4), A(L.panel, '#5a78b8', 0.4, 0.35, 4)), mid: () => A(L.panel, '#6a88c8', 0.4, 0.35, 4), top: (k, i) => (i > 6 ? A(L.circ, '#5ab8ff', 0.4, 0.2, 7, 0.9) : A(L.panel, '#4a64a0', 0.4, 0.35, 4, 0.4)), win: (k, i) => (i === 1 ? 'full' : i === 3 || i === 4 || i === 5 ? 'four' : 'none'), rib: ['#2a3a6a', 0.35, 0.7, 0], light: '#7ac0ff', floor: [L.floor, 6, 0.34, 0.8], bay: 8 },
};

/** a panel over four corners (P(u, v) gives a point), its openings with the thickness of the wall */
function panel(B, P, key, uv, col, N, depth) {
  const q = plan(key), i0 = B.n, pt = q.all.map(([x, y]) => P(x, y));
  q.all.forEach(([x, y], i) => { B.col = col(x, y); const p = pt[i], t = uv(x, y); B.v(p.x, p.y, p.z, N.x, N.y, N.z, t[0], t[1]); });
  for (const [a, b, c] of q.tri) B.t(i0 + a, i0 + b, i0 + c);
  if (depth) { let o = 4; for (const h of q.holes) { const n = h.length; for (let k = 0; k < n; k++) { const a = o + k, b = o + ((k + 1) % n), p = pt[a], r = pt[b], ex = r.x - p.x, ey = r.y - p.y, ez = r.z - p.z; let nx = ey * N.z - ez * N.y, ny = ez * N.x - ex * N.z, nz = ex * N.y - ey * N.x; const l = Math.hypot(nx, ny, nz) || 1, cx = (h[0][0] + h[Math.floor(n / 2)][0]) / 2, cy = (h[0][1] + h[Math.floor(n / 2)][1]) / 2, m = P(cx, cy); if ((m.x - p.x) * nx + (m.y - p.y) * ny + (m.z - p.z) * nz < 0) { nx = -nx; ny = -ny; nz = -nz; } nx /= l; ny /= l; nz /= l;
    B.col = col(h[k][0], h[k][1]).map((e) => Math.min(255, e * 1.25)); const j = B.n, D = depth; B.v(p.x, p.y, p.z, nx, ny, nz, 0, 0); B.v(r.x, r.y, r.z, nx, ny, nz, 0.4, 0); B.v(r.x - N.x * D, r.y - N.y * D, r.z - N.z * D, nx, ny, nz, 0.4, 0.1); B.v(p.x - N.x * D, p.y - N.y * D, p.z - N.z * D, nx, ny, nz, 0, 0.1);
    const w = (ex * -N.y + 0) * 0; void w; const fx = ey * -N.z + ez * N.y, fy = ez * -N.x + ex * N.z, fz = ex * -N.y + ey * N.x; if (fx * nx + fy * ny + fz * nz > 0) B.q(j, j + 1, j + 2, j + 3); else B.q(j, j + 3, j + 2, j + 1); } o += n; } }
}

/** the walls and the vault of a hall between a and b */
function hall(B, C, z, a, b, low) {
  const S = STYLE[z], F = ZONES[z].floor, n = Math.max(1, Math.round((b - a) / S.bay)), li = new THREE.Color(S.light), W = (s, d, y) => { const p = C.toWorld(s, d); return new V3(p.x, F + y, p.z); };
  const m = PROFILE.length - 1;
  for (let k = 0; k < n; k++) {
    const s0 = a + ((b - a) * k) / n, s1 = a + ((b - a) * (k + 1)) / n, K = Math.round(s0 / S.bay);
    for (const e of [-1, 1]) for (let i = 0; i < m; i++) {
      const [d0, y0] = PROFILE[i], [d1, y1] = PROFILE[i + 1], c0 = W(s0, e * d0, y0), c1 = W(s1, e * d0, y0), c2 = W(s1, e * d1, y1), c3 = W(s0, e * d1, y1), key = S.win(K, i), pn = i === 0 ? S.low(K) : i < 3 ? S.mid(K) : S.top(K, i), len = Math.hypot(d1 - d0, y1 - y0), sw = e > 0;
      // (looking at it from inside: x runs so that the picture is the right way round)
      const Q = sw ? [c1, c0, c3, c2] : [c0, c1, c2, c3], P = (x, y) => new V3().copy(Q[0]).multiplyScalar((1 - x) * (1 - y)).addScaledVector(Q[1], x * (1 - y)).addScaledVector(Q[2], x * y).addScaledVector(Q[3], (1 - x) * y), N = new V3().subVectors(Q[1], Q[0]).cross(new V3().subVectors(Q[3], Q[0])).normalize(), flip = N.dot(new V3().subVectors(W((s0 + s1) / 2, 0, 9), P(0.5, 0.5))) < 0; if (flip) N.negate();
      const [l, c, r, mt, t, g] = pn, base = new THREE.Color(c), L0 = Q[0].distanceTo(Q[1]);
      B.p(l, '#ffffff', r, mt, g * (low ? 1.12 : 1));
      const col = (x, y) => { const edge = Math.abs(x - 0.5) * 2, h = y0 + (y1 - y0) * y, w = 0.42 + 0.62 * edge ** 3 + (i === 0 ? 0.35 * (1 - y) : 0) + (i > 5 ? 0.1 * (i - 5) : 0) - (h > 12 && h < 20 ? 0.08 : 0); return [base.r * (0.5 + 0.5 * li.r) * w, base.g * (0.5 + 0.5 * li.g) * w, base.b * (0.5 + 0.5 * li.b) * w].map((v) => Math.round(255 * Math.sqrt(Math.min(1, v)))); };
      const i0 = B.ni; panel(B, P, low === true && key === 'four' ? 'four1' : key, (x, y) => [((sw ? s1 + (s0 - s1) * x : s0 + (s1 - s0) * x) * (sw ? -1 : 1)) / t, (y0 + y * len) / t], col, N, low ? 0 : 0.55); void L0;
      if (flip) for (let j = i0; j < i0 + plan(low === true && key === 'four' ? 'four1' : key).tri.length * 3; j += 3) { const w = B.I[j + 1]; B.I[j + 1] = B.I[j + 2]; B.I[j + 2] = w; }
    }
    // the rib at the head of this bay: an arch, 0.5 m deep, with a line of light in it
    ribAt(B, C, z, s0, F, ribOf(z, K), li, low);
  }
}
const ribOf = (z, k) => { const r = STYLE[z].rib; return typeof r === 'function' ? r(k) : r; };
function ribAt(B, C, z, s, F, rib, li, low) {
  const rc = new THREE.Color(rib[0]);
  const f = C.frame(s), n = PROFILE.length, w = rib[2] / 2, dp = 0.62, dir = [f.tx, f.tz], side = C.toWorld(s, 1), o = C.toWorld(s, 0), sx = side.x - o.x, sz = side.z - o.z; const P = []; for (let k = 0; k < n * 2 - 1; k++) { const i = k < n ? k : 2 * (n - 1) - k, e = k < n ? 1 : -1, [d, y] = PROFILE[i], a = y <= HALL.wall ? 0 : Math.atan2((y - HALL.wall) / (HALL.top - HALL.wall), d / WALL), nd = -Math.cos(a) * e, ny = -Math.sin(a); P.push([d * e, y, nd, ny]); }
  const at = (d, y, h) => [o.x + sx * d + dir[0] * h, F + y, o.z + sz * d + dir[1] * h], tone = (y) => 0.55 + 0.45 * (y < 2 ? 1 : y > 24 ? 0.9 : 0.5);
  B.p(rib[3], '#ffffff', rib[1], 0.25, 0.5); const V = (d, y, h, nx, ny, nh, u, v) => { const t = tone(y); B.col = [rc.r * (0.5 + 0.5 * li.r) * t, rc.g * (0.5 + 0.5 * li.g) * t, rc.b * (0.5 + 0.5 * li.b) * t].map((e) => Math.round(255 * Math.sqrt(Math.min(1, e)))); const p = at(d, y, h); return B.v(p[0], p[1], p[2], sx * nx + dir[0] * nh, ny, sz * nx + dir[1] * nh, u, v); };
  let run = 0; for (let k = 0; k + 1 < P.length; k++) {
    const [d0, y0, a0, b0] = P[k], [d1, y1, a1, b1] = P[k + 1], l = Math.hypot(d1 - d0, y1 - y0), u0 = run / 2, u1 = (run += l) / 2, I = (d, a) => d + a * dp, J = (y, b) => y + b * dp;
    for (const [h0, h1] of [[-w, w]]) { const i = B.n; V(I(d0, a0), J(y0, b0), h0, a0, b0, 0, u0, 0); V(I(d0, a0), J(y0, b0), h1, a0, b0, 0, u0, w); V(I(d1, a1), J(y1, b1), h1, a1, b1, 0, u1, w); V(I(d1, a1), J(y1, b1), h0, a1, b1, 0, u1, 0); B.q(i, i + 1, i + 2, i + 3); face(B, i, a0, b0, sx, sz, 0, dir); }
    for (const h of [-w, w]) { const i = B.n, q = Math.sign(h); V(d0, y0, h, 0, 0, q, u0, 0); V(I(d0, a0), J(y0, b0), h, 0, 0, q, u0, 0.3); V(I(d1, a1), J(y1, b1), h, 0, 0, q, u1, 0.3); V(d1, y1, h, 0, 0, q, u1, 0); B.q(i, i + 1, i + 2, i + 3); face(B, i, 0, 0, sx, sz, q, dir); }
  }
  // its light
  const m = B.m; void m; B.p(0, '#ffffff', 0.4, 0, 3); const lc = LIGHT[z]; const c = new THREE.Color(lc), cc = [c.r, c.g, c.b].map((e) => Math.round(255 * Math.sqrt(e)));
  for (let k = 0; k + 1 < P.length; k++) { const [d0, y0, a0, b0] = P[k], [d1, y1, a1, b1] = P[k + 1]; if (y0 < 0.5 && y1 < 0.5) continue; const g = dp + 0.02, i = B.n, v = (d, y, a, b, h) => { B.col = cc; const p = at(d + a * g, y + b * g, h); B.v(p[0], p[1], p[2], sx * a, b, sz * a, 0, 0); }; v(d0, y0, a0, b0, -0.07); v(d0, y0, a0, b0, 0.07); v(d1, y1, a1, b1, 0.07); v(d1, y1, a1, b1, -0.07); B.q(i, i + 1, i + 2, i + 3); face(B, i, a0, b0, sx, sz, 0, dir); }
}
/** the last quad turned so that it is seen from the side its normal points to */
function face(B, i, nd, ny, sx, sz, nh, dir) {
  const X = B.P, a = i * 3, b = a + 3, c = a + 6, ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2], nx = uy * vz - uz * vy, n2 = uz * vx - ux * vz, nz = ux * vy - uy * vx, wx = sx * nd + dir[0] * nh, wz = sz * nd + dir[1] * nh;
  if (nx * wx + n2 * ny + nz * wz < 0) { const I = B.I, j = B.ni; for (let k = j - 6; k < j; k += 3) { const w = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = w; } }
}

/** the bulkhead before the place k, round its door: seen from both sides */
function bulkhead(B, C, k, low) {
  const s0 = ZONES[k].s0, F0 = ZONES[k - 1].floor, F = ZONES[k].floor, y0 = F + DOOR.y, R = DOOR.r + 0.02, out = [], n = PROFILE.length; for (let j = 0; j < n * 2 - 1; j++) { const i = j < n ? j : 2 * (n - 1) - j, [d, y] = PROFILE[i]; out.push([d * (j < n ? 1 : -1), i ? F + y : F0]); }
  const hole = Array.from({ length: low ? 24 : 40 }, (_, j) => { const e = -(j / (low ? 24 : 40)) * TAU; return [Math.cos(e) * R, y0 + Math.sin(e) * R]; }), v = (l) => l.map(([x, y]) => new THREE.Vector2(x, y)), tri = THREE.ShapeUtils.triangulateShape(v(out), [v(hole)]), all = [...out, ...hole];
  const f = C.frame(s0), o = C.toWorld(s0, 0), q = C.toWorld(s0, 1), sx = q.x - o.x, sz = q.z - o.z;
  for (const e of [-1, 1]) { const z = e < 0 ? k - 1 : k, S = STYLE[z], outside = OUT.has(z), [l, c, r, m, t, g] = outside ? A(L.panel, '#e0e4ec', 0.45, 0.3, 5, 0.16) : S.mid(1), base = new THREE.Color(c), li = new THREE.Color(outside ? '#ffffff' : S.light), i0 = B.n; B.p(l, '#ffffff', r, m, Math.min(0.9, g));
    for (const [d, y] of all) { const w = 0.4 + 0.75 * Math.exp(-Math.max(0, Math.hypot(d, y - y0) - R) / 5); B.col = [base.r * (0.5 + 0.5 * li.r) * w, base.g * (0.5 + 0.5 * li.g) * w, base.b * (0.5 + 0.5 * li.b) * w].map((x) => Math.round(255 * Math.sqrt(Math.min(1, x)))); B.v(o.x + sx * d + f.tx * e * 0.4, y, o.z + sz * d + f.tz * e * 0.4, f.tx * e, 0, f.tz * e, (d * -e) / t, y / t); }
    for (const [a, b, c1] of tri) { const [p, u, w] = [all[a], all[b], all[c1]], cr = (u[0] - p[0]) * (w[1] - p[1]) - (u[1] - p[1]) * (w[0] - p[0]); if ((cr > 0) === (e < 0)) B.t(i0 + a, i0 + b, i0 + c1); else B.t(i0 + a, i0 + c1, i0 + b); } }
}

/** the ring round a door, its lamps and its name: B stands in the middle of the door, +z looks back at who comes */
export function doorRing(B, D, k) {
  const R = DOOR.r, S = D ? 48 : 26, a = LIGHT[k - 1], b = LIGHT[k];
  B.rim('#ffffff').p(L.steel, '#dfe4ec', 0.35, 0.6).at(0, 0, 0, 0, Math.PI / 2).ring(R + 0.24, 0.62, S, D ? 9 : 6, { nu: 18 }); B.p(L.hazard, '#ffffff', 0.5, 0.1).at(0, 0, 0, 0, Math.PI / 2).rings([[R + 1.7, 0.47, 0, 1], [R + 0.8, 0.47, 0, 1]], S, { nu: 26, v1: 0.4 }); B.rings([[R + 0.8, -0.47, 0, -1], [R + 1.7, -0.47, 0, -1]], S, { nu: 26, v1: 0.4 });
  for (const e of [-1, 1]) { const c = e > 0 ? a : b; B.p(0, c, 0.4, 0, 3).at(0, 0, e * 0.52, 0, Math.PI / 2).ring(R + 0.24, 0.1, S, 5); for (let j = 0; j < 12; j++) { const t = (j / 12) * TAU; B.p(0, c, 0.4, 0, 3).at(Math.cos(t) * (R + 2.1), Math.sin(t) * (R + 2.1), e * 0.44).box(0.5, 0.5, 0.1, 0.02).lamp(0, 0, e * 0.1, c, D ? 2.6 : 2); } }
  // what lies behind it is written over it, on both sides of the wall
  for (const [f, q] of [[0, k], [Math.PI, k]]) { const w = 9.4, h = w * 0.166 * 1.02, y = R + 3.5; B.p(0, '#141a26', 0.4, 0.3).at(0, y, f ? -0.5 : 0.5).box(w * 1.05, h * 1.24, 0.24, 0.05); B.p(L.signs, '#ffffff', 0.4, 0, 2.6).at(0, y, f ? -0.63 : 0.63, f); B.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], part(q, 2, 6, 0.004)); B.lamp(0, 0, 0.4, LIGHT[q], 7); }
  B.at();
}
/** one half of the door; e: which side it slides away to */
export function doorLeaf(B, D, k, e) {
  const R = DOOR.r - 0.02, n = D ? 22 : 12, P = [[0, -R]]; for (let j = 1; j < n; j++) { const a = -Math.PI / 2 + (j / n) * Math.PI; P.push([Math.cos(a) * R, Math.sin(a) * R]); } P.push([0, R]); const Q = e > 0 ? P : P.map(([x, y]) => [-x, y]).reverse();
  B.rim('#ffffff').p(L.panel, ['#ffffff', '#ffb080', '#c8f0c8', '#c8f0ff', '#ffffff', '#ffc070', '#a8a0ff', '#e0b0a0', '#a0c0ff', '#c8c0ff'][k], 0.35, 0.35).at(0, 0, 0).cut(Q, 1, 1, 0.34, { t: 5 }); B.p(L.hazard, '#ffffff', 0.5).at(e * 0.26, 0, 0).box(0.5, R * 1.96, 0.37, 0); for (const f of [-1, 1]) for (let j = 0; j < 5; j++) { B.p(0, '#5a606c', 0.4, 0.6).at(e * R * 0.46, (j - 2) * R * 0.3, f * 0.18).box(R * 0.62 * (1 - 0.13 * Math.abs(j - 2)), 0.4, 0.12, 0.03); B.p(0, LIGHT[k], 0.4, 0, 2.4).at(e * R * 0.46, (j - 2) * R * 0.3, f * 0.245).box(R * 0.4 * (1 - 0.13 * Math.abs(j - 2)), 0.1, 0.02, 0); } B.at();
}

// ---------------------------------------------------------------- the shell of a hall, seen from outside: from s0 on to s1
function shell(B, C, z, s0, s1, low) {
  const F = ZONES[z].floor, o = WALL + 1.6, P = [[o, 3], [o, 13]].concat([25, 50, 75].map((a) => { const t = a * Math.PI / 180; return [o * Math.cos(t), 13 + 18.4 * Math.sin(t)]; }), [[0, 31.4]]), under = [[o * 0.8, -6], [0, -9.4]], half = [...under.slice().reverse(), ...P].map(([d, y]) => [d, y]), ring = [...half, ...half.slice(1, -1).reverse().map(([d, y]) => [-d, y])], m = ring.length, len = 10, dir = Math.sign(s1 - s0), n = Math.round(Math.abs(s1 - s0) / len), c = new THREE.Color(['#e8ecf2', '#f4ece0', '#e4f0e4', '#f0f6fa', '#ffffff', '#c8b8a0', '#a8a0e0', '#b09a94', '#a0b4d8', '#ffffff'][z]);
  const W = (s, d, y) => { const p = C.toWorld(s, d); return [p.x, F + y, p.z]; };
  for (let k = 0; k < n; k++) for (let j = 0; j < m; j++) {
    const a = ring[j], b = ring[(j + 1) % m], S0 = s0 + dir * k * len, S1 = S0 + dir * len, V = Math.abs(Math.floor(Math.sin(k * 12.9 + j * 78.2 + z) * 1000)), md = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - 10, l = Math.hypot(md, my) || 1, p = C.frame((S0 + S1) / 2), q = C.toWorld((S0 + S1) / 2, 0), q1 = C.toWorld((S0 + S1) / 2, 1), sx = q1.x - q.x, sz = q1.z - q.z, N = [sx * md / l, my / l, sz * md / l]; void p;
    const sh = 0.55 + 0.45 * Math.max(0, N[1]); B.p([L.panel, L.greeb, L.panel, L.vent, L.panel][V % 5], '#ffffff', 0.45, 0.35, 0.1); B.col = [c.r * sh, c.g * sh, c.b * sh].map((e) => Math.round(255 * Math.sqrt(e))); const i = B.n, w = Math.hypot(b[0] - a[0], b[1] - a[1]); for (const [s, d, u, v] of [[S0, a, 0, 0], [S1, a, len / 5, 0], [S1, b, len / 5, w / 5], [S0, b, 0, w / 5]]) { const t = W(s, d[0], d[1]); B.v(t[0], t[1], t[2], N[0], N[1], N[2], u, v); } B.q(i, i + 1, i + 2, i + 3); turn(B, i, N);
    // lit windows
    if (a[1] >= 3 && b[1] >= 3 && V % 3 && !low) for (let e = 0; e < 3; e++) { const u0 = 0.14 + e * 0.27, u1 = u0 + 0.17, v0 = 0.34, v1 = 0.62, at = (u, v) => { const s = S0 + (S1 - S0) * u, d = a[0] + (b[0] - a[0]) * v, y = a[1] + (b[1] - a[1]) * v, t = W(s, d, y); return [t[0] + N[0] * 0.06, t[1] + N[1] * 0.06, t[2] + N[2] * 0.06]; }; B.p(0, (V >> e) % 4 ? LIGHT[z] : '#28304a', 0.3, 0, (V >> e) % 4 ? 2 : 0.2); const h = B.n; for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) { const t = at(u, v); B.v(t[0], t[1], t[2], N[0], N[1], N[2], 0, 0); } B.q(h, h + 1, h + 2, h + 3); turn(B, h, N); }
  }
  // the end of it, over and under the round door: its own colour, a ring of ribs
  for (let k = 0; k <= n; k += 2) { const s = s0 + dir * (k * len + 0.6), pts = ring.map(([d, y]) => W(s, d * 1.02, 10 + (y - 10) * 1.02)); pts.push(pts[0]); B.p(0, PAL[z][0] === '#ffffff' ? '#c8ced8' : PAL[z][0], 0.4, 0.3).at().base(0, 0, 0, 0); B.tube(pts, 0.6, low ? 4 : 6, { open: true }); }
}
function turn(B, i, N) { const X = B.P, a = i * 3, b = a + 3, c = a + 6, ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = X[c + 2] - X[a + 2]; if ((uy * vz - uz * vy) * N[0] + (uz * vx - ux * vz) * N[1] + (ux * vy - uy * vx) * N[2] < 0) { const I = B.I, j = B.ni; for (let k = j - 6; k < j; k += 3) { const w = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = w; } } }

// ---------------------------------------------------------------- the light on the floor, by a grid of cells
class Pools {
  constructor() { this.cells = new Map(); }
  add(x, z, col, r, k) { const c = new THREE.Color(col), e = { x, z, r, c: [c.r * k, c.g * k, c.b * k] }, q = 16; for (let i = Math.floor((x - r) / q); i <= Math.floor((x + r) / q); i++) for (let j = Math.floor((z - r) / q); j <= Math.floor((z + r) / q); j++) { const key = i * 100003 + j; let a = this.cells.get(key); if (!a) this.cells.set(key, a = []); a.push(e); } }
  at(x, z, out) { out[0] = out[1] = out[2] = 0; const a = this.cells.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)); if (a) for (const e of a) { const d = Math.hypot(x - e.x, z - e.z) / e.r; if (d < 1) { const w = (1 - d) * (1 - d); out[0] += e.c[0] * w; out[1] += e.c[1] * w; out[2] += e.c[2] * w; } } return out; }
}
function floorMaterial(u, low) {
  const m = trailMaterial(u, { lite: true, fx: {}, key: 'stationfloor' }), was = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    was(sh);
    sh.vertexShader = sh.vertexShader.replace('varying float vWake;', 'varying float vWake; varying vec3 vGr;').replace('vec4 wpB = vec4(transformed, 1.0);', 'vec4 wpB = vec4(transformed, 1.0); vGr = wpB.xyz;');
    sh.fragmentShader = `varying vec3 vGr;
float gH(vec2 p) { return fract(sin(dot(floor(p), vec2(41.3, 289.1))) * 3758.5453); }
float gN(vec2 p) { vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gH(p), gH(p + vec2(1.0, 0.0)), f.x), mix(gH(p + vec2(0.0, 1.0)), gH(p + vec2(1.0, 1.0)), f.x), f.y); }
` + sh.fragmentShader
      .replace('diffuseColor.rgb = vCol.rgb * tx.rgb;', `diffuseColor.rgb = tx.rgb * vMat.z;
  vec3 gv = vGr - cameraPosition; float gd = length(gv.xz), wetK = vMat.y, wet = wetK * (0.55 + 0.45 * smoothstep(0.3, 0.75, gN(vGr.xz * 0.19)));
  float an = atan(gv.x, gv.z), st = gN(vec2(an * 34.0, log2(gd + 1.0) * 2.4 + 7.0)); st = 0.35 + 1.5 * st * st;
  float arc = 0.0; if (gd < 70.0) { vec2 ap = vGr.xz * 0.42; float cell = gH(vGr.xz * 0.085 + floor(uT * 1.7) * 7.0), k = gN(ap + vec2(uT * 0.9, 0.0)) ${low ? '' : '+ 0.4 * gN(ap * 2.7 - vec2(0.0, uT * 2.1)) - 0.2'}; arc = step(0.8, cell) * smoothstep(0.045, 0.0, abs(k - 0.5)) * (0.4 + 0.6 * step(0.4, fract(uT * 9.0 + cell * 5.0))) * (1.0 - smoothstep(35.0, 70.0, gd)); }`)
      .replace('float roughnessFactor = clamp(vMat.y, 0.06, 1.0);', 'float roughnessFactor = mix(0.7, 0.16, wet);')
      .replace('float metalnessFactor = vMat.z;', 'float metalnessFactor = 0.0;')
      .replace('totalEmissiveRadiance = diffuseColor.rgb * shine;', 'vec3 pool = vCol.rgb * (0.35 + 0.65 * vWake); totalEmissiveRadiance = pool * (tx.rgb * min(0.85, 0.2 + vMat.z * 1.6) * (1.0 - 0.5 * wet) + wet * st * 0.6 * smoothstep(1.0, 7.0, gd)) + vec3(0.35, 0.85, 1.0) * arc * 1.6;');
  };
  m.customProgramCacheKey = () => 'stationfloor' + (low ? 'L' : 'S');
  return m;
}

/** [{ geo, mat, a, b, z, far, out }] */
export function buildGround(C, world) {
  const low = world.low, P = new Pools(), { level, scenePlan } = world, out = [], tmp = [0, 0, 0], B = new Kit(), fm = floorMaterial(world.u, low), hm = world.matSide;
  for (const e of scenePlan.items) if (e.glow) P.add(e.x, e.zz, e.glow[0], e.glow[1], e.glow[2]);
  for (const c of level.colliders) if (!c.dynamic && c.s !== undefined && c.kind !== 'ground' && c.type !== 'bulkhead') { const h = c.y - C.W(c.s), z = c.zone === undefined ? stationZoneAt(c.s) : c.zone; if (OUT.has(z)) continue; if (c.type === 'decor') P.add(c.x, c.z, LIGHT[z], 7.5, 0.6); else if (h < 9 && c.render !== false) P.add(c.x, c.z, c.type === 'checkpoint' ? '#8dffc6' : Math.round((c.v || 0) * 37) % 3 ? LIGHT[z] : PAL[z][Math.round((c.v || 0) * 91) % 5], 4.5 + h * 0.35, 0.6 / (1 + (h / 4.5) ** 2)); }
  const step = low ? 3.87 : 2.9, across = Math.round((WALL * 2) / step), DS = Array.from({ length: across + 1 }, (_, i) => -WALL + (WALL * 2 * i) / across), K = DS.length; // (from wall to wall, whatever the step)
  ZONES.forEach((q, z) => {
    if (OUT.has(z)) return;
    const a0 = z ? q.s0 : BACK, b0 = ZONES[z + 1].s0, [l, t, k, wet] = STYLE[z].floor, n = Math.max(1, Math.round((b0 - a0) / 118)), fl = q.floor;
    // the light from the walls: a lamp at the foot of every rib
    for (let s = a0; s <= b0; s += BAY) for (const e of [-1, 1]) { const p = C.toWorld(s, e * (WALL - 1.2)); P.add(p.x, p.z, STYLE[z].light, 9, 0.55); } for (let s = a0 + 12; s <= b0; s += 24) { const p = C.toWorld(s, 0); P.add(p.x, p.z, STYLE[z].light, 20, 0.35); }
    for (let j = 0; j < n; j++) {
      const a = a0 + (b0 - a0) * j / n, b = a0 + (b0 - a0) * (j + 1) / n, m = Math.round((b - a) / step); B.reset(); B.base(0, 0, 0, 0); B.at();
      for (let i = 0; i <= m; i++) { const s = a + (b - a) * i / m; for (const d of DS) { const p = C.toWorld(s, d); P.at(p.x, p.z, tmp); B.p(l, [255, 255, 255], wet, k, 1); B.col = tmp.map((x) => Math.round(255 * Math.sqrt(Math.min(1, x + 0.02)))); B.v(p.x, fl, p.z, 0, 1, 0, d / t, s / t); } }
      for (let i = 0; i < m; i++) for (let o = 0; o + 1 < K; o++) { const p = i * K + o; B.q(p, p + 1, p + K + 1, p + K); }
      { const I = B.I, X = B.P, i0 = I[0] * 3, i1 = I[1] * 3, i2 = I[2] * 3, ny = (X[i1 + 2] - X[i0 + 2]) * (X[i2] - X[i0]) - (X[i1] - X[i0]) * (X[i2 + 2] - X[i0 + 2]); if (ny < 0) for (let i = 0; i < B.ni; i += 3) { const w = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = w; } }
      out.push({ geo: B.geometry(), mat: fm, a, b, z, far: 300 });
      for (const plain of low ? [true] : [false, true]) { B.reset(); B.base(0, 0, 0, 0); B.at(); hall(B, C, z, a, b, plain); if (j === n - 1 && !OUT.has(z + 1)) ribAt(B, C, z, b - 0.4, fl, ribOf(z, 1), new THREE.Color(STYLE[z].light), plain); out.push({ geo: B.geometry(), mat: hm, a, b, z, far: 300, noShade: true, lod: low ? 0 : plain ? 2 : 1 }); }
    }
  });
  // the bulkheads (each belongs to both places), and the shells seen from outside
  for (let k = 1; k < ZONES.length; k++) { B.reset(); B.base(0, 0, 0, 0); B.at(); bulkhead(B, C, k, low); const s = ZONES[k].s0; out.push({ geo: B.geometry(), mat: hm, a: s - 1, b: s + 1, z: k, z2: k - 1, far: 330, noShade: true }); }
  for (const [z, s0, s1, of] of [[LAB, ZONES[SPACE].s0 - 0.6, ZONES[SPACE].s0 - 300, SPACE], [ROBOT, ZONES[ROBOT].s0 + 0.6, ZONES[ROBOT].s0 + 300, SPACE], [CONTROL, ZONES[MAST].s0 - 0.6, ZONES[MAST].s0 - 340, MAST]]) { B.reset(); B.base(0, 0, 0, 0); B.at(); shell(B, C, z, s0, s1, low); out.push({ geo: B.geometry(), mat: hm, a: Math.min(s0, s1), b: Math.max(s0, s1), z: of, far: 520, noShade: true, shell: true }); }
  void S_END; return out;
}
