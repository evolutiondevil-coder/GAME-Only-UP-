// FROM THE SEA TO THE SUMMIT: what the steps look like. Parts are built in the
// step's own frame (centre at the origin, yaw 0, +z along the way), as on the
// other maps; where one stands on the bottom, c.foot says where that is.
//   the bay: boats, buoys, rafts, the lighthouse and its stairs, the pier;
//   the beach: castles, parasols, sun beds, boards, a bar, a lifeguard's tower;
//   the meadows: stepping stones, hay, water lilies, carts, jetties;
//   the forest: mushrooms, stumps, boughs, decks round trees, nests;
//   the gorge: basalt, crags, wet stones, catwalks, arches;
//   the high mountain: boulders, cairns, huts, slabs, ledges;
//   the clouds: clouds, drops, stars of ice, baskets, kites, rainbows;
//   the snow: floes, crystals, icicles, balls and beams of ice, sleds.
// What must not move with a step that moves (its stand, the frame a log swings
// in, the cable of a gondola) comes from standOf(), as things of their own.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, cylinder, place, projectUV, clean } from '../real/geometry.js';
import { rod } from '../real/platforms.js';
import { boulder, rockBlock, riverParts, logGeo, deckParts } from '../river/props.js';
import { SEA, BEACH, MEADOW, FOREST, GORGE, ROCKS, CLOUDS, SNOW } from './peakCourse.js';

const TAU = Math.PI * 2;
const hash = (id, k) => { const x = Math.sin(id * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// colours that go with sun and sea
const GAY = ['e8483c', '2f8fd8', 'f4b52c', '35b39a', 'f27a3a', 'e86a9a', '5a66d0', '7cbf3c'];
const HULL = ['d84a3a', '2a6fae', 'e9a12a', '2f9a86', 'f3efe4', 'c8406a', '30527e', '5aa04a'];
const PALE = 'f7f3ea';
const RAINBOW = ['e8433a', 'f28a2e', 'f7d13c', '5cc04a', '35a7dc', '4a63cf', '9a55c4'];

/** a plain colour as a material of the library (all of these are drawn together) */
export function hue(lib, hex, rough = 0.62, metal = 0) {
  const key = `hue-${hex}-${rough}-${metal}`;
  if (!lib.cache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color('#' + hex), roughness: rough, metalness: metal });
    lib.cache.set(key, m); lib.cache.set(key + '#rim', m);
  }
  return key;
}
// one of the library's textures in a colour of its own: k0 + k1 * its brightness
function dyed(set, color, k0, k1, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughness: o.rough || 0.95, metalness: 0, emissive: o.emissive || 0, normalScale: new THREE.Vector2(o.bump || 1, o.bump || 1) });
  const c = new THREE.Color(color);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDye = { value: c };
    sh.fragmentShader = 'uniform vec3 uDye;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  diffuseColor.rgb = uDye * (${k0.toFixed(3)} + ${k1.toFixed(3)} * dot(sampledDiffuseColor.rgb, vec3(0.333)));`);
  };
  m.customProgramCacheKey = () => `peak-dyed-${k0}-${k1}`;
  return m;
}

export function registerPeakMaterials(lib, uTime) {
  const S = lib.sets, reg = (key, m) => { lib.cache.set(key, m); lib.cache.set(key + '#rim', m); };
  reg('sand', dyed(S.dirt, '#edd29a', 0.5, 1.5, { bump: 0.7 }));
  reg('sandWet', dyed(S.dirt, '#b99a68', 0.45, 1.3, { bump: 0.6, rough: 0.6 }));
  reg('straw', dyed(S.bark, '#e2bd62', 0.35, 2.4));
  reg('moss', dyed(S.grass, '#8fb04c', 0.25, 4.2));
  // clouds to stand on: white all through, a little blue where no light falls
  const cloud = (hex, shade) => {
    const m = new THREE.MeshLambertMaterial({ color: hex, emissive: shade, emissiveIntensity: 1 });
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
  { float e = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); outgoingLight += diffuseColor.rgb * e * e * 0.22; }
#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'peak-cloud';
    return m;
  };
  reg('cloud', cloud(0xf6f8ff, 0x3c4658));
  reg('cloudGrey', cloud(0x9da1aa, 0x282a2f));
  // water in a drop, and the pools on the summit
  reg('drop', new THREE.MeshStandardMaterial({ color: 0x3aa8e0, emissive: 0x0a4a78, roughness: 0.06, metalness: 0.1 }));
  reg('pool', new THREE.MeshStandardMaterial({ color: 0x2fb4d6, emissive: 0x06405a, roughness: 0.05, metalness: 0 }));
  // clear ice: light along its edges, clouds and cracks frozen into it
  const crystal = new THREE.MeshStandardMaterial({ color: 0x9fdcf4, emissive: 0x1d5f88, roughness: 0.1, metalness: 0.05, flatShading: true });
  crystal.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vIce;\n' + sh.vertexShader.replace('#include <project_vertex>', 'vIce = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>');
    sh.fragmentShader = 'varying vec3 vIce;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
  { vec3 q = vIce + 0.5 * sin(vIce.yzx * vec3(1.7, 2.3, 1.1));
    float e = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), m = 0.5 + 0.5 * sin(q.y * 0.9 + q.x * 0.8 - q.z * 0.6), c = abs(sin(q.y * 1.3 + q.x * 2.1 + 1.4 * sin(q.z * 1.9))), v = abs(sin(q.x * 1.4 - q.y * 0.7 + q.z * 1.6));
    outgoingLight *= 0.8 + 0.34 * m;
    outgoingLight += vec3(0.62, 0.8, 0.88) * (smoothstep(0.07, 0.0, c) * 0.42 + smoothstep(0.05, 0.0, v) * 0.3 + e * e * 0.3); }
#include <opaque_fragment>`);
  };
  crystal.customProgramCacheKey = () => 'peak-crystal';
  reg('crystal', crystal);
  reg('lampOn', new THREE.MeshStandardMaterial({ color: 0xffe9b0, emissive: 0xffc050, emissiveIntensity: 1.5, roughness: 0.3 }));
  void uTime;
}

// ------------------------------------------------------------------ shapes
/** a heap of soft balls with a flat top: a cloud to stand on */
export function cloudGeo(r, top, depth, seed) {
  const list = [], n = Math.max(7, Math.round(r * 6)), flat = (g) => {
    g = mergeVertices((g.deleteAttribute('uv'), g.deleteAttribute('normal'), g));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > top - 0.07) p.setY(i, top - 0.07 + (0.09 * (y - top + 0.07)) / (0.1 + y - top + 0.07));
      if (y < top - depth) p.setY(i, top - depth + (y - top + depth) * 0.25);
    }
    g.computeVertexNormals();
    return clean(g);
  };
  list.push(flat(new THREE.SphereGeometry(1, 16, 8).scale(r * 0.98, depth * 0.62, r * 0.98).translate(0, top - depth * 0.5, 0)));
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + hash(seed, k) * 0.4, q = r * (0.3 + 0.12 * hash(seed, k + 20)), d = r * 1.02 - q * 0.62;
    list.push(flat(new THREE.SphereGeometry(q, 10, 7).scale(1, 0.82, 1).translate(Math.cos(a) * d, top - q * 0.62 - 0.1 * hash(seed, k + 40), Math.sin(a) * d)));
  }
  return list;
}
/**
 * a boat, whole: the sides stand outside the floor all along (hx, hz: half the
 * floor), then the bow closes in front of it. A pale strake on top, `hex` below,
 * a rail that is thick, a stern that is shut, and boards cut to the shape.
 * o: depth (under the floor), bow (m past the floor), full (how blunt), rise (of
 * the stem), n (boards), wood: [two tints], rail/hull: roughness
 */
function boat(P, Hue, lib, hx, hz, top, hex, o = {}) {
  const { depth = 0.72, bow = 0.72, full = 2.3, from = 0.5, rise = 0.24, n = 5, wood = ['wood::ecd2a4', 'wood::e2c492'], strake = PALE, rough = 0.45 } = o;
  const T = 0.065, W = hx + T + 0.03, z0 = -hz - T, zt = hz * from, L = hz + bow, m = 8, zs = [z0, -hz * 0.4, zt];
  for (let k = 1; k <= 9; k++) zs.push(zt + (L - zt) * Math.sin((k / 9) * Math.PI / 2));
  const wide = (z, w) => w * Math.max(0, 1 - Math.max(0, (z - zt) / (L - zt)) ** full);
  const lift = (z) => 0.055 + rise * Math.max(0, (z - zt) / (L - zt)) ** 2, deep = (z) => depth * (1 - 0.5 * Math.max(0, (z - hz * 0.2) / (L - hz * 0.2)) ** 2.4);
  const tri = (list, mat, tile, round) => { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3)); if (round) g = mergeVertices(g, 1e-4); g.computeVertexNormals(); P(projectUV(clean(g), tile), mat); };
  const quad = (out, a, b, c, d) => out.push(a, b, c, a, c, d);
  // a cross section: from the rail down round the keel to the other rail (j = 0 .. m), flat at the sides, round below
  const at = (z, j) => { const a = (j / m) * Math.PI, c = Math.cos(a), sn = Math.sin(a), w = wide(z, W), u = top + lift(z); return [Math.sign(c) * Math.abs(c) ** 0.5 * w, u - (deep(z) + lift(z)) * sn ** 0.75, z]; };
  // (the strake: the first 0.17 m under the rail, a little proud of the hull)
  const low = [], strk = [], cap = [], inn = [];
  for (let i = 0; i + 1 < zs.length; i++) {
    const a = zs[i], b = zs[i + 1];
    for (let j = 0; j < m; j++) quad(low, at(a, j), at(b, j), at(b, j + 1), at(a, j + 1));
    for (const sx of [1, -1]) {
      const e = (z, dx, y) => [sx * Math.max(0.001, wide(z, W) + dx * Math.min(1, wide(z, W) / 0.2)), y, z], q = (out, ...v) => (sx > 0 ? quad(out, ...v) : quad(out, v[0], v[3], v[2], v[1]));
      const ua = top + lift(a), ub = top + lift(b);
      q(strk, e(a, 0.025, ua), e(b, 0.025, ub), e(b, 0.02, ub - 0.16), e(a, 0.02, ua - 0.16));
      q(strk, e(a, 0.02, ua - 0.16), e(b, 0.02, ub - 0.16), e(b, -0.02, ub - 0.19), e(a, -0.02, ua - 0.19));
      q(cap, e(a, -T, ua), e(b, -T, ub), e(b, 0.025, ub), e(a, 0.025, ua));
      q(inn, e(a, -T, top - 0.06), e(b, -T, top - 0.06), e(b, -T, ub), e(a, -T, ua));
    }
  }
  // the stern: shut, its own thickness on top
  const st = [], c0 = [0, top - depth * 0.3, z0]; for (let j = 0; j < m; j++) st.push(c0, at(z0, j), at(z0, j + 1));
  const u0 = top + lift(z0), w0 = W + 0.025;
  st.push(c0, at(z0, m), at(z0, 0));
  tri(low, Hue(hex, rough), [2, 2], true); tri(st, Hue(hex, rough), [2, 2]);
  tri(strk, Hue(strake, rough), [2, 2]); tri(cap, Hue(strake, rough), [2, 2]); tri(inn, Hue(strake, rough + 0.2), [2, 2]);
  P(place(box(w0 * 2, 0.2, T + 0.02, 0.01, [1, 1]), 0, u0 - 0.098, z0 + T / 2 - 0.01), Hue(strake, rough));
  // the bow is covered: a low lid from rail to rail, in front of the floor
  const lid = [], zl = zs.filter((z) => z > hz + 0.05); zl.unshift(hz + 0.03);
  const rim = (z, sx) => [sx * Math.max(0.001, wide(z, W) - 0.01), top + lift(z) - 0.004, z];
  for (let i = 0; i + 1 < zl.length; i++) { const a = zl[i], b = zl[i + 1], ma = [0, top + lift(a) + 0.03 * wide(a, 1), a], mb = [0, top + lift(b) + 0.03 * wide(b, 1), b]; quad(lid, rim(a, -1), rim(b, -1), mb, ma); quad(lid, ma, mb, rim(b, 1), rim(a, 1)); }
  { const r0 = rim(zl[0], -1), r1 = rim(zl[0], 1), y = top - 0.02; quad(lid, [r0[0], y, zl[0]], r0, r1, [r1[0], y, zl[0]]); }
  tri(lid, Hue(strake, rough), [2, 2]);
  // the floor: boards along, cut where the bow closes in; dark under the gaps
  const Wi = W - T + 0.004, end = (x) => Math.min(hz + 0.04, zt + (L - zt) * Math.max(0, 1 - Math.min(1, Math.abs(x) / Wi)) ** (1 / full)), bw = (Wi * 2) / n, gap = 0.008, dark = [], deck = [[], []], z1 = -hz - 0.02, tw = lib.tile('wood');
  for (let k = 0; k < n; k++) {
    const x0 = -Wi + bw * k + (k ? gap : 0), x1 = -Wi + bw * (k + 1) - (k < n - 1 ? gap : 0), c = 6;
    for (let i = 0; i < c; i++) { const a = x0 + ((x1 - x0) * i) / c, b = x0 + ((x1 - x0) * (i + 1)) / c; quad(deck[k % 2], [a, top, z1], [a, top, end(a)], [b, top, end(b)], [b, top, z1]); }
    const a = -Wi + bw * k, b = a + bw; quad(dark, [a, top - 0.014, z1], [a, top - 0.014, end(a)], [b, top - 0.014, end(b)], [b, top - 0.014, z1]);
  }
  // (the grain runs with the boards)
  const along = (list, mat, q) => { const g = new THREE.BufferGeometry(), uv = []; g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3)); g.computeVertexNormals(); for (const [x, , z] of list) uv.push(z / tw[0] + q * 0.37, x / tw[1] + q * 0.21); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); P(clean(g), mat); };
  along(deck[0], wood[0], 0); along(deck[1], wood[1], 1); tri(dark, Hue('4a3826', 0.9), [2, 2]);
  return { W, u0, bowZ: L, lift, wide };
}
/**
 * a log lying along z, hewn flat on top over the whole width one stands on (hw:
 * half of it); `deep`: how far it reaches down under the top
 */
