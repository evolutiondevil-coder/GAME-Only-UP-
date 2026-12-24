// THE SUPERMARKET: the building itself, a stretch of some 36 metres at a time:
// shelves as high as houses with the goods of their department, ceilings with
// their beams, ducts and lines of light, the doorways between the
// departments, the car park in front with its giant cars, the roof and the
// city round it in the evening. Built into one mesh a stretch (marketMesh.js).
//   B: the workshop, C: the course, z: the department, a..b: from where to
//   where along the way, D: close by (every pack stands there) or far off
//   (rows of them as pictures).
import { hexOf } from './marketMesh.js';
import { L, SIGN_C } from './marketTex.js';
import { cap, cell, tag, TAU, STEEL, CHROME, BRIGHT, PASTEL, pick } from './marketParts.js';
import { ZONES, CLIMBS, ROOF_Y, ROOF_S0, ROOF_S1, HATCH, PARK, FRUIT, BAKERY, DAIRY, MEAT, LOCAL, DRINKS, SWEETS, FROZEN, TILLS, STORE, ROOF } from './marketConfig.js';
import { mulberry32 } from '../rng.js';

const W = '#ffffff';
/** how each department looks: its floor (two colours of tile, how much it shines), the wall over the shelves, the ceiling, the frames and boards of the shelves,
 *  the lamps: their colour, how far from the middle the lines of light run */
export const STYLE = {
  [PARK]: { floor: ['#a39d94', '#a39d94', 0], wall: [0, '#dfe5ea'], ceil: [0, W], frame: [0, '#c8d0d8', 0.4, 0.7], board: [0, W], lamp: '#fff4e0', lines: [12, 24] },
  [FRUIT]: { floor: ['#f1efe6', '#dfe8d6', 0.75], wall: [L.planks, '#e8d2a8', 0.7, 0, 5], ceil: [L.planks, '#d8c094', 0.75, 0, 8], frame: [L.planks, '#b88448', 0.65, 0], board: [L.planks, '#e4bc84', 0.65], lamp: '#fff6e2', lines: [8, 23] },
  [BAKERY]: { floor: ['#f3e6d2', '#d9b98e', 0.7], wall: [L.tiles, '#fff1dc', 0.35, 0, 5], ceil: [L.planks, '#9a6a3e', 0.7, 0, 8], frame: [L.planks, '#8a5a30', 0.6, 0], board: [L.planks, '#d8a468', 0.6], lamp: '#ffdca0', lines: [7, 18] },
  [DAIRY]: { floor: ['#f6fafc', '#cfe4f2', 0.9], wall: [L.tiles, '#e4f2fb', 0.25, 0, 5], ceil: [0, '#eef4f8', 0.8, 0], frame: [0, '#f7fafc', 0.3, 0.1], board: [0, '#ffffff', 0.25], lamp: '#f0f8ff', lines: [6, 17] },
  [MEAT]: { floor: ['#efe6e2', '#c8b8b2', 0.8], wall: [L.tiles, '#ffffff', 0.25, 0, 5], ceil: [0, '#4a3236', 0.8, 0], frame: [0, '#3a3e46', 0.35, 0.8], board: [0, '#cfd6dc', 0.3, 0.8], lamp: '#ffe6d8', lines: [7, 18] },
  [LOCAL]: { floor: ['#d8a468', '#c08848', 0.5], wall: [0, '#f7eedc', 0.9, 0], ceil: [L.planks, '#8a5830', 0.7, 0, 7], frame: [L.planks, '#7a4a24', 0.6, 0], board: [L.planks, '#b87840', 0.6], lamp: '#ffe2ae', lines: [8, 20] },
  [DRINKS]: { floor: ['#3c4150', '#2e3240', 1.0], wall: [0, '#5a50a0', 0.5, 0], ceil: [0, '#1e2030', 0.7, 0], frame: [0, '#23262e', 0.3, 0.7], board: [0, '#3e4454', 0.3, 0.3], lamp: '#cfc4ff', lines: [7, 17] },
  [SWEETS]: { floor: ['#ffe3ee', '#d8efff', 0.8], wall: [0, '#ffd3e4', 0.5, 0], ceil: [0, '#bfe6fa', 0.7, 0], frame: [0, '#ff86b4', 0.3, 0.05], board: [0, '#fff3f8', 0.3], lamp: '#fff2fa', lines: [8, 21] },
  [FROZEN]: { floor: ['#e6f2f8', '#bcdcec', 1.0], wall: [0, '#bfe0f0', 0.3, 0.1], ceil: [0, '#5f8ea8', 0.6, 0], frame: [0, '#e8f2f8', 0.25, 0.3], board: [0, '#dff0f8', 0.2], lamp: '#d8f2ff', lines: [6, 18] },
  [TILLS]: { floor: ['#f2f4f5', '#d3dadf', 0.95], wall: [0, '#e6ecef', 0.5, 0], ceil: [0, '#f4f6f8', 0.8, 0], frame: [0, '#2b3038', 0.35, 0.5], board: [0, '#f4f6f8', 0.3], lamp: '#ffffff', lines: [9, 25] },
  [STORE]: { floor: ['#b0b6ba', '#a4aaaf', 0.45], wall: [0, '#8f999f', 0.8, 0.1], ceil: [0, '#4c555c', 0.8, 0.2], frame: [0, '#2358b8', 0.4, 0.4], board: [0, '#f07a1c', 0.4, 0.3], lamp: '#fff0d0', lines: [10, 21] },
  [ROOF]: { floor: ['#a8adb2', '#989ea4', 0.1], wall: [0, '#dfe5ea'], ceil: [0, W], frame: STEEL, board: [0, W], lamp: '#ffd8a0', lines: [10, 20] },
};
const LV = 4.6, TOP = 27.6;          // how high a shelf is; how high they stand together
export const SHELF_FRONT = 1.2;      // their front edge: so far inside the side of the hall
export const DOOR = 15, DOOR_H = 24; // the doorways: half as wide, how high
export const WALL = 1.2;             // half as thick as their walls
export { ROOF_Y, ROOF_S0, ROOF_S1, HATCH };

