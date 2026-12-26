// THE CITY: the colours of its places and what every builder uses: posts,
// pedestals, lit edges, signs, springs, and what carries the things that hang.
// A thing is built in its own frame: 0 is its middle, its top at hy, +z the way on.
//   The city is there twice, by day and by night (LOOKS): the same steps, the
// same streets. By night every step has a thin line of light round its edge.
import { L, part } from './cityTex.js';
import { shape, starShape, gearShape, roundShape, flowerShape } from '../trail/trailMesh.js';
import { PARK, STREET, METRO, CROSS, GARAGE, BUILD, HARBOR, STADIUM, MUSEUM, AIRPORT, ROOFS, ZENITH } from './cityConfig.js';

export const TAU = Math.PI * 2, U = Math.PI / 2;
// neon: the look picked for the map (a night from end to end); night: the lamps are lit where one builds just now
export const LOOKS = { neon: false, night: false };
/** before anything of a place is built: over the roofs it is evening by day too */
export const evening = (z) => { LOOKS.night = LOOKS.neon || z >= ROOFS; };
/** the wall a step is held by, where there is no post under it (the way round the tower) */
export const HOLD = { wall: null };
export const pick = (a, k) => a[((k % a.length) + a.length) % a.length];
export const seg = (D, r) => (D ? (r > 1.7 ? 30 : r > 1.1 ? 22 : 16) : 10);
export { L, part };

// the colours of each place
export const PAL = [
  ['#e8443c', '#ffc21c', '#3a9a5a', '#2a8ac8', '#ff8a3a', '#a85ac8'],
  ['#c83a4a', '#f0ece0', '#1f6a5a', '#e8a83a', '#2a5a9a', '#e88aa0'],
  ['#d8242c', '#f4f6f4', '#1f6ac8', '#ffc21c', '#2f9a6a', '#ff7a2c'],
  ['#ffc21c', '#1c1e26', '#e8342c', '#ffffff', '#2a6ad0', '#2fa85a'],
  ['#1f6ad0', '#ffd23a', '#ff7a2c', '#f0f2f4', '#2f9a6a', '#d8302c'],
  ['#ff8a1c', '#ffd23a', '#3a6a9a', '#d8482c', '#c8ccd2', '#4a9a5a'],
  ['#1f7a9a', '#ff6a3a', '#ffffff', '#e8b03a', '#c83a3a', '#2f8a6a'],
  ['#e8342c', '#ffffff', '#1f6ad0', '#ffc21c', '#2f9a4a', '#ff8a2c'],
  ['#8a2f2a', '#d8b05a', '#1f5a6a', '#f0e8d8', '#5a3a6a', '#3a6a4a'],
  ['#ffc21c', '#1f5ac8', '#ffffff', '#e8482c', '#5ab0d8', '#2f9a6a'],
  ['#e8683a', '#2aa0a8', '#ffd25a', '#f4efe4', '#7a5ac8', '#d83a5a'],
  ['#d8a83a', '#1f7a8a', '#ffffff', '#c83a5a', '#3a4a9a', '#2fa88a'],
];
export const RIMC = ['#ffffff', '#fff8ec', '#ffffff', '#ffffff', '#ffffff', '#ffe8c8', '#ffffff', '#ffffff', '#fff0d8', '#ffffff', '#ffffff', '#fff4d8'];
/** what the lamps of a place shine like by day, and the lines of light by night */
const DAY = ['#ffd890', '#ffe0a8', '#fff2d8', '#ffd84a', '#fff0c8', '#ffb84a', '#ffe0a0', '#ffffff', '#ffe4b0', '#ffd84a', '#ffd8a0', '#ffe6a8'];
const NIGHT = ['#5affa0', '#ff5aa8', '#3ad8ff', '#ff4a5a', '#ffd83a', '#ff9a2a', '#2ae0d8', '#a8ff4a', '#ffc060', '#5a9aff', '#ff6ae0', '#ffe07a'];
const NIGHT2 = ['#ff7ad0', '#5ae0ff', '#ff4a9a', '#3ae0ff', '#ff5ac8', '#5ad0ff', '#ff8a5a', '#ff4ad0', '#c87aff', '#ffb83a', '#5affe0', '#8a8aff'];
export const lightOf = (z, k = 0) => (LOOKS.night ? (k % 2 ? NIGHT2 : NIGHT)[z] : DAY[z]);
export const CHROME = [0, '#dfe4ea', 0.16, 0.9], STEEL = [L.steel, '#dfe4ec', 0.4, 0.6], DARK = [0, '#2a2e36', 0.55, 0.3], IRON = [0, '#5a606c', 0.45, 0.6], GOLD = [0, '#e8b03a', 0.28, 0.8], WOOD = [L.planks, '#ffffff', 0.75], RUBB = [L.rubber, '#ffffff', 0.88];

