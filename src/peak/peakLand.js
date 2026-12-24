// FROM THE SEA TO THE SUMMIT: the island and its waters.
//   LandTree     the whole island in squares of 768 m, each split into four
//                while the camera is near it, down to 96 m with a corner every
//                3 m: fine land round the hero, some thirty draws in all, and the
//                summit in sight from the first step to the last;
//   landMaterial grass, rock, earth and sand laid over one another, snow on
//                top, the waves that wash up the beach, and past the woods
//                near by the crowns of the far ones as one green;
//   seaMaterial  the sea: its colour by the depth (a small picture of the sea
//                bed), foam that rolls to the shore, the sun on the ripples;
//   mistMaterial the soft white that lies under the steps of the clouds and in
//                the crevasse;
//   puffs        single clouds, each a picture that faces the camera.
import * as THREE from 'three';
import { fxTexture } from '../real/fxTextures.js';
import { LAND_ORDER } from '../real/terrainLod.js';
import { smooth, vnoise, fbm, peakZoneAt, BEACH, SEA, CLOUDS, SNOW, MEADOW } from './peakCourse.js';

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// ------------------------------------------------------------------ what grows and lies where
/** how thick the woods stand at a point: 0 .. 1 (planted near the way, a colour far from it) */
export function woodsAt(x, z, h, slope) {
  if (h < 4) return 0;
  const n = fbm(x * 0.0075 + 40, z * 0.0075, 3), m = vnoise(x * 0.03, z * 0.03);
  // meadows with groves; the forest; pines that thin out up to the rocks
  const want = 0.42 + 0.5 * smooth(26, 62, h) - 0.38 * smooth(210, 330, h) - 0.6 * smooth(330, 440, h);
  return clamp01((want + (n - 0.5) * 1.5 + (m - 0.5) * 0.35) * 1.5 - 0.35) * (1 - smooth(0.30, 0.46, slope)) * smooth(4, 9, h) * (1 - smooth(400, 470, h));
}
/** the ground at a corner of the land: [grass, rock, earth, wet (+) or snow (-)], [woods, sand, -, -] */
function groundMix(C, x, z, h, ny, near, s, d, out) {
  const n1 = vnoise(x * 0.09, z * 0.09), n2 = vnoise(x * 0.5 + 3.3, z * 0.5), slope = 1 - ny, big = vnoise(x * 0.017 + 7, z * 0.017);
  let rock = smooth(0.22, 0.42, slope + (n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.05);
  // higher up the grass gives way to stone
  rock = Math.max(rock, smooth(230, 420, h + (big - 0.5) * 130) * (0.55 + 0.45 * smooth(0.3, 0.6, n1)));
  let dirt = smooth(0.62, 0.86, n1 * 0.6 + n2 * 0.4) * 0.4, wet = 0;
  // the sand of the coast
  let sand = 1 - smooth(3.0, 6.0, h + (n1 - 0.5) * 2.4);
  // snow: on what is not too steep, lower down in patches
  let snow = smooth(500, 610, h + (big - 0.5) * 90 + (n1 - 0.5) * 30) * (1 - smooth(0.34, 0.58, slope + (n2 - 0.5) * 0.08));
  if (near) {
    const i = Math.max(0, Math.min(C.n - 1, Math.round((s - C.S0) * 2))), zone = peakZoneAt(s), a = Math.abs(d), above = h - C.lv[i];
    const track = C.gd[i] * (1 - smooth(C.th[i] * 0.28, C.th[i] * 0.82, a + (n1 - 0.5) * 2.6 + (n2 - 0.5) * 1.2));
    // (the cliffs of the coast are bare rock down into the water)
    if (zone === BEACH || zone === SEA) { const bare = smooth(0.1, 0.26, slope); rock = Math.max(rock * 0.25, bare); sand *= (1 - bare) * (1 - smooth(38, 56, -d)); wet = 1 - smooth(0.05, 0.75, h); }
    else {
      if (zone >= MEADOW && zone < CLOUDS) {
        const by = Math.max(C.hw[i], Math.abs(C.ro[i]) * C.wt[i] + C.hs[i]) + 4, bank = 1 - smooth(by, by + 9, a);    // (only by the water itself)
        const bed = (1 - smooth(0.1, 1.1 + n1 * 0.7, above)) * bank;
        dirt = Math.max(dirt, bed, track * 0.9);
        wet = bank * (1 - smooth(-0.05, 0.4, above)) * (1 - C.gd[i] * (1 - smooth(C.th[i], C.th[i] + 3, a)));
        rock *= 1 - track;
        if (s > 330) sand *= 1 - smooth(20, 60, s - 2541) * (1 - smooth(60, 120, a));
      } else if (zone === SNOW) {
        snow = Math.max(snow, (1 - smooth(0.42, 0.66, slope + (n2 - 0.5) * 0.08)) * smooth(-2.4, 0.2, above));
        snow = Math.max(snow, track);
      }
    }
  }
  if (sand > 0) dirt = Math.max(dirt, sand * (1 - rock));
  rock = Math.min(1, rock); dirt = Math.min(1 - rock, dirt);
  out[0] = Math.max(0, 1 - rock - dirt); out[1] = rock; out[2] = dirt; out[3] = snow > wet ? -snow : wet;
  out[4] = woodsAt(x, z, h, slope) * (1 - snow); out[5] = sand;
  return out;
}

// ------------------------------------------------------------------ the island in squares
const CELLS = 32, TOP = 768;
export class LandTree {
  constructor(scene, course, near, far, { quality = 'medium', receive = true } = {}) {
    this.scene = scene; this.C = course; this.near = near; this.farMat = far; this.receive = receive;
    this.low = quality === 'low';
    this.n = this.low ? 24 : CELLS;
    this.K = quality === 'high' ? 1.0 : this.low ? 0.5 : 0.72;     // a square is split when the camera is nearer than this times its size
    this.shown = new Set(); this.frame = 0; this.at = new THREE.Vector3(1e9, 0, 0);
    this.roots = []; this.count = 0;
    this.index = this.makeIndex(this.n);
    const F = course.F, i0 = Math.floor(F.gx0 / TOP), i1 = Math.ceil((F.gx0 + F.nx * F.G) / TOP), j0 = Math.floor(F.gz0 / TOP), j1 = Math.ceil((F.gz0 + F.nz * F.G) / TOP);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) this.roots.push(this.node(i * TOP, j * TOP, TOP));
  }
  // all squares share one list of triangles (with a skirt round them that hides the cracks to coarser ones)
  makeIndex(n) {
    const m = n + 1, idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * m + i, b = a + 1, c = a + m, d = c + 1;
      if ((i + j) % 2) idx.push(a, c, d, a, d, b); else idx.push(a, c, b, b, c, d);
    }
    const rim = this.rim(n), base = m * m;
    for (let q = 0; q < rim.length; q++) { const e = (q + 1) % rim.length, a = rim[q], b = rim[e], c = base + q, d = base + e; idx.push(a, b, c, b, d, c, a, c, b, b, c, d); }
    return new THREE.BufferAttribute(new Uint16Array(idx), 1);
  }
  rim(n) {
    const m = n + 1, o = [];
    for (let i = 0; i < n; i++) o.push(i);
    for (let j = 0; j < n; j++) o.push(j * m + n);
    for (let i = n; i > 0; i--) o.push(n * m + i);
    for (let j = n; j > 0; j--) o.push(j * m);
    return o;
  }
  node(x, z, S) {
    const N = { x, z, S, kids: null, mesh: null, y0: 1e9, y1: -1e9 };
    this.build(N);
    // (split only if the hero's way comes near enough for it ever to be needed)
    const h = S / 2, d = this.C.field(this.C.F.dist, x + h, z + h) - h * 1.42;
    if (S > 96 && N.y1 > -4 && d < S * this.kOf(S) + 26) {
      N.kids = [this.node(x, z, h), this.node(x + h, z, h), this.node(x, z + h, h), this.node(x + h, z + h, h)];
    }
    return N;
  }
  build(N) {
    const { C } = this, n = this.n, st = N.S / n, w = n + 3, H = new Float32Array(w * w), Sx = new Float32Array(w * w), Dx = new Float32Array(w * w), Nr = new Uint8Array(w * w);
    // (a square well inside the same stretch of the way is measured from sample to sample; else anew for each row)
    for (let j = -1; j <= n + 1; j++) {
      let hint = -1;
      for (let i = -1; i <= n + 1; i++) {
        const o = (j + 1) * w + i + 1, h = C.height(N.x + i * st, N.z + j * st, st < 8 && i % 4 ? hint : -1), L = C.last;
        H[o] = h; hint = L.near ? L.hint : -1; Nr[o] = L.near ? 1 : 0; Sx[o] = L.s; Dx[o] = L.d;
        if (h < N.y0) N.y0 = h; if (h > N.y1) N.y1 = h;
      }
    }
    if (N.y1 < -4.6) return;           // (all of it deep under the sea)
    // the far squares: the woods stand on them as one thick, uneven cover
    let wood = null;
    if (N.S > 200) {
      wood = new Float32Array(w * w); const H0 = H.slice(), at = (i, j) => H0[Math.max(0, Math.min(w - 1, j)) * w + Math.max(0, Math.min(w - 1, i))];
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
        const o = j * w + i, x = N.x + (i - 1) * st, z = N.z + (j - 1) * st;
        if (H0[o] < 4) continue;
        const sl = Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / (2 * st), t = wood[o] = woodsAt(x, z, H0[o], 1 - 1 / Math.hypot(1, sl));
        H[o] += t * (3 + 13 * vnoise(x * 0.043 + 9, z * 0.043));
      }
    }
    const m = n + 1, rim = this.rim(n), V = m * m + rim.length;
    const pos = new Float32Array(V * 3), nor = new Int8Array(V * 4), mix = new Int8Array(V * 4), ext = new Int8Array(V * 4), out = [0, 0, 0, 0, 0, 0];
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const v = j * m + i, o = (j + 1) * w + i + 1, x = N.x + i * st, z = N.z + j * st, h = H[o];
      let nx = (H[o - 1] - H[o + 1]) / (2 * st), nz = (H[o - w] - H[o + w]) / (2 * st);
      const l = 1 / Math.hypot(nx, 1, nz); nx *= l; nz *= l;
      pos[v * 3] = x; pos[v * 3 + 1] = h; pos[v * 3 + 2] = z;
      nor[v * 4] = nx * 127; nor[v * 4 + 1] = l * 127; nor[v * 4 + 2] = nz * 127;
      groundMix(C, x, z, h, l, Nr[o], Sx[o], Dx[o], out);
      if (wood && wood[o] > 0) { out[4] = wood[o]; const g = Math.min(1, wood[o] * 1.4); out[0] = out[0] + (1 - out[0]) * g; out[1] *= 1 - g; out[2] *= 1 - g; }
      for (let k = 0; k < 4; k++) mix[v * 4 + k] = Math.round(out[k] * 127);
      ext[v * 4] = Math.round(out[4] * 127); ext[v * 4 + 1] = Math.round(out[5] * 127);
    }
    rim.forEach((a, q) => {
      const v = m * m + q;
      pos[v * 3] = pos[a * 3]; pos[v * 3 + 1] = pos[a * 3 + 1] - 2 - st * 1.6; pos[v * 3 + 2] = pos[a * 3 + 2];
      for (let k = 0; k < 4; k++) { nor[v * 4 + k] = nor[a * 4 + k]; mix[v * 4 + k] = mix[a * 4 + k]; ext[v * 4 + k] = ext[a * 4 + k]; }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('aMix', new THREE.BufferAttribute(mix, 4, true));
    g.setAttribute('aExt', new THREE.BufferAttribute(ext, 4, true));
    g.setIndex(this.index);
    const cy = (N.y0 + N.y1) / 2;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(N.x + N.S / 2, cy, N.z + N.S / 2), Math.hypot(N.S * 0.71, (N.y1 - N.y0) / 2 + 2));
    const far = N.S > 200, me = N.mesh = new THREE.Mesh(g, far ? this.farMat : this.near);
    me.receiveShadow = this.receive && !far; me.renderOrder = LAND_ORDER;
    me.matrixAutoUpdate = false;
    this.count++;
  }
  // (the big squares are split from further away: the coast and the ridges stay fine to the eye)
  kOf(S) { return this.K * (S > 500 ? (this.low ? 1.5 : 2.1) : S > 300 ? 1.25 : 1); }
  /** what to draw from here */
  update(cam) {
    if (this.at.distanceToSquared(cam) < 9) return;
    this.at.copy(cam); this.frame++;
    const pick = (N) => {
      const dx = Math.max(0, N.x - cam.x, cam.x - N.x - N.S), dz = Math.max(0, N.z - cam.z, cam.z - N.z - N.S), dy = Math.max(0, N.y0 - cam.y, cam.y - N.y1);
      const k = this.kOf(N.S) * N.S * (N.open ? 1.06 : 1);
      N.open = !!N.kids && dx * dx + dy * dy + dz * dz < k * k;
      if (N.open) { for (const q of N.kids) pick(q); return; }
      if (!N.mesh) return;
      N.mark = this.frame;
      if (!this.shown.has(N)) { this.shown.add(N); this.scene.add(N.mesh); }
    };
    for (const N of this.roots) pick(N);
    for (const N of this.shown) if (N.mark !== this.frame) { this.shown.delete(N); this.scene.remove(N.mesh); if (N.S < 200) N.mesh.geometry.dispose(); }
  }
}

