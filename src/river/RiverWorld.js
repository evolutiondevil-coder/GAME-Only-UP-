// The realistic look of "The river": the same sky, light and flags as the
// tower, with the valley, the water and the woods instead of the city.
// The sky goes from early morning on the lake to sunset at the spring.
import * as THREE from 'three';
import { RealWorld, prepareKeys, glowTexture } from '../real/RealWorld.js';
import { buildPlatforms, setShown } from '../real/platforms.js';
import { box, cylinder, merge, place, projectUV } from '../real/geometry.js';
import { rod } from '../real/platforms.js';
import { PLAN, RS, smooth } from './course.js';
import { BRIDGE_POST } from './riverLevel.js';
import { Terrain, vnoise } from './terrain.js';
import { RiverWater, curtainMaterial, flowSpeed, WATER_ORDER } from './water.js';
import { riverParts, registerRiverMaterials, boulder, rockBlock, tileOf } from './props.js';
import { modelParts, farRim } from '../real/models.js';
import { RIVER_MODELS } from './riverModels.js';
import { buildFlora } from './flora.js';
import { RiverCameraSolid } from './camSolid.js';
import { MeshLod } from '../real/terrainLod.js';
import { mulberry32 } from '../rng.js';

const TAU = Math.PI * 2;
// (used again every frame: nothing for the garbage collector to pick up)
const tM = new THREE.Matrix4(), tQ = new THREE.Quaternion(), tE = new THREE.Euler(), tV = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);

// the sky by distance along the river (s)
const RIVER_KEYS = prepareKeys([
  { y: -20, elev: 13, azim: 72, turb: 2.6, ray: 2.0, mie: 0.007, mieG: 0.86, sun: '#ffd6a8', sunI: 2.15, env: 0.6, fog: '#c8d2da', fogD: 0.0032, exp: 0.56, cov: 0.22 },
  { y: RS(230), elev: 27, azim: 95, turb: 2.1, ray: 1.7, mie: 0.005, mieG: 0.82, sun: '#ffeed8', sunI: 2.45, env: 0.64, fog: '#b6c8da', fogD: 0.0024, exp: 0.52, cov: 0.3 },
  { y: RS(480), elev: 50, azim: 130, turb: 1.9, ray: 1.5, mie: 0.004, mieG: 0.8, sun: '#fff3e4', sunI: 2.6, env: 0.66, fog: '#aac2dc', fogD: 0.0021, exp: 0.5, cov: 0.34 },
  { y: RS(740), elev: 38, azim: 162, turb: 2.4, ray: 1.6, mie: 0.005, mieG: 0.82, sun: '#ffe6c8', sunI: 2.5, env: 0.62, fog: '#b8c6d0', fogD: 0.0023, exp: 0.5, cov: 0.3 },
  { y: PLAN.POOL + 20, elev: 18, azim: 190, turb: 3.8, ray: 1.8, mie: 0.006, mieG: 0.86, sun: '#ffc690', sunI: 2.35, env: 0.6, fog: '#d6c6b8', fogD: 0.0019, exp: 0.52, cov: 0.24 },
  { y: PLAN.SPRING + 8, elev: 10, azim: 204, turb: 5.0, ray: 2.4, mie: 0.007, mieG: 0.88, sun: '#ffab70', sunI: 2.4, env: 0.68, fog: '#d9ab96', fogD: 0.0014, exp: 0.6, cov: 0.18 },
]);

export class RiverWorld extends RealWorld {
  skyKeys() { return RIVER_KEYS; }
  textureNames() { return ['wood', 'painted', 'stone', 'grass', 'rock', 'bark', 'rings', 'dirt']; }
  cloudAt() { return 0; }
  progressOf(focus, camera) {
    const p = focus || camera.position;
    const pr = this.level.course.project(p.x, p.z, this.phint === undefined ? -1 : this.phint);
    this.phint = pr.i;
    return pr.s;
  }
  flagOut(c) {
    const C = this.level.course;
    if (c.core !== undefined) {
      const core = this.level.colliders[c.core];
      const dx = c.x - core.x, dz = c.z - core.z, l = Math.hypot(dx, dz) || 1;
      return { x: dx / l, z: dz / l };
    }
    const pr = C.project(c.x, c.z);
    const f = C.frame(pr.s), sg = pr.d >= 0 ? 1 : -1;
    return { x: -f.tz * sg, z: f.tx * sg };
  }

