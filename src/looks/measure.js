// The shape of a hero, measured on their own body: what is worn is fitted to
// it, so it lies on the head or the back of every one of them. Everything is
// in the frame of the bone it rides on (the head, the spine, an animal's
// body), as sculpted, and measured once per hero.
import * as THREE from 'three';

const _tris = new Map();
/** the triangles that ride on a bone: { t: [x, y, z] × 3 each, n } */
export function trisOf(rig, heroId, bone, name) {
  const key = heroId + ':' + name;
  let T = _tris.get(key);
  if (T) return T;
  const out = [];
  rig.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry.attributes.skinIndex) return;
    const g = o.geometry, k = o.skeleton.bones.indexOf(bone), w = o.userData.worn, si = w ? w.si : g.attributes.skinIndex.array, ix = g.index, p = w ? w.pos : g.attributes.position.array;
    if (k < 0) return;
    for (let i = 0; i < ix.count; i += 3) {
      const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2);
      if (si[a * 4] !== k || si[b * 4] !== k || si[c * 4] !== k) continue;
      for (const v of [a, b, c]) out.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]);
    }
  });
  T = { t: Float32Array.from(out), n: out.length / 9 };
  _tris.set(key, T);
  return T;
}

/** a ray from inside: how far out the body is that way (the farthest hit); null: nothing there */
export function rayOut(T, ox, oy, oz, dx, dy, dz, keep = null) {
  const t = T.t;
  let best = null;
  for (let i = 0; i < t.length; i += 9) {
    const ax = t[i], ay = t[i + 1], az = t[i + 2], e1x = t[i + 3] - ax, e1y = t[i + 4] - ay, e1z = t[i + 5] - az, e2x = t[i + 6] - ax, e2y = t[i + 7] - ay, e2z = t[i + 8] - az;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (det > -1e-14 && det < 1e-14) continue;
    const q = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * q;
    if (u < 0 || u > 1) continue;
    const rx = sy * e1z - sz * e1y, ry = sz * e1x - sx * e1z, rz = sx * e1y - sy * e1x, v = (dx * rx + dy * ry + dz * rz) * q;
    if (v < 0 || u + v > 1) continue;
    const d = (e2x * rx + e2y * ry + e2z * rz) * q;
    if (d > 0 && (best == null || d > best) && (!keep || keep(ox + dx * d, oy + dy * d, oz + dz * d))) best = d;
  }
  return best;
}

/** the outline of a cut through the body, as a taut cord round it would lie
 *  (the cut's convex hull): the plane through o with the axes u and v; more:
 *  points it must also go round; [[a, b], ...] in (u, v), counter-clockwise */
export function tautCut(T, o, u, v, { keep = null, more = [] } = {}) {
  const n = new THREE.Vector3().crossVectors(u, v), d = n.dot(o), t = T.t, pts = more.slice(), P = [0, 0, 0];
  const put = (x, y, z) => { if (keep && !keep(x, y, z)) return; x -= o.x; y -= o.y; z -= o.z; pts.push([x * u.x + y * u.y + z * u.z, x * v.x + y * v.y + z * v.z]); };
  for (let i = 0; i < t.length; i += 9) {
    for (let k = 0; k < 3; k++) P[k] = t[i + k * 3] * n.x + t[i + k * 3 + 1] * n.y + t[i + k * 3 + 2] * n.z - d;
    for (let k = 0; k < 3; k++) {
      const m = (k + 1) % 3, a = P[k], b = P[m];
      if ((a < 0) === (b < 0)) continue;
      const w = a / (a - b), A = i + k * 3, B = i + m * 3;
      put(t[A] + (t[B] - t[A]) * w, t[A + 1] + (t[B + 1] - t[A + 1]) * w, t[A + 2] + (t[B + 2] - t[A + 2]) * w);
    }
  }
  return hull(pts);
}
export function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), H = [];
  for (const dir of [1, -1]) {
    const from = H.length;
    for (let i = dir > 0 ? 0 : pts.length - 1; i >= 0 && i < pts.length; i += dir) {
      while (H.length >= from + 2 && cr(H[H.length - 2], H[H.length - 1], pts[i]) <= 0) H.pop();
      H.push(pts[i]);
    }
    H.pop();
  }
  return H;
}
/** a hull seen from a point inside it: its distance at the angle a (0: along u, PI/2: along v) */
export function hullAt(H, a, cx = 0, cy = 0) {
  const dx = Math.cos(a), dy = Math.sin(a);
  let best = 0;
  for (let i = 0; i < H.length; i++) {
    const A = H[i], B = H[(i + 1) % H.length], ex = B[0] - A[0], ey = B[1] - A[1], den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-12) continue;
    const wx = A[0] - cx, wy = A[1] - cy, r = (wx * ey - wy * ex) / den, s = (wx * dy - wy * dx) / den;
    if (s >= -1e-6 && s <= 1 + 1e-6 && r > best) best = r;
  }
  return best;
}
/** points along a hull (or a part of it, the angles a0..a1), gap off it, its corners rounded:
 *  { P: where, N: which way is out } in the body's frame */
