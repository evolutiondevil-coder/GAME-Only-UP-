// Fireworks over the last place of a map: one draw, all of it worked out in the
// shader. works.at says over what they burst, works.k how much of them is seen.
import * as THREE from 'three';

export function fireworks(world) {
  const N = world.low ? 6 : 10, K = world.low ? 72 : 150, n = N * K, a = new Float32Array(n * 4), g = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const y = 1 - 2 * ((i % K) + 0.5) / K, r = Math.sqrt(1 - y * y), e = (i % K) * 2.39996; a.set([Math.cos(e) * r, y, Math.sin(e) * r, Math.floor(i / K) + ((i * 0.618) % 1) * 0.98], i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(a, 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: world.uTime, uPx: world.u.px, uAt: { value: new THREE.Vector3() }, uK: { value: 0 } },
    vertexShader: `attribute vec4 seed; uniform float uT, uPx, uK; uniform vec3 uAt; varying vec3 vC;
float h(float x) { return fract(sin(x * 91.3458) * 47453.5453); }
void main() { float b = floor(seed.w), q = fract(seed.w), P = 4.2 + 1.6 * h(b), T = uT / P + h(b + 3.0), n = floor(T), t = fract(T) * P; float id = b * 17.0 + n; vec3 o = vec3((h(id) - 0.5) * 130.0, 34.0 + 42.0 * h(id + 1.0), (h(id + 2.0) - 0.5) * 130.0);
  float up = 1.1, k = max(0.0, t - up), kind = h(id + 5.0), R = 11.0 + 13.0 * h(id + 4.0); vec3 d = seed.xyz; if (kind > 0.72) { d.y *= 0.12; d = normalize(d); } else if (kind < 0.24) R *= 0.6 + 0.4 * step(0.5, q); float e = 1.0 - exp(-k * 2.3);
  vec3 p = uAt + o + d * R * e * (0.88 + 0.12 * q); p.y -= 2.6 * k * k * (0.7 + 0.3 * q); float a = (1.0 - smoothstep(1.3, 2.9, k)) * (0.65 + 0.35 * sin(uT * 30.0 + seed.w * 700.0) * step(1.2, k));
  if (t < up) { float f = t / up; p = uAt + vec3(o.x, mix(4.0, o.y, 1.0 - (1.0 - f) * (1.0 - f)), o.z) - vec3(0.0, q * 5.0 * (1.0 - f), 0.0); a = 0.5 * (1.0 - q); }
  float c = h(id + 7.0) + (kind > 0.45 ? step(0.5, q) * 0.4 : 0.0); vC = mix(0.55 + 0.45 * cos(6.2832 * (c + vec3(0.0, 0.33, 0.67))), vec3(1.0, 0.9, 0.7), exp(-k * 5.0)) * a * uK * 2.4;
  vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(3.0, (t < up ? 0.8 : 1.7) * uPx / max(1.0, -mv.z)); if (a * uK < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: 'varying vec3 vC; void main() { float r = 1.0 - min(1.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(vC * (r * r * 0.8 + 1.6 * pow(r, 6.0)), 1.0); }' });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 6; p.visible = false; world.scene.add(p);
  return { p, at: m.uniforms.uAt.value, show(k) { p.visible = k > 0; m.uniforms.uK.value = k; } };
}
