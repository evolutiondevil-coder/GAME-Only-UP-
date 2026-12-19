// Four-legged heroes: Pincho the miniature pinscher, Panther the black cat,
// Rizhko the fox, Katerichka the squirrel, Drakoncho the little dragon and
// Zhabok the frog.
//
// They share one skeleton (body, neck, head, four legs of two segments and a
// paw, a tail chain) and one procedural animation: a trot that turns into a
// gallop at speed, a jump that tucks the front legs and stretches the hind
// legs, reaching for the ground while falling, a curled-up double jump and a
// springy landing. The body height and tilt come from the legs, so the paws
// stay on the ground while walking.
import * as THREE from 'three';
import { CAT_MODELS } from './cat/catModels.js';
import { DOG_MODELS } from './dog/dogModels.js';
import { FOX_MODELS } from './fox/foxModels.js';
import { SQUIRREL_MODELS } from './squirrel/squirrelModels.js';
import { DRAGON_MODELS } from './dragon/dragonModels.js';
import { FROG_MODELS } from './frog/frogModels.js';
import { modelParts } from './real/models.js';
import { lathe, limbGeo, sphere, rbox, add, fabric, std, zoned, gloss, glowMat, tube, torus, hring, cyl } from './characters.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const LEGS = ['LF', 'RF', 'LH', 'RH'];

// the rig every four-legged hero returns
function quadRig(o) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  root.scale.setScalar(o.scale);
  return {
    root, body, quad: true, lookH: o.lookH, scale: o.scale,
    legs: {}, ears: [], tail: [], P: {},
    neck: null, head: null, update: null, calm: !!o.cat,   // calm: a slow sway of the tail, not a wag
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
  b.add(partOf(DOG_MODELS, 'torso', trunkM));                                       // (modelled)
  // a long arched neck, a thick bright red collar with a gold tag
  const neck = new THREE.Group(); neck.position.set(0, 0.06, 0.24); b.add(neck);
  neck.add(partOf(DOG_MODELS, 'neck', coatM([`zGt(p.z, 0.028) * zGt(p.y, 0.095) * zLt(ax, 0.042)`])));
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
  head.add(partOf(DOG_MODELS, 'head', headM));                                     // (modelled)
  add(head, sphere(0.019, 1.15, 0.78, 0.85, 16, 10), nose, 0, -0.004, 0.168);
  for (const sx of [-1, 1]) {
    // a smiling mouth line, dark almond eyes with a coat-coloured lid, the ears
    add(head, tube([[sx * 0.012, -0.031, 0.158], [sx * 0.026, -0.03, 0.12], [sx * 0.034, -0.024, 0.09], [sx * 0.038, -0.016, 0.075]], 0.0022, 5), nail);
    add(head, sphere(0.0165, 1, 0.86, 0.72, 16, 12), eye, sx * 0.036, 0.037, 0.051, 0, sx * 0.55, 0);
    add(head, sphere(0.0042), shine, sx * 0.041, 0.043, 0.0625);
    add(head, new THREE.SphereGeometry(0.0178, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.36).scale(1, 0.86, 0.76), headM, sx * 0.036, 0.0372, 0.051, 0.6, sx * 0.55, 0);
    const e = new THREE.Group();
    e.add(partOf(DOG_MODELS, 'ear', headM), partOf(DOG_MODELS, 'earin', earIn));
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
    const D = DOG_MODELS;
    r.legs[side + 'F'] = { ...modelLeg(D, b, sx * 0.07, r.jYF, r.zF,
      { n: 'fupper', len: 0.2, mat: trunkM }, { n: 'flower', len: 0.22, mat: foreLow }, { n: 'paw', mat: tan }), ru: ru.F, rl: rl.F };
    r.legs[side + 'H'] = { ...modelLeg(D, b, sx * 0.066, r.jYH, -r.zH,
      { n: 'hupper', len: 0.22, mat: hindUp }, { n: 'hlower', len: 0.28, mat: hindLow }, { n: 'paw', mat: tan }), ru: ru.H, rl: rl.H };
    // the nails, in front of the toes (art/sculta/dog-gen.mjs TOES)
    for (const L of ['F', 'H']) for (const t of [-0.72, -0.25, 0.25, 0.72]) {
      add(r.legs[side + L].p, new THREE.ConeGeometry(0.0028, 0.01, 6).rotateX(Math.PI / 2 + 0.6), nail, t * 0.025, -0.022, 0.0525 - Math.abs(t) * 0.011);
    }
  }
  // a short tail carried high, tan underneath
  r.tail = modelTail(DOG_MODELS, b, 3, 0.05, trunkM, 0, 0.1, -0.29);
  return r;
}

