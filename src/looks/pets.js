// The companions (the look 'pet'): a small bird, a little star, a snowy owl
// that flies beside a hero, waits when they stop and is glad with them at the
// top. Made here of a few smooth rounds: one mesh, one draw; the wings beat in
// the vertex shader. Friends in a multiplayer room see it too (mp/remotes.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uberMaterial, uberAttrs } from '../heroes/paint.js';

// ---------------------------------------------------------------- the shapes
// every piece carries its colour, roughness and glow on its vertices, and
// aFlap: how much of a wing it is (0: the body; else the side it is on)
const C = new THREE.Color();
function paint(g, color, { rough = 0.75, glow = 0, tint = null, flap = 0 } = {}) {
  if (!g.index) { const ix = []; for (let i = 0; i < g.attributes.position.count; i++) ix.push(i); g.setIndex(ix); }
  g.deleteAttribute('uv');
  const n = g.attributes.position.count, p = g.attributes.position;
  const m = new THREE.MeshStandardMaterial({ color: glow ? 0x000000 : color, roughness: rough, emissive: glow ? color : 0, emissiveIntensity: glow || 1 });
  uberAttrs(g, m, 'std', n);
  m.dispose();
  if (tint) {   // (the colour by the place: (x, y, z, colour))
    const a = g.attributes[glow ? 'aEmis' : 'color'], k = glow || 1;
    for (let i = 0; i < n; i++) { C.set(color); tint(p.getX(i), p.getY(i), p.getZ(i), C); a.setXYZ(i, C.r * k, C.g * k, C.b * k); }
  }
  g.setAttribute('aFlap', new THREE.BufferAttribute(new Float32Array(n).fill(flap), 1));
  return g;
}
const T = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const put = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(T.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const ball = (rx, ry, rz, a = 14, b = 10) => new THREE.SphereGeometry(1, a, b).scale(rx, ry, rz);
/** a body turned round its own length (z): [z, y of the middle, half width, half height] along it */
function loft(rows, seg = 14) {
  const pos = [], ix = [], n = rows.length;
  // (the rows eased between: a smooth outline)
  const cv = [0, 1, 2, 3].map((k) => rows.map((r) => r[k])), at = (k, t) => { const a = cv[k], i = Math.min(n - 2, Math.floor(t)), f = t - i, p0 = a[Math.max(0, i - 1)], p1 = a[i], p2 = a[i + 1], p3 = a[Math.min(n - 1, i + 2)]; return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); };
  const R = (n - 1) * 3 + 1;
  for (let i = 0; i < R; i++) { const t = i / 3, z = at(0, t), y = at(1, t), w = Math.max(0.0005, at(2, t)), h = Math.max(0.0005, at(3, t)); for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI * 2; pos.push(Math.sin(a) * w, y + Math.cos(a) * h, z); } }
  for (let i = 0; i < R - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + ((k + 1) % seg); ix.push(a, a + seg, b, b, a + seg, b + seg); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}