// ------------------------------------------------------------------ what the island is made of
export function landMaterial(sets, uTime, far = false) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const col = (h) => ({ value: new THREE.Color(h) });
  const u = {
    uTime, tGrass: { value: sets.grass.map }, tRock: { value: sets.rock.map }, tDirt: { value: sets.dirt.map },
    uGrassC: { value: new THREE.Color('#dce6a4').multiplyScalar(1.22) }, uRockC: col('#d8d0c2'), uDirtC: { value: new THREE.Color('#ecd3a6').multiplyScalar(1.2) }, uSandC: col('#ecd3a0'), uWoods: col('#2f5a20'),
  };
  if (!far) Object.assign(u, { tGrassN: { value: sets.grass.normalMap }, tRockN: { value: sets.rock.normalMap }, tDirtN: { value: sets.dirt.normalMap } });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute vec4 aMix, aExt;\nuniform sampler2D tDirt;\nvarying vec4 vMix;\nvarying vec2 vExt;\nvarying vec3 vWPos, vWN;\nvarying float vBig;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
 vMix = aMix; vExt = aExt.xy; vWPos = position; vWN = normal;
 vBig = clamp(textureLod(tDirt, vWPos.xz * 0.0061, 3.0).r * 2.6 - 0.1, 0.0, 1.3);`);
    const head = `uniform sampler2D tGrass, tRock, tDirt${far ? '' : ', tGrassN, tRockN, tDirtN'};
