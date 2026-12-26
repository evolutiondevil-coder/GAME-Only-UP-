// THE CITY: the world of it, in two looks: one long day (from the morning in
// the park to the first lights at the top of the tower), or a night of neon in
// wet streets. The machinery is that of all long ways (trail/TrailWorld.js);
// here is what makes it a city: the hours of the day, who builds what, the
// cars in the streets, the trains, the tower and the key on top of it.
import * as THREE from 'three';
import { TrailWorld } from '../trail/TrailWorld.js';
import { fireworks } from '../trail/fireworks.js';
import { prepareKeys } from '../real/RealWorld.js';
import { makeCloth, poleGeometry, poleMaterial } from '../real/flag.js';
import { poleSolid } from '../flagPole.js';
import { addSolid, extentAlong } from '../level.js';
import { CITY, ZONES, S_END, BENDS, TOWER, STREETS, cityZoneAt, floorAt, PARK, STREET, METRO, CROSS, GARAGE, BUILD, HARBOR, STADIUM, MUSEUM, AIRPORT, ROOFS, ZENITH } from './cityConfig.js';
import { cityTexture, FX, L } from './cityTex.js';
import { TAU, U, LOOKS, evening, lightOf, GOLD, CHROME, IRON, DARK, pic, part, bulbRing } from './cityKit.js';
import { partsFor } from './cityParts.js';
import { pieceFor, padFor, moverFor, ghostFor, armFor, bogieFor, rimFor, ropeFor, cableFor, handleFor, idolFor, extras, towerFor, LANG } from './cityPieces.js';
import { decorFor, auto, bus, CARC } from './cityProps.js';
import { planScene } from './cityScene.js';
import { buildGround, vaultAt } from './cityGround.js';
import { cityDome, skyAt } from './citySky.js';

