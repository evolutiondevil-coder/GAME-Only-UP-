// The picture every plant is made of: eight tiles drawn once at the start (no
// files). Near-white, so each plant's own colour tints it; the leaves' edges
// are cut out by the alpha.
//   0 a cluster of broad leaves   1 a bough of needles   2 a tuft of grass   3 a frond (fern, palm)
//   4 plain (solid parts)         5 leaves in blossom    6 bark             7 one great leaf (banana)
import * as THREE from 'three';
import { mulberry32 } from '../rng.js';

export const TILE = { leaves: 0, needles: 1, grass: 2, frond: 3, plain: 4, blossom: 5, bark: 6, banana: 7 };
const S = 256, COLS = 4, ROWS = 2, PAD = 3;

/** a point of a tile (u, v in 0..1, v up) in the picture */
export function tileUV(tile, u, v) {
  const c = tile % COLS, r = Math.floor(tile / COLS);
  const k = (S - 2 * PAD) / S, o = PAD / S;
  return [(c + o + u * k) / COLS, 1 - (r + 1 - (o + v * k)) / ROWS];
}

const tone = (l, warm = 0) => { const v = Math.max(0, Math.min(255, l * 255)); return `rgb(${Math.min(255, v * (1 + warm)) | 0},${v | 0},${v * (1 - warm * 1.6) | 0})`; };

function leaf(g, x, y, a, len, wid, l, warm) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.moveTo(0, 0);
  g.bezierCurveTo(wid, -len * 0.25, wid * 0.8, -len * 0.75, 0, -len);
  g.bezierCurveTo(-wid * 0.8, -len * 0.75, -wid, -len * 0.25, 0, 0);
  g.fillStyle = tone(l, warm); g.fill();
  // one half a touch darker, the rib a touch lighter
  g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(wid, -len * 0.25, wid * 0.8, -len * 0.75, 0, -len); g.closePath();
  g.fillStyle = 'rgba(0,16,12,0.13)'; g.fill();
  g.strokeStyle = 'rgba(255,255,235,0.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -2); g.lineTo(0, -len * 0.85); g.stroke();
  g.restore();
}

function cluster(g, rnd, n, len, dark = 0.42, light = 1) {
  for (let i = 0; i < n; i++) {
    const k = i / n;                                   // the back ones first, dark; the front ones light
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * (S * 0.5 - len * 0.62) * (1 - 0.25 * k);
    const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r;
    const out = a + Math.PI / 2 + (rnd() - 0.5) * 1.9;   // most point outwards
    const L = len * (0.75 + rnd() * 0.5);
    leaf(g, x, y, out, L, L * (0.26 + rnd() * 0.08), dark + (light - dark) * (0.15 + 0.7 * k + 0.15 * rnd()), (rnd() - 0.35) * 0.1);
  }
}

