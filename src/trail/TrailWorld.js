// THE LONG WAYS: the world of a map that is laid by trailLevel.js and lit by
// its own lamps (the Night Fair, the Space Station). What a map looks like it
// says in its kit, K; here is what all of them share:
//   the way is cut into stretches, built a little each frame before the hero
//     gets there and thrown away behind him (class Stream), each one mesh and
//     one cloud of halos round its lamps;
//   what moves is a mesh of its own (cars on their track, boats on their long
//     arms, discs with what stands on them, wheels), and so are the great
//     things beside the way that turn;
//   what shines wakes up as the hero comes (trailMesh.js).
// It stands on the machinery of the supermarket (market/MarketWorld.js).
import * as THREE from 'three';
import { glowTexture } from '../real/RealWorld.js';
import { DrawCull } from '../real/platforms.js';
import { MarketWorld, Stream, MOVERS } from '../market/MarketWorld.js';
import { cableY } from '../jungle/jungleHolds.js';
import { trailMaterial, haloMaterial, Kit } from './trailMesh.js';

const V3 = THREE.Vector3, tM = new THREE.Matrix4();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const KINDS = new Set([...MOVERS, 'page', 'ship', 'disc', 'car', 'fold']);

class TrailStream extends Stream {
  finish(j) { super.finish(j); const m = j.e.mesh, h = m && this.B.halos(); if (h) { h.matrixAutoUpdate = false; m.add(h); } }
}

export class TrailWorld extends MarketWorld {
  constructor(scene, level, renderer, o = {}) { new.target.prototype.K.LANG.bg = o.lang !== 'en'; super(scene, level, renderer, o); }
  skyKeys() { return this.K.KEYS; }
  textureNames() { return ['wood']; }
  drawDist() { return this.K.DRAW[this.quality] || this.K.DRAW.medium; }

