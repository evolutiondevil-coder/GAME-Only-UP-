// Writes art/sculta/fox/*.sculta: Rizhko the red fox, a part for each bone of
// the four-legged rig (src/animals.js buildFox), in that bone's frame, plus
// the small parts (eyes, nose): shorter, sturdier legs than Pincho's. The white and black markings are painted
// on in the game, by where they are in each bone's frame.
//
//   node art/sculta/fox-gen.mjs        (then: node tools/models.mjs fox --sculta ...)
import { ell, rcone, U, cut, mirror, partWriter, earSlices } from './sdf.mjs';

const part = partWriter(new URL('./fox/', import.meta.url), 'Rizhko', 'fox-gen.mjs');
const COAT = 'coat::d9621e', INNER = 'inner::f2e6da', DARK = 'dark::141010', SHINE = 'shine::ffffff';

// ------------------------------------------------------------- the body
// (the body bone: the front legs hang from (+-0.07, -0.07, 0.2), the hind
// legs from (+-0.066, -0.02, -0.22), the neck from (0, 0.06, 0.24), the tail
// from (0, 0.07, -0.3))
part('torso', 'the body: a fluffy chest, a long back, slim loins, light haunches', [{
  v: 'torso', axis: 'z', n: 30, levels: 40, mat: COAT, box: [[-0.16, 0.16], [-0.2, 0.17], [-0.37, 0.4]],
  sd: U(0.05,
    ell([0, -0.03, 0.15], [0.07, 0.1, 0.13]),                     // the chest
    ell([0, -0.035, 0.25], [0.06, 0.085, 0.075]),                  // the white ruff
    ell([0, 0.004, 0.04], [0.068, 0.08, 0.12]),                    // the ribs
    ell([0, 0.022, -0.1], [0.06, 0.062, 0.1]),                     // the loins
    mirror(ell([0.044, 0.01, -0.2], [0.055, 0.078, 0.09])),        // the haunches
    ell([0, 0.042, -0.25], [0.055, 0.05, 0.07]),                   // the croup
    mirror(ell([0.042, 0.02, 0.19], [0.038, 0.08, 0.068])),        // the shoulders
    ell([0, 0.062, 0.25], [0.056, 0.062, 0.062]),                  // the root of the neck
  ),
}]);

part('neck', 'a thick neck with a soft ruff at the front (neck bone, up its y)', [{
  v: 'neck', axis: 'y', n: 26, levels: 20, mat: COAT, box: [[-0.13, 0.13], [-0.16, 0.27], [-0.12, 0.17]],
  sd: U(0.035,
    rcone([0, -0.07, 0], [0, 0.17, 0.005], 0.074, 0.05),
    ell([0, -0.005, 0.03], [0.07, 0.1, 0.065]),                    // the ruff
  ),
}]);

// ------------------------------------------------------------- the head
// (the head bone, before its scale: the eyes at (+-0.035, 0.036, 0.058), the
// nose at (0, -0.004, 0.172), the ears at (+-0.042, 0.058, -0.02))
part('head', 'the head: a broad skull, fluffy cheeks, a long pointed muzzle, a fine jaw; the eyes set in', [{
  v: 'head', axis: 'z', n: 36, levels: 38, mat: COAT, box: [[-0.12, 0.12], [-0.09, 0.12], [-0.12, 0.21]],
  sd: cut(0.008,
    U(0.02,
      ell([0, 0.028, -0.012], [0.064, 0.054, 0.068]),             // the skull
      mirror(ell([0.046, -0.01, -0.004], [0.042, 0.038, 0.046])), // the cheek fluff
      mirror(ell([0.03, 0.044, 0.04], [0.022, 0.014, 0.02])),     // the brows
      rcone([0, 0.004, 0.04], [0, -0.004, 0.168], 0.035, 0.012), // the muzzle, pointed
      rcone([0, -0.026, 0.03], [0, -0.028, 0.15], 0.022, 0.009), // the jaw
    ),
    mirror(ell([0.036, 0.036, 0.064], [0.015, 0.012, 0.011])),    // the eyes' hollows
  ),
}]);

// big pointed ears, black at the back (painted), pale inside
part('ear', 'an ear: big, triangular and erect, a thin cupped shell', [{
  v: 'ear', axis: 'y', mat: COAT, sl: earSlices(0.056, 0.125, 0.011, 0.3, -0.008, 0, 16, 14, { pow: 1.0, bulge: 0.15, lean: 0.04 }),
}]);
part('earin', 'the inside of an ear, pale fur in its cup', [{
  v: 'earin', axis: 'y', mat: INNER, sl: earSlices(0.04, 0.095, 0.003, 0.3, 0.014, 0.005, 12, 10, { pow: 1.0, bulge: 0.15, lean: 0.04 }),
}]);

