// THE NIGHT FAIR: the ground and the night over it.
//   The ground of a place lies flat, one terrace higher than the last. The
//     light on it is worked out when the map is made: under every lamp, booth
//     and lit step a pool of its colour (nothing of it costs anything later).
//     It has rained: in the puddles the lights lie once more, drawn out long;
//   the sky is one dome: stars, a moon, thin clouds, the town far off, beams
//     that sweep, and over the end of the way the great wheel, to be seen from
//     the very start and larger the nearer one gets.
import * as THREE from 'three';
import { L, PAL, LIGHT } from './fairKit.js';
import { trailMaterial, Kit } from '../trail/trailMesh.js';
import { ZONES, S_END, HW, fairZoneAt, GATE, SWEET, CAROUSEL, GAMES, BUMPER, GHOST, FUN, SPLASH, COASTER, WHEEL } from './fairConfig.js';

const V3 = THREE.Vector3;
// what a place lies on: [picture, metres of it, how light, wet]
const FLOOR = { [GATE]: [L.cobble, 4.4, 0.34, 0.5], [SWEET]: [L.swtile, 5.2, 0.24, 0.4], [CAROUSEL]: [L.cobble, 4.0, 0.34, 0.5], [GAMES]: [L.planks, 5, 0.24, 0.45], [BUMPER]: [L.asph, 5, 0.5, 0.65], [GHOST]: [L.earth, 6, 0.5, 0.4], [FUN]: [L.checker, 9, 0.2, 0.45], [SPLASH]: [L.water, 7, 0.34, 1], [COASTER]: [L.asph, 5, 0.5, 0.6], [WHEEL]: [L.cobble, 4.6, 0.32, 0.55] };

/** the light on the ground, by a grid of cells */
class Pools {
  constructor(C) { this.C = C; this.cells = new Map(); }
  add(x, z, col, r, k) { const c = typeof col === 'string' ? new THREE.Color(col) : col, e = { x, z, r, c: [c.r * k, c.g * k, c.b * k] }, q = 16; for (let i = Math.floor((x - r) / q); i <= Math.floor((x + r) / q); i++) for (let j = Math.floor((z - r) / q); j <= Math.floor((z + r) / q); j++) { const key = i * 100003 + j; let a = this.cells.get(key); if (!a) this.cells.set(key, a = []); a.push(e); } }
  at(x, z, out) { out[0] = out[1] = out[2] = 0; const a = this.cells.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)); if (a) for (const e of a) { const d = Math.hypot(x - e.x, z - e.z) / e.r; if (d < 1) { const w = (1 - d) * (1 - d); out[0] += e.c[0] * w; out[1] += e.c[1] * w; out[2] += e.c[2] * w; } } return out; }
}

