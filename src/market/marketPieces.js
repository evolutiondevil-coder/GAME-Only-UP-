// THE SUPERMARKET: the decks, the set pieces and what stands about on the
// floor. The same frame as marketParts.js: the middle of the collider at 0,
// its top at hy, the floor of the store at F.
import { L, SIGN_C } from './marketTex.js';
import { cap, cell, tag, TAU, STEEL, CHROME, GOLD, BRIGHT, PASTEL, pick } from './marketParts.js';
import { PARK, FRUIT, BAKERY, DAIRY, MEAT, LOCAL, DRINKS, SWEETS, FROZEN, TILLS, STORE, ROOF } from './marketConfig.js';

const seg = (D, q) => (D ? (q > 1.6 ? 30 : q > 0.9 ? 22 : q > 0.4 ? 14 : 8) : q > 0.9 ? 14 : q > 0.3 ? 8 : 5);
const rod = (B, a, b, q, n = 6) => B.tube([a, b], q, n, { open: true });
// what the long decks of a department are made of: [picture, colour, rough, metal, metres of it]
const DECK = {
  [PARK]: [L.planks, '#e0c090', 0.7, 0, 2.6], [FRUIT]: [L.planks, '#f0d2a0', 0.6, 0, 2.6], [BAKERY]: [L.planks, '#d8a468', 0.55, 0, 2.6], [DAIRY]: [0, '#f4f8fb', 0.25, 0, 2],
  [MEAT]: [L.endgrain, '#f0d8b4', 0.5, 0, 2.6], [LOCAL]: [L.planks, '#c08048', 0.6, 0, 2.6], [DRINKS]: [0, '#343a44', 0.3, 0.3, 2], [SWEETS]: [0, '#ffd3e4', 0.3, 0, 2],
  [FROZEN]: [L.ice, '#e6f6ff', 0.12, 0, 3], [TILLS]: [0, '#f7f9fb', 0.25, 0, 2], [STORE]: [L.plate, '#ffffff', 0.4, 0.75, 2], [ROOF]: [L.plate, '#dfe6ec', 0.45, 0.6, 2],
};
export const TRIM = SIGN_C;

/** four legs and their braces under a long deck */
function under(B, D, F, y, X, Z, col = ['#aab4be', 0.35, 0.85]) {
  if (y - F < 0.05) return;
  B.p(0, ...col);
  for (const a of [-1, 1]) for (const b of [-1, 1]) B.at(a * X, (y + F) / 2, b * Z).box(0.18, y - F, 0.18, 0);
  if (D && y - F > 1.6) for (const a of [-1, 1]) { B.at(); rod(B, [a * X, F + 0.3, -Z], [a * X, y - 0.2, Z], 0.045, 4); rod(B, [a * X, F + 0.3, Z], [a * X, y - 0.2, -Z], 0.045, 4); }
  B.at();
}
/** what holds up a round deck: a thick column with a ring of light */
function column(B, D, F, y, r, z, glow) {
  if (y - F < 0.05) return;
  const q = Math.min(0.5, r * 0.26), m = (F + y) / 2;
  B.at().p(0, z === LOCAL || z === FRUIT ? '#b87a44' : z === DRINKS || z === TILLS ? '#2b3038' : '#e9eef3', 0.4);
  B.lathe([[r * 0.7, F], [r * 0.66, F + 0.18], [q, F + 0.42], [q, y - 0.4], [r * 0.6, y]], seg(D, q));
  if (glow) B.p(0, glow, 0.4, 0, 2.4).cyl(q + 0.03, q + 0.03, 0.12, 0, seg(D, q), { y: m });
}