uniform vec3 uGrassC, uRockC, uDirtC, uSandC, uWoods;
uniform float uTime;
varying vec4 vMix;
varying vec2 vExt;
varying vec3 vWPos, vWN;
varying float vBig;
`;
    const nearLand = `
  vec3 wn = normalize(vWN), an = abs(wn);
  vec2 uvTop = vWPos.xz;
  float dist = length(vViewPosition), far = smoothstep(14.0, 38.0, dist);
  float big = vBig, mid = clamp(texture2D(tDirt, uvTop.yx * 0.031 + 0.4).r * 2.6 - 0.1, 0.0, 1.3);
  vec3 w = max(vMix.xyz, 0.0);
  w /= max(0.001, w.x + w.y + w.z);
  float wet = max(0.0, vMix.w), snow = max(0.0, -vMix.w), sand = clamp(vExt.y, 0.0, 1.0);
  vec4 gT = vec4(0.0), rT = vec4(0.0), dT = vec4(0.0);
  vec3 pert = vec3(0.0);
  if (snow < 0.97) {
  if (w.x > 0.02) {
    if (far < 0.99) {
      gT = texture2D(tGrass, uvTop * 0.42);
      vec2 q = texture2D(tGrassN, uvTop * 0.42).xy * 2.0 - 1.0;
      pert += vec3(q.x, 0.0, q.y) * w.x * 0.55 * (1.0 - far);
    }
    if (far > 0.01) gT = mix(gT, texture2D(tGrass, uvTop.yx * 0.113 + 0.37), far);
    gT.rgb *= uGrassC * mix(vec3(0.72, 0.9, 0.7), vec3(1.34, 1.2, 0.92), clamp(0.55 * big + 0.55 * mid - 0.1, 0.0, 1.0));
  }
  if (w.y > 0.02) {
    bool side = an.y < 0.49;
    vec2 uvR = (side ? (an.x > an.z ? vWPos.zy : vWPos.xy) : uvTop) * 0.27, q = vec2(0.0);
    if (far < 0.99) { rT = texture2D(tRock, uvR); q = (texture2D(tRockN, uvR).xy * 2.0 - 1.0) * (1.0 - far); }
    if (far > 0.01) { rT = mix(rT, texture2D(tRock, uvR * 0.23 + 0.3), far); q += (texture2D(tRockN, uvR * 0.23 + 0.3).xy * 2.0 - 1.0) * 1.4 * far; }
    // (from further off the big shapes only: no pattern that repeats)
    float off = smoothstep(90.0, 320.0, dist);
    if (off > 0.01) rT.rgb = mix(rT.rgb, texture2D(tRock, uvR.yx * 0.041 + 0.17).rgb, off * 0.8);
    float bed = texture2D(tDirt, vec2(dot(uvTop, vec2(0.0021, 0.0017)), vWPos.y * 0.017)).r * 2.6;
    rT.rgb *= uRockC * (0.6 + 0.5 * mid + 0.25 * big) * (0.72 + 0.42 * bed) * mix(vec3(1.0), vec3(1.07, 1.0, 0.9), bed);
    // (moss and creepers low down, in patches)
    float moss = smoothstep(0.62, 1.0, big * 0.7 + mid * 0.55) * (1.0 - smoothstep(230.0, 400.0, vWPos.y)) * 0.62;
    rT.rgb = mix(rT.rgb, vec3(0.115, 0.17, 0.05) * (0.5 + 2.2 * dot(rT.rgb, vec3(0.6))), moss);
    pert += (side ? (an.x > an.z ? vec3(0.0, q.y, q.x) : vec3(q.x, q.y, 0.0)) : vec3(q.x, 0.0, q.y)) * w.y * 1.4;
  }
  if (w.z > 0.02) {
    dT = texture2D(tDirt, uvTop * 0.38);
    vec3 dry = dT.rgb * uDirtC * (0.72 + 0.5 * mid);
    // sand: fine and pale, in ripples
    dT.rgb = mix(dry, uSandC * (0.62 + 0.42 * dot(dT.rgb, vec3(1.0)) + 0.1 * mid), sand);
    if (far < 0.99) { vec2 q = texture2D(tDirtN, uvTop * mix(0.38, 0.62, step(0.5, sand))).xy * 2.0 - 1.0; pert += vec3(q.x, 0.0, q.y) * w.z * mix(0.9, 0.4, sand) * (1.0 - far); }
  }
  }
  vec3 hb = w + vec3(gT.a * 0.55, rT.a * 0.6 + 0.05, dT.a * 0.5) * step(0.02, w);
  float hm = max(hb.x, max(hb.y, hb.z)) - 0.16;
  hb = max(hb - hm, 0.0) * step(0.02, w);
  hb /= max(1e-4, hb.x + hb.y + hb.z);
  vec3 alb = gT.rgb * hb.x + rT.rgb * hb.y + dT.rgb * hb.z;
  alb *= (0.84 + 0.28 * big) * (1.0 - 0.45 * wet);
  // the woods far away, as one
  float wd = clamp(vExt.x, 0.0, 1.0) * smoothstep(170.0, 380.0, dist);
  if (wd > 0.01) alb = mix(alb, uWoods * (0.35 + 0.6 * mid + 1.1 * texture2D(tDirt, uvTop * 0.11).r), wd * 0.9);
  // the waves run up the sand and draw back
  if (sand > 0.5 && vWPos.y < 1.0) {
    float n = texture2D(tDirt, uvTop * 0.021 + 0.13).r, run = 0.24 + 0.2 * sin(uTime * 0.55 + n * 9.0 + uvTop.x * 0.02) + n * 0.5 - 0.16;
    float e = run - vWPos.y, lace = texture2D(tDirt, uvTop * 0.9 + vec2(uTime * 0.02, 0.0)).r;
    float foam = smoothstep(-0.015, 0.02, e) * (1.0 - smoothstep(0.05, 0.16 + lace * 0.12, e));
    alb = mix(alb, vec3(0.2, 0.42, 0.42), smoothstep(0.0, 0.1, e) * 0.35);
    alb = mix(alb, vec3(0.93, 0.96, 0.97), foam * (0.55 + 0.45 * smoothstep(0.1, 0.35, lace)));
  }
  if (snow > 0.01) {
    float br = texture2D(tDirt, uvTop * 0.27).a, sk = smoothstep(0.28, 0.62, snow + (br - 0.5) * 0.4 - rT.a * 0.12);
    vec2 q = far < 0.99 ? (texture2D(tDirtN, uvTop * 0.21).xy * 2.0 - 1.0) * (1.0 - far) : vec2(0.0);
    alb = mix(alb, vec3(0.86, 0.9, 0.97) * (0.93 + 0.07 * mid), sk);
    pert = mix(pert, vec3(q.x, 0.0, q.y) * 0.34, sk);
  }
  diffuseColor.rgb *= alb;`;
    const farLand = `
  vec3 wn = normalize(vWN), an = abs(wn), pert = vec3(0.0);
  float wet = 0.0, snow = max(0.0, -vMix.w), dist = length(vViewPosition);
  float mid = clamp(texture2D(tDirt, vWPos.zx * 0.031 + 0.4).r * 2.6 - 0.1, 0.0, 1.3), fine = texture2D(tDirt, vWPos.xz * 0.11).r * 2.4;
  vec3 w = max(vMix.xyz, 0.0);
  w /= max(0.001, w.x + w.y + w.z);
  vec3 grass = uGrassC * vec3(0.105, 0.15, 0.042) * mix(vec3(0.72, 0.9, 0.7), vec3(1.34, 1.2, 0.92), clamp(0.55 * vBig + 0.55 * mid - 0.1, 0.0, 1.0)) * 1.25;
  vec3 rock = vec3(0.0);
  if (w.y > 0.02) {
    vec2 uvR = (an.y < 0.6 ? (an.x > an.z ? vWPos.zy : vWPos.xy) : vWPos.xz) * 0.035;
    float bed = texture2D(tDirt, vec2(dot(vWPos.xz, vec2(0.0021, 0.0017)), vWPos.y * 0.017)).r * 2.6;
    rock = mix(texture2D(tRock, uvR).rgb, texture2D(tRock, uvR.yx * 0.29 + 0.17).rgb, 0.45 + 0.5 * smoothstep(260.0, 800.0, dist));
    rock *= uRockC * (0.6 + 0.5 * mid + 0.25 * vBig) * (0.72 + 0.42 * bed) * mix(vec3(1.0), vec3(1.07, 1.0, 0.9), bed);
  }
  vec3 dirt = mix(uDirtC * 0.24, uSandC * 0.84, clamp(vExt.y, 0.0, 1.0)) * (0.8 + 0.25 * mid);
  vec3 alb = (grass * w.x + rock * w.y + dirt * w.z) * (0.84 + 0.28 * vBig);
  alb = mix(alb, uWoods * (0.12 + 0.62 * mid * mid + 0.5 * fine), clamp(vExt.x * 1.25, 0.0, 1.0) * 0.92 * smoothstep(170.0, 380.0, dist));
  alb = mix(alb, vec3(0.86, 0.9, 0.97), smoothstep(0.24, 0.66, snow + (fine - 0.5) * 0.24));
  pert = vec3(fine - 0.5, 0.0, mid - 0.6) * (0.25 + 0.5 * w.y + 0.5 * vExt.x) * (1.0 - snow);
  diffuseColor.rgb *= alb;`;
    sh.fragmentShader = head + sh.fragmentShader
      .replace('#include <map_fragment>', far ? farLand : nearLand)
      .replace('#include <normal_fragment_maps>', `
  vec3 nW2 = normalize(wn + pert);
  normal = normalize((viewMatrix * vec4(nW2, 0.0)).xyz);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  if (wet > 0.02 || snow > 0.5) {
    vec3 hv = normalize(directionalLights[0].direction + normalize(vViewPosition));
    reflectedLight.directDiffuse += directionalLights[0].color * (wet * 0.25 * pow(max(0.0, dot(normal, hv)), 60.0) + 0.05 * snow * pow(max(0.0, dot(normal, hv)), 24.0));
  }
  #endif`);
  };
  m.customProgramCacheKey = () => (far ? 'peak-land-far' : 'peak-land');
  return m;
}

