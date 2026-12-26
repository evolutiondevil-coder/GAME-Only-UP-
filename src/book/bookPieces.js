// THE LIVING BOOK: the decks, the set pieces and the small things that stand up
// from the page. The same frame as bookParts.js: the middle of the collider at
// 0, its top at hy, the page at F; +z is the way on.
import { L, cell, GLYPHS } from './bookTex.js';
import { PAL, RIMC, GOLD, pick, seg, part, shell, post, spring, strings, bar, pile, SCALLOP, CLOUDR } from './bookParts.js';
import { starShape, flowerShape, gearShape, roundShape, shape } from './bookMesh.js';
import { DESK, FOREST, APPLE, SEA, INK, COMIC, ORIGAMI, SPACE, SKETCH, LAST, ZONES, BOOK } from './bookConfig.js';

const TAU = Math.PI * 2, U = Math.PI / 2;
export const GLOW = '#8dffc6';
// what the long decks of a chapter are made of: [picture, colour, rough, metal, metres of it]
export const DECK = [
  [L.notes, '#ffffff', 0.9, 0, 4], [L.planks, '#f0d0a0', 0.85, 0, 2.6], [L.rug, '#ffffff', 0.95, 0, 2.6], [L.planks, '#ffffff', 0.8, 0, 2.6], [L.lines, '#f4f2ec', 0.9, 0, 3],
  [L.dots, '#ffd21f', 0.8, 0, 2.4], [L.star6, '#ffd8e0', 0.9, 0, 2.2], [L.stars, '#9aa8ff', 0.6, 0, 3], [L.crayon, '#8fd0f8', 0.9, 0, 2.4], [L.orna, '#ffffff', 0.7, 0, 2.6],
];
const deck = (z) => [DECK[z][0], DECK[z][1], DECK[z][2], DECK[z][3]];
/** the struts under a long deck */
function under(B, z, D, F, y, hx, hz) {
  if (y - F < 0.05) return;
  if (z === SPACE) { post(B, z, D, F, y); return; }
  const n = hz > 2.4 ? [-0.72, 0.72] : [0];
  for (const k of n) post(B, z, D, F, y, Math.min(0.5, hx * 0.3), 0, k * hz);
}
const compass = (B, r, y, yw, c1, c2) => { // a star that shows the way: its long ray points on
  B.at(0, 0, 0, yw); const P = (a, q) => [Math.sin(a) * q, y, Math.cos(a) * q];
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const a = k * U, q = k ? r * 0.6 : r, b = a + s * (Math.PI / 4), A = P(a, q), M = P(b, r * 0.2); B.p(0, s > 0 ? c1 : c2, 0.6).face(s > 0 ? [[0, y, 0], A, M] : [[0, y, 0], M, A]); }
  B.at();
};

/** the decks between the steps, the set pieces: true when it knew the thing */
export function pieceFor(B, c, D, yw = 0) {
  const { r = 1, hx = 1, hz = 1, hy } = c, F = (c.foot === undefined ? c.y - hy : c.foot) - c.y, t = c.tint || 0, v = c.v === undefined ? 0.5 : c.v, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2, V = Math.floor(v * 997), S = seg(D, r), P = PAL[z];
  B.at().shade(1).rim(RIMC[z]);
  switch (c.type) {
    case 'start': {
      B.p(L.edges, '#fff4d8', 0.9).drum(r, r, H, 0.06, S, { nu: 5, v1: H / 2.2, t: 3, top: [L.paper, '#fff8e6', 0.85], noB: 1 });
      B.p(0, '#d8402c', 0.6).disc(r * 0.92, hy + 0.005, S, 1, { ri: r * 0.85 }); compass(B, r * 0.74, hy + 0.01, yw, '#e8a82c', '#c87a1c');
      return true;
    }
    case 'checkpoint': { // the same round stage in every chapter, in its colour (its badge and rim: src/real/cpFlag.js)
      B.p(L.paper, '#fff8e6', 0.85).drum(r, r, H, 0.06, S, { nu: 5, v1: 0.1, t: 3 }); B.p(0, z === INK ? '#1c1c1c' : P[0], 0.6).disc(r * 0.8, hy + 0.005, S, 1, { ri: r * 0.7 });
      post(B, z, D, F, -hy, 0.5);
      return true;
    }
    case 'launch': launch(B, c, D, F, yw); return true;
    case 'goal': {
      B.p(L.edges, '#ffe9b8', 0.8).drum(r * 0.97, r * 0.97, H - 0.5, 0.05, S, { y: -0.25, nu: 6, v1: H / 2.4, noB: 1 }); B.rim('#ffe9a8').p(...GOLD).drum(r, r, 0.5, 0.1, S, { y: hy - 0.25, nu: 8, v1: 0.3, t: 3, top: [L.text, '#fff6dc', 0.85] });
      B.p(0, '#a81e2c', 0.6).disc(r * 0.94, hy + 0.006, S, 1, { ri: r * 0.86 }); B.p(...GOLD).disc(r * 0.82, hy + 0.007, S, 1, { ri: r * 0.79 });
      B.p(0, '#ffd98a', 0.4, 0, 2.6).rings([[r + 0.015, hy - 0.32, 1, 0], [r + 0.015, hy - 0.2, 1, 0]], S);
      return true;
    }
    case 'landing': {
      B.p(...deck(z)).slab(w, H, d, 0.05, { t: DECK[z][4], u: v });
      if (D) { B.p(0, z === INK ? '#ffcf2e' : P[(V + 1) % 6], 0.7); for (const s of [-1, 1]) B.at(0, hy + 0.004, s * (hz - 0.2)).slab(w * 0.94, 0.008, 0.12, 0); B.at(); }
      under(B, z, D, F, -hy, hx, hz);
      return true;
    }
    case 'run': runDeck(B, c, D, F, V); return true;
    case 'hurdle': {
      const q = Math.min(hy, hz) * 0.9;
      switch (z) {
        case DESK: B.rim('#ffe4e8').p(0, ['#f48aa0', '#8ac0e8', '#f2c84a'][V % 3], 0.7).slab(w, H, d, 0.12); { const f = part(V % 4, 1, 4, 0.03); B.rim('#ffffff').p(L.label, '#ffffff', 0.6).slab(w * 0.6, H + 0.02, d + 0.02, 0.02, { f, tf: f }); } break;
        case SEA: bar(B.at(0, 0, 0, U), hz, hy, hx, [L.planks, '#e8b888', 0.8], [L.rings, '#ffffff', 0.9], { c: 0.22, ef: [0.04, 0.04, 0.96, 0.96] }); break;
        case COMIC: B.p(L.words, '#ffffff', 0.8).slab(w, H, d, 0.07, { f: part(V % 4, 2, 2, 0.02), top: [0, P[V % 5], 0.8] }); break;
        default: B.p(L.crayon, P[V % 6], 0.9).slab(w, H, d, 0.06, { t: 1.8 });
      }
      void q; B.at(); return true;
    }
    case 'winder': {
      if (z === DESK) { const C = ['#7a1f2b', '#1f3f5e', '#2f5a3a', '#c98a2b', '#a8452a'][(c.seg || 0) % 5]; B.p(L.edges, '#fff6e0', 0.9).slab(w * 0.95, H * 0.6, d * 0.93, 0, { t: 2 }); B.rim('#ffe9b8').p(L.leather, C, 0.55); for (const s of [-1, 1]) B.at(0, s * (hy - 0.035), 0).slab(w, 0.07, d, 0.02, { t: 2 }); B.at(); } else if (z === SKETCH) B.p(L.crayon, pick(P, c.seg || 0), 0.9).slab(w, H, d, 0.05, { t: 2 }); else B.p(z === SEA ? L.planks : L.stone, z === SEA ? '#f8d8b0' : '#ffe8d0', 0.85).slab(w, H, d, 0.04, { t: 2 });
      B.p(z === SKETCH ? 0 : L.wood, z === SKETCH ? '#4a4a58' : '#a87040', 0.8).at(-0.3, -hy - 0.15, 0).slab(1.3, 0.24, 0.2, 0.02); B.at();
      return true;
    }
    case 'gallery': gallery(B, c, D, V); return true;
    case 'letter': { // К Р А Й between two ornaments; T H E   E N D
      const g = [...(LANG.bg ? '★КРАЙ★' : 'THEEND')][c.seg]; B.rim('#ffe9a8', 0.4).p(L.leather, pick(['#a81e2c', '#1f4a5e', '#2f5a3a', '#6a2a4a', '#a8602c', '#1f3f7a'], c.seg), 0.55).slab(w, H, d, 0.1, { t: 2.4 });
      B.p(...GOLD); for (const s of [-1, 1]) { B.at(0, 0, s * (hz + 0.004)).slab(w * 0.86, H * 0.86, 0.008, 0); B.at(0, s * (hy + 0.004), 0).slab(w * 0.86, 0.008, d * 0.86, 0); } B.at();
      const gl = glyphCell(g); B.p(gl.L, '#ffffff', 0.6, 0, 0.12); const e = hx * 0.78, y = hy + 0.014;
      B.quad([e, y, -e], [-e, y, -e], [-e, y, e], [e, y, e], gl.f); B.at(0, 0, 0, Math.PI).quad([-e, -e, hz + 0.014], [e, -e, hz + 0.014], [e, e, hz + 0.014], [-e, e, hz + 0.014], gl.f); B.at();
      under(B, z, D, F, -hy, 0.9, 1);
      return true;
    }
    case 'throw': throwBase(B, c, D, F); return true;
    case 'lift': {
      B.p(L.edges, '#fff2d8', 0.9).drum(r, r, H, 0.05, S, { nu: 4, v1: 0.2, t: 2, top: [L.paper, '#fff8e8', 0.85] });
      B.p(0, [0, '#8ad060', 0, 0, '#ffcf2e', 0, '#f8a8c0', '#8ab4ff', 0, '#ffc84a'][z] || '#8ad0ff', 0.5, 0, 0.9).disc(r * 0.8, hy + 0.006, S);
      B.p(0, '#ffffff', 0.7, 0, 0.6); for (let k = 0; k < 3; k++) for (let j = 0; j < (D ? 9 : 5); j++) { const n = D ? 9 : 5, a = k * TAU / 3 + (j / n) * 2.2, b = k * TAU / 3 + ((j + 1) / n) * 2.2, p = r * 0.72 * (1 - j / n), q = r * 0.72 * (1 - (j + 1) / n), Q = (e, m) => [Math.cos(e) * m, hy + 0.012, Math.sin(e) * m]; B.face([Q(a, p + 0.05), Q(a, Math.max(0, p - 0.07)), Q(b, Math.max(0.001, q - 0.05)), Q(b, q + 0.03)]); }
      post(B, z, D, F, -hy, 0.5);
      return true;
    }
    default: return false;
  }
}
export const LANG = { bg: true };
/** the cell a letter of the lost phrase (or of the end) is painted in */
export function glyphCell(ch) {
  let k = GLYPHS.bg.indexOf(ch); if (LANG.bg && k >= 0) return { L: L.lostBg, f: cell(k, 4, 0.03) };
  k = GLYPHS.en.indexOf(ch); if (k >= 0) return { L: L.lostEn, f: cell(k, 4, 0.03) };
  k = GLYPHS.bg.indexOf(ch); return { L: L.lostBg, f: cell(Math.max(0, k), 4, 0.03) };
}

function launch(B, c, D, F, yw) {
  const { r, hy } = c, z = c.zone, t = c.tint || 0, S = seg(D, r), H = hy * 2, C = pick(PAL[z], t), o = (a, b = {}) => B.drum(r, r, H, 0.07, S, { nu: 5, v1: 0.14, t: 3, top: a, ...b });
  switch (z) {
    case DESK: B.p(L.wood, '#e0a060', 0.6); o([L.marble, '#ffffff', 0.4]); break;
    case FOREST: B.p(L.bark, '#d8a878', 0.9); o([L.rings, '#ffffff', 0.9], { t: 0 }); if (D) { B.p(L.leaves, '#7ab84a', 0.9); for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.3; B.at(Math.cos(a) * r, -0.05, Math.sin(a) * r, -a + U).cut(CLOUDR, 0.34, 0.2, 0.06, { t: 1.4 }); } B.at(); } break;
    case APPLE: B.rim('#c8202e').p(L.shevitsa, '#ffffff', 0.9); o([L.folk, '#ffffff', 0.85], { nu: 4, v1: 0.2, t: 2.7 }); break;
    case SEA: B.p(L.planks, '#ffffff', 0.8); o([L.planks, '#f8dcb0', 0.8], { t: 2.6 }); B.p(0, '#e8503c', 0.7).disc(r * 0.95, hy + 0.005, S, 1, { ri: r * 0.86 }); break;
    case INK: B.p(0, '#141414', 0.7); o([L.news, '#ffffff', 0.9], { t: 0 }); break;
    case COMIC: B.p(0, C, 0.7); o([L.dots, C, 0.8], { t: 2.4 }); B.p(0, '#ffffff', 0.8).disc(r * 0.84, hy + 0.005, S, 1, { ri: r * 0.76 }); break;
    case ORIGAMI: B.p(L.star6, C, 0.9); o([L.cherry, C, 0.9], { t: 2.8 }); break;
    case SPACE: B.p(0, '#d8deea', 0.3, 0.5); o([L.stars, '#c8d0ff', 0.6], { t: 3.4 }); B.p(0, C, 0.4, 0, 1.2).rings([[r + 0.01, -0.05, 1, 0], [r + 0.01, 0.05, 1, 0]], S); break;
    case SKETCH: B.p(L.crayon, C, 0.9); o([L.grid, '#ffffff', 0.9], { t: 2.4 }); break;
    default: B.rim('#ffe9a8').p(L.edges, '#fff0cc', 0.85); o([L.orna, '#ffffff', 0.7], { t: 3 });
  }
  if (z !== FOREST || !D) { B.at(0, 0, 0, yw).p(0, z === INK ? '#d8281c' : z === SPACE ? '#ffffff' : '#fff6dc', 0.7); for (const s of [-1, 1]) { const A = [[0, hy + 0.012, r * 0.62], [s * -r * 0.3, hy + 0.012, r * 0.3], [s * -r * 0.3, hy + 0.012, r * 0.14], [0, hy + 0.012, r * 0.46]]; B.face(s > 0 ? A.reverse() : A); } B.at(); }
  post(B, z, D, F, -hy, 0.5);
}