/** the decks between the steps, the set pieces: true when it knew the thing */
export function pieceFor(B, c, D, yw = 0) {
  const { r = 1, hx = 1, hz = 1, hy } = c, F = (c.foot === undefined ? c.y - hy : c.foot) - c.y, t = c.tint || 0, v = c.v === undefined ? 0.5 : c.v, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2, V = Math.floor(v * 997), S = seg(D, r);
  B.at().shade(1);
  switch (c.type) {
    case 'start': {
      B.p(L.asphalt, '#e8ecf0', 0.9).lathe([[r * 1.0, -hy], [r * 0.98, -hy + 0.1], [r * 0.98, hy - 0.4]], S, { nu: 6, v1: 1 });
      B.p(0, SIGN_C[0], 0.4).cyl(r, r, 0.4, 0.06, S, { y: hy - 0.2, noB: true });
      B.at(0, 0, 0, yw).p(L.check, '#dfe4ff', 0.6).disc(r * 0.9, hy + 0.006, S, 1, { t: 2.4 });
      B.p(0, '#8fe3ff', 0.4, 0, 2.4).rings([[r + 0.012, hy - 0.26, 1, 0], [r + 0.012, hy - 0.16, 1, 0]], S);
      return true;
    }
    case 'checkpoint': {
      // a round stage with a ring of light: the same in every department, in its colour
      const col = SIGN_C[z];
      B.p(0, '#f4f7fa', 0.3).cyl(r, r, H, 0.05, S); B.p(0, col, 0.45).disc(r * 0.93, hy + 0.005, S);
      B.p(0, '#ffffff', 0.4).disc(r * 0.76, hy + 0.009, S, 1, { ri: r * 0.69 });
      B.at(0, 0, 0, yw).p(0, '#ffffff', 0.4);
      for (let k = 0; k < 5; k++) { const a = k * TAU / 5, P = (e, q) => [Math.sin(e) * q, hy + 0.01, Math.cos(e) * q]; B.quad(P(a - TAU / 10, r * 0.2), P(a, r * 0.52), P(a + TAU / 10, r * 0.2), [0, hy + 0.01, 0]); }
      B.at().p(0, '#a8ffd0', 0.4, 0, 2.6).rings([[r + 0.01, -0.05, 1, 0], [r + 0.01, 0.05, 1, 0]], S);
      column(B, D, F, -hy, r, z, '#a8ffd0');
      return true;
    }
    case 'launch': {
      const y = -hy;
      switch (z) {
        case PARK: B.p(L.plate, '#c8ced4', 0.5, 0.6).cyl(r, r, H, 0.04, S, { t: 2, cap: cap(L.plate, '#d8dde2', 0.5, 0.6, { t: 2.2 }) }); break;
        case FRUIT: B.p(L.planks, '#f0cc94', 0.6).cyl(r, r, H, 0.05, S, { nu: 6, v1: 0.1, cap: cap(L.planks, '#ffe2b4', 0.55, 0, { t: 2.8 }) }); break;
        case BAKERY: B.p(0, '#fffaf2', 0.18).cyl(r, r, H, 0.08, S); B.at(0, 0, 0, yw).p(L.check, '#ffffff', 0.85).disc(r * 0.74, hy + 0.006, S, 1, { t: 1.7 }); break;
        case DAIRY: B.p(0, '#fff3d4', 0.5).cyl(r, r, H, 0.1, S); B.p(0, '#ffffff', 0.7).disc(r * 0.86, hy + 0.005, S); break;
        case MEAT: B.p(L.endgrain, '#e8c498', 0.55).cyl(r, r, H, 0.05, S, { nu: 5, v1: 0.15, cap: cap(L.endgrain, '#ffffff', 0.5, 0, { t: 2.6 }) }); break;
        case LOCAL: B.p(L.shevitsa, '#ffffff', 0.85).lathe([[r * 1.05, y - 0.5], [r * 1.01, y], [r, hy - 0.05]], S, { nu: 8, v1: 0.62 }); B.disc(r, hy, S, 1, { t: 2.3 }); break;
        case DRINKS: B.p(0, '#c8a24a', 0.25, 0.9).cyl(r, r, H, 0.05, S); B.p(L.cork, '#ffffff', 0.9).disc(r * 0.88, hy + 0.005, S, 1, { t: 2.4 }); break;
        case SWEETS: B.p(0, '#d99a4a', 0.55).cyl(r * 0.96, r, H * 0.6, 0.06, S, { y: -H * 0.2 }); B.p(L.glaze, PASTEL[t], 0.2).cyl(r, r, H * 0.5, 0.09, S, { y: H * 0.25, nu: 5, v1: 0.1, cap: cap(L.glaze, PASTEL[t], 0.2, 0, { t: 2.8 }) }); break;
        case FROZEN: B.p(L.ice, '#dff3ff', 0.08).cyl(r, r, H, 0.08, S, { nu: 5, v1: 0.2, cap: cap(L.freezer, '#ffffff', 0.2) }); break;
        case TILLS: B.p(0, '#20252c', 0.25, 0.2).cyl(r, r, H, 0.05, S); B.p(0, '#3a424d', 0.4).disc(r * 0.8, hy + 0.005, S); B.p(0, '#33f0b0', 0.4, 0, 2.4).disc(r * 0.88, hy + 0.007, S, 1, { ri: r * 0.83 }); break;
        case STORE: { const n = D ? 20 : 12; for (let k = 0; k < n; k++) { const a = (k / n) * TAU, b = ((k + 1) / n) * TAU, P = (e, q, yy) => [Math.cos(e) * q, yy, Math.sin(e) * q]; B.p(0, k % 2 ? '#f2b51c' : '#20242a', 0.5).quad(P(b, r, -hy), P(a, r, -hy), P(a, r, hy), P(b, r, hy)); B.quad(P(a, r, hy), P(a, r * 0.86, hy), P(b, r * 0.86, hy), P(b, r, hy)); } B.p(L.plate, '#ffffff', 0.4, 0.75).disc(r * 0.87, hy + 0.004, S, 1, { t: 2.2 }); B.p(0, '#4a5058', 0.6).disc(r, -hy, S, -1); break; }
        default: B.p(0, '#7f8a96', 0.4, 0.7).cyl(r, r, H, 0.04, S, { cap: cap(L.plate, '#dfe6ec', 0.45, 0.6, { t: 2 }) }); B.p(0, '#ffcf8a', 0.4, 0, 2.6).rings([[r + 0.01, -0.04, 1, 0], [r + 0.01, 0.04, 1, 0]], S);
      }
      column(B, D, F, y, r, z, 0);
      return true;
    }
    case 'goal': {
      B.p(0, '#ffe39a', 0.25, 0.9).lathe([[r * 0.98, -hy], [r * 0.98, hy - 0.5]], S); B.p(0, '#e8b83a', 0.2, 1).cyl(r, r, 0.5, 0.1, S, { y: hy - 0.25, noB: true });
      B.p(0, '#c9222c', 0.6).disc(r * 0.9, hy + 0.006, S); B.p(0, '#ffe39a', 0.3, 0.8).disc(r * 0.8, hy + 0.01, S, 1, { ri: r * 0.75 });
      B.p(0, '#ffd98a', 0.4, 0, 3).rings([[r + 0.015, hy - 0.32, 1, 0], [r + 0.015, hy - 0.2, 1, 0]], S);
      return true;
    }
    case 'landing': case 'run': {
      const m = DECK[z], rail = 0.3;
      B.p(m[0], m[1], m[2], m[3]).box(w, H, d, 0.04, { t: m[4], u: v });
      // the price rail along both sides
      B.p(0, TRIM[z], 0.35); for (const s of [-1, 1]) B.at(s * (hx + 0.005), -hy + rail / 2 - 0.12, 0).box(0.06, rail, d * 0.99, 0);
      if (D) for (const s of [-1, 1]) for (let k = 0, n = Math.max(1, Math.round(d / 1.7)); k < n; k++) { const zz = -hz + (k + 0.5) * d / n; B.at(s * (hx + 0.045), -hy + rail / 2 - 0.12, zz, s * Math.PI / 2).p(L.tags, '#ffffff', 0.5).quad([-0.3, -0.14, 0], [0.3, -0.14, 0], [0.3, 0.14, 0], [-0.3, 0.14, 0], tag((V + k * 3 + (s > 0 ? 9 : 0)) % 32)); }
      B.at();
      if (c.type === 'run' && -hy - F > 1.2) { // a whole shelf under it, full of goods
        const y0 = F + 0.35, y1 = -hy - 0.02, n = Math.max(1, Math.round((y1 - y0) / 2.6)), h = (y1 - y0) / n, la = [L.goodsA, L.goodsB, L.goodsC];
        B.p(0, '#e9eef2', 0.45).at(0, F + 0.17, 0).box(w * 0.94, 0.34, d * 0.97, 0);
        for (let k = 0; k < n; k++) {
          const yy = y0 + h * k; B.shade(k === n - 1 ? 0.72 : 0.85).p(la[(V + k) % 3], '#ffffff', 0.5).at(0, yy + (h - 0.12) * 0.44, 0).box(w * 0.86, (h - 0.12) * 0.84, d * 0.96, 0, { t: 6, u: ((V + k) % 4) / 4, v: -((yy + (h - 0.12) * 0.02 - (yy + (h - 0.12) * 0.44)) / 6) });
          B.shade(1).p(0, '#e9eef2', 0.45).at(0, yy + h - 0.06, 0).box(w * 0.94, 0.12, d * 0.97, 0);
        }
        B.p(0, '#c2cad2', 0.4, 0.6); for (const a of [-1, 1]) for (const b of [-1, 0, 1]) B.at(a * hx * 0.94, (F - hy) / 2, b * hz * 0.96).box(0.14, -hy - F, 0.14, 0);
        B.at();
      } else under(B, D, F, -hy, hx - 0.2, hz - 0.3);
      return true;
    }
    case 'hurdle': {
      const ro = Math.min(hy, hz) * 0.8;
      switch (z) {
        case PARK: for (let k = 0; k < 6; k++) B.p(0, k % 2 ? '#20242a' : '#f2b51c', 0.6).at(-hx + (k + 0.5) * w / 6, 0, 0).box(w / 6, H, d, k ? 0 : 0.05); break;
        case FRUIT: B.p(0, '#3a8f3c', 0.35).box(w, H, d, ro); if (D) { B.p(0, '#a8d468', 0.4); for (const e of [-0.5, 0, 0.5]) B.at(0, hy - 0.01, e * hz * 0.7).box(w * 0.8, 0.03, 0.06, 0); } break;
        case BAKERY: B.p(L.crust, '#ffffff', 0.5).box(w, H, d, ro, { t: 1.7 }); break;
        case DAIRY: B.p(L.emment, '#ffffff', 0.5).box(w, H, d, 0.06, { t: 1.5 }); break;
        case MEAT: B.p(L.salami, '#d8685a', 0.35).box(w, H, d, ro, { t: 2.2 }); B.p(0, '#f3e8d2', 0.9); if (D) for (const s of [-1, 1]) B.at(s * hx * 0.94, 0, 0).box(0.07, H * 0.8, d * 0.8, 0.02); break;
        case LOCAL: B.p(L.rug, '#ffffff', 0.95).box(w, H, d, ro, { t: 2.4 }); break;
        case DRINKS: for (let k = 0; k < 3; k++) { B.p(...STEEL).at((k - 1) * w / 3, 0, 0).cyl(Math.min(hz, w / 6), Math.min(hz, w / 6), H, 0.05, seg(D, 0.5)); B.p(0, pick(BRIGHT, t + k * 2), 0.3).at((k - 1) * w / 3, 0, 0).cyl(Math.min(hz, w / 6) + 0.012, Math.min(hz, w / 6) + 0.012, H * 0.74, 0, seg(D, 0.5), { noB: true }); } break;
        case SWEETS: B.p(L.stripes, pick(['#ffffff', '#ffe08a', '#bfe8ff'], t), 0.2).box(w, H, d, ro, { t: 1.2 }); break;
        case FROZEN: B.p(L.ice, '#cfeeff', 0.05).box(w, H, d, 0.1, { t: 1.8 }); break;
        case TILLS: B.p(0, '#e8344e', 0.35).box(w, H, d, 0.1); for (const s of [0, 1]) B.at(0, 0, 0, s * Math.PI).p(0, '#ffffff', 0.4).quad([-hx * 0.8, -hy * 0.5, hz + 0.006], [hx * 0.8, -hy * 0.5, hz + 0.006], [hx * 0.8, hy * 0.5, hz + 0.006], [-hx * 0.8, hy * 0.5, hz + 0.006]); break;
        case STORE: B.p(L.cardboard, '#ffffff', 0.9).box(w, H, d, 0.03, { f: [0, 0, 1, 1] }); break;
        default: B.p(0, '#c4ccd4', 0.35, 0.8).box(w, H, d, 0.05); if (D) for (const e of [-0.6, 0, 0.6]) B.at(e * hx, 0, 0).box(0.1, H + 0.02, d + 0.02, 0.02);
      }
      B.at();
      return true;
    }
    case 'comb': B.p(L.plate, '#e8edf2', 0.35, 0.8).box(w, H, d, 0.03, { t: 1.6 }); B.p(0, '#f2b51c', 0.5); for (const s of [-1, 1]) B.at(0, hy - 0.02, s * (hz - 0.09)).box(w * 0.98, 0.05, 0.12, 0.01); B.at(); under(B, D, F, -hy, hx - 0.2, hz - 0.3); return true;
    case 'winder': {
      if (z === BAKERY) { B.p(L.waffle, '#ffffff', 0.55).box(w, H, d, 0.03, { t: 1.2 }); B.p(0, '#ffb3cf', 0.3).at(0, hy - 0.02, 0).box(w * 0.98, 0.06, d * 0.98, 0.02); } else if (z === LOCAL) B.p(L.planks, '#e0a868', 0.6).box(w, H, d, 0.04, { t: 2 }); else { B.p(0, '#c8a24a', 0.25, 0.9).box(w, H, d, 0.04); B.p(L.cork, '#ffffff', 0.9).at(0, hy + 0.003, 0).box(w * 0.86, 0.01, d * 0.88, 0, { t: 2 }); }
      B.p(0, z === LOCAL ? '#7a4a22' : z === BAKERY ? '#fff6ea' : '#8a6a2a', 0.5, z === DRINKS ? 0.7 : 0).at(-0.4, -hy - 0.16, 0).box(1.1, 0.2, 0.24, 0.02); B.at();
      return true;
    }
    case 'gallery': {
      const y0 = -hy, S2 = D ? 40 : 18;
      if (z === BAKERY) { // a wedding cake
        const n = Math.round(H / 2.6), h = H / n;
        for (let k = 0; k < n; k++) { const y = y0 + h * k; B.p(0, k % 2 ? '#fff0f5' : '#fffaf2', 0.3).rings([[r * 0.985, y, 1, 0], [r * 0.985, y + h, 1, 0]], S2); B.p(0, k % 2 ? '#f59ac0' : '#ffffff', 0.35).ring(r * 0.98, 0.16, S2, 6, { y: y + h - 0.1 }); if (D) { B.p(0, k % 2 ? '#ffffff' : '#f7b6cf', 0.4); for (let j = 0; j < 18; j++) { const a = (j / 18) * TAU; B.at(Math.cos(a) * r, y + h - 0.42, Math.sin(a) * r).ball(0.12, 0.24, 0.12, 6, 4); } B.at(); } }
        B.p(L.glaze, '#ffffff', 0.3).disc(r, hy, S2, 1, { t: 3 });
      } else if (z === LOCAL) { // a tower of barrels
        const n = Math.max(2, Math.round(H / 4.2)), h = H / n;
        for (let k = 0; k < n; k++) { const y = y0 + h * k; B.p(L.planks, k % 2 ? '#c08048' : '#d09458', 0.6).lathe([[r * 0.9, y], [r * 0.98, y + h * 0.3], [r, y + h * 0.5], [r * 0.98, y + h * 0.7], [r * (k === n - 1 ? 1 : 0.9), y + h]], S2, { nu: 6, v1: 2 }); B.p(0, '#5a6068', 0.4, 0.8); for (const [e, q] of [[0.08, 0.93], [0.3, 0.985], [0.7, 0.985], [0.92, 0.95]]) B.ring(r * q, 0.08, S2, 5, { y: y + h * e }); }
        B.p(L.planks, '#e0aa70', 0.6).disc(r, hy, S2, 1, { t: 2.6 });
      } else { // a giant bottle, cut off flat by its cap
        B.p(0, '#1f7a4a', 0.06, 0.15).lathe([[r * 0.9, y0], [r * 0.99, y0 + 0.4], [r * 0.99, hy - 1.2], [r * 0.94, hy - 0.8]], S2);
        const f = cell(5), y = y0 + H * 0.45, h = Math.min(5, H * 0.4); for (let j = 0; j < 3; j++) { const n0 = B.n, K = D ? 10 : 5; B.p(L.goodsB, '#ffffff', 0.5); for (let i = 0; i <= K; i++) { const a = ((j + i / K) / 3) * TAU, u = f[2] - (f[2] - f[0]) * (i / K); B.v(Math.cos(a) * r, y - h / 2, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), u, f[1]); B.v(Math.cos(a) * r, y + h / 2, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), u, f[3]); } for (let i = 0; i < K; i++) { const a = n0 + i * 2; B.t(a, a + 1, a + 2); B.t(a + 1, a + 3, a + 2); } }
        B.p(0, '#e8b83a', 0.25, 0.8).cyl(r * 0.97, r, 0.8, 0.08, S2, { y: hy - 0.4 });
      }
      return true;
    }
    case 'letter': {
      B.p(L.letters, '#ffffff', 0.35, 0, 0.75).box(w, H, d, 0.07, { f: cell(c.seg), cap: cap(L.letters, '#ffffff', 0.35, 0, { f: cell(c.seg), glow: 0.45 }) });
      under(B, D, F, -hy, hx - 0.3, hz - 0.3, ['#8f99a4', 0.4, 0.8]);
      return true;
    }
    case 'throw': return throwBase(B, c, D, F);
    case 'lift': {
      B.p(0, z === BAKERY ? '#d8a05a' : z === FROZEN ? '#dff3ff' : '#dfe6ec', 0.35, 0.3).cyl(r, r, H, 0.05, S, { ri: r * 0.8 });
      B.p(0, z === BAKERY ? '#ff7a2a' : z === FROZEN ? '#9fe0ff' : z === FRUIT ? '#8fe6b0' : '#8fd0ff', 0.5, 0, 1.1).disc(r * 0.82, hy - 0.16, S);
      B.p(L.grille, '#ffffff', 0.4, 0.7); for (let k = 0; k < 7; k++) { const x = (k - 3) * r * 0.24, l = Math.sqrt(Math.max(0, r * r * 0.62 - x * x)); B.p(0, '#aab4be', 0.35, 0.8).at(x, hy - 0.03, 0).box(0.1, 0.06, l * 2, 0); } B.at();
      column(B, D, F, -hy, r * 1.1, z, 0);
      B.p(0, '#c2cad2', 0.35, 0.7).lathe([[r * 0.5, Math.max(F, -hy - 1.2)], [r * 0.98, -hy]], S);
      return true;
    }
    default: return false;
  }
}