// ------------------------------------------------------------------ the goods, close by: each fills a place w wide and h high, its front at z = 0
const front = (B, w, h, d, layer, col, f, rough = 0.5, metal = 0) => { // a pack: only the sides one can see
  const X = w / 2; B.p(layer, col, rough, metal); B.quad([-X, 0, 0], [X, 0, 0], [X, h, 0], [-X, h, 0], f);
  const g = f ? [f[0], f[1], f[0] + (f[2] - f[0]) * 0.12, f[3]] : [0, 0, 1, 1];
  B.quad([X, 0, 0], [X, 0, -d], [X, h, -d], [X, h, 0], g); B.quad([-X, 0, -d], [-X, 0, 0], [-X, h, 0], [-X, h, -d], g); B.shade(0.9).quad([-X, h, 0], [X, h, 0], [X, h, -d], [-X, h, -d], g).shade(1);
};
const half = (B, r0, r1, h, layer, col, f, rough = 0.4, metal = 0, y = 0, n = 6) => { // the near half of something round
  B.p(layer, col, rough, metal); const n0 = B.n; for (let i = 0; i <= n; i++) { const a = Math.PI * (i / n), c = Math.cos(a), s = Math.sin(a), u = f ? f[2] - (f[2] - f[0]) * (i / n) : 1 - i / n; B.v(c * r0, y, s * r0, c, 0, s, u, f ? f[1] : 0); B.v(c * r1, y + h, s * r1, c, 0, s, u, f ? f[3] : 1); }
  for (let i = 0; i < n; i++) { const a = n0 + i * 2; B.t(a, a + 1, a + 2); B.t(a + 1, a + 3, a + 2); }
};
const lid = (B, r, y, col, rough = 0.4, metal = 0, layer = 0, t = 0) => { B.p(layer, col, rough, metal); const n0 = B.v(0, y, 0, 0, 1, 0, 0.5, 0.5); for (let i = 0; i <= 8; i++) { const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a); B.v(c * r, y, s * r, 0, 1, 0, t ? c * r / t : 0.5 + c * 0.5, t ? s * r / t : 0.5 + s * 0.5); } for (let i = 0; i < 8; i++) B.t(n0, n0 + 2 + i, n0 + 1 + i); };
const ITEM = {
  box: { w: 2.2, f: (B, w, h, q, la = L.goodsA) => front(B, w * 0.94, h * (0.72 + (q % 5) * 0.055), 1.5, la, W, cell(q % 16)) },
  drink: { w: 1.7, f: (B, w, h, q) => front(B, w * 0.94, h * (0.8 + (q % 3) * 0.05), 1.4, L.goodsB, W, cell(q % 16)) },
  tin: { w: 1.7, f: (B, w, h, q) => { const r = w * 0.47, u = Math.min(1.7, h * 0.44), la = q % 2 ? L.goodsC : L.goodsB; for (let k = 0; k < 2; k++) { half(B, r, r, u * 0.94, la, W, cell((q + k * 5) % 16), 0.3, 0.3, k * u); lid(B, r, k * u + u * 0.94, '#d8dee4', 0.25, 0.9); } } },
  bottle: { w: 1.25, f: (B, w, h, q) => { const r = w * 0.44, H = h * 0.94, c = pick(['#2f7a3a', '#8a4a1e', '#3a9ac0', '#d8344e', '#f28c1e', '#e8f0f4'], q); half(B, r, r, H * 0.55, 0, c, null, 0.08, 0.1); half(B, r, r * 0.36, H * 0.22, 0, c, null, 0.08, 0.1, H * 0.55); half(B, r * 0.36, r * 0.36, H * 0.17, 0, c, null, 0.08, 0.1, H * 0.77); half(B, r * 0.42, r * 0.42, H * 0.06, 0, pick(BRIGHT, q + 1), null, 0.3, 0.2, H * 0.94); half(B, r * 1.012, r * 1.012, H * 0.26, L.goodsB, W, cell((q * 3) % 16), 0.5, 0, H * 0.16); } },
  jar: { w: 1.9, f: (B, w, h, q) => { const r = w * 0.45, H = h * 0.72, c = pick(['#c8281c', '#f0a21c', '#7a8f2a', '#d98212', '#8a2f5f'], q), cloth = q % 3 ? L.check : L.honey; half(B, r, r, H * 0.8, 0, c, null, 0.08, 0.1); half(B, r * 1.012, r * 1.012, H * 0.4, L.goodsB, W, cell([6, 7, 9, 8, 12][q % 5]), 0.5, 0, H * 0.18); half(B, r * 1.02, r, H * 0.2, cloth, W, [0, 0, 1.5, 0.3], 0.8, 0, H * 0.8); lid(B, r, H, W, 0.8, 0, cloth, 1.4); } },
  crate: { w: 4, f: (B, w, h, q) => { const X = w * 0.48, c = pick(['#e23a2c', '#f28c1e', '#7fbf3a', '#f5d033', '#b81f2a', '#5f3dc4', '#e8a04a', '#c9d84a'], q); B.p(L.planks, '#e8c490', 0.7).quad([-X, 0, 0], [X, 0, 0], [X, 1.0, 0], [-X, 1.0, 0], [0, 0, w / 3, 0.4]); B.quad([X, 0, 0], [X, 0, -2.4], [X, 2, -2.4], [X, 1, 0], [0, 0, 0.8, 0.4]); B.quad([-X, 0, -2.4], [-X, 0, 0], [-X, 1, 0], [-X, 2, -2.4], [0, 0, 0.8, 0.4]); B.p(0, c, 0.5).shade(0.55).quad([-X, 0.9, -0.02], [X, 0.9, -0.02], [X, 2, -2.4], [-X, 2, -2.4]); B.shade(1).p(0, c, 0.28); const m = B.m, tx = B.tx, ty = B.ty, tz = B.tz, n = Math.round(w / 0.86); for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) { const x = -X + (i + (j % 2 ? 0.95 : 0.55)) * (X * 2 / (n + 0.4)), y = 1.15 + j * 0.36, z = -0.42 - j * 0.72; B.tx = tx + m[0] * x + m[2] * z; B.ty = ty + y; B.tz = tz + m[6] * x + m[8] * z; B.ball(0.42, 0.4, 0.42, 7, 4, { a0: -0.4 }); } B.tx = tx; B.ty = ty; B.tz = tz; void h; } },
  herb: { w: 1.9, f: (B, w, h, q) => { half(B, w * 0.26, w * 0.36, h * 0.3, 0, pick(['#c8623a', '#f4f6f8', '#5a9ad0'], q), null, 0.7); B.p(L.greens, pick([W, '#d8f0b8', '#f0ffd0'], q), 0.85); const ty = B.ty; B.ty += h * 0.55; B.ball(w * 0.46, h * 0.32, w * 0.42, 8, 5, { nu: 2 }); B.ty = ty; } },
  loaf: { w: 2.4, f: (B, w, h, q) => { const m = B.ty, u = Math.min(1.25, h * 0.3); for (let k = 0; k < 2; k++) { B.ty = m + u * (k + 0.5); const tz = B.tz, tx = B.tx; B.tx -= B.m[2] * 0.8; B.tz -= B.m[8] * 0.8; B.p(L.crust, pick([W, '#ffdca8', '#d8a070'], q + k), 0.6).box(w * 0.92, u * 0.96, 1.5, 0.24, { t: 1.9, noB: true }); B.tx = tx; B.tz = tz; } B.ty = m; } },
  bagu: { w: 2.2, f: (B, w, h, q) => { half(B, w * 0.36, w * 0.46, h * 0.42, L.wicker, W, [0, 0, 2, 0.8], 0.8); B.p(L.crust, '#ffdca8', 0.55); for (let k = 0; k < 4; k++) B.tube([[(k - 1.5) * w * 0.17, h * 0.2, -0.3 - (k % 2) * 0.3], [(k - 1.5) * w * 0.24, h * (0.84 + ((q + k) % 3) * 0.05), -0.4 - (k % 2) * 0.4]], 0.24, 6, { t: 1.6 }); } },
  roll: { w: 3, f: (B, w, h, q) => { half(B, w * 0.4, w * 0.48, h * 0.26, L.wicker, W, [0, 0, 3, 0.6], 0.8); const ty = B.ty; B.p(L.crust, pick(['#ffe0b0', '#e8a868'], q), 0.55); for (let k = 0; k < 5; k++) { const x = (k < 3 ? k - 1 : k - 3.5) * w * 0.26, y = h * 0.26 + (k < 3 ? 0.2 : 0.62); B.tx += B.m[0] * x; B.tz += B.m[6] * x; B.ty = ty + y; B.ball(w * 0.15, 0.36, w * 0.15, 8, 4, { a0: -0.5 }); B.tx -= B.m[0] * x; B.tz -= B.m[6] * x; } B.ty = ty; } },
  wheel: { w: 2.8, f: (B, w, h, q) => { const r = w * 0.46, u = Math.min(1.25, h * 0.29); for (let k = 0; k < 3; k++) { const c = pick(['#e2342c', '#f0b428', '#f7c94a', '#f7efd8'], q + k); half(B, r, r, u * 0.95, 0, c, null, 0.4, 0, k * u); lid(B, r, k * u + u * 0.95, k === 2 ? W : c, 0.45, 0, k === 2 ? L.gouda : 0); } } },
  block: { w: 2.6, f: (B, w, h, q) => { front(B, w * 0.92, h * 0.34, 1.7, L.emment, q % 2 ? W : '#fff0c0', [0, 0, 1.4, 0.8]); const ty = B.ty; B.ty += h * 0.34; front(B, w * 0.8, h * 0.3, 1.5, q % 3 ? L.crumb : L.emment, W, [0, 0, 1, 0.6]); B.ty = ty; } },
  milk: { w: 1.6, f: (B, w, h, q) => { front(B, w * 0.9, h * 0.86, 1.3, 0, W); B.p(L.goodsB, W, 0.4).quad([-w * 0.38, h * 0.2, 0.012], [w * 0.38, h * 0.2, 0.012], [w * 0.38, h * 0.66, 0.012], [-w * 0.38, h * 0.66, 0.012], cell([14, 2, 10, 6][q % 4])); B.p(0, pick(['#2f8fe0', '#e8464e', '#2fae66'], q), 0.4).quad([-w * 0.45, h * 0.74, 0.014], [w * 0.45, h * 0.74, 0.014], [w * 0.45, h * 0.86, 0.014], [-w * 0.45, h * 0.86, 0.014]); } },
  yog: { w: 1.5, f: (B, w, h, q) => { const r = w * 0.44, u = Math.min(1.35, h * 0.3); for (let k = 0; k < 3; k++) { half(B, r * 0.8, r, u * 0.9, L.goodsB, W, cell((q * 3 + k) % 16), 0.4, 0, k * u, 5); lid(B, r, k * u + u * 0.92, '#e8eef4', 0.3, 0.6); } } },
  salami: { w: 2, f: (B, w, h, q) => { for (let k = 0; k < 3; k++) { const x = (k - 1) * w * 0.32, l = h * (0.66 + ((q + k) % 3) * 0.08); B.p(L.salami, pick(['#d8604a', '#b8483a', '#e88a6a'], q + k), 0.45).tube([[x, h - 0.1, -0.9], [x, h - l * 0.5, -0.8], [x, h - l, -0.9]], 0.27, 7, { nu: 2, t: 1.6 }); } } },
  ham: { w: 2.4, f: (B, w, h, q) => { half(B, w * 0.42, w * 0.42, h * 0.32, 0, '#c98a5a', null, 0.5); lid(B, w * 0.42, h * 0.32, W, 0.4, 0, L.ham); const ty = B.ty; B.ty += h * 0.34; half(B, w * 0.34, w * 0.34, h * 0.28, 0, '#b8644a', null, 0.5); lid(B, w * 0.34, h * 0.28, W, 0.4, 0, q % 2 ? L.salami : L.ham); B.ty = ty; } },
  fish: { w: 3.4, f: (B, w) => { front(B, w * 0.94, 1.2, 2.2, 0, '#f4f8fb'); B.p(L.fish, W, 0.15).quad([-w * 0.45, 1.24, -0.1], [w * 0.45, 1.24, -0.1], [w * 0.45, 1.9, -2.2], [-w * 0.45, 1.9, -2.2], [0, 0, 1.4, 0.8]); } },
  barrel: { w: 2.8, f: (B, w, h) => { const r = w * 0.4, H = h * 0.84; half(B, r * 0.86, r, H / 2, L.planks, '#c88a50', [0, 0, 2, 1], 0.6); half(B, r, r * 0.86, H / 2, L.planks, '#c88a50', [0, 1, 2, 2], 0.6, 0, H / 2); for (const e of [0.12, 0.34, 0.66, 0.88]) half(B, r * (1.02 - Math.abs(e - 0.5) * 0.24), r * (1.02 - Math.abs(e - 0.5) * 0.24), 0.16, 0, '#6a727a', null, 0.4, 0.8, H * e); lid(B, r * 0.86, H, '#d8a468', 0.6, 0, L.planks, 2); } },
  pot: { w: 2, f: (B, w, h, q) => { const r = w * 0.44, H = h * 0.7, c = pick(['#a8502a', '#7a3a1e', '#c0703a'], q); half(B, r * 0.6, r, H * 0.45, 0, c, null, 0.25); half(B, r, r * 0.66, H * 0.4, 0, c, null, 0.25, 0, H * 0.45); half(B, r * 0.8, r * 0.86, H * 0.15, 0, '#8a4020', null, 0.3, 0, H * 0.85); half(B, r * 1.01, r * 0.98, 0.14, 0, '#f7e2b0', null, 0.4, 0, H * 0.46); lid(B, r * 0.86, H, '#5a2a14', 0.4); } },
  rug: { w: 3.4, f: (B, w, h, q) => { const ty = B.ty, r = h * 0.17; for (let k = 0; k < 3; k++) { const x = k < 2 ? (k - 0.5) * r * 2.02 : 0; void x; B.ty = ty + r + (k > 1 ? r * 1.75 : 0); B.p(L.rug, W, 0.95).tube([[-w * 0.46, 0, k === 1 ? -r * 2.2 : k ? -r * 1.2 : -r * 0.4], [w * 0.46, 0, k === 1 ? -r * 2.2 : k ? -r * 1.2 : -r * 0.4]], r, 9, { nu: 0.5, t: 3 }); } B.ty = ty; void q; } },
  cloth: { w: 2.6, f: (B, w, h, q) => { for (let k = 0; k < 4; k++) { const ty = B.ty; B.ty += k * h * 0.17; front(B, w * 0.9, h * 0.16, 1.7, k % 2 ? L.shevitsa : L.rug, W, [0, 0, 2, 0.4], 0.95); B.ty = ty; } void q; } },
  can: { w: 1.3, f: (B, w, h, q) => { const r = w * 0.46, u = h * 0.44; for (let k = 0; k < 2; k++) { half(B, r, r, u * 0.92, L.goodsB, W, cell(q % 16), 0.2, 0.35, k * u, 5); lid(B, r * 0.94, k * u + u * 0.93, '#dfe5ea', 0.2, 0.9); } } },
  candy: { w: 2, f: (B, w, h, q) => { const r = w * 0.44, H = h * 0.74; half(B, r, r, H * 0.78, L.crumb, pick(BRIGHT, q), [0, 0, 1.4, 0.7], 0.15); half(B, r * 1.03, r, H * 0.2, L.stripes, W, [0, 0, 2, 0.3], 0.3, 0, H * 0.78); lid(B, r, H * 0.98, pick(PASTEL, q), 0.3); } },
  abc: { w: 1.9, f: (B, w, h, q) => { front(B, w * 0.92, w * 0.92, 1.6, L.abc, W, cell(q % 16)); const ty = B.ty; B.ty += w * 0.92; front(B, w * 0.86, w * 0.86, 1.5, L.abc, W, cell((q * 3 + 1) % 16)); B.ty = ty; } },
  ball: { w: 2.6, f: (B, w, h, q) => { const ty = B.ty, r = Math.min(w * 0.46, h * 0.42); B.ty += r; B.p(0, pick(BRIGHT, q), 0.25).ball(r, r, r, 12, 8); B.p(0, W, 0.3).ring(r * 1.0, 0.09, 12, 4); B.ty = ty; } },
  lolly: { w: 2.1, f: (B, w, h, q) => { half(B, w * 0.3, w * 0.4, h * 0.28, 0, pick(PASTEL, q), null, 0.4); B.p(0, W, 0.4).tube([[0, h * 0.25, -0.2], [0, h * 0.6, -0.2]], 0.07, 4, { open: true }); const r = w * 0.4, m = B.m, tx = B.tx, ty = B.ty, tz = B.tz; void m; B.p(L.lolly, W, 0.15); const n0 = B.v(0, h * 0.68, 0, 0, 0, 1, 0.5, 0.5); for (let i = 0; i <= 14; i++) { const a = (i / 14) * TAU; B.v(Math.cos(a) * r, h * 0.68 + Math.sin(a) * r, 0, 0, 0, 1, 0.5 + Math.cos(a) * 0.49, 0.5 + Math.sin(a) * 0.49); } for (let i = 0; i < 14; i++) B.t(n0, n0 + 1 + i, n0 + 2 + i); B.tx = tx; B.ty = ty; B.tz = tz; } },
  mag: { w: 1.7, f: (B, w, h, q) => { B.p(L.poster, W, 0.35).quad([-w * 0.46, 0, 0], [w * 0.46, 0, 0], [w * 0.46, h * 0.74, -0.7], [-w * 0.46, h * 0.74, -0.7], [(q % 2) / 2 + 0.004, q % 4 < 2 ? 0.504 : 0.004, (q % 2) / 2 + 0.496, q % 4 < 2 ? 0.996 : 0.496]); } },
  carton: { w: 3.6, f: (B, w, h, q) => front(B, w * 0.94, h * (0.78 + (q % 3) * 0.06), 2.4, L.cardboard, pick([W, '#f0dcc0', '#e0c8a4'], q), [0, 0, 1, 1], 0.9) },
  pallet: { w: 5.6, f: (B, w, h, q) => { front(B, w * 0.92, 0.55, 2.6, L.planks, '#d8ac74', [0, 0, 2, 0.25], 0.8); const ty = B.ty; B.ty += 0.55; front(B, w * 0.9, h * 0.72, 2.5, [L.goodsA, L.goodsB, L.goodsC, L.cardboard][q % 4], '#eef4f8', q % 4 === 3 ? [0, 0, 2, 1] : [(q % 4) / 4, 0, (q % 4) / 4 + 1, 0.75], 0.15, 0.05); B.ty = ty; } },
  drum: { w: 2.6, f: (B, w, h, q) => { const r = w * 0.45, H = h * 0.82; half(B, r, r, H, 0, pick(['#2563c9', '#e0702a', '#3a9a5a'], q), null, 0.4); for (const e of [0.3, 0.66]) half(B, r * 1.04, r * 1.04, 0.16, 0, pick(['#2563c9', '#e0702a', '#3a9a5a'], q), null, 0.4, 0, H * e); lid(B, r, H, pick(['#1d52ab', '#c05a1c', '#2f7a48'], q), 0.45); } },
};
// which goods stand on which shelf (from the floor up), and the pictures for far off: [layer, colour, metres a picture covers, only one row of its packs]
const STOCK = {
  [FRUIT]: { lv: [['crate'], ['crate'], ['crate', 'jar'], ['herb', 'jar'], ['box', 'herb'], ['box']], far: [[L.beans, '#ff8a5a', 5], [L.beans, '#ffd24a', 5], [L.beans, '#a8d85a', 5], [L.greens, W, 5], [L.goodsC, W], [L.goodsA, W]] },
  [BAKERY]: { lv: [['loaf', 'roll'], ['bagu', 'loaf'], ['roll', 'loaf'], ['loaf', 'jar'], ['bagu', 'box'], ['box']], far: [[L.crust, W, 4], [L.crust, '#ffdca8', 4], [L.wicker, W, 4], [L.crust, '#e8b478', 4], [L.goodsA, W], [L.goodsA, W]] },
  [DAIRY]: { lv: [['milk', 'wheel'], ['yog', 'block'], ['wheel', 'milk'], ['yog', 'milk'], ['block', 'yog'], ['milk']], far: [[L.goodsB, W], [L.emment, W, 5], [L.goodsB, W], [L.emment, '#fff0c0', 5], [L.goodsB, W], [L.goodsB, W]], glow: '#e4f6ff' },
  [MEAT]: { lv: [['fish', 'ham'], ['ham', 'salami'], ['salami'], ['salami', 'tin'], ['ham', 'tin'], ['tin']], far: [[L.fish, W, 4], [L.ham, W, 4.4], [L.salami, W, 4], [L.salami, '#e8a08a', 4], [L.goodsC, W], [L.goodsC, W]], glow: '#ffdcd0' },
  [LOCAL]: { lv: [['barrel', 'pot'], ['jar'], ['cloth', 'rug'], ['pot', 'jar'], ['jar', 'rug'], ['cloth', 'pot']], far: [[L.planks, '#c88a50', 4], [L.beans, '#e87a4a', 5], [L.rug, W, 6], [L.honey, '#e8a860', 3], [L.shevitsa, W, 5], [L.rug, W, 6]] },
  [DRINKS]: { lv: [['bottle', 'can'], ['bottle'], ['can', 'drink'], ['bottle', 'can'], ['drink', 'bottle'], ['drink']], far: [[L.goodsB, W], [L.goodsB, W], [L.goodsB, W], [L.goodsB, W], [L.goodsB, W], [L.goodsB, W]], glow: '#c8b4ff' },
  [SWEETS]: { lv: [['abc', 'ball'], ['candy', 'lolly'], ['ball', 'candy'], ['box', 'lolly'], ['candy', 'abc'], ['box']], far: [[L.abc, W, 7], [L.crumb, '#ff7aa8', 4], [L.lolly, W, 3.6], [L.goodsA, W], [L.crumb, '#8ad0ff', 4], [L.goodsA, W]], glow: '#ffd8ec' },
  [FROZEN]: { lv: [['box'], ['box'], ['box'], ['box'], ['box'], ['box']], far: [[L.goodsC, '#d8f0ff'], [L.goodsA, '#d8f0ff'], [L.goodsC, '#d8f0ff'], [L.goodsA, '#d8f0ff'], [L.goodsC, '#d8f0ff'], [L.goodsA, '#d8f0ff']], glow: '#bfe8ff' },
  [TILLS]: { lv: [['mag', 'box'], ['candy', 'box'], ['mag'], ['can', 'tin'], ['mag', 'box'], ['box']], far: [[L.poster, W, 6], [L.goodsA, W], [L.poster, W, 6], [L.goodsC, W], [L.poster, W, 6], [L.goodsA, W]] },
  [STORE]: { lv: [['pallet', 'drum'], ['carton', 'pallet'], ['pallet'], ['carton'], ['pallet', 'carton'], ['carton']], far: [[L.goodsA, '#eef4f8'], [L.cardboard, W, 4], [L.goodsC, '#eef4f8'], [L.cardboard, '#f0dcc0', 4], [L.goodsB, '#eef4f8'], [L.cardboard, W, 4]] },
};
const quadZ = (B, x0, x1, y0, y1, zz, f) => B.quad([x0, y0, zz], [x1, y0, zz], [x1, y1, zz], [x0, y1, zz], f);

