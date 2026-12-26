// THE CITY: what lies under everything, and the halls one walks through.
//   The ground is cut across the way into bands (grass, road, kerb, pavement,
//     quay, water, a roof with its walls down to the street), each at its own
//     height; where two of them meet at different heights stands a face. No
//     line is painted on top of a road: it is a band of its own.
//   At night it has rained: under every lamp lies a pool of its colour (worked
//     out once, when the map is made), and in the puddles the lights once more.
//     The underground is lit like that by day too.
//   The halls (underground, car park, museum) follow the bends: their walls
//     and vaults are drawn along the way itself.
import * as THREE from 'three';
import { L, TAU, U, LOOKS, evening, part, lightOf, PAL } from './cityKit.js';
import { trailMaterial, Kit } from '../trail/trailMesh.js';
import { ZONES, S_END, GROUND, HALLS, STREETS, DROP, bayAt, cityZoneAt, floorAt, PARK, STREET, METRO, CROSS, GARAGE, BUILD, HARBOR, STADIUM, MUSEUM, AIRPORT, ROOFS, ZENITH } from './cityConfig.js';

// a stuff: [picture, metres of it, colour, rough, how light at night, how wet at night]
const G = {
  grass: [L.grass, 6, '#f4ffe8', 0.95, 0.42, 0.12], lawn: [L.turf, 14, '#ffffff', 0.95, 0.42, 0.12], gravel: [L.gravel, 3.4, '#ffffff', 0.95, 0.44, 0.3], pave: [L.pave, 4.2, '#fff8ee', 0.8, 0.34, 0.5], asph: [L.asph, 6, '#d8d8e0', 0.88, 0.55, 0.72], dark: [L.asph, 6, '#b0b0b8', 0.9, 0.45, 0.6], line: [0, 1, '#f4f4ee', 0.6, 0.9, 0.3], yellow: [0, 1, '#ffc83a', 0.6, 0.8, 0.3],
  conc: [L.conc, 5, '#f4f0ea', 0.85, 0.4, 0.5], conc2: [L.conc, 9, '#fff6e6', 0.85, 0.46, 0.5], park: [L.park, 10.4, '#f0f0f0', 0.7, 0.4, 0.55], tiles: [L.marble, 5.2, '#fff4e4', 0.2, 0.42, 0.62], marble: [L.marble, 6, '#ffffff', 0.14, 0.36, 0.7], rails: [L.gravel, 3, '#8a8078', 0.95, 0.3, 0.2], planks: [L.planks, 5, '#d8c8b0', 0.8, 0.4, 0.5], water: [L.water, 16, '#d8f0ff', 0.07, 0.34, 1], track: [L.track, 5.2, '#ffffff', 0.85, 0.42, 0.45],
  zebra: [L.zebra, 4.2, '#ffffff', 0.75, 0.45, 0.6], roof: [L.roofg, 5, '#d8d0c8', 0.95, 0.42, 0.5], ledge: [L.ledge, 4, '#ffffff', 0.75, 0.38, 0.5], runway: [L.runway, 24, '#ffffff', 0.85, 0.5, 0.6], hazard: [L.hazard, 2.4, '#ffffff', 0.6, 0.4, 0.4], rock: [L.rock, 7, '#d8ccb8', 0.92, 0.4, 0.4], brick: [L.brick, 4, '#e8c8b8', 0.9, 0.4, 0.3], steel: [L.steel, 3, '#c8d0d8', 0.45, 0.4, 0.5], kerb: [L.conc, 3, '#ffffff', 0.8, 0.5, 0.4],
};
/** the light on the ground, by a grid of cells */
class Pools {
  constructor() { this.cells = new Map(); }
  add(x, z, col, r, k) { const c = new THREE.Color(col), e = { x, z, r, c: [c.r * k, c.g * k, c.b * k] }, q = 16; for (let i = Math.floor((x - r) / q); i <= Math.floor((x + r) / q); i++) for (let j = Math.floor((z - r) / q); j <= Math.floor((z + r) / q); j++) { const key = i * 100003 + j; let a = this.cells.get(key); if (!a) this.cells.set(key, a = []); a.push(e); } }
  at(x, z, out) { out[0] = out[1] = out[2] = 0; const a = this.cells.get(Math.floor(x / 16) * 100003 + Math.floor(z / 16)); if (a) for (const e of a) { const d = Math.hypot(x - e.x, z - e.z) / e.r; if (d < 1) { const w = (1 - d) * (1 - d); out[0] += e.c[0] * w; out[1] += e.c[1] * w; out[2] += e.c[2] * w; } } return out; }
}
/** soft noise as a picture of random numbers */
let noiseT = null;
function noiseTexture() {
  if (noiseT) return noiseT; const N = 64, D = new Uint8Array(N * N); for (let i = 0; i < N * N; i++) { const v = Math.sin((i % N) * 41.3 + Math.floor(i / N) * 289.1) * 3758.5453; D[i] = Math.floor((v - Math.floor(v)) * 256); }
  const t = new THREE.DataTexture(D, N, N, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return (noiseT = t);
}
/** pools: lit by what stands over it (night, the underground); else by the day */
function groundMaterial(u, low, pools) {
  const key = 'cityground' + (pools ? 'N' : 'D'), m = trailMaterial(u, { lite: pools || low, key }), was = m.onBeforeCompile, noise = { value: noiseTexture() };
  m.onBeforeCompile = (sh) => {
    was(sh); sh.uniforms.uNoise = noise;
    sh.vertexShader = sh.vertexShader.replace('varying float vWake;', 'varying float vWake; varying vec3 vGr;').replace('vec4 wpB = vec4(transformed, 1.0);', 'vec4 wpB = vec4(transformed, 1.0); vGr = wpB.xyz;');
    const wat = `float isW = step(abs(floor(vMat.x) - ${L.water}.0), 0.1);
  if (isW > 0.5) { vec2 a = vTuv + vec2(uT * 0.013, uT * 0.02), b = vTuv.yx * 0.73 + vec2(-uT * 0.016, uT * 0.011); tx.rgb = 0.5 * (texture(uTex, vec3(a, ${L.water}.0)).rgb + texture(uTex, vec3(b, ${L.water}.0)).rgb); }`;
    let fs = `varying vec3 vGr;
uniform sampler2D uNoise;
float gN(vec2 p) { vec2 f = fract(p); return textureLod(uNoise, (p - f + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.0).r; }
` + sh.fragmentShader;
    if (pools) fs = fs.replace('diffuseColor.rgb = vCol.rgb * tx.rgb;', `${wat}
  diffuseColor.rgb = tx.rgb * vMat.z;
  vec3 gv = vGr - cameraPosition; float gd = length(gv.xz), wetK = vMat.y;
  float n1 = ${low ? '0.62 * gN(vGr.xz * 0.21) + 0.19' : '0.62 * gN(vGr.xz * 0.21) + 0.38 * gN(vGr.xz * 0.73)'}, wet = wetK > 0.95 ? 0.85 : smoothstep(0.86 - 0.5 * wetK, 1.02 - 0.5 * wetK, n1);
  float an = atan(gv.x, gv.z), st = gN(vec2(an * 34.0, log2(gd + 1.0) * 2.4 + 7.0)); st = 0.35 + 1.5 * st * st;`)
      .replace('float roughnessFactor = clamp(vMat.y, 0.06, 1.0);', 'float roughnessFactor = mix(0.85, 0.13, wet);')
      .replace('float metalnessFactor = vMat.z;', 'float metalnessFactor = 0.0;')
      .replace('totalEmissiveRadiance = diffuseColor.rgb * shine;', 'vec3 pool = vCol.rgb * (0.35 + 0.65 * vWake); totalEmissiveRadiance = pool * (tx.rgb * min(0.85, 0.2 + vMat.z * 1.6) * (1.0 - 0.6 * wet) + wet * st * 0.62 * smoothstep(1.0, 7.0, gd));');
    else fs = fs.replace('diffuseColor.rgb = vCol.rgb * tx.rgb;', `${wat}
  float big = gN(vGr.xz * 0.045) * 0.6 + gN(vGr.xz * 0.17 + 9.0) * 0.4; diffuseColor.rgb = vCol.rgb * tx.rgb * (isW > 0.5 ? 0.8 + 0.3 * big : 0.84 + 0.3 * big);
  float rip = isW * exp(-length(vGr - cameraPosition) * 0.012); vec2 rw = vGr.xz * 0.55 + uT * vec2(0.5, 0.34);`)
      .replace('#include <lights_physical_fragment>', `if (isW > 0.5) { vec3 nw = normalize(vec3((gN(rw) - gN(rw + vec2(0.5, 0.0))) * 0.9 * rip, 1.0, (gN(rw + 7.0) - gN(rw + vec2(7.0, 7.5))) * 0.9 * rip)); normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz); }
  #include <lights_physical_fragment>`);
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => key + (low ? 'L' : 'S');
  return m;
}

// ---------------------------------------------------------------- the workshop: everything in (s along the way, d across, y up)
class Way {
  constructor(C, B, P, low) { this.C = C; this.B = B; this.P = P; this.low = low; this.wet = false; this.tmp = [0, 0, 0]; this.step = 8; this.wide = 14; this.hex = new Map(); }
  mode(wet) { this.wet = wet; this.step = wet ? (this.low ? 4.4 : 2.8) : 7; this.wide = wet ? (this.low ? 5 : 3) : 16; return this; }
  /** what it is made of */
  m(M, k = 1, tint = null, g = 0) { const [l, t, c, r, n, w] = M; this.t = t; this.k = k; this.B.base(0, 0, 0, 0); this.B.at(); if (this.wet) this.B.p(l, [255, 255, 255], w, n * k, 1); else { this.B.p(l, tint || c, r, 0, g); this.B.shade(k); } return this; }
  v(s, d, y, nx, ny, nz, u, v) { const p = this.p || (this.p = {}), q = this.C.toWorld(s, d); p.x = q.x; if (this.wet) { this.P.at(q.x, q.z, this.tmp); this.B.col = this.tmp.map((x) => Math.round(255 * Math.sqrt(Math.min(1, x + 0.012)))); } return this.B.v(q.x, y, q.z, nx, ny, nz, u, v); }
  cuts(a, b, st) { const n = Math.max(1, Math.round((b - a) / st)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); }
  /** a band that lies: from s0 to s1, from d0 to d1; at height y (or y0 → y1 across it) */
  flat(s0, s1, d0, d1, y, M, o = {}) {
    if (d1 - d0 < 0.01 || s1 - s0 < 0.01) return this; this.m(M, o.k, o.tint); const B = this.B, t = o.t || this.t, S = this.cuts(s0, s1, o.st || this.step), Dn = Math.abs((d0 + d1) / 2) > 40 ? Math.max(this.wide * 3, 12) : this.wide, D = this.cuts(d0, d1, Dn), i0 = B.n, K = D.length, y1 = o.y1 === undefined ? y : o.y1;
    for (const s of S) for (const d of D) { const f = (d - d0) / (d1 - d0); this.v(s, d, y + (y1 - y) * f, 0, 1, 0, o.fit ? o.fit * f : d / t, (o.v0 === undefined ? s : s - o.v0) / t); }
    for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < K; j++) { const a = i0 + i * K + j; if (o.under) B.q(a, a + K, a + K + 1, a + 1); else B.q(a, a + 1, a + K + 1, a + K); } return this;
  }
  /** a face along the way at d, from y0 up to y1; f: it looks out (+1: to greater d) */
  along(s0, s1, d, y0, y1, f, M, o = {}) {
    if (y1 - y0 < 0.004) return this; this.m(M, o.k, o.tint, o.g); const B = this.B, t = o.t || this.t, S = this.cuts(s0, s1, o.st || this.step), i0 = B.n, n = o.n || 0; // (n: windows, so many to 13 m)
    for (const s of S) { const F = this.C.frame(s); for (const y of [y0, y1]) this.v(s, d, y, -F.tz * f, 0, F.tx * f, ((f > 0 ? s : -s) + (o.u || 0)) / t, o.v ? o.v[y === y0 ? 0 : 1] : (y - (n ? y0 : 0)) / t); }
    for (let i = 0; i + 1 < S.length; i++) { const a = i0 + i * 2; if (f > 0) B.q(a, a + 2, a + 3, a + 1); else B.q(a, a + 1, a + 3, a + 2); } return this;
  }
  /** a face across the way at s; f: +1 it looks back at who comes, −1 on */
  across(s, d0, d1, y0, y1, f, M, o = {}) {
    if (y1 - y0 < 0.004 || d1 - d0 < 0.01) return this; this.m(M, o.k, o.tint); const B = this.B, t = o.t || this.t, D = this.cuts(d0, d1, this.wet ? 6 : 30), F = this.C.frame(s), i0 = B.n; for (const d of D) for (const y of [y0, y1]) this.v(s, d, y, -F.tx * f, 0, -F.tz * f, (f * d) / t + (o.u || 0), o.v ? o.v[y === y0 ? 0 : 1] : y / t);
    for (let i = 0; i + 1 < D.length; i++) { const a = i0 + i * 2; if (f > 0) B.q(a, a + 2, a + 3, a + 1); else B.q(a, a + 1, a + 3, a + 2); } return this;
  }
  /** a profile [[d, y] …] drawn along the way; it is seen from the side to its left, going along it (o.flip: from the other) */
  drawn(s0, s1, prof, M, o = {}) {
    this.m(M, o.k, o.tint); const B = this.B, t = o.t || this.t, S = this.cuts(s0, s1, o.st || this.step), N = [], A = [0]; for (let j = 1; j < prof.length; j++) A.push(A[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]));
    for (let j = 0; j < prof.length; j++) { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; N.push([-(b[1] - a[1]) / l * (o.flip ? -1 : 1), (b[0] - a[0]) / l * (o.flip ? -1 : 1)]); }
    const i0 = B.n, K = prof.length; for (const s of S) { const F = this.C.frame(s); prof.forEach(([d, y], j) => this.v(s, d, y, -F.tz * N[j][0], N[j][1], F.tx * N[j][0], (o.turn ? A[j] : s) / t, (o.turn ? s : A[j] + (o.v0 || 0)) / t)); }
    for (let i = 0; i + 1 < S.length; i++) for (let j = 0; j + 1 < K; j++) { const a = i0 + i * K + j; if (o.flip) B.q(a, a + K, a + K + 1, a + 1); else B.q(a, a + 1, a + K + 1, a + K); } return this;
  }
  /** a rib: the same profile, w wide along the way, h thick towards the hall */
  rib(s, w, h, prof, col, r = 0.5, m = 0.3, g = 0) {
    const B = this.B, F = this.C.frame(s), n = prof.length; B.base(0, 0, 0, 0); B.at(); const N = prof.map((_, j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(n - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }); B.p(0, col, r, m, g); B.shade(1);
    const at = (e, j, k) => { const q = this.C.toWorld(s + e * w / 2, prof[j][0] + N[j][0] * k); return [q.x, prof[j][1] + N[j][1] * k, q.z]; }; for (const [k0, k1, e0, e1, nx, nf] of [[h, h, -1, 1, 0, 1], [0, h, -1, -1, -1, 0], [h, 0, 1, 1, 1, 0]]) { const i0 = B.n; for (let j = 0; j < n; j++) for (const [k, e] of [[k0, e0], [k1, e1]]) { const p = at(e, j, k); B.v(p[0], p[1], p[2], F.tx * nx + -F.tz * N[j][0] * nf, N[j][1] * nf, F.tz * nx + F.tx * N[j][0] * nf, 0.5, 0.5); } for (let j = 0; j + 1 < n; j++) { const a = i0 + j * 2; B.q(a, a + 2, a + 3, a + 1); } }
  }
}

// ---------------------------------------------------------------- the bands of a place: [d0, d1, y, stuff, {…}], from left to right
const mirror = (list) => [...list.slice().reverse().map(([a, b, y, M, o]) => [-b, -a, y, M, o]), ...list];
/** the bands between a and b, and the faces where two of them meet */
function lay(W, a, b, F, bands) {
  bands.forEach(([d0, d1, y, M, o], i) => { W.flat(a, b, d0, d1, F + y, M, o); const q = bands[i + 1]; if (q && Math.abs(q[0] - d1) < 0.01 && Math.abs(q[2] - y) > 0.004) { const up = q[2] > y; W.along(a, b, d1, F + Math.min(y, q[2]), F + Math.max(y, q[2]), up ? -1 : 1, (up ? q : [d0, d1, y, M, o])[4] && (up ? q[4] : o).side ? (up ? q[4] : o).side : G.kerb); } });
}
/** a road from d0 to d1 with n lanes: its lines are bands too */
function road(d0, d1, y, n, o = {}) { const w = (d1 - d0) / n, R = [], e = 0.075; let at = d0; for (let k = 1; k < n; k++) { const m = d0 + k * w; R.push([at, m - e, y, G.asph]); R.push([m - e, m + e, y, k === o.mid ? G.yellow : G.line, { st: 4 }]); at = m + e; } R.push([at, d1, y, G.asph]); return R; }

// the streets that lead off from the way: [s, how wide]
export const SIDES = { [STREET]: [[806, 15], [968, 15], [1136, 15]], [CROSS]: [[2098, 22], [2270, 22], [2448, 22]] };
// ponds of the park: [s, d, how long, how wide]
export const PONDS = [[196, 48, 21, 13], [452, -50, 25, 15]];
const PATHS = [120, 292, 372, 548];
const BANDS = {
  [PARK]: () => mirror([[0, 2.7, 0.02, G.gravel], [2.7, 3.0, 0.09, G.kerb], [3.0, 170, 0.05, G.grass]]),
  [STREET]: (side) => (side ? mirror([[0, 22, 0, G.pave], [22, 24.4, 0, G.kerb], ...road(24.4, 33, -0.15, 2), [33, 150, -0.15, G.asph]]) : mirror([[0, 3.4, 0, G.ledge], [3.4, 20.6, 0, G.pave], [20.6, 22, 0.34, G.grass, { side: G.kerb }], [22, 24.4, 0, G.kerb], ...road(24.4, 33, -0.15, 2), [33, 38, 0, G.pave], [38, 150, 0, G.dark]])),
  [CROSS]: (side) => (side ? mirror([[0, 24, 0, G.asph], ...road(24, 42, 0, 4, { mid: 2 }), [42, 170, 0, G.asph]]) : mirror([...road(0, 24, 0, 3), ...road(24, 42, 0, 4, { mid: 2 }), [42, 49, 0.16, G.pave], [49, 170, 0.16, G.dark]])),
  [GARAGE]: () => mirror([[0, 3.2, 0, G.asph], [3.2, 3.4, 0, G.yellow], [3.4, 7.2, 0, G.asph], [7.2, 12.6, 0, G.park], [12.6, 20, 0, G.asph], [20, 46, 0, G.conc]]),
  [HARBOR]: () => [[-560, -190, -1.7, G.water, { st: 40 }], [-190, -64, -1.7, G.water, { st: 14 }], [-64, -23, -1.7, G.water], [-23, -22, 0.35, G.kerb, { side: G.conc }], [-22, -14, 0, G.pave], [-14, 14, 0, G.planks], [14, 22, 0, G.pave], [22, 23, 0.35, G.kerb, { side: G.conc }], [23, 64, -1.7, G.water], [64, 190, -1.7, G.water, { st: 14 }], [190, 560, -1.7, G.water, { st: 40 }]],
  [STADIUM]: () => mirror([[0, 9.1, 0, G.track, { fit: 7 / 4 }], [9.1, 9.5, 0.05, G.line], [9.5, 27, 0.02, G.lawn], [27, 29.4, 0.02, G.track], [29.4, 160, 0, G.conc]]),
  [MUSEUM]: () => mirror([[0, 4.2, 0, G.tiles], [4.2, 4.7, 0, G.ledge], [4.7, 22.6, 0, G.marble]]),
  [AIRPORT]: () => [[-200, -118, 0.02, G.grass], [-118, -112, 0.02, G.asph], [-112, -88, 0.02, G.runway, { fit: 1 }], [-88, -82, 0.02, G.asph], [-82, -56, 0.02, G.grass], [-56, -26, 0, G.conc], [-26, -13.3, 0, G.conc2], [-13.3, -13, 0, G.yellow], [-13, -0.15, 0, G.asph], [-0.15, 0.15, 0, G.yellow], [0.15, 13, 0, G.asph], [13, 13.3, 0, G.yellow], [13.3, 26, 0, G.conc2], [26, 26.3, 0, G.line], [26.3, 200, 0, G.conc]],
};

/** the ground, the halls: [{ geo, mat, a, b, z, far }] */
export function buildGround(C, world) {
  const low = world.low, P = new Pools(), { level, scenePlan } = world, out = [], B = new Kit(), W = new Way(C, B, P, low);
  for (const e of scenePlan.items) if (e.glow) P.add(e.x, e.zz, e.glow[0], e.glow[1], e.glow[2]);
  for (const c of level.colliders) if (!c.dynamic && c.s !== undefined && c.kind !== 'ground' && c.type !== 'rail') { const h = c.y - C.W(c.s), z = c.zone === undefined ? cityZoneAt(c.s) : c.zone; evening(z); if (c.type === 'decor') P.add(c.x, c.z, lightOf(z), 7.5, 0.7); else if (h < 9 && c.render !== false) P.add(c.x, c.z, c.type === 'checkpoint' ? '#8dffc6' : Math.round((c.v || 0) * 37) % 3 ? lightOf(z) : PAL[z][Math.round((c.v || 0) * 91) % PAL[z].length], 4.5 + h * 0.35, 0.7 / (1 + (h / 4.5) ** 2)); }
  const mats = {}, matOf = (wet) => mats[wet] || (mats[wet] = groundMaterial(world.u, low, wet));
  /** a piece of it: everything fn draws between a and b */
  const piece = (a, b, z, fn, o = {}) => { B.reset(); evening(z); const wet = o.wet === undefined ? LOOKS.night : o.wet; W.mode(wet); fn(a, b); if (B.n) out.push({ geo: B.geometry(), mat: o.side ? world.matSide : matOf(wet), a, b, z, far: o.far || 430, noShade: o.noShade }); };
  const parts = (a, b, len, fn) => { const n = Math.max(1, Math.round((b - a) / len)); for (let k = 0; k < n; k++) fn(a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n, k, n); };

  // the places under the open sky (and the floors of the halls)
  const flatZone = (z, a0, b0, cuts, o) => { const F = floorAt(a0 + 1); parts(a0, b0, 116, (a, b) => piece(a, b, z, () => { let s = a; for (const [x0, x1, bands] of cuts) { const p = Math.max(a, x0), q = Math.min(b, x1); if (q - p < 0.01) continue; if (p > s) lay(W, s, p, F, BANDS[z](false)); lay(W, p, q, F, bands); s = q; } if (b > s) lay(W, s, b, F, BANDS[z](false)); }, o)); };
  const grav = mirror([[0, 170, 0.02, G.gravel]]);
  flatZone(PARK, -200, 660, [[-200, -26, mirror([[0, 28, 0, G.pave], [28, 170, 0.05, G.grass]])], [-26, 14, mirror([[0, 14, 0.02, G.pave], [14, 14.4, 0.09, G.kerb], [14.4, 170, 0.05, G.grass]])], ...PATHS.map((s) => [s - 1.6, s + 1.6, grav]), [640, 660, mirror([[0, 30, 0.02, G.pave], [30, 170, 0.05, G.grass]])]]);
  const zebraS = mirror([[0, 3.4, 0, G.ledge], [3.4, 22, 0, G.pave], [22, 24.4, 0, G.kerb], [24.4, 33, -0.15, G.zebra, { t: 4.3 }], [33, 38, 0, G.pave], [38, 150, 0, G.dark]]);
  flatZone(STREET, 660, 1320, SIDES[STREET].flatMap(([s, w]) => [[s - w / 2 - 4.4, s - w / 2, zebraS], [s - w / 2, s + w / 2, BANDS[STREET](true)], [s + w / 2, s + w / 2 + 4.4, zebraS]]));
  const zebraC = mirror([[0, 24, 0, G.zebra, { t: 6 }], [24, 42, 0, G.zebra, { t: 6 }], [42, 49, 0.16, G.pave], [49, 170, 0.16, G.dark]]), box = mirror([[0, 24, 0, G.hazard, { t: 9 }], [24, 42, 0, G.asph], [42, 170, 0, G.asph]]); void box;
  flatZone(CROSS, 1980, 2620, SIDES[CROSS].flatMap(([s, w]) => [[s - w / 2 - 7, s - w / 2 - 1, zebraC], [s - w / 2, s + w / 2, BANDS[CROSS](true)], [s + w / 2 + 1, s + w / 2 + 7, zebraC]]));
  parts(3922, 4620, 116, (a, b) => piece(a, b, HARBOR, () => lay(W, a, b, 0, BANDS[HARBOR]()), { far: 700 }));
  flatZone(STADIUM, 4620, 5270, []); flatZone(AIRPORT, 5920, 6594, [], {});
  // the car park: three floors, one after the other
  for (const [a, b, F] of [[2620, 2800, 2], [2800, 2960, 6], [2960, 3270, 10]]) parts(a, b, 90, (p, q) => piece(p, q, GARAGE, () => { lay(W, p, q, F, BANDS[GARAGE]()); if (p === a && F > 2) { W.across(a, -46, 46, F - 4, F - 0.6, 1, G.conc); W.across(a, -46, 46, F - 0.6, F, 1, G.hazard); } }));
  // the building site: slabs over the street, each higher than the last
  for (const [a, b, F] of [[3270, 3440, 10], [3440, 3610, 14], [3610, 3780, 18], [3780, 3922, 22]]) parts(a, b, 90, (p, q) => piece(p, q, BUILD, () => {
    lay(W, p, q, F, mirror([[0, 8, 0, G.conc], [8, 26, 0, G.conc], [26, 33.4, 0, G.planks], [33.4, 34, 0.25, G.hazard, { side: G.hazard }]])); for (const e of [-1, 1]) { W.along(p, q, e * 34, F - 1.1, F + 0.25, e, G.conc); W.flat(p, q, e > 0 ? 34 : -150, e > 0 ? 150 : -34, 2, G.gravel, { tint: '#d8c0a0' }); } W.flat(p, q, -34, 34, F - 1.1, G.conc, { under: 1, k: 0.6 });
    if (p === a && F > 10) { W.across(a, -34, 34, F - 4, F - 0.5, 1, G.conc); W.across(a, -34, 34, F - 0.5, F, 1, G.hazard); } if (q === 3922) { W.across(q, -34, 34, F - 1.1, F, -1, G.hazard); W.across(q, -150, 150, -1.7, 2, -1, G.rock); }
  }));
  // the halls
  metro(piece, W, C, world); museum(piece, W, C, world); garage(piece, W, C, world); stadium(piece, W, C, world);
  // the roofs: each a house of its own, a street between two of them, over the street an arcade of glass (there one is caught)
  const R = GROUND.filter((g) => g[0] >= 6594); R.forEach(([a, F, what], i) => {
    const b = i + 1 < R.length ? R[i + 1][0] : S_END + 64, z = a >= ZONES[ZENITH].s0 - 1 ? ZENITH : ROOFS, zz = what === 'roof' && a === 7250 ? ROOFS : z, w = 25;
    piece(a, b, zz, () => {
      if (what === 'roof') {
        const top = i + 1 < R.length ? G.roof : G.ledge; lay(W, a, b, F, mirror([[0, 24.2, 0, top], [24.2, 25.4, 0.95, G.ledge, { side: G.ledge }]])); const ends = [[a, 1], [b, -1]]; for (const [s, f] of ends) { if (s === 6594) continue; W.across(s, -25.4, 25.4, F - DROP - 1, F, f, G.brick, { tint: ['#e8c0a8', '#f0e0c0', '#c8d0d8', '#e8b898'][i % 4] }); }
        for (const e of [-1, 1]) { W.along(a, b, e * 25.4, F - 1.2, F + 0.95, e, G.ledge); }
      }
      // (the street under it all, and far to both sides)
      for (const e of [-1, 1]) for (const [d0, d1, y, M] of [[25.4, 29, 0.15, G.pave], [29, 33, 0, G.asph], [33, 33.2, 0, G.line], [33.2, 37.4, 0, G.asph], [37.4, 41, 0.15, G.pave], [41, 170, 0.15, G.dark]]) W.flat(a, b, e > 0 ? d0 : -d1, e > 0 ? d1 : -d0, STREETS + y, M);
      if (what === 'gap') { W.flat(a, b, -25.4, 25.4, STREETS, G.asph); }
    });
    // (the walls down to the street are full of windows: the stuff of the houses)
    piece(a, b, zz, () => { W.wet = false; W.step = 13; const lay2 = [L.fBrick, L.fStone, L.fStrip, L.fDeco, L.fBlock, L.fHall, L.fStone][Math.floor(i / 2) % 7], col = ['#d8866a', '#ffe8c8', '#e8f0f4', '#f8e4c8', '#ffd8b0', '#d8e0e8', '#f0d0c0'][Math.floor(i / 2) % 7]; if (what === 'roof') { const y0 = F - 1.2 - Math.floor((F - 1.2 - STREETS) / 3.25) * 3.25; for (const e of [-1, 1]) W.along(a, b, e * 25.4, y0, F - 1.2, e, [lay2, 13, col, 0.82, 0.4, 0.3], { n: 4, u: 13 * i }); if (i + 1 === R.length) W.across(b, -25.4, 25.4, STREETS, F, -1, [lay2, 13, col, 0.82, 0.4, 0.3]); } }, { side: 1, wet: false });
  });
  // the walls that hold up one place over the last
  const wall = (s, F0, F1, M, z, half = 150, tint) => piece(s - 0.5, s + 0.5, z, () => { W.across(s, -half, half, F0 - 0.2, F1 - 0.4, 1, M, { tint }); W.across(s - 0.06, -half, half, F1 - 0.4, F1, 1, G.ledge); W.flat(s - 0.06, s + 0.3, -half, half, F1 + 0.001, G.ledge); });
  wall(660, 0, 2, G.pave, PARK); wall(4620, -1.7, 2, G.conc, HARBOR); wall(5270, 2, 4, G.marble, STADIUM); wall(5920, 4, 5, G.conc, AIRPORT);
  return out;
}

// ---------------------------------------------------------------- the halls
const arcade = (R, y0, w, n) => { const P = []; for (let k = 0; k <= n; k++) { const a = Math.PI * (1 - k / n); P.push([Math.cos(a) * w / 2, y0 + Math.sin(a) * R]); } return P; };
/** the vault of a hall: [d, y] from the left wall over the ridge to the right one */
export const vaultOf = (z, F, n = 16) => { const { w, wall, top } = HALLS[z]; return Array.from({ length: n + 1 }, (_, k) => { const a = Math.PI * (1 - k / n); return [w * Math.cos(a), F + wall + (top - wall) * Math.sin(a)]; }); };
/** how high it is over the floor at d */
export const vaultAt = (z, d) => { const { w, wall, top } = HALLS[z], a = Math.min(1, Math.abs(d) / w); return wall + (top - wall) * Math.sqrt(1 - a * a); };

/** the underground: a platform as wide as a square, arches in both walls, behind them the trains */
function metro(piece, W, C, world) {
  const F = floorAt(1400), { w, wall } = HALLS[METRO], a0 = 1320, b0 = 1980, bay = 10, n = 66, low = world.low; void wall;
  for (let g = 0; g < 11; g++) {
    const p = a0 + g * 60, q = p + 60; piece(p, q, METRO, () => { lay(W, p, q, F, mirror([[0, 2.2, 0, G.tiles], [2.2, 2.5, 0, G.yellow], [2.5, 18.4, 0, G.tiles], [18.4, 19.3, 0, G.steel], [19.3, 19.6, 0, G.yellow], [19.6, w, 0, G.tiles, { side: G.conc }], [w, 30.6, -1.3, G.rails]])); }, { wet: true, noShade: 1, far: 300 });
    piece(p, q, METRO, () => {
      W.wet = false; const B = W.B; for (let k = g * 6; k < g * 6 + 6; k++) {
        const s0 = a0 + k * bay, s1 = s0 + bay, mid = s0 + bay / 2, tint = ['#ffffff', '#f4e8d0', '#e0f0f0'][Math.floor(k / 11) % 3], band = ['#c8242c', '#1f6ac8', '#2f8a4a', '#e8a01c'][Math.floor(k / 9) % 4];
        for (const e of [-1, 1]) {
          // the wall with its arch: a pier, the arch over the tracks, tiles over it
          const O = 3.7, H0 = 3.2, N = 8, A = Array.from({ length: N + 1 }, (_, i) => { const t = Math.PI * (1 - i / N); return [mid + Math.cos(t) * O, F + H0 + Math.sin(t) * O * 0.78]; }), T = [L.tilesM, 3.4, tint, 0.24, 0.4, 0.4]; for (const [x0, x1] of [[s0, mid - O], [mid + O, s1]]) W.along(x0, x1, e * w, F, F + H0, -e, T, { st: 20 });
          { W.m(T); const f = W.C.frame(mid), i0 = B.n, nn = [f.tz * e, 0, -f.tx * e], V = (s, y) => W.v(s, e * w, y, nn[0], 0, nn[2], (e > 0 ? -s : s) / 3.4, y / 3.4); const top = F + wall; for (let i = 0; i < N; i++) { const [sa, ya] = A[i], [sb, yb] = A[i + 1], j = B.n; V(sa, ya); V(sb, yb); V(sb, top); V(sa, top); if (e > 0) B.q(j, j + 3, j + 2, j + 1); else B.q(j, j + 1, j + 2, j + 3); } for (const [x0, x1] of [[s0, mid - O], [mid + O, s1]]) { const j = B.n; V(x0, F + H0); V(x1, F + H0); V(x1, top); V(x0, top); if (e > 0) B.q(j, j + 3, j + 2, j + 1); else B.q(j, j + 1, j + 2, j + 3); } void i0; }
          // (how thick the wall is, in its arches)
          { W.m([L.tilesM, 3.4, band, 0.3, 0.4, 0.4]); const pt = [[mid - O, F], ...A, [mid + O, F]]; for (let i = 0; i + 1 < pt.length; i++) { const [sa, ya] = pt[i], [sb, yb] = pt[i + 1], l = Math.hypot(sb - sa, yb - ya) || 1, ns = (yb - ya) / l, ny = -(sb - sa) / l, f = W.C.frame(mid), nx = f.tx * ns, nz = f.tz * ns, j = B.n; for (const [s, y, d] of [[sa, ya, w], [sb, yb, w], [sb, yb, w + 1.1], [sa, ya, w + 1.1]]) W.v(s, e * d, y, nx, ny, nz, d, i * 0.5); if (e > 0) B.q(j, j + 1, j + 2, j + 3); else B.q(j, j + 3, j + 2, j + 1); } }
          W.along(s0, s1, e * (w - 0.05), F + wall - 1.5, F + wall - 0.4, -e, [0, 1, band, 0.35, 0.4, 0.4], { st: 20 });
          // the tunnel behind: its wall with advertisements, its lamps
          W.along(s0, s1, e * 30.6, F - 1.3, F + 8, -e, [L.conc, 5, '#8a8a90', 0.9, 0.3, 0.3], { st: 20, k: 0.7 }); W.flat(s0, s1, e > 0 ? w : -30.6, e > 0 ? 30.6 : -w, F + 8, [L.conc, 5, '#5a5a60', 0.9, 0.3, 0.3], { under: 1, k: 0.6 });
          for (const r of [24.6, 26.1]) { const m = Math.sign(e) * r; W.m([0, 1, '#c8ccd4', 0.3, 0.4, 0.4]); B.p(0, '#b8bcc4', 0.3, 0.8); W.drawn(s0, s1, [[m - 0.07, F - 1.3], [m - 0.07, F - 1.12], [m + 0.07, F - 1.12], [m + 0.07, F - 1.3]], [0, 1, '#b8bcc4', 0.3, 0.4, 0.4], { st: 10 }); }
        }
        // the vault: coffers, a rib at each pier, two rows of lamps
        const Vt = vaultOf(METRO, F, low ? 10 : 16); W.drawn(s0, s1, Vt, [L.ledge, 5, ['#fff4e0', '#f0e8f4', '#e4f4f0'][Math.floor(k / 11) % 3], 0.7, 0.4, 0.4], { flip: 1, st: 5 });
        if (k % 1 === 0) W.rib(s0, 0.9, 0.55, [[-w, F + 0.02], [-w, F + 6], ...Vt, [w, F + 6], [w, F + 0.02]].map(([d, y]) => [d, y]).reverse(), band, 0.4, 0.2);
        for (const e of [-1, 1]) { const a = Math.PI * (0.5 - e * 0.17), d = w * Math.cos(a), y = F + wall + (HALLS[METRO].top - wall) * Math.sin(a) - 1.1, q = C.toWorld(mid, d), f = C.frame(mid); B.base(q.x, y, q.z, Math.atan2(f.tx, f.tz)); B.p(0, '#fff4d8', 0.4, 0, 3).at(0, 0, 0).slab(1.1, 0.14, 6.4, 0.05); B.lamp(0, -0.2, 0, '#ffe8c0', 7); B.p(0, '#c8a04a', 0.35, 0.6).at(0, 0.14, 0).slab(1.3, 0.16, 6.6, 0.05); for (const z of [-2.4, 2.4]) B.at(0, 0.8, z).cyl(0.05, 0.05, 1.4, 0, 5); B.at(); }
        // round mosaics and posters between the arches
        for (const e of [-1, 1]) { const q = C.toWorld(s0, e * (w - 0.72)), f = C.frame(s0); B.base(q.x, F, q.z, Math.atan2(f.tz * e, -f.tx * e)); if (k % 3 === 0) { B.p(L.mosaic, '#ffffff', 0.35, 0, 0.5).at(0, wall - 3.6, 0.1, 0, U).disc(1.5, 0, 26, 1, { f: [0, 0, 1, 1] }); B.p(0, '#c8a04a', 0.35, 0.7).ring(1.55, 0.12, 26, 6); } else { B.p(L.signs, '#ffffff', 0.4, 0, 1.3).at(0, wall - 3.2, 0.12).slab(3.0, 1.0, 0.1, 0.03, { f: part(5, 2, 6, 0.004) }); B.p(L.posters, '#ffffff', 0.5, 0, 0.7).at(0, 2.6, 0.05).slab(1.5, 2.0, 0.08, 0.02, { f: part((k + (e > 0 ? 2 : 0)) % 4, 2, 2, 0.01) }); } B.lamp(0, wall - 3.4, 1.2, '#ffe0a8', 2.6); B.at(); }
        B.base(0, 0, 0, 0);
      }
      // the two ends: a wall with the way through it, stairs that run up beside it
      for (const [s, f] of g === 0 ? [[a0 + 0.02, -1]] : g === 10 ? [[b0 - 0.02, 1]] : []) { const T = [L.tilesM, 3.4, '#ffffff', 0.24, 0.4, 0.4], X = 11.5, y0 = 0.6, y1 = 14.2; W.across(s, -w, w, F, y0, f, T); W.across(s, -w, -X, y0, y1, f, T); W.across(s, X, w, y0, y1, f, T); W.across(s, -w, w, y1, F + 26, f, T); for (const e of [-1, 1]) W.across(s, e > 0 ? w : -30.6, e > 0 ? 30.6 : -w, F - 1.3, F + 8, f, [L.conc, 5, '#1c1c22', 0.95, 0.1, 0.1], { k: 0.3 }); }
    }, { side: 1, noShade: 1, far: 300 });
  }
}
/** the museum: columns, a gallery on both sides, a roof of glass */
function museum(piece, W, C, world) {
  const F = 4, { w, wall, top } = HALLS[MUSEUM], a0 = 5270, b0 = 5920, low = world.low, bay = 13;
  for (let g = 0; g < 10; g++) {
    const p = a0 + g * 65, q = p + 65; piece(p, q, MUSEUM, () => lay(W, p, q, F, BANDS[MUSEUM]()), { noShade: 1, far: 300 });
    piece(p, q, MUSEUM, () => {
      W.wet = false; const B = W.B, room = ['#c8505a', '#3a7a8a', '#d8a84a', '#5a6ab0', '#7a9a5a'][Math.floor(g / 2)]; for (let k = 0; k < 5; k++) {
        const s0 = p + k * bay, s1 = s0 + bay, mid = s0 + bay / 2; for (const e of [-1, 1]) {
          W.along(s0, s1, e * w, F, F + 1.3, -e, [L.marble, 5, '#e8dcc8', 0.3, 0.4, 0.4]); W.along(s0, s1, e * w, F + 1.3, F + 8.4, -e, [L.fabric, 4, room, 0.85, 0.4, 0.4]); W.along(s0, s1, e * w, F + 9.6, F + wall, -e, [L.fabric, 4, room, 0.85, 0.4, 0.4], { k: 0.94 });
          W.drawn(s0, s1, [[e * w, F + 8.4], [e * (w - 0.5), F + 8.5], [e * (w - 0.9), F + 9.1], [e * (w - 0.9), F + 9.5], [e * w, F + 9.6]], [L.ledge, 3, '#fff8ea', 0.5, 0.4, 0.4], { flip: e < 0 }); W.drawn(s0, s1, [[e * w, F + wall - 0.7], [e * (w - 1.0), F + wall - 0.4], [e * (w - 1.4), F + wall + 0.3], [e * w, F + wall + 0.6]], [L.ledge, 3, '#fff8ea', 0.5, 0.4, 0.4], { flip: e < 0 });
          // what hangs on the walls: paintings in gold frames, each with its lamp
          const c = C.toWorld(mid, e * (w - 0.1)), f = C.frame(mid), V = g * 5 + k + (e > 0 ? 3 : 0); B.base(c.x, F, c.z, Math.atan2(f.tz * e, -f.tx * e)); for (const [x, y, s, h] of [[[-3.2, 4.8, 3.4, 3.2], [2.2, 4.4, 2.4, 2.8], [0.2, 13.0, 5, 3.2]], [[0, 4.9, 4.8, 4.2], [-2.6, 13.0, 2.6, 3.2], [2.4, 13.0, 2.6, 3.2]], [[-3.6, 4.6, 2.2, 2.6], [0, 5.2, 2.6, 3.4], [3.6, 4.6, 2.2, 2.6], [0, 13.2, 6.4, 3.6]]][V % 3]) { B.p(0, '#d8a83a', 0.35, 0.65).at(x, y, 0.1).slab(s + 0.5, h + 0.5, 0.2, 0.08); const w8 = (V * 3 + Math.round(x + 4)) % 8; B.p(w8 > 3 ? L.paint5 : L.paint4, '#ffffff', 0.6, 0, LOOKS.night ? 0.45 : 0.15).at(x, y, 0.21); const u = part(w8 & 3, 2, 2, 0.006); B.quad([-s / 2, -h / 2, 0], [s / 2, -h / 2, 0], [s / 2, h / 2, 0], [-s / 2, h / 2, 0], u); B.p(0, '#d8a83a', 0.35, 0.65).at(x, y + h / 2 + 0.6, 0.4).slab(s * 0.4, 0.1, 0.12, 0.02); B.lamp(x, y + h / 2 + 0.3, 0.6, '#ffe0a8', 2.6); } B.at();
          // a column between two bays
          const c2 = C.toWorld(s0, e * (w - 1.7)); B.base(c2.x, F, c2.z, 0); const n = low ? 10 : 18; B.p(L.marble, '#fff4e4', 0.3).at(0, 0.35, 0).slab(2.0, 0.7, 2.0, 0.05, { t: 3 }); B.p(L.ticks, '#fff8ee', 0.4).at().rings([[0.78, 0.7, 1, 0], [0.7, wall - 1.6, 1, 0]], n, { nu: 5, v1: 6 }); B.p(0, '#d8a83a', 0.35, 0.65).at().lathe([[0.72, wall - 1.7], [0.98, wall - 1.2], [1.05, wall - 1.0]], n); B.p(L.marble, '#fff4e4', 0.3).at(0, wall - 0.75, 0).slab(2.2, 0.5, 2.2, 0.05, { t: 3 }); B.at();
        }
        // the roof: iron and glass; the sky is seen through it
        const Vt = vaultOf(MUSEUM, F, low ? 8 : 12); W.rib(s0, 0.7, 0.5, Vt.slice().reverse(), '#3a5a58', 0.45, 0.4); W.rib(mid, 0.3, 0.3, Vt.slice().reverse(), '#3a5a58', 0.45, 0.4); for (let j = 1; j < Vt.length - 1; j++) { const [d, y] = Vt[j]; W.drawn(s0, s1, [[d - 0.09, y - 0.1], [d + 0.09, y - 0.1]], [0, 1, '#4a6a68', 0.45, 0.4, 0.4], { flip: 1, st: 13 }); }
        if (LOOKS.night || k % 2 === 0) { const c = C.toWorld(mid, 0), y = F + top - 3.4; B.base(c.x, y, c.z, 0); B.p(0, '#d8a83a', 0.35, 0.7).at(0, 1.6, 0).cyl(0.05, 0.05, 3.4, 0, 5).at(0, 0, 0).ring(2.0, 0.09, low ? 12 : 22, 5); B.ring(1.1, 0.07, 16, 5, { y: 0.6 }); for (let j = 0; j < 4; j++) B.at().tube([[Math.cos(j * U) * 2, 0, Math.sin(j * U) * 2], [0, 1.4, 0]], 0.04, 4); for (let j = 0; j < 12; j++) { const a = j * TAU / 12, r = j % 2 ? 2 : 1.1; B.p(0, '#fff0c8', 0.4, 0, LOOKS.night ? 3 : 1.4).at(Math.cos(a) * r, (j % 2 ? 0 : 0.6) + 0.28, Math.sin(a) * r).ball(0.14, 0.22, 0.14, 7, 5); } B.lamp(0, 0.3, 0, '#ffe0a0', LOOKS.night ? 9 : 4); B.at(); }
        B.base(0, 0, 0, 0);
      }
      for (const [s, f] of g === 0 ? [[a0 + 0.02, -1]] : g === 9 ? [[b0 - 0.02, 1]] : []) { const T = [L.marble, 5, '#f4e8d8', 0.35, 0.4, 0.4], X = 11, y1 = F + 15.4; W.across(s, -w, -X, F, y1, f, T); W.across(s, X, w, F, y1, f, T); W.across(s, -w, w, y1, F + 27, f, T); }
    }, { side: 1, noShade: 1, far: 300 });
  }
}
/** the car park: decks upon decks on both sides, beams over the middle */
function garage(piece, W, C, world) {
  const a0 = 2620, b0 = 3270, H = 3.6, top = 30, low = world.low, tones = ['#1f6ad0', '#ffc21c', '#2f9a6a', '#e8482c', '#7a4ac8', '#1f9aa8', '#ff8a3a', '#e83a8a', '#5a8a2f'];
  for (let g = 0; g < 10; g++) {
    const p = a0 + g * 65, q = p + 65; piece(p, q, GARAGE, () => {
      W.wet = false; const B = W.B, conc = [L.conc, 5, '#f4f0ea', 0.88, 0.4, 0.4]; for (let f = 0; f < 9; f++) { const y = 2 + f * H, tone = tones[f]; if (y > 2 + top) break; for (const e of [-1, 1]) {
        if (bayAt(p + 1, e)) continue; if (f) { W.flat(p, q, e > 0 ? 24 : -46, e > 0 ? 46 : -24, y, [L.park, 10.4, '#e8e8e8', 0.8, 0.4, 0.4], {}); W.flat(p, q, e > 0 ? 24 : -46, e > 0 ? 46 : -24, y - 0.45, conc, { under: 1, k: 0.72 }); }
        const y0 = y - (f ? 0.45 : 0.0); W.along(p, q, e * 24, y0, y + 1.05, -e, conc, { st: 13 }); W.along(p, q, e * 24.3, y, y + 1.05, e, conc, { st: 13, k: 0.8 }); W.flat(p, q, e > 0 ? 24 : -24.3, e > 0 ? 24.3 : -24, y + 1.05, [0, 1, tone, 0.5, 0.4, 0.4]); W.along(p, q, e * 23.96, y + 0.55, y + 1.0, -e, [0, 1, tone, 0.5, 0.4, 0.4], { st: 13 });
        W.along(p, q, e * 46, y, y + H - 0.45, -e, [0, 1, tone, 0.7, 0.4, 0.4], { k: 0.62, st: 13 });
      } }
      // where there are no decks: a yard, open to the sky; its walls carry stripes and a big number
      for (const e of [-1, 1]) { if (!bayAt(p + 1, e)) continue; const d0 = e > 0 ? 24 : -46, d1 = e > 0 ? 46 : -24, wide = 7.6; for (let j = 0; j * wide < top + 1; j++) W.along(p, q, e * 46, 2 + j * wide, Math.min(2 + top + 1.05, 2 + (j + 1) * wide), -e, j % 2 ? [L.conc, 5, '#f4f0ea', 0.88, 0.4, 0.4] : [0, 1, tones[(g + j) % 9], 0.7, 0.4, 0.4], { st: 13, k: 0.9 });
        for (const [s, f] of [[p, -1], [q, 1]]) { W.across(s, d0, d1, 2, 2 + top + 1.05, f, conc); const c = C.toWorld(s, e * 35), fr = C.frame(s); B.base(c.x, floorAt(s + 1) + 9, c.z, Math.atan2(-fr.tx * f, -fr.tz * f)); B.p(L.stick, '#ffffff', 0.6, 0, LOOKS.night ? 0.5 : 0.05).at(0, 0, 0.12); B.quad([-5, -5, 0], [5, -5, 0], [5, 5, 0], [-5, 5, 0], part((g + (f > 0 ? 3 : 11)) % 2 ? 11 : 3, 4, 4, 0.01)); B.at(); } B.base(0, 0, 0, 0); }
      // columns, tubes of light, numbers (over there x runs against d)
      for (let k = 0; k < 5; k++) { const s = p + 6.5 + k * 13, f = C.frame(s), yaw = Math.atan2(f.tx, f.tz); for (const e of [-1, 1]) { if (bayAt(s, e)) continue; const c = C.toWorld(s, e * 25.2); B.base(c.x, 2, c.z, yaw); B.p(L.conc, '#ffffff', 0.88).at(0, top / 2, 0).box(1.0, top, 1.0, 0, { t: 3 }); for (let j = 0; j < 9; j++) { const y = j * H; if (j % 2 === k % 2 && y + 2 < top) { B.p(L.stick, '#ffffff', 0.5).at(e * 0.52, y + 2.0, 0, e * U); B.quad([-0.45, -0.45, 0], [0.45, -0.45, 0], [0.45, 0.45, 0], [-0.45, 0.45, 0], part((j + k) % 2 ? 11 : 3, 4, 4, 0.01)); } if (!low || j % 2) { B.p(0, '#f0f8ff', 0.4, 0, LOOKS.night ? 3 : 1.6).at(-e * 6, y + H - 0.62, 0).box(9, 0.12, 0.3, 0); if (j % 2 === 0) B.lamp(-e * 3, y + H - 0.7, 0, '#e0f0ff', LOOKS.night ? 6 : 2.5); } } B.at(); } }
      // beams over the middle, each with its lamps and its sign
      for (let k = 0; k < 2; k++) { const s = p + 16 + k * 32.5, c = C.toWorld(s, 0), f = C.frame(s), y = 2 + top + 0.2; B.base(c.x, y, c.z, Math.atan2(f.tx, f.tz)); B.p(L.conc, '#ffffff', 0.85).at(0, 0, 0).box(49, 1.4, 1.2, 0.05, { t: 3 }); B.p(0, tones[(g + k) % 9], 0.5).at(0, -0.72, 0).box(49, 0.1, 1.24, 0); for (const x of [-15, -5, 5, 15]) { B.p(0, '#f4f8ff', 0.4, 0, LOOKS.night ? 3 : 1.4).at(x, -0.9, 0).box(5, 0.2, 0.5, 0); B.lamp(x, -1.1, 0, '#e8f4ff', LOOKS.night ? 9 : 4); } B.at(); }
      for (const s of [p + 32.5]) W.flat(s - 7, s + 7, -24, 24, 2 + top + 0.9, conc, { under: 1, k: 0.75 });
      B.base(0, 0, 0, 0);
    }, { side: 1, noShade: 1, far: 380 });
  }
  void b0;
}
/** the stands of the stadium: two tiers full of people, a roof over them that hangs on white ribs, boards of light along the grass */
function stadium(piece, W, C, world) {
  const F = floorAt(4700), a0 = 4636, b0 = 5252, low = world.low, seats = [L.seats, 4, '#ffffff', 0.8, 0.5, 0.4], white = [0, 1, '#f4f6f8', 0.45, 0.4, 0.4], conc = [L.conc, 5, '#f4f0ea', 0.85, 0.4, 0.4], n = 11, len = (b0 - a0) / n, one = [[31.2, 1.7], [45, 9.6]], two = [[44, 12.2], [60, 23.6]];
  for (let g = 0; g < n; g++) { const p = a0 + g * len, q = p + len; piece(p, q, STADIUM, () => { const B = W.B; for (const e of [-1, 1]) {
    const side = (P) => (e > 0 ? P.map(([d, y]) => [d, F + y]) : P.map(([d, y]) => [-d, F + y])), draw = (P, M, o = {}) => W.drawn(p, q, side(P), M, { st: 11, flip: (e < 0) !== !!o.back, ...o });
    W.along(p, q, e * 29.8, F, F + 1.3, -e, [L.marq, 5.2, '#ffffff', 0.4, 0.5, 0.4], { v: [0.25 * (g % 4) + 0.01, 0.25 * (g % 4) + 0.24], st: 11, g: 1.7 }); W.flat(p, q, e > 0 ? 29.8 : -31.2, e > 0 ? 31.2 : -29.8, F + 1.3, conc, { st: 11 }); W.along(p, q, e * 31.2, F + 1.3, F + 1.7, -e, conc, { st: 11 });
    draw(one, seats); W.along(p, q, e * 45, F + 9.6, F + 11.0, -e, conc, { st: 11, k: 0.7 }); W.flat(p, q, e > 0 ? 44 : -45, e > 0 ? 45 : -44, F + 11.0, conc, { under: 1, k: 0.6, st: 11 }); W.along(p, q, e * 44, F + 11.0, F + 12.2, -e, [L.marq, 4.8, '#ffffff', 0.4, 0.5, 0.4], { v: [0.25 * ((g + 2) % 4) + 0.01, 0.25 * ((g + 2) % 4) + 0.24], st: 11, g: 1.7 }); draw(two, seats); W.along(p, q, e * 60, F + 23.6, F + 27.4, -e, white, { st: 11, k: 0.8 });
    W.along(p, q, e * 62, F, F + 27.4, e, conc, { st: 11 }); // (what one sees from outside)
    draw([[62, 27.4], [50, 29.6], [36, 30.4]], white, { back: 1 }); draw([[62, 26.9], [50, 29.1], [36, 29.9]], [0, 1, '#dfe6ee', 0.6, 0.4, 0.4]); W.along(p, q, e * 36, F + 29.9, F + 30.4, -e, [0, 1, e > 0 ? '#1f6ad0' : '#e8342c', 0.4, 0.4, 0.4], { st: 11, g: LOOKS.night ? 1.6 : 0.1 });
    for (let k = 0; k < 4; k++) { const s = p + (k + 0.5) * len / 4, c = C.toWorld(s, 0), f = C.frame(s); // steps between the seats, ribs, lamps under the roof
      W.drawn(s - 0.6, s + 0.6, side(one.map(([d, y]) => [d, y + 0.07])), [L.escst, 1.2, '#e8ecf0', 0.7, 0.4, 0.4], { st: 2, flip: e < 0, turn: 1 }); W.drawn(s - 0.6, s + 0.6, side(two.map(([d, y]) => [d, y + 0.07])), [L.escst, 1.2, '#e8ecf0', 0.7, 0.4, 0.4], { st: 2, flip: e < 0, turn: 1 });
      B.base(c.x, F, c.z, Math.atan2(f.tx, f.tz)); B.shade(1).p(0, '#ffffff', 0.45, 0.1); const X = (d) => -e * d; if (!low || k % 2) B.at().tube([[X(62.4), 0, 0], [X(62.6), 24, 0], [X(60), 32, 0], [X(48), 32.6, 0], [X(36), 30.6, 0]], 0.34, low ? 4 : 6); B.p(0, '#fffbe8', 0.3, 0, LOOKS.night ? 3 : 1).at(X(37.6), 29.7, 0).box(1.6, 0.16, 2.4, 0); if (LOOKS.night) B.lamp(0, -0.3, 0, '#eaf4ff', 10); B.at(); }
    // (how it is closed at both ends)
    for (const [s, f] of g === 0 ? [[a0, 1]] : g === n - 1 ? [[b0, -1]] : []) { const E = [[29.8, 1.3], [31.2, 1.7], [45, 9.6], [45.01, 13], [60, 23.6], [62, 27.4]]; W.m(conc, 0.95); const fr = C.frame(s); for (let i = 0; i + 1 < E.length; i++) { const j = B.n; for (const [d, y] of [[E[i][0], 0], [E[i + 1][0], 0], E[i + 1], E[i]]) W.v(s, e * d, F + y, -fr.tx * f, 0, -fr.tz * f, d / 5, y / 5); if ((e > 0) === (f > 0)) B.q(j, j + 1, j + 2, j + 3); else B.q(j, j + 3, j + 2, j + 1); } }
  } }, { side: 1, wet: false }); }
}
void [arcade, HARBOR, PARK];
export { G as STUFF, Way };
