// The menu's world: the maps as little islands in the sky, the player's hero on
// the chosen one, steps in the air between them; and the heroes' stage, where
// all of them stand on steps up both sides and the chosen one in the middle.
// It has a scene of its own, drawn by the game's renderer; while it is open the
// map behind it is not drawn at all.
import * as THREE from 'three';
import { PlayerView } from '../playerView.js';
import { wearHat, wearBack, wearOutfit, keepHat, gliderAnchor, landing, Sparkles } from '../cosmetics.js';
import { EffectsView } from '../powerups.js';
import { Pet } from '../looks/pets.js';
import { Kit, M, flat, put, group, cyl, rock } from './kit.js';
import { ORDER, STAND, buildIsland } from './islands.js';
import { islandMaterial, makeSky, cloudMaterial, Clouds, drawMenu } from './air.js';
import { Steps, TOPS, TOP } from './steps.js';
import { HeroPics, cutOut, CELL, FOOT, LIST } from './heroPics.js';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (t) => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
const N = ORDER.length, mod = (i, n) => ((i % n) + n) % n;
const SUN = [-11, 17, 13], SKY = [[0, '#0b74dc'], [0.4, '#3cb0f4'], [0.74, '#a6e4fb'], [1, '#ecfbff']], HAZE = '#aee4fa';

// ------------------------------------------------------------ where the islands are
// The islands stand in a ring that goes round behind the chosen one: x, y, z, size
// for the chosen one (0), the next ones (1..), the ones before it (-1..).
const WIDE = { 0: [0, 0, 0, 1.12], 1: [9.3, 0.9, -3.4, 1], 2: [17.6, 2.0, -12.5, 1.06], 3: [14.2, 4.5, -25, 1.2], 4: [3.4, 6.7, -36, 1.25], 5: [-7.5, 8.6, -46, 1.3], 6: [-17, 10, -56, 1.3], 7: [-27, 10.4, -61, 1.3], '-6': [-37, 9.4, -57, 1.3], '-5': [-42, 7.2, -48, 1.3], '-4': [-37.5, 4.8, -38, 1.3], '-3': [-28, 2.2, -26, 1.2], '-2': [-18.6, 0, -11.5, 1.05], '-1': [-9.4, -0.9, -0.6, 0.92] };
const TALL = { 0: [0, 0, 0, 1.08], 1: [5.2, 4.6, -9.5, 1], 2: [6.4, 9.0, -22, 1.05], 3: [0.6, 13.4, -34, 1.2], 4: [-6.4, 17.5, -46, 1.25], 5: [-3, 22.5, -58, 1.3], 6: [6, 26.5, -68, 1.3], 7: [15, 28, -74, 1.3], '-6': [22, 25, -70, 1.3], '-5': [23, 18, -58, 1.3], '-4': [16, 9, -44, 1.25], '-3': [3, 3, -34, 1.2], '-2': [-8.4, 1.4, -20, 1.05], '-1': [-6.2, 1.8, -7.6, 1] };
const table = (T) => { const P = []; for (let i = 0; i < N; i++) P.push(T[i <= 7 ? i : i - N]); return P; };
const RING = { wide: table(WIDE), tall: table(TALL) };
/** the place on the ring, d islands from the chosen one (any number): out[0..3] = x, y, z, size */
function slot(P, d, out) {
  const i = Math.floor(d), t = d - i, a = P[mod(i - 1, N)], b = P[mod(i, N)], c = P[mod(i + 1, N)], e = P[mod(i + 2, N)];
  for (let k = 0; k < 4; k++) out[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t * t * t);
  return out;
}
const HOPS = 5;          // from an island to the next: four steps, then the island
const SEEN = 5.4;        // farther round the ring than this nothing is drawn

const _v = new THREE.Vector3(), _a = [0, 0, 0, 0], _b = [0, 0, 0, 0], _E = new THREE.Vector3(), _A = new THREE.Vector3(), _o = new THREE.Object3D(), _B = new THREE.Box3();

/** a hero in the menu, on a group of its own size */
export class Member {
  constructor(parent, id, look, shadows, lite) {
    this.id = id;
    this.space = new THREE.Group(); parent.add(this.space);
    this.view = new PlayerView(this.space, { lights: false, blob: true, hero: id });
    this.view.showGuide = false; this.view.guide.visible = this.view.targetRing.visible = false;
    this.shadows = shadows; this.lite = lite;
    this.s = { x: 0, y: 0, z: 0, facing: 0, vx: 0, vy: 0, vz: 0, grounded: true, hang: null, hangK: 0, glide: false };
    this.t = (id.charCodeAt(0) * 7 + id.length * 3) % 10;
    this.dress(look);
  }
  /** how tall it stands (the animals: to the top of the ears) */
  get high() { return this.view.rig.frameH || 1.75; }
  get quad() { return !!this.view.rig.quad; }
  get top() { return this.quad ? 0.62 : 1.75; }
  dress(look) {
    const v = this.view, key = [look.outfit, look.hat, look.back].join();
    if (key === this.key) return;
    this.key = key;
    wearOutfit(v, look.outfit); wearHat(v, look.hat); wearBack(v, look.back);
    this.casts = null;
  }
  /** a real shadow, or (the ones that only stand beside) a round one */
  cast(on) {
    on = on && this.shadows; if (on === this.casts) return;
    this.casts = on; this.view.useBlob = !on;
    this.view.holder.traverse((o) => { if (o.isMesh) { o.castShadow = on; o.receiveShadow = this.shadows; } });
  }
  /** every frame: the place (of the feet) in the world, the way it looks, its size; o: vx, vy, vz, grounded, glide */
  update(dt, x, y, z, yaw, size, o = null) {
    const s = this.s;
    this.t += dt;
    this.space.scale.setScalar(size);
    s.x = x / size; s.y = y / size; s.z = z / size; s.facing = yaw;
    s.vx = o ? o.vx / size : 0; s.vy = o ? o.vy / size : 0; s.vz = o ? o.vz / size : 0; s.grounded = o ? o.grounded : true; s.glide = !!(o && o.glide);
    this.view.update(dt, s, s.y - (o && o.under ? o.under / size : 0), this.t);
    keepHat(this.view, this.t);
  }
  dispose() {
    const v = this.view;
    this.space.parent.remove(this.space);
    this.space.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) for (const m of [].concat(o.material)) m.dispose(); if (o.customDepthMaterial) o.customDepthMaterial.dispose(); if (o.skeleton) o.skeleton.dispose(); });
    v.shadow.material.map.dispose();
  }
}

