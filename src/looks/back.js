// What is worn on the back, seated on each hero's own body:
//  - people: a pack, a jetpack, a guitar, a quiver or a sword lies against the
//    shoulder blades and leans with the back; its straps are loops bent to
//    the hero's own chest and shoulders. Wings grow out of the shoulder
//    blades; a cape goes over the shoulders to two clasps at the collarbones.
//  - animals: things lie along the back, tied on with straps round the trunk;
//    wings grow at the withers and sweep back; the cape and the pack are cut
//    to the animal.
// Everything is measured (looks/measure.js) once per hero and thing, and is one
// draw (a pair of wings: two, they flap).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uberAttrs } from '../heroes/paint.js';
import { trisOf, rayOut, tautCut, along } from './measure.js';
import { painted, welded, wholeOf, lookMat, lookMesh, ribbon, cord, mirror } from './parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
const WINGS = { angel: 'angelwing', bat: 'batwing', butterfly: 'butterfly', phoenix: 'phoenixwing' };
const bodyTris = (rig, heroId) => (rig.quad ? trisOf(rig, heroId, rig.body, 'body') : trisOf(rig, heroId, rig.spine, 'spine'));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** how far to move a thing (its points) along an axis until it touches the body: at(x, y | z) is the body's surface under a point */
function touch(geo, at, own) {
  const p = geo.attributes.position;
  let d = -Infinity;
  for (let i = 0; i < p.count; i++) { const b = at(p.getX(i), p.getY(i), p.getZ(i)); if (b != null) d = Math.max(d, b - own(p, i)); }
  return d > -1e9 ? d : 0;
}
/** a surface sampled on a grid: f(a, b) -> value or null; read back between the samples (the highest near a point) */
function field(a0, a1, b0, b1, st, f) {
  const na = Math.round((a1 - a0) / st) + 1, nb = Math.round((b1 - b0) / st) + 1, v = [];
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) v.push(f(a0 + i * st, b0 + j * st));
  return (a, b) => { const i = Math.round((a - a0) / st), j = Math.round((b - b0) / st); return i < 0 || j < 0 || i >= na || j >= nb ? null : v[i * nb + j]; };
}

