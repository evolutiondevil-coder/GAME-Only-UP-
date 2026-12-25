// THE NIGHT FAIR: the world of it. The machinery is that of all long ways that
// are lit by their own lamps (trail/TrailWorld.js); here is what makes it a
// fair: its light, its pictures, who builds what, and the fireworks.
import * as THREE from 'three';
import { TrailWorld } from '../trail/TrailWorld.js';
import { prepareKeys } from '../real/RealWorld.js';
import { makeCloth, poleGeometry, poleMaterial } from '../real/flag.js';
import { poleSolid } from '../flagPole.js';
import { addSolid, extentAlong } from '../level.js';
import { FAIR, ZONES, S_END, fairZoneAt, GATE, SWEET, CAROUSEL, GAMES, BUMPER, GHOST, FUN, SPLASH, COASTER, WHEEL } from './fairConfig.js';
import { fairTexture, FX, L } from './fairTex.js';
import { GOLD, bulbRing, STAR5 } from './fairKit.js';
import { partsFor } from './fairParts.js';
import { pieceFor, padFor, moverFor, ghostFor, armFor, bogieFor, rimFor, ropeFor, cableFor, handleFor, idolFor, extras, LANG } from './fairPieces.js';
import { decorFor } from './fairProps.js';
import { planScene } from './fairScene.js';
import { buildGround, nightDome } from './fairGround.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2;
// ---------------------------------------------------------------- the light: a moon that is almost a floodlight, and what the lamps throw back
const AIR = {
  [GATE]: ['#ffdfb8', 1.5, 0.95, '#3a2340', 0.0052, 0.95], [SWEET]: ['#ffd0e4', 1.5, 0.95, '#48203f', 0.0052, 0.95], [CAROUSEL]: ['#ffdcae', 1.55, 0.95, '#40261f', 0.0052, 0.95], [GAMES]: ['#d8fff0', 1.4, 0.95, '#123338', 0.0052, 0.95], [BUMPER]: ['#fff0c8', 1.5, 0.95, '#2c2a34', 0.0052, 0.95],
  [GHOST]: ['#c8ffc0', 1.25, 0.8, '#1a3026', 0.0084, 0.95], [FUN]: ['#f4d0ff', 1.5, 0.95, '#371c4c', 0.0052, 0.95], [SPLASH]: ['#c8ecff', 1.5, 1.0, '#123450', 0.0052, 0.95], [COASTER]: ['#ffd0a8', 1.5, 0.95, '#3c1f1c', 0.0050, 0.95], [WHEEL]: ['#e0dcff', 1.55, 1.0, '#241f58', 0.0046, 0.97],
};
const KEYS = prepareKeys(ZONES.flatMap((q, z) => { const [sun, sunI, env, fog, fogD, exp] = AIR[z], o = { elev: 56, azim: 300, turb: 2, ray: 1, mie: 0.004, mieG: 0.8, cov: 0.3, sun, sunI, env, fog, fogD, exp, z }; return [{ y: z ? q.s0 + 25 : -100, ...o }, { y: z + 1 < ZONES.length ? ZONES[z + 1].s0 - 35 : S_END + 100, ...o }]; }));
// what whirls where one is lifted: [picture, so many cells a side, colour, how bright, a bubble]
const WHIRL = { [SWEET]: [L.sprink, 6, '#ffd8e8', 1.2, 0], [FUN]: [L.confet, 4, '#ffffff', 1.2, 0], [SPLASH]: [0, 1, '#8ae8ff', 1, 1], [WHEEL]: [L.burst, 2, '#ffffff', 1.6, 0], [BUMPER]: [L.confet, 4, '#ffffff', 1.1, 0] };
const box = (s, w, h, d, x, y, z, c, e = 1, side = THREE.FrontSide) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(e), side })); m.position.set(x, y, z); s.add(m); };
const ENV = [['#ffc870', '#ff6a4a', '#ffe9b0'], ['#ff8ac0', '#ffe08a', '#8ae0f0'], ['#ffd080', '#ff8a5a', '#8ab0ff'], ['#5affd0', '#ffd23a', '#ff6a5a'], ['#ffe04a', '#5ac8ff', '#ff5a4a'], ['#8aff5a', '#c88aff', '#ffb03a'], ['#e06aff', '#5ae0ff', '#ffd23a'], ['#5ae0ff', '#ffe08a', '#ff8a6a'], ['#ff8a4a', '#ffd080', '#8ab8ff'], ['#ffd890', '#8a8aff', '#ff7ab0']];

