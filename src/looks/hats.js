// What is worn on the head. Three kinds of it, each put on as it is worn:
//  - hats and helmets: a band round the head and a crown over it. The band is
//    as wide and deep as the head is there; the hair, the horns and the ears'
//    roots under it are pressed in, and an animal's ears fold out from under it.
//  - what goes over the head on a band (headphones, bunny ears, antlers, a
//    tiara): the band is bent to the head's own outline, in front of the
//    ears, and what it carries stands where the band is.
//  - what sits on top (a party hat with its elastic, a halo).
import * as THREE from 'three';
import { uberMaterial } from '../heroes/paint.js';
import { trisOf, rayOut, tautCut, along, hullAt, pressIn, pressOut } from './measure.js';
import { piecesOf, painted, welded, wholeOf, lookMesh, ribbon, cord, mirror } from './parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0);

// Each hero's head, in its own frame (metres; y up, z to the front):
//  hat: the band's height at the middle of the head [y], how far back it leans
//       (rx), where the head ends in front for it (an animal's snout is left
//       out: zmax) and the crown's height; at: [z, half its width, half its depth],
//       where there is no head to go round (the frog: it sits on his eyes)
//  ear: the middle of a headphone's cushion [y, z] and its radius
//  top: where a band crosses the top of the head (z); band: where its ends are [y, z]
//  brow: where a tiara crosses the front of the head [y, z]; side: its ends [y, z]
//  cone: a party hat's place (z), its radius and lean; chin: where its elastic passes under [y, z]
//  fold: an animal's ears under a hat: moved by (dx, dy, dz) and turned out by rz (radians)
//  ymax, zmin: what is higher or farther back is not gone round (horns); fins: moved by (dx, dy, dz) from under the cups, and smaller;
//  tall: how high the horns (the frog's eyes) reach
const MAN = { hat: { y: 0.133, rx: -0.12, h: 0.1 }, ear: [0.094, -0.004, 0.036], top: 0.004, band: [0.128, -0.002], brow: [0.19, 0.075], side: [0.126, -0.012], cone: { z: 0.0, r: 0.052, rz: -0.2 }, chin: [0.0, 0.05] };
const HEAD = {
  alex: { ...MAN, press: 0.014 },
  mira: { ...MAN, tail: [0.098, -0.106] },
  ivo: { ...MAN, hat: { y: 0.13, rx: -0.12, h: 0.098 } },
  shade: MAN,
  sheriff: { ...MAN, hat: { y: 0.13, rx: -0.12, h: 0.098 } },
  spark: { ...MAN, hat: { y: 0.132, rx: -0.1, h: 0.1 }, ear: [0.1, -0.004, 0.036] },
  orbit: { ...MAN, hat: { y: 0.176, rx: -0.06, h: 0.105 }, ear: [0.112, -0.01, 0.047], band: [0.16, -0.01], top: -0.004, brow: [0.226, 0.078], side: [0.17, -0.04], cone: { z: -0.005, r: 0.062, rz: -0.2 }, chin: [0.005, 0.03] },
  pincho: { hat: { y: 0.061, rx: -0.06, zmax: 0.05, h: 0.055 }, ear: [0.02, -0.006, 0.027], top: 0.02, band: [0.045, 0.012], brow: [0.066, 0.04], side: [0.036, 0.012], cone: { z: 0.016, r: 0.03, rz: -0.08 }, chin: [-0.04, 0.02], fold: [0.012, -0.022, 0, -1.35] },
  panther: { hat: { y: 0.056, rx: -0.06, zmax: 0.05, h: 0.058 }, ear: [0.016, -0.006, 0.027], top: 0.022, band: [0.04, 0.014], brow: [0.062, 0.045], side: [0.034, 0.014], cone: { z: 0.018, r: 0.03, rz: -0.08 }, chin: [-0.035, 0.02], fold: [0.014, -0.02, 0, -1.25] },
  fox: { hat: { y: 0.057, rx: -0.06, zmax: 0.05, h: 0.056 }, ear: [0.018, -0.006, 0.027], top: 0.02, band: [0.042, 0.012], brow: [0.063, 0.042], side: [0.036, 0.012], cone: { z: 0.016, r: 0.03, rz: -0.08 }, chin: [-0.035, 0.02], fold: [0.014, -0.02, 0, -1.2] },
  squirrel: { hat: { y: 0.052, rx: -0.06, zmax: 0.045, h: 0.052 }, ear: [0.012, -0.012, 0.024], top: 0.02, band: [0.04, 0.01], brow: [0.058, 0.038], side: [0.036, 0.008], cone: { z: 0.016, r: 0.028, rz: -0.08 }, chin: [-0.025, 0.02], fold: [0.012, -0.018, 0, -1.3] },
  dragon: { hat: { y: 0.063, rx: -0.08, zmax: 0.04, h: 0.055 }, ear: [0.018, -0.012, 0.026], top: 0.006, band: [0.05, 0.0], brow: [0.066, 0.035], side: [0.05, 0.0], cone: { z: 0.012, r: 0.03, rz: -0.08 }, chin: [-0.03, 0.02], ymax: 0.1, zmin: -0.03, fins: [-0.006, 0, -0.034, 0.75], tall: 0.15 },
  frog: { hat: { y: 0.073, rx: -0.3, h: 0.052, at: [-0.012, 0.055, 0.052] }, ear: [0.024, -0.02, 0.024], top: -0.02, band: [0.04, -0.022], brow: [0.07, -0.014], side: [0.045, -0.036], cone: { z: -0.008, r: 0.026, rz: 0 }, chin: [-0.04, -0.01], tall: 0.09 },
};
// how each hat is worn: w, h: a little wider or taller; open: no crown over the
// head (nothing above the band is pressed in); top: a flat crown; hide: it covers the ears whole; dy: moved down;
// guard: a neck guard hangs from it
const HAT = {
  cap: {}, beanie: { h: 0.95 }, cowboy: {}, tophat: { h: 0.86 }, viking: {}, crown: {}, pirate: {}, flame: { open: 0.62, dy: -0.17 }, chef: { h: 0.92 }, sombrero: {}, propeller: {},
  grad: { top: 0.72 }, jester: {}, wizard: { h: 0.92 }, samurai: { hide: true, guard: true }, dragon: { w: 0.98 },
};
const headOf = (heroId) => HEAD[heroId] || MAN;
const headTris = (rig, heroId) => trisOf(rig, heroId, rig.head, 'head');

