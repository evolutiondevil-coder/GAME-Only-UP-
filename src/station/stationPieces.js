// THE SPACE STATION: the decks, the machines that carry one, and what holds
// them up. The same frame as stationParts.js: the middle of the collider at 0,
// its top at hy, the floor at F, +z the way on. Outside nothing stands on a
// floor: small engines hold it.
import { HANGAR, LIVING, GREEN, LAB, SPACE, ROBOT, RING, REACTOR, CONTROL, MAST, OUT } from './stationConfig.js';
import { L, part, TAU, U, PAL, RIMC, LIGHT, GOLD, CHROME, STEEL, DARK, IRON, pick, seg, pic, topPic, lay, neonRing, neonBox, dashRing, dashBox, lamp, thruster, post, coil, ped, STAR5, STAR8, OCT8, GEAR14, GEAR10 } from './stationKit.js';
import { bar } from './stationParts.js';

// what the long decks of a place are made of: [picture, colour, rough, metal, metres of it]
export const DECK = [[L.steel, '#dfe4ec', 0.4, 0.5, 2.0], [L.tiles, '#ffffff', 0.4, 0, 2.6], [L.panelW, '#e4f4e4', 0.5, 0, 2.4], [L.panelW, '#ffffff', 0.35, 0.05, 2.4], [L.panel, '#ffffff', 0.4, 0.2, 2.6], [L.steel, '#ffcf90', 0.45, 0.4, 2.0], [L.panel, '#9a9af0', 0.3, 0.4, 2.6], [L.steel, '#a8acb8', 0.5, 0.5, 2.0], [L.panel, '#8ab0f0', 0.4, 0.3, 2.6], [L.panel, '#dcd8ff', 0.35, 0.25, 2.6]];
export const EDGE = [[L.hazard, '#ffffff'], [L.panelW, '#ff9a7a'], [L.ferns, '#ffffff'], [L.panelW, '#7ad8f0'], [L.panel, '#ffb070'], [L.hazard, '#ffffff'], [L.panel, '#5a4ad8'], [L.hazard, '#ffd0a0'], [L.panel, '#3a5ab0'], [L.foil, '#ffc04a']];
const deck = (z) => DECK[z].slice(0, 4), low = (c) => (c.foot === undefined ? c.y - c.hy : c.foot) - c.y;
export const GLOW = '#8dffc6';
export const LANG = { bg: true };
/** a long deck: its plates, the lit edge all round, the poles under it */
function longDeck(B, c, D, F, o = {}) {
  const { hx, hz, hy } = c, z = c.zone; B.p(...deck(z)).slab(hx * 2, hy * 2, hz * 2, 0.04, { t: DECK[z][4], u: c.v || 0 }); B.p(EDGE[z][0], EDGE[z][1], 0.55, 0.1); for (const s of [-1, 1]) B.at(s * (hx + 0.02), -0.02, 0).slab(0.06, hy * 2 + 0.04, hz * 2 * 0.995, 0.01, { t: 1.6 }); B.at();
  if (!o.dim) for (const s of [-1, 1]) { B.p(L.dash, LIGHT[z], 0.4, 0, 2.6).at(s * (hx + 0.056), 0, 0, s * U); pic(B, hz * 2, 0.1, [0, 0.4, Math.max(1, Math.round(hz * 1.2)), 0.6]); if (D) for (let k = 0, n = Math.max(1, Math.round(hz * 0.9)); k < n; k++) B.at(s * (hx + 0.06), 0, -hz + ((k + 0.5) / n) * hz * 2).lamp(0, 0, 0, LIGHT[z], 0.8); } B.at();
  if (OUT.has(z) || -hy - F > 0.05) for (const k of hz > 2.4 ? [-0.72, 0.72] : [0]) post(B, z, D, F, -hy, Math.min(0.5, hx * 0.3), 0, k * hz);
}
const compass = (B, r, y, yw, c1, c2) => { // a star that shows the way: its long ray points on
  B.at(0, 0, 0, yw); const P = (a, q) => [Math.sin(a) * q, y, Math.cos(a) * q];
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const a = k * U, q = k ? r * 0.6 : r, b = a + s * (Math.PI / 4), A = P(a, q), M = P(b, r * 0.2); B.p(0, s > 0 ? c1 : c2, 0.4, 0.2, 0.3).face(s > 0 ? [[0, y, 0], A, M] : [[0, y, 0], M, A]); }
  B.at();
};
const arrowHead = (B, r, y, yw, col, g = 1.4) => { B.at(0, 0, 0, yw).p(0, col, 0.4, 0, g); for (const s of [-1, 1]) { const A = [[0, y, r * 0.62], [s * -r * 0.3, y, r * 0.3], [s * -r * 0.3, y, r * 0.12], [0, y, r * 0.44]]; B.face(s > 0 ? A.reverse() : A); } B.at(); };

/** the decks between the steps, the set pieces: true when it knew the thing */
export function pieceFor(B, c, D, yw = 0) {
  const { r = 1, hx = 1, hz = 1, hy } = c, F = low(c), t = c.tint || 0, v = c.v === undefined ? 0.5 : c.v, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2, V = Math.floor(v * 997), S = seg(D, r), P = PAL[z];
  B.at().shade(1).rim(RIMC[z]);
  switch (c.type) {
    case 'start': { // the pad one was set down on
      B.p(L.hazard, '#ffffff', 0.55).drum(r, r, H, 0.06, S, { nu: 8, v1: H / 2.2, t: 3, top: [0, '#3a404c', 0.6], noB: 1 }); neonRing(B, D, r + 0.012, hy - 0.14, '#ffc070', 0.1, S, 1.2);
      B.p(L.pad, '#ffffff', 0.6).at(0, 0, 0, yw).disc(r * 0.97, hy + 0.005, S, 1); B.at(); return true;
    }
    case 'checkpoint': { // the same beacon in every place, in its colours
      B.p(EDGE[z][0], EDGE[z][1], 0.5, 0.1).drum(r, r, H, 0.05, S, { nu: 5, v1: 0.14, t: 2.6, top: deck(z) }); B.p(0, P[0], 0.4, 0.1).disc(r * 0.95, hy + 0.005, S, 1, { ri: r * 0.8 }); B.p(0, GLOW, 0.4, 0, 2).disc(r * 0.79, hy + 0.006, S, 1, { ri: r * 0.755 });
      compass(B, r * 0.66, hy + 0.01, yw, '#ffffff', '#5ad8a8'); neonRing(B, D, r + 0.012, 0, GLOW, 0.1, S); for (let k = 0; k < (D ? 8 : 4); k++) { const a = (k / (D ? 8 : 4)) * TAU; B.lamp(Math.cos(a) * r, 0, Math.sin(a) * r, GLOW, 1.1); }
      post(B, z, D, F, -hy, 0.5); return true;
    }
    case 'launch': launch(B, c, D, F, yw); return true;
    case 'goal': { // before the star gate
      B.rim('#fff0b0').p(...GOLD).drum(r, r, 0.6, 0.1, S, { y: hy - 0.3, nu: 10, v1: 0.2, t: 3, top: [L.panel, '#dcd8ff', 0.35, 0.3] }); dashRing(B, D, r + 0.014, hy - 0.3, '#b8a0ff', 0.2, S); B.p(L.panel, '#8a84d8', 0.35, 0.4).lathe([[r * 0.2, hy - 2.6], [r * 0.62, hy - 1.5], [r * 0.95, hy - 0.6]], S, { nu: 8, v1: 1 }); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; thruster(B, D, hy - 1.6, 0.6, '#b8a0ff', Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); }
      B.p(L.glyph, '#a8e8ff', 0.4, 0, 1.4).at().disc(r * 0.95, hy + 0.006, S, 1, { ri: r * 0.8, t: 3 }); compass(B, r * 0.72, hy + 0.01, yw, '#ffe08a', '#b8a0ff'); return true;
    }
    case 'landing': longDeck(B, c, D, F); return true;
    case 'run': longDeck(B, c, D, F); return true;
    case 'hurdle': {
      switch (z) {
        case HANGAR: B.rim('#2a2e38').p(L.cargo, pick(['#e8702c', '#3a6a9a', '#dfe4ea'], V), 0.55, 0.15).slab(w, H, d, 0.05, { t: 2, top: [L.steel, '#dfe4ec', 0.4, 0.4] }); B.p(L.hazard, '#ffffff', 0.5).at(0, hy - 0.1, 0).slab(w + 0.02, 0.18, d + 0.02, 0.02, { t: 1.4 }); break;
        case LIVING: B.rim('#ffffff').p(L.felt, pick(['#ff7a5a', '#2aa8a0', '#6a7ad0'], V), 0.95).slab(w, H, d, 0.14, { t: 1.8 }); B.p(0, '#ffffff', 0.8).slab(0.1, H + 0.02, d + 0.02, 0.01); break;
        case ROBOT: B.p(L.rubber, '#ffffff', 0.8).slab(w, H, d, 0.1, { t: 1.4 }); neonBox(B, hx, hz, 0, '#ffb03a', 0.1); break;
        default: B.rim('#5ab8ff', 0.4, 1).p(0, '#1c2436', 0.4, 0.3).slab(w, H, d, 0.06, { top: [L.vent, '#8aa0c8', 0.5, 0.3], t: 1.8 }); B.p(L.circ, '#5ab8ff', 0.4, 0, 1.6); for (const a of [0, Math.PI]) { B.at(0, 0, Math.cos(a) * (hz + 0.006), a); pic(B, w * 0.9, H * 0.7, [0, 0, 1, 0.3]); }
      }
      B.at(); return true;
    }
    case 'winder': {
      const k = c.seg || 0; if (z === LIVING) B.rim('#ffffff').p(L.panelW, k % 2 ? '#ffffff' : '#ffd8c8', 0.5).slab(w, H, d, 0.04, { t: 2 }); else if (z === GREEN) B.rim('#d8ffc0').p(L.panelW, '#ffffff', 0.5).slab(w, H, d, 0.04, { t: 2, top: [k % 3 ? L.ferns : L.soil, '#ffffff', 0.9] }); else B.p(L.steel, k % 2 ? '#dfe4ec' : '#ffb080', 0.4, 0.5).slab(w, H, d, 0.03, { t: 1.6 });
      B.p(...IRON).at(-0.3, -hy - 0.12, 0).slab(1.3, 0.22, 0.2, 0.02); B.p(0, LIGHT[z], 0.4, 0, 2.4).at(hx + 0.01, 0, 0).box(0.03, 0.07, d * 0.6, 0); B.lamp(0, 0, 0, LIGHT[z], 0.8); B.at(); return true;
    }
    case 'gallery': gallery(B, c, D); return true;
    case 'throw': throwBase(B, c, D, F); return true;
    case 'lift': { // here nothing weighs anything: a column of light carries one up
      B.p(...DARK).drum(r, r, H, 0.05, S, { nu: 4, v1: 0.2, t: 2, top: [L.panel, '#8a90a8', 0.4, 0.4] }); neonRing(B, D, r + 0.012, 0, LIGHT[z], 0.14, S); B.p(L.waves, LIGHT[z], 0.4, 0, 1.8).disc(r * 0.95, hy + 0.006, S, 1); B.lamp(0, 0.3, 0, LIGHT[z], 4.4); B.at(); for (let k = 0; k < 4; k++) { const a = k * U + 0.4; B.p(...CHROME).at(Math.cos(a) * (r - 0.06), hy + 0.16, Math.sin(a) * (r - 0.06), -a, 0, 0.5).slab(0.16, 0.5, 0.3, 0.05); }
      B.at(); if (OUT.has(z)) { B.p(L.panel, '#c8c8e0', 0.4, 0.4).lathe([[r * 0.3, -hy - 0.8], [r * 0.96, -hy]], S, { nu: 6, v1: 0.4 }); B.at(); thruster(B, D, -hy - 0.7, 0.8, LIGHT[z]); } else if (-hy - F > 0.1) { B.p(L.greeb, '#c8ccd8', 0.5, 0.4).lathe([[r * 0.6, F], [r * 0.5, Math.max(F, -hy - 1.2)], [r * 0.96, -hy]], S, { nu: 3, v1: Math.max(0.5, (-hy - F) / 3) }); } return true;
    }
    default: return false;
  }
}

