// The look of "The jungle": the way through the swamp, up into the canopy of
// the giant trees, down the zip lines to the river, through the gorge of the
// fireflies to the lost golden temple in its lake. The sky goes from a misty
// morning at the camp to a golden sunset at the temple.
//   the land: a height field along the way (banks of forest, the walls of the
//     gorge), drawn with the river's ground material;
//   the water: a ribbon along the way, the river's water (greener);
//   the giant trees: trunks with boughs out to what hangs or rests on them
//     (the decks, the nests, the lianas, the zip lines' ends);
//   the lianas swing with the hero; the zip lines' handles ride with him;
//   the monkeys that throw you, the golden idols to find, the temple.
import * as THREE from 'three';
import { RealWorld, prepareKeys, glowTexture } from '../real/RealWorld.js';
import { buildPlatforms, DrawCull, rod, setShown } from '../real/platforms.js';
import { Forest, foliageMaterial } from '../real/vegetation.js';
import { jungleSpecies, jungleColor } from './jungleFlora.js';
import { cylinder, merge, box, place } from '../real/geometry.js';
import { Terrain, vnoise } from '../river/terrain.js';
import { chunkLevels, TerrainLod, swapLod } from '../real/terrainLod.js';
import { waterMaterial } from '../river/water.js';
import { registerRiverMaterials, rockBlock } from '../river/props.js';
import { JUNGLE } from './jungleConfig.js';
import { PLAN, smooth } from './jungleCourse.js';
import { jungleParts, registerJungleMaterials } from './jungleParts.js';
import { cableY } from './jungleHolds.js';
import { mulberry32 } from '../rng.js';
import { pathChecker } from '../real/limbs.js';

const TAU = Math.PI * 2;
const J = JUNGLE, W = J.WATER;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// the sky by distance along the way (s)
const KEYS = prepareKeys([
  { y: -30, elev: 12, azim: 70, turb: 3.2, ray: 2.0, mie: 0.008, mieG: 0.86, sun: '#ffd4a0', sunI: 2.1, env: 0.62, fog: '#b8ccb8', fogD: 0.0062, exp: 0.56, cov: 0.26 },
  { y: 380, elev: 30, azim: 92, turb: 2.6, ray: 1.8, mie: 0.006, mieG: 0.84, sun: '#ffeccc', sunI: 2.4, env: 0.64, fog: '#a8c6ae', fogD: 0.0052, exp: 0.53, cov: 0.3 },
  { y: 720, elev: 52, azim: 128, turb: 2.2, ray: 1.6, mie: 0.005, mieG: 0.82, sun: '#fff4e2', sunI: 2.6, env: 0.66, fog: '#9cc29e', fogD: 0.0048, exp: 0.5, cov: 0.34 },
  { y: 1220, elev: 44, azim: 160, turb: 2.4, ray: 1.7, mie: 0.005, mieG: 0.82, sun: '#ffeed8', sunI: 2.5, env: 0.64, fog: '#a8c8cc', fogD: 0.0038, exp: 0.51, cov: 0.3 },
  { y: 1760, elev: 22, azim: 186, turb: 3.6, ray: 2.0, mie: 0.007, mieG: 0.86, sun: '#ffcc8c', sunI: 2.2, env: 0.56, fog: '#86a294', fogD: 0.0058, exp: 0.58, cov: 0.22 },
  { y: 2180, elev: 11, azim: 200, turb: 4.6, ray: 2.4, mie: 0.007, mieG: 0.88, sun: '#ffb468', sunI: 2.3, env: 0.6, fog: '#d4b48c', fogD: 0.0034, exp: 0.6, cov: 0.18 },
  { y: 2500, elev: 6, azim: 210, turb: 5.2, ray: 2.8, mie: 0.008, mieG: 0.9, sun: '#ff9a50', sunI: 2.2, env: 0.62, fog: '#dca478', fogD: 0.003, exp: 0.62, cov: 0.14 },
]);

