// The Mountain of Days in 3D: a mountain on an island of its own among the
// clouds, like the islands of the maps (src/menu/): a beach, woods, stone and
// snow, and a road of 28 steps winding up it. A gift waits over every step
// still to come; the player's own hero stands on today's. Three of them, one
// after another: at sunrise, in a starry night, in the snow. The camera keeps
// its place and the mountain turns, so the light and the sky are always right.
// It has a scene of its own; while it is open nothing else is drawn.
import * as THREE from 'three';
import { Kit, M, E, flat, put, group, mover, srand, rnd, cyl, cone, ball, tor, box, rock, disc, plate } from '../menu/kit.js';
import { islandMaterial, makeSky, cloudMaterial, Clouds, drawMenu } from '../menu/air.js';
import { Steps, TOP as STONE } from '../menu/steps.js';
import { base, tree, fir, palm, flag, lamp } from '../menu/islands.js';
import { Member } from '../menu/MenuWorld.js';
import { Sparkles, landing } from '../cosmetics.js';
import { Pet } from '../looks/pets.js';
import { POWER } from '../powerups.js';
import { STEPS, giftAt } from './days.js';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------- the way
const H = 13, R0 = 7.7, GAP = 2.75, IN = 1.05, OUT = 0.66, N = STEPS * 16;   // the mountain's height and its radius at the foot; from step to step; the road's edges, in and out of its line
/** the mountain's radius at a height; the top is flat */
const rad = (y) => R0 * Math.pow(clamp(1 - y / (H + 1.6)), 0.86) + 0.15;
const LAST = STEPS - 1;
const height = (u) => 0.42 + (H - 0.42) * Math.pow(clamp(u / LAST), 0.96);
const PHI = new Float32Array(N + 1);
for (let i = 1; i <= N; i++) PHI[i] = PHI[i - 1] + GAP / 16 / Math.max(2.3, rad(height((i - 0.5) / 16)));
const angleAt = (u) => { const x = clamp(u, 0, STEPS) * 16, i = Math.min(N - 1, Math.floor(x)); return mix(PHI[i], PHI[i + 1], x - i); };
/** the road's heights over an angle: where it passes there, turn by turn */
const passes = (a) => { const out = []; let u = 0; for (let p = ((a % TAU) + TAU) % TAU - TAU; p < PHI[N]; p += TAU) { if (p < PHI[0] - 0.6) continue; while (u < N && PHI[u] < p) u++; out.push(height(u / 16)); } return out; };
/** where step k (1..28) stands (the stone's top); also between two of them */
export function placeOf(k, out = new THREE.Vector3()) {
  const u = clamp(k, 1, STEPS) - 1, a = angleAt(u), y = height(u), q = clamp(u - (LAST - 1));   // (the last one: in the middle of the top)
  const r = mix(rad(y), 0, smooth(q));
  return out.set(Math.sin(a) * r, y + STONE * sizeAt(k) + 0.075, Math.cos(a) * r);
}
const sizeAt = (k) => (k === STEPS ? 1.7 : k % 7 === 0 ? 1.3 : 1);