function hewn(P, lib, hw, len, top, seed, bark, rings, wood, deep = hw * 1.7, turn = 0) {
  const r = hw * 1.12, y0 = top - hw * 0.577, k = Math.max(1, (deep - hw * 0.577) / r), { side, caps } = logGeo(r, len, seed, 'bark', lib);
  const cut = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i); y = y < 0 ? y * k : y; p.setY(i, Math.min(top, y0 + y)); } g.computeVertexNormals(); return turn ? g.rotateY(turn) : g; };
  P(cut(side), bark);
  for (const c of caps) P(cut(c), rings);
  P(place(box(len - 0.02, 0.03, hw * 1.86, 0, lib.tile('wood')), 0, top + 0.002, 0, turn + Math.PI / 2), wood);
}
/** a flat thing with a rounded outline (boards): half sizes a, b, `pw` how square */
function boardGeo(a, b, top, thick, pw = 2.4, inset = 0) {
  const s = new THREE.Shape(), n = 28;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU, c = Math.cos(t), q = Math.sin(t), x = Math.sign(c) * Math.abs(c) ** (2 / pw) * (a - inset), y = Math.sign(q) * Math.abs(q) ** (2 / 1.7) * (b - inset);
    if (i) s.lineTo(x, y); else s.moveTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, steps: 1 }).rotateX(-Math.PI / 2).translate(0, top - thick, 0);
  return projectUV(clean(g), [2, 2]);
}
function hexCol(r, top, bottom, turn, lean = 0.04) {
  const g = new THREE.CylinderGeometry(r, r * (1 + lean), top - bottom, 6, Math.max(1, Math.round((top - bottom) / 2.4))).rotateY(turn).translate(0, (top + bottom) / 2, 0).toNonIndexed();
  g.computeVertexNormals();
  return projectUV(clean(g), [3, 3]);
}
/** a drop / a ball with a flat top */
function ballGeo(r, top, depth, seg = 16) {
  const g = new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.6 | 0)).translate(0, top - r * 0.72, 0), p = g.attributes.position, R = r * 1.0;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y > top - 0.02) { const d = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, top - 0.02 + 0.02 * (1 - d / R)); }
    else if (depth && y < top - depth) p.setY(i, top - depth + (y - top + depth) * 0.4);
  }
  g.computeVertexNormals();
  return g;
}
/** a mushroom's cap: nearly flat on top, its rim turned down */
function capGeo(r, top, drop = 0.42) {
  const pts = [], n = 9;
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector2(r * 1.05 * Math.sin((t * Math.PI) / 2) ** 0.9, top - drop * (1 - Math.cos((t * Math.PI) / 2)) ** 1.5)); }
  pts.push(new THREE.Vector2(r * 0.98, top - drop - 0.09), new THREE.Vector2(r * 0.3, top - drop + 0.02));
  return projectUV(clean(new THREE.LatheGeometry(pts.reverse(), 22)), [2, 2]);
}