// ---------------------------------------------------------------- Panther
// The animals' bodies, heads, ears, legs, paws and tails are modelled
// (art/sculta/cat-gen.mjs and dog-gen.mjs, packed into src/cat/catModels.js
// and src/dog/dogModels.js), a part for each bone, in that bone's frame.
function partOf(models, name, mat) {
  return new THREE.Mesh(modelParts(models[name], () => [1, 1])[0].geo, mat);
}
const catPart = (name, mat) => partOf(CAT_MODELS, name, mat);
// a leg of modelled parts: up/low { n: part, len, mat }, paw { n, mat }
function modelLeg(models, body, x, y, z, up, low, paw) {
  const u = new THREE.Group(); u.position.set(x, y, z); body.add(u);
  u.add(partOf(models, up.n, up.mat));
  const l = new THREE.Group(); l.position.y = -up.len; u.add(l);
  l.add(partOf(models, low.n, low.mat));
  const p = new THREE.Group(); p.position.y = -low.len; l.add(p);
  p.add(partOf(models, paw.n, paw.mat));
  return { u, l, p, a: up.len, b: low.len };
}
const catLeg = (body, x, y, z, upN, a, lowN, b, mat) =>
  modelLeg(CAT_MODELS, body, x, y, z, { n: upN, len: a, mat }, { n: lowN, len: b, mat }, { n: 'paw', mat });
// a modelled tail: n bones, each len down the one before (mat: one for all, or (i) => one each)
function modelTail(models, body, n, len, mat, x, y, z) {
  const segs = [];
  for (let i = 0, p = body; i < n; i++) {
    const g = new THREE.Group();
    g.position.set(0, i ? -len : y, i ? 0 : z);
    if (!i) g.position.x = x;
    const m = partOf(models, 'tail' + i, typeof mat === 'function' ? mat(i) : mat);
    m.userData.keep = true;
    g.add(m); p.add(g); segs.push(g); p = g;
  }
  return segs;
}

// A sleek black cat: blue-violet sheen, big glowing emerald eyes with slit
// pupils, a dark collar with glowing emerald circuit lines and a medallion,
// tall ears and a long tail curling at the tip.
export function buildPanther() {
  const fur = zoned(new THREE.MeshPhysicalMaterial({
    color: 0x0b0b12, roughness: 0.6, metalness: 0, sheen: 0.6, sheenRoughness: 0.38, sheenColor: new THREE.Color(0x3a3a7a),
    clearcoat: 0.15, clearcoatRoughness: 0.6,
  }), [{ c: 0x191a33, m: 'smoothstep(0.55, 1.0, sin(p.z * 140.0 + sin(p.y * 90.0 + p.x * 40.0) * 2.2) * sin(p.y * 70.0 - p.x * 30.0))', k: 0.55 }]);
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
    scale: 0.9, lookH: 0.74, frameH: 0.9, camScale: 0.52, cat: true,
    zF: 0.2, jYF: -0.05, zH: 0.22, jYH: -0.02, pawH: 0.028,
    neckRest: 0.85, headRest: -0.85, tailRest: 2.35,
  });
  const b = r.body;
  // a long supple body: deep chest, a slim tucked waist, round haunches (modelled)
  b.add(catPart('torso', fur));
  // neck with the collar: a dark band, glowing circuit lines, a medallion with a power sign
  const neck = new THREE.Group(); neck.position.set(0, 0.04, 0.24); b.add(neck);
  neck.add(catPart('neck', fur));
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
  const head = new THREE.Group(); head.position.y = 0.13; head.scale.setScalar(1.4); neck.add(head);
  head.add(catPart('head', fur));                                                 // skull, cheeks, muzzle, chin (modelled)
  for (const sx of [-1, 1]) {
    add(head, sphere(0.0235, 1, 0.9, 0.5, 20, 14), eyeM, sx * 0.032, 0.025, 0.054, 0, sx * 0.4, 0);
    add(head, sphere(0.0155, 1, 0.9, 0.36, 16, 10), irisM, sx * 0.0355, 0.025, 0.0612, 0, sx * 0.4, 0);
    add(head, sphere(0.0055, 0.75, 3.4, 0.32, 10, 8), pupil, sx * 0.0365, 0.025, 0.0648, 0, sx * 0.4, 0);
    add(head, sphere(0.0045), shine, sx * 0.0295, 0.034, 0.0655);
    // the lids over each eye, so they read almond shaped
    add(head, torus(0.0235, 0.0045, 6, 24, Math.PI).scale(1, 0.7, 0.8), fur, sx * 0.032, 0.026, 0.055, 0, sx * 0.4, 0);
    for (let k = 0; k < 3; k++) {
      add(head, limbGeo(0.07, 0.0009, 0.0005, 0, 0.5, 4), whisker, sx * 0.026, -0.022 - k * 0.005, 0.066, 0.1 * (k - 1), 0, sx * (Math.PI / 2 + 0.12 - k * 0.12));
    }
    const e = new THREE.Group();
    e.add(catPart('ear', fur), catPart('earin', inner));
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
    // (the lengths: as modelled, art/sculta/cat-gen.mjs)
    r.legs[side + 'F'] = { ...catLeg(b, sx * 0.058, r.jYF, r.zF, 'fupper', 0.14, 'flower', 0.14, fur), ru: ru.F, rl: rl.F };
    r.legs[side + 'H'] = { ...catLeg(b, sx * 0.058, r.jYH, -r.zH, 'hupper', 0.165, 'hlower', 0.175, fur), ru: ru.H, rl: rl.H };
  }
  // a long tail with a curl at the tip
  r.tail = modelTail(CAT_MODELS, b, 9, 0.062, fur, 0, 0.06, -0.28);
  return r;
}