// ---------------------------------------------------------------- the three looks
const THEMES = [
  { // sunrise
    sky: [[0, '#3a4fb8'], [0.4, '#c77bb0'], [0.7, '#ffab7a'], [1, '#ffe6ae']], glow: { sun: [0.93, 0.36], warm: '#fff0c0', wide: '#ffc08a' }, fog: '#ffb894', hemi: ['#d8caff', '#ffb98a', 1.9], light: ['#ffd9a8', 3.1],
    sand: ['#f2d08e', '#ecc683'], grass: ['#5cb557', '#4fa650', '#68bf5f'], rock: ['#9a8f94', '#8a8088', '#a89da2'], snow: ['#ffffff', '#f1f1f8'], way: '#cb8c50', stone: '#ffffff', fir: '#2f7a55', leaf: '#66b552', sea: ['#2aa3cf', '#59c3de', '#f4fbff'], rim: '#f6e2bd', under: '#8a7b6c', cloud: ['#fff1e8', '#dba7b4'], bands: [0.95, 5.3, 9.5] },
  { // a starry night
    sky: [[0, '#080d33'], [0.42, '#26317c'], [0.72, '#5f4fa6'], [1, '#b184c4']], glow: { sun: [0.9, 0.86], warm: '#f4f1ff', wide: '#6f7fe0' }, fog: '#5d52a2', hemi: ['#a9baff', '#8a76c4', 1.75], light: ['#dbe1ff', 2.3], stars: true, lamps: true,
    sand: ['#a79dc9', '#9c92c0'], grass: ['#2f9287', '#3aa594', '#287b77'], rock: ['#6d73ac', '#5d639b', '#7f86bf'], snow: ['#e6ebff', '#cfd8fb'], way: '#8a6a8f', stone: '#e9e4ff', fir: '#1f6466', leaf: '#3b9d8c', sea: ['#2b55b4', '#4a7fd6', '#dfe8ff'], rim: '#8d83b8', under: '#5a5488', cloud: ['#b3b9f2', '#4b4b93'], bands: [0.95, 5.3, 9.8] },
  { // in the snow
    sky: [[0, '#2478cc'], [0.42, '#6fbeed'], [0.76, '#cbeefc'], [1, '#ffffff']], glow: { sun: [0.92, 0.9], warm: '#fffbe8', wide: '#c4edff' }, fog: '#cbe9f8', hemi: ['#e2f2ff', '#d3e4f6', 1.9], light: ['#fff1d6', 2.4], flakes: true,
    sand: ['#eef5fb', '#e2edf7'], grass: ['#ffffff', '#ebf4fc', '#dfebf7'], rock: ['#8fa6bf', '#7d95ae', '#a3b7ca'], snow: ['#ffffff', '#f0f6fd'], way: '#b98f66', stone: '#ffffff', fir: '#2c6f63', leaf: '#dcebf5', sea: ['#7cc9ea', '#a9e0f4', '#ffffff'], rim: '#ffffff', under: '#7b8ba0', cloud: ['#ffffff', '#b4cfe6'], bands: [0.95, 4.6, 8.2] },
];
const GIFTS = ['#29b9f0', '#ff5fa2', '#8a63d8', '#3ddc84'], DONE = '#ff7a4a', GOLD = '#ffc531';

