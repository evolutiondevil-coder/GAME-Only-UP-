// Playable heroes. Every hero is a jointed human figure (hips, spine, neck,
// head, shoulders, elbows, hands, hips, knees, ankles) about 1.75 m tall. One
// shared skeleton means one set of animations (run cycle with knees and
// elbows, jump, fall, landing crouch) drives every hero; extras such as a
// ponytail or a scarf get their own secondary motion.
//
// The look is sculpted, not textured: every body, face, garment, shoe and tool
// is a sculpture (art/sculpt/<name>.mjs, made into meshes by tools/sculpt.mjs,
// src/heroes/skins/) put on the joints (src/heroes/skin.js: wear) and painted
// by the position on the body ("zones", src/heroes/paint.js): panels, stripes,
// seams, stitches, the threads of the cloth. A whole hero is one mesh with one
// material, whatever it wears.
import * as THREE from 'three';
import { OUTFITS } from './cosmetics.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fabric, skinMat, std, glowMat, leather, gloss, hairMat, darker, zoned, sewn } from './heroes/paint.js';
import { wear, weld } from './heroes/skin.js';
import ALEX, { INFO as ALEX_I } from './heroes/skins/alex.js';
import MIRA, { INFO as MIRA_I } from './heroes/skins/mira.js';
import IVO, { INFO as IVO_I } from './heroes/skins/ivo.js';
import SHADE, { INFO as SHADE_I } from './heroes/skins/shade.js';
import SPARK from './heroes/skins/spark.js';
import ORBIT from './heroes/skins/orbit.js';
import SHERIFF, { INFO as SHERIFF_I } from './heroes/skins/sheriff.js';
import { buildPincho, buildPanther, buildFox, buildSquirrel, buildDragon, buildFrog } from './animals.js';
import { modelParts } from './real/models.js';
import { SHERIFF_MODELS } from './sheriff/sheriffModels.js';

export const HEROES = [
  { id: 'alex', skill: 'edge', name: { bg: 'Алекс', en: 'Alex' }, desc: { bg: 'Момче от квартала. Кулата го вика от малък.', en: 'A kid from the block. The tower has been calling him for years.' } },
  { id: 'mira', skill: 'edge', name: { bg: 'Мира', en: 'Mira' }, desc: { bg: 'Катерачка с паркур умения. Лека, бърза и безстрашна.', en: 'Parkour climber. Light, fast, fearless.' } },
  { id: 'ivo', skill: 'edge', name: { bg: 'Иво', en: 'Ivo' }, desc: { bg: 'Строител. Познава всяка греда на кулата.', en: 'Builder. Knows every beam of the tower.' } },
  { id: 'orbit', skill: 'edge', name: { bg: 'Орбит', en: 'Orbit' }, desc: { bg: 'Космонавт, който тренира за още по-големи висоти.', en: 'An astronaut training to go higher.' } },
  { id: 'shade', skill: 'edge', name: { bg: 'Сенко', en: 'Shade' }, desc: { bg: 'Нинджа, тих като вятъра.', en: 'A ninja, quiet as the wind.' } },
  { id: 'spark', skill: 'edge', name: { bg: 'Спарк', en: 'Spark' }, desc: { bg: 'Андроид с безкрайна батерия.', en: 'An android with an endless battery.' } },
  { id: 'sheriff', skill: 'edge', name: { bg: 'Шерифът', en: 'The Sheriff' }, desc: { bg: 'Шерифът на малко градче в гората. Не се плаши от тъмното: фенерчето му винаги свети.', en: 'The sheriff of a small town in the woods. Not scared of the dark: his flashlight is always on.' } },
  // skill: an ability the hero always has (the animals catch ledges with their front paws;
  // the people catch an edge too, but only when they touch its top with the hands: 'edge')
  // move: the hero's own feel; the small animals run a little slower and turn more calmly
  { id: 'pincho', skill: 'grab', move: { run: 0.88, acc: 0.75, turn: 0.7 }, name: { bg: 'Пинчо', en: 'Pincho' }, desc: { bg: 'Мини пинчер. Малък на ръст, голям по дух. Не се страхува от нищо.', en: 'A miniature pinscher. Small in size, big in spirit. Afraid of nothing.' } },
  { id: 'panther', skill: 'grab', move: { run: 0.88, acc: 0.75, turn: 0.7 }, name: { bg: 'Пантера', en: 'Panther' }, desc: { bg: 'Черна котка с изумрудени очи. Винаги пада на краката си.', en: 'A black cat with emerald eyes. Always lands on its feet.' } },
  { id: 'fox', skill: 'grab', move: { run: 0.88, acc: 0.75, turn: 0.7 }, name: { bg: 'Рижко', en: 'Rizhko' }, desc: { bg: 'Червена лисица с бял връх на опашката. Хитър и пъргав, винаги намира пътя нагоре.', en: 'A red fox with a white-tipped tail. Clever and nimble, always finds the way up.' } },
  { id: 'squirrel', skill: 'grab', move: { run: 0.88, acc: 0.75, turn: 0.7 }, name: { bg: 'Катеричка', en: 'Katerichka' }, desc: { bg: 'Рижа катеричка с огромна пухкава опашка. Катери се по всичко още от малка.', en: 'A red squirrel with a huge fluffy tail. Has climbed everything since she was little.' } },
  { id: 'dragon', skill: 'grab', move: { run: 0.88, acc: 0.75, turn: 0.7 }, name: { bg: 'Драконче', en: 'Little Dragon' }, desc: { bg: 'Малко зелено драконче с малки крилца. Още не може да лети, затова се катери.', en: 'A little green dragon with tiny wings. It cannot fly yet, so it climbs.' } },
  { id: 'frog', skill: 'grab', move: { run: 0.88, acc: 0.75, turn: 0.7 }, name: { bg: 'Жабок', en: 'Froggy' }, desc: { bg: 'Весел зелен жабок с големи златни очи. Скача от камък на камък още от поточето.', en: 'A cheerful green frog with big golden eyes. Has hopped from stone to stone since the brook.' } },
];

// body measurements (metres)
const M = {
  hipY: 0.93,      // hip joints above the ground
  thigh: 0.43, shin: 0.42, ankle: 0.08,
  upper: 0.28, fore: 0.25,
};
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- geometry
export const rbox = (w, h, d, r, s = r <= 0.003 ? 1 : 2) => new RoundedBoxGeometry(w, h, d, s, r);
export const torus = (R, r, rs = 8, ts = 32, arc = TAU) => new THREE.TorusGeometry(R, r, rs, ts, arc);
// a ring lying flat round a body part (sz: its depth against its width)
export const hring = (R, r, sz = 1, rs = 8, ts = 32) => torus(R, r, rs, ts).rotateX(Math.PI / 2).scale(1, 1, sz);
export const cyl = (r0, r1, h, seg = 16, open = false) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, open);

export function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

