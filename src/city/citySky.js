// THE CITY: the sky. One dome for one long day: blue over the park, white
// clouds, the sun going down over the airfield, the first stars over the
// roofs; or, in the other look, a night lit from under by the whole town. Far
// off stand its houses, and among them, from the first step on, the tower one
// is going to: larger the nearer one gets.
import * as THREE from 'three';
import { LOOKS } from './cityKit.js';
import { S_END, TOWER, ZONES, cityZoneAt, METRO, MUSEUM } from './cityConfig.js';

const V3 = THREE.Vector3, hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
// (written out as they are seen) s, [over one, half way down, at the edge of the world, round the sun, clouds in the light, clouds in the shade], how much cloud, stars, share of lit windows, how strong the sun, how high its disc
const DAY = [
  [-100, ['#3d86d2', '#7db6e6', '#d6e8ee', '#fff0c8', '#ffffff', '#b8c8dc'], 0.5, 0, 0, 0.9, 45], [640, ['#3a84d4', '#78b4ea', '#d2e8f4', '#fff4d8', '#ffffff', '#b4c8de'], 0.55, 0, 0, 1, 50],
  [1980, ['#2f78d0', '#6aaeea', '#c4e2f4', '#ffffff', '#ffffff', '#b4cae2'], 0.4, 0, 0, 1, 58], [3270, ['#3a82d2', '#7cb6e4', '#dce8e6', '#fff6dc', '#ffffff', '#bccada'], 0.56, 0, 0, 1, 48],
  [3950, ['#3f8cce', '#86bede', '#e6ecdc', '#fff0c4', '#fffaf0', '#b8c8d2'], 0.6, 0, 0, 1, 36], [4640, ['#4a88c4', '#92b8d4', '#f2e4c4', '#ffe6a8', '#fff4dc', '#b4b8c8'], 0.5, 0, 0.05, 1, 30],
  [5270, ['#4e7cba', '#a0b4c8', '#f8d8a4', '#ffd488', '#ffecc8', '#aaa4bc'], 0.5, 0, 0.12, 1, 24], [5930, ['#46649e', '#c09aa4', '#ffbe78', '#ffb050', '#ffd09a', '#9a80a2'], 0.62, 0, 0.3, 1.1, 13], [6500, ['#364a86', '#a87494', '#ff9660', '#ff8436', '#ffa878', '#7a5c8a'], 0.66, 0.08, 0.42, 1.1, 7],
  [6640, ['#26336c', '#6a5488', '#f0805e', '#ff6a34', '#f8907a', '#4e4478'], 0.6, 0.3, 0.36, 0.8, 4], [6980, ['#1e2a5e', '#54487e', '#d86c66', '#f86040', '#d07a82', '#3e3a6c'], 0.55, 0.5, 0.42, 0, 1], [7250, ['#18224e', '#3e3c74', '#b45a70', '#e85a4a', '#a8628a', '#2e3060'], 0.5, 0.75, 0.46, 0, 0], [7500, ['#0e1738', '#28305e', '#70507e', '#a05070', '#64508a', '#20264c'], 0.42, 1, 0.48, 0, 0],
];
const N = (a, b, c, d, e) => [a, b, c, d, e, '#0c0e24'];
const NIGHT = [
  [-100, N('#050a20', '#121a3e', '#3a3a62', '#6a5a78', '#2c3054'), 0.4, 0.8, 0.3, 0], [660, N('#070a22', '#1c1a44', '#5a3c64', '#9a5a6a', '#46305c'), 0.44, 0.6, 0.42, 0], [1980, N('#080824', '#241648', '#6a2c78', '#c83a9a', '#56246a'), 0.5, 0.4, 0.46, 0], [3270, N('#070c22', '#161e44', '#4a4660', '#a87a4a', '#3c3a54'), 0.4, 0.7, 0.4, 0],
  [3950, N('#040c20', '#0c2040', '#245a72', '#3a8a9a', '#1e4058'), 0.36, 0.9, 0.42, 0], [4620, N('#060c26', '#142650', '#3a5a94', '#6a9ad8', '#2c4676'), 0.4, 0.6, 0.42, 0], [5920, N('#050a22', '#141c48', '#3e3a80', '#7a6ac8', '#302e60'), 0.36, 0.8, 0.42, 0], [6600, N('#070922', '#1e1a4a', '#6a3a7a', '#e0609a', '#4a2c62'), 0.44, 0.6, 0.44, 0], [7400, N('#080a26', '#241e50', '#7a5070', '#ffb060', '#563c60'), 0.4, 0.7, 0.48, 0],
];
const NAMES = ['uTop', 'uMid', 'uHor', 'uSunG', 'uCl', 'uCs'];
/** what the sky says of s: used by the world as well (how many windows are lit) */
export function skyAt(s, out = {}) {
  const T = LOOKS.neon ? NIGHT : DAY; let i = 0; while (i < T.length - 2 && s > T[i + 1][0]) i++; const a = T[i], b = T[i + 1], k = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0])));
  out.c = a[1].map((c, j) => { const p = hex(c), q = hex(b[1][j]); return p.map((x, m) => x + (q[m] - x) * k); }); for (const [n, j] of [['cloud', 2], ['star', 3], ['lit', 4], ['disk', 5], ['elev', 6]]) out[n] = (a[j] || 0) + ((b[j] || 0) - (a[j] || 0)) * k; return out;
}

