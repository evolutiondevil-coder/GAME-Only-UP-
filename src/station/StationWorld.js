// THE SPACE STATION: the world of it. The machinery is that of all long ways
// that are lit by their own lamps (trail/TrailWorld.js); here is what makes it
// a station: its light, who builds what, the round doors between its places,
// the dust in the air, and the star gate at the end of the mast.
import * as THREE from 'three';
import { TrailWorld } from '../trail/TrailWorld.js';
import { prepareKeys } from '../real/RealWorld.js';
import { makeCloth, poleGeometry, poleMaterial } from '../real/flag.js';
import { poleSolid } from '../flagPole.js';
import { addSolid, extentAlong } from '../level.js';
import { STATION, ZONES, S_END, BENDS, DOOR, OUT, stationZoneAt, HANGAR, LIVING, GREEN, LAB, SPACE, ROBOT, RING, REACTOR, CONTROL, MAST } from './stationConfig.js';
import { stationTexture, FX, L } from './stationTex.js';
import { TAU, U, part, pic, LIGHT, CHROME, neonRing, lamp } from './stationKit.js';
import { partsFor } from './stationParts.js';
import { pieceFor, padFor, moverFor, ghostFor, armFor, bogieFor, rimFor, ropeFor, cableFor, handleFor, idolFor, extras, LANG } from './stationPieces.js';
import { decorFor } from './stationProps.js';
import { planScene } from './stationScene.js';
import { buildGround, vaultAt, doorRing, doorLeaf, BACK } from './stationHull.js';
import { spaceDome } from './stationSky.js';

const V3 = THREE.Vector3;
// ---------------------------------------------------------------- the light. sun, how strong, surroundings, haze, how thick, exposure; where the sun stands against the way on (degrees), how high
const AIR = {
  [HANGAR]: ['#ffe4c4', 1.9, 0.95, '#1c222c', 0.0022, 0.92, -50, 52], [LIVING]: ['#ffe0bc', 1.8, 1.0, '#33261f', 0.0022, 0.9, 40, 56], [GREEN]: ['#ffeef8', 1.9, 1.0, '#2a2038', 0.0026, 0.92, -40, 54], [LAB]: ['#eafaff', 1.8, 1.0, '#1c2c38', 0.0020, 0.88, 44, 56], [SPACE]: ['#fff6e8', 3.4, 0.6, '#04060c', 0.0004, 0.9, -46, 34],
  [ROBOT]: ['#ffdcac', 1.8, 0.95, '#241c14', 0.0024, 0.94, 42, 54], [RING]: ['#f0dcff', 1.7, 1.0, '#1c1438', 0.0024, 0.95, -40, 56], [REACTOR]: ['#ffc898', 1.7, 0.95, '#28140e', 0.0030, 0.95, 40, 56], [CONTROL]: ['#dce8ff', 1.8, 1.0, '#101c38', 0.0022, 0.93, -44, 52], [MAST]: ['#f6f0ff', 3.2, 0.65, '#06050e', 0.0003, 0.92, 128, 38],
};
const headAt = (s) => BENDS.reduce((h, [m, l, w]) => { const t = Math.max(0, Math.min(1, (s - m + l / 2) / l)); return h + w * t; }, 0);
export const SUN_SIGN = -1;
let was = null;
const KEYS = prepareKeys(ZONES.flatMap((q, z) => {
  const [sun, sunI, env, fog, fogD, exp, off, elev] = AIR[z], e = z + 1 < ZONES.length ? ZONES[z + 1].s0 : S_END; let azim = (headAt((q.s0 + e) / 2) * 180) / Math.PI * SUN_SIGN + off; if (was !== null) { while (azim - was > 180) azim -= 360; while (azim - was < -180) azim += 360; } was = azim;
  const o = { elev, azim, turb: 2, ray: 1, mie: 0.004, mieG: 0.8, cov: 0.3, sun, sunI, env, fog, fogD, exp, z }; return [{ y: z ? q.s0 + 25 : -100, ...o }, { y: z + 1 < ZONES.length ? ZONES[z + 1].s0 - 25 : S_END + 100, ...o }];
}));
// what whirls where one is lifted: [picture, so many cells a side, colour, how bright, a bubble]
const WHIRL = { [LIVING]: [L.quilt, 4, '#ffe8c8', 1.1, 0], [GREEN]: [L.ferns, 2, '#d8ffc0', 1.1, 0] };
const box = (s, w, h, d, x, y, z, c, e = 1, side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(e), side })); m.position.set(x, y, z); s.add(m); };
const ROOM = ['#7a808c', '#a89078', '#80a090', '#98aeb8', '#05070e', '#6a6050', '#4a4488', '#5c443c', '#3a4c78', '#06060f'];

