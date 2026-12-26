// THE SPACE STATION: the colours of its places and what every builder uses:
// poles, pedestals, rows of lights, neon, coils, drones to hang things from.
// A thing is built in its own frame: 0 is its middle, its top at hy, +z the way on.
import { L, part } from './stationTex.js';
import { shape, starShape, gearShape, roundShape, flowerShape } from '../trail/trailMesh.js';
import { HANGAR, LIVING, GREEN, LAB, SPACE, ROBOT, RING, REACTOR, CONTROL, MAST, OUT } from './stationConfig.js';

export const TAU = Math.PI * 2, U = Math.PI / 2;
export const pick = (a, k) => a[((k % a.length) + a.length) % a.length];
export const seg = (D, r) => (D ? (r > 1.7 ? 30 : r > 1.1 ? 22 : 16) : 10);
export { L, part };

// the colours of each place
export const PAL = [
  ['#e8702c', '#f0f2f5', '#2a5a8a', '#ffc21c', '#5a6472', '#c83a2c'],
  ['#ff7a5a', '#2aa8a0', '#ffd08a', '#f4ede2', '#6a7ad0', '#e85a8a'],
  ['#5ab84a', '#ffffff', '#ffb02c', '#e8443c', '#9a6ae0', '#2a8a6a'],
  ['#2ab0d8', '#ffffff', '#8a6ae8', '#ff7ab8', '#4ad0a0', '#ffd04a'],
  ['#e8ecf2', '#f0b03a', '#3a6ad0', '#ff7a3a', '#8a94a8', '#5ad0f0'],
  ['#ff9a1c', '#3a424e', '#e8483a', '#dfe4ea', '#2a9ab8', '#ffd23a'],
  ['#e04ad8', '#3a4ae0', '#2ad0f0', '#ffffff', '#8a3af0', '#ff6a9a'],
  ['#ff6a1c', '#4a4e5a', '#ffd23a', '#8ae83a', '#c8ccd4', '#e8302c'],
  ['#3a7af0', '#e8edf5', '#ff8a3a', '#2ad0c8', '#1c2a4a', '#ff4a7a'],
  ['#8a7af0', '#7ae0ff', '#ffffff', '#ffc83a', '#ff8ad0', '#4a5ac8'],
];
export const RIMC = ['#ffffff', '#ffffff', '#f0fff0', '#ffffff', '#ffffff', '#d8dce4', '#ffffff', '#ffd8b0', '#d8e8ff', '#ffffff'];
/** what the lamps of a place shine like */
export const LIGHT = ['#ffc070', '#ffd8a0', '#d88aff', '#7ae8ff', '#a8d8ff', '#ffb03a', '#ff6af0', '#ff8a3a', '#5ab8ff', '#a8a0ff'];
export const WHITEM = [L.panel, '#ffffff', 0.4, 0.15], CHROME = [0, '#dfe4ec', 0.16, 0.9], STEEL = [L.steel, '#dfe4ec', 0.4, 0.6], DARK = [0, '#262a34', 0.55, 0.3], IRON = [0, '#5a606c', 0.45, 0.6], GOLD = [L.foil, '#ffc04a', 0.3, 0.75];

/** a picture w × h standing in the plane one looks at from +z */
export const pic = (B, w, h, f = [0, 0, 1, 1], z = 0) => B.quad([-w / 2, -h / 2, z], [w / 2, -h / 2, z], [w / 2, h / 2, z], [-w / 2, h / 2, z], f);
/** a picture lying at the height y, the right way round for who comes along +z */
export const topPic = (B, hx, hz, y, f = [0, 0, 1, 1]) => B.quad([hx, y, -hz], [-hx, y, -hz], [-hx, y, hz], [hx, y, hz], f);
/** lying on its back at the height y (top): a cut outline, th thick */
export const lay = (B, pts, sx, sz, y, th, yw = 0, o = {}) => { B.at(0, y - th / 2, 0, yw, -U).cut(pts, sx, sz, th, o); B.at(); };
/** the spot on the side of a round thing that who comes sees first; one works there in the plane facing them */
export const front = (B, q, r, y, turn = 0) => B.at(-Math.sin(q.yw + turn) * r, y, -Math.cos(q.yw + turn) * r, q.yw + turn + Math.PI);
export const TOP = (l, c = '#ffffff', r = 0.7, m = 0, g = 0) => [l, c, r, m, g];