// ---------------------------------------------------------------- people (the spine's frame: y up, the back at -z)
// how each thing hangs: straps: 'two' shoulder straps, or one from a shoulder (sx) to the other hip
const MAN = {
  backpack: { y: 0.23, straps: 'two' }, jetpack: { y: 0.24, straps: 'two' },
  guitar: { y: 0.24, straps: -1 }, quiver: { y: 0.25, straps: -1 }, sword: { y: 0.25, straps: 1 },
};
const _backs = new Map();
/** the back: how deep it is at (x, y), and how it leans */
function backOf(rig, heroId) {
  let b = _backs.get(heroId);
  if (b) return b;
  const T = bodyTris(rig, heroId), at = field(-0.16, 0.16, -0.06, 0.36, 0.02, (x, y) => rayOut(T, x, y, 0, 0, 0, -1));
  const deep = (y) => { let d = 0; for (let x = -0.1; x < 0.101; x += 0.02) d = Math.max(d, at(x, y) || 0); return d; };
  const lean = Math.min(0.2, Math.max(0, Math.atan2(Math.max(deep(0.3), deep(0.26)) - deep(0.08), 0.2)));
  _backs.set(heroId, b = { T, at, lean });
  return b;
}
/** a strap round the body: in the upright plane through (x0, y0) and (x1, y1) */
function sling(T, [x0, y0], [x1, y1], w, t, key) {
  const u = V(x0 - x1, y0 - y1, 0).normalize(), o = V((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const H = tautCut(T, o, u, Z, { keep: (x, y) => y < 0.45 }), L = along(H, o, u, Z, { n: 44, gap: 0.0015, soft: 2 });
  return painted(ribbon(L.P, L.N, w, t, { closed: true }), key);
}
function manThing(rig, heroId, id) {
  const M = MAN[id], B = backOf(rig, heroId), g = wholeOf(id).clone(), list = [g];
  g.rotateX(-B.lean).translate(0, M.y, 0);
  const d = touch(g, (x, y) => (y > -0.05 && y < 0.35 ? B.at(x, y) : null), (p, i) => -p.getZ(i));
  g.translate(0, 0, -(d - 0.005));
  if (M.straps === 'two') for (const sx of [1, -1]) list.push(sling(B.T, [sx * 0.092, 0.43], [sx * 0.158, 0.06], 0.036, 0.008, 'strap::1d2026'));
  else list.push(sling(B.T, [M.straps * 0.098, 0.43], [M.straps * -0.158, 0.07], id === 'sword' ? 0.024 : 0.03, 0.006, id === 'guitar' ? 'strap::1d2026' : id === 'quiver' ? 'strap::3a2414' : 'strap::4a1420'));
  return welded(list);
}

// a cape: over the shoulders from two clasps at the collarbones, down the back and hanging free
const CAPE = { NC: 21, NB: 9, NH: 10, X: 0.158, FREE: 0.24, HEM: -0.86 };
const CAPE_OVER = { mira: 0.045, ivo: 0.02, sheriff: 0.02 };   // (what hangs from the belt: it goes over it)
function manCape(rig, heroId) {
  const T = bodyTris(rig, heroId), { NC, NB, NH } = CAPE, D = Math.PI / 180, grid = [];
  for (let j = 0; j < NC; j++) {
    const u = -1 + (2 * j) / (NC - 1), a = Math.abs(u), x = Math.sign(u) * CAPE.X * a ** 0.9, o = V(x, CAPE.FREE, 0);
    const H = tautCut(T, o, Z, Y, { keep: (px, py) => py < 0.47 && py > -0.02 }), col = [];
    const from = (118 - 72 * smooth(0.42, 1, a)) * D, L = along(H, o, Z, Y, { a0: from, a1: 180 * D, n: NB, gap: 0.007, soft: 1 });
    let z = Infinity;
    L.P.forEach((p, i) => { if (i > NB / 2) p.z = Math.min(p.z, z); z = Math.min(z, p.z); col.push(p); });
    grid.push(col);
  }
  // the cloth bridges from fold to fold
  for (let q = 0; q < 4; q++) for (let i = 0; i <= NB; i++) for (let j = 1; j < NC - 1; j++) {
    const p = grid[j][i], m = grid[j - 1][i], n = grid[j + 1][i], mid = (k) => (m[k] + n[k]) / 2;
    if (i > NB * 0.5) p.z = Math.min(p.z, mid('z')); else p.y = Math.max(p.y, mid('y') - 0.002);
  }
  for (let j = 0; j < NC; j++) {
    const u = -1 + (2 * j) / (NC - 1), col = grid[j], b = col[NB].clone();
    for (let i = 1; i <= NH; i++) {
      const t = i / NH, y = b.y + (CAPE.HEM - b.y) * t, fold = Math.sin(u * 11) * 0.022 * t + Math.sin(u * 5 + 1) * 0.012 * t;
      col.push(V(b.x * (1 + t ** 0.8), y + 0.03 * t * u * u, b.z - 0.05 * t - fold - (CAPE_OVER[heroId] || 0) * smooth(0, 0.2, t)));
    }
  }
  // (no crease where it leaves the back)
  for (let q = 0; q < 8; q++) for (const c of grid) for (let i = 4; i < NB + 5; i++) c[i].z = Math.min(c[i].z, (c[i - 1].z + c[i + 1].z) / 2);
  const NR = NB + 1 + NH, pos = [], idx = [], q = V(0, 0, 0), r = V(0, 0, 0), n = V(0, 0, 0), at = (j, i, l) => (l * NC + j) * NR + i;
  for (const l of [0, 1]) for (let j = 0; j < NC; j++) for (let i = 0; i < NR; i++) {
    const p = grid[j][i];
    q.subVectors(grid[Math.min(NC - 1, j + 1)][i], grid[Math.max(0, j - 1)][i]); r.subVectors(grid[j][Math.min(NR - 1, i + 1)], grid[j][Math.max(0, i - 1)]);
    n.crossVectors(r, q).normalize().multiplyScalar(l ? -0.006 : 0);
    pos.push(p.x + n.x, p.y + n.y, p.z + n.z);
  }
  for (let j = 0; j < NC - 1; j++) for (let i = 0; i < NR - 1; i++) {
    const a = at(j, i, 0), b = at(j + 1, i, 0), c = at(j, i + 1, 0), e = at(j + 1, i + 1, 0), N = NC * NR;
    idx.push(a, c, b, b, c, e, a + N, b + N, c + N, b + N, e + N, c + N);
  }
  const rim = (a, b) => { const N = NC * NR; idx.push(a, b, a + N, b, b + N, a + N); };
  for (let j = 0; j < NC - 1; j++) { rim(at(j, 0, 0), at(j + 1, 0, 0)); rim(at(j + 1, NR - 1, 0), at(j, NR - 1, 0)); }
  for (let i = 0; i < NR - 1; i++) { rim(at(0, i + 1, 0), at(0, i, 0)); rim(at(NC - 1, i, 0), at(NC - 1, i + 1, 0)); }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cloth.setIndex(idx); cloth.computeVertexNormals();
  // the gold: a cord along the neckline, a clasp at each end, a cord across the chest between them
  const list = [painted(cloth, 'velvet::b3122e')], edge = grid.map((c) => c[0].clone()), A = edge[0], C = edge[NC - 1];
  list.push(painted(cord(edge, 0.0065), 'gold::f2c14e'));
  for (const c of [A, C]) list.push(painted(new THREE.SphereGeometry(0.017, 12, 8).scale(1, 1, 0.6).translate(c.x, c.y, c.z + 0.003), 'gold::f2c14e'), painted(new THREE.SphereGeometry(0.008, 8, 6).translate(c.x, c.y, c.z + 0.012), 'gem::e0102e'));
  const o = V(0, (A.y + C.y) / 2 - 0.012, 0), a0 = Math.atan2(C.z, C.x), H = tautCut(T, o, X, Z), L = along(H, o, X, Z, { a0, a1: Math.PI - a0, n: 14, gap: 0.004, soft: 1 });
  L.P.forEach((p, i) => { p.y -= 0.03 * Math.sin((i / 14) * Math.PI); p.z = Math.max(p.z, (rayOut(T, p.x, p.y, 0, 0, 0, 1) || 0) + 0.004); });   // (it hangs a little)
  L.P[0].copy(C); L.P[14].copy(A);
  list.push(painted(cord(L.P, 0.0045), 'gold::f2c14e'));
  return welded(list);
}

// ---------------------------------------------------------------- animals (the body's frame: y up, the head at +z)
/** a strap round the trunk at z; over: what is tied on under it ([x, y]) */
function girth(T, z, w, over = []) {
  const o = V(0, 0, z), H = tautCut(T, o, X, Y, { more: over }), L = along(H, o, X, Y, { n: 40, gap: 0.0012, soft: 1 });
  return painted(ribbon(L.P, L.N, w, w * 0.3, { closed: true }), 'strap::1d2026');
}
// how far the coat is from the trunk's axis (y = yc) at z, at the angle a from straight up towards +x; null: nothing there
const trunkR = (T, yc, z, a) => rayOut(T, 0, yc, z, Math.sin(a), Math.cos(a), 0);
// a thing along the back: s its size, rz how it is turned on it (0: as on a person), at: [x, z] of its middle,
// ties: where the straps go round
const PET = {
  guitar: { s: 0.5, rz: -0.3, at: [0, 0.0], ties: [-0.05, 0.075] }, quiver: { s: 0.55, rz: -0.2, at: [0, 0.0], ties: [-0.06, 0.05] },
  sword: { s: 0.55, rz: 0.42, at: [0, 0.0], ties: [-0.07, 0.06] }, jetpack: { s: 0.52, rz: 0, at: [0, 0.01], ties: [-0.03, 0.04] },
};
// An animal's cape, cut to its own back: a cloth laid over the trunk from the
// withers to the croup (in front of the tail, so the tail stays out over it),
// following the back and hanging a little down the flanks, a gold cord along
// the neckline and two clasps at the shoulders. Measured once per animal by
// casting rays at the trunk (its triangles on the body bone), in the body's
// own space, so the cape rides the body as it trots and tilts.
const QCAPE = {
  pincho: { zf: 0.185, zr: -0.215, yc: 0.0 }, panther: { zf: 0.19, zr: -0.205, yc: 0.0 }, fox: { zf: 0.185, zr: -0.22, yc: 0.0 },
  squirrel: { zf: 0.13, zr: -0.13, yc: 0.0 }, dragon: { zf: 0.19, zr: -0.22, yc: 0.0 }, frog: { zf: 0.1, zr: -0.12, yc: 0.0 },
};
const sizeOf = (heroId) => { const c = QCAPE[heroId] || QCAPE.pincho; return Math.min(1, (c.zf - c.zr) / 0.4 + 0.12); };
// (where an animal differs: the squirrel's tail stands up right behind, the frog's head is right in front)
const PET_AT = { squirrel: { guitar: { s: 0.43, at: [0, 0.02] }, quiver: { s: 0.44, at: [0, 0.025] }, sword: { s: 0.36, rz: 0.12, at: [0, 0] }, jetpack: { s: 0.46, at: [0, 0.02] } },
  frog: { guitar: { s: 0.42, at: [0, -0.045] }, sword: { s: 0.4, rz: 0.12, at: [0, -0.045] }, quiver: { s: 0.5, at: [0, -0.025] } } };
const _tops = new Map();
function topOf(rig, heroId) {
  let f = _tops.get(heroId);
  if (f) return f;
  const T = bodyTris(rig, heroId), at = field(-0.12, 0.12, -0.3, 0.3, 0.02, (x, z) => rayOut(T, heroId === 'dragon' && Math.abs(x) < 0.025 ? 0.025 : x, 0, z, 0, 1, 0));   // (between the dragon's spikes)
  _tops.set(heroId, f = { T, at });
  return f;
}
function petThing(rig, heroId, id) {
  const M = { ...PET[id], ...((PET_AT[heroId] || {})[id] || {}) }, k = sizeOf(heroId), s = M.s * k, B = topOf(rig, heroId), cf = QCAPE[heroId] || QCAPE.pincho, zc = (cf.zf + cf.zr) / 2 + M.at[1];
  const y1 = B.at(0, zc + 0.1 * k), y0 = B.at(0, zc - 0.1 * k), pitch = y0 != null && y1 != null ? Math.max(-0.15, Math.min(0.25, Math.atan2(y1 - y0, 0.2 * k))) : 0;
  const g = wholeOf(id).clone().scale(s, s, s).rotateZ(M.rz);
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(V(0, 0, 0));
  g.translate(-c.x, -c.y, 0).rotateX(Math.PI / 2 - pitch - (M.pitch || 0)).translate(M.at[0], 0, zc);
  g.translate(0, touch(g, (x, y, z) => B.at(x, z), (p, i) => p.getY(i)) - 0.004, 0);
  const list = [g], P = g.attributes.position;
  for (const dz of M.ties) {
    const z = zc + dz * k, over = [];
    for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i) - z) < 0.012) over.push([P.getX(i), P.getY(i)]);
    list.push(girth(B.T, z, 0.013, over));
  }
  return welded(list);
}
const _qcape = new Map();
function quadCapeGeo(rig, heroId) {
  if (_qcape.has(heroId)) return _qcape.get(heroId);
  const cf = QCAPE[heroId] || QCAPE.pincho;
  const trunk = bodyTris(rig, heroId);
  // rows from the withers back, columns over the back; a cape, not a coat: tied
  // narrow at the neck (+-52 deg), spreading wider towards the hem (+-86 deg)
  const NZ = 11, NA = 13, angA = (t) => 0.9 + 0.6 * t;
  const ang = (i, j) => { const A = angA(i / (NZ - 1)); return -A + (2 * A * j) / (NA - 1); };
  // how far the cloth stands off the coat: close at the neck, then more and more
  // air under it towards the back and down the sides, and soft folds in it
  const off = (t, a) => 0.009 + 0.042 * t ** 1.2 + 0.03 * t * Math.abs(Math.sin(a)) + 0.007 * t * Math.sin(a * 7 + 1);
  // radius from the trunk's axis for each row and column (a miss: none yet)
  const R = [];
  for (let i = 0; i < NZ; i++) {
    const z = cf.zf + (cf.zr - cf.zf) * (i / (NZ - 1)), row = [];
    for (let j = 0; j < NA; j++) row.push(trunkR(trunk, cf.yc, z, ang(i, j)));
    R.push(row);
  }
  // fill the misses from the neighbours (or a plain oval), then drape: cloth
  // bridges the dips of the coat instead of sinking into them
  for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) {
    if (R[i][j] != null) continue;
    const near = [R[i - 1] && R[i - 1][j], R[i + 1] && R[i + 1][j], R[i][j - 1], R[i][j + 1]].filter((v) => v != null);
    R[i][j] = near.length ? near.reduce((x, y) => x + y, 0) / near.length : 0.09;
  }
  for (let it = 0; it < 12; it++) {
    for (let i = 1; i < NZ - 1; i++) for (let j = 0; j < NA; j++) R[i][j] = Math.max(R[i][j], (R[i - 1][j] + R[i + 1][j]) / 2);
    for (let i = 0; i < NZ; i++) for (let j = 1; j < NA - 1; j++) R[i][j] = Math.max(R[i][j], (R[i][j - 1] + R[i][j + 1]) / 2);
  }
  // the grid: NA columns over the back and a hem on each side that hangs straight down
  const NC = NA + 2, out = [], tv = [], sv = [];
  for (let i = 0; i < NZ; i++) {
    const t = i / (NZ - 1), z = cf.zf + (cf.zr - cf.zf) * t;
    const rowPts = [];
    for (let j = 0; j < NA; j++) {
      const a = ang(i, j), r = R[i][j] + off(t, a);
      // a rounded hem at the back: the middle reaches a little farther over the croup
      rowPts.push([Math.sin(a) * r, cf.yc + Math.cos(a) * r, z - 0.024 * t ** 4 * Math.cos(a) ** 2]);
    }
    // the hems: longer and flaring out towards the back
    const L = rowPts[0], Rr = rowPts[NA - 1], drop = 0.015 + 0.035 * t, flare = 0.006 + 0.03 * t;
    const hemL = [L[0] - flare, L[1] - drop, L[2]], hemR = [Rr[0] + flare, Rr[1] - drop, Rr[2]];
    [hemL, ...rowPts, hemR].forEach((q, j) => { out.push(q); tv.push(t); sv.push(j === 0 ? -1.5 : j === NC - 1 ? 1.5 : -1 + (2 * (j - 1)) / (NA - 1)); });
  }
  // two layers (the inner one a little in, facing the coat) and the rims between them
  const pos = [], tt = [], ss = [], idx = [];
  const center = (q) => [0, cf.yc, q[2]];
  const push = (q, t, sd, inner) => {
    let x = q[0], y = q[1], z = q[2];
    if (inner) { const c = center(q), dx = x - c[0], dy = y - c[1], l = Math.hypot(dx, dy) || 1; x -= (dx / l) * 0.006; y -= (dy / l) * 0.006; }
    pos.push(x, y, z); tt.push(t); ss.push(sd);
  };
  for (const inner of [false, true]) for (let v = 0; v < out.length; v++) push(out[v], tv[v], sv[v], inner);
  const N = out.length, at = (i, j, l) => l * N + i * NC + j;
  for (let i = 0; i < NZ - 1; i++) for (let j = 0; j < NC - 1; j++) {
    const a = at(i, j, 0), b = at(i, j + 1, 0), c = at(i + 1, j, 0), e = at(i + 1, j + 1, 0);
    idx.push(a, c, b, b, c, e);                       // outside, facing away from the coat
    idx.push(a + N, b + N, c + N, b + N, e + N, c + N); // inside
  }
  const rim = (p0, p1) => { idx.push(p0, p1, p0 + N, p1, p1 + N, p0 + N); };
  for (let j = 0; j < NC - 1; j++) { rim(at(0, j + 1, 0), at(0, j, 0)); rim(at(NZ - 1, j, 0), at(NZ - 1, j + 1, 0)); }
  for (let i = 0; i < NZ - 1; i++) { rim(at(i, 0, 0), at(i + 1, 0, 0)); rim(at(i + 1, NC - 1, 0), at(i, NC - 1, 0)); }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cloth.setAttribute('aT', new THREE.Float32BufferAttribute(tt, 1));
  cloth.setAttribute('aS', new THREE.Float32BufferAttribute(ss, 1));
  cloth.setIndex(idx);
  cloth.computeVertexNormals();
  const vel = lookMat('velvet::b3122e');
  uberAttrs(cloth, vel, 'std', cloth.getAttribute('position').count); vel.dispose();
  // the gold cord along the neckline and the clasps at its ends
  const front = [];
  for (let j = 0; j < NC; j++) { const q = out[j]; front.push(new THREE.Vector3(q[0], q[1] + 0.002, q[2] + 0.002)); }
  const neck = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(front), 20, 0.0075, 5, false);
  const gold = lookMat('gold::f2c14e');
  const golds = [neck];
  for (const q of [front[0], front[NC - 1]]) golds.push(new THREE.SphereGeometry(0.014, 8, 6).translate(q.x, q.y, q.z));
  const gg = mergeGeometries(golds.map((g) => g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g).map((g) => { g.deleteAttribute('uv'); return g; }));
  golds.forEach((g) => g.dispose());
  const gn = gg.getAttribute('position').count;
  uberAttrs(gg, gold, 'std', gn); gold.dispose();
  gg.setAttribute('aT', new THREE.Float32BufferAttribute(new Float32Array(gn), 1));
  gg.setAttribute('aS', new THREE.Float32BufferAttribute(new Float32Array(gn), 1));
  const geo = mergeGeometries([cloth.index ? cloth.toNonIndexed() : cloth, gg]);
  cloth.dispose(); gg.dispose();
  _qcape.set(heroId, geo);
  return geo;
}
function quadCape(rig, heroId) {
  const g = new THREE.Group();
  const m = lookMesh(quadCapeGeo(rig, heroId).clone());
  g.add(m);
  const a = m.geometry.attributes.position, base = a.array.slice();
  const T = m.geometry.attributes.aT.array, S = m.geometry.attributes.aS.array;
  let k = 0, last = 0;
  // running or in the air: the back of the cape lifts and ripples, the hems swing out
  g.userData.anim = (t, v) => {
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    const want = v ? Math.min(1, (v.speedNow || 0) / 6) * 0.8 + (v.airNow ? 0.4 : 0) : 0;
    k += (want - k) * Math.min(1, dt * 4);
    const w = t * (3 + 6 * k);
    for (let i = 0; i < a.count; i++) {
      const u = T[i];
      if (u === 0) continue;
      const sd = S[i], hem = Math.max(0, Math.abs(sd) - 1);
      const lift = u * u * (0.006 + 0.03 * k) + 0.004 * u * Math.sin(w - u * 5);
      a.array[i * 3] = base[i * 3] + Math.sign(sd) * hem * (0.004 + 0.012 * k) * (0.6 + 0.4 * Math.sin(w * 0.8 + u * 3));
      a.array[i * 3 + 1] = base[i * 3 + 1] + lift * (1 - 0.6 * Math.abs(Math.min(1, Math.abs(sd))));
      a.array[i * 3 + 2] = base[i * 3 + 2] - lift * 0.35;
    }
    a.needsUpdate = true;
  };
  return g;
}