const KIT = {
  LANG, KEYS, DRAW: STATION.DRAW, SIDE: STATION.SIDE, ZONES, S_END, zoneAt: stationZoneAt, WAKE: [52, 130, 0.42], HALO_FAR: 0.0045, IDOLS: 1, IDOL_C: 0x7affd0, MAST: 0, FACE: Math.PI, BAR: STATION.ZIP.BAR, PLANKS: 2, map: 'station', fx: FX,
  texture: stationTexture, sky: spaceDome, plan: (C, roofAt) => planScene(C, roofAt), ground: buildGround,
  partsFor, pieceFor, moverFor, padFor, ghostFor, armFor, bogieFor, rimFor, ropeFor, cableFor, handleFor, idolFor, decorFor, extras,
  WHIRL: (z) => WHIRL[z] || [0, 1, LIGHT[z], 1.2, 1],
  envKey: (z) => z,
  envScene(z) {
    const s = new THREE.Scene(), out = OUT.has(z);
    if (out) { box(s, 90, 90, 90, 0, 0, 0, ROOM[z], 1, THREE.BackSide); box(s, 80, 2, 80, 0, -34, 0, '#3a7ae0', 1.5); box(s, 12, 12, 1, -14, 24, 30, '#fff4e0', 26); for (let k = 0; k < 30; k++) { const a = k * 2.4, y = -14 + (k * 11) % 44, r = 34; box(s, 0.8, 0.8, 0.8, Math.cos(a) * r, y, Math.sin(a) * r, '#ffffff', 5); } return s; }
    box(s, 60, 34, 60, 0, 11, 0, ROOM[z], 0.62, THREE.BackSide); box(s, 60, 0.2, 60, 0, -5, 0, '#20242c', 0.8); for (const x of [-9, 9]) for (let k = 0; k < 4; k++) box(s, 1.6, 0.3, 7, x, 23, -20 + k * 13, LIGHT[z], 11); for (let k = 0; k < 10; k++) { const a = k * TAU / 10; box(s, 1, 9, 1, Math.cos(a) * 25, 6, Math.sin(a) * 25, LIGHT[z], 3.4); } box(s, 0.5, 12, 22, 28, 10, 4, '#a8c8ff', 2.2); return s;
  },
  hemi(h, s) { const z = s.z; if (z !== undefined && OUT.has(z)) { h.color.set('#8ea0c8'); h.groundColor.set('#3a6ac8'); h.intensity = 0.85; return; } h.color.copy(s.fogC).lerp(new THREE.Color('#e4ecff'), 0.6).multiplyScalar(1.5); h.groundColor.copy(s.fogC).lerp(new THREE.Color('#c0b8b0'), 0.4); h.intensity = 1.0; },
};

export class StationWorld extends TrailWorld {
  skyKeys() { return KEYS; }

