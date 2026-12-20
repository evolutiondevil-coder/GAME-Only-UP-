// THE GIANT'S HOUSE: the world as it is drawn. A standalone world (the same
// face to the game as RealWorld: time, update, setCheckpointState,
// setContrast, goalGroup, camSolid):
//   • light by room, blended by height: a warm kitchen, an evening living
//     room, a bright children's room, a dusty attic, daylight on the roof;
//     real shadows from one light that follows the hero (the rooms themselves
//     only receive them);
//   • the rooms are groups; only the room the camera is in and the ones next
//     to it are drawn;
//   • the platforms: the still ones merged per half room and material (one
//     vertex-coloured material per kind of surface), the moving ones each in
//     its own group; all of them drawn only within HOUSE.DRAW of the camera,
//     and not behind a floor (a room's platforms are hidden from the room
//     below or above unless the camera is close to the floor between them);
//   • the warm air over the vents and the wind of the fans as particles.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DrawCull, RIM } from '../real/platforms.js';
import { cylinder, box } from '../real/geometry.js';
import { glowTexture } from '../real/RealWorld.js';
import { poleSpot, poleSolid, poleMount } from '../flagPole.js';
import { HOUSE, houseZoneAt, roofIn, roofOut } from './houseConfig.js';
import { HouseMats } from './houseMats.js';
import { partsOf } from './houseParts.js';
import { Batcher, buildRooms, buildFurniture, buildPictures, buildOutside, buildSkyDome, makeShellMats } from './houseShell.js';
import { puffTex } from './houseTextures.js';

const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const H = HOUSE.HALF, W = HOUSE.WALL;
const UP = new THREE.Vector3(0, 1, 0);
const _ph = new THREE.Vector3(), _pd = new THREE.Vector3();
// the floors between the rooms (kitchen | living room | children's room | attic),
// and how close to one the camera must be to see past it (through its vent)
const FLOORS = HOUSE.ZONES.slice(1, 4).map((z) => z.y0 - HOUSE.SLAB / 2);
const FLOOR_PAD = 30;
// the half of a room a height is in (the still platforms are merged by it)
function halfRoom(y) {
  const zi = houseZoneAt(y), Z = HOUSE.ZONES;
  const y0 = Z[zi].y0, y1 = zi + 1 < Z.length ? Z[zi + 1].y0 : HOUSE.SUMMIT + 20;
  return zi * 2 + (y >= (y0 + y1) / 2 ? 1 : 0);
}

// the light of each room (blended by height)
const KEYS = [
  { y: 60, sun: '#fff0d8', sunI: 2.5, sky: '#fff4e2', ground: '#8a7058', hemiI: 0.95, env: 0.45, fog: '#eadfcb', fogD: 0.0026, exp: 0.84, rim: '#fff0d8' },
  { y: 300, sun: '#ffd9a4', sunI: 2.2, sky: '#ffe8cc', ground: '#6a4a3a', hemiI: 0.9, env: 0.42, fog: '#dcc5a6', fogD: 0.0028, exp: 0.86, rim: '#ffe2b8' },
  { y: 500, sun: '#f4f8ff', sunI: 2.5, sky: '#e8f0ff', ground: '#a090a8', hemiI: 1.0, env: 0.5, fog: '#e2e8f4', fogD: 0.0024, exp: 0.82, rim: '#eef4ff' },
  { y: 690, sun: '#ffd6a0', sunI: 2.0, sky: '#dcc8a8', ground: '#4a3a2a', hemiI: 0.8, env: 0.36, fog: '#bea888', fogD: 0.004, exp: 0.92, rim: '#ffdcb0' },
  { y: 870, sun: '#fff4e2', sunI: 2.9, sky: '#bcd8ff', ground: '#6a8a4a', hemiI: 0.7, env: 0.6, fog: '#c6dcf2', fogD: 0.0016, exp: 0.72, rim: '#dceaff' },
].map((k) => ({ ...k, sunC: new THREE.Color(k.sun), skyC: new THREE.Color(k.sky), groundC: new THREE.Color(k.ground), fogC: new THREE.Color(k.fog), rimC: new THREE.Color(k.rim) }));

