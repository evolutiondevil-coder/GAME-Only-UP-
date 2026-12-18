// Playable heroes. Every hero is a jointed human figure (hips, spine, neck,
// head, shoulders, elbows, hands, hips, knees, ankles) about 1.75 m tall. One
// shared skeleton means one set of animations (run cycle with knees and
// elbows, jump, fall, landing crouch) drives every hero; extras such as a
// ponytail or a scarf get their own secondary motion.
//
// The look is sculpted, not textured: the body is modelled (art/sculta/
// body-gen.mjs: a man's and a woman's torso, pelvis, neck, arms, legs, palms,
// and heads with the nose and lips on the skull, src/body/bodyModels.js) with
// eyes, lids, brows and fingers added here; the hair and hoods are grown from
// the same skull (skullPoint); and clothes
// whose panels, stripes, seams and lights are painted in the material from the
// position on the body ("zones"), so a two-tone hoodie costs no extra mesh.
import * as THREE from 'three';
import { OUTFITS } from './cosmetics.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildPincho, buildPanther, buildFox, buildSquirrel, buildDragon, buildFrog } from './animals.js';
import { modelParts } from './real/models.js';
import { BODY_MODELS } from './body/bodyModels.js';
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
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HC = 0.105;  // the centre of the skull above the head joint

// ---------------------------------------------------------------- materials
const WHITE = new THREE.Color(1, 1, 1);
export const fabric = (color, rough = 0.85, sheen = 0.7) => new THREE.MeshPhysicalMaterial({
  color, roughness: rough, metalness: 0, sheen, sheenRoughness: 0.55, sheenColor: new THREE.Color(color).lerp(WHITE, 0.35),
});
const skinMat = (color) => new THREE.MeshPhysicalMaterial({
  color, roughness: 0.5, metalness: 0, sheen: 0.35, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xff8f70),
  clearcoat: 0.08, clearcoatRoughness: 0.6,
});
export const std = (color, rough = 0.5, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
export const glowMat = (color, intensity = 2.2) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 0.3 });
// leather and glossy plastic or ceramic: a clear coat over the colour
const leather = (color, rough = 0.55, coat = 0.3) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: coat, clearcoatRoughness: 0.5 });
export const gloss = (color, rough = 0.25, metal = 0, coat = 0.8) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: 0.15 });
const darker = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();

// Zones: paint a material by the position on the part (metres, in the frame of
// the joint the part hangs from). Each zone is { c: colour, m: a GLSL mask of
// p (the position) and ax (|p.x|), k: strength, e: glow }. zIn/zGt/zLt are
// soft-edged steps.
const ZONE_FN = `
float zIn(float v, float a, float b) { return smoothstep(a - 0.0012, a + 0.0012, v) * (1.0 - smoothstep(b - 0.0012, b + 0.0012, v)); }
float zGt(float v, float a) { return smoothstep(a - 0.0012, a + 0.0012, v); }
float zLt(float v, float a) { return 1.0 - smoothstep(a - 0.0012, a + 0.0012, v); }
vec3 hu(vec3 p) { return normalize((p - vec3(0.0, 0.105, 0.0)) / vec3(0.083, 0.112, 0.1)); }
float hairOut(vec3 p, float lo, float fringe) {
  vec3 u = hu(p);
  float front = smoothstep(0.2, 0.75, u.z);
  float side = smoothstep(0.5, 0.85, abs(u.x)) * (1.0 - front) * smoothstep(-0.75, -0.3, u.z);
  float lim = -0.55 + lo + front * 0.95 + side * 0.62 + fringe * front * (0.6 + 0.22 * sin(u.x * 17.0) + 0.1 * sin(u.x * 29.0 + 1.3)) * 0.06;
  return step(u.y, lim);
}
`;
let zoneId = 0;
export function zoned(mat, zones, cut = null) {
  const cols = zones.map((z) => new THREE.Color(z.c));
  const id = ++zoneId;
  mat.userData.zoned = true;
  mat.userData.zoneCols = cols;
  mat.onBeforeCompile = (sh) => {
    let code = 'vec3 zEm = vec3(0.0);\n{ vec3 p = vZP; float ax = abs(p.x);\n' + (cut ? `if (${cut} > 0.5) discard;\n` : '');
    zones.forEach((z, i) => {
      sh.uniforms['uZ' + i] = { value: cols[i] };
      code += `{ float zm = clamp(${z.m}, 0.0, 1.0)${z.k !== undefined ? ' * ' + z.k.toFixed(3) : ''}; diffuseColor.rgb = mix(diffuseColor.rgb, uZ${i}, zm);${z.e ? ` zEm += uZ${i} * zm * ${z.e.toFixed(2)};` : ''} }\n`;
    });
    code += '}\n';
    sh.vertexShader = 'varying vec3 vZP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvZP = position;');
    sh.fragmentShader = 'varying vec3 vZP;\n' + ZONE_FN + zones.map((_, i) => `uniform vec3 uZ${i};`).join('\n') + '\n'
      + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + code)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += zEm;');
  };
  mat.customProgramCacheKey = () => 'zone' + id;
  if (cut) {
    // the shadow has the same holes
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    dm.onBeforeCompile = (sh) => {
      sh.vertexShader = 'varying vec3 vZP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvZP = position;');
      sh.fragmentShader = 'varying vec3 vZP;\n' + ZONE_FN + sh.fragmentShader.replace('void main() {', `void main() {\n{ vec3 p = vZP; float ax = abs(p.x); if (${cut} > 0.5) discard; }`);
    };
    dm.customProgramCacheKey = () => 'zoneD' + id;
    mat.userData.depth = dm;
  }
  return mat;
}
// a garment cut out of a shell by a GLSL test (smooth edges, any mesh)
const cutMat = (mat, cut, zones = []) => zoned(mat, zones, cut);

// ---------------------------------------------------------------- geometry
export function lathe(pts, seg = 22, sx = 1, sz = 1) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), seg);
  if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
  return g;
}
// A limb hanging down from its joint: rounded ends, tapering from r0 to r1,
// with a muscle bulge centred at bAt (0 = top, 1 = bottom).
export function limbGeo(len, r0, r1, bulge = 0, bAt = 0.3, seg = 16, sz = 1) {
  const pts = [];
  for (let i = 0; i <= 3; i++) { const a = (i / 3) * Math.PI / 2; pts.push([r1 * Math.sin(a), -len - r1 * 0.7 * Math.cos(a)]); }
  // (without a bulge the side is a straight taper: one band draws it the same)
  const n = bulge ? 10 : 1;
  for (let i = 1; i < n; i++) {
    const t = 1 - i / n;
    pts.push([r0 + (r1 - r0) * t + bulge * Math.exp(-Math.pow((t - bAt) / 0.28, 2)), -len * t]);
  }
  for (let i = 0; i <= 3; i++) { const a = Math.PI / 2 - (i / 3) * Math.PI / 2; pts.push([r0 * Math.sin(a), r0 * 0.7 * Math.cos(a)]); }
  return lathe(pts, seg, 1, sz);
}
// (a small sphere, under 2.5 cm, needs fewer segments to look as round; a
// bevel of a few millimetres one step: every triangle of a hero is drawn
// twice a frame, for the picture and for the shadow)
export const sphere = (r, sx = 1, sy = 1, sz = 1, w = 0, h = 0) => {
  const small = r * Math.max(sx, sy, sz) < 0.025;
  return new THREE.SphereGeometry(r, w || (small ? 14 : 20), h || (small ? 10 : 14)).scale(sx, sy, sz);
};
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

// Bake a chain of [x, y, z, rx, ry, rz] transforms into a geometry (fingers,
// a sword): nested parts without nested groups, so they merge with the rest.
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
function bake(geo, ...chain) {
  const m = new THREE.Matrix4(), t = new THREE.Matrix4();
  for (const [x, y, z, rx = 0, ry = 0, rz = 0] of chain) {
    t.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), ONE);
    m.multiply(t);
  }
  return geo.applyMatrix4(m);
}

// A closed body from horizontal cross-sections: superellipses of half width w,
// front depth f and back depth b round (x, z), at height y. n: squareness.
export function loft(rings, seg = 28) {
  const pos = [], idx = [];
  const n = rings.length;
  for (const R of rings) {
    const e = 2 / (R.n || 2.3);
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * TAU, c = Math.cos(a), s = Math.sin(a);
      pos.push((R.x || 0) + R.w * Math.sign(c) * Math.pow(Math.abs(c), e), R.y,
        (R.z || 0) + (s >= 0 ? R.f : R.b) * Math.sign(s) * Math.pow(Math.abs(s), e));
    }
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * seg + i, b = j * seg + (i + 1) % seg, c = a + seg, d = b + seg;
    idx.push(a, c, b, b, c, d);
  }
  const B = pos.length / 3, F = rings[0], L = rings[n - 1];
  pos.push(F.x || 0, F.y - (F.cap || 0), F.z || 0, L.x || 0, L.y + (L.cap || 0), L.z || 0);
  const t = (n - 1) * seg;
  for (let i = 0; i < seg; i++) { const a = i, b = (i + 1) % seg; idx.push(B, a, b, B + 1, t + b, t + a); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// the same along z (shoes): { z, w, y (centre), up, dn }
export function loftZ(rings, seg = 24) {
  return loft(rings.map((r) => ({ y: r.z, w: r.w, f: r.dn, b: r.up, z: -r.y, n: r.n })), seg).rotateX(Math.PI / 2);
}
// The modelled body parts (art/sculta/body-gen.mjs): a fresh copy of a part's
// piece (by its material's name), its normals smooth
const _body = new Map();
function bodyGeo(name, key = 'skin') {
  if (!_body.has(name)) _body.set(name, modelParts(BODY_MODELS[name], () => [1, 1]));
  const g = _body.get(name).find((q) => q.mat.startsWith(key)).geo.clone();
  g.deleteAttribute('uv');
  return g;
}
// the mirror image across x (the right-hand limbs): faces turned back the right way
function mirrorX(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) { p[i] = -p[i]; n[i] = -n[i]; }
  for (let t = 0; t < p.length; t += 9) for (const a of [p, n]) for (let k = 0; k < 3; k++) { const v = a[t + 3 + k]; a[t + 3 + k] = a[t + 6 + k]; a[t + 6 + k] = v; }
  return g;
}
const bySide = (g, sx) => (sx < 0 ? mirrorX(g) : g);
// clothes over a body part: pushed out along the normals by k, by kf at the
// front and kb at the back; the ends (where the part meets the next) less
function grow(g, k, kf = k, kb = k, ends = 0.85) {
  if (!k && !kf && !kb) return g;
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    const d = (k + (kf - k) * Math.max(0, nz) + (kb - k) * Math.max(0, -nz)) * (1 - ends * ny * ny);
    p.setXYZ(i, p.getX(i) + nx * d, p.getY(i) + ny * d, p.getZ(i) + nz * d);
  }
  return g;
}
const torsoGeo = (f, k = 0, kf = k, kb = k) => grow(bodyGeo(f ? 'torsoF' : 'torsoM'), k, kf, kb);
const pelvisGeo = (f, k = 0) => grow(bodyGeo(f ? 'pelvisF' : 'pelvisM'), k);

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

// Merge the direct mesh children of every group by material: far fewer draw calls.
function compact(group) {
  const byMat = new Map();
  for (const c of [...group.children]) {
    if (c.isMesh && !c.userData.keep) {
      c.updateMatrix();
      const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
      g.applyMatrix4(c.matrix);
      if (!byMat.has(c.material)) byMat.set(c.material, []);
      byMat.get(c.material).push(g);
      group.remove(c);
    } else if (c.isGroup || c.isObject3D) compact(c);
  }
  for (const [mat, geos] of byMat) {
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth;
    group.add(m);
  }
}

