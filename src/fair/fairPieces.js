// THE NIGHT FAIR: the decks, the rides that carry one, and what holds them up.
// The same frame as fairParts.js: the middle of the collider at 0, its top at
// hy, the ground at F, +z the way on.
import { shape } from '../trail/trailMesh.js';
import { GATE, SWEET, CAROUSEL, GAMES, BUMPER, GHOST, FUN, SPLASH, COASTER, WHEEL } from './fairConfig.js';
import { L, part, TAU, U, PAL, RIMC, LIGHT, GOLD, CHROME, STEEL, DARK, IRON, pick, seg, pic, topPic, lay, bulbRing, bulbBox, neonRing, neonBox, festoon, post, coil, ped, HEART, STAR5, STAR8 } from './fairKit.js';

// what the long decks of a place are made of: [picture, colour, rough, metal, metres of it]
export const DECK = [[L.planks, '#ffffff', 0.75, 0, 2.6], [L.swtile, '#ffffff', 0.4, 0, 2.4], [L.starT, '#ffffff', 0.45, 0, 2.6], [L.planks, '#9ae8d8', 0.7, 0, 2.6], [L.steel, '#dfe4ec', 0.35, 0.6, 2.0], [L.oldw, '#ffffff', 0.9, 0, 2.6], [L.checker, '#ffffff', 0.35, 0, 2.6], [L.tilesB, '#ffffff', 0.3, 0, 2.2], [L.grid, '#ffffff', 0.45, 0.5, 1.8], [L.stars, '#c8d0ff', 0.45, 0, 3.4]];
export const EDGE = [[L.strR, '#ffffff'], [L.candy, '#ffffff'], [L.velvet, '#c81e3c'], [L.strY, '#ffffff'], [L.hazard, '#ffffff'], [L.oldw, '#b0a0a0'], [L.stripC, '#ffffff'], [L.strB, '#ffffff'], [L.hazard, '#ffb0a0'], [L.velvet, '#3a4ab8']];
const deck = (z) => DECK[z].slice(0, 4), low = (c) => (c.foot === undefined ? c.y - c.hy : c.foot) - c.y;
export const GLOW = '#8dffc6';
export const LANG = { bg: true };
/** a long deck: its boards, the lit edge all round, the poles under it */
function longDeck(B, c, D, F, o = {}) {
  const { hx, hz, hy } = c, z = c.zone; B.p(...deck(z)).slab(hx * 2, hy * 2, hz * 2, 0.04, { t: DECK[z][4], u: c.v || 0 }); B.p(EDGE[z][0], EDGE[z][1], 0.6); for (const s of [-1, 1]) B.at(s * (hx + 0.02), -0.02, 0).slab(0.06, hy * 2 + 0.04, hz * 2 * 0.995, 0.01, { t: 1.6 }); B.at();
  if (!o.dim) for (const s of [-1, 1]) for (let k = 0, n = Math.round(hz * 1.4); k < n; k++) { const zz = -hz + ((k + 0.5) / n) * hz * 2; B.p(0, LIGHT[z], 0.4, 0, 2.6).at(s * (hx + 0.06), 0, zz).box(0.04, 0.09, 0.22, 0); if (D && k % 2 === 0) B.lamp(0, 0, 0, LIGHT[z], 0.8); } B.at();
  if (-hy - F > 0.05) for (const k of hz > 2.4 ? [-0.72, 0.72] : [0]) post(B, z, D, F, -hy, Math.min(0.5, hx * 0.3), 0, k * hz);
}
const compass = (B, r, y, yw, c1, c2) => { // a star that shows the way: its long ray points on
  B.at(0, 0, 0, yw); const P = (a, q) => [Math.sin(a) * q, y, Math.cos(a) * q];
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const a = k * U, q = k ? r * 0.6 : r, b = a + s * (Math.PI / 4), A = P(a, q), M = P(b, r * 0.2); B.p(0, s > 0 ? c1 : c2, 0.4, 0.2, 0.25).face(s > 0 ? [[0, y, 0], A, M] : [[0, y, 0], M, A]); }
  B.at();
};
const arrowHead = (B, r, y, yw, col, g = 1.4) => { B.at(0, 0, 0, yw).p(0, col, 0.4, 0, g); for (const s of [-1, 1]) { const A = [[0, y, r * 0.62], [s * -r * 0.3, y, r * 0.3], [s * -r * 0.3, y, r * 0.12], [0, y, r * 0.44]]; B.face(s > 0 ? A.reverse() : A); } B.at(); };

/** the decks between the steps, the set pieces: true when it knew the thing */
export function pieceFor(B, c, D, yw = 0) {
  const { r = 1, hx = 1, hz = 1, hy } = c, F = low(c), t = c.tint || 0, v = c.v === undefined ? 0.5 : c.v, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2, V = Math.floor(v * 997), S = seg(D, r), P = PAL[z];
  B.at().shade(1).rim(RIMC[z]);
  switch (c.type) {
    case 'start': {
      B.p(L.strR, '#ffffff', 0.6).drum(r, r, H, 0.06, S, { nu: 3, v1: H / 2.2, t: 3, top: [L.planks, '#ffffff', 0.7], noB: 1 }); bulbRing(B, D, r + 0.01, hy - 0.16, { S });
      B.p(...GOLD).disc(r * 0.93, hy + 0.005, S, 1, { ri: r * 0.87 }); compass(B, r * 0.74, hy + 0.012, yw, '#ffc83a', '#d8202c'); return true;
    }
    case 'checkpoint': { // the same bandstand in every place, in its colours
      B.p(EDGE[z][0], EDGE[z][1], 0.5).drum(r, r, H, 0.05, S, { nu: 5, v1: 0.14, t: 3, top: [L.planks, z === GHOST ? '#b8a8b0' : '#ffffff', 0.7] }); B.p(0, P[0], 0.5).disc(r * 0.95, hy + 0.005, S, 1, { ri: r * 0.8 }); B.p(...GOLD).disc(r * 0.8, hy + 0.006, S, 1, { ri: r * 0.765 });
      compass(B, r * 0.66, hy + 0.01, yw, '#ffc83a', '#c8841c'); neonRing(B, D, r + 0.012, 0, GLOW, 0.1, S); for (let k = 0; k < (D ? 8 : 4); k++) { const a = (k / (D ? 8 : 4)) * TAU; B.lamp(Math.cos(a) * r, 0, Math.sin(a) * r, GLOW, 1.1); }
      post(B, z, D, F, -hy, 0.5); return true;
    }
    case 'launch': launch(B, c, D, F, yw); return true;
    case 'goal': {
      ped(B, WHEEL, D, { r: r * 0.95 }, F, hy - 0.6, v, t); B.rim('#fff0b0').p(...GOLD).drum(r, r, 0.6, 0.1, S, { y: hy - 0.3, nu: 10, v1: 0.2, t: 3, top: [L.starT, '#ffffff', 0.4] }); bulbRing(B, D, r + 0.012, hy - 0.3, { S, h: 0.24 }); B.p(L.stars, '#ffffff', 0.4, 0, 0.8).disc(r * 0.94, hy + 0.006, S, 1, { ri: r * 0.8, t: 3 }); compass(B, r * 0.72, hy + 0.01, yw, '#ffd45a', '#e8486a'); return true;
    }
    case 'landing': longDeck(B, c, D, F); return true;
    case 'run': longDeck(B, c, D, F); return true;
    case 'hurdle': {
      switch (z) {
        case GATE: case WHEEL: B.p(z === GATE ? L.strR : L.burst, '#ffffff', 0.6, 0, z === GATE ? 0 : 0.7).slab(w, H, d, 0.06, z === GATE ? { t: 1.6 } : { f: part(V % 4, 2, 2), top: [0, P[0], 0.6] }); break;
        case GAMES: B.rim('#ffffff').p(L.toys, '#ffffff', 0.7).slab(w, H, d, 0.06, { t: 1.8, top: [0, P[V % 5], 0.5] }); B.p(...GOLD).slab(0.24, H + 0.02, d + 0.02, 0.01); break;
        case BUMPER: B.p(L.rubber, '#ffffff', 0.8).slab(w, H, d, 0.12, { t: 1.4 }); neonBox(B, hx, hz, 0, V % 2 ? '#ffd23a' : '#3ae0ff', 0.1); break;
        default: B.p(L.harl, '#ffffff', 0.6).slab(w, H, d, 0.06, { t: 1.8 });
      }
      B.at(); return true;
    }
    case 'winder': {
      const k = c.seg || 0; if (z === SWEET) { B.rim('#ffffff').p(k % 2 ? L.choco : L.wafer, '#ffffff', 0.6).slab(w, H, d, 0.04, { t: 2 }); } else if (z === GHOST) B.p(L.oldw, '#ffffff', 0.9).slab(w, H, d, 0.03, { t: 2, u: k * 0.3 }); else B.p(L.steel, k % 2 ? '#ffffff' : '#ffb0a0', 0.35, 0.6).slab(w, H, d, 0.03, { t: 1.6 });
      B.p(...(z === SWEET ? [0, '#ffffff', 0.5] : IRON)).at(-0.3, -hy - 0.12, 0).slab(1.3, 0.22, 0.2, 0.02); B.p(0, LIGHT[z], 0.4, 0, 2.4).at(hx + 0.01, 0, 0).box(0.03, 0.07, d * 0.6, 0); B.lamp(0, 0, 0, LIGHT[z], 0.8); B.at(); return true;
    }
    case 'gallery': gallery(B, c, D); return true;
    case 'throw': throwBase(B, c, D, F); return true;
    case 'lift': { // a great fan under a grid
      B.p(...STEEL).drum(r, r, H, 0.05, S, { nu: 4, v1: 0.2, t: 2, top: [L.grid, '#ffffff', 0.4, 0.6] }); neonRing(B, D, r + 0.012, 0, LIGHT[z], 0.14, S); B.p(0, LIGHT[z], 0.4, 0, 2).disc(r * 0.97, hy + 0.006, S, 1, { ri: r * 0.86 }); B.p(0, LIGHT[z], 0.5, 0, 1.4).disc(r * 0.3, hy + 0.006, 14, 1); B.lamp(0, 0.3, 0, LIGHT[z], 4.4);
      if (-hy - F > 0.1) { B.p(L.bolts, P[0], 0.4, 0.3).at().lathe([[r * 0.5, F], [r * 0.5, Math.max(F, -hy - 1.2)], [r * 0.96, -hy]], S, { nu: 3, v1: 1.4 }); } return true;
    }
    default: return false;
  }
}

