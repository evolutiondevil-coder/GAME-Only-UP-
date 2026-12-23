// Woods in three levels of detail, plant by plant. A plant near the camera is
// the full model, further away the coarse one of its kind ("Lo"), and past
// that a picture of it: one card that turns to the camera. (By whole groups, a
// stretch of 160 m stood in full leaf as long as its nearest tree was near:
// on the river and in the jungle hundreds of thousands of leaves smaller than
// a pixel, the dearest thing a phone can be given to draw.)
//   near the camera: one InstancedMesh per kind and level, filled anew when the
//     camera has gone a few steps;
//   the pictures: all plants of a square of land in one draw whatever their
//     kind; those that stand near now as models fold up in the vertex shader.
import * as THREE from 'three';
import { foliageMaterial } from './vegetation.js';
import { leafAtlas } from './leafAtlas.js';

const STEP = 3;              // m the camera goes before the plants are sorted again
const CELL = 32, CHUNK = 300;
const COLS = 4, ROWS = 2, S = 256;   // the pictures: 8 kinds of 256 × 256

// how far (m) a plant of height h is drawn with its full model, and with any model (the shader has the same: see vegetation.js)
export const LOD = {
  low: { hi: [2.6, 9, 32], lo: [13, 34, 85], small: 75 },
  medium: { hi: [3.6, 14, 48], lo: [18, 45, 135], small: 105 },
  high: { hi: [5.5, 20, 75], lo: [24, 60, 190], small: 135 },
};
const reach = ([k, a, b], h) => Math.max(a, Math.min(b, k * h));