/** one bay of shelves, X half as long, in the frame of B.base (its front at z = 0, looking along +z; the floor at 0), up to `up` (the ceiling) */
function bay(B, D, z, X, up, seed, i) {
  const S = STYLE[z], G = STOCK[z], rnd = mulberry32(seed), F = S.frame, Bd = S.board, dep = 3, n = 6, trim = SIGN_C[z], H = n * LV;
  B.at().shade(1);
  // the back of it, and the plinth
  B.p(0, z === DRINKS ? '#2a2c44' : z === MEAT ? '#5a4a4a' : z === STORE ? '#6a747c' : '#c8d0d4', 0.8).shade(0.5); quadZ(B, -X, X, 0, H, -dep); B.shade(1);
  for (let k = 0; k < n; k++) {
    const y = k * LV + 0.45, q = Math.floor(rnd() * 97), far = G.far[k];
    // the board: its front with the price rail, its top, its underside
    B.p(...(k ? Bd : Bd)); B.quad([-X, y, 0], [X, y, 0], [X, y, -dep], [-X, y, -dep], Bd[0] ? [0, 0, X / 1.3, dep / 2.6] : undefined);
    if (k) B.shade(0.6).quad([-X, y - 0.4, -dep], [X, y - 0.4, -dep], [X, y - 0.4, 0], [-X, y - 0.4, 0]).shade(1);
    B.p(0, z === STORE ? Bd[1] : trim, 0.4, 0.1); quadZ(B, -X, X, y - 0.45, y + 0.02, 0.02);
    if (G.glow && k) B.p(0, G.glow, 0.5, 0, 1.6).quad([-X, y - 0.41, -0.5], [X, y - 0.41, -0.5], [X, y - 0.41, -0.2], [-X, y - 0.41, -0.2]);
    if (D && z !== STORE) { B.p(L.tags, W, 0.5); for (let j = 0, m = Math.max(1, Math.round(X / 1.9)); j < m; j++) { const x = -X + (j + 0.5) * 2 * X / m; quadZ(B, x - 0.42, x + 0.42, y - 0.42, y - 0.02, 0.035, tag((q + j * 3) % 32)); } }
    const h = LV - 0.65;
    if (!D) { // rows of goods as a picture
      const t = far[2]; B.p(far[0], far[1], 0.55, 0, z === FROZEN ? 0.3 : 0).shade(0.82);
      if (t) quadZ(B, -X, X, y, y + h * 0.84, -0.5, [q % 7 / 7, 0.1, q % 7 / 7 + 2 * X / t, 0.1 + h * 0.84 / t]); else { const r = Math.floor(q / 4) % 4, u = (q % 4) / 4; quadZ(B, -X, X, y, y + h * 0.86, -0.5, [u, r / 4 + 0.004, u + Math.max(1, Math.round(2 * X / 2.9)) / 4, (r + 1) / 4 - 0.004]); }
      B.p(0, '#20242a', 0.9).shade(0.3).quad([-X, y + h * 0.85, -0.5], [X, y + h * 0.85, -0.5], [X, y + h * 0.85, -dep], [-X, y + h * 0.85, -dep]).shade(1);
      continue;
    }
    // close by: every product stands there, a few of a kind side by side
    const kinds = G.lv[k]; let x = -X + 0.25, j = Math.floor(rnd() * 2);
    while (x < X - 1) {
      const it = ITEM[kinds[j++ % kinds.length]], v = Math.floor(rnd() * 96), m = 2 + Math.floor(rnd() * 3); let w = it.w * (0.92 + rnd() * 0.2);
      for (let e = 0; e < m && x < X - 0.9; e++) { if (x + w > X - 0.2) { if (X - 0.2 - x < it.w * 0.6) { x = X; break; } w = X - 0.2 - x; } B.at(x + w / 2, y + 0.01, -0.45 - (e % 2) * 0.05 - (it.w > 3 ? 0 : 0.3)); it.f(B, w, h, v, z === FROZEN ? (k % 2 ? L.goodsA : L.goodsC) : undefined); B.shade(1); x += w; }
      x += 0.18;
    }
    B.at();
  }
  // the freezers have doors of cold glass: a frame, a handle, a gleam
  if (z === FROZEN) for (let k = 0; k < 3; k++) { const x0 = -X + k * X * 2 / 3, x1 = x0 + X * 2 / 3, y1 = LV * 5; B.p(0, '#eef6fa', 0.25, 0.3); for (const x of [x0 + 0.12, x1 - 0.12]) quadZ(B, x - 0.13, x + 0.13, 0.4, y1, 0.09); quadZ(B, x0, x1, y1 - 0.3, y1 + 0.1, 0.1); if (D) { B.p(...CHROME).at(x1 - 0.5, LV * 2, 0.25).box(0.14, 4, 0.2, 0.04); B.at(); } }
  // the posts at its ends
  B.p(...F); for (const s of [-1, 1]) { const x = s * X; quadZ(B, x - 0.22, x + 0.22, 0, H + 0.4, 0.08, [0, 0, 0.2, H / 3]); B.quad([x + 0.22, 0, 0.08], [x + 0.22, 0, -0.5], [x + 0.22, H, -0.5], [x + 0.22, H, 0.08], [0, 0, 0.2, H / 3]); B.quad([x - 0.22, 0, -0.5], [x - 0.22, 0, 0.08], [x - 0.22, H, 0.08], [x - 0.22, H, -0.5], [0, 0, 0.2, H / 3]); }
  // the board over it: every third one says what is sold here
  B.p(...Bd).quad([-X, H + 0.02, 0.1], [X, H + 0.02, 0.1], [X, H + 0.02, -dep], [-X, H + 0.02, -dep]);
  if (i % 3 === 1) { const la = [L.signs1, L.signs2, L.signs3][z >> 2], r = z % 4; B.p(la, W, 0.45, 0, 0.35); quadZ(B, -X, X, H, H + X / 2, 0.12, [0, 1 - (r + 1) / 4 + 0.004, 1, 1 - r / 4 - 0.004]); } else { B.p(0, trim, 0.45); quadZ(B, -X, X, H, H + 1.4, 0.12); }
  B.p(0, S.lamp, 0.5, 0, 1.8); quadZ(B, -X, X, H - 0.12, H + 0.06, 0.16);
  // the wall from there to the ceiling, a poster here and there
  const m = S.wall; B.p(m[0], m[1], m[2] || 0.7, m[3] || 0).shade(0.92); quadZ(B, -X - 0.3, X + 0.3, H, up, -1.6, m[0] ? [0, H / m[4], X * 2 / m[4], up / m[4]] : undefined); B.shade(1);
  const ph = Math.min(10, up - H - 5); if (i % 3 === 0 && ph > 5) { const e = ph / 2, y = H + 2.4 + e, q = seed % 4, f = [(q % 2) / 2 + 0.004, q < 2 ? 0.504 : 0.004, (q % 2) / 2 + 0.496, q < 2 ? 0.996 : 0.496]; B.p(0, '#2b3038', 0.5); quadZ(B, -e - 0.25, e + 0.25, y - e - 0.25, y + e + 0.25, -1.45); B.p(L.poster, W, 0.5, 0, 0.2); quadZ(B, -e, e, y - e, y + e, -1.4, f); }
}