const V3 = THREE.Vector3, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0), P3 = new V3(), S3 = new V3();
// ---------------------------------------------------------------- the light: s, how high the sun stands, where against the way on (degrees), its colour, how strong, surroundings, haze, how thick, exposure
const DAY = [
  [-100, 38, -52, '#ffeec8', 2.8, 0.8, '#cfe2ea', 0.0034, 0.57], [620, 42, -50, '#fff2d4', 2.8, 0.8, '#cfe2ec', 0.0034, 0.57], [685, 46, -46, '#fff6e0', 2.8, 0.82, '#cde0ec', 0.0034, 0.57], [1285, 50, -46, '#fff8e8', 2.8, 0.82, '#cbdfec', 0.0034, 0.57],
  [1345, 72, -40, '#ffe8c8', 1.7, 1.0, '#33343c', 0.0024, 0.9], [1950, 72, -40, '#ffe8c8', 1.7, 1.0, '#33343c', 0.0024, 0.9], [2005, 58, -44, '#ffffff', 2.9, 0.84, '#c4daea', 0.0033, 0.56], [2590, 58, -44, '#ffffff', 2.9, 0.84, '#c8dce8', 0.0033, 0.56],
  [2650, 64, -40, '#fffaf0', 2.6, 0.95, '#c0ccd2', 0.0030, 0.62], [3240, 60, -42, '#fff8e8', 2.6, 0.95, '#c8d2d4', 0.0030, 0.62], [3300, 48, -48, '#fff2d4', 2.9, 0.8, '#d6e2e2', 0.0034, 0.56], [3900, 44, -48, '#fff0cc', 2.9, 0.8, '#dae4de', 0.0034, 0.56],
  [3975, 38, -50, '#ffecc0', 2.9, 0.82, '#dce8de', 0.0032, 0.56], [4590, 34, -50, '#ffe6b0', 2.9, 0.8, '#e4e2d0', 0.0034, 0.56], [4645, 30, -48, '#ffe0a4', 2.9, 0.8, '#eadcc0', 0.0034, 0.57], [5240, 24, -46, '#ffd694', 2.9, 0.78, '#f0d8b0', 0.0034, 0.58],
  [5295, 66, -40, '#ffe6c0', 2.1, 1.0, '#54483e', 0.0024, 0.82], [5890, 66, -40, '#ffe0b4', 2.0, 1.0, '#54443a', 0.0024, 0.84], [5945, 26, -34, '#ffc07c', 2.9, 0.82, '#f2be90', 0.0034, 0.6], [6480, 24, -32, '#ffa468', 2.8, 0.82, '#ee9c78', 0.0034, 0.64],
  [6640, 28, -32, '#ff9c70', 2.3, 0.95, '#c8807a', 0.0033, 0.76], [6980, 34, -34, '#f0a0a0', 1.8, 1.0, '#946480', 0.0032, 0.86], [7250, 44, -38, '#d0b4e8', 1.6, 1.0, '#5e4a76', 0.0032, 0.92], [7760, 48, -40, '#c4b8ff', 1.6, 1.0, '#463e6c', 0.0032, 0.94],
];
const N = (z, sun, sunI, env, fog, fogD = 0.0046, exp = 0.95) => [z, sun, sunI, env, fog, fogD, exp];
const NIGHT = [
  N(PARK, '#cfe0ff', 1.6, 0.95, '#1c2c44'), N(STREET, '#ffd8b0', 1.5, 0.95, '#38263c'), N(METRO, '#ffe8c8', 1.7, 1.0, '#33343c', 0.0024, 0.9), N(CROSS, '#ffd0f0', 1.5, 1.0, '#3a1c4a'), N(GARAGE, '#e8f0ff', 1.6, 0.95, '#22283a', 0.0036), N(BUILD, '#ffe4b8', 1.5, 0.9, '#2c2a38'),
  N(HARBOR, '#c8f0ff', 1.6, 1.0, '#143648', 0.004), N(STADIUM, '#e8f4ff', 1.8, 1.0, '#223a5c', 0.004), N(MUSEUM, '#ffe0b8', 1.7, 1.0, '#33281f', 0.0026, 0.9), N(AIRPORT, '#e0e4ff', 1.6, 1.0, '#26244c', 0.004), N(ROOFS, '#ffd0d8', 1.5, 0.95, '#3a2248'), N(ZENITH, '#ffe0c0', 1.6, 1.0, '#3c2c4a'),
];
const headAt = (s) => BENDS.reduce((h, [m, l, w]) => h + w * clamp((s - m + l / 2) / l, 0, 1), 0), azimAt = (s, off) => (-headAt(s) * 180) / Math.PI + off;
const both = { turb: 2, ray: 1.5, mie: 0.004, mieG: 0.8, cov: 0.3 };
const DAYK = prepareKeys(DAY.map(([y, elev, off, sun, sunI, env, fog, fogD, exp]) => ({ ...both, y, elev, azim: azimAt(y, off), sun, sunI, env, fog, fogD, exp, z: cityZoneAt(y) })));
const NIGHTK = prepareKeys(NIGHT.flatMap(([z, sun, sunI, env, fog, fogD, exp]) => { const o = { ...both, elev: 56, azim: azimAt((ZONES[z].s0 + (z < ZENITH ? ZONES[z + 1].s0 : S_END)) / 2, -48), sun, sunI, env, fog, fogD, exp, z }; return [{ y: z ? ZONES[z].s0 + 25 : -100, ...o }, { y: z < ZENITH ? ZONES[z + 1].s0 - 32 : S_END + 120, ...o }]; }));
/** how strongly what shines shines by day: hardly at noon, all of it under the ground and at dusk */
const wakeDay = (s, lit) => { const z = cityZoneAt(s); return z === METRO ? 1 : z === MUSEUM ? 0.85 : z === GARAGE ? 0.5 : clamp(0.16 + lit * 1.6, 0.16, 1); };

