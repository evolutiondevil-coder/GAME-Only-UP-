// THE SUPERMARKET: the world of it. A toy hero in a real store, eight
// kilometres of it: a car park, ten departments one after the other, the
// roof in the evening with the city round it.
//   Nothing of it is there all the time: the way is cut into stretches, and
//     a stretch (its shelves with every pack, its ceiling, the steps in it)
//     is built a little each frame before the hero gets there, all of it as
//     one mesh, and thrown away behind him (class Stream);
//   what cannot be seen past the doorways between the departments is not drawn;
//   one material for everything (marketMesh.js), one texture of 64 pictures;
//   the floor mirrors the lamps and the shelves without drawing them twice
//     (marketFloor.js);
//   what moves is a mesh of its own, or, where many are alike (the stairs of
//     an escalator, the planks of a bridge), many in one draw.
import * as THREE from 'three';
import { prepareKeys, glowTexture } from '../real/RealWorld.js';
import { JungleWorld } from '../jungle/JungleWorld.js';
import { DrawCull, RIM } from '../real/platforms.js';
import { cableY } from '../jungle/jungleHolds.js';
import { makeCloth, poleGeometry, poleMaterial } from '../real/flag.js';
import { poleSolid } from '../flagPole.js';
import { addSolid, extentAlong } from '../level.js';
import { marketTexture, L, SIGN_C } from './marketTex.js';
import { marketMaterial, Mesher } from './marketMesh.js';
import { partsFor, cap, GOLD, CHROME, STEEL } from './marketParts.js';
import { pieceFor, padFor, moverFor, buildExtras, decorFor, rimFor, ropeFor } from './marketPieces.js';
import { SHELF_FRONT, DOOR, DOOR_H, WALL, buildHall, buildPortal, buildPark, buildRoof, buildHatch, buildEnd, buildCity, trolley } from './marketShell.js';
import { floorMaterial, floorGeometries, stretches } from './marketFloor.js';
import { MARKET, ZONES, S_END, smooth, marketZoneAt, PARK, FRUIT, STORE, ROOF, BAKERY, DRINKS, SWEETS, FROZEN, MEAT, ROOF_Y, ROOF_S0, ROOF_S1, HATCH } from './marketCourse.js';

const V3 = THREE.Vector3;
const DOWN = new V3(0, -1, 0), tV = new V3(), tM = new THREE.Matrix4(), tS = new THREE.Sphere();
export const MOVERS = new Set(['ferry', 'elev', 'wheel', 'plate', 'stair', 'bridge', 'topple']);

// ---------------------------------------------------------------- the light, by the distance along the way
// (the lamps under a ceiling as one light from high above; each department its own colour of light and haze)
const HALL = { elev: 74, azim: 200, turb: 2, ray: 1.5, mie: 0.004, mieG: 0.8, cov: 0.3, exp: 0.62 };
const LIGHT = {
  [FRUIT]: { sun: '#fff3dc', sunI: 2.48, env: 0.72, fog: '#e6ddc6', fogD: 0.0034 },
  [BAKERY]: { sun: '#ffd9a0', sunI: 2.48, env: 0.70, fog: '#d9b48a', fogD: 0.0042 },
  3: { sun: '#eef7ff', sunI: 2.27, env: 0.74, fog: '#d6e6f0', fogD: 0.0038 },
  [MEAT]: { sun: '#ffe2d2', sunI: 2.41, env: 0.66, fog: '#a88a88', fogD: 0.0042 },
  5: { sun: '#ffdfae', sunI: 2.56, env: 0.70, fog: '#d8b88c', fogD: 0.0040 },
  [DRINKS]: { sun: '#d8ceff', sunI: 2.13, env: 0.62, fog: '#4a4478', fogD: 0.0046 },
  [SWEETS]: { sun: '#fff0f6', sunI: 2.41, env: 0.74, fog: '#f3cfe0', fogD: 0.0036 },
  [FROZEN]: { sun: '#dcf2ff', sunI: 2.13, env: 0.74, fog: '#b4d6e6', fogD: 0.0050 },
  9: { sun: '#ffffff', sunI: 2.41, env: 0.74, fog: '#dce4e6', fogD: 0.0034 },
  [STORE]: { sun: '#ffeccc', sunI: 2.27, env: 0.56, fog: '#77828a', fogD: 0.0042 },
};
const DAY = { elev: 47, azim: 232, turb: 2.0, ray: 1.5, mie: 0.004, mieG: 0.8, sun: '#fff2dc', sunI: 2.6, env: 0.68, fog: '#bcd8ec', fogD: 0.0011, exp: 0.5, cov: 0.34 };
const DUSK = { elev: 8, azim: 0, turb: 4.2, ray: 2.3, mie: 0.007, mieG: 0.87, sun: '#ffb070', sunI: 2.3, env: 0.66, fog: '#dda98e', fogD: 0.0011, exp: 0.58, cov: 0.3 };
const KEYS = (() => {
  const keys = [{ y: 0, ...DAY }, { y: ZONES[FRUIT].s0 - 26, ...DAY }];
  for (let z = FRUIT; z <= STORE; z++) keys.push({ y: ZONES[z].s0 + 12, ...HALL, ...LIGHT[z], z }, { y: ZONES[z + 1].s0 - (z === STORE ? 22 : 12), ...HALL, ...LIGHT[z], z });
  keys.push({ y: ZONES[ROOF].s0 + 2, ...DUSK, z: ROOF }, { y: S_END, ...DUSK, elev: 5, sun: '#ff9c60', fog: '#d8977f', z: ROOF });
  return prepareKeys(keys);
})();
// which of the baked surroundings a department is lit by: bright, warm, cold, dark
const AIR = { [PARK]: 0, [FRUIT]: 'warm', [BAKERY]: 'warm', 3: 'cold', [MEAT]: 'warm', 5: 'warm', [DRINKS]: 'dark', [SWEETS]: 'bright', [FROZEN]: 'cold', 9: 'bright', [STORE]: 'dark', [ROOF]: 1 };

