// Writes art/sculta/dog/*.sculta: Pincho the miniature pinscher, a part for
// each bone of the four-legged rig (src/animals.js buildPincho), in that
// bone's frame. Each part is sculpted as a smooth union of simple shapes
// (sdf.mjs). The tan markings are painted on in the game, by where they are
// in each bone's frame, so the parts keep the old ones' places and sizes.
//
//   node art/sculta/dog-gen.mjs        (then: node tools/models.mjs dog --sculta ...)
import { ell, rcone, U, cut, mirror, partWriter, earSlices } from './sdf.mjs';

const part = partWriter(new URL('./dog/', import.meta.url), 'Pincho', 'dog-gen.mjs');
const COAT = 'coat::121014', TAN = 'tan::b4602a', INNER = 'inner::c98a6c';

// ------------------------------------------------------------- the body
// (the body bone: the front legs hang from (+-0.07, -0.07, 0.2), the hind
// legs from (+-0.066, -0.02, -0.22), the neck from (0, 0.06, 0.24), the tail
// from (0, 0.1, -0.29))
part('torso', 'the body: a deep chest with a proud forechest, a short straight back, a tucked-up loin, muscular haunches', [{
  v: 'torso', axis: 'z', n: 30, levels: 40, mat: COAT, box: [[-0.15, 0.15], [-0.22, 0.17], [-0.37, 0.4]],
  sd: U(0.045,
    ell([0, -0.035, 0.16], [0.068, 0.112, 0.13]),                // the chest, down to the elbows
    ell([0, -0.02, 0.265], [0.054, 0.075, 0.065]),                // the forechest
    ell([0, 0.004, 0.05], [0.068, 0.084, 0.12]),                  // the ribs
    ell([0, 0.032, -0.1], [0.058, 0.054, 0.1]),                   // the loin, tucked up
    mirror(ell([0.046, 0.012, -0.2], [0.054, 0.08, 0.09])),       // the haunches
    ell([0, 0.048, -0.24], [0.055, 0.048, 0.07]),                 // the croup
    mirror(ell([0.042, 0.02, 0.19], [0.038, 0.08, 0.068])),       // the shoulders
    ell([0, 0.065, 0.25], [0.054, 0.06, 0.06]),                   // the root of the neck
  ),
}]);

part('neck', 'a long, slightly arched neck (neck bone, up its y)', [{
  v: 'neck', axis: 'y', n: 26, levels: 20, mat: COAT, box: [[-0.12, 0.12], [-0.16, 0.28], [-0.12, 0.14]],
  sd: U(0.035,
    rcone([0, -0.07, 0], [0, 0.2, -0.006], 0.07, 0.048),
    ell([0, -0.01, 0.018], [0.062, 0.09, 0.062]),                 // the throat
    ell([0, 0.1, -0.022], [0.048, 0.1, 0.048]),                   // the crest, arched
  ),
}]);

// ------------------------------------------------------------- the head
// (the head bone, before its scale of 1.28: the eyes at (+-0.036, 0.037,
// 0.051), the nose at (0, -0.004, 0.168), the ears at (+-0.044, 0.062, -0.022))
part('head', 'the head: a wedge, a flat skull, a clean stop, a long fine muzzle, a neat jaw; the eyes set in', [{
  v: 'head', axis: 'z', n: 36, levels: 38, mat: COAT, box: [[-0.11, 0.11], [-0.09, 0.13], [-0.13, 0.2]],
  sd: cut(0.008,
    U(0.02,
      ell([0, 0.03, -0.015], [0.062, 0.056, 0.074]),              // the skull
      mirror(ell([0.032, 0.0, 0.01], [0.036, 0.04, 0.05])),       // the cheeks
      mirror(ell([0.03, 0.047, 0.042], [0.022, 0.014, 0.02])),    // the brows
      rcone([0, 0.002, 0.04], [0, -0.006, 0.158], 0.034, 0.019),  // the muzzle
      ell([0, -0.016, 0.11], [0.029, 0.022, 0.06]),               // the lips
      rcone([0, -0.03, 0.03], [0, -0.03, 0.14], 0.02, 0.012),     // the jaw
    ),
    mirror(ell([0.04, 0.038, 0.066], [0.015, 0.012, 0.011])),     // the eyes' hollows
  ),
}]);

// the ears: tall, erect, wide at the base, pointed (ear group: base at y 0, up its y)
part('ear', 'an ear: tall and erect, a thin cupped shell', [{
  v: 'ear', axis: 'y', mat: COAT, sl: earSlices(0.05, 0.14, 0.011, 0.34, -0.008, 0, 16, 14, { pow: 1.05, bulge: 0.22, lean: 0.05 }),
}]);
part('earin', 'the inside of an ear, the pale skin in its cup', [{
  v: 'earin', axis: 'y', mat: INNER, sl: earSlices(0.034, 0.105, 0.003, 0.34, 0.014, 0.005, 12, 10, { pow: 1.05, bulge: 0.22, lean: 0.05 }),
}]);

