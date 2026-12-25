// THE SPACE STATION: what is out there. One dome: the milky way (painted once
// into a cube), the sun, the moon, and the Earth that turns under it all: its
// lands, seas, clouds and the lights of its cities are painted once into a map
// of the world, here only laid on a ball. The stars are points of their own;
// they go out behind the Earth.
import * as THREE from 'three';
import { ZONES, S_END, stationZoneAt } from './stationConfig.js';

const V3 = THREE.Vector3;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the lands, drawn from memory: [longitude, latitude] round each (only as a sketch; the coasts are torn by the noise)
const LANDS = [
  [[-17, 15], [-16, 28], [-9, 33], [-5, 36], [10, 37], [20, 32], [32, 31], [36, 22], [43, 12], [51, 12], [45, 2], [40, -5], [40, -15], [35, -21], [32, -28], [26, -34], [18, -34], [13, -22], [13, -9], [9, 0], [8, 5], [-5, 5], [-12, 8]],      // Africa
  [[-9, 37], [-9, 43], [-2, 44], [-4, 48], [3, 51], [8, 54], [10, 58], [5, 60], [12, 66], [22, 71], [32, 70], [42, 67], [60, 69], [72, 73], [100, 77], [112, 74], [140, 73], [165, 70], [180, 69], [178, 63], [163, 60], [160, 53], [155, 59], [140, 55], [140, 47], [130, 42], [127, 36], [122, 38], [120, 32], [121, 25], [110, 20], [107, 11], [100, 13], [103, 2], [98, 9], [93, 20], [87, 21], [80, 13], [77, 8], [72, 20], [66, 25], [57, 26], [57, 19], [45, 13], [40, 20], [35, 28], [36, 36], [27, 37], [22, 38], [19, 42], [13, 45], [18, 40], [15, 38], [10, 44], [3, 42], [0, 38]],      // Europe and Asia
  [[-167, 66], [-156, 71], [-130, 70], [-110, 68], [-95, 69], [-82, 68], [-94, 60], [-82, 55], [-79, 52], [-78, 60], [-65, 59], [-56, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 26], [-84, 30], [-97, 27], [-97, 20], [-90, 21], [-88, 16], [-83, 10], [-78, 8], [-86, 12], [-105, 20], [-112, 30], [-117, 33], [-124, 40], [-124, 48], [-135, 58], [-150, 60], [-160, 56], [-165, 61]],      // the north of America
  [[-78, 8], [-72, 12], [-62, 10], [-51, 4], [-50, 0], [-35, -6], [-39, -15], [-41, -22], [-48, -27], [-57, -36], [-63, -42], [-68, -50], [-69, -54], [-74, -50], [-73, -38], [-71, -20], [-76, -14], [-81, -5], [-80, 1]],      // the south of it
  [[114, -22], [122, -18], [130, -12], [136, -12], [137, -16], [141, -11], [146, -19], [153, -27], [150, -37], [140, -38], [131, -32], [116, -35]], [[-46, 60], [-22, 70], [-18, 81], [-60, 82], [-68, 76], [-53, 68]], [[-5, 50], [1, 52], [-3, 59], [-6, 56]], [[130, 32], [140, 36], [145, 44], [138, 38]], [[44, -24], [50, -15], [49, -25]], [[96, 5], [105, -5], [113, -8], [104, -6]], [[109, 1], [118, 6], [117, -3], [111, -3]], [[132, -1], [150, -9], [140, -8]], [[167, -46], [178, -38], [173, -42]], [[-10, 52], [-6, 52], [-6, 55], [-9, 54]], [[-22, 64], [-14, 65], [-18, 66]],
];
function landMask(W) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = W / 2; const g = cv.getContext('2d'), X = (l) => ((l + 180) / 360) * W, Y = (b) => ((90 - b) / 180) * (W / 2); g.fillStyle = '#000'; g.fillRect(0, 0, W, W / 2); g.fillStyle = '#fff'; g.filter = `blur(${(W / 512).toFixed(1)}px)`;
  for (const P of LANDS) { g.beginPath(); P.forEach(([l, b], i) => (i ? g.lineTo(X(l), Y(b)) : g.moveTo(X(l), Y(b)))); g.closePath(); g.fill(); } g.fillRect(0, Y(-70), W, W); g.filter = 'none'; const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}
