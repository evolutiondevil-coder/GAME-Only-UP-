// THE TITAN'S GYM: the world as it is drawn. A standalone world (the same face
// to the game as RealWorld: time, update, setCheckpointState, setContrast,
// goalGroup, camSolid):
//   • light by hall, blended by height: the warm free-weights hall, the cool
//     bright cardio hall, the brick CrossFit box, the dark fight hall, then
//     daylight on the roof; real shadows from one light that follows the hero;
//   • the halls are groups; only the hall the camera is in and the ones next
//     to it are drawn;
//   • the platforms: the still ones merged per half hall and material (one
//     vertex-coloured material per kind of surface), the moving ones each in
//     its own group; all of them drawn only within GYM.DRAW of the camera,
//     and not behind a floor far from the camera;
//   • the air over the vents and the wind of the fans as particles;
//   • on the roof the Titan's golden dumbbell, standing on its end.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DrawCull, RIM } from '../real/platforms.js';
import { cylinder, box } from '../real/geometry.js';
import { glowTexture } from '../real/RealWorld.js';
import { extentAlong } from '../level.js';
import { HouseMats } from '../house/houseMats.js';
import { buildSkyDome } from '../house/houseShell.js';
import { UberBatcher, gymUber } from './gymBatch.js';
import { puffTex } from '../house/houseTextures.js';
import { GYM, gymZoneAt, ROOF_Y } from './gymConfig.js';
import { partsOf, model } from './gymParts.js';
import { makeGymShellMats, buildHalls, buildFurniture, buildPosters, buildCity } from './gymShell.js';

const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const H = GYM.HALF;
const UP = new THREE.Vector3(0, 1, 0);
const _ph = new THREE.Vector3(), _pd = new THREE.Vector3();
// the floors between the halls (and the roof), and how close to one the
// camera must be to see past it (through its hole)
const FLOORS = GYM.ZONES.slice(1).map((z) => z.y0 - GYM.SLAB / 2);
const FLOOR_PAD = 30;
function halfRoom(y) {
  const zi = gymZoneAt(y), Z = GYM.ZONES;
  const y0 = Z[zi].y0, y1 = zi + 1 < Z.length ? Z[zi + 1].y0 : GYM.SUMMIT + 20;
  return zi * 2 + (y >= (y0 + y1) / 2 ? 1 : 0);
}
const GOLD = 'metal:#e0b04a';

// the light of each hall (blended by height)
const KEYS = [
  { y: 60, sun: '#ffe6c8', sunI: 2.4, sky: '#fff0dc', ground: '#4a3a34', hemiI: 0.9, env: 0.45, fog: '#8a7c72', fogD: 0.0026, exp: 0.9, rim: '#ffd8a8' },
  { y: 300, sun: '#eef8ff', sunI: 2.5, sky: '#e8f6ff', ground: '#5a6a78', hemiI: 1.0, env: 0.5, fog: '#c8dce8', fogD: 0.0024, exp: 0.82, rim: '#c8f0ff' },
  { y: 500, sun: '#ffd8a8', sunI: 2.3, sky: '#ffe0c0', ground: '#5a3a2a', hemiI: 0.85, env: 0.42, fog: '#a88a70', fogD: 0.0028, exp: 0.9, rim: '#ffc890' },
  { y: 690, sun: '#ffe8c8', sunI: 2.6, sky: '#d8c8d8', ground: '#2a1a20', hemiI: 0.62, env: 0.36, fog: '#4a3a44', fogD: 0.003, exp: 1.0, rim: '#ff9a7a' },
  { y: 870, sun: '#fff0d8', sunI: 3.0, sky: '#bcd8ff', ground: '#6a6a70', hemiI: 0.75, env: 0.6, fog: '#c6dcf2', fogD: 0.0012, exp: 0.72, rim: '#dceaff' },
].map((k) => ({ ...k, sunC: new THREE.Color(k.sun), skyC: new THREE.Color(k.sky), groundC: new THREE.Color(k.ground), fogC: new THREE.Color(k.fog), rimC: new THREE.Color(k.rim) }));

