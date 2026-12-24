// The Mountain of Days in 3D: a small mountain in the sea with a way of 28
// steps winding up it, a gift over every step still to come, the player's own
// hero on today's. Three of them, one after another: at dawn, in a starry
// night, in the snow. It has a scene of its own; while it is open the world
// behind the menu is not drawn at all (main.js), so it costs less than the menu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PlayerView } from '../playerView.js';
import { wearHat, keepHat, wearBack, wearOutfit, Sparkles, landing } from '../cosmetics.js';
import { Pet } from '../looks/pets.js';
import { POWER } from '../powerups.js';
import { STEPS, giftAt } from './days.js';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
// a soft random hill over the plane, 0..1
const hill = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), q = (a, b) => rand((i + a) * 57 + (j + b) * 131 + 5000); return mix(mix(q(0, 0), q(1, 0), u), mix(q(0, 1), q(1, 1), u), v); };
const rand = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- the way
const RB = 9.4, RT = 2.5, RISE = 0.43, GAP = 2.3, HALF = 0.92, CAP = 1.45;   // the way's radius at the foot and at the top, the height and the length of a step, half its width; the top's own radius
const N = STEPS * 12, PHI = new Float32Array(N + 1);
const radius = (u) => mix(RB, RT, Math.pow(clamp(u / (STEPS - 1)), 0.92));
const height = (u) => 0.35 + clamp(u, 0, STEPS - 1) * RISE;
for (let i = 1; i <= N; i++) PHI[i] = PHI[i - 1] + (GAP / radius((i - 0.5) / 12)) / 12;
const PHI_END = PHI[(STEPS - 1) * 12], TOP = height(STEPS - 1) + 0.35;
const angleAt = (u) => { const x = clamp(u, 0, STEPS) * 12, i = Math.min(N - 1, Math.floor(x)); return mix(PHI[i], PHI[i + 1], x - i); };
const stepAt = (phi) => { if (phi <= 0) return 0; if (phi >= PHI_END) return STEPS - 1; let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; if (PHI[m] <= phi) a = m; else b = m; } return (a + (phi - PHI[a]) / (PHI[b] - PHI[a])) / 12; };
/** where step k (1..28) stands; also between two of them */
export function placeOf(k, out = new THREE.Vector3()) {
  const u = k - 1, a = angleAt(u), r = radius(u), q = clamp(u - (STEPS - 2));   // (the last one: in the middle of the top)
  return out.set(Math.sin(a) * mix(r, 0, q), mix(height(u), TOP, q) + 0.24, Math.cos(a) * mix(r, 0, q));
}

// ---------------------------------------------------------------- the three looks
const THEMES = [
  { top: '#3f7fd6', mid: '#ffc48a', low: '#ffe9c4', sea: '#1f86b8', deep: '#0f4f8c', foam: '#f4fbff', sun: '#fff0c8', sunAt: [0.55, 0.16, -0.8], rock: ['#a48b74', '#7d6a5b', '#c2a98c'], grass: ['#6fb04a', '#8cc653', '#5a9a41'], way: '#e6cf9f', sand: '#f0dcae', cloud: '#fff3e6', hemi: ['#cfe3ff', '#8a7a58', 1.55], light: ['#ffe2b8', 2.7], stars: 0, aurora: 0, leaf: ['#3f8a3c', '#5ba544', '#2f7436'], stone: '#cfc3b2', fog: '#ffdcb4' },
  { top: '#060a26', mid: '#1b2a66', low: '#5a4a9c', sea: '#14285e', deep: '#0a1436', foam: '#9fb8ff', sun: '#eef2ff', sunAt: [-0.5, 0.42, -0.75], rock: ['#6b74b0', '#525a96', '#8a92cc'], grass: ['#3a9a92', '#4cb8a4', '#318a8c'], way: '#c4c0ee', sand: '#a9adde', cloud: '#6f7cc8', hemi: ['#a9b9ff', '#4a4a86', 2.1], light: ['#d6e0ff', 2.1], stars: 1, aurora: 0, leaf: ['#2a8f8a', '#6a5fd0', '#247a86'], stone: '#8f95c4', fog: '#33357c' },
  { top: '#123a6e', mid: '#5fa8d8', low: '#dff2fb', sea: '#3f8fb4', deep: '#1c5a86', foam: '#ffffff', sun: '#ffffff', sunAt: [0.3, 0.3, -0.9], rock: ['#8fa6bf', '#71889f', '#b4c6d6'], grass: ['#f2f8fd', '#ffffff', '#dfecf6'], way: '#cfe2f0', sand: '#e9f3fa', cloud: '#ffffff', hemi: ['#e4f3ff', '#8fa6bd', 1.45], light: ['#fff4e4', 2.2], stars: 0.35, aurora: 1, leaf: ['#2f6f5f', '#3c8270', '#e8f3fa'], stone: '#b9cbdb', fog: '#cfe6f4' },
];
const C = new THREE.Color(), C2 = new THREE.Color();

