// THE LONG WAYS: how the pictures of a map are painted (on a canvas of 512,
// once at the start) and kept as one texture of many layers, so that all of
// the map is drawn with one material. The fourth channel of a layer says how
// much relief its picture has.
import * as THREE from 'three';

const TAU = Math.PI * 2;
export const SERIF = (px, w = 700) => `${w} ${px}px Georgia, "Noto Serif", "Times New Roman", serif`;
export const SANS = (px, w = 900) => `${w} ${px}px system-ui, Roboto, "Segoe UI", Arial, sans-serif`;

/** the brushes: g is the canvas, S its side */
export function brushes(rnd, S = 512) {
  const rr = (a, b) => a + (b - a) * rnd();
  const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, S, S); };
  const rect = (g, x, y, w, h, c, r = 0) => { g.fillStyle = c; if (r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); } else g.fillRect(x, y, w, h); };
  const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); };
  const oval = (g, x, y, a, b, t, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, t, 0, TAU); g.fill(); };
  const line = (g, pts, w, c, close) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); g.stroke(); };
  const arc = (g, x, y, r, a, b, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const star = (x, y, n, r0, r1, a = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, k) => { const r = k % 2 ? r1 : r0, e = a + (k * Math.PI) / n; return [x + Math.cos(e) * r, y + Math.sin(e) * r]; });
  // (drawn again across the edges: the picture repeats without a seam)
  const wrap = (x, y, r, fn) => { for (const a of [-S, 0, S]) for (const b of [-S, 0, S]) if (x + a > -r && x + a < S + r && y + b > -r && y + b < S + r) fn(x + a, y + b); };
  const speck = (g, n, r0, r1, cols, al = 1) => { g.globalAlpha = al; for (let i = 0; i < n; i++) { const r = rr(r0, r1), c = cols[Math.floor(rnd() * cols.length)]; wrap(rnd() * S, rnd() * S, r, (x, y) => dot(g, x, y, r, c)); } g.globalAlpha = 1; };
  const soft = (g, n, r0, r1, cols, al) => { for (let i = 0; i < n; i++) { const r = rr(r0, r1), c = cols[Math.floor(rnd() * cols.length)]; wrap(rnd() * S, rnd() * S, r, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c.length === 7 ? c + '00' : c); g.globalAlpha = al; g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }); } g.globalAlpha = 1; };
  const glow = (g, x, y, r, c, al = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c + '00'); g.globalAlpha = al; g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.globalAlpha = 1; };
  const text = (g, s, x, y, font, c, o = {}) => { g.font = font; g.textAlign = o.al || 'center'; g.textBaseline = 'middle'; g.save(); g.translate(x, y); if (o.max) { const w = g.measureText(s).width; if (w > o.max) g.scale(o.max / w, 1); } if (o.line) { g.strokeStyle = o.line; g.lineWidth = o.lw || 12; g.lineJoin = 'round'; g.strokeText(s, 0, 0); } g.fillStyle = c; g.fillText(s, 0, 0); g.restore(); };
  const cells = (g, n, m, fn) => { const w = S / n, h = S / m; for (let k = 0; k < n * m; k++) { g.save(); g.beginPath(); g.rect((k % n) * w, Math.floor(k / n) * h, w, h); g.clip(); g.translate((k % n) * w, Math.floor(k / n) * h); fn(k, w, h); g.restore(); } };
  const grad = (g, c0, c1, x0 = 0, y0 = 0, x1 = 0, y1 = S) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(0, 0, S, S); };
  const scratch = (g, n, l, cols, al, w = 1.4) => { for (let i = 0; i < n; i++) { const x = rnd() * S, y = rnd() * S, a = rnd() * TAU, q = rr(l * 0.3, l); g.globalAlpha = al * rr(0.4, 1); wrap(x, y, l, (p, r) => line(g, [[p, r], [p + Math.cos(a) * q, r + Math.sin(a) * q]], w, cols[i % cols.length])); } g.globalAlpha = 1; };
  return { S, TAU, rnd, rr, fill, rect, dot, oval, line, arc, poly, star, wrap, speck, soft, glow, text, cells, grad, scratch };
}

/** all of them as one texture: names in their order, paint: { name: (g) => … }, bump: { name: 0..1 } */
export function layerTexture(renderer, size, names, paint, bump) {
  const cv = document.createElement('canvas'), n = names.length; cv.width = cv.height = size;
  const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(size * size * 4 * n);
  names.forEach((name, i) => {
    g.setTransform(size / 512, 0, 0, size / 512, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.save(); paint[name](g); g.restore();
    const px = g.getImageData(0, 0, size, size).data, o = i * size * size * 4, a = Math.round((bump[name] || 0) * 255);
    // (upside down: the first line of a picture is the top of the thing)
    for (let y = 0; y < size; y++) data.set(px.subarray(y * size * 4, (y + 1) * size * 4), o + (size - 1 - y) * size * 4);
    for (let k = o + 3; k < o + size * size * 4; k += 4) data[k] = a;
  });
  cv.width = cv.height = 1;
  const t = new THREE.DataArrayTexture(data, size, size, n);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  // (once it is in the graphics memory the copy here is of no use)
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; };
  t.needsUpdate = true;
  return t;
}
/** a cell of a layer of n × m pictures (from the top left), a little inside its edges */
export const part = (k, n, m, e = 0.01) => { const i = k % n, j = Math.floor(k / n) % m; return [(i + e) / n, 1 - (j + 1 - e) / m, (i + 1 - e) / n, 1 - (j + e) / m]; };
