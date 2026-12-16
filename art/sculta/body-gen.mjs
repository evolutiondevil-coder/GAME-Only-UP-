// Writes art/sculta/body/*.sculta: the human heroes' bodies (src/characters.js),
// a part for each joint of the shared skeleton, in that joint's frame, for a
// man (M) and a woman (F). Each part is sculpted as a smooth union of simple
// shapes (sdf.mjs): the muscles over the old lofts' sizes, so the clothes
// painted on by position (the "zones") and the garments over them still fit.
// The heads keep the old skull (skullPoint, copied from characters.js: the hair
// and the hoods are still grown from it) with the face sculpted onto it.
//
//   node art/sculta/body-gen.mjs        (then: node tools/models.mjs body --sculta ...)
import { ell, rcone, rbox, U, cut, mirror, partWriter } from './sdf.mjs';

const part = partWriter(new URL('./body/', import.meta.url), 'Human heroes', 'body-gen.mjs');
const SKIN = 'skin::d8a080', LID = 'lid::b88a6c';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------- measurements
// (characters.js: M, skeleton())
const MS = { thigh: 0.43, shin: 0.42, upper: 0.28, fore: 0.25 };
const HC = 0.105;
// torso cross-sections (spine frame): y, half width, front, back
const TORSO = {
  M: [[-0.07, 0.148, 0.09, 0.088], [0.04, 0.146, 0.095, 0.086], [0.13, 0.152, 0.104, 0.088], [0.21, 0.167, 0.114, 0.092],
    [0.28, 0.18, 0.118, 0.094], [0.33, 0.185, 0.11, 0.092], [0.37, 0.176, 0.093, 0.086], [0.405, 0.15, 0.075, 0.08],
    [0.43, 0.1, 0.062, 0.066], [0.445, 0.058, 0.05, 0.055]],
  F: [[-0.07, 0.146, 0.09, 0.1], [0.03, 0.132, 0.085, 0.085], [0.11, 0.124, 0.082, 0.08], [0.19, 0.136, 0.102, 0.084],
    [0.25, 0.146, 0.116, 0.085], [0.3, 0.15, 0.106, 0.084], [0.34, 0.148, 0.087, 0.08], [0.375, 0.134, 0.068, 0.07],
    [0.4, 0.112, 0.06, 0.066], [0.418, 0.068, 0.05, 0.054]],
};
const PELVIS = {
  M: [[-0.17, 0.06, 0.055, 0.06], [-0.13, 0.118, 0.085, 0.09], [-0.07, 0.152, 0.094, 0.104], [0.0, 0.158, 0.094, 0.1], [0.06, 0.153, 0.092, 0.092], [0.12, 0.149, 0.09, 0.088]],
  F: [[-0.17, 0.06, 0.055, 0.065], [-0.13, 0.13, 0.085, 0.1], [-0.06, 0.168, 0.092, 0.112], [0.0, 0.17, 0.09, 0.106], [0.06, 0.155, 0.086, 0.096], [0.12, 0.142, 0.084, 0.09]],
};

// A body of cross-sections as a distance: superellipses (squareness 2.3) of
// half width w, front f and back b, eased between the rows (Catmull-Rom)
function sections(T, n = 2.3) {
  const at = (y) => {
    const ys = T.map((r) => r[0]);
    let i = 0;
    while (i < T.length - 2 && y > ys[i + 1]) i++;
    const t = clamp((y - ys[i]) / (ys[i + 1] - ys[i]), 0, 1);
    const g = (j) => T[clamp(j, 0, T.length - 1)];
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    return [1, 2, 3].map((k) => {
      const a = p0[k], b = p1[k], c = p2[k], d = p3[k];
      return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    });
  };
  const y0 = T[0][0], y1 = T[T.length - 1][0];
  return (x, y, z) => {
    const [w, f, b] = at(clamp(y, y0, y1)), d = z >= 0 ? f : b;
    const r = Math.pow(Math.pow(Math.abs(x) / w, n) + Math.pow(Math.abs(z) / d, n), 1 / n);
    const d2 = (r - 1) * Math.min(w, d);
    const dy = Math.max(y0 - y, y - y1);
    return dy > 0 ? Math.hypot(Math.max(d2, 0), dy) : Math.max(d2, dy);
  };
}