// ---------------------------------------------------------------- the soft shade round the foot of everything that stands on the floor
let shadeMat = null;
function shadeOf(list) {
  if (!shadeMat) {
    const n = 48, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), f = (k) => smooth(0, 0.62, 1 - Math.abs((k + 0.5) / n * 2 - 1));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) im.data[(y * n + x) * 4 + 3] = 255 * f(x) * f(y);
    g.putImageData(im, 0, 0);
    shadeMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x14100c, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  }
  const P = new Float32Array(list.length * 12), U = new Float32Array(list.length * 8), I = [];
  list.forEach((q, k) => { P.set(q, k * 12); U.set([0, 0, 1, 0, 1, 1, 0, 1], k * 8); const a = k * 4; I.push(a, a + 2, a + 1, a, a + 3, a + 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, shadeMat); m.matrixAutoUpdate = false; return m;
}
/** where what was just made (the corners from n0 on) stands on the floor F: a square a little larger than its foot */
export function footOf(B, n0, F, out) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const P = B.P, { bc, bs, bx, bz } = B;
  for (let i = n0; i < B.n; i++) { const y = P[i * 3 + 1] - F; if (y > 0.5 || y < -0.6) continue; const dx = P[i * 3] - bx, dz = P[i * 3 + 2] - bz, x = bc * dx - bs * dz, z = bs * dx + bc * dz; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  if (x1 < x0) return;
  const mx = 0.55 + (x1 - x0) * 0.16, mz = 0.55 + (z1 - z0) * 0.16, c = []; x0 -= mx; x1 += mx; z0 -= mz; z1 += mz;
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) c.push(bx + bc * x + bs * z, F + 0.04, bz - bs * x + bc * z);
  out.push(c);
}

// ---------------------------------------------------------------- the stretches of the way, built and thrown away
/** list: [{ a, b, z, z2, make(B, near) → a generator, mat, cast, range, near }] from s = a to b; in department z (z2: seen from there as well) */
export class Stream {
  constructor(scene, quality, B = new Mesher()) {
    this.scene = scene; this.list = []; this.B = B; this.job = null; this.budget = 2.2; this.tris = 0;
  }
  add(o) { this.list.push({ mesh: null, lod: 0, far: 0, ...o }); }
  want(e, s) { const d = Math.max(0, e.a - s, s - e.b); e.far = d; return d > e.range ? 0 : d < e.near + (e.lod === 2 ? 14 : 0) ? 2 : 1; }
  finish(j) {
    const e = j.e;
    this.drop(e);
    e.lod = j.lod;
    if (this.B.n) {
      const m = e.mesh = new THREE.Mesh(this.B.geometry(), e.mat);
      m.castShadow = !!e.cast; m.receiveShadow = !!(e.cast || e.lit); m.matrixAutoUpdate = false; m.visible = false;
      if (e.foot && e.foot.length) m.add(shadeOf(e.foot));
      this.scene.add(m); if (e.cast) this.fresh = true;   // (what casts no shadow does not have the shadows drawn anew)
    }
  }
  drop(e) { if (e.mesh) { this.scene.remove(e.mesh); e.mesh.traverse((o) => o.geometry.dispose()); e.mesh = null; } e.lod = 0; }
  /** s: where the camera is; all: finish everything near at once (after a jump along the way) */
  update(s, all) {
    let best = null, bk = Infinity;
    for (const e of this.list) {
      const w = this.want(e, s);
      if (e.lod && e.far > e.range + 40) this.drop(e);
      if (w && e.lod !== w && !(this.job && this.job.e === e)) {
        // (what is not there at all comes before what is there without its details)
        const k = e.far + (e.lod ? 30 : 0); if (k < bk) { bk = k; best = e; }
        e.todo = w;
      }
    }
    if (all) {
      if (this.job) this.job = null;
      const todo = this.list.filter((e) => { const w = this.want(e, s); e.todo = w; return w && e.lod !== w && e.far < all; }).sort((p, q) => p.far - q.far);
      for (const e of todo) { this.start(e); while (!this.job.gen.next().done); this.finish(this.job); this.job = null; }
      return;
    }
    const t0 = performance.now(), T = this.budget * (this.rush ? 3 : 1);
    if (!this.job && best) this.start(best);
    this.rush = !!best && bk < 60;
    while (this.job && performance.now() - t0 < T) if (this.job.gen.next().done) { this.finish(this.job); this.job = null; break; }
  }
  start(e) { this.B.reset(); e.foot = []; this.job = { e, lod: e.todo, gen: e.make(this.B, e.todo === 2) }; }
}

export class MarketWorld extends JungleWorld {
  skyKeys() { return KEYS; }
  textureNames() { return ['wood', 'painted', 'stone', 'concrete']; }
  drawDist() { return MARKET.DRAW[this.quality] || MARKET.DRAW.medium; }
  cloudAt() { return 0; }