const NOISE = `float hs(vec3 p) { p = fract(p * vec3(0.1031, 0.11369, 0.13787)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hs(i), hs(i + vec3(1, 0, 0)), f.x), mix(hs(i + vec3(0, 1, 0)), hs(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hs(i + vec3(0, 0, 1)), hs(i + vec3(1, 0, 1)), f.x), mix(hs(i + vec3(0, 1, 1)), hs(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fb(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * n3(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
`;
/** a picture worked out once by the graphics card */
function bake(renderer, rt, frag, uniforms, faces = 1) {
  const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), was = renderer.getRenderTarget(), m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 vU;\n' + NOISE + frag }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q);
  for (let k = 0; k < faces; k++) { if (uniforms.uFace) uniforms.uFace.value = k; renderer.setRenderTarget(rt, k); renderer.render(s, cam); } renderer.setRenderTarget(was); q.geometry.dispose(); m.dispose();
}
const POS = 'float lo = (vU.x * 2.0 - 1.0) * 3.14159265, la = (vU.y - 0.5) * 3.14159265, cl = cos(la); vec3 p = vec3(cl * sin(lo), sin(la), cl * cos(lo));';
// the ground as if it were land everywhere; alpha: how much it is land (the coast is drawn later, sharp)
const LAND = `uniform sampler2D uLand; void main() { ${POS}
  vec2 w = vec2(fb(p * 5.0 + 3.0), fb(p * 5.0 + 21.0)) - 0.5; float m = texture2D(uLand, vU + w * vec2(0.03, 0.045)).r, r = fb(p * 11.0 + 40.0), al = abs(la) * 57.2958;
  float dry = smoothstep(9.0, 19.0, al) * (1.0 - smoothstep(28.0, 40.0, al)) * smoothstep(0.34, 0.54, fb(p * 3.4 + 70.0) + 0.1), hi = smoothstep(0.5, 0.68, fb(p * 9.0 + 90.0));
  vec3 g = mix(vec3(0.02, 0.075, 0.02), vec3(0.075, 0.13, 0.035), smoothstep(0.3, 0.7, fb(p * 18.0))); g = mix(g, mix(vec3(0.42, 0.25, 0.1), vec3(0.62, 0.44, 0.23), fb(p * 24.0)), dry); g = mix(g, mix(vec3(0.16, 0.11, 0.06), vec3(0.3, 0.24, 0.17), fb(p * 40.0)), hi * 0.75); g = mix(g, vec3(0.13, 0.15, 0.09), smoothstep(48.0, 62.0, al) * 0.8);
  g = mix(g, vec3(0.8, 0.87, 0.93), smoothstep(62.0, 72.0, al + (r - 0.5) * 26.0)); float field = max(m + (r - 0.5) * 0.55, smoothstep(70.0, 78.0, al + (r - 0.5) * 26.0));
  gl_FragColor = vec4(sqrt(g), clamp(field, 0.0, 1.0));
}`;
// clouds (with a few storms that turn), the lights of the towns, how shallow the sea is
const CLOUD = `uniform sampler2D uLand; vec3 whirl(vec3 p, vec3 c, float s, float k) { float d = distance(p, c); float a = k * exp(-d * d / (s * s)); return p * cos(a) + cross(c, p) * sin(a) + c * dot(c, p) * (1.0 - cos(a)); }
void main() { ${POS}
  float m = texture2D(uLand, vU).r, al = abs(la) * 57.2958, land = smoothstep(0.42, 0.56, m);
  vec3 q = p; q = whirl(q, normalize(vec3(0.9, 0.42, -0.2)), 0.2, 5.5); q = whirl(q, normalize(vec3(-0.6, -0.62, 0.5)), 0.24, -6.0); q = whirl(q, normalize(vec3(-0.75, 0.45, 0.5)), 0.17, 6.0); q = whirl(q, normalize(vec3(0.25, 0.68, 0.7)), 0.24, 5.0); q = whirl(q, normalize(vec3(0.3, -0.7, -0.65)), 0.26, -5.0); q = whirl(q, normalize(vec3(-0.35, 0.3, -0.9)), 0.15, 6.0);
  vec3 wv = vec3(fb(q * 2.6 + 5.0), fb(q * 2.6 + 9.0), fb(q * 2.6 + 14.0)) - 0.5; float a = fb(vec3(q.x, q.y * 1.9, q.z) * 3.4 + 130.0 + wv * 2.6), b = 1.0 - abs(fb(q * 7.0 + 60.0 + wv * 3.0) * 2.0 - 1.0), band = 0.06 * cos(la * 6.0) + 0.05 * smoothstep(38.0, 60.0, al) - 0.03;
  float cov = a * 0.72 + b * 0.26 + band, c1 = land * (1.0 - smoothstep(58.0, 66.0, al)) * smoothstep(0.52, 0.68, fb(p * 7.0 + 200.0)) * (pow(n3(p * 210.0), 4.0) * 5.0) + land * pow(n3(p * 300.0 + 7.0), 12.0) * 5.0;
  gl_FragColor = vec4(clamp(cov, 0.0, 1.0), min(1.0, c1), smoothstep(0.03, 0.42, m), 1.0);
}`;
// small detail for all of it, the same at its edges
const DETAIL = `float hq(vec2 p, float m) { p = mod(floor(p), m); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float nq(vec2 p, float m) { vec2 f = fract(p), i = floor(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hq(i, m), hq(i + vec2(1.0, 0.0), m), f.x), mix(hq(i + vec2(0.0, 1.0), m), hq(i + vec2(1.0, 1.0), m), f.x), f.y); }
void main() { float a = 0.0, b = 0.0, k = 0.5, m = 8.0; for (int i = 0; i < 6; i++) { a += k * nq(vU * m, m); b += k * abs(nq(vU * m + 0.37, m) * 2.0 - 1.0); k *= 0.55; m *= 2.0; } gl_FragColor = vec4(a, b, 0.0, 1.0); }`;
const DEEP = `uniform float uFace; void main() {
  vec2 q = vU * 2.0 - 1.0; int f = int(uFace + 0.5); vec3 d = f == 0 ? vec3(1.0, -q.y, -q.x) : f == 1 ? vec3(-1.0, -q.y, q.x) : f == 2 ? vec3(q.x, 1.0, q.y) : f == 3 ? vec3(q.x, -1.0, -q.y) : f == 4 ? vec3(q.x, -q.y, 1.0) : vec3(-q.x, -q.y, -1.0); d = normalize(d);
  vec3 ax = normalize(vec3(0.35, 0.72, -0.6)); float b = dot(d, ax), n = fb(d * 3.0 + 5.0), k = fb(d * 7.0 + 31.0), w = exp(-b * b * 9.0), core = pow(max(0.0, dot(normalize(d - ax * b), normalize(cross(ax, vec3(0.2, 0.1, 1.0))))), 3.0);
  vec3 c = vec3(0.004, 0.006, 0.018) + vec3(0.02, 0.016, 0.05) * smoothstep(0.35, 0.75, n);
  float dust = smoothstep(0.42, 0.66, fb(d * 5.0 + vec3(0.0, b * 9.0, 0.0) + 77.0)) * exp(-b * b * 60.0); c += w * (0.35 + 0.9 * n) * mix(vec3(0.05, 0.06, 0.14), vec3(0.24, 0.15, 0.12), core) * (0.6 + 1.1 * core) * (1.0 - 0.85 * dust);
  float e1 = smoothstep(0.5, 0.85, fb(d * 2.4 + 200.0)), e2 = smoothstep(0.52, 0.86, fb(d * 2.0 + 260.0)); c += e1 * (0.3 + k) * vec3(0.10, 0.02, 0.13) + e2 * (0.3 + k) * vec3(0.0, 0.07, 0.12);
  float s = pow(n3(d * 230.0), 30.0) * 1.2; c = c * 0.62 + s * w * vec3(0.8, 0.86, 1.0) * 0.6;
  gl_FragColor = vec4(sqrt(c), 1.0);
}`;