// grass / rock / mud / wet at a point of the land
function mixAt(x, z, h, ny) {
  const n1 = vnoise(x * 0.09, z * 0.09), n2 = vnoise(x * 0.5 + 3.3, z * 0.5);
  const slope = 1 - ny;
  const rock = Math.min(1, smooth(0.2, 0.4, slope + (n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.05));
  const above = h - W;
  let mud = (1 - smooth(0.1, 1.0 + n1 * 0.8, above)) + smooth(0.55, 0.8, n1) * 0.35 * (1 - smooth(2, 6, above));
  // fallen leaves in patches over the forest floor
  mud += smooth(0.45, 0.8, n1 * 0.6 + n2 * 0.4) * 0.5 * smooth(1.5, 4, above);
  mud = Math.min(1 - rock, mud);
  const wet = 1 - smooth(-0.05, 0.35, above);
  return [Math.max(0, 1 - rock - mud), rock, mud, wet];
}

export class JungleWorld extends RealWorld {
  skyKeys() { return KEYS; }
  textureNames() { return ['wood', 'painted', 'stone', 'grass', 'rock', 'bark', 'rings', 'dirt']; }
  cloudAt() { return 0; }
  drawDist() { return J.DRAW[this.quality] || J.DRAW.medium; }
  progressOf(focus, camera) {
    const p = focus || camera.position;
    const pr = this.level.course.project(p.x, p.z, this.phint === undefined ? -1 : this.phint);
    this.phint = pr.i;
    return pr.s;
  }
  flagOut(c) {
    const C = this.level.course;
    const pr = C.project(c.x, c.z);
    const f = C.frame(pr.s), sg = pr.d >= 0 ? 1 : -1;
    return { x: -f.tz * sg, z: f.tx * sg };
  }

  build() {
    const { scene, level, lib } = this;
    this.C = level.course;
    this.uTime = { value: 0 };
    this.low = this.quality === 'low';
    this.glow = glowTexture();
    this.farList = [];
    this.holdState = null;
    registerRiverMaterials(lib);
    registerJungleMaterials(lib, this.uTime);
    this.buildTerrain();
    this.buildWater();
    const { dyn, statics } = buildPlatforms(scene, level, lib, { parts: jungleParts(), extras: null, band: (c) => 'j' + Math.floor((c.s || 0) / 120) });
    this.dyn = dyn;
    this.dives = dyn.filter((d) => d.c.kind === 'dive');
    this.cull = new DrawCull(dyn, statics);
    this.buildCheckpoints();
    for (const f of this.flags) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y + 1.8, z: f.g.position.z, r: 2.5, d: null, small: true });
    this.buildGoal();
    this.buildTrees();
    this.buildRopes();
    this.buildZips();
    this.buildMonkeys();
    this.buildIdols();
    this.buildTemple();
    this.buildRuins();
    this.buildForest();
    this.buildFireflies();
    this.buildSplashes();
    this.buildBirds();
    this.camSolid = { sweep: (ox, oy, oz, dx, dy, dz, t) => this.sweep(ox, oy, oz, dx, dy, dz, t) };
    // (the land, the water, the plants and the platforms' merged meshes never move)
    this.freeze([...this.farList.map((f) => f.o), ...this.terrainLod.blocks.map((b) => b.mesh)]);
  }

  // ------------------------------------------------------------------ the land
  groundAt(x, z, hint = -1) {
    const C = this.C;
    const pr = C.project(x, z, hint);
    this.gh = pr.i;
    const a = Math.abs(pr.d), hw = C.halfW(pr.s);
    let h = C.groundH(pr.s, pr.d);
    // lumps in the forest floor (not in the bed of the water)
    const e = a - hw;
    if (e > 0) h += (vnoise(x * 0.045, z * 0.045) - 0.5) * 3.2 * smooth(0, 12, e) + (vnoise(x * 0.16, z * 0.16) - 0.5) * 0.8 * smooth(0, 4, e);
    return h;
  }
  buildTerrain() {
    const C = this.C;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let s = C.S0; s <= C.S1; s += 10) {
      const f = C.frame(s);
      x0 = Math.min(x0, f.x); x1 = Math.max(x1, f.x); z0 = Math.min(z0, f.z); z1 = Math.max(z1, f.z);
    }
    const M = 200, CH = 96;
    // (grids that fit a chunk exactly; 2.5 m left a strip of 1 m open at its far edges)
    const res = this.low ? [4, 8, 16] : this.quality === 'high' ? [2, 4, 8] : [2.4, 4.8, 9.6];
    this.res0 = res[0];
    const mat = Terrain.prototype.material(this.sets);
    mat.color.set(0xb4c4a0);   // a darker, greener forest floor
    this.terrainLod = new TerrainLod();
    const i0 = Math.floor((x0 - M) / CH), i1 = Math.ceil((x1 + M) / CH);
    const j0 = Math.floor((z0 - M) / CH), j1 = Math.ceil((z1 + M) / CH);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const cx = (i + 0.5) * CH, cz = (j + 0.5) * CH;
      const pr = C.project(cx, cz);
      if (pr.s < C.S0 + 5 || pr.s > C.S1 - 5) { if (Math.hypot(cx - C.frame(pr.s).x, cz - C.frame(pr.s).z) > M + CH) continue; }
      const edge = Math.abs(pr.d) - C.halfW(pr.s) - CH * 0.71;
      if (edge > M) continue;
      const r = edge < 30 ? res[0] : edge < 110 ? res[1] : res[2];
      // (in levels of detail: coarser far from the camera)
      const levels = this.chunk(i * CH, j * CH, CH, r, res[2]);
      const m = new THREE.Mesh(levels[0], mat);
      m.receiveShadow = true;
      this.scene.add(m);
      this.farList.push({ o: m, x: cx, y: 0, z: cz, r: CH * 0.75 });
      this.terrainLod.add(m, levels, cx, cz, CH / 2);
    }
    this.terrainLod.join(this.scene, mat, CH);
  }
  // a chunk's mesh in its levels of detail (the finest first, down to `coarse` m)
  chunk(X0, Z0, size, step, coarse = step) {
    const n = Math.round(size / step) + 1, m = n + 2;
    const H = new Float32Array(m * m);
    for (let j = -1; j <= n; j++) {
      let hint = -1;
      for (let i = -1; i <= n; i++) {
        H[(j + 1) * m + (i + 1)] = this.groundAt(X0 + i * step, Z0 + j * step, hint);
        hint = this.gh;
      }
    }
    return chunkLevels(H, n, X0, Z0, step, coarse, mixAt);
  }

  // ------------------------------------------------------------------ the water
  buildWater() {
    const C = this.C;
    const mat = waterMaterial(this.uTime, this.renderer);
    const ob = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => { ob(sh, r); sh.uniforms.uDeep.value.set(0x0c2a1e); sh.uniforms.uShallow.value.set(0x3e6a40); };
    const speed = (s) => 0.15 + 0.75 * smooth(PLAN.RIVER - 40, PLAN.RIVER, s) * (1 - smooth(PLAN.GORGE - 20, PLAN.GORGE + 40, s)) + 0.35 * smooth(PLAN.GORGE, PLAN.GORGE + 40, s) * (1 - smooth(PLAN.TEMPLE, PLAN.LAKE, s));
    const SEG = 150, DS = 3, NC = 14;
    for (let s0 = C.S0; s0 < C.S1; s0 += SEG) {
      const s1 = Math.min(C.S1, s0 + SEG);
      const pos = [], nor = [], flow = [], riv = [], idx = [];
      const rows = Math.round((s1 - s0) / DS) + 1;
      for (let r = 0; r < rows; r++) {
        const s = s0 + (s1 - s0) * r / (rows - 1);
        const f = C.frame(s), hw = C.halfW(s) + 12;
        const sp = speed(s);
        for (let k = 0; k <= NC; k++) {
          const u = k / NC * 2 - 1, d = Math.sign(u) * Math.pow(Math.abs(u), 0.8) * hw;
          const x = f.x - f.tz * d, z = f.z + f.tx * d;
          pos.push(x, W, z); nor.push(0, 1, 0);
          flow.push(f.tx, f.tz, sp, 0);
          riv.push(d, s, Math.max(0, W - C.groundH(s, d)));
        }
      }
      for (let r = 0; r + 1 < rows; r++) for (let k = 0; k < NC; k++) {
        const a = r * (NC + 1) + k, b = a + 1, c = a + NC + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 4));
      g.setAttribute('aRiver', new THREE.Float32BufferAttribute(riv, 3));
      g.setIndex(idx);
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat);
      m.renderOrder = 2;
      this.scene.add(m);
      const mid = C.frame((s0 + s1) / 2);
      this.farList.push({ o: m, x: mid.x, y: 0, z: mid.z, r: SEG / 2 + 60 });
    }
  }

  // ------------------------------------------------------------------ the giant trees and their boughs
  // Everything up in the air rests on a bough, hangs from one, or is tied to
  // one: a giant tree stands near it (out of the way) and a bough goes over.
  buildTrees() {
    const { level, C } = this;
    const cols = level.colliders;
    const rnd = mulberry32(4242);
    const needs = [];
    const above = (c) => c.y + c.hy - W;
    for (const c of cols) {
      if (!c.render || c.kind === 'ground') continue;
      const top = c.y + c.hy;
      if (c.type === 'branch' || c.type === 'monkey' || c.type === 'nest') {
        if (above(c) > 3) needs.push({ x: c.x, y: top - 0.55, z: c.z, under: true, r: c.br, own: c.id });
      } else if ((c.type === 'deck' || c.type === 'launch' || c.type === 'landing') && above(c) > 6) {
        needs.push({ x: c.x, y: top + (c.type === 'landing' ? 4.2 : 3.6), z: c.z, over: true, own: c.id });
      }
    }
    for (const r of level.ropes) needs.push({ x: r.x, y: r.y, z: r.z, over: true, rope: r });
    for (const z of level.zips) {
      needs.push({ x: z.ax - z.ux * 0.8, y: z.ay + 0.5, z: z.az - z.uz * 0.8, over: true });
      needs.push({ x: z.bx + z.ux * 0.8, y: z.by + 0.5, z: z.bz + z.uz * 0.8, over: true });
    }
    this.monkeySpots = [];
    for (const m of level.monkeys) {
      const M = cols[m.id], sd = (m.id % 2) ? 1 : -1;
      const cs = Math.cos(M.yaw), sn = Math.sin(M.yaw);
      // beside the bough, at its middle (local x out to the side)
      const lx = sd * (M.hx + 0.55);
      const x = M.x + cs * lx, z = M.z - sn * lx;
      this.monkeySpots.push({ m, x, y: m.y - 0.2, z, face: Math.atan2(M.x - x, M.z - z) });
      needs.push({ x, y: m.y + 3.4, z, over: true });
    }
    // what a trunk must keep clear of: every platform, the lianas' swings,
    // the zip lines' cables, the monkeys' throws
    const obst = [];
    for (const c of cols) if (c.render && c.kind !== 'ground') { const b = c.bnd || { x: c.x, z: c.z, r: c.br }; obst.push({ x: b.x, z: b.z, r: b.r + 0.6 }); }
    for (const r of level.ropes) for (let k = -3; k <= 9; k++) obst.push({ x: r.x + r.ux * k, z: r.z + r.uz * k, r: 2.2 });
    for (const z of level.zips) for (let t = 0; t <= 1; t += 2 / z.L) obst.push({ x: z.ax + (z.bx - z.ax) * t, z: z.az + (z.bz - z.az) * t, r: 2.2 });
    for (const m of level.monkeys) {
      const M = cols[m.id];
      if (M.tgx === undefined) continue;
      for (let t = 0; t <= 1; t += 0.1) obst.push({ x: M.x + (M.tgx - M.x) * t, z: M.z + (M.tgz - M.z) * t, r: 2.0 });
    }
    const G = 12, grid = new Map();
    const key = (i, j) => i * 100003 + j;
    for (const o of obst) {
      const i = Math.floor(o.x / G), j = Math.floor(o.z / G);
      if (!grid.has(key(i, j))) grid.set(key(i, j), []);
      grid.get(key(i, j)).push(o);
    }
    const clear = (x, z, r) => {
      const i0 = Math.floor((x - r - 4) / G), i1 = Math.floor((x + r + 4) / G), j0 = Math.floor((z - r - 4) / G), j1 = Math.floor((z + r + 4) / G);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const o of grid.get(key(i, j)) || []) if (Math.hypot(o.x - x, o.z - z) < o.r + r + 0.4) return false;
      return true;
    };
    const trunks = this.trunks = [];
    const limbs = [];
    // a bough from a trunk to what it holds (it must not go through any other platform)
    const pathOK = pathChecker(cols);
    const limbOf = (t, nd) => {
      const dx = nd.x - t.x, dz = nd.z - t.z, dl = Math.hypot(dx, dz) || 1;
      const ux = dx / dl, uz = dz / dl;
      const from = V(t.x + ux * t.r * 0.7, nd.y + (nd.under ? -1.6 : 0.4), t.z + uz * t.r * 0.7);
      const to = nd.over ? V(nd.x + ux * 1.0, nd.y, nd.z + uz * 1.0) : V(nd.x, nd.y, nd.z);
      const mid = from.clone().lerp(to, 0.55); mid.y += 0.5;
      return { from, mid, to };
    };
    const limbOK = (t, nd) => {
      const r = nd.under ? 0.34 : 0.26, l = limbOf(t, nd);
      return pathOK(l.from, l.mid, r * 1.15, nd.own) && pathOK(l.mid, l.to, r, nd.own);
    };
    for (const nd of needs) {
      const pr = C.project(nd.x, nd.z);
      const canopy = pr.s > PLAN.CANOPY - 60 && pr.s < PLAN.DESCENT + 40;
      // the nearest giant tree that can reach, its bough clear of the rest
      const near = [];
      for (const t of trunks) {
        const d = Math.hypot(t.x - nd.x, t.z - nd.z) - t.r;
        if (d < 14 && t.top > nd.y + 2) near.push([d, t]);
      }
      near.sort((a, b) => a[0] - b[0]);
      let best = null, spare = null;
      for (const [, t] of near) if (limbOK(t, nd)) { best = t; break; }
      if (!best) {
        // a new tree beside it (where its bough is clear), else the nearest one after all
        const f = C.frame(pr.s);
        const nx = -f.tz, nz = f.tx;
        const sides = pr.d > 0 ? [1, -1] : [-1, 1];
        const r = canopy ? 1.5 + rnd() * 0.8 : 0.9 + rnd() * 0.5;
        const top = Math.max(nd.y + 7, canopy ? 50 + rnd() * 8 : nd.y + 9 + rnd() * 4);
        out: for (const dist of [5, 7, 9, 11, 13]) for (const sg of sides) for (const along of [0, -3, 3]) {
          const x = nd.x + nx * sg * dist + f.tx * along, z = nd.z + nz * sg * dist + f.tz * along;
          if (!clear(x, z, r)) continue;
          const t = { x, z, r, top, y0: this.groundAt(x, z) - 1.5, canopy };
          if (!limbOK(t, nd)) { if (!spare) spare = t; continue; }
          best = t;
          break out;
        }
        if (!best && near.length) best = near[0][1];
        else if (!best) best = spare;
        if (best && !trunks.includes(best)) {
          trunks.push(best);
          { const k = key(Math.floor(best.x / G), Math.floor(best.z / G)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push({ x: best.x, z: best.z, r: best.r + 1.5 }); }
        }
      }
      if (!best) continue;
      const { from, to } = limbOf(best, nd);
      limbs.push({ from, to, r: nd.under ? 0.34 : 0.26, t: best });
      if (nd.rope) nd.rope.limb = true;
    }
    // draw them, a batch per stretch of the way
    const lib = this.lib;
    const bands = new Map();
    const addGeo = (s, g) => { const k = Math.floor(s / 200); if (!bands.has(k)) bands.set(k, []); bands.get(k).push(g); };
    for (const t of trunks) {
      const s = C.project(t.x, t.z).s;
      const h = t.top - t.y0;
      const g = new THREE.CylinderGeometry(t.r * 0.62, t.r, h, 14, 4, true).translate(t.x, t.y0 + h / 2, t.z);
      // a little uneven
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i) - t.z, p.getX(i) - t.x), y = p.getY(i);
        const k = 1 + 0.06 * Math.sin(a * 5 + t.x) + 0.04 * Math.sin(y * 0.3 + a * 3);
        p.setX(i, t.x + (p.getX(i) - t.x) * k); p.setZ(i, t.z + (p.getZ(i) - t.z) * k);
      }
      g.computeVertexNormals();
      addGeo(s, this.uvTube(g, t.r));
      // buttress roots
      const nr = t.canopy ? 6 : 4;
      for (let k = 0; k < nr; k++) {
        const a = (k / nr) * TAU + t.x;
        const base = this.groundAt(t.x + Math.cos(a) * (t.r + 2.6), t.z + Math.sin(a) * (t.r + 2.6));
        const ra = V(t.x + Math.cos(a) * t.r * 0.6, t.y0 + 1.5 + h * 0.06, t.z + Math.sin(a) * t.r * 0.6), rb = V(t.x + Math.cos(a) * (t.r + 2.6), base - 0.3, t.z + Math.sin(a) * (t.r + 2.6));
        if (!pathOK(ra.clone().lerp(rb, 0.3), rb, t.r * 0.32)) continue;
        addGeo(s, this.uvTube(rod(ra, rb, t.r * 0.32, 6), t.r * 0.3));
      }
      // a few boughs at the top, under the crown
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + t.z, L = 3 + t.r * 2;
        const ba = V(t.x, t.top - 3, t.z), bb = V(t.x + Math.cos(a) * L, t.top + 1.5, t.z + Math.sin(a) * L);
        if (!pathOK(ba.clone().lerp(bb, t.r / L), bb, t.r * 0.25)) continue;
        addGeo(s, this.uvTube(rod(ba, bb, t.r * 0.25, 6), t.r * 0.25));
      }
    }
    for (const l of limbs) {
      const s = C.project(l.to.x, l.to.z).s;
      // a bough rises a little from the trunk, then runs out
      const mid = l.from.clone().lerp(l.to, 0.55); mid.y += 0.5;
      addGeo(s, this.uvTube(rod(l.from, mid, l.r * 1.15, 7), l.r));
      addGeo(s, this.uvTube(rod(mid, l.to, l.r, 7), l.r));
      // the tubes are open: a knot at the bend and a rounded tip close them
      addGeo(s, this.uvTube(new THREE.SphereGeometry(l.r * 1.12, 7, 5).translate(mid.x, mid.y, mid.z), l.r));
      addGeo(s, this.uvTube(new THREE.SphereGeometry(l.r, 7, 5).scale(1, 0.9, 1).translate(l.to.x, l.to.y, l.to.z), l.r));
    }
    const mat = lib.get('bark::7a6a52', true);
    for (const [k, list] of bands) {
      const m = new THREE.Mesh(merge(list), mat);
      m.castShadow = true; m.receiveShadow = true;
      this.scene.add(m);
      m.geometry.computeBoundingSphere();
      const b = m.geometry.boundingSphere;
      this.farList.push({ o: m, x: b.center.x, y: b.center.y, z: b.center.z, r: b.radius });
      void k;
    }
  }
  // (bark on a tube: uvs round it and along it)
  uvTube(g, r) {
    g = g.index ? g.toNonIndexed() : g;
    const p = g.attributes.position, n = g.attributes.normal;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(n.getZ(i), n.getX(i));
      uv[i * 2] = (a * Math.max(0.3, r)) / 1.6;
      uv[i * 2 + 1] = (p.getY(i) + p.getX(i) * 0.3) / 2.4;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    return g;
  }

  // ------------------------------------------------------------------ the lianas
  buildRopes() {
    const mat = this.lib.get('vine', true);
    this.ropes = [];
    for (const r of this.level.ropes) {
      const L = r.L + 0.4;
      const parts = [new THREE.CylinderGeometry(0.05, 0.075, L, 6, 6, true).translate(0, -L / 2, 0)];
      // a twist of vine round it, a loop at the end to hold
      const p = parts[0].attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * 2.2) * 0.02); }
      parts[0].computeVertexNormals();
      parts.push(new THREE.TorusGeometry(0.16, 0.04, 5, 12).translate(0, -L + 0.12, 0));
      for (let k = 0; k < 6; k++) {
        const y = -0.6 - k * (L - 1.4) / 6, a = k * 2.1;
        parts.push(new THREE.PlaneGeometry(0.22, 0.4).translate(0.12, 0, 0).rotateY(a).translate(0, y, 0));
      }
      const geo = merge(parts.map((g) => { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.position.set(r.x, r.y, r.z);
      this.scene.add(m);
      this.ropes.push({ r, m, tx: 0, tz: 0, vx: 0, vz: 0, held: false });
    }
  }
  updateRopes(dt) {
    const h = this.holdState, t = this.time;
    const q = new THREE.Quaternion(), down = V(0, -1, 0), d = V(0, 0, 0);
    // (a rope out in the fog is neither drawn nor swung)
    const c = this.cullCam, D2 = (this.drawDist() * 1.2) ** 2;
    for (const R of this.ropes) {
      const r = R.r;
      const show = !c || (r.x - c.x) ** 2 + (r.z - c.z) ** 2 < D2 + r.L * r.L;
      R.m.visible = show;
      if (!show) continue;
      if (h && h.kind === 'swing' && h.o === r && this.heroPos) {
        // the rope runs from where it hangs to the hero's hands
        const hp = this.heroPos;
        const dx = hp.x - r.x, dy = hp.y + J.SWING.HAND - r.y, dz = hp.z - r.z, l = Math.hypot(dx, dy, dz) || 1;
        const ntx = dx / l, ntz = dz / l;
        R.vx = (ntx - R.tx) / Math.max(dt, 1e-3); R.vz = (ntz - R.tz) / Math.max(dt, 1e-3);
        R.tx = ntx; R.tz = ntz; R.held = true;
      } else {
        // swinging back to rest, and a breath of wind
        if (R.held) { R.held = false; R.vx *= 0.6; R.vz *= 0.6; }
        const g = 9.8 / r.L;
        const wx = Math.sin(t * 0.5 + r.x) * 0.02, wz = Math.cos(t * 0.43 + r.z) * 0.02;
        R.vx += (-(R.tx - wx) * g - R.vx * 0.9) * dt; R.vz += (-(R.tz - wz) * g - R.vz * 0.9) * dt;
        R.tx += R.vx * dt; R.tz += R.vz * dt;
        const m = Math.hypot(R.tx, R.tz);
        if (m > 0.95) { R.tx *= 0.95 / m; R.tz *= 0.95 / m; }
      }
      d.set(R.tx, -Math.sqrt(Math.max(0.02, 1 - R.tx * R.tx - R.tz * R.tz)), R.tz).normalize();
      q.setFromUnitVectors(down, d);
      R.m.quaternion.copy(q);
    }
  }

  // ------------------------------------------------------------------ the zip lines
  buildZips() {
    const lib = this.lib;
    const cables = [];
    this.zipHandles = [];
    for (const z of this.level.zips) {
      const pts = [];
      pts.push(V(z.ax - z.ux * 0.8, z.ay + 0.5, z.az - z.uz * 0.8));
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        pts.push(V(z.ax + (z.bx - z.ax) * t, cableY(z, t), z.az + (z.bz - z.az) * t));
      }
      pts.push(V(z.bx + z.ux * 0.8, z.by + 0.5, z.bz + z.uz * 0.8));
      cables.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.03, 5));
      // the handle (a trolley): a pulley riding the cable in a frame, two short
      // straps and a bar right under it where the hands hold on
      const g = new THREE.Group(), B = J.ZIP.BAR;
      const pulley = new THREE.Mesh(merge([
        new THREE.CylinderGeometry(0.075, 0.075, 0.05, 14).rotateZ(Math.PI / 2),
        box(0.03, 0.2, 0.17, 0.005, [1, 1]).translate(0.035, -0.04, 0), box(0.03, 0.2, 0.17, 0.005, [1, 1]).translate(-0.035, -0.04, 0),
      ]), lib.get('iron'));
      g.add(pulley);
      const strapMat = lib.get('painted:e8c040');
      const sl = B - 0.1;
      const straps = merge([box(0.035, sl, 0.03, 0.005, [1, 1]).rotateZ(0.5).translate(0.13, -0.1 - sl / 2, 0), box(0.035, sl, 0.03, 0.005, [1, 1]).rotateZ(-0.5).translate(-0.13, -0.1 - sl / 2, 0)]);
      g.add(new THREE.Mesh(straps, strapMat));
      g.add(new THREE.Mesh(cylinder(0.022, 0.56, 0.01, [1, 1], 8).rotateZ(Math.PI / 2).translate(0, -B, 0), lib.get('bark::8c7a66')));
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(g);
      const H = { z, g, t: 0, back: 0 };
      this.zipHandles.push(H);
      this.placeHandle(H, 0);
    }
    if (cables.length) {
      const m = new THREE.Mesh(merge(cables.map((g) => { g = g.index ? g.toNonIndexed() : g; return g; })), lib.get('iron'));
      m.castShadow = true;
      this.scene.add(m);
    }
  }
  placeHandle(H, t) {
    const z = H.z;
    H.g.position.set(z.ax + (z.bx - z.ax) * t, cableY(z, t) - 0.02, z.az + (z.bz - z.az) * t);
    H.g.rotation.set(0, Math.atan2(z.ux, z.uz), 0);   // (the bar across the cable, the wheel along it)
  }
  updateZips(dt) {
    const h = this.holdState;
    const c = this.cullCam, D = this.drawDist() * 1.2;
    for (const H of this.zipHandles) {
      // (a handle out in the fog is not drawn)
      const p = H.g.position;
      H.g.visible = !c || (p.x - c.x) ** 2 + (p.z - c.z) ** 2 < D * D;
      if (h && h.kind === 'zip' && h.o === H.z) {
        // (where the hero is drawn, not the physics' step: the hands and the bar move as one)
        const hp = this.heroPos, z = H.z;
        H.t = hp ? Math.max(0, Math.min(1, ((hp.x - z.ax) * z.ux + (hp.z - z.az) * z.uz) / z.L)) : h.t;
        H.back = 2.5;
      }
      else if (H.t > 0) {
        H.back -= dt;
        if (H.back < 0) H.t = Math.max(0, H.t - dt * 0.35);
      }
      this.placeHandle(H, H.t);
    }
  }

  // ------------------------------------------------------------------ the monkeys
  buildMonkeys() {
    const lib = this.lib;
    const fur = new THREE.MeshStandardMaterial({ color: 0x6a4428, roughness: 0.85 });
    const face = new THREE.MeshStandardMaterial({ color: 0xe0b890, roughness: 0.7 });
    const eye = lib.get('eye');
    this.monkeys = [];
    const vineMat = lib.get('vine');
    for (const sp of this.monkeySpots) {
      const root = new THREE.Group();
      root.position.set(sp.x, sp.y, sp.z);
      root.rotation.y = sp.face;
      // it hangs from a liana by one arm
      const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 3.6, 5).translate(0, 1.8 + 0.9, 0), vineMat);
      root.add(vine);
      const body = new THREE.Group();
      root.add(body);
      body.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10).scale(1, 1.25, 0.9).translate(0, 0.45, 0), fur));
      body.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8).scale(1, 1.2, 0.6).translate(0, 0.42, 0.16), face));
      const head = new THREE.Group();
      head.position.set(0, 0.92, 0);
      body.add(head);
      head.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), fur));
      head.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8).scale(1, 0.85, 0.6).translate(0, -0.03, 0.14), face));
      for (const sx of [-1, 1]) {
        head.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8).scale(0.5, 1, 1).translate(sx * 0.22, 0.03, 0), face));
        head.add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6).translate(sx * 0.07, 0.04, 0.22), eye));
      }
      // arms: the left holds the liana up, the right reaches out to the bough
      const armL = new THREE.Group(); armL.position.set(-0.24, 0.72, 0); body.add(armL);
      armL.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 6).translate(0, 0.47, 0), fur));
      const armR = new THREE.Group(); armR.position.set(0.24, 0.72, 0); body.add(armR);
      armR.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6).translate(0, -0.4, 0), fur));
      for (const sx of [-1, 1]) body.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.55, 6).translate(sx * 0.13, 0.0, 0), fur));
      // a curly tail
      const tailPts = [];
      for (let k = 0; k <= 12; k++) { const a = k / 12; tailPts.push(V(Math.sin(a * 4) * 0.25 * a, 0.25 - a * 0.6, -0.25 - a * 0.35)); }
      body.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailPts), 16, 0.035, 5), fur));
      root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      this.scene.add(root);
      this.monkeys.push({ id: sp.m.id, root, body, head, armL, armR, throwT: 9, ph: sp.m.id * 0.7 });
    }
  }
  monkeyThrow(id) {
    const m = this.monkeys.find((k) => k.id === id);
    if (m) m.throwT = 0;
  }
  updateMonkeys(dt, f) {
    const t = this.time;
    for (const m of this.monkeys) {
      const p = m.root.position;
      const near = f ? Math.hypot(f.x - p.x, f.z - p.z) < 9 && Math.abs(f.y - p.y) < 6 : false;
      m.root.visible = !f || Math.hypot(f.x - p.x, f.z - p.z) < 160;
      if (!m.root.visible) continue;
      m.throwT += dt;
      const sw = Math.sin(t * (near ? 3.2 : 1.4) + m.ph);
      m.body.rotation.z = sw * 0.12;
      m.head.rotation.y = near ? Math.sin(t * 2.5 + m.ph) * 0.4 : sw * 0.2;
      // excited when you come near; a big swing of the arm when it throws you
      const k = m.throwT < 0.6 ? Math.sin((m.throwT / 0.6) * Math.PI) : 0;
      m.armR.rotation.x = -0.3 - (near ? 0.4 + 0.3 * Math.sin(t * 6 + m.ph) : 0) - k * 2.2;
      m.body.position.y = near ? Math.abs(Math.sin(t * 5 + m.ph)) * 0.08 : 0;
    }
  }

  // ------------------------------------------------------------------ the golden idols
  buildIdols() {
    const gold = this.lib.get('gold');
    const gem = this.lib.get('gem');
    const parts = [
      new THREE.CylinderGeometry(0.16, 0.22, 0.34, 10).translate(0, 0.17, 0),
      new THREE.SphereGeometry(0.17, 14, 10).translate(0, 0.48, 0),
      new THREE.SphereGeometry(0.07, 8, 6).translate(-0.17, 0.52, 0),
      new THREE.SphereGeometry(0.07, 8, 6).translate(0.17, 0.52, 0),
      new THREE.CylinderGeometry(0.24, 0.26, 0.06, 12).translate(0, 0.0, 0),
    ];
    const body = merge(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
    const eyes = merge([new THREE.SphereGeometry(0.035, 8, 6).translate(-0.06, 0.52, 0.15), new THREE.SphereGeometry(0.035, 8, 6).translate(0.06, 0.52, 0.15)].map((g) => g.toNonIndexed()));
    this.idols = this.level.idols.map((d, i) => {
      const g = new THREE.Group();
      g.position.set(d.x, d.y - 0.35, d.z);
      g.scale.setScalar(1.45);
      const b = new THREE.Mesh(body, gold); b.castShadow = true; g.add(b);
      g.add(new THREE.Mesh(eyes, gem));
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffcc55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.85 }));
      halo.position.y = 0.35; halo.scale.setScalar(2.1);
      g.add(halo);
      this.scene.add(g);
      return { g, halo, y: d.y - 0.35, ph: i * 1.3, taken: false };
    });
  }
  setIdolTaken(i, taken) {
    const it = this.idols[i];
    if (!it) return;
    it.taken = taken;
    it.g.visible = !taken;
  }
  idolBurst(i) {
    const it = this.idols[i];
    if (it) this.splash(it.g.position.x, it.g.position.y, it.g.position.z, 0.6, 0xffd060);
  }
  updateIdols(f) {
    const t = this.time;
    for (const it of this.idols) {
      if (it.taken) continue;
      const p = it.g.position;
      const far = f && (p.x - f.x) ** 2 + (p.z - f.z) ** 2 > 140 * 140;
      it.g.visible = !far;
      if (far) continue;
      it.g.rotation.y = t * 1.4 + it.ph;
      p.y = it.y + Math.sin(t * 2 + it.ph) * 0.12;
      it.halo.material.opacity = 0.65 + 0.25 * Math.sin(t * 3 + it.ph);
    }
  }

  // ------------------------------------------------------------------ the lost golden temple
  buildTemple() {
    const C = this.C, lib = this.lib;
    const s = PLAN.END + 50, f = C.frame(s);
    const yaw = Math.atan2(f.tx, f.tz);
    const stone = [], gold = [], vines = [];
    const T = new THREE.Group();
    T.position.set(f.x, 0, f.z);
    T.rotation.y = yaw;
    const tiers = 8, h = 6.2;
    let y = -1.5;
    for (let k = 0; k < tiers; k++) {
      const w = 64 - k * 6.4;
      // (a plain bevelled block: the texture carries the stonework; a rough block this big is 20 000 triangles)
      stone.push(box(w, h, w, 0.35, [3.2, 3.2], k * 0.37, k * 0.21).translate(0, y + h / 2, 0));
      gold.push(box(w + 0.3, 0.35, w + 0.3, 0.05, [1, 1]).translate(0, y + h - 0.2, 0));
      // vines hanging down the tiers
      for (let v = 0; v < 6; v++) {
        const a = (v / 6) * TAU + k, side = Math.floor(v / 1.5) % 4;
        const along = (Math.sin(a * 3.1) * 0.45) * w;
        // (just clear of the gold band, w/2 + 0.15: a vine face in its plane would flicker)
        const px = side === 0 ? along : side === 1 ? w / 2 + 0.21 : side === 2 ? -along : -w / 2 - 0.21;
        const pz = side === 0 ? w / 2 + 0.21 : side === 1 ? along : side === 2 ? -w / 2 - 0.21 : -along;
        vines.push(box(0.6, h * (0.4 + 0.5 * Math.abs(Math.sin(a))), 0.1, 0.02, [1, 1]).rotateY(side % 2 ? Math.PI / 2 : 0).translate(px, y + h * 0.6, pz));
      }
      y += h;
    }
    // the shrine on top: pillars and a golden roof
    const top = y;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) stone.push(cylinder(0.9, 7, 0.05, [2, 2], 12).translate(sx * 6, top + 3.5, sz * 6));
    stone.push(box(15, 1, 15, 0.1, [2, 2]).translate(0, top + 7.5, 0));
    gold.push(new THREE.ConeGeometry(10.5, 8, 4).rotateY(Math.PI / 4).translate(0, top + 12, 0));
    // a great golden face over the stairs, looking down the way
    gold.push(new THREE.SphereGeometry(4.2, 18, 12).scale(1, 1.1, 0.5).translate(0, top - 9, 32 - 6.4 * 3.3));
    // the grand stair up the front, down to the water
    for (let k = 0; k < 24; k++) stone.push(box(10, 0.8, 2.6, 0.04, [2, 2]).translate(0, -1 + k * 2, 33 - k * 1.3));
    const sm = new THREE.Mesh(merge(stone.map((g) => (g.index ? g.toNonIndexed() : g))), lib.get('stone::d0b88a', true));
    const gm = new THREE.Mesh(merge(gold.map((g) => (g.index ? g.toNonIndexed() : g))), lib.get('gold'));
    const vm = new THREE.Mesh(merge(vines.map((g) => (g.index ? g.toNonIndexed() : g))), lib.get('vine'));
    for (const m of [sm, gm, vm]) { m.castShadow = true; m.receiveShadow = true; T.add(m); }
    // the face of the temple looks back down the way
    T.rotation.y = yaw + Math.PI;
    this.scene.add(T);
    this.temple = T;
    // a light on top that you see from far away
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffd070, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    beacon.position.set(f.x, top + 18, f.z);
    beacon.scale.setScalar(16);
    this.scene.add(beacon);
    this.templeBeacon = beacon;
    this.templeBox = { x: f.x, z: f.z, yaw: yaw + Math.PI, half: 32, top };
  }

  // ------------------------------------------------------------------ old stones in the forest (the gorge and the temple)
  buildRuins() {
    const C = this.C, rnd = mulberry32(77);
    const parts = [], mossy = [];
    this.deco = [];
    for (let s = PLAN.GORGE - 40; s < PLAN.END + 10; s += 7 + rnd() * 8) {
      const sg = rnd() < 0.5 ? -1 : 1;
      const d = sg * (C.halfW(s) + 1.5 + rnd() * 16);
      const p = C.toWorld(s, d);
      if (Math.abs(d) < C.lerp(C.cw, s) + 2) continue;
      const g = this.groundAt(p.x, p.z);
      if (g < W - 0.3 || g > 30) continue;
      const k = rnd();
      if (k < 0.45) {
        const hh = 1.5 + rnd() * 4, r = 0.6 + rnd() * 0.4;
        parts.push(cylinder(r, hh, 0.05, [2, 2], 10).translate(p.x, g + hh / 2 - 0.3, p.z));
        this.deco.push({ x: p.x, z: p.z, r, bottom: g - 1, top: g + hh });
      } else {
        const w = 1.2 + rnd() * 1.6, hh = 0.8 + rnd() * 1.4;
        const geo = rockBlock(w, hh, w * (0.7 + rnd() * 0.5), 200 + s, 0.04).rotateY(rnd() * TAU).rotateZ((rnd() - 0.5) * 0.3).translate(p.x, g + hh / 2 - 0.25, p.z);
        (k < 0.75 ? parts : mossy).push(geo);
        this.deco.push({ x: p.x, z: p.z, r: w * 0.7, bottom: g - 1, top: g + hh });
      }
    }
    const add = (list, mat) => {
      if (!list.length) return;
      const m = new THREE.Mesh(merge(list.map((g) => (g.index ? g.toNonIndexed() : g))), this.lib.get(mat, true));
      m.castShadow = true; m.receiveShadow = true;
      this.scene.add(m);
    };
    add(parts, 'stone::a8ab94');
    add(mossy, 'rock::7d8a68');
  }

  // ------------------------------------------------------------------ the forest
  buildForest() {
    const { C, level } = this;
    const rnd = mulberry32(2024);
    const forest = new Forest(rnd);
    Object.assign(forest.S, jungleSpecies());
    const add = (kind, x, y, z, sc, ar) => forest.add(kind, x, y, z, sc, ar, 1, 1, jungleColor(kind, rnd));
    const palms = [];
    const cols = level.colliders;
    // what the plants keep clear of (the platforms and the trunks)
    const G = 10, grid = new Map(), key = (i, j) => i * 100003 + j;
    const put = (x, z, r, y0, y1) => { const k = key(Math.floor(x / G), Math.floor(z / G)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push({ x, z, r, y0, y1 }); };
    for (const c of cols) if (c.render && c.kind !== 'ground') { const b = c.bnd || { x: c.x, z: c.z, r: c.br, y0: c.y - c.hy, y1: c.y + c.hy }; put(b.x, b.z, b.r + 0.6, b.y0, b.y1 + 2.5); }
    for (const t of this.trunks) put(t.x, t.z, t.r + 1.5, -10, 80);
    for (const r of this.deco) put(r.x, r.z, r.r + 0.6, -10, 80);
    const clear = (x, z, r, y0, y1) => {
      const i0 = Math.floor((x - r - 6) / G), i1 = Math.floor((x + r + 6) / G), j0 = Math.floor((z - r - 6) / G), j1 = Math.floor((z + r + 6) / G);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const o of grid.get(key(i, j)) || []) {
        if (o.y1 < y0 || o.y0 > y1) continue;
        if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false;
      }
      return true;
    };
    // as many plants for each stretch of the way, however long the course is
    const N = Math.round((this.low ? 5200 : this.quality === 'high' ? 12000 : 8600) * (C.S1 - C.S0) / 2610);
    const area = (s) => 'b' + Math.floor(s / 160);
    for (let n = 0; n < N; n++) {
      const s = C.S0 + rnd() * (C.S1 - C.S0);
      const sg = rnd() < 0.5 ? -1 : 1;
      const hw = C.halfW(s), cw = C.lerp(C.cw, s);
      const k = rnd();
      // near the water: ferns, big leaves, bamboo, reeds; further: the trees of the forest
      const e = k < 0.5 ? Math.pow(rnd(), 1.5) * 34 : 3 + Math.pow(rnd(), 0.85) * 150;
      const d = sg * (hw + e - (k < 0.1 ? 2.5 : 0));
      const p = C.toWorld(s, d);
      const y = this.groundAt(p.x, p.z);
      const canopy = s > PLAN.CANOPY - 40 && s < PLAN.DESCENT + 30;
      const camp = s < PLAN.CANOPY + 60;
      const gorgeTop = y > 30;
      if (k < 0.1) {
        // reeds in the shallows
        if (y > W + 0.3 || y < W - 0.9) continue;
        if (!clear(p.x, p.z, 0.6, y, y + 2)) continue;
        forest.add('reed', p.x, y, p.z, 1 + rnd() * 0.7, area(s));
        continue;
      }
      if (y < W + 0.15) continue;
      if (k < 0.5) {
        const r = rnd();
        // the camp stands in a bamboo forest; elsewhere a clump now and then
        if (r < (camp ? 0.3 : 0.06)) {
          const sc = 0.8 + rnd() * 0.6;
          if (!clear(p.x, p.z, 1.3, y, y + 9 * sc)) continue;
          add('bamboo', p.x, y - 0.1, p.z, sc, area(s));
          continue;
        }
        const kind = r < 0.5 ? 'banana' : r < 0.8 ? 'fern' : 'bush';
        const sc = kind === 'banana' ? 1.1 + rnd() * 1.1 : kind === 'fern' ? 1.5 + rnd() * 1.8 : 1.2 + rnd() * 1.8;
        if (!clear(p.x, p.z, sc * 0.6, y, y + sc * 1.4)) continue;
        add(kind, p.x, y - 0.05, p.z, sc, area(s));
        continue;
      }
      // a tree: tall, broad crowns; under the canopy walk they are giants too
      const far = e > 55;
      const giant = (canopy && e > 8) || rnd() < 0.22;
      const big = giant ? 3.0 + rnd() * 1.4 : 2.2 + rnd() * 1.6;
      if (Math.abs(d) < cw + 3 && big > 2.6) continue;
      if (!clear(p.x, p.z, big * 0.9, y, y + big * 7)) continue;
      const r2 = rnd();
      if (r2 < 0.2 && !canopy) palms.push({ x: p.x, y, z: p.z, s: 0.9 + rnd() * 0.6, yaw: rnd() * TAU });
      else {
        const kind = (giant ? 'kapok' : 'jtree') + (far ? 'Lo' : '');
        add(kind, p.x, y - 0.3, p.z, gorgeTop ? big * 0.8 : big, area(s));
      }
    }
    // the crowns of the giant trees: a roof of leaves over the canopy walk
    for (const t of this.trunks) {
      const s = C.project(t.x, t.z).s;
      add('bush', t.x, t.top - 1.5, t.z, (t.canopy ? 7 : 3.5) + rnd() * 2, area(s));
      if (t.canopy) for (let k = 0; k < 3; k++) {
        const a = rnd() * TAU, R = 4 + rnd() * 4;
        add('bush', t.x + Math.cos(a) * R, t.top - 3 + rnd() * 3, t.z + Math.sin(a) * R, 4 + rnd() * 2.5, area(s));
      }
    }
    const fol = foliageMaterial();
    this.foliage = fol;
    this.plants = forest.build(this.scene, fol.material);
    // far groups: the coarse trees, and no small plants (a pixel or two each)
    forest.setupLod(this.low ? { far: 130, hide: ['banana', 'fern', 'reed'], hideAt: 110 } : { far: 170, hide: ['banana', 'fern', 'reed'], hideAt: 140 });
    this.forest = forest;
    // (the plants too go where the fog hides them: from the menu's flight along
    // the water three quarters of them stood past the fog and were drawn all the same)
    for (const m of this.plants) this.farOf(m, true);
    this.buildPalms(palms);
  }
  buildPalms(list) {
    this.palmLod = [];
    if (!list.length) return;
    const brown = new THREE.Color('#7a6248'), green = new THREE.Color('#3f7a2c'), light = new THREE.Color('#6a9a3a');
    const paint = (g, c, c2 = null) => {
      g = g.index ? g.toNonIndexed() : g;
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const k = c2 ? Math.min(1, Math.max(0, (g.attributes.position.getY(i) - 9) * 0.25)) : 0;
        const cc = c2 ? c.clone().lerp(c2, k) : c;
        col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.computeVertexNormals();
      return g;
    };
    // (lo: the same palm far away, with fewer sides and segments)
    const make = (lo) => {
      const parts = [];
      const path = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.6, 4, 0), V(1.6, 8, 0), V(2.6, 11, 0)]);
      parts.push(paint(new THREE.TubeGeometry(path, lo ? 4 : 10, lo ? 0.3 : 0.28, lo ? 4 : 6), brown));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        const f = new THREE.PlaneGeometry(0.9, 4.6, 1, lo ? 2 : 6).translate(0, 2.3, 0);
        const p = f.attributes.position;
        for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * (1 - y / 5.2), y * 0.85, -0.08 * y * y); }
        f.rotateX(-Math.PI / 2 + 0.5).rotateY(a).translate(2.6, 11, 0);
        parts.push(paint(f, green, light));
      }
      const geo = new THREE.BufferGeometry();
      let n = 0;
      for (const g of parts) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
      let o = 0;
      for (const g of parts) {
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
        o += g.attributes.position.count;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    };
    const geo = make(false), geoLo = make(true);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
    // in batches along the way (each is culled on its own)
    const C = this.C;
    const groups = new Map();
    for (const p of list) { const k = Math.floor(C.project(p.x, p.z).s / 300); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const items of groups.values()) {
      const inst = new THREE.InstancedMesh(geo, mat, items.length);
      items.forEach((p, i) => {
        q.setFromEuler(e.set(0, p.yaw, 0));
        m4.compose(V(p.x, p.y - 0.1, p.z), q, V(p.s, p.s, p.s));
        inst.setMatrixAt(i, m4);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.receiveShadow = true;
      this.scene.add(inst);
      this.farOf(inst, true);
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of items) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
      this.palmLod.push({ m: inst, hi: geo, lo: geoLo, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, far: false });
    }
  }
  /** a mesh or a batch of plants to hide past the fog (small: hidden a little sooner, where the fog is nearly whole) */
  farOf(o, small = false) {
    let bs;
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); bs = o.boundingSphere; } else { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); bs = g.boundingSphere; }
    if (!bs || !Number.isFinite(bs.radius)) return;
    o.updateMatrixWorld();
    const c = bs.center.clone().applyMatrix4(o.matrixWorld);
    this.farList.push({ o, x: c.x, y: c.y, z: c.z, r: bs.radius * o.matrixWorld.getMaxScaleOnAxis(), small });
  }

  // ------------------------------------------------------------------ fireflies (the gorge, the temple at dusk) and butterflies (the canopy)
  buildFireflies() {
    const N = this.low ? 50 : 90;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const m = new THREE.PointsMaterial({ map: this.glow, size: 0.4, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.flies = new THREE.Points(g, m);
    this.flies.frustumCulled = false;
    const rnd = mulberry32(3);
    this.flyData = Array.from({ length: N }, () => ({ x: (rnd() - 0.5) * 50, y: rnd() * 14 - 4, z: (rnd() - 0.5) * 50, p: rnd() * TAU, f: 0.5 + rnd() }));
    this.scene.add(this.flies);
  }
  updateFireflies(f) {
    const vis = smooth(PLAN.GORGE - 30, PLAN.GORGE + 30, this.hs);
    this.flies.visible = vis > 0.02;
    if (!this.flies.visible) return;
    const p = this.flies.geometry.attributes.position, c = this.flies.geometry.attributes.color;
    const t = this.time;
    const wrap = (v, cc, s) => cc + ((((v - cc) % s) + s * 1.5) % s) - s / 2;
    this.flyData.forEach((d, i) => {
      const x = wrap(d.x + Math.sin(t * 0.3 * d.f + d.p) * 2, f.x, 50), z = wrap(d.z + Math.cos(t * 0.27 * d.f + d.p) * 2, f.z, 50);
      p.setXYZ(i, x, Math.max(W + 0.4, f.y + d.y + Math.sin(t * 0.8 * d.f + d.p) * 0.5), z);
      const b = Math.max(0, Math.sin(t * 2.2 * d.f + d.p * 3)) ** 3 * vis;
      const gold = i % 3 === 0;
      c.setXYZ(i, (gold ? 1.0 : 0.6) * b, (gold ? 0.85 : 1.0) * b, (gold ? 0.3 : 0.45) * b);
    });
    p.needsUpdate = true; c.needsUpdate = true;
  }

  // ------------------------------------------------------------------ splashes (a ring on the water and drops)
  buildSplashes() {
    this.splashes = [];
    const ringGeo = new THREE.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xeef6f0, transparent: true, opacity: 0, depthWrite: false }));
      ring.renderOrder = 3;
      ring.visible = false;
      this.scene.add(ring);
      const n = 26;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const drops = new THREE.Points(g, new THREE.PointsMaterial({ map: this.glow, color: 0xeef6f0, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false }));
      drops.frustumCulled = false;
      drops.visible = false;
      this.scene.add(drops);
      this.splashes.push({ ring, drops, t: 9, size: 1, v: Array.from({ length: n }, () => new THREE.Vector3()), o: new THREE.Vector3() });
    }
    this.nextSplash = 0;
  }
  splash(x, y, z, size = 1, color = 0xeef6f0) {
    const sp = this.splashes[this.nextSplash];
    this.nextSplash = (this.nextSplash + 1) % this.splashes.length;
    sp.t = 0; sp.size = size; sp.o.set(x, y, z);
    sp.ring.material.color.setHex(color); sp.drops.material.color.setHex(color);
    sp.ring.visible = color === 0xeef6f0;
    sp.noRing = color !== 0xeef6f0;
    for (const v of sp.v) {
      const a = Math.random() * TAU, h = (0.4 + Math.random() * 0.6) * size;
      v.set(Math.cos(a) * h * 1.6, (2.2 + Math.random() * 2.2) * Math.sqrt(size), Math.sin(a) * h * 1.6);
    }
  }
  updateSplashes(dt) {
    for (const sp of this.splashes) {
      if (sp.t > 1.6) { sp.ring.visible = false; sp.drops.visible = false; continue; }
      sp.t += dt;
      const k = sp.t / 1.6;
      sp.ring.visible = !sp.noRing;
      sp.ring.position.set(sp.o.x, sp.o.y + 0.03, sp.o.z);
      sp.ring.scale.setScalar(sp.size * (0.4 + k * 2.6));
      sp.ring.material.opacity = (1 - k) * 0.7;
      sp.drops.visible = sp.t < 1.0;
      const a = sp.drops.geometry.attributes.position;
      for (let i = 0; i < sp.v.length; i++) {
        const v = sp.v[i];
        const y = sp.o.y + v.y * sp.t - 4.9 * sp.t * sp.t;
        a.setXYZ(i, sp.o.x + v.x * sp.t, sp.noRing ? y : Math.max(sp.o.y, y), sp.o.z + v.z * sp.t);
      }
      a.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ the camera keeps out of the land, the trunks and the temple
  sweep(ox, oy, oz, dx, dy, dz, t) {
    let hint = this.camHint === undefined ? -1 : this.camHint;
    for (let s = 0.3; s < t; s += 0.35) {
      const x = ox + dx * s, y = oy + dy * s, z = oz + dz * s;
      const g = this.groundAt(x, z, hint);
      hint = this.gh;
      if (y < g + 0.45) return Math.max(0.2, s - 0.4);
      for (const tr of this.nearTrunks || []) {
        if (y < tr.y0 || y > tr.top + 1) continue;
        const rr = tr.r + 0.5;
        if ((x - tr.x) ** 2 + (z - tr.z) ** 2 < rr * rr) return Math.max(0.2, s - 0.4);
      }
      const T = this.templeBox;
      if (T) {
        const lx = x - T.x, lz = z - T.z, cs = Math.cos(T.yaw), sn = Math.sin(T.yaw);
        const ax = Math.abs(cs * lx - sn * lz), az = Math.abs(sn * lx + cs * lz);
        const tier = Math.floor((y + 1.5) / 6.2), half = 32 - tier * 3.2 + 0.4;
        if (tier >= 0 && tier < 8 && ax < half && az < half) return Math.max(0.2, s - 0.4);
      }
    }
    this.camHint = hint;
    return t;
  }

  // ------------------------------------------------------------------ per frame
  // the far things (land, water, boughs) go where the fog covers them
  fogCull(cam) {
    // exp2 fog: past 2.5 / density it is 99.8 % fog colour; the plants already
    // where it is 96 % (on low 85 %, on high 98.8 %), as on the river
    const k = 1 / Math.max(1e-4, this.fog.density);
    const D = 2.5 * k, Ds = (this.low ? 1.38 : this.quality === 'high' ? 2.1 : 1.8) * k;
    for (const f of this.farList) {
      const dx = f.x - cam.x, dz = f.z - cam.z, lim = (f.small ? Ds : D) + f.r;
      const on = dx * dx + dz * dz < lim * lim;
      if (on) setShown(f, true); else if (!f.home) setShown(f, false);   // (hidden: out of the scene too)
    }
  }
  updateExtras(dt, camera, focus) {
    const f = focus || camera.position;
    this.uTime.value = this.time;
    this.fogCull(camera.position);
    this.terrainLod.update(camera.position);
    this.forest.updateLod(camera.position);
    swapLod(this.palmLod, camera.position, this.low ? 130 : 170);
    // the trunks near the camera (for the camera's sweep)
    if (!this.trunkT || this.time - this.trunkT > 0.5) {
      this.trunkT = this.time;
      const c = camera.position;
      this.nearTrunks = this.trunks.filter((t) => (t.x - c.x) ** 2 + (t.z - c.z) ** 2 < 30 * 30);
    }
    // the diving animals: a shudder and bubbles before they go under
    for (const d of this.dives) {
      if (d.far) continue;
      const c = d.c;
      d.group.rotation.z = c.warn > 0 ? Math.sin(this.time * 22 + c.id) * 0.05 * c.warn : 0;
      if (c.warn > 0.2 && Math.random() < dt * 4) this.splash(c.x + (Math.random() - 0.5) * c.br, W, c.z + (Math.random() - 0.5) * c.br, 0.35);
    }
    this.updateRopes(dt);
    this.updateZips(dt);
    this.updateMonkeys(dt, f);
    this.updateIdols(f);
    this.updateFireflies(f);
    this.updateSplashes(dt);
    this.updateBirds([
      { r: 55, y: f.y + 24, w: 0.07, a0: 0, cx: f.x, cz: f.z - 30 },
      { r: 80, y: f.y + 36, w: -0.05, a0: 2, cx: f.x + 20, cz: f.z - 60 },
    ]);
  }
}
