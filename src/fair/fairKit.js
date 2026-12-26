// THE NIGHT FAIR: the colours of its places and what every builder uses: poles,
// pedestals, rows of bulbs, neon, springs, balloons to hang things from.
// A thing is built in its own frame: 0 is its middle, its top at hy, +z the way on.
import { L, part } from './fairTex.js';
import { shape, starShape } from '../trail/trailMesh.js';
import { GATE, SWEET, CAROUSEL, GAMES, BUMPER, GHOST, FUN, SPLASH, COASTER, WHEEL } from './fairConfig.js';

export const TAU = Math.PI * 2, U = Math.PI / 2;
export const pick = (a, k) => a[((k % a.length) + a.length) % a.length];
export const seg = (D, r) => (D ? (r > 1.7 ? 30 : r > 1.1 ? 22 : 16) : 10);
export { L, part };

// the colours of each place
export const PAL = [
  ['#d8202c', '#ffc62c', '#1f86a8', '#f4ead8', '#e8782c', '#7a2a8a'],
  ['#ff6aa8', '#ffe08a', '#6ad0c8', '#ff4a5a', '#b88aff', '#8a4a24'],
  ['#a81c34', '#e8b03a', '#1c5a7a', '#f6ead0', '#6a3a8a', '#2f8a6a'],
  ['#0f8a7a', '#ff7a2c', '#ffd23a', '#e8304a', '#3a6ad0', '#f4ead8'],
  ['#ffc62c', '#e8302c', '#2a8ae0', '#2c2c38', '#38c06a', '#ff7a2c'],
  ['#7a4ab0', '#8ac83a', '#e8761c', '#c8c0a8', '#3a8a6a', '#a8304a'],
  ['#e8284a', '#24a8c8', '#ffc62c', '#7a3ac8', '#2fb86a', '#ff7a2c'],
  ['#2a9ad0', '#ffd23a', '#ff6a4a', '#5ae0d0', '#ffffff', '#3a5ac8'],
  ['#e8442c', '#ffb02c', '#3a4a68', '#d8dce4', '#2f9ab0', '#8a2a3a'],
  ['#ffc83a', '#3a4ab8', '#e8486a', '#7a4ad0', '#fff0c8', '#2a9ab0'],
];
export const RIMC = ['#ffe9b0', '#ffffff', '#ffe08a', '#fff4d8', '#d8dce4', '#8a7a9a', '#ffffff', '#ffffff', '#ffd8a0', '#ffe08a'];
/** what the lamps of a place shine like */
export const LIGHT = ['#ffc870', '#ff9ac8', '#ffd890', '#8affd8', '#ffe04a', '#a8ff6a', '#e88aff', '#7ae0ff', '#ffa050', '#ffe0a0'];
export const GOLD = [L.gold, '#ffc84a', 0.3, 0.8], CHROME = [0, '#dfe4ec', 0.16, 0.9], STEEL = [L.steel, '#dfe4ec', 0.4, 0.7], DARK = [0, '#2a2a36', 0.55, 0.2], IRON = [0, '#4a4e5a', 0.45, 0.6];

/** a picture w × h standing in the plane one looks at from +z */
export const pic = (B, w, h, f = [0, 0, 1, 1], z = 0) => B.quad([-w / 2, -h / 2, z], [w / 2, -h / 2, z], [w / 2, h / 2, z], [-w / 2, h / 2, z], f);
/** a picture lying at the height y, the right way round for who comes along +z */
export const topPic = (B, hx, hz, y, f = [0, 0, 1, 1]) => B.quad([hx, y, -hz], [-hx, y, -hz], [-hx, y, hz], [hx, y, hz], f);
/** lying on its back at the height y (top): a cut outline, th thick */
export const lay = (B, pts, sx, sz, y, th, yw = 0, o = {}) => { B.at(0, y - th / 2, 0, yw, -U).cut(pts, sx, sz, th, o); B.at(); };
/** the spot on the side of a round thing that who comes sees first; one works there in the plane facing them */
export const front = (B, q, r, y, turn = 0) => B.at(-Math.sin(q.yw + turn) * r, y, -Math.cos(q.yw + turn) * r, q.yw + turn + Math.PI);