/** the points (s, d) of a line beside the way from a to b, so that each piece is about `step` long */
function alongside(C, a, b, d, step) {
  const N = Math.max(4, Math.ceil((b - a) / 2)), P = []; let l = 0;
  for (let k = 0; k <= N; k++) { const s = a + (b - a) * k / N, p = C.toWorld(s, d); if (k) l += Math.hypot(p.x - P[k - 1].x, p.z - P[k - 1].z); P.push({ ...p, s, l }); }
  const n = Math.max(1, Math.round(l / step)), out = []; let j = 0;
  for (let k = 0; k <= n; k++) { const t = l * k / n; while (j < N - 1 && P[j + 1].l < t) j++; const p = P[j], q = P[j + 1], e = Math.min(1, Math.max(0, (t - p.l) / ((q.l - p.l) || 1))); out.push({ x: p.x + (q.x - p.x) * e, z: p.z + (q.z - p.z) * e, s: p.s + (q.s - p.s) * e }); }
  return out;
}

/** the hall of a department from a to b */
export function* buildHall(B, C, z, a, b, D, idx) {
  const S = STYLE[z], hw = ZONES[z].hw, top = ZONES[z].floor + ZONES[z].top, esc = CLIMBS.find((c) => c.k === 'esc' && a < c.s1 + 1 && b > c.s0 - 1);
  // ---- both rows of shelves
  for (const sg of [-1, 1]) {
    const P = alongside(C, a, b, sg * (hw - SHELF_FRONT), 11.5);
    for (let k = 0; k + 1 < P.length; k++) {
      const p = P[k], q = P[k + 1], X = Math.hypot(q.x - p.x, q.z - p.z) / 2, s = (p.s + q.s) / 2, F = Math.max(C.W(p.s), C.W(q.s)), low = Math.min(C.W(p.s), C.W(q.s)), seed = Math.round(s * 7) * 2 + (sg > 0 ? 1 : 0);
      // (its front looks at the way: +z of the bay towards the middle)
      const m = C.toWorld(s, 0), nx = m.x - (p.x + q.x) / 2, nz = m.z - (p.z + q.z) / 2, yaw = Math.atan2(nx, nz);
      if (esc && s > esc.s0 - 3 && s < esc.s1 + 3) { // beside the escalator: a wall with a line of light that climbs with it
        B.base((p.x + q.x) / 2, 0, (p.z + q.z) / 2, yaw).at(); const w = S.wall; B.p(w[0], w[1], w[2], w[3]); quadZ(B, -X - 0.1, X + 0.1, low - 1, top, 0, w[0] ? [0, 0, X * 2 / 5, (top - low + 1) / 5] : undefined);
        const l = (e) => (sg > 0 ? (e ? C.W(q.s) : C.W(p.s)) : (e ? C.W(p.s) : C.W(q.s))); void l;
        const pw = (e) => { const x = p.x + (q.x - p.x) * e, zz = p.z + (q.z - p.z) * e; return [x, C.W(p.s + (q.s - p.s) * e), zz]; }, A = pw(0), Q = pw(1), ux = nx / (Math.hypot(nx, nz) || 1) * 0.12, uz = nz / (Math.hypot(nx, nz) || 1) * 0.12;
        B.base(0, 0, 0).at(); for (const [h, t, c, g] of [[3, 0.35, S.lamp, 2.4], [4.2, 1.6, SIGN_C[z + 1], 0.4], [12, 0.35, S.lamp, 2.4]]) { B.p(0, c, 0.4, 0, g); const c1 = [A[0] + ux, A[1] + h, A[2] + uz], c2 = [Q[0] + ux, Q[1] + h, Q[2] + uz], c3 = [Q[0] + ux, Q[1] + h + t, Q[2] + uz], c4 = [A[0] + ux, A[1] + h + t, A[2] + uz]; if (sg > 0) B.quad(c1, c2, c3, c4); else B.quad(c2, c1, c4, c3); }
        // (above it a row of large pictures, each a step higher)
        if (k % 2 === 0 && X > 3) { const e = Math.min(4.6, X - 0.4), y = (A[1] + Q[1]) / 2 + 15 + e, n = (k / 2 + (sg > 0 ? 1 : 0)) % 4; if (y + e < top - 4) { B.base((p.x + q.x) / 2, 0, (p.z + q.z) / 2, yaw).at().p(0, S.lamp, 0.4, 0, 1.6); quadZ(B, -e - 0.3, e + 0.3, y - e - 0.3, y + e + 0.3, 0.06); B.p(L.poster, W, 0.4, 0, 0.35); quadZ(B, -e, e, y - e, y + e, 0.12, [(n % 2) / 2 + 0.004, n < 2 ? 0.504 : 0.004, (n % 2) / 2 + 0.496, n < 2 ? 0.996 : 0.496]); } }
        continue;
      }
      B.base((p.x + q.x) / 2, F, (p.z + q.z) / 2, yaw);
      if (F - low > 0.02) { B.at().p(0, SIGN_C[z], 0.5).shade(0.8); quadZ(B, -X, X, low - F - 0.05, 0.05, 0); B.shade(1); }
      bay(B, D, z, X, top - F, seed, Math.round(s / 11.5)); yield;
    }
  }
  // ---- the ceiling and what hangs from it
  const O = hw + 2.2, N = Math.max(2, Math.round((b - a) / 9)), m = S.ceil, rows = [];
  const at = Array.from({ length: N + 1 }, (_, k) => a + (b - a) * k / N); if (z === STORE) for (const s of HATCH.slice(0, 2)) if (s > a && s < b) at.push(s); at.sort((p, q) => p - q);
  for (const s of at) rows.push(s);
  B.base(0, 0, 0).at().p(m[0], m[1], m[2], m[3]);
  const hole = z === STORE ? (s0, s1) => s1 > HATCH[0] + 0.01 && s0 < HATCH[1] - 0.01 : () => false;
  const strip = (s0, s1, d0, d1) => { const p = C.toWorld(s0, d0), q = C.toWorld(s0, d1), r = C.toWorld(s1, d0), t = C.toWorld(s1, d1), u = m[4] || 1; B.quad([p.x, top, p.z], [q.x, top, q.z], [t.x, top, t.z], [r.x, top, r.z], [d0 / u, s0 / u, d1 / u, s1 / u]); };
  for (let k = 0; k + 1 < rows.length; k++) { const s0 = rows[k], s1 = rows[k + 1]; if (hole(s0, s1)) { strip(s0, s1, -O, -HATCH[2]); strip(s0, s1, HATCH[2], O); } else strip(s0, s1, -O, O); }
  // lines of light: a housing, the lamp under it, a gap between one and the next
  const lamp = (d, wd, len, y) => { const n = Math.max(1, Math.round((b - a) / len)); for (let k = 0; k < n; k++) { const s0 = a + (b - a) * (k + 0.12) / n, s1 = a + (b - a) * (k + 0.88) / n, sm = (s0 + s1) / 2; if (hole(s0, s1) && Math.abs(d) < 12) continue; const p = C.toWorld(s0, d), q = C.toWorld(s1, d), l = Math.hypot(q.x - p.x, q.z - p.z); void sm; B.base((p.x + q.x) / 2, y, (p.z + q.z) / 2, Math.atan2(q.x - p.x, q.z - p.z)).at(); B.p(0, S.lamp, 0.5, 0, 3.6); B.quad([-wd / 2, 0, -l / 2], [wd / 2, 0, -l / 2], [wd / 2, 0, l / 2], [-wd / 2, 0, l / 2]); B.p(0, '#e8ecef', 0.5, 0.2); B.quad([-wd / 2 - 0.1, 0.5, -l / 2], [-wd / 2, 0, -l / 2], [-wd / 2, 0, l / 2], [-wd / 2 - 0.1, 0.5, l / 2]); B.quad([wd / 2, 0, -l / 2], [wd / 2 + 0.1, 0.5, -l / 2], [wd / 2 + 0.1, 0.5, l / 2], [wd / 2, 0, l / 2]); if (D) { B.p(0, '#6a727a', 0.5, 0.6); for (const e of [-0.4, 0.4]) B.tube([[0, 0.3, l * e], [0, top - y, l * e]], 0.05, 4, { open: true }); } } };
  for (const d of S.lines) for (const sg of [-1, 1]) lamp(sg * d, 1.5, 9, top - 2.2);
  // beams across, with their lattice
  const nb = Math.max(1, Math.round((b - a) / 12)), dark = z === DRINKS || z === MEAT || z === STORE;
  for (let k = 0; k < nb; k++) {
    const s = a + (b - a) * (k + 0.5) / nb, p = C.toWorld(s, 0), yaw = Math.atan2(p.tx, p.tz); if (hole(s - 1, s + 1)) continue; B.base(p.x, top, p.z, yaw).at();
    B.p(...(z === LOCAL || z === BAKERY || z === FRUIT ? [L.planks, z === BAKERY ? '#7a4e2a' : '#a87844', 0.7] : [0, dark ? '#5a626c' : '#f4f6f8', 0.45, 0.4]));
    if (z === LOCAL || z === BAKERY || z === FRUIT) B.at(0, -0.6, 0).box(O * 2, 1.2, 0.8, 0, { t: 3 }); else { B.at(0, -0.2, 0).box(O * 2, 0.24, 0.3, 0); B.at(0, -1.7, 0).box(O * 2, 0.24, 0.3, 0); if (D) { B.at(); const n = Math.round(O / 1.7); for (let j = 0; j < n; j++) { const x0 = -O + j * O * 2 / n, x1 = x0 + O * 2 / n; B.tube([[x0, -0.2, 0], [(x0 + x1) / 2, -1.7, 0], [x1, -0.2, 0]], 0.08, 4, { open: true }); } } }
  }
  yield;
  // the ducts of the air
  if (z !== LOCAL && z !== BAKERY) for (const sg of [-1, 1]) { const d = sg * (hw - 4.6), pts = [], n = Math.max(2, Math.round((b - a) / 9)); for (let k = 0; k <= n; k++) { const p = C.toWorld(a + (b - a) * k / n, d); pts.push([p.x, top - 4, p.z]); } B.base(0, 0, 0).at().p(0, dark ? '#7f8994' : '#dfe5ea', 0.35, 0.75).tube(pts, 1.25, D ? 12 : 7, { open: true }); if (D) for (let k = 0; k < n; k++) { const p = pts[k], q = pts[k + 1]; B.base((p[0] + q[0]) / 2, p[1], (p[2] + q[2]) / 2, Math.atan2(q[0] - p[0], q[2] - p[2])).at(0, 0, 0, 0, Math.PI / 2).ring(1.27, 0.07, 14, 4); } }
  // a big board across the way now and then (over everybody's head)
  const mid = (a + b) / 2, over = C.way(mid) - C.W(mid);
  if (idx % 2 === 1 && over < 15 && z !== STORE && !esc) hang(B, C, mid, top, C.W(mid) + 27.5, z, idx, D);
  // a round sticker on the floor
  if (idx % 2 === 0 && !esc && Math.abs(C.W(mid + 5) - C.W(mid - 5)) < 0.01) { const sg = idx % 4 ? 1 : -1, p = C.toWorld(mid, sg * 13), q = (idx >> 1) % 4; B.base(p.x, C.W(mid) + 0.05, p.z, Math.atan2(p.tx, p.tz)).at().p(L.poster, W, 0.25).disc(4.2, 0, 28, 1, { f: [(q % 2) / 2 + 0.004, q < 2 ? 0.504 : 0.004, (q % 2) / 2 + 0.496, q < 2 ? 0.996 : 0.496] }); }
}
function hang(B, C, s, top, y, z, idx, D) {
  const p = C.toWorld(s, 0), w = 10, h = 5; B.base(p.x, y, p.z, Math.atan2(p.tx, p.tz)).at();
  B.p(0, SIGN_C[z], 0.4).box(w * 2 + 0.6, h + 0.6, 0.6, 0.08);
  if (z === TILLS) { const f = cell((idx * 3) % 16); for (const sg of [0, Math.PI]) { B.at(0, 0, 0, sg).p(0, '#f4fbf8', 0.4, 0, 0.5); quadZ(B, -w, w, -h / 2, h / 2, 0.31); B.p(L.tags, W, 0.4, 0, 0.35); quadZ(B, -h * 0.9, h * 0.9, -h * 0.42, h * 0.42, 0.33, tag(idx % 32)); } void f; } else { const la = [L.signs1, L.signs2, L.signs3][z >> 2], r = z % 4; for (const sg of [0, Math.PI]) { B.at(0, 0, 0, sg).p(la, W, 0.4, 0, 0.55); quadZ(B, -w, w, -h / 2, h / 2, 0.31, [0, 1 - (r + 1) / 4 + 0.004, 1, 1 - r / 4 - 0.004]); } }
  B.at().p(...STEEL); for (const x of [-w * 0.8, w * 0.8]) B.tube([[x, h / 2, 0], [x, top - y, 0]], 0.09, D ? 6 : 4, { open: true });
}