// ------------------------------------------------------------- the torso
// (spine frame: the shoulders at (+-0.19, 0.375) for him, (+-0.165, 0.36) for
// her; the neck at 0.435 / 0.425)
part('torsoM', 'his torso: broad chest, the trapezius sloping to the shoulders, shoulder blades, a firm waist', [{
  v: 'torso', axis: 'y', n: 40, levels: 36, mat: SKIN, box: [[-0.26, 0.26], [-0.1, 0.48], [-0.16, 0.17]], opt: { front: 0.3 },
  sd: U(0.03,
    sections(TORSO.M),
    mirror(ell([0.068, 0.3, 0.07], [0.078, 0.058, 0.05])),            // the chest
    mirror(rcone([0.04, 0.418, -0.018], [0.155, 0.392, -0.012], 0.038, 0.034)),   // the trapezius
    mirror(ell([0.158, 0.372, -0.004], [0.05, 0.042, 0.06])),         // the shoulder's top
    mirror(ell([0.125, 0.215, -0.03], [0.058, 0.12, 0.06])),          // the lats
    mirror(ell([0.08, 0.31, -0.056], [0.06, 0.075, 0.036])),          // the shoulder blades
  ),
}]);
part('torsoF', 'her torso: a slim waist, the bust, narrow sloping shoulders', [{
  v: 'torso', axis: 'y', n: 40, levels: 36, mat: SKIN, box: [[-0.24, 0.24], [-0.1, 0.46], [-0.16, 0.17]], opt: { front: 0.3 },
  sd: U(0.026,
    sections(TORSO.F),
    mirror(ell([0.056, 0.245, 0.062], [0.056, 0.054, 0.054])),       // the bust
    mirror(rcone([0.036, 0.402, -0.016], [0.135, 0.378, -0.01], 0.032, 0.028)),
    mirror(ell([0.138, 0.36, -0.004], [0.042, 0.036, 0.05])),
    mirror(ell([0.07, 0.3, -0.05], [0.05, 0.065, 0.032])),
  ),
}]);

// ------------------------------------------------------------- the pelvis
// (hips frame: the hip joints at (+-0.092, -0.02))
part('pelvisM', 'his pelvis: the hips and the seat', [{
  v: 'pelvis', axis: 'y', n: 32, levels: 20, mat: SKIN, box: [[-0.22, 0.22], [-0.2, 0.15], [-0.16, 0.15]],
  sd: U(0.03, sections(PELVIS.M), mirror(ell([0.058, -0.05, -0.058], [0.07, 0.085, 0.056]))),
}]);
part('pelvisF', 'her pelvis: wider hips, a rounder seat', [{
  v: 'pelvis', axis: 'y', n: 32, levels: 20, mat: SKIN, box: [[-0.22, 0.22], [-0.2, 0.15], [-0.16, 0.15]],
  sd: U(0.03, sections(PELVIS.F), mirror(ell([0.064, -0.05, -0.064], [0.075, 0.088, 0.06]))),
}]);

// ------------------------------------------------------------- the neck
// (neck frame: from inside the shoulders up into the head, the head joint at 0.05 / 0.04)
const neck = (k) => U(0.02 * k,
  rcone([0, -0.035, -0.004], [0, 0.11, 0.006], 0.064 * k, 0.054 * k),
  mirror(rcone([0.036 * k, 0.085, -0.008], [0.014 * k, -0.025, 0.048 * k], 0.015 * k, 0.013 * k)),   // the neck's side muscles
  ell([0, -0.03, -0.012], [0.08 * k, 0.03, 0.062 * k]),                                           // its root
);
part('neckM', 'his neck: a strong column, the muscles from behind the ears down to the collarbones', [{
  v: 'neck', axis: 'y', n: 24, levels: 14, mat: SKIN, box: [[-0.12, 0.12], [-0.08, 0.2], [-0.1, 0.1]], sd: neck(1),
}]);
part('neckF', 'her neck: slender', [{
  v: 'neck', axis: 'y', n: 24, levels: 14, mat: SKIN, box: [[-0.12, 0.12], [-0.08, 0.2], [-0.1, 0.1]], sd: neck(0.84),
}]);

