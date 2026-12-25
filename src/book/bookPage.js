// THE LIVING BOOK: the pages themselves, and the painted sky over them.
//   Each chapter is one long page that lies a little higher than the last: the
//     edge between them shows all the pages in between. To the sides a page
//     turns up, as the leaves of an open book do;
//   the sky is a dome of paper: a wash of colours, one picture of the chapter
//     over it, a sun cut out of card; from one chapter to the next it changes.
import * as THREE from 'three';
import { L } from './bookTex.js';
import { Paper } from './bookMesh.js';
import { ZONES, S_END, smooth, DESK, FOREST, APPLE, SEA, INK, COMIC, ORIGAMI, SPACE, SKETCH, LAST } from './bookConfig.js';

export const WIDE = 112, FLAT = 72;
/** how much higher the page lies at d (it turns up to its edges) */
export const rise = (d) => { const a = Math.max(0, Math.abs(d) - FLAT) / (WIDE - FLAT); return a * a * 21; };
/** where a chapter ends */
export const endOf = (z) => (z + 1 < ZONES.length ? ZONES[z + 1].s0 : S_END + 170);

// what is printed on the page of a chapter: [picture, metres of it, colour in the middle, colour at the edges, second picture (3.2 times as large), how strong, glow]
const PAGE = {
  [FOREST]: [L.meadow, 26, '#f4ffe0', '#a8d890', L.text, 0.62, 0],
  [APPLE]: [L.meadow, 26, '#ffeeb0', '#e8b058', L.text, 0.55, 0],
  [SEA]: [L.waves, 15, '#c8f0f8', '#5ab0d0', L.wash, 0.7, 0],
  [INK]: [L.paper, 20, '#ffffff', '#e8e6e0', L.text, 0.95, 0],
  [ORIGAMI]: [L.paper, 4, '#fff6ee', '#f4a8c0', L.star6, 0.5, 0],
  [SPACE]: [L.stars, 34, '#ccd4ff', '#a08cf4', L.nebula, 0.35, 0.6],
  [SKETCH]: [L.grid, 13, '#ffffff', '#eef4ff', L.doodle, 0.85, 0],
  [LAST]: [L.orna, 22, '#fff4dc', '#e8b870', L.text, 0.6, 0],
};
const COLS = [-112, -104, -96, -88, -80, -72, -48, -24, 0, 24, 48, 72, 80, 88, 96, 104, 112];
const hex = (c) => { const k = parseInt(c.slice(1), 16); return [k >> 16, (k >> 8) & 255, k & 255]; };
const mixC = (a, b, k) => { const p = hex(a), q = hex(b); return '#' + p.map((x, i) => Math.round(x + (q[i] - x) * k).toString(16).padStart(2, '0')).join(''); };

