// Shared effect textures, baked on the GPU once at start-up (no files, no
// downloads). What a sky or a river used to work out from noise again in
// every pixel of every frame is read here from one tileable, mip-mapped
// picture instead: far cheaper on a phone, and with far more detail.
//   clouds  R: heaped clouds  G: their fine billows  B: thin high streaks  A: where the sky is cloudy at all
//   water   RG: the slope of the waves  B: the web of foam  A: soft noise
//   cumulus four single clouds (2 x 2), each lit from above by marching through it: R the light, A how dense it is
//   lava    R: how near a crack between plates is  G: the same for finer cracks  B, A: soft noise, coarse and streaky
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const NOISE = /* glsl */`
precision highp float;
varying vec2 vUv;
vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// gradient noise that repeats after per cells, about -1..1
float gn(vec2 p, float per){
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define G(o) dot(h2(mod(i + o, per)) * 2.0 - 1.0, f - o)
  return mix(mix(G(vec2(0.0)), G(vec2(1.0, 0.0)), u.x), mix(G(vec2(0.0, 1.0)), G(vec2(1.0)), u.x), u.y) * 1.6;
}
float vn(vec2 p, vec2 per){
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(mod(i, per)), h1(mod(i + vec2(1.0, 0.0), per)), u.x), mix(h1(mod(i + vec2(0.0, 1.0), per)), h1(mod(i + vec2(1.0), per)), u.x), u.y);
}
float fbm(vec2 uv, float f, int oct){ float s = 0.0, a = 0.5; for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * gn(uv * f + float(i) * 7.3, f); f *= 2.0; a *= 0.5; } return s; }
float vfbm(vec2 uv, vec2 f, int oct){ float s = 0.0, a = 0.5; for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * vn(uv * f, f); f *= 2.0; a *= 0.5; } return s; }
// distance to the nearest point (x) and to the border between cells (y)
vec2 cell(vec2 uv, float n){
  vec2 p = uv * n, i = floor(p), f = fract(p); float a = 8.0, b = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), r = g + h2(mod(i + g, n)) - f; float d = dot(r, r);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return vec2(sqrt(a), sqrt(b) - sqrt(a));
}
float puffs(vec2 uv, float n){ return 1.0 - (cell(uv, n).x * 0.6 + cell(uv + 0.31, n * 2.0).x * 0.28 + cell(uv + 0.57, n * 4.0).x * 0.12); }
`;

const CLOUDS = NOISE + /* glsl */`
void main(){
  vec2 uv = vUv;
  vec2 warp = vec2(fbm(uv + 0.13, 6.0, 4), fbm(uv + 0.71, 6.0, 4)) * 0.022;
  // heaps: soft large shapes, their edges eaten into round billows
  float base = fbm(uv + warp, 4.0, 6) * 0.5 + 0.5;
  float puff = puffs(uv + warp * 0.6, 9.0);
  float heap = clamp(base * 0.62 + puff * 0.5 - 0.06, 0.0, 1.0);
  float fine = clamp(puffs(uv + warp, 26.0) * 0.75 + (fbm(uv, 40.0, 3) * 0.5 + 0.5) * 0.25, 0.0, 1.0);
  // streaks: noise drawn out along one way and combed
  vec2 q = uv + vec2(fbm(uv + 0.4, 3.0, 4) * 0.05, fbm(uv + 0.9, 3.0, 4) * 0.03);
  float streak = vfbm(q, vec2(4.0, 26.0), 5) * 0.75 + vfbm(q + 0.2, vec2(9.0, 90.0), 3) * 0.3;
  float patchy = fbm(uv + 0.27, 3.0, 4) * 0.5 + 0.5;
  gl_FragColor = vec4(heap, fine, clamp(streak * 1.15 - 0.1, 0.0, 1.0), patchy);
}`;