// ---------------------------------------------------------------- hats
const _fit = new Map();
/** the hat's own frame on a hero's head: { pos, rx, a, h, b } (a, b: half as wide and deep, h: the crown) */
function hatFrame(rig, heroId) {
  let f = _fit.get(heroId);
  if (f) return f;
  const H = headOf(heroId).hat, T = headTris(rig, heroId), c = Math.cos(H.rx), s = Math.sin(H.rx), o = V(0, H.y, 0), fwd = V(0, -s, c);
  if (H.at) { _fit.set(heroId, f = { pos: V(0, H.y, H.at[0]), rx: H.rx, a: H.at[1], b: H.at[2], h: H.h }); return f; }
  const Q = tautCut(T, o, X, fwd, { keep: H.zmax != null ? (x, y, z) => z < H.zmax : null });
  let a = 0, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of Q) { a = Math.max(a, Math.abs(x)); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  let b = (z1 - z0) / 2;
  // (never much shallower than it is wide: what is missing goes to the back)
  b = Math.max(b, a * 0.92); z0 = z1 - 2 * b;
  const cz = (z0 + z1) / 2;
  // (a head is squarer than an egg: as much wider as its corners need)
  let k = 1;
  for (const [x, z] of Q) k = Math.max(k, Math.hypot(x / a, (z - cz) / b));
  k = Math.min(k, 1.06) * 1.02;
  a *= k; b *= k;
  _fit.set(heroId, f = { pos: V(0, H.y - s * cz, c * cz), rx: H.rx, a, b, h: Math.max(H.h, 0.86 * (a + b) / 2) });
  return f;
}
function wearCrowned(rig, heroId, id, g) {
  const f = hatFrame(rig, heroId), o = HAT[id], w = o.w || 1;
  const at = V(0, (o.dy || 0) * f.h, 0).applyAxisAngle(X, f.rx).add(f.pos);
  g.position.copy(at); g.rotation.x = f.rx; g.scale.set(f.a * w, f.h * (o.h || 1), f.b * w);
  // what is under it goes in: inside the crown above the band, close under it at the band
  const m = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(f.rx, 0, 0)), V(f.a * w, f.h, f.b * w)), mi = m.clone().invert(), v = V(0, 0, 0);
  const bones = [rig.head, ...(rig.ears || [])];
  foldEars(rig, heroId, o.hide);
  pressIn(rig, rig.head, bones, (x, y, z) => {
    v.set(x, y, z).applyMatrix4(mi);
    let r, lim;
    if (v.y < -0.1) {
      // (inside the neck guard that hangs at the sides and the back)
      if (!o.guard || v.y < -0.62 || v.z > 0.55) return null;
      r = Math.hypot(v.x, v.z); lim = 1.02 - v.y * 0.75;
      if (r <= lim) return null;
      v.x *= lim / r; v.z *= lim / r;
    } else if (v.y < 0 || o.open) {
      if (v.y > (o.open || 0)) return null;
      r = Math.hypot(v.x, v.z); lim = v.y < 0 ? 0.955 - v.y * 1.4 : 0.955;
      if (r <= lim) return null;
      v.x *= lim / r; v.z *= lim / r;
    } else {
      r = v.length(); lim = 0.955;
      if (r <= lim && !(v.y > o.top)) return null;
      if (r > lim) v.multiplyScalar(lim / r);
      if (v.y > o.top) v.y = o.top;
    }
    v.applyMatrix4(m);
    return [v.x, v.y, v.z];
  });
  if (rig.tail && !rig.quad) lowTail(rig, heroId);
}
// an animal's ears, pushed out and down by the hat (or put away under it)
function foldEars(rig, heroId, hide) {
  const F = headOf(heroId).fold;
  (rig.ears || []).forEach((e, i) => {
    const sx = i ? -1 : 1;
    e.userData.rest = e.userData.rest || { p: e.position.clone(), z: e.rotation.z, y: e.rotation.y };
    if (hide) { e.scale.setScalar(1e-3); return; }
    if (!F) return;
    e.position.x += sx * F[0]; e.position.y += F[1]; e.position.z += F[2]; e.rotation.z = sx * F[3];
  });
}
// (the dragon's fins grow where the cups go: they stand behind them)
function foldFins(rig, heroId) {
  const F = headOf(heroId).fins;
  if (F) (rig.ears || []).forEach((e, i) => { e.userData.rest = { p: e.position.clone(), z: e.rotation.z, y: e.rotation.y }; e.position.x += (i ? -1 : 1) * F[0]; e.position.y += F[1]; e.position.z += F[2]; e.scale.setScalar(F[3]); });
}
// a ponytail tied lower, under the hat
function lowTail(rig, heroId) {
  const L = headOf(heroId).tail, t = rig.tail[0];
  if (!L) return;
  t.userData.rest = t.userData.rest || { p: t.position.clone() };
  t.position.y = L[0]; t.position.z = L[1];
}
function earsBack(rig) {
  for (const e of [...(rig.ears || []), ...(rig.tail && !rig.quad ? [rig.tail[0]] : [])]) {
    const r = e.userData.rest;
    if (!r) continue;
    e.position.copy(r.p); e.scale.setScalar(1);
    if (r.z != null) { e.rotation.z = r.z; e.rotation.y = r.y; }
    e.userData.rest = null;
  }
}