/** a picture w × h standing in the plane one looks at from +z */
export const pic = (B, w, h, f = [0, 0, 1, 1], z = 0) => B.quad([-w / 2, -h / 2, z], [w / 2, -h / 2, z], [w / 2, h / 2, z], [-w / 2, h / 2, z], f);
/** a picture lying at the height y, the right way round for who comes along +z */
export const topPic = (B, hx, hz, y, f = [0, 0, 1, 1]) => B.quad([hx, y, -hz], [-hx, y, -hz], [-hx, y, hz], [hx, y, hz], f);
/** lying on its back at the height y (top): a cut outline, th thick */
export const lay = (B, pts, sx, sz, y, th, yw = 0, o = {}) => { B.at(0, y - th / 2, 0, yw, -U).cut(pts, sx, sz, th, o); B.at(); };
/** the spot on the side of a round thing that who comes sees first; one works there in the plane facing them */
export const front = (B, q, r, y, turn = 0) => B.at(-Math.sin(q.yw + turn) * r, y, -Math.cos(q.yw + turn) * r, q.yw + turn + Math.PI);
export const TOP = (l, c = '#ffffff', r = 0.7, m = 0, g = 0) => [l, c, r, m, g];
/** the four sides of a box, one after the other: fn(half its width, turn) with the frame on that side */
export const sides = (B, hx, hz, y, fn, o = 0.006) => { for (const [w, zz, a] of [[hx, hz, 0], [hz, hx, U], [hx, hz, Math.PI], [hz, hx, -U]]) { B.at(Math.sin(a) * (zz + o), y, Math.cos(a) * (zz + o), a); fn(w, a); } B.at(); };

// ---------------------------------------------------------------- what shines
export const neonRing = (B, D, r, y, col, h = 0.08, S = 0, g = 2.8) => { B.p(0, col, 0.4, 0, g).rings([[r, y - h / 2, 1, 0], [r, y + h / 2, 1, 0]], S || seg(D, r)); return B; };
export const neonBox = (B, hx, hz, y, col, h = 0.07, g = 2.8) => { B.p(0, col, 0.4, 0, g); sides(B, hx, hz, y, (w) => pic(B, w * 2, h)); return B; };
/** bulbs that run round a thing, painted on a band */
export const bulbRing = (B, D, r, y, o = {}) => { const h = o.h || 0.2; B.p(L.bulbs, '#ffffff', 0.5, 0, 2.2).rings([[r, y - h / 2, 1, 0], [r, y + h / 2, 1, 0]], o.S || seg(D, r), { nu: Math.max(1, Math.round((r * TAU) / (h * 8))), v0: 0.1, v1: 0.9 }); return B; };
export const bulbBox = (B, D, hx, hz, y, o = {}) => { const h = o.h || 0.2; B.p(L.bulbs, '#ffffff', 0.5, 0, 2.2); sides(B, hx, hz, y, (w) => pic(B, w * 2, h, [0, 0.1, Math.max(0.5, Math.round((w * 2) / (h * 8) * 2) / 2), 0.9])); return B; };
export const lamp = (B, x, y, z, col = '#fff2c0', r = 0.1, s = 1.1, ph = 0) => { B.at(x, y, z).p(0, col, 0.4, 0, 3).ball(r, r, r, 8, 6).lamp(0, 0, 0, col, s, ph); B.at(); };
/** a chain of lights that hangs through from a to b */
export function festoon(B, D, a, b, sag, cols, o = {}) {
  const L1 = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(L1 / (o.e || 0.8))), at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  B.p(0, o.rope || '#3a3e48', 0.7).at().tube(Array.from({ length: (D ? 11 : 7) }, (_, k) => at(k / (D ? 10 : 6))), o.r || 0.02, 4, { open: true });
  for (let k = 1; k < n; k++) { const [x, y, z] = at(k / n), c = pick(cols, k), s = o.s || 0.08; B.p(0, c, 0.4, 0, 2.6).at(x, y - s, z).ball(s, s * 1.2, s, 6, 4); if (D || k % 2) B.lamp(0, 0, 0, c, o.halo || 0.8, o.run ? 0.05 + (k % 3) * 0.3 : 0); }
  B.at();
}