function runDeck(B, c, D, F, V) {
  const { hx, hz, hy } = c, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2;
  switch (z) {
    case DESK: { // a ruler, printed all along
      B.rim('#fff0b8').p(L.ruler, '#ffffff', 0.45).slab(w, H, d, 0.04, { tf: [0, 0, 1, 1.85], f: [0, 0, 1, 0.08] }); break;
    }
    case SEA: B.p(L.planks, '#ffffff', 0.8).slab(w, H, d, 0.05, { t: 2.6 }); B.p(0, '#c8a070', 0.9); if (D) for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) B.at(s * (hx + 0.1), 0.1, (k - 1) * hz * 0.85).cyl(0.1, 0.1, 1.0, 0.02, 7); } break;
    case COMIC: B.p(0, '#17131f', 0.7).slab(w, H, d, 0.05); for (let k = 0; k < 3; k++) B.p(L.strip, '#ffffff', 0.8).at(0, hy + 0.006, (k - 1) * hz * 0.66).slab(w * 0.86, 0.012, d * 0.31, 0, { tf: part((V + k) % 4, 2, 2, 0.01) }); break;
    default: B.p(...deck(z)).slab(w, H, d, 0.05, { t: DECK[z][4] });
  }
  B.at(); if (-hy - F > 1) { // (arches of card under it)
    const h = -hy - F, a = Math.min(h * 0.8, 3), n = 2, m = [L.card, [L.planks, '#c89060'], 0][0]; void m;
    B.p(z === COMIC ? L.dots : z === SEA ? L.planks : z === SKETCH ? L.scrib : L.card, z === COMIC ? '#1c8cff' : z === SKETCH ? '#ffffff' : '#e8c898', 0.9);
    for (let k = 0; k < n; k++) B.at(0, F + h / 2, (k - 0.5) * hz * 1.3).cut(archShape(h, a), w * 0.9, h, 0.14, { t: 2.4 }); B.at();
  }
}
const arches = new Map();
const archShape = (h, a) => { const k = Math.round(h * 4) + ',' + Math.round(a * 4); if (!arches.has(k)) { const q = [[-0.5, -0.5], [-0.32, -0.5]], y = Math.max(-0.42, 0.36 - 0.9 / h); void a; for (let i = 0; i <= 8; i++) { const e = Math.PI - (i / 8) * Math.PI; q.push([Math.cos(e) * 0.32, y - 0.5 / h + Math.sin(e) * Math.min(0.9 / h, 0.3)]); } q.push([0.32, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]); arches.set(k, q); } return arches.get(k); };

function gallery(B, c, D, V) {
  const { r, hy } = c, z = c.zone, H = hy * 2, S = D ? 40 : 20, y0 = -hy; void V;
  if (z === DESK) { // a cup full of pencils, a slab of cork on it
    B.rim('#ffffff').p(L.marble, '#ffffff', 0.35).lathe([[r * 0.96, y0], [r, y0 + 0.4], [r, hy - 1.7], [r * 0.985, hy - 1.6]], S, { nu: 5, v1: H / 4.2 }); B.p(...GOLD).rings([[r * 1.012, hy - 2.1, 1, 0], [r * 1.012, hy - 1.8, 1, 0]], S);
    B.p(0, '#f4ead8', 0.5).disc(r * 0.988, hy - 1.6, S, 1, { ri: r * 0.94 }).lathe([[r * 0.94, hy - 1.6], [r * 0.94, hy - 2.05]], S); B.p(0, '#3a2c26', 0.95).disc(r * 0.95, hy - 2.04, S);
    const n = 11; for (let k = 0; k < n; k++) { const a = (k / n) * TAU; B.p(0, pick(PAL[DESK], k), 0.4).at(Math.cos(a) * r * 0.78, hy - 1.0, Math.sin(a) * r * 0.78, a).cyl(0.42, 0.42, 1.6, 0, 6, { noB: 1 }); } B.at();
    B.rim('#fff0d0').p(L.wood, '#e8b070', 0.7).drum(r, r, 0.4, 0.08, S, { y: hy - 0.2, nu: 8, v1: 0.1, t: 3, top: [L.notes, '#ffffff', 0.9] });
  } else if (z === APPLE) { // a stone tower with a red roof line
    B.p(L.stone, '#ffe8c8', 0.92).lathe([[r * 1.05, y0], [r * 0.98, y0 + 1.4], [r * 0.98, hy - 0.9]], S, { nu: 5, v1: H / 3.6 }); if (D) for (let k = 0; k < 10; k++) { const a = k * 2.4, y = y0 + 3 + k * (H - 5) / 10; B.p(0, '#3a1f14', 0.9).at(Math.cos(a) * r * 0.985, y, Math.sin(a) * r * 0.985, -a + U).slab(0.7, 1.2, 0.06, 0.03); } B.at();
    B.rim('#ffffff').p(L.shevitsa, '#ffffff', 0.9).drum(r * 1.0, r, 0.9, 0.08, S, { y: hy - 0.45, nu: 7, v1: 0.36, t: 3, top: [L.planks, '#f0c890', 0.85] });
  } else if (z === SEA) { // a lighthouse, cut off under its lamp
    const n = Math.max(3, Math.round(H / 2.6)), h = (H - 0.5) / n; for (let k = 0; k < n; k++) B.p(L.crayon, k % 2 ? '#ffffff' : '#e8402c', 0.7).rings([[r * 0.98, y0 + k * h, 1, 0], [r * 0.98, y0 + (k + 1) * h, 1, 0]], S, { nu: 4 }); if (D) for (let k = 0; k < 7; k++) { const a = k * 2.4 + 1, y = y0 + 2.4 + k * (H - 4) / 7; B.p(0, '#ffe08a', 0.4, 0, 1.1).at(Math.cos(a) * r * 0.985, y, Math.sin(a) * r * 0.985, -a + U).slab(0.8, 1.1, 0.05, 0.05); } B.at();
    B.rim('#ffffff').p(L.planks, '#f0c890', 0.8).drum(r, r, 0.5, 0.08, S, { y: hy - 0.25, nu: 8, v1: 0.1, t: 2.6 });
  } else { // drawn: a tower of blocks
    const n = Math.max(3, Math.round(H / 3)), h = H / n; for (let k = 0; k < n; k++) { const e = k === n - 1; B.rim('#4a4a58').p(L.crayon, pick(PAL[SKETCH], k), 0.9).drum(r * (e ? 1 : 0.97 - (k % 2) * 0.03), r * (e ? 1 : 0.97 - (k % 2) * 0.03), h, 0.09, S, { y: y0 + (k + 0.5) * h, nu: 5, v1: 1, t: 2.6 }); }
  }
  B.at();
}

// ---------------------------------------------------------------- what throws one on: its base stands still, the pad jumps
function throwBase(B, c, D, F) {
  const z = c.zone, { hx, hz, hy } = c, y = -hy - 0.1, h = y - F, w = hx * 2, d = hz * 2;
  if (h < 0.1) return;
  switch (z) {
    case DESK: pile(B, D, hx * 0.9, hz * 0.9, F, y - 0.3, 0.37); break;
    case SEA: { // a whale: it blows, and up one goes
      B.p(L.wash, '#3f7fb0', 0.5).at(0, F + h * 0.45, 0.4).ball(hx * 1.7, h * 0.62, hz * 2.1, D ? 22 : 12, D ? 10 : 6, { nu: 2 }); B.p(0, '#ffffff', 0.6); for (const s of [-1, 1]) B.at(s * hx * 1.3, F + h * 0.62, hz * 1.55).ball(0.2, 0.26, 0.2, 9, 6); B.p(0, '#141c28', 0.4); for (const s of [-1, 1]) B.at(s * hx * 1.4, F + h * 0.62, hz * 1.66).ball(0.12, 0.16, 0.12, 8, 5);
      B.p(L.wash, '#3576a6', 0.6).at(0, F + h * 0.6 + 0.4, -hz * 2.1, 0, -0.9).cut(shape('M0 -60 C20 -10 90 0 110 60 C70 40 30 40 0 20 C-30 40 -70 40 -110 60 C-90 0 -20 -10 0 -60 Z'), 0.017, 0.017, 0.16, { t: 3 }); break;
    }
    case COMIC: B.p(0, '#ffd21f', 0.7).at(0, F + h * 0.5, 0).cut(starShape(12, 0.72), hx * 1.5, Math.max(1.0, h * 0.5), 0.12, {}); B.p(0, '#ff2f56', 0.7).at(0, F + h * 0.5, 0, U).cut(starShape(12, 0.72), hz * 1.4, Math.max(1.0, h * 0.5), 0.12, {}); break;
    case SPACE: post(B, z, D, F, y - 0.8); B.p(0, '#ff9a3a', 0.5, 0, 1.8).at().lathe([[0.05, y - 1.8], [0.5, y - 0.9], [0.34, y - 0.5]], 9); B.p(0, '#d8deea', 0.3, 0.6).lathe([[0.4, y - 0.7], [0.95, y - 0.3], [1.05, y]], D ? 18 : 10); B.disc(1.05, y - 0.002, D ? 18 : 10, 1, { t: 2 }).disc(0.4, y - 0.7, D ? 18 : 10, -1, { t: 2 }); break;
    default: post(B, z, D, F, y - 0.5, 0.5);
  }
  B.at(); spring(B, D, Math.max(F, y - (z === SEA || z === COMIC ? 0.3 : 0.9)), y, 0.8, pick(PAL[z], 0) === '#1c1c1c' ? '#d8281c' : pick(PAL[z], 0));
}
/** the pad itself (it moves): arrows the way it throws */
export function padFor(B, c, D) {
  const { hx, hz, hy } = c, z = c.zone, d = hz * 2, w = hx * 2; B.at().shade(1).rim(RIMC[z]);
  if (z === DESK) B.p(L.ruler, '#ffffff', 0.45).slab(w, hy * 2, d, 0.04, { tf: [0, 0, 1, 0.7] }); else if (z === COMIC) B.p(0, '#ff2f56', 0.7).slab(w, hy * 2, d, 0.08, { top: [L.words, '#ffffff', 0.8], tf: part(0, 2, 2, 0.01) }); else B.p(...deck(z)).slab(w, hy * 2, d, 0.06, { t: DECK[z][4] });
  B.p(0, z === COMIC ? '#ffd21f' : z === SPACE ? '#ffd860' : '#e8402c', 0.5, 0, 0.5); for (let k = 0; k < (z === COMIC ? 1 : 3); k++) for (const s of [-1, 1]) B.at(s * hx * 0.3, hy + 0.01, z === COMIC ? hz * 0.78 : (k - 1) * hz * 0.55, s * 0.72).slab(hx * 0.78, 0.014, 0.17, 0);
  void D; B.at();
}

