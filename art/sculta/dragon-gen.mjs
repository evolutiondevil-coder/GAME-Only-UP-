// Writes art/sculta/dragon/*.sculta: Drakoncho the little dragon, a part for
// each bone of the four-legged rig (src/animals.js buildDragon), in that
// bone's frame: a round belly, sturdy legs with claws, a big friendly head
// with brows, horns and nostrils, little fins for ears, small wings on the
// shoulders, spikes down the neck and the tail, a spade at the tail's tip.
//
//   node art/sculta/dragon-gen.mjs     (then: node tools/models.mjs dragon --sculta ...)
import { ell, rcone, U, cut, mirror, partWriter, earSlices } from './sdf.mjs';

const part = partWriter(new URL('./dragon/', import.meta.url), 'Drakoncho', 'dragon-gen.mjs');
const SCALE = 'scale::2aa86a', DARK = 'dark::10140f', SHINE = 'shine::ffffff', HORN = 'horn::f1e6c8', SPIKE = 'spike::ff8a2a';

// ------------------------------------------------------------- the body
// (the body bone: the front legs from (+-0.075, -0.07, 0.19), the hind legs
// from (+-0.075, -0.03, -0.2), the neck from (0, 0.06, 0.25), the tail from
// (0, 0.05, -0.3), the wings from (+-0.05, 0.085, 0.14))
part('torso', 'the body: a round belly, broad shoulders, strong haunches', [{
  v: 'torso', axis: 'z', n: 30, levels: 40, mat: SCALE, box: [[-0.18, 0.18], [-0.2, 0.18], [-0.38, 0.38]],
  sd: U(0.05,
    ell([0, -0.02, 0.14], [0.08, 0.1, 0.12]),                     // the chest
    ell([0, -0.012, 0.0], [0.088, 0.098, 0.13]),                   // the round belly
    mirror(ell([0.05, 0.0, -0.19], [0.06, 0.085, 0.09])),          // the haunches
    ell([0, 0.03, -0.26], [0.056, 0.05, 0.07]),                    // the rump
    mirror(ell([0.046, 0.02, 0.18], [0.04, 0.08, 0.07])),          // the shoulders
    ell([0, 0.06, 0.255], [0.058, 0.06, 0.06]),                    // the root of the neck
  ),
}]);
part('neck', 'a sturdy neck (neck bone, up its y)', [{
  v: 'neck', axis: 'y', n: 26, levels: 18, mat: SCALE, box: [[-0.12, 0.12], [-0.15, 0.24], [-0.12, 0.15]],
  sd: U(0.035, rcone([0, -0.07, 0], [0, 0.15, 0.015], 0.072, 0.05), ell([0, -0.01, 0.025], [0.065, 0.085, 0.06])),
}]);