// ---------------------------------------------------------------- the head
// The skull: a sphere direction (ux, uy, uz) to a point on the sculpted head
// (relative to its centre). o.f: a woman's face, o.hw: width, o.jaw: a broader jaw.
function skullPoint(ux, uy, uz, o) {
  let X = ux * 0.083 * (o.hw || 1), Y = uy * 0.112 * (o.f && uy < 0 ? 0.93 : 1), Z = uz * 0.1;
  const low = sm(0.05, -0.95, uy);                  // the jaw
  const fr = sm(-0.3, 0.8, uz);                     // the face side
  X *= 1 - ((o.f ? 0.29 : 0.27) - (o.jaw || 0)) * low * (0.55 + 0.45 * fr);
  Z += (o.f ? 0.008 : 0.012) * low * sm(0.4, 1, uz);  // the chin forward
  Z += 0.018 * low * sm(0.1, -0.8, uz);               // no skull behind the jaw
  Y -= 0.008 * low * sm(0.3, 1, uz);
  Z -= 0.01 * sm(0.0, -0.8, uz) * sm(-0.5, 0.3, uy);  // a fuller back of the head
  for (const sx of [-1, 1]) {                          // eye sockets
    const d2 = (ux - sx * 0.37) ** 2 + ((uy - 0.08) * 1.2) ** 2 + (uz - 0.925) ** 2;
    Z -= 0.0065 * Math.exp(-d2 / 0.03);
  }
  Z += 0.0045 * Math.exp(-((uy - 0.27) ** 2) / 0.006) * sm(0.6, 0.95, uz);   // brow ridge
  const cb = Math.exp(-((uy + 0.06) ** 2) / 0.02) * sm(0.2, 0.75, uz) * sm(0.2, 0.6, Math.abs(ux));
  X += Math.sign(ux) * 0.005 * cb; Z += 0.003 * cb;    // cheekbones
  return [X, Y, Z];
}
// The head, or a shell of it (hair, a hood, a mask): keep(ux, uy, uz) picks
// the part by sphere direction, grow(ux, uy, uz) lifts it off the skin.
function headGeo(o, keep = null, grow = null, seg = 40) {
  let g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g);
  const p = g.attributes.position;
  const U = p.array.slice();
  for (let i = 0; i < p.count; i++) {
    const ux = U[i * 3], uy = U[i * 3 + 1], uz = U[i * 3 + 2];
    const [X, Y, Z] = skullPoint(ux, uy, uz, o);
    const k = grow ? grow(ux, uy, uz) : 0, l = Math.hypot(X, Y, Z) || 1;
    p.setXYZ(i, X + X / l * k, Y + Y / l * k + HC, Z + Z / l * k);
  }
  g.computeVertexNormals();
  if (!keep) return g;
  const idx = g.index.array, P = [], N = [], nr = g.attributes.normal.array, pa = p.array;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const cx = U[a * 3] + U[b * 3] + U[c * 3], cy = U[a * 3 + 1] + U[b * 3 + 1] + U[c * 3 + 1], cz = U[a * 3 + 2] + U[b * 3 + 2] + U[c * 3 + 2];
    const l = Math.hypot(cx, cy, cz);
    if (!keep(cx / l, cy / l, cz / l)) continue;
    for (const v of [a, b, c]) { P.push(pa[v * 3], pa[v * 3 + 1], pa[v * 3 + 2]); N.push(nr[v * 3], nr[v * 3 + 1], nr[v * 3 + 2]); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return out;
}
// a point on the skin (head frame) in a sphere direction
function onHead(o, ux, uy, uz) {
  const l = Math.hypot(ux, uy, uz);
  const [X, Y, Z] = skullPoint(ux / l, uy / l, uz / l, o);
  return [X, Y + HC, Z];
}
// a band round the head following its shape: a plane through the head at
// height lift (sphere units), tipped forward-up by tilt
const XAXIS = new THREE.Vector3(1, 0, 0);
function headBand(o, tilt, lift, r, push = 0.006) {
  const pts = [];
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * TAU;
    const v = new THREE.Vector3(Math.sin(t), lift, Math.cos(t)).applyAxisAngle(XAXIS, -tilt);
    const [X, Y, Z] = onHead(o, v.x, v.y, v.z);
    const c = new THREE.Vector3(X, Y - HC, Z), l = c.length();
    c.multiplyScalar((l + push) / l);
    pts.push(new THREE.Vector3(c.x, c.y + HC, c.z));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, r, 6, true);
}

// eyes, lids, brows, nose, mouth, ears
function face(head, o, m) {
  const P = (ux, uy, uz) => onHead(o, ux, uy, uz);
  const er = o.f ? 0.0138 : 0.013;
  for (const sx of [-1, 1]) {
    const [ex, ey, ez] = P(sx * 0.37, 0.08, 0.925);
    const cz = ez - er * 0.5;
    add(head, sphere(er, 1, 1, 1, 16, 12), m.eyeWhite, ex, ey, cz);
    add(head, sphere(er * 0.6, 1, 1, 0.4, 16, 8), m.iris, ex, ey - er * 0.05, cz + er * 0.86);
    add(head, sphere(er * 0.28, 1, 1, 0.4, 10, 6), m.pupil, ex, ey - er * 0.05, cz + er * 0.97);
    add(head, sphere(er * 0.1, 1, 1, 1, 6, 4), m.glint, ex + sx * er * 0.2, ey + er * 0.25, cz + er * 1.0);
    // the upper lid comes down over the eye; its edge is the lash line
    const tilt = 0.1 + (o.lid || 0), cap = Math.PI * 0.36;
    add(head, new THREE.SphereGeometry(er * 1.1, 16, 6, 0, TAU, 0, cap).rotateX(tilt).rotateZ(sx * (o.f ? -0.08 : 0.06)), m.lid, ex, ey, cz);
    add(head, torus(er * 1.1 * Math.sin(cap), er * (o.f ? 0.16 : 0.11), 4, 14, Math.PI).rotateX(Math.PI / 2).translate(0, er * 1.1 * Math.cos(cap), 0).rotateX(tilt).rotateZ(sx * (o.f ? -0.08 : 0.06)), m.lash, ex, ey, cz);
    add(head, torus(er * 1.0, er * 0.07, 4, 12, Math.PI * 0.7).rotateX(Math.PI / 2).rotateY(-Math.PI * 0.15).translate(0, -er * 0.25, 0).rotateX(0.5), m.lid, ex, ey, cz);
    // brows: the inner end low for a determined look
    const bw = o.f ? 0.0032 : 0.0045;
    const b0 = P(sx * 0.16, 0.25, 0.97), b1 = P(sx * 0.36, 0.31 + (o.f ? 0.03 : 0), 0.92), b2 = P(sx * 0.58, 0.27, 0.8);
    add(head, tube([[b0[0], b0[1], b0[2] + 0.003], [b1[0], b1[1], b1[2] + 0.003], [b2[0], b2[1], b2[2] + 0.002]], bw, 5), m.brow);
    // ears (modelled): the root on the side of the head, the top tipped back
    const [ax, ay, az] = P(sx, 0.0, 0.05);
    for (const [k, mat] of [['skin', m.ear || m.skin], ['lid', m.lid]]) add(head, bySide(bodyGeo('ear', k), sx), mat, ax - sx * 0.0015, ay + 0.002, az - 0.01, -0.12, sx * 0.3, 0);
  }
  // the nose is modelled on the head and the lips with it (headM / headF);
  // the line of the mouth between them
  if (!o.noLips) add(head, bodyGeo(o.f ? 'headF' : 'headM', 'lips').scale(o.hw || 1, 1, 1), m.lips);
  const [, my, mz] = P(0, -0.43, 1);
  const lw = o.f ? 0.0215 : 0.0185;
  add(head, tube([-0.8, -0.4, 0, 0.4, 0.8].map((q) => [q * lw * (o.hw || 1), my - 0.0004 + 0.0012 * q * q, mz + 0.0003 + 0.0082 * Math.sqrt(1 - q * q)]), 0.0008, 5), m.mouth);
}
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
const SIDES = [['L', 1], ['R', -1]];

// face materials from a skin colour
function faceMats(skin, o = {}) {
  const s = skinMat(skin);
  return {
    skin: s, lid: skinMat(darker(skin, 0.86)), skinC: skin,
    eyeWhite: std(0xf1ede6, 0.22), iris: std(o.iris || 0x5a3a22, 0.18), pupil: std(0x070505, 0.1),
    glint: std(0xffffff, 0.2, 0, { emissive: 0xffffff, emissiveIntensity: 0.9 }),
    lash: std(o.lash || 0x1a120e, 0.6), brow: fabric(o.brow || 0x2a1c14, 0.8, 0.4),
    lips: skinMat(o.lips || darker(skin, 0.8)), mouth: std(0x4a2220, 0.7),
  };
}

// a human head: the modelled head (scaled to the hero's width), the face, the neck
function headSkin(o, piece = 'skin') { return bodyGeo(o.f ? 'headF' : 'headM', piece).scale(o.hw || 1, 1, 1); }
function humanHead(r, o, m) {
  const hm = o.headMat || (o.headZones ? zoned(skinMat(m.skinC), o.headZones) : m.skin);
  add(r.head, headSkin(o), hm);
  add(r.head, headSkin(o, 'nose'), hm);
  if (!o.noFace) face(r.head, o, m);
  r.head.scale.setScalar(o.headScale || (r.f ? 1.1 : 1.12));
  add(r.neck, grow(bodyGeo(r.f ? 'neckF' : 'neckM'), o.neckK || 0), o.neckMat || m.skin);
}

// A hand hanging from the wrist, palm in, fingers curled a little. glove:
// the palm and the first joints; fullGlove: the fingertips too.
function hand(r, side, o) {
  const { hand: h, sx } = r.arms[side];
  const s = (o.s || 1) * (r.f ? 0.9 : 1);
  const palm = o.glove || o.skin, tips = o.fullGlove ? o.glove : o.skin, base = o.glove || o.skin;
  add(h, bySide(bodyGeo('palm'), sx).scale(s, s, s), palm, 0, 0, 0, 0, 0, sx * 0.08);   // (modelled)
  const fz = [0.027, 0.009, -0.009, -0.026], fl = [0.046, 0.051, 0.048, 0.038];
  for (let i = 0; i < 4; i++) {
    const L1 = fl[i] * 0.52 * s, L2 = fl[i] * 0.48 * s, r1 = (i === 3 ? 0.0082 : 0.0094) * s;
    const root = [sx * -0.002, -0.088 * s, fz[i] * s, 0.06 * (1.5 - i), 0, -sx * (0.22 + 0.05 * i)];
    add(h, bake(limbGeo(L1, r1, r1 * 0.92, 0, 0.5, 8), root), base);
    add(h, bake(limbGeo(L2, r1 * 0.9, r1 * 0.78, 0, 0.5, 8), root, [0, -L1, 0, 0, 0, -sx * (0.35 + 0.06 * i)]), tips);
  }
  // the thumb, on the front of the hand
  const tr = [sx * -0.01, -0.03 * s, 0.035 * s, 0.55, 0, -sx * 0.45];
  add(h, bake(limbGeo(0.03 * s, 0.012 * s, 0.011 * s, 0, 0.5, 8), tr), base);
  add(h, bake(limbGeo(0.026 * s, 0.0105 * s, 0.009 * s, 0, 0.5, 8), tr, [0, -0.03 * s, 0, 0.15, 0, -sx * 0.25]), o.fullGlove ? o.glove : o.skin);
  if (o.knuckles) add(h, rbox(0.012 * s, 0.03 * s, 0.07 * s, 0.005), o.knuckles, -sx * 0.014 * s, -0.08 * s, 0.002);
}

// arms: upper arm and forearm with their own materials (sleeves or skin)
function arms(r, o) {
  const f = r.f, b = o.bulk || 0;
  for (const [side, sx] of SIDES) {
    const { sh, el } = r.arms[side];
    const up = typeof o.upper === 'function' ? o.upper(sx) : o.upper, fo = typeof o.fore === 'function' ? o.fore(sx) : o.fore;
    // (modelled: the deltoid capping the shoulder, biceps, triceps; the forearm)
    add(sh, grow(bySide(bodyGeo(f ? 'upperF' : 'upperM'), sx), b + (o.upperK || 0)), up);
    add(el, grow(bySide(bodyGeo(f ? 'foreF' : 'foreM'), sx), b * 0.6 + (o.foreK || 0)), fo);
  }
}