// ---------------------------------------------------------------- the new four
// Rizhko, Katerichka, Drakoncho and Zhabok: every part modelled
// (art/sculta/<set>-gen.mjs, packed into src/<set>/<set>Models.js), placed
// here on the same rig as Pincho's, with the same trot, jump and ledge grab.

// a part of a set, put at a place (and turned)
function put(parent, models, name, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = partOf(models, name, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
// a pair of eyes: the ball, the pupil on its front, a glint; turned out by yaw
function eyePair(head, models, at, yaw, front, mats, pupil = true) {
  for (const sx of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(sx * at[0], at[1], at[2]); e.rotation.y = sx * yaw;
    head.add(e);
    put(e, models, 'eye', mats.eye);
    if (pupil) put(e, models, 'pupil', mats.pupil, 0, 0, front - 0.0012);
    put(e, models, 'glint', mats.shine, -sx * front * 0.25, front * 0.35, front * 0.92);
  }
}
const shineM = () => std(0xffffff, 0.2, 0, { emissive: 0xffffff, emissiveIntensity: 0.8 });

// Rizhko: a red fox. Russet coat, white chest, cheeks and tail tip, black
// stockings and ear tips, amber eyes; shorter legs than Pincho's.
export function buildFox() {
  const RED = 0xd9621e, WHITE = 0xf4efe6, BLACK = 0x1a1412;
  const coat = (zones) => zoned(new THREE.MeshPhysicalMaterial({
    color: RED, roughness: 0.62, metalness: 0, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffb27a),
  }), zones);
  const W = (m) => ({ c: WHITE, m }), B = (m) => ({ c: BLACK, m });
  const r = quadRig({
    scale: 0.86, lookH: 0.88, frameH: 1.02, camScale: 0.54, cat: false, calm: false,
    zF: 0.2, jYF: -0.07, zH: 0.22, jYH: -0.02, pawH: 0.03,
    neckRest: 0.66, headRest: -0.7, tailRest: 1.75, tailBend: -0.12, tailSway: 0.1,
  });
  const M = FOX_MODELS, b = r.body;
  put(b, M, 'torso', coat([W(`zLt(p.y, -0.065) * zGt(p.z, -0.06)`), W(blob([0, -0.03, 0.3], [0.05, 0.09, 0.07]))]));
  const neck = new THREE.Group(); neck.position.set(0, 0.06, 0.24); b.add(neck);
  put(neck, M, 'neck', coat([W(`zGt(p.z, 0.022)`)]));
  const head = new THREE.Group(); head.position.y = 0.17; head.scale.setScalar(1.25); neck.add(head);
  const headM = coat([W(`zLt(p.y, -0.014) * zGt(p.z, -0.03)`), W(blob([0.046, -0.012, 0.0], [0.03, 0.022, 0.036]))]);
  put(head, M, 'head', headM);
  put(head, M, 'nose', gloss(0x0e0b0a, 0.3, 0, 0.6), 0, -0.004, 0.17);
  eyePair(head, M, [0.035, 0.036, 0.058], 0.5, 0.012, { eye: gloss(0xd98a1a, 0.15, 0, 1), pupil: std(0x0a0706, 0.3), shine: shineM() });
  const earM = coat([B(`zGt(p.y, 0.072)`)]), earIn = fabric(0xf2e6da, 0.7, 0.5);
  for (const sx of [-1, 1]) {
    const e = new THREE.Group();
    put(e, M, 'ear', earM, 0, 0, 0, 0, -sx * 0.3); put(e, M, 'earin', earIn, 0, 0, 0, 0, -sx * 0.3);
    e.position.set(sx * 0.042, 0.058, -0.02); e.rotation.set(-0.1, 0, -sx * 0.3);
    head.add(e); r.ears.push(e);
  }
  r.neck = neck; r.head = head;
  // shorter legs than Pincho's (a fox runs low), in black stockings
  const up = coat([]), foreLow = coat([B('zLt(p.y, -0.05)')]), hindLow = coat([B('zLt(p.y, -0.08)')]), paw = std(BLACK, 0.7);
  const ru = { F: 0.05, H: -0.42 }, rl = { F: -0.05, H: 0.78 };
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    r.legs[side + 'F'] = { ...modelLeg(M, b, sx * 0.07, r.jYF, r.zF,
      { n: 'fupper', len: 0.16, mat: up }, { n: 'flower', len: 0.17, mat: foreLow }, { n: 'paw', mat: paw }), ru: ru.F, rl: rl.F };
    r.legs[side + 'H'] = { ...modelLeg(M, b, sx * 0.066, r.jYH, -r.zH,
      { n: 'hupper', len: 0.18, mat: up }, { n: 'hlower', len: 0.22, mat: hindLow }, { n: 'paw', mat: paw }), ru: ru.H, rl: rl.H };
  }
  // a big bushy brush with a white tip
  const tailM = coat([]), tipM = coat([W('zLt(p.y, -0.028)')]);
  r.tail = modelTail(M, b, 5, 0.07, (i) => (i === 4 ? tipM : tailM), 0, 0.07, -0.3);
  return r;
}