  build() {
    const { scene, level, lib, quality } = this;
    const C = level.course;
    this.hs = 0;
    this.terrain = new Terrain(C, level);
    this.terrain.build(scene, this.sets, quality);
    const tc = this.terrain.center;
    const tb = this.terrain.box;
    this.buildMountainRing(tc.x, tc.z, Math.max(0, (tb.x1 - tb.x0) / 2 - 40), Math.max(0, (tb.z1 - tb.z0) / 2 - 585));
    this.water = new RiverWater(scene, C, (x, z, W) => this.terrain.depth(x, z, W), quality, this.renderer);

    registerRiverMaterials(lib);
    const treeCores = new Set(level.trees.filter((t) => t.id !== undefined).map((t) => t.id));
    const treeById = new Map(level.trees.filter((t) => t.id !== undefined).map((t) => [t.id, t]));
    const ctx = { treeCores, treeOf: (id) => treeById.get(id), water: (c) => C.W(C.project(c.x, c.z).s) };
    const sOf = (c) => C.project(c.kind === 'mover' ? c.ax : c.x, c.kind === 'mover' ? c.az : c.z).s;
    const { dyn, statics } = buildPlatforms(scene, level, lib, { parts: riverParts(ctx), extras: null, band: (c) => 'r' + Math.floor(sOf(c) / 150) });
    this.dyn = dyn.map((d) => ({ ...d, o: d.group }));
    this.meshLod = new MeshLod();
    for (const m of statics) this.meshLod.add(m);

    this.buildMill();
    this.buildBridgeEnds();
    this.buildFallsRock();
    this.buildFoam();
    buildFlora(scene, this);
    this.buildCheckpoints();
    this.buildGoal();
    this.buildBirds();
    this.buildFish();
    this.buildFireflies();
    this.buildSplashes();
    this.camSolid = new RiverCameraSolid(this);
    this.collectFar();
    // (the land, the woods, the water and the platforms' merged meshes never move)
    this.freeze([...this.farList.map((f) => f.o), ...this.water.ringMeshes, ...this.terrain.lod.blocks.map((b) => b.mesh)]);
  }

