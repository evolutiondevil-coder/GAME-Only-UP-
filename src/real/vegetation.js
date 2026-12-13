// Trees, bushes, hedges, flower beds and grass for the city. Everything is
// instanced (a handful of draw calls for thousands of plants) and shares one
// foliage material: per-vertex shading (darker under the crown), a colour per
// plant, and a gentle sway in the wind.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TRUNK = new THREE.Color(0.3, 0.21, 0.14);

// paint a part: colour per vertex and the "is leaf" flag
export function paint(g, leaf, shade) {
  g.deleteAttribute('uv');
  const p = g.attributes.position, n = p.count;
  const col = new Float32Array(n * 3), lf = new Float32Array(n).fill(leaf);
  g.computeBoundingBox();
  const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y;
  for (let i = 0; i < n; i++) {
    let c;
    if (leaf) {
      // darker underneath and inside the crown, a little noise
      const h = (p.getY(i) - y0) / Math.max(0.01, y1 - y0);
      const k = shade(h) * (0.9 + 0.2 * Math.sin(p.getX(i) * 7.1 + p.getZ(i) * 5.3));
      c = [k, k, k];
    } else c = [TRUNK.r, TRUNK.g, TRUNK.b];
    col.set(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aLeaf', new THREE.BufferAttribute(lf, 1));
  return g;
}
export const crownShade = (h) => 0.45 + 0.6 * Math.pow(h, 0.8);

// a lumpy, smooth-shaded ball of leaves
export function blob(detail, sx, sy, sz, seed, x = 0, y = 0, z = 0) {
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g);
  const p = g.attributes.position;
  for (let j = 0; j < p.count; j++) {
    const X = p.getX(j), Y = p.getY(j), Z = p.getZ(j);
    const k = 1 + 0.16 * Math.sin(X * 4.3 + seed) * Math.cos(Z * 3.7 + seed * 1.7) + 0.08 * Math.sin(Y * 6.1 + seed * 2.3);
    p.setXYZ(j, X * k * sx + x, Y * k * sy + y, Z * k * sz + z);
  }
  g.computeVertexNormals();
  return g;
}
export function trunk(r0, r1, h, seg = 7) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, true).translate(0, h / 2, 0);
  g.computeVertexNormals();
  return g;
}
export function join(parts) {
  const g = mergeGeometries(parts.map((p) => (p.index ? p : mergeVertices(p))));
  return g;
}