// Katerichka: a red squirrel. Russet coat, a cream belly and eye rings, big
// dark eyes, tufted ears, little hands, long hind feet and a huge plume of a tail.
export function buildSquirrel() {
  const RED = 0xb5562a, CREAM = 0xf2e2c2;
  const coat = (zones) => zoned(new THREE.MeshPhysicalMaterial({
    color: RED, roughness: 0.66, metalness: 0, sheen: 0.75, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffa070),
  }), zones);
  const C = (m, k) => ({ c: CREAM, m, k });
  const r = quadRig({
    scale: 0.95, lookH: 0.55, frameH: 0.86, camScale: 0.48, cat: false, calm: false,
    zF: 0.13, jYF: -0.045, zH: 0.13, jYH: -0.01, pawH: 0.021,
    neckRest: 0.7, headRest: -0.78, tailRest: 3.25, tailBend: -0.36, tailSway: 0.08,
  });
  const M = SQUIRREL_MODELS, b = r.body;
  put(b, M, 'torso', coat([C(`zLt(p.y, -0.03) * zGt(p.z, -0.12)`)]));
  const neck = new THREE.Group(); neck.position.set(0, 0.05, 0.17); b.add(neck);
  put(neck, M, 'neck', coat([C(`zGt(p.z, 0.02)`)]));
  const head = new THREE.Group(); head.position.y = 0.09; head.scale.setScalar(1.25); neck.add(head);
  put(head, M, 'head', coat([C(`zLt(p.y, -0.012) * zGt(p.z, -0.01)`), C(blob([0.038, 0.03, 0.05], [0.026, 0.024, 0.022]), 0.85)]));
  put(head, M, 'nose', gloss(0x5a2c2a, 0.35, 0, 0.5), 0, 0.004, 0.087);
  const tooth = gloss(0xfbf6e8, 0.3, 0, 0.5);
  for (const sx of [-1, 1]) put(head, M, 'tooth', tooth, sx * 0.0038, -0.02, 0.074);
  eyePair(head, M, [0.036, 0.03, 0.044], 0.75, 0.012, { eye: gloss(0x120c0a, 0.08, 0, 1), shine: shineM() }, false);
  const earIn = fabric(0xe8b49a, 0.7, 0.5), earM = coat([]);
  for (const sx of [-1, 1]) {
    const e = new THREE.Group();
    put(e, M, 'ear', earM, 0, 0, 0, 0, -sx * 0.25); put(e, M, 'earin', earIn, 0, 0, 0, 0, -sx * 0.25);
    put(e, M, 'tuft', earM, 0, 0.064, -0.008);
    e.position.set(sx * 0.032, 0.062, -0.012); e.rotation.set(-0.1, 0, -sx * 0.2);
    head.add(e); r.ears.push(e);
  }
  r.neck = neck; r.head = head;
  const leg = coat([]), paw = coat([{ c: 0x8a3e1c, m: '1.0', k: 0.6 }]);
  const ru = { F: 0.05, H: -0.85 }, rl = { F: -0.05, H: 1.5 };
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    r.legs[side + 'F'] = { ...modelLeg(M, b, sx * 0.055, r.jYF, r.zF,
      { n: 'fupper', len: 0.07, mat: leg }, { n: 'flower', len: 0.08, mat: leg }, { n: 'paw', mat: paw }), ru: ru.F, rl: rl.F };
    r.legs[side + 'H'] = { ...modelLeg(M, b, sx * 0.06, r.jYH, -r.zH,
      { n: 'hupper', len: 0.11, mat: leg }, { n: 'hlower', len: 0.15, mat: leg }, { n: 'hpaw', mat: paw }), ru: ru.H, rl: rl.H };
  }
  // the plume: up from the rump and curling back, paler at its edges
  r.tail = modelTail(M, b, 6, 0.06, coat([{ c: 0xd88250, m: 'smoothstep(0.05, 0.068, length(p.xz))', k: 0.5 }]), 0, 0.055, -0.2);
  return r;
}