// ---------------------------------------------------------------- what shines
/** a glowing band round a thing; o.halo: lamps on it */
export const neonRing = (B, D, r, y, col, h = 0.09, S = 0, halo = 0) => { B.p(0, col, 0.4, 0, 3).rings([[r, y - h / 2, 1, 0], [r, y + h / 2, 1, 0]], S || seg(D, r)); if (halo && D) for (let k = 0; k < 6; k++) { const a = k * TAU / 6; B.lamp(Math.cos(a) * r, y, Math.sin(a) * r, col, halo); } };
export const neonBox = (B, hx, hz, y, col, h = 0.08) => { B.p(0, col, 0.4, 0, 3); for (const [w, zz, a] of [[hx, hz, 0], [hz, hx, U], [hx, hz, Math.PI], [hz, hx, -U]]) { B.at(0, y, 0, a); pic(B, w * 2, h, undefined, zz + 0.006); } B.at(); return B; };
/** lit dashes that run round a thing */
export const dashRing = (B, D, r, y, col, h = 0.12, S = 0) => B.p(L.dash, col, 0.5, 0, 2.6).rings([[r, y - h / 2, 1, 0], [r, y + h / 2, 1, 0]], S || seg(D, r), { nu: Math.max(1, Math.round(r * 3)), v0: 0.4, v1: 0.6 });
export const dashBox = (B, hx, hz, y, col, h = 0.12) => { for (const [w, zz, a] of [[hx, hz, 0], [hz, hx, U], [hx, hz, Math.PI], [hz, hx, -U]]) { B.p(L.dash, col, 0.5, 0, 2.6).at(0, y, 0, a); pic(B, w * 2, h, [0, 0.4, Math.max(1, Math.round(w)), 0.6], zz + 0.006); } B.at(); return B; };
export const lamp = (B, x, y, z, col = '#ffffff', r = 0.1, s = 1.1, ph = 0) => { B.at(x, y, z).p(0, col, 0.4, 0, 3).ball(r, r, r, 8, 6).lamp(0, 0, 0, col, s, ph); B.at(); };

