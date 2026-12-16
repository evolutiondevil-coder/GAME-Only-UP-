// Writes art/sculta/cat/*.sculta: Panther the black cat, a part for each bone
// of the four-legged rig (src/animals.js buildPanther), in that bone's frame.
//
// Each part is sculpted as a smooth union of simple shapes (sdf.mjs), so the
// cheeks flow into the muzzle and the haunches into the back.
//
//   node art/sculta/cat-gen.mjs        (then: node tools/models.mjs cat --sculta ...)
import { ell, rcone, U, cut, mirror, partWriter, earSlices } from './sdf.mjs';

const part = partWriter(new URL('./cat/', import.meta.url), 'Panther', 'cat-gen.mjs');
const FUR = 'fur::0f0f1a', INNER = 'inner::3c2440';

// ------------------------------------------------------------- the body
// (the body bone: the front legs hang from (+-0.058, -0.05, 0.2), the hind
// legs from (+-0.058, -0.02, -0.22), the neck from (0, 0.04, 0.24), the tail
// from (0, 0.06, -0.28))
part('torso', 'the body: a deep chest, a slim tucked waist, round haunches, shoulder blades', [{
  v: 'torso', axis: 'z', n: 30, levels: 40, mat: FUR, box: [[-0.12, 0.12], [-0.14, 0.14], [-0.34, 0.36]],
  sd: U(0.045,
    ell([0, -0.012, 0.165], [0.064, 0.084, 0.115]),               // the chest
    ell([0, 0.0, 0.04], [0.062, 0.07, 0.12]),                      // the ribs
    ell([0, -0.004, -0.07], [0.056, 0.058, 0.1]),                  // the waist, tucked up
    ell([0, 0.012, -0.12], [0.052, 0.052, 0.07]),                  // the belly's low fold
    mirror(ell([0.04, 0.012, -0.205], [0.054, 0.072, 0.088])),     // the haunches
    ell([0, 0.034, -0.235], [0.05, 0.05, 0.065]),                  // the rump
    mirror(ell([0.03, 0.038, 0.2], [0.04, 0.05, 0.065])),          // the shoulder blades
    ell([0, 0.045, 0.265], [0.048, 0.055, 0.05]),                  // the root of the neck
  ),
}]);

part('neck', 'the neck, thick with a soft ruff at the front (neck bone, up its y)', [{
  v: 'neck', axis: 'y', n: 26, levels: 18, mat: FUR, box: [[-0.1, 0.1], [-0.12, 0.2], [-0.1, 0.12]],
  sd: U(0.03,
    rcone([0, -0.06, -0.004], [0, 0.125, 0.004], 0.056, 0.044),
    ell([0, 0.0, 0.022], [0.05, 0.075, 0.05]),
  ),
}]);

// ------------------------------------------------------------- the head
// (the head bone, before its scale of 1.32: the eyes at (+-0.032, 0.025,
// 0.054), the nose at (0, -0.006, 0.077), the ears at (+-0.044, 0.06, -0.012))
part('head', 'the head: a round skull, broad cheeks, a short muzzle with whisker pads, a chin; the eyes set in', [{
  v: 'head', axis: 'y', n: 40, levels: 34, mat: FUR, box: [[-0.12, 0.12], [-0.08, 0.12], [-0.1, 0.12]],
  sd: cut(0.012,
    U(0.022,
      ell([0, 0.03, -0.008], [0.066, 0.058, 0.064]),               // the skull
      mirror(ell([0.036, -0.006, 0.014], [0.042, 0.035, 0.044])),  // the cheeks
      ell([0, 0.012, 0.045], [0.03, 0.026, 0.028]),                // the brow and the bridge of the nose
      mirror(ell([0.0145, -0.021, 0.058], [0.0185, 0.0155, 0.017])), // the whisker pads
      ell([0, -0.006, 0.066], [0.011, 0.012, 0.012]),              // the nose
      ell([0, -0.035, 0.045], [0.017, 0.012, 0.018]),              // the chin
    ),
    mirror(ell([0.034, 0.026, 0.068], [0.021, 0.017, 0.016])),     // the eyes' hollows
  ),
}]);

// an ear (ear group: base at y 0, up its y, its opening to the front): a
// thin cupped shell, tall and pointed, the tip leaning back; and the paler
// inside of it
part('ear', 'an ear: a thin cupped shell, pointed, the tip leaning back', [{
  v: 'ear', axis: 'y', mat: FUR, sl: earSlices(0.04, 0.1, 0.011, 0.3, -0.006, 0, 14, 14),
}]);
part('earin', 'the inside of an ear, a paler panel in its cup', [{
  v: 'earin', axis: 'y', mat: INNER, sl: earSlices(0.027, 0.074, 0.003, 0.3, 0.012, 0.004, 10, 10),
}]);