// ---------------------------------------------------------------- what moves: each in its own frame (top at hy)
export function moverFor(B, c, D, yw = 0) {
  const { hx = 1, hz = 1, hy, r = 1 } = c, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2, t = c.tint || 0, S = seg(D, r), C = pick(PAL[z], t), y = -hy;
  B.at().shade(1).rim(RIMC[z]);
  switch (c.type) {
    case 'ferry': {
      if (z !== SPACE) B.p(...deck(z)).slab(w, H, d, 0.05, { t: DECK[z][4] });
      if (z === DESK) { // a toy car
        B.rim('#ffffff').p(0, C, 0.25, 0.1).at(0, y - 0.42, 0).slab(w * 0.98, 0.8, d * 1.24, 0.16); B.p(0, '#ffe9a0', 0.3, 0, 1.2); for (const s of [-1, 1]) B.at(s * hx * 0.6, y - 0.4, hz * 1.25).slab(0.34, 0.26, 0.04, 0.02); for (const a of [-1, 1]) for (const b of [-1, 1]) { B.p(0, '#26262e', 0.7).at(a * (hx + 0.02), y - 0.84, b * hz * 0.78, 0, 0, U).cyl(0.42, 0.42, 0.28, 0.05, D ? 16 : 8); if (D) B.p(0, '#ffffff', 0.4).at(a * (hx + 0.05), y - 0.84, b * hz * 0.78, 0, 0, U).cyl(0.2, 0.2, 0.28, 0.02, 9); }
      } else if (z === FOREST) { // a great bird of card
        B.p(L.wash, '#f4f0e6', 0.85).at(0, y - 0.42, 0).slab(w * 0.72, 0.8, d * 1.05, 0.16, { t: 3 }); B.p(L.wash, '#ffffff', 0.85); for (const s of [-1, 1]) B.at(s * (hx - 0.1), y - 0.12, -0.1, 0, -U, 0).cut(WING, s * 0.024, 0.019, 0.07, { t: 3 }); B.at(0, 0, hz * 1.02 + 0.1, U).cut(NECK, -0.012, 0.012, 0.16, { t: 3 }); B.p(L.wash, '#d8d2c4', 0.85).at(0, y - 0.25, -hz - 0.7, 0, -U + 0.15).cut(TAIL, 0.012, 0.012, 0.08, { t: 3 });
      } else if (z === APPLE) { // a painted cart
        B.p(L.folk, '#ffffff', 0.8).at(0, y - 0.34, 0).slab(w * 1.02, 0.66, d * 0.98, 0.05, { t: 2.2 }); for (const a of [-1, 1]) for (const b of [-1, 1]) { B.p(L.planks, '#c8703a', 0.8).at(a * (hx + 0.16), y - 0.72, b * hz * 0.66, U).cut(WHEEL, 0.0078, 0.0078, 0.13, { t: 1.6 }); } B.p(L.planks, '#c8703a', 0.8); for (const s of [-1, 1]) B.at(s * 0.5, y - 0.5, hz + 0.7).slab(0.12, 0.12, 1.5, 0.02);
      } else if (z === SEA) { // a small ship: its hull, a pennant at the stern
        const A = hx * 1.02, Q = hz * 1.0, Y = y - 1.0; B.p(L.planks, '#d88a4a', 0.8); for (const s of [-1, 1]) { const m = [[s * A, y, -Q], [s * A, y, Q], [s * A * 0.6, Y, Q * 0.86], [s * A * 0.6, Y, -Q * 0.9]]; B.at().face(s > 0 ? m : m.reverse(), null, 2.4); const e = [[s * A, y, Q], [0, y + 0.1, Q + 1.25], [s * A * 0.6, Y, Q * 0.86]]; B.face(s > 0 ? e : e.reverse(), null, 2.4); } B.face([[A * 0.6, Y, Q * 0.86], [0, y + 0.1, Q + 1.25], [-A * 0.6, Y, Q * 0.86]].reverse(), null, 2.4); B.face([[-A, y, -Q], [A, y, -Q], [A * 0.6, Y, -Q * 0.9], [-A * 0.6, Y, -Q * 0.9]], null, 2.4); B.p(L.planks, '#a8683a', 0.85).face([[-A * 0.6, Y, -Q * 0.9], [A * 0.6, Y, -Q * 0.9], [A * 0.6, Y, Q * 0.86], [-A * 0.6, Y, Q * 0.86]], null, 2.4); B.p(L.planks, '#f0c890', 0.8).face([[-A, y + 0.12, Q], [0, y + 0.1, Q + 1.25], [A, y + 0.12, Q]], null, 2); B.p(0, '#e8503c', 0.7); for (const s of [-1, 1]) B.at(s * (hx + 0.02), y - 0.12, 0).slab(0.07, 0.16, d, 0.02);
      } else if (z === ORIGAMI) bird(B, C, hx, hy, hz); // a crane: its back is flat
      else if (z === SPACE) { // a flying saucer
        B.p(0, '#d8deea', 0.25, 0.7).slab(w, H, d, 0.05); B.p(L.stars, '#c8d0ff', 0.7).at(0, hy + 0.004, 0).slab(w * 0.86, 0.008, d * 0.88, 0, { t: 3 }); B.at().p(0, '#c8d0e0', 0.25, 0.7).lathe([[0.6, y - 0.9], [1.9, y - 0.36], [2.3, y - 0.14], [1.9, y - 0.02], [1.1, y]], D ? 26 : 14); for (let k = 0; k < 10; k++) { const a = k * TAU / 10; B.p(0, pick(PAL[SPACE], k), 0.4, 0, 2.2).at(Math.cos(a) * 2.2, y - 0.16, Math.sin(a) * 2.2).ball(0.13, 0.1, 0.13, 7, 5); } B.p(0, '#8fffd8', 0.4, 0, 1.6).at().disc(0.6, y - 0.9, 14, -1);
      } else { // an open book that flies
        for (const s of [-1, 1]) { B.p(L.leather, '#a81e2c', 0.55).at(s * (hx + 0.5), y - 0.12, 0, 0, 0, s * 0.22).slab(2.6, 0.12, d * 1.3, 0.03, { t: 2.4 }); B.p(L.edges, '#fff0cc', 0.9).at(s * (hx + 0.42), y + 0.04, 0, 0, 0, s * 0.22).slab(2.3, 0.2, d * 1.2, 0, { t: 2, top: [L.text, '#ffffff', 0.9], tf: [0, 0, 1, 1] }); } B.p(0, '#a81e2c', 0.6).at(0, y - 0.4, 0).slab(w - 1.36, 0.2, d * 1.3, 0.05);
      }
      B.at(); return true;
    }
    case 'elev': {
      B.p(...deck(z)).slab(w, H, d, 0.05, { t: DECK[z][4] });
      if (z === APPLE) { B.p(L.planks, '#c88a50', 0.8).at().lathe([[hx * 0.8, y - 1.2], [hx * 0.98, y]], S); B.p(0, '#4a4a54', 0.4, 0.7).rings([[hx * 0.87, y - 0.9, 1, 0], [hx * 0.9, y - 0.72, 1, 0]], S); B.p(L.planks, '#a8703a', 0.8).disc(hx * 0.8, y - 1.2, S, -1, { t: 2 }); } else if (z === SPACE) { B.p(0, '#ffffff', 0.4).at().lathe([[hx * 0.5, y - 2.6], [hx * 0.9, y - 1.6], [hx * 0.96, y - 0.6], [hx * 0.9, y]], S).disc(hx * 0.5, y - 2.6, S, -1); B.p(0, '#ff5a4a', 0.5); for (let k = 0; k < 4; k++) { const a = k * U + 0.78; B.at(Math.cos(a) * hx * 0.7, y - 2.4, Math.sin(a) * hx * 0.7, -a).cut(shape('M0 160 C40 120 100 60 100 -20 L60 0 L0 20 Z'), 0.008, 0.008, 0.1); } B.p(0, '#ff9a3a', 0.5, 0, 2.2).at().lathe([[0.04, y - 4.2], [0.5, y - 3.1], [0.4, y - 2.6]], 9); } else if (z === LAST) { for (let k = 0; k < 6; k++) { const a = k * TAU / 6; B.p(...GOLD).at(Math.cos(a) * 0.8, y - 0.4 - (k % 2) * 0.4, Math.sin(a) * 0.8, a).cut(starShape(5, 0.45), 0.34, 0.34, 0.08); B.at().tube([[Math.cos(a) * 0.8, y - 0.1, Math.sin(a) * 0.8], [Math.cos(a) * 0.8, y - 0.14 - (k % 2) * 0.4, Math.sin(a) * 0.8]], 0.018, 4, { open: true }); } B.p(L.leather, '#1f4a5e', 0.55).at(0, y - 0.1, 0).slab(w * 1.08, 0.12, d * 1.08, 0.02); } else { B.p(0, z === INK ? '#141414' : '#4a4a58', 0.6).at(0, y - 0.12, 0).slab(w * 0.8, 0.24, d * 0.8, 0.03); }
      B.at(); return true;
    }
    case 'wheel': {
      B.p(z === APPLE ? L.planks : L.cherry, z === APPLE ? '#f0c890' : pick(PAL[ORIGAMI], Math.round((c.phase || 0) * 2)), 0.8).slab(w, H, d, 0.04, { t: 1.8 }); if (z === APPLE) { B.p(L.planks, '#a8683a', 0.8); for (const s of [-1, 1]) B.at(0, y - 0.09, s * hz * 0.62).slab(w * 0.96, 0.18, 0.16, 0.02, { t: 2 }); } B.p(...(z === APPLE ? [0, '#4a4a54', 0.4, 0.7] : GOLD)); for (const s of [-1, 1]) B.at(0, y - 0.1, s * hz * 0.32).slab(0.32, 0.2, 0.1, 0.02);
      B.at(); return true;
    }
    case 'plate': plate(B, c, D, yw); return true;
    case 'bridge': {
      const k = c.seg || 0;
      if (z === APPLE) B.p(L.rug, '#ffffff', 0.95).slab(w, H, d, 0.02, { t: 1.25, v: k * 0.5 }); else if (z === INK) { B.p(0, k % 5 === 1 || k % 5 === 3 ? '#1a1a1a' : '#f4f2ec', 0.3).slab(w, H, d, 0.03); } else if (z === SKETCH) B.p(L.crayon, pick(PAL[SKETCH], 0), 0.9).slab(w, H, d, 0.03, { t: 1.6 }); else B.p(L.planks, '#f0d0a0', 0.85).slab(w, H, d, 0.03, { t: 1.6, v: k * 0.31 });
      B.at(); return true;
    }
    case 'page': { // the clip at the edge of a page: one stands on its flat back
      B.rim('#ffe9a8').p(...GOLD).slab(w, H, d, 0.06, { t: 2, top: [L.leather, c.big ? '#a81e2c' : '#2a5a8a', 0.6] }); B.p(...GOLD); for (const s of [-1, 1]) B.at(s * (hx - 0.16), hy + 0.004, 0).slab(0.1, 0.012, d * 0.86, 0); B.at(0, y - 0.2, 0).slab(w * 0.9, 0.4, 0.5, 0.08); for (const s of [-1, 1]) B.at(s * hx * 0.5, y - 0.36, 0, 0, 0, U).cyl(0.22, 0.22, 0.3, 0.03, D ? 12 : 7); B.at();
      return true;
    }
    default: return false;
  }
}
const WING = shape('M0 60 C60 90 130 70 170 10 L150 10 L156 -14 L130 -6 L132 -34 L104 -20 L100 -50 L72 -30 L62 -58 L40 -34 L0 -50 Z'), NECK = shape('M-20 -60 C20 -50 60 -30 70 30 C76 80 110 100 124 78 L170 60 L126 60 C120 30 112 -10 80 -50 C50 -84 10 -90 -20 -86 Z'), TAIL = shape('M-40 60 L40 60 L60 -50 L30 -30 L0 -60 L-30 -30 L-60 -50 Z');
const WHEEL = (() => { const o = Array.from({ length: 22 }, (_, k) => { const a = (k / 22) * TAU; return [Math.cos(a) * 100, Math.sin(a) * 100]; }); o.holes = Array.from({ length: 6 }, (_, k) => { const a = k * TAU / 6 + 0.12, b = (k + 1) * TAU / 6 - 0.12, P = (e, q) => [Math.cos(e) * q, Math.sin(e) * q]; return [P(a + 0.12, 28), P(a, 80), P((a + b) / 2, 82), P(b, 80), P(b - 0.12, 28)]; }); return o; })();
export { WHEEL, WING };

// one of a line that goes by: a fish, a newspaper, a cloud of dust, a crane, a comet
function plate(B, c, D, yw) {
  const { r, hy } = c, z = c.zone, t = c.tint || 0, S = seg(D, r), C = pick(PAL[z], t), y = -hy, H = hy * 2;
  if (z === SEA) { B.p(L.scales, C, 0.6).drum(r, r, H, 0.04, S, { t: 1.6 }); B.at(0, y - 0.36, 0, yw + U).cut(shape('M-100 0 L-140 46 L-126 0 L-140 -46 L-100 -6 C-50 -60 50 -60 110 0 C116 14 60 40 0 40 C-40 40 -70 30 -100 0 Z'), -0.0145, 0.0105, 0.34, { t: 1.6 }); B.p(0, '#ffffff', 0.4); for (const s of [-1, 1]) { B.at(0, 0, 0, yw).at(Math.sin(yw) * 1.05 + Math.cos(yw) * s * 0.18, y - 0.3, Math.cos(yw) * 1.05 - Math.sin(yw) * s * 0.18).ball(0.11, 0.11, 0.11, 7, 5); } } else if (z === INK) { B.p(0, '#141414', 0.8).drum(r, r, H, 0.03, S, { t: 0, top: [L.news, '#ffffff', 0.9], f: [0, 0, 1, 1] }); B.p(0, t % 2 ? '#d8281c' : '#ffcf2e', 0.6).at(0, y - 0.26, 0).lathe([[0.16, -0.5], [0.4, 0.1], [0.62, 0.26]], 10); } else if (z === COMIC) { B.p(0, '#ffffff', 0.8).drum(r, r, H, 0.05, S, { t: 2, top: [L.dots, C, 0.8] }); B.p(0, '#ffffff', 0.8); for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + yw; B.at(Math.cos(a) * r * 0.66, y - 0.14, Math.sin(a) * r * 0.66).ball(0.5, 0.36, 0.5, D ? 10 : 7, D ? 7 : 4); } } else if (z === ORIGAMI) {
    B.p(L.star6, C, 0.9).drum(r, r, H, 0.03, S, { t: 1.8, top: [L.cherry, C, 0.9] }); const Q = (x, yy, zz) => { const cs = Math.cos(yw), sn = Math.sin(yw); return [cs * x + sn * zz, yy, -sn * x + cs * zz]; };
    for (const s of [-1, 1]) for (const f of [1, -1]) { B.p(L.paper, f > 0 ? C : '#ffffff', 0.9).at(); const g = [Q(s * 0.8, y, -0.7), Q(s * 0.8, y, 0.7), Q(s * 2.2, y + 0.5, -0.3)]; B.face((s > 0) === (f > 0) ? g.slice().reverse() : g, null, 2); } for (const f of [1, -1]) { B.p(L.paper, f > 0 ? '#ffffff' : C, 0.9); for (const g of [[Q(0, y - 0.2, 0.8), Q(0, y + 0.8, 1.9), Q(0, y - 0.1, 1.3)], [Q(0, y - 0.2, -0.8), Q(0, y + 0.7, -1.9), Q(0, y - 0.1, -1.3)]]) B.face(f > 0 ? g : g.slice().reverse(), null, 2); } B.p(L.paper, C, 0.9).at(0, y - 0.3, 0, yw).facets([[0.05, -0.4], [0.9, 0.3]], 4, { t: 2 });
  } else { B.p(L.stars, '#dfe8ff', 0.5).drum(r, r, H, 0.05, S, { t: 3 }); B.p(0, C, 0.5, 0, 1.2).at(0, y - 0.24, 0).ball(r * 0.8, 0.44, r * 0.8, D ? 14 : 8, 6); for (let k = -1; k <= 1; k++) B.p(L.wash, C, 0.5, 0, 0.9).at(-Math.sin(yw) * r * 0.8 + Math.cos(yw) * k * 0.5, y - 0.2, -Math.cos(yw) * r * 0.8 - Math.sin(yw) * k * 0.5, yw + Math.PI, -U).cut(shape('M-20 -10 L20 -10 L0 200 Z'), 0.012, 0.012, 0.06); }
  B.at();
}