function launch(B, c, D, F, yw) {
  const { r, hy } = c, z = c.zone, t = c.tint || 0, S = seg(D, r), H = hy * 2, C = pick(PAL[z], t), o = (a, b = {}) => B.drum(r, r, H, 0.06, S, { nu: 4, v1: 0.14, t: 2.6, top: a, ...b }); let g = 1;
  switch (z) {
    case GATE: B.p([L.strR, L.strB, L.strY][t % 3], '#ffffff', 0.6); o([L.planks, '#ffffff', 0.7]); bulbRing(B, D, r + 0.01, 0, { h: 0.16, e: 0.3 }); break;
    case SWEET: if (t % 3 === 0) { B.p(L.wafer, '#ffffff', 0.7); o([L.sprink, ['#ffb8d8', '#ffffff', '#c8f0ff'][t % 9 % 3], 0.5], { t: 1.8 }); } else if (t % 3 === 1) { B.p(L.choco, '#ffffff', 0.4); o([L.swirl, '#ffffff', 0.4], { t: 0 }); } else { B.rim(C).p(0, C, 0.4); o([L.swtile, '#ffffff', 0.35]); } neonRing(B, D, r + 0.012, 0, '#ff9ad0', 0.06, S); break;
    case CAROUSEL: B.p(...GOLD); o([L.starT, ['#ffffff', '#ffd8d8', '#d8e8ff'][t % 3], 0.4], { t: 2.4 }); bulbRing(B, D, r + 0.01, 0, { h: 0.15, e: 0.3 }); break;
    case GAMES: B.p(L.strY, '#ffffff', 0.6); o(t % 2 ? [L.felt, '#2f9a5a', 0.95] : [L.planks, '#9ae8d8', 0.7]); if (t % 2) { B.p(0, '#ffffff', 0.6).disc(r * 0.9, hy + 0.005, S, 1, { ri: r * 0.84 }); } neonRing(B, D, r + 0.012, 0, ['#ff5a4a', '#5affc8', '#ffd23a'][t % 3], 0.06, S); break;
    case BUMPER: B.p(L.hazard, '#ffffff', 0.5); o([L.arrow, '#ffffff', 0.5], { t: 3.4, nu: 6 }); B.p(L.asph, '#ffffff', 0.8).disc(r * 0.95, hy + 0.003, S, 1, { t: 2.6 }); g = 1.8; break;
    case GHOST: B.p(L.oldw, '#ffffff', 0.9); o([t % 2 ? L.cobble : L.oldw, '#d8d8e0', 0.9]); if (D) for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.3; B.p(L.oldw, '#a89890', 0.9).at(Math.cos(a) * r, -0.12, Math.sin(a) * r).box(0.16, 0.5, 0.16, 0.03); } B.at(); neonRing(B, D, r + 0.012, -hy * 0.4, '#7aff4a', 0.05, S); break;
    case FUN: B.p(L.stripC, '#ffffff', 0.4); o([[L.checker, L.harl, L.optic, L.spiral][t % 4], '#ffffff', 0.35], { nu: 2, ...(t % 4 === 3 ? { t: 0 } : {}) }); break;
    case SPLASH: B.p(0, '#ffffff', 0.3); o([L.tilesB, ['#ffffff', '#fff0c8', '#ffd8e8'][t % 3], 0.25], { t: 2.2 }); neonRing(B, D, r + 0.012, 0, '#5ae8ff', 0.08, S); break;
    case COASTER: B.p(L.bolts, '#e8644a', 0.4, 0.3); o([L.steel, '#dfe4ec', 0.35, 0.6], { t: 1.8 }); B.p(L.hazard, '#ffffff', 0.5).disc(r * 0.97, hy + 0.004, S, 1, { ri: r * 0.82, t: 1.4 }); break;
    default: B.p(...GOLD); o([L.stars, ['#ffffff', '#ffc8d8', '#c8e0ff'][t % 3], 0.4, 0, 0.35], { t: 3.4 }); bulbRing(B, D, r + 0.01, 0, { h: 0.15, e: 0.3 });
  }
  arrowHead(B, r, hy + 0.012, yw, z === GHOST ? '#a8ff7a' : z === GATE || z === CAROUSEL ? '#ff4a4a' : z === SPLASH ? '#ff7a4a' : '#ffe08a', g);
  post(B, z, D, F, -hy, 0.5);
}

function gallery(B, c, D) { // the towers one winds up round
  const { r, hy } = c, z = c.zone, H = hy * 2, S = D ? 36 : 18, y0 = -hy, n = Math.max(3, Math.round(H / 2.7)), h = (H - 0.5) / n;
  if (z === SWEET) { // a pile of cakes
    for (let k = 0; k < n; k++) { const C = ['#ffb8d8', '#fff0d0', '#8a5230', '#c8f0d8'][k % 4]; B.p(L.crust, k % 2 ? '#ffe8c0' : '#c88a5a', 0.8).at(0, y0 + (k + 0.4) * h, 0).rings([[r * 0.97, -h * 0.42, 1, 0], [r * 0.97, h * 0.38, 1, 0]], S, { nu: 6, v1: 0.8 }); B.p(L.sprink, C, 0.4).at(0, y0 + (k + 0.88) * h, 0).lathe([[r * 0.97, -h * 0.22], [r * 1.0, -h * 0.12], [r * 1.0, h * 0.08], [r * 0.96, h * 0.13]], S, { nu: 7, v1: 0.3 }); if (D) for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU + k; B.p(L.sprink, C, 0.4).at(Math.cos(a) * r * 0.985, y0 + (k + 0.7) * h, Math.sin(a) * r * 0.985).ball(0.16, h * (0.12 + (j % 3) * 0.05), 0.1, 7, 5); } }
    B.rim('#ffffff').p(L.wafer, '#ffffff', 0.7).at().drum(r, r, 0.5, 0.08, S, { y: hy - 0.25, nu: 10, v1: 0.25, t: 3, top: [L.swirl, '#ffffff', 0.4], f: [0, 0, 1, 1] });
  } else if (z === GHOST) { // a tower of the haunted house: crooked windows with a light in them
    B.p(L.oldw, '#c8b8b8', 0.92).at().lathe([[r * 1.04, y0], [r * 0.98, y0 + 1.6], [r * 0.97, hy - 1.0], [r * 1.0, hy - 0.5]], S, { nu: 6, v1: H / 2.6 }); for (let k = 0; k < (D ? 11 : 6); k++) { const a = k * 2.4, y = y0 + 2 + k * (H - 4) / (D ? 11 : 6), x = Math.cos(a) * r * 0.985, zz = Math.sin(a) * r * 0.985; B.p(L.oldw, '#6a5a5a', 0.9).at(x, y, zz, -a + U, 0, k % 2 ? 0.12 : -0.1).slab(1.0, 1.5, 0.1, 0.03); B.p(0, pick(['#8aff5a', '#ffb03a', '#c88aff'], k), 0.5, 0, 1.6).at(x * 1.012, y, zz * 1.012, -a + U, 0, k % 2 ? 0.12 : -0.1).box(0.72, 1.2, 0.08, 0.02); B.lamp(0, 0, 0.15, pick(['#8aff5a', '#ffb03a', '#c88aff'], k), 1.7); B.p(L.oldw, '#6a5a5a', 0.9).slab(0.08, 1.24, 0.12, 0); B.slab(0.76, 0.08, 0.12, 0); } B.at();
    B.rim('#8a7a9a').p(L.oldw, '#a890a0', 0.9).drum(r, r, 0.5, 0.06, S, { y: hy - 0.25, nu: 8, v1: 0.2, t: 2.6, top: [L.cobble, '#c8c8d0', 0.92] });
  } else { // the tower of the coaster: steel, lit bands
    B.p(L.grid, '#ff9a7a', 0.5, 0.35).at().rings([[r * 0.96, y0, 1, 0], [r * 0.96, hy - 0.5, 1, 0]], S, { nu: 8, v1: H / 2.4 }); for (let k = 0; k <= n; k++) { const y = Math.min(hy - 0.6, y0 + k * h + 0.3); B.p(0, '#e8442c', 0.4, 0.3).at(0, y, 0).drum(r * 0.99, r * 0.99, 0.26, 0.04, S, { noB: 1 }); if (k) { B.at(); bulbRing(B, D, r * 0.995, y - 0.24, { S, h: 0.2, dim: k % 2 }); } }
    B.rim('#ffffff').p(L.hazard, '#ffffff', 0.5).at().drum(r, r, 0.5, 0.06, S, { y: hy - 0.25, nu: 6, v1: 0.3, t: 2, top: [L.steel, '#ffffff', 0.35, 0.6] });
  }
  B.at();
}

