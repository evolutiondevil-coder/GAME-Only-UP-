// The water of the river: a ribbon along the course with flowing ripples,
// foam where it pours down a weir or a cascade and in the shallows, and
// transparency that follows the depth; the curtain of the waterfall with its
// mist; and rings of foam where rocks and posts stand in the current.
import * as THREE from 'three';
import { PLAN, RS } from './course.js';
import { glowTexture } from '../real/RealWorld.js';
import { fxTexture } from '../real/fxTextures.js';

const TAU = Math.PI * 2;

// inverse of smoothstep on [0, 1]
const invSmooth = (y) => 0.5 - Math.sin(Math.asin(1 - 2 * Math.max(0, Math.min(1, y))) / 3);

/** water that flows: aFlow (the way it runs x, z; how fast; how steep), aRiver (across, along, depth) */
export function waterMaterial(uTime, renderer) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.07, metalness: 0, transparent: true, depthWrite: false });
  const tWater = { value: fxTexture(renderer, 'water') };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.uniforms.tWater = tWater;
    sh.uniforms.uDeep = { value: new THREE.Color(0x0a3036) };
    sh.uniforms.uShallow = { value: new THREE.Color(0x4a8a78) };
    sh.vertexShader = `attribute vec4 aFlow;
attribute vec3 aRiver;
varying vec4 vFlow;
varying vec3 vRiver;
varying vec2 vWxz;
` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vFlow = aFlow; vRiver = aRiver; vWxz = (modelMatrix * vec4(position, 1.0)).xz;`);
    sh.fragmentShader = `uniform float uTime;
uniform vec3 uDeep, uShallow;
uniform sampler2D tWater;
varying vec4 vFlow;
varying vec3 vRiver;
varying vec2 vWxz;
` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 fl = normalize(vFlow.xy + 1e-5);
  float sp = vFlow.z, steep = vFlow.w, depth = vRiver.z, dist = length(vViewPosition);
  // the surface is carried along with the current for a while and then starts
  // again from its place, two such pictures taking turns (so it never drags out)
  float per = 3.2 / (0.6 + sp), t0 = uTime / per, a0 = fract(t0), a1 = fract(t0 + 0.5);
  float mixA = abs(a0 * 2.0 - 1.0);
  vec2 run = fl * sp * per * 0.6, p = vWxz;
  vec2 o0 = vec2(floor(t0) * 0.137, floor(t0) * 0.071), o1 = vec2(floor(t0 + 0.5) * 0.113, floor(t0 + 0.5) * 0.193) + 0.5;
  vec4 w0 = texture2D(tWater, (p - run * (a0 - 0.5)) * 0.16 + o0), w1 = texture2D(tWater, (p - run * (a1 - 0.5)) * 0.16 + o1);
  vec4 ww = mix(w0, w1, mixA);
  // fine ripples of the breeze over it (near by: further off they are smaller
  // than a pixel), and a long slow swell
  float ripK = 1.0 - smoothstep(34.0, 56.0, dist);
  vec4 rip = vec4(0.5, 0.5, 0.3, 0.5), swell = texture2D(tWater, p.yx * 0.031 - uTime * 0.006);
  if (ripK > 0.0) rip = mix(rip, texture2D(tWater, p * 0.47 + vec2(uTime * 0.021, -uTime * 0.017)), ripK);
  float fast = clamp(sp / 2.6, 0.0, 1.0), nearK = 1.0 / (1.0 + dist * 0.03);
  vec2 sl = (ww.xy - 0.5) * (0.24 + 0.7 * fast) + (rip.xy - 0.5) * 0.2 + (swell.xy - 0.5) * 0.16;
  sl *= nearK;
  vec3 nW = normalize(vec3(-sl.x, 1.0, -sl.y));
  // foam: in fast water, on the steps, along the shore
  float web = ww.z, soft = swell.w;
  float pour = smoothstep(0.25, 0.7, steep);
  vec2 fallUv = vec2(vRiver.x * 0.22, vRiver.y * 0.09 - uTime * 0.42);
  float fall = pour > 0.0 ? texture2D(tWater, fallUv).w * 0.6 + texture2D(tWater, fallUv * vec2(2.7, 1.9) + 0.3).w * 0.55 : 0.0;
  float foam = pour * smoothstep(0.4, 0.72, fall);
  if (sp > 0.9) {
    // white water: long patches drawn out along the current, torn at their edges
    vec4 st = texture2D(tWater, vec2(vRiver.x * 0.085, vRiver.y * 0.026 + uTime * sp * 0.021)), s2 = texture2D(tWater, vec2(vRiver.x * 0.21 + 0.4, vRiver.y * 0.07 + uTime * sp * 0.052));
    float body = st.w * 0.62 + s2.w * 0.42 + (ww.w - 0.5) * 0.35;
    float wh = smoothstep(0.52, 0.8, body + web * 0.16);
    wh = max(wh, smoothstep(0.42, 0.62, body) * web * 0.55);   // (the lace round them)
    foam = max(foam, wh * smoothstep(0.9, 2.2, sp) * 0.9);
  }
  float lap = 0.1 + 0.05 * sin(uTime * 0.9 + soft * 14.0);
  foam = max(foam, smoothstep(lap + 0.12, lap - 0.04, depth) * smoothstep(0.15, 0.6, web + rip.z * 0.4) * 0.75);
  // colour by the depth; the light plays on the bed where it is shallow
  float k = 1.0 - exp(-depth * 0.75);
  vec3 col = mix(uShallow, uDeep, k);
  float caus = pow(clamp(ww.z * 0.7 + rip.z * 0.6, 0.0, 1.0), 2.0) * exp(-depth * 1.6) * nearK;
  col += vec3(0.32, 0.4, 0.3) * caus;
  col = mix(col, vec3(0.5, 0.7, 0.7), pour * (1.0 - foam) * 0.6);
  col = mix(col, vec3(0.9, 0.95, 0.96), foam);
  diffuseColor.rgb = col;
  diffuseColor.a = clamp(mix(0.16, 0.94, 1.0 - exp(-depth * 1.25)) + foam * 0.7 + caus * 0.3, 0.0, 1.0) * smoothstep(-0.02, 0.07, depth);
  diffuseColor.a = mix(diffuseColor.a, 0.62 + 0.33 * foam, pour);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize((viewMatrix * vec4(normalize(mix(nW, vec3(0.0, 1.0, 0.0), foam * 0.5)), 0.0)).xyz);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(roughness + 0.12 * smoothstep(30.0, 200.0, dist), 0.75, foam);`)
      // what it mirrors at a flat angle hides the bed
      .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0); diffuseColor.a = mix(diffuseColor.a, 1.0, fr * 0.8 * smoothstep(-0.02, 0.07, depth)); }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'river-water4';
  return m;
}

