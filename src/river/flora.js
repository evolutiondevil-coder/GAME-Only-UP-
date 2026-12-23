// Trees and plants along the river: the trunks of the flooded forest and the
// two big trees of the route (merged meshes with bark), crowns, the woods on
// the banks, reeds at the water's edge, ferns, water lilies, boulders.
import * as THREE from 'three';
import { Forest, foliageMaterial } from '../real/vegetation.js';
import { PlantLod } from '../real/plantLod.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { merge } from '../real/geometry.js';
import { MeshLod } from '../real/terrainLod.js';
import { boulder } from './props.js';
import { PLAN, RS, smooth } from './course.js';
import { mulberry32 } from '../rng.js';
import { vnoise } from './terrain.js';

const TAU = Math.PI * 2;

// a trunk (or a branch): rings of points along a path, a noisy round section,
// with UVs that keep the bark at its real size
function tube(path, radius, seg, seed, tile = [1.6, 2.4]) {
  const pos = [], uv = [], idx = [];
  const n = path.length;
  let along = 0;
  const up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let k = 0; k < n; k++) {
    const p = path[k];
    t.subVectors(path[Math.min(n - 1, k + 1)], path[Math.max(0, k - 1)]).normalize();
    a.crossVectors(Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : up, t).normalize();
    b.crossVectors(t, a).normalize();
    if (k) along += p.distanceTo(path[k - 1]);
    const r = radius(k / (n - 1));
    for (let j = 0; j <= seg; j++) {
      const ang = (j / seg) * TAU;
      const nz = 1 + 0.08 * Math.sin(ang * 3 + seed + k * 0.7) + 0.05 * Math.sin(ang * 7 + seed * 2);
      const cx = Math.cos(ang) * r * nz, cy = Math.sin(ang) * r * nz;
      pos.push(p.x + a.x * cx + b.x * cy, p.y + a.y * cx + b.y * cy, p.z + a.z * cx + b.z * cy);
      uv.push((ang * r) / tile[0], along / tile[1]);
    }
  }
  for (let k = 0; k + 1 < n; k++) for (let j = 0; j < seg; j++) {
    const i0 = k * (seg + 1) + j, i1 = i0 + 1, i2 = i0 + seg + 1, i3 = i2 + 1;
    idx.push(i0, i1, i2, i1, i3, i2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const line = (x, z, y0, y1, n, bend = 0, seed = 0) => {
  const out = [];
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    out.push(V(x + Math.sin(u * 2.1 + seed) * bend * u, y0 + (y1 - y0) * u, z + Math.cos(u * 1.7 + seed) * bend * u));
  }
  return out;
};
const branch = (x, y, z, ang, len, rise, n = 4) => {
  const out = [];
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    out.push(V(x + Math.cos(ang) * len * u, y + rise * u - 0.5 * u * u * len * 0.15, z + Math.sin(ang) * len * u));
  }
  return out;
};

