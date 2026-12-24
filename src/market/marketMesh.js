// THE SUPERMARKET: one material for everything in it, and a small workshop
// that builds the things straight into one mesh: boxes with soft edges, tins,
// bottles, balls, rods. A corner carries its colour, which picture it wears
// (a layer of marketTex.js), how rough, how much of a metal it is and how much
// it glows. So a whole stretch of the store is a single draw, and a stretch is
// built when the hero comes near and thrown away behind him.
import * as THREE from 'three';
import { RIM } from '../real/platforms.js';
import { L } from './marketTex.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- the material
/** o.lite: without highlights (low quality); o.rim: the soft light on the edges of the steps; tex: { value } */
export function marketMaterial(tex, o = {}) {
  const m = o.lite ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
  if (o.double) m.side = THREE.DoubleSide;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTex = tex; sh.uniforms.uT = o.time || { value: 0 };
    sh.vertexShader = `uniform float uT; attribute vec2 aUv; attribute vec4 aCol, aMat;
varying vec2 vTuv; varying vec4 vCol; flat varying vec4 vMat;
` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  vTuv = aUv; if (aMat.x == ${L.belt}.0) vTuv.y -= fract(uT * 0.8); vCol = vec4(aCol.rgb * aCol.rgb, aCol.a); vMat = vec4(aMat.x + 0.5, aMat.yz / 255.0, aMat.w / 40.0);`);
    let fs = `uniform mediump sampler2DArray uTex;
varying vec2 vTuv; varying vec4 vCol; flat varying vec4 vMat;
` + sh.fragmentShader
      .replace('#include <map_fragment>', `vec4 tx = texture(uTex, vec3(vTuv, floor(vMat.x)), -0.5);
  diffuseColor.rgb = vCol.rgb * tx.rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMat.y, 0.06, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.z;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * vMat.w;')
      .replace('#include <aomap_fragment>', `float ao = vCol.a;
  reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= 0.35 + 0.65 * ao;
  #ifdef STANDARD
    reflectedLight.indirectSpecular *= ao * ao;
  #endif`);
    // the relief of a picture: its light parts stand out (only near: further off it would only flicker)
    if (!o.lite) fs = fs.replace('#include <normal_fragment_maps>', `{
    float hh = dot(tx.rgb, vec3(0.3, 0.55, 0.15)) * tx.a, far = 1.0 - smoothstep(9.0, 26.0, vViewPosition.z);
    if (far > 0.0 && tx.a > 0.0) {
      vec2 dh = vec2(dFdx(hh), dFdy(hh)) * 0.055 * far;
      vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
      float det = dot(sx, r1);
      normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
    }
  }`);
    if (o.rim) {
      sh.uniforms.uRimColor = RIM.color; sh.uniforms.uRim = RIM.strength;
      fs = 'uniform vec3 uRimColor; uniform float uRim;\n' + fs.replace('#include <opaque_fragment>', `{
    float rk = 1.0 - max(0.0, dot(normalize(vViewPosition), normal)); rk *= rk; rk *= rk;
    outgoingLight += uRimColor * uRim * rk * (0.12 + 0.5 * diffuseColor.rgb);
  }
  #include <opaque_fragment>`);
    }
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => 'market' + (o.lite ? 'L' : 'S') + (o.rim ? 'R' : '') + (o.double ? 'D' : '');
  return m;
}