// what a hero wears that is seen in its picture
const wears = (l) => [l.outfit, l.hat, l.back].join(), PLAIN = 'own,none,none';
const KEEP = 2;          // models kept besides the chosen hero's (the ones shown last)
// (in place of a model that is not there yet)
const NOBODY = { cheer: -1, hatObj: null, shadow: {}, onJump() {}, onLand() {}, previewCheer() {} };

/** a hero's place in the menu: always its picture; its model only while it is the chosen one (and a moment after) */
class Spot {
  constructor(W, id) {
    const I = LIST[id];
    this.W = W; this.id = id; this.quad = I.quad; this.high = I.high; this.top = I.quad ? 0.62 : 1.75;
    this.pic = W.pics.stand(id, W.scene); this.pic.id = id; this.pic.look = PLAIN;
    this.real = null; this.ready = false; this.want = true; this.on = false; this.k = 1; this.used = 0; this.side = -1; this.born = 1;
    this.key = PLAIN; this.wait = 0; this.busy = false;
    this.s = { x: 0, y: 0, z: 0, facing: 0, vx: 0, vy: 0, vz: 0, grounded: true };
    this.dress(W.o.lookOf(id));
  }
  get there() { return !!this.real && this.ready; }
  get view() { return this.there ? this.real.view : NOBODY; }
  /** the picture is of the hero as it is dressed now */
  get alike() { return this.pic.look === this.key; }
  dress(look) {
    this.look = look;
    if (this.real) this.real.dress(look);
    const key = wears(look), P = this.pic, pics = this.W.pics;
    if (key === this.key) return;
    this.key = key;
    if (key === P.look) return;
    if (key === PLAIN) { pics.own(P, PLAIN, null); return; }
    this.busy = true;
    pics.load(this.id, key).then((q) => { this.busy = false; if (q && this.key === key && !this.alike) pics.own(P, key, q.img, q.fill); });
  }
  show(on) { this.on = on; if (!on) { this.pic.g.visible = false; if (this.real) this.real.space.visible = false; } }
  cast(on) { if (this.real) this.real.cast(on); }
  update(dt, x, y, z, yaw, size, o = null) {
    const s = this.s, P = this.pic, u = P.u, go = this.there && this.want;
    s.x = x / size; s.y = y / size; s.z = z / size; s.facing = yaw;
    // (the model is under the picture before the picture goes, and the other way round)
    this.k = clamp(this.k + (go ? -dt : dt) / 0.18); if (go && this.k >= 1) this.k = 0.999;
    if (this.real) { const v = this.on && this.ready && this.k < 1; this.real.space.visible = v; if (v) this.real.update(dt, x, y, z, yaw, size, o); }
    const v = this.on && this.k > 0 && (this.W.pics.ready || P.look !== PLAIN); P.g.visible = v;
    if (!v) return;
    const h = (this.high * size) / P.fill;
    P.g.position.set(x, y, z); u.uC.value.set((h * CELL[0]) / CELL[1], h); u.uPull.value = 0.9 * size; u.uFlip.value = this.side < 0 ? 1 : -1; u.uA.value = smooth(this.k);
    P.d.visible = this.k > 0.5 && (!o || o.grounded); P.d.scale.setScalar(size);
  }
  drop() { if (this.real) { this.real.dispose(); this.real = null; this.ready = false; this.k = 1; } }
}

