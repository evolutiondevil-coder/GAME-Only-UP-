// The water of the river: a ribbon along the course with flowing ripples,
// foam where it pours down a weir or a cascade and in the shallows, and
// transparency that follows the depth; the curtain of the waterfall with its
// mist; and rings of foam where rocks and posts stand in the current.
import * as THREE from 'three';
import { PLAN, RS } from './course.js';
import { glowTexture } from '../real/RealWorld.js';

const TAU = Math.PI * 2;

const NOISE = /* glsl */`
float wh21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(wh21(i), wh21(i+vec2(1,0)), f.x), mix(wh21(i+vec2(0,1)), wh21(i+vec2(1,1)), f.x), f.y); }
`;

// inverse of smoothstep on [0, 1]
const invSmooth = (y) => 0.5 - Math.sin(Math.asin(1 - 2 * Math.max(0, Math.min(1, y))) / 3);

export function waterMaterial(uTime) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.11, metalness: 0, transparent: true, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.uniforms.uDeep = { value: new THREE.Color(0x0b2a2c) };
    sh.uniforms.uShallow = { value: new THREE.Color(0x3d6e62) };
    sh.vertexShader = `attribute vec4 aFlow;
attribute vec3 aRiver;
varying vec4 vFlow;
varying vec3 vRiver;
` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vFlow = aFlow; vRiver = aRiver;`);
    sh.fragmentShader = `uniform float uTime;
uniform vec3 uDeep, uShallow;
varying vec4 vFlow;
varying vec3 vRiver;
${NOISE}
` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  // river frame: T upstream, N to the left bank
  vec2 Tw = -normalize(vFlow.xy + 1e-5);
  vec2 Nw = vec2(-Tw.y, Tw.x);
  float sp = vFlow.z, steep = vFlow.w, depth = vRiver.z;
  float d = vRiver.x, s = vRiver.y + uTime * sp;
  // ripples: two soft waves running with the current and two layers of
  // drifting noise (no regular pattern); calmer on the lake than in the rapids
  float amp = 0.5 + 0.5 * clamp(sp / 2.6, 0.0, 1.0);
  float gd = 0.0, gs = 0.0;
  { float a = 0.022, kd = 0.7, ks = 1.3; float c = cos(kd * d + ks * s + 1.3); gd += a * kd * c; gs += a * ks * c; }
  { float a = 0.015, kd = -1.3, ks = 1.9; float c = cos(kd * d + ks * s + 4.1 + uTime * 0.5); gd += a * kd * c; gs += a * ks * c; }
  float e = 0.2;
  vec2 q = vec2(d * 0.8 + 0.3 * sin(s * 0.21), s * 0.55);
  float n0 = wnoise(q), nx = wnoise(q + vec2(e, 0.0)), ny = wnoise(q + vec2(0.0, e));
  gd += (nx - n0) / e * 0.08 * 0.8; gs += (ny - n0) / e * 0.08 * 0.55;
  vec2 q2 = vec2(d * 2.1 + 5.0, (vRiver.y + uTime * sp * 1.3) * 1.6 - uTime * 0.15);
  n0 = wnoise(q2); nx = wnoise(q2 + vec2(e, 0.0)); ny = wnoise(q2 + vec2(0.0, e));
  gd += (nx - n0) / e * 0.035 * 2.1; gs += (ny - n0) / e * 0.035 * 1.6;
  gd *= amp; gs *= amp;
  vec3 nW = normalize(vec3(0.0, 1.0, 0.0) - vec3(Nw.x, 0.0, Nw.y) * gd - vec3(Tw.x, 0.0, Tw.y) * gs);
  // foam: on steps, in fast water, along the shore
  vec2 fq = vec2(d * 2.2, s * 1.1);
  float fn = wnoise(fq) * 0.6 + wnoise(fq * 2.7 + 3.1) * 0.4;
  float streak = wnoise(vec2(d * 3.5, s * 0.35 + uTime * sp * 0.3));
  // over a weir or a cascade: a sheet of water in streaks running down
  float pour = smoothstep(0.25, 0.7, steep);
  float fall = wnoise(vec2(d * 3.2, vRiver.y * 0.8 - uTime * 2.2)) * 0.65 + wnoise(vec2(d * 9.0 + 2.0, vRiver.y * 2.0 - uTime * 3.4)) * 0.35;
  float foam = pour * smoothstep(0.3, 0.75, fall + 0.12);
  foam = max(foam, smoothstep(0.55, 0.9, streak * fn + clamp(sp - 1.6, 0.0, 2.0) * 0.18) * 0.8);
  foam = max(foam, smoothstep(0.22, 0.0, depth) * smoothstep(0.35, 0.7, fn) * 0.7);
  float k = 1.0 - exp(-depth * 0.65);
  vec3 col = mix(uShallow, uDeep, k);
  col = mix(col, vec3(0.92, 0.95, 0.96), foam);
  diffuseColor.rgb = col;
  col = mix(col, vec3(0.55, 0.72, 0.72), pour * (1.0 - foam) * 0.6);
  diffuseColor.a = clamp(mix(0.12, 0.93, 1.0 - exp(-depth * 1.4)) + foam * 0.7, 0.0, 1.0) * smoothstep(-0.02, 0.06, depth);
  diffuseColor.a = mix(diffuseColor.a, 0.62 + 0.33 * foam, pour);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize((viewMatrix * vec4(normalize(mix(nW, vec3(0.0, 1.0, 0.0), foam * 0.6)), 0.0)).xyz);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(roughness, 0.75, foam);`);
  };
  m.customProgramCacheKey = () => 'river-water';
  return m;
}