// ------------------------------------------------------------- the arms
// (the left arm: its outside at +x; the right one is the mirror image)
const upper = (k, d = 1) => U(0.022 * k,
  ell([0.006, -0.03, 0], [0.064 * k * d, 0.088 * d, 0.062 * k * d]),      // the deltoid
  rcone([0, -0.03, 0], [0, -MS.upper, -0.004], 0.05 * k, 0.04 * k),
  ell([0, -0.15, 0.014 * k], [0.042 * k, 0.085, 0.042 * k]),              // the biceps
  ell([0.004, -0.12, -0.016 * k], [0.045 * k, 0.09, 0.042 * k]),          // the triceps
  ell([0, -MS.upper, -0.006], [0.04 * k, 0.034, 0.042 * k]),              // the elbow
);
part('upperM', 'his upper arm: the deltoid capping the shoulder, biceps, triceps', [{
  v: 'upper', axis: 'y', n: 24, levels: 20, mat: SKIN, box: [[-0.1, 0.1], [-0.35, 0.09], [-0.1, 0.1]], sd: upper(1),
}]);
part('upperF', 'her upper arm: slim', [{
  v: 'upper', axis: 'y', n: 24, levels: 20, mat: SKIN, box: [[-0.1, 0.1], [-0.35, 0.09], [-0.1, 0.1]], sd: upper(0.84, 0.92),
}]);
const fore = (k) => U(0.02 * k,
  rcone([0, -0.005, -0.004], [0, -MS.fore + 0.012, 0], 0.044 * k, 0.026 * k),
  ell([0.004, -0.065, 0.006], [0.043 * k, 0.08, 0.046 * k]),             // the forearm's muscles
  ell([0, -0.008, -0.022 * k], [0.028 * k, 0.03, 0.026 * k]),             // the point of the elbow
  ell([0, -MS.fore + 0.014, 0], [0.022 * k, 0.022, 0.031 * k]),           // the wrist, flat
);
part('foreM', 'his forearm: full below the elbow, down to a flat wrist', [{
  v: 'fore', axis: 'y', n: 22, levels: 18, mat: SKIN, box: [[-0.09, 0.09], [-0.3, 0.06], [-0.09, 0.09]], sd: fore(1),
}]);
part('foreF', 'her forearm', [{
  v: 'fore', axis: 'y', n: 22, levels: 18, mat: SKIN, box: [[-0.09, 0.09], [-0.3, 0.06], [-0.09, 0.09]], sd: fore(0.84),
}]);
// the hand's palm and the ball of the thumb (hand frame: hanging down, palm in
// to -x for the left hand, the thumb to the front); the fingers are added in the game
part('palm', 'a palm: the heel of the hand, the ball of the thumb, the knuckles', [{
  v: 'palm', axis: 'y', n: 22, levels: 14, mat: SKIN, box: [[-0.06, 0.06], [-0.11, 0.03], [-0.07, 0.07]],
  sd: U(0.008,
    rbox([0, -0.047, 0.004], [0.0135, 0.04, 0.037], 0.012),
    rcone([0, 0.012, 0], [0, -0.02, 0.002], 0.021, 0.024),                // the wrist into the hand
    ell([-0.006, -0.03, 0.028], [0.015, 0.026, 0.017]),                     // the ball of the thumb
    ...[0.027, 0.009, -0.009, -0.026].map((z) => ell([0.001, -0.085, z], [0.012, 0.009, 0.0095])),   // the knuckles
  ),
}]);

// ------------------------------------------------------------- the legs
const thigh = (k, f) => U(0.03,
  ell([0.006, -0.01, 0], [0.082 * k, 0.07, 0.082 * k]),                  // the top of the thigh
  rcone([0, -0.02, 0], [0, -MS.thigh, 0.002], 0.08 * k, 0.052 * k),
  ell([0.008, -0.17, 0.02], [0.076 * k, 0.16, 0.068 * k]),               // the quadriceps
  ell([-0.026, -0.335, 0.022], [0.042 * k, 0.065, 0.044 * k]),           // its teardrop over the knee, inside
  ell([0, -0.19, -0.026], [0.068 * k, 0.15, 0.058 * k]),                 // the hamstrings
  ell([0, -MS.thigh, 0.004], [0.054 * k, 0.05, 0.055 * k]),              // the knee
  ...(f ? [ell([0.03, -0.08, -0.01], [0.06, 0.08, 0.07])] : []),          // her hip
);
part('thighM', 'his thigh: the quadriceps, the hamstrings, the knee', [{
  v: 'thigh', axis: 'y', n: 26, levels: 22, mat: SKIN, box: [[-0.13, 0.13], [-0.5, 0.08], [-0.13, 0.13]], sd: thigh(1, false),
}]);
part('thighF', 'her thigh', [{
  v: 'thigh', axis: 'y', n: 26, levels: 22, mat: SKIN, box: [[-0.13, 0.13], [-0.5, 0.08], [-0.13, 0.13]], sd: thigh(0.98, true),
}]);
const shin = (k) => U(0.022,
  ell([0, -0.005, 0.002], [0.055 * k, 0.05, 0.054 * k]),                // the knee joint
  ell([0, -0.012, 0.036 * k], [0.028 * k, 0.03, 0.018]),                 // the kneecap
  rcone([0, -0.04, 0.004], [0, -MS.shin, 0], 0.048 * k, 0.031 * k),
  ell([-0.008, -0.135, -0.022], [0.046 * k, 0.1, 0.046 * k]),            // the calf, its inner head lower
  ell([0.01, -0.115, -0.02], [0.042 * k, 0.085, 0.042 * k]),
  ell([-0.026 * k, -MS.shin + 0.012, 0], [0.012, 0.016, 0.014]),         // the ankle bones
  ell([0.024 * k, -MS.shin + 0.004, -0.004], [0.012, 0.016, 0.014]),
);
part('shinM', 'his lower leg: kneecap, calf, ankle', [{
  v: 'shin', axis: 'y', n: 24, levels: 22, mat: SKIN, box: [[-0.1, 0.1], [-0.47, 0.07], [-0.1, 0.1]], sd: shin(1),
}]);
part('shinF', 'her lower leg', [{
  v: 'shin', axis: 'y', n: 24, levels: 22, mat: SKIN, box: [[-0.1, 0.1], [-0.47, 0.07], [-0.1, 0.1]], sd: shin(0.92),
}]);