/** triangles of one flat colour each, for a mesh with vertex colours */
class Soup {
  constructor() { this.p = []; this.c = []; }
  tri(a, b, c, col) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b); }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
}
const tinted = (g, color) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.computeVertexNormals(); C.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const lit = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });

export class MountainView {
  constructor() {
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.1, 600);
    this.t = 0; this.focus = 1; this.at = 1; this.far = 1; this.queue = []; this.hop = null; this.view = null; this.theme = -1; this.eye = null;
    this.fx = new Sparkles(this.scene, 700);
    this.pet = new Pet(this.scene);
    this.root = null;
    this.hemi = new THREE.HemisphereLight(); this.sun = new THREE.DirectionalLight();
    this.scene.add(this.hemi, this.sun);
    this.dummy = new THREE.Object3D();
  }

  // ------------------------------------------------------------ building one
  build(m) {
    const T = THEMES[m % THEMES.length];
    if (this.m === m) return;
    this.m = m; this.T = T;
    this.clear();
    const R = this.root = new THREE.Group();
    this.scene.add(R);
    this.hemi.color.set(T.hemi[0]); this.hemi.groundColor.set(T.hemi[1]); this.hemi.intensity = T.hemi[2];
    this.sun.color.set(T.light[0]); this.sun.intensity = T.light[1];
    this.sun.position.set(6, 9, 7);
    R.add(this.sky(T), this.sea(T), this.land(T), this.plants(T), this.clouds(T));
    this.steps(T, R);
    this.gifts(T, R);
  }
  clear() {
    if (!this.root) return;
    this.scene.remove(this.root);
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { for (const k of ['map', 'emissiveMap']) if (o.material[k]) o.material[k].dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); });
    this.root = null;
  }
  sky(T) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false,
      uniforms: { a: { value: new THREE.Color(T.top) }, b: { value: new THREE.Color(T.mid) }, c: { value: new THREE.Color(T.low) }, s: { value: new THREE.Color(T.sun) }, d: { value: new THREE.Vector3(...T.sunAt).normalize() }, st: { value: T.stars }, au: { value: T.aurora }, t: { value: 0 } },
      vertexShader: 'varying vec3 v; void main() { v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 v; uniform vec3 a, b, c, s, d; uniform float st, au, t;
        float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        void main() {
          vec3 n = normalize(v); float y = n.y;
          vec3 col = mix(c, b, smoothstep(-0.02, 0.22, y)); col = mix(col, a, smoothstep(0.12, 0.75, y));
          float k = max(0.0, dot(n, d));
          col += s * (smoothstep(0.9975, 0.9985, k) * 0.9 + pow(k, 60.0) * 0.35 + pow(k, 7.0) * 0.16);
          if (st > 0.0) { vec3 q = floor(n * 90.0), f = fract(n * 90.0) - 0.5; float r = h(q); col += st * step(0.985, r) * smoothstep(0.3, 0.0, length(f)) * smoothstep(0.05, 0.3, y) * (0.6 + 0.4 * sin(t * 2.0 + r * 900.0)); }
          if (au > 0.0) { float ang = atan(n.x, n.z), w = sin(ang * 5.0 + t * 0.12) * 0.09 + sin(ang * 11.0 - t * 0.09) * 0.035, e = y - 0.36 - w; col += au * vec3(0.15, 0.75, 0.5) * exp(-max(e, 0.0) * 9.0) * smoothstep(-0.02, 0.03, e) * (0.35 + 0.25 * sin(ang * 60.0 + t * 0.6)); }
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const o = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
    o.frustumCulled = false; o.renderOrder = -10;
    this.skyMat = mat;
    return o;
  }
  sea(T) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { a: { value: new THREE.Color(T.sea) }, b: { value: new THREE.Color(T.deep) }, f: { value: new THREE.Color(T.foam) }, h: { value: new THREE.Color(T.low) }, d: { value: new THREE.Vector3(...T.sunAt).normalize() }, s: { value: new THREE.Color(T.sun) }, t: { value: 0 } },
      vertexShader: 'varying vec3 w; void main() { w = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }',
      fragmentShader: `varying vec3 w; uniform vec3 a, b, f, h, d, s; uniform float t;
        void main() {
          float r = length(w.xz), g = atan(w.x, w.z);
          float wob = sin(g * 7.0 + t * 0.5) * 0.12 + sin(g * 13.0 - t * 0.7) * 0.07;
          vec3 col = mix(mix(f, a, 0.55), a, smoothstep(13.2, 16.2, r + wob)); col = mix(col, b, smoothstep(15.0, 46.0, r));
          float wave = sin(w.x * 1.3 + t * 1.1 + sin(w.z * 0.9 + t * 0.6) * 1.6) * sin(w.z * 1.7 - t * 0.9 + sin(w.x * 0.7) * 1.3);
          col += (0.05 + 0.03 * wave) * smoothstep(0.35, 0.9, wave) * f;
          for (float i = 0.0; i < 2.0; i += 1.0) { float q = fract(t * 0.16 + i * 0.5), e = abs(r + wob - 14.4 + q * 1.5); col = mix(col, f, smoothstep(0.17, 0.02, e) * (1.0 - q) * q * 3.2); }
          vec3 v = normalize(w - cameraPosition), rf = reflect(v, normalize(vec3(wave * 0.05, 1.0, wave * 0.04)));
          col += s * pow(max(0.0, dot(rf, d)), 90.0) * 0.45;
          col = mix(col, h, smoothstep(40.0, 260.0, length(w - cameraPosition)));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const g = new THREE.RingGeometry(9, 420, 64, 10); g.rotateX(-Math.PI / 2);
    const o = new THREE.Mesh(g, mat);
    o.position.y = -0.28;
    this.seaMat = mat;
    return o;
  }
  land(T) {
    const S = new Soup(), col = (list, n) => C2.set(list[Math.floor(rand(n) * list.length)]);
    // the mountain is one ribbon wound round: the way, then the wall up to the way's next turn
    // (past the 27th step it runs out against the top, over the angle EXT)
    const W = 8, D = 0.1, EXT = 0.8, LEN = PHI_END + EXT + TAU, n = Math.ceil(LEN / D), rows = [];
    const out = (p) => (p <= PHI_END ? radius(stepAt(p)) + HALF : mix(RT + HALF, CAP, smooth(clamp((p - PHI_END) / EXT)))), up = (p) => (p <= PHI_END ? height(stepAt(p)) : mix(height(STEPS - 1), TOP, smooth(clamp((p - PHI_END) / EXT))));
    for (let i = 0; i <= n; i++) {
      const phi = -TAU + (LEN * i) / n, sx = Math.sin(phi), cz = Math.cos(phi), row = [], last = phi + TAU >= PHI_END;
      const add = (r, y) => row.push([sx * r, y, cz * r]);
      const h0 = up(phi), r1 = out(phi + TAU), h1 = up(phi + TAU), a = phi <= PHI_END ? out(phi) - 2 * HALF : CAP, r0 = a + HALF, wob = 0.1 * Math.sin(phi * 9) + 0.06 * Math.sin(phi * 23);
      add(out(phi) + (phi > PHI_END ? 0 : wob), h0 - 0.02); add(a + (phi > PHI_END ? 0 : 0.05 * Math.sin(phi * 14)), h0);
      const hh = h1 - h0;
      for (let k = 1; k <= W; k++) {
        const t = k / W, e = Math.sin(t * Math.PI) * Math.min(1, hh / 2.5), z = rand(i * 31 + k * 7) - 0.5;
        const y = mix(h0, h1 - 0.02, t), big = hill(phi * r0 * 0.55, y * 0.6);
        add(k === W ? r1 + (last ? 0 : 0.1 * Math.sin((phi + TAU) * 9) + 0.06 * Math.sin((phi + TAU) * 23)) : mix(a, r1, Math.pow(t, 1.15)) + e * (0.22 * z + 1.1 * (big - 0.42)), y + e * 0.2 * z);
      }
      rows.push({ row, hh });
    }
    for (let i = 0; i < n; i++) {
      const A = rows[i].row, B = rows[i + 1].row, hh = rows[i].hh;
      for (let k = 0; k < A.length - 1; k++) {
        let c;
        if (k === 0) c = C.set(T.way).lerp(col(T.grass, i * 3), 0.12 + 0.1 * rand(i));
        else {
          const t = (k - 1) / W, y = A[k][1];
          // (the stone in soft bands and patches, not in squares)
          const ph = -TAU + (LEN * i) / n, w = hill(ph * 3.1, y * 0.8), band = 0.5 + 0.5 * Math.sin(y * 3.4 + w * 4);
          c = C.set(T.rock[0]).lerp(C2.set(T.rock[1]), clamp(1.5 * w - 0.35)).lerp(C2.set(T.rock[2]), 0.45 * band * (0.4 + 0.6 * t)).multiplyScalar(0.94 + 0.1 * rand(i * 5 + k * 3) + 0.06 * t);
          // grass (snow) hangs over the edge above and grows at the foot
          const g = Math.max(1 - (hh * (1 - t)) / (0.75 + 0.5 * Math.sin(i * 0.9)), k === 1 ? 0.85 : 0) + clamp((hill(ph * 4.3 + 40, y * 1.1) - 0.72) * 5);
          if (g > 0) c.lerp(col(T.grass, i * 11 + k), clamp(g));
          if (hh < 0.4) c.copy(col(T.grass, i * 11 + k));
          if (T !== THEMES[2] && y + 1.6 * hill(ph * 5, y) > 10.4) c.lerp(C2.set('#ffffff'), T === THEMES[0] ? 0.75 : 0.35);
        }
        if ((i + k) % 2) { S.tri(A[k], B[k], B[k + 1], c); S.tri(A[k], B[k + 1], A[k + 1], c.multiplyScalar(0.95)); } else { S.tri(A[k], B[k], A[k + 1], c); S.tri(B[k], B[k + 1], A[k + 1], c.multiplyScalar(0.95)); }
      }
      // the way's outer edge: a lip of grass hanging down over the wall below
      const a = A[0], b = B[0], dn = (p, d, o) => { const r = Math.hypot(p[0], p[2]); return [p[0] * (1 + o / r), p[1] - d, p[2] * (1 + o / r)]; };
      S.quad(dn(a, 0.22 + 0.2 * rand(i * 3.3), 0.05), dn(b, 0.22 + 0.2 * rand((i + 1) * 3.3), 0.05), b, a, C.copy(col(T.grass, i * 5)));
    }
    // the top
    for (let i = 0; i < 26; i++) {
      const at = (j, r) => { const a = (j / 26) * TAU; return [Math.sin(a) * r, TOP, Math.cos(a) * r]; }, R1 = CAP;
      S.tri([0, TOP + 0.02, 0], at(i, R1 * 0.8), at(i + 1, R1 * 0.8), C.set(T.way)); S.quad(at(i, R1 * 0.8), at(i, R1), at(i + 1, R1), at(i + 1, R1 * 0.8), C.copy(col(T.grass, i + 400)));
    }
    // the island round its foot: grass, sand, under the water
    const rings = [[RB - 1.4, 0.34], [RB + HALF + 0.15, 0.32], [11.5, 0.2], [12.6, 0.02], [13.9, -0.22], [15.6, -0.9]], K = 72;
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < K; i++) {
      const at = (q, k) => { const a = ((k % K) / K) * TAU, w = q > 1 ? 1 + 0.045 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7) : 1; return [Math.sin(a) * rings[q][0] * w, rings[q][1] + (q > 1 && q < 4 ? 0.07 * (rand((k % K) * 3 + q) - 0.5) : 0), Math.cos(a) * rings[q][0] * w]; };
      S.quad(at(j, i), at(j + 1, i), at(j + 1, i + 1), at(j, i + 1), j < 2 ? C.copy(col(T.grass, i * 7 + j)) : C.set(T.sand).multiplyScalar(0.94 + 0.1 * rand(i + j * 50)));
    }
    const mat = lit(); mat.side = THREE.DoubleSide;
    return S.mesh(mat);
  }
  plants(T) {
    const G = new THREE.Group(), d = this.dummy, pines = [], tufts = [];
    // small pines that hold on to the walls, and round the foot
    for (let i = 0; i < 74; i++) {
      const phi = -TAU + 0.5 + (PHI_END + TAU - 2.4) * rand(i * 3 + 1), u = stepAt(phi), v = stepAt(phi + TAU), h0 = height(u), h1 = phi + TAU >= PHI_END ? TOP : height(v);
      if (h1 - h0 < 2.4) continue;
      const t = 0.3 + 0.5 * rand(i * 7 + 2), r = mix(radius(u) - HALF, phi + TAU >= PHI_END ? CAP : radius(v) + HALF, Math.pow(t, 1.15)) + Math.sin(t * Math.PI) * (1.1 * (hill(phi * radius(u) * 0.55, mix(h0, h1, t) * 0.6) - 0.42)) + 0.06;
      pines.push([Math.sin(phi) * r, mix(h0, h1, t) - 0.08, Math.cos(phi) * r, 0.45 + 0.5 * rand(i * 5), i]);
    }
    for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + rand(i) * 0.2, r = 10.8 + rand(i * 9) * 0.8; tufts.push([Math.sin(a) * r, 0.22, Math.cos(a) * r, 0.5 + rand(i * 4) * 0.7, i]); }
    // tufts at the edge of the way, between the steps
    for (let k = 1; k < STEPS - 1; k++) for (const o of [-0.8, 0.84]) { if (rand(k * 13 + o) < 0.3) continue; const u = k - 0.5 + (rand(k * 3 + o) - 0.5) * 0.3, a = angleAt(u), r = radius(u) + o; tufts.push([Math.sin(a) * r, height(u) - 0.02, Math.cos(a) * r, 0.3 + rand(k + o) * 0.3, k + 60]); }
    const pine = mergeGeometries([tinted(new THREE.CylinderGeometry(0.05, 0.075, 0.3, 5).translate(0, 0.15, 0), '#6b4a34'), ...[[0.36, 0.55, 0.42], [0.28, 0.48, 0.72], [0.19, 0.42, 1.0]].map(([r, h, y]) => tinted(new THREE.ConeGeometry(r, h, 7).translate(0, y, 0), '#ffffff'))]);
    const tuft = mergeGeometries([[0, 0.1, 0, 0.17], [0.13, 0.07, 0.05, 0.12], [-0.11, 0.07, -0.06, 0.13]].map(([x, y, z, r]) => tinted(new THREE.IcosahedronGeometry(r, 0).translate(x, y, z), '#ffffff')));
    for (const [list, geo, cols] of [[pines, pine, T.leaf], [tufts, tuft, T === THEMES[2] ? T.grass : T.leaf]]) {
      const m = new THREE.InstancedMesh(geo, lit(), list.length);
      list.forEach(([x, y, z, s, k], i) => { d.position.set(x, y, z); d.rotation.set(0, rand(k) * 6, (rand(k * 2) - 0.5) * 0.12); d.scale.setScalar(s); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, C.set(cols[k % cols.length])); });
      m.computeBoundingSphere();
      G.add(m);
    }
    return G;
  }
  clouds(T) {
    // soft puffs far round it
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    q.addColorStop(0, 'rgba(255,255,255,0.75)'); q.addColorStop(0.55, 'rgba(255,255,255,0.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    const pos = [];
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + rand(i) * 0.3, r = 27 + rand(i * 3) * 16, y = 6 + rand(i * 7) * 9; for (let k = 0; k < 7; k++) pos.push(Math.sin(a + (k - 3) * 0.036) * r, y + Math.sin(k / 6 * Math.PI) * 1.1 + rand(i * 9 + k) * 0.5, Math.cos(a + (k - 3) * 0.036) * r); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 8.5, color: T.cloud, transparent: true, depthWrite: false, opacity: T === THEMES[1] ? 0.4 : 0.8, fog: false }));
    m.renderOrder = -5;
    this.cloudObj = m;
    return m;
  }
  steps(T, R) {
    const d = this.dummy, geo = new THREE.CylinderGeometry(0.64, 0.74, 0.3, 14, 1).toNonIndexed(); geo.computeVertexNormals();
    this.stones = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), STEPS);
    // the days' numbers, painted on the stones (one picture, one mesh)
    const cv = document.createElement('canvas'), S = 96; cv.width = S * 7; cv.height = S * 4;
    const g = cv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
    const pos = [], uv = [], v = new THREE.Vector3();
    for (let k = 1; k <= STEPS; k++) {
      placeOf(k, v);
      const big = k % 7 === 0, s = k === STEPS ? 1.7 : big ? 1.24 : 1, c = (k - 1) % 7, r = Math.floor((k - 1) / 7), a = angleAt(k - 1);
      d.position.set(v.x, v.y - 0.15, v.z); d.rotation.set(0, a, 0); d.scale.set(s, 1, s); d.updateMatrix(); this.stones.setMatrixAt(k - 1, d.matrix); this.stones.setColorAt(k - 1, C.set(T.stone));
      g.save(); g.translate((c + 0.5) * S, (r + 0.5) * S);
      g.strokeStyle = big ? '#ffcf3f' : 'rgba(255,255,255,0.75)'; g.lineWidth = big ? 7 : 3.5; g.beginPath(); g.arc(0, 0, S * 0.43, 0, TAU); g.stroke();
      g.font = `900 ${S * 0.48}px "Exo 2", system-ui, sans-serif`; g.lineWidth = 7; g.strokeStyle = 'rgba(30,24,40,0.55)'; g.strokeText(k, 0, 3); g.fillStyle = big ? '#ffe07a' : '#ffffff'; g.fillText(k, 0, 3); g.restore();
      // (it reads from outside, where the camera is)
      const h = 0.6 * s, sx = Math.sin(a), cz = Math.cos(a), at = (x, y) => [v.x + cz * x * h - sx * y * h, v.y + 0.006, v.z - sx * x * h - cz * y * h], q = [at(-1, 1), at(-1, -1), at(1, -1), at(1, 1)], U = [[c / 7, 1 - r / 4], [c / 7, 1 - (r + 1) / 4], [(c + 1) / 7, 1 - (r + 1) / 4], [(c + 1) / 7, 1 - r / 4]];
      for (const j of [0, 1, 2, 0, 2, 3]) { pos.push(...q[j]); uv.push(...U[j]); }
    }
    this.stones.computeBoundingSphere();
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ng.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    this.nums = new THREE.Mesh(ng, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    this.nums.renderOrder = 1;
    // a ring of light round today's
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.9, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5fe0ff', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    this.ring.renderOrder = 2;
    R.add(this.stones, this.nums, this.ring);
  }
  gifts(T, R) {
    const all = { pts: [], help: [], look: [] };
    this.goods = [];
    for (let k = 1; k <= STEPS; k++) {
      const g = giftAt(this.m * STEPS + k), kind = g.kind === 'pts' && g.big ? 'look' : g.kind, o = { k, g, kind, i: all[kind].length, p: placeOf(k), s: k === STEPS ? 1.95 : k % 7 === 0 ? 1.45 : 1.3 };
      all[kind].push(o); this.goods.push(o);
    }
    // a gold star coin; a capsule in the helper's colour; a box with a ribbon
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 0.055 : 0.125; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const st = (z, y) => new THREE.ShapeGeometry(star).rotateY(y).translate(0, 0, z);
    const coin = mergeGeometries([tinted(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 22).rotateX(Math.PI / 2), '#f2ae1c'), tinted(new THREE.TorusGeometry(0.21, 0.028, 6, 22), '#ffd45a'), tinted(st(0.03, 0), '#fff3b0'), tinted(st(-0.03, Math.PI), '#fff3b0')]);
    const cap = mergeGeometries([tinted(new THREE.SphereGeometry(0.2, 18, 12), '#ffffff'), tinted(new THREE.TorusGeometry(0.25, 0.022, 6, 26).rotateX(Math.PI / 2.3), '#ffffff')]);
    const rib = '#ffd23f', box = mergeGeometries([
      tinted(new THREE.BoxGeometry(0.42, 0.3, 0.42).translate(0, -0.03, 0), '#ffffff'), tinted(new THREE.BoxGeometry(0.47, 0.1, 0.47).translate(0, 0.16, 0), '#f4f4f4'),
      tinted(new THREE.BoxGeometry(0.09, 0.41, 0.48).translate(0, 0.015, 0), rib), tinted(new THREE.BoxGeometry(0.48, 0.41, 0.09).translate(0, 0.015, 0), rib),
      ...[1, -1].map((s) => tinted(new THREE.TorusGeometry(0.07, 0.026, 6, 12).scale(1.25, 0.8, 1).rotateZ(s * 0.55).translate(s * 0.08, 0.27, 0), rib)), tinted(new THREE.SphereGeometry(0.04, 8, 6).translate(0, 0.235, 0), rib),
    ]);
    const boxes = ['#ff5b8f', '#4f8dff', '#35c98a', '#9a5bff'];
    this.sets = [['pts', coin, 0.35, 0.55, () => '#ffffff'], ['help', cap, 0.25, 0.35, (o) => POWER[o.g.help].color], ['look', box, 0.7, 0.18, (o) => boxes[(o.k / 7 - 1) % 4]]].map(([id, geo, rough, em, color]) => {
      const list = all[id], mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: id === 'pts' ? 0.35 : 0, emissive: '#ffffff', emissiveIntensity: 0 });
      // (a little light of their own, in their own colour)
      mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor.rgb * ${em.toFixed(2)};`); };
      mat.customProgramCacheKey = () => 'gift' + id;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((o, i) => { o.mesh = mesh; mesh.setColorAt(i, C.set(color(o))); });
      mesh.frustumCulled = false;
      R.add(mesh);
      return mesh;
    });
  }

  // ------------------------------------------------------------ the hero
  /** hero, look: who stands there, in their own looks */
  dress(hero, look) {
    const v = this.view;
    if (!v) this.view = new PlayerView(this.scene, { lights: false, blob: true, hero });
    else if (v.heroId !== hero) v.setHero(hero);
    const w = this.view;
    w.showGuide = false; w.guide.visible = w.targetRing.visible = false;
    wearOutfit(w, look.outfit); wearHat(w, look.hat); wearBack(w, look.back);
    this.pet.set(look.pet);
    this.tall = w.rig.quad ? 0.62 : 1.75;
  }
  /** show mountain m with the hero on step `from`; it will go up to step `to` */
  start(m, from, to, still = false) {
    this.build(m);
    this.at = clamp(from, 0, STEPS); this.focus = Math.max(1, from); this.eye = null; this.far = still ? 0 : 1; this.wait = still ? 0 : 1.15;
    this.queue = []; for (let k = from + 1; k <= to; k++) this.queue.push(k);
    if (this.view.cheer >= 0) this.view.stopCheer();
    this.hop = null; this.drag = 0; this.idle = 9; this.face = null;
    this.goods.forEach((o) => { o.pop = o.k <= from ? 1 : 0; });
    this.paint();
  }
  /** the stones: gone up, still to come */
  paint() {
    for (let k = 1; k <= STEPS; k++) this.stones.setColorAt(k - 1, k === STEPS ? C.set('#ffc93f') : k <= this.at ? C.set('#ffd98a') : C.set(this.T.stone));
    this.stones.instanceColor.needsUpdate = true;
  }
  /** look along the way (steps, from a drag of the finger) */
  look(d) { this.focus = clamp(this.focus + d, 1, STEPS); this.drag = 1; this.idle = 0; this.far = 0; this.wait = Math.min(this.wait, 0.1); }
  /** nothing left to show: the hero is on today's step */
  get arrived() { return !this.hop && !this.queue.length && !(this.wait > 0); }
  get looking() { return this.idle < 5 ? Math.round(this.focus) : 0; }

  /** free: the part of the screen the panel leaves free { cx, cy, w, h } (CSS px); on(k): the hero landed on step k */
  update(dt, W, H, free, on) {
    this.t += dt;
    const t = this.t, v = this.view, cam = this.cam, p = V, hold = this.wait > 0;
    if (hold) this.wait -= dt;
    // the hops, one after another
    if (!this.hop && !hold && this.far < 0.09 && this.queue.length) {
      const k = this.queue.shift();
      this.hop = { a: placeOf(Math.max(1, k - 1)), b: placeOf(k), t: 0, k };
      if (k === 1) { this.hop.a.set(this.hop.b.x + Math.sin(-0.3) * 1.6, 0.32, this.hop.b.z + 1.9); }
      v.onJump();
    }
    let gr = true, vy = 0, sp = 0;
    const h = this.hop, T0 = 0.66;
    if (h) {
      h.t += dt;
      const q = clamp(h.t / T0), up = 0.95;
      p.lerpVectors(h.a, h.b, q); p.y += up * 4 * q * (1 - q);
      vy = (up * 4 * (1 - 2 * q) + h.b.y - h.a.y) / T0; sp = h.a.distanceTo(h.b) / T0; gr = false;
      this.face = Math.atan2(h.b.x - h.a.x, h.b.z - h.a.z);
      if (this.idle >= 5) this.focus = mix(Math.max(1, h.k - 1), h.k, smooth(q));
      if (q >= 1) {
        this.hop = null; this.at = h.k; this.rest = 0; gr = true; vy = 0; sp = 0;
        v.onLand(9); this.paint();
        const o = this.goods[h.k - 1]; o.pop = 0.001;
        landing(this.fx, h.k % 7 === 0 ? 'confetti' : 'gold', p.x, p.y + 0.1, p.z, h.k % 7 === 0 ? 1 : 0.6, this.tall);
        if (h.k === STEPS) v.startCheer('mega');
        on(h.k);
      }
    } else {
      if (this.at < 1) { placeOf(1, p); p.set(p.x + Math.sin(-0.3) * 1.6, 0.32, p.z + 1.9); } else placeOf(this.at, p);
      this.rest = (this.rest || 0) + dt;
      if (this.idle >= 5) this.focus += (Math.max(1, this.at) - this.focus) * (1 - Math.exp(-dt * 4));
    }
    this.idle += dt;
    // it turns to the player when it has arrived
    const toCam = Math.atan2(cam.position.x - p.x, cam.position.z - p.z) + 0.35;
    if (this.face == null) this.face = toCam;
    if (!h && !this.queue.length && this.rest > 0.35) this.face += Math.atan2(Math.sin(toCam - this.face), Math.cos(toCam - this.face)) * (1 - Math.exp(-dt * 5));
    const s = S0; s.x = p.x; s.y = p.y; s.z = p.z; s.facing = this.face; s.vx = Math.sin(this.face) * sp; s.vz = Math.cos(this.face) * sp; s.vy = vy; s.grounded = gr;
    v.update(dt, s, gr ? p.y : p.y - 0.5, t); keepHat(v, t);
    this.pet.update(dt, s, this.tall, { glad: v.cheer >= 0 || (this.rest < 1.6 && this.at > 0 && !h && !hold), fx: this.fx, eye: cam.position });
    this.ring.position.set(p.x, (h ? h.b.y : p.y) + 0.012, p.z); this.ring.visible = !h; this.ring.scale.setScalar((this.at === STEPS ? 1.6 : this.at % 7 === 0 ? 1.24 : 1) * (1 + 0.05 * Math.sin(t * 3)));

    // the gifts float over their steps; the one taken jumps up and is gone
    const d = this.dummy;
    for (const o of this.goods) {
      let k = o.s, y = 0.62 * (o.s > 1.5 ? 0.85 : 1);
      if (o.pop > 0) { if (o.pop < 1) o.pop = Math.min(1, o.pop + dt * 1.15); const q = o.pop; k *= q < 0.45 ? 1 + q * 1.4 : Math.max(0, 1.63 * (1 - (q - 0.45) / 0.55)); y += this.tall * 0.9 * smooth(clamp(q * 2.2)) + q * 0.5; }
      d.position.set(o.p.x, o.p.y + y + Math.sin(t * 2 + o.k) * 0.05, o.p.z); d.rotation.set(0, t * (o.pop > 0 ? 5 : 0.9) + o.k, 0); d.scale.setScalar(Math.max(1e-4, k)); d.updateMatrix();
      o.mesh.setMatrixAt(o.i, d.matrix);
    }
    for (const m of this.sets) m.instanceMatrix.needsUpdate = true;
    // now and then a glint on the prize at the top
    if (this.at < STEPS && Math.random() < dt * 5) { const q = this.goods[STEPS - 1].p; this.fx.emit(q.x + (Math.random() - 0.5) * 0.9, q.y + 0.5 + Math.random() * 0.8, q.z + (Math.random() - 0.5) * 0.9, 0, 0.12, 0, 0.8, 0.14, '#fff2a8', 1); }

    // the camera: from outside, a little behind the climb; at first the whole mountain
    this.far += ((hold ? 1 : 0) - this.far) * (1 - Math.exp(-dt * 2.2));
    const f = this.focus, a = angleAt(f - 1), R = radius(f - 1), foc = placeOf(f, F), tall = H > W, zoom = Math.max(1, (tall ? 1.42 : 1) * Math.min(1.7, 330 / Math.max(150, free.h)), 300 / Math.max(120, free.w)), low = clamp((this.tall < 1 ? 0.45 : 0));
    const rr = R + 5.6 * zoom, an = a - 0.34 * clamp(1 - (f - 26) / 2);
    E.set(Math.sin(an) * rr, foc.y + 2.1 * zoom - low * 0.6, Math.cos(an) * rr);
    A.set(foc.x * 0.96, foc.y + 0.95 - low, foc.z * 0.96);
    if (this.far > 0.001) { const q = smooth(clamp(this.far)), b = a - 0.9 - 0.12 * t, Z = 25 * Math.max(1, (tall ? 1.25 : 1) * 330 / Math.max(150, free.h), 380 / Math.max(120, free.w)); E.lerp(B.set(Math.sin(b) * Z, 9.5, Math.cos(b) * Z), q); A.lerp(B.set(0, 5.7, 0), q); }
    if (!this.eye) { this.eye = E.clone(); this.aim = A.clone(); }
    const kc = 1 - Math.exp(-dt * 7); this.eye.lerp(E, kc); this.aim.lerp(A, kc);
    cam.position.copy(this.eye); cam.lookAt(this.aim);
    if (cam.aspect !== W / H) cam.aspect = W / H;
    cam.setViewOffset(W, H, W / 2 - free.cx, H / 2 - free.cy, W, H);
    cam.updateMatrixWorld();
    // (the light comes over the player's shoulder, wherever they look from)
    const la = Math.atan2(this.eye.x - this.aim.x, this.eye.z - this.aim.z) - 0.75; this.sun.position.set(Math.sin(la) * 8, 8.5, Math.cos(la) * 8);
    this.skyMat.uniforms.t.value = this.seaMat.uniforms.t.value = t;
    this.cloudObj.rotation.y = t * 0.006;
  }
  render(renderer) {
    const tone = renderer.toneMapping, ex = renderer.toneMappingExposure, sh = renderer.shadowMap.enabled;
    renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = false;
    this.fx.setView(this.cam, renderer.domElement.height);
    renderer.render(this.scene, this.cam);
    renderer.toneMapping = tone; renderer.toneMappingExposure = ex; renderer.shadowMap.enabled = sh;
  }
  /** a point of the scene on the screen (CSS px) */
  onScreen(v, W, H) { P.copy(v).project(this.cam); return { x: (P.x * 0.5 + 0.5) * W, y: (0.5 - P.y * 0.5) * H }; }
  dispose() { this.clear(); this.m = -1; this.pet.dispose(); }
}
const V = new THREE.Vector3(), E = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), F = new THREE.Vector3(), P = new THREE.Vector3();
const S0 = { x: 0, y: 0, z: 0, facing: 0, vx: 0, vy: 0, vz: 0, grounded: true, hang: null, hangK: 0, glide: false };