// what whirls where one is lifted: [picture, so many cells a side, colour, how bright, a bubble, how big]
const WHIRL = { [PARK]: [L.leaves, 3, '#d8ffb0', 1, 0, 0.8], [HARBOR]: [0, 1, '#c8f0ff', 1, 1, 0.6], [ZENITH]: [0, 1, '#ffe0a0', 1.3, 1, 0.6] };
const box = (s, w, h, d, x, y, z, c, e = 1, side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(e), side })); m.position.set(x, y, z); s.add(m); };
// the surroundings by day: [over one, round one, under one, what shines, how much, its place]
const ROOM = { noon: ['#7ab8f0', '#dcecf4', '#a8a498', '#ffffff', 12, [-8, 17, 9]], park: ['#7ab8ee', '#cfe6da', '#7a9a58', '#fff6dc', 11, [-9, 16, 8]], sea: ['#88c0e8', '#e4ece0', '#7ab0b8', '#fff0cc', 11, [-10, 13, 9]], gold: ['#8aa8d0', '#f0d8ac', '#a89070', '#ffd890', 11, [-11, 10, 11]], sunset: ['#5a6aa8', '#e8a088', '#8a6a6a', '#ff9a50', 14, [-9, 3, 16]], dusk: ['#2c3870', '#8a6a90', '#4a3a58', '#ff8060', 6, [-9, 1, 16]] };
const KIND = { [PARK]: 'park', [STREET]: 'noon', [CROSS]: 'noon', [GARAGE]: 'noon', [BUILD]: 'noon', [HARBOR]: 'sea', [STADIUM]: 'gold', [AIRPORT]: 'sunset', [ROOFS]: 'dusk', [ZENITH]: 'dusk' };

const KIT = {
  LANG, get KEYS() { return LOOKS.neon ? NIGHTK : DAYK; }, DRAW: CITY.DRAW, SIDE: CITY.SIDE, ZONES, S_END, zoneAt: cityZoneAt, get WAKE() { return LOOKS.neon ? [46, 118, 0.34] : [0, 0.01, 0.16]; }, get LIT() { return LOOKS.neon ? 0.5 : 0.02; }, HALO_FAR: 0.0045, IDOLS: 1, IDOL_C: 0xffc94a, MAST: 0, FACE: Math.PI, BAR: CITY.ZIP.BAR, PLANKS: 2, map: 'city', fx: FX,
  texture: cityTexture, sky: cityDome, plan: (C, roofAt, world) => planScene(C, roofAt, world), ground: buildGround,
  partsFor: (B, c, ...o) => (evening(c.zone), partsFor(B, c, ...o)), pieceFor: (B, c, ...o) => (evening(c.zone), pieceFor(B, c, ...o)), moverFor: (B, c, ...o) => (evening(c.zone), moverFor(B, c, ...o)), padFor: (B, c, ...o) => (evening(c.zone), padFor(B, c, ...o)), ghostFor: (B, c, ...o) => (evening(c.zone), ghostFor(B, c, ...o)),
  armFor: (B, t, c, ...o) => (evening(c.zone), armFor(B, t, c, ...o)), bogieFor: (B, c, ...o) => (evening(c.zone), bogieFor(B, c, ...o)), rimFor: (B, w, ...o) => (evening(w.zone === undefined ? PARK : w.zone), rimFor(B, w, ...o)), ropeFor: (B, z, ...o) => (evening(z), ropeFor(B, z, ...o)), cableFor: (B, z, ...o) => (evening(z.zone), cableFor(B, z, ...o)), handleFor: (B, z, ...o) => (evening(z.zone), handleFor(B, z, ...o)),
  idolFor, decorFor: (B, o, ...q) => (evening(cityZoneAt(o.s)), decorFor(B, o, ...q)), extras: (B, level, C, D, s0, s1, w) => { evening(cityZoneAt(s1 > 1e8 ? s0 : (Math.max(0, s0) + s1) / 2)); extras(B, level, C, D, s0, s1, w); },
  WHIRL: (z) => WHIRL[z] || [L.posters, 2, '#ffffff', 1, 0, 0.55],
  envKey: (z) => (z === METRO || z === MUSEUM || LOOKS.neon ? z : KIND[z]),
  envScene(k) {
    const s = new THREE.Scene(); if (ROOM[k]) { const [top, mid, low, sun, e, at] = ROOM[k]; box(s, 60, 40, 60, 0, 8, 0, mid, 0.8, THREE.BackSide); box(s, 60, 0.2, 60, 0, 27, 0, top, 1.1); box(s, 60, 0.2, 60, 0, -8, 0, low, 0.62); for (let j = 0; j < 9; j++) { const a = j * 0.71 + 0.3; box(s, 6, 9 + (j * 7) % 12, 6, Math.cos(a) * 25, -3, Math.sin(a) * 25, low, 0.8); } box(s, 5, 5, 5, ...at, sun, e); return s; }
    const hall = k === METRO || k === MUSEUM, C = [lightOf(k, 0), lightOf(k, 1), '#ffe0b0'], fog = hall ? (k === METRO ? '#8a8478' : '#a08c74') : NIGHT[k][4]; box(s, 60, 36, 60, 0, 10, 0, fog, hall ? 0.62 : 0.6, THREE.BackSide); box(s, 60, 0.2, 60, 0, -5, 0, hall ? '#6a6054' : '#14141c', 0.8);
    if (hall) { for (const x of [-8, 8]) for (let j = 0; j < 4; j++) box(s, 1.6, 0.3, 7, x, 23, -20 + j * 13, '#fff0d8', 11); box(s, 0.5, 9, 26, 28, 6, 4, '#ffe0b0', 1.6); return s; }
    for (let j = 0; j < 26; j++) { const a = j * 2.4, r = 16 + (j % 5) * 2.4, y = -2 + (j * 7) % 14; box(s, 1.2 + (j % 3), 1.1, 1.2 + (j % 3), Math.cos(a) * r, y, Math.sin(a) * r, C[j % 3], 8); } box(s, 9, 0.3, 9, -9, 24, 8, NIGHT[k][1], 9); return s;
  },
  hemi(h, s) { if (LOOKS.neon) { h.color.copy(s.fogC).lerp(new THREE.Color('#b8c4ff'), 0.45).multiplyScalar(1.7); h.groundColor.copy(s.fogC).lerp(new THREE.Color('#ffb070'), 0.35); h.intensity = 1.0; } else { h.color.copy(s.fogC).lerp(new THREE.Color('#d8e8ff'), 0.4); h.groundColor.copy(s.fogC).lerp(new THREE.Color('#c8a880'), 0.5); h.intensity = 0.5 + 0.5 * clamp((s.exp - 0.6) / 0.3, 0, 1); } },
};