// ------------------------------------------------------------------ the steps
export function peakParts() {
  const river = riverParts({ treeCores: new Set(), treeOf: () => null, water: (c) => (c.foot === undefined ? c.y - c.hy : c.foot + 1.6) });
  const stands = standParts();
  return (c, lib) => {
    if (c.type === 'stand') return stands(c, lib);
    const parts = [], top = c.hy, H = c.hy * 2, seed = c.id * 1.37 + 0.5, zone = c.zone;
    const foot = c.foot !== undefined ? c.foot - c.y : -c.hy, bottom = Math.min(-c.hy, foot);
    const P = (geo, mat, extra) => { parts.push(Object.assign({ geo, mat }, extra)); return geo; };
    const Hue = (hex, r, m) => hue(lib, hex, r, m);
    const h = (k) => hash(c.id, k);
    const B = (w, hh, d, x, y, z, mat, yaw = 0, rx = 0, rz = 0, bevel = 0) => P(place(box(w, hh, d, bevel, mat.startsWith('hue') ? [1, 1] : lib.tile(mat), h(1), h(2)), x, y, z, yaw, rx, rz), mat);
    const Y = (r, hh, x, y, z, mat, seg = 12, r2 = r) => P(projectUV(clean(new THREE.CylinderGeometry(r, r2, hh, seg)), mat.startsWith('hue') ? [1, 1] : lib.tile(mat)).translate(x, y, z), mat);
    const R = (x0, y0, z0, x1, y1, z1, r, mat, seg = 5) => P(rod(V(x0, y0, z0), V(x1, y1, z1), r, seg), mat);
    const asRiver = (type, o = {}) => { const keep = { type: c.type, y: c.y, hy: c.hy }; c.type = type; Object.assign(c, o); const ps = river(c, lib); Object.assign(c, keep); parts.push(...ps); };
    if (!Number.isInteger(c.tint)) c.tint = Math.abs(c.id || 0) % 8;
    const col = GAY[c.tint % 8], col2 = GAY[(c.tint + 3) % 8];
    // legs down to the bottom; a tall stand gets crosses between them
    const legs = (list, y1, r, mat, cross = true) => {
      for (const [x, z] of list) Y(r, y1 - bottom, x, (y1 + bottom) / 2, z, mat, 7);
      if (cross && list.length > 2 && y1 - bottom > 2.6) for (let k = 0; k < list.length; k++) {
        const [x0, z0] = list[k], [x1, z1] = list[(k + 1) % list.length], yb = Math.max(bottom + 0.8, y1 - 2.6);
        R(x0, y1 - 0.2, z0, x1, yb, z1, r * 0.45, mat); R(x1, y1 - 0.2, z1, x0, yb, z0, r * 0.45, mat);
      }
    };
    const four = (x, z) => [[-x, -z], [x, -z], [x, z], [-x, z]];
    // the water, in the step's own frame; and what carries a floor that rides high over it: tubes or barrels that lie in it, posts between
    const aw = c.aw !== undefined ? c.aw : -c.hy - 0.35;
    const floats = (hx, hz, y1, skin, o = {}) => {
      const { r = 0.3, n = 2, post = 'wood::a08a68' } = o;
      if (y1 - aw < 0.04) return;
      const y = Math.min(y1 - r * 0.9, aw + 0.06), xs = Array.from({ length: n }, (_, k) => (n > 1 ? -1 + (2 * k) / (n - 1) : 0) * (hx - r * 0.9));
      for (const x of xs) { P(place(cylinder(r, hz * 2 - 0.12, 0.06, [1, 1], 12), x, y, 0, 0, Math.PI / 2), skin(x)); for (const z of [-0.55, 0.55]) P(new THREE.TorusGeometry(r + 0.008, 0.02, 4, 14).translate(x, y, z * hz), 'iron'); }
      const h1 = y1 - (y + r * 0.8);
      if (h1 < 0.12) return;
      for (const z of [-0.72, 0.72]) B(hx * 2 - 0.1, 0.1, 0.12, 0, y1 - 0.05, z * hz, post);
      for (const x of [xs[0], xs[n - 1]]) {
        for (const z of [-0.72, 0, 0.72]) B(0.11, h1, 0.11, x, y1 - h1 / 2, z * hz, post);
        if (h1 > 0.5) for (const q of [-1, 1]) R(x, y1 - 0.08, 0, x, y + r * 0.9, q * 0.7 * hz, 0.035, post, 4);
      }
    };
    // a floor of boards laid across
    const boards = (hx, hz, thick, mat, n = Math.max(3, Math.round((hz * 2) / 0.3))) => {
      const w = (hz * 2) / n;
      for (let k = 0; k < n; k++) B(hx * 2 - 0.03 * h(k + 5), thick, w - 0.02, 0, top - thick / 2, -hz + w * (k + 0.5), mat);
      // (dark under the gaps: nothing shines through a floor)
      B(hx * 2 - 0.08, 0.02, hz * 2 - 0.06, 0, top - Math.max(0.03, thick * 0.6), 0, Hue('4a3826', 0.9));
    };
    const dockOf = (mat, leg = 'bark::8c7a66') => {
      boards(c.hx, c.hz, 0.09, mat);
      for (const x of [-c.hx + 0.22, c.hx - 0.22]) B(0.14, 0.16, c.hz * 2 - 0.1, x, top - 0.17, 0, leg);
      legs(four(c.hx - 0.2, c.hz - 0.22), top - 0.1, 0.11, leg);
    };
    const rock = (tint, o = {}) => { P(boulder(c.r, top, bottom, seed, { rough: 0.1, bulge: 0.08, foot: 0.25, ...o }), tint); };
    // a round floor for the flags and the decks of the way
    const roundFloor = (big) => {
      const r = c.r;
      if (zone === CLOUDS) {
        for (const g of cloudGeo(r * 1.04, top - 0.16, 1.1, seed)) P(g, 'cloud');
        Y(r * 0.94, 0.2, 0, top - 0.1, 0, 'marble', 24);
        P(new THREE.TorusGeometry(r * 0.94, 0.06, 6, 28).rotateX(Math.PI / 2).translate(0, top - 0.06, 0), 'gold');
      } else if (zone === SNOW) {
        deckParts(parts, r, top, 0.16);
        legs([0, 1, 2, 3, 4].map((k) => [Math.cos(k * TAU / 5) * (r - 0.35), Math.sin(k * TAU / 5) * (r - 0.35)]), top - 0.15, 0.12, 'bark::8c7a66');
        // snow blown up against its rim
        for (let k = 0; k < 7; k++) { const a = h(k) * TAU, q = 0.3 + 0.2 * h(k + 9); P(place(new THREE.SphereGeometry(q, 9, 5, 0, TAU, 0, 1.6).scale(1.5, 0.42, 1), Math.cos(a) * (r + 0.05), top - 0.14, Math.sin(a) * (r + 0.05), -a + Math.PI / 2), 'snow'); }
      } else if (zone === GORGE || zone === ROCKS) {
        P(boulder(r * 0.97, top - 0.14, bottom, seed, { rough: 0.09, bulge: 0.02, foot: 0.3 }), zone === GORGE ? 'rock::7c7a74' : 'rock::a09a8e');
        Y(r, 0.18, 0, top - 0.09, 0, 'stone::d8d2c6', 24);
        if (big) P(new THREE.TorusGeometry(r, 0.05, 5, 28).rotateX(Math.PI / 2).translate(0, top - 0.1, 0), 'iron');
      } else {
        deckParts(parts, r, top, 0.16);
        legs([0, 1, 2, 3, 4].map((k) => [Math.cos(k * TAU / 5) * (r - 0.35), Math.sin(k * TAU / 5) * (r - 0.35)]), top - 0.15, 0.13, 'bark::8c7a66');
        if (zone === SEA) for (let k = 0; k < 5; k++) { const a = (k + 0.5) * TAU / 5; P(place(new THREE.TorusGeometry(0.3, 0.12, 6, 12), Math.cos(a) * (r + 0.1), top - 0.42, Math.sin(a) * (r + 0.1), Math.PI / 2 - a), Hue('24282c', 0.9)); }
      }
    };

    switch (c.type) {
      // ============================================================ the bay
      case 'start': {
        // a swimming platform out in the bay, white and red, with the ring of a buoy round it
        Y(c.r, 0.16, 0, top - 0.08, 0, 'wood::e8dcc4', 28);
        for (let k = 0; k < 16; k++) P(new THREE.TorusGeometry(c.r + 0.02, 0.2, 7, 4, TAU / 16).rotateZ((k * TAU) / 16).rotateX(Math.PI / 2).translate(0, top - 0.24, 0), Hue(k % 2 ? 'd8402f' : PALE, 0.5));
        Y(c.r - 0.2, 0.5, 0, top - 0.45, 0, 'painted:3a5a72', 24, c.r - 0.7);
        for (const [x, z] of four(1.6, 1.6)) Y(0.09, 60, x, top - 30.5, z, 'iron', 5);
        break;
      }
      case 'rowboat': {
        const q = boat(P, Hue, lib, c.hx, c.hz, top, HULL[c.tint % 8], { depth: Math.max(0.72, top - aw + 0.3) });
        // its oars lie in, along the rails; an iron ring and a rope at the bow
        for (const sx of [-1, 1]) {
          const x = sx * (q.W - 0.02), y = q.u0 + 0.03;
          R(x, y, -c.hz * 0.72, x, y + 0.01, c.hz * 0.62, 0.028, 'wood::e8d0a8'); P(place(box(0.03, 0.15, 0.5, 0.012, [1, 1]), x + sx * 0.01, y - 0.01, -c.hz * 0.72 - 0.2), 'wood::e8d0a8');
          Y(0.035, 0.1, x, y - 0.01, 0.1, 'iron', 6);
        }
        P(new THREE.TorusGeometry(0.07, 0.018, 5, 10).translate(0, top + q.lift(q.bowZ) - 0.12, q.bowZ + 0.05), 'iron');
        P(place(new THREE.TorusGeometry(0.13, 0.035, 5, 14).rotateX(Math.PI / 2 - 0.12), 0, top + q.lift(c.hz + 0.22) + 0.05, c.hz + 0.22), 'rope');
        break;
      }
      case 'buoy': {
        const hex = c.tint % 2 ? 'e0402c' : 'f2b41e';
        Y(c.r, 0.14, 0, top - 0.07, 0, Hue(PALE, 0.5), 20);
        Y(c.r - 0.03, 0.5, 0, top - 0.38, 0, Hue(hex, 0.42), 20, c.r * 0.92);
        P(new THREE.TorusGeometry(c.r + 0.03, 0.13, 7, 22).rotateX(Math.PI / 2).translate(0, top - 0.52, 0), Hue('23282c', 0.85));
        Y(c.r * 0.92, 1.1, 0, top - 1.15, 0, Hue('8a3328', 0.7), 16, 0.3);
        break;
      }
      case 'pontoon': {
        boards(c.hx, c.hz, 0.07, 'wood::d9cbb0');
        floats(c.hx - 0.02, c.hz, top - 0.1, (x) => Hue(Math.abs(x) > 0.1 ? '2f7fc0' : col, 0.4), { n: 3, r: 0.29 });
        for (const z of [-1, 1]) B(c.hx * 2, 0.09, 0.12, 0, top - 0.115, z * (c.hz - 0.25), 'wood::a08a68');
        for (const [x, z] of four(c.hx - 0.08, c.hz - 0.08)) Y(0.07, 0.1, x, top - 0.05, z, 'iron', 8);
        break;
      }
      case 'raft': asRiver('raft'); floats(c.hx, c.hz, top - (c.hx / 5) * 1.8, () => Hue(['e07a2c', '2f7fc0', '35b39a', 'c8402f'][c.tint % 4], 0.45)); break;
      case 'sup': case 'surf': {
        const two = c.type === 'surf';
        P(boardGeo(c.hx + 0.03, c.hz + 0.12, top - 0.004, H, 2.8), Hue(PALE, 0.35));
        P(boardGeo(c.hx - 0.14, c.hz - 0.25, top, 0.02, 2.8), Hue(col, 0.4));
        B(0.05, 0.012, c.hz * 1.9, 0, top + 0.004, 0, Hue(col2, 0.4));
        B(0.05, 0.3, 0.26, 0, -c.hy - 0.13, -c.hz + 0.3, Hue('24303a', 0.5));
        if (!two) floats(c.hx, c.hz * 0.8, -c.hy + 0.02, () => Hue(col2, 0.4), { r: 0.2, post: Hue(PALE, 0.5) });
        if (two) for (const z of [-0.62, 0.62]) {
          for (const sx of [-1, 1]) R(sx * 0.2, -c.hy - 0.02, z * c.hz, sx * 0.62, bottom, z * c.hz, 0.06, 'wood::a8865c');
          B(0.75, 0.09, 0.12, 0, -c.hy - 0.05, z * c.hz, 'wood::a8865c');
        }
        break;
      }
      case 'box': {
        // a small barge
        boat(P, Hue, lib, c.hx, c.hz, top, HULL[(c.tint + 2) % 8], { depth: Math.max(1.0, top - aw + 0.36), bow: 0.45, full: 4, from: 0.6, rise: 0.12, n: 8, wood: ['wood::c4ab86', 'wood::b89c76'], strake: 'e9dcc0', rough: 0.55 });
        for (const sx of [-1, 1]) for (const z of [-0.6, 0.1, 0.75]) P(place(new THREE.TorusGeometry(0.27, 0.11, 6, 12), sx * (c.hx + 0.2), top - 0.36, z * c.hz, Math.PI / 2), Hue('22262a', 0.92));
        break;
      }
      case 'pile': {
        const n = 3;
        Y(c.r, 0.12, 0, top - 0.06, 0, 'wood::d0b48c', 16);
        P(place(new THREE.TorusGeometry(c.r * 0.93, 0.055, 5, 18).rotateX(Math.PI / 2), 0, top - 0.5, 0), 'rope');
        P(place(new THREE.TorusGeometry(c.r * 0.93, 0.055, 5, 18).rotateX(Math.PI / 2), 0, top - 0.61, 0), 'rope');
        for (let k = 0; k < n; k++) { const a = (k * TAU) / n + h(3) * 3; P(place(cylinder(c.r * 0.52, top - bottom - 0.1, 0.03, lib.tile('bark'), 10), Math.cos(a) * c.r * 0.43, (top - 0.1 + bottom) / 2, Math.sin(a) * c.r * 0.43), 'bark::a08e78'); }
        break;
      }
      case 'searock':
        rock('rock::a49c8e', { rough: 0.13 });
        // weed and mussels up to the line of the waves
        if (c.foot !== undefined) P(boulder(c.r * 1.05, Math.min(top - 0.25, 0.35 - c.y), bottom, seed + 1, { rough: 0.16, bulge: 0.12, foot: 0.3 }), 'rock::4e5a48:0.5');
        break;
      case 'dock': dockOf('wood::cbb896'); if (h(4) < 0.5) for (const sx of [-1, 1]) Y(0.09, 0.02, sx * (c.hx - 0.2), top + 0.01, c.hz - 0.22, 'iron', 8); break;
      case 'ring': {
        const q = 0.32;
        for (let y = top - q + 0.04, i = 0; i === 0 || y + q * 0.9 > aw; y -= q * 1.62, i++) for (let k = 0; k < 8; k++) P(new THREE.TorusGeometry(c.r - q * 0.55 + (i % 2 ? 0.04 : 0), q, 9, 5, TAU / 8).rotateZ(((k + i * 0.5) * TAU) / 8).rotateX(Math.PI / 2).translate(0, y, 0), Hue(k % 2 ? PALE : i % 2 ? col2 : col, 0.35));
        Y(c.r - q * 0.8, 0.03, 0, top - 0.05, 0, Hue('2f98d0', 0.5), 20);
        P(new THREE.RingGeometry(c.r * 0.25, c.r * 0.36, 20).rotateX(-Math.PI / 2).translate(0, top - 0.03, 0), Hue('ffd23c', 0.5));
        break;
      }
      case 'pier': {
        boards(c.hx, c.hz, 0.1, 'wood::c9b592');
        for (const x of [-c.hx + 0.2, 0, c.hx - 0.2]) B(0.16, 0.2, c.hz * 2 - 0.06, x, top - 0.2, 0, 'bark::8c7a66');
        const n = Math.max(2, Math.round(c.hz / 1.7));
        for (let k = 0; k < n; k++) { const z = -c.hz + 0.35 + ((c.hz * 2 - 0.7) * k) / (n - 1); for (const sx of [-1, 1]) { Y(0.13, top - bottom + (k % 2 ? 0 : 0.0), sx * (c.hx - 0.14), (top - 0.1 + bottom) / 2, z, 'bark::8c7a66', 8); if (k) R(sx * (c.hx - 0.14), top - 0.35, z, sx * (c.hx - 0.14), bottom + 0.8, z - (c.hz * 2 - 0.7) / (n - 1), 0.05, 'bark::8c7a66'); } }
        // lamps on both sides, garlands between them (out over the edge)
        for (const sx of [-1, 1]) {
          const x = sx * (c.hx + 0.16);
          for (const z of [-c.hz + 0.4, c.hz - 0.4]) { Y(0.05, 2.7, x, top + 1.2, z, 'wood::e8dcc4', 6); P(new THREE.SphereGeometry(0.13, 10, 8).translate(x, top + 2.62, z), 'lampOn'); }
          for (let k = 0; k < 9; k++) {
            const t = (k + 0.5) / 9, y = top + 2.5 - 0.5 * 4 * t * (1 - t), z = -c.hz + 0.4 + (c.hz * 2 - 0.8) * t;
            P(place(new THREE.ConeGeometry(0.1, 0.22, 3, 1).scale(1, -1, 0.25), x, y - 0.1, z, Math.PI / 2), Hue(GAY[(k + c.tint) % 8], 0.7));
          }
          R(x, top + 2.55, -c.hz + 0.4, x, top + 2.03, 0, 0.012, 'rope', 3); R(x, top + 2.03, 0, x, top + 2.55, c.hz - 0.4, 0.012, 'rope', 3);
        }
        break;
      }
      // ============================================================ the beach
      case 'castle': case 'hcastle': case 'castlew': {
        const round = c.shape === 'cyl', y0 = Math.max(bottom, top - 6);
        if (round) {
          const r = c.r;
          P(projectUV(clean(new THREE.CylinderGeometry(r, r, 0.42, 20)), lib.tile('sand')).translate(0, top - 0.21, 0), 'sand');
          P(projectUV(clean(new THREE.CylinderGeometry(r * 0.88, r * 1.02, top - 0.4 - y0, 20, 2)), lib.tile('sand')).translate(0, (top - 0.4 + y0) / 2, 0), 'sand');
          for (let k = 0; k < 9; k++) { const a = (k * TAU) / 9; B(0.24, 0.2, 0.16, Math.cos(a) * (r + 0.02), top + 0.0, Math.sin(a) * (r + 0.02), 'sand', Math.PI / 2 - a); }
          // a door, windows, small towers at the foot
          for (let k = 0; k < 3; k++) { const a = h(k + 3) * 0.6 + k * 2.1; P(place(new THREE.CircleGeometry(0.15, 10), Math.cos(a) * r * 0.925, top - 0.85, Math.sin(a) * r * 0.925, Math.PI / 2 - a), Hue('6a4e2c', 0.95)); }
          for (let k = 0; k < 3; k++) {
            const a = k * 2.2 + h(7) * 5, q = 0.36 + 0.14 * h(k + 8), hh = Math.min(top - bottom - 0.3, 1.0 + 1.1 * h(k + 9)), x = Math.cos(a) * (r + q * 0.7), z = Math.sin(a) * (r + q * 0.7);
            Y(q, hh, x, bottom + hh / 2 + 0.2, z, 'sand', 12, q * 1.12);
            P(projectUV(clean(new THREE.ConeGeometry(q * 1.12, 0.55, 12)), [2, 2]).translate(x, bottom + hh + 0.46, z), k ? 'sand' : Hue(col, 0.7));
          }
        } else {
          const n = Math.round(c.hz / 0.45), hz = c.hz, across = c.type === 'hcastle';
          P(place(box(c.hx * 2, top - y0, hz * 2, 0.06, lib.tile('sand')), 0, (top + y0) / 2, 0), 'sand');
          if (across) { const m = Math.round(c.hx / 0.42); for (let k = 0; k < m; k++) B(0.36, 0.14, hz * 1.5, -c.hx + (c.hx * 2 * (k + 0.5)) / m, top + 0.02, 0, 'sand'); }
          else for (let k = 0; k < n; k++) for (const sx of [-1, 1]) B(0.16, 0.2, 0.28, sx * (c.hx + 0.0), top + 0.0, -hz + (hz * 2 * (k + 0.5)) / n, 'sand');
          for (const [x, z] of four(c.hx, hz)) { Y(0.34, top - y0 + 0.02, x, (top + y0) / 2 - 0.02, z, 'sand', 10, 0.42); }
        }
        // a shell or two pressed into the wall
        for (let k = 0; k < 3; k++) { const a = h(k + 14) * TAU, r = round ? c.r * 0.95 : 0; if (round) P(place(new THREE.SphereGeometry(0.09, 6, 4).scale(1, 1, 0.4), Math.cos(a) * r, top - 0.5 - h(k + 20) * 0.5, Math.sin(a) * r, Math.PI / 2 - a), Hue('f4d6c4', 0.5)); }
        break;
      }
      case 'lounger': {
        for (const sx of [-1, 1]) B(0.07, 0.09, c.hz * 2, sx * (c.hx - 0.03), top - 0.1, 0, 'wood::efe0c2');
        P(place(box(c.hx * 2 - 0.1, 0.1, c.hz * 2 - 0.04, 0.03, [1, 1]), 0, top - 0.05, 0), Hue(PALE, 0.85));
        for (const k of [-0.75, -0.25, 0.25, 0.75]) B(c.hx * 2 - 0.09, 0.012, c.hz * 0.26, 0, top + 0.001, k * c.hz, Hue(col, 0.85));
        P(place(box(c.hx * 1.5, 0.08, 0.3, 0.035, [1, 1]), 0, top + 0.03, c.hz - 0.2), Hue(col2, 0.85));
        legs(four(c.hx - 0.06, c.hz - 0.2), top - 0.1, 0.05, 'wood::efe0c2', false);
        break;
      }
      case 'guard': {
        dockOf('wood::f0e6d2', 'wood::e6d8ba');
        for (const sx of [-1, 1]) B(0.04, 0.34, c.hz * 2, sx * (c.hx + 0.02), top - 0.3, 0, Hue('e0402c', 0.6));
        B(c.hx * 2 + 0.04, 0.34, 0.04, 0, top - 0.3, c.hz + 0.02, Hue('e0402c', 0.6));
        P(place(new THREE.TorusGeometry(0.33, 0.1, 7, 16), c.hx + 0.1, top - 0.95, 0.2, Math.PI / 2), Hue(PALE, 0.5));
        for (let k = 0; k < 4; k++) P(place(new THREE.TorusGeometry(0.33, 0.104, 7, 3, 0.5).rotateZ((k * TAU) / 4), c.hx + 0.1, top - 0.95, 0.2, Math.PI / 2), Hue('e0402c', 0.5));
        const lad = Math.min(top - bottom, 4);
        for (const sx of [-0.3, 0.3]) R(sx, top - 0.05, -c.hz - 0.04, sx, top - lad, -c.hz - 0.5, 0.045, 'wood::e6d8ba');
        for (let k = 1; k < lad / 0.36; k++) { const t = (k * 0.36) / lad; R(-0.3, top - t * lad, -c.hz - 0.04 - 0.46 * t, 0.3, top - t * lad, -c.hz - 0.04 - 0.46 * t, 0.035, 'wood::e6d8ba', 4); }
        break;
      }
      case 'bar': {
        // the flat straw roof of a beach bar, its counter in the shade
        P(place(box(c.hx * 2, 0.2, c.hz * 2, 0.05, lib.tile('bark')), 0, top - 0.1, 0), 'straw');
        const fr = (n, len, f) => { for (let k = 0; k < n; k++) f(-len + (len * 2 * (k + 0.5)) / n, k); };
        fr(9, c.hx, (x, k) => { for (const sz of [-1, 1]) P(place(new THREE.ConeGeometry(0.17, 0.5 + 0.14 * h(k + 3), 4, 1, true), x, top - 0.36, sz * (c.hz + 0.03), 0, Math.PI), 'straw'); });
        fr(9, c.hz, (z, k) => { for (const sx of [-1, 1]) P(place(new THREE.ConeGeometry(0.17, 0.5 + 0.14 * h(k + 13), 4, 1, true), sx * (c.hx + 0.03), top - 0.36, z, 0, Math.PI), 'straw'); });
        for (const [x, z] of four(c.hx - 0.15, c.hz - 0.15)) Y(0.08, top - bottom - 0.15, x, (top - 0.15 + bottom) / 2, z, 'wood::d0a868', 8);
        const yf = Math.max(bottom, top - 2.7);
        B(c.hx * 2, 0.16, c.hz * 2, 0, yf + 0.08, 0, 'wood::c8a878');
        for (const sx of [-1, 1]) { B(0.12, 0.95, c.hz * 1.6, sx * (c.hx - 0.2), yf + 0.62, 0, sx > 0 ? Hue('2fb3a4', 0.6) : Hue('f4b52c', 0.6)); B(0.42, 0.07, c.hz * 1.7, sx * (c.hx - 0.16), yf + 1.13, 0, 'wood::e8c890'); }
        for (let k = 0; k < 6; k++) Y(0.055, 0.28, (k % 2 ? 1 : -1) * (c.hx - 0.16), yf + 1.3, (k / 6 - 0.4) * c.hz * 1.5, Hue(GAY[k], 0.25), 7);
        break;
      }
      case 'drift': {
        hewn(P, lib, c.hx, c.hz * 2 + 0.3, top, seed, 'bark::e0d6c6', 'rings::efe6d6', 'wood::e8dcc4');
        for (let k = 0; k < 3; k++) { const sd = k % 2 ? 1 : -1, z = (h(k) - 0.5) * c.hz * 1.6; R(sd * c.hx * 0.7, top - c.hx, z, sd * (c.hx + 0.5 + 0.3 * h(k + 4)), top - c.hx * 0.6 + 0.2, z + 0.4, 0.07, 'bark::e0d6c6'); }
        if (top - c.hx * 1.96 - bottom > 0.3) for (const z of [-0.6, 0.6]) P(place(boulder(0.62, 0, bottom - (top - c.hx * 1.7), seed + z, { rough: 0.14, foot: 0.3 }), 0, top - c.hx * 1.7, z * c.hz), 'rock::b8ab92');
        break;
      }
      case 'parasol': {
        const n = 10, dip = 0.42;
        for (let k = 0; k < n; k++) {
          const g = new THREE.SphereGeometry(c.r * 1.07, 3, 5, (k * TAU) / n, TAU / n, 0, Math.PI / 2), p = g.attributes.position;
          for (let i = 0; i < p.count; i++) { const q = Math.hypot(p.getX(i), p.getZ(i)) / (c.r * 1.07); p.setY(i, top + 0.02 - dip * q ** 3.4); }
          g.computeVertexNormals();
          const b = g.clone(); b.setIndex([...b.index.array].reverse()); for (let i = 0; i < b.attributes.normal.count; i++) b.attributes.normal.setY(i, -Math.abs(b.attributes.normal.getY(i)));
          const mat = Hue(k % 2 ? PALE : col, 0.8);
          P(g, mat); P(b.translate(0, -0.015, 0), mat);
        }
        Y(0.055, top - bottom, 0, (top - 0.03 + bottom) / 2, 0, Hue('f4efe2', 0.5), 8);
        P(place(projectUV(clean(new THREE.CylinderGeometry(0.5, 0.95, 0.45, 12)), lib.tile('sand')), 0, bottom + 0.8, 0), 'sand');
        break;
      }
      case 'ball': {
        const r = c.r * 1.12;
        for (let k = 0; k < 6; k++) {
          const g = new THREE.SphereGeometry(r, 5, 12, (k * TAU) / 6, TAU / 6), p = g.attributes.position;
          for (let i = 0; i < p.count; i++) { const y = p.getY(i) - r * 0.8 + top; p.setY(i, y > top - 0.03 ? top - 0.03 + (y - top) * 0.1 : y); }
          g.computeVertexNormals();
          P(g, Hue(k % 2 ? PALE : [col, col2, 'f4b52c'][k >> 1], 0.35));
        }
        Y(c.r * 0.24, 0.02, 0, top + 0.01, 0, Hue(PALE, 0.4), 14);
        if (top - r * 1.8 - bottom > 0.1) Y(c.r * 0.62, top - r * 1.7 - bottom, 0, (top - r * 1.7 + bottom) / 2, 0, 'sand', 14, c.r * 0.9);
        break;
      }
      case 'matt': {
        const n = 5, w = (c.hx * 2) / n;
        for (let y = top - w * 0.5, i = 0; i === 0 || y + w * 0.4 > aw; y -= w * 0.84, i++) for (let k = 0; k < n; k++) P(place(cylinder(w * 0.53, c.hz * 2, w * 0.3, [1, 1], 10), -c.hx + w * (k + 0.5), y, 0, 0, Math.PI / 2), Hue(k % 2 ? PALE : i % 2 ? col2 : col, 0.4));
        P(place(cylinder(0.17, c.hx * 2, 0.08, [1, 1], 10).rotateZ(Math.PI / 2), 0, top - 0.05, c.hz - 0.12), Hue(col2, 0.4));
        break;
      }
      case 'pedalo': {
        for (const sx of [-1, 1]) { const d = Math.max(0.52, top - 0.1 - aw + 0.22); P(place(box(0.5, d, c.hz * 2 + 0.24, 0.2, [1, 1]), sx * (c.hx - 0.24), top - 0.1 - d / 2, 0.06), Hue(col, 0.35)); }
        P(place(box(c.hx * 2, 0.16, c.hz * 2 - 0.1, 0.05, [1, 1]), 0, top - 0.08, 0), Hue(PALE, 0.4));
        for (const sx of [-0.45, 0.45]) P(place(box(0.5, 0.03, 0.9, 0.012, [1, 1]), sx * c.hx, top + 0.005, -0.1), Hue(col2, 0.5));
        break;
      }
      case 'tide':
        rock('rock::7a8478:0.4', { rough: 0.1 });
        P(boulder(c.r * 0.97, top + 0.012, top - 0.22, seed, { rough: 0.1, bulge: 0.0 }), 'rock::8fa06a:0.5');
        break;
      case 'shell': {
        // a great scallop on a mound of sand
        const n = 13, seg = n * 2, pos = [], idx = [], r = c.r * 1.06, rows = 5;
        for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) {
          const a = (j / seg) * TAU, q = i / rows, rib = j % 2 ? 1 : 0.94;
          pos.push(Math.cos(a) * r * q * (i === rows ? rib : 1), top - 0.02 - 0.26 * q ** 4 + (j % 2 ? 0.03 : -0.035) * q, Math.sin(a) * r * q * (i === rows ? rib : 1));
        }
        for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + 1, q = a + seg + 1, d = q + 1; idx.push(a, b, q, b, d, q); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        P(g, Hue(['f6cdb8', 'f3b7a8', 'f8e2cc', 'e9c3d2'][c.tint % 4], 0.4));
        P(projectUV(clean(new THREE.CylinderGeometry(r * 0.92, r * 0.5, 0.35, 20, 1, true)), [2, 2]).translate(0, top - 0.42, 0), Hue('e8a898', 0.5));
        P(projectUV(clean(new THREE.CylinderGeometry(r * 0.62, r * 1.05, Math.max(0.3, top - 0.45 - bottom), 16)), lib.tile('sand')).translate(0, (top - 0.45 + bottom) / 2, 0), 'sand');
        break;
      }
      // ============================================================ the river in the meadows
      case 'stone': rock('rock::a8a294', { rough: 0.11 }); if (h(5) < 0.5) P(boulder(c.r * 0.8, top + 0.015, top - 0.3, seed + 2, { rough: 0.22, bulge: 0 }), 'moss'); break;
      case 'hay': {
        P(place(cylinder(c.r, H + 0.35, 0.1, [1.6, 1.2], 20, h(1), h(2)), 0, top - (H + 0.35) / 2, 0), 'straw');
        for (const y of [0.25, 0.62]) P(new THREE.TorusGeometry(c.r + 0.005, 0.022, 4, 22).rotateX(Math.PI / 2).translate(0, top - y, 0), Hue('5a86b8', 0.8));
        // (as many bales on one another as the raft under them lies low)
        let y = top - H - 0.35;
        for (let i = 1; y - 0.3 > aw; i++) { const hh = Math.min(0.85, y - aw - 0.12); P(place(cylinder(c.r * (i % 2 ? 0.93 : 1), hh, 0.1, [1.6, 1.2], 20, h(i), h(i + 2)), 0.05 * (i % 2 ? 1 : -1), y - hh / 2, 0), 'straw'); P(new THREE.TorusGeometry(c.r * (i % 2 ? 0.93 : 1) + 0.005, 0.022, 4, 22).rotateX(Math.PI / 2).translate(0.05 * (i % 2 ? 1 : -1), y - hh / 2, 0), Hue('5a86b8', 0.8)); y -= hh; }
        for (let k = 0; k < 5; k++) P(place(cylinder(0.2, c.r * 2.4, 0.02, lib.tile('bark'), 9), (k - 2) * c.r * 0.46, y - 0.17, 0, 0, Math.PI / 2), 'bark::b09a80');
        break;
      }
      case 'jetty': dockOf('wood::b9a07a'); break;
      case 'willow': case 'stump': asRiver('stump'); if (h(6) < 0.6) { const a = h(8) * TAU; for (let k = 0; k < 3; k++) { const q = a + k * 0.5, y = top - 0.35 - 0.25 * h(k + 3); P(place(new THREE.CylinderGeometry(0.17 + 0.07 * h(k), 0.1, 0.07, 10), Math.cos(q) * (c.r + 0.05), y, Math.sin(q) * (c.r + 0.05)), Hue('e0a45c', 0.7)); } } break;
      case 'lily': {
        asRiver('lily');
        const leaf = Hue('4f8a3c', 0.6), stem = Hue('6a9a4a', 0.7);
        P(projectUV(clean(new THREE.CylinderGeometry(c.r * 0.96, c.r * 0.55, 0.14, 26, 1, true)), [1, 1]).translate(0, top - 0.075, 0), leaf);
        if (top - aw > 0.2) {
          Y(0.16, top - aw + 0.5, 0, (top - 0.1 + aw - 0.4) / 2, 0, stem, 9, 0.24);
          for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6 + h(4); R(Math.cos(a) * 0.12, (top + aw) / 2 - 0.05, Math.sin(a) * 0.12, Math.cos(a) * c.r * 0.7, top - 0.12, Math.sin(a) * c.r * 0.7, 0.045, stem, 5); }
          for (let k = 0; k < 3; k++) { const a = h(k + 5) * 1.2 + k * 2.1, q = 0.5 + 0.25 * h(k + 8); P(place(projectUV(clean(new THREE.CylinderGeometry(q, q * 0.92, 0.05, 16)), [1, 1]), Math.cos(a) * (c.r * 0.9), aw + 0.03, Math.sin(a) * (c.r * 0.9)), Hue(k % 2 ? '5c9a44' : '47803a', 0.6)); }
        }
        break;
      }
      case 'flolog': hewn(P, lib, c.hx, c.hz * 2 + 0.2, top, seed, 'bark::b8a488', 'rings', 'wood::c8a272', Math.max(0.7, top - aw + 0.28)); c.roll = 0.035; break;
      case 'wagon': {
        boards(c.hx, c.hz, 0.08, 'wood::a87f50');
        for (const sx of [-1, 1]) B(0.08, 0.2, c.hz * 2 + 0.05, sx * (c.hx + 0.0), top - 0.12, 0, Hue('2f7a52', 0.7));
        const y = top - 0.72, w = 0.62;
        for (const sx of [-1, 1]) for (const sz of [-0.62, 0.62]) {
          const x = sx * (c.hx + 0.1), z = sz * c.hz;
          P(place(new THREE.TorusGeometry(w, 0.065, 5, 18), x, y, z, Math.PI / 2), 'wood::7a5a3a');
          for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4; R(x, y + Math.sin(a) * w, z + Math.cos(a) * w, x, y - Math.sin(a) * w, z - Math.cos(a) * w, 0.032, 'wood::a87f50', 4); }
        }
        for (const sz of [-0.62, 0.62]) { R(-c.hx - 0.2, y, sz * c.hz, c.hx + 0.2, y, sz * c.hz, 0.06, 'iron'); if (y - w - bottom > 0.4) for (const sx of [-0.55, 0.55]) Y(0.13, y - bottom, sx * c.hx, (y + bottom) / 2, sz * c.hz, 'bark::8c7a66', 7); B(0.2, 0.45, 0.16, 0, top - 0.35, sz * c.hz, 'wood::7a5a3a'); }
        for (const sx of [-0.3, 0.3]) R(sx, top - 0.3, -c.hz, sx * 0.6, top - 0.75, -c.hz - 1.1, 0.045, 'wood::7a5a3a');
        break;
      }
      case 'weir': P(place(rockBlock(c.hx * 2, top - bottom, c.hz * 2, seed, 0.06), 0, (top + bottom) / 2, 0), 'stone::cfc8ba'); B(c.hx * 2 - 0.1, 0.1, c.hz * 2 - 0.25, 0, top - 0.03, 0, 'wood::a08560'); break;
      case 'timber': {
        const n = 4, w = (c.hx * 2) / n;
        for (let k = 0; k < n; k++) B(w - 0.03, H, c.hz * 2 + (h(k) - 0.5) * 0.3, -c.hx + w * (k + 0.5), 0, (h(k + 4) - 0.5) * 0.15, k % 2 ? 'wood::e2c08c' : 'wood::d6b27c');
        for (const z of [-0.6, 0.6]) B(c.hx * 2 + 0.06, 0.03, 0.08, 0, top + 0.005, z * c.hz, 'iron');
        for (let y = -c.hy - 0.17, i = 0; i === 0 || y + 0.16 > aw; y -= 0.36, i++) for (const q of [-0.62, 0.62]) P(place(cylinder(0.2, (i % 2 ? c.hx : c.hz) * 2.1, 0.02, lib.tile('bark'), 9), i % 2 ? 0 : q * c.hx, y, i % 2 ? q * c.hz : 0, i % 2 ? Math.PI / 2 : 0, Math.PI / 2), 'bark::b09a80');
        break;
      }
      case 'wheel': asRiver('wheel'); break;
      // ============================================================ the forest
      case 'log': case 'bough': {
        const r = c.hx * 0.98, y = top - r, bough = c.type === 'bough';
        hewn(P, lib, c.hx, c.hz * 2 + 0.2, top, seed, bough ? 'bark::8a7a5e' : 'bark', 'rings', bough ? 'wood::b08c5c' : 'wood::bc9560');
        for (const k of [0, 1]) P(place(boulder(0.42, 0, -0.4, seed + k, { rough: 0.3, bulge: 0, seg: 10 }).scale(0.62, 0.8, 1.7), (k ? 1 : -1) * c.hx * 1.0, top - 0.06, (h(3 + k) - 0.5) * c.hz * 1.2), 'moss');
        // it lies across two forked trees
        const at = bough ? [0.55] : [-0.62, 0.62];
        for (const z of at) {
          const tr = bough ? 0.42 : 0.24, tz = z * c.hz;
          Y(tr * 0.86, y - r * 0.3 - bottom, 0, (y - r * 0.3 + bottom) / 2, tz, 'bark', 9, tr * 1.25);
          for (const sx of [-1, 1]) R(0, y - r - 0.7, tz, sx * (r + 0.24), y + 0.12, tz, tr * 0.5, 'bark', 6);
        }
        if (bough) for (let k = 0; k < 3; k++) { const sd = k % 2 ? 1 : -1, z = -c.hz * 0.8 + k * c.hz * 0.5; R(sd * r * 0.7, y, z, sd * (r + 0.7), y + 0.1 + 0.3 * h(k), z - 0.5, 0.06, 'bark', 5); P(place(new THREE.IcosahedronGeometry(0.36, 1).scale(1, 0.6, 1), sd * (r + 0.8), y + 0.2 + 0.3 * h(k), z - 0.55, h(k) * 6), 'moss'); }
        break;
      }
      case 'shroom': case 'shroomb': {
        const b = c.type === 'shroomb', cap = b ? 'mushCap' : Hue(['b87a42', 'd09a52', '9a5c34', 'c98a5a'][c.tint % 4], 0.6), dr = 0.5;
        P(capGeo(c.r, top + 0.01, dr), cap);
        P(projectUV(clean(new THREE.CylinderGeometry(c.r * 0.26, c.r * 0.38, top - 0.3 - bottom, 12, 2)), [1, 1]).translate(0, (top - 0.3 + bottom) / 2, 0), 'mushStalk');
        P(new THREE.TorusGeometry(c.r * 0.31, 0.06, 5, 14).rotateX(Math.PI / 2).translate(0, top - 1.0, 0), 'mushStalk');
        if (b) for (let k = 0; k < 10; k++) { const a = h(k + 20) * TAU, q = (0.2 + 0.68 * h(k + 40)), s = 0.09 + 0.08 * h(k + 60); P(place(new THREE.CylinderGeometry(s, s * 1.15, 0.03, 8), Math.cos(a) * q * c.r, top + 0.012 - dr * (1 - Math.sqrt(1 - q * q)) ** 1.5, Math.sin(a) * q * c.r), 'mushSpot'); }
        // young ones at its foot
        for (let k = 0; k < 2; k++) { const a = h(k + 70) * TAU, q = 0.3 + 0.2 * h(k + 72), x = Math.cos(a) * (c.r * 0.6), z = Math.sin(a) * (c.r * 0.6), y = Math.max(bottom + 1.0, top - 2.2 - h(k)); R(Math.cos(a) * c.r * 0.28, y - 0.45, Math.sin(a) * c.r * 0.28, x, y - 0.1, z, 0.07, 'mushStalk'); P(capGeo(q, 0, 0.2).translate(x, y, z), cap); }
        break;
      }
      case 'treedeck': {
        deckParts(parts, c.r, top, 0.14);
        const tr = 0.42 + 0.1 * h(3);
        Y(tr * 0.95, top - 0.2 - bottom, 0, (top - 0.2 + bottom) / 2, 0, 'bark', 10, tr * 1.3);
        for (let k = 0; k < 5; k++) { const a = (k * TAU) / 5 + h(4); R(Math.cos(a) * tr * 0.8, top - 1.5, Math.sin(a) * tr * 0.8, Math.cos(a) * (c.r - 0.3), top - 0.16, Math.sin(a) * (c.r - 0.3), 0.075, 'bark::8c7a66'); }
        break;
      }
      case 'mossrock': rock('rock::8f8f7e', { rough: 0.13 }); P(boulder(c.r * 0.99, top + 0.02, top - 0.42, seed, { rough: 0.16, bulge: 0.02 }), 'moss'); break;
      case 'rotten': {
        P(place(cylinder(c.r, H, 0.04, lib.tile('bark'), 16, h(1), h(2), false), 0, 0, 0), 'bark::9a8466');
        P(new THREE.CircleGeometry(c.r - 0.02, 16).rotateX(-Math.PI / 2).translate(0, top - 0.004, 0), 'rings::c4a67c');
        P(new THREE.CircleGeometry(c.r - 0.02, 16).rotateX(Math.PI / 2).translate(0, -top + 0.004, 0), 'rings::8a7256');
        for (let k = 0; k < 4; k++) { const a = h(k + 3) * TAU; B(c.r * 0.9, 0.012, 0.06, Math.cos(a) * c.r * 0.42, top + 0.002, Math.sin(a) * c.r * 0.42, Hue('3a2a1a', 0.95), -a); }
        for (let k = 0; k < 3; k++) { const a = h(k + 9) * TAU; P(place(new THREE.SphereGeometry(0.16, 8, 5).scale(1, 0.5, 1), Math.cos(a) * c.r * 0.93, top - 0.12, Math.sin(a) * c.r * 0.93), Hue('e08a3a', 0.6)); }
        break;
      }
      case 'swinglog': {
        const r = c.hy + 0.1, { side, caps } = logGeo(r * 1.05, c.hz * 2, seed, 'bark', lib);
        P(place(side.scale(c.hx / r, 1, 1), 0, top - r * 1.05, 0), 'bark::b09a7a');
        for (const cp of caps) P(place(cp.scale(c.hx / r, 1, 1), 0, top - r * 1.05, 0), 'rings');
        for (const z of [-0.8, 0.8]) for (const sx of [-1, 1]) { R(sx * (c.hx + 0.02), top - 0.1, z * c.hz, sx * (c.hx + 0.02), top + 3.3, z * c.hz, 0.028, 'rope', 5); P(new THREE.TorusGeometry(0.13, 0.035, 5, 10).translate(sx * (c.hx + 0.02), top + 3.42, z * c.hz), 'iron'); }
        break;
      }
      case 'nest': {
        Y(c.r * 0.96, 0.16, 0, top - 0.08, 0, 'straw', 18);
        for (let k = 0; k < 34; k++) { const a = h(k) * TAU, d = c.r * (0.96 + 0.12 * h(k + 50)), y = top - 0.02 - 0.3 * h(k + 90), q = 0.5 + 0.2 * h(k + 130); R(Math.cos(a) * d + Math.sin(a) * q, y, Math.sin(a) * d - Math.cos(a) * q, Math.cos(a + 0.12) * d - Math.sin(a) * q, y + (h(k + 170) - 0.5) * 0.16, Math.sin(a + 0.12) * d + Math.cos(a) * q, 0.035, k % 3 ? 'bark::8c7a5a' : 'bark::b09a72', 4); }
        P(projectUV(clean(new THREE.CylinderGeometry(c.r * 1.0, c.r * 0.45, 0.5, 14, 1, true)), lib.tile('bark')).translate(0, top - 0.4, 0), 'bark::7a6a4c');
        for (let k = 0; k < 3; k++) { const a = h(k + 200) * 1.2 + h(3) * 6; P(place(new THREE.SphereGeometry(0.17, 9, 7).scale(0.85, 1.15, 0.85), Math.cos(a) * (c.r * 0.72), top + 0.1, Math.sin(a) * (c.r * 0.72), 0, 0.9), Hue('d8ecf0', 0.5)); }
        Y(0.4, top - 0.55 - bottom, 0, (top - 0.55 + bottom) / 2, 0, 'bark', 9, 0.6);
        break;
      }
      // ============================================================ the gorge
      case 'basalt': {
        const turn = h(3) * 2;
        P(hexCol(c.r * 1.07, top, bottom, turn, 0.0), 'stone::7c7f86');
        for (let k = 0; k < 5; k++) { const a = turn + Math.PI / 6 + ((k + Math.floor(h(9) * 6)) * TAU) / 6, q = c.r * (0.5 + 0.25 * h(k + 4)), d = c.r * 0.93 + q * 0.9, hh = Math.max(bottom + 0.4, top - 0.5 - (0.3 + 2.4 * h(k + 7)) * Math.min(1, (top - bottom) / 3)); P(hexCol(q, hh, bottom, turn, 0.0).translate(Math.cos(a) * d, 0, Math.sin(a) * d), k % 2 ? 'stone::6b6e76' : 'stone::8a8d92'); }
        break;
      }
      case 'crag': rock('rock::a2968a', { rough: 0.17, bulge: 0.12, foot: 0.35 }); break;
      case 'wet': asRiver('wet', { hy: c.hy }); break;
      case 'catwalk': case 'iron': {
        P(place(box(c.hx * 2, 0.06, c.hz * 2, 0.01, lib.tile('diamond')), 0, top - 0.03, 0), 'diamond');
        for (const sx of [-1, 1]) B(0.09, 0.2, c.hz * 2, sx * (c.hx - 0.045), top - 0.14, 0, 'painted:d8602a');
        for (const sz of [-1, 1]) B(c.hx * 2, 0.2, 0.09, 0, top - 0.14, sz * (c.hz - 0.045), 'painted:d8602a');
        if (c.type === 'catwalk') { for (const z of [-0.68, 0.68]) { B(c.hx * 2 + 0.1, 0.12, 0.16, 0, top - 0.28, z * c.hz, 'painted:5a6066'); for (const sx of [-1, 1]) Y(0.075, top - 0.3 - bottom, sx * (c.hx - 0.1), (top - 0.3 + bottom) / 2, z * c.hz, 'painted:5a6066', 7); } if (top - bottom > 2.4) for (const sx of [-1, 1]) { R(sx * (c.hx - 0.1), top - 0.35, -0.68 * c.hz, sx * (c.hx - 0.1), Math.max(bottom, top - 3.2), 0.68 * c.hz, 0.035, 'painted:5a6066'); R(sx * (c.hx - 0.1), top - 0.35, 0.68 * c.hz, sx * (c.hx - 0.1), Math.max(bottom, top - 3.2), -0.68 * c.hz, 0.035, 'painted:5a6066'); } }
        else { Y(0.22, top - 0.2 - bottom, 0, (top - 0.2 + bottom) / 2, 0, 'painted:5a6066', 10); for (const [x, z] of four(c.hx - 0.1, c.hz - 0.1)) R(0, top - 1.2, 0, x, top - 0.2, z, 0.05, 'painted:5a6066'); }
        break;
      }
      case 'jam': {
        for (let k = 0; k < 4; k++) { const lr = c.hx / 4, x = -c.hx + lr * (2 * k + 1), { side, caps } = logGeo(lr * 1.03, c.hz * 2 + 0.5 * h(k), seed + k, 'bark', lib); P(place(side, x, top - lr * 1.02, (h(k + 3) - 0.5) * 0.3), 'bark::a8947c'); for (const cp of caps) P(place(cp, x, top - lr * 1.02, (h(k + 3) - 0.5) * 0.3), 'rings'); }
        // (they pile up on one another, crosswise, from the water up)
        const lr = c.hx / 4;
        for (let y = top - lr * 2.05 - 0.22, i = 0; i === 0 || y + 0.25 > aw; y -= 0.46, i++) for (let k = 0; k < (i % 2 ? 3 : 2); k++) {
          const across = i % 2 === 0, len = (across ? c.hx : c.hz) * 2.5 + 0.5 * h(k + i * 3), { side, caps } = logGeo(0.25, len, seed + 9 + k + i * 5, 'bark', lib), yaw = (across ? Math.PI / 2 : 0) + (h(k + i * 4) - 0.5) * 0.4, q = across ? (k - 0.5) * c.hz * 1.2 : (k - 1) * c.hx * 0.7;
          for (const g of [side, ...caps]) P(place(g, across ? 0 : q, y, across ? q : 0, yaw), g === side ? (k % 2 ? 'bark::8a7862' : 'bark::9a866c') : 'rings');
        }
        break;
      }
      case 'whirl': {
        Y(c.r, 0.09, 0, top - 0.045, 0, 'wood::b89a70', 26);
        P(new THREE.TorusGeometry(c.r, 0.075, 6, 28).rotateX(Math.PI / 2).translate(0, top - 0.08, 0), 'painted:d8602a');
        for (let k = 0; k < 8; k++) { const a = (k * TAU) / 8; B(0.1, 0.42, c.r * 0.95, Math.sin(a) * c.r * 0.52, top - 0.32, Math.cos(a) * c.r * 0.52, k % 2 ? 'wood::7a5f40' : 'painted:d8602a', a); }
        for (let k = 0; k < 4; k++) { const a = (k * TAU) / 4; B(0.16, 0.012, c.r * 0.8, Math.sin(a) * c.r * 0.55, top + 0.003, Math.cos(a) * c.r * 0.55, Hue('f0e2c0', 0.8), a); }
        Y(0.24, 0.5, 0, top - 0.3, 0, 'iron', 10);
        break;
      }
      case 'arch': {
        const g = rockBlock(c.hx * 2, 0.7, c.hz * 2 + 0.3, seed, 0.08), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.1) { const t = p.getZ(i) / (c.hz + 0.15); p.setY(i, p.getY(i) - 0.55 * t * t + 0.12); }
        g.computeVertexNormals();
        P(place(projectUV(g, [3.2, 3.2]), 0, top - 0.35, 0), 'rock::a2968a');
        for (const sz of [-1, 1]) P(place(boulder(c.hx * 0.92, 0, bottom - (top - 0.6), seed + sz, { rough: 0.16, foot: 0.45 }), 0, top - 0.6, sz * (c.hz - 0.35)), 'rock::a2968a');
        break;
      }
      case 'vapour': {
        const cl = zone === CLOUDS;
        if (cl) { for (const g of cloudGeo(c.r, top - 0.05, 0.8, seed)) P(g, 'cloud'); } else P(boulder(c.r, top - 0.06, bottom, seed, { rough: 0.1, foot: 0.4 }), zone === SNOW ? 'rock::a8b0b8' : 'rock::8a8078');
        for (let k = 0; k < 9; k++) { const a = (k * TAU) / 9; P(place(boulder(0.26 + 0.08 * h(k), 0.07, -0.3, seed + k, { rough: 0.2, seg: 8 }), Math.cos(a) * (c.r - 0.05), top, Math.sin(a) * (c.r - 0.05)), cl ? 'marble' : 'rock::c0a890'); }
        P(new THREE.CircleGeometry(c.r * 0.72, 22).rotateX(-Math.PI / 2).translate(0, top + 0.004, 0), 'pool');
        break;
      }
      // ============================================================ the high mountain
      case 'boulder': rock('rock::b4aca0', { rough: 0.14 }); if (h(5) < 0.35) P(boulder(c.r * 0.7, top + 0.015, top - 0.25, seed + 2, { rough: 0.25, bulge: 0 }), 'moss'); break;
      case 'cairn': {
        const n = Math.max(2, Math.min(6, Math.round((top - bottom - 0.6) / 0.42)));
        let y = top;
        for (let k = 0; k < n; k++) { const q = c.r * (k ? 0.72 + 0.32 * h(k) + 0.07 * k : 1), hh = 0.34 + 0.14 * h(k + 9); P(place(boulder(q, 0, -hh, seed + k, { rough: 0.1, bulge: 0.12, seg: 14 }), (h(k + 20) - 0.5) * (k ? 0.24 : 0), y, (h(k + 30) - 0.5) * (k ? 0.24 : 0)), k % 2 ? 'rock::9a948a' : 'rock::b8b0a2'); y -= hh * 0.93; }
        P(boulder(c.r * 1.25, y + 0.1, Math.min(bottom, y - 0.4), seed + 40, { rough: 0.16, foot: 0.3 }), 'rock::a49c90');
        break;
      }
      case 'slab': {
        P(place(rockBlock(c.hx * 2 + 0.05, 0.42, c.hz * 2 + 0.05, seed, 0.07), 0, top - 0.21, 0), 'rock::bcb4a6');
        P(place(boulder(Math.min(c.hx, c.hz) * 0.72, 0, bottom - (top - 0.36), seed, { rough: 0.16, foot: 0.4 }), 0, top - 0.36, 0), 'rock::9e968a');
        break;
      }
      case 'hut': {
        // a mountain hut: logs, a flat roof of turf and stones, light in the windows
        const hw = Math.min(2.3, top - bottom - 0.4), y1 = top - 0.26, y0 = y1 - hw, wx = c.hx - 0.28, wz = c.hz - 0.28;
        P(place(box(c.hx * 2, 0.12, c.hz * 2, 0.02, lib.tile('grass')), 0, top - 0.06, 0), 'moss');
        for (const sx of [-1, 1]) B(0.12, 0.2, c.hz * 2 + 0.1, sx * c.hx, top - 0.11, 0, 'wood::8a6a48');
        for (const sz of [-1, 1]) B(c.hx * 2 + 0.1, 0.2, 0.12, 0, top - 0.11, sz * c.hz, 'wood::8a6a48');
        const n = Math.max(4, Math.round(hw / 0.32)), lh = hw / n;
        for (let k = 0; k < n; k++) { const y = y0 + lh * (k + 0.5), o = k % 2 ? 0.16 : 0.04; for (const s of [-1, 1]) { B(lh * 0.9, lh * 0.94, (wz + o) * 2, s * wx, y, 0, 'wood::a87c50'); B((wx + 0.2 - o) * 2, lh * 0.94, lh * 0.9, 0, y, s * wz, 'wood::9c7248'); } }
        B(wx * 2 - 0.1, hw, wz * 2 - 0.1, 0, (y0 + y1) / 2, 0, Hue('2c1f14', 0.95));
        for (const s of [-1, 1]) { B(0.05, 0.6, 0.62, s * (wx + 0.13), y0 + hw * 0.56, 0.3, 'lampOn'); B(0.07, 0.07, 0.8, s * (wx + 0.15), y0 + hw * 0.56, 0.3, 'wood::e8dcc4'); B(0.07, 0.7, 0.06, s * (wx + 0.15), y0 + hw * 0.56, 0.3, 'wood::e8dcc4'); for (const q of [-0.48, 0.48]) B(0.05, 0.66, 0.24, s * (wx + 0.14), y0 + hw * 0.56, 0.3 + q, Hue('c0392c', 0.7)); }
        B(0.8, Math.min(1.75, hw - 0.2), 0.08, 0.3, y0 + Math.min(1.75, hw - 0.2) / 2, -wz - 0.13, Hue('2f7a6a', 0.7));
        P(place(rockBlock(c.hx * 2 - 0.2, Math.max(0.4, y0 - bottom + 0.1), c.hz * 2 - 0.2, seed, 0.09), 0, (y0 + bottom) / 2, 0), 'stone::bdb5a8');
        break;
      }
      case 'scree': {
        P(boulder(c.r * 0.96, top, top - H, seed, { rough: 0.16, bulge: 0.02 }), 'rock::b09a86');
        for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6 + h(k), q = 0.26 + 0.14 * h(k + 5); P(place(boulder(q, 0, -0.34, seed + k, { rough: 0.2, seg: 8 }), Math.cos(a) * (c.r - 0.08), top - 0.05, Math.sin(a) * (c.r - 0.08)), k % 2 ? 'rock::9c8a78' : 'rock::c4b09a'); }
        break;
      }
      case 'trough': {
        P(place(box(c.hx * 2, 0.16, c.hz * 2, 0.03, lib.tile('wood')), 0, top - 0.08, 0), 'wood::b48a5a');
        P(place(cylinder(c.hx * 0.92, c.hz * 1.9, 0.05, lib.tile('bark'), 12), 0, top - 0.1 - c.hx * 0.92, 0, 0, Math.PI / 2), 'bark::a08a6c');
        for (const z of [-0.62, 0.62]) P(place(rockBlock(c.hx * 1.9, top - 0.7 - bottom, 0.5, seed + z, 0.1), 0, (top - 0.6 + bottom) / 2, z * c.hz), 'stone::bdb5a8');
        break;
      }
      case 'rung': {
        boards(c.hx, c.hz, 0.08, 'wood::c8a878', 5);
        for (const sx of [-1, 1]) B(0.1, 0.14, c.hz * 2, sx * (c.hx - 0.12), top - 0.14, 0, 'iron');
        P(place(boulder(c.hx * 0.62, 0, bottom - (top - 0.5), seed, { rough: 0.16, foot: 0.4 }), 0, top - 0.5, 0), 'rock::a49c90');
        for (const [x, z] of four(c.hx - 0.12, c.hz - 0.14)) R(x * 0.35, top - 1.1, z * 0.35, x, top - 0.18, z, 0.05, 'iron');
        break;
      }
      // ============================================================ the clouds
      case 'cloud': case 'puff': for (const g of cloudGeo(c.r, top, 1.05 + 0.3 * h(2), seed)) P(g, 'cloud'); break;
      case 'grey': for (const g of cloudGeo(c.r, top, 1.0, seed)) P(g, 'cloudGrey'); break;
      case 'drop': {
        const g = ballGeo(c.r * 1.12, top, 0, 18), p = g.attributes.position, y1 = top - c.r * 1.12 * 1.72;
        for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = Math.max(0, (top - c.r * 0.8 - y) / (c.r)); if (t > 0) { p.setY(i, y - t * t * 0.7); const q = 1 - 0.35 * t; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } }
        g.computeVertexNormals(); void y1;
        P(g, 'drop');
        P(place(new THREE.SphereGeometry(c.r * 0.3, 9, 6).scale(1, 0.12, 0.6), c.r * 0.45, top + 0.012, -c.r * 0.4, 0.7), Hue('dff4ff', 0.2));
        break;
      }
      case 'flake': {
        Y(c.r * 0.5, 0.1, 0, top - 0.05, 0, 'ice', 6);
        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6 + Math.PI / 6;
          B(0.3, 0.12, c.r, Math.sin(a) * c.r * 0.5, top - 0.06, Math.cos(a) * c.r * 0.5, 'ice', a);
          for (const q of [0.5, 0.78]) for (const s of [-1, 1]) B(0.16, 0.1, c.r * (0.66 - q * 0.42), Math.sin(a) * c.r * q + Math.sin(a + s * 1.05) * c.r * 0.17, top - 0.06, Math.cos(a) * c.r * q + Math.cos(a + s * 1.05) * c.r * 0.17, 'ice', a + s * 1.05);
        }
        P(new THREE.TorusGeometry(c.r * 0.74, 0.07, 4, 6).rotateX(Math.PI / 2).translate(0, top - 0.07, 0), 'crystal');
        Y(c.r * 0.93, 0.025, 0, top - 0.1, 0, Hue('c4e6f6', 0.15), 24);
        break;
      }
      case 'basket': case 'balloon': case 'kite': {
        const big = c.type === 'balloon', kite = c.type === 'kite', ty = top + (big ? 4.6 : 4.1);
        if (kite) {
          P(place(box(c.hx * 2, 0.1, c.hz * 2, 0.02, [1, 1]), 0, top - 0.05, 0), Hue(col, 0.8));
          for (const [x, z, q] of [[-0.5, -0.5, col2], [0.5, 0.5, col2], [0.5, -0.5, PALE], [-0.5, 0.5, PALE]]) B(c.hx, 0.012, c.hz, x * c.hx, top + 0.002, z * c.hz, Hue(q, 0.8));
          for (const a of [0.785, -0.785]) R(-Math.SQRT2 * c.hx * Math.sin(a), top - 0.12, -Math.SQRT2 * c.hz * Math.cos(a), Math.SQRT2 * c.hx * Math.sin(a), top - 0.12, Math.SQRT2 * c.hz * Math.cos(a), 0.04, 'wood::c8a070');
          for (let k = 0; k < 6; k++) B(0.24, 0.02, 0.16, -c.hx - 0.1 - k * 0.12, top - 0.3 - k * 0.32, -c.hz - 0.1, Hue(GAY[k], 0.8), 0.6, 0, 0.7);
        } else {
          P(place(box(c.hx * 2, 0.62, c.hz * 2, 0.08, lib.tile('bark')), 0, top - 0.37, 0), 'straw');
          boards(c.hx - 0.06, c.hz - 0.06, 0.06, 'wood::c8a878', 6);
          for (const sx of [-1, 1]) P(place(cylinder(0.07, c.hz * 2, 0.02, [1, 1], 7), sx * c.hx, top - 0.05, 0, 0, Math.PI / 2), Hue('7a4a2a', 0.7));
          for (const sz of [-1, 1]) P(place(cylinder(0.07, c.hx * 2, 0.02, [1, 1], 7).rotateZ(Math.PI / 2), 0, top - 0.05, sz * c.hz), Hue('7a4a2a', 0.7));
        }
        for (const [x, z] of four(c.hx, c.hz)) R(x, top - 0.05, z, x * (big ? 0.5 : 0.3), ty - (big ? 0.35 : 0.2), z * (big ? 0.5 : 0.3), 0.018, 'rope', 4);
        // the balloon: gores in two colours
        const n = big ? 12 : 8, rb = big ? 2.5 : 1.35;
        for (let k = 0; k < n; k++) {
          const pts = [], m = 9;
          for (let i = 0; i <= m; i++) { const t = i / m, a = t * Math.PI * 0.94; pts.push(new THREE.Vector2(Math.max(0.01, rb * Math.sin(a) * (1 - 0.22 * t * t * t)), ty + rb * 1.14 * (1 - Math.cos(Math.PI - a)) - 0.12)); }
          P(new THREE.LatheGeometry(pts.reverse(), 2, (k * TAU) / n, TAU / n), Hue(k % 2 ? PALE : big ? (k % 4 ? col2 : col) : col, 0.75));
        }
        if (!kite) { Y(0.1, 0.22, 0, ty - 0.5, 0, 'iron', 8); P(new THREE.ConeGeometry(0.09, 0.34, 7).translate(0, ty - 0.22, 0), 'lampOn'); }
        break;
      }
      case 'rainbow': {
        const w = (c.hx * 2) / 7;
        for (let k = 0; k < 7; k++) P(place(new THREE.BoxGeometry(w, H, c.hz * 2 + 0.05), -c.hx + w * (k + 0.5), 0, 0), Hue(RAINBOW[k], 0.38));
        break;
      }
      // ============================================================ the snow
      case 'floe': {
        P(boulder(c.r * 1.02, top, top - 0.55, seed, { rough: 0.17, bulge: 0.03, tile: [2.6, 2.6] }), 'ice');
        P(boulder(c.r * 0.72, top - 0.4, bottom, seed + 1, { rough: 0.2, bulge: 0.05, foot: 0.3, tile: [2.6, 2.6] }), 'ice::b8dcf0');
        break;
      }
      case 'snowrock':
        P(boulder(c.r * 0.97, top - 0.12, bottom, seed, { rough: 0.15, bulge: 0.07, foot: 0.3 }), 'rock::8e94a0');
        P(boulder(c.r * 1.02, top, top - 0.5, seed, { rough: 0.14, bulge: 0.04, tile: [2, 2] }), 'snow');
        break;
      case 'icicle': {
        P(boulder(c.r, top, top - 0.4, seed, { rough: 0.08, bulge: 0.0, tile: [2, 2] }), 'snow');
        P(hexCol(c.r * 0.92, top - 0.25, bottom, h(3) * 2, 0.35), 'ice');
        for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6 + h(k), hh = 0.5 + 0.7 * h(k + 5); P(place(new THREE.ConeGeometry(0.12, hh, 5), Math.cos(a) * c.r * 0.86, top - 0.36 - hh / 2, Math.sin(a) * c.r * 0.86, 0, Math.PI), 'crystal'); }
        break;
      }
      case 'crystal': {
        P(hexCol(c.r * 1.03, top, bottom, h(3) * 2, -0.12), 'crystal');
        for (let k = 0; k < 5; k++) { const a = (k * TAU) / 5 + h(k + 2), q = 0.26 + 0.18 * h(k + 7), hh = Math.min(top - bottom - 0.2, 1.4 + 2 * h(k + 9)), g = new THREE.CylinderGeometry(q * 0.75, q, hh, 6).translate(0, hh / 2, 0), t = new THREE.ConeGeometry(q * 0.75, q * 1.5, 6).translate(0, hh + q * 0.75, 0); for (const f of [g, t]) P(place(f, Math.cos(a) * c.r * 0.85, bottom + 0.3, Math.sin(a) * c.r * 0.85, Math.PI / 2 - a, 0.34), 'crystal'); }
        break;
      }
      case 'cornice': P(place(rockBlock(c.hx * 2, H + 0.1, c.hz * 2, seed, 0.1), 0, top - H / 2 - 0.05, 0), 'snow'); for (let k = 0; k < 5; k++) { const hh = 0.35 + 0.5 * h(k); P(place(new THREE.ConeGeometry(0.09, hh, 5), (h(k + 4) - 0.5) * c.hx * 1.7, -c.hy - hh / 2, (k % 2 ? 1 : -1) * c.hz * 0.85, 0, Math.PI), 'crystal'); } break;
      case 'snowball': {
        const r = c.r * 1.2, g = ballGeo(r, top, 0, 20);
        P(projectUV(clean(g), [2, 2]), 'snow');
        P(projectUV(clean(new THREE.CylinderGeometry(r * 0.6, r * 1.15, Math.max(0.3, top - r * 1.45 - bottom), 16)), [2, 2]).translate(0, (top - r * 1.45 + bottom) / 2, 0), 'snow');
        break;
      }
      case 'icebeam': {
        P(place(rockBlock(c.hx * 2, 0.4, c.hz * 2 + 0.2, seed, 0.05), 0, top - 0.2, 0), 'ice');
        for (let k = 0; k < 7; k++) { const hh = 0.3 + 0.7 * h(k); P(place(new THREE.ConeGeometry(0.1, hh, 5), (h(k + 9) - 0.5) * c.hx * 1.4, top - 0.36 - hh / 2, (k / 6 - 0.5) * c.hz * 1.7, 0, Math.PI), 'crystal'); }
        for (const sz of [-1, 1]) { P(place(boulder(c.hx * 0.85, 0, bottom - (top - 0.34), seed + sz, { rough: 0.16, foot: 0.4 }), 0, top - 0.34, sz * (c.hz - 0.3)), 'rock::8e94a0'); }
        break;
      }
      case 'cushion': {
        P(capGeo(c.r, top + 0.01, 0.4), 'snow');
        P(new THREE.TorusGeometry(c.r * 0.93, 0.2, 7, 22).rotateX(Math.PI / 2).translate(0, top - 0.34, 0), Hue('e8504a', 0.5));
        P(new THREE.RingGeometry(c.r * 0.3, c.r * 0.42, 22).rotateX(-Math.PI / 2).translate(0, top + 0.016, 0), Hue('3f9fe0', 0.6));
        P(projectUV(clean(new THREE.CylinderGeometry(c.r * 0.72, c.r * 1.05, Math.max(0.3, top - 0.4 - bottom), 16)), [2, 2]).translate(0, (top - 0.4 + bottom) / 2, 0), 'snow');
        break;
      }
      case 'sled': {
        for (let k = 0; k < 4; k++) B((c.hx * 2) / 4 - 0.03, 0.06, c.hz * 2, -c.hx + (c.hx / 2) * (k + 0.5), top - 0.03, 0, k % 2 ? 'wood::d8a868' : 'wood::e4b878');
        for (const sx of [-1, 1]) { const x = sx * (c.hx - 0.14); B(0.07, 0.07, c.hz * 2 - 0.1, x, -c.hy - 0.2, -0.05, Hue('d8402f', 0.5)); R(x, -c.hy - 0.2, c.hz - 0.1, x, top + 0.02, c.hz + 0.28, 0.045, Hue('d8402f', 0.5)); for (const z of [-0.6, 0.5]) B(0.06, 0.26, 0.08, x, -c.hy - 0.06, z * c.hz, Hue('d8402f', 0.5)); }
        break;
      }
      // ============================================================ on every stretch
      case 'checkpoint': roundFloor(true); break;
      case 'launch': roundFloor(false); break;
      case 'landing': {
        const mat = zone === GORGE ? 'stone::c8c2b6' : zone === ROCKS ? 'wood::c8a878' : zone === SNOW ? 'wood::d8b890' : zone === CLOUDS ? 'marble' : 'wood::d2bc98';
        if (zone === CLOUDS || zone === GORGE) P(place(box(c.hx * 2, 0.22, c.hz * 2, 0.03, lib.tile(mat)), 0, top - 0.11, 0), mat); else boards(c.hx, c.hz, 0.1, mat);
        for (const sx of [-1, 1]) B(0.12, 0.2, c.hz * 2, sx * (c.hx - 0.05), top - 0.16, 0, zone === CLOUDS ? 'gold' : 'wood::8a6a48');
        if (zone === CLOUDS) { for (let k = -1; k <= 1; k += 0.5) for (const g of cloudGeo(c.hx * 1.05, 0, 1, seed + k)) P(g.translate(0, top - 0.24, k * (c.hz - c.hx * 0.4)), 'cloud'); }
        else legs(four(c.hx - 0.18, c.hz - 0.2), top - 0.1, 0.13, zone === GORGE ? 'painted:5a6066' : 'bark::8c7a66');
        // arrows painted along the way
        for (const z of [-0.45, 0.1]) for (const s of [-1, 1]) B(0.14, 0.012, 0.7, s * 0.22, top + 0.004, z * c.hz, Hue(zone === SNOW ? 'e8504a' : 'f4c63c', 0.7), -s * 0.7);
        break;
      }
      case 'gallery': case 'winder': towerParts(c, lib, { P, B, Y, R, Hue, h, top, bottom, seed, H }); break;
      case 'bridge': asRiver('bridge'); break;
      case 'ferry': ferryParts(c, lib, { P, B, Y, R, Hue, h, top, seed, boards, asRiver, col, col2, aw, floats }); break;
      case 'throw': throwParts(c, lib, { P, B, Y, R, Hue, h, top, bottom, seed, zone }); break;
      case 'goal': {
        // the spring: a pool in a ring of stones, on the very top
        P(boulder(c.r, top, bottom, seed, { rough: 0.05, bulge: 0.05, foot: 0.25, seg: 40 }), 'rock::c4beb4');
        P(new THREE.CircleGeometry(1.35, 28).rotateX(-Math.PI / 2).translate(0, top + 0.05, 0), 'pool');
        for (let k = 0; k < 13; k++) { const a = (k * TAU) / 13; P(place(boulder(0.24 + 0.07 * h(k), 0.13, -0.3, seed + k, { rough: 0.2, seg: 9 }), Math.cos(a) * 1.45, top, Math.sin(a) * 1.45), k % 3 ? 'rock::b8b2a8' : 'rock::d4cec4'); }
        P(boulder(c.r * 1.03, top - 0.3, top - 1.5, seed, { rough: 0.09, bulge: 0.05, tile: [2, 2], seg: 30 }), 'snow');
        break;
      }
      // ============================================================ on the paths
      case 'mark': {
        if (zone === BEACH) { Y(c.r, 0.12, 0, top - 0.06, 0, 'wood::e2cfa8', 22); for (let k = 0; k < 10; k++) { const a = (k * TAU) / 10; P(place(new THREE.SphereGeometry(0.12, 7, 5).scale(1, 0.4, 1), Math.cos(a) * (c.r - 0.1), top + 0.0, Math.sin(a) * (c.r - 0.1)), Hue(k % 2 ? 'f6cdb8' : PALE, 0.5)); } }
        else if (zone === FOREST) { Y(c.r, 0.3, 0, top - 0.15, 0, 'bark', 18); P(new THREE.CircleGeometry(c.r - 0.05, 20).rotateX(-Math.PI / 2).translate(0, top + 0.004, 0), 'rings::e0c69c'); }
        else if (zone === SNOW) { P(boulder(c.r, top, top - 0.4, seed, { rough: 0.05, bulge: 0, tile: [2, 2] }), 'ice'); }
        else { P(boulder(c.r, top, top - 0.45, seed, { rough: 0.09, bulge: 0 }), zone === ROCKS ? 'rock::c6beb0' : 'rock::d0c8b8'); }
        break;
      }
      case 'hdrift': case 'hlog': case 'hroot': {
        const r = c.hz, pale = c.type === 'hdrift', y = top - r;
        hewn(P, lib, c.hz, c.hx * 2, top, seed, pale ? 'bark::e0d6c6' : 'bark', pale ? 'rings::efe6d6' : 'rings', pale ? 'wood::e8dcc4' : 'wood::bc9560', r * 1.9, Math.PI / 2);
        for (let k = 0; k < 4; k++) { const x = (h(k) - 0.5) * c.hx * 1.8, s = k % 2 ? 1 : -1; R(x, y, s * r * 0.7, x + 0.3, y + 0.05 + 0.2 * h(k + 3), s * (r + 0.4), 0.06, pale ? 'bark::e0d6c6' : 'bark'); }
        if (!pale) for (let k = 0; k < 3; k++) P(place(boulder(0.5, 0.02, -0.25, seed + k, { rough: 0.3, bulge: 0, seg: 10 }).scale(1.3, 1, r * 1.5), (h(k + 8) - 0.5) * c.hx * 1.6, top - 0.05, (k % 2 ? 1 : -1) * r * 0.95), 'moss');
        if (top - 2 * r - bottom > 0.1) for (const s of [-0.6, 0.6]) P(place(boulder(0.4, 0, -0.8, seed + s, { rough: 0.2, seg: 10 }), s * c.hx, top - 2 * r + 0.12, 0), 'rock::a49c90');
        break;
      }
      case 'hfence': {
        const n = Math.max(3, Math.round(c.hx / 0.9));
        for (let k = 0; k <= n; k++) Y(0.09, H, -c.hx + 0.1 + ((c.hx * 2 - 0.2) * k) / n, 0, 0, 'wood::a8906c', 6);
        for (const y of [0.1, 0.42, 0.74]) B(c.hx * 2, 0.13, 0.07, 0, top - y, 0.08, 'wood::c0a67c');
        B(c.hx * 2, 0.06, c.hz * 1.6, 0, top - 0.03, 0, 'wood::cdb48a');
        break;
      }
      case 'hhay': { const n = Math.max(2, Math.round((c.hx * 2) / 1.3)), w = (c.hx * 2) / n; for (let k = 0; k < n; k++) { P(place(box(w - 0.05, 1.05, c.hz * 2, 0.06, [1.3, 1]), -c.hx + w * (k + 0.5), top - 0.525, 0), 'straw'); for (const q of [-0.25, 0.25]) B(0.03, 1.06, c.hz * 2 + 0.02, -c.hx + w * (k + 0.5 + q), top - 0.52, 0, Hue('b84a3a', 0.8)); } break; }
      case 'hrock': case 'hwall': {
        if (c.type === 'hrock') P(place(rockBlock(c.hx * 2, H, c.hz * 2, seed, 0.12), 0, 0, 0), 'rock::a89c90');
        else { const hh = 1.1 / 3, rows = Math.max(3, Math.ceil((H + 0.25) / hh)); for (let j = 0; j < rows; j++) { const n = Math.round(c.hx * 1.9), w = (c.hx * 2) / n; for (let k = 0; k < n; k++) P(place(rockBlock(w - 0.03 + 0.05 * h(k + j), hh * 0.98, c.hz * 2 - 0.06 * h(k * 3 + j), seed + k + j * 9, 0.03), -c.hx + w * (k + 0.5) + (j % 2 ? 0.12 : -0.1) * (k && k < n - 1 ? 1 : 0), top - hh * (j + 0.5), 0), (k + j) % 3 ? 'stone::c8c0b2' : 'stone::a8a094'); } }
        break;
      }
      case 'hsnow': P(place(rockBlock(c.hx * 2, H, c.hz * 2, seed, 0.09), 0, 0, 0), 'snow'); break;
      case 'hice': { const n = Math.max(3, Math.round(c.hx / 0.55)), w = (c.hx * 2) / n; for (let k = 0; k < n; k++) P(place(box(w - 0.03, H + 0.3, c.hz * 2, 0.05, lib.tile('ice')), -c.hx + w * (k + 0.5), -0.15, 0), k % 2 ? 'ice' : 'ice::c4e2f4'); break; }
      default:
        if (c.shape === 'cyl') rock('rock::a49c90'); else P(place(box(c.hx * 2, H, c.hz * 2, 0.04, lib.tile('wood')), 0, 0, 0), 'wood');
    }
    return parts;
  };
}