  // ---------------------------------------------------------------- the ground under one, and where the camera may go
  groundAt(x, z, hint = -1) { const p = this.C.project(x, z, hint); this.gh = p.i; const F = this.C.W(p.s); return OUT.has(stationZoneAt(p.s)) ? F : F + (Math.abs(p.d) > this.C.halfW(p.s) + 0.4 ? 60 : 0); }
  floorAt(x, y, z, hint = -1) { const p = this.C.project(x, z, hint); this.gh = p.i; return this.C.W(p.s) - (OUT.has(stationZoneAt(p.s)) ? 7 : 0); }
  inside(x, y, z) {
    const p = this.C.project(x, z, this.camHint === undefined ? -1 : this.camHint); this.camHint = p.i; const k = stationZoneAt(p.s), F = this.C.W(p.s), a = Math.abs(p.d);
    for (const j of [k, k + 1]) if (j > 0 && j < ZONES.length && Math.abs(p.s - ZONES[j].s0) < 1.1 && Math.hypot(p.d, y - ZONES[j].floor - DOOR.y) > DOOR.r - 0.55) return true;
    if (OUT.has(k)) return false;
    return y < F + 0.45 || a > 18.9 || y > F + vaultAt(a) - 2.6;
  }

  // ---------------------------------------------------------------- the star gate
  buildGoal() {
    const g = this.level.goal, top = g.y + g.hy, group = this.goalGroup = new THREE.Group(), o = this.flagOut(g), off = Math.max(0, (g.shape === 'cyl' ? g.r : extentAlong(g, o.x, o.z)) - 1.5), f = this.C.frame(g.s || S_END), x = g.x + f.tx * off, z = g.z + f.tz * off, yaw = Math.atan2(-f.tx, -f.tz), R = 11, G = 13.5;
    group.position.set(x, top, z);
    const m = this.meshOf((B) => { // the key: a cell of the station as tall as a man on its stand
      B.rim('#ffffff').p(L.panel, '#dcd8ff', 0.35, 0.3).at().lathe([[1.0, 0], [1.0, 0.5], [0.7, 0.8]], 26, { nu: 5 }); B.disc(0.7, 0.8, 26); neonRing(B.at(), true, 1.012, 0.26, '#a8a0ff', 0.12, 26);
      B.p(...CHROME).at(0, 1.0, 0).cyl(0.5, 0.42, 0.4, 0.04, 20); B.at(0, 2.5, 0).cyl(0.42, 0.5, 0.4, 0.04, 20); B.rim('#c8fff0').p(L.batt, '#7affd0', 0.3, 0, 1.5).at(0, 1.75, 0).cyl(0.4, 0.4, 1.1, 0, 20, { nu: 1, v1: 1 }); lamp(B, 0, 1.75, 0, '#7affd0', 0.1, 4); B.at();
      // the gate stands behind it, as high as a house
      B.base(0, G * 0.62, G, Math.PI); const n = 60; B.at(0, 0, 0, 0, U); B.rim('#ffffff').p(L.panel, '#8a88c8', 0.3, 0.55).lathe([[R, -0.9], [R + 2.2, -0.7], [R + 2.4, 0], [R + 2.2, 0.7], [R, 0.9], [R - 0.2, 0], [R, -0.9]], n, { nu: 28, v1: 2 });
      for (const e of [-1, 1]) { B.p(0, '#a8a0ff', 0.4, 0, 3).at(0, 0, e * 0.86, 0, U).ring(R + 0.24, 0.11, n, 5); B.at(0, 0, e * 0.7, 0, U).ring(R + 2.16, 0.09, n, 5); for (let k = 0; k < 16; k++) { const a = k * TAU / 16, c = -Math.sin(a) * (R + 1.2), s = Math.cos(a) * (R + 1.2); B.p(L.glyph, '#ffffff', 0.4, 0, 2.8).at(c * (e > 0 ? 1 : -1), s, e * 0.86, e > 0 ? 0 : Math.PI, 0, e > 0 ? a : a); B.at(c, s, e * 0.87, e > 0 ? 0 : Math.PI, 0, e > 0 ? a : -a); pic(B, 1.5, 1.5, part(k % 8, 4, 2, 0.03)); } }
      for (let k = 0; k < 8; k++) { const a = (k + 0.5) * TAU / 8, c = Math.cos(a), s = Math.sin(a); B.p(L.greeb, '#c8c4f0', 0.4, 0.4).at(c * (R + 1.5), s * (R + 1.5), 0, 0, 0, a).slab(2.6, 1.9, 2.8, 0.14, { t: 2 }); for (const e of [-1, 1]) lamp(B, c * (R + 1.5), s * (R + 1.5), e * 1.46, '#d8d0ff', 0.26, 4); }
      for (const e of [-1, 1]) { B.p(L.panel, '#6a68a8', 0.4, 0.5).at().tube([[e * (R * 0.72), -R * 0.86, 0], [e * R * 0.9, -R * 1.5, 0], [e * R * 0.5, -R * 2.0, 0]], 1.0, 9, { t: 3 }); } B.p(L.greeb, '#8a88c8', 0.5, 0.4).at(0, -R * 2.0, 0).slab(R * 1.3, 2.2, 3.4, 0.2, { t: 3 }); B.base(0, 0, 0, 0);
    });
    m.rotation.y = Math.PI + yaw; group.add(m);
    // what is in it: nothing, until the hero comes
    this.gateK = { value: 0 };
    const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: this.uTime, uK: this.gateK }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT, uK; varying vec2 vP; float h(vec2 p) { return fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(p), h(p + vec2(1.0, 0.0)), f.x), mix(h(p + vec2(0.0, 1.0)), h(p + vec2(1.0, 1.0)), f.x), f.y); }