  buildSky() {
    this.uTime = { value: 0 };
    this.texSize = this.quality === 'low' ? 256 : this.quality === 'high' ? 512 : 384; this.tex = { value: this.K.texture(this.renderer, this.texSize, !this.K.LANG.bg) };
    this.dome = this.K.sky(this.tex, this.quality === 'low');
    this.sky = this.dome.mesh; this.scene.add(this.sky);
    this.sunDir = new V3();
  }
  setSkyUniforms(u, s) {
    this.sunDir.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - s.elev), THREE.MathUtils.degToRad(s.azim));
    u.uSunC.value.copy(s.sunC); u.uFogColor.value.copy(s.fogC); u.uFogMix.value = 1;
    this.dome.place(this.hs, this);
  }

  build() {
    const { scene, level, K } = this;
    this.C = level.course;
    this.low = this.quality === 'low';
    this.glow = glowTexture();
    this.farList = []; this.holdState = null; this.trunks = []; this.monkeys = []; this.deco = []; this.dyn = [];
    this.u = { tex: this.tex, time: this.uTime, hero: { value: new V3() }, wake: { value: new V3(...K.WAKE) }, px: { value: 400 }, far: { value: K.HALO_FAR || 0.004 } };
    this.matStep = trailMaterial(this.u, { rim: true, lite: this.low, fx: K.fx, key: K.map });
    this.matSide = trailMaterial(this.u, { lite: this.low, fx: K.fx, key: K.map });
    this.halo = haloMaterial(this.u, { most: this.low ? 120 : 200 });
    this.B = new Kit(); this.B.halo = this.halo;
    this.buildRoof();
    this.scenePlan = K.plan(this.C, this.roofAt, this);
    this.grounds = K.ground(this.C, this).map((e) => { if (!e.m) e.m = new THREE.Mesh(e.geo, e.mat); e.m.receiveShadow = !e.noShade; this.freeze([e.m]); scene.add(e.m); return e; });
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
    this.birds.visible = false;
    this.buildMore();
    this.frus = new THREE.Frustum(); this.seen = new Array(K.ZONES.length).fill(true);
    this.camSolid = { sweep: (ox, oy, oz, dx, dy, dz, t) => this.sweep(ox, oy, oz, dx, dy, dz, t) };
  }
  buildMore() {}

  // ------------------------------------------------------------------ the ground under one, and where the camera may go
  groundAt(x, z, hint = -1) { const p = this.C.project(x, z, hint); this.gh = p.i; return this.C.W(p.s) + (Math.abs(p.d) > this.C.halfW(p.s) + 0.4 ? 60 : 0); }
  floorAt(x, y, z, hint = -1) { const p = this.C.project(x, z, hint); this.gh = p.i; return this.C.W(p.s); }
  waterAt(s) { return this.C.W(s); }
  inside(x, y, z) { const p = this.C.project(x, z, this.camHint === undefined ? -1 : this.camHint); this.camHint = p.i; return y < this.C.W(p.s) + 0.45 || Math.abs(p.d) > this.C.halfW(p.s) + 0.8; }

  /** how high over the ground it is free of steps, every ten metres */
  buildRoof() {
    const C = this.C, E = this.K.S_END, n = Math.ceil((E + 300) / 10), R = new Float32Array(n);
    for (const c of this.level.colliders) { if (c.s === undefined || c.kind === 'ground') continue; const k = Math.floor((c.s + 20) / 10), y = Math.max(c.y, c.by || 0, c.kind === 'wheel' || c.kind === 'page' ? c.ay + c.wr : -99, c.track ? c.track.y1 : -99) + (c.hy || 0) + 6.5 - C.W(c.s), w = c.track ? 5 : c.kind === 'wheel' || c.kind === 'page' ? 2 : 1; for (let i = k - w; i <= k + w; i++) if (i >= 0 && i < n) R[i] = Math.max(R[i], y); }
    for (const l of this.level.features.lifts) { const k = Math.floor((C.project(l.x, l.z).s + 20) / 10); for (let i = k - 1; i <= k + 1; i++) R[i] = Math.max(R[i], l.y1 + 5 - C.W(k * 10 - 20)); }
    this.roofAt = (s) => Math.max(8, R[clamp(Math.floor((s + 20) / 10), 0, n - 1)] || 0);
  }

  // ------------------------------------------------------------------ what stands still
  buildStretches() {
    const { C, level, K } = this, Z = K.ZONES, E = K.S_END, S = this.stream = new TrailStream(this.scene, this.quality, new Kit()), q = this.quality, SIDE = K.SIDE[q] || K.SIDE.medium, self = this; S.B.halo = this.halo;
    const near = { low: 34, medium: 58, high: 104 }[q] || 58, nearSide = { low: 60, medium: 92, high: 135 }[q] || 92, cut = (a, b, len) => { const n = Math.max(1, Math.round((b - a) / len)); return Array.from({ length: n }, (_, k) => [a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n]); };
    const cols = Z.map(() => []), deco = Z.map(() => []), last = Z.length - 1;
    for (const c of level.colliders) if (c.render !== false && !c.dynamic && c.kind !== 'ground' && c.type !== 'decor') cols[K.zoneAt(c.s)].push(c);
    for (const o of level.decor) deco[K.zoneAt(o.s)].push(o);
    Z.forEach((zone, z) => {
      const a0 = z ? zone.s0 : -60, b0 = z < last ? Z[z + 1].s0 : E + 40;
      // the steps, and what stands about near them
      for (const [a, b] of cut(a0, b0, 52)) {
        const on = (o) => o.s >= a - (a === a0 ? 99 : 0) && o.s < b + (b === b0 ? 99 : 0), cs = cols[z].filter(on), ds = deco[z].filter(on);
        S.add({ a, b, z, mat: this.matStep, cast: true, range: this.drawDist(), near, step: true, make: function* (B, D) {
          let i = 0; B.coarse = !D;
          for (const c of cs) { self.still(B, c, D); if (++i % 3 === 0) yield; }
          for (const o of ds) { B.base(o.x, o.y, o.z, (o.yaw || 0) + (K.FACE || 0)); K.decorFor(B, o, D); if (++i % 3 === 0) yield; }
          yield; K.extras(B, level, C, D, a === a0 && !z ? -1e9 : a, b === b0 && z === last ? 1e9 : b, self); B.base(0, 0, 0); yield;
        } });
      }
      // what stands beside the way
      const items = this.scenePlan.items.filter((e) => e.z === z), over = z === last ? E + 200 : b0;
      for (const [a, b] of cut(z ? zone.s0 : -160, over, 60)) {
        for (const left of [true, false]) { // (the two sides apart: smaller pieces, and what the camera looks away from is not drawn)
        const list = items.filter((e) => e.s >= a && e.s < b && (e.d < 0) === left); if (!list.length) continue;
        S.add({ a, b, z, mat: this.matSide, range: SIDE, near: nearSide, side: true, lit: true, make: function* (B, D) { B.coarse = !D || self.low; for (const e of list) { B.base(e.x, e.y, e.zz, e.yaw); B.shade(1).rim('#ffffff'); e.make(B, D && !self.low); yield; } } });
        }
      }
    });
  }
  still(B, c, D) {
    B.base(c.x, c.y, c.z, c.yaw || 0);
    const yw = c.shape === 'cyl' ? this.yawOf(c) : 0, K = this.K;
    if (KINDS.has(c.type)) K.moverFor(B, c, D, yw); else if (!K.partsFor(B, c, D, yw)) K.pieceFor(B, c, D, yw);
  }

  // ------------------------------------------------------------------ what moves
  buildMoving() {
    const { level, K } = this, cols = level.colliders, f = level.features, many = new Set(), D = !this.low;
    this.moving = []; this.alike = [];
    const alike = (ids, make, o = {}) => { for (const i of ids) many.add(i); const cs = ids.map((i) => cols[i]), b = this.round(cs); this.alike.push({ cs, make, s: b.s, x: b.x, y: b.y, z: b.z, r: b.r, z0: cs[0].zone, mesh: null, ...o }); };
    for (const b of level.bridges) if (cols[b.ids[0]].dynamic) { const kinds = K.PLANKS || 2; for (let k = 0; k < kinds; k++) { const ids = b.ids.filter((_, i) => i % kinds === k); if (ids.length) alike(ids, (B) => K.moverFor(B, cols[ids[0]], D)); } }
    for (const e of f.wheels) alike(e.ids, (B) => K.moverFor(B, cols[e.ids[0]], true, 0, e), { wheel: e, far: e.great });
    // what swings on an arm: the deck stays level, the arm turns
    for (const t of f.turns) { const c = cols[t.id], e = this.one(c, (B) => K.moverFor(B, c, true)); e.sheet = t; e.r = t.R + 5; e.x = t.x; e.y = t.y; e.z = t.z; many.add(c.id); this.moving.push(e); }
    for (const c of level.dynamic) if (!many.has(c.id) && c.render !== false) {
      const e = this.one(c, (B) => { const yw = c.shape === 'cyl' && c.kind !== 'spin' ? this.yawOf(c) : 0; if (KINDS.has(c.type)) K.moverFor(B, c, true, yw); else if (!K.partsFor(B, c, true, yw)) K.pieceFor(B, c, true, yw); });
      if (c.track) { const R = c.track; e.x = R.x; e.y = (R.y0 + R.y1) / 2; e.z = R.z; e.r = R.r + 3; e.s = this.C.project(R.x, R.z).s; }
      if (c.kind === 'orbit') e.r += c.or;
      this.moving.push(e);
    }
    this.pads = f.throws.map((t) => { const c = cols[t.id], m = this.one(c, (B) => K.padFor(B, c, true)); m.pad = true; m.kick = 9; this.moving.push(m); return m; });
    // the great things beside the way that turn
    for (const q of this.scenePlan.rides) this.moving.push({ side: q, make: q.make, s: q.s, x: q.x, y: q.y + (q.up || 0), z: q.zz, r: q.r, z0: q.z, mesh: null });
  }
  meshOf(make, mat = this.matStep) { const B = this.B; B.reset(); make(B); const m = new THREE.Mesh(B.geometry(), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (this.sharing) { if (B.lamps.length) this.sharing.push({ m, L: B.lamps }); return m; } const h = B.halos(); if (h) { h.frustumCulled = false; m.add(h); } return m; }
  near(e, s, R, frus) { const D = e.side ? this.sideDist * (e.side.far ? 1.4 : 1) : e.far ? 420 : R, ok = super.near(e, s, D, frus); if (!e.g) e.lamps = null; return ok; }
  raise(e) { this.sharing = []; this.build1(e); e.lamps = this.sharing.filter(({ m }) => { let o = m; while (o.parent) o = o.parent; return o === e.g; }); this.sharing = null; }
  /** the lamps of all that moves: one draw for the lot, laid anew every frame */
  shareLamps() {
    let n = 0; for (const e of this.moving) if (e.g && e.g.visible && e.lamps) for (const q of e.lamps) n += q.L.length;
    if (!this.lampsM || this.lampsM.max < n) {
      const max = Math.max(1024, Math.ceil(n * 1.5)), g = new THREE.BufferGeometry(), A = (k, a, z) => { const b = new THREE.BufferAttribute(a, z, k === 'aC'); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); };
      A('position', new Float32Array(max * 3), 3); A('aC', new Uint8Array(max * 4), 4); A('aS', new Float32Array(max), 1);
      if (this.lampsM) { this.scene.remove(this.lampsM.p); this.lampsM.p.geometry.dispose(); }
      const p = new THREE.Points(g, this.halo); p.frustumCulled = false; p.renderOrder = 5; p.matrixAutoUpdate = false; this.scene.add(p); this.lampsM = { p, max };
    }
    const g = this.lampsM.p.geometry, { position: a, aC: c, aS: z } = g.attributes, P = a.array, C = c.array, S = z.array; let i = 0;
    for (const e of this.moving) {
      if (!e.g || !e.g.visible || !e.lamps || !e.lamps.length) continue;
      e.g.updateMatrixWorld();
      for (const { m, L } of e.lamps) {
        let o = m; while (o !== e.g && o.visible) o = o.parent; if (!o.visible) continue;
        const M = m.matrixWorld.elements;
        for (const l of L) { const x = l[0], y = l[1], w = l[2]; P[i * 3] = M[0] * x + M[4] * y + M[8] * w + M[12]; P[i * 3 + 1] = M[1] * x + M[5] * y + M[9] * w + M[13]; P[i * 3 + 2] = M[2] * x + M[6] * y + M[10] * w + M[14]; C[i * 4] = l[3]; C[i * 4 + 1] = l[4]; C[i * 4 + 2] = l[5]; C[i * 4 + 3] = l[6]; S[i++] = l[7]; }
      }
    }
    g.setDrawRange(0, i); this.lampsM.p.visible = i > 0;
    if (i) for (const b of [a, c, z]) { b.clearUpdateRanges(); b.addUpdateRange(0, i * b.itemSize); b.needsUpdate = true; }
  }
  build1(e) {
    const K = this.K;
    if (e.side) { // (some of them of two parts: what stands and what turns)
      const q = e.side, g = e.g = new THREE.Group(); g.position.set(q.x, q.y, q.zz); g.rotation.y = q.yaw || 0; e.turns = q.parts.map((p) => { const m = this.meshOf((B) => { B.shade(1).rim('#ffffff'); p.make(B, !this.low); }, this.matSide); m.castShadow = false; const h = new THREE.Group(); h.position.set(...(p.at || [0, 0, 0])); h.add(m); g.add(h); return { h, p }; }); return;
    }
    if (e.sheet) {
      const t = e.sheet, g = e.g = new THREE.Group(), d = e.deck = new THREE.Group(), a = e.arm = new THREE.Group(); d.add(this.meshOf((B) => e.make(B, e.c))); a.add(this.meshOf((B) => K.armFor(B, t, e.c, !this.low))); a.rotation.order = 'YXZ'; a.position.set(t.x, t.y + (t.under ? K.MAST : 0), t.z); a.rotation.y = Math.atan2(t.ux, t.uz); g.add(d, a); return;
    }
    const c = e.c;
    if (c && c.kind === 'blink') { // (its frame stays: one sees where it will be again)
      const g = e.g = new THREE.Group(), m = e.mesh = this.meshOf((B) => e.make(B, c)); e.ghost = this.meshOf((B) => K.ghostFor(B, c)); e.ghost.castShadow = false; g.add(m, e.ghost); e.k = 1; return;
    }
    super.raise(e);
    if (e.wheel) { const w = e.wheel; for (const x of [e.rim]) x.castShadow = !w.great; e.rim.position.y = -0.2; }   // (its axles run under what one stands on)
    if (c && c.track) { e.bogie = this.meshOf((B) => K.bogieFor(B, c, !this.low)); e.g.add(e.bogie); }
    if (c && c.kind === 'topple') e.mesh.position.set(0, c.hy, c.hz);
  }
  rimOf(B, zone, R) { const e = this.alike.find((q) => q.wheel && q.wheel.R === R && q.z0 === zone); this.K.rimFor(B, e.wheel, !this.low); }
  pose(e, dt, t) {
    const c = e.c, g = e.g;
    if (e.side) { for (const { h, p } of e.turns) p.turn && p.turn(h, t, e.side); return; }
    if (e.sheet) {
      const f = e.sheet, k = (c.x - f.x) * f.ux + (c.z - f.z) * f.uz; e.deck.position.set(c.x, c.y, c.z); e.deck.rotation.y = c.yaw;
      e.arm.rotation.x = Math.atan2(k, c.y - f.y); return;      // (the arm is made upright, from its axle to the deck)
    }
    if (c.kind === 'blink') {
      g.position.set(c.x, c.y, c.z); g.rotation.y = c.yaw; const w = c.solid ? c.warn : 0; e.k += ((c.solid ? 1 : 0) - e.k) * Math.min(1, dt * 14);
      const k = Math.max(0.001, e.k); e.mesh.scale.set(k, Math.max(0.001, k * k), k); e.mesh.visible = e.k > 0.03 && !(w && Math.sin(t * 34) > 0.35); return;
    }
    super.pose(e, dt, t);
    if (e.bogie) { const R = c.track, i = Math.floor((c.at || 0) / R.ds), n = R.n, a = ((i + n - 2) % n) * 3, b = ((i + 3) % n) * 3, P = R.P; e.bogie.rotation.x = -Math.atan2(P[b + 1] - P[a + 1], Math.hypot(P[b] - P[a], P[b + 2] - P[a + 2])); }
    if (c.kind === 'mover' && c.roll && c.type !== 'ferry') { g.rotation.x *= 0.5; g.rotation.z *= 0.5; }
  }

  // ------------------------------------------------------------------ what one swings on and glides with
  buildRopes() {
    this.ropes = this.level.ropes.map((r) => { const m = this.meshOf((B) => this.K.ropeFor(B, r.zone, r.L + 0.4, !this.low)); m.frustumCulled = true; m.position.set(r.x, r.y, r.z); this.scene.add(m); return { r, m, o: m, s: r.s, tx: 0, tz: 0, vx: 0, vz: 0, held: false }; });
  }
  buildZips() {
    this.zipHandles = [];
    for (const z of this.level.zips) {
      const up = z.by > z.ay + 1;
      const line = this.meshOf((B) => this.K.cableFor(B, z, (t) => [z.ax + (z.bx - z.ax) * t, cableY(z, t), z.az + (z.bz - z.az) * t], !this.low)); line.castShadow = false; line.frustumCulled = true; this.freeze([line]); this.scene.add(line);
      const g = new THREE.Group(); g.add(this.meshOf((B) => this.K.handleFor(B, z, up, this.K.BAR, !this.low))); this.scene.add(g);
      const H = { z, g, o: g, t: 0, back: 0, s: z.s0 }; this.zipHandles.push(H); this.placeHandle(H, 0);
    }
  }
  placeHandle(H, t) { super.placeHandle(H, t); H.g.rotation.z = Math.sin(this.time * 2.2 + H.s) * 0.04; }
  buildIdols() {
    const made = [], n = this.K.IDOLS || 1; for (let k = 0; k < n; k++) made.push(this.meshOf((B) => this.K.idolFor(B, k)));
    this.idols = this.level.idols.map((d, i) => {
      const g = new THREE.Group(); g.position.set(d.x, d.y - 0.35, d.z); g.scale.setScalar(1.2);
      const b = new THREE.Mesh(made[i % n].geometry, this.matStep); b.castShadow = true; g.add(b);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: this.K.IDOL_C, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.8 })); halo.position.y = 0.55; halo.scale.setScalar(2.3); g.add(halo);
      this.scene.add(g);
      return { g, o: g, b, halo, y: d.y - 0.35, ph: i * 1.3, taken: false, s: d.s };
    });
  }
  /** another language: the pictures are painted anew */
  refreshSigns(lang) {
    const L = this.K.LANG; if (L.bg === (lang !== 'en')) return;
    L.bg = lang !== 'en'; const old = this.tex.value; this.tex.value = this.K.texture(this.renderer, this.texSize, !L.bg); old.dispose();
  }

  // ------------------------------------------------------------------ what whirls up where one is lifted
  buildAir() {
    const px = this.u.px; this.air = { px };
    const vs = `attribute vec4 seed; uniform float uT, uH, uR, uPx; varying float vA; varying vec4 vS;
void main() { float k = fract(seed.x + uT * 7.0 * (0.6 + 0.7 * seed.w) / uH), a = seed.y * 6.2832 + k * 6.0 + uT * 0.8, r = uR * (0.2 + 0.85 * sqrt(seed.z)); vS = vec4(seed.y, seed.z, uT * (1.5 + 2.5 * seed.w) + seed.x * 9.0, seed.w);
  vec3 p = position + vec3(cos(a) * r, k * uH, sin(a) * r); vA = smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.8, 1.0, k));
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 0.42 * vA * (0.6 + seed.w) * uPx / max(0.5, -mv.z); }`;
    const fs = `precision highp sampler2DArray; uniform sampler2DArray uTex; uniform vec3 uC; uniform vec4 uPic; varying float vA; varying vec4 vS;
void main() { vec2 q = gl_PointCoord - 0.5; float c = cos(vS.z * 0.7), s = sin(vS.z * 0.7); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * 1.5; float w = 0.18 + 0.82 * abs(cos(vS.z)); if (uPic.w < 0.5) q.x /= w; if (uPic.w > 0.5 ? length(q) > 0.5 : max(abs(q.x), abs(q.y)) > 0.5) discard;
  vec2 cell = floor(vec2(vS.x, vS.y) * uPic.y); vec3 t = texture(uTex, vec3((cell + clamp(vec2(q.x, -q.y) + 0.5, 0.06, 0.94)) / uPic.y, uPic.x)).rgb * uC * (0.72 + 0.28 * w); if (uPic.w > 0.5) { float r = length(q) * 2.0; t = uC * (0.25 + 1.2 * smoothstep(0.6, 0.95, r) + 1.6 * (1.0 - smoothstep(0.0, 0.25, length(q - vec2(-0.16, 0.16))))); }
  gl_FragColor = vec4(t * uPic.z, 1.0);
  #include <colorspace_fragment>
}`;
    this.lifts = this.level.features.lifts.map((l) => {
      const n = this.low ? 40 : 84, H = l.y1 - l.y0 + 4, g = new THREE.BufferGeometry(), s = new Float32Array(n * 4), [pic, cells, col, bright, round] = this.K.WHIRL(l.zone); for (let i = 0; i < n * 4; i++) s[i] = Math.abs(Math.sin(i * 12.9898 + l.id) * 43758.5453) % 1;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 4)); g.boundingSphere = new THREE.Sphere(new V3(0, H / 2, 0), H / 2 + l.r + 1);
      const m = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { uTex: this.tex, uT: this.uTime, uH: { value: H }, uR: { value: l.r }, uPx: px, uC: { value: new THREE.Color(col) }, uPic: { value: new THREE.Vector4(pic, cells, bright, round || 0) } } }));
      m.position.set(l.x, l.y0, l.z); this.freeze([m]); this.scene.add(m);
      return { m, s: this.C.project(l.x, l.z).s };
    });
  }

  // ------------------------------------------------------------------ the light
  /** the surroundings a place is mirrored in: a small model, a room with lamps */
  bakeEnvironments() {
    const pm = new THREE.PMREMGenerator(this.renderer), made = new Map();
    this.envs = this.keys.map((k) => {
      const key = this.K.envKey(k.z); if (!made.has(key)) { const s = this.K.envScene(key), t = pm.fromScene(s, 0.02, 0.1, 200, { size: this.low ? 64 : 128 }).texture; s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); made.set(key, t); }
      return made.get(key);
    });
    pm.dispose(); this.envIndex = -1;
  }
  apply(s, camera) {
    Object.getPrototypeOf(MarketWorld.prototype).apply.call(this, s, camera);
    this.hemi.intensity = s.hemi === undefined ? 0.5 : s.hemi; this.K.hemi(this.hemi, s);
  }

  // ------------------------------------------------------------------ per frame
  updateExtras(dt, camera, focus) {
    const f = focus || camera.position, cam = camera.position, { C, K } = this, D = this.drawDist(), E = K.S_END;
    this.uTime.value = this.time;
    const h = C.project(f.x, f.z, this.fhint === undefined ? -1 : this.fhint); this.fhint = h.i; this.sHero = h.s;
    this.u.hero.value.set(f.x, f.y + 1, f.z);
    const p = C.project(cam.x, cam.z, this.chint === undefined ? -1 : this.chint); this.chint = p.i;
    const s = p.s, jump = this.sCam === undefined || Math.abs(s - this.sCam) > 45; this.zone = K.zoneAt(s); this.sCam = s;
    camera.updateMatrixWorld(); this.frus.setFromProjectionMatrix(tM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.see(s, cam);
    this.stream.update(s, jump ? 110 : 0);
    for (const e of this.stream.list) if (e.mesh) e.mesh.visible = this.seen[e.z];
    if (this.stream.fresh) { this.stream.fresh = false; this.sunShadow.age = 1e6; }
    for (const e of this.grounds) e.m.visible = s > e.a - (e.far || 360) && s < e.b + (e.far || 360) && (this.seen[e.z] || !!this.seen[e.z2]);
    this.goalGroup.visible = s > E - 420;
    this.left = jump ? 99 : 1; this.sideDist = { low: 170, medium: 240, high: 320 }[this.quality] || 240;
    this.updateMoving(dt, s);
    this.u.px.value = this.renderer.domElement.height * 0.5 * camera.projectionMatrix.elements[5];
    for (const l of this.lifts) l.m.visible = Math.abs(l.s - s) < D;
    this.updateRopes(dt);
    this.updateZips(dt);
    this.updateIdols(f);
    this.updateSplashes(dt);
    this.updateMore(dt, s, camera, f);
    this.shareLamps();
  }
  see() { this.seen.fill(true); }
  updateMore() {}
}