const KIT = {
  LANG, KEYS, DRAW: FAIR.DRAW, SIDE: FAIR.SIDE, ZONES, S_END, zoneAt: fairZoneAt, WAKE: [46, 118, 0.34], HALO_FAR: 0.0045, IDOLS: 1, IDOL_C: 0xffcf55, MAST: 0, FACE: Math.PI, BAR: FAIR.ZIP.BAR, PLANKS: 2, map: 'fair', fx: FX,
  texture: fairTexture, sky: nightDome, plan: (C, roofAt) => planScene(C, roofAt), ground: buildGround,
  partsFor, pieceFor, moverFor, padFor, ghostFor, armFor, bogieFor, rimFor, ropeFor, cableFor, handleFor, idolFor, decorFor, extras,
  WHIRL: (z) => WHIRL[z] || [L.confet, 4, '#ffffff', 1.1, 0],
  envKey: (z) => z,
  envScene(z) { // a dark hall full of coloured lamps
    const s = new THREE.Scene(), C = ENV[z]; box(s, 60, 40, 60, 0, 10, 0, KEYS[z * 2].fog, 0.55, THREE.BackSide); box(s, 60, 0.2, 60, 0, -4, 0, '#141420', 0.7);
    for (let k = 0; k < 26; k++) { const a = k * 2.4, r = 16 + (k % 5) * 2.4, y = -2 + (k * 7) % 13; box(s, 1.2 + (k % 3), 0.9, 1.2 + (k % 3), Math.cos(a) * r, y, Math.sin(a) * r, C[k % 3], 9); }
    box(s, 9, 0.3, 9, -9, 24, 8, KEYS[z * 2].sun, 9); return s;
  },
  hemi(h, s) { h.color.copy(s.fogC).lerp(new THREE.Color('#b8c4ff'), 0.45).multiplyScalar(1.7); h.groundColor.copy(s.fogC).lerp(new THREE.Color('#ffb070'), 0.35); h.intensity = 1.05; },
};