// legs: thigh and shin
function legs(r, o) {
  const f = r.f;
  for (const [side, sx] of SIDES) {
    const { th, kn } = r.legs[side];
    const tm = typeof o.thigh === 'function' ? o.thigh(sx) : o.thigh, sm2 = typeof o.shin === 'function' ? o.shin(sx) : o.shin;
    const tk = o.thighK || 0, sk = o.shinK || 0;
    // (modelled: quadriceps, hamstrings, the knee; kneecap, calf, ankle)
    add(th, grow(bySide(bodyGeo(f ? 'thighF' : 'thighM'), sx), tk + (o.thighB || 0) * 0.6), tm);
    add(kn, grow(bySide(bodyGeo(f ? 'shinF' : 'shinM'), sx), sk), sm2);
  }
}

// A shoe or boot on the ankle joint (toe to +z, sole at -ankle height).
// hi: how far the upper climbs the ankle; s: the size; sole: its thickness.
function shoe(r, o) {
  const s = o.s || 1, hi = o.hi || 0, sole = o.sole || 0.024, lift = sole - 0.024;
  const R = [
    { z: -0.088, w: 0.03, y: -0.044 + lift, dn: 0.03, up: 0.03 },
    { z: -0.078, w: 0.044, y: -0.04 + lift, dn: 0.036, up: 0.044 + hi * 0.55 },
    { z: -0.045, w: 0.05, y: -0.03 + lift, dn: 0.042, up: 0.056 + hi },
    { z: 0.0, w: 0.052, y: -0.034 + lift, dn: 0.04, up: 0.05 + hi * 0.7 },
    { z: 0.05, w: 0.054, y: -0.045 + lift, dn: 0.032, up: 0.031 },
    { z: 0.1, w: 0.054, y: -0.051 + lift, dn: 0.026, up: 0.023 },
    { z: 0.14, w: 0.049, y: -0.054 + lift, dn: 0.023, up: 0.018 + (o.toe || 0) },
    { z: 0.168, w: 0.036, y: -0.056 + lift, dn: 0.02, up: 0.013 + (o.toe || 0) * 0.7 },
    { z: 0.182, w: 0.016, y: -0.058 + lift, dn: 0.013, up: 0.007 },
  ].map((q) => ({ ...q, z: q.z * s, w: q.w * s * (o.wide || 1) }));
  const at = (z) => { for (let i = 1; i < R.length; i++) if (z <= R[i].z) { const a = R[i - 1], b = R[i], t = (z - a.z) / (b.z - a.z); return { y: a.y + (b.y - a.y) * t, up: a.up + (b.up - a.up) * t, w: a.w + (b.w - a.w) * t }; } return R[R.length - 1]; };
  const soleR = R.map((q) => ({ z: q.z + (q.z < 0 ? -0.004 : 0.004), w: q.w + 0.005, y: -0.08 + sole / 2, dn: sole / 2, up: sole / 2, n: 5 }));
  for (const [side] of SIDES) {
    const an = r.legs[side].an;
    add(an, loftZ(R, 24), o.upper);
    add(an, loftZ(soleR, 24), o.soleMat);
    if (o.laces) {
      for (let k = 0; k < (o.lacesN || 4); k++) {
        const z = (0.005 + k * 0.026) * s, q = at(z);
        for (const d of [-1, 1]) add(an, rbox(0.052 * s, 0.005, 0.008, 0.002), o.laces, 0, q.y + q.up - 0.002, z, -0.1, d * 0.45, 0);
      }
      const q = at(0.0);
      add(an, rbox(0.04 * s, 0.012, 0.09 * s, 0.006), o.tongue || o.upper, 0, q.y + q.up + 0.002, 0.035 * s, -0.42);
    }
  }
  return at;
}

// ---------------------------------------------------------------- heroes
function chain(parent, n, len, r0, r1, mat, x, y, z, geoFn) {
  // a swinging chain of tapered segments (ponytail, scarf)
  const segs = [];
  let p = parent;
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    g.position.set(i === 0 ? x : 0, i === 0 ? y : -len, i === 0 ? z : 0);
    const k0 = r0 + (r1 - r0) * (i / n), k1 = r0 + (r1 - r0) * ((i + 1) / n);
    const m = add(g, geoFn ? geoFn(i, k0, k1) : limbGeo(len, k0, k1, 0, 0.5, 10), mat);
    m.userData.keep = true;
    p.add(g);
    segs.push(g);
    p = g;
  }
  return segs;
}

// 01 Alex: navy hoodie with orange panels, fingerless gloves, a watch, jeans, high-tops
function buildAlex() {
  const r = skeleton(false);
  const fm = faceMats(0xdca283, { iris: 0x6b4428, brow: 0x3a2214, lips: 0xb87a66 });
  const ho = { jaw: 0.02, lid: 0.06 };
  humanHead(r, ho, fm);
  // hair: short at the sides, a swept-up quiff on top
  const hair = cutMat(fabric(0x5b341d, 0.55, 0.55), 'hairOut(p, 0.02, 0.5)', [{ c: 0x3a2112, m: 'smoothstep(0.75, 0.15, hu(p).y)', k: 0.6 }]);
  add(r.head, headGeo(ho, null, (ux, uy, uz) => 0.003 + 0.008 * sm(0.3, 0.95, uy) + 0.042 * Math.exp(-((uz - 0.55) ** 2) / 0.1 - ((uy - 0.72) ** 2) / 0.06) * (1 + 0.3 * ux)
    + 0.0018 * Math.sin(ux * 34 + uz * 6) * sm(0.35, 0.9, uy), 48), hair);
  for (const sx of [-1, 1]) add(r.head, sphere(0.018, 0.3, 1, 0.55), hair, sx * 0.079, HC - 0.005, 0.03);   // sideburns

  // hoodie: navy with orange yoke and side panels, grey piping
  const NAVY = 0x1f2433, ORANGE = 0xd8641f, GREY = 0x8c9198;
  const yoke = 'zGt(p.y, 0.357 - 0.3 * max(0.0, ax - 0.075)) * zGt(ax, 0.07)';
  const hood = zoned(fabric(NAVY, 0.88, 0.5), [
    { c: ORANGE, m: yoke },
    { c: ORANGE, m: 'zGt(ax, 0.124) * zIn(p.y, -0.035, 0.27)' },
    { c: GREY, m: 'zIn(p.y - (0.357 - 0.3 * max(0.0, ax - 0.075)), -0.009, -0.0015) * zGt(ax, 0.07) + zIn(ax, 0.116, 0.123) * zIn(p.y, -0.035, 0.278)' },
  ]);
  add(r.spine, torsoGeo(false, 0.016, 0.016, 0.014), hood);
  add(r.spine, hring(0.164, 0.02, 0.64, 8, 36), fabric(NAVY, 0.9, 0.5), 0, -0.068, 0.004);                         // ribbed hem
  add(r.spine, hring(0.157, 0.012, 0.62, 6, 36), fabric(0xe8e6e0, 0.85, 0.4), 0, -0.094, 0.002);                  // the tee under it
  // the hood: a soft collar round the neck, open in a V at the front and orange
  // inside; the rest of it lies on the back
  const hoodM = cutMat(fabric(NAVY, 0.88, 0.5), 'zGt(p.z, 0.0) * zLt(ax, (p.y - 0.385) * 0.75)', [{ c: ORANGE, m: 'zLt(length(p.xz - vec2(0.0, -0.01)), 0.084)' }]);
  add(r.spine, lathe([[0.125, 0.385], [0.118, 0.43], [0.104, 0.475], [0.092, 0.5], [0.08, 0.502], [0.074, 0.49], [0.072, 0.455], [0.075, 0.415]], 36, 1, 0.92).translate(0, 0, -0.01), hoodM);
  add(r.spine, sphere(0.12, 1.05, 0.6, 0.75), fabric(NAVY, 0.88, 0.5), 0, 0.43, -0.088, 0.6);
  const cord = fabric(ORANGE, 0.7, 0.4), tip = std(0x2a2c30, 0.35, 0.6);
  for (const sx of [-1, 1]) {
    add(r.spine, tube([[sx * 0.035, 0.43, 0.075], [sx * 0.038, 0.37, 0.118], [sx * 0.042, 0.3, 0.127]], 0.0045, 6), cord);
    add(r.spine, cyl(0.0055, 0.0055, 0.022, 8), tip, sx * 0.042, 0.29, 0.127);
  }
  // kangaroo pocket
  add(r.spine, rbox(0.22, 0.105, 0.02, 0.01), fabric(NAVY, 0.9, 0.5), 0, 0.085, 0.104, -0.08);
  for (const sx of [-1, 1]) add(r.spine, rbox(0.006, 0.09, 0.006, 0.002), std(0x0f1118, 0.9), sx * 0.1, 0.085, 0.116, -0.08, 0, sx * 0.25);
  // sleeves: orange on the outside of the upper arm with a grey stripe; an orange forearm with a navy cuff
  const sleeve = (sx) => zoned(fabric(NAVY, 0.88, 0.5), [
    { c: ORANGE, m: `zGt(p.x * ${sx.toFixed(1)}, -0.006) * zGt(p.y + 0.25 * p.z * ${sx.toFixed(1)}, -0.12) + zIn(p.z, -0.018, 0.018) * zGt(p.x * ${sx.toFixed(1)}, 0.0)` },
    { c: GREY, m: `zIn(p.y + 0.25 * p.z * ${sx.toFixed(1)}, -0.132, -0.122) * zGt(p.x * ${sx.toFixed(1)}, -0.006) * (1.0 - zIn(p.z, -0.018, 0.018))` },
  ]);
  const fore = zoned(fabric(NAVY, 0.88, 0.5), [{ c: ORANGE, m: 'zIn(p.y, -0.2, -0.05) * zGt(p.z, -0.03)' }, { c: GREY, m: 'zIn(p.y, -0.065, -0.055)' }]);
  arms(r, { upper: sleeve, fore, upperK: 0.008, foreK: 0.01, bulk: 0.004 });
  for (const [side] of SIDES) {
    const el = r.arms[side].el;
    for (let k = 0; k < 3; k++) add(el, hring(0.041 - k * 0.001, 0.0065, 1, 6, 24), fabric(NAVY, 0.9, 0.5), 0, -M.fore + 0.03 + k * 0.011, 0);
  }
  // fingerless gloves (black, orange on the back of the hand), a strap and the watch on the left wrist
  const glove = zoned(fabric(0x1b1c20, 0.6, 0.3), [{ c: ORANGE, m: 'zIn(p.y, -0.075, -0.035) * zGt(ax, 0.012)' }]);
  for (const [side, sx] of SIDES) {
    hand(r, side, { skin: fm.skin, glove });
    add(r.arms[side].hand, hring(0.034, 0.009, 1, 6, 24), std(0x16171a, 0.6), 0, -0.012, 0);
    add(r.arms[side].hand, rbox(0.01, 0.024, 0.02, 0.004), fabric(ORANGE, 0.7, 0.3), -sx * 0.036, -0.012, 0.0);
  }
  const elL = r.arms.L.el;
  add(elL, hring(0.035, 0.0075, 1, 6, 24), std(0x24262b, 0.55), 0, -M.fore + 0.012, 0);
  add(elL, rbox(0.012, 0.03, 0.026, 0.004), std(ORANGE, 0.45), 0.036, -M.fore + 0.012, 0);
  add(elL, rbox(0.004, 0.024, 0.02, 0.002), std(0x0a0b0d, 0.15, 0.4), 0.0425, -M.fore + 0.012, 0);
  // jeans: faded fronts, lighter seams, rolled hems; the high-top laces show
  const denim = 0x34507a;
  const jeans = (sx) => zoned(fabric(denim, 0.85, 0.45), [
    { c: 0x7590b8, m: 'smoothstep(0.0, 0.06, p.z) * (1.0 - smoothstep(-0.05, -0.32, p.y) * 0.0) * smoothstep(-0.36, -0.12, p.y) * (1.0 - smoothstep(-0.12, -0.02, p.y))', k: 0.45 },
    { c: 0x6f86a8, m: `zIn(p.z, -0.003, 0.003) * zGt(p.x * ${sx.toFixed(1)}, 0.0)` },
    { c: 0x8aa0bf, m: 'zIn(p.x, 0.02, 0.03) * zIn(p.y, -0.26, -0.24) * zGt(p.z, 0.0)', k: 0.7 },
  ]);
  const shinJ = zoned(fabric(denim, 0.85, 0.45), [{ c: 0x6d88b0, m: 'smoothstep(0.0, 0.05, p.z) * smoothstep(-0.35, -0.05, p.y)', k: 0.3 }]);
  add(r.hips, pelvisGeo(false, 0.008), fabric(denim, 0.85, 0.45));
  for (const sx of [-1, 1]) add(r.hips, rbox(0.07, 0.07, 0.01, 0.006), fabric(0x2c4466, 0.85, 0.4), sx * 0.075, -0.03, -0.106, 0.2);  // back pockets
  legs(r, { thigh: jeans, shin: shinJ, thighK: 0.006, shinK: 0.006, shinStraight: true });
  for (const [side] of SIDES) add(r.legs[side].kn, hring(0.051, 0.011, 0.95, 6, 24), fabric(0x4a6a96, 0.85, 0.4), 0, -M.shin + 0.085, 0);
  // high-top sneakers: black with orange heel, toe and collar, white stripes, white soles with an orange line
  const upper = zoned(leather(0x1c1d21, 0.5, 0.25), [
    { c: ORANGE, m: 'zLt(p.z, -0.035) * zLt(p.y, 0.025)' },
    { c: ORANGE, m: 'zGt(p.z, 0.128)' },
    { c: ORANGE, m: 'zGt(p.y, 0.04)' },
    { c: 0xeeeeea, m: 'zIn(p.z + 0.55 * p.y, 0.022, 0.034) * zGt(ax, 0.03) + zIn(p.z + 0.55 * p.y, 0.046, 0.056) * zGt(ax, 0.03)' },
  ]);
  const sole = zoned(std(0xeeece6, 0.6), [{ c: ORANGE, m: 'zIn(p.y, -0.066, -0.061)' }]);
  shoe(r, { upper, soleMat: sole, hi: 0.05, laces: std(0xefefea, 0.6), lacesN: 5, tongue: fabric(ORANGE, 0.8, 0.4) });
  return r;
}

