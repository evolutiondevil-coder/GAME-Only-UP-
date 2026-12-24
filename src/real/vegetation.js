// Trees, bushes, hedges, flower beds and grass. Everything is instanced (a
// handful of draw calls for thousands of plants) and shares one foliage
// material and one picture (leafAtlas.js). A crown is a dark heart with leaf
// clusters all over it: cards cut out by the picture's alpha, lit as the round
// crown they lie on, so the light runs softly over the whole tree. Colour per
// plant, a gentle sway in the wind.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { leafAtlas, tileUV, TILE } from './leafAtlas.js';
import { mulberry32 } from '../rng.js';

const TRUNK = new THREE.Color(0.34, 0.25, 0.17);
const PLAIN = tileUV(TILE.plain, 0.5, 0.5);

// paint a part: colour per vertex and the "is leaf" flag (its place in the
// picture: its own if it has one (userData.tiled), else the plain tile)
export function paint(g, leaf, shade) {
  const p = g.attributes.position, n = p.count;
  if (!g.userData.tiled) {
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv[i * 2] = PLAIN[0]; uv[i * 2 + 1] = PLAIN[1]; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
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

// a lumpy, smooth-shaded ball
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

// Flat cards with a tile of the picture on each, as one geometry. Each card:
// { c: centre, u, v: half axes (vectors), n: the normals of its four corners or one, k: brightness, t: tile, warm }
export function cards(list, tile) {
  const n = list.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), uv = new Float32Array(n * 8), col = new Float32Array(n * 12), lf = new Float32Array(n * 4).fill(1), idx = [];
  list.forEach((q, i) => {
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], j) => {
      const o = (i * 4 + j) * 3;
      pos[o] = q.c[0] + q.u[0] * a + q.v[0] * b; pos[o + 1] = q.c[1] + q.u[1] * a + q.v[1] * b; pos[o + 2] = q.c[2] + q.u[2] * a + q.v[2] * b;
      const N = Array.isArray(q.n[0]) ? q.n[j] : q.n;
      nor.set(N, o);
      const w = q.warm || 0, k = Array.isArray(q.k) ? q.k[j] : q.k;
      col[o] = k * (1 + w); col[o + 1] = k; col[o + 2] = k * (1 - w);
      uv.set(tileUV(q.t === undefined ? tile : q.t, (a * (q.flip ? -1 : 1) + 1) / 2, (b + 1) / 2), (i * 4 + j) * 2);
    });
    const o = i * 4;
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aLeaf', new THREE.BufferAttribute(lf, 1));
  g.setIndex(idx);
  return g;
}
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// How many clusters lie on a crown (the graphics quality; set by Forest)
let DENS = 1;
/** a crown of leaves: a dark heart and n clusters of leaves over it */
export function leafy(n, sx, sy, sz, seed, x = 0, y = 0, z = 0, { shade = crownShade, tile = TILE.leaves, size = 0.98, lo = false, low = -0.72 } = {}) {
  const rnd = mulberry32(Math.round(seed * 1013) + 7);
  const heart = paint(blob(lo ? 0 : n > 14 ? 1 : 0, sx * 0.8, sy * 0.8, sz * 0.8, seed, x, y, z), 1, (h) => (lo ? 0.62 : 0.4) * shade(h));
  const N = Math.max(6, Math.round(n * DENS)), out = [], m = Math.min(sx, sz), hh = Math.min(sy, m);
  for (let i = 0; i < N; i++) {
    // spread evenly over the ball (few underneath)
    const Y = 1 - (1 - low) * (i + 0.5) / N, r = Math.sqrt(1 - Y * Y), a = i * 2.39996 + seed + rnd() * 0.5;
    const d = [Math.cos(a) * r, Y, Math.sin(a) * r];
    const along = i % 4 === 3;                      // most lie on the crown, some stand out of it
    const q = along ? norm(cross(d, [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5])) : norm([d[0] + (rnd() - 0.5) * 0.95, d[1] + (rnd() - 0.5) * 0.95, d[2] + (rnd() - 0.5) * 0.95]);
    let t = along ? cross(d, q) : cross(q, [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
    t = norm(t);
    const b = cross(q, t), s = (0.5 * (m + hh)) * size * (0.52 + rnd() * 0.2), rr = 0.86 + rnd() * 0.12;
    const c = [x + d[0] * sx * rr, y + d[1] * sy * rr, z + d[2] * sz * rr];
    const u = t.map((v) => v * s), v = b.map((w) => w * s);
    const N4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([e, f]) => {
      const p = [c[0] + u[0] * e + v[0] * f - x, c[1] + u[1] * e + v[1] * f - y, c[2] + u[2] * e + v[2] * f - z];
      return norm([p[0] / sx, p[1] / sy + 0.22, p[2] / sz]);
    });
    const k = shade(Math.min(1, Math.max(0, (d[1] + 1) / 2))) * (0.86 + rnd() * 0.3) * 1.12;
    out.push({ c, u, v, n: N4, k, flip: rnd() < 0.5, warm: (rnd() - 0.4) * 0.22 });
  }
  return join([heart, cards(out, tile)]);
}
export function trunk(r0, r1, h, seg = 7) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, true).translate(0, h / 2, 0);
  g.computeVertexNormals();
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...tileUV(TILE.bark, uv.getX(i), uv.getY(i)));
  g.userData.tiled = true;
  return g;
}
export function join(parts) {
  const g = mergeGeometries(parts.map((p) => (p.index ? p : mergeVertices(p))));
  return g;
}
/** tufts of a tile standing in a circle: n cards through the middle */
function tufts(n, w, h, tile, lean = 0, y0 = 0) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = k * Math.PI / n + 0.3, c = Math.cos(a), s = Math.sin(a), lx = -s * lean * (k % 2 ? 1 : -1), lz = c * lean * (k % 2 ? 1 : -1);
    out.push({ c: [lx * 0.5, y0 + h / 2, lz * 0.5], u: [c * w / 2, 0, s * w / 2], v: [lx * 0.5, h / 2, lz * 0.5], n: [0, 1, 0], k: [0.62, 0.62, 1.05, 1.05], flip: k % 2 === 1 });
  }
  return cards(out, tile);
}