// ---------------------------------------------------------------- what throws one on: its base stands still, the pad jumps
function throwBase(B, c, D, F) {
  const z = c.zone, { hx, hz, hy } = c, w = hx * 2, d = hz * 2, y = -hy - 0.02, h = y - F;
  switch (z) {
    case BAKERY: B.p(0, '#e8464e', 0.2, 0.2).at(0, F + h / 2, 0).box(w + 0.7, h, d + 0.6, 0.2); B.p(...CHROME).at(0, F + 0.15, 0).box(w + 0.76, 0.3, d + 0.66, 0.06); B.p(0, '#20242a', 0.5).at(hx + 0.4, F + h * 0.6, 0).box(0.12, Math.min(1.2, h * 0.5), 0.3, 0.03); break;
    case DRINKS: B.at().p(0, '#1f6a3a', 0.06, 0.15).lathe([[1.5, F], [1.62, F + 0.3], [1.62, F + h * 0.5], [0.8, F + h * 0.8], [0.74, y - 0.1], [0.9, y]], seg(D, 1.4)); B.p(0, '#e8c860', 0.25, 0.8).lathe([[0.79, F + h * 0.82], [0.8, y - 0.16], [0.96, y + 0.02]], seg(D, 1)); break;
    case SWEETS: { const cols = ['#f6b01c', '#e8344e', '#2f8fe0', '#2fae66']; for (let k = 0; k < 4; k++) { B.at(0, F + h / 2, 0, k * Math.PI / 2).p(L.abc, '#ffffff', 0.5).quad([-1.45, -h / 2, 1.45], [1.45, -h / 2, 1.45], [1.45, h / 2, 1.45], [-1.45, h / 2, 1.45], cell(k * 5)); B.p(0, cols[k], 0.3).at(0, F + h / 2, 0, k * Math.PI / 2 + Math.PI / 4).at(Math.cos(k * TAU / 4) * 1.45, F + h / 2, Math.sin(k * TAU / 4) * 1.45); } B.p(0, cols[c.tint % 4], 0.3).at(0, F + 0.12, 0).box(3.1, 0.24, 3.1, 0.05); B.at(0, y - 0.1, 0).box(3.1, 0.2, 3.1, 0.05); break; }
    case TILLS: B.p(0, '#2b3038', 0.35, 0.3).at(0, F + h / 2, 0).box(w + 0.4, h, d + 0.4, 0.08); if (D) { B.p(0, '#d8dee4', 0.3, 0.7).at(0, y - 0.5, hz + 0.22).box(w * 0.5, 0.12, 0.08, 0.02); B.p(L.screen, '#ffffff', 0.2, 0, 0.8).at(hx + 0.21, F + h * 0.6, 0, Math.PI / 2).quad([-0.8, -0.6, 0], [0.8, -0.6, 0], [0.8, 0.6, 0], [-0.8, 0.6, 0]); } break;
    case FROZEN: B.at().p(L.ice, '#cfeeff', 0.06).lathe([[1.5, F], [1.3, F + h * 0.4], [1.35, y]], D ? 10 : 6, { nu: 3, v1: 2 }); break;
    case ROOF: B.p(0, '#d8dfe6', 0.35, 0.6).at(0, F + h / 2, 0).box(w + 0.5, h, d + 0.5, 0.05); B.p(L.grille, '#ffffff', 0.4, 0.5).at(0, F + h / 2, 0).box(w + 0.53, h * 0.6, d * 0.8, 0, { t: 2 }); break;
    case FRUIT: B.p(L.planks, '#e0b880', 0.7).at(0, F + h / 2, 0).box(w + 0.4, h, d + 0.4, 0.04, { t: 2.2 }); break;
    default: B.p(0, z === STORE ? '#f2b01c' : '#e8522a', 0.4, 0.3).at(0, F + h / 2, 0).box(w * 0.8, h, d * 0.8, 0.06);
  }
  // a big spring under the pad
  B.p(...STEEL).at(); const pts = []; for (let k = 0; k <= (D ? 40 : 12); k++) { const e = k / (D ? 40 : 12), a = e * TAU * 2.5; pts.push([Math.cos(a) * 0.55, y - 0.05 + e * 0.14, Math.sin(a) * 0.55]); } B.tube(pts, 0.05, 5, { open: true });
  return true;
}
/** the pad itself (it moves): arrows the way it throws */
export function padFor(B, c, D) {
  const { hx, hz, hy } = c, col = { [BAKERY]: '#f3c88a', [DRINKS]: '#e0b070', [SWEETS]: '#ff8ab8', [FROZEN]: '#bfe8ff' }[c.zone] || '#ff9a3a';
  B.at().p(0, col, 0.4).box(hx * 2, hy * 2, hz * 2, 0.07);
  B.p(0, '#ffffff', 0.4, 0, 0.5); for (let k = 0; k < 3; k++) for (const s of [-1, 1]) B.at(s * hx * 0.3, hy + 0.006, (k - 1) * hz * 0.55, s * 0.72).box(hx * 0.78, 0.014, 0.17, 0);
  if (D) { B.p(0, '#20242a', 0.5); for (const s of [-1, 1]) B.at(s * (hx - 0.04), 0, 0).box(0.09, hy * 2 + 0.01, hz * 1.96, 0.01); }
  B.at();
}