// the lanes: [how far out, which way, how high over the ground], by place
const LANES = {
  [STREET]: { n: 9, v: 9.5, lanes: [[26.6, 1, -0.15], [-26.6, -1, -0.15]] },
  [CROSS]: { n: 5, v: 11, lanes: [[26.3, -1, 0], [30.8, -1, 0], [35.2, 1, 0], [39.8, 1, 0], [-26.3, 1, 0], [-30.8, 1, 0], [-35.2, -1, 0], [-39.8, -1, 0]] },
  [ROOFS]: { n: 7, v: 10, street: 1, lanes: [[31, -1, 0], [35.3, 1, 0], [-31, 1, 0], [-35.3, -1, 0]] },
};
const SPAN = 420, COACH = 17.4;

export class CityWorld extends TrailWorld {
  constructor(scene, level, renderer, o = {}) { LOOKS.neon = o.night !== false; super(scene, level, renderer, o); }

  // ---------------------------------------------------------------- the ground under one, and where the camera may go
  floorAt(x, y, z, hint = -1) { const p = this.C.project(x, z, hint); this.gh = p.i; return this.C.W(p.s); }
  inside(x, y, z) {
    const p = this.C.project(x, z, this.camHint === undefined ? -1 : this.camHint); this.camHint = p.i; const k = cityZoneAt(p.s), F = floorAt(p.s), a = Math.abs(p.d);
    if (y < F + 0.45 || a > this.C.halfW(p.s) + 0.8) return true;
    if ((k === METRO || k === MUSEUM) && y > F + vaultAt(k, p.d) - 1.3) return true;
    // (the fronts of the two halls: through the door only)
    for (const [s, w, top] of DOORS) if (Math.abs(p.s - s) < 3.8 && (a > w - 0.5 || y > top - 0.5)) return true;
    return false;
  }

