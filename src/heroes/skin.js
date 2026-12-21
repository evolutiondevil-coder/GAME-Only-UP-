// The heroes' sculpted bodies and clothes (art/sculpt/, packed by
// tools/sculpt.mjs into src/heroes/*Skin.js) put on the joints, and a whole
// hero welded into one mesh: one draw, and one more for the shadow.
//
// A sculpted piece is one closed surface over many joints. Every point belongs
// to a part (the frame of that joint is what the zones of the paint are
// measured in) and may be shared with a neighbour's joint, so elbows, knees,
// shoulders and hips bend without a seam.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { heroMaterial, rowOf, softBones } from './paint.js';

const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const STEP = 0.00015, NQ = 400;
const unpacked = new WeakMap();
function unpack(q) {
  let o = unpacked.get(q);
  if (o) return o;
  // (art/sculpt/lib.mjs: pack) differences, small ones in one byte
  const N = q.s.reduce((a, b) => a + b[2], 0), NI = q.s.reduce((a, b) => a + b[4], 0), pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3), idx = new Uint16Array(NI);
  const read = (s) => { const b = bytes(s); let i = 0; return () => { let v = 0, k = 0, c; do { c = b[i++]; v |= (c & 127) << k; k += 7; } while (c > 127); return v & 1 ? -((v + 1) >> 1) : v >> 1; }; };
  const P = read(q.p), O = read(q.n), I = read(q.i);
  for (const [, v0, nv, i0, ni] of q.s) {
    let a = 0, b = 0, c = 0, e = 0, f = 0, top = 0;
    for (let i = v0; i < v0 + nv; i++) {
      pos[i * 3] = (a += P()) * STEP; pos[i * 3 + 1] = (b += P()) * STEP; pos[i * 3 + 2] = (c += P()) * STEP;
      e += O(); f += O();
      let x = e / NQ, y = f / NQ; const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const u = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), v = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = u; y = v; }
      const l = Math.hypot(x, y, z); nrm[i * 3] = x / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = z / l;
    }
    for (let i = i0; i < i0 + ni; i++) { const w = top - I(); if (w === top) top++; idx[i] = v0 + w; }
  }
  o = { pos, nrm, ao: bytes(q.a), sec: bytes(q.k), w: bytes(q.w), x: q.x ? bytes(q.x) : null, idx };
  unpacked.set(q, o);
  return o;
}

const ARM = 0.7;                 // the arms held out while sculpting (art/sculpt/human.mjs)
const _v = new THREE.Vector3(), _n = new THREE.Vector3();
const swap = (name) => (name.endsWith('L') ? name.slice(0, -1) + 'R' : name.endsWith('R') ? name.slice(0, -1) + 'L' : name);
/** the frames of the joints in the pose the pieces were sculpted in */
export function restFrames(r) {
  if (r.rest) return r.rest;
  const J = r.joints || (r.joints = {
    hips: r.hips, spine: r.spine, neck: r.neck, head: r.head, shL: r.shL, elL: r.elL, handL: r.arms.L.hand, shR: r.shR, elR: r.elR, handR: r.arms.R.hand,
    thL: r.thL, knL: r.knL, anL: r.anL, thR: r.thR, knR: r.knR, anR: r.anR, ...r.more,
  });
  if (r.shL) { r.shL.rotation.z = ARM; r.shR.rotation.z = -ARM; }
  if (r.pose0) r.pose0(true);
  r.root.updateMatrixWorld(true);
  const F = {};
  for (const [k, g] of Object.entries(J)) { const m = g.matrixWorld.clone(), i = m.clone().invert(); F[k] = { g, m, i, n: new THREE.Matrix3().setFromMatrix4(i) }; }
  if (r.shL) { r.shL.rotation.z = 0; r.shR.rotation.z = 0; }
  if (r.pose0) r.pose0(false);
  r.root.updateMatrixWorld(true);
  return (r.rest = F);
}
/** put a sculpted piece on: mats one material for all of it, or one per part ('sh', 'el', 'spine'...; (sx) => material for a pair).
 *  o.mirror: the other side's copy; o.local: the piece is in the joint's own frame (hands, shoes) */
