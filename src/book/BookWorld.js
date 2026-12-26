// THE LIVING BOOK: the world of it. Ten chapters of paper, eight kilometres,
// and nothing of it stands before the hero comes near: the steps, the trees and
// the towers lie folded in the page and stand up in front of him.
//   What stands up does so in the vertex shader alone (bookMesh.js, FOLD): the
//     world only says how far along the way the pages are open (uOpen);
//   the steps and the pictures beside the way are built a stretch at a time
//     before he gets there and thrown away behind him (class Stream);
//   one material, one texture of pictures; each chapter only has it drawn in
//     its own way: in strokes of a pen, in dots, not yet coloured in;
//   it stands on the machinery of the supermarket (MarketWorld.js): what
//     moves, what is held on to, the camera.
import * as THREE from 'three';
import { prepareKeys, glowTexture } from '../real/RealWorld.js';
import { DrawCull } from '../real/platforms.js';
import { MarketWorld, Stream, MOVERS } from '../market/MarketWorld.js';
import { cableY, cableSlope } from '../jungle/jungleHolds.js';
import { makeCloth, poleGeometry, poleMaterial } from '../real/flag.js';
import { poleSolid } from '../flagPole.js';
import { SHOUT, sideOf, shoutAt } from './bookShout.js';
import { addSolid, extentAlong } from '../level.js';
import { bookTexture, L } from './bookTex.js';
import { bookMaterial, Paper, FOLD, shape, starShape } from './bookMesh.js';
import { partsFor, PAL, GOLD, RIMC, part } from './bookParts.js';
import { pieceFor, padFor, moverFor, rimFor, ropeFor, sheetFor, foldFor, FOLDS, planeFor, PLANE_Y, buildExtras, decorFor, glyphCell, LANG, QUILL } from './bookPieces.js';
import { pageGeometries, skyDome } from './bookPage.js';
import { planScene } from './bookScene.js';
import { BOOK, ZONES, S_END, OPEN, smooth, bookZoneAt, secretLetters, DESK, FOREST, APPLE, SEA, INK, COMIC, ORIGAMI, SPACE, SKETCH, LAST } from './bookCourse.js';

const V3 = THREE.Vector3, tM = new THREE.Matrix4(), U = Math.PI / 2;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------------------------------------------------------------- the light, by the distance along the way
const LIGHT = {
  [DESK]: { elev: 52, azim: 300, sun: '#ffd9a0', sunI: 2.5, env: 0.62, fog: '#a07c58', fogD: 0.0034, exp: 0.56 },
  [FOREST]: { elev: 50, azim: 300, sun: '#fff4dc', sunI: 2.7, env: 0.78, fog: '#cfe8e4', fogD: 0.0042, exp: 0.58 },
  [APPLE]: { elev: 40, azim: 302, sun: '#ffe0a8', sunI: 2.8, env: 0.74, fog: '#ffd8a0', fogD: 0.0042, exp: 0.57 },
  [SEA]: { elev: 52, azim: 298, sun: '#fff6e0', sunI: 2.7, env: 0.8, fog: '#b8ecec', fogD: 0.0044, exp: 0.58 },
  [INK]: { elev: 46, azim: 306, sun: '#ffffff', sunI: 2.6, env: 0.7, fog: '#eceae4', fogD: 0.0050, exp: 0.56 },
  [COMIC]: { elev: 48, azim: 300, sun: '#ffffff', sunI: 2.7, env: 0.76, fog: '#a4e2ff', fogD: 0.0042, exp: 0.58 },
  [ORIGAMI]: { elev: 46, azim: 300, sun: '#fff0dc', sunI: 3.0, env: 0.7, fog: '#ffdcd6', fogD: 0.0040, exp: 0.57 },
  [SPACE]: { elev: 44, azim: 304, sun: '#e4e0ff', sunI: 2.5, env: 0.62, fog: '#3c2c78', fogD: 0.0038, exp: 0.62 },
  [SKETCH]: { elev: 50, azim: 300, sun: '#fffaf0', sunI: 2.6, env: 0.8, fog: '#f4f6f8', fogD: 0.0032, exp: 0.57 },
  [LAST]: { elev: 40, azim: 300, sun: '#ffe6b0', sunI: 2.8, env: 0.72, fog: '#f8dcaa', fogD: 0.0040, exp: 0.57 },
};
const KEYS = prepareKeys(ZONES.flatMap((q, z) => { const o = { turb: 2, ray: 1.5, mie: 0.004, mieG: 0.8, cov: 0.3, ...LIGHT[z], z }; return [{ y: z ? q.s0 + 20 : -100, ...o }, { y: z + 1 < ZONES.length ? ZONES[z + 1].s0 - 40 : S_END + 100, ...o }]; }));
// how a chapter is drawn: as it is, in strokes of a pen, in dots, half coloured in
const HOW = [0, 0, 0, 0, 1, 2, 0, 0, 3, 0], FX = [[0, 0, 0, 0], [1, 0, 0, 0], [1, 1, 0, 0], [0, 0, 1, 0]];
// what whirls where one is lifted: [picture, so many cells a side, colour, it shines]
const WHIRL = { [FOREST]: [L.leaves, 3, '#8ad060', 0], [INK]: [L.abc, 4, '#ffffff', 0], [ORIGAMI]: [L.cherry, 3, '#ffc0d0', 0], [SPACE]: [L.stars, 5, '#d8e0ff', 1], [LAST]: [L.lostBg, 4, '#ffe9b0', 0] };