// species: built once at unit scale, base at y = 0
function species() {
  const S = {};
  // broad-leaved tree, three overlapping crowns
  S.oak = join([
    paint(trunk(0.17, 0.11, 3.3), 0),
    paint(blob(1, 1.55, 1.25, 1.55, 1.3, 0, 3.6, 0), 1, crownShade),
    paint(blob(1, 1.15, 1.0, 1.15, 2.9, 0.75, 4.5, 0.3), 1, crownShade),
    paint(blob(1, 1.1, 0.95, 1.1, 4.7, -0.6, 4.3, -0.5), 1, crownShade),
  ]);
  // simpler broad-leaved tree for streets and far parks
  S.street = join([
    paint(trunk(0.14, 0.1, 2.8, 6), 0),
    paint(blob(1, 1.35, 1.25, 1.35, 3.3, 0, 3.6, 0), 1, crownShade),
  ]);
  // conifer: stacked cones
  const cones = [];
  for (let k = 0; k < 3; k++) {
    const r = 1.55 - k * 0.42, h = 2.2 - k * 0.3, y = 1.3 + k * 1.15;
    const c = new THREE.ConeGeometry(r, h, 9, 1, true).translate(0, y + h / 2, 0);
    c.computeVertexNormals();
    cones.push(paint(c, 1, (hh) => 0.5 + 0.5 * hh));
  }
  S.pine = join([paint(trunk(0.15, 0.08, 1.6, 6), 0), ...cones]);
  // far versions: a few dozen triangles each
  S.treeLo = join([paint(trunk(0.15, 0.1, 2.8, 4), 0), paint(blob(0, 1.45, 1.3, 1.45, 6.2, 0, 3.6, 0), 1, crownShade)]);
  const lc = [];
  for (let k = 0; k < 2; k++) {
    const c = new THREE.ConeGeometry(1.5 - k * 0.55, 2.6 - k * 0.4, 6, 1, true).translate(0, 1.2 + k * 1.5 + (2.6 - k * 0.4) / 2, 0);
    c.computeVertexNormals();
    lc.push(paint(c, 1, (hh) => 0.5 + 0.5 * hh));
  }
  S.pineLo = join([paint(trunk(0.14, 0.08, 1.4, 4), 0), ...lc]);
  // tall slim poplar
  S.poplar = join([
    paint(trunk(0.13, 0.08, 2.0, 6), 0),
    paint(blob(1, 0.95, 2.6, 0.95, 5.1, 0, 3.9, 0), 1, crownShade),
  ]);
  // bushes: a round one and a cheap far one
  S.bush = join([paint(blob(1, 1, 0.72, 1, 7.7, 0, 0.5, 0), 1, (h) => 0.5 + 0.55 * h)]);
  S.bushLo = join([paint(blob(0, 1, 0.72, 1, 8.3, 0, 0.5, 0), 1, (h) => 0.5 + 0.55 * h)]);
  // flower bed mound: low and wide, coloured per instance
  S.flowers = join([paint(blob(0, 1, 0.32, 1, 9.1, 0, 0.16, 0), 1, (h) => 0.55 + 0.6 * h)]);
  // grass tuft: three crossed blades
  const blades = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3;
    const g = new THREE.BufferGeometry();
    const c = Math.cos(a) * 0.09, s = Math.sin(a) * 0.09;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-c, 0, -s, c, 0, s, c * 0.2, 0.32, s * 0.2], 3));
    g.setIndex([0, 1, 2, 2, 1, 0]);
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < 3; i++) n.setXYZ(i, 0, 1, 0); // lit like the lawn below
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2));
    blades.push(paint(g, 1, (h) => 0.55 + 0.5 * h));
  }
  S.tuft = join(blades);

  // ---- for the river
  // a crown without a trunk (trees standing in the water get their own trunks)
  S.crown = join([
    paint(blob(1, 1.5, 1.15, 1.5, 2.1, 0, 0.9, 0), 1, crownShade),
    paint(blob(1, 1.1, 0.95, 1.1, 3.7, 0.8, 1.6, 0.4), 1, crownShade),
    paint(blob(1, 1.05, 0.9, 1.05, 5.3, -0.7, 1.5, -0.5), 1, crownShade),
  ]);
  // weeping willow: a broad crown hanging down to the ground
  S.willow = join([
    paint(trunk(0.2, 0.13, 2.4, 7), 0),
    paint(blob(1, 1.9, 1.05, 1.9, 6.6, 0, 3.2, 0), 1, crownShade),
    paint(blob(1, 1.75, 1.6, 1.75, 7.4, 0, 2.0, 0), 1, (h) => 0.45 + 0.55 * h),
  ]);
  // the same trees far away (Forest.updateLod): the same crowns, coarser
  // (a coarse ball is a little smaller than a fine one: made up for in its size)
  const lob = (sx, sy, sz, seed, x, y, z) => blob(0, sx * 1.07, sy * 1.12, sz * 1.07, seed, x, y, z);
  S.oakLo = join([
    paint(trunk(0.17, 0.11, 3.3, 4), 0),
    paint(lob(1.55, 1.25, 1.55, 1.3, 0, 3.6, 0), 1, crownShade),
    paint(lob(1.15, 1.0, 1.15, 2.9, 0.75, 4.5, 0.3), 1, crownShade),
    paint(lob(1.1, 0.95, 1.1, 4.7, -0.6, 4.3, -0.5), 1, crownShade),
  ]);
  S.crownLo = join([
    paint(lob(1.5, 1.15, 1.5, 2.1, 0, 0.9, 0), 1, crownShade),
    paint(lob(1.1, 0.95, 1.1, 3.7, 0.8, 1.6, 0.4), 1, crownShade),
    paint(lob(1.05, 0.9, 1.05, 5.3, -0.7, 1.5, -0.5), 1, crownShade),
  ]);
  S.willowLo = join([
    paint(trunk(0.2, 0.13, 2.4, 4), 0),
    paint(lob(1.9, 1.05, 1.9, 6.6, 0, 3.2, 0), 1, crownShade),
    paint(lob(1.75, 1.6, 1.75, 7.4, 0, 2.0, 0), 1, (h) => 0.45 + 0.55 * h),
  ]);
  S.poplarLo = join([
    paint(trunk(0.13, 0.08, 2.0, 4), 0),
    paint(lob(0.95, 2.6, 0.95, 5.1, 0, 3.9, 0), 1, crownShade),
  ]);
  S.streetLo = join([
    paint(trunk(0.14, 0.1, 2.8, 4), 0),
    paint(lob(1.35, 1.25, 1.35, 3.3, 0, 3.6, 0), 1, crownShade),
  ]);
  // reeds: a clump of tall thin leaves, some with a brown head
  const reeds = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 2.39996, r = 0.08 + 0.12 * ((k * 7) % 5) / 5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = 1.1 + ((k * 3) % 4) * 0.18, lean = 0.12 + 0.05 * (k % 3);
    const g = new THREE.BufferGeometry();
    const w = 0.025;
    g.setAttribute('position', new THREE.Float32BufferAttribute([x - w, 0, z, x + w, 0, z, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean], 3));
    g.setIndex([0, 1, 2, 2, 1, 0]);
    g.computeVertexNormals();
    const nn = g.attributes.normal;
    for (let i = 0; i < 3; i++) nn.setXYZ(i, 0, 1, 0);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2));
    reeds.push(paint(g, 1, (hh) => 0.5 + 0.55 * hh));
    if (k % 3 === 0) {
      const head = new THREE.CylinderGeometry(0.035, 0.035, 0.22, 5).translate(x + Math.cos(a) * lean * 0.9, h * 0.92, z + Math.sin(a) * lean * 0.9);
      head.computeVertexNormals();
      reeds.push(paint(head, 0));
    }
  }
  S.reed = join(reeds);
  // fern: fronds arching out of the ground
  const fronds = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const g = new THREE.BufferGeometry();
    const c = Math.cos(a), sn = Math.sin(a);
    const P = (u, side) => {
      const along = u * 0.75, up = Math.sin(u * 2.4) * 0.38, half = side * 0.11 * Math.sin(u * Math.PI);
      return [c * along - sn * half, up, sn * along + c * half];
    };
    const v = [];
    for (let i = 0; i <= 4; i++) { v.push(...P(i / 4, -1), ...P(i / 4, 1)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    const id = [];
    for (let i = 0; i < 4; i++) { const q = i * 2; id.push(q, q + 1, q + 2, q + 2, q + 1, q + 3, q + 2, q + 1, q, q + 3, q + 1, q + 2); }
    g.setIndex(id);
    g.computeVertexNormals();
    const nn = g.attributes.normal;
    for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2));
    fronds.push(paint(g, 1, (hh) => 0.55 + 0.5 * hh));
  }
  S.fern = join(fronds);
  return S;
}

