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
import { furMat, leather, gloss, std, sewn, zoned, kindOf } from './heroes/paint.js';
import { wear, restFrames } from './heroes/skin.js';
import { quadRig as beastRig, coat, into, beastEyes } from './heroes/beast.js';
import PINCHO, { INFO as PINCHO_I } from './heroes/skins/pincho.js';
import PANTHER, { INFO as PANTHER_I } from './heroes/skins/panther.js';
import FOX, { INFO as FOX_I } from './heroes/skins/fox.js';
import SQUIRREL, { INFO as SQUIRREL_I } from './heroes/skins/squirrel.js';
import DRAGON, { INFO as DRAGON_I } from './heroes/skins/dragon.js';
import FROG, { INFO as FROG_I } from './heroes/skins/frog.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const LEGS = ['LF', 'RF', 'LH', 'RH'];

// ---------------------------------------------------------------- Pincho
// A miniature pinscher: a glossy black coat with rust-tan markings on the
// muzzle, cheeks, brows, chest, legs and paws; tall cropped ears, a red collar.
export function buildPincho() {
  const r = beastRig(PINCHO_I), TAN = 0xb5622a;
  restFrames(r);
  const E = PINCHO_I.eye, fur = furMat(0x141216, 0.35, 0.42);
  fur.clearcoat = 0.3; fur.clearcoatRoughness = 0.45;
  const M = coat(0, `
    hL = 0.25; vec3 h = ${into(r, 'head')}, n = ${into(r, 'neck')}, e = ${into(r, 'eaL')}, u = ${into(r, 'uHL')}; float hx = abs(h.x), t = 0.0, nz = zN(h.xy * 420.0 + h.z * 300.0) - 0.5, nb = zN(p.xy * 160.0 + p.z * 190.0) - 0.5;
    bool hd = h.y > -0.1 && h.z > -0.055;
    if (hd) {
      // the muzzle (black along its bridge), the cheeks, a spot over each eye, the throat
      float top = 0.004 + 0.012 * smoothstep(0.045, 0.075, h.z) - 0.008 * smoothstep(0.1, 0.15, h.z);
      t = max(t, smoothstep(0.004, -0.004, h.y - top + nz * 0.008) * smoothstep(0.03, 0.05, h.z + nz * 0.01));
      t = max(t, EL(vec3(hx, h.yz) + nz * 0.006, vec3(0.05, -0.012, 0.022), vec3(0.022, 0.021, 0.034)));
      t = max(t, EL(vec3(hx, h.yz) + nz * 0.004, vec3(0.0235, 0.061, 0.045), vec3(0.0095, 0.0075, 0.013)));
      t = max(t, smoothstep(-0.022, -0.032, h.y + nz * 0.01) * smoothstep(-0.03, -0.005, h.z) * smoothstep(-0.088, -0.066, h.y + nz * 0.014));
      // the lids are dark, the lips a thin dark line
      float ed = length(vec3(hx, h.yz) - vec3(${E.c.map((v) => v.toFixed(5)).join()}));
      col = mix(col, vec3(0.004), smoothstep(${(E.r + 0.0042).toFixed(4)}, ${(E.r + 0.002).toFixed(4)}, ed));
      hF = 0.0;
    }
    if (e.y > 0.012 && length(e.xz) < 0.05) { t = 0.0; col = mix(col, uZ1, smoothstep(0.1, 0.5, vON.z) * smoothstep(0.012, 0.03, e.y) * smoothstep(0.105, 0.07, e.y) * 0.75); hF = 1.0; }
    else if (!hd) {
      // two patches on the chest, the insides and the lower parts of the legs, under the tail
      t = max(t, EL(vec3(ax, p.yz) + nb * 0.012, vec3(0.034, -0.03, 0.31), vec3(0.021, 0.034, 0.05)));
      float fr = step(0.0, p.z), hi = smoothstep(-0.365, -0.385, p.y + nb * 0.02);
      t = max(t, fr * hi); t = max(t, fr * smoothstep(-0.13, -0.2, p.y) * smoothstep(0.07, 0.062, ax + nb * 0.006) * 0.0);
      t = max(t, (1.0 - fr) * smoothstep(-0.3, -0.33, p.y + nb * 0.03 + (p.z + 0.2) * 0.6));
      t = max(t, (1.0 - fr) * smoothstep(-0.05, -0.12, p.y) * smoothstep(0.062, 0.05, ax + nb * 0.01));
      t = max(t, smoothstep(-0.262, -0.275, p.z + nb * 0.01) * smoothstep(0.02, 0.0, p.y) * smoothstep(0.05, 0.035, ax));
      hF = smoothstep(-0.08, -0.2, p.y);
      // dark strokes on the toes
      if (p.y < -0.485) t *= 0.86;
    }
    vec3 tan1 = uZ0 * (0.86 + 0.3 * zN(p.zy * 70.0));
    col = mix(col, tan1, clamp(t, 0.0, 1.0)); hR = mix(hR, 0.62, t);`, [TAN, 0xc78a72], fur);
  wear(r, PINCHO.body, M); wear(r, PINCHO.head, M);
  wear(r, PINCHO.nose, leather(0x0c0a0b, 0.32, 0.8));
  wear(r, PINCHO.claws, std(0x1a1512, 0.35));
  const red = leather(0xd8141f, 0.42, 0.55);
  wear(r, PINCHO.collar, sewn(red, [{ g: `vec3 n = ${into(r, 'neck')}; float k = n.y - 0.075 - 0.1 * n.z, a = atan(n.x, n.z);
    float tag = step(0.0715, n.z) * step(n.y, 0.062) * step(abs(n.x), 0.0165);
    col *= mix(1.0, 0.72, zGt(abs(k), 0.0098)); float st = zSt(a * 0.066, abs(k) - 0.0086, 0.0052, 0.0006); col = mix(col, uZ1, st * (1.0 - tag)); hH += st * 0.0004;
    col = mix(col, uZ0, tag); hM = mix(hM, 1.0, tag); hR = mix(hR, 0.22, tag); hK = mix(hK, 0.0, tag);
    if (tag > 0.5) { vec2 q = vec2(n.x, n.y - 0.037); float pw = min(length(q - vec2(0.0, -0.002)) - 0.0042, min(length(vec2(abs(q.x) - 0.0062, q.y - 0.0022)) - 0.0021, length(vec2(abs(q.x) - 0.0024, q.y - 0.006)) - 0.0021)); float pk = zLt(pw, 0.0); col *= 1.0 - 0.55 * pk; hH -= pk * 0.0006; }`, cs: [0xe0ae3c, 0xffd9c8] }]));
  beastEyes(r, PINCHO_I, { color: 0x5a2c12, dark: 0x140804, light: 0x9a5a26, iris: 1.02, pupil: 0.52, white: 0x2a1a12 });
  return r;
}

