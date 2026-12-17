// THE TITAN'S GYM: textures drawn on a canvas at start-up (no image files):
// the rubber floors, the painted block walls, the tatami of the fight hall,
// the roof deck, the city round the gym, the posters and the sign.
import * as THREE from 'three';
import { mulberry32 } from '../rng.js';

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function tex(c, rep = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
function grain(g, w, h, k, seed, n = 3000) {
  const rnd = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const v = rnd() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${k * rnd()})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

// rubber gym tiles: 2 x 2 tiles with coloured flecks in them
export function rubberTex(base = '#2a2b2f', flecks = ['#3a6ad8', '#e8e8e8', '#7a7a80'], size = 256) {
  const [c, g] = canvas(size);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  const rnd = mulberry32(base.length * 31 + flecks.length);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = flecks[i % flecks.length];
    g.globalAlpha = 0.35 + rnd() * 0.5;
    g.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 2.2, 1 + rnd() * 2.2);
  }
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3;
  for (const v of [0, size / 2, size]) {
    g.beginPath(); g.moveTo(v, 0); g.lineTo(v, size); g.stroke();
    g.beginPath(); g.moveTo(0, v); g.lineTo(size, v); g.stroke();
  }
  grain(g, size, size, 0.05, 21);
  return tex(c);
}
// a sports floor: light planks
export function courtTex(size = 512) {
  const [c, g] = canvas(size);
  const rnd = mulberry32(77);
  const rows = 8, rh = size / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * size * 0.5;
    while (x < size) {
      const L = size * (0.35 + rnd() * 0.4);
      const l = 62 + rnd() * 10;
      g.fillStyle = `hsl(32, 48%, ${l}%)`;
      g.fillRect(x, r * rh, L, rh);
      g.fillStyle = 'rgba(90,55,20,0.5)';
      g.fillRect(x, r * rh, 2, rh);
      x += L;
    }
    g.fillStyle = 'rgba(90,55,20,0.6)';
    g.fillRect(0, r * rh, size, 2);
  }
  grain(g, size, size, 0.05, 23, 5000);
  return tex(c);
}
// the tatami of the fight hall: blue mats, a red square in the middle
export function tatamiTex(size = 256) {
  const [c, g] = canvas(size);
  const n = 4, s = size / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const red = (i === 1 || i === 2) && (j === 1 || j === 2);
    g.fillStyle = red ? '#b8302a' : '#2a4a9a';
    g.fillRect(i * s, j * s, s, s);
  }
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, size); g.stroke();
    g.beginPath(); g.moveTo(0, i * s); g.lineTo(size, i * s); g.stroke();
  }
  grain(g, size, size, 0.07, 29, 4000);
  return tex(c);
}
// painted concrete blocks, with a coloured band at `band` (0..1 of the height)
export function blockWallTex(base, stripe, size = 256) {
  const [c, g] = canvas(size);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  const rows = 8, rh = size / rows, bw = size / 4;
  g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 2;
  for (let r = 0; r < rows; r++) {
    g.beginPath(); g.moveTo(0, r * rh); g.lineTo(size, r * rh); g.stroke();
    const off = r % 2 ? bw / 2 : 0;
    for (let x = off; x < size; x += bw) { g.beginPath(); g.moveTo(x, r * rh); g.lineTo(x, r * rh + rh); g.stroke(); }
  }
  if (stripe) { g.fillStyle = stripe; g.globalAlpha = 0.9; g.fillRect(0, size * 0.62, size, rh * 1.2); g.globalAlpha = 1; }
  grain(g, size, size, 0.05, base.length * 13 + 5);
  return tex(c);
}
// the dark ceiling: corrugated steel
export function ceilingTex(size = 128) {
  const [c, g] = canvas(size);
  for (let x = 0; x < size; x++) {
    const v = 52 + 14 * Math.sin((x / size) * Math.PI * 8);
    g.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    g.fillRect(x, 0, 1, size);
  }
  grain(g, size, size, 0.05, 41, 800);
  return tex(c);
}
// the roof: square deck tiles
export function deckTex(size = 256) {
  const [c, g] = canvas(size);
  const n = 4, s = size / n, rnd = mulberry32(53);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const l = 60 + rnd() * 8;
    g.fillStyle = `hsl(28, 10%, ${l}%)`;
    g.fillRect(i * s + 1, j * s + 1, s - 2, s - 2);
  }
  grain(g, size, size, 0.06, 57, 4000);
  return tex(c);
}
// the pool on the roof: water with light ripples
export function waterTex(size = 256) {
  const [c, g] = canvas(size);
  const gr = g.createLinearGradient(0, 0, size, size);
  gr.addColorStop(0, '#2aa8d8'); gr.addColorStop(1, '#1a7ab8');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const rnd = mulberry32(61);
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const x = rnd() * size, y = rnd() * size, r = 8 + rnd() * 20;
    g.beginPath(); g.ellipse(x, y, r, r * 0.4, rnd() * 3, 0, Math.PI * 1.2); g.stroke();
  }
  return tex(c);
}
// the street round the gym: asphalt with a pavement
export function asphaltTex(size = 256) {
  const [c, g] = canvas(size);
  g.fillStyle = '#3a3b3e'; g.fillRect(0, 0, size, size);
  grain(g, size, size, 0.12, 71, 9000);
  return tex(c);
}
// a facade of the buildings round the gym: rows of windows, some lit
export function facadeTex(base = '#8a8f98', size = 256) {
  const [c, g] = canvas(size);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  const rnd = mulberry32(base.charCodeAt(2) * 7 + 3);
  const n = 4, s = size / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const lit = rnd() < 0.3;
    g.fillStyle = lit ? '#ffe7a8' : `hsl(210, 25%, ${18 + rnd() * 14}%)`;
    g.fillRect(i * s + s * 0.2, j * s + s * 0.18, s * 0.6, s * 0.6);
  }
  grain(g, size, size, 0.05, 73, 1500);
  return tex(c);
}

