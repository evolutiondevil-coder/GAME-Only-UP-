// Realistic look for every platform. Each zone has its own construction style.
// Static platforms are merged per (zone, material) into a handful of meshes;
// moving ones get their own group that follows the collider every frame.
import * as THREE from 'three';
import { castAsOne } from './sunShadow.js';
import { box, cylinder, iBeam, merge, mergeTinted, place } from './geometry.js';
import { CRANE } from '../towerCranes.js';

export const PAINT = {
  yellow: 'd29a00', red: '7a2414', blue: '2b5a86', white: 'd6d6d0', grey: '5e656c', dark: '2a2d31', orange: 'c4561a',
};
const CONTAINERS = ['9c2a1c', '1d4c82', '2c6838', 'c06a18', '6b6f73', '83204a', 'b49c34', '1e6c74'];

// Platforms get a soft rim light so their outline reads against any background.
export const RIM = { color: { value: new THREE.Color(1, 0.95, 0.85) }, strength: { value: 0.45 } };

// Rooms behind the windows of the facades: x the share of them with a light on
// (by the hour of the day), y the daylight that falls in
export const ROOMS = { value: new THREE.Vector2(0.2, 0.3) };
// each facade's windows: rooms in one repeat of the texture, and their size in metres
const BAYS = { glassFacade: [3, 1, 2.0, 3.6], brickFacade: [2, 1, 2.5, 3.2], panelFacade: [2, 1, 3.0, 2.9] };
/**
 * Glass with a room behind it: where the ray from the eye goes in at a window
 * it is followed to the back, a side, the ceiling or the floor of a box as big
 * as the bay. No geometry and no texture, only for the pixels of the glass.
 * tint: 0..1, how much the glass itself mirrors
 */