// ---------------------------------------------------------------- the mountain
/** triangles gathered by their colour, each put on the kit as one shape of plain faces */
class Faces {
  constructor() { this.by = new Map(); }
  tri(a, b, c, col) { let l = this.by.get(col); if (!l) this.by.set(col, l = []); l.push(...a, ...b, ...c); }
  put(o) { for (const [c, p] of this.by) put(o, { p: Float32Array.from(p), n: null, i: null }, flat(c)); }
}
function mountain(o, T) {
  const F = new Faces(), n = 36, m = 27, P = [], pick = (l) => l[Math.floor(rnd(0, l.length - 0.001))];
  for (let j = 0; j <= m; j++) {
    const y = (H * j) / m, row = [];
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) / n) * TAU;
      let r = rad(y) - 0.4 + (j === m ? 0.4 : rnd(-0.34, 0.3));
      // (along the road the stone steps back: nothing sticks into the steps, or into who stands there)
      for (const h of passes(a)) if (y > h - 0.55 && y < h + 2.3) r = Math.min(r, rad(h) - 0.7);
      row.push([Math.sin(a) * r, y, Math.cos(a) * r]);
    }
    P.push(row);
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const at = (q, k) => P[q][((k % n) + n) % n], s = j % 2, A = at(j, i), B = at(j, i + 1), C = at(j + 1, i + s), D = at(j + 1, i + s + 1);
    const face = (a, b, c) => { const y = (a[1] + b[1] + c[1]) / 3 + rnd(-0.45, 0.45), [y1, y2, y3] = T.bands; F.tri(a, b, c, pick(y < y1 ? T.sand : y < y2 ? T.grass : y < y3 ? T.rock : T.snow)); };
    if (s) { face(A, B, C); face(B, D, C); } else { face(A, B, D); face(A, D, C); }
  }
  F.put(o);
  put(o, disc(rad(H), 36), M(T.snow[0], 0.9), 0, H, 0);
}
function road(o, T) {
  const p = [], nn = [], idx = [], K = LAST * 16 - 4;
  for (let i = -8; i <= K; i++) {
    const u = Math.max(0, i) / 16, a = i < 0 ? PHI[0] + (i * GAP) / 16 / R0 : PHI[i], h = i < 0 ? 0.42 + i * 0.03 : height(u), e = clamp((K - i) / 14), R = rad(Math.max(0, h)), s = Math.sin(a), c = Math.cos(a);
    // (up on the top it runs out)
    const y = h - 0.012 * (1 - e), out = R + OUT * mix(0.1, 1, smooth(e)), q = p.length / 3;
    p.push(s * (R - IN), y, c * (R - IN), s * out, y, c * out, s * out, y, c * out, s * (out - 0.05), y - 0.3, c * (out - 0.05), s * (out - 0.05), y - 0.3, c * (out - 0.05), s * (R - IN), y - 0.3, c * (R - IN));
    nn.push(0, 1, 0, 0, 1, 0, s, 0, c, s, 0, c, 0, -1, 0, 0, -1, 0);
    if (i > -8) for (const k of [0, 2, 4]) { const x = q - 6 + k; idx.push(x, x + 1, x + 6, x + 1, x + 7, x + 6); }
  }
  put(o, { p, n: nn, i: idx }, M(T.way, 0.9));
}
function build(T) {
  srand(5);
  const kit = new Kit(30000), o = kit.top, S = group(o, 0, -0.22, 0);
  // its own island: stones hanging under it, a rim, the water, the beach
  base(group(o, 0, -0.12, 0, 0, 4.2), T.sea[0], T.rim, T.under);
  put(S, cyl(12.4, 12.4, 0.3, 96), M(T.sea[0], 0.22), 0, 0.02, 0);
  put(S, cyl(10.7, 10.7, 0.3, 80), M(T.sea[1], 0.3), 0.1, 0.05, 0.1); put(S, cyl(9.55, 9.55, 0.3, 72), M(T.sea[2], 0.8), 0, 0.08, 0);
  put(S, cyl(9.05, 9.3, 0.34, 64), M(T.sand[0], 0.95), 0, 0.12, 0);
  mountain(o, T); road(o, T);
  // woods on the green part, and on the beach, away from the road
  const free = (a, y, tall) => passes(a).every((h) => y > h + 0.85 || y + tall < h - 0.3);
  let left = 62;
  for (let i = 0; i < 260 && left > 0; i++) {
    const y = rnd(0.9, T.bands[1] + 0.6), a = rnd(0, TAU), s = rnd(0.6, 1);
    if (!free(a, y, 1.75 * s)) continue;
    left--;
    const t = group(o, Math.sin(a) * (rad(y) - 0.42), y - 0.22, Math.cos(a) * (rad(y) - 0.42));
    if (i % 3) fir(t, 0, 0, s, T.fir, !!T.flakes); else tree(t, 0, 0, s * 0.95, T.leaf);
  }
  // (a few firs higher up, on the bare stone)
  for (let i = 0, k = 0; i < 60 && k < 7; i++) { const y = rnd(T.bands[1] + 0.8, T.bands[2] + 0.4), a = rnd(0, TAU), s = rnd(0.45, 0.65); if (!free(a, y, 1.75 * s)) continue; k++; fir(group(o, Math.sin(a) * (rad(y) - 0.42), y - 0.2, Math.cos(a) * (rad(y) - 0.42)), 0, 0, s, T.fir, true); }
  // (in front of the first steps, and of the hero who waits before them, nothing tall)
  for (let i = 0; i < 9; i++) {
    const a = 1.4 + i * 0.5, r = rnd(8.45, 8.75), t = group(o, Math.sin(a) * r, 0.05, Math.cos(a) * r);
    if (T.flakes ? i % 2 : i % 3 === 1) put(t, rock(i % 5, 1, 0.16), flat(T.rock[i % 3]), 0, 0.12, 0, 0, i, 0, rnd(0.24, 0.42)); else if (T.flakes) fir(t, 0, 0, rnd(0.7, 0.95), T.fir, true); else palm(t, 0, 0, rnd(0.95, 1.3));
  }
  if (T.flakes) {   // (a snowman waits at the foot of the road)
    const t = group(o, Math.sin(-0.66) * 8.4, 0.1, Math.cos(-0.66) * 8.4, -0.3, 1.1), w = M('#ffffff', 0.95), k = M('#26304a', 0.7);
    put(t, ball(0.46, 18), w, 0, 0.36, 0); put(t, ball(0.33, 16), w, 0, 0.96, 0); put(t, ball(0.24, 16), w, 0, 1.42, 0); put(t, cone(0.05, 0.26, 8), M('#ff8a2b'), 0, 1.42, 0.33, Math.PI / 2);
    for (const s of [-1, 1]) put(t, ball(0.03, 8), k, s * 0.085, 1.49, 0.21); put(t, cyl(0.17, 0.17, 0.2, 16), k, 0, 1.7, 0); put(t, cyl(0.27, 0.27, 0.035, 18), k, 0, 1.61, 0); put(t, tor(0.22, 0.055, 20, 7), M('#ff4d5e', 0.8), 0, 1.2, 0, Math.PI / 2);
  }
  // lamps along the road by night, one between every two steps
  if (T.lamps) for (let k = 0; k < LAST - 1; k += 1.5) { const u = k + 0.5, a = angleAt(u), y = height(u), r = rad(y) + OUT - 0.14; lamp(group(o, Math.sin(a) * r, y - 0.02, Math.cos(a) * r), 0, 0, 0.62, '#ffd98a', '#3a3060'); }
  // the flag at the top
  { const t = angleAt(LAST) + 2.6; flag(o, Math.sin(t) * 1.05, H - 0.02, Math.cos(t) * 1.05, 2.05, '#ff4d3d'); }
  // a little boat that goes round it
  const b = mover(o, 0, 0, 0, (m, t) => { m.rotation.y = t * 0.05; m.position.y = 0.03 * Math.sin(t * 1.3); });
  const q = group(b, Math.sin(2.2) * 11.5, 0.02, Math.cos(2.2) * 11.5, 2.2 + Math.PI / 2);
  put(q, cyl(0.34, 0.2, 0.3, 14), M('#ff5a48', 0.6), 0, 0.08, 0, 0, 0, 0, [0.85, 1, 2]); put(q, cyl(0.355, 0.345, 0.07, 14), M('#fff8ea', 0.6), 0, 0.23, 0, 0, 0, 0, [0.85, 1, 2]); put(q, cyl(0.025, 0.03, 1.35, 7), M('#7a5236'), 0, 0.85, 0.1);
  put(q, plate('sail', [[0, 0], [0.72, 0.06], [0, 1.08]], 0.03), M('#ffffff', 0.8), 0.015, 0.4, 0.06, 0, Math.PI / 2, 0); put(q, plate('jib', [[0, 0], [-0.4, 0.05], [0, 0.8]], 0.03), M('#ffc531', 0.8), 0.015, 0.4, 0.16, 0, Math.PI / 2, 0);
  return kit;
}
/** the gifts: a gold coin with a star, a helper's ball in its ring, a box with a ribbon (white: takes the colour of each one) */
const STAR = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 0.09 : 0.2; return [Math.cos(a) * r, Math.sin(a) * r]; });
const GOODS = {
  pts: (o) => { put(o, cyl(0.33, 0.33, 0.09, 26), M('#ffb81f', 0.35, { glow: 0.3 }), 0, 0, 0, Math.PI / 2); put(o, tor(0.33, 0.05, 28, 8), M('#ffd45a', 0.35, { glow: 0.35 })); put(o, plate('coinstar', STAR, 0.13), M('#fff6c8', 0.4, { glow: 0.45 }), 0, 0, -0.065); },
  help: (o) => { put(o, ball(0.29, 20), M('#ffffff', 0.25, { tint: 1, glow: 0.3 })); put(o, tor(0.4, 0.04, 32, 7), M('#ffffff', 0.4, { glow: 0.25 }), 0, 0, 0, Math.PI / 2.4); },
  look: (o) => {
    const w = M('#ffffff', 0.45, { tint: 1, glow: 0.12 }), g = M('#ffe9a8', 0.4, { glow: 0.12 });
    put(o, box(0.6, 0.48, 0.6, 0.05), w, 0, -0.03, 0); put(o, box(0.67, 0.14, 0.67, 0.03), M('#ffffff', 0.5), 0, 0.23, 0); put(o, box(0.13, 0.55, 0.69, 0.02), g, 0, 0.03, 0); put(o, box(0.69, 0.55, 0.13, 0.02), g, 0, 0.03, 0);
    for (const s of [-1, 1]) put(o, tor(0.11, 0.035, 18, 7), g, s * 0.11, 0.4, 0, 0, 0, -s * 0.5);
  },
};