export class FairWorld extends TrailWorld {
  skyKeys() { return KEYS; }
  buildGoal() {
    const g = this.level.goal, top = g.y + g.hy, group = this.goalGroup = new THREE.Group(), o = this.flagOut(g), off = Math.max(0, (g.shape === 'cyl' ? g.r : extentAlong(g, o.x, o.z)) - 1.5), f = this.C.frame(g.s || S_END), x = g.x + f.tx * off, z = g.z + f.tz * off, yaw = Math.atan2(-f.tx, -f.tz);
    group.position.set(x, top, z);
    const m = this.meshOf((B) => { // a golden ticket as large as a man on a drum of lights
      B.rim('#ffe9a8').p(L.strR, '#ffffff', 0.5).at().lathe([[1.0, 0], [1.0, 0.7], [0.86, 0.8]], 28, { nu: 4 }); B.p(...GOLD).disc(0.86, 0.8, 28); bulbRing(B, true, 1.012, 0.36, { S: 28, h: 0.24 });
      B.rim('#fff0b0', 0.35, 0.8).p(...GOLD).at(0, 2.1, 0, 0, 0, 0.12).slab(3.0, 1.9, 0.16, 0.05); for (const a of [0, Math.PI]) { B.p(L.goldt, '#ffffff', 0.35, 0.3, 0.9).at(0, 2.1, 0, a, 0, a ? -0.12 : 0.12).quad([-1.42, -0.88, 0.085], [1.42, -0.88, 0.085], [1.42, 0.88, 0.085], [-1.42, 0.88, 0.085]); } B.p(0, '#ffd23a', 0.35, 0, 2.4).at(0, 3.7, 0).cut(STAR5, 0.62, 0.62, 0.16); B.lamp(0, 0, 0, '#ffd23a', 4); B.at();
    });
    m.rotation.y = yaw; group.add(m);
    addSolid(this.level, { shape: 'cyl', r: 1.0, hy: 1.4, x, y: top + 1.4, z, type: 'cairn' });
    const px = f.tx * 0.1 - f.tz * 1.9, pz = f.tz * 0.1 + f.tx * 1.9;
    poleSolid(this.level, x + px, top, z + pz, 7, 0.12);
    const pole = new THREE.Mesh(poleGeometry(undefined, 0, { h: 7, r: 0.08 }), poleMaterial()); pole.castShadow = true; pole.position.set(px, 0, pz); group.add(pole);
    const { mesh: cloth, t } = makeCloth({ w: 2.6, h: 1.7, color: 0xd8202c, gold: true, wind: 1 }); cloth.position.set(px + 0.08, 6.8, pz); cloth.castShadow = true; group.add(cloth);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); beacon.position.set(0, 2.6, 0); beacon.scale.setScalar(7); group.add(beacon);
    group.visible = false; this.scene.add(group);
    this.goal = { cloth, sh: { t }, beacon };
  }
  // ---------------------------------------------------------------- fireworks over the last place: one draw, all of it worked out in the shader
  buildMore() {
    const N = this.low ? 6 : 10, K = this.low ? 72 : 150, n = N * K, a = new Float32Array(n * 4), g = new THREE.BufferGeometry(), w = this.level.features.wheels.find((q) => q.great);
    for (let i = 0; i < n; i++) { const y = 1 - 2 * ((i % K) + 0.5) / K, r = Math.sqrt(1 - y * y), e = (i % K) * 2.39996; a.set([Math.cos(e) * r, y, Math.sin(e) * r, Math.floor(i / K) + ((i * 0.618) % 1) * 0.98], i * 4); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(a, 4)); g.boundingSphere = new THREE.Sphere(new V3(), 1e5);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: this.uTime, uPx: this.u.px, uAt: { value: new V3() }, uK: { value: 0 } },
      vertexShader: `attribute vec4 seed; uniform float uT, uPx, uK; uniform vec3 uAt; varying vec3 vC;
float h(float x) { return fract(sin(x * 91.3458) * 47453.5453); }
void main() { float b = floor(seed.w), q = fract(seed.w), P = 4.2 + 1.6 * h(b), T = uT / P + h(b + 3.0), n = floor(T), t = fract(T) * P; float id = b * 17.0 + n; vec3 o = vec3((h(id) - 0.5) * 130.0, 34.0 + 42.0 * h(id + 1.0), (h(id + 2.0) - 0.5) * 130.0);
  float up = 1.1, k = max(0.0, t - up), kind = h(id + 5.0), R = 11.0 + 13.0 * h(id + 4.0); vec3 d = seed.xyz; if (kind > 0.72) { d.y *= 0.12; d = normalize(d); } else if (kind < 0.24) R *= 0.6 + 0.4 * step(0.5, q); float e = 1.0 - exp(-k * 2.3);
  vec3 p = uAt + o + d * R * e * (0.88 + 0.12 * q); p.y -= 2.6 * k * k * (0.7 + 0.3 * q); float a = (1.0 - smoothstep(1.3, 2.9, k)) * (0.65 + 0.35 * sin(uT * 30.0 + seed.w * 700.0) * step(1.2, k));
  if (t < up) { float f = t / up; p = uAt + vec3(o.x, mix(4.0, o.y, 1.0 - (1.0 - f) * (1.0 - f)), o.z) - vec3(0.0, q * 5.0 * (1.0 - f), 0.0); a = 0.5 * (1.0 - q); }
  float c = h(id + 7.0) + (kind > 0.45 ? step(0.5, q) * 0.4 : 0.0); vC = mix(0.55 + 0.45 * cos(6.2832 * (c + vec3(0.0, 0.33, 0.67))), vec3(1.0, 0.9, 0.7), exp(-k * 5.0)) * a * uK * 2.4;
  vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = max(3.0, (t < up ? 0.8 : 1.7) * uPx / max(1.0, -mv.z)); if (a * uK < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: 'varying vec3 vC; void main() { float r = 1.0 - min(1.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(vC * (r * r * 0.8 + 1.6 * pow(r, 6.0)), 1.0); }' });
    this.works = new THREE.Points(g, m); this.works.frustumCulled = false; this.works.renderOrder = 6; this.works.visible = false; this.scene.add(this.works); this.worksAt = w ? new V3(w.x, w.y - 18, w.z) : new V3();
    m.uniforms.uAt.value.copy(this.worksAt);
  }
  updateMore(dt, s, camera) {
    this.camAt = camera.position; const k = Math.max(0, Math.min(1, (s - 6380) / 120)); this.works.visible = k > 0; this.works.material.uniforms.uK.value = k;
  }
}
FairWorld.prototype.K = KIT;
void TAU;
