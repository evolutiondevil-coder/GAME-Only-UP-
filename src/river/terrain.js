// The land around the river: banks, a wide valley with hills, the escarpment
// the waterfall pours over and a canyon around its pool. A height field in
// square chunks (finer close to the water), textured with grass, rock and mud
// by slope and by height above the water.
import * as THREE from 'three';
import { PLAN, smooth } from './course.js';
import { chunkLevels, TerrainLod, LAND_ORDER } from '../real/terrainLod.js';

// ---------------------------------------------------------------- noise
function hash2(i, j) {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  let xf = x - xi, zf = z - zi;
  xf = xf * xf * (3 - 2 * xf); zf = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * xf + (c - a) * zf + (a - b - c + d) * xf * zf;
}
export function fbm(x, z, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x, z); n += a; x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; a *= 0.5; }
  return s / n;
}

// the hollow behind the falls: its half width, and how far back the land
// stays low (behind the rock face drawn at its back, so no slope of the
// height field can lean over the ledges)
const HOLLOW = 13.5, HOLLOW_BACK = 1.9;

export class Terrain {
  constructor(course, level) {
    this.course = course;
    this.level = level;
    const C = course;
    // bounding box of the centre line
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < C.n; i++) { x0 = Math.min(x0, C.px[i]); x1 = Math.max(x1, C.px[i]); z0 = Math.min(z0, C.pz[i]); z1 = Math.max(z1, C.pz[i]); }
    this.box = { x0, x1, z0, z1 };
    this.center = { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    this.margin = 440;
    this.buildFields();
    this.buildCarvers();
  }