// 02 Mira: high ponytail, teal-and-orange tank, wrapped wrists, chalk bag, cargo capris with knee pads, trail shoes
function buildMira() {
  const r = skeleton(true);
  const fm = faceMats(0xd59b78, { iris: 0x3b2516, brow: 0x16110e, lips: 0xb86a5e, lash: 0x0c0a0a });
  const ho = { f: 1, lid: 0.1, hw: 0.97 };
  humanHead(r, ho, fm);
  const TEAL = 0x17a39c, ORANGE = 0xf07a22, DARK = 0x3a3d44;
  // sleek black hair, a teal headband with an orange line, the ponytail
  const hair = new THREE.MeshPhysicalMaterial({ color: 0x15141a, roughness: 0.42, sheen: 0.8, sheenRoughness: 0.35, sheenColor: new THREE.Color(0x5a6a9a) });
  const hairC = cutMat(hair, 'hairOut(p, -0.02, 0.0)');
  add(r.head, headGeo(ho, null, (ux, uy, uz) => 0.004 + 0.007 * sm(0.0, 0.9, uy) + 0.0025 * Math.sin(ux * 50 + uy * 10) * sm(0.2, 0.9, uy), 48), hairC);
  add(r.head, headBand(ho, 0.75, 0.42, 0.0058, 0.0115), fabric(TEAL, 0.7, 0.4));
  add(r.head, headBand(ho, 0.75, 0.475, 0.0022, 0.0125), fabric(ORANGE, 0.7, 0.4));
  for (const sx of [-1, 1]) {   // loose strands by the temples
    const a = onHead(ho, sx * 0.72, 0.42, 0.55), b = onHead(ho, sx * 0.85, 0.05, 0.5), c = onHead(ho, sx * 0.8, -0.25, 0.55);
    add(r.head, tube([[a[0] + sx * 0.004, a[1], a[2] + 0.004], [b[0] + sx * 0.008, b[1], b[2] + 0.006], [c[0] + sx * 0.004, c[1], c[2] + 0.01]], 0.0035, 5), hair);
  }
  add(r.head, sphere(0.032, 1, 0.9, 1), hair, 0, 0.2, -0.065);
  add(r.head, torus(0.02, 0.008, 6, 16), fabric(ORANGE, 0.6, 0.3), 0, 0.212, -0.08, 0.5);
  r.tail = chain(r.head, 6, 0.068, 0.04, 0.012, hair, 0, 0.215, -0.085, (i, k0, k1) => limbGeo(0.068, k0, k1, 0.006, 0.5, 12, 0.72));
  r.update = (dt, t, s) => {
    const sw = Math.max(-1, Math.min(1, s.vy * 0.06)), sp = Math.min(1, s.speed / 6);
    r.tail.forEach((seg, i) => {
      if (i === 0) seg.rotation.x = 2.25 - sw * 0.35 - sp * 0.25 + Math.sin(t * 6) * 0.05 * (1 + s.speed * 0.15);
      else seg.rotation.x = -0.42 + sp * 0.18 + sw * 0.1 + Math.sin(t * 6 - i * 0.8) * 0.08 * (1 + s.speed * 0.15);
      seg.rotation.z = Math.sin(t * 4.2 - i * 0.7) * 0.1;
    });
  };

  // body: skin shoulders and arms, the tank top over it
  add(r.spine, torsoGeo(true), fm.skin);
  const tankM = zoned(fabric(TEAL, 0.7, 0.55), [
    { c: DARK, m: 'zGt(p.y, 0.282)' },
    { c: ORANGE, m: 'zIn(ax, 0.115, 0.13) * zLt(p.y, 0.27)' },
    { c: ORANGE, m: 'zIn(p.y, 0.282, 0.29) * zGt(p.z, 0.0)' },
  ], 'max(zLt(p.y, -0.06), max(zGt(ax, 0.118) * zGt(p.y, 0.235), zGt(p.y, mix(0.33, 0.29, zGt(p.z, 0.0))) * (1.0 - zIn(ax, 0.062, 0.108) * zLt(p.y, 0.42))))');
  // (arm holes, a scoop neck in front, higher at the back, straps over the shoulders)
  add(r.spine, torsoGeo(true, 0.007), tankM);
  arms(r, { upper: fm.skin, fore: fm.skin });
  // wrist wraps and fingerless gloves
  const wrap = fabric(0xcabca2, 0.9, 0.3);
  const glove = zoned(fabric(0x2a2622, 0.65, 0.3), [{ c: TEAL, m: 'zLt(p.y, -0.083)' }]);
  for (const [side] of SIDES) {
    for (let k = 0; k < 3; k++) add(r.arms[side].el, hring(0.03 - k * 0.0012, 0.0065, 1, 6, 20), wrap, 0, -M.fore + 0.01 + k * 0.012, 0, 0.12 * (k - 1));
    hand(r, side, { skin: fm.skin, glove, knuckles: fabric(TEAL, 0.6, 0.3) });
    add(r.arms[side].hand, hring(0.03, 0.008, 1, 6, 20), std(0x17181b, 0.6), 0, -0.01, 0);
  }
  // cargo capris: black, belt, chalk bag, pockets with straps, big knee pads, cuffs below the knee
  const cargo = fabric(0x24252b, 0.8, 0.5);
  add(r.hips, pelvisGeo(true, 0.01), cargo);
  add(r.hips, hring(0.158, 0.012, 0.64, 6, 36), std(0x16171a, 0.55), 0, 0.09, 0.0);
  add(r.hips, rbox(0.045, 0.03, 0.012, 0.004), std(0x7d8288, 0.35, 0.8), 0, 0.09, 0.098);
  add(r.hips, cyl(0.04, 0.045, 0.075, 18), fabric(0x7a7f86, 0.85, 0.4), -0.135, 0.03, -0.075, 0.2, 0, 0.15);
  add(r.hips, hring(0.041, 0.006, 1, 6, 18), std(0x2a2c30, 0.6), -0.13, 0.068, -0.08, 0.2, 0, 0.15);
  legs(r, { thigh: cargo, shin: fm.skin, thighK: 0.012, thighB: 0.008, shinK: -0.004 });
  const pad = gloss(0x34363b, 0.55, 0, 0.3);
  for (const [side, sx] of SIDES) {
    const { th, kn } = r.legs[side];
    add(th, rbox(0.03, 0.1, 0.085, 0.01), cargo, sx * 0.088, -0.22, 0.005);                       // cargo pocket
    add(th, rbox(0.034, 0.03, 0.09, 0.008), cargo, sx * 0.09, -0.165, 0.005);                     // its flap
    add(th, hring(0.093, 0.006, 0.95, 6, 28), std(0x15161a, 0.6), 0, -0.12, 0);                   // thigh strap
    add(th, tube([[sx * 0.09, -0.12, -0.03], [sx * 0.098, -0.2, -0.045], [sx * 0.094, -0.27, -0.035]], 0.005, 5), std(0x15161a, 0.6));
    add(kn, limbGeo(0.22, 0.067, 0.062, 0.006, 0.4, 18, 0.95), cargo);                           // the trouser leg to the cuff
    add(kn, hring(0.06, 0.016, 0.95, 8, 28), cargo, 0, -0.215, 0);
    add(kn, sphere(0.062, 1.05, 1.15, 0.62, 18, 12), pad, 0, -0.025, 0.04);                      // knee pad
    add(kn, hring(0.07, 0.007, 0.95, 6, 28), std(0x15161a, 0.6), 0, -0.06, 0);
  }
  // trail shoes: teal and black, orange accents, a chunky sole
  const upper = zoned(fabric(0x1f8fa8, 0.6, 0.4), [
    { c: 0x16171b, m: 'zLt(p.y, -0.045) + zGt(p.y, 0.03)' },
    { c: ORANGE, m: 'zIn(p.z - 0.6 * p.y, 0.05, 0.065) * zGt(ax, 0.03)' },
    { c: 0x16171b, m: 'zLt(p.z, -0.06)' },
  ]);
  const sole = zoned(std(0x1a1b1e, 0.75), [{ c: ORANGE, m: 'zIn(p.y, -0.06, -0.054)' }]);
  shoe(r, { upper, soleMat: sole, hi: 0.012, sole: 0.03, s: 0.95, laces: std(0x16171b, 0.6), lacesN: 4 });
  return r;
}