/** soft noise, as a picture of 64 × 64 random numbers: looked up instead of worked out for every point of the ground */
function noiseTexture() {
  const N = 64, D = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { const v = Math.sin((i % N) * 41.3 + Math.floor(i / N) * 289.1) * 3758.5453; D[i] = Math.floor((v - Math.floor(v)) * 256); }
  const t = new THREE.DataTexture(D, N, N, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
function groundMaterial(u, low) {
  const m = trailMaterial(u, { lite: true, fx: { belt: [L.water] }, key: 'fairground' }), was = m.onBeforeCompile;
  const noise = { value: noiseTexture() };
  m.onBeforeCompile = (sh) => {
    was(sh); sh.uniforms.uNoise = noise;
    sh.vertexShader = sh.vertexShader.replace('varying float vWake;', 'varying float vWake; varying vec3 vGr;').replace('vec4 wpB = vec4(transformed, 1.0);', 'vec4 wpB = vec4(transformed, 1.0); vGr = wpB.xyz;');
    sh.fragmentShader = `varying vec3 vGr;
uniform sampler2D uNoise;
float gN(vec2 p) { vec2 f = fract(p); return textureLod(uNoise, (p - f + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.0).r; }
` + sh.fragmentShader
      .replace('diffuseColor.rgb = vCol.rgb * tx.rgb;', `diffuseColor.rgb = tx.rgb * vMat.z;
  vec3 gv = vGr - cameraPosition; float gd = length(gv.xz), wetK = vMat.y;
  float n1 = ${low ? '0.62 * gN(vGr.xz * 0.21) + 0.19' : '0.62 * gN(vGr.xz * 0.21) + 0.38 * gN(vGr.xz * 0.73)'}, wet = wetK > 0.95 ? 0.85 : smoothstep(0.86 - 0.5 * wetK, 1.02 - 0.5 * wetK, n1);
  float an = atan(gv.x, gv.z), st = gN(vec2(an * 34.0, log2(gd + 1.0) * 2.4 + 7.0)); st = 0.35 + 1.5 * st * st;`)
      .replace('float roughnessFactor = clamp(vMat.y, 0.06, 1.0);', 'float roughnessFactor = mix(0.85, 0.13, wet);')
      .replace('float metalnessFactor = vMat.z;', 'float metalnessFactor = 0.0;')
      .replace('totalEmissiveRadiance = diffuseColor.rgb * shine;', 'vec3 pool = vCol.rgb * (0.35 + 0.65 * vWake); totalEmissiveRadiance = pool * (tx.rgb * min(0.85, 0.2 + vMat.z * 1.6) * (1.0 - 0.6 * wet) + wet * st * 0.62 * smoothstep(1.0, 7.0, gd));');
  };
  m.customProgramCacheKey = () => 'fairground' + (low ? 'L' : 'S');
  return m;
}

/** [{ geo, mat, a, b, z, far }] */
export function buildGround(C, world) {
  const low = world.low, P = new Pools(C), { level, scenePlan } = world, out = [], W = (s) => C.W(s), c1 = new THREE.Color(), tmp = [0, 0, 0];
  for (const e of scenePlan.items) if (e.glow) P.add(e.x, e.zz, c1.set(e.glow[0]).clone(), e.glow[1], e.glow[2]);
  for (const c of level.colliders) if (!c.dynamic && c.s !== undefined && c.kind !== 'ground' && c.type !== 'rail') { const h = c.y - W(c.s), z = c.zone === undefined ? fairZoneAt(c.s) : c.zone; if (c.type === 'decor') P.add(c.x, c.z, c1.set(LIGHT[z]).clone(), 7.5, 0.75); else if (h < 9 && c.render !== false) P.add(c.x, c.z, c1.set(c.type === 'checkpoint' ? '#8dffc6' : (Math.round((c.v || 0) * 37) % 3 ? LIGHT[z] : PAL[z][Math.round((c.v || 0) * 91) % 5])).clone(), 4.5 + h * 0.35, 0.75 / (1 + (h / 4.5) ** 2)); }
  const mat = groundMaterial(world.u, low), step = low ? 4 : 2.5, D0 = [], B = new Kit(); for (let d = 0; d <= 30; d += step) D0.push(d); for (const d of [34, 40, 48, 60, 76, 98, 126]) D0.push(d); const DS = [...D0.slice(1).reverse().map((d) => -d), ...D0], K = DS.length;
  ZONES.forEach((q, z) => {
    const a0 = z ? q.s0 : -190, b0 = z + 1 < ZONES.length ? ZONES[z + 1].s0 : S_END + 240, [l, t, k, wet] = FLOOR[z], n = Math.max(1, Math.round((b0 - a0) / 118));
    for (let j = 0; j < n; j++) {
      const a = a0 + (b0 - a0) * j / n, b = a0 + (b0 - a0) * (j + 1) / n, m = Math.round((b - a) / step); B.reset();
      for (let i = 0; i <= m; i++) { const s = a + (b - a) * i / m; for (const d of DS) { const p = C.toWorld(s, d); P.at(p.x, p.z, tmp); const e = Math.abs(d) > 60 ? Math.max(0.1, 1 - (Math.abs(d) - 60) / 60) : 1, f = 1.0; B.p(l, [255, 255, 255], wet, k * (0.55 + 0.45 * e), 1); const v = tmp.map((x) => Math.round(255 * Math.sqrt(Math.min(1, x * f + 0.012)))); B.col = v; B.v(p.x, q.floor, p.z, 0, 1, 0, d / t, s / t); } }
      for (let i = 0; i < m; i++) for (let o = 0; o + 1 < K; o++) { const p = i * K + o; B.q(p, p + 1, p + K + 1, p + K); }
      // (up is up, whichever way round it was laid)
      { const I = B.I, X = B.P, i0 = I[0] * 3, i1 = I[1] * 3, i2 = I[2] * 3, ny = (X[i1 + 2] - X[i0 + 2]) * (X[i2] - X[i0]) - (X[i1] - X[i0]) * (X[i2 + 2] - X[i0 + 2]); if (ny < 0) for (let i = 0; i < B.ni; i += 3) { const w = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = w; } }
      // (the wall of the terrace, a little behind the painted one of the gate: seen from far off)
      if (!j && z) { const H = q.floor - ZONES[z - 1].floor, w = [-126, -63, 0, 63, 126], i0 = B.nv; B.p(l, [255, 255, 255], 0.2, k * 0.5, 1); B.col = [40, 34, 48]; for (const d of w) for (const y of [-H, 0]) { const p = C.toWorld(a + 0.7, d); B.v(p.x, q.floor + y, p.z, -p.tx, 0, -p.tz, d / t, y / t); } for (let i = 0; i < w.length - 1; i++) { const o = i0 + i * 2; B.q(o, o + 1, o + 3, o + 2); B.q(o, o + 2, o + 3, o + 1); } }
      out.push({ geo: B.geometry(), mat, a, b, z, far: 430 });
    }
  });
  void HW; return out;
}

// ---------------------------------------------------------------- the night
const V = (c) => new THREE.Color(c);
export function nightDome(tex, low) {
  const u = { uTex: tex, uSunC: { value: new THREE.Color() }, uFogColor: { value: new THREE.Color() }, uFogMix: { value: 1 }, time: { value: 0 }, uTint: { value: V('#6a4a9a') }, uWheel: { value: new THREE.Vector4(0, 0, -1, 0.02) }, uShow: { value: new THREE.Vector2(1, 0) } };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray uTex; uniform vec3 uFogColor, uTint; uniform vec4 uWheel; uniform vec2 uShow; uniform float uFogMix, time; varying vec3 vDir;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
vec3 hue(float k) { return 0.55 + 0.45 * cos(6.2832 * (k + vec3(0.0, 0.33, 0.67))); }
void main() {
  vec3 d = normalize(vDir); float az = atan(d.x, d.z) * 0.15915494 + 0.5, e = asin(clamp(d.y, -1.0, 1.0)), h = max(d.y, 0.0);
  vec3 c = mix(mix(vec3(0.115, 0.07, 0.22), uTint * 0.34, 0.45), vec3(0.012, 0.016, 0.062), pow(smoothstep(0.0, 0.75, h), 0.62));
  c += uTint * vec3(1.0, 0.62, 0.72) * 0.5 * exp(-h * 9.0);
  // stars
  { vec2 q = vec2(az * 190.0, e * 60.0), g = floor(q); g.x = mod(g.x, 190.0); float r = h1(g + 3.1); vec2 o = vec2(h1(g + 7.7), h1(g + 1.3)) * 0.7 + 0.15; float tw = 0.7 + 0.3 * sin(time * (1.0 + 3.0 * r) + r * 90.0); vec2 w = fract(q) - o; w.x *= max(0.25, cos(e));
    if (r > 0.62) c += mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.85, 0.65), h1(g + 9.0)) * tw * smoothstep(0.1, 0.0, length(w)) * (0.25 + 2.2 * pow((r - 0.62) / 0.38, 5.0)) * smoothstep(0.06, 0.3, h); }
  // the moon
  { vec3 M = normalize(vec3(-0.42, 0.46, 0.62)), X = normalize(cross(vec3(0, 1, 0), M)), Y = cross(M, X); vec2 q = vec2(dot(d, X), dot(d, Y)) / 0.052; float r = length(q), up = step(0.0, dot(d, M)); if (up > 0.5) { if (r < 1.0) c = mix(c, vec3(1.0, 0.95, 0.8) * textureLod(uTex, vec3(q.x * -0.48 + 0.5, q.y * 0.48 + 0.5, ${L.moonF}.0), 0.0).rgb * 1.15, smoothstep(1.0, 0.965, r)); c += vec3(0.5, 0.46, 0.55) * (0.42 * exp(-max(0.0, r - 1.0) * 1.3) + 0.1 * exp(-max(0.0, r - 1.0) * 0.22)); } }
${low ? '' : `  // thin clouds, lit from under
  if (h > 0.015 && h < 0.8) { vec2 q = d.xz / (h + 0.22) * 1.5 + vec2(time * 0.006, 0.0); float n = ns(q) * 0.55 + ns(q * 2.3 + 4.0) * 0.3 + ns(q * 5.1) * 0.15, k = smoothstep(0.52, 0.86, n) * smoothstep(0.015, 0.14, h) * (1.0 - smoothstep(0.35, 0.8, h)); c = mix(c, uTint * vec3(0.62, 0.42, 0.6) + 0.02, k * 0.55); }
  // beams that sweep
  for (int i = 0; i < 4; i++) { float f = float(i), a = f * 1.71 + 0.6 + 0.28 * sin(time * (0.21 + 0.05 * f) + f * 2.0), b = az * 6.2832 - 3.1416 - (f * 1.63 - 2.4); b = mod(b + 3.1416, 6.2832) - 3.1416; float lean = 0.55 * sin(time * (0.17 + 0.04 * f) + f * 2.4), x = b - lean * e; float w = 0.018 + e * 0.07; c += mix(uTint, vec3(0.8, 0.85, 1.0), 0.55) * 0.2 * smoothstep(w, 0.0, abs(x)) * smoothstep(1.15, 0.1, e) * step(0.0, e) * (0.0 + step(0.0, a)); }`}
  // the town far off: houses with a light here and there
  if (e < 0.2 && e > -0.02) for (int i = 0; i < 2; i++) { float f = float(i), n = 150.0 - 50.0 * f, x = az * n, b = floor(x), r = h1(vec2(b, 5.0 + f)), H = (0.018 + 0.085 * r * r + 0.03 * ns(vec2(az * 14.0 + f * 9.0, 1.0))) * (1.0 - 0.25 * f); if (e < H) { vec2 g = vec2(fract(x) * 5.0, e * 330.0), k = floor(g); float on = step(0.72, h1(vec2(b * 7.0 + k.x, k.y + 3.0 * f))), wn = step(0.22, fract(g.x)) * step(fract(g.x), 0.78) * step(0.25, fract(g.y)) * step(fract(g.y), 0.75); c = mix(uTint * 0.13 + vec3(0.012, 0.012, 0.03), uFogColor, 0.3) + on * wn * mix(vec3(1.0, 0.7, 0.32), vec3(0.6, 0.8, 1.0), step(0.86, r)) * 0.55 * smoothstep(0.0, 0.02, e); } }
  // the great wheel over the end of the way, and what is let off there now and then
  if (uShow.x > 0.01) { vec3 F = vec3(uWheel.x, 0.0, uWheel.z), X = vec3(F.z, 0.0, -F.x); float zf = dot(d, F); if (zf > 0.3) { vec2 q = vec2(dot(d, X), d.y) / zf; q.y -= uWheel.y; q /= uWheel.w; float r = length(q), a = atan(q.y, q.x); 
    if (r < 9.0) { c += vec3(1.0, 0.72, 0.4) * 0.34 * exp(-r * 0.62) * uShow.x; }
    if (r < 1.3) { float s = fract((a + time * 0.12) * 14.0 / 6.2832) - 0.5, sp = smoothstep(0.1 / max(0.25, r), 0.0, abs(s)) * step(r, 1.0), ri = smoothstep(0.09, 0.02, abs(r - 1.0)) + 0.6 * smoothstep(0.07, 0.02, abs(r - 0.6)); float run = 0.55 + 0.45 * step(0.5, fract(r * 3.0 - time * 0.7)); c += (hue(floor(r * 4.0) * 0.21 + time * 0.05) * sp * run * 0.95 + vec3(1.0, 0.86, 0.55) * ri) * uShow.x; float leg = smoothstep(0.07, 0.0, abs(abs(q.x) + q.y * 0.5)) * step(q.y, 0.0) * step(-1.25, q.y); c += vec3(1.0, 0.8, 0.5) * leg * 0.4 * uShow.x; }
    for (int i = 0; i < 2; i++) { float f = float(i), T = time * 0.22 + f * 0.53, n = floor(T), t = fract(T); vec2 o = vec2((h1(vec2(n, f)) - 0.5) * 9.0, 2.6 + 3.4 * h1(vec2(n, f + 4.0))), w = q - o; float R = 2.6 * (1.0 - pow(1.0 - min(1.0, t * 1.7), 3.0)), l = length(w + vec2(0.0, t * t * 1.4)); if (l < 3.0) { float b = atan(w.y, w.x) * 22.0 / 6.2832, id = floor(b), k = 0.75 + 0.25 * h1(vec2(id, n)); float p = smoothstep(0.3, 0.0, abs(fract(b) - 0.5)) * smoothstep(0.28, 0.0, abs(l - R * k)) + 0.35 * smoothstep(0.35, 0.0, abs(fract(b) - 0.5)) * smoothstep(R * k, R * k * 0.3, l) * step(l, R * k); c += hue(h1(vec2(n, 8.0 + f))) * p * (1.0 - smoothstep(0.35, 0.95, t)) * 1.3 * uShow.x; } }
  } }
  c = mix(c, uFogColor, exp(-max(d.y, 0.0) * 34.0) * 0.6 * uFogMix); if (d.y < 0.0) c = mix(c, uFogColor, smoothstep(0.0, -0.05, d.y));
  c += (h1(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); mesh.frustumCulled = false; mesh.renderOrder = 1000; // (last of all that is solid: worked out only where nothing stands before it)
  const G = new V3();
  /** the sky for one who is at s: which colour the night has here, where the great wheel stands */
  const place = (s, w) => {
    const z = fairZoneAt(s), e = z + 1 < ZONES.length ? Math.max(0, Math.min(1, (s - ZONES[z + 1].s0 + 40) / 40)) : 0; u.uTint.value.copy(TINT[z]); if (e) u.uTint.value.lerp(TINT[z + 1], e);
    if (!w || !w.level) return; const q = w.level.features.wheels.find((o) => o.great), cam = w.camAt || w.u.hero.value; if (!q) return; G.set(q.x - cam.x, 0, q.z - cam.z); const l = Math.max(1, G.length()), far = 430 + Math.max(0, l - 430) * 0.055, y = q.y + 30 - cam.y - (l > 430 ? 0 : 0); G.divideScalar(l); u.uWheel.value.set(G.x, Math.max(0.05, Math.min(0.24, y / far * 0.7 + 0.05)), G.z, q.R * 1.7 / far); u.uShow.value.x = Math.max(0, Math.min(1, (l - 390) / 60));
  };
  return { mesh, place };
}
const TINT = ['#c8743a', '#c84a92', '#b86a3a', '#2f8a86', '#8a7a3a', '#4a8a3a', '#8a3ab8', '#2a7ab8', '#b8522c', '#6a4ac8'].map(V);