/** [{ z, a, b, geo }]: the page of each chapter with the edge it begins at (the first: the wood of the desk) */
export function pageGeometries(C) {
  const B = new Paper(), out = [], UP = [0, 1, 0];
  const at = (s, d, y) => { const p = C.toWorld(s, d); return [p.x, y, p.z]; };
  for (let z = FOREST; z <= LAST; z++) {
    const a = ZONES[z].s0, b = endOf(z), F = ZONES[z].floor, F0 = ZONES[z - 1].floor;
    B.reset();
    if (z === COMIC) panels(B, C, a, b, F);
    else {
      const [l1, t, c0, c1, l2, k, glow] = PAGE[z], n = Math.ceil((b - a) / 6), n0 = B.n;
      for (let i = 0; i <= n; i++) {
        const s = a + ((b - a) * i) / n;
        for (const d of COLS) {
          B.p(l1, mixC(c0, c1, smooth(20, 100, Math.abs(d))), 1, k, glow); B.R = l2;      // (the page's own meaning: the second picture, how strong it is)
          B.shade(1 - 0.24 * smooth(FLAT, WIDE, Math.abs(d)));
          const q = 21 * 2 * Math.max(0, Math.abs(d) - FLAT) / (WIDE - FLAT) ** 2 * Math.sign(d), f = C.frame(s), l = Math.hypot(1, q), out1 = [-f.tz, f.tx];      // (d: to the right)
          B.v(...at(s, d, F + rise(d)), -out1[0] * q / l, 1 / l, -out1[1] * q / l, d / t, s / t);
        }
      }
      const K = COLS.length; for (let i = 0; i < n; i++) for (let j = 0; j + 1 < K; j++) { const p = n0 + i * K + j; B.q(p, p + 1, p + K + 1, p + K); }
      fixUp(B, n0);
    }
    // the edge it begins at: a pack of pages over the last chapter's
    {
      const f = C.frame(a), y0 = z === FOREST ? 1.7 : F0, n0 = B.n; B.p(L.edges, z === INK ? '#e8e6e2' : '#fff2d4', 1, 0, 0); B.R = L.white; B.shade(0.92);
      for (const d of COLS) for (const e of [0, 1]) B.v(...at(a, d, (e ? F : y0) + rise(d)), -f.tx, 0, -f.tz, d / 12, (e ? F - y0 : 0) / 8);
      for (let j = 0; j + 1 < COLS.length; j++) { const p = n0 + j * 2; B.q(p, p + 1, p + 3, p + 2); }
      fixTo(B, n0, [-f.tx, 0, -f.tz]); B.shade(1);
    }
    out.push({ z, a, b, geo: B.geometry() });
  }
  // the desk: the wood goes on into the haze
  B.reset(); const m = C.toWorld(230, 0), S = 760, N = 16; B.p(L.wood, '#f0dcc0', 1, 0.3, 0); B.R = L.wash;
  { const n0 = B.n, yaw = -C.heading(290), cs = Math.cos(yaw), sn = Math.sin(yaw); for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = (i / N * 2 - 1) * S, w = (j / N * 2 - 1) * S; B.v(m.x + x, 0, m.z + w, ...UP, (cs * x - sn * w) / 30, (sn * x + cs * w) / 30); } for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const p = n0 + i * (N + 1) + j; B.q(p, p + 1, p + N + 2, p + N + 1); } fixUp(B, n0); }
  out.unshift({ z: DESK, a: -400, b: ZONES[FOREST].s0, geo: B.geometry() });
  return out;
}
/** every triangle from the corner n0 on turned to look the way its corners' normals do */
function fixUp(B, n0) { fixTo(B, n0, null); }
function fixTo(B, n0, dir) {
  const { P, N, I } = B;
  for (let k = 0; k < B.ni; k += 3) {
    const [a, b, c] = [I[k], I[k + 1], I[k + 2]]; if (a < n0) continue;
    const u = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]], v = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]], n = dir || [N[a * 4], N[a * 4 + 1], N[a * 4 + 2]];
    if ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] < 0) { I[k + 1] = c; I[k + 2] = b; }
  }
}
// the page of the comic: panels in their frames, white between them
function panels(B, C, a, b, F) {
  const ROW = 38, G = 0.9, n = Math.round((b - a) / ROW), h = (b - a) / n, col = ['#ffd21f', '#7fd0ff', '#ff8fa8', '#a8f0a0', '#c8a8ff', '#ffb060', '#fff6c8', '#8ff0e0'];
  const CUT = [[-112, -30, 34, 112], [-112, 6, 112], [-112, -48, 20, 112], [-112, -12, 56, 112], [-112, -36, 112]];
  const grid = (s0, s1, d0, d1, f) => {
    const D = [d0, ...COLS.filter((d) => d > d0 + 1 && d < d1 - 1), d1], K = D.length, m = Math.max(1, Math.round((s1 - s0) / 7)), n0 = B.n;
    for (let i = 0; i <= m; i++) for (const d of D) { const s = s0 + ((s1 - s0) * i) / m, p = C.toWorld(s, d); B.v(p.x, F + rise(d), p.z, 0, 1, 0, f ? f[0] + (f[2] - f[0]) * ((d - d0) / (d1 - d0)) : 0, f ? f[1] + (f[3] - f[1]) * ((s - s0) / (s1 - s0)) : 0); }
    for (let i = 0; i < m; i++) for (let j = 0; j + 1 < K; j++) { const p = n0 + i * K + j; B.q(p, p + 1, p + K + 1, p + K); }
    fixUp(B, n0);
  };
  for (let i = 0; i < n; i++) {
    const s0 = a + i * h, cut = CUT[(i * 3) % CUT.length];
    B.p(L.white, '#ffffff', 1); B.R = L.white; grid(s0, s0 + G, -112, 112); grid(s0 + h - G, s0 + h, -112, 112);
    for (let j = 0; j + 1 < cut.length; j++) {
      const d0 = cut[j], d1 = cut[j + 1]; B.p(L.white, '#ffffff', 1); B.R = L.white; grid(s0 + G, s0 + h - G, d0, d0 + G); grid(s0 + G, s0 + h - G, d1 - G, d1);
      B.p(L.panel, col[(i * 3 + j * 5) % col.length], 1); B.R = L.white; grid(s0 + G, s0 + h - G, d0 + G, d1 - G, [0.004, 0.004, 0.996, 0.996]);
    }
  }
}