function launch(B, c, D, F, yw) {
  const { r, hy } = c, z = c.zone, t = c.tint || 0, S = seg(D, r), H = hy * 2, C = pick(PAL[z], t), o = (a, b = {}) => B.drum(r, r, H, 0.06, S, { nu: 5, v1: 0.14, t: 2.4, top: a, ...b }); let g = 1, col = '#ffffff';
  switch (z) {
    case HANGAR: B.p(L.hazard, '#ffffff', 0.55); o([L.steel, ['#ffffff', '#ffc890', '#c8dcf0'][t % 3], 0.4, 0.5]); col = '#ffb04a'; break;
    case LIVING: B.rim(C).p(0, C, 0.5); o([[L.tiles, L.felt, L.panelW][t % 3], ['#ffffff', '#2aa8a0', '#ffe4d8'][t % 3], 0.6]); col = '#ff8a5a'; neonRing(B, D, r + 0.012, 0, '#ffd8a0', 0.05, S); break;
    case GREEN: B.rim('#d8ffc0').p(L.panelW, '#ffffff', 0.5); o([[L.ferns, L.honey, L.leaf][t % 3], '#ffffff', 0.7], t % 3 === 2 ? { t: 0 } : {}); neonRing(B, D, r + 0.012, 0, '#d88aff', 0.06, S); col = t % 3 === 1 ? '#a85a0c' : '#ffe04a'; break;
    case LAB: B.p(...CHROME); o([[L.panelW, L.tiles, L.graph][t % 3], '#ffffff', 0.35, 0, t % 3 === 2 ? 0.8 : 0], t % 3 === 2 ? { t: 0 } : {}); neonRing(B, D, r + 0.012, 0, '#7ae8ff', 0.07, S); col = t % 3 === 2 ? '#ffffff' : '#2ab0d8'; break;
    case SPACE: B.p(L.foil, '#ffc04a', 0.3, 0.75); o([L.panel, ['#ffffff', '#ffd8c0', '#d0dcf0'][t % 3], 0.4, 0.15]); neonRing(B, D, r + 0.012, 0, '#7ae0ff', 0.06, S); col = '#ff8a4a'; break;
    case ROBOT: B.rim('#ffc070').p(L.steel, '#dfe4ec', 0.35, 0.6); if (t % 2) { o([L.chip, '#ffffff', 0.5]); } else { o([L.steel, '#ffb060', 0.4, 0.4]); } neonRing(B, D, r + 0.012, 0, '#ffb03a', 0.06, S); col = '#ffd23a'; break;
    case RING: B.p(0, '#22264a', 0.3, 0.5); o([L.panel, ['#8a8af0', '#b07af0', '#6ab0f0'][t % 3], 0.3, 0.4]); neonRing(B, D, r + 0.012, 0, ['#ff6af0', '#5ad0ff', '#ffffff'][t % 3], 0.1, S, 1); col = '#ff8af8'; g = 2; break;
    case REACTOR: B.p(L.hazard, '#ffffff', 0.55); o([[L.steel, L.grate, L.rad][t % 3], '#ffffff', 0.45, 0.4], t % 3 === 2 ? { t: 0 } : { t: 1.8 }); neonRing(B, D, r + 0.012, 0, '#ff8a3a', 0.05, S); col = t % 3 === 2 ? '#e8302c' : '#ffb04a'; break;
    case CONTROL: B.p(0, '#1c2436', 0.4, 0.3); o([[L.starmap, L.panel, L.circ][t % 3], ['#ffffff', '#9ab8f0', '#5ab8ff'][t % 3], 0.35, 0, t % 3 === 1 ? 0 : 0.8]); neonRing(B, D, r + 0.012, 0, '#5ab8ff', 0.08, S); col = '#ffb04a'; g = 1.8; break;
    default: B.p(...GOLD); o([[L.glyph, L.crystal, L.stars][t % 3], ['#c8b0ff', '#ffffff', '#ffffff'][t % 3], 0.35, 0.1, [0.9, 0.2, 0.9][t % 3]]); neonRing(B, D, r + 0.012, 0, '#b8a0ff', 0.08, S, 1); col = '#ffe08a'; g = 1.8;
  }
  arrowHead(B, r, hy + 0.012, yw, col, g);
  post(B, z, D, F, -hy, 0.5);
}

function gallery(B, c, D) { // the towers one winds up round
  const { r, hy } = c, z = c.zone, H = hy * 2, S = D ? 36 : 18, y0 = -hy, n = Math.max(3, Math.round(H / 2.7)), h = (H - 0.5) / n;
  if (z === LIVING) { // the books of a whole crew, floor over floor
    for (let k = 0; k < n; k++) { B.p(L.books, k % 2 ? '#ffffff' : '#ffe8d8', 0.75).at(0, y0 + (k + 0.5) * h, 0).rings([[r * 0.93, -h * 0.42, 1, 0], [r * 0.93, h * 0.42, 1, 0]], S, { nu: 7, v1: 1 }); B.rim('#ffffff').p(0, k % 2 ? '#f4ede2' : '#ff9a7a', 0.45).at(0, y0 + k * h + 0.1, 0).drum(r, r, 0.24, 0.05, S); B.at(); neonRing(B, D, r * 0.995, y0 + k * h - 0.06, '#ffd8a0', 0.06, S); B.at(); }
    B.rim('#ffffff').p(0, '#f4ede2', 0.45).drum(r, r, 0.5, 0.08, S, { y: hy - 0.25, t: 2.6, top: [L.tiles, '#ffffff', 0.4] });
  } else if (z === GREEN) { // a tree of green shelves, a column of water inside
    B.p(L.water, '#c8ffff', 0.15, 0, 0.7).at().rings([[r * 0.6, y0, 1, 0], [r * 0.6, hy - 0.5, 1, 0]], S, { nu: 3, v1: H / 3 }); for (let k = 0; k <= n; k++) { const y = Math.min(hy - 0.55, y0 + k * h + 0.2); B.rim('#ffffff').p(L.panelW, '#ffffff', 0.5).at(0, y, 0).drum(r, r, 0.36, 0.08, S, { nu: 5, v1: 0.15, top: [L.ferns, '#ffffff', 0.9], t: 1.8 }); B.at(); neonRing(B, D, r * 0.9, y - 0.2, '#d88aff', 0.05, S); if (D && k < n) for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU + k * 0.4, l = 0.5 + ((j * 7) % 5) * 0.12; B.p(0, pick(['#5ab84a', '#7ac85a', '#3a9a4a', '#a8d86a'], j + k), 0.8).at(Math.cos(a) * r * 0.94, y + 0.26 + l * 0.2, Math.sin(a) * r * 0.94, -a, 0, 0.7).ball(0.12, l * 0.5, 0.2, 7, 4); if (j % 3 === 0) B.p(0, pick(['#e8443c', '#ffb02c', '#c86ae0', '#ffffff'], j + k), 0.4).at(Math.cos(a) * r * 1.0, y + 0.34, Math.sin(a) * r * 1.0).ball(0.13, 0.14, 0.13, 8, 5); } } for (let k = 0; k < 6; k++) { const a = k * TAU / 6; B.p(0, '#ffffff', 0.4, 0.1).at(Math.cos(a) * r * 0.86, 0, Math.sin(a) * r * 0.86).cyl(0.09, 0.09, H - 0.6, 0, D ? 8 : 5, { noB: 1 }); }
    B.rim('#ffffff').p(L.panelW, '#ffffff', 0.5).at().drum(r, r, 0.5, 0.08, S, { y: hy - 0.25, nu: 5, v1: 0.2, t: 2, top: [L.panelW, '#e4f4e4', 0.5] });
  } else { // the reactor: its core shines through between the bands
    B.p(L.plasma, '#ffffff', 0.4, 0, 1.5).at().rings([[r * 0.88, y0, 1, 0], [r * 0.88, hy - 0.5, 1, 0]], S, { nu: 7, v1: H / 2.5 }); for (let k = 0; k <= n; k++) { const y = Math.min(hy - 0.7, y0 + k * h + 0.3); B.p(L.panel, k % 2 ? '#8a8e9a' : '#a87050', 0.45, 0.4).at(0, y, 0).drum(r * 0.99, r * 0.99, 0.62, 0.08, S, { nu: 6, v1: 0.26 }); if (k < n) B.lamp(0, h * 0.5, 0, '#ff9a4a', 2.8); } for (let k = 0; k < 8; k++) { const a = k * TAU / 8; B.p(...IRON).at(Math.cos(a) * r * 0.93, 0, Math.sin(a) * r * 0.93, -a).box(0.2, H - 0.8, 0.34, 0.03); }
    B.rim('#ffffff').p(L.hazard, '#ffffff', 0.5).at().drum(r, r, 0.5, 0.06, S, { y: hy - 0.25, nu: 6, v1: 0.3, t: 2, top: [L.steel, '#c8ccd4', 0.45, 0.5] });
  }
  B.at();
}