/** The wheel of what one rides up on, about its axle, in the plane across the way. It stands wholly on the far side (+z) of the trays: nothing of
    it is where one steps on or stands; each spoke ends at a tray and an axle runs from there in under it (the whole hangs 0.2 lower, MarketWorld.js). */
export function rimFor(B, zone, R, D, hz = 0.6) {
  const zz = hz + 0.3, apple = zone === APPLE, wood = apple ? '#b8743f' : '#f0d8b8', q = R - 0.1, S = D ? 48 : 24;
  B.at().rim(apple ? '#e8b878' : '#ffffff');
  if (apple) { // the wheel of a mill: a broad hoop of planks with its boards in the water, spokes, a hub with an iron band
    const hoop = Array.from({ length: S }, (_, k) => { const a = (k / S) * TAU; return [Math.cos(a) * 100, Math.sin(a) * 100]; }); hoop.holes = [hoop.map(([x, y]) => [x * 0.84, y * 0.84]).reverse()];
    B.p(L.planks, wood, 0.8).at(0, 0, zz).cut(hoop, q / 100, q / 100, 0.2, { t: 2.2 });
    for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU + 0.17; B.p(L.planks, '#8a5226', 0.85).at(Math.cos(a) * (q - 0.2), Math.sin(a) * (q - 0.2), zz, 0, 0, a).slab(0.52, 0.07, 0.4, 0.01); }
  } else { // a paper windmill in a hoop
    B.p(L.planks, '#e8c8a0', 0.8).at(0, 0, zz, 0, U).ring(q, 0.09, S, D ? 7 : 5);
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.2, P = (e, m, z) => [Math.cos(e) * m, Math.sin(e) * m, zz + z]; for (const f of [1, -1]) { B.at().p(f > 0 ? L.cherry : L.paper, pick(PAL[ORIGAMI], k), 0.9); for (const g of [[P(a, 0.1, 0.1), P(a, q - 0.3, 0.09), P(a + 0.62, q * 0.68, 0.36)], [P(a, 0.1, 0.1), P(a + 0.62, q * 0.68, 0.36), P(a + 0.9, q * 0.52, 0.09)]]) B.face(f > 0 ? g : g.reverse(), null, 2); } }
  }
  for (let k = 0; k < 6; k++) {
    const a = -U + k * TAU / 6, c = Math.cos(a), s = Math.sin(a), m = (q - 0.1) / 2 + 0.1;
    B.p(L.planks, apple ? '#9a6032' : wood, 0.8).at(c * m, s * m, zz + (apple ? 0 : -0.02), 0, 0, a).slab(q - 0.1, apple ? 0.24 : 0.12, apple ? 0.3 : 0.1, 0.02, { t: 2.2 });
    B.p(...(apple ? [0, '#4a4a54', 0.4, 0.7] : GOLD)).at(c * R, s * R, (zz + 0.12 - hz * 0.7) / 2, 0, U).cyl(0.075, 0.075, zz + 0.12 + hz * 0.7, 0.01, D ? 10 : 6); B.at(c * R, s * R, zz, 0, U).cyl(0.17, 0.17, apple ? 0.36 : 0.26, 0.03, D ? 12 : 7);
  }
  B.p(L.planks, apple ? '#8a5226' : '#e8c8a0', 0.8).at(0, 0, zz, 0, U).cyl(0.46, 0.46, 0.44, 0.04, D ? 20 : 10); B.p(...(apple ? [0, '#4a4a54', 0.4, 0.7] : GOLD)).cyl(0.2, 0.2, 0.56, 0.05, D ? 14 : 8); B.at();
}
/** a ribbon out of a book to swing on, its broad side to whoever comes (yaw), its tassel at the end: thin, for it hangs right before his chest */
export function ropeFor(B, zone, len, D, yaw = 0) {
  const C = ['#d0243a', '#e8563c', '#c8202e', '#e8503c', '#d8281c', '#8a3cff', '#f08aa4', '#8a7aff', '#ff6a5a', '#d8a030'][zone], S = D ? 12 : 7;
  B.at().rim('#ffffff').p(L.ribbon, C, 0.55).at(0, -len / 2, 0, yaw).slab(0.2, len, 0.05, 0.01, { t: 1.6 });
  B.p(...GOLD); for (let k = 1, n = Math.round(len / 1.3); k < n; k++) B.at(0, -(k / n) * len, 0, yaw).slab(0.225, 0.05, 0.075, 0.008);
  B.at(0, -len, 0).cyl(0.08, 0.09, 0.2, 0.02, S); B.p(L.scrib, zone === INK ? '#ffcf2e' : '#ffd860', 0.9).at(0, -len - 0.3, 0).cyl(0.065, 0.105, 0.42, 0.015, S, { nu: 4 }); B.p(0, C, 0.7).at(0, 0.03, 0, yaw).slab(0.26, 0.16, 0.16, 0.02); B.at();
}

// ---------------------------------------------------------------- a page that turns: flat here, bent as it goes (BookWorld.js)
/** x across it, y out from the binding (0..R), z: which side (+: what one reads when it stands up) */
export function sheetFor(B, f, D) {
  const w = f.big ? f.w : f.w / 2 + 0.55, R = f.R - 0.1, K = D ? 12 : 7, big = f.big, z = f.zone, th = 0.05, ov = th + 0.03;
  const grid = (x0, x1, y0, y1, zz, side, uv, k = K) => { const n0 = B.n; for (let j = 0; j <= k; j++) for (const i of [0, 1]) { const x = i ? x1 : x0, y = y0 + ((y1 - y0) * j) / k; B.v(x, y, zz, 0, 0, side, uv[0] + (uv[2] - uv[0]) * i, uv[1] + (uv[3] - uv[1]) * (j / k)); } for (let j = 0; j < k; j++) { const a = n0 + j * 2; if ((x1 > x0) === (side > 0)) B.q(a, a + 1, a + 3, a + 2); else B.q(a, a + 2, a + 3, a + 1); } };
  B.at().rim('#ffffff').p(big ? L.paper : pick([L.text, L.notes, L.folk, L.map, L.news, L.strip, L.cherry, L.stars, L.grid, L.orna], z), '#ffffff', 0.9); const t = big ? 6 : 3.2;
  grid(-w, w, 0, R, th, 1, [0, 0, (w * 2) / t, R / t]);
  B.p(big ? L.text : L.text, '#ffffff', 0.9); grid(w, -w, 0, R, -th, -1, [0, 0, (w * 2) / 7, R / 7]);
  // (its cut edges)
  B.p(0, big ? '#e8b440' : pick(PAL[z], 1), 0.7); for (const s of [-1, 1]) { const n0 = B.n; for (let j = 0; j <= K; j++) for (const e of [-1, 1]) B.v(s * w, (R * j) / K, e * th, s, 0, 0, 0, 0); for (let j = 0; j < K; j++) { const a = n0 + j * 2; if (s > 0) B.q(a + 1, a, a + 2, a + 3); else B.q(a, a + 1, a + 3, a + 2); } }
  B.p(0, big ? '#c8202e' : pick(PAL[z], 0), 0.75); for (const s of [-1, 1]) { const x = s * (w - 0.16), e = big ? 0.13 : 0.1; grid(x - e, x + e, 0.1, R - 0.1, ov - 0.01, 1, [0, 0, 1, 1]); grid(x + e, x - e, 0.1, R - 0.1, 0.01 - ov, -1, [0, 0, 1, 1]); }
  if (big) { // the heading of the chapter that begins here, in a frame
    B.p(L.folio, '#ffffff', 0.9); grid(-8.2, 8.2, 3.6, 10.1, ov, 1, part(f.next, 2, 5, 0.004), D ? 7 : 4);
    B.p(...GOLD); for (const s of [-1, 1]) grid(s * 8.55 - 0.09, s * 8.55 + 0.09, 1.2, 10.7, ov + 0.005, 1, [0, 0, 0.1, 4]); grid(-8.6, 8.6, 1.1, 1.3, ov + 0.005, 1, [0, 0, 6, 0.1], 1); grid(-8.6, 8.6, 10.6, 10.8, ov + 0.005, 1, [0, 0, 6, 0.1], 1);
    B.p(L.orna, '#ffffff', 0.7); grid(-7, 7, 1.6, 3.35, ov, 1, [0, 0, 4, 0.5], D ? 3 : 2);
  }
}
/** a paper plane that carries one: over the hands' bar (which is J under the line it flies along) */
export const PLANE_Y = 0.62;
export function planeFor(B, zone, J) {
  const C = PAL[zone], c1 = zone === INK ? '#d8281c' : C[0], W = 1.75, N = 2.05, T = -1.25, h = PLANE_Y, g = 0.085, tip = h + 0.24, ink = zone === INK; B.at().rim('#ffffff');
  // a sheet as thick as card: its upper face, its lower one, the edges between
  const sheet = (P, up, dn, th = 0.035) => { const Q = P.map(([x, y, z]) => [x, y - th, z]); B.p(...up).face(P, null, 1.7); B.p(...dn).face([...Q].reverse(), null, 1.7); B.p(0, ink ? '#141414' : '#fffdf4', 0.9); for (let i = 0; i < P.length; i++) { const a = i, b = (i + 1) % P.length; B.face([P[b], P[a], Q[a], Q[b]]); } };
  for (const s of [-1, 1]) {
    const o = (P) => (s > 0 ? P : P.reverse());
    // (anticlockwise from above: from the nose along the fold to the tail, out to the tip)
    sheet(o([[0, h, N], [s * W, tip, T + 0.12], [s * W * 0.93, tip - 0.01, T], [s * g, h, T]]), [L.notes, '#ffffff', 0.9], [L.paper, '#efe6d6', 0.9]);
    const R = (k, m) => [s * (g + (W - g) * k) * (1 - m), h + 0.012 + (tip - h) * k * (1 - m) + (1 - m) * 0.002, T + (N - T) * m];      // (a stripe along the front edge, and one by the fold)
    B.p(0, c1, 0.75).face(o([[0, h + 0.014, N], R(0.955, 0.04), R(0.74, 0.04)])); B.p(0, C[1], 0.75).face(o([[0, h + 0.014, N - 0.25], R(0.16, 0.0), R(0.05, 0.0)]));
    B.p(L.paper, c1, 0.85).face(o([[0, h - 0.01, N], [0, 0.08, 0.75], [0, 0.08, T + 0.25], [s * g, h - 0.01, T]]), null, 1.8);
  }
  B.p(L.paper, '#e8dcc8', 0.9).face([[0, h - 0.02, N], [g, h - 0.02, T], [-g, h - 0.02, T]]).face([[g, h, T], [0, 0.08, T + 0.25], [-g, h, T]].reverse(), null, 1.8);
  B.p(0, '#4a3a30', 0.6).at(); for (const s of [-1, 1]) for (const zz of [-0.35, 0.35]) B.tube([[s * 0.01, 0.16, zz], [s * 0.4, -J, 0]], 0.016, 5, { open: true });
  B.p(L.wood, '#c88a50', 0.6).at(0, -J, 0, 0, 0, U).cyl(0.034, 0.034, 0.98, 0.006, 10); B.p(0, ink ? '#ffcf2e' : '#ffc21c', 0.5, 0, 0.25); for (const s of [-1, 1]) B.at(s * 0.2, -J, 0, 0, 0, U).cyl(0.043, 0.043, 0.2, 0.008, 10); B.p(0, c1, 0.5); for (const s of [-1, 1]) B.at(s * 0.47, -J, 0, 0, 0, U).cyl(0.06, 0.06, 0.07, 0.015, 10); B.at();
}
/** a strip of card folded to and fro, flat here (y: along it, from its foot) */
export function foldFor(B, c, D) {
  const { hx, hz } = c, N = FOLDS, l = (hz * 2) / N, z = c.zone, th = 0.05, P = PAL[z]; void D;
  for (let k = 0; k < N; k++) { const a = k * l, b = (k + 1) * l, u = (k % 2) * 0.5; B.at().rim(RIMC[z]);
    B.p(k % 2 ? L.paper : pick([L.notes, L.wash, L.rug, L.waves, L.hatch, L.dots, L.star6, L.stars, L.crayon, L.orna], z), k % 2 ? (z === INK ? '#e8e6e0' : '#ffffff') : z === FOREST || z === COMIC || z === SKETCH ? P[(k / 2) % 6 | 0] : '#ffffff', 0.9); B.quad([hx, a, 0], [-hx, a, 0], [-hx, b, 0], [hx, b, 0], [0, u, 1.3, u + 0.5]);
    B.p(L.paper, '#e8e0d0', 0.9); B.quad([-hx, a, -th], [hx, a, -th], [hx, b, -th], [-hx, b, -th]); B.set(B.ed); for (const s of [-1, 1]) B.quad(...(s > 0 ? [[hx, a, -th], [hx, a, 0], [hx, b, 0], [hx, b, -th]] : [[-hx, a, 0], [-hx, a, -th], [-hx, b, -th], [-hx, b, 0]])); }
}
export const FOLDS = 10;

