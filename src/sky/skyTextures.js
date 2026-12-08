// „НЕБЕСЕН ПЪТ“ — малки текстури, нарисувани на място (нищо не се тегли).
// Всички са с умерени, естествени цветове: плат, ракита, въже, памучни облаци.
import * as THREE from 'three';
import { mulberry32 } from '../rng.js';

const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const tex = (cv, srgb = true) => {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

// ---------------------------------------------------------------- облаци
// 2×2 атлас с купести облаци. Алфа = плътност; RGB = колко е огрян този
// участък (горе светло, долу сенчесто) — шейдърът го превръща в цвят.
export function cloudAtlas() {
  const S = 256, cv = canvas(S * 2), g = cv.getContext('2d');
  const rnd = mulberry32(2024);
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * S, oy = Math.floor(k / 2) * S;
    const puffs = [];
    const wide = k === 3;                 // четвъртият е плосък и широк (слоест облак)
    const n = wide ? 30 : 22;
    for (let i = 0; i < n; i++) {
      const u = rnd(), v = rnd();
      const x = S * (0.14 + 0.72 * u);
      // купестите са с плоско дъно и заоблен връх
      const top = wide ? 0.5 : 0.28 + 0.3 * Math.abs(u - 0.5) * 2;
      const y = S * (top + (0.72 - top) * Math.pow(v, 0.7));
      const r = S * (wide ? 0.06 + rnd() * 0.08 : 0.08 + rnd() * 0.12) * (1 - Math.abs(u - 0.5) * 0.6);
      puffs.push([x, y, r]);
    }
    // плътност
    const dc = canvas(S), dg = dc.getContext('2d');
    for (const [x, y, r] of puffs) {
      const grd = dg.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,0.9)');
      grd.addColorStop(0.6, 'rgba(255,255,255,0.5)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      dg.fillStyle = grd;
      dg.beginPath(); dg.arc(x, y, r, 0, Math.PI * 2); dg.fill();
    }
    // плоско дъно: долната част избледнява рязко
    dg.globalCompositeOperation = 'destination-out';
    const cut = dg.createLinearGradient(0, S * 0.7, 0, S * 0.8);
    cut.addColorStop(0, 'rgba(0,0,0,0)'); cut.addColorStop(1, 'rgba(0,0,0,1)');
    dg.fillStyle = cut; dg.fillRect(0, 0, S, S);
    // осветеност: всяко кълбо е светло отгоре и сенчесто отдолу
    const lc = canvas(S), lg = lc.getContext('2d');
    lg.fillStyle = '#3a3a3a'; lg.fillRect(0, 0, S, S);
    for (const [x, y, r] of puffs) {
      const grd = lg.createRadialGradient(x - r * 0.2, y - r * 0.45, r * 0.1, x, y, r * 1.05);
      grd.addColorStop(0, 'rgba(255,255,255,0.95)');
      grd.addColorStop(0.7, 'rgba(170,170,170,0.5)');
      grd.addColorStop(1, 'rgba(60,60,60,0)');
      lg.fillStyle = grd;
      lg.beginPath(); lg.arc(x, y, r * 1.05, 0, Math.PI * 2); lg.fill();
    }
    const vgr = lg.createLinearGradient(0, S * 0.25, 0, S * 0.75);
    vgr.addColorStop(0, 'rgba(255,255,255,0.25)'); vgr.addColorStop(1, 'rgba(0,0,0,0.35)');
    lg.fillStyle = vgr; lg.fillRect(0, 0, S, S);
    // плътността отива в алфа, осветеността — в цвета
    const D = dg.getImageData(0, 0, S, S).data, Lp = lg.getImageData(0, 0, S, S).data;
    const out = g.createImageData(S, S), O = out.data;
    for (let i = 0; i < S * S; i++) {
      const a = D[i * 4 + 3] / 255;
      const l = Lp[i * 4];
      O[i * 4] = l; O[i * 4 + 1] = l; O[i * 4 + 2] = l;
      O[i * 4 + 3] = Math.round(255 * Math.min(1, a * 1.15));
    }
    g.putImageData(out, ox, oy);
  }
  const t = tex(cv, false);
  t.generateMipmaps = true;
  return t;
}

// ---------------------------------------------------------------- балони с горещ въздух
// 5 шарки, всяка в своя ред (по 1/5 от височината). u — около балона (16 клина), v — отдолу нагоре.
export const ENVELOPE_PALETTES = 5;
export function envelopeAtlas() {
  const W = 512, RH = 96, cv = canvas(W, RH * ENVELOPE_PALETTES), g = cv.getContext('2d');
  const P = [
    ['#8e2f25', '#e4d7bb', '#e4d7bb'],    // тъмночервено и крем
    ['#2a4569', '#c3923a', '#e2d6bc'],    // тъмносиньо и охра, кремав пояс
    ['#3e6a42', '#ddd2b6', '#94392b'],    // горско зелено, крем, червен пояс
    ['#b65a24', '#3f5e7d', '#e0d4b8'],    // печен оранж и сиво-синьо
    ['#6b2635', '#d4bf95', '#2f6a6e'],    // бордо, пясък, тюркоазен пояс
  ];
  const gores = 16;
  P.forEach(([a, b, c], r) => {
    const y0 = r * RH;
    for (let i = 0; i < gores; i++) {
      g.fillStyle = i % 2 ? a : b;
      if (r === 3) g.fillStyle = i % 4 < 2 ? a : b;
      g.fillRect((i / gores) * W, y0, W / gores + 1, RH);
    }
    // пояс около балона и корона отгоре
    if (r === 1 || r === 2 || r === 4) { g.fillStyle = c; g.fillRect(0, y0 + RH * 0.56, W, RH * 0.1); }
    if (r === 3) {
      // ромбове
      g.fillStyle = c;
      for (let i = 0; i < gores; i++) {
        const x = ((i + 0.5) / gores) * W, y = y0 + RH * 0.5, w = W / gores / 2, h = RH * 0.12;
        g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w, y); g.lineTo(x, y + h); g.lineTo(x - w, y); g.fill();
      }
    }
    g.fillStyle = r === 0 ? a : c;
    g.fillRect(0, y0 + RH * 0.9, W, RH * 0.1);
    // полата долу е тъмна (опушена от горелката)
    g.fillStyle = 'rgba(40,30,25,0.55)'; g.fillRect(0, y0, W, RH * 0.06);
    // шевове между клиновете и лек износ на плата
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < gores; i++) g.fillRect((i / gores) * W - 1, y0, 2, RH);
    for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(0,0,0,0.04)'; g.fillRect(0, y0 + (k / 6) * RH, W, 1); }
  });
  const t = tex(cv);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// газов балон: светъл плат с мрежа от въжета отгоре