// ---------------------------------------------------------------- what throws one on: its base stands still, the pad jumps
function throwBase(B, c, D, F) {
  const z = c.zone, { hx, hz, hy } = c, y = -hy - 0.1, P = PAL[z], out = OUT.has(z), F1 = out ? y - 1.6 : F, h = y - F1; if (h < 0.1) return;
  B.rim(RIMC[z]); const n = D ? 20 : 11;
  // a catapult: a box with a lit gauge, a coil in it
  if (h > 1.1) { B.p(z === RING || z === CONTROL ? L.panel : L.greeb, z === RING ? '#7a7ad8' : z === CONTROL ? '#7a98d0' : '#dfe4ec', 0.5, 0.35).at(0, (F1 + y - 0.8) / 2, 0).slab(hx * 1.8, h - 0.8, hz * 1.8, 0.1, { t: 2.2 }); B.at(); dashBox(B, hx * 0.9 + 0.004, hz * 0.9 + 0.004, y - 1.05, LIGHT[z], 0.16); for (const s of [-1, 1]) for (const e of [-1, 1]) B.p(...CHROME).at(s * hx * 0.78, y - 0.6, e * hz * 0.78).cyl(0.11, 0.11, 0.9, 0.02, D ? 9 : 5); }
  else B.p(...DARK).at(0, F1 + 0.08, 0).cyl(1.1, 1.0, 0.16, 0.03, n);
  B.at(); coil(B, D, Math.max(F1, y - 0.85), y, 0.62, pick(P, 0), { m: 0.3 }); if (out) for (const s of [-1, 1]) thruster(B, D, F1 + 0.05, 0.4, LIGHT[z], s * hx * 0.5, 0);
}
/** the pad itself (it moves): arrows the way it throws */
export function padFor(B, c, D) {
  const { hx, hz, hy } = c, z = c.zone; B.at().shade(1).rim(RIMC[z]).p(0, pick(PAL[z], 0), 0.35, 0.1).slab(hx * 2, hy * 2, hz * 2, 0.08, { top: [0, '#141a28', 0.5] }); neonBox(B, hx, hz, 0, LIGHT[z], 0.12);
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) B.p(0, LIGHT[z], 0.4, 0, 1.2 + k * 0.8).at(s * hx * 0.3, hy + 0.01, (k - 1) * hz * 0.55, s * 0.72).slab(hx * 0.78, 0.014, 0.17, 0); void D; B.at().lamp(0, 0.1, 0, LIGHT[z], 2.6);
}

// ---------------------------------------------------------------- what moves: each in its own frame (top at hy)
export function moverFor(B, c, D, yw = 0, e = null) {
  const { hx = 1, hz = 1, hy, r = 1 } = c, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2, t = c.tint || 0, S = seg(D, r), P = PAL[z], C = pick(P, t), y = -hy;
  B.at().shade(1).rim(RIMC[z]);
  switch (c.type) {
    case 'ferry': {
      const F = low(c), out = OUT.has(z); B.p(...deck(z)).slab(w, H, d, 0.04, { t: DECK[z][4] });
      if (out) { // a small open ship
        const a = z === MAST ? '#8a7af0' : '#e8702c'; B.rim('#ffffff').p(L.panel, '#f4f6fa', 0.3, 0.15).at(0, y - 0.34, 0).slab(w * 0.96, 0.66, d * 1.04, 0.22, { t: 2.6 }); B.p(0, a, 0.35).at(0, y - 0.3, 0).slab(w * 0.97, 0.16, d * 1.05, 0.04); B.p(0, '#101828', 0.1, 0.4).at(0, y - 0.26, d * 0.52).ball(w * 0.3, 0.26, 0.24, D ? 14 : 8, 7); for (const s of [-1, 1]) { B.p(L.panel, a, 0.35, 0.1).at(s * (hx + 0.45), y - 0.4, -hz * 0.3, 0, 0, s * -0.24).slab(1.1, 0.12, d * 0.55, 0.04, { t: 2 }); B.p(...CHROME).at(s * (hx + 0.86), y - 0.52, -hz * 0.36, 0, U).cyl(0.26, 0.3, d * 0.5, 0.05, D ? 12 : 7); lamp(B, s * (hx + 0.86), y - 0.52, -hz * 0.36 - d * 0.26, LIGHT[z], 0.2, 2.4); lamp(B, s * hx * 0.7, y - 0.3, d * 0.54, '#fff4d0', 0.1, 1.5); } }
      else if (z === GREEN) { // a barge that waters the beds
        B.rim('#ffffff').p(L.panelW, '#ffffff', 0.4).at(0, y - 0.3, 0).slab(w * 0.98, 0.6, d * 1.04, 0.2, { t: 2.4 }); B.p(L.water, '#d8ffff', 0.2, 0, 0.5); for (const s of [-1, 1]) B.at(s * (hx + 0.2), y - 0.36, 0, 0, U).cyl(0.26, 0.26, d * 0.92, 0.05, D ? 12 : 7, { v1: 1 }); for (const s of [-1, 1]) lamp(B, s * hx * 0.7, y - 0.26, d * 0.53, '#d88aff', 0.1, 1.5); if (D) for (const s of [-1, 1]) for (let k = 0; k < 5; k++) B.p(0, k % 2 ? '#5ab84a' : '#7ac85a', 0.8).at(s * hx * 1.0, y + 0.02, (k - 2) * d * 0.2, 0, 0, s * -0.6).ball(0.24, 0.06, 0.18, 7, 4); }
      else { // the crane's own trolley, the wagon of the coolant
        B.p(L.hazard, '#ffffff', 0.5).at(0, y - 0.12, 0).slab(w * 1.01, 0.24, d * 1.01, 0.04, { t: 1.6 }); B.rim('#ffffff').p(L.greeb, z === REACTOR ? '#d8b0a0' : '#dfe4ec', 0.5, 0.4).at(0, y - 0.5, 0).slab(w * 0.9, 0.56, d * 0.92, 0.1, { t: 2 }); for (const s of [-1, 1]) for (const k of [-1, 1]) B.p(...CHROME).at(s * hx * 0.94, y - 0.66, k * hz * 0.6, 0, 0, U).cyl(0.3, 0.3, 0.2, 0.05, D ? 14 : 8); for (const s of [-1, 1]) lamp(B, s * hx * 0.6, y - 0.4, hz + 0.02, '#fff0c0', 0.11, 1.6); }
      B.at(); if (!out && F < y - 1) B.p(...IRON).at(0, (F + y - 0.7) / 2, 0).cyl(0.2, 0.16, y - 0.7 - F, 0, 9, { noB: 1 }); B.at(); dashBox(B, hx + 0.004, hz + 0.004, 0, LIGHT[z], 0.12); return true;
    }
    case 'elev': {
      B.p(...deck(z)).slab(w, H, d, 0.05, { t: DECK[z][4] }); B.p(EDGE[z][0], EDGE[z][1], 0.5).at(0, y - 0.14, 0).slab(w * 0.96, 0.28, d * 0.96, 0.04, { t: 1.8 }); B.p(...IRON).at(0, y - 0.36, 0).slab(w * 0.6, 0.18, d * 0.6, 0.04); for (const s of [-1, 1]) { B.at(s * (hx + 0.1), 0, 0).slab(0.24, 0.42, 0.46, 0.04); } B.at(); dashBox(B, hx + 0.004, hz + 0.004, 0, LIGHT[z], 0.14); if (OUT.has(z)) thruster(B, D, y - 0.4, 0.5, LIGHT[z]); return true;
    }
    case 'wheel': { // of the great ring: a capsule; of the gear: a tray
      if (z === RING) { const K = Math.round((c.phase || 0) * 7) + t, col = pick(['#ff6af0', '#5ad0ff', '#a07aff', '#ffffff'], K), h = 0.9; B.rim('#ffffff').p(L.panel, '#c8c8ff', 0.3, 0.35).slab(w, H, d, 0.05, { t: 2.2 }); B.p(0, '#22264a', 0.2, 0.4).at(0, y - h * 0.5, 0).slab(w * 0.86, h, d * 0.86, 0.2); B.p(0, col, 0.2, 0, 1.2).at(0, y - h * 0.5, 0).slab(w * 0.88, 0.22, d * 0.88, 0.05); neonBox(B, hx + 0.004, hz + 0.004, 0, col, 0.1); B.lamp(0, -h, 0, col, 1.9); }
      else { B.p(...deck(z)).slab(w, H, d, 0.05, { t: 2 }); B.p(L.hazard, '#ffffff', 0.5).at(0, y - 0.1, 0).slab(w * 0.97, 0.2, d * 0.97, 0.03, { t: 1.6 }); B.at(); dashBox(B, hx + 0.004, hz + 0.004, 0, LIGHT[z], 0.1); }
      B.p(...IRON).at(0, -0.2, hz - 0.02).slab(0.34, 0.26, 0.24, 0.03); B.at(); return true;
    }
    case 'plate': plate(B, c, D, yw); return true;
    case 'bridge': {
      const k = c.seg || 0; if (z === GREEN) B.rim('#d8ffc0').p(L.panelW, k % 2 ? '#ffffff' : '#d8f4d8', 0.5).slab(w, H, d, 0.04, { t: 1.6, top: [k % 3 === 1 ? L.ferns : L.panelW, '#ffffff', 0.7] }); else if (z === REACTOR) B.p(L.grate, '#ffffff', 0.5, 0.4).slab(w, H, d, 0.03, { t: 1.6 }); else B.rim('#ffffff').p(0, pick(['#ff9a7a', '#f4ede2', '#7ad0c8'], k), 0.5).slab(w, H, d, 0.05, { top: [L.felt, pick(['#ff9a7a', '#f4ede2', '#7ad0c8'], k), 0.8], t: 1.6 }); B.at(); return true;
    }
    case 'page': { // the deck at the end of a long arm
      B.p(...deck(z)).slab(w, H, d, 0.05, { t: DECK[z][4] }); B.rim('#ffffff', 0.3).p(0, C === '#ffffff' || C === '#3a424e' ? pick(P, 0) : C, 0.3, 0.15).at(0, y - 0.18, 0).slab(w * 1.02, 0.36, d * 1.02, 0.1); B.at(); dashBox(B, hx + 0.004, hz + 0.004, 0, LIGHT[z], 0.14); B.p(...IRON).at(0, y - 0.5, 0, 0, 0, U).cyl(0.3, 0.3, 0.8, 0.05, D ? 14 : 8); B.at(); return true;
    }
    case 'ship': ship(B, c, D); return true;
    case 'disc': disc(B, c, D); return true;
    case 'car': { // of the monorail: one stands in it as on a sleigh
      const a = pick(z === ROBOT ? ['#ff9a1c', '#2a9ab8', '#e8483a'] : z === REACTOR ? ['#e8302c', '#ffc21c', '#5a606c'] : ['#e8702c', '#f0f2f5', '#3a7ab8'], t);
      B.rim('#ffffff', 0.3).p(L.steel, '#dfe4ec', 0.4, 0.4).slab(w, H, d, 0.04, { t: 1.8 }); B.p(0, a, 0.2, 0.25).at(0, y - 0.2, 0).slab(w * 1.02, 0.42, d * 0.98, 0.14); B.at(0, y - 0.2, hz * 0.98, 0, U).cyl(hx * 0.8, hx * 0.36, 0.62, 0.1, D ? 14 : 8); for (const s of [-1, 1]) { B.p(L.dash, LIGHT[z], 0.4, 0, 2.6).at(s * (hx * 1.02 + 0.012), y - 0.2, 0, s * U); pic(B, d * 0.8, 0.12, [0, 0.4, 3, 0.6]); } for (const s of [-1, 1]) lamp(B, s * hx * 0.5, y - 0.16, hz * 1.02 + 0.3, '#fff4c8', 0.12, 1.7); return true;
    }
    case 'fold': fold(B, c, D); return true;
    default: void e; return false;
  }
}