// ---------------------------------------------------------------- what goes with them and stands still, in the world's frame
/** B, the level, the course, D; s0 / s1: which stretch; up(s, yaw, y): folded into the page there */
export function buildExtras(B, level, C, D, s0, s1, up) {
  const f = level.features, cols = level.colliders, on = (s) => s >= s0 && s < s1, sAt = (x, z) => C.project(x, z).s, yawOf = (o) => Math.atan2(o.ux, o.uz);
  const base = (x, y, z, yaw, s) => { B.base(x, y, z, yaw).rim('#ffffff'); up(s === undefined ? sAt(x, z) : s, y); return B; };
  // the slit something slides along, from here to there
  const slit = (ax, az, bx, bz, F, w, zi) => { const l = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az); B.fold().base((ax + bx) / 2, F, (az + bz) / 2, yaw).p(0, zi === INK || zi === COMIC ? '#ffffff' : '#fff8e8', 0.9).at(0, 0.03, 0).slab(w * 2.6, 0.06, l + 1.6, 0.02); B.p(0, '#2a2420', 0.95).at(0, 0.064, 0).slab(w, 0.008, l + 0.9, 0); B.at(); };
  for (const q of f.ferries) if (!q.fly && on(cols[q.id].s)) slit(q.ax, q.az, q.bx, q.bz, C.W(cols[q.id].s), 0.34, q.zone);
  for (const c of level.dynamic) if (c.kind === 'mover' && c.type !== 'ferry' && !c.still && on(c.s) && c.zone !== SPACE) slit(c.ax, c.az, c.bx, c.bz, C.W(c.s), 0.26, c.zone);
  // a lift: two strings from the sky, or two rails of card it climbs
  for (const e of f.elevs) if (on(cols[e.id].s)) {
    const s = cols[e.id].s, F = C.W(s), top = e.y1 + 2.6, yaw = yawOf(e), x = e.h + 0.24;
    base(e.x, F, e.z, yaw, s); const H = top - F, z = e.zone;
    for (const k of [-1, 1]) { if (z === SPACE || z === LAST) { B.p(...(z === LAST ? GOLD : [0, '#8ab4ff', 0.4, 0, 1.2])).at(k * x, H / 2, 0).cyl(0.05, 0.05, H, 0, 6); } else { B.p(z === APPLE ? L.planks : z === INK ? 0 : L.scrib, z === APPLE ? '#c88a50' : z === INK ? '#141414' : '#ffffff', 0.85).at(k * x, H / 2, 0).slab(0.16, H, 0.5, 0.02, { t: 2 }); } }
    if (z !== SPACE && z !== LAST) { B.p(z === APPLE ? L.planks : 0, z === APPLE ? '#a8683a' : z === INK ? '#141414' : '#4a4a58', 0.8).at(0, H - 0.1, 0).slab(x * 2 + 0.6, 0.26, 0.6, 0.04); if (D) for (let y = 1.2; y < H - 1; y += 1.3) for (const k of [-1, 1]) { B.p(0, z === INK ? '#ffcf2e' : '#e8503c', 0.8).at(k * (x + 0.085), y, 0).slab(0.012, 0.36, 0.3, 0); } }
    B.at();
  }
  // behind the wheels: the legs they hang on (on the far side: where one steps on and stands it is free)
  for (const w of f.wheels) if (on(w.s)) {
    const F = C.W(w.s), h = w.y - 0.2 - F, off = w.hz + 0.85, e = 1.45, l = Math.hypot(e, h), a = Math.atan2(e, h), apple = w.zone === APPLE; base(w.x, F, w.z, yawOf(w), w.s); B.rim(apple ? '#e8b878' : '#ffffff');
    for (const k of [-1, 1]) { B.p(L.planks, apple ? '#a8683a' : '#f0d8b8', 0.8).at(k * e / 2, h / 2, off + k * 0.06, 0, 0, k * a).slab(0.24, l, 0.12, 0.02, { t: 2 }); B.at(k * e, 0.06, off + k * 0.06).slab(0.6, 0.12, 0.4, 0.03, { t: 2 }); }
    B.p(L.planks, apple ? '#8a5226' : '#e8c8a0', 0.8).at(0, h * 0.42, off).slab(e * 1.3, 0.16, 0.3, 0.02, { t: 2 });
    B.p(...(apple ? [0, '#4a4a54', 0.4, 0.7] : GOLD)).at(0, h, (off + w.hz + 0.3) / 2 + 0.06, 0, U).cyl(0.12, 0.12, off - w.hz - 0.3 + 0.36, 0.02, D ? 12 : 7); B.at(0, h, off + 0.04, 0, U).cyl(0.24, 0.24, 0.32, 0.03, D ? 14 : 8); B.at();
  }
  // where the lines come up out of the page and go under again
  for (const l of f.lines) { const s = sAt((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2); if (!on(s)) continue; const F = C.W(s); for (const [x, z] of [[l.x0, l.z0], [l.x1, l.z1]]) { const y = l.top - 1.5; base(x, F, z, yawOf(l), s); const h = y - F; if (h > 0.3) B.p(l.zone === SPACE ? L.stars : L.paper, PAL[l.zone][2], 0.9).at().lathe([[1.0, 0], [0.8, h * 0.5], [1.5, h]], D ? 22 : 12, { nu: 3, v1: h / 3 }); B.p(0, '#1a1620', 0.95).disc(1.42, h + 0.0, D ? 22 : 12, 1, { t: 2 }); B.p(0, '#ffffff', 0.8).ring(1.46, 0.09, D ? 22 : 12, 5, { y: h + 0.02 }); B.at(); } }
  // what holds the far end of a strip that folds out, and the box it comes out of
  for (const q of f.topples) { const c = cols[q.id]; if (!on(c.s)) continue; const F = C.W(c.s), y = q.y; for (const e of [0.35, 0.68, 0.99]) { const x = q.x0 + q.ux * q.H * e, z = q.z0 + q.uz * q.H * e; base(x, 0, z, yawOf(q), c.s + q.H * (e - 0.5)); post(B, q.zone, D, C.W(sAt(x, z)), y + 0.12, 0.26); } base(q.x0, F, q.z0, yawOf(q), c.s - 6); const h = y - F; B.p(L.card, '#e8c898', 0.9).at(0, h / 2, -0.35).slab(c.hx * 1.7, h, 0.6, 0.04, { t: 2.4 }); B.at(); }
  // bridges: two posts at either end, ribbons along the sides
  for (const b of level.bridges) { const c0 = cols[b.ids[0]]; if (!on(c0.s)) continue; const yaw = Math.atan2(b.dir.x, b.dir.z), nx = Math.cos(yaw), nz = -Math.sin(yaw), z = b.zone, P = PAL[z];
    for (const s of [-1, 1]) { const w = 0.78; for (const [x, zz, t0] of [[b.sx, b.sz, b.t0], [b.ex, b.ez, b.t1]]) { B.fold().base(x + nx * s * w, 0, zz + nz * s * w, yaw); const F = C.W(sAt(x, zz)); up(sAt(x, zz), F); B.p(z === INK ? 0 : L.planks, z === INK ? '#141414' : '#c08850', 0.85).at(0, (F + t0 + 1.0) / 2, 0).cyl(0.11, 0.09, t0 + 1.0 - F, 0.02, 7); B.p(0, P[1], 0.6).at(0, t0 + 1.08, 0).ball(0.16, 0.16, 0.16, 8, 6); }
      B.base(0, 0, 0, 0); up(c0.s, C.W(c0.s)); const n = D ? 12 : 6, pts = []; for (let k = 0; k <= n; k++) { const v = k / n; pts.push([b.sx + (b.ex - b.sx) * v + nx * s * w, b.t0 + (b.t1 - b.t0) * v + 0.95 - b.sag * Math.sin(Math.PI * v) * 1.4, b.sz + (b.ez - b.sz) * v + nz * s * w]); } B.p(0, z === INK ? '#d8281c' : P[0], 0.7).tube(pts, 0.035, 5, { open: true }); if (D) for (let k = 1; k < n; k++) { const q = pts[k]; B.p(0, P[(k + 1) % 6] === '#1c1c1c' ? '#ffcf2e' : P[(k + 1) % 6], 0.8).at(q[0], q[1] - 0.16, q[2], yaw + U).cut(FLAG, 0.0034, 0.0034, 0.02); B.at(); } } }
  // the stairs round a tower are held by its wall: a rail for the eye along them
  // the dragon: its long body under the plates of its back, its three heads where the row ends
  for (const ch of f.chains) { const c0 = cols[ch.ids[0]], cN = cols[ch.ids[ch.ids.length - 1]], cs = ch.ids.map((i) => cols[i]); if (!on(cs[cs.length >> 1].s)) continue; B.fold().base(0, 0, 0, 0).rim('#ffffff'); void cN; void c0;
    if (ch.type === 'scale') dragon(B, cs, C, D); else if (ch.type === 'dotn') { B.p(0, '#4a4a58', 0.9); for (let i = 0; i + 1 < cs.length; i++) { const a = cs[i], b = cs[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), n = 4; up((a.s + b.s) / 2, C.W(a.s)); for (let k = 1; k < n; k++) { const e = (a.r + 0.1 + (l - 2 * a.r - 0.2) * (k / n)) / l; B.at(a.x + (b.x - a.x) * e, (a.y + (b.y - a.y) * e) - 0.55, a.z + (b.z - a.z) * e, Math.atan2(b.x - a.x, b.z - a.z), -Math.atan2(b.y - a.y, l)).slab(0.09, 0.05, 0.3, 0); } } B.at(); } else if (ch.type === 'rock') { for (const c of cs) { up(c.s, C.W(c.s)); if (D) for (let k = 0; k < 4; k++) { const a = k * 1.7 + c.v * 6; B.p(L.crater, '#a8a0b8', 0.95).at(c.x + Math.cos(a) * 1.9, c.y - 0.9 - k * 0.3, c.z + Math.sin(a) * 1.9, a).facets([[0.02, -0.2], [0.26, 0], [0.02, 0.22]], 5); } } B.at(); } }
  // the paper planes' starting ramps: a post with a loop where the line of dashes begins and ends
  // (the gate of a paper plane: it stands beside the deck, not in it, and high enough for the plane)
  for (const z of level.zips) for (const e of [0, 1]) {
    const k0 = e ? 1 : -1, x = (e ? z.bx : z.ax) + z.ux * 0.9 * k0, zz = (e ? z.bz : z.az) + z.uz * 0.9 * k0, y = (e ? z.by : z.ay) + 1.55, s = e ? z.s1 : z.s0; if (!on(s)) continue;
    const top = y - 1.55 - BOOK.ZIP.HANG, F = C.W(s), ink = z.zone === INK; let w = 1.9;
    for (const c of cols) if (c.kind !== 'ground' && c.type !== 'decor' && Math.abs(c.y + c.hy - top) < 0.3 && Math.hypot(c.x - x, c.z - zz) < 5) { const dx = x - c.x, dz = zz - c.z, a = dx * z.ux + dz * z.uz; if (c.shape === 'cyl') { const q = c.r + 0.16; if (Math.abs(a) < q) w = Math.max(w, Math.sqrt(q * q - a * a) + Math.abs(dz * z.ux - dx * z.uz) + 0.14); } else w = Math.max(w, c.hx + 0.26); }
    B.fold().base(x, 0, zz, Math.atan2(z.ux, z.uz)); up(s, F); const c1 = ink ? '#d8281c' : PAL[z.zone][0];
    for (const k of [-1, 1]) { B.p(ink ? 0 : L.card, ink ? '#141414' : '#e8c898', 0.9).at(k * w, (F + y) / 2, 0).slab(0.2, y - F, 0.2, D ? 0.03 : 0, { t: 2 }); if (D) B.p(0, c1, 0.7).at(k * w, top + 1.1, 0).slab(0.24, 0.3, 0.24, 0.02); }
    B.p(0, c1, 0.7).at(0, y, 0).slab(w * 2 + 0.44, 0.24, 0.26, 0.04); B.at();
  }
  // what hangs the ribbons: a beam between two tall posts, out of the way
  for (const r of level.ropes) if (on(r.s)) { const F = C.W(r.s), yaw = Math.atan2(r.ux, r.uz), z = r.zone, y = r.y + 0.25; B.fold().base(r.x, 0, r.z, yaw); up(r.s, F); const P = PAL[z], X = 3.4; for (const k of [-1, 1]) { B.p(z === INK ? 0 : L.card, z === INK ? '#141414' : z === SPACE ? '#8a98d8' : '#f0d8b0', 0.9).at(k * X, (F + y) / 2, 0).slab(0.34, y - F, 0.12, D ? 0.03 : 0, { t: 2 }); } B.p(0, z === INK ? '#d8281c' : P[1], 0.7).at(0, y + 0.02, 0).slab(X * 2 + 0.8, 0.3, 0.18, 0.05); if (D) for (const k of [-1, 1]) B.p(...GOLD).at(k * (X + 0.45), y + 0.02, 0).cut(starShape(5, 0.45), 0.42, 0.42, 0.1); B.at(); }
  B.fold();
}
const FLAG = shape('M-50 50 L50 50 L0 -60 Z');