// ---------------------------------------------------------------- over the head
/** a band over the head: from one side ([y, z]) over the top (z) to the other.
 *  { at(a): the place at the angle a from straight up: { p, n (out), t (along) }, P, N, u, v, o } */
function overHead(rig, heroId, [y, z], zt, { gap = 0.0015, xs = null, press = 0, yt = null, w = 0 } = {}) {
  const H = headOf(heroId), T = headTris(rig, heroId), keep = (x, yy, zz) => (H.ymax == null || yy < H.ymax) && (H.zmin == null || zz > H.zmin - 0.02);
  const o = V(0, y, z), top = yt != null ? yt : rayOut(T, 0, y, zt, 0, 1, 0, keep), v = V(0, yt != null ? yt - y : top == null ? 0.05 : top, zt - z).normalize();
  const n = new THREE.Vector3().crossVectors(X, v), up = (x, yy, zz) => keep(x, yy, zz) && (yy - o.y) * v.y + (zz - o.z) * v.z > -0.02;
  // (an animal's fur and brows are not pressed in: the band goes over all that is under its width)
  let hull = xs ? [[xs, 0], [-xs, 0], [xs, 0.012], [-xs, 0.012]] : [[0, 0]];
  for (const d of rig.quad ? [-w / 2, 0, w / 2] : [0]) hull = tautCut(T, o.clone().addScaledVector(n, d), X, v, { keep: up, more: hull });
  if (press) for (const q of hull) if (q[1] > 0.03) { const r = Math.hypot(q[0], q[1]), k = 1 - (press * q[1]) / r / r; q[0] *= k; q[1] *= k; }
  return { o, u: X, v, n, hull, gap };
}
const strip = (b, a, n = 28, soft = 3) => along(b.hull, b.o, b.u, b.v, { a0: Math.PI / 2 - a, a1: Math.PI / 2 + a, n, gap: b.gap, soft });
/** the hair under a band lies under it */
function pressBand(rig, b, S, w, a) {
  if (rig.quad) return;
  const q = V(0, 0, 0), n = S.P.length - 1, R = S.P.map((p) => q.subVectors(p, b.o).length());
  pressIn(rig, rig.head, [rig.head], (x, y, z) => {
    q.set(x, y, z).sub(b.o);
    const d = q.dot(b.n), U = q.dot(b.u), W = q.dot(b.v), ad = Math.abs(d);
    if (ad > w * 1.3 || W < 0.01) return null;
    const r = Math.hypot(U, W), t = ((Math.atan2(W, U) - (Math.PI / 2 - a)) / (2 * a)) * n;
    if (t < 0 || t > n) return null;
    const i = Math.min(n - 1, t | 0), lim = R[i] + (R[i + 1] - R[i]) * (t - i) - 0.002 + Math.max(0, ad - w * 0.5) * 1.2;
    if (r <= lim) return null;
    q.copy(b.o).addScaledVector(b.n, d).addScaledVector(b.u, (U * lim) / r).addScaledVector(b.v, (W * lim) / r);
    return [q.x, q.y, q.z];
  });
}