// An animal's pack, fitted to its own trunk: the pack lies along the middle of
// the back, a pouch hangs from it down each flank (leaning on the coat), and
// two straps go round the chest and the belly just in front of and behind the
// pouches.
const PACK = { TH: 0.96, STRAP: 0.068, R0: 0.07, SINK: 0.012 };
function quadPack(rig, heroId) {
  const cf = QCAPE[heroId] || QCAPE.pincho, trunk = bodyTris(rig, heroId), list = [];
  const zc = (cf.zf + cf.zr) / 2;
  const top = trunkR(trunk, cf.yc, zc, 0) ?? 0.08, flank = trunkR(trunk, cf.yc, zc, Math.PI / 2) ?? 0.08;
  const s = Math.min(1.15, Math.max(0.75, (top + flank) / 2 / PACK.R0));
  list.push(wholeOf('packq').clone().scale(s, s, s).translate(0, cf.yc + top - PACK.SINK * s, zc));
  const r = trunkR(trunk, cf.yc, zc, PACK.TH) ?? flank;
  for (const sx of [1, -1]) {
    // (the pouch's back against the coat)
    const p = wholeOf('packpouch').clone().scale(s, s, s).rotateZ(Math.PI / 2 - PACK.TH).translate(Math.sin(PACK.TH) * (r + 0.002), cf.yc + Math.cos(PACK.TH) * (r + 0.002), zc);
    list.push(sx < 0 ? mirror(p) : p);
  }
  for (const dz of [-PACK.STRAP, PACK.STRAP]) list.push(girth(trunk, zc + dz * s, 0.011 * s));
  return welded(list);
}