// ---------------------------------------------------------------- the sky of card
// top, mid: the wash; pic: [picture, times round, times up, how strong]; add: it shines (0: it is printed); sun: [size, length of its rays, colour, how it stands out]
export const SKY = [
  { top: '#33231a', mid: '#b88a5c', pic: [L.bokeh, 8, 2.1, 0.7], add: 1, picC: '#ffe0b0', sun: [0, 0, '#ffffff', 0] },
  { top: '#5ab4e4', mid: '#d8f0ea', pic: [L.wash, 5, 1.6, 0.38], add: 0, picC: '#ffffff', sun: [0.085, 0.5, '#ffd84a', 1] },
  { top: '#e8683a', mid: '#ffd890', pic: [L.wash, 4, 1.4, 0.6], add: 0, picC: '#fff0d8', sun: [0.15, 0.35, '#ffb02a', 1] },
  { top: '#2a9ac8', mid: '#c4f0ec', pic: [L.arcs, 14, 5, 0.35], add: 0, picC: '#ffffff', sun: [0.1, 0.55, '#fff0a0', 1] },
  { top: '#b8b6b0', mid: '#f6f5f1', pic: [L.hatch, 9, 3, 0.55], add: 0, picC: '#ffffff', sun: [0.11, 0, '#ffffff', 1] },
  { top: '#1c8cff', mid: '#a8e4ff', pic: [L.dots, 16, 6, 0.42], add: 0, picC: '#ffffff', sun: [0.12, 0.7, '#ffe02a', 1] },
  { top: '#f49ab4', mid: '#fff0e4', pic: [L.arcs, 12, 4, 0.4], add: 0, picC: '#ffffff', sun: [0.14, 0, '#f0484a', 1] },
  { top: '#0a0a2c', mid: '#3a2a78', pic: [L.nebula, 4, 1.5, 0.95], add: 1, picC: '#ffffff', sun: [0.05, 0.4, '#fff4d8', 1] },
  { top: '#dfe8f4', mid: '#fbfbf8', pic: [L.grid, 10, 3.6, 0.9], add: 0, picC: '#ffffff', sun: [0.09, 0.8, '#ffc83a', 1] },
  { top: '#c87a34', mid: '#fff0c8', pic: [L.wash, 4, 1.4, 0.5], add: 0, picC: '#ffffff', sun: [0.12, 0.45, '#ffe28a', 1] },
];
const V = (c) => { const [r, g, b] = hex(c); return new THREE.Vector3(r / 255, g / 255, b / 255); };
export function skyDome(tex) {
  const u = {
    uTex: tex, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uCover: { value: 0 }, uFogColor: { value: new THREE.Color() }, uFogMix: { value: 1 }, time: { value: 0 },
    uTop: { value: [V('#ffffff'), V('#ffffff')] }, uMid: { value: [V('#ffffff'), V('#ffffff')] }, uPicC: { value: [V('#ffffff'), V('#ffffff')] }, uDiscC: { value: [V('#ffffff'), V('#ffffff')] },
    uPic: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uDisc: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uMix: { value: 0 },
  };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: u,
    vertexShader: `varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `precision highp sampler2DArray; uniform sampler2DArray uTex; uniform vec3 uTop[2], uMid[2], uPicC[2], uDiscC[2], uFogColor, uSunDir; uniform vec4 uPic[2], uDisc[2]; uniform float uMix, uFogMix, time; varying vec3 vDir;
vec3 sky(vec3 d, float az, float r, float an, vec3 top, vec3 mid, vec4 pic, vec3 picC, vec4 sn, vec3 discC) {
  float h = max(d.y, 0.0), e = asin(clamp(d.y, -1.0, 1.0)); vec3 c = mix(mid, top, smoothstep(0.02, 0.8, h));
  vec3 p = textureLod(uTex, vec3(az * pic.y, e * pic.z * 0.6366, pic.x), 0.0).rgb * picC; float k = pic.w * (1.0 - smoothstep(0.62, 0.93, h));
  c = sn.w > 0.5 ? c + p * p * k * 1.25 * smoothstep(0.0, 0.1, h) : c * mix(vec3(1.0), p, k);
  if (sn.x > 0.0) {     // a disc of card, a zigzag round it, both with their shade
    float tri = abs(fract(an * 2.8648) - 0.5) * 2.0, R = sn.x, w = 0.0022, z1 = R * (1.16 + sn.y * tri), r2 = r;
    float sh = smoothstep(z1 + 0.02, z1 - 0.004, r2) * step(0.001, sn.y) + smoothstep(R + 0.03, R, r2) * (1.0 - step(0.001, sn.y));
    c *= 1.0 - 0.1 * sh; if (sn.y > 0.0) c = mix(c, mix(discC, vec3(1.0), 0.45), smoothstep(z1 + w, z1 - w, r) * 0.95);
    c *= 1.0 - 0.13 * smoothstep(R + 0.02, R, r); c = mix(c, discC * (0.97 + 0.03 * p.g), smoothstep(R + w, R - w, r));
  }
  return c;
}
void main() {
  vec3 d = normalize(vDir); float az = atan(d.x, d.z) * 0.15915494 + 0.5;
  vec3 U1 = normalize(cross(vec3(0.0, 1.0, 0.001), uSunDir)), V1 = cross(uSunDir, U1); float r = acos(clamp(dot(d, uSunDir), -1.0, 1.0)), an = atan(dot(d, U1), dot(d, V1)) + 3.14159265;
  vec3 c = uMix < 0.999 ? sky(d, az, r, an, uTop[0], uMid[0], uPic[0], uPicC[0], uDisc[0], uDiscC[0]) : vec3(0.0);
  if (uMix > 0.001) c = mix(c, sky(d, az, r, an, uTop[1], uMid[1], uPic[1], uPicC[1], uDisc[1], uDiscC[1]), uMix);
  c = mix(c, uFogColor, exp(-max(d.y, 0.0) * 11.0) * uFogMix);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m); mesh.frustumCulled = false; mesh.renderOrder = 1000; // (last of all that is solid: worked out only where nothing stands before it)
  const set = (i, q) => {
    u.uTop.value[i].copy(V(q.top)); u.uMid.value[i].copy(V(q.mid)); u.uPicC.value[i].copy(V(q.picC)); u.uDiscC.value[i].copy(V(q.sun[2]));
    u.uPic.value[i].set(...q.pic); u.uDisc.value[i].set(q.sun[0], q.sun[1], q.sun[3], q.add);
  };
  let pair = '';
  /** the sky at s: between two chapters both */
  const place = (s) => {
    let z = 0; for (let k = 1; k < ZONES.length; k++) if (s >= ZONES[k].s0 - 40) z = k;
    const k = z ? smooth(ZONES[z].s0 - 40, ZONES[z].s0 + 20, s) : 1, a = Math.max(0, z - 1), key = a + ',' + z;
    if (key !== pair) { pair = key; set(0, SKY[a]); set(1, SKY[z]); }
    u.uMix.value = k;
  };
  place(0);
  return { mesh, place };
}