  // ---------------------------------------------------------------- the key of the city, on top of the tower
  buildGoal() {
    evening(ZENITH);
    const g = this.level.goal, top = g.y + g.hy, group = this.goalGroup = new THREE.Group(), o = this.flagOut(g), off = Math.max(0, (g.shape === 'cyl' ? g.r : extentAlong(g, o.x, o.z)) - 1.5), f = this.C.frame(g.s || S_END), x = g.x + f.tx * off, z = g.z + f.tz * off, yaw = Math.atan2(-f.tx, -f.tz);
    group.position.set(x, top, z);
    const m = this.meshOf((B) => {
      B.rim('#ffe9a8').p(L.marble, '#ffffff', 0.35).at().lathe([[1.0, 0], [1.0, 0.16], [0.86, 0.24], [0.86, 0.62], [1.0, 0.72], [1.0, 0.86]], 30, { nu: 4, v1: 1 }); B.disc(1.0, 0.86, 30); B.p(...GOLD).ring(0.88, 0.05, 30, 6, { y: 0.44 }); if (LOOKS.night) bulbRing(B, true, 1.012, 0.79, { S: 30, h: 0.12 });
      // the key stands on its bit: a stem, two teeth, a ring of three leaves with a star
      B.rim('#fff0b0', 0.35, 0.9).p(...GOLD).at(0, 1.92, 0).cyl(0.14, 0.12, 2.1, 0.02, 14); for (const [y, w, h] of [[1.12, 0.62, 0.26], [1.52, 0.46, 0.2]]) B.at(w / 2 + 0.06, y, 0).slab(w, h, 0.16, 0.03); B.at(0.5, 1.32, 0).slab(0.16, 0.5, 0.16, 0.03); for (const y of [1.86, 2.76]) B.at(0, y, 0).cyl(0.24, 0.24, 0.14, 0.04, 16);
      for (const [cx, cy] of [[-0.52, 3.3], [0.52, 3.3], [0, 4.02]]) B.at(cx, cy, 0, 0, U).ring(0.44, 0.12, 26, 9); B.p(0, '#ffe27a', 0.3, 0.2, 1.4).at(0, 3.5, 0).cut(STAR, 0.62, 0.62, 0.16); B.lamp(0, 0, 0, '#ffd24a', 3.4); B.at();
    });
    m.rotation.y = yaw; group.add(m);
    addSolid(this.level, { shape: 'cyl', r: 1.0, hy: 1.4, x, y: top + 1.4, z, type: 'cairn' });
    const px = f.tx * 0.1 - f.tz * 1.9, pz = f.tz * 0.1 + f.tx * 1.9;
    poleSolid(this.level, x + px, top, z + pz, 7, 0.12);
    const pole = new THREE.Mesh(poleGeometry(undefined, 0, { h: 7, r: 0.08 }), poleMaterial()); pole.castShadow = true; pole.position.set(px, 0, pz); group.add(pole);
    const { mesh: cloth, t } = makeCloth({ w: 2.6, h: 1.7, color: 0x1f6ad0, gold: true, wind: 1 }); cloth.position.set(px + 0.08, 6.8, pz); cloth.castShadow = true; group.add(cloth);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); beacon.position.set(0, 3.2, 0); beacon.scale.setScalar(7); group.add(beacon);
    group.visible = false; this.scene.add(group);
    this.goal = { cloth, sh: { t }, beacon };
  }

  // ---------------------------------------------------------------- the tower, the cars, the trains
  buildMore() {
    evening(ZENITH); const T = this.level.features.great, H = TOWER.H; this.tower = [false, true].map((far) => { const m = this.meshOf((B) => towerFor(B, !far && !this.low, H, far), this.matSide); m.position.set(T.x, T.y0, T.z); m.castShadow = !far; m.visible = false; this.freeze([m]); this.scene.add(m); return m; });
    this.works = fireworks(this); this.works.at.set(T.x, T.y0 + H - 34, T.z);
    const many = (make, n) => { const g0 = this.meshOf(make, this.matSide); g0.children.length = 0; const m = new THREE.InstancedMesh(g0.geometry, this.matSide, n); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; this.scene.add(m); return m; };
    evening(STREET); const D = !this.low; this.cars = [[0, 1], [2, 5], [3, 2], [1, 8], [4, 0], null].map((q, i) => many((B) => { B.shade(1).rim('#ffffff'); if (q) auto(B, D && i < 3, 0, 0, 0, 0, [4.4, 5.2, 4.7, 4.7, 4.3][i], CARC[q[1] % CARC.length], q[0]); else bus(B, false, 0, 0, 0, 0, 10.5, '#d8342c'); B.at(); }, 9));
    this.train = many((B) => coach(B, D), 12); this.trains = [];
  }
  put(m, s, d, y, back, i) { const C = this.C, p = C.toWorld(s, d), f = C.frame(s); Q.setFromAxisAngle(UP, Math.atan2(f.tx, f.tz) + (back ? Math.PI : 0)); m.setMatrixAt(i, M4.compose(P3.set(p.x, y, p.z), Q, S3.setScalar(1))); }
  moveCars(s) {
    const z = cityZoneAt(s), t = this.time, n = this.cars.map(() => 0);
    for (const k of [STREET, CROSS, ROOFS]) {
      const a = ZONES[k].s0 + 5, b = k === ROOFS ? S_END + 60 : ZONES[k + 1].s0 - 5, L0 = LANES[k]; if (s < a - 200 || s > b + 200 || !this.seen[k === ROOFS && z === ZENITH ? ZENITH : k]) continue;
      L0.lanes.forEach(([d, dir, y], j) => { for (let i = 0; i < L0.n; i++) { const u = ((i + 0.35 * Math.sin(i * 7.1 + j * 3.3)) / L0.n) * SPAN + dir * t * L0.v * (1 + 0.08 * (j % 3)) + j * 37, q = s + ((((u - s) % SPAN) + SPAN) % SPAN) - SPAN / 2; if (q < a || q > b) continue; const m = (i * 5 + j * 2 + (i >> 2)) % this.cars.length, c = this.cars[m]; if (n[m] >= 9) continue; this.put(c, q, d, (L0.street ? STREETS : floorAt(q)) + y, dir < 0, n[m]++); } });
    }
    this.cars.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; if (n[i]) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n[i] * 16); m.instanceMatrix.needsUpdate = true; } });
  }
  moveTrains(s) {
    let n = 0; this.trains.length = 0; const a = ZONES[METRO].s0, b = ZONES[CROSS].s0, F = floorAt(a + 5) - 1.12;
    if (this.seen[METRO]) for (const e of [-1, 1]) { const v = 24, L1 = 1000, u = (this.time * v + (e > 0 ? 0 : 480)) % L1, head = e > 0 ? a - 120 + u : b + 120 - u; this.trains.push(head - e * COACH * 2.5); for (let i = 0; i < 5; i++) { const q = head - e * i * COACH; if (q < a + 1 || q > b - 1) continue; this.put(this.train, q, e * 25.35, F, e < 0, n++); } }
    this.train.count = n; this.train.visible = n > 0; if (n) this.train.instanceMatrix.needsUpdate = true; void s;
  }
  // ---------------------------------------------------------------- what can be seen from where
  see(s) {
    const S = this.seen, h = this.sHero === undefined ? s : this.sHero; S.fill(true);
    for (const z of [METRO, MUSEUM]) { const a = ZONES[z].s0, b = ZONES[z + 1].s0, hit = (q, r) => q > a - r && q < b + r; if (!hit(s, 95) && !hit(h, 95)) { S[z] = false; continue; } if (s > a && s < b) for (let k = 0; k < S.length; k++) if (k !== z) S[k] = (k === z - 1 && Math.min(s, h) < a + 80) || (k === z + 1 && Math.max(s, h) > b - 80); }
  }
  updateMore(dt, s, camera, f) {
    this.camAt = camera.position; const K = skyAt(s, this.skyK || (this.skyK = {})), T = this.level.features.great; this.u.lit.value = K.lit; if (!LOOKS.neon) this.u.wake.value.z += (wakeDay(this.sHero || 0, K.lit) - this.u.wake.value.z) * Math.min(1, dt * 2 + (this.left > 9 ? 1 : 0));
    this.moveCars(s); this.moveTrains(s);
    const l = Math.hypot(T.x - camera.position.x, T.z - camera.position.z), on = s > S_END - 560 && l < 470; this.tower[0].visible = on && l < 170; this.tower[1].visible = on && l >= 170;
    this.works.show(clamp((s - (S_END - 210)) / 110, 0, 1));
    const z = this.zone; this.birds.visible = !LOOKS.neon && z !== METRO && z !== MUSEUM && z !== GARAGE && s < 6900;
    if (this.birds.visible) { const p = this.C.toWorld(s + 70, 0), y = this.C.W(s) + 30; this.updateBirds([{ r: 40, y, w: 0.1, a0: 0, cx: p.x, cz: p.z }, { r: 66, y: y + 12, w: -0.06, a0: 2, cx: p.x + 20, cz: p.z - 30 }]); }
    void f;
  }
}
CityWorld.prototype.K = KIT;
const DOORS = [[1317.6, 11.5, 14.2], [1982.4, 11.5, 14.2], [5267.6, 11, 19.4], [5922.4, 11, 19.4]];
const STAR = Array.from({ length: 10 }, (_, k) => { const a = U + k * Math.PI / 5, r = k % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; });