// the dragon of the fairy tale: it winds under the plates one walks on
function dragon(B, cs, C, D) {
  const F = C.W(cs[cs.length >> 1].s), n = cs.length, P = [], a = cs[0], b = cs[n - 1], g = '#3f9a5a';
  const dir = (p, q) => { const l = Math.hypot(q.x - p.x, q.z - p.z) || 1; return [(q.x - p.x) / l, (q.z - p.z) / l]; }, d0 = dir(cs[1], a), d1 = dir(cs[n - 2], b);
  // (the tail first, down on the page; the necks at the far end rise to the sides)
  P.push([a.x + d0[0] * 7 + d0[1] * 3.4, F + 0.4, a.z + d0[1] * 7 - d0[0] * 3.4], [a.x + d0[0] * 4 + d0[1] * 2.6, F + 0.9, a.z + d0[1] * 4 - d0[0] * 2.6]);
  for (const c of cs) P.push([c.x, c.y - 0.86, c.z]);
  const M = []; for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < 2; k++) { const e = k / 2, p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], h = (j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * e + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * e * e + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * e * e * e); M.push([h(0), h(1), h(2)]); } M.push(P[P.length - 1]);
  const K = M.length - 1, rad = (t) => 0.12 + 0.78 * Math.min(1, t * K / 5);
  B.at().p(L.scales, g, 0.6).tube(M, rad, D ? 12 : 7, { nu: 4, t: 1.6 }); B.p(L.wash, '#f0d078', 0.7); 
  // short legs down to the page, and folds of card that hold the belly up
  for (let i = 1; i < n - 1; i += 2) { const c = cs[i], h = c.y - 0.9 - F; if (h > 0.6) { B.p(L.card, '#e8c890', 0.9).at(c.x, F + h / 2, c.z, c.hd || 0).slab(0.9, h, 0.09, 0.02, { t: 2 }); B.at(c.x, F + h / 2, c.z, (c.hd || 0) + U).slab(0.9, h, 0.09, 0.02, { t: 2 }); } }
  // its three heads: to the left, to the right and up in the middle; all out of the way
  const yaw = Math.atan2(d1[0], d1[1]);
  for (const [sx, up1, k] of [[-1, 4.4, 1], [1, 5.0, 1], [1.7, 2.2, 0.8]]) {
    const q0 = [b.x, b.y - 0.86, b.z], out = [d1[1] * -sx, d1[0] * sx], P1 = (f, o, y) => [b.x + d1[0] * f + out[0] * o, b.y + y, b.z + d1[1] * f + out[1] * o];
    const N = [q0, P1(0.6, 2.2, -0.4), P1(1.4, 3.8, up1 * 0.45), P1(1.0, 4.4, up1 * 0.8), P1(0.2, 4.2, up1 + 0.4)]; B.at().p(L.scales, g, 0.6).tube(N, (t) => (0.62 - 0.2 * t) * k, D ? 11 : 7, { nu: 3, t: 1.6 });
    const h = N[4], hy = yaw + Math.PI + sx * 0.25; // (they look back at whoever comes)
    const W = (x, y, z) => [h[0] + Math.cos(hy) * x + Math.sin(hy) * z, h[1] + y, h[2] - Math.sin(hy) * x + Math.cos(hy) * z];
    B.p(L.scales, g, 0.55).at(...W(0, 0.12, 0.5), hy, 0.08).slab(1.0 * k, 0.62 * k, 1.7 * k, 0.18, { t: 1.4 }); B.p(0, '#c8202e', 0.6).at(...W(0, -0.24, 0.6), hy, 0.22).slab(0.8 * k, 0.12, 1.5 * k, 0.03); B.p(L.scales, '#2f8a4a', 0.55).at(...W(0, -0.44, 0.5), hy, 0.34).slab(0.84 * k, 0.26 * k, 1.5 * k, 0.08, { t: 1.4 });
    B.p(0, '#ffffff', 0.4); if (D) for (const e of [-1, 1]) for (let i = 0; i < 4; i++) B.at(...W(e * 0.4 * k, -0.2, 0.7 + i * 0.22), hy, Math.PI).cyl(0.07, 0.0, 0.2, 0, 4, { noB: 1 }); for (const e of [-1, 1]) { B.p(0, '#ffe04a', 0.3, 0, 0.9).at(...W(e * 0.36 * k, 0.5 * k, 0.36), hy).ball(0.17, 0.2, 0.17, 9, 6); B.p(0, '#141414', 0.4).at(...W(e * 0.38 * k, 0.52 * k, 0.5), hy).ball(0.07, 0.13, 0.07, 7, 5); B.p(...GOLD).at(...W(e * 0.34 * k, 0.78 * k, -0.2), hy, -0.7).cyl(0.13, 0.02, 0.8, 0, 6, { noB: 1 }); }
    B.p(0, '#ff9a2c', 0.6, 0, 0.8).at(...W(0, -0.3, 1.5), hy, U).cut(shape('M-20 0 C-40 60 -10 80 0 130 C14 80 44 60 20 0 Z'), 0.01 * k, 0.012 * k, 0.05);
  }
  B.at();
}