// ---------------------------------------------------------------- what moves: each in its own frame (top at hy)
export function moverFor(B, c, D, yw = 0) {
  const { hx = 1, hz = 1, hy, r = 1 } = c, z = c.zone, w = hx * 2, d = hz * 2, H = hy * 2, t = c.tint || 0, S = seg(D, r);
  B.at().shade(1);
  switch (c.type) {
    case 'ferry': {
      const m = DECK[z], wheels = (R, x, y) => { if (!D) return; for (const a of [-1, 1]) for (const b of [-1, 1]) { B.p(0, '#20242a', 0.7).at(a * x, y, b * hz * 0.62, 0, 0, Math.PI / 2).cyl(R, R, 0.2, 0.04, 14); B.p(...STEEL).at(a * (x + 0.02), y, b * hz * 0.62, 0, 0, Math.PI / 2).cyl(R * 0.45, R * 0.45, 0.22, 0.02, 9); } B.at(); };
      if (z !== ROOF) B.p(m[0], m[1], m[2], m[3]).box(w, H, d, 0.04, { t: m[4] });
      const y = -hy;
      if (z === PARK) { B.p(L.grille, '#ffffff', 0.3, 0.8).at(0, y - 0.6, 0).box(w * 0.94, 1.1, d * 0.94, 0, { t: 2.2 }); B.p(0, '#e8344e', 0.4).at(0, y - 0.03, -hz - 0.1).box(w, 0.16, 0.16, 0.05); wheels(0.24, hx * 0.7, y - 1.42); } else if (z === BAKERY) { for (let k = 0; k < 3; k++) { B.p(L.crust, '#ffdca8', 0.55).at(0, y - 0.32 - k * 0.42, 0).box(w * 0.84, 0.3, d * 0.86, 0.1, { t: 1.6 }); B.p(...STEEL).at(0, y - 0.5 - k * 0.42, 0).box(w * 0.96, 0.06, d * 0.96, 0); } wheels(0.2, hx * 0.7, y - 1.5); } else if (z === DAIRY) { B.p(L.grille, '#2f7fd6', 0.4).at(0, y - 0.55, 0).box(w * 0.96, 1.05, d * 0.96, 0, { t: 2.4 }); B.p(0, '#2f7fd6', 0.4).at(0, y - 1.1, 0).box(w, 0.14, d, 0.03); wheels(0.22, hx * 0.7, y - 1.4); } else if (z === LOCAL) { B.p(L.planks, '#a8683a', 0.65).at(0, y - 0.5, 0).box(w * 0.9, 0.9, d * 0.94, 0.03, { t: 2 }); B.p(L.shevitsa, '#ffffff', 0.85); for (const s of [-1, 1]) B.at(0, y - 0.5, 0, s * Math.PI / 2).quad([-hz * 0.86, -0.26, hx * 0.9 + 0.01], [hz * 0.86, -0.26, hx * 0.9 + 0.01], [hz * 0.86, 0.26, hx * 0.9 + 0.01], [-hz * 0.86, 0.26, hx * 0.9 + 0.01], [0, 0, 3, 0.5]); for (const s of [-1, 1]) { B.p(L.planks, '#7a4a22', 0.6).at(s * (hx + 0.12), y - 0.86, 0, 0, 0, Math.PI / 2).ring(0.78, 0.09, D ? 20 : 10, 5, { nu: 6 }); for (let k = 0; k < 4; k++) B.at(s * (hx + 0.12), y - 0.86, 0, 0, k * Math.PI / 4).box(0.08, 1.5, 0.1, 0); } B.at(); } else if (z === DRINKS) { B.p(0, '#d8292f', 0.4).at(0, y - 0.6, 0).box(w * 0.96, 1.15, d * 0.96, 0.05); B.p(L.goodsB, '#ffffff', 0.5); for (let k = 0; k < 4; k++) { const Z = (k % 2 ? hx : hz) * 0.96 + 0.006; B.at(0, y - 0.6, 0, k * Math.PI / 2).quad([-0.45, -0.4, Z], [0.45, -0.4, Z], [0.45, 0.4, Z], [-0.45, 0.4, Z], cell(5 + k)); } wheels(0.2, hx * 0.7, y - 1.4); } else if (z === SWEETS) { // a wagon of the toy train
        const col = BRIGHT[t]; B.p(0, col, 0.2).at(0, y - 0.45, 0).box(w * 0.96, 0.84, d * 0.92, 0.08); B.p(0, '#ffd23a', 0.25).at(0, y - 0.1, 0).box(w + 0.04, 0.16, d * 0.98, 0.04); for (const a of [-1, 1]) for (const b of [-1, 0, 1]) { B.p(0, pick(BRIGHT, t + 2), 0.25).at(a * (hx + 0.05), y - 0.98, b * hz * 0.62, 0, 0, Math.PI / 2).cyl(0.42, 0.42, 0.18, 0.04, D ? 16 : 8); B.p(0, '#ffffff', 0.3).at(a * (hx + 0.15), y - 0.98, b * hz * 0.62, 0, 0, Math.PI / 2).cyl(0.16, 0.16, 0.04, 0.01, 10); } } else if (z === FROZEN) { B.p(0, '#f4f9fc', 0.3).at(0, y - 0.6, 0).box(w * 0.98, 1.15, d * 0.98, 0.06); B.p(L.freezer, '#ffffff', 0.15, 0, 0.35); for (let k = 0; k < 4; k++) { const Z = (k % 2 ? hx : hz) * 0.98 + 0.006, X = (k % 2 ? hz : hx) * 0.8; B.at(0, y - 0.6, 0, k * Math.PI / 2).quad([-X, -0.4, Z], [X, -0.4, Z], [X, 0.4, Z], [-X, 0.4, Z]); } wheels(0.2, hx * 0.7, y - 1.4); } else if (z === ROOF) {
        B.p(0, '#f4f7fa', 0.25).box(w, H, d, 0.08); B.p(L.plate, '#dfe6ec', 0.45, 0.5).at(0, hy + 0.003, 0).box(w * 0.86, 0.01, d * 0.88, 0, { t: 1.6 }); B.p(0, '#2b3038', 0.35, 0.3).at(0, y - 0.24, 0).box(w * 0.6, 0.46, d * 0.6, 0.12); for (const a of [-1, 1]) for (const b of [-1, 1]) { B.at(); B.p(0, '#e8522a', 0.4).tube([[a * hx * 0.8, 0, b * hz * 0.8], [a * (hx + 0.9), 0, b * (hz + 0.7)]], 0.1, 7); B.p(0, '#2b3038', 0.4, 0.4).at(a * (hx + 0.9), 0.04, b * (hz + 0.7)).cyl(0.18, 0.15, 0.34, 0.03, 10); } B.p(0, '#33e08a', 0.4, 0, 3).at(0, 0, hz + 0.01).box(1, 0.08, 0.03, 0); B.at(); } else { // the pallet truck
        B.p(0, '#e8452a', 0.4, 0.2); for (const s of [-1, 1]) B.at(s * hx * 0.55, y - 0.14, 0).box(0.5, 0.26, d * 1.02, 0.04); B.at(0, y - 0.7, -hz * 0.7).box(w * 0.7, 1.3, 0.5, 0.08); wheels(0.2, hx * 0.6, y - 1.4); }
      if (z !== ROOF) { B.p(0, '#4a5058', 0.5, 0.6).at(0, y - 1.62, 0).box(w * 0.5, 0.24, d * 0.7, 0.04); B.at(); }
      return true;
    }
    case 'elev': {
      const m = DECK[z];
      if (c.big) { B.p(L.plate, '#ffffff', 0.4, 0.75).box(w, H, d, 0.03, { t: 2.2 }); for (let k = 0; k < 8; k++) for (const s of [-1, 1]) B.p(0, k % 2 ? '#f2b51c' : '#20242a', 0.5).at(-hx + (k + 0.5) * w / 8, 0, s * (hz + 0.004)).box(w / 8, H, 0.02, 0); B.p(0, '#4a5058', 0.5, 0.6).at(0, -hy - 0.2, 0).box(w * 0.8, 0.4, d * 0.8, 0); B.at(); return true; }
      B.p(m[0], m[1], m[2], m[3]).box(w, H, d, 0.04, { t: m[4] }); B.p(0, TRIM[z], 0.4); for (const s of [-1, 1]) B.at(0, 0, s * (hz + 0.002)).box(w * 0.98, H * 0.6, 0.04, 0);
      if (z === SWEETS) { // carried by balloons, tied to its sides
        for (const s of [-1, 1]) for (let k = 0; k < (D ? 5 : 3); k++) { const x = s * (hx + 0.55 + (k % 2) * 0.7), y = 3.4 + k * 0.7, zz = (k - 2) * 0.62, col = pick(BRIGHT, k * 3 + (s > 0 ? 1 : 0) + t); B.p(0, col, 0.12).at(x, y, zz).ball(0.62, 0.76, 0.62, D ? 14 : 8, D ? 9 : 5); B.at(); B.p(0, '#f4f4f4', 0.6); rod(B, [s * hx, 0, zz * 0.8], [x, y - 0.74, zz], 0.018, 4); } B.at();
      } else { B.p(0, '#4a5058', 0.5, 0.6).at(0, -hy - 0.14, 0).box(w * 0.7, 0.28, d * 0.7, 0); if (z === STORE) { B.p(0, '#2b3038', 0.45, 0.5); for (const s of [-1, 1]) B.at(s * hx * 0.5, -hy - 0.1, 0).box(0.4, 0.2, d * 1.04, 0.03); } B.at(); }
      return true;
    }
    case 'wheel': {
      const m = { [MEAT]: [L.planks, '#d8a878', 0.6, 0], [LOCAL]: [L.planks, '#c08048', 0.6, 0], [DRINKS]: [0, '#c8a24a', 0.25, 0.9], [SWEETS]: [0, pick(BRIGHT, Math.round((c.phase || 0) * 2)), 0.2, 0] }[z] || [0, '#d8dee4', 0.3, 0.8];
      B.p(...m).box(w, H, d, 0.04, { t: 1.8 }); B.p(0, '#ffffff', 0.4).at(0, hy + 0.003, 0).box(w * 0.7, 0.008, 0.12, 0); B.p(0, '#8f99a4', 0.4, 0.8); for (const s of [-1, 1]) B.at(0, -hy - 0.1, s * hz * 0.45).box(0.32, 0.22, 0.12, 0.02); B.at();
      return true;
    }
    case 'plate': {
      const pic = { [FRUIT]: [L.grapefruit, L.lime, L.orange, L.kiwi], [DAIRY]: [L.foil], [MEAT]: [L.ham, L.salami], [TILLS]: [L.cookie, L.pizza, L.lolly], [STORE]: [L.cardboard] }[z] || [L.tart];
      B.p(0, z === STORE ? '#e0c094' : '#f8fafc', z === STORE ? 0.85 : 0.15).lathe([[r * 0.5, -hy - 0.06], [r * 0.86, -hy + 0.02], [r, hy - 0.04], [r * 0.98, hy]], S); B.p(0, pick(BRIGHT, t), 0.3).disc(r * 0.985, hy, S, 1, { ri: r * 0.86 }); B.at(0, 0, 0, yw).p(pick(pic, t), '#ffffff', 0.35).disc(r * 0.87, hy + 0.004, S);
      B.at().p(...STEEL).cyl(0.12, 0.12, 1.0, 0, 7, { y: -hy - 0.52 });
      return true;
    }
    case 'stair': {
      B.p(L.grille, '#e4e9ee', 0.35, 0.75).box(w, H, d, 0.015, { t: 0.9 }); B.p(0, '#f2b51c', 0.5).at(0, hy + 0.002, -hz + 0.04).box(w * 0.98, 0.012, 0.07, 0); for (const s of [-1, 1]) B.at(s * (hx - 0.05), hy + 0.002, 0).box(0.08, 0.012, d * 0.96, 0);
      B.p(0, '#8f99a4', 0.4, 0.8).at(0, -hy - 0.13, 0).box(w * 0.98, 0.28, d * 0.96, 0); B.at();
      return true;
    }
    case 'bridge': {
      const m = { [PARK]: [L.planks, '#e8c490', 0.7], [FRUIT]: [L.planks, '#f4dcae', 0.7], [BAKERY]: [L.crust, '#ffe0b0', 0.55], [DAIRY]: [L.emment, '#ffffff', 0.5], [MEAT]: [L.endgrain, '#ffffff', 0.55], [LOCAL]: [L.rug, '#ffffff', 0.95], [DRINKS]: [L.cork, '#ffffff', 0.9], [SWEETS]: [L.choc, '#ffffff', 0.3], [FROZEN]: [L.ice, '#d8f2ff', 0.08], [TILLS]: [L.receipt, '#ffffff', 0.85], [STORE]: [L.planks, '#d8ac74', 0.8], [ROOF]: [L.plate, '#ffffff', 0.4, 0.7] }[z];
      B.p(...m).box(w, H, d, 0.025, z === TILLS ? { f: [0, 0.3, 1, 0.8] } : { t: z === LOCAL ? 1.24 : 1.5, v: (c.seg || 0) * 0.31 });
      return true;
    }
    case 'topple': {
      // (drawn lying: its foot at -hz, the side one walks on is the back of the box)
      const [col, pic, two] = { [FRUIT]: ['#ff8a1c', L.orange, '#fff3dc'], [BAKERY]: ['#2f62d8', L.cookie, '#ffe9c0'], [DRINKS]: ['#f4d02a', L.lemon, '#ffffff'], [SWEETS]: ['#7a2fc8', L.choc, '#ffd0ea'], [STORE]: ['#d8a868', L.cardboard, '#f3dcb8'] }[z] || ['#e8344e', L.cookie, '#ffffff'];
      if (z === STORE) B.p(L.cardboard, '#ffffff', 0.88).box(w, H, d, 0.03, { t: 3.4 }); else B.p(0, col, 0.4).box(w, H, d, 0.05);
      for (const s of [1, -1]) { // both broad sides: a band, the picture, a window of names
        const y = s * (hy + 0.006), Q = (x0, z0, x1, z1, f) => (s > 0 ? B.quad([x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1], f) : B.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], f));
        B.at(); if (z !== STORE) { B.p(0, two, 0.5); Q(-hx * 0.86, -hz * 0.9, hx * 0.86, -hz * 0.36); }
        B.p(pic, '#ffffff', 0.4).at(0, y + s * 0.004, -hz * 0.63); if (pic === L.choc || pic === L.cardboard) { B.at(0, s * 0.004, 0); Q(-hx * 0.6, -hz * 0.84, hx * 0.6, -hz * 0.42); } else B.disc(hx * 0.82, 0, D ? 24 : 12, s);
        B.at(0, s * 0.004, 0).p(L.goodsC, '#ffffff', 0.4); Q(-hx * 0.8, hz * 0.05, hx * 0.8, hz * 0.05 + hx * 1.6, cell(2 + t)); B.p(L.poster, '#ffffff', 0.4); Q(-hx * 0.5, -hz * 0.22, hx * 0.5, -hz * 0.22 + hx, [0, 0.5, 0.5, 1]);
      }
      B.p(0, two, 0.5); for (const s of [-1, 1]) B.at(s * (hx + 0.004), 0, 0).box(0.012, H * 0.6, d * 0.8, 0); B.at();
      return true;
    }
    default: return false;
  }
}