export class BookWorld extends MarketWorld {
  constructor(scene, level, renderer, o = {}) { LANG.bg = o.lang !== 'en'; super(scene, level, renderer, o); }
  skyKeys() { return KEYS; }
  textureNames() { return ['wood']; }
  drawDist() { return { low: 74, medium: 88, high: 104 }[this.quality] || 88; }

  buildSky() {
    this.texSize = this.quality === 'low' ? 256 : this.quality === 'high' ? 512 : 384; this.tex = { value: bookTexture(this.renderer, this.texSize, !LANG.bg) };
    this.dome = skyDome(this.tex);
    this.sky = this.dome.mesh; this.scene.add(this.sky);
    this.sunDir = new V3();
  }
  setSkyUniforms(u, s) {
    this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - s.elev), THREE.MathUtils.degToRad(s.azim));
    // (the sun of card hangs where it is seen, ahead and to the left; the light comes over the reader's shoulder)
    const a = U - this.C.heading(clamp(this.hs, -20, S_END)) * 0.6 + 0.52; u.uSunDir.value.setFromSphericalCoords(1, 1.13, a);
    u.uSunC.value.copy(s.sunC); u.uFogColor.value.copy(s.fogC);
    this.dome.place(this.hs);
  }

  build() {
    const { scene, level } = this;
    this.C = level.course;
    this.uTime = { value: 0 };
    this.low = this.quality === 'low';
    this.glow = glowTexture();
    this.farList = []; this.holdState = null; this.trunks = []; this.monkeys = []; this.deco = []; this.dyn = [];
    this.u = { tex: this.tex, time: this.uTime, open: { value: new THREE.Vector2(46, 104) }, hero: { value: new V3() }, dot: { value: 5 } };
    const mats = (o) => FX.map((f) => bookMaterial(this.u, { ...o, fx: { value: new THREE.Vector4(...f) } }));
    this.stepMats = mats({ rim: true, lite: this.low }); this.sideMats = mats({ lite: true }); this.pageMats = mats({ lite: true, page: true });
    this.matStep = this.stepMats[0];
    this.B = new Paper();
    this.pages = pageGeometries(this.C).map((e) => { const m = new THREE.Mesh(e.geo, this.pageMats[HOW[e.z]]); m.receiveShadow = true; this.freeze([m]); scene.add(m); return { ...e, m }; });
    this.buildRoof();
    this.buildStretches();
    this.buildMoving();
    this.cull = new DrawCull([], []);
    this.buildCheckpoints();
    for (const f of this.flags) { const c = level.colliders[level.checkpoints[f.i].id]; f.s = c.s; this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y + 1.8, z: f.g.position.z, r: 2.5, d: null, small: true }); }
    this.buildGoal();
    this.buildRopes();
    this.buildZips();
    this.buildIdols();
    this.buildAir();
    this.buildSplashes();
    this.buildBirds();
    this.birds.material.color.set('#ffffff');
    this.buildShouts();
    this.frus = new THREE.Frustum(); this.seen = new Array(ZONES.length).fill(true);
    this.camSolid = { sweep: (ox, oy, oz, dx, dy, dz, t) => this.sweep(ox, oy, oz, dx, dy, dz, t) };
  }
  // ------------------------------------------------------------------ the page under one, and where the camera may go
  groundAt(x, z, hint = -1) { const p = this.C.project(x, z, hint); this.gh = p.i; return this.C.W(p.s) + (Math.abs(p.d) > 25.4 ? 60 : 0); }
  floorAt(x, y, z, hint = -1) { const p = this.C.project(x, z, hint); this.gh = p.i; return this.C.W(p.s); }
  waterAt(s) { return this.C.W(s); }
  inside(x, y, z) { const p = this.C.project(x, z, this.camHint === undefined ? -1 : this.camHint); this.camHint = p.i; return y < this.C.W(p.s) + 0.45 || Math.abs(p.d) > 25.8; }

  /** how high over the page it is free of steps, every ten metres */
  buildRoof() {
    const n = Math.ceil((S_END + 300) / 10), R = new Float32Array(n), C = this.C;
    for (const c of this.level.colliders) { if (c.s === undefined || c.kind === 'ground' || c.type === 'goal') continue; const k = Math.floor((c.s + 20) / 10), y = Math.max(c.y, c.by || 0, c.kind === 'wheel' || c.kind === 'page' ? c.ay + c.wr : -99) + (c.hy || 0) + 6.5 - C.W(c.s); for (let i = k - 1; i <= k + 1; i++) if (i >= 0 && i < n) R[i] = Math.max(R[i], y); }
    for (const l of this.level.features.lifts) { const k = Math.floor((C.project(l.x, l.z).s + 20) / 10); for (let i = k - 1; i <= k + 1; i++) R[i] = Math.max(R[i], l.y1 + 5 - C.W(k * 10 - 20)); }
    this.roofAt = (s) => Math.max(8, R[clamp(Math.floor((s + 20) / 10), 0, n - 1)] || 0);
  }

  // ------------------------------------------------------------------ what stands still
  yawAt(s) { const f = this.C.frame(s); return Math.atan2(f.tx, f.tz); }
  buildStretches() {
    const { C, level } = this, S = this.stream = new Stream(this.scene, this.quality, new Paper()), q = this.quality, SIDE = BOOK.SIDE[q] || BOOK.SIDE.medium, self = this;
    const near = { low: 34, medium: 60, high: 104 }[q] || 60, cut = (a, b, len) => { const n = Math.max(1, Math.round((b - a) / len)); return Array.from({ length: n }, (_, k) => [a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n]); };
    const plan = planScene(C, this.roofAt), cols = ZONES.map(() => []), deco = ZONES.map(() => []);
    for (const c of level.colliders) if (c.render !== false && !c.dynamic && c.kind !== 'ground' && c.type !== 'decor') cols[bookZoneAt(c.s)].push(c);
    for (const o of level.decor) deco[bookZoneAt(o.s)].push(o);
    ZONES.forEach((Z, z) => {
      const a0 = z ? Z.s0 : -60, b0 = z + 1 < ZONES.length ? ZONES[z + 1].s0 : S_END + 40;
      // the steps, and what stands about near them
      for (const [a, b] of cut(a0, b0, 52)) {
        const on = (o) => o.s >= a - (a === a0 ? 99 : 0) && o.s < b + (b === b0 ? 99 : 0), cs = cols[z].filter(on), ds = deco[z].filter(on);
        S.add({ a, b, z, mat: this.stepMats[HOW[z]], cast: true, range: 78, near, step: true, make: function* (B, D) {
          let i = 0; const up = (s, y) => B.fold(FOLD.STEP, self.yawAt(s), y, s);
          for (const c of cs) { if (c.type === 'goal' || c.type === 'start') B.fold(); else up(c.s, C.W(c.s)); self.still(B, c, D); if (++i % 3 === 0) yield; }
          for (const o of ds) { up(o.s, o.y); B.base(o.x, o.y, o.z, o.yaw || 0); decorFor(B, o, D); if (++i % 3 === 0) yield; }
          yield; B.fold(); buildExtras(B, level, C, D, a === a0 && !z ? -1e9 : a, b === b0 && z === LAST ? 1e9 : b, up); B.fold().base(0, 0, 0); yield;
        } });
      }
      // the pictures beside the way
      const items = plan.filter((e) => e.z === z);
      for (const [a, b] of cut(z ? Z.s0 : -100, z + 1 < ZONES.length ? b0 : S_END + 150, 64)) {
        const list = items.filter((e) => e.s >= a && e.s < b); if (!list.length) continue;
        S.add({ a, b, z, mat: this.sideMats[HOW[z]], range: SIDE, near: 1e4, side: true, make: function* (B) { B.pencil = z === SKETCH; for (const e of list) { e.make(B, !self.low); yield; } B.pencil = false; } });
      }
    });
  }
  still(B, c, D) {
    B.base(c.x, c.y, c.z, c.yaw || 0);
    const yw = c.shape === 'cyl' ? this.yawOf(c) : 0;
    if (MOVERS.has(c.type)) moverFor(B, c, D, yw); else if (!partsFor(B, c, D, yw)) pieceFor(B, c, D, yw);
  }

  // ------------------------------------------------------------------ what moves
  /** what is made now is folded as its place is (its own frame: turned by yaw, its middle at y) */
  folded(B, c) { B.fold(FOLD.STEP, this.yawAt(c.s) - (c.yaw || 0), Math.max(this.C.W(c.s) - c.y, -c.hy - 3), c.s); }
  buildMoving() {
    const { level } = this, cols = level.colliders, f = level.features, many = new Set(), D = !this.low;
    this.moving = []; this.alike = [];
    const alike = (ids, make, o = {}) => { for (const i of ids) many.add(i); const cs = ids.map((i) => cols[i]), b = this.round(cs); this.alike.push({ cs, make, s: b.s, x: b.x, y: b.y, z: b.z, r: b.r, z0: cs[0].zone, mesh: null, ...o }); };
    // (the planks of a bridge that are alike in one draw)
    for (const b of level.bridges) if (cols[b.ids[0]].dynamic) { const kinds = b.zone === INK || b.zone === APPLE ? 5 : 1; for (let k = 0; k < kinds; k++) { const ids = b.ids.filter((_, i) => i % kinds === k); if (ids.length) alike(ids, (B) => { this.folded(B, cols[ids[0]]); moverFor(B, cols[ids[0]], D); }); } }
    for (const e of f.wheels) for (const i of e.ids) many.add(i);
    for (const e of f.wheels) alike(e.ids, (B) => { this.folded(B, cols[e.ids[0]]); moverFor(B, cols[e.ids[0]], true); }, { wheel: e });
    for (const c of level.dynamic) if (!many.has(c.id) && c.render !== false) this.moving.push(this.one(c, (B) => {
      if (c.type === 'fold') { foldFor(B, c, true); return; }
      this.folded(B, c); const yw = c.shape === 'cyl' && c.kind !== 'spin' ? this.yawOf(c) : 0;
      if (MOVERS.has(c.type) || c.type === 'page') moverFor(B, c, true, yw); else if (!partsFor(B, c, true, yw)) pieceFor(B, c, true, yw);
    }));
    this.pads = f.throws.map((t) => { const c = cols[t.id], m = this.one(c, (B) => { this.folded(B, c); padFor(B, c, true); }); m.pad = true; m.kick = 9; this.moving.push(m); return m; });
    // the pages that turn
    for (const t of f.turns) { const c = cols[t.id], e = this.one(c, (B) => sheetFor(B, t, D)); e.sheet = t; e.was = 0; e.bow = 0; e.x = t.x; e.y = t.y; e.z = t.z; e.r = Math.hypot(t.R, t.w) + 2; this.moving.push(e); }
  }
  matOf(z) { return this.stepMats[HOW[z] || 0]; }
  meshOf(make, mat = this.matNow || this.matStep) { return super.meshOf(make, mat); }
  rimOf(B, zone, R) { this.folded(B, { s: this.rs, yaw: this.yawAt(this.rs), y: 0, hy: 0 }); B.f2 = -R; rimFor(B, zone, R, !this.low); }
  raise(e) {
    this.matNow = this.matOf(e.z0); this.rs = e.s;
    if (e.sheet || e.c && e.c.type === 'fold') {
      e.g = new THREE.Group(); const m = e.mesh = this.meshOf((B) => e.make(B, e.c)); e.g.add(m); const g = m.geometry;
      e.flat = g.attributes.position.array.slice(); e.nor = g.attributes.normal.array.slice(); g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.normal.setUsage(THREE.DynamicDrawUsage);
    } else super.raise(e);
    if (e.c && e.c.type === 'erased') { const r = e.rub = this.meshOf((B) => { B.rim('#ffe4e8').p(0, '#f48aa0', 0.75).at(0, 0.36, 0, 0.3, 0.3).slab(0.9, 0.62, 1.5, 0.12); B.p(L.label, '#ffffff', 0.6).slab(0.92, 0.64, 0.8, 0.03, { f: part(1, 1, 4, 0.03), tf: part(1, 1, 4, 0.03) }); B.at(); }); r.visible = false; e.g.add(r); }
    this.matNow = null;
  }
  pose(e, dt, t) {
    const c = e.c, g = e.g;
    if (e.sheet) { this.bend(e, dt); return; }
    if (c.type === 'fold') { this.accordion(e); return; }
    super.pose(e, dt, t);
    if (e.rub) { // (an eraser goes over it, and it is gone)
      const w = c.solid ? c.warn : 0; e.rub.visible = w > 0; if (w > 0) { e.rub.position.set(Math.sin(t * 17) * c.hx * 0.6, c.hy, Math.sin(t * 5.3) * c.hz * 0.5); g.scale.setScalar(1 - 0.1 * w); }
      if (!c.solid) { g.rotation.x = g.rotation.z = 0; g.position.set(c.x, c.y, c.z); g.scale.setScalar(Math.max(0.001, 1 - e.tumble * 6)); } else if (!w) g.scale.setScalar(1);
    }
  }
  /** the page that turns: its middle stays a little behind its edge */
  bend(e, dt) {
    const f = e.sheet, c = e.c, turn = c.turn || 0, P = e.mesh.geometry.attributes.position, N = e.mesh.geometry.attributes.normal, F = e.flat, Q = e.nor, R = f.R;
    const v = dt > 0 ? clamp((turn - e.was) / dt, -1, 1) : 0; e.was = turn; e.bow += (v * 3.4 - e.bow) * Math.min(1, dt * 6);
    const th = Math.PI - f.a0 - (Math.PI - 2 * f.a0) * turn, cs = Math.cos(th), sn = Math.sin(th), bow = e.bow - (f.big ? 1.3 : 0.85) * cs;
    e.g.position.set(f.x, f.y, f.z); e.g.rotation.y = Math.atan2(f.ux, f.uz); e.g.scale.setScalar(Math.max(0.001, this.pop((e.sheet.big ? c.s : e.s) - 14)));
    const p = P.array, n = N.array;
    for (let i = 0; i < P.count; i++) {
      const x = F[i * 3], y = F[i * 3 + 1], z = F[i * 3 + 2], k = y / R, o = z + bow * Math.sin(Math.PI * k), d = (bow * Math.PI / R) * Math.cos(Math.PI * k), l = Math.hypot(1, d);
      p[i * 3] = -x; p[i * 3 + 1] = y * sn + o * cs; p[i * 3 + 2] = y * cs - o * sn;
      const q = Q[i * 4 + 2] / 127; if (q) { n[i * 4] = 0; n[i * 4 + 1] = 127 * q * (cs - d * sn) / l; n[i * 4 + 2] = 127 * q * (-sn - d * cs) / l; } else n[i * 4] = -Q[i * 4];
    }
    P.needsUpdate = N.needsUpdate = true;
  }
  /** the strip that folds out: ten leaves to and fro */
  accordion(e) {
    const c = e.c, k = c.fall || 0, q = k >= 1 ? 1 : 1 - (1 - k) ** 2 * (1 + 0.0 * k), P = e.mesh.geometry.attributes.position, N = e.mesh.geometry.attributes.normal, F = e.flat, Q = e.nor, l = (c.hz * 2) / FOLDS;
    e.g.position.set(c.tx, c.y + c.hy, c.tz); e.g.rotation.y = c.yaw; e.g.scale.setScalar(Math.max(0.001, this.pop(c.s - 6)));
    if (e.k === q) return; e.k = q;
    const co = lerp(0.07, 1, q), si = Math.sqrt(Math.max(0, 1 - co * co)), p = P.array, n = N.array;
    for (let i = 0; i < P.count; i++) {
      const j = Math.floor(i / 16), f = F[i * 3 + 1] / l - j, z = F[i * 3 + 2], u = j % 2 ? -1 : 1, h = u > 0 ? f : 1 - f;
      p[i * 3] = F[i * 3]; p[i * 3 + 1] = h * l * si + z * co; p[i * 3 + 2] = (j + f) * l * co - z * si * u;
      const s = -Math.sign(Q[i * 4 + 2]); if (s) { n[i * 4] = 0; n[i * 4 + 1] = 127 * s * co; n[i * 4 + 2] = -127 * s * si * u; }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
  /** how far what stands at s has stood up (0..1, a little over as it does) */
  pop(s) { const t = clamp((this.u.open.value.x - s) / OPEN.STEP_W, 0, 1); return t >= 1 ? 1 : 1 - Math.cos(t * 7.5) * Math.exp(-t * 5) * (1 - t); }

  // ------------------------------------------------------------------ the goal: a golden quill in its ink pot
  buildGoal() {
    const g = this.level.goal, top = g.y + g.hy, group = this.goalGroup = new THREE.Group(), o = this.flagOut(g), off = Math.max(0, (g.shape === 'cyl' ? g.r : extentAlong(g, o.x, o.z)) - 1.5), f = this.C.frame(g.s || S_END), x = g.x + f.tx * off, z = g.z + f.tz * off, yaw = Math.atan2(-f.tx, -f.tz);
    group.position.set(x, top, z);
    this.matNow = this.matOf(LAST);
    const m = this.meshOf((B) => {
      B.rim('#ffe9a8').p(...GOLD).lathe([[1.0, 0], [1.06, 0.12], [0.96, 0.2]], 28); B.p(L.marble, '#2a3f9a', 0.08, 0.35).lathe([[0.86, 0.2], [0.98, 0.42], [0.92, 0.86], [0.56, 1.12]], 28, { nu: 3 }); B.p(...GOLD).lathe([[0.56, 1.1], [0.62, 1.22], [0.62, 1.36], [0.5, 1.4]], 28); B.p(0, '#0c1024', 0.1).disc(0.5, 1.36, 24);
      B.rim('#ffe08a', 0.4, 0.4).p(L.gold, '#ffd45a', 0.3, 0.8, 0.35).at(0.42, 3.3, 0, 0, 0, -0.2).cut(QUILL, 0.021, 0.021, 0.07, { t: 1.4 }); B.p(0, '#fff0b0', 0.4, 0.5, 0.6).at(0.42, 3.3, 0.045, 0, 0, -0.2).slab(0.05, 4.0, 0.03, 0); B.at(0.42, 3.3, -0.045, 0, 0, -0.2).slab(0.05, 4.0, 0.03, 0); B.at();
    });
    m.rotation.y = yaw; group.add(m); this.quill = m;
    addSolid(this.level, { shape: 'cyl', r: 1.0, hy: 0.7, x, y: top + 0.7, z, type: 'cairn' });
    const px = f.tx * 0.1 - f.tz * 1.8, pz = f.tz * 0.1 + f.tx * 1.8;
    poleSolid(this.level, x + px, top, z + pz, 7, 0.12);
    const pole = new THREE.Mesh(poleGeometry(undefined, 0, { h: 7, r: 0.08 }), poleMaterial()); pole.castShadow = true; pole.position.set(px, 0, pz); group.add(pole);
    const { mesh: cloth, t } = makeCloth({ w: 2.6, h: 1.7, color: 0xc8202e, gold: true, wind: 1 }); cloth.position.set(px + 0.08, 6.8, pz); cloth.castShadow = true; group.add(cloth);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); beacon.position.set(0, 3.2, 0); beacon.scale.setScalar(7); group.add(beacon);
    group.visible = false; this.scene.add(group); this.matNow = null;
    this.goal = { cloth, sh: { t }, beacon };
  }

  // ------------------------------------------------------------------ ribbons to swing on, paper planes, lost letters
  buildRopes() {
    this.ropes = this.level.ropes.map((r) => { this.matNow = this.matOf(r.zone); const m = this.meshOf((B) => ropeFor(B, r.zone, r.L + 0.4, !this.low, Math.atan2(r.ux, r.uz))); m.frustumCulled = true; m.position.set(r.x, r.y, r.z); this.scene.add(m); return { r, m, o: m, s: r.s, tx: 0, tz: 0, vx: 0, vz: 0, held: false }; });
    this.matNow = null;
  }
  buildZips() {
    const J = BOOK.ZIP.BAR; this.zipHandles = [];
    for (const z of this.level.zips) {
      const C = PAL[z.zone], ink = z.zone === INK; this.matNow = this.matOf(z.zone);
      // the way it flies: a line of dashes that somebody drew in the air
      const line = this.meshOf((B) => { const n = Math.round(z.L / 0.9); B.fold(FOLD.HANG, 0, 0, z.s0 - 20); B.p(0, ink ? '#141414' : '#ffffff', 0.7, 0, ink ? 0 : 0.35); const at = (t) => [z.ax + (z.bx - z.ax) * t, cableY(z, t), z.az + (z.bz - z.az) * t]; for (let k = 0; k < n; k++) { const a = at((k + 0.2) / n), b = at((k + 0.78) / n), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], h = Math.hypot(dx, dz); B.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + PLANE_Y, (a[2] + b[2]) / 2, Math.atan2(dx, dz), -Math.atan2(dy, h)).slab(0.022, 0.018, Math.hypot(h, dy), 0); } B.at(); });
      line.castShadow = false; line.frustumCulled = true; this.freeze([line]); this.scene.add(line);
      const m = this.meshOf((B) => planeFor(B, z.zone, J));
      const g = new THREE.Group(); g.add(m); this.scene.add(g);
      const H = { z, g, o: g, t: 0, back: 0, s: z.s0 }; this.zipHandles.push(H); this.placeHandle(H, 0);
    }
    this.matNow = null;
  }
  placeHandle(H, t) {
    super.placeHandle(H, t); const v = H.last === undefined ? 0 : t - H.last; H.last = t; H.turn = lerp(H.turn || 0, v < 0 ? 1 : 0, 0.2); if (H.turn < 0.002) H.turn = 0;
    const g = H.g, k = clamp(Math.abs(v) * 900, 0, 1); g.rotation.order = 'YXZ'; g.rotation.y += H.turn * Math.PI; g.rotation.x = -Math.atan(cableSlope(H.z, t)) * 0.8 * k * (1 - 2 * H.turn); g.rotation.z = Math.sin(this.time * 2.2) * (0.03 + 0.06 * k) + Math.sin(H.turn * Math.PI) * 0.5; if (t <= 0) g.position.y += Math.sin(this.time * 1.7 + H.s) * 0.03;
  }
  /** a plane that nobody holds is soon back at its deck */
  updateZips(dt) {
    const h = this.holdState; for (const H of this.zipHandles) if (!(h && h.kind === 'zip' && h.o === H.z) && H.t > 0) { H.back = Math.min(H.back, 0.5); if (H.back <= dt) H.t = Math.max(0, H.t - dt * 0.75); }
    super.updateZips(dt);
  }
  /** another language: the book is printed anew, and other letters are lost */
  refreshSigns(lang) {
    if (LANG.bg === (lang !== 'en')) return;
    LANG.bg = lang !== 'en';
    const old = this.tex.value; this.tex.value = bookTexture(this.renderer, this.texSize, !LANG.bg); old.dispose();
    const was = new Set(this.idols.map((d) => d.b.geometry)), tiles = this.idolTiles();
    this.idols.forEach((d, i) => { d.b.geometry = tiles(i); }); for (const g of was) g.dispose();
  }
  idolTiles() {
    const S = secretLetters(LANG.bg ? 'bg' : 'en'), made = new Map();
    const tile = (ch) => { if (!made.has(ch)) made.set(ch, this.meshOf((B) => { const e = 0.5, g = glyphCell(ch); B.rim('#fff0b0', 0.35, 0.3).p(...GOLD).at(0, 0.55, 0).slab(e * 2 + 0.16, e * 2 + 0.16, 0.2, 0.06); for (const a of [0, Math.PI]) { B.p(g.L, '#ffffff', 0.6, 0, 0.3).at(0, 0.55, 0, a).quad([-e, -e, 0.106], [e, -e, 0.106], [e, e, 0.106], [-e, e, 0.106], g.f); } B.at(); }).geometry); return made.get(ch); };
    return (i) => tile(S[i % S.length]);
  }
  buildIdols() {
    const tiles = this.idolTiles();
    this.idols = this.level.idols.map((d, i) => {
      const g = new THREE.Group(); g.position.set(d.x, d.y - 0.35, d.z); g.scale.setScalar(1.2);
      const b = new THREE.Mesh(tiles(i), this.matStep); b.castShadow = true; g.add(b);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffcc55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.8 })); halo.position.y = 0.55; halo.scale.setScalar(2.3); g.add(halo);
      this.scene.add(g);
      return { g, o: g, b, halo, y: d.y - 0.35, ph: i * 1.3, taken: false, s: d.s };
    });
  }

  // ------------------------------------------------------------------ scraps of the page that whirl up where one is lifted
  buildAir() {
    const px = { value: 1 }; this.air = { px };
    const vs = `attribute vec4 seed; uniform float uT, uH, uR, uPx, uOpenK; varying float vA; varying vec4 vS;
void main() { float k = fract(seed.x + uT * 7.0 * (0.6 + 0.7 * seed.w) / uH), a = seed.y * 6.2832 + k * 6.0 + uT * 0.8, r = uR * (0.2 + 0.85 * sqrt(seed.z)); vS = vec4(seed.y, seed.z, uT * (1.5 + 2.5 * seed.w) + seed.x * 9.0, seed.w);
  vec3 p = position + vec3(cos(a) * r, k * uH, sin(a) * r); vA = smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.8, 1.0, k)) * uOpenK;
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 0.42 * vA * (0.6 + seed.w) * uPx / max(0.5, -mv.z); }`;
    const fs = `precision highp sampler2DArray; uniform sampler2DArray uTex; uniform vec3 uC; uniform vec3 uPic; varying float vA; varying vec4 vS;
void main() { vec2 q = gl_PointCoord - 0.5; float c = cos(vS.z * 0.7), s = sin(vS.z * 0.7); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * 1.5; float w = 0.18 + 0.82 * abs(cos(vS.z)); q.x /= w; if (abs(q.x) > 0.5 || abs(q.y) > 0.5) discard;
  vec2 cell = floor(vec2(vS.x, vS.y) * uPic.y); vec3 t = texture(uTex, vec3((cell + clamp(vec2(q.x, -q.y) + 0.5, 0.06, 0.94)) / uPic.y, uPic.x)).rgb * uC * (0.72 + 0.28 * w);
  gl_FragColor = vec4(uPic.z > 0.5 ? t * 1.8 + 0.15 : t, 1.0);
  #include <colorspace_fragment>
}`;
    this.lifts = this.level.features.lifts.map((l) => {
      const n = this.low ? 40 : 84, H = l.y1 - l.y0 + 4, g = new THREE.BufferGeometry(), s = new Float32Array(n * 4), [pic, cells, col, add] = WHIRL[l.zone] || WHIRL[LAST]; for (let i = 0; i < n * 4; i++) s[i] = Math.abs(Math.sin(i * 12.9898 + l.id) * 43758.5453) % 1;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 4)); g.boundingSphere = new THREE.Sphere(new V3(0, H / 2, 0), H / 2 + l.r + 1);
      const k = { value: 1 }, m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { uTex: this.tex, uT: this.uTime, uH: { value: H }, uR: { value: l.r }, uPx: px, uOpenK: k, uC: { value: new THREE.Color(col) }, uPic: { value: new V3(pic, cells, add) } } }));
      m.position.set(l.x, l.y0, l.z); this.freeze([m]); this.scene.add(m);
      return { m, k, s: this.C.project(l.x, l.z).s };
    });
  }
  // ------------------------------------------------------------------ in the comic a checkpoint is heard in letters
  buildShouts() {
    this.shouts = Array.from({ length: 4 }, (_, k) => { const m = this.meshOf((B) => { B.rim('#17131f').p(0, '#17131f', 0.8).at(0, 0, -0.05).cut(starShape(11, 0.72), 0.78, 0.66, 0.04, { t: 1 }); B.p(0, ['#ffd21f', '#ffffff', '#ff2f56', '#fff6c8'][k], 0.8, 0, 0.2).at().cut(starShape(11, 0.72), 0.7, 0.58, 0.05, { t: 1 }); B.p(L.words, '#ffffff', 0.8, 0, 0.2).at(0, 0, 0.04).quad([-0.46, -0.25, 0], [0.46, -0.25, 0], [0.46, 0.25, 0], [-0.46, 0.25, 0], part(k, 2, 2, 0.02)); B.at(); }, this.matStep); m.visible = false; m.castShadow = false; this.scene.add(m); return { m, t: 9 }; });
    this.shoutK = 0; this.shout = null;
  }
  /** a checkpoint is taken: in the comic, one word beside the hero (see bookShout.js) */
  setCheckpointState(active, flash = false) { super.setCheckpointState(active, flash); if (flash && this.shouts && this.level.checkpoints[active]) this.shout = { cp: this.level.checkpoints[active], t: 0 }; }
  updateShouts(dt, f, z, camera) {
    const S = this.shout; if (!S) return;
    if (!S.m) { for (const q of this.shouts) q.m.visible = false; if (z !== COMIC) { this.shout = null; return; } S.m = this.shouts[this.shoutK++ % 4].m; S.side = sideOf(camera, f, { x: S.cp.nx, z: S.cp.nz }); }
    S.t += dt; if (S.t > SHOUT.TIME) { S.m.visible = false; this.shout = null; return; }
    const k = (1 - Math.cos(Math.min(1, S.t * 5) * 7) * Math.exp(-S.t * 14)) * (1 - smooth(SHOUT.TIME - 0.3, SHOUT.TIME, S.t));
    S.m.visible = true; S.m.quaternion.copy(camera.quaternion); S.m.scale.setScalar(Math.max(0.001, shoutAt(camera, f, S.side, Math.min(1.08, k), S.m.position)));
  }

  // ------------------------------------------------------------------ the light: from a small model of a room of paper
  bakeEnvironments() {
    const pm = new THREE.PMREMGenerator(this.renderer), room = (top, wall, floor, lamp, k) => {
      const s = new THREE.Scene(), box = (w, h, d, x, y, z, c, e = 1, side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(e), side })); m.position.set(x, y, z); s.add(m); };
      box(40, 26, 40, 0, 6, 0, wall, 0.75, THREE.BackSide); box(40, 0.2, 40, 0, -6.8, 0, floor, 0.6); box(40, 0.2, 40, 0, 18.8, 0, top, 1.0); box(14, 0.3, 14, -6, 18, 4, lamp, k); box(0.3, 8, 10, 19, 6, -4, lamp, k * 0.4);
      const t = pm.fromScene(s, 0.03, 0.1, 100, { size: 64 }).texture; s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return t;
    };
    const E = { day: room('#dff0ff', '#eef2f0', '#e8e4d4', '#ffffff', 7), warm: room('#ffe9c8', '#f0d8b0', '#e0b888', '#fff0d0', 7), lamp: room('#8a5a34', '#7a5236', '#8a5a34', '#ffd9a0', 9), dark: room('#4a4a90', '#3a2c70', '#4a3a80', '#c8d0ff', 7) };
    pm.dispose();
    this.envs = this.keys.map((k) => (k.z === DESK ? E.lamp : k.z === APPLE || k.z === LAST ? E.warm : k.z === SPACE ? E.dark : E.day));
    this.envIndex = -1;
  }
  apply(s, camera) {
    Object.getPrototypeOf(MarketWorld.prototype).apply.call(this, s, camera);
    this.hemi.intensity = 0.5; this.hemi.color.copy(s.sunC); this.hemi.groundColor.copy(s.fogC);
  }

  // ------------------------------------------------------------------ per frame
  /** how far the pages are open: well ahead of the hero, never behind where he can be in a moment */
  openPages(dt, s) {
    const o = this.u.open.value, jump = this.sHero === undefined || Math.abs(s - this.sHero) > 45, ahead = Math.max(s, Math.min(s + 60, this.crowdS || -1e9)); this.sHero = s;
    if (jump) { o.x = s + 31; o.y = s + 70; } else { o.x += clamp(ahead + OPEN.STEP - o.x, -70 * dt, 30 * dt); o.y += clamp(ahead + OPEN.SIDE - o.y, -90 * dt, 46 * dt); }
    o.x = Math.max(o.x, s + 29); o.y = Math.max(o.y, s + 62);
  }
  updateExtras(dt, camera, focus) {
    const f = focus || camera.position, cam = camera.position, C = this.C, D = this.drawDist();
    this.uTime.value = this.time;
    const h = C.project(f.x, f.z, this.fhint === undefined ? -1 : this.fhint); this.fhint = h.i; this.openPages(dt, h.s);
    this.u.hero.value.set(f.x, f.y + 1, f.z);
    const p = C.project(cam.x, cam.z, this.chint === undefined ? -1 : this.chint); this.chint = p.i;
    const s = p.s, jump = this.sCam === undefined || Math.abs(s - this.sCam) > 45, z = this.zone = bookZoneAt(s); this.sCam = s;
    camera.updateMatrixWorld(); this.frus.setFromProjectionMatrix(tM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.stream.update(s, jump ? 76 : 0);
    for (const e of this.stream.list) if (e.mesh) e.mesh.visible = true;
    if (this.stream.fresh) { this.stream.fresh = false; this.sunShadow.age = 1e6; }
    for (const e of this.pages) e.m.visible = s > e.a - 340 && s < e.b + 90;
    this.goalGroup.visible = s > S_END - 340;
    this.left = jump ? 99 : 1;
    this.updateMoving(dt, s);
    const H = this.renderer.domElement.height; this.air.px.value = H * 0.5 * camera.projectionMatrix.elements[5]; this.u.dot.value = Math.max(3, H / 190);
    for (const l of this.lifts) { l.k.value = this.pop(l.s); l.m.visible = Math.abs(l.s - s) < D && l.k.value > 0.02; }
    this.updateRopes(dt);
    this.updateZips(dt);
    this.updateIdols(f);
    // what hangs or stands by itself comes with the page it belongs to
    const show = (o, at, k = 1) => { const q = this.pop(at); if (q <= 0.01) o.visible = false; else if (o.visible) o.scale.setScalar(q * k); };
    for (const r of this.ropes) show(r.m, r.s); for (const q of this.zipHandles) show(q.g, q.s - 4); for (const d of this.idols) if (!d.taken) show(d.g, d.s, 1.2); for (const q of this.flags) show(q.g, q.s);
    this.updateSplashes(dt);
    this.updateShouts(dt, f, bookZoneAt(h.s), camera);
    this.birds.visible = z !== DESK && z !== SPACE;
    if (this.birds.visible) { const fw = C.frame(s + 90), y = C.W(s) + 36; this.updateBirds([{ r: 46, y, w: 0.09, a0: 0, cx: fw.x, cz: fw.z }, { r: 70, y: y + 12, w: -0.06, a0: 2, cx: fw.x + 20, cz: fw.z - 30 }]); }
  }
}
void SEA; void shape; void RIMC;
