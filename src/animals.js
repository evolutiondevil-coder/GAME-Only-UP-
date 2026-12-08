// Four-legged heroes: Pincho the miniature pinscher and Panther the black cat.
//
// They share one skeleton (body, neck, head, four legs of two segments and a
// paw, a tail chain) and one procedural animation: a trot that turns into a
// gallop at speed, a jump that tucks the front legs and stretches the hind
// legs, reaching for the ground while falling, a curled-up double jump and a
// springy landing. The body height and tilt come from the legs, so the paws
// stay on the ground while walking.
import * as THREE from 'three';
import { lathe, limbGeo, sphere, rbox, add, fabric, std, zoned, gloss, glowMat, loft, loftZ, tube, torus, hring, cyl } from './characters.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const LEGS = ['LF', 'RF', 'LH', 'RH'];

// an ear: a flattened cone with convex sides, its edges cupped forward and
// its tip leaning back; the inside a lighter panel
function earGeo(r, h, flat, cup) {
  const g = new THREE.ConeGeometry(r, h, 20, 6, true).translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = clamp(p.getY(i) / h, 0, 1), w = 1 + 0.42 * Math.sin(Math.PI * t) * (1 - 0.5 * t);
    const x = p.getX(i) * w;
    p.setXYZ(i, x, p.getY(i), p.getZ(i) * flat * w + cup * r * (x / r) ** 2 * (1 - t) - 0.12 * h * t * t);
  }
  g.computeVertexNormals();
  return g;
}
function ear(r, h, flat, mat, inner, innerMat) {
  const g = new THREE.Group();
  add(g, earGeo(r, h, flat, 0.55), mat);
  if (inner) add(g, earGeo(r * 0.68, h * 0.74, flat * 0.4, 0.45).translate(0, h * 0.14, r * flat * 0.6), innerMat);
  return g;
}

// A leg: upper and lower segment hanging from a joint, and a paw with toes.
function leg(body, x, y, z, up, low, paw) {
  const u = new THREE.Group(); u.position.set(x, y, z); body.add(u);
  add(u, limbGeo(up.len, up.r0, up.r1, up.bulge || 0, 0.3, 16), up.mat);
  const l = new THREE.Group(); l.position.y = -up.len; u.add(l);
  add(l, limbGeo(low.len, low.r0, low.r1, low.bulge || 0, 0.3, 14), low.mat);
  const p = new THREE.Group(); p.position.y = -low.len; l.add(p);
  const r = paw.r;
  add(p, sphere(r, 1, 0.5, 1.15, 18, 10), paw.mat, 0, -r * 0.4, r * 0.32);
  for (const tx of [-0.72, -0.25, 0.25, 0.72]) {
    const tz = r * (0.95 - Math.abs(tx) * 0.25);
    add(p, sphere(r * 0.36, 1, 0.8, 1.05, 12, 8), paw.mat, tx * r * 0.82, -r * 0.5, tz);
    if (paw.nail) add(p, new THREE.ConeGeometry(r * 0.09, r * 0.3, 6).rotateX(Math.PI / 2 + 0.6), paw.nail, tx * r * 0.82, -r * 0.62, tz + r * 0.32);
  }
  return { u, l, p, a: up.len, b: low.len };
}

// A tail: a chain of tapering segments.
function tail(body, n, len, r0, r1, mat, x, y, z) {
  const segs = [];
  let p = body;
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    g.position.set(i ? 0 : x, i ? -len : y, i ? 0 : z);
    const k0 = r0 + (r1 - r0) * (i / n), k1 = r0 + (r1 - r0) * ((i + 1) / n);
    add(g, limbGeo(len, k0, k1, 0, 0.5, 12), mat).userData.keep = true;
    p.add(g);
    segs.push(g);
    p = g;
  }
  return segs;
}

// the rig every four-legged hero returns
function quadRig(o) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(o.scale);
  return {
    root, body, quad: true, lookH: o.lookH, scale: o.scale,
    legs: {}, ears: [], tail: [], P: {},
    neck: null, head: null, update: null,
    ...o,
  };
}