function ship(B, c, D) { // the great swing: a shuttle; the deck is its back
  const { hx, hz, hy } = c, y = -hy; B.rim('#ffffff').p(L.panel, '#ffffff', 0.35, 0.2).slab(hx * 2, hy * 2, hz * 2, 0.05, { t: 2.6 });
  B.at(0, y - 0.55, 0); bar(B, hx * 1.06, 0.62, hz * 1.02, [L.panel, '#e8ecff', 0.3, 0.2], [0, '#22264a', 0.4, 0.3], { c: 0.3, t: 2.8 });
  B.p(L.panel, '#ffffff', 0.3, 0.15).at(0, y - 0.42, hz * 0.98).ball(hx * 1.02, 0.68, 1.0, D ? 22 : 12, D ? 12 : 8); B.p(0, '#0c1424', 0.08, 0.5).at(0, y + 0.1, hz * 0.98 + 0.5, 0, 0.42).ball(hx * 0.6, 0.17, 0.4, D ? 16 : 9, 8);   // (its nose: closed, and lower than the deck, for one leaps off over it)
  for (const s of [-1, 1]) { B.p(L.panel, '#8a5af0', 0.3, 0.2).at(s * (hx + 0.7), y - 0.9, -hz * 0.36, 0, 0, s * 0.16).slab(1.5, 0.16, hz * 1.1, 0.05, { t: 2.2 }); B.p(...CHROME).at(s * hx * 0.5, y - 0.55, -hz * 1.02 - 0.3, 0, U).lathe([[0.32, -0.3], [0.46, 0.3]], D ? 16 : 9); lamp(B, s * hx * 0.5, y - 0.55, -hz * 1.02 - 0.42, '#ff8af8', 0.3, 3.2); B.p(...CHROME).at().tube([[s * (hx - 0.06), y - 0.1, 0], [s * (hx + 0.62), y - 0.1, 0]], 0.1, 6); B.p(L.dash, '#5ad0ff', 0.4, 0, 2.6).at(s * (hx * 1.06 + 0.01), y - 0.55, 0, s * U); pic(B, hz * 1.7, 0.16, [0, 0.4, 5, 0.6]); }
  B.p(L.arrow, '#c8b0ff', 0.45).at(); topPic(B, hx * 0.6, hx * 0.6, hy + 0.006); neonBox(B, hx, hz, 0, '#ff6af0', 0.08); B.at();
}

function disc(B, c, D) { // a turning floor, a column in its middle and things to go round
  const { r, hy } = c, z = c.zone, S = D ? 44 : 22, A = c.att, col = A[0], fig = A.slice(1), P = PAL[z], y = hy, h = col.y1 - hy;
  const top = { [LIVING]: [L.dish, '#ffffff', 0.3], [LAB]: [L.petri, '#ffffff', 0.3, 0, 0.12], [RING]: [L.waves, '#a07aff', 0.35, 0, 0.9], [CONTROL]: [L.galaxy, '#ffffff', 0.35, 0, 1.2] }[z] || [L.panel, '#ffffff', 0.4];
  B.rim('#ffffff').p(...(z === LIVING ? [0, '#ff9a7a', 0.4] : z === LAB ? CHROME : [0, '#22264a', 0.3, 0.4])).drum(r, r, hy * 2, 0.07, S, { nu: 12, v1: 0.16, top, f: [0, 0, 1, 1] }); dashRing(B, D, r + 0.014, 0, LIGHT[z], 0.16, S);
  if (z === LIVING) { // the table they all sat at: a great pepper mill in the middle
    B.p(L.panelW, '#ffffff', 0.45).at(0, y, 0).lathe([[col.r, 0], [col.r * 0.8, h * 0.3], [col.r * 0.96, h * 0.7], [col.r * 0.7, h]], D ? 18 : 10, { nu: 2 }); B.p(0, '#2aa8a0', 0.4).at(0, y + h + 0.3, 0).ball(col.r * 0.9, 0.4, col.r * 0.9, D ? 16 : 9, 8); B.p(...CHROME).at(0, y + h + 0.78, 0).ball(0.14, 0.14, 0.14, 8, 6);
  } else if (z === LAB) { B.p(L.dna, '#ffffff', 0.35, 0, 1).at(0, y + h / 2, 0).cyl(col.r * 0.96, col.r * 0.96, h, 0, D ? 18 : 10, { nu: 2, v1: 1, noB: 1 }); B.p(...CHROME); for (const e of [0.14, h - 0.12]) B.at(0, y + e, 0).cyl(col.r * 1.08, col.r * 1.08, 0.28, 0.05, D ? 18 : 10); B.p(0, '#7ae8ff', 0.2, 0, 1.6).at(0, y + h + 0.34, 0).ball(0.4, 0.4, 0.4, 14, 9).lamp(0, 0, 0, '#7ae8ff', 3); }
  else { B.p(L.panel, z === RING ? '#6a5ae0' : '#5a7ac0', 0.3, 0.4).at(0, y + h / 2, 0).cyl(col.r, col.r * 0.8, h, 0, D ? 18 : 10, { nu: 2, v1: h / 2.4, noB: 1 }); const q = LIGHT[z]; for (let k = 1; k < 4; k++) { B.p(0, q, 0.4, 0, 2.4).at(0, y + (k / 4) * h, 0).rings([[col.r * (1.02 - 0.05 * k), -0.06, 1, 0], [col.r * (1.02 - 0.05 * k), 0.06, 1, 0]], D ? 18 : 10); } B.p(...(z === RING ? [0, '#ff6af0', 0.15, 0, 1.4] : [L.starmap, '#8ac8ff', 0.3, 0, 1.6])).at(0, y + h + 0.72, 0).ball(0.72, 0.72, 0.72, D ? 20 : 10, D ? 12 : 7).lamp(0, 0, 0, q, 5); B.p(...CHROME).at(0, y + h + 0.72, 0, 0.4, 0.4).ring(1.05, 0.045, D ? 30 : 16, 6); }
  fig.forEach((q, k) => { const H = q.y1 - q.y0, a = Math.atan2(q.x, q.z), C = pick(P.filter((e) => e !== '#ffffff' && e !== '#f4ede2' && e !== '#1c2a4a'), k);
    const put = (dx, dy, dz, ...e) => { const cs = Math.cos(a + U), sn = Math.sin(a + U); return B.at(q.x + cs * dx + sn * dz, y + dy, q.z - sn * dx + cs * dz, a + U, ...e); };
    if (z === LIVING) { // chairs with their backs to one
      B.rim(C).p(L.felt, C, 0.9); put(0, H * 0.44, 0).slab(0.62, 0.16, 0.62, 0.06); put(-0.28, H * 0.74, 0).slab(0.14, H * 0.5, 0.62, 0.06); B.p(...CHROME); put(0, H * 0.2, 0).cyl(0.06, 0.06, H * 0.4, 0, 7); put(0, 0.04, 0).cyl(0.26, 0.2, 0.08, 0.02, 12);
    } else if (z === LAB) { B.p(0, pick(['#5affc8', '#ff7ab8', '#ffd84a', '#7ab8ff'], k), 0.12, 0, 0.8); put(0, 0, 0).lathe([[0.3, 0.02], [0.34, 0.1], [0.2, H * 0.55]], 14); B.p(0, '#e8f8ff', 0.06, 0.1, 0.15); put(0, 0, 0).lathe([[0.2, H * 0.55], [0.11, H * 0.7], [0.11, H * 0.94], [0.16, H]], 14); B.lamp(0, H * 0.3, 0, pick(['#5affc8', '#ff7ab8', '#ffd84a', '#7ab8ff'], k), 1.4); }
    else if (z === RING) { B.p(0, '#22264a', 0.3, 0.4); put(0, 0.12, 0).cyl(0.32, 0.24, 0.24, 0.04, 12); B.p(0, C, 0.2, 0, 1.2); put(0, H * 0.6, 0).ball(0.3, 0.3, 0.3, 12, 8).lamp(0, 0, 0, C, 1.8); B.p(...CHROME); put(0, H * 0.6, 0, 0.4).ring(0.44, 0.04, D ? 20 : 12, 5); put(0, H * 0.24, 0).cyl(0.05, 0.05, H * 0.3, 0, 6); }
    else { // small planets on their stalks
      B.p(...CHROME); put(0, H * 0.3, 0).cyl(0.04, 0.04, H * 0.6, 0, 6); put(0, 0.04, 0).cyl(0.24, 0.18, 0.08, 0.02, 12); B.p(k % 2 ? L.moon : 0, pick(['#ff9a5a', '#5ab8ff', '#ffd88a', '#c8a0ff', '#8affc8'], k), 0.5, 0, 0.3); put(0, H * 0.76, 0).ball(0.33, 0.33, 0.33, 14, 9); if (k % 3 === 0) { B.p(0, '#ffe0b0', 0.4, 0, 0.4); put(0, H * 0.76, 0, 0.3).rings([[0.42, 0, 0, 1], [0.6, 0, 0, 1]].reverse(), 18); put(0, H * 0.76, 0, 0.3).rings([[0.42, -0.005, 0, -1], [0.6, -0.005, 0, -1]], 18); } } });
  B.at(); post(B, z, D, low(c), -hy, 0.9); if (low(c) < -hy - 0.8) { B.p(...IRON).at(0, -hy - 0.24, 0).cyl(r * 0.8, r * 0.36, 0.44, 0.04, S); B.at(); }
}

