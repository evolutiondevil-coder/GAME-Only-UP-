// Writes art/sculta/squirrel/*.sculta: Katerichka the red squirrel, a part for
// each bone of the four-legged rig (src/animals.js buildSquirrel), in that
// bone's frame: a compact body, short front legs, long hind feet, chubby
// cheeks, big dark eyes, tufted ears and a huge bushy tail.
//
//   node art/sculta/squirrel-gen.mjs   (then: node tools/models.mjs squirrel --sculta ...)
import { ell, rcone, U, cut, mirror, partWriter, earSlices } from './sdf.mjs';

const part = partWriter(new URL('./squirrel/', import.meta.url), 'Katerichka', 'squirrel-gen.mjs');
const COAT = 'coat::b5562a', INNER = 'inner::e8b49a', DARK = 'dark::120c0a', SHINE = 'shine::ffffff';

// ------------------------------------------------------------- the body
// (the body bone: the front legs hang from (+-0.055, -0.045, 0.13), the hind
// legs from (+-0.06, -0.01, -0.13), the neck from (0, 0.05, 0.17), the tail
// from (0, 0.055, -0.2))
part('torso', 'the body: compact and round, a soft belly, big haunches for jumping', [{
  v: 'torso', axis: 'z', n: 30, levels: 34, mat: COAT, box: [[-0.14, 0.14], [-0.13, 0.13], [-0.27, 0.27]],
  sd: U(0.04,
    ell([0, -0.012, 0.09], [0.058, 0.068, 0.08]),                 // the chest
    ell([0, 0.0, -0.02], [0.064, 0.07, 0.1]),                     // the belly
    mirror(ell([0.045, 0.0, -0.115], [0.05, 0.07, 0.075])),       // the haunches
    ell([0, 0.028, -0.16], [0.05, 0.05, 0.05]),                   // the rump
    ell([0, 0.045, 0.165], [0.044, 0.048, 0.045]),                // the root of the neck
  ),
}]);
part('neck', 'a short thick neck (neck bone, up its y)', [{
  v: 'neck', axis: 'y', n: 24, levels: 16, mat: COAT, box: [[-0.09, 0.09], [-0.1, 0.15], [-0.09, 0.1]],
  sd: U(0.03, rcone([0, -0.05, 0], [0, 0.08, 0.008], 0.05, 0.042), ell([0, 0, 0.018], [0.046, 0.06, 0.042])),
}]);

// ------------------------------------------------------------- the head
// (the head bone: the eyes at (+-0.036, 0.03, 0.044), the nose at (0, 0.004,
// 0.086), the ears at (+-0.032, 0.062, -0.012), the teeth at (+-0.004, -0.021, 0.075))
part('head', 'the head: round, chubby cheeks, a short blunt muzzle, a small chin; big eyes set in', [{
  v: 'head', axis: 'z', n: 34, levels: 32, mat: COAT, box: [[-0.11, 0.11], [-0.08, 0.11], [-0.09, 0.13]],
  sd: cut(0.01,
    U(0.02,
      ell([0, 0.024, -0.006], [0.054, 0.05, 0.056]),               // the skull
      mirror(ell([0.03, -0.01, 0.02], [0.034, 0.03, 0.038])),      // the chubby cheeks
      ell([0, -0.004, 0.056], [0.025, 0.022, 0.032]),              // the muzzle
      ell([0, -0.03, 0.04], [0.018, 0.012, 0.022]),                // the chin
    ),
    mirror(ell([0.038, 0.03, 0.05], [0.018, 0.016, 0.013])),       // the eyes' hollows
  ),
}]);
part('ear', 'an ear: small, upright, rounded to a point', [{
  v: 'ear', axis: 'y', mat: COAT, sl: earSlices(0.026, 0.07, 0.008, 0.28, -0.006, 0, 12, 12, { pow: 1.15, bulge: 0.2, lean: 0.12 }),
}]);
part('earin', 'the inside of an ear', [{
  v: 'earin', axis: 'y', mat: INNER, sl: earSlices(0.017, 0.05, 0.003, 0.28, 0.008, 0.003, 10, 10, { pow: 1.15, bulge: 0.2, lean: 0.12 }),
}]);
part('tuft', 'the tuft of fur on the tip of an ear', [{
  v: 'tuft', axis: 'y', n: 12, levels: 10, mat: COAT, box: [[-0.03, 0.03], [-0.01, 0.06], [-0.05, 0.03]],
  sd: U(0.006, rcone([0, 0, 0], [0, 0.022, -0.008], 0.008, 0.005), rcone([0, 0.022, -0.008], [0, 0.04, -0.02], 0.005, 0.0015)),
}]);
part('eye', 'an eye: a big dark glossy ball', [{
  v: 'eye', axis: 'z', n: 14, levels: 8, mat: DARK, box: [[-0.03, 0.03], [-0.03, 0.03], [-0.03, 0.03]],
  sd: ell([0, 0, 0], [0.0175, 0.016, 0.012]),
}]);
part('glint', 'a glint of light in the eye', [{
  v: 'glint', axis: 'z', n: 10, levels: 5, mat: SHINE, box: [[-0.01, 0.01], [-0.01, 0.01], [-0.01, 0.01]],
  sd: ell([0, 0, 0], [0.0045, 0.0045, 0.0028]),
}]);
part('nose', 'the nose: a small dark pink triangle', [{
  v: 'nose', axis: 'z', n: 14, levels: 8, mat: 'nose::5a2c2a', box: [[-0.02, 0.02], [-0.02, 0.02], [-0.02, 0.02]],
  sd: U(0.003, ell([0, 0.002, 0], [0.0095, 0.006, 0.007]), ell([0, -0.003, 0], [0.004, 0.005, 0.006])),
}]);
part('tooth', 'a front tooth: a small white rounded block', [{
  v: 'tooth', axis: 'y', n: 10, levels: 6, mat: 'tooth::fbf6e8', box: [[-0.01, 0.01], [-0.015, 0.005], [-0.01, 0.01]],
  sd: rcone([0, 0, 0], [0, -0.009, 0.001], 0.0035, 0.003),
}]);