function phones(rig, heroId) {
  const H = headOf(heroId), T = headTris(rig, heroId), [y, z, R] = H.ear, list = [];
  // the side of the head under the cushion: a plane through what is there (x = a + b·y + c·z), touching it
  const S = [], a = V(0, 0, 0);
  for (const k of [0, 0.4, 0.8]) for (let i = 0; i < (k ? 10 : 1); i++) { const t = (i / 10) * Math.PI * 2, yy = y + Math.sin(t) * R * k, zz = z + Math.cos(t) * R * k, d = rayOut(T, 0, yy, zz, 1, 0, 0); if (d != null) S.push(V(d, yy, zz)); }
  const p0 = S.reduce((m, q) => m.addScaledVector(q, 1 / S.length), V(0, 0, 0)), nrm = V(1, 0, 0);
  let yy = 0, zz = 0, yz = 0, xy = 0, xz = 0;
  for (const q of S) { a.subVectors(q, p0); yy += a.y * a.y; zz += a.z * a.z; yz += a.y * a.z; xy += a.x * a.y; xz += a.x * a.z; }
  const D = yy * zz - yz * yz;
  if (D > 1e-14) nrm.set(1, -(xy * zz - xz * yz) / D, -(xz * yy - xy * yz) / D).normalize();
  nrm.lerp(X, rig.quad ? 0.6 : 0.35).normalize();        // (the cushions give a little: the cups never lean much)
  p0.addScaledVector(nrm, -a.subVectors(p0, V(p0.x, y, z)).dot(nrm)); p0.y = y; p0.z = z;
  let d = -Infinity;
  for (const q of S) d = Math.max(d, a.subVectors(q, p0).dot(nrm));
  const at = p0.clone().addScaledVector(nrm, d), th = R * 0.36;
  const Q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), nrm);
  const put = (g, key, up) => { g.applyQuaternion(Q).translate(at.x + nrm.x * up, at.y + nrm.y * up, at.z + nrm.z * up); const m = g.clone(); mirror(m); list.push(painted(g, key), painted(m, key)); };
  put(new THREE.TorusGeometry(R * 0.72, R * 0.27, 7, 22).rotateX(Math.PI / 2).scale(1, 0.75, 1), 'leather::15171b', R * 0.1);
  put(new THREE.CylinderGeometry(R * 0.7, R * 0.7, R * 0.12, 18), 'cloth::0e1013', R * 0.1);
  put(lathe([[0.94, 0.2], [1.0, 0.3], [1.0, 0.56], [0.86, 0.72], [0.55, 0.76], [0, 0.76]].map(([r, h]) => [r * R, h * R]), 22), 'plastic::22252c', 0);
  put(new THREE.TorusGeometry(R * 0.66, R * 0.075, 5, 24).rotateX(Math.PI / 2), 'glow::29f6ff', R * 0.75);
  put(new THREE.CylinderGeometry(R * 0.26, R * 0.26, R * 0.06, 14), 'glow::29f6ff', R * 0.76);
  // the band over the head, from cup to cup, and its padded top
  const w = R * 0.62, xs = at.x + nrm.x * R * 0.42, B = overHead(rig, heroId, [at.y + nrm.y * R * 0.4, at.z + nrm.z * R * 0.4], H.top, { xs, press: H.press || 0, gap: 0.0015, w: w * 1.45 }), arc = strip(B, Math.PI / 2, 34);
  list.push(painted(ribbon(arc.P, arc.N, w, R * 0.16), 'plastic::22252c'));
  const mid = Math.round(arc.P.length / 2), cut = (k) => [arc.P.slice(mid - k - 1, mid + k), arc.N.slice(mid - k - 1, mid + k)], [pp, pn] = cut(8);
  list.push(painted(ribbon(pp, pn, w * 1.45, R * 0.3, { end: 0.7 }), 'leather::34383f'));
  // the metal sliders into the cups
  for (const k of [[1, 4], [arc.P.length - 5, arc.P.length - 2]]) list.push(painted(ribbon(arc.P.slice(k[0], k[1]), arc.N.slice(k[0], k[1]), w * 1.1, R * 0.24), 'metal::9aa3ad'));
  pressBand(rig, B, arc, w * 1.45, Math.PI / 2);
  foldFins(rig, heroId);
  const g = new THREE.Group();
  g.add(lookMesh(welded(list)));
  return g;
}
// a surface of revolution about y: [radius, height] from the bottom up
function lathe(pts, k) { return new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), k); }
/** the half of a mirrored pair on the side sx, moved so that `root` is at 0 */
function sideOf(geo, sx, root, s) {
  const g = geo.clone(), p = g.attributes.position, ix = g.index, idx = [];
  for (let i = 0; i < ix.count; i += 3) if (p.getX(ix.getX(i)) * sx > 0) idx.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
  g.setIndex(idx);
  return g.translate(-root[0] * sx, -root[1], -root[2]).scale(s, s, s);
}
// ears or antlers on a headband: at the angle `a` from the top, leaning out by `lean`
function onBand(rig, heroId, { key, w, t, model, root, a, lean, size, hideEars }) {
  const H = headOf(heroId), B = overHead(rig, heroId, H.band, H.top, { press: H.press || 0, w: w * size }), arc = strip(B, Math.PI / 2, 30), list = [painted(ribbon(arc.P, arc.N, w * size, t * size, { end: 0.55 }), key)];
  const n = arc.P.length - 1, mid = n / 2;
  for (const sx of [1, -1]) {
    const i = Math.round(mid - (sx * a) / (Math.PI / n)), p = arc.P[i], r = -Math.atan2(arc.N[i].x, arc.N[i].y) * lean, back = Math.atan2(B.v.z, B.v.y);
    for (const q of piecesOf(model)) {
      const g = sideOf(q.geo, sx, root, size);
      g.rotateZ(r).rotateX(back * 0.5).translate(p.x, p.y - 0.06 * size, p.z);
      list.push(painted(g, q.mat));
    }
  }
  pressBand(rig, B, arc, w * size, Math.PI / 2);
  if (hideEars && H.fold) foldEars(rig, heroId, true);
  const g = new THREE.Group();
  g.add(lookMesh(welded(list)));
  return g;
}
const headSize = (rig, heroId) => { const f = hatFrame(rig, heroId); return (f.a + f.b) / 2; };