// ---------------------------------------------------------------- what throws one on: its base stands still, the pad jumps
function throwBase(B, c, D, F) {
  const z = c.zone, { hx, hz, hy } = c, y = -hy - 0.1, h = y - F, P = PAL[z]; if (h < 0.1) return;
  B.rim(RIMC[z]);
  if (z === SPLASH || z === FUN || z === GATE || z === WHEEL) { // a gun of a circus: the pad is its lid
    const a = Math.min(0.5, 0.16 + h * 0.05), C = pick(P, 0); B.p(z === WHEEL ? L.stars : L.stripC, '#ffffff', 0.35, 0.05).at(0, F + h * 0.55, -0.15, 0, a * 0.5).cyl(0.92, 1.05, h * 0.86, 0.08, D ? 20 : 11, { nu: 1 }); B.p(...GOLD); for (const e of [0.2, 0.86]) B.at(0, F + h * (0.12 + e * 0.8), -0.15 + (e - 0.5) * h * 0.1, 0, a * 0.5).cyl(1.1, 1.1, 0.22, 0.05, D ? 20 : 11); for (const s of [-1, 1]) { B.p(0, C, 0.4).at(s * 1.3, F + Math.min(0.9, h * 0.6), -0.1, 0, 0, U).cyl(Math.min(0.85, h * 0.6), Math.min(0.85, h * 0.6), 0.24, 0.05, D ? 18 : 10); B.p(...GOLD).at(s * 1.34, F + Math.min(0.9, h * 0.6), -0.1, 0, 0, U).cyl(0.26, 0.26, 0.26, 0.04, 9); }
  } else if (z === GAMES) { // the foot of a strength machine
    B.p(L.strR, '#ffffff', 0.6).at(0, F + h * 0.4, 0).slab(hx * 1.8, h * 0.8, hz * 1.8, 0.06, { t: 2 }); bulbBox(B, D, hx * 0.9 + 0.004, hz * 0.9 + 0.004, F + h * 0.7, { h: 0.18 });
  } else post(B, z, D, F, y - 0.7, 0.55);
  B.at(); coil(B, D, Math.max(F, y - 0.8), y, 0.62, pick(P, 0) === '#ffc62c' ? '#e8302c' : pick(P, 0), { m: 0.3 });
}
/** the pad itself (it moves): arrows the way it throws */
export function padFor(B, c, D) {
  const { hx, hz, hy } = c, z = c.zone; B.at().shade(1).rim(RIMC[z]).p(0, pick(PAL[z], 0), 0.35).slab(hx * 2, hy * 2, hz * 2, 0.08, { top: [0, '#1c1a2a', 0.5] }); neonBox(B, hx, hz, 0, LIGHT[z], 0.12);
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) B.p(0, LIGHT[z], 0.4, 0, 1.2 + k * 0.8).at(s * hx * 0.3, hy + 0.01, (k - 1) * hz * 0.55, s * 0.72).slab(hx * 0.78, 0.014, 0.17, 0); void D; B.at().lamp(0, 0.1, 0, LIGHT[z], 2.6);
}

// ---------------------------------------------------------------- what moves: each in its own frame (top at hy)
export function moverFor(B, c, D, yw = 0, e = null) {
  const { hx = 1, hz = 1, hy, r = 1 } = c, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2, t = c.tint || 0, S = seg(D, r), P = PAL[z], C = pick(P, t), y = -hy;
  B.at().shade(1).rim(RIMC[z]);
  switch (c.type) {
    case 'ferry': {
      const F = low(c); if (z === SPLASH) { // a raft on its barrels
        for (let k = 0; k < 6; k++) B.p(L.planks, k % 2 ? '#ffffff' : '#ffe0b0', 0.8).at((k - 2.5) * w / 6, hy - 0.16, 0, U + Math.PI / 2, 0, 0).at((k - 2.5) * w / 6, hy - 0.16, 0, 0, U).cyl(w / 12, w / 12, d * 1.04, 0.04, 9); B.p(...deck(GATE)).at(0, hy - 0.05, 0).slab(w, 0.1, d, 0.03, { t: 2.4 }); B.p(0, '#ff6a4a', 0.4); for (const s of [-1, 1]) for (const k of [-1, 1]) B.at(s * hx * 0.98, y - 0.34, k * hz * 0.66, 0, U).cyl(0.36, 0.36, 0.8, 0.08, D ? 12 : 7);
      } else if (z === GHOST) { // the carriage of a hearse, with a lantern before it
        B.p(L.oldw, '#ffffff', 0.85).slab(w, H, d, 0.05, { t: 2.2 }); B.p(0, '#2a2030', 0.5).at(0, y - 0.32, 0).slab(w * 0.94, 0.62, d * 1.04, 0.1); B.p(...GOLD).at(0, y - 0.06, 0).slab(w + 0.06, 0.1, d + 0.06, 0.03); B.p(L.oldw, '#8a7a7a', 0.9); for (const s of [-1, 1]) for (const k of [-1, 1]) wheel(B, D, s * (hx + 0.1), y - 0.66, k * hz * 0.7, 0.5, '#8a7a7a'); B.p(0, '#8aff5a', 0.4, 0, 3).at(0, y - 0.1, hz + 0.34).ball(0.16, 0.2, 0.16, 8, 6).lamp(0, 0, 0, '#8aff5a', 2.2); B.p(...IRON).at().tube([[0, y - 0.3, hz], [0, y + 0.0, hz + 0.3]], 0.05, 5);
      } else { // a small open car of the fair
        const a = z === SWEET ? '#ff8ac0' : z === BUMPER ? pick(['#e8302c', '#2a8ae0'], t) : C; B.p(...deck(z)).slab(w, H, d, 0.04, { t: DECK[z][4] }); B.rim('#ffffff', 0.3).p(0, a, 0.2, 0.15).at(0, y - 0.36, 0).slab(w * 0.98, 0.7, d * 1.12, 0.2); B.p(...DARK).at(0, y - 0.66, 0).slab(w * 1.1, 0.24, d * 1.2, 0.1); neonBox(B, w * 0.55 + 0.004, d * 0.6 + 0.004, y - 0.66, LIGHT[z], 0.09); for (const s of [-1, 1]) { B.p(0, '#fff4c8', 0.4, 0, 3).at(s * hx * 0.6, y - 0.3, hz * 1.13).ball(0.15, 0.15, 0.07, 9, 6).lamp(0, 0, 0.1, '#fff0c0', 1.8); B.p(L.signs, '#ffffff', 0.4, 0, 1.3).at(s * (w * 0.49 + 0.012), y - 0.34, 0, s * U); pic(B, d * 0.6, 0.4, part([0, 4, 5, 6, 7, 8, 9, 10, 11, 0][z], 2, 6)); }
      }
      if (F < y - 1) B.p(...IRON).at(0, (F + y - 0.7) / 2, 0).cyl(0.2, 0.16, y - 0.7 - F, 0, 9, { noB: 1 }); bulbBox(B, D, hx + 0.004, hz + 0.004, 0, { h: 0.16, e: 0.3 }); B.at(); return true;
    }
    case 'elev': {
      B.p(...deck(z)).slab(w, H, d, 0.05, { t: DECK[z][4] }); B.p(EDGE[z][0], EDGE[z][1], 0.5).at(0, y - 0.14, 0).slab(w * 0.96, 0.28, d * 0.96, 0.04, { t: 1.8 }); B.p(...IRON).at(0, y - 0.36, 0).slab(w * 0.6, 0.18, d * 0.6, 0.04); for (const s of [-1, 1]) B.at(s * (hx + 0.1), 0, 0).slab(0.24, 0.42, 0.46, 0.04); B.at(); bulbBox(B, D, hx + 0.004, hz + 0.004, 0, { h: 0.18 }); return true;
    }
    case 'wheel': { // a cabin: one stands on its roof
      const R = c.wr, K = Math.round((c.phase || 0) * 7) + t, col = pick(R > 12 ? ['#e8304a', '#ffb81c', '#2fa86a', '#2a8ad8', '#8a4ad8', '#ff7a2c', '#f4ead8'] : P, K), h = R > 12 ? 1.9 : R > 4 ? 1.2 : 0.5;
      B.rim('#fff0b0').p(...GOLD).slab(w, H, d, 0.04, { t: 2, top: [z === SWEET ? L.swtile : L.starT, col, 0.4] }); B.p(L.gondw, col, 0.4, 0, 0.9).at(0, y - h / 2, 0).slab(w * 0.88, h, d * 0.86, 0.05, { f: [0, 0, R > 12 ? 0.75 : 0.5, 1], top: [0, col, 0.4] }); B.p(0, col, 0.35).at(0, y - h - 0.1, 0).slab(w * 0.7, 0.22, d * 0.66, 0.08); bulbBox(B, D, hx + 0.004, hz + 0.004, 0, { h: 0.15, e: 0.3, dim: 1 }); B.lamp(0, -h * 0.5, 0, '#ffe0a0', R > 12 ? 4.4 : 2.6);
      B.p(...IRON).at(0, y - 0.08, -hz - 0.12).slab(0.34, 0.3, 0.3, 0.03); B.at(); return true;
    }
    case 'plate': plate(B, c, D, yw); return true;
    case 'bridge': {
      const k = c.seg || 0; B.p(...(z === CAROUSEL ? [k % 2 ? L.velvet : L.planks, k % 2 ? '#c81e3c' : '#ffffff', 0.7] : z === GHOST ? [L.oldw, k % 2 ? '#ffffff' : '#c8b8b8', 0.9] : [L.planks, k % 2 ? '#ffffff' : '#8ad0e8', 0.75])).slab(w, H, d, 0.03, { t: 1.6, v: k * 0.31 }); B.at(); return true;
    }
    case 'page': { // the deck at the end of a long arm
      B.p(...deck(z)).slab(w, H, d, 0.05, { t: DECK[z][4] }); B.rim('#ffffff', 0.3).p(0, C === '#2c2c38' ? '#e8302c' : C, 0.3, 0.1).at(0, y - 0.18, 0).slab(w * 1.02, 0.36, d * 1.02, 0.1); bulbBox(B, D, hx + 0.004, hz + 0.004, 0, { h: 0.18 }); B.p(...IRON).at(0, y - 0.5, 0, 0, 0, U).cyl(0.3, 0.3, 0.8, 0.05, D ? 14 : 8); B.at(); return true;
    }
    case 'ship': ship(B, c, D); return true;
    case 'disc': disc(B, c, D); return true;
    case 'car': { // of the coaster: one stands in it as on a sleigh
      const a = pick(z === GHOST ? ['#5a3a7a', '#3a7a4a', '#8a2a3a'] : z === CAROUSEL ? ['#a81c34', '#1c5a8a', '#2a7a4a'] : ['#e8202c', '#1f6ae0', '#ffb81c'], t);
      B.rim('#ffffff', 0.3).p(...(z === GHOST ? [L.oldw, '#ffffff', 0.9] : [L.velvet, '#4a4a5a', 0.7])).slab(w, H, d, 0.04, { t: 1.8 }); B.p(0, a, 0.14, 0.3).at(0, y - 0.2, 0).slab(w * 1.02, 0.42, d * 0.98, 0.14); B.at(0, y - 0.2, hz * 0.98, 0, U).cyl(hx * 0.8, hx * 0.36, 0.62, 0.1, D ? 14 : 8); B.p(L.neon, '#ffffff', 0.4, 0, 2.2); for (const s of [-1, 1]) { B.at(s * (hx * 1.02 + 0.012), y - 0.2, 0, s * U); pic(B, 1.2, 0.34, part([0, 0, 2, 0, 0, 5, 0, 0, 6, 2][z], 2, 4, 0.08)); } for (const s of [-1, 1]) B.p(0, '#fff4c8', 0.4, 0, 3).at(s * hx * 0.5, y - 0.16, hz * 1.02 + 0.3).ball(0.12, 0.12, 0.1, 8, 5).lamp(0, 0, 0, '#fff0c0', 1.7); B.at(); return true;
    }
    case 'fold': fold(B, c, D); return true;
    default: return false;
  }
}
/** a wheel of a cart, across */
function wheel(B, D, x, y, z, r, col) { B.p(L.planks, col, 0.8).at(x, y, z, 0, 0, U).ring(r, 0.08, D ? 18 : 10, D ? 6 : 4); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; B.at().tube([[x, y + Math.cos(a) * r, z + Math.sin(a) * r], [x, y - Math.cos(a) * r, z - Math.sin(a) * r]], 0.04, 4, { open: true }); } B.at(x, y, z, 0, 0, U).cyl(0.13, 0.13, 0.3, 0.03, 8); B.at(); }