// 03 Ivo: big build, hard hat with a headlamp, hi-vis vest, tool belt, work trousers and boots
function buildIvo() {
  const r = skeleton(false);
  const fm = faceMats(0xc98b69, { iris: 0x4a3020, brow: 0x241a14, lips: 0xa86a56 });
  const ho = { hw: 1.07, jaw: 0.07, lid: 0.12 };
  // stubble on the jaw
  const headZones = [{ c: 0x6e5244, m: `smoothstep(${(HC - 0.02).toFixed(3)}, ${(HC - 0.07).toFixed(3)}, p.y) * smoothstep(-0.04, 0.03, p.z)`, k: 0.32 }];
  humanHead(r, { ...ho, headZones, neckK: 0.012, headScale: 1.1 }, fm);
  const hair = fabric(0x2a2420, 0.8, 0.4);
  add(r.head, headGeo(ho, null, () => 0.003), cutMat(hair, 'hairOut(p, 0.06, 0.0)'));
  // hard hat: a glossy yellow dome, a brim, a ridge, a strap and a headlamp
  const YEL = 0xf2b705;
  const hat = gloss(YEL, 0.25, 0, 0.9);
  // (r.ownHat: taken off while the player wears a hat of their own, cosmetics.js)
  const own = new THREE.Group();   // (its own group: compact() merges it apart from the head)
  r.head.add(own);
  add(own, new THREE.SphereGeometry(0.124, 30, 14, 0, TAU, 0, Math.PI * 0.53).scale(1.02, 0.95, 1.1), hat, 0, HC + 0.03, -0.004);
  add(own, lathe([[0.135, -0.004], [0.152, -0.002], [0.156, 0.004], [0.13, 0.008]], 32).scale(1.0, 1, 1.14), hat, 0, HC + 0.024, 0.014);
  add(own, rbox(0.03, 0.03, 0.25, 0.012), hat, 0, HC + 0.142, -0.01);
  add(own, hring(0.126, 0.007, 1.1, 6, 36), std(0x1a1a1c, 0.6), 0, HC + 0.04, -0.004);
  add(own, cyl(0.022, 0.024, 0.024, 18).rotateX(Math.PI / 2), std(0x2a2c30, 0.4, 0.4), 0, HC + 0.072, 0.128);
  add(own, cyl(0.016, 0.016, 0.004, 18).rotateX(Math.PI / 2), std(0x000000, 0.2, 0, { emissive: 0xfff4d0, emissiveIntensity: 1.6 }), 0, HC + 0.072, 0.141);
  r.ownHat = [own];

  // torso: grey tee, the vest over it with silver stripes edged in yellow
  const bulk = 0.028;
  add(r.spine, torsoGeo(false, bulk, bulk + 0.012, bulk), fabric(0x7c8086, 0.9, 0.5));
  const ORANGE = 0xff6d12, SIL = 0xc9cdd2, LIME = 0xd9f23a;
  const vestM = zoned(fabric(ORANGE, 0.7, 0.45), [
    { c: LIME, m: 'zIn(p.y, 0.075, 0.18) + zIn(ax, 0.062, 0.112) * zGt(p.y, 0.075)' },
    { c: SIL, m: 'zIn(p.y, 0.087, 0.108) + zIn(p.y, 0.147, 0.168) + zIn(ax, 0.074, 0.1) * zGt(p.y, 0.087)' },
    { c: LIME, m: 'zIn(ax - (0.02 + (p.y - 0.25) * 0.5), -0.012, 0.0) * zGt(p.y, 0.25) * zGt(p.z, 0.0)' },
    { c: 0x2a2a2a, m: 'zIn(p.x, -0.002, 0.002) * zGt(p.z, 0.0) * zLt(p.y, 0.25)' },
  ], 'max(max(zLt(p.y, -0.04), zGt(p.y, 0.415)), max(zGt(ax, 0.165) * zGt(p.y, 0.17), zGt(p.z, 0.0) * zGt(p.y, 0.25) * zLt(ax, 0.02 + (p.y - 0.25) * 0.5)))');
  add(r.spine, torsoGeo(false, bulk + 0.012, bulk + 0.024, bulk + 0.012), vestM);
  // big arms: short tee sleeves, bare forearms, big hands
  arms(r, { upper: fm.skin, fore: fm.skin, bulk: 0.014, upperK: 0.004, foreK: 0.006 });
  const teeSleeve = cutMat(fabric(0x7c8086, 0.9, 0.5), 'zLt(p.y, -0.115)');
  for (const [side, sx] of SIDES) {
    add(r.arms[side].sh, grow(bySide(bodyGeo('upperM'), sx), 0.032, 0.032, 0.032, 0.3), teeSleeve);   // the tee's sleeve over the shoulder
    add(r.arms[side].sh, hring(0.083, 0.006, 1, 6, 24), fabric(0x6e7278, 0.9, 0.5), sx * 0.004, -0.115, 0);
    hand(r, side, { skin: fm.skin, s: 1.1 });
  }
  // tool belt: leather belt and buckle, a hammer on the right, a tape measure in front, a pouch with screwdrivers on the left
  const belt = leather(0x4a2f1c, 0.55, 0.25);
  add(r.hips, pelvisGeo(false, 0.014), fabric(0x3c3b30, 0.85, 0.4));
  add(r.hips, hring(0.171, 0.017, 0.66, 8, 40), belt, 0, 0.085, 0);
  add(r.hips, rbox(0.05, 0.04, 0.012, 0.006), std(0xa8adb3, 0.3, 0.9), 0, 0.085, 0.116);
  add(r.hips, rbox(0.052, 0.052, 0.032, 0.008), gloss(YEL, 0.35, 0, 0.6), -0.085, 0.06, 0.112, 0, 0.35);
  add(r.hips, cyl(0.016, 0.016, 0.006, 16).rotateX(Math.PI / 2), std(0x222222, 0.5), -0.079, 0.06, 0.13, 0, 0.35);
  add(r.hips, bake(limbGeo(0.24, 0.0135, 0.016, 0, 0.5, 10), [-0.178, 0.065, 0.045, 0.05, 0, -0.08]), zoned(gloss(0xe8b820, 0.4, 0, 0.5), [{ c: 0x18181a, m: 'zLt(p.y, -0.14)' }]));
  add(r.hips, bake(rbox(0.026, 0.028, 0.11, 0.006), [-0.178, 0.08, 0.045, 0, 0, -0.08]), std(0x8e959c, 0.3, 0.9));
  add(r.hips, rbox(0.075, 0.1, 0.07, 0.01), leather(0x5a3a22, 0.6, 0.2), 0.175, 0.0, 0.02, 0, 0, 0.05);
  for (const [dz, c] of [[-0.012, 0x2a5ab8], [0.008, 0xc02a2a], [0.026, 0xe0b010]]) add(r.hips, cyl(0.006, 0.007, 0.05, 8), std(c, 0.4), 0.17 + dz * 0.2, 0.07, 0.02 + dz);
  // work trousers with dark knee patches, a cargo pocket; heavy boots
  const pants = 0x3c3b30, patch = 0x29281f;
  legs(r, {
    thigh: zoned(fabric(pants, 0.85, 0.4), [{ c: patch, m: 'zLt(p.y, -0.34) * zGt(p.z, -0.01)' }]),
    shin: zoned(fabric(pants, 0.85, 0.4), [{ c: patch, m: 'zGt(p.y, -0.13) * zGt(p.z, -0.01)' }]),
    thighK: 0.016, thighB: 0.008, shinK: 0.012, shinStraight: true,
  });
  for (const [side, sx] of SIDES) {
    add(r.legs[side].th, rbox(0.032, 0.11, 0.09, 0.01), fabric(pants, 0.85, 0.4), sx * 0.098, -0.22, 0.0);
    add(r.legs[side].th, rbox(0.036, 0.032, 0.094, 0.008), fabric(pants, 0.85, 0.4), sx * 0.1, -0.16, 0.0);
  }
  const boot = leather(0x553a26, 0.55, 0.3);
  shoe(r, { upper: boot, soleMat: std(0x231c17, 0.85), hi: 0.08, sole: 0.032, s: 1.05, wide: 1.1, toe: 0.008, laces: std(0x2a1e15, 0.7), lacesN: 5 });
  for (const [side] of SIDES) add(r.legs[side].an, hring(0.06, 0.014, 0.95, 8, 26), leather(0x3e2a1c, 0.6, 0.2), 0, 0.068, -0.005);
  return r;
}

// 04 Orbit: white space suit with grey flex joints, gold mirror visor, life-support pack, LEDs
function buildOrbit() {
  const r = skeleton(false);
  const WHITE_S = 0xdfe1e4, GREYP = 0xa9adb3, FLEX = 0x3d4148, BLUE = 0x3fd0ff, ORANGE = 0xff8a2a;
  const suit = fabric(WHITE_S, 0.62, 0.35);
  const flex = fabric(FLEX, 0.7, 0.4);
  const plate = gloss(0xe9ebee, 0.35, 0, 0.5);
  const panel = gloss(GREYP, 0.4, 0.2, 0.4);
  const led = (c) => glowMat(c, 2.4);
  // helmet: white shell, gold visor, ear discs, a neck ring
  add(r.head, sphere(0.162, 1, 1.02, 1, 32, 24), gloss(0xeceef0, 0.3, 0, 0.8), 0, HC + 0.01, -0.006);
  add(r.head, new THREE.SphereGeometry(0.165, 32, 18, Math.PI / 2 - 1.1, 2.2, Math.PI * 0.24, Math.PI * 0.42),
    new THREE.MeshPhysicalMaterial({ color: 0xd4a23a, metalness: 0.92, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 }), 0, HC + 0.01, -0.004);
  add(r.head, torus(0.152, 0.008, 6, 40, 2.25).rotateZ(Math.PI / 2 - 1.125).rotateY(Math.PI / 2).rotateX(0.0), panel, 0, HC + 0.03, 0.02);
  for (const sx of [-1, 1]) {
    add(r.head, cyl(0.04, 0.042, 0.03, 20).rotateZ(Math.PI / 2), panel, sx * 0.158, HC + 0.01, -0.01);
    add(r.head, cyl(0.022, 0.022, 0.006, 16).rotateZ(Math.PI / 2), led(sx > 0 ? BLUE : ORANGE), sx * 0.174, HC + 0.01, -0.01);
  }
  add(r.neck, hring(0.098, 0.026, 1, 10, 32), panel, 0, 0.05, 0);
  add(r.neck, limbGeo(0.09, 0.07, 0.075, 0, 0.5, 16), flex, 0, 0.09, 0);
  // torso: bulky suit, dark side panels, chest plate with LEDs, harness, hoses
  const torsoM = zoned(fabric(WHITE_S, 0.62, 0.35), [
    { c: GREYP, m: 'zGt(ax, 0.17) * zLt(p.y, 0.3)' },
    { c: FLEX, m: 'zIn(ax, 0.0, 0.05) * zIn(p.y, -0.07, 0.17) * zGt(p.z, 0.0)' },
  ]);
  add(r.spine, torsoGeo(false, 0.034, 0.03, 0.03), torsoM);
  add(r.spine, rbox(0.23, 0.13, 0.05, 0.02), plate, 0, 0.3, 0.12, -0.12);
  for (const sx of [-1, 1]) {
    add(r.spine, rbox(0.05, 0.008, 0.01, 0.003), led(BLUE), sx * 0.055, 0.34, 0.139, -0.12);
    add(r.spine, rbox(0.012, 0.012, 0.01, 0.004), led(ORANGE), sx * 0.085, 0.31, 0.143, -0.12);
    add(r.spine, rbox(0.03, 0.006, 0.008, 0.002), panel, sx * 0.065, 0.29, 0.142, -0.12);
  }
  add(r.spine, rbox(0.07, 0.06, 0.04, 0.012), panel, 0, 0.2, 0.135);
  add(r.spine, cyl(0.016, 0.016, 0.012, 16).rotateX(Math.PI / 2), led(BLUE), 0, 0.2, 0.158);
  for (const sx of [-1, 1]) {
    add(r.spine, tube([[sx * 0.035, 0.2, 0.15], [sx * 0.09, 0.17, 0.16], [sx * 0.15, 0.2, 0.12], [sx * 0.19, 0.25, 0.0], [sx * 0.15, 0.28, -0.12]], 0.012, 8), flex);
    add(r.spine, strap([[sx * 0.05, 0.05, 0.125], [sx * 0.08, 0.25, 0.135], [sx * 0.11, 0.4, 0.08], [sx * 0.1, 0.43, -0.02], [sx * 0.08, 0.35, -0.13]], 0.026, 0.008, outOfBody(0)), flex);
  }
  add(r.spine, hring(0.19, 0.012, 0.66, 6, 40), flex, 0, 0.05, 0.0);
  // backpack: ribs, lights, antennas, thrusters
  add(r.spine, rbox(0.3, 0.4, 0.15, 0.045), plate, 0, 0.23, -0.19);
  add(r.spine, rbox(0.24, 0.3, 0.03, 0.012), panel, 0, 0.23, -0.27);
  for (const sx of [-1, 1]) {
    add(r.spine, cyl(0.03, 0.03, 0.02, 18).rotateZ(Math.PI / 2), panel, sx * 0.152, 0.3, -0.19);
    add(r.spine, cyl(0.018, 0.018, 0.006, 14).rotateZ(Math.PI / 2), led(sx > 0 ? ORANGE : BLUE), sx * 0.164, 0.3, -0.19);
    add(r.spine, cyl(0.028, 0.04, 0.045, 16), panel, sx * 0.08, 0.005, -0.19);
    add(r.spine, cyl(0.026, 0.026, 0.004, 16), led(ORANGE), sx * 0.08, -0.019, -0.19);
  }
  add(r.spine, cyl(0.004, 0.004, 0.2, 6), panel, 0.1, 0.52, -0.2);
  add(r.spine, cyl(0.004, 0.004, 0.14, 6), panel, 0.07, 0.49, -0.2);
  add(r.spine, sphere(0.008), led(ORANGE), 0.1, 0.62, -0.2);
  // arms: shoulder plates, flex at the elbows, forearm panels with LEDs, bulky gloves
  arms(r, { upper: suit, fore: suit, bulk: 0.012, upperK: 0.006, foreK: 0.012 });
  for (const [side, sx] of SIDES) {
    const { sh, el } = r.arms[side];
    add(sh, sphere(0.088, 1, 0.72, 1, 22, 12), plate, sx * 0.012, 0.012, 0);
    add(sh, hring(0.083, 0.008, 1, 6, 28), panel, sx * 0.01, -0.035, 0);
    for (let k = 0; k < 3; k++) add(el, hring(0.062 - k * 0.002, 0.011, 1, 8, 26), flex, 0, 0.01 - k * 0.022, 0);
    add(el, cyl(0.064, 0.06, 0.08, 22), plate, 0, -0.17, 0);
    add(el, rbox(0.012, 0.028, 0.03, 0.004), led(side === 'L' ? BLUE : ORANGE), sx * 0.064, -0.16, 0.01);
    add(el, hring(0.06, 0.012, 1, 8, 26), panel, 0, -0.215, 0);
    hand(r, side, { skin: suit, glove: fabric(0xeceef0, 0.6, 0.3), fullGlove: true, s: 1.2, knuckles: flex });
  }
  // legs: thigh pockets with lights, big knee pads, ankle flex rings, boots with deep treads
  add(r.hips, pelvisGeo(false, 0.03), zoned(fabric(WHITE_S, 0.62, 0.35), [{ c: FLEX, m: 'zLt(p.y, -0.09) * zIn(ax, 0.0, 0.05) * zGt(p.z, 0.0)' }]));
  legs(r, { thigh: suit, shin: suit, thighK: 0.02, shinK: 0.022, shinStraight: true });
  for (const [side, sx] of SIDES) {
    const { th, kn } = r.legs[side];
    add(th, rbox(0.035, 0.1, 0.08, 0.012), panel, sx * 0.104, -0.2, 0.01);
    add(th, rbox(0.006, 0.01, 0.02, 0.002), led(BLUE), sx * 0.122, -0.17, 0.03);
    add(th, rbox(0.006, 0.01, 0.01, 0.002), led(ORANGE), sx * 0.122, -0.2, 0.03);
    add(kn, sphere(0.074, 1.05, 1.0, 0.7, 20, 12), gloss(FLEX, 0.5, 0.2, 0.3), 0, -0.01, 0.04);
    add(kn, hring(0.08, 0.01, 0.95, 6, 28), flex, 0, -0.06, 0);
    for (let k = 0; k < 2; k++) add(kn, hring(0.078, 0.012, 0.95, 8, 28), flex, 0, -0.3 - k * 0.026, 0);
  }
  shoe(r, { upper: plate, soleMat: std(0x2d3036, 0.8), hi: 0.07, sole: 0.034, s: 1.12, wide: 1.2, toe: 0.012 });
  for (const [side] of SIDES) {
    const an = r.legs[side].an;
    add(an, hring(0.07, 0.014, 0.95, 8, 28), panel, 0, 0.045, 0.0);
    for (let k = 0; k < 5; k++) add(an, rbox(0.12, 0.012, 0.022, 0.004), std(0x1e2024, 0.8), 0, -0.087, -0.06 + k * 0.05);
    add(an, rbox(0.016, 0.016, 0.03, 0.006), panel, 0.064, 0.0, 0.01);
  }
  return r;
}