// one of a line that goes by
function plate(B, c, D, yw) {
  const { r, hy } = c, z = c.zone, t = c.tint || 0, S = seg(D, r), y = -hy, H = hy * 2; if (!OUT.has(z)) B.p(...IRON).at(0, y - 0.6, 0).cyl(0.1, 0.1, 0.6, 0, 7);
  B.at(); switch (z) {
    case LIVING: B.rim('#ffffff').p(0, '#ffffff', 0.2).lathe([[r * 0.56, y - 0.1], [r * 0.95, hy - 0.08], [r, hy - 0.02], [r * 0.98, hy]], S); if (t % 3 === 0) B.p(L.pizza, '#ffffff', 0.6); else B.p(L.dish, ['', '#ffffff', '#ffe0d0'][t % 3], 0.25); B.disc(r * 0.98, hy, S, 1); B.p(0, '#c8ced8', 0.4).disc(r * 0.56, y - 0.1, S, -1); break;
    case LAB: B.p(0, '#e8f8ff', 0.1, 0.1, 0.15).drum(r, r, H, 0.05, S, { top: [L.petri, ['#ffffff', '#c8e8ff', '#ffc8e8'][t % 3], 0.25, 0, 0.2], f: [0, 0, 1, 1] }); neonRing(B, D, r + 0.012, 0, ['#7ae8ff', '#5affc8', '#ff7ab8'][t % 3], 0.08, S); break;
    case ROBOT: B.rim('#ffc070').p(L.steel, pick(['#dfe4ec', '#ffb060', '#c8a890'], t), 0.35, 0.65); lay(B, D ? GEAR14 : GEAR10, r * 1.05, r * 1.05, hy, H, 0, { t: 2.2 }); B.p(0, '#3a424e', 0.4, 0.4).at(0, hy + 0.004, 0).disc(r * 0.34, 0, S, 1); break;
    case REACTOR: B.p(L.hazard, '#ffffff', 0.5).drum(r, r, H, 0.04, S, { nu: 6, v1: 0.2, top: [t % 2 ? L.rad : L.steel, '#ffffff', 0.45, 0.2], ...(t % 2 ? { f: [0, 0, 1, 1] } : { t: 2 }) }); neonRing(B, D, r + 0.012, 0, '#ff8a3a', 0.06, S); break;
    case CONTROL: B.p(0, '#1c2436', 0.4, 0.3).drum(r, r, H, 0.05, S, { top: [[L.radar, L.starmap, L.galaxy][t % 3], '#ffffff', 0.35, 0, 1.2], f: [0, 0, 1, 1] }); neonRing(B, D, r + 0.012, 0, '#5ab8ff', 0.08, S); break;
    case SPACE: B.p(L.foil, '#ffc04a', 0.3, 0.7).lathe([[r * 0.5, y - 0.5], [r * 0.94, y]], S, { nu: 5, v1: 0.5 }); B.p(L.panel, pick(['#ffffff', '#ffd0b0', '#c8d8f0'], t), 0.4, 0.15).drum(r, r, H, 0.05, S, { t: 2.2, top: [L.panel, pick(['#ffffff', '#ffd0b0', '#c8d8f0'], t), 0.4, 0.15] }); B.p(0, '#e8702c', 0.45).disc(r * 0.86, hy + 0.004, S, 1, { ri: r * 0.76 }); thruster(B, D, y - 0.44, 0.34, '#7ae0ff'); break;
    default: B.rim('#ffffff', 0.2, 0.8).p(L.crystal, pick(['#b8a0ff', '#8ae0ff', '#ffb0e8'], t), 0.1, 0.05, 0.45).drum(r, r, H, 0.06, S, { nu: 3, v1: 0.2, t: 2.2 }); B.p(L.glyph, '#ffffff', 0.4, 0, 1.6).at(0, 0, 0, yw).disc(r * 0.7, hy + 0.005, S, 1, { t: 1.8 }); B.at().lathe([[0.03, y - 0.9], [r * 0.7, y]], S, {}); B.lamp(0, y - 0.9, 0, '#b8a0ff', 1.6);
  }
  B.at();
}

/** what falls over and is a bridge then: flat here; its foot at -hz, its top at hz */
function fold(B, c, D) {
  const { hx, hz, hy } = c, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2; B.rim(RIMC[z]);
  if (z === LAB) { // a great thermometer
    B.p(0, '#ffffff', 0.35).slab(w, H, d, 0.08, { top: [L.panelW, '#ffffff', 0.35], t: 2.4 }); B.p(L.scale, '#ffffff', 0.4).at(0, hy + 0.005, 0); B.quad([hx * 0.9, 0, -hz * 0.8], [hx * 0.24, 0, -hz * 0.8], [hx * 0.24, 0, hz * 0.94], [hx * 0.9, 0, hz * 0.94], [0, 0, 0.5, 2]); B.p(0, '#ff4a5a', 0.25, 0, 1).at(0, hy + 0.006, -hz * 0.1).slab(0.26, 0.012, d * 0.7, 0); B.at(0, hy + 0.006, -hz * 0.84).cyl(0.44, 0.44, 0.014, 0, D ? 18 : 10); B.p(0, '#dfe6ee', 0.3).at(0, hy + 0.004, hz * 0.76).slab(0.26, 0.008, d * 0.22, 0);
  } else if (z === RING) { // an antenna with its lit back
    B.p(L.panel, '#8a80f0', 0.3, 0.4).slab(w, H, d, 0.05, { t: 2.6, top: [L.hexg, '#b080ff', 0.35, 0.1, 0.9] }); B.p(...CHROME); for (const s of [-1, 1]) B.at(s * hx * 0.7, -hy - 0.09, 0).slab(0.2, 0.18, d * 0.98, 0.02);
  } else { B.p(L.arrow, '#ffb070', 0.6).slab(w, H, d, 0.04, { t: 2.9 }); B.p(L.hazard, '#ffffff', 0.5); for (const s of [-1, 1]) B.at(s * (hx - 0.1), hy + 0.004, 0).slab(0.2, 0.02, d, 0, { t: 1.4 }); B.p(...IRON); for (const s of [-1, 1]) B.at(s * hx * 0.7, -hy - 0.09, 0).slab(0.2, 0.18, d * 0.98, 0.02); }
  for (const s of [-1, 1]) { B.p(L.dash, LIGHT[z], 0.4, 0, 2.6).at(s * (hx + 0.012), 0, 0, s * U); pic(B, d * 0.96, 0.14, [0, 0.4, Math.round(hz), 0.6]); if (D) for (let k = 0; k < 6; k++) B.at(s * (hx + 0.02), 0, -hz + (k + 0.5) * d / 6).lamp(0, 0, 0, LIGHT[z], 0.9); } B.at();
}

/** what is left of a lit step while it is out: its dark frame */
export function ghostFor(B, c) {
  const C = '#5a6a88', y = c.hy - 0.05; B.at().rim('#8aa0c8').p(0, C, 0.6, 0, 0.25);
  if (c.shape === 'cyl') B.at(0, y, 0).ring(c.r - 0.03, 0.03, 28, 4); else for (const s of [-1, 1]) { B.at(s * (c.hx - 0.02), y, 0).box(0.05, 0.05, c.hz * 2, 0); B.at(0, y, s * (c.hz - 0.02)).box(c.hx * 2, 0.05, 0.05, 0); }
  // what throws the picture up there
  const F = low(c); B.at(); B.p(...DARK).at(0, y - 0.42, 0).lathe([[0.16, -0.1], [0.34, 0.1]], 12); B.p(0, LIGHT[c.zone], 0.4, 0, 2.4).at(0, y - 0.32, 0).disc(0.3, 0, 12, 1).lamp(0, 0.05, 0, LIGHT[c.zone], 1.2); B.at(); post(B, c.zone, true, F, y - 0.5, 0.3); B.at();
}