// ---------------------------------------------------------------- what holds things up
/** a flying lifter under what no post can reach: a dark body with two fans */
export function flyer(B, D, y, x = 0, zz = 0, col = '#ffc21c') {
  const S = D ? 14 : 8; B.p(...DARK).at(x, y - 0.16, zz).cyl(0.42, 0.56, 0.34, 0.05, S); B.p(0, col, 0.4).at(x, y - 0.4, zz).cyl(0.3, 0.42, 0.16, 0.03, S);
  for (const s of [-1, 1]) { B.p(...IRON).at(x + s * 0.62, y - 0.24, zz).slab(0.7, 0.09, 0.16, 0.02); B.p(...DARK).at(x + s * 1.02, y - 0.24, zz).ring(0.42, 0.055, D ? 18 : 10, 5); B.p(...IRON).at(x + s * 1.02, y - 0.24, zz).cyl(0.08, 0.08, 0.14, 0.02, 7); B.p(0, '#c8ccd4', 0.4).at(x + s * 1.02, y - 0.2, zz, 0.6).box(0.8, 0.02, 0.08, 0); B.at(x + s * 1.02, y - 0.2, zz, 0.6 + U).box(0.8, 0.02, 0.08, 0); }
  lamp(B, x, y - 0.5, zz, '#ff4a3a', 0.07, 1.2, 0.4); B.at();
}
/** an arm out of the wall of the tower: two beams in, two struts down to it */
export function bracket(B, D, y, w = 0.4) {
  const { wall: H } = HOLD, ax = Math.atan2(H.lx, H.lz), l = Math.hypot(H.lx, H.lz) - H.r + 0.35, dx = Math.sin(ax), dz = Math.cos(ax), e = Math.min(0.5, 0.2 + w * 0.5), nx = dz, nz = -dx; if (l < 0.2) return;
  B.p(0, '#8a6a30', 0.35, 0.65); for (const s of [-1, 1]) { B.at(dx * l / 2 + nx * s * e, y - 0.1, dz * l / 2 + nz * s * e, ax).slab(0.16, 0.2, l, 0.02); B.at().tube([[nx * s * e, y - 0.16, nz * s * e], [dx * l + nx * s * e, y - 0.2 - l * 0.62, dz * l + nz * s * e]], 0.075, D ? 7 : 4); }
  if (D) { B.at(dx * l * 0.5, y - 0.22, dz * l * 0.5, ax).slab(e * 2, 0.08, 0.14, 0.01); } B.at();
}
/** a post of the place, from the floor up to y1 */
export function post(B, z, D, y0, y1, w = 0.34, x = 0, zz = 0) {
  if (HOLD.wall) { bracket(B, D, y1, w); return; }
  const h = y1 - y0; if (h < 0.05) return; if (z === ROOFS && h > 13.6) { flyer(B, D, y1 + 0.02, x, zz); return; }
  const y = (y0 + y1) / 2, r = w * 0.6, S = D ? 12 : 6;
  const foot = (a, k = 1) => { if (D) B.p(...a).at(x, y0 + 0.09 * k, zz).cyl(r * 2.6, r * 2.0, 0.18 * k, 0.03, S); }, cap = (a) => { if (D && h > 0.8) B.p(...a).at(x, y1 - 0.1, zz).cyl(r * 1.05, r * 2.0, 0.2, 0.02, S); };
  const pole = (a, t, nu = 1, k = 1) => B.p(...a).at(x, y, zz).cyl(r * k, r * k, h, 0, S, { nu, v1: h / t, noB: 1 });
  const bands = (a, e, hh = 0.14, k = 1.08) => { const n = Math.min(D ? 7 : 2, Math.floor(h / e)); B.p(...a); for (let j = 1; j <= n; j++) B.at(x, y0 + (j / (n + 1)) * h, zz).cyl(r * k, r * k, hh, 0.02, S); };
  switch (z) {
    case PARK: pole([L.bark, '#ffffff', 0.9], 1.6, 1, 1.05); if (D && h > 1.2) { const n = Math.min(40, Math.max(8, Math.round(h * 4))); B.p(0, '#5a9a3a', 0.85).at(x, y0, zz).tube(Array.from({ length: n + 1 }, (_, k) => [Math.cos(k * 0.8) * r * 1.2, (k / n) * h * 0.9, Math.sin(k * 0.8) * r * 1.2]), 0.035, 4, { open: true }); for (let k = 2; k < n; k += 3) { const a = k * 0.8; B.p(0, k % 2 ? '#7ac04a' : '#4a8a34', 0.85).at(x + Math.cos(a) * r * 1.45, y0 + (k / n) * h * 0.9, zz + Math.sin(a) * r * 1.45, -a, 0, 0.5).ball(0.15, 0.03, 0.1, 6, 4); } } foot([L.grass, '#ffffff', 0.95]); cap([L.planks, '#d8b080', 0.8]); break;
    case STREET: pole([0, '#1f4a40', 0.4, 0.45], 2); bands([0, '#d8a83a', 0.3, 0.7], 2.2, 0.1, 1.25); foot([0, '#1a3e36', 0.45, 0.4], 2.4); cap([0, '#1a3e36', 0.45, 0.4]); break;
    case METRO: pole([L.tilesM, '#ffffff', 0.25], 1.6, 2, 1.1); bands([0, pick(PAL[METRO], Math.round(y1 * 3)), 0.4], 2.4, 0.3, 1.14); foot(CHROME); cap(CHROME); break;
    case CROSS: { pole([0, '#c8ccd4', 0.35, 0.65], 2); const n = Math.min(D ? 6 : 2, Math.floor(h / 0.9)); for (let k = 0; k < n; k++) B.p(0, k % 2 ? '#ffffff' : '#e8302c', 0.45, 0, 0.1).at(x, y1 - 0.5 - k * 0.42, zz).cyl(r * 1.04, r * 1.04, 0.42, 0, S, { noB: 1 }); foot([L.conc, '#d8d8d8', 0.9], 1.4); cap(IRON); break; }
    case GARAGE: B.p(L.conc, '#ffffff', 0.9).at(x, y, zz).box(r * 2.2, h, r * 2.2, 0.03, { t: 3 }); if (h > 0.7) B.p(L.hazard, '#ffffff', 0.55).at(x, y0 + Math.min(0.6, h * 0.4), zz).box(r * 2.2 + 0.03, Math.min(1.1, h * 0.7), r * 2.2 + 0.03, 0.02, { t: 1.6 }); break;
    case BUILD: pole([0, '#d8642c', 0.5, 0.3], 2, 1, 0.8); B.p(0, '#8a929c', 0.4, 0.6).at(x, y1 - h * 0.2, zz).cyl(r * 0.62, r * 0.62, h * 0.4, 0, S, { noB: 1 }); B.p(...IRON).at(x, y1 - h * 0.4, zz).cyl(r * 1.3, r * 1.3, 0.2, 0.03, S); if (D) B.at(x, y1 - h * 0.4, zz, 0.7, 0, U).cyl(0.04, 0.04, r * 4.6, 0.01, 6); foot([0, '#8a929c', 0.5, 0.5], 0.6); cap([0, '#8a929c', 0.5, 0.5]); break;
    case HARBOR: pole([L.bark, '#c8b8a0', 0.92], 2, 1, 1.15); if (h > 1.4) { B.p(0, '#3a6a4a', 0.95).at(x, y0 + 0.4, zz).cyl(r * 1.24, r * 1.18, 0.8, 0.05, S); B.p(L.rope, '#ffffff', 0.9); for (let k = 0; k < (D ? 4 : 1); k++) B.at(x, y1 - 0.5 - k * 0.13, zz).ring(r * 1.16, 0.07, S, D ? 5 : 3, { nu: 5 }); } cap([L.planks, '#c8b090', 0.85]); break;
    case STADIUM: pole([0, '#f4f6f8', 0.35, 0.1], 2, 1, 0.9); if (h > 0.9) B.p(0, pick(['#1f6ad0', '#e8342c', '#ffc21c'], Math.round(y1 * 2)), 0.7).at(x, y0 + Math.min(0.9, h * 0.45), zz).cyl(r * 1.7, r * 1.7, Math.min(1.8, h * 0.8), 0.06, S); foot([0, '#dfe3e8', 0.5]); cap([0, '#dfe3e8', 0.4, 0.2]); break;
    case MUSEUM: pole([L.marble, '#ffffff', 0.35], 3, 1, 1.05); bands(GOLD, 2.6, 0.09, 1.2); foot([L.marble, '#e0d8cc', 0.4], 1.6); cap([L.marble, '#f0e8dc', 0.4]); break;
    case AIRPORT: B.p(0, '#ffc21c', 0.4, 0.15).at(x, y0 + h * 0.36, zz).cyl(r * 1.15, r * 1.15, h * 0.72, 0.02, S, { noB: 1 }); B.p(...CHROME).at(x, y1 - h * 0.2, zz).cyl(r * 0.78, r * 0.78, h * 0.4, 0, S); B.p(...DARK).at(x, y0 + h * 0.72, zz).cyl(r * 1.3, r * 1.3, 0.16, 0.03, S); foot([L.hazard, '#ffffff', 0.5], 1.2); cap(IRON); break;
    case ROOFS: { const e = Math.max(0.13, r * 0.9), n = Math.min(D ? 14 : 5, Math.max(1, Math.round(h / 1.1))); B.p(0, '#7a5a4a', 0.5, 0.45); for (const s of [-1, 1]) for (const f of [-1, 1]) B.at(x + s * e, y, zz + f * e).box(0.07, h, 0.07, 0); for (let k = 0; k < n; k++) { const a = y0 + (k / n) * h, b = y0 + ((k + 1) / n) * h, s = k % 2 ? 1 : -1; B.at().tube([[x - s * e, a, zz + e], [x + s * e, b, zz + e]], 0.028, 3, { open: true }); B.tube([[x - s * e, a, zz - e], [x + s * e, b, zz - e]], 0.028, 3, { open: true }); if (D) { B.tube([[x + e, a, zz - s * e], [x + e, b, zz + s * e]], 0.028, 3, { open: true }); B.tube([[x - e, a, zz - s * e], [x - e, b, zz + s * e]], 0.028, 3, { open: true }); } } B.p(...IRON).at(x, y1 - 0.05, zz).box(e * 2.6, 0.1, e * 2.6, 0.01); B.at(x, y0 + 0.05, zz).box(e * 3.2, 0.1, e * 3.2, 0.01); break; }
    default: pole([0, '#8a6a30', 0.35, 0.65], 2); bands([0, '#e8c86a', 0.3, 0.7], 2.4, 0.12, 1.2); foot([L.ledge, '#ffffff', 0.7], 1.6); cap([0, '#e8c86a', 0.3, 0.7]);
  }
  B.at();
}
/** a coil from y0 up to y1 */
export function coil(B, D, y0, y1, r, col = '#c8ccd4', o = {}) {
  const h = y1 - y0; if (h < 0.1) return; const t = Math.max(2, Math.min(9, h / 0.42)), n = Math.round(t * (D ? 11 : 6)), P = Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * t * TAU; return [Math.cos(a) * r, y0 + (k / n) * h, Math.sin(a) * r]; });
  B.p(0, col, 0.3, o.m === undefined ? 0.7 : o.m, o.g || 0).at().tube(P, o.r || 0.1, D ? 6 : 4); B.at();
}
/** what a tall step stands on, as wide as it is, from the floor to y1; o: a box hx, hz or a round one r */
export function ped(B, z, D, o, y0, y1, v = 0, t = 0) {
  if (HOLD.wall) { bracket(B, D, y1, 0.5); return; }
  const h = y1 - y0; if (h < 0.02) return; if (z === ROOFS && h > 13.6) { flyer(B, D, y1 + 0.02); return; }
  const y = (y0 + y1) / 2, V = Math.floor(v * 97) + t, round = o.shape ? o.shape === 'cyl' : !!o.r;
  const put = (a, k) => { if (round) B.p(...a).at(0, y, 0).drum(o.r, o.r, h, 0.05, seg(D, o.r), { nu: Math.max(1, Math.round((o.r * TAU) / k)), v1: h / k, t: k, noB: 1 }); else B.p(...a).at(0, y, 0).slab(o.hx * 2, h, o.hz * 2, 0.05, { t: k, noB: 1 }); B.at(); };
  const band = (a, yy, hh) => { if (h < hh * 2.5) return; if (round) B.p(...a).at(0, yy, 0).cyl(o.r + 0.05, o.r + 0.05, hh, 0.03, seg(D, o.r)); else B.p(...a).at(0, yy, 0).slab(o.hx * 2 + 0.1, hh, o.hz * 2 + 0.1, 0.03); B.at(); };
  switch (z) {
    case PARK: put([pick([L.hedge, L.brick, L.planks], V), pick(['#ffffff', '#e8c8a8', '#ffffff'], V), 0.92], 2.4); break;
    case STREET: put([pick([L.brick, L.planks, L.pave], V), pick(['#ffffff', '#e8d0b0', '#d8d0c8', '#ffd8c0'], V), 0.85], 2.6); band([L.pave, '#ffffff', 0.8], y1 - 0.08, 0.16); break;
    case METRO: put([pick([L.tilesM, L.mosaic, L.tilesM], V), pick(['#ffffff', '#ffffff', '#c8e8e0', '#ffe8c8'], V), 0.3], 2.4); band([0, pick(PAL[METRO], V), 0.4], y1 - 0.3, 0.26); break;
    case CROSS: put([pick([L.conc, L.strR, L.checker, L.hazard], V), '#ffffff', 0.7], 2.6); break;
    case GARAGE: put([L.conc, pick(['#ffffff', '#d8e4f0', '#f4ead0'], V), 0.9], 3); band([L.hazard, '#ffffff', 0.55], y0 + 0.4, 0.5); band([0, pick(PAL[GARAGE], V), 0.5], y1 - 0.4, 0.4); break;
    case BUILD: put([pick([L.brick, L.planks, L.conc, L.corr], V), pick(['#ffffff', '#ffffff', '#e8e0d0', '#ffb070'], V), 0.85], 2.6); break;
    case HARBOR: put([pick([L.planks, L.corr, L.corr, L.planks], V), pick(['#d8c0a0', '#d8583a', '#2a7a9a', '#b8a890', '#e8b03a'], V), 0.75], 2.6); break;
    case STADIUM: put([pick([L.strR, L.strB, L.conc, L.track], V), '#ffffff', 0.7], 2.4); band([0, '#ffffff', 0.5], y1 - 0.1, 0.18); break;
    case MUSEUM: put([L.marble, pick(['#ffffff', '#f0dcc8', '#d8e0e4'], V), 0.35], 3.4); band([0, '#d8b05a', 0.3, 0.7], y1 - 0.2, 0.1); band([L.marble, '#e8dccc', 0.4], y0 + 0.2, 0.4); break;
    case AIRPORT: put([pick([L.case, L.ticks, L.hazard, L.ticks], V), pick(['#c8d8e8', '#ffffff', '#ffffff', '#ffe08a'], V), 0.45, 0.2], 2.6); break;
    case ROOFS: put([pick([L.brick, L.ledge, L.conc], V), pick(['#ffffff', '#ffffff', '#e8dcd0'], V), 0.88], 2.6); band([L.ledge, '#ffffff', 0.8], y1 - 0.1, 0.2); break;
    default: put([L.ledge, pick(['#ffffff', '#f0e0c0'], V), 0.7], 2.6); band([0, '#c8963a', 0.3, 0.7], y1 - 0.24, 0.12);
  }
}