/** the wall between two departments at s, its doorway; k: the department it leads to */
export function buildPortal(B, C, k, D) {
  const s = ZONES[k].s0, S = STYLE[k], P = STYLE[k - 1], out = k === FRUIT, F = C.W(s), O = out ? 100 : Math.max(ZONES[k].hw, ZONES[k - 1].hw) + 4, top = out ? F + 64 : Math.max(ZONES[k].floor + ZONES[k].top, ZONES[k - 1].floor + ZONES[k - 1].top) + 1, p = C.toWorld(s, 0), yaw = Math.atan2(p.tx, p.tz), c = SIGN_C[k];
  B.base(p.x, F, p.z, yaw).at().shade(1);
  const T = top - F, face = (sg, m) => { // a wall with the doorway left out; sg -1: the side one comes from
    B.at(0, 0, 0, sg < 0 ? Math.PI : 0).p(m[0], m[1], m[2] || 0.6, m[3] || 0); const t = m[4] || 5, uv = (x0, y0, x1, y1) => (m[0] ? [x0 / t, y0 / t, x1 / t, y1 / t] : undefined), q = (x0, y0, x1, y1) => quadZ(B, x0, x1, y0, y1, WALL, uv(x0, y0, x1, y1));
    q(-O, -1, -DOOR, T); q(DOOR, -1, O, T); q(-DOOR, DOOR_H, DOOR, T);
  };
  face(-1, out ? [0, '#e9eef2', 0.5, 0.05] : P.wall); face(1, S.wall); B.at();
  // the sides of the doorway
  B.p(0, '#f4f6f8', 0.35, 0.1); for (const x of [-1, 1]) { if (x > 0) B.quad([DOOR, 0, -WALL], [DOOR, 0, WALL], [DOOR, DOOR_H, WALL], [DOOR, DOOR_H, -WALL]); else B.quad([-DOOR, 0, WALL], [-DOOR, 0, -WALL], [-DOOR, DOOR_H, -WALL], [-DOOR, DOOR_H, WALL]); }
  B.quad([-DOOR, DOOR_H, -WALL], [DOOR, DOOR_H, -WALL], [DOOR, DOOR_H, WALL], [-DOOR, DOOR_H, WALL]);
  for (const sg of [-1, 1]) {
    B.at(0, 0, 0, sg < 0 ? Math.PI : 0);
    // a broad frame round it in the colour of what is behind it, a line of light in it
    B.p(0, sg < 0 ? c : SIGN_C[k - 1], 0.35, 0.05); const e = 1.9, zz = WALL + 0.5;
    for (const [x0, y0, x1, y1] of [[-DOOR - e, 0, -DOOR, DOOR_H + e], [DOOR, 0, DOOR + e, DOOR_H + e], [-DOOR, DOOR_H, DOOR, DOOR_H + e]]) { const X = (x0 + x1) / 2, Y = (y0 + y1) / 2, m = sg < 0 ? Math.PI : 0; B.at(Math.cos(m) * X + Math.sin(m) * (WALL + 0.25), Y, -Math.sin(m) * X + Math.cos(m) * (WALL + 0.25), m).box(x1 - x0, y1 - y0, 0.5, 0.06); }
    B.at(0, 0, 0, sg < 0 ? Math.PI : 0).p(0, S.lamp, 0.4, 0, 3.2); quadZ(B, -DOOR - 0.35, -DOOR - 0.1, 0.2, DOOR_H + 0.35, zz + 0.01); quadZ(B, DOOR + 0.1, DOOR + 0.35, 0.2, DOOR_H + 0.35, zz + 0.01); quadZ(B, -DOOR - 0.35, DOOR + 0.35, DOOR_H + 0.1, DOOR_H + 0.35, zz + 0.01);
    // the sign over it
    if (!out || sg > 0) { const w = Math.min(15, (T - DOOR_H - 3) * 2), h = w / 2, n = sg < 0 ? k : k - 1, la = [L.signs1, L.signs2, L.signs3][n >> 2], r = n % 4; if (h > 2) { const y = DOOR_H + 2.6; B.p(la, W, 0.4, 0, 0.6); quadZ(B, -w, w, y, y + h, WALL + 0.12, [0, 1 - (r + 1) / 4 + 0.004, 1, 1 - r / 4 - 0.004]); } }
    // posters either side
    if (!out) for (const x of [-1, 1]) { const w = Math.min(5, (Math.min(ZONES[k].hw, ZONES[k - 1].hw) - DOOR - 5) / 2); if (w < 2.4) continue; const X = x * (DOOR + 2.6 + w), q = (k + (x > 0 ? 1 : 0) + (sg > 0 ? 2 : 0)) % 4, f = [(q % 2) / 2 + 0.004, q < 2 ? 0.504 : 0.004, (q % 2) / 2 + 0.496, q < 2 ? 0.996 : 0.496]; B.p(L.poster, W, 0.4, 0, 0.2); quadZ(B, X - w, X + w, 8, 8 + w * 2, WALL + 0.05, f); }
  }
  B.at();
  if (out) facade(B, D, T, O);
}
/** the front of the store, seen from the car park: panes of glass, the name in lights, a roof over the doors */
function facade(B, D, T, O) {
  B.at(0, 0, 0, Math.PI); const zz = WALL + 0.1;
  // panes to either side of the doors, two storeys of them
  for (const sg of [-1, 1]) for (let k = 0; k < 6; k++) { const x = sg * (DOOR + 9 + k * 12.4); for (let j = 0; j < 3; j++) { const y = 2 + j * 9.4; B.p(0, pick(['#7fb4d0', '#6fa6c6', '#8ec0d8'], k + j), 0.06, 0.55, 0.16); quadZ(B, x - 5.9, x + 5.9, y, y + 9, zz); } if (k % 2 === 0) { const q = (k / 2 + (sg > 0 ? 1 : 0)) % 4; B.p(L.poster, W, 0.4, 0, 0.35); quadZ(B, x - 4.4, x + 4.4, 3.4, 12.2, zz + 0.08, [(q % 2) / 2 + 0.004, q < 2 ? 0.504 : 0.004, (q % 2) / 2 + 0.496, q < 2 ? 0.996 : 0.496]); } }
  B.p(0, '#2b3038', 0.4, 0.5); for (const sg of [-1, 1]) for (let k = 0; k <= 6; k++) { const x = sg * (DOOR + 2.8 + k * 12.4); quadZ(B, x - 0.3, x + 0.3, 0, 31, zz + 0.12); }
  // a broad band, and on it eleven letters
  B.p(0, SIGN_C[0], 0.45); quadZ(B, -O, O, 31, 34, zz + 0.2); B.p(0, '#8fe3ff', 0.4, 0, 2.6); quadZ(B, -O, O, 30.6, 31, zz + 0.24);
  for (let k = 0; k < 11; k++) { const x = (k - 5) * 10.4, y = 47, m = Math.PI; B.p(L.letters, W, 0.35, 0, 0.9).at(-x, y, -(WALL + 1.1), m).box(9.4, 9.4, 2, 0.3, { f: cell(k), noB: true }); }
  // the roof over the doors on two posts
  B.at(0, DOOR_H + 5.2, -WALL - 7).p(0, '#f4f6f8', 0.4, 0.1).box(DOOR * 2 + 18, 1.2, 14, 0.2); B.at(0, DOOR_H + 5.2, -WALL - 14.05).p(0, SIGN_C[1], 0.4).box(DOOR * 2 + 18, 1.3, 0.2, 0.05); B.p(...STEEL); for (const x of [-1, 1]) B.at(x * (DOOR + 7.4), (DOOR_H + 4.6) / 2, -WALL - 12.6).cyl(0.6, 0.6, DOOR_H + 4.6, 0.05, D ? 16 : 8);
  B.at(0, T + 0.5, 0).p(0, '#c8d0d6', 0.5, 0.2).box(O * 2 + 1, 1.4, 3.4, 0.2); B.at();
}