// ------------------------------------------------------------- the legs
const FU = 0.07, FL = 0.08, HU = 0.11, HL = 0.15;
part('fupper', 'a front upper leg: short and soft', [{
  v: 'fupper', axis: 'y', n: 16, levels: 14, mat: COAT, box: [[-0.07, 0.07], [-0.15, 0.07], [-0.07, 0.07]],
  sd: U(0.025, rcone([0, 0.015, 0], [0, -FU, 0], 0.03, 0.017), ell([0, -0.03, 0.004], [0.026, 0.05, 0.03])),
}]);
part('flower', 'a front lower leg: a thin forearm', [{
  v: 'flower', axis: 'y', n: 14, levels: 12, mat: COAT, box: [[-0.05, 0.05], [-0.14, 0.03], [-0.05, 0.05]],
  sd: rcone([0, 0, 0], [0, -FL, 0.004], 0.017, 0.012),
}]);
part('hupper', 'a hind upper leg: a big round thigh', [{
  v: 'hupper', axis: 'y', n: 18, levels: 16, mat: COAT, box: [[-0.1, 0.1], [-0.17, 0.08], [-0.1, 0.1]],
  sd: U(0.03, rcone([0, 0, 0], [0, -HU, 0], 0.035, 0.02), ell([0, -0.035, 0.01], [0.04, 0.075, 0.06])),
}]);
part('hlower', 'a hind lower leg: the shin back to the heel, the long foot down from it', [{
  v: 'hlower', axis: 'y', n: 14, levels: 14, mat: COAT, box: [[-0.05, 0.05], [-0.2, 0.03], [-0.07, 0.05]],
  sd: U(0.015, rcone([0, 0, 0], [0, -HL * 0.5, -0.025], 0.02, 0.013), rcone([0, -HL * 0.5, -0.025], [0, -HL, 0], 0.013, 0.014)),
}]);
// paws: small hands at the front, long feet at the back (the sole at y -s * 0.0285)
const pawSd = (s, long) => (x, y, z) => {
  const X = x / s, Y = (y + 0.0285 * s) / s - 0.0285, Z = z / (s * long);
  return Math.max(U(0.008,
    rcone([0, 0.014, 0], [0, -0.012, 0.008], 0.017, 0.021),
    ell([0, -0.015, 0.012], [0.026, 0.0135, 0.032]),
    ...[-0.72, -0.25, 0.25, 0.72].map((t) => ell([t * 0.025, -0.016, 0.03 + (1 - Math.abs(t)) * 0.011], [0.0105, 0.0125, 0.0125])),
  )(X, Y, Z), -0.0285 - Y) * s;
};
part('paw', 'a front paw: a small hand with four fingers', [{
  v: 'paw', axis: 'y', n: 22, levels: 12, mat: COAT, box: [[-0.05, 0.05], [-0.03, 0.03], [-0.05, 0.07]], sd: pawSd(0.72, 1.1),
}]);
part('hpaw', 'a hind paw: a long foot with four toes', [{
  v: 'hpaw', axis: 'y', n: 22, levels: 12, mat: COAT, box: [[-0.06, 0.06], [-0.03, 0.035], [-0.07, 0.1]], sd: pawSd(0.8, 1.45),
}]);

// ------------------------------------------------------------- the tail
// six bones, each 0.06 down its y: a huge bushy plume
const TN = 6, TL = 0.06;
const tr = (t) => 0.022 + 0.036 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.85)), 0.6);
for (let i = 0; i < TN; i++) {
  const k0 = tr(i / TN), k1 = tr((i + 1) / TN), tip = i === TN - 1;
  part('tail' + i, `the tail, piece ${i + 1} of ${TN}: a bushy plume`, [{
    v: 'tail', axis: 'y', n: 16, levels: 10, mat: COAT, box: [[-0.11, 0.11], [-0.13, 0.07], [-0.11, 0.11]],
    // (one smooth cone each, the same thickness where they meet: no beads)
    sd: tip ? rcone([0, 0, 0], [0, -0.05, 0], k0, 0.02) : rcone([0, 0, 0], [0, -TL, 0], k0, k1),
  }]);
}
console.log('written');