// a tiara: its circlet bent to the front of the head, from temple to temple, the points up along it
function tiara(rig, heroId) {
  const H = headOf(heroId), s = headSize(rig, heroId), B = overHead(rig, heroId, H.side, H.brow[1], { yt: H.brow[0], gap: 0.001, w: 0.08 * s }), n = 40, arc = strip(B, Math.PI / 2, n, 4), list = [];
  const D = Math.PI / 180, out = V(0, 0, 0), up = V(0, 0, 0), p = V(0, 0, 0), sd = V(0, 0, 0);
  for (const q of piecesOf('tiara')) {
    const g = q.geo.clone(), P = g.attributes.position, ix = g.index, ang = [], idx = [];
    for (let i = 0; i < P.count; i++) ang.push(Math.atan2(P.getX(i), P.getZ(i)));
    for (let i = 0; i < ix.count; i += 3) { const [a, b, c] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (Math.max(ang[a], ang[b], ang[c]) - Math.min(ang[a], ang[b], ang[c]) < 3) idx.push(a, b, c); }
    for (let i = 0; i < P.count; i++) {
      const A = Math.abs(ang[i]) / D, t = Math.sign(ang[i]) * (A < 50 ? (A / 50) * 0.6 : 0.6 + ((A - 50) / 130) * 0.4), f = (1 - t) * 0.5 * n, k = Math.min(n - 1, Math.max(0, Math.floor(f))), w = f - k;
      p.lerpVectors(arc.P[k], arc.P[k + 1], w); out.lerpVectors(arc.N[k], arc.N[k + 1], w).normalize();
      // the points stand between straight up from the head and out of it
      sd.subVectors(arc.P[k + 1], arc.P[k]).normalize(); up.crossVectors(sd, out).normalize(); if (up.z > 0) up.negate();
      const e = Math.min(1, Math.max(0, (A - 95) / 60)), rr = Math.hypot(P.getX(i), P.getZ(i)) - 1.0, hh = P.getY(i) - 0.16;
      p.addScaledVector(out, (rr * (1 - 0.4 * e) + hh * 0.5) * s).addScaledVector(up, hh * s * 0.86);
      P.setXYZ(i, p.x, p.y, p.z);
    }
    g.setIndex(idx); g.computeVertexNormals();
    list.push(painted(g, q.mat));
  }
  pressBand(rig, B, arc, 0.05 * s * 2, Math.PI / 2);
  const g = new THREE.Group();
  g.add(lookMesh(welded(list)));
  return g;
}

