// The player's look: the chosen hero with a full body animation (run cycle
// with knees, elbows and torso twist, jump, double jump tuck, fall, landing
// crouch with the feet kept on the ground), a blob shadow (when real shadows
// are off), a landing guide and a soft ring for the double jump.
import * as THREE from 'three';
import { buildHero } from './characters.js';
import { animateQuad } from './animals.js';

function blobTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, 'rgba(0,0,0,0.85)');
  grd.addColorStop(0.6, 'rgba(0,0,0,0.45)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

const JOINTS = ['thL', 'knL', 'anL', 'thR', 'knR', 'anR', 'shLx', 'shLz', 'elL', 'shRx', 'shRz', 'elR', 'lean', 'twist', 'hipTwist', 'neck', 'roll'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const GA = new THREE.Vector3(), GB = new THREE.Vector3();
export class PlayerView {
  constructor(scene, { lights = true, blob = true, guideColor = 0x29f6ff, hero = 'alex', ghostMat = null } = {}) {
    this.scene = scene;
    this.holder = new THREE.Group();
    this.holder.rotation.order = 'YXZ';   // (the turn first, then a flip about the hero's own side axis)
    scene.add(this.holder);
    this.pose = {};
    for (const j of JOINTS) this.pose[j] = 0;
    this.ghostMat = ghostMat; // a ghost: one see-through material, no shadow, no guide
    this.setHero(hero);
    this.phase = 0; this.crouch = 0; this.crouchV = 0; this.tuck = 0; this.air = 0;
    this.showGuide = false; this.turntable = false; this.turnYaw = 0;
    this.bursts = [];
    if (ghostMat) return;

    if (lights) {
      // the neon world lights nothing itself (its shaders glow): the hero has a
      // small studio of their own, which turns with the camera (lightFrom): a warm
      // light over its shoulder, the city's cyan and pink on the edges from behind
      this.hemi = new THREE.HemisphereLight(0xe6e4ff, 0x5b2f86, 1.55);
      this.key = new THREE.DirectionalLight(0xfff0e2, 1.75);
      this.rimA = new THREE.DirectionalLight(0x38dcff, 1.5);
      this.rimB = new THREE.DirectionalLight(0xff4fc4, 1.3);
      scene.add(this.hemi, this.key, this.rimA, this.rimB);
      this.lightFrom(0);
    }

    this.useBlob = blob;
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24),
      new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, fog: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 2;
    scene.add(this.shadow);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0)]);
    this.guideMat = new THREE.LineDashedMaterial({ color: guideColor, dashSize: 0.18, gapSize: 0.14, transparent: true, opacity: 0.55, depthWrite: false });
    this.guide = new THREE.Line(lineGeo, this.guideMat);
    this.guide.computeLineDistances();
    this.guide.frustumCulled = false;
    scene.add(this.guide);
    this.targetRing = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 28),
      new THREE.MeshBasicMaterial({ color: guideColor, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    this.targetRing.rotation.x = -Math.PI / 2;
    this.targetRing.renderOrder = 3;
    scene.add(this.targetRing);

    this.bursts = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32),
        new THREE.MeshBasicMaterial({ color: guideColor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      scene.add(m);
      this.bursts.push({ m, t: 1 });
    }
    this.burstIdx = 0;

    this.phase = 0;
    this.crouch = 0;      // landing crouch (spring)
    this.crouchV = 0;
    this.tuck = 0;        // double-jump tuck timer
    this.cheer = -1;      // the finish: seconds into the cheer (-1: not cheering)
    this.cheerEnd = 0;    // an emote's short cheer ends here (0: the finish's, until stopped)
    this.wave = 0;        // an emote: seconds of waving left
    this.air = 0;         // time in the air
    this.showGuide = true;
    this.turntable = false;
  }

  // yaw: where the camera stands, seen from the hero (0: at +z)
  lightFrom(yaw) {
    if (!this.key || Math.abs(yaw - this.lightYaw) < 0.01) return;
    this.lightYaw = yaw;
    const at = (l, a, y) => l.position.set(Math.sin(yaw + a), y, Math.cos(yaw + a));
    at(this.key, 0.6, 1.0); at(this.rimA, 2.45, 0.5); at(this.rimB, -2.3, 0.35);
  }

  setHero(id) {
    if (this.rig) {
      this.holder.remove(this.rig.root);
      const mats = new Set();
      this.rig.root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material !== this.ghostMat) mats.add(o.material); if (o.skeleton) o.skeleton.dispose(); } });
      for (const m of mats) m.dispose();
    }
    this.heroId = id;
    this.rig = buildHero(id, this.outfit);
    if (this.ghostMat) {
      const old = new Set();
      this.rig.root.traverse((o) => { if (o.isMesh) { old.add(o.material); o.material = this.ghostMat; o.castShadow = o.receiveShadow = false; o.renderOrder = 5; } });
      for (const m of old) m.dispose();
    }
    this.holder.add(this.rig.root);
  }


  setContrast(on, base) {
    if (!this.guideMat) return;
    this.guideMat.color.set(on ? 0xffe14d : base);
    this.guideMat.opacity = on ? 1 : 0.55;
    this.targetRing.material.color.set(on ? 0xffe14d : base);
    this.targetRing.geometry.dispose();
    this.targetRing.geometry = on ? new THREE.RingGeometry(0.3, 0.48, 32) : new THREE.RingGeometry(0.34, 0.42, 28);
  }

  onJump() { this.crouchV -= 1.5; }
  onLand(impact) { this.crouchV += Math.min(5.5, 1.2 + impact * 0.22); this.tuck = 0; }
  // the finish: hop for joy with the arms up (the animals bounce and wag)
  // (kind: the player's look, cosmetics.js 'cheer': hops, a dance, a bow, ...)
  startCheer(kind = 'hop') {
    this.cheer = 0; this.cheerEnd = 0;
    // (the animals have no arms to dance, flex or bow with: they hop)
    this.cheerKind = this.rig && this.rig.quad && (kind === 'dance' || kind === 'flex' || kind === 'bow') ? 'hop' : kind;
  }
  stopCheer() { this.cheer = -1; this.cheerEnd = 0; }
  // the looks screen: a few seconds of a celebration
  previewCheer(kind) { this.startCheer(kind); this.cheerEnd = 4.2; }
  // an emote in multiplayer: a wave of the hand, or a short cheer (the animals: always the cheer)
  startEmote(kind) {
    if (kind === 'wave' && !this.rig.quad) { this.wave = 2.2; return; }
    if (this.cheer < 0) { this.cheer = 0; this.cheerEnd = 2.1; this.cheerKind = 'hop'; }
  }
  // where in the cheer: c how deep the crouch, a how high in the air (0..1),
  // hop the height off the ground, spin the turn on the third hop
  cheerPhase() {
    const t = this.cheer, T0 = 0.55, per = 0.68, H = this.rig.quad ? 0.32 : 0.45, K = this.cheerKind || 'hop';
    if (t < T0) return { yes: true, c: 0.45 * Math.min(1, t / 0.12), a: 0, hop: 0, spin: 0, flip: 0 };
    const u0 = t - T0;
    if (K === 'flip') {
      // a backflip every turn: down, up high, over backwards, land
      const P = 1.2, k = Math.floor(u0 / P), u = u0 / P - k;
      const w = clamp((u - 0.22) / 0.62, 0, 1), sm = w * w * w * (w * (w * 6 - 15) + 10);
      const c = u < 0.22 ? 0.6 * Math.min(1, u / 0.12) : u > 0.84 ? 0.6 * (1 - (u - 0.84) / 0.16) : 0;
      return { yes: false, c, a: Math.sin(Math.PI * w), hop: H * 2.2 * 4 * w * (1 - w), spin: 0, flip: -sm * Math.PI * 2, k, tuck: Math.sin(Math.PI * w) };
    }
    if (K === 'spin') return { yes: false, c: 0, a: 0.6, hop: 0.03 * Math.abs(Math.sin(u0 * 4)), spin: u0 * Math.PI * 2 / 0.85 * Math.min(1, u0 / 0.4), flip: 0, k: 0 };
    if (K === 'dance' || K === 'flex' || K === 'bow') return { yes: false, c: 0, a: 0, hop: K === 'dance' ? 0.05 * Math.abs(Math.sin(u0 * 7.5)) : 0, spin: 0, flip: 0, k: 0, u: u0 };
    const k = Math.floor(u0 / per), u = u0 / per - k;
    const w = clamp((u - 0.2) / 0.68, 0, 1), a = Math.sin(Math.PI * w);
    const c = u < 0.2 ? 0.55 : u > 0.88 ? (0.55 * (u - 0.88)) / 0.12 : 0;
    const sm = w * w * (3 - 2 * w);
    return { yes: false, c, a, hop: H * 4 * w * (1 - w), spin: k === 2 ? sm * Math.PI * 2 : 0, flip: 0, k };
  }

  cheerPose(time) {
    const T = {};
    for (const j of JOINTS) T[j] = 0;
    const q = this.cheerPhase(), c = q.c, a = q.a;
    const K = this.cheerKind || 'hop', u = q.u || 0;
    if (q.yes) {
      // "Yes!": one fist pumped up, the other pulled down
      Object.assign(T, { shRx: -2.35, shRz: -0.3, elR: -1.85, shLx: 0.3, shLz: 0.2, elL: -1.5, lean: 0.12, neck: -0.12, twist: -0.18 });
    } else if (K === 'dance') {
      // to a beat: arms pumping in turn, hips swaying, knees bouncing
      const b = Math.sin(u * 7.5), h = Math.sin(u * 3.75);
      Object.assign(T, {
        shLx: -1.2 - 1.1 * Math.max(0, b), shRx: -1.2 - 1.1 * Math.max(0, -b), shLz: 0.5, shRz: -0.5,
        elL: -1.3 + 0.6 * b, elR: -1.3 - 0.6 * b, roll: 0.16 * h, hipTwist: 0.3 * h, twist: -0.22 * h,
        thL: -0.25 * Math.max(0, h), knL: 0.35 + 0.3 * Math.abs(b), thR: -0.25 * Math.max(0, -h), knR: 0.35 + 0.3 * Math.abs(b), anL: -0.2, anR: -0.2,
        lean: 0.06, neck: -0.1 + 0.12 * Math.abs(b),
      });
      return T;
    } else if (K === 'flex') {
      // both arms up and curled: muscles, again and again
      const p = 0.5 + 0.5 * Math.sin(u * 5);
      Object.assign(T, {
        shLx: -1.35 - 0.2 * p, shRx: -1.35 - 0.2 * p, shLz: 1.05, shRz: -1.05, elL: -1.7 - 0.5 * p, elR: -1.7 - 0.5 * p,
        lean: -0.08 * p, neck: -0.2, thL: -0.12, thR: -0.12, knL: 0.2, knR: 0.2, anL: -0.05, anR: -0.05,
      });
      return T;
    } else if (K === 'bow') {
      // a deep bow, a hand on the heart, the other arm out wide; up, and again
      const P = 2.0, w = (u % P) / P, d = w < 0.5 ? Math.sin(Math.PI * w / 0.5 / 2) : w < 0.75 ? 1 : 1 - (w - 0.75) / 0.25;
      const e = d * d * (3 - 2 * d);
      Object.assign(T, {
        lean: 0.05 + 1.0 * e, neck: 0.15 * e, shRx: -0.75, shRz: 0.45, elR: -1.75,
        shLx: -0.4 * e, shLz: 0.25 + 0.95 * e, elL: -0.2, thL: -0.15 * e, thR: -0.15 * e, knL: 0.1, knR: 0.1,
      });
      return T;
    } else if (K === 'spin') {
      // a pirouette: arms up in an arch, one foot drawn up to the knee
      Object.assign(T, { shLx: -2.85, shRx: -2.85, shLz: 0.25, shRz: -0.25, elL: -0.6, elR: -0.6, thR: -0.55, knR: 1.5, anR: 0.3, thL: 0, knL: 0.05, lean: -0.04, neck: -0.15 });
      return T;
    } else if (K === 'flip') {
      // the tuck over the top of the flip, arms thrown up as it starts
      const tk = q.tuck || 0;
      Object.assign(T, {
        shLx: -2.6 + 1.6 * tk, shRx: -2.6 + 1.6 * tk, shLz: 0.4, shRz: -0.4, elL: -0.3 - 1.0 * tk, elR: -0.3 - 1.0 * tk,
        thL: -1.5 * tk, thR: -1.5 * tk, knL: 2.0 * tk, knR: 2.0 * tk, anL: 0.3 * tk, anR: 0.3 * tk, lean: 0.4 * tk, neck: -0.2 * tk,
      });
    } else {
      // both arms up in a V, waving at the top of each hop
      const wave = Math.sin(time * 13) * 0.14 * a;
      Object.assign(T, {
        shLx: -2.75 + c * 0.8, shRx: -2.75 + c * 0.8, shLz: 0.55 + wave, shRz: -0.55 + wave,
        elL: -0.25 - c * 0.9, elR: -0.25 - c * 0.9,
        thL: -0.4 * a, knL: 0.75 * a, anL: 0.3 * a,
        thR: -0.15 * a, knR: 0.5 * a, anR: 0.25 * a,
        lean: 0.04 - a * 0.1, neck: -0.32,
      });
    }
    T.thL -= c * 0.95; T.thR -= c * 0.95;
    T.knL += c * 1.75; T.knR += c * 1.75;
    T.anL -= c * 0.8; T.anR -= c * 0.8;
    T.lean += c * 0.5; T.neck -= c * 0.2;
    return T;
  }

  onDoubleJump(x, y, z) {
    this.tuck = 1;
    const b = this.bursts[this.burstIdx++ % this.bursts.length];
    b.t = 0; b.m.visible = true; b.m.position.set(x, y + 0.05, z);
  }

  // target pose for this frame
  target(dt, s, time) {
    if (this.cheer >= 0) return this.cheerPose(time);
    const T = {};
    for (const j of JOINTS) T[j] = 0;
    const k = clamp(s.speed / 6.2, 0, 1);
    if (s.grounded && !this.turntable) {
      if (s.speed > 0.25) this.phase += dt * (2.6 + s.speed * 1.0);
      const pL = this.phase, pR = this.phase + Math.PI;
      const leg = (p) => {
        const th = -Math.sin(p) * 0.78 * k;
        const kn = k * (0.22 + 1.2 * Math.pow(Math.max(0, Math.cos(p)), 1.5)) + (1 - k) * 0.06;
        const an = -(th + kn) * 0.85 + 0.35 * k * Math.max(0, Math.cos(p));
        return [th, kn, an];
      };
      [T.thL, T.knL, T.anL] = leg(pL);
      [T.thR, T.knR, T.anR] = leg(pR);
      T.shLx = Math.sin(pL) * 0.75 * k; T.shRx = Math.sin(pR) * 0.75 * k;
      T.shLz = 0.09 + 0.06 * k; T.shRz = -(0.09 + 0.06 * k);
      T.elL = -(0.18 + 1.15 * k) - 0.25 * k * Math.sin(pL);
      T.elR = -(0.18 + 1.15 * k) - 0.25 * k * Math.sin(pR);
      T.lean = 0.03 + 0.2 * k;
      T.twist = 0.2 * k * Math.sin(pL);
      T.hipTwist = -0.12 * k * Math.sin(pL);
      T.neck = -T.lean * 0.6;
      // idle: breathing and a little weight shift
      if (k < 0.1) {
        T.lean += Math.sin(time * 1.6) * 0.012;
        T.shLz += Math.sin(time * 1.6) * 0.015; T.shRz -= Math.sin(time * 1.6) * 0.015;
        T.roll = Math.sin(time * 0.7) * 0.025;
      }
    } else if (s.hang) {
      // ledge grab: hands on the edge, feet against the wall; then pull up and over
      const HANG = { shLx: -2.85, shRx: -2.85, shLz: 0.22, shRz: -0.22, elL: -0.3, elR: -0.3, thL: -0.55, knL: 1.0, anL: 0.25, thR: -0.35, knR: 0.8, anR: 0.25, lean: -0.08, neck: -0.35 };
      const PULL = { shLx: -1.9, shRx: -1.9, shLz: 0.3, shRz: -0.3, elL: -1.7, elR: -1.7, thL: 0.15, knL: 0.5, anL: 0.1, thR: -1.35, knR: 1.95, anR: 0.3, lean: 0.35, neck: -0.2 };
      const MANT = { shLx: -0.35, shRx: -0.35, shLz: 0.2, shRz: -0.2, elL: -0.25, elR: -0.25, thL: -0.2, knL: 0.9, anL: 0.0, thR: -0.9, knR: 1.3, anR: 0.1, lean: 0.45, neck: -0.1 };
      const u = s.hang === 'climb' ? s.hangK : 0;
      const sway = s.hang === 'hang' ? Math.sin(time * 9) * 0.08 : 0;
      const A = u < 0.5 ? HANG : PULL, B = u < 0.5 ? PULL : MANT, w = u < 0.5 ? u * 2 : (u - 0.5) * 2;
      for (const j of Object.keys(HANG)) T[j] = A[j] + (B[j] - A[j]) * w;
      T.thL += sway; T.thR -= sway;
      return T;
    } else if (s.hold === 'swing') {
      // a liana: both hands round it, over the head and well before it: the body
      // hangs behind it, not in it; legs together, trailing the swing a little
      const lag = clamp(-(s.swingW || 0) * 0.22, -0.35, 0.35), br = Math.sin(time * 2.1) * 0.04;
      Object.assign(T, { shLx: -2.25, shRx: -2.42, shLz: -0.2, shRz: 0.2, elL: -0.42, elR: -0.3,
        thL: -0.02 + lag + br, knL: 0.42, anL: 0.3, thR: 0.08 + lag - br, knR: 0.32, anR: 0.3, lean: 0.05, neck: -0.2 });
      return T;
    } else if (s.hold === 'zip') {
      // a zip line: both hands on the bar, elbows bent, knees drawn up a little
      const sw = Math.sin(time * 3.1) * 0.05;
      Object.assign(T, { shLx: -2.55, shRx: -2.55, shLz: 0.1, shRz: -0.1, elL: -0.75, elR: -0.75,
        thL: -0.62 + sw, knL: 1.05, anL: 0.35, thR: -0.48 - sw, knR: 0.9, anR: 0.35, lean: -0.1, neck: -0.12 });
      return T;
    } else if (s.dive > 0.5) {
      // falling a long way: arms and legs spread to the wind, the back arched, looking ahead
      const wb = Math.sin(time * 9) * 0.05, wc = Math.sin(time * 7.3 + 1) * 0.05;
      Object.assign(T, { shLx: -0.35 + wb, shRx: -0.35 + wc, shLz: 1.5 + wc, shRz: -1.5 - wb, elL: -1.05 + wb, elR: -1.05 - wc,
        thL: 0.32 + wc, knL: 0.95 + wb, anL: 0.5, thR: 0.26 - wb, knR: 1.05 + wc, anR: 0.5, lean: -0.22, neck: -0.62 });
      return T;
    } else if (s.glide) {
      // paraglider: hands up on the lines, legs dangling and swinging a little
      const sw = Math.sin(time * 2.4) * 0.1;
      Object.assign(T, { shLx: -2.75, shRx: -2.75, shLz: 0.17, shRz: -0.17, elL: -0.35, elR: -0.35,
        thL: 0.12 + sw, knL: 0.35, anL: 0.25, thR: 0.02 - sw, knR: 0.25, anR: 0.25, lean: 0.12, neck: -0.12 });
      return T;
    } else if (this.turntable) {
      T.shLz = 0.12; T.shRz = -0.12; T.elL = -0.2; T.elR = -0.2; T.knL = 0.08; T.knR = 0.08;
      T.anL = -0.08; T.anR = -0.08; T.lean = 0.02 + Math.sin(time * 1.6) * 0.012;
    } else {
      // airborne: rising pose -> falling pose
      const up = clamp((s.vy + 2) / 8, 0, 1);
      const rise = { thL: 0.35, knL: 0.55, anL: 0.3, thR: -0.95, knR: 1.35, anR: -0.2, shLx: -0.95, shLz: 0.35, elL: -0.7, shRx: 0.55, shRz: -0.3, elR: -0.5, lean: 0.12, neck: -0.05 };
      const wob = Math.sin(time * 7) * 0.12;
      const fall = { thL: -0.45 + wob * 0.5, knL: 0.75, anL: 0.2, thR: -0.15 - wob * 0.5, knR: 0.55, anR: 0.15, shLx: -0.35 + wob, shLz: 1.05, elL: -0.45, shRx: -0.35 - wob, shRz: -1.05, elR: -0.45, lean: -0.04, neck: 0.1 };
      for (const j of Object.keys(rise)) T[j] = fall[j] + (rise[j] - fall[j]) * up;
      if (this.tuck > 0) {
        const u = 1 - this.tuck;
        const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
        const w = sm(0, 0.18, u) * (1 - sm(0.62, 1, u));
        const tk = { thL: -1.35, knL: 2.0, anL: 0.4, thR: -1.25, knR: 2.05, anR: 0.4, shLx: -0.8, shLz: 0.45, elL: -1.2, shRx: -0.8, shRz: -0.45, elR: -1.2, lean: 0.38, neck: -0.25 };
        for (const j of Object.keys(tk)) T[j] += (tk[j] - T[j]) * w;
      }
    }
    // an emote: the right hand up, waving (standing)
    if (this.wave > 0 && s.grounded && s.speed < 1.5) {
      const w = Math.min(1, this.wave / 0.3, (2.2 - this.wave) / 0.2 + 0.2);
      T.shRx += (-2.75 - T.shRx) * w;
      T.shRz += (-0.45 + Math.sin(time * 11) * 0.38 - T.shRz) * w;
      T.elR += (-0.55 - T.elR) * w;
      T.neck += 0.05 * w;
    }
    // landing crouch: bend legs and arms
    const c = this.crouch;
    if (c > 0) {
      T.thL -= c * 0.95; T.thR -= c * 0.95;
      T.knL += c * 1.75; T.knR += c * 1.75;
      T.anL -= c * 0.8; T.anR -= c * 0.8;
      T.lean += c * 0.55; T.neck -= c * 0.3;
      T.shLx -= c * 0.4; T.shRx -= c * 0.4; T.elL -= c * 0.4; T.elR -= c * 0.4;
    }
    return T;
  }

  update(dt, s, groundY, time) {
    const r = this.rig;
    let hop = 0, spin = 0, flip = 0;
    if (this.wave > 0) this.wave = Math.max(0, this.wave - dt);
    // (an emote's cheer: over after a while, or at once when the hero runs or jumps)
    if (this.cheerEnd && (this.cheer >= this.cheerEnd || (!this.turntable && (!s.grounded || Math.hypot(s.vx, s.vz) > 1.2)))) { this.cheer = -1; this.cheerEnd = 0; }
    if (this.cheer >= 0) {
      this.cheer += dt;
      const q = this.cheerPhase();
      hop = q.hop; spin = q.spin; flip = q.flip || 0;
    }
    flip += s.pitch || 0;   // (falling from the top of a map: belly to the ground, see chuteRun.js)
    this.holder.rotation.z = s.roll || 0;
    this.holder.position.set(s.x, s.y + hop, s.z);
    this.holder.rotation.y = (this.turntable ? this.turnYaw : s.facing) + spin;
    // (a backflip turns the hero over about the middle of the body)
    // a liana: the body hangs along it (turned about the hands, see grip below)
    if (s.hold === 'swing' || this.gripW > 0) this.tiltNow = s.hold === 'swing' ? s.tilt || 0 : this.tiltNow || 0;
    const tilt = (this.tiltNow || 0) * (this.gripW || 0);
    this.holder.rotation.x = flip - tilt;
    if (tilt) {
      // (turned about the hands, not the feet: the hands stay where they hold)
      const hp = r.quad ? 0.6 : 1.95, yaw = this.holder.rotation.y, dz = hp * Math.sin(tilt);
      this.holder.position.x += dz * Math.sin(yaw); this.holder.position.z += dz * Math.cos(yaw);
      this.holder.position.y += hp * (1 - Math.cos(tilt));
    }
    if (flip) {
      const hc = r.quad ? 0.3 : 0.95, yaw = this.holder.rotation.y, dz = -hc * Math.sin(flip);
      this.holder.position.x += dz * Math.sin(yaw); this.holder.position.z += dz * Math.cos(yaw);
      this.holder.position.y += hc * (1 - Math.cos(flip));
    }
    const speed = Math.hypot(s.vx, s.vz);
    const st = { ...s, speed };
    this.speedNow = this.turntable ? 0 : speed; this.airNow = !s.grounded && !s.hang && !this.turntable;

    // springs in small fixed steps: stable even after a long frame
    for (let rem = Math.min(dt, 0.1); rem > 1e-6; rem -= 1 / 240) {
      const h = Math.min(rem, 1 / 240);
      this.crouchV += (-150 * this.crouch - 17 * this.crouchV) * h;
      this.crouch += this.crouchV * h;
    }
    this.crouch = clamp(this.crouch, 0, 0.55);
    if (this.crouch === 0 && this.crouchV < 0) this.crouchV = 0;
    if (this.tuck > 0) this.tuck = Math.max(0, this.tuck - dt / 0.6);
    this.air = s.grounded ? 0 : this.air + dt;

    if (r.quad) animateQuad(r, this, dt, st, time);
    else this.poseHuman(dt, st, time);
    this.grip(dt, s);

    if (r.update) r.update(dt, time, st);
    if (this.ghostMat) return;
    this.updateHelpers(dt, s, groundY, time);
  }

  // Holding a liana or a zip line's bar (s.grip: the point in the world the
  // hands hold): the body is moved so that the hands are right there, whatever
  // the hero's size; in and out over a moment (no jump at the catch or the let-go)
  grip(dt, s) {
    const on = !!s.grip && !this.turntable;
    this.gripW = clamp((this.gripW || 0) + (on ? dt / 0.12 : -dt / 0.18), 0, 1);
    if (!this.gripW) { this.gripOff = null; return; }
    const r = this.rig, h = this.holder;
    const A = r.quad ? r.legs.LF.p : r.arms.L.hand, B = r.quad ? r.legs.RF.p : r.arms.R.hand;
    if (!A || !B) return;
    const o = this.gripOff || (this.gripOff = new THREE.Vector3());
    if (on) {
      h.updateMatrixWorld(true);
      const a = A.localToWorld(GA.set(0, r.quad ? -0.02 : -0.06, 0)), b = B.localToWorld(GB.set(0, r.quad ? -0.02 : -0.06, 0));
      o.set(s.grip.x - (a.x + b.x) / 2, s.grip.y - (a.y + b.y) / 2, s.grip.z - (a.z + b.z) / 2);
      if (o.length() > 2) o.setLength(2);   // (never far off: a rig without hands where they should be)
    }
    const w = this.gripW * this.gripW * (3 - 2 * this.gripW);
    h.position.addScaledVector(o, w);
  }

  // the human skeleton: blend towards the target pose, keep a foot on the ground
  poseHuman(dt, s, time) {
    const r = this.rig;
    const T = this.target(dt, s, time);
    const P = this.pose;
    const rate = s.grounded ? 22 : this.tuck > 0 || s.hang ? 20 : 11;
    const a = 1 - Math.exp(-dt * rate);
    for (const j of JOINTS) P[j] += (T[j] - P[j]) * a;

    r.thL.rotation.x = P.thL; r.knL.rotation.x = P.knL; r.anL.rotation.x = P.anL;
    r.thR.rotation.x = P.thR; r.knR.rotation.x = P.knR; r.anR.rotation.x = P.anR;
    r.thL.rotation.z = 0.03; r.thR.rotation.z = -0.03;
    r.shL.rotation.x = P.shLx; r.shL.rotation.z = P.shLz; r.elL.rotation.x = P.elL;
    r.shR.rotation.x = P.shRx; r.shR.rotation.z = P.shRz; r.elR.rotation.x = P.elR;
    r.spine.rotation.x = P.lean; r.spine.rotation.y = P.twist; r.spine.rotation.z = P.roll;
    r.hips.rotation.y = P.hipTwist;
    r.neck.rotation.x = P.neck; r.neck.rotation.y = -P.twist * 0.6;

    // keep the lower foot on the ground while grounded
    const ext = (th, kn) => r.thighLen * Math.cos(th) + r.shinLen * Math.cos(th + kn) + r.ankleH;
    const reach = Math.max(ext(P.thL, P.knL), ext(P.thR, P.knR));
    const hy = (s.grounded || this.turntable) ? reach : r.hipY - (r.hipY - reach) * 0.3;
    r.hips.position.y = hy + 0.02;
  }

  // blob shadow, landing guide, double-jump rings
  updateHelpers(dt, s, groundY, time) {
    const has = groundY > -1e8;
    const h = has ? s.y - groundY : 0;
    this.shadow.visible = this.useBlob && has;
    if (this.shadow.visible) {
      this.shadow.position.set(s.x, groundY + 0.02, s.z);
      this.shadow.scale.setScalar(Math.max(0.35, 1 - h * 0.05));
      this.shadow.material.opacity = Math.max(0.25, 1 - h * 0.04);
    }
    const showGuide = this.showGuide && has && !s.grounded && h > 0.6;
    this.guide.visible = showGuide;
    this.targetRing.visible = showGuide;
    if (showGuide) {
      const pos = this.guide.geometry.attributes.position;
      pos.setXYZ(0, s.x, groundY, s.z);
      pos.setXYZ(1, s.x, s.y + 0.2, s.z);
      pos.needsUpdate = true;
      this.guide.computeLineDistances();
      this.targetRing.position.set(s.x, groundY + 0.03, s.z);
      this.targetRing.scale.setScalar(1 + 0.08 * Math.sin(time * 10));
    }

    for (const b of this.bursts) {
      if (b.t >= 1) continue;
      b.t = Math.min(1, b.t + dt * 2.6);
      b.m.scale.setScalar(1 + b.t * 3.2);
      b.m.material.opacity = (1 - b.t) * 0.7;
      if (b.t >= 1) b.m.visible = false;
    }
  }
}
