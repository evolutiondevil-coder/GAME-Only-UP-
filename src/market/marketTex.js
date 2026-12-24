// THE SUPERMARKET: every picture of it, drawn here once at the start and kept
// in ONE texture of many layers, so that all the goods, shelves and steps can be
// drawn with one material: cut fruit, crusts, cheeses, labels (names made up
// for this game), signs, embroidery, belts, barcodes. The fourth channel of a
// layer says how much relief its picture has.
import * as THREE from 'three';
import { mulberry32 } from '../rng.js';

const TAU = Math.PI * 2;
const NAMES = ['white', 'orange', 'lemon', 'grapefruit', 'lime', 'melon', 'kiwi', 'pine', 'cuke', 'tomato', 'wicker', 'planks', 'crust', 'crumb', 'cookie', 'waffle',
  'glaze', 'tart', 'gouda', 'emment', 'foil', 'eggs', 'salami', 'ham', 'endgrain', 'fish', 'shevitsa', 'rug', 'roses', 'beans', 'honey', 'cardboard',
  'choc', 'lolly', 'stripes', 'ice', 'pizza', 'barcode', 'belt', 'coin', 'note', 'receipt', 'asphalt', 'plate', 'grille', 'goodsA', 'goodsB', 'goodsC',
  'signs1', 'signs2', 'signs3', 'tags', 'soil', 'cork', 'screen', 'abc', 'check', 'tiles', 'sesame', 'letters', 'windows', 'greens', 'freezer', 'poster', 'facade'];
export const L = Object.fromEntries(NAMES.map((n, i) => [n, i]));
export const LAYERS = NAMES.length;
// how strong the relief of a layer is (0..1)
const BUMP = { wicker: 0.9, planks: 0.35, crust: 0.7, crumb: 0.6, cookie: 0.8, waffle: 1, glaze: 0.2, tart: 0.7, emment: 0.4, eggs: 0.8, endgrain: 0.3, fish: 0.5, rug: 0.35, shevitsa: 0.3, roses: 0.7, beans: 0.9, honey: 0.6, cardboard: 0.25,
  choc: 0.8, ice: 0.3, pizza: 0.5, belt: 0.5, coin: 0.7, asphalt: 0.6, plate: 0.6, grille: 0.7, soil: 0.8, cork: 0.5, tiles: 0.35, sesame: 0.6, greens: 0.7, pine: 0.4, orange: 0.25, lemon: 0.25, lime: 0.25, grapefruit: 0.25, salami: 0.25, gouda: 0.3, stripes: 0.1 };

// the names on the packs and the signs of the departments (Bulgarian, with English under them)
const BRANDS = ['ЗУМБО', 'Лапко', 'НЯМБИ', 'Хрупчо', 'БОМБУ', 'Мацаро', 'ТЪРПО', 'Шушко', 'КЛИМБО', 'Плюмчо', 'ВИХРУ', 'Буцко', 'ЩРАКО', 'Мърчо', 'ДЖУБИ', 'Пъфко'];
const GOODS = ['БИСКВИТИ', 'мюсли', 'ЧАЙ', 'ориз', 'паста', 'КАФЕ', 'СОЛЕТИ', 'какао', 'вафли', 'ЧИПС', 'брашно', 'захар', 'ЯДКИ', 'леща', 'юфка', 'СУПА'];
const DRINK = ['лимонада', 'СОК', 'айрян', 'БОЗА', 'вода', 'сироп', 'ЛЮТЕНИЦА', 'мед', 'сладко', 'туршия', 'олио', 'кетчуп', 'вишна', 'малина', 'МЛЯКО', 'квас'];
const SIGNS = [['ДОБРЕ ДОШЛИ', 'WELCOME'], ['ПЛОДОВЕ И ЗЕЛЕНЧУЦИ', 'FRUIT & VEGETABLES'], ['ПЕКАРНА', 'BAKERY'], ['МЛЯКО И СИРЕНА', 'MILK & CHEESE'], ['МЕСО И РИБА', 'MEAT & FISH'], ['ОТ НАШИЯ КРАЙ', 'LOCAL FLAVOURS'],
  ['НАПИТКИ', 'DRINKS'], ['СЛАДКИШИ И ИГРАЧКИ', 'SWEETS & TOYS'], ['ЗАМРАЗЕНИ', 'FROZEN'], ['КАСИ', 'CHECKOUT'], ['СКЛАД', 'STORE ROOM'], ['ПОКРИВ', 'ROOF']];
export const SIGN_C = ['#1f7ae0', '#2f9e44', '#d9822b', '#2b8fd6', '#c92a2a', '#b5305c', '#5f3dc4', '#e64980', '#1098ad', '#0ca678', '#495057', '#364fc7'];
const FONT = (px, w = 900) => `${w} ${px}px system-ui, Roboto, "Segoe UI", Arial, sans-serif`;

