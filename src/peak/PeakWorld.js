// FROM THE SEA TO THE SUMMIT: the whole island. A bright day from the first
// swim to the golden light on the top; the summit in sight all the way.
//   the land in squares that grow finer near the camera, the sea round it
//     (peakLand.js), the river from its mouth to the clouds, the falls that
//     come down the walls of the gorge, the soft white under the clouds;
//   the round of the water, as the way tells it: vapour rises from the bay,
//     gathers into clouds round the mountain, falls as rain and snow, and
//     runs back down to the sea;
//   woods of palms, oaks and pines (plantLod.js), beach huts, sails, sheep
//     and goats, all in a few draws each;
//   everything small that moves (vapour, spray, rain, snow) lives in the
//     shaders: nothing of it is worked out by the phone's processor.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { prepareKeys, glowTexture } from '../real/RealWorld.js';
import { JungleWorld } from '../jungle/JungleWorld.js';
import { buildPlatforms, DrawCull, rod, setShown } from '../real/platforms.js';
import { modelParts, farRim } from '../real/models.js';
import { place } from '../real/geometry.js';
import { Forest, foliageMaterial } from '../real/vegetation.js';
import { jungleSpecies } from '../jungle/jungleFlora.js';
import { PlantLod } from '../real/plantLod.js';
import { MeshLod } from '../real/terrainLod.js';
import { fxTexture } from '../real/fxTextures.js';
import { radialDisc } from '../disc.js';
import { waterMaterial, curtainMaterial } from '../river/water.js';
import { registerRiverMaterials, boulder, tileOf } from '../river/props.js';
import { RIVER_MODELS } from '../river/riverModels.js';
import { mulberry32 } from '../rng.js';
import { PEAK } from './peakConfig.js';
import { ZONES, PATHS, S_END, smooth, peakZoneAt, SEA, BEACH, MEADOW, FOREST, GORGE, ROCKS, CLOUDS, SNOW } from './peakCourse.js';
import { LandTree, landMaterial, seaMaterial, waterlineMaterial, veilMaterial, depthPicture, mistMaterial, puffs, woodsAt } from './peakLand.js';
import { peakParts, registerPeakMaterials, standsFor } from './peakParts.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Z = (k) => ZONES[k].s0;

// the sky by the distance along the way (s): morning on the sea, noon in the
// forest, a grey hour of rain in the clouds, the evening's gold on the summit
const KEYS = prepareKeys([
  { y: 0, elev: 26, azim: 62, turb: 2.4, ray: 1.5, mie: 0.005, mieG: 0.82, sun: '#ffeccb', sunI: 2.5, env: 0.66, fog: '#bcdcf0', fogD: 0.00062, exp: 0.5, cov: 0.3 },
  { y: 2100, elev: 46, azim: 28, turb: 2.0, ray: 1.4, mie: 0.004, mieG: 0.8, sun: '#fff5e2', sunI: 2.7, env: 0.68, fog: '#c0dff0', fogD: 0.0007, exp: 0.48, cov: 0.3 },
  { y: 4700, elev: 50, azim: -14, turb: 2.2, ray: 1.5, mie: 0.004, mieG: 0.8, sun: '#fff2d8', sunI: 2.6, env: 0.68, fog: '#bcdce0', fogD: 0.001, exp: 0.5, cov: 0.34 },
  { y: 7300, elev: 38, azim: -48, turb: 2.4, ray: 1.6, mie: 0.005, mieG: 0.82, sun: '#ffebcc', sunI: 2.6, env: 0.68, fog: '#c2d8e8', fogD: 0.0009, exp: 0.5, cov: 0.4 },
  { y: 8150, elev: 32, azim: -62, turb: 3.2, ray: 1.6, mie: 0.006, mieG: 0.8, sun: '#e4e6ec', sunI: 1.5, env: 0.8, fog: '#aab6c4', fogD: 0.0036, exp: 0.54, cov: 0.7 },
  { y: 8580, elev: 29, azim: -68, turb: 2.4, ray: 1.6, mie: 0.005, mieG: 0.82, sun: '#ffeccc', sunI: 2.6, env: 0.7, fog: '#c8dcec', fogD: 0.0011, exp: 0.5, cov: 0.38 },
  { y: 9700, elev: 21, azim: -78, turb: 2.6, ray: 1.7, mie: 0.005, mieG: 0.84, sun: '#ffdfb2', sunI: 2.5, env: 0.66, fog: '#cbdaea', fogD: 0.00085, exp: 0.5, cov: 0.28 },
  { y: S_END, elev: 10, azim: -87, turb: 3.7, ray: 2.2, mie: 0.007, mieG: 0.87, sun: '#ffb878', sunI: 2.4, env: 0.64, fog: '#eec8a6', fogD: 0.00062, exp: 0.56, cov: 0.2 },
]);
// how far (m) the woods are drawn plant by plant; past that the land wears their colour
const WOODS = { low: 230, medium: 380, high: 520 };

// The sea, the river, the clouds: wide things one sees through come first of
// all that is see-through. Capsules, the glow of a flag, trails, names stand in
// front of them; drawn before the water they would be painted over by it.
const SEA_ORDER = -20;

/** pieces of one colour each, as one geometry coloured at the corners */
const tinted = (list) => mergeGeometries(list.map(([g, hex]) => {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = g.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}));

export class PeakWorld extends JungleWorld {
  skyKeys() { return KEYS; }
  textureNames() { return ['wood', 'painted', 'stone', 'concrete', 'marble', 'ice', 'snow', 'diamond', 'grass', 'rock', 'bark', 'rings', 'dirt']; }
  drawDist() { return PEAK.DRAW[this.quality] || PEAK.DRAW.medium; }
  // the cloud closes in where one climbs into it, and in the rain
  cloudAt(s) { return 0.3 * smooth(Z(CLOUDS) - 50, Z(CLOUDS) + 10, s) * (1 - smooth(Z(CLOUDS) + 40, Z(CLOUDS) + 130, s)) + 0.28 * this.rainAt(s) + 0.25 * smooth(Z(SNOW) - 90, Z(SNOW) - 30, s) * (1 - smooth(Z(SNOW) + 10, Z(SNOW) + 90, s)); }
  rainAt(s) { return smooth(Z(CLOUDS) + 330, Z(CLOUDS) + 430, s) * (1 - smooth(Z(CLOUDS) + 640, Z(CLOUDS) + 760, s)); }