const WATER = NOISE + /* glsl */`
// the height of the ripples: many small waves, each a whole number of them across the picture
float hgt(vec2 uv){
  float h = 0.0;
  for (int i = 0; i < 22; i++) {
    float fi = float(i), k = 3.0 + fi * 0.9;
    float a = h1(vec2(fi, 3.7)) * 6.2831853;
    vec2 w = floor(vec2(cos(a), sin(a)) * k + 0.5);
    float ph = dot(w, uv) * 6.2831853 + h1(vec2(fi, 9.1)) * 6.2831853;
    float s = 0.5 + 0.5 * sin(ph + 0.6 * fbm(uv + 0.1 * fi, 4.0, 2));
    h += (s * s) / k;                          // sharp crests, flat troughs
  }
  return h * 0.9 + fbm(uv + 0.5, 10.0, 4) * 0.1;
}
void main(){
  float e = 1.0 / 512.0;
  float h0 = hgt(vUv), hx = hgt(vUv + vec2(e, 0.0)), hy = hgt(vUv + vec2(0.0, e));
  vec2 n = vec2(hx - h0, hy - h0) / e * 0.055;
  vec2 w = vUv + vec2(fbm(vUv, 5.0, 3), fbm(vUv + 0.5, 5.0, 3)) * 0.02;
  vec2 c = cell(w, 9.0), c2 = cell(w + 0.3, 21.0);
  float web = max(smoothstep(0.16, 0.0, c.y), smoothstep(0.2, 0.0, c2.y) * 0.6) * (0.55 + 0.6 * vfbm(vUv, vec2(12.0), 4));
  gl_FragColor = vec4(clamp(n * 0.5 + 0.5, 0.0, 1.0), clamp(web, 0.0, 1.0), vfbm(vUv, vec2(6.0), 5));
}`;

// Four clouds for the ones that hang in the sky by themselves: three heaped
// ones and a long flat one. The light is what gets through from above.
const CUMULUS = NOISE + /* glsl */`
float ball(vec2 p, vec2 c, float r){ return 1.0 - length(p - c) / r; }
float shape(vec2 p, float k){
  // (p: 0..1 in the tile, y up) balls on a flat base, bigger towards the middle
  float s = -1.0;
  for (int i = 0; i < 15; i++) {
    vec2 h = h2(vec2(float(i) * 1.7 + 3.0, k * 9.3 + 1.0)); float h3 = h1(vec2(float(i) + 0.5, k + 40.0));
    float x = 0.5 + (h.x - 0.5) * (k > 2.5 ? 0.74 : 0.62), mid = 1.0 - abs(x - 0.5) * 2.0;
    float top = k > 2.5 ? 0.12 : 0.36, y = 0.3 + h.y * top * mid * mid;
    float r = (k > 2.5 ? 0.085 : 0.115) * (0.75 + 0.7 * h3) * (0.55 + 0.6 * mid);
    s = max(s, ball(p, vec2(x, y), r * 1.25));
  }
  return s;
}
float dens(vec2 p, float k){
  vec2 u = p * 0.5 + vec2(0.37, 0.21) * k;
  vec2 w = p + vec2(fbm(u, 14.0, 4), fbm(u + 0.4, 14.0, 4)) * 0.028;
  float s = shape(w, k);
  if (s < -0.6) return 0.0;
  float er = (1.0 - puffs(u, 16.0)) * 0.95 + (1.0 - puffs(u + 0.3, 44.0)) * 0.5 + fbm(u, 60.0, 3) * 0.12;
  float d = s * 1.5 + 0.38 - er * 0.75;
  d *= smoothstep(0.17, 0.27, p.y + 0.03 * fbm(u, 20.0, 3));     // a flat base
  vec2 e = min(p, 1.0 - p); return clamp(d * 2.2, 0.0, 1.0) * smoothstep(0.0, 0.05, min(e.x, e.y));
}
void main(){
  vec2 g = vec2(vUv.x, vUv.y) * 2.0, t = floor(g), p = fract(g); float k = t.x + (1.0 - t.y) * 2.0;
  float a = dens(p, k), sum = 0.0;
  vec2 L = normalize(vec2(-0.35, 1.0));
  for (int i = 1; i <= 14; i++) sum += dens(p + L * float(i) * 0.0125, k);
  float lit = exp(-sum * 0.24) * 0.85 + 0.15 * smoothstep(0.2, 0.75, p.y);
  float edge = 1.0 - smoothstep(0.0, 0.7, a);
  gl_FragColor = vec4(vec3(clamp(lit + 0.18 * edge, 0.0, 1.0)), smoothstep(0.02, 0.62, a));
}`;