export function facadeRooms(sh, base, { mask = 'sampledDiffuseColor.a', uv = 'vMapUv' } = {}) {
  const [nu, nv, w, h] = BAYS[base], curtain = base !== 'glassFacade';
  sh.uniforms.uRooms = ROOMS;
  sh.fragmentShader = `uniform vec2 uRooms;
float rh(vec2 p) { p = fract(p * vec2(0.3183, 0.3678) + 0.1); p += dot(p, p.yx + 19.19) * 1.7; return fract((p.x + p.y) * p.x * 43.7); }
` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float glassK = ${mask};
  if (glassK > 0.03) {
    vec2 cell = ${uv} * vec2(${nu.toFixed(1)}, ${nv.toFixed(1)}), id = floor(cell), f = fract(cell);
    vec3 ray = -normalize(vViewPosition);
    vec3 d = vec3(dot(ray, normalize(tbn[0])), dot(ray, normalize(tbn[1])), max(0.05, -dot(ray, nonPerturbedNormal)));
    vec3 size = vec3(${w.toFixed(2)}, ${h.toFixed(2)}, 3.4), p = vec3(f * size.xy, 0.0);
    float r0 = rh(id + 0.5), r1 = rh(id.yx + 7.3), r2 = rh(id + 21.7), lit = step(1.0 - uRooms.x, r0);
    vec3 ta = (mix(vec3(0.0), size, step(0.0, d)) - p) / (d + sign(d) * 1e-4);
    float t = min(ta.x, min(ta.y, ta.z));
    vec3 q = p + d * t;
    // walls, a floor, a ceiling with a lamp in it; things standing against the back
    vec3 wall = mix(vec3(0.62, 0.55, 0.45), mix(vec3(0.42, 0.52, 0.55), vec3(0.62, 0.40, 0.32), step(0.6, r1)), step(0.45, r1)), col = wall;
    if (t == ta.y) col = d.y > 0.0 ? vec3(0.7) + vec3(2.2) * lit * smoothstep(0.5, 0.35, length(q.xz - vec2(size.x * 0.5, 1.5))) : vec3(0.26, 0.17, 0.11);
    else if (t == ta.z) {
      float px = q.x / size.x, top = 0.9 + 1.1 * step(0.5, r2);
      col = mix(col, vec3(0.16, 0.11, 0.08), step(abs(px - 0.25 - 0.5 * r1), 0.17) * step(q.y, top));                               // a cupboard
      col = mix(col, mix(vec3(0.7, 0.6, 0.35), vec3(0.2, 0.35, 0.5), r2), step(abs(px - 0.75 + 0.5 * r1), 0.1) * step(abs(q.y - 1.75), 0.24));   // a picture
    }
    float deep = 1.0 - 0.75 * clamp(q.z / size.z, 0.0, 1.0);
    vec3 lamp = mix(vec3(1.0, 0.74, 0.42), vec3(0.85, 0.92, 1.0), step(0.72, r2));
    vec3 room = col * (lit * lamp * (0.85 + 0.5 * r1) * (0.55 + 0.45 * q.y / size.y) + uRooms.y * deep * 0.55);
    // curtains at the sides, or a blind let down part of the way
    ${curtain ? `float cw = 0.1 + 0.16 * r2 * step(0.35, r1), cx = min(f.x, 1.0 - f.x) - ${(base === 'brickFacade' ? 0.29 : 0.23).toFixed(2)};
    float cur = step(cx, cw) * step(0.25, r2), fold = 0.72 + 0.28 * sin(f.x * 150.0 + r0 * 9.0);` : `float down = 0.98 - 0.6 * r2 * step(0.55, r1);
    float cur = step(down, f.y), fold = 0.72 + 0.28 * sin(f.y * 260.0);`}
    vec3 cloth = mix(vec3(0.72, 0.68, 0.6), mix(vec3(0.55, 0.28, 0.22), vec3(0.3, 0.42, 0.5), step(0.5, r0)), step(${curtain ? '0.6' : '2.0'}, r2));
    room = mix(room, cloth * fold * (uRooms.y * 0.85 + lit * lamp * 0.5), cur);
    totalEmissiveRadiance += room * glassK;
    // the pane over it mirrors the sky, more of it at a flat angle
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${base === 'glassFacade' ? '0.30, 0.34, 0.37' : '0.13, 0.145, 0.155'}), glassK);
    metalnessFactor = mix(metalnessFactor, 1.0, glassK);
    roughnessFactor = mix(roughnessFactor, 0.045, glassK);
    normal = normalize(mix(normal, nonPerturbedNormal + (vec3(rh(id + 3.1), rh(id + 4.7), rh(id + 6.2)) - 0.5) * 0.02, glassK));
  }`);
}

// a faint light round the edges of what can be stood on
function rimGlow(sh, fs) {
  sh.uniforms.uRimColor = RIM.color;
  sh.uniforms.uRim = RIM.strength;
  return 'uniform vec3 uRimColor;\nuniform float uRim;\n' + fs.replace('#include <opaque_fragment>',
    'float rimF = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);\n' +
    'outgoingLight += uRimColor * uRim * rimF * rimF * rimF * (0.35 + 0.65 * diffuseColor.rgb / max(0.05, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));\n' +
    '#include <opaque_fragment>');
}

// Material keys: "base", "base:paint" (tint through the paint mask) and
// "base:paint:mul" / "base::mul" (whole albedo multiplied by a colour).
// "gold" is a polished brass trim.
export class MaterialLib {
  constructor(sets) {
    this.sets = sets; this.cache = new Map();
    this.own = new Set();            // the materials made here (the others are registered by the maps)
    this.keep = new Set(['rope', 'ropeOld', 'vine', 'chain', 'liana', 'asphalt']);   // never shared: found by their material, or changed by a map
    this.trimOn = { value: 0 };      // glowing edges (setContrast)
  }
  tile(key) { const b = key.split(':')[0]; return (this.sets[b] || this.sets.painted).tile; }
  get(key, rim = false) {
    const ck = key + (rim ? '#rim' : '');
    if (this.cache.has(ck)) return this.cache.get(ck);
    const [base, tint, mul, rough] = key.split(':');
    let m;
    if (base === 'gold') {
      m = new THREE.MeshStandardMaterial({ color: 0xd8a441, metalness: 1, roughness: 0.28, normalMap: this.sets.painted.normalMap });
    } else {
      const set = this.sets[base];
      m = new THREE.MeshStandardMaterial({
        map: set.map, normalMap: set.normalMap, roughnessMap: set.ormMap, metalnessMap: set.ormMap,
        roughness: 1, metalness: 1,
      });
      if (mul) m.color.set('#' + mul);
      if (rough) m.roughness = +rough;   // "base:tint:mul:0.45": glossier (wet)
    }
    const paint = tint ? new THREE.Color('#' + tint) : null;
    m.onBeforeCompile = (sh) => {
      let fs = sh.fragmentShader;
      if (base !== 'gold') {
        if (paint) sh.uniforms.uPaint = { value: paint };
        fs = (paint ? 'uniform vec3 uPaint;\n' : '') + fs.replace('#include <map_fragment>',
          '#include <map_fragment>\n' + (paint ? 'diffuseColor.rgb *= mix(vec3(1.0), uPaint, sampledDiffuseColor.a);\n' : '') + 'diffuseColor.a = 1.0;');
      }
      if (rim) fs = rimGlow(sh, fs);
      sh.fragmentShader = fs;
      if (BAYS[base]) facadeRooms(sh, base);
    };
    m.customProgramCacheKey = () => (base === 'gold' ? 'gold' : paint ? 'real-paint' : 'real-plain') + (rim ? '-rim' : '') + (BAYS[base] ? '-' + base : '');
    this.cache.set(ck, m);
    this.own.add(m);
    return m;
  }

  // Fewer draw calls. Materials that differ only in their colours can be drawn
  // together, with the colours kept at the corners of each piece: all painted
  // things in one go whatever their paint, all bare metals and glass, all lamps.
  // null: this one stays on its own. Otherwise the common material and what is
  // written at the corners: tint (the paint; its a: how much) and mul (what the
  // texture is multiplied by; its a: an edge that can glow).
  shared(key, rim = false) {
    if (this.keep.has(key)) return null;
    const m = this.cache.get(key + (rim ? '#rim' : '')), [base, tint, mul, rough] = key.split(':');
    const hex = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    if (m && !this.own.has(m)) {
      if (m.transparent || m.map || m.side !== THREE.FrontSide || m.alphaTest || m.vertexColors || m.polygonOffset || !m.toneMapped || !m.fog || m.wireframe || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return null;
      const c = hex(m.color.getHexString());
      if (m.isMeshBasicMaterial) return { id: 'flat', mat: this.common('flat', rim), tint: [...c, 255], mul: [255, 255, 255, 0] };
      if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.emissive.getHex() || m.normalMap || m.roughnessMap || m.metalnessMap || m.envMapIntensity !== 1) return null;
      return { id: 'bare', mat: this.common('bare', false), tint: [...c, 255], mul: [Math.round(m.roughness * 255), Math.round(m.metalness * 255), 0, 0] };
    }
    if (base === 'gold' || !this.sets[base]) return null;
    const id = base + '::' + (rough ? ':' + rough : '') + (rim ? '#rim' : '');
    const trim = rim && TRIMS.has(key);
    return { id, mat: this.common(id, rim, base, rough), tint: tint ? [...hex(tint), 255] : trim ? [255, 180, 0, 0] : [0, 0, 0, 0], mul: [...(mul ? hex(mul) : [255, 255, 255]), trim ? 255 : 0] };
  }
  common(id, rim, base, rough) {
    const ck = 'common|' + id;
    if (this.cache.has(ck)) return this.cache.get(ck);
    const flat = id === 'flat', bare = id === 'bare', set = this.sets[base];
    const m = flat ? new THREE.MeshBasicMaterial() : bare ? new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 })
      : new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.ormMap, metalnessMap: set.ormMap, roughness: rough ? +rough : 1, metalness: 1 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = `attribute vec4 aTint, aMul;