export function gasNetTexture() {
  const S = 256, cv = canvas(S), g = cv.getContext('2d');
  g.fillStyle = '#d8d4c8'; g.fillRect(0, 0, S, S);
  const rnd = mulberry32(5);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},0.04)`; g.fillRect(rnd() * S, rnd() * S, 3, 3); }
  g.strokeStyle = 'rgba(95,80,58,0.9)'; g.lineWidth = 3;
  const n = 8;
  for (let i = -n; i <= n * 2; i++) {
    g.beginPath(); g.moveTo((i / n) * S, 0); g.lineTo(((i + n) / n) * S, S); g.stroke();
    g.beginPath(); g.moveTo((i / n) * S, S); g.lineTo(((i + n) / n) * S, 0); g.stroke();
  }
  const t = tex(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// плетена ракита за кошниците
export function wickerTexture() {
  const S = 256, cv = canvas(S), g = cv.getContext('2d');
  g.fillStyle = '#5b4226'; g.fillRect(0, 0, S, S);
  const rows = 16, cols = 8;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c / cols) * S, y = (r / rows) * S, w = S / cols, h = S / rows;
      const over = (r + c) % 2 === 0;
      const grd = g.createLinearGradient(x, y, x, y + h);
      const base = over ? [176, 136, 82] : [140, 104, 60];
      grd.addColorStop(0, `rgb(${base.map((v) => v * 0.7).join(',')})`);
      grd.addColorStop(0.5, `rgb(${base.join(',')})`);
      grd.addColorStop(1, `rgb(${base.map((v) => v * 0.65).join(',')})`);
      g.fillStyle = grd;
      g.beginPath();
      g.ellipse(x + w / 2, y + h / 2, w * 0.56, h * 0.46, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  // вертикалните пръчки
  g.fillStyle = 'rgba(70,48,24,0.85)';
  for (let c = 0; c <= cols; c++) g.fillRect((c / cols) * S - 2, 0, 4, S);
  const t = tex(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// товарна мрежа: въжета с прозрачни дупки (alphaTest)
export function netTexture() {
  const S = 128, cv = canvas(S), g = cv.getContext('2d');
  g.clearRect(0, 0, S, S);
  g.strokeStyle = '#8b7550'; g.lineWidth = 7; g.lineCap = 'round';
  const n = 4;
  for (let i = 0; i <= n; i++) {
    const p = (i / n) * S;
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, S); g.stroke();
    g.beginPath(); g.moveTo(0, p); g.lineTo(S, p); g.stroke();
  }
  g.fillStyle = '#6e5b3c';
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { g.beginPath(); g.arc((i / n) * S, (j / n) * S, 5, 0, Math.PI * 2); g.fill(); }
  const t = tex(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// табела на зона: дъска с изрязани букви (името и височината)
export function signTexture(title, sub) {
  const W = 512, H = 256, cv = canvas(W, H), g = cv.getContext('2d');
  // дъски
  const rnd = mulberry32(title.length * 7 + 3);
  for (let i = 0; i < 4; i++) {
    const y = (i / 4) * H;
    const v = 92 + rnd() * 22;
    g.fillStyle = `rgb(${v + 30},${v},${v - 34})`;
    g.fillRect(0, y, W, H / 4);
    g.fillStyle = 'rgba(40,25,12,0.5)'; g.fillRect(0, y, W, 3);
    for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(60,40,20,0.12)'; g.fillRect(rnd() * W, y + rnd() * H / 4, 30 + rnd() * 90, 1.5); }
  }
  g.strokeStyle = 'rgba(40,25,12,0.8)'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
  // боядисани букви (бяла боя, малко избеляла)
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ece6d6';
  let fs = 64;
  g.font = `800 ${fs}px "Segoe UI", Roboto, Arial, sans-serif`;
  while (g.measureText(title).width > W - 60 && fs > 30) { fs -= 2; g.font = `800 ${fs}px "Segoe UI", Roboto, Arial, sans-serif`; }
  g.fillText(title, W / 2, H * 0.4);
  g.font = '700 46px "Segoe UI", Roboto, Arial, sans-serif';
  g.fillStyle = '#e8c97a';
  g.fillText(sub, W / 2, H * 0.74);
  const t = tex(cv);
  return t;
}

// мек кръг за частиците в термика (прашинки на слънце)
export function moteTexture() {
  const S = 32, cv = canvas(S), g = cv.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  return tex(cv, false);
}