// ------------------------------------------------------------------ the car park
/** a skin through cross-sections along z: [z, half width below, half width above, y below, y above, how round its shoulders are] */
function loft(B, st, m = 3, open = false) {
  const half = ([zz, w0, w1, y0, y1, r = 1.4]) => { // from the middle of the belly up the side to the middle of the roof
    const P = [[0, y0], [w0 * 0.9, y0], [w0, y0 + Math.min(0.8, (y1 - y0) * 0.2)]], R = Math.min(r, (y1 - y0) * 0.45, w1 * 0.4); for (let i = 0; i <= m; i++) { const a = (i / m) * Math.PI / 2; P.push([w1 - R + Math.cos(a) * R, y1 - R + Math.sin(a) * R]); } P.push([0, y1 + (r > 1 ? 0.25 : 0)]); return P.map(([x, y]) => [x, y, zz]);
  };
  const H = st.map(half), K = H[0].length, S = H.length, nor = (i, k, sg) => { // (outwards: across the sections, along the skin)
    const a = H[i][Math.max(0, k - 1)], b = H[i][Math.min(K - 1, k + 1)], c = H[Math.max(0, i - 1)][k], d = H[Math.min(S - 1, i + 1)][k], u = [b[0] - a[0], b[1] - a[1], 0], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    let x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0]; const l = Math.hypot(x, y, z) || 1; if (v[2] > 0 === false) { /* (sections run backwards) */ x = -x; y = -y; z = -z; } return [sg * x / l, y / l, z / l];
  };
  for (const sg of [1, -1]) for (let k = 0; k + 1 < K; k++) { // (each strip has its own corners where the skin turns sharply)
    const n0 = B.n, fl = k < 2, mid = Math.floor(S / 2);
    for (let i = 0; i < S; i++) for (const e of [0, 1]) { const p = H[i][k + e], n = fl ? (() => { const a = H[mid][k], b = H[mid][k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [sg * (b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0]; })() : nor(i, k + e, sg); B.v(sg * p[0], p[1], p[2], ...n, 0, 0); }
    for (let i = 0; i + 1 < S; i++) { const a = n0 + i * 2, fwd = H[i + 1][0][2] > H[i][0][2]; if ((sg > 0) === fwd) B.q(a, a + 1, a + 3, a + 2); else B.q(a, a + 2, a + 3, a + 1); }
  }
  if (!open) for (const [i, o] of [[0, 1], [S - 1, S - 2]]) { const zz = H[i][0][2], f = Math.sign(zz - H[o][0][2]) || 1, n0 = B.v(0, (H[i][0][1] + H[i][K - 1][1]) / 2, zz, 0, 0, f, 0, 0), ringP = [...H[i], ...H[i].slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])]; for (const q of ringP) B.v(...q, 0, 0, f, 0, 0); const N = ringP.length; for (let k = 0; k < N; k++) { const a = n0 + 1 + k, b = n0 + 1 + ((k + 1) % N); if (f > 0) B.t(n0, a, b); else B.t(n0, b, a); } }
}
/** a parked car, its nose at z = 0 and its tail at −62, as a mouse sees it */
export function car(B, col, kind, D) {
  const van = kind === 1, Wd = 11.8, m = D ? 4 : 2, paint = () => B.p(0, col, 0.22, 0.25), dark = () => B.p(0, '#14171b', 0.75), glass = '#16242e';
  // (its shade on the ground under it)
  B.at().p(L.asphalt, '#5a5c62', 1).shade(0.35).quad([-11.6, 0.06, -1], [11.6, 0.06, -1], [11.6, 0.06, -61], [-11.6, 0.06, -61], [0, 0, 3, 8]).shade(1); paint();
  // [the body, the cabin of glass, the stripe of the roof]
  const body = van ? [[0, 10.4, 9.9, 3.2, 8.6, 1], [-1.6, 11.7, 11.1, 2.6, 10.6, 1.6], [-11, 11.9, 11.4, 2.5, 12.9, 1.2], [-30, 11.9, 11.6, 2.5, 13.2, 0.9], [-60, 11.9, 11.6, 2.5, 13.2, 0.9], [-62, 11.3, 11, 3.2, 12.8, 0.9]]
    : [[0, 9.8, 9.2, 3.4, 7.8, 1], [-1.8, 11.3, 10.6, 2.6, 9.3, 1.8], [-9, 11.8, 11.2, 2.5, 10.8, 1.8], [-17, 11.9, 11.4, 2.5, 11.6, 1.3], [-40, 11.9, 11.4, 2.5, 11.8, 1.1], [-58, 11.6, 11, 2.6, kind === 2 ? 11.8 : 11.4, 1.6], [-61, 11, 10.2, 3, 10.6, 1.6], [-62, 10.4, 9.6, 3.6, 9.4, 1]];
  loft(B, body, m);
  const y0 = van ? 12.9 : 11.4, y1 = van ? 23.2 : kind === 2 ? 20.4 : 19.4, wb = 10.7, wt = van ? 9.9 : 8.8, zA = van ? -12 : -16, zB = van ? -20 : -27, zC = van ? -59 : kind === 2 ? -55 : -42, zD = van ? -61 : kind === 2 ? -59.5 : -53.5;
  // the cabin: four panes of dark glass, their pillars, the roof
  B.p(0, glass, 0.06, 0.45); const g = 0.14, A = (x, y, z) => [x, y, z], both = (fn) => { for (const sg of [1, -1]) fn(sg); };
  B.quad(A(-wb + 0.9, y0, zA), A(wb - 0.9, y0, zA), A(wt - 0.7, y1, zB), A(-wt + 0.7, y1, zB)); B.quad(A(wb - 0.9, y0, zD), A(-wb + 0.9, y0, zD), A(-wt + 0.7, y1, zC), A(wt - 0.7, y1, zC));
  both((sg) => { const a = A(sg * wb, y0, zA), b = A(sg * wb, y0, zD), c = A(sg * wt, y1, zC), d = A(sg * wt, y1, zB); if (sg > 0) B.quad(a, b, c, d); else B.quad(b, a, d, c); });
  // (a gleam across the windscreen)
  B.p(0, '#7fa4bc', 0.1, 0.3); const on = (u, v) => A((u * 2 - 1) * (wb - 0.9 + (wt - wb + 0.2) * v), y0 + (y1 - y0) * v + g, zA + (zB - zA) * v + g * 0.6); B.quad(on(0.12, 0.05), on(0.26, 0.05), on(0.46, 0.95), on(0.32, 0.95)); B.quad(on(0.31, 0.05), on(0.35, 0.05), on(0.55, 0.95), on(0.51, 0.95));
  paint(); const rod = (pts, r) => B.tube(pts, r, D ? 6 : 4, { open: true });
  both((sg) => { rod([[sg * (wb - 0.35), y0 - 0.3, zA + 0.3], [sg * (wt - 0.3), y1 + 0.1, zB]], 0.62); rod([[sg * (wb - 0.35), y0 - 0.3, zD - 0.2], [sg * (wt - 0.3), y1 + 0.1, zC]], 0.8); for (const e of van ? [-29, -44] : kind === 2 ? [-37, -49] : [-37]) { const q = 1; rod([[sg * wb * q, y0 - 0.2, e], [sg * wt * q, y1, e + 0.4]], 0.6); } });
  loft(B, [[zB + 0.9, wt - 0.3, wt - 0.6, y1 - 0.35, y1 + 0.35, 0.5], [zB - 3, wt + 0.1, wt - 0.2, y1 - 0.35, y1 + 0.95, 0.8], [zC + 3, wt + 0.1, wt - 0.2, y1 - 0.35, y1 + 0.95, 0.8], [zC - 0.9, wt - 0.3, wt - 0.6, y1 - 0.35, y1 + 0.35, 0.5]], 2);
  // wheels in dark arches
  both((sg) => { for (const e of [-12.5, -49]) {
    dark(); B.at(sg * (Wd - 1.4), 4.6, e, 0, 0, Math.PI / 2).cyl(5.3, 5.3, 3.3, 0, D ? 26 : 12); B.p(0, '#22262b', 0.85).at(sg * (Wd - 0.8), 4.3, e, 0, 0, Math.PI / 2).cyl(4.3, 4.3, 3.3, 0.6, D ? 26 : 12);
    B.p(...STEEL).at(sg * (Wd + 0.35), 4.3, e, 0, 0, Math.PI / 2).cyl(2.9, 2.9, 1.2, 0.16, D ? 22 : 8); if (D) { dark(); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, c = Math.cos(a), s = Math.sin(a); B.at(sg * (Wd + 0.97), 4.3 + s * 1.9, e + c * 1.9, 0, a, 0).box(0.06, 0.55, 1.1, 0); } B.p(...CHROME).at(sg * (Wd + 0.98), 4.3, e, 0, 0, Math.PI / 2).cyl(0.6, 0.6, 0.2, 0.06, 12); }
  } });
  if (D) { // the doors: their gaps, their handles, a sill
    dark(); both((sg) => { for (const e of van ? [-20, -31] : [-23.5, -37, kind === 2 ? -44.2 : -44]) B.at(sg * 11.75, y0 * 0.55, e).box(0.14, y0 * 0.66, 0.14, 0); B.at(sg * 11.6, 2.9, -31).box(0.8, 0.8, 27, 0.2); });
    B.p(...CHROME); both((sg) => { for (const e of van ? [-28.6] : [-34.6, -42.4]) B.at(sg * 11.95, y0 - 2.2, e).box(0.35, 0.5, 1.9, 0.12); rod([[sg * 11.45, y0 + 0.05, zA + 1], [sg * 11.35, y0 + 0.1, zD - 0.6]], 0.16); });
  }
  // lamps, grille, bumpers, number plate, mirrors
  B.at(); both((sg) => { B.p(0, '#cfe0ea', 0.08, 0.5).at(sg * 8.1, 7, -0.5).box(4.4, 2, 1.8, 0.6); B.p(0, '#fff8e4', 0.15, 0, 1.1).at(sg * 8.5, 7, 0.28).box(2.2, 1.3, 0.5, 0.3); B.p(0, '#f2901c', 0.2, 0, 0.4).at(sg * 6.5, 7, 0.32).box(0.8, 1.2, 0.4, 0.15); B.p(0, '#e02a2a', 0.2, 0, 0.7).at(sg * 9, van ? 10.6 : 8.4, -62).box(2.6, van ? 3 : 1.7, 0.7, 0.25); });
  B.p(L.grille, '#8a929c', 0.35, 0.8).at(0, 6.6, 0.02).box(9, 1.9, 0.5, 0.2, { t: 2.4 }); B.p(...CHROME).at(0, 6.6, 0.3).box(1.3, 1.3, 0.2, 0.3);
  dark(); B.at(0, 3.9, -0.6).box(20.4, 1.7, 2.2, 0.6); B.at(0, 4.2, -61.6).box(20.4, 1.8, 2, 0.6);
  for (const [z, f] of [[0.58, 0], [-62.72, Math.PI]]) { const c = Math.cos(f); B.p(0, W, 0.4).at(0, 4.3, z, f).box(7.4, 1.7, 0.16, 0.05); if (D) { B.p(0, '#1f4fb0', 0.4).at(-3.3 * c, 4.3, z + c * 0.1, f).box(0.7, 1.6, 0.04, 0); dark(); for (let k = 0; k < 7; k++) if (k !== 2) B.at((-2.3 + k * 0.86) * c, 4.3, z + c * 0.1, f).box(0.52, 1.05, 0.03, 0); } }
  paint(); both((sg) => { B.at(sg * (Wd + 1.5), y0 + 1, zA - 3).box(3, 2, 1.7, 0.6); B.p(0, '#a8c4d4', 0.05, 0.8).at(sg * (Wd + 1.5), y0 + 1, zA - 3.88).box(2.4, 1.5, 0.05, 0); paint(); });
  B.at();
}
/** a shopping trolley, as big as a house; its handle at z = 0, its front towards +z */
export function trolley(B, col, D) {
  const wire = (pts, q = 0.16) => B.tube(pts, q, D ? 6 : 4, { open: true });
  const X0 = 3.4, X1 = 2.9, y0 = 7.6, y1 = 13.6, Z0 = 1.2, Z1 = 12.6; B.at().p(L.grille, '#dfe6ec', 0.3, 0.9);
  const f = (a, b, c, d, u, v) => { B.quad(a, b, c, d, [0, 0, u, v]); B.quad(b, a, d, c, [0, 0, u, v]); };
  f([-X0, y0 - 0.4, Z0], [-X1, y0 + 0.9, Z1], [-X1 - 0.3, y1 - 0.5, Z1 + 1], [-X0 - 0.5, y1, Z0], 3, 2); f([X0, y0 - 0.4, Z0], [X1, y0 + 0.9, Z1], [X1 + 0.3, y1 - 0.5, Z1 + 1], [X0 + 0.5, y1, Z0], 3, 2); f([-X1, y0 + 0.9, Z1], [X1, y0 + 0.9, Z1], [X1 + 0.3, y1 - 0.5, Z1 + 1], [-X1 - 0.3, y1 - 0.5, Z1 + 1], 2, 2); f([-X0, y0 - 0.4, Z0], [X0, y0 - 0.4, Z0], [X1, y0 + 0.9, Z1], [-X1, y0 + 0.9, Z1], 2, 3); f([-X0, y0 - 0.4, Z0], [X0, y0 - 0.4, Z0], [X0 + 0.5, y1, Z0], [-X0 - 0.5, y1, Z0], 2, 2);
  B.p(...CHROME); wire([[-X0 - 0.5, y1, Z0], [-X1 - 0.3, y1 - 0.5, Z1 + 1], [X1 + 0.3, y1 - 0.5, Z1 + 1], [X0 + 0.5, y1, Z0]], 0.2);
  for (const s of [-1, 1]) { wire([[s * (X0 + 0.4), y1 + 0.6, 0], [s * X0, y0 - 0.6, 0.8], [s * 3.6, 2.4, 1.4], [s * 2.8, 2.2, 13]], 0.24); wire([[s * 2.8, 2.2, 11], [s * X1, y0 + 0.8, 10]], 0.18); B.p(0, '#24282e', 0.7); for (const z of [1.8, 12.4]) { B.at(s * (z > 5 ? 2.8 : 3.6), 1, z, 0, 0, Math.PI / 2).cyl(1, 1, 0.6, 0.12, D ? 16 : 8); } B.at().p(...CHROME); }
  B.p(0, col, 0.35).at(0, y1 + 0.9, -0.2, 0, 0, Math.PI / 2).cyl(0.42, 0.42, 7.6, 0.1, D ? 12 : 6); B.at();
}
function tree(B, h, D, v) {
  B.p(L.planks, '#8a6a48', 0.85).cyl(h * 0.035, h * 0.022, h * 0.5, 0, D ? 9 : 5, { y: h * 0.25, nu: 1, v1: h / 8 });
  const n = D ? 7 : 4; for (let k = 0; k < n; k++) { const a = k * 2.4 + v, e = k / n, q = h * (0.24 - e * 0.07); B.p(L.greens, pick([W, '#e4ffd0', '#cfe8b8', '#f0ffc8'], k + Math.floor(v * 7)), 0.85).at(Math.cos(a) * h * 0.15 * (1 - e * 0.7), h * (0.5 + e * 0.32), Math.sin(a) * h * 0.15 * (1 - e * 0.7)).ball(q, q * 0.84, q, D ? 14 : 10, D ? 9 : 6, { nu: 3, nv: 2 }); } B.at();
}
export const CARS = [];
{ // where they stand: every 33 metres, a place left free here and there
  const r = mulberry32(4711); for (let s = -60; s < 455; s += 33) for (const sg of [-1, 1]) { const q = r(), v = r(), t = r(); if (q < 0.18) { if (q < 0.1) CARS.push({ s, sg, tree: true, v }); continue; } CARS.push({ s, sg, col: pick(['#d8282f', '#2f6fd6', '#f4f6f8', '#2b3038', '#f2a81c', '#2f9a6a', '#8fc0dc', '#c8ccd0'], Math.floor(v * 80)), kind: Math.floor(t * 3), v }); }
}
export function* buildPark(B, C, a, b, D) {
  for (const o of CARS) if (o.s >= a && o.s < b) { const p = C.toWorld(o.s, o.sg * (o.tree ? 78 : 57 + o.v * 3)), n = C.toWorld(o.s, 0); B.base(p.x, 0, p.z, Math.atan2(n.x - p.x, n.z - p.z)); if (o.tree) { B.at().p(0, '#d4d7da', 0.9).cyl(9, 9, 1.4, 0.3, D ? 24 : 10, { y: 0.7, cap: cap(L.soil, W, 0.95, 0, { t: 5 }) }); tree(B, 40 + o.v * 14, D, o.v); } else car(B, o.col, o.kind, D); yield; }
  const near = (s) => s >= a && s < b;
  // lamps on tall posts, signs, a place for the trolleys
  for (let s = -30; s < 470; s += 66) if (near(s)) { const sg = Math.round(s / 66) % 2 ? 1 : -1, p = C.toWorld(s, sg * 40), n = C.toWorld(s, 0); B.base(p.x, 0, p.z, Math.atan2(n.x - p.x, n.z - p.z)).at(); B.p(0, '#c8ccd0', 0.9).cyl(1.9, 1.6, 2.4, 0.2, D ? 16 : 8, { y: 1.2 }); B.p(0, '#5a626c', 0.4, 0.7).cyl(0.7, 0.42, 52, 0, D ? 12 : 6, { y: 27 }); B.tube([[0, 52, 0], [0, 55, 3], [0, 55.6, 10]], 0.4, D ? 8 : 4); B.at(0, 55.4, 11).box(3, 0.7, 6, 0.2); B.p(0, '#fff6dc', 0.4, 0, 1.4).at(0, 55, 11).box(2.4, 0.12, 5.2, 0); B.at(); }
  for (const [s, sg, n] of [[418, -1, 6], [300, 1, 1], [132, -1, 1], [448, 1, 4]]) if (near(s)) for (let k = 0; k < n; k++) { const p = C.toWorld(s + (n > 1 ? k * 3.3 : 0), sg * (n > 1 ? 30 : 27)), yaw = Math.atan2(p.tx, p.tz) + (n > 1 ? 0 : sg * 0.9); B.base(p.x, 0, p.z, yaw); trolley(B, pick(BRIGHT, k ? 1 : Math.round(s)), D); }
  // a row of trees where the car park ends
  for (let s = -76; s < 486; s += 26) if (near(s)) for (const sg of [-1, 1]) { const v = Math.abs(Math.sin(s * 12.9 + sg)); if (Math.abs(sg * 134) > 130 && v > 0.12) { const p = C.toWorld(s + v * 8, sg * (126 + v * 12)); B.base(p.x, 0, p.z, v * 6); tree(B, 44 + v * 22, false, v); } }
}