/** a coach of the underground: its way on is +z */
function coach(B, D) {
  const w = 2.75, h = 3.3, l = COACH - 0.5; B.shade(1).rim('#ffffff'); B.p(L.steel, '#f0f4f8', 0.3, 0.5).at(0, 0.62 + h / 2, 0).slab(w, h, l, 0.3, { t: 4 }); B.p(0, '#c8242c', 0.35).at(0, 1.16, 0).box(w + 0.03, 0.5, l - 0.5, 0); B.p(0, '#ffc21c', 0.35).at(0, 3.62, 0).box(w + 0.03, 0.16, l - 0.5, 0); B.p(...DARK).at(0, 0.36, 0).box(w * 0.8, 0.56, l * 0.9, 0.02); B.p(...IRON); for (const z of [-0.36, 0.36]) for (const e of [-0.06, 0.06]) for (const s of [-1, 1]) B.at(s * 0.75, 0.36, (z + e) * l, 0, 0, U).cyl(0.4, 0.4, 0.16, 0.03, D ? 14 : 8);
  for (const s of [-1, 1]) { for (let k = 0; k < 6; k++) { const z = (k - 2.5) * l * 0.155; B.p(0, k % 2 ? '#ffeec8' : '#fff6e0', 0.2, 0, 1.7).at(s * (w / 2 + 0.012), 2.6, z, s * U); pic(B, l * 0.115, 1.1); if (D) { B.p(...CHROME).at(s * (w / 2 + 0.014), 2.6, z + l * 0.078, s * U); pic(B, 0.12, 2.5); } } B.p(L.signs, '#ffffff', 0.4, 0, 1.2).at(s * (w / 2 + 0.014), 3.42, 0, s * U); pic(B, 1.6, 0.26, part(5, 2, 6, 0.02)); }
  for (const e of [-1, 1]) { B.p(0, '#1c2c40', 0.1, 0.4).at(0, 2.7, e * (l / 2 + 0.012), e > 0 ? 0 : Math.PI); pic(B, w * 0.72, 1.2); B.p(0, e > 0 ? '#fff6d8' : '#ff3a2c', 0.3, 0, 3); for (const s of [-1, 1]) { B.at(s * w * 0.3, 1.3, e * (l / 2 + 0.03), e > 0 ? 0 : Math.PI, U).disc(0.17, 0, 12, 1); B.lamp(0, 0.2, 0, e > 0 ? '#fff0c8' : '#ff4a3a', 1.6); } B.p(...IRON).at(0, 0.8, e * (l / 2 + 0.1)).box(0.4, 0.3, 0.5, 0.04); } void TAU; B.at();
}