// a round cord along points (drawstrings, hoses, brows)
export function tube(pts, r, rs = 6, ts = 0) {
  const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
  return new THREE.TubeGeometry(curve, ts || pts.length * 6, r, rs, false);
}
// a flat band along points (straps): width w, thickness t; out(v) gives the
// direction the band faces at a point
function strap(pts, w, t, out) {
  const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
  const n = Math.max(8, pts.length * 6);
  const pos = [], idx = [];
  const sd = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const u = i / n, c = curve.getPointAt(u), tg = curve.getTangentAt(u);
    const o = out(c).normalize();
    sd.crossVectors(tg, o).normalize();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(c.x + sd.x * a * w / 2 + o.x * b * t / 2, c.y + sd.y * a * w / 2 + o.y * b * t / 2, c.z + sd.z * a * w / 2 + o.z * b * t / 2);
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
    const a = i * 4 + k, b = i * 4 + (k + 1) % 4;
    idx.push(a, a + 4, b, b, a + 4, b + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// faces out from the torso's vertical axis
const outOfBody = (zc = 0) => (v) => new THREE.Vector3(v.x, 0, v.z - zc);

// ---------------------------------------------------------------- the body
// the jointed skeleton every human hero is built on
function skeleton(f) {
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = M.hipY + 0.02;
  root.add(hips);
  const spine = new THREE.Group(); spine.position.y = 0.08;
  hips.add(spine);
  const neck = new THREE.Group(); neck.position.y = f ? 0.425 : 0.435;
  spine.add(neck);
  const head = new THREE.Group(); head.position.y = f ? 0.04 : 0.05;
  neck.add(head);
  const shX = f ? 0.165 : 0.19, shY = f ? 0.36 : 0.375;
  const arms = {}, legs = {};
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const sh = new THREE.Group(); sh.position.set(sx * shX, shY, 0); spine.add(sh);
    const el = new THREE.Group(); el.position.y = -M.upper; sh.add(el);
    const hand = new THREE.Group(); hand.position.y = -M.fore - 0.01; el.add(hand);
    arms[side] = { sh, el, hand, sx };
    const th = new THREE.Group(); th.position.set(sx * (f ? 0.09 : 0.092), -0.02, 0); hips.add(th);
    const kn = new THREE.Group(); kn.position.y = -M.thigh; th.add(kn);
    const an = new THREE.Group(); an.position.y = -M.shin; kn.add(an);
    legs[side] = { th, kn, an, sx };
  }
  return {
    root, hips, spine, neck, head, arms, legs, f, shX, shY,
    shL: arms.L.sh, elL: arms.L.el, shR: arms.R.sh, elR: arms.R.el,
    thL: legs.L.th, knL: legs.L.kn, anL: legs.L.an, thR: legs.R.th, knR: legs.R.kn, anR: legs.R.an,
    hipY: M.hipY, thighLen: M.thigh, shinLen: M.shin, ankleH: M.ankle,
    extras: [], update: null,
  };
}

// ---------------------------------------------------------------- heroes
// What several outfits are sewn with, as zones (heroes/paint.js): a knitted
// band between two heights (n ribs round it), a seam with its stitches
const ribs = (y0, y1, n = 60, c = 0.62, m = '1.0') => ({ g: `float rb = zIn(p.y, ${y0.toFixed(4)}, ${y1.toFixed(4)}) * (${m}); if (rb > 0.0) { float w = 0.5 + 0.5 * sin(atan(p.x, p.z) * ${n.toFixed(1)}); col *= mix(1.0, ${c.toFixed(2)} + ${(1.1 - c).toFixed(2)} * w, rb); hH += rb * w * 0.0016; hK = 0.0; }`, cs: [] });
const seam = (u, v, m = '1.0', w = 0.0011, d = 0.55) => ({ g: `float sm = zLt(abs(${v}), ${w.toFixed(4)}) * (${m}); col *= 1.0 - ${d.toFixed(2)} * sm; hH -= sm * 0.0012;`, cs: [] });
const stitch = (u, v, c, m = '1.0', l = 0.0075, w = 0.0009) => ({ c, m: `zSt(${u}, ${v}, ${l}, ${w}) * (${m})`, d: -0.0006 });

// the eyes: balls painted as eyes (the white, the iris with its rays and dark rim, the pupil, the light in it)
function eyes(r, I, iris, o = {}) {
  const c = I.eye.c, R = I.eye.r, ir = (o.iris || 0.6).toFixed(3), dark = darker(iris, 0.28), light = new THREE.Color(iris).lerp(new THREE.Color(0xffe0b0), 0.35).getHex();
  const m = zoned(std(0xe4dcd4, 0.14), [{ g: `
    vec3 q = (p - vec3(sign(p.x) * ${c[0].toFixed(5)}, ${c[1].toFixed(5)}, ${c[2].toFixed(5)})) / ${R.toFixed(5)};
    vec2 e = q.xy - vec2(-sign(p.x) * 0.035, 0.0); float r = length(e), a = atan(e.y, e.x);
    col = mix(col, vec3(0.62, 0.30, 0.27), smoothstep(0.66, 1.0, abs(q.x)) * 0.3);
    float ray = 0.5 + 0.5 * sin(a * 23.0 + sin(a * 9.0) * 2.0), in1 = smoothstep(${ir}, ${ir} * 0.93, r);
    vec3 irc = mix(uZ0, uZ2, clamp(0.3 * ray + smoothstep(-0.1, -0.45, e.y) * 0.75, 0.0, 1.0));
    irc = mix(irc, uZ1, smoothstep(${ir} * 0.68, ${ir}, r) * 0.9 + smoothstep(0.02, 0.4, e.y) * 0.55);
    col = mix(col, irc, in1); col = mix(col, vec3(0.004), smoothstep(${ir} * 0.5, ${ir} * 0.45, r));
    col *= mix(0.42, 1.0, smoothstep(${(0.62 * (o.open || 1)).toFixed(2)}, 0.1, q.y));
    float gl = smoothstep(0.17, 0.11, length(e - vec2(0.2, 0.25))) + 0.5 * smoothstep(0.1, 0.05, length(e + vec2(0.2, 0.22)));
    zEm += vec3(gl * 0.95); hR = mix(hR, 0.05, in1);`, cs: [iris, dark, light] }]);
  for (const sx of [-1, 1]) add(r.head, new THREE.SphereGeometry(R, 20, 14), m, sx * c[0], c[1], c[2]);
}
// the painting of a face (the head's frame, y up from the neck): lips, lashes and
// brows are drawn on the skin; o.zones: more of them (stubble, freckles)
function faceSkin(I, o) {
  const [ex, ey] = I.eye.c, R = I.eye.r, my = I.mouth.y, mw = I.mouth.w, f = (v) => v.toFixed(5);
  const s = skinMat(o.skin);
  return zoned(s, [
    // blood under the skin: the cheeks, the nose, the ears; a little shade in the sockets
    { c: o.blush || 0xc8553c, k: 0.3, m: `exp(-dot((vec3(ax, p.y, p.z) - vec3(0.047, 0.066, 0.07)) / vec3(0.022, 0.017, 0.03), (vec3(ax, p.y, p.z) - vec3(0.047, 0.066, 0.07)) / vec3(0.022, 0.017, 0.03))) + 0.7 * exp(-dot((p - vec3(0.0, 0.071, 0.1)) / 0.012, (p - vec3(0.0, 0.071, 0.1)) / 0.012)) + smoothstep(0.076, 0.088, ax) * 0.8` },
    { c: darker(o.skin, 0.62), k: 0.42, m: `zGt(p.z, 0.05) * exp(-pow((ax - ${f(ex)}) / 0.02, 2.0) - pow((p.y - ${f(ey + R * 0.75)}) / 0.0075, 2.0))` },
    ...(o.zones || []),
    // the lips
    ...(o.noLips ? [] : [{ c: o.lips || darker(o.skin, 0.72), k: o.lipsK || 0.75, r: 0.38, m: `zGt(p.z, 0.06) * smoothstep(1.0, 0.72, length(vec2(p.x / ${f(mw * 1.06)}, (p.y - ${f(my - 0.0008)} - 0.0014 * pow(ax / ${f(mw)}, 2.0)) / mix(0.0105, 0.0076, step(${f(my)}, p.y)) / ${(o.lipsH || 1).toFixed(2)})))` },
    { c: 0x3a1410, k: 0.8, m: `zGt(p.z, 0.06) * zLt(ax, ${f(mw)}) * zLt(abs(p.y - ${f(my + 0.0002)} - 0.002 * pow(ax / ${f(mw)}, 2.0) + 0.0008 * sin(ax / ${f(mw)} * 3.14)), 0.0009)` }]),
    // the lashes: the edge of the upper lid
    { c: o.lash || 0x1a100b, k: 0.92, m: `zGt(p.z, 0.05) * zIn(length(vec3(ax, p.y, p.z) - vec3(${f(ex)}, ${f(ey)}, ${f(I.eye.c[2])})), ${f(R * 0.9)}, ${f(R + 0.0019 + (o.lashes || 0))}) * zGt(p.y, ${f(ey + R * 0.02)})` },
    // the brows: short strokes along an arch
    { g: `if (p.z > 0.03) { float u = (ax - 0.013) / 0.044, yb = ${f(ey + (o.browY || 0.0245))} + ${f(o.browArch || 0.005)} * sin(clamp(u, 0.0, 1.0) * 2.5) - ${f(o.browIn || 0.0015)} * (1.0 - u);
      float th = ${f(o.browH || 0.0058)} * (1.0 - 0.55 * smoothstep(0.35, 1.0, u)) * smoothstep(-0.03, 0.12, u) * smoothstep(1.04, 0.85, u), v = (p.y - yb) / max(th, 1e-4);
      float hs = 0.55 + 0.45 * sin(ax * 1500.0 + v * 1.6 + 2.0 * sin(ax * 500.0)); float bz = step(-0.03, u) * step(u, 1.04) * smoothstep(1.0, 0.45, abs(v) + 0.16 * (1.0 - hs));
      col = mix(col, uZ0, bz * ${(o.browK || 0.92).toFixed(2)}); hR = mix(hR, 0.8, bz); }`, cs: [o.brow || 0x2a1c14] },
  ], o.cut || null);
}

// the head: the face painted on it, the neck under it plain
const headOn = (r, piece, I, m) => wear(r, piece, { head: m, all: skinMat(m.color.getHex(THREE.SRGBColorSpace)) });

// 01 Alex: navy hoodie with orange panels, fingerless gloves, a watch, jeans, high-tops
function buildAlex() {
  const r = skeleton(false);
  r.head.scale.setScalar(1.12);
  const NAVY = 0x222a3f, ORANGE = 0xdb6219, GREY = 0x969ca6;
  headOn(r, ALEX.head, ALEX_I, faceSkin(ALEX_I, { skin: 0xe0a884, brow: 0x3a2214, lips: 0xb5705c, browIn: -0.003 }));
  eyes(r, ALEX_I, 0x58351a, { iris: 0.57 });
  wear(r, ALEX.hair, zoned(hairMat(0x6b3d1f), [{ c: 0x2e180b, m: 'smoothstep(0.17, 0.06, p.y) * smoothstep(0.05, 0.075, ax + max(0.0, -p.z) * 0.6)', k: 0.6 }, { c: 0xa9692f, m: 'smoothstep(0.2, 0.245, p.y)', k: 0.45 }]));

  // hoodie: navy, orange raglan shoulders, side panels and forearms, grey piping, knitted hem and cuffs
  const A = 'zArm(p, vec2(0.19, 1.405))', NECK = '(0.083 + (p.y - 1.46) * 0.05)';
  wear(r, ALEX.hoodie, sewn(fabric(NAVY, 0.88, 0.5), [
    { g: `vec3 A = ${A}; float e = max(-(A.x + 0.004 + 0.55 * max(0.0, A.y + 0.03)), -(A.y + 0.25 * A.z + 0.125));     // (the raglan)
      e = min(e, max(max(0.128 - ax, p.y - 1.29 + 0.3 * (ax - 0.13)), 0.985 - p.y) + 9.0 * step(0.0, 0.17 - length(p.xy - vec2(sign(p.x) * 0.36, 1.30))));
      e = min(e, max(A.y + 0.33 + 0.12 * A.z, -A.y - 0.479) + 9.0 * step(0.13, abs(A.x)));
      float o = zLt(e, 0.0); col = mix(col, uZ0, o); float pp = zIn(e, 0.0, 0.0065); col = mix(col, uZ1, pp); hH += pp * 0.0008;`, cs: [ORANGE, GREY] },
    { c: ORANGE, m: `zGt(p.y, 1.405) * zLt(length(p.xz - vec2(0.0, (p.y - 1.43) * 0.12)), ${NECK})`, k: 0.9 },
    // the pocket: its seams, the dark of its mouths
    stitch('p.y', 'max(ax - 0.112 + (p.y - 1.075) * 0.62, ax - 0.112) + 0.0045', 0x5b6788, 'zGt(p.z, 0.0) * zIn(p.y, 1.0, 1.155)'),
    stitch('p.x', 'p.y - 1.1495', 0x5b6788, 'zGt(p.z, 0.0) * zLt(ax, 0.064)'),
    { c: 0x0b0e18, m: 'zGt(p.z, 0.0) * zIn(p.y, 1.08, 1.152) * zLt(abs(ax - 0.114 + (p.y - 1.075) * 0.62), 0.0024)', k: 0.85 },
    ribs(0.94, 0.9855, 150, 0.78, 'zLt(ax, 0.23)'), { c: 0x0d111d, m: 'zIn(p.y, 0.984, 0.9865) * zLt(ax, 0.23)', k: 0.6, d: 0.001 },
    { g: `vec3 A = ${A}; float cu = zLt(A.y, -0.4805) * zGt(ax, 0.3), w = 0.5 + 0.5 * sin(atan(A.x, A.z) * 34.0); col *= mix(1.0, 0.76 + 0.3 * w, cu); hH += cu * w * 0.0014; float ln = zIn(A.y, -0.4825, -0.4795) * zGt(ax, 0.3); col *= 1.0 - 0.6 * ln; float sm = zLt(abs(p.z), 0.0011) * zLt(A.x, 0.0) * zLt(A.y, -0.07) * zGt(A.y, -0.48); col *= 1.0 - 0.45 * sm; hH -= sm * 0.001;`, cs: [] },
  ]));
  const cord = fabric(0xe08a4a, 0.7, 0.4), tip = std(0xb9bec6, 0.3, 0.9);
  for (const sx of [-1, 1]) {
    add(r.spine, tube([[sx * 0.024, 0.392, 0.128], [sx * 0.033, 0.36, 0.139], [sx * 0.037, 0.31, 0.139], [sx * 0.04, 0.265 - sx * 0.006, 0.141]], 0.0034, 6), cord);
    add(r.spine, cyl(0.0043, 0.0043, 0.018, 8), tip, sx * 0.04, 0.256 - sx * 0.006, 0.141);
    add(r.spine, torus(0.0052, 0.0016, 5, 14), tip, sx * 0.024, 0.392, 0.1275, -0.35);
  }
  // fingerless gloves (black, orange on the back of the hand) and the watch on the left wrist
  const glove = (sx) => zoned(skinMat(0xe0a884), [
    { g: 'float gl = zGt(p.y, -0.1003); col = mix(col, uZ0, gl); hR = mix(hR, 0.62, gl); if (gl > 0.5) hK = 4.0;', cs: [0x1d1f25] },
    { c: ORANGE, m: `zIn(p.y, -0.078, -0.036) * zGt(p.x * ${sx.toFixed(1)}, 0.004) * zLt(abs(p.z), 0.024)` },
    { c: 0x3a3e48, m: 'zIn(p.y, -0.022, 0.006)', d: -0.001 }, { c: 0x000000, m: 'zIn(p.y, -0.1003, -0.0965)', k: 0.5 },
    { c: 0xf2d6c4, m: `zLt(p.y, -0.143) * zGt(p.x * ${sx.toFixed(1)}, -0.045)`, k: 0.25 },
  ]);
  wear(r, ALEX.hand, glove, { on: 'handL', local: true });
  wear(r, ALEX.hand, glove, { on: 'handR', local: true, mirror: true });
  const elL = r.arms.L.el;
  add(elL, hring(0.041, 0.0075, 1, 8, 28), std(0x24262b, 0.55), 0, -M.fore + 0.002, 0);
  add(elL, rbox(0.012, 0.032, 0.029, 0.004), std(ORANGE, 0.35, 0.2), 0.0425, -M.fore + 0.002, 0);
  add(elL, rbox(0.004, 0.025, 0.022, 0.002), std(0x05070b, 0.08, 0.3), 0.0488, -M.fore + 0.002, 0);
  add(elL, rbox(0.002, 0.004, 0.013, 0.0008), glowMat(0x59e0ff, 1.2), 0.0503, -M.fore + 0.006, 0);
  // jeans: faded fronts, seams with orange thread, back pockets, worn knees
  const denim = 0x35588c, pale = 0x86a5cf, dk = 0x1d3052, thr = 0xc98a4a;
  const bp = 'zLt(p.z, -0.03) * zIn(p.y, 0.9, 0.984)', TX = 'ax - 0.092';
  wear(r, ALEX.jeans, sewn(fabric(denim, 0.86, 0.35, 'twill'), [
    { c: pale, m: 'smoothstep(0.01, 0.085, p.z) * smoothstep(1.0, 0.86, p.y) * (0.35 + 0.65 * smoothstep(0.3, 0.62, p.y) * (0.6 + 0.4 * smoothstep(0.75, 0.55, p.y))) * (0.8 + 0.4 * zN(p.xy * vec2(60.0, 9.0)))', k: 0.62 },
    { c: pale, m: 'smoothstep(-0.05, -0.12, p.z) * smoothstep(0.98, 0.9, p.y) * smoothstep(0.8, 0.88, p.y)', k: 0.35 },
    { c: dk, m: `max(smoothstep(0.03, 0.075, ${TX}), smoothstep(-0.03, -0.075, ${TX})) * (1.0 - smoothstep(0.0, 0.05, abs(p.z))) * zLt(p.y, 0.9) + 0.8 * smoothstep(0.24, 0.1, p.y)`, k: 0.42 },
    seam('p.y', 'p.z + 0.003', `zGt(${TX}, 0.0) * zLt(p.y, 0.98)`), stitch('p.y', 'p.z - 0.004', thr, `zGt(${TX}, 0.0) * zLt(p.y, 0.98)`), seam('p.y', 'p.z + 0.006', `zLt(${TX}, 0.0) * zLt(p.y, 0.86)`),
    seam('p.y', 'p.x', 'zGt(p.y, 0.86)'), stitch('p.y', 'p.x - 0.006', thr, 'zGt(p.z, 0.0) * zGt(p.y, 0.88)'),
    { c: dk, m: `${bp} * zGt(max(abs(ax - 0.072) - 0.0355, 0.9045 + abs(ax - 0.072) * 0.42 - p.y), 0.0) * zLt(max(abs(ax - 0.072) - 0.038, 0.902 + abs(ax - 0.072) * 0.42 - p.y), 0.0)`, k: 0.6 },
    stitch('p.y', 'abs(ax - 0.072) - 0.0325', thr, `${bp} * zGt(p.y, 0.918)`), stitch('p.x', 'p.y - 0.9095 - abs(ax - 0.072) * 0.42', thr, 'zLt(p.z, -0.03) * zLt(abs(ax - 0.072), 0.0325)'),
    stitch('p.x', 'p.y - 0.945 + abs(ax - 0.072) * 0.35', thr, 'zLt(p.z, -0.03) * zLt(abs(ax - 0.072), 0.0325)'),
    stitch('atan(' + TX + ', p.z) * 0.06', 'p.y - 0.1305', thr), { c: pale, m: 'zLt(p.y, 0.1175)', k: 0.45 },
  ]));
  // high-top sneakers: black with orange heel and collar, white stripes, a white sole and toe
  const upper = zoned(leather(0x23252c, 0.55, 0.2), [
    { c: ORANGE, m: 'zLt(p.z + 0.35 * p.y, -0.038) * zLt(p.y, 0.03)' },
    { c: ORANGE, m: 'zGt(p.y - 0.2 * p.z, 0.062) * zGt(length(p.xz - vec2(0.0, -0.006)), 0.0405)' },
    { c: 0xf0efea, m: 'zGt(p.z, 0.112 - 0.4 * abs(p.x))', r: 0.45 },
    { c: 0xf0efea, m: '(zIn(p.z + 0.55 * p.y, 0.012, 0.0215) + zIn(p.z + 0.55 * p.y, 0.031, 0.0395)) * zGt(ax, 0.027) * zLt(p.y, 0.012)', d: -0.0008 },
    { c: 0xf7a25c, m: 'zGt(p.y, -0.03) * zLt(length(p.xz - vec2(0.0, -0.006)), 0.0405)', k: 0.8 },
    stitch('p.y', 'p.z + 0.35 * p.y + 0.0345', 0x8b8f99, 'zLt(p.y, 0.03)'), stitch('p.x', 'p.z - 0.108 + 0.4 * abs(p.x)', 0x8b8f99),
  ]);
  const sole = zoned(std(0xf1efe9, 0.62), [{ c: ORANGE, m: 'zIn(p.y, -0.0665, -0.0615)', r: 0.5 }, { c: 0x9a968c, m: 'zLt(p.y, -0.0755)', k: 0.8 }]), laces = fabric(0xf2f1ec, 0.8, 0.3, 'rib');
  for (const [side, mirror] of [['L', false], ['R', true]]) { const o = { on: 'an' + side, local: true, mirror }; wear(r, ALEX.shoe, upper, o); wear(r, ALEX.sole, sole, o); wear(r, ALEX.lace, laces, o); }
  return r;
}

// a hand, a shoe and such, on both sides: made for the left, mirrored for the right
const pair = (r, piece, mats, on) => { for (const [side, mirror] of [['L', false], ['R', true]]) wear(r, piece, mats, { on: on + side, local: true, mirror }); };
// a chain of n joints hanging from a part, len apart (a ponytail, a scarf): named p0, p1... for wear()
function links(r, parent, p, n, len, x, y, z) {
  const out = [];
  r.more = r.more || {};
  for (let i = 0; i < n; i++) { const g = new THREE.Group(); g.position.set(i ? 0 : x, i ? -len : y, i ? 0 : z); (i ? out[i - 1] : parent).add(g); out.push(g); r.more[p + i] = g; }
  return out;
}

// 02 Mira: high ponytail, teal-and-orange tank, wrapped wrists, chalk bag, cargo capris with knee pads, trail shoes
function buildMira() {
  const r = skeleton(true);
  r.head.scale.setScalar(1.1);
  const TEAL = 0x17a39c, ORANGE = 0xf07a22, SKIN = 0xd59b78, BLACK = 0x1c1a20;
  r.tail = links(r, r.head, 't', 6, 0.068, 0, 0.206, -0.112);
  headOn(r, MIRA.head, MIRA_I, faceSkin(MIRA_I, { skin: SKIN, brow: 0x1c1310, lips: 0xb5574c, lipsK: 0.85, browH: 0.0044, browArch: 0.0065, browY: 0.0248, browIn: -0.0045, lashes: 0.0005, lash: 0x0c0808 }));
  eyes(r, MIRA_I, 0x4a2c16, { iris: 0.62 });
  // sleek black hair, a teal headband with an orange line, the tie, the ponytail
  const bandY = 'abs(p.y - (0.141 + 0.27 * p.z))';
  wear(r, MIRA.hair, zoned(hairMat(BLACK, 1.0), [
    { g: `float b = zLt(${bandY}, 0.0125); col = mix(col, uZ0, b); hR = mix(hR, 0.75, b); if (b > 0.5) hK = 1.0; float l = zLt(${bandY}, 0.0024); col = mix(col, uZ1, l);`, cs: [TEAL, ORANGE] },
    { g: 'vec3 T = normalize(vec3(0.0, 0.096, -0.088)); float h = dot(p - vec3(0.0, 0.11, 0.0), T); float t = zIn(h, 0.134, 0.153) * zLt(length(p - vec3(0.0, 0.11, 0.0) - T * h), 0.03); col = mix(col, uZ0, t); if (t > 0.5) hK = 1.0;', cs: [ORANGE] },
  ]));
  wear(r, MIRA.tail, hairMat(BLACK, 1.0));
  r.update = (dt, t, s) => {
    const sw = Math.max(-1, Math.min(1, s.vy * 0.06)), sp = Math.min(1, s.speed / 6);
    r.tail.forEach((seg, i) => {
      if (i === 0) seg.rotation.x = 1.45 - sw * 0.35 - sp * 0.15 + Math.sin(t * 6) * 0.05 * (1 + s.speed * 0.15);
      else seg.rotation.x = -0.27 + sp * 0.15 + sw * 0.1 + Math.sin(t * 6 - i * 0.8) * 0.08 * (1 + s.speed * 0.15);
      seg.rotation.z = Math.sin(t * 4.2 - i * 0.7) * 0.1;
    });
  };
  const skin = sewn(skinMat(SKIN), [{ c: 0xc8755a, m: 'exp(-pow((length(vec2(abs(p.x), p.y) - vec2(0.345, 1.176))) / 0.03, 2.0)) * zLt(p.z, 0.0)', k: 0.3 }]);
  wear(r, MIRA.skin, skin); wear(r, MIRA.shin, skin);
  // the tank: teal, dark bindings, orange sides
  wear(r, MIRA.tank, sewn(fabric(TEAL, 0.72, 0.5, 'rib'), [
    { c: ORANGE, m: 'zGt(ax, 0.113 + 0.25 * max(0.0, 1.12 - p.y)) * zLt(p.y, 1.27)' },
    { c: 0x2b3038, m: 'zIn(ax - 0.113 - 0.25 * max(0.0, 1.12 - p.y), -0.004, 0.0) * zLt(p.y, 1.27)', d: 0.0006 },
    { c: 0x23272e, m: 'zGt(p.y, mix(1.36 + 3.0 * ax * ax, 1.285 + 9.0 * ax * ax + 0.05 * smoothstep(0.05, 0.075, ax), step(-0.01, p.z))) + zLt(length(vec2((ax - 0.171) / 0.075, (p.y - 1.345) / mix(0.216, 0.131, step(p.y, 1.345)))), 1.0) + zLt(p.y, 0.9775)' },
    { c: ORANGE, m: 'zIn(p.y - 0.6 * ax, 1.198, 1.206) * zGt(p.z, 0.0) * zLt(ax, 0.109) + zIn(p.y - 0.6 * ax, 1.183, 1.187) * zGt(p.z, 0.0) * zLt(ax, 0.109)', d: -0.0005 },
    seam('p.y', 'p.x', 'zLt(p.z, 0.0)'),
  ]));
  // cargo capris, the knee pads, the belt with the chalk bag and the thigh straps
  const TX = 'ax - 0.09';
  wear(r, MIRA.capris, sewn(fabric(0x2c2e36, 0.86, 0.45, 'twill'), [
    { c: 0x474a55, m: 'smoothstep(0.02, 0.09, p.z) * smoothstep(1.0, 0.85, p.y)', k: 0.35 },
    seam('p.y', `p.z + 0.003`, `zGt(${TX}, 0.0) * zLt(p.y, 0.98)`), seam('p.y', 'p.x', 'zGt(p.y, 0.86)'), seam('p.x', 'p.y - 0.278', '1.0'),
    stitch('p.y', `max(abs(p.z - 0.004) - 0.0425, 0.0)`, 0x6a6e7a, `zGt(${TX}, 0.055) * zIn(p.y, 0.66, 0.745) * step(0.041, abs(p.z - 0.004))`), stitch('p.z', 'p.y - 0.753', 0x6a6e7a, `zGt(${TX}, 0.055) * zLt(abs(p.z - 0.004), 0.045)`),
  ]));
  wear(r, MIRA.kit, sewn(leather(0x1a1b20, 0.6, 0.15), [
    { g: 'float b = zGt(p.y, 0.9) * zLt(p.z, -0.05) * zLt(length(p.xz - vec2(-0.108, -0.098)), 0.052) * zLt(p.x, -0.06); col = mix(col, uZ0, b); hR = mix(hR, 0.9, b); if (b > 0.5) hK = 1.0; float o = b * zIn(p.y, 0.94, 0.95); col = mix(col, uZ1, o); float w = b * zLt(length(p.xz - vec2(-0.108, -0.098)), 0.034) * zGt(p.y, 0.99); col = mix(col, uZ2, w);', cs: [0x7f8a96, ORANGE, 0xf4f4f0] },
    { c: 0x9aa0a8, m: 'zGt(p.z, 0.0985) * zLt(ax, 0.0235) * zGt(p.y, 0.98)', r: 0.3, mt: 0.9 }, { c: 0x16171b, m: 'zGt(p.z, 0.1) * zLt(ax, 0.014) * zLt(abs(p.y - 1.008), 0.0095)' },
    { c: TEAL, m: 'zLt(abs(p.y - 0.806), 0.0022)', k: 0 },
  ]));
  pair(r, MIRA.pad, zoned(gloss(0x3a3d45, 0.5, 0, 0.35), [{ c: TEAL, m: 'zLt(abs(abs(p.y + 0.012) - 0.018), 0.0022) * zLt(ax, 0.04)' }]), 'kn');
  // wrist wraps and fingerless gloves
  pair(r, MIRA.hand, zoned(skinMat(SKIN), [
    { g: 'float g = zGt(p.y, -0.0903); col = mix(col, uZ0, g); hR = mix(hR, 0.7, g); if (g > 0.5) hK = 4.0; float w = zGt(p.y, -0.0135); col = mix(col, uZ1, w); hR = mix(hR, 0.95, w); if (w > 0.5) hK = 1.0;', cs: [0x2a2622, 0xd4c7ae] },
    { c: TEAL, m: 'zIn(p.y, -0.0903, -0.083)' }, { c: TEAL, m: 'zIn(p.y, -0.074, -0.03) * zLt(abs(p.z), 0.0185) * zGt(p.x * 1.0, 0.003)', k: 0 },
    { c: 0xf2cdb8, m: 'zLt(p.y, -0.128) * zGt(abs(p.x), 0.0)', k: 0.12 },
  ]), 'hand');
  // trail shoes: teal and black, orange accents, a chunky sole
  pair(r, MIRA.shoe, zoned(fabric(0x1f8fa8, 0.62, 0.35), [
    { c: 0x17191d, m: 'zLt(p.y, -0.041 + 0.02 * smoothstep(0.06, 0.13, p.z)) + zLt(p.z + 0.3 * p.y, -0.056) + zGt(p.y, 0.024) + zLt(ax, 0.013) * zGt(p.z, 0.0)', kd: 'leather' },
    { c: ORANGE, m: '(zIn(p.z - 0.6 * p.y, 0.045, 0.053) + zIn(p.z - 0.6 * p.y, 0.062, 0.067)) * zGt(ax, 0.022)', d: -0.0008 },
    { c: ORANGE, m: 'zIn(p.y, -0.01, 0.03) * zLt(p.z + 0.3 * p.y, -0.0585) * zLt(ax, 0.008)' },
  ]), 'an');
  pair(r, MIRA.sole, zoned(std(0x1d1f24, 0.8), [{ c: ORANGE, m: 'zIn(p.y, -0.0595, -0.0545)' }, { c: 0xe9e7e1, m: 'zGt(p.y, -0.0545)' }]), 'an');
  pair(r, MIRA.lace, fabric(ORANGE, 0.8, 0.3), 'an');
  return r;
}

// 03 Ivo: big build, hard hat with a headlamp, hi-vis vest, tool belt, work trousers and boots
function buildIvo() {
  const r = skeleton(false);
  r.head.scale.setScalar(1.1);
  const own = new THREE.Group();
  r.head.add(own); r.more = { hat: own };
  const SKIN = 0xc98b69, YEL = 0xf2b705, ORANGE = 0xff6d12, SIL = 0xd3d7dc, LIME = 0xd9f23a;
  headOn(r, IVO.head, IVO_I, faceSkin(IVO_I, { skin: SKIN, brow: 0x2a1c14, lips: 0xa4604e, browH: 0.0078, browArch: 0.003, browY: 0.0245, browIn: -0.0025, zones: [
    { c: 0x5f473b, m: 'smoothstep(0.052, 0.032, p.y + 0.1 * max(0.0, 0.05 - p.z)) * smoothstep(-0.03, 0.02, p.z) * smoothstep(-0.012, 0.006, p.y) + smoothstep(0.047, 0.053, p.y) * smoothstep(0.068, 0.058, p.y) * smoothstep(0.032, 0.018, ax) * smoothstep(0.06, 0.08, p.z) * (0.7 + 0.3 * zN(p.xy * 900.0))', k: 0.36 }] }));
  eyes(r, IVO_I, 0x4a3422, { iris: 0.58, open: 0.9 });
  wear(r, IVO.hair, hairMat(0x2f241c, 0.5));
  // hard hat: glossy yellow, a black band, the headlamp (r.ownHat: taken off while the player wears a hat of their own, cosmetics.js)
  wear(r, IVO.hat, zoned(gloss(YEL, 0.28, 0, 0.9), [
    { c: 0x1d1e21, m: 'zLt(abs(p.y - 0.163 - 0.1 * p.z), 0.0082) * zGt(length((p - vec3(0.0, 0.137, -0.004)) / vec3(0.1215, 0.113, 0.1345)), 1.022) * zGt(p.y, 0.1455)', r: 0.7 },
    { c: 0x26282d, m: 'zGt(p.z, 0.1225) * zGt(p.y, 0.158) * zLt(ax, 0.034)', r: 0.45 },
    { c: 0xfff4d0, m: 'zGt(p.z, 0.13) * zLt(length(p.xy - vec2(0.0, 0.177)), 0.0186)', e: 1.5 },
    { c: 0x9a9fa6, m: 'zGt(p.z, 0.143) * zIn(length(p.xy - vec2(0.0, 0.177)), 0.0186, 0.021)', r: 0.3, mt: 0.9 },
    { c: ORANGE, m: 'zLt(length(vec2(ax - 0.128, 0.0) * step(p.z, 0.0) + (p.yz - vec2(0.2, -0.01)) * step(0.09, ax)), 0.0)', k: 0 },
  ]), { on: 'hat', local: true });
  r.ownHat = [own];
  // the grey tee, the vest: silver stripes edged in lime, a zip, pockets
  wear(r, IVO.tee, sewn(fabric(0x7c8288, 0.9, 0.45), [{ c: 0x5f646b, m: 'zGt(p.y, 1.38) * zLt(length(p.xz - vec2(0.0, 0.012)), 0.1075) + zLt(zArm(p, vec2(0.19, 1.405)).y, -0.129) * zGt(ax, 0.22)', k: 0.7 }, stitch('atan(p.x, p.z) * 0.1', 'zArm(p, vec2(0.19, 1.405)).y + 0.1265', 0x4c5057, 'zGt(ax, 0.22)')]));
  wear(r, IVO.vest, sewn(fabric(ORANGE, 0.72, 0.4), [
    { c: LIME, m: 'zIn(p.y, 1.128, 1.232) + zIn(ax, 0.066, 0.116) * zGt(p.y, 1.13)' },
    { c: SIL, m: 'zIn(p.y, 1.139, 1.163) + zIn(p.y, 1.197, 1.221) + zIn(ax, 0.076, 0.106) * zGt(p.y, 1.221)', r: 0.35, mt: 0.35 },
    { g: 'float hx = zGt(p.y, 1.128) * (zIn(p.y, 1.139, 1.163) + zIn(p.y, 1.197, 1.221) + zIn(ax, 0.076, 0.106) * zGt(p.y, 1.221)); vec2 h = fract(p.xy * 210.0) - 0.5; col *= 1.0 - 0.22 * hx * step(0.4, max(abs(h.x + h.y), abs(h.x - h.y)));', cs: [] },
    { c: 0x26282c, m: 'zGt(p.z, 0.0) * zLt(ax, 0.0052) * zLt(p.y, 1.27)', r: 0.4 }, { c: 0xb9bdc3, m: 'zGt(p.z, 0.0) * zLt(ax, 0.0022) * zLt(p.y, 1.27) * step(0.4, fract(p.y * 260.0))', r: 0.3, mt: 0.9 },
    { c: LIME, m: 'zGt(p.z, 0.0) * zGt((p.y - (1.262 + 1.95 * ax)) * 0.46, -0.0115) * zGt(p.y, 1.25) + zLt(length(vec2((ax - 0.192) / 0.081, (p.y - 1.36) / mix(0.236, 0.148, step(p.y, 1.36)))), 1.0)' },
    stitch('p.x', 'p.y - 1.0875', 0x9c3c06, 'zGt(p.z, 0.0) * zLt(abs(ax - 0.088), 0.039)'), seam('p.y', 'p.z', 'zGt(ax, 0.13)'), { c: 0xb34608, m: 'zLt(p.y, 0.978)', k: 0.6 },
  ]));
  wear(r, IVO.arms, sewn(skinMat(SKIN), [{ c: 0x4a3224, m: 'zN(vec2(atan(zArm(p, vec2(0.19, 1.405)).x, p.z) * 14.0, zArm(p, vec2(0.19, 1.405)).y * 60.0)) * smoothstep(-0.3, -0.42, zArm(p, vec2(0.19, 1.405)).y) * smoothstep(-0.03, 0.02, zArm(p, vec2(0.19, 1.405)).x)', k: 0.2 }]));
  pair(r, IVO.hand, zoned(skinMat(SKIN), [{ c: 0xe8bfa4, m: 'zLt(p.y, -0.16) * zGt(ax, 0.0)', k: 0.15 }]), 'hand');
  // work trousers with dark knee patches, the belt and its tools, heavy boots
  const TX = 'ax - 0.092', thr = 0x8f8a6a;
  wear(r, IVO.pants, sewn(fabric(0x4a4837, 0.88, 0.35, 'twill'), [
    { c: 0x2f2d24, m: `zGt(p.z, 0.0) * zLt(max(abs(${TX}) - 0.052, abs(p.y - 0.4875) - 0.1125), 0.0)` },
    { c: 0x6d6950, m: 'smoothstep(0.02, 0.09, p.z) * smoothstep(1.0, 0.8, p.y)', k: 0.3 }, { c: 0x7a6d50, m: 'smoothstep(0.3, 0.12, p.y) * zN(p.xy * 50.0)', k: 0.35 },
    stitch('p.y', `abs(${TX}) - 0.0485`, thr, 'zGt(p.z, 0.0) * zIn(p.y, 0.38, 0.595)'), stitch('p.x', 'abs(p.y - 0.4875) - 0.1085', thr, `zGt(p.z, 0.0) * zLt(abs(${TX}), 0.048)`),
    seam('p.y', 'p.z + 0.003', `zGt(${TX}, 0.0) * zLt(p.y, 0.98)`), seam('p.y', 'p.x', 'zGt(p.y, 0.86)'), stitch('p.z', 'p.y - 0.75', thr, `zGt(${TX}, 0.05) * zLt(abs(p.z - 0.002), 0.048)`),
  ]));
  wear(r, IVO.kit, sewn(leather(0x5a3a22, 0.55, 0.25), [
    { c: 0x3b2516, m: 'zLt(abs(abs(p.y - 1.0) - 0.0155), 0.0012)', k: 0.6 }, stitch('atan(p.x, p.z) * 0.15', 'abs(p.y - 1.0) - 0.0165', 0xc79a62, 'zLt(abs(p.y - 1.0), 0.0205) * zGt(p.y, 0.98)'),
    { c: 0xb9bec5, m: 'zGt(p.z, 0.139) * zLt(ax, 0.031) * zGt(p.y, 0.97)', r: 0.28, mt: 0.92 },
    { g: 'float t = zGt(p.z, 0.1) * zLt(length(p.xy - vec2(-0.098, 0.988)), 0.046) * zLt(p.x, -0.066); col = mix(col, uZ0, t); hR = mix(hR, 0.35, t); if (t > 0.5) hK = 0.0; float c = t * zGt(p.z, 0.1425) * zLt(length(p.xy - vec2(-0.098, 0.988)), 0.0172); col = mix(col, uZ1, c);', cs: [0xe8b820, 0x222326] },
    { g: 'float a = zGt(p.y, 0.99) * zIn(p.x, 0.183, 0.213) * zGt(p.y + step(p.y, 1.0205) * -1.0, 0.5); vec3 k = p.z < 0.014 ? uZ0 : p.z < 0.038 ? uZ1 : uZ2; col = mix(col, k, a); hR = mix(hR, 0.3, a); if (a > 0.5) hK = 0.0;', cs: [0x2a5ab8, 0xc02a2a, 0xe0b010] },
    { g: 'vec3 q = p - vec3(-0.192, 1.0, 0.046); float m = zGt(q.y, 0.021) * zLt(abs(q.x), 0.02) * zGt(p.y, 1.0215); col = mix(col, uZ0, m); hM = mix(hM, 0.92, m); hR = mix(hR, 0.3, m); if (m > 0.5) hK = 0.0; float h = zLt(q.y, -0.03) * zLt(abs(q.z), 0.014) * zLt(length(vec2(q.x - 0.05 * q.y, q.z)), 0.0175); col = mix(col, q.y < -0.115 ? uZ2 : uZ1, h); hR = mix(hR, 0.5, h); if (h > 0.5) hK = 0.0;', cs: [0x9aa1a9, 0xe8b820, 0x1c1d20] },
  ]));
  pair(r, IVO.shoe, zoned(leather(0x6a4629, 0.55, 0.3), [
    { c: 0x43290f, m: 'zGt(p.z, 0.1) + zLt(p.z, -0.047) * zLt(p.y, 0.025)', k: 0.7 }, { c: 0x3a2415, m: 'zGt(p.y, 0.054)', k: 0.8 }, { c: 0x8d6338, m: 'zN(p.zy * vec2(70.0, 70.0)) * zLt(p.y, -0.01)', k: 0.35 },
    stitch('p.x', 'p.z - 0.0975', 0xc79a62), stitch('p.y', 'p.z + 0.0445', 0xc79a62, 'zLt(p.y, 0.022)'), { c: 0x2a1c12, m: 'zLt(ax, 0.013) * zGt(p.z, 0.02) * zGt(p.y, -0.03)', k: 0.5 },
  ]), 'an');
  pair(r, IVO.sole, zoned(std(0x2a211a, 0.88), [{ c: 0x8c6a3e, m: 'zGt(p.y, -0.051)', k: 0.8 }]), 'an');
  pair(r, IVO.lace, fabric(0xc7a25a, 0.8, 0.3), 'an');
  return r;
}

// 04 Orbit: white space suit with grey flex joints, gold mirror visor, life-support pack, LEDs
function buildOrbit() {
  const r = skeleton(false);
  r.head.scale.setScalar(1.12);
  const W = 0xdfe1e4, P = 0xe9ebee, GREY = 0xa9adb3, FLEX = 0x3d4148, BLUE = 0x3fd0ff, ORANGE = 0xff8a2a;
  // (his pack rides on a bone of its own, r.ownBack: put away while something else is worn on the back)
  const pack = new THREE.Group(); r.spine.add(pack); r.more = { pack }; r.ownBack = [pack];
  const A = 'zArm(p, vec2(0.19, 1.405))', TX = 'ax - 0.092';
  // the suit: padded cloth, dark ribbed joints, grey quilted sides, orange bands on one arm and leg
  wear(r, ORBIT.top, sewn(fabric(W, 0.78, 0.3), [
    { c: GREY, m: 'zGt(ax, 0.118) * zLt(p.y, 1.262) * zLt(ax, 0.21)', k: 0.9 },
    { g: `vec3 A = ${A}; float arm = zGt(ax, 0.225); float f = arm * (zLt(abs(A.y + 0.28), 0.0465) + zLt(abs(A.y + 0.045), 0.0) + zLt(A.y, -0.485)); col = mix(col, uZ0, clamp(f, 0.0, 1.0)); float o = arm * zIn(A.y, -0.185, -0.165) + arm * zIn(A.y, -0.155, -0.149); col = mix(col, p.x > 0.0 ? uZ1 : uZ2, clamp(o, 0.0, 1.0) * 0.95);
      float s = arm * zLt(abs(A.z), 0.0011) * zLt(A.x, 0.0) * zGt(A.y, -0.23); col *= 1.0 - 0.35 * s; hH -= s * 0.001;`, cs: [FLEX, ORANGE, BLUE] },
    seam('p.y', 'p.x', 'zLt(p.z, 0.0)'), { c: 0x9a9184, m: 'zN(p.xy * 40.0) * zN(p.zy * 23.0)', k: 0.2 },
  ]));
  wear(r, ORBIT.legs, sewn(fabric(W, 0.78, 0.3), [
    { c: FLEX, m: 'zLt(abs(p.y - 0.5), 0.0465) + zLt(abs(p.y - 0.185), 0.032)' }, { c: GREY, m: `zGt(${TX}, 0.0775) * zIn(p.y, 0.655, 0.81) * zLt(abs(p.z - 0.004), 0.051)`, k: 0.85 },
    { c: ORANGE, m: 'zIn(p.y, 0.6, 0.62) * zGt(p.x, 0.0) + zIn(p.y, 0.585, 0.591) * zGt(p.x, 0.0)' }, { c: BLUE, m: 'zIn(p.y, 0.6, 0.62) * zLt(p.x, 0.0) + zIn(p.y, 0.585, 0.591) * zLt(p.x, 0.0)' },
    { c: 0x3a3d44, m: `zGt(${TX}, 0.0775) * zLt(abs(p.y - 0.7665), 0.0013)`, k: 0.8 }, { c: BLUE, m: `zGt(${TX}, 0.09) * zLt(max(abs(p.y - 0.73) - 0.0035, abs(p.z - 0.004) - 0.018), 0.0)`, e: 1.6 },
    seam('p.y', 'p.x', 'zGt(p.y, 0.86)'), seam('p.y', 'p.z', `zLt(${TX}, 0.0) * zLt(p.y, 0.86)`), { c: 0x9a8e7a, m: 'smoothstep(0.5, 0.12, p.y) * zN(p.xy * 40.0)', k: 0.35 },
  ]));
  // the helmet and its gold visor, the lamps, the discs over the ears
  wear(r, ORBIT.helm, zoned(gloss(0xeceef0, 0.24, 0, 0.9), [
    { c: 0x2c2f35, m: 'zGt(p.z, -0.02) * zLt((pow(pow(ax / 0.107, 3.0) + pow(abs(p.y - 0.118) / 0.0735, 3.0), 0.3333) - 1.0) * 0.0735, 0.0055)', r: 0.4 },
    { c: GREY, m: 'zLt(length(p.yz - vec2(0.112, -0.01)), 0.0395) * zGt(ax, 0.125)', r: 0.35, mt: 0.4 }, { c: 0x24272c, m: 'zLt(length(p.yz - vec2(0.112, -0.01)), 0.0215) * zGt(ax, 0.125)' },
    { g: 'float q = length(p.yz - vec2(0.112, -0.01)); float g = zGt(ax, 0.14) * zIn(q, 0.0085, 0.0145); col = mix(col, vec3(0.0), g); zEm += (p.x > 0.0 ? uZ0 : uZ1) * g * 2.2; float l = zGt(p.z, 0.0725) * zGt(p.y, 0.2) * zLt(max(abs(ax - 0.1) - 0.0125, abs(p.y - 0.216) - 0.0085), 0.0); col = mix(col, vec3(0.0), l); zEm += uZ2 * l * 1.7;', cs: [BLUE, ORANGE, 0xfff4dc] },
    { c: ORANGE, m: 'zLt(ax, 0.0145) * zLt(p.z - 0.4 * (p.y - 0.2), 0.0) * zGt(ax, 0.009)' }, { c: 0x8f949b, m: 'zLt(abs(p.y - 0.02), 0.001) + zLt(abs(p.z + 0.055), 0.0009) * zGt(ax, 0.02)', k: 0.7 },
  ]));
  wear(r, ORBIT.visor, new THREE.MeshPhysicalMaterial({ color: 0xc98a22, metalness: 0.95, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04 }));
  // the chest unit, collar, harness, hoses, belt
  const cU = 'vec3 c = p - vec3(0.0, 1.325, 0.118); c = vec3(c.x, dot(c, vec3(0.0, 0.99166, -0.12892)), dot(c, vec3(0.0, 0.12892, 0.99166))); float inU = zGt(c.z, -0.02) * zLt(max(ax - 0.112, abs(c.y + 0.03) - 0.098), 0.0) * zGt(p.y, 1.19) * zGt(p.z, 0.095)';
  wear(r, ORBIT.gear, sewn(fabric(FLEX, 0.72, 0.3), [
    { g: `${cU}; float pl = inU * zGt(c.z, -0.022) * zLt(max(ax * 0.8 + abs(c.y) * 0.6 - 0.1085, abs(c.y) - 0.0625), 0.0) + inU * zLt(max(ax - 0.0415, abs(c.y + 0.092) - 0.0315), 0.0); pl = clamp(pl, 0.0, 1.0); col = mix(col, uZ0, pl); hR = mix(hR, 0.32, pl); if (pl > 0.5) hK = 0.0;
      float sc = inU * zLt(max(ax - 0.0425, abs(c.y - 0.02) - 0.0215), 0.0) * zGt(c.z, 0.026); vec2 g = (c.xy - vec2(-0.042, 0.0)) / vec2(0.084, 0.041); float wv = zLt(abs(g.y - 0.42 - 0.22 * sin(g.x * 26.0) * exp(-pow((g.x - 0.45) * 5.0, 2.0))), 0.04), bars = step(0.72, g.y) * step(0.3, fract(g.x * 9.0)) * step(g.y, 0.72 + 0.2 * zH(vec2(floor(g.x * 9.0), 3.0))); col = mix(col, vec3(0.006, 0.014, 0.02), sc); hR = mix(hR, 0.08, sc); zEm += uZ1 * sc * (wv * 1.6 + bars * 0.8 + 0.03);
      float k0 = inU * zGt(c.z, 0.034); for (int i = -1; i <= 1; i++) { float b = k0 * zLt(length(vec2(ax - 0.071, c.y - float(i) * 0.021 - 0.002)), 0.0062); vec3 bc = i == 0 ? uZ2 : uZ1; if (p.x * float(i) > 0.0) bc = uZ3; col = mix(col, vec3(0.0), b); zEm += bc * b * 1.3; }
      float m = inU * zGt(c.z, 0.034) * zLt(length(vec2(c.x, c.y + 0.092)), 0.0205); col = mix(col, uZ4, m); float d = m * zIn(length(vec2(c.x, c.y + 0.092)), 0.0085, 0.0145); col = mix(col, vec3(0.0), d); zEm += uZ1 * d * 2.2;`, cs: [P, BLUE, ORANGE, 0xdfe6ea, GREY] },
    { c: GREY, m: 'zGt(p.y + 0.12 * p.z, 1.455) * zLt(length(p.xz + vec2(0.0, 0.004)), 0.125) * zGt(length(p.xz + vec2(0.0, 0.004)), 0.08)', r: 0.3, mt: 0.6 }, { c: ORANGE, m: 'zLt(abs(p.y + 0.12 * p.z - 1.4915), 0.0028) * zLt(length(p.xz + vec2(0.0, 0.004)), 0.13)', r: 0.4 },
    { c: 0xc4c8cd, m: 'zGt(p.z, 0.128) * zLt(max(ax - 0.031, abs(p.y - 1.035) - 0.0215), 0.0)', r: 0.28, mt: 0.85 }, { c: 0xc9ccd1, m: 'zGt(p.z, 0.075) * zLt(max(abs(ax - 0.128) - 0.0305, abs(p.y - 1.0) - 0.0345), 0.0) * zGt(ax, 0.09)', k: 0.95 },
    { c: ORANGE, m: 'zGt(ax, 0.1) * zGt(p.z, 0.075) * zLt(max(abs(ax - 0.128) - 0.012, abs(p.y - 1.012) - 0.003), 0.0)' },
  ]));
  // the life-support pack: grey ribs, tanks, thrusters, lights, aerials
  wear(r, ORBIT.pack, sewn(gloss(P, 0.34, 0, 0.5), [
    { c: GREY, m: 'zLt(p.z, -0.262) * zLt(max(ax - 0.0975, abs(p.y - 1.25) - 0.1145), 0.0)', r: 0.45, mt: 0.3 }, { c: 0x3a3e45, m: 'zLt(p.z, -0.262) * zLt(max(ax - 0.082, abs(p.y - 1.25) - 0.098), 0.0) * step(0.55, fract(p.y * 48.0))', k: 0.9 },
    { c: ORANGE, m: 'zGt(ax, 0.098) * zLt(abs(abs(p.y - 1.245) - 0.085), 0.0052) * zLt(p.z, -0.205)' }, { c: GREY, m: 'zGt(ax, 0.0985) * zLt(p.z, -0.205) * zLt(abs(p.y - 1.245), 0.17)', k: 0.0 },
    { c: 0x4a4e56, m: 'zLt(p.y, 1.062)', r: 0.35, mt: 0.8 }, { c: ORANGE, m: 'zLt(p.y, 1.043) * zLt(length(vec2(ax - 0.078, p.z + 0.2)), 0.026)', e: 1.8 },
    { c: ORANGE, m: 'zGt(p.y, 1.622)', e: 2.2 }, { c: 0x4a4e56, m: 'zIn(p.y, 1.49, 1.62)', r: 0.35, mt: 0.8, k: 0.8 }, { c: BLUE, m: 'zLt(p.z, -0.255) * zIn(p.y, 1.402, 1.41) * zLt(ax, 0.06)', e: 2.0 },
  ]), { on: 'pack' });
  pair(r, ORBIT.should, zoned(gloss(P, 0.3, 0, 0.7), [{ c: GREY, m: 'zLt(abs(p.y + 0.058), 0.0065)', r: 0.4, mt: 0.4 }, { c: 0x9aa0a8, m: 'zLt(abs(p.z), 0.0009) * zGt(p.y, -0.05)', k: 0.7 }]), 'sh');
  pair(r, ORBIT.fore, zoned(gloss(P, 0.3, 0, 0.7), [{ c: GREY, m: 'zLt(p.y, -0.21)', r: 0.35, mt: 0.6 }, { g: 'float s = zGt(ax, 0.0655) * zLt(max(abs(p.y + 0.142) - 0.027, abs(p.z - 0.012) - 0.0175), 0.0); col = mix(col, vec3(0.008, 0.018, 0.026), s); hR = mix(hR, 0.08, s); vec2 g = vec2((p.z + 0.0055) / 0.035, (p.y + 0.169) / 0.054); zEm += uZ0 * s * (0.03 + 1.3 * step(0.45, fract(g.y * 6.0)) * step(g.x, 0.25 + 0.65 * zH(vec2(floor(g.y * 6.0), 1.0))) * step(0.12, g.x)); float e = zLt(abs(p.y + 0.142) - 0.034, 0.0) * zGt(ax, 0.055) * (1.0 - s); col = mix(col, uZ1, e * 0.9);', cs: [BLUE, FLEX] }]), 'el');
  pair(r, ORBIT.knee, zoned(gloss(GREY, 0.4, 0.1, 0.4), [{ c: FLEX, m: 'zLt(abs(abs(p.y + 0.004) - 0.024), 0.0022)' }]), 'kn');
  pair(r, ORBIT.hand, zoned(fabric(0xeceef0, 0.72, 0.25), [{ c: FLEX, m: 'zLt(p.y, -0.103) * step(0.45, fract(p.y * 23.9 + 0.2))', k: 0.75 }, { c: GREY, m: 'zGt(ax, 0.006) * zLt(max(abs(p.z) - 0.028, abs(p.y + 0.054) - 0.025), 0.0)', r: 0.4 }, { c: ORANGE, m: 'zIn(p.y, 0.004, 0.011)' }, { c: 0x6a6f77, m: 'zLt(p.y, -0.165)', k: 0.8 }]), 'hand');
  pair(r, ORBIT.shoe, zoned(gloss(P, 0.38, 0, 0.45), [{ c: GREY, m: 'zGt(p.z, 0.084) + zLt(p.z, -0.044) * zLt(p.y, 0.027)', r: 0.45 }, { c: FLEX, m: 'zLt(abs(p.z - 0.034 - 0.3 * p.y), 0.0125) * zGt(p.y, -0.05) * zLt(p.y, 0.04) + zGt(p.y, 0.0725)', r: 0.7 }, { c: ORANGE, m: 'zIn(p.y, 0.052, 0.063)' }]), 'an');
  pair(r, ORBIT.sole, zoned(std(0x2d3036, 0.85), [{ c: ORANGE, m: 'zIn(p.y, -0.056, -0.0525)' }]), 'an');
  return r;
}

// 05 Shade: black hood and mask, crimson scarf flying, armoured forearms and shins, katana, tabi
function buildShade() {
  const r = skeleton(false);
  r.head.scale.setScalar(1.12);
  const SUIT = 0x24262d, CRIM = 0x8c1a2e, DARK = 0x17181d;
  const kat = new THREE.Group(); kat.position.set(-0.02, 0.24, -0.15); kat.rotation.z = 0.62; r.spine.add(kat);
  r.scarf = links(r, r.neck, 's', 6, 0.11, 0.045, 0, -0.098);
  r.more.kat = kat;
  // (the sword and its strap: put away while something else is worn on the back; so is the scarf's flying end, but for wings)
  const belt = new THREE.Group(); r.spine.add(belt); r.ownBack = [kat, belt]; r.overBack = [r.scarf[0]];
  wear(r, SHADE.head, faceSkin(SHADE_I, { skin: 0xd2a07e, brow: 0x18110d, browH: 0.006, browArch: 0.004, browY: 0.021, browIn: 0.0025, noLips: true }));
  eyes(r, SHADE_I, 0x5a4630, { iris: 0.58, open: 0.75 });
  const cloth = (z) => sewn(fabric(SUIT, 0.9, 0.14), z || []);
  // the hood and the mask (a touch lighter), a seam over the crown
  wear(r, SHADE.hood, zoned(fabric(SUIT, 0.9, 0.14), [
    { c: 0x34373f, m: 'zGt(p.z, 0.012) * zLt(p.y, 0.0885 + 0.05 * ax) * zLt(length(vec2(p.x, p.z - 0.02)), 0.112) * zGt(p.y, 0.012) * zGt(0.105 - length((p - vec3(0.0, 0.05, 0.0)) * vec3(1.15, 1.0, 1.0)), 0.0)', k: 0 },
    { c: 0x3b3e47, m: 'zLt(abs(length(vec2(p.x / 0.0605, (p.y - 0.1055) / 0.0275)) - 1.24), 0.05) * zGt(p.z, 0.02) * zGt(p.y, 0.09)', k: 0.8 }, seam('p.z', 'p.x', 'zGt(p.y, 0.14)')]));
  wear(r, SHADE.cowl, cloth());
  // the scarf, its end flying behind
  wear(r, SHADE.scarf, zoned(fabric(CRIM, 0.8, 0.6), [{ c: 0x5c0f1d, m: 'zN(vec2(atan(p.x, p.z) * 5.0, p.y * 90.0))', k: 0.4 }]));
  wear(r, SHADE.tail, zoned(fabric(CRIM, 0.8, 0.6), []));
  const sm3 = std(0x2a2620, 0.35, 0.8);
  r.update = (dt, t, s) => {
    // standing it hangs down the back and sways; running it streams out behind
    const sp = Math.min(1, s.speed / 6), air = Math.max(-0.5, Math.min(0.5, s.vy * 0.04));
    r.scarf.forEach((seg, i) => {
      const base = i === 0 ? 0.32 + sp * 1.05 - air : 0.06 + sp * 0.04;
      seg.rotation.x = base + Math.sin(t * (2.2 + sp * 5) - i * 0.9) * (0.05 + sp * 0.16);
      seg.rotation.z = Math.sin(t * (1.7 + sp * 3.4) - i * 0.7) * (0.05 + sp * 0.1);
      seg.rotation.y = Math.sin(t * 1.9 - i * 0.6) * (0.08 + sp * 0.15);
    });
  };
  // the wrap jacket and its skirt, the sash with a knot and a pouch
  const e = '((p.x - (p.y - 1.375) * 0.52 + 0.012) * 0.88)', e2 = '((-p.x - (p.y - 1.375) * 0.52 + 0.012) * 0.88)';
  wear(r, SHADE.jacket, cloth([
    { c: 0x3a3d47, m: `zGt(p.z, 0.0) * zLt(ax, 0.16) * (zIn(${e}, 0.0, 0.0195) + zLt(${e}, 0.0) * zIn(${e2}, 0.0, 0.0195))`, k: 0.9 }, { c: 0x08090c, m: `zGt(p.z, 0.0) * zLt(ax, 0.16) * zIn(${e}, -0.004, 0.0)`, k: 0.8 },
    stitch('p.y', `${e} - 0.017`, 0x5c606c, 'zGt(p.z, 0.0) * zLt(ax, 0.16)'), seam('p.y', 'p.x', 'zLt(p.z, 0.0) * zGt(p.y, 1.13)'),
  ]));
  wear(r, SHADE.skirt, cloth([{ c: 0x3a3d47, m: 'zLt(p.y, 0.868 + 0.012 * sin(atan(p.z / 0.72, p.x) * 5.0))', k: 0.8 }]));
  wear(r, SHADE.sash, sewn(fabric(0x1c1d23, 0.85, 0.4), [{ c: CRIM, m: 'zLt(abs(p.y - 1.105), 0.0035) * zLt(length(p.xz / vec2(1.0, 0.72)), 0.186)', k: 0 }, { c: 0x2b2019, m: 'zGt(p.z, 0.05) * zIn(p.x, -0.145, -0.082) * zGt(length(p.xz / vec2(1.0, 0.72)), 0.166)', k: 1, kd: 'leather' }]));
  wear(r, SHADE.pants, cloth());
  // the sword: a lacquered scabbard, the guard, the wrapped grip
  wear(r, SHADE.saya, zoned(gloss(0x141519, 0.22, 0.1, 0.9), [{ c: CRIM, m: 'zLt(min(abs(p.y - 0.155), abs(p.y - 0.1)), 0.004)', r: 0.7 }, { c: 0x8d8570, m: 'zLt(p.y, -0.405)', mt: 0.9, r: 0.35 }]), { on: 'kat', local: true });
  wear(r, SHADE.tsuba, zoned(sm3, [{ c: 0xa58b4c, m: 'zGt(length(p.xz), 0.0295)' }]), { on: 'kat', local: true });
  wear(r, SHADE.grip, zoned(fabric(CRIM, 0.7, 0.4), [{ c: 0x15151a, m: 'zGt(max(sin(atan(p.z, p.x * 1.3) * 2.0 + p.y * 175.0), sin(-atan(p.z, p.x * 1.3) * 2.0 + p.y * 175.0)), 0.25) * zIn(p.y, 0.226, 0.432)' }, { c: 0x8d8570, m: 'zGt(p.y, 0.434) + zLt(p.y, 0.224)', r: 0.35, mt: 0.9 }]), { on: 'kat', local: true });
  add(belt, strap([[-0.08, 0.4, -0.115], [-0.12, 0.415, 0.02], [-0.05, 0.33, 0.128], [0.06, 0.2, 0.135], [0.13, 0.11, 0.115]], 0.02, 0.006, outOfBody(0.012)), leather(0x2b2019, 0.6, 0.2));
  // armoured forearm guards and shin guards with steel edges, dark gloves, split-toed shoes
  const plate = (y0, y1, n) => zoned(gloss(0x3f434c, 0.38, 0.65, 0.3), [
    { g: `float u = (${y0.toFixed(3)} - p.y) * ${(n / (y0 - y1)).toFixed(3)}, f = fract(u), in1 = zIn(p.y, ${y1.toFixed(3)}, ${y0.toFixed(3)}); float ed = (zGt(f, 0.9) + zLt(min(${y0.toFixed(3)} - p.y, p.y - ${y1.toFixed(3)}), 0.0055)) * in1; col = mix(col, uZ0, clamp(ed, 0.0, 1.0)); hR = mix(hR, 0.24, clamp(ed, 0.0, 1.0)); hM = mix(hM, 1.0, clamp(ed, 0.0, 1.0)); col *= 1.0 - 0.3 * in1 * smoothstep(0.35, 0.0, f);`, cs: [0xb9bec7] }]);
  pair(r, SHADE.fore, plate(-0.045, -0.222, 3), 'el');
  const shinM = plate(-0.075, -0.385, 4);
  pair(r, SHADE.shin, zoned(shinM, [...shinM.userData.zones, { g: 'float k = max(zLt(p.z, -0.037), 0.0); col = mix(col, uZ0, k); hR = mix(hR, 0.88, k); hM = mix(hM, 0.0, k); if (k > 0.5) hK = 1.0;', cs: [SUIT] }]), 'kn');
  pair(r, SHADE.hand, zoned(fabric(DARK, 0.75, 0.35), [{ c: 0x3f434c, m: 'zLt(max(abs(p.z) - 0.024, abs(p.y + 0.05) - 0.02), 0.0) * zGt(ax, 0.004)', r: 0.35, mt: 0.7 }, { c: 0x34363f, m: 'zGt(p.y, -0.014)' }]), 'hand');
  pair(r, SHADE.shoe, zoned(fabric(0x1e1f25, 0.82, 0.35), [{ c: 0x3a3d47, m: 'zGt(p.y, 0.0)', k: 0.7 }, { c: 0x0b0c0f, m: 'zLt(abs(abs(p.x) - 0.012 + (p.z - 0.1) * -0.12), 0.0018) * zGt(p.z, 0.094)', k: 0.0 }]), 'an');
  pair(r, SHADE.sole, std(0x121317, 0.85), 'an');
  return r;
}

// 07 The Sheriff: a weathered lawman of a small town in the woods. A felt hat
// with a creased crown, a brown canvas work jacket with a fleece collar over a
// khaki shirt, the star on his chest, a radio on the belt, dark jeans and worn
// boots; a flashlight in his right hand, always on. (The hat, the star, the
// flashlight and the radio are modelled: art/sculta/sheriff/.)
const _sheriff = new Map();
function sheriffModel(parent, name, mats, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, k = 1) {
  if (!_sheriff.has(name)) _sheriff.set(name, modelParts(SHERIFF_MODELS[name], () => [1, 1]));
  for (const q of _sheriff.get(name)) {
    const g = q.geo.clone();
    g.deleteAttribute('uv');
    if (k !== 1) g.scale(k, k, k);
    add(parent, g, mats(q.mat), x, y, z, rx, ry, rz);
  }
}
function buildSheriff() {
  const r = skeleton(false);
  r.head.scale.setScalar(1.1);
  const SKIN = 0xb98262, KHAKI = 0xc2ab7f, BROWN = 0x553620;
  // a few days' stubble, a moustache, short dark hair grey at the temples
  headOn(r, SHERIFF.head, SHERIFF_I, faceSkin(SHERIFF_I, { skin: SKIN, brow: 0x33261c, lips: 0x95604c, browH: 0.0072, browArch: 0.0032, browY: 0.0225, browIn: 0.0006, zones: [
    { c: 0x54402f, m: 'smoothstep(0.056, 0.03, p.y + 0.12 * max(0.0, 0.05 - p.z)) * smoothstep(-0.03, 0.02, p.z) * smoothstep(-0.014, 0.004, p.y) * (0.75 + 0.25 * zN(p.xy * 900.0))', k: 0.45 },
    { g: 'float w = zGt(p.z, 0.02) * (zLt(abs(p.y - 0.142 - 0.05 * ax), 0.0007) + zLt(abs(p.y - 0.15 - 0.04 * ax), 0.0006)) * zLt(ax, 0.034); col *= 1.0 - 0.22 * w; hH -= w * 0.0006;', cs: [] }] }));
  eyes(r, SHERIFF_I, 0x46525c, { iris: 0.57, open: 0.8 });
  wear(r, SHERIFF.hair, zoned(hairMat(0x35281f, 0.7), [{ c: 0x9a948c, m: 'smoothstep(0.055, 0.073, ax) * smoothstep(0.15, 0.09, p.y) * smoothstep(-0.05, 0.0, p.z) + 0.35 * smoothstep(0.02, 0.0, p.y - 0.045) * zGt(p.z, 0.05)', k: 0.75 }]));
  // the materials of the modelled pieces: "kind::rrggbb"
  const mats = new Map();
  const mat = (key) => {
    if (!mats.has(key)) {
      const [k, hex] = key.split('::'), c = parseInt(hex, 16);
      mats.set(key, k === 'felt' ? fabric(c, 0.95, 0.5) : k === 'leather' ? leather(c, 0.55, 0.25) : k === 'gold' ? std(c, 0.26, 0.95)
        : k === 'metal' ? std(c, 0.35, 0.8) : k === 'plastic' ? gloss(c, 0.45, 0, 0.3) : k === 'glow' ? glowMat(c, 2.6) : std(c, 0.6));
    }
    return mats.get(key);
  };
  // the hat (r.ownHat: taken off while the player wears a hat of their own, cosmetics.js)
  const own = new THREE.Group();
  r.head.add(own);
  sheriffModel(own, 'hat', mat);
  r.ownHat = [own];
  // the khaki shirt, the canvas jacket with stitched seams, the fleece collar, the star
  wear(r, SHERIFF.shirt, sewn(fabric(KHAKI, 0.86, 0.35), [
    { c: 0x8a744f, m: 'zIn(ax, 0.0128, 0.0142) * zLt(p.y, 1.43)', k: 0.7 },
    { g: 'float b = 0.0; b = max(b, zLt(length(p.xy - vec2(0.0, 1.375)), 0.0052)); b = max(b, zLt(length(p.xy - vec2(0.0, 1.31)), 0.0052)); b = max(b, zLt(length(p.xy - vec2(0.0, 1.245)), 0.0052)); b = max(b, zLt(length(p.xy - vec2(0.0, 1.18)), 0.0052)); b *= zGt(p.z, 0.0); col = mix(col, uZ0, b); hR = mix(hR, 0.35, b);', cs: [0xe9e1cd] },
  ]));
  const thr = 0xb08a55, A = 'zArm(p, vec2(0.19, 1.405))', px = 'abs(ax - 0.089)';
  wear(r, SHERIFF.jacket, sewn(fabric(BROWN, 0.9, 0.35, 'twill'), [
    { c: 0x7d5a3a, m: 'smoothstep(0.35, 0.75, zN(p.xy * 26.0) * zN(p.zy * 19.0 + 3.0) * 1.9)', k: 0.32 },
    { c: 0x3a2414, m: `zLt(p.y, 1.0385) * zLt(ax, 0.23) + zLt(${A}.y, -0.4635) * zGt(ax, 0.3)`, k: 0.75 },
    { c: 0x452b18, m: `zGt(p.z, 0.0) * zLt(max(${px} - 0.0395, max(p.y - 1.337, 1.302 - p.y - 0.3 * max(0.0, 0.02 - ${px}))), 0.0)`, k: 0.7 },
    stitch('p.x', 'p.y - 1.3055 + 0.3 * max(0.0, 0.02 - abs(ax - 0.089))', thr, `zGt(p.z, 0.0) * zLt(${px}, 0.036)`), stitch('p.y', `${px} - 0.0335`, thr, 'zGt(p.z, 0.0) * zIn(p.y, 1.245, 1.302)'), stitch('p.x', `p.y - 1.2425 - ${px} * 0.22`, thr, `zGt(p.z, 0.0) * zLt(${px}, 0.033)`),
    { c: 0xb8bcc2, m: 'zGt(p.z, 0.0) * zLt(length(vec2(ax - 0.089, p.y - 1.306)), 0.0048)', r: 0.3, mt: 0.9 },
    stitch('p.x', 'p.y - 1.3985', thr, 'zLt(ax, 0.2)'), stitch('p.x', 'p.y - 1.0425', thr, 'zLt(ax, 0.23)'), stitch('p.y', 'ax - 0.0185', thr, 'zGt(p.z, 0.0) * zLt(p.y, 1.2)'),
    { c: 0x1c120a, m: 'zGt(p.z, 0.0) * zLt(p.y, 1.21) * zLt(ax, 0.0016)', k: 0.8 },
    { g: `vec3 A = ${A}; float s = zLt(abs(A.y - 0.012 - 0.32 * A.x), 0.0012) * step(length(A.xz), 0.125); col *= 1.0 - 0.5 * s; hH -= s * 0.0015; float t = zSt(atan(A.x, A.z) * 0.06, A.y + 0.4585, 0.0075, 0.0009) * zGt(ax, 0.3); col = mix(col, uZ0, t);`, cs: [thr] },
    { c: 0xb8bcc2, m: `zGt(ax, 0.3) * zLt(length(vec2(${A}.y + 0.481, p.z + 0.02)), 0.005) * zGt(${A}.x, 0.0)`, r: 0.3, mt: 0.9 },
  ]));
  wear(r, SHERIFF.fleece, sewn(fabric(0xc9bb9f, 0.98, 0.5, 'fleece'), [{ c: 0x9c8b6b, m: 'zN(p.xy * 130.0 + p.z * 90.0)', k: 0.35 }]));
  sheriffModel(r.spine, 'badge', mat, 0.089, 0.336, 0.139, -0.3, 0.1, 0, 1.35);
  pair(r, SHERIFF.hand, zoned(skinMat(SKIN), [{ c: 0xe0b295, m: 'zLt(p.y, -0.15)', k: 0.15 }]), 'hand');
  // the flashlight in his right hand, pointing ahead
  sheriffModel(r.arms.R.hand, 'flashlight', mat, 0.019, -0.07, 0.014, 0.35, 0, 0, 1.2);
  // a leather belt with a silver buckle, the radio on the left hip, a pouch on the right
  wear(r, SHERIFF.kit, sewn(leather(0x3f2817, 0.5, 0.3), [
    stitch('atan(p.x, p.z) * 0.15', 'abs(p.y - 1.0) - 0.0155', 0xb08a55, 'zGt(p.y, 0.981)'), { c: 0xc6cad0, m: 'zGt(p.z, 0.122) * zLt(ax, 0.03)', r: 0.25, mt: 0.95 }, { c: 0xc9a24a, m: 'zLt(p.x, -0.2005) * zLt(length(p.yz - vec2(0.975, 0.02)), 0.006)', r: 0.3, mt: 0.9 },
    stitch('p.z', 'p.y - 0.9715', 0xb08a55, 'zLt(p.x, -0.14) * zLt(abs(p.z - 0.02), 0.03)'),
  ]));
  sheriffModel(r.hips, 'radio', mat, 0.198, 0.055, 0.03, 0, -1.35);
  // dark jeans, lighter at the knees; worn brown boots
  const TX = 'ax - 0.092', dt = 0xb98a4a;
  wear(r, SHERIFF.jeans, sewn(fabric(0x27375a, 0.88, 0.25, 'twill'), [
    { c: 0x5d76a0, m: 'smoothstep(0.01, 0.085, p.z) * smoothstep(1.0, 0.86, p.y) * (0.35 + 0.65 * smoothstep(0.3, 0.6, p.y)) * (0.8 + 0.4 * zN(p.xy * vec2(60.0, 9.0)))', k: 0.42 },
    { c: 0x6a5a44, m: 'smoothstep(0.26, 0.08, p.y) * zN(p.xy * 45.0)', k: 0.4 },
    seam('p.y', 'p.z + 0.003', `zGt(${TX}, 0.0) * zLt(p.y, 0.98)`), stitch('p.y', 'p.z - 0.004', dt, `zGt(${TX}, 0.0) * zLt(p.y, 0.98)`), seam('p.y', 'p.z + 0.006', `zLt(${TX}, 0.0) * zLt(p.y, 0.86)`), seam('p.y', 'p.x', 'zGt(p.y, 0.86)'),
    stitch('p.y', 'abs(ax - 0.075) - 0.0335', dt, 'zLt(p.z, -0.03) * zIn(p.y, 0.92, 0.976)'), stitch('p.x', 'p.y - 0.9045 - abs(ax - 0.075) * 0.42', dt, 'zLt(p.z, -0.03) * zLt(abs(ax - 0.075), 0.0335)'),
    stitch(`atan(${TX}, p.z) * 0.06`, 'p.y - 0.106', dt),
  ]));
  pair(r, SHERIFF.shoe, zoned(leather(0x5f3e25, 0.55, 0.35), [
    { c: 0x3b2414, m: 'zGt(p.z + 0.9 * ax, 0.091) + zLt(p.z + 0.3 * p.y, -0.043)', k: 0.65 }, { c: 0x93683f, m: 'zN(p.zy * 60.0) * zLt(p.y, 0.0)', k: 0.35 },
    stitch('p.x', 'p.z + 0.9 * ax - 0.0875', 0xb08a55), stitch('p.y', 'p.z + 0.3 * p.y + 0.0395', 0xb08a55),
  ]), 'an');
  pair(r, SHERIFF.sole, zoned(std(0x231a13, 0.85), [{ c: 0x6e4c2c, m: 'zGt(p.y, -0.0555)', k: 0.7 }]), 'an');
  return r;
}

// 06 Spark: glossy white and dark titanium android, visible joints, cyan eyes and chest core
function buildSpark() {
  const r = skeleton(false);
  r.head.scale.setScalar(1.04);
  const W = 0xf0f2f5, TI = 0x3c4047, CY = 0x00f0ff;
  const shell = (z) => sewn(new THREE.MeshPhysicalMaterial({ color: W, metalness: 0.3, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.1 }), z);
  // panel lines: thin dark grooves; a few cyan lights, grey service panels, small print
  const line = (m, w = 0.0011) => ({ g: `float l = zLt(abs(${m}), ${w}); col *= 1.0 - 0.72 * l; hH -= l * 0.0012;`, cs: [] });
  const A = 'zArm(p, vec2(0.19, 1.405))';
  wear(r, SPARK.plates, shell([
    { c: TI, m: `zGt(ax, 0.06) * zLt(p.y, 0.93) * (zLt(ax - 0.092, -0.032) + 0.0)`, mt: 0.7, r: 0.4 },
    { c: 0x2a2e35, m: 'zLt(p.y, 0.47) * zLt(p.z, -0.03)', mt: 0.7, r: 0.4 },
    { g: `vec3 A = ${A}; float arm = step(0.235, ax + max(0.0, 1.36 - p.y) * 0.0) * step(A.y, -0.02) * step(length(A.xz), 0.12);
      float l = 0.0, X = ax - 0.092;
      if (arm > 0.5) { l = zLt(abs(A.x + 0.004), 0.0009) * zGt(A.z, 0.0) * zLt(A.y, -0.33) + zLt(abs(A.y + 0.36 + 0.2 * A.z), 0.0011) + zLt(abs(A.y + 0.47), 0.0011) + zLt(abs(A.y + 0.12 - 0.25 * A.z), 0.0011); }
      else if (p.y > 1.12) { l = zLt(abs(p.x), 0.0011) * zLt(p.z, 0.0) + zLt(abs(p.y - 1.298 + 0.2 * ax), 0.0011) * zGt(p.z, 0.0) + zLt(abs(ax - 0.062 - 0.3 * (p.y - 1.3)), 0.0011) * zGt(p.y, 1.298 - 0.2 * ax) * zGt(p.z, 0.0) + zLt(abs(p.y - 1.29 - 0.35 * ax), 0.0011) * zLt(p.z, 0.0) + zLt(abs(ax - 0.05), 0.0011) * zLt(p.z, 0.0) * zLt(p.y, 1.305); }
      else if (p.y < 0.9) { l = zLt(abs(X - 0.012), 0.0010) * zGt(p.z, 0.0) * step(0.56, p.y) + zLt(abs(p.y - 0.78 + 0.35 * X), 0.0011) + zLt(abs(p.y - 0.36 - 0.6 * abs(X)), 0.0011) * zGt(p.z, 0.0) + zLt(abs(p.y - 0.17), 0.0011) + zLt(abs(X + 0.012), 0.0009) * zGt(p.z, 0.0) * step(p.y, 0.36); }
      l = clamp(l, 0.0, 1.0); col *= 1.0 - 0.75 * l; hH -= l * 0.0012;
      // lights: along the forearm, the outer thigh, the shin
      float g = arm > 0.5 ? zLt(abs(A.z), 0.0035) * zGt(A.x, 0.0) * zIn(A.y, -0.44, -0.375) : p.y < 0.75 && p.y > 0.6 ? zLt(abs(p.z), 0.0035) * zGt(X, 0.0) * zIn(p.y, 0.62, 0.72) : p.y < 0.36 ? zLt(abs(X), 0.0032) * zGt(p.z, 0.0) * zIn(p.y, 0.2, 0.3) : 0.0;
      col = mix(col, vec3(0.0), g); zEm += uZ0 * g * 2.0;`, cs: [CY] },
    // hazard ticks and a number on the thigh, a warning mark on the shoulder blade
    { c: 0x2a2e35, m: `zIn(p.y, 0.805, 0.823) * zGt(p.z, 0.02) * zIn(ax - 0.092, -0.01, 0.034) * step(0.5, fract((p.x + p.y) * 90.0))`, k: 0.85 },
  ]));
  // the core: titanium ribs, dark joints, the ring in the chest
  wear(r, SPARK.core, sewn(std(TI, 0.36, 0.75), [
    { c: 0x16191e, m: 'step(0.5, fract(p.y * 42.0)) * zLt(ax, 0.16) * zIn(p.y, 1.0, 1.24)', k: 0.7, r: 0.25 },
    { c: 0x16191e, m: 'step(0.5, fract(p.y * 60.0)) * zGt(p.y, 1.44)', k: 0.7 },
    { g: 'float q = length(p.xy - vec2(0.0, 1.325)), f = zGt(p.z, 0.08); float g = zIn(q, 0.0215, 0.0295) * f, d = zLt(q, 0.0165) * f; col = mix(col, vec3(0.0), max(g, d)); zEm += uZ0 * g * 2.4 + uZ1 * d * (1.1 + 0.5 * step(0.5, fract(atan(p.y - 1.325, p.x) * 0.955))); col *= 1.0 - 0.6 * zIn(q, 0.0165, 0.0215) * f;', cs: [CY, 0x7ff8ff] },
    { c: 0x16191e, m: `zLt(abs(fract(${A}.y * 60.0) - 0.5), 0.22) * zGt(ax, 0.22) * zGt(p.y, 1.0)`, k: 0.6 },
    { g: `vec3 A = ${A}; float e = zLt(length(A.yz + vec2(0.28, 0.0)), 0.0125) * zGt(ax, 0.3) + zLt(length(p.yz - vec2(0.5, 0.0)), 0.0165) * zLt(p.y, 0.6); col = mix(col, uZ0, e); hR = mix(hR, 0.22, e); float c = zIn(length(A.yz + vec2(0.28, 0.0)), 0.0125, 0.0155) * zGt(ax, 0.3) + zIn(length(p.yz - vec2(0.5, 0.0)), 0.0165, 0.02) * zLt(p.y, 0.6); zEm += uZ1 * c * 1.6;`, cs: [0x9aa3ad, CY] },
  ]));
  // the head: a white helmet, a black glass face, two bright eyes behind it
  const helm = zoned(new THREE.MeshPhysicalMaterial({ color: W, metalness: 0.3, roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.08 }), [
    line('p.x', 0.0009), { c: TI, m: 'zLt(length(p.yz - vec2(0.098, -0.008)), 0.031) * zGt(ax, 0.07)', mt: 0.8, r: 0.35 },
    { g: 'float q = length(p.yz - vec2(0.098, -0.008)), s = step(0.07, ax); float g = zIn(q, 0.0165, 0.021) * s; col = mix(col, vec3(0.0), g); zEm += uZ0 * g * 2.2; float d = zLt(q, 0.0125) * s; col = mix(col, uZ1, d);', cs: [CY, 0x16191e] },
    line('length((p.yz - vec2(0.13, -0.02)) * vec2(1.0, 0.8)) - 0.078', 0.001), { c: 0x2a2e35, m: 'zLt(p.y, 0.022) + zIn(p.y, 0.05, 0.053) * zLt(p.z, 0.05)', k: 0.85 },
    { g: 'float g = zLt(ax, 0.0045) * zIn(p.y, 0.158, 0.19) * zGt(p.z, 0.0); col = mix(col, vec3(0.0), g); zEm += uZ0 * g * 1.8;', cs: [CY] },
  ]);
  wear(r, SPARK.helm, helm);
  wear(r, SPARK.visor, zoned(gloss(0x07090c, 0.05, 0.2, 1), [{ g: `vec2 e = vec2(ax - 0.0335, p.y - 0.1005 - 0.14 * (ax - 0.0335)); float d = length(e / vec2(0.0165, 0.0066)); float g = smoothstep(1.06, 0.9, d); float h = exp(-max(0.0, d - 1.0) * 2.4) * 0.22;
    float sc = 0.8 + 0.2 * step(0.5, fract(p.y * 620.0)); zEm += uZ0 * (g * (1.7 + 0.9 * smoothstep(0.8, 0.0, d)) * sc + h); col = mix(col, vec3(0.0), g);
    float m = zLt(abs(p.y - 0.0545), 0.0009) * zLt(ax, 0.016) * step(0.35, fract(p.x * 190.0)); zEm += uZ0 * m * 0.9;`, cs: [CY] }]));
  pair(r, SPARK.hand, zoned(std(TI, 0.36, 0.75), [{ c: 0x16191e, m: 'zLt(abs(fract(p.y * 52.0) - 0.5), 0.16) * zLt(p.y, -0.085)', k: 0.8 }]), 'hand');
  pair(r, SPARK.back, zoned(new THREE.MeshPhysicalMaterial({ color: W, metalness: 0.3, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.1 }), [line('p.y + 0.055', 0.0009)]), 'hand');
  pair(r, SPARK.foot, zoned(new THREE.MeshPhysicalMaterial({ color: W, metalness: 0.3, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.1 }), [
    line('p.z - 0.085 + 0.2 * p.y', 0.0011), line('p.z + 0.035', 0.0011), { c: TI, m: 'zLt(p.y, -0.052)', mt: 0.6, r: 0.5 }, { g: 'float g = zIn(p.y, -0.0505, -0.0465) * zGt(ax, 0.02) * zIn(p.z, -0.02, 0.07); col = mix(col, vec3(0.0), g); zEm += uZ0 * g * 1.8;', cs: [CY] }]), 'an');
  return r;
}

const BUILDERS = { alex: buildAlex, mira: buildMira, ivo: buildIvo, orbit: buildOrbit, shade: buildShade, spark: buildSpark, sheriff: buildSheriff, pincho: buildPincho, panther: buildPanther, fox: buildFox, squirrel: buildSquirrel, dragon: buildDragon, frog: buildFrog };

export function buildHero(id, outfit = null) {
  const b = BUILDERS[id] || buildAlex;
  const r = b();
  if (outfit && OUTFITS[outfit]) dress(r.root, id, OUTFITS[outfit]);
  weld(r.root, r.rest);
  r.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return r;
}

// ---------------------------------------------------------------- outfits
// The colours of each hero's clothes (as built above): a, the main colour, and
// b, the trim. An outfit (cosmetics.js OUTFITS) paints them in its own two,
// each shade kept as far from its role's first colour as it was (lighter,
// darker, greyer); skin, hair, eyes and the rest stay as they are. The
// animals have only their collars.
const DRESS = {
  alex: { a: [0x222a3f], b: [0xdb6219, 0xf7a25c] },
  mira: { a: [0x17a39c, 0x1f8fa8], b: [0xf07a22] },
  ivo: { a: [0xff6d12], b: [0xd9f23a, 0xf2b705, 0xe8b820] },
  orbit: { a: [0xdfe1e4, 0xe9ebee, 0xeceef0], b: [0xff8a2a, 0x3fd0ff] },
  shade: { a: [0x24262d, 0x34363f], b: [0x8c1a2e, 0x5c0f1d] },
  spark: { a: [0xf0f2f5], b: [0x00f0ff, 0x7ff8ff] },
  sheriff: { a: [0x553620, 0x452b18, 0x3a2414], b: [0xc2ab7f] },
  pincho: { a: [], b: [0xd8141f] },
  panther: { a: [], b: [0x2bff9a] },
};
const _h0 = {}, _h1 = {}, _hc = new THREE.Color();
function near(c, hex) {
  _hc.setHex(hex);
  return Math.abs(c.r - _hc.r) + Math.abs(c.g - _hc.g) + Math.abs(c.b - _hc.b) < 0.012;
}
// the colour c of role list (first: the base) in the outfit's colour
function repaint(c, list, to) {
  _hc.setHex(list[0]).getHSL(_h0);
  c.getHSL(_h1);
  const t = new THREE.Color(to).getHSL({});
  const s = _h0.s > 0.05 ? t.s * Math.min(1.6, _h1.s / _h0.s) : t.s;
  c.setHSL(t.h, Math.min(1, s), Math.min(0.96, Math.max(0.03, t.l + (_h1.l - _h0.l) * 0.7)));
}
function dress(root, id, o) {
  const d = DRESS[id];
  if (!d) return;
  const done = new Set();
  const role = (c) => (d.a.some((h) => near(c, h)) ? 'a' : d.b.some((h) => near(c, h)) ? 'b' : null);
  root.traverse((m) => {
    if (!m.isMesh || done.has(m.material)) return;
    const mat = m.material;
    done.add(mat);
    let hit = null;
    const paint = (c) => { const r = role(c); if (!r) return; repaint(c, d[r], o[r]); hit = hit === 'a' ? 'a' : r; };
    if (mat.emissive && mat.emissive.getHex() && !mat.color.getHex()) {
      const r = role(mat.emissive);       // a glow (Spark's lights, the cat's circuits)
      if (r) repaint(mat.emissive, d[r], o[r]);
    } else if (mat.color) paint(mat.color);
    for (const c of mat.userData.zoneCols || []) paint(c);
    if (!hit) return;
    if (mat.sheenColor && mat.sheen > 0 && hit) mat.sheenColor.copy(mat.color).lerp(new THREE.Color(1, 1, 1), 0.35);
    if (o.metal && hit === 'a') { mat.metalness = Math.max(mat.metalness, 0.75); mat.roughness = Math.min(mat.roughness, 0.35); }
    if (o.glow && hit === 'b' && mat.emissive) { mat.emissive.copy(mat.color); mat.emissiveIntensity = Math.max(mat.emissiveIntensity, 0.9); }
  });
}

export function heroIndex(id) {
  const i = HEROES.findIndex((h) => h.id === id);
  return i < 0 ? 0 : i;
}