// ---------------------------------------------------------------- Panther
// A sleek black cat: a blue-violet sheen with the ghost of rosettes in it, big
// glowing emerald eyes with slit pupils, a dark collar with glowing emerald
// circuit lines and a medallion, tall ears and a long tail curling at the tip.
export function buildPanther() {
  const r = beastRig(PANTHER_I);
  restFrames(r);
  const E = PANTHER_I.eye, fur = furMat(0x0d0d14, 0.55, 0.5);
  fur.sheenColor.set(0x4a4a96);
  const M = coat(0, `
    hL = 0.35; vec3 h = ${into(r, 'head')}, e = ${into(r, 'eaL')}; float hx = abs(h.x);
    if (h.y > -0.045 && h.z > -0.05) {
      float ed = length(vec3(hx, h.yz) - vec3(${E.c.map((v) => v.toFixed(5)).join()}));
      col = mix(col, vec3(0.002), smoothstep(${(E.r + 0.0042).toFixed(4)}, ${(E.r + 0.0018).toFixed(4)}, ed));
      col = mix(col, uZ0 * 1.5, EL(vec3(hx, h.yz), vec3(0.0125, -0.0135, 0.066), vec3(0.017, 0.012, 0.018)) * 0.7);
      float wk = length(fract(vec2(hx * 190.0, h.y * 210.0 + hx * 60.0)) - 0.5); col *= 1.0 - 0.7 * zLt(wk, 0.2) * EL(vec3(hx, h.yz), vec3(0.015, -0.0135, 0.075), vec3(0.009, 0.007, 0.012));
      if (e.y > 0.008 && length(e.xz) < 0.055) { col = mix(col, uZ1, smoothstep(0.1, 0.5, vON.z) * smoothstep(0.012, 0.026, e.y) * smoothstep(0.08, 0.05, e.y) * 0.8); hAo = max(hAo, 0.45); hF = 1.0; }
    } else {
      // rosettes, only just darker and bluer than the coat
      vec2 q = vec2(p.z * 17.0, (p.y + ax * 0.6) * 19.0) + 0.35 * vec2(zN(p.zy * 30.0), zN(p.zy * 30.0 + 7.0)); q.x += 0.5 * mod(floor(q.y), 2.0);
      float d = length(fract(q) - 0.5), ro = smoothstep(0.1, 0.0, abs(d - 0.29) - 0.03) * (0.55 + 0.45 * sin(atan(fract(q.y) - 0.5, fract(q.x) - 0.5) * 3.0 + zH(floor(q)) * 6.0));
      col = mix(col, uZ0 * 1.25, ro * 0.6 * smoothstep(-0.3, -0.05, p.y)); hF = smoothstep(-0.05, -0.12, p.y);
      if (p.y < -0.33) col = mix(col, vec3(0.02, 0.014, 0.018), smoothstep(-0.335, -0.345, p.y));
    }`, [0x1a1b38, 0x4a2c4a], fur);
  wear(r, PANTHER.body, M); wear(r, PANTHER.head, M);
  wear(r, PANTHER.nose, leather(0x2c1e28, 0.42, 0.5));
  wear(r, PANTHER.whiskers, std(0xd8dae0, 0.5));
  wear(r, PANTHER.collar, sewn(gloss(0x12161c, 0.36, 0.55, 0.6), [{ g: `vec3 n = ${into(r, 'neck')}; float k = n.y - 0.046 - 0.12 * n.z, a = atan(n.x, n.z) * 1.75, f = fract(a), g = 0.0;
    float medal = step(length(vec2(n.x, n.y - 0.0385)), 0.0197) * step(0.057, n.z);
    hM = mix(hM, 0.95, step(0.0112, abs(k)) * (1.0 - medal)); col = mix(col, uZ1, step(0.0112, abs(k)) * (1.0 - medal));
    g = max(zIn(k, -0.0014, 0.0014) * step(0.2, f), max(zIn(f, 0.185, 0.215) * zIn(k, -0.0074, 0.0014), zIn(k, -0.0082, -0.0056) * zIn(f, 0.05, 0.215)));
    g = max(g, max(zIn(f, 0.6, 0.63) * zIn(k, 0.0, 0.0075), zLt(length(vec2((f - 0.615) * 0.036, k - 0.0078)), 0.0016))); g *= 1.0 - medal;
    if (medal > 0.5) { vec2 q = vec2(n.x, n.y - 0.0385); float R = length(q); col = mix(col, uZ1, zGt(R, 0.0168)); hM = mix(hM, 0.95, zGt(R, 0.0168));
      g = max(zIn(R, 0.0122, 0.0142), max(zIn(R, 0.0056, 0.0072) * (1.0 - step(0.0, q.y) * zLt(abs(q.x), 0.0034)), zLt(abs(q.x), 0.0009) * zIn(q.y, 0.0012, 0.0084))); }
    zEm += uZ0 * g * 2.6;`, cs: [0x2bff9a, 0x5c6a70] }]));
  beastEyes(r, PANTHER_I, { color: 0x2be08a, dark: 0x05402a, light: 0xb0ffd0, iris: 1.08, pupil: 0.4, white: 0x05281a, slit: true, glow: 0.75 });
  return r;
}

