// THE LIVING BOOK: one material for everything in it, and the workshop that
// cuts, folds and glues the paper. It is the workshop of the supermarket
// (marketMesh.js) with what paper needs: flat shapes cut out of card with
// their pale edge, boxes and drums whose edges are drawn (white where they are
// cut, black where they are inked), and THE FOLD: every corner knows the line
// it is folded at, and at which place of the way it stands up. So the pages
// open in front of the hero in the vertex shader alone, and nothing of it is
// worked out again from frame to frame.
import * as THREE from 'three';
import { RIM } from '../real/platforms.js';
import { Mesher, hexOf } from '../market/marketMesh.js';
import { OPEN } from './bookConfig.js';

const TAU = Math.PI * 2;
// what a corner's fold is: it stands up as a step, as a picture beside the way,
// it comes down on a string, or it is a wave and goes to and fro
export const FOLD = { STEP: 1, SIDE: 2, HANG: 3, WAVE: 4 };

// ---------------------------------------------------------------- the material
/** tex, time, open (how far the steps and the pictures stand up), hero, dot: { value }
 *  o.lite: without relief; o.rim: the soft light on the edges of the steps; o.page: the page itself (two pictures);
 *  fx: { value: Vector4 }: drawn flat (0..1), with dots instead of lines, not yet coloured in, - */
export function bookMaterial(u, o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
  if (o.double) m.side = THREE.DoubleSide;
  const fx = o.fx || { value: new THREE.Vector4() };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTex: u.tex, uT: u.time, uOpen: u.open, uHero: u.hero, uDot: u.dot, uFx: fx });
    sh.vertexShader = `uniform float uT; uniform vec2 uOpen; attribute vec2 aUv; attribute vec4 aCol, aMat, aFold;
varying vec2 vTuv; varying vec4 vCol; varying vec3 vWp, vPen; flat varying vec4 vMat;
` + sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  vec3 pFold = position; float code = floor(length(aFold.xy) + 0.5);
  if (code > 0.5) {
    vec2 fd = aFold.xy / code;
    if (code < 3.5) {
      float ft = code < 1.5 ? (uOpen.x - aFold.w) / ${OPEN.STEP_W.toFixed(1)} : (uOpen.y - aFold.w) / ${OPEN.SIDE_W.toFixed(1)};
      if (ft < 1.0) {
        ft = max(ft, 0.0);
        float k = 1.0 - cos(ft * 7.5) * exp(-ft * 5.0) * (1.0 - ft), h = pFold.y - aFold.z;
        if (code < 2.5) {
          float a = (1.0 - k) * 1.53, cs = cos(a), sn = sin(a);
          pFold.xz += fd * h * sn; pFold.y = aFold.z + h * cs + 0.02;
          float na = dot(objectNormal.xz, fd), ny = objectNormal.y;
          objectNormal.xz += fd * (na * cs + ny * sn - na); objectNormal.y = ny * cs - na * sn;
        } else pFold.y += (1.0 - k) * 46.0;
      }
    } else {
      float p = uT * 0.9 + aFold.w;
      pFold.xz += fd * sin(p) * 1.5; pFold.y += (cos(p * 1.0) - 1.0) * 0.28;
    }
  }`).replace('#include <begin_vertex>', `vec3 transformed = pFold;
  vTuv = aUv; vCol = vec4(aCol.rgb * aCol.rgb, aCol.a); vMat = vec4(aMat.x + 0.5, aMat.yz / 255.0, aMat.w / 40.0); vPen = position;
  vec4 wpB = vec4(pFold, 1.0);
  #ifdef USE_INSTANCING
    wpB = instanceMatrix * wpB;
  #endif
  vWp = (modelMatrix * wpB).xyz;`);
    let fs = `uniform mediump sampler2DArray uTex; uniform vec4 uFx; uniform vec3 uHero; uniform float uDot;