// ------------------------------------------------------------------ the roof
export function* buildRoof(B, C, a, b, D) {
  const Y = ROOF_Y, O = 58;
  // the low wall round it, a line of light along its top
  for (const sg of [-1, 1]) { const P = alongside(C, a, b, sg * O, 9); for (let k = 0; k + 1 < P.length; k++) { const p = P[k], q = P[k + 1], l = Math.hypot(q.x - p.x, q.z - p.z); B.base((p.x + q.x) / 2, Y, (p.z + q.z) / 2, Math.atan2(q.x - p.x, q.z - p.z)); B.p(0, '#d4d9de', 0.7).at(0, 2.6, 0).box(1.6, 5.2, l + 0.12, 0); B.p(0, '#8f99a4', 0.45, 0.6).at(0, 5.3, 0).box(2.2, 0.3, l + 0.12, 0); B.p(0, '#ffb86a', 0.4, 0, 2.6).at(-sg * -0.86, 4.7, 0).box(0.08, 0.24, l + 0.1, 0); } }
  const near = (s) => s >= a && s < b, put = (s, d, fn) => { if (!near(s)) return; const p = C.toWorld(s, d), n = C.toWorld(s, 0); B.base(p.x, Y, p.z, Math.atan2(n.x - p.x, n.z - p.z)).at(); fn(); B.at(); };
  for (let k = 0, s = ROOF_S0 + 14; s < ROOF_S1 - 10; s += 31, k++) for (const sg of [-1, 1]) {
    const v = Math.abs(Math.sin(s * 3.1 + sg * 1.7)), q = (k * 2 + (sg > 0 ? 1 : 0) + Math.floor(v * 3)) % 5, d = sg * (42 + v * 6);
    put(s, d, () => {
      if (q === 0) { // a big machine for the air
        B.p(0, '#dfe4e8', 0.45, 0.3).at(0, 4.6, 0).box(17, 8.6, 11, 0.25); B.p(L.grille, W, 0.4, 0.6).at(0, 4.6, 5.52).box(14, 5.6, 0.1, 0, { t: 3 }); for (const x of [-4.4, 4.4]) { B.p(0, '#8f99a4', 0.4, 0.7).at(x, 9.3, 0).cyl(3.3, 3.3, 1, 0.1, D ? 22 : 10, { ri: 2.9 }); B.p(0, '#20242a', 0.8).disc(3, 0.36, D ? 18 : 8); if (D) { B.p(0, '#b8c2cc', 0.4, 0.7); for (let j = 0; j < 4; j++) B.at(x, 9.75, 0, j * Math.PI / 4).box(0.16, 0.12, 6.2, 0); } } B.p(0, '#7d858e', 0.7); for (const x of [-7, 7]) B.at(x, 0.2, 0).box(1.4, 0.5, 11, 0); } else if (q === 1) { // a lantern: the store shines through it from below
        B.p(0, '#c8d0d6', 0.5, 0.4).at(0, 1, 0).box(18, 2, 12, 0.1); B.p(L.freezer, '#ffe9b8', 0.12, 0.1, 1.3).at(0, 3.2, 0); const X = 8.4, Z = 5.4; B.quad([-X, -1.2, Z], [X, -1.2, Z], [X, 2.6, 0], [-X, 2.6, 0]); B.quad([X, -1.2, -Z], [-X, -1.2, -Z], [-X, 2.6, 0], [X, 2.6, 0]); for (const s1 of [-1, 1]) { const m = B.v(s1 * X, -1.2, Z, s1, 0, 0, 0, 0); B.v(s1 * X, -1.2, -Z, s1, 0, 0, 1, 0); B.v(s1 * X, 2.6, 0, s1, 0, 0, 0.5, 1); if (s1 > 0) B.t(m, m + 1, m + 2); else B.t(m, m + 2, m + 1); } B.p(0, '#6a727a', 0.4, 0.7); for (let j = -2; j <= 2; j++) B.tube([[j * 4.2, -1.2, Z + 0.05], [j * 4.2, 2.66, 0], [j * 4.2, -1.2, -Z - 0.05]], 0.14, 4, { open: true }); } else if (q === 2) { // a tank on legs
        B.p(0, '#6a727a', 0.45, 0.7); for (const x of [-1, 1]) for (const e of [-1, 1]) B.at(x * 3.6, 5, e * 3.6).box(0.6, 10, 0.6, 0); B.at(0, 15.5, 0).p(L.planks, '#a8683a', 0.65).cyl(6.4, 6.2, 11, 0.1, D ? 26 : 12, { nu: 8, v1: 4 }); B.p(0, '#5a626c', 0.4, 0.8); for (const y of [11.6, 14.4, 17.4, 20]) B.at(0, y, 0).ring(6.36, 0.14, D ? 26 : 12, 4); B.at(0, 22.4, 0).p(0, '#c8503a', 0.6).cyl(6.9, 0.3, 3.4, 0, D ? 26 : 12); } else if (q === 3) { // solar panels in rows
        for (let j = 0; j < 3; j++) { B.p(0, '#1c3a78', 0.1, 0.5).at(0, 2.2, (j - 1) * 6, 0, 0.55).box(17, 0.3, 5, 0.04); if (D) { B.p(0, '#cfd6dd', 0.4, 0.7); for (let e = 0; e < 5; e++) B.at(-8.5 + e * 4.25, 2.24, (j - 1) * 6, 0, 0.55).box(0.14, 0.34, 5, 0); } B.p(0, '#8f99a4', 0.4, 0.7); for (const x of [-7, 7]) B.at(x, 1.4, (j - 1) * 6 - 1.4).box(0.3, 2.8, 0.3, 0); } } else { // vents in a row
        for (let j = 0; j < 4; j++) { const h = 5 + ((j * 7 + k) % 4) * 1.4; B.p(0, '#b8c0c9', 0.35, 0.8).at((j - 1.5) * 4.4, h / 2, 0).cyl(1.3, 1.3, h, 0, D ? 14 : 7); B.at((j - 1.5) * 4.4, h + 0.7, 0).cyl(2, 0.5, 1.4, 0.05, D ? 14 : 7); } }
    });
    yield;
  }
  // the end of the roof: the wall right across, and a great sign that looks over the city
  if (b > ROOF_S1 - 1) { const p = C.toWorld(ROOF_S1, 0); B.base(p.x, Y, p.z, Math.atan2(p.tx, p.tz)); B.p(0, '#d4d9de', 0.7).at(0, 2.6, 0).box(O * 2 + 1.6, 5.2, 1.6, 0); B.p(0, '#8f99a4', 0.45, 0.6).at(0, 5.3, 0).box(O * 2 + 2, 0.3, 2.2, 0); B.at(); }
  if (a < ROOF_S0 + 1) { const p = C.toWorld(ROOF_S0, 0); B.base(p.x, Y, p.z, Math.atan2(p.tx, p.tz)); B.p(0, '#d4d9de', 0.7).at(0, 2.6, 0).box(O * 2 + 1.6, 5.2, 1.6, 0); B.at(); }
}
/** the edge of the hatch the goods lift comes up through, and the wall that ends the store room under it */
export function buildHatch(B, C) {
  const [s0, s1, w] = HATCH, Y = ROOF_Y, mid = (s0 + s1) / 2, p = C.toWorld(mid, 0), l = (s1 - s0) / 2; B.base(p.x, Y, p.z, Math.atan2(p.tx, p.tz));
  for (const s of [-1, 1]) { B.p(0, '#8f99a4', 0.5, 0.5).at(s * (w + 0.25), -0.4, 0).box(0.5, 2.4, l * 2 + 1, 0); B.at(0, -0.4, s * (l + 0.25)).box(w * 2 + 1, 2.4, 0.5, 0); for (let k = 0; k < 12; k++) B.p(0, k % 2 ? '#f2b51c' : '#20242a', 0.5).at(s * (w + 0.25), 0.86, -l + (k + 0.5) * l / 6).box(0.52, 0.14, l / 6, 0); for (let k = 0; k < 10; k++) B.p(0, k % 2 ? '#f2b51c' : '#20242a', 0.5).at(-w + (k + 0.5) * w / 5, 0.86, s * (l + 0.25)).box(w / 5, 0.14, 0.52, 0); }
  B.at();
}
export function buildEnd(B, C) { // the back wall of the store room
  const s = 6716, F = ZONES[STORE].floor, O = ZONES[STORE].hw + 3, p = C.toWorld(s, 0); B.base(p.x, F, p.z, Math.atan2(p.tx, p.tz)).at(0, 0, 0, Math.PI).p(0, '#8f999f', 0.8, 0.1); quadZ(B, -O, O, 0, 36, 0); for (let k = 0; k < 14; k++) { B.p(0, k % 2 ? '#f2b51c' : '#20242a', 0.5); quadZ(B, -O + k * O / 7, -O + (k + 1) * O / 7, 4, 6, 0.05); } B.p(L.signs3, W, 0.4, 0, 0.6); quadZ(B, -12, 12, 26, 32, 0.08, [0, 0.004, 1, 0.246]); B.at();
}
/** the city round about: blocks of houses with their windows lit */
export function buildCity(B, cx, cz, y0, seed, evening, r0 = 330, r1 = 900, n = 130, free = null) {
  const r = mulberry32(seed); B.base(0, 0, 0);
  for (let k = 0; k < n; k++) { const a = r() * TAU, q = r0 + (r1 - r0) * Math.sqrt(r()), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q, w = 26 + r() * 40, d = 26 + r() * 40, h = (evening ? 90 : 40) + r() * (evening ? 150 : 90) * (0.4 + q / r1), c = pick(['#cfd6de', '#e0d4c4', '#b8c4d0', '#d8c0b0', '#c8ccd8'], Math.floor(r() * 50)); if (free && !free(x, z, Math.max(w, d))) continue; B.base(x, y0, z, r() * 1.6).at(0, h / 2, 0).p(evening ? L.windows : L.facade, c, 0.5, 0.1, evening ? 0.55 : 0).box(w, h, d, 0, { t: 34, noB: true, cap: cap(0, c, 0.8) }); }
  B.at();
}
export { hexOf };
