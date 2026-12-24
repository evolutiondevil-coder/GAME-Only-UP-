// THE VOLCANO: the realistic look. An island in the ocean, a jungle round the
// foot of a giant volcano; the way winds up its cliffs through five zones:
//   the jungle (waterfalls, an old temple, lianas), the lava fields (rivers and
//   pools of lava), the obsidian cliffs (glassy black rock, falls of lava,
//   geysers), the ash cloud (dark, lightning in it, bombs of lava falling),
//   the crater (over the lake of lava, up the glowing lava spine to the top).
// The sky goes from a hazy tropical morning to a red dusk over the clouds of ash.
import * as THREE from 'three';
import { RealWorld, prepareKeys, sampleKeys, glowTexture, cloudTexture } from '../real/RealWorld.js';
import { buildPlatforms, DrawCull } from '../real/platforms.js';
import { Forest, foliageMaterial } from '../real/vegetation.js';
import { annulus, cylinder, merge, projectUV } from '../real/geometry.js';
import { radialDisc } from '../disc.js';
import { curtainMaterial, WATER_ORDER } from '../river/water.js';
import { boulder, rockBlock } from '../river/props.js';
import { VOLCANO, coneR, craterR, domeR } from './volcanoConfig.js';
import { volcanoParts, registerVolcanoMaterials } from './volcanoParts.js';
import { lavaMaterial, hotRock } from './lava.js';
import { Terrain, vnoise } from '../river/terrain.js';
import { inVolcano } from './volcanoPhys.js';
import { pendulumRopes, POOL_RIM } from './volcanoLevel.js';
import { mulberry32 } from '../rng.js';

const TAU = Math.PI * 2;
const V = VOLCANO, RIM = V.CONE.RIM, K = V.CRATER, D = V.DOME;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// the sky by height
const KEYS = prepareKeys([
  { y: 0, elev: 30, azim: 118, turb: 3.4, ray: 1.9, mie: 0.006, mieG: 0.84, sun: '#ffe6c4', sunI: 2.4, env: 0.62, fog: '#a8c4cc', fogD: 0.0016, exp: 0.55, cov: 0.32 },
  { y: 170, elev: 40, azim: 140, turb: 3.0, ray: 1.7, mie: 0.005, mieG: 0.82, sun: '#fff0dc', sunI: 2.5, env: 0.64, fog: '#b0c4c8', fogD: 0.0016, exp: 0.53, cov: 0.3 },
  { y: 310, elev: 38, azim: 165, turb: 4.6, ray: 1.8, mie: 0.006, mieG: 0.85, sun: '#ffdcb4', sunI: 2.45, env: 0.6, fog: '#c4aa96', fogD: 0.0022, exp: 0.54, cov: 0.26 },
  { y: 500, elev: 28, azim: 188, turb: 5.6, ray: 2.0, mie: 0.007, mieG: 0.86, sun: '#ffc894', sunI: 2.35, env: 0.56, fog: '#a8968a', fogD: 0.0023, exp: 0.56, cov: 0.24 },
  { y: 650, elev: 20, azim: 204, turb: 9.0, ray: 3.0, mie: 0.012, mieG: 0.9, sun: '#e0a070', sunI: 1.5, env: 0.42, fog: '#625a54', fogD: 0.0072, exp: 0.7, cov: 0.6 },
  { y: 770, elev: 14, azim: 212, turb: 9.5, ray: 3.2, mie: 0.012, mieG: 0.9, sun: '#d88a5a', sunI: 1.4, env: 0.4, fog: '#544a46', fogD: 0.008, exp: 0.72, cov: 0.6 },
  { y: 840, elev: 7, azim: 218, turb: 6.0, ray: 2.7, mie: 0.008, mieG: 0.9, sun: '#ff8c4c', sunI: 2.1, env: 0.5, fog: '#8c5c4a', fogD: 0.0021, exp: 0.62, cov: 0.2 },
  { y: 1000, elev: 3.5, azim: 222, turb: 7.0, ray: 3.0, mie: 0.009, mieG: 0.92, sun: '#ff733a', sunI: 2.0, env: 0.48, fog: '#7a4a3a', fogD: 0.0016, exp: 0.64, cov: 0.14 },
]);
// how deep in the cloud of ash
const ashAt = (h) => smooth(585, 650, h) * (1 - smooth(780, 832, h));

// particles that stream along a direction (steam over a geyser, gas from a vent)
const STREAM_VS = `
  attribute vec3 seed;
  uniform float uT, uLen, uR, uSpeed, uSize, uScale, uSpread;
  uniform vec3 uO, uDir, uA, uB;
  varying float vA;
  void main(){
    float f = fract(seed.x + uT * uSpeed);
    vec3 p = uO + uDir * (f * uLen) + (uA * seed.y + uB * seed.z) * uR * (0.45 + uSpread * f);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.5 + f * 1.2) * uScale / max(0.5, -mv.z);
    vA = sin(f * 3.14159) * (1.0 - f * 0.4);
  }`;
const STREAM_FS = `
  uniform sampler2D uMap; uniform vec3 uColor; uniform float uOpacity;
  varying float vA;
  void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(uColor, t.a * vA * uOpacity); }`;

// a burst of embers (a bomb comes down): out and up from a point, then falling
const BURST_VS = `
  attribute vec3 dir;
  uniform float uAge, uSize, uScale; uniform vec3 uO;
  varying float vA;
  void main(){
    vec3 p = uO + dir * (uAge * 9.0) + vec3(0.0, uAge * 4.0 - 9.0 * uAge * uAge, 0.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * uScale / max(0.5, -mv.z);
    vA = clamp(1.0 - uAge / 1.2, 0.0, 1.0);
  }`;
const BURST_FS = `
  uniform sampler2D uMap; varying float vA;
  void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(vec3(4.0, 1.4, 0.3) * vA, t.a * vA); }`;