// ------------------------------------------------------------------ the sea
/** a small picture of the sea bed: how deep it is (R: -2 .. 8 m) over the island */
export function depthPicture(C, low) {
  const N = low ? 256 : 512, S = 2048, x0 = -1024, z0 = -1130, st = S / N, a = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const h = C.height(x0 + (i + 0.5) * st, z0 + (j + 0.5) * st);
    a[j * N + i] = Math.max(0, Math.min(255, Math.round(((-h + 2) / 10) * 255)));
  }
  const t = new THREE.DataTexture(a, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { texture: t, box: new THREE.Vector4(x0, z0, 1 / S, 1 / S) };
}
export function seaMaterial(uTime, renderer, depth) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transparent: true, depthWrite: false });
  const u = {
    uTime, tWater: { value: fxTexture(renderer, 'water') }, tDepth: { value: depth.texture }, uBox: { value: depth.box },
    uDeep: { value: new THREE.Color('#0b5a8a') }, uMid: { value: new THREE.Color('#1399b4') }, uShoal: { value: new THREE.Color('#66d6c6') },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec2 vWxz;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWxz = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = `uniform float uTime;
uniform vec3 uDeep, uMid, uShoal;
uniform vec4 uBox;
uniform sampler2D tWater, tDepth;
varying vec2 vWxz;
` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  vec2 p = vWxz;
  vec2 bq = (p - uBox.xy) * uBox.zw, bo = abs(bq - 0.5);
  float dist = length(vViewPosition), depth = mix(texture2D(tDepth, bq).r * 10.0 - 2.0, 8.0, smoothstep(0.47, 0.495, max(bo.x, bo.y)));
  float nearK = 1.0 / (1.0 + dist * 0.022);
  // (turned against one another, the far ones wide: nothing lines up into rows)
  vec4 w2 = texture2D(tWater, mat2(0.91, 0.41, -0.41, 0.91) * p * 0.0037 + vec2(uTime * 0.0011, 0.0));
  vec2 bend = (w2.xy - 0.5) * 0.4;
  vec4 w1 = texture2D(tWater, mat2(0.36, -0.93, 0.93, 0.36) * p * 0.0171 + bend - vec2(uTime * 0.004, uTime * 0.0032));
  vec4 w0 = texture2D(tWater, mat2(0.82, 0.57, -0.57, 0.82) * p * 0.052 + vec2(uTime * 0.0085, uTime * 0.0052));
  float k0 = 1.0 - smoothstep(90.0, 420.0, dist), k1 = 1.0 - smoothstep(350.0, 1300.0, dist);
  w0 = mix(vec4(0.5, 0.5, 0.3, 0.45), w0, k0); w1 = mix(vec4(0.5), w1, k1);
  vec4 rip = vec4(0.5, 0.5, 0.3, 0.5);
  float ripK = 1.0 - smoothstep(45.0, 90.0, dist);
  if (ripK > 0.0) rip = mix(rip, texture2D(tWater, p * 0.21 + vec2(-uTime * 0.021, uTime * 0.016)), ripK);
  vec2 sl = (w2.xy - 0.5) * 0.16 + (w0.xy - 0.5) * 0.3 + (rip.xy - 0.5) * 0.26 + (w1.xy - 0.5) * 0.34;
  sl *= max(nearK, 0.24);
  vec3 nW = normalize(vec3(-sl.x, 1.0, -sl.y));
  // (a wave mirrors the sky, never what lies under the horizon: no dark holes at a flat angle)
  vec3 vw = normalize(cameraPosition - vec3(p.x, 0.0, p.y)), rw = reflect(-vw, nW);
  rw.y = sqrt(rw.y * rw.y + 0.0016);
  nW = normalize(vw + normalize(rw));
  float d1 = max(depth, 0.0);
  vec3 col = mix(uShoal, uMid, 1.0 - exp(-d1 * 0.75));
  col = mix(col, uDeep, smoothstep(2.2, 7.4, d1 + (w1.w - 0.5) * 2.2 + (w2.w - 0.5) * 2.0));
  col *= 0.86 + 0.28 * w2.w;
  // light in the clear shallows
  float caus = pow(clamp(w0.z * 0.6 + rip.z * 0.7, 0.0, 1.0), 2.0) * exp(-d1 * 0.9) * ripK;
  col += vec3(0.4, 0.46, 0.36) * caus;
  // the waves come in to the shore in lines that break into foam
  float foam = 0.0;
  if (depth < 1.7) {
    float ph = d1 * 2.4 + uTime * 0.42 + w1.w * 2.6, line = fract(ph), br = exp(-d1 * 1.15);
    foam = smoothstep(0.62, 0.96, line) * br * smoothstep(0.32, 0.7, w0.w + rip.z * 0.55);
    foam = max(foam, smoothstep(0.17, 0.03, d1) * smoothstep(0.2, 0.6, w0.z + rip.z * 0.6 + 0.14));
  }
  // now and then a crest out in the open
  foam = max(foam, smoothstep(0.72, 0.86, w1.w) * smoothstep(0.63, 0.8, w0.w) * 0.5);
  col = mix(col, vec3(0.94, 0.97, 0.98), foam);
  diffuseColor.rgb = col;
  diffuseColor.a = clamp(mix(0.2, 1.0, 1.0 - exp(-d1 * 0.95)) + foam * 0.8 + caus * 0.3 + step(4.0, d1), 0.0, 1.0) * smoothstep(-0.12, 0.05, depth);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  normal = normalize((viewMatrix * vec4(normalize(mix(nW, vec3(0.0, 1.0, 0.0), foam * 0.5)), 0.0)).xyz);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness + 0.2 * smoothstep(40.0, 500.0, dist), 0.8, foam);')
      .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0); diffuseColor.a = mix(diffuseColor.a, 1.0, fr * 0.8 * smoothstep(0.0, 0.3, depth)); }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'peak-sea2';
  return m;
}