// ------------------------------------------------------------- the head
// the skull (characters.js skullPoint: a sphere direction to the head's surface)
function skullPoint(ux, uy, uz, o) {
  let X = ux * 0.083 * (o.hw || 1), Y = uy * 0.112 * (o.f && uy < 0 ? 0.93 : 1), Z = uz * 0.1;
  const low = sm(0.05, -0.95, uy);
  const fr = sm(-0.3, 0.8, uz);
  X *= 1 - ((o.f ? 0.29 : 0.27) - (o.jaw || 0)) * low * (0.55 + 0.45 * fr);
  Z += (o.f ? 0.008 : 0.012) * low * sm(0.4, 1, uz);
  Z += 0.018 * low * sm(0.1, -0.8, uz);
  Y -= 0.008 * low * sm(0.3, 1, uz);
  Z -= 0.01 * sm(0.0, -0.8, uz) * sm(-0.5, 0.3, uy);
  for (const sx of [-1, 1]) {
    const d2 = (ux - sx * 0.37) ** 2 + ((uy - 0.08) * 1.2) ** 2 + (uz - 0.925) ** 2;
    Z -= 0.0065 * Math.exp(-d2 / 0.03);
  }
  Z += 0.0045 * Math.exp(-((uy - 0.27) ** 2) / 0.006) * sm(0.6, 0.95, uz);
  const cb = Math.exp(-((uy + 0.06) ** 2) / 0.02) * sm(0.2, 0.75, uz) * sm(0.2, 0.6, Math.abs(ux));
  X += Math.sign(ux) * 0.005 * cb; Z += 0.003 * cb;
  return [X, Y, Z];
}
const onHead = (o, ux, uy, uz) => { const l = Math.hypot(ux, uy, uz), [X, Y, Z] = skullPoint(ux / l, uy / l, uz / l, o); return [X, Y + HC, Z]; };
// the skull as a distance: along the ray from its centre, how far past its surface
function skull(o) {
  return (x, y, z) => {
    const px = x, py = y - HC, pz = z, L = Math.hypot(px, py, pz);
    if (L < 1e-6) return -0.08;
    const dx = px / L, dy = py / L, dz = pz / L;
    let u = [px / 0.083, py / 0.112, pz / 0.1], X;
    for (let it = 0; it < 6; it++) {
      const l = Math.hypot(...u); u = u.map((v) => v / l);
      X = skullPoint(u[0], u[1], u[2], o);
      const lx = Math.hypot(...X);
      u = [u[0] + (dx * lx - X[0]) / 0.083, u[1] + (dy * lx - X[1]) / 0.112, u[2] + (dz * lx - X[2]) / 0.1];
    }
    const l = Math.hypot(...u); u = u.map((v) => v / l);
    X = skullPoint(u[0], u[1], u[2], o);
    return (L - Math.hypot(...X)) * 0.92;
  };
}
// The face on the skull. The head is sliced across y, which is coarse for
// the nose and the lips (their undersides lie flat across the slices), so
// they are pieces of their own, sliced finely, standing out of a soft mound
// on the face: the head (skull, chin, mounds), the nose, the lips
const LIPS = 'lips::b07060';
function face(o) {
  const f = o.f ? 0.86 : 1, wl = o.f ? 0.003 : 0;
  const [, ny, nz] = onHead(o, 0, -0.13, 1), [, my, mz] = onHead(o, 0, -0.43, 1), [, by, bz] = onHead(o, 0, 0.16, 1);
  const bridge = (k) => rcone([0, by - 0.004, bz - 0.003], [0, ny + 0.004, nz + 0.0105 * f * k], 0.0058 * f * k, 0.0072 * f * k);
  const tip = (k) => ell([0, ny - 0.001, nz + 0.0105 * f * k], [0.0088 * f * k, 0.0082 * f * k, 0.0088 * f * k]);
  const wings = (k) => mirror(ell([0.0088 * f, ny - 0.0045, nz + 0.002 * k], [0.0062 * f * k, 0.0058 * f * k, 0.0066 * f * k]));
  return {
    my, ny,
    head: U(0.012,
      skull(o),
      bridge(0.55), tip(0.6), wings(0.6),                                       // the nose's root
      ell([0, my + 0.002, mz - 0.005], [0.018 + wl, 0.009, 0.007]),               // the mouth's mound
    ),
    nose: U(0.008, bridge(1), tip(1), wings(1)),
    lips: U(0.0035,
      ell([0, my + 0.0048, mz + 0.0015], [0.0185 * f + wl, 0.0046 + (o.f ? 0.0008 : 0), 0.0082]),   // the upper lip
      ell([0, my - 0.0058, mz + 0.0008], [0.0165 * f + wl, 0.0056 + (o.f ? 0.001 : 0), 0.0082]),     // the lower lip
    ),
  };
}
// slices closer together through the face, wider over the skull
const faceDense = (F) => (t) => 1 + 1.6 * sm(F.my - 0.04, F.my - 0.025, t) * sm(F.ny + 0.04, F.ny + 0.025, t);
for (const [name, o, note] of [['headM', { jaw: 0.035 }, 'his head: the skull, a straight nose, firm lips, the chin'], ['headF', { f: 1 }, 'her head: a finer nose, fuller lips, a softer chin']]) {
  const F = face(o);
  part(name, note, [
    { v: 'head', axis: 'y', n: 48, levels: 48, mat: SKIN, box: [[-0.11, 0.11], [-0.05, 0.25], [-0.13, 0.14]], opt: { front: 0.6, dense: faceDense(F) }, sd: F.head },
    { v: 'nose', axis: 'y', n: 20, levels: 28, mat: 'nose::d8a080', box: [[-0.03, 0.03], [F.ny - 0.03, F.ny + 0.08], [0.05, 0.14]], opt: { front: 0.4 }, sd: F.nose },
    { v: 'lips', axis: 'y', n: 24, levels: 16, mat: LIPS, box: [[-0.04, 0.04], [F.my - 0.025, F.my + 0.025], [0.05, 0.14]], opt: { front: 0.3 }, sd: F.lips },
  ]);
}