varying vec4 vTint, vMul;
vec3 toLin(vec3 c) { return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, step(c, vec3(0.04045))); }
` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vTint = vec4(toLin(aTint.rgb), aTint.a); vMul = ${bare ? 'aMul' : 'vec4(toLin(aMul.rgb), aMul.a)'};`);
      let fs = 'varying vec4 vTint, vMul;\n' + sh.fragmentShader;
      if (flat || bare) fs = fs.replace('#include <map_fragment>', 'diffuseColor.rgb = vTint.rgb;');
      if (bare) fs = fs.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMul.r;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMul.g;');
      if (set) {
        sh.uniforms.uTrimOn = this.trimOn;
        fs = 'uniform float uTrimOn;\n' + fs.replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb *= vMul.rgb * mix(vec3(1.0), vTint.rgb, sampledDiffuseColor.a * vTint.a);
  diffuseColor.a = 1.0;`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += vTint.rgb * sampledDiffuseColor.rgb * (vMul.a * uTrimOn);`);
      }
      if (rim && set) fs = rimGlow(sh, fs);
      sh.fragmentShader = fs;
      if (BAYS[base]) facadeRooms(sh, base);
    };
    m.customProgramCacheKey = () => (flat || bare ? 'common-' + id : 'common' + (rim ? '-rim' : '') + (BAYS[base] ? '-' + base : ''));
    this.cache.set(ck, m);
    return m;
  }
  /** pieces by material key (Map: key -> geometries) as the fewest meshes: [{ geo, mat }] */
  batch(byKey, rim = false) {
    const groups = new Map(), out = [];
    for (const [key, geos] of byKey) {
      const s = this.shared(key, rim), id = s ? s.id : key;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push({ key, geos, s });
    }
    for (const list of groups.values()) {
      if (list.length === 1) { const geo = merge(list[0].geos); if (geo) out.push({ geo, mat: this.get(list[0].key, rim) }); }
      else out.push({ geo: mergeTinted(list.flatMap(({ geos, s }) => geos.map((geo) => ({ geo, tint: s.tint, mul: s.mul })))), mat: list[0].s.mat });
    }
    return out;
  }
}
const TRIMS = new Set(['hazard', 'painted:' + PAINT.yellow, 'painted:' + PAINT.orange, 'painted:b8321c']);