// ------------------------------------------------------------------ the towers: the lighthouse, the old giant, the frozen pillar
function towerParts(c, lib, { P, B, Y, R, Hue, h, top, bottom, seed, H }) {
  const zone = c.zone;
  if (c.type === 'winder') {
    if (zone === SEA || zone === BEACH) {
      // (local -x is the wall: the slab goes into it, on two arms)
      P(place(box(c.hx * 2 + 0.4, 0.18, c.hz * 2, 0.02, lib.tile('concrete')), -0.2, top - 0.09, 0), 'concrete::e6e0d4');
      B(c.hx * 2 + 0.02, 0.08, 0.06, 0, top - 0.06, c.hz, Hue('d8402f', 0.6));
      for (const z of [-0.5, 0.5]) R(-c.hx - 0.3, top - 1.0, z * 0.9, c.hx * 0.5, top - 0.16, z, 0.06, Hue('2a3a4a', 0.5), 6);
    } else if (zone === FOREST) {
      // a bracket of fungus as broad as a table
      const g = capGeo(1, 0, 0.2).scale(c.hx * 1.25, 1, c.hz * 1.12).translate(-0.17, top + 0.005, 0);
      P(g, Hue(c.seg % 2 ? 'd29a5a' : 'c07f44', 0.7));
      P(new THREE.TorusGeometry(1, 0.05, 5, 20).rotateX(Math.PI / 2).scale(c.hx * 1.2, 1, c.hz * 1.07).translate(-0.17, top - 0.17, 0), Hue('f2e4c4', 0.7));
      R(-c.hx - 0.4, top - 0.85, 0, c.hx * 0.3, top - 0.15, 0, 0.16, 'bark', 6);
    } else {
      P(place(rockBlock(c.hx * 2 + 0.5, 0.36, c.hz * 2, seed, 0.05), -0.25, top - 0.18, 0), 'ice');
      for (const z of [-0.45, 0.45]) P(place(new THREE.ConeGeometry(0.24, 1.3, 6), -c.hx - 0.05, top - 0.9, z, 0, Math.PI, -0.35), 'ice');
      P(place(rockBlock(c.hx * 1.8, 0.1, c.hz * 1.8, seed + 1, 0.04), 0, top - 0.045, 0), 'snow');
      for (let k = 0; k < 3; k++) { const hh = 0.4 + 0.6 * h(k); P(place(new THREE.ConeGeometry(0.1, hh, 5), (h(k + 4) - 0.3) * c.hx, top - 0.34 - hh / 2, (k - 1) * c.hz * 0.5, 0, Math.PI), 'crystal'); }
    }
    return;
  }
  const r = c.r;
  if (zone === SEA || zone === BEACH) {
    // the lighthouse: white with red bands on a rock, its gallery on top, the light
    // under the roof held up by thin posts (open: one lands and leaves through it)
    const sea = -c.y, y0 = Math.max(bottom, sea) - 0.4, n = 6, hh = (top - 0.4 - y0) / n;
    for (let k = 0; k < n; k++) P(projectUV(clean(new THREE.CylinderGeometry(r * 0.96, r * 0.96, hh, 26, 1, true)), [2, 2]).translate(0, y0 + hh * (k + 0.5), 0), Hue(k % 2 ? 'd8402f' : PALE, 0.6));
    Y(r + 0.0, 0.4, 0, top - 0.2, 0, Hue('e6e2da', 0.6), 28);
    P(new THREE.TorusGeometry(r, 0.07, 6, 30).rotateX(Math.PI / 2).translate(0, top - 0.06, 0), Hue('2a3a4a', 0.5));
    // (the rock it stands on: out of the waves all round, below the first of its steps)
    P(boulder(r + 0.5, sea + 0.42, bottom, seed, { rough: 0.13, foot: 0.35, seg: 26 }), 'rock::9a9084');
    for (let k = 0; k < 9; k++) { const a = (k + 0.6 * h(k + 30)) * TAU / 9, q = 0.55 + 0.4 * h(k + 40), d = r + 0.75 + 0.35 * h(k + 50); P(place(boulder(q, 0, bottom - sea, seed + k + 3, { rough: 0.2, foot: 0.3, seg: 11 }), Math.cos(a) * d, sea + 0.1 + 0.32 * h(k + 60), Math.sin(a) * d), k % 3 ? 'rock::8d8578' : 'rock::a69c8e'); }
    for (let k = 0; k < 5; k++) { const a = 1 + k * 2.4, y = y0 + (k + 0.7) * (top - y0) / 6; P(place(new THREE.BoxGeometry(0.42, 0.7, 0.06), Math.cos(a) * r * 0.965, y, Math.sin(a) * r * 0.965, Math.PI / 2 - a), 'lampOn'); }
    const yr = top + 3.7;
    for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6 + 0.3; Y(0.05, 3.7, Math.cos(a) * (r - 0.12), top + 1.85, Math.sin(a) * (r - 0.12), Hue('f2efe6', 0.4), 6); }
    P(new THREE.ConeGeometry(r + 0.35, 1.7, 26).translate(0, yr + 0.85, 0), Hue('d8402f', 0.55));
    P(new THREE.CircleGeometry(r + 0.35, 26).rotateX(Math.PI / 2).translate(0, yr, 0), Hue('f2efe6', 0.7));
    P(new THREE.SphereGeometry(0.42, 14, 10).translate(0, yr - 0.36, 0), 'lampOn');
    P(new THREE.SphereGeometry(0.2, 10, 8).translate(0, yr + 1.8, 0), 'gold');
  } else if (zone === FOREST) {
    // the old giant, cut off long ago; its roots run out into the water
    const seg = 22, rows = 12, pos = [], uv = [], idx = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
      const t = j / rows, y = bottom + (top - 0.02 - bottom) * t, a = (i / seg) * TAU, fl = 1 + 0.55 * Math.max(0, 1 - (y - bottom) / 5) ** 2 * (0.6 + 0.4 * Math.cos(a * 5 + 1)), q = (j === rows ? r : r * 0.96) * fl * (1 + 0.035 * Math.sin(a * 7 + y * 0.5) * (j < rows ? 1 : 0));
      pos.push(Math.cos(a) * q, y, Math.sin(a) * q); uv.push((a * r) / 1.6, y / 2.4);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, d = a + seg + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    P(g, 'bark::a08c70');
    P(new THREE.CircleGeometry(r - 0.02, 26).rotateX(-Math.PI / 2).translate(0, top - 0.002, 0), 'rings');
    for (let k = 0; k < 7; k++) { const a = h(k) * TAU, y = bottom + 3 + h(k + 9) * (top - bottom - 5); P(place(boulder(0.6, 0.0, -0.3, seed + k, { rough: 0.3, seg: 9 }).rotateX(Math.PI / 2), Math.cos(a) * r * 0.95, y, Math.sin(a) * r * 0.95, Math.PI / 2 - a), 'moss'); }
  } else {
    // the frozen pillar: a waterfall that stands still
    P(boulder(r * 0.97, top - 0.15, bottom, seed, { rough: 0.12, bulge: 0.0, foot: 0.35, seg: 24, tile: [2.6, 2.6], wrap: true }), 'ice');
    P(boulder(r, top, top - 0.7, seed, { rough: 0.05, bulge: 0.02, seg: 24, tile: [2, 2] }), 'snow');
    // (short ones, under the snow of its top: the stairs go round below)
    for (let k = 0; k < 22; k++) { const a = (k * TAU) / 22 + h(k) * 0.2, hh = 0.3 + 0.35 * h(k + 5), y = top - 0.3; P(place(new THREE.ConeGeometry(0.1 + 0.06 * h(k + 2), hh, 6), Math.cos(a) * r * 0.98, y - hh / 2, Math.sin(a) * r * 0.98, 0, Math.PI), 'crystal'); }
  }
  void H;
}