// a blob mask for the zoned coats: inside an ellipsoid round c with radii k
const blob = (c, k, xs = 'ax') => `zLt(length(vec3((${xs} - ${c[0].toFixed(3)}) / ${k[0].toFixed(3)}, (p.y - ${c[1].toFixed(3)}) / ${k[1].toFixed(3)}, (p.z - ${c[2].toFixed(3)}) / ${k[2].toFixed(3)})), 1.0)`;

// ---------------------------------------------------------------- Pincho
// A miniature pinscher: glossy black coat with rust-tan markings on the
// muzzle, cheeks, brows, chest, legs and paws; tall erect ears, a red collar.
export function buildPincho() {
  const TAN = 0xb4602a, BLACK = 0x121014;
  const coatM = (zones) => zoned(new THREE.MeshPhysicalMaterial({
    color: BLACK, roughness: 0.36, metalness: 0, sheen: 0.55, sheenRoughness: 0.4, sheenColor: new THREE.Color(0x5a5a74),
    clearcoat: 0.4, clearcoatRoughness: 0.42,
  }), zones.map((m) => ({ c: TAN, m })));
  const tan = fabric(TAN, 0.55, 0.45);
  const nose = gloss(0x0a0a0b, 0.3, 0, 0.6);
  const eye = gloss(0x1e0f08, 0.1, 0, 1);
  const shine = std(0xffffff, 0.2, 0, { emissive: 0xffffff, emissiveIntensity: 0.7 });
  const collar = gloss(0xe0141f, 0.35, 0, 0.5);
  const gold = std(0xd9a93a, 0.25, 1.0);
  const nail = std(0x16110e, 0.4);
  const earIn = fabric(0xc98a6c, 0.6, 0.5);

  const r = quadRig({
    scale: 0.86, lookH: 0.9, frameH: 1.05, camScale: 0.54, cat: false,
    zF: 0.2, jYF: -0.07, zH: 0.22, jYH: -0.02, pawH: 0.03,
    neckRest: 0.62, headRest: -0.68, tailRest: 2.55,
  });
  const b = r.body;
  // deep chest down to the elbows, tucked-up loin, a straight back; tan on the chest and under the tail
  const trunkM = coatM([
    `${blob([0.032, -0.06, 0.33], [0.02, 0.05, 0.04])} * zGt(p.z, 0.28)`,
    `zLt(p.z, -0.27) * zLt(p.y, 0.01)`,
    `zLt(p.y, -0.045) * zLt(p.z, -0.14) * zLt(ax, 0.05)`,
  ]);
  add(b, loftZ([
    { z: -0.305, w: 0.03, y: 0.035, up: 0.03, dn: 0.03 },
    { z: -0.285, w: 0.07, y: 0.025, up: 0.065, dn: 0.065 },
    { z: -0.22, w: 0.094, y: 0.012, up: 0.083, dn: 0.08 },
    { z: -0.12, w: 0.086, y: 0.014, up: 0.078, dn: 0.058 },
    { z: -0.02, w: 0.09, y: 0.005, up: 0.082, dn: 0.09 },
    { z: 0.1, w: 0.1, y: -0.006, up: 0.088, dn: 0.14 },
    { z: 0.2, w: 0.1, y: -0.005, up: 0.085, dn: 0.145 },
    { z: 0.27, w: 0.088, y: 0.0, up: 0.078, dn: 0.125 },
    { z: 0.315, w: 0.062, y: 0.006, up: 0.06, dn: 0.09 },
    { z: 0.34, w: 0.03, y: 0.01, up: 0.03, dn: 0.045 },
  ], 28), trunkM);
  for (const sx of [-1, 1]) {
    add(b, sphere(0.07, 0.48, 1.12, 1.0, 18, 12), trunkM, sx * 0.074, -0.04, 0.2, 0.25);     // shoulders
    add(b, sphere(0.094, 0.58, 1.05, 1.12, 18, 12), trunkM, sx * 0.066, -0.004, -0.2);       // haunches
  }
  // a long arched neck, a thick bright red collar with a gold tag
  const neck = new THREE.Group(); neck.position.set(0, 0.06, 0.24); b.add(neck);
  add(neck, loft([
    { y: -0.06, w: 0.078, f: 0.094, b: 0.074, z: -0.005 }, { y: 0.0, w: 0.074, f: 0.086, b: 0.068 },
    { y: 0.07, w: 0.064, f: 0.07, b: 0.062, z: 0.002 }, { y: 0.14, w: 0.058, f: 0.06, b: 0.058, z: 0.0 },
    { y: 0.2, w: 0.052, f: 0.052, b: 0.056, z: -0.006, cap: 0.025 },
  ], 24), coatM([`zGt(p.z, 0.028) * zGt(p.y, 0.095) * zLt(ax, 0.042)`]));
  add(neck, lathe([[0.066, -0.017], [0.073, -0.015], [0.076, -0.008], [0.076, 0.008], [0.073, 0.015], [0.066, 0.017]], 40, 1, 1.12), collar, 0, 0.065, 0.006, 0.12);
  add(neck, lathe([[0.0765, -0.0035], [0.0775, 0], [0.0765, 0.0035]], 40, 1, 1.12), std(0x9a0c16, 0.5), 0, 0.065, 0.006, 0.12);
  add(neck, cyl(0.015, 0.015, 0.004, 16).rotateX(Math.PI / 2), gold, 0, 0.032, 0.1, -0.2);
  // head: a wedge with a flat skull, a clean stop and a long fine muzzle
  const head = new THREE.Group(); head.position.y = 0.17; head.scale.setScalar(1.28); neck.add(head);
  const headM = coatM([
    `zLt(p.y, 0.003 - 0.016 * smoothstep(0.1, 0.17, p.z)) * zGt(p.z, 0.03)`,
    blob([0.05, -0.014, 0.022], [0.03, 0.026, 0.04]),
    blob([0.028, 0.069, 0.04], [0.011, 0.008, 0.012]),
    `zLt(p.y, -0.03) * zGt(p.z, -0.03)`,
  ]);
  add(head, loftZ([
    { z: -0.08, w: 0.026, y: 0.03, up: 0.026, dn: 0.026 },
    { z: -0.062, w: 0.056, y: 0.026, up: 0.054, dn: 0.05 },
    { z: -0.025, w: 0.068, y: 0.024, up: 0.064, dn: 0.058 },
    { z: 0.015, w: 0.066, y: 0.018, up: 0.06, dn: 0.058 },
    { z: 0.05, w: 0.05, y: 0.006, up: 0.046, dn: 0.05 },
    { z: 0.085, w: 0.036, y: -0.004, up: 0.032, dn: 0.04 },
    { z: 0.125, w: 0.029, y: -0.009, up: 0.025, dn: 0.032 },
    { z: 0.156, w: 0.021, y: -0.012, up: 0.02, dn: 0.024 },
    { z: 0.17, w: 0.012, y: -0.012, up: 0.012, dn: 0.014 },
  ], 26), headM);
  add(head, sphere(0.019, 1.15, 0.78, 0.85, 16, 10), nose, 0, -0.004, 0.168);
  for (const sx of [-1, 1]) {
    // a smiling mouth line, dark almond eyes with a coat-coloured lid, the ears
    add(head, tube([[sx * 0.012, -0.031, 0.158], [sx * 0.026, -0.03, 0.12], [sx * 0.034, -0.024, 0.09], [sx * 0.038, -0.016, 0.075]], 0.0022, 5), nail);
    add(head, sphere(0.0165, 1, 0.86, 0.72, 16, 12), eye, sx * 0.036, 0.037, 0.051, 0, sx * 0.55, 0);
    add(head, sphere(0.0042), shine, sx * 0.041, 0.043, 0.0625);
    add(head, new THREE.SphereGeometry(0.0178, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.36).scale(1, 0.86, 0.76), headM, sx * 0.036, 0.0372, 0.051, 0.6, sx * 0.55, 0);
    const e = ear(0.05, 0.14, 0.3, headM, true, earIn);
    e.position.set(sx * 0.044, 0.062, -0.022); e.rotation.set(-0.08, 0, -sx * 0.22);
    e.children.forEach((m) => m.rotateY(-sx * 0.35));
    head.add(e); r.ears.push(e);
  }
  r.neck = neck; r.head = head;
  // slim straight legs: black above, tan on the lower legs and paws, tan inside the hind thighs
  const ru = { F: 0.05, H: -0.42 }, rl = { F: -0.05, H: 0.78 };
  const foreLow = coatM(['zLt(p.y, -0.1)', 'zLt(p.z, -0.012) * zLt(p.y, -0.04)']);
  const hindLow = coatM(['zLt(p.y, -0.12)', 'zLt(p.z, -0.008)']);
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const hindUp = coatM([`zLt(p.x * ${sx}.0, -0.014) * zLt(p.y, -0.07)`, `zLt(p.z, -0.035) * zLt(p.y, -0.16)`]);
    r.legs[side + 'F'] = { ...leg(b, sx * 0.07, r.jYF, r.zF,
      { len: 0.2, r0: 0.044, r1: 0.027, bulge: 0.006, mat: trunkM },
      { len: 0.22, r0: 0.025, r1: 0.02, mat: foreLow }, { r: 0.03, mat: tan, nail }), ru: ru.F, rl: rl.F };
    r.legs[side + 'H'] = { ...leg(b, sx * 0.066, r.jYH, -r.zH,
      { len: 0.22, r0: 0.064, r1: 0.033, bulge: 0.012, mat: hindUp },
      { len: 0.28, r0: 0.028, r1: 0.02, mat: hindLow }, { r: 0.03, mat: tan, nail }), ru: ru.H, rl: rl.H };
  }
  // a short tail carried high, tan underneath
  r.tail = tail(b, 3, 0.05, 0.026, 0.013, trunkM, 0, 0.1, -0.29);
  return r;
}