varying vec2 vTuv; varying vec4 vCol; varying vec3 vWp, vPen; flat varying vec4 vMat;
// strokes of a pen: lines that lie on the things themselves, as wide as the shade is deep; further off fewer of them
float pen(vec3 p, float d, float k) {
  float f = 8.0 * exp2(-floor(log2(max(d, 1.0) * 0.11))), u = dot(p, vec3(0.62, 0.74, 0.42)) * f, w = abs(fract(u) - 0.5) * 2.0, e = fwidth(u) * 2.0 + 0.02;
  return 1.0 - smoothstep(k - e, k + e, w);
}
float dotted(float k) { vec2 q = gl_FragCoord.xy / uDot; q = fract(vec2(q.x + q.y, q.x - q.y) * 0.7071) - 0.5; float r = length(q); return 1.0 - smoothstep(k - 0.09, k + 0.09, r * 1.35); }
` + sh.fragmentShader
      .replace('#include <map_fragment>', o.page ? `vec4 tx = texture(uTex, vec3(vTuv, floor(vMat.x)));
  vec3 tx2 = texture(uTex, vec3(vTuv * 0.31 + 0.17, floor(vMat.y * 255.0 + 0.5))).rgb;
  diffuseColor.rgb = vCol.rgb * tx.rgb * mix(vec3(1.0), tx2, vMat.z);` : `vec4 tx = texture(uTex, vec3(vTuv, floor(vMat.x)), -0.5);
  diffuseColor.rgb = vCol.rgb * tx.rgb;`)
      .replace('#include <roughnessmap_fragment>', o.page ? 'float roughnessFactor = 0.96;' : 'float roughnessFactor = clamp(vMat.y, 0.06, 1.0);')
      .replace('#include <metalnessmap_fragment>', o.page ? 'float metalnessFactor = 0.0;' : 'float metalnessFactor = vMat.z;')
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
    if (o.rim) { sh.uniforms.uRimColor = RIM.color; sh.uniforms.uRim = RIM.strength; fs = 'uniform vec3 uRimColor; uniform float uRim;\n' + fs; }
    fs = fs.replace('#include <opaque_fragment>', `{
    ${o.rim ? `float rk = 1.0 - max(0.0, dot(normalize(vViewPosition), normal)), r4 = rk * rk * rk * rk;
    outgoingLight += uRimColor * uRim * r4 * (0.12 + 0.5 * diffuseColor.rgb) * (1.0 - uFx.x);` : 'float r4 = 0.0;'}
    if (uFx.x + uFx.z > 0.0) {
      vec3 W = vec3(0.3, 0.59, 0.11); float dl = max(dot(diffuseColor.rgb, W), 0.03), lit = dot(outgoingLight - totalEmissiveRadiance, W) / dl, shade = 1.0 - smoothstep(0.32, 1.02, lit), dist = vViewPosition.z;
      if (uFx.x > 0.0) {       // drawn: flat colours, the shade in strokes or in dots
        float k = uFx.y > 0.5 ? dotted(shade * 0.92) : pen(vPen, dist, shade * 0.72);
        vec3 flat1 = diffuseColor.rgb * 1.5, dark = uFx.y > 0.5 ? flat1 * vec3(0.42, 0.36, 0.62) : flat1 * 0.1;
        outgoingLight = mix(outgoingLight, mix(flat1, dark, k * step(0.04, shade)) * (1.0 - 0.75 * smoothstep(0.3, 0.6, r4)) + totalEmissiveRadiance, uFx.x);
      }
      if (uFx.z > 0.0) {       // not coloured in yet: pencil on white, except round the hero
        float a = atan(vWp.z - uHero.z, vWp.x - uHero.x), r = distance(vWp, uHero) + 1.3 * sin(a * 5.0 + 1.0) + 0.8 * sin(a * 11.0 + vWp.y * 1.3), far = smoothstep(17.0, 23.0, r) * uFx.z;
        float tone = clamp(shade * 0.7 + (1.0 - dl) * 0.5${o.page ? ' - 0.3' : ''}, 0.0, 1.0), g = pen(vPen, dist, tone);
        vec3 raw = mix(vec3(1.32, 1.31, 1.27) * (0.82 + 0.18 * dl), vec3(0.13, 0.14, 0.18), g * 0.8 + 0.2 * step(dl, 0.06));
        raw *= 1.0 - 0.6 * smoothstep(0.3, 0.6, r4);
        outgoingLight = mix(outgoingLight, raw, far);
      }
    }
  }
  #include <opaque_fragment>`);
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => 'book' + (o.lite ? 'L' : 'S') + (o.rim ? 'R' : '') + (o.page ? 'P' : '') + (o.double ? 'D' : '');
  return m;
}

