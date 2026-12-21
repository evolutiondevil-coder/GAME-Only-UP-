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

// roughness, metalness and how much a kind glows (its colour as light)
const PBR = {
  metal: [0.32, 1, 0], paint: [0.6, 0, 0], matte: [0.92, 0, 0], gloss: [0.18, 0, 0], plastic: [0.34, 0, 0],
  foam: [1, 0, 0], fabric: [0.95, 0, 0], rubber: [0.8, 0, 0], leather: [0.5, 0, 0], glow: [1, 0, 1.4],
};
const tmpC = new THREE.Color();
function paint(g, hex, pbr) {
  tmpC.set(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3), pb = new Float32Array(n * 2), em = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
    pb[i * 2] = pbr[0]; pb[i * 2 + 1] = pbr[1];
    em[i * 3] = tmpC.r * pbr[2]; em[i * 3 + 1] = tmpC.g * pbr[2]; em[i * 3 + 2] = tmpC.b * pbr[2];
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aPbr', new THREE.BufferAttribute(pb, 2));
  g.setAttribute('aEmis', new THREE.BufferAttribute(em, 3));
}

// the shared material (with `patch` added to its shader: the platforms' rim light)
export function gymUber(patch, key) {
  const m = uberMaterial('std');
  if (patch) {
    const base = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => { base(sh, r); patch(sh); };
    m.customProgramCacheKey = () => 'gymUber-' + key;
  }
  return m;
}

export class UberBatcher {
  // matOf(key): a named material; uber: the shared one
  constructor(matOf, uber) { this.matOf = matOf; this.uber = uber; this.b = new Map(); }
  add(mat, geo) {
    if (VC_ALIAS[mat]) mat = VC_ALIAS[mat][0] + ':' + VC_ALIAS[mat][1];
    const i = mat.indexOf(':#');
    const g = clean(geo);
    let key = mat;
    if (i > 0) {
      key = '#uber';
      paint(g, mat.slice(i + 1), PBR[mat.slice(0, i)] || PBR.paint);
    }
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