// ------------------------------------------------------------- the legs
// (the bones' lengths: src/animals.js buildPanther)
const FU = 0.14, FL = 0.14, HU = 0.165, HL = 0.175;
// (each bone hangs down its y: the upper leg from the body, the lower leg from
// the upper's end, the paw from the lower's end)
part('fupper', 'a front upper leg: the shoulder\'s muscle down to the elbow', [{
  v: 'fupper', axis: 'y', n: 18, levels: 16, mat: FUR, box: [[-0.08, 0.08], [-0.22, 0.08], [-0.08, 0.08]],
  sd: U(0.03,
    rcone([0, 0.02, 0], [0, -FU, -0.002], 0.04, 0.024),
    ell([0, -0.025, 0.004], [0.032, 0.06, 0.04]),
  ),
}]);
part('flower', 'a front lower leg: the forearm down to the wrist', [{
  v: 'flower', axis: 'y', n: 16, levels: 14, mat: FUR, box: [[-0.06, 0.06], [-0.2, 0.04], [-0.06, 0.06]],
  sd: U(0.02,
    rcone([0, 0.0, 0], [0, -FL, 0.003], 0.024, 0.018),
    ell([0, -0.045, 0.003], [0.023, 0.05, 0.025]),
  ),
}]);
part('hupper', 'a hind upper leg: the broad thigh', [{
  v: 'hupper', axis: 'y', n: 20, levels: 18, mat: FUR, box: [[-0.1, 0.1], [-0.25, 0.1], [-0.12, 0.12]],
  sd: U(0.035,
    rcone([0, 0.0, 0], [0, -HU, 0], 0.036, 0.024),
    ell([0, -0.035, 0.006], [0.031, 0.095, 0.066]),
  ),
}]);
part('hlower', 'a hind lower leg: the shin back to the heel, the long foot down from it', [{
  v: 'hlower', axis: 'y', n: 16, levels: 16, mat: FUR, box: [[-0.06, 0.06], [-0.24, 0.04], [-0.06, 0.06]],
  sd: U(0.016,
    rcone([0, 0.0, 0], [0, -HL * 0.58, -0.03], 0.024, 0.017),     // the shin, back to the heel
    rcone([0, -HL * 0.58, -0.03], [0, -HL, 0.002], 0.016, 0.018), // the long foot, down to the paw
    ell([0, -0.03, -0.005], [0.021, 0.048, 0.026]),
  ),
}]);
part('paw', 'a paw: a round foot, four toes at the front, a flat sole', [{
  v: 'paw', axis: 'y', n: 26, levels: 14, mat: FUR, box: [[-0.07, 0.07], [-0.045, 0.045], [-0.07, 0.09]],
  sd: (x, y, z) => pawSd(x / 1.2, (y + 0.0275) / 1.2 - 0.0275, z / 1.2) * 1.2,   // a fifth bigger, the sole where it was
}]);
function pawSd(x, y, z) {
  return Math.max(U(0.008,
    rcone([0, 0.01, 0], [0, -0.012, 0.008], 0.019, 0.023),
    ell([0, -0.014, 0.012], [0.029, 0.014, 0.033]),
    ...[-0.72, -0.25, 0.25, 0.72].map((tx) => ell([tx * 0.026, -0.016, 0.03 + (1 - Math.abs(tx)) * 0.012], [0.0115, 0.011, 0.013])),
  )(x, y, z), -0.0275 - y);
}

// ------------------------------------------------------------- the tail
// nine bones, each 0.062 down its y, thinning from 0.027 to 0.016; each a
// capsule as round at its ends as its thickness there, so the bends are smooth
for (let i = 0; i < 9; i++) {
  const k0 = 0.027 + (0.016 - 0.027) * (i / 9), k1 = 0.027 + (0.016 - 0.027) * ((i + 1) / 9);
  part('tail' + i, `the tail, piece ${i + 1} of 9`, [{
    v: 'tail', axis: 'y', n: 14, levels: 10, mat: FUR, box: [[-0.04, 0.04], [-0.1, 0.04], [-0.04, 0.04]],
    sd: i === 8 ? rcone([0, 0, 0], [0, -0.07, 0], k0, k1 * 0.7) : rcone([0, 0, 0], [0, -0.062, 0], k0, k1),
  }]);
}
console.log('written');