const DRAW = [
  (g, rnd) => cluster(g, rnd, 185, 34),
  // a bough of needles: the stem up the middle, twigs to both sides, all of it needles
  (g, rnd) => {
    const needle = (x, y, a, l, t) => { g.strokeStyle = tone(t, (rnd() - 0.5) * 0.06); g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke(); };
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 17; i++) {
      const u = i / 16, y0 = S - 8 - u * (S - 34), reach = (S * 0.46) * Math.pow(Math.sin(Math.PI * (0.16 + 0.8 * (1 - u))), 0.8);
      for (const sd of [-1, 1]) {
        const a = sd * (1.18 - u * 0.5);
        for (let q = 0; q < reach; q += 3.4) {
          const x = S / 2 + Math.sin(a) * q, y = y0 - Math.cos(a) * q;
          needle(x, y, a + (rnd() - 0.5) * 1.8, 9 + rnd() * 7, 0.36 + pass * 0.22 + rnd() * 0.16 + (q / reach) * 0.1);
        }
      }
    }
    for (let y = 4; y < S - 6; y += 2.5) for (const sd of [-1, 1]) needle(S / 2, S - y, sd * (0.5 + rnd() * 0.5), 9 + rnd() * 5, 0.6 + rnd() * 0.35);
  },
  // grass: blades from the foot, bending out
  (g, rnd) => {
    for (let i = 0; i < 74; i++) {
      const k = i / 74, x = S / 2 + (rnd() - 0.5) * S * 0.62, h = S * (0.35 + rnd() * 0.6) * (1 - Math.abs(x / S - 0.5) * 0.7), lean = (x / S - 0.5) * S * 0.5 + (rnd() - 0.5) * 46;
      const w = 3.2 + rnd() * 3, l = 0.45 + 0.5 * k + rnd() * 0.08;
      const gr = g.createLinearGradient(0, S, 0, S - h);
      gr.addColorStop(0, tone(l * 0.5)); gr.addColorStop(0.6, tone(l)); gr.addColorStop(1, tone(Math.min(1, l * 1.15), 0.08));
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, S);
      g.quadraticCurveTo(x - w * 0.6 + lean * 0.2, S - h * 0.6, x + lean, S - h);
      g.quadraticCurveTo(x + w * 0.9 + lean * 0.25, S - h * 0.55, x + w, S); g.fill();
    }
  },
  // a frond: narrow leaflets along a rib
  (g, rnd) => {
    for (let i = 0; i < 25; i++) {
      const u = i / 24, y = S - 10 - u * (S - 26), L = S * 0.47 * Math.pow(Math.sin(Math.PI * (0.13 + 0.85 * (1 - u))), 0.75);
      for (const sd of [-1, 1]) leaf(g, S / 2, y, sd * (1.24 - u * 0.62) + (rnd() - 0.5) * 0.1, L * (0.93 + rnd() * 0.1), 6.4, 0.55 + 0.4 * rnd() * 0.6 + 0.18 * u, 0.02);
    }
    g.strokeStyle = tone(0.8, 0.1); g.lineWidth = 3; g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, 12); g.stroke();
  },
  (g) => { g.fillStyle = tone(0.8); g.fillRect(0, 0, S, S); },
  // in blossom: a few leaves behind, flowers in front
  (g, rnd) => {
    cluster(g, rnd, 70, 32, 0.22, 0.5);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * S * 0.4, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r, R = 9 + rnd() * 6, l = 0.78 + rnd() * 0.22, a0 = rnd() * 6;
      for (let p = 0; p < 5; p++) { const b = a0 + p * 1.2566; g.fillStyle = tone(l - (p % 2) * 0.06); g.beginPath(); g.ellipse(x + Math.cos(b) * R * 0.55, y + Math.sin(b) * R * 0.55, R * 0.56, R * 0.4, b, 0, 6.3); g.fill(); }
      g.fillStyle = 'rgb(255,214,120)'; g.beginPath(); g.arc(x, y, R * 0.24, 0, 6.3); g.fill();
    }
  },
  // bark: furrows running up
  (g, rnd) => {
    g.fillStyle = tone(0.62); g.fillRect(0, 0, S, S);
    for (let i = 0; i < 420; i++) {
      const x = rnd() * S, y = rnd() * S, h = 24 + rnd() * 90, d = rnd() < 0.5;
      g.strokeStyle = d ? `rgba(20,14,10,${0.12 + rnd() * 0.3})` : `rgba(255,246,228,${0.08 + rnd() * 0.2})`; g.lineWidth = 1 + rnd() * 3.4;
      for (const ox of [-S, 0, S]) { g.beginPath(); g.moveTo(x + ox, y); g.bezierCurveTo(x + ox + (rnd() - 0.5) * 10, y + h * 0.3, x + ox + (rnd() - 0.5) * 10, y + h * 0.7, x + ox + (rnd() - 0.5) * 6, y + h); g.stroke(); }
    }
  },
  // one great leaf: ribs across, its edge torn here and there
  (g, rnd) => {
    const W = (u) => S * 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.94 + 0.05)), 0.62);
    for (const sd of [-1, 1]) for (let i = 0; i < 44; i++) {
      const u = i / 44, u1 = (i + 1.12) / 44, tear = rnd() < 0.16 ? 0.72 : 1, l = 0.62 + 0.26 * rnd() + (sd > 0 ? 0.06 : -0.04);
      const y = S - 4 - u * (S - 10), y1 = S - 4 - u1 * (S - 10), up = 15;
      g.fillStyle = tone(l, 0.02); g.beginPath(); g.moveTo(S / 2, y); g.lineTo(S / 2 + sd * W(u) * tear, y - up); g.lineTo(S / 2 + sd * W(Math.min(1, u1)) * tear, y1 - up); g.lineTo(S / 2, y1); g.fill();
    }
    g.strokeStyle = tone(1, 0.12); g.lineWidth = 6; g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, 8); g.stroke();
  },
];

let atlas = null;
export function leafAtlas() {
  if (atlas) return atlas;
  const cv = document.createElement('canvas');
  cv.width = S * COLS; cv.height = S * ROWS;
  const g = cv.getContext('2d', { willReadFrequently: true });
  DRAW.forEach((draw, i) => {
    g.save();
    g.beginPath(); g.rect((i % COLS) * S, Math.floor(i / COLS) * S, S, S); g.clip();
    g.translate((i % COLS) * S, Math.floor(i / COLS) * S);
    draw(g, mulberry32(91 + i * 17));
    g.restore();
  });
  // the empty parts take the leaves' own colour, so no dark rim creeps in when it is made smaller
  const im = g.getImageData(0, 0, cv.width, cv.height), d = im.data;
  const out = new Uint8Array(d.length), W = cv.width, H = cv.height;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4, a = d[i + 3];
    if (a > 8) { out[o] = d[i]; out[o + 1] = d[i + 1]; out[o + 2] = d[i + 2]; } else { out[o] = 150; out[o + 1] = 150; out[o + 2] = 138; }
    out[o + 3] = a;
  }
  atlas = new THREE.DataTexture(out, W, H, THREE.RGBAFormat);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.generateMipmaps = true;
  atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter;
  atlas.anisotropy = 2;
  atlas.needsUpdate = true;
  return atlas;
}