// ---------------------------------------------------------------- what shines
/** a row of bulbs round a thing: they run */
export function bulbRing(B, D, r, y, o = {}) {
  const e = o.e || 0.34, h = o.h || 0.2, n8 = Math.max(1, Math.round((TAU * r) / (8 * e))), v = h / (16 * e), S = o.S || seg(D, r), c = o.c || '#ffffff';
  B.p(L.bulbs, c, 0.5, 0, 2.6).rings([[r, y - h / 2, 1, 0], [r, y + h / 2, 1, 0]], S, { nu: n8, v0: 0.5 - v, v1: 0.5 + v });
  if (D && !o.dim) { const n = n8 * 4; for (let k = 0; k < n; k++) { const a = -((k * 2 + 0.5) / (n8 * 8)) * TAU; B.lamp(Math.cos(a) * r, y, Math.sin(a) * r, o.l || '#ffb850', o.s || 0.62, 0.05 + ((k * 2) % 3) * 0.3); } }
  return B;
}
/** the same along the sides of a long one */
export function bulbBox(B, D, hx, hz, y, o = {}) {
  const e = o.e || 0.34, h = o.h || 0.2, v = h / (16 * e), st = [L.bulbs, o.c || '#ffffff', 0.5, 0, 2.6];
  for (const [w, zz, a] of [[hx, hz, 0], [hz, hx, U], [hx, hz, Math.PI], [hz, hx, -U]]) { const n = Math.max(1, Math.round((w * 2) / e)); B.p(...st).at(0, y, 0, a); pic(B, w * 2, h, [0, 0.5 - v, n / 8, 0.5 + v], zz + 0.006); if (D && !o.dim) for (let k = 0; k < n; k += 2) B.lamp(-w + ((k + 0.5) / n) * w * 2, 0, zz + 0.05, o.l || '#ffb850', o.s || 0.62, 0.05 + (k % 3) * 0.3); }
  B.at(); return B;
}
/** bulbs strung on a wire through points: every e metres one; o.all: its halo on each */
export function festoon(B, D, a, b, sag, cols, o = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(4, Math.round(l / (o.e || 1.1))), P = [], at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t], K = D ? 14 : 8;
  for (let k = 0; k <= K; k++) P.push(at(k / K));
  B.p(0, '#1c1a24', 0.8).tube(P, o.r || 0.025, 3, { open: true });
  for (let k = 0; k < n; k++) { const [x, y, z] = at((k + 0.5) / n), c = pick(cols, k); B.p(0, c, 0.4, 0, 2.4); if (D) { const s = o.s || 0.11, y0 = y - s * 1.7; for (const f of [0, 1]) { const w = f ? [0, s] : [s, 0]; B.quad([x - w[0], y0, z - w[1]], [x + w[0], y0, z + w[1]], [x + w[0] * 0.5, y, z + w[1] * 0.5], [x - w[0] * 0.5, y, z - w[1] * 0.5]); B.quad([x + w[0], y0, z + w[1]], [x - w[0], y0, z - w[1]], [x - w[0] * 0.5, y, z - w[1] * 0.5], [x + w[0] * 0.5, y, z + w[1] * 0.5]); } } B.lamp(x, y - 0.12, z, c, o.halo || 0.9, o.run ? 0.05 + (k % 3) * 0.3 : 0); }
  return B;
}
/** a glowing tube round a thing */
export const neonRing = (B, D, r, y, col, h = 0.09, S) => B.p(0, col, 0.4, 0, 3).rings([[r, y - h / 2, 1, 0], [r, y + h / 2, 1, 0]], S || seg(D, r));
export const neonBox = (B, hx, hz, y, col, h = 0.08) => { B.p(0, col, 0.4, 0, 3); for (const [w, zz, a] of [[hx, hz, 0], [hz, hx, U], [hx, hz, Math.PI], [hz, hx, -U]]) { B.at(0, y, 0, a); pic(B, w * 2, h, undefined, zz + 0.006); } B.at(); return B; };