// ---------------------------------------------------------------- long arms, wheels, cars
/** the arm of a deck that swings over (its axle at 0, the deck R up) or of the shuttle (two arms, on both sides of it) */
export function armFor(B, t, c, D) {
  const R = t.R, z = t.zone; B.at().rim('#ffffff');
  if (t.under) {
    const x = c.hx + 0.62; for (const s of [-1, 1]) { B.p(L.panel, '#8a80f0', 0.35, 0.4).at(s * x, R / 2, 0).slab(0.22, R, 0.44, 0.03, { t: 2 }); B.p(L.dash, '#ff6af0', 0.4, 0, 2.6).at(s * (x + 0.116), R / 2, 0, s * U, 0, U); pic(B, R * 0.9, 0.12, [0, 0.4, Math.round(R), 0.6]); B.p(...CHROME).at(s * x, 0, 0, 0, 0, U).cyl(0.55, 0.55, 0.3, 0.05, D ? 18 : 10); B.p(L.waves, '#ff8af8', 0.4, 0, 2).at(s * (x + 0.16), 0, 0, s * U); B.disc && pic(B, 0.74, 0.74, [0.05, 0.05, 0.95, 0.95]); B.lamp(0, 0, 0.1, '#ff6af0', 2); }
    B.p(...IRON).at(0, 0, 0, 0, 0, U).cyl(0.2, 0.2, t.w * 2 + 0.3, 0.03, 10); B.at(); return;
  }
  const C = { [LAB]: '#ffffff', [ROBOT]: '#ff9a1c', [REACTOR]: '#ffc21c', [CONTROL]: '#3a7af0' }[z] || pick(PAL[z], 0); B.p(L.panel, C, 0.4, 0.2).at(0, R / 2 - 0.3, 0).slab(0.55, R - 1.0, 0.7, 0.08, { t: 2 }); B.p(0, '#3a424e', 0.45, 0.4).at(0, R * 0.5, 0).slab(0.62, 0.5, 0.78, 0.06); B.p(L.panel, C, 0.4, 0.2).at(0, -1.0, 0).slab(0.5, 1.6, 0.6, 0.05, { t: 2 }); B.p(...DARK).at(0, -1.9, 0).slab(1.0, 0.7, 1.0, 0.12);
  B.p(...CHROME).at(0, 0, 0, 0, 0, U).cyl(0.62, 0.62, 0.9, 0.06, D ? 18 : 10); for (const s of [-1, 1]) { B.p(L.dash, LIGHT[z], 0.4, 0, 2.6).at(s * 0.284, R / 2 - 0.3, 0, s * U, 0, U); pic(B, R - 1.6, 0.12, [0, 0.4, Math.round(R), 0.6]); for (let k = 1; k < 6; k++) B.at(s * 0.3, (k / 6) * (R - 0.6), 0).lamp(0, 0, 0, LIGHT[z], 1.1); if (D) B.p(0, '#1c2028', 0.6).at(s * 0.2, R / 2 - 0.3, 0.4).cyl(0.05, 0.05, R - 1.2, 0, 6); } B.at();
}
/** what a car runs on: its frame is the car's, turned with the slope of the track */
export function bogieFor(B, c, D) { const y = -c.track.up; B.at().rim('#ffffff').p(...IRON).at(0, y / 2 - 0.2, 0).slab(0.5, -y - 0.35, c.hz * 1.3, 0.05); B.at(0, y + 0.28, 0).slab(1.1, 0.12, c.hz * 1.7, 0.03); for (const s of [-1, 1]) for (const e of [-1, 1]) { B.p(0, '#d8dce4', 0.3, 0.7).at(s * 0.44, y + 0.22, e * c.hz * 0.66, 0, 0, U).cyl(0.17, 0.17, 0.14, 0.03, D ? 12 : 7); } B.at(); }

/** a wheel in its own middle, in the plane across the way. It stands on the far side of what it carries (+z) and a little lower (HANG): one steps on from in front, and off over its rim. The great ring, or a gear */
export function rimFor(B, w, D) {
  const n = w.ids.length, R = w.R, zz = w.hz + 0.28, ring = w.zone === RING, S = D ? 56 : 28, Q = (a, m, k = zz) => [Math.cos(a) * m, Math.sin(a) * m, k];
  B.at().rim('#ffffff'); if (ring) { B.p(L.panel, '#8a80f0', 0.3, 0.4).at(0, 0, zz, 0, U).ring(R, 0.2, S, D ? 8 : 5, { nu: 16 }); B.p(0, '#ff6af0', 0.4, 0, 2.6).at(0, 0, zz - 0.21, 0, U).ring(R, 0.045, S, 4); B.p(0, '#5ad0ff', 0.4, 0, 2.2).at(0, 0, zz, 0, U).ring(R * 0.55, 0.07, S, 5); }
  else { // (an open gear: one sees through between its spokes)
    const m = Math.round(R * TAU / 0.95), s = R > 4 ? 6 : 5; B.p(L.steel, '#ffb060', 0.4, 0.6).at(0, 0, zz, 0, U).ring(R - 0.2, 0.2, S, D ? 8 : 5, { nu: 14 }); for (let k = 0; k < m; k++) { const a = (k / m) * TAU; B.at(Math.cos(a) * (R + 0.03), Math.sin(a) * (R + 0.03), zz, 0, 0, a).slab(0.34, 0.44, 0.3, 0.05, { t: 1.6 }); }
    for (let k = 0; k < s; k++) { const a = (k / s) * TAU + 0.3, q = (R - 0.2) / 2 + 0.2; B.p(L.hazard, '#ffffff', 0.5).at(Math.cos(a) * q, Math.sin(a) * q, zz, 0, 0, a).slab(R - 0.7, 0.3, 0.16, 0.04, { t: 1.2 }); } B.p(0, '#ffb03a', 0.4, 0, 2.2).at(0, 0, zz - 0.17, 0, U).ring(R - 0.2, 0.05, S, 4); B.p(...IRON).at(0, 0, zz, 0, U).ring(R * 0.42, 0.09, S, 5); }
  for (let k = 0; k < n; k++) { const a = -U + (k / n) * TAU, b = a + Math.PI / n; if (ring) { B.p(...CHROME).at().tube([Q(b, 0.5), Q(b, R)], 0.07, D ? 6 : 4, { open: true }); } B.p(...IRON).at().tube([Q(a, R), Q(a, R, w.hz * 0.7)], 0.09, D ? 6 : 4);
    if (ring) for (let j = 1; j <= 4; j++) { const q = 0.6 + (j / 4) * (R - 0.8), [x, y] = Q(b, q), C = pick(['#ff6af0', '#5ad0ff', '#a07aff'], j + k); B.p(0, C, 0.4, 0, 2.8).at(x, y, zz - 0.1).ball(0.09, 0.09, 0.05, 6, 4).lamp(0, 0, 0, C, 1.1, 0.05 + ((j + k) % 3) * 0.3); } }
  B.p(...CHROME).at(0, 0, zz - 0.06, 0, U).cyl(0.6, 0.6, 0.5, 0.08, D ? 22 : 12); B.p(ring ? L.waves : L.rad, ring ? '#ff8af8' : '#ffffff', 0.4, 0, ring ? 1.8 : 0.2).at(0, 0, zz - 0.33, Math.PI); if (ring) pic(B, 0.8, 0.8, [0.08, 0.08, 0.92, 0.92]); else pic(B, 0.74, 0.74, [0.08, 0.08, 0.92, 0.92]); B.at();
}

// ---------------------------------------------------------------- what one swings on and glides with
export function ropeFor(B, zone, len, D) {
  const n = Math.max(3, Math.round(len / 1.1)); B.at().rim('#ffffff').p(...(zone === GREEN ? [0, '#4a9a3a', 0.8] : zone === LIVING ? [L.plaid, '#ff9a7a', 0.9] : zone === REACTOR ? [L.wound, '#ffffff', 0.4, 0.5] : [L.rubber, '#c8ccd8', 0.7]));
  B.at(0, -len / 2, 0).cyl(0.05, 0.05, len, 0, D ? 8 : 5, { nu: 1, v1: len / 0.4 }); for (let k = 1; k < n; k++) { if (zone === GREEN && D) B.p(0, k % 2 ? '#6ac858' : '#3a9a40', 0.8).at(0.06, -(k / n) * len, 0, k * 1.7, 0, 0.5).ball(0.1, 0.025, 0.07, 7, 4); B.p(0, LIGHT[zone], 0.4, 0, 2.4).at(0, -(k / n) * len + 0.3, 0).cyl(0.075, 0.075, 0.09, 0.02, D ? 8 : 5); if (D || k % 2) B.lamp(0, 0, 0, LIGHT[zone], 0.8); }
  B.p(...CHROME).at(0, -len, 0).cyl(0.11, 0.07, 0.18, 0.02, D ? 12 : 7); B.p(0, pick(PAL[zone], 0), 0.35, 0.1).at(0, -len - 0.2, 0, 0, U).ring(0.1, 0.035, D ? 18 : 10, D ? 7 : 4); B.p(...IRON).at(0, 0.02, 0).cyl(0.1, 0.1, 0.24, 0.03, 8); B.at();
}
export function cableFor(B, z, at, D) {
  const n = D ? 40 : 20, P = Array.from({ length: n + 1 }, (_, k) => at(k / n)); B.p(0, '#8a94a8', 0.4, 0.6).at().tube(P, 0.028, D ? 5 : 3, { open: true });
  const m = Math.round(z.L / 1.6); for (let k = 1; k < m; k++) { const [x, y, zz] = at(k / m), C = k % 3 ? LIGHT[z.zone] : '#ffffff'; B.p(0, C, 0.4, 0, 2.6).at(x, y, zz).ball(0.05, 0.05, 0.05, 5, 4); if (k % 2) B.lamp(0, 0, 0, C, 0.8); } B.at();
}
export function handleFor(B, z, up, J, D) {
  B.at().rim('#ffffff').p(...CHROME); const l = J, C = pick(PAL[z.zone], 0);
  for (const s of [-1, 1]) B.tube([[s * 0.05, 0.02, 0], [s * 0.27, -l, 0]], 0.016, 5, { open: true }); B.p(L.rubber, '#ffffff', 0.7).at(0, -J, 0, 0, 0, U).cyl(0.03, 0.03, 0.64, 0.006, 10, { v1: 2 }); B.p(0, '#ff8a3a', 0.4); for (const s of [-1, 1]) B.at(s * 0.32, -J, 0, 0, 0, U).cyl(0.042, 0.042, 0.05, 0.01, 10);
  if (up) { // a drone with six fans carries one up
    B.p(0, '#f4f6fa', 0.3, 0.1).at(0, 0.7, 0).ball(0.7, 0.46, 0.7, D ? 18 : 10, D ? 10 : 6); B.p(0, C, 0.35).at(0, 0.86, 0).ball(0.5, 0.42, 0.5, D ? 16 : 9, 8); B.p(0, '#101828', 0.1, 0.4).at(0, 0.66, 0.52).ball(0.34, 0.2, 0.26, 12, 7); for (const s of [-1, 1]) lamp(B, s * 0.13, 0.66, 0.78, '#8affc8', 0.06, 1);
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6, x = Math.cos(a) * 1.35, zz = Math.sin(a) * 1.35; B.p(...IRON).at().tube([[Math.cos(a) * 0.6, 0.74, Math.sin(a) * 0.6], [x, 0.9, zz]], 0.05, 5); B.p(0, C, 0.35, 0.15).at(x, 0.94, zz).ring(0.44, 0.055, D ? 18 : 10, 5); B.p(0, '#e8f0ff', 0.4).at(x, 0.95, zz, k).box(0.8, 0.02, 0.07, 0); B.at(x, 0.95, zz, k + U).box(0.8, 0.02, 0.07, 0); B.lamp(0, -0.1, 0, '#d88aff', 1); } B.p(...IRON).at(0, 0.18, 0).cyl(0.1, 0.16, 0.36, 0.02, 8); B.at(0, 0.3, 0).lamp(0, 0, 0, '#ffffff', 1.4);
  } else { // a trolley with a star
    B.p(...IRON).at(0, 0.04, 0, 0, 0, U).cyl(0.1, 0.1, 0.07, 0.01, 12); B.p(0, C, 0.35).at(0, 0.02, 0).slab(0.12, 0.16, 0.36, 0.03); for (const f of [0, Math.PI]) { B.p(0, '#7ae8ff', 0.35, 0, 1.8).at(0, 0.3, 0, f).cut(STAR5, 0.24, 0.24, 0.07); } B.lamp(0, 0, 0, '#7ae8ff', 1.4);
  }
  B.at();
}
/** an energy cell */
export function idolFor(B) {
  B.at().rim('#ffffff'); B.p(0, '#7affe8', 0.15, 0, 2.2).at(0, 0.55, 0).cyl(0.25, 0.25, 0.62, 0.05, 14); B.p(L.lines, '#ffffff', 0.4, 0, 1.6).rings([[0.256, -0.2, 1, 0], [0.256, 0.2, 1, 0]], 14, { v1: 0.5 });
  for (const s of [-1, 1]) { B.p(...GOLD).at(0, 0.55 + s * 0.42, 0).facets(s > 0 ? [[0.36, -0.12], [0.4, 0], [0.26, 0.16]] : [[0.26, -0.16], [0.4, 0], [0.36, 0.12]], 6); B.lid(s > 0 ? 0.26 : 0.36, s > 0 ? 0.16 : 0.12, 6, 1).lid(s > 0 ? 0.36 : 0.26, s > 0 ? -0.12 : -0.16, 6, -1); B.p(...CHROME).at(0, 0.55 + s * 0.62, 0).cyl(0.12, 0.12, 0.1, 0.02, 10); }
  for (let k = 0; k < 3; k++) { const a = k * TAU / 3; B.p(...GOLD).at(Math.cos(a) * 0.31, 0.55, Math.sin(a) * 0.31, -a).slab(0.05, 0.72, 0.09, 0.01); } B.at();
}