// species: built once at unit scale, base at y = 0
function species() {
  const S = {};
  const L = leafy, opt = (o) => o;
  // broad-leaved tree, three overlapping crowns
  S.oak = join([
    paint(trunk(0.19, 0.1, 3.3), 0),
    L(22, 1.5, 1.2, 1.5, 1.3, 0, 3.6, 0),
    L(16, 1.12, 0.98, 1.12, 2.9, 0.75, 4.5, 0.3),
    L(16, 1.08, 0.94, 1.08, 4.7, -0.6, 4.3, -0.5),
  ]);
  // simpler broad-leaved tree for streets and far parks
  S.street = join([
    paint(trunk(0.14, 0.09, 2.8, 6), 0),
    L(26, 1.35, 1.25, 1.35, 3.3, 0, 3.6, 0),
  ]);
  S.pine = join(pineParts(7, 7, 6));
  S.pineLo = join(pineParts(4, 5, 4));
  // far version: a few dozen triangles
  S.treeLo = join([paint(trunk(0.15, 0.1, 2.8, 4), 0), L(10, 1.4, 1.28, 1.4, 6.2, 0, 3.6, 0, opt({ lo: true, size: 1.3 }))]);
  // tall slim poplar
  S.poplar = join([
    paint(trunk(0.13, 0.08, 2.0, 6), 0),
    L(26, 0.92, 2.55, 0.92, 5.1, 0, 3.9, 0, opt({ size: 1.15, low: -0.9 })),
  ]);
  // bushes: a round one and a cheap far one
  S.bush = join([L(18, 1, 0.74, 1, 7.7, 0, 0.45, 0, opt({ shade: (h) => 0.5 + 0.55 * h, low: -0.25 }))]);
  S.bushLo = join([L(8, 1, 0.74, 1, 8.3, 0, 0.45, 0, opt({ shade: (h) => 0.5 + 0.55 * h, low: -0.1, lo: true, size: 1.25 }))]);
  // flower bed mound: low and wide, coloured per instance
  S.flowers = join([L(11, 1, 0.36, 1, 9.1, 0, 0.14, 0, opt({ shade: (h) => 0.72 + 0.5 * h, low: 0.05, tile: TILE.blossom, size: 1.15 }))]);
  // grass tuft: crossed cards of blades
  S.tuft = tufts(3, 0.62, 0.42, TILE.grass, 0.1);

  // ---- for the river
  // a crown without a trunk (trees standing in the water get their own trunks)
  S.crown = join([
    L(22, 1.45, 1.12, 1.45, 2.1, 0, 0.9, 0),
    L(16, 1.08, 0.94, 1.08, 3.7, 0.8, 1.6, 0.4),
    L(16, 1.02, 0.88, 1.02, 5.3, -0.7, 1.5, -0.5),
  ]);
  // weeping willow: a broad crown, long tresses hanging down to the ground
  const tress = [];
  for (let k = 0; k < 22; k++) {
    const a = k * 2.39996, R = 1.45 + 0.4 * ((k * 7) % 5) / 5, len = 1.0 + 0.45 * ((k * 3) % 4) / 4, c = Math.cos(a), s = Math.sin(a), w = 0.46, tw = a + Math.PI / 2 + (((k * 5) % 7) / 7 - 0.5) * 1.1;
    tress.push({ c: [c * R, 2.7 - len, s * R], u: [Math.cos(tw) * w, 0, Math.sin(tw) * w], v: [-c * 0.12, -len, -s * 0.12], n: norm([c, 0.35, s]), k: [0.95, 0.95, 0.55, 0.55], warm: 0.03, t: TILE.frond });
  }
  S.willow = join([
    paint(trunk(0.22, 0.13, 2.4, 7), 0),
    L(24, 1.8, 1.0, 1.8, 6.6, 0, 3.1, 0),
    cards(tress),
  ]);
  // the same trees far away (Forest.updateLod): the same crowns, coarser
  const lob = (n, sx, sy, sz, seed, x, y, z) => L(n, sx, sy, sz, seed, x, y, z, { lo: true, size: 1.3 });
  S.oakLo = join([
    paint(trunk(0.17, 0.11, 3.3, 4), 0),
    lob(8, 1.5, 1.2, 1.5, 1.3, 0, 3.6, 0), lob(6, 1.12, 0.98, 1.12, 2.9, 0.75, 4.5, 0.3), lob(6, 1.08, 0.94, 1.08, 4.7, -0.6, 4.3, -0.5),
  ]);
  S.crownLo = join([lob(8, 1.45, 1.12, 1.45, 2.1, 0, 0.9, 0), lob(6, 1.08, 0.94, 1.08, 3.7, 0.8, 1.6, 0.4), lob(6, 1.02, 0.88, 1.02, 5.3, -0.7, 1.5, -0.5)]);
  S.willowLo = join([
    paint(trunk(0.2, 0.13, 2.4, 4), 0),
    lob(8, 1.8, 1.0, 1.8, 6.6, 0, 3.1, 0),
    cards(tress.filter((_, i) => i % 2 === 0).map((t) => ({ ...t, u: t.u.map((v) => v * 1.6) }))),
  ]);
  S.poplarLo = join([paint(trunk(0.13, 0.08, 2.0, 4), 0), lob(10, 0.92, 2.55, 0.92, 5.1, 0, 3.9, 0)]);
  S.streetLo = join([paint(trunk(0.14, 0.1, 2.8, 4), 0), lob(10, 1.35, 1.25, 1.35, 3.3, 0, 3.6, 0)]);
  // reeds: a clump of tall thin leaves, some with a brown head
  const reeds = [tufts(3, 0.85, 1.5, TILE.grass, 0.24)];
  for (let k = 0; k < 4; k++) {
    const a = k * 2.39996, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16, h = 1.35 + ((k * 3) % 4) * 0.12;
    const head = new THREE.CylinderGeometry(0.035, 0.035, 0.24, 5).translate(x * 1.5, h, z * 1.5);
    head.computeVertexNormals();
    reeds.push(paint(head, 0), paint(new THREE.CylinderGeometry(0.009, 0.012, h, 3, 1, true).translate(x * 1.5, h / 2, z * 1.5), 0));   // (its stalk)
  }
  S.reed = join(reeds);
  S.reedLo = join([tufts(2, 0.95, 1.5, TILE.grass, 0.24)]);
  // fern: fronds arching out of the ground
  S.fern = join([fronds(8, 0.95, 0.42, 0.42, 0.3, TILE.frond)]);
  S.fernLo = join([fronds(5, 0.95, 0.42, 0.42, 0.4, TILE.frond, { seg: 2 })]);
  return S;
}
// boughs of needles in tiers round the trunk, drooping; a dark heart
function pineParts(tiers, per, seg) {
  const parts = [paint(trunk(0.15, 0.03, 4.9, seg), 0)], list = [];
  const heart = new THREE.ConeGeometry(0.85, 3.9, 6, 1, true).translate(0, 3.05, 0);
  heart.computeVertexNormals();
  parts.push(paint(heart, 1, (h) => 0.3 + 0.2 * h));
  const n = Math.max(3, Math.round(per * (0.6 + 0.4 * DENS)));
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1), y = 1.35 + u * 3.35, R = 1.72 * (1 - u * 0.86) + 0.12, m = Math.max(3, Math.round(n * (1 - u * 0.45)));
    for (let k = 0; k < m; k++) {
      const a = (k + (t % 2) * 0.5) / m * Math.PI * 2 + t * 0.4, c = Math.cos(a), s = Math.sin(a), droop = 0.42 + 0.12 * ((k * 3 + t) % 3);
      const w = R * 0.66 * (tiers < 6 ? 1.35 : 1.06), kb = 0.62 + 0.42 * u + 0.1 * ((k * 5 + t) % 4) / 4;
      list.push({ c: [c * R * 0.5, y + 0.12 - R * droop * 0.5, s * R * 0.5], u: [-s * w, ((k % 2) - 0.5) * 0.24 * w, c * w], v: [c * R * 0.56, -R * droop * 0.56, s * R * 0.56],
        n: norm([c * 0.75, 0.85, s * 0.75]), k: [kb * 0.62, kb * 0.62, kb, kb], warm: (k % 3 - 1) * 0.04 });
    }
  }
  // the tip: a slender leader (a card here would show its square end against the sky)
  const tip = new THREE.ConeGeometry(0.16, 1.15, 5, 1, true).translate(0, 5.0, 0);
  tip.computeVertexNormals();
  parts.push(paint(tip, 1, (h) => 0.75 + 0.35 * h));
  parts.push(cards(list, TILE.needles));
  return parts;
}
/** arching fronds in a ring (fern, banana): each bent in three pieces */
export function fronds(n, len, rise, droop, wid, tile, { y0 = 0, seg = 3, k0 = 0.6, k1 = 1.05 } = {}) {
  const pos = [], nor = [], uv = [], col = [], lf = [], idx = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + (k % 2) * 0.35, ca = Math.cos(a), sa = Math.sin(a), L = len * (0.82 + 0.26 * ((k * 5) % 7) / 7), roll = ((k * 3) % 5 - 2) * 0.12;
    const b0 = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, al = u * L, up = y0 + Math.sin(u * 2.1) * rise - u * u * droop;
      for (const sd of [-1, 1]) {
        const h = sd * wid * L;
        pos.push(ca * al - sa * h, up + sd * roll * wid - Math.abs(h) * 0.12, sa * al + ca * h);
        nor.push(ca * 0.25, 1, sa * 0.25);
        uv.push(...tileUV(tile, (sd + 1) / 2, u));
        const kk = k0 + (k1 - k0) * Math.min(1, u * 1.4); col.push(kk, kk, kk * 0.96); lf.push(1);
      }
      if (i) { const q = b0 + i * 2; idx.push(q - 2, q - 1, q, q, q - 1, q + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(lf, 1));
  g.setIndex(idx);
  return g;
}

// Leaves lie over one another many deep, so what each pixel of them costs counts most: the light on them is worked
// out at the corners of the cards (their normals are the crown's, smooth: it looks the same); a pixel only reads the
// leaf's picture and whether it stands in a shadow.
const LEAF_LIGHT_PARS = /* glsl */`
varying vec3 vSunL, vAmbL;
uniform vec3 ambientLightColor;
#if NUM_DIR_LIGHTS > 0
struct DirectionalLight { vec3 direction; vec3 color; };
uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };
uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
#endif
#if NUM_POINT_LIGHTS > 0
struct PointLight { vec3 position; vec3 color; float distance; float decay; };
uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
#endif
#ifdef USE_ENVMAP
uniform samplerCube envMap;
uniform float envMapIntensity;
uniform mat3 envMapRotation;
#endif
`;
const LEAF_LIGHT = /* glsl */`
{
  vec3 N = normalize(transformedNormal), V = normalize(-mvPosition.xyz);
  vSunL = vec3(0.0); vAmbL = ambientLightColor * RECIPROCAL_PI;
  #if NUM_DIR_LIGHTS > 0
  { vec3 L = directionalLights[0].direction; float nl = dot(N, L);
    // (the sun through the leaves, and round the shaded side a little)
    vSunL = directionalLights[0].color * (max(nl, 0.0) * RECIPROCAL_PI + vec3(1.15, 1.1, 0.5) * aLeaf * (0.05 * clamp(1.0 - nl, 0.0, 1.0) + 0.2 * pow(clamp(-dot(V, L), 0.0, 1.0), 3.0))); }
  #endif
  #if NUM_HEMI_LIGHTS > 0
  vAmbL += mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.5 * dot(N, hemisphereLights[0].direction) + 0.5) * RECIPROCAL_PI;
  #endif
  #if NUM_POINT_LIGHTS > 0
  for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
    vec3 d = pointLights[i].position - mvPosition.xyz; float D = length(d), k = 1.0 / max(pow(D, pointLights[i].decay), 0.01);
    if (pointLights[i].distance > 0.0) { float q = clamp(1.0 - pow(D / pointLights[i].distance, 4.0), 0.0, 1.0); k *= q * q; }
    vAmbL += pointLights[i].color * k * (0.35 + 0.65 * max(0.0, dot(N, d / max(D, 0.001)))) * RECIPROCAL_PI;
  }
  #endif
  #ifdef USE_ENVMAP
  vAmbL += textureLod(envMap, envMapRotation * (transpose(mat3(viewMatrix)) * N), 12.0).rgb * envMapIntensity;
  #endif
}
`;

// A plant as a picture (plantLod.js): one card, turned to the camera round the
// plant's own axis, lit as the round crown it shows. Within the reach of the
// models it folds up to nothing.
const asPicture = (vs, [k, a, b]) => 'attribute vec4 aPic;\nuniform vec3 uLod;\n' + vs
  .replace('#include <uv_vertex>', `#include <uv_vertex>
  float pH = aPic.w - aPic.z;
  { float h = max(aPic.y, pH * 0.5) * 1.04; vec2 t = 0.5 + vec2(position.x * aPic.y, (position.y - 0.5) * pH) / (2.0 * h);
    vMapUv = (vec2(mod(aPic.x, 4.0), floor(aPic.x / 4.0 + 0.01)) + t) / vec2(4.0, 2.0); }`)
  .replace('#include <beginnormal_vertex>', `
  vec3 pAt = instanceMatrix[3].xyz; float pS = instanceMatrix[1].y;
  vec2 pC = normalize(cameraPosition.xz - pAt.xz + 1e-4); vec3 pR = vec3(pC.y, 0.0, -pC.x);
  vec3 objectNormal = normalize(pR * position.x * 0.8 + vec3(pC.x, 0.0, pC.y) * 0.75 + vec3(0.0, position.y * 1.15 - 0.05, 0.0));`)
  .replace('#include <begin_vertex>', `
  vec3 transformed = pR * position.x * aPic.y + vec3(0.0, aPic.z + position.y * pH, 0.0);
  if (distance(uLod, pAt + vec3(0.0, (aPic.z + aPic.w) * 0.5 * pS, 0.0)) < clamp(${k.toFixed(2)} * pH * pS, ${a.toFixed(2)}, ${b.toFixed(2)})) transformed = vec3(0.0);`);

/** picture: the pictures of plants to draw in place of the leaves (plantLod.js), with the reach of the models */
export function foliageMaterial({ picture = null, uLod = null, reach = null } = {}) {
  // (lit without a shine: cheaper than the full material, and leaves have little of it)
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: picture || leafAtlas(), alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide });
  const uTime = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    if (picture) { sh.uniforms.uLod = uLod; sh.vertexShader = asPicture(sh.vertexShader, reach); }
    sh.vertexShader = 'attribute float aLeaf;\nuniform float uTime;\n' + sh.vertexShader
      .replace('#include <common>', '#include <common>' + LEAF_LIGHT_PARS)
      .replace('#include <project_vertex>', '#include <project_vertex>' + LEAF_LIGHT)
      .replace('#include <color_vertex>', `
        vColor = vec4(1.0);
        vColor.rgb *= color.rgb;
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb * 1.35, aLeaf);
        #endif`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = vec3(position);
        #ifdef USE_INSTANCING
          vec2 ip = instanceMatrix[3].xz;
        #else
          vec2 ip = vec2(0.0);
        #endif
        float sw = aLeaf * max(0.0, position.y - 0.3) * 0.022;
        transformed.x += sin(uTime * 1.3 + ip.x * 0.21 + position.y * 0.6) * sw + aLeaf * 0.012 * sin(uTime * 3.1 + position.x * 9.0 + position.z * 7.0);
        transformed.z += cos(uTime * 1.05 + ip.y * 0.17 + position.x * 0.6) * sw;`);
    sh.fragmentShader = 'varying vec3 vSunL, vAmbL;\n' + sh.fragmentShader
      // (smaller in the distance: the cut-out kept as full as near by)
      .replace('#include <map_fragment>', `
        vec4 sampledDiffuseColor = texture2D(map, vMapUv);
        { vec2 dx = dFdx(vMapUv) * vec2(1024.0, 512.0), dy = dFdy(vMapUv) * vec2(1024.0, 512.0);
          sampledDiffuseColor.a *= 1.0 + 0.22 * max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))); }
        diffuseColor *= sampledDiffuseColor;`)
      .replace('#include <normal_fragment_begin>', '')
      .replace('#include <normal_fragment_maps>', '')
      .replace('#include <lights_lambert_fragment>', '')
      .replace('#include <lights_fragment_begin>', `
        float leafSh = 1.0;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        if (receiveShadow) { DirectionalLightShadow q = directionalLightShadows[0]; leafSh = getShadow(directionalShadowMap[0], q.shadowMapSize, q.shadowIntensity, q.shadowBias, q.shadowRadius, vDirectionalShadowCoord[0]); }
        #endif
        reflectedLight.directDiffuse = diffuseColor.rgb * vSunL * leafSh;
        reflectedLight.indirectDiffuse = diffuseColor.rgb * vAmbL;`)
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <lights_fragment_end>', '')
      .replace('#include <envmap_fragment>', '');
  };
  m.customProgramCacheKey = () => (picture ? 'foliage3-picture' + reach.join() : 'foliage3');
  return { material: m, uTime };
}

const GREENS = ['#4f7a2e', '#5c8a34', '#466f2a', '#6b8f3a', '#3f6626', '#58803a', '#77924a'];
const PINES = ['#2f5228', '#365c2c', '#2a4a26', '#3d6131'];
const REEDS = ['#6f7d3a', '#7f8a44', '#5f6e32', '#8a8a4a'];
const WILLOWS = ['#7c9a46', '#86a24e', '#6f8f3c'];
const BLOOM = ['#d94f7a', '#f2c230', '#e8e4dc', '#9a5cc9', '#e0603a', '#f08fb0', '#ffdd55'];

// Collects plants, then builds one InstancedMesh per (species, area).
export class Forest {
  static density = 1;          // clusters of leaves on a crown (by the graphics quality)
  constructor(rnd) {
    this.rnd = rnd;
    DENS = Forest.density;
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
      inst.matrixAutoUpdate = false;   // (it stands where its plants stand)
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