const HULL = shape('M-190 70 C-170 0 -120 -52 -40 -60 L40 -60 C120 -52 170 0 190 70 C170 62 150 40 132 20 L-132 20 C-150 40 -170 62 -190 70 Z', 6);
function ship(B, c, D) { // the great swing: a longship; the deck lies on it
  const { hx, hz, hy } = c, z = c.zone, C = z === SPLASH ? '#1f8ab0' : '#3a2a8a', y = -hy, t = 0.34;
  B.rim('#ffe08a').p(z === WHEEL ? L.stars : L.planks, z === WHEEL ? '#c8d0ff' : '#ffffff', 0.6).slab(hx * 2, hy * 2, hz * 2, 0.05, { t: 2.6 });
  for (const s of [-1, 1]) { B.p(L.planks, C, 0.5).at(s * (hx + 0.1), y - 0.02, 0, U).cut(HULL, 0.0172, 0.013, 0.2, { t: 2.4 }); B.p(...GOLD).at(s * (hx + 0.1), y + 0.1, 0).slab(0.3, 0.14, hz * 2.2, 0.05); }
  B.p(L.planks, C, 0.5).at(0, y - 0.5, 0).slab(hx * 2, 0.7, hz * 1.9, 0.1, { t: 2.4 }); for (const e of [-1, 1]) { B.at(0, y - 0.06, e * (hz + 0.7), 0, -e * 0.62).slab(hx * 1.9, 0.12, 1.7, 0.03, { t: 2 }); }
  for (const e of [-1, 1]) { B.p(...GOLD).at().tube([[0, y + 0.3, e * 3.1], [0, y + 0.95, e * 3.35], [0, y + 1.3, e * 3.1], [0, y + 1.2, e * 2.86]], (q) => 0.24 - 0.14 * q, D ? 8 : 5); }
  for (const s of [-1, 1]) { B.p(...CHROME).at(s * (hx - 0.06), hy + 1.3, 0).cyl(0.07, 0.07, 2.6, 0.02, 8); B.p(0, '#ffe08a', 0.4, 0, 3).at(s * (hx - 0.06), hy + 2.68, 0).ball(0.14, 0.14, 0.14, 8, 6).lamp(0, 0, 0, '#ffd070', 1.8); B.p(...CHROME).at().tube([[s * (hx - 0.06), y - 0.1, 0], [s * (hx + 0.62), y - 0.1, 0]], 0.1, 6); }
  for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const zz = (k - 4) * 0.62; B.p(0, pick(['#ffd23a', '#ff5a6a', '#5ae0ff'], k), 0.4, 0, 2.6).at(s * (hx + 0.22), y - 0.02 + Math.max(0, Math.abs(zz) - 1.7) * 0.42, zz).ball(0.075, 0.075, 0.075, 6, 4); if (D && k % 2 === 0) B.lamp(0, 0, 0, '#ffc860', 0.9, 0.05 + (k % 3) * 0.3); }
  void t; B.at();
}

function disc(B, c, D) { // a turning floor, a column in its middle and figures to go round
  const { r, hy } = c, z = c.zone, S = D ? 44 : 22, A = c.att, col = A[0], fig = A.slice(1), P = PAL[z];
  B.rim('#ffe08a').p(...(z === SWEET ? [L.wafer, '#ffffff', 0.7] : z === FUN ? [L.stripC, '#ffffff', 0.4] : GOLD)).drum(r, r, hy * 2, 0.07, S, { nu: 12, v1: 0.16, t: 3.2, top: z === SWEET ? [L.swirl, '#ffffff', 0.35] : z === FUN ? [L.spiral, '#ffffff', 0.4] : z === WHEEL ? [L.stars, '#ffffff', 0.4, 0, 0.45] : [L.starT, '#ffffff', 0.4], ...(z === SWEET || z === FUN ? { f: [0, 0, 1, 1], t: 0 } : {}) });
  bulbRing(B, D, r + 0.012, 0, { S, h: 0.22 }); const h = col.y1 - hy, y = hy;
  B.p(z === SWEET ? L.candy : z === FUN ? L.harl : z === WHEEL ? L.stars : L.funm, '#ffffff', z === CAROUSEL ? 0.1 : 0.4, z === CAROUSEL ? 0.5 : 0, z === CAROUSEL ? 0.4 : 0).at(0, y + h / 2, 0).cyl(col.r, col.r, h, 0, D ? 18 : 10, { nu: 2, v1: 1, noB: 1 }); B.p(...GOLD); for (const e of [0.12, h - 0.1]) B.at(0, y + e, 0).cyl(col.r * 1.1, col.r * 1.1, 0.24, 0.05, D ? 18 : 10); B.at(); bulbRing(B, D, col.r * 1.12, y + h - 0.1, { h: 0.16, e: 0.26, dim: 1, S: 18 });
  if (z === FUN) { B.p(L.stripC, '#ffffff', 0.4).at(0, y + h + 0.5, 0).ball(0.95, 0.8, 0.95, D ? 16 : 9, 8); B.p(0, '#e8142c', 0.2).at(0, y + h + 1.4, 0).ball(0.26, 0.26, 0.26, 9, 6); } else { B.p([L.strR, L.strR, L.velvet, 0, 0, 0, 0, 0, 0, L.strY][z], z === CAROUSEL ? '#c81e3c' : '#ffffff', 0.6).at(0, y + h, 0).lathe([[1.75, 0], [1.8, 0.12], [0.8, 0.62], [0.08, 1.1]], D ? 20 : 11, { nu: 3 }); B.p(...GOLD).at(0, y + h + 1.2, 0).ball(0.16, 0.22, 0.16, 8, 6); B.lamp(0, 0, 0, '#ffd890', 2); }
  fig.forEach((q, k) => { const H = q.y1 - q.y0, a = Math.atan2(q.x, q.z), C = pick(P, k); B.at(q.x, y, q.z, a + U);
    const put = (dx, dy, dz, ...e) => { const cs = Math.cos(a + U), sn = Math.sin(a + U); return B.at(q.x + cs * dx + sn * dz, y + dy, q.z - sn * dx + cs * dz, a + U, ...e); };
    if (z === SWEET) { B.p(0, '#ffffff', 0.5); put(0, H * 0.3, 0).cyl(0.07, 0.07, H * 0.6, 0, 7); B.rim(C).p(L.swirl, '#ffffff', 0.2, 0, 0.2); put(0, H * 0.74, 0, U).drum(0.38, 0.38, 0.2, 0.05, D ? 18 : 10, { nu: 2, top: [L.swirl, '#ffffff', 0.2, 0, 0.2] }); B.p(0, C, 0.4); put(0, 0.1, 0).cyl(0.3, 0.26, 0.2, 0.04, 12); }
    else if (z === FUN) { B.p(0, C, 0.4); put(0, H * 0.36, 0).lathe([[0.3, -H * 0.36], [0.32, -H * 0.1], [0.16, H * 0.2]], 12); B.p(0, '#fff0e0', 0.6); put(0, H * 0.74, 0).ball(0.26, 0.28, 0.26, 10, 7); B.p(0, '#e8142c', 0.3); put(0, H * 0.74, 0.27).ball(0.08, 0.08, 0.08, 7, 5); B.p(0, pick(P, k + 2), 0.8); for (const s of [-1, 1]) put(s * 0.24, H * 0.82, 0).ball(0.14, 0.15, 0.14, 7, 5); B.p(0, pick(P, k + 3), 0.5); put(0, H * 0.98, 0).lathe([[0.18, 0], [0.02, 0.36]], 9); }
    else if (z === WHEEL) { B.p(...GOLD); put(0, 0.1, 0).cyl(0.3, 0.24, 0.2, 0.04, 12); B.p([L.strR, L.strB, L.strY][k % 3], '#ffffff', 0.4); put(0, H * 0.45, 0).cyl(0.24, 0.24, H * 0.62, 0.03, 12); B.p(0, C, 0.3); put(0, H * 0.88, 0).lathe([[0.3, -H * 0.12], [0.02, H * 0.14]], 12); B.lamp(0, 0, 0, '#ffd070', 1); }
    else horseOn(B, put, D, H, k); });
  B.at(); post(B, z, D, low(c), -hy, 0.9); if (low(c) < -hy - 0.8) { B.p(...IRON).at(0, -hy - 0.24, 0).cyl(r * 0.8, r * 0.36, 0.44, 0.04, S); B.at(); }
}
/** a small horse on its pole (it looks along the turn) */
function horseOn(B, put, D, H, k) {
  const C = pick(['#fff4e4', '#f0d0a0', '#4a4450', '#ffffff', '#e8a8b8', '#a8c8f0'], k), M = pick(['#e8b03a', '#c8203c', '#ffffff', '#8a4ad0'], k), S = D ? 11 : 7;
  B.p(...GOLD); put(0, H * 0.75, 0).cyl(0.045, 0.045, H * 1.5, 0, 6); B.p(0, C, 0.4); put(0, H * 0.5, 0).ball(0.2, 0.22, 0.44, S, 6); put(0, H * 0.68, 0.42, 0.6).cyl(0.16, 0.1, 0.46, 0.02, S); put(0, H * 0.84, 0.6, 1.1).ball(0.09, 0.18, 0.1, 8, 5); B.p(0, M, 0.6); put(0, H * 0.74, 0.34, 0.6).box(0.05, 0.44, 0.12, 0.01); put(0, H * 0.44, -0.48, 0.5).ball(0.06, 0.22, 0.07, 6, 5); B.p(L.velvet, M, 0.7); put(0, H * 0.62, 0).ball(0.18, 0.12, 0.2, 9, 5);
  B.p(0, C, 0.4); for (const [s, e, f] of [[-1, 1, 1], [1, 1, -1], [-1, -1, -1], [1, -1, 1]]) put(s * 0.11, H * 0.26, e * 0.28 + f * 0.08, f * 0.4).cyl(0.035, 0.055, 0.44, 0.01, 6);
}