// Drakoncho: a little dragon. Green scales with a pale golden belly, big
// golden eyes, ivory horns, fangs and claws, orange fins, spikes and little
// wings (folded away under a cape or a backpack), a spade on the tail.
export function buildDragon() {
  const GREEN = 0x2aa86a, BELLY = 0xf2d58a;
  const scales = (zones) => zoned(new THREE.MeshPhysicalMaterial({
    color: GREEN, roughness: 0.45, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35, sheen: 0.3, sheenRoughness: 0.4, sheenColor: new THREE.Color(0x9affd0),
  }), [{ c: 0x1c8452, m: 'smoothstep(0.5, 0.95, sin(p.x * 160.0) * sin(p.z * 160.0 + p.y * 90.0))', k: 0.45 }, ...zones]);
  const Y = (m) => ({ c: BELLY, m });
  const r = quadRig({
    scale: 0.86, lookH: 0.86, frameH: 1.05, camScale: 0.54, cat: false, calm: true,
    zF: 0.19, jYF: -0.07, zH: 0.2, jYH: -0.03, pawH: 0.032,
    neckRest: 0.62, headRest: -0.64, tailRest: 1.8, tailBend: -0.07, tailSway: 0.14,
  });
  const M = DRAGON_MODELS, b = r.body;
  const horn = gloss(0xf1e6c8, 0.4, 0, 0.4), spike = gloss(0xff8a2a, 0.45, 0, 0.4);
  put(b, M, 'torso', scales([Y(`zLt(p.y, -0.055)`)]));
  const neck = new THREE.Group(); neck.position.set(0, 0.06, 0.25); b.add(neck);
  const neckM = scales([Y(`zGt(p.z, 0.03)`)]);
  put(neck, M, 'neck', neckM);
  for (const y of [-0.025, 0.04, 0.105]) {
    const rr = 0.072 - 0.022 * (y + 0.07) / 0.22;
    put(neck, M, 'spike', spike, 0, y, -(rr - 0.008), -1.25);
  }
  const head = new THREE.Group(); head.position.y = 0.15; head.scale.setScalar(1.25); neck.add(head);
  put(head, M, 'head', scales([Y(`zLt(p.y, -0.03) * zGt(p.z, 0.0)`)]));
  eyePair(head, M, [0.044, 0.034, 0.054], 0.55, 0.013, { eye: gloss(0xffc21a, 0.15, 0, 1), pupil: std(0x10140f, 0.3), shine: shineM() });
  for (const sx of [-1, 1]) {
    put(head, M, 'horn', horn, sx * 0.035, 0.07, -0.03, -0.15, 0, -sx * 0.25);
    put(head, M, 'fang', horn, sx * 0.022, -0.033, 0.128);
    const e = new THREE.Group();
    put(e, M, 'fin', spike, 0, 0, 0, 0, -sx * 0.5);
    e.position.set(sx * 0.062, 0.03, -0.03); e.rotation.set(-0.2, 0, -sx * 1.15);
    head.add(e); r.ears.push(e);
  }
  r.neck = neck; r.head = head;
  // little wings on the shoulders (they flap in the air)
  const wingM = std(0xff9b45, 0.7), armM = scales([]);
  r.wings = [];
  for (const sx of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(sx * 0.05, 0.088, 0.14); w.rotation.set(-0.35, 0, -sx * 0.45);
    put(w, M, 'wing', wingM); put(w, M, 'wingarm', armM);
    b.add(w); r.wings.push({ g: w, sx });
  }
  const leg = scales([]), paw = scales([]);
  const ru = { F: 0.05, H: -0.42 }, rl = { F: -0.05, H: 0.78 };
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    r.legs[side + 'F'] = { ...modelLeg(M, b, sx * 0.075, r.jYF, r.zF,
      { n: 'fupper', len: 0.15, mat: leg }, { n: 'flower', len: 0.16, mat: leg }, { n: 'paw', mat: paw }), ru: ru.F, rl: rl.F };
    r.legs[side + 'H'] = { ...modelLeg(M, b, sx * 0.075, r.jYH, -r.zH,
      { n: 'hupper', len: 0.17, mat: leg }, { n: 'hlower', len: 0.2, mat: leg }, { n: 'paw', mat: paw }), ru: ru.H, rl: rl.H };
    for (const L of ['F', 'H']) for (const t of [-0.6, 0, 0.6]) put(r.legs[side + L].p, M, 'claw', horn, t * 0.024, -0.02, 0.05 + (1 - Math.abs(t)) * 0.008);
  }
  // a long tail, pale underneath, spikes along its top
  const tailM = scales([Y(`zGt(p.z, 0.014)`)]);
  r.tail = modelTail(M, b, 7, 0.068, tailM, 0, 0.05, -0.3);
  r.tail.forEach((seg, i) => {
    if (i > 5) return;
    const k = 0.045 - 0.033 * (i + 0.5) / 7, s = put(seg, M, 'spike', spike, 0, -0.034, -(k - 0.005), -1.88);
    s.scale.setScalar(1 - 0.09 * i);
  });
  return r;
}