export function buildFlora(scene, world) {
  const { level, terrain, lib, quality } = world;
  const C = level.course, P = PLAN;
  const rnd = mulberry32(0x7ee5);
  const dens = quality === 'low' ? 0.5 : quality === 'high' ? 1.35 : 1;
  const forest = new Forest(rnd);
  const sOf = (x, z) => C.project(x, z).s;
  const band = (s) => Math.floor(s / 150);
  // the bark, merged per 90 m of the river, in three levels: whole; fewer sides
  // and every other ring; and far away bare trunks of three sides
  const trunks = new Map();
  const addTrunk = (s, path, radius, seg, seed, bough = false) => {
    const k = Math.floor(s / 90);
    if (!trunks.has(k)) trunks.set(k, [[], [], []]);
    const t = trunks.get(k);
    t[0].push(tube(path, radius, seg, seed));
    const half = path.filter((p, i) => i % 2 === 0 || i === path.length - 1);
    t[1].push(tube(half.length > 1 ? half : path, radius, Math.max(4, Math.ceil(seg / 3)), seed));
    if (!bough) t[2].push(tube([path[0], path[path.length - 1]], radius, 3, seed));
  };

  // the route: no plant may stand in the way of a platform or a bridge
  const blockers = [];
  for (const c of level.colliders) {
    if (!c.render || c.kind === 'ground') continue;
    const x = c.kind === 'mover' ? (c.ax + c.bx) / 2 : c.kind === 'wheel' ? c.ax : c.x;
    const z = c.kind === 'mover' ? (c.az + c.bz) / 2 : c.kind === 'wheel' ? c.az : c.z;
    const r = c.kind === 'mover' ? Math.hypot(c.bx - c.ax, c.bz - c.az) / 2 + c.br : c.kind === 'wheel' ? c.wr + 1 : c.br;
    blockers.push({ x, z, r: r + 1.2 });
  }
  const G = 20, grid = new Map();
  for (const b of blockers) {
    for (let i = Math.floor((b.x - b.r) / G); i <= Math.floor((b.x + b.r) / G); i++) for (let j = Math.floor((b.z - b.r) / G); j <= Math.floor((b.z + b.r) / G); j++) {
      const k = i * 7919 + j;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(b);
    }
  }
  const clear = (x, z, r) => {
    const list = grid.get(Math.floor(x / G) * 7919 + Math.floor(z / G));
    return !list || list.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + r);
  };

  // ---------------------------------------------------------------- the trees the generator placed
  const big = new Set();
  for (const t of level.trees) if (t.kind === 'giant' || t.kind === 'tall') big.add(t);
  const nearBig = (t) => [...big].some((b) => b !== t && Math.hypot(b.x - t.x, b.z - t.z) < 15);
  for (const t of level.trees) {
    const s = sOf(t.x, t.z);
    const seed = t.x * 0.37 + t.z * 0.11;
    if (t.kind === 'giant') {
      // the great tree: a massive trunk, buttress roots, limbs and a wide crown
      addTrunk(s, line(t.x, t.z, t.y0, t.y1 + 1.5, 12, 0.3, seed), (u) => t.r * (1.08 - 0.32 * u) + 0.9 * Math.max(0, 0.12 - u) * 4, 22, seed);
      const W = t.y0 + 2;
      for (let k = 0; k < 8; k++) {
        const a = k * TAU / 8 + seed;
        const p0 = V(t.x + Math.cos(a) * t.r * 0.7, W + 1.8, t.z + Math.sin(a) * t.r * 0.7);
        const p1 = V(t.x + Math.cos(a) * (t.r + 1.6), W - 0.2, t.z + Math.sin(a) * (t.r + 1.6));
        const p2 = V(t.x + Math.cos(a) * (t.r + 2.6), W - 1.5, t.z + Math.sin(a) * (t.r + 2.6));
        addTrunk(s, [p0, p1, p2], (u) => 0.75 - 0.4 * u, 8, seed + k, true);
      }
      for (let k = 0; k < 5; k++) {
        const a = k * TAU / 5 + seed * 2;
        const y = t.y1 - 1.5 + (k % 2) * 1.2;
        addTrunk(s, branch(t.x + Math.cos(a) * t.r * 0.6, y, t.z + Math.sin(a) * t.r * 0.6, a, 7.5, 3.2, 5), (u) => 0.75 - 0.45 * u, 9, seed + k * 3, true);
      }
      forest.add('crown', t.x, t.y1 + 5.2, t.z, 5.6, 'near' + band(s), 1, 1);
      forest.add('crown', t.x + 3, t.y1 + 3.6, t.z - 2, 3.4, 'near' + band(s), 1, 1);
      forest.add('crown', t.x - 3.5, t.y1 + 4.2, t.z + 2.5, 3.6, 'near' + band(s), 1, 1);
      continue;
    }
    if (t.kind === 'tall') {
      addTrunk(s, line(t.x, t.z, t.y0, t.y1, 9, 0.2, seed), (u) => t.r * (1.05 - 0.4 * u), 14, seed);
      forest.add('crown', t.x, t.y1 - 0.2, t.z, 3.2, 'near' + band(s));
      continue;
    }
    const dead = t.kind === 'snag' || nearBig(t);
    const n = Math.max(4, Math.round((t.y1 - t.y0) / 2));
    addTrunk(s, line(t.x, t.z, t.y0, t.y1, n, 0.25 + (dead ? 0.2 : 0), seed), (u) => t.r * (1.1 - (dead ? 0.55 : 0.4) * u), 9, seed);
    // a couple of branches near the top
    for (let k = 0; k < (dead ? 3 : 2); k++) {
      const a = seed * 3 + k * 2.4, y = t.y1 - 1.5 - k * (dead ? 1.6 : 1.1);
      addTrunk(s, branch(t.x, y, t.z, a, dead ? 2.2 : 1.8, dead ? 1.0 : 1.2, 3), (u) => t.r * (0.42 - 0.3 * u), 6, seed + k, true);
    }
    if (!dead) {
      const sc = 1.5 + t.r * 1.6;
      forest.add('crown', t.x, t.y1 - 0.6, t.z, sc, 'near' + band(s));
    }
  }

  // ---------------------------------------------------------------- the banks
  const heightAt = (x, z) => terrain.height(x, z);
  const place = (kind, x, z, scale, area, sx = 1, sz = 1) => forest.add(kind, x, heightAt(x, z) - 0.15 * scale, z, scale, area, sx, sz);
  const steep = (x, z) => {
    const h0 = heightAt(x - 1, z), h1 = heightAt(x + 1, z), h2 = heightAt(x, z - 1), h3 = heightAt(x, z + 1);
    return Math.hypot(h1 - h0, h3 - h2) / 2;
  };
  const zone = (s) => (s < P.LAKE_END ? 0 : s < P.RAPIDS ? 1 : s < P.FOREST ? 2 : s < P.POOL ? 3 : 4);
  const TREES = [
    [['willow', 3], ['oak', 3], ['poplar', 2], ['street', 2]],
    [['oak', 4], ['street', 3], ['poplar', 2], ['willow', 1]],
    [['pine', 4], ['oak', 3], ['street', 1]],
    [['oak', 4], ['street', 2], ['willow', 2], ['pine', 1]],
    [['pine', 6], ['oak', 2]],
  ];
  const pick = (list) => {
    let tot = 0; for (const [, w] of list) tot += w;
    let r = rnd() * tot;
    for (const [k, w] of list) { r -= w; if (r <= 0) return k; }
    return list[0][0];
  };
  const decoRocks = [];
  for (let s = -20; s < P.SPRING + 60; s += 2.4 / dens) {
    const hw = Math.max(0, C.halfW(s)), bw = C.lerp(C.bw, s);
    const f = C.frame(s);
    const zi = zone(s);
    const areaN = 'near' + band(s), areaF = 'b' + band(s);
    for (const side of [-1, 1]) {
      const at = (e) => { const d = side * (hw + e); return { x: f.x - f.tz * d, z: f.z + f.tx * d }; };
      // reeds and rushes at the water's edge on calm water
      const calm = s < RS(175) || (s > P.WEIR - 40 && s < P.WEIR - 2) || (s > P.FOREST && s < P.FALL) || s > P.FALL + 8;
      if (calm && rnd() < 0.55) {
        const p = at(-0.6 + rnd() * 2.2);
        if (clear(p.x, p.z, 0.6) && steep(p.x, p.z) < 0.6) place('reed', p.x, p.z, 0.8 + rnd() * 0.6, areaF);
      }
      // grass, bushes and ferns on the bank
      for (let k = 0; k < 2; k++) {
        const p = at(1 + rnd() * (bw + 6));
        if (!clear(p.x, p.z, 0.5) || steep(p.x, p.z) > 0.7) continue;
        const r = rnd();
        if (zi === 3 && r < 0.5) place('fern', p.x, p.z, 0.9 + rnd() * 0.7, areaF);
        else if (r < 0.75) place('tuft', p.x, p.z, 1 + rnd() * 1.2, areaF);
        else place('bush', p.x, p.z, 0.6 + rnd() * 0.7, areaF);
      }
      // trees: close to the water some cast shadows, the woods thin out further away
      if (rnd() < 0.75) {
        const e = 2.5 + Math.pow(rnd(), 1.6) * 55;
        const p = at(e);
        const sl = steep(p.x, p.z);
        if (clear(p.x, p.z, 2.5) && sl < 0.55 && !(s > P.POOL - 10 && s < P.FALL + 6 && e < bw + 4)) {
          const kind = pick(TREES[zi]);
          place(kind, p.x, p.z, 1.6 + rnd() * 1.1, e < 14 ? areaN : 't' + band(s));
        }
      }
      // boulders along the rapids and below the falls: on the bank, beyond
      // where the hero can go (no rock may look like a step that is not
      // there), and sunk into the slope down to its lowest side
      if ((zi === 2 || zi === 4) && rnd() < 0.18) {
        const r = 0.6 + rnd() * 1.2;
        const p = at(C.lerp(C.cw, s) - hw + r * 1.25 + 0.4 + rnd() * 2.5);
        // (not on a sheer cliff, as under the falls: there it hangs in the air)
        if (clear(p.x, p.z, r + 0.5) && steep(p.x, p.z) < 0.9) {
          const h = heightAt(p.x, p.z);
          let low = h;
          for (let k = 0; k < 8; k++) low = Math.min(low, heightAt(p.x + Math.cos(k * TAU / 8) * r * 1.2, p.z + Math.sin(k * TAU / 8) * r * 1.2));
          decoRocks.push({ x: p.x, z: p.z, r, top: h + r * 0.6, bottom: Math.min(low, C.Wd(s)) - 0.6 });
        }
      }
    }
  }
  // the hills: patches of far woods
  const far = Math.round(2600 * dens * P.FALL / 962);   // (as thick as on the first, shorter river)
  const { x0, x1, z0, z1 } = terrain.box;
  for (let k = 0; k < far; k++) {
    const x = x0 - 420 + rnd() * (x1 - x0 + 840), z = z0 - 420 + rnd() * (z1 - z0 + 840);
    const fd = terrain.field(terrain.F.dist, x, z);
    if (fd < 50 || fd > 430) continue;
    if (vnoise(x * 0.012, z * 0.012) < 0.42) continue;   // woods in patches, meadows between
    const h = heightAt(x, z);
    if (steep(x, z) > 0.5) continue;
    const s = sOf(x, z);
    const pine = h > 60 || rnd() < 0.35;
    forest.add(pine ? 'pineLo' : 'treeLo', x, h - 0.3, z, 2.2 + rnd() * 1.6, 'f' + Math.floor(s / 300));
  }

  // ---------------------------------------------------------------- water lilies on calm water (only decoration)
  const lily = [];
  for (let k = 0; k < 420 * dens * P.FALL / 962; k++) {
    const s = -10 + rnd() * (P.FALL - 10);
    const calm = s < RS(175) || (s > P.WEIR - 40 && s < P.WEIR - 2) || (s > P.FOREST && s < P.FALL - 12);
    if (!calm) continue;
    const hw = C.halfW(s);
    const d = (rnd() < 0.5 ? -1 : 1) * (hw - 1 - rnd() * Math.min(7, hw * 0.4));
    const p = C.toWorld(s, d);
    if (!clear(p.x, p.z, 0.5)) continue;
    lily.push({ x: p.x, z: p.z, y: C.Wd(s) + 0.03, r: 0.22 + rnd() * 0.3, a: rnd() * TAU });
  }
  // (in pieces of 160 m, left out far away: RiverWorld.cull)
  world.lilies = [];
  const lilyAt = new Map();
  for (const l of lily) { const k = Math.floor(l.x / 160) + ',' + Math.floor(l.z / 160); if (!lilyAt.has(k)) lilyAt.set(k, []); lilyAt.get(k).push(l); }
  const lilyGeo = new THREE.CircleGeometry(1, 12, 0.25, TAU - 0.5).rotateX(-Math.PI / 2);
  for (const list of lilyAt.values()) {
    const inst = new THREE.InstancedMesh(lilyGeo, lib.get('lily'), list.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach((l, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), l.a);
      m4.compose(new THREE.Vector3(l.x, l.y, l.z), q, new THREE.Vector3(l.r, 1, l.r));
      inst.setMatrixAt(i, m4);
    });
    inst.computeBoundingSphere();
    inst.receiveShadow = true;
    scene.add(inst);
    world.lilies.push(inst);
  }

  // ---------------------------------------------------------------- bark: merged per stretch
  const bark = lib.get('bark');
  world.barkLod = new MeshLod([55, 170]);
  for (const levels of trunks.values()) {
    const geos = levels.map((l) => mergeGeometries(l));      // (indexed: a corner is worked out once, not for each of its triangles)
    const m = new THREE.Mesh(geos[0], bark);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    world.barkLod.add(m, geos);
  }
  const rocksAt = new Map();
  decoRocks.forEach((r, i) => {
    const k = Math.floor(r.x / 160) + ',' + Math.floor(r.z / 160);
    if (!rocksAt.has(k)) rocksAt.set(k, []);
    rocksAt.get(k).push(boulder(r.r, r.top, r.bottom, i * 3.1 + 7, { rough: 0.16, bulge: 0.1 }).translate(r.x, 0, r.z));
  });
  for (const geos of rocksAt.values()) {
    const m = new THREE.Mesh(merge(geos), lib.get('rock::9a948a'));
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    world.meshLod.add(m);
  }
  world.decoRocks = decoRocks;   // (the camera keeps out of them)
  const fol = foliageMaterial();
  world.foliage = fol;
  // each plant in the detail its distance asks for: full, coarse, or a picture of it
  world.plants = new PlantLod(scene, world.renderer, forest, fol, { quality, as: { treeLo: 'street', pineLo: 'pine' }, small: ['tuft', 'fern', 'reed'] });
}