// ---------------------------------------------------------------- the workshop
// a box: 8 corners, each with a vertex for each of its three faces; the soft
// edges and corners join them
const CORN = []; for (let i = 0; i < 8; i++) CORN.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
const FACE_I = [], EDGE_I = [];
{
  const P = (c, a, b = 0.1) => [0, 1, 2].map((k) => CORN[c][k] * (k === a ? 1 : 1 - b)), id = (c, a) => c * 3 + a;
  const push = (out, list) => {
    const [p, q, r] = list.map(([c, a]) => P(c, a)), n = [(q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])];
    const ok = n[0] * (p[0] + q[0] + r[0]) + n[1] * (p[1] + q[1] + r[1]) + n[2] * (p[2] + q[2] + r[2]) > 0, v = list.map(([c, a]) => id(c, a));
    out.push(v[0], ok ? v[1] : v[2], ok ? v[2] : v[1]);
  };
  const quad = (out, a, b, c, d) => { push(out, [a, b, c]); push(out, [a, c, d]); };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const cs = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => CORN[i][a] === s);   // (in the order 00 10 01 11)
    quad(FACE_I, [cs[0], a], [cs[1], a], [cs[3], a], [cs[2], a]);
  }
  for (let e = 0; e < 3; e++) for (let i = 0; i < 8; i++) if (CORN[i][e] < 0) { const j = i | (1 << e), [a, b] = [0, 1, 2].filter((k) => k !== e); quad(EDGE_I, [i, a], [j, a], [j, b], [i, b]); }
  for (let i = 0; i < 8; i++) push(EDGE_I, [[i, 0], [i, 1], [i, 2]]);
}
const COS = new Map();
const ringOf = (n) => { if (!COS.has(n)) COS.set(n, Array.from({ length: n + 1 }, (_, k) => [Math.cos((k / n) * TAU), Math.sin((k / n) * TAU)])); return COS.get(n); };
const hexes = new Map(), tc = new THREE.Color();
/** a colour as the corners carry it (its square root: more steps in the dark) */
export function hexOf(c) {
  if (hexes.has(c)) return hexes.get(c);
  tc.set(c);
  const v = [tc.r, tc.g, tc.b].map((x) => Math.round(Math.sqrt(Math.min(1, Math.max(0, x))) * 255));
  hexes.set(c, v);
  return v;
}

export class Mesher {
  constructor() { this.cap = 0; this.icap = 0; this.grow(4096, 9000); this.reset(); }
  grow(nv, ni) {
    const more = (a, C, n) => { const b = new C(n); if (a) b.set(a); return b; };
    if (nv > this.cap) { this.cap = Math.max(nv, Math.ceil(this.cap * 1.6)); const n = this.cap; this.P = more(this.P, Float32Array, n * 3); this.N = more(this.N, Int8Array, n * 4); this.U = more(this.U, Float32Array, n * 2); this.C = more(this.C, Uint8Array, n * 4); this.M = more(this.M, Uint8Array, n * 4); }
    if (ni > this.icap) { this.icap = Math.max(ni, Math.ceil(this.icap * 1.6)); this.I = more(this.I, Uint32Array, this.icap); }
  }
  reset() { this.n = 0; this.ni = 0; this.base(0, 0, 0, 0); this.p(0, '#ffffff'); this.ao = 255; this.ao0 = null; return this; }
  // ---- where: the frame of the thing (base) and of the piece in it (at)
  base(x, y, z, yaw = 0) { this.bx = x; this.by = y; this.bz = z; this.bc = Math.cos(yaw); this.bs = Math.sin(yaw); return this.at(0, 0, 0); }
  at(x = 0, y = 0, z = 0, yaw = 0, rx = 0, rz = 0) {
    // (turned about z, then x, then y, as THREE's 'YXZ')
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    const m = [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, -sx, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx], { bc, bs } = this;
    this.m = [bc * m[0] + bs * m[6], bc * m[1] + bs * m[7], bc * m[2] + bs * m[8], m[3], m[4], m[5], -bs * m[0] + bc * m[6], -bs * m[1] + bc * m[7], -bs * m[2] + bc * m[8]];
    this.tx = this.bx + bc * x + bs * z; this.ty = this.by + y; this.tz = this.bz - bs * x + bc * z;
    return this;
  }
  // ---- of what: a picture (0: none), a colour, rough, metal, glow
  p(layer, col = '#ffffff', rough = 0.6, metal = 0, glow = 0) { this.L = layer; this.col = typeof col === 'string' ? hexOf(col) : col; this.R = Math.round(rough * 255); this.Me = Math.round(metal * 255); this.G = Math.round(Math.min(6.3, glow) * 40); return this; }
  state() { return { L: this.L, col: this.col, R: this.R, Me: this.Me, G: this.G }; }
  set(s) { this.L = s.L; this.col = s.col; this.R = s.R; this.Me = s.Me; this.G = s.G; return this; }
  /** the shade of what lies deep between things (0..1) */
  shade(k) { this.ao = Math.round(k * 255); return this; }
  v(x, y, z, nx, ny, nz, u, v) {
    if (this.n >= this.cap) this.grow(this.n + 1, 0);
    const n = this.n++, m = this.m, P = this.P, N = this.N, C = this.C, M = this.M;
    P[n * 3] = this.tx + m[0] * x + m[1] * y + m[2] * z; P[n * 3 + 1] = this.ty + m[3] * x + m[4] * y + m[5] * z; P[n * 3 + 2] = this.tz + m[6] * x + m[7] * y + m[8] * z;
    N[n * 4] = 127 * (m[0] * nx + m[1] * ny + m[2] * nz); N[n * 4 + 1] = 127 * (m[3] * nx + m[4] * ny + m[5] * nz); N[n * 4 + 2] = 127 * (m[6] * nx + m[7] * ny + m[8] * nz);
    this.U[n * 2] = u; this.U[n * 2 + 1] = v;
    C[n * 4] = this.col[0]; C[n * 4 + 1] = this.col[1]; C[n * 4 + 2] = this.col[2]; C[n * 4 + 3] = this.ao;
    M[n * 4] = this.L; M[n * 4 + 1] = this.R; M[n * 4 + 2] = this.Me; M[n * 4 + 3] = this.G;
    return n;
  }
  t(a, b, c) { if (this.ni + 3 > this.icap) this.grow(0, this.ni + 3); const I = this.I; I[this.ni++] = a; I[this.ni++] = b; I[this.ni++] = c; }
  q(a, b, c, d) { this.t(a, b, c); this.t(a, c, d); }