// the ear (the left one, its outside to +x, its front to +z; centred on its
// root): a thin shell with the rim (helix) rolled at the back and the top, a
// soft lobe, the bowl (concha) in front; slices across y drawn outright
function earSl(inner) {
  const out = [], levels = inner ? 8 : 14, n = inner ? 6 : 10;
  const H = inner ? 0.022 : 0.034, W = inner ? 0.008 : 0.013;
  for (let k = 0; k < levels; k++) {
    const tt = 0.03 + 0.94 * k / (levels - 1), y = -H / 2 + H * tt + (inner ? -0.002 : 0);
    const a = W * Math.sqrt(Math.sin(Math.PI * tt)) * (0.72 + 0.28 * sm(0.0, 0.5, tt)) + 0.0006;   // the lobe narrower
    const zc = inner ? 0.003 : -0.002 - 0.003 * tt;
    const front = [], back = [];
    for (let i = 0; i <= n; i++) {
      const q = -1 + 2 * i / n, z = zc + q * a;                   // q -1: the back rim, +1: the root
      const rim = inner ? 0 : 0.0032 * Math.exp(-(((q + 0.86) / 0.16) ** 2)) * (0.6 + 0.4 * sm(0.2, 0.8, tt));
      const xo = (inner ? 0.0042 : 0.0022) + (inner ? 0.002 : 0.0085) * (1 - q) / 2 * sm(0.0, 0.25, tt) + rim
        - (inner ? 0 : 0.0028 * Math.exp(-(q * q) / 0.18) * sm(0.15, 0.5, tt) * sm(0.95, 0.7, tt));   // the bowl
      const th = inner ? 0.0012 : 0.0022 + rim * 0.7;
      front.push([xo, z]);
      back.push([xo - th, z]);
    }
    out.push([y, [...front, ...back.slice(1, -1).reverse()]]);
  }
  return out;
}
part('ear', 'an ear: a thin shell, the rim rolled, the lobe soft; and the darker bowl', [
  { v: 'ear', axis: 'y', mat: SKIN, sl: earSl(false) },
  { v: 'bowl', axis: 'y', mat: LID, sl: earSl(true) },
]);
console.log('written');