// falling water: streaks running down, foam at the foot; uv = (across, depth below the lip)
// Water, falls and mist are wide and see-through, and leave no depth: they are
// painted before every other see-through thing (capsules, glows, trails), which
// they would else paint over wherever it stands before them.
export const WATER_ORDER = -20;

export function curtainMaterial(uTime, drop, half, renderer) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const uDrop = { value: drop }, uHalf = { value: half }, tWater = { value: fxTexture(renderer, 'water') };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime; sh.uniforms.uDrop = uDrop; sh.uniforms.uHalf = uHalf; sh.uniforms.tWater = tWater;
    sh.vertexShader = 'varying vec2 vFall;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFall = uv;');
    sh.fragmentShader = `uniform float uTime, uDrop, uHalf;
uniform sampler2D tWater;
varying vec2 vFall;
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float d = vFall.x, y = vFall.y;
  // it falls faster the further it falls: the time since the lip runs along it
  float T = sqrt(max(0.0, y) + 0.3) * 0.45;
  vec4 s0 = texture2D(tWater, vec2(d * 0.11, T * 0.9 - uTime * 0.42)), s1 = texture2D(tWater, vec2(d * 0.31 + 0.4, T * 1.7 - uTime * 0.77)), s2 = texture2D(tWater, vec2(d * 0.93 + 0.1, T * 2.4 - uTime * 1.1));
  float body = 0.12 + 0.42 * s0.w + 0.4 * s1.w + 0.3 * s2.w + 0.3 * s1.z;
  float edge = smoothstep(uHalf, uHalf - min(1.4, uHalf * 0.5), abs(d) + (s1.w - 0.5) * min(1.2, uHalf * 0.4));
  float foot = smoothstep(uDrop - min(5.0, uDrop * 0.3), uDrop, y);
  float lip = smoothstep(0.8, 0.0, y);
  float w = clamp((body - 0.42) * 2.1 + foot * 0.6 + lip * 0.25, 0.0, 1.0);
  diffuseColor.rgb = mix(vec3(0.42, 0.6, 0.64), vec3(0.96, 0.98, 1.0), w);
  diffuseColor.a = clamp(0.38 + w * 0.65 + foot * 0.3 - (1.0 - edge) * 0.8, 0.0, 0.96) * edge;
  if (!gl_FrontFacing) { diffuseColor.rgb *= 0.62; diffuseColor.a *= 0.72; }`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4((s1.x - 0.5) * 0.9, 0.25, (s2.y - 0.5) * 0.9, 0.0)).xyz);');
  };
  mat.customProgramCacheKey = () => 'river-falls2';
  return mat;
}