// ---------------------------------------------------------------- what things hang from
export const KNOT = 4.0;
const balloons = (B, D, z, y, V) => { // a bunch of balloons
  const S = D ? 12 : 7, rows = D ? 7 : 5, n = D ? 6 : 4; for (let k = 0; k < n; k++) { const a = k * 2.4 + V, e = k ? 0.62 : 0, x = Math.cos(a) * e, zz = Math.sin(a) * e, r = 0.52 + ((V + k * 5) % 4) * 0.04, Y = y + 1.05 + (k % 3) * 0.32 + (k ? 0 : 0.6); B.p(0, pick(PAL[z], k + V), 0.22, 0.05).at(x, Y, zz).ball(r, r * 1.16, r, S, rows); if (D) { B.at(x, Y - r * 1.2, zz).cyl(0.07, 0.02, 0.1, 0, 5); B.p(0, '#e8dcc0', 0.8).at().tube([[x, Y - r * 1.2, zz], [x * 0.2, y + 0.05, zz * 0.1]], 0.014, 3, { open: true }); } }
};
const blimp = (B, D, z, y, V) => { // a small airship
  const Y = y + 1.25, c = pick(PAL[z], V), S = D ? 16 : 9; B.p(pick([L.strR, L.strB, L.strG], V), '#ffffff', 0.45).at(0, Y, 0, 0, U).ball(0.85, 1.75, 0.8, S, D ? 9 : 6, { nu: 2 }); B.p(0, c, 0.5); for (const a of [0, U, Math.PI, -U]) B.at(Math.cos(a) * 0.62, Y + Math.sin(a) * 0.62, -1.5, 0, 0, a).box(0.7, 0.06, 0.6, 0.02); B.p(...DARK).at(0, Y - 0.86, 0.1).box(0.4, 0.3, 0.8, 0.06); B.p(0, '#fff0b0', 0.4, 0, 2.4).at(0, Y - 0.86, 0.52).box(0.26, 0.14, 0.03, 0.01); B.lamp(0, 0, 0.05, '#ffd890', 0.9);
  B.p(0, '#4a4e58', 0.7).at(); for (const s of [-1, 1]) B.tube([[s * 0.5, y, 0], [s * 0.16, Y - 0.92, 0.1]], 0.025, 3, { open: true });
};
const montgol = (B, D, z, y, V) => { // an old balloon with gold on it, its basket on the bar
  const Y = y + 1.75, S = D ? 18 : 10, c = pick(PAL[z], V); B.p(L.fabric, c, 0.6).at(0, Y, 0).lathe([[0.22, -0.95], [0.62, -0.45], [0.95, 0.15], [0.86, 0.62], [0.5, 0.95], [0.02, 1.08]], S, { nu: 4, v1: 2 }); B.p(...GOLD); B.at(0, Y + 0.15, 0).ring(0.95, 0.045, S, 5); B.at(0, Y - 0.45, 0).ring(0.63, 0.04, S, 5); for (let k = 0; k < (D ? 8 : 4); k++) { const a = k * TAU / (D ? 8 : 4); B.at(Math.cos(a) * 0.86, Y - 0.12, Math.sin(a) * 0.86, -a, 0, 0.5).ball(0.05, 0.14, 0.12, 6, 4); } B.p(L.planks, '#d8b080', 0.8).at(0, y + 0.2, 0).cyl(0.26, 0.32, 0.4, 0.03, D ? 10 : 6); B.p(0, '#6a5a40', 0.8).at(); for (let k = 0; k < 4; k++) { const a = k * U + 0.7; B.tube([[Math.cos(a) * 0.3, y + 0.38, Math.sin(a) * 0.3], [Math.cos(a) * 0.24, Y - 0.92, Math.sin(a) * 0.24]], 0.018, 3, { open: true }); }
};
const drone = (B, D, z, y, V) => { // four fans in their rings
  const Y = y + 0.55, C = pick(PAL[z], V), S = D ? 14 : 8, light = lightOf(z); B.rim('#ffffff').p(0, z === BUILD ? '#ffb81c' : '#f0f2f6', 0.35, 0.1).at(0, Y, 0).slab(0.86, 0.34, 1.3, 0.14); B.p(0, C, 0.35, 0.1).at(0, Y + 0.22, 0).slab(0.6, 0.16, 0.9, 0.07); B.p(0, '#101420', 0.15, 0.3).at(0, Y - 0.02, -0.62).ball(0.24, 0.13, 0.12, 9, 5); for (const s of [-1, 1]) lamp(B, s * 0.32, Y - 0.02, -0.66, light, 0.06, 0.9);
  if (z === BUILD) B.p(L.hazard, '#ffffff', 0.5).at(0, Y - 0.04, 0.66).slab(0.7, 0.2, 0.04, 0); B.p(...IRON).at(0, y + 0.2, 0).cyl(0.12, 0.16, 0.4, 0.02, 8);
  for (const s of [-1, 1]) for (const e of [-1, 1]) { const x = s * 1.0, zz = e * 0.92; B.p(...IRON).at().tube([[s * 0.36, Y, e * 0.5], [x, Y + 0.12, zz]], 0.05, D ? 6 : 4); B.p(0, C, 0.4, 0.1).at(x, Y + 0.14, zz).ring(0.44, 0.055, D ? 18 : 10, D ? 6 : 4); B.p(...DARK).at(x, Y + 0.12, zz).cyl(0.09, 0.09, 0.16, 0.02, 7); B.p(0, '#e8f0ff', 0.4).at(x, Y + 0.17, zz, s * e * 0.7).box(0.82, 0.02, 0.07, 0); B.at(x, Y + 0.17, zz, s * e * 0.7 + U).box(0.82, 0.02, 0.07, 0); } void S;
};
/** two cables w out to the sides, a bar 4 m up and what carries it all */
export function hang(B, D, z, w, y, v = 0) {
  const V = Math.floor(v * 97);
  B.p(0, z === PARK || z === HARBOR || z === MUSEUM ? '#d8c8a0' : '#aab0ba', 0.6, 0.2); for (const s of [-1, 1]) B.at(s * w, y + KNOT / 2, 0).cyl(0.035, 0.035, KNOT, 0, 4, { noB: 1 });
  // (how it holds the step: the cable goes into a clasp that is bolted round the edge, and a bar runs through under it from one to the other)
  B.p(...(z === MUSEUM || z === ZENITH ? GOLD : IRON)); for (const s of [-1, 1]) { B.at(s * w, 0, 0).slab(0.13, y * 2 + 0.2, 0.42, 0.02); B.at(s * (w - 0.15), y + 0.022, 0).slab(0.34, 0.044, 0.34, 0.01); B.at(s * w, y + 0.2, 0).cyl(0.05, 0.085, 0.24, 0.02, 7); } B.at(0, -y - 0.07, 0).slab(w * 2 + 0.1, 0.09, 0.26, 0.02); B.at();
  B.p(...(z === PARK || z === MUSEUM ? WOOD : IRON)).at(0, y + KNOT, 0, 0, 0, U).cyl(0.08, 0.08, w * 2 + 0.4, 0.02, D ? 8 : 5);
  (z === PARK || z === STADIUM ? balloons : z === STREET || z === CROSS || z === HARBOR ? blimp : z === MUSEUM ? montgol : drone)(B, D, z, y + KNOT, V); B.at();
}