// ---------------------------------------------------------------- what goes with them and stands still, in the world's frame
/** B, the level's features, the course, D; from / to: which stretch of the way */
export function buildExtras(B, level, course, D, s0, s1) {
  const f = level.features, cols = level.colliders, on = (s) => s >= s0 && s < s1, sAt = (x, z) => course.project(x, z).s, U = Math.PI / 2;
  void U;
  const legs = (x, y, z, F, q = 0.2, col = '#8f99a4') => { if (y - F > 0.1) { B.base(x, 0, z).p(0, col, 0.4, 0.7).at(0, (y + F) / 2, 0).box(q, y - F, q, 0); B.at(0, F + 0.08, 0).box(q * 4, 0.16, q * 4, 0.02); } };
  // rails under what rides from one step to the next
  const rail = (ax, ay, az, bx, by, bz, wide, col) => {
    const l = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az), n = Math.max(2, Math.round(l / 3.4)), pit = -Math.atan2(by - ay, l), L2 = Math.hypot(l, by - ay);
    B.base((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, yaw).p(0, col, 0.4, 0.5);
    for (const s of [-1, 1]) B.at(s * wide, -0.1, 0, 0, pit).box(0.14, 0.2, L2 + 1.6, 0);
    if (D) { B.p(0, '#5a626c', 0.5, 0.6); for (let k = 0; k <= n * 2; k++) { const e = k / (n * 2); B.at(0, (by - ay) * (e - 0.5) - 0.16, l * (e - 0.5)).box(wide * 2.2, 0.08, 0.16, 0); } }
    for (let k = 0; k <= n; k += 1) { const e = k / n, x = ax + (bx - ax) * e, z = az + (bz - az) * e; legs(x, ay + (by - ay) * e - 0.18, z, course.W(sAt(x, z)), 0.18); }
  };
  for (const q of f.ferries) if (q.zone !== ROOF && on(cols[q.id].s)) rail(q.ax, q.ay - 0.3 - 1.62, q.az, q.bx, q.by - 0.3 - 1.62, q.bz, 0.62, TRIM[q.zone]);
  for (const c of level.dynamic) if (c.kind === 'mover' && c.type !== 'ferry' && !c.still && on(c.s)) rail(c.ax, c.ay - c.hy - (c.type === 'skate' ? 0.32 : c.type === 'jack' ? 0.27 : 0), c.az, c.bx, c.by - c.hy - (c.type === 'skate' ? 0.32 : c.type === 'jack' ? 0.27 : 0), c.bz, 0.4, TRIM[c.zone]);
  // what comes and goes is thrown onto the air by a lamp on a post under it
  for (const c of level.dynamic) if (c.type === 'barc' && on(c.s)) {
    const y = c.y - c.hy - 0.55; legs(c.x, y, c.z, c.foot, 0.24, '#d8dee4'); B.base(c.x, y, c.z).at().p(0, '#2b3038', 0.35, 0.3).cyl(0.34, 0.5, 0.4, 0.05, D ? 14 : 8, { y: 0.2 }); B.p(0, '#ff4a5a', 0.4, 0, 3).disc(0.4, 0.405, D ? 14 : 8);
  }
  // the masts of the lifts
  for (const e of f.elevs) if (on(cols[e.id].s)) {
    const F = course.W(sAt(e.x, e.z)), top = e.y1 + (e.big ? 6 : 2.8), yaw = Math.atan2(e.ux, e.uz), x = e.h + 0.2;
    if (e.zone === SWEETS) continue;
    B.base(e.x, 0, e.z, yaw).p(0, e.zone === STORE ? '#f2b01c' : e.zone === FROZEN ? '#dff0f8' : '#d8dee4', 0.4, 0.5);
    for (const s of [-1, 1]) { B.at(s * x, (F + top) / 2, 0).box(0.24, top - F, 0.36, 0); if (D) { B.p(0, '#5a626c', 0.5, 0.6); for (let y = F + 1; y < top - 0.5; y += 1.1) B.at(s * (x - 0.13), y, 0).box(0.04, 0.5, 0.2, 0); B.p(0, e.zone === STORE ? '#f2b01c' : '#d8dee4', 0.4, 0.5); } }
    B.at(0, top - 0.15, 0).box(x * 2 + 0.5, 0.3, 0.5, 0.03); B.at(0, F + 0.1, 0).box(x * 2 + 0.9, 0.2, 2.2, 0.04);
    if (e.zone === STORE && !e.big) { // a fork truck holds it: its body behind the mast, to the side of the way
      B.p(0, '#f2a01c', 0.35, 0.2).at(0, F + 1.0, -1.1).box(1.9, 1.2, 1.6, 0.12); B.p(0, '#20242a', 0.7); for (const a of [-1, 1]) for (const b of [-0.5, -1.7]) B.at(a * 0.95, F + 0.42, b, 0, 0, Math.PI / 2).cyl(0.42, 0.42, 0.3, 0.05, D ? 16 : 8);
    }
    if (e.big) { // the shaft up through the roof
      B.p(0, '#6f7a86', 0.45, 0.6); for (let y = F + 5; y < top - 2; y += 5) for (const s of [-1, 1]) B.at(s * x, y, 0).box(0.3, 0.3, 4.6, 0); for (const s of [-1, 1]) for (const b of [-1, 1]) B.at(s * x, (F + top) / 2, b * 2.2).box(0.2, top - F, 0.2, 0);
      B.p(0, '#ffb52c', 0.4, 0, 2.4).at(0, top + 0.1, 0).box(0.6, 0.2, 0.6, 0.05);
    }
  }
  // the lines of plates: a belt on legs, a drum at either end where they come up and go under
  for (const l of f.lines) { const mid = sAt((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2); if (!on(mid)) continue;
    const yaw = Math.atan2(l.ux, l.uz), y = l.top - 1.32, F = course.W(mid), Le = l.L;
    B.base((l.x0 + l.x1) / 2, y, (l.z0 + l.z1) / 2, yaw).p(0, '#e4e9ee', 0.35, 0.4).at(0, -0.12, 0).box(1.5, 0.3, Le - 2.2, 0.04); B.p(L.belt, '#ffffff', 0.7).at(0, 0.035, 0); B.quad([0.6, 0, -Le / 2 + 1.1], [-0.6, 0, -Le / 2 + 1.1], [-0.6, 0, Le / 2 - 1.1], [0.6, 0, Le / 2 - 1.1], [0, 0, 1, Le / 1.6]);
    for (const s of [-1, 1]) { B.p(0, TRIM[l.zone], 0.35).at(0, 0, s * Le / 2).cyl(1.42, 1.42, 1.3, 0.06, D ? 26 : 12, { y: -0.62, ri: 1.24 }); B.p(0, '#14171b', 0.8).disc(1.26, -0.02, D ? 26 : 12, 1); B.p(0, '#8f99a4', 0.4, 0.7).cyl(0.4, 0.5, Math.max(0.1, y - 1.2 - F), 0, 10, { y: (F - y - 1.24) / 2 }); }
    for (let k = 1; k < 4; k++) { const e = k / 4, x = l.x0 + (l.x1 - l.x0) * e, z = l.z0 + (l.z1 - l.z0) * e; legs(x, y - 0.27, z, course.W(sAt(x, z)), 0.2); } }
  // the moving stairs: sides of (opaque) glass, a black handrail, the works underneath
  for (const e of f.stairs) { const low = cols[e.low], high = cols[e.high]; if (!on(low.s)) continue;
    const run = e.Lx, fl = e.fl, P = (u) => [e.ax + e.ux * u, e.az + e.uz * u], yOf = (u) => e.y0 + e.H * Math.max(0, Math.min(1, (u - fl) / (run - 2 * fl)));
    const X = e.hx + 0.1, pts = [0, fl, run - fl, run]; B.base(e.ax, 0, e.az, Math.atan2(e.ux, e.uz)).at();
    for (const s of [-1, 1]) for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { const a = pts[k], b = pts[k + 1], x = s * X + side * 0.07, ya = yOf(a), yb = yOf(b), Q = (h0, h1, col, ro, me, o = 0) => { B.p(0, col, ro, me); const A = [x + side * o, ya + h0, a], C = [x + side * o, yb + h0, b], E = [x + side * o, yb + h1, b], G = [x + side * o, ya + h1, a]; if (side > 0) B.quad(C, A, G, E); else B.quad(A, C, E, G); };
      Q(-0.95, 0.06, '#c8d0d8', 0.3, 0.85); Q(0.06, 0.9, '#a9d3e0', 0.08, 0.1); if (side === s) Q(-2.2, -0.95, '#eef2f6', 0.4, 0.2, 0.14); }
    for (const s of [-1, 1]) { B.p(0, '#15181c', 0.5); B.tube([[s * X, e.y0 + 0.35, -0.55], [s * X, e.y0 + 0.95, -0.35], [s * X, e.y0 + 0.97, fl], [s * X, e.y0 + e.H + 0.97, run - fl], [s * X, e.y0 + e.H + 0.95, run + 0.35], [s * X, e.y0 + e.H + 0.35, run + 0.55]], 0.1, D ? 7 : 4); B.p(0, '#8fe8ff', 0.4, 0, 2.2); rod(B, [s * (X - 0.09), e.y0 + 0.06, fl], [s * (X - 0.09), e.y0 + e.H + 0.06, run - fl], 0.03, 4); }
    B.p(0, '#8f99a4', 0.45, 0.6); { const a = [0, e.y0 - 0.95, 0], n = B.n; void a; for (const u of pts) for (const s of [-1, 1]) B.v(s * (X + 0.2), yOf(u) - 2.2, u, 0, -1, 0, 0, 0); for (let k = 0; k < 3; k++) { const i = n + k * 2; B.q(i, i + 1, i + 3, i + 2); } }
    for (const u of [run * 0.3, run * 0.55, run * 0.8]) { const [x, z] = P(u), F = course.W(sAt(x, z)); legs(x, yOf(u) - 2.15, z, F, 0.5, '#d8dee4'); } }
  // behind the wheels: the legs they hang on (on the far side of the seats)
  for (const w of f.wheels) if (on(w.s)) { const F = course.W(w.s), z = 1.45, y = w.y - 0.2; B.base(w.x, 0, w.z, Math.atan2(w.ux, w.uz)).p(0, '#8f99a4', 0.4, 0.7); for (const s of [-1, 1]) { B.at(); rod(B, [0, y, z], [s * 1.5, F, z], 0.13, D ? 8 : 6); B.at(s * 1.5, F + 0.05, z).cyl(0.34, 0.3, 0.1, 0.02, D ? 12 : 7); } B.at(0, y, 1.25, 0, Math.PI / 2).cyl(0.13, 0.13, 0.75, 0.02, 9); B.at(0, y, z, 0, Math.PI / 2).cyl(0.26, 0.26, 0.36, 0.04, D ? 14 : 8); B.at(); }
  // the ropes along the bridges
  for (const b of level.bridges) if (on(cols[b.ids[0]].s)) {
    const n = b.N, col = { [LOCAL]: '#c81e2c', [SWEETS]: '#ff5a8a', [FROZEN]: '#bfe4f4', [ROOF]: '#8f99a4', [STORE]: '#f2b01c' }[b.zone] || '#c8a878', yaw = Math.atan2(b.dir.x, b.dir.z); B.base(b.sx, 0, b.sz, yaw).at();
    for (const s of [-1, 1]) { const pts = []; for (let k = 0; k <= n; k++) { const e = k / n; pts.push([s * 0.8, b.t0 + (b.t1 - b.t0) * e - b.sag * Math.sin(Math.PI * e) - 0.1, b.len * e]); } B.p(0, col, 0.8).tube(pts, 0.05, D ? 6 : 4, { open: true }); }
  }
  // what the tall boxes stand on, and what they fall onto
  for (const q of f.topples) if (on(cols[q.id].s)) { const c = cols[q.id], F0 = course.W(sAt(q.x0, q.z0)), ex = q.x0 + q.ux * q.H * 0.9, ez = q.z0 + q.uz * q.H * 0.9, F1 = course.W(sAt(ex, ez)), yaw = Math.atan2(q.ux, q.uz), y = q.y - 0.02;
    B.base(q.x0, 0, q.z0, yaw).p([L.goodsA, L.goodsB, L.goodsC][c.tint % 3], '#ffffff', 0.5).at(0, (y - 0.2 + F0) / 2, 0.92).box(3.5, y - 0.2 - F0, 1.7, 0, { t: 5 }); B.p(0, TRIM[c.zone], 0.35).at(0, y - 0.1, 0.92).box(3.7, 0.2, 1.9, 0.04);
    B.base(ex, 0, ez, yaw).p(0, '#d8dee4', 0.4, 0.4).at(0, (y - 0.2 + F1) / 2, 0).box(0.5, y - 0.2 - F1, 0.5, 0); B.p(0, TRIM[c.zone], 0.35).at(0, y - 0.1, 0).box(3.6, 0.2, 1.2, 0.04); B.at(0, F1 + 0.1, 0).box(1.6, 0.2, 1.6, 0.03); }
  // what the swings and the cables hang from
  for (const r of level.ropes) if (on(r.s)) { const y = course.ceiling(r.s); B.base(r.x, 0, r.z, Math.atan2(r.ux, r.uz)).p(0, '#5a626c', 0.45, 0.7).at(0, r.y + 0.1, 0).box(1.6, 0.18, 0.18, 0.03); if (y < 390) { B.at(); for (const s of [-1, 1]) rod(B, [s * 0.7, r.y + 0.1, 0], [s * 0.7, y, 0], 0.04, 4); } }
  for (const z of level.zips) { const s = (z.s0 + z.s1) / 2; if (!on(s)) continue;
    for (const [x, y, zz, k, sS] of [[z.ax, z.ay, z.az, -1, z.s0], [z.bx, z.by, z.bz, 1, z.s1]]) { const px = x + z.ux * 0.8 * k, pz = zz + z.uz * 0.8 * k, top = course.ceiling(sS), yaw = Math.atan2(z.ux, z.uz), F = course.W(sS); B.base(px, 0, pz, yaw).p(0, '#5a626c', 0.45, 0.7).at(0, y + 0.55, 0).box(0.5, 0.2, 0.3, 0.03); B.at();
      if (top < 390) { for (const e of [-1, 1]) rod(B, [e * 0.18, y + 0.6, 0], [e * 1.6, top, 0], 0.045, 4); } else { const X = 2.6; B.p(0, '#d8dee4', 0.4, 0.6).at(0, y + 0.75, 0).box(X * 2 + 0.3, 0.24, 0.3, 0.03); for (const e of [-1, 1]) legs(px + Math.cos(yaw) * e * X, y + 0.75, pz - Math.sin(yaw) * e * X, F, 0.24, '#d8dee4'); } } }
}

// ---------------------------------------------------------------- the displays on the floor beside the way
export function decorFor(B, o, D) {
  const { r, h, kind, zone: z } = o, V = Math.floor(o.v * 997), S = (q) => seg(D, q), col = TRIM[z];
  B.base(o.x, o.y, o.z, o.yaw).at().shade(1);
  const plinth = (k = 0.3) => { B.p(0, '#eef2f5', 0.4).cyl(r * 0.92, r * 0.9, k, 0.05, S(2), { y: k / 2 }); B.p(0, col, 0.4).rings([[r * 0.925, 0.05, 1, 0], [r * 0.915, k * 0.6, 1, 0]], S(2)); return k; };
  const tins = (la, q, u) => { // a pyramid of tins
    let y = plinth(), n = Math.floor((r * 0.8) / q), lv = Math.max(1, Math.min(n, Math.floor((h - 0.3) / u)));
    if (!D) { B.p(la, '#ffffff', 0.4).cyl(r * 0.82, Math.max(0.5, r * 0.82 - lv * q * 0.9), lv * u, 0, 10, { y: y + (lv * u) / 2, nu: 4, v1: lv / 2 }); return; }
    for (let k = 0; k < lv; k++, y += u) { const m = Math.max(1, n - k), R = (m - 0.55) * q * 1.02, cnt = m === 1 ? 1 : Math.floor((TAU * R) / (2.06 * q)); for (let j = 0; j < cnt; j++) { const a = (j / cnt) * TAU + k * 0.4, x = cnt === 1 ? 0 : Math.cos(a) * R, zz = cnt === 1 ? 0 : Math.sin(a) * R; B.at(x, y + u / 2, zz, -a + Math.PI / 2); const f = cell((V + j * 3 + k) % 16), n0 = B.n; B.p(0, '#d8dee4', 0.3, 0.8).cyl(q * 0.96, q * 0.96, u * 0.98, 0.03, 9, { noB: true }); B.p(la, '#ffffff', 0.35); void n0; const K = 5, a0 = B.n; for (let i = 0; i <= K; i++) { const e = (i / K) * Math.PI; B.v(Math.cos(e) * q * 0.975, -u * 0.4, Math.sin(e) * q * 0.975, Math.cos(e), 0, Math.sin(e), f[2] - (f[2] - f[0]) * i / K, f[1]); B.v(Math.cos(e) * q * 0.975, u * 0.4, Math.sin(e) * q * 0.975, Math.cos(e), 0, Math.sin(e), f[2] - (f[2] - f[0]) * i / K, f[3]); } for (let i = 0; i < K; i++) { const b = a0 + i * 2; B.t(b, b + 1, b + 2); B.t(b + 1, b + 3, b + 2); } } }
    B.at();
  };
  const balls = (cols, q, base = true) => { // a heap of round things
    const y0 = base ? Math.min(h * 0.45, 1.6) : 0.2; if (base) { B.p(L.planks, '#d8a86c', 0.7).cyl(r * 0.86, r * 0.92, y0, 0.05, S(2), { y: y0 / 2, nu: 6, v1: y0 / 2 }); } else plinth(0.2);
    if (!D) { B.p(0, cols[0], 0.4).at(0, y0, 0).ball(r * 0.84, Math.max(q, h - y0) * 0.8, r * 0.84, 10, 4, { a0: 0 }); B.at(); return; }
    let y = y0 + q * 0.6, R = r * 0.86 - q; for (let k = 0; R > -q && y < h - q * 0.4; k++, y += q * 1.35, R -= q * 1.05) { const e = Math.max(0, R), n = e < q ? 1 : Math.floor((TAU * e) / (2.02 * q)); for (let j = 0; j < n; j++) { const a = (j / n) * TAU + k; B.p(0, pick(cols, V + j * 5 + k), 0.28).at(Math.cos(a) * e, y, Math.sin(a) * e).ball(q, q * 0.94, q, 9, 6); } if (e > q * 2.2) { B.p(0, cols[0], 0.5).shade(0.6).at(0, y - q * 0.3, 0).cyl(e, e * 0.8, q, 0, 12, { noB: true }); B.shade(1); } } B.at();
  };
  const board = () => { // a poster on a stand, both sides
    const W2 = Math.min(r * 0.8, (h - 0.7) / 2.1), y = Math.max(0.45 + W2 * 1.06, h * 0.62), q = V % 4, f = [(q % 2) / 2, q < 2 ? 0.5 : 0, (q % 2) / 2 + 0.5, q < 2 ? 1 : 0.5]; plinth(0.25); B.p(...STEEL); for (const s of [-1, 1]) B.at(s * W2 * 0.8, (y + 0.2) / 2, 0).box(0.14, y, 0.14, 0); B.p(0, '#ffffff', 0.4).at(0, y, 0).box(W2 * 2.1, W2 * 2.1, 0.24, 0.05); B.p(L.poster, '#ffffff', 0.4, 0, 0.25); for (const s of [0, Math.PI]) B.at(0, y, 0, s).quad([-W2, -W2, 0.13], [W2, -W2, 0.13], [W2, W2, 0.13], [-W2, W2, 0.13], f); B.at();
  };
  const boxes = (la, cols, u) => { // boxes piled up, each layer a little turned
    let y = plinth(0.25), n = Math.max(1, Math.round((h - 0.25) / u)); for (let k = 0; k < n; k++) { const e = (h - 0.25) / n, q = r * (1.2 - 0.32 * (k / n)); B.at(0, y + e / 2, 0, ((V + k * 5) % 7 - 3) * 0.06).p(la, pick(cols, V + k), 0.6).box(q, e * 0.98, q, D ? 0.05 : 0, { t: la === L.cardboard ? undefined : 4, f: la === L.cardboard ? [0, 0, 1, 1] : undefined }); y += e; } B.at();
  };
  const plant = (pot, big) => { const ph = Math.min(1.7, h * 0.35); B.p(0, pot, 0.6).cyl(r * 0.42, r * 0.56, ph, 0.08, S(1.4), { y: ph / 2, cap: cap(L.soil, '#ffffff', 0.95, 0, { t: 1.6 }) }); const n = D ? 9 : 4; B.p(0, '#7a5630', 0.8); rod(B, [0, ph - 0.1, 0], [0, h * 0.62, 0], 0.14, 6); for (let k = 0; k < n; k++) { const a = k * 2.4, e = k / n, q = r * (big ? 0.5 : 0.36); B.p(L.greens, pick(['#ffffff', '#e4ffd0', '#cfe8b8'], k), 0.8).at(Math.cos(a) * r * 0.4 * (1 - e * 0.5), h * (0.5 + 0.36 * e), Math.sin(a) * r * 0.4 * (1 - e * 0.5)).ball(q, q * 0.8, q, D ? 10 : 7, D ? 6 : 4, { nu: 2 }); } B.at(); };
  const jars = (cols, la, u, q) => { // big ones in a ring round a taller one
    plinth(0.25); const n = D ? 6 : 4, one = (x, zz, hh, qq, k) => { B.at(x, 0.25, zz); B.p(0, pick(cols, V + k), 0.1, 0.1).lathe([[qq * 0.85, 0], [qq, 0.16], [qq, hh * 0.66], [qq * 0.72, hh * 0.86], [qq * 0.72, hh * 0.9]], S(qq)); B.p(la, '#ffffff', 0.7).cyl(qq * 0.8, qq * 0.8, hh * 0.12, 0.04, S(qq), { y: hh * 0.94, nu: 2, v1: 0.2, cap: cap(la, '#ffffff', 0.7, 0, { t: 1.2 }) }); }; one(0, 0, h - 0.25, q * 1.15, 0); for (let k = 0; k < n; k++) { const a = (k / n) * TAU; one(Math.cos(a) * (r * 0.86 - q), Math.sin(a) * (r * 0.86 - q), Math.min(u, h * 0.6), q, k + 1); } B.at();
  };
  if (kind === 3) return board();
  switch (z) {
    case PARK: if (kind < 2) return plant('#c8ccd0', true); if (kind === 2) { B.p(0, '#2b2f36', 0.8).at(0, 0.15, 0).box(r * 1.5, 0.3, r * 1.5, 0.08); let a = 0; const f = (e) => r * 0.6 * (1 - e) + 0.18, hh = Math.min(h, r * 2.4); for (const [b, cc] of [[0.3, '#ff6a13'], [0.5, '#ffffff'], [0.7, '#ff6a13'], [0.84, '#ffffff'], [1, '#ff6a13']]) { B.at().p(0, cc, 0.5).rings([[f(a), 0.3 + hh * a, 0.95, 0.25], [f(b), 0.3 + hh * b, 0.95, 0.25]], S(1.2)); a = b; } B.disc(0.18, 0.3 + hh, 8); return undefined; } if (kind === 4) return boxes(L.cardboard, ['#ffffff', '#f0dcc0'], 1.7); { // a tower of tyres
      const n = Math.max(2, Math.round(h / 0.8)), e = h / n, q = r * 0.86; for (let k = 0; k < n; k++) { const y = e * (k + 0.5); B.p(0, '#22252a', 0.9).lathe([[q * 0.55, y - e / 2], [q * 0.9, y - e * 0.46], [q, y - e * 0.2], [q, y + e * 0.2], [q * 0.9, y + e * 0.46], [q * 0.55, y + e / 2]], S(2)); } B.p(0, '#14161a', 0.9).disc(q * 0.56, h - e * 0.3, 14); return undefined; }
    case FRUIT: return kind === 0 ? balls(['#e23a2c', '#d8c832', '#b81f2a'], 0.55) : kind === 1 ? balls(['#f28c1e', '#f59a2c'], 0.5) : kind === 2 ? balls(['#2f7d32', '#3a8f3c', '#256a2a'], 0.95, false) : kind === 4 ? balls(['#f5d033', '#f7dc50'], 0.45) : plant('#d8a86c', true);
    case BAKERY: return kind === 0 ? boxes(L.crust, ['#ffffff', '#ffdca8', '#e8b878'], 1.1) : kind === 1 ? balls(['#d9953f', '#c98035', '#e8ac58'], 0.6) : kind === 2 ? jars(['#fff6ea', '#e8b464', '#7a4628'], L.check, 2.4, 0.7) : kind === 4 ? tins(L.goodsA, 0.5, 1.1) : boxes(L.goodsA, ['#ffffff'], 1.6);
    case DAIRY: return kind === 0 ? jars(['#fdfdfb', '#f4f8fc'], L.foil, 2.8, 0.72) : kind === 1 ? boxes(L.emment, ['#ffffff', '#fff0c0'], 1.2) : kind === 2 ? tins(L.goodsB, 0.55, 1.2) : kind === 4 ? balls(['#f0b428', '#e2342c', '#f7c94a'], 0.7) : boxes(L.goodsB, ['#ffffff'], 1.7);
    case MEAT: return kind === 0 ? tins(L.goodsC, 0.6, 0.8) : kind === 1 ? boxes(L.endgrain, ['#ffffff', '#e8c498'], 1.2) : kind === 2 ? jars(['#8a2a1e', '#a83a2a'], L.check, 2.4, 0.7) : kind === 4 ? boxes(L.goodsC, ['#ffffff'], 1.5) : plant('#e8edf2', false);
    case LOCAL: return kind === 0 ? jars(['#c8281c', '#f0a21c', '#d98212'], L.check, 2.6, 0.75) : kind === 1 ? balls(['#a8502a', '#7a3a1e', '#c0703a'], 0.8) : kind === 2 ? jars(['#f0a21c', '#f7bc3a'], L.honey, 2.4, 0.7) : kind === 4 ? boxes(L.shevitsa, ['#ffffff', '#ffe9d0'], 1.4) : boxes(L.planks, ['#c08048', '#d8a068'], 1.6);
    case DRINKS: return kind === 0 ? tins(L.goodsB, 0.5, 1.2) : kind === 1 ? jars(['#2f7a3a', '#7a4a1e', '#3a8fb0', '#f28c1e'], L.cork, 3.2, 0.6) : kind === 2 ? tins(L.goodsC, 0.42, 1.0) : kind === 4 ? boxes(L.goodsB, ['#ffffff'], 1.8) : balls(['#5f3dc4', '#7a4fd0', '#4a2fa0'], 0.5);
    case SWEETS: return kind === 0 ? balls(BRIGHT, 0.6) : kind === 1 ? boxes(L.abc, ['#ffffff'], 1.9) : kind === 2 ? jars(PASTEL, L.stripes, 2.8, 0.8) : kind === 4 ? balls(PASTEL, 0.75, false) : boxes(L.choc, ['#ffffff', '#ffe0c0'], 1.1);
    case FROZEN: return kind === 0 ? boxes(L.ice, ['#dff3ff', '#c4e6fa', '#ffffff'], 1.7) : kind === 1 ? tins(L.goodsC, 0.6, 1.3) : kind === 2 ? balls(['#ffffff', '#eaf6ff'], 0.8, false) : kind === 4 ? boxes(L.goodsA, ['#e8f6ff'], 1.5) : jars(['#bfe4f8', '#dff3ff'], L.freezer, 2.6, 0.75);
    case TILLS: return kind === 0 ? tins(L.goodsA, 0.45, 0.9) : kind === 1 ? balls(BRIGHT, 0.45) : kind === 2 ? plant('#2b3038', true) : kind === 4 ? boxes(L.goodsC, ['#ffffff'], 1.2) : jars(PASTEL, L.stripes, 2.2, 0.6);
    case STORE: return kind === 1 ? boxes(L.planks, ['#e0b880', '#d8ac74'], 0.8) : kind === 5 ? tins(L.goodsC, 0.7, 1.5) : boxes(L.cardboard, ['#ffffff', '#f0dcc0', '#e0c8a4'], 1.9);
    default: return kind < 3 ? plant('#8f99a4', true) : boxes(L.plate, ['#dfe6ec', '#c8d0d8'], 1.4);
  }
}
/** a wheel with its rim and spokes, by department (in the plane one looks at from the way; it turns about z) */
export function rimFor(B, zone, R, D, hz = 0.6) {
  const q = R - 0.12, zz = hz + 0.3, S = D ? 32 : 16; B.at();   // (all of it on the far side of what one stands on)
  const col = zone === LOCAL ? [L.planks, '#a8683a', 0.65] : zone === DRINKS ? [0, '#c8a24a', 0.25, 0.9] : [0, '#d8dee4', 0.3, 0.9], arm = zone === LOCAL ? [L.planks, '#8a5226', 0.6] : [0, '#8f99a4', 0.4, 0.8];
  if (zone === SWEETS) B.p(0, '#ffffff', 0.2).at(0, 0, zz, 0, Math.PI / 2).cyl(q - 0.1, q - 0.1, 0.14, 0.04, S, { cap: cap(L.lolly, '#ffffff', 0.15) }); else {
    B.p(...col).at(0, 0, zz, 0, Math.PI / 2).ring(q, 0.11, S, 6, { nu: 8 }); B.ring(q * 0.45, 0.07, S, 5, { nu: 4 });
    if (zone === MEAT && D) for (let k = 0; k < 6; k++) { const a = (k + 0.5) * TAU / 6; B.p(L.salami, '#e88a5a', 0.4).at(Math.cos(a) * q * 0.7, Math.sin(a) * q * 0.7, zz, 0, 0, a).ball(0.5, 0.26, 0.2, 10, 6); }
  }
  for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + k * TAU / 6, c = Math.cos(a), s = Math.sin(a); B.p(...arm); if (zone !== SWEETS) B.at(c * q / 2, s * q / 2, zz + 0.02, 0, 0, a).box(q, 0.13, 0.13, 0); B.at(c * R, s * R, (zz + 0.1 - hz * 0.7) / 2, 0, Math.PI / 2).cyl(0.075, 0.075, zz + 0.1 + hz * 0.7, 0.01, D ? 9 : 6); B.at(c * (R - 0.06), s * (R - 0.06), zz, 0, Math.PI / 2).cyl(0.17, 0.17, 0.28, 0.03, D ? 12 : 7); }
  B.p(...arm).at(0, 0, zz, 0, Math.PI / 2).cyl(0.36, 0.36, 0.34, 0.04, D ? 16 : 8); B.at();
}
/** a string to swing on, hanging down from 0, L long */
export function ropeFor(B, zone, len, D) {
  B.at(); const n = Math.max(3, Math.round(len / 0.85)), S = D ? 9 : 6;
  if (zone === MEAT) { for (let k = 0; k < n; k++) { const y = -(k + 0.5) * len / n, h = len / n; B.p(L.salami, k % 2 ? '#d8604a' : '#c84a3a', 0.35).at(k % 2 ? 0.02 : -0.02, y, 0).ball(0.11, h * 0.52, 0.11, S, 6); } B.p(0, '#f3e8d2', 0.9).at(0, -len / 2, 0).cyl(0.03, 0.03, len, 0, 5); } else if (zone === LOCAL) { B.p(0, '#c8a878', 0.9).at(0, -len / 2, 0).cyl(0.045, 0.045, len, 0, 6); for (let k = 0; k < n * 2; k++) { const y = -(k + 0.6) * len / (n * 2), a = k * 2.4; B.p(0, k % 3 ? '#c8281c' : '#a81c14', 0.3).at(Math.cos(a) * 0.075, y, Math.sin(a) * 0.075, 0, Math.sin(a) * 0.3, Math.cos(a) * 0.3).ball(0.055, 0.2, 0.055, 7, 5); } } else if (zone === SWEETS) { const pts = (o) => Array.from({ length: n * 3 + 1 }, (_, k) => { const y = -(k / (n * 3)) * len, a = y * 4 + o; return [Math.cos(a) * 0.055, y, Math.sin(a) * 0.055]; }); B.p(0, '#ff3a5e', 0.2).tube(pts(0), 0.065, S - 2); B.p(0, '#ffffff', 0.25).tube(pts(Math.PI), 0.065, S - 2); } else if (zone === STORE) { for (let k = 0, m = Math.round(len / 0.21); k < m; k++) B.p(0, '#8f99a4', 0.35, 0.9).at(0, -(k + 0.5) * len / m, 0, k % 2 ? Math.PI / 2 : 0, Math.PI / 2).ring(0.095, 0.03, 9, 5); B.p(0, '#f2b01c', 0.4, 0.5).at(0, -len + 0.02, 0, 0, Math.PI / 2).ring(0.11, 0.035, 12, 6); } else { // bunches of bananas down a green stalk
    B.p(0, '#5f8f3a', 0.7).at(0, -len / 2, 0).cyl(0.06, 0.06, len, 0, 7); for (let k = 1; k < n; k++) for (let j = 0; j < (D ? 5 : 3); j++) { const a = j * TAU / 5 + k, y = -k * len / n; B.p(0, pick(['#ffdf4a', '#f7d030', '#e8d84a'], k + j), 0.4).at(0, y, 0, a).tube([[0, 0.1, 0.03], [0, 0.03, 0.09], [0, -0.13, 0.12], [0, -0.3, 0.09]], (e) => 0.045 * (1 - Math.abs(e - 0.5) * 0.7), 6); } }
  B.at();
}
export { GOLD };