  // ------------------------------------------------------------ smooth fields over the whole valley
  // distance to the centre line (exact, brute force on a coarse grid), and
  // blurred versions of the bank-top height and of the river's width, so the
  // far land is continuous however the river winds
  buildFields() {
    const C = this.course, M = this.margin + 40, G = 16;
    const gx0 = this.box.x0 - M, gz0 = this.box.z0 - M;
    const nx = Math.ceil((this.box.x1 - this.box.x0 + 2 * M) / G) + 1, nz = Math.ceil((this.box.z1 - this.box.z0 + 2 * M) / G) + 1;
    const top = new Float32Array(nx * nz), wid = new Float32Array(nx * nz), dist = new Float32Array(nx * nz);
    const samp = [];
    for (let i = 0; i < C.n; i += 8) {
      const s = C.sAt(i);
      samp.push({ x: C.px[i], z: C.pz[i], T: C.wd[i] + C.bk[i], E: C.hw[i] + C.bw[i] });
    }
    const sig2 = 2 * 55 * 55;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = gx0 + i * G, z = gz0 + j * G;
      let dmin = Infinity;
      for (const p of samp) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < dmin) dmin = d; }
      let w = 0, t = 0, e = 0;
      for (const p of samp) {
        const k = Math.exp(-(((p.x - x) ** 2 + (p.z - z) ** 2) - dmin) / sig2);
        w += k; t += k * p.T; e += k * p.E;
      }
      const o = j * nx + i;
      top[o] = t / w; wid[o] = e / w; dist[o] = Math.sqrt(dmin);
    }
    this.F = { gx0, gz0, G, nx, nz, top, wid, dist };
  }
  field(arr, x, z) {
    const F = this.F;
    let fx = (x - F.gx0) / F.G, fz = (z - F.gz0) / F.G;
    fx = Math.max(0, Math.min(F.nx - 1.001, fx)); fz = Math.max(0, Math.min(F.nz - 1.001, fz));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const o = j * F.nx + i;
    return (arr[o] * (1 - u) + arr[o + 1] * u) * (1 - v) + (arr[o + F.nx] * (1 - u) + arr[o + F.nx + 1] * u) * v;
  }

  // ------------------------------------------------------------ keep the land below bridges and platforms
  buildCarvers() {
    const list = [];
    const L = this.level;
    for (const b of L.features.bridges) {
      list.push({ seg: true, ax: b.sx, az: b.sz, bx: b.ex, bz: b.ez, t0: b.t0, t1: b.t1, sag: b.sag, r: 1.7 });
    }
    for (const c of L.colliders) {
      if (!c.render || c.kind === 'ground' || c.type === 'bridge') continue;
      const top = c.kind === 'mover' ? Math.max(c.ay, c.by) + c.hy : c.kind === 'wheel' ? c.ay + c.wr : c.y + c.hy;
      const x = c.kind === 'mover' ? (c.ax + c.bx) / 2 : c.kind === 'wheel' ? c.ax : c.x;
      const z = c.kind === 'mover' ? (c.az + c.bz) / 2 : c.kind === 'wheel' ? c.az : c.z;
      const r = c.kind === 'mover' ? Math.hypot(c.bx - c.ax, c.bz - c.az) / 2 + c.br : c.kind === 'wheel' ? c.wr + 1 : c.br;
      list.push({ seg: false, x, z, r: r + 0.25, lim: top - 0.3 });
    }
    // a coarse grid of who is near where
    const G = 24, cells = new Map();
    const key = (i, j) => i * 100003 + j;
    for (const o of list) {
      let xa, xb, za, zb;
      if (o.seg) { xa = Math.min(o.ax, o.bx) - o.r - 8; xb = Math.max(o.ax, o.bx) + o.r + 8; za = Math.min(o.az, o.bz) - o.r - 8; zb = Math.max(o.az, o.bz) + o.r + 8; }
      else { xa = o.x - o.r - 8; xb = o.x + o.r + 8; za = o.z - o.r - 8; zb = o.z + o.r + 8; }
      for (let i = Math.floor(xa / G); i <= Math.floor(xb / G); i++) for (let j = Math.floor(za / G); j <= Math.floor(zb / G); j++) {
        const k = key(i, j);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(o);
      }
    }
    this.carve = { G, cells, key };
  }
  clamp(x, z, h) {
    const C = this.carve;
    const list = C.cells.get(C.key(Math.floor(x / C.G), Math.floor(z / C.G)));
    if (!list) return h;
    for (const o of list) {
      let dist, lim;
      if (o.seg) {
        const dx = o.bx - o.ax, dz = o.bz - o.az, l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - o.ax) * dx + (z - o.az) * dz) / l2));
        dist = Math.hypot(x - o.ax - dx * u, z - o.az - dz * u);
        lim = o.t0 + (o.t1 - o.t0) * u - o.sag * Math.sin(Math.PI * u) - 1.1;
      } else {
        dist = Math.hypot(x - o.x, z - o.z);
        lim = o.lim;
      }
      const cap = lim + Math.max(0, dist - o.r) * 1.1;
      if (h > cap) h = cap;
    }
    return h;
  }

  // ------------------------------------------------------------ the height of the land
  // returns the height; this.last holds s, d and the water level there
  height(x, z, hint = -1) {
    const C = this.course, P = PLAN;
    const fd = this.field(this.F.dist, x, z);
    let near = null;
    if (fd < 150) {
      const pr = C.project(x, z, hint);
      near = pr;
    }
    // the far land: blurred bank tops plus the valley sides and hills
    const T = this.field(this.F.top, x, z), E = this.field(this.F.wid, x, z);
    const ff = Math.max(0, fd - E);
    const hills = ff * 0.04 + 16 * smooth(25, 160, ff) + 30 * smooth(140, 320, ff)
      + (fbm(x * 0.008, z * 0.008, 4) - 0.5) * 22 * smooth(15, 140, ff)
      + (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 2.2 * smooth(2, 30, ff);
    let h = T + hills;
    let W = T, s = 0, d = 0;
    if (near) {
      s = near.s; d = near.d;
      let sp = s;
      const a = Math.abs(d);
      const hEnd = P.FALL + P.RECESS + HOLLOW_BACK;
      let inHollow = false;
      // beside the hollow behind the falls the rock face is straight
      if (s > P.FALL && s < hEnd) { if (a >= HOLLOW) sp = hEnd + 0.01; else { inHollow = true; sp = Math.min(s, P.FALL + P.RECESS - 0.01); } }
      const hw = inHollow ? HOLLOW : C.halfW(sp), bw = C.lerp(C.bw, sp), bh = C.bank(sp);
      W = C.Wd(sp);
      let hn;
      if (a < hw) {
        const k = a / Math.max(1, hw);
        hn = W - 0.5 - 1.3 * (1 - k * k) * Math.min(1, hw / 8) + (vnoise(x * 0.4, z * 0.4) - 0.5) * 0.4;
      } else {
        const e = a - hw;
        hn = W - 0.5 + (bh + 0.5) * smooth(0, bw, e) + (fbm(x * 0.11, z * 0.11, 3) - 0.5) * Math.min(1.4, 0.25 + e * 0.08);
        if (e > bw) {
          const f = e - bw;
          hn += f * 0.04 + 16 * smooth(25, 160, f) + (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 2.2 * smooth(2, 30, f);
        }
        const kf = smooth(0, 60, e - bw);
        hn = hn * (1 - kf) + h * kf;
      }
      h = hn;
    }
    h = this.clamp(x, z, h);
    this.last = { s, d, W, near: !!near, hint: near ? near.i : -1 };
    return h;
  }

  // depth of the water at a point of the water surface
  depth(x, z, W) { return W - this.height(x, z); }

  // ------------------------------------------------------------ the mesh
  build(scene, sets, quality) {
    const res = quality === 'low' ? [4, 8, 16] : quality === 'high' ? [2, 4, 8] : [3, 6, 12];
    this.res0 = res[0];   // the grid of the land near the river (the camera follows it)
    const CH = 96;
    const { x0, x1, z0, z1 } = this.box, M = this.margin;
    const mat = this.material(sets);
    this.meshes = [];
    const C = this.course;
    const i0 = Math.floor((x0 - M) / CH), i1 = Math.ceil((x1 + M) / CH);
    const j0 = Math.floor((z0 - M) / CH), j1 = Math.ceil((z1 + M) / CH);
    // (the chunks near the river in levels of detail: coarser far from the camera)
    this.lod = new TerrainLod();
    const add = (X, Z, size, r) => {
      const levels = this.chunk(X, Z, size, r, res[2]);
      const m = new THREE.Mesh(levels[0], mat);
      m.receiveShadow = true;
      m.renderOrder = LAND_ORDER;
      scene.add(m);
      this.meshes.push(m);
      this.lod.add(m, levels, X + size / 2, Z + size / 2, size / 2);
    };
    // far from the river the chunks are joined 3 × 3 (fewer draw calls)
    const B = 3;
    for (let J = Math.floor(j0 / B) * B; J < j1; J += B) for (let I = Math.floor(i0 / B) * B; I < i1; I += B) {
      const subs = [];
      let far = true;
      for (let j = J; j < J + B; j++) for (let i = I; i < I + B; i++) {
        if (i < i0 || i >= i1 || j < j0 || j >= j1) continue;
        const cx = (i + 0.5) * CH, cz = (j + 0.5) * CH;
        const fd = this.field(this.F.dist, cx, cz);
        const pr = C.project(cx, cz);
        const edge = fd - Math.max(C.halfW(pr.s), 0) - CH * 0.71;
        if (edge > M) continue;
        const r = edge < 22 ? res[0] : edge < 110 ? res[1] : res[2];
        if (r !== res[2]) far = false;
        subs.push({ i, j, r });
      }
      if (!subs.length) continue;
      if (far && subs.length > 2) add(I * CH, J * CH, CH * B, res[2]);
      else for (const c of subs) add(c.i * CH, c.j * CH, CH, c.r);
    }
    this.lod.join(scene, mat, CH);
    return this.meshes;
  }

  // a chunk's mesh in its levels of detail (the finest first, down to `coarse` m)
  chunk(X0, Z0, size, step, coarse = step) {
    const n = Math.round(size / step) + 1, m = n + 2;
    // heights on the chunk plus a ring around it, for smooth normals across chunks
    const H = new Float32Array(m * m), Wl = new Float32Array(m * m), Sx = new Float32Array(m * m);
    let hint = -1;
    for (let j = -1; j <= n; j++) {
      for (let i = -1; i <= n; i++) {
        const x = X0 + i * step, z = Z0 + j * step;
        const h = this.height(x, z, hint);
        const L = this.last;
        if (L.near) hint = L.hint;
        const o = (j + 1) * m + (i + 1);
        H[o] = h; Wl[o] = L.near ? L.W : -1e3; Sx[o] = L.near ? L.s : -1e3;
      }
      hint = -1;
    }
    return chunkLevels(H, n, X0, Z0, step, coarse, (x, z, h, ny, o) => this.mixAt(x, z, h, ny, Wl[o], Sx[o]));
  }

  // grass / rock / mud weights and wetness at a vertex
  mixAt(x, z, h, ny, W, s) {
    const P = PLAN;
    const n1 = vnoise(x * 0.09, z * 0.09), n2 = vnoise(x * 0.5 + 3.3, z * 0.5);
    const slope = 1 - ny;
    let rock = smooth(0.22, 0.42, slope + (n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.05);
    rock = Math.max(rock, smooth(95, 140, h + n1 * 15) * 0.7);
    let mud = 0, wet = 0;
    if (W > -100) {
      const above = h - W;
      mud = 1 - smooth(0.15, 1.2 + n1 * 0.8, above);
      wet = 1 - smooth(-0.05, 0.4, above);
      // the floor of the flooded forest is muddy, the stream bed above the falls stony
      if (s > P.FOREST - 10 && s < P.POOL) mud = Math.max(mud, smooth(0.45, 0.75, n1) * 0.7 * (1 - smooth(3, 8, above)));
      if (above < 0 && (s > P.RAPIDS && s < P.FOREST)) rock = Math.max(rock, smooth(0.35, 0.65, n1) * 0.8);
    }
    rock = Math.min(1, rock);
    mud = Math.min(1 - rock, mud);
    const grass = Math.max(0, 1 - rock - mud);
    return [grass, rock, mud, wet];
  }

  // The land: grass, rock and earth laid over one another by the height of each
  // (a stone stands out of the grass, earth shows between the blades), lit
  // without a shine but for the wet edge of the water. It fills most of the
  // screen, so it reads as little as it can: a texture only where its part of
  // the ground is seen; near by the fine picture and its relief, far off one
  // look at a wide one; the large patches are worked out at the vertices.
  material(sets, tint = {}) {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const u = {
      tGrass: { value: sets.grass.map }, tGrassN: { value: sets.grass.normalMap },
      tRock: { value: sets.rock.map }, tRockN: { value: sets.rock.normalMap },
      tDirt: { value: sets.dirt.map }, tDirtN: { value: sets.dirt.normalMap },
      uGrassC: { value: new THREE.Color(tint.grass || '#ffffff') }, uRockC: { value: new THREE.Color(tint.rock || '#ffffff') }, uDirtC: { value: new THREE.Color(tint.dirt || '#ffffff') },
    };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'attribute vec4 aMix;\nuniform sampler2D tDirt;\nvarying vec4 vMix;\nvarying vec3 vWPos;\nvarying vec3 vWN;\nvarying float vBig;\n' + sh.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
 vMix = aMix; vWPos = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal);
 vBig = clamp(textureLod(tDirt, vWPos.xz * 0.0061, 3.0).r * 2.6 - 0.1, 0.0, 1.3);`);
      sh.fragmentShader = `uniform sampler2D tGrass, tGrassN, tRock, tRockN, tDirt, tDirtN;
uniform vec3 uGrassC, uRockC, uDirtC;
varying vec4 vMix;
varying vec3 vWPos;
varying vec3 vWN;
varying float vBig;
` + sh.fragmentShader
        .replace('#include <map_fragment>', `
  vec3 wn = normalize(vWN), an = abs(wn);
  vec2 uvTop = vWPos.xz;
  float dist = length(vViewPosition), far = smoothstep(14.0, 38.0, dist);
  // patches of light and shade, of lush and dry: they break up the tiling
  float big = vBig, mid = clamp(texture2D(tDirt, uvTop.yx * 0.031 + 0.4).r * 2.6 - 0.1, 0.0, 1.3);
  vec4 w = vMix;
  w.xyz /= max(0.001, w.x + w.y + w.z);
  vec4 gT = vec4(0.0), rT = vec4(0.0), dT = vec4(0.0);
  vec3 pert = vec3(0.0);
  // (the looks inside the branches: at a branch's edge that part weighs nothing, so a wrong mip there is not seen)
  if (w.x > 0.02) {
    if (far < 0.99) {
      gT = texture2D(tGrass, uvTop * 0.42);
      vec2 q = texture2D(tGrassN, uvTop * 0.42).xy * 2.0 - 1.0;
      pert += vec3(q.x, 0.0, q.y) * w.x * 0.55 * (1.0 - far);
    }
    if (far > 0.01) gT = mix(gT, texture2D(tGrass, uvTop.yx * 0.113 + 0.37), far);
    gT.rgb *= uGrassC * mix(vec3(0.72, 0.86, 0.72), vec3(1.42, 1.2, 0.95), clamp(0.55 * big + 0.55 * mid - 0.1, 0.0, 1.0));
  }
  if (w.y > 0.02) {
    bool side = an.y < 0.49;
    vec2 uvR = (side ? (an.x > an.z ? vWPos.zy : vWPos.xy) : uvTop) * 0.27, q = vec2(0.0);
    if (far < 0.99) {
      rT = texture2D(tRock, uvR);
      q = (texture2D(tRockN, uvR).xy * 2.0 - 1.0) * (1.0 - far);
    }
    if (far > 0.01) {
      rT = mix(rT, texture2D(tRock, uvR * 0.23 + 0.3), far);
      q += (texture2D(tRockN, uvR * 0.23 + 0.3).xy * 2.0 - 1.0) * 1.4 * far;
    }
    rT.rgb *= uRockC * (0.55 + 0.55 * mid + 0.25 * big);
    pert += (side ? (an.x > an.z ? vec3(0.0, q.y, q.x) : vec3(q.x, q.y, 0.0)) : vec3(q.x, 0.0, q.y)) * w.y * 1.4;
  }
  if (w.z > 0.02) {
    dT = texture2D(tDirt, uvTop * 0.38);
    dT.rgb *= uDirtC * (0.72 + 0.5 * mid);
    if (far < 0.99) {
      vec2 q = texture2D(tDirtN, uvTop * 0.38).xy * 2.0 - 1.0;
      pert += vec3(q.x, 0.0, q.y) * w.z * 0.9 * (1.0 - far);
    }
  }
  // whichever stands highest is seen
  vec3 hb = w.xyz + vec3(gT.a * 0.55, rT.a * 0.6 + 0.05, dT.a * 0.5) * step(0.02, w.xyz);
  float hm = max(hb.x, max(hb.y, hb.z)) - 0.16;
  hb = max(hb - hm, 0.0) * step(0.02, w.xyz);
  hb /= max(1e-4, hb.x + hb.y + hb.z);
  vec3 alb = gT.rgb * hb.x + rT.rgb * hb.y + dT.rgb * hb.z;
  alb *= (0.8 + 0.3 * big) * (1.0 - 0.5 * w.w);
  diffuseColor.rgb *= alb;`)
        .replace('#include <normal_fragment_maps>', `
  vec3 nW2 = normalize(wn + pert);
  normal = normalize((viewMatrix * vec4(nW2, 0.0)).xyz);`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  if (w.w > 0.02) {   // the wet edge shines in the sun
    vec3 hv = normalize(directionalLights[0].direction + normalize(vViewPosition));
    reflectedLight.directDiffuse += directionalLights[0].color * w.w * 0.25 * pow(max(0.0, dot(normal, hv)), 60.0);
  }
  #endif`);
    };
    m.customProgramCacheKey = () => 'land3';
    return m;
  }
}
