// THE CITY: the decks, the things that carry one, and what holds them up.
// The same frame as cityParts.js: the middle of the collider at 0, its top at
// hy, the ground at F, +z the way on.
import { shape } from '../trail/trailMesh.js';
import { PARK, STREET, METRO, CROSS, GARAGE, BUILD, HARBOR, STADIUM, MUSEUM, AIRPORT, ROOFS, ZENITH, TOWER } from './cityConfig.js';
import { L, part, TAU, U, PAL, RIMC, LOOKS, HOLD, GOLD, CHROME, STEEL, DARK, IRON, RUBB, WOOD, pick, seg, pic, topPic, lay, sides, bulbRing, bulbBox, neonRing, neonBox, festoon, lamp, post, coil, ped, lightOf, STAR5, STAR8, HEART, FLOWER } from './cityKit.js';
import { WINT } from './cityTex.js';
import { holdOf } from './cityParts.js';

// what the long decks of a place are made of: [picture, colour, rough, metal, metres of it]
export const DECK = [[L.planks, '#ffffff', 0.8, 0, 2.6], [L.pave, '#ffffff', 0.8, 0, 2.4], [L.tilesM, '#ffffff', 0.35, 0, 2.2], [L.asph, '#ffffff', 0.9, 0, 3], [L.conc, '#ffffff', 0.88, 0, 3], [L.planks, '#e8c89a', 0.85, 0, 2.2], [L.planks, '#c8d0d0', 0.85, 0, 2.6], [L.track, '#ffffff', 0.85, 0, 3], [L.marble, '#ffffff', 0.3, 0, 3], [L.ticks, '#ffffff', 0.45, 0.25, 2.4], [L.roofg, '#ffffff', 0.92, 0, 2.6], [L.ledge, '#ffffff', 0.7, 0, 2.6]];
export const EDGE = [[0, '#3a8a4a'], [0, '#1f4a40'], [0, '#ffc21c'], [L.hazard, '#ffffff'], [L.hazard, '#ffffff'], [0, '#ff8a1c'], [0, '#1f7a9a'], [0, '#ffffff'], [0, '#d8b05a'], [L.hazard, '#ffffff'], [0, '#e8683a'], [0, '#d8a83a']];
const deck = (z) => DECK[z].slice(0, 4), edge = (z, r = 0.5) => [EDGE[z][0], EDGE[z][1], r], low = (c) => (c.foot === undefined ? c.y - c.hy : c.foot) - c.y;
const glow = (n = 2.6, d = 0.9) => (LOOKS.night ? n : d);
export const LANG = { bg: true };
/** a line of small lights along both edges of a deck */
const edgeLights = (B, D, z, hx, hz, y = 0) => { for (const s of [-1, 1]) for (let k = 0, n = Math.max(2, Math.round(hz * 1.2)); k < n; k++) { B.p(0, lightOf(z, k), 0.4, 0, glow(2.8, 1.1)).at(s * (hx + 0.055), y, -hz + ((k + 0.5) / n) * hz * 2).box(0.04, 0.08, 0.2, 0); if (LOOKS.night && D && k % 2 === 0) B.lamp(0, 0, 0, lightOf(z, k), 0.9); } B.at(); };
/** a long deck: what it is made of, the edge all round, the posts under it */
function longDeck(B, c, D, F) {
  const { hx, hz, hy } = c, z = c.zone; B.p(...deck(z)).slab(hx * 2, hy * 2, hz * 2, 0.04, { t: DECK[z][4], u: c.v || 0 }); B.p(...edge(z)); for (const s of [-1, 1]) B.at(s * (hx + 0.02), -0.02, 0).slab(0.06, hy * 2 + 0.04, hz * 2 * 0.995, 0.01, { t: 1.6 }); B.at(); edgeLights(B, D, z, hx, hz);
  if (-hy - F > 0.05) for (const k of hz > 2.4 ? [-0.72, 0.72] : [0]) post(B, z, D, F, -hy, Math.min(0.5, hx * 0.3), 0, k * hz);
}
const compass = (B, r, y, yw, c1, c2) => { // a star that shows the way: its long ray points on
  B.at(0, 0, 0, yw); const P = (a, q) => [Math.sin(a) * q, y, Math.cos(a) * q];
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const a = k * U, q = k ? r * 0.6 : r, b = a + s * (Math.PI / 4), A = P(a, q), M = P(b, r * 0.2); B.p(0, s > 0 ? c1 : c2, 0.4, 0.2, glow(0.5, 0)).face(s > 0 ? [[0, y, 0], A, M] : [[0, y, 0], M, A]); }
  B.at();
};
const arrowHead = (B, r, y, yw, col, g) => { B.at(0, 0, 0, yw).p(0, col, 0.45, 0, g); for (const s of [-1, 1]) { const A = [[0, y, r * 0.62], [s * -r * 0.3, y, r * 0.3], [s * -r * 0.3, y, r * 0.12], [0, y, r * 0.44]]; B.face(s > 0 ? A.reverse() : A); } B.at(); };

/** the decks between the steps, the set pieces: true when it knew the thing */
export function pieceFor(B, c, D, yw = 0) {
  const { r = 1, hx = 1, hz = 1, hy } = c, F = low(c), t = c.tint || 0, v = c.v === undefined ? 0.5 : c.v, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2, V = Math.floor(v * 997), S = seg(D, r), P = PAL[z];
  holdOf(c); B.at().shade(1).rim(RIMC[z]); const done = () => { B.at(); HOLD.wall = null; return true; };
  switch (c.type) {
    case 'start': { // the round flower bed of the park, a compass on it
      B.p(L.brick, '#ffffff', 0.88).drum(r, r, H, 0.06, S, { nu: 5, v1: H / 1.8, t: 2.6, top: [L.pave, '#ffffff', 0.8], noB: 1 }); B.p(L.hedge, '#ffffff', 0.95).disc(r * 0.97, hy + 0.005, S, 1, { ri: r * 0.84, t: 1.6 });
      if (D) for (let k = 0; k < 28; k++) { const a = k * TAU / 28; B.p(0, pick(PAL[PARK], k), 0.7).at(Math.cos(a) * r * 0.9, hy + 0.03, Math.sin(a) * r * 0.9).ball(0.09, 0.05, 0.09, 6, 4); } B.at(); compass(B, r * 0.76, hy + 0.012, yw, '#ffc21c', '#e8443c'); return done();
    }
    case 'checkpoint': { // the same small square in every place: paving, a ring of the place, the star of the town
      B.p(L.conc, '#e8e4dc', 0.85).drum(r, r, H, 0.05, S, { nu: 5, v1: 0.14, t: 2.6, top: [L.pave, '#ffffff', 0.8] }); B.p(0, P[0], 0.5).disc(r * 0.95, hy + 0.005, S, 1, { ri: r * 0.82 }); B.p(...GOLD).disc(r * 0.82, hy + 0.006, S, 1, { ri: r * 0.785 });
      for (let k = 0; k < 8; k++) { const a = (k + 0.5) * TAU / 8; B.p(0, '#ffffff', 0.5).at(Math.cos(a) * r * 0.885, hy + 0.008, Math.sin(a) * r * 0.885, -a).slab(0.1, 0.008, 0.4, 0); } B.at();
      if (LOOKS.night) neonRing(B, D, r + 0.012, -0.04, lightOf(z), 0.06, S); post(B, z, D, F, -hy, 0.5); return done();
    }
    case 'launch': launch(B, c, D, F, yw); return done();
    case 'goal': { // the landing place on the roof of the tower
      B.rim('#fff0b0').p(...GOLD).drum(r, r, H, 0.1, S * 2, { nu: 30, v1: 0.3, t: 3, top: [L.asph, '#a8acb8', 0.9] }); B.p(0, '#ffffff', 0.5).disc(r * 0.95, hy + 0.005, S * 2, 1, { ri: r * 0.92 }); B.p(0, '#ffc21c', 0.45, 0, glow(0.8, 0.05)).disc(r * 0.62, hy + 0.006, S * 2, 1, { ri: r * 0.55 });
      B.p(0, '#ffffff', 0.5, 0, glow(0.6, 0)); for (const s of [-1, 1]) B.at(0, 0, 0, yw).at(Math.cos(yw) * s * r * 0.17, hy + 0.007, -Math.sin(yw) * s * r * 0.17, yw).slab(r * 0.09, 0.012, r * 0.6, 0); B.at(0, hy + 0.007, 0, yw).slab(r * 0.34, 0.012, r * 0.09, 0); B.at();
      for (let k = 0; k < 24; k++) { const a = k * TAU / 24; lamp(B, Math.cos(a) * r * 0.985, hy + 0.06, Math.sin(a) * r * 0.985, k % 2 ? '#3aff7a' : '#ffb83a', 0.09, LOOKS.night ? 2 : 0.7, 0.05 + (k % 3) * 0.3); } return done();
    }
    case 'landing': case 'run': longDeck(B, c, D, F); return done();
    case 'hurdle': {
      switch (z) {
        case STREET: B.p(L.planks, '#ffffff', 0.8).slab(w, H, d, 0.04, { t: 1.5, top: [L.flowers, '#ffffff', 0.9] }); B.p(...IRON); for (const s of [-1, 1]) B.at(s * hx * 0.7, 0, 0).slab(0.07, H + 0.01, d + 0.02, 0.005); break;
        case METRO: B.p(L.hazard, '#ffffff', 0.5).slab(w, H, d, 0.05, { t: 1.6 }); B.p(...CHROME); for (const s of [-1, 1]) B.at(s * hx * 0.86, 0, 0).slab(0.12, H + 0.02, d + 0.02, 0.03); break;
        case GARAGE: for (let k = 0; k < 3; k++) { B.p(...RUBB).at((k - 1) * w * 0.32, 0, 0, 0, 0, U).cyl(H * 0.5, H * 0.5, w * 0.3, 0.05, D ? 14 : 9); B.p(0, pick(P, k + V), 0.4).at((k - 1) * w * 0.32, 0, 0, 0, 0, U).cyl(H * 0.26, H * 0.26, w * 0.31, 0.02, 10); } B.p(L.planks, '#d8b080', 0.8).at(0, 0, 0).slab(w, H * 0.96, H * 0.7, 0.03, { t: 1.6 }); break;
        default: B.p(V % 2 ? L.strR : L.strB, '#ffffff', 0.6).slab(w, H, d, 0.05, { t: 1.6 }); B.p(...CHROME); for (const s of [-1, 1]) B.at(s * (hx - 0.08), 0, 0).slab(0.12, H + 0.02, d + 0.03, 0.02);
      }
      return done();
    }
    case 'winder': { // a landing of a scaffold, a step of steel
      const k = c.seg || 0; if (z === BUILD) { B.p(L.planks, k % 2 ? '#ffffff' : '#e8c89a', 0.85).slab(w, H, d, 0.03, { t: 2, u: k * 0.3 }); } else { B.p(L.grate, '#ffffff', 0.5, 0.4).slab(w, H, d, 0.03, { t: 1.6 }); B.p(0, '#ffc21c', 0.5).at(0, hy + 0.004, -hz + 0.09).slab(w * 0.94, 0.008, 0.12, 0); }
      B.p(0, z === BUILD ? '#d8642c' : '#8a929c', 0.45, 0.4); for (const e of [-0.6, 0.6]) B.at(-0.3, -hy - 0.1, e * hz).slab(1.5, 0.18, 0.14, 0.02); B.p(0, lightOf(z), 0.4, 0, glow(2.4, 0.9)).at(hx + 0.01, 0, 0).box(0.03, 0.07, d * 0.6, 0); if (LOOKS.night) B.lamp(0, 0, 0, lightOf(z), 0.8); return done();
    }
    case 'gallery': gallery(B, c, D); return done();
    case 'throw': throwBase(B, c, D, F); return done();
    case 'lift': { // a great fan under a grid
      B.p(...STEEL).drum(r, r, H, 0.05, S, { nu: 4, v1: 0.2, t: 2, top: [L.grate, '#ffffff', 0.45, 0.5] }); neonRing(B, D, r + 0.012, 0, lightOf(z), 0.12, S, glow(2.8, 1.4)); B.p(L.hazard, '#ffffff', 0.5).disc(r * 0.97, hy + 0.006, S, 1, { ri: r * 0.84, t: 1.4 }); if (LOOKS.night) B.lamp(0, 0.3, 0, lightOf(z), 4);
      if (-hy - F > 0.1) { B.p(L.ticks, z === METRO ? '#ffffff' : z === HARBOR ? '#8ac0d0' : '#e8d8b0', 0.5, 0.3).at().lathe([[r * 0.6, F], [r * 0.6, Math.max(F, -hy - 1.2)], [r * 0.96, -hy]], S, { nu: 3, v1: 1.4 }); B.p(...IRON).at(0, F + 0.12, 0).cyl(r * 0.84, r * 0.74, 0.24, 0.03, S); } return done();
    }
    default: B.at(); HOLD.wall = null; return false;
  }
}