  build() {
    const { scene, level } = this;
    this.C = level.course;
    this.uTime = { value: 0 };
    this.low = this.quality === 'low';
    this.glow = glowTexture();
    this.farList = []; this.holdState = null; this.trunks = []; this.monkeys = []; this.deco = []; this.dyn = [];
    this.tex = { value: marketTexture(this.renderer, this.low ? 256 : this.quality === 'high' ? 512 : 384) };
    this.matStep = marketMaterial(this.tex, { rim: true, lite: this.low, time: this.uTime });
    this.matHall = marketMaterial(this.tex, { lite: this.low, time: this.uTime });
    this.B = new Mesher();
    this.buildFloor();
    this.buildStretches();
    this.buildOutside();
    this.buildMoving();
    this.cull = new DrawCull([], []);
    this.buildCheckpoints();
    for (const f of this.flags) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y + 1.8, z: f.g.position.z, r: 2.5, d: null, small: true });
    this.buildGoal();
    this.buildRopes();
    this.buildZips();
    this.buildIdols();
    this.buildAir();
    this.buildSplashes();
    this.buildBirds();
    this.frus = new THREE.Frustum(); this.seen = new Array(ZONES.length).fill(true);
    this.camSolid = { sweep: (ox, oy, oz, dx, dy, dz, t) => this.sweep(ox, oy, oz, dx, dy, dz, t) };
  }

  // ------------------------------------------------------------------ the floor, and where the camera may go
  groundAt(x, z, hint = -1) { const p = this.C.project(x, z, hint); this.gh = p.i; return this.C.floorBelow(p.s, p.d, 0) + (Math.abs(p.d) > this.C.halfW(p.s) - 1.2 ? 60 : 0); }
  floorAt(x, y, z, hint = -1) { const p = this.C.project(x, z, hint); this.gh = p.i; return this.C.floorBelow(p.s, p.d, y); }
  waterAt(s) { return this.C.floorBelow(s, 99, 0); }
  /** is the camera in something solid at this place? */
  inside(x, y, z) {
    const C = this.C, p = C.project(x, z, this.camHint === undefined ? -1 : this.camHint), { s, d } = p, a = Math.abs(d); this.camHint = p.i;
    const F = C.floorBelow(s, d, y);
    if (y < F + 0.45) return true;
    if (s < ZONES[FRUIT].s0 - WALL - 0.8) return a > 50;
    if (F === ROOF_Y) return a > 55;
    const lift = s > HATCH[0] + 0.6 && s < HATCH[1] - 0.6 && a < HATCH[2] - 0.6;
    if (y > C.ceiling(Math.min(s, ZONES[ROOF].s0 - 1)) - 2.9 && !lift) return true;
    if (a > C.halfW(s) - SHELF_FRONT - 0.7) return true;
    if (s > ZONES[ROOF].s0 + 5) return true;
    for (let k = FRUIT; k < ROOF; k++) if (Math.abs(s - ZONES[k].s0) < WALL + 0.8 && (a > DOOR - 0.6 || y > F + DOOR_H - 0.6)) return true;
    return false;
  }
  sweep(ox, oy, oz, dx, dy, dz, t) {
    for (let s = 0.3; s < t; s += 0.35) if (this.inside(ox + dx * s, oy + dy * s, oz + dz * s)) return Math.max(0.2, s - 0.4);
    return t;
  }

  buildFloor() {
    const mat = floorMaterial(this.tex, { low: this.low });
    this.floors = floorGeometries(this.C).map(({ z, geo }) => {
      const m = new THREE.Mesh(geo, mat); m.receiveShadow = true;
      this.freeze([m]); this.scene.add(m);
      return { z, m };
    });
  }

  // ------------------------------------------------------------------ what stands still
  buildStretches() {
    const { C, level } = this, S = this.stream = new Stream(this.scene, this.quality), q = this.quality;
    const SHELL = MARKET.SHELL[q] || MARKET.SHELL.medium, DRAW = this.drawDist(), nearShell = { low: 34, medium: 60, high: 95 }[q] || 60, nearStep = { low: 42, medium: 70, high: 110 }[q] || 70;
    // the halls
    for (let z = FRUIT; z <= STORE; z++) stretches(z).forEach(([a, b], k) => S.add({ a, b, z, mat: this.matHall, range: SHELL, near: nearShell, make: (B, D) => buildHall(B, C, z, a, b, D, k) }));
    for (let k = FRUIT; k <= STORE; k++) S.add({ a: ZONES[k].s0 - 2, b: ZONES[k].s0 + 2, z: k, z2: k - 1, mat: this.matHall, range: k === FRUIT ? 620 : SHELL, near: 90, make: function* (B, D) { buildPortal(B, C, k, D); yield; } });
    S.add({ a: 6712, b: 6718, z: STORE, mat: this.matHall, range: SHELL, near: 60, make: function* (B) { buildEnd(B, C); yield; } });
    // the car park, the roof
    for (let a = -80; a < 490; a += 57) S.add({ a, b: a + 57, z: PARK, out: 1, mat: this.matHall, cast: true, range: 640, near: nearShell + 20, make: (B, D) => buildPark(B, C, a, a + 57, D) });
    const n = 10; for (let k = 0; k < n; k++) { const a = ROOF_S0 + ((ROOF_S1 - ROOF_S0) * k) / n, b = ROOF_S0 + ((ROOF_S1 - ROOF_S0) * (k + 1)) / n; S.add({ a, b, z: ROOF, roof: 1, mat: this.matHall, cast: true, range: 620, near: nearShell + 20, make: (B, D) => buildRoof(B, C, a, b, D) }); }
    S.add({ a: HATCH[0], b: HATCH[1], z: STORE, z2: ROOF, mat: this.matHall, range: 300, near: 300, make: function* (B) { buildHatch(B, C); yield; } });
    // the steps, and what stands about on the floor: some sixty metres at a time
    const LEN = 60, N = Math.ceil((S_END + 90) / LEN), cols = Array.from({ length: N }, () => []), deco = Array.from({ length: N }, () => []), of = (s) => Math.max(0, Math.min(N - 1, Math.floor((s + 60) / LEN)));
    for (const c of level.colliders) if (c.render !== false && !c.dynamic && c.kind !== 'ground' && c.type !== 'decor') cols[of(c.s)].push(c);
    for (const o of level.decor) deco[of(o.s)].push(o);
    const self = this;
    for (let k = 0; k < N; k++) {
      const a = k * LEN - 60, b = a + LEN; if (!cols[k].length && !deco[k].length) continue;
      S.add({ a, b, z: marketZoneAt(a + 1), z2: marketZoneAt(b - 1), mat: this.matStep, cast: true, range: DRAW, near: nearStep, step: true, make: function* (B, D) {
        let i = 0; const foot = this.foot, flat = (s) => Math.abs(C.W(s + 1) - C.W(s - 1)) < 0.02;
        for (const c of cols[k]) { const n0 = B.n; self.still(B, c, D); if (foot && flat(c.s)) footOf(B, n0, C.floorBelow(c.s, 0, c.y), foot); if (++i % 3 === 0) yield; }
        for (const o of deco[k]) { const n0 = B.n; decorFor(B, o, D); if (foot && flat(o.s)) footOf(B, n0, o.y, foot); if (++i % 3 === 0) yield; }
        yield; buildExtras(B, level, C, D, k ? a : -1e9, k === N - 1 ? 1e9 : b); B.base(0, 0, 0); yield;
      } });
    }
  }
  /** which way the picture on a round step looks */
  yawOf(c) { const f = this.C.frame(c.s || 0); return Math.atan2(f.tx, f.tz) - (c.yaw || 0); }
  still(B, c, D) {
    B.base(c.x, c.y, c.z, c.yaw || 0);
    const yw = c.shape === 'cyl' ? this.yawOf(c) : 0;
    if (MOVERS.has(c.type)) moverFor(B, c, D, yw); else if (!partsFor(B, c, D, yw)) pieceFor(B, c, D, yw);
  }

  // ------------------------------------------------------------------ outside: the land round the car park, the city by day and in the evening
  buildOutside() {
    const { C, scene } = this, B = this.B, f = C.frame(200), g = C.frame(6900), mk = (m, z) => { m.matrixAutoUpdate = false; m.updateMatrix(); m.visible = false; scene.add(m); return { m, z }; };
    // (nothing of the city in the way or behind the front of the store)
    B.reset(); buildCity(B, f.x, f.z, -1, 91, false, 300, 860, 120, (x, z, w) => { const p = C.project(x, z); return !(Math.abs(p.d) < 170 + w && p.s < 1200); });
    const day = new THREE.Mesh(B.geometry(), this.matHall);
    B.reset(); buildCity(B, g.x, g.z, 0, 92, true, 210, 900, 170, (x, z, w) => { const p = C.project(x, z); return !(p.s > 6500 && p.s < S_END + 100 && Math.abs(p.d) < 90 + w); });
    const dusk = new THREE.Mesh(B.geometry(), this.matHall);
    // the store itself, seen from the car park: its sides and its roof (drawn from outside only)
    const a = C.toWorld(ZONES[FRUIT].s0 + 126, 0), len = 250; B.reset(); B.base(a.x, 31.5, a.z, Math.atan2(a.tx, a.tz)).p(0, '#dfe5ea', 0.6);
    { const X = 99.5, Y = 32, Z = len / 2; B.quad([X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z]).quad([-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z]).quad([-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z]); }   // (open to the front: the doorway stands there)
    for (const s of [-1, 1]) { B.p(0, SIGN_C[0], 0.5).at(s * 99.7, 1, 0).box(0.6, 3, len, 0); B.p(0, '#7fb4d0', 0.08, 0.5, 0.12); for (let k = 0; k < 12; k++) B.at(s * 99.6, -14, -len / 2 + (k + 0.5) * len / 12).box(0.6, 12, 13, 0); }
    const store = new THREE.Mesh(B.geometry(), this.matHall);
    const land = new THREE.Mesh(new THREE.CircleGeometry(1000, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#93a07c', roughness: 1 })); land.position.set(f.x, -0.35, f.z);
    const streets = new THREE.Mesh(new THREE.CircleGeometry(1000, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6a5a5e', roughness: 1 })); streets.position.set(g.x, 0, g.z);
    this.outside = [mk(day, PARK), mk(store, PARK), mk(land, PARK), mk(dusk, ROOF), mk(streets, ROOF)];
    for (const o of this.outside) o.m.frustumCulled = true;
  }

  // ------------------------------------------------------------------ what moves
  buildMoving() {
    const { level } = this, cols = level.colliders, f = level.features, many = new Set();
    this.moving = []; this.alike = [];
    const alike = (ids, make, o = {}) => { for (const i of ids) many.add(i); const cs = ids.map((i) => cols[i]), b = this.round(cs); this.alike.push({ cs, make, s: b.s, x: b.x, y: b.y, z: b.z, r: b.r, z0: cs[0].zone, mesh: null, ...o }); };
    for (const b of level.bridges) if (cols[b.ids[0]].dynamic) alike(b.ids, (B) => moverFor(B, cols[b.ids[0]], !this.low));
    for (const e of f.stairs) alike(e.ids, (B) => moverFor(B, cols[e.ids[0]], !this.low));
    for (const e of f.wheels) alike(e.ids, (B) => moverFor(B, cols[e.ids[0]], true), { wheel: e });
    for (const l of f.lines) for (const i of l.ids) many.add(i);
    for (const l of f.lines) { // (the plates of a line have different pictures: a mesh each, but small)
      for (const i of l.ids) this.moving.push(this.one(cols[i], (B, c) => moverFor(B, c, !this.low, this.yawOf(c))));
    }
    for (const c of level.dynamic) if (!many.has(c.id) && c.render !== false) this.moving.push(this.one(c, (B) => { if (MOVERS.has(c.type)) moverFor(B, c, true, 0); else if (!partsFor(B, c, true, c.shape === 'cyl' && c.kind !== 'spin' ? this.yawOf(c) : 0)) pieceFor(B, c, true); }));
    // the pads that throw: they kick up as one is thrown
    this.pads = f.throws.map((t) => { const c = cols[t.id], m = this.one(c, (B) => padFor(B, c, true)); m.pad = true; m.kick = 9; this.moving.push(m); return m; });
  }
  round(cs) {
    const q = { x: 0, y: 0, z: 0, s: 0, r: 0 }, P = [];
    for (const c of cs) { if (c.kind === 'mover' || c.kind === 'elevator' || c.kind === 'stair') P.push([c.ax, c.ay, c.az], [c.bx, c.by, c.bz]); else if (c.kind === 'wheel') P.push([c.ax, c.ay - c.wr, c.az], [c.ax, c.ay + c.wr, c.az]); else P.push([c.x, c.y, c.z]); }
    for (const p of P) { q.x += p[0] / P.length; q.y += p[1] / P.length; q.z += p[2] / P.length; }
    for (const p of P) q.r = Math.max(q.r, Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z));
    q.r += Math.max(...cs.map((c) => c.br)) + (cs[0].kind === 'topple' ? 12 : 3.5); q.s = this.C.project(q.x, q.z).s;
    return q;
  }
  one(c, make) { const b = this.round([c]); return { c, make, s: b.s, x: b.x, y: b.y, z: b.z, r: b.r, z0: c.zone, mesh: null, flip: 0, tumble: 0, f: 0 }; }
  meshOf(make, mat = this.matStep) { const B = this.B; B.reset(); make(B); const m = new THREE.Mesh(B.geometry(), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; }
  /** builds what has come near, at most `n` of them, and says whether e is to be drawn */
  near(e, s, R, frus) {
    const d = Math.abs(e.s - s) - e.r;
    if (d > R + 40) { if (e.g) { this.scene.remove(e.g); e.g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); e.g = e.mesh = null; } return false; }
    if (d > R || !(this.seen[e.z0] || e.z0 === this.zone)) { if (e.g) e.g.visible = false; return false; }
    if (!e.g) {
      if (this.left <= 0) return false;
      this.left--;
      this.raise(e);
      this.scene.add(e.g);
    }
    tS.center.set(e.x, e.y, e.z); tS.radius = e.r;
    return (e.g.visible = frus.intersectsSphere(tS));
  }
  /** makes what is to be drawn of e: one mesh, or many alike in one draw */
  raise(e) {
    e.g = new THREE.Group();
    if (e.cs) {
      const g0 = this.meshOf(e.make), m = e.mesh = new THREE.InstancedMesh(g0.geometry, g0.material, e.cs.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; e.g.add(m);
      if (e.wheel) { const w = e.wheel, h = new THREE.Group(), z = e.cs[0].zone; h.position.set(w.x, w.y, w.z); h.rotation.y = Math.atan2(w.ux, w.uz); e.rim = this.meshOf((B) => this.rimOf(B, z, w.R)); h.add(e.rim); e.g.add(h); }
    } else {
      const m = e.mesh = this.meshOf((B) => e.make(B, e.c)), c = e.c; e.g.rotation.order = 'YXZ';
      if (c.kind === 'topple') { m.position.set(0, c.hy, c.hz); e.g.add(m); } else if (c.kind === 'blink') { // (turned away about its far edge)
        e.hinge = new THREE.Group(); e.hinge.position.set(0, 0, -c.hz); m.position.z = c.hz; e.hinge.add(m); e.g.add(e.hinge);
        e.lamp = new THREE.Mesh(new THREE.BoxGeometry(c.hx * 2 + 0.1, 0.1, 0.12), new THREE.MeshBasicMaterial({ color: 0x33ff66, toneMapped: false })); e.lamp.position.set(0, 0, -c.hz - 0.1); e.g.add(e.lamp);
      } else e.g.add(m);
    }
  }
  rimOf(B, zone, R) { rimFor(B, zone, R, true); }
  updateMoving(dt, s) {
    const R = this.drawDist(), t = this.time, frus = this.frus;
    for (const e of this.alike) {
      if (!this.near(e, s, R, frus)) continue;
      const a = e.mesh.instanceMatrix.array;
      e.cs.forEach((c, i) => { const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), o = i * 16; a[o] = cs; a[o + 1] = 0; a[o + 2] = -sn; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = sn; a[o + 9] = 0; a[o + 10] = cs; a[o + 11] = 0; a[o + 12] = c.x; a[o + 13] = c.y; a[o + 14] = c.z; a[o + 15] = 1; });
      e.mesh.instanceMatrix.needsUpdate = true;
      if (e.wheel) { const c = e.cs[0]; e.rim.rotation.z = 1.5 * Math.PI - Math.atan2(c.y - c.ay, (c.x - c.ax) * c.wnx + (c.z - c.az) * c.wnz); }
    }
    for (const e of this.moving) {
      if (e.pad) e.kick += dt;
      if (!this.near(e, s, R, frus)) continue;
      this.pose(e, dt, t);
    }
  }
  /** puts e where it is now, and how */
  pose(e, dt, t) {
    const c = e.c, g = e.g;
    g.position.set(c.x, c.y, c.z); g.rotation.y = c.yaw;
    if (e.pad) { const k = e.kick; g.position.y += k < 0.09 ? (k / 0.09) * 0.75 : k < 0.7 ? 0.75 * Math.exp(-(k - 0.09) * 7) * Math.cos((k - 0.09) * 16) : 0; return; }
    if (c.kind === 'sink') {
      const w = c.warn > 0 && c.solid ? c.warn : 0; g.rotation.x = Math.sin(t * 23 + c.id) * 0.035 * w; g.rotation.z = Math.cos(t * 19 + c.id) * 0.035 * w;
    } else if (c.kind === 'crumble') {
      if (c.warn > 0) { g.position.x += Math.sin(t * 70) * 0.04 * c.warn; g.position.z += Math.cos(t * 63) * 0.04 * c.warn; }
      if (!c.solid) { e.tumble += dt; g.rotation.x = e.tumble * 1.3; g.rotation.z = e.tumble * 0.8; g.visible = c.alpha > 0.02; } else { e.tumble = 0; g.rotation.x = g.rotation.z = 0; }
    } else if (c.kind === 'mover' && c.roll) { g.rotation.z = Math.sin(t * 1.4 + c.id * 1.7) * c.roll; g.rotation.x = Math.sin(t * 1.1 + c.id) * c.roll * 0.4; } else if (c.kind === 'blink') {
      e.flip += ((c.solid ? 0 : 1.5) - e.flip) * Math.min(1, dt * (c.solid ? 6 : 10)); e.hinge.rotation.x = e.flip;
      e.lamp.material.color.setHex(!c.solid ? 0xff2a1a : c.warn > 0 ? (Math.sin(t * 30) > 0 ? 0xffa21a : 0x221100) : 0x33ff66);
      if (c.warn > 0 && c.solid) g.position.y += Math.sin(t * 60) * 0.008;
    } else if (c.kind === 'topple') {
      // standing on its foot, then over: slowly at first, a small jolt as it comes down
      const k = c.fall || 0, q = k * k; e.f = k >= 1 ? Math.min(3, e.f + dt) : 0;
      const jolt = k >= 1 && e.f < 0.5 ? Math.sin(e.f * 22) * 0.02 * Math.exp(-e.f * 9) : 0, back = 2 * c.hy * (1 - q), sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
      g.position.set(c.tx + sn * back, c.y - c.hy, c.tz + cs * back); g.rotation.x = -(1 - q) * Math.PI / 2 - Math.abs(jolt);
    }
  }
  monkeyThrow(id) { const p = this.pads.find((e) => e.c.id === id); if (p) p.kick = 0; }

  // ------------------------------------------------------------------ the goal: a golden trolley behind the big letters
  buildGoal() {
    const g = this.level.goal, top = g.y + g.hy, group = this.goalGroup = new THREE.Group(), o = this.flagOut(g), off = Math.max(0, (g.shape === 'cyl' ? g.r : extentAlong(g, o.x, o.z)) - 1.35), f = this.C.frame(g.s || S_END);
    const x = g.x + f.tx * off, z = g.z + f.tz * off, yaw = Math.atan2(-f.tz, f.tx);
    group.position.set(x, top, z);
    const k = 0.17, m = this.meshOf((B) => { trolley(B, '#ffcf5a', true); for (let i = 0; i < B.n; i++) { B.C[i * 4] = 255; B.C[i * 4 + 1] = 214; B.C[i * 4 + 2] = 120; B.M[i * 4 + 1] = 70; B.M[i * 4 + 2] = 120; B.M[i * 4 + 3] = 34; } B.p(...GOLD).at(0, 0.6, 6).cyl(9, 9.6, 1.2, 0.3, 28); B.at(); });
    m.scale.setScalar(k); m.rotation.y = yaw; m.position.set(-Math.sin(yaw) * 7 * k, 0, -Math.cos(yaw) * 7 * k);
    group.add(m); this.trolley = m;
    addSolid(this.level, { shape: 'box', hx: 0.75, hz: 1.25, hy: 1.25, x, y: top + 1.25, z, yaw, type: 'cairn' });
    // a tall flag beside it
    const px = f.tx * 0.1 - f.tz * 1.7, pz = f.tz * 0.1 + f.tx * 1.7;
    poleSolid(this.level, x + px, top, z + pz, 7, 0.12);
    const pole = new THREE.Mesh(poleGeometry(undefined, 0, { h: 7, r: 0.08 }), poleMaterial()); pole.castShadow = true; pole.position.set(px, 0, pz); group.add(pole);
    const { mesh: cloth, t } = makeCloth({ w: 2.6, h: 1.7, color: 0xf0b01c, gold: true, wind: 1 }); cloth.position.set(px + 0.08, 6.8, pz); cloth.castShadow = true; group.add(cloth);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); beacon.position.set(0, 1.6, 0); beacon.scale.setScalar(5); group.add(beacon);
    group.visible = false; this.scene.add(group);
    this.goal = { cloth, sh: { t }, beacon };
  }

  // ------------------------------------------------------------------ strings to swing on, cables to slide down, golden tokens
  buildRopes() {
    this.ropes = this.level.ropes.map((r) => { const m = this.meshOf((B) => ropeFor(B, r.zone, r.L + 0.4, !this.low)); m.frustumCulled = true; m.position.set(r.x, r.y, r.z); m.visible = true; this.scene.add(m); return { r, m, o: m, tx: 0, tz: 0, vx: 0, vz: 0, held: false }; });
  }
  buildZips() {
    const J = MARKET.ZIP.BAR; this.zipHandles = [];
    const handle = this.meshOf((B) => {
      B.p(...CHROME).at(0, 0, 0, 0, 0, Math.PI / 2).cyl(0.085, 0.085, 0.05, 0.01, 14); B.p(0, '#e8344e', 0.35, 0.2); for (const s of [-1, 1]) B.at(s * 0.045, -0.05, 0).box(0.03, 0.24, 0.2, 0.01);
      B.p(...STEEL).at(); const l = J - 0.06; for (const s of [-1, 1]) B.tube([[s * 0.03, -0.14, 0], [s * 0.26, -l, 0]], 0.014, 5, { open: true });
      B.p(0, '#20242a', 0.6).at(0, -J, 0, 0, 0, Math.PI / 2).cyl(0.026, 0.026, 0.6, 0.006, 10); B.p(0, '#ffcf3a', 0.4); for (const s of [-1, 1]) B.at(s * 0.31, -J, 0, 0, 0, Math.PI / 2).cyl(0.034, 0.034, 0.03, 0.006, 10); B.at();
    });
    for (const z of this.level.zips) {
      const m = this.meshOf((B) => { const pts = [[z.ax - z.ux * 0.8, z.ay + 0.5, z.az - z.uz * 0.8]]; for (let k = 0; k <= 40; k++) { const t = k / 40; pts.push([z.ax + (z.bx - z.ax) * t, cableY(z, t), z.az + (z.bz - z.az) * t]); } pts.push([z.bx + z.ux * 0.8, z.by + 0.5, z.bz + z.uz * 0.8]); B.p(0, '#8f99a4', 0.35, 0.85).tube(pts, 0.035, 5, { open: true }); });
      m.frustumCulled = true; this.freeze([m]); this.scene.add(m);
      const g = new THREE.Group(); g.add(new THREE.Mesh(handle.geometry, this.matStep)); g.children[0].castShadow = true; this.scene.add(g);
      const H = { z, g, o: g, t: 0, back: 0 }; this.zipHandles.push(H); this.placeHandle(H, 0);
    }
  }
  buildIdols() {
    const coin = this.meshOf((B) => { B.p(...GOLD).at(0, 0.55, 0, 0, Math.PI / 2).cyl(0.5, 0.5, 0.13, 0.035, 30, { cap: cap(L.coin, '#ffe7a0', 0.22, 0.95, { glow: 0.12 }) }); B.ring(0.5, 0.05, 30, 6); B.at(); });
    this.idols = this.level.idols.map((d, i) => {
      const g = new THREE.Group(); g.position.set(d.x, d.y - 0.35, d.z); g.scale.setScalar(1.25);
      const b = new THREE.Mesh(coin.geometry, this.matStep); b.castShadow = true; g.add(b);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffcc55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.8 })); halo.position.y = 0.55; halo.scale.setScalar(2.1); g.add(halo);
      this.scene.add(g);
      return { g, o: g, halo, y: d.y - 0.35, ph: i * 1.3, taken: false };
    });
  }

  // ------------------------------------------------------------------ small things in the air: what rises where one is lifted, motes in the light of the lamps
  buildAir() {
    const size = { value: 1 }, vs = `attribute vec4 seed; uniform float uT, uH, uR, uV, uS, uPx; varying float vA; varying float vK;
void main() { float k = fract(seed.x + uT * uV * (0.7 + 0.6 * seed.w) / uH), a = seed.y * 6.2832 + k * 5.0 + uT * 0.6, r = uR * (0.25 + 0.75 * sqrt(seed.z));
  vec3 p = position + vec3(cos(a) * r, k * uH, sin(a) * r); vK = seed.w; vA = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.75, 1.0, k));
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = uS * (0.5 + seed.w) * uPx / max(0.5, -mv.z); }`;
    const fs = `uniform vec3 uC; uniform float uRing; varying float vA, vK; void main() { vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; if (r > 1.0) discard;
  float soft = 1.0 - smoothstep(0.0, 1.0, r), ring = smoothstep(0.62, 0.86, r) * (1.0 - smoothstep(0.9, 1.0, r)) + 0.9 * (1.0 - smoothstep(0.05, 0.22, length(q - vec2(-0.17, -0.17))));
  gl_FragColor = vec4(uC, vA * mix(soft * 0.5, ring, uRing));
  #include <colorspace_fragment>
}`;
    this.air = { px: size };
    const col = { [DRINKS]: ['#ffe9a8', 1], [BAKERY]: ['#fff4e2', 0], [FRUIT]: ['#eafff0', 0], [FROZEN]: ['#e2f8ff', 0], [SWEETS]: ['#ffd8ee', 1], [ROOF]: ['#ffe8d0', 0] };
    this.lifts = this.level.features.lifts.map((l) => {
      const n = this.low ? 36 : 70, H = l.y1 - l.y0 + 4, g = new THREE.BufferGeometry(), s = new Float32Array(n * 4), [c, ring] = col[l.zone] || ['#ffffff', 0]; for (let i = 0; i < n * 4; i++) s[i] = Math.abs(Math.sin(i * 12.9898 + l.id) * 43758.5453) % 1;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 4)); g.boundingSphere = new THREE.Sphere(new V3(0, H / 2, 0), H / 2 + l.r + 1);
      const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: ring ? THREE.NormalBlending : THREE.AdditiveBlending, vertexShader: vs, fragmentShader: fs, uniforms: { uT: this.uTime, uH: { value: H }, uR: { value: l.r }, uV: { value: 7 }, uS: { value: ring ? 0.34 : 0.5 }, uPx: size, uC: { value: new THREE.Color(c) }, uRing: { value: ring } } }));
      m.position.set(l.x, l.y0, l.z); this.freeze([m]); this.scene.add(m);
      return { m, s: this.C.project(l.x, l.z).s };
    });
  }

  // ------------------------------------------------------------------ the light
  bakeEnvironments() {
    // the open air at both ends from the sky itself; the halls from a small model of one: a room with lines of light and coloured walls
    const keys = this.keys; this.keys = [keys[0], keys[keys.length - 2]];
    super.bakeEnvironments();
    this.keys = keys;
    const [day, dusk] = this.envs, pm = new THREE.PMREMGenerator(this.renderer), room = (lamp, k, walls, ceil, floor) => {
      const s = new THREE.Scene(), box = (w, h, d, x, y, z, c, e = 1, side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(e), side })); m.position.set(x, y, z); s.add(m); };
      box(30, 20, 60, 0, 6, 0, ceil, 0.5, THREE.BackSide); box(30, 0.2, 60, 0, -3.9, 0, floor, 0.55);
      for (const sd of [-1, 1]) for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) box(0.4, 2.4, 5.4, sd * 14.6, -2 + j * 3, -27 + i * 6, walls[(i * 3 + j * 5 + (sd > 0 ? 2 : 0)) % walls.length], 0.62);
      for (const x of [-10, -4, 4, 10]) for (let i = 0; i < 6; i++) box(0.9, 0.2, 7, x, 15.6, -25 + i * 10, lamp, k);
      const t = pm.fromScene(s, 0.02, 0.1, 100, { size: 128 }).texture; s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return t;
    };
    const E = {
      warm: room('#fff0d6', 17, ['#c86a3a', '#d8a858', '#8a9a4a', '#e0c090', '#a85a3a'], '#d8c8ac', '#d8c8ac'),
      bright: room('#ffffff', 17, ['#e89ab8', '#8ac0e0', '#f0d080', '#e8e8ec', '#a8d8b8'], '#e8eaee', '#dfe2e6'),
      cold: room('#eaf6ff', 16, ['#dfeaf2', '#a8cce0', '#f2f6f8', '#8ab4cc', '#e8e0c8'], '#d8e4ea', '#d4e0e8'),
      dark: room('#e8e0ff', 15, ['#4a4a70', '#8a5a48', '#4a7a5a', '#6a6a88', '#a87a3a'], '#34364a', '#3a3c4a'),
    };
    pm.dispose();
    this.envs = keys.map((k) => (k.z === undefined ? day : k.z === ROOF ? dusk : E[AIR[k.z]]));
    this.envIndex = -1;
  }
  apply(s, camera) {
    super.apply(s, camera);
    // under a ceiling the light comes softly from all of it
    const hs = this.hs, hall = smooth(ZONES[FRUIT].s0 - 12, ZONES[FRUIT].s0 + 12, hs) * (1 - smooth(ZONES[ROOF].s0 - 22, ZONES[ROOF].s0 + 2, hs));
    this.hemi.intensity = 0.25 + 0.4 * hall;
    this.hemi.color.set(0xbcd4ff).lerp(s.sunC, hall); this.hemi.groundColor.set(0x5a5048).lerp(s.fogC, hall * 0.8);
    if (this.bg) this.bg.copy(this.fog.color); else this.scene.background = this.bg = this.fog.color.clone();
    RIM.color.value.lerp(s.sunC, hall * 0.6);
  }

  // ------------------------------------------------------------------ per frame
  updateExtras(dt, camera, focus) {
    const f = focus || camera.position, cam = camera.position, C = this.C;
    this.uTime.value = this.time;
    const p = C.project(cam.x, cam.z, this.chint === undefined ? -1 : this.chint); this.chint = p.i;
    const s = p.s, jump = this.sCam === undefined || Math.abs(s - this.sCam) > 45, z = this.zone = s < ZONES[FRUIT].s0 ? PARK : cam.y > ROOF_Y - 1 && s > ROOF_S0 ? ROOF : Math.min(STORE, marketZoneAt(s)); this.sCam = s;
    camera.updateMatrixWorld(); this.frus.setFromProjectionMatrix(tM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    // which departments can be seen: through a doorway that is in the picture, and the one behind through the next
    const S = this.seen, door = (k) => { if (k <= PARK || k >= ROOF) return false; const e = ZONES[k].s0; if (Math.abs(e - s) < 24) return true; const q = C.toWorld(e, 0); tS.center.set(q.x, C.W(e) + DOOR_H / 2, q.z); tS.radius = Math.hypot(DOOR, DOOR_H / 2); return this.frus.intersectsSphere(tS); };
    S.fill(false); S[z] = true;
    if (z !== ROOF) { for (let k = z + 1; k <= STORE && door(k); k++) S[k] = true; for (let k = z; k > PARK && door(k); k--) S[k - 1] = true; }
    if (Math.abs(s - 6700) < 60) S[STORE] = S[ROOF] = true; else if (z === STORE && s > 6560) S[ROOF] = false;
    this.stream.update(s, jump ? 150 : 0);
    const outside = S[PARK], roof = z === ROOF || (cam.y > 118 && s > 6660);
    for (const e of this.stream.list) if (e.mesh) e.mesh.visible = e.out ? outside : e.roof ? roof : (S[e.z] || (e.z2 !== undefined && S[e.z2]) || (e.step && (e.z === z || e.z2 === z))) && !(roof && e.z !== ROOF && e.z2 !== ROOF && s > 6770);
    if (this.stream.fresh) { this.stream.fresh = false; this.sunShadow.age = 1e6; }
    for (const e of this.floors) e.m.visible = e.z === ROOF ? roof || (z === STORE && s > 6640) : S[e.z];
    for (const e of this.outside) e.m.visible = e.z === PARK ? outside : roof;
    this.outside[1].m.visible = z === PARK;
    this.sky.visible = outside || roof || s > 6640;
    this.goalGroup.visible = roof;
    this.left = jump ? 99 : 1;
    this.updateMoving(dt, s);
    // the steam and the bubbles
    const D = this.drawDist(); this.air.px.value = this.renderer.domElement.height * 0.5 * camera.projectionMatrix.elements[5];
    for (const l of this.lifts) l.m.visible = Math.abs(l.s - s) < D;
    this.updateRopes(dt);
    this.updateZips(dt);
    this.updateIdols(f);
    this.updateSplashes(dt);
    this.birds.visible = outside || roof;
    if (this.birds.visible) { const q = roof ? 26 : 34; this.updateBirds([{ r: 60, y: f.y + q, w: 0.07, a0: 0, cx: f.x, cz: f.z - 30 }, { r: 90, y: f.y + q + 14, w: -0.05, a0: 2, cx: f.x + 20, cz: f.z - 60 }]); }
  }
}
