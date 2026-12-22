// The realistic world: physically based materials, a real sky with a sun that
// sinks towards sunset as you climb, soft shadows, a city at the foot of the
// tower, a layer of clouds to climb through, distant mountains, snow at the top.
import * as THREE from 'three';
import { SkyDome } from './skyDome.js';
import { fxTexture } from './fxTextures.js';
import { LOOK } from './look.js';
import { bakeTextures, TOWER_SETS } from './textures.js';
import { MaterialLib, PAINT, RIM, ROOMS, buildPlatforms, updatePlatforms, rod, DrawCull, DRAW_DIST } from './platforms.js';
import { Forest, foliageMaterial } from './vegetation.js';
import { annulus, box, cylinder, merge, place } from './geometry.js';
import { addSolid, collider, extentAlong, SPIRE_H, TY } from '../level.js';
import { poleSpot, poleSolid, POLE_OUT } from '../flagPole.js';
import { makeCloth, poleGeometry, poleMaterial } from './flag.js';
import { radialDisc } from '../disc.js';
import { mulberry32 } from '../rng.js';

const C = (hex) => new THREE.Color(hex);
const WHITE = C('#ffffff'), SHADE = C('#8fa3bd'), CLOUDFOG = C('#e9ecef'), RIMSKY = C('#bcd4ff');
const tmpA = C(0), tmpB = C(0);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Look of the world by height. Values between keys are blended.
const KEYS = [
  { y: 0, elev: 52, azim: 200, turb: 1.9, ray: 1.7, mie: 0.004, mieG: 0.8, sun: '#fff1de', sunI: 2.6, env: 0.65, fog: '#a9c3df', fogD: 0.0024, exp: 0.52, cov: 0.32 },
  { y: TY(45), elev: 44, azim: 205, turb: 2.1, ray: 1.6, mie: 0.004, mieG: 0.8, sun: '#ffeeda', sunI: 2.5, env: 0.65, fog: '#adc4dd', fogD: 0.0022, exp: 0.52, cov: 0.36 },
  { y: TY(90), elev: 33, azim: 210, turb: 2.8, ray: 1.3, mie: 0.005, mieG: 0.82, sun: '#ffe2c0', sunI: 2.45, env: 0.62, fog: '#c4ccd4', fogD: 0.0022, exp: 0.5, cov: 0.4 },
  { y: TY(135), elev: 20, azim: 215, turb: 3.6, ray: 1.6, mie: 0.006, mieG: 0.85, sun: '#ffcf9a', sunI: 2.4, env: 0.6, fog: '#d8cfc8', fogD: 0.0018, exp: 0.5, cov: 0.3 },
  { y: TY(180), elev: 10, azim: 220, turb: 5.0, ray: 2.2, mie: 0.007, mieG: 0.88, sun: '#ffb27a', sunI: 2.3, env: 0.58, fog: '#e2bca6', fogD: 0.0013, exp: 0.52, cov: 0.22 },
  { y: TY(225), elev: 5, azim: 224, turb: 6.0, ray: 2.6, mie: 0.008, mieG: 0.9, sun: '#ff9a5c', sunI: 2.2, env: 0.55, fog: '#d9a38f', fogD: 0.0011, exp: 0.55, cov: 0.18 },
];
prepareKeys(KEYS);

export function prepareKeys(keys) {
  for (const k of keys) { k.sunC = C(k.sun); k.fogC = C(k.fog); }
  return keys;
}
export function sampleKeys(keys, h) {
  let i = 0;
  while (i < keys.length - 2 && h > keys[i + 1].y) i++;
  const a = keys[i], b = keys[i + 1];
  const k = smooth(a.y, b.y, h);
  const o = {};
  for (const key of ['elev', 'azim', 'turb', 'ray', 'mie', 'mieG', 'sunI', 'env', 'fogD', 'exp', 'cov']) o[key] = lerp(a[key], b[key], k);
  o.sunC = a.sunC.clone().lerp(b.sunC, k);
  o.fogC = a.fogC.clone().lerp(b.fogC, k);
  return o;
}

const CLOUD_Y = TY(121); // centre of the cloud deck that the climb passes through