// ---------------------------------------------------------------- shapes to cut out
const flat = new WeakMap();
/** the triangles of an outline (kept: the same shape is cut many times) */
function cutOf(pts) {
  let q = flat.get(pts);
  if (!q) {
    const v = pts.map(([x, y]) => new THREE.Vector2(x, y)), hs = (pts.holes || []).map((h) => h.map(([x, y]) => new THREE.Vector2(x, y)));
    let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], r = pts[(i + 1) % pts.length]; a += p[0] * r[1] - r[0] * p[1]; }
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    q = { tri: THREE.ShapeUtils.triangulateShape(v, hs), all: pts.concat(...(pts.holes || [])), ccw: a > 0, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
    // (each triangle turned to face forward)
    q.tri = q.tri.map(([i, j, k]) => { const [A, B, C] = [q.all[i], q.all[j], q.all[k]]; return (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0 ? [i, j, k] : [i, k, j]; });
    flat.set(pts, q);
  }
  return q;
}
const shapes = new Map();
/** an outline from a path of the kind "M x y L x y C … Q … Z" (made once) */
export function shape(d, n = 7) {
  const key = n + d; if (shapes.has(key)) return shapes.get(key);
  const T = d.match(/[MLCQZHV]|-?[\d.]+/g), out = []; let i = 0, x = 0, y = 0, c = 'M', rings = [out], cur = out;
  const num = () => parseFloat(T[i++]);
  while (i < T.length) {
    if (/[A-Z]/.test(T[i])) c = T[i++];
    if (c === 'M') { if (cur.length) { cur = []; rings.push(cur); } x = num(); y = num(); cur.push([x, y]); c = 'L'; } else if (c === 'L') { x = num(); y = num(); cur.push([x, y]); } else if (c === 'H') { x = num(); cur.push([x, y]); } else if (c === 'V') { y = num(); cur.push([x, y]); } else if (c === 'Q') { const a = num(), b = num(), e = num(), f = num(); for (let k = 1; k <= n; k++) { const t = k / n, s = 1 - t; cur.push([s * s * x + 2 * s * t * a + t * t * e, s * s * y + 2 * s * t * b + t * t * f]); } x = e; y = f; } else if (c === 'C') { const a = num(), b = num(), p = num(), q = num(), e = num(), f = num(); for (let k = 1; k <= n; k++) { const t = k / n, s = 1 - t; cur.push([s * s * s * x + 3 * s * s * t * a + 3 * s * t * t * p + t * t * t * e, s * s * s * y + 3 * s * s * t * b + 3 * s * t * t * q + t * t * t * f]); } x = e; y = f; } else if (c === 'Z') { const a = cur[0], b = cur[cur.length - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) cur.pop(); }
  }
  const p = rings[0]; if (rings.length > 1) p.holes = rings.slice(1);
  shapes.set(key, p); return p;
}
const made = new Map(), once = (k, fn) => { if (!made.has(k)) made.set(k, fn()); return made.get(k); };
/** an outline given by its distance from the middle all round (made once) */
export const roundShape = (key, n, r) => once(key, () => Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU, q = r(a, k); return [Math.cos(a) * q, Math.sin(a) * q]; }));
export const starShape = (n, r1 = 0.45, a0 = Math.PI / 2) => once(`star${n},${r1},${a0}`, () => Array.from({ length: n * 2 }, (_, k) => { const r = k % 2 ? r1 : 1, a = a0 + (k * Math.PI) / n; return [Math.cos(a) * r, Math.sin(a) * r]; }));
export const flowerShape = (n, d = 0.16, seg = 6) => roundShape(`fl${n},${d}`, n * seg, (a) => 1 - d + d * Math.abs(Math.cos((a * n) / 2)) * 1);
export const gearShape = (n, d = 0.16) => once(`gear${n}`, () => { const o = []; for (let k = 0; k < n; k++) for (const [e, r] of [[-0.32, 1 - d], [-0.2, 1], [0.2, 1], [0.32, 1 - d]]) { const a = ((k + e) / n) * TAU; o.push([Math.cos(a) * r, Math.sin(a) * r]); } return o; });
export { once };