// ---------------------------------------------------------------- the other four
// Rizhko, Katerichka, Drakoncho and Zhabok: on the same rig as Pincho's, with
// the same trot, jump and ledge grab.

// Rizhko: a red fox. A russet coat with darker tips along the back, a white
// chest, cheeks and tail tip, black stockings and ear backs, amber eyes.
export function buildFox() {
  const r = beastRig(FOX_I); restFrames(r);
  const E = FOX_I.eye;
  const M = coat(0xd9601c, `
    vec3 h = ${into(r, 'head')}, e = ${into(r, 'eaL')}; float hx = abs(h.x), nb = zN(p.xy * 90.0 + p.z * 120.0) - 0.5, w = 0.0, bl = 0.0;
    bool hd = h.y > -0.045 && h.z > -0.06 && p.z > 0.2;
    col *= 0.86 + 0.3 * zN(p.zy * 26.0 + p.x * 20.0);
    if (e.y > 0.012 && length(e.xz) < 0.06 && hd) {
      float inn = smoothstep(0.05, 0.4, vON.z) * smoothstep(0.012, 0.03, e.y) * smoothstep(0.1, 0.075, e.y);
      bl = smoothstep(0.03, 0.055, e.y + nb * 0.03) * (1.0 - inn); w = inn * 0.92; hAo = max(hAo, 0.5); hF = 1.0;
    } else if (hd) {
      float nz = zN(h.xy * 300.0 + h.z * 260.0) - 0.5;
      // white: the lips, the chin, the cheeks and their ruff, a touch at the inner corner of the eyes
      w = smoothstep(0.003, -0.003, h.y - 0.0015 - 0.006 * smoothstep(0.1, 0.05, h.z) + nz * 0.007) * smoothstep(-0.05, -0.02, h.z);
      w = max(w, EL(vec3(hx, h.yz) + nz * 0.006, vec3(0.056, -0.012, 0.004), vec3(0.03, 0.02, 0.042)));
      w = max(w, 0.4 * EL(vec3(hx, h.yz) + nz * 0.004, vec3(0.0235, 0.0525, 0.051), vec3(0.0085, 0.006, 0.01)));
      // a dark line from the eye to the nose, dark lids
      float ed = length(vec3(hx, h.yz) - vec3(${E.c.map((v) => v.toFixed(5)).join()})), st = abs(h.y - 0.026 + (h.z - 0.06) * 0.2) ;
      bl = smoothstep(${(E.r + 0.0038).toFixed(4)}, ${(E.r + 0.0018).toFixed(4)}, ed); bl = max(bl, 0.5 * smoothstep(0.0055, 0.002, st + nz * 0.003) * smoothstep(0.055, 0.065, h.z) * smoothstep(0.125, 0.09, h.z) * smoothstep(0.012, 0.018, hx));
    } else if (p.z < -0.34) {
      // the brush: darker over the top, the tip white
      vec3 q = ${into(r, 't4')}; w = smoothstep(-0.028, -0.05, q.y + nb * 0.03); col = mix(col, uZ2, 0.4 * smoothstep(0.0, -0.06, q.z) * (1.0 - w)); hL = 1.6;
    } else {
      vec3 n = ${into(r, 'neck')}; float fr = step(0.0, p.z);
      w = smoothstep(0.012, 0.045, n.z + nb * 0.02) * smoothstep(0.14, 0.18, p.z) * smoothstep(-0.15, -0.11, p.y + nb * 0.05);
      w = max(w, smoothstep(-0.052, -0.072, p.y + nb * 0.02) * smoothstep(0.052, 0.036, ax) * smoothstep(-0.2, -0.13, p.y + nb * 0.05));
      col = mix(col, uZ2, 0.45 * smoothstep(0.03, 0.075, p.y + nb * 0.02) * smoothstep(0.07, 0.03, ax));
      float lo = fr > 0.5 ? smoothstep(-0.2, -0.27, p.y + nb * 0.05) : smoothstep(-0.27, -0.33, p.y + nb * 0.05 + (p.z + 0.17) * 0.35);
      bl = lo; w *= 1.0 - lo; hF = smoothstep(-0.08, -0.18, p.y);
    }
    col = mix(col, uZ0 * (0.93 + 0.1 * nb), clamp(w, 0.0, 1.0)); col = mix(col, uZ1, clamp(bl, 0.0, 1.0));`, [0xf1e9dc, 0x17100e, 0x8c3510]);
  wear(r, FOX.body, M); wear(r, FOX.head, M);
  wear(r, FOX.nose, leather(0x0c0a0a, 0.32, 0.8)); wear(r, FOX.claws, std(0x1c1614, 0.4));
  beastEyes(r, FOX_I, { color: 0xc8791a, dark: 0x3a1a06, light: 0xf4b848, iris: 1.02, pupil: 0.42, white: 0x2a1408 });
  return r;
}