export function cityDome(tex, low) {
  const u = { uSunC: { value: new THREE.Color() }, uFogColor: { value: new THREE.Color() }, uFogMix: { value: 1 }, time: { value: 0 }, uSun: { value: new V3(0, 1, 0) }, uK: { value: new THREE.Vector4() }, uTow: { value: new THREE.Vector4(0, 0, 1, 0.1) }, uTowK: { value: new THREE.Vector2(1, 0) }, uHigh: { value: 0 } };
  for (const n of NAMES) u[n] = { value: new V3() };
  const night = LOOKS.neon, m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: u,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uTop, uMid, uHor, uSunG, uCl, uCs, uFogColor, uSun; uniform vec4 uK, uTow; uniform vec2 uTowK; uniform float uFogMix, time, uHigh; varying vec3 vDir;
float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float a = ns(p) * 0.5 + ns(p * 2.03 + 3.1) * 0.27; ${low ? 'return a * 1.28;' : 'a += ns(p * 4.1 + 7.7) * 0.15 + ns(p * 8.3 + 1.3) * 0.08; return a;'} }
void main() {
  vec3 d = normalize(vDir); float az = atan(d.x, d.z) * 0.15915494 + 0.5, e = asin(clamp(d.y, -1.0, 1.0)), h = max(d.y, 0.0), sd = max(0.0, dot(d, uSun));
  vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.26, h)); c = mix(c, uTop, smoothstep(0.16, 0.85, h));
  float low1 = exp(-h * 5.0); c = mix(c, uSunG, clamp(0.62 * pow(sd, 5.0) * low1 + 0.42 * pow(sd, 40.0), 0.0, 1.0));
  if (uK.y > 0.01) { vec2 q = vec2(az * 190.0, e * 60.0), g = floor(q); g.x = mod(g.x, 190.0); float r = h1(g + 3.1); vec2 o = vec2(h1(g + 7.7), h1(g + 1.3)) * 0.7 + 0.15, w = fract(q) - o; w.x *= max(0.25, cos(e)); float tw = 0.7 + 0.3 * sin(time * (1.0 + 3.0 * r) + r * 90.0);
    if (r > 0.7) c += mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.85, 0.65), h1(g + 9.0)) * tw * smoothstep(0.1, 0.0, length(w)) * (0.2 + 1.9 * pow((r - 0.7) / 0.3, 5.0)) * smoothstep(0.1, 0.4, h) * uK.y; }
  ${night ? `{ vec3 M = normalize(vec3(-0.5, 0.42, 0.6)), X = normalize(cross(vec3(0, 1, 0), M)), Y = cross(M, X); vec2 q = vec2(dot(d, X), dot(d, Y)) / 0.036; float r = length(q); if (dot(d, M) > 0.5) { float cr = ns(q * 2.2 + 4.0) * 0.6 + ns(q * 5.0) * 0.4; if (r < 1.0) c = mix(c, vec3(1.0, 0.96, 0.86) * (0.74 + 0.36 * cr), smoothstep(1.0, 0.95, r)); c += vec3(0.42, 0.42, 0.55) * (0.36 * exp(-max(0.0, r - 1.0) * 1.2) + 0.08 * exp(-max(0.0, r - 1.0) * 0.2)); } }`
      : `{ float r = acos(clamp(dot(d, uSun), -1.0, 1.0)); c = mix(c, vec3(1.0, 0.98, 0.9), smoothstep(0.036, 0.03, r) * min(1.0, uK.w)); c += uSunG * 0.5 * exp(-r * 13.0) * uK.w; }`}
  // clouds: heaps lit from where the sun stands
  if (h > 0.012) { vec2 q = d.xz / (h + 0.16) * 1.05 + vec2(time * 0.0045, time * 0.002); float n = fb(q), lim = 0.72 - 0.34 * uK.x, k = smoothstep(lim, lim + 0.2, n); if (k > 0.004) { float n2 = fb(q + ${night ? 'vec2(0.05, 0.1)' : 'uSun.xz * 0.2 + vec2(0.0, 0.02)'}), li = clamp(0.62 + (n - n2) * 3.4 - 0.35 * smoothstep(lim + 0.12, lim + 0.42, n), 0.0, 1.0); vec3 cc = mix(uCs, uCl, li) + uSunG * 0.3 * pow(sd, 9.0) * (1.0 - k * 0.6); c = mix(c, cc, k * 0.92 * smoothstep(0.012, 0.13, h) * (1.0 - 0.45 * smoothstep(0.5, 1.0, h))); } }
  ${night && !low ? `for (int i = 0; i < 4; i++) { float f = float(i), b = az * 6.2832 - 3.1416 - (f * 1.63 - 2.4); b = mod(b + 3.1416, 6.2832) - 3.1416; float x = b - 0.5 * sin(time * (0.15 + 0.04 * f) + f * 2.4) * e, w = 0.014 + e * 0.05; c += mix(uSunG, vec3(0.8, 0.85, 1.0), 0.6) * 0.14 * smoothstep(w, 0.0, abs(x)) * smoothstep(1.05, 0.1, e) * step(0.0, e); }` : ''}
  // the town far off: three rows of houses, the nearer the darker
  { float ee = e + uHigh; if (ee < 0.2 && ee > -0.03) for (int i = 2; i >= 0; i--) { float f = float(i), n = 96.0 + 52.0 * f, x = az * n + f * 0.37, b = floor(x), r = h1(vec2(b, 5.0 + f)), r2 = h1(vec2(b, 9.0 + f)), fx = fract(x), H = (0.012 + 0.07 * r * r + 0.05 * step(0.93, r2) + 0.03 * ns(vec2(az * 14.0 + f * 9.0, 1.0))) * (1.05 - 0.2 * f) + 0.012 * f; H += (r2 < 0.34 ? 0.012 * step(abs(fx - 0.5), 0.22) : r2 < 0.5 ? 0.02 * max(0.0, 0.5 - abs(fx - 0.5)) : r2 > 0.9 ? 0.03 * step(abs(fx - 0.5), 0.04) : 0.0);
      float in1 = smoothstep(0.0, 0.0022, H - ee) * smoothstep(0.02, 0.05, min(fx, 1.0 - fx) + 0.02); if (in1 > 0.0) { vec2 g = vec2(fx * 6.0, ee * 330.0), k = floor(g); float on = step(1.0 - uK.z, h1(vec2(b * 7.0 + k.x, k.y + 3.0 * f))), wn = step(0.2, fract(g.x)) * step(fract(g.x), 0.76) * step(0.25, fract(g.y)) * step(fract(g.y), 0.72), sh = 0.86 + 0.22 * r;
        vec3 wall = mix(uFogColor, uMid * 0.55 * sh, ${night ? '0.62' : '0.46'} - 0.13 * f); wall *= 1.0 - 0.07 * wn; wall += on * wn * mix(vec3(1.0, 0.72, 0.36), vec3(0.6, 0.82, 1.0), step(0.84, r)) * (0.42 - 0.08 * f) * smoothstep(0.02, 0.2, uK.z); c = mix(c, wall, in1); } } }
  // the tower at the end of the way
  if (uTowK.x > 0.01) { vec3 F = vec3(uTow.x, 0.0, uTow.z), X = vec3(F.z, 0.0, -F.x); float zf = dot(d, F); if (zf > 0.3) { vec2 q = vec2(dot(d, X), d.y) / zf; q.y = (q.y - uTow.y) / uTow.w; q.x /= uTow.w; // (its height is 1)
      float w = 0.17, y = q.y, ax = abs(q.x), body = step(y, 1.0) * step(-1.0, y) * smoothstep(w + 0.012, w - 0.012, ax), cap = step(1.0, y) * step(y, 1.03) * step(ax, w * 1.08);
      float a = max(body, cap); vec2 g = vec2(asin(clamp(q.x / w, -1.0, 1.0)) * 7.0, y * 24.0); float wn = step(0.24, fract(g.x)) * step(fract(g.x), 0.76) * step(0.25, fract(g.y)) * step(fract(g.y), 0.75) * body, on = step(1.0 - max(uK.z, 0.0) * 1.2, h1(floor(g) + 40.0)), rib = smoothstep(0.88, 0.96, fract(y * 6.97 + 0.02)) * body;
      vec3 t = mix(uFogColor, mix(uMid * 0.42, vec3(0.62, 0.5, 0.3), 0.35), 0.62); t = mix(t, uSunG, 0.22 * smoothstep(0.0, w, q.x * ${night ? '1.0' : 'sign(dot(X, uSun) + 0.001)'})); t += wn * (on * vec3(1.0, 0.74, 0.4) * 0.5 * smoothstep(0.02, 0.2, uK.z) - 0.05); t += (rib + cap) * vec3(1.0, 0.78, 0.36) * (0.1 + 0.8 * uTowK.y);
      c += vec3(1.0, 0.76, 0.42) * (0.3 * exp(-length(vec2(ax, y - 1.05)) * 3.4)) * uTowK.y * uTowK.x; c = mix(c, t, a * 0.94 * uTowK.x); c += vec3(1.0, 0.86, 0.5) * smoothstep(0.09, 0.0, length(vec2(q.x, y - 1.09))) * (0.75 + 0.25 * sin(time * 2.6)) * uTowK.x; } }
  c = mix(c, uFogColor, exp(-max(d.y, 0.0) * 38.0) * ${night ? '0.6' : '0.55'} * uFogMix); if (d.y < 0.0) c = mix(c, uFogColor, smoothstep(0.0, -0.05, d.y));
  c += (h1(gl_FragCoord.xy * 0.71) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); mesh.frustumCulled = false; mesh.renderOrder = 1000; // (last of all that is solid: worked out only where nothing stands before it)
  const G = new V3(), K = {};
  /** the sky for one who is at s */
  const place = (s, w) => {
    skyAt(s, K); NAMES.forEach((n, j) => u[n].value.set(...K.c[j])); u.uK.value.set(K.cloud, K.star, K.lit, K.disk); if (w && w.sunDir) { const d = u.uSun.value.copy(w.sunDir); if (!LOOKS.neon) { const e = (K.elev * Math.PI) / 180; d.y = 0; d.normalize().multiplyScalar(Math.cos(e)); d.y = Math.sin(e); } }   // (the light comes from higher up than the evening sun stands: else nothing that lies would be lit)
    if (!w || !w.level || !w.u) return; const q = w.level.features.great, cam = w.camAt || w.u.hero.value; if (!q) return; G.set(q.x - cam.x, 0, q.z - cam.z); const l = Math.max(1, G.length()), far = 430 + Math.max(0, l - 430) * 0.14, ht = TOWER.H * (1 + 0.5 * Math.min(1, Math.max(0, (l - 430) / 900))); G.divideScalar(l);
    // (true to size when the real one takes over; from far it stands higher than it would, so that one sees where one is going)
    u.uTow.value.set(G.x, Math.max(-0.02, (q.y0 - cam.y) / l), G.z, Math.max(0.115, ht / far)); const z = cityZoneAt(s), hall = z === METRO || z === MUSEUM ? 0 : 1; u.uTowK.value.set(hall * Math.max(0, Math.min(1, (l - 424) / 40)), Math.max(0, Math.min(1, K.lit * 2 - 0.15))); u.uHigh.value = 0; void ZONES; void S_END;
  };
  void tex; return { mesh, place };
}