// The ribbon between s0 and s1. level(s), halfW(s) describe it; depthAt(x, z, W)
// gives the depth of the water at a point.
function ribbon(course, s0, s1, level, halfW, depthAt, speedOf, cols = 18) {
  const rows = [];
  let s = s0;
  while (s < s1 + 1e-6) {
    rows.push(s);
    let ds = 1.0;
    // finer where the water steps down, coarser where it lies flat
    const dW = Math.abs(level(Math.min(s1, s + 1)) - level(s));
    if (dW < 0.02 && Math.abs(level(Math.min(s1, s + 2.2)) - level(s)) < 0.04) ds = 2.0;
    if (dW > 0.12) ds = Math.max(0.12, Math.min(1, 0.12 / dW));
    s += ds;
  }
  if (rows[rows.length - 1] < s1) rows.push(s1);
  const pos = [], flow = [], river = [], idx = [];
  let nRows = 0;
  for (const sr of rows) {
    const W = level(sr), hw = halfW(sr);
    const f = course.frame(sr);
    const nx = -f.tz, nz = f.tx;
    const dWds = (level(sr + 0.25) - level(sr - 0.25)) / 0.5;
    const steep = Math.min(1, Math.abs(dWds) * 0.9);
    const sp = speedOf(sr);
    // reach under the bank until the ground is above the water
    const bh = course.bank(sr), bw = course.lerp(course.bw, sr);
    const ext = hw > 0.3 ? invSmooth(0.5 / (bh + 0.5)) * bw + 0.9 : 0;
    const half = hw > 0.3 ? hw + ext : 0;
    for (let j = 0; j <= cols; j++) {
      const d = -half + (2 * half * j) / cols;
      const x = f.x + nx * d, z = f.z + nz * d;
      pos.push(x, W, z);
      flow.push(-f.tx, -f.tz, sp, steep);
      river.push(d, sr, half > 0 ? depthAt(x, z, W, sr, d) : -1);
    }
    nRows++;
  }
  for (let i = 0; i + 1 < nRows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 4));
  g.setAttribute('aRiver', new THREE.Float32BufferAttribute(river, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// how fast the water flows at s (m/s of the ripple pattern)
export function flowSpeed(s) {
  const P = PLAN;
  if (s < RS(150)) return 0.12;                   // the lake
  if (s < P.WEIR - 30) return 0.6;                // the ford
  if (s < P.WEIR) return 0.35;                    // the mill pond
  if (s < P.FOREST) return 2.6;                   // the rapids
  if (s < P.POOL) return 0.7;                     // the flooded forest
  if (s < P.FALL + P.RECESS) return 0.3;          // the pool
  return 1.3;                                      // the stream to the spring
}

export class RiverWater {
  constructor(scene, course, depthAt, quality, renderer) {
    this.renderer = renderer;
    this.uTime = { value: 0 };
    const mat = waterMaterial(this.uTime, renderer);
    this.material = mat;
    const P = PLAN;
    const WP = course.Wd(P.FALL - 2), Hollow = 13.5, hollowEnd = P.FALL + P.RECESS + 1.9;
    const WT = course.Wd(P.FALL + P.RECESS + 0.5);
    const lowLevel = (s) => course.Wd(Math.min(s, P.FALL + P.RECESS - 0.01));
    const lowHalf = (s) => (s > P.FALL ? Math.min(course.halfW(s), Hollow) : course.halfW(s));
    const upLevel = (s) => course.Wd(Math.max(s, P.FALL + P.RECESS + 0.01));
    const upHalf = (s) => (s < P.FALL + P.RECESS ? 7 : course.halfW(s));
    const cols = quality === 'low' ? 12 : 18;
    this.meshes = [];
    const add = (g) => {
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      m.renderOrder = WATER_ORDER;
      scene.add(m);
      this.meshes.push(m);
    };
    // the lower water in pieces of ~120 m (culled one by one)
    const cuts = [-14];
    for (let s = 100; s < P.FALL; s += 120) cuts.push(s);
    cuts.push(hollowEnd);
    for (let i = 0; i + 1 < cuts.length; i++) add(ribbon(course, cuts[i], cuts[i + 1], lowLevel, lowHalf, depthAt, flowSpeed, cols));
    add(ribbon(course, P.FALL + 0.3, P.SPRING + 6.5, upLevel, upHalf, depthAt, flowSpeed, cols));

    this.buildFalls(scene, course, WP, WT);
    this.WP = WP; this.WT = WT;
  }

  // the curtain of falling water, the foam at its foot, the mist
  buildFalls(scene, course, WP, WT) {
    const P = PLAN;
    const f = course.frame(P.FALL);
    const nx = -f.tz, nz = f.tx;
    const half = 7.4, cols = 24, rows = 30;
    const drop = WT - WP;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= rows; i++) {
      const k = i / rows;
      // over the lip, then down, curving out a little as it falls
      let y, out;
      if (k < 0.06) { const u = k / 0.06; y = WT + 0.02 - 0.5 * u * u; out = -0.35 + 0.55 * u; }
      else { const u = (k - 0.06) / 0.94; y = WT - 0.5 - (drop - 0.2) * u; out = 0.2 + 1.3 * Math.pow(u, 0.6); }
      for (let j = 0; j <= cols; j++) {
        const d = -half + (2 * half * j) / cols;
        const wob = 0.12 * Math.sin(d * 1.3 + k * 9) * k;
        pos.push(f.x + nx * d - f.tx * (out + wob), y, f.z + nz * d - f.tz * (out + wob));
        uv.push(d, WT - y);
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mat = curtainMaterial(this.uTime, drop, half, this.renderer);
    const curtain = new THREE.Mesh(g, mat);
    curtain.renderOrder = WATER_ORDER + 1;
    scene.add(curtain);
    this.curtain = curtain;

    // churning foam where it lands
    const fg = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2);
    const fmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, tWater: { value: fxTexture(this.renderer, 'water') } },
      vertexShader: `varying vec2 vUv;
#include <fog_pars_vertex>
void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float uTime; uniform sampler2D tWater; varying vec2 vUv;
#include <fog_pars_fragment>
void main(){
  vec2 p = (vUv - 0.5) * vec2(2.0, 2.0);
  float r = length(p * vec2(1.0, 1.6));
  vec4 q0 = texture2D(tWater, vUv * vec2(2.3, 1.0) + vec2(0.0, uTime * 0.15)), q1 = texture2D(tWater, vUv * vec2(5.1, 2.2) - vec2(uTime * 0.07, uTime * 0.21));
  float n = q0.w * 0.45 + q1.w * 0.35 + q0.z * 0.3 + q1.z * 0.2;
  float a = smoothstep(1.0, 0.25, r) * smoothstep(0.25, 0.7, n + 0.35 * (1.0 - r));
  gl_FragColor = vec4(vec3(0.93, 0.96, 0.97), a * 0.9);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
    });
    const foam = new THREE.Mesh(fg, fmat);
    const fc = course.toWorld(P.FALL - 2.6, 0);
    foam.position.set(fc.x, WP + 0.03, fc.z);
    foam.rotation.y = Math.atan2(f.tx, f.tz);
    foam.scale.set(2 * half + 6, 1, 9);
    foam.renderOrder = WATER_ORDER + 1;
    scene.add(foam);
    this.fallFoam = fmat;

    // mist drifting from the foot of the falls
    const N = 160;
    const mp = new Float32Array(N * 3);
    this.mist = [];
    for (let i = 0; i < N; i++) {
      this.mist.push({ d: (Math.random() * 2 - 1) * (half + 2), t: Math.random(), sp: 0.12 + Math.random() * 0.2, h: 1 + Math.random() * 9 });
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    const mm = new THREE.PointsMaterial({ map: glowTexture(), color: 0xe8f2f6, size: 3.2, transparent: true, opacity: 0.28, depthWrite: false, sizeAttenuation: true });
    this.mistPts = new THREE.Points(mg, mm);
    this.mistPts.frustumCulled = false;
    this.mistPts.renderOrder = WATER_ORDER + 2;
    scene.add(this.mistPts);
    this.mistFrame = { f, nx, nz, WP };
  }

  // rings of foam around everything that stands in the current
  // (in cells of 120 m, each its own mesh: far away they are left out)
  addFoamRings(scene, list) {
    // list: { x, z, r, W, fx, fz, sp }
    const cells = new Map();
    for (const o of list) {
      const key = Math.floor(o.x / 120) + ',' + Math.floor(o.z / 120);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(o);
    }
    this.ringMeshes = [];
    if (!cells.size) return;
    const m = this.ringMaterial();
    for (const cell of cells.values()) {
      const mesh = new THREE.Mesh(this.ringGeometry(cell), m);
      mesh.renderOrder = WATER_ORDER + 1;
      scene.add(mesh);
      this.ringMeshes.push(mesh);
    }
    this.rings = m;
  }
  ringGeometry(list) {
    const pos = [], uv = [], up = [], idx = [];
    const seg = 20;
    let base = 0;
    for (const o of list) {
      for (let k = 0; k <= 1; k++) {
        const rr = o.r + (k ? 0.55 + 0.25 * Math.min(1, o.sp / 2) : -0.02);
        for (let j = 0; j <= seg; j++) {
          const a = (j / seg) * TAU;
          const cx = Math.cos(a), cz = Math.sin(a);
          pos.push(o.x + cx * rr, o.W + 0.02, o.z + cz * rr);
          uv.push(k, j / seg);
          // facing upstream: the current piles up against it
          up.push(-(cx * o.fx + cz * o.fz), Math.min(1.5, o.sp));
        }
      }
      for (let j = 0; j < seg; j++) {
        const a = base + j, b = a + 1, c = base + seg + 1 + j, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
      base += 2 * (seg + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aUp', new THREE.Float32BufferAttribute(up, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
  }
  ringMaterial() {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, tWater: { value: fxTexture(this.renderer, 'water') } },
      vertexShader: `attribute vec2 aUp; varying vec2 vUv; varying vec2 vUp;
#include <fog_pars_vertex>
void main(){ vUv = uv; vUp = aUp; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float uTime; uniform sampler2D tWater; varying vec2 vUv; varying vec2 vUp;
#include <fog_pars_fragment>
void main(){
  vec4 q0 = texture2D(tWater, vec2(vUv.y * 6.0, vUv.x * 0.5 - uTime * (0.1 + vUp.y * 0.16))), q1 = texture2D(tWater, vec2(vUv.y * 15.0, vUv.x * 0.8 + uTime * 0.08));
  float n = q0.w * 0.45 + q1.w * 0.3 + q0.z * 0.4;
  float a = (1.0 - vUv.x) * (1.0 - vUv.x) * smoothstep(0.3, 0.75, n + 0.25 * vUp.x * (0.4 + vUp.y));
  a *= 0.55 + 0.45 * clamp(vUp.y, 0.0, 1.0);
  gl_FragColor = vec4(vec3(0.94, 0.96, 0.97), a * 0.85);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
    });
  }

  update(dt, time) {
    this.uTime.value = time;
    this.fallFoam.uniforms.uTime.value = time;
    if (this.rings) this.rings.uniforms.uTime.value = time;
    // mist rises and drifts away from the falls, then starts again
    const { f, nx, nz, WP } = this.mistFrame;
    const a = this.mistPts.geometry.attributes.position;
    for (let i = 0; i < this.mist.length; i++) {
      const m = this.mist[i];
      m.t += dt * m.sp;
      if (m.t > 1) { m.t -= 1; m.d = (Math.random() * 2 - 1) * 9; }
      const out = 1.5 + m.t * 9, y = WP + 0.5 + m.t * m.h;
      const d = m.d * (1 + m.t * 0.6);
      a.setXYZ(i, f.x + nx * d - f.tx * out, y, f.z + nz * d - f.tz * out);
    }
    a.needsUpdate = true;
    this.mistPts.material.opacity = 0.26;
  }
}