// ---------------------------------------------------------------- on top of the head
function party(rig, heroId) {
  const H = headOf(heroId), T = headTris(rig, heroId), C = H.cone, r = C.r, s = r / 0.7, keep = (x, y) => H.ymax == null || y < H.ymax;
  // it stands on the head round its rim
  const top = rayOut(T, 0, 0.03, C.z, 0, 1, 0, keep) + 0.03;
  let low = 0, zf = 0, zb = 0;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, y = rayOut(T, Math.sin(a) * r * 0.8, 0.03, C.z + Math.cos(a) * r * 0.8, 0, 1, 0, keep), v = y == null ? top - r * 0.4 : y + 0.03; low += Math.max(v, top - r * 0.5) / 12; if (Math.cos(a) > 0.8) zf += v / 3; if (Math.cos(a) < -0.8) zb += v / 3; }
  const press = Math.min(top - low, H.press || 0), at = V(0, low - press * 0.3 - 0.002, C.z), rx = Math.max(-0.3, Math.min(0.3, zf && zb ? Math.atan2(zb - zf, 1.6 * r) * 0.7 : 0));
  const g = wholeOf('party').clone().translate(0, -0.72, 0).scale(s, s, s), list = [];
  g.rotateX(rx).rotateZ(C.rz).translate(at.x - Math.sin(C.rz) * 0.0, at.y, at.z);
  list.push(g);
  // the elastic: round the head, under the chin
  const [cy, cz] = H.chin, o = V(0, (at.y + cy) / 2, (at.z + cz) / 2), v = V(0, at.y - cy, at.z - cz).normalize(), hull = tautCut(T, o, X, v, { keep, more: [[r * 0.95, at.clone().sub(o).dot(v)], [-r * 0.95, at.clone().sub(o).dot(v)]] });
  const E = along(hull, o, X, v, { n: 40, gap: 0.0008, soft: 1 });
  list.push(painted(cord(E.P, 0.0014, true, 4), 'cord::f4f4f0'));
  // the hair inside the cone
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, 0)).premultiply(new THREE.Matrix4().makeRotationZ(C.rz)).setPosition(at), mi = m.clone().invert(), q = V(0, 0, 0);
  pressIn(rig, rig.head, [rig.head], (x, y, z) => {
    q.set(x, y, z).applyMatrix4(mi);
    if (q.y < 0) return null;
    const d = Math.hypot(q.x, q.z), lim = r * 0.8 * (1 - q.y / (1.85 * s));
    if (d > r * 1.12 || q.y > 1.8 * s) { if (d > r * 1.12) return null; q.y = 0; } else if (d <= lim) return null;
    if (d > r * 0.8) q.y = Math.min(q.y, 0); else q.y = Math.min(q.y, Math.max(0, (1 - d / (r * 0.8)) * 1.8 * s));
    q.applyMatrix4(m);
    return [q.x, q.y, q.z];
  });
  const G = new THREE.Group();
  G.add(lookMesh(welded(list)));
  return G;
}
function halo(rig, heroId) {
  // over the head, and over the ears that stand up on it
  const s = headSize(rig, heroId), T = headTris(rig, heroId), H = headOf(heroId), f = hatFrame(rig, heroId), z = f.pos.z;
  let top = (rayOut(T, 0, 0.03, z, 0, 1, 0) || 0.1) + 0.03;
  if (H.tall) top = Math.max(top, H.tall);
  for (const e of rig.ears || []) { if (H.fold) top = Math.max(top, e.position.y + 0.1); }
  const R = s * 0.82, ring = new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.1, 12, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe68a }));
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.27, 10, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe68a, transparent: true, opacity: 0.22, depthWrite: false })));
  const g = new THREE.Group();
  g.position.set(0, top + s * 0.42, z); g.add(ring);
  g.userData.anim = (t) => { ring.position.y = Math.sin(t * 2.2) * 0.07 * s; ring.rotation.y = t * 0.6; };
  g.userData.anim(0);
  return g;
}