// thin cylinder between two points
const UP = new THREE.Vector3(0, 1, 0);
export function rod(a, b, r, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

const rnd = (id, k) => { const x = Math.sin(id * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// Build the parts of one platform in its local frame (centre at origin, yaw 0).
export function platformParts(c, lib) {
  const parts = [];
  const ou = rnd(c.id, 1), ov = rnd(c.id, 2);
  const H = c.hy * 2, top = c.hy;
  const B = (key, w, h, d, bevel, x = 0, y = 0, z = 0, yaw = 0) =>
    parts.push({ geo: place(box(w, h, d, bevel, lib.tile(key), ou, ov), x, y, z, yaw), mat: key });
  const C = (key, r, h, bevel, x = 0, y = 0, z = 0, seg = 32) =>
    parts.push({ geo: place(cylinder(r, h, bevel, lib.tile(key), seg, ou, ov), x, y, z), mat: key });
  const snowCap = (w, d, round) => {
    if (round) C('snow', c.r + 0.012, 0.1, 0.045, 0, top - 0.05, 0);
    else B('snow', w + 0.02, 0.1, d + 0.02, 0.045, 0, top - 0.05, 0);
  };
  const w = c.hx * 2, d = c.hz * 2, r = c.r, z = c.zone;
  const type = c.type || 'pad';

  // contrasting trim along the top edge of every surface you can stand on
  const TRIM = ['hazard', 'painted:' + PAINT.yellow, 'painted:' + PAINT.orange, 'gold', 'painted:b8321c'][z];
  const trimBox = (w2, d2, y0 = top) => {
    const t = 0.1, h = 0.075, y = y0 - h / 2 + 0.028; // clearly above the top: no flicker from afar
    w2 += 0.01; d2 += 0.01; // 5 mm proud of the sides below it: never in one plane with them
    B(TRIM, w2, h, t, 0.012, 0, y, d2 / 2 - t / 2);
    B(TRIM, w2, h, t, 0.012, 0, y, -d2 / 2 + t / 2);
    B(TRIM, t, h, d2 - 2 * t, 0.012, w2 / 2 - t / 2, y, 0);
    B(TRIM, t, h, d2 - 2 * t, 0.012, -w2 / 2 + t / 2, y, 0);
  };
  const trimRing = (rr, y0 = top) => {
    const ring = new THREE.TorusGeometry(rr - 0.05, 0.05, 6, Math.max(24, Math.round(rr * 22))).rotateX(Math.PI / 2).scale(1, 0.7, 1).translate(0, y0 - 0.01, 0);
    parts.push({ geo: ring, mat: TRIM });
  };
  const DARKSTONE = 'stone::6d6258', SLATE = 'marble::40504a', ICE = 'ice::c4dcf4', DARKSIDE = 'painted:2a2d31:5a5a5a';

  switch (type) {
    case 'pad':
      if (z === 0) { B('wood', w, 0.12, d, 0.02, 0, top - 0.06); B(DARKSIDE, w - 0.06, H - 0.12, d - 0.06, 0.03, 0, -0.06); trimBox(w, d); }
      else if (z === 1) { B('wood', w, 0.1, d, 0.02, 0, top - 0.05); B('painted:' + PAINT.yellow, w - 0.08, H - 0.1, d - 0.08, 0.03, 0, -0.05); trimBox(w, d); }
      else if (z === 2) { B('diamond', w, 0.08, d, 0.012, 0, top - 0.04); B('painted:' + PAINT.blue, w - 0.04, H - 0.08, d - 0.04, 0.02, 0, -0.04); trimBox(w, d); }
      else if (z === 3) { B(DARKSTONE, w, H, d, 0.08); trimBox(w, d); }
      else { B(ICE, w, H - 0.08, d, 0.06, 0, -0.04); snowCap(w, d, false); trimBox(w + 0.02, d + 0.02, top + 0.005); }
      break;
    case 'disc':
      if (z === 0) { C('wood', r, 0.1, 0.02, 0, top - 0.05); C(DARKSIDE, r * 0.42, H - 0.2, 0.01); C('wood', r, 0.1, 0.02, 0, -top + 0.05); trimRing(r); }
      else if (z === 1) { C('painted:' + PAINT.orange, r, H, 0.05); trimRing(r); }
      else if (z === 2) { C('painted:' + PAINT.orange, r, H, 0.04); trimRing(r); }
      else if (z === 3) { C(SLATE, r, H, 0.05); trimRing(r); }
      else { C(ICE, r, H - 0.08, 0.05, 0, -0.04); snowCap(0, 0, true); trimRing(r + 0.012, top + 0.005); }
      break;
    case 'beam':
      if (z === 0) { B('wood', w, H, d, 0.03); trimBox(w, d); }
      else if (z === 1) parts.push({ geo: iBeam(w, H, d, 0.055, lib.tile('painted')), mat: 'painted:' + PAINT.yellow });
      else if (z === 2) parts.push({ geo: iBeam(w, H, d, 0.055, lib.tile('painted')), mat: 'painted:' + PAINT.red });
      else if (z === 3) { B(DARKSTONE, w, H, d, 0.04); trimBox(w, d); }
      else { parts.push({ geo: place(iBeam(w, H - 0.08, d, 0.05, lib.tile('painted')), 0, -0.04, 0), mat: 'painted:' + PAINT.white }); snowCap(w, d, false); trimBox(w + 0.02, d + 0.02, top + 0.005); }
      break;
    case 'pole':
      if (z === 3) { C(SLATE, r * 0.78, H - 0.22, 0.02, 0, -0.11, 0, 20); C(DARKSTONE, r, 0.22, 0.04, 0, top - 0.11); trimRing(r); }
      else if (z >= 4) { C(ICE, r, H - 0.08, 0.04, 0, -0.04); snowCap(0, 0, true); trimRing(r + 0.012, top + 0.005); }
      else { C('painted:' + PAINT.blue, r * 0.8, H - 0.12, 0.02, 0, -0.06, 0, 24); C('diamond', r, 0.12, 0.02, 0, top - 0.06); trimRing(r); }
      break;
    case 'checkpoint':
      if (z === 0) { C('wood', r, 0.12, 0.02, 0, top - 0.06); C(DARKSIDE, r - 0.04, H - 0.12, 0.03, 0, -0.06); trimRing(r); }
      else if (z === 1) { C('concrete', r, H, 0.05); trimRing(r); }
      else if (z === 2) { C('diamond', r, 0.08, 0.012, 0, top - 0.04); C('hazard', r - 0.02, H - 0.08, 0.01, 0, -0.04); }
      else if (z === 3) { C(SLATE, r, H, 0.05); trimRing(r); }
      else { C(DARKSTONE, r, H - 0.1, 0.05, 0, -0.05); snowCap(0, 0, true); trimRing(r + 0.012, top + 0.005); }
      break;
    case 'goal':
      C(DARKSTONE, r, H - 0.12, 0.08, 0, -0.06, 0, 48); C('snow', r + 0.02, 0.14, 0.06, 0, top - 0.07, 0, 48); trimRing(r + 0.02, top + 0.005);
      break;
    case 'mover': {
      const k = 'painted:' + PAINT.dark, steel = 'painted:' + PAINT.grey, yellow = 'painted:' + PAINT.yellow, col = CONTAINERS[c.id % CONTAINERS.length];
      const corners = (s) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) B(k, 0.18, 0.14, 0.18, 0.02, sx * (c.hx - 0.08), s * (top - 0.06), sz * (c.hz - 0.08)); };
      if (c.rig === 'rail') {
        // a low wagon: a half container, crates, or slabs of concrete on battens
        const load = Math.floor(rnd(c.id, 5) * 3), y0 = -top + 0.16;
        B(k, w - 0.1, 0.16, d - 0.1, 0.02, 0, -top + 0.08, 0);
        if (load === 0) { B('corrugated:' + col, w, H - 0.16, d, 0.03, 0, 0.08); corners(1); }
        else if (load === 1) {
          for (const sz of [-1, 1]) B('wood', w - 0.06, H - 0.28, d / 2 - 0.06, 0.02, 0, 0.02, sz * d / 4);
          for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) B(k, 0.07, H - 0.3, 0.12, 0.01, sx * (c.hx - 0.045), 0.02, sz * (c.hz - 0.1));
          B('wood', w, 0.12, d, 0.02, 0, top - 0.06); trimBox(w, d);
        } else {
          const n = 3, t = (H - 0.16 - 0.1 * (n - 1)) / n;
          for (let i = 0; i < n; i++) {
            const y = y0 + i * (t + 0.1);
            B('concrete', w - (i === n - 1 ? 0 : 0.06), t, d - (i === n - 1 ? 0 : 0.06), 0.03, 0, y + t / 2);
            if (i) for (const sz of [-0.62, 0.62]) B('wood', w - 0.12, 0.12, 0.14, 0.01, 0, y - 0.05, sz * c.hz);
          }
          trimBox(w, d);
        }
        // its wheels, and the plates that hold it on the rail
        for (const sz of [-1, 1]) {
          parts.push({ geo: place(cylinder(CRANE.RAIL / 2, 0.44, 0.01, lib.tile(steel), 16), 0, -top - CRANE.RAIL / 2, sz * (c.hz - 0.5), 0, 0, Math.PI / 2), mat: steel });
          for (const sx of [-1, 1]) B(k, 0.06, 0.42, 0.34, 0.01, sx * 0.31, -top - 0.13, sz * (c.hz - 0.5));
        }
        break;
      }
      B('corrugated:' + col, w, H, d, 0.03);
      corners(1); corners(-1);
      for (const sx of [-0.7, -0.25, 0.25, 0.7]) C(k, 0.025, H * 0.88, 0.005, sx * c.hx, 0, c.hz + 0.02, 8);
      // the ropes straight up from its corners to a frame over the highest jump;
      // from there to the hook, and up to the trolley under the jib
      const X = c.hx - 0.1, Z = c.hz - 0.1, f = top + CRANE.FRAME, hook = top + CRANE.HOOK, V = (x, y, z) => new THREE.Vector3(x, y, z);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          parts.push({ geo: rod(V(sx * X, top - 0.02, sz * Z), V(sx * X, f + 0.05, sz * Z), 0.016), mat: steel });
          parts.push({ geo: rod(V(sx * X, f + 0.12, sz * Z), V(0, hook - 0.15, 0), 0.016), mat: steel });
          B(k, 0.09, 0.16, 0.09, 0.01, sx * X, top + 0.08, sz * Z);
        }
        B(yellow, 0.14, 0.16, 2 * Z + 0.14, 0.02, sx * X, f + 0.08);
        B(yellow, 2 * X - 0.12, 0.15, 0.13, 0.02, 0, f + 0.08, sx * Z);
      }
      B(yellow, 0.34, 0.44, 0.24, 0.04, 0, hook);
      parts.push({ geo: rod(V(0, hook + 0.2, 0), V(0, top + CRANE.JIB - 0.2, 0), 0.022), mat: steel });
      C(k, 0.44, 0.26, 0.03, 0, top + CRANE.JIB - 0.12, 0, 20);
      break;
    }
    case 'jib': {
      // the jib of a crane, along z from the tower out; the tower's axis is at z = -rc
      const yellow = 'painted:' + PAINT.yellow, white = 'painted:' + PAINT.white, grey = 'painted:' + PAINT.grey, k = 'painted:' + PAINT.dark, ax = -c.rc;
      const X = 0.36, y0 = -c.hy + 0.05, y1 = c.hy - 0.06, z0 = -c.hz, z1 = c.hz - 0.1, n = Math.round((z1 - z0) / 1.45), dz = (z1 - z0) / n, V = (x, y, z) => new THREE.Vector3(x, y, z), R = (a, b, q) => parts.push({ geo: rod(a, b, q, 5), mat: yellow });
      for (const sx of [-1, 1]) R(V(sx * X, y0, z0), V(sx * X, y0, z1), 0.055);
      R(V(0, y1, z0), V(0, y1, z1), 0.06);
      for (let i = 0; i <= n; i++) {
        const z = z0 + i * dz;
        R(V(-X, y0, z), V(X, y0, z), 0.03);
        if (i < n) for (const sx of [-1, 1]) { R(V(sx * X, y0, z), V(0, y1, z + dz / 2), 0.03); R(V(0, y1, z + dz / 2), V(sx * X, y0, z + dz), 0.03); }
      }
      B(yellow, 0.86, c.hy * 2, 0.12, 0.02, 0, 0, z1 + 0.04);
      B('painted:b8321c', 0.2, 0.16, 0.2, 0.03, 0, c.hy + 0.06, z1 + 0.02);
      // the ring it turns on, the cab under its root, the weight on the other side
      C(yellow, 3.72, 1.3, 0.05, 0, 0, ax, 40);
      for (const s of [-1, 1]) C(grey, 3.8, 0.16, 0.03, 0, s * 0.5, ax, 40);
      B(white, 1.1, 1.2, 1.3, 0.05, 0, -c.hy - 0.6, ax + 5);
      B(k, 1.13, 0.55, 1.33, 0.03, 0, -c.hy - 0.5, ax + 5);
      for (const sx of [-1, 1]) B(yellow, 0.14, 0.3, 3.4, 0.02, sx * 0.5, 0, ax - 5.1);
      for (const q of [0, 1, 2]) B(grey, 1.3, 1.3, 0.5, 0.04, 0, -0.42, ax - 5 - q * 0.6);
      break;
    }
    case 'rail': {
      const y = 'painted:' + PAINT.yellow;
      parts.push({ geo: iBeam(w, H, d, 0.06, lib.tile('painted')), mat: y });
      for (const s of [-1, 1]) B('hazard', w + 0.02, 0.5, 0.12, 0.02, 0, top + 0.1, s * (c.hz - 0.07));
      break;
    }
    case 'mast': {
      const steel = 'painted:' + PAINT.grey, k = 'painted:' + PAINT.dark, q = c.hx - 0.04, V = (x, y, z) => new THREE.Vector3(x, y, z), P = [[-q, -q], [q, -q], [q, q], [-q, q]], n = Math.round(H / 1.2), dy = H / n;
      for (const [x, zz] of P) parts.push({ geo: rod(V(x, -top, zz), V(x, top, zz), 0.04), mat: steel });
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
        const a = P[j], b = P[(j + 1) % 4], up = (i + j) % 2, y = -top + i * dy;
        parts.push({ geo: rod(V(a[0], y + (up ? dy : 0), a[1]), V(b[0], y + (up ? 0 : dy), b[1]), 0.022, 4), mat: steel });
      }
      for (const s of [-1, 1]) B(k, w + 0.08, 0.1, d + 0.08, 0.02, 0, s * (top - 0.04));
      // the rack the lift climbs on
      B(k, 0.12, H - 0.1, 0.12, 0.01, c.side * 0.325, 0, 0);
      break;
    }
    case 'tie': {
      // a narrow gangway from the tower to a mast: it holds the mast
      const steel = 'painted:' + PAINT.grey, X = c.hx - 0.04, n = Math.max(2, Math.round(d / 1.3)), dz = d / n, V = (x, y, zz) => new THREE.Vector3(x, y, zz);
      for (const sx of [-1, 1]) {
        parts.push({ geo: rod(V(sx * X, -top + 0.04, -c.hz), V(sx * X, -top + 0.04, c.hz), 0.035), mat: steel });
        B(steel, 0.07, 0.07, d, 0.01, sx * X, top - 0.055);
        for (let i = 0; i < n; i++) parts.push({ geo: rod(V(sx * X, i % 2 ? top - 0.06 : -top + 0.04, -c.hz + i * dz), V(sx * X, i % 2 ? -top + 0.04 : top - 0.06, -c.hz + (i + 1) * dz), 0.022, 4), mat: steel });
      }
      for (let i = 0; i <= n; i++) parts.push({ geo: rod(V(-X, -top + 0.04, -c.hz + i * dz), V(X, -top + 0.04, -c.hz + i * dz), 0.022, 4), mat: steel });
      B('diamond', w - 0.16, 0.04, d, 0.005, 0, top - 0.02);
      B('painted:' + PAINT.dark, 0.8, 0.8, 0.12, 0.02, 0, 0, -c.hz + 0.16);
      break;
    }
    case 'elevator': {
      B('diamond', w, 0.08, d, 0.012, 0, top - 0.04); trimBox(w, d);
      B('hazard', w - 0.03, H - 0.08, d - 0.03, 0.01, 0, -0.04);
      // side railings (players enter along z)
      const y = 'painted:' + PAINT.yellow;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 0, 1]) C(y, 0.03, 1.0, 0.005, sx * (c.hx - 0.06), top + 0.5, sz * (c.hz - 0.06), 8);
        B(y, 0.06, 0.06, d - 0.06, 0.01, sx * (c.hx - 0.06), top + 1.0, 0);
        B(y, 0.05, 0.05, d - 0.06, 0.01, sx * (c.hx - 0.06), top + 0.5, 0);
      }
      // what it holds on to the mast's rack with
      if (c.mast) for (const sz of [-1, 1]) B('painted:' + PAINT.dark, 0.12, 0.95, 0.12, 0.01, c.mast * (c.hx + 0.05), top + 0.1, sz * 0.14);
      break;
    }
    case 'bar':
      B(DARKSTONE, w, H, d, 0.04); trimBox(w, d);
      C('stone', 0.42, 2.6, 0.05, 0, -top - 1.3, 0, 20);
      break;
    case 'spin':
      C(DARKSTONE, r, H, 0.07, 0, 0, 0, 40); trimRing(r);
      for (let i = 0; i < 4; i++) B('gold', 0.07, 0.02, r * 1.6, 0.008, 0, top + 0.002, 0, i * Math.PI / 4);
      break;
    case 'sweeper':
      C(SLATE, r, H, 0.05, 0, 0, 0, 40); trimRing(r);
      break;
    case 'arm':
      B('painted:' + PAINT.red, w, H, d, 0.04);
      break;
    case 'hub':
      C('stone', r, H, 0.04, 0, 0, 0, 20);
      break;
    case 'blink':
      B('diamond', w, 0.08, d, 0.012, 0, top - 0.04); B(DARKSIDE, w - 0.04, H - 0.08, d - 0.04, 0.02, 0, -0.04); trimBox(w, d);
      break;
    case 'crumble':
      B(ICE, w, H - 0.08, d, 0.05, 0, -0.04);
      B('snow', w + 0.02, 0.1, d + 0.02, 0.045, 0, top - 0.05);
      trimBox(w + 0.02, d + 0.02, top + 0.005);
      break;
    case 'bounce': {
      C('rubber', r - 0.06, 0.06, 0.01, 0, top - 0.03);
      C('painted:' + PAINT.blue, r, H - 0.06, 0.03, 0, -0.03);
      const ring = new THREE.TorusGeometry(r - 0.035, 0.045, 8, 32).rotateX(Math.PI / 2).translate(0, top - 0.01, 0);
      parts.push({ geo: ring, mat: 'painted:' + PAINT.yellow });
      break;
    }
    default:
      B('concrete', w, H, d, 0.04);
  }
  return parts;
}