// 05 Shade: black hood and mask, crimson scarf flying, armoured forearms and shins, katana, tabi
function buildShade() {
  const r = skeleton(false);
  const fm = faceMats(0xd2a07e, { iris: 0x4a3626, brow: 0x16110e, lash: 0x0a0808 });
  const ho = { lid: 0.18, hw: 0.97 };
  humanHead(r, { ...ho, noLips: true }, fm);   // (the mask is over the mouth)
  const SUIT = 0x24262d, CRIM = 0x8c1a2e;
  const cloth = fabric(SUIT, 0.82, 0.35);
  // hood with a face opening, a mask over nose and mouth
  add(r.head, headGeo(ho, null, (ux, uy, uz) => 0.012 + 0.012 * sm(0.0, -0.8, uz) + 0.006 * sm(0.3, 1, uy)),
    cutMat(fabric(SUIT, 0.82, 0.35), 'step(0.3, hu(p).z) * step(pow(hu(p).x / 0.7, 2.0) + pow((hu(p).y - 0.16) / 0.36, 2.0), 1.0)'));
  const maskM = cutMat(fabric(0x1b1c21, 0.8, 0.35), 'max(step(-0.1 - 0.12 * hu(p).x * hu(p).x, hu(p).y), step(hu(p).z, -0.35))');
  add(r.head, grow(headSkin(ho), 0.009, 0.009, 0.009, 0), maskM);
  add(r.head, grow(headSkin(ho, 'nose'), 0.009, 0.009, 0.009, 0), maskM);
  add(r.head, torus(0.084, 0.006, 6, 30, Math.PI * 1.1).rotateX(-0.25).rotateZ(Math.PI * -0.05), cloth, 0, HC + 0.02, 0.055);
  // the hood falls onto the shoulders
  add(r.neck, limbGeo(0.12, 0.075, 0.095, 0, 0.5, 18), cloth, 0, 0.11, -0.006);
  // jacket: wrap front with a crossing collar, a sash with a knot, pouches; a skirt below
  const jacket = zoned(fabric(SUIT, 0.82, 0.35), [
    { c: 0x14151a, m: 'zIn(p.x - (p.y - 0.38) * 0.55, -0.006, 0.0) * zGt(p.z, 0.0) * zGt(p.y, 0.08)' },
    { c: 0x30333b, m: 'zIn(p.y, 0.405, 0.46)' },
  ]);
  add(r.spine, torsoGeo(false, 0.01, 0.012, 0.008), jacket);
  add(r.spine, hring(0.162, 0.026, 0.66, 8, 40), fabric(0x1a1b20, 0.85, 0.3), 0, 0.09, 0.0);
  add(r.spine, rbox(0.06, 0.045, 0.035, 0.012), fabric(0x1a1b20, 0.85, 0.3), 0.03, 0.09, 0.115, 0, 0, 0.2);
  for (const sx of [-1, 1]) add(r.spine, bake(limbGeo(0.06, 0.012, 0.01, 0, 0.5, 8), [0.03 + sx * 0.02, 0.075, 0.12, 0.1, 0, sx * 0.3]), fabric(0x1a1b20, 0.85, 0.3));
  add(r.spine, rbox(0.05, 0.05, 0.03, 0.01), fabric(0x1a1b20, 0.85, 0.3), 0.12, 0.08, 0.09, 0, 0.6);
  add(r.hips, lathe([[0.165, 0.09], [0.17, 0.02], [0.182, -0.06], [0.19, -0.12], [0.17, -0.125]], 32, 1, 0.68), cloth);
  add(r.hips, pelvisGeo(false, 0.012), cloth);
  // scarf: a thick wrap round the neck, a long tail flying behind
  const scarf = fabric(CRIM, 0.75, 0.7);
  add(r.neck, torus(0.072, 0.032, 10, 30).rotateX(Math.PI / 2 - 0.12).scale(1.08, 1, 1), scarf, 0, 0.02, 0.005);
  add(r.neck, torus(0.078, 0.026, 10, 30).rotateX(Math.PI / 2 + 0.18).scale(1.1, 1, 1), scarf, 0, -0.012, 0.005);
  r.scarf = chain(r.neck, 6, 0.11, 0.05, 0.04, scarf, 0.04, 0.0, -0.075, (i, k0, k1) => rbox(k0 * 2, 0.118, 0.014, 0.006).translate(0, -0.055, 0));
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
  // katana across the back, the grip over the right shoulder
  const kat = [[-0.02, 0.24, -0.13, 0, 0, 0.62]];
  add(r.spine, bake(limbGeo(0.62, 0.018, 0.016, 0, 0.5, 10), ...kat, [0, 0.22, 0]), std(0x101114, 0.3, 0.2));
  add(r.spine, bake(cyl(0.032, 0.032, 0.01, 18), ...kat, [0, 0.235, 0]), std(0x2a2620, 0.35, 0.8));
  add(r.spine, bake(limbGeo(0.18, 0.0145, 0.0145, 0, 0.5, 10), ...kat, [0, 0.42, 0]), zoned(fabric(CRIM, 0.7, 0.4), [{ c: 0x15151a, m: 'zIn(fract((p.y + p.x * 1.3) * 34.0), 0.0, 0.42)' }]));
  add(r.spine, bake(sphere(0.016, 1, 0.6, 1), ...kat, [0, 0.43, 0]), std(0x2a2620, 0.35, 0.8));
  add(r.spine, strap([[-0.08, 0.4, -0.1], [-0.12, 0.415, 0.02], [-0.05, 0.33, 0.118], [0.06, 0.2, 0.125], [0.13, 0.11, 0.1]], 0.018, 0.005, outOfBody()), fabric(0x15161b, 0.8, 0.3));
  // arms: dark sleeves, armoured forearm guards with steel edges, dark gloves
  const armor = gloss(0x3b3f47, 0.35, 0.6, 0.3), edge = std(0xb9bec7, 0.25, 1);
  arms(r, { upper: cloth, fore: cloth, upperK: 0.008, foreK: 0.01 });
  for (const [side, sx] of SIDES) {
    const el = r.arms[side].el;
    add(el, cyl(0.05, 0.043, 0.17, 18, true, 0).scale(1, 1, 1), armor, 0, -0.13, 0);
    add(el, hring(0.05, 0.0045, 1, 5, 22), edge, 0, -0.045, 0);
    add(el, hring(0.043, 0.0045, 1, 5, 22), edge, 0, -0.215, 0);
    add(el, rbox(0.008, 0.12, 0.03, 0.003), edge, sx * 0.048, -0.13, 0);
    hand(r, side, { skin: fm.skin, glove: fabric(0x18191d, 0.7, 0.3) });
  }
  // baggy trousers into armoured shin guards; tabi with wraps
  legs(r, { thigh: cloth, shin: cloth, thighK: 0.022, thighB: 0.014, shinK: 0.016 });
  for (const [side] of SIDES) {
    const { kn, an } = r.legs[side];
    add(kn, sphere(0.06, 1, 1.05, 0.7, 18, 12), armor, 0, -0.005, 0.045);
    add(kn, cyl(0.078, 0.064, 0.3, 20, true), armor, 0, -0.23, 0.0);
    add(kn, hring(0.078, 0.005, 1, 5, 24), edge, 0, -0.082, 0);
    add(kn, hring(0.065, 0.005, 1, 5, 24), edge, 0, -0.38, 0);
    for (let k = 0; k < 2; k++) add(kn, hring(0.073 - k * 0.005, 0.007, 1, 5, 24), fabric(0x15161b, 0.85, 0.3), 0, -0.17 - k * 0.11, 0);
    for (let k = 0; k < 3; k++) add(an, hring(0.05, 0.008, 1, 5, 22), fabric(0x15161b, 0.85, 0.3), 0, 0.02 - k * 0.018, 0.01, 0.2 * (k - 1));
  }
  shoe(r, { upper: zoned(fabric(0x1c1d22, 0.8, 0.3), [{ c: 0x0d0e11, m: 'zIn(p.x, -0.004, 0.004) * zGt(p.z, 0.12)' }]), soleMat: std(0x0e0f12, 0.85), hi: 0.03, sole: 0.018 });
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
  const fm = faceMats(0xb98262, { iris: 0x3e2c1e, brow: 0x2e2219, lips: 0x9c6450 });
  const ho = { hw: 1.05, jaw: 0.08, lid: 0.16 };
  // a few days' stubble on the jaw and the upper lip
  const headZones = [
    { c: 0x5a4234, m: `smoothstep(${(HC - 0.025).toFixed(3)}, ${(HC - 0.07).toFixed(3)}, p.y) * smoothstep(-0.05, 0.03, p.z)`, k: 0.42 },
    { c: 0x4a3426, m: `zIn(p.y, ${(HC - 0.052).toFixed(3)}, ${(HC - 0.036).toFixed(3)}) * zLt(ax, 0.028) * zGt(p.z, 0.08)`, k: 0.55 },
  ];
  humanHead(r, { ...ho, headZones, neckK: 0.012, headScale: 1.1 }, fm);
  // short dark hair, grey at the temples
  const hair = cutMat(fabric(0x2e241d, 0.75, 0.45), 'hairOut(p, 0.05, 0.0)', [{ c: 0x8a847c, m: 'smoothstep(0.55, 0.85, abs(hu(p).x)) * smoothstep(0.5, 0.0, hu(p).y)', k: 0.7 }]);
  add(r.head, headGeo(ho, null, () => 0.004), hair);
  // the materials of the modelled pieces: "kind::rrggbb"
  const mats = new Map();
  const mat = (key) => {
    if (!mats.has(key)) {
      const [k, hex] = key.split('::'), c = parseInt(hex, 16);
      mats.set(key, k === 'felt' ? fabric(c, 0.9, 0.45) : k === 'leather' ? leather(c, 0.55, 0.25) : k === 'gold' ? std(c, 0.26, 0.95)
        : k === 'metal' ? std(c, 0.35, 0.8) : k === 'plastic' ? gloss(c, 0.45, 0, 0.3) : k === 'glow' ? glowMat(c, 2.6) : std(c, 0.6));
    }
    return mats.get(key);
  };
  // the hat (r.ownHat: taken off while the player wears a hat of their own, cosmetics.js)
  const own = new THREE.Group();
  r.head.add(own);
  sheriffModel(own, 'hat', mat);
  r.ownHat = [own];

  // the khaki shirt, its collar open at the neck
  const KHAKI = 0xc2ab7f, BROWN = 0x553620, FLEECE = 0xe2d6c0;
  add(r.spine, torsoGeo(false, 0.012, 0.014, 0.012), cutMat(fabric(KHAKI, 0.85, 0.45), 'zLt(p.y, 0.0)', [{ c: 0x8f7a55, m: 'zIn(p.x, -0.003, 0.003) * zGt(p.z, 0.0)' }]));
  for (const sx of [-1, 1]) add(r.spine, rbox(0.05, 0.006, 0.04, 0.003), fabric(KHAKI, 0.85, 0.45), sx * 0.04, 0.405, 0.085, -0.9, 0, sx * 0.5);
  // the jacket, open in a V down to the chest: two chest pockets with flaps,
  // stitched seams, a darker hem band
  const pocket = 'zIn(ax, 0.045, 0.125) * zIn(p.y, 0.215, 0.3) * zGt(p.z, 0.0)';
  const jacket = zoned(fabric(BROWN, 0.88, 0.4), [
    { c: 0x452b18, m: pocket, k: 0.6 },
    { c: 0x3a2414, m: 'zIn(ax, 0.045, 0.125) * zIn(p.y, 0.28, 0.305) * zGt(p.z, 0.0)' },
    { c: 0x8a6440, m: 'zIn(ax, 0.006, 0.01) * zGt(p.z, 0.0) * zLt(p.y, 0.25)' },
    { c: 0x3e2817, m: 'zLt(p.y, 0.06)' },
    { c: 0x8a6440, m: 'zIn(p.y, 0.36, 0.366) * zGt(ax, 0.1)', k: 0.7 },
  ], 'max(zLt(p.y, 0.025), zGt(p.z, 0.0) * zGt(p.y, 0.25) * zLt(ax, 0.012 + (p.y - 0.25) * 0.62))');
  add(r.spine, torsoGeo(false, 0.03, 0.036, 0.03), jacket);
  // the fleece collar round the neck, open at the front
  const fleece = cutMat(fabric(FLEECE, 0.98, 0.9), 'zGt(p.z, 0.0) * zLt(ax, (p.y - 0.36) * 0.9 + 0.02)');
  add(r.spine, lathe([[0.135, 0.37], [0.128, 0.41], [0.112, 0.45], [0.098, 0.47], [0.086, 0.46], [0.088, 0.42], [0.1, 0.38]], 32, 1, 0.95).translate(0, 0, -0.008), fleece);
  // the star on his left chest, just above the pocket
  sheriffModel(r.spine, 'badge', mat, 0.085, 0.318, 0.146, -0.22, 0, 0, 1.45);
  // sleeves of the jacket, the cuffs; bare hands
  arms(r, { upper: fabric(BROWN, 0.88, 0.4), fore: fabric(BROWN, 0.88, 0.4), bulk: 0.008, upperK: 0.014, foreK: 0.016 });
  for (const [side, sx] of SIDES) {
    add(r.arms[side].el, hring(0.046, 0.009, 1, 6, 24), fabric(0x3e2817, 0.9, 0.4), 0, -M.fore + 0.03, 0);
    hand(r, side, { skin: fm.skin, s: 1.05 });
  }
  // the flashlight in his right hand, pointing ahead
  sheriffModel(r.arms.R.hand, 'flashlight', mat, 0.019, -0.07, 0.014, 0.35, 0, 0, 1.2);
  // a leather belt with a silver buckle, the radio on the left hip, a pouch on the right
  const belt = leather(0x3a2516, 0.55, 0.25);
  add(r.hips, pelvisGeo(false, 0.012), fabric(0x1b263c, 0.85, 0.3));
  add(r.hips, hring(0.17, 0.016, 0.66, 8, 40), belt, 0, 0.085, 0);
  add(r.hips, rbox(0.055, 0.04, 0.012, 0.006), std(0xb8bcc2, 0.3, 0.9), 0, 0.085, 0.116);
  sheriffModel(r.hips, 'radio', mat, 0.17, 0.055, 0.03, 0, -1.35);
  add(r.hips, rbox(0.06, 0.075, 0.045, 0.01), leather(0x4a2f1c, 0.6, 0.2), -0.168, 0.04, 0.02, 0, 0, -0.05);
  add(r.hips, rbox(0.064, 0.02, 0.05, 0.006), leather(0x3a2516, 0.6, 0.2), -0.168, 0.075, 0.02, 0, 0, -0.05);
  // dark jeans, lighter at the knees; worn brown boots
  const denim = 0x1b263c;
  legs(r, {
    thigh: zoned(fabric(denim, 0.85, 0.3), [{ c: 0x34486a, m: 'smoothstep(0.0, 0.06, p.z) * smoothstep(-0.4, -0.25, p.y)', k: 0.35 }]),
    shin: zoned(fabric(denim, 0.85, 0.3), [{ c: 0x34486a, m: 'smoothstep(0.0, 0.05, p.z) * smoothstep(-0.12, 0.0, p.y)', k: 0.3 }]),
    thighK: 0.01, shinK: 0.012, shinStraight: true,
  });
  for (const sx of [-1, 1]) add(r.hips, rbox(0.07, 0.07, 0.01, 0.006), fabric(0x1c2a44, 0.85, 0.3), sx * 0.075, -0.03, -0.106, 0.2);
  const boot = zoned(leather(0x5a3a22, 0.6, 0.3), [{ c: 0x3e2716, m: 'zGt(p.z, 0.13) + zLt(p.z, -0.07)', k: 0.6 }]);
  shoe(r, { upper: boot, soleMat: std(0x231a13, 0.85), hi: 0.09, sole: 0.03, s: 1.04, wide: 1.05, toe: 0.006 });
  for (const [side] of SIDES) add(r.legs[side].an, hring(0.058, 0.012, 0.95, 8, 26), fabric(denim, 0.85, 0.45), 0, 0.075, -0.004);
  return r;
}