// one of a line that goes by: a cake, a duck, a tyre, a face, a ring
function plate(B, c, D, yw) {
  const { r, hy } = c, z = c.zone, t = c.tint || 0, S = seg(D, r), y = -hy, H = hy * 2; B.p(...IRON).at(0, y - 0.6, 0).cyl(0.1, 0.1, 0.6, 0, 7);
  B.at(); switch (z) {
    case SWEET: B.rim('#ffffff').p(0, ['#ff8ac0', '#8ad8f8', '#ffd86a'][t % 3], 0.35).drum(r, r, H, 0.05, S, { top: [L.sprink, ['#ffb8d8', '#fff0c8', '#7a4a2a'][t % 3], 0.4], t: 1.8 }); B.p(L.wafer, '#ffffff', 0.7).at().lathe([[r * 0.62, y - 0.5], [r * 0.9, y]], S, { nu: 4, v1: 0.4 }); break;
    case GAMES: B.p(L.planks, '#ffd8a0', 0.7).drum(r, r, H, 0.04, S, { top: [L.target, '#ffffff', 0.6] }); B.p(0, '#ffd01c', 0.3).at(Math.sin(yw + U) * 0.0, y - 0.35, 0).ball(0.6, 0.34, 0.6, D ? 12 : 8, 6); for (const s of [-1, 1]) B.p(0, '#ff7a1c', 0.4).at(Math.sin(yw) * s * 0.72, y - 0.34, Math.cos(yw) * s * 0.72).ball(0.16, 0.08, 0.16, 7, 4); break;
    case BUMPER: B.p(L.rubber, t % 2 ? '#ffffff' : '#e8505a', 0.8).lathe([[r * 0.8, y - 0.3], [r, y - 0.18], [r, hy - 0.06], [r * 0.92, hy]], S, { nu: 6, v1: 0.3 }); B.p(L.hazard, '#ffffff', 0.5).disc(r * 0.92, hy, S, 1, { t: 1.6 }); neonRing(B, D, r + 0.012, -0.06, ['#3ae0ff', '#ffd23a', '#ff4a8a'][t % 3], 0.07, S); break;
    case FUN: B.p(L.stripC, '#ffffff', 0.4).drum(r, r, H, 0.05, S, { nu: 2, top: [L.faces, '#ffffff', 0.4, 0, 0.12], f: part(t % 4, 2, 2, 0.012) }); B.p(0, pick(PAL[FUN], t), 0.4).at().lathe([[0.3, y - 0.5], [r * 0.8, y]], S); break;
    default: B.p(0, '#ffffff', 0.3).at(0, hy - 0.16, 0).ring(r - 0.16, 0.16, S, 7); B.p(0, ['#ff5a4a', '#ffd23a', '#2a9ad0'][t % 3], 0.3).at(); for (let k = 0; k < 4; k++) { const a = k * U; B.tube(Array.from({ length: 5 }, (_, i) => [Math.cos(a + i * 0.16) * (r - 0.16), hy - 0.16, Math.sin(a + i * 0.16) * (r - 0.16)]), 0.17, 7, { open: true }); } B.p(L.tilesB, '#ffffff', 0.3).at().disc(r - 0.18, hy - 0.03, S, 1, { t: 1.8 }); B.p(0, '#2a7ab0', 0.4).disc(r - 0.18, y - 0.05, S, -1);
  }
  B.at();
}

/** what falls over and is a bridge then: flat here; its foot at -hz, its top at hz */
function fold(B, c, D) {
  const { hx, hz, hy } = c, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2; B.rim(RIMC[z]);
  if (z === GAMES) { // the high striker, with its bell
    B.p(L.strY, '#ffffff', 0.6).slab(w, H, d, 0.05, { t: 2.6 }); B.p(0, '#1c1a24', 0.5).at(0, hy + 0.005, 0).slab(0.34, 0.01, d * 0.9, 0); for (let k = 0; k < 9; k++) { const zz = -hz * 0.84 + k * d * 0.1; B.p(0, pick(['#5aff7a', '#ffe04a', '#ff7a3a', '#ff3a4a'], Math.floor(k / 2.3)), 0.4, 0, 1.8); for (const s of [-1, 1]) B.at(s * hx * 0.62, hy + 0.005, zz).slab(0.5, 0.01, 0.34, 0); } B.p(...GOLD).at(0, -0.1, hz + 0.16).ball(0.5, 0.36, 0.22, 12, 7);
  } else if (z === GHOST) { // the lid of a box of nails, with its iron bands
    for (let k = 0; k < 5; k++) B.p(L.oldw, k % 2 ? '#ffffff' : '#c8b8b8', 0.9).at((k - 2) * w / 5, 0, 0).slab(w / 5 - 0.04, H, d, 0.02, { t: 2.4, u: k * 0.3 }); B.p(...IRON); for (let k = 0; k < 4; k++) B.at(0, 0, (k - 1.5) * d * 0.27).slab(w + 0.06, H + 0.05, 0.26, 0.03);
  } else if (z === FUN) { // a painted wall with a clown on it
    B.p(L.harl, '#ffffff', 0.5).slab(w, H, d, 0.05, { t: 2.8 }); for (let k = 0; k < 4; k++) { B.p(L.faces, '#ffffff', 0.5, 0, 0.1).at(0, 0, (k - 1.5) * d * 0.25); topPic(B, hx * 0.8, hx * 0.8, hy + 0.006, part(k, 2, 2, 0.01)); }
  } else { B.p(L.arrow, '#ffffff', 0.7).slab(w, H, d, 0.04, { t: 2.9 }); B.p(L.hazard, '#ffffff', 0.5); for (const s of [-1, 1]) B.at(s * (hx - 0.1), hy + 0.004, 0).slab(0.2, 0.02, d, 0, { t: 1.4 }); B.p(...IRON); for (const s of [-1, 1]) B.at(s * hx * 0.7, -hy - 0.09, 0).slab(0.2, 0.18, d * 0.98, 0.02); }
  B.at(); for (const s of [-1, 1]) for (let k = 0; k < 12; k++) { B.p(0, LIGHT[z], 0.4, 0, 2.6).at(s * (hx + 0.03), 0, -hz + (k + 0.5) * d / 12).box(0.05, 0.12, 0.2, 0); if (D && k % 2) B.lamp(0, 0, 0, LIGHT[z], 0.8); } B.at();
}

/** what is left of a lit step while it is out: its dark frame */
export function ghostFor(B, c) {
  const C = '#5a5a78', y = c.hy - 0.05; B.at().rim('#8a8aa8').p(0, C, 0.6, 0, 0.25);
  if (c.shape === 'cyl') B.at(0, y, 0).ring(c.r - 0.03, 0.03, 28, 4); else for (const s of [-1, 1]) { B.at(s * (c.hx - 0.02), y, 0).box(0.05, 0.05, c.hz * 2, 0); B.at(0, y, s * (c.hz - 0.02)).box(c.hx * 2, 0.05, 0.05, 0); }
  const F = low(c); B.at(); post(B, c.zone, true, F, y - 0.35, 0.3); B.p(...IRON).at(0, y - 0.3, 0).cyl(0.3, 0.12, 0.12, 0.02, 9); B.at();
}