/** where the Earth stands, by place: [how far round from the way on (degrees, + to the right), how high, how large (half its width)] */
const EARTH = [[-102, -10, 40], [84, -8, 38], [-80, -6, 38], [94, -8, 38], [30, -34, 44], [-86, -6, 38], [88, -6, 40], [-92, -10, 38], [72, -2, 40], [-26, -40, 46]];
export function spaceDome(tex, low) {
  const u = { uWorld: { value: null }, uCloud: { value: null }, uDet: { value: null }, uDeep: { value: null }, uE: { value: new V3(0, -1, 0) }, uER: { value: new THREE.Vector2(0.6, 0.8) }, uSun: { value: new V3(0, 1, 0) }, uDay: { value: new V3(0, 1, 0) }, uMoon: { value: new V3(0.4, 0.5, -0.76).normalize() }, uSpin: { value: new THREE.Matrix3() }, time: { value: 0 }, uFogColor: { value: new THREE.Color() }, uFogMix: { value: 1 }, uSunC: { value: new THREE.Color() } };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D uWorld, uCloud, uDet; uniform samplerCube uDeep; uniform vec3 uE, uSun, uDay, uMoon; uniform vec2 uER; uniform float time; uniform mat3 uSpin; varying vec3 vDir;
float mh(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); }
float mn(vec2 p) { vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(p), mh(p + vec2(1.0, 0.0)), f.x), mix(mh(p + vec2(0.0, 1.0)), mh(p + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  vec3 d = normalize(vDir), c = textureCube(uDeep, d).rgb; c *= c; float ca = dot(d, uE), sa = sqrt(max(0.0, 1.0 - ca * ca));
  // the ball: one stands at the distance 1 / sin(half its width) from its middle (its radius is 1)
  float D = 1.0 / uER.x, disc = ca > 0.0 ? 1.0 - D * D * sa * sa : -1.0, mo = dot(d, uMoon), su = dot(d, uSun);
  if (disc > 0.0) {
    float t = D * ca - sqrt(disc); vec3 n = d * t - uE * D, q = uSpin * n; float mu = dot(n, uDay), day = smoothstep(-0.12, 0.25, mu), rim = 1.0 - max(0.0, -dot(n, d));
    vec2 uv = vec2(atan(q.x, q.z) * 0.15915494 + 0.5, asin(clamp(q.y, -1.0, 1.0)) * 0.31830989 + 0.5), u2 = vec2(uv.x + time * 0.0006, uv.y); vec4 w = textureLod(uWorld, uv, 0.0), k = textureLod(uCloud, uv, 0.0), d1, d2; { float fw = length(fwidth(q)) * 81.5, l1 = log2(fw * 12.0 + 0.001), l2 = log2(fw * 38.0 + 0.001), pk = smoothstep(0.62, 0.8, abs(q.y)); d1 = mix(textureLod(uDet, uv * vec2(12.0, 6.0), l1), textureLod(uDet, q.xz * 1.9, l1), pk); d2 = mix(textureLod(uDet, uv * vec2(38.0, 19.0) + 0.3, l2), textureLod(uDet, q.xz * 6.0, l2), pk); } w.rgb *= w.rgb;
    float dt = (d1.r - 0.5) * 0.62 + (d2.r - 0.5) * 0.38, land = smoothstep(0.455, 0.5, w.a + dt * 0.3), cv = textureLod(uCloud, u2, 0.0).r, cl = smoothstep(0.5, 0.74, cv + dt * 0.34 - d2.g * 0.05), thin = smoothstep(0.4, 0.62, cv + dt * 0.5) * 0.28; cl = max(cl, thin);
    vec3 sea = mix(vec3(0.006, 0.028, 0.105), vec3(0.012, 0.13, 0.21), k.b * (0.8 + dt)), g = mix(sea, w.rgb * (0.86 + 0.9 * dt), land); float wet = (1.0 - land) * (1.0 - cl), gl = pow(max(0.0, dot(reflect(d, n), uDay)), 16.0) * wet;
    float lit = max(0.0, mu), shd = 1.0 - 0.3 * smoothstep(0.5, 0.74, textureLod(uCloud, u2 + vec2(0.0035, 0.003), 0.0).r + dt * 0.34); g *= mix(1.0, shd, 1.0 - cl); g = mix(g, vec3(0.8, 0.84, 0.9) * (0.62 + 0.42 * smoothstep(0.55, 0.95, cv + dt * 0.5)), cl);
    vec3 e = g * (day * (0.12 + 1.0 * lit) + 0.006) * 1.15 + gl * vec3(1.0, 0.85, 0.6) * 0.13 + k.g * (1.0 - 0.8 * cl) * vec3(1.0, 0.62, 0.26) * (1.0 - smoothstep(-0.2, 0.04, mu)) * 1.3;
    float at = pow(rim, 3.2), am = smoothstep(-0.25, 0.5, mu); e = mix(e, vec3(0.10, 0.30, 0.78) * (0.03 + 0.95 * am), clamp(0.05 * am + at * 0.95, 0.0, 0.92)); e += vec3(1.0, 0.42, 0.14) * 0.2 * exp(-pow((mu + 0.01) * 13.0, 2.0)) * (0.05 + 0.95 * rim * rim);
    c = e;
  } else {
    // the air round it, the moon, the sun
    float h = sa * D - 1.0; if (ca > 0.0 && h < 0.3) { vec3 n = normalize(d * (D * ca) - uE * D); float mu = dot(n, uDay), l = smoothstep(-0.35, 0.5, mu); c = mix(c, vec3(0.0), exp(-h * 70.0) * 0.6 * l) + (vec3(0.2, 0.5, 1.0) * exp(-h * 60.0) * 1.0 + vec3(0.05, 0.17, 0.6) * exp(-h * 17.0) * 0.28) * l + vec3(1.0, 0.5, 0.2) * exp(-h * 60.0) * exp(-pow((mu + 0.12) * 6.0, 2.0)) * 0.9; }
    if (mo > 0.9975) { vec3 r = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0))), v = cross(r, uMoon); vec2 p = vec2(dot(d, r), dot(d, v)) / 0.06; float rr = dot(p, p); if (rr < 1.0) { vec3 n = r * p.x + v * p.y - uMoon * sqrt(1.0 - rr); float g = 0.55 + 0.3 * mn(p * 5.0 + 3.0) + 0.2 * mn(p * 13.0); g -= 0.3 * smoothstep(0.5, 0.75, mn(p * 2.3 + 9.0)); c = mix(c, vec3(0.92, 0.9, 0.85) * g * (0.02 + 1.2 * max(0.0, dot(n, uDay))), smoothstep(1.0, 0.94, rr)); } }
    float a = acos(clamp(su, -1.0, 1.0)); c += vec3(1.0, 0.95, 0.85) * (smoothstep(0.034, 0.026, a) * 12.0 + 0.9 * exp(-a * 22.0) + 0.16 * exp(-a * 5.0));
    vec3 r = normalize(cross(uSun, vec3(0.0, 1.0, 0.0))), v = cross(r, uSun); vec2 p = vec2(dot(d, r), dot(d, v)); float k = max(0.0, 1.0 - a * 3.4); c += vec3(0.8, 0.9, 1.0) * k * k * (exp(-abs(p.y) * 260.0) + 0.6 * exp(-abs(p.x) * 260.0)) * 0.8;
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const g = new THREE.SphereGeometry(1, 24, 16), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1000; // (last of all that is solid: worked out only where nothing stands before it)
  // the bright stars
  const N = low ? 600 : 1300, P = new Float32Array(N * 3), Q = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const h = (k) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1, y = h(1) * 2 - 1, a = h(2) * 6.28318, r = Math.sqrt(1 - y * y); P.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); Q.set([h(3) ** 4, h(4)], i * 2); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(P, 3)); sg.setAttribute('seed', new THREE.BufferAttribute(Q, 2));
  const uPx = { value: 1 }, sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false, uniforms: { uE: u.uE, uER: u.uER, time: u.time, uPx },
    vertexShader: `attribute vec2 seed; uniform vec3 uE; uniform vec2 uER; uniform float time, uPx; varying vec3 vC; void main() { vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; gl_PointSize = (1.7 + 2.6 * seed.x) * uPx; float k = 0.3 + 1.5 * seed.x; k *= 0.86 + 0.14 * sin(time * (1.0 + 3.0 * seed.y) + seed.y * 60.0); vC = mix(mix(vec3(0.65, 0.8, 1.0), vec3(1.0), smoothstep(0.0, 0.5, seed.y)), vec3(1.0, 0.8, 0.6), smoothstep(0.7, 1.0, seed.y)) * k; if (dot(normalize(position), uE) > uER.y - 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: 'varying vec3 vC; void main() { float r = 1.0 - min(1.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(vC * r * r, 1.0); }' });
  const stars = new THREE.Points(sg, sm); stars.frustumCulled = false; stars.renderOrder = -9; mesh.add(stars);
  const spin = new THREE.Matrix4(), tilt = new THREE.Matrix4().makeRotationZ(-0.41), tq = new THREE.Matrix4(), dirs = []; let made = false;
  return {
    mesh, u,
    /** at s: where the Earth stands there */
    place(s, world) {
      if (!made && world.renderer) { made = true; const W = low ? 1024 : 2048, R = world.renderer, land = landMask(1024), rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, ...o }), a = rt(W, W / 2), b = rt(W, W / 2), c = rt(512, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cu = new THREE.WebGLCubeRenderTarget(low ? 256 : 512, { depthBuffer: false }), U = () => ({ uLand: { value: land } }); c.texture.anisotropy = low ? 1 : 4;
        bake(R, a, LAND, U()); bake(R, b, CLOUD, U()); bake(R, c, DETAIL, {}); bake(R, cu, DEEP, { uFace: { value: 0 } }, 6); land.dispose(); u.uWorld.value = a.texture; u.uCloud.value = b.texture; u.uDet.value = c.texture; u.uDeep.value = cu.texture; }
      const C = world.C; if (!C) return; if (!dirs.length) EARTH.forEach(([a, e, r], z) => { const b = z + 1 < ZONES.length ? ZONES[z + 1].s0 : S_END, f = C.frame((ZONES[z].s0 + b) / 2), y = (a * Math.PI) / 180, el = (e * Math.PI) / 180, p = C.toWorld((ZONES[z].s0 + b) / 2, 0), q = C.toWorld((ZONES[z].s0 + b) / 2, 1), rx = q.x - p.x, rz = q.z - p.z; dirs.push({ d: new V3((f.tx * Math.cos(y) + rx * Math.sin(y)) * Math.cos(el), Math.sin(el), (f.tz * Math.cos(y) + rz * Math.sin(y)) * Math.cos(el)), r: (r * Math.PI) / 180 }); });
      const z = stationZoneAt(s), a = dirs[z], k = z ? 1 - smooth(ZONES[z].s0 - 30, ZONES[z].s0 + 90, s) : 0; u.uE.value.copy(a.d); let r = a.r; if (k > 0) { u.uE.value.lerp(dirs[z - 1].d, k).normalize(); r += (dirs[z - 1].r - r) * k; }
      // at the very end the way goes straight up from it
      const up = smooth(S_END - 130, S_END - 20, s); if (up > 0) { const t = new V3(u.uE.value.x * 0.5, -1, u.uE.value.z * 0.5).normalize(); u.uE.value.lerp(t, up).normalize(); }
      u.uER.value.set(Math.sin(r), Math.cos(r)); u.uSun.value.copy(world.sunDir); u.uDay.value.copy(world.sunDir).multiplyScalar(0.85).addScaledVector(u.uE.value, -0.62).normalize();   // (its day is a little longer than the sun allows: one wants to see it)
    },
    tick(t, px) { u.time.value = t; uPx.value = px; spin.makeRotationY(-t * 0.006 + 0.6).multiply(tilt); tq.makeRotationX(0.35); spin.multiply(tq); u.uSpin.value.setFromMatrix4(spin); },
  };
}