// 06 Spark: glossy white and dark titanium android, visible joints, cyan eyes and chest core
function buildSpark() {
  const r = skeleton(false);
  const shell = new THREE.MeshPhysicalMaterial({ color: 0xf0f2f5, metalness: 0.35, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.12 });
  const ti = std(0x3c4047, 0.35, 0.75);
  const dark = std(0x16191e, 0.18, 0.6);
  const cyan = glowMat(0x00f0ff, 2.4);
  // head: a white helmet over a dark face plate, glowing eyes, ear discs
  const ho = { hw: 0.96, jaw: -0.02 };
  add(r.head, headGeo(ho), dark);
  add(r.head, headGeo(ho, null, () => 0.008), cutMat(new THREE.MeshPhysicalMaterial({ color: 0xf0f2f5, metalness: 0.35, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.12 }),
    'max(step(0.5, hu(p).z) * step(-0.6, hu(p).y) * step(hu(p).y, 0.4 - 0.25 * abs(hu(p).x)) * step(abs(hu(p).x), 0.66), step(0.2, hu(p).z) * step(hu(p).y, -0.55))'));
  for (const sx of [-1, 1]) {
    const [ex, ey, ez] = onHead(ho, sx * 0.36, 0.12, 0.93);
    add(r.head, sphere(0.016, 1.6, 0.42, 0.5, 14, 8), cyan, ex, ey, ez + 0.004, 0, 0, sx * 0.25);
    const [ax, ay, az] = onHead(ho, sx, 0.05, 0.0);
    add(r.head, cyl(0.034, 0.034, 0.016, 22).rotateZ(Math.PI / 2), shell, ax + sx * 0.006, ay, az);
    add(r.head, cyl(0.018, 0.018, 0.006, 18).rotateZ(Math.PI / 2), ti, ax + sx * 0.016, ay, az);
  }
  const [, cy, cz] = onHead(ho, 0, 0.25, 1);
  add(r.head, rbox(0.012, 0.06, 0.012, 0.005), ti, 0, cy + 0.03, cz + 0.004, -0.3);
  r.head.scale.setScalar(1.04);
  add(r.neck, limbGeo(0.09, 0.045, 0.05, 0, 0.5, 16), ti, 0, 0.09, 0);
  for (let k = 0; k < 3; k++) add(r.neck, hring(0.05, 0.006, 1, 6, 20), dark, 0, 0.0 + k * 0.025, 0);
  // torso: dark core with a white chest plate and a segmented abdomen, the core light
  add(r.spine, torsoGeo(false, -0.01, -0.01, -0.01), ti);
  const chestM = zoned(new THREE.MeshPhysicalMaterial({ color: 0xf0f2f5, metalness: 0.35, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.12 }), [
    { c: 0x2a2e35, m: 'zIn(p.x, -0.002, 0.002) * zLt(p.y, 0.32) + zIn(p.y, 0.268, 0.273) * zGt(ax, 0.06)' },
  ], 'max(zLt(p.y, 0.215 + 0.12 * max(0.0, ax - 0.1)), zGt(ax, 0.165) * zLt(p.y, 0.33))');
  add(r.spine, torsoGeo(false, 0.008, 0.012, 0.008), chestM);
  for (let k = 0; k < 4; k++) add(r.spine, hring(0.142 - k * 0.002, 0.009, 0.7, 6, 36), std(0x585e67, 0.3, 0.75), 0, 0.185 - k * 0.05, 0.006);
  add(r.spine, cyl(0.042, 0.042, 0.02, 24).rotateX(Math.PI / 2), ti, 0.05, 0.31, 0.112);
  add(r.spine, torus(0.03, 0.007, 8, 28), cyan, 0.05, 0.31, 0.122);
  add(r.spine, cyl(0.02, 0.02, 0.006, 20).rotateX(Math.PI / 2), glowMat(0x7ff8ff, 1.6), 0.05, 0.31, 0.122);
  // shoulders: white caps over dark joint discs
  arms(r, { upper: shell, fore: shell, upperK: -0.004, foreK: 0.002 });
  for (const [side, sx] of SIDES) {
    const { sh, el } = r.arms[side];
    add(sh, sphere(0.084, 1, 0.8, 1, 22, 14), shell, sx * 0.008, 0.012, 0);
    add(sh, cyl(0.04, 0.04, 0.02, 22).rotateZ(Math.PI / 2), ti, sx * 0.082, 0.0, 0);
    add(sh, cyl(0.022, 0.022, 0.024, 18).rotateZ(Math.PI / 2), dark, sx * 0.085, 0.0, 0);
    add(sh, limbGeo(0.1, 0.05, 0.046, 0, 0.5, 14), ti, 0, -0.17, 0);
    add(el, sphere(0.044, 1, 1, 1, 16, 12), ti, 0, 0, 0);
    for (const s2 of [-1, 1]) add(el, cyl(0.024, 0.024, 0.012, 16).rotateZ(Math.PI / 2), dark, s2 * 0.042, 0, 0);
    add(el, hring(0.04, 0.005, 1, 6, 22), ti, 0, -0.06, 0);
    hand(r, side, { skin: ti, glove: shell, fullGlove: false, s: 1.02 });
    add(r.arms[side].hand, sphere(0.03, 1, 1, 1, 14, 10), dark, 0, 0.0, 0);
  }
  // pelvis plate, hip joints, legs with dark inner sides and knee joints
  add(r.hips, pelvisGeo(false, -0.004), ti);
  add(r.hips, pelvisGeo(false, 0.007), cutMat(new THREE.MeshPhysicalMaterial({ color: 0xf0f2f5, metalness: 0.35, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.12 }),
    'max(max(zLt(p.y, -0.15), zGt(p.y, 0.05 - 0.4 * max(0.0, ax - 0.06))), zGt(ax, 0.13) * zGt(p.y, -0.1))'));
  const thighM = (sx) => zoned(new THREE.MeshPhysicalMaterial({ color: 0xf0f2f5, metalness: 0.35, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.12 }), [
    { c: 0x3c4047, m: `zLt(p.x * ${sx.toFixed(1)}, -0.02)` },
    { c: 0x2a2e35, m: `zIn(p.x * ${sx.toFixed(1)} - 0.04, -0.002, 0.002) * zGt(p.z, 0.0)` },
  ]);
  const shinM = zoned(new THREE.MeshPhysicalMaterial({ color: 0xf0f2f5, metalness: 0.35, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.12 }), [
    { c: 0x3c4047, m: 'zLt(p.z, -0.025)' },
  ]);
  legs(r, { thigh: thighM, shin: shinM, thighK: -0.004, shinK: 0.002 });
  for (const [side, sx] of SIDES) {
    const { th, kn, an } = r.legs[side];
    add(th, cyl(0.05, 0.05, 0.03, 22).rotateZ(Math.PI / 2), ti, sx * 0.09, 0.0, 0);
    add(kn, sphere(0.055, 1, 1, 1, 18, 12), ti, 0, 0, 0);
    for (const s2 of [-1, 1]) add(kn, cyl(0.03, 0.03, 0.014, 18).rotateZ(Math.PI / 2), dark, s2 * 0.055, 0, 0);
    add(kn, sphere(0.045, 1, 1.1, 0.6, 16, 10), shell, 0, -0.01, 0.045);
    add(an, sphere(0.04, 1, 1, 1, 14, 10), ti, 0, 0, 0);
    for (const s2 of [-1, 1]) add(an, cyl(0.022, 0.022, 0.01, 16).rotateZ(Math.PI / 2), dark, s2 * 0.04, 0, 0);
  }
  shoe(r, { upper: shell, soleMat: std(0x2a2e35, 0.5, 0.5), hi: 0.0, sole: 0.02, toe: 0.004 });
  return r;
}

