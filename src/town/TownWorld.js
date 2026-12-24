// THE TOWN: a little town lost in a forest, at night. The way runs in along
// an empty road, down the main street, past the houses and the cemetery, into
// the deep forest, through the old sawmill, and over the towers at the end,
// where the dawn comes up. Below every step lies the fog: thick and white,
// lying on the ground; whoever falls in it is lost (back to the last flag).
//
// The machinery is the jungle's (the course, the ropes, the zip lines, the
// keys to find are its idols); what is drawn is the town's own:
//   the night: a dark sky, the moon and stars, a dark fog over everything,
//     moonlight for a sun, and the dawn at the end;
//   the ground fog: layers of drifting mist over the ground;
//   the lights: street lights, lit windows, a lantern round the hero, a few
//     real lights from the lamps near you (some of them flicker);
//   the town: the road, houses and shops, a church, a diner, the cemetery
//     with its stones and fences, the sawmill, the water tower;
//   the forest: dark firs, dead trees that hold the ropes and the boughs,
//     eyes that open in the dark between the trees and close when you look;
//   crows wheeling overhead.
import * as THREE from 'three';
import { JungleWorld } from '../jungle/JungleWorld.js';
import { prepareKeys } from '../real/RealWorld.js';
import { fxTexture } from '../real/fxTextures.js';
import { buildPlatforms, DrawCull, rod } from '../real/platforms.js';
import { Forest, foliageMaterial } from '../real/vegetation.js';
import { merge, place, box, cylinder } from '../real/geometry.js';
import { Terrain, vnoise } from '../river/terrain.js';
import { chunkLevels, TerrainLod } from '../real/terrainLod.js';
import { registerRiverMaterials, tileOf } from '../river/props.js';
import { WATER_ORDER } from '../river/water.js';
import { modelParts } from '../real/models.js';
import { TOWN } from './townConfig.js';
import { PLAN, smooth } from './townCourse.js';
import { townParts, registerTownMaterials, BOARDS, PAINT } from './townParts.js';
import { TOWN_MODELS as M } from './townModels.js';
import { mulberry32 } from '../rng.js';
import { pathChecker } from '../real/limbs.js';

const TAU = Math.PI * 2;
const T = TOWN, BED = T.GROUND, FOG_TOP = T.WATER;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tmpNight = new THREE.Color();
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

// the night by distance along the way (s): the sun far under the horizon until
// the towers, where the sky pales and the dawn comes up at the end
const KEYS = prepareKeys([
  { y: -60, elev: -16, azim: 250, turb: 2, ray: 0.5, mie: 0.003, mieG: 0.8, sun: '#a9c2f4', sunI: 1.5, env: 0.95, fog: '#27364c', fogD: 0.0145, exp: 1.0, cov: 0.4 },
  { y: PLAN.MAIN, elev: -16, azim: 250, turb: 2, ray: 0.5, mie: 0.003, mieG: 0.8, sun: '#aec4f0', sunI: 1.5, env: 0.95, fog: '#293850', fogD: 0.0135, exp: 1.0, cov: 0.36 },
  { y: PLAN.HOUSES, elev: -16, azim: 250, turb: 2, ray: 0.5, mie: 0.003, mieG: 0.8, sun: '#a8c0f0', sunI: 1.45, env: 0.9, fog: '#263549', fogD: 0.0145, exp: 1.0, cov: 0.42 },
  { y: PLAN.CEMETERY, elev: -16, azim: 250, turb: 2, ray: 0.5, mie: 0.003, mieG: 0.8, sun: '#aecbe8', sunI: 1.5, env: 0.9, fog: '#2a3b45', fogD: 0.017, exp: 1.02, cov: 0.48 },
  { y: PLAN.FOREST, elev: -16, azim: 250, turb: 2, ray: 0.5, mie: 0.003, mieG: 0.8, sun: '#9fc4e6', sunI: 1.35, env: 0.8, fog: '#1f3036', fogD: 0.019, exp: 1.05, cov: 0.44 },
  { y: PLAN.MILL, elev: -15, azim: 250, turb: 2, ray: 0.5, mie: 0.003, mieG: 0.8, sun: '#acc2ee', sunI: 1.45, env: 0.9, fog: '#2a3444', fogD: 0.016, exp: 1.02, cov: 0.4 },
  { y: PLAN.TOWERS, elev: -12, azim: 250, turb: 2.4, ray: 0.8, mie: 0.004, mieG: 0.82, sun: '#b4c2ee', sunI: 1.45, env: 0.9, fog: '#303a52', fogD: 0.0125, exp: 1.0, cov: 0.36 },
  { y: T.BIGZIP.TO, elev: -7, azim: 250, turb: 3, ray: 1.2, mie: 0.005, mieG: 0.84, sun: '#c0b6dc', sunI: 1.3, env: 0.85, fog: '#453f56', fogD: 0.0115, exp: 0.98, cov: 0.36 },
  { y: PLAN.END - 260, elev: -3, azim: 250, turb: 4, ray: 2.0, mie: 0.006, mieG: 0.86, sun: '#e0aaa4', sunI: 1.25, env: 0.7, fog: '#7c5c66', fogD: 0.0098, exp: 0.95, cov: 0.36 },
  { y: PLAN.END + 60, elev: 2, azim: 250, turb: 5, ray: 2.6, mie: 0.008, mieG: 0.9, sun: '#ffaa78', sunI: 1.7, env: 0.55, fog: '#c4927c', fogD: 0.0066, exp: 0.86, cov: 0.34 },
]);
// where the moon is (its light is the night's sun)
const MOON = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 34), THREE.MathUtils.degToRad(150));
// the night sky: overhead, at the horizon, the moon's own light
const NIGHT = { top: new THREE.Color(0.010, 0.020, 0.052), low: new THREE.Color(0.050, 0.088, 0.150), moon: new THREE.Color(0.80, 0.90, 1.0) };

// the land: grass, rock on slopes, dirt and gravel on the way
function mixAt(x, z, h, ny, onWay) {
  const n1 = vnoise(x * 0.09, z * 0.09), n2 = vnoise(x * 0.5 + 3.3, z * 0.5);
  const rock = Math.min(1, smooth(0.22, 0.42, 1 - ny + (n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.05));
  let dirt = onWay * 0.9 + smooth(0.5, 0.8, n1 * 0.6 + n2 * 0.4) * 0.45;
  dirt = Math.min(1 - rock, dirt);
  return [Math.max(0, 1 - rock - dirt), rock, dirt, 0.18 * onWay];
}

// a batch of static meshes, one per material per stretch of the way
class Batch {
  constructor() { this.bands = new Map(); }
  add(band, mat, geo) {
    let b = this.bands.get(band);
    if (!b) this.bands.set(band, (b = new Map()));
    if (!b.has(mat)) b.set(mat, []);
    b.get(mat).push(geo);
  }
  build(world, { shadow = true } = {}) {
    const out = [];
    for (const b of this.bands.values()) for (const { geo, mat } of world.lib.batch(b)) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = shadow; m.receiveShadow = true;
      world.scene.add(m);
      world.farOf(m);
      out.push(m);
    }
    return out;
  }
}

