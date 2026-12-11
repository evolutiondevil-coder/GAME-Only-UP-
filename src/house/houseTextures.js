// THE GIANT'S HOUSE: textures drawn on a canvas at start-up (no image files):
// floors, wallpaper, wood, bricks, roof tiles, grass, the pictures on the walls.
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
// soft speckle over everything already drawn
function grain(g, w, h, k, seed, n = 3000) {
  const rnd = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const v = rnd() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${k * rnd()})`;
    g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

// the kitchen floor: black and white tiles
export function checkerTex(size = 256) {
  const [c, g] = canvas(size);
  const n = 2, s = size / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = (i + j) % 2 ? '#2b2d31' : '#ece8df';
    g.fillRect(i * s, j * s, s, s);
  }
  g.strokeStyle = 'rgba(120,115,105,0.8)'; g.lineWidth = 3;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, size); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(size, i * s); g.stroke(); }
  grain(g, size, size, 0.06, 11);
  return tex(c);
}
// wall tiles (the kitchen): small white squares
export function wallTileTex(size = 256) {
  const [c, g] = canvas(size);
  g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, size, size);
  const n = 4, s = size / n;
  g.strokeStyle = '#c9c3b6'; g.lineWidth = 3;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, size); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(size, i * s); g.stroke(); }
  grain(g, size, size, 0.04, 12);
  return tex(c);
}
// floor boards (the living room, the attic): long planks with grain
export function planksTex(base = '#9b6a3e', rough = false, size = 512) {
  const [c, g] = canvas(size);
  const rnd = mulberry32(rough ? 21 : 22);
  const rows = 6, h = size / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rnd() * size;
    while (x < size) {
      const L = size * (0.5 + rnd() * 0.6);
      const k = 0.82 + rnd() * 0.3;
      const col = new THREE.Color(base).multiplyScalar(k);
      g.fillStyle = '#' + col.getHexString();
      g.fillRect(x, r * h, L, h);
      // the grain
      g.strokeStyle = 'rgba(40,20,5,0.18)'; g.lineWidth = 1;
      for (let i = 0; i < 7; i++) {
        const y = r * h + rnd() * h;
        g.beginPath(); g.moveTo(x, y);
        for (let t = 0; t <= L; t += 24) g.lineTo(x + t, y + Math.sin(t * 0.03 + i) * 2);
        g.stroke();
      }
      if (rough && rnd() < 0.5) { g.fillStyle = 'rgba(30,15,5,0.5)'; g.beginPath(); g.ellipse(x + L * rnd(), r * h + h * 0.5, 6, 4, 0, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(25,12,4,0.65)'; g.fillRect(x, r * h, 2, h);
      x += L;
    }
    g.fillStyle = 'rgba(25,12,4,0.7)'; g.fillRect(0, r * h, size, 2);
  }
  grain(g, size, size, rough ? 0.12 : 0.05, 23);
  return tex(c);
}
// the children's carpet: soft blue with little stars
export function carpetTex(size = 256) {
  const [c, g] = canvas(size);
  g.fillStyle = '#5d86c4'; g.fillRect(0, 0, size, size);
  grain(g, size, size, 0.12, 31, 9000);
  const rnd = mulberry32(32);
  g.fillStyle = 'rgba(255,236,150,0.55)';
  for (let i = 0; i < 6; i++) star(g, rnd() * size, rnd() * size, 6 + rnd() * 6);
  return tex(c);
}
function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}
// wallpaper by room
export function wallpaperTex(kind, size = 256) {
  const [c, g] = canvas(size);
  const rnd = mulberry32(40 + kind.length);
  if (kind === 'kitchen') {
    g.fillStyle = '#f2e3b3'; g.fillRect(0, 0, size, size);
    g.fillStyle = 'rgba(200,150,60,0.18)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(i * 64 + 32 + (j % 2) * 32, j * 64 + 32, 7, 0, 7); g.fill(); }
  } else if (kind === 'living') {
    g.fillStyle = '#7f9a7c'; g.fillRect(0, 0, size, size);
    g.fillStyle = 'rgba(255,250,230,0.12)';
    for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 26, 0, 12, size);
    g.fillStyle = 'rgba(40,60,40,0.18)';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x = i * 64 + 10 + (j % 2) * 32, y = j * 128 + 64;
      g.beginPath(); g.ellipse(x, y, 9, 18, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(x, y - 24, 5, 5, 0, 0, 7); g.fill();
    }
  } else if (kind === 'kids') {
    g.fillStyle = '#a9d3f0'; g.fillRect(0, 0, size, size);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 3; i++) {
      const x = rnd() * size, y = rnd() * size;
      for (const [dx, dy, r] of [[0, 0, 16], [16, 4, 13], [-15, 5, 12], [6, -9, 12]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, 7); g.fill(); }
    }
    g.fillStyle = 'rgba(255,214,90,0.9)';
    for (let i = 0; i < 7; i++) star(g, rnd() * size, rnd() * size, 5 + rnd() * 5);
  } else {
    // the attic: bare boards
    g.fillStyle = '#7a5a3c'; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = `rgba(0,0,0,${0.05 + rnd() * 0.12})`; g.fillRect(i * 64, 0, 64, size);
      g.fillStyle = 'rgba(20,10,3,0.6)'; g.fillRect(i * 64, 0, 3, size);
    }
    grain(g, size, size, 0.12, 44, 6000);
  }
  grain(g, size, size, 0.035, 45);
  return tex(c);
}
export function plasterTex(color = '#f1eee6', size = 128) {
  const [c, g] = canvas(size);
  g.fillStyle = color; g.fillRect(0, 0, size, size);
  grain(g, size, size, 0.05, 51, 2500);
  return tex(c);
}
// furniture wood
export function woodTex(base = '#a8743f', size = 256) {
  const [c, g] = canvas(size);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  const rnd = mulberry32(61);
  for (let i = 0; i < 40; i++) {
    const y = rnd() * size;
    g.strokeStyle = `rgba(50,25,8,${0.06 + rnd() * 0.14})`; g.lineWidth = 1 + rnd() * 2;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= size; x += 16) g.lineTo(x, y + Math.sin(x * 0.025 + i) * 4);
    g.stroke();
  }
  return tex(c);
}
export function brickTex(size = 256) {
  const [c, g] = canvas(size);
  g.fillStyle = '#b7b0a2'; g.fillRect(0, 0, size, size);
  const rnd = mulberry32(71);
  const rows = 8, h = size / rows, w = size / 4;
  for (let r = 0; r < rows; r++) for (let i = -1; i < 5; i++) {
    const x = i * w + (r % 2) * w / 2;
    const k = 0.75 + rnd() * 0.35;
    g.fillStyle = `rgb(${Math.round(150 * k)},${Math.round(62 * k)},${Math.round(44 * k)})`;
    g.fillRect(x + 2, r * h + 2, w - 4, h - 4);
  }
  grain(g, size, size, 0.1, 72, 5000);
  return tex(c);
}
export function roofTex(size = 256) {
  const [c, g] = canvas(size);
  g.fillStyle = '#5a2418'; g.fillRect(0, 0, size, size);
  const rnd = mulberry32(81);
  const rows = 4, h = size / rows, n = 4, w = size / n;
  for (let r = 0; r < rows; r++) for (let i = -1; i <= n; i++) {
    const x = i * w + (r % 2) * w / 2, k = 0.8 + rnd() * 0.3;
    const grd = g.createLinearGradient(0, r * h, 0, r * h + h);
    grd.addColorStop(0, `rgb(${Math.round(150 * k)},${Math.round(64 * k)},${Math.round(40 * k)})`);
    grd.addColorStop(1, `rgb(${Math.round(196 * k)},${Math.round(92 * k)},${Math.round(58 * k)})`);
    g.fillStyle = grd;
    g.beginPath(); g.moveTo(x + 2, r * h); g.lineTo(x + w - 2, r * h); g.lineTo(x + w - 2, r * h + h - 6);
    g.quadraticCurveTo(x + w / 2, r * h + h + 2, x + 2, r * h + h - 6); g.closePath(); g.fill();
  }
  grain(g, size, size, 0.08, 82);
  return tex(c);
}
export function grassTex(size = 256) {
  const [c, g] = canvas(size);
  g.fillStyle = '#5d8a3a'; g.fillRect(0, 0, size, size);
  const rnd = mulberry32(91);
  for (let i = 0; i < 2600; i++) {
    const k = rnd();
    g.fillStyle = k < 0.5 ? 'rgba(40,80,25,0.35)' : 'rgba(150,190,80,0.3)';
    g.fillRect(rnd() * size, rnd() * size, 2, 3 + rnd() * 4);
  }
  return tex(c);
}
// paper with ruled lines (the edges of the pages of a book)
export function pagesTex(size = 64) {
  const [c, g] = canvas(size);
  g.fillStyle = '#efe6cf'; g.fillRect(0, 0, size, size);
  g.fillStyle = 'rgba(120,100,70,0.25)';
  for (let y = 0; y < size; y += 3) g.fillRect(0, y, size, 1);
  return tex(c);
}
// the grooves of a record, its label in the middle
export function recordTex(label = '#d8352a', size = 256) {
  const [c, g] = canvas(size);
  const m = size / 2;
  g.fillStyle = '#121214'; g.fillRect(0, 0, size, size);
  for (let r = m; r > m * 0.36; r -= 2) {
    g.strokeStyle = `rgba(255,255,255,${0.03 + (r % 6 === 0 ? 0.04 : 0)})`;
    g.beginPath(); g.arc(m, m, r, 0, 7); g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.beginPath(); g.moveTo(m, m); g.arc(m, m, m, -0.5, -0.2); g.fill();
  g.beginPath(); g.moveTo(m, m); g.arc(m, m, m, 2.6, 2.9); g.fill();
  g.fillStyle = label; g.beginPath(); g.arc(m, m, m * 0.34, 0, 7); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(m - m * 0.2, m - m * 0.12, m * 0.4, 4); g.fillRect(m - m * 0.14, m - m * 0.03, m * 0.28, 3);
  return tex(c, false);
}
// a toy block's face: a big letter in a frame
export function blockTex(letter, color, size = 128) {
  const [c, g] = canvas(size);
  g.fillStyle = '#f3e5c2'; g.fillRect(0, 0, size, size);
  g.strokeStyle = color; g.lineWidth = 10; g.strokeRect(9, 9, size - 18, size - 18);
  g.fillStyle = color; g.font = `bold ${size * 0.62}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(letter, size / 2, size / 2 + 4);
  grain(g, size, size, 0.05, 101);
  return tex(c, false);
}
// the label of a matchbox
export function matchTex(size = 128) {
  const [c, g] = canvas(size, size / 2);
  g.fillStyle = '#c8261b'; g.fillRect(0, 0, size, size / 2);
  g.fillStyle = '#f4d03f'; g.fillRect(6, 6, size - 12, size / 2 - 12);
  g.fillStyle = '#c8261b'; g.fillRect(10, 10, size - 20, size / 2 - 20);
  g.fillStyle = '#ffe9a0'; g.beginPath(); g.ellipse(size / 2, size / 4 + 2, 7, 13, 0, 0, 7); g.fill();
  g.fillStyle = '#ff8c1a'; g.beginPath(); g.ellipse(size / 2, size / 4 + 5, 4, 8, 0, 0, 7); g.fill();
  return tex(c, false);
}
// a toasted slice
export function toastTex(size = 128) {
  const [c, g] = canvas(size);
  g.fillStyle = '#c98c45'; g.fillRect(0, 0, size, size);
  const rnd = mulberry32(111);
  for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(90,45,10,${rnd() * 0.25})`; g.beginPath(); g.arc(rnd() * size, rnd() * size, 1 + rnd() * 4, 0, 7); g.fill(); }
  g.strokeStyle = '#7a4a1c'; g.lineWidth = 10; g.strokeRect(5, 5, size - 10, size - 10);
  return tex(c, false);
}
// the round grille of a vent
export function grilleTex(size = 128) {
  const [c, g] = canvas(size);
  g.clearRect(0, 0, size, size);
  g.strokeStyle = '#ffffff'; g.lineWidth = 5;
  for (let r = size * 0.48; r > 6; r -= 12) { g.beginPath(); g.arc(size / 2, size / 2, r, 0, 7); g.stroke(); }
  g.lineWidth = 6;
  for (let a = 0; a < 4; a++) { g.beginPath(); g.moveTo(size / 2, size / 2); g.lineTo(size / 2 + Math.cos(a * Math.PI / 2) * size / 2, size / 2 + Math.sin(a * Math.PI / 2) * size / 2); g.stroke(); }
  return tex(c, false);
}
// a soft round puff (steam, air)
export function puffTex(size = 64) {
  const [c, g] = canvas(size);
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  return tex(c, false);
}
// cork (the flags stand on round cork coasters)
export function corkTex(size = 128) {
  const [c, g] = canvas(size);
  g.fillStyle = '#b98a55'; g.fillRect(0, 0, size, size);
  const rnd = mulberry32(121);
  for (let i = 0; i < 1400; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(90,55,25,0.35)' : 'rgba(230,190,140,0.3)'; g.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 3, 1 + rnd() * 3); }
  return tex(c);
}

// the pictures on the walls
export function pictureTex(kind, w = 192, h = 192) {
  const [c, g] = canvas(w, h);
  const rnd = mulberry32(130 + kind.length * 7);
  const bg = (col) => { g.fillStyle = col; g.fillRect(0, 0, w, h); };
  switch (kind) {
    case 'calendar': {
      bg('#fbfaf5');
      g.fillStyle = '#d0352b'; g.fillRect(0, 0, w, h * 0.22);
      g.fillStyle = '#fff'; g.font = `bold ${h * 0.13}px sans-serif`; g.textAlign = 'center'; g.fillText('12', w / 2, h * 0.16);
      g.fillStyle = '#555';
      for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) g.fillRect(12 + j * (w - 24) / 7, h * 0.3 + i * h * 0.13, (w - 24) / 7 - 6, h * 0.08);
      g.fillStyle = '#d0352b'; g.fillRect(12 + 3 * (w - 24) / 7, h * 0.3 + 2 * h * 0.13, (w - 24) / 7 - 6, h * 0.08);
      break;
    }
    case 'clock': {
      bg('#00000000'); g.clearRect(0, 0, w, h);
      g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.47, 0, 7); g.fill();
      g.strokeStyle = '#333'; g.lineWidth = 8; g.stroke();
      g.fillStyle = '#333';
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillRect(w / 2 + Math.cos(a) * w * 0.38 - 3, h / 2 + Math.sin(a) * w * 0.38 - 3, 6, 6); }
      g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2, h * 0.18); g.stroke();
      g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w * 0.72, h * 0.6); g.stroke();
      break;
    }
    case 'landscape': case 'sea': {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#7fb2e5'); sky.addColorStop(1, '#f6d7a7');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff2b0'; g.beginPath(); g.arc(w * 0.7, h * 0.3, 14, 0, 7); g.fill();
      if (kind === 'sea') {
        g.fillStyle = '#2f6f9e'; g.fillRect(0, h * 0.55, w, h);
        g.fillStyle = 'rgba(255,255,255,0.5)';
        for (let i = 0; i < 12; i++) g.fillRect(rnd() * w, h * 0.6 + rnd() * h * 0.35, 14, 2);
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.3, h * 0.52); g.lineTo(w * 0.3, h * 0.3); g.lineTo(w * 0.42, h * 0.5); g.fill();
      } else {
        g.fillStyle = '#5e8c4a'; g.beginPath(); g.moveTo(0, h * 0.65);
        for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.6 - Math.sin(x * 0.03) * 18);
        g.lineTo(w, h); g.lineTo(0, h); g.fill();
        g.fillStyle = '#3f6a33'; for (let i = 0; i < 5; i++) { const x = rnd() * w; g.beginPath(); g.moveTo(x, h * 0.75); g.lineTo(x - 10, h * 0.9); g.lineTo(x + 10, h * 0.9); g.fill(); }
      }
      break;
    }
    case 'portrait': {
      bg('#3b2a20');
      g.fillStyle = '#6d4a36'; g.beginPath(); g.ellipse(w / 2, h * 0.95, w * 0.38, h * 0.32, 0, 0, 7); g.fill();
      g.fillStyle = '#e9c19e'; g.beginPath(); g.ellipse(w / 2, h * 0.42, w * 0.18, h * 0.22, 0, 0, 7); g.fill();
      g.fillStyle = '#2a1a10'; g.beginPath(); g.ellipse(w / 2, h * 0.27, w * 0.2, h * 0.1, 0, 0, 7); g.fill();
      g.fillStyle = '#222'; g.fillRect(w * 0.43, h * 0.4, 6, 6); g.fillRect(w * 0.54, h * 0.4, 6, 6);
      break;
    }
    case 'rocket': {
      bg('#1d2a5a');
      g.fillStyle = '#fff'; for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, rnd() * h, 2, 2);
      g.fillStyle = '#e8e8ef'; g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.12, h * 0.3, 0, 0, 7); g.fill();
      g.fillStyle = '#d33'; g.beginPath(); g.moveTo(w / 2, h * 0.12); g.lineTo(w * 0.42, h * 0.3); g.lineTo(w * 0.58, h * 0.3); g.fill();
      g.fillStyle = '#3aa0ff'; g.beginPath(); g.arc(w / 2, h * 0.42, 10, 0, 7); g.fill();
      g.fillStyle = '#ffb02e'; g.beginPath(); g.moveTo(w * 0.44, h * 0.8); g.lineTo(w / 2, h * 0.97); g.lineTo(w * 0.56, h * 0.8); g.fill();
      break;
    }
    default: {
      // a child's drawing: a house, the sun, a stick figure
      bg('#fffef8');
      g.lineWidth = 5;
      g.strokeStyle = '#e0402a'; g.strokeRect(w * 0.2, h * 0.5, w * 0.35, h * 0.32);
      g.beginPath(); g.moveTo(w * 0.17, h * 0.5); g.lineTo(w * 0.375, h * 0.3); g.lineTo(w * 0.58, h * 0.5); g.stroke();
      g.strokeStyle = '#f5b800'; g.beginPath(); g.arc(w * 0.8, h * 0.2, 16, 0, 7); g.stroke();
      g.strokeStyle = '#2c8a3a'; g.beginPath(); g.moveTo(0, h * 0.84); g.lineTo(w, h * 0.84); g.stroke();
      g.strokeStyle = '#2a4ad8'; g.beginPath(); g.arc(w * 0.75, h * 0.55, 8, 0, 7); g.moveTo(w * 0.75, h * 0.6); g.lineTo(w * 0.75, h * 0.74);
      g.lineTo(w * 0.7, h * 0.82); g.moveTo(w * 0.75, h * 0.74); g.lineTo(w * 0.8, h * 0.82); g.moveTo(w * 0.68, h * 0.65); g.lineTo(w * 0.82, h * 0.65); g.stroke();
    }
  }
  return tex(c, false);
}