// ------------------------------------------------------------- the head
// (the head bone: the eyes at (+-0.044, 0.034, 0.054), the horns at
// (+-0.035, 0.07, -0.03), the fins at (+-0.062, 0.03, -0.03), the fangs at
// (+-0.022, -0.026, 0.135))
part('head', 'the head: a big round skull, a broad snout with nostrils, brows, a strong jaw; the eyes set in', [{
  v: 'head', axis: 'z', n: 38, levels: 38, mat: SCALE, box: [[-0.12, 0.12], [-0.1, 0.13], [-0.12, 0.2]],
  sd: cut(0.008,
    U(0.025,
      ell([0, 0.03, -0.012], [0.066, 0.06, 0.068]),                // the skull
      rcone([0, 0.002, 0.03], [0, -0.004, 0.13], 0.048, 0.034),    // the snout
      mirror(ell([0.036, 0.052, 0.028], [0.026, 0.016, 0.03])),    // the brows
      ell([0, -0.03, 0.055], [0.044, 0.022, 0.06]),                // the jaw
      mirror(ell([0.05, -0.008, 0.0], [0.03, 0.035, 0.04])),       // the cheeks
    ),
    U(0.004,
      mirror(ell([0.044, 0.034, 0.06], [0.021, 0.019, 0.016])),    // the eyes' hollows
      mirror(ell([0.016, 0.012, 0.164], [0.007, 0.006, 0.01])),    // the nostrils
    ),
  ),
}]);
part('fin', 'a little fin for an ear: a thin pointed frill', [{
  v: 'fin', axis: 'y', mat: SPIKE, sl: earSlices(0.028, 0.055, 0.006, 0.12, -0.006, 0, 12, 10, { pow: 1.2, bulge: 0.25, lean: 0.2 }),
}]);
part('horn', 'a horn: curving back to a point', [{
  v: 'horn', axis: 'y', n: 14, levels: 14, mat: HORN, box: [[-0.03, 0.03], [-0.02, 0.07], [-0.07, 0.03]],
  sd: U(0.006, rcone([0, 0, 0], [0, 0.035, -0.012], 0.014, 0.009), rcone([0, 0.035, -0.012], [0, 0.056, -0.045], 0.009, 0.002)),
}]);
part('fang', 'a little fang', [{
  v: 'fang', axis: 'y', n: 10, levels: 6, mat: HORN, box: [[-0.01, 0.01], [-0.018, 0.004], [-0.01, 0.01]],
  sd: rcone([0, 0, 0], [0, -0.011, 0.001], 0.0042, 0.0009),
}]);
part('eye', 'an eye: a big golden ball', [{
  v: 'eye', axis: 'z', n: 14, levels: 8, mat: 'eye::ffc21a', box: [[-0.03, 0.03], [-0.03, 0.03], [-0.03, 0.03]],
  sd: ell([0, 0, 0], [0.019, 0.018, 0.013]),
}]);
part('pupil', 'the pupil: a dark slit', [{
  v: 'pupil', axis: 'z', n: 12, levels: 6, mat: DARK, box: [[-0.02, 0.02], [-0.02, 0.02], [-0.01, 0.01]],
  sd: ell([0, 0, 0], [0.0045, 0.012, 0.003]),
}]);
part('glint', 'a glint of light in the eye', [{
  v: 'glint', axis: 'z', n: 10, levels: 5, mat: SHINE, box: [[-0.01, 0.01], [-0.01, 0.01], [-0.01, 0.01]],
  sd: ell([0, 0, 0], [0.0045, 0.0045, 0.0028]),
}]);

// spikes down the back of the neck and the tail (own frame: up its y, leaning back)
part('spike', 'a spike: a short cone leaning back', [{
  v: 'spike', axis: 'y', n: 10, levels: 8, mat: SPIKE, box: [[-0.03, 0.03], [-0.02, 0.05], [-0.05, 0.03]],
  sd: rcone([0, -0.004, 0], [0, 0.03, -0.014], 0.013, 0.0015),
}]);

// the wings (own frame: the root at the origin, the wing up its y and back to
// -z; thin across x): a membrane fanned between three fingers, and the arm
// along its front edge with a little claw
const thin = (g) => (x, y, z) => Math.max(Math.abs(x) - 0.0035, g(0, y, z));
part('wing', 'a wing: a thin membrane fanned out between its fingers, scalloped at the back', [{
  v: 'wing', axis: 'y', n: 26, levels: 20, mat: 'wing::ff9b45', box: [[-0.02, 0.02], [-0.03, 0.18], [-0.18, 0.04]],
  sd: thin(U(0.035,
    rcone([0, 0, 0], [0, 0.14, -0.045], 0.028, 0.008),
    rcone([0, 0, 0], [0, 0.105, -0.11], 0.026, 0.008),
    rcone([0, 0, 0], [0, 0.045, -0.135], 0.024, 0.008),
  )),
}]);
part('wingarm', 'the arm along a wing\'s front edge, a claw at its top', [{
  v: 'wingarm', axis: 'y', n: 12, levels: 14, mat: SCALE, box: [[-0.03, 0.03], [-0.03, 0.19], [-0.08, 0.03]],
  sd: U(0.006, rcone([0, 0, 0], [0, 0.145, -0.047], 0.012, 0.006), rcone([0, 0.145, -0.047], [0, 0.165, -0.04], 0.006, 0.0015)),
}]);