const LAVA = NOISE + /* glsl */`
void main(){
  vec2 w = vUv + vec2(fbm(vUv, 5.0, 5), fbm(vUv + 0.5, 5.0, 5)) * 0.045 + vec2(fbm(vUv + 0.2, 24.0, 3), fbm(vUv + 0.7, 24.0, 3)) * 0.008;
  float a = 1.0 - clamp(cell(w, 5.0).y / 0.5, 0.0, 1.0), b = 1.0 - clamp(cell(w + 0.37, 15.0).y / 0.5, 0.0, 1.0);
  float gate = smoothstep(0.38, 0.62, vfbm(vUv + 0.3, vec2(4.0), 4));      // (some cracks are closed)
  gl_FragColor = vec4(a * (0.55 + 0.45 * gate), b, vfbm(vUv, vec2(5.0), 6), vfbm(vUv + 0.6, vec2(9.0, 4.0), 6));
}`;

// the heroes' surfaces: R threads woven over and under  G twill  B the grain of
// leather over soft noise  A strands (along v)
const HERO = NOISE + /* glsl */`
void main(){
  vec2 uv = vUv, w = uv + vec2(fbm(uv, 6.0, 3), fbm(uv + 0.4, 6.0, 3)) * 0.004;
  vec2 t = w * 16.0, c = floor(t), f = fract(t) - 0.5; float over = mod(c.x + c.y, 2.0);
  float warp = sqrt(max(0.0, 1.0 - 4.4 * f.x * f.x)) * (0.62 + 0.38 * cos(f.y * 6.283 * 0.5) * (over > 0.5 ? 1.0 : 0.3)), weft = sqrt(max(0.0, 1.0 - 4.4 * f.y * f.y)) * (0.62 + 0.38 * cos(f.x * 6.283 * 0.5) * (over > 0.5 ? 0.3 : 1.0));
  float weave = (over > 0.5 ? max(warp, weft * 0.7) : max(weft, warp * 0.7)) * (0.86 + 0.28 * vfbm(uv, vec2(48.0, 6.0), 2));
  float d = fract((w.x + w.y * 0.6 * 0.0 + w.y) * 14.0), tw = smoothstep(0.0, 0.3, d) * smoothstep(1.0, 0.62, d);
  tw *= 0.72 + 0.5 * vfbm(uv + 0.3, vec2(64.0, 8.0), 3) * vfbm(uv + 0.1, vec2(6.0), 3) * 2.0;
  vec2 g = cell(uv + vec2(fbm(uv, 9.0, 3)) * 0.02, 18.0);
  float grain = smoothstep(0.0, 0.22, g.y) * 0.62 + vfbm(uv, vec2(7.0), 5) * 0.52;
  vec2 q = uv + vec2(fbm(uv + 0.2, 3.0, 3) * 0.03, 0.0);
  float str = vfbm(q, vec2(26.0, 2.0), 3) * 0.55 + vfbm(q + 0.37, vec2(70.0, 4.0), 3) * 0.55;
  gl_FragColor = clamp(vec4(weave, tw, grain, smoothstep(0.18, 0.86, str)), 0.0, 1.0);
}`;

const made = new WeakMap();
/** the shared textures (each baked the first time it is asked for) */
export function fxTexture(renderer, name) {
  let set = made.get(renderer);
  if (!set) made.set(renderer, (set = {}));
  if (set[name]) return set[name];
  const size = name === 'clouds' || name === 'cumulus' ? (renderer.fxSmall ? 512 : 1024) : 512;
  const rt = new THREE.WebGLRenderTarget(size, size, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false,
  });
  rt.texture.colorSpace = THREE.NoColorSpace;
  rt.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  drawTo(renderer, rt, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: { clouds: CLOUDS, cumulus: CUMULUS, lava: LAVA, water: WATER, hero: HERO }[name], depthTest: false, depthWrite: false, blending: THREE.NoBlending }), true);
  return (set[name] = rt.texture);
}

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const quadScene = new THREE.Scene(), quadCam = new THREE.Camera();
quadScene.add(quad);
/** a material drawn over the whole of a target (the renderer left as it was) */
export function drawTo(renderer, rt, material, once = false) {
  const t = renderer.getRenderTarget(), tone = renderer.toneMapping, sh = renderer.shadowMap.enabled, info = renderer.info.autoReset;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = false;
  renderer.info.autoReset = false;
  quad.material = material;
  renderer.setRenderTarget(rt);
  renderer.render(quadScene, quadCam);
  renderer.setRenderTarget(t);
  renderer.toneMapping = tone; renderer.shadowMap.enabled = sh; renderer.info.autoReset = info;
  if (once) material.dispose();
}