/** foam round what stands in the water. aD: how far from it (m), how wide the band is */
export function waterlineMaterial(uTime, renderer, airU) {
  return new THREE.ShaderMaterial({
    uniforms: { ...airU, uTime, tWater: { value: fxTexture(renderer, 'water') } },
    vertexShader: `attribute vec2 aD; varying vec2 vD; varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vD = aD; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D tWater; uniform vec3 uFogC, uLit; uniform float uFogD, uTime; varying vec2 vD; varying vec3 vW;
      void main() {
        float dist = length(vW - cameraPosition), d = max(vD.x, 0.0), k = 1.0 - d / vD.y;
        vec4 a = texture2D(tWater, vW.xz * 0.31 + vec2(uTime * 0.013, -uTime * 0.009)), b = texture2D(tWater, vW.zx * 0.83 - vec2(uTime * 0.021, uTime * 0.012));
        float n = a.w * 0.5 + b.w * 0.35 + b.z * 0.3;
        // the water that laps at it, and the rounds that run out from it
        float lap = smoothstep(0.1 + 0.16 * n, 0.03, d) * smoothstep(0.28, 0.6, n + 0.1), run = smoothstep(0.62, 0.98, sin(d * 15.0 - uTime * 1.7 + n * 7.0)) * k * k * smoothstep(0.35, 0.7, n);
        float white = clamp(lap * 0.85 + run * 0.4, 0.0, 0.9), dark = 0.42 * k * k * k;
        float al = max(white, dark * (1.0 - white)) * (1.0 - smoothstep(130.0, 200.0, dist));
        if (al < 0.01) discard;
        gl_FragColor = vec4(mix(vec3(0.01, 0.06, 0.1), uLit * 0.95, white / max(white + dark * (1.0 - white), 0.001)), al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC, 1.0 - exp(-uFogD * uFogD * dist * dist));
      }`,
    transparent: true, depthWrite: false,
  });
}