// ---------------------------------------------------------------- what stands about on the page near the way (solid, all of it)
const TREE = shape('M-9 0 L-7 40 C-44 36 -58 62 -44 80 C-60 100 -40 128 -18 122 C-8 146 26 142 30 120 C54 118 62 92 46 78 C58 56 36 34 7 40 L9 0 Z', 5), FIR = shape('M-8 0 L-8 18 L-50 18 L-26 52 L-40 52 L-18 86 L-28 86 L0 130 L28 86 L18 86 L40 52 L26 52 L50 18 L8 18 L8 0 Z'), SUNFL = flowerShape(13, 0.26, 4), BUSH = shape('M-60 0 C-74 30 -50 52 -34 44 C-26 66 12 68 20 48 C44 58 70 30 60 0 Z', 5);
export { TREE, FIR, BUSH };
export function decorFor(B, o, D) {
  const { r, h, kind, zone: z } = o, V = Math.floor(o.v * 997), P = PAL[z], C = pick(P, V), S = seg(D, 1.4), q = r * 0.9;
  const X = (pts, sx, sy, m, oo = {}, y = 0) => { // two cards across each other
    B.p(...m); for (const a of D ? [0, U] : [0]) B.at(0, y, 0, a).cut(pts, sx, sy, 0.09, { t: 2.6, ...oo }); B.at(); };
  const foot = (m = [L.paper, '#ffffff', 0.9]) => { B.p(...m).at(0, 0.05, 0).drum(q, q * 0.98, 0.1, 0.03, S, { t: 3 }); B.at(); };
  B.at().shade(1).rim(RIMC[z]);
  switch (z) {
    case DESK: {
      if (kind < 2) { pile(B, D, q * 0.74, q * 0.62, 0, Math.min(h, 1.6 + (V % 4) * 0.8), o.v); } else if (kind === 2) { const C2 = ['#d83a2c', '#2a5fb8', '#2f7a5a'][V % 3], hh = Math.min(h, 3.4); B.p(0, C2, 0.3).lathe([[q * 0.7, 0], [q * 0.78, 0.2], [q * 0.8, hh]], S); B.disc(q * 0.8, hh, S, 1, { ri: q * 0.7 }); B.p(0, '#1a1a20', 0.9).disc(q * 0.7, hh - 0.3, S); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; B.p(0, pick(P, k + V), 0.4).at(Math.cos(a) * q * 0.4, hh * 0.9, Math.sin(a) * q * 0.4, a, 0.16).cyl(0.24, 0.24, hh * 1.1, 0, 6, { noB: 1 }); B.p(L.wood, '#f8d8a4', 0.8).at(Math.cos(a) * q * 0.4, hh * 0.9 + 0.2, Math.sin(a) * q * 0.4, a, 0.16).cyl(0.24, 0.03, 0.5, 0, 6, { noB: 1, y: hh * 0.55 + 0.05 }); } } else if (kind === 3) { const k = V % 3; B.p(0, ['#c8d0d8', '#e8b84a', '#d86a5a'][k], 0.3, 0.7); for (let j = 0; j < 5; j++) { const a = j * 1.3 + V; B.at(Math.cos(a) * q * 0.45, 0.1 + j * 0.16, Math.sin(a) * q * 0.45, a).tube(CLIP, 0.07, 6, { open: true }); } B.at(); } else if (kind === 4) { B.p(L.leather, C, 0.5).at(0, 0, 0).slab(0.02, 0.02, 0.02, 0); const hh = Math.min(h, 3.6), a = 0.24; for (const s of [-1, 1]) { B.p(L.leather, C, 0.5).at(0, hh / 2, s * hh * a * 0.52, 0, s * -a).slab(q * 1.4, hh, 0.12, 0.03, { t: 2.4 }); B.p(L.text, '#ffffff', 0.9).at(0, hh / 2, s * (hh * a * 0.52 - 0.14), 0, s * -a).slab(q * 1.28, hh * 0.92, 0.1, 0, { t: 3 }); } } else { const hh = Math.min(h, 2.2); B.rim('#ffffff').p(L.ribbon, C, 0.4).drum(q * 0.7, q * 0.7, hh, 0.06, S, { y: hh / 2, nu: 6, v1: 2, t: 2, top: [L.card, '#f0d0a0', 0.9] }); B.p(0, '#e8dcc0', 0.7).at(0, 0.09, 0).cyl(q * 0.86, q * 0.86, 0.18, 0.03, S); B.at(0, hh + 0.09, 0).cyl(q * 0.86, q * 0.86, 0.18, 0.03, S); }
      break;
    }
    case FOREST: if (kind < 2) { foot([L.leaves, '#a8d078', 0.9]); X(TREE, q / 58, h / 134, [L.leaves, pick(['#6ab04a', '#f0a838', '#e88a5a', '#4a9a7a'], V), 0.9]); B.p(L.bark, '#b88050', 0.95).at(0, h * 0.14, 0).cyl(0.34, 0.24, h * 0.28, 0, 8, { nu: 1 }); } else if (kind === 2) { foot([L.leaves, '#a8d078', 0.9]); X(FIR, q / 52, h / 130, [L.leaves, pick(['#3f8a5a', '#2f7a6a', '#5a9a4a'], V), 0.9]); } else if (kind === 3) { foot([L.leaves, '#a8d078', 0.9]); const hh = Math.min(h, 4.6); B.p(L.paper, '#fff4e0', 0.9).lathe([[0.5, 0], [0.3, hh * 0.4], [0.36, hh * 0.7]], S); B.p(L.wash, pick(['#e23a2c', '#e88a2c', '#8a5ad0'], V), 0.5).lathe([[q * 0.86, hh * 0.62], [q * 0.8, hh * 0.72], [q * 0.5, hh * 0.9], [0.02, hh]], S); B.p(L.scrib, '#fff0dc', 0.95).disc(q * 0.86, hh * 0.62, S, -1, { t: 2 }); if (D) { B.p(0, '#ffffff', 0.8); for (let k = 0; k < 7; k++) { const a = k * 2.4; B.at(Math.cos(a) * q * 0.56, hh * 0.86, Math.sin(a) * q * 0.56).ball(0.16, 0.09, 0.16, 7, 4); } } } else if (kind === 4) { const hh = Math.min(h, 4.4), f = part(V % 4, 2, 2), w = q * 1.2, y = hh * 0.58; B.p(L.cottage, '#ffffff', 0.85).at(0, y / 2, 0).slab(w, y, w, 0.03, { f, noB: 1 }); B.p(L.scales, pick(['#d8583c', '#7a6ab8', '#5a9a5a', '#c88a3a'], V), 0.85).at(); const e = w * 0.6; for (let i = 0; i < 4; i++) { const A = [[e, y, e], [-e, y, e], [-e, y, -e], [e, y, -e]], a = A[i], b = A[(i + 1) % 4]; B.face([b, a, [0, hh, 0]], null, 1.4); } B.p(L.planks, '#c89060', 0.9).face([[-e, y - 0.01, -e], [e, y - 0.01, -e], [e, y - 0.01, e], [-e, y - 0.01, e]], null, 2); } else { foot([L.leaves, '#a8d078', 0.9]); X(BUSH, q / 66, Math.min(h, 2.6) / 60, [L.leaves, '#7ab84a', 0.9]); if (D) for (let k = 0; k < 5; k++) { const a = k * TAU / 5; B.p(0, pick(P, k + V), 0.8).at(Math.cos(a) * q * 0.6, 0.9 + (k % 3) * 0.5, Math.sin(a) * q * 0.6, -a + U).cut(flowerShape(5, 0.4, 4), 0.42, 0.42, 0.05); } } break;
    case APPLE: if (kind < 2) { foot([L.meadow, '#fff0b0', 0.9]); X(TREE, q / 58, h / 134, [L.leaves, pick(['#5a9a4a', '#7aa83a'], V), 0.9]); B.p(L.bark, '#a87048', 0.95).at(0, h * 0.14, 0).cyl(0.34, 0.24, h * 0.28, 0, 8); if (D) for (let k = 0; k < 8; k++) { const a = k * U + 0.0, e = q * (0.3 + 0.28 * (k % 3)); B.p(0, '#ffc21c', 0.3, 0.3, 0.4).at(Math.cos(a) * e, h * (0.4 + 0.08 * (k % 6)), Math.sin(a) * e).ball(0.22, 0.22, 0.22, 9, 6); } } else if (kind === 2) { foot([L.meadow, '#fff0b0', 0.9]); const n = 3; for (let k = 0; k < n; k++) { const a = k * TAU / n + V, hh = Math.min(h, 4) * (0.8 + 0.1 * k); B.p(0, '#4a8a3a', 0.9).at(Math.cos(a) * q * 0.5, hh / 2, Math.sin(a) * q * 0.5).cyl(0.07, 0.06, hh, 0, 5); B.p(L.crayon, '#f8b81c', 0.8).at(Math.cos(a) * q * 0.5, hh, Math.sin(a) * q * 0.5, Math.PI + (k - 1) * 0.4, -0.25).cut(SUNFL, 0.86, 0.86, 0.06); B.p(0, '#5a3214', 0.9).cut(roundShape('o', 14, () => 1), 0.42, 0.42, 0.1); } } else if (kind === 3) { const hh = Math.min(h, 2.6); B.p(L.scrib, '#f0c860', 0.95).lathe([[q * 0.8, 0], [q * 0.86, hh * 0.3], [q * 0.5, hh * 0.76], [0.05, hh]], S, { nu: 5 }); B.p(0, '#c8202e', 0.8).at(0, hh * 0.52, 0).ring(q * 0.74, 0.06, S, 4); } else if (kind === 4) { const hh = Math.min(h, 2.4); B.p(L.wash, pick(['#b8582c', '#c87a3a'], V), 0.45).lathe([[q * 0.4, 0], [q * 0.74, hh * 0.4], [q * 0.7, hh * 0.56], [q * 0.4, hh * 0.84], [q * 0.5, hh]], S); B.lathe([[q * 0.5, hh], [q * 0.38, hh - 0.12]], S); B.p(L.shevitsa, '#ffffff', 0.8).rings([[q * 0.752, hh * 0.36, 1, 0], [q * 0.752, hh * 0.5, 1, 0]], S, { nu: 4, v1: 0.24 }); B.p(0, '#3a1408', 0.9).disc(q * 0.4, hh - 0.1, S); } else { foot([L.meadow, '#fff0b0', 0.9]); const hh = Math.min(h, 3.4); B.p(L.wash, '#ffffff', 0.95); for (const s of [-1, 1]) B.at(s * 0.28, 0, 0, s * U).cut(SHEEP, s * q / 88, hh / 120, 0.1, { t: 2 }); B.p(0, '#2a2020', 0.8).at(0.45, 0, 0, U).cut(SHEEPH, q / 88, hh / 120, 0.7); } break;
    case SEA: if (kind < 2) { foot([L.crayon, '#f0d090', 0.95]); B.p(L.bark, '#c89058', 0.95).tube([[0, 0, 0], [0.2, h * 0.4, 0.1], [0.6, h * 0.86, 0]], (t) => 0.3 - 0.12 * t, 7, { nu: 1, t: 2 }); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; B.p(L.leaves, k % 2 ? '#4aa86a' : '#6ac05a', 0.85).at(0.6 + Math.cos(a) * 0.1, h * 0.86, Math.sin(a) * 0.1, -a, 0, 0).cut(PALM, q / 100, q / 90, 0.05, { t: 2 }); } } else if (kind === 2) { const hh = Math.min(h, 3); B.p(L.planks, '#ffffff', 0.8); for (const [x, zz, y, s] of [[-0.5, 0.2, 0, 1], [0.6, -0.3, 0, 0.9], [0.05, 0, 1, 0.8]]) B.at(x * q, 0, zz * q).lathe([[0.62 * s, y * 1.4], [0.76 * s, y * 1.4 + 0.7], [0.62 * s, y * 1.4 + 1.4]], S).disc(0.62 * s, y * 1.4 + 1.4, S, 1, { t: 2 }); void hh; } else if (kind === 3) { B.p(L.waves, '#ffffff', 0.7); for (let k = 0; k < 3; k++) B.at(0, 0, (k - 1) * q * 0.55).cut(WAVE, q / 104, Math.min(h, 2.6) / 100 * (0.7 + 0.15 * k), 0.09, { t: 2.2 }); } else if (kind === 4) { const hh = Math.min(h, 5); foot([L.planks, '#e8b888', 0.8]); B.p(L.wood, '#a87040', 0.8).at(0, hh / 2, 0).cyl(0.12, 0.09, hh, 0.02, 7); B.p(L.sail, '#ffffff', 0.9).at(0, hh * 0.68, 0.14, Math.PI).cut(shape('M-50 -40 Q0 -54 50 -40 L44 40 Q0 28 -44 40 Z'), q / 56, hh * 0.0062, 0.05); } else { foot([L.crayon, '#f0d090', 0.95]); B.p(L.shell, '#ffffff', 0.6).at(0, q * 0.55, 0, Math.PI, -0.2).cut(SCALLOP, q * 0.62, q * 0.62, 0.16); B.p(L.wash, '#e8603c', 0.6).at(q * 0.4, 0.16, -q * 0.5, 0, -U + 0.2).cut(starShape(5, 0.5), 0.6, 0.6, 0.14); } break;
    case INK: if (kind < 2) { const hh = Math.min(h, 6.6); foot([0, '#141414', 0.7]); B.p(0, '#141414', 0.5, 0.3).at(0, hh / 2, 0).cyl(0.13, 0.08, hh, 0.02, 7); B.at().disc(0.5, hh - 0.1, 8, -1).lathe([[0.5, hh - 0.1], [0.12, hh + 0.24], [0.02, hh + 0.4]], 8); B.p(0, '#ffcf2e', 0.4, 0, 2.2).lathe([[0.2, hh - 0.86], [0.38, hh - 0.1]], 8).disc(0.2, hh - 0.86, 8, -1); } else if (kind === 2) { for (let k = 0; k < 3; k++) { const e = q * 0.62 * (1 - k * 0.2), y = k * e * 1.5; B.p(L.abc, '#ffffff', 0.85).at(0, 0, 0); const yy = [0, q * 1.12, q * 2.0][k]; void y; if (yy + e * 1.8 > h + 1) break; const f = part((V + k * 5) % 16, 4, 4, 0.03); B.at(0, yy + e * 0.9, 0, k * 0.35).slab(e * 1.8, e * 1.8, e * 1.8, 0.07, { f, tf: f }); } } else if (kind === 3) { const hh = Math.min(h, 3); B.rim('#ffffff').p(L.news, '#ffffff', 0.9).at(0, hh / 2, 0).slab(q * 1.2, hh, q * 0.9, 0.05, { f: [0, 0, 1, 1], top: [0, '#141414', 0.7] }); B.p(0, '#141414', 0.7).at(0, hh + 0.14, 0).slab(q * 1.4, 0.28, q * 1.1, 0.05); } else if (kind === 4) { foot([0, '#141414', 0.7]); X(INKTREE, q / 58, h / 134, [0, '#141414', 0.8]); } else { const hh = Math.min(h, 2.2); B.p(0, '#d8281c', 0.5).lathe([[q * 0.36, 0], [q * 0.36, hh * 0.72], [q * 0.44, hh * 0.76], [q * 0.3, hh * 0.94], [0.02, hh]], S); B.p(0, '#141414', 0.6); for (const a of [0, U]) B.at(0, hh * 0.5, 0, a, 0, U).cyl(0.16, 0.16, q * 0.96, 0.03, 8); } break;
    case COMIC: if (kind < 2) { const n = 2 + (V % 2); let y = 0; for (let k = 0; k < n; k++) { const e = q * (1.24 - k * 0.24), hh = h / n; B.p(L.flats, pick(P, V + k), 0.8).at(0, y + hh / 2, 0, k * 0.2).slab(e, hh, e, 0.07, { t: 4.2, top: [0, pick(P, V + k + 2), 0.8] }); y += hh; } } else if (kind === 2) { foot([0, '#ffffff', 0.9]); const y = Math.min(h, 4.6) * 0.62, e = q * 0.96; B.p(0, '#17131f', 0.8).at(0, y / 2, 0).cyl(0.08, 0.08, y, 0, 6); B.p(L.burst, '#ffffff', 0.8).at(0, y, 0.08, Math.PI).cut(starShape(14, 0.78), e, e, 0.1, { back: [0, '#ff2f56', 0.8] }); } else if (kind === 3) { foot([0, '#ffffff', 0.9]); const hh = Math.min(h, 5), e = q * 0.92; B.p(0, '#17131f', 0.8).at(0, 0.5, 0).slab(0.16, 1, 0.16, 0); B.p(0, pick(P, V), 0.8).at(0, 0.8 + (hh - 0.8) / 2, 0).slab(e * 2, hh - 0.8, 0.2, 0.06); const f = part(V % 4, 2, 2, 0.01); for (const a of [0, Math.PI]) { B.p(L.strip, '#ffffff', 0.8).at(0, 0.8 + (hh - 0.8) / 2, 0, a).quad([-e * 0.9, -(hh - 1) / 2, 0.11], [e * 0.9, -(hh - 1) / 2, 0.11], [e * 0.9, (hh - 1) / 2, 0.11], [-e * 0.9, (hh - 1) / 2, 0.11], f); } } else if (kind === 4) { foot([0, '#ffffff', 0.9]); X(BUSH, q / 66, Math.min(h, 3) / 62, [L.dots, '#21c46b', 0.8]); } else { const hh = Math.min(h, 3); B.p(L.words, '#ffffff', 0.4).at(0, 0, 0).drum(q * 0.66, q * 0.66, hh, 0.09, S, { y: hh / 2, nu: 1, v0: 0, v1: 0.5, t: 2, top: [0, '#d8dee6', 0.3, 0.6] }); } break;
    case ORIGAMI: if (kind < 2) { const n = 3, hh = Math.min(h, 6); foot([L.star6, '#d8f0d8', 0.9]); for (let k = 0; k < n; k++) { const y = 0.6 + (k * (hh - 0.8)) / n, e = q * (0.96 - k * 0.24); B.p(L.folds, pick(['#8ac878', '#6ab8a0', '#f4a0b4', '#f0c070'], V), 0.9).at(0, 0, 0, k * 0.4).facets([[e, y], [0.0001, y + (hh - 0.8) / n * 1.5]], 6, { t: 2 }); B.lid(e, y, 6, -1, { t: 2 }); } B.p(L.paper, '#d8b090', 0.9).at(0, 0.4, 0).cyl(0.24, 0.24, 0.8, 0, 6); } else if (kind === 2) { const hh = Math.min(h, 5); B.p(L.folds, pick(['#8aa0d8', '#a890d0', '#7ab8b0'], V), 0.9).at(0, 0, 0, o.v * 3).facets([[q, 0], [q * 0.42, hh * 0.62]], 7, { t: 2.4 }); B.p(L.paper, '#ffffff', 0.9).facets([[q * 0.42, hh * 0.62], [0.0001, hh]], 7, { t: 2 }); } else if (kind === 3) { foot([L.arcs, '#a8d8e8', 0.8]); crane(B, C, q * 0.36, 0, 1.3, 0, o.v * 6); } else if (kind === 4) { foot([L.star6, '#ffe0e8', 0.9]); const hh = Math.min(h, 4.4); B.p(0, '#6a4a3a', 0.8).at(0, hh / 2, 0).cyl(0.07, 0.07, hh, 0, 5); for (let k = 0; k < 4; k++) { const n = 8, y = hh - 0.2; void n; B.p(L.paper, pick(PAL[ORIGAMI], V + k), 0.9).at(0, y, 0.14, 0, 0, k * U).face([[0, 0, 0], [q * 0.8, 0, 0], [q * 0.8, q * 0.8, 0.1], [0.0, q * 0.4, 0.34]], null, 1.6); B.face([[0, 0, 0], [0, q * 0.4, 0.34], [q * 0.8, q * 0.8, 0.1], [q * 0.8, 0, 0]], null, 1.6); } } else { const hh = Math.min(h, 3.4); B.p(L.paper, C, 0.85, 0, 0.3); const n = 6; for (let k = 0; k < n; k++) { const y0 = 0.2 + (k * (hh - 0.5)) / n, e = (hh - 0.5) / n; B.rings([[q * 0.56, y0, 0.8, -0.6], [q * 0.66, y0 + e / 2, 1, 0], [q * 0.56, y0 + e, 0.8, 0.6]], S); } B.p(0, '#2a2430', 0.6).at(0, 0.1, 0).cyl(q * 0.5, q * 0.5, 0.2, 0.02, S); B.at(0, hh - 0.2, 0).cyl(q * 0.57, q * 0.57, 0.24, 0.02, S); } break;
    case SPACE: if (kind < 2) { const hh = Math.min(h, 3.6); B.p(L.crater, pick(['#c8b0e8', '#a8b8e8', '#e8c0b0'], V), 0.95).at(0, 0, 0, o.v * 6).facets([[q * 1.0, 0], [q * 0.8, hh * 0.4, 0.4], [q * 0.3, hh, 0]], 7, { t: 3 }); B.lid(q * 0.3, hh, 7, 1, { t: 3 }); } else if (kind === 2) { B.p(0, '#c8d4e8', 0.2, 0.3).ball(q * 0.86, Math.min(h, q * 0.86), q * 0.86, S, 7, { a0: 0 }); B.p(0, '#ffe9a0', 0.3, 0, 1.4); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; B.at(Math.cos(a) * q * 0.77, q * 0.36, Math.sin(a) * q * 0.77, -a + U, -0.44).slab(0.5, 0.4, 0.06, 0.04); } B.p(0, '#8a98b8', 0.4, 0.5).at(0, 0.12, 0).cyl(q * 0.94, q * 0.94, 0.24, 0.05, S); } else if (kind === 3) { const hh = Math.min(h, 6.5), e = q * 0.44; B.p(0, '#ffffff', 0.4).lathe([[e * 0.6, 0.7], [e, hh * 0.3], [e, hh * 0.62], [e * 0.6, hh * 0.84]], S); B.p(0, C, 0.4).lathe([[e * 0.6, hh * 0.84], [0.02, hh]], S); for (let k = 0; k < 3; k++) { const a = k * TAU / 3; B.at(Math.cos(a) * e * 0.8, 0, Math.sin(a) * e * 0.8, -a).cut(shape('M0 200 C50 140 110 70 110 0 L70 0 L60 60 L0 80 Z'), e / 100, hh / 480, 0.12); } B.p(0, '#8fe0ff', 0.2, 0.2, 0.8).at(0, hh * 0.52, -e - 0.02, Math.PI).cut(roundShape('o', 14, () => 1), e * 0.42, e * 0.42, 0.06); } else if (kind === 4) { foot([L.crater, '#a8b0d8', 0.9]); const hh = Math.min(h, 5); B.p(0, '#d8deea', 0.3, 0.6).at(0, hh * 0.35, 0).cyl(0.16, 0.12, hh * 0.7, 0, 7); B.at(0, hh * 0.72, 0, o.v * 6, -0.6).p(0, '#eef2fa', 0.4).lathe([[0.1, 0], [q * 0.4, 0.14], [q * 0.76, 0.5]], S); B.lathe([[q * 0.76, 0.5], [q * 0.4, 0.2], [0.1, 0.07]].reverse().reverse(), S); } else { foot([L.stars, '#8a9aff', 0.7]); const y = Math.min(h, 4.6) * 0.66; B.p(0, '#8ab4ff', 0.4, 0, 0.8).at(0, y / 2, 0).cyl(0.05, 0.05, y, 0, 5); X(starShape(5, 0.45), q * 0.6, q * 0.6, [L.crayon, C, 0.6, 0, 0.6], {}, y); } break;
    case SKETCH: if (kind < 2) { foot([L.grid, '#ffffff', 0.9]); X(TREE, q / 58, h / 134, [L.scrib, pick(['#b0e8b0', '#ffe0a0', '#c8e0ff'], V), 0.9]); } else if (kind === 2) { const hh = Math.min(h, 3.6), e = q * 0.66; B.p(L.doodle, '#ffffff', 0.9).at(0, hh / 2, 0).slab(e * 2, hh, e * 2, 0.06, { f: part(V % 4, 2, 2, 0.02), top: [L.crayon, C, 0.9] }); } else if (kind === 3) { foot([L.grid, '#ffffff', 0.9]); const hh = Math.min(h, 4.4), k = hh / 120; B.p(0, '#4a4a58', 0.9); B.at(0, 0, 0).cut(STICK, k, k, 0.16); } else if (kind === 4) { const hh = Math.min(h, 5.4), e = 0.52; B.p(0, C, 0.4).at(0, hh * 0.58, 0, 0.39).cyl(e, e, hh * 0.84, 0, 8, { noB: 1 }); B.disc(e, hh * 0.42, 8, 1); B.p(L.wood, '#f8d8a4', 0.8).at(0, hh * 0.1, 0, 0.39).cyl(0.06, e, hh * 0.2, 0, 8, { noB: 1 }); B.p(0, '#4a4a58', 0.9).at(0, 0.02, 0).drum(q * 0.5, q * 0.5, 0.04, 0, S); } else { foot([L.grid, '#ffffff', 0.9]); X(gearShape(10, 0.16), q * 0.7, q * 0.7, [L.crayon, C, 0.9], {}, q * 0.74); } break;
    default: if (kind < 2) { const hh = Math.min(h, 6), e = q * 0.42; B.p(L.stone, '#fff0d0', 0.8).lathe([[e * 1.3, 0], [e * 1.3, 0.3], [e, 0.5], [e * 0.9, hh - 0.6], [e * 1.35, hh - 0.2], [e * 1.35, hh]], S, { nu: 3, v1: hh / 3 }); B.disc(e * 1.35, hh, S, 1, { t: 2 }); B.p(...GOLD).ring(e * 1.0, 0.09, S, 5, { y: 0.62 }); B.ring(e * 0.95, 0.09, S, 5, { y: hh - 0.66 }); } else if (kind === 2) pile(B, D, q * 0.7, q * 0.56, 0, Math.min(h, 3.8), o.v); else if (kind === 3) { const hh = Math.min(h, 4); foot([L.orna, '#ffffff', 0.7]); B.p(...GOLD).lathe([[q * 0.4, 0.1], [0.12, 0.4], [0.12, hh * 0.6], [q * 0.3, hh * 0.68]], S); B.disc(q * 0.3, hh * 0.68, S, 1, { t: 2 }); B.p(L.paper, '#fff6dc', 0.5, 0, 0.3).at(0, hh * 0.68 + 0.5, 0).cyl(0.22, 0.22, 1, 0.03, 10); B.p(0, '#ffb43a', 0.5, 0, 3).at(0, hh * 0.68 + 1.3, 0).ball(0.13, 0.28, 0.13, 8, 6); } else if (kind === 4) { foot([L.orna, '#ffffff', 0.7]); const hh = Math.min(h, 5); B.p(L.crayon, pick(['#fff0d0', '#f0c860', '#e8a0a8'], V), 0.8).at(0, hh * 0.52, 0, Math.PI, 0, 0.16).cut(QUILL, q / 90, hh / 230, 0.09, { t: 2.4 }); B.p(0, '#1f2a5e', 0.1, 0.3).at().lathe([[q * 0.4, 0.1], [q * 0.5, 0.3], [q * 0.46, 0.8], [q * 0.26, 1.0], [q * 0.3, 1.2]], S); B.disc(q * 0.3, 1.19, S); } else { const hh = Math.min(h, 4.2), e = q * 0.8; foot([L.orna, '#ffffff', 0.7]); B.p(...GOLD).at(0, hh * 0.56, 0).slab(e * 2, hh * 0.8, 0.24, 0.08, { t: 2 }); const m = [L.map, L.folk, L.orna, L.apple][V % 4]; for (const a of [0, Math.PI]) B.p(m, '#ffffff', 0.8).at(0, hh * 0.56, 0, a).quad([-e * 0.84, -hh * 0.33, 0.13], [e * 0.84, -hh * 0.33, 0.13], [e * 0.84, hh * 0.33, 0.13], [-e * 0.84, hh * 0.33, 0.13]); B.p(...GOLD); for (const s of [-1, 1]) B.at(s * e * 0.6, hh * 0.1, 0, 0, 0, s * 0.2).slab(0.14, hh * 0.24, 0.5, 0.03); }
  }
  B.at();
}
const CLIP = [[-0.3, 0, 0.5], [-0.3, 0, -0.6], [-0.2, 0, -0.78], [0.1, 0, -0.78], [0.2, 0, -0.6], [0.2, 0, 0.7], [0.1, 0, 0.86], [-0.02, 0, 0.8], [-0.06, 0, 0.6], [-0.06, 0, -0.3]];
const SHEEP = shape('M-60 34 L-60 0 L-48 0 L-46 30 C-20 24 20 24 40 30 L42 0 L54 0 L56 40 C78 50 80 84 58 92 C46 114 14 116 2 102 C-16 116 -48 108 -52 92 C-80 88 -82 50 -60 34 Z', 4), SHEEPH = shape('M58 70 C58 56 88 50 92 66 C94 84 82 98 70 96 C62 92 58 84 58 70 Z', 4), PALM = shape('M0 0 C30 34 70 30 100 -16 L84 -6 L80 -22 L66 -4 L58 -20 L46 0 L36 -14 L26 4 L16 -10 Z', 4), WAVE = shape('M-100 0 L-100 60 C-86 90 -56 96 -44 70 C-30 96 -4 98 8 72 C20 98 46 100 58 74 C70 96 92 92 100 66 L100 0 Z', 4);
const INKTREE = shape('M-7 0 L-5 44 L-34 74 L-52 78 L-34 82 L-46 108 L-24 84 L-8 66 L-10 98 L-26 126 L-6 108 L2 134 L6 102 L28 124 L12 92 L10 66 L30 80 L36 102 L42 80 L56 76 L34 68 L7 44 L8 0 Z'), STICK = shape('M-6 24 L-28 0 L-40 0 L-8 40 L-8 60 L-40 62 L-40 72 L-6 72 C-26 80 -26 114 0 114 C26 114 26 80 6 72 L40 72 L40 62 L8 60 L8 40 L40 0 L28 0 L6 24 L0 32 Z', 5), QUILL = shape('M0 -110 L6 -60 C50 -30 60 40 40 110 C10 100 -44 60 -40 -10 C-36 -36 -14 -54 -4 -60 Z', 6);
export { SHEEP, SHEEPH, PALM, WAVE, INKTREE, STICK, QUILL };
/** a crane folded round a board hx, hy, hz (its flat back): the hull, the wings, the neck and the tail are one closed body that
 *  begins at the edges of the board; the head stays lower than a jump, so nobody goes through it */