// opts.parts(c, lib): the parts of one platform (the tower's by default),
// opts.band(c): which merged batch a static platform goes into,
// opts.skip(c): a platform the world draws itself
export function buildPlatforms(scene, level, lib, opts = {}) {
  const partsOf = opts.parts || platformParts;
  const bandOf = opts.band || ((c) => Math.floor(c.y / 18));
  const buckets = new Map();
  const dyn = [];
  // static parts are merged per height band and material: few draw calls, and
  // bands outside the view (or the shadow box) are culled as a whole
  const addStatic = (c, p) => {
    const shadow = p.shadow !== false, key = bandOf(c) + (shadow ? '|s' : '');
    if (!buckets.has(key)) buckets.set(key, { byKey: new Map(), shadow });
    const b = buckets.get(key).byKey;
    if (!b.has(p.mat)) b.set(p.mat, []);
    b.get(p.mat).push(p.geo);
  };
  for (const c of level.colliders) {
    if (!c.render || (opts.skip && opts.skip(c))) continue;
    const parts = partsOf(c, lib);
    if (!c.dynamic) {
      for (const p of parts) {
        if (!p.world) place(p.geo, c.x, c.y, c.z, c.yaw);
        addStatic(c, p);
      }
      continue;
    }
    const group = new THREE.Group();
    let holder = group;
    if (c.kind === 'blink') {
      // trapdoor hinged along its back edge
      const hinge = new THREE.Group();
      hinge.position.set(0, c.hy, -c.hz);
      group.add(hinge);
      holder = new THREE.Group();
      holder.position.set(0, -c.hy, c.hz);
      hinge.add(holder);
      group.userData.hinge = hinge;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0x33ff66 }));
      lamp.position.set(c.hx - 0.15, c.hy + 0.02, c.hz - 0.15);
      lamp.updateMatrix(); lamp.matrixAutoUpdate = false;
      holder.add(lamp);
      group.userData.lamp = lamp;
    }
    const byMat = new Map();
    for (const p of parts) { if (!byMat.has(p.mat)) byMat.set(p.mat, []); byMat.get(p.mat).push(p.geo); }
    for (const { geo, mat } of lib.batch(byMat, true)) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true; m.receiveShadow = true;
      m.matrixAutoUpdate = false;   // (it never moves in its group: the group moves it)
      holder.add(m);
    }
    castAsOne(holder);
    group.position.set(c.x, c.y, c.z);
    group.rotation.y = c.yaw;
    scene.add(group);
    dyn.push({ c, group, flip: 0, tumble: 0 });
  }
  const statics = [];
  for (const { byKey, shadow } of buckets.values()) for (const { geo, mat } of lib.batch(byKey, true)) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow; m.receiveShadow = true;
    // (never moves: its matrices are not worked out again every frame; on
    // the long maps there are thousands of these)
    m.matrixAutoUpdate = false;
    m.updateMatrixWorld(true);
    scene.add(m);
    statics.push(m);
  }
  return { dyn, statics };
}