// ---------------------------------------------------------------- what goes with them and stands still, in the world's frame
export function extras(B, level, C, D, s0, s1) {
  const f = level.features, cols = level.colliders, on = (s) => s >= s0 && s < s1, sAt = (x, z) => C.project(x, z).s, yawOf = (o) => Math.atan2(o.ux, o.uz);
  // the slot something slides along, from here to there
  const slot = (ax, az, bx, bz, F, w, zi) => { if (OUT.has(zi)) return; const l = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az); B.base((ax + bx) / 2, F, (az + bz) / 2, yaw).rim('#ffffff').p(...STEEL).at(0, 0.06, 0).slab(w * 2.6, 0.12, l + 1.6, 0.02, { t: 1.6 }); B.p(0, '#10131c', 0.95).at(0, 0.124, 0).slab(w, 0.008, l + 0.9, 0); for (const s of [-1, 1]) { B.p(0, LIGHT[zi], 0.4, 0, 1.6).at(s * w * 1.3, 0.1, 0).box(0.04, 0.05, l + 1.5, 0); } B.at(); };
  for (const q of f.ferries) if (on(cols[q.id].s)) slot(q.ax, q.az, q.bx, q.bz, C.W(cols[q.id].s), 0.5, q.zone);
  for (const c of level.dynamic) if (c.kind === 'mover' && c.type !== 'ferry' && !c.still && on(c.s) && (c.ax !== c.bx || c.az !== c.bz)) slot(c.ax, c.az, c.bx, c.bz, C.W(c.s), 0.34, c.zone);
  // the towers of the lifts: two rails with lights that run up them, a bar over them
  for (const e of f.elevs) if (on(cols[e.id].s)) {
    const z = e.zone, out = OUT.has(z), F = out ? Math.min(e.y0, e.y1) - 1.6 : C.W(cols[e.id].s), H = e.y1 + 2.9 - F; B.base(e.x, F, e.z, yawOf(e)).rim('#ffffff');
    for (const s of [-1, 1]) { const x = e.post[s < 0 ? 0 : 1][0]; B.p(L.panel, { [HANGAR]: '#ffb070', [LAB]: '#ffffff', [SPACE]: '#e8ecf2', [ROBOT]: '#ff9a1c', [MAST]: '#a8a0ff' }[z] || pick(PAL[z], 0), 0.4, 0.25).at(s * x, H / 2, 0).slab(0.3, H, 0.4, 0.04, { t: 2 }); B.p(L.dash, LIGHT[z], 0.4, 0, 2.8).at(s * x, H / 2, -0.21, Math.PI, 0, U); pic(B, H * 0.98, 0.16, [0, 0.4, Math.round(H / 2), 0.6]); B.p(...CHROME).at(s * (x - 0.17), H / 2, 0).box(0.05, H, 0.16, 0); const n = Math.round(H / 1.6); for (let k = 0; k < n; k++) B.at(s * x, (k + 0.5) * 1.6, -0.22).lamp(0, 0, 0, LIGHT[z], 1.1); if (out) { B.at(); thruster(B, D, 0.05, 0.36, LIGHT[z], s * x, 0); } }
    { const [[a], [b]] = e.post; B.p(0, pick(PAL[z], 0), 0.4).at((b - a) / 2, H, 0).slab(a + b + 0.7, 0.4, 0.5, 0.06); if (out) B.at((b - a) / 2, 0.1, 0).slab(a + b + 0.3, 0.2, 0.3, 0.04); } B.p(L.signs, '#ffffff', 0.4, 0, 1.6).at(0, H + 0.45, 0, Math.PI); B.slab(2.6, 0.52, 0.12, 0.02, { f: part(10, 2, 6), top: [0, '#101420', 0.6] }); B.at();
  }
  // behind the wheels: the legs they hang on (on the far side: the way on is free)
  for (const w of f.wheels) if (on(w.s)) {
    const F = C.W(w.s), h = w.y - F, off = w.legs ? w.legs.off : w.hz + 0.85, q = w.legs ? w.legs.w : Math.min(1.7, w.R * 0.5), z = w.zone; B.base(w.x, F, w.z, yawOf(w)).rim('#ffffff'); const r = w.R > 4 ? 0.26 : 0.18;
    for (const s of [-1, 1]) { B.p(z === RING ? L.panel : L.hazard, z === RING ? '#8a80f0' : '#ffffff', 0.45, 0.2).at().tube([[0, h, off], [s * q, 0, off]], r, D ? 9 : 5, { t: 1.6 }); B.p(...IRON).at(s * q, 0.16, off).cyl(r * 2.8, r * 2.4, 0.32, 0.04, D ? 12 : 7); }
    B.p(...IRON).at(0, h * 0.5, off).box(q * 1.05, r, r, 0.02); B.at(0, h, (off - w.hz) / 2, 0, U).cyl(r * 1.1, r * 1.1, Math.abs(off) - w.hz + 0.4, 0.03, 10); B.at(0, h, off, 0, U).cyl(r * 2.2, r * 2.2, 0.4, 0.05, D ? 14 : 8); B.at();
  }
  // the lines that go by: out of a hatch, along a beam, into another
  for (const l of f.lines) {
    const s = sAt((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2); if (!on(s)) continue; const F = C.W(s), z = l.zone, out = OUT.has(z), yaw = yawOf(l), S = D ? 24 : 13;
    for (const [x, zz] of [[l.x0, l.z0], [l.x1, l.z1]]) { const h = l.top - 1.5 - F; if (out) { const y = l.top - 1.5; B.base(x, y, zz, yaw).rim('#ffffff'); B.p(L.panel, z === MAST ? '#a8a0ff' : '#e8ecf2', 0.4, 0.3).at().lathe([[0.5, -1.7], [1.2, -1.1], [1.54, 0]], S, { nu: 6, v1: 0.8 }); B.at(); thruster(B, D, -1.6, 0.5, LIGHT[z]); B.p(0, '#0c0e18', 0.95).disc(1.5, 0, S, 1); B.p(0, LIGHT[z], 0.4, 0, 2.4).at(0, 0.02, 0).ring(1.54, 0.09, S, 6); B.at(); dashRing(B, D, 1.45, -0.42, LIGHT[z], 0.16, S); } else { B.base(x, F, zz, yaw).rim('#ffffff'); if (h > 0.2) B.p(L.greeb, z === LIVING ? '#ffffff' : z === LAB ? '#e8f4ff' : pick(['#dfe4ec', '#c8ccd8'], 0), 0.5, 0.3).at().lathe([[1.5, 0], [1.42, h * 0.5], [1.56, h]], S, { nu: 3, v1: Math.max(0.4, h / 3) }); B.p(0, '#0c0e18', 0.95).disc(1.5, h, S, 1); B.p(0, LIGHT[z], 0.4, 0, 2.4).at(0, h, 0).ring(1.54, 0.09, S, 6); B.at(); if (h > 0.8) dashRing(B, D, 1.58, h - 0.3, LIGHT[z], 0.16, S); } B.at(); }
    if (out) continue; const L1 = l.L - 3.3, y = l.top - 0.86; B.base((l.x0 + l.x1) / 2, F, (l.z0 + l.z1) / 2, yaw).p(...IRON).at(0, y - F, 0).slab(0.5, 0.18, L1, 0.03); for (const s2 of [-1, 1]) B.p(0, LIGHT[z], 0.4, 0, 2.2).at(s2 * 0.26, y - F, 0).box(0.03, 0.08, L1, 0); B.at(); const n = Math.max(2, Math.round(L1 / 7)); for (let k = 0; k < n; k++) post(B, z, D, 0, y - F - 0.09, 0.26, 0, ((k + 0.5) / n - 0.5) * L1);
  }
  // what a bridge that falls stands on when it is down
  for (const q of f.topples) { const c = cols[q.id]; if (!on(c.s)) continue; const z = q.zone; for (const e of [0.35, 0.68, 0.99]) { const x = q.x0 + q.ux * q.H * e, zz = q.z0 + q.uz * q.H * e; B.base(x, 0, zz, yawOf(q)); post(B, z, D, C.W(sAt(x, zz)), q.y - (z === LAB ? 0 : 0.19), 0.26); } B.base(q.x0, C.W(c.s), q.z0, yawOf(q)).rim('#ffffff').p(EDGE[z][0], EDGE[z][1], 0.6).at(0, (q.y - C.W(c.s)) / 2, -0.4).slab(c.hx * 1.8, q.y - C.W(c.s), 0.6, 0.04, { t: 2.2 }); B.p(...IRON).at(0, q.y - C.W(c.s) + 0.1, -0.06, 0, 0, U).cyl(0.13, 0.13, c.hx * 2.1, 0.02, 10); B.at(); }
  // bridges: a post at every corner with a lamp on it, rails along the sides
  for (const b of level.bridges) {
    const c0 = cols[b.ids[0]]; if (!on(c0.s)) continue; const yaw = Math.atan2(b.dir.x, b.dir.z), nx = Math.cos(yaw), nz = -Math.sin(yaw), z = b.zone;
    for (const s of [-1, 1]) { const o = s < 0 ? 0 : 1, w = 0.8, wa = b.post[0][o][0], wb = b.post[1][o][0]; for (const [x, zz, t0, w1, y0] of [[b.sx, b.sz, b.t0, wa, b.post[0][o][1]], [b.ex, b.ez, b.t1, wb, b.post[1][o][1]]]) { B.base(x + nx * s * w1, 0, zz + nz * s * w1, yaw); post(B, z, D, y0, t0 + 1.05, 0.2); lamp(B, 0, t0 + 1.16, 0, LIGHT[z], 0.14, 2); }
      const at = (v) => [b.sx + nx * s * wa + (b.ex + nx * s * wb - b.sx - nx * s * wa) * v, b.t0 + 0.98 + (b.t1 - b.t0) * v - b.sag * 4.8 * v * (1 - v), b.sz + nz * s * wa + (b.ez + nz * s * wb - b.sz - nz * s * wa) * v]; B.base(0, 0, 0, 0).p(0, z === GREEN ? '#4a9a3a' : z === REACTOR ? '#ffc21c' : '#ffffff', 0.5, 0.2).at().tube(Array.from({ length: 15 }, (_, k) => at(k / 14)), 0.035, D ? 6 : 4, { open: true }); for (let k = 1; k < 12; k++) if (D || k % 3 === 0) { const [x, y, zz] = at(k / 12); lamp(B, x, y, zz, LIGHT[z], 0.055, 0.7); }
      for (let k = 1; k < 8; k++) { const v = k / 8, x = b.sx + (b.ex - b.sx) * v + nx * s * (w - 0.1), zz = b.sz + (b.ez - b.sz) * v + nz * s * (w - 0.1), y = b.t0 + (b.t1 - b.t0) * v; B.p(0, '#c8ced8', 0.5, 0.4).at().tube([[x, y - b.sag * Math.sin(Math.PI * v) - 0.05, zz], [x, y + 0.98 - b.sag * 4.8 * v * (1 - v), zz]], 0.016, 3, { open: true }); } }
  }
  // the tracks: two rails, what holds them together, pillars
  for (const T of f.tracks) { if (!on((T.s0 + T.s1) / 2)) continue; track(B, T.R, T, D); }
  // the axles of the great swings
  for (const t of f.turns) {
    if (!on(cols[t.id].s)) continue; const F = C.W(cols[t.id].s), z = t.zone; B.base(t.x, F, t.z, yawOf(t)).rim('#ffffff'); const h = t.y - F;
    if (t.under) for (const s of [-1, 1]) { B.p(L.panel, '#6a60d8', 0.35, 0.4).at(s * t.w, h / 2 + 0.25, 0).cyl(0.44, 0.32, h + 0.5, 0.03, D ? 14 : 8, { v1: h / 3 }); for (const e of [-1, 1]) B.p(0, '#ffffff', 0.4, 0.3).at().tube([[s * t.w, h * 0.78, 0], [s * (t.w + 0.5), 0, e * 2.4]], 0.14, D ? 7 : 4); B.p(...CHROME).at(s * t.w, h + 0.62, 0).ball(0.5, 0.42, 0.5, D ? 14 : 8, 8); lamp(B, s * t.w, h + 1.2, 0, '#ff6af0', 0.2, 3); B.p(L.dash, '#5ad0ff', 0.4, 0, 2.6).at(s * (t.w + 0.41), h / 2, 0, s * U, 0, U); pic(B, h * 0.9, 0.14, [0, 0.4, Math.round(h / 1.6), 0.6]); }
    else { B.p(EDGE[z][0], EDGE[z][1], 0.5, 0.1).at(0, h / 2 - 0.05, 0).cyl(0.66, 0.55, Math.max(0.2, h - 0.1), 0.05, D ? 16 : 9, { v1: h / 2 }); B.p(...IRON); for (const s of [-1, 1]) B.at(s * 0.62, h - 0.25, 0).slab(0.2, 1.0, 0.7, 0.05); B.at(0, 0.12, 0).cyl(1.5, 1.4, 0.24, 0.04, D ? 18 : 10); B.at(); neonRing(B, D, 1.46, 0.14, LIGHT[z], 0.07, D ? 18 : 10); } B.at();
  }
  // the cables hang from an arch over the way
  for (const r of level.ropes) if (on(r.s)) { const F = C.W(r.s), z = r.zone, y = r.y + 0.3 - F, [[Xl, yl], [Xr, yr]] = r.post, X = (Xl + Xr) / 2, mx = (Xr - Xl) / 2; B.base(r.x, F, r.z, Math.atan2(r.ux, r.uz)).rim('#ffffff'); post(B, z, D, yl - F, y, 0.42, -Xl, 0); post(B, z, D, yr - F, y, 0.42, Xr, 0); B.p(EDGE[z][0], EDGE[z][1], 0.5, 0.1).at(mx, y, 0).slab(X * 2 + 0.7, 0.36, 0.42, 0.06, { t: 1.8 }); for (const s of [-1, 1]) lamp(B, mx + s * X, y + 0.36, 0, LIGHT[z], 0.2, 2.6); for (const a of [0, Math.PI]) { B.p(L.dash, LIGHT[z], 0.4, 0, 2.8).at(mx, y, 0, a); pic(B, X * 2, 0.12, [0, 0.4, Math.round(X * 1.4), 0.6], 0.216); B.p(L.screens, '#ffffff', 0.4, 0, 1.6).at(0, y + 0.72, 0, a); pic(B, 1.0, 0.92, part([0, 5, 1, 7, 6, 2, 4, 8, 6, 4][z], 3, 3, 0.02), 0.052); } B.p(...DARK).at(0, y + 0.72, 0).box(1.12, 1.04, 0.09, 0.03); B.at(); }
  // where one lets oneself go along a wire
  for (const z of level.zips) for (const [x, y, zz, s, e] of [[z.ax - z.ux * 0.9, z.ay + 0.5, z.az - z.uz * 0.9, z.s0, 0], [z.bx + z.ux * 0.9, z.by + 0.5, z.bz + z.uz * 0.9, z.s1, 1]]) if (on(s)) { const F = C.W(s), q = z.zone; B.base(x, F, zz, Math.atan2(z.ux, z.uz)).rim('#ffffff'); const P = z.post[e], kx = (k) => k * P[k < 0 ? 0 : 1][0], [[a], [b]] = P; for (const k of [-1, 1]) post(B, q, D, P[k < 0 ? 0 : 1][1] - F, y - F, 0.34, kx(k), 0); B.p(EDGE[q][0], EDGE[q][1], 0.5, 0.1).at((b - a) / 2, y - F, 0).slab(a + b + 0.6, 0.26, 0.3, 0.04, { t: 1.6 }); for (const k of [-1, 1]) lamp(B, kx(k), y - F + 0.3, 0, e ? '#ff5a4a' : '#5aff8a', 0.16, 1.8); B.at(); }
}
function track(B, R, T, D) {
  const { P, n, ds } = R, z = T.zone, C = z === ROBOT ? '#ff9a1c' : z === REACTOR ? '#e8483a' : '#ffc21c', at = (i) => { const k = (((i % n) + n) % n) * 3; return [P[k], P[k + 1], P[k + 2]]; }, st = Math.max(1, Math.round((D ? 0.9 : 1.6) / ds)), m = Math.ceil(n / st), rail = [[], []], spine = [], side = (i) => { const a = at(i - 2), b = at(i + 2), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[2] - a[2]) / l, -(b[0] - a[0]) / l]; };
  B.base(0, 0, 0, 0).rim('#ffffff'); for (let k = 0; k <= m; k++) { const i = k * st, p = at(i), [nx, nz] = side(i); for (const [q, s] of [[0, -1], [1, 1]]) rail[q].push([p[0] + nx * s * 0.44, p[1], p[2] + nz * s * 0.44]); spine.push([p[0], p[1] - 0.3, p[2]]); }
  for (const r of rail) B.p(0, '#e8ecf4', 0.25, 0.7).at().tube(r, 0.07, D ? 6 : 4, { open: true }); B.p(0, C, 0.4, 0.25).tube(spine, 0.12, D ? 6 : 4, { open: true });
  for (let k = 0; k < m; k++) { const p = at(k * st), [nx, nz] = side(k * st); B.p(0, '#5a606c', 0.45, 0.5).at(); for (const s of [-1, 1]) B.tube([[p[0] + nx * s * 0.44, p[1] - 0.02, p[2] + nz * s * 0.44], [p[0], p[1] - 0.3, p[2]]], 0.045, 4, { open: true }); if (k % 2 === 0) { const c = LIGHT[z]; B.p(0, c, 0.4, 0, 2.6).at(p[0] + nx * 0.56, p[1] - 0.06, p[2] + nz * 0.56).ball(0.06, 0.06, 0.06, 5, 3); if (k % 4 === 0) B.lamp(0, 0, 0, c, 0.9, 0.05 + ((k / 4) % 3) * 0.3); } }
  B.at(); for (const [x, zz, y, F] of T.foot) { B.base(x, 0, zz, 0); B.p(L.panel, '#c8ced8', 0.4, 0.35).at(0, (F + y) / 2, 0).cyl(0.18, 0.14, y - F, 0, D ? 9 : 5, { noB: 1, v1: Math.max(0.3, (y - F) / 2.4) }); B.p(...DARK).at(0, F + 0.1, 0).cyl(0.42, 0.36, 0.2, 0.03, 9); } B.at();
}
void STAR8;