export function wear(r, piece, mats, o = {}) {
  const q = unpack(piece), F = restFrames(r);
  for (const [name0, v0, nv, i0, ni] of piece.s) {
    const name = o.on || (o.mirror ? swap(name0) : name0), f = F[name];
    if (!f) continue;
    const side = name.endsWith('L') ? 1 : name.endsWith('R') ? -1 : 0, base = side && !['spine'].includes(name) ? name.slice(0, -1) : name;
    let mat = mats.isMaterial || typeof mats === 'function' ? mats : mats[name] || mats[base] || mats.all;
    if (typeof mat === 'function') mat = mat(side);
    if (!mat) continue;
    const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), p1 = new Float32Array(nv * 3), n1 = new Float32Array(nv * 3), sec = new Array(nv), w = new Uint8Array(nv), ao = new Uint8Array(nv), x = new Uint8Array(nv);
    const mx = o.mirror ? -1 : 1;
    for (let i = 0; i < nv; i++) {
      const s = v0 + i, px = q.pos[s * 3] * mx, py = q.pos[s * 3 + 1], pz = q.pos[s * 3 + 2], nx = q.nrm[s * 3] * mx, ny = q.nrm[s * 3 + 1], nz = q.nrm[s * 3 + 2];
      ao[i] = q.ao[s]; x[i] = q.x ? q.x[s] : 0;
      if (o.local) { pos.set([px, py, pz], i * 3); nrm.set([nx, ny, nz], i * 3); sec[i] = f.g; continue; }
      _v.set(px, py, pz).applyMatrix4(f.i).toArray(pos, i * 3); _n.set(nx, ny, nz).applyMatrix3(f.n).normalize().toArray(nrm, i * 3);
      const j = o.mirror ? swap(piece.j[q.sec[s]]) : piece.j[q.sec[s]], g = F[j];
      if (g && q.w[s]) { sec[i] = g.g; w[i] = q.w[s]; _v.set(px, py, pz).applyMatrix4(g.i).toArray(p1, i * 3); _n.set(nx, ny, nz).applyMatrix3(g.n).normalize().toArray(n1, i * 3); } else sec[i] = f.g;
    }
    const idx = new Uint16Array(ni);
    for (let i = 0; i < ni; i += 3) { idx[i] = q.idx[i0 + i] - v0; idx[i + 1] = q.idx[i0 + i + (mx < 0 ? 2 : 1)] - v0; idx[i + 2] = q.idx[i0 + i + (mx < 0 ? 1 : 2)] - v0; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(g, mat);
    m.userData.soft = { p1, n1, sec, w, ao, x };
    m.userData.keep = true;
    f.g.add(m);
  }
}

const TEXTURED = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'emissiveMap', 'aoMap', 'bumpMap'];
const weldable = (m) => (m.isMeshStandardMaterial && !TEXTURED.some((k) => m[k]) && !m.transparent && m.opacity === 1 && !m.vertexColors && !m.wireframe && m.visible);
const i16 = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 32767)));