// particles that stream along a direction (the air over a vent, the wind of a fan)
const STREAM_VS = `
  attribute vec3 seed;
  uniform float uT, uLen, uR, uSpeed, uSize, uScale;
  uniform vec3 uO, uDir, uA, uB;
  varying float vA;
  void main(){
    float f = fract(seed.x + uT * uSpeed);
    vec3 p = uO + uDir * (f * uLen) + (uA * seed.y + uB * seed.z) * uR * (0.55 + 0.45 * f);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.6 + f) * uScale / max(0.5, -mv.z);
    vA = sin(f * 3.14159);
  }`;
const STREAM_FS = `
  uniform sampler2D uMap; uniform vec3 uColor; uniform float uOpacity;
  varying float vA;
  void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(uColor, t.a * vA * uOpacity); }`;

// the house's materials, with leather and glowing displays
class GymMats extends HouseMats {
  make(key) {
    if (key === 'vc:leather') return new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.5 });
    if (key === 'vc:glow') return new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, toneMapped: false });
    return super.make(key);
  }
}

export class GymWorld {
  constructor(scene, level, renderer, { quality = 'medium' } = {}) {
    this.scene = scene;
    this.level = level;
    this.renderer = renderer;
    this.quality = quality;
    this.time = 0;
    this.hs = 0;
    this.shadows = quality !== 'low';
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = this.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.fog = new THREE.FogExp2(0x8a7c72, 0.0026);
    scene.fog = this.fog;

    this.mats = new GymMats();
    makeGymShellMats(this.mats, renderer);
    this.sky = buildSkyDome(scene);
    this.buildLights();
    this.buildEnvironment();
    this.buildGym();
    this.buildPlatforms();
    this.buildGuides();
    this.buildFlags();
    this.buildBell();
    this.buildGoal();
    this.buildFans();
    this.buildVents();
    for (const f of this.flags) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y + 1.8, z: f.g.position.z, r: 2.5, d: null, small: true });
    for (const f of this.fanViews) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y, z: f.g.position.z, r: 6, d: null, small: true });
    for (const it of this.cull.items) {
      if (!it.d && it.o.isMesh) {
        const g = it.o.geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        it.y0 = g.boundingBox.min.y; it.y1 = g.boundingBox.max.y;
      } else { it.y0 = it.y - it.r; it.y1 = it.y + it.r; }
    }
    // the halls' walls, floors and ceilings are colliders: the camera keeps off them by itself
    this.camSolid = { sweep: () => Infinity };
    this.camZone = -1;
    this.apply(this.sample(0));
  }

  // ------------------------------------------------------------------ light
  buildLights() {
    const sun = new THREE.DirectionalLight(0xffffff, 2.5);
    sun.castShadow = this.shadows;
    const S = this.quality === 'high' ? 24 : 18, size = this.quality === 'high' ? 2048 : 1024;
    sun.shadow.mapSize.set(size, size);
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 160 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.035;
    this.shadowSpan = S * 2;
    this.scene.add(sun, sun.target);
    this.sun = sun;
    // the light comes from high up, like the strips under the ceiling
    this.sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 70), THREE.MathUtils.degToRad(140));
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x806040, 0.9);
    this.scene.add(this.hemi);
  }
  buildEnvironment() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const env = new RoomEnvironment();
    this.envTex = pmrem.fromScene(env, 0.04).texture;
    env.dispose && env.dispose();
    pmrem.dispose();
    this.scene.environment = this.envTex;
  }
  sample(h) {
    let i = 0;
    while (i < KEYS.length - 2 && h > KEYS[i + 1].y) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = smooth(a.y, b.y, h);
    const o = this._s || (this._s = { sunC: new THREE.Color(), skyC: new THREE.Color(), groundC: new THREE.Color(), fogC: new THREE.Color(), rimC: new THREE.Color() });
    for (const key of ['sunI', 'hemiI', 'env', 'fogD', 'exp']) o[key] = lerp(a[key], b[key], k);
    for (const key of ['sunC', 'skyC', 'groundC', 'fogC', 'rimC']) o[key].copy(a[key]).lerp(b[key], k);
    return o;
  }
  apply(s) {
    this.fog.color.copy(s.fogC);
    this.fog.density = s.fogD;
    this.renderer.toneMappingExposure = s.exp;
    this.sun.color.copy(s.sunC);
    this.sun.intensity = s.sunI;
    this.hemi.color.copy(s.skyC);
    this.hemi.groundColor.copy(s.groundC);
    this.hemi.intensity = s.hemiI;
    this.scene.environmentIntensity = s.env;
    RIM.color.value.copy(s.rimC).multiplyScalar(0.5);
  }

  // ------------------------------------------------------------------ the gym
  buildGym() {
    const { level, mats, scene } = this;
    this.rooms = GYM.ZONES.map(() => { const g = new THREE.Group(); scene.add(g); return g; });
    this.shell = new THREE.Group();
    scene.add(this.shell);
    const { bat, outside } = buildHalls(level, mats, this.rooms);
    buildFurniture(level, mats, bat);
    buildPosters(level, bat, this.rooms);
    bat.forEach((b, i) => b.build(this.rooms[i]));
    outside.build(this.shell);
    this.city = buildCity(scene, mats);
  }

  // ------------------------------------------------------------------ platforms
  // the platforms' materials with a soft rim light (brighter for high contrast)
  platMat(key) {
    const ck = key + '#rim';
    const cache = this.mats.cache;
    if (cache.has(ck)) return cache.get(ck);
    const base = this.mats.get(key);
    let m = base;
    if (key !== 'glow' && !base.transparent && base.isMeshStandardMaterial) {
      m = base.clone();
      m.onBeforeCompile = rimPatch;
      m.customProgramCacheKey = () => 'gym-rim';
    }
    cache.set(ck, m);
    return m;
  }
  // a batcher for platforms: the plain pieces in the shared rim-lit material
  pb() { return new UberBatcher((k) => this.platMat(k), this.uberP || (this.uberP = gymUber(rimPatch, 'rim'))); }
  buildPlatforms() {
    const { level, scene } = this;
    const bands = new Map();
    this.dyn = [];
    for (const c of level.colliders) {
      if (!c.render || c.kind === 'goal') continue;
      const parts = partsOf(c);
      if (!c.dynamic) {
        // merged by half hall and quarter of it (the view and the shadow leave out what they do not see)
        const band = halfRoom(c.y) * 4 + (c.x >= 0 ? 1 : 0) + (c.z >= 0 ? 2 : 0);
        if (!bands.has(band)) bands.set(band, this.pb());
        const b = bands.get(band);
        for (const p of parts) {
          const g = p.geo;
          g.rotateY(c.yaw || 0);
          g.translate(c.x, c.y, c.z);
          b.add(p.mat, g);
        }
        continue;
      }
      const group = new THREE.Group();
      const d = { c, group, tumble: 0 };
      if (c.kind === 'pendulum') {
        // the pan (a plate, a board, the top of a bag) tilts a little as it swings;
        // its chains (or straps) hang from a ring above it and are fixed to it,
        // so they always meet its rim; one cable runs from the pivot down to the
        // ring (set every frame, from the pivot to wherever the ring is)
        const pan = new THREE.Group(), cable = new THREE.Group();
        const len = c.len, wx = c.wnx, wz = c.wnz, arch = c.type === 'bag' ? 0.7 : Math.min(2.6, len * 0.4);
        const strap = c.type === 'trx', mat = strap ? 'fabric:#f2c414' : 'metal:#8a9098', rr = strap ? 0.08 : 0.06;
        const top = c.hy, hook = new THREE.Vector3(0, top + arch, 0);
        const pb = this.pb();
        for (const p of parts) pb.add(p.mat, p.geo);
        // where the chains hold the pan: three round the rim of a plate or a bag,
        // the two ends of a board (across the swing, so it hangs like a swing seat)
        const ends = [];
        if (strap) for (const s of [-1, 1]) ends.push(new THREE.Vector3(s * wz * c.r * 0.85, top, -s * wx * c.r * 0.85));
        else for (let i = 0; i < 3; i++) { const a = Math.atan2(wz, wx) + (i * 2 * Math.PI) / 3 + Math.PI / 6; ends.push(new THREE.Vector3(Math.cos(a) * c.r * 0.82, top, Math.sin(a) * c.r * 0.82)); }
        for (const e of ends) {
          const L = hook.distanceTo(e), mid = hook.clone().add(e).multiplyScalar(0.5);
          const g = new THREE.CylinderGeometry(rr, rr, L, 6);
          g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, hook.clone().sub(e).normalize()));
          pb.add(mat, g.translate(mid.x, mid.y, mid.z));
          // a clamp where it holds the rim
          pb.add('metal:#30333a', new THREE.BoxGeometry(0.26, 0.22, 0.26).translate(e.x, e.y + 0.08, e.z));
        }
        pb.add('metal:#30333a', new THREE.TorusGeometry(0.2, 0.06, 5, 10).rotateY(Math.atan2(wx, wz)).translate(0, hook.y + 0.12, 0));
        pb.build(pan, { cast: true });
        const cb = this.pb();
        cb.add(mat, new THREE.CylinderGeometry(rr * 1.2, rr * 1.2, 1, 6).translate(0, 0.5, 0));   // a unit cable, stretched to fit
        cb.build(cable, { cast: true });
        group.add(cable, pan);   // (the pivot block stands still: buildGuides)
        d.cable = cable; d.pan = pan; d.hook = hook.clone().setY(hook.y + 0.3);
        d.axis = new THREE.Vector3(-wz, 0, wx).normalize();
      } else {
        const holder = new THREE.Group();
        const b = this.pb();
        for (const p of parts) b.add(p.mat, p.geo);
        const meshes = b.build(holder, { cast: true });
        group.add(holder);
        if (c.kind === 'blink') d.glow = meshes.filter((m) => m.material === this.mats.glows[0]);
        if (c.type === 'cable') {
          // the cable from the pulley above (it gets longer and shorter)
          const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 5).translate(0, 0.5, 0), this.platMat('metal:steel'));
          group.add(rope);
          d.rope = rope;
        }
        d.holder = holder;
      }
      scene.add(group);
      this.dyn.push(d);
    }
    const statics = [];
    for (const b of bands.values()) statics.push(...b.build(scene, { cast: true, receive: true }));
    this.cull = new DrawCull(this.dyn.filter((d) => d.c.kind !== 'pendulum'), statics);
    for (const d of this.dyn) {
      if (d.c.kind !== 'pendulum') continue;
      this.cull.items.push({ o: d.group, x: d.c.ox, y: d.c.oy - d.c.len / 2, z: d.c.oz, r: d.c.len + 3, d, small: true });
    }
  }
  // the guides of each Smith machine and cable machine (they stand still)
  buildGuides() {
    const b = this.pb();
    // each pendulum's pivot block, hanging from the ceiling on a steel cable
    // like the bags (plain shapes, no shadows: one light draw for them all)
    const hb = this.pb();
    for (const d of this.dyn) {
      const c = d.c;
      if (c.kind !== 'pendulum') continue;
      hb.add('metal:#30333a', new THREE.BoxGeometry(0.6, 0.6, 1.4).rotateY(Math.atan2(c.wnx, c.wnz) + Math.PI / 2).translate(c.ox, c.oy, c.oz));
      if (c.zone >= 4) continue;
      const ceil = GYM.ZONES[c.zone + 1].y0 - GYM.SLAB, y0 = c.oy + 0.3;
      if (ceil <= y0) continue;
      hb.add('metal:#8a9098', new THREE.CylinderGeometry(0.09, 0.09, ceil - y0, 6, 1, true).translate(c.ox, (y0 + ceil) / 2, c.oz));
      hb.add('metal:#30333a', new THREE.BoxGeometry(1.0, 0.25, 1.0).translate(c.ox, ceil - 0.12, c.oz));
    }
    hb.build(this.scene, { cast: false });
    for (const d of this.dyn) {
      const c = d.c;
      if (!c.pulley) continue;
      const yaw = c.yaw || 0, y0 = c.ay - c.hy - 0.6, y1 = c.pulley;
      const sx = Math.cos(yaw), sz = -Math.sin(yaw), off = c.hx + 0.25;
      for (const s of [-1, 1]) {
        const x = c.ax + sx * off * s, z = c.az + sz * off * s;
        // (the guide starts a little inside its black foot: their undersides not in one plane)
        b.add('metal:#c9ccd2', new THREE.CylinderGeometry(0.12, 0.12, y1 - y0 - 0.05, 8).translate(x, (y0 + 0.05 + y1) / 2, z));
        b.add('paint:#1c1d22', box(0.6, 0.4, 0.6, 0.05, [1, 1]).translate(x, y0 + 0.2, z));
      }
      b.add('paint:#1c1d22', box(2 * off + 0.6, 0.5, 0.6, 0.06, [1, 1]).rotateY(yaw).translate(c.ax, y1 + 0.25, c.az));
      if (c.type === 'cable') b.add('metal:#30333a', new THREE.TorusGeometry(0.45, 0.12, 6, 16).rotateY(yaw + Math.PI / 2).translate(c.ax, y1 - 0.3, c.az));
    }
    b.build(this.scene, { cast: true });
  }

  // ------------------------------------------------------------------ flags
  buildFlags() {
    const level = this.level;
    this.flags = [];
    const glow = this.glowTex || (this.glowTex = glowTexture());
    const clothGeo = new THREE.PlaneGeometry(1.3, 0.85, 16, 8).translate(0.65, -0.425, 0);
    // the pole and the ball on its top: one draw
    const poleGeo = mergeGeometries([new THREE.CylinderGeometry(0.05, 0.05, 3.3, 8).translate(0, 1.65, 0).toNonIndexed(), new THREE.SphereGeometry(0.1, 10, 8).translate(0, 3.35, 0).toNonIndexed()]);
    const poleMat = this.platMat('metal:steel');
    level.checkpoints.forEach((cp, i) => {
      if (cp.goal) return;
      const c = level.colliders[cp.id];
      const ex = cp.nx - c.x, ez = cp.nz - c.z, l = Math.hypot(ex, ez) || 1;
      const dx = -ez / l, dz = ex / l;
      const off = (c.shape === 'cyl' ? c.r : extentAlong(c, dx, dz)) - 0.35;
      const g = new THREE.Group();
      g.position.set(c.x + dx * off, cp.y, c.z + dz * off);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.castShadow = true;
      g.add(pole);
      const clothMat = new THREE.MeshStandardMaterial({ color: 0xd8d8dc, roughness: 0.85, side: THREE.DoubleSide });
      const shader = { t: { value: 0 } };
      clothMat.onBeforeCompile = (sh) => {
        sh.uniforms.uT = shader.t;
        sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          `#include <begin_vertex>
           float k = position.x / 1.3;
           transformed.z += sin(position.x * 3.2 - uT * 5.0) * 0.08 * k + sin(position.x * 7.0 - uT * 8.0 + position.y * 3.0) * 0.02 * k;`);
      };
      const cloth = new THREE.Mesh(clothGeo, clothMat);
      cloth.castShadow = true;
      cloth.position.set(0.05, 1.2, 0);
      cloth.rotation.y = Math.atan2(-ez, ex) + Math.PI;
      g.add(cloth);
      const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffd23f, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 }));
      lamp.position.y = 3.6;
      lamp.scale.setScalar(1.6);
      g.add(lamp);
      this.scene.add(g);
      this.flags.push({ i, g, cloth, clothMat, shader, lamp, lift: 0, target: 0, flash: 0, phase: i * 1.7 });
    });
    this.activeCp = -1;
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
  setContrast(on) { RIM.strength.value = on ? 1.25 : 0.45; }

  // ------------------------------------------------------------------ the golden dumbbell
  // its lower plates on the roof and the handle up the middle (the plates on
  // top are the goal: buildGoal)
  buildBell() {
    const b = this.pb();
    const gold = () => GOLD;
    for (const c of this.level.colliders) {
      if (c.type === 'bellPlate') for (const p of model('plate', [c.r, c.hy, c.r], [c.x, c.y, c.z], { key: gold })) b.add(p.mat, p.geo);
      if (c.type === 'handle') {
        const y0 = c.y - c.hy, y1 = c.y + c.hy;
        b.add('metal:#d8dadf', new THREE.CylinderGeometry(c.r, c.r, y1 - y0, 24).translate(c.x, c.y, c.z));
        for (let y = y0 + 6; y < y1 - 2; y += 6) b.add(GOLD, new THREE.CylinderGeometry(c.r + 0.1, c.r + 0.1, 0.4, 24).translate(c.x, y, c.z));
        b.add(GOLD, cylinder(c.r + 1.2, 2.4, 0.3, [1, 1], 24).translate(c.x, y0 + 1.2, c.z));
        b.add(GOLD, cylinder(c.r + 1.2, 2.4, 0.3, [1, 1], 24).translate(c.x, y1 - 1.2, c.z));
      }
    }
    const meshes = b.build(this.scene, { cast: true });
    for (const o of meshes) o.frustumCulled = true;
  }
  buildGoal() {
    const g = this.level.goal, top = g.y + g.hy;
    const b = this.pb();
    const gold = () => GOLD;
    // two plates, the outer one a little smaller, and the collar
    for (const p of model('plate', [g.r, g.hy * 0.55, g.r], [g.x, g.y - g.hy * 0.45, g.z], { key: gold })) b.add(p.mat, p.geo);
    for (const p of model('plate', [g.r * 0.96, g.hy * 0.45, g.r * 0.96], [g.x, g.y + g.hy * 0.55, g.z], { key: gold })) b.add(p.mat, p.geo);
    b.add('paint:#c8302a', new THREE.RingGeometry(g.r * 0.45, g.r * 0.6, 40).rotateX(-Math.PI / 2).translate(g.x, top + 0.02, g.z));
    b.build(this.scene, { cast: true });
    const group = new THREE.Group();
    group.position.set(g.x + g.r * 0.6, top, g.z);
    const pole = new THREE.Mesh(cylinder(0.08, 7, 0.02, [1, 1], 12), this.platMat('metal:silver'));
    pole.position.y = 3.5;
    pole.castShadow = true;
    group.add(pole);
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide });
    const sh = { t: { value: 0 } };
    clothMat.onBeforeCompile = (s) => {
      s.uniforms.uT = sh.t;
      s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         float k = position.x / 2.6;
         transformed.z += sin(position.x * 2.2 - uT * 5.0) * 0.22 * k + sin(position.x * 5.0 - uT * 8.0 + position.y * 2.0) * 0.05 * k;`);
    };
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7, 20, 10).translate(1.3, -0.85, 0), clothMat);
    cloth.position.set(0.08, 6.8, 0);
    cloth.castShadow = true;
    group.add(cloth);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    beacon.position.y = 7.2;
    beacon.scale.setScalar(4);
    group.add(beacon);
    this.scene.add(group);
    this.goal = { cloth, sh, beacon };
    this.goalGroup = group;
  }

  // ------------------------------------------------------------------ fans and air
  streamMat(o) {
    const u = {
      uT: { value: 0 }, uLen: { value: o.len }, uR: { value: o.r }, uSpeed: { value: o.speed }, uSize: { value: o.size }, uScale: { value: 400 },
      uO: { value: o.o }, uDir: { value: o.dir }, uA: { value: o.a }, uB: { value: o.b },
      uMap: { value: this.puff || (this.puff = puffTex()) }, uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: o.opacity },
    };
    return new THREE.ShaderMaterial({ uniforms: u, vertexShader: STREAM_VS, fragmentShader: STREAM_FS, transparent: true, depthWrite: false });
  }
  stream(n, o, seed) {
    const g = new THREE.BufferGeometry();
    const s = new Float32Array(n * 3), p = new Float32Array(n * 3);
    let r = seed;
    const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
      s[i * 3] = rnd(); s[i * 3 + 1] = Math.cos(a) * d; s[i * 3 + 2] = Math.sin(a) * d;
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(s, 3));
    const pts = new THREE.Points(g, this.streamMat(o));
    pts.frustumCulled = false;
    this.streams.push(pts);
    return pts;
  }
  buildFans() {
    this.fanViews = [];
    this.streams = this.streams || [];
    const cols = this.level.colliders;
    for (const f of this.level.fans || []) {
      const body = cols[f.id];
      const g = new THREE.Group();
      g.position.set(f.x, f.y, f.z);
      g.rotation.y = Math.atan2(f.nx, f.nz);
      const b = this.pb();
      const R = 2.3;
      // an industrial fan: a black cage, a red motor, hanging from the ceiling
      for (const z of [0.35, -0.35]) b.add('metal:#30333a', new THREE.TorusGeometry(R, 0.07, 6, 40).translate(0, 0, z));
      for (let i = 0; i < 12; i++) b.add('metal:#30333a', new THREE.CylinderGeometry(0.03, 0.03, R, 4).translate(0, R / 2, 0.36).rotateZ(i * Math.PI / 6));
      b.add('metal:#30333a', new THREE.SphereGeometry(0.35, 12, 8).scale(1, 1, 0.5).translate(0, 0, 0.42));
      b.add('paint:#c8302a', new THREE.CylinderGeometry(0.8, 0.9, 1.4, 20).rotateX(Math.PI / 2).translate(0, 0, -1.0));
      const by = body.y - body.hy - f.y;
      b.add('metal:#30333a', new THREE.CylinderGeometry(0.18, 0.18, -by, 8).translate(0, by / 2, -1.0));
      b.add('metal:#30333a', cylinder(1.6, 0.5, 0.1, [1, 1], 28).translate(0, by + 0.25, -1.0));
      const ceil = Z_CEIL(f.zone);
      b.add('metal:#30333a', new THREE.CylinderGeometry(0.05, 0.05, ceil - f.y - 0.8, 4).translate(0, (ceil - f.y + 0.8) / 2, -1.0));
      b.build(g, { cast: true });
      const blades = new THREE.Group();
      const bb = this.pb();
      for (let i = 0; i < 3; i++) bb.add('metal:#b8bcc2', new THREE.SphereGeometry(1, 12, 6).scale(0.75, 1.9, 0.12).translate(0, 1.15, 0).rotateZ(i * Math.PI * 2 / 3));
      bb.build(blades);
      g.add(blades);
      this.scene.add(g);
      const n = new THREE.Vector3(f.nx, 0, f.nz), a = new THREE.Vector3(-f.nz, 0, f.nx), up = UP.clone();
      const s = this.stream(40, { len: f.len, r: f.r, speed: 0.55, size: 0.35, o: new THREE.Vector3(f.x, f.y, f.z).addScaledVector(n, 0.6), dir: n, a, b: up, color: '#ffffff', opacity: 0.55 }, 1000 + f.id);
      this.rooms[f.zone].add(s);
      this.fanViews.push({ g, blades, zone: f.zone });
    }
  }
  buildVents() {
    this.streams = this.streams || [];
    for (const v of this.level.fields || []) {
      const s = this.stream(70, {
        len: v.fy1 - v.fy0, r: v.fr * 0.9, speed: 3 / (v.fy1 - v.fy0), size: 0.9, o: new THREE.Vector3(v.x, v.fy0, v.z),
        dir: UP.clone(), a: new THREE.Vector3(1, 0, 0), b: new THREE.Vector3(0, 0, 1), color: '#eef6ff', opacity: 0.35,
      }, 77 + v.id);
      this.rooms[v.zone].add(s);
    }
  }

  // ------------------------------------------------------------------ per frame
  cullUpdate(cam, D) {
    const cy = cam.y;
    for (const it of this.cull.items) {
      const dx = it.x - cam.x, dy = it.y - cam.y, dz = it.z - cam.z, lim = (it.small ? D * 0.6 : D) + it.r;
      let far = dx * dx + dy * dy + dz * dz > lim * lim;
      if (!far) {
        for (const F of FLOORS) {
          if ((cy < F - FLOOR_PAD && it.y0 > F) || (cy > F + FLOOR_PAD && it.y1 < F)) { far = true; break; }
        }
      }
      if (it.d) {
        if (far !== !!it.d.far) { it.d.far = far; it.o.visible = !far; }
      } else it.o.visible = !far;
    }
  }

  update(dt, camera, pixelRatio, focus) {
    this.time += dt;
    const t = this.time;
    const f = focus || camera.position;
    this.hs += (f.y - this.hs) * Math.min(1, dt * 1.5);
    if (Math.abs(f.y - this.hs) > 60) this.hs = f.y;
    this.apply(this.sample(this.hs));
    this.sky.position.copy(camera.position);

    // the light and its shadow box follow the hero, moved in whole shadow texels
    const texel = this.shadowSpan / this.sun.shadow.mapSize.x;
    const L = this.sunDir;
    const hl = Math.hypot(L.x, L.z) || 1;
    const ax = L.z / hl, az = -L.x / hl;
    const bx = L.y * az, by = L.z * ax - L.x * az, bz = -L.y * ax;
    const u = Math.round((f.x * ax + f.z * az) / texel) * texel;
    const v = Math.round((f.x * bx + f.y * by + f.z * bz) / texel) * texel;
    const w = f.x * L.x + f.y * L.y + f.z * L.z;
    const sx = ax * u + bx * v + L.x * w, sy = by * v + L.y * w, sz = az * u + bz * v + L.z * w;
    this.sun.target.position.set(sx, sy, sz);
    this.sun.position.set(sx + L.x * 80, sy + L.y * 80, sz + L.z * 80);

    // the halls near the camera; the outside of the gym from the roof (or from outside)
    const cp = camera.position;
    const cz = gymZoneAt(cp.y);
    if (cz !== this.camZone) {
      this.camZone = cz;
      this.rooms.forEach((g, i) => { g.visible = Math.abs(i - cz) <= 1; });
    }
    const out = Math.abs(cp.x) > H || Math.abs(cp.z) > H;
    this.shell.visible = cp.y > ROOF_Y - 40 || out;

    this.cullUpdate(cp, GYM.DRAW[this.quality] || GYM.DRAW.medium);
    this.updateDyn(dt, t);

    for (const fl of this.flags) {
      if (!fl.g.visible) continue;
      fl.shader.t.value = t + fl.phase;
      fl.lift += (fl.target - fl.lift) * Math.min(1, dt * 2.2);
      fl.cloth.position.y = 1.05 + fl.lift * 2.15;
      fl.clothMat.color.setHex(fl.target ? 0xf2c414 : 0xd8d8dc);
      fl.flash = Math.max(0, fl.flash - dt * 1.5);
      fl.lamp.material.opacity = fl.current ? 0.75 + 0.25 * Math.sin(t * 3) : 0;
      fl.lamp.visible = !!fl.current;
      fl.lamp.scale.setScalar(1.0 + fl.flash * 4);
    }
    this.goal.sh.t.value = t;
    this.goal.beacon.material.opacity = 0.6 + 0.4 * Math.sin(t * 2.5);
    for (const fv of this.fanViews) if (fv.g.visible) fv.blades.rotation.z = t * 14;
    const scale = this.renderer.domElement.height * 0.5 * camera.projectionMatrix.elements[5];
    for (const s of this.streams) { const su = s.material.uniforms; su.uT.value = t; su.uScale.value = scale; }
  }

  updateDyn(dt, t) {
    const glows = this.mats.glows;
    for (const d of this.dyn) {
      if (d.far) continue;
      const c = d.c, g = d.group;
      if (c.kind === 'pendulum') {
        const th = c.tilt || 0;
        d.pan.position.set(c.x, c.y, c.z);
        d.pan.quaternion.setFromAxisAngle(d.axis, th * 0.25);
        // the cable: from the ring over the pan up to the pivot
        const h = _ph.copy(d.hook).applyQuaternion(d.pan.quaternion).add(d.pan.position);
        _pd.set(c.ox - h.x, c.oy - h.y, c.oz - h.z);
        const L = _pd.length();
        d.cable.position.copy(h);
        d.cable.quaternion.setFromUnitVectors(UP, _pd.multiplyScalar(1 / L));
        d.cable.scale.set(1, L, 1);
        continue;
      }
      g.position.set(c.x, c.y, c.z);
      g.rotation.y = c.yaw;
      if (c.kind === 'blink') {
        const m = !c.solid ? glows[2] : c.warn > 0 && Math.sin(t * 30) > 0 ? glows[1] : glows[0];
        for (const mesh of d.glow) mesh.material = m;
        // the box under the light goes see-through with it
        d.holder.visible = true;
        for (const mesh of d.holder.children) if (!d.glow.includes(mesh)) mesh.visible = c.solid;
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
        } else if (d.tumble) {
          d.tumble = 0; g.rotation.x = 0; g.rotation.z = 0; g.visible = true;
        }
      }
      if (d.rope) {
        const top = c.y + c.hy, len = Math.max(0.1, c.pulley - 0.3 - top);
        d.rope.position.set(0, c.hy, 0);
        d.rope.scale.y = len;
      }
    }
  }
}

// the platforms' soft rim light (so they stand out against the big halls)
function rimPatch(sh) {
  sh.uniforms.uRimColor = RIM.color;
  sh.uniforms.uRim = RIM.strength;
  sh.fragmentShader = 'uniform vec3 uRimColor;\nuniform float uRim;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
    'float rimF = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);\n' +
    'outgoingLight += uRimColor * uRim * rimF * rimF * rimF * (0.35 + 0.65 * diffuseColor.rgb / max(0.05, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));\n' +
    '#include <opaque_fragment>');
}
// the ceiling over a hall (the fans hang from it)
function Z_CEIL(zi) { return zi < 4 ? GYM.ZONES[zi + 1].y0 - GYM.SLAB : ROOF_Y + 200; }