export class MountainView {
  /** o: { quality, gain: how bright the game's own light is } */
  constructor(o = {}) {
    this.o = o; const lite = this.lite = o.quality === 'low' || o.quality === 'min';
    this.shadows = !lite;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog('#ffffff', 40, 130);
    this.cam = new THREE.PerspectiveCamera(30, 1, 1, 260);
    this.u = { uT: { value: 0 } }; this.mat = islandMaterial(this.u, lite); this.c = new THREE.Color();
    this.t = 0; this.focus = 1; this.at = 1; this.near = 0; this.queue = []; this.hop = null; this.who = null; this.m = -1; this.held = false; this.turn = null;
    this.root = new THREE.Group(); this.scene.add(this.root);   // (it turns; everything on it is in its own measure)
    this.aura = new THREE.Group(); this.root.add(this.aura);     // (what is with the hero, in the hero's measure)
    this.fx = new Sparkles(this.aura, 700); this.pet = new Pet(this.aura);
    this.hemi = new THREE.HemisphereLight(); const l = this.sun = new THREE.DirectionalLight();
    l.position.set(-15, 19, 21); this.scene.add(this.hemi, l, l.target);
    if (this.shadows) {
      l.castShadow = true; l.shadow.mapSize.setScalar(o.quality === 'high' ? 2048 : 1024);
      Object.assign(l.shadow.camera, { left: -13, right: 13, top: 11, bottom: -10, near: 6, far: 52 });
      l.shadow.bias = -0.0005; l.shadow.normalBias = 0.05; l.shadow.radius = 3; l.target.position.set(0, 5.5, 0);
    }
    this.dummy = new THREE.Object3D();
  }