export function cloudTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const rnd = mulberry32(77);
  for (let i = 0; i < 26; i++) {
    const x = 128 + (rnd() - 0.5) * 140, y = 140 + (rnd() - 0.5) * 70 - Math.abs(rnd() - 0.5) * 40;
    const r = 30 + rnd() * 46;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(0.55, 'rgba(255,255,255,0.28)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function glowTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.2, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

export const NOISE_GLSL = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

export class RealWorld {
  constructor(scene, level, renderer, { quality = 'medium' } = {}) {
    this.scene = scene;
    this.level = level;
    this.renderer = renderer;
    this.quality = quality;
    this.time = 0;
    this.hs = 0;
    this.shadows = this.useShadows(quality);
    Forest.density = quality === 'low' ? 0.6 : quality === 'high' ? 1.25 : 1;

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.52;
    renderer.shadowMap.enabled = this.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const sets = bakeTextures(renderer, quality === 'low' ? 256 : 512, this.textureNames());
    this.sets = sets;
    this.lib = new MaterialLib(sets);

    this.fog = new THREE.FogExp2(0xb9c8d6, 0.004);
    scene.fog = this.fog;

    this.keys = this.skyKeys();
    this.buildSky();
    this.buildLights();
    this.build();
    this.bakeEnvironments();
    this.apply(this.sample(this.hs), null);
    this.trackGpu();
  }

  // ------------------------------------------------------------------ what a map overrides
  useShadows(quality) { return quality !== 'low'; }   // real shadows (the sky map draws none)
  skyKeys() { return KEYS; }
  textureNames() { return TOWER_SETS; }
  sample(h) { return sampleKeys(this.keys, h); }
  // how far along the map the focus is (the sky keys are indexed by it)
  progressOf(focus, camera) { return focus ? focus.y : camera.position.y; }
  cloudAt(h) { return Math.exp(-Math.pow((h - CLOUD_Y) / 7, 2)); }
  // draw distance of the platforms (m)
  drawDist() { return DRAW_DIST[this.quality] || DRAW_DIST.medium; }

  build() {
    const { scene, level } = this;
    this.buildCity();
    this.buildMountains();
    this.buildSpire();
    const { dyn, statics } = buildPlatforms(scene, level, this.lib);
    this.dyn = dyn;
    this.cull = new DrawCull(dyn, statics);
    for (const m of this.marks) this.cull.items.push({ o: m, x: 0, y: m.position.y, z: 0, r: 4, d: null });
    this.buildCheckpoints();
    for (const f of this.flags) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y + 1.8, z: f.g.position.z, r: 2.5, d: null, small: true });
    this.buildGoal();
    this.buildClouds();
    this.buildParticles();
    this.buildBirds();
  }

  // ------------------------------------------------------------------ sky
  buildSky() {
    this.renderer.fxSmall = this.quality === 'low';
    this.dome = new SkyDome(this.renderer, { night: this.isNight() });
    this.sky = this.dome.mesh;
    this.scene.add(this.sky);
    this.sunDir = new THREE.Vector3();
  }

  buildLights() {
    const sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.castShadow = this.shadows;
    const S = this.quality === 'high' ? 24 : 18;
    const size = this.quality === 'high' ? 2048 : 1024;
    sun.shadow.mapSize.set(size, size);
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 160 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.035;
    sun.shadow.radius = 3;
    this.shadowSpan = S * 2;
    this.scene.add(sun, sun.target);
    this.sun = sun;
    // a faint fill from the sky for areas the environment map misses
    this.hemi = new THREE.HemisphereLight(0xbcd4ff, 0x5a5048, 0.25);
    this.scene.add(this.hemi);
  }

  // (a map at night: its own sky, skyDome.js)
  isNight() { return false; }

  bakeEnvironments() {
    // one environment map per altitude key, rendered from the sky itself
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    const sky = new THREE.Mesh(this.sky.geometry, this.sky.material);
    sky.scale.setScalar(50);
    envScene.add(sky);
    const u = this.sky.material.uniforms;
    this.envs = [];
    for (const k of this.keys) {
      const s = this.sample(k.y);
      this.setSkyUniforms(u, s, true);
      if (u.uCloudLit) {                      // (a sky of the shared kind, skyDome.js)
        this.cloudLight(u, s);
        // (from below: the light the land throws back)
        const up = Math.max(0, Math.sin(THREE.MathUtils.degToRad(s.elev)));
        u.uFogColor.value.copy(LOOK.groundC).multiplyScalar(0.08 + 0.16 * s.sunI * up).lerp(tmpA.copy(s.fogC).multiplyScalar(0.55), 0.4);
        u.uFogSun.value.copy(u.uFogColor.value);
        u.uGrey.value = LOOK.grey;
        u.uDisc.value = 0;                    // (the sun itself is the light, not a reflection of it)
      }
      const rt = pmrem.fromScene(envScene, 0.02, 0.1, 200);
      this.envs.push(rt.texture);
    }
    if (u.uDisc) { u.uDisc.value = 1; u.uGrey.value = 0; }
    pmrem.dispose();
    this.envIndex = -1;
  }

  setSkyUniforms(u, s, forEnv = false) {
    const phi = THREE.MathUtils.degToRad(90 - s.elev), theta = THREE.MathUtils.degToRad(s.azim);
    this.sunDir.setFromSphericalCoords(1, phi, theta);
    u.uSunDir.value.copy(this.sunDir);
    u.uSunC.value.copy(s.sunC);
    u.uCover.value = forEnv ? s.cov * 0.6 : s.cov;
    u.uFogColor.value.copy(s.fogC);
    this.dome.setLight(THREE.MathUtils.degToRad(s.elev), s, forEnv);
  }
  // the clouds: lit by the sun's colour, their shaded side the colour of the haze and the sky
  cloudLight(u, s) {
    const day = smooth(-6, 8, s.elev);
    u.uCloudLit.value.copy(s.sunC).lerp(WHITE, 0.45).multiplyScalar(0.06 + 1.55 * day);
    u.uCloudShade.value.copy(s.fogC).lerp(SHADE, 0.45).multiplyScalar(0.05 + 0.62 * day);
  }

  // ------------------------------------------------------------------ city
  buildCity() {
    const lib = this.lib, rnd = mulberry32(4242);
    const level = this.level;
    const statics = new Map();
    const add = (mat, geo) => { if (!statics.has(mat)) statics.set(mat, []); statics.get(mat).push(geo); };
    const solid = (o) => { const c = collider({ ...o, render: false, pattern: 5 }); c.id = level.colliders.length; level.colliders.push(c); };

    // ground: asphalt everywhere, a paved plaza around the tower, kerbs.
    // Every flat layer of the plaza is its own ring at the same height, so no
    // two surfaces lie on top of each other: far away, layers a centimetre
    // apart flicker on phones (too little depth precision to tell them apart).
    // (made of small triangles: see disc.js for why one big quad shimmers)
    const ground = radialDisc(1500, 56, 96, 6);
    const asphalt = lib.get('asphalt');
    // the street level sits a little lower and is pushed back in depth, so the
    // pavements, parks and plaza always win against it
    asphalt.polygonOffset = true; asphalt.polygonOffsetFactor = 2; asphalt.polygonOffsetUnits = 6;
    const gm = new THREE.Mesh(ground, asphalt);
    gm.position.y = -0.04;
    gm.receiveShadow = true;
    this.scene.add(gm);
    const PY = 0.05; // plaza level
    const pt = lib.tile('pavers'), ct = lib.tile('concrete'), st = lib.tile('stone');
    add('pavers', annulus(6.8, 36, PY, pt));
    add('pavers', annulus(42.4, 44, PY, pt));
    add('concrete', annulus(44, 44.38, PY, ct));
    add('concrete', place(cylinder(44.4, 0.14, 0.02, ct, 128, 0, 0, false), 0, PY - 0.07, 0));
    // a ring of lawn with the trees around the tower
    const lawnRing = annulus(36, 42.4, PY, [3, 3]);
    add('grass', lawnRing);
    for (const rr of [36, 42.4]) add('concrete', place(new THREE.TorusGeometry(rr, 0.09, 4, 128).rotateX(Math.PI / 2).scale(1, 0.6, 1), 0, 0.06, 0));
    // plinth of the tower with three stone steps around it
    add('stone', place(cylinder(4.6, 1.2, 0.08, st, 48), 0, 0.6, 0));
    solid({ shape: 'cyl', r: 4.6, hy: 0.6, x: 0, y: 0.6, z: 0, kind: 'plinth' });
    for (let i = 0; i < 3; i++) {
      const ro = 5.4 + i * 0.7, ri = i ? ro - 0.7 : 4.5, top = 0.155 - i * 0.035;
      add('stone', annulus(ri, ro - 0.015, top, st));
      add('stone', place(cylinder(ro, top - 0.02, 0.015, st, 128, 0, 0, false), 0, (top + 0.02) / 2, 0));
    }

    // greenery on the lawn ring: trees, conifers, a hedge, flower beds, grass
    const forest = new Forest(rnd);
    const dense = this.quality !== 'low';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + 0.07;
      const r = 39 + (i % 2) * 2.2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.85 + rnd() * 0.45;
      forest.add('oak', x, 0.05, z, s, 'plaza');
      solid({ shape: 'cyl', r: 0.3, hy: 1.6, x, y: 1.6, z, kind: 'tree' });
      // a conifer and a flower bed between every two trees
      const b = a + Math.PI / 22, rb = 39.6 + (i % 2 ? -0.9 : 0.9);
      if (i % 2 === 0) {
        const px = Math.cos(b) * 41.2, pz = Math.sin(b) * 41.2;
        forest.add('pine', px, 0.05, pz, 0.8 + rnd() * 0.4, 'plaza');
        solid({ shape: 'cyl', r: 0.25, hy: 1.2, x: px, y: 1.2, z: pz, kind: 'tree' });
      } else {
        for (let k = 0; k < 4; k++) {
          const ang = b + (k - 1.5) * 0.024;
          forest.add('flowers', Math.cos(ang) * rb, 0.05, Math.sin(ang) * rb, 0.55 + rnd() * 0.2, 'plaza', 1.3, 0.8);
        }
      }
    }
    // a low clipped hedge along the inner edge of the lawn
    for (let a = 0; a < Math.PI * 2; a += 1.25 / 36.8) {
      forest.add('bush', Math.cos(a) * 36.8, 0.02, Math.sin(a) * 36.8, 0.62 + rnd() * 0.1, 'plaza', 1.25, 0.9);
    }
    // grass tufts on the lawn
    for (let i = 0; i < (dense ? 1800 : 600); i++) {
      const a = rnd() * Math.PI * 2, r = 36.4 + rnd() * 5.8;
      forest.add('tuft', Math.cos(a) * r, 0.05, Math.sin(a) * r, 0.8 + rnd() * 0.9, 'plaza');
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.26, r = 43;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      add('painted:' + PAINT.dark, place(cylinder(0.08, 5, 0.01, [1, 1], 10), x, 2.6, z));
      add('painted:' + PAINT.dark, place(box(0.9, 0.12, 0.3, 0.03, [1, 1]), x - Math.cos(a) * 0.35, 5.1, z - Math.sin(a) * 0.35, -a + Math.PI / 2));
    }

    // buildings on a street grid, taller further out
    const facades = ['glassFacade', 'brickFacade', 'panelFacade'];
    const roofExtras = [];
    const STEP = 34, ROAD = 10;
    for (let gx = -9; gx <= 9; gx++) {
      for (let gz = -9; gz <= 9; gz++) {
        const cx = gx * STEP, cz = gz * STEP;
        const dist = Math.hypot(cx, cz);
        if (dist < 62 || dist > 330) continue;
        const bw0 = STEP - ROAD;
        if (dist < 270 && rnd() < (dist < 120 ? 0.24 : 0.3)) {
          // a park: a kerb all round, four lawns between two crossing paths.
          // The pieces sit side by side, never on top of each other.
          const ct = lib.tile('concrete'), pt = lib.tile('pavers'), E = bw0 / 2, K = 1.5, PW = 1.1, L = E - PW;
          for (const sgn of [-1, 1]) {
            add('pave', place(box(bw0 + 2 * K, 0.19, K, 0, ct), cx, -0.005, cz + sgn * (E + K / 2)));
            add('pave', place(box(K, 0.19, bw0, 0, ct), cx + sgn * (E + K / 2), -0.005, cz));
          }
          add('pavers', place(box(bw0, 0.16, 2 * PW, 0, pt), cx, 0.0, cz));
          for (const sgn of [-1, 1]) add('pavers', place(box(2 * PW, 0.16, L, 0, pt), cx, 0.0, cz + sgn * (PW + L / 2)));
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
            const lx = cx + sx * (PW + L / 2), lz = cz + sz * (PW + L / 2);
            const lg = new THREE.PlaneGeometry(L, L).rotateX(-Math.PI / 2);
            const lu = lg.attributes.uv, lp = lg.attributes.position;
            for (let i = 0; i < lp.count; i++) lu.setXY(i, (lp.getX(i) + lx) / 3, (lp.getZ(i) + lz) / 3);
            add('grass', place(lg, lx, 0.05, lz));
          }
          const area = Forest.area(cx, cz), near = dist < 150;
          const spot = () => { let x, z; do { x = (rnd() - 0.5) * bw0 * 0.86; z = (rnd() - 0.5) * bw0 * 0.86; } while (Math.abs(x) < 2.2 || Math.abs(z) < 2.2); return [cx + x, cz + z]; };
          for (let k = 0; k < (near ? 14 : 13); k++) {
            const [x, z] = spot(), r = rnd();
            const kind = near ? (r < 0.25 ? 'pine' : r < 0.4 ? 'poplar' : 'street') : (r < 0.3 ? 'pineLo' : 'treeLo');
            forest.add(kind, x, 0.05, z, 0.95 + rnd() * 0.55, area);
          }
          for (let k = 0; k < (near ? 8 : 4); k++) { const [x, z] = spot(); forest.add('bushLo', x, 0.05, z, 0.7 + rnd() * 0.5, area); }
          for (let k = 0; k < 4; k++) {
            const x = cx + (k % 2 ? 1 : -1) * 3.6, z = cz + (k < 2 ? 1 : -1) * 3.6;
            forest.add('flowers', x, 0.05, z, 0.9, area, 1.4, 1.4);
          }
          continue;
        }
        // 1-4 buildings per block
        const n = 1 + Math.floor(rnd() * 3);
        const bw = STEP - ROAD;
        for (let k = 0; k < n; k++) {
          const w = n === 1 ? bw : bw / 2 - 1, d = n <= 2 ? bw : bw / 2 - 1;
          const ox = n === 1 ? 0 : (k % 2 ? 1 : -1) * (bw / 4 + 0.5);
          const oz = n <= 2 ? 0 : (k < 2 ? -1 : 1) * (bw / 4 + 0.5);
          const x = cx + ox, z = cz + oz;
          const far = smooth(70, 260, dist);
          let h = 8 + rnd() * 16 + far * rnd() * 34;
          if (rnd() < 0.04 + far * 0.07) h += 22 + rnd() * 40;
          const mat = facades[Math.floor(rnd() * facades.length)];
          const tile = lib.tile(mat);
          const floors = Math.max(3, Math.round(h / tile[1]));
          h = floors * tile[1];
          add(mat, place(box(w, h, d, 0, tile, w / 2 / tile[0], h / 2 / tile[1] + 0.001), x, h / 2, z));
          add('concrete', place(box(w + 0.5, 0.5, d + 0.5, 0, lib.tile('concrete')), x, h + 0.25, z));
          // rooftop units
          for (let j = 0; j < (dist < 200 ? 1 : 0); j++) {
            const ux = x + (rnd() - 0.5) * w * 0.6, uz = z + (rnd() - 0.5) * d * 0.6;
            if (rnd() < 0.5) roofExtras.push(place(box(2 + rnd() * 2, 1.4, 1.6 + rnd() * 2, 0, [2, 2]), ux, h + 1.2, uz));
            else roofExtras.push(place(cylinder(1.1, 2.2, 0.08, [2, 2], 10), ux, h + 1.6, uz));
          }
          if (dist < 140) solid({ shape: 'box', hx: w / 2, hz: d / 2, hy: h / 2, x, y: h / 2, z, kind: 'building' });
          // a green roof on some of the lower buildings
          if (h < 30 && dist < 240 && rnd() < 0.38) {
            const gw = w * 0.86, gd = d * 0.86;
            // a raised planter bed (a solid box, not a sheet lying on the roof)
            add('grass', place(box(gw, 0.16, gd, 0, [3, 3], x / 3, z / 3), x, h + 0.58, z));
            const area = Forest.area(x, z);
            for (let k = 0; k < 5; k++) forest.add('bushLo', x + (rnd() - 0.5) * gw * 0.8, h + 0.66, z + (rnd() - 0.5) * gd * 0.8, 0.6 + rnd() * 0.6, area);
            for (let k = 0; k < 2; k++) if (rnd() < 0.7) forest.add('treeLo', x + (rnd() - 0.5) * gw * 0.6, h + 0.66, z + (rnd() - 0.5) * gd * 0.6, 0.55 + rnd() * 0.3, area);
          }
        }
        // street trees: all round the nearer blocks, two sides further out
        if (dist < 190 && dense) {
          const e = bw / 2 + 1.2, area = Forest.area(cx, cz), near = dist < 115;
          const kind = () => (near ? (rnd() < 0.2 ? 'poplar' : 'street') : 'treeLo');
          for (let t = -bw / 2 + 2; t <= bw / 2 - 1; t += 7) {
            forest.add(kind(), cx + t, 0.08, cz + e, 0.85 + rnd() * 0.25, area);
            forest.add(kind(), cx + e, 0.08, cz + t, 0.85 + rnd() * 0.25, area);
            if (near) {
              forest.add(kind(), cx - t, 0.08, cz - e, 0.85 + rnd() * 0.25, area);
              forest.add(kind(), cx - e, 0.08, cz - t, 0.85 + rnd() * 0.25, area);
            }
          }
        }
        // pavement under the block
        add('pave', place(box(bw + 3, 0.15, bw + 3, 0, lib.tile('concrete')), cx, -0.025, cz));
      }
    }
    for (const g of roofExtras) add('painted:' + PAINT.grey, g);
    const fol = foliageMaterial();
    this.foliage = fol;
    forest.build(this.scene, fol.material);

    // far city: one mesh per material, no shadow casting (it never reaches the
    // shadow box around the player); plaza objects do cast
    for (const [key, geos] of statics) {
      const mat = key === 'pave' ? 'concrete' : key;
      const m = new THREE.Mesh(merge(geos), lib.get(mat));
      m.receiveShadow = true;
      m.castShadow = ['wood', 'stone', 'pavers', 'painted:' + PAINT.dark].includes(key);
      this.scene.add(m);
    }
  }

  buildMountains() {
    const seg = 220, rings = 9;
    const pos = [], col = [], idx = [];
    const rock = C('#6c6a66'), dark = C('#3f4a3c'), snow = C('#f2f4f8');
    const n = (a, s) => Math.sin(a * 3 + s) * 0.5 + Math.sin(a * 7.3 + s * 2) * 0.3 + Math.sin(a * 17.1 + s * 3) * 0.15 + Math.sin(a * 37 + s) * 0.06;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings;
      const R = 1150 + t * 300;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const ridge = Math.max(0, n(a, 1.7) * 0.6 + 0.55) * (0.6 + 0.4 * Math.max(0, n(a * 0.5, 4.2) + 0.3));
        const prof = Math.sin(t * Math.PI);
        const hgt = ridge * prof * 230 + prof * 25 - 8;
        pos.push(Math.cos(a) * R, hgt, Math.sin(a) * R);
        const c = hgt > 150 ? snow : hgt > 60 ? rock.clone().lerp(snow, smooth(110, 150, hgt)) : dark.clone().lerp(rock, smooth(10, 60, hgt));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    this.scene.add(m);
  }

  // ------------------------------------------------------------------ tower
  buildSpire() {
    const lib = this.lib, R = 3.2;
    const parts = new Map();
    const add = (mat, geo) => { if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(geo); };
    const seg = (mat, y0, y1, r = R, s = 48) => {
      const tile = lib.tile(mat);
      add(mat, place(cylinder(r, y1 - y0, 0.02, tile, s, 0, (y0 + y1) / 2 / tile[1]), 0, (y0 + y1) / 2, 0));
    };
    const B1 = TY(86), B2 = TY(175);   // facade, then red and white, then ice
    seg('panelFacade', 0, B1);
    for (let y = B1; y < B2; y += 8.9) seg(((y - B1) / 8.9) % 2 < 1 ? 'painted:' + PAINT.red : 'painted:' + PAINT.white, y, Math.min(B2, y + 8.9));
    seg('ice', B2, SPIRE_H);
    // cornices
    for (let y = TY(21.5); y < SPIRE_H; y += TY(21.5)) {
      const mat = y < B1 ? 'concrete' : y < B2 ? 'painted:' + PAINT.grey : 'snow';
      add(mat, place(cylinder(R + 0.14, 0.36, 0.06, lib.tile('concrete'), 48), 0, y, 0));
    }
    add('concrete', place(cylinder(R + 0.3, 1.2, 0.1, lib.tile('concrete'), 48), 0, SPIRE_H + 0.6, 0));
    add('snow', place(cylinder(R + 0.32, 0.12, 0.05, lib.tile('snow'), 48), 0, SPIRE_H + 1.25, 0));
    // antenna mast
    const steel = 'painted:' + PAINT.grey;
    add(steel, place(cylinder(0.32, 30, 0.02, [1, 1], 12), 0, SPIRE_H + 16, 0));
    for (const a of [0, Math.PI * 2 / 3, Math.PI * 4 / 3]) {
      add(steel, rod(new THREE.Vector3(Math.cos(a) * 3, SPIRE_H + 1.3, Math.sin(a) * 3), new THREE.Vector3(0, SPIRE_H + 14, 0), 0.05));
    }
    for (const [mat, geos] of parts) {
      const m = new THREE.Mesh(merge(geos), lib.get(mat));
      m.castShadow = true; m.receiveShadow = true;
      this.scene.add(m);
    }
    // aviation warning lights
    const glow = glowTexture();
    this.avLights = [];
    const lightMat = new THREE.SpriteMaterial({ map: glow, color: 0xff2a1a, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    const heights = [TY(43), TY(86), TY(130), TY(175), SPIRE_H + 1.4, SPIRE_H + 31];
    for (const y of heights) {
      const n = y > SPIRE_H + 20 ? 1 : 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.4;
        const r = n === 1 ? 0 : R + 0.3;
        const s = new THREE.Sprite(lightMat);
        s.position.set(Math.cos(a) * r, y + 0.4, Math.sin(a) * r);
        s.scale.setScalar(1.3);
        this.scene.add(s);
        this.avLights.push(s);
      }
    }
    this.avMat = lightMat;

    // painted height marks
    this.marks = [];
    for (let y = 25; y < SPIRE_H; y += 25) {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 64;
      const g = cv.getContext('2d');
      g.font = 'bold 50px Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = y >= TY(86) && y < TY(175) ? 'rgba(30,30,32,0.9)' : 'rgba(250,250,245,0.92)';
      g.fillText(`${y} m`, 128, 34);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, depthWrite: false });
      for (const a0 of [0, Math.PI]) {
        const geo = new THREE.CylinderGeometry(R + 0.02, R + 0.02, 1.0, 24, 1, true, a0 - 0.45, 0.9);
        const m = new THREE.Mesh(geo, mat);
        m.position.y = y + 1.2;
        this.scene.add(m);
        this.marks.push(m);
      }
    }
  }

  // ------------------------------------------------------------------ checkpoints
  buildCheckpoints() {
    this.flags = [];
    const glow = glowTexture();
    const level = this.level;
    level.checkpoints.forEach((cp, i) => {
      if (cp.goal) return;
      const c = level.colliders[cp.id];
      // put the flag on the outer edge, away from the next platform
      let { x: dx, z: dz } = this.flagOut(c);
      const nx = cp.nx - c.x, nz = cp.nz - c.z, nl = Math.hypot(nx, nz);
      if (nl > 0.1 && (dx * nx + dz * nz) / nl > 0.6) { dx = -nz / nl; dz = nx / nl; }
      // (not into a bank or a rock wall: the pole on the ground's side turned until the cloth is clear)
      if (typeof this.groundAt === 'function') {
        const fits = (ux, uz) => {
          const o = (c.shape === 'cyl' ? c.r : extentAlong(c, ux, uz)) + POLE_OUT;
          for (const k of [0, 0.7, 1.45]) if (this.groundAt(c.x + ux * o + ux * k, c.z + uz * o + uz * k) > cp.y + 0.25) return false;
          return true;
        };
        if (!fits(dx, dz)) {
          for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4]) {
            const ux = dx * Math.cos(a) - dz * Math.sin(a), uz = dx * Math.sin(a) + dz * Math.cos(a);
            if (fits(ux, uz)) { dx = ux; dz = uz; break; }
          }
        }
      }
      // (just outside the edge, held by a bracket; solid; the cloth streams out)
      const at = poleSpot(c, dx, dz);
      poleSolid(level, at.x, cp.y, at.z, 3.5);
      const g = new THREE.Group();
      g.position.set(at.x, cp.y, at.z);
      const pole = new THREE.Mesh(poleGeometry(dx, dz), poleMaterial());
      pole.castShadow = true;
      g.add(pole);
      const { mesh: cloth, mat: clothMat, t } = makeCloth(), shader = { t };
      cloth.position.set(0.05, 1.2, 0);
      cloth.rotation.y = Math.atan2(-dz, dx); // streams away from the tower
      g.add(cloth);
      const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x55ff77, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 }));
      lamp.position.y = 3.62;
      lamp.scale.setScalar(1.6);
      g.add(lamp);
      this.scene.add(g);
      this.flags.push({ i, g, cloth, clothMat, shader, lamp, lift: 0, target: 0, flash: 0, phase: i * 1.7 });
    });
    this.activeCp = -1;
  }

  // Meshes that never move: their matrices are worked out once here, not
  // again each frame (on the long maps a few thousand of them each frame were
  // a good part of a phone's frame). Only for what is built not to move.
  freeze(list) {
    for (const o of list) {
      if (!o.matrixAutoUpdate) continue;
      o.updateMatrix();
      o.matrixAutoUpdate = false;
      o.updateMatrixWorld(true);
    }
  }

  // Graphics memory. A long map (6 to 10 km) is far more than a phone wants
  // in its graphics memory at once, and what was drawn once stays there:
  // the further along the way, the more it holds, and the slower it gets.
  // So what the culling has hidden (out of the fog, out of the draw distance)
  // and is far from the camera gives its buffers back; the geometry keeps its
  // data and is sent again if it comes back into view (a fall back to a flag).
  // A geometry shared by several meshes goes only when all of them are hidden
  // and far. What no culling hides (the sky, the hero, the mist) never goes.
  trackGpu() {
    this.scene.updateMatrixWorld(true);
    const byGeo = new Map();
    this.scene.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine) || o.isSkinnedMesh || o.isInstancedMesh || !o.geometry || !o.frustumCulled) return;
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const r = g.boundingSphere ? g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() : NaN;
      if (!(r < 300)) return;
      let e = byGeo.get(g);
      if (!e) byGeo.set(g, (e = { g, users: [], r: 0, sent: true }));
      e.users.push(o);
      e.r = Math.max(e.r, r);
    });
    this.gpu = { list: [...byGeo.values()], i: 0 };
  }
  gpuRelease(cam) {
    const G = this.gpu;
    if (!G || !G.list.length) return;
    const R = this.drawDist() * 1.5 + 100, list = G.list;
    for (let k = Math.min(list.length, 250); k > 0; k--) {
      const e = list[G.i];
      G.i = (G.i + 1) % list.length;
      let keep = false;
      const c = e.g.boundingSphere.center, lim = R + e.r;
      for (const o of e.users) {
        let shown = true;
        for (let p = o; p; p = p.parent) if (!p.visible) { shown = false; break; }
        const m = o.matrixWorld.elements;
        const dx = m[0] * c.x + m[4] * c.y + m[8] * c.z + m[12] - cam.x, dz = m[2] * c.x + m[6] * c.y + m[10] * c.z + m[14] - cam.z;
        if (shown || dx * dx + dz * dz < lim * lim) { keep = true; break; }
      }
      if (keep) e.sent = true;
      else if (e.sent) { e.g.dispose(); e.sent = false; }
    }
  }

  // which way is "out" for the flag on a checkpoint
  flagOut(c) {
    const R = Math.hypot(c.x, c.z) || 1;
    return { x: c.x / R, z: c.z / R };
  }

  // accessibility: brighter outlines and glowing edge trims
  setContrast(on) {
    RIM.strength.value = on ? 1.25 : 0.45;
    const trims = { hazard: '#ffb400', gold: '#ffc54a' };
    for (const key of ['hazard', 'painted:' + PAINT.yellow, 'painted:' + PAINT.orange, 'gold', 'painted:b8321c']) {
      const m = this.lib.cache.get(key + '#rim');
      if (!m) continue;
      if (on) {
        m.emissive.set(trims[key] || '#' + key.split(':')[1]);
        m.emissiveIntensity = 1.3;
        m.emissiveMap = key === 'gold' ? null : m.map;
      } else { m.emissive.set(0x000000); m.emissiveMap = null; }
      m.needsUpdate = true;
    }
  }

  setCheckpointState(active, flash = false) {
    this.activeCp = active;
    for (const f of this.flags) {
      const on = active >= 0 && f.i <= active;
      f.target = on ? 1 : 0;
      f.current = f.i === active;
      if (flash && f.i === active) f.flash = 1;
      if (!flash) f.lift = f.target;
    }
  }

  buildGoal() {
    const g = this.level.goal;
    const top = g.y + g.hy;
    const lib = this.lib;
    const group = new THREE.Group();
    // the cairn and its flag by the outer edge of the top (not in its middle,
    // where you land), both solid
    const o = this.flagOut(g), off = Math.max(0, (g.shape === 'cyl' ? g.r : extentAlong(g, o.x, o.z)) - 1.1);
    const gx = g.x + o.x * off, gz = g.z + o.z * off;
    group.position.set(gx, top, gz);
    addSolid(this.level, { shape: 'cyl', r: 0.75, hy: 0.45, x: gx, y: top + 0.45, z: gz, type: 'cairn' });
    poleSolid(this.level, gx, top, gz, 7, 0.12);
    const pole = new THREE.Mesh(poleGeometry(undefined, 0, { h: 7, r: 0.08 }), poleMaterial());
    pole.castShadow = true;
    group.add(pole);
    const { mesh: cloth, t } = makeCloth({ w: 2.6, h: 1.7, color: 0xf0b01c, gold: true, wind: 1 }), sh = { t };
    cloth.position.set(0.08, 6.8, 0);
    cloth.castShadow = true;
    group.add(cloth);
    // a small cairn of rocks
    const rocks = [];
    const rnd = mulberry32(9);
    for (let i = 0; i < 7; i++) {
      const r = new THREE.DodecahedronGeometry(0.35 + rnd() * 0.25, 1);
      rocks.push(place(r, (rnd() - 0.5) * 1.2, 0.25 + (i > 4 ? 0.45 : 0), (rnd() - 0.5) * 1.2, rnd() * 6));
    }
    const cairn = new THREE.Mesh(merge(rocks), lib.get('stone'));
    cairn.castShadow = true;
    group.add(cairn);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    beacon.position.y = 7.2;
    beacon.scale.setScalar(4);
    group.add(beacon);
    this.scene.add(group);
    this.goal = { cloth, sh, beacon };
  }

  // ------------------------------------------------------------------ clouds
  buildClouds() {
    // stacked translucent layers make a deck the player climbs through
    this.cloudLayers = [];
    const mkMat = (layer) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 }, uLayer: { value: layer }, uLit: { value: new THREE.Color(1, 1, 1) },
        uShade: { value: new THREE.Color(0.6, 0.64, 0.7) }, uFog: { value: new THREE.Color() }, uFogD: { value: 0.002 }, uAlpha: { value: 0.78 }, uStack: { value: 1 },
        uClouds: { value: fxTexture(this.renderer, 'clouds') }, uSun: { value: this.sunDir },
      },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        uniform float uTime, uLayer, uFogD, uAlpha, uStack; uniform vec3 uLit, uShade, uFog, uSun; varying vec3 vW;
        uniform sampler2D uClouds;
        void main(){
          vec2 p = vW.xz * 0.0017 + vec2(uTime * 0.0016, uTime * 0.0006) + uLayer * 0.37;
          vec4 t = texture2D(uClouds, p);
          float fine = texture2D(uClouds, p * 4.3 - uTime * 0.002).g;
          float n = t.r + (fine - 0.5) * 0.24;
          float d = smoothstep(0.38, 0.72, n);
          float r = length(vW.xz);
          d *= mix(0.35, 1.0, smoothstep(18.0, 70.0, r));
          // lit from the sun's side
          float to = texture2D(uClouds, p + normalize(uSun.xz + 1e-4) * 0.016).r;
          vec3 col = mix(uShade, uLit, clamp(0.42 + (t.r - to) * 5.0 + (fine - 0.5) * 0.5 + (n - 0.55) * 0.6, 0.0, 1.0));
          if (!gl_FrontFacing) col *= 0.82;
          float dist = length(vW - cameraPosition);
          float fd = uFogD * dist; float f = 1.0 - exp(-fd * fd);
          float near = smoothstep(2.0, 14.0, dist);
          // (thinner towards its edge, so the deck never ends in a line; one layer may stand for several)
          float a = 1.0 - pow(1.0 - d * uAlpha, uStack);
          gl_FragColor = vec4(col, a * near * (1.0 - f * 0.6) * (1.0 - smoothstep(700.0, 2100.0, r)));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, f * 0.85);
        }`,
    });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(radialDisc(2200, 40, 72), mkMat(i));
      m.position.y = CLOUD_Y - 6 + i * 4;
      m.renderOrder = -1;
      m.frustumCulled = false;
      this.scene.add(m);
      this.cloudLayers.push(m);
    }

    // heaped clouds at every height round the tower (the shared pictures of single
    // clouds, already lit from above): something to climb past, and to measure the height by
    const rnd = mulberry32(31);
    const count = this.quality === 'low' ? 70 : 110;
    const geo = new THREE.PlaneGeometry(1, 1);
    const tex = fxTexture(this.renderer, 'cumulus');
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uMap: { value: tex }, uLit: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.7, 0.74, 0.8) }, uFog: { value: new THREE.Color() }, uFogD: { value: 0.002 } },
      vertexShader: `
        varying vec2 vUv; varying vec3 vW;
        void main(){
          float tl = mod(float(gl_InstanceID), 4.0), flip = mod(float(gl_InstanceID), 3.0) < 1.0 ? 1.0 - uv.x : uv.x;
          vUv = vec2(mod(tl, 2.0), floor(tl / 2.0)) * 0.5 + vec2(flip, uv.y) * 0.5;
          vec4 c = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float s = length(instanceMatrix[0].xyz);
          vec4 mv = viewMatrix * c;
          mv.xy += position.xy * vec2(s, s * 0.62);
          vW = c.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uLit, uShade, uFog; uniform float uFogD; varying vec2 vUv; varying vec3 vW;
        void main(){
          vec4 t = texture2D(uMap, vUv);
          vec3 col = mix(uShade, uLit, t.r);
          float dist = length(vW - cameraPosition);
          float fd = uFogD * dist; float f = 1.0 - exp(-fd * fd);
          float near = smoothstep(8.0, 40.0, dist);
          float a = t.a * near * (1.0 - f * 0.55);
          if (a < 0.01) discard;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, f);
        }`,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const m4 = new THREE.Matrix4();
    const puffs = [];
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2, r = 80 + rnd() * 560;
      puffs.push([a, r, i % 5 < 2 ? CLOUD_Y - 10 + rnd() * 26 : TY(14) + ((i + rnd()) / count) * TY(236), 46 + rnd() * 70 + r * 0.14]);
    }
    puffs.sort((p, q) => q[1] - p[1]);          // (the far ones first)
    puffs.forEach(([a, r, y, s], i) => inst.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(Math.cos(a) * r, y, Math.sin(a) * r)));
    inst.frustumCulled = false;
    inst.renderOrder = -2;
    this.scene.add(inst);
    this.puffs = inst;
  }

  // ------------------------------------------------------------------ particles
  buildParticles() {
    const tex = glowTexture();
    const mk = (n, color, size, opacity) => {
      const g = new THREE.BufferGeometry();
      const p = new Float32Array(n * 3);
      const rnd = mulberry32(n);
      for (let i = 0; i < n; i++) { p[i * 3] = (rnd() - 0.5) * 60; p[i * 3 + 1] = (rnd() - 0.5) * 40; p[i * 3 + 2] = (rnd() - 0.5) * 60; }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const m = new THREE.PointsMaterial({ map: tex, color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      this.scene.add(pts);
      return { pts, base: p.slice(), m, opacity };
    };
    this.snow = mk(1400, 0xffffff, 0.16, 0.9);
    this.dust = mk(300, 0xfff0d0, 0.07, 0.5);
  }

  updateParticles(p, cam, fall, drift, vis) {
    p.pts.visible = vis > 0.01;
    if (!p.pts.visible) return;
    p.m.opacity = p.opacity * vis;
    const a = p.pts.geometry.attributes.position;
    const t = this.time;
    const W = 60, H = 40;
    const wrap = (v, c, s) => c + ((((v - c) % s) + s * 1.5) % s) - s / 2;
    for (let i = 0; i < a.count; i++) {
      const bx = p.base[i * 3], by = p.base[i * 3 + 1], bz = p.base[i * 3 + 2];
      const x = bx + Math.sin(t * 0.5 + i) * drift + t * drift * 0.8;
      const y = by - t * fall;
      const z = bz + Math.cos(t * 0.4 + i * 1.3) * drift;
      a.setXYZ(i, wrap(x, cam.x, W), wrap(y, cam.y, H), wrap(z, cam.z, W));
    }
    a.needsUpdate = true;
  }

  buildBirds() {
    const g = new THREE.BufferGeometry();
    // body + two wings, wings are flapped by moving their tips in the vertex shader
    const v = [
      0, 0, 0.35, -0.06, 0, -0.3, 0.06, 0, -0.3,
      0, 0, 0.1, -0.8, 0, -0.1, 0, 0, -0.2,
      0, 0, 0.1, 0, 0, -0.2, 0.8, 0, -0.1,
    ];
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ color: 0x2a2a2e, side: THREE.DoubleSide });
    const shader = { t: { value: 0 } };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = shader.t;
      sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         float ph = uT * 9.0 + float(gl_InstanceID) * 1.7;
         transformed.y += abs(position.x) * sin(ph) * 0.9;`);
    };
    const count = 30;
    this.birds = new THREE.InstancedMesh(g, mat, count);
    this.birds.frustumCulled = false;
    this.birdShader = shader;
    this.birdData = [];
    const rnd = mulberry32(5);
    for (let i = 0; i < count; i++) {
      const flock = i < 16 ? 0 : 1;
      this.birdData.push({ flock, ox: (rnd() - 0.5) * 8, oy: (rnd() - 0.5) * 3, oz: (rnd() - 0.5) * 8, s: 0.7 + rnd() * 0.4 });
    }
    this.scene.add(this.birds);
  }

  updateBirds(flocks = [
    { r: 60, y: 62, w: 0.06, a0: 0, cx: 0, cz: 0 },
    { r: 85, y: 104, w: -0.045, a0: 2, cx: 0, cz: 0 },
  ]) {
    const t = this.time, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    this.birdData.forEach((b, i) => {
      const f = flocks[b.flock];
      const a = f.a0 + t * f.w + b.ox * 0.004;
      const x = f.cx + Math.cos(a) * (f.r + b.ox), z = f.cz + Math.sin(a) * (f.r + b.oz);
      const y = f.y + b.oy + Math.sin(t * 0.7 + i) * 0.6;
      const yaw = Math.atan2(-Math.sin(a) * Math.sign(f.w), Math.cos(a) * Math.sign(f.w));
      e.set(0, yaw, 0);
      q.setFromEuler(e);
      m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(b.s, b.s, b.s));
      this.birds.setMatrixAt(i, m4);
    });
    this.birds.instanceMatrix.needsUpdate = true;
    this.birdShader.t.value = t;
  }

  // ------------------------------------------------------------------ per frame
  apply(s, camera) {
    const u = this.sky.material.uniforms;
    this.setSkyUniforms(u, s);
    // inside the cloud deck the fog closes in
    const inCloud = this.cloudAt(this.hs);
    const cloudFog = tmpA.copy(CLOUDFOG).lerp(s.fogC, 0.4);
    const fogC = tmpB.copy(s.fogC).lerp(cloudFog, inCloud);
    this.fog.color.copy(fogC);
    this.fog.density = s.fogD + inCloud * 0.016;
    // fog is mixed after tone mapping, in the output colour space (as three does)
    const fogOut = this.fogOut || (this.fogOut = new THREE.Color());
    fogC.getRGB(fogOut, this.postFX ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace);
    u.uFogColor.value.copy(fogOut);
    // (the haze towards the sun: the same as on the land, look.js)
    if (u.uFogSun) {
      const k = Math.max(s.sunC.r, s.sunC.g, s.sunC.b, 1e-3), on = Math.min(1, s.sunI * 0.5 * k);
      u.uFogSun.value.setRGB(Math.sqrt(s.sunC.r / k), Math.sqrt(s.sunC.g / k), Math.sqrt(s.sunC.b / k), THREE.LinearSRGBColorSpace).lerp(fogOut, 1 - on);
      this.cloudLight(u, s);
    }
    u.uFogMix.value = 1;
    this.renderer.toneMappingExposure = s.exp;

    this.sun.color.copy(s.sunC);
    RIM.color.value.copy(s.sunC).lerp(RIMSKY, 0.35).multiplyScalar(0.55);
    this.sun.intensity = s.sunI * LOOK.key * (1 - inCloud * 0.5);
    this.hemi.intensity = 0.25 + inCloud * 0.4;
    // (behind the windows: more lamps on the lower the sun, less daylight in the rooms)
    if (s.elev !== undefined) ROOMS.value.set(0.62 - 0.46 * smooth(3, 34, s.elev), 0.12 + 0.3 * smooth(0, 30, s.elev));
    this.scene.environmentIntensity = s.env * LOOK.fill;
    // nearest pre-baked environment
    let best = 0;
    const keys = this.keys;
    for (let i = 1; i < keys.length; i++) if (Math.abs(keys[i].y - this.hs) < Math.abs(keys[best].y - this.hs)) best = i;
    if (best !== this.envIndex) { this.envIndex = best; this.scene.environment = this.envs ? this.envs[best] : null; }

    // clouds take the sun's colour
    const lit = tmpA.copy(s.sunC).lerp(WHITE, 0.55);
    const shade = tmpB.copy(s.fogC).multiplyScalar(0.82);
    // far from the deck its layers cannot be told apart: the nearest one stands
    // for all four (each of them covers half the screen)
    const above = camera ? camera.position.y - CLOUD_Y : 0, far = smooth(35, 75, Math.abs(above)), main = above > 0 ? 3 : 0;
    for (let i = 0; i < (this.cloudLayers || []).length; i++) {
      const l = this.cloudLayers[i], cu = l.material.uniforms;
      l.visible = i === main || far < 1;
      cu.uAlpha.value = i === main ? 0.78 : 0.78 * (1 - far);
      cu.uStack.value = i === main ? 1 + 3 * far : 1;
      cu.uLit.value.copy(lit).multiplyScalar(1.6);
      cu.uShade.value.copy(shade).multiplyScalar(1.25);
      cu.uFog.value.copy(fogOut);
      cu.uFogD.value = s.fogD * 0.8;
      cu.uTime.value = this.time;
    }
    if (this.puffs) {
      const pu = this.puffs.material.uniforms;
      pu.uLit.value.copy(lit).multiplyScalar(1.7);
      pu.uShade.value.copy(shade).multiplyScalar(1.65);
      pu.uFog.value.copy(fogOut);
      pu.uFogD.value = s.fogD * 0.7;
    }
  }

  update(dt, camera, pixelRatio, focus) {
    this.time += dt;
    if (this.foliage) this.foliage.uTime.value = this.time;
    const fy = this.progressOf(focus, camera);
    this.hs += (fy - this.hs) * Math.min(1, dt * 1.5);
    if (Math.abs(fy - this.hs) > 40) this.hs = fy;
    const s = this.sample(this.hs);
    this.apply(s, camera);
    this.sky.material.uniforms.time.value = this.time;
    this.sky.position.copy(camera.position);

    // sun + shadow box follow the player. The box is moved only in whole shadow
    // texels measured in the light's own frame (the axes the shadow camera
    // uses), so shadow edges stay put instead of crawling as you move.
    const f = focus || camera.position;
    const texel = this.shadowSpan / this.sun.shadow.mapSize.x;
    const L = this.sunDir;
    const hl = Math.hypot(L.x, L.z) || 1;
    const ax = L.z / hl, az = -L.x / hl;                                // light x axis = up × dir
    const bx = L.y * az, by = L.z * ax - L.x * az, bz = -L.y * ax;      // light y axis = dir × x
    const u = Math.round((f.x * ax + f.z * az) / texel) * texel;
    const v = Math.round((f.x * bx + f.y * by + f.z * bz) / texel) * texel;
    const w = f.x * L.x + f.y * L.y + f.z * L.z;
    const sx = ax * u + bx * v + L.x * w, sy = by * v + L.y * w, sz = az * u + bz * v + L.z * w;
    this.sun.target.position.set(sx, sy, sz);
    this.sun.position.set(sx + L.x * 80, sy + L.y * 80, sz + L.z * 80);

    if (this.cull && this.cull.update) this.cull.update(camera.position, this.drawDist());
    updatePlatforms(this.dyn, dt, this.time);

    // flags
    for (const fl of this.flags) {
      fl.shader.t.value = this.time + fl.phase;
      fl.lift += (fl.target - fl.lift) * Math.min(1, dt * 2.2);
      fl.cloth.position.y = 1.05 + fl.lift * 2.25;
      fl.clothMat.color.setHex(fl.target ? 0xd6402a : 0xdedad2);
      fl.flash = Math.max(0, fl.flash - dt * 1.5);
      fl.lamp.material.opacity = fl.current ? 0.75 + 0.25 * Math.sin(this.time * 3) : 0;
      fl.lamp.visible = !!fl.current;   // (a lamp that is out is not drawn at all)
      fl.lamp.scale.setScalar(1.0 + fl.flash * 4);
    }
    this.goal.sh.t.value = this.time;
    this.goal.beacon.material.opacity = 0.6 + 0.4 * Math.sin(this.time * 2.5);
    this.cullCam = camera.position;
    this.updateExtras(dt, camera, focus);
    this.gpuRelease(camera.position);
  }

  updateExtras(dt, camera) {
    // aviation lights blink together, brighter towards dusk
    const on = (this.time % 1.5) < 0.5;
    this.avMat.opacity = on ? 1 : 0.08;

    const cam = camera.position;
    this.updateParticles(this.snow, cam, 1.1, 0.6, smooth(TY(160), TY(185), this.hs));
    this.updateParticles(this.dust, cam, -0.05, 0.4, 1 - smooth(TY(60), TY(100), this.hs));
    this.updateBirds();
  }
}