  // Far down the valley the haze hides the land completely. The pieces that
  // never move (land, woods, rocks, the platforms' meshes) are left out past
  // the distance where the fog covers them, so the longer river costs no more
  // to draw than the short one did. (The mountains all round stay: they draw
  // the skyline.)
  collectFar() {
    const skip = new Set([...this.splashes.map((sp) => sp.ring), ...this.water.ringMeshes, ...this.lilies]);
    const pics = new Set(this.plants.chunks);
    this.farList = [];
    for (const o of this.scene.children) {
      if (!o.isMesh || !o.frustumCulled || !o.visible || skip.has(o)) continue;
      // (a group of trees is where its trees stand, not where its one tree
      // model is: at the start of the map, which on the long river hid
      // every tree past 1.8 km from there)
      let bs;
      if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); bs = o.boundingSphere; } else { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); bs = g.boundingSphere; }
      if (!bs || !Number.isFinite(bs.radius)) continue;
      o.updateMatrixWorld();
      const c = bs.center.clone().applyMatrix4(o.matrixWorld);
      this.farList.push({ o, x: c.x, y: c.y, z: c.z, r: bs.radius * o.matrixWorld.getMaxScaleOnAxis(), small: pics.has(o) });
    }
  }
  fogCull(cam) {
    // exp2 fog: past 2.5 / density it is 99.8 % fog colour
    const D = 2.5 / Math.max(1e-4, this.fog.density);
    // the small things (trees, rocks, stretches of bank) go already where the
    // fog is 96 % thick, on low quality at 85 %, on high at 98.8 %: from the
    // top the long valley below is a great deal to draw
    const Ds = (this.quality === 'low' ? 1.38 : this.quality === 'high' ? 2.1 : 1.8) / Math.max(1e-4, this.fog.density);
    for (const f of this.farList) {
      const dx = f.x - cam.x, dy = f.y - cam.y, dz = f.z - cam.z, lim = (f.r < 150 || f.small ? Ds : D) + f.r;
      const on = dx * dx + dy * dy + dz * dz < lim * lim;
      if (on) setShown(f, true); else if (!f.home) setShown(f, false);   // (hidden: out of the scene too)
    }
  }

  // ------------------------------------------------------------------ far mountains around the valley
  // (ex, ez: how much further out the ring lies across and along the valley,
  // so a longer river still has the mountains round it, not in it)
  buildMountainRing(cx, cz, ex = 0, ez = 0) {
    const seg = 200, rings = 8;
    const pos = [], col = [], idx = [];
    const rock = new THREE.Color('#6a6a66'), dark = new THREE.Color('#3c4a38'), snow = new THREE.Color('#eef1f6');
    const n = (a, s) => Math.sin(a * 3 + s) * 0.5 + Math.sin(a * 7 + s * 2) * 0.3 + Math.sin(a * 17 + s * 3) * 0.15 + Math.sin(a * 37 + s) * 0.06;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings;
      const R = 1300 + t * 420;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU;
        const ridge = Math.max(0, n(a, 2.3) * 0.6 + 0.6) * (0.6 + 0.4 * Math.max(0, n(a * 0.5, 5.1) + 0.3));
        const prof = Math.sin(t * Math.PI);
        const hgt = ridge * prof * 300 + prof * 60 + 20;
        pos.push(cx + Math.cos(a) * (R + ex), hgt, cz + Math.sin(a) * (R + ez));
        const c = hgt > 230 ? snow : hgt > 110 ? rock.clone().lerp(snow, smooth(180, 230, hgt)) : dark.clone().lerp(rock, smooth(50, 110, hgt));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + seg + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    m.frustumCulled = false;
    this.scene.add(m);
  }

  // ------------------------------------------------------------------ the mill: wheel, weir, house, flume
  buildMill() {
    const { scene, level, lib } = this;
    const C = level.course, P = PLAN, mill = level.features.mill;
    const steps = mill.wheelIds.map((id) => level.colliders[id]);
    const c0 = steps[0];
    const R = c0.wr;
    // the turning part: a rim with spokes on the far side of the boards and a hub, its axle along the river
    const xh = new THREE.Vector3(c0.wnx, 0, c0.wnz), yh = new THREE.Vector3(0, 1, 0), zh = new THREE.Vector3().crossVectors(xh, yh);
    const frame = new THREE.Group();
    frame.matrixAutoUpdate = false;
    frame.matrix.makeBasis(xh, yh, zh).setPosition(c0.ax, c0.ay, c0.az);
    scene.add(frame);
    const spin = new THREE.Group();
    frame.add(spin);
    // the modelled wheel (R 3 m, its axle along z here): flat rims with bolts,
    // square spokes, a hub with iron bands
    for (const p of farRim(modelParts(RIVER_MODELS.millwheel, tileOf, [R / 3, R / 3, R / 3]))) {
      const mesh = new THREE.Mesh(p.geo, lib.get(p.mat));
      mesh.castShadow = true; mesh.receiveShadow = true;
      spin.add(mesh);
    }
    this.wheel = { spin, c: c0 };
    // the axle reaches upstream to a beam across the mill race
    const fixed = [];
    const t = C.frame(mill.s);
    const ax = new THREE.Vector3(c0.ax, c0.ay, c0.az);
    const beamC = ax.clone().add(new THREE.Vector3(t.tx, 0, t.tz).multiplyScalar(1.5));
    fixed.push({ uv: false, g: rod(ax, beamC, 0.12, 8), m: 'iron' });
    const nx = -t.tz, nz = t.tx;
    fixed.push({ uv: false, g: rod(beamC.clone().add(new THREE.Vector3(nx, 0, nz).multiplyScalar(-4.4)), beamC.clone().add(new THREE.Vector3(nx, 0, nz).multiplyScalar(4.4)), 0.2, 8), m: 'bark::8c7a66' });

    // the weir: a stone wall across the river, the mill race left open at the wheel
    const wLow = C.Wd(P.WEIR - 2), wUp = C.Wd(P.WEIR + 2);
    const sW = P.WEIR + 1.0, fw = C.frame(sW), hw = C.halfW(sW) + 2;
    const yaw = Math.atan2(fw.tx, fw.tz);
    const segs = [];
    let d = -hw;
    while (d < hw) {
      const e = Math.min(hw, d + 2.4);
      const mid = (d + e) / 2;
      if (Math.abs(mid - mill.d) > 4.6) segs.push([d, e]);
      d = e;
    }
    for (const [a, b] of segs) {
      const mid = (a + b) / 2, len = b - a;
      const p = C.toWorld(sW, mid);
      const top = wUp - 0.12, bot = wLow - 2.2;
      fixed.push({ g: place(box(len, top - bot, 1.15, 0.05, lib.tile('stone')), p.x, (top + bot) / 2, p.z, yaw), m: 'stone' });
    }
    // the house on the bank beside the wheel, and the flume that feeds the wheel
    const side = Math.sign(mill.d) || -1;
    const hd = side * (C.halfW(P.WEIR - 4) + C.lerp(C.bw, P.WEIR - 4) + 5.5);
    const hc = C.toWorld(P.WEIR - 4, hd);
    const fh = C.frame(P.WEIR - 4);
    const hyaw = Math.atan2(fh.tx, fh.tz);
    let g0 = Infinity;
    for (const [lx, lz] of [[-3.5, -4], [3.5, -4], [-3.5, 4], [3.5, 4], [0, 0]]) {
      const x = hc.x + Math.cos(hyaw) * lx + Math.sin(hyaw) * lz, z = hc.z - Math.sin(hyaw) * lx + Math.cos(hyaw) * lz;
      g0 = Math.min(g0, this.terrain.height(x, z));
    }
    const base = g0 - 0.4, wallH = 4.4;
    this.millHouse = { x: hc.x, z: hc.z, cos: Math.cos(hyaw), sin: Math.sin(hyaw), hx: 3.5, hz: 4.2, y0: base - 1.3, y1: base + wallH + 2.8 };
    // the modelled house (7 x 8.4 m, walls 4.4 m over the base, a gable roof),
    // its door and windows towards the river
    for (const p of modelParts(RIVER_MODELS.millhouse, tileOf)) {
      p.geo.rotateY(hyaw + (side > 0 ? 0 : Math.PI));
      p.geo.translate(hc.x, base, hc.z);
      fixed.push({ g: p.geo, m: p.mat });
    }
    // the flume: a wooden channel from the house to above the wheel
    const yF = c0.ay + 2.35;
    const kEnd = side * 3.4;
    const pEnd = new THREE.Vector3(c0.ax + c0.wnx * kEnd, yF, c0.az + c0.wnz * kEnd);
    const kStart = (hd - mill.d) - side * 3.6;
    const pStart = new THREE.Vector3(c0.ax + c0.wnx * kStart, yF + 0.35, c0.az + c0.wnz * kStart);
    const fl = pStart.distanceTo(pEnd);
    const fyaw = Math.atan2(pEnd.x - pStart.x, pEnd.z - pStart.z);
    const fm = pStart.clone().add(pEnd).multiplyScalar(0.5);
    const tilt = Math.atan2(pStart.y - pEnd.y, fl);
    const chan = (w, h, lx, ly) => {
      const g = box(w, h, fl, 0.01, [2.4, 1.0]);
      g.translate(lx, ly, 0); g.rotateX(tilt);
      return place(g, fm.x, fm.y, fm.z, fyaw);
    };
    fixed.push({ g: chan(0.9, 0.08, 0, -0.3), m: 'wood' });
    fixed.push({ g: chan(0.08, 0.5, -0.45, -0.05), m: 'wood' });
    fixed.push({ g: chan(0.08, 0.5, 0.45, -0.05), m: 'wood' });
    for (let k = 1; k < Math.floor(fl / 2.6); k++) {
      const p = pStart.clone().lerp(pEnd, k / Math.floor(fl / 2.6));
      const gy = Math.min(this.terrain.height(p.x, p.z), C.waterAt(p.x, p.z, -1) - 1.5);
      fixed.push({ uv: false, g: rod(new THREE.Vector3(p.x, gy, p.z), new THREE.Vector3(p.x, p.y - 0.35, p.z), 0.09, 6), m: 'bark::8c7a66' });
    }
    // water running in it and pouring onto the wheel
    {
      const n = 12, pos = [], fa = [], ra = [], idx = [];
      const dir = new THREE.Vector3().subVectors(pEnd, pStart).normalize();
      const nrm = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      for (let k = 0; k <= n; k++) {
        const p = pStart.clone().lerp(pEnd, k / n);
        for (const sd of [-1, 1]) {
          pos.push(p.x + nrm.x * sd * 0.4, p.y - 0.12, p.z + nrm.z * sd * 0.4);
          fa.push(dir.x, dir.z, 2.4, 0.35);
          ra.push(sd * 0.4, -k * fl / n, 0.3);
        }
      }
      for (let k = 0; k < n; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      g.setAttribute('aFlow', new THREE.Float32BufferAttribute(fa, 4));
      g.setAttribute('aRiver', new THREE.Float32BufferAttribute(ra, 3));
      g.setIndex(idx);
      const wm = new THREE.Mesh(g, this.water.material);
      wm.renderOrder = WATER_ORDER;
      scene.add(wm);
      // the pour: a narrow sheet down from the end of the flume to the river
      const drop = pEnd.y - 0.15 - (wLow - 0.1);
      const pg = new THREE.PlaneGeometry(0.75, drop, 2, 8);
      const uv = pg.attributes.uv, pp = pg.attributes.position;
      for (let i = 0; i < pp.count; i++) uv.setXY(i, pp.getX(i), drop / 2 - pp.getY(i));
      const pour = new THREE.Mesh(pg, curtainMaterial(this.water.uTime, drop, 0.38, this.renderer));
      pour.position.set(pEnd.x + dir.x * 0.35, pEnd.y - 0.15 - drop / 2, pEnd.z + dir.z * 0.35);
      pour.rotation.y = Math.atan2(nrm.x, nrm.z) + Math.PI / 2;
      pour.renderOrder = WATER_ORDER + 1;
      scene.add(pour);
    }
    this.addFixed(fixed);
  }

  addFixed(fixed) {
    const byMat = new Map();
    for (const p of fixed) { if (!byMat.has(p.m)) byMat.set(p.m, []); byMat.get(p.m).push(p); }
    for (const [m, ps] of byMat) {
      // rods and the like get UVs at the texture's real size; the rest has its own
      const geos = ps.map((p) => (p.uv === false || !p.g.attributes.uv ? projectUV(p.g, this.lib.tile(m.split(':')[0])) : p.g));
      const mesh = new THREE.Mesh(merge(geos), this.lib.get(m));
      mesh.castShadow = true; mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
  }

  // ------------------------------------------------------------------ posts at both ends of every rope bridge
  buildBridgeEnds() {
    const fixed = [];
    for (const b of this.level.features.bridges) {
      const nx = -b.dir.z, nz = b.dir.x;
      for (const [x, z, t, sg] of [[b.sx, b.sz, b.t0, 1], [b.ex, b.ez, b.t1, -1]]) {
        for (const sd of [-1, 1]) {
          const px = x + nx * sd * BRIDGE_POST - b.dir.x * sg * 0.1, pz = z + nz * sd * BRIDGE_POST - b.dir.z * sg * 0.1;
          fixed.push({ g: place(cylinder(0.09, 1.7, 0.02, [1.6, 2.4], 8), px, t + 0.85 - 0.6, pz), m: 'bark::8c7a66' });
          // the hand rope tied to its top, the first metre of it
          fixed.push({ uv: false, g: rod(new THREE.Vector3(px, t + 1.0, pz), new THREE.Vector3(px + b.dir.x * sg * 0.8, t + 0.95, pz + b.dir.z * sg * 0.8), 0.022, 5), m: 'rope' });
        }
      }
    }
    this.addFixed(fixed);
  }

  // ------------------------------------------------------------------ the rock pillar and the lip of the falls
  buildFallsRock() {
    const { level, lib, terrain } = this;
    const C = level.course, P = PLAN, F = level.features.falls, pl = level.features.pillar;
    const fixed = [];
    // the pillar beside the falls
    const pg = boulder(pl.r * 0.98, pl.top, pl.bottom - 2, 4.2, { rough: 0.08, bulge: 0.06, seg: 44, foot: 0.25, wrap: true });
    fixed.push({ g: pg.translate(pl.x, 0, pl.z), m: 'rock::b4ad9e' });

    // the overhang the river pours over: a slab of rock over the hollow
    const WT = F.waterTop, WP = F.waterPool, half = F.hollow + 0.6;
    const s0 = P.FALL + 0.15, s1 = P.FALL + P.RECESS + 2.6;
    const ns = 10, nd = 34;
    const plateau = (s, d) => {
      const p = C.toWorld(Math.max(s, P.FALL + P.RECESS + 2.0), d);
      return terrain.height(p.x, p.z);
    };
    const topAt = (s, d) => {
      const a = Math.abs(d);
      const ch = WT - 0.42;
      const pz = plateau(s, d);
      const k = smooth(8.2, 10.5, a);
      const p = C.toWorld(s, d);
      // (kept under the rope bridge over the lip, but never pulled down
      // below its own underside: the stones far below carve the land, not this)
      return Math.max(botAt(s, d) + 0.3, terrain.clamp(p.x, p.z, ch + (Math.max(ch, pz) - ch) * k));
    };
    const botAt = (s, d) => WT - 4.2 + (vnoise(s * 0.7, d * 0.5) - 0.5) * 0.9;
    this.fallsRock = { s0, s1, half, topAt, botAt };
    const pos = [], idx = [];
    const grid = (fn, flip) => {
      const base = pos.length / 3;
      for (let i = 0; i <= ns; i++) for (let j = 0; j <= nd; j++) {
        const s = s0 + (s1 - s0) * i / ns, d = -half + 2 * half * j / nd;
        const p = C.toWorld(s, d);
        pos.push(p.x, fn(s, d), p.z);
      }
      for (let i = 0; i < ns; i++) for (let j = 0; j < nd; j++) {
        const a = base + i * (nd + 1) + j, b = a + 1, c = a + nd + 1, d2 = c + 1;
        if (flip) idx.push(a, b, c, b, d2, c); else idx.push(a, c, b, b, c, d2);
      }
    };
    grid(topAt, true);
    grid(botAt, false);
    // the front face, a little ragged
    const fb = pos.length / 3, nv = 4;
    for (let j = 0; j <= nd; j++) {
      const d = -half + 2 * half * j / nd;
      for (let v = 0; v <= nv; v++) {
        const u = v / nv;
        const y = botAt(s0, d) + (topAt(s0, d) - botAt(s0, d)) * u;
        const out = Math.sin(u * Math.PI) * (0.25 + 0.3 * vnoise(d * 0.6, u * 3));
        const p = C.toWorld(s0 - out, d);
        pos.push(p.x, y, p.z);
      }
    }
    for (let j = 0; j < nd; j++) for (let v = 0; v < nv; v++) {
      const a = fb + j * (nv + 1) + v, b = a + 1, c = a + nv + 1, d2 = c + 1;
      idx.push(a, c, b, b, c, d2);
    }
    {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      fixed.push({ g: projectUV(g.toNonIndexed(), [3.2, 3.2]), m: 'rock::8a8a84' });
    }
    // the rock face at the back of the hollow (where the hidden wall is)
    {
      const sb = F.back, nd2 = 30, nh = 14;
      const y0 = WP - 2.5, y1 = WT - 3.6;
      const pos2 = [], idx2 = [];
      for (let j = 0; j <= nd2; j++) for (let v = 0; v <= nh; v++) {
        const d = -(F.hollow + 0.3) + 2 * (F.hollow + 0.3) * j / nd2, y = y0 + (y1 - y0) * v / nh;
        const back = 0.15 + 0.7 * vnoise(d * 0.35, y * 0.25) + 0.25 * vnoise(d * 1.3, y * 1.1);
        const p = C.toWorld(sb + back, d);
        pos2.push(p.x, y, p.z);
      }
      for (let j = 0; j < nd2; j++) for (let v = 0; v < nh; v++) {
        const a = j * (nh + 1) + v, b = a + 1, c = a + nh + 1, d2 = c + 1;
        idx2.push(a, c, b, b, c, d2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3));
      g.setIndex(idx2);
      g.computeVertexNormals();
      fixed.push({ g: projectUV(g.toNonIndexed(), [3.2, 3.2]), m: 'rock::6f7676:0.5' });
    }
    this.addFixed(fixed);
  }

  // ------------------------------------------------------------------ foam around what stands in the current
  buildFoam() {
    const C = this.level.course, list = [];
    const add = (x, z, r) => {
      const pr = C.project(x, z);
      if (Math.abs(pr.d) > C.halfW(pr.s)) return;
      const f = C.frame(pr.s);
      list.push({ x, z, r, W: C.Wd(pr.s), fx: -f.tx, fz: -f.tz, sp: flowSpeed(pr.s) });
    };
    for (const c of this.level.colliders) {
      if (!c.render || c.dynamic) continue;
      if (['stone', 'wet', 'post', 'stump', 'goal'].includes(c.type) || (c.type === 'checkpoint' && !c.dock && c.core === undefined)) add(c.x, c.z, c.r);
    }
    for (const t of this.level.trees) add(t.x, t.z, t.r * 1.05);
    const pl = this.level.features.pillar;
    add(pl.x, pl.z, pl.r * 1.02);
    this.water.addFoamRings(this.scene, list);
  }

  // ------------------------------------------------------------------ life: fish, fireflies, splashes, birds
  buildFish() {
    const g = new THREE.BufferGeometry();
    // a small fish: a body of two cones and a tail fin
    const body = new THREE.ConeGeometry(0.07, 0.22, 6).rotateX(Math.PI / 2).translate(0, 0, 0.11);
    const back = new THREE.ConeGeometry(0.07, 0.16, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.08);
    const tail = new THREE.ConeGeometry(0.06, 0.1, 3).scale(0.25, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.2);
    void g;
    const all = merge([body, back, tail]);
    const m = new THREE.MeshStandardMaterial({ color: 0x8a9aa0, roughness: 0.3, metalness: 0.6 });
    this.fish = new THREE.InstancedMesh(all, m, 6);
    this.fish.frustumCulled = false;
    this.fish.count = 6;
    this.fishData = [];
    for (let i = 0; i < 6; i++) this.fishData.push({ t: -Math.random() * 6, x: 0, z: 0, y: 0, dx: 0, dz: 0, dur: 1 });
    this.scene.add(this.fish);
  }
  updateFish(dt, focus) {
    const C = this.level.course, fs = this.hs;
    let n = 0;   // (how many are in the air: the others are not drawn)
    for (const f of this.fishData) {
      f.t += dt;
      if (f.t > f.dur + 0.5) {
        // a new jump somewhere ahead of the hero, on calm or open water
        const s = fs + 6 + Math.random() * 30;
        if (s > PLAN.FALL - 4) { f.t = -2; continue; }
        const hw = C.halfW(s);
        const p = C.toWorld(s, (Math.random() * 2 - 1) * (hw - 2));
        const a = Math.random() * TAU;
        f.t = -Math.random() * 5; f.x = p.x; f.z = p.z; f.y = C.Wd(s); f.dx = Math.cos(a); f.dz = Math.sin(a); f.dur = 0.7 + Math.random() * 0.4; f.splashed = false;
      }
      if (f.t < 0) { f.landed = false; continue; }
      if (f.t > f.dur) {
        if (!f.landed) { f.landed = true; this.splash(f.x + f.dx * 0.9, f.y, f.z + f.dz * 0.9, 0.35); }
        continue;
      }
      if (!f.splashed) { f.splashed = true; this.splash(f.x, f.y, f.z, 0.35); }
      const u = f.t / f.dur;
      tE.set((0.5 - u) * 2.2, Math.atan2(f.dx, f.dz), 0, 'YXZ');
      tV.set(f.x + f.dx * 0.9 * u, f.y - 0.1 + Math.sin(u * Math.PI) * 0.75, f.z + f.dz * 0.9 * u);
      this.fish.setMatrixAt(n++, tM.compose(tV, tQ.setFromEuler(tE), ONE));
    }
    this.fish.count = n;
    this.fish.visible = n > 0;
    if (n) this.fish.instanceMatrix.needsUpdate = true;
  }

  buildFireflies() {
    const N = 60;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const m = new THREE.PointsMaterial({ map: glowTexture(), size: 0.35, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.flies = new THREE.Points(g, m);
    this.flies.frustumCulled = false;
    this.flyData = Array.from({ length: N }, () => ({ x: (Math.random() - 0.5) * 40, y: Math.random() * 5, z: (Math.random() - 0.5) * 40, p: Math.random() * TAU, f: 0.5 + Math.random() }));
    this.scene.add(this.flies);
  }
  updateFireflies(focus) {
    const vis = smooth(PLAN.FOREST - 20, PLAN.FOREST + 15, this.hs) * (1 - smooth(PLAN.POOL - 15, PLAN.POOL + 10, this.hs));
    this.flies.visible = vis > 0.02;
    if (!this.flies.visible) return;
    const p = this.flies.geometry.attributes.position, c = this.flies.geometry.attributes.color;
    const t = this.time, f = focus;
    const W = this.level.course.waterAt(f.x, f.z);
    const wrap = (v, cc, s) => cc + ((((v - cc) % s) + s * 1.5) % s) - s / 2;
    this.flyData.forEach((d, i) => {
      const x = wrap(d.x + Math.sin(t * 0.3 * d.f + d.p) * 2, f.x, 40), z = wrap(d.z + Math.cos(t * 0.27 * d.f + d.p) * 2, f.z, 40);
      p.setXYZ(i, x, W + 0.6 + d.y + Math.sin(t * 0.8 * d.f + d.p) * 0.4, z);
      const b = Math.max(0, Math.sin(t * 2.2 * d.f + d.p * 3)) ** 3 * vis;
      c.setXYZ(i, 1.0 * b, 0.9 * b, 0.35 * b);
    });
    p.needsUpdate = true; c.needsUpdate = true;
  }

  // splashes: a ring spreading on the water and a burst of droplets
  buildSplashes() {
    this.splashes = [];
    const ringGeo = new THREE.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2);
    const tex = glowTexture();
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xeef6f8, transparent: true, opacity: 0, depthWrite: false }));
      ring.renderOrder = 3;
      ring.visible = false;
      this.scene.add(ring);
      const n = 26;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const drops = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, color: 0xeef6f8, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false }));
      drops.frustumCulled = false;
      drops.visible = false;
      this.scene.add(drops);
      this.splashes.push({ ring, drops, t: 9, size: 1, v: Array.from({ length: n }, () => new THREE.Vector3()), o: new THREE.Vector3() });
    }
    this.nextSplash = 0;
  }
  splash(x, y, z, size = 1) {
    const sp = this.splashes[this.nextSplash];
    this.nextSplash = (this.nextSplash + 1) % this.splashes.length;
    sp.t = 0; sp.size = size; sp.o.set(x, y, z);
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
      sp.ring.visible = true;
      sp.ring.position.set(sp.o.x, sp.o.y + 0.03, sp.o.z);
      sp.ring.scale.setScalar(sp.size * (0.4 + k * 2.6));
      sp.ring.material.opacity = (1 - k) * 0.7;
      sp.drops.visible = sp.t < 1.0;
      const a = sp.drops.geometry.attributes.position;
      for (let i = 0; i < sp.v.length; i++) {
        const v = sp.v[i];
        a.setXYZ(i, sp.o.x + v.x * sp.t, Math.max(sp.o.y, sp.o.y + v.y * sp.t - 4.9 * sp.t * sp.t), sp.o.z + v.z * sp.t);
      }
      a.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ per frame
  // Far away the small things are left out: moving platforms past 140 m,
  // the flags past 190 m (the next one is never more than 120 m on), grass,
  // ferns and reeds past about 110 m, the foam round posts and stones past
  // 160 m. A few pixels each, but many draw calls together.
  // (the flags and the foam by what the camera sees: f is the hero, who can
  // be far from the camera, as when watching a friend)
  cull(f, cam = f) {
    const R = this.quality === 'low' ? 100 : 140;
    for (const d of this.dyn) {
      const c = d.c, x = c.kind === 'wheel' ? c.ax : c.x, z = c.kind === 'wheel' ? c.az : c.z;
      const dx = x - f.x, dz = z - f.z, far = dx * dx + dz * dz >= R * R;
      if (far !== !!d.far) { d.far = far; setShown(d, !far); }   // (out of the scene too, and not moved)
    }
    const RF = this.quality === 'low' ? 150 : 190;
    for (const fl of this.flags) {
      const p = fl.g.position, dx = p.x - cam.x, dz = p.z - cam.z, far = dx * dx + dz * dz >= RF * RF;
      if (far !== !!fl.far) { fl.far = far; fl.o = fl.g; setShown(fl, !far); }
    }
    const near = (list, R, c) => {
      for (const m of list) {
        const b = m.isInstancedMesh ? m.boundingSphere : m.geometry.boundingSphere;
        if (!b) continue;
        const r = b.radius + R;
        m.visible = (b.center.x - c.x) ** 2 + (b.center.z - c.z) ** 2 < r * r;
      }
    };
    near(this.water.ringMeshes, 160, cam);
    near(this.lilies, 130, cam);
  }

  updateExtras(dt, camera, focus) {
    const f = focus || camera.position;
    this.cull(f, camera.position);
    this.fogCull(camera.position);
    this.terrain.lod.update(camera.position);
    this.plants.update(camera.position);
    this.barkLod.update(camera.position);
    this.meshLod.update(camera.position);
    this.water.update(dt, this.time);
    // the wheel turns with its boards
    const w = this.wheel;
    if (w) {
      const c = w.c;
      const a = Math.atan2(c.y - c.ay, (c.x - c.ax) * c.wnx + (c.z - c.az) * c.wnz);
      w.spin.rotation.z = a - c.phase;
    }
    this.updateFish(dt, f);
    this.updateFireflies(f);
    this.updateSplashes(dt);
    this.updateBirds([
      { r: 55, y: f.y + 26, w: 0.07, a0: 0, cx: f.x, cz: f.z - 30 },
      { r: 80, y: f.y + 42, w: -0.05, a0: 2, cx: f.x + 20, cz: f.z - 60 },
    ]);
  }
}