// ---------------------------------------------------------------- what holds things up
/** a pole of the place, from the ground up to y1 */
export function post(B, z, D, y0, y1, w = 0.34, x = 0, zz = 0) {
  const h = y1 - y0; if (h < 0.05) return; const y = (y0 + y1) / 2, r = w * 0.62, S = D ? 12 : 6, foot = (l, c, m = 0.2) => { if (D) B.p(l, c, 0.6, m).at(x, y0 + 0.08, zz).cyl(r * 2.6, r * 2.1, 0.16, 0.03, S); }, cap = (a) => { if (D && h > 0.8) B.p(...a).at(x, y1 - 0.1, zz).cyl(r * 1.05, r * 2.0, 0.2, 0.02, S); };
  const pole = (l, c, ro, m, t, nu = 1) => B.p(l, c, ro, m).at(x, y, zz).cyl(r, r, h, 0, S, { nu, v1: h / t, noB: 1 });
  switch (z) {
    case GATE: pole(L.strR, '#ffffff', 0.5, 0, 9, 1); foot(...GOLD.slice(0, 2), 0.8); cap(GOLD); break;
    case SWEET: pole(L.candy, '#ffffff', 0.3, 0, TAU * r, 1); foot(0, '#ffffff'); cap([0, '#ffffff', 0.4]); break;
    case CAROUSEL: { B.p(...GOLD); if (D) { const n = Math.min(40, Math.max(6, Math.round(h * 5))), P = Array.from({ length: n + 1 }, (_, k) => [Math.cos(k * 0.9) * r * 0.34, (k / n) * h - h / 2, Math.sin(k * 0.9) * r * 0.34]); B.at(x, y, zz).tube(P, r * 0.72, 7, { open: true, t: 1.2 }); } else B.at(x, y, zz).cyl(r, r, h, 0, S, { v1: h / 2, noB: 1 }); foot(0, '#a81c34'); cap(GOLD); break; }
    case GAMES: B.p(L.planks, '#e8c8a0', 0.8).at(x, y, zz).box(r * 2.1, h, r * 2.1, 0.03, { t: 2.2 }); if (D && h > 1.6) for (let k = 0; k < Math.min(4, Math.floor(h / 1.8)); k++) B.p(0, pick(PAL[GAMES], k), 0.5).at(x, y1 - 0.7 - k * 1.8, zz).box(r * 2.25, 0.34, r * 2.25, 0.02); foot(L.planks, '#a8804a', 0); break;
    case BUMPER: B.p(L.hazard, '#ffffff', 0.5, 0.2).at(x, y, zz).box(r * 2, h, r * 2, 0.02, { t: 1.4 }); foot(0, '#2c2c38', 0.5); cap([0, '#c8ccd4', 0.3, 0.8]); break;
    case GHOST: { const e = 0.13 * Math.min(1, h / 3); B.p(L.oldw, '#ffffff', 0.9); if (D) { const n = Math.max(2, Math.min(7, Math.round(h / 1.2))), P = Array.from({ length: n + 1 }, (_, k) => [x + (k && k < n ? Math.sin(k * 2.3 + h) * e : 0), y0 + (k / n) * h, zz + (k && k < n ? Math.cos(k * 1.7 + h) * e : 0)]); B.at().tube(P, (t) => r * (1.15 - 0.35 * t), 7, { open: true, nu: 1, t: 2.4 }); } else B.at(x, y, zz).cyl(r * 1.15, r * 0.8, h, 0, S, { v1: h / 2.4, noB: 1 }); foot(L.earth, '#ffffff', 0); break; }
    case FUN: { const n = Math.max(1, Math.min(9, Math.round(h / 1.1))), q = h / n; for (let k = 0; k < n; k++) B.p(0, k % 2 ? '#ffffff' : pick(PAL[FUN], n - k), 0.4).at(x, y0 + (k + 0.5) * q, zz).cyl(r * (k % 2 ? 0.85 : 1.15), r * (k % 2 ? 1.15 : 0.85), q, 0, S, { noB: 1 }); foot(0, '#7a3ac8'); break; }
    case SPLASH: pole(0, pick(['#2a9ad0', '#ffd23a', '#ff6a4a'], Math.round(h * 7)), 0.3, 0.1, 2); if (D) { B.p(0, '#ffffff', 0.35); const n = Math.min(6, Math.floor(h / 1.5)); for (let k = 1; k <= n; k++) B.at(x, y0 + (k / (n + 1)) * h, zz).cyl(r * 1.35, r * 1.35, 0.13, 0.02, S); } foot(L.tilesB, '#ffffff', 0); cap([0, '#ffffff', 0.35]); break;
    case COASTER: B.p(0, '#e8442c', 0.45, 0.3); if (D) { for (const a of [-1, 1]) for (const b of [-1, 1]) B.at(x + a * r, y, zz + b * r).cyl(0.045, 0.045, h, 0, 5, { noB: 1 }); const n = Math.min(12, Math.max(1, Math.round(h / (r * 3)))), g = h / n; for (let k = 0; k < n; k++) for (let e = 0; e < 4; e++) { const a = e * U, s = (k + e) % 2 ? 1 : -1, cx = Math.cos(a) * r, cz = -Math.sin(a) * r, ex = Math.sin(a) * r, ez = Math.cos(a) * r; B.at(x, y0 + (k + 0.5) * g, zz).tube([[cx - ex * s, -g / 2, cz - ez * s], [cx + ex * s, g / 2, cz + ez * s]], 0.03, 3, { open: true }); } } else B.p(L.grid, '#ff8a6a', 0.6, 0.3).at(x, y, zz).box(r * 2, h, r * 2, 0, { t: 1.6 }); foot(L.bolts, '#a8acb4', 0.5); cap([L.bolts, '#c8ccd4', 0.4, 0.6]); break;
    default: pole(0, '#2a3468', 0.4, 0.4, 2); if (D) { B.p(...GOLD); const n = Math.min(6, Math.floor(h / 1.7)); for (let k = 1; k <= n; k++) B.at(x, y0 + (k / (n + 1)) * h, zz).cyl(r * 1.3, r * 1.3, 0.16, 0.03, S); } foot(...GOLD.slice(0, 2), 0.8); cap(GOLD);
  }
  B.at();
}
/** a coil from y0 up to y1 */
export function coil(B, D, y0, y1, r, col = '#c8ccd4', o = {}) {
  const h = y1 - y0; if (h < 0.1) return; const t = Math.max(2, Math.min(9, h / 0.42)), n = Math.round(t * (D ? 11 : 6)), P = Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * t * TAU; return [Math.cos(a) * r, y0 + (k / n) * h, Math.sin(a) * r]; });
  B.p(0, col, 0.3, o.m === undefined ? 0.7 : o.m).at().tube(P, o.r || 0.1, D ? 6 : 4); B.at();
}
/** what a tall step stands on, as wide as it is, from the ground to y1; o: a box hx, hz or a round one r */
export function ped(B, z, D, o, y0, y1, v = 0, t = 0) {
  const h = y1 - y0; if (h < 0.02) return; const y = (y0 + y1) / 2, V = Math.floor(v * 97) + t, P = PAL[z], round = o.shape ? o.shape === 'cyl' : !!o.r;
  const box = (a, k, c) => B.p(...a).at(0, y, 0).slab(o.hx * 2, h, o.hz * 2, 0.05, { t: k, top: c, noB: 1 }), cyl = (a, k, c) => B.p(...a).at(0, y, 0).drum(o.r, o.r, h, 0.05, seg(D, o.r), { nu: Math.max(1, Math.round((o.r * TAU) / k)), v1: h / k, top: c, t: k, noB: 1 });
  const put = (a, k, c) => { if (round) cyl(a, k, c); else box(a, k, c); B.at(); };
  switch (z) {
    case GATE: put([pick([L.strR, L.strB, L.strY], V), '#ffffff', 0.75], 3); break;
    case SWEET: put([pick([L.swtile, L.wafer, L.candy], V), pick(['#ffffff', '#ffe8f0'], V), 0.6], 2.6); break;
    case CAROUSEL: put([L.rococo, '#ffffff', 0.5, 0.1], 3.2); break;
    case GAMES: put([L.planks, pick(['#8ae0d0', '#ffd8a0', '#ff9a8a', '#a8c8ff'], V), 0.75], 2.6); break;
    case BUMPER: put([pick([L.hazard, L.bolts, L.rubber], V), pick(['#ffffff', '#ffd23a', '#c8ccd8'], V), 0.55, 0.15], 2.6); break;
    case GHOST: put([pick([L.cobble, L.oldw], V), pick(['#c8c8d0', '#ffffff'], V), 0.92], 2.8); break;
    case FUN: put([pick([L.harl, L.optic, L.checker], V), '#ffffff', 0.6], 2.8); break;
    case SPLASH: put([L.tilesB, pick(['#ffffff', '#fff0c8'], V), 0.3], 2.4); break;
    case COASTER: put([pick([L.grid, L.bolts], V), pick(['#ff9a7a', P[4]], V), 0.5, 0.35], 2.6); break;
    default: put([L.stars, pick(['#8a9aff', '#b88aff', '#7ab8e8'], V), 0.55, 0.1], 4);
  }
  // (a tall one has a lit band round it)
  if (h > 3) { if (round) bulbRing(B, D, o.r + 0.01, y1 - 0.4, { dim: 1 }); else bulbBox(B, D, o.hx, o.hz, y1 - 0.4, { dim: 1 }); B.at(); }
}