/** a flat thing with a little body: an outline [[x, z]...], thick in the middle, bent by up(x, z) */
function plate(line, thick, up = () => 0, mid = null) {
  const c = mid || [line.reduce((s, p) => s + p[0], 0) / line.length, line.reduce((s, p) => s + p[1], 0) / line.length], pos = [], ix = [], n = line.length;
  for (const s of [1, -1]) {
    const o = pos.length / 3;
    pos.push(c[0], up(...c) + thick * s, c[1]);
    for (const r of [0.6, 1]) for (const [x, z] of line) { const X = c[0] + (x - c[0]) * r, Z = c[1] + (z - c[1]) * r; pos.push(X, up(X, Z) + thick * s * (r < 1 ? 0.75 : 0), Z); }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = o + 1 + i, b = o + 1 + j, A = a + n, B = b + n, f = s > 0 ? [o, a, b, a, A, B, a, B, b] : [o, b, a, a, B, A, a, b, B];
      ix.push(...f);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  // (whichever way round the outline goes: the top looks up)
  if (g.attributes.normal.getY(0) < 0) { const q = g.index; for (let i = 0; i < q.count; i += 3) { const t = q.getX(i); q.setX(i, q.getX(i + 1)); q.setX(i + 1, t); } g.computeVertexNormals(); }
  return g;
}
const flip = (line) => line.map(([x, z]) => [-x, z]);
const eyes = (x, y, z, r, white = 0) => [1, -1].flatMap((s) => [
  ...(white ? [paint(put(ball(white, white, white * 0.45, 12, 8), s * x, y, z, 0, s * 0.55), 0xffc928, { rough: 0.3 })] : []),
  paint(put(ball(r, r, r * 0.6, 10, 8), s * (x + (white ? 0.006 : 0)), y, z + (white ? white * 0.32 : 0), 0, s * 0.55), 0x0c0d12, { rough: 0.12 }),
  paint(put(ball(r * 0.32, r * 0.32, r * 0.32, 6, 5), s * (x + r * 0.15), y + r * 0.42, z + (white ? white * 0.5 : 0) + r * 0.55), 0xffffff, { rough: 0.2 }),
]);

// metres; +z the way it flies
const SHAPES = {
  // a bluetit's little cousin: blue above, a warm yellow belly, white cheeks
  bird: () => {
    const wing = [[0.035, 0.055], [0.12, 0.062], [0.19, 0.035], [0.225, -0.02], [0.18, -0.035], [0.17, -0.062], [0.125, -0.06], [0.11, -0.085], [0.035, -0.07]];
    const blue = 0x2f86d8, wt = (x, y, z, c) => { const t = Math.min(1, Math.max(0, (Math.abs(x) - 0.1) / 0.1)); c.lerp(new THREE.Color(0x173a78), t); if (z > 0.015 && Math.abs(x) > 0.07 && Math.abs(x) < 0.12) c.set(0xf4f8ff); };
    const up = (x) => 0.035 + 0.02 * Math.sin(Math.min(1, Math.abs(x) / 0.2) * Math.PI * 0.6);
    return [
      paint(loft([[-0.13, 0.012, 0.012, 0.01], [-0.1, 0.006, 0.042, 0.038], [-0.03, 0, 0.074, 0.07], [0.035, 0.006, 0.076, 0.076], [0.075, 0.03, 0.066, 0.07], [0.115, 0.05, 0.06, 0.062], [0.15, 0.05, 0.034, 0.036], [0.163, 0.048, 0.002, 0.002]]), blue, { tint: (x, y, z, c) => {
        const mid = 0.5 * (z > 0.06 ? 0.075 : 0);
        if (z > 0.075 && y < 0.062 && y > 0.022 && Math.abs(x) > 0.022 && z < 0.142) c.set(0xffffff);
        else if (y < mid - 0.006) c.set(0xffcf3f).lerp(new THREE.Color(0xfff0b8), Math.min(1, Math.max(0, (-0.03 - y) * 20)));
        else c.lerp(new THREE.Color(0x55b4f2), Math.min(1, Math.max(0, z * 5)));
      } }),
      paint(put(new THREE.ConeGeometry(0.016, 0.042, 8), 0, 0.044, 0.176, Math.PI / 2), 0xff9b2e, { rough: 0.45 }),
      ...eyes(0.041, 0.064, 0.13, 0.0135),
      paint(put(plate([[0.022, 0], [0.034, -0.1], [0.012, -0.088], [0, -0.108], [-0.012, -0.088], [-0.034, -0.1], [-0.022, 0]], 0.006), 0, 0.014, -0.105, 0.18), 0x1f62ad),
      paint(put(ball(0.012, 0.013, 0.036, 8, 6), 0, 0.111, 0.068, 0.55), 0x1f6fc4),
      paint(plate(wing, 0.007, up, [0.09, 0]), blue, { flap: 1, tint: wt }), paint(plate(flip(wing), 0.007, up, [-0.09, 0]), blue, { flap: -1, tint: wt }),
    ];
  },
  // a round five-pointed star with a face, small wings of light
  star: () => {
    const g = new THREE.SphereGeometry(1, 30, 20), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, y), q = Math.hypot(x, y), r = 0.094 + 0.052 * Math.pow(0.5 + 0.5 * Math.cos(5 * a), 1.5);
      p.setXYZ(i, Math.sin(a) * q * r, Math.cos(a) * q * r, z * 0.055);
    }
    g.computeVertexNormals();
    const wing = [[0.06, 0.012], [0.13, 0.03], [0.185, 0.02], [0.17, -0.005], [0.14, -0.02], [0.1, -0.026], [0.06, -0.018]], up = (x) => 0.02 + Math.abs(x) * 0.15;
    return [
      paint(g, 0xffd23a, { glow: 0.95, tint: (x, y, z, c) => c.lerp(new THREE.Color(0xff9a1f), Math.min(1, Math.max(0, (Math.hypot(x, y) - 0.05) * 11))) }),
      ...[1, -1].flatMap((s) => [
        paint(put(ball(0.0115, 0.017, 0.007, 10, 8), s * 0.03, 0.02, 0.05), 0x241a10, { rough: 0.15 }), paint(put(ball(0.004, 0.005, 0.003, 6, 5), s * 0.03 + 0.004, 0.027, 0.0562), 0xffffff, { rough: 0.2 }),
        paint(put(ball(0.014, 0.0085, 0.005, 8, 6), s * 0.054, -0.008, 0.044, 0, s * 0.3), 0xff7f6b, { rough: 0.8 }),
      ]),
      paint(put(new THREE.TorusGeometry(0.0145, 0.0034, 6, 12, Math.PI), 0, 0.002, 0.0535, 0, 0, Math.PI), 0x3a2412, { rough: 0.4 }),
      paint(plate(wing, 0.004, up, [0.12, 0]), 0xfff6c8, { flap: 1, glow: 0.9 }), paint(plate(flip(wing), 0.004, up, [-0.12, 0]), 0xfff6c8, { flap: -1, glow: 0.9 }),
    ];
  },
  // a snowy owl: white, a few dark bars, a round face with golden eyes
  owl: () => {
    const wing = [[0.05, 0.07], [0.15, 0.08], [0.25, 0.05], [0.305, -0.005], [0.27, -0.03], [0.265, -0.06], [0.215, -0.06], [0.2, -0.09], [0.15, -0.085], [0.13, -0.11], [0.05, -0.085]];
    const bar = (x, y, z, c) => { if (Math.sin(z * 95 + Math.abs(x) * 26) > 0.72 && Math.abs(x) > 0.08) c.set(0x5b6472); else if (Math.abs(x) > 0.2) c.lerp(new THREE.Color(0xc4d2e2), 0.4); };
    const up = (x) => 0.045 + 0.028 * Math.sin(Math.min(1, Math.abs(x) / 0.28) * Math.PI * 0.6);
    return [
      paint(loft([[-0.15, 0.01, 0.014, 0.01], [-0.12, 0.006, 0.055, 0.042], [-0.04, 0, 0.095, 0.086], [0.04, 0.004, 0.096, 0.09], [0.08, 0.028, 0.08, 0.08], [0.1, 0.05, 0.086, 0.084], [0.14, 0.066, 0.09, 0.086], [0.182, 0.066, 0.07, 0.068], [0.2, 0.064, 0.002, 0.002]], 18), 0xf6f9fd, { rough: 0.95, tint: (x, y, z, c) => {
        if (y > 0.02 && z < 0.07 && Math.sin(z * 120) * Math.cos(x * 70) > 0.62) c.set(0x6c7684); else if (z > 0.155) c.set(0xffffff);
      } }),
      ...[1, -1].map((s) => paint(put(ball(0.045, 0.049, 0.018, 14, 8), s * 0.036, 0.073, 0.178, 0, s * 0.42), 0xe4ebf4, { rough: 0.95 })),
      ...eyes(0.037, 0.079, 0.193, 0.0155, 0.026),
      paint(put(new THREE.ConeGeometry(0.0115, 0.034, 8), 0, 0.053, 0.206, 2.5), 0x2b2f38, { rough: 0.4 }),
      paint(put(plate([[0.04, 0], [0.062, -0.09], [0.03, -0.105], [-0.03, -0.105], [-0.062, -0.09], [-0.04, 0]], 0.008), 0, 0.008, -0.115, 0.12), 0xeaf0f7, { rough: 0.95, tint: (x, y, z, c) => { if (z < -0.185 && z > -0.2) c.set(0x6c7684); } }),
      paint(plate(wing, 0.009, up, [0.13, 0]), 0xf4f8fc, { rough: 0.95, flap: 1, tint: bar }), paint(plate(flip(wing), 0.009, up, [-0.13, 0]), 0xf4f8fc, { rough: 0.95, flap: -1, tint: bar }),
    ];
  },
};
// how each one flies: its wing beats (1/s), how far they go, how much it glides
const WAYS = { bird: { beat: 7.5, amp: 0.95, glide: 0.35, hinge: 0.035, size: 1.1 }, star: { beat: 9, amp: 0.6, glide: 0, hinge: 0.06, size: 1.05, spin: true }, owl: { beat: 3.2, amp: 0.8, glide: 0.55, hinge: 0.05, size: 1 } };
const shared = new Map();
function shapeOf(kind) {
  let g = shared.get(kind);
  if (!g) { const l = SHAPES[kind](); g = mergeGeometries(l); l.forEach((q) => q.dispose()); shared.set(kind, g); }
  return g;
}
function petMaterial(hinge) {
  const m = uberMaterial('std', true), base = m.onBeforeCompile, u = { uFlap: { value: 0 }, uHinge: { value: hinge } };
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    Object.assign(sh.uniforms, u);
    // a wing turns round its shoulder, the tip a little behind the rest
    sh.vertexShader = 'attribute float aFlap;\nuniform float uFlap;\nuniform float uHinge;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  float fa = aFlap * uFlap * (0.75 + 1.1 * abs(position.x)); float fc = cos(fa), fs = sin(fa);\n  objectNormal.xy = vec2(fc * objectNormal.x - fs * objectNormal.y, fs * objectNormal.x + fc * objectNormal.y);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  if (aFlap != 0.0) { vec2 fp = transformed.xy - vec2(aFlap * uHinge, 0.03); transformed.xy = vec2(fc * fp.x - fs * fp.y, fs * fp.x + fc * fp.y) + vec2(aFlap * uHinge, 0.03); }');
  };
  m.customProgramCacheKey = () => 'pet';
  m.userData.flap = u.uFlap;
  return m;
}