// ---------------------------------------------------------------- wings
// one is modelled (the right); its root is put on the shoulder blade (or beside the withers) and it turns there
function wings(rig, heroId, id) {
  const g = new THREE.Group(), geo = wholeOf(WINGS[id]).clone(), p = geo.attributes.position, piv = [];
  let zr = -Infinity;
  for (let i = 0; i < p.count; i++) if (p.getX(i) < ROOT) zr = Math.max(zr, p.getZ(i));
  geo.translate(0, 0, -zr);
  // how it is held at rest; then its root is pushed a little into the body where it first touches it
  const W = rig.quad ? PET_WING[heroId] || PET_WING.pincho : { s: 1, x: 0.045, y: 0.27 }, B = rig.quad ? topOf(rig, heroId) : backOf(rig, heroId), rest = rig.quad ? 0.75 : 0.3, x = W.x / W.s;
  const at = rig.quad ? V(0, 0, W.z) : V(0, W.y, 0), rx = rig.quad ? W.rx : -B.lean * 0.6, SINK = (id === 'butterfly' ? 0.004 : 0.012) * (rig.quad ? 5 * W.s : 1), v = V(0, 0, 0), e = new THREE.Euler(rx, 0, 0);
  const D = [];
  for (let i = 0; i < p.count; i++) {
    if (p.getX(i) > ROOT) continue;
    v.fromBufferAttribute(p, i).applyAxisAngle(Y, rest); v.x += x; v.multiplyScalar(W.s).applyEuler(e).add(at);
    const b = rig.quad ? rayOut(B.T, v.x, 0, v.z, 0, 1, 0) : B.at(v.x, v.y);
    if (b != null) D.push(rig.quad ? b - v.y : b + v.z);
  }
  D.sort((a, b) => b - a);
  const d = D[0] || 0;
  // (an animal's back is curved: in until a good part of the root is in, a root that lies along it only a little)
  if (rig.quad) at.y = d - Math.min(SINK, d - (D[Math.floor(D.length * 0.12)] || 0) + 0.005); else at.z = SINK - d;
  g.position.copy(at); g.rotation.x = rx; g.scale.setScalar(W.s);
  for (const sx of [1, -1]) {
    const side = new THREE.Group(), q = new THREE.Group();
    side.scale.x = sx; side.position.x = x * sx;
    q.rotation.y = rest;
    q.add(lookMesh(sx > 0 ? geo : geo.clone())); side.add(q); g.add(side); piv.push(q);
  }
  const fast = id === 'butterfly' ? 2.2 : 1;
  let ph = 0, last = 0;
  g.userData.anim = (t, v) => {
    const air = v && v.airNow ? 1 : 0, dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    ph += dt * fast * (air ? 9 : 2.2);
    const a = (air ? rest * 0.4 : rest) + (air ? 0.38 : 0.1) * Math.sin(ph);
    for (const q of piv) q.rotation.y = a;
  };
  return g;
}
const ROOT = 0.13;   // (how far out from the middle a wing's root reaches)
const PET_WING = { pincho: { s: 0.55, x: 0.03, z: 0.13, rx: 1.0 }, panther: { s: 0.5, x: 0.03, z: 0.13, rx: 1.0 }, fox: { s: 0.55, x: 0.03, z: 0.13, rx: 1.0 }, squirrel: { s: 0.42, x: 0.025, z: 0.09, rx: 1.0 }, dragon: { s: 0.58, x: 0.035, z: 0.12, rx: 1.0 }, frog: { s: 0.42, x: 0.03, z: 0.03, rx: 1.0 } };