export class MenuWorld {
  /**
   * renderer: the game's; o: { quality, hero: id, lookOf(id), heroes: [ids], pics: the image with the heroes' pictures,
   *   neon(map): the island's night look, onPick(map): the hero is on the way to another island }
   */
  constructor(renderer, o) {
    this.r = renderer; this.o = o;
    const q = o.quality, lite = this.lite = q === 'low' || q === 'min';
    this.shadows = !lite;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(HAZE, 26, 105);
    this.cam = new THREE.PerspectiveCamera(33, 2, 0.5, 260);
    this.u = { uT: { value: 0 } }; this.t = 0;
    this.mat = islandMaterial(this.u, lite);
    this.sky = makeSky(SKY); this.scene.add(this.sky);
    this.scene.add(new THREE.HemisphereLight('#dcf0ff', '#ffdcbc', 2.1));
    const l = this.sun = new THREE.DirectionalLight('#fff0d2', 2.7);
    l.position.set(...SUN).multiplyScalar(1.6); this.scene.add(l, l.target);
    if (this.shadows) {
      l.castShadow = true; l.shadow.mapSize.setScalar(q === 'high' ? 2048 : 1024);
      Object.assign(l.shadow.camera, { left: -14.5, right: 14.5, top: 10, bottom: -8, near: 4, far: 75 });
      l.shadow.bias = -0.0004; l.shadow.normalBias = 0.035; l.shadow.radius = 3;
    }
    // the clouds: a floor of them under everything, a few higher up
    const list = [], cr = (n) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); };
    for (let i = 0; i < 26; i++) list.push([-58 + cr(i) * 116, -12 + 3.4 * cr(i * 3 + 1), -48 + 42 * cr(i * 5 + 2), 2.4 + 2.2 * cr(i * 7 + 3), cr(i * 11) * TAU, 0.1 + 0.1 * cr(i)]);
    list.push([24, 11, -40, 2.3, 1, 0.16], [4, 11.5, -44, 1.5, 2, 0.2], [-24, 9.5, -36, 1.9, 4, 0.18], [40, 6, -44, 2.4, 0.4, 0.15], [-14, -4.4, 2.5, 1.1, 3, 0.13], [15.5, -4.2, 3, 1.0, 5, 0.12]);
    this.clouds = new Clouds(list, cloudMaterial(SUN), lite); this.scene.add(this.clouds.group);
    this.drift = 0;

    // the islands
    this.home = new THREE.Group(); this.scene.add(this.home);
    this.isles = ORDER.map((map) => ({ map, g: new THREE.Group(), neon: null, movers: [], tris: 0 }));
    for (const i of this.isles) { i.g.visible = false; this.home.add(i.g); }
    const steps = []; for (let i = 0; i < N * (HOPS - 1); i++) steps.push({ kind: (i * 2 + (i >> 2)) % 3, color: TOPS[(i * 3 + (i >> 2)) % 5] });
    this.steps = new Steps(steps, this.mat, this.home);
    this.cur = 0; this.f = 0; this.fv = 0; this.at = 0; this.drag = false;
    this.hop = null; this.face = 0.42; this.still = 9; this.tall = false;

    // the hero, and what goes with it (a pet, the sparkles, the wing it tries on)
    this.pics = new HeroPics(o.pics);
    this.crew = new Map(); this.fan = 1; this.due = -1; this.rest = 0; this.shot = null;
    this.aura = new THREE.Group(); this.scene.add(this.aura);
    this.fx = new Sparkles(this.aura, 500); this.pet = new Pet(this.aura); this.wing = new EffectsView(this.aura);
    this.stage = null; this.mode = 'home'; this.intro = 0;
    this.lead = this.spot(o.hero); this.make(this.lead, true);
    this.wing.hero = this.lead.view;
  }

  // ------------------------------------------------------------ the islands
  /** which island a map is; the chosen one at once (no hops) */
  choose(map, now = false) {
    const i = ORDER.indexOf(map); if (i < 0) return;
    let d = mod(i - mod(this.cur, N), N); if (d > N / 2) d -= N;
    this.go(this.cur + d, now);
  }
  get map() { return ORDER[mod(this.cur, N)]; }
  go(c, now = false) {
    const was = mod(this.cur, N);
    this.cur = c;
    if (now) { this.f = c; this.fv = 0; this.at = c * HOPS; this.hop = null; }
    else { this.still = 0; if (was !== mod(c, N)) this.o.onPick(this.map); }
  }
  /** a finger moves the ring by d islands; let go: v islands a second */
  pull(d) { this.drag = true; this.f = clamp(this.f - d, this.cur - 2.4, this.cur + 2.4); this.fv = 0; }
  release(v) { this.drag = false; this.go(clamp(Math.round(this.f - v * 0.22), this.cur - 2, this.cur + 2)); }
  /** build one island (or build it anew, by night) */
  build(i) {
    const I = this.isles[i], neon = !!this.o.neon(I.map);
    this.clear(I);
    const kit = buildIsland(new Kit(9000), I.map, neon);
    const add = (k, parent, n) => { const g = k.shade(k === kit ? 0.17 : 0.13, 7, 0.95).geometry(), m = n ? new THREE.InstancedMesh(g, this.mat, n) : new THREE.Mesh(g, this.mat); m.castShadow = m.receiveShadow = true; I.tris += g.index.count / 3 * (n || 1); parent.add(m); return m; };
    add(kit, I.g);
    // (the parts that move, each in the frame of the node it was put on)
    for (const v of kit.movers) {
      const p = new THREE.Group(); p.matrixAutoUpdate = false; p.matrix.copy(v.m); I.g.add(p);
      const m = add(v.kit, p, v.n); I.movers.push([m, v]);
      if (v.at) { m.position.fromArray(v.at); m.rotation.y = v.at[3]; m.scale.setScalar(v.at[4]); }
      if (v.color) { const c = new THREE.Color(); for (let k = 0; k < v.n; k++) m.setColorAt(k, c.set(v.color(k))); }
      if (v.n) m.frustumCulled = false;
    }
    I.neon = neon; this.move(I);
  }
  clear(I) { for (const o of [...I.g.children]) { I.g.remove(o); o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); } I.movers.length = 0; I.tris = 0; }
  move(I) { for (const [m, v] of I.movers) { if (!v.n) { v.run(m, this.t); continue; } for (let k = 0; k < v.n; k++) { _o.position.set(0, 0, 0); _o.rotation.set(0, 0, 0); _o.scale.setScalar(1); v.run(_o, this.t, k); _o.updateMatrix(); m.setMatrixAt(k, _o.matrix); } m.instanceMatrix.needsUpdate = true; } }
  /** the ones missing, the nearest first; n: at most so many now */
  buildSome(n = 1) {
    for (let k = 0; k <= N && n > 0; k++) {
      const d = (k + 1) >> 1, i = mod(this.cur + (k % 2 ? d : -d), N), I = this.isles[i];
      if (I.neon !== null && I.neon === !!this.o.neon(I.map)) continue;
      this.build(i); n--;
    }
    return n === 0;
  }

  // ------------------------------------------------------------ the heroes
  spot(id) {
    let m = this.crew.get(id);
    if (!m) { m = new Spot(this, id); this.crew.set(id, m); }
    return m;
  }
  /** a hero's model is made; now: it has to be there at once, else it is made ready in the background and its picture stands for it */
  make(sp, now = false) {
    if (sp.real) return;
    const m = sp.real = new Member(this.scene, sp.id, sp.look, this.shadows, this.lite);
    m.space.visible = false; sp.ready = now; sp.used = this.t;
    if (!now) this.prepare(m, sp === this.lead).then(() => { if (sp.real === m) sp.ready = true; });
    // (the ones shown longest ago are let go)
    const old = [...this.crew.values()].filter((q) => q.there && q !== this.lead && q !== sp && !q.from && q !== this.shot).sort((a, b) => b.used - a.used);
    for (const q of old.slice(KEEP - 1)) q.drop();
  }
  /** its programs, for the picture and for its shadow: the browser makes them beside the game where it can */
  prepare(m, cast) {
    const r = this.r, jobs = [];
    m.cast(cast);
    this.drawn(() => {
      jobs.push(r.compileAsync(m.space, this.cam, this.scene));
      const map = this.shadows && this.sun.shadow.map; if (!map) return;
      const was = r.getRenderTarget(), list = [];
      m.space.traverse((o) => { if (o.isMesh && o.customDepthMaterial) list.push([o, o.material]); });
      for (const [o, k] of list) { const d = o.customDepthMaterial; d.side = k.shadowSide !== null ? k.shadowSide : k.side === THREE.FrontSide ? THREE.BackSide : k.side === THREE.BackSide ? THREE.FrontSide : k.side; o.material = d; }
      r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(map);
      jobs.push(r.compileAsync(m.space, this.sun.shadow.camera, this.scene));
      r.setRenderTarget(was);
      for (const [o, k] of list) o.material = k;
    });
    return Promise.all(jobs).catch(() => { /* made when it is first drawn */ });
  }
  /** who the hero is, and all of their looks */
  dress(id, look) {
    const m = this.spot(id);
    m.dress(look); m.want = true; m.used = this.t;
    this.lead = m; this.rest = 0;
    // (a model not there yet: made when the hero has landed, so going through them quickly makes none)
    this.due = m.real ? -1 : this.mode === 'team' ? 0.64 : 0;
    for (const q of this.crew.values()) q.show(q === m || this.mode === 'team');
    this.pet.set(look.pet); this.wing.setChute(look.chute); this.wing.setWing(look.wing);
    this.look = look;
  }
  /** the heroes' memory is let go (a climb begins) */
  freeCrew() { for (const m of this.crew.values()) if (m !== this.lead) m.drop(); if (this.stage) this.stage.on = null; this.pics.sleep(); }
  /**
   * a picture of a hero's model alone, on nothing: a canvas w × h; fill: how much of its height the hero takes.
   * Drawn in the corner of the canvas before the frame itself, which then covers it.
   */
  snap(M, w, h, fill, yaw, high) {
    const r = this.r, S = this.scene, hid = [], bg = S.background, pr = r.getPixelRatio(), vp = r.getViewport(new THREE.Vector4()), sc = r.getScissor(new THREE.Vector4()), st = r.getScissorTest(), H = high / fill, D = 11;
    const cam = this.eye || (this.eye = new THREE.PerspectiveCamera(20, 1, 1, 40)), my = H * (0.5 - FOOT);
    cam.fov = (Math.atan(H / 2 / Math.hypot(D, D * 0.115)) * 360) / Math.PI; cam.aspect = w / h; cam.position.set(0, my + D * 0.115, D); cam.lookAt(0, my, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    for (const c of S.children) if (!c.isLight && c !== M.space && c.visible) { c.visible = false; hid.push(c); }
    const vis = M.space.visible, cast = M.casts, col = new THREE.Color();
    M.space.visible = true; M.cast(false); M.view.useBlob = false; M.update(1e-4, 0, 0, 0, yaw, 1);
    const p = cutOut(r.getContext(), w, h, (c) => {
      S.background = col.set(c); r.setScissorTest(true); r.setViewport(0, 0, w / pr, h / pr); r.setScissor(0, 0, w / pr, h / pr);
      this.drawn(() => r.render(S, cam));
    });
    S.background = bg; r.setViewport(vp); r.setScissor(sc); r.setScissorTest(st);
    M.casts = undefined; M.cast(cast); M.space.visible = vis; for (const c of hid) c.visible = true;
    return p;
  }
  /** a dressed hero's own picture, from its model */
  shoot(sp) {
    const c = this.r.domElement, k = Math.min(1, c.width / CELL[0], c.height / CELL[1]), w = Math.round(CELL[0] * k), h = Math.round(CELL[1] * k), key = sp.key, fill = LIST[sp.id].fill * (sp.quad ? 0.68 : 0.76);   // (room for a hat)
    this.shot = sp;
    this.snap(sp.real, w, h, fill, sp.quad ? 0.45 : 0.2, sp.high).then((img) => { if (sp.key === key) { this.pics.own(sp.pic, key, img, fill); this.pics.save(sp.id, key, fill, img); } }, () => { sp.wait = -1e9; }).finally(() => { this.shot = null; });
  }

  // ------------------------------------------------------------ a frame
  /** the contact k of the hero's way (an island's front, or a step): its place now */
  contact(k, out) {
    const i = Math.floor(k / HOPS), j = k - i * HOPS;
    if (!j) { this.place(i, _a); const s = _a[3], y = this.yaw(_a), c = Math.cos(y), q = Math.sin(y); return out.set(_a[0] + (STAND[0] * c + STAND[2] * q) * s, _a[1], _a[2] + (STAND[2] * c - STAND[0] * q) * s); }
    this.stepAt(i, j, out); out.y += TOP; return out;
  }
  place(i, out) { slot(this.P, i - this.f, out); out[1] += 0.09 * Math.sin(this.t * 0.55 + mod(i, N) * 1.9); return out; }
  yaw(p) { return clamp(Math.atan2(this.cam.position.x - p[0], this.cam.position.z - p[2]) * 0.55, -0.6, 0.6); }
  stepAt(i, j, out) {
    this.place(i, _a); this.place(i + 1, _b);
    const dx = _b[0] - _a[0], dy = _b[1] - _a[1], dz = _b[2] - _a[2], L = Math.hypot(dx, dz) || 1, ra = (3.05 * _a[3] + 0.45) / L, rb = 1 - (3.05 * _b[3] + 0.45) / L, q = mix(ra, rb, (j - 1) / (HOPS - 2));
    return out.set(_a[0] + dx * q, _a[1] + dy * clamp((j - 0.5) / (HOPS - 1)) + 0.22 * Math.sin(((j - 1) / (HOPS - 2)) * Math.PI) - 0.14 + 0.05 * Math.sin(this.t * 1.1 + i * 2 + j * 1.7), _a[2] + dz * q);
  }
  update(dt, W, H, team = null) {
    this.t += dt; this.u.uT.value = this.t % 1000;
    const t = this.t, tall = W / H < 1;
    if (tall !== this.tall || !this.P) { this.tall = tall; this.P = tall ? RING.tall : RING.wide; }
    this.intro *= Math.exp(-dt * 4.2); if (this.intro < 0.002) this.intro = 0;
    this.pics.uT.value = t % 1000;
    if (this.due >= 0 && (this.due -= dt) <= 0) { this.due = -1; this.make(this.lead); }
    if (this.mode === 'team') this.teamFrame(dt, W, H, team); else this.homeFrame(dt, W, H);
    this.clouds.update(t, -this.f * 2.2);
    this.fx.setView(this.cam, this.r.domElement.height * (team && team.zoom ? team.zoom.z : 1)); this.fx.update(dt);
  }
  homeFrame(dt, W, H) {
    const t = this.t, a = W / H, cam = this.cam;
    // the ring turns after the choice
    if (!this.drag) { const w = 7.5, h = Math.min(dt, 0.05); this.fv += (-2 * w * this.fv - w * w * (this.f - this.cur)) * h; this.f += this.fv * h; if (Math.abs(this.f - this.cur) < 1e-4 && Math.abs(this.fv) < 1e-3) { this.f = this.cur; this.fv = 0; } }
    // the camera: the chosen island in the middle, the next one to the right, the ones after it behind
    if (cam.view) cam.clearViewOffset();
    if (this.tall) { cam.fov = 40; const k = Math.max(1, 0.5 / a); _E.set(-0.4, 7.2, 27 * k); _A.set(0.3, 1.35, -2); } else { cam.fov = 33; const k = Math.max(1, 1.95 / a); _E.set(-0.6 * k, 5.4 * k, 21.2 * k); _A.set(1.35, 0.75, -2); }
    const sway = this.fv * 0.12;
    _E.x += 0.22 * Math.sin(t * 0.21) - sway; _E.y += 0.12 * Math.sin(t * 0.27 + 1) + this.intro * 1.6; _E.z += this.intro * 7;
    cam.position.copy(_E); cam.lookAt(_A); cam.aspect = a; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // the islands, the steps
    for (let i = 0; i < N; i++) {
      const I = this.isles[i]; let d = mod(i - this.f, N); if (d > N / 2) d -= N;
      const on = I.neon !== null && Math.abs(d) < SEEN; I.g.visible = on; I.d = d;
      if (!on) continue;
      this.place(this.f + d, _a); I.g.position.set(_a[0], _a[1], _a[2]); I.g.rotation.y = this.yaw(_a); I.g.scale.setScalar(_a[3] * smooth(clamp((SEEN - Math.abs(d)) * 2.2)));
      if (Math.abs(d) < 2.6) this.move(I);
    }
    const c0 = Math.round(this.f);
    for (let i = c0 - (N >> 1); i < c0 + N - (N >> 1); i++) for (let j = 1; j < HOPS; j++) {
      const k = Math.min(1, Math.max(0, (SEEN - 0.6 - Math.abs(i + j / HOPS - this.f)) * 2));
      this.stepAt(i, j, _v); this.steps.set(mod(i, N) * (HOPS - 1) + j - 1, _v.x, _v.y - (this.under(i, j) || 0), _v.z, (i * 3 + j) * 0.7 + 0.3 * Math.sin(t * 0.4 + j), k);
    }
    this.steps.done();
    this.heroHome(dt);
  }
  // (a step gives a little under the hero's feet)
  under(i, j) { const q = this.hop ? null : this.at; return q === i * HOPS + j ? 0.07 : 0; }
  heroHome(dt) {
    this.lead.cast(true);
    const m = this.lead, size = this.size(m, 'home'), to = this.cur * HOPS;
    if (!this.hop && this.at !== to) { const n = Math.abs(to - this.at), by = n > 11 ? 5 : n > 7 ? 3 : n > 5 ? 2 : 1; let k = this.at + Math.sign(to - this.at) * by; if (Math.sign(to - k) !== Math.sign(to - this.at)) k = to; this.hop = { a: this.at, b: k, t: 0, T: 0.2 + 0.055 * Math.min(4, by) + (k % HOPS === 0 || this.at % HOPS === 0 ? 0.06 : 0) }; m.view.onJump(); }
    const p = _v.clone(), h = this.hop, o = { vx: 0, vy: 0, vz: 0, grounded: true, under: 0, glide: false };
    if (h) {
      h.t += dt;
      const q = clamp(h.t / h.T), A = this.contact(h.a, _E).clone(), B = this.contact(h.b, _A).clone(), up = 0.55 + 0.2 * A.distanceTo(B) * 0.4;
      p.lerpVectors(A, B, q); p.y += up * 4 * q * (1 - q);
      o.vx = (B.x - A.x) / h.T; o.vz = (B.z - A.z) / h.T; o.vy = (up * 4 * (1 - 2 * q) + B.y - A.y) / h.T; o.grounded = false; o.under = up * 4 * q * (1 - q);
      const y = Math.atan2(B.x - A.x, B.z - A.z); this.face += Math.atan2(Math.sin(y - this.face), Math.cos(y - this.face)) * (1 - Math.exp(-dt * 18));
      if (q >= 1) {
        this.at = h.b; this.hop = null; o.grounded = true; o.vx = o.vy = o.vz = 0; m.view.onLand(5);
        if (h.b === this.cur * HOPS) { landing(this.fx, this.look && this.look.land !== 'none' ? this.look.land : 'dust', p.x / size, p.y / size + 0.04, p.z / size, 0.6, m.top); if (this.o.onLand) this.o.onLand(this.map); }
        else if (this.o.onHop) this.o.onHop();
      }
    } else { this.contact(this.at, p); this.still += dt; const y = 0.42 + 0.1 * Math.sin(this.t * 0.3); if (this.still > 0.12) this.face += Math.atan2(Math.sin(y - this.face), Math.cos(y - this.face)) * (1 - Math.exp(-dt * 6)); if (this.under(Math.floor(this.at / HOPS), mod(this.at, HOPS))) p.y -= 0.07; }
    m.update(dt, p.x, p.y, p.z, this.face, size, o);
    this.withHero(dt, m, size, false);
    this.heroAt = p;
  }
  /** the hero's size on the islands and on the heroes' stage */
  size(m, where) { return where === 'home' ? (m.quad ? 2.05 / m.high : 1.22) : where === 'lead' ? (m.quad ? 2.5 / m.high : 1.62) : m.quad ? 1.72 / m.high : 1.1; }
  withHero(dt, m, size, show) {
    this.aura.scale.setScalar(size);
    _E.copy(this.cam.position).divideScalar(size);
    this.pet.update(dt, m.s, m.top, { glad: m.view.cheer >= 0, show, fx: this.fx, eye: _E });
  }

  // ------------------------------------------------------------ the heroes' stage
  open(mode) {
    if (mode === this.mode) return;
    this.mode = mode; this.intro = 1;
    this.home.visible = mode === 'home';
    if (mode === 'team') this.teamOpen(); else { if (this.stage) this.stage.g.visible = false; for (const m of this.crew.values()) m.show(m === this.lead); this.lead.want = true; this.lead.from = null; this.lead.side = -1; if (!this.lead.real) this.due = 0; this.hop = null; this.at = this.cur * HOPS; this.f = this.cur; this.fv = 0; this.face = 0.42; }
    this.pet.on = false;
  }
  teamOpen() {
    if (!this.stage) {
      const g = new THREE.Group(), kit = new Kit(4000), o = kit.top, R = 2.05;
      this.scene.add(g);
      put(o, cyl(R, R * 0.97, 0.4, 48), M('#7ccf68', 0.85), 0, -0.2, 0); put(o, cyl(R * 0.97, R * 0.8, 0.5, 30), flat('#5fb552'), 0, -0.64, 0);
      for (let i = 0; i < 12; i++) { const a = i * 2.4, q = Math.sqrt(i / 12) * R * 0.72, h = (1 - q / R) * 2 + 0.4; put(o, rock(i % 5, 1, 0.17), flat(i % 3 ? '#8a7b6c' : '#786a5d'), Math.cos(a) * q, -0.7 - h * 0.4, Math.sin(a) * q, 0, i, 0, [0.62, h * 0.62, 0.62]); }
      put(o, cyl(1.27, 1.34, 0.18, 44), M('#fff8ea', 0.55), 0, 0.07, 0); put(o, cyl(1.12, 1.12, 0.06, 44), M('#ff7a2b', 0.45), 0, 0.17, 0);
      for (const [x, z, s] of [[-1.62, -0.55, 0.62], [1.56, -0.75, 0.66], [1.72, 0.45, 0.5]]) { const t = group(o, x, 0, z, x * 3, s); put(t, cyl(0.07, 0.11, 0.55, 7), M('#7a5236'), 0, 0.26, 0); put(t, rock(0, 1, 0.1), flat('#4fae52'), 0, 0.86, 0, 0, 0, 0, 0.45); put(t, rock(1, 1, 0.1), flat('#4fae52'), 0.27, 0.64, 0.1, 0, 0, 0, 0.29); }
      const m = new THREE.Mesh(kit.shade(0.14, 7, 0.9).geometry(), this.mat); m.castShadow = m.receiveShadow = true; g.add(m);
      const kinds = []; for (let i = 0; i < this.o.heroes.length - 1; i++) kinds.push({ kind: 3, color: TOPS[i % 6] });
      this.stage = { g, steps: new Steps(kinds, this.mat, g), on: null, y0: 0.2 };
    }
    const S = this.stage;
    S.g.visible = true;
    // the chosen one in the middle; the others in their order, up the left side, then up the right
    S.on = this.o.heroes.filter((h) => h !== this.lead.id); S.lead = this.lead.id; this.rest = 0;
    this.pics.warm(this.r);
    this.lead.show(true); this.lead.from = null; this.lead.want = true;
    S.on.forEach((id, i) => { const m = this.spot(id); m.dress(this.o.lookOf(id)); m.show(true); m.from = null; m.want = false; m.k = 1; m.born = -0.12 * (i % Math.ceil(S.on.length / 2)) - 0.1; });
  }
  /** the i-th step beside the stage: x, y, z */
  side(i, out) {
    const half = Math.ceil((this.o.heroes.length - 1) / 2), s = i < half ? -1 : 1, k = i % half;
    if (this.tall) { const c = k % 2, r = k >> 1; return out.set(s * (1.72 + c * 1.12), 1.2 + r * 2.3 + c * 1.12, -12.5 - r * 1.2 - c * 0.5); }
    return out.set(s * (3.2 + k * 1.05 * this.fan), -0.4 + k * 0.3, -0.6 - k * 1.7);   // (all of them under the buttons at the top)
  }
  /** another hero comes to the middle, the one there goes to its step -> the side it came from (-1 left, 1 right; 0: nobody moved) */
  lineUp(id) {
    const S = this.stage; if (!S || !S.on || S.lead === id) return 0;
    const i = S.on.indexOf(id), old = this.crew.get(S.lead); if (i < 0) return 0;
    S.on[i] = S.lead; S.lead = id;
    const m = this.spot(id); m.show(true); if (!m.pos) m.pos = this.side(i, new THREE.Vector3()).clone();
    for (const q of [m, old]) { q.from = q.pos ? q.pos.clone() : null; q.size0 = q.size1 || 1; q.move = 0; q.born = 1; q.view.onJump(); }
    return m.side;
  }
  /** t: { R: { cx, cy, w, h } the free part of the screen, yaw: how the chosen one is turned, zoom: HeroZoom or null, up: how high the picture has to reach (a paraglider) } */
  teamFrame(dt, W, H, T) {
    const S = this.stage, t = this.t;
    this.fan = clamp((W / H - 0.86) / 1.27, 0.45, 1.1);
    const lead = this.lead;
    // A model that went aside: a picture of it as it is dressed, if there is none yet; then the picture stands there.
    // When nothing happens for a while, the same for the dressed ones who have none (one at a time; kept for the next time).
    this.rest = lead.there && !T.zoom?.pinch ? this.rest + dt : 0;
    if (!this.shot) for (const id of S.on) {
      const m = this.crew.get(id);
      if (m.from || m.born < 1) continue;
      if (m.there) { if (m.alike) m.want = false; else if (!m.busy && (m.wait += dt) > 0.25) { m.wait = 0; this.shoot(m); break; } }
      else if (!m.alike && !m.busy && !m.real && this.rest > 2.5 && m.wait >= 0 && this.beside()) { this.rest = 1; this.make(m); break; }
    }
    S.on.forEach((id, i) => {
      this.side(i, _v); const bob = 0.05 * Math.sin(t * 0.9 + i * 1.3); _v.y += bob;
      S.steps.set(i, _v.x, _v.y, _v.z, i, this.tall ? 0.72 : 1);
      const m = this.crew.get(id); m.side = Math.sign(_v.x); this.crewFrame(m, dt, _v.x, _v.y + 0.035, _v.z, -Math.sign(_v.x) * (m.quad ? 0.75 : 0.42), this.size(m, 'side'), null);
    });
    S.steps.done();
    const size = this.size(lead, 'lead');
    this.crewFrame(lead, dt, 0, S.y0, 0, T.yaw, size, T);
    this.withHero(dt, lead, lead.size1 || size, true);

    // the camera: the chosen one whole in the free part of the screen, whatever its size
    const cam = this.cam, R = T.R; cam.fov = this.tall ? 34 : 30;
    const tan = Math.tan((cam.fov * Math.PI) / 360), fh = lead.high * size, hE = Math.max(fh * (1 + 1.15 * (T.up || 0)), (T.hat || 0) * size * 1.04), wide = fh * (lead.quad ? 1.5 : 0.72);
    const d = Math.max((hE * H) / (2 * tan * 0.84 * R.h), (wide * H) / (2 * tan * 0.92 * R.w), 7) * (1 + 0.45 * this.intro), my = S.y0 + hE * 0.5;
    cam.aspect = W / H; cam.position.set(0, my + d * 0.115 + this.intro * 1.2, d); cam.lookAt(0, my, 0);
    const z = T.zoom, px = H / (2 * tan * d);
    if (z) { z.update(dt, R.cx, R.cy, wide * px, hE * px); cam.setViewOffset(W * z.z, H * z.z, (W / 2 + z.x) * z.z - R.cx, (H / 2 + z.y) * z.z - R.cy, W, H); }
    else cam.setViewOffset(W, H, W / 2 - R.cx, H / 2 - R.cy, W, H);
    cam.updateMatrixWorld();
  }
  /** can this browser make programs beside the game */
  beside() { return this.par ?? (this.par = !!this.r.extensions.get('KHR_parallel_shader_compile')); }
  crewFrame(m, dt, x, y, z, yaw, size, T) {
    if (!m.pos) m.pos = new THREE.Vector3();
    if (m.born < 0) { m.born += dt; if (m.born < 0) { m.pos.set(x, y, z); m.size1 = size; m.show(false); return; } m.show(true); }
    m.cast(m === this.lead);
    const p = m.pos, o = { vx: 0, vy: 0, vz: 0, grounded: true, under: 0, glide: !!(T && T.glide && !m.quad) };
    if (m.move < 1 && m.from) {
      m.move = Math.min(1, m.move + dt / 0.62);
      const q = m.move, up = 0.85 * 4 * q * (1 - q);
      p.set(mix(m.from.x, x, q), mix(m.from.y, y, q) + up, mix(m.from.z, z, q)); m.size1 = mix(m.size0, size, smooth(q));
      const w = Math.atan2(x - m.from.x, z - m.from.z);
      o.grounded = q >= 1; o.under = up; o.vy = q < 1 ? 0.85 * 4 * (1 - 2 * q) / 0.62 : 0; m.turn = q < 0.75 ? w : yaw;
      if (q >= 1) { m.from = null; m.view.onLand(8); if (T) landing(this.fx, this.look && this.look.land !== 'none' ? this.look.land : 'dust', x / size, y / size + 0.04, z / size, 0.7, m.top); }
    } else {
      p.set(x, y, z); m.size1 = size; m.turn = yaw;
      if (!T && m.born < 1) { m.born = Math.min(1, m.born + dt / 0.42); const q = m.born, f = 2.6 * (1 - q * q); p.y += f; o.under = f; o.grounded = q >= 1; o.vy = -5 * q; if (q >= 1) m.view.onLand(7); }
    }
    m.yaw = m.yaw == null || T ? m.turn : m.yaw + Math.atan2(Math.sin(m.turn - m.yaw), Math.cos(m.turn - m.yaw)) * (1 - Math.exp(-dt * 10));
    m.view.turntable = o.glide; m.view.turnYaw = m.yaw;   // (in the lines of a paraglider: it only turns)
    m.update(dt, p.x, p.y, p.z, m.yaw, m.size1, o);
    if (!o.grounded) m.view.shadow.visible = false;
  }
  /** how high the top of the chosen one's hat is above the feet, in its own measure (0: no hat); measured once for each hat put on */
  hatTop() {
    const m = this.lead, h = m.view.hatObj;
    if (!h || !m.pos) return 0;
    if (h.userData.top == null) { h.updateWorldMatrix(true, true); _B.setFromObject(h); h.userData.top = Number.isFinite(_B.max.y) ? _B.max.y / (m.size1 || 1) - m.s.y : 0; }
    return h.userData.top;
  }
  /** the wing or the paraglider over the chosen one (tried on), for this frame */
  wingFrame(dt, show, showing) {
    const g = this.wing.glider, k = 1 / this.aura.scale.x;
    if (!this.lead.there) { g.visible = false; this.wing.gliderK = 0; return; }
    this.wing.hero = this.lead.view;
    this.wing.update(dt, this.t, this.lead.s, show, this.lead.top, null, showing);
    // (hung where the hands are in the world; the aura has the measure of the hero)
    if (g.visible) g.position.addScaledVector(gliderAnchor(this.lead.view, _v), k - 1);
  }

  // ------------------------------------------------------------ on the screen
  /** a point of the world on the screen (CSS px) */
  onScreen(x, y, z, W, H) { _v.set(x, y, z).project(this.cam); return { x: (_v.x * 0.5 + 0.5) * W, y: (0.5 - _v.y * 0.5) * H, z: _v.z }; }
  /** where an island's label goes (under its front); null: not in view */
  label(i, W, H) {
    const I = this.isles[i]; if (!I.g.visible || Math.abs(I.d) > 2.6) return null;
    const g = I.g, s = g.scale.x, y = g.rotation.y;
    const p = this.onScreen(g.position.x + Math.sin(y) * 2.9 * s, g.position.y - 0.62 * s, g.position.z + Math.cos(y) * 2.9 * s, W, H); p.d = I.d; return p;
  }
  /** what is at (px, py) of the screen: { island: i } | { hero: true } | { side: id } | null */
  hit(px, py, W, H) {
    const near = (x, y, z, r) => { const c = this.onScreen(x, y, z, W, H), e = this.onScreen(x, y + r, z, W, H); return c.z < 1 && Math.hypot(px - c.x, py - c.y) < Math.max(18, Math.abs(c.y - e.y)) ? Math.hypot(px - c.x, py - c.y) : -1; };
    if (this.mode === 'team') {
      let best = null, bd = 1e9;
      for (const id of this.stage.on) { const m = this.crew.get(id); if (!m || !m.pos) continue; const h = m.high * m.size1, q = near(m.pos.x, m.pos.y + h * 0.5, m.pos.z, h * 0.62); if (q >= 0 && q < bd) { bd = q; best = { side: id }; } }
      return best;
    }
    if (this.heroAt && !this.hop) { const h = this.lead.high * this.size(this.lead, 'home'); if (near(this.heroAt.x, this.heroAt.y + h * 0.5, this.heroAt.z, h * 0.5) >= 0) return { hero: true }; }
    let best = null, bz = 1e9;
    this.isles.forEach((I, i) => { if (!I.g.visible) return; const g = I.g, s = g.scale.x; if (near(g.position.x, g.position.y + 1.1 * s, g.position.z, 3.1 * s) < 0) return; const z = -g.position.z; if (z < bz) { bz = z; best = { island: i, d: I.d }; } });
    return best;
  }
  /** its materials made ready for this renderer, in the background where the browser can */
  compile() { return this.drawn(() => this.r.compileAsync(this.scene, this.cam)); }
  render() { this.drawn(() => this.r.render(this.scene, this.cam)); }
  drawn(run) { return drawMenu(this.r, this.shadows, 0.92 * (this.o.gain || 1), run); }
}