// the eyes (amber, round, their own frame: looking down +z), the pupil, a glint, the nose
part('eye', 'an eye: an amber ball, a little flattened', [{
  v: 'eye', axis: 'z', n: 14, levels: 8, mat: 'eye::d98a1a', box: [[-0.03, 0.03], [-0.03, 0.03], [-0.03, 0.03]],
  sd: ell([0, 0, 0], [0.0165, 0.0145, 0.012]),
}]);
part('pupil', 'the pupil: a dark oval on the front of the eye', [{
  v: 'pupil', axis: 'z', n: 14, levels: 6, mat: DARK, box: [[-0.02, 0.02], [-0.02, 0.02], [-0.01, 0.01]],
  sd: ell([0, 0, 0], [0.0062, 0.0085, 0.003]),
}]);
part('glint', 'a glint of light in the eye', [{
  v: 'glint', axis: 'z', n: 10, levels: 5, mat: SHINE, box: [[-0.01, 0.01], [-0.01, 0.01], [-0.01, 0.01]],
  sd: ell([0, 0, 0], [0.0038, 0.0038, 0.0025]),
}]);
part('nose', 'the nose: a small black button', [{
  v: 'nose', axis: 'z', n: 14, levels: 8, mat: DARK, box: [[-0.03, 0.03], [-0.03, 0.03], [-0.03, 0.03]],
  sd: U(0.004, ell([0, 0, 0], [0.016, 0.011, 0.012]), mirror(ell([0.006, -0.004, 0.006], [0.006, 0.005, 0.005]))),
}]);

// ------------------------------------------------------------- the legs
// (shorter than Pincho's: a fox runs low; the lengths: src/animals.js buildFox)
const FU = 0.16, FL = 0.17, HU = 0.18, HL = 0.22;
part('fupper', 'a front upper leg: the shoulder\'s muscle down to the elbow', [{
  v: 'fupper', axis: 'y', n: 18, levels: 16, mat: COAT, box: [[-0.09, 0.09], [-0.22, 0.09], [-0.09, 0.09]],
  sd: U(0.03, rcone([0, 0.02, 0], [0, -FU, -0.004], 0.044, 0.024), ell([0, -0.035, 0.004], [0.036, 0.07, 0.044])),
}]);
part('flower', 'a front lower leg: slim and straight', [{
  v: 'flower', axis: 'y', n: 16, levels: 14, mat: COAT, box: [[-0.06, 0.06], [-0.21, 0.04], [-0.06, 0.06]],
  sd: U(0.02, rcone([0, 0.0, 0], [0, -FL, 0.006], 0.024, 0.017), ell([0, -0.04, 0.0], [0.023, 0.05, 0.025])),
}]);
part('hupper', 'a hind upper leg: a strong thigh', [{
  v: 'hupper', axis: 'y', n: 20, levels: 16, mat: COAT, box: [[-0.1, 0.1], [-0.24, 0.1], [-0.13, 0.13]],
  sd: U(0.035, rcone([0, 0.0, 0], [0, -HU, 0], 0.044, 0.026), ell([0, -0.045, 0.008], [0.038, 0.095, 0.07])),
}]);
part('hlower', 'a hind lower leg: the shin back to the hock, the foot down from it', [{
  v: 'hlower', axis: 'y', n: 16, levels: 16, mat: COAT, box: [[-0.06, 0.06], [-0.27, 0.04], [-0.09, 0.06]],
  sd: U(0.016,
    rcone([0, 0.0, 0], [0, -HL * 0.57, -0.035], 0.027, 0.017),
    rcone([0, -HL * 0.57, -0.035], [0, -HL, 0.003], 0.016, 0.017),
    ell([0, -0.035, -0.006], [0.024, 0.05, 0.03]),
  ),
}]);
// a paw: neat and oval, four toes, a flat sole at y -0.0285
part('paw', 'a paw: neat and oval, four arched toes, a flat sole', [{
  v: 'paw', axis: 'y', n: 24, levels: 12, mat: COAT, box: [[-0.07, 0.07], [-0.045, 0.045], [-0.07, 0.09]],
  sd: (x, y, z) => Math.max(U(0.008,
    rcone([0, 0.014, 0], [0, -0.012, 0.008], 0.018, 0.022),
    ell([0, -0.015, 0.012], [0.027, 0.0135, 0.033]),
    ...[-0.72, -0.25, 0.25, 0.72].map((t) => ell([t * 0.026, -0.016, 0.031 + (1 - Math.abs(t)) * 0.011], [0.011, 0.0125, 0.0125])),
  )(x, y, z), -0.0285 - y),
}]);

// ------------------------------------------------------------- the tail
// five bones, each 0.07 down its y: a big bushy brush, thickest in the middle,
// the white tip painted on the last
const TN = 5, TL = 0.07;
const tr = (t) => 0.024 + 0.036 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.85)), 0.6);
for (let i = 0; i < TN; i++) {
  const k0 = tr(i / TN), k1 = tr((i + 1) / TN);
  const tip = i === TN - 1;
  part('tail' + i, `the tail, piece ${i + 1} of ${TN}: bushy`, [{
    v: 'tail', axis: 'y', n: 16, levels: 10, mat: COAT, box: [[-0.1, 0.1], [-0.14, 0.07], [-0.1, 0.1]],
    // (one smooth cone each, the same thickness where they meet: no beads)
    sd: tip ? rcone([0, 0, 0], [0, -0.06, 0], k0, 0.014) : rcone([0, 0, 0], [0, -TL, 0], k0, k1),
  }]);
}
console.log('written');