// ------------------------------------------------------------------ what carries you on
function ferryParts(c, lib, { P, B, Y, R, Hue, h, top, seed, boards, asRiver, col, col2, aw, floats }) {
  const zone = c.zone, hx = c.hx, hz = c.hz;
  if (zone === SEA || zone === BEACH) {
    // a motor boat
    const q = boat(P, Hue, lib, hx, hz, top, PALE, { depth: Math.max(0.85, top - aw + 0.3), bow: 1.05, from: 0.4, full: 2.4, rise: 0.3, n: 7, wood: ['wood::c8965c', 'wood::bd8a50'], strake: col, rough: 0.35 });
    P(place(box(0.42, 0.5, 0.4, 0.08, [1, 1]), 0, top - 0.02, -hz - 0.32), Hue('2a323c', 0.4)); Y(0.07, 0.8, 0, top - 0.6, -hz - 0.34, Hue('9aa4ac', 0.4, 0.6), 7);
    // (a low steel rail round the bow, on posts)
    const rz = (k) => hz * 0.35 + (hz + 0.86 - hz * 0.35) * Math.sin((k / 6) * Math.PI / 2), rx = (z) => q.wide(z, q.W - 0.03), ry = (z) => top + q.lift(z) + 0.2, steel = Hue('d8dee2', 0.25, 0.8);
    for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) { const a = rz(k), b = rz(k + 1); R(sx * rx(a), ry(a), a, sx * rx(b), ry(b), b, 0.02, steel); if (k % 2 === 0) R(sx * rx(a), ry(a) - 0.2, a, sx * rx(a), ry(a), a, 0.016, steel); }
  } else if (zone === MEADOW) {
    asRiver('raft'); floats(hx, hz, top - (hx / 5) * 1.8, () => 'bark::b09a80');
    for (const sx of [-1, 1]) { Y(0.06, 1.05, sx * (hx + 0.12), top + 0.42, 0, 'bark::8c7a66', 6); P(new THREE.TorusGeometry(0.1, 0.03, 5, 9).rotateY(Math.PI / 2).translate(sx * (hx + 0.12), top + 0.98, 0), 'iron'); }
  } else if (zone === CLOUDS) {
    // a small airship
    boat(P, Hue, lib, hx, hz, top, 'a8683a', { depth: 0.66, bow: 0.8, rise: 0.2, n: 7, wood: ['wood::d8b080', 'wood::cba372'], strake: 'f4c63c', rough: 0.55 });
    const y = top + 4.7;
    for (let k = 0; k < 10; k++) { const g = new THREE.SphereGeometry(1, 3, 12, (k * TAU) / 10, TAU / 10).rotateX(Math.PI / 2).scale(1.35, 1.25, 2.7).translate(0, y, 0); P(g, Hue(k % 2 ? PALE : col, 0.6)); }
    for (const [x, z] of [[-1, -0.8], [1, -0.8], [1, 0.8], [-1, 0.8]]) R(x * hx, top, z * hz, x * 0.75, y - 0.95, z * 1.5, 0.02, 'rope', 4);
    for (const a of [0, 1, 2]) B(0.05, 1.0, 0.8, Math.sin((a * TAU) / 3) * 0.8, y + Math.cos((a * TAU) / 3) * 0.75, -2.5, Hue(col2, 0.6), 0, 0, -(a * TAU) / 3);
  } else {
    // a gondola of the mountain lift / a chair lift's bench: open, hung from the cable
    const chair = zone === SNOW;
    P(place(box(hx * 2, 0.14, hz * 2, 0.04, lib.tile('painted')), 0, top - 0.07, 0), chair ? 'painted:3a7ac0' : 'painted:c8402f');
    P(place(box(hx * 2 - 0.2, 0.012, hz * 2 - 0.2, 0, lib.tile('diamond')), 0, top + 0.002, 0), 'diamond');
    for (const sx of [-1, 1]) B(0.07, 0.26, hz * 2, sx * (hx + 0.02), top - 0.16, 0, Hue('f2efe6', 0.4));
    const y = top + 4.0;
    for (const sx of [-1, 1]) { R(sx * (hx + 0.04), top - 0.1, 0, sx * (hx + 0.04), top + 2.7, 0, 0.045, Hue('5a646c', 0.4, 0.6), 6); R(sx * (hx + 0.04), top + 2.7, 0, 0, y - 0.35, 0, 0.045, Hue('5a646c', 0.4, 0.6), 6); }
    R(0, y - 0.4, 0, 0, y + 0.05, 0, 0.055, Hue('5a646c', 0.4, 0.6), 6);
    for (const z of [-0.22, 0.22]) P(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 12).rotateZ(Math.PI / 2).translate(0, y + 0.1, z), Hue('2a3036', 0.5, 0.5));
    B(0.05, 0.3, 0.7, 0, y - 0.02, 0, Hue('5a646c', 0.4, 0.6));
  }
  void seed; void h;
}