  // ------------------------------------------------------------ building one
  build(m) {
    if (this.m === m) return;
    this.clear();
    const T = this.T = THEMES[m % THEMES.length], R = this.land = new THREE.Group();
    this.m = m;
    this.root.add(R); this.scene.fog.color.set(T.fog);
    this.hemi.color.set(T.hemi[0]); this.hemi.groundColor.set(T.hemi[1]); this.hemi.intensity = T.hemi[2]; this.sun.color.set(T.light[0]); this.sun.intensity = T.light[1];
    this.sky = makeSky(T.sky, T.glow); this.scene.add(this.sky);
    const list = [], cr = (n) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < 24; i++) list.push([-58 + cr(i) * 116, -11.5 + 4.5 * cr(i * 3 + 1), -58 + 36 * cr(i * 5 + 2), 2.6 + 2.6 * cr(i * 7 + 3), cr(i * 11) * TAU, 0.1 + 0.1 * cr(i)]);
    list.push([17, 5.5, -14, 1.7, 1, 0.13], [-19, 9, -20, 2, 2, 0.16], [12, 11.5, -22, 1.6, 4, 0.12], [-14, 3.4, -15, 1.1, 3, 0.1], [15, 2.2, -16, 1.3, 5, 0.12], [30, 12, -34, 2.6, 0.4, 0.15]);
    this.clouds = new Clouds(list, cloudMaterial([1.2, 0.9, 0.7], ...T.cloud), this.lite); this.scene.add(this.clouds.group);
    if (T.stars) {
      const p = []; for (let i = 0; i < 260; i++) p.push((cr(i * 3) - 0.5) * 190, -4 + 62 * cr(i * 5 + 1), -96);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2.1, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false })); this.stars.renderOrder = -9; this.stars.frustumCulled = false; this.scene.add(this.stars);
    }
    const kit = build(T);
    this.movers = [];
    const add = (k, cell, shade) => { const q = new THREE.Mesh(k.shade(cell, 7, shade).geometry(), this.mat); q.castShadow = q.receiveShadow = true; R.add(q); return q; };
    add(kit, 0.26, 0.9);
    for (const v of kit.movers) { const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.copy(v.m); R.add(g); const q = add(v.kit, 0.13, 0.7); g.add(q); q.position.fromArray(v.at); this.movers.push([q, v]); }
    this.steps(R); this.gifts(R);
  }
  clear() {
    if (!this.land) return;
    for (const o of [this.land, this.sky, this.stars, this.clouds.group]) {
      if (!o) continue;
      o.parent.remove(o);
      o.traverse((q) => { if (q.geometry) q.geometry.dispose(); if (q.material && q.material !== this.mat) q.material.dispose(); if (q.isInstancedMesh) q.dispose(); });
    }
    this.land = this.sky = this.stars = null;
  }
  steps(R) {
    const list = []; for (let k = 1; k <= STEPS; k++) list.push({ kind: k === STEPS ? 1 : (k * 2 + (k >> 2)) % 3, color: '#ffffff' });
    this.stones = new Steps(list, this.mat, R);
    const v = new THREE.Vector3();
    for (let k = 1; k <= STEPS; k++) { placeOf(k, v); const s = sizeAt(k); this.stones.set(k - 1, v.x, v.y - STONE * s, v.z, angleAt(k - 1), s); }
    this.stones.done();
    for (const m of this.stones.sets) m.computeBoundingSphere();
  }
  gifts(R) {
    const all = { pts: [], help: [], look: [] };
    this.goods = [];
    for (let k = 1; k <= STEPS; k++) {
      const g = giftAt(this.m * STEPS + k), kind = g.kind === 'pts' && g.big ? 'look' : g.kind, o = { k, g, kind, i: all[kind].length, p: placeOf(k), s: k === STEPS ? 1.75 : k % 7 === 0 ? 1.35 : 1.12, pop: 0 };
      all[kind].push(o); this.goods.push(o);
    }
    this.sets = [];
    for (const id in GOODS) {
      const list = all[id]; if (!list.length) continue;
      const k = new Kit(900); GOODS[id](k.top);
      const mesh = new THREE.InstancedMesh(k.shade(0.09, 4, 0.5).geometry(), this.mat, list.length);
      list.forEach((o, i) => { o.mesh = mesh; mesh.setColorAt(i, this.c.set(id === 'help' ? POWER[o.g.help].color : id === 'look' ? GIFTS[(Math.ceil(o.k / 7) - 1) % 4] : '#ffffff')); });
      mesh.frustumCulled = false; mesh.castShadow = true;
      R.add(mesh); this.sets.push(mesh);
    }
  }
  /** its materials made ready, in the background where the browser can */
  compile(r) { return this.drawn(r, () => r.compileAsync(this.scene, this.cam)); }

  // ------------------------------------------------------------ the hero
  /** hero, look: who stands there, in their own looks */
  dress(hero, look) {
    if (this.who && this.who.id !== hero) { this.who.dispose(); this.who = null; }
    if (!this.who) this.who = new Member(this.root, hero, look, this.shadows, this.lite); else this.who.dress(look);
    this.who.cast(true);
    this.pet.set(look.pet);
    this.size = this.who.quad ? 2.1 / this.who.high : 1.24;
    this.aura.scale.setScalar(this.size);
  }
  /** show mountain m with the hero on step `from`; it goes up to step `to` when it is told to (go) */
  start(m, from, to) {
    this.build(m);
    this.at = clamp(from, 0, STEPS); this.focus = Math.max(1, from); this.turn = null; this.near = 0; this.rest = 9;
    this.queue = []; for (let k = from + 1; k <= to; k++) this.queue.push(k);
    this.held = this.queue.length > 0;
    const v = this.who.view; if (v.cheer >= 0) v.stopCheer();
    this.hop = null; this.idle = 9; this.face = null;
    this.goods.forEach((o) => { o.pop = o.k <= from ? 1 : 0; });
    this.paint();
  }
  /** up to today's step */
  go() { this.held = false; this.idle = 9; }
  /** the stones: gone up, still to come, a gift on every seventh */
  paint() {
    const c = this.c;
    for (let k = 1; k <= STEPS; k++) { const [m, j] = this.stones.at[k - 1]; m.setColorAt(j, c.set(k <= this.at ? DONE : k % 7 === 0 ? GOLD : this.T.stone)); m.instanceColor.needsUpdate = true; }
  }
  /** look along the way (steps, from a drag of the finger) */
  look(d) { this.focus = clamp(this.focus + d, 1, STEPS); this.idle = 0; }
  /** nothing left to show: the hero is on today's step */
  get arrived() { return !this.hop && !this.queue.length; }
  get looking() { return this.idle < 5 ? Math.round(this.focus) : 0; }
  /** a step on this side of the mountain now */
  front(k) { return k === STEPS || Math.cos(angleAt(k - 1) + this.root.rotation.y) > 0.3; }
  /** the step at (px, py) of the screen (0: none) */
  hit(px, py, W, H) {
    let best = 0, bd = 30;
    for (const o of this.goods) { if (!this.front(o.k)) continue; const p = this.onScreen(o.p, W, H, o.k > this.at ? 0.5 : 0), d = Math.hypot(px - p.x, py - p.y); if (d < bd) { bd = d; best = o.k; } }
    return best;
  }

  /** free: the part of the screen the panel leaves free { cx, cy, w, h } (CSS px); on(k): the hero landed on step k */
  update(dt, W, H, free, on) {
    this.t += dt; this.u.uT.value = this.t;
    const t = this.t, who = this.who, v = who.view, cam = this.cam, p = V, size = this.size;
    // the hops, one after another (the mountain comes nearer first)
    if (!this.hop && !this.held && this.queue.length && this.near > 0.86) {
      const k = this.queue.shift();
      this.hop = { a: placeOf(Math.max(1, k - 1)), b: placeOf(k), t: 0, k };
      if (k === 1) this.foot(this.hop.a);
      v.onJump();
    }
    const h = this.hop, T0 = 0.7, o = O; o.vx = o.vy = o.vz = 0; o.grounded = true; o.under = 0;
    if (h) {
      h.t += dt;
      const q = clamp(h.t / T0), up = 1.35, l = 4 * up * q * (1 - q), d = h.a.distanceTo(h.b) / T0;
      p.lerpVectors(h.a, h.b, q); p.y += l;
      this.face = Math.atan2(h.b.x - h.a.x, h.b.z - h.a.z);
      o.vy = (up * 4 * (1 - 2 * q) + h.b.y - h.a.y) / T0; o.vx = Math.sin(this.face) * d; o.vz = Math.cos(this.face) * d; o.grounded = false; o.under = l;
      if (this.idle >= 5) this.focus = mix(Math.max(1, h.k - 1), h.k, smooth(q));
      if (q >= 1) {
        this.hop = null; this.at = h.k; this.rest = 0; o.vx = o.vy = o.vz = 0; o.grounded = true; o.under = 0;
        v.onLand(9); this.paint();
        this.goods[h.k - 1].pop = 0.001;
        landing(this.fx, h.k % 7 === 0 ? 'confetti' : 'gold', p.x / size, p.y / size + 0.1, p.z / size, h.k % 7 === 0 ? 1 : 0.6, who.top);
        if (h.k === STEPS) v.startCheer('mega');
        on(h.k);
      }
    } else {
      if (this.at < 1) this.foot(p); else placeOf(this.at, p);
      this.rest += dt;
      if (this.idle >= 5) this.focus += (Math.max(1, this.at) - this.focus) * (1 - Math.exp(-dt * 4));
    }
    this.idle += dt;

    // the mountain turns: the step looked at comes to the front, the way on to the right of it
    const a = angleAt(this.focus - 1) + 0.16, W0 = this.root.rotation;
    if (this.turn == null) { this.turn = a + 0.55; this.near = 0; }
    this.turn += (a - this.turn) * (1 - Math.exp(-dt * 5)); W0.y = -this.turn;
    // it turns to the player when it has arrived
    const toCam = this.turn + 0.3;
    if (this.face == null) this.face = toCam;
    if (!h && (!this.queue.length || this.held) && this.rest > 0.35) this.face += Math.atan2(Math.sin(toCam - this.face), Math.cos(toCam - this.face)) * (1 - Math.exp(-dt * 5));
    this.hero = (this.hero || new THREE.Vector3()).copy(p);
    who.update(dt, p.x, p.y, p.z, this.face, size, o);

    // the camera: the whole mountain in the free part of the screen; nearer while the hero climbs, or along the way
    const busy = h || (this.queue.length && !this.held) || this.rest < 2.6, want = busy ? 1 : this.idle < 5 ? 0.62 : 0;
    this.near += (want - this.near) * (1 - Math.exp(-dt * (busy ? 3.2 : 2.2)));
    const q = clamp(this.near), foc = placeOf(this.focus, F), tan = Math.tan((cam.fov * Math.PI) / 360), tall = H > W, r = Math.hypot(foc.x, foc.z);
    // (on the first steps, at the shore, a little lower)
    const low = clamp(1 - (this.focus - 1) / 5), hh = mix(17.8 + 1.5 * low, 7.4, q), ww = mix(tall ? 17.4 : 19.4, 7.2, q), d = Math.max((hh * H) / (2 * tan * free.h), (ww * H) / (2 * tan * free.w));
    const ax = 0, ay = mix(7.1 - 0.95 * low, foc.y + 1.15, q), az = mix(0, r * 0.9, q);
    cam.position.set(ax, ay + d * mix(0.085, 0.2, q), az + d); cam.lookAt(ax, ay, az);
    cam.aspect = W / H; cam.setViewOffset(W, H, W / 2 - free.cx, H / 2 - free.cy, W, H); cam.updateMatrixWorld();
    this.root.updateMatrixWorld();

    // what goes with the hero, in the hero's own measure
    EYE.copy(cam.position); this.aura.worldToLocal(EYE);
    this.pet.update(dt, who.s, who.top, { glad: v.cheer >= 0 || (this.rest < 1.6 && this.at > 0 && !h), fx: this.fx, eye: EYE });
    // now and then a glint on the prize at the top; snow
    if (this.at < STEPS && Math.random() < dt * 5) { const g = this.goods[LAST].p; this.fx.emit((g.x + (Math.random() - 0.5) * 1.2) / size, (g.y + 0.4 + Math.random()) / size, (g.z + (Math.random() - 0.5) * 1.2) / size, 0, 0.12, 0, 0.8, 0.16, '#fff3b0'); }
    if (this.T.flakes && Math.random() < dt * 34) { const b = Math.random() * TAU, R = 3 + Math.random() * 8; this.fx.emit((Math.sin(b) * R) / size, (3 + Math.random() * 12) / size, (Math.cos(b) * R) / size, (Math.random() - 0.5) * 0.5, -0.9, (Math.random() - 0.5) * 0.5, 4, 0.1, '#ffffff'); }

    // the gifts float over their steps; the one taken jumps up and is gone
    const x = this.dummy;
    for (const g of this.goods) {
      let k = g.s, y = g.kind === 'look' ? 0.52 * g.s : 0.72;
      if (g.pop > 0) { if (g.pop < 1) g.pop = Math.min(1, g.pop + dt * 1.15); const w = g.pop; k *= w < 0.45 ? 1 + w * 1.4 : Math.max(0, 1.63 * (1 - (w - 0.45) / 0.55)); y += who.high * size * 0.95 * smooth(clamp(w * 2.2)) + w * 0.6; }
      x.position.set(g.p.x, g.p.y + y + Math.sin(t * 2 + g.k) * 0.06, g.p.z); x.rotation.set(0, t * (g.pop > 0 ? 5 : 0.8) + g.k, 0); x.scale.setScalar(Math.max(1e-4, k)); x.updateMatrix();
      g.mesh.setMatrixAt(g.i, x.matrix);
    }
    for (const m of this.sets) m.instanceMatrix.needsUpdate = true;
    for (const [m, k] of this.movers) k.run(m, t);
    this.clouds.update(t, -this.turn * 3.2);
    if (this.stars) this.stars.position.x = -(this.turn - 9) * 1.6;
  }
  /** at the foot of the road, before the first step */
  foot(p) { const a = PHI[0] - 0.36; return p.set(Math.sin(a) * 8.35, 0.07, Math.cos(a) * 8.35); }
  render(r) { this.fx.setView(this.cam, r.domElement.height); this.drawn(r, () => r.render(this.scene, this.cam)); }
  drawn(r, run) { return drawMenu(r, this.shadows, 0.92 * (this.o.gain || 1), run); }
  /** how many CSS px one unit is at a point of it */
  px(v, H) { P.copy(v).applyMatrix4(this.root.matrixWorld); return H / (2 * Math.tan((this.cam.fov * Math.PI) / 360) * Math.max(1, this.cam.position.distanceTo(P))); }
  /** a point of the mountain (up: over it) on the screen (CSS px) */
  onScreen(v, W, H, up = 0) { P.copy(v); P.y += up; P.applyMatrix4(this.root.matrixWorld).project(this.cam); return { x: (P.x * 0.5 + 0.5) * W, y: (0.5 - P.y * 0.5) * H }; }
  dispose() { this.clear(); this.m = -1; this.pet.dispose(); if (this.who) { this.who.dispose(); this.who = null; } this.mat.dispose(); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
}
const V = new THREE.Vector3(), F = new THREE.Vector3(), P = new THREE.Vector3(), EYE = new THREE.Vector3(), O = { vx: 0, vy: 0, vz: 0, grounded: true, under: 0, glide: false };