/** the pictures of some plants seen from the side: { texture, pic: kind → [tile, half width, bottom, top] } */
function takePictures(renderer, kinds) {
  const rt = new THREE.WebGLRenderTarget(COLS * S, ROWS * S, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera();
  const mat = new THREE.MeshBasicMaterial({ map: leafAtlas(), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const mesh = new THREE.Mesh(undefined, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const keep = { rt: renderer.getRenderTarget(), auto: renderer.autoClear, a: renderer.getClearAlpha(), c: renderer.getClearColor(new THREE.Color()) };
  renderer.autoClear = false;
  renderer.setClearColor(0x6a6a5c, 0);        // (what the leaves' edges fade into in the small sizes)
  rt.scissorTest = true;
  rt.scissor.set(0, 0, COLS * S, ROWS * S); rt.viewport.set(0, 0, COLS * S, ROWS * S);
  renderer.setRenderTarget(rt);
  renderer.clear();
  const pic = new Map();
  kinds.forEach(([kind, geo], i) => {
    geo.computeBoundingBox();
    const b = geo.boundingBox, w = Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), y0 = Math.max(b.min.y, -0.05), y1 = b.max.y, yc = (y0 + y1) / 2;
    const H = Math.max(w, (y1 - y0) / 2) * 1.04;
    Object.assign(cam, { left: -H, right: H, top: H, bottom: -H, near: 0.1, far: 100 });
    cam.position.set(0, yc, 50); cam.updateProjectionMatrix();
    mesh.geometry = geo;
    const x = (i % COLS) * S, y = Math.floor(i / COLS) * S;
    rt.scissor.set(x, y, S, S); rt.viewport.set(x, y, S, S);
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    pic.set(kind, [i, w, y0, y1]);
  });
  renderer.setRenderTarget(keep.rt); renderer.autoClear = keep.auto; renderer.setClearColor(keep.c, keep.a);
  mat.dispose();
  return { texture: rt.texture, pic };
}

export class PlantLod {
  /**
   * forest: the plants (Forest.add); foliage: foliageMaterial()
   * as: kind → the kind whose picture it takes (the coarse trees of far woods are the same trees)
   * small: kinds that are left out far away instead (grass, ferns, reeds)
   */
  constructor(scene, renderer, forest, foliage, { quality = 'medium', as = {}, small = [] } = {}) {
    this.scene = scene; this.S = forest.S; this.material = foliage.material;
    const Q = this.Q = LOD[quality] || LOD.medium;
    // ---- the plants, in plain arrays
    const kinds = this.kinds = [], byKind = new Map(), cells = this.cells = new Map(), chunks = new Map();
    let n = 0;
    for (const g of forest.groups.values()) n += g.items.length;
    this.mat = new Float32Array(n * 16); this.col = new Float32Array(n * 3);
    this.at = new Float32Array(n * 5);         // the middle of the plant, the reach of its full model and of any
    this.kindOf = new Uint8Array(n);
    const pics = [...new Set([...forest.groups.values()].map((g) => g.kind).filter((k) => !small.includes(k)).map((k) => as[k] || k))];
    if (pics.length > COLS * ROWS) throw new Error('too many kinds of plants for the pictures: ' + pics.length);
    const { texture, pic } = takePictures(renderer, pics.map((k) => [k, this.S[k]]));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), v = new THREE.Vector3();
    let o = 0;
    for (const g of forest.groups.values()) {
      if (!byKind.has(g.kind)) {
        const lo = this.S[g.kind + 'Lo'], sm = small.includes(g.kind), P = sm ? null : pic.get(as[g.kind] || g.kind), geo = this.S[g.kind];
        geo.computeBoundingBox();
        byKind.set(g.kind, kinds.length);
        kinds.push({ kind: g.kind, small: sm, pic: P, cast: false, y0: P ? P[2] : geo.boundingBox.min.y, y1: P ? P[3] : geo.boundingBox.max.y, sets: lo ? [this.level(this.S[g.kind]), this.level(lo)] : [null, this.level(this.S[g.kind])] });
      }
      const ki = byKind.get(g.kind), K = kinds[ki];
      if ((g.area === 'plaza' || g.area.startsWith('near')) && !K.small) K.cast = true;
      for (const it of g.items) {
        m4.compose(p.set(it.x, it.y, it.z), q.setFromEuler(e.set(0, it.yaw, 0)), v.set(it.s * it.sx, it.s, it.s * it.sz));
        this.mat.set(m4.elements, o * 16);
        this.col[o * 3] = it.c.r; this.col[o * 3 + 1] = it.c.g; this.col[o * 3 + 2] = it.c.b;
        const h = (K.y1 - K.y0) * it.s, a = o * 5;
        this.at[a] = it.x; this.at[a + 1] = it.y + (K.y0 + K.y1) / 2 * it.s; this.at[a + 2] = it.z;
        this.at[a + 3] = reach(Q.hi, h); this.at[a + 4] = K.small ? Q.small : reach(Q.lo, h);
        this.kindOf[o] = ki;
        const ck = Math.floor(it.x / CELL) * 100003 + Math.floor(it.z / CELL);
        if (!cells.has(ck)) cells.set(ck, []);
        cells.get(ck).push(o);
        if (K.pic) {
          const hk = Math.floor(it.x / CHUNK) * 100003 + Math.floor(it.z / CHUNK);
          if (!chunks.has(hk)) chunks.set(hk, []);
          chunks.get(hk).push([o, it, K]);
        }
        o++;
      }
    }
    for (const K of kinds) for (const L of K.sets) if (L) this.fit(L, K, 48);
    this.uLod = { value: new THREE.Vector3(1e6, 0, 0) };
    this.far = foliageMaterial({ picture: texture, uLod: this.uLod, reach: Q.lo });
    this.buildPictures(chunks);
    this.R = Math.max(Q.lo[2], Q.small);
  }

  // ---------------------------------------------------------------- the pictures
  buildPictures(chunks) {
    this.chunks = [];
    const quad = new THREE.BufferGeometry(), F = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    quad.setAttribute('position', F([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    quad.setAttribute('normal', F([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    quad.setAttribute('uv', F([0, 0, 1, 0, 1, 1, 0, 1], 2));
    quad.setAttribute('color', F(new Array(12).fill(1), 3));
    quad.setAttribute('aLeaf', F([1, 1, 1, 1], 1));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    for (const list of chunks.values()) {
      const g = new THREE.BufferGeometry(), n = list.length, aPic = new Float32Array(n * 4);
      for (const k of Object.keys(quad.attributes)) g.setAttribute(k, quad.attributes[k]);
      g.setIndex(quad.index);
      const m = new THREE.InstancedMesh(g, this.far.material, n), M = m.instanceMatrix.array, C = new Float32Array(n * 3);
      const box = new THREE.Box3(), p = new THREE.Vector3();
      list.forEach(([o, it, K], i) => {
        const w = it.s * (it.sx + it.sz) / 2, r = K.pic[1] * w;
        M[i * 16] = w; M[i * 16 + 5] = it.s; M[i * 16 + 10] = w; M[i * 16 + 12] = it.x; M[i * 16 + 13] = it.y; M[i * 16 + 14] = it.z; M[i * 16 + 15] = 1;
        for (let j = 0; j < 3; j++) C[i * 3 + j] = this.col[o * 3 + j];
        aPic.set(K.pic, i * 4);
        box.expandByPoint(p.set(it.x - r, it.y + K.y0 * it.s, it.z - r)); box.expandByPoint(p.set(it.x + r, it.y + K.y1 * it.s, it.z + r));
      });
      g.setAttribute('aPic', new THREE.InstancedBufferAttribute(aPic, 4));
      m.instanceColor = new THREE.InstancedBufferAttribute(C, 3);
      m.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      m.matrixAutoUpdate = false;
      this.scene.add(m);
      this.chunks.push(m);
    }
  }

  // ---------------------------------------------------------------- the models near the camera
  level(geo) { return { geo, mesh: null, cap: 0, list: [], n: 0, was: [], wasN: -1 }; }
  fit(L, K, cap) {
    if (L.mesh) { this.scene.remove(L.mesh); L.mesh.dispose(); }
    const m = L.mesh = new THREE.InstancedMesh(L.geo, this.material, cap);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.count = 0; m.visible = false;
    m.frustumCulled = false; m.matrixAutoUpdate = false;
    m.receiveShadow = true; m.castShadow = K.cast;
    L.cap = cap; L.wasN = -1;
    this.scene.add(m);
  }
  update(cam) {
    const c = this.uLod.value;
    if (c.distanceToSquared(cam) < STEP * STEP) return;
    c.copy(cam);
    const { at, kindOf, kinds, cells, R } = this;
    for (const K of kinds) for (const L of K.sets) if (L) L.n = 0;
    const i1 = Math.floor((cam.x + R) / CELL), j1 = Math.floor((cam.z + R) / CELL);
    for (let i = Math.floor((cam.x - R) / CELL); i <= i1; i++) for (let j = Math.floor((cam.z - R) / CELL); j <= j1; j++) {
      const list = cells.get(i * 100003 + j);
      if (!list) continue;
      for (const o of list) {
        const a = o * 5, dx = at[a] - cam.x, dy = at[a + 1] - cam.y, dz = at[a + 2] - cam.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= at[a + 4] * at[a + 4]) continue;
        const s = kinds[kindOf[o]].sets, L = s[0] && d2 < at[a + 3] * at[a + 3] ? s[0] : s[1];
        L.list[L.n++] = o;
      }
    }
    for (const K of kinds) for (const L of K.sets) if (L) this.fill(L, K);
  }
  fill(L, K) {
    const n = L.n, list = L.list, was = L.was;
    let same = n === L.wasN;
    for (let i = 0; same && i < n; i++) if (list[i] !== was[i]) same = false;
    if (same) return;
    if (n > L.cap) this.fit(L, K, Math.ceil(n * 1.4));
    const m = L.mesh, M = m.instanceMatrix, C = m.instanceColor, A = M.array, B = C.array, mat = this.mat, col = this.col;
    for (let i = 0; i < n; i++) {
      const o = list[i], a = o * 16, b = i * 16;
      for (let k = 0; k < 16; k++) A[b + k] = mat[a + k];
      B[i * 3] = col[o * 3]; B[i * 3 + 1] = col[o * 3 + 1]; B[i * 3 + 2] = col[o * 3 + 2];
      was[i] = o;
    }
    L.wasN = n;
    m.count = n; m.visible = n > 0;
    if (!n) return;
    M.clearUpdateRanges(); M.addUpdateRange(0, n * 16); M.needsUpdate = true;
    C.clearUpdateRanges(); C.addUpdateRange(0, n * 3); C.needsUpdate = true;
  }
}