// ---------------------------------------------------------------- what holds things up
/** a small engine under a thing that floats, its flame down */
export function thruster(B, D, y, r = 0.4, col = '#7ae0ff', x = 0, z = 0) {
  const S = D ? 12 : 7; B.p(0, '#c8ced8', 0.3, 0.7).at(x, y, z).lathe([[r * 0.9, -r * 1.1], [r * 0.62, -r * 0.5], [r * 0.7, 0]], S); B.p(0, '#2a2e38', 0.5, 0.4).at(x, y - r * 1.08, z).disc(r * 0.86, 0, S, -1); B.p(0, col, 0.4, 0, 1.5).at(x, y, z).lathe([[0.02, -r * 2.8], [r * 0.34, -r * 1.7], [r * 0.6, -r * 1.12]], D ? 9 : 6); B.lamp(0, -r * 1.6, 0, col, r * 2.8); B.at();
}
/** a pole of the place, from the floor up to y1 (outside there is no floor: a small engine) */
export function post(B, z, D, y0, y1, w = 0.34, x = 0, zz = 0) {
  if (OUT.has(z)) { thruster(B, D, y1 + 0.02, Math.min(0.62, 0.2 + w * 0.7), z === MAST ? '#b8a0ff' : '#7ae0ff', x, zz); return; }
  const h = y1 - y0; if (h < 0.05) return; const y = (y0 + y1) / 2, r = w * 0.62, S = D ? 12 : 6;
  const foot = (a) => { if (D) B.p(...a).at(x, y0 + 0.08, zz).cyl(r * 2.6, r * 2.1, 0.16, 0.03, S); }, cap = (a) => { if (D && h > 0.8) B.p(...a).at(x, y1 - 0.1, zz).cyl(r * 1.05, r * 2.0, 0.2, 0.02, S); };
  const pole = (a, t, nu = 1, k = 1) => B.p(...a).at(x, y, zz).cyl(r * k, r * k, h, 0, S, { nu, v1: h / t, noB: 1 });
  // rings of light up the pole
  const rings = (col, e, hh = 0.1) => { const n = Math.min(D ? 6 : 2, Math.floor(h / e)); B.p(0, col, 0.4, 0, 2.6); for (let k = 1; k <= n; k++) B.at(x, y0 + (k / (n + 1)) * h, zz).rings([[r * 1.06, -hh / 2, 1, 0], [r * 1.06, hh / 2, 1, 0]], S); };
  switch (z) {
    case HANGAR: B.p(L.hazard, '#ffffff', 0.55, 0.1).at(x, y, zz).box(r * 2, h, r * 2, 0.02, { t: 1.4 }); foot(DARK); cap(CHROME); break;
    case LIVING: pole([L.panelW, '#ffffff', 0.5], 3); rings('#ffd8a0', 1.7); foot([0, '#2aa8a0', 0.5]); cap([0, '#ffffff', 0.4]); break;
    case GREEN: { pole([0, '#f0f4f0', 0.4, 0.1], 2); if (D && h > 1.2) { const n = Math.min(44, Math.max(8, Math.round(h * 5))); B.p(0, '#4aa844', 0.8).at(x, y0, zz).tube(Array.from({ length: n + 1 }, (_, k) => [Math.cos(k * 0.8) * r * 1.2, (k / n) * h * 0.92, Math.sin(k * 0.8) * r * 1.2]), 0.035, 4, { open: true }); for (let k = 2; k < n; k += 3) { const a = k * 0.8; B.p(0, k % 2 ? '#6ac858' : '#3a9a40', 0.8).at(x + Math.cos(a) * r * 1.5, y0 + (k / n) * h * 0.92, zz + Math.sin(a) * r * 1.5, -a, 0, 0.5).ball(0.16, 0.03, 0.1, 6, 4); } } foot([L.soil, '#ffffff', 0.95]); cap([0, '#ffffff', 0.4]); break; }
    case LAB: pole([0, '#f4f8fc', 0.25, 0.1], 2); rings('#7ae8ff', 1.4); foot(CHROME); cap(CHROME); break;
    case ROBOT: { B.p(...DARK).at(x, y, zz).cyl(r * 1.15, r * 1.15, h, 0, S, { noB: 1 }); B.p(...CHROME).at(x, y1 - Math.min(0.9, h * 0.3), zz).cyl(r * 0.8, r * 0.8, Math.min(1.8, h * 0.6), 0, S); if (D) { B.p(0, '#ff9a1c', 0.4, 0.2); const n = Math.min(6, Math.floor(h / 1.5)); for (let k = 1; k <= n; k++) B.at(x, y0 + (k / (n + 1)) * h, zz).cyl(r * 1.4, r * 1.4, 0.2, 0.04, S); } foot([L.hazard, '#ffffff', 0.5]); cap([0, '#ff9a1c', 0.4, 0.2]); break; }
    case RING: pole([0, '#22264a', 0.25, 0.5], 2); rings('#ff6af0', 1.1, 0.14); foot([0, '#3a4ae0', 0.4, 0.3]); cap([0, '#3a4ae0', 0.4, 0.3]); break;
    case REACTOR: pole([L.pipe, '#a8acb8', 0.45, 0.4], 3.4, 1, 1.15); if (D && h > 1.4) B.p(0, '#ff8a3a', 0.4, 0, 2.2).at(x + r * 1.2, y, zz).box(0.05, h * 0.7, 0.05, 0); foot([L.hazard, '#ffffff', 0.5]); cap(IRON); break;
    default: pole([0, '#1c2a4a', 0.35, 0.4], 2); rings('#5ab8ff', 1.3); foot([0, '#3a7af0', 0.4, 0.3]); cap(CHROME);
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
  if (OUT.has(z)) { post(B, z, D, y0, y1, 0.6); return; }
  const h = y1 - y0; if (h < 0.02) return; const y = (y0 + y1) / 2, V = Math.floor(v * 97) + t, P = PAL[z], round = o.shape ? o.shape === 'cyl' : !!o.r;
  const put = (a, k) => { if (round) B.p(...a).at(0, y, 0).drum(o.r, o.r, h, 0.05, seg(D, o.r), { nu: Math.max(1, Math.round((o.r * TAU) / k)), v1: h / k, t: k, noB: 1 }); else B.p(...a).at(0, y, 0).slab(o.hx * 2, h, o.hz * 2, 0.05, { t: k, noB: 1 }); B.at(); };
  switch (z) {
    case HANGAR: put([pick([L.cargo, L.panel, L.greeb], V), pick(['#ffffff', '#f0a070', '#9ab4d0', '#d8dce4'], V), 0.55, 0.2], 3); break;
    case LIVING: put([pick([L.panelW, L.tiles, L.quilt], V), pick(['#ffffff', '#ffe8d8', '#d8f0ec'], V), 0.6], 2.6); break;
    case GREEN: put([pick([L.panelW, L.ferns, L.soil], V), '#ffffff', 0.75], 2.6); break;
    case LAB: put([pick([L.panelW, L.tiles, L.panel], V), pick(['#ffffff', '#e0f4ff', '#ece4ff'], V), 0.4], 2.6); break;
    case ROBOT: put([pick([L.greeb, L.panel, L.vent], V), pick(['#ffffff', '#ffc070', '#a8b0bc'], V), 0.55, 0.3], 2.8); break;
    case RING: put([pick([L.panel, L.greeb], V), pick(['#6a6ad0', '#8a5ad0', '#4a7ad8'], V), 0.4, 0.4], 3); break;
    case REACTOR: put([pick([L.panel, L.greeb, L.vent], V), pick(['#8a8e9a', '#a87a5a', '#c8ccd4'], V), 0.6, 0.35], 2.8); break;
    default: put([pick([L.greeb, L.panel, L.vent], V), pick(['#6a86b8', '#8ab0e8', '#5a6a98'], V), 0.5, 0.3], 2.8);
  }
  // (a tall one has a lit band round it)
  if (h > 2.4) { if (round) neonRing(B, D, o.r + 0.012, y1 - 0.36, LIGHT[z], 0.12); else neonBox(B, o.hx, o.hz, y1 - 0.36, LIGHT[z], 0.12); B.at(); }
}

// ---------------------------------------------------------------- what things hang from: a drone with four fans
export const KNOT = 4.0;
/** two cables w out to the sides, a bar 4 m up and the drone that carries it all */
export function hang(B, D, z, w, y, v = 0) {
  const P = PAL[z], C = pick(P, Math.floor(v * 97)), S = D ? 14 : 8, Y = y + KNOT + 0.55;
  B.p(0, '#c8ced8', 0.4, 0.5); for (const s of [-1, 1]) B.at(s * w, y + KNOT / 2, 0).cyl(0.035, 0.035, KNOT, 0, 4, { noB: 1 });
  // (how it holds the step: the cable goes into a clasp that is bolted round the edge, and a bar runs through under it from one to the other)
  B.p(...IRON); for (const s of [-1, 1]) { B.at(s * w, 0, 0).slab(0.13, y * 2 + 0.2, 0.42, 0.02); B.at(s * (w - 0.15), y + 0.022, 0).slab(0.34, 0.044, 0.34, 0.01); B.at(s * w, y + 0.2, 0).cyl(0.05, 0.085, 0.24, 0.02, 7); } B.at(0, -y - 0.07, 0).slab(w * 2 + 0.1, 0.09, 0.26, 0.02); B.at();
  B.p(...IRON).at(0, y + KNOT, 0, 0, 0, U).cyl(0.08, 0.08, w * 2 + 0.4, 0.02, D ? 8 : 5);
  B.rim('#ffffff').p(0, '#f4f6fa', 0.3, 0.1).at(0, Y, 0).ball(0.62, 0.42, 0.9, S, D ? 8 : 5); B.p(0, C, 0.35, 0.1).at(0, Y + 0.16, 0).ball(0.46, 0.36, 0.7, S, D ? 7 : 4); B.p(0, '#101420', 0.15, 0.3).at(0, Y - 0.02, -0.74).ball(0.34, 0.22, 0.2, 10, 6); for (const s of [-1, 1]) lamp(B, s * 0.13, Y, -0.94, LIGHT[z], 0.06, 0.9);
  B.p(...IRON).at(0, y + KNOT + 0.2, 0).cyl(0.12, 0.16, 0.34, 0.02, 8);
  for (const s of [-1, 1]) for (const e of [-1, 1]) { const x = s * 1.02, zz = e * 0.92; B.p(...IRON).at().tube([[s * 0.4, Y, e * 0.5], [x, Y + 0.12, zz]], 0.05, D ? 6 : 4); B.p(0, C, 0.35, 0.15).at(x, Y + 0.14, zz).ring(0.46, 0.06, D ? 18 : 10, D ? 6 : 4); B.p(0, '#2a2e38', 0.4, 0.4).at(x, Y + 0.12, zz).cyl(0.09, 0.09, 0.16, 0.02, 7); B.p(0, '#e8f0ff', 0.4).at(x, Y + 0.17, zz, s * e * 0.7).box(0.86, 0.02, 0.07, 0); B.at(x, Y + 0.17, zz, s * e * 0.7 + U).box(0.86, 0.02, 0.07, 0); }
  B.lamp(0, -0.3, 0, LIGHT[z], 1.4); B.at();
}

// ---------------------------------------------------------------- outlines (100 is one)
const norm = (p) => { const f = (q) => q.forEach((e) => { e[0] /= 100; e[1] /= 100; }); f(p); (p.holes || []).forEach(f); return p; };
export const GLOVE = norm(shape('M-46 -100 L40 -100 L48 -20 C70 -30 96 -8 88 8 C84 18 66 14 56 30 L54 60 C54 74 38 74 36 60 L34 34 L28 84 C26 98 10 98 8 84 L4 36 L-4 88 C-8 100 -24 98 -24 84 L-22 34 L-34 70 C-40 82 -56 76 -54 62 L-52 -10 Z'));
export const LEAF = norm(shape('M0 -100 C70 -70 92 0 62 54 C44 84 16 92 0 100 C-16 92 -44 84 -62 54 C-92 0 -70 -70 0 -100 Z')), BOLT = norm(shape('M24 -100 L-52 14 L-6 14 L-26 100 L56 -26 L8 -26 Z'));
export const HEX6 = roundShape('hex', 6, () => 1), OCT8 = Array.from({ length: 8 }, (_, k) => [Math.cos((k + 0.5) * TAU / 8), Math.sin((k + 0.5) * TAU / 8)]);
export const STAR5 = starShape(5, 0.5), STAR4 = starShape(4, 0.34), STAR8 = starShape(8, 0.62), STARW = starShape(8, 0.82), GEAR10 = gearShape(10, 0.18), GEAR14 = gearShape(14, 0.13), FLOWER = flowerShape(8, 0.16);
void [SPACE, CONTROL];