  build() {
    const { scene, level, lib } = this;
    this.C = level.course;
    this.uTime = { value: 0 };
    this.low = this.quality === 'low';
    this.glow = glowTexture();
    this.farList = [];
    this.holdState = null;
    this.trunks = []; this.monkeys = []; this.deco = [];
    // what the haze and the sun make of the soft things (mist, vapour, rain)
    this.airU = { uFogC: { value: new THREE.Color() }, uFogD: { value: 0.001 }, uLit: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.7, 0.75, 0.82) } };
    registerRiverMaterials(lib);
    registerPeakMaterials(lib, this.uTime);
    lib.cache.set('vine', lib.get('rope')); lib.cache.set('vine#rim', lib.get('rope'));
    this.buildTerrain();
    this.buildSea();
    this.buildRiver();
    this.buildFalls();
    this.buildMist();
    // the steps, and what stands beside the ones that move; the towers for themselves (one sees them from afar)
    const cols = [...level.colliders, ...standsFor(level)], parts = this.awash(peakParts()), band = (c) => 'p' + Math.floor((c.s || 0) / 110);
    const isTower = (c) => c.type === 'gallery' || c.type === 'winder';
    const { dyn, statics } = buildPlatforms(scene, { colliders: cols }, lib, { parts, extras: null, band, skip: isTower });
    const tw = buildPlatforms(scene, { colliders: cols }, lib, { parts, extras: null, band: (c) => 't' + Math.round((c.s || 0) / 60), skip: (c) => !isTower(c) });
    this.buildWaterline();
    this.dyn = dyn;
    this.dives = dyn.filter((d) => d.c.kind === 'dive');
    this.cull = new DrawCull(dyn, statics);
    this.meshLod = new MeshLod([80], [0.3]);
    for (const m of statics) this.meshLod.add(m);
    for (const m of tw.statics) { m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere; this.cull.items.push({ o: m, x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius, d: null, k: 5 }); this.meshLod.add(m); }
    this.buildCheckpoints();
    for (const f of this.flags) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y + 1.8, z: f.g.position.z, r: 2.5, d: null, small: true });
    this.buildGoal();
    this.buildRopes();
    this.buildZips();
    this.buildMills();
    this.buildIdols();
    this.buildShore();
    this.buildForest();
    this.buildHerds();
    this.buildBoats();
    this.buildPuffs();
    this.buildVapour();
    this.buildWeather();
    this.buildSplashes();
    this.buildBirds();
    this.camSolid = { sweep: (ox, oy, oz, dx, dy, dz, t) => this.sweep(ox, oy, oz, dx, dy, dz, t) };
    this.freeze(this.farList.map((f) => f.o));
  }

  // ------------------------------------------------------------------ the land
  groundAt(x, z, hint = -1) {
    const h = this.C.height(x, z, hint);
    this.gh = this.C.last.near ? this.C.last.hint : -1;
    return h;
  }
  /** how high the water (or the white of the clouds) stands at s */
  waterAt(s) { const z = peakZoneAt(s); return z <= BEACH ? 0 : this.C.W(s) + (z === CLOUDS ? 0.6 : z === SNOW ? -4 : 0); }
  buildTerrain() {
    const near = landMaterial(this.sets, this.uTime), far = landMaterial(this.sets, this.uTime, true);
    this.land = new LandTree(this.scene, this.C, near, far, { quality: this.quality, receive: this.shadows });
  }

  // ------------------------------------------------------------------ foam where a thing stands in the water: without it everything seems to hover
  /** the surface as drawn at s (the river thins out into the sea at its mouth) */
  surfaceAt(s) { return s < Z(MEADOW) - 44 ? 0 : (s < Z(MEADOW) + 4 ? this.C.W(s) * smooth(Z(MEADOW) - 44, Z(MEADOW) - 2, s) : this.C.W(s)) - 0.02; }
  /**
   * the parts of a step, noting where each of them cuts the water (foam goes there)
   * and the sheets of mist (they thicken softly up to it): { x, z, W, out: [[x, z, nx, nz], ...] }
   */
  awash(partsOf) {
    this.lines = []; this.veils = [];
    const levels = this.mistLevels();
    return (c, lib) => {
      const s = c.s || 0, W = this.surfaceAt(s), base = c.kind === 'mover' ? c.ay : c.baseY !== undefined ? c.baseY : c.y, wet = s < Z(CLOUDS) - 6 && this.groundAt(c.x, c.z) < W - 0.12;
      if (wet) c.aw = W - base;       // (the parts reach down to it)
      const ps = partsOf(c, lib), own = c.dynamic && !c.still;
      if (wet && Math.abs(this.surfaceAt(s + 1) - this.surfaceAt(s - 1)) < 0.5) {
        const list = this.outlines(c, ps, W, W - base, own);
        if (!own) this.lines.push(...list); else if (list.length) (this.wakes || (this.wakes = [])).push({ c, W, list });
      }
      if (!own && s > Z(CLOUDS) - 60) for (const m of levels) {
        if (s < m.s0 || s > m.s1) continue;
        const u = this.C.project(c.x, c.z).d / m.wide(s), y = this.C.W(s) + m.y + Math.sin(s * 0.05 + u * 3) * 0.35, al = m.a * smooth(m.s0, m.s0 + 40, s) * (1 - smooth(m.s1 - 40, m.s1, s));
        if (al > 0.05 && Math.abs(u) < 1) for (const l of this.outlines(c, ps, y, y - base, false)) this.veils.push(Object.assign(l, { al, u: Math.abs(u), seed: m.seed }));
      }
      return ps;
    };
  }
  /** where the parts of a step cut the level W (yl: in the step's own frame) */
  outlines(c, ps, W, yl, local) {
    const seg = [], res = [], cs = Math.cos(c.yaw || 0), sn = Math.sin(c.yaw || 0);
    for (const { geo } of ps) {
      const p = geo.attributes.position, a = p.array, ix = geo.index && geo.index.array, n = ix ? ix.length : p.count;
      seg.length = 0;
      for (let i = 0; i < n; i += 3) {
        const A = (ix ? ix[i] : i) * 3, B = (ix ? ix[i + 1] : i + 1) * 3, D = (ix ? ix[i + 2] : i + 2) * 3, ya = a[A + 1] - yl, yb = a[B + 1] - yl, yd = a[D + 1] - yl;
        if ((ya > 0 && yb > 0 && yd > 0) || (ya <= 0 && yb <= 0 && yd <= 0)) continue;
        for (const [P, Q, u, v] of [[A, B, ya, yb], [B, D, yb, yd], [D, A, yd, ya]]) if ((u > 0) !== (v > 0)) { const t = u / (u - v); seg.push(a[P] + (a[Q] - a[P]) * t, a[P + 2] + (a[Q + 2] - a[P + 2]) * t); }
      }
      if (seg.length < 12) continue;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < seg.length; i += 2) { x0 = Math.min(x0, seg[i]); x1 = Math.max(x1, seg[i]); z0 = Math.min(z0, seg[i + 1]); z1 = Math.max(z1, seg[i + 1]); }
      const big = Math.max(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, K = big < 0.7 ? 8 : big < 2 ? 16 : 28;
      if (big < 0.12) continue;
      // its outline, seen from its middle
      const out = [];
      for (let k = 0; k < K; k++) {
        const e = (k / K) * TAU, ux = Math.cos(e), uz = Math.sin(e);
        let far = 0;
        for (let i = 0; i < seg.length; i += 4) {
          const ax = seg[i] - cx, az = seg[i + 1] - cz, bx = seg[i + 2] - ax - cx, bz = seg[i + 3] - az - cz, det = ux * bz - uz * bx;
          if (Math.abs(det) < 1e-9) continue;
          const t = (ax * bz - az * bx) / det, q = (ax * uz - az * ux) / det;
          if (t > far && q >= -1e-4 && q <= 1.0001) far = t;
        }
        const x = cx + ux * far, z = cz + uz * far;
        out.push(local ? [x, z, ux, uz] : [c.x + x * cs + z * sn, c.z - x * sn + z * cs, ux * cs + uz * sn, -ux * sn + uz * cs]);
      }
      res.push({ x: c.x, z: c.z, W, out, big });
    }
    return res;
  }
  buildWaterline() {
    const mat = this.waterlineMat = waterlineMaterial(this.uTime, this.renderer, this.airU);
    const geo = (list, y) => {
      const pos = [], d = [], idx = [];
      for (const l of list) {
        const K = l.out.length, o = pos.length / 3, w = 0.34 + 0.5 * Math.min(1, l.big / 2.2);
        for (const [x, z, nx, nz] of l.out) { pos.push(x - nx * 0.1, y === undefined ? l.W + 0.02 : y, z - nz * 0.1, x + nx * w, y === undefined ? l.W + 0.02 : y, z + nz * w); d.push(-0.1, w, w, w); }
        for (let k = 0; k < K; k++) { const a = o + k * 2, b = o + ((k + 1) % K) * 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      }
      return { pos, d, idx };
    };
    const inCells = (list, f) => { const cells = new Map(); for (const l of list) { const key = Math.floor(l.x / 90) + ',' + Math.floor(l.z / 90); if (!cells.has(key)) cells.set(key, []); cells.get(key).push(l); } for (const q of cells.values()) f(q); };
    inCells(this.lines, (list) => { const g = geo(list); this.strip(g.pos, null, { aD: [g.d, 2] }, g.idx, mat, SEA_ORDER + 2, 210); });
    // mist that climbs a little up what stands in it: no hard line across a pillar
    const veil = veilMaterial(this.uTime, this.renderer, this.airU);
    inCells(this.veils, (list) => {
      const pos = [], d = [], q = [], idx = [];
      for (const l of list) {
        const K = l.out.length, o = pos.length / 3;
        for (const [x, z, nx, nz] of l.out) { q.push(l.seed, l.u, l.seed, l.u); pos.push(x + nx * 0.16, l.W, z + nz * 0.16, x + nx * 0.05, l.W + (l.seed && l.seed < 3 ? 1.1 : 1.9), z + nz * 0.05); d.push(0, l.al, 1, l.al); }
        for (let k = 0; k < K; k++) { const a = o + k * 2, b = o + ((k + 1) % K) * 2; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      }
      this.strip(pos, null, { aD: [d, 2], aQ: [q, 2] }, idx, veil, SEA_ORDER + 8, 200);
    });
    // (what sails, dives and turns takes its own along)
    this.wakes = (this.wakes || []).map(({ c, W, list }) => {
      const g = geo(list, 0), b = new THREE.BufferGeometry();
      b.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); b.setAttribute('aD', new THREE.Float32BufferAttribute(g.d, 2)); b.setIndex(g.idx);
      const m = new THREE.Mesh(b, mat); m.renderOrder = SEA_ORDER + 2; m.visible = false;
      this.scene.add(m);
      return { m, c, W };
    });
    this.lines = this.veils = null;
  }
  updateWakes(f) {
    for (const { m, c, W } of this.wakes) {
      const on = m.visible = Math.abs(c.x - f.x) < 120 && Math.abs(c.z - f.z) < 120 && (c.kind !== 'dive' || c.y + c.hy > W + 0.05);
      if (on) { m.position.set(c.x, W + 0.02, c.z); m.rotation.y = c.yaw || 0; }
    }
  }

  // ------------------------------------------------------------------ the sea
  buildSea() {
    this.depth = depthPicture(this.C, this.low);
    const mat = seaMaterial(this.uTime, this.renderer, this.depth);
    const m = this.sea = new THREE.Mesh(radialDisc(4300, this.low ? 30 : 40, this.low ? 48 : 64), mat);
    m.renderOrder = SEA_ORDER; m.frustumCulled = false;
    m.receiveShadow = false;
    this.scene.add(m);
  }

  // ------------------------------------------------------------------ the river: from its mouth up to where it comes out of the clouds
  buildRiver() {
    const C = this.C, mat = waterMaterial(this.uTime, this.renderer), ob = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => { ob(sh, r); sh.uniforms.uDeep.value.set(0x0c5672); sh.uniforms.uShallow.value.set(0x4fb2ac);
      // (where it opens into the sea it thins out over it: no edge of a ribbon)
      sh.vertexShader = 'attribute float aFade; varying float vFade;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade = aFade;');
      sh.fragmentShader = 'varying float vFade;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= vFade;\n#include <opaque_fragment>');
    };
    mat.customProgramCacheKey = () => 'peak-river';
    const S0 = Z(MEADOW) - 44, S1 = Z(CLOUDS) + 6, SEG = 110, NC = this.low ? 12 : 16;
    const level = (s) => (s < Z(MEADOW) + 4 ? C.W(s) * smooth(S0, Z(MEADOW) - 2, s) : C.W(s)) - 0.02;
    for (let s0 = S0; s0 < S1 - 1; s0 += SEG) {
      const s1 = Math.min(S1, s0 + SEG), rows = Math.round((s1 - s0) / 2.5) + 1;
      const pos = [], nor = [], flow = [], riv = [], fade = [], idx = [];
      for (let r = 0; r < rows; r++) {
        const s = s0 + ((s1 - s0) * r) / (rows - 1), f = C.frame(s), i = Math.round(C.fi(s)), w = C.wt[i], W = level(s);
        // (round a path the water runs on both sides: the ribbon is as wide)
        const hw = (1 - w) * (C.hw[i] + 2.6) + w * (Math.abs(C.ro[i]) + C.hs[i] + 2.6);
        const steep = Math.max(0, (level(s + 1.5) - level(s - 1.5)) / 3), sp = 0.45 + 9 * steep;
        for (let k = 0; k <= NC; k++) {
          const u = (k / NC) * 2 - 1, d = Math.sign(u) * Math.pow(Math.abs(u), 0.85) * hw, x = f.x - f.tz * d, z = f.z + f.tx * d;
          pos.push(x, W, z); nor.push(0, 1, 0);
          flow.push(-f.tx, -f.tz, Math.min(2.6, sp), Math.min(0.5, steep * 1.2));
          riv.push(d, s, W - C.near(s, d, x, z));
        }
        const o = r * (NC + 1), open = (k) => smooth(0.1, 0.7, riv[(o + k) * 3 + 2]), a = open(0), b = open(NC), in0 = smooth(S0, S0 + 34, s);
        for (let k = 0; k <= NC; k++) { const u = (k / NC) * 2 - 1; fade.push(in0 * (1 - (u < 0 ? a : b) * smooth(0.3, 1, Math.abs(u)))); }
      }
      for (let r = 0; r + 1 < rows; r++) for (let k = 0; k < NC; k++) {
        const a = r * (NC + 1) + k, b = a + 1, c = a + NC + 1, d = c + 1;
        if (riv[a * 3 + 2] < -0.4 && riv[b * 3 + 2] < -0.4 && riv[c * 3 + 2] < -0.4 && riv[d * 3 + 2] < -0.4) continue;   // (dry land)
        idx.push(a, b, c, b, d, c);
      }
      this.strip(pos, nor, { aFlow: [flow, 4], aRiver: [riv, 3], aFade: [fade, 1] }, idx, mat, SEA_ORDER + 1, 700);
    }
  }
  // a mesh of loose arrays, hidden past `lim` m
  strip(pos, nor, more, idx, mat, order, lim) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    for (const k in more) g.setAttribute(k, new THREE.Float32BufferAttribute(more[k][0], more[k][1]));
    g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat);
    m.renderOrder = order;
    this.scene.add(m);
    this.until(m, lim);
    return m;
  }
  /** draw it only while it is nearer than lim m */
  until(o, lim) {
    this.farOf(o);
    this.farList[this.farList.length - 1].lim = lim;
  }

  // ------------------------------------------------------------------ falls that come down the walls of the gorge, and into the river elsewhere
  buildFalls() {
    const C = this.C, rnd = mulberry32(88), spots = [];
    for (let s = Z(GORGE) + 110; s < Z(ROCKS) - 90; s += 105 + rnd() * 40) if (C.lerp(C.wt, s) < 0.05) spots.push([s, 0]);
    for (const [z, n] of [[FOREST, 3], [ROCKS, 5]]) for (let k = 0; k < n; k++) { const a = Z(z) + 60, b = Z(z + 1) - 60; for (let q = 0; q < 20; q++) { const s = a + (b - a) * (k + rnd()) / n; if (C.lerp(C.wt, s) < 0.05) { spots.push([s, 1]); break; } } }
    this.falls = [];
    const g0 = (s, d) => { const p = C.toWorld(s, d); return { x: p.x, z: p.z, h: C.height(p.x, p.z) }; };
    spots.forEach(([s, soft]) => {
      // the side with the higher wall
      const at = (sg) => g0(s, sg * (C.halfW(s) + 24)).h, sg = at(1) > at(-1) ? 1 : -1, W = C.W(s), wide = 1.7 + rnd() * 1.5;
      const f = C.frame(s), rows = [], hw = C.halfW(s);
      let len = 0, prev = null, top = W;
      for (let d = hw - 2.2; d < hw + 30; d += 1.25) {
        // (its foot goes under the water: no edge on it)
        const p = g0(s, sg * d), y = Math.max(W - 0.9 + Math.max(0, d - hw + 2.2) * 0.42, p.h + 0.42);
        if (d > hw + 6 && (y < top + 0.12 || y > W + (soft ? 30 : 60))) break;      // (over the edge)
        top = Math.max(top, y);
        if (prev) len += Math.hypot(1.25, y - prev);
        rows.push([p.x, y, p.z, len]); prev = y;
      }
      if (top - W < 5 || rows.length < 5 || top - W < rows.length * 1.25 * 0.7) return;    // (down a wall, not over a meadow)
      const half = wide + Math.min(3.4, (top - W) * 0.07);     // (the taller, the wider)
      const pos = [], nor = [], uv = [], idx = [];
      // (over the rock across its whole width: no stone sticks out of the water)
      const NE = 9, rock = (x, z) => Math.max(this.groundAt(x, z), this.groundAt(x + f.tx * 0.6, z + f.tz * 0.6), this.groundAt(x - f.tx * 0.6, z - f.tz * 0.6), this.groundAt(x + f.tz * 0.6, z - f.tx * 0.6), this.groundAt(x - f.tz * 0.6, z + f.tx * 0.6));
      rows.forEach(([x, y, z, l], i) => {
        for (let k = 0; k < NE; k++) {
          const e = (k / (NE - 1)) * 2 - 1, w = half * (0.75 + 0.5 * (1 - i / rows.length)), px = x + f.tx * e * w, pz = z + f.tz * e * w, up = i < 1 ? 0 : Math.max(0, rock(px, pz) + 0.22 - y);
          pos.push(px, y + Math.min(up, 3.2) + 0.16 * (1 - e * e), pz); nor.push(-f.tz * -sg * 0.5, 0.8, f.tx * -sg * 0.5); uv.push(e * half, len - l);
        }
      });
      for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < NE; k++) { const a = i * NE + k, b = a + 1, c = a + NE, d = c + 1; idx.push(a, b, c, b, d, c); }
      const mat = curtainMaterial(this.uTime, len, half, this.renderer), ob = mat.onBeforeCompile;
      // (white water, in the shade of the gorge too)
      mat.onBeforeCompile = (sh, r) => { ob(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (0.16 + 0.34 * w);\n#include <emissivemap_fragment>'); };
      mat.customProgramCacheKey = () => 'peak-falls';
      this.strip(pos, nor, { uv: [uv, 2] }, idx, mat, SEA_ORDER + 3, soft ? 260 : 340);
      this.falls.push({ x: rows[1][0], y: W, z: rows[1][2], top, half, s });
    });
  }

  // ------------------------------------------------------------------ the soft white: a sea of cloud under the steps of the clouds, mist in the crevasse of the snow
  /** the sheets of mist: between which places, how high over the river's line, how thick */
  mistLevels() {
    const a = Z(CLOUDS) - 60, b = Z(SNOW) + 50, c = Z(SNOW) + 20, d = S_END - 10, w = (x) => () => x, deep = (s) => 12 * (1 - 0.35 * this.C.lerp(this.C.wt, s));
    return [
      { s0: a, s1: b, y: 0.4, a: 0.95, seed: 1, lim: 800, wide: w(40) }, ...(this.low ? [] : [{ s0: a + 10, s1: b - 10, y: 1.7, a: 0.5, seed: 2, lim: 300, wide: w(26) }]), { s0: a, s1: b, y: -7, a: 0.95, seed: 0, lim: 1200, wide: w(58) },
      { s0: c, s1: d, y: -6.2, a: 1, seed: 0, lim: 260, wide: deep }, { s0: c, s1: d, y: -4.4, a: 0.5, seed: 3, lim: 200, wide: deep },
    ];
  }
  buildMist() {
    const C = this.C, band = (s0, s1, wide, yOf, alpha, seed, lim, ends = 40) => {
      const mat = mistMaterial(this.uTime, this.renderer, this.airU, alpha, seed), SEG = 170, NC = 6;
      for (let a = s0; a < s1 - 1; a += SEG) {
        const b = Math.min(s1, a + SEG), rows = Math.round((b - a) / 7) + 1, pos = [], uv = [], idx = [];
        for (let r = 0; r < rows; r++) {
          const s = a + ((b - a) * r) / (rows - 1), f = C.frame(s), k = smooth(s0, s0 + ends, s) * (1 - smooth(s1 - ends, s1, s)), w = wide(s);
          for (let i = 0; i <= NC; i++) { const u = (i / NC) * 2 - 1; pos.push(f.x - f.tz * u * w, yOf(s) + Math.sin(s * 0.05 + u * 3) * 0.35, f.z + f.tx * u * w); uv.push(u, k); }
        }
        for (let r = 0; r + 1 < rows; r++) for (let i = 0; i < NC; i++) { const p = r * (NC + 1) + i, q = p + 1, t = p + NC + 1, v = t + 1; idx.push(p, q, t, q, v, t); }
        this.strip(pos, null, { uv: [uv, 2] }, idx, mat, SEA_ORDER + 4 + seed, lim);
      }
    };
    for (const m of this.mistLevels()) band(m.s0, m.s1, m.wide, (s) => C.W(s) + m.y, m.a, m.seed, m.lim);
  }

  // ------------------------------------------------------------------ the mills: the wheel that carries you, the house beside it, its flume
  buildMills() {
    const { scene, level, lib, C } = this;
    this.wheels = [];
    for (const m of level.features.mills) {
      const c0 = level.colliders[m.ids[0]], R = c0.wr, xh = V(c0.wnx, 0, c0.wnz), yh = V(0, 1, 0), zh = V(0, 0, 0).crossVectors(xh, yh);
      const frame = new THREE.Group(), spin = new THREE.Group();
      frame.matrixAutoUpdate = false; frame.matrix.makeBasis(xh, yh, zh).setPosition(c0.ax, c0.ay, c0.az);
      frame.add(spin);
      const by = new Map();
      for (const p of farRim(modelParts(RIVER_MODELS.millwheel, tileOf, [R / 3, R / 3, R / 3]))) { if (!by.has(p.mat)) by.set(p.mat, []); by.get(p.mat).push(p.geo); }
      for (const { geo, mat } of lib.batch(by)) { const w = new THREE.Mesh(geo, mat); w.castShadow = w.receiveShadow = true; spin.add(w); }
      scene.add(frame);
      this.wheels.push({ spin, c: c0, o: frame });
      this.farList.push({ o: frame, x: m.x, y: m.y, z: m.z, r: 4, lim: 190 });
      // what stands still
      const fixed = new Map(), put = (geo, mat) => { if (!fixed.has(mat)) fixed.set(mat, []); fixed.get(mat).push(geo); };
      const u = V(m.ux, 0, m.uz), n = V(-m.uz, 0, m.ux), ax = V(c0.ax, c0.ay, c0.az), bc = ax.clone().addScaledVector(u, 1.5);
      put(rod(ax, bc, 0.12, 8), 'iron');
      const e0 = bc.clone().addScaledVector(n, -4.6), e1 = bc.clone().addScaledVector(n, 4.6);
      put(rod(e0, e1, 0.18, 8), 'bark::8c7a66');
      for (const e of [e0, e1]) put(rod(V(e.x, this.groundAt(e.x, e.z) - 0.6, e.z), V(e.x, e.y + 0.5, e.z), 0.2, 8), 'bark::8c7a66');
      // the house on the bank
      const hd = C.halfW(m.s) + 7.5, pr = C.project(m.x, m.z), side = m.side, hp = C.toWorld(m.s, pr.d + side * hd), yaw = Math.atan2(n.x * -side, n.z * -side) + Math.PI / 2;
      let base = -1e9;
      for (const [a, b] of [[0, 0], [3.5, 4], [-3.5, 4], [3.5, -4], [-3.5, -4]]) base = Math.max(base, this.groundAt(hp.x + a, hp.z + b));
      base -= 0.15;
      for (const p of modelParts(RIVER_MODELS.millhouse, tileOf)) { p.geo.rotateY(yaw); p.geo.translate(hp.x, base, hp.z); put(p.geo, p.mat); }
      this.deco.push({ x: hp.x, z: hp.z, r: 6.5, bottom: base - 2, top: base + 8 });
      for (const list of lib.batch(fixed)) { const w = new THREE.Mesh(list.geo, list.mat); w.castShadow = w.receiveShadow = true; scene.add(w); this.until(w, 260); }
    }
  }

  // ------------------------------------------------------------------ drops of the spring, to find
  buildIdols() {
    const pts = [], n = 14;
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector2(0.27 * Math.sin(Math.PI * t) * (1 - 0.72 * t * t) * 1.18, 0.86 * t)); }
    const body = new THREE.LatheGeometry(pts, 16), mat = this.lib.get('drop').clone(); mat.emissiveIntensity = 1.5;
    const shine = new THREE.SphereGeometry(0.05, 7, 5).scale(1, 1.6, 0.5).translate(-0.1, 0.36, 0.2), white = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.idols = this.level.idols.map((d, i) => {
      const g = new THREE.Group();
      g.position.set(d.x, d.y - 0.35, d.z); g.scale.setScalar(1.45);
      const b = new THREE.Mesh(body, mat); b.castShadow = true; g.add(b, new THREE.Mesh(shine, white));
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0x7fdcff, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.85 }));
      halo.position.y = 0.35; halo.scale.setScalar(2.1);
      g.add(halo);
      this.scene.add(g);
      return { g, o: g, halo, y: d.y - 0.35, ph: i * 1.3, taken: false };
    });
  }
  idolBurst(i) { const it = this.idols[i]; if (it) this.splash(it.g.position.x, it.g.position.y, it.g.position.z, 0.6, 0x9fe4ff); }

  // ------------------------------------------------------------------ many of one thing, in squares of 220 m
  scatter(geo, mat, list, lim, shadow = false) {
    const at = new Map(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(0, 0, 0), s = V(1, 1, 1);
    for (const o of list) { const k = Math.floor(o.x / 220) * 10007 + Math.floor(o.z / 220); if (!at.has(k)) at.set(k, []); at.get(k).push(o); }
    for (const l of at.values()) {
      const m = new THREE.InstancedMesh(geo, mat, l.length);
      l.forEach((o, i) => { M.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e.set(o.rx || 0, o.yaw || 0, 0)), s.set(o.s || 1, o.sy || o.s || 1, o.s || 1)); m.setMatrixAt(i, M); if (o.c) m.setColorAt(i, o.c); });
      m.castShadow = shadow; m.receiveShadow = true;
      m.computeBoundingSphere();
      this.scene.add(m);
      this.until(m, lim);
    }
  }
  // is there room beside the way for something of radius r at (x, z)?
  roomGrid() {
    if (this.room) return this.room;
    const G = 12, grid = new Map(), key = (i, j) => i * 100003 + j;
    const put = (x, z, r, y0, y1) => { for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push({ x, z, r, y0, y1 }); } };
    for (const c of this.level.colliders) if (c.render && c.kind !== 'ground') { const b = c.bnd || { x: c.x, z: c.z, r: c.br, y0: c.y - c.hy, y1: c.y + c.hy }; put(b.x, b.z, b.r + 0.7, b.y0, b.y1 + 2.5); }
    for (const f of [...this.level.ropes]) for (let k = -3; k <= 9; k += 2) put(f.x + f.ux * k, f.z + f.uz * k, 3.8, f.y - 9, f.y + 2);
    for (const z of this.level.zips) for (let t = 0; t <= 1; t += 3 / z.L) put(z.ax + (z.bx - z.ax) * t, z.az + (z.bz - z.az) * t, 2.6, Math.min(z.ay, z.by) - 4, Math.max(z.ay, z.by) + 2);
    for (const t of this.level.features.throws) for (let k = 0; k < 18; k += 2) put(t.x + t.ux * k, t.z + t.uz * k, 2.6, t.y - 2, t.y + 9);
    const free = (x, z, r, y0, y1) => {
      for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) for (const o of grid.get(key(i, j)) || []) if (o.y1 > y0 && o.y0 < y1 && (o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2) return false;
      return true;
    };
    return (this.room = { put, free });
  }

  // ------------------------------------------------------------------ the beach: cabins, parasols, towels, boats drawn up on the sand; a village behind it
  buildShore() {
    const C = this.C, rnd = mulberry32(41), { put, free } = this.roomGrid(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const d of this.deco) put(d.x, d.z, d.r, d.bottom, d.top);
    const GAY = ['#e8483c', '#2f8fd8', '#f4b52c', '#35b39a', '#f27a3a', '#e86a9a'], W = '#f7f3ea';
    // the wall under a pitched roof: a prism, y0 at the eaves, y1 at the ridge
    const gable = (w, y0, y1, len) => { const z = len / 2, g = new THREE.BufferGeometry(), a = [-w, y0, z], b = [w, y0, z], c = [0, y1, z], d = [-w, y0, -z], e = [w, y0, -z], f = [0, y1, -z]; g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, e, d, f, b, e, f, b, f, c, d, a, c, d, c, f].flat(), 3)); g.computeVertexNormals(); return g; };
    const cabin = tinted([
      ...[0, 1, 2, 3, 4, 5].map((k) => [new THREE.BoxGeometry(0.34, 2.2, 2).translate(-0.85 + k * 0.34, 1.35, 0), k % 2 ? W : '#ffffff']),
      [new THREE.BoxGeometry(2.3, 0.24, 2.3).translate(0, 0.14, 0), '#cdb48a'],
      [place(new THREE.BoxGeometry(1.45, 0.1, 2.5), -0.6, 2.78, 0, 0, 0, 0.6), '#b8b0a0'], [place(new THREE.BoxGeometry(1.45, 0.1, 2.5), 0.6, 2.78, 0, 0, 0, -0.6), '#c8c0b0'],
      [gable(1.0, 2.38, 3.1, 1.98), W],
      [new THREE.BoxGeometry(0.8, 1.7, 0.08).translate(0, 1.15, 1.02), '#6a5236'], [new THREE.BoxGeometry(0.34, 0.34, 0.1).translate(0, 1.6, 1.04), '#dceef6'],
    ]);
    const gore = (n, r, y, dip, a, b) => Array.from({ length: n }, (_, k) => { const g = new THREE.ConeGeometry(r, dip, 2, 1, true, (k * TAU) / n, TAU / n).translate(0, y, 0); return [g, k % 2 ? a : b]; });
    const parasol = tinted([...gore(10, 1.5, 2.25, 0.55, W, '#ffffff'), [new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6).translate(0, 1.1, 0), '#e8e0d0'], [new THREE.BoxGeometry(0.75, 0.03, 1.8).translate(1.1, 0.05, 0.1), '#ffffff'], [new THREE.BoxGeometry(0.75, 0.034, 0.35).translate(1.1, 0.05, -0.55), W]]);
    // a boat pulled up on the sand: a shell with an inside of its own, benches, a pair of oars laid in it
    const shell = (a, y, b, turn) => { const g = new THREE.SphereGeometry(1, 18, 7, 0, TAU, Math.PI / 2, Math.PI / 2).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setXYZ(i, p.getX(i) * a, p.getY(i) * y, z * b * (z > 0 ? 1.06 : 0.94)); } if (turn) for (let i = 0; i < p.count; i += 3) { const t = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, ...t); } g.computeVertexNormals(); return g.translate(0, 0.72, 0); };
    const boat = tinted([[shell(0.82, 0.72, 2.2), '#ffffff'], [shell(0.75, 0.6, 2.1, true), '#d8c6a2'], [new THREE.TorusGeometry(1, 0.055, 5, 24).rotateX(Math.PI / 2).scale(0.79, 1.2, 2.16).translate(0, 0.73, 0.06), W], [new THREE.BoxGeometry(1.4, 0.06, 0.3).translate(0, 0.58, 0.6), '#a87f50'], [new THREE.BoxGeometry(1.4, 0.06, 0.3).translate(0, 0.58, -0.6), '#a87f50'],
      ...[-0.3, 0.3].map((x) => [place(new THREE.BoxGeometry(0.06, 0.05, 2.5), x, 0.64, 0.1, x * 0.2), '#e8d0a8']), ...[-0.42, 0.18].map((x) => [place(new THREE.BoxGeometry(0.17, 0.03, 0.5), x, 0.65, -1.2, x * 0.2), '#e8d0a8'])]);
    const house = tinted([[new THREE.BoxGeometry(5, 3.6, 6).translate(0, 1.4, 0), '#ffffff'], [place(new THREE.BoxGeometry(3.5, 0.24, 6.8), -1.5, 4.05, 0, 0, 0, 0.62), '#c8543a'], [place(new THREE.BoxGeometry(3.5, 0.24, 6.8), 1.5, 4.05, 0, 0, 0, -0.62), '#d8623f'], [gable(2.5, 3.18, 4.95, 5.98), '#ffffff'],
      ...[-1.4, 1.4].flatMap((x) => [[new THREE.BoxGeometry(0.9, 1.2, 0.1).translate(x, 1.7, 3.02), '#3a5a78'], [new THREE.BoxGeometry(0.9, 1.2, 0.1).translate(x, 1.7, -3.02), '#3a5a78'], [new THREE.BoxGeometry(0.1, 1.2, 0.9).translate(2.52, 1.7, x), '#3a5a78'], [new THREE.BoxGeometry(0.1, 1.2, 0.9).translate(-2.52, 1.7, x), '#3a5a78']]), [new THREE.BoxGeometry(1.0, 2, 0.12).translate(0, 0.9, 3.03), '#5a7a4a'], [new THREE.BoxGeometry(0.6, 1.5, 0.6).translate(1.4, 5.2, -1.4), '#e4d8c4']]);
    const L = { cabin: [], parasol: [], boat: [], house: [] };
    const tryAt = (list, s, d, r, y0, y1, h, o = {}) => {
      const p = C.toWorld(s, d), y = this.groundAt(p.x, p.z);
      if (y < y0 || y > y1 || !free(p.x, p.z, r, y - 1, y + h)) return false;
      const f = 0.7 * r; if (Math.max(Math.abs(this.groundAt(p.x + f, p.z) - this.groundAt(p.x - f, p.z)), Math.abs(this.groundAt(p.x, p.z + f) - this.groundAt(p.x, p.z - f))) > (o.flat || 0.9)) return false;
      put(p.x, p.z, r, y - 2, y + h);
      list.push({ x: p.x, y: y - (o.sink || 0.06), z: p.z, yaw: (o.yaw === undefined ? rnd() * TAU : o.yaw + Math.atan2(p.tx, p.tz)), s: o.s || 1, c: new THREE.Color(o.c || GAY[Math.floor(rnd() * 6)]) });
      return true;
    };
    // (the sea lies to the right of the way here, the land to the left)
    for (let s = Z(BEACH) + 20; s < Z(MEADOW) - 40; s += 9) {
      for (let k = 0; k < 3; k++) tryAt(L.parasol, s + rnd() * 9, -(9 + rnd() * 16), 2.2, 0.9, 3.4, 3);
      if (rnd() < 0.3) tryAt(L.boat, s + rnd() * 9, -(8 + rnd() * 14), 2.6, 0.7, 3, 1.5, { sink: 0.12 });
    }
    // rows of cabins looking at the sea, one at the back of every cove
    for (const p of PATHS) if (p.zone === BEACH) { const s = (p.s0 + p.s1) / 2 - 12 + rnd() * 9; for (let k = 0; k < 6; k++) for (const d of [-21, -19, -17]) if (tryAt(L.cabin, s + k * 3.0, d, 1.45, 1.2, 6.5, 4, { yaw: Math.PI / 2 * 1, flat: 0.8, sink: 0.1 })) break; }
    // white houses on the first hills
    for (let s = Z(BEACH) + 30; s < Z(FOREST) - 60; s += 17) if (rnd() < 0.55) { const beach = s < Z(MEADOW); tryAt(L.house, s, -(beach ? 48 + rnd() * 44 : (rnd() < 0.5 ? -1 : 1) * (30 + rnd() * 34)), 5.2, 3.2, 70, 7, { flat: 2.4, sink: 0.9, c: ['#ffffff', '#fbeecb', '#f7dcc8', '#dcecf2'][Math.floor(rnd() * 4)], s: 0.95 + rnd() * 0.25 }); }
    this.scatter(cabin, mat, L.cabin, 420, true); this.scatter(parasol, mat, L.parasol, 300, true); this.scatter(boat, mat, L.boat, 300, true); this.scatter(house, mat, L.house, 1000, true);
    this.shore = L;
    // loose rocks on the slopes, in the river, along the coast
    const rocks = [], R = mulberry32(12), tilt = this.tilt = (x, z) => Math.hypot(this.groundAt(x + 1, z) - this.groundAt(x - 1, z), this.groundAt(x, z + 1) - this.groundAt(x, z - 1)) / 2;
    for (let k = 0; k < (this.low ? 1300 : 2300); k++) {
      const s = Z(BEACH) + R() * (S_END - Z(BEACH)), z = peakZoneAt(s);
      if (z === CLOUDS || (z === BEACH && R() < 0.8) || (z === MEADOW && R() < 0.5)) continue;
      const d = (R() < 0.5 ? -1 : 1) * (C.lerp(C.cw, s) + 1 + R() * R() * 46), p = C.toWorld(s, d), y = this.groundAt(p.x, p.z), r = 0.35 + R() * R() * (z >= GORGE ? 2.6 : 1.5);
      if (y < -1.4 || !free(p.x, p.z, r * 1.2, y - 1, y + r) || tilt(p.x, p.z) > 0.62) continue;
      rocks.push({ x: p.x, y: y - r * 0.32, z: p.z, yaw: R() * TAU, rx: (R() - 0.5) * 0.5, s: r, sy: r * (0.75 + R() * 0.5), c: new THREE.Color(z === SNOW ? '#e4ecf6' : z === FOREST ? '#9a9c84' : '#ada698').multiplyScalar(0.8 + R() * 0.35) });
    }
    const g = boulder(1, 0.75, -0.75, 5, { seg: 9, rough: 0.2 });
    this.scatter(g, new THREE.MeshLambertMaterial({ map: this.sets.rock.map, color: 0xffffff }), rocks, 170);
  }

  // ------------------------------------------------------------------ the woods
  buildForest() {
    const C = this.C, rnd = mulberry32(2025), forest = new Forest(rnd), { free } = this.roomGrid(), F = C.F, col = (h) => new THREE.Color(h);
    Object.assign(forest.S, jungleSpecies());
    const add = (kind, x, y, z, s, area, tint) => forest.add(kind, x, y, z, s, area, 0.9 + rnd() * 0.25, 0.9 + rnd() * 0.25, tint || null);
    const PALM = ['#5a9a3c', '#4d8c38', '#6aa440'], LEAF = ['#5f9a34', '#6fa83c', '#4f8a30', '#82b044', '#5a9240'], FIR = ['#3f7a3e', '#4c8a44', '#376e3c', '#5a9450'], RED = ['#e88aa8', '#f2b0c4', '#d8a03c'];
    const any = (l) => { const c = col(l[Math.floor(rnd() * l.length)]); c.offsetHSL((rnd() - 0.5) * 0.02, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.06); return c; };
    const step = this.low ? 10.5 : this.quality === 'high' ? 7.6 : 8.6, FAR = this.low ? 80 : 125, near = (x, z) => 'near' + Math.floor(x / 150) + ',' + Math.floor(z / 150);
    let n = 0;
    for (let gz = F.gz0; gz < F.gz0 + F.nz * F.G; gz += step) for (let gx = F.gx0; gx < F.gx0 + F.nx * F.G; gx += step) {
      const x = gx + (rnd() - 0.5) * step * 0.9, z = gz + (rnd() - 0.5) * step * 0.9, pick = rnd(), big = rnd();
      if (C.field(F.dist, x, z) > FAR) continue;
      const h = this.groundAt(x, z), L = C.last;
      if (h < 1.3 || h > 640) continue;
      const s = L.s, d = Math.abs(L.d), near1 = L.near, zone = near1 ? peakZoneAt(s) : -1, i = near1 ? L.hint : 0, inPines = h > 420 && h < 640 && pick < 0.14;
      if (near1 && (d < C.cw[i] + 1.6 || h < C.lv[i] + 0.35 && zone > BEACH && zone !== CLOUDS)) continue;
      // (most places stay empty: known before the slope is looked at)
      if (h < 5.4 ? pick >= 0.2 : pick > woodsAt(x, z, h, 0) * 0.92 && !inPines) continue;
      const slope = Math.hypot(this.groundAt(x + 1.5, z) - this.groundAt(x - 1.5, z), this.groundAt(x, z + 1.5) - this.groundAt(x, z - 1.5)) / 3, ny = 1 / Math.sqrt(1 + slope * slope);
      if (h < 5.4) {
        // palms along the shore
        if (ny > 0.93 && free(x, z, 0.9, h, h + 9)) { add('palm', x, h - 0.15, z, 0.65 + big * 0.45, near(x, z), any(PALM)); n++; }
        continue;
      }
      const w = woodsAt(x, z, h, 1 - ny) * (h > 400 ? 0.8 : 1);
      if (pick > w * 0.92 && !(inPines && ny > 0.8)) continue;
      let kind, sc, tint;
      if (h > 400) { kind = 'pine'; sc = 1.0 + big * 0.9; tint = any(FIR).lerp(col('#dce8f2'), smooth(430, 560, h) * (0.5 + 0.5 * rnd())); }
      else if (h > 185) { kind = rnd() < 0.86 ? 'pine' : 'oak'; sc = kind === 'pine' ? 1.4 + big * 1.3 : 1.2 + big * 0.7; tint = any(kind === 'pine' ? FIR : LEAF); }
      else if (h > 40) { const q = rnd(); kind = q < 0.52 ? 'oak' : q < 0.9 ? 'pine' : 'bush'; sc = kind === 'oak' ? 1.6 + big * 1.3 : kind === 'pine' ? 1.6 + big * 1.4 : 1.2 + big; tint = any(kind === 'pine' ? FIR : LEAF); }
      else { const q = rnd(); kind = q < 0.6 ? 'oak' : q < 0.72 ? 'poplar' : q < 0.8 && near1 && d < C.hw[i] + 16 ? 'willow' : 'bush'; sc = kind === 'bush' ? 1 + big * 1.3 : 1.25 + big * 0.9; tint = rnd() < 0.05 ? any(RED) : any(LEAF); }
      // (not into the picture of one who climbs: big crowns a little further from the way)
      if (near1 && zone > BEACH && kind !== 'bush' && d < C.cw[i] + 2 + sc * 1.6) { if (rnd() < 0.5) continue; kind = 'bush'; sc = 0.8 + big * 0.7; }
      if (!free(x, z, kind === 'bush' ? sc * 0.8 : sc * 1.1, h, h + sc * 5)) continue;
      add(kind, x, h - 0.2, z, sc, near(x, z), tint); n++;
    }
    // what is small, close to the way: grass, flowers, ferns, reeds
    const N = this.low ? 5200 : this.quality === 'high' ? 15000 : 10500;
    for (let k = 0; k < N; k++) {
      const s = Z(BEACH) - 20 + rnd() * (Z(CLOUDS) - Z(BEACH) + 10), i = Math.round(C.fi(s)), sg = rnd() < 0.5 ? -1 : 1, on = C.gd[i] > 0.6, a = on ? C.th[i] * (0.55 + 0.6 * rnd()) + rnd() * rnd() * 22 : C.hw[i] - 2 + rnd() * rnd() * 26;
      const p = C.toWorld(s, sg * a), h = this.groundAt(p.x, p.z), zone = peakZoneAt(s), up = h - C.W(s), q = rnd(), r2 = rnd();
      if (h < 1.0) continue;
      let kind = null, sc = 1, tint = null;
      if (zone === BEACH) { if (h > 2.1 && q < 0.7) { kind = 'tuft'; sc = 0.9 + r2 * 0.9; tint = any(['#b8b468', '#a4ac5c', '#c8bc78']); } else if (h > 4 && q < 0.85) { kind = 'bush'; sc = 0.5 + r2 * 0.6; } }
      else if (up < 0.35) { if (up > -0.7 && q < 0.5 && zone < GORGE) { kind = 'reed'; sc = 0.9 + r2 * 0.7; } }
      else if (zone === MEADOW) { kind = q < 0.42 ? 'flowers' : q < 0.9 ? 'tuft' : 'bush'; sc = kind === 'flowers' ? 0.5 + r2 * 0.5 : kind === 'tuft' ? 0.9 + r2 * 0.9 : 0.5 + r2 * 0.6; }
      else if (zone === FOREST) { kind = q < 0.5 ? 'fern' : q < 0.62 ? 'flowers' : q < 0.88 ? 'tuft' : 'bush'; sc = kind === 'fern' ? 0.9 + r2 * 0.9 : kind === 'flowers' ? 0.4 + r2 * 0.4 : 0.8 + r2 * 0.7; }
      else if (q < (zone === GORGE ? 0.6 : 0.42)) { kind = q < 0.1 ? 'flowers' : q < 0.2 ? 'bush' : 'tuft'; sc = kind === 'bush' ? 0.4 + r2 * 0.5 : 0.7 + r2 * 0.7; }
      if (!kind || !free(p.x, p.z, sc * 0.4, h - 0.3, h + sc) || this.tilt(p.x, p.z) > (kind === 'tuft' ? 0.85 : 0.6)) continue;
      if (kind === 'tuft' && !tint) tint = any(LEAF);
      add(kind, p.x, h - 0.05, p.z, sc, 'q', tint); n++;
    }
    const fol = this.foliage = foliageMaterial();
    this.plants = new PlantLod(this.scene, this.renderer, forest, fol, { quality: this.quality, small: ['tuft', 'flowers', 'reed', 'fern'] });
    for (const m of this.plants.chunks) this.until(m, WOODS[this.quality] || WOODS.medium);
    this.plantN = n;
  }

  // ------------------------------------------------------------------ sheep in the meadows, goats on the rocks, the goats that butt
  buildHerds() {
    const C = this.C, rnd = mulberry32(19), { free } = this.roomGrid(), mat = this.fur = new THREE.MeshLambertMaterial({ vertexColors: true });
    const S = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 9, b = 7) => new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z);
    const legs = (h, x, z, c) => [[-x, -z], [x, -z], [x, z], [-x, z]].map(([a, b]) => [new THREE.CylinderGeometry(0.05, 0.045, h, 5).translate(a, h / 2, b), c]);
    const wool = '#f4efe2', face = '#3a322c';
    const sheep = tinted([[S(0.42, 0, 0.72, 0, 0.95, 0.9, 1.35), wool], ...[[0.2, 0.85, 0.3], [-0.2, 0.88, 0.05], [0.18, 0.86, -0.3], [-0.16, 0.84, -0.4]].map(([x, y, z]) => [S(0.24, x, y, z), wool]), [S(0.17, 0, 0.92, 0.68, 0.8, 1, 1.25), face], [S(0.13, 0, 1.06, 0.58), wool], ...[-1, 1].map((k) => [S(0.07, k * 0.17, 0.97, 0.6, 1.5, 0.5, 0.8, 6, 4), face]), ...legs(0.45, 0.2, 0.33, face)]);
    const horn = (k) => new THREE.TorusGeometry(0.2, 0.045, 5, 9, 2.5).rotateY(Math.PI / 2).rotateX(-0.4).translate(k * 0.09, 1.32, 0.56);
    const goat = tinted([[S(0.36, 0, 0.88, 0, 0.8, 0.95, 1.6), '#d8cbb4'], [S(0.25, 0, 1.08, 0.5, 0.75, 1.15, 0.9), '#e4d8c4'], [S(0.17, 0, 1.3, 0.72, 0.72, 0.85, 1.4), '#efe6d6'], [new THREE.ConeGeometry(0.06, 0.26, 5).rotateX(Math.PI).translate(0, 1.08, 0.86), '#a89a84'], [horn(-1), '#6a5a48'], [horn(1), '#6a5a48'], [S(0.09, 0, 1.02, -0.6, 0.8, 1, 1.4, 6, 5), '#efe6d6'], ...legs(0.62, 0.17, 0.38, '#8a7c68')]);
    const L = { sheep: [], goat: [] };
    const herd = (zone, list, n, size) => {
      for (let k = 0; k < n; k++) {
        const s = Z(zone) + 40 + rnd() * (Z(zone + 1) - Z(zone) - 80), sg = rnd() < 0.5 ? -1 : 1, d0 = C.lerp(C.cw, s) + 5 + rnd() * 18;
        for (let q = 0; q < size; q++) { const p = C.toWorld(s + (rnd() - 0.5) * 14, sg * (d0 + (rnd() - 0.5) * 11)), y = this.groundAt(p.x, p.z); if (y < C.W(s) + 0.6 || !free(p.x, p.z, 1, y - 1, y + 2)) continue; if (Math.abs(this.groundAt(p.x + 0.8, p.z) - y) > (zone === MEADOW ? 0.5 : 1.1)) continue; list.push({ x: p.x, y: y - 0.04, z: p.z, yaw: rnd() * TAU, s: 0.85 + rnd() * 0.35 }); }
      }
    };
    herd(MEADOW, L.sheep, 14, 6); herd(ROCKS, L.goat, 11, 4); herd(GORGE, L.goat, 4, 3);
    this.scatter(sheep, mat, L.sheep, 220, true); this.scatter(goat, mat, L.goat, 220, true);
    this.butts = [];
    for (const t of this.level.features.throws) if (t.zone === ROCKS) {
      const m = new THREE.Mesh(goat, mat), x = t.x - t.uz * -0, z = t.z;
      // (beside the slab, on its own stone, looking at whoever stands there)
      const nx = -t.uz, nz = t.ux, px = x + nx * 1.95, pz = z + nz * 1.95;
      m.position.set(px, t.y - 0.04, pz); m.rotation.y = Math.atan2(-nx, -nz); m.scale.setScalar(1.25); m.castShadow = true;
      this.scene.add(m);
      this.butts.push({ id: t.id, m, o: m, x: px, y: t.y - 0.04, z: pz, nx: -nx, nz: -nz, t: 9 });
      this.farList.push({ o: m, x: px, y: t.y, z: pz, r: 2, lim: 160 });
    }
  }

  // ------------------------------------------------------------------ sails on the sea, dolphins in the bay
  buildBoats() {
    const mat = this.fur, hull = new THREE.SphereGeometry(1, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1.5, 1.2, 4.4);
    const tri = (a, b, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...b], 3)); g.computeVertexNormals(); return g; };
    const sail = tinted([[hull.translate(0, 1.0, 0), '#fbfaf4'], [new THREE.TorusGeometry(1, 0.05, 5, 20).rotateX(Math.PI / 2).scale(1.52, 1, 4.42).translate(0, 1.0, 0), '#2f6fae'], [new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2).scale(1.46, 1, 4.3).translate(0, 0.94, 0), '#c8a272'], [new THREE.BoxGeometry(1.4, 0.5, 1.8).translate(0, 1.2, -0.5), '#f4f2ea'], [new THREE.CylinderGeometry(0.07, 0.09, 11, 6).translate(0, 6.4, 0.5), '#d8cdb8'], [tri([0, 2.1, 0.3], [0.7, 2.1, -4.0], [0, 11.6, 0.4]), '#ffffff'], [tri([0, 1.6, 4.2], [0.5, 2.0, 0.9], [0, 10.6, 0.65]), '#f2f6fa']]);
    this.sails = [];
    for (const [x, z, r, w, a] of [[250, 1180, 90, 0.018, 0.4], [-420, 1260, 150, -0.011, 2], [620, 1050, 130, 0.012, 4], [-900, 820, 110, 0.014, 1], [60, 1520, 240, -0.008, 5]]) {
      const m = new THREE.Mesh(sail, mat); m.castShadow = false;
      this.scene.add(m);
      this.sails.push({ m, x, z, r, w, a });
    }
    // dolphins: three that leap one after the other beside the way
    const d = tinted([[new THREE.SphereGeometry(1, 14, 9).scale(0.28, 0.3, 1.15), '#5f7f9c'], [new THREE.SphereGeometry(1, 12, 6).scale(0.2, 0.18, 0.95).translate(0, -0.14, 0.05), '#dce6ec'], [new THREE.CylinderGeometry(0.05, 0.1, 0.45, 7).rotateX(Math.PI / 2).translate(0, -0.03, 1.25), '#5f7f9c'], [tri([0, 0.2, 0.2], [0, 0.68, -0.28], [0, 0.2, -0.35]), '#4f6f8c'], [new THREE.SphereGeometry(1, 9, 5).scale(0.5, 0.05, 0.2).translate(0, 0, -1.2), '#4f6f8c'], ...[-1, 1].map((k) => [new THREE.SphereGeometry(1, 8, 5).scale(0.34, 0.04, 0.13).rotateZ(k * 0.5).translate(k * 0.36, -0.16, 0.35), '#4f6f8c'])]);
    this.dolphins = [0, 1, 2].map((k) => { const m = new THREE.Mesh(d, mat); m.visible = false; this.scene.add(m); return { m, k, was: false }; });
  }
  updateBoats(f) {
    const t = this.time;
    for (const b of this.sails) {
      const a = b.a + t * b.w, sg = Math.sign(b.w);
      b.m.position.set(b.x * 0.9 + Math.cos(a) * b.r, Math.sin(t * 0.8 + b.a) * 0.18, b.z * 0.9 + Math.sin(a) * b.r);
      b.m.rotation.set(Math.sin(t * 0.7 + b.a) * 0.02, Math.atan2(-Math.sin(a) * sg, Math.cos(a) * sg), 0.07 + Math.sin(t * 0.9 + b.a) * 0.04);
    }
    const on = this.hs < Z(MEADOW) - 120, P = 9.5;
    for (const q of this.dolphins) {
      // a leap lasts 1.5 s; each time from a new place out to the sea side of the way
      const T = t + 100 - q.k * 0.55, n = Math.floor(T / P), k = (T - n * P) / 1.5, up = on && k < 1;
      q.m.visible = up;
      if (!up) { q.was = false; continue; }
      const s = this.hs + 26 + 10 * Math.sin(n * 2.4), sd = 1, F = this.C.toWorld(s, sd * (20 + 6 * Math.sin(n * 5.1)) + q.k * 1.8), dir = Math.sin(n * 3.3) > 0 ? 1 : -1;
      if (!q.was) { q.was = true; q.x = F.x; q.z = F.z; q.ux = F.tx * dir; q.uz = F.tz * dir; q.ok = this.groundAt(F.x, F.z) < -1.2; if (q.ok) this.splash(q.x, 0.03, q.z, 0.7); }
      q.m.visible = q.ok;
      const L = 5.2, y = 6.6 * k * (1 - k) - 0.35;
      q.m.position.set(q.x + q.ux * L * k, y, q.z + q.uz * L * k);
      q.m.rotation.set(0, 0, 0); q.m.rotation.order = 'YXZ'; q.m.rotation.y = Math.atan2(q.ux, q.uz); q.m.rotation.x = -Math.atan2(6.6 * (1 - 2 * k), L);
      if (q.ok && !q.out && k > 0.92) { q.out = true; this.splash(q.x + q.ux * L, 0.03, q.z + q.uz * L, 0.8); }
      if (k < 0.5) q.out = false;
    }
    void f;
  }

  // ------------------------------------------------------------------ clouds round the mountain and over the sea
  buildPuffs() {
    const C = this.C, rnd = mulberry32(77), list = [], n = this.low ? 70 : 120;
    const a = Z(CLOUDS) - 200, b = Z(SNOW) + 260;
    // (clear of the mountain all round: the rock would cut it off along a line)
    const free = (x, y, z, size) => {
      if (this.groundAt(x, z) > y - 4) return false;
      for (let k = 0; k < 10; k++) { const e = (k / 10) * TAU; for (const q of [0.24, 0.47]) if (this.groundAt(x + Math.cos(e) * size * q, z + Math.sin(e) * size * q) > y - size * (q < 0.3 ? 0.25 : 0.14)) return false; }
      return true;
    };
    // along the way through the clouds: on both sides, below and above it
    for (let i = 0; i < n; i++) {
      const s = a + ((b - a) * (i + rnd())) / n, sg = i % 2 ? 1 : -1, d = sg * (52 + rnd() * 95), p = C.toWorld(s, d), y = C.W(s) + (Math.abs(d) < 82 ? 14 + rnd() * 18 : -26 + rnd() * 46);
      const rain = this.rainAt(s) > 0.3 && rnd() < 0.8, size = 46 + rnd() * 60;
      if (!free(p.x, y, p.z, size)) continue;
      list.push({ x: p.x, y, z: p.z, s: size, k: Math.floor(rnd() * 4), g: rain ? 1.2 + rnd() * 0.7 : 0.05 + rnd() * 0.9 });
    }
    // high over the rain
    for (let i = 0; i < 14; i++) for (let q = 0; q < 8; q++) {
      const s = Z(CLOUDS) + 330 + (i / 14) * 430, p = C.toWorld(s, (rnd() - 0.5) * (110 + q * 26)), y = C.W(s) + 34 + rnd() * 16, size = 80 + rnd() * 50;
      if (free(p.x, y, p.z, size)) { list.push({ x: p.x, y, z: p.z, s: size, k: i % 4, g: 1.3 + rnd() * 0.5 }); break; }
    }
    // over the sea and the coast, small and white
    for (let i = 0; i < 30; i++) { const an = rnd() * TAU, r = 700 + rnd() * 900; list.push({ x: Math.cos(an) * r, y: 210 + rnd() * 190, z: Math.sin(an) * r, s: 110 + rnd() * 130, k: Math.floor(rnd() * 4), g: rnd() * 0.99 }); }
    this.puffs = puffs(this.renderer, list); this.puffList = list; this.puffAt = V(1e9, 0, 0);
    this.puffs.renderOrder = SEA_ORDER + 9;
    this.scene.add(this.puffs);
  }

  // the far ones first: they are drawn over one another (now and then, as the camera moves on)
  sortPuffs(cam) {
    if (this.puffAt.distanceToSquared(cam) < 64) return;
    this.puffAt.copy(cam);
    const m = this.puffs, k = m.geometry.attributes.aK, a = m.instanceMatrix.array;
    for (const c of this.puffList) c.q = (c.x - cam.x) ** 2 + (c.y - cam.y) ** 2 + (c.z - cam.z) ** 2;
    this.puffList.sort((p, q) => q.q - p.q);
    this.puffList.forEach((c, i) => { const o = i * 16; a[o] = a[o + 5] = a[o + 10] = c.s; a[o + 12] = c.x; a[o + 13] = c.y; a[o + 14] = c.z; k.array[i * 2] = c.k; k.array[i * 2 + 1] = c.g; });
    m.instanceMatrix.needsUpdate = k.needsUpdate = true;
  }

  // ------------------------------------------------------------------ everything that rises: vapour from the bay, the columns that lift you, spouts, spray at the falls
  buildVapour() {
    const { level, C } = this, rnd = mulberry32(6), P = [];
    // (x, y, z: where it starts; h: how far it rises; r: how wide it wanders; s: its size; v: rounds a second; k: 0 vapour, 1 water; a: how thick)
    const add = (x, y, z, h, r, s, v, k, a, n) => { for (let i = 0; i < n; i++) P.push([x, y, z, h, r * Math.sqrt(rnd()), rnd() * TAU, s * (0.7 + 0.6 * rnd()), v * (0.85 + 0.3 * rnd()), k, a, rnd()]); };
    const m = this.low ? 0.6 : 1;
    for (const l of level.features.vapours) { add(l.x, l.y0, l.z, l.y1 - l.y0 + 2.2, l.r * 0.95, 2.1, 0.34, 0, 0.42, Math.round(26 * m)); add(l.x, l.y0, l.z, l.y1 - l.y0 + 1, l.r, 0.3, 0.6, 1, 0.8, Math.round(26 * m)); }
    for (const t of level.features.throws) {
      if (t.zone <= MEADOW) add(t.x + t.ux * 0.25, t.y, t.z + t.uz * 0.25, 2.6, 0.3, 0.45, 0.8, 1, 0.75, Math.round(22 * m));
      else if (t.zone === GORGE) add(t.x, t.y, t.z, 3.4, 0.45, 0.6, 0.7, 1, 0.7, Math.round(26 * m));
      else if (t.zone !== ROCKS) add(t.x, t.y, t.z, 3.2, 1.0, 0.8, 0.5, 0, 0.5, Math.round(18 * m));
    }
    for (const f of this.falls) add(f.x, f.y, f.z, 3.6, f.half * 1.3, 2.8, 0.22, 0, 0.36, Math.round(9 * m));
    // the sea breathes out: wisps that climb from the bay up towards the clouds
    for (let k = 0; k < (this.low ? 26 : 52); k++) { const s = 30 + rnd() * (Z(MEADOW) - 100), p = C.toWorld(s, 16 + rnd() * 60); if (C.height(p.x, p.z) > -1) continue; add(p.x, 0.5, p.z, 30 + rnd() * 26, 4, 8, 0.028, 0, 0.2, 5); }
    // the fountain at the spring
    const G = level.features.goal; add(G.x, G.y, G.z, 1.6, 0.5, 0.5, 0.7, 1, 0.5, Math.round(22 * m)); add(G.x, G.y, G.z, 5, 1.2, 2.4, 0.16, 0, 0.3, Math.round(10 * m));
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    const A = (n, f) => { const a = new Float32Array(P.length * n); P.forEach((p, i) => f(p).forEach((v, j) => { a[i * n + j] = v; })); return new THREE.InstancedBufferAttribute(a, n); };
    g.setAttribute('aP', A(4, (p) => [p[0], p[1], p[2], p[3]])); g.setAttribute('aQ', A(4, (p) => [p[4], p[5], p[6], p[7]])); g.setAttribute('aR', A(3, (p) => [p[8], p[9], p[10]]));
    g.instanceCount = P.length;
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...this.airU, uTime: this.uTime, tC: { value: fxTexture(this.renderer, 'cumulus') } },
      vertexShader: `attribute vec4 aP, aQ; attribute vec3 aR; uniform float uTime; varying vec2 vUv, vQ; varying float vA, vK, vD;
        void main() {
          float t = fract(aR.z + uTime * aQ.w), ph = aQ.y + t * (aR.x > 0.5 ? 0.0 : 1.7);
          vec3 c = aP.xyz;
          // water is thrown up and falls back; vapour climbs and spreads
          float up = aR.x > 0.5 ? 4.0 * t * (1.0 - t) * aP.w * (0.55 + 0.45 * fract(aR.z * 7.7)) : t * aP.w;
          float r = aQ.x * (aR.x > 0.5 ? 0.35 + 2.2 * t : 0.7 + 0.6 * t);
          c += vec3(cos(ph) * r, up, sin(ph) * r);
          vD = distance(c, cameraPosition);
          float s = aQ.z * (aR.x > 0.5 ? 1.0 : 0.55 + 1.1 * t), far = aP.w > 20.0 ? 420.0 : 130.0;
          vA = aR.y * (aR.x > 0.5 ? 1.0 - t * 0.5 : smoothstep(0.0, 0.18, t) * (1.0 - smoothstep(0.62, 1.0, t))) * (1.0 - smoothstep(far * 0.7, far, vD)) * smoothstep(s * 0.35, s * 1.1, vD);
          vK = aR.x; vUv = uv;
          float k = floor(fract(aR.z * 13.1) * 3.0); vQ = vec2(mod(k, 2.0), floor(k / 2.0)) * 0.5 + (fract(aR.z * 5.3) < 0.5 ? vec2(1.0 - uv.x, uv.y) : uv) * 0.5;
          vec4 mv = viewMatrix * vec4(c, 1.0);
          mv.xy += position.xy * s;
          gl_Position = vA < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
        }`,
      fragmentShader: `uniform sampler2D tC; uniform vec3 uFogC, uLit, uShade; uniform float uFogD; varying vec2 vUv, vQ; varying float vA, vK, vD;
        void main() {
          float d = length(vUv - 0.5) * 2.0, a; vec3 c;
          if (vK > 0.5) { a = smoothstep(1.0, 0.2, d); c = uLit; }
          else { vec4 t = texture2D(tC, vQ); a = t.a * smoothstep(1.0, 0.45, d); c = mix(uShade, uLit, 0.62 + 0.38 * t.r); }
          a *= vA; if (a < 0.006) discard;
          gl_FragColor = vec4(c, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC, (1.0 - exp(-uFogD * uFogD * vD * vD)) * 0.7);
        }`,
      transparent: true, depthWrite: false,
    });
    const w = this.vapour = new THREE.Mesh(g, mat);
    w.frustumCulled = false; w.renderOrder = SEA_ORDER + 10;
    this.scene.add(w);
  }

  // ------------------------------------------------------------------ rain in the grey clouds, snow on the mountain, seeds and light in the woods
  buildWeather() {
    const N = this.low ? 500 : 1100, rnd = mulberry32(15), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), a = new Float32Array(N * 4);
    for (let i = 0; i < N * 4; i++) a[i] = rnd();
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
    const u = this.wU = { uTime: this.uTime, uFall: { value: 1 }, uDrift: { value: 0.6 }, uSize: { value: new THREE.Vector2(0.06, 0.06) }, uCol: { value: new THREE.Color(1, 1, 1) }, uVis: { value: 0 }, uGlow: { value: 0 }, uOff: { value: new THREE.Vector3() } };
    const mat = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aS; uniform float uTime, uFall, uDrift, uVis, uGlow; uniform vec2 uSize; uniform vec3 uOff; varying vec2 vUv; varying float vA;
        void main() {
          vec3 B = vec3(44.0, 26.0, 44.0), p = aS.xyz * B;
          p += vec3(sin(uTime * 0.7 + aS.w * 40.0) * uDrift, 0.0, cos(uTime * 0.6 + aS.w * 60.0) * uDrift) + uOff * vec3(1.0, 0.0, 1.0);
          p.y -= uOff.y * (0.8 + 0.4 * aS.w);
          p = mod(p - cameraPosition, B) - B * 0.5 + cameraPosition;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float s = 0.6 + 0.8 * aS.w;
          vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          mv.xyz += vec3(1.0, 0.0, 0.0) * position.x * uSize.x * s + (uSize.y > uSize.x * 2.0 ? up : vec3(0.0, 1.0, 0.0)) * position.y * uSize.y * s;
          vUv = uv; float d = length(mv.xyz);
          vA = uVis * smoothstep(1.2, 4.0, d) * (1.0 - smoothstep(15.0, 22.0, d)) * mix(1.0, 0.35 + 0.65 * sin(uTime * 1.7 + aS.w * 50.0), uGlow) * step(aS.x * 0.999, 1.0);
          gl_Position = vA < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 uCol; varying vec2 vUv; varying float vA;
        void main() { float a = smoothstep(1.0, 0.25, length(vUv - 0.5) * 2.0) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uCol, a); }`,
    });
    const m = this.weather = new THREE.Mesh(g, mat);
    m.frustumCulled = false; m.renderOrder = 74;
    this.scene.add(m);
  }
  updateWeather(dt) {
    const s = this.hs, u = this.wU, rain = this.rainAt(s), snow = smooth(Z(SNOW) - 60, Z(SNOW) + 40, s) * (1 - 0.65 * smooth(S_END - 320, S_END - 60, s)), wood = smooth(Z(MEADOW), Z(MEADOW) + 60, s) * (1 - smooth(Z(GORGE) - 40, Z(GORGE) + 60, s));
    const v = Math.max(rain, snow, wood * 0.6);
    this.weather.visible = v > 0.02;
    if (!this.weather.visible) return;
    if (rain >= snow && rain >= wood * 0.6) { u.uFall.value = 15; u.uDrift.value = 0; u.uSize.value.set(0.016, 0.75); u.uCol.value.setRGB(0.75, 0.82, 0.92); u.uVis.value = rain * 0.55; u.uGlow.value = 0; u.uOff.value.x += dt * 2.2; }
    else if (snow > 0) { u.uFall.value = 1.25; u.uDrift.value = 0.7; u.uSize.value.set(0.085, 0.085); u.uCol.value.setRGB(1, 1, 1); u.uVis.value = snow * 0.95; u.uGlow.value = 0; u.uOff.value.x += dt * 0.9; }
    else { u.uFall.value = -0.06; u.uDrift.value = 1.4; u.uSize.value.set(0.05, 0.05); u.uCol.value.setRGB(1, 0.94, 0.66); u.uVis.value = wood * 0.75; u.uGlow.value = 1; }
    u.uOff.value.y += dt * u.uFall.value;
  }

  // ------------------------------------------------------------------ per frame
  /** something throws the hero up: the goat butts, the whale blows */
  monkeyThrow(id) {
    const b = this.butts.find((q) => q.id === id);
    if (b) { b.t = 0; return; }
    const t = this.level.features.throws.find((q) => q.id === id);
    if (t) this.splash(t.x, t.y + 0.1, t.z, 1.3, t.zone <= GORGE ? 0xe8f6ff : 0xffffff);
  }
  sweep(ox, oy, oz, dx, dy, dz, t) {
    let hint = this.camHint === undefined ? -1 : this.camHint;
    for (let s = 0.3; s < t; s += 0.35) {
      const y = oy + dy * s, g = this.groundAt(ox + dx * s, oz + dz * s, hint);
      hint = this.gh;
      if (y < g + 0.45) return Math.max(0.2, s - 0.4);
    }
    this.camHint = hint;
    return t;
  }
  fogCull(cam) {
    const D = 2.5 / Math.max(1e-4, this.fog.density);
    for (const f of this.farList) {
      const dx = f.x - cam.x, dy = f.y - cam.y, dz = f.z - cam.z, lim = Math.min(D, f.lim || 1e9) + f.r, on = dx * dx + dy * dy + dz * dz < lim * lim;
      if (on) setShown(f, true); else if (!f.home) setShown(f, false);
    }
  }
  updateExtras(dt, camera, focus) {
    const f = focus || camera.position, cam = camera.position, s = this.hs, zone = peakZoneAt(s);
    this.uTime.value = this.time;
    // the light in the vapour, the mist and the rain
    const A = this.airU, pu = this.puffs.material.uniforms;
    A.uFogC.value.copy(this.fogOut); A.uFogD.value = this.fog.density; A.uLit.value.copy(pu.uLit.value); A.uShade.value.copy(pu.uShade.value);
    pu.uFogD.value = this.fog.density * 0.8;
    this.sortPuffs(cam);
    this.fogCull(cam);
    this.land.update(cam);
    this.plants.update(cam);
    this.meshLod.update(cam);
    // (the sea goes along with the camera; none of it from inside the clouds)
    this.sea.position.set(cam.x, 0, cam.z); this.sea.visible = this.fog.density < 0.0045;
    for (const w of this.wheels) w.spin.rotation.z = w.c.phase + w.c.omega * (w.c.t || 0) || Math.atan2(w.c.y - w.c.ay, (w.c.x - w.c.ax) * w.c.wnx + (w.c.z - w.c.az) * w.c.wnz);
    // the stones the waves come over: foam round them before they go under
    for (const d of this.dives) if (!d.far && d.c.warn > 0.2 && Math.random() < dt * 4) this.splash(d.c.x + (Math.random() - 0.5) * d.c.br, 0.02, d.c.z + (Math.random() - 0.5) * d.c.br, 0.5);
    for (const b of this.butts) {
      if (b.t > 3 && !b.m.visible) continue;
      b.t += dt;
      const k = b.t < 0.5 ? Math.sin((b.t / 0.5) * Math.PI) : 0, idle = Math.sin(this.time * 2.1 + b.id) * 0.04;
      b.m.position.set(b.x + b.nx * k * 0.7, b.y + k * 0.18, b.z + b.nz * k * 0.7); b.m.rotation.x = k * 0.5 + idle;
    }
    this.updateRopes(dt);
    this.updateZips(dt);
    this.updateIdols(f);
    this.updateBoats(f);
    this.updateWakes(f);
    this.updateWeather(dt);
    this.updateSplashes(dt);
    this.birds.material.color.setHex(s < Z(FOREST) ? 0xf2f4f6 : 0x2c2a2a);
    this.updateBirds([
      { r: zone <= BEACH ? 34 : 60, y: f.y + (zone <= BEACH ? 13 : 26), w: 0.09, a0: 0, cx: f.x, cz: f.z - 24 },
      { r: 95, y: f.y + 34, w: -0.05, a0: 2, cx: f.x + 20, cz: f.z - 60 },
    ]);
  }
}