// ---------------------------------------------------------------- what things hang from: balloons on a bar
const KNOT = 4.0;
/** two ropes w out to the sides, a bar 4 m up and what carries it all */
export function hang(B, D, z, w, y, v = 0) {
  const P = PAL[z], V = Math.floor(v * 97), S = D ? 12 : 7, rows = D ? 7 : 5;
  B.p(0, '#e8dcc0', 0.8); for (const s of [-1, 1]) B.at(s * w, y + KNOT / 2, 0).cyl(0.035, 0.035, KNOT, 0, 4, { noB: 1 });
  // (how it holds the step: the cable goes into a clasp that is bolted round the edge, and a bar runs through under it from one to the other)
  B.p(...GOLD); for (const s of [-1, 1]) { B.at(s * w, 0, 0).slab(0.13, y * 2 + 0.2, 0.42, 0.02); B.at(s * (w - 0.15), y + 0.022, 0).slab(0.34, 0.044, 0.34, 0.01); B.at(s * w, y + 0.2, 0).cyl(0.05, 0.085, 0.24, 0.02, 7); } B.at(0, -y - 0.07, 0).slab(w * 2 + 0.1, 0.09, 0.26, 0.02); B.at();
  B.p(L.planks, '#d8a870', 0.7).at(0, y + KNOT, 0, 0, 0, U).cyl(0.075, 0.075, w * 2 + 0.5, 0.02, D ? 8 : 5);
  if (z === BUMPER || z === COASTER) { // a small airship
    const Y = y + KNOT + 1.25, c = z === BUMPER ? '#ffc62c' : '#e8442c'; B.p(z === BUMPER ? L.strY : L.strR, '#ffffff', 0.45).at(0, Y, 0, 0, U).ball(0.85, 1.75, 0.8, S + 4, rows + 2, { nu: 2 }); B.p(0, c, 0.5); for (const a of [0, U, Math.PI, -U]) B.at(Math.cos(a) * 0.62, Y + Math.sin(a) * 0.62, -1.5, 0, 0, a).box(0.7, 0.06, 0.6, 0.02); B.p(...DARK).at(0, Y - 0.86, 0.1).box(0.4, 0.3, 0.8, 0.06); B.p(0, '#fff0b0', 0.4, 0, 2.4).at(0, Y - 0.86, 0.52).box(0.26, 0.14, 0.03, 0.01); B.lamp(0, 0, 0.05, '#ffd890', 0.9);
    B.p(0, '#e8dcc0', 0.8).at(); for (const s of [-1, 1]) B.tube([[s * 0.5, y + KNOT, 0], [s * 0.2, Y - 0.7, 0]], 0.02, 3, { open: true }); B.at(); return;
  }
  const n = D ? 6 : 4; for (let k = 0; k < n; k++) { // a bunch of balloons
    const a = k * 2.4 + V, e = k ? 0.62 : 0, x = Math.cos(a) * e, zz = Math.sin(a) * e, r = 0.52 + ((V + k * 5) % 4) * 0.04, Y = y + KNOT + 1.05 + (k % 3) * 0.32 + (k ? 0 : 0.6);
    const c = z === GHOST ? pick(['#e8f0e8', '#8a5ac8', '#e8761c'], k + V) : pick(P, k + V); B.p(0, c === '#2c2c38' ? '#ffffff' : c, 0.22, 0.05, 0.12).at(x, Y, zz).ball(r, r * 1.16, r, S, rows); if (D) { B.at(x, Y - r * 1.2, zz).cyl(0.07, 0.02, 0.1, 0, 5); B.p(0, '#e8dcc0', 0.8).at().tube([[x, Y - r * 1.2, zz], [x * 0.2, y + KNOT + 0.05, zz * 0.1]], 0.014, 3, { open: true }); if (z === GHOST && k % 3 === (V % 3)) { B.p(0, '#1a1420', 0.6); for (const s of [-1, 1]) B.at(x + s * r * 0.32, Y + r * 0.2, zz - r * 0.94).ball(0.08, 0.13, 0.05, 7, 5); } }
  }
  B.at();
}