// particles that stream along a direction (warm air over a vent, the wind of a fan)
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

export class HouseWorld {
  constructor(scene, level, renderer, { quality = 'medium' } = {}) {
    this.scene = scene;
    this.level = level;
    this.renderer = renderer;
    this.quality = quality;
    this.time = 0;
    this.hs = 0;
    this.shadows = quality !== 'low';
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.84;
    renderer.shadowMap.enabled = this.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.fog = new THREE.FogExp2(0xeadfcb, 0.0026);
    scene.fog = this.fog;

    this.mats = new HouseMats();
    makeShellMats(this.mats, renderer);
    this.sky = buildSkyDome(scene);
    this.buildLights();
    this.buildEnvironment();
    this.buildHouse();
    this.buildPlatforms();
    this.buildPulleys();
    this.buildFlags();
    this.buildGoal();
    this.buildMast();
    this.buildFans();
    this.buildVents();
    for (const f of this.flags) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y + 1.8, z: f.g.position.z, r: 2.5, d: null, small: true });
    for (const f of this.fanViews) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y, z: f.g.position.z, r: 6, d: null, small: true });
    // the height each thing spans (a merged half room by its box: its sphere is far too round)
    for (const it of this.cull.items) {
      if (!it.d && it.o.isMesh) {
        const g = it.o.geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        it.y0 = g.boundingBox.min.y; it.y1 = g.boundingBox.max.y;
      } else { it.y0 = it.y - it.r; it.y1 = it.y + it.r; }
    }
    this.camSolid = { sweep: (ox, oy, oz, dx, dy, dz, t) => this.roofSweep(ox, oy, oz, dx, dy, dz, t) };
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
    // the light comes in high, from the side of the windows
    this.sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 66), THREE.MathUtils.degToRad(155));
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

  // ------------------------------------------------------------------ the house
  buildHouse() {
    const { level, mats, scene } = this;
    this.rooms = HOUSE.ZONES.map(() => { const g = new THREE.Group(); scene.add(g); return g; });
    this.shell = new THREE.Group();
    scene.add(this.shell);
    const anim = {};
    const { bat, outside } = buildRooms(level, mats, this.rooms);
    buildFurniture(level, mats, bat, anim);
    buildPictures(level, bat, this.rooms);
    bat.forEach((b, i) => b.build(this.rooms[i]));
    outside.build(this.shell);
    this.garden = buildOutside(scene, mats);
    this.anim = anim;
    // the pendulum of the grandfather clock
    if (anim.clock) {
      const c = anim.clock, piv = new THREE.Group();
      piv.position.set(c.x, c.y - 10, c.z);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 92, 8).translate(0, -46, 0), mats.get('brass'));
      const bob = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 1, 28).rotateX(Math.PI / 2).translate(0, -96, 0), mats.get('brass'));
      if (!c.fz) { rod.rotation.y = Math.PI / 2; bob.rotation.y = Math.PI / 2; }
      piv.add(rod, bob);
      this.rooms[1].add(piv);
      this.clock = { piv, fz: c.fz };
    }
    // the mobile over the children's room
    if (anim.mobile) {
      const m = anim.mobile, g = new THREE.Group();
      g.position.set(m.x, 0, m.z);
      const b = new Batcher((k) => mats.get(k));
      const barY = m.y1 - 22;
      b.add('woodLight', new THREE.CylinderGeometry(0.25, 0.25, m.y1 - barY, 6).translate(0, (m.y1 + barY) / 2, 0));
      for (const a of [0, Math.PI / 2]) b.add('woodLight', box(2 * m.r, 0.7, 0.7, 0.2, [1, 1]).rotateY(a).translate(0, barY, 0));
      const things = [['star', '#ffd23f'], ['moon', '#f4f0c8'], ['planet', '#e85a3a'], ['cloud', '#ffffff']];
      things.forEach(([kind, col], i) => {
        const a = i * Math.PI / 2, x = Math.cos(a) * m.r, z = Math.sin(a) * m.r, y = barY - 12 - (i % 2) * 6;
        b.add('matte:#888888', new THREE.CylinderGeometry(0.08, 0.08, barY - y, 4).translate(x, (barY + y) / 2, z));
        if (kind === 'star') {
          const s = new THREE.Shape();
          for (let k = 0; k < 10; k++) { const aa = Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? 1.6 : 3.6; if (k) s.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); else s.moveTo(Math.cos(aa) * rr, Math.sin(aa) * rr); }
          b.add('plastic:' + col, new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: false }).translate(x, y - 3, z));
        } else if (kind === 'moon') {
          b.add('plastic:' + col, new THREE.TorusGeometry(3, 1.1, 8, 20, Math.PI * 1.2).translate(x, y - 3, z));
        } else if (kind === 'planet') {
          b.add('plastic:' + col, new THREE.SphereGeometry(3, 16, 12).translate(x, y - 3, z));
          b.add('plastic:#ffd23f', new THREE.TorusGeometry(4.6, 0.4, 6, 24).rotateX(1.2).translate(x, y - 3, z));
        } else {
          for (const [dx, dy, r] of [[0, 0, 2.6], [2.4, -0.6, 2], [-2.4, -0.6, 2]]) b.add('plastic:' + col, new THREE.SphereGeometry(r, 12, 8).translate(x + dx, y - 3 + dy, z));
        }
      });
      b.build(g, { receive: false });
      this.rooms[2].add(g);
      this.mobile = g;
    }
  }

  // ------------------------------------------------------------------ platforms
  // the platforms' materials: the house's ones with a soft rim light (so they
  // stand out against the big rooms; brighter for the high-contrast option)
  platMat(key) {
    const ck = key + '#rim';
    const cache = this.mats.cache;
    if (cache.has(ck)) return cache.get(ck);
    const base = this.mats.get(key);
    let m = base;
    if (key !== 'glow' && !base.transparent) {
      m = base.clone();
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uRimColor = RIM.color;
        sh.uniforms.uRim = RIM.strength;
        sh.fragmentShader = 'uniform vec3 uRimColor;\nuniform float uRim;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
          'float rimF = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);\n' +
          'outgoingLight += uRimColor * uRim * rimF * rimF * rimF * (0.35 + 0.65 * diffuseColor.rgb / max(0.05, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));\n' +
          '#include <opaque_fragment>');
      };
      m.customProgramCacheKey = () => 'house-rim';
    }
    cache.set(ck, m);
    return m;
  }
  buildPlatforms() {
    const { level, scene } = this;
    const bands = new Map();
    this.dyn = [];
    const matOf = (k) => this.platMat(k);
    for (const c of level.colliders) {
      if (!c.render || c.kind === 'goal') continue;
      const parts = partsOf(c);
      if (!c.dynamic) {
        const band = halfRoom(c.y);
        if (!bands.has(band)) bands.set(band, new Batcher(matOf));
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
        // the pan tilts a little as it swings; its chains (or cords) hang from a
        // ring above it and are fixed to it, so they always meet its rim; one rod
        // (or rope) runs from the pivot down to the ring, set every frame from the
        // pivot to wherever the ring is (the pivot itself stands still: buildPulleys)
        const pan = new THREE.Group(), cable = new THREE.Group();
        const len = c.len, wx = c.wnx, wz = c.wnz, arch = Math.min(2.6, len * 0.3);
        const brass = c.type === 'pendulum';
        const mat = brass ? 'metal:brass' : 'matte:#3a3028', rr = brass ? 0.07 : 0.05;
        const top = c.hy, hook = new THREE.Vector3(0, top + arch, 0);
        const pb = new Batcher(matOf);
        for (const p of parts) pb.add(p.mat, p.geo);
        for (let i = 0; i < 3; i++) {
          const a = Math.atan2(wz, wx) + (i * 2 * Math.PI) / 3 + Math.PI / 6;
          const e = new THREE.Vector3(Math.cos(a) * c.r * 0.84, top, Math.sin(a) * c.r * 0.84);
          const L = hook.distanceTo(e), mid = hook.clone().add(e).multiplyScalar(0.5);
          const g = new THREE.CylinderGeometry(rr, rr, L, 5);
          g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, hook.clone().sub(e).normalize()));
          pb.add(mat, g.translate(mid.x, mid.y, mid.z));
          // a clip where it holds the rim
          pb.add(brass ? 'metal:brass' : 'metal:iron', new THREE.BoxGeometry(0.22, 0.2, 0.22).translate(e.x, e.y + 0.07, e.z));
        }
        pb.add(brass ? 'metal:brass' : 'metal:iron', new THREE.TorusGeometry(0.2, 0.06, 5, 10).rotateY(Math.atan2(wx, wz)).translate(0, hook.y + 0.12, 0));
        pb.build(pan, { cast: true });
        const cb = new Batcher(matOf);
        cb.add(mat, new THREE.CylinderGeometry(rr * 1.6, rr * 1.6, 1, 6).translate(0, 0.5, 0));   // a unit rod, stretched to fit
        cb.build(cable, { cast: true });
        group.add(cable, pan);
        d.cable = cable; d.pan = pan; d.hook = hook.clone().setY(hook.y + 0.3);
        d.axis = new THREE.Vector3(-wz, 0, wx).normalize();
      } else {
        const holder = new THREE.Group();
        const b = new Batcher(matOf);
        for (const p of parts) b.add(p.mat, p.geo);
        const meshes = b.build(holder, { cast: true });
        group.add(holder);
        if (c.kind === 'blink') d.glow = meshes;
        if (c.pulley) {
          // the crate hangs on a rope from a pulley above (the rope gets longer and shorter)
          const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 5).translate(0, 0.5, 0), this.platMat('matte:#6a5a40'));
          group.add(rope);
          d.rope = rope;
          const hb = new Batcher(matOf);
          const pts = [];
          for (let i = 0; i <= 12; i++) { const t = (i / 12) * Math.PI; pts.push(new THREE.Vector3(c.hx * Math.cos(t), c.hy + 1.6 * Math.sin(t), 0)); }
          hb.add('metal:iron', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.05, 5));
          hb.build(holder, { cast: true });
        }
        d.holder = holder;
      }
      scene.add(group);
      this.dyn.push(d);
    }
    const statics = [];
    for (const b of bands.values()) statics.push(...b.build(scene, { cast: true, receive: true }));
    this.cull = new DrawCull(this.dyn.filter((d) => d.c.kind !== 'pendulum'), statics);
    // a swinging pan: its reach is round the pivot, the group stays at the origin
    for (const d of this.dyn) {
      if (d.c.kind !== 'pendulum') continue;
      this.cull.items.push({ o: d.group, x: d.c.ox, y: d.c.oy - d.c.len / 2, z: d.c.oz, r: d.c.len + 3, d, small: true });
    }
  }
  // the pulley over each crate that goes up and down
  buildPulleys() {
    const b = new Batcher((k) => this.platMat(k));
    for (const d of this.dyn) {
      const c = d.c;
      if (!c.pulley) continue;
      const yaw = c.yaw || 0;
      const beam = box(0.6, 0.6, 7, 0.08, [1, 1]).rotateY(yaw).translate(c.ax, c.pulley + 0.4, c.az);
      b.add('woodDark', beam);
      b.add('metal:iron', new THREE.TorusGeometry(0.55, 0.14, 6, 16).rotateY(yaw + Math.PI / 2).translate(c.ax, c.pulley - 0.3, c.az));
    }
    b.build(this.scene, { cast: true });
    // each pendulum's pivot block, hanging from the ceiling on a cord
    // (plain shapes, no shadows: one light draw for them all)
    const hb = new Batcher((k) => this.platMat(k));
    for (const d of this.dyn) {
      const c = d.c;
      if (c.kind !== 'pendulum') continue;
      const brass = c.type === 'pendulum';
      hb.add(brass ? 'metal:brass' : 'metal:iron', new THREE.BoxGeometry(0.5, 0.5, 1.2).rotateY(Math.atan2(c.wnx, c.wnz) + Math.PI / 2).translate(c.ox, c.oy, c.oz));
      const ceil = c.zone <= 2 ? HOUSE.ZONES[c.zone + 1].y0 - HOUSE.SLAB : roofIn(Math.abs(c.oz)) - 0.3, y0 = c.oy + 0.25;
      if (ceil <= y0) {
        // outside, over the roof: there is no ceiling, so it hangs from a bunch of balloons
        const top = y0 + 2.6, cols = ['plastic:#e8483a', 'plastic:#f2c414', 'plastic:#3a8ae8'];
        hb.add('matte:#3a3028', new THREE.CylinderGeometry(0.03, 0.03, top - y0, 4, 1, true).translate(c.ox, (y0 + top) / 2, c.oz));
        for (let i = 0; i < 3; i++) {
          const a = i * 2.1 + c.ox, bx = c.ox + Math.cos(a) * 0.55, bz = c.oz + Math.sin(a) * 0.55, by = top + 0.9 + (i % 2) * 0.35;
          const s = new THREE.Vector3(bx - c.ox, by - top, bz - c.oz), L = s.length();
          hb.add('matte:#3a3028', new THREE.CylinderGeometry(0.02, 0.02, L, 3, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, s.normalize())).translate((bx + c.ox) / 2, (by + top) / 2, (bz + c.oz) / 2));
          hb.add(cols[i], new THREE.SphereGeometry(0.75, 10, 8).scale(1, 1.2, 1).translate(bx, by + 0.85, bz));
        }
        continue;
      }
      hb.add(brass ? 'metal:brass' : 'matte:#3a3028', new THREE.CylinderGeometry(0.07, 0.07, ceil - y0, 6, 1, true).translate(c.ox, (y0 + ceil) / 2, c.oz));
      hb.add(brass ? 'metal:brass' : 'metal:iron', new THREE.BoxGeometry(0.9, 0.2, 0.9).translate(c.ox, ceil - 0.1, c.oz));
    }
    hb.build(this.scene, { cast: false });
  }

  // ------------------------------------------------------------------ flags
  buildFlags() {
    const level = this.level;
    this.flags = [];
    const glow = this.glowTex || (this.glowTex = glowTexture());
    const clothGeo = new THREE.PlaneGeometry(1.3, 0.85, 16, 8).translate(0.65, -0.425, 0);
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 3.3, 8).translate(0, 1.65, 0);
    const tipGeo = new THREE.ConeGeometry(0.05, 0.25, 8).translate(0, 3.42, 0);
    const poleMat = this.platMat('woodLight');
    level.checkpoints.forEach((cp, i) => {
      if (cp.goal) return;
      const c = level.colliders[cp.id];
      // to the right of the way on (not behind the hero: the camera is there)
      const ex = cp.nx - c.x, ez = cp.nz - c.z, l = Math.hypot(ex, ez) || 1;
      const dx = -ez / l, dz = ex / l;
      // (just outside the edge, beside the way on; solid; the cloth streams out)
      const at = poleSpot(c, dx, dz);
      poleSolid(level, at.x, cp.y, at.z, 3.5);
      const g = new THREE.Group();
      g.position.set(at.x, cp.y, at.z);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.castShadow = true;
      const tip = new THREE.Mesh(tipGeo, poleMat);
      g.add(pole, tip, new THREE.Mesh(poleMount(dx, dz), poleMat));
      const clothMat = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.85, side: THREE.DoubleSide });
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
      cloth.rotation.y = Math.atan2(-dz, dx);   // streams out, away from the platform
      g.add(cloth);
      const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x55ff77, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 }));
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

  // ------------------------------------------------------------------ the top
  buildGoal() {
    const g = this.level.goal, top = g.y + g.hy;
    const b = new Batcher((k) => this.platMat(k));
    b.add('metal:steel', cylinder(g.r, g.hy * 2, 0.1, [1, 1], 48).translate(g.x, g.y, g.z));
    b.add('metal:gold', new THREE.TorusGeometry(g.r - 0.1, 0.12, 8, 48).rotateX(Math.PI / 2).translate(g.x, top - 0.05, g.z));
    b.add('paint:#c8302a', new THREE.RingGeometry(g.r * 0.35, g.r * 0.55, 40).rotateX(-Math.PI / 2).translate(g.x, top + 0.01, g.z));
    b.build(this.scene, { cast: true });
    const group = new THREE.Group();
    group.position.set(g.x + g.r * 0.6, top, g.z);
    poleSolid(this.level, g.x + g.r * 0.6, top, g.z, 7, 0.12);   // (the flag on the top: solid)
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
  // the TV mast on the chimney, with two aerials on it
  buildMast() {
    const m = this.level.colliders.find((c) => c.kind === 'mast');
    if (!m) return;
    const b = new Batcher((k) => this.platMat(k));
    const y0 = m.y - m.hy, y1 = m.y + m.hy;
    b.add('metal:steel', new THREE.CylinderGeometry(m.r, m.r, y1 - y0, 12).translate(m.x, (y0 + y1) / 2, m.z));
    for (let y = y0 + 6; y < y1 - 1; y += 6) b.add('metal:iron', new THREE.CylinderGeometry(m.r + 0.08, m.r + 0.08, 0.3, 12).translate(m.x, y, m.z));
    b.add('metal:iron', box(2.4, 0.8, 2.4, 0.1, [1, 1]).translate(m.x, y0 + 0.4, m.z));
    for (const [k, yaw] of [[0.3, 0.4], [0.62, 2.1]]) {
      const y = lerp(y0, y1, k);
      b.add('metal:silver', new THREE.CylinderGeometry(0.07, 0.07, 7, 6).rotateX(Math.PI / 2).rotateY(yaw).translate(m.x, y, m.z));
      for (let i = 0; i < 7; i++) {
        const t = -3.2 + i * (6.4 / 6), w = 3.2 - i * 0.25;
        b.add('metal:silver', new THREE.CylinderGeometry(0.04, 0.04, w, 5).rotateZ(Math.PI / 2).rotateY(yaw).translate(m.x + Math.sin(yaw) * t, y, m.z + Math.cos(yaw) * t));
      }
    }
    const meshes = b.build(this.scene, { cast: true });
    for (const o of meshes) o.frustumCulled = true;
  }

  // ------------------------------------------------------------------ fans and warm air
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
      const b = new Batcher((k) => this.platMat(k));
      const R = 2.3;
      // the cage: rings and spokes, the motor behind, the stand and its base below
      for (const z of [0.35, -0.35]) b.add('metal:silver', new THREE.TorusGeometry(R, 0.06, 6, 40).translate(0, 0, z));
      for (let i = 0; i < 12; i++) b.add('metal:silver', new THREE.CylinderGeometry(0.03, 0.03, R, 4).translate(0, R / 2, 0.36).rotateZ(i * Math.PI / 6));
      b.add('metal:silver', new THREE.SphereGeometry(0.35, 12, 8).scale(1, 1, 0.5).translate(0, 0, 0.42));
      b.add('paint:#2a6ad8', new THREE.CylinderGeometry(0.8, 0.9, 1.4, 20).rotateX(Math.PI / 2).translate(0, 0, -1.0));
      b.add('paint:#2a6ad8', new THREE.CylinderGeometry(0.18, 0.18, 3.2, 10).translate(0, -2.2, -1.0));
      const by = body.y - body.hy - f.y;
      b.add('paint:#2a6ad8', cylinder(1.6, 0.5, 0.1, [1, 1], 28).translate(0, by + 0.25, -1.0));
      b.add('paint:#2a6ad8', new THREE.CylinderGeometry(0.18, 0.18, -by - 3.8, 8).translate(0, (by - 3.8) / 2, -1.0));
      // it hangs on a cord from the ceiling (the house floats it at the right height)
      const ceil = f.zone <= 2 ? HOUSE.ZONES[f.zone + 1].y0 - HOUSE.SLAB : roofIn(Math.abs(f.z)) - 0.5;
      b.add('matte:#2a2a2a', new THREE.CylinderGeometry(0.05, 0.05, ceil - f.y - 0.8, 4).translate(0, (ceil - f.y + 0.8) / 2, -1.0));
      b.build(g, { cast: true });
      const blades = new THREE.Group();
      const bb = new Batcher((k) => this.platMat(k));
      for (let i = 0; i < 3; i++) bb.add('plastic:#cfe6ff', new THREE.SphereGeometry(1, 12, 6).scale(0.75, 1.9, 0.12).translate(0, 1.15, 0).rotateZ(i * Math.PI * 2 / 3));
      bb.build(blades);
      g.add(blades);
      this.scene.add(g);
      // the wind: streaks across the gap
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
        dir: UP.clone(), a: new THREE.Vector3(1, 0, 0), b: new THREE.Vector3(0, 0, 1), color: '#fff6e8', opacity: 0.35,
      }, 77 + v.id);
      this.rooms[v.zone].add(s);
    }
  }

  // ------------------------------------------------------------------ the camera and the roof
  // the roof has no collider: keep the camera on the hero's side of it
  roofSweep(ox, oy, oz, dx, dy, dz, maxT) {
    const inX = (x, m) => Math.abs(x) < m;
    let mode = 0;
    if (inX(ox, H) && inX(oz, H) && oy > HOUSE.KNEE - 10 && oy < roofIn(Math.abs(oz))) mode = 1;            // in the attic
    else if (inX(ox, H + W + 1) && inX(oz, H + W + 6) && oy > roofOut(Math.abs(oz))) mode = 2;                 // over the roof
    if (!mode) return Infinity;
    for (let t = 0.2; t <= maxT; t += 0.2) {
      const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
      if (mode === 1 && inX(x, H) && y > roofIn(Math.abs(z)) - 0.5) return Math.max(0, t - 0.2);
      if (mode === 2 && inX(x, H + W + 1) && inX(z, H + W + 6) && y < roofOut(Math.abs(z)) + 0.5) return Math.max(0, t - 0.2);
    }
    return Infinity;
  }

  // ------------------------------------------------------------------ per frame
  // DrawCull's distance test, and nothing drawn behind a floor far from the camera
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

    // the rooms near the camera; the outside of the house from the attic up (or from outside)
    const cp = camera.position;
    const cz = houseZoneAt(cp.y);
    if (cz !== this.camZone) {
      this.camZone = cz;
      this.rooms.forEach((g, i) => { g.visible = Math.abs(i - cz) <= 1; });
    }
    this.shell.visible = cp.y > HOUSE.KNEE - 40 || Math.abs(cp.x) > H || Math.abs(cp.z) > H;

    this.cullUpdate(cp, HOUSE.DRAW[this.quality] || HOUSE.DRAW.medium);
    this.updateDyn(dt, t);

    for (const fl of this.flags) {
      if (!fl.g.visible) continue;
      fl.shader.t.value = t + fl.phase;
      fl.lift += (fl.target - fl.lift) * Math.min(1, dt * 2.2);
      fl.cloth.position.y = 1.05 + fl.lift * 2.15;
      fl.clothMat.color.setHex(fl.target ? 0xd6402a : 0xf2efe6);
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
    if (this.mobile) this.mobile.rotation.y = t * 0.08;
    if (this.clock) { const a = Math.sin(t * Math.PI / 2.2) * 0.12; if (this.clock.fz) this.clock.piv.rotation.z = a; else this.clock.piv.rotation.x = a; }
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
        // the rod: from the ring over the pan up to the pivot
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
        const top = c.y + c.hy + 1.6, len = Math.max(0.1, c.pulley - 0.3 - top);
        d.rope.position.set(0, c.hy + 1.6, 0);
        d.rope.scale.y = len;
      }
    }
  }
}