// ------------------------------------------------------------- the legs
// (the bones' lengths: src/animals.js buildPincho)
const FU = 0.2, FL = 0.22, HU = 0.22, HL = 0.28;
part('fupper', 'a front upper leg: the shoulder\'s muscle down to the elbow', [{
  v: 'fupper', axis: 'y', n: 18, levels: 18, mat: COAT, box: [[-0.09, 0.09], [-0.26, 0.09], [-0.09, 0.09]],
  sd: U(0.03,
    rcone([0, 0.02, 0], [0, -FU, -0.004], 0.042, 0.023),
    ell([0, -0.04, 0.004], [0.034, 0.08, 0.042]),
  ),
}]);
part('flower', 'a front lower leg: a fine straight foreleg down to the pastern', [{
  v: 'flower', axis: 'y', n: 16, levels: 16, mat: COAT, box: [[-0.06, 0.06], [-0.27, 0.04], [-0.06, 0.06]],
  sd: U(0.02,
    rcone([0, 0.0, 0], [0, -FL, 0.006], 0.022, 0.016),
    ell([0, -0.05, 0.0], [0.021, 0.06, 0.023]),
  ),
}]);
part('hupper', 'a hind upper leg: the muscular thigh', [{
  v: 'hupper', axis: 'y', n: 20, levels: 18, mat: COAT, box: [[-0.1, 0.1], [-0.28, 0.1], [-0.13, 0.13]],
  sd: U(0.035,
    rcone([0, 0.0, 0], [0, -HU, 0], 0.04, 0.025),
    ell([0, -0.05, 0.008], [0.034, 0.11, 0.07]),
  ),
}]);
part('hlower', 'a hind lower leg: the shin back to the hock, the long foot down from it', [{
  v: 'hlower', axis: 'y', n: 16, levels: 18, mat: COAT, box: [[-0.06, 0.06], [-0.33, 0.04], [-0.09, 0.06]],
  sd: U(0.016,
    rcone([0, 0.0, 0], [0, -HL * 0.57, -0.04], 0.025, 0.016),     // the shin, back to the hock
    rcone([0, -HL * 0.57, -0.04], [0, -HL, 0.003], 0.015, 0.016), // the long foot, down to the paw
    ell([0, -0.04, -0.006], [0.022, 0.06, 0.028]),                // the second thigh
    ell([0, -HL * 0.57, -0.047], [0.012, 0.018, 0.015]),          // the point of the hock
  ),
}]);
// the toes' places (x, z; buildPincho puts the nails just in front of them)
const TOES = [-0.72, -0.25, 0.25, 0.72].map((t) => [t * 0.025, 0.03 + (1 - Math.abs(t)) * 0.011]);
// a paw (its bone at the bottom of the lower leg): tight and oval, four
// arched toes at the front, a flat sole; the nails are added in the game
part('paw', 'a paw: tight and oval, four arched toes, a flat sole', [{
  v: 'paw', axis: 'y', n: 26, levels: 14, mat: TAN, box: [[-0.07, 0.07], [-0.045, 0.045], [-0.07, 0.09]],
  sd: (x, y, z) => Math.max(U(0.008,
    rcone([0, 0.014, 0], [0, -0.012, 0.008], 0.017, 0.021),
    ell([0, -0.015, 0.012], [0.026, 0.0135, 0.032]),
    ...TOES.map(([tx, tz]) => ell([tx, -0.016, tz], [0.0105, 0.0125, 0.0125])),
  )(x, y, z), -0.0285 - y),
}]);

// ------------------------------------------------------------- the tail
// three bones, each 0.05 down its y, thinning from 0.026 to 0.013: capsules
for (let i = 0; i < 3; i++) {
  const k0 = 0.026 + (0.013 - 0.026) * (i / 3), k1 = 0.026 + (0.013 - 0.026) * ((i + 1) / 3);
  part('tail' + i, `the tail, piece ${i + 1} of 3`, [{
    v: 'tail', axis: 'y', n: 14, levels: 10, mat: COAT, box: [[-0.04, 0.04], [-0.09, 0.04], [-0.04, 0.04]],
    sd: i === 2 ? rcone([0, 0, 0], [0, -0.056, 0], k0, k1 * 0.75) : rcone([0, 0, 0], [0, -0.05, 0], k0, k1),
  }]);
}
console.log('written');