export function foliageMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, side: THREE.FrontSide });
  const uTime = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'attribute float aLeaf;\nuniform float uTime;\n' + sh.vertexShader
      .replace('#include <color_vertex>', `
        vColor = vec4(1.0);
        vColor.rgb *= color.rgb;
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, aLeaf);
        #endif`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        #ifdef USE_INSTANCING
          vec2 ip = instanceMatrix[3].xz;
        #else
          vec2 ip = vec2(0.0);
        #endif
        float sw = aLeaf * max(0.0, position.y - 0.8) * 0.022;
        transformed.x += sin(uTime * 1.3 + ip.x * 0.21 + position.y * 0.6) * sw;
        transformed.z += cos(uTime * 1.05 + ip.y * 0.17 + position.x * 0.6) * sw;`);
  };
  m.customProgramCacheKey = () => 'foliage';
  return { material: m, uTime };
}

const GREENS = ['#4f7a2e', '#5c8a34', '#466f2a', '#6b8f3a', '#3f6626', '#58803a', '#77924a'];
const PINES = ['#2f5228', '#365c2c', '#2a4a26', '#3d6131'];
const REEDS = ['#6f7d3a', '#7f8a44', '#5f6e32', '#8a8a4a'];
const WILLOWS = ['#7c9a46', '#86a24e', '#6f8f3c'];
const BLOOM = ['#d94f7a', '#f2c230', '#e8e4dc', '#9a5cc9', '#e0603a', '#f08fb0', '#ffdd55'];

// Collects plants, then builds one InstancedMesh per (species, area).
export class Forest {
  constructor(rnd) {
    this.rnd = rnd;
    this.S = species();
    this.groups = new Map();
    this.built = [];
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler();
  }
  color(kind) {
    const r = this.rnd;
    const list = kind === 'pine' || kind === 'pineLo' ? PINES : kind === 'flowers' ? BLOOM : kind === 'reed' ? REEDS : kind === 'willow' ? WILLOWS : GREENS;
    const c = new THREE.Color(list[Math.floor(r() * list.length)]);
    // now and then a copper beech or a tree in blossom
    if ((kind === 'oak' || kind === 'street' || kind === 'treeLo') && r() < 0.07) c.set(r() < 0.5 ? '#8a3f2e' : '#e9a7c0');
    c.offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.08, (r() - 0.5) * 0.06);
    return c;
  }
  // area: 'plaza' (casts shadows) or a city quarter
  add(kind, x, y, z, s, area, sx = 1, sz = 1, tint = null) {
    const key = kind + '|' + area;
    if (!this.groups.has(key)) this.groups.set(key, { kind, area, items: [] });
    this.groups.get(key).items.push({ x, y, z, s, yaw: this.rnd() * Math.PI * 2, sx, sz, c: tint || this.color(kind) });
  }
  static area(x, z) { return Math.hypot(x, z) < 50 ? 'plaza' : 'q' + ((x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)); }

  build(scene, material) {
    const meshes = [];
    for (const g of this.groups.values()) {
      const n = g.items.length;
      const inst = new THREE.InstancedMesh(this.S[g.kind], material, n);
      g.items.forEach((it, i) => {
        this.q.setFromEuler(this.e.set(0, it.yaw, 0));
        this.m4.compose(new THREE.Vector3(it.x, it.y, it.z), this.q, new THREE.Vector3(it.s * it.sx, it.s, it.s * it.sz));
        inst.setMatrixAt(i, this.m4);
        inst.setColorAt(i, it.c);
      });
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.receiveShadow = true;
      inst.castShadow = (g.area === 'plaza' || g.area.startsWith('near')) && !['tuft', 'flowers', 'reed', 'fern'].includes(g.kind);
      scene.add(inst);
      meshes.push(inst);
      this.built.push({ inst, g });
    }
    return meshes;
  }

  // Levels of detail for the groups that were built: a group whose nearest
  // plant is past `far` m draws the coarse model of its kind (kind + 'Lo')
  // where there is one; the kinds in `hide` (small plants) are left out past
  // `hideAt` m. Each group is one draw call, so this costs no more of them.
  setupLod({ far = 170, hide = [], hideAt = 130 } = {}) {
    this.lod = [];
    this.lodFar = far; this.lodHide = hideAt;
    for (const { inst, g } of this.built) {
      const lo = this.S[g.kind + 'Lo'];
      const small = hide.includes(g.kind);
      if (!lo && !small) continue;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const it of g.items) { x0 = Math.min(x0, it.x); x1 = Math.max(x1, it.x); z0 = Math.min(z0, it.z); z1 = Math.max(z1, it.z); }
      this.lod.push({ inst, hi: inst.geometry, lo, small, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, far: false });
    }
  }
  /** after the fog's culling (it only ever hides more) */
  updateLod(cam) {
    if (!this.lod) return;
    for (const L of this.lod) {
      const dx = Math.max(0, Math.abs(cam.x - L.cx) - L.hx), dz = Math.max(0, Math.abs(cam.z - L.cz) - L.hz);
      const d = Math.hypot(dx, dz);
      if (L.small) { if (d > this.lodHide) L.inst.visible = false; continue; }
      const far = L.far ? d > this.lodFar - 10 : d > this.lodFar + 10;
      if (far !== L.far) { L.far = far; L.inst.geometry = far ? L.lo : L.hi; }
    }
  }
}