const BUILDERS = { alex: buildAlex, mira: buildMira, ivo: buildIvo, orbit: buildOrbit, shade: buildShade, spark: buildSpark, sheriff: buildSheriff, pincho: buildPincho, panther: buildPanther, fox: buildFox, squirrel: buildSquirrel, dragon: buildDragon, frog: buildFrog };

export function buildHero(id, outfit = null) {
  const b = BUILDERS[id] || buildAlex;
  const r = b();
  if (outfit && OUTFITS[outfit]) dress(r.root, id, OUTFITS[outfit]);
  compact(r.root);
  skinRig(r.root);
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
  alex: { a: [0x1f2433], b: [0xd8641f] },
  mira: { a: [0x17a39c, 0x1f8fa8], b: [0xf07a22] },
  ivo: { a: [0xff6d12], b: [0xd9f23a, 0xf2b705, 0xe8b820] },
  orbit: { a: [0xdfe1e4, 0xe9ebee, 0xeceef0], b: [0xff8a2a, 0x3fd0ff] },
  shade: { a: [0x24262d], b: [0x8c1a2e] },
  spark: { a: [0xf0f2f5], b: [0x00f0ff, 0x7ff8ff] },
  sheriff: { a: [0x553620, 0x452b18, 0x3a2414, 0x3e2817], b: [0xc2ab7f] },
  pincho: { a: [], b: [0xe0141f, 0x9a0c16] },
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

// ---------------------------------------------------------------- a few draws
// After compact() a hero is still one mesh per body part and material: some
// sixty draws, and as many again for its shadow, every frame (a phone spends
// a good part of a frame on that alone). Here each material's pieces become
// one skinned mesh: a vertex keeps its part's own frame (the garments' zones
// are drawn from it) and the part it belongs to moves it (its "bone" is the
// part's group, the joints the animation turns), so a hero is drawn in as many
// draws as it has materials. Each vertex follows a single part: one bone
// matrix fetched instead of four.
const ONE_BONE = {
  '#include <skinbase_vertex>': '#ifdef USE_SKINNING\n\tmat4 boneMatX = getBoneMatrix( skinIndex.x );\n#endif',
  '#include <skinnormal_vertex>': '#ifdef USE_SKINNING\n\tmat4 skinMatrix = bindMatrixInverse * boneMatX * bindMatrix;\n\tobjectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;\n\t#ifdef USE_TANGENT\n\tobjectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;\n\t#endif\n#endif',
  '#include <skinning_vertex>': '#ifdef USE_SKINNING\n\tvec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );\n\ttransformed = ( bindMatrixInverse * ( boneMatX * skinVertex ) ).xyz;\n#endif',
};
function oneBone(mat) {
  if (mat.userData.oneBone) return mat;
  mat.userData.oneBone = true;
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(mat, sh, r);
    for (const [a, b] of Object.entries(ONE_BONE)) sh.vertexShader = sh.vertexShader.replace(a, b);
  };
  // (the default key is the source of onBeforeCompile: here that would be
  // this wrapper's for every material, whatever each one did before)
  const base = key === THREE.Material.prototype.customProgramCacheKey ? (prev ? prev.toString() : '') : null;
  mat.customProgramCacheKey = () => (base === null ? key.call(mat) : base) + '|1bone';
  return mat;
}
let skinDepth = null;   // the shadow of a skinned hero part without its own depth material
const TEXTURED = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'emissiveMap', 'aoMap', 'bumpMap'];

// Most of a hero's materials differ only in colour, roughness, metalness, glow
// and (fabrics, plastics) sheen or clearcoat: those all become values on the
// vertices of two shared materials, one standard and one physical. The
// patterned garments (zoned) keep their own.
function plainKind(m) {
  if (m.userData.zoned || m.userData.depth || TEXTURED.some((k) => m[k])) return null;
  if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return null;
  if (m.transparent || m.opacity !== 1 || m.side !== THREE.FrontSide || m.flatShading || m.vertexColors || m.alphaTest || m.wireframe) return null;
  if (m.envMapIntensity !== 1 || !m.visible) return null;
  if (m.type === 'MeshStandardMaterial') return 'std';
  if (m.type !== 'MeshPhysicalMaterial') return null;
  if (m.iridescence || m.transmission || m.anisotropy || m.dispersion || m.specularIntensity !== 1 || m.ior !== 1.5 || m.specularColor.getHex() !== 0xffffff) return null;
  return 'phys';
}
const UBER_VS = (phys) => (sh) => {
  sh.vertexShader = 'attribute vec2 aPbr;\nattribute vec3 aEmis;\nvarying vec2 vPbr;\nvarying vec3 vEmis;\n'
    + (phys ? 'attribute vec2 aCc;\nattribute vec4 aSh;\nvarying vec2 vCc;\nvarying vec4 vSh;\n' : '')
    + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = aPbr; vEmis = aEmis;' + (phys ? ' vCc = aCc; vSh = aSh;' : ''));
  let fs = 'varying vec2 vPbr;\nvarying vec3 vEmis;\n' + (phys ? 'varying vec2 vCc;\nvarying vec4 vSh;\n' : '') + sh.fragmentShader;
  fs = fs.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
    .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vEmis;');
  if (phys) {
    fs = fs.replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment
      .replace('material.clearcoat = clearcoat;', 'material.clearcoat = vCc.x;')
      .replace('material.clearcoatRoughness = clearcoatRoughness;', 'material.clearcoatRoughness = vCc.y;')
      .replace('material.sheenColor = sheenColor;', 'material.sheenColor = vSh.rgb;')
      .replace('material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );', 'material.sheenRoughness = clamp( vSh.a, 0.0001, 1.0 );'));
  }
  sh.fragmentShader = fs;
};
export function uberMaterial(kind) {
  const m = kind === 'phys'
    ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 0, clearcoat: 1, sheen: 1, sheenColor: 0xffffff })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  m.onBeforeCompile = UBER_VS(kind === 'phys');
  m.customProgramCacheKey = () => 'heroUber-' + kind;
  return m;
}
// the per-vertex values of a plain material (n vertices)
export function uberAttrs(g, m, kind, n) {
  const fill = (k, vals) => { const a = new Float32Array(n * vals.length); for (let i = 0; i < n; i++) a.set(vals, i * vals.length); g.setAttribute(k, new THREE.BufferAttribute(a, vals.length)); };
  fill('color', [m.color.r, m.color.g, m.color.b]);
  fill('aPbr', [m.roughness, m.metalness]);
  const e = m.emissiveIntensity;
  fill('aEmis', [m.emissive.r * e, m.emissive.g * e, m.emissive.b * e]);
  if (kind === 'phys') {
    fill('aCc', [m.clearcoat, m.clearcoatRoughness]);
    fill('aSh', [m.sheenColor.r * m.sheen, m.sheenColor.g * m.sheen, m.sheenColor.b * m.sheen, m.sheenRoughness]);
  }
}
function skinRig(root) {
  root.updateMatrixWorld(true);
  const bones = [], boneIdx = new Map(), byMat = new Map();
  const uber = { std: null, phys: null };
  root.traverse((o) => {
    if (!o.isMesh || !o.visible || Array.isArray(o.material) || o.isSkinnedMesh) return;
    const m = o.material;
    if (TEXTURED.some((k) => m[k])) return;            // (textured: left as it is)
    const bone = o.parent;
    if (!boneIdx.has(bone)) { boneIdx.set(bone, bones.length); bones.push(bone); }
    const kind = plainKind(m);
    const key = kind ? (uber[kind] || (uber[kind] = uberMaterial(kind))) : m;
    if (!byMat.has(key)) byMat.set(key, []);
    byMat.get(key).push(o);
  });
  if (!bones.length) return;
  const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  for (const [mat, meshes] of byMat) {
    const geos = meshes.map((o) => {
      const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', src.getAttribute('position'));
      g.setAttribute('normal', src.getAttribute('normal'));
      src.dispose();
      o.updateMatrix();
      g.applyMatrix4(o.matrix);                        // in its part's frame
      const n = g.getAttribute('position').count, bi = boneIdx.get(o.parent);
      const si = new Uint16Array(n * 4), sw = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = bi; sw[i * 4] = 255; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
      if (mat !== o.material) uberAttrs(g, o.material, mat.isMeshPhysicalMaterial ? 'phys' : 'std', n);
      return g;
    });
    const merged = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const geo = mergeVertices(merged);
    merged.dispose();
    const sk = new THREE.SkinnedMesh(geo, oneBone(mat));
    // the parts' positions are in their own frames: bound with no offset, the
    // bones' world matrices place them (the bounds would not follow the pose)
    sk.bind(skeleton, new THREE.Matrix4());
    sk.frustumCulled = false;
    sk.customDepthMaterial = mat.userData.depth ? oneBone(mat.userData.depth) : (skinDepth || (skinDepth = oneBone(new THREE.MeshDepthMaterial())));
    for (const o of meshes) { o.parent.remove(o); o.geometry.dispose(); if (o.material !== mat) o.material.dispose(); }
    root.add(sk);
  }
}

export function heroIndex(id) {
  const i = HEROES.findIndex((h) => h.id === id);
  return i < 0 ? 0 : i;
}