// ---------------------------------------------------------------- all of them
/** put a hat on a hero's rig: the object now on the head (null for none) */
export function putHat(rig, heroId, id) {
  let g = null;
  const s = () => headSize(rig, heroId);
  if (HAT[id]) {
    g = new THREE.Group();
    wearCrowned(rig, heroId, id, g);
    if (id === 'propeller') {
      const p = lookMesh(wholeOf('propblade').clone());
      p.position.y = 1.29;
      g.add(lookMesh(wholeOf('propeller').clone()), p);
      g.userData.anim = (t) => { p.rotation.y = t * 14; };
    } else if (id === 'flame') {
      g.add(lookMesh(wholeOf('flame').clone()));
      // eight flames round it, one draw
      const tips = new THREE.InstancedMesh(wholeOf('flametip').clone(), uberMaterial('std', true), 8), at = [], S = V(1, 1, 1), m = new THREE.Matrix4();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; at.push([V(Math.sin(a), 0.6, Math.cos(a)), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.cos(a) * -0.18, a, Math.sin(a) * 0.18))]); }
      tips.frustumCulled = false;
      g.add(tips);
      g.userData.anim = (t) => {
        at.forEach(([p, q], i) => { S.y = 0.72 + 0.4 * Math.abs(Math.sin(t * 9 + i * 1.7)); tips.setMatrixAt(i, m.compose(p, q, S)); });
        tips.instanceMatrix.needsUpdate = true;
      };
      g.userData.anim(0);
    } else g.add(lookMesh(wholeOf(id).clone()));
  } else if (id === 'phones') g = phones(rig, heroId);
  else if (id === 'bunny') g = onBand(rig, heroId, { key: 'plastic::f4f0f4', w: 0.13, t: 0.07, model: 'bunny', root: [0.38, 0.84, 0], a: 0.42, lean: 0.45, size: s() * (rig.quad ? 1.25 : 1), hideEars: true });
  else if (id === 'antlers') g = onBand(rig, heroId, { key: 'leather::5a3a22', w: 0.13, t: 0.07, model: 'antlers', root: [0.5, 0.86, -0.06], a: 0.5, lean: 0.3, size: s() * 0.92, hideEars: false });
  else if (id === 'tiara') g = tiara(rig, heroId);
  else if (id === 'party') g = party(rig, heroId);
  else if (id === 'halo') g = halo(rig, heroId);
  if (g) rig.head.add(g);
  return g;
}
/** the head as it was before a hat */
export function hatOff(rig) { pressOut(rig); earsBack(rig); }
export { hatFrame, headOf };
