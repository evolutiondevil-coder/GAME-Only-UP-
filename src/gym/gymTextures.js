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