function launch(B, c, D, F, yw) {
  const { r, hy } = c, z = c.zone, t = c.tint || 0, S = seg(D, r), H = hy * 2, C = pick(PAL[z], t), o = (a, b = {}) => B.drum(r, r, H, 0.06, S, { nu: 4, v1: 0.14, t: 2.6, top: a, ...b }); let col = '#ffffff';
  switch (z) {
    case PARK: B.p(L.bark, '#ffffff', 0.92); o(t % 2 ? [L.grass, '#ffffff', 0.95] : [L.planks, '#ffffff', 0.8]); if (t % 2 && D) for (let k = 0; k < 9; k++) { const a = k * 2.4, m = r * (0.5 + (k % 3) * 0.17); B.p(0, pick(PAL[PARK], k), 0.7).at(Math.cos(a) * m, hy + 0.02, Math.sin(a) * m).ball(0.07, 0.035, 0.07, 6, 4); } B.at(); col = '#ffd23a'; break;
    case STREET: B.p(0, '#1f4a40', 0.5, 0.2); o([[L.pave, L.mosaic, L.checker][t % 3], '#ffffff', 0.7], { t: 2.2 }); B.p(...GOLD).disc(r * 0.95, hy + 0.004, S, 1, { ri: r * 0.9 }); col = '#e8a83a'; break;
    case METRO: B.p(0, C, 0.4); o([L.tilesM, '#ffffff', 0.35], { t: 2 }); B.p(0, C, 0.4).disc(r * 0.95, hy + 0.004, S, 1, { ri: r * 0.78 }); col = '#1f6ac8'; break;
    case CROSS: B.p(L.hazard, '#ffffff', 0.5); o([L.asph, '#ffffff', 0.9]); B.p(0, '#ffffff', 0.55); for (const k of [-0.62, -0.31, 0, 0.31, 0.62]) { const l = Math.sqrt(1 - k * k) * 0.82, a = yw; B.at(Math.cos(a) * k * r, hy + 0.004, -Math.sin(a) * k * r, a).slab(r * 0.15, 0.008, r * 2 * l * 0.36, 0); } B.at(); col = '#ffc21c'; break;
    case GARAGE: B.p(L.conc, '#ffffff', 0.9); o([L.conc, '#d8dce4', 0.88], { t: 3 }); B.p(0, t % 2 ? '#1f6ad0' : '#ffd23a', 0.55).disc(r * 0.95, hy + 0.004, S, 1, { ri: r * 0.84 }); col = t % 2 ? '#1f6ad0' : '#ffd23a'; break;
    case BUILD: B.p(...IRON); o([t % 2 ? L.planks : L.grate, t % 2 ? '#e8c89a' : '#ffffff', 0.7, t % 2 ? 0 : 0.3], { t: 2 }); B.p(L.hazard, '#ffffff', 0.55).disc(r * 0.98, hy + 0.004, S, 1, { ri: r * 0.84, t: 1.4 }); col = '#ff8a1c'; break;
    case HARBOR: B.p(L.rope, '#ffffff', 0.9); o([L.planks, t % 2 ? '#ffffff' : '#c8d0d0', 0.85]); B.p(L.rope, '#ffffff', 0.9).at(0, hy - 0.05, 0).ring(r * 0.985, 0.07, S, 5, { nu: 9 }); B.at(); col = '#ff6a3a'; break;
    case STADIUM: B.p(0, '#ffffff', 0.5); o([t % 2 ? L.turf : L.track, '#ffffff', 0.88], { t: 2.8 }); B.p(0, '#ffffff', 0.55).disc(r * 0.92, hy + 0.004, S, 1, { ri: r * 0.86 }); break;
    case MUSEUM: B.p(L.marble, '#f0e0c8', 0.35); o([L.marble, t % 2 ? '#ffffff' : '#e8c8b0', 0.3], { t: 3 }); B.p(...GOLD).disc(r * 0.95, hy + 0.004, S, 1, { ri: r * 0.9 }); col = '#d8a83a'; break;
    case AIRPORT: B.p(L.hazard, '#ffffff', 0.5); o([t % 2 ? L.runway : L.ticks, '#ffffff', 0.6], { t: 3 }); if (t % 2) B.p(L.asph, '#ffffff', 0.9).disc(r * 0.98, hy + 0.003, S, 1, { t: 2.6 }); col = t % 2 ? '#ffffff' : '#ffc21c'; break;
    case ROOFS: B.p(L.brick, '#ffffff', 0.9); o([t % 2 ? L.roofg : L.planks, '#ffffff', 0.88]); B.p(0, C, 0.6).disc(r * 0.95, hy + 0.004, S, 1, { ri: r * 0.85 }); col = C; break;
    default: B.p(...GOLD); o([L.ledge, '#ffffff', 0.7]); B.p(0, '#1f7a8a', 0.45).disc(r * 0.93, hy + 0.004, S, 1, { ri: r * 0.83 }); col = '#d8a83a';
  }
  arrowHead(B, r, hy + 0.012, yw, col, glow(1.0, 0)); if (LOOKS.night) neonRing(B, D, r + 0.012, 0, lightOf(z, t), 0.06, S);
  post(B, z, D, F, -hy, 0.5);
}

/** the facade of the highest tower, H high from 0, round its middle: floors of windows between golden ribs */
export function towerFor(B, D, H, coarse = false) {
  const R = TOWER.R, S = coarse ? 28 : 56, n = 5, k = 16; B.at().rim('#ffffff'); B.p(L.fDeco, '#e8f0f4', 0.35, 0.2).rings([[R, 0.02, 1, 0], [R, H, 1, 0]], S, { nu: n, v0: 0, v1: Math.round(H / WINT) });
  for (let j = 0; j < k; j++) { const a = (j / k) * TAU; B.p(0, '#d8b05a', 0.3, 0.7).at(Math.cos(a) * (R + 0.04), H / 2, Math.sin(a) * (R + 0.04), -a).box(0.34, H, 0.36, 0, { noB: 1 }); }
  for (let j = 0; j <= 6; j++) { const y = Math.min(H - 0.3, 0.35 + (j / 6) * (H - 0.6)); B.p(L.ledge, '#ffffff', 0.7).at(0, y, 0).drum(R + 0.3, R + 0.3, 0.6, 0.08, S, { nu: 22, v1: 0.2 }); if (LOOKS.night) neonRing(B, D, R + 0.32, y, lightOf(ZENITH, j), 0.14, S); B.at(); }
}

function gallery(B, c, D) { // the towers one winds up round
  const { r, hy } = c, z = c.zone, H = hy * 2, S = D ? 36 : 18, y0 = -hy, n = Math.max(3, Math.round(H / 3)), h = (H - 0.5) / n;
  if (z === ZENITH) { B.at(0, 0, 0); const R = c.r; B.p(L.ledge, '#ffffff', 0.7).drum(R + 0.02, R + 0.02, 0.4, 0.05, S * 2, { y: hy - 0.2, nu: 22, v1: 0.2, t: 3 }); B.at(); return; } // (the facade is a great thing of its own: CityWorld.js)
  if (z === BUILD) { // the core of a house that is being built: floors, holes for windows, props
    for (let k = 0; k < n; k++) { const y = y0 + k * h; B.p(L.conc, k % 2 ? '#ffffff' : '#e4e0d8', 0.9).at().rings([[r * 0.94, y + 0.3, 1, 0], [r * 0.94, y + h, 1, 0]], S, { nu: 6, v1: 1 }); B.p(L.conc, '#d0ccc4', 0.9).at(0, y + 0.16, 0).drum(r, r, 0.32, 0.03, S, { nu: 8, v1: 0.12, t: 3 }); for (let j = 0; j < (D ? 5 : 3); j++) { const a = j * TAU / (D ? 5 : 3) + k * 0.7; B.p(0, '#2a2622', 0.9).at(Math.cos(a) * r * 0.95, y + h * 0.56, Math.sin(a) * r * 0.95, -a).slab(0.06, h * 0.5, 0.9, 0); B.p(L.planks, '#e0b888', 0.85).at(Math.cos(a) * r * 0.955, y + h * 0.29, Math.sin(a) * r * 0.955, -a).slab(0.12, 0.1, 1.1, 0.01); if (LOOKS.night && j === k % 3) { B.p(0, '#ffb84a', 0.4, 0, 2).at(Math.cos(a) * r * 0.96, y + h * 0.6, Math.sin(a) * r * 0.96, -a).slab(0.06, h * 0.3, 0.6, 0).lamp(0.1, 0, 0, '#ffa03a', 2); } } }
    B.at(); B.rim('#ffe8c8').p(L.hazard, '#ffffff', 0.55).drum(r, r, 0.5, 0.05, S, { y: hy - 0.25, nu: 6, v1: 0.3, t: 2.4, top: [L.conc, '#ffffff', 0.88] }); if (D) for (let k = 0; k < 9; k++) { const a = k * TAU / 9; B.p(0, '#8a5a3a', 0.6, 0.4).at(Math.cos(a) * r * 0.97, hy - 0.02, Math.sin(a) * r * 0.97).cyl(0.025, 0.025, 0.02, 0, 5); }
  } else { // the tower of the airfield: white, red bands, its room of glass on top
    B.p(0, '#f4f6f8', 0.5).at().lathe([[r * 0.98, y0], [r * 0.86, y0 + 1.2], [r * 0.84, hy - 3.6], [r * 0.98, hy - 3.1]], S); for (let k = 1; k < n - 1; k++) { const y = y0 + k * h; if (y > hy - 4.4) break; if (k % 2) B.p(0, '#e8482c', 0.5).at(0, y, 0).cyl(r * 0.865, r * 0.865, h * 0.5, 0.02, S); else for (let j = 0; j < 6; j++) { const a = j * TAU / 6 + k; B.p(0, '#1c3a5a', 0.12, 0.3, LOOKS.night && (j + k) % 3 ? 0 : 0.05).at(Math.cos(a) * r * 0.85, y, Math.sin(a) * r * 0.85, -a).slab(0.08, 1.1, 0.6, 0.03); if (LOOKS.night && (j + k) % 3 === 0) { B.p(0, '#ffe0a0', 0.4, 0, 2).slab(0.1, 0.9, 0.46, 0); } } }
    B.p(0, '#bfe4f4', 0.06, 0.3, glow(0.5, 0.08)).at().rings([[r * 0.98, hy - 3.1, 1, 0], [r * 0.99, hy - 0.7, 1, 0]], S); B.p(...IRON); for (let k = 0; k < 12; k++) { const a = k * TAU / 12; B.at(Math.cos(a) * r * 0.99, hy - 1.9, Math.sin(a) * r * 0.99, -a).box(0.08, 2.4, 0.1, 0); } B.at(); if (LOOKS.night) neonRing(B, D, r * 1.0, hy - 3.05, '#5ab0ff', 0.12, S);
    B.rim('#ffffff').p(0, '#e8482c', 0.45).drum(r, r, 0.7, 0.08, S, { y: hy - 0.35, top: [L.ticks, '#ffffff', 0.5, 0.2], t: 2.4 }); B.p(L.radar, '#ffffff', 0.4, 0, glow(1, 0.3)).disc(r * 0.6, hy + 0.005, S, 1);
  }
  B.at();
}

