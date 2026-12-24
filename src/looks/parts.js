// What the hats and the things on the back are made of: the modelled pieces
// (art/sculta/, packed by tools/models.mjs) and bands, straps and cords bent
// to a hero's own shape (looks/measure.js), all with one material whose
// colour, roughness and glow ride on the vertices: whatever it is, one draw.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { modelParts } from '../real/models.js';
import { uberMaterial, uberAttrs } from '../heroes/paint.js';
import { LOOKS_MODELS } from './looksModels.js';
import { BACK_MODELS } from '../back/backModels.js';

// the materials: "kind::rrggbb" -> [roughness, metalness]
const KIND = {
  cloth: [0.82, 0], cord: [0.7, 0], strap: [0.75, 0], wool: [0.95, 0], fur: [1, 0], paper: [0.62, 0], felt: [0.9, 0], leather: [0.5, 0], plastic: [0.38, 0.1],
  metal: [0.32, 0.85], gold: [0.24, 0.95], gem: [0.12, 0.1], pearl: [0.3, 0], velvet: [0.88, 0], horn: [0.55, 0], char: [0.8, 0.2], leaf: [0.6, 0],
};
export function lookMat(key) {
  const [kind, hex] = key.split('::'), c = parseInt(hex, 16);
  if (kind === 'glow') return new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: 2.0, roughness: 0.4 });
  const [r, m] = KIND[kind] || [0.6, 0];
  return new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
}
/** a geometry in a material's colours, ready to be welded with others (only position and normal are kept) */
export function painted(g, key) {
  const o = g.index ? g : mergeVertices(g), out = new THREE.BufferGeometry(), m = lookMat(key);
  if (!o.attributes.normal) o.computeVertexNormals();
  out.setAttribute('position', o.attributes.position); out.setAttribute('normal', o.attributes.normal); out.setIndex(o.index);
  uberAttrs(out, m, 'std', o.attributes.position.count);
  m.dispose();
  return out;
}
/** the pieces of a model by material: [{ mat, geo }], indexed (shared: clone before bending) */
const _pieces = new Map();
export function piecesOf(name) {
  let p = _pieces.get(name);
  if (!p) {
    p = modelParts(LOOKS_MODELS[name] || BACK_MODELS[name], () => [1, 1]);
    for (const q of p) if (!q.geo.index) { q.geo.deleteAttribute('uv'); const g = mergeVertices(q.geo); q.geo.dispose(); q.geo = g; }
    _pieces.set(name, p);
  }
  return p;
}
/** several painted geometries as one (they are given back to the system) */
export function welded(list) {
  const g = mergeGeometries(list);
  for (const q of list) q.dispose();
  return g;
}
/** a modelled look whole, as one geometry (shared: clone it for a wearer) */
const _whole = new Map();
export function wholeOf(name) {
  let g = _whole.get(name);
  if (!g) _whole.set(name, g = welded(piecesOf(name).map((q) => painted(q.geo.clone(), q.mat))));
  return g;
}
export const lookMesh = (geo) => new THREE.Mesh(geo, uberMaterial('std', true));
/** the other side's copy (x -> -x) */
export function mirror(g) {
  for (const k of ['position', 'normal']) { const a = g.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }
  const ix = g.index;
  if (ix) for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, t); }
  return g;
}

// ---------------------------------------------------------------- bands and cords
const _t = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();
/** a band along points: P the points on the body, N which way is out at each;
 *  w its width, t its thickness; a rounded outside; closed: a ring; end: narrower at the ends */
export function ribbon(P, N, w, t, { closed = false, end = 1 } = {}) {
  const S = [[-0.5, 0], [-0.5, 0.55], [-0.32, 1], [0.32, 1], [0.5, 0.55], [0.5, 0]], K = S.length, n = P.length, pos = [], idx = [];
  for (let i = 0; i < n; i++) {
    const a = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    _t.subVectors(b, a).normalize(); _n.copy(N[i]).addScaledVector(_t, -N[i].dot(_t)).normalize(); _b.crossVectors(_t, _n);
    const u = closed ? 0.5 : i / (n - 1), k = end + (1 - end) * Math.min(1, Math.min(u, 1 - u) * 7);
    for (const [x, y] of S) pos.push(P[i].x + _b.x * x * w * k + _n.x * y * t, P[i].y + _b.y * x * w * k + _n.y * y * t, P[i].z + _b.z * x * w * k + _n.z * y * t);
  }
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) for (let k = 0; k < K; k++) {
    const a = i * K + k, b = i * K + (k + 1) % K, c = ((i + 1) % n) * K + k, d = ((i + 1) % n) * K + (k + 1) % K;
    idx.push(a, b, c, b, d, c);
  }
  if (!closed) for (const [o, f] of [[0, 1], [(n - 1) * K, 0]]) for (let k = 1; k < K - 1; k++) idx.push(o, o + (f ? k + 1 : k), o + (f ? k : k + 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** a round cord along points */
export function cord(P, r, closed = false, k = 5) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, closed), P.length * (closed ? 1 : 2), r, k, closed);
}
