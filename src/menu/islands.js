// The little worlds of the menu: one floating island for each map, with what
// is best known of it on top. (Built of plain shapes: kit.js.)
// ISLES[map](o, neon): puts the island on the node o; it is about 6 across,
// its ground at y = 0, its front towards +z, where the hero stands (free: STAND).
import * as THREE from 'three';
import { M, E, flat, put, group, mover, swarm, box, cyl, cone, ball, dome, tor, disc, rock, plate, shape, rnd, srand } from './kit.js';

const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;
/** where the hero stands on an island */
export const STAND = [0.55, 0, 2.3];
/** the maps in the menu's order, one island each */
export const ORDER = ['tower', 'city', 'river', 'sky', 'house', 'volcano', 'jungle', 'town', 'station', 'fair', 'book', 'market', 'peak', 'gym'];

// ------------------------------------------------------------ what they share
const ground = (R, n = 40, r = 9) => shape(`g${R}`, () => { const g = new THREE.RingGeometry(0.001, R, n, r).rotateX(-PI / 2); return g; });
/** the island itself: the ground, its rim, stones hanging under it */
export function base(o, top, side, under = '#8a7b6c', R = 3) {
  put(o, ground(R), M(top, 0.85)); put(o, tor(R - 0.02, 0.1, 56, 8), M(side, 0.7), 0, -0.05, 0, PI / 2);
  put(o, cyl(R * 1.0, R * 0.86, 0.75, 44, true), M(side, 0.8), 0, -0.45, 0);
  const n = 20, m = flat(under), m2 = flat(new THREE.Color(under).multiplyScalar(0.86));
  for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.4) / n) * R * 0.74, h = (1 - q / R) * 2.9 + rnd(0.3, 0.85), s = rnd(0.62, 0.98); const v = s * h * 0.72; put(o, rock(i % 5, 1, 0.17), i % 3 ? m : m2, cos(a) * q, -0.16 - v * 1.17, sin(a) * q, 0, rnd(0, 6), 0, [s, v, s]); }
}
export const tree = (o, x, z, s = 1, c = '#4fae52', y = 0) => { const t = group(o, x, y, z, rnd(0, 6), s); put(t, cyl(0.07, 0.11, 0.55, 7), M('#7a5236', 0.9), 0, 0.26, 0); put(t, rock(0, 1, 0.1), flat(c), 0, 0.86, 0, 0, 0, 0, 0.45); put(t, rock(1, 1, 0.1), flat(c), 0.27, 0.64, 0.1, 0, 0, 0, 0.29); put(t, rock(2, 1, 0.1), flat(c), -0.22, 0.68, -0.12, 0, 0, 0, 0.26); };
export const fir = (o, x, z, s = 1, c = '#2f7f55', snow = false, y = 0) => { const t = group(o, x, y, z, rnd(0, 6), s); put(t, cyl(0.06, 0.09, 0.4, 7), M('#6b4a34', 0.9), 0, 0.2, 0); [0.5, 0.4, 0.27].forEach((R, i) => put(t, cone(R, 0.62, 9), flat(c), 0, 0.55 + i * 0.33, 0)); if (snow) put(t, cone(0.16, 0.3, 9), flat('#ffffff'), 0, 1.44, 0); };
export const palm = (o, x, z, s = 1, y = 0) => { const t = group(o, x, y, z, rnd(0, 6), s); for (let i = 0; i < 4; i++) put(t, cyl(0.075 - i * 0.008, 0.09 - i * 0.008, 0.42, 7), M('#a8764a', 0.9), i * i * 0.022, 0.2 + i * 0.38, 0, 0, 0, -0.06 * i); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, l = group(t, 0.22, 1.6, 0, a); put(l, box(0.62, 0.035, 0.2, 0.017), M('#3fae5a', 0.75), 0.3, 0.05, 0, 0, 0, -0.1); put(l, box(0.5, 0.035, 0.15, 0.017), M('#37a052', 0.75), 0.8, -0.1, 0, 0, 0, -0.62); } };
const flagCloth = plate('flag', [[0, 0], [0.72, 0.2], [0, 0.46]], 0.03);
export const flag = (o, x, y, z, h = 1.6, c = '#ff4d3d') => { put(o, cyl(0.035, 0.035, h, 8), M('#f6f2ea', 0.4), x, y + h / 2, z); put(o, ball(0.075, 10), M('#ffc531', 0.3, { metal: 0.6 }), x, y + h + 0.04, z); const f = mover(o, x, y + h - 0.5, z, (m, t) => { m.rotation.y = 0.22 * sin(t * 2.3); m.scale.y = 1 + 0.06 * sin(t * 3.1); }); put(f, flagCloth, M(c, 0.7), 0.03, 0, -0.015); };
/** a round of stripes (a tent, a balloon) */
const wedge = (r1, r2, h, n) => shape(`w${r1}|${r2}|${h}|${n}`, () => new THREE.CylinderGeometry(r1, r2, h, 2, 1, true, 0, TAU / n));
const stripes = (o, r1, r2, h, n, a, b, x = 0, y = 0, z = 0) => { for (let i = 0; i < n; i++) put(o, wedge(r1, r2, h, n), M(i % 2 ? a : b, 0.7, { two: true }), x, y, z, 0, i / n * TAU); };
export const lamp = (o, x, z, h = 1.4, c = '#ffdf9a', post = '#2c2350') => { put(o, cyl(0.03, 0.045, h, 7), M(post), x, h / 2, z); put(o, cyl(0.1, 0.12, 0.08, 9), M(post), x, 0.04, z); put(o, ball(0.13, 12), E(c, 1.1), x, h + 0.08, z); };
/** where water falls over the island's edge */
const fall = (o, x, z, a, w, h, c = '#7fdcff') => { const g = group(o, x, 0, z, a), n = 7, u = w / n; put(g, cyl(0.15, 0.15, w, 12), M(c, 0.2, { glow: 0.12 }), 0, -0.1, 0, 0, 0, PI / 2); for (let i = 0; i < n; i++) { const L = h * (0.9 + 0.1 * sin(i * 2.4 + 1)); put(g, box(u + 0.01, L, 0.1, 0.03), M(i % 3 === 1 ? '#e4f8ff' : i % 3 ? '#8fdcfb' : c, 0.25, { glow: 0.12 }), -w / 2 + (i + 0.5) * u, -L / 2 - 0.08, 0.1 + 0.025 * (i % 2)); } for (let i = 0; i < 6; i++) put(g, ball(0.17, 9), M('#ffffff', 1, { glow: 0.2 }), (i / 5 - 0.5) * w * 1.1, -h + 0.02 + 0.06 * (i % 2), 0.12 + 0.1 * (i % 2)); };

const NEON = ['#29f6ff', '#ff2bd6', '#ffd23f', '#7a5cff'];
const CC = ['#ff4d5e', '#29c5ff', '#ffc531', '#3ddc84', '#ff8a2b', '#b56bff'];

