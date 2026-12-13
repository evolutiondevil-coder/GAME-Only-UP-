// THE JUNGLE: its own plants, built with the shared foliage (vegetation.js) so
// they sway and take a colour per plant like the others. Unit scale, the base
// at y = 0; each has a cheap far twin ("Lo").
//   jtree   a rain forest tree: tall trunk, a broad, lumpy, flat crown, vines
//   kapok   a giant over the rest: a pale trunk with buttress roots and an umbrella crown
//   banana  big arching leaves on a short stem (the undergrowth)
//   bamboo  a clump of tall thin canes with leaves at the top
import * as THREE from 'three';
import { paint, blob, trunk, join, crownShade } from '../real/vegetation.js';

// a part in one fixed colour (not tinted per plant: aLeaf = 0)
function solid(g, hex, shade = null) {
  g = paint(g, 0);
  const c = new THREE.Color(hex), col = g.attributes.color, p = g.attributes.position;
  g.computeBoundingBox();
  const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y;
  for (let i = 0; i < col.count; i++) {
    const k = shade ? shade((p.getY(i) - y0) / Math.max(0.01, y1 - y0)) : 1;
    col.setXYZ(i, c.r * k, c.g * k, c.b * k);
  }
  return g;
}
// a strip of leaf along a curve, seen from both sides and lit from above (like the ferns)
function leaf(len, wid, a, rise, droop, y0, seg = 5) {
  const ca = Math.cos(a), sa = Math.sin(a);
  const P = (u, side) => {
    const along = u * len, up = y0 + Math.sin(u * 2.1) * rise - u * u * droop, half = side * wid * Math.sin(Math.PI * Math.min(1, u * 1.05 + 0.04));
    return [ca * along - sa * half, up, sa * along + ca * half];
  };
  const v = [];
  for (let i = 0; i <= seg; i++) v.push(...P(i / seg, -1), ...P(i / seg, 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  const id = [];
  for (let i = 0; i < seg; i++) { const q = i * 2; id.push(q, q + 1, q + 2, q + 2, q + 1, q + 3, q + 2, q + 1, q, q + 3, q + 1, q + 2); }
  g.setIndex(id);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2));
  return g;
}
// a thin hanging vine
function vine(x, z, y1, len, r = 0.035) {
  const g = new THREE.CylinderGeometry(r, r * 0.6, len, 4, 1, true).translate(x, y1 - len / 2, z);
  g.computeVertexNormals();
  return g;
}

