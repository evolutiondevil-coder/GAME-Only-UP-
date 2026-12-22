// THE TITAN'S GYM: pieces merged into as few draws as can be. Every plain
// "kind:#colour" piece (rubber, metal, paint, plastic, fabric, leather...)
// goes into one shared material that reads its colour, roughness, metalness
// and glow from the vertices (like the heroes' merged parts); a named,
// textured material (wood, a grille, the light strips) keeps its own draw.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clean } from '../real/geometry.js';
import { VC_ALIAS } from '../house/houseMats.js';
import { uberMaterial } from '../heroes/paint.js';
import { indoor, GRAIN_OF } from '../real/indoor.js';

// roughness, metalness and how much a kind glows (its colour as light)
const PBR = {
  metal: [0.32, 1, 0], paint: [0.6, 0, 0], matte: [0.92, 0, 0], gloss: [0.18, 0, 0], plastic: [0.34, 0, 0],
  foam: [1, 0, 0], fabric: [0.95, 0, 0], rubber: [0.8, 0, 0], leather: [0.5, 0, 0], glow: [1, 0, 1.4], stone: [0.34, 0, 0],
  wax: [0.45, 0, 0], paper: [0.85, 0, 0], leaf: [0.7, 0, 0], thread: [0.9, 0, 0],
};
const tmpC = new THREE.Color();
function paint(g, hex, pbr, grain) {
  tmpC.set(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3), pb = new Float32Array(n * 2), em = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
    pb[i * 2] = Math.min(0.97, pbr[0]) + grain; pb[i * 2 + 1] = pbr[1];   // (the whole part: what it is made of, see indoor.js)
    em[i * 3] = tmpC.r * pbr[2]; em[i * 3 + 1] = tmpC.g * pbr[2]; em[i * 3 + 2] = tmpC.b * pbr[2];
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPbr', new THREE.BufferAttribute(pb, 2));
  g.setAttribute('aEmis', new THREE.BufferAttribute(em, 3));
}

// the shared material (o: indoor.js, its room light and the platforms' rim light)
export const gymUber = (o = {}) => indoor(uberMaterial('std'), { grain: 'attr', ...o });

// the grain of a piece of wood runs along its longest side, and no two pieces are cut from the same place
function grainUV(g, k, n) {
  g.computeBoundingBox();
  const p = g.attributes.position, q = g.attributes.normal, uv = g.attributes.uv, s = g.boundingBox.getSize(new THREE.Vector3()).toArray();
  const L = s[0] >= s[1] && s[0] >= s[2] ? 0 : s[1] >= s[2] ? 1 : 2, at = [p.getX, p.getY, p.getZ].map((f) => f.bind(p)), nr = [q.getX, q.getY, q.getZ].map((f) => f.bind(q));
  const ou = (n * 0.618) % 1, ov = (n * 0.381) % 1, A = [0, 1, 2].filter((i) => i !== L);
  for (let i = 0; i < p.count; i++) {
    const m = nr.map((f) => Math.abs(f(i))), end = m[L] > Math.max(m[A[0]], m[A[1]]), v = end || m[A[0]] <= m[A[1]] ? A[0] : A[1];
    uv.setXY(i, at[end ? A[1] : L](i) / k[0] + ou, at[v](i) / k[1] + ov);
  }
}

export class UberBatcher {
  // matOf(key): a named material; uber: the shared one
  // wood: how many metres of timber one picture of it covers, along the grain and across
  constructor(matOf, uber, wood = [7, 2.6]) { this.matOf = matOf; this.uber = uber; this.wood = wood; this.b = new Map(); this.n = 1; }
  add(mat, geo) {
    if (VC_ALIAS[mat]) mat = VC_ALIAS[mat][0] + ':' + VC_ALIAS[mat][1];
    const i = mat.indexOf(':#');
    const g = clean(geo);
    let key = mat;
    if (i > 0) {
      key = '#uber';
      const k = mat.slice(0, i);
      paint(g, mat.slice(i + 1), PBR[k] || PBR.paint, GRAIN_OF[k] || 0);
    }
    if (key.startsWith('wood')) grainUV(g, this.wood, this.n++);
    if (!this.b.has(key)) this.b.set(key, []);
    this.b.get(key).push(g);
  }
  build(parent, { cast = false, receive = true } = {}) {
    const out = [];
    for (const [key, geos] of this.b) {
      // (the uber pieces carry two more attributes than the named ones)
      const m = new THREE.Mesh(mergeGeometries(geos), key === '#uber' ? this.uber : this.matOf(key));
      m.castShadow = cast; m.receiveShadow = receive;
      m.matrixAutoUpdate = false;
      parent.add(m);
      out.push(m);
    }
    this.b.clear();
    return out;
  }
}