// ---------------------------------------------------------------- Panther
// A sleek black cat: blue-violet sheen, big glowing emerald eyes with slit
// pupils, a dark collar with glowing emerald circuit lines and a medallion,
// tall ears and a long tail curling at the tip.
export function buildPanther() {
  const fur = zoned(new THREE.MeshPhysicalMaterial({
    color: 0x0f0f1a, roughness: 0.55, metalness: 0, sheen: 0.85, sheenRoughness: 0.34, sheenColor: new THREE.Color(0x5250b8),
    clearcoat: 0.15, clearcoatRoughness: 0.6,
  }), [{ c: 0x1f2140, m: 'smoothstep(0.55, 1.0, sin(p.z * 140.0 + sin(p.y * 90.0 + p.x * 40.0) * 2.2) * sin(p.y * 70.0 - p.x * 30.0))', k: 0.55 }]);
  const pad = std(0x2c2230, 0.6);
  const inner = fabric(0x3c2440, 0.7, 0.5);
  const EM = 0x19e07a;
  const eyeM = glowMat(EM, 1.25);
  const irisM = glowMat(0x8affc0, 1.5);
  const pupil = std(0x030405, 0.2);
  const shine = std(0xffffff, 0.2, 0, { emissive: 0xffffff, emissiveIntensity: 1.0 });
  const whisker = std(0xdedede, 0.5);
  const glow = glowMat(0x2bff9a, 2.6);

  const r = quadRig({
    scale: 0.9, lookH: 0.78, frameH: 0.95, camScale: 0.52, cat: true,
    zF: 0.2, jYF: -0.05, zH: 0.22, jYH: -0.02, pawH: 0.028,
    neckRest: 0.85, headRest: -0.85, tailRest: 2.35,
  });
  const b = r.body;
  // a long supple body: deep chest, a slim waist, rounded haunches
  add(b, loftZ([
    { z: -0.29, w: 0.03, y: 0.03, up: 0.03, dn: 0.03 },
    { z: -0.268, w: 0.066, y: 0.024, up: 0.064, dn: 0.064 },
    { z: -0.2, w: 0.082, y: 0.018, up: 0.078, dn: 0.076 },
    { z: -0.09, w: 0.07, y: 0.02, up: 0.074, dn: 0.058 },
    { z: 0.03, w: 0.074, y: 0.01, up: 0.074, dn: 0.074 },
    { z: 0.15, w: 0.08, y: 0.0, up: 0.074, dn: 0.096 },
    { z: 0.235, w: 0.072, y: 0.004, up: 0.07, dn: 0.09 },
    { z: 0.285, w: 0.054, y: 0.014, up: 0.054, dn: 0.07 },
    { z: 0.312, w: 0.026, y: 0.02, up: 0.026, dn: 0.032 },
  ], 28), fur);
  for (const sx of [-1, 1]) {
    add(b, sphere(0.058, 0.5, 1.1, 1.0, 18, 12), fur, sx * 0.058, -0.035, 0.2, 0.25);
    add(b, sphere(0.086, 0.62, 1.05, 1.18, 18, 12), fur, sx * 0.058, 0.0, -0.2);
  }
  // neck with the collar: a dark band, glowing circuit lines, a medallion with a power sign
  const neck = new THREE.Group(); neck.position.set(0, 0.04, 0.24); b.add(neck);
  add(neck, loft([
    { y: -0.05, w: 0.058, f: 0.07, b: 0.056 }, { y: 0.0, w: 0.056, f: 0.064, b: 0.054 },
    { y: 0.07, w: 0.05, f: 0.054, b: 0.048 }, { y: 0.13, w: 0.046, f: 0.048, b: 0.046, cap: 0.02 },
  ], 24), fur);
  const band = zoned(gloss(0x10141a, 0.35, 0.6, 0.6), [
    { c: 0x2bff9a, e: 2.4, m: 'zIn(p.y, 0.0485, 0.0515) * step(0.18, fract(atan(p.x, p.z) * 1.4))' },
    { c: 0x2bff9a, e: 2.4, m: 'zIn(fract(atan(p.x, p.z) * 1.4), 0.17, 0.19) * zIn(p.y, 0.0415, 0.0515)' },
    { c: 0x2bff9a, e: 2.4, m: 'zIn(p.y, 0.0405, 0.0435) * zIn(fract(atan(p.x, p.z) * 1.4), 0.06, 0.19)' },
    { c: 0x2bff9a, e: 2.4, m: 'zLt(length(vec2(fract(atan(p.x, p.z) * 1.4 + 0.5) - 0.5, (p.y - 0.057) * 8.0)), 0.035)' },
  ]);
  add(neck, cyl(0.063, 0.061, 0.026, 40, true), band, 0, 0.05, 0.003);
  for (const dy of [-0.013, 0.013]) add(neck, hring(0.062, 0.003, 1, 5, 40), std(0x2a3a3c, 0.3, 0.8), 0, 0.05 + dy, 0.003);
  add(neck, cyl(0.019, 0.019, 0.007, 24).rotateX(Math.PI / 2), gloss(0x10141a, 0.3, 0.7, 0.6), 0, 0.04, 0.066, -0.1);
  add(neck, torus(0.0135, 0.0018, 6, 28), glow, 0, 0.04, 0.0705, -0.1);
  add(neck, torus(0.0068, 0.0013, 5, 20, Math.PI * 1.55).rotateZ(Math.PI / 2 + Math.PI * 0.225), glow, 0, 0.039, 0.071, -0.1);
  add(neck, rbox(0.0026, 0.009, 0.002, 0.001), glow, 0, 0.044, 0.0712, -0.1);
  // head: round skull, broad cheeks, a short muzzle, huge emerald eyes, tall ears
  const head = new THREE.Group(); head.position.y = 0.13; head.scale.setScalar(1.32); neck.add(head);
  add(head, sphere(0.07, 1.06, 0.92, 0.98, 24, 18), fur, 0, 0.022, 0);
  add(head, sphere(0.05, 1.28, 0.78, 0.9, 20, 14), fur, 0, -0.008, 0.018);
  add(head, sphere(0.038, 1.08, 0.72, 0.78, 18, 12), fur, 0, -0.019, 0.04);
  add(head, sphere(0.015, 1, 0.8, 0.9), fur, 0, -0.038, 0.054);                    // chin
  for (const sx of [-1, 1]) {
    add(head, sphere(0.0175, 1, 0.82, 0.82), fur, sx * 0.015, -0.023, 0.064);      // whisker pads
    add(head, sphere(0.0235, 1, 0.9, 0.5, 20, 14), eyeM, sx * 0.032, 0.025, 0.054, 0, sx * 0.4, 0);
    add(head, sphere(0.0155, 1, 0.9, 0.36, 16, 10), irisM, sx * 0.0355, 0.025, 0.0612, 0, sx * 0.4, 0);
    add(head, sphere(0.0055, 0.75, 3.4, 0.32, 10, 8), pupil, sx * 0.0365, 0.025, 0.0648, 0, sx * 0.4, 0);
    add(head, sphere(0.0045), shine, sx * 0.0295, 0.034, 0.0655);
    // the lids over each eye, so they read almond shaped
    add(head, torus(0.0235, 0.0045, 6, 24, Math.PI).scale(1, 0.7, 0.8), fur, sx * 0.032, 0.026, 0.055, 0, sx * 0.4, 0);
    for (let k = 0; k < 3; k++) {
      add(head, limbGeo(0.07, 0.0009, 0.0005, 0, 0.5, 4), whisker, sx * 0.026, -0.022 - k * 0.005, 0.066, 0.1 * (k - 1), 0, sx * (Math.PI / 2 + 0.12 - k * 0.12));
    }
    const e = ear(0.046, 0.095, 0.34, fur, true, inner);
    e.position.set(sx * 0.044, 0.06, -0.012); e.rotation.set(-0.12, 0, -sx * 0.32);
    e.children.forEach((m) => m.rotateY(-sx * 0.3));
    head.add(e); r.ears.push(e);
  }
  add(head, sphere(0.0105, 1.25, 0.75, 0.8), pad, 0, -0.006, 0.077);               // nose
  add(head, tube([[-0.011, -0.033, 0.066], [0, -0.029, 0.072], [0.011, -0.033, 0.066]], 0.0012, 4), pad);
  r.neck = neck; r.head = head;
  // long slender legs and neat round paws
  const ru = { F: 0.05, H: -0.5 }, rl = { F: -0.05, H: 0.95 };
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    r.legs[side + 'F'] = { ...leg(b, sx * 0.058, r.jYF, r.zF,
      { len: 0.165, r0: 0.042, r1: 0.029, bulge: 0.004, mat: fur },
      { len: 0.165, r0: 0.027, r1: 0.022, mat: fur }, { r: 0.031, mat: fur }), ru: ru.F, rl: rl.F };
    r.legs[side + 'H'] = { ...leg(b, sx * 0.058, r.jYH, -r.zH,
      { len: 0.195, r0: 0.064, r1: 0.034, bulge: 0.01, mat: fur },
      { len: 0.205, r0: 0.029, r1: 0.022, mat: fur }, { r: 0.031, mat: fur }), ru: ru.H, rl: rl.H };
  }
  // a long tail with a curl at the tip
  r.tail = tail(b, 9, 0.062, 0.027, 0.016, fur, 0, 0.06, -0.28);
  return r;
}