void main() { float r = length(vP) / ${R.toFixed(1)}, a = atan(vP.y, vP.x), sw = a + 3.0 / (r + 0.24) - uT * 0.8; vec2 q = vec2(cos(sw), sin(sw)) * (1.2 + 3.0 * r); float w = n(q * 1.7 + 9.0) * 0.6 + n(q * 4.1 - uT * 0.3) * 0.4; float open = smoothstep(r - 0.12, r + 0.12, uK * 1.15);
  vec3 c = mix(vec3(0.12, 0.1, 0.62), vec3(0.3, 0.85, 1.0), w) * (0.35 + 1.1 * w * w); c += vec3(0.9, 0.85, 1.0) * pow(max(0.0, 1.0 - r * 1.5), 3.0) * 1.4; c += vec3(0.6, 0.5, 1.0) * smoothstep(0.86, 1.0, r) * 0.9; c += vec3(1.0) * exp(-abs(r - uK * 1.15) * 26.0) * step(0.02, uK) * step(uK, 0.98) * 1.6; float st = step(0.985, h(q * 26.0)) * (0.5 + 0.5 * sin(uT * 5.0 + a * 40.0)); c += st * 1.6;
  gl_FragColor = vec4(c * 0.72 * open * smoothstep(0.0, 0.05, uK), 1.0);
  #include <colorspace_fragment>
}` });
    const portal = new THREE.Mesh(new THREE.CircleGeometry(R - 0.1, 64), pm); portal.position.set(f.tx * G, G * 0.62, f.tz * G); portal.rotation.y = yaw; portal.renderOrder = 3; group.add(portal);
    addSolid(this.level, { shape: 'cyl', r: 1.0, hy: 1.35, x, y: top + 1.35, z, type: 'cairn' });
    const px = f.tx * 0.1 - f.tz * 1.9, pz = f.tz * 0.1 + f.tx * 1.9;
    poleSolid(this.level, x + px, top, z + pz, 7, 0.12);
    const pole = new THREE.Mesh(poleGeometry(undefined, 0, { h: 7, r: 0.08 }), poleMaterial()); pole.castShadow = true; pole.position.set(px, 0, pz); group.add(pole);
    const { mesh: cloth, t } = makeCloth({ w: 2.6, h: 1.7, color: 0x4a5ac8, gold: true, wind: 1 }); cloth.position.set(px + 0.08, 6.8, pz); cloth.castShadow = true; group.add(cloth);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xb0a8ff, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); beacon.position.set(0, 1.9, 0); beacon.scale.setScalar(6); group.add(beacon);
    group.visible = false; this.scene.add(group);
    this.goal = { cloth, sh: { t }, beacon };
  }

  // ---------------------------------------------------------------- the doors, and dust in the air
  buildMore() {
    const C = this.C, D = !this.low; this.doors = [];
    for (let k = 1; k < ZONES.length; k++) {
      const s = ZONES[k].s0, p = C.toWorld(s, 0), f = C.frame(s), g = new THREE.Group(); g.position.set(p.x, ZONES[k].floor + DOOR.y, p.z); g.rotation.y = Math.atan2(-f.tx, -f.tz);
      const ring = this.meshOf((B) => doorRing(B, D, k), this.matSide), leaves = [-1, 1].map((e) => this.meshOf((B) => doorLeaf(B, D, k, e), this.matSide)); for (const m of [ring, ...leaves]) { m.castShadow = false; g.add(m); } this.scene.add(g); this.doors.push({ k, s, g, leaves, o: 0 });
    }
    const n = this.low ? 90 : 220, P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: this.uTime, uPx: this.u.px, uC: { value: new THREE.Color('#ffffff') } }, vertexShader: 'uniform float uT, uPx; varying float vA; void main() { vec3 S = vec3(26.0, 16.0, 26.0), p = position * S + vec3(sin(uT * 0.2 + position.y * 40.0), uT * 0.12, cos(uT * 0.17 + position.x * 40.0)) * 0.6; p = mod(p - cameraPosition, S) - S * 0.5 + cameraPosition; vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z; vA = smoothstep(0.6, 3.0, d) * (1.0 - smoothstep(8.0, 13.0, d)) * (0.4 + 0.6 * position.x); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.5, 0.045 * uPx / max(0.4, d)); }', fragmentShader: 'uniform vec3 uC; varying float vA; void main() { float r = 1.0 - min(1.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(uC * vA * r * 0.55, 1.0); }' });
    this.dust = new THREE.Points(g, m); this.dust.frustumCulled = false; this.dust.renderOrder = 6; this.scene.add(this.dust); this.dustC = LIGHT.map((c) => new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.5));
  }
  see(s) {
    const S = this.seen, z = stationZoneAt(s), h = this.sHero === undefined ? s : this.sHero; S.fill(false); S[z] = true; S[stationZoneAt(h)] = true;
    for (const d of this.doors) { const near = Math.abs(h - d.s) < DOOR.near; d.go = near ? 1 : 0; if (d.o > 0.004 || (near && this.doorDt === undefined)) { if (d.k === z) S[z - 1] = true; if (d.k === z + 1) S[z + 1] = true; } }
  }
  updateMore(dt, s) {
    this.doorDt = dt;
    for (const d of this.doors) { const v = Math.abs(s - d.s) < 330 && (this.seen[d.k] || this.seen[d.k - 1]); d.g.visible = v; if (d.go && !d.was && this.onDoor) this.onDoor(d); d.was = d.go; if (d.o !== d.go) { d.o = d.go > d.o ? Math.min(1, d.o + dt / 0.9) : Math.max(0, d.o - dt / 0.9); const e = d.o * d.o * (3 - 2 * d.o); d.leaves.forEach((m, i) => { m.position.x = (i ? 1 : -1) * e * (DOOR.r + 0.2); m.visible = e < 0.999; }); } }
    for (const e of this.grounds) if (e.lod && e.m.visible) { const near = s > e.a - 74 && s < e.b + 74; e.m.visible = near === (e.lod === 1); }
    this.dome.tick(this.time, this.renderer.getPixelRatio()); this.dust.material.uniforms.uC.value.copy(this.dustC[this.zone]);
    const k = Math.max(0, Math.min(1, ((this.sHero || 0) - S_END + 74) / 60)); this.gateK.value += (k * k * (3 - 2 * k) - this.gateK.value) * Math.min(1, dt * 1.6);
  }
}
StationWorld.prototype.K = KIT;
void BACK;