// ------------------------------------------------------------------ what throws you on
function throwParts(c, lib, { P, B, Y, R, Hue, h, top, bottom, seed, zone }) {
  const hx = c.hx, hz = c.hz;
  if (zone <= MEADOW) {
    // a whale's back: smooth and dark, its blowhole in the middle, tail and fins awash
    // (it lies across the way, its tail out to one side: nothing of it reaches the steps before and after)
    const skin = Hue('3f5f7c', 0.22), T = (g, mat) => P(g.rotateY(Math.PI / 2 * (c.id % 2 ? 1 : -1)), mat), g = new THREE.SphereGeometry(1, 28, 16).scale(1.9, 2.2, 2.55).translate(0, top - 1.16, 0), p = g.attributes.position;
    // (as broad on top as what one stands on, then steeply down into the water)
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > top - 0.03) p.setY(i, top - 0.03 + (y - top + 0.03) * 0.03); }
    g.computeVertexNormals();
    T(g, skin);
    T(new THREE.TorusGeometry(0.3, 0.1, 7, 16).rotateX(Math.PI / 2).translate(0, top + 0.0, 0.25), Hue('2c4760', 0.25)); T(new THREE.CircleGeometry(0.27, 14).rotateX(-Math.PI / 2).translate(0, top + 0.012, 0.25), Hue('16242f', 0.5));
    // eyes, a white chin, a fin on each side, and behind it the tail that stands out of the water
    for (const sx of [-1, 1]) {
      T(new THREE.SphereGeometry(0.17, 10, 8).translate(sx * 1.3, top - 0.55, 1.72), Hue('f2f4f2', 0.3)); T(new THREE.SphereGeometry(0.1, 9, 7).translate(sx * 1.4, top - 0.54, 1.8), Hue('0c1014', 0.1));
      // (a fluke: swept back, its tip up, turned to be seen)
      T(new THREE.SphereGeometry(1, 14, 7).scale(0.95, 0.12, 0.42).translate(sx * 0.72, 0, 0).rotateZ(sx * 0.28).rotateY(sx * 0.42).rotateX(-0.75).translate(0, top + 0.3, -4.7), skin);
    }
    const tail = new THREE.CylinderGeometry(0.2, 0.62, 2.6, 12, 4), q = tail.attributes.position;
    for (let i = 0; i < q.count; i++) { const t = q.getY(i) / 2.6 + 0.5; q.setZ(i, q.getZ(i) * (1 + 0.2 * (1 - t)) - 0.9 * t * t); q.setX(i, q.getX(i) * (1 - 0.35 * t)); }
    tail.computeVertexNormals();
    T(tail.translate(0, top - 1.05, -3.75), skin);
  } else if (zone === GORGE) {
    P(boulder(Math.hypot(hx, hz) * 0.93, top, bottom, seed, { rough: 0.12, foot: 0.4 }), 'rock::9a8a7a');
    for (let k = 0; k < 9; k++) { const a = (k * TAU) / 9; P(place(boulder(0.2, 0.1, -0.2, seed + k, { rough: 0.2, seg: 8 }), Math.cos(a) * 0.62, top, Math.sin(a) * 0.62), 'rock::d8b48c'); }
    P(new THREE.CircleGeometry(0.55, 18).rotateX(-Math.PI / 2).translate(0, top + 0.035, 0), 'pool');
  } else if (zone === ROCKS) {
    // a goat stands behind a slab and butts (drawn by the world: it moves)
    P(place(rockBlock(hx * 2, 0.4, hz * 2, seed, 0.06), 0, top - 0.2, 0), 'rock::bcb4a6');
    P(place(boulder(0.95, 0, bottom - (top - 0.34), seed, { rough: 0.16, foot: 0.5 }), 0, top - 0.34, 0), 'rock::9e968a');
    P(place(boulder(0.8, 0, bottom - top, seed + 3, { rough: 0.16, foot: 0.4 }), -hx - 0.75, top - 0.02, 0), 'rock::a49c90');
    B(0.12, 0.012, 0.9, -0.2, top + 0.006, 0.1, Hue('f4c63c', 0.7), 0.6); B(0.12, 0.012, 0.9, 0.2, top + 0.006, 0.1, Hue('f4c63c', 0.7), -0.6);
  } else if (zone === CLOUDS) {
    for (const g of cloudGeo(Math.min(hx, hz) * 1.12, top - 0.02, 0.9, seed)) P(g, 'cloud');
    for (const q of [0.95, 0.66, 0.36]) P(new THREE.TorusGeometry(q, 0.05, 5, 22, 5.2).rotateX(Math.PI / 2).rotateY(q * 7).translate(0, top + 0.01, 0), Hue('9fc4e8', 0.4));
  } else {
    // a snow cannon
    P(place(cylinder(1.12, 0.5, 0.05, [1, 1], 22), 0, top - 0.27, 0), Hue('f4b52c', 0.4)); P(new THREE.TorusGeometry(1.1, 0.09, 6, 24).rotateX(Math.PI / 2).translate(0, top - 0.05, 0), Hue('2a323c', 0.5));
    Y(1.02, 0.03, 0, top - 0.01, 0, 'snow', 22); for (let k = 0; k < 6; k++) B(0.1, 0.014, 0.95, Math.sin((k * TAU) / 6) * 0.5, top + 0.006, Math.cos((k * TAU) / 6) * 0.5, Hue('2a323c', 0.5), (k * TAU) / 6);
    Y(0.6, 0.5, 0, top - 0.75, 0, Hue('2a323c', 0.5), 14, 0.4); P(boulder(1.15, top - 0.9, bottom, seed, { rough: 0.14, foot: 0.3, tile: [2, 2] }), 'snow');
  }
  void R; void h;
}