// Katerichka: a red squirrel. A russet coat, a cream belly and eye rings, big
// dark eyes, tufted ears, little hands, long hind feet and a huge plume of a tail.
export function buildSquirrel() {
  const r = beastRig(SQUIRREL_I); restFrames(r);
  const E = SQUIRREL_I.eye;
  const M = coat(0xb65524, `
    vec3 h = ${into(r, 'head')}, e = ${into(r, 'eaL')}, t0 = ${into(r, 't0')}; float hx = abs(h.x), nb = zN(p.xy * 110.0 + p.z * 140.0) - 0.5, w = 0.0;
    bool hd = h.y > -0.03 && h.z > -0.05 && p.z > 0.12;
    col *= 0.84 + 0.32 * zN(p.zy * 34.0 + p.x * 22.0);
    if (e.y > 0.01 && length(e.xz) < 0.05 && hd) {
      float inn = smoothstep(0.05, 0.4, vON.z) * smoothstep(0.008, 0.02, e.y) * smoothstep(0.058, 0.044, e.y);
      col = mix(col, uZ2, inn * 0.75); hAo = max(hAo, 0.5); col = mix(col, uZ1, smoothstep(0.05, 0.085, e.y) * 0.85); hF = 1.0;
    } else if (hd) {
      float nz = zN(h.xy * 340.0 + h.z * 280.0) - 0.5, ed = length(vec3(hx, h.yz) - vec3(${E.c.map((v) => v.toFixed(5)).join()}));
      w = smoothstep(0.003, -0.003, h.y + 0.001 + nz * 0.006) * smoothstep(-0.02, 0.0, h.z);
      w = max(w, 0.9 * smoothstep(${(E.r + 0.0105).toFixed(4)}, ${(E.r + 0.0075).toFixed(4)}, ed + nz * 0.004));
            float lid = smoothstep(${(E.r + 0.003).toFixed(4)}, ${(E.r + 0.0014).toFixed(4)}, ed); w *= 1.0 - lid; col = mix(col, vec3(0.012, 0.006, 0.004), lid);
    } else if (p.z < -0.17 && p.y > 0.03 || t0.y < -0.03 && p.z < -0.12) {
      // the plume: dark down the middle, pale at the ends of the hairs
      float rr = smoothstep(0.035, 0.09, hAo * 0.09); col = mix(uZ1 * 1.6, col, 0.35 + 0.65 * rr); col = mix(col, uZ3, 0.22 * smoothstep(0.62, 0.95, hAo) * (0.6 + 0.8 * nb)); hL = 1.7; hF = 1.0;
    } else {
      w = smoothstep(-0.014, -0.034, p.y + nb * 0.022 - 0.05 * smoothstep(0.12, 0.2, p.z)) * smoothstep(0.062, 0.05, ax) * smoothstep(-0.12, -0.09, p.z) * smoothstep(-0.15, -0.11, p.y);
      col = mix(col, uZ1, 0.3 * smoothstep(0.045, 0.08, p.y) * smoothstep(0.06, 0.02, ax));
      col = mix(col, uZ1 * 1.7, 0.45 * smoothstep(-0.15, -0.19, p.y)); hF = smoothstep(-0.05, -0.1, p.y);
    }
    col = mix(col, uZ0 * (0.95 + 0.12 * nb), clamp(w, 0.0, 1.0));`, [0xf3e4c8, 0x4a1c0c, 0xe6a58c, 0xe89a5c]);
  wear(r, SQUIRREL.body, M); wear(r, SQUIRREL.head, M);
  wear(r, SQUIRREL.nose, leather(0x3c1c1c, 0.4, 0.6)); wear(r, SQUIRREL.teeth, gloss(0xf8f0dc, 0.3, 0, 0.6)); wear(r, SQUIRREL.claws, std(0x2a1a14, 0.4));
  beastEyes(r, SQUIRREL_I, { color: 0x2c140a, dark: 0x0a0402, light: 0x5c2c14, iris: 1.12, pupil: 0.6, white: 0x140a06 });
  return r;
}