  /** a box w × h × d with soft edges b. o.t: metres one picture covers; o.f: [u0, v0, u1, v1] the picture on every face (o.on: only 'y' or 'xz' has it);
   *  o.cap: { L, col, R, Me, G } what top and bottom are made of; o.noB: without a bottom */
  box(w, h, d, b = 0.04, o = {}) {
    const H = [w / 2, h / 2, d / 2], n0 = this.n, bb = Math.min(b, H[0] * 0.7, H[1] * 0.7, H[2] * 0.7), t = o.t || 2, f = o.f, st = o.cap ? this.state() : null, ou = o.u || 0, ov = o.v || 0;
    for (let i = 0; i < 8; i++) for (let a = 0; a < 3; a++) {
      const s = CORN[i], x = s[0] * (H[0] - (a === 0 ? 0 : bb)), y = s[1] * (H[1] - (a === 1 ? 0 : bb)), z = s[2] * (H[2] - (a === 2 ? 0 : bb));
      let u, v, r = f;
      if (o.cap && a === 1) { this.set(o.cap); r = o.cap.f; } else if (o.on && (o.on === 'y') !== (a === 1)) r = null;
      if (r) {
        // (the picture upright on the sides, and seen from behind the hero on the top)
        const fu = a === 0 ? -s[0] * s[2] : a === 2 ? s[2] * s[0] : -s[0], fv = a === 1 ? s[2] * s[1] : s[1];
        u = r[0] + (r[2] - r[0]) * (fu + 1) / 2; v = r[1] + (r[3] - r[1]) * (fv + 1) / 2;
      } else if (a === 1) { u = x / t + ou; v = z / t + ov; } else if (a === 0) { u = (z * -s[0]) / t + ou; v = y / t + ov; } else { u = (x * s[2]) / t + ou; v = y / t + ov; }
      this.v(x, y, z, a === 0 ? s[0] : 0, a === 1 ? s[1] : 0, a === 2 ? s[2] : 0, u, v);
      if (st && a === 1) this.set(st);
    }
    const I = FACE_I, from = 0;
    for (let k = from; k < I.length; k += 3) { if (o.noB && k >= 12 && k < 18) continue; this.t(n0 + I[k], n0 + I[k + 1], n0 + I[k + 2]); }
    if (bb > 0.004) {
      // (a lid of something else: the soft edges stay what the sides are)
      const n1 = this.n, e = (i) => (st && i % 3 === 1 ? n1 + (i - 1) / 3 : n0 + i);
      if (st) for (let i = 0; i < 8; i++) { const c = CORN[i], x = c[0] * (H[0] - bb), z = c[2] * (H[2] - bb); this.v(x, c[1] * H[1], z, 0, c[1], 0, f ? (f[0] + f[2]) / 2 : x / t + ou, f ? f[c[1] > 0 ? 3 : 1] : z / t + ov); }
      for (let k = 0; k < EDGE_I.length; k += 3) this.t(e(EDGE_I[k]), e(EDGE_I[k + 1]), e(EDGE_I[k + 2]));
    }
    return this;
  }
  /** something turned: rings [r, y, nr, ny] from the bottom up. nu: how often the picture goes round; v0..v1 (or o.t metres) up the side */
  rings(list, seg, o = {}) {
    const R = ringOf(seg), n0 = this.n, nu = o.nu || 1, u0 = o.u0 || 0, y0 = list[0][1], y1 = list[list.length - 1][1], K = list.length;
    const v0 = o.v0 || 0, v1 = o.v1 === undefined ? 1 : o.v1;
    for (let k = 0; k <= seg; k++) for (const [r, y, nr, ny] of list) {
      const [c, s] = R[k];
      this.v(c * r, y, s * r, c * nr, ny, s * nr, u0 - (k / seg) * nu, o.t ? y / o.t : v0 + (v1 - v0) * ((y - y0) / ((y1 - y0) || 1)));
    }
    for (let k = 0; k < seg; k++) for (let i = 0; i < K - 1; i++) {
      const a = n0 + k * K + i, b = a + K;
      if (list[i][0] > 1e-5) this.t(a, a + 1, b);
      if (list[i + 1][0] > 1e-5) this.t(a + 1, b + 1, b);
    }
    return this;
  }
  /** a flat round lid at the height y, up (or down); its picture: the whole layer across it, or o.t metres, or a cell o.f */
  disc(r, y, seg, up = 1, o = {}) {
    const R = ringOf(seg), n0 = this.n, f = o.f || [0, 0, 1, 1], uv = (x, z) => (o.t ? [x / o.t, z / o.t] : [f[0] + (f[2] - f[0]) * (0.5 - x * 0.496), f[1] + (f[3] - f[1]) * (0.5 + z * 0.496)]);
    const c = o.t ? [0, 0] : uv(0, 0), ri = o.ri || 0;
    if (!ri) this.v(0, y, 0, 0, up, 0, c[0], c[1]);
    for (let k = 0; k <= seg; k++) {
      const [cs, sn] = R[k], p = o.t ? uv(cs * r, sn * r) : uv(cs, sn);
      this.v(cs * r, y, sn * r, 0, up, 0, p[0], p[1]);
      if (ri) { const q = o.t ? uv(cs * ri, sn * ri) : uv(cs * ri / r, sn * ri / r); this.v(cs * ri, y, sn * ri, 0, up, 0, q[0], q[1]); }
    }
    for (let k = 0; k < seg; k++) {
      if (ri) { const a = n0 + k * 2; if (up > 0) this.q(a, a + 1, a + 3, a + 2); else this.q(a, a + 2, a + 3, a + 1); }
      else if (up > 0) this.t(n0, n0 + 2 + k, n0 + 1 + k); else this.t(n0, n0 + 1 + k, n0 + 2 + k);
    }
    return this;
  }
  /** a tin: r0 at the bottom, r1 at the top, soft rims b. o.cap: what its lids are made of (with .t or .f for their picture); o.noB */
  cyl(r0, r1, h, b = 0.04, seg = 16, o = {}) {
    const bb = Math.max(0, Math.min(b, r0 * 0.5, r1 * 0.5, h * 0.4)), H = h / 2, l = Math.hypot(h, r0 - r1) || 1, nr = h / l, ny = (r0 - r1) / l, st = this.state();
    const n0 = this.n, R = ringOf(seg), y = o.y || 0;
    this.rings([[r0, y - H + bb, nr, ny], [r1, y + H - bb, nr, ny]], seg, o);
    const cap = o.cap;
    for (const up of o.noB ? [1] : [-1, 1]) {
      const r = (up > 0 ? r1 : r0) - bb, n1 = this.n;
      if (cap) this.set(cap);
      this.disc(r, y + up * H, seg, up, { t: cap ? cap.t : o.t || 2, f: cap && cap.f, ri: o.ri });
      if (cap) this.set(st);
      if (bb > 0.003 && !o.ri) {
        let m = n1 + 1;
        if (cap) { m = this.n; const v = up > 0 ? (o.v1 === undefined ? 1 : o.v1) : o.v0 || 0; for (let k = 0; k <= seg; k++) this.v(R[k][0] * r, y + up * H, R[k][1] * r, 0, up, 0, (o.u0 || 0) - (k / seg) * (o.nu || 1), v); }
        for (let k = 0; k < seg; k++) { const a = n0 + k * 2 + (up > 0 ? 1 : 0), c = m + k; if (up > 0) this.q(a, c, c + 1, a + 2); else this.q(a, a + 2, c + 1, c); }
      }
    }
    return this;
  }
  /** an outline turned round: points [r, y] from the bottom up; bends of more than ~50° are kept as edges */
  lathe(pts, seg = 16, o = {}) {
    const n = pts.length, nor = [];
    for (let i = 0; i + 1 < n; i++) { const dr = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], l = Math.hypot(dr, dy) || 1; nor.push([dy / l, -dr / l]); }
    let run = [[...pts[0], ...nor[0]]];
    const y0 = pts[0][1], y1 = pts[n - 1][1], span = (y1 - y0) || 1, a0 = o.v0 || 0, a1 = o.v1 === undefined ? 1 : o.v1;
    const flush = () => { this.rings(run, seg, { ...o, v0: a0 + (a1 - a0) * (run[0][1] - y0) / span, v1: a0 + (a1 - a0) * (run[run.length - 1][1] - y0) / span }); };
    for (let i = 1; i < n; i++) {
      const p = nor[i - 1], q = nor[i];
      if (!q) { run.push([...pts[i], ...p]); break; }
      if (p[0] * q[0] + p[1] * q[1] > 0.62) { const l = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1; run.push([...pts[i], (p[0] + q[0]) / l, (p[1] + q[1]) / l]); } else { run.push([...pts[i], ...p]); flush(); run = [[...pts[i], ...q]]; }
    }
    flush();
    return this;
  }
  /** a ball (or an egg) */
  ball(rx, ry, rz, seg = 14, rows = 8, o = {}) {
    const R = ringOf(seg), n0 = this.n, nu = o.nu || 1, a0 = o.a0 === undefined ? -Math.PI / 2 : o.a0, a1 = o.a1 === undefined ? Math.PI / 2 : o.a1;
    for (let j = 0; j <= rows; j++) { const e = a0 + ((a1 - a0) * j) / rows, ce = Math.max(0, Math.cos(e)), se = Math.sin(e); for (let k = 0; k <= seg; k++) { const [c, s] = R[k], nx = (c * ce) / rx, ny = se / ry, nz = (s * ce) / rz, l = Math.hypot(nx, ny, nz) || 1; this.v(c * ce * rx, se * ry, s * ce * rz, nx / l, ny / l, nz / l, -(k / seg) * nu, j / rows * (o.nv || 1)); } }
    for (let j = 0; j < rows; j++) for (let k = 0; k < seg; k++) { const a = n0 + j * (seg + 1) + k, b = a + seg + 1; if (j > 0 || a0 > -1.5) this.t(a, b, a + 1); if (j < rows - 1 || a1 < 1.5) this.t(a + 1, b, b + 1); }
    return this;
  }
  /** a rod or a bent pipe through points [x, y, z] */
  tube(pts, r, seg = 6, o = {}) {
    const K = pts.length, n0 = this.n, R = ringOf(seg);
    let ux = 0, uy = 0, uz = 0, len = 0;
    for (let i = 0; i < K; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(K - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], l = Math.hypot(tx, ty, tz) || 1, d = [tx / l, ty / l, tz / l];
      if (!i) { const ax = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; ux = ax[1] * d[2] - ax[2] * d[1]; uy = ax[2] * d[0] - ax[0] * d[2]; uz = ax[0] * d[1] - ax[1] * d[0]; } else len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
      const k = ux * d[0] + uy * d[1] + uz * d[2]; ux -= k * d[0]; uy -= k * d[1]; uz -= k * d[2];
      const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m;
      const wx = d[1] * uz - d[2] * uy, wy = d[2] * ux - d[0] * uz, wz = d[0] * uy - d[1] * ux, rr = typeof r === 'function' ? r(i / (K - 1)) : r;
      for (let q = 0; q <= seg; q++) { const [c, s] = R[q], nx = ux * c + wx * s, ny = uy * c + wy * s, nz = uz * c + wz * s; this.v(pts[i][0] + nx * rr, pts[i][1] + ny * rr, pts[i][2] + nz * rr, nx, ny, nz, (q / seg) * (o.nu || 1), len / (o.t || 1)); }
    }
    for (let i = 0; i + 1 < K; i++) for (let q = 0; q < seg; q++) { const a = n0 + i * (seg + 1) + q, b = a + seg + 1; this.q(a, a + 1, b + 1, b); }
    if (!o.open) for (const e of [0, K - 1]) {
      const p = pts[e], q = pts[e ? K - 2 : 1], l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1, d = [(p[0] - q[0]) / l, (p[1] - q[1]) / l, (p[2] - q[2]) / l], n1 = this.n, m0 = n0 + e * (seg + 1);
      // (the end closed with a point set out a little: round, and a triangle a side)
      const rr = typeof r === 'function' ? r(e ? 1 : 0) : r;
      this.v(p[0] + d[0] * rr * 0.4, p[1] + d[1] * rr * 0.4, p[2] + d[2] * rr * 0.4, d[0], d[1], d[2], 0.5, 0);
      for (let k = 0; k < seg; k++) if (e) this.t(m0 + k, m0 + k + 1, n1); else this.t(m0 + k + 1, m0 + k, n1);
    }
    return this;
  }
  ring(R, r, seg = 20, s2 = 6, o = {}) {
    const A = ringOf(seg), B = ringOf(s2), n0 = this.n, y = o.y || 0;
    for (let k = 0; k <= seg; k++) for (let j = 0; j <= s2; j++) { const [c, s] = A[k], [cb, sb] = B[j]; this.v(c * (R + r * cb), y + r * sb, s * (R + r * cb), c * cb, sb, s * cb, (k / seg) * (o.nu || 1), j / s2); }
    for (let k = 0; k < seg; k++) for (let j = 0; j < s2; j++) { const a = n0 + k * (s2 + 1) + j, b = a + s2 + 1; this.q(a, a + 1, b + 1, b); }
    return this;
  }
  /** a flat piece: four corners [x, y, z] anticlockwise, and its picture */
  quad(a, b, c, d, f = [0, 0, 1, 1]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.v(...a, nx, ny, nz, f[0], f[1]); this.v(...b, nx, ny, nz, f[2], f[1]); this.v(...c, nx, ny, nz, f[2], f[3]); this.v(...d, nx, ny, nz, f[0], f[3]);
    this.q(i, i + 1, i + 2, i + 3);
    return this;
  }
  get tris() { return this.ni / 3; }
  /** what was built, as a mesh to draw */
  geometry() {
    const n = this.n, g = new THREE.BufferGeometry(), A = (arr, k, norm) => new THREE.BufferAttribute(arr.slice(0, n * k), k, norm);
    g.setAttribute('position', A(this.P, 3)); g.setAttribute('normal', A(this.N, 4, true)); g.setAttribute('aUv', A(this.U, 2)); g.setAttribute('aCol', A(this.C, 4, true)); g.setAttribute('aMat', A(this.M, 4));
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.I.subarray(0, this.ni)) : this.I.slice(0, this.ni), 1));
    g.computeBoundingSphere();
    return g;
  }
}