// ------------------------------------------------------------------ what stands still beside a step that moves
/** things of their own for the moving steps: { type: 'stand', of } */
export function standsFor(level) {
  const out = [], of = (c, x, z, extra = {}) => out.push({ id: 100000 + c.id, type: 'stand', of: c, kind: 'static', render: true, dynamic: false, shape: 'box', hx: 1, hy: 1, hz: 1, x, y: c.kind === 'mover' ? c.ay : c.y, z, yaw: c.yaw || 0, zone: c.zone, s: c.s, foot: c.foot, ...extra });
  for (const c of level.dynamic) {
    if (['rotten', 'scree', 'cornice', 'whirl', 'swinglog'].includes(c.type)) of(c, c.ax !== undefined && c.type === 'swinglog' ? c.ax : c.x, c.az !== undefined && c.type === 'swinglog' ? c.az : c.z);
    else if (c.type === 'sled') of(c, (c.ax + c.bx) / 2, (c.az + c.bz) / 2);
    else if (c.type === 'ferry' && (c.zone === ROCKS || c.zone === SNOW)) of(c, (c.ax + c.bx) / 2, (c.az + c.bz) / 2, { y: (c.ay + c.by) / 2 });
  }
  // what the ropes hang from and the cables are tied to, the posts of the bridges
  const C = level.course, towers = level.features.towers;
  const own = (type, x, y, z, ux, uz, zone, extra) => {
    const pr = C.project(x, z), foot = zone === CLOUDS ? undefined : Math.min(C.near(pr.s, pr.d, x, z) - 0.7, y - 1);
    of({ id: 5000 + out.length, type, zone, x, y, z, yaw: Math.atan2(ux, uz), s: pr.s, foot, ...extra }, x, z);
  };
  for (const r of level.ropes) own('rope', r.x, r.y, r.z, r.ux, r.uz, r.zone, { C });
  for (const z of level.zips) {
    if (!towers.some((t) => Math.hypot(t.x - z.ax, t.z - z.az) < t.r + 1.6)) own('mast', z.ax - z.ux * 0.8, z.ay + 0.5, z.az - z.uz * 0.8, z.ux, z.uz, z.zone, { C, wide: 2.6 });
    own('mast', z.bx + z.ux * 0.8, z.by + 0.5, z.bz + z.uz * 0.8, z.ux, z.uz, z.zone, { C, wide: 2.1 });
  }
  for (const b of level.bridges) if (!b.arch) for (const q of [0, 1]) own('posts', q ? b.ex : b.sx, q ? b.t1 : b.t0, q ? b.ez : b.sz, b.dir.x * (q ? 1 : -1), b.dir.z * (q ? 1 : -1), b.zone, { C });
  return out;
}
function standParts() {
  return (s, lib) => {
    const parts = [], c = s.of, P = (geo, mat) => parts.push({ geo, mat }), seed = c.id * 1.37 + 0.5;
    const R = (x0, y0, z0, x1, y1, z1, r, mat, seg = 6) => P(rod(V(x0, y0, z0), V(x1, y1, z1), r, seg), mat);
    const foot = (c.foot !== undefined ? c.foot : c.y - 3) - s.y, under = -c.hy - 0.06;
    if (c.type === 'rotten') P(projectUV(clean(new THREE.CylinderGeometry(c.r * 0.46, c.r * 0.7, under - foot, 10)), lib.tile('bark')).translate(0, (under + foot) / 2, 0), 'bark::7a6a50');
    else if (c.type === 'scree' || c.type === 'cornice') P(boulder((c.r || Math.min(c.hx, c.hz)) * 0.66, under + 0.03, foot, seed, { rough: 0.16, foot: 0.4 }), c.type === 'scree' ? 'rock::9e968a' : 'rock::8e94a0');
    else if (c.type === 'whirl') { P(place(cylinder(0.17, under - foot, 0.02, [2, 2], 10), 0, (under + foot) / 2, 0), 'iron'); P(boulder(0.85, foot + 1.3, foot, seed, { rough: 0.16, foot: 0.4 }), 'rock::9a9084'); }
    else if (c.type === 'swinglog') {
      // two gates the log swings between
      const X = c.swayA + c.hx + 0.5, y = c.hy + 3.55;
      for (const z of [-0.8 * c.hz, 0.8 * c.hz]) {
        for (const sx of [-1, 1]) { R(sx * (X + 0.12), foot, z, sx * X, y + 0.3, z, 0.13, 'bark::8c7a66', 7); R(sx * X, y - 0.9, z, sx * (X - 0.75), y, z, 0.07, 'bark::8c7a66'); }
        R(-X - 0.35, y, z, X + 0.35, y, z, 0.1, 'bark::a08a6c', 7);
      }
    } else if (c.type === 'sled') {
      const L = Math.hypot(c.bx - c.ax, c.bz - c.az) / 2 + c.hz + 0.3, y = -c.hy - 0.24;
      P(place(rockBlock(c.hx * 2 + 0.7, y - foot, L * 2, seed, 0.12), 0, (y + foot) / 2, 0), 'snow');
    } else if (c.type === 'rope' || c.type === 'mast') {
      if (c.zone === CLOUDS) {
        // (over the clouds a small balloon holds it)
        const ty = c.type === 'rope' ? 1.7 : 1.4, rb = 1.45, tint = GAY[c.id % 8];
        R(0, -0.3, 0, 0, ty - 0.1, 0, 0.03, 'rope', 5);
        for (let k = 0; k < 8; k++) {
          const pts = [], m = 9;
          for (let i = 0; i <= m; i++) { const t = i / m, a = t * Math.PI * 0.94; pts.push(new THREE.Vector2(Math.max(0.01, rb * Math.sin(a) * (1 - 0.22 * t * t * t)), ty + rb * 1.14 * (1 + Math.cos(a)) - 0.12)); }
          P(new THREE.LatheGeometry(pts.reverse(), 2, (k * TAU) / 8, TAU / 8), hue(lib, k % 2 ? PALE : tint, 0.75));
        }
      } else {
        // a gate of two poles and a beam
        const X = c.type === 'rope' ? 3.1 : c.wide, wood = c.zone === GORGE || c.zone === ROCKS ? 'wood::a08058' : c.zone === SEA || c.zone === BEACH ? 'wood::e0cda8' : 'bark::8c7a66', y = 0.02;
        const g = (sx) => { const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw), x = s.x + cs * sx * (X + 0.3), z = s.z - sn * sx * (X + 0.3), pr = c.C.project(x, z); return c.C.near(pr.s, pr.d, x, z) - 0.7 - s.y; };
        for (const sx of [-1, 1]) { R(sx * (X + 0.3), g(sx), 0, sx * X, y + 0.35, 0, 0.15, wood, 8); R(sx * X, y - 1.1, 0, sx * (X - 0.95), y, 0, 0.08, wood, 5); P(new THREE.SphereGeometry(0.17, 8, 6).translate(sx * X, y + 0.38, 0), hue(lib, GAY[(c.id + sx) & 7], 0.6)); }
        R(-X - 0.35, y, 0, X + 0.35, y, 0, 0.12, wood, 8);
        P(new THREE.TorusGeometry(0.17, 0.05, 6, 12).translate(0, y, 0), 'rope');
        if (c.zone <= BEACH) for (let k = 0; k < 9; k++) P(place(new THREE.ConeGeometry(0.11, 0.26, 3, 1).scale(1, -1, 0.25), -X + 0.35 + ((X * 2 - 0.7) * (k + 0.5)) / 9, y - 0.26, 0), hue(lib, GAY[(k + c.id) % 8], 0.7));
      }
    } else if (c.type === 'posts') {
      const cl = c.zone === CLOUDS, wood = cl ? 'gold' : 'bark::8c7a66';
      for (const sx of [-1, 1]) { R(sx * 0.78, cl ? -0.6 : -1.2, 0.1, sx * 0.72, 1.12, 0.1, 0.085, wood, 7); P(new THREE.SphereGeometry(0.11, 8, 6).translate(sx * 0.72, 1.16, 0.1), hue(lib, GAY[c.id % 8], 0.6)); R(sx * 0.72, 1.0, 0.1, sx * 0.67, 0.93, -0.35, 0.022, 'rope', 4); }
    } else if (c.type === 'ferry') {
      // the cable from pylon to pylon
      const L = Math.hypot(c.bx - c.ax, c.bz - c.az) / 2 + 2.6, dy = ((c.by - c.ay) / 2) * (L / (L - 2.6)), y = c.hy + 4.0 + 0.27, mat = hue(lib, '5a646c', 0.45, 0.6), deep = c.foot !== undefined ? foot : -9;
      R(0, y - dy, -L, 0, y + dy, L, 0.035, mat, 5);
      for (const q of [-1, 1]) {
        const yy = y + q * dy, z = q * L;
        // (the pylon stands to the side, its arm out over the cable)
        R(q * 2.35, deep - 6, z, q * 2.35, yy + 0.6, z, 0.2, mat, 9); R(q * 2.35, yy + 0.35, z, -q * 0.5, yy + 0.35, z, 0.11, mat, 6); R(q * 2.35, yy - 1.2, z, q * 0.6, yy + 0.3, z, 0.07, mat, 5);
        P(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12).rotateZ(Math.PI / 2).translate(0, yy + 0.18, z), hue(lib, 'c8402f', 0.5));
      }
    }
    return parts;
  };
}