// ------------------------------------------------------------------ the soft white under the steps
// how thick a sheet of mist is at a place (n: the noise there), the same for the sheet and for what climbs out of it.
// The main sheets (uA over 0.9) are nowhere thin: what stands in them ends there
const MIST = `
  float mistNoise(vec2 xz, float seed) {
    vec2 p = xz * 0.0062 + vec2(uTime * 0.0022 + seed * 0.37, uTime * 0.0013 - seed * 0.61);
    vec4 w = texture2D(tC, p * 0.57 - uTime * 0.0009), q = texture2D(tC, p + (w.rg - 0.5) * 0.12);
    return clamp(0.5 + (q.r - 0.5) * 1.0 + (q.g - 0.5) * 0.35 + (w.a - 0.5) * 0.3, 0.0, 1.0);
  }
  float mistThick(float n, float a, float u) { return a * mix(smoothstep(0.16, 0.62, n), 1.0, step(0.9, a) * 0.9) * (1.0 - smoothstep(0.55, 1.0, u + (n - 0.5) * 0.3)); }`;
/** mist that climbs up what stands in it. aD: 0 .. 1 from its foot up, how thick the sheet is; aQ: its seed, how far out in it */
export function veilMaterial(uTime, renderer, airU) {
  return new THREE.ShaderMaterial({
    uniforms: { ...airU, uTime, tC: { value: fxTexture(renderer, 'clouds') } },
    vertexShader: `attribute vec2 aD, aQ; varying vec2 vD, vQ; varying vec3 vW;
      void main() { vW = position; vD = aD; vQ = aQ; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tC; uniform vec3 uFogC, uLit, uShade; uniform float uFogD, uTime; varying vec2 vD, vQ; varying vec3 vW;${MIST}
      void main() {
        float dist = length(vW - cameraPosition), n = mistNoise(vW.xz, vQ.x), h = texture2D(tC, vec2((vW.x + vW.z) * 0.05 + uTime * 0.006, vW.y * 0.04 - uTime * 0.004)).r;
        float k = clamp(1.0 - vD.x * (1.35 - 0.7 * h), 0.0, 1.0), a = mistThick(n, vD.y, vQ.y) * k * k * (3.0 - 2.0 * k) * smoothstep(1.0, 8.0, dist) * (1.0 - smoothstep(130.0, 195.0, dist));
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(uShade, uLit, smoothstep(0.3, 0.85, n)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC, 1.0 - exp(-uFogD * uFogD * dist * dist));
      }`,
    transparent: true, depthWrite: false,
  });
}
/** ribbons of cloud: uv.x -1 .. 1 across, uv.y along (m); uA: how thick */
export function mistMaterial(uTime, renderer, fogU, alpha, seed) {
  return new THREE.ShaderMaterial({
    uniforms: { ...fogU, uTime, uA: { value: alpha }, uSeed: { value: seed }, tC: { value: fxTexture(renderer, 'clouds') } },
    vertexShader: `varying vec3 vW; varying vec2 vR;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vR = uv; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uFogC, uLit, uShade; uniform float uFogD, uTime, uA, uSeed; uniform sampler2D tC;
      varying vec3 vW; varying vec2 vR;${MIST}
      void main() {
        float n = mistNoise(vW.xz, uSeed), dist = length(vW - cameraPosition), a = mistThick(n, uA, abs(vR.x)) * smoothstep(1.0, 8.0, dist) * smoothstep(0.0, 0.45, vR.y - (1.0 - vR.y) * n * 0.6);
        float f = 1.0 - exp(-uFogD * uFogD * dist * dist);
        gl_FragColor = vec4(mix(uShade, uLit, smoothstep(0.3, 0.85, n)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogC, f);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

/** clouds that hang in the sky one by one: list of { x, y, z, s (m across), k: which of the four pictures } */
export function puffs(renderer, list) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uMap: { value: fxTexture(renderer, 'cumulus') }, uLit: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.7, 0.74, 0.8) }, uFog: { value: new THREE.Color() }, uFogD: { value: 0.002 }, uNear: { value: new THREE.Vector2(10, 46) } },
    vertexShader: `attribute vec2 aK; varying vec2 vUv; varying vec3 vW; varying float vS, vG;
      void main() {
        float tl = aK.x, fl = fract(aK.y * 7.3) < 0.5 ? 1.0 - uv.x : uv.x;
        vUv = vec2(mod(tl, 2.0), floor(tl / 2.0)) * 0.5 + vec2(fl, uv.y) * 0.5; vG = aK.y;
        vec4 c = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vS = length(instanceMatrix[0].xyz);
        vec4 mv = viewMatrix * c;
        mv.xy += position.xy * vec2(vS, vS * 0.62);
        vW = c.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uLit, uShade, uFog; uniform float uFogD; uniform vec2 uNear; varying vec2 vUv; varying vec3 vW; varying float vS, vG;
      void main() {
        vec4 t = texture2D(uMap, vUv);
        float dist = length(vW - cameraPosition), fd = uFogD * dist, f = 1.0 - exp(-fd * fd);
        float a = t.a * smoothstep(uNear.x + vS * 0.2, uNear.y + vS * 0.5, dist) * 0.94;
        if (a < 0.01) discard;
        // (vG 1 .. 2: a rain cloud)
        gl_FragColor = vec4(mix(uShade, uLit, t.r) * mix(1.0, 0.42, step(1.0, vG)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, f * 0.8);
      }`,
  });
  const g = new THREE.PlaneGeometry(1, 1), inst = new THREE.InstancedMesh(g, mat, list.length), M = new THREE.Matrix4(), k = new Float32Array(list.length * 2);
  list.forEach((c, i) => { M.makeScale(c.s, c.s, c.s).setPosition(c.x, c.y, c.z); inst.setMatrixAt(i, M); k[i * 2] = c.k; k[i * 2 + 1] = c.g || (i * 0.137) % 1; });
  g.setAttribute('aK', new THREE.InstancedBufferAttribute(k, 2));
  inst.frustumCulled = false; inst.matrixAutoUpdate = false;
  return inst;
}
