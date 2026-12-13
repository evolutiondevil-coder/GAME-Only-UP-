// The land in square chunks, in a few levels of detail. A chunk is sampled
// once on its finest grid (with a ring of samples round it for the normals);
// the coarser levels take every 2nd or 4th sample of the same grid, so they
// cost no new heights to build. Near the camera a chunk is drawn fine, further
// away coarser: the land far down the valley is a few pixels per cell, but
// at the fine grid it was most of the triangles of the picture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The mesh of a chunk from its height grid.
 * H: (n + 2)² heights, the chunk's n × n samples plus a ring round them
 * k: take every k-th sample ((n - 1) must divide by k)
 * mixOf(x, z, h, ny, o): the four ground weights at a vertex (o: its index in H)
 */
export function gridGeometry(H, n, X0, Z0, step, k, mixOf) {
  const m = n + 2, nn = (n - 1) / k + 1, st = step * k;
  const at = (i, j) => (j + 1) * m + (i + 1);
  const pos = [], nor = [], mix = [], idx = [];
  for (let jj = 0; jj < nn; jj++) for (let ii = 0; ii < nn; ii++) {
    const i = ii * k, j = jj * k;
    const x = X0 + i * step, z = Z0 + j * step, o = at(i, j), h = H[o];
    // the slope over the cell of this level (at the border: to the ring)
    const iL = Math.max(-1, i - k), iR = Math.min(n, i + k), jL = Math.max(-1, j - k), jR = Math.min(n, j + k);
    const dx = (H[at(iR, j)] - H[at(iL, j)]) / ((iR - iL) * step);
    const dz = (H[at(i, jR)] - H[at(i, jL)]) / ((jR - jL) * step);
    let nx = -dx, ny = 1, nz = -dz;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    pos.push(x, h, z);
    nor.push(nx, ny, nz);
    const w = mixOf(x, z, h, ny, o);
    mix.push(w[0], w[1], w[2], w[3]);
  }
  const Hc = (v) => pos[v * 3 + 1];
  for (let j = 0; j + 1 < nn; j++) for (let i = 0; i + 1 < nn; i++) {
    const a = j * nn + i, b = a + 1, c = a + nn, d = c + 1;
    // split along the shorter diagonal of the height (fewer folds)
    if (Math.abs(Hc(a) - Hc(d)) < Math.abs(Hc(b) - Hc(c))) idx.push(a, c, d, a, d, b);
    else idx.push(a, c, b, b, c, d);
  }
  // a skirt round the border hides cracks to coarser neighbours
  const border = [];
  for (let i = 0; i < nn - 1; i++) border.push(i);
  for (let j = 0; j < nn - 1; j++) border.push(j * nn + nn - 1);
  for (let i = nn - 1; i > 0; i--) border.push((nn - 1) * nn + i);
  for (let j = nn - 1; j > 0; j--) border.push(j * nn);
  const base = pos.length / 3, drop = 2 + st * 1.5;
  for (const v of border) {
    pos.push(pos[v * 3], pos[v * 3 + 1] - drop, pos[v * 3 + 2]);
    nor.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
    mix.push(mix[v * 4], mix[v * 4 + 1], mix[v * 4 + 2], mix[v * 4 + 3]);
  }
  for (let q = 0; q < border.length; q++) {
    const a = border[q], b = border[(q + 1) % border.length], c = base + q, d = base + ((q + 1) % border.length);
    idx.push(a, b, c, b, d, c, a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aMix', new THREE.Float32BufferAttribute(mix, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** the levels of a chunk sampled every `step` m, down to about `coarse` m (at most 4 times coarser) */
export function chunkLevels(H, n, X0, Z0, step, coarse, mixOf) {
  const levels = [gridGeometry(H, n, X0, Z0, step, 1, mixOf)];
  for (const k of [2, 4]) {
    if (step * k > coarse + 1e-6 || (n - 1) % k) break;
    levels.push(gridGeometry(H, n, X0, Z0, step, k, mixOf));
  }
  return levels;
}

// which level each chunk draws, by how far its nearest point is from the camera
const NEAR = [120, 280];   // fine within 120 m, half as fine within 280 m, then a quarter
const HYST = 12;           // (a margin, so a chunk at the limit does not flip back and forth)
export class TerrainLod {
  constructor() { this.items = []; this.blocks = []; }
  /** mesh: drawn with levels[0] now; (cx, cz, half): the chunk's square (a chunk of one level only joins a block) */
  add(mesh, levels, cx, cz, half) {
    this.items.push({ mesh, levels, cx, cz, half, lvl: 0, block: null });
  }
  /**
   * Far away each chunk is a few dozen triangles, but still a draw call: the
   * chunks of a 3 × 3 block also have one mesh together at their coarsest,
   * drawn in their place while all of them are that far (after add()).
   */
  join(scene, material, size) {
    const map = new Map();
    for (const it of this.items) {
      if (it.half * 2 > size) continue;   // (already a block of its own)
      const key = Math.floor(it.cx / (size * 3)) + ',' + Math.floor(it.cz / (size * 3));
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(it);
    }
    for (const list of map.values()) {
      if (list.length < 2) continue;
      const m = new THREE.Mesh(mergeGeometries(list.map((it) => it.levels[it.levels.length - 1])), material);
      m.receiveShadow = true;
      m.visible = false;
      scene.add(m);
      const b = { mesh: m, items: list };
      for (const it of list) it.block = b;
      this.blocks.push(b);
    }
  }
  /** after the fog's culling (a block is drawn if any of its chunks would be) */
  update(cam) {
    for (const it of this.items) {
      const top = it.levels.length - 1;
      if (!top) continue;
      const dx = Math.max(0, Math.abs(cam.x - it.cx) - it.half), dz = Math.max(0, Math.abs(cam.z - it.cz) - it.half);
      const d = Math.hypot(dx, dz);
      let L = it.lvl;
      while (L > 0 && d < NEAR[L - 1] - HYST) L--;
      while (L < top && d > NEAR[L] + HYST) L++;
      if (L !== it.lvl) { it.lvl = L; it.mesh.geometry = it.levels[L]; }
    }
    for (const b of this.blocks) {
      let far = true;
      for (const it of b.items) if (it.lvl !== it.levels.length - 1) { far = false; break; }
      if (!far) { b.mesh.visible = false; continue; }
      let any = false;
      for (const it of b.items) { if (it.mesh.visible) any = true; it.mesh.visible = false; }
      b.mesh.visible = any;
    }
  }
  dispose() {
    for (const it of this.items) for (const g of it.levels) g.dispose();
    for (const b of this.blocks) b.mesh.geometry.dispose();
    this.items.length = 0; this.blocks.length = 0;
  }
}

/**
 * Meshes with a coarse copy for far away: list of { m, hi, lo, cx, cz, hx, hz, far }
 * ((cx, cz) ± (hx, hz): the box of what the mesh draws). Past `far` m from the
 * camera to the nearest point of its box a mesh draws `lo`.
 */
export function swapLod(list, cam, far) {
  for (const L of list) {
    const dx = Math.max(0, Math.abs(cam.x - L.cx) - L.hx), dz = Math.max(0, Math.abs(cam.z - L.cz) - L.hz);
    const d = Math.hypot(dx, dz);
    const f = L.far ? d > far - 10 : d > far + 10;
    if (f !== L.far) { L.far = f; L.m.geometry = f ? L.lo : L.hi; }
  }
}