// ---------------------------------------------------------------- all of them
const _made = new Map();
const made = (heroId, id, f) => { const k = heroId + ':' + id; let g = _made.get(k); if (!g) _made.set(k, g = f()); return g.clone(); };
/** a cloth that hangs free below y0: it swings out when running and in the air */
function sway(m, y0) {
  const a = m.geometry.attributes.position, b = a.array.slice();
  let k = 0, last = 0;
  return (t, v) => {
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    const want = v ? Math.min(1, (v.speedNow || 0) / 6) * 0.85 + (v.airNow ? 0.35 : 0) : 0;
    k += (want - k) * Math.min(1, dt * 4);
    for (let i = 0; i < a.count; i++) {
      const y = b[i * 3 + 1], d = y0 - y;
      if (d <= 0 || b[i * 3 + 2] > -0.03) continue;
      const f = (0.06 + k * (0.3 + 0.55 * d)) * d + 0.025 * d * Math.sin(t * (3 + 6 * k) - d * 6);
      a.array[i * 3 + 1] = y + d * (1 - Math.cos(f)) * 0.9;
      a.array[i * 3 + 2] = b[i * 3 + 2] - Math.sin(f) * d * 1.2;
    }
    a.needsUpdate = true;
  };
}
export const isWings = (id) => !!WINGS[id];
/** put a thing on a hero's back: the object now on it (null for none) */
export function putBack(rig, heroId, id) {
  let g = null;
  if (WINGS[id]) g = wings(rig, heroId, id);
  else if (id === 'cape' && rig.quad) g = quadCape(rig, heroId);
  else if (id === 'cape') {
    const m = lookMesh(made(heroId, id, () => manCape(rig, heroId)));
    g = new THREE.Group(); g.add(m); g.userData.anim = sway(m, 0.2);
  } else if (MAN[id]) {
    const geo = made(heroId, id, () => (!rig.quad ? manThing(rig, heroId, id) : id === 'backpack' ? quadPack(rig, heroId) : petThing(rig, heroId, id)));
    g = new THREE.Group(); g.add(lookMesh(geo));
    if (id === 'jetpack') flames(g, rig, heroId);
  }
  if (g) (rig.quad ? rig.body : rig.spine).add(g);
  return g;
}
// the jetpack's two flames, at its nozzles (the lowest of its model, wherever it was put)
function flames(g, rig, heroId) {
  const m = wholeOf('jetpack'), p = m.attributes.position, q = g.children[0].geometry.attributes.position, fl = [];
  // (the first p.count points of what is worn are the model's own, moved: the nozzles are found by them)
  for (const sx of [-1, 1]) {
    const c = V(0, 0, 0), u = V(0, 0, 0);
    let n = 0, k = 0;
    for (let i = 0; i < p.count; i++) {
      if (p.getX(i) * sx < 0.03) continue;
      if (p.getY(i) < -0.245) { c.x += q.getX(i); c.y += q.getY(i); c.z += q.getZ(i); n++; }
      else if (p.getY(i) > 0.13 && Math.abs(p.getX(i) - sx * 0.095) < 0.08) { u.x += q.getX(i); u.y += q.getY(i); u.z += q.getZ(i); k++; }
    }
    c.divideScalar(n || 1); u.divideScalar(k || 1).sub(c);
    const f = lookMesh(wholeOf('jetflame').clone()), s = u.length() / 0.41;
    f.position.copy(c); f.quaternion.setFromUnitVectors(Y, u.normalize()); f.userData.s = s;
    g.add(f); fl.push(f);
  }
  let k = 0, last = 0;
  g.userData.anim = (t, v) => {
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    k += ((v && v.airNow ? 1 : 0.12) - k) * Math.min(1, dt * 8);
    fl.forEach((f, i) => { const s = k * (0.85 + 0.25 * Math.sin(t * 37 + i * 2)), z = f.userData.s; f.scale.set((0.8 + 0.3 * k) * z, Math.max(0.01, s) * z, (0.8 + 0.3 * k) * z); f.visible = k > 0.05; });
  };
}