/** all of a hero's parts in one mesh on its joints */
export function weld(root, rest = null) {
  root.updateMatrixWorld(true);
  const bones = [], boneIdx = new Map(), rows = [], rowIdx = new Map(), zones = [], zoneIdx = new Map(), list = [];
  const boneOf = (g) => { let i = boneIdx.get(g); if (i === undefined) { i = bones.length; bones.push(g); boneIdx.set(g, i); } return i; };
  root.traverse((o) => { if (o.isMesh && o.visible && !Array.isArray(o.material) && !o.isSkinnedMesh && weldable(o.material)) list.push(o); });
  if (!list.length) return null;
  const parts = [];
  let NV = 0, NI = 0;
  for (const o of list) {
    let g = o.geometry;
    if (!g.index) { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.getAttribute('position')); c.setAttribute('normal', g.getAttribute('normal')); g = mergeVertices(c, 1e-5); }
    const m = o.material, row = rowOf(m), key = row.map((v) => v.toFixed(4)).join();
    if (!rowIdx.has(key)) { rowIdx.set(key, rows.length); rows.push(row); }
    if (m.userData.zones && !zoneIdx.has(m)) { zones.push(m); zoneIdx.set(m, zones.length); }
    parts.push({ o, g, row: rowIdx.get(key), zone: zoneIdx.get(m) || 0 });
    NV += g.getAttribute('position').count; NI += g.index.count;
  }
  const pos = new Float32Array(NV * 3), nrm = new Int16Array(NV * 4), p1 = new Float32Array(NV * 4), n1 = new Int16Array(NV * 4), si = new Uint8Array(NV * 4), ax = new Uint8Array(NV * 4);
  const idx = NV > 65535 ? new Uint32Array(NI) : new Uint16Array(NI);
  const nm = new THREE.Matrix3();
  let v = 0, k = 0;
  for (const { o, g, row, zone } of parts) {
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), I = g.index, b = boneOf(o.parent), s = o.userData.soft;
    o.updateMatrix(); const flip = o.matrix.determinant() < 0; nm.getNormalMatrix(o.matrix);
    for (let i = 0; i < P.count; i++) {
      const j = v + i;
      _v.fromBufferAttribute(P, i); _n.fromBufferAttribute(N, i);
      if (!s) { _v.applyMatrix4(o.matrix); _n.applyMatrix3(nm).normalize(); }
      pos[j * 3] = _v.x; pos[j * 3 + 1] = _v.y; pos[j * 3 + 2] = _v.z;
      nrm[j * 4] = i16(_n.x); nrm[j * 4 + 1] = i16(_n.y); nrm[j * 4 + 2] = i16(_n.z);
      si[j * 4] = b; si[j * 4 + 1] = s ? boneOf(s.sec[i]) : b; si[j * 4 + 2] = row; si[j * 4 + 3] = zone;
      ax[j * 4] = s ? s.w[i] : 0; ax[j * 4 + 1] = s ? s.ao[i] : 235; ax[j * 4 + 2] = s ? s.x[i] : 0;
      if (s) for (let q = 0; q < 3; q++) { p1[j * 4 + q] = s.p1[i * 3 + q]; n1[j * 4 + q] = i16(s.n1[i * 3 + q]); }
    }
    for (let i = 0; i < I.count; i += 3) { idx[k + i] = v + I.getX(i); idx[k + i + 1] = v + I.getX(i + (flip ? 2 : 1)); idx[k + i + 2] = v + I.getX(i + (flip ? 1 : 2)); }
    v += P.count; k += I.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 4, true));
  geo.setAttribute('aP1', new THREE.BufferAttribute(p1, 4)); geo.setAttribute('aN1', new THREE.BufferAttribute(n1, 4, true));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('aX', new THREE.BufferAttribute(ax, 4, true));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const R = rest && zones.some((m) => m.userData.rest) ? bones.map((b) => { const f = Object.values(rest).find((q) => q.g === b); return f ? f.m : new THREE.Matrix4(); }) : null;
  const mat = heroMaterial(rows, zones, R), sk = new THREE.SkinnedMesh(geo, mat);
  // the parts' points are in their own frames: bound with no offset, the
  // joints' world matrices place them (the bounds would not follow the pose)
  sk.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  sk.frustumCulled = false;
  sk.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2);   // (only to sort by: three.js would work it out from the bones)
  sk.customDepthMaterial = mat.userData.depth;
  const used = new Set();
  for (const { o } of parts) { o.parent.remove(o); o.geometry.dispose(); used.add(o.material); }
  for (const m of used) m.dispose();
  root.add(sk);
  return sk;
}
export { softBones };