function bird(B, C, hx, hy, hz) {
  const y = -hy, K = [[0, y - 0.85, hz * 0.62], [0, y - 0.85, -hz * 0.62]], bow = [0, y - 0.02, hz + 0.95], stern = [0, y - 0.02, -hz - 0.85], a = [hx, y, hz], b = [-hx, y, hz], c = [-hx, y, -hz], d = [hx, y, -hz];
  const paper = [L.paper, C, 0.9], both = (l) => [1, -1].flatMap((s) => l.map((f) => f.map(([p, q, r]) => [p * s, q, r])));
  B.at().p(L.folds, C, 0.9); shell(B, [0, y - 0.3, 0], both([[a, d, K[1], K[0]], [a, K[0], bow], [d, stern, K[1]]]), 2);
  B.p(L.cherry, C, 0.9); shell(B, [0, y - 0.4, 0], [[a, b, bow], [c, d, stern]], 2.2); // (the bow and the stern, closed above)
  // the wings: a wedge over the whole side of the board, folded once
  const t = hy - 0.03, u = y - 0.04, m = hx + 1.3, F = [m, t + 0.42, hz * 0.42], G = [m, t + 0.42, -hz * 0.92], F1 = [m, t + 0.3, hz * 0.42], G1 = [m, t + 0.3, -hz * 0.92], tip = [hx + 2.7, t + 0.62, -hz * 1.02], f = [hx, t, hz * 0.94], g = [hx, t, -hz * 0.96], f1 = [hx, u, hz * 0.94], g1 = [hx, u, -hz * 0.96];
  for (const s of [1, -1]) {
    const M = (l) => l.map((e) => e.map(([p, q, r]) => [p * s, q, r])), o = [s * (hx + 0.6), t + 0.02, -hz * 0.2], o2 = [s * (m + 0.3), t + 0.42, -hz * 0.6];
    B.p(L.cherry, C, 0.9); shell(B, o, M([[f, g, G, F]]), 2.2); shell(B, o2, M([[F, G, tip]]), 2.2);
    B.p(L.paper, '#ffffff', 0.9); shell(B, o, M([[f1, g1, G1, F1], [f, F, F1, f1], [g, G, G1, g1]]), 2.2); shell(B, o2, M([[F1, G1, tip], [F, F1, tip], [G, G1, tip]]), 2.2);
  }
  // the neck out of the bow, the head, the tail out of the stern
  const N = [0, hy + 0.62, hz + 1.55], n = (x, dy, dz) => [x, N[1] + dy, N[2] + dz], base = [[0.3, y - 0.03, hz + 0.3], [-0.3, y - 0.03, hz + 0.3], [0, y - 0.2, hz + 0.86]], top = [n(0.09, 0, -0.12), n(-0.09, 0, -0.12), n(0, -0.06, 0.1)];
  B.p(...paper); shell(B, [0, (y + N[1]) / 2, hz + 1.0], [[base[0], base[1], top[1], top[0]], [base[1], base[2], top[2], top[1]], [base[2], base[0], top[0], top[2]]], 1.6);
  B.p(L.paper, '#ffffff', 0.9); const e = n(0, 0.12, 0.02), beak = n(0, -0.26, 0.72); shell(B, n(0, -0.02, 0.1), [[top[0], top[1], e], [top[0], e, beak], [top[1], e, beak], [top[0], top[2], beak], [top[1], top[2], beak]], 1.4);
  const T = [0, hy + 0.34, -hz - 1.95], w = [[0.34, y - 0.03, -hz - 0.24], [-0.34, y - 0.03, -hz - 0.24], [0, y - 0.24, -hz - 0.5]]; B.p(...paper); shell(B, [0, y + 0.1, -hz - 0.9], [[w[0], w[1], T], [w[1], w[2], T], [w[2], w[0], T]], 1.6);
  B.at();
}
/** a folded crane, k: its size; at (x, y, z), turned by yaw: a closed body, the wings, the neck and the tail begin in it */
export function crane(B, C, k, x, y, z, yaw, code) {
  const Q = (a, b, c) => [a * k, b * k, c * k], f = Q(0, 0.42, 1.0), g = Q(0, 0.42, -1.0), l = Q(0, -0.8, 0); B.at(x, y, z, yaw);
  for (const s of [-1, 1]) {
    const e = Q(s * 0.62, 0.5, 0.42), h = Q(s * 0.62, 0.5, -0.5), tip = Q(s * 3.2, 1.7, -0.5), r = Q(0, 0.72, 0), i = Q(s * 0.62, 0.3, -0.04);
    B.p(L.folds, C, 0.9); shell(B, Q(0, 0.2, 0), [[f, e, l], [e, h, l], [h, g, l], [f, r, e], [r, h, e], [r, g, h]], 1.8);
    shell(B, Q(s * 1.2, 0.7, -0.15), [[e, h, tip]], 1.8); B.p(L.paper, '#ffffff', 0.9); shell(B, Q(s * 1.2, 0.78, -0.15), [[e, i, tip], [i, h, tip]], 1.8);
  }
  B.p(L.paper, C, 0.9); const n = Q(0, 1.95, 2.3), T = Q(0, 1.75, -2.7);
  for (const [p, d] of [[n, 1], [T, -1]]) { const a = Q(0.26, 0.42, 0.5 * d), b = Q(-0.26, 0.42, 0.5 * d), c = Q(0, 0.05, 0.72 * d); shell(B, Q(0, 0.7, 0.95 * d), [[a, b, p], [b, c, p], [c, a, p]], 1.8); }
  const a = Q(0.1, 1.74, 2.12), b = Q(-0.1, 1.74, 2.12); shell(B, Q(0, 1.84, 2.4), [[a, b, n], [a, n, Q(0, 1.55, 3.0)], [b, n, Q(0, 1.55, 3.0)], [a, b, Q(0, 1.55, 3.0)]], 1.8);
  void code; B.at();
}
void strings; void ZONES; void cell;