export function along(H, o, u, v, { a0 = 0, a1 = Math.PI * 2, n = 32, gap = 0.003, cx = 0, cy = 0, soft = 2 } = {}) {
  const closed = Math.abs(a1 - a0) > 6.28, N = closed ? n : n + 1, R = [];
  for (let i = 0; i < N; i++) R.push(hullAt(H, a0 + ((a1 - a0) * i) / n, cx, cy) + gap);
  // (rounded: never closer to the body than it was)
  for (let q = 0; q < soft; q++) {
    const r = R.slice();
    for (let i = 0; i < N; i++) { const l = closed ? r[(i - 1 + N) % N] : r[Math.max(0, i - 1)], m = closed ? r[(i + 1) % N] : r[Math.min(N - 1, i + 1)]; R[i] = Math.max(r[i], (l + 2 * r[i] + m) / 4); }
  }
  const P = R.map((r, i) => { const a = a0 + ((a1 - a0) * i) / n; return new THREE.Vector3().copy(o).addScaledVector(u, cx + Math.cos(a) * r).addScaledVector(v, cy + Math.sin(a) * r); });
  const nrm = new THREE.Vector3().crossVectors(u, v), out = P.map((p, i) => {
    const l = P[closed ? (i - 1 + N) % N : Math.max(0, i - 1)], m = P[closed ? (i + 1) % N : Math.min(N - 1, i + 1)];
    return new THREE.Vector3().subVectors(m, l).cross(nrm).normalize().multiplyScalar(a1 > a0 ? 1 : -1);
  });
  return { P, N: out };
}

// ---------------------------------------------------------------- under what is worn
// What is worn presses on the hair, the ears and the horns under it: their
// points that would come out through it are moved in under it, and put back
// when it is taken off.
/** press(x, y, z, bone) in the frame of `frame`: the point moved ([x, y, z]) or null to leave it.
 *  bones: whose points; all of them ride on `frame` once moved */
export function pressIn(rig, frame, bones, press) {
  rig.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry.attributes.skinIndex) return;
    const g = o.geometry, B = o.skeleton.bones, si = g.attributes.skinIndex, ax = g.attributes.aX, pos = g.attributes.position, kf = B.indexOf(frame);
    if (kf < 0) return;
    const w = o.userData.worn || (o.userData.worn = { pos: pos.array.slice(), si: si.array.slice(), ax: ax.array.slice() });
    const M = bones.map((b) => { const m = new THREE.Matrix4(); for (let q = b; q && q !== frame; q = q.parent) { q.updateMatrix(); m.premultiply(q.matrix); } return [B.indexOf(b), m]; }), v = new THREE.Vector3();
    let any = false;
    for (const [k, m] of M) {
      if (k < 0) continue;
      for (let i = 0; i < pos.count; i++) {
        if (w.si[i * 4] !== k) continue;
        v.set(w.pos[i * 3], w.pos[i * 3 + 1], w.pos[i * 3 + 2]).applyMatrix4(m);
        const q = press(v.x, v.y, v.z, k);
        if (!q) continue;
        pos.array.set(q, i * 3); si.array[i * 4] = kf; ax.array[i * 4] = 0; any = true;
      }
    }
    if (any) pos.needsUpdate = si.needsUpdate = ax.needsUpdate = true;
  });
}
/** the body as it was */
export function pressOut(rig) {
  rig.root.traverse((o) => {
    const w = o.isSkinnedMesh && o.userData.worn;
    if (!w) return;
    const g = o.geometry;
    g.attributes.position.array.set(w.pos); g.attributes.skinIndex.array.set(w.si); g.attributes.aX.array.set(w.ax);
    g.attributes.position.needsUpdate = g.attributes.skinIndex.needsUpdate = g.attributes.aX.needsUpdate = true;
    o.userData.worn = null;
  });
}