// ---------------------------------------------------------------- outlines (100 is one)
const norm = (p) => { const f = (q) => q.forEach((e) => { e[0] /= 100; e[1] /= 100; }); f(p); (p.holes || []).forEach(f); return p; };
export const SHELL = norm(shape('M-22 -100 L22 -100 L28 -78 C60 -62 92 -30 100 10 C96 40 86 56 74 62 C70 80 54 88 44 86 C36 100 14 104 0 98 C-14 104 -36 100 -44 86 C-54 88 -70 80 -74 62 C-86 56 -96 40 -100 10 C-92 -30 -60 -62 -28 -78 Z', 4));
export const COFFIN = norm(shape('M-68 -100 L68 -100 L100 36 L74 100 L-74 100 L-100 36 Z')), GRIN = norm(shape('M-100 40 C-60 10 60 10 100 40 C80 -60 40 -90 0 -90 C-40 -90 -80 -60 -100 40 Z')), HEART = norm(shape('M0 -90 C-30 -60 -100 -20 -100 36 C-100 80 -40 100 0 50 C40 100 100 80 100 36 C100 -20 30 -60 0 -90 Z'));
export const FISHTAIL = norm(shape('M0 -30 C20 0 80 20 100 80 C60 60 20 60 0 40 C-20 60 -60 60 -100 80 C-80 20 -20 0 0 -30 Z')), WING2 = norm(shape('M0 0 C20 70 70 100 100 96 C96 76 88 66 78 58 C84 50 78 34 66 28 C64 12 40 -4 0 0 Z'));
export const STAR5 = starShape(5, 0.5), STAR8 = starShape(8, 0.62);