// ---------------------------------------------------------------- outlines (100 is one)
const norm = (p) => { const f = (q) => q.forEach((e) => { e[0] /= 100; e[1] /= 100; }); f(p); (p.holes || []).forEach(f); return p; };
export const LEAF = norm(shape('M0 -100 C70 -70 92 0 62 54 C44 84 16 92 0 100 C-16 92 -44 84 -62 54 C-92 0 -70 -70 0 -100 Z')), GLOVE = norm(shape('M-46 -100 L40 -100 L48 -20 C70 -30 96 -8 88 8 C84 18 66 14 56 30 L54 60 C54 74 38 74 36 60 L34 34 L28 84 C26 98 10 98 8 84 L4 36 L-4 88 C-8 100 -24 98 -24 84 L-22 34 L-34 70 C-40 82 -56 76 -54 62 L-52 -10 Z'));
export const GUITAR = norm(shape('M-34 -100 C-66 -100 -78 -66 -66 -40 C-58 -24 -54 -14 -60 0 C-70 20 -66 52 -30 60 L-12 62 L-10 100 L10 100 L12 62 L30 60 C66 52 70 20 60 0 C54 -14 58 -24 66 -40 C78 -66 66 -100 34 -100 Z', 5));
export const PIGEON = norm(shape('M-100 -10 C-60 -30 -20 -60 30 -52 C60 -46 74 -10 72 20 C80 26 86 36 98 38 C88 48 80 58 62 58 C46 58 40 44 36 30 C10 34 -30 20 -100 -10 Z', 5));
export const HEART = norm(shape('M0 -90 C-30 -60 -100 -20 -100 36 C-100 80 -40 100 0 50 C40 100 100 80 100 36 C100 -20 30 -60 0 -90 Z'));
export const HEX6 = roundShape('hex', 6, () => 1), OCT8 = Array.from({ length: 8 }, (_, k) => [Math.cos((k + 0.5) * TAU / 8), Math.sin((k + 0.5) * TAU / 8)]);
export const STAR5 = starShape(5, 0.5), STAR4 = starShape(4, 0.34), STAR8 = starShape(8, 0.62), GEAR10 = gearShape(10, 0.18), GEAR14 = gearShape(14, 0.13), FLOWER = flowerShape(8, 0.16);
void [ZENITH, AIRPORT];