export class VolcanoWorld extends RealWorld {
  skyKeys() { return KEYS; }
  textureNames() { return ['wood', 'painted', 'stone', 'grass', 'rock', 'bark', 'rings', 'dirt']; }
  cloudAt() { return 0; }
  drawDist() { return V.DRAW[this.quality] || V.DRAW.medium; }
  sample(h) { const o = sampleKeys(this.keys, h); o.ash = ashAt(h); return o; }
  setSkyUniforms(u, s, forEnv = false) {
    super.setSkyUniforms(u, s, forEnv);
    u.uAsh.value = (s.ash || 0) * 0.82;   // (in the ash cloud the whole sky goes dark)
  }
  build() {
    const { scene, level, lib } = this;
    this.uTime = { value: 0 };
    this.hs = 0;
    this.low = this.quality === 'low';
    this.flash = 0;
    this.boltT = 3;
    this.lastBolt = null;
    this.erupt = -1;
    this.glow = glowTexture();
    registerVolcanoMaterials(lib, this.uTime, this.renderer);
    this.lava = lavaMaterial(this.uTime, this.renderer, { scale: 0.2, speed: 0.04 });
    this.planChannels();
    this.buildGround();
    this.buildMountain();
    this.buildCrater();
    const { dyn, statics } = buildPlatforms(scene, level, lib, { parts: volcanoParts(), extras: null });
    this.dyn = dyn;
    this.cull = new DrawCull(dyn, statics);
    const ropeMats = new Set([lib.get('liana', true), lib.get('chain', true)]);
    for (const d of dyn) {
      if (d.c.kind !== 'pendulum') continue;
      d.ropes = d.group.children.find((o) => ropeMats.has(o.material)) || null;
      if (d.ropes) d.ropes.matrixAutoUpdate = false;
    }
    this.buildArms();
    this.buildCheckpoints();
    for (const f of this.flags) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y + 1.8, z: f.g.position.z, r: 2.5, d: null, small: true });
    this.buildGoal();
    this.buildPools();
    this.buildLavaRivers();
    this.buildWaterfalls();
    this.buildFalls();
    this.buildFountains();
    this.buildGeysers();
    this.buildVents();
    this.buildBombs();
    this.buildCrystals();
    this.buildJungle();
    this.buildAshClouds();
    this.buildMotes();
    this.buildBirds();
    this.buildLightning();
    this.buildEruption();
    // a warm light from the nearest lava (it lights the hero and the rocks round a pool)
    this.lavaLight = new THREE.PointLight(0xff6a2a, 0, 26, 1.6);
    scene.add(this.lavaLight);
    this.camSolid = { sweep: (ox, oy, oz, dx, dy, dz, t) => this.sweep(ox, oy, oz, dx, dy, dz, t) };
  }

  // ------------------------------------------------------------------ the camera keeps out of the rock
  sweep(ox, oy, oz, dx, dy, dz, t) {
    for (let s = 0.3; s < t; s += 0.4) {
      if (inVolcano(ox + dx * s, oy + dy * s, oz + dz * s, 0.45)) return Math.max(0.2, s - 0.45);
    }
    return t;
  }

  // ------------------------------------------------------------------ gullies in the slope: waterfalls, rivers of lava
  planChannels() {
    const L = this.level, cols = L.colliders;
    this.channels = [];
    // three waterfalls in the jungle, each behind a wet stone of the way (it is wet from the spray)
    const wet = cols.filter((c) => c.type === 'wetstone');
    const used = [];
    for (const c of wet) {
      const a = Math.atan2(c.z, c.x);
      if (used.some((u) => Math.abs(angDiff(u, a)) < 0.9)) continue;
      const top = Math.min(196, c.y + 24 + (used.length * 13) % 20);
      this.channels.push({ kind: 'water', a0: a, y0: -2, y1: top, half: 2.6, depth: 1.9, wig: 0.025 });
      used.push(a);
      if (used.length >= 3) break;
    }
    // rivers of lava down the lava fields (behind the way, on the cliff)
    for (const a0 of [0.7, 2.2, 3.6, 5.1]) {
      this.channels.push({ kind: 'lava', a0, y0: 196, y1: 380 + (a0 * 37) % 60, half: 1.7 + (a0 % 1), depth: 1.6, wig: 0.05 });
    }
  }
  chanA(ch, y) { return ch.a0 + ch.wig * Math.sin(y / 37 + ch.a0 * 3); }
  // the gullies down the slope (as on a real volcano they run from the top
  // down and out, so they part as the mountain widens): g is 0 on a ridge and
  // 1 down in a gully, d how far in from the slope the hero is kept out of.
  // (Integer frequencies round the mountain: no seam.)
  relief(a, y) {
    const w1 = a * 19 + 0.9 * Math.sin(y * 0.012 + a * 2) + 0.4 * Math.sin(y * 0.031 + a * 5);
    const w2 = a * 37 + 1.2 * Math.sin(y * 0.021 + a * 3 + 1.7);
    const g = 0.68 * Math.pow(Math.abs(Math.sin(w1)), 0.75) + 0.32 * Math.abs(Math.sin(w2));
    const fine = 0.5 * Math.sin(a * 53 + y * 0.13 + 2.1) + 0.5 * Math.sin(a * 29 - y * 0.23);
    return { g, d: 0.9 + 4.4 * g + 0.35 * fine };
  }
  // the slope's surface as drawn: inside the slope the hero is kept out of
  surfR(a, y, rel = this.relief(a, y)) {
    const r = coneR(Math.min(y, RIM - 0.01));   // (at the rim itself, not closed over the crater)
    const fade = 1 - smooth(770, 800, y);
    let rr = r - rel.d * fade;
    for (const ch of this.channels) {
      if (y < ch.y0 - 6 || y > ch.y1 + 6) continue;
      const da = Math.abs(angDiff(a, this.chanA(ch, y))) * r;
      const top = smooth(ch.y1 + 6, ch.y1, y);
      // banks either side, the channel cut between them
      const kb = smooth(ch.half + 7, ch.half + 2.6, da) * top;
      if (kb > 0) rr = lerp(rr, r - 0.9, kb);
      const k = smooth(ch.half + 2.6, ch.half + 0.3, da) * top;
      if (k > 0) rr = lerp(rr, r - ch.depth - 0.5, k);
    }
    return rr;
  }

  // ------------------------------------------------------------------ the island: jungle floor, beach, ocean, other islands
  buildGround() {
    const { scene, lib } = this;
    // the floor of the jungle: grass, bare earth on the trodden places and round the foot of the cliff, stones
    const fg = new THREE.RingGeometry(1, 560, this.low ? 128 : 200, this.low ? 30 : 48).rotateX(-Math.PI / 2), fp = fg.attributes.position, mix = new Float32Array(fp.count * 4);
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i), z = fp.getZ(i), r = Math.hypot(x, z), n = vnoise(x * 0.05 + 7, z * 0.05), n2 = vnoise(x * 0.17, z * 0.17 + 9);
      const foot = 1 - smooth(coneR(0) - 2, coneR(0) + 9, r), way = 1 - smooth(0, 6, Math.abs(r - coneR(0) - 7 - n * 5));
      const rock = Math.min(1, smooth(0.72, 0.86, n * 0.6 + n2 * 0.5) + foot * 0.6), dirt = Math.min(1 - rock, Math.max(smooth(0.5, 0.75, n2 * 0.7 + (1 - n) * 0.4) * 0.9, way * 0.8, smooth(500, 555, r)));
      mix.set([Math.max(0, 1 - rock - dirt), rock, dirt, 0], i * 4);
    }
    fg.setAttribute('aMix', new THREE.BufferAttribute(mix, 4));
    const floor = new THREE.Mesh(fg, Terrain.prototype.material(this.sets));
    floor.receiveShadow = true;
    scene.add(floor);
    const sand = new THREE.Mesh(projectUV(new THREE.RingGeometry(540, 650, 128, 3).rotateX(-Math.PI / 2).translate(0, -0.08, 0), [5, 5]), lib.get('dirt::e2d2a8'));
    sand.receiveShadow = true;
    scene.add(sand);
    const sea = new THREE.Mesh(radialDisc(7000, 30, 128), new THREE.MeshStandardMaterial({ color: 0x0e4a66, roughness: 0.1, metalness: 0.15 }));
    sea.position.y = -0.7;
    scene.add(sea);
    this.sea = sea;
    // other islands in the haze
    const rnd = mulberry32(404);
    const geos = [];
    for (let i = 0; i < 7; i++) {
      const a = rnd() * TAU, r = 850 + rnd() * 600, h = 40 + rnd() * 150, w = h * (1.6 + rnd() * 1.4);
      const g = new THREE.ConeGeometry(w, h, 28, 4);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), z = p.getZ(k), y = p.getY(k);
        const q = 1 + 0.12 * Math.sin(Math.atan2(z, x) * 5 + i) * (0.5 - y / h);
        p.setXYZ(k, x * q, y, z * q);
      }
      g.computeVertexNormals();
      geos.push(g.translate(Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r));
    }
    const isl = new THREE.Mesh(merge(geos), new THREE.MeshLambertMaterial({ color: 0x4a6a40 }));
    scene.add(isl);
  }

  // ------------------------------------------------------------------ the mountain
  buildMountain() {
    const SEG = this.low ? 168 : 240, DY = this.low ? 6 : 4.5;
    const bands = [[-1, 200, 'jungle'], [200, 400, 'lava'], [400, 600, 'obsidian'], [600, RIM, 'ash']];
    const colAt = (a, y, n, g) => {
      // moss and soil low down, basalt, black glass, grey ash high up
      const moss = new THREE.Color('#8d8a72').lerp(new THREE.Color('#8a7f6c'), smooth(120, 190, y) * 0.8 + 0.2 * (0.5 + 0.5 * n));
      const bas = new THREE.Color('#5c504c').lerp(new THREE.Color('#7a4c3c'), 0.5 + 0.5 * Math.sin(a * 11 + y * 0.05));
      const obs = new THREE.Color('#201e2a').lerp(new THREE.Color('#3a3446'), 0.5 + 0.5 * n);
      const ash = new THREE.Color('#6e6864').lerp(new THREE.Color('#a49c94'), smooth(620, 790, y) * (0.6 + 0.4 * n));
      let c = moss;
      c = c.lerp(bas, smooth(185, 215, y));
      c = c.lerp(obs, smooth(385, 415, y));
      c = c.lerp(ash, smooth(585, 615, y));
      // green down the jungle's gullies, sulphur streaks high on the ridges
      c.lerp(new THREE.Color('#2f5a22'), g * g * 0.75 * (1 - smooth(150, 200, y)));
      c.lerp(new THREE.Color('#b49a44'), Math.max(0, n - 0.55) * (1 - g) * smooth(560, 640, y) * 0.9);
      if (y < 4) c.lerp(new THREE.Color('#3a3226'), smooth(4, 0, y));
      // light on the ridges, dark down the gullies
      return c.multiplyScalar(lerp(1.22, 0.58, g));
    };
    this.cone = [];
    for (const [y0, y1, kind] of bands) {
      const rows = Math.max(2, Math.round((y1 - y0) / DY));
      const pos = [], col = [], uv = [], glow = [], idx = [];
      for (let i = 0; i <= rows; i++) {
        const y = y0 + ((y1 - y0) * i) / rows;
        const R = coneR(Math.max(0, Math.min(y, RIM - 0.01)));
        const N = Math.max(8, Math.round((TAU * R) / 7));
        for (let j = 0; j <= SEG; j++) {
          const a = (j / SEG) * TAU;
          const rel = this.relief(a, Math.max(0, y));
          const r = this.surfR(a, Math.max(0, y), rel);
          pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
          const n = Math.sin(a * 13 + y * 0.07) * 0.6 + Math.sin(a * 29 - y * 0.11) * 0.4;
          const c = colAt(a, y, n, rel.g);
          col.push(c.r, c.g, c.b);
          uv.push((j / SEG) * N, y / 7);
          // the glowing cracks of the lava fields, brightest down the gullies where the lava runs
          glow.push(kind === 'lava' ? smooth(200, 230, y) * (1 - smooth(360, 400, y)) * (0.15 + 0.85 * rel.g * rel.g) * (0.6 + 0.4 * Math.max(0, n)) : 0);
        }
      }
      for (let i = 0; i < rows; i++) for (let j = 0; j < SEG; j++) {
        const a = i * (SEG + 1) + j, b = a + 1, c = a + SEG + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (kind === 'lava') g.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = this.coneMaterial(kind);
      const mesh = new THREE.Mesh(g, m);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.cone.push(mesh);
    }
  }

  // The rock of the slope: read at two sizes, so it is rough near by and still
  // shaped far away. In the jungle moss and hanging green lie on it, the lava
  // fields glow in their cracks, the obsidian is polished black glass.
  coneMaterial(kind) {
    const { rock, grass } = this.sets, glass = kind === 'obsidian';
    const m = glass
      ? new THREE.MeshStandardMaterial({ map: rock.map, normalMap: rock.normalMap, vertexColors: true, roughness: 0.2, metalness: 0.05 })
      : new THREE.MeshLambertMaterial({ map: rock.map, normalMap: rock.normalMap, vertexColors: true });
    const low = this.low;
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 vWN;\nvarying float vWY;\n' + (kind === 'lava' ? 'attribute float aGlow;\nvarying float vGlow;\n' : '') + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vWN = normal; vWY = position.y;${kind === 'lava' ? ' vGlow = aGlow;' : ''}`);
      let fs = 'varying vec3 vWN;\nvarying float vWY;\n' + (kind === 'lava' ? 'varying float vGlow;\n' : '') + (kind === 'jungle' ? 'uniform sampler2D tGrass;\n' : '') + sh.fragmentShader;
      fs = fs.replace('#include <map_fragment>', `
        vec4 r1 = texture2D(map, vMapUv * 2.1), r2 = texture2D(map, vMapUv.yx * 0.43 + 0.3);
        float hh = r1.a * 0.55 + r2.a * 0.45, mk = 0.0;
        diffuseColor.rgb *= ${glass ? '0.55 + 1.6 * r2.g * r1.g' : 'r1.rgb * (0.9 + 5.2 * r2.g)'};`);
      if (kind === 'jungle') {
        sh.uniforms.tGrass = { value: grass.map };
        // (moss on what faces up and in long patches down the wall; it thins out higher up)
        fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
        { vec4 gr = texture2D(tGrass, vMapUv * 2.6);
          float pt = texture2D(map, vMapUv * vec2(0.21, 0.07) + 0.6).a;
          mk = smoothstep(0.42, 0.62, pt * 1.1 + vWN.y * 0.55 - 0.18 + (gr.a - 0.5) * 0.35 - smoothstep(110.0, 200.0, vWY) * 0.7);
          diffuseColor.rgb = mix(diffuseColor.rgb, gr.rgb * vec3(0.78, 0.95, 0.7), mk); }`);
      }
      fs = fs.replace('#include <normal_fragment_maps>', `
        { vec3 mn = texture2D(normalMap, vNormalMapUv * 2.1).xyz * 2.0 - 1.0; ${low ? '' : 'vec3 m2 = texture2D(normalMap, vNormalMapUv.yx * 0.43 + 0.3).yxz * 2.0 - 1.0; mn.xy += m2.xy * 1.3;'}
          mn.xy *= ${glass ? '0.55' : '1.15'} * (1.0 - 0.6 * mk);
          normal = normalize(tbn * mn); }`);
      sh.fragmentShader = fs;
      if (kind === 'lava') hotRock(sh, this.uTime, this.renderer, { uvOf: 'vMapUv * 0.62', k: 'vGlow * 1.25', open: 0.5 });
    };
    m.customProgramCacheKey = () => 'volcano-cone-' + kind;
    return m;
  }

  // ------------------------------------------------------------------ the crater: its wall, the rim, the lake, the spine
  buildCrater() {
    const { scene, lib } = this;
    const SEG = this.low ? 96 : 144;
    // the inner wall (faces in), glowing red near the lake
    {
      const pos = [], idx = [], uv = [];
      const rows = 30;
      for (let i = 0; i <= rows; i++) {
        const y = K.LAKE_Y - 3 + ((RIM - (K.LAKE_Y - 3)) * i) / rows;
        const fade = 1 - smooth(785, 800, y);
        for (let j = 0; j <= SEG; j++) {
          const a = (j / SEG) * TAU;
          const n = 0.5 * Math.sin(a * 9 + y * 0.09) + 0.35 * Math.sin(a * 23 - y * 0.17) + 0.15 * Math.sin(a * 47 + y * 0.3);
          const r = Math.max(craterR(Math.max(K.LAKE_Y, y)), K.LAKE_R) + (0.6 + 0.6 * n) * fade;
          pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
          uv.push((j / SEG) * 48, y / 7);
        }
      }
      for (let i = 0; i < rows; i++) for (let j = 0; j < SEG; j++) {
        const a = i * (SEG + 1) + j, b = a + 1, c = a + SEG + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.MeshStandardMaterial({ map: this.sets.rock.map, normalMap: this.sets.rock.normalMap, color: 0x9a6a58, roughness: 0.95 });
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = 'varying float vY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = (modelMatrix * vec4(position, 1.0)).y;');
        sh.fragmentShader = 'varying float vY;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.6, 0.35, 0.05) * exp(-(vY - ${K.LAKE_Y.toFixed(1)}) / 7.0);`);
      };
      m.customProgramCacheKey = () => 'volcano-crater';
      scene.add(new THREE.Mesh(g, m));
    }
    // the rim (the ring of rock you can walk round)
    const rim = new THREE.Mesh(annulus(K.RIM_R - 0.6, V.CONE.TOP_R + 0.3, RIM, [3.2, 3.2], SEG), lib.get('rock::6a5a50'));
    rim.receiveShadow = true;
    scene.add(rim);
    // the lake of lava
    const lake = new THREE.Mesh(new THREE.CircleGeometry(craterR(K.LAKE_Y + 1) + 2, 72).rotateX(-Math.PI / 2), lavaMaterial(this.uTime, this.renderer, { scale: 0.13, speed: 0.025, hot: 0.95 }));
    lake.position.y = K.LAKE_Y;
    scene.add(lake);
    // the lava spine, from the lake to the top: dark rock glowing in its cracks
    {
      const pos = [], idx = [], uv = [];
      const S2 = this.low ? 48 : 72, rows = 60;
      for (let i = 0; i <= rows; i++) {
        const y = K.LAKE_Y - 2 + ((D.TOP - K.LAKE_Y + 2) * i) / rows;
        const R = domeR(Math.min(y, D.TOP - 0.01));
        for (let j = 0; j <= S2; j++) {
          const a = (j / S2) * TAU;
          const n = 0.5 * Math.sin(a * 5 + y * 0.05) + 0.3 * Math.sin(a * 11 - y * 0.12) + 0.2 * Math.sin(a * 19 + y * 0.31);
          const r = R - 0.35 - 0.45 * n;
          pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
          uv.push((j / S2) * Math.round(TAU * R / 6), y / 6);
        }
      }
      for (let i = 0; i < rows; i++) for (let j = 0; j < S2; j++) {
        const a = i * (S2 + 1) + j, b = a + 1, c = a + S2 + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const spine = new THREE.Mesh(g, lib.get('spine'));
      spine.receiveShadow = true;
      scene.add(spine);
      // its top, and the neck of rock up to the summit
      const gl = this.level.goal, neck = gl.r * 0.72, gBot = gl.y - gl.hy - 0.6;
      const cap = new THREE.Mesh(projectUV(new THREE.CircleGeometry(domeR(D.TOP - 0.01) - 0.3, 40).rotateX(-Math.PI / 2).translate(0, D.TOP, 0), [4, 4]), lib.get('spine'));
      scene.add(cap);
      if (gBot > D.TOP) {
        const nk = new THREE.Mesh(cylinder(neck, gBot - D.TOP + 1, 0.1, [4, 4], 24).translate(0, (gBot + D.TOP - 1) / 2, 0), lib.get('spine'));
        scene.add(nk);
      }
    }
  }

  // ------------------------------------------------------------------ pools of lava on the ledges
  buildPools() {
    const { scene, lib, level } = this;
    this.pools = [];
    for (const p of level.pools) {
      const yMax = p.y0 + p.amp;
      // a bowl of rock under the pool, narrowing down to a point (it grows out of the cliff)
      // (its top a flat ledge right round the lava: solid, you can walk round it)
      const R = POOL_RIM, lip = yMax + R.LIP;
      const pts = [
        new THREE.Vector2(0.01, p.y0 - 1.2), new THREE.Vector2(p.r - 0.4, p.y0 - 0.9), new THREE.Vector2(p.r + 0.05, yMax - 0.2),
        new THREE.Vector2(p.r + R.IN - 0.02, lip - 0.08), new THREE.Vector2(p.r + R.IN + 0.12, lip), new THREE.Vector2(p.r + R.OUT - 0.12, lip),
        new THREE.Vector2(p.r + R.OUT, lip - 0.1), new THREE.Vector2(p.r + R.OUT + 0.1, yMax - 1.2),
        new THREE.Vector2(p.r + 1.2, p.y0 - 2.5), new THREE.Vector2(p.r * 0.55, p.y0 - 6), new THREE.Vector2(0.01, p.y0 - 9),
      ];
      const bowl = new THREE.LatheGeometry(pts.reverse(), 48);
      bowl.translate(p.x, 0, p.z);
      const bowlMesh = new THREE.Mesh(projectUV(bowl.toNonIndexed(), [3.2, 3.2]), lib.get('rock::4a3c36'));
      bowlMesh.receiveShadow = true;
      scene.add(bowlMesh);
      // the rocks round the edge (solid: volcanoLevel.js places them)
      const geos = p.rocks.map((q) => boulder(q.r, q.top, q.bot, p.id * 9 + q.k, { rough: 0.14 }).translate(q.x, 0, q.z));
      if (geos.length) scene.add(new THREE.Mesh(merge(geos), lib.get('rock::3a302c')));
      const lava = new THREE.Mesh(new THREE.CircleGeometry(p.r + 0.08, 48).rotateX(-Math.PI / 2), this.lava);
      lava.position.set(p.x, p.y0, p.z);
      scene.add(lava);
      this.pools.push({ p, lava, bowl: bowlMesh });
    }
  }

  // ------------------------------------------------------------------ rivers of lava on the cliff (the lava fields)
  buildLavaRivers() {
    for (const ch of this.channels) {
      if (ch.kind !== 'lava') continue;
      const g = this.strip(ch, 0.5, 2.5);
      const m = lavaMaterial(this.uTime, this.renderer, { mode: 'fall', scale: (ch.y1 - ch.y0) * 0.09, speed: 0.6, fade: 0.12, side: THREE.DoubleSide });
      m.transparent = true;
      const o = new THREE.Mesh(g, m);
      o.renderOrder = WATER_ORDER;
      this.scene.add(o);
    }
  }
  // a strip down a gully, in front of its back wall (uv: x across 0..1, y down 0..1; or metres for water)
  strip(ch, out, dy, metres = false) {
    const pos = [], uv = [], idx = [];
    const rows = Math.max(2, Math.round((ch.y1 - ch.y0) / dy)), COLS = 4;
    for (let i = 0; i <= rows; i++) {
      const y = ch.y1 - ((ch.y1 - ch.y0) * i) / rows;
      const R = coneR(Math.max(0, y)) - ch.depth - 0.5 + out;
      const a = this.chanA(ch, y);
      const w = ch.half * (y < ch.y0 + 12 && ch.kind === 'lava' ? 1 + (ch.y0 + 12 - y) * 0.08 : 1);
      for (let j = 0; j <= COLS; j++) {
        const s = -1 + (2 * j) / COLS;
        const ang = a + (s * w) / R;
        const bulge = (1 - s * s) * 0.25;
        pos.push(Math.cos(ang) * (R + bulge), y, Math.sin(ang) * (R + bulge));
        if (metres) uv.push(s * w, ch.y1 - y); else uv.push(j / COLS, i / rows);
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < COLS; j++) {
      const a = i * (COLS + 1) + j, b = a + 1, c = a + COLS + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // ------------------------------------------------------------------ waterfalls in the jungle
  buildWaterfalls() {
    this.waterfalls = [];
    const mist = new THREE.SpriteMaterial({ map: cloudTexture(), color: 0xf4f8f8, transparent: true, opacity: 0.45, depthWrite: false });
    for (const ch of this.channels) {
      if (ch.kind !== 'water') continue;
      const g = this.strip(ch, 0.55, 3, true);
      const m = new THREE.Mesh(g, curtainMaterial(this.uTime, ch.y1 - ch.y0, ch.half, this.renderer));
      m.renderOrder = WATER_ORDER;
      this.scene.add(m);
      // a pool at its foot, mist over it
      const a = this.chanA(ch, 0), R = coneR(0) + 4;
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      const pool = new THREE.Mesh(new THREE.CircleGeometry(7, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2c5a5a, roughness: 0.08, metalness: 0.2 }));
      pool.position.set(x, 0.04, z);
      this.scene.add(pool);
      const sprites = [];
      for (let k = 0; k < 4; k++) {
        const s = new THREE.Sprite(mist);
        s.position.set(x + (k - 1.5) * 1.6, 2 + k * 1.3, z);
        s.scale.setScalar(9 + k * 2);
        this.scene.add(s);
        sprites.push(s);
      }
      this.waterfalls.push({ x, z, top: ch.y1, sprites });
    }
  }

  // ------------------------------------------------------------------ falls of lava across the way
  buildFalls() {
    const { scene, lib } = this;
    this.lfalls = [];
    for (const f of this.level.lavafalls) {
      const bx = -f.uz, bz = f.ux;
      const pos = [], uv = [], idx = [];
      const rows = Math.max(2, Math.round((f.y1 - f.y0) / 2)), COLS = 4;
      for (let i = 0; i <= rows; i++) {
        const y = f.y1 - ((f.y1 - f.y0) * i) / rows;
        for (let j = 0; j <= COLS; j++) {
          const s = (-1 + (2 * j) / COLS) * f.half;
          const bulge = (1 - (s / f.half) ** 2) * 0.12;
          pos.push(f.x + bx * s + f.ux * bulge, y, f.z + bz * s + f.uz * bulge);
          uv.push(j / COLS, i / rows);
        }
      }
      for (let i = 0; i < rows; i++) for (let j = 0; j < COLS; j++) {
        const a = i * (COLS + 1) + j, b = a + 1, c = a + COLS + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      const mat = lavaMaterial(this.uTime, this.renderer, { mode: 'fall', scale: (f.y1 - f.y0) * 0.16, speed: 1.4, fade: 0.25, side: THREE.DoubleSide });
      const sheet = new THREE.Mesh(g, mat);
      sheet.renderOrder = WATER_ORDER + 1;
      scene.add(sheet);
      // the lip of rock it pours from, out of the cliff
      const R = Math.hypot(f.x, f.z), rx = f.x / R, rz = f.z / R;
      const inner = coneR(f.y1) - 2.5, outer = R + f.half * Math.abs(bx * rx + bz * rz) + 0.8;
      const len = Math.max(2, outer - inner), mid = (inner + outer) / 2;
      const lip = rockBlock(1.9, 1.6, len, f.a * 3 + 1, 0.1, false);
      lip.rotateY(Math.atan2(rx, rz)).translate(rx * mid, f.y1 + 0.75, rz * mid);
      const lipM = new THREE.Mesh(lip, lib.get('rock::2a2628'));
      scene.add(lipM);
      // a glowing pool on top of the lip where it gathers
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, len * 0.9).rotateX(-Math.PI / 2).rotateY(Math.atan2(rx, rz)), this.lava);
      gl.position.set(rx * mid, f.y1 + 1.58, rz * mid);
      scene.add(gl);
      const drips = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xff7a2a, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 }));
      drips.position.set(f.x, f.y1 - 0.3, f.z);
      drips.scale.set(f.half * 2, 1.4, 1);
      scene.add(drips);
      this.lfalls.push({ f, sheet, mat, drips });
    }
  }

  // ------------------------------------------------------------------ lava fountains from the lake (the crater)
  buildFountains() {
    this.fts = [];
    for (const f of this.level.fountains) {
      const mat = lavaMaterial(this.uTime, this.renderer, { mode: 'fall', scale: 18, speed: -2.2, fade: 0.02, side: THREE.DoubleSide });
      mat.depthWrite = true;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(f.r * 0.8, f.r * 1.15, 1, 14, 1, true).translate(0, 0.5, 0), mat);
      col.position.set(f.x, f.y0, f.z);
      col.visible = false;
      this.scene.add(col);
      const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      head.scale.setScalar(f.r * 7);
      head.visible = false;
      this.scene.add(head);
      this.fts.push({ f, col, head });
    }
  }

  // ------------------------------------------------------------------ particle streams
  streamMat(o) {
    const u = {
      uT: { value: 0 }, uLen: { value: o.len }, uR: { value: o.r }, uSpeed: { value: o.speed }, uSize: { value: o.size }, uScale: { value: 400 }, uSpread: { value: o.spread || 0.9 },
      uO: { value: o.o }, uDir: { value: o.dir }, uA: { value: o.a }, uB: { value: o.b },
      uMap: { value: this.puff || (this.puff = cloudTexture()) }, uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: o.opacity },
    };
    return new THREE.ShaderMaterial({ uniforms: u, vertexShader: STREAM_VS, fragmentShader: STREAM_FS, transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });
  }
  stream(n, o, seed) {
    const g = new THREE.BufferGeometry();
    const s = new Float32Array(n * 3), p = new Float32Array(n * 3);
    const rnd = mulberry32(seed);
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd());
      s[i * 3] = rnd(); s[i * 3 + 1] = Math.cos(a) * d; s[i * 3 + 2] = Math.sin(a) * d;
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(s, 3));
    const pts = new THREE.Points(g, this.streamMat(o));
    pts.frustumCulled = false;
    this.scene.add(pts);
    return pts;
  }

  // the geysers: steam that shoots up while it blows; the crater's column of heat
  buildGeysers() {
    this.gys = [];
    const n = this.low ? 50 : 90;
    for (const f of this.level.fields) {
      const heat = !!f.heat, H = f.fy1 - f.fy0 + 3;
      const pts = this.stream(n, {
        len: H, r: f.fr * (heat ? 0.9 : 0.75), speed: heat ? 0.28 : 0.9, size: heat ? 0.5 : 2.6, spread: heat ? 0.3 : 0.9,
        o: new THREE.Vector3(f.x, f.fy0 + 0.1, f.z), dir: new THREE.Vector3(0, 1, 0), a: new THREE.Vector3(1, 0, 0), b: new THREE.Vector3(0, 0, 1),
        color: heat ? '#ff8a3a' : '#f4f2ee', opacity: heat ? 0.9 : 0.55, add: heat,
      }, 77 + f.id);
      this.gys.push({ f, pts, on: heat ? 1 : 0, H });
    }
  }
  // the vents of hot gas in the cliff (they blow you sideways)
  buildVents() {
    this.vents = [];
    const n = this.low ? 40 : 70;
    for (const v of this.level.fans) {
      const dir = new THREE.Vector3(v.nx, 0, v.nz), a = new THREE.Vector3(-v.nz, 0, v.nx), b = new THREE.Vector3(0, 1, 0);
      const pts = this.stream(n, { len: v.len, r: v.r * 0.85, speed: 0.55, size: 2.2, o: new THREE.Vector3(v.x, v.y, v.z), dir, a, b, color: '#e6dca0', opacity: 0.32 }, 300 + Math.round(v.x * 7));
      // the vent's mouth: a crust of yellow sulphur on the rock
      const m = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.35, 6, 12).rotateY(Math.atan2(v.nx, v.nz)), this.lib.get('sulfur'));
      m.position.set(v.x - v.nx * 0.3, v.y, v.z - v.nz * 0.3);
      this.scene.add(m);
      this.vents.push({ v, pts, mouth: m });
    }
  }

  // ------------------------------------------------------------------ lava bombs (the ash cloud)
  buildBombs() {
    this.bombViews = [];
    const ringMat = () => new THREE.MeshBasicMaterial({ color: 0xff3a10, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const trailMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(V.BOMB.R - 0.3, V.BOMB.R, 40).rotateX(-Math.PI / 2), ringMat());
      const fill = new THREE.Mesh(new THREE.CircleGeometry(V.BOMB.R - 0.3, 40).rotateX(-Math.PI / 2), ringMat());
      const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), this.lib.get('spine'));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xff8a3a, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      glow.scale.setScalar(4.5);
      rock.add(glow);
      const trail = new THREE.Mesh(new THREE.ConeGeometry(0.55, 7, 8, 1, true).translate(0, 3.5, 0), trailMat);
      rock.add(trail);
      for (const o of [ring, fill, rock]) { o.visible = false; this.scene.add(o); }
      this.bombViews.push({ ring, fill, rock, trail, b: null });
    }
    // bursts where they come down
    this.bursts = [];
    const N = this.low ? 30 : 50;
    for (let i = 0; i < 3; i++) {
      const g = new THREE.BufferGeometry();
      const dir = new Float32Array(N * 3);
      const rnd = mulberry32(500 + i);
      for (let k = 0; k < N; k++) {
        const a = rnd() * TAU, u = rnd() * 0.9 + 0.1, s = 0.3 + rnd() * 0.7;
        dir[k * 3] = Math.cos(a) * Math.sqrt(1 - u * u) * s; dir[k * 3 + 1] = u * s * 1.2; dir[k * 3 + 2] = Math.sin(a) * Math.sqrt(1 - u * u) * s;
      }
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      g.setAttribute('dir', new THREE.BufferAttribute(dir, 3));
      const m = new THREE.ShaderMaterial({
        uniforms: { uAge: { value: 9 }, uSize: { value: 0.6 }, uScale: { value: 400 }, uO: { value: new THREE.Vector3() }, uMap: { value: this.glow } },
        vertexShader: BURST_VS, fragmentShader: BURST_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      pts.visible = false;
      const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffa050, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      flash.visible = false;
      this.scene.add(pts, flash);
      this.bursts.push({ pts, m, flash, age: 9 });
    }
    this.burstI = 0;
    this.bombPh = new Float32Array(this.level.bombs.length).fill(-1);
    this.booms = [];        // (for the sound: where a bomb came down near the camera)
  }
  boom(x, y, z) {
    const b = this.bursts[this.burstI++ % this.bursts.length];
    b.age = 0;
    b.m.uniforms.uO.value.set(x, y + 0.3, z);
    b.flash.position.set(x, y + 0.8, z);
    b.pts.visible = true; b.flash.visible = true;
  }

  // ------------------------------------------------------------------ fire crystals
  buildCrystals() {
    this.crystals = [];
    const mat = new THREE.MeshStandardMaterial({ color: 0xff6a2a, emissive: 0xff3a0a, emissiveIntensity: 1.8, roughness: 0.18, metalness: 0.1 });
    const geo = merge([
      new THREE.OctahedronGeometry(0.42, 0).scale(1, 2.1, 1),
      new THREE.OctahedronGeometry(0.26, 0).scale(1, 2, 1).rotateZ(0.5).translate(0.35, -0.25, 0.05),
      new THREE.OctahedronGeometry(0.22, 0).scale(1, 1.9, 1).rotateZ(-0.6).rotateY(1.2).translate(-0.3, -0.3, 0.15),
    ]);
    for (const c of this.level.crystals) {
      const g = new THREE.Group();
      g.position.set(c.x, c.y, c.z);
      const m = new THREE.Mesh(geo, mat);
      g.add(m);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xff7030, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.8 }));
      glow.scale.setScalar(3.4);
      g.add(glow);
      this.scene.add(g);
      this.crystals.push({ g, m, taken: false });
    }
  }
  setCrystalTaken(i, taken) { if (this.crystals[i]) this.crystals[i].taken = taken; }

  // ------------------------------------------------------------------ the jungle round the foot, palms by the beach, plants on the cliff
  buildJungle() {
    const { scene, level } = this;
    const rnd = mulberry32(911);
    const forest = new Forest(rnd);
    const low = level.colliders.filter((c) => c.render && c.y < 40);
    const clear = (x, z, d) => !low.some((c) => Math.hypot(c.x - x, c.z - z) < c.br + d);
    const sector = (x, z) => 'j' + Math.floor(((Math.atan2(z, x) + Math.PI) / TAU) * 10);
    const N = this.low ? 700 : this.quality === 'high' ? 1700 : 1150;
    const base = coneR(0);
    const palms = [];
    for (let i = 0; i < N; i++) {
      const a = rnd() * TAU, r = base + 3 + Math.pow(rnd(), 0.8) * 380;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (r > 548) continue;
      const k = rnd();
      if (r > 470 || (k < 0.12 && r > 260)) { if (clear(x, z, 4)) palms.push({ x, z, s: 0.85 + rnd() * 0.5, yaw: rnd() * TAU }); continue; }
      if (!clear(x, z, k < 0.55 ? 7 : 3)) continue;
      if (k < 0.55) forest.add('oak', x, -0.2, z, 1.7 + rnd() * 1.8, sector(x, z));
      else if (k < 0.7) forest.add('poplar', x, -0.2, z, 1.4 + rnd() * 1.2, sector(x, z));
      else if (k < 0.85) forest.add('bush', x, -0.1, z, 1.3 + rnd() * 1.6, sector(x, z));
      else forest.add('fern', x, -0.05, z, 1.6 + rnd() * 1.4, sector(x, z));
    }
    // plants growing on the cliff in the jungle zone
    const cols = level.colliders;
    const nearPlat = (x, y, z) => cols.some((c) => c.render && Math.abs(c.y - y) < 4 && Math.hypot(c.x - x, c.z - z) < c.br + 1.6);
    const NC = this.low ? 160 : 340;
    for (let i = 0; i < NC; i++) {
      const a = rnd() * TAU, y = 3 + Math.pow(rnd(), 1.3) * 190;
      const R = this.surfR(a, y) - 0.25;
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      if (nearPlat(x, y, z) || this.channels.some((ch) => ch.kind === 'water' && Math.abs(angDiff(a, this.chanA(ch, y))) * R < ch.half + 2)) continue;
      forest.add(rnd() < 0.6 ? 'bush' : 'fern', x, y - 0.4, z, 0.9 + rnd() * 1.3, 'c' + Math.floor(y / 50));
    }
    const fol = foliageMaterial();
    this.foliage = fol;
    forest.build(scene, fol.material);
    this.buildPalms(palms);
  }
  buildPalms(list) {
    if (!list.length) return;
    // one palm at unit scale: a leaning trunk and a crown of drooping fronds
    const parts = [];
    const brown = new THREE.Color('#7a6248'), green = new THREE.Color('#3f7a2c'), light = new THREE.Color('#6a9a3a');
    const paint = (g, c, c2 = null) => {
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const k = c2 ? Math.min(1, Math.max(0, g.attributes.position.getY(i) * 0.1)) : 0;
        const cc = c2 ? c.clone().lerp(c2, k) : c;
        col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    };
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.6, 4, 0), new THREE.Vector3(1.6, 8, 0), new THREE.Vector3(2.6, 11, 0)]);
    const trunk = new THREE.TubeGeometry(path, 10, 0.28, 6);
    parts.push(paint(trunk.toNonIndexed(), brown));
    const top = new THREE.Vector3(2.6, 11, 0);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const f = new THREE.PlaneGeometry(0.9, 4.6, 1, 6).translate(0, 2.3, 0);
      const p = f.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        p.setXYZ(i, p.getX(i) * (1 - y / 5.2), y * 0.85, -0.08 * y * y);   // narrowing, drooping
      }
      f.rotateX(-Math.PI / 2 + 0.5).rotateY(a).translate(top.x, top.y, top.z);
      f.computeVertexNormals();
      parts.push(paint(f.toNonIndexed(), green, light));
    }
    const g2 = new THREE.BufferGeometry();
    {
      // merge keeping colours
      let n = 0;
      for (const g of parts) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
      let o = 0;
      for (const g of parts) {
        const c = g.attributes.position.count;
        if (!g.attributes.normal) g.computeVertexNormals();
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
        o += c;
      }
      g2.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g2.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g2.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
    const inst = new THREE.InstancedMesh(g2, mat, list.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach((p, i) => {
      q.setFromEuler(e.set(0, p.yaw, 0));
      m4.compose(new THREE.Vector3(p.x, -0.1, p.z), q, new THREE.Vector3(p.s, p.s, p.s));
      inst.setMatrixAt(i, m4);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.receiveShadow = true;
    this.scene.add(inst);
  }

  // ------------------------------------------------------------------ the cloud of ash round the mountain
  buildAshClouds() {
    const rnd = mulberry32(61);
    const count = this.low ? 36 : 64;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uMap: { value: cloudTexture() }, uLit: { value: new THREE.Color('#9a8c82') }, uShade: { value: new THREE.Color('#463c38') }, uFog: { value: new THREE.Color() }, uFogD: { value: 0.004 }, uGlow: { value: 0 } },
      vertexShader: `
        varying vec2 vUv; varying vec3 vW;
        void main(){
          vUv = uv;
          vec4 c = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float s = length(instanceMatrix[0].xyz);
          vec4 mv = viewMatrix * c;
          mv.xy += position.xy * vec2(s, s * 0.6);
          vW = c.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uLit, uShade, uFog; uniform float uFogD, uGlow; varying vec2 vUv; varying vec3 vW;
        void main(){
          vec4 t = texture2D(uMap, vUv);
          vec3 col = mix(uShade, uLit, smoothstep(0.25, 0.8, vUv.y));
          col += vec3(1.0, 0.45, 0.2) * uGlow * (1.0 - vUv.y);
          float dist = length(vW - cameraPosition);
          float fd = uFogD * dist; float f = 1.0 - exp(-fd * fd);
          float near = smoothstep(10.0, 45.0, dist);
          gl_FragColor = vec4(col, t.a * near * (1.0 - f * 0.4) * 0.92);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, f);
        }`,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      const a = rnd() * TAU, y = 590 + rnd() * 220;
      const r = (y < RIM ? coneR(y) : 40) + 26 + Math.pow(rnd(), 1.6) * 300;
      const s = this.low ? 70 + rnd() * 100 : 90 + rnd() * 130;   // (fewer and smaller on Low: less to fill)
      m4.makeScale(s, s, s).setPosition(Math.cos(a) * r, y, Math.sin(a) * r);
      inst.setMatrixAt(i, m4);
    }
    inst.frustumCulled = false;
    inst.renderOrder = -2;
    this.scene.add(inst);
    this.ashPuffs = inst;
  }

  // ------------------------------------------------------------------ embers, ash, pollen round the camera
  buildMotes() {
    const mk = (n, color, size, opacity, add) => {
      const g = new THREE.BufferGeometry();
      const p = new Float32Array(n * 3);
      const rnd = mulberry32(n * 7 + 1);
      for (let i = 0; i < n; i++) { p[i * 3] = (rnd() - 0.5) * 60; p[i * 3 + 1] = (rnd() - 0.5) * 40; p[i * 3 + 2] = (rnd() - 0.5) * 60; }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const m = new THREE.PointsMaterial({ map: this.glow, color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true });
      if (add) { m.blending = THREE.AdditiveBlending; m.toneMapped = false; }
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      this.scene.add(pts);
      return { pts, base: p.slice(), m, opacity };
    };
    const k = this.low ? 0.55 : 1;
    this.pollen = mk(Math.round(220 * k), 0xfff0b0, 0.09, 0.6, false);
    this.embers = mk(Math.round(300 * k), 0xff7a2a, 0.13, 0.95, true);
    this.ashFall = mk(Math.round(1000 * k), 0x9a948e, 0.12, 0.8, false);
  }

  // ------------------------------------------------------------------ lightning in the ash
  buildLightning() {
    const m = new THREE.LineBasicMaterial({ color: 0xe8e4ff, transparent: true, opacity: 0, toneMapped: false, fog: false });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 40), 3));
    this.bolt = new THREE.Line(g, m);
    this.bolt.frustumCulled = false;
    this.scene.add(this.bolt);
  }
  strike(cam) {
    const rnd = Math.random;
    const a = rnd() * TAU, r = 80 + rnd() * 160;
    let x = cam.x + Math.cos(a) * r, z = cam.z + Math.sin(a) * r, y = Math.min(830, cam.y + 60 + rnd() * 40);
    const p = this.bolt.geometry.attributes.position;
    const n = p.count, drop = 80 + rnd() * 90;
    for (let i = 0; i < n; i++) {
      p.setXYZ(i, x, y, z);
      x += (rnd() - 0.5) * 8; z += (rnd() - 0.5) * 8; y -= drop / n * (0.6 + rnd() * 0.8);
    }
    p.needsUpdate = true;
    this.flash = 1;
    this.lastBolt = { t: this.time, d: r };
  }

  // ------------------------------------------------------------------ the finish: the volcano erupts
  buildEruption() {
    this.jets = [];
    const rnd = mulberry32(1234);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + rnd() * 0.5, r = domeR(K.LAKE_Y + 5) + 6 + rnd() * 12;
      const mat = lavaMaterial(this.uTime, this.renderer, { mode: 'fall', scale: 40, speed: -3, fade: 0.04, side: THREE.DoubleSide });
      const col = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.4, 1, 14, 1, true).translate(0, 0.5, 0), mat);
      col.position.set(Math.cos(a) * r, K.LAKE_Y, Math.sin(a) * r);
      col.visible = false;
      this.scene.add(col);
      this.jets.push({ col, h: 150 + rnd() * 120, delay: rnd() * 1.2 });
    }
  }
  // t: the world's time when the eruption began (null: over)
  eruptAt(t) { this.erupt = t == null ? -1 : t; }

  // ------------------------------------------------------------------ per frame
  apply(s, camera) {
    const ash = s.ash || 0;
    // lightning lights the whole cloud for an instant
    if (this.flash > 0) s.fogC = s.fogC.clone().lerp(new THREE.Color('#d8d4ec'), this.flash * 0.5 * Math.max(0.3, ash));
    s.sunI *= 1 - 0.45 * ash;
    super.apply(s, camera);
    const crater = smooth(790, 850, this.hs);
    this.hemi.intensity = 0.25 + ash * 0.35 + crater * 0.2 + this.flash * 2.5 * Math.max(0.3, ash);
    this.hemi.groundColor.set('#5a5048').lerp(new THREE.Color('#9a3a14'), crater);
    if (this.ashPuffs) {
      const u = this.ashPuffs.material.uniforms;
      u.uFog.value.copy(this.fogOut);
      u.uFogD.value = s.fogD * 0.55;
      u.uGlow.value = 0.25 * crater + this.flash * 0.6;
    }
  }

  // the arm each swinging stone hangs from: a bough (lianas) or a spur of basalt
  // (chains), out of the slope or the dome to just over its pivot. They stand
  // still: one merged mesh for each, no shadows of their own
  buildArms() {
    const UPV = new THREE.Vector3(0, 1, 0);
    const limb = (a, b, ra, rb, seg) => {
      const d = new THREE.Vector3().subVectors(b, a), len = d.length();
      const g = new THREE.CylinderGeometry(rb, ra, len, seg, 1, true);
      const q = new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize());
      return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
    };
    const geos = { bough: [], spur: [], liana: [], chain: [] };
    // the spreader under the pivot: a bar across the swing, the ropes hang from its
    // ends (volcanoLevel.pendulumRopes), two short ones up to the ring
    const spreader = (c, tip, k, rr) => {
      const P = pendulumRopes(c), y = c.oy - 0.15;
      const a = new THREE.Vector3(c.ox + (P[0][0] + P[1][0]) / 2, y, c.oz + (P[0][1] + P[1][1]) / 2);
      const b = new THREE.Vector3(c.ox + (P[2][0] + P[3][0]) / 2, y, c.oz + (P[2][1] + P[3][1]) / 2);
      geos[k === 'liana' ? 'bough' : 'spur'].push(limb(a, b, 0.13, 0.13, 6));
      geos[k].push(limb(a, tip, rr, rr, 4), limb(b, tip, rr, rr, 4));
    };
    for (const c of this.level.colliders) {
      if (c.kind !== 'pendulum' || !c.arm) continue;
      const vine = c.type === 'vine';
      const tip = new THREE.Vector3(c.ox, c.oy + (vine ? 0.3 : 0.45), c.oz);
      const root = new THREE.Vector3(c.arm[0], c.arm[1], c.arm[2]);
      const dx = tip.x - root.x, dz = tip.z - root.z, L = Math.hypot(dx, dz) || 1;
      // a little past the pivot, so the ropes meet the arm, not its end
      const end = tip.clone().add(new THREE.Vector3(dx / L * 0.6, 0.05, dz / L * 0.6));
      if (vine) {
        // a bough: bent up a little in the middle, thinner towards its end, a twig at the end
        const mid = root.clone().lerp(end, 0.55).add(new THREE.Vector3(0, 0.7, 0));
        geos.bough.push(limb(root, mid, 0.62, 0.42, 7), limb(mid, end, 0.42, 0.26, 7));
        geos.bough.push(limb(end, end.clone().add(new THREE.Vector3(dx / L * 0.9, 0.9, dz / L * 0.9)), 0.2, 0.06, 5));
        geos.liana.push(new THREE.TorusGeometry(0.33, 0.08, 4, 9).rotateY(Math.atan2(dx, dz)).translate(tip.x, tip.y, tip.z));
        spreader(c, tip, 'liana', 0.09);
      } else {
        // a spur of basalt: a six-sided beam, an iron ring for the chains under its end
        geos.spur.push(limb(root, end, 0.75, 0.5, 6));
        geos.chain.push(new THREE.TorusGeometry(0.42, 0.09, 4, 10).rotateY(Math.atan2(dx, dz)).translate(tip.x, tip.y - 0.05, tip.z));
        spreader(c, tip, 'chain', 0.08);
      }
    }
    const mats = { bough: 'bark::8a7a60', spur: 'rock::3a3634', liana: 'liana', chain: 'chain' };
    for (const [k, list] of Object.entries(geos)) {
      if (!list.length) continue;
      const m = new THREE.Mesh(merge(list), this.lib.get(mats[k]));
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  updateExtras(dt, camera, focus) {
    const t = this.time, cam = camera.position, L = this.level;
    this.uTime.value = t;
    if (this.foliage) this.foliage.uTime.value = t;
    const f = focus || cam;
    // pendulums: the platform stays level; its ropes lean with the swing
    for (const d of this.dyn) {
      if (!d.ropes || d.far) continue;
      const c = d.c, th = c.tilt || 0, sn = Math.sin(th), cs = Math.cos(th), top = c.hy;
      d.ropes.matrix.set(1, -c.wnx * sn, 0, c.wnx * sn * top, 0, cs, 0, top * (1 - cs), 0, -c.wnz * sn, 1, c.wnz * sn * top, 0, 0, 0, 1);
      d.ropes.matrixWorldNeedsUpdate = true;
    }
    // the pools: the lava rises and falls
    let lightD = 1e9, lx = 0, ly = 0, lz = 0, lk = 0;
    for (const pv of this.pools) {
      const p = pv.p, lvl = p.level !== undefined ? p.level : p.y0;
      pv.lava.position.y = lvl;
      const d = Math.hypot(p.x - f.x, lvl - f.y, p.z - f.z);
      pv.lava.visible = d < 400;
      if (d < lightD) { lightD = d; lx = p.x; ly = lvl + 2.5; lz = p.z; lk = 1; }
    }
    // the falls of lava pour, stop, pour again
    for (const v of this.lfalls) {
      const F = v.f, ph = F.ph || 0, near = Math.hypot(F.x - cam.x, (F.y0 + F.y1) / 2 - cam.y, F.z - cam.z) < 220;
      v.sheet.visible = near;
      if (!near) { v.drips.visible = false; continue; }
      const u = v.mat.uniforms.uCut.value;
      if (F.on) {
        // pouring (its tail falls away just after the cycle ends)
        u.set(0, 1);
      } else if (ph < 0.8) {
        u.set(Math.min(1, ph / 0.8), 1);
      } else if (F.warn > 0) {
        u.set(0, Math.min(1, F.warn * 1.1));
      } else u.set(1.1, 1.2);
      v.drips.visible = true;
      v.drips.material.opacity = F.on ? 0.9 : 0.25 + 0.5 * (F.warn || 0);
      const d = Math.hypot(F.x - f.x, F.z - f.z) + Math.abs((F.y0 + F.y1) / 2 - f.y) * 0.5;
      if (d < lightD && F.on) { lightD = d; lx = F.x; ly = f.y + 1; lz = F.z; lk = 0.8; }
    }
    // fountains: they rise from the lake when they are about to spout
    for (const v of this.fts) {
      const F = v.f, near = Math.abs(F.y1 - cam.y) < 160;
      let top = F.top || F.y0;
      if (!F.on && F.warn > 0) top = F.y0 + (F.y1 - 7 - F.y0) * F.warn * F.warn;
      const h = top - F.y0;
      v.col.visible = near && h > 0.5;
      v.head.visible = v.col.visible;
      if (v.col.visible) {
        v.col.scale.set(1 + 0.1 * Math.sin(t * 17), h, 1 + 0.1 * Math.cos(t * 13));
        v.head.position.set(F.x, top, F.z);
        v.head.material.opacity = F.on ? 1 : 0.6;
        const d = Math.hypot(F.x - f.x, F.z - f.z) + Math.abs(top - f.y) * 0.5;
        if (d < lightD) { lightD = d; lx = F.x; ly = top; lz = F.z; lk = F.on ? 1.2 : 0.6; }
      }
    }
    // the crater's lake
    if (f.y > K.LAKE_Y - 10 && f.y < K.LAKE_Y + 60 && Math.hypot(f.x, f.z) < 60) {
      const d = f.y - K.LAKE_Y;
      if (d < lightD) { lightD = d; lx = f.x; ly = K.LAKE_Y + 3; lz = f.z; lk = 1.5; }
    }
    // the light of the nearest lava
    if (this.lavaLight) {
      const k = lk * Math.max(0, 1 - lightD / 28);
      this.lavaLight.intensity = this.quality === 'low' ? 0 : k * (24 + 4 * Math.sin(t * 7));
      this.lavaLight.position.set(lx, ly, lz);
    }
    // geysers: steam while they blow, a few puffs before
    const scale = this.renderer.domElement.height * 0.5 * camera.projectionMatrix.elements[5];
    for (const g of this.gys) {
      const F = g.f, near = Math.hypot(F.x - cam.x, (F.fy0 + F.fy1) / 2 - cam.y, F.z - cam.z) < 160;
      g.pts.visible = near;
      if (!near) continue;
      const want = F.heat ? 1 : F.off ? (F.warn || 0) * 0.35 : 1;
      g.on += (want - g.on) * Math.min(1, dt * (want > g.on ? 10 : 3));
      const u = g.pts.material.uniforms;
      u.uT.value = t; u.uScale.value = scale;
      u.uOpacity.value = (F.heat ? 0.9 : 0.6) * g.on;
      u.uLen.value = F.heat ? g.H : g.H * (F.off ? 0.25 : 1);
    }
    for (const v of this.vents) {
      const q = v.v, near = Math.hypot(q.x - cam.x, q.y - cam.y, q.z - cam.z) < 110;
      v.pts.visible = near;
      if (near) { const u = v.pts.material.uniforms; u.uT.value = t; u.uScale.value = scale; }
    }
    // lava bombs: the nearest ones about to come down
    for (let i = 0; i < L.bombs.length; i++) {
      const b = L.bombs[i], ph = b.ph !== undefined ? b.ph : 0;
      if (this.bombPh[i] >= 0 && ph < this.bombPh[i] && Math.hypot(b.x - cam.x, b.y - cam.y, b.z - cam.z) < 140) {
        this.boom(b.x, b.y, b.z);
        this.booms.push({ t, d: Math.hypot(b.x - f.x, b.y - f.y, b.z - f.z) });
      }
      this.bombPh[i] = ph;
    }
    const act = L.bombs.filter((b) => b.warn > 0 && Math.abs(b.y - cam.y) < 70 && Math.hypot(b.x - cam.x, b.z - cam.z) < 110)
      .sort((a, b) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z)).slice(0, this.bombViews.length);
    this.bombViews.forEach((v, i) => {
      const b = act[i];
      const on = !!b;
      v.ring.visible = v.fill.visible = v.rock.visible = on;
      if (!on) return;
      const w = b.warn;
      v.ring.position.set(b.x, b.y + 0.04, b.z);
      v.fill.position.set(b.x, b.y + 0.03, b.z);
      v.ring.material.opacity = 0.35 + 0.6 * w * (0.6 + 0.4 * Math.sin(t * (8 + w * 20)));
      v.fill.material.opacity = 0.08 + 0.25 * w * w;
      // the rock comes down from the crater, faster and faster
      const R = Math.hypot(b.x, b.z) || 1, ox = -b.x / R, oz = -b.z / R;
      const k = 1 - w * w;
      v.rock.position.set(b.x + ox * 26 * k, b.y + 0.7 + 52 * k, b.z + oz * 26 * k);
      v.rock.rotation.set(0, Math.atan2(ox, oz), 0);
      v.trail.rotation.set(Math.atan2(52, 26), 0, 0);
      v.trail.visible = k > 0.05;
    });
    for (const b of this.bursts) {
      if (!b.pts.visible) continue;
      b.age += dt;
      b.m.uniforms.uAge.value = b.age;
      b.m.uniforms.uScale.value = scale;
      b.flash.scale.setScalar(2 + b.age * 16);
      b.flash.material.opacity = Math.max(0, 1 - b.age * 3);
      if (b.age > 1.3) { b.pts.visible = false; b.flash.visible = false; }
    }
    // crystals spin and float
    for (const c of this.crystals) {
      const g = c.g, d = Math.hypot(g.position.x - cam.x, g.position.y - cam.y, g.position.z - cam.z);
      g.visible = !c.taken && d < 110;
      if (!g.visible) continue;
      c.m.rotation.y = t * 1.2;
      c.m.position.y = Math.sin(t * 2 + g.position.x) * 0.12;
    }
    // waterfalls: their mist only near
    for (const w of this.waterfalls) {
      const near = Math.hypot(w.x - cam.x, w.z - cam.z) < 160 && cam.y < w.top + 60;
      for (const s of w.sprites) s.visible = near;
    }
    // lightning in the ash
    const ash = ashAt(this.hs);
    this.flash = Math.max(0, this.flash - dt * 5);
    if (this.flash > 0.6 && Math.random() < 0.3) this.flash = 1;     // (it flickers)
    this.bolt.material.opacity = this.flash > 0.2 ? 1 : 0;
    if (ash > 0.3) {
      this.boltT -= dt;
      if (this.boltT <= 0) { this.strike(cam); this.boltT = 3.5 + Math.random() * 6; }
    }
    // the air: pollen in the jungle, embers over the lava, ash falling in its cloud
    const crater = smooth(790, 840, this.hs);
    this.updateParticles(this.pollen, cam, -0.05, 0.5, 1 - smooth(150, 210, this.hs));
    this.updateParticles(this.embers, cam, -1.3, 0.7, Math.max(0.15, smooth(180, 240, this.hs)) * (1 - 0.7 * ash) + crater * 0.5 + (this.erupt >= 0 ? 1 : 0));
    this.updateParticles(this.ashFall, cam, 0.9, 1.1, ash);
    // the eruption at the finish
    for (const j of this.jets) {
      if (this.erupt < 0) { j.col.visible = false; continue; }
      const e = t - this.erupt - j.delay;
      j.col.visible = e > 0;
      if (e > 0) j.col.scale.set(1, Math.min(1, e / 2.2) * j.h * (0.95 + 0.05 * Math.sin(t * 9 + j.delay * 7)), 1);
    }
    // birds round the foot of the mountain
    if (this.birds) {
      const lowc = cam.y < 260;
      this.birds.visible = lowc;
      if (lowc) this.updateBirds([{ r: coneR(60) + 40, y: 70, w: 0.05, a0: 0, cx: 0, cz: 0 }, { r: coneR(140) + 55, y: 150, w: -0.04, a0: 2, cx: 0, cz: 0 }]);
    }
  }
}