// Drakoncho: a little dragon. Green scales, darker and bluer along the back,
// pale golden belly plates, big golden eyes, ivory horns, fangs and claws,
// orange spikes, fins and little wings (folded away under a cape or a backpack).
export function buildDragon() {
  const r = beastRig(DRAGON_I); restFrames(r);
  const E = DRAGON_I.eye, sk = kindOf(new THREE.MeshPhysicalMaterial({ color: 0x2bab69, roughness: 0.42, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.35, sheen: 0.35, sheenRoughness: 0.4, sheenColor: new THREE.Color(0x9affd0) }), 'plain');
  const M = coat(0, `
    vec3 h = ${into(r, 'head')}, e = ${into(r, 'eaL')}, t = ${into(r, 't0')}, n = ${into(r, 'neck')}; float hx = abs(h.x), w = 0.0, fin = 0.0, nw = smoothstep(0.02, 0.034, n.z) * smoothstep(0.05, 0.036, ax), nb = zN(p.zy * 40.0 + p.x * 30.0);
    bool hd = h.y > -0.05 && h.z > -0.07 && p.z > 0.22;
    col *= 0.88 + 0.24 * nb; col = mix(col, uZ2, 0.55 * smoothstep(0.62, 0.95, hAo) * 0.5);
    col = mix(col, uZ1, (1.0 - smoothstep(0.35, 0.8, hAo)) * 0.6);                     // (dark between the scales)
    if (e.y > 0.019 && length(e.xy) < 0.12 && abs(e.z) < 0.0085 && hd) { fin = 1.0; float a = atan(e.x, e.y + 0.012) * sign(1.0); col = mix(uZ3, uZ4, smoothstep(0.03, 0.09, length(e.xy)) * 0.7); col *= 0.9 + 0.2 * zN(e.xy * 200.0); }
    else if (hd) {
      w = smoothstep(0.003, -0.002, h.y + 0.012 + 0.004 * smoothstep(0.07, 0.03, h.z) + 0.018 * smoothstep(0.035, 0.0, h.z)) * smoothstep(-0.03, 0.0, h.z); w = mix(w, nw, smoothstep(-0.026, -0.044, h.y));
      col = mix(col, uZ1, 0.5 * smoothstep(0.045, 0.08, h.y) * smoothstep(0.045, 0.01, hx));
      col = mix(col, uZ2, 0.5 * EL(vec3(hx, h.yz), vec3(0.0, 0.012, 0.115), vec3(0.036, 0.02, 0.03)));
      col = mix(col, uZ3, 0.35 * EL(vec3(hx, h.yz), vec3(0.052, 0.002, 0.03), vec3(0.02, 0.013, 0.02)));                // (a blush)
      float ed = length(vec3(hx, h.yz) - vec3(${E.c.map((v) => v.toFixed(5)).join()})); col = mix(col, vec3(0.006, 0.02, 0.012), smoothstep(${(E.r + 0.0034).toFixed(4)}, ${(E.r + 0.0016).toFixed(4)}, ed));
      col *= 1.0 - 0.8 * EL(vec3(hx, h.yz), vec3(0.0158, 0.0185, 0.131), vec3(0.003, 0.0028, 0.006));
    } else {
      if (p.z < -0.3) { float a = atan(t.x, t.z); w = p.z < -0.3 ? smoothstep(-0.006, -0.018, p.y - 0.045 + (p.z + 0.285) * 0.05 + 0.02 * smoothstep(-0.4, -0.75, p.z)) * smoothstep(0.045, 0.03, ax) * step(-0.2, p.y) : 0.0; }
      else if (p.z > 0.24 && n.y > -0.01) w = nw;
      else w = smoothstep(-0.045, -0.058, p.y - 0.04 * smoothstep(0.2, 0.27, p.z)) * smoothstep(0.062, 0.05, ax) * smoothstep(-0.135, -0.12, p.y);
      col = mix(col, uZ1, 0.5 * smoothstep(0.03, 0.09, p.y) * smoothstep(0.07, 0.02, ax) * step(p.z, 0.3));
      float sp = zN(p.zy * 26.0 + 9.0) * zN(p.xz * 31.0 + 3.0); col = mix(col, uZ1, 0.7 * smoothstep(0.4, 0.55, sp));
    }
    col = mix(col, uZ0 * (0.8 + 0.3 * smoothstep(0.4, 0.9, hAo)), clamp(w, 0.0, 1.0) * (1.0 - fin)); hR = mix(hR, 0.55, w);`, [0xf4dc98, 0x11643c, 0x74e39a, 0xff9438, 0xe0521c], sk);
  const horn = gloss(0xeee2c2, 0.36, 0, 0.35), spike = leather(0xff8c2c, 0.42, 0.4);
  wear(r, DRAGON.body, M); wear(r, DRAGON.head, M);
  wear(r, DRAGON.horns, sewn(horn, [{ g: `vec3 h = ${into(r, 'head')}; col = mix(col, uZ0, smoothstep(0.085, 0.066, h.y) * step(0.0, h.y) * 0.65); col *= 0.92 + 0.1 * sin((h.z + h.y * 0.4) * 420.0);`, cs: [0x8a6a3a] }]));
  wear(r, DRAGON.claws, horn);
  wear(r, DRAGON.spikes, sewn(spike, [{ g: 'col = mix(col, uZ0, smoothstep(0.55, 0.95, hAo) * 0.45); col = mix(col, uZ1, smoothstep(0.55, 0.2, hAo) * 0.6);', cs: [0xffc258, 0xc8401a] }]));
  // little wings on the shoulders (they flap in the air): green arms, orange skin with veins in it
  const wing = zoned(leather(0xff9a40, 0.55, 0.2), [{ g: `vec2 q = vec2(ax, p.y) - vec2(0.05, 0.095); float a = atan(q.x, q.y), l = length(q);
    float arm = max(zLt(l, 0.009), zLt(abs((ax * 0.095 - p.y * 0.05) / 0.10735) - 0.0065, 0.0) * zLt(p.y, 0.096));
    col = mix(col, uZ1, smoothstep(0.02, 0.1, l) * 0.55); float v = abs(fract(a * 5.0 + sin(l * 90.0) * 0.12) - 0.5); col = mix(col, uZ1, 0.35 * smoothstep(0.07, 0.02, v) * smoothstep(0.1, 0.03, l));
    zEm += col * 0.07; float bn = smoothstep(0.0022, 0.0036, abs(p.z - 0.004 + 0.08 * l)); col = mix(col, uZ0, max(arm, bn * 0.85)); zEm *= 1.0 - max(arm, bn);`, cs: [0x229158, 0xe2571e] }]);
  wear(r, DRAGON.wing, wing, { local: true, on: 'wiL' }); wear(r, DRAGON.wing, wing, { local: true, on: 'wiR', mirror: true });
  beastEyes(r, DRAGON_I, { color: 0xf2a614, dark: 0x6a3204, light: 0xffe27a, iris: 1.0, pupil: 0.42, slit: true, white: 0x5a3008, glow: 0.12 });
  return r;
}