// ---------------------------------------------------------------- animation
const JOINTS = ['LFu', 'LFl', 'RFu', 'RFl', 'LHu', 'LHl', 'RHu', 'RHl', 'pitch', 'neck', 'head', 'yaw', 'ears', 'tailUp'];
const RISE = { LFu: -1.0, LFl: 1.5, RFu: -0.85, RFl: 1.35, LHu: 0.6, LHl: 0.25, RHu: 0.7, RHl: 0.2, pitch: -0.3, neck: 0.15, head: 0.1, ears: -0.5, tailUp: -0.2 };
const FALL = { LFu: -0.55, LFl: 0.25, RFu: -0.45, RFl: 0.2, LHu: -0.6, LHl: 0.95, RHu: -0.55, RHl: 0.9, pitch: 0.1, neck: -0.2, head: -0.05, ears: -0.7, tailUp: -0.5 };
const TUCK = { LFu: -1.15, LFl: 2.2, RFu: -1.15, RFl: 2.2, LHu: -1.1, LHl: 2.0, RHu: -1.1, RHl: 2.0, pitch: -0.15, neck: 0.4, head: -0.2, ears: -0.4, tailUp: 0.4 };

// the animals' top speed: PHYS.RUN (6.2) x their run factor in HEROES (0.88)
const VMAX = 5.45;