// ------------------------------------------------------------- the legs
const FU = 0.15, FL = 0.16, HU = 0.17, HL = 0.2;
part('fupper', 'a front upper leg: a strong shoulder down to the elbow', [{
  v: 'fupper', axis: 'y', n: 18, levels: 16, mat: SCALE, box: [[-0.1, 0.1], [-0.21, 0.1], [-0.1, 0.1]],
  sd: U(0.03, rcone([0, 0.02, 0], [0, -FU, -0.004], 0.048, 0.032), ell([0, -0.04, 0.004], [0.042, 0.075, 0.045])),
}]);
part('flower', 'a front lower leg: thick and short', [{
  v: 'flower', axis: 'y', n: 16, levels: 12, mat: SCALE, box: [[-0.07, 0.07], [-0.2, 0.05], [-0.07, 0.07]],
  sd: rcone([0, 0, 0], [0, -FL, 0.006], 0.032, 0.026),
}]);
part('hupper', 'a hind upper leg: a big thigh', [{
  v: 'hupper', axis: 'y', n: 18, levels: 16, mat: SCALE, box: [[-0.12, 0.12], [-0.24, 0.1], [-0.12, 0.12]],
  sd: U(0.035, rcone([0, 0, 0], [0, -HU, 0], 0.05, 0.032), ell([0, -0.05, 0.01], [0.048, 0.1, 0.07])),
}]);
part('hlower', 'a hind lower leg: the shin back to the heel, the foot down from it', [{
  v: 'hlower', axis: 'y', n: 16, levels: 14, mat: SCALE, box: [[-0.07, 0.07], [-0.25, 0.05], [-0.1, 0.07]],
  sd: U(0.016, rcone([0, 0, 0], [0, -HL * 0.55, -0.04], 0.032, 0.024), rcone([0, -HL * 0.55, -0.04], [0, -HL, 0.003], 0.024, 0.026)),
}]);
// a paw: round and sturdy, three toes at the front (claws added in the game), the sole at y -0.032
const TOES = [-0.6, 0, 0.6];
part('paw', 'a paw: round and sturdy, three thick toes, a flat sole', [{
  v: 'paw', axis: 'y', n: 24, levels: 12, mat: SCALE, box: [[-0.07, 0.07], [-0.04, 0.05], [-0.07, 0.09]],
  sd: (x, y, z) => Math.max(U(0.01,
    rcone([0, 0.016, 0], [0, -0.012, 0.006], 0.026, 0.03),
    ell([0, -0.016, 0.012], [0.034, 0.016, 0.038]),
    ...TOES.map((t) => ell([t * 0.024, -0.017, 0.038 + (1 - Math.abs(t)) * 0.008], [0.013, 0.014, 0.016])),
  )(x, y, z), -0.032 - y),
}]);
part('claw', 'a claw: a small curved point', [{
  v: 'claw', axis: 'z', n: 8, levels: 6, mat: HORN, box: [[-0.01, 0.01], [-0.012, 0.008], [-0.005, 0.022]],
  sd: rcone([0, 0, 0], [0, -0.006, 0.015], 0.0048, 0.0009),
}]);

// ------------------------------------------------------------- the tail
// seven bones, each 0.068 down its y, thinning from 0.045 to 0.012; a spade on the tip
const TN = 7, TL = 0.068;
const tr = (t) => 0.045 - 0.033 * t;
for (let i = 0; i < TN; i++) {
  const k0 = tr(i / TN), k1 = tr((i + 1) / TN), tip = i === TN - 1;
  part('tail' + i, `the tail, piece ${i + 1} of ${TN}`, [{
    v: 'tail', axis: 'y', n: 14, levels: tip ? 14 : 8, mat: SCALE, box: [[-0.07, 0.07], [-0.14, 0.06], [-0.07, 0.07]],
    sd: tip
      ? U(0.008, rcone([0, 0, 0], [0, -TL, 0], k0, k1), ell([0, -0.085, 0], [0.032, 0.034, 0.009]))   // the spade: flat
      : rcone([0, 0, 0], [0, -TL, 0], k0, k1),
  }]);
}
console.log('written');