// ---------------------------------------------------------------- long arms, wheels, cars
/** the arm of a deck that swings over (its axle at 0, the deck R up) or of the boat (two arms, on both sides of it) */
export function armFor(B, t, c, D) {
  const R = t.R, z = t.zone; B.at().rim('#ffffff');
  if (t.under) { // (the boat hangs between them)
    const x = c.hx + 0.62; for (const s of [-1, 1]) { B.p(L.grid, z === WHEEL ? '#ffd890' : '#8ae0ff', 0.45, 0.4).at(s * x, R / 2, 0).slab(0.22, R, 0.4, 0.02, { t: 1.6 }); B.p(...GOLD).at(s * x, 0, 0, 0, 0, U).cyl(0.55, 0.55, 0.3, 0.05, D ? 18 : 10); B.p(L.burst, '#ffffff', 0.4, 0, 1.6).at(s * (x + 0.16), 0, 0, s * U); pic(B, 1.0, 1.0, part(s > 0 ? 1 : 2, 2, 2, 0.05)); const n = 9; for (let k = 1; k < n; k++) { B.p(0, pick(['#ffd23a', '#ff5a6a', '#5ae0ff'], k), 0.4, 0, 2.6).at(s * (x + 0.12), (k / n) * R, 0).ball(0.08, 0.08, 0.08, 6, 4); B.lamp(0, 0, 0, pick(['#ffd23a', '#ff5a6a', '#5ae0ff'], k), 1.1, 0.05 + (k % 3) * 0.3); } }
    B.p(...IRON).at(0, 0, 0, 0, 0, U).cyl(0.2, 0.2, t.w * 2 + 0.3, 0.03, 10); B.at(); return;
  }
  const C = pick(PAL[z], 1) === '#e8302c' ? '#ffc62c' : pick(PAL[z], 1); B.p(z === GHOST ? L.oldw : L.bolts, z === GHOST ? '#ffffff' : C, 0.45, z === GHOST ? 0 : 0.3).at(0, R / 2 - 0.3, 0).slab(0.55, R - 1.0, 0.7, 0.05, { t: 2 }); B.at(0, -1.0, 0).slab(0.5, 1.6, 0.6, 0.05, { t: 2 }); B.p(...DARK).at(0, -1.9, 0).slab(1.0, 0.7, 1.0, 0.12);
  B.p(...GOLD).at(0, 0, 0, 0, 0, U).cyl(0.62, 0.62, 0.9, 0.06, D ? 18 : 10); for (const s of [-1, 1]) for (let k = 1; k < 8; k++) { B.p(0, LIGHT[z], 0.4, 0, 2.6).at(s * 0.29, (k / 8) * (R - 0.6), 0).box(0.03, 0.4, 0.09, 0); if (k % 2) B.lamp(0, 0, 0, LIGHT[z], 1.2, 0.05 + (k % 3) * 0.3); } B.at();
}
/** what a car runs on: its frame is the car's, turned with the slope of the track */
export function bogieFor(B, c, D) { const y = -c.track.up, z = c.zone; B.at().rim('#ffffff').p(...IRON).at(0, y / 2 - 0.2, 0).slab(0.5, -y - 0.35, c.hz * 1.3, 0.05); B.at(0, y + 0.28, 0).slab(1.1, 0.12, c.hz * 1.7, 0.03); for (const s of [-1, 1]) for (const e of [-1, 1]) { B.p(0, z === GHOST ? '#8a7a8a' : '#d8dce4', 0.3, 0.7).at(s * 0.44, y + 0.22, e * c.hz * 0.66, 0, 0, U).cyl(0.17, 0.17, 0.14, 0.03, D ? 12 : 7); } B.at(); }

/** a wheel in its own middle, in the plane across the way: rings, spokes, lights; it hangs on its near side (-z) */
export function rimFor(B, w, D) {
  const n = w.ids.length, R = w.R + 0.42, zz = -(w.hz + 0.26), big = w.R > 12, S = big ? (D ? 84 : 42) : D ? 44 : 22, z = w.zone, C = [z === SWEET ? '#ff8ac0' : z === GATE ? '#d8202c' : z === CAROUSEL ? '#1c5a8a' : '#3a4ab8'][0], Q = (a, m, k = zz) => [Math.cos(a) * m, Math.sin(a) * m, k];
  B.at().rim('#ffffff'); for (const [m, r] of big ? [[R, 0.16], [R * 0.72, 0.09], [R * 0.36, 0.09]] : [[R, 0.1], [R * 0.5, 0.06]]) B.p(0, C, 0.35, 0.35).at(0, 0, zz, 0, U).ring(m, r, S, D ? 6 : 4);
  for (let k = 0; k < n; k++) { const a = -U + (k / n) * TAU, b = a + Math.PI / n; B.p(0, '#f4ead8', 0.4, 0.3).at().tube([Q(b, 0.5), Q(b, R)], big ? 0.1 : 0.06, D ? 6 : 4, { open: true }); B.tube([Q(b, 0.5), Q(a, R)].map(([x, y]) => [x, y, zz]), 0.035, 4, { open: true }); B.tube([Q(b, 0.5), Q(b + Math.PI / n, R)], 0.035, 4, { open: true });
    // (the bearing of a cabin)
    B.p(...IRON).tube([Q(a, R), Q(a, w.R - 0.18), Q(a, w.R - 0.18, -w.hz + 0.1)], big ? 0.12 : 0.08, D ? 6 : 4);
    const m = big ? 9 : w.R > 4 ? 5 : 3; for (let j = 1; j <= m; j++) { const L1 = pick(big ? ['#ffd23a', '#ff4a8a', '#5ae0ff', '#a8ff6a'] : [LIGHT[z], '#ffffff'], j + k), q = 0.6 + (j / m) * (R - 0.7), [x, y] = Q(b, q); B.p(0, L1, 0.4, 0, 2.8).at(x, y, zz - 0.12).ball(big ? 0.15 : 0.09, big ? 0.15 : 0.09, 0.06, 6, 4).lamp(0, 0, 0, L1, big ? 2.0 : 1.1, 0.05 + ((j + k) % 3) * 0.3); }
    if (big) for (let j = 0; j < 4; j++) { const e = a + ((j + 0.5) / 4) * (TAU / n), [x, y] = Q(e, R + 0.1); B.p(0, '#ffe9b0', 0.4, 0, 3).at(x, y, zz).ball(0.12, 0.12, 0.12, 6, 4).lamp(0, 0, 0, '#ffd890', 1.6, 0.05 + (j % 3) * 0.3); } }
  B.p(...GOLD).at(0, 0, zz - 0.06, 0, U).cyl(big ? 1.5 : 0.55, big ? 1.5 : 0.55, 0.5, 0.08, D ? 22 : 12); B.p(L.burst, '#ffffff', 0.4, 0, 1.8).at(0, 0, zz - 0.33, Math.PI); pic(B, big ? 2.0 : 0.74, big ? 2.0 : 0.74, part(1, 2, 2, 0.05)); B.at();
}

// ---------------------------------------------------------------- what one swings on and glides with
export function ropeFor(B, zone, len, D) {
  const C = pick(PAL[zone], 0), n = Math.max(3, Math.round(len / 1.1)); B.at().rim('#ffffff').p(L.candy, zone === SWEET || zone === GATE ? '#ffffff' : '#ffffff', 0.7);
  if (zone === GHOST) B.p(0, '#c8c0a8', 0.8); else if (zone === BUMPER || zone === COASTER) B.p(...DARK); else if (zone === CAROUSEL || zone === WHEEL) B.p(L.velvet, zone === CAROUSEL ? '#c81e3c' : '#4a5ac8', 0.7);
  B.at(0, -len / 2, 0).cyl(0.05, 0.05, len, 0, D ? 8 : 5, { nu: 1, v1: len / 0.4 }); for (let k = 1; k < n; k++) { B.p(0, pick([LIGHT[zone], '#ffffff', C === '#2c2c38' ? '#ffc62c' : C], k), 0.4, 0, 2.4).at(0, -(k / n) * len, 0).ball(0.085, 0.085, 0.085, D ? 8 : 5, 5); if (D || k % 2) B.lamp(0, 0, 0, LIGHT[zone], 0.8); }
  B.p(...GOLD).at(0, -len, 0).cyl(0.2, 0.12, 0.2, 0.04, D ? 12 : 7); B.p(L.harl, '#ffffff', 0.6).at(0, -len - 0.3, 0).ball(0.26, 0.26, 0.26, D ? 12 : 7, 7, { nu: 2 }); B.p(...IRON).at(0, 0.02, 0).cyl(0.1, 0.1, 0.24, 0.03, 8); B.at();
}
export function cableFor(B, z, at, D) {
  const n = D ? 40 : 20, P = Array.from({ length: n + 1 }, (_, k) => at(k / n)); B.p(0, '#6a7080', 0.5, 0.5).at().tube(P, 0.028, D ? 5 : 3, { open: true });
  const m = Math.round(z.L / 1.6), yaw = Math.atan2(z.ux, z.uz); for (let k = 1; k < m; k++) { const [x, y, zz] = at(k / m), C = pick(PAL[z.zone].concat('#ffffff').filter((c) => c !== '#2c2c38'), k); if (k % 2) { B.p(0, C, 0.4, 0, 2.6).at(x, y - 0.1, zz).ball(0.06, 0.08, 0.06, 5, 4).lamp(0, 0, 0, C, 0.8); } else { B.p(0, C, 0.7, 0, 0.35).at(x, y - 0.03, zz, yaw + U); for (const s of [1, -1]) B.face(s > 0 ? [[-0.16, 0, 0], [0, -0.34, 0], [0.16, 0, 0]] : [[0.16, 0, 0], [0, -0.34, 0], [-0.16, 0, 0]]); } } B.at();
}
export function handleFor(B, z, up, J, D) {
  B.at().rim('#ffffff').p(...CHROME); const l = J;
  for (const s of [-1, 1]) B.tube([[s * 0.05, 0.02, 0], [s * 0.27, -l, 0]], 0.016, 5, { open: true }); B.p(L.strR, '#ffffff', 0.5).at(0, -J, 0, 0, 0, U).cyl(0.03, 0.03, 0.64, 0.006, 10, { v1: 2 }); B.p(...GOLD); for (const s of [-1, 1]) B.at(s * 0.32, -J, 0, 0, 0, U).cyl(0.042, 0.042, 0.05, 0.01, 10);
  if (up) { // a great bunch of balloons
    const P = PAL[z.zone]; for (let k = 0; k < 9; k++) { const a = k * 2.4, e = k ? 0.5 + (k % 3) * 0.22 : 0, x = Math.cos(a) * e, zz = Math.sin(a) * e, r = 0.44, y = 1.5 + (k % 4) * 0.38 + (k ? 0 : 0.7); B.p(0, pick(P, k), 0.2, 0.05, 0.14).at(x, y, zz).ball(r, r * 1.16, r, D ? 12 : 7, D ? 7 : 5); B.p(0, '#f4ead8', 0.8).at().tube([[x, y - r * 1.16, zz], [0, 0.1, 0]], 0.01, 3, { open: true }); } B.lamp(0, 1.8, 0, '#ffd8a0', 3);
  } else { // a trolley with a star
    B.p(...IRON).at(0, 0.04, 0, 0, 0, U).cyl(0.1, 0.1, 0.07, 0.01, 12); B.p(0, pick(PAL[z.zone], 0), 0.35).at(0, 0.02, 0).slab(0.12, 0.16, 0.36, 0.03); for (const f of [0, Math.PI]) { B.p(0, '#ffd23a', 0.35, 0, 1.8).at(0, 0.3, 0, f).cut(STAR5, 0.24, 0.24, 0.07); } B.lamp(0, 0, 0, '#ffd23a', 1.4);
  }
  B.at();
}
/** a golden ticket */
export function idolFor(B) { B.at().rim('#fff0b0', 0.35, 0.4).p(...GOLD).at(0, 0.55, 0).slab(1.26, 0.86, 0.08, 0.03); for (const a of [0, Math.PI]) { B.p(L.goldt, '#ffffff', 0.35, 0.3, 0.5).at(0, 0.55, 0, a); pic(B, 1.2, 0.8, [0, 0, 1, 1], 0.044); } B.at(); }