export const ISLES = {
  // the Tower: a tall stone tower, the steps going up round it
  tower(o, neon) {
    if (neon) base(o, '#231856', '#3a2684', '#463a86'); else { base(o, '#79c55f', '#5aa64a'); put(o, cyl(1.7, 1.85, 0.12, 40), M('#d9c7a2', 0.9), 0, 0.05, -0.5); }
    const w = group(o, 0, 0, -0.5), stone = neon ? '#2a1d5c' : '#efe0c0', band = neon ? '#3a2a7c' : '#d3b98a';
    for (let k = 0; k < 5; k++) { const r = 0.98 - k * 0.1, y = k * 0.88; put(w, cyl(r - 0.05, r, 0.88, 14), flat(k % 2 ? stone : band), 0, y + 0.44, 0); put(w, tor(r - 0.01, 0.06, 28, 6), neon ? E(NEON[k % 4], 1.2) : M('#fff6e2', 0.6), 0, y + 0.88, 0, PI / 2); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + k * 0.5; put(w, box(0.2, 0.36, 0.06, 0.03), neon ? E(NEON[(i + k) % 4], 1.1) : M('#5a6f9a', 0.3), sin(a) * (r - 0.03), y + 0.46, cos(a) * (r - 0.03), 0, a); } }
    put(w, cyl(0.78, 0.55, 0.22, 24), M(neon ? '#3a2a7c' : '#fff6e2', 0.6), 0, 4.5, 0); put(w, cone(0.62, 0.95, 14), neon ? flat('#ff2bd6') : flat('#e0533f'), 0, 5.08, 0); if (neon) put(w, tor(0.74, 0.05, 28, 6), E('#29f6ff', 1.4), 0, 4.6, 0, PI / 2);
    flag(w, 0, 5.45, 0, 0.8, neon ? '#29f6ff' : '#ffc531');
    const cols = neon ? NEON : ['#ff7a2b', '#ffc531', '#29b9f0', '#3ddc84', '#ff5fa2'];
    for (let i = 0; i < 17; i++) { const a = 0.9 + i * 0.62, y = 0.32 + i * 0.25, r = 1.62 - i * 0.026, g = group(w, sin(a) * r, y, cos(a) * r, a); if (i % 3 === 1) { put(g, cyl(0.32, 0.27, 0.13, 18), M(neon ? '#241a4c' : '#fff8ea', 0.6)); put(g, cyl(0.26, 0.26, 0.05, 18), neon ? E(cols[i % 4], 1.1) : M(cols[i % 5], 0.5), 0, 0.075, 0); } else { put(g, box(0.62, 0.13, 0.46, 0.04), M(neon ? '#241a4c' : '#fff8ea', 0.6)); put(g, box(0.5, 0.05, 0.34, 0.02), neon ? E(cols[i % 4], 1.1) : M(cols[i % 5], 0.5), 0, 0.075, 0); } }
    if (neon) { for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3; put(o, box(0.03, 0.025, 2.0, 0.01), E(i % 2 ? '#29f6ff' : '#ff2bd6', 0.9), sin(a) * 1.9, 0.015, cos(a) * 1.9, 0, a); } put(o, tor(2.86, 0.035, 60, 5), E('#29f6ff', 1.2), 0, 0.06, 0, PI / 2); for (const [x, z, h] of [[-2.0, -1.3, 1.5], [2.1, -1.2, 1.1], [-2.2, 0.5, 0.7]]) { put(o, box(0.5, h, 0.5, 0.03), M('#241a4c', 0.5), x, h / 2, z); put(o, box(0.52, 0.05, 0.52, 0.02), E(rnd() > 0.5 ? '#ff2bd6' : '#29f6ff', 1.2), x, h, z); } }
    else { for (const [x, z, s] of [[-2.2, 0.2, 0.95], [-1.9, 1.25, 0.7], [2.25, -0.6, 0.95], [2.35, 0.55, 0.7], [-1.2, -2.3, 0.8]]) tree(o, x, z, s); for (const [x, z] of [[-1.2, 1.7], [1.75, 1.5], [-0.4, 2.3]]) { put(o, rock(x > 0 ? 1 : 3, 1), flat('#c9c2b4'), x, 0.08, z, 0, 1, 0, [0.22, 0.17, 0.2]); } }
  },
  // the City: a park by the street, a crane at work, towers with the way over their roofs
  city(o, neon) {
    base(o, neon ? '#241c48' : '#9aa3ae', neon ? '#3a2a78' : '#7c8794', neon ? '#443a7a' : '#7e8696');
    const street = neon ? '#0f0c20' : '#5c6470'; put(o, box(6 - 0.55, 0.03, 0.9, 0.01), M(street, 0.9), 0, 0.012, 1.0); for (let i = -4; i <= 4; i++) put(o, box(0.3, 0.012, 0.06, 0.004), neon ? E('#ff2bd6', 1) : M('#ffffff'), i * 0.58, 0.035, 1.0);
    const body = neon ? ['#241b4a', '#1c2350', '#30204f'] : ['#f0b27a', '#e9e3d6', '#8fb8d8', '#d98a6a', '#f4d58a'], win = neon ? ['#29f6ff', '#ff2bd6', '#ffd23f'] : ['#ffffff'];
    const tw = (x, z, w, d, h, c, roof) => {
      const g = group(o, x, 0, z); put(g, box(w, h, d, 0.04), M(body[c % body.length], 0.7), 0, h / 2, 0); put(g, box(w + 0.1, 0.1, d + 0.1, 0.03), M(neon ? '#3a2a7c' : '#fffaf0', 0.6), 0, h, 0);
      const ny = Math.floor(h / 0.42), nx = Math.max(2, Math.round(w / 0.32));
      for (let j = 0; j < ny; j++) for (const [face, len] of [[0, w], [1, d]]) { const k = face ? Math.max(2, Math.round(d / 0.32)) : nx; for (let i = 0; i < k; i++) { if (rnd() < (neon ? 0.35 : 0.06)) continue; const u = ((i + 0.5) / k - 0.5) * (len - 0.12), y = 0.28 + j * 0.42; put(g, box(0.16, 0.24, 0.03, 0), neon ? E(win[(i + j) % 3], 0.9) : M('#4c6a92', 0.2, { metal: 0.3 }), face ? w / 2 : u, y, face ? u : d / 2, 0, face ? PI / 2 : 0); } }
      if (roof) roof(g, h);
    };
    const pad = (g, h, c) => { put(g, box(0.62, 0.12, 0.62, 0.04), M(neon ? '#241a4c' : '#fff8ea', 0.6), 0, h + 0.12, 0); put(g, box(0.5, 0.05, 0.5, 0.02), neon ? E(c, 1.2) : M(c, 0.5), 0, h + 0.19, 0); };
    tw(-2.05, -0.35, 0.95, 0.95, 1.7, 0, (g, h) => pad(g, h, '#ff7a2b')); tw(-0.95, -1.15, 1.0, 0.9, 2.6, 1, (g, h) => { put(g, cyl(0.24, 0.24, 0.4, 12), M(neon ? '#ff2bd6' : '#a5623c', 0.7), 0.1, h + 0.32, 0); put(g, cone(0.3, 0.24, 12), M(neon ? '#7a5cff' : '#7e4326', 0.7), 0.1, h + 0.64, 0); });
    tw(0.35, -1.2, 1.15, 1.05, 4.3, 2, (g, h) => { put(g, box(0.75, 0.5, 0.7, 0.03), M(neon ? '#30204f' : '#b9d4e8', 0.5), 0, h + 0.3, 0); put(g, cyl(0.03, 0.07, 1.3, 8), M(neon ? '#29f6ff' : '#e8edf2', 0.4, { metal: 0.5 }), 0, h + 1.15, 0); put(g, ball(0.09, 10), E('#ff4d3d', 1.6), 0, h + 1.84, 0); });
    tw(1.75, -0.75, 1.05, 1.0, 2.9, 3, (g, h) => pad(g, h, '#29b9f0')); tw(-1.6, -2.0, 0.8, 0.8, 1.9, 4 % body.length); tw(1.3, -2.1, 0.9, 0.8, 2.1, 0); tw(2.35, 0.2, 0.6, 0.6, 1.0, 1, (g, h) => pad(g, h, '#3ddc84'));
    // (a bridge from roof to roof, and pads in the air between them)
    [['#ffc531', -1.5, 2.25, -0.1], ['#3ddc84', -0.25, 3.05, -0.25], ['#ff5fa2', 1.15, 3.5, -0.2]].forEach(([c, x, y, z]) => { put(o, cyl(0.3, 0.26, 0.12, 18), M(neon ? '#241a4c' : '#fff8ea', 0.6), x, y, z); put(o, cyl(0.24, 0.24, 0.05, 18), neon ? E(c, 1.2) : M(c, 0.5), x, y + 0.07, z); });
    const car = (c, x, z, d) => { const g = mover(o, x, 0.05, z, (m, t) => { m.position.x = d * ((((t * 0.5 + x) % 4.6) + 4.6) % 4.6 - 2.3); const e = 2.3 - Math.abs(m.position.x); m.scale.setScalar(Math.min(1, Math.max(0.001, e * 3))); }); put(g, box(0.52, 0.16, 0.25, 0.05), M(c, 0.35), 0, 0.13, 0); put(g, box(0.28, 0.13, 0.22, 0.05), M('#33445c', 0.2), -0.02, 0.26, 0); for (const u of [-0.16, 0.16]) for (const v of [-0.12, 0.12]) put(g, cyl(0.055, 0.055, 0.05, 10), M('#22252b'), u, 0.05, v, PI / 2); };
    car('#ffc531', -1.5, 0.78, 1); car('#ff4d5e', 0.7, 1.24, -1);
    put(o, cyl(1, 1, 0.05, 40), M(neon ? '#1f5a48' : '#6cc05a', 0.9), -0.1, 0.02, 2.1, 0, 0, 0, [1.7, 1, 0.6]); put(o, cyl(1, 1, 0.05, 32), neon ? E('#29b9f0', 0.8) : M('#4fb8e8', 0.15), 0.62, 0.045, 2.16, 0, 0, 0, [0.5, 1, 0.27]);
    for (const [x, z, s] of [[-2.35, 1.62, 0.5], [2.35, 1.6, 0.5], [-1.35, 2.1, 0.62], [-0.75, 2.45, 0.44], [-0.55, 1.8, 0.5], [1.32, 2.2, 0.46]]) tree(o, x, z, s, neon ? '#2f8a6a' : '#58b356');
    { const g = group(o, -2.45, 0, -1.2, 0.5), Y = M('#ffb81c', 0.5); put(g, box(0.16, 3.5, 0.16, 0.02), Y, 0, 1.75, 0); put(g, box(2.3, 0.12, 0.14, 0.02), Y, 0.6, 3.4, 0); put(g, box(0.34, 0.3, 0.26, 0.03), M('#5a6470', 0.7), -0.42, 3.22, 0); put(g, box(0.26, 0.28, 0.26, 0.04), M('#ffffff', 0.4), 0.16, 3.2, 0.06); put(g, cyl(0.012, 0.012, 1.0, 4), M('#2a2e36', 0.6), 1.4, 2.88, 0); put(g, box(0.5, 0.14, 0.24, 0.02), neon ? E('#ffd23f', 0.9) : M('#e0533f', 0.6), 1.4, 2.36, 0); }
    if (neon) { put(o, tor(2.86, 0.035, 60, 5), E('#ff2bd6', 1.2), 0, 0.06, 0, PI / 2); put(o, box(0.9, 0.42, 0.06, 0.03), E('#ff2bd6', 0.9), -2.05, 1.1, 0.16); }
  },
  // the River: a cliff with a waterfall, the river over the stones and off the edge
  river(o) {
    base(o, '#7cc861', '#5aa64a', '#86776a');
    const cl = (x, y, z, s, k, c = '#a29a90') => put(o, rock(k, 1, 0.14), flat(c), x, y, z, 0, k * 1.3, 0, s);
    cl(-1.15, 0.8, -1.7, [1.15, 1.7, 0.95], 0); cl(1.2, 0.7, -1.75, [1.2, 1.5, 0.95], 1); cl(0, 0.7, -2.15, [1.35, 1.75, 0.8], 2, '#948b80'); cl(-2.1, 0.3, -0.85, [0.65, 0.8, 0.62], 3); cl(2.15, 0.25, -0.9, [0.65, 0.75, 0.6], 4);
    for (const [x, y, z, s] of [[-1.15, 2.2, -1.7, [1.0, 0.36, 0.85]], [1.2, 1.95, -1.75, [1.05, 0.34, 0.85]]]) put(o, rock(1, 1, 0.1), flat('#66b552'), x, y, z, 0, 1, 0, s);
    const wt = M('#2fb4ea', 0.12, { glow: 0.1 }), lt = M('#d9f6ff', 0.3, { glow: 0.25 });
    put(o, box(0.95, 0.16, 0.9, 0.07), wt, 0, 2.32, -1.7);
    for (let i = 0; i < 5; i++) put(o, box(0.185, 2.25, 0.12, 0.05), i % 2 ? lt : wt, -0.38 + i * 0.19, 1.2, -1.2 + 0.035 * (i % 2));
    // (the river: flat pieces along a bend)
    const P = []; for (let i = 0; i <= 14; i++) { const q = i / 14; P.push([0.0 - 0.95 * sin(q * 3.0), -0.95 + q * 3.95, 0.62 + 0.22 * sin(q * PI)]); }
    put(o, shape('riv', () => { const p = [], ix = []; P.forEach(([x, z, w], i) => { p.push(x - w, 0, z, x, 0, z, x + w, 0, z); if (i) { const a = i * 3; ix.push(a - 3, a, a - 2, a - 2, a, a + 1, a - 2, a + 1, a - 1, a - 1, a + 1, a + 2); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }), wt, 0, 0.03, 0);
    P.forEach(([x, z, w], i) => { if (i % 2 === 0 && i > 0 && i < 14) for (const s of [-1, 1]) put(o, rock((i + s + 5) % 5, 0, 0.2), flat(i % 4 ? '#c9c2b4' : '#a9a197'), x + s * (w + 0.04), 0.05, z, 0, i, 0, [0.17, 0.13, 0.17]); });
    for (let i = 0; i < 9; i++) { const a = i * 0.7 - 0.2; put(o, ball(0.13, 9), M('#ffffff', 0.9, { glow: 0.2 }), cos(a) * 0.5, 0.06, -0.92 + sin(a) * 0.2, 0, 0, 0, [1.2, 0.8, 1]); }
    // (the steps of this map: pads on the water)
    [['#ff7a2b', 2], ['#ffc531', 5], ['#29b9f0', 8], ['#ff5fa2', 11]].forEach(([c, i]) => { const [x, z] = P[i]; put(o, cyl(0.3, 0.26, 0.14, 18), M('#fff8ea', 0.6), x, 0.13, z); put(o, cyl(0.24, 0.24, 0.05, 18), M(c, 0.5), x, 0.21, z); });
    fall(o, P[14][0], P[14][1] + 0.02, 0.02, 1.05, 1.7, '#2fb4ea');
    for (const [x, z, s, k] of [[-2.3, 0.35, 0.95, 0], [-2.0, 1.3, 0.8, 1], [2.35, 0.2, 1.0, 1], [2.0, 1.75, 0.7, 0], [-1.2, -1.75, 0.8, 1], [1.45, -1.85, 0.85, 1], [2.45, -0.1, 0.7, 0], [-2.55, -0.3, 0.8, 1]]) (k ? fir : tree)(o, x, z, s, k ? '#2f8a58' : '#58b356', false, Math.abs(x) < 1.5 && z < -1 ? 2.05 : 0);
    const c = group(o, 1.75, 0, 0.95, -0.5); put(c, cone(0.5, 0.75, 4), flat('#ff9a3d'), 0, 0.37, 0, 0, PI / 4); put(c, box(0.02, 0.4, 0.2, 0.01), M('#7a3d14'), 0, 0.2, 0.32);
  },
  // the Sky: balloons
  sky(o) {
    base(o, '#dff2ff', '#b6dcf5', '#a9bccb');
    for (const [x, z, s] of [[-1.7, -0.9, 1.1], [1.5, -1.3, 1.3], [0, -1.9, 1.2], [2.2, 0.4, 0.8], [-2.3, 0.4, 0.8]]) for (let i = 0; i < 4; i++) put(o, ball(0.5, 14), M('#ffffff', 1, { glow: 0.12 }), x + (i - 1.5) * 0.4 * s, 0.12, z + (i % 2) * 0.22, 0, 0, 0, [s, 0.62 * s, s]);
    const balloon = (x, y, z, R, a, b, f) => {
      const g = mover(o, x, y, z, (m, t) => { m.position.y = y + 0.16 * sin(t * 0.7 + f); m.rotation.z = 0.035 * sin(t * 0.55 + f * 2); m.rotation.y = t * 0.12 + f; }), n = 12;
      for (let i = 0; i < n; i++) put(g, shape(`bal${n}`, () => new THREE.SphereGeometry(1, 3, 14, 0, TAU / n, 0, 2.45)), M(i % 2 ? a : b, 0.5, { two: true }), 0, 0, 0, 0, i / n * TAU, 0, [R, R * 1.12, R]);
      put(g, tor(R * 0.64, 0.045 * R, 20, 6), M(a, 0.6), 0, -R * 0.86, 0, PI / 2); put(g, box(R * 0.5, R * 0.36, R * 0.5, 0.05), M('#a8703c', 0.85), 0, -R * 1.62, 0); put(g, box(R * 0.56, R * 0.07, R * 0.56, 0.02), M('#7a4a24', 0.8), 0, -R * 1.45, 0);
      for (const s of [-1, 1]) for (const q of [-1, 1]) put(g, cyl(0.013, 0.013, R * 0.72, 4), M('#6b4a34'), s * R * 0.32, -R * 1.13, q * R * 0.32, q * 0.27, 0, -s * 0.27);
    };
    balloon(0.1, 3.5, -0.4, 1.42, '#e84a4a', '#fff7ea', 0); balloon(-1.95, 2.2, 0.7, 0.72, '#2b8fe0', '#ffe39a', 1.7); balloon(2.0, 2.55, 0.35, 0.8, '#3bb273', '#fff7ea', 3.4);
    [['#ff7a2b', -0.9, 0.75, 1.5], ['#29b9f0', -0.1, 1.15, 1.2], ['#ffc531', 0.95, 1.3, 1.1]].forEach(([c, x, y, z], i) => { put(o, i % 2 ? box(0.6, 0.13, 0.5, 0.04) : cyl(0.32, 0.27, 0.13, 18), M('#fff8ea', 0.6), x, y, z); put(o, i % 2 ? box(0.48, 0.05, 0.38, 0.02) : cyl(0.26, 0.26, 0.05, 18), M(c, 0.5), x, y + 0.075, z); });
  },
  // the Giant's house: the house, and a cup and a spoon of its owner's in the garden
  house(o) {
    base(o, '#7ecb63', '#5aa64a', '#8a7b6c');
    const h = group(o, -0.35, 0, -0.75, 0.32); put(h, box(3.0, 0.16, 2.3, 0.05), M('#b9a48c', 0.9), 0, 0.08, 0); put(h, box(2.7, 1.75, 2.0, 0.05), M('#fff0d6', 0.8), 0, 1.0, 0);
    put(h, plate('gable', [[-1.35, 0], [1.35, 0], [0, 1.25]], 2.0), M('#fff0d6', 0.8), 0, 1.86, -1.0);
    for (const s of [-1, 1]) { put(h, box(2.02, 0.13, 2.5, 0.04), M('#d9503f', 0.75), s * 0.78, 2.5, 0, 0, 0, -s * 0.747); for (let i = 0; i < 5; i++) put(h, box(0.05, 0.05, 2.52, 0.02), M('#b93e30', 0.8), s * (0.22 + i * 0.3), 3.1 - i * 0.278, 0, 0, 0, -s * 0.747); }
    put(h, box(0.42, 1.2, 0.42, 0.03), M('#b5653f', 0.9), 0.75, 3.0, -0.4); put(h, box(0.54, 0.14, 0.54, 0.03), M('#8f4a2c', 0.9), 0.75, 3.62, -0.4);
    const an = group(h, -0.6, 2.8, -0.2); put(an, cyl(0.025, 0.025, 1.5, 6), M('#59636e', 0.4, { metal: 0.6 }), 0, 0.6, 0); for (let i = 0; i < 4; i++) put(an, cyl(0.016, 0.016, 0.8 - i * 0.13, 5), M('#59636e', 0.4, { metal: 0.6 }), 0, 0.85 + i * 0.15, 0, PI / 2);
    const wn = (x, y, z, a, s = 1) => { const w = group(h, x, y, z, a, s); put(w, box(0.62, 0.72, 0.07, 0.02), M('#ffffff', 0.6)); put(w, box(0.5, 0.6, 0.05, 0.01), E('#ffd98a', 0.75), 0, 0, 0.025); put(w, box(0.04, 0.6, 0.03, 0.01), M('#ffffff'), 0, 0, 0.055); put(w, box(0.5, 0.04, 0.03, 0.01), M('#ffffff'), 0, 0, 0.055); put(w, box(0.74, 0.1, 0.2, 0.03), M('#a8703c', 0.8), 0, -0.42, 0.08); for (let i = 0; i < 4; i++) put(w, ball(0.075, 8), M(CC[i], 0.7), -0.24 + i * 0.16, -0.33, 0.1); };
    wn(-0.8, 1.05, 1.0, 0); wn(0.8, 1.05, 1.0, 0); wn(1.35, 1.05, 0.1, PI / 2); wn(0, 2.35, 1.0, 0, 0.72);
    put(h, box(0.62, 1.1, 0.08, 0.03), M('#3f7fae', 0.6), 0, 0.72, 1.01); put(h, ball(0.05, 8), M('#ffc531', 0.3, { metal: 0.7 }), 0.2, 0.7, 1.07); put(h, box(0.95, 0.1, 0.5, 0.03), M('#b9a48c', 0.9), 0, 0.1, 1.3);
    // (its owner's cup, as high as the door, a sugar cube each side of it, and the spoon)
    const c = group(o, 1.95, 0, 0.75, -0.6); put(c, cyl(0.62, 0.62, 0.05, 28), M('#ffffff', 0.35), 0, 0.04, 0); put(c, cyl(0.5, 0.36, 0.72, 24), M('#2f8fd6', 0.3), 0, 0.42, 0); put(c, tor(0.49, 0.035, 26, 6), M('#ffffff', 0.35), 0, 0.78, 0, PI / 2); put(c, cyl(0.46, 0.46, 0.03, 22), M('#6b3a1c', 0.3), 0, 0.73, 0); put(c, tor(0.21, 0.06, 18, 6), M('#2f8fd6', 0.3), 0.52, 0.45, 0);
    put(o, box(0.34, 0.34, 0.34, 0.04), M('#ffffff', 0.9), 1.2, 0.17, 1.45, 0, 0.5); put(o, box(0.34, 0.34, 0.34, 0.04), M('#ffffff', 0.9), -0.2, 0.17, 1.75, 0, 1.1);
    const sp = group(o, -1.9, 0, 1.15, 0.5); put(sp, box(1.25, 0.05, 0.12, 0.02), M('#dfe5ec', 0.2, { metal: 0.85 }), 0.1, 0.1, 0); put(sp, ball(0.26, 14), M('#dfe5ec', 0.2, { metal: 0.85 }), -0.72, 0.1, 0, 0, 0, 0, [1.3, 0.35, 0.95]);
    tree(o, 2.2, -1.0, 1.15, '#54b257'); tree(o, -2.45, -0.55, 0.9, '#6abf5a'); for (let i = 0; i < 12; i++) { const a = 0.25 + i * 0.235, x = cos(a) * 2.72, z = sin(a) * 2.72; if (Math.abs(x - 0.55) < 0.5) continue; put(o, box(0.1, 0.42, 0.05, 0.02), M('#ffffff', 0.7), x, 0.2, z, 0, -a + PI / 2); }
    put(swarm(o, 3, (m, t, i) => { const q = (t * 0.16 + i / 3) % 1; m.position.set(-0.35 + cos(0.32) * 0.75 - sin(0.32) * 0.4 + q * 0.5, 3.75 + q * 1.5, -0.75 - sin(0.32) * 0.75 - cos(0.32) * 0.4); m.scale.setScalar(Math.max(0.001, 0.32 * sin(Math.min(1, q * 1.05) * PI))); }), rock(0, 1, 0.08), M('#ffffff', 1, { glow: 0.1 }));
  },
  // the Volcano
  volcano(o) {
    base(o, '#6a5048', '#7e564c', '#6d5854');
    put(o, shape('volc', () => { const g = new THREE.CylinderGeometry(0.75, 2.35, 3.3, 15, 6, true), p = g.attributes.position; const k = []; for (let i = 0; i < 7 * 15; i++) k.push(rnd(0.92, 1.09)); for (let i = 0; i < p.count; i++) { const r = Math.floor(i / 16), c = (i % 16) % 15, y = 0.5 - p.getY(i) / 3.3, f = k[r * 15 + c] * (1 - 0.16 * sin(y * PI)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); return g; }), flat('#5c4540'), 0, 1.65, -0.5);
    put(o, cyl(0.72, 0.72, 0.08, 14), E('#ff6a1a', 1.6), 0, 3.1, -0.5); put(o, tor(0.74, 0.13, 15, 5), flat('#3d2c2b'), 0, 3.3, -0.5, PI / 2);
    for (let i = 0; i < 6; i++) { const a = 0.3 + i * 0.52, n = [15, 9, 15, 7, 13, 8][i]; for (let k = 0; k < n; k++) { const q = k / 14, r = 0.74 + 1.44 * Math.pow(q, 1.12), b = a + sin(k * 0.45 + i * 2) * 0.13, w = 1 - 0.35 * k / n + (k === n - 1 ? 0.25 : 0); put(o, ball(0.17, 10), E(['#ff9a2e', '#ff7a1e', '#ff5a12'][Math.min(2, Math.floor(k / n * 3))], 1.25), cos(b) * r, 3.22 - q * 3.12, -0.5 + sin(b) * r, 0, -b, 0.42, [0.42, 1.1, w]); } }
    for (const [x, z, s] of [[1.75, 1.55, 0.42], [-1.75, 1.45, 0.5]]) { put(o, cyl(s, s, 0.04, 18), E('#ff7a1e', 1.4), x, 0.02, z); put(o, tor(s, 0.09, 14, 5), flat('#3d2c2b'), x, 0.02, z, PI / 2); }
    for (const [x, z, k, s] of [[-2.35, 0.4, 0, 0.42], [2.4, 0.4, 1, 0.38], [-0.55, 2.3, 2, 0.24], [2.0, -1.4, 3, 0.55], [-2.1, -1.2, 4, 0.5]]) put(o, rock(k, 1), flat('#463634'), x, s * 0.4, z, 0, k, 0, [s, s, s]);
    palm(o, -2.45, 1.0, 0.72); palm(o, 2.5, 1.05, 0.62);
    [['#ffc531', 1.3, 0.62, 1.05], ['#29b9f0', 1.72, 1.25, 0.15], ['#3ddc84', 1.32, 1.95, -0.2]].forEach(([c, x, y, z]) => { put(o, box(0.52, 0.13, 0.44, 0.04), M('#fff8ea', 0.6), x, y, z, 0, x); put(o, box(0.42, 0.05, 0.34, 0.02), M(c, 0.5), x, y + 0.075, z, 0, x); });
    put(swarm(o, 6, (m, t, i) => { const q = (t * 0.1 + i / 6) % 1; m.position.set(q * q * 1.1, 3.35 + q * 2.6, -0.5 - q * 0.3); m.rotation.y = i + t * 0.2; m.scale.setScalar(Math.max(0.001, (0.26 + q * 0.5) * Math.min(1, q * 7) * Math.min(1, (1 - q) * 4))); }, (i) => (i % 2 ? '#7a686c' : '#8d7a7c')), rock(1, 1, 0.1), M('#ffffff', 1, { tint: 1 }));
    put(swarm(o, 4, (m, t, i) => { const a = i * 1.7 + 0.5, q = (t * 0.55 + i * 0.27) % 1; m.position.set(cos(a) * q * 1.5, 3.2 + 3.2 * q - 4.4 * q * q, -0.5 + sin(a) * q * 1.5); m.scale.setScalar(Math.max(0.001, 0.12 * Math.min(1, (1 - q) * 5))); }), rock(2, 0, 0.15), E('#ffa52e', 2));
  },
  // the Jungle: the lost golden temple
  jungle(o) {
    base(o, '#4fa64c', '#3a8a42', '#7a6a58');
    const g = group(o, 0, 0, -0.75, 0.12), st = ['#cdbb8a', '#bfab78', '#d6c698'], gold = M('#ffc12e', 0.25, { metal: 0.7 });
    for (let k = 0; k < 5; k++) { const w = 3.0 - k * 0.52, y = k * 0.52; put(g, box(w, 0.52, w * 0.86, 0.04), M(st[k % 3], 0.9), 0, y + 0.26, 0); put(g, box(w + 0.08, 0.09, w * 0.86 + 0.08, 0.03), M('#8fae55', 0.95), 0, y + 0.5, 0); if (k < 4) for (const s of [-1, 1]) put(g, box(0.2, 0.2, 0.06, 0.02), M('#8a7748', 0.9), s * (w / 2 - 0.3), y + 0.26, w * 0.43 + 0.01); }
    for (let k = 0; k < 13; k++) put(g, box(0.72, 0.1, 0.2, 0.02), M('#e6d9b0', 0.85), 0, 0.12 + k * 0.196, 1.62 - k * 0.113); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) put(g, box(0.14, 0.3, 0.5, 0.03), M('#bfab78', 0.9), s * 0.46, 0.22 + k * 0.5, 1.55 - k * 0.29);
    put(g, box(1.05, 0.72, 0.85, 0.04), M('#d6c698', 0.9), 0, 2.95, 0); put(g, box(0.4, 0.52, 0.05, 0.02), E('#ffb52e', 0.9), 0, 2.86, 0.43); put(g, box(1.3, 0.16, 1.1, 0.04), gold, 0, 3.38, 0); put(g, cone(0.7, 0.6, 4), gold, 0, 3.75, 0, 0, PI / 4); put(g, ball(0.13, 12), E('#7dff9a', 1.2), 0, 4.12, 0);
    // (great trees, a liana between them with a swing's grip)
    const big = (x, z, h, k) => { const t = group(o, x, 0, z, k); put(t, cyl(0.15, 0.27, h, 9), M('#6b4a30', 0.95), 0, h / 2, 0); for (let i = 0; i < 5; i++) put(t, box(0.1, 0.42, 0.36, 0.04), M('#6b4a30', 0.95), cos(i * 1.26) * 0.24, 0.16, sin(i * 1.26) * 0.24, 0, -i * 1.26 + PI / 2, 0); [[0, 0.12, 0, 0.85], [0.6, -0.12, 0.25, 0.58], [-0.55, -0.08, 0.3, 0.6], [0.05, -0.06, -0.6, 0.6]].forEach(([a, b, c, s], i) => put(t, rock(i, 1, 0.12), flat(i % 2 ? '#3f9a48' : '#358a42'), a, h + b, c, 0, i, 0, [s, s * 0.68, s])); };
    big(-2.15, 0.1, 2.7, 0.3); big(2.2, -0.15, 3.1, 1.4); big(-1.2, -2.3, 2.6, 2.2);
    const L = mover(o, 1.62, 2.75, 0.75, (m, t) => { m.rotation.x = 0.3 * sin(t * 1.25); }); put(L, cyl(0.03, 0.03, 1.9, 6), M('#6f9a3a', 0.9), 0, -0.95, 0); put(L, ball(0.08, 8), M('#8a5a2c', 0.8), 0, -1.9, 0); for (let i = 0; i < 4; i++) put(L, box(0.17, 0.02, 0.09, 0.01), M('#57b34a', 0.8), i % 2 ? 0.08 : -0.08, -0.35 - i * 0.38, 0, 0, i, 0.35);
    for (let i = 0; i < 9; i++) { const a = 0.3 + i * 0.36, x = cos(a) * 2.55, z = sin(a) * 2.55; if (Math.abs(x - 0.55) < 0.62) continue; for (let k = 0; k < 5; k++) put(o, box(0.44, 0.025, 0.11, 0.012), M(i % 2 ? '#58b84c' : '#3f9f4a', 0.8), x + cos(k * 1.26) * 0.16, 0.16, z + sin(k * 1.26) * 0.16, 0, -k * 1.26, 0.55); if (i % 3 === 0) put(o, ball(0.09, 8), M(CC[i % 6], 0.6), x, 0.34, z); }
    // (a parrot)
    const b = mover(o, -0.9, 2.2, 1.0, (m, t) => { m.position.set(-0.9 + 0.7 * cos(t * 0.6), 2.3 + 0.2 * sin(t * 1.3), 1.0 + 0.5 * sin(t * 0.6)); m.rotation.y = -t * 0.6; }); put(b, ball(0.13, 10), M('#ff4338', 0.6), 0, 0, 0, 0, 0, 0, [0.85, 0.85, 1.5]); put(b, ball(0.09, 9), M('#ff4338', 0.6), 0, 0.09, 0.17); put(b, cone(0.045, 0.12, 6), M('#ffd23f', 0.5), 0, 0.07, 0.28, PI / 2); put(b, box(0.5, 0.025, 0.17, 0.012), M('#2b8fe0', 0.6), 0, 0.05, 0); put(b, box(0.08, 0.025, 0.3, 0.012), M('#ffc531', 0.6), 0, 0, -0.28);
  },
  // the Town in the woods, at night
  town(o) {
    base(o, '#3f564b', '#3c5452', '#5a606e');
    const roof = (g, w, d, h, y, c) => { put(g, plate(`gb${w}|${h}`, [[-w / 2, 0], [w / 2, 0], [0, h]], d - 0.1), M('#8a7f78', 0.9), 0, y, -d / 2 + 0.05); const L = Math.hypot(w / 2, h) + 0.14, a = Math.atan2(h, w / 2); for (const s of [-1, 1]) put(g, box(L, 0.08, d + 0.2, 0.03), M(c, 0.85), s * (w / 4 + 0.03), y + h / 2 + 0.03, 0, 0, 0, -s * a); };
    const win = (g, x, y, z, a = 0, on = true) => { put(g, box(0.27, 0.34, 0.04, 0.015), M('#3a332f', 0.8), x, y, z, 0, a); put(g, box(0.19, 0.26, 0.05, 0.01), on ? E('#ffc766', 1.15) : M('#2b3440', 0.3), x, y, z, 0, a); };
    const hs = (x, z, a, w, d, h, c, r, dark) => { const g = group(o, x, 0, z, a); put(g, box(w, h, d, 0.03), M(c, 0.9), 0, h / 2, 0); roof(g, w + 0.06, d, w * 0.5, h, r); win(g, -w * 0.27, h * 0.56, d / 2, 0, !dark); win(g, w * 0.27, h * 0.56, d / 2, 0); win(g, w / 2, h * 0.56, 0, PI / 2, !dark); put(g, box(0.24, 0.46, 0.05, 0.02), M('#5a3a28', 0.8), 0, 0.23, d / 2); put(g, box(0.16, 0.5, 0.16, 0.02), M('#6e4a3c', 0.9), -w * 0.26, h + w * 0.38, -d * 0.2); };
    hs(-1.75, -0.35, 0.45, 1.15, 1.0, 0.95, '#9a8f86', '#5b3b3b'); hs(1.85, -0.3, -0.5, 1.2, 1.0, 1.0, '#7d8c96', '#3f4a5c', true); hs(-1.55, -1.85, 0.2, 1.0, 0.9, 1.15, '#a08a74', '#54403a', true); hs(1.6, -1.8, -0.2, 1.0, 0.9, 1.1, '#8f8a96', '#4b3f55');
    // (the church with its clock)
    const c = group(o, 0.05, 0, -1.45); put(c, box(1.15, 1.45, 1.35, 0.03), M('#b8ad9c', 0.9), 0, 0.72, -0.35); roof(c, 1.2, 1.35, 0.7, 1.44, '#4b3f55'); put(c, box(0.78, 2.7, 0.78, 0.03), M('#c4b9a8', 0.9), 0, 1.35, 0.45); put(c, box(0.92, 0.12, 0.92, 0.03), M('#8f8578', 0.9), 0, 2.72, 0.45); put(c, cone(0.66, 1.5, 4), flat('#4b3f55'), 0, 3.5, 0.45, 0, PI / 4); put(c, box(0.05, 0.42, 0.05, 0.01), M('#ffd98a', 0.4, { metal: 0.6 }), 0, 4.42, 0.45); put(c, box(0.24, 0.05, 0.05, 0.01), M('#ffd98a', 0.4, { metal: 0.6 }), 0, 4.48, 0.45);
    put(c, cyl(0.25, 0.25, 0.06, 22), E('#fff0c4', 1.0), 0, 2.2, 0.85, PI / 2); put(c, box(0.03, 0.18, 0.02, 0.005), M('#2a2430'), 0, 2.28, 0.89); put(c, box(0.13, 0.03, 0.02, 0.005), M('#2a2430'), 0.05, 2.2, 0.89); put(c, box(0.36, 0.66, 0.06, 0.02), M('#5a3a28', 0.8), 0, 0.34, 0.85); win(c, 0, 1.3, 0.85);
    put(o, disc(0.62, 26), M('#4a5550', 0.95), 0.1, 0.012, 0.85); put(o, cyl(0.34, 0.38, 0.3, 14), flat('#7d8088'), 0.05, 0.15, 0.75); put(o, cyl(0.27, 0.27, 0.04, 14), M('#1c2a38', 0.15), 0.05, 0.3, 0.75); for (const s of [-1, 1]) put(o, cyl(0.03, 0.03, 0.75, 6), M('#5a3a28'), 0.05 + s * 0.3, 0.6, 0.75); put(o, cone(0.46, 0.3, 4), flat('#54403a'), 0.05, 1.1, 0.75, 0, PI / 4);
    const bare = (x, z, h, k) => { const t = group(o, x, 0, z, k); put(t, cyl(0.04, 0.09, h, 6), M('#4a3f3c', 0.95), 0, h / 2, 0); for (let i = 0; i < 5; i++) put(t, cyl(0.014, 0.03, 0.6, 5), M('#4a3f3c', 0.95), cos(i * 2.1) * 0.2, h * (0.62 + i * 0.08), sin(i * 2.1) * 0.2, sin(i * 2.1) * 0.8, 0, -cos(i * 2.1) * 0.8); };
    bare(-2.5, 0.75, 1.6, 0); bare(2.55, 0.75, 1.5, 1.2); for (const [x, z, s] of [[-2.55, -0.9, 0.95], [2.6, -0.9, 0.95], [-0.75, -2.65, 1.0], [0.85, -2.65, 0.9]]) fir(o, x, z, s, '#24483e');
    lamp(o, -1.05, 1.2, 1.25, '#ffc766', '#22262e'); lamp(o, 1.75, 1.35, 1.25, '#ffc766', '#22262e');
    for (let i = 0; i < 7; i++) { const a = 0.45 + i * 0.36, x = cos(a) * 2.66, z = sin(a) * 2.66; if (Math.abs(x - 0.55) < 0.55) continue; put(o, box(0.62, 0.05, 0.04, 0.01), M('#5d4c42', 0.9), x, 0.3, z, 0, -a + PI / 2, 0.05 * (i % 3 - 1)); put(o, box(0.07, 0.5, 0.07, 0.02), M('#5d4c42', 0.9), x, 0.25, z, 0.1 * (i % 2), -a + PI / 2, 0); }
    // (the moon over it, and a few stars)
    const mo = mover(o, -1.75, 3.5, -0.9, (m, t) => { m.position.y = 3.5 + 0.06 * sin(t * 0.6); m.rotation.set(0, 0.25 * sin(t * 0.4), 0.35); }), C = []; for (let i = 0; i <= 14; i++) { const a = -2.1 + i * 0.3; C.push([-cos(a) * 0.6, sin(a) * 0.6]); } for (let i = 13; i > 0; i--) { const a = -2.1 + i * 0.3, k = C[i]; C.push([k[0] + 0.42 * Math.pow(Math.max(0, cos(a * 0.72)), 1), k[1] * 0.93]); }
    put(mo, plate('moon', C, 0.16), E('#ffe9a8', 0.95), 0, 0, -0.08);
    [[-0.75, 3.95, -1.2, 0.13], [1.35, 3.75, -1.0, 0.16], [2.1, 2.95, -0.9, 0.11], [-2.6, 2.7, -0.7, 0.1]].forEach(([x, y, z, q], i) => { const P = []; for (let k = 0; k < 10; k++) { const a = PI / 2 + k * PI / 5, e = k % 2 ? 0.45 : 1; P.push([cos(a) * e, sin(a) * e]); } const g = mover(o, x, y, z, (m, t) => { m.rotation.z = 0.25 * sin(t * 0.7 + i * 2); m.scale.setScalar(q * (1 + 0.12 * sin(t * 1.9 + i))); }); put(g, plate('star', P, 0.3), E('#fff0c4', 1.0), 0, 0, -0.15); });
  },
  // the Space station
  station(o) {
    base(o, '#c9ced8', '#aeb6c4', '#7e8696');
    for (const [x, z, s] of [[1.75, 1.35, 0.45], [-1.95, 0.9, 0.38], [-0.5, 2.2, 0.26], [-0.7, -2.1, 0.45]]) { put(o, tor(s, 0.1, 22, 6), M('#dfe3ea', 0.95), x, 0.01, z, PI / 2); put(o, disc(s, 20), M('#a2aabb', 0.95), x, 0.012, z); }
    const wh = M('#f5f7fb', 0.35), or = M('#ff7a2b', 0.45), gr = M('#d8dee8', 0.4), H = PI / 2;
    const s = mover(o, 0.05, 2.15, -0.45, (m, t) => { m.position.y = 2.15 + 0.06 * sin(t * 0.8); m.rotation.set(0.06 * sin(t * 0.5), 0.5, 0.14); });
    put(s, cyl(0.52, 0.52, 2.5, 28), wh, 0, 0, 0, 0, 0, H); for (const x of [-1.0, -0.35, 0.35, 1.0]) put(s, tor(0.53, 0.06, 28, 6), or, x, 0, 0, 0, H); put(s, cyl(0.36, 0.52, 0.35, 28), gr, 1.42, 0, 0, 0, 0, -H); put(s, ball(0.4, 18), M('#7fdcff', 0.1, { glow: 0.25 }), 1.55, 0, 0); put(s, cyl(0.52, 0.3, 0.4, 28), gr, -1.44, 0, 0, 0, 0, -H);
    for (const z of [-1, 1]) { put(s, cyl(0.06, 0.06, 0.9, 8), M('#aab3c2', 0.4), 0, 0, z * 0.85, H); const p = group(s, 0, 0, z * 2.05, 0, 1, 0.35 * z); put(p, box(1.15, 0.06, 1.9, 0.02), M('#1f49b8', 0.25, { metal: 0.4 })); for (let i = -2; i <= 2; i++) put(p, box(1.17, 0.08, 0.035, 0.005), M('#dfe7ff', 0.4), 0, 0, i * 0.46); put(p, box(0.035, 0.08, 1.9, 0.005), M('#dfe7ff', 0.4)); }
    for (let i = 0; i < 4; i++) put(s, cyl(0.13, 0.13, 0.06, 16), E('#8fe8ff', 1.0), -0.68 + i * 0.45, 0.1, 0.51, H);
    put(o, cyl(0.1, 0.34, 1.6, 10), M('#8d97a8', 0.5), 0.05, 0.8, -0.45);
    // (the dish, the rocket, a flag, the planet)
    const d = mover(o, 1.95, 0, -0.95, (m, t) => { m.rotation.y = 0.5 * sin(t * 0.3); }); put(d, cyl(0.05, 0.1, 0.8, 8), wh, 0, 0.4, 0); put(d, dome(0.58, 22, 1.1), M('#f5f7fb', 0.4, { two: true }), 0, 1.32, 0.25, PI + 0.75, 0, 0); put(d, cyl(0.02, 0.02, 0.5, 5), or, 0, 1.05, 0.28, 0.75);
    const rk = group(o, -1.95, 0, -0.75, 0.3, 0.92); put(rk, cyl(0.3, 0.34, 1.15, 18), wh, 0, 0.95, 0); put(rk, shape('nose', () => new THREE.LatheGeometry([[0.3, 0], [0.27, 0.22], [0.17, 0.48], [0.02, 0.68]].map(([x, y]) => new THREE.Vector2(x, y)), 18)), M('#ff4d3d', 0.45), 0, 1.52, 0); put(rk, tor(0.31, 0.035, 20, 5), or, 0, 1.45, 0, H); put(rk, cyl(0.13, 0.13, 0.05, 16), E('#8fe8ff', 0.8), 0, 1.12, 0.31, H); put(rk, tor(0.14, 0.03, 16, 5), gr, 0, 1.12, 0.32); for (let i = 0; i < 3; i++) put(rk, plate('fin', [[0, 0], [0.32, -0.42], [0.32, -0.12], [0, 0.42]], 0.06), M('#ff4d3d', 0.45), cos(i * 2.094 + 0.5) * 0.3, 0.56, -sin(i * 2.094 + 0.5) * 0.3, 0, i * 2.094 + 0.5); put(rk, cyl(0.18, 0.24, 0.2, 14), M('#59636e', 0.4, { metal: 0.6 }), 0, 0.3, 0);
    flag(o, -1.15, 0, 1.5, 1.1, '#29b9f0');
    const pl = mover(o, -1.5, 3.95, -1.5, (m, t) => { m.rotation.y = t * 0.25; m.position.y = 3.95 + 0.07 * sin(t * 0.6); }); put(pl, ball(0.5, 22), M('#ff9f5a', 0.6)); put(pl, tor(0.86, 0.055, 44, 5), M('#ffe2a8', 0.6), 0, 0, 0, H - 0.35, 0.2, 0, [1, 1, 0.4]); put(pl, tor(0.74, 0.03, 40, 5), M('#e8b070', 0.6), 0, 0, 0, H - 0.35, 0.2, 0, [1, 1, 0.4]);
  },
  // the Night Fair: the big wheel, the tent, a stall
  fair(o) {
    base(o, '#5a3f8f', '#6e4fb0', '#54467a');
    for (let i = 0; i < 22; i++) { const a = rnd(0, TAU), q = rnd(0.3, 2.7); put(o, cyl(0.17, 0.17, 0.02, 6), M('#6c4fa8', 0.85), cos(a) * q, 0.004, sin(a) * q); }
    const R = 1.95, f = group(o, -0.15, 2.62, -0.95, 0.18); for (const z of [-0.38, 0.38]) { for (const s of [-1, 1]) put(f, cyl(0.055, 0.075, 2.85, 9), M('#f6f2ff', 0.5), s * 0.53, -1.28, z, 0, 0, s * 0.39); put(f, box(1.5, 0.08, 0.12, 0.03), M('#d9d0f2', 0.5), 0, -1.55, z); } put(f, cyl(0.12, 0.12, 0.95, 14), M('#ffd23f', 0.35), 0, 0, 0, PI / 2);
    const w = mover(f, 0, 0, 0, (m, t) => { m.rotation.z = t * 0.16; });
    for (const z of [-0.2, 0.2]) { put(w, tor(R, 0.055, 56, 6), M('#ffd23f', 0.35), 0, 0, z); put(w, tor(R * 0.55, 0.035, 40, 5), M('#ff5fa2', 0.4), 0, 0, z); for (let i = 0; i < 12; i++) put(w, cyl(0.022, 0.022, R, 5), M('#fff6e0', 0.5), cos(i / 12 * TAU) * R / 2, sin(i / 12 * TAU) * R / 2, z, 0, 0, i / 12 * TAU + PI / 2); }
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; put(w, ball(0.045, 6), E(i % 2 ? '#ffe9a8' : '#ff9ad0', 1.5), cos(a) * R, sin(a) * R, 0.27); } put(w, cyl(0.2, 0.2, 0.62, 18), M('#ff5fa2', 0.4), 0, 0, 0, PI / 2);
    // (the cabins hang straight, whatever the wheel does)
    const cab = swarm(f, 12, (m, t, i) => { const a = i / 12 * TAU + t * 0.16; m.position.set(cos(a) * R, sin(a) * R, 0); m.rotation.z = 0.06 * sin(t * 1.1 + i); }, (i) => CC[i % 6]);
    put(cab, box(0.34, 0.24, 0.44, 0.07), M('#ffffff', 0.4, { tint: 1 }), 0, -0.28, 0); for (const s of [-1, 1]) put(cab, cyl(0.012, 0.012, 0.2, 4), M('#ffffff'), 0.12 * s, -0.08, 0); put(cab, cyl(0.02, 0.25, 0.13, 12), M('#ffffff', 0.5), 0, 0.02, 0);
    const t = group(o, 1.8, 0, 0.35, 0.3); stripes(t, 0.75, 0.75, 0.78, 14, '#ff4d5e', '#fff7ea', 0, 0.39, 0); stripes(t, 0.02, 0.97, 0.78, 14, '#ff4d5e', '#fff7ea', 0, 1.15, 0); put(t, ball(0.09, 10), M('#ffc531', 0.3), 0, 1.57, 0); put(t, box(0.32, 0.5, 0.05, 0.02), E('#ffcf70', 0.9), 0, 0.25, 0.75); for (let i = 0; i < 14; i++) put(t, ball(0.045, 6), E('#fff0c4', 1.4), cos(i / 14 * TAU) * 0.95, 0.8, sin(i / 14 * TAU) * 0.95);
    const b = group(o, -1.95, 0, 0.7, 0.35); put(b, box(1.0, 0.5, 0.55, 0.05), M('#2fb6e8', 0.6), 0, 0.25, 0); for (let i = 0; i < 6; i++) put(b, box(0.185, 0.05, 0.75, 0.02), M(i % 2 ? '#fff7ea' : '#2fb6e8', 0.6), -0.46 + i * 0.185, 1.0, 0.05, 0.25); for (const x of [-0.45, 0.45]) for (const z of [-0.2, 0.2]) put(b, cyl(0.025, 0.025, 0.62, 6), M('#ffffff'), x, 0.74, z); for (let i = 0; i < 5; i++) put(b, ball(0.09, 10), M(CC[i], 0.4), -0.36 + i * 0.18, 0.58, 0.05);
    const bl = mover(o, 1.55, 0, 1.55, (m, q) => { m.rotation.z = 0.05 * sin(q * 0.9); m.rotation.x = 0.04 * sin(q * 0.7 + 1); }); for (const [x, y, z, c] of [[-0.1, 1.5, 0.1, '#ff4d5e'], [0.14, 1.72, -0.06, '#ffc531'], [-0.04, 1.86, -0.18, '#29c5ff']]) { put(bl, ball(0.2, 14), M(c, 0.25), x, y, z, 0, 0, 0, [1, 1.18, 1]); put(bl, cyl(0.007, 0.007, y - 0.15, 4), M('#ffffff'), x / 2, y / 2, z / 2, Math.atan2(z, y), 0, -Math.atan2(x, y)); }
    for (const a of [2.3, 0.75, 3.75, 5.6]) lamp(o, cos(a) * 2.6, sin(a) * 2.6, 1.4);
  },
  // the Living Book: a castle of paper standing up out of its pages
  book(o) {
    base(o, '#b7793f', '#8f5a2c', '#7b5a40');
    const b = group(o, 0, 0, -0.25, 0.12); put(b, box(5.0, 0.14, 3.3, 0.05), M('#c23b3b', 0.5), 0, 0.07, 0); for (const x of [-2.4, 2.4]) for (const z of [-1.55, 1.55]) put(b, box(0.34, 0.16, 0.34, 0.03), M('#ffc531', 0.3, { metal: 0.6 }), x, 0.075, z);
    const pg = shape('page', () => { const q = new THREE.PlaneGeometry(2.4, 3.05, 20, 6).rotateX(-PI / 2), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 2.4 + 0.5; p.setY(i, 0.2 + 0.34 * sin(Math.min(1, u * 1.25) * PI) * (1 - u * 0.45)); } q.computeVertexNormals(); return q; });
    for (const s of [-1, 1]) { put(b, pg, M('#fff8e6', 0.9), s * 1.2, 0.02, 0, 0, s > 0 ? 0 : PI); put(b, box(2.36, 0.2, 3.0, 0.03), M('#efe3c4', 0.9), s * 1.2, 0.2, 0); for (let i = 0; i < 6; i++) put(b, box(i === 5 ? 0.7 : 1.35, 0.012, 0.045, 0.004), M('#b39a78', 0.9), s * 1.55 - (i === 5 ? 0.32 : 0), 0.505 - 0.02 * Math.abs(i - 2), 0.35 + i * 0.17, 0, 0, s * -0.1); }
    const pc = (c) => M(c, 0.95), cs = group(b, 0.15, 0.45, -0.55); put(cs, box(1.9, 1.0, 0.5, 0.02), pc('#f2c95c'), 0, 0.5, 0); for (let i = 0; i < 7; i++) put(cs, box(0.15, 0.15, 0.52, 0.02), pc('#f2c95c'), -0.84 + i * 0.28, 1.06, 0);
    for (const x of [-1.0, 0, 1.0]) { const h = x ? 1.5 : 2.2; put(cs, cyl(0.34, 0.36, h, 16), pc(x ? '#f7d67a' : '#ffe39a'), x, h / 2, x ? 0 : -0.1); put(cs, cone(0.5, 0.85, 16), pc(x ? '#3e7fd6' : '#e04848'), x, h + 0.42, x ? 0 : -0.1); put(cs, box(0.12, 0.26, 0.05, 0.02), pc('#6b4a2a'), x, h * 0.72, x ? 0.35 : 0.25); } put(cs, box(0.42, 0.6, 0.06, 0.02), pc('#7a4a2a'), 0, 0.3, 0.26); flag(cs, 0, 2.9, -0.1, 0.95, '#ffb52e');
    ['#e94b4b', '#ffab3d', '#ffe14d', '#59c96b', '#3fa9f0', '#8a63d8'].forEach((c, i) => put(b, tor(2.25 - i * 0.12, 0.062, 40, 5, PI), pc(c), 0, 0.3, -1.1));
    for (const [x, z, s] of [[-1.75, 0.55, 1], [1.75, 0.4, 1], [-1.15, 0.95, 0.75], [2.05, -0.3, 0.8]]) { put(b, cone(0.3 * s, 0.8 * s, 4), flat('#4fae5e'), x, 0.45 + 0.4 * s, z, 0, PI / 4); }
    // (letters that fly up out of it, a quill)
    [['A', -1.4, 0], ['B', 0.9, 2], ['C', 2.1, 4]].forEach(([, x, k], i) => { const g = mover(b, x, 2.4, 0.7, (m, t) => { m.position.y = 2.35 + i * 0.22 + 0.16 * sin(t * 0.9 + k); m.rotation.y = 0.5 * sin(t * 0.6 + k); m.rotation.z = 0.2 * sin(t * 0.8 + k); }); put(g, box(0.4, 0.5, 0.03, 0.012), M('#fff8e6', 0.9)); if (i === 0) { for (const s of [-1, 1]) put(g, box(0.05, 0.34, 0.03, 0.01), M('#c23b3b'), s * 0.07, 0, 0.018, 0, 0, s * 0.38); put(g, box(0.13, 0.045, 0.03, 0.01), M('#c23b3b'), 0, -0.04, 0.018); } else if (i === 1) { put(g, box(0.05, 0.34, 0.03, 0.01), M('#2b7fd0'), -0.08, 0, 0.018); for (const s of [-1, 1]) put(g, tor(0.075, 0.024, 12, 5), M('#2b7fd0'), 0.0, s * 0.082, 0.018); } else put(g, tor(0.13, 0.027, 18, 5, PI * 1.45), M('#3a9a4a'), 0, 0, 0.018, 0, 0, 0.87); });
    const q = group(o, -2.35, 0, 1.0, 0.4); put(q, cyl(0.2, 0.26, 0.3, 14), M('#27356e', 0.3), 0, 0.15, 0); put(q, cyl(0.12, 0.12, 0.1, 12), M('#27356e', 0.3), 0, 0.33, 0); put(q, box(0.02, 1.1, 0.02, 0.005), M('#ffffff'), 0.14, 0.82, 0, 0, 0, -0.28); put(q, plate('quill', [[0, 0], [0.17, 0.28], [0.14, 0.72], [0, 0.95], [-0.11, 0.62], [-0.1, 0.24]], 0.02), M('#ff7a4d', 0.8), 0.16, 0.62, 0, 0, 0, -0.28);
  },
  // the Supermarket: a carton of milk, half a melon, tins, cheese
  market(o) {
    base(o, '#f4f6f4', '#d6453f', '#8d8378');
    for (let i = -4; i <= 4; i++) for (const q of [0, 1]) { const L = 2 * Math.sqrt(9 - (i * 0.62) ** 2) - 0.2; put(o, box(q ? L : 0.022, 0.012, q ? 0.022 : L, 0.004), M('#cdd5d0', 0.9), q ? 0 : i * 0.62, 0.002, q ? i * 0.62 : 0); }
    const m = group(o, -1.15, 0, -0.95, 0.35); put(m, box(1.15, 1.9, 1.15, 0.05), M('#ffffff', 0.45), 0, 0.95, 0); put(m, box(1.17, 0.62, 1.17, 0.05), M('#2b8fe0', 0.45), 0, 0.75, 0); put(m, cone(0.8, 0.72, 4), flat('#f4f7fa', 0.5), 0, 2.24, 0, 0, PI / 4); put(m, box(1.15, 0.3, 0.09, 0.03), M('#2b8fe0', 0.45), 0, 2.62, 0); put(m, cyl(0.2, 0.2, 0.18, 18), M('#e84a4a', 0.4), 0.02, 2.26, 0.42, 0.9); put(m, ball(0.23, 14), M('#ffffff', 0.5), 0, 0.78, 0.55, 0, 0, 0, [1, 1, 0.25]); put(m, box(0.5, 0.09, 0.03, 0.01), M('#2b8fe0', 0.5), 0, 1.55, 0.585); put(m, box(0.32, 0.07, 0.03, 0.01), M('#e84a4a', 0.5), 0, 1.4, 0.585);
    const w = group(o, 1.5, 0.02, 0.25, -0.7, 0.95, 0.42); put(w, shape('half', () => new THREE.SphereGeometry(1.0, 28, 12, 0, TAU, PI / 2, PI / 2)), M('#2f9e4f', 0.35), 0, 1.0, 0); put(w, cyl(1.0, 1.0, 0.05, 36), M('#f3fbe6', 0.5), 0, 1.0, 0); put(w, cyl(0.9, 0.9, 0.07, 36), M('#ff4b55', 0.35), 0, 1.01, 0); for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 0.22 + (i % 4) * 0.17; put(w, ball(0.05, 7), M('#2a1a1a', 0.3), cos(a) * q, 1.05, sin(a) * q, 0, 0, 0, [0.8, 0.5, 1.3]); }
    for (let k = 0; k < 6; k++) { const L = k < 3 ? 0 : k < 5 ? 1 : 2, i = k < 3 ? k : k < 5 ? k - 2.5 : 1, c = group(o, 0.42 + i * 0.56, L * 0.62, -1.85); put(c, cyl(0.26, 0.26, 0.6, 22), M('#d9dee4', 0.25, { metal: 0.7 }), 0, 0.3, 0); put(c, cyl(0.267, 0.267, 0.42, 22), M(['#ffb52e', '#e84a4a', '#3bb273'][k % 3], 0.5), 0, 0.3, 0); put(c, ball(0.1, 9), M('#ffffff', 0.6), 0, 0.3, 0.24, 0, 0, 0, [1, 1, 0.4]); }
    const ch = group(o, -1.5, 0, 1.15, 0.5); put(ch, plate('cheese', [[0, 0], [1.2, 0], [0, 0.75]], 0.62), M('#ffc93c', 0.5), -0.5, 0.01, -0.3); for (const [x, y] of [[-0.2, 0.3], [0.15, 0.18], [-0.34, 0.55]]) put(ch, ball(0.09, 9), M('#e0a21c', 0.6), x, y, 0.32, 0, 0, 0, [1, 1, 0.3]);
    // (a trolley, and a tag with the price)
    const t = group(o, -2.35, 0, 0.0, 0.9, 0.85), wi = M('#c4ccd6', 0.25, { metal: 0.7 }); for (const y of [0.36, 0.52, 0.68]) { for (const s of [-1, 1]) put(t, cyl(0.014, 0.014, 0.8, 5), wi, 0, y, s * 0.24, 0, 0, PI / 2); for (const s of [-1, 1]) put(t, cyl(0.014, 0.014, 0.48, 5), wi, s * 0.4, y, 0, PI / 2); } for (let i = 0; i < 5; i++) for (const s of [-1, 1]) put(t, cyl(0.01, 0.01, 0.34, 4), wi, -0.4 + i * 0.2, 0.52, s * 0.24); put(t, box(0.82, 0.03, 0.5, 0.01), M('#d6453f', 0.5), 0, 0.34, 0); put(t, cyl(0.03, 0.03, 0.52, 8), M('#d6453f', 0.5), -0.52, 0.78, 0, PI / 2); for (const x of [-0.3, 0.3]) for (const z of [-0.2, 0.2]) { put(t, cyl(0.06, 0.06, 0.05, 10), M('#2a2d33'), x, 0.06, z, PI / 2); put(t, cyl(0.015, 0.015, 0.26, 5), wi, x, 0.2, z); } put(t, ball(0.13, 10), M('#ff8a2b', 0.5), 0.12, 0.45, 0.05); put(t, box(0.2, 0.34, 0.16, 0.02), M('#3bb273', 0.6), -0.18, 0.52, -0.06);
    const p = mover(o, 0.15, 2.55, 0.05, (q, u) => { q.position.y = 2.5 + 0.08 * sin(u * 1.1); q.rotation.y = 0.4 * sin(u * 0.7); }); put(p, plate('tag', [[-0.42, -0.24], [0.28, -0.24], [0.5, 0], [0.28, 0.24], [-0.42, 0.24]], 0.05), M('#ffd23f', 0.5), 0, 0, -0.025); put(p, cyl(0.05, 0.05, 0.07, 10), M('#ffffff'), 0.32, 0, 0, PI / 2); put(p, box(0.26, 0.06, 0.07, 0.01), M('#d6453f'), -0.16, 0.07, 0); put(p, box(0.38, 0.05, 0.07, 0.01), M('#d6453f'), -0.13, -0.07, 0);
  },
  // the Island: from the sea up to the snow
  peak(o) {
    base(o, '#35a7e0', '#1f86c4', '#6d7a86');
    put(o, cyl(2.38, 2.55, 0.1, 36), M('#ffe3a6', 0.95), 0, 0.03, -0.35); put(o, cyl(1.98, 2.16, 0.3, 22), flat('#6cc75f'), 0, 0.2, -0.4);
    const mt = (x, z, R, h, sn, k) => { put(o, shape('mt' + k, () => { const g = new THREE.ConeGeometry(R, h, 11, 6, true), p = g.attributes.position, f = []; for (let i = 0; i < 7 * 11; i++) f.push([rnd(0.86, 1.16), rnd(0.86, 1.16)]); for (let i = 0; i < p.count; i++) { const r = Math.floor(i / 12), c = (i % 12) % 11; if (r === 0 || r === 6) continue; p.setX(i, p.getX(i) * f[r * 11 + c][0]); p.setZ(i, p.getZ(i) * f[r * 11 + c][1]); } g.computeVertexNormals(); return g; }), flat('#98a2ad'), x, h / 2 + 0.2, z); if (sn) { put(o, cone(R * 0.44, h * 0.4, 11), flat('#ffffff'), x, h * 0.82 + 0.2, z); for (let i = 0; i < 6; i++) put(o, cone(R * 0.13, h * 0.16, 5), flat('#ffffff'), x + cos(i * 1.05) * R * 0.37, h * 0.6 + 0.2, z + sin(i * 1.05) * R * 0.37, PI); } };
    mt(0, -0.75, 1.5, 3.7, 1, 0); mt(-1.05, -0.35, 0.9, 1.8, 0, 1); mt(1.0, -0.45, 0.95, 2.1, 1, 2);
    // (the lighthouse, a boat, palms on the beach)
    for (let i = 0; i < 15; i++) { const a = rnd(0.05, 3.1), q = rnd(1.3, 1.85); (i % 2 ? tree : fir)(o, cos(a) * q, -0.35 + sin(a) * q * 0.95, 0.55, i % 2 ? '#58b356' : '#2f8a58', false, 0.3); }
    const l = group(o, -2.2, 0.08, 0.75); put(l, cyl(0.15, 0.22, 0.32, 14), M('#ff4d3d', 0.6), 0, 0.16, 0); put(l, cyl(0.13, 0.17, 0.32, 14), M('#ffffff', 0.6), 0, 0.48, 0); put(l, cyl(0.11, 0.14, 0.32, 14), M('#ff4d3d', 0.6), 0, 0.8, 0); put(l, cyl(0.18, 0.18, 0.04, 14), M('#59636e'), 0, 0.98, 0); put(l, cyl(0.1, 0.1, 0.18, 12), E('#ffe38a', 1.4), 0, 1.08, 0); put(l, cone(0.17, 0.18, 12), M('#ff4d3d', 0.6), 0, 1.26, 0);
    const bt = mover(o, 1.6, 0.08, 2.0, (m, t) => { m.position.y = 0.07 + 0.025 * sin(t * 1.5); m.rotation.z = 0.05 * sin(t * 1.2); m.rotation.y = -0.7; }); put(bt, shape('hull', () => { const g = new THREE.CylinderGeometry(0.42, 0.26, 0.2, 14, 1); g.scale(1, 1, 0.42); return g; }), M('#a8623a', 0.7), 0, 0.03, 0); put(bt, box(0.6, 0.02, 0.22, 0.008), M('#e0a86a', 0.8), 0, 0.13, 0); put(bt, cyl(0.018, 0.018, 0.85, 6), M('#6b4a34'), 0, 0.5, 0); put(bt, plate('sail', [[0, 0], [0.42, 0.06], [0, 0.68]], 0.02), M('#ffffff', 0.7), 0.03, 0.2, -0.01);
    palm(o, 1.98, 0.8, 0.62, 0.08); palm(o, -1.2, 1.55, 0.55, 0.08); flag(o, 0, 3.75, -0.75, 0.85, '#ff4d3d');
    const c = mover(o, 0.9, 2.9, 0.3, (m, t) => { m.position.x = 0.9 + 0.35 * sin(t * 0.25); }); for (let i = 0; i < 4; i++) put(c, ball(0.24, 11), M('#ffffff', 1, { glow: 0.12 }), (i - 1.5) * 0.25, i % 2 ? 0.05 : 0, 0, 0, 0, 0, [1, 0.7, 0.8]);
  },
  // the Titan's gym: the golden dumbbell
  gym(o) {
    base(o, '#343a44', '#ffc531', '#5a5f68');
    for (let i = -4; i <= 4; i++) for (const q of [0, 1]) { const L = 2 * Math.sqrt(9 - (i * 0.62) ** 2) - 0.2; put(o, box(q ? L : 0.02, 0.012, q ? 0.02 : L, 0.004), M('#262b33', 0.95), q ? 0 : i * 0.62, 0.002, q ? i * 0.62 : 0); }
    const au = M('#ffb824', 0.24, { metal: 0.75 }), st = M('#dfe4ea', 0.25, { metal: 0.8 }), d = group(o, 0, 1.62, -0.75, 0.42);
    put(d, cyl(0.19, 0.19, 3.6, 18), st, 0, 0, 0, 0, 0, PI / 2); for (const s of [-1, 1]) { [[1.45, 0.75], [1.22, 1.13], [0.98, 1.5]].forEach(([R, x]) => { put(d, cyl(R, R, 0.33, 36), au, s * x, 0, 0, 0, 0, PI / 2); put(d, tor(R - 0.06, 0.05, 36, 6), M('#e09a12', 0.3, { metal: 0.7 }), s * (x + 0.165), 0, 0, 0, PI / 2); }); put(d, cyl(0.27, 0.27, 0.16, 16), st, s * 1.76, 0, 0, 0, 0, PI / 2); }
    for (const s of [-1, 1]) put(o, box(0.5, 0.2, 1.2, 0.05), M('#22262d', 0.8), s * 0.95, 0.1, -0.75 - s * 0.42, 0, 0.42);
    const kb = (x, z, s, c) => { const g = group(o, x, 0, z, 0.4, s); put(g, ball(0.36, 18), M(c, 0.35), 0, 0.33, 0); put(g, tor(0.2, 0.06, 20, 7), M('#2a2d33', 0.4, { metal: 0.5 }), 0, 0.72, 0); put(g, cyl(0.26, 0.26, 0.05, 16), M('#2a2d33', 0.6), 0, 0.03, 0); put(g, cyl(0.16, 0.16, 0.04, 16), M('#ffffff', 0.5), 0, 0.35, 0.34, PI / 2); };
    kb(-1.95, 0.75, 1.05, '#ff4d5e'); kb(-1.25, 1.5, 0.8, '#29b9f0'); kb(1.95, 0.55, 0.95, '#3ddc84');
    for (let i = 0; i < 3; i++) put(o, cyl(0.42 - i * 0.05, 0.42 - i * 0.05, 0.11, 24), M(['#ff7a2b', '#29b9f0', '#ffc531'][i], 0.5), 2.0, 0.06 + i * 0.115, 1.35); put(o, cyl(0.06, 0.06, 0.5, 10), st, 2.0, 0.25, 1.35);
    const bt = group(o, -2.4, 0, -0.45); put(bt, cyl(0.13, 0.13, 0.5, 14), M('#29b9f0', 0.2, { glow: 0.1 }), 0, 0.25, 0); put(bt, cyl(0.09, 0.13, 0.1, 14), M('#ffffff', 0.4), 0, 0.55, 0); put(bt, cyl(0.07, 0.07, 0.1, 12), M('#ff7a2b', 0.4), 0, 0.65, 0);
    [['#ff7a2b', 1.45, 0.7, 0.55], ['#3ddc84', 0.7, 1.35, 0.6], ['#ff5fa2', -0.15, 2.0, 0.5], ['#29b9f0', -1.35, 3.4, 0.25]].forEach(([c, x, y, z], i) => { put(o, i % 2 ? cyl(0.29, 0.25, 0.13, 18) : box(0.54, 0.13, 0.46, 0.04), M('#fff8ea', 0.6), x, y, z); put(o, i % 2 ? cyl(0.23, 0.23, 0.05, 18) : box(0.43, 0.05, 0.35, 0.02), M(c, 0.5), x, y + 0.075, z); });
  },
};
/** build one: the same every time it is built */
export function buildIsland(kit, map, neon = false) {
  srand(11 + ORDER.indexOf(map) * 97);
  ISLES[map](kit.top, neon);
  return kit;
}