// ---------------------------------------------------------------- what throws one on: its base stands still, the pad jumps
function throwBase(B, c, D, F) {
  const z = c.zone, { hx, hz, hy } = c, y = -hy - 0.1, h = y - F, P = PAL[z], C = pick(P, 0) === '#ffffff' ? P[1] : pick(P, 0); if (h < 0.1) { B.at(); return; }
  B.rim(RIMC[z]); const top = Math.max(F, y - 0.8);
  if (z === STADIUM) { // the machine that shoots the balls
    ped(B, z, D, { hx: hx * 0.8, hz: hz * 0.8 }, F, top - 0.02, 0.2, 1); if (top - F > 1.4) for (const s of [-1, 1]) { B.p(L.soccer, '#ffffff', 0.4).at(s * (hx * 0.8 + 0.3), F + 0.3, hz * 0.3).ball(0.3, 0.3, 0.3, D ? 12 : 8, 8, { nu: 2 }); }
  } else if (z === CROSS || z === GARAGE || z === BUILD) { // a jack of steel
    B.p(L.hazard, '#ffffff', 0.55).at(0, (F + top) / 2, 0).cyl(0.62, 0.8, top - F, 0.05, D ? 18 : 10, { nu: 2, v1: (top - F) / 1.4 }); B.p(...IRON).at(0, F + 0.12, 0).cyl(1.15, 1.05, 0.24, 0.04, D ? 18 : 10); B.p(...CHROME).at(0, top - 0.04, 0).cyl(0.7, 0.7, 0.1, 0.02, D ? 18 : 10);
  } else ped(B, z, D, { r: 0.72 }, F, top - 0.02, 0.3, 0);
  B.at(); coil(B, D, top - 0.06, y + 0.1, 0.56, C, { m: 0.3 });
}
/** the pad itself (it moves): arrows the way it throws */
export function padFor(B, c, D) {
  const { hx, hz, hy } = c, z = c.zone, C = PAL[z][0] === '#ffffff' ? PAL[z][1] : PAL[z][0]; B.at().shade(1).rim(RIMC[z]).p(0, C, 0.4).slab(hx * 2, hy * 2, hz * 2, 0.08, { top: [L.rubber, '#5a6070', 0.7] }); neonBox(B, hx, hz, 0, lightOf(z), 0.1, glow(2.8, 1.4));
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) B.p(0, k === 2 ? '#ffffff' : lightOf(z), 0.4, 0, glow(1.2 + k * 0.7, 0.5 + k * 0.4)).at(s * hx * 0.3, hy + 0.01, (k - 1) * hz * 0.55, s * 0.72).slab(hx * 0.78, 0.014, 0.17, 0); void D; B.at(); if (LOOKS.night) B.lamp(0, 0.1, 0, lightOf(z), 2.4);
}

// ---------------------------------------------------------------- what moves: each in its own frame (top at hy)
/** how deep the body of what goes along a beam is (the beam lies under it) */
export const BODY = { [STREET]: 1.5, [METRO]: 1.7, [CROSS]: 1.6, [HARBOR]: 1.1, [AIRPORT]: 0.95, [ROOFS]: 1.4 };
const windows = (B, D, hx, hz, y, h, C, n = 3) => { sides(B, hx, hz, y, (w) => { const m = w > hz * 0.99 && hz > hx ? n : w < hz * 0.99 && hz > hx ? 2 : n; for (let k = 0; k < m; k++) { const x = ((k + 0.5) / m - 0.5) * w * 1.84, W = (w * 1.84) / m - 0.14; B.p(0, '#16283a', 0.1, 0.3, 0.04).quad([x - W / 2, -h / 2, 0], [x + W / 2, -h / 2, 0], [x + W / 2, h / 2, 0], [x - W / 2, h / 2, 0]); if (LOOKS.night) B.p(0, '#ffe2a0', 0.4, 0, 1.5).quad([x - W / 2 + 0.03, -h / 2 + 0.03, 0.006], [x + W / 2 - 0.03, -h / 2 + 0.03, 0.006], [x + W / 2 - 0.03, h / 2 - 0.03, 0.006], [x - W / 2 + 0.03, h / 2 - 0.03, 0.006]); } }, 0.008); void C; };
const heads = (B, z1, y, x, back = true) => { for (const s of [-1, 1]) { B.p(0, '#fff6d8', 0.3, 0, glow(3, 1.2)).at(s * x, y, z1).ball(0.13, 0.13, 0.06, 9, 6); if (LOOKS.night) B.lamp(0, 0, 0.1, '#fff0c0', 1.8); if (back) { B.p(0, '#ff3a2a', 0.3, 0, glow(2.4, 0.8)).at(s * x, y, -z1).ball(0.1, 0.1, 0.05, 8, 5); } } B.at(); };
export function moverFor(B, c, D, yw = 0, e = null) {
  const { hx = 1, hz = 1, hy, r = 1 } = c, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2, t = c.tint || 0, P = PAL[z], C = pick(P, t), y = -hy; void yw; void e; void r;
  B.at().shade(1).rim(RIMC[z]);
  switch (c.type) {
    case 'ferry': { // what goes along its beam: a tram, a train of the underground, a bus, a boat, a tug with cases, a cabin
      const h = BODY[z] || 1.4, Y = y - h / 2;
      if (z === HARBOR) { B.p(L.planks, '#ffffff', 0.8).slab(w, H, d, 0.03, { t: 2.2 }); B.p(0, '#e8443a', 0.45).at(0, y - 0.3, 0).facets([[hx * 1.0, -0.62], [hx * 1.36, 0.28]], 4, { t: 2 }); B.p(0, '#ffffff', 0.45).at(0, y - 0.12, 0).slab(w * 1.02, 0.24, d * 1.04, 0.08); B.p(0, '#e8443a', 0.45).at(0, y - 0.42, hz * 0.96, 0, U).cyl(hx * 0.86, hx * 0.2, 0.9, 0.05, D ? 14 : 8); B.p(L.rope, '#ffffff', 0.9); for (const s of [-1, 1]) for (const k of [-0.6, 0, 0.6]) B.at(s * (hx + 0.06), y - 0.3, k * hz, 0, 0, U).ring(0.2, 0.07, D ? 12 : 8, 5); }
      else if (z === AIRPORT) { B.p(L.ticks, '#ffffff', 0.45, 0.2).slab(w, H, d, 0.03, { t: 2 }); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) B.p(L.case, pick(['#e8482c', '#1f5ac8', '#2f9a6a', '#ffc21c', '#5a6070', '#e88ac0'], k * 2 + s), 0.45).at(s * hx * 0.48, y - 0.3, (k - 1) * d * 0.31).slab(hx * 0.9, 0.56, d * 0.29, 0.06, { t: 1.5 }); B.p(0, '#ffc21c', 0.4, 0.1).at(0, y - 0.7, 0).slab(w * 1.02, 0.24, d * 1.04, 0.06); }
      else {
        const col = { [STREET]: '#c83a2c', [METRO]: '#d8dce2', [CROSS]: '#e8a01c', [ROOFS]: '#2aa0a8' }[z], c2 = { [STREET]: '#f4ead0', [METRO]: '#d8242c', [CROSS]: '#1f6ad0', [ROOFS]: '#ffd25a' }[z];
        B.p(...(z === METRO ? [L.grate, '#e8ecf0', 0.5, 0.3] : [L.planks, z === ROOFS ? '#ffffff' : '#e8d8b8', 0.75])).slab(w, H, d, 0.03, { t: 2 }); B.rim('#ffffff').p(0, col, 0.28, z === METRO ? 0.5 : 0.15).at(0, Y, 0).slab(w * 0.97, h, d * 0.98, 0.14); B.p(0, c2, 0.4).at(0, Y - h * 0.3, 0).slab(w * 0.985, h * 0.16, d * 0.99, 0.13); B.at(); windows(B, D, hx * 0.97, hz * 0.98, Y + h * 0.13, h * 0.42, col); if (z !== ROOFS) heads(B, hz * 0.98, Y - h * 0.3, hx * 0.62);
        if (z === METRO || z === STREET) { B.p(0, c2, 0.4); for (const s of [-1, 1]) { B.at(s * (hx * 0.97 + 0.006), Y - h * 0.02, 0, s * U); } B.at(); }
      }
      B.p(...DARK).at(0, y - h - 0.02, 0).slab(w * 0.6, 0.32, d * 0.8, 0.04); for (const s of [-1, 1]) for (const k of [-0.6, 0.6]) B.p(...IRON).at(s * 0.3, y - h - 0.16, k * hz, 0, 0, U).cyl(0.17, 0.17, 0.12, 0.02, D ? 12 : 7); if (LOOKS.night) neonBox(B.at(), hx + 0.004, hz + 0.004, 0, lightOf(z), 0.07); B.at(); return true;
    }
    case 'elev': { // the platform of a lift: of glass, of cars, of the site
      B.p(...(z === GARAGE ? [L.grate, '#ffffff', 0.5, 0.4] : deck(z))).slab(w, H, d, 0.04, { t: z === GARAGE ? 1.8 : DECK[z][4] }); B.p(...edge(z)).at(0, y - 0.12, 0).slab(w * 0.97, 0.24, d * 0.97, 0.04, { t: 1.6 }); B.p(...IRON).at(0, y - 0.32, 0).slab(w * 0.6, 0.18, d * 0.6, 0.04); for (const s of [-1, 1]) B.at(s * (hx + 0.1), 0, 0).slab(0.24, 0.42, 0.46, 0.04); B.at(); neonBox(B, hx + 0.004, hz + 0.004, 0, lightOf(z), 0.08, glow(2.8, 1.2)); return true;
    }
    case 'wheel': { // a cabin: one stands on its roof
      const K = Math.round((c.phase || 0) * 9) + t, col = pick(['#e8302c', '#1f6ad0', '#ffc21c', '#2f9a6a', '#ff7a2c', '#f0f2f4', '#7a5ae0', '#2ab0c8', '#e85a9a'], K);
      if (z === GARAGE) { // (a car on its pallet)
        B.p(L.grate, '#ffffff', 0.5, 0.4).slab(w, H, d, 0.02, { t: 1.4 }); B.rim('#ffffff').p(0, col, 0.2, 0.2).at(0, y - 0.42, 0).slab(w * 0.94, 0.32, d * 0.82, 0.1); B.at(-0.06, y - 0.17, 0).slab(w * 0.54, 0.34, d * 0.72, 0.1); B.p(0, '#16283a', 0.1, 0.3).at(-0.06, y - 0.15, 0).slab(w * 0.555, 0.2, d * 0.66, 0.08); for (const s of [-1, 1]) for (const k of [-1, 1]) B.p(...RUBB).at(s * w * 0.29, y - 0.58, k * d * 0.35, 0, U).cyl(0.16, 0.16, 0.12, 0.03, D ? 12 : 7); for (const k of [-1, 1]) B.p(0, '#fff6d8', 0.3, 0, glow(3, 1)).at(w * 0.47, y - 0.4, k * d * 0.26).ball(0.04, 0.07, 0.08, 7, 5);
      } else { // (a small plane)
        B.p(L.ticks, '#ffffff', 0.45, 0.2).slab(w, H, d, 0.03, { t: 1.6 }); B.p(0, col, 0.45).at(0, 0, 0).slab(w + 0.02, 0.06, d + 0.02, 0.01); B.rim('#ffffff').p(0, '#f4f6f8', 0.3, 0.1).at(0, y - 0.36, 0, 0, 0, U).ball(0.34, 0.95, 0.32, D ? 14 : 8, 9); B.p(0, col, 0.35).at(0.1, y - 0.4, 0).slab(0.42, 0.06, d * 0.98, 0.02); B.at(-0.78, y - 0.26, 0, 0, 0, 0.3).slab(0.28, 0.42, 0.06, 0.02); B.at(-0.76, y - 0.36, 0).slab(0.22, 0.05, 0.72, 0.02); B.p(0, '#16283a', 0.1, 0.3).at(0.66, y - 0.26, 0).ball(0.16, 0.1, 0.2, 9, 6); for (const k of [-1, 1]) for (let j = 0; j < 4; j++) B.p(0, LOOKS.night ? '#ffe2a0' : '#16283a', 0.2, 0, LOOKS.night ? 1.6 : 0).at(0.36 - j * 0.24, y - 0.32, k * 0.31).ball(0.05, 0.05, 0.03, 6, 4);
      }
      B.p(...IRON).at(0, -0.2, hz - 0.02).slab(0.34, 0.26, 0.24, 0.03); B.at(); if (LOOKS.night) { neonBox(B, hx + 0.004, hz + 0.004, 0, lightOf(z, K), 0.06); B.lamp(0, -0.3, 0, '#ffe0a0', 2); } return true;
    }
    case 'plate': plate(B, c, D, yw); return true;
    case 'bridge': {
      const k = c.seg || 0; B.p(...(z === MUSEUM ? [L.planks, k % 2 ? '#a8683c' : '#8a5230', 0.55] : z === BUILD ? [k % 3 ? L.planks : L.grate, k % 3 ? '#e8c89a' : '#ffffff', 0.7] : z === CROSS ? [L.steel, k % 2 ? '#ffc21c' : '#3a3e48', 0.5, 0.2] : z === ROOFS ? [L.planks, k % 2 ? '#e8683a' : '#ffffff', 0.8] : [L.planks, k % 2 ? '#ffffff' : '#d8b890', 0.82])).slab(w, H, d, 0.03, { t: 1.6, v: k * 0.31 }); B.at(); if (LOOKS.night && k % 2 === 0) { for (const s of [-1, 1]) B.p(0, lightOf(z), 0.4, 0, 2.4).at(s * (hx + 0.006), 0, 0).box(0.012, 0.05, d * 0.7, 0); } B.at(); return true;
    }
    case 'page': { // the deck at the end of a long arm
      B.p(...deck(z)).slab(w, H, d, 0.05, { t: DECK[z][4] }); B.p(...edge(z)).at(0, y - 0.14, 0).slab(w * 1.0, 0.28, d * 1.0, 0.05, { t: 1.6 }); neonBox(B, hx + 0.004, hz + 0.004, 0, lightOf(z), 0.08, glow(2.8, 1.2)); B.p(...IRON).at(0, y - 0.42, 0, 0, 0, U).cyl(0.28, 0.28, 0.8, 0.05, D ? 14 : 8); B.at(); return true;
    }
    case 'ship': ship(B, c, D); return true;
    case 'disc': disc(B, c, D); return true;
    case 'car': { // it runs on its rails; one stands on it as on a sleigh
      const a = z === METRO ? '#d8242c' : z === CROSS ? '#ffc21c' : z === BUILD ? '#4a9a5a' : '#ffffff', cut = z === BUILD; B.p(...(cut ? [L.planks, '#e8c89a', 0.8] : [L.rubber, '#8a90a0', 0.8])).slab(w, H, d, 0.03, { t: 1.8 });
      if (cut) { B.rim('#ffffff').p(0, a, 0.45, 0.2).at(0, y - 0.3, 0).facets([[hx * 0.9, -0.42], [hx * 1.38, 0.3]], 4, { t: 2 }); B.p(L.hazard, '#ffffff', 0.5).at(0, y - 0.02, 0).slab(w * 0.99, 0.12, d * 0.99, 0.02, { t: 1.4 }); }
      else { B.rim('#ffffff').p(0, a, 0.22, 0.2).at(0, y - 0.26, 0).slab(w * 1.0, 0.5, d * 1.0, 0.16); B.at(0, y - 0.28, hz * 0.94, 0, U).cyl(hx * 0.84, hx * 0.44, 0.6, 0.1, D ? 14 : 8); if (z === CROSS) { B.p(L.taxi, '#ffffff', 0.4); for (const s of [-1, 1]) { B.at(s * (hx + 0.006), y - 0.26, 0, s * U); pic(B, d * 0.86, 0.24, [0, 0, 4, 0.5]); } } else { B.p(0, z === METRO ? '#ffffff' : '#1f5ac8', 0.4).at(0, y - 0.3, 0).slab(w * 1.012, 0.13, d * 0.96, 0.03); } heads(B, hz * 0.94 + 0.31, y - 0.2, hx * 0.3, false); } if (LOOKS.night) neonBox(B, hx + 0.006, hz * 0.96, y - 0.48, lightOf(z), 0.07); B.at(); return true;
    }
    case 'fold': fold(B, c, D); return true;
    default: return false;
  }
}