// falling water: streaks running down, foam at the foot; uv = (across, depth below the lip)
export function curtainMaterial(uTime, drop, half) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const uDrop = { value: drop }, uHalf = { value: half };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime; sh.uniforms.uDrop = uDrop; sh.uniforms.uHalf = uHalf;
    sh.vertexShader = 'varying vec2 vFall;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFall = uv;');
    sh.fragmentShader = `uniform float uTime, uDrop, uHalf;
varying vec2 vFall;
${NOISE}
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float d = vFall.x, y = vFall.y;
  float speed = 4.0 + y * 0.35;
  float st = wnoise(vec2(d * 2.6, y * 0.25 - uTime * speed * 0.25));
  float st2 = wnoise(vec2(d * 7.0 + 3.0, y * 0.6 - uTime * speed * 0.6));
  float body = 0.5 + 0.35 * st + 0.25 * st2;
  float edge = smoothstep(uHalf, uHalf - min(1.4, uHalf * 0.5), abs(d));
  float foot = smoothstep(uDrop - min(5.0, uDrop * 0.3), uDrop, y);
  float lip = smoothstep(0.8, 0.0, y);
  vec3 col = mix(vec3(0.55, 0.68, 0.7), vec3(0.95, 0.97, 0.98), clamp(body * 0.8 + foot * 0.6 + lip * 0.3, 0.0, 1.0));
  diffuseColor.rgb = col;
  diffuseColor.a = clamp(body * 0.85 + foot * 0.4 - (1.0 - edge) * 0.8, 0.0, 0.95) * edge;
  if (!gl_FrontFacing) { diffuseColor.rgb *= 0.62; diffuseColor.a *= 0.72; }`);
  };
  mat.customProgramCacheKey = () => 'river-falls';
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
    // finer where the water steps down
    const dW = Math.abs(level(Math.min(s1, s + 1)) - level(s));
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
  constructor(scene, course, depthAt, quality) {
    this.uTime = { value: 0 };
    const mat = waterMaterial(this.uTime);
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
      m.renderOrder = 1;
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
    const mat = curtainMaterial(this.uTime, drop, half);
    const curtain = new THREE.Mesh(g, mat);
    curtain.renderOrder = 2;
    scene.add(curtain);
    this.curtain = curtain;

    // churning foam where it lands
    const fg = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2);
    const fmat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
      vertexShader: `varying vec2 vUv;
#include <fog_pars_vertex>
void main(){ vUv = uv; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float uTime; varying vec2 vUv;
${NOISE}
#include <fog_pars_fragment>
void main(){
  vec2 p = (vUv - 0.5) * vec2(2.0, 2.0);
  float r = length(p * vec2(1.0, 1.6));
  float n = wnoise(vUv * vec2(14.0, 6.0) + vec2(0.0, uTime * 0.9)) * 0.6 + wnoise(vUv * vec2(31.0, 13.0) - vec2(uTime * 0.4, uTime * 1.3)) * 0.4;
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
    foam.renderOrder = 2;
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
    this.mistPts.renderOrder = 3;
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
      mesh.renderOrder = 2;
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
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
      vertexShader: `attribute vec2 aUp; varying vec2 vUv; varying vec2 vUp;
#include <fog_pars_vertex>
void main(){ vUv = uv; vUp = aUp; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec2 vUp;
${NOISE}
#include <fog_pars_fragment>
void main(){
  float n = wnoise(vec2(vUv.y * 40.0, vUv.x * 3.0 - uTime * (0.6 + vUp.y))) * 0.65 + wnoise(vec2(vUv.y * 90.0 + 7.0, vUv.x * 5.0 + uTime * 0.5)) * 0.35;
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