function painters(rnd) {
  const rr = (a, b) => a + (b - a) * rnd();
  const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, 512, 512); };
  const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const oval = (g, x, y, a, b, t, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, t, 0, TAU); g.fill(); };
  // (drawn again across the edges: the picture repeats without a seam)
  const wrap = (x, y, r, fn) => { for (const a of [-512, 0, 512]) for (const b of [-512, 0, 512]) if (x + a > -r && x + a < 512 + r && y + b > -r && y + b < 512 + r) fn(x + a, y + b); };
  const speck = (g, n, r0, r1, cols, al = 1) => { g.globalAlpha = al; for (let i = 0; i < n; i++) { const r = rr(r0, r1), c = cols[Math.floor(rnd() * cols.length)]; wrap(rnd() * 512, rnd() * 512, r, (x, y) => dot(g, x, y, r, c)); } g.globalAlpha = 1; };
  const ring = (g, r, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(256, 256, r, 0, TAU); g.stroke(); };
  const text = (g, s, x, y, px, c, o = {}) => { g.font = FONT(px, o.w); g.textAlign = o.al || 'center'; g.textBaseline = 'middle'; g.fillStyle = c; if (o.max) { const m = g.measureText(s).width; if (m > o.max) g.font = FONT(px * o.max / m, o.w); } if (o.line) { g.strokeStyle = o.line; g.lineWidth = o.lw || px * 0.14; g.lineJoin = 'round'; g.strokeText(s, x, y); } g.fillText(s, x, y); };
  const round = (g, x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const radial = (g, r0, r1, stops) => { const q = g.createRadialGradient(256, 256, r0, 256, 256, r1); stops.forEach(([t, c]) => q.addColorStop(t, c)); return q; };

  // a citrus cut across: rind, pith, ten segments with their little sacs
  const citrus = (rind, pith, flesh, light) => (g) => {
    fill(g, rind); dot(g, 256, 256, 243, pith);
    const n = 10;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + 0.1, h = TAU / n / 2 - 0.035, R = 218;
      g.save(); g.beginPath();
      g.moveTo(256 + Math.cos(a) * 26, 256 + Math.sin(a) * 26);
      g.lineTo(256 + Math.cos(a - h) * (R - 14), 256 + Math.sin(a - h) * (R - 14)); g.arc(256, 256, R, a - h + 0.05, a + h - 0.05); g.lineTo(256 + Math.cos(a + h) * (R - 14), 256 + Math.sin(a + h) * (R - 14)); g.closePath();
      g.fillStyle = flesh; g.fill(); g.clip();
      for (let i = 0; i < 46; i++) { const e = a + (rnd() - 0.5) * 2 * h, q = 30 + Math.sqrt(rnd()) * 180, l = rr(16, 42); oval(g, 256 + Math.cos(e) * q, 256 + Math.sin(e) * q, l, rr(3, 7), e, rnd() < 0.55 ? light : flesh); }
      g.restore();
    }
    dot(g, 256, 256, 15, pith);
  };
  const seeds = (g, n, r0, r1, a, b, c, shine) => { for (let i = 0; i < n; i++) { const e = (i / n) * TAU + rr(-0.06, 0.06), r = rr(r0, r1), x = 256 + Math.cos(e) * r, y = 256 + Math.sin(e) * r; oval(g, x, y, a, b, e, c); if (shine) oval(g, x - 2, y - 2, a * 0.35, b * 0.3, e, shine); } };
  // four by four packs, each with a name, a picture and a band
  const pack = (g, names, kind) => {
    const HUE = [4, 205, 130, 42, 275, 18, 168, 340, 220, 95, 28, 190, 312, 55, 0, 148];
    for (let k = 0; k < 16; k++) {
      const x = (k % 4) * 128, y = Math.floor(k / 4) * 128, h = HUE[(k * 5 + kind * 3) % 16], dark = (k * 7 + kind) % 5 === 0, A = `hsl(${h} 74% ${dark ? 26 : 46}%)`, B = `hsl(${h} 80% ${dark ? 60 : 88}%)`, C = `hsl(${(h + 42) % 360} 88% 56%)`;
      g.save(); g.beginPath(); g.rect(x, y, 128, 128); g.clip();
      g.fillStyle = A; g.fillRect(x, y, 128, 128);
      const m = (k + kind) % 4;
      if (m === 0) { g.fillStyle = B; g.beginPath(); g.moveTo(x, y + 74); g.quadraticCurveTo(x + 64, y + 46, x + 128, y + 80); g.lineTo(x + 128, y + 128); g.lineTo(x, y + 128); g.fill(); }
      else if (m === 1) { dot(g, x + 64, y + 88, 46, B); }
      else if (m === 2) { g.fillStyle = B; g.fillRect(x, y + 62, 128, 66); g.fillStyle = C; g.fillRect(x, y + 58, 128, 6); }
      else for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? A : `hsl(${h} 70% ${dark ? 34 : 56}%)`; g.fillRect(x + i * 15, y + 56, 15, 72); }
      // the picture on it
      const cx = x + 64, cy = y + 90, q = (k * 3 + kind) % 6;
      if (q === 0) for (let i = 0; i < 5; i++) dot(g, cx - 28 + i * 14, cy + (i % 2 ? 8 : -4), 12, i % 2 ? C : `hsl(${(h + 20) % 360} 70% 44%)`);
      else if (q === 1) { oval(g, cx, cy, 34, 20, -0.3, C); oval(g, cx - 8, cy - 5, 14, 6, -0.3, '#ffffffaa'); }
      else if (q === 2) { for (let i = 0; i < 6; i++) oval(g, cx + Math.cos(i) * 18, cy + Math.sin(i) * 14, 17, 8, i, i % 2 ? C : '#fff4d8'); }
      else if (q === 3) { round(g, cx - 24, cy - 18, 48, 36, 10, C); round(g, cx - 14, cy - 10, 28, 8, 4, '#ffffffbb'); }
      else if (q === 4) { g.fillStyle = C; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 27, e = (i / 10) * TAU - 1.57; g.lineTo(cx + Math.cos(e) * r, cy + Math.sin(e) * r); } g.fill(); }
      else { oval(g, cx, cy + 4, 30, 15, 0, '#fffdf4'); oval(g, cx, cy, 24, 10, 0, C); }
      text(g, BRANDS[(k + kind * 5) % 16], cx, y + 24, 30, '#ffffff', { max: 112, line: dark ? null : `hsl(${h} 80% 24%)`, lw: 5 });
      text(g, names[k], cx, y + 48, 16, dark ? B : '#ffffff', { max: 110, w: 800 });
      g.restore();
    }
  };
  const sign = (n) => (g) => { fill(g, '#ffffff'); for (let i = 0; i < 4; i++) { const k = n * 4 + i, y = i * 128, [a, b] = SIGNS[k]; const gr = g.createLinearGradient(0, y, 0, y + 128); gr.addColorStop(0, SIGN_C[k]); gr.addColorStop(1, `color-mix(in srgb, ${SIGN_C[k]} 72%, black)`); g.fillStyle = SIGN_C[k]; g.fillRect(0, y, 512, 128); try { g.fillStyle = gr; g.fillRect(0, y, 512, 128); } catch { /* (an old browser: the plain colour) */ } g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(0, y + 5, 512, 4); g.fillRect(0, y + 119, 512, 4); text(g, a, 256, y + 51, 62, '#ffffff', { max: 484 }); text(g, b, 256, y + 95, 27, 'rgba(255,255,255,0.88)', { max: 440, w: 700 }); } };

  return {
    white: (g) => fill(g, '#ffffff'),
    orange: citrus('#f08a1c', '#ffe9c4', '#f79a22', '#ffbf57'), lemon: citrus('#f3cf2a', '#fff8d6', '#f7de57', '#fff0a0'),
    grapefruit: citrus('#ee9a3a', '#ffe6d2', '#e8565a', '#f98f86'), lime: citrus('#5fa52c', '#f0fad6', '#a8d65a', '#d3ef98'),
    melon: (g) => {
      fill(g, '#2f7d32'); dot(g, 256, 256, 246, '#cfe8b4'); dot(g, 256, 256, 232, '#f6f3da');
      g.fillStyle = radial(g, 20, 224, [[0, '#ff6b62'], [0.75, '#ef4447'], [1, '#f58a80']]); g.beginPath(); g.arc(256, 256, 224, 0, TAU); g.fill();
      for (let i = 0; i < 60; i++) { const e = rnd() * TAU, r = Math.sqrt(rnd()) * 210; oval(g, 256 + Math.cos(e) * r, 256 + Math.sin(e) * r, rr(10, 30), rr(2, 5), e, 'rgba(255,170,160,0.35)'); }
      seeds(g, 16, 96, 120, 11, 6, '#2a1712', '#8a6a5a'); seeds(g, 23, 160, 186, 11, 6, '#2a1712', '#8a6a5a');
    },
    kiwi: (g) => {
      fill(g, '#7a5a34'); dot(g, 256, 256, 246, '#9bcf3a'); g.fillStyle = radial(g, 40, 246, [[0, '#d8ee94'], [0.35, '#a6d548'], [1, '#7dba2a']]); g.beginPath(); g.arc(256, 256, 244, 0, TAU); g.fill();
      for (let i = 0; i < 70; i++) { const e = (i / 70) * TAU; oval(g, 256 + Math.cos(e) * 150, 256 + Math.sin(e) * 150, 92, 2.6, e, 'rgba(226,244,170,0.6)'); }
      seeds(g, 34, 92, 112, 9, 4.6, '#20160e', '#6a5a48'); seeds(g, 30, 116, 134, 8, 4, '#20160e'); oval(g, 256, 256, 58, 46, 0.4, '#f2f6d8');
    },
    pine: (g) => {
      fill(g, '#a8741e'); dot(g, 256, 256, 238, '#f2c233'); g.fillStyle = radial(g, 30, 236, [[0, '#fbe58a'], [1, '#f0bb2a']]); g.beginPath(); g.arc(256, 256, 234, 0, TAU); g.fill();
      for (let i = 0; i < 90; i++) { const e = (i / 90) * TAU + rr(-0.02, 0.02); oval(g, 256 + Math.cos(e) * 150, 256 + Math.sin(e) * 150, rr(50, 82), 2.4, e, i % 2 ? 'rgba(214,150,30,0.7)' : 'rgba(255,240,170,0.8)'); }
      for (let i = 0; i < 26; i++) { const e = (i / 26) * TAU; dot(g, 256 + Math.cos(e) * 236, 256 + Math.sin(e) * 236, 9, '#7c4f14'); } dot(g, 256, 256, 52, '#f7e39a'); ring(g, 52, 5, '#d8a63a');
    },
    cuke: (g) => { fill(g, '#2c6b2a'); dot(g, 256, 256, 238, '#cfe89a'); g.fillStyle = radial(g, 20, 220, [[0, '#eef7cc'], [1, '#c3e08a']]); g.beginPath(); g.arc(256, 256, 224, 0, TAU); g.fill(); for (let k = 0; k < 3; k++) { const e = (k / 3) * TAU + 0.5; oval(g, 256 + Math.cos(e) * 84, 256 + Math.sin(e) * 84, 78, 56, e, 'rgba(226,240,180,0.9)'); } seeds(g, 21, 84, 146, 15, 6.5, '#f7f6d8', '#ffffff'); for (let i = 0; i < 40; i++) { const e = (i / 40) * TAU; oval(g, 256 + Math.cos(e) * 246, 256 + Math.sin(e) * 246, 12, 3, e, '#5f9a3c'); } },
    tomato: (g) => {
      fill(g, '#b8281c'); dot(g, 256, 256, 240, '#e2402e'); for (let k = 0; k < 6; k++) { const e = (k / 6) * TAU, x = 256 + Math.cos(e) * 138, y = 256 + Math.sin(e) * 138; oval(g, x, y, 74, 56, e, '#a81f16'); oval(g, x, y, 64, 47, e, '#ee7a3a'); for (let i = 0; i < 9; i++) { const u = rnd() * TAU, q = rr(8, 40); oval(g, x + Math.cos(u) * q, y + Math.sin(u) * q * 0.8, 9, 5.6, u, '#f9e0a0'); } } dot(g, 256, 256, 50, '#f08a74'); for (let i = 0; i < 30; i++) { const e = rnd() * TAU; oval(g, 256 + Math.cos(e) * 222, 256 + Math.sin(e) * 222, 20, 3, e + 1.57, 'rgba(255,150,130,0.5)'); }
    },
    wicker: (g) => { fill(g, '#7a4d1e'); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 64, y = j * 64, o = (i + j) % 2; const q = o ? g.createLinearGradient(x, y, x, y + 64) : g.createLinearGradient(x, y, x + 64, y); q.addColorStop(0, '#8f5f28'); q.addColorStop(0.5, '#dba863'); q.addColorStop(1, '#8a5a26'); for (let k = 0; k < 3; k++) if (o) round(g, x + 1, y + 3 + k * 20, 62, 17, 8, q); else round(g, x + 3 + k * 20, y + 1, 17, 62, 8, q); } },
    planks: (g) => { for (let j = 0; j < 4; j++) { const y = j * 128, l = rr(60, 70); g.fillStyle = `hsl(33 46% ${l}%)`; g.fillRect(0, y, 512, 128); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(120,76,34,${rr(0.08, 0.3)})`; g.lineWidth = rr(1, 3); g.beginPath(); const q = y + rnd() * 124, a = rr(2, 7), f = Math.floor(rr(1, 4)); for (let x = 0; x <= 512; x += 16) g.lineTo(x, q + Math.sin((x / 512) * TAU * f) * a); g.stroke(); } if (rnd() < 0.7) { const x = rr(60, 450); oval(g, x, y + rr(40, 90), 13, 8, 0, 'rgba(96,56,24,0.55)'); } g.fillStyle = 'rgba(50,28,10,0.75)'; g.fillRect(0, y, 512, 4); g.fillStyle = 'rgba(255,240,210,0.35)'; g.fillRect(0, y + 4, 512, 3); } },
    crust: (g) => { fill(g, '#c98538'); speck(g, 260, 14, 46, ['#d99a48', '#b8742c', '#e0a858', '#a8641f'], 0.28); speck(g, 500, 2, 6, ['#8f5418', '#edc07a'], 0.35); for (let i = 0; i < 7; i++) { const y = i * 73 + 20; g.strokeStyle = 'rgba(246,214,150,0.75)'; g.lineWidth = rr(8, 15); g.beginPath(); g.moveTo(-20, y); g.lineTo(532, y); g.stroke(); g.strokeStyle = 'rgba(120,66,20,0.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-20, y + 9); g.lineTo(532, y + 9); g.stroke(); } },
    crumb: (g) => { fill(g, '#f3dfb4'); speck(g, 520, 3, 14, ['#e2c58c', '#fbeecb', '#d8b878'], 0.6); speck(g, 240, 2, 7, ['#c49c5a'], 0.4); },
    cookie: (g) => { fill(g, '#a8672a'); dot(g, 256, 256, 250, '#c98b45'); speck(g, 300, 5, 24, ['#d8a05a', '#b87a36', '#e0b070'], 0.4); for (let i = 0; i < 22; i++) { const e = rnd() * TAU, r = Math.sqrt(rnd()) * 206, x = 256 + Math.cos(e) * r, y = 256 + Math.sin(e) * r, a = rr(17, 32), t = rnd() * 3; oval(g, x + 2, y + 4, a, a * 0.78, t, '#7a4720'); oval(g, x, y, a * 0.93, a * 0.7, t, '#3c1f10'); oval(g, x - a * 0.25, y - a * 0.2, a * 0.35, a * 0.18, t, '#7b4a2c'); } for (let i = 0; i < 7; i++) { g.strokeStyle = 'rgba(110,62,24,0.6)'; g.lineWidth = 3; g.beginPath(); let x = rr(100, 400), y = rr(100, 400); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rr(-40, 40); y += rr(-40, 40); g.lineTo(x, y); } g.stroke(); } },
    waffle: (g) => { fill(g, '#e2a44a'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 128 + 16, y = j * 128 + 16, q = g.createLinearGradient(x, y, x + 96, y + 96); q.addColorStop(0, '#8f5316'); q.addColorStop(0.5, '#c07a26'); q.addColorStop(1, '#d9973c'); round(g, x, y, 96, 96, 12, q); } speck(g, 160, 2, 7, ['#b06a1e', '#f2c878'], 0.4); },
    glaze: (g) => { fill(g, '#ffffff'); const C = ['#e8344e', '#2f8fe0', '#f6c21c', '#33b36b', '#8a4fd0', '#ff7a1c']; for (let i = 0; i < 120; i++) { const c = C[Math.floor(rnd() * 6)], t = rnd() * 3.1; wrap(rnd() * 512, rnd() * 512, 20, (x, y) => { oval(g, x + 1.5, y + 2.5, 15, 5, t, 'rgba(60,30,40,0.25)'); oval(g, x, y, 15, 5, t, c); }); } },
    tart: (g) => { fill(g, '#d99b48'); for (let i = 0; i < 44; i++) { const e = (i / 44) * TAU; dot(g, 256 + Math.cos(e) * 240, 256 + Math.sin(e) * 240, 18, i % 2 ? '#e8b464' : '#c88636'); } dot(g, 256, 256, 218, '#fff1c8'); const put = (r, n, rad, cs) => { for (let i = 0; i < n; i++) { const e = (i / n) * TAU + r, x = 256 + Math.cos(e) * r, y = 256 + Math.sin(e) * r, c = cs[i % cs.length]; dot(g, x + 2, y + 5, rad, 'rgba(90,20,30,0.45)'); dot(g, x, y, rad, c); dot(g, x - rad * 0.3, y - rad * 0.35, rad * 0.25, 'rgba(255,255,255,0.75)'); } }; put(180, 17, 33, ['#d6203a', '#3a2f8f', '#e23650']); put(112, 10, 34, ['#3f3aa8', '#e8344e']); put(44, 4, 30, ['#7bbf3a', '#d6203a']); },
    gouda: (g) => { fill(g, '#e3a92c'); dot(g, 256, 256, 244, '#f2c24a'); speck(g, 200, 6, 26, ['#f7d06a', '#e6b038'], 0.3); ring(g, 214, 8, '#c9881c'); ring(g, 120, 6, '#c9881c'); g.save(); g.translate(256, 256); for (let k = 0; k < 16; k++) { g.save(); g.rotate((k / 16) * TAU); text(g, 'СИРЕНЕ·КАШКАВАЛ·'[k], 0, -166, 46, '#a86a12'); g.restore(); } g.restore(); text(g, '★', 256, 262, 110, '#a86a12'); },
    emment: (g) => { fill(g, '#f6d25e'); speck(g, 120, 10, 40, ['#fadd7c', '#f0c84a'], 0.4); for (let i = 0; i < 20; i++) { const r = rr(12, 46); wrap(rnd() * 512, rnd() * 512, r + 4, (x, y) => { dot(g, x, y, r, '#c9962c'); dot(g, x + r * 0.14, y + r * 0.18, r * 0.88, '#e0b040'); }); } },
    foil: (g) => { fill(g, '#dfe6ee'); g.fillStyle = radial(g, 10, 256, [[0, '#ffffff'], [0.5, '#e6edf5'], [1, '#b8c4d2']]); g.beginPath(); g.arc(256, 256, 252, 0, TAU); g.fill(); ring(g, 232, 6, '#9fb0c4'); ring(g, 206, 16, '#2b6fd0'); text(g, 'КИСЕЛО', 256, 206, 82, '#1f5fc0', { max: 340 }); text(g, 'МЛЯКО', 256, 288, 88, '#1f5fc0', { max: 340 }); text(g, 'по домашно', 256, 360, 36, '#d23a3a', { max: 250, w: 700 }); },
    eggs: (g) => { fill(g, '#8d8a86'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 128 + 64, y = j * 128 + 64; dot(g, x, y, 60, '#a9a6a1'); dot(g, x, y, 52, '#6d6a66'); const c = rnd() < 0.6 ? ['#e6b98c', '#c98f5c'] : ['#fbf3e6', '#d8cbb6'], q = g.createRadialGradient(x - 12, y - 16, 4, x, y, 50); q.addColorStop(0, '#fffaf0'); q.addColorStop(0.35, c[0]); q.addColorStop(1, c[1]); g.fillStyle = q; g.beginPath(); g.arc(x, y, 46, 0, TAU); g.fill(); } },
    salami: (g) => { fill(g, '#7d1e18'); dot(g, 256, 256, 243, '#b8372e'); for (let i = 0; i < 210; i++) { const e = rnd() * TAU, r = Math.sqrt(rnd()) * 232, a = rr(4, 17); oval(g, 256 + Math.cos(e) * r, 256 + Math.sin(e) * r, a, a * rr(0.5, 0.9), rnd() * 3, i % 5 ? '#f3d9cc' : '#8f221c'); } for (let i = 0; i < 12; i++) { const e = rnd() * TAU, r = Math.sqrt(rnd()) * 210; dot(g, 256 + Math.cos(e) * r, 256 + Math.sin(e) * r, 6, '#2a1512'); } },
    ham: (g) => { fill(g, '#b87848'); dot(g, 256, 256, 246, '#fbe6d8'); g.fillStyle = radial(g, 20, 222, [[0, '#f0938c'], [1, '#e67a78']]); g.beginPath(); g.arc(256, 256, 220, 0, TAU); g.fill(); for (let i = 0; i < 15; i++) { g.strokeStyle = 'rgba(255,226,214,0.7)'; g.lineWidth = rr(3, 9); g.beginPath(); let x = 256 + rr(-160, 160), y = 256 + rr(-160, 160); g.moveTo(x, y); g.quadraticCurveTo(x + rr(-60, 60), y + rr(-60, 60), x + rr(-90, 90), y + rr(-90, 90)); g.stroke(); } dot(g, 256, 256, 44, '#fff3e4'); ring(g, 44, 8, '#e0c0a4'); dot(g, 256, 256, 17, '#e8a898'); },
    endgrain: (g) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 128, y = j * 128; g.fillStyle = `hsl(${rr(26, 34)} ${rr(42, 54)}% ${rr(50, 66)}%)`; g.fillRect(x, y, 128, 128); g.save(); g.beginPath(); g.rect(x, y, 128, 128); g.clip(); const cx = x + rr(-60, 180), cy = y + rr(-60, 180); for (let r = 10; r < 260; r += rr(8, 14)) { g.strokeStyle = 'rgba(96,56,24,0.28)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); } g.restore(); g.strokeStyle = 'rgba(70,38,14,0.7)'; g.lineWidth = 3; g.strokeRect(x, y, 128, 128); } },
    fish: (g) => { fill(g, '#dcecf5'); for (let i = 0; i < 330; i++) { const r = rr(8, 26), c = ['#f6fcff', '#c3dcea', '#ffffff', '#b2d0e2'][i % 4], t = rnd() * 3; wrap(rnd() * 512, rnd() * 512, r * 1.5, (x, y) => { g.save(); g.translate(x, y); g.rotate(t); g.globalAlpha = 0.75; g.fillStyle = c; g.fillRect(-r, -r * 0.7, r * 2, r * 1.4); g.restore(); }); } g.globalAlpha = 1; for (let k = 0; k < 4; k++) { const y = 64 + k * 128, d = k % 2 ? 1 : -1; g.save(); g.translate(256, y); g.scale(d, 1); g.rotate(-0.08); g.fillStyle = 'rgba(60,90,110,0.35)'; g.beginPath(); g.ellipse(4, 12, 170, 40, 0, 0, TAU); g.fill(); const q = g.createLinearGradient(0, -40, 0, 40); q.addColorStop(0, '#3f6f8c'); q.addColorStop(0.45, '#9cc3d6'); q.addColorStop(1, '#f3f7f8'); g.fillStyle = q; g.beginPath(); g.moveTo(-176, 0); g.quadraticCurveTo(-60, -62, 116, -8); g.lineTo(186, -40); g.lineTo(172, 0); g.lineTo(186, 40); g.lineTo(116, 8); g.quadraticCurveTo(-60, 58, -176, 0); g.fill(); dot(g, -138, -8, 9, '#ffffff'); dot(g, -138, -8, 5, '#111820'); g.strokeStyle = 'rgba(40,70,90,0.6)'; g.lineWidth = 3; g.beginPath(); g.arc(-134, 0, 34, -0.9, 0.9); g.stroke(); g.restore(); } },
    // the embroidery of the old shirts: red, black and green stitches on white
    shevitsa: (g) => { fill(g, '#fbf6ea'); const N = 32, u = 16, P = ['................', '.......RR.......', '......RRRR......', '..K..RRKKRR..K..', '.KKKRRKGGKRRKKK.', '..KRRKGGGGKRRK..', '..RRKGGRRGGKRR..', '.RRKGGRRRRGGKRR.', '.RRKGGRRRRGGKRR.', '..RRKGGRRGGKRR..', '..KRRKGGGGKRRK..', '.KKKRRKGGKRRKKK.', '..K..RRKKRR..K..', '......RRRR......', '.......RR.......', '................'], C = { R: '#c81e2c', K: '#241a1c', G: '#2f7d3a' }; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const c = C[P[j % 16][i % 16]]; if (c) { g.fillStyle = c; g.beginPath(); const x = i * u, y = j * u; g.moveTo(x + 1, y + 1); g.lineTo(x + 15, y + 15); g.lineTo(x + 15, y + 9); g.lineTo(x + 9, y + 1); g.moveTo(x + 15, y + 1); g.lineTo(x + 1, y + 15); g.lineTo(x + 1, y + 9); g.lineTo(x + 7, y + 1); g.fillRect(x + 1.5, y + 1.5, 13, 13); } } },
    rug: (g) => { const B = ['#a81c2a', '#1f2f4a', '#e0a02c', '#a81c2a', '#2f6b46', '#efe2c2']; let y = 0, k = 0; for (const h of [120, 56, 40, 120, 56, 40, 40, 40]) { g.fillStyle = B[k % 6]; g.fillRect(0, y, 512, h); const n = h > 100 ? 4 : 8, w = 512 / n; for (let i = 0; i < n; i++) { const cx = i * w + w / 2, cy = y + h / 2; for (let q = 0; q < (h > 100 ? 3 : 1); q++) { const s = 1 - q * 0.33; g.fillStyle = B[(k + 2 + q * 3) % 6]; g.beginPath(); g.moveTo(cx - w * 0.46 * s, cy); g.lineTo(cx, cy - h * 0.44 * s); g.lineTo(cx + w * 0.46 * s, cy); g.lineTo(cx, cy + h * 0.44 * s); g.fill(); } } y += h; k++; } g.globalAlpha = 0.16; for (let i = 0; i < 512; i += 4) { g.fillStyle = i % 8 ? '#000' : '#fff'; g.fillRect(i, 0, 2, 512); g.fillRect(0, i, 512, 2); } g.globalAlpha = 1; },
    roses: (g) => { fill(g, '#7a1636'); for (let i = 0; i < 46; i++) { const r = rr(38, 62), h = rr(335, 350); wrap(rnd() * 512, rnd() * 512, r, (x, y) => { for (let k = 0; k < 7; k++) { const s = 1 - k * 0.13; oval(g, x + Math.cos(k * 2.4) * r * 0.13, y + Math.sin(k * 2.4) * r * 0.13, r * s, r * s * 0.86, k * 1.3, `hsl(${h} ${66 + k * 2}% ${46 + (k % 2 ? 14 : 0) + k * 2}%)`); } }); } },
    beans: (g) => { fill(g, '#6a4a30'); for (let i = 0; i < 420; i++) { const t = rnd() * 3.1, c = ['#f1e4cc', '#8e2a24', '#e0c8a0', '#5a2a1c', '#f7f0e0'][i % 5]; wrap(rnd() * 512, rnd() * 512, 28, (x, y) => { oval(g, x + 2, y + 4, 23, 13, t, 'rgba(40,20,10,0.5)'); oval(g, x, y, 22, 12, t, c); oval(g, x - 5, y - 4, 8, 3, t, 'rgba(255,255,255,0.4)'); }); } },
    honey: (g) => { fill(g, '#d98a12'); const w = 85.33, h = 73.9; for (let j = -1; j < 8; j++) for (let i = -1; i < 7; i++) { const x = i * w + (j % 2 ? w / 2 : 0), y = j * (512 / 7) + 20; const q = g.createRadialGradient(x - 8, y - 10, 4, x, y, 44); q.addColorStop(0, '#ffe08a'); q.addColorStop(0.6, '#f6b02a'); q.addColorStop(1, '#c9740c'); g.fillStyle = q; g.beginPath(); for (let k = 0; k < 6; k++) { const e = (k / 6) * TAU + Math.PI / 6; g.lineTo(x + Math.cos(e) * h * 0.52, y + Math.sin(e) * h * 0.52); } g.fill(); } },
    cardboard: (g) => { fill(g, '#c69a64'); for (let i = 0; i < 128; i++) { g.fillStyle = `rgba(${i % 2 ? '255,230,190' : '110,74,36'},0.12)`; g.fillRect(i * 4, 0, 2, 512); } speck(g, 500, 1, 3, ['#8f6636', '#e8c896'], 0.3); g.fillStyle = 'rgba(214,186,140,0.9)'; g.fillRect(0, 226, 512, 60); g.fillStyle = 'rgba(150,112,66,0.55)'; g.fillRect(0, 224, 512, 3); g.fillRect(0, 285, 512, 3); g.strokeStyle = '#5a3c1c'; g.lineWidth = 7; for (const x of [60, 124]) { g.beginPath(); g.moveTo(x, 470); g.lineTo(x, 392); g.moveTo(x - 20, 414); g.lineTo(x, 390); g.lineTo(x + 20, 414); g.stroke(); } g.fillStyle = '#5a3c1c'; g.fillRect(40, 476, 104, 7); text(g, 'ЧУПЛИВО', 330, 430, 54, '#5a3c1c', { max: 250 }); text(g, 'FRAGILE', 330, 474, 30, '#5a3c1c', { max: 250, w: 700 }); },
    choc: (g) => { fill(g, '#5a2f18'); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 128, y = j * 128; g.fillStyle = '#3a1c0c'; g.fillRect(x, y, 128, 128); const q = g.createLinearGradient(x, y, x + 128, y + 128); q.addColorStop(0, '#9a5e38'); q.addColorStop(0.3, '#6d3b20'); q.addColorStop(1, '#4a2411'); round(g, x + 7, y + 7, 114, 114, 14, q); round(g, x + 25, y + 25, 78, 78, 8, '#633419'); } },
    lolly: (g) => { fill(g, '#ffffff'); const C = ['#f0405e', '#ffffff', '#ffb52c', '#ffffff', '#3fb8e8', '#ffffff']; for (let k = 0; k < 12; k++) { g.fillStyle = C[k % 6]; g.beginPath(); g.moveTo(256, 256); for (let q = 0; q <= 30; q++) { const r = (q / 30) * 256, e = (k / 12) * TAU + (r / 256) * 2.4; g.lineTo(256 + Math.cos(e) * r, 256 + Math.sin(e) * r); } for (let q = 30; q >= 0; q--) { const r = (q / 30) * 256, e = ((k + 1) / 12) * TAU + (r / 256) * 2.4; g.lineTo(256 + Math.cos(e) * r, 256 + Math.sin(e) * r); } g.fill(); } ring(g, 250, 10, 'rgba(255,255,255,0.8)'); },
    stripes: (g) => { fill(g, '#ffffff'); g.fillStyle = '#d8202c'; for (let k = -1; k < 5; k++) { g.beginPath(); g.moveTo(k * 128, 0); g.lineTo(k * 128 + 64, 0); g.lineTo(k * 128 + 192, 512); g.lineTo(k * 128 + 128, 512); g.fill(); } },
    ice: (g) => { fill(g, '#cfe8f6'); speck(g, 90, 30, 90, ['#e6f5fc', '#b4d8ee', '#ffffff'], 0.35); for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = rr(1.5, 4); let x = rnd() * 512, y = rnd() * 512, a = rnd() * TAU; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { a += rr(-0.7, 0.7); x += Math.cos(a) * 40; y += Math.sin(a) * 40; g.lineTo(x, y); } g.stroke(); } speck(g, 130, 1, 4, ['#ffffff'], 0.9); },
    pizza: (g) => { fill(g, '#b8742c'); dot(g, 256, 256, 250, '#d99a4a'); dot(g, 256, 256, 218, '#c9341f'); dot(g, 256, 256, 208, '#f3c65a'); for (let i = 0; i < 70; i++) { const e = rnd() * TAU, r = Math.sqrt(rnd()) * 190; oval(g, 256 + Math.cos(e) * r, 256 + Math.sin(e) * r, rr(14, 40), rr(10, 24), rnd() * 3, ['#f9dc8a', '#eab03c', '#e2602c'][i % 3]); } for (let i = 0; i < 11; i++) { const e = i * 2.4, r = 28 + Math.sqrt(i / 11) * 160, x = 256 + Math.cos(e) * r, y = 256 + Math.sin(e) * r; dot(g, x + 2, y + 4, 34, '#7a1c14'); dot(g, x, y, 32, '#c2352a'); for (let k = 0; k < 6; k++) dot(g, x + rr(-20, 20), y + rr(-20, 20), 4, '#f0b8a4'); } for (let i = 0; i < 12; i++) { const e = rnd() * TAU, r = rr(50, 190), x = 256 + Math.cos(e) * r, y = 256 + Math.sin(e) * r; dot(g, x, y, 14, '#23221e'); dot(g, x, y, 6, '#c9341f'); oval(g, x + 40, y, 20, 9, e, '#3f8f3a'); } },
    barcode: (g) => { fill(g, '#ffffff'); let x = 24; while (x < 484) { const w = [4, 8, 12, 16][Math.floor(rnd() * 4)]; g.fillStyle = '#10141a'; g.fillRect(x, 20, w, 400); x += w + [5, 9, 13][Math.floor(rnd() * 3)]; } text(g, '3 800123 456789', 256, 462, 56, '#10141a', { max: 460, w: 700 }); },
    belt: (g) => { fill(g, '#24272c'); speck(g, 700, 1, 3, ['#30343a', '#1a1c20'], 0.7); for (let j = 0; j < 4; j++) { const y = j * 128; g.strokeStyle = '#4b515a'; g.lineWidth = 15; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(96, y + 96); g.lineTo(256, y + 30); g.lineTo(416, y + 96); g.stroke(); } g.fillStyle = '#f2b51c'; g.fillRect(10, 0, 15, 512); g.fillRect(487, 0, 15, 512); },
    coin: (g) => { fill(g, '#c9922a'); g.fillStyle = radial(g, 20, 250, [[0, '#f6d680'], [0.8, '#e2b24a'], [1, '#b87f20']]); g.beginPath(); g.arc(256, 256, 250, 0, TAU); g.fill(); ring(g, 236, 14, '#f4d88a'); for (let i = 0; i < 48; i++) { const e = (i / 48) * TAU; dot(g, 256 + Math.cos(e) * 214, 256 + Math.sin(e) * 214, 7, '#a8731c'); } text(g, '1', 236, 262, 270, '#9a6616', {}); text(g, '1', 230, 254, 270, '#fbe6a8', {}); text(g, 'ЖЕТОН', 256, 398, 46, '#9a6616', { max: 200 }); },
    note: (g) => { fill(g, '#bfe0c4'); for (let i = 0; i < 60; i++) { g.strokeStyle = 'rgba(40,110,70,0.25)'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= 512; x += 16) g.lineTo(x, i * 9 + Math.sin((x / 512) * TAU * 2 + i * 0.3) * 12); g.stroke(); } g.strokeStyle = '#2f7d4a'; g.lineWidth = 12; g.strokeRect(16, 16, 480, 480); dot(g, 256, 256, 120, '#e8f5ea'); ring(g, 120, 9, '#2f7d4a'); text(g, '100', 256, 262, 120, '#256b3e', { max: 200 }); for (const [x, y] of [[76, 72], [436, 72], [76, 440], [436, 440]]) text(g, '100', x, y, 50, '#256b3e', { max: 90 }); },
    receipt: (g) => { fill(g, '#fbfaf4'); const A = ['ДОМАТИ', 'ХЛЯБ', 'СИРЕНЕ', 'БАНИЦА', 'МЕД', 'АЙРЯН', 'ЯБЪЛКИ']; for (let i = 0; i < 9; i++) { const y = 32 + i * 57; if (i === 8) { g.fillStyle = '#30343a'; g.fillRect(30, y - 28, 452, 5); text(g, 'ОБЩО', 34, y + 4, 42, '#20242a', { al: 'left' }); text(g, '27,35', 478, y + 4, 42, '#20242a', { al: 'right' }); } else { text(g, A[i % 7], 34, y, 34, '#4a5058', { al: 'left', w: 700 }); text(g, `${1 + (i * 7) % 9},${10 + (i * 37) % 89}`, 478, y, 34, '#4a5058', { al: 'right', w: 700 }); } } },
    asphalt: (g) => { fill(g, '#5c6066'); speck(g, 2600, 1, 4, ['#74797f', '#474b50', '#8a8f94', '#3c4044'], 0.75); },
    plate: (g) => { fill(g, '#aeb5bd'); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 64 + 32, y = j * 64 + 32, t = (i + j) % 2 ? 0.785 : -0.785; oval(g, x + 1, y + 3, 24, 7, t, '#7c838c'); oval(g, x, y, 23, 6, t, '#e4e9ee'); } },
    grille: (g) => { fill(g, '#2c3036'); for (let j = 0; j < 16; j++) { g.fillStyle = '#c4cad1'; g.fillRect(0, j * 32, 512, 17); g.fillStyle = '#7f868f'; g.fillRect(0, j * 32 + 14, 512, 4); } for (const x of [0, 250, 502]) { g.fillStyle = '#d6dbe0'; g.fillRect(x, 0, 12, 512); } },
    goodsA: (g) => pack(g, GOODS, 0), goodsB: (g) => pack(g, DRINK, 1), goodsC: (g) => pack(g, GOODS.map((x, i) => (i % 2 ? DRINK[i] : x)), 2),
    signs1: sign(0), signs2: sign(1), signs3: sign(2),
    // price tags, four across and eight down
    tags: (g) => { const P = ['1,99', '0,89', '3,49', '2,20', '5,99', '0,59', '12,90', '4,30']; for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const x = i * 128, y = j * 64, red = (i * 3 + j) % 4 === 0; g.fillStyle = red ? '#e03131' : (i + j) % 3 ? '#fffdf0' : '#ffd43b'; g.fillRect(x, y, 128, 64); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3; g.strokeRect(x + 2, y + 2, 124, 60); text(g, P[(i + j * 3) % 8], x + 64, y + 27, 42, red ? '#ffffff' : '#1a1d22', { max: 108 }); g.fillStyle = red ? '#ffffffaa' : '#00000055'; g.fillRect(x + 16, y + 50, 96, 5); } },
    soil: (g) => { fill(g, '#4a2f1e'); speck(g, 700, 3, 12, ['#5f3e28', '#38220f', '#74502f', '#2c1a0e'], 0.8); speck(g, 60, 3, 6, ['#d8d0c0'], 0.8); },
    cork: (g) => { fill(g, '#d3a06a'); speck(g, 900, 2, 11, ['#b57f48', '#e2b784', '#9a6636', '#c48f58'], 0.65); speck(g, 120, 2, 6, ['#6a4020'], 0.7); },
    screen: (g) => { fill(g, '#0b2740'); round(g, 24, 24, 464, 84, 18, '#12b886'); text(g, 'САМООБСЛУЖВАНЕ', 256, 68, 44, '#ffffff', { max: 420 }); for (let i = 0; i < 4; i++) { round(g, 24, 132 + i * 60, 290, 46, 10, i % 2 ? '#174a72' : '#1c5a8a'); text(g, ['Домати', 'Хляб', 'Мед', 'Сок'][i], 44, 156 + i * 60, 27, '#dff1ff', { al: 'left', w: 700 }); text(g, ['2,40', '1,10', '9,90', '3,20'][i], 300, 156 + i * 60, 27, '#ffe066', { al: 'right', w: 800 }); } round(g, 336, 132, 152, 226, 16, '#f8f9fa'); for (let k = 0; k < 49; k++) if (rnd() < 0.52) { g.fillStyle = '#10141a'; g.fillRect(350 + (k % 7) * 18, 158 + Math.floor(k / 7) * 18, 17, 17); } round(g, 24, 392, 464, 92, 20, '#fab005'); text(g, 'ПЛАТИ 16,60', 256, 440, 56, '#3a2a00', { max: 420 }); },
    abc: (g) => { const A = 'АБВГДЕЖЗИКЛМНОПР', C = ['#e8344e', '#2f8fe0', '#f6a91c', '#2fae66', '#8a4fd0', '#ff7a1c']; for (let k = 0; k < 16; k++) { const x = (k % 4) * 128, y = Math.floor(k / 4) * 128, c = C[(k * 5) % 6]; g.fillStyle = '#f6e2bc'; g.fillRect(x, y, 128, 128); round(g, x + 9, y + 9, 110, 110, 14, c); round(g, x + 18, y + 18, 92, 92, 10, '#fdf3dc'); text(g, A[k], x + 64, y + 68, 82, c); } },
    check: (g) => { fill(g, '#ffffff'); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { g.fillStyle = (i + j) % 2 ? 'rgba(214,40,52,0.62)' : i % 2 ? '#d62834' : '#ffffff'; g.fillRect(i * 64, j * 64, 64, 64); } },
    tiles: (g) => { fill(g, '#c9d0d6'); for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const x = i * 128 + (j % 2 ? 64 : 0), y = j * 64; for (const o of [0, -512]) { const q = g.createLinearGradient(0, y, 0, y + 64); q.addColorStop(0, '#ffffff'); q.addColorStop(1, '#e8edf1'); round(g, x + o + 3, y + 3, 122, 58, 5, q); } } },
    sesame: (g) => { fill(g, '#c07a2c'); g.fillStyle = radial(g, 20, 256, [[0, '#e2a24c'], [0.7, '#cf8a38'], [1, '#a8641f']]); g.fillRect(0, 0, 512, 512); for (let i = 0; i < 90; i++) { const e = rnd() * TAU, r = Math.sqrt(rnd()) * 215, t = rnd() * 3, x = 256 + Math.cos(e) * r, y = 256 + Math.sin(e) * r; oval(g, x + 2, y + 3, 12, 6.5, t, 'rgba(90,50,14,0.5)'); oval(g, x, y, 11, 6, t, '#fbeecb'); } },
    // the letters of the sign on the roof
    letters: (g) => { const W = 'СУПЕРМАРКЕТ★★♥♦●'; for (let k = 0; k < 16; k++) { const x = (k % 4) * 128, y = Math.floor(k / 4) * 128, q = g.createLinearGradient(x, y, x, y + 128); q.addColorStop(0, '#ff5a4e'); q.addColorStop(1, '#d6161f'); g.fillStyle = q; g.fillRect(x, y, 128, 128); g.strokeStyle = '#ffe9a8'; g.lineWidth = 7; g.strokeRect(x + 9, y + 9, 110, 110); text(g, W[k] || '★', x + 64, y + 69, 94, '#fff8e0'); } },
    windows: (g) => { fill(g, '#6d7782'); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const lit = rnd() < 0.34; g.fillStyle = lit ? ['#ffd98a', '#ffe9b8', '#ffc46a'][Math.floor(rnd() * 3)] : ['#33475a', '#41586c', '#2a3a4a'][Math.floor(rnd() * 3)]; g.fillRect(i * 64 + 10, j * 64 + 10, 44, 44); } },
    greens: (g) => { fill(g, '#2f6b24'); for (let i = 0; i < 300; i++) { const a = rr(18, 44), t = rnd() * TAU, c = `hsl(${rr(88, 118)} ${rr(46, 66)}% ${rr(28, 56)}%)`; wrap(rnd() * 512, rnd() * 512, a, (x, y) => { oval(g, x, y, a, a * 0.42, t, c); g.strokeStyle = 'rgba(230,250,190,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - Math.cos(t) * a * 0.8, y - Math.sin(t) * a * 0.8); g.lineTo(x + Math.cos(t) * a * 0.8, y + Math.sin(t) * a * 0.8); g.stroke(); }); } },
    freezer: (g) => { const q = g.createLinearGradient(0, 0, 0, 512); q.addColorStop(0, '#eafaff'); q.addColorStop(1, '#a8dcf0'); g.fillStyle = q; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 60; i++) { const x = rnd() * 512, y = rnd() * 512, r = rr(10, 26); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; for (let k = 0; k < 3; k++) { const e = (k / 3) * Math.PI + i; g.beginPath(); g.moveTo(x - Math.cos(e) * r, y - Math.sin(e) * r); g.lineTo(x + Math.cos(e) * r, y + Math.sin(e) * r); g.stroke(); } } },
    // (the houses by day: pale walls, glass that takes the sky)
    facade: (g) => { fill(g, '#eef0ee'); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 64, y = j * 64, q = g.createLinearGradient(x, y, x + 40, y + 60); q.addColorStop(0, ['#8fb4cc', '#9ec2d6', '#7fa4be'][Math.floor(rnd() * 3)]); q.addColorStop(1, '#5a7c96'); g.fillStyle = 'rgba(70,80,90,0.25)'; g.fillRect(x + 8, y + 10, 48, 46); g.fillStyle = q; g.fillRect(x + 11, y + 12, 42, 42); g.fillStyle = '#f6f8f8'; g.fillRect(x + 30, y + 12, 3, 42); if (rnd() < 0.3) { g.fillStyle = 'rgba(250,246,236,0.75)'; g.fillRect(x + 11, y + 12, 42, 14); } } },
    // four posters
    poster: (g) => { const D = [['−30%', 'ДНЕС', '#e03131', '#ffe066'], ['ПРЯСНО', 'всяка сутрин', '#2f9e44', '#f4fce3'], ['2 + 1', 'ПОДАРЪК', '#7048e8', '#ffe3f3'], ['ВКУСНО!', 'опитай', '#f76707', '#fff4e6']]; D.forEach(([a, b, c, d], k) => { const x = (k % 2) * 256, y = Math.floor(k / 2) * 256; g.fillStyle = c; g.fillRect(x, y, 256, 256); dot(g, x + 128, y + 108, 92, d); text(g, a, x + 128, y + 110, 74, c, { max: 168 }); text(g, b, x + 128, y + 226, 42, '#ffffff', { max: 230 }); }); },
  };
}

/** all of them as one texture of layers */
export function marketTexture(renderer, size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(size * size * 4 * LAYERS), P = painters(mulberry32(77));
  NAMES.forEach((n, i) => {
    g.setTransform(size / 512, 0, 0, size / 512, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.save(); P[n](g); g.restore();
    const px = g.getImageData(0, 0, size, size).data, o = i * size * size * 4, a = Math.round((BUMP[n] || 0) * 255);
    // (upside down: the first line of a picture is the top of the thing)
    for (let y = 0; y < size; y++) data.set(px.subarray(y * size * 4, (y + 1) * size * 4), o + (size - 1 - y) * size * 4);
    for (let k = o + 3; k < o + size * size * 4; k += 4) data[k] = a;
  });
  cv.width = cv.height = 1;
  const t = new THREE.DataArrayTexture(data, size, size, LAYERS);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  // (once it is in the graphics memory the copy here is of no use)
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };
  t.needsUpdate = true;
  return t;
}