const HULL = shape('M-190 70 C-170 0 -120 -52 -40 -60 L40 -60 C120 -52 170 0 190 70 C170 62 150 40 132 20 L-132 20 C-150 40 -170 62 -190 70 Z', 6);
function ship(B, c, D) { // the great swing: a swan boat, a skip of the site, a boat of the harbour, the barge of a pharaoh
  const { hx, hz, hy } = c, z = c.zone, y = -hy, C = { [PARK]: '#ffffff', [BUILD]: '#ffb81c', [HARBOR]: '#1f6a9a', [MUSEUM]: '#d8a83a' }[z] || '#1f6a9a', c2 = { [PARK]: '#e8443c', [BUILD]: '#2a2e36', [HARBOR]: '#ffffff', [MUSEUM]: '#1f5a8a' }[z] || '#ffffff', lit = lightOf(z);
  B.rim('#fff0c8').p(z === BUILD ? L.grate : L.planks, z === MUSEUM ? '#e8c890' : '#ffffff', 0.7).slab(hx * 2, hy * 2, hz * 2, 0.05, { t: 2.4 });
  if (z === BUILD) { B.p(0, C, 0.45, 0.2).at(0, y - 0.5, 0).facets([[hx * 0.94, -0.6], [hx * 1.4, 0.54]], 4, { t: 2 }); for (const e of [-1, 1]) B.at(0, y - 0.42, e * (hz + 0.2), 0, e * 0.35).slab(hx * 1.9, 1.0, 0.16, 0.03); B.p(L.hazard, '#ffffff', 0.5); for (const s of [-1, 1]) B.at(s * (hx + 0.08), y - 0.02, 0).slab(0.16, 0.2, hz * 2.1, 0.02, { t: 1.4 }); }
  else {
    for (const s of [-1, 1]) { B.p(z === MUSEUM ? 0 : L.planks, C, 0.45, z === MUSEUM ? 0.5 : 0).at(s * (hx + 0.1), y - 0.02, 0, U).cut(HULL, 0.0172, 0.013, 0.2, { t: 2.4 }); B.p(0, c2, 0.45).at(s * (hx + 0.1), y + 0.1, 0).slab(0.3, 0.14, hz * 2.2, 0.05); }
    B.p(z === MUSEUM ? 0 : L.planks, C, 0.45).at(0, y - 0.5, 0).slab(hx * 2, 0.7, hz * 1.9, 0.1, { t: 2.4 }); for (const e of [-1, 1]) B.at(0, y - 0.06, e * (hz + 0.7), 0, -e * 0.62).slab(hx * 1.9, 0.12, 1.7, 0.03, { t: 2 });
    if (z === PARK) { B.p(0, '#ffffff', 0.4).at().tube([[0, y + 0.3, 3.1], [0, y + 1.0, 3.6], [0, y + 1.7, 3.3], [0, y + 1.9, 3.0]], (q) => 0.26 - 0.1 * q, D ? 9 : 6); B.at(0, y + 1.9, 3.1).ball(0.24, 0.2, 0.3, 10, 7); B.p(0, '#ff8a2c', 0.4).at(0, y + 1.86, 3.46).ball(0.1, 0.07, 0.2, 8, 5); B.p(0, '#ffffff', 0.4).at(0, y + 0.5, -3.3, 0, -0.6).ball(0.5, 0.2, 0.6, 10, 6); }
    else if (z === MUSEUM) { for (const e of [-1, 1]) { B.p(...GOLD).at().tube([[0, y + 0.3, e * 3.1], [0, y + 1.1, e * 3.45], [0, y + 1.7, e * 3.2]], (q) => 0.24 - 0.1 * q, D ? 8 : 5); B.p(0, '#1f7a8a', 0.4).at(0, y + 1.8, e * 3.15, 0, e * 0.5).cut(FLOWER, 0.4, 0.4, 0.14); } }
    else { for (const e of [-1, 1]) { B.p(...CHROME).at().tube([[-0.5, y + 0.4, e * 2.9], [-0.4, y + 0.9, e * 3.2], [0.4, y + 0.9, e * 3.2], [0.5, y + 0.4, e * 2.9]], 0.05, 6); } B.p(0, '#ff6a3a', 0.45); for (const s of [-1, 1]) B.at(s * (hx + 0.26), y - 0.2, 0.9, U).ring(0.32, 0.09, D ? 16 : 9, 6); }
  }
  for (const s of [-1, 1]) { B.p(...CHROME).at(s * (hx - 0.06), hy + 1.3, 0).cyl(0.07, 0.07, 2.6, 0.02, 8); lamp(B, s * (hx - 0.06), hy + 2.68, 0, lit, 0.14, LOOKS.night ? 1.8 : 0.5); B.p(...CHROME).at().tube([[s * (hx - 0.06), y - 0.1, 0], [s * (hx + 0.62), y - 0.1, 0]], 0.1, 6); }
  if (LOOKS.night) for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const zz = (k - 4) * 0.62; B.p(0, lightOf(z, k), 0.4, 0, 2.6).at(s * (hx + 0.24), y - 0.02 + Math.max(0, Math.abs(zz) - 1.7) * 0.42, zz).ball(0.07, 0.07, 0.07, 6, 4); if (D && k % 2 === 0) B.lamp(0, 0, 0, lightOf(z, k), 0.9, 0.05 + (k % 3) * 0.3); }
  B.at();
}

function disc(B, c, D) { // a turning floor, a column in its middle and figures to go round
  const { r, hy } = c, z = c.zone, S = D ? 44 : 22, A = c.att, col = A[0], fig = A.slice(1), y = hy;
  B.rim('#ffffff').p(...(z === PARK ? [L.strR, '#ffffff', 0.5] : z === STADIUM ? [0, '#ffffff', 0.45] : z === MUSEUM ? GOLD : [L.hazard, '#ffffff', 0.5])).drum(r, r, hy * 2, 0.07, S, { nu: 12, v1: 0.16, t: 3.2, top: z === PARK ? [L.planks, '#ffffff', 0.7] : z === STADIUM ? [L.track, '#ffffff', 0.85] : z === MUSEUM ? [L.marble, '#ffffff', 0.3] : [L.belt, '#ffffff', 0.7] });
  B.p(0, z === MUSEUM ? '#1f3a6a' : z === STADIUM ? '#ffffff' : z === PARK ? '#ffc21c' : '#ffc21c', 0.45).disc(r * 0.97, hy + 0.005, S, 1, { ri: r * 0.92 }); B.disc(r * 0.34, hy + 0.005, S, 1, { ri: r * 0.3 }); bulbRing(B, D, r + 0.012, 0, { S, h: 0.2 }); const h = col.y1 - hy;
  B.p(...(z === PARK ? [L.strR, '#ffffff', 0.5] : z === STADIUM ? [L.strB, '#ffffff', 0.5] : z === MUSEUM ? [L.marble, '#ffffff', 0.3] : [L.ticks, '#ffffff', 0.4, 0.2])).at(0, y + h / 2, 0).cyl(col.r, col.r, h, 0, D ? 18 : 10, { nu: 2, v1: 1, noB: 1 }); B.p(...GOLD); for (const e of [0.12, h - 0.1]) B.at(0, y + e, 0).cyl(col.r * 1.1, col.r * 1.1, 0.24, 0.05, D ? 18 : 10); B.at();
  if (z === MUSEUM) { B.p(0, '#ffb83a', 0.4, 0, glow(2, 1.1)).at(0, y + h + 0.6, 0).ball(0.7, 0.7, 0.7, D ? 18 : 10, 9); B.lamp(0, 0, 0, '#ffc060', LOOKS.night ? 4 : 2); }
  else if (z === AIRPORT) { B.p(...DARK).at(0, y + h + 0.36, 0).slab(1.9, 0.8, 1.9, 0.05); B.p(L.depart, '#ffffff', 0.4, 0, 1.4); sides(B, 0.95, 0.95, y + h + 0.36, () => pic(B, 1.8, 0.7)); }
  else { B.p(z === STADIUM ? L.strB : L.strR, '#ffffff', 0.6).at(0, y + h, 0).lathe([[1.75, 0], [1.8, 0.12], [0.8, 0.62], [0.08, 1.1]], D ? 20 : 11, { nu: 3 }).disc(1.75, 0, D ? 20 : 11, -1); B.p(...GOLD).at(0, y + h + 1.2, 0).ball(0.16, 0.22, 0.16, 8, 6); }
  fig.forEach((q, k) => { const Hq = q.y1 - q.y0, a = Math.atan2(q.x, q.z), cs = Math.cos(a + U), sn = Math.sin(a + U), C = pick(PAL[z], k), put = (dx, dy, dz, ...e) => B.at(q.x + cs * dx + sn * dz, y + dy, q.z - sn * dx + cs * dz, a + U, ...e);
    if (z === PARK) { // a swan one could ride
      B.p(...GOLD); put(0, Hq * 0.75, 0).cyl(0.045, 0.045, Hq * 1.5, 0, 6); const W = k % 2 ? '#ffffff' : pick(['#ffd8e4', '#d8ecff', '#fff0c0'], k); B.p(0, W, 0.4); put(0, Hq * 0.42, 0).ball(0.28, 0.24, 0.46, D ? 12 : 8, 7); put(0, Hq * 0.66, 0.4, 0.3).cyl(0.08, 0.1, 0.5, 0.02, 8); put(0, Hq * 0.86, 0.46).ball(0.12, 0.11, 0.15, 8, 6); B.p(0, '#ff8a2c', 0.4); put(0, Hq * 0.84, 0.64).ball(0.05, 0.04, 0.1, 6, 4); B.p(0, W, 0.4); for (const s of [-1, 1]) put(s * 0.26, Hq * 0.5, -0.08, 0.3).ball(0.05, 0.2, 0.36, 8, 5); }
    else if (z === STADIUM) { B.p(L.marble, '#ffffff', 0.4); put(0, Hq * 0.18, 0).cyl(0.28, 0.32, Hq * 0.36, 0.03, 12); B.p(0, k % 3 === 1 ? '#c8ccd4' : k % 3 === 2 ? '#c87a4a' : '#ffc84a', 0.25, 0.8); put(0, Hq * 0.36, 0).lathe([[0.16, 0], [0.06, Hq * 0.12], [0.08, Hq * 0.2], [0.28, Hq * 0.4], [0.3, Hq * 0.58]], D ? 14 : 8).disc(0.3, Hq * 0.58, D ? 14 : 8, 1); for (const s of [-1, 1]) put(s * 0.3, Hq * 0.78, 0).ring(0.1, 0.025, 10, 4); }
    else if (z === MUSEUM) { const R = [0.2, 0.26, 0.28, 0.22, 0.36, 0.32, 0.26][k % 7], c1 = ['#b8a090', '#f0c878', '#3a8ad8', '#d8583a', '#e0b080', '#e8d090', '#7ac8d8'][k % 7]; B.p(...GOLD); put(0, Hq * 0.32, 0).cyl(0.04, 0.05, Hq * 0.64, 0, 7); put(0, 0.05, 0).cyl(0.22, 0.26, 0.1, 0.02, 12); B.p(k % 7 === 2 ? L.globe : 0, k % 7 === 2 ? '#ffffff' : c1, 0.5); put(0, Hq * 0.64 + R * 0.9, 0).ball(R, R, R, D ? 16 : 9, 9); if (k % 7 === 5) { B.p(0, '#f8e8c0', 0.5); put(0, Hq * 0.64 + R * 0.9, 0, 0.3).cyl(R * 1.6, R * 1.6, 0.02, 0, D ? 20 : 12); } }
    else { B.p(L.case, C === '#ffffff' ? '#e88ac0' : C, 0.45); put(0, Hq * 0.44, 0, 0, (k % 2 ? 1 : -1) * 0.05).slab(0.34, Hq * 0.76, 0.62, 0.08, { t: 1.3 }); B.p(...DARK); put(0, Hq * 0.86, 0).slab(0.08, 0.1, 0.26, 0.02); B.p(...RUBB); for (const e of [-1, 1]) put(0, 0.05, e * 0.2).cyl(0.06, 0.06, 0.3, 0, 7); }
  });
  B.at(); post(B, z, D, low(c), -hy, 0.9); if (low(c) < -hy - 0.8) { B.p(...IRON).at(0, -hy - 0.24, 0).cyl(r * 0.8, r * 0.36, 0.44, 0.04, S); B.at(); }
}