// the posters on the walls of the halls
export function posterTex(kind, w = 192, h = 192) {
  const [c, g] = canvas(w, h);
  const bg = (col) => { g.fillStyle = col; g.fillRect(0, 0, w, h); };
  const text = (t, y, px, col, font = 'bold') => { g.fillStyle = col; g.font = `${font} ${px}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, y); };
  const bell = (x, y, s, col) => {
    g.fillStyle = col;
    g.fillRect(x - s * 0.5, y - s * 0.06, s, s * 0.12);
    for (const sx of [-1, 1]) { g.fillRect(x + sx * s * 0.42 - s * 0.08, y - s * 0.28, s * 0.16, s * 0.56); g.fillRect(x + sx * s * 0.3 - s * 0.05, y - s * 0.2, s * 0.1, s * 0.4); }
  };
  switch (kind) {
    case 'lift': bg('#c8302a'); bell(w / 2, h * 0.42, w * 0.7, '#fff'); text('NO PAIN', h * 0.75, h * 0.12, '#fff'); text('NO GAIN', h * 0.88, h * 0.12, '#ffd23f'); break;
    case 'titan': {
      bg('#141518');
      g.fillStyle = '#ffd23f';
      g.beginPath(); g.arc(w / 2, h * 0.3, w * 0.12, 0, 7); g.fill();
      g.fillRect(w * 0.38, h * 0.42, w * 0.24, h * 0.26);
      g.fillRect(w * 0.18, h * 0.42, w * 0.64, h * 0.08);
      g.beginPath(); g.arc(w * 0.18, h * 0.4, w * 0.08, 0, 7); g.arc(w * 0.82, h * 0.4, w * 0.08, 0, 7); g.fill();
      text('TITAN GYM', h * 0.85, h * 0.12, '#ffd23f');
      break;
    }
    case 'screen': {
      bg('#0a1220');
      g.strokeStyle = '#3ae8a0'; g.lineWidth = 4; g.beginPath();
      for (let x = 0; x <= w; x += 4) { const t = x / w; const y = h * 0.55 - (Math.abs(t * 6 % 1 - 0.5) < 0.06 ? h * 0.3 : 0) + Math.sin(t * 40) * 2; if (x) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
      text('142 BPM', h * 0.18, h * 0.14, '#fff');
      text('12.4 km/h', h * 0.85, h * 0.12, '#3ae8a0');
      break;
    }
    case 'run': bg('#1d6fd8'); text('RUN', h * 0.35, h * 0.3, '#fff'); text('5 KM', h * 0.65, h * 0.2, '#ffd23f'); g.fillStyle = '#fff'; g.fillRect(w * 0.1, h * 0.82, w * 0.8, 4); break;
    case 'target': {
      bg('#f2f0ea');
      for (const [r, col] of [[0.45, '#c8302a'], [0.33, '#f2f0ea'], [0.21, '#c8302a'], [0.09, '#f2f0ea']]) { g.fillStyle = col; g.beginPath(); g.arc(w / 2, h / 2, w * r, 0, 7); g.fill(); }
      break;
    }
    case 'wod': {
      bg('#20232a');
      text('WOD', h * 0.14, h * 0.14, '#ffd23f');
      ['21 THRUSTERS', '15 PULL-UPS', '9 BURPEES', '400 M RUN'].forEach((t, i) => text(t, h * (0.36 + i * 0.15), h * 0.085, '#f2f2ee', '600'));
      break;
    }
    case 'fight': {
      bg('#141518');
      g.fillStyle = '#c8302a'; g.beginPath(); g.ellipse(w / 2, h * 0.4, w * 0.22, h * 0.24, 0, 0, 7); g.fill();
      g.fillRect(w * 0.36, h * 0.55, w * 0.28, h * 0.12);
      text('FIGHT NIGHT', h * 0.82, h * 0.11, '#ffd23f');
      break;
    }
    case 'belt': {
      bg('#141518');
      text('CHAMPIONS', h * 0.5, h * 0.42, '#e0b04a');
      break;
    }
    default: bg('#888');
  }
  return tex(c, false);
}

// the sign on the roof
export function signTex(w = 512, h = 128) {
  const [c, g] = canvas(w, h);
  g.fillStyle = '#141518'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffd23f'; g.font = `bold ${h * 0.62}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#ffb020'; g.shadowBlur = 16;
  g.fillText('TITAN GYM', w / 2, h * 0.54);
  return tex(c, false);
}