// Zhabok: a frog. Glossy green skin with dark spots, a pale belly and throat,
// big golden eyes on top of a wide flat head, a wide smile, thin arms, big
// folded hind legs and webbed feet; no tail.
export function buildFrog() {
  const GREEN = 0x4fae3c, BELLY = 0xe8f0b0;
  const SPOTS = { c: 0x2c7a25, m: 'smoothstep(0.55, 0.85, sin(p.x * 70.0 + 1.3) * sin(p.z * 55.0 + 0.4) * sin(p.y * 60.0 + 2.0) * 2.0)', k: 0.9 };
  const skin = (zones) => zoned(new THREE.MeshPhysicalMaterial({
    color: GREEN, roughness: 0.38, metalness: 0, clearcoat: 0.75, clearcoatRoughness: 0.25,
  }), [SPOTS, ...zones]);
  const P = (m) => ({ c: BELLY, m });
  const r = quadRig({
    scale: 0.95, lookH: 0.55, frameH: 0.86, camScale: 0.48, cat: false, calm: true,
    zF: 0.11, jYF: -0.04, zH: 0.1, jYH: 0, pawH: 0.012,
    neckRest: 1.1, headRest: -1.1, tailRest: 0,
  });
  const M = FROG_MODELS, b = r.body;
  put(b, M, 'torso', skin([P(`zLt(p.y, -0.035)`)]));
  const neck = new THREE.Group(); neck.position.set(0, 0.035, 0.14); b.add(neck);
  put(neck, M, 'neck', skin([]));
  const head = new THREE.Group(); head.position.y = 0.03; head.scale.setScalar(1.1); neck.add(head);
  put(head, M, 'head', skin([P(`zLt(p.y, -0.016)`)]));
  put(head, M, 'mouth', std(0x2a3a1c, 0.5));
  eyePair(head, M, [0.05, 0.064, 0.014], 0.55, 0.022, { eye: gloss(0xf2c230, 0.12, 0, 1), pupil: std(0x0c0e0a, 0.25), shine: shineM() });
  r.neck = neck; r.head = head;
  const arm = skin([]), thigh = skin([{ c: 0x2c7a25, m: 'smoothstep(0.3, 0.7, sin(p.y * 90.0))', k: 0.55 }]), foot = skin([]);
  const ru = { F: 0.15, H: -1.0 }, rl = { F: -0.1, H: 1.9 };
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    r.legs[side + 'F'] = { ...modelLeg(M, b, sx * 0.07, r.jYF, r.zF,
      { n: 'fupper', len: 0.085, mat: arm }, { n: 'flower', len: 0.095, mat: arm }, { n: 'paw', mat: foot }), ru: ru.F, rl: rl.F };
    r.legs[side + 'H'] = { ...modelLeg(M, b, sx * 0.075, r.jYH, -r.zH,
      { n: 'hupper', len: 0.14, mat: thigh }, { n: 'hlower', len: 0.17, mat: thigh }, { n: 'hpaw', mat: foot }), ru: ru.H, rl: rl.H };
    r.legs[side + 'H'].u.rotation.z = sx * 0.22;       // the hind legs a little splayed
    r.legs[side + 'H'].p.rotation.y = sx * 0.3;        // and the feet turned out
  }
  r.tail = [];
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
    wag = r.calm ? Math.sin(time * 7) * 0.4 : Math.sin(time * 19) * 0.7;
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
    wag = r.calm ? Math.sin(time * 1.7) * 0.22 : (k < 0.1 ? Math.sin(time * 13) * 0.55 : Math.sin(v.phase) * 0.25);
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
  } else if (s.hold) {
    // a liana or a zip line's bar: hanging by the front paws, the body below
    // them, the hind legs dangling with the swing
    const sw = Math.sin(time * 2.3) * 0.12;
    T.pitch = -1.15; T.LFu = -1.5; T.RFu = -1.5; T.LFl = 0.12; T.RFl = 0.12;
    T.LHu = 0.25 + sw; T.RHu = 0.25 - sw; T.LHl = 0.45; T.RHl = 0.45;
    T.neck = 0.45; T.head = 0.3; T.ears = -0.5; T.tailUp = -0.7;
    wag = Math.sin(time * 4) * 0.2;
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
    wag = r.calm ? Math.sin(time * 1.7) * 0.25 : Math.sin(time * 13) * 0.5;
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
    wag = Math.sin(time * 5) * (r.calm ? 0.25 : 0.15);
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
      if (r.cat) {
        seg.rotation.x = -0.18 - (i > 5 ? 0.62 : 0) + Math.sin(time * 1.9 - i * 0.6) * 0.06;
        seg.rotation.z = Math.sin(time * 1.7 - i * 0.55) * 0.16;
      } else {
        // the others: each piece bent by tailBend, a slow sway of tailSway down the tail
        const sw = r.tailSway || 0;
        seg.rotation.x = (r.tailBend != null ? r.tailBend : -0.15) + Math.sin(time * 1.9 - i * 0.6) * sw * 0.4;
        seg.rotation.z = Math.sin(time * 1.7 - i * 0.55) * sw;
      }
    }
  });
  // wings (the dragon's): folded and breathing on the ground, flapping in the air
  if (r.wings) {
    const air = !onGround && !s.hang;
    r.wingK = (r.wingK || 0) + ((air ? 1 : 0) - (r.wingK || 0)) * Math.min(1, dt * 8);
    const flap = r.wingK * (0.35 + 0.45 * Math.sin(time * 15)) + (1 - r.wingK) * Math.sin(time * 1.6) * 0.04;
    for (const w of r.wings) w.g.rotation.z = -w.sx * (0.45 + flap);
  }
}