// ---------------------------------------------------------------- the workshop
// (the four corners of each side of a box, in turn: the axis, the lower side and the upper)
const BOX = [0, 1, 2].map((a) => [0, 1].map((s) => { const c = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => ((i >> a) & 1) === s); return [c[0], c[1], c[3], c[2]].map((i) => i * 3 + a); }));
/** do two flat outlines [u, v, u, v ...] lie over each other (by more than 4 mm)? */
function lap(A, B) {
  for (let t = 0; t < 2; t++) {
    const Q = t ? B : A, n = Q.length;
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n; let x = Q[j + 1] - Q[i + 1], y = Q[i] - Q[j]; const l = Math.hypot(x, y); if (l < 1e-4) continue; x /= l; y /= l;
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let k = 0; k < A.length; k += 2) { const e = A[k] * x + A[k + 1] * y; if (e < a0) a0 = e; if (e > a1) a1 = e; } for (let k = 0; k < B.length; k += 2) { const e = B[k] * x + B[k + 1] * y; if (e < b0) b0 = e; if (e > b1) b1 = e; }
      if (a1 < b0 + 0.004 || b1 < a0 + 0.004) return false;
    }
  }
  return true;
}

export class Paper extends Mesher {
  grow(nv, ni) {
    const old = this.cap;
    super.grow(nv, ni);
    if (this.cap !== old || !this.F) { const f = new Float32Array(this.cap * 4); if (this.F) f.set(this.F); this.F = f; }
  }
  reset() { this.fold(); this.rim('#ffffff'); return super.reset(); }
  /** what comes now is folded: over its top towards (dx, dz), at the height y0 of the page, up when the opening has come to s0 */
  fold(code = 0, yaw = 0, y0 = 0, s0 = 0) { this.f0 = Math.sin(yaw) * code; this.f1 = Math.cos(yaw) * code; this.f2 = y0; this.f3 = s0; return this; }
  /** the colour of the edges (white: cut paper; black: ink) */
  rim(col, rough = 0.8, glow = 0) { this.ed = { L: 0, col: hexOf(col), R: Math.round(rough * 255), Me: 0, G: Math.round(glow * 40) }; return this; }
  v(x, y, z, nx, ny, nz, u, v) {
    const n = super.v(x, y, z, nx, ny, nz, u, v), F = this.F, k = n * 4;
    F[k] = this.f0; F[k + 1] = this.f1; F[k + 2] = this.f2; F[k + 3] = this.f3;
    return n;
  }
  geometry() {
    const g = super.geometry();
    g.setAttribute('aFold', new THREE.BufferAttribute(this.F.slice(0, this.n * 4), 4));
    return g;
  }
  /** a box with drawn edges, b wide. o.top: [layer, colour, rough, metal, glow] of its top (and bottom); o.t: metres a picture covers; o.f: a cell on the sides; o.tf: on the top; o.noB */
  slab(w, h, d, b = 0.045, o = {}) {
    const H = [w / 2, h / 2, d / 2], bb = Math.min(b, H[0] * 0.5, H[1] * 0.5, H[2] * 0.5), st = this.state(), t = o.t || 2.4, I = [H[0] - bb, H[1] - bb, H[2] - bb];
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
      if (a === 1 && s < 0 && o.noB) continue;
      const f = a === 1 ? o.tf : o.f;
      if (a === 1 && o.top) this.p(...o.top); else this.set(st);
      const n0 = this.n;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = a === 0 ? [s * H[0], j * I[1], -s * i * I[2]] : a === 1 ? [-i * I[0], s * H[1], s * j * I[2]] : [s * i * I[0], j * I[1], s * H[2]];
        const u = f ? f[0] + (f[2] - f[0]) * (i + 1) / 2 : (a === 0 ? -s * p[2] : a === 1 ? -s * p[0] : s * p[0]) / t + (o.u || 0), v = f ? f[1] + (f[3] - f[1]) * (j + 1) / 2 : (a === 1 ? p[2] : p[1]) / t + (o.v || 0);
        this.v(...p, a === 0 ? s : 0, a === 1 ? s : 0, a === 2 ? s : 0, u, v);
      }
      this.apart(n0, 4, a === 0 ? s : 0, a === 1 ? s : 0, a === 2 ? s : 0);
      this.q(n0, n0 + 1, n0 + 2, n0 + 3);
    }
    if (bb > 0.004) {
      this.set(this.ed); const q = 0.7071;
      const E = (P, n) => { // (a strip between two faces, turned outwards)
        const i = this.n; for (const p of P) this.v(...p, ...n, 0, 0);
        const [A, B, C] = P, x = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), y = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), z = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        if (x * n[0] + y * n[1] + z * n[2] > 0) this.q(i, i + 1, i + 2, i + 3); else this.q(i, i + 3, i + 2, i + 1);
      };
      const K = []; // (the strips the corners lie between)
      for (const s of [-1, 1]) for (const r of [-1, 1]) {
        if (!(o.noB && s < 0)) { K.push([s, r, this.n]); E([[H[0] * r, I[1] * s, -I[2]], [H[0] * r, I[1] * s, I[2]], [I[0] * r, H[1] * s, I[2]], [I[0] * r, H[1] * s, -I[2]]], [q * r, q * s, 0]); E([[-I[0], I[1] * s, H[2] * r], [I[0], I[1] * s, H[2] * r], [I[0], H[1] * s, I[2] * r], [-I[0], H[1] * s, I[2] * r]], [0, q * s, q * r]); }
        E([[H[0] * s, -I[1], I[2] * r], [H[0] * s, I[1], I[2] * r], [I[0] * s, I[1], H[2] * r], [I[0] * s, -I[1], H[2] * r]], [q * s, 0, q * r]);
      }
      // the corners themselves, between the strips (no hole to look in through)
      for (const [s, r, i] of K) for (const e of [-1, 1]) { const a = i + (e > 0 ? 1 : 0), b = i + (e > 0 ? 2 : 3), c = K.find((k) => k[0] === s && k[1] === e)[2] + 4 + (r > 0 ? 1 : 0); if (s * r * e > 0) this.t(a, b, c); else this.t(a, c, b); }
      this.set(st);
    }
    return this;
  }
  /** a drum: r0 below, r1 above, h high, its rims drawn b wide. o.top: what its lid is made of; o.f: the cell on the lid; o.t: metres on the lid instead; o.nu, o.v1: the picture round it; o.y */
  drum(r0, r1, h, b = 0.045, seg = 18, o = {}) {
    const st = this.state(), y0 = (o.y || 0) - h / 2, y1 = y0 + h, bb = Math.min(b, h * 0.3), l = Math.hypot(h, r0 - r1) || 1, nr = h / l, ny = (r0 - r1) / l, at = (y) => r0 + ((r1 - r0) * (y - y0)) / h;
    this.rings([[at(y0 + bb), y0 + bb, nr, ny], [at(y1 - bb), y1 - bb, nr, ny]], seg, { nu: o.nu || 1, v0: o.v0 || 0, v1: o.v1 === undefined ? 1 : o.v1, u0: o.u0 });
    this.set(this.ed); this.rings([[at(y1 - bb), y1 - bb, 1, 0.2], [r1 - bb * 0.6, y1, 0.3, 1]], seg);
    if (!o.noB) this.rings([[r0 - bb * 0.6, y0, 0.3, -1], [at(y0 + bb), y0 + bb, 1, -0.2]], seg);
    this.set(st); if (o.top) this.p(...o.top);
    this.disc(r1 - bb * 0.6, y1, seg, 1, { f: o.f, t: o.t });
    if (!o.noB) { if (o.bot) this.p(...o.bot); else this.set(this.ed); this.disc(r0 - bb * 0.6, y0, seg, -1, o.bot ? { f: o.f, t: o.t } : { t: 2 }); }
    this.set(st); return this;
  }
  /** cut out of card, standing (in the plane one looks at from +z), the outline times (sx, sy) (a negative one: mirrored), th thick. o.back: what its back is made of; o.t: metres a picture covers, else o.f: the cell laid over the whole of it; o.one: no back; o.shift: how far (x, y) it is moved */
  cut(pts, sx, sy, th = 0.12, o = {}) {
    const c = cutOf(pts), st = this.state(), z = th / 2, mir = sx * sy < 0, [bx0, by0, bx1, by1] = c.box, f = o.f || [0, 0, 1, 1], ox = o.shift ? o.shift[0] : 0, oy = o.shift ? o.shift[1] : 0;
    const uv = (x, y) => (o.t ? [x * sx / o.t, y * sy / o.t] : [f[0] + ((f[2] - f[0]) * (x - bx0)) / (bx1 - bx0), f[1] + ((f[3] - f[1]) * (y - by0)) / (by1 - by0)]);
    for (const s of o.one ? [1] : [1, -1]) {
      if (s < 0 && o.back) this.p(...o.back);
      const n0 = this.n; for (const [x, y] of c.all) { const [a, b] = uv(x, y); this.v(x * sx + ox, y * sy + oy, s * z, 0, 0, s, s < 0 ? -a : a, b); }
      this.apart(n0, c.all.length, 0, 0, s);
      for (const [i, j, k] of c.tri) if (s > 0 !== mir) this.t(n0 + i, n0 + j, n0 + k); else this.t(n0 + i, n0 + k, n0 + j);
    }
    if (th > 0.001) {
      this.set(this.ed);
      const ring = (list, inner) => {
        const n = list.length, i0 = this.n, dir = (c.ccw ? 1 : -1) * (inner ? -1 : 1);
        let ccw = 0; if (inner) { for (let i = 0; i < n; i++) { const p = list[i], q = list[(i + 1) % n]; ccw += p[0] * q[1] - q[0] * p[1]; } }
        const D = (inner ? (ccw > 0 ? -1 : 1) : dir) * (mir ? -1 : 1);
        for (let i = 0; i < n; i++) { const p = list[i], q = list[(i + 1) % n], dx = (q[0] - p[0]) * sx, dy = (q[1] - p[1]) * sy, l = Math.hypot(dx, dy) || 1, nx = (dy / l) * D, ny = (-dx / l) * D; this.v(p[0] * sx + ox, p[1] * sy + oy, z, nx, ny, 0, 0, 0); this.v(p[0] * sx + ox, p[1] * sy + oy, -z, nx, ny, 0, 0, 0); this.v(q[0] * sx + ox, q[1] * sy + oy, z, nx, ny, 0, 0, 0); this.v(q[0] * sx + ox, q[1] * sy + oy, -z, nx, ny, 0, 0, 0); }
        for (let i = 0; i < n; i++) { const a = i0 + i * 4; if (D > 0) { this.t(a, a + 1, a + 2); this.t(a + 1, a + 3, a + 2); } else { this.t(a, a + 2, a + 1); this.t(a + 1, a + 2, a + 3); } }
      };
      if (!o.noEdge) { ring(pts); for (const h of pts.holes || []) ring(h, true); }
    }
    this.set(st); return this;
  }
  /** one flat face through three corners or more (anticlockwise), its picture by o.t metres or the cell o.f */
  face(P, f, t) {
    const [A, B, C] = P, ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const lu = Math.hypot(ux, uy, uz) || 1, e = [ux / lu, uy / lu, uz / lu], g = [ny * e[2] - nz * e[1], nz * e[0] - nx * e[2], nx * e[1] - ny * e[0]], n0 = this.n;
    const Q = P.map((p) => [(p[0] - A[0]) * e[0] + (p[1] - A[1]) * e[1] + (p[2] - A[2]) * e[2], (p[0] - A[0]) * g[0] + (p[1] - A[1]) * g[1] + (p[2] - A[2]) * g[2]]);
    const T = t || 2.4, x0 = Math.min(...Q.map((q) => q[0])), x1 = Math.max(...Q.map((q) => q[0])), y0 = Math.min(...Q.map((q) => q[1])), y1 = Math.max(...Q.map((q) => q[1]));
    P.forEach((p, i) => { const [a, b] = Q[i]; this.v(p[0], p[1], p[2], nx, ny, nz, f ? f[0] + (f[2] - f[0]) * (a - x0) / (x1 - x0 || 1) : a / T, f ? f[1] + (f[3] - f[1]) * (b - y0) / (y1 - y0 || 1) : b / T); });
    this.apart(n0, P.length, nx, ny, nz);
    for (let i = 1; i + 1 < P.length; i++) this.t(n0, n0 + i, n0 + i + 1);
    return this;
  }
  /** folded: flat faces all round between rings of corners [r, y, turn], n sided */
  facets(rows, n, o = {}) {
    for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < n; k++) {
      const P = ([r, y, a = 0], i) => { const e = ((i + a) / n) * TAU; return [Math.cos(e) * r, y, Math.sin(e) * r]; }, a = rows[j], b = rows[j + 1];
      const A = P(a, k), B = P(a, k + 1), C = P(b, k + 1), D = P(b, k);
      if (a[2] === b[2] || (!a[2] && !b[2])) { if (b[0] < 1e-4) this.face([B, A, D], o.f, o.t); else if (a[0] < 1e-4) this.face([A, D, C], o.f, o.t); else this.face([B, A, D, C], o.f, o.t); } else { if (a[0] > 1e-4) this.face([B, A, D], o.f, o.t); if (b[0] > 1e-4) this.face([B, D, C], o.f, o.t); }
    }
    return this;
  }
  /** (a picture in metres on a top is the right way round for who comes along +z: what is written on it can be read) */
  disc(r, y, seg, up = 1, o = {}) { const n0 = this.n; if (!o.t || up < 0) super.disc(r, y, seg, up, o); else { const w = r / (0.992 * o.t); super.disc(r, y, seg, up, { ...o, t: 0, f: [-w, -w, w, w] }); } if (o.ri) this.apart(n0, this.n - n0, 0, up, 0, 0, 2); else this.apart(n0, this.n - n0, 0, up, 0, 1); return this; }
  box(w, h, d, b, o = {}) { const n0 = this.n; super.box(w, h, d, b, o); if (w * h + h * d + w * d > 0.05) for (let a = 0; a < 3; a++) for (const s of [0, 1]) if (!(o.noB && a === 1 && !s)) this.apart(n0, BOX[a][s], a === 0 ? s * 2 - 1 : 0, a === 1 ? s * 2 - 1 : 0, a === 2 ? s * 2 - 1 : 0); return this; }
  quad(a, b, c, d, f) { const n0 = this.n, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; super.quad(a, b, c, d, f); this.apart(n0, 4, x / l, y / l, z / l); return this; }
  /** (a turned thing that lies flat, as the ledge of a plinth) */
  rings(list, seg, o) { const n0 = this.n, K = list.length, a = list[0], b = list[K - 1]; super.rings(list, seg, o); if (Math.abs(a[1] - b[1]) < 1e-4 && Math.abs(a[0] - b[0]) > 0.02 && list.every((q) => Math.abs(q[1] - a[1]) < 1e-4)) this.apart(n0, this.n - n0, 0, a[0] > b[0] ? 1 : -1, 0, a[0] > b[0] ? 0 : K - 1, K); return this; }
  // ---- two faces of one thing never lie in one plane (that is what flickers): the later one is laid on the earlier, 6 mm nearer to who looks at it
  base(x, y, z, yaw) { this.flat = []; return super.base(x, y, z, yaw); }
  /** the vertices n0.. (so many) are one flat face that looks along (x, y, z) in the piece's frame; from: the first of its outline, each: every so many-th belongs to it (or, in place of how many, a list of them) */
  apart(n0, count, x, y, z, from = 0, each = 1) {
    const m = this.m, P = this.P, nx = m[0] * x + m[1] * y + m[2] * z, ny = m[3] * x + m[4] * y + m[5] * z, nz = m[6] * x + m[7] * y + m[8] * z;
    let ax = 0, ay = -nz, az = ny; if (Math.abs(nx) > 0.8) { ax = nz; ay = 0; az = -nx; } const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l;
    const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax, list = Array.isArray(count) ? count : null, k = list ? list.length : (count - from) / each, step = (k > 14 ? Math.ceil(k / 14) : 1) * each, O = [], X = this.bx, Y = this.by, Z = this.bz;
    for (let i = from; i < (list ? k : count); i += step) { const j = (n0 + (list ? list[i] : i)) * 3, u = P[j] - X, v = P[j + 1] - Y, w = P[j + 2] - Z; O.push(u * ax + v * ay + w * az, u * bx + v * by + w * bz); }
    const j0 = (n0 + (list ? list[0] : 0)) * 3, d0 = (P[j0] - X) * nx + (P[j0 + 1] - Y) * ny + (P[j0 + 2] - Z) * nz; let d = d0, L = this.flat;
    for (let i = 0, more = 0; i < L.length; i++) {
      const q = L[i]; if (Math.abs(q.d - d) > 0.0053 || q.nx * nx + q.ny * ny + q.nz * nz < 0.9998 || !lap(q.O, O)) continue;
      d = q.d + 0.006; if (++more > 12) break; i = -1;   // (and is there one where it lies now?)
    }
    if (d !== d0) for (let i = 0, e = d - d0; i < (list ? k : count); i++) { const j = (n0 + (list ? list[i] : i)) * 3; P[j] += nx * e; P[j + 1] += ny * e; P[j + 2] += nz * e; }
    L.push({ nx, ny, nz, d, O });
  }
  /** a flat lid of n corners */
  lid(r, y, n, up = 1, o = {}) { const P = Array.from({ length: n }, (_, k) => { const e = ((k + (o.a || 0)) / n) * TAU; return [Math.cos(e) * r, y, Math.sin(e) * r]; }); return this.face(up > 0 ? P.reverse() : P, o.f, o.t); }
  /** a strip through points [x, y, z] of a cross-section that goes along `w` (both sides) */
  band(pts, w, o = {}) {
    let l = 0; const t = o.t || 2, K = pts.length, side = o.one ? [1] : [1, -1];
    for (const s of side) {
      const n0 = this.n; l = 0;
      for (let i = 0; i < K; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(K - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
        let nx = dy * w[2] - dz * w[1], ny = dz * w[0] - dx * w[2], nz = dx * w[1] - dy * w[0]; const q = Math.hypot(nx, ny, nz) || 1; nx *= s / q; ny *= s / q; nz *= s / q;
        if (i) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
        for (const e of [-1, 1]) this.v(pts[i][0] + w[0] * e, pts[i][1] + w[1] * e, pts[i][2] + w[2] * e, nx, ny, nz, (e + 1) / 2, l / t);
      }
      for (let i = 0; i + 1 < K; i++) { const a = n0 + i * 2; if (s > 0) this.q(a, a + 2, a + 3, a + 1); else this.q(a, a + 1, a + 3, a + 2); }
    }
    return this;
  }
}