// Zhabok: a frog. Glossy green skin with dark spots and a pale stripe down
// each side, a pale belly and throat, big golden eyes on top of a wide flat
// head, a wide smile, thin arms, big folded hind legs and webbed feet; no tail.
export function buildFrog() {
  const r = beastRig(FROG_I); restFrames(r);
  const E = FROG_I.eye, sk = kindOf(new THREE.MeshPhysicalMaterial({ color: 0x4fb234, roughness: 0.34, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.22 }), 'plain');
  const M = coat(0, `
    vec3 h = ${into(r, 'head')}, th = ${into(r, 'uHL')}, sh = ${into(r, 'lHL')}; float hx = abs(h.x), w = 0.0, sp = 0.0, nb = zN(p.xz * 60.0 + p.y * 40.0) - 0.5;
    bool hd = p.z > 0.155 && h.y > -0.06;
    col = mix(col, uZ2, 0.35 * zN(p.xz * 22.0 + p.y * 18.0));
    vec3 q = p * 21.0 + 0.5 * vec3(zN(p.zy * 30.0), zN(p.xz * 30.0), zN(p.xy * 30.0)); vec3 c = floor(q); float dm = 9.0;
    for (int i = 0; i < 2; i++) for (int j = 0; j < 2; j++) for (int k = 0; k < 2; k++) { vec3 o = floor(q - 0.5) + vec3(float(i), float(j), float(k)); float rr = zH(o.xy + o.z * 7.3); if (rr > 0.42) dm = min(dm, length(q - o - 0.5 - 0.3 * vec3(zH(o.yz), zH(o.zx), zH(o.xy + 3.0))) / (0.3 + 0.35 * rr)); }
    sp = smoothstep(1.06, 0.9, dm); float halo = smoothstep(1.45, 1.0, dm) * (1.0 - sp);
    if (hd) {
      float my = -0.0045 - 0.003 * smoothstep(0.0, 0.04, hx) + 0.02 * smoothstep(0.06, 0.09, hx);
      w = smoothstep(0.004, -0.004, h.y - my + 0.004); float ed = length(vec3(hx, h.yz) - vec3(${E.c.map((v) => v.toFixed(5)).join()}));
      sp *= smoothstep(0.03, 0.05, ed) * smoothstep(0.012, 0.022, h.y); halo *= smoothstep(0.02, 0.03, h.y);
      col = mix(col, uZ2, 0.6 * smoothstep(0.035, 0.028, ed)); col = mix(col, vec3(0.004, 0.012, 0.002), smoothstep(${(E.r + 0.0036).toFixed(4)}, ${(E.r + 0.0018).toFixed(4)}, ed));
      float dr = length(vec2(h.y - 0.021, h.z + 0.026)); col = mix(col, uZ1, 0.75 * smoothstep(0.0115, 0.009, dr) * step(0.07, hx));                     // (the eardrum)
      col = mix(col, uZ3, 0.22 * EL(vec3(hx, h.yz), vec3(0.068, 0.006, 0.058), vec3(0.013, 0.0085, 0.02)));                             // (a blush)
    } else {
      float leg = step(0.055, ax) * step(p.y, 0.05);
      w = smoothstep(-0.018, -0.036, p.y + nb * 0.012) * smoothstep(0.075, 0.06, ax) * step(-0.085, p.y);
      float st = smoothstep(0.012, 0.004, abs(p.y - 0.048 + 0.12 * max(0.0, -p.z)) + 0.006 * nb) * smoothstep(0.035, 0.045, ax) * step(-0.12, p.z); col = mix(col, uZ0, st * 0.75); sp *= 1.0 - st;
      // bands round the folded legs, orange webs
      if (p.y < -0.105) { sp *= smoothstep(-0.19, -0.165, p.y); col = mix(col, uZ3, 0.6 * smoothstep(-0.172, -0.196, p.y)); }
    }
    sp *= 1.0 - w; halo *= 1.0 - w; col = mix(col, uZ2, halo * 0.5); col = mix(col, uZ1, sp * 0.88);
    col = mix(col, uZ0 * (0.94 + 0.12 * nb), w); hH += 0.0004 * zN(p.xy * 500.0 + p.z * 400.0);`, [0xeef2bc, 0x1e6420, 0x9ad84a, 0xf08a3c], sk);
  wear(r, FROG.body, M); wear(r, FROG.head, M);
  beastEyes(r, FROG_I, { color: 0xe6a91c, dark: 0x5a3404, light: 0xffe680, iris: 1.04, pupil: 0.5, flat: true, white: 0x3a2404 });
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
    T.pitch = -1.15; T.LFu = s.hold === 'swing' ? -1.0 : -1.5; T.RFu = T.LFu; T.LFl = 0.12; T.RFl = 0.12;   // (a liana: the belly well away from it)
    { const q = s.hold === 'swing' ? 0.6 : 0.25; T.LHu = q + sw; T.RHu = q - sw; } T.LHl = 0.45;   // (and the hind paws)
    T.RHl = 0.45;
    T.neck = 0.45; T.head = 0.3; T.ears = -0.5; T.tailUp = -0.7;
    wag = Math.sin(time * 4) * 0.2;
  } else if (s.glide || s.dive > 0.5) {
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
  // (a long fall: all four legs out to the sides, held by the wind)
  const sp = v.splay || 0; v.splay = sp + ((s.dive > 0.5 && !onGround ? 1 : 0) - sp) * a; if (v.splay < 0.01) { v.splay = 0; if (sp) for (const L of LEGS) r.legs[L].u.rotation.z = 0; }
  for (const L of LEGS) {
    const lg = r.legs[L];
    lg.u.rotation.x = P[L + 'u'];
    if (v.splay) lg.u.rotation.z = Math.sign(lg.u.position.x) * v.splay * (L[1] === 'F' ? 0.95 : 0.7);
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