/** a companion's mesh alone (for a picture of it); .flap(angle) */
export function petMesh(kind) {
  const m = new THREE.Mesh(shapeOf(kind), petMaterial(WAYS[kind].hinge));
  m.scale.setScalar(WAYS[kind].size);
  return m;
}
export const isPet = (kind) => !!SHAPES[kind];

// ---------------------------------------------------------------- the flight
const V = new THREE.Vector3(), W = new THREE.Vector3();
export class Pet {
  constructor(scene) {
    this.scene = scene; this.kind = 'none'; this.mesh = null;
    this.p = new THREE.Vector3(); this.v = new THREE.Vector3();
    this.t = Math.random() * 10; this.ph = 0; this.yaw = 0; this.pitch = 0; this.roll = 0; this.idle = 0; this.joy = 0; this.on = false; this.side = 1;
  }
  set(kind) {
    if (!isPet(kind)) kind = 'none';
    if (kind === this.kind) return;
    this.dispose();
    this.kind = kind; this.on = false;
    if (kind !== 'none') { this.mesh = petMesh(kind); this.mesh.visible = false; this.mesh.castShadow = false; this.scene.add(this.mesh); }
  }
  dispose() { if (this.mesh) { this.scene.remove(this.mesh); this.mesh.material.dispose(); this.mesh = null; } this.kind = 'none'; }
  hide() { if (this.mesh) this.mesh.visible = false; this.on = false; }
  /**
   * s: the hero (x, y, z, vx, vy, vz, facing, grounded, hang); h: how tall
   * o: { glad: at the top, fx: the sparkles, show: on the hero screen (seen from the front), eye: the camera's place }
   */
  update(dt, s, h, o = {}) {
    const m = this.mesh;
    if (!m) return;
    const w = WAYS[this.kind];
    this.t += dt;
    const t = this.t, sp = Math.hypot(s.vx, s.vz), sf = Math.sin(s.facing), cf = Math.cos(s.facing);
    this.idle = sp > 0.6 || !s.grounded ? 0 : this.idle + dt;
    this.joy = Math.max(0, this.joy + (o.glad ? dt * 2 : -dt * 0.8)); if (this.joy > 1) this.joy = 1;
    // where it wants to be: over the shoulder; behind the back while the hero
    // holds on to an edge; round and round when there is something to be glad of
    const big = h > 1 ? 1 : 0.62;
    let lx = 0.62 * this.side * big, ly = h + (h > 1 ? 0.12 : 0.34), lz = -0.12;
    if (s.hang) { lx = 0.35 * this.side; lz = -0.7; }
    else if (o.show) { lx = -0.62 * big; lz = 0.12; ly = h * 0.92 + (h > 1 ? 0 : 0.3); }
    else if (this.idle > 5) { const a = t * 0.8; lx = Math.sin(a) * 0.8 * big; lz = Math.cos(a) * 0.55 * big; ly += 0.1; }   // a slow look round
    lx += Math.sin(t * 1.7) * 0.07; ly += Math.sin(t * 2.6) * 0.055; lz += Math.sin(t * 1.1 + 1) * 0.06;
    V.set(s.x + cf * lx + sf * lz, s.y + ly, s.z - sf * lx + cf * lz);
    if (this.joy > 0) { const a = t * 5.2, r = (0.95 + 0.2 * Math.sin(t * 2.1)) * big; W.set(s.x + Math.sin(a) * r, s.y + h * 0.65 + Math.sin(t * 2.9) * 0.55 * h * 0.5 + 0.35, s.z + Math.cos(a) * r); V.lerp(W, this.joy); }
    if (!this.on || this.p.distanceToSquared(V) > 90) { this.p.copy(V); this.v.set(s.vx, s.vy, s.vz); this.on = true; }
    // a soft spring after it, already going the hero's way
    const k = 1 - Math.exp(-dt * (this.joy > 0.5 ? 12 : 7));
    W.copy(V).sub(this.p).multiplyScalar(this.joy > 0.5 ? 9 : 5.5); W.x += s.vx * 0.86; W.y += s.vy * 0.8; W.z += s.vz * 0.86;
    this.v.lerp(W, k);
    this.p.addScaledVector(this.v, dt);
    // it looks where it flies; slow: where the hero looks (on the hero screen: at the player)
    const vh = Math.hypot(this.v.x, this.v.z), go = vh > 1.1 ? Math.atan2(this.v.x, this.v.z) : s.facing + (o.show ? 0 : 0.35 * -this.side);
    let d = Math.atan2(Math.sin(go - this.yaw), Math.cos(go - this.yaw));
    this.yaw += d * (1 - Math.exp(-dt * 8));
    this.roll += (Math.max(-0.6, Math.min(0.6, -d * 0.7)) - this.roll) * (1 - Math.exp(-dt * 7));
    this.pitch += (Math.max(-0.6, Math.min(0.5, -this.v.y * 0.09)) - this.pitch) * (1 - Math.exp(-dt * 7));
    // the wings: harder up, a glide down or on the way
    const work = Math.max(0, Math.min(1, 0.55 + this.v.y * 0.25 + (vh < 1 ? 0.35 : 0))), rest = w.glide > 0 && work < 0.75 && Math.sin(t * 1.9) > 1 - 2 * w.glide;
    this.ph += dt * w.beat * Math.PI * 2 * (rest ? 0.25 : 0.7 + 0.5 * work);
    const fl = rest ? 0.12 + 0.05 * Math.sin(this.ph) : 0.18 + Math.sin(this.ph) * w.amp * (0.65 + 0.35 * work);
    m.material.userData.flap.value += (fl - m.material.userData.flap.value) * (1 - Math.exp(-dt * 40));
    m.position.copy(this.p); m.position.y += rest ? 0 : -Math.cos(this.ph) * 0.012;
    m.rotation.set(this.pitch, this.yaw, this.roll + (w.spin ? Math.sin(t * 1.3) * 0.22 : 0), 'YXZ');
    // (never right before the camera)
    let q = 1;
    if (o.eye) { const e = o.eye.distanceTo(this.p); q = Math.min(1, Math.max(0, (e - 0.7) / 0.7)); }
    m.scale.setScalar(w.size * q);
    m.visible = q > 0.02;
    if (o.fx && m.visible) {
      if (this.joy > 0.5 && Math.random() < dt * 5) o.fx.emit(this.p.x, this.p.y, this.p.z, (Math.random() - 0.5) * 0.5, 0.5, (Math.random() - 0.5) * 0.5, 0.9, 0.11, ['#ff7ab0', '#ffd84d', '#8fe3ff'][Math.floor(t * 3) % 3], this.kind === 'star' ? 1 : 2, -0.1, 1);
      else if (this.kind === 'star' && Math.random() < dt * 7) o.fx.emit(this.p.x, this.p.y - 0.05, this.p.z, (Math.random() - 0.5) * 0.2, -0.15, (Math.random() - 0.5) * 0.2, 0.7, 0.055, '#ffe9a0', 1, 0.2, 1);
    }
  }
}