// one of a line that goes by: a cake on its plate, a step of the escalator, a road sign, a tyre, a lifebuoy
function plate(B, c, D, yw) {
  const { r, hy } = c, z = c.zone, t = c.tint || 0, S = seg(D, r), y = -hy, H = hy * 2, k = t % 3; B.p(...IRON).at(0, y - 0.45, 0).cyl(0.1, 0.1, 0.9, 0, 7);
  B.at(); switch (z) {
    case STREET: B.p(0, '#ffffff', 0.25).lathe([[r * 0.5, y - 0.12], [r * 0.98, hy - 0.08], [r, hy - 0.03], [r * 0.96, hy]], S).disc(r * 0.5, y - 0.12, S, -1); B.p([L.cake, L.pizza, L.cake][k], ['#ffffff', '#ffffff', '#ffc8d8'][k], 0.6).disc(r * 0.965, hy, S, 1, { ...(k === 1 ? {} : { t: 1.8 }) }); B.p(0, ['#e85a7a', '#d8a83a', '#7a4a2a'][k], 0.5).disc(r * 0.965, hy + 0.003, S, 1, { ri: r * 0.86 }); break;
    case METRO: B.p(L.escst, '#ffffff', 0.5, 0.4).drum(r, r, H, 0.03, S, { nu: 6, v1: 0.2, t: 1.8 }); B.p(0, '#ffc21c', 0.45).disc(r * 0.98, hy + 0.004, S, 1, { ri: r * 0.88 }); B.p(...STEEL).at(0, y - 0.18, 0).cyl(r * 0.7, r * 0.4, 0.3, 0.03, S); break;
    case CROSS: B.rim('#ffffff').p(0, '#dfe3e8', 0.4, 0.4).drum(r, r, H, 0.03, S); B.p(L.road, '#ffffff', 0.5).at(0, 0, 0, yw).disc(r * 0.96, hy + 0.003, S, 1, { f: part((t * 5 + 1) % 16, 4, 4, 0.02) }); break;
    case GARAGE: B.p(0, '#26282e', 0.88).lathe([[r * 0.8, y - 0.24], [r, y - 0.12], [r, hy - 0.05], [r * 0.93, hy]], S).disc(r * 0.8, y - 0.24, S, -1); B.p(L.tyre, '#ffffff', 0.85).disc(r * 0.93, hy, S, 1); B.p(...CHROME).disc(r * 0.46, hy + 0.004, S, 1); B.p(0, pick(PAL[GARAGE], t), 0.45).disc(r * 0.2, hy + 0.008, 12, 1); break;
    default: { B.p(0, '#ffffff', 0.35).at(0, hy - 0.16, 0).ring(r - 0.16, 0.16, S, 7); B.p(0, ['#e8342c', '#ff7a2c', '#1f7a9a'][k], 0.35).at(); for (let j = 0; j < 4; j++) { const a = j * U; B.tube(Array.from({ length: 5 }, (_, i) => [Math.cos(a + i * 0.16) * (r - 0.16), hy - 0.16, Math.sin(a + i * 0.16) * (r - 0.16)]), 0.17, 7, { open: true }); } B.p(L.planks, '#ffffff', 0.8).at().disc(r - 0.18, hy - 0.03, S, 1, { t: 1.8 }); B.p(0, '#8a6a4a', 0.8).disc(r - 0.18, y - 0.05, S, -1); }
  }
  if (LOOKS.night) neonRing(B.at(), D, r + 0.012, z === METRO || z === CROSS ? 0 : -0.02, lightOf(z, t), 0.05, S); B.at();
}

/** what falls over and is a bridge then: flat here; its foot at -hz, its top at hz */
function fold(B, c, D) {
  const { hx, hz, hy } = c, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2; B.rim(RIMC[z]);
  if (z === MUSEUM) { // the great stele of an obelisk: pictures cut into it, a tip of gold
    B.p(L.glyph, '#ffffff', 0.6).slab(w, H, d, 0.04, { t: 2.9 }); B.p(...GOLD); for (const s of [-1, 1]) B.at(s * (hx - 0.05), hy * 0.2, 0).slab(0.14, H, d * 0.99, 0.02); B.at(0, 0, hz - 0.3).slab(w + 0.02, H + 0.02, 0.6, 0.04); B.at(0, 0, -hz + 0.3).slab(w + 0.02, H + 0.02, 0.6, 0.04);
  } else if (z === BUILD) { // a wall of boards and beams for the concrete
    for (let k = 0; k < 6; k++) B.p(L.planks, k % 2 ? '#ffe0a8' : '#e0b878', 0.85).at((k - 2.5) * w / 6, 0, 0).slab(w / 6 - 0.03, H, d, 0.02, { t: 2.4, u: k * 0.3 }); B.p(0, '#ff8a1c', 0.5, 0.2); for (let k = 0; k < 5; k++) B.at(0, -hy - 0.08, (k - 2) * d * 0.23).slab(w + 0.04, 0.16, 0.2, 0.02); for (const s of [-1, 1]) B.at(s * hx * 0.66, -hy - 0.2, 0).slab(0.16, 0.12, d * 0.98, 0.02); B.p(L.hazard, '#ffffff', 0.5); for (const e of [-1, 1]) B.at(0, hy + 0.004, e * (hz - 0.16)).slab(w * 0.98, 0.012, 0.24, 0, { t: 1.4 });
  } else { // a ramp of the car park
    B.p(L.conc, '#ffffff', 0.88).slab(w, H, d, 0.04, { t: 3 }); B.p(0, '#ffd23a', 0.55); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) B.at(s * hx * 0.26, hy + 0.005, (k - 2) * d * 0.19, s * 0.9).slab(hx * 0.62, 0.01, 0.2, 0); B.p(L.hazard, '#ffffff', 0.5); for (const s of [-1, 1]) B.at(s * (hx - 0.09), hy + 0.004, 0).slab(0.18, 0.02, d, 0, { t: 1.4 }); B.p(...IRON); for (const s of [-1, 1]) B.at(s * hx * 0.7, -hy - 0.09, 0).slab(0.2, 0.18, d * 0.98, 0.02);
  }
  B.at(); edgeLights(B, D, z, hx, hz);
}

/** what is left of a lit step while it is out: its dark frame */
export function ghostFor(B, c) {
  const C = LOOKS.night ? '#5a5a78' : '#6a707c', y = c.hy - 0.05; B.at().rim('#c8ccd8').p(0, C, 0.6, 0, glow(0.25, 0.1));
  if (c.shape === 'cyl') B.at(0, y, 0).ring(c.r - 0.03, 0.03, 28, 4); else for (const s of [-1, 1]) { B.at(s * (c.hx - 0.02), y, 0).box(0.05, 0.05, c.hz * 2, 0); B.at(0, y, s * (c.hz - 0.02)).box(c.hx * 2, 0.05, 0.05, 0); }
  const F = low(c); holdOf(c); B.at(); post(B, c.zone, true, F, y - 0.35, 0.3); HOLD.wall = null; B.p(...IRON).at(0, y - 0.3, 0).cyl(0.3, 0.12, 0.12, 0.02, 9); B.at();
}