// ---------------------------------------------------------------- what goes with them and stands still, in the world's frame
export function extras(B, level, C, D, s0, s1) {
  const f = level.features, cols = level.colliders, on = (s) => s >= s0 && s < s1, sAt = (x, z) => C.project(x, z).s, yawOf = (o) => Math.atan2(o.ux, o.uz);
  // the slot something slides along, from here to there
  const slot = (ax, az, bx, bz, F, w, zi) => { const l = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az); B.base((ax + bx) / 2, F, (az + bz) / 2, yaw).rim('#ffffff').p(...(zi === GHOST ? [L.oldw, '#ffffff', 0.9] : zi === SPLASH ? [L.tilesB, '#ffffff', 0.35] : [L.steel, '#dfe4ec', 0.4, 0.6])).at(0, 0.06, 0).slab(w * 2.6, 0.12, l + 1.6, 0.02, { t: 1.6 }); B.p(0, '#14121c', 0.95).at(0, 0.124, 0).slab(w, 0.008, l + 0.9, 0); for (const s of [-1, 1]) { B.p(0, LIGHT[zi], 0.4, 0, 1.6).at(s * w * 1.3, 0.1, 0).box(0.04, 0.05, l + 1.5, 0); } B.at(); };
  for (const q of f.ferries) if (on(cols[q.id].s)) slot(q.ax, q.az, q.bx, q.bz, C.W(cols[q.id].s), 0.5, q.zone);
  for (const c of level.dynamic) if (c.kind === 'mover' && c.type !== 'ferry' && !c.still && on(c.s) && (c.ax !== c.bx || c.az !== c.bz)) slot(c.ax, c.az, c.bx, c.bz, C.W(c.s), 0.34, c.zone);
  // the towers of the lifts: two masts with lights that run up them, a bar over them
  for (const e of f.elevs) if (on(cols[e.id].s)) { const F = C.W(cols[e.id].s), H = e.y1 + 2.9 - F, z = e.zone; B.base(e.x, F, e.z, yawOf(e)).rim('#ffffff'); for (const s of [-1, 1]) { const x = e.post[s < 0 ? 0 : 1][0]; B.p(...(z === SWEET ? [L.candy, '#ffffff', 0.35] : [L.grid, pick(PAL[z], 0), 0.45, 0.3])).at(s * x, H / 2, 0).slab(0.28, H, 0.34, 0.02, { t: 1.6 }); const n = Math.round(H / 0.8); for (let k = 0; k < n; k++) { B.p(0, LIGHT[z], 0.4, 0, 2.6).at(s * (x + 0.15), (k + 0.5) * 0.8, 0).box(0.04, 0.16, 0.16, 0); if (k % 2 === 0) B.lamp(0, 0, 0, LIGHT[z], 1.1, 0.05 + ((k / 2) % 3) * 0.3); } } { const [[a], [b]] = e.post; B.p(0, pick(PAL[z], 0), 0.4).at((b - a) / 2, H, 0).slab(a + b + 0.7, 0.4, 0.5, 0.06); } B.p(L.signs, '#ffffff', 0.4, 0, 1.6).at(0, H + 0.45, 0, Math.PI).slab(2.6, 0.5, 0.12, 0.02, { f: part([0, 4, 5, 6, 7, 8, 9, 10, 11, 0][z], 2, 6), top: [0, '#2a2030', 0.6] }); B.at(); }
  // under the wheels: the legs they hang on, on the near side
  for (const w of f.wheels) if (on(w.s)) {
    const F = C.W(w.s), h = w.y - F, big = w.R > 12, off = -(w.legs ? w.legs.off : w.hz + 0.55), q = w.legs ? w.legs.w : Math.min(1.7, w.R * 0.5), z = w.zone; B.base(w.x, F, w.z, yawOf(w)).rim('#ffffff'); const r = big ? 0.42 : w.R > 4 ? 0.24 : 0.14;
    for (const s of [-1, 1]) { B.p(z === GATE ? L.strR : z === SWEET ? L.candy : z === CAROUSEL ? L.gold : L.bolts, z === WHEEL ? '#ffd890' : z === CAROUSEL ? '#ffc84a' : '#ffffff', 0.45, z === CAROUSEL || z === WHEEL ? 0.6 : 0).at().tube([[0, h, off], [s * q, 0, off]], r, D ? 9 : 5, { t: 1.6 }); B.p(...IRON).at(s * q, 0.16, off).cyl(r * 2.8, r * 2.4, 0.32, 0.04, D ? 12 : 7); if (big) for (let k = 1; k < 9; k++) { const e = k / 9; B.p(0, '#ffe08a', 0.4, 0, 2.8).at(s * q * e, h * (1 - e), off - r).ball(0.13, 0.13, 0.08, 6, 4).lamp(0, 0, 0, '#ffd070', 1.6, 0.05 + (k % 3) * 0.3); } }
    B.p(...IRON).at(0, h * 0.5, off).box(q * 1.05, r, r, 0.02); B.at(0, h, (off - w.hz) / 2, 0, U).cyl(r * 1.1, r * 1.1, Math.abs(off) - w.hz + 0.4, 0.03, 10); B.at(0, h, off, 0, U).cyl(r * 2.2, r * 2.2, 0.4, 0.05, D ? 14 : 8); B.at();
  }
  // the lines that go by: out of a painted mouth, along a beam, into another
  for (const l of f.lines) { const s = sAt((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2); if (!on(s)) continue; const F = C.W(s), z = l.zone, yaw = yawOf(l), S = D ? 24 : 13; for (const [x, zz, e] of [[l.x0, l.z0, 0], [l.x1, l.z1, 1]]) { const h = l.top - 1.5 - F; B.base(x, F, zz, yaw).rim('#ffffff'); if (h > 0.2) B.p(EDGE[z][0], EDGE[z][1], 0.6).at().lathe([[1.5, 0], [1.42, h * 0.5], [1.56, h]], S, { nu: 3, v1: h / 2.4 }); B.p(0, '#14101c', 0.95).disc(1.5, h, S, 1, { t: 2 }); B.p(...GOLD).at(0, h, 0).ring(1.54, 0.1, S, 6); B.at(); bulbRing(B, D, 1.6, h - 0.24, { S, h: 0.2 }); void e; } const L1 = l.L - 3.3, y = l.top - 0.86; B.base((l.x0 + l.x1) / 2, F, (l.z0 + l.z1) / 2, yaw).p(...IRON).at(0, y - F, 0).slab(0.5, 0.18, L1, 0.03); for (const s2 of [-1, 1]) B.p(0, LIGHT[z], 0.4, 0, 2.2).at(s2 * 0.26, y - F, 0).box(0.03, 0.08, L1, 0); B.at(); const n = Math.max(2, Math.round(L1 / 7)); for (let k = 0; k < n; k++) post(B, z, D, 0, y - F - 0.09, 0.26, 0, ((k + 0.5) / n - 0.5) * L1); }
  // what a bridge that falls stands on when it is down
  for (const q of f.topples) { const c = cols[q.id]; if (!on(c.s)) continue; const z = q.zone; for (const e of [0.35, 0.68, 0.99]) { const x = q.x0 + q.ux * q.H * e, zz = q.z0 + q.uz * q.H * e; B.base(x, 0, zz, yawOf(q)); post(B, z, D, C.W(sAt(x, zz)), q.y - (z === BUMPER ? 0.19 : 0), 0.26); } B.base(q.x0, C.W(c.s), q.z0, yawOf(q)).rim('#ffffff').p(EDGE[z][0], EDGE[z][1], 0.6).at(0, (q.y - C.W(c.s)) / 2, -0.4).slab(c.hx * 1.8, q.y - C.W(c.s), 0.6, 0.04, { t: 2.2 }); B.p(...IRON).at(0, q.y - C.W(c.s) + 0.1, -0.06, 0, 0, U).cyl(0.13, 0.13, c.hx * 2.1, 0.02, 10); B.at(); }
  // bridges: a post at every corner with a lamp on it, ropes along the sides, lights on them
  for (const b of level.bridges) { const c0 = cols[b.ids[0]]; if (!on(c0.s)) continue; const yaw = Math.atan2(b.dir.x, b.dir.z), nx = Math.cos(yaw), nz = -Math.sin(yaw), z = b.zone, P = PAL[z]; for (const s of [-1, 1]) { const o = s < 0 ? 0 : 1, w = 0.8, wa = b.post[0][o][0], wb = b.post[1][o][0]; for (const [x, zz, t0, w1, y0] of [[b.sx, b.sz, b.t0, wa, b.post[0][o][1]], [b.ex, b.ez, b.t1, wb, b.post[1][o][1]]]) { B.base(x + nx * s * w1, 0, zz + nz * s * w1, yaw); post(B, z, D, y0, t0 + 1.05, 0.2); B.p(0, LIGHT[z], 0.4, 0, 3).at(0, t0 + 1.16, 0).ball(0.14, 0.14, 0.14, 8, 6).lamp(0, 0, 0, LIGHT[z], 2); } B.base(0, 0, 0, 0); festoon(B, D, [b.sx + nx * s * wa, b.t0 + 0.98, b.sz + nz * s * wa], [b.ex + nx * s * wb, b.t1 + 0.98, b.ez + nz * s * wb], b.sag * 1.2, [LIGHT[z], P[1], '#ffffff'], { e: 0.9, r: 0.03, s: 0.07, halo: 0.7 }); for (let k = 1; k < 8; k++) { const v = k / 8, x = b.sx + (b.ex - b.sx) * v + nx * s * (w - 0.1), zz = b.sz + (b.ez - b.sz) * v + nz * s * (w - 0.1), y = b.t0 + (b.t1 - b.t0) * v; B.p(0, '#d8c8a8', 0.8).at().tube([[x, y - b.sag * Math.sin(Math.PI * v) - 0.05, zz], [x, y + 0.98 - b.sag * 4.8 * v * (1 - v), zz]], 0.016, 3, { open: true }); } } }
  // the tracks: two rails, what holds them together, pillars
  for (const T of f.tracks) { const R = T.R; if (!on((T.s0 + T.s1) / 2)) continue; track(B, R, T, D); }
  // the axles of the great swings
  for (const t of f.turns) { if (!on(cols[t.id].s)) continue; const F = C.W(cols[t.id].s), z = t.zone; B.base(t.x, F, t.z, yawOf(t)).rim('#ffffff'); const h = t.y - F; if (t.under) { for (const s of [-1, 1]) { B.p(z === WHEEL ? L.stars : L.strB, z === WHEEL ? '#c8d0ff' : '#ffffff', 0.5).at(s * t.w, h / 2 + 0.25, 0).cyl(0.42, 0.3, h + 0.5, 0.03, D ? 14 : 8, { v1: h / 3 }); for (const e of [-1, 1]) B.p(0, z === WHEEL ? '#ffc84a' : '#ffffff', 0.4, 0.3).at().tube([[s * t.w, h * 0.78, 0], [s * (t.w + 0.5), 0, e * 2.4]], 0.14, D ? 7 : 4); B.p(...GOLD).at(s * t.w, h + 0.62, 0).ball(0.5, 0.42, 0.5, D ? 14 : 8, 8); B.p(0, '#ffe08a', 0.4, 0, 3).at(s * t.w, h + 1.2, 0).ball(0.2, 0.24, 0.2, 8, 6).lamp(0, 0, 0, '#ffd070', 3); for (let k = 1; k < 7; k++) { B.p(0, LIGHT[z], 0.4, 0, 2.6).at(s * (t.w + 0.4), h * k / 7, 0).ball(0.09, 0.09, 0.09, 6, 4).lamp(0, 0, 0, LIGHT[z], 1.2, 0.05 + (k % 3) * 0.3); } } } else { B.p(EDGE[z][0], EDGE[z][1], 0.6).at(0, h / 2 - 0.05, 0).cyl(0.66, 0.55, Math.max(0.2, h - 0.1), 0.05, D ? 16 : 9, { v1: h / 2 }); B.p(...IRON); for (const s of [-1, 1]) B.at(s * 0.62, h - 0.25, 0).slab(0.2, 1.0, 0.7, 0.05); B.at(0, 0.12, 0).cyl(1.5, 1.4, 0.24, 0.04, D ? 18 : 10); } B.at(); }
  // the ropes hang from an arch over the way
  for (const r of level.ropes) if (on(r.s)) { const F = C.W(r.s), z = r.zone, y = r.y + 0.3 - F, [[Xl, yl], [Xr, yr]] = r.post, X = (Xl + Xr) / 2, mx = (Xr - Xl) / 2; B.base(r.x, F, r.z, Math.atan2(r.ux, r.uz)).rim('#ffffff'); post(B, z, D, yl - F, y, 0.42, -Xl, 0); post(B, z, D, yr - F, y, 0.42, Xr, 0); B.p(EDGE[z][0], EDGE[z][1], 0.6).at(mx, y, 0, 0, 0, U).cyl(0.17, 0.17, X * 2 + 0.5, 0.04, D ? 10 : 6, { v1: 3 }); for (const s of [-1, 1]) { B.p(0, LIGHT[z], 0.4, 0, 3).at(mx + s * X, y + 0.36, 0).ball(0.2, 0.2, 0.2, 9, 6).lamp(0, 0, 0, LIGHT[z], 2.6); } B.at(); const o = [-Xl, y - 0.1, 0]; festoon(B, D, o, [Xr, y - 0.1, 0], 0.5, [LIGHT[z], '#ffffff', pick(PAL[z], 1)], { e: 0.75, s: 0.08, halo: 0.8, run: 1 }); B.p(L.neon, '#ffffff', 0.4, 0, 2.2); for (const a of [0, Math.PI]) { B.at(0, y + 0.55, 0, a); pic(B, 1.7, 0.85, part([2, 4, 2, 4, 3, 5, 5, 3, 0, 7][z], 2, 4, 0.03), 0.05); } B.p(...DARK).at(0, y + 0.55, 0).box(1.8, 0.95, 0.08, 0.03); B.at(); }
  // where one lets oneself go along a wire
  for (const z of level.zips) for (const [x, y, zz, s, e] of [[z.ax - z.ux * 0.9, z.ay + 0.5, z.az - z.uz * 0.9, z.s0, 0], [z.bx + z.ux * 0.9, z.by + 0.5, z.bz + z.uz * 0.9, z.s1, 1]]) if (on(s)) { const F = C.W(s), q = z.zone; B.base(x, F, zz, Math.atan2(z.ux, z.uz)).rim('#ffffff'); const P = z.post[e], kx = (k) => k * P[k < 0 ? 0 : 1][0], [[a], [b]] = P; for (const k of [-1, 1]) post(B, q, D, P[k < 0 ? 0 : 1][1] - F, y - F, 0.34, kx(k), 0); B.p(EDGE[q][0], EDGE[q][1], 0.6).at((b - a) / 2, y - F, 0).slab(a + b + 0.6, 0.26, 0.3, 0.04, { t: 1.6 }); for (const k of [-1, 1]) B.p(0, e ? '#ff5a4a' : '#5aff8a', 0.4, 0, 3).at(kx(k), y - F + 0.3, 0).ball(0.16, 0.16, 0.16, 8, 6).lamp(0, 0, 0, e ? '#ff5a4a' : '#5aff8a', 1.8); B.at(); }
}
function track(B, R, T, D) {
  const { P, n, ds } = R, z = T.zone, C = z === GHOST ? '#5a4a5a' : z === CAROUSEL ? '#e8b03a' : '#e8442c', at = (i) => { const k = (((i % n) + n) % n) * 3; return [P[k], P[k + 1], P[k + 2]]; }, st = Math.max(1, Math.round((D ? 0.9 : 1.6) / ds)), m = Math.ceil(n / st), rail = [[], []], spine = [], side = (i) => { const a = at(i - 2), b = at(i + 2), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[2] - a[2]) / l, -(b[0] - a[0]) / l]; };
  B.base(0, 0, 0, 0).rim('#ffffff'); for (let k = 0; k <= m; k++) { const i = k * st, p = at(i), [nx, nz] = side(i); for (const [q, s] of [[0, -1], [1, 1]]) rail[q].push([p[0] + nx * s * 0.44, p[1], p[2] + nz * s * 0.44]); spine.push([p[0], p[1] - 0.3, p[2]]); }
  for (const r of rail) B.p(0, z === GHOST ? '#8a8a98' : '#e8ecf4', 0.25, 0.7).at().tube(r, 0.07, D ? 6 : 4, { open: true }); B.p(0, C, 0.4, 0.25).tube(spine, 0.12, D ? 6 : 4, { open: true });
  for (let k = 0; k < m; k++) { const p = at(k * st), [nx, nz] = side(k * st); B.p(0, C, 0.45, 0.2).at(); for (const s of [-1, 1]) B.tube([[p[0] + nx * s * 0.44, p[1] - 0.02, p[2] + nz * s * 0.44], [p[0], p[1] - 0.3, p[2]]], 0.045, 4, { open: true }); if (k % 2 === 0) { const c = pick([LIGHT[z], '#ffffff', pick(PAL[z], 0)], k / 2); B.p(0, c, 0.4, 0, 2.6).at(p[0] + nx * 0.56, p[1] - 0.06, p[2] + nz * 0.56).ball(0.06, 0.06, 0.06, 5, 3); if (k % 4 === 0) B.lamp(0, 0, 0, c, 0.9, 0.05 + ((k / 4) % 3) * 0.3); } }
  B.at(); for (const [x, zz, y, F] of T.foot) { B.base(x, 0, zz, 0); if (z === GHOST) post(B, z, D, F, y, 0.24); else { B.p(0, z === CAROUSEL ? '#ffffff' : C, 0.4, 0.3).at(0, (F + y) / 2, 0).cyl(0.17, 0.13, y - F, 0, D ? 9 : 5, { noB: 1 }); B.p(L.asph, '#c8c8d0', 0.9).at(0, F + 0.1, 0).cyl(0.42, 0.36, 0.2, 0.03, 9); } } B.at();
}
void HEART; void STAR8; void lay;