export function jungleSpecies() {
  const S = {};
  const BARK = '#5e4e3c', PALE = '#7f7766', CANE = '#9aae48';
  // the rain forest tree
  const tc = [[0, 5.2, 0, 1.55, 0.7, 1.55], [1.35, 4.85, 0.45, 1.05, 0.62, 1.05], [-1.25, 5.0, -0.55, 1.1, 0.64, 1.1], [0.25, 5.65, -1.05, 0.95, 0.55, 0.95]];
  S.jtree = join([
    solid(trunk(0.2, 0.12, 4.9, 7), BARK, (h) => 0.75 + 0.35 * h),
    ...tc.map(([x, y, z, sx, sy, sz], i) => paint(blob(1, sx, sy, sz, 1.7 + i * 1.9, x, y, z), 1, crownShade)),
    paint(vine(0.9, 0.6, 4.6, 2.4), 1, () => 0.5),
    paint(vine(-0.8, -0.3, 4.7, 3.1), 1, () => 0.5),
    paint(vine(0.2, -1.0, 5.0, 1.9), 1, () => 0.5),
  ]);
  S.jtreeLo = join([
    solid(trunk(0.2, 0.12, 4.9, 4), BARK),
    ...tc.slice(0, 3).map(([x, y, z, sx, sy, sz], i) => paint(blob(0, sx * 1.05, sy, sz * 1.05, 2.3 + i, x, y, z), 1, crownShade)),
  ]);
  // the giant: a pale trunk, buttress roots, an umbrella of a crown
  const buttress = [];
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.4, ca = Math.cos(a), sa = Math.sin(a);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([ca * 0.12, 1.4, sa * 0.12, ca * 0.12, 0, sa * 0.12, ca * 0.85, -0.05, sa * 0.85], 3));
    g.setIndex([0, 1, 2, 2, 1, 0]);
    g.computeVertexNormals();
    buttress.push(solid(g, PALE, () => 0.8));
  }
  const kc = [[0, 7.05, 0, 2.0, 0.55, 2.0], [1.75, 6.8, 0.35, 1.25, 0.5, 1.25], [-1.55, 6.9, 0.7, 1.3, 0.5, 1.3], [0.15, 6.75, -1.7, 1.25, 0.48, 1.25]];
  S.kapok = join([
    solid(trunk(0.24, 0.13, 6.9, 7), PALE, (h) => 0.8 + 0.3 * h),
    ...buttress,
    ...kc.map(([x, y, z, sx, sy, sz], i) => paint(blob(1, sx, sy, sz, 3.1 + i * 1.3, x, y, z), 1, crownShade)),
    paint(vine(1.2, -0.4, 6.6, 3.4), 1, () => 0.5),
    paint(vine(-1.0, 0.9, 6.7, 2.6), 1, () => 0.5),
  ]);
  S.kapokLo = join([
    solid(trunk(0.24, 0.13, 6.9, 4), PALE),
    ...kc.slice(0, 3).map(([x, y, z, sx, sy, sz], i) => paint(blob(0, sx * 1.05, sy, sz * 1.05, 4.1 + i, x, y, z), 1, crownShade)),
  ]);
  // big arching leaves
  const bl = [paint(trunk(0.09, 0.07, 0.85, 6), 1, () => 0.55)];
  for (let k = 0; k < 6; k++) bl.push(paint(leaf(1.5 - (k % 2) * 0.25, 0.3, k * 1.047 + 0.3, 0.5, 0.45, 0.8), 1, (h) => 0.6 + 0.5 * h));
  S.banana = join(bl);
  // a clump of bamboo
  const bb = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 2.39996, r = 0.12 + 0.2 * ((k * 5) % 7) / 7, h = 5.5 + ((k * 3) % 5) * 0.8;
    const lean = 0.25 + 0.12 * (k % 3);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const g = new THREE.CylinderGeometry(0.045, 0.06, h, 5, 1, true).translate(0, h / 2, 0);
    // lean it outwards
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = y / h; p.setXYZ(i, p.getX(i) + x + Math.cos(a) * lean * t * t * 1.4, y, p.getZ(i) + z + Math.sin(a) * lean * t * t * 1.4); }
    g.computeVertexNormals();
    bb.push(solid(g, CANE, (t) => 0.7 + 0.4 * t));
    // sprays of narrow leaves along the top of the cane
    const tx = x + Math.cos(a) * lean * 1.4, tz = z + Math.sin(a) * lean * 1.4;
    for (let j = 0; j < 3; j++) {
      const u = 0.62 + j * 0.15, lx = x + (tx - x) * u * u, lz = z + (tz - z) * u * u;
      const g = leaf(0.9, 0.09, a + j * 2.1 + k, 0.1, 0.5, 0, 3).translate(lx, h * u, lz);
      bb.push(paint(g, 1, (hh) => 0.6 + 0.5 * hh));
    }
  }
  S.bamboo = join(bb);
  // the same clump far away: thinner canes, one spray of leaves each
  const bl2 = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 2.39996, r = 0.12 + 0.2 * ((k * 5) % 7) / 7, h = 5.5 + ((k * 3) % 5) * 0.8;
    const lean = 0.25 + 0.12 * (k % 3);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const g = new THREE.CylinderGeometry(0.06, 0.08, h, 3, 1, true).translate(0, h / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = y / h; p.setXYZ(i, p.getX(i) + x + Math.cos(a) * lean * t * t * 1.4, y, p.getZ(i) + z + Math.sin(a) * lean * t * t * 1.4); }
    g.computeVertexNormals();
    bl2.push(solid(g, CANE, (t) => 0.7 + 0.4 * t));
    const tx = x + Math.cos(a) * lean * 1.4, tz = z + Math.sin(a) * lean * 1.4, u = 0.82;
    const lg = leaf(1.1, 0.12, a + k, 0.1, 0.5, 0, 2).translate(x + (tx - x) * u * u, h * u, z + (tz - z) * u * u);
    bl2.push(paint(lg, 1, (hh) => 0.6 + 0.5 * hh));
  }
  S.bambooLo = join(bl2);
  return S;
}

// the colours of the jungle's leaves (now and then a tree in flower)
const LEAVES = ['#2f6b2a', '#3b7a2e', '#285e26', '#4a8a34', '#356f2c', '#5a9a3a', '#447f30', '#2c5f30'];
const UNDER = ['#3f8a34', '#4f9a3a', '#36782e', '#5aa040', '#2f6e2c'];
const BLOOMS = ['#e2603a', '#f2c040', '#d65a9a', '#f08a3a'];
export function jungleColor(kind, rnd) {
  if ((kind === 'jtree' || kind === 'jtreeLo' || kind === 'kapok') && rnd() < 0.04) return new THREE.Color(BLOOMS[Math.floor(rnd() * BLOOMS.length)]);
  const list = kind === 'banana' || kind === 'fern' || kind === 'bush' ? UNDER : LEAVES;
  const c = new THREE.Color(list[Math.floor(rnd() * list.length)]);
  c.offsetHSL((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.05);
  return c;
}