// ---------------------------------------------------------------- long arms, wheels, cars
/** a beam of lattice along y, from 0 to R, w wide */
function lattice(B, D, R, w, col, x = 0) {
  const n = Math.max(3, Math.round(R / (w * 1.5))); B.p(0, col, 0.45, 0.3); for (const s of [-1, 1]) for (const f of [-1, 1]) B.at(x + s * w / 2, R / 2, f * w / 2).box(0.09, R, 0.09, 0); for (let k = 0; k <= n; k++) { const y = (k / n) * R; for (const s of [-1, 1]) { B.at(x + s * w / 2, y, 0).box(0.05, 0.05, w, 0); B.at(x, y, s * w / 2).box(w, 0.05, 0.05, 0); if (k < n) { const y2 = ((k + 1) / n) * R, e = k % 2 ? 1 : -1; B.at().tube([[x + s * w / 2, y, -e * w / 2], [x + s * w / 2, y2, e * w / 2]], 0.028, 3, { open: true }); if (D) B.tube([[x - e * w / 2, y, s * w / 2], [x + e * w / 2, y2, s * w / 2]], 0.028, 3, { open: true }); } } } B.at();
}
/** the arm of a deck that swings over (its axle at 0, the deck R up) or of the boat (two arms, on both sides of it) */
export function armFor(B, t, c, D) {
  const R = t.R, z = t.zone; B.at().rim('#ffffff');
  if (t.under) { // (the boat hangs between them)
    const x = c.hx + 0.62, col = { [PARK]: '#e8443c', [BUILD]: '#ff8a1c', [HARBOR]: '#1f7a9a', [MUSEUM]: '#d8a83a' }[z] || '#c8ccd2'; for (const s of [-1, 1]) { if (z === BUILD || z === HARBOR) lattice(B, D, R, 0.36, col, s * x); else B.p(z === PARK ? L.strR : 0, z === PARK ? '#ffffff' : col, 0.4, z === MUSEUM ? 0.7 : 0).at(s * x, R / 2, 0).slab(0.2, R, 0.36, 0.04, { t: 1.6 }); B.p(...GOLD).at(s * x, 0, 0, 0, 0, U).cyl(0.5, 0.5, 0.3, 0.05, D ? 18 : 10); B.p(0, col, 0.4).at(s * (x + 0.16), 0, 0, U).cut(STAR8, 0.34, 0.34, 0.06); if (LOOKS.night) for (let k = 1; k < 9; k++) { B.p(0, lightOf(z, k), 0.4, 0, 2.6).at(s * (x + 0.2), (k / 9) * R, 0).ball(0.07, 0.07, 0.07, 6, 4); B.lamp(0, 0, 0, lightOf(z, k), 1.0, 0.05 + (k % 3) * 0.3); } }
    B.p(...IRON).at(0, 0, 0, 0, 0, U).cyl(0.2, 0.2, t.w * 2 + 0.3, 0.03, 10); B.at(); return;
  }
  if (z === CROSS) { const n = Math.round((R - 0.6) / 0.9); for (let k = 0; k < n; k++) B.p(0, k % 2 ? '#ffffff' : '#e8302c', 0.45).at(0, 0.2 + (k + 0.5) * (R - 0.6) / n, 0).slab(0.34, (R - 0.6) / n, 0.5, 0); } // the boom of a barrier
  else if (z === MUSEUM) { B.p(...GOLD).at(0, R / 2 - 0.2, 0).cyl(0.16, 0.16, R - 0.5, 0, D ? 12 : 7); for (let k = 1; k < 4; k++) B.at(0, k * R / 4.4, 0).cyl(0.24, 0.24, 0.16, 0.03, D ? 12 : 7); } // a pendulum on its head
  else lattice(B, D, R - 0.5, 0.62, z === BUILD ? '#ffb81c' : '#d8482c');
  B.p(...(z === CROSS ? [L.hazard, '#ffffff', 0.5] : z === MUSEUM ? GOLD : z === BUILD ? [L.conc, '#ffffff', 0.9] : DARK)).at(0, -1.5, 0); if (z === MUSEUM) { B.at(0, -0.6, 0).cyl(0.14, 0.14, 1.4, 0, 9); B.at(0, -1.7, 0, 0, U).cyl(0.7, 0.7, 0.24, 0.08, D ? 22 : 12); B.p(L.dial, '#ffffff', 0.3); for (const a of [0, Math.PI]) { B.at(0, -1.7, 0, a); B.at(0, -1.7, Math.cos(a) * 0.125, a, U).disc(0.56, 0, 20, 1); } } else { B.slab(0.95, 1.0, 0.95, 0.08); B.p(...IRON).at(0, -0.6, 0).slab(0.4, 1.1, 0.4, 0.03); }
  B.p(...IRON).at(0, 0, 0, 0, 0, U).cyl(0.52, 0.52, 0.9, 0.06, D ? 18 : 10); if (LOOKS.night) for (const s of [-1, 1]) for (let k = 1; k < 8; k++) { B.p(0, lightOf(z, k), 0.4, 0, 2.6).at(s * 0.36, (k / 8) * (R - 0.6), 0).box(0.03, 0.34, 0.08, 0); if (k % 2) B.lamp(0, 0, 0, lightOf(z, k), 1.1, 0.05 + (k % 3) * 0.3); } B.at();
}
/** what a car runs on: its frame is the car's, turned with the slope of the track */
export function bogieFor(B, c, D) { const y = -c.track.up; B.at().rim('#ffffff').p(...IRON).at(0, y / 2 - 0.2, 0).slab(0.5, -y - 0.35, c.hz * 1.3, 0.05); B.at(0, y + 0.28, 0).slab(1.1, 0.12, c.hz * 1.7, 0.03); for (const s of [-1, 1]) for (const e of [-1, 1]) { B.p(...CHROME).at(s * 0.44, y + 0.22, e * c.hz * 0.66, 0, 0, U).cyl(0.17, 0.17, 0.14, 0.03, D ? 12 : 7); } B.at(); }

/** a wheel in its own middle, in the plane across the way: rings, spokes; it hangs on its near side (-z) */
export function rimFor(B, w, D) {
  const n = w.ids.length, R = w.R, zz = w.hz + 0.28, S = D ? 48 : 24, z = w.zone, C = z === GARAGE ? '#ffd23a' : '#1f5ac8', Q = (a, m, k = zz) => [Math.cos(a) * m, Math.sin(a) * m, k], big = R > 5;
  B.at().rim('#ffffff'); for (const [m, r] of big ? [[R, 0.13], [R * 0.66, 0.08], [R * 0.33, 0.08]] : [[R, 0.1], [R * 0.5, 0.06]]) B.p(0, C, 0.4, 0.3).at(0, 0, zz, 0, U).ring(m, r, S, D ? 6 : 4);
  for (let k = 0; k < n; k++) { const a = -U + (k / n) * TAU, b = a + Math.PI / n; B.p(0, '#e8ecf0', 0.4, 0.4).at().tube([Q(b, 0.5), Q(b, R)], big ? 0.08 : 0.06, D ? 6 : 4, { open: true }); B.tube([Q(b, 0.5), Q(a, R)], 0.035, 4, { open: true }); B.tube([Q(b, 0.5), Q(b + Math.PI / n, R)], 0.035, 4, { open: true }); B.p(...IRON).tube([Q(a, R), Q(a, R, w.hz * 0.7)], big ? 0.1 : 0.08, D ? 6 : 4);
    if (LOOKS.night) { const m = big ? 6 : 3; for (let j = 1; j <= m; j++) { const q = 0.6 + (j / m) * (R - 0.7), [x, y] = Q(b, q); B.p(0, lightOf(z, j + k), 0.4, 0, 2.8).at(x, y, zz - 0.1).ball(0.09, 0.09, 0.06, 6, 4).lamp(0, 0, 0, lightOf(z, j + k), 1.1, 0.05 + ((j + k) % 3) * 0.3); } } }
  B.p(0, z === GARAGE ? '#1f6ad0' : '#e8482c', 0.4, 0.2).at(0, 0, zz - 0.06, 0, U).cyl(big ? 0.9 : 0.55, big ? 0.9 : 0.55, 0.5, 0.08, D ? 22 : 12); B.p(L.stick, '#ffffff', 0.5).at(0, 0, zz - 0.32, Math.PI); pic(B, big ? 1.1 : 0.7, big ? 1.1 : 0.7, part(z === GARAGE ? 3 : 15, 4, 4, 0.03)); B.at();
}

// ---------------------------------------------------------------- what one swings on and glides with
export function ropeFor(B, zone, len, D) {
  const n = Math.max(3, Math.round(len / 1.2)), C = pick(PAL[zone].filter((c) => c !== '#ffffff' && c !== '#1c1e26'), 0); B.at().rim('#ffffff');
  if (zone === PARK) { B.p(0, '#5a8a3a', 0.85).at(0, -len / 2, 0).cyl(0.045, 0.045, len, 0, D ? 7 : 5); B.at(); for (let k = 1; k < n * 2; k++) { const a = k * 2.4; B.p(0, k % 2 ? '#7ac04a' : '#4a8a34', 0.85).at(Math.cos(a) * 0.09, -(k / (n * 2)) * len, Math.sin(a) * 0.09, -a, 0, 0.5).ball(0.12, 0.02, 0.07, 6, 4); } } // a vine of the park
  else { const steel = zone === METRO || zone === CROSS || zone === BUILD || zone === AIRPORT; B.p(...(steel ? [0, '#6a7280', 0.5, 0.4] : [L.rope, '#ffffff', 0.9])).at(0, -len / 2, 0).cyl(0.05, 0.05, len, 0, D ? 8 : 5, { nu: 1, v1: len / 0.5 }); for (let k = 1; k < n; k++) { B.p(0, k % 2 ? C : '#ffffff', 0.5, 0, LOOKS.night ? 0.6 : 0).at(0, -(k / n) * len, 0).cyl(0.075, 0.075, 0.12, 0.02, D ? 9 : 6); if (LOOKS.night && k % 2) B.lamp(0, 0, 0, lightOf(zone), 0.7); } }
  // (a ring or a knot to hold on to)
  B.p(...IRON).at(0, 0.02, 0).cyl(0.1, 0.1, 0.24, 0.03, 8); if (zone === METRO || zone === STADIUM || zone === ZENITH) { B.p(...IRON).at(0, -len, 0).cyl(0.07, 0.07, 0.14, 0.02, 8); B.p(0, zone === METRO ? '#ffc21c' : '#e8a860', 0.45).at(0, -len - 0.16, 0, 0, U).ring(0.12, 0.028, D ? 18 : 10, 6); } else { B.p(L.rope, '#ffffff', 0.9).at(0, -len - 0.06, 0).ball(0.12, 0.13, 0.12, D ? 11 : 7, 7, { nu: 2 }); B.p(0, C, 0.6).at(0, -len + 0.08, 0).cyl(0.075, 0.075, 0.1, 0.02, 8); } B.at();
}
export function cableFor(B, z, at, D) {
  const n = D ? 40 : 20, P = Array.from({ length: n + 1 }, (_, k) => at(k / n)); B.p(0, '#6a7080', 0.5, 0.5).at().tube(P, 0.028, D ? 5 : 3, { open: true });
  const m = Math.round(z.L / 1.8), yaw = Math.atan2(z.ux, z.uz); for (let k = 1; k < m; k++) { const [x, y, zz] = at(k / m), C = pick(PAL[z.zone].filter((c) => c !== '#1c1e26'), k); if (LOOKS.night && k % 2) { B.p(0, lightOf(z.zone, k >> 1), 0.4, 0, 2.6).at(x, y - 0.1, zz).ball(0.06, 0.08, 0.06, 5, 4).lamp(0, 0, 0, lightOf(z.zone, k >> 1), 0.8); } else { B.p(0, C, 0.7, 0, 0.12).at(x, y - 0.03, zz, yaw + U); for (const s of [1, -1]) B.face(s > 0 ? [[-0.16, 0, 0], [0, -0.34, 0], [0.16, 0, 0]] : [[0.16, 0, 0], [0, -0.34, 0], [-0.16, 0, 0]]); } } B.at();
}
export function handleFor(B, z, up, J, D) {
  B.at().rim('#ffffff').p(...CHROME); const q = z.zone;
  for (const s of [-1, 1]) B.tube([[s * 0.05, 0.02, 0], [s * 0.27, -J, 0]], 0.016, 5, { open: true }); B.p(L.hazard, '#ffffff', 0.5).at(0, -J, 0, 0, 0, U).cyl(0.03, 0.03, 0.64, 0.006, 10, { v1: 2 }); B.p(...IRON); for (const s of [-1, 1]) B.at(s * 0.32, -J, 0, 0, 0, U).cyl(0.042, 0.042, 0.05, 0.01, 10);
  if (up && (q === PARK || q === STADIUM)) { // a great bunch of balloons
    const P = PAL[q]; for (let k = 0; k < 9; k++) { const a = k * 2.4, e = k ? 0.5 + (k % 3) * 0.22 : 0, x = Math.cos(a) * e, zz = Math.sin(a) * e, r = 0.44, y = 1.5 + (k % 4) * 0.38 + (k ? 0 : 0.7); B.p(0, pick(P, k), 0.2, 0.05, glow(0.14, 0)).at(x, y, zz).ball(r, r * 1.16, r, D ? 12 : 7, D ? 7 : 5); B.p(0, '#f4ead8', 0.8).at().tube([[x, y - r * 1.16, zz], [0, 0.1, 0]], 0.01, 3, { open: true }); }
  } else if (up) { // a helicopter: its tail behind, its blades over it
    const C = q === BUILD ? '#ffb81c' : q === AIRPORT ? '#e8482c' : '#2aa0a8'; B.rim('#ffffff').p(0, C, 0.3, 0.15).at(0, 1.05, 0).ball(0.72, 0.62, 1.1, D ? 16 : 9, 10); B.p(0, '#16283a', 0.1, 0.3, 0.05).at(0, 1.14, 0.5).ball(0.6, 0.44, 0.66, D ? 14 : 8, 8); B.p(0, C, 0.3, 0.15).at(0, 1.16, -1.7, 0, U).cyl(0.12, 0.22, 1.9, 0.02, 9); B.at(0, 1.5, -2.6, 0, 0.3).slab(0.07, 0.8, 0.36, 0.02); B.p(...IRON).at(0.1, 1.34, -2.6, 0, 0, U).cyl(0.4, 0.4, 0.02, 0, 14); B.p(0, '#ffffff', 0.4).at(0, 1.05, 0).slab(1.46, 0.12, 1.5, 0.05);
    B.p(...IRON); for (const s of [-1, 1]) { B.at(s * 0.52, 0.2, 0.1, 0, U).cyl(0.045, 0.045, 1.9, 0.02, 7); for (const e of [-0.4, 0.5]) B.at().tube([[s * 0.52, 0.2, e], [s * 0.36, 0.62, e]], 0.035, 5); } B.at(0, 1.78, -0.1).cyl(0.07, 0.09, 0.4, 0.02, 8); B.at(0, 0.3, 0).cyl(0.05, 0.05, 0.6, 0, 7); B.p(0, '#c8d0d8', 0.4).at(0, 1.96, -0.1, 0.5).slab(4.6, 0.03, 0.2, 0); B.at(0, 1.96, -0.1, 0.5 + U).slab(4.6, 0.03, 0.2, 0); lamp(B, 0, 0.42, 0.7, '#ff3a3a', 0.06, 1.2, 0.3);
  } else { // a trolley with a star
    B.p(...IRON).at(0, 0.04, 0, 0, 0, U).cyl(0.1, 0.1, 0.07, 0.01, 12); B.p(0, pick(PAL[q], 0), 0.35).at(0, 0.02, 0).slab(0.12, 0.16, 0.36, 0.03); B.p(0, '#ffd23a', 0.35, 0, glow(1.8, 0.3)).at(0, 0.3, 0).cut(STAR5, 0.24, 0.24, 0.07); if (LOOKS.night) B.lamp(0, 0, 0, '#ffd23a', 1.4);
  }
  B.at();
}
/** the golden key of the town */
const BIT = shape('M-8 -100 L22 -100 L22 -84 L58 -84 L58 -58 L34 -58 L34 -44 L52 -44 L52 -22 L22 -22 L22 20 L-8 20 Z');
export function idolFor(B) { B.at().rim('#fff0b0', 0.35, 0.4).p(0, '#ffc02c', 0.25, 0.7, 0.25); B.at(0, 0.94, 0, 0, U).ring(0.3, 0.085, 26, 8); B.p(0, '#e8302c', 0.3, 0.1, 0.3).at(0, 0.94, 0).cut(HEART, 0.17, 0.16, 0.12); B.p(0, '#ffc02c', 0.25, 0.7, 0.25).at(0, 0.57, 0).cyl(0.13, 0.13, 0.1, 0.03, 14); B.at(-0.02, 0.44, 0).cut(BIT, 0.0062, 0.0056, 0.11); B.at(); }