// Show or hide a culled thing. A hidden one is also taken out of the scene
// (and put back when it is shown): the renderer skips what is not visible,
// but the scene's matrices are still walked every frame, and on a long map
// thousands of hidden things are most of that walk.
export function setShown(it, on) {
  const o = it.o;
  if (on) {
    if (it.home) { it.home.add(o); it.home = null; }
    o.visible = true;
  } else {
    if (!it.home && o.parent) { it.home = o.parent; it.home.remove(o); }
    o.visible = false;
  }
}

// Draw distance: platforms (merged bands and moving ones) further from the
// camera than D are not drawn. On a 1000 m map they would be dots in the fog,
// but hundreds of them cost a draw call each.
export class DrawCull {
  constructor(dyn, statics) {
    this.items = [];
    for (const m of statics) {
      const g = m.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const s = g.boundingSphere;
      this.items.push({ o: m, x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius, d: null });
    }
    for (const d of dyn) {
      const c = d.c;
      let x = c.x, y = c.y, z = c.z, r = c.br + 3 + (c.len || 0);
      if (c.kind === 'jib') r = c.reach + 8;   // (it goes on behind the tower)
      if (c.kind === 'mover' || c.kind === 'elevator') {
        x = (c.ax + c.bx) / 2; y = (c.ay + c.by) / 2; z = (c.az + c.bz) / 2;
        r += Math.hypot(c.bx - c.ax, c.by - c.ay, c.bz - c.az) / 2;
      }
      this.items.push({ o: d.group, x, y, z, r, d, small: true });
    }
  }
  update(cam, D) {
    for (const it of this.items) {
      // small things (moving platforms, flags) go sooner than the merged bands
      // (k: an item's own share of the draw distance)
      const dx = it.x - cam.x, dy = it.y - cam.y, dz = it.z - cam.z, lim = (it.k || (it.small ? 0.6 : 1)) * D + it.r;
      const far = dx * dx + dy * dy + dz * dz > lim * lim;
      if (it.d) {
        if (far !== !!it.d.far) { it.d.far = far; setShown(it, !far); }
      } else if (far !== !!it.far) { it.far = far; setShown(it, !far); }
    }
  }
}
// draw distance by quality (m)
export const DRAW_DIST = { low: 170, medium: 220, high: 280 };