// v: the PlayerView (phase, crouch, tuck, turntable), s: state with speed
export function animateQuad(r, v, dt, s, time) {
  const P = r.P, T = {};
  if (!P.init) { for (const j of JOINTS) P[j] = 0; for (const L of LEGS) { P[L + 'u'] = r.legs[L].ru; P[L + 'l'] = r.legs[L].rl; } P.init = true; }
  for (const j of JOINTS) T[j] = 0;
  for (const L of LEGS) { T[L + 'u'] = r.legs[L].ru; T[L + 'l'] = r.legs[L].rl; }
  const k = clamp(s.speed / VMAX, 0, 1);
  const onGround = s.grounded || v.turntable;
  let wag = 0;

  if (v.cheer >= 0) {
    // the finish: bouncing for joy, front paws up in the air, head high, tail going
    const q = v.cheerPhase(), c = q.c, a = q.a;
    for (const L of LEGS) {
      const front = L[1] === 'F', lg = r.legs[L];
      T[L + 'u'] = lg.ru + (front ? -0.75 * a : 0.35 * a) - c * (front ? 0.35 : 0.55);
      T[L + 'l'] = lg.rl + (front ? 1.0 * a : 0.2 * a) + c * (front ? 0.8 : 1.0);
    }
    T.pitch = -0.3 * a - (q.yes ? 0.12 : 0);
    T.neck = -0.12 - c * 0.2; T.head = 0.22; T.ears = q.yes ? -0.3 : 0.12;
    T.tailUp = 0.45;
    T.yaw = Math.sin(time * 6) * 0.25;
    wag = r.cat ? Math.sin(time * 7) * 0.4 : Math.sin(time * 19) * 0.7;
  } else if (s.grounded && !v.turntable) {
    if (s.speed > 0.25) v.phase += dt * (4.2 + s.speed * 2.1);
    // trot (diagonal pairs) blending into a gallop (front pair, then hind pair)
    const g = smooth(2.7, 4.9, s.speed);
    const off = { LF: 0, RF: Math.PI * (1 - g) + 0.5 * g, LH: Math.PI, RH: (Math.PI + 0.5) * g };
    for (const L of LEGS) {
      const q = v.phase + off[L], front = L[1] === 'F', lg = r.legs[L];
      T[L + 'u'] = lg.ru - Math.sin(q) * (front ? 0.55 : 0.5) * k * (1 + 0.25 * g);
      T[L + 'l'] = lg.rl + (front ? 1.25 : 0.9) * Math.pow(Math.max(0, Math.cos(q)), 1.5) * k;
    }
    T.neck = 0.3 * k; T.head = -0.28 * k; T.ears = -0.55 * k;
    T.tailUp = r.cat ? -0.25 * k : 0.15 * k;
    if (k < 0.1) {
      // standing: breathing, looking around, ears twitching
      T.neck += Math.sin(time * 1.6) * 0.025;
      T.yaw = Math.sin(time * 0.45) * 0.38 + Math.sin(time * 1.27) * 0.08;
      T.ears = Math.max(0, Math.sin(time * 0.9) * 6 - 5.2) * -0.4;
    }
    wag = r.cat ? Math.sin(time * 1.7) * 0.22 : (k < 0.1 ? Math.sin(time * 13) * 0.55 : Math.sin(v.phase) * 0.25);
  } else if (s.hang) {
    // ledge grab: front paws up on the edge, hind paws scrabbling at the wall, then a hop over
    const u = s.hang === 'climb' ? s.hangK : 0;
    const scr = Math.sin(time * 16) * 0.45 * (1 - u);
    const pu = u * u * (3 - 2 * u);
    T.pitch = -1.05 + 0.95 * pu;
    T.LFu = -1.35 + 1.5 * pu; T.RFu = -1.25 + 1.4 * pu;
    T.LFl = 0.35 + 0.6 * Math.sin(u * Math.PI); T.RFl = 0.3 + 0.6 * Math.sin(u * Math.PI);
    T.LHu = 0.1 + scr - 0.9 * Math.sin(u * Math.PI); T.RHu = 0.1 - scr - 0.9 * Math.sin(u * Math.PI);
    T.LHl = 0.7 + 0.9 * Math.sin(u * Math.PI); T.RHl = 0.7 + 0.9 * Math.sin(u * Math.PI);
    T.neck = 0.45 - 0.3 * pu; T.head = 0.25 - 0.25 * pu; T.ears = -0.6; T.tailUp = -0.4;
    wag = Math.sin(time * 9) * 0.3;
  } else if (s.glide) {
    // gliding like a flying squirrel: legs spread, ears back, tail out
    const sw = Math.sin(time * 2.4) * 0.08;
    T.LFu = -1.25 + sw; T.RFu = -1.25 - sw; T.LFl = 0.2; T.RFl = 0.2;
    T.LHu = 1.0 - sw; T.RHu = 1.0 + sw; T.LHl = 0.15; T.RHl = 0.15;
    T.pitch = 0.05; T.neck = 0.1; T.head = 0.15; T.ears = -0.9; T.tailUp = -0.9;
    wag = Math.sin(time * 3) * 0.15;
  } else if (v.turntable) {
    T.neck = Math.sin(time * 1.6) * 0.02;
    T.yaw = Math.sin(time * 0.5) * 0.22;
    wag = r.cat ? Math.sin(time * 1.7) * 0.25 : Math.sin(time * 13) * 0.5;
  } else {
    const up = clamp((s.vy + 2) / 8, 0, 1);
    const wob = Math.sin(time * 7) * 0.1;
    for (const j of Object.keys(RISE)) T[j] = FALL[j] + (RISE[j] - FALL[j]) * up;
    T.LFu += wob; T.RFu -= wob;
    if (v.tuck > 0) {
      const u = 1 - v.tuck;
      const w = smooth(0, 0.18, u) * (1 - smooth(0.62, 1, u));
      for (const j of Object.keys(TUCK)) T[j] += (TUCK[j] - T[j]) * w;
    }
    wag = Math.sin(time * 5) * (r.cat ? 0.25 : 0.15);
  }
  // landing: legs give way, the head dips
  const c = v.crouch;
  if (c > 0) {
    for (const L of LEGS) {
      const front = L[1] === 'F';
      T[L + 'u'] -= c * (front ? 0.35 : 0.55);
      T[L + 'l'] += c * (front ? 0.8 : 1.0);
    }
    T.neck -= c * 0.3; T.ears -= c * 0.4;
  }

  const rate = s.grounded ? 22 : v.tuck > 0 || s.hang ? 20 : 11;
  const a = 1 - Math.exp(-dt * rate);
  for (const j of JOINTS) P[j] += (T[j] - P[j]) * a;

  // body height and tilt from the legs, so the paws stay on the ground
  const ext = (L) => { const lg = r.legs[L], u = P[L + 'u'], l = P[L + 'l']; return lg.a * Math.cos(u) + lg.b * Math.cos(u + l) + r.pawH; };
  const standF = r.legs.LF.a * Math.cos(r.legs.LF.ru) + r.legs.LF.b * Math.cos(r.legs.LF.ru + r.legs.LF.rl) + r.pawH;
  let pitch, by;
  if (onGround) {
    const yF = Math.max(ext('LF'), ext('RF')), yH = Math.max(ext('LH'), ext('RH'));
    pitch = Math.asin(clamp((yH - yF - (r.jYH - r.jYF)) / (r.zF + r.zH), -0.6, 0.6));
    by = yF - r.jYF * Math.cos(pitch) + r.zF * Math.sin(pitch);
    pitch += P.pitch;
  } else {
    pitch = P.pitch;
    by = standF - r.jYF - 0.02;
  }
  r.body.position.y = by;
  r.body.rotation.x = pitch;
  for (const L of LEGS) {
    const lg = r.legs[L];
    lg.u.rotation.x = P[L + 'u'];
    lg.l.rotation.x = P[L + 'l'];
    lg.p.rotation.x = onGround ? -(P[L + 'u'] + P[L + 'l']) - pitch : 0.5;   // paws flat on the ground, curled in the air
  }
  r.neck.rotation.x = r.neckRest + P.neck;
  r.head.rotation.x = r.headRest + P.head - pitch * 0.6;
  r.head.rotation.y = P.yaw;
  r.ears.forEach((e) => { e.rotation.x = -0.1 + P.ears; });
  // tail: the dog's stub wags; the cat's long tail sways in an S and curls at the tip
  r.tail.forEach((seg, i) => {
    if (i === 0) {
      seg.rotation.x = r.tailRest + P.tailUp;
      seg.rotation.z = wag;
    } else {
      seg.rotation.x = r.cat ? -0.18 - (i > 5 ? 0.62 : 0) + Math.sin(time * 1.9 - i * 0.6) * 0.06 : -0.15;
      seg.rotation.z = r.cat ? Math.sin(time * 1.7 - i * 0.55) * 0.16 : 0;
    }
  });
}