// ---------------------------------------------------------------- what goes with them and stands still, in the world's frame
export function extras(B, level, C, D, s0, s1) {
  const f = level.features, cols = level.colliders, on = (s) => s >= s0 && s < s1, sAt = (x, z) => C.project(x, z).s, yawOf = (o) => Math.atan2(o.ux, o.uz);
  // the slot something slides along, from here to there
  const slot = (ax, az, bx, bz, F, w, zi) => { const l = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az); B.base((ax + bx) / 2, F, (az + bz) / 2, yaw).rim('#ffffff').p(...(zi === PARK ? [L.pave, '#ffffff', 0.85] : zi === HARBOR ? [L.planks, '#c8b8a0', 0.85] : zi === MUSEUM ? [L.marble, '#e8d8c0', 0.35] : [L.steel, '#c8d0da', 0.45, 0.5])).at(0, 0.06, 0).slab(w * 2.6, 0.12, l + 1.6, 0.02, { t: 1.6 }); B.p(0, '#14121c', 0.95).at(0, 0.124, 0).slab(w, 0.008, l + 0.9, 0); if (LOOKS.night) for (const s of [-1, 1]) B.p(0, lightOf(zi), 0.4, 0, 1.6).at(s * w * 1.3, 0.1, 0).box(0.04, 0.05, l + 1.5, 0); B.at(); };
  // the beam a tram, a train, a bus, a boat goes along
  for (const q of f.ferries) { const c = cols[q.id]; if (!on(c.s)) continue; const z = q.zone, g = c.hy + (BODY[z] || 1.4) + 0.32, dx = q.bx - q.ax, dz = q.bz - q.az, l = Math.hypot(dx, dz), sl = Math.atan2(q.by - q.ay, l), yaw = Math.atan2(dx, dz), len = Math.hypot(l, q.by - q.ay) + 1.6, mx = (q.ax + q.bx) / 2, my = (q.ay + q.by) / 2 - g, mz = (q.az + q.bz) / 2;
    B.base(mx, my, mz, yaw).rim('#ffffff'); B.p(...(z === HARBOR ? [L.planks, '#c8b090', 0.85] : z === METRO || z === CROSS ? [L.conc, '#ffffff', 0.88] : [0, pick(PAL[z], z === ROOFS ? 0 : 2), 0.45, 0.2])).at(0, -0.3, 0, 0, -sl).slab(0.9, 0.42, len, 0.04, { t: 2.4 }); for (const s of [-1, 1]) { B.p(...CHROME).at(s * 0.3, -0.05, 0, 0, -sl).slab(0.09, 0.1, len, 0.01); if (LOOKS.night) B.p(0, lightOf(z), 0.4, 0, 2.2).at(s * 0.455, -0.3, 0, 0, -sl).box(0.02, 0.07, len * 0.98, 0); }
    for (const e of [-1, 1]) B.p(L.hazard, '#ffffff', 0.5).at(0, 0.06 + e * Math.sin(sl) * (len / 2 - 0.12), e * Math.cos(sl) * (len / 2 - 0.12), 0, -sl).slab(0.9, 0.34, 0.2, 0.03, { t: 1.2 }); B.at();
    const n = Math.max(2, Math.round(len / 6)); for (let k = 0; k < n; k++) { const e = (k + 0.5) / n, x = q.ax + dx * e, zz = q.az + dz * e, F = C.W(sAt(x, zz)), y = q.ay + (q.by - q.ay) * e - g - 0.5; B.base(x, 0, zz, yaw); post(B, z, D, F, y, 0.42); } }
  for (const c of level.dynamic) if (c.kind === 'mover' && c.type !== 'ferry' && !c.still && on(c.s) && (c.ax !== c.bx || c.az !== c.bz)) slot(c.ax, c.az, c.bx, c.bz, C.W(c.s), 0.34, c.zone);
  // the towers of the lifts: two masts, a bar over them, their sign
  for (const e of f.elevs) if (on(cols[e.id].s)) { const F = C.W(cols[e.id].s), H = e.y1 + 2.9 - F, z = e.zone, col = { [STREET]: '#1f4a40', [GARAGE]: '#1f6ad0', [BUILD]: '#ffb81c', [AIRPORT]: '#e8ecf0' }[z] || pick(PAL[z], 0); B.base(e.x, F, e.z, yawOf(e)).rim('#ffffff'); for (const s of [-1, 1]) { const x = s * e.post[s < 0 ? 0 : 1][0]; if (z === BUILD) lattice(B, D, H, 0.3, col, x); else { B.p(0, col, 0.4, 0.35).at(x, H / 2, 0).slab(0.28, H, 0.34, 0.03); B.p(...CHROME).at(x - s * 0.15, H / 2, 0).box(0.04, H * 0.98, 0.12, 0); } B.p(...IRON).at(x, 0.12, 0).slab(0.7, 0.24, 0.7, 0.04); const n = Math.round(H / 1.6); for (let k = 0; k < n; k++) { B.p(0, lightOf(z), 0.4, 0, glow(2.6, 1.2)).at(x + s * 0.17, (k + 0.5) * 1.6, 0).box(0.04, 0.16, 0.16, 0); if (LOOKS.night) B.lamp(0, 0, 0, lightOf(z), 1.1, 0.05 + (k % 3) * 0.3); } } { const [[a], [b]] = e.post; B.p(0, col, 0.4, 0.2).at((b - a) / 2, H, 0).slab(a + b + 0.7, 0.4, 0.5, 0.06); } B.p(...DARK).at(0, H + 0.62, 0).slab(1.5, 0.8, 0.14, 0.03); B.p(L.stick, '#ffffff', 0.5, 0, glow(0.9, 0.2)); for (const a of [0, Math.PI]) { B.at(0, H + 0.62, 0, a); pic(B, 0.7, 0.7, part(0, 4, 4, 0.02), 0.076); } B.at(); }
  // behind the wheels: the legs they hang on (on the far side: the way on is free)
  for (const w of f.wheels) if (on(w.s)) {
    const F = C.W(w.s), h = w.y - F, off = w.legs ? w.legs.off : w.hz + 0.85, q = w.legs ? w.legs.w : Math.min(1.7, w.R * 0.5), z = w.zone, r = w.R > 4 ? 0.24 : 0.16, col = z === GARAGE ? '#1f6ad0' : '#e8ecf0'; B.base(w.x, F, w.z, yawOf(w)).rim('#ffffff');
    for (const s of [-1, 1]) { B.p(0, col, 0.4, 0.3).at().tube([[0, h, off], [s * q, 0, off]], r, D ? 9 : 5, { t: 1.6 }); B.p(...IRON).at(s * q, 0.16, off).cyl(r * 2.8, r * 2.4, 0.32, 0.04, D ? 12 : 7); }
    B.p(...IRON).at(0, h * 0.5, off).box(q * 1.05, r, r, 0.02); B.at(0, h, (off - w.hz) / 2, 0, U).cyl(r * 1.1, r * 1.1, Math.abs(off) - w.hz + 0.4, 0.03, 10); B.at(0, h, off, 0, U).cyl(r * 2.2, r * 2.2, 0.4, 0.05, D ? 14 : 8); B.at();
  }
  // the lines that go by: out of a drum, along a beam, into another; the ones that rise are escalators
  for (const l of f.lines) { const s = sAt((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2); if (!on(s)) continue; const F = C.W(s), z = l.zone, yaw = yawOf(l), S = D ? 24 : 13, up = l.rise || 0, y0 = l.top, y1 = l.top + up;
    for (const [x, zz, t] of [[l.x0, l.z0, y0], [l.x1, l.z1, y1]]) { const h = t - 1.5 - F; B.base(x, F, zz, yaw).rim('#ffffff'); if (h > 0.2) B.p(...(z === METRO ? [L.tilesM, '#ffffff', 0.3] : z === STREET ? [L.brick, '#ffffff', 0.9] : z === HARBOR ? [L.planks, '#d8c0a0', 0.85] : [L.conc, '#ffffff', 0.9])).at().lathe([[1.5, 0], [1.42, h * 0.5], [1.56, h]], S, { nu: 3, v1: h / 2.4 }); B.p(0, '#14161c', 0.95).disc(1.5, h, S, 1, { t: 2 }); B.p(...edge(z)).at(0, h, 0).ring(1.54, 0.1, S, 6); B.at(); if (LOOKS.night) neonRing(B, D, 1.6, h - 0.24, lightOf(z), 0.1, S); }
    const L1 = l.L - 3.3, sl = Math.atan2(up, l.L), k0 = 1.65 / l.L, my = (y0 + y1) / 2 - 0.86, len = L1 / Math.cos(sl); B.base((l.x0 + l.x1) / 2, my, (l.z0 + l.z1) / 2, yaw).rim('#ffffff').p(...IRON).at(0, 0, 0, 0, -sl).slab(0.5, 0.18, len, 0.03); B.p(L.belt, '#ffffff', 0.6).at(0, 0.095, 0, 0, -sl).slab(0.36, 0.02, len, 0, { t: 0.8 }); for (const s2 of [-1, 1]) B.p(0, lightOf(z), 0.4, 0, glow(2.2, 0.8)).at(s2 * 0.26, 0, 0, 0, -sl).box(0.03, 0.08, len, 0);
    if (z === METRO) for (const s2 of [-1, 1]) { B.p(0, '#c8dce8', 0.12, 0.2, 0.06).at(s2 * 1.55, 0.2, 0, 0, -sl).slab(0.06, 1.0, len, 0.01); B.p(...RUBB).at(s2 * 1.55, 0.74, 0, 0, -sl).slab(0.2, 0.12, len, 0.04); B.p(...STEEL).at(s2 * 1.55, -0.38, 0, 0, -sl).slab(0.24, 0.3, len, 0.02); } if (z === METRO) for (let k = 0, n = Math.max(2, Math.round(L1 / 5)); k < n; k++) { const e = ((k + 0.5) / n - 0.5) * L1; B.p(...IRON).at(0, Math.tan(sl) * e - 0.42, e).slab(3.2, 0.14, 0.2, 0.02); } B.at();
    const n = Math.max(2, Math.round(L1 / 7)); for (let k = 0; k < n; k++) { const e = k0 + (1 - 2 * k0) * (k + 0.5) / n, y = y0 + up * e - 0.95; B.base(l.x0 + (l.x1 - l.x0) * e, 0, l.z0 + (l.z1 - l.z0) * e, yaw); post(B, z, D, F, y, 0.26); } }
  // what a bridge that falls stands on when it is down
  for (const q of f.topples) { const c = cols[q.id]; if (!on(c.s)) continue; const z = q.zone; for (const e of [0.35, 0.68, 0.99]) { const x = q.x0 + q.ux * q.H * e, zz = q.z0 + q.uz * q.H * e; B.base(x, 0, zz, yawOf(q)); post(B, z, D, C.W(sAt(x, zz)), q.y - (z === GARAGE ? 0.19 : z === BUILD ? 0.27 : 0), 0.26); } B.base(q.x0, C.W(c.s), q.z0, yawOf(q)).rim('#ffffff').p(...(z === MUSEUM ? [L.marble, '#ffffff', 0.35] : [L.conc, '#ffffff', 0.9])).at(0, (q.y - C.W(c.s)) / 2, -0.4).slab(c.hx * 1.8, q.y - C.W(c.s), 0.6, 0.04, { t: 2.6 }); B.p(...IRON).at(0, q.y - C.W(c.s) + 0.1, -0.06, 0, 0, U).cyl(0.13, 0.13, c.hx * 2.1, 0.02, 10); B.at(); }
  // bridges: a post at every corner with a lamp on it, ropes along the sides
  for (const b of level.bridges) { const c0 = cols[b.ids[0]]; if (!on(c0.s)) continue; const yaw = Math.atan2(b.dir.x, b.dir.z), nx = Math.cos(yaw), nz = -Math.sin(yaw), z = b.zone; for (const s of [-1, 1]) { const o = s < 0 ? 0 : 1, w = 0.8, wa = b.post[0][o][0], wb = b.post[1][o][0]; for (const [x, zz, t0, w1, y0] of [[b.sx, b.sz, b.t0, wa, b.post[0][o][1]], [b.ex, b.ez, b.t1, wb, b.post[1][o][1]]]) { B.base(x + nx * s * w1, 0, zz + nz * s * w1, yaw); post(B, z, D, y0, t0 + 1.05, 0.2); lamp(B, 0, t0 + 1.16, 0, lightOf(z), 0.13, LOOKS.night ? 2 : 0.7); }
    const a = [b.sx + nx * s * wa, b.t0 + 0.98, b.sz + nz * s * wa], e = [b.ex + nx * s * wb, b.t1 + 0.98, b.ez + nz * s * wb]; B.base(0, 0, 0, 0); if (LOOKS.night) festoon(B, D, a, e, b.sag * 1.2, [lightOf(z), lightOf(z, 1), '#ffffff'], { e: 0.9, r: 0.03, s: 0.07, halo: 0.7 }); else B.p(...(z === MUSEUM ? [0, '#8a2f2a', 0.7] : z === CROSS || z === BUILD ? [0, '#6a7280', 0.5, 0.4] : [L.rope, '#ffffff', 0.9])).at().tube(Array.from({ length: 11 }, (_, k) => { const t = k / 10; return [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t - 4.8 * b.sag * t * (1 - t), a[2] + (e[2] - a[2]) * t]; }), 0.035, 5, { open: true });
    for (let k = 1; k < 8; k++) { const v = k / 8, x = b.sx + (b.ex - b.sx) * v + nx * s * (w - 0.1), zz = b.sz + (b.ez - b.sz) * v + nz * s * (w - 0.1), y = b.t0 + (b.t1 - b.t0) * v; B.p(0, '#d8c8a8', 0.8).at().tube([[x, y - b.sag * Math.sin(Math.PI * v) - 0.05, zz], [x, y + 0.98 - b.sag * 4.8 * v * (1 - v), zz]], 0.016, 3, { open: true }); } } }
  // the tracks: two rails, what holds them together, pillars
  for (const T of f.tracks) { const R = T.R; if (!on((T.s0 + T.s1) / 2)) continue; track(B, R, T, D); }
  // the axles of the great swings
  for (const t of f.turns) { if (!on(cols[t.id].s)) continue; const F = C.W(cols[t.id].s), z = t.zone; B.base(t.x, F, t.z, yawOf(t)).rim('#ffffff'); const h = t.y - F; if (t.under) { const col = { [PARK]: '#ffffff', [BUILD]: '#ff8a1c', [HARBOR]: '#ffffff', [MUSEUM]: '#ffffff' }[z] || '#ffffff'; for (const s of [-1, 1]) { if (z === BUILD) lattice(B, D, h + 0.4, 0.6, col, s * t.w); else B.p(z === PARK ? L.strG : z === HARBOR ? L.strB : L.marble, col, 0.5).at(s * t.w, h / 2 + 0.25, 0).cyl(0.42, 0.3, h + 0.5, 0.03, D ? 14 : 8, { v1: h / 3 }); for (const e of [-1, 1]) B.p(0, z === MUSEUM ? '#d8b05a' : z === BUILD ? '#5a606c' : '#ffffff', 0.4, 0.3).at().tube([[s * t.w, h * 0.78, 0], [s * (t.w + 0.5), 0, e * 2.4]], 0.14, D ? 7 : 4); B.p(...(z === BUILD ? IRON : GOLD)).at(s * t.w, h + 0.62, 0).ball(0.46, 0.4, 0.46, D ? 14 : 8, 8); lamp(B, s * t.w, h + 1.16, 0, lightOf(z), 0.18, LOOKS.night ? 3 : 0.8); B.p(...IRON).at(s * t.w, 0.12, 0).cyl(0.8, 0.74, 0.24, 0.04, D ? 16 : 9); } } else { B.p(...(z === MUSEUM ? [L.marble, '#ffffff', 0.35] : z === CROSS ? [L.strR, '#ffffff', 0.5] : z === BUILD ? [L.hazard, '#ffffff', 0.5] : [0, '#1f7a9a', 0.5, 0.2])).at(0, h / 2 - 0.05, 0).cyl(0.66, 0.55, Math.max(0.2, h - 0.1), 0.05, D ? 16 : 9, { v1: h / 2 }); B.p(...IRON); for (const s of [-1, 1]) B.at(s * 0.62, h - 0.25, 0).slab(0.2, 1.0, 0.7, 0.05); B.at(0, 0.12, 0).cyl(1.5, 1.4, 0.24, 0.04, D ? 18 : 10); } B.at(); }
  // the ropes hang from an arch over the way
  for (const r of level.ropes) if (on(r.s)) { const F = C.W(r.s), z = r.zone, y = r.y + 0.3 - F, [[Xl, yl], [Xr, yr]] = r.post, X = (Xl + Xr) / 2, mx = (Xr - Xl) / 2; B.base(r.x, F, r.z, Math.atan2(r.ux, r.uz)).rim('#ffffff'); post(B, z, D, yl - F, y, 0.42, -Xl, 0); post(B, z, D, yr - F, y, 0.42, Xr, 0); B.p(...(z === PARK || z === HARBOR ? [L.bark, '#ffffff', 0.9] : edge(z))).at(mx, y, 0, 0, 0, U).cyl(0.17, 0.17, X * 2 + 0.5, 0.04, D ? 10 : 6, { v1: 3 }); for (const s of [-1, 1]) lamp(B, mx + s * X, y + 0.34, 0, lightOf(z), 0.18, LOOKS.night ? 2.6 : 0.8); const o = [-Xl, y - 0.1, 0]; if (LOOKS.night) festoon(B, D, o, [Xr, y - 0.1, 0], 0.5, [lightOf(z), '#ffffff', lightOf(z, 1)], { e: 0.75, s: 0.08, halo: 0.8, run: 1 }); if (z === PARK && D) for (let k = 0; k < 9; k++) { const x = mx + ((k + 0.5) / 9 - 0.5) * X * 2; B.p(0, k % 2 ? '#7ac04a' : '#4a8a34', 0.85).at(x, y + 0.12, 0, k).ball(0.26, 0.12, 0.2, 7, 5); if (k % 3 === 1) B.p(0, pick(PAL[PARK], k), 0.7).at(x, y + 0.24, -0.12).ball(0.09, 0.08, 0.09, 6, 4); } B.at(); }
  // where one lets oneself go along a wire
  for (const z of level.zips) for (const [x, y, zz, s, e] of [[z.ax - z.ux * 0.9, z.ay + 0.5, z.az - z.uz * 0.9, z.s0, 0], [z.bx + z.ux * 0.9, z.by + 0.5, z.bz + z.uz * 0.9, z.s1, 1]]) if (on(s)) { const F = C.W(s), q = z.zone; B.base(x, F, zz, Math.atan2(z.ux, z.uz)).rim('#ffffff'); const P = z.post[e], kx = (k) => k * P[k < 0 ? 0 : 1][0], [[a], [b]] = P; for (const k of [-1, 1]) post(B, q, D, P[k < 0 ? 0 : 1][1] - F, y - F, 0.34, kx(k), 0); B.p(...edge(q)).at((b - a) / 2, y - F, 0).slab(a + b + 0.6, 0.26, 0.3, 0.04, { t: 1.6 }); for (const k of [-1, 1]) lamp(B, kx(k), y - F + 0.3, 0, e ? '#ff5a4a' : '#5aff8a', 0.15, LOOKS.night ? 1.8 : 0.8); B.at(); }
}
function track(B, R, T, D) {
  const { P, n, ds } = R, z = T.zone, C = { [METRO]: '#3a6a9a', [CROSS]: '#e8302c', [BUILD]: '#ff8a1c', [AIRPORT]: '#1f5ac8' }[z] || '#5a606c', at = (i) => { const k = (((i % n) + n) % n) * 3; return [P[k], P[k + 1], P[k + 2]]; }, st = Math.max(1, Math.round((D ? 0.9 : 1.6) / ds)), m = Math.ceil(n / st), rail = [[], []], spine = [], side = (i) => { const a = at(i - 2), b = at(i + 2), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[2] - a[2]) / l, -(b[0] - a[0]) / l]; };
  B.base(0, 0, 0, 0).rim('#ffffff'); for (let k = 0; k <= m; k++) { const i = k * st, p = at(i), [nx, nz] = side(i); for (const [q, s] of [[0, -1], [1, 1]]) rail[q].push([p[0] + nx * s * 0.44, p[1], p[2] + nz * s * 0.44]); spine.push([p[0], p[1] - 0.3, p[2]]); }
  for (const r of rail) B.p(...CHROME).at().tube(r, 0.07, D ? 6 : 4, { open: true }); B.p(0, C, 0.45, 0.25).tube(spine, 0.12, D ? 6 : 4, { open: true });
  for (let k = 0; k < m; k++) { const p = at(k * st), [nx, nz] = side(k * st); B.p(0, C, 0.45, 0.2).at(); for (const s of [-1, 1]) B.tube([[p[0] + nx * s * 0.44, p[1] - 0.02, p[2] + nz * s * 0.44], [p[0], p[1] - 0.3, p[2]]], 0.045, 4, { open: true }); if (LOOKS.night && k % 2 === 0) { const c = pick([lightOf(z), '#ffffff', lightOf(z, 1)], k / 2); B.p(0, c, 0.4, 0, 2.6).at(p[0] + nx * 0.56, p[1] - 0.06, p[2] + nz * 0.56).ball(0.06, 0.06, 0.06, 5, 3); if (k % 4 === 0) B.lamp(0, 0, 0, c, 0.9, 0.05 + ((k / 4) % 3) * 0.3); } }
  B.at(); for (const [x, zz, y, F] of T.foot) { B.base(x, 0, zz, 0); B.p(0, C, 0.45, 0.3).at(0, (F + y) / 2, 0).cyl(0.17, 0.13, y - F, 0, D ? 9 : 5, { noB: 1 }); B.p(L.conc, '#d8d8d8', 0.9).at(0, F + 0.1, 0).cyl(0.42, 0.36, 0.2, 0.03, 9); } B.at();
}
void [topPic, lay, bulbBox, WOOD];