export function updatePlatforms(dyn, dt, t) {
  for (const d of dyn) {
    if (d.far) continue;            // beyond the draw distance: not drawn, not moved
    const c = d.c, g = d.group;
    g.position.set(c.x, c.y, c.z);
    g.rotation.y = c.yaw;
    if (c.kind === 'blink') {
      const target = c.solid ? 0 : 1.5;
      d.flip += (target - d.flip) * Math.min(1, dt * (c.solid ? 6 : 10));
      g.userData.hinge.rotation.x = d.flip;
      const lamp = g.userData.lamp;
      const col = !c.solid ? 0xff2a1a : (c.warn > 0 ? (Math.sin(t * 30) > 0 ? 0xffa21a : 0x221100) : 0x33ff66);
      lamp.material.color.setHex(col);
      if (c.warn > 0 && c.solid) g.position.y += Math.sin(t * 60) * 0.008;
    } else if (c.kind === 'sink') {
      // lily pads and loose stones shake before they go under
      const w = c.warn > 0 && c.solid ? c.warn : 0;
      g.rotation.x = Math.sin(t * 23 + c.id) * 0.035 * w;
      g.rotation.z = Math.cos(t * 19 + c.id) * 0.035 * w;
    } else if (c.kind === 'mover' && c.roll) {
      // logs and rafts rock on the current
      g.rotation.z = Math.sin(t * 1.4 + c.id * 1.7) * c.roll;
      g.rotation.x = Math.sin(t * 1.1 + c.id) * c.roll * 0.4;
    } else if (c.kind === 'crumble') {
      if (c.warn > 0) {
        g.position.x += Math.sin(t * 70) * 0.04 * c.warn;
        g.position.z += Math.cos(t * 63) * 0.04 * c.warn;
      }
      if (!c.solid) {
        d.tumble += dt;
        g.rotation.x = d.tumble * 1.3;
        g.rotation.z = d.tumble * 0.8;
        g.visible = c.alpha > 0.02;
      } else {
        d.tumble = 0; g.rotation.x = 0; g.rotation.z = 0; g.visible = true;
      }
    }
  }
}