export class TownWorld extends JungleWorld {
  skyKeys() {
    // (the sun comes up beside the end of the way)
    const m = this.moonAt(), az = THREE.MathUtils.radToDeg(Math.atan2(m.x, m.z)) + 24;
    for (const k of KEYS) k.azim = az;
    return KEYS;
  }
  isNight() { return true; }
  textureNames() { return ['wood', 'painted', 'corrugated', 'diamond', 'brick', 'stone', 'concrete', 'asphalt', 'rubber', 'grass', 'rock', 'bark', 'rings', 'dirt']; }
  drawDist() { return T.DRAW[this.quality] || T.DRAW.medium; }

  build() {
    const { scene, level, lib } = this;
    this.C = level.course;
    this.uTime = { value: 0 };
    this.low = this.quality === 'low';
    this.glow = this.glow || null;
    this.farList = [];
    this.holdState = null;
    this.deco = [];
    this.trunks = [];
    this.monkeySpots = [];
    this.monkeys = [];
    registerRiverMaterials(lib);
    registerTownMaterials(lib);
    // (the ropes: old hemp)
    lib.cache.set('vine', lib.get('rope')); lib.cache.set('vine#rim', lib.get('rope'));
    this.glow = this.glowTex();
    this.buildTerrain();
    this.buildRoad();
    this.buildGroundFog();
    const { dyn, statics } = buildPlatforms(scene, level, lib, { parts: townParts(), extras: null, band: (c) => 't' + Math.floor((c.s || 0) / 120) });
    this.dyn = dyn;
    this.dives = [];
    this.cull = new DrawCull(dyn, statics);
    this.buildCheckpoints();
    for (const f of this.flags) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y + 1.8, z: f.g.position.z, r: 2.5, d: null, small: true });
    this.buildGoal();
    this.buildTrees();
    this.buildRopes();
    this.buildZips();
    this.buildRails();
    this.buildIdols();
    this.buildTown();
    this.buildForest();
    this.buildEyes();
    this.buildSplashes();
    this.buildBirds();
    this.buildTownLights();
    this.camSolid = { sweep: (ox, oy, oz, dx, dy, dz, t) => this.sweep(ox, oy, oz, dx, dy, dz, t) };
    this.freeze([...this.farList.map((f) => f.o), ...this.terrainLod.blocks.map((b) => b.mesh)]);
  }
  glowTex() {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.2, 'rgba(255,255,255,0.6)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  }

  // ------------------------------------------------------------------ the sky: the moon lights the night until the sun is up
  setSkyUniforms(u, s, forEnv = false) {
    super.setSkyUniforms(u, s, forEnv);
    const k = smooth(-4, 3, s.elev);
    this.sunDir.lerpVectors(MOON, this.sunDir.clone(), k).normalize();
    if (this.sunDir.y < 0.15) { this.sunDir.y = 0.15; this.sunDir.normalize(); }
    // the moon you see hangs low over the end of the way, where you are going
    u.uMoonDir.value.copy(this.moonAt());
    u.uNight.value.copy(NIGHT.top); u.uNightH.value.copy(NIGHT.low); u.uMoonC.value.copy(NIGHT.moon);
    u.uNightK.value = 1 - 0.8 * smooth(-6, 3, s.elev);
    u.uNightH.value.lerp(tmpNight.setRGB(0.34, 0.17, 0.15), smooth(-9, -2, s.elev));   // (the first red at the horizon)
  }
  moonAt() {
    if (!this.moonDir) {
      const C = this.level.course, a = C.frame(C.S0), b = C.frame(C.S1), x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1, t = Math.tan(THREE.MathUtils.degToRad(13));
      this.moonDir = new THREE.Vector3(x / l, t, z / l).normalize();
    }
    return this.moonDir;
  }
  // clouds in the moonlight: silver edges, blue-grey hearts
  cloudLight(u, s) {
    super.cloudLight(u, s);
    const k = 1 - smooth(-8, 0, s.elev);
    u.uCloudLit.value.lerp(tmpNight.setRGB(0.30, 0.37, 0.50), k);
    u.uCloudShade.value.lerp(tmpNight.setRGB(0.030, 0.046, 0.082), k);
  }

  // ------------------------------------------------------------------ the land
  chunk(X0, Z0, size, step, coarse = step) {
    const C = this.C;
    const n = Math.round(size / step) + 1, m = n + 2;
    const H = new Float32Array(m * m);
    for (let j = -1; j <= n; j++) {
      let hint = -1;
      for (let i = -1; i <= n; i++) {
        H[(j + 1) * m + (i + 1)] = this.groundAt(X0 + i * step, Z0 + j * step, hint);
        hint = this.gh;
      }
    }
    const mix = (x, z, h, ny) => {
      const pr = C.project(x, z);
      return mixAt(x, z, h, ny, 1 - smooth(C.halfW(pr.s) - 4, C.halfW(pr.s) + 3, Math.abs(pr.d)));
    };
    return chunkLevels(H, n, X0, Z0, step, coarse, mix);
  }
  buildTerrain() {
    super.buildTerrain();
  }
  // (the jungle's water: none here)
  buildWater() {}

  // ------------------------------------------------------------------ the road: asphalt in to the end of the houses, a line down the middle
  buildRoad() {
    const C = this.C, lib = this.lib;
    const end = PLAN.CEMETERY - 10;
    const SEG = 120, DS = 3, HW = 3.6;
    const batch = new Batch();
    for (let s0 = PLAN.S0; s0 < end; s0 += SEG) {
      const s1 = Math.min(end, s0 + SEG);
      const pos = [], nor = [], uv = [], idx = [];
      const rows = Math.round((s1 - s0) / DS) + 1;
      for (let r = 0; r < rows; r++) {
        const s = s0 + (s1 - s0) * r / (rows - 1);
        const f = C.frame(s);
        for (let k = 0; k <= 2; k++) {
          const d = (k - 1) * HW;
          const x = f.x - f.tz * d, z = f.z + f.tx * d;
          pos.push(x, C.groundH(s, d) + 0.035, z); nor.push(0, 1, 0); uv.push(d / 2.2, s / 2.2);
        }
      }
      for (let r = 0; r + 1 < rows; r++) for (let k = 0; k < 2; k++) {
        const a = r * 3 + k, b = a + 1, c = a + 3, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      const band = Math.floor(s0 / 240);
      batch.add(band, 'asphalt::6a6a6a', g);
      // the faded line down the middle
      for (let s = s0 + 2; s < s1 - 2; s += 9) {
        const f = C.frame(s);
        batch.add(band, 'painted:c8b46a', place(new THREE.PlaneGeometry(0.14, 3.2).rotateX(-Math.PI / 2), f.x, C.groundH(s, 0) + 0.045, f.z, Math.atan2(f.tx, f.tz)));
      }
    }
    for (const m of batch.build(this, { shadow: false })) m.receiveShadow = true;
    void lib;
  }

  // ------------------------------------------------------------------ the ground fog: layers of mist drifting over the ground
  buildGroundFog() {
    const R = this.low ? 120 : 160;
    const layers = this.low ? [[-0.55, 0.62], [0.15, 0.42]] : [[-0.7, 0.5], [-0.2, 0.42], [0.25, 0.32], [0.75, 0.14]];
    this.mist = [];
    const fogU = { uFogC: { value: new THREE.Color() }, uFogD: { value: 0.02 }, uCol: { value: new THREE.Color(0x7a8494) }, uTime: this.uTime, uCam: { value: new THREE.Vector3() }, uR: { value: R } };
    this.mistU = fogU;
    layers.forEach(([y, a], i) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: { ...fogU, uA: { value: a }, uSeed: { value: i * 7.31 }, uMistT: { value: fxTexture(this.renderer, 'clouds') } },
        vertexShader: `varying vec3 vW;
          void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `uniform vec3 uFogC; uniform float uFogD; uniform vec3 uCol; uniform float uTime; uniform vec3 uCam; uniform float uR; uniform float uA; uniform float uSeed;
          varying vec3 vW;
          uniform sampler2D uMistT;
          void main() {
            // (the noise comes from the shared cloud picture: two looks a layer, not thirty)
            vec2 p = vW.xz * 0.0085 + vec2(uTime * 0.0032 + uSeed * 0.37, uTime * 0.002 - uSeed * 0.61);
            vec4 w = texture2D(uMistT, p * 0.61 - uTime * 0.0012);
            vec4 q = texture2D(uMistT, p + (w.rg - 0.5) * 0.14);
            float n = clamp(0.47 + (q.r - 0.5) * 0.85 + (q.g - 0.5) * 0.3 + (w.a - 0.5) * 0.3, 0.0, 1.0);
            float dist = length(vW.xz - uCam.xz);
            float edge = 1.0 - smoothstep(uR * 0.6, uR, dist);
            // thinner right round the camera (it is not a wall in your face)
            float nearK = smoothstep(1.5, 7.0, length(vW - uCam));
            float a = uA * smoothstep(0.3, 0.85, n) * edge * nearK;
            float f = 1.0 - exp(-uFogD * uFogD * dist * dist);
            vec3 col = mix(uCol * (0.45 + 0.9 * n * n), uFogC, f * 0.7);
            gl_FragColor = vec4(col, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        transparent: true, depthWrite: false,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2, 1, 1).rotateX(-Math.PI / 2), mat);
      m.position.y = y;
      m.renderOrder = WATER_ORDER + 2 + i;   // (before what glows in it)
      m.frustumCulled = false;
      this.scene.add(m);
      this.mist.push(m);
    });
  }

  // ------------------------------------------------------------------ dead trees: they hold the boughs, the ropes and the cables
  buildTrees() {
    const { level, C } = this;
    const cols = level.colliders;
    const rnd = mulberry32(4243);
    const needs = [];
    for (const c of cols) {
      if (!c.render || c.kind === 'ground') continue;
      if (c.type === 'branch' && c.y + c.hy - BED > 3) needs.push({ x: c.x, y: c.y + c.hy - 0.55, z: c.z, under: true, own: c.id });
    }
    for (const r of level.ropes) needs.push({ x: r.x, y: r.y, z: r.z, over: true, rope: r });
    for (const z of level.zips) {
      needs.push({ x: z.ax - z.ux * 0.8, y: z.ay + 0.5, z: z.az - z.uz * 0.8, over: true });
      needs.push({ x: z.bx + z.ux * 0.8, y: z.by + 0.5, z: z.bz + z.uz * 0.8, over: true });
    }
    const obst = [];
    for (const c of cols) if (c.render && c.kind !== 'ground') { const b = c.bnd || { x: c.x, z: c.z, r: c.br }; obst.push({ x: b.x, z: b.z, r: b.r + 0.6 }); }
    for (const r of level.ropes) for (let k = -3; k <= 9; k++) obst.push({ x: r.x + r.ux * k, z: r.z + r.uz * k, r: 2.2 });
    for (const z of level.zips) for (let t = 0; t <= 1; t += 2 / z.L) obst.push({ x: z.ax + (z.bx - z.ax) * t, z: z.az + (z.bz - z.az) * t, r: 2.2 });
    const G = 12, grid = new Map();
    const key = (i, j) => i * 100003 + j;
    const put = (o) => { const k = key(Math.floor(o.x / G), Math.floor(o.z / G)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(o); };
    for (const o of obst) put(o);
    const clear = (x, z, r) => {
      const i0 = Math.floor((x - r - 4) / G), i1 = Math.floor((x + r + 4) / G), j0 = Math.floor((z - r - 4) / G), j1 = Math.floor((z + r + 4) / G);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const o of grid.get(key(i, j)) || []) if (Math.hypot(o.x - x, o.z - z) < o.r + r + 0.4) return false;
      return true;
    };
    this.treeGrid = { clear, put };
    const trunks = this.trunks;
    const limbs = [];
    // a bough from a trunk to what it holds (it must not go through any other platform)
    const pathOK = pathChecker(cols);
    const limbOf = (t, nd) => {
      const dx = nd.x - t.x, dz = nd.z - t.z, dl = Math.hypot(dx, dz) || 1;
      const ux = dx / dl, uz = dz / dl;
      const from = V(t.x + ux * t.r * 0.7, nd.y + (nd.under ? -1.4 : 0.4), t.z + uz * t.r * 0.7);
      const to = nd.over ? V(nd.x + ux * 0.9, nd.y, nd.z + uz * 0.9) : V(nd.x, nd.y, nd.z);
      const mid = from.clone().lerp(to, 0.55); mid.y += 0.4;
      return { from, mid, to };
    };
    const limbOK = (t, nd) => {
      const r = nd.under ? 0.3 : 0.2, l = limbOf(t, nd);
      return pathOK(l.from, l.mid, r * 1.15, nd.own) && pathOK(l.mid, l.to, r, nd.own);
    };
    for (const nd of needs) {
      const pr = C.project(nd.x, nd.z);
      const near = [];
      for (const t of trunks) {
        const d = Math.hypot(t.x - nd.x, t.z - nd.z) - t.r;
        if (d < 12 && t.top > nd.y + 2) near.push([d, t]);
      }
      near.sort((a, b) => a[0] - b[0]);
      let best = null, spare = null;
      for (const [, t] of near) if (limbOK(t, nd)) { best = t; break; }
      if (!best) {
        const f = C.frame(pr.s);
        const nx = -f.tz, nz = f.tx;
        const sides = pr.d > 0 ? [1, -1] : [-1, 1];
        const r = 0.6 + rnd() * 0.35, top = nd.y + 6 + rnd() * 5;
        out: for (const dist of [5, 7, 9, 11]) for (const sg of sides) for (const along of [0, -3, 3]) {
          const x = nd.x + nx * sg * dist + f.tx * along, z = nd.z + nz * sg * dist + f.tz * along;
          if (!clear(x, z, r)) continue;
          const t = { x, z, r, top, y0: this.groundAt(x, z) - 1.0 };
          if (!limbOK(t, nd)) { if (!spare) spare = t; continue; }
          best = t;
          break out;
        }
        if (!best && near.length) best = near[0][1];
        else if (!best) best = spare;
        if (best && !trunks.includes(best)) { trunks.push(best); put({ x: best.x, z: best.z, r: best.r + 1.5 }); }
      }
      if (!best) continue;
      const { from, to } = limbOf(best, nd);
      limbs.push({ from, to, r: nd.under ? 0.3 : 0.2 });
      if (nd.rope) nd.rope.limb = true;
    }
    const batch = new Batch();
    const band = (x, z) => Math.floor(C.project(x, z).s / 240);
    const bark = 'bark::5a524a';
    for (const t of trunks) {
      const b = band(t.x, t.z), h = t.top - t.y0;
      const g = new THREE.CylinderGeometry(t.r * 0.45, t.r, h, 10, 4, true).translate(t.x, t.y0 + h / 2, t.z);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i) - t.z, p.getX(i) - t.x), y = p.getY(i);
        const k = 1 + 0.08 * Math.sin(a * 5 + t.x) + 0.05 * Math.sin(y * 0.4 + a * 3);
        p.setX(i, t.x + (p.getX(i) - t.x) * k + Math.sin(y * 0.15 + t.z) * 0.15); p.setZ(i, t.z + (p.getZ(i) - t.z) * k);
      }
      g.computeVertexNormals();
      batch.add(b, bark, this.uvTube(g, t.r));
      // bare, crooked limbs at the top (a dead tree)
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + t.z, L = 2 + rnd() * 2.5, y = t.top - 3.5 + k * 0.6;
        const a0 = V(t.x, y, t.z), a1 = V(t.x + Math.cos(a) * L, y + 1.2 + rnd() * 1.5, t.z + Math.sin(a) * L);
        const a2 = a1.clone().add(V(Math.cos(a + 0.8) * L * 0.5, 0.8 + rnd(), Math.sin(a + 0.8) * L * 0.5));
        // (none through a platform)
        if (!pathOK(a0.clone().lerp(a1, Math.min(0.9, t.r / L)), a1, t.r * 0.22) || !pathOK(a1, a2, t.r * 0.1)) continue;
        batch.add(b, bark, this.uvTube(rod(a0, a1, t.r * 0.22, 5), 0.2));
        batch.add(b, bark, this.uvTube(rod(a1, a2, t.r * 0.1, 4), 0.1));
      }
    }
    for (const l of limbs) {
      const b = band(l.to.x, l.to.z);
      const mid = l.from.clone().lerp(l.to, 0.55); mid.y += 0.4;
      batch.add(b, bark, this.uvTube(rod(l.from, mid, l.r * 1.15, 6), l.r));
      batch.add(b, bark, this.uvTube(rod(mid, l.to, l.r, 6), l.r));
      batch.add(b, bark, this.uvTube(new THREE.SphereGeometry(l.r * 1.12, 6, 4).translate(mid.x, mid.y, mid.z), l.r));
      batch.add(b, bark, this.uvTube(new THREE.SphereGeometry(l.r, 6, 4).translate(l.to.x, l.to.y, l.to.z), l.r));
    }
    batch.build(this);
    for (const t of trunks) this.deco.push({ x: t.x, z: t.z, r: t.r });
  }

  // the rails under the sawmill's log carriages
  buildRails() {
    const batch = new Batch();
    for (const c of this.level.colliders) {
      if (c.type !== 'cart' || c.ax === undefined) continue;
      const dx = c.bx - c.ax, dz = c.bz - c.az, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
      const y = (c.foot ? c.foot.y - c.foot.hy : BED) + 0.06;
      const b = Math.floor((c.s || 0) / 240);
      for (const sx of [-1, 1]) {
        const ox = -uz * sx * (c.hx - 0.15), oz = ux * sx * (c.hx - 0.15);
        batch.add(b, 'rail', place(box(0.08, 0.1, L + c.hz * 2 + 1.2, 0, [1, 1]), (c.ax + c.bx) / 2 + ox, y, (c.az + c.bz) / 2 + oz, Math.atan2(ux, uz)));
      }
      for (let t = -c.hz - 0.5; t < L + c.hz + 0.5; t += 0.9) batch.add(b, 'wood::4a3a2c', place(box(c.hx * 2 + 0.4, 0.08, 0.22, 0, [1, 1]), c.ax + ux * t, y - 0.07, c.az + uz * t, Math.atan2(ux, uz)));
    }
    batch.build(this, { shadow: false });
  }

  // ------------------------------------------------------------------ the keys (the jungle's idols)
  buildIdols() {
    const parts = modelParts(M.key, tileOf, [1.6, 1.6, 1.6]);
    const body = merge(parts.map((p) => p.geo));
    const brass = this.lib.get('brass');
    this.idols = this.level.idols.map((d, i) => {
      const g = new THREE.Group();
      g.position.set(d.x, d.y + 0.15, d.z);
      const b = new THREE.Mesh(body, brass); b.castShadow = true; g.add(b);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffc870, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.85 }));
      halo.scale.setScalar(2.2);
      g.add(halo);
      this.scene.add(g);
      return { g, o: g, halo, y: d.y + 0.15, ph: i * 1.3, taken: false };
    });
  }
  // falling into the fog: a puff of mist, no ring on water
  splash(x, y, z, size = 1, color = 0xa8b0bc) { super.splash(x, y, z, size, color === 0xeef6f0 ? 0xa8b0bc : color); }
  idolBurst(i) {
    const it = this.idols[i];
    if (it) this.splash(it.g.position.x, it.g.position.y, it.g.position.z, 0.6, 0xffd070);
  }

  // ------------------------------------------------------------------ the town: what stands beside the way
  buildTown() {
    const { C, level } = this;
    const rnd = mulberry32(1955);
    const batch = new Batch();
    const cols = level.colliders;
    // what the scenery keeps clear of: the platforms, the dead trees, the ropes
    const G = 12, grid = new Map(), key = (i, j) => i * 100003 + j;
    const put = (x, z, r) => { const k = key(Math.floor(x / G), Math.floor(z / G)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push({ x, z, r }); };
    for (const c of cols) if (c.render && c.kind !== 'ground') { const b = c.bnd || { x: c.x, z: c.z, r: c.br }; put(b.x, b.z, b.r + 1.2); }
    for (const t of this.trunks) put(t.x, t.z, t.r + 1.5);
    for (const r of level.ropes) for (let k = -3; k <= 9; k++) put(r.x + r.ux * k, r.z + r.uz * k, 2.5);
    for (const z of level.zips) for (let t = 0; t <= 1; t += 2 / z.L) put(z.ax + (z.bx - z.ax) * t, z.az + (z.bz - z.az) * t, 2.5);
    const clear = (x, z, r) => {
      const i0 = Math.floor((x - r - 8) / G), i1 = Math.floor((x + r + 8) / G), j0 = Math.floor((z - r - 8) / G), j1 = Math.floor((z + r + 8) / G);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const o of grid.get(key(i, j)) || []) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false;
      return true;
    };
    this.townClear = { clear, put };
    // a model at (s, d), facing the way (its front, -y in the modeller, is +z here)
    const solids = this.solids = [];
    const lamps = this.lampSpots = [];
    const putModel = (name, s, d, { r = 4, tint, swap, scale = 1, face = true, yawAdd = 0, solid = null, sink = 0.15 } = {}) => {
      const p = C.toWorld(s, d);
      if (!clear(p.x, p.z, r)) return null;
      const f = C.frame(s);
      // the front towards the way
      const yaw = face ? Math.atan2(-Math.sign(d) * -f.tz, -Math.sign(d) * f.tx) + yawAdd : rnd() * TAU;
      const y = this.groundAt(p.x, p.z) - sink;
      const b = Math.floor(s / 240);
      for (const q of modelParts(M[name], tileOf, [scale, scale, scale])) {
        q.geo.rotateY(yaw).translate(p.x, y, p.z);
        let k = q.mat.replace('TINT', tint || '888888');
        if (swap && swap[k]) k = swap[k];
        batch.add(b, k, q.geo);
      }
      put(p.x, p.z, r);
      if (solid) solids.push({ x: p.x, z: p.z, y0: y, y1: y + solid[1], r: solid[0] });
      return { x: p.x, y, z: p.z, yaw };
    };
    const side = () => (rnd() < 0.5 ? -1 : 1);
    const hwAt = (s) => C.halfW(s);
    // -------- the road in: telephone poles and wires, a few cars left in the ditch
    {
      const poles = [];
      for (let s = PLAN.S0 + 10; s < PLAN.CEMETERY; s += 38) {
        const d = -(hwAt(s) + 3.5);
        const p = putModel('telepole', s, d, { r: 0.8, face: false, yawAdd: 0 });
        if (p) {
          const f = C.frame(s);
          poles.push({ x: p.x, y: p.y, z: p.z, tx: f.tx, tz: f.tz, s });
        }
      }
      // the wires: sagging between the poles (thin dark tubes)
      for (let i = 0; i + 1 < poles.length; i++) {
        const a = poles[i], b = poles[i + 1];
        if (Math.hypot(a.x - b.x, a.z - b.z) > 60) continue;
        for (const o of [-0.55, 0.55]) {
          const pts = [];
          for (let k = 0; k <= 8; k++) {
            const t = k / 8, sag = Math.sin(t * Math.PI) * 0.9;
            pts.push(V(a.x + (b.x - a.x) * t - a.tz * o, a.y + 7.6 + (b.y - a.y) * t - sag, a.z + (b.z - a.z) * t + a.tx * o));
          }
          batch.add(Math.floor(a.s / 240), 'rail', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.018, 3));
        }
      }
    }
    // -------- the main street and the houses: houses and shops both sides, street lights
    {
      const z0 = PLAN.MAIN - 40, z1 = PLAN.CEMETERY - 30;
      for (let s = z0; s < z1; s += 13 + rnd() * 10) {
        for (const sg of [-1, 1]) {
          if (rnd() < 0.18) continue;
          const d = sg * (hwAt(s) + 9 + rnd() * 6);
          const lit = rnd() < 0.62;
          putModel('house', s, d, { r: 6.5, tint: BOARDS[Math.floor(rnd() * BOARDS.length)], swap: lit ? { window: 'windowLit' } : null, solid: [5.5, 8.5] });
          // a mailbox at the front
          if (rnd() < 0.6) putModel('mailbox', s + 3, sg * (hwAt(s) + 2.2), { r: 0.4, tint: PAINT[Math.floor(rnd() * PAINT.length)] });
        }
      }
      // the diner at the start of the main street, the church at its end
      putModel('diner', PLAN.MAIN + 60, hwAt(PLAN.MAIN + 60) + 9, { r: 10, solid: [8, 4.5] });
      putModel('church', PLAN.HOUSES - 50, -(hwAt(PLAN.HOUSES - 50) + 12), { r: 12, solid: [6, 20] });
      // street lights, both sides in turn
      let k = 0;
      for (let s = PLAN.MAIN - 20; s < PLAN.CEMETERY; s += 26) {
        const sg = k++ % 2 ? 1 : -1;
        const d = sg * (hwAt(s) + 1.6);
        const p = putModel('streetlight', s, d, { r: 0.6, yawAdd: Math.PI });
        if (p) {
          // the head hangs out towards the way (+y in the modeller, -z here, turned to the way)
          const f = C.frame(s), nx = -f.tz * -sg, nz = f.tx * -sg;
          lamps.push({ x: p.x + nx * 1.4, y: p.y + 5.85, z: p.z + nz * 1.4, s, flick: rnd() < 0.22 });
        }
      }
    }
    // the street lights' heads: turned towards the way (they were placed facing it)
    // -------- the cemetery: stones in rows, an iron fence along the way, dead trees
    {
      const stones = [];
      for (let s = PLAN.CEMETERY - 20; s < PLAN.FOREST - 10; s += 2.6) {
        for (let n = 0; n < (this.low ? 2 : 4); n++) {
          const sg = side();
          const d = sg * (hwAt(s) + 2 + rnd() * 26);
          const p = C.toWorld(s + rnd() * 2, d);
          if (!clear(p.x, p.z, 0.6)) continue;
          put(p.x, p.z, 0.6);
          const f = C.frame(s);
          const yaw = Math.atan2(f.tx, f.tz) + Math.PI / 2 * sg + (rnd() - 0.5) * 0.4;
          stones.push({ x: p.x, z: p.z, y: this.groundAt(p.x, p.z) - 0.1, yaw, tilt: (rnd() - 0.5) * 0.25, s: 0.8 + rnd() * 0.5, sd: s });
        }
      }
      const parts = modelParts(M.gravestone, tileOf);
      for (const st of stones) for (const q of parts) {
        const g = q.geo.clone().scale(st.s, st.s, st.s).rotateZ(st.tilt).rotateY(st.yaw).translate(st.x, st.y, st.z);
        batch.add(Math.floor(st.sd / 240), q.mat, g);
      }
      for (let s = PLAN.CEMETERY; s < PLAN.FOREST - 20; s += 4.2) for (const sg of [-1, 1]) {
        const d = sg * (hwAt(s) + 1.2);
        const p = C.toWorld(s, d);
        if (!clear(p.x, p.z, 1.5)) continue;
        const f = C.frame(s);
        for (const q of modelParts(M.fence, tileOf)) batch.add(Math.floor(s / 240), q.mat, q.geo.rotateY(Math.atan2(f.tx, f.tz) - Math.PI / 2).translate(p.x, this.groundAt(p.x, p.z) - 0.05, p.z));
      }
      putModel('gatepost', PLAN.CEMETERY - 6, hwAt(PLAN.CEMETERY) + 1.6, { r: 1.2, scale: 0.6 });
      putModel('gatepost', PLAN.CEMETERY - 6, -(hwAt(PLAN.CEMETERY) + 1.6), { r: 1.2, scale: 0.6 });
    }
    // -------- the sawmill
    {
      for (const s of [PLAN.MILL + 120, PLAN.MILL + 520, PLAN.MILL + 900]) {
        const sg = side();
        putModel('sawmill', s, sg * (hwAt(s) + 14), { r: 12, solid: [10, 8] });
      }
      for (let s = PLAN.MILL; s < PLAN.TOWERS; s += 40 + rnd() * 30) {
        const sg = side();
        putModel(rnd() < 0.5 ? 'logpile' : 'crates', s, sg * (hwAt(s) + 3 + rnd() * 8), { r: 2.2, face: false, scale: 1.1 });
      }
    }
    // -------- the water tower by the big zip line, more towers on the ridge
    {
      const s = T.BIGZIP.FROM - 4;
      putModel('watertower', s, hwAt(s) + 9, { r: 6, solid: [4.5, 25] });
      for (const s2 of [PLAN.TOWERS + 160, PLAN.TOWERS + 640, PLAN.END - 200]) putModel('watertower', s2, -(hwAt(s2) + 22), { r: 6, scale: 0.9 });
    }
    batch.build(this);
    // the lamps: the street's, and the lanterns on the platforms (the real lights are a few, moved to the nearest)
    this.lampGlows = lamps.map((l) => ({ ...l, beam: 1, size: 1, on: 1 }));
    for (const c of cols) {
      if (c.type !== 'lamp') continue;
      // (the lantern hangs at +y in the modeller: -z here, the pillar not turned)
      this.lampGlows.push({ x: c.x, y: c.y - c.hy + (c.hy * 2) * (1.78 / 3), z: c.z - 1.5 * c.r, s: c.s, flick: hash(c.id, 3) < 0.25, beam: 0, size: 0.7, on: 1 });
    }
    this.buildLampGlow();
  }

  // what you see of a lamp's light: its halo, the cone it cuts in the mist, the pool on the ground. All the lamps in one draw.
  buildLampGlow() {
    const L = this.lampGlows, n = L.length;
    if (!n) return;
    // part: 0 the halo (turned to you), 1 the cone, 2 the pool; pos: on a unit cone / quad
    const pos = [], part = [], idx = [];
    const quad = (p) => { const b = pos.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 0); part.push(p); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    quad(0); quad(2);
    const SEG = 14, b0 = pos.length / 3;
    for (let i = 0; i <= SEG; i++) { const a = i / SEG * TAU; for (const y of [0, 1]) { pos.push(Math.cos(a), y, Math.sin(a)); part.push(1); } }
    for (let i = 0; i < SEG; i++) { const a = b0 + i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
    g.setIndex(idx);
    const at = new Float32Array(n * 4), k = new Float32Array(n * 3);
    L.forEach((l, i) => { at.set([l.x, l.y, l.z, l.y - this.groundAt(l.x, l.z)], i * 4); k.set([1, l.beam, l.size], i * 3); });
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
    g.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 3));
    g.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uFogD: this.mistU.uFogD, uDawn: { value: 0 } },
      vertexShader: `attribute float aPart; attribute vec4 aAt; attribute vec3 aK;
        varying vec3 vQ; varying float vPart, vA, vRim;
        uniform float uFogD, uDawn;
        void main() {
          vec3 p; vQ = position; vPart = aPart; vRim = 1.0;
          float D = distance(cameraPosition, aAt.xyz), on = aK.x * (1.0 - uDawn);
          vA = on * exp(-uFogD * uFogD * D * D * 0.55);
          if (aPart < 0.5) {
            vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
            p = aAt.xyz + (r * position.x + u * position.y) * 2.1 * aK.z;
          } else if (aPart < 1.5) {
            // the cone: from the lamp's glass to the ground
            float R = mix(0.22, 0.52 * aAt.w, position.y);
            p = aAt.xyz + vec3(position.x * R, -0.12 - position.y * (aAt.w - 0.1), position.z * R);
            vec3 V = normalize(cameraPosition - p), N = normalize(vec3(position.x, 0.45, position.z));
            vRim = pow(abs(dot(V, N)), 1.6);
            vA *= aK.y;
          } else {
            float R = mix(1.6, 0.85 * aAt.w, aK.y);
            p = vec3(aAt.x + position.x * R, aAt.y - aAt.w + 0.14, aAt.z + position.y * R);
            vA *= step(aAt.w, 14.0) * mix(0.0, 1.0, aK.y);
          }
          gl_Position = vA > 0.004 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `varying vec3 vQ; varying float vPart, vA, vRim;
        void main() {
          float a; vec3 c = vec3(1.0, 0.62, 0.28);
          if (vPart < 0.5) { float d = length(vQ.xy); a = pow(max(0.0, 1.0 - d), 2.6) * 0.8 + smoothstep(0.16, 0.05, d) * 0.9; c = mix(c, vec3(1.0, 0.88, 0.66), smoothstep(0.35, 0.0, d)); }
          else if (vPart < 1.5) a = vRim * pow(1.0 - vQ.y, 1.5) * 0.34;
          else { float d = length(vQ.xy); a = pow(max(0.0, 1.0 - d), 1.7) * 0.42; }
          gl_FragColor = vec4(c * a * vA, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    });
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false;
    m.renderOrder = 9;                          // (over the mist)
    this.scene.add(m);
    this.lampMesh = m;
    this.lampOn = g.attributes.aK;
    this.lampOn.setUsage(THREE.DynamicDrawUsage);
  }

  // ------------------------------------------------------------------ the forest: dark firs everywhere off the way, thick in the deep forest
  buildForest() {
    const { C } = this;
    const rnd = mulberry32(2025);
    const forest = new Forest(rnd);
    const clear = this.townClear.clear, put = this.townClear.put;
    const N = Math.round((this.low ? 4200 : this.quality === 'high' ? 9000 : 6500) * (C.S1 - C.S0) / 9300);
    const area = (s) => 'b' + Math.floor(s / 200);
    const pineC = (k) => new THREE.Color().setHSL(0.36 + rnd() * 0.06, 0.25 + rnd() * 0.15, 0.1 + rnd() * 0.06 * k);
    for (let n = 0; n < N; n++) {
      const s = C.S0 + rnd() * (C.S1 - C.S0);
      const sg = rnd() < 0.5 ? -1 : 1;
      const deep = s > PLAN.FOREST - 80 && s < PLAN.MILL + 60;
      const street = s > PLAN.MAIN && s < PLAN.CEMETERY;
      const cem = s > PLAN.CEMETERY && s < PLAN.FOREST;
      // the town: trees only behind the houses; the cemetery: a few
      if ((street || cem) && rnd() < 0.55) continue;
      const near = deep ? 2.5 : street ? 24 : cem ? 30 : 6;
      const e = near + Math.pow(rnd(), deep ? 1.1 : 0.85) * 150;
      const d = sg * (C.halfW(s) + e);
      const p = C.toWorld(s, d);
      const y = this.groundAt(p.x, p.z);
      const big = 2.4 + rnd() * 2.2 + (deep ? 1.0 : 0);
      if (!clear(p.x, p.z, 1.2)) continue;
      const far = e > 60;
      const kind = rnd() < (street ? 0.5 : 0.12) ? (far ? 'oakLo' : 'oak') : (far ? 'pineLo' : 'pine');
      const tint = kind.startsWith('pine') ? pineC(1) : new THREE.Color().setHSL(0.22, 0.2, 0.09 + rnd() * 0.05);
      forest.add(kind, p.x, y - 0.2, p.z, kind.startsWith('pine') ? big * 1.25 : big * 0.9, area(s), 1, 1, tint);
      if (e < 30) put(p.x, p.z, 1.2);
    }
    // dead bushes and undergrowth along the edges of the way
    for (let n = 0; n < N * 0.35; n++) {
      const s = C.S0 + rnd() * (C.S1 - C.S0);
      const d = (rnd() < 0.5 ? -1 : 1) * (C.halfW(s) + 1.5 + rnd() * 14);
      const p = C.toWorld(s, d);
      if (!clear(p.x, p.z, 0.8)) continue;
      forest.add('bush', p.x, this.groundAt(p.x, p.z) - 0.1, p.z, 0.8 + rnd() * 1.2, area(s), 1, 1, new THREE.Color().setHSL(0.2 + rnd() * 0.08, 0.22, 0.08 + rnd() * 0.05));
    }
    const fol = foliageMaterial();
    this.foliage = fol;
    this.plants = forest.build(this.scene, fol.material);
    forest.setupLod(this.low ? { far: 110, hide: ['bush'], hideAt: 80 } : { far: 140, hide: ['bush'], hideAt: 110 });
    this.forest = forest;
    for (const m of this.plants) this.farOf(m, true);
  }

  // ------------------------------------------------------------------ eyes in the dark between the trees: they open, watch you, and close
  buildEyes() {
    const N = this.low ? 4 : 7;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3));
    this.eyes = new THREE.Points(g, new THREE.PointsMaterial({ map: this.glow, color: 0xfff2b0, size: 0.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.9, fog: false }));
    this.eyes.frustumCulled = false;
    this.scene.add(this.eyes);
    this.eyeData = Array.from({ length: N }, (_, i) => ({ t: -i * 2.5, x: 0, y: -100, z: 0, life: 0 }));
  }
  updateEyes(dt, f, cam) {
    const p = this.eyes.geometry.attributes.position;
    const C = this.C;
    // most in the deep forest and the cemetery, now and then in the town
    const s = this.hs;
    const rate = s > PLAN.FOREST - 100 && s < PLAN.MILL ? 1 : s > PLAN.CEMETERY && s < PLAN.FOREST ? 0.7 : s < PLAN.TOWERS ? 0.3 : 0.1;
    this.eyeData.forEach((e, i) => {
      e.t += dt;
      if (e.t > e.life) {
        // somewhere new, off the way, a little ahead, out where the light does not reach
        if (Math.random() > rate * 0.5) { e.t = e.life - 1.5 - Math.random() * 3; e.y = -100; }
        else {
          const sg = Math.random() < 0.5 ? -1 : 1;
          const ss = s + 10 + Math.random() * 40;
          const q = C.toWorld(ss, sg * (C.halfW(ss) + 10 + Math.random() * 22));
          e.x = q.x; e.z = q.z; e.y = this.groundAt(q.x, q.z) + 0.6 + Math.random() * 1.2;
          e.yaw = Math.atan2(f.x - q.x, f.z - q.z);
          e.t = 0; e.life = 2.5 + Math.random() * 4;
        }
      }
      // they close when you come near
      const near = (e.x - f.x) ** 2 + (e.z - f.z) ** 2 < 14 * 14;
      const open = e.y > -50 && !near && e.t > 0 && e.t < e.life;
      // a blink now and then
      const blink = open && ((e.t * 1.7 + i) % 3.1) > 0.12;
      const ox = Math.cos(e.yaw || 0) * 0.13, oz = -Math.sin(e.yaw || 0) * 0.13;
      p.setXYZ(i * 2, blink ? e.x + ox : 0, blink ? e.y : -200, blink ? e.z + oz : 0);
      p.setXYZ(i * 2 + 1, blink ? e.x - ox : 0, blink ? e.y : -200, blink ? e.z - oz : 0);
    });
    p.needsUpdate = true;
    void cam;
  }

  // ------------------------------------------------------------------ the lights: a lantern round the hero, the street lights near you
  buildTownLights() {
    this.heroLight = new THREE.PointLight(0xffd8a8, 9, 11, 1.6);
    this.heroLight.castShadow = false;
    this.scene.add(this.heroLight);
    const n = this.low ? 0 : this.quality === 'high' ? 3 : 2;
    this.lampLights = [];
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight(0xffb870, 0, 18, 1.4);
      this.scene.add(l);
      this.lampLights.push(l);
    }
    this.lampT = 0;
  }

  // ------------------------------------------------------------------ the camera keeps out of the land, the trees and the houses
  sweep(ox, oy, oz, dx, dy, dz, t) {
    const r = super.sweep(ox, oy, oz, dx, dy, dz, t);
    let lim = r;
    for (const h of this.nearSolids || []) {
      for (let s = 0.3; s < lim; s += 0.35) {
        const x = ox + dx * s, y = oy + dy * s, z = oz + dz * s;
        if (y < h.y0 || y > h.y1) continue;
        if ((x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r) { lim = Math.max(0.2, s - 0.4); break; }
      }
    }
    return lim;
  }

  // ------------------------------------------------------------------ per frame
  apply(s, camera) {
    super.apply(s, camera);
    // the mist takes the moonlight's colour, warmer at the dawn
    if (this.mistU) {
      const dawn = smooth(PLAN.TOWERS + 400, PLAN.END + 40, this.hs);
      this.mistU.uCol.value.setRGB(0.27, 0.34, 0.44).lerp(new THREE.Color(0.85, 0.66, 0.62), dawn);
      this.mistU.uFogC.value.copy(this.fog.color);
      this.mistU.uFogD.value = this.fog.density;
    }
    this.hemi.intensity = 0.75;
    this.hemi.color.setHex(0x86a0d8);
    this.hemi.groundColor.setHex(0x20242c);
  }
  updateExtras(dt, camera, focus) {
    const f = focus || camera.position;
    const cam = camera.position;
    this.uTime.value = this.time;
    this.fogCull(cam);
    this.terrainLod.update(cam);
    this.forest.updateLod(cam);
    // the sky things go with the camera
    const dawn = smooth(PLAN.END - 500, PLAN.END + 40, this.hs);
    for (const m of this.mist) m.position.set(Math.round(cam.x / 4) * 4, m.position.y, Math.round(cam.z / 4) * 4);
    this.mistU.uCam.value.copy(cam);
    // the hero's lantern
    const hp = this.heroPos || f;
    // (on the camera's side of the hero, up a little: it lights the side of
    // the hero, and of the platforms round them, that the player sees)
    const ldx = cam.x - hp.x, ldz = cam.z - hp.z, ll = Math.hypot(ldx, ldz) || 1;
    this.heroLight.position.set(hp.x + (ldx / ll) * 1.4, hp.y + 2.0, hp.z + (ldz / ll) * 1.4);
    this.heroLight.intensity = 9 * (1 - dawn * 0.7);
    // the nearest street lights get the real lights; some of them flicker
    const t = this.time;
    let blink = false;
    this.lampGlows.forEach((L, i) => {
      if (!L.flick || (L.x - f.x) ** 2 + (L.z - f.z) ** 2 > 150 * 150) return;
      const k = Math.sin(t * 13 + L.x) * Math.sin(t * 7.3 + L.z);
      const on = k > 0.55 || (Math.sin(t * 0.7 + L.s) > 0.6 && Math.random() < 0.3) ? 0.15 : 1;
      if (on !== L.on) { L.on = on; this.lampOn.array[i * 3] = on; blink = true; }
    });
    if (blink) this.lampOn.needsUpdate = true;
    if (this.lampMesh) this.lampMesh.material.uniforms.uDawn.value = dawn * 0.85;
    this.lampT -= dt;
    if (this.lampT <= 0 && this.lampLights.length) {
      this.lampT = 0.4;
      const near = this.lampGlows.filter((l) => (l.x - f.x) ** 2 + (l.z - f.z) ** 2 < 60 * 60).sort((a, b) => ((a.x - f.x) ** 2 + (a.z - f.z) ** 2) - ((b.x - f.x) ** 2 + (b.z - f.z) ** 2));
      this.lampLights.forEach((l, i) => { l.userData.lamp = near[i] || null; });
    }
    for (const l of this.lampLights) {
      const L = l.userData.lamp;
      if (!L) { l.intensity = 0; continue; }
      l.position.set(L.x, L.y - 0.4, L.z);
      l.intensity = 30 * L.on * (1 - dawn);
    }
    // the houses near the camera (for the camera's sweep), the trees too
    if (!this.trunkT || this.time - this.trunkT > 0.5) {
      this.trunkT = this.time;
      this.nearTrunks = this.trunks.filter((tr) => (tr.x - cam.x) ** 2 + (tr.z - cam.z) ** 2 < 30 * 30);
      this.nearSolids = this.solids.filter((h) => (h.x - cam.x) ** 2 + (h.z - cam.z) ** 2 < 40 * 40);
    }
    this.updateRopes(dt);
    this.updateZips(dt);
    this.updateIdols(f);
    this.updateEyes(dt, f, cam);
    this.updateSplashes(dt);
    this.updateBirds([
      { r: 40, y: f.y + 20, w: 0.09, a0: 0, cx: f.x + 10, cz: f.z - 25 },
      { r: 65, y: f.y + 30, w: -0.06, a0: 2, cx: f.x - 20, cz: f.z - 50 },
    ]);
  }
}
