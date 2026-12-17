// Writes art/sculta/frog/*.sculta: Zhabok the frog, a part for each bone of
// the four-legged rig (src/animals.js buildFrog), in that bone's frame: a
// broad squat body, a wide flat head with big bulging eyes on top and a wide
// smile, thin front arms, big folded hind legs and webbed feet. No tail.
//
//   node art/sculta/frog-gen.mjs       (then: node tools/models.mjs frog --sculta ...)
import { writeFileSync } from 'node:fs';
import { ell, rcone, U, mirror, partWriter, f } from './sdf.mjs';

const dir = new URL('./frog/', import.meta.url);
const part = partWriter(dir, 'Zhabok', 'frog-gen.mjs');
const SKIN = 'skin::4fae3c', DARK = 'dark::0c0e0a', SHINE = 'shine::ffffff';

// ------------------------------------------------------------- the body
// (the body bone: the front legs from (+-0.07, -0.04, 0.11), the hind legs
// from (+-0.075, 0, -0.1), the neck from (0, 0.035, 0.14))
part('torso', 'the body: broad and squat, a round back, the hips for the big hind legs', [{
  v: 'torso', axis: 'z', n: 32, levels: 34, mat: SKIN, box: [[-0.17, 0.17], [-0.14, 0.13], [-0.26, 0.26]],
  sd: U(0.05,
    ell([0, 0.0, 0.02], [0.1, 0.07, 0.14]),                       // the body
    ell([0, -0.02, 0.08], [0.085, 0.055, 0.09]),                   // the chest
    mirror(ell([0.06, 0.005, -0.085], [0.052, 0.058, 0.07])),      // the hips
    ell([0, 0.03, 0.12], [0.082, 0.05, 0.07]),                     // the shoulders, into the head
  ),
}]);
part('neck', 'hardly a neck: a broad round join (neck bone, up its y)', [{
  v: 'neck', axis: 'y', n: 26, levels: 12, mat: SKIN, box: [[-0.12, 0.12], [-0.08, 0.1], [-0.1, 0.1]],
  sd: ell([0, 0.015, 0.0], [0.08, 0.05, 0.06]),
}]);

// ------------------------------------------------------------- the head
// (the head bone: the eyes at (+-0.05, 0.064, 0.014), the mouth along the
// seam of the jaw at y -0.004)
part('head', 'the head: wide and flat, a broad jaw, two bumps on top for the eyes', [{
  v: 'head', axis: 'z', n: 40, levels: 34, mat: SKIN, box: [[-0.14, 0.14], [-0.08, 0.12], [-0.1, 0.14]],
  sd: U(0.03,
    ell([0, 0.012, 0.035], [0.088, 0.042, 0.072]),                 // the top of the head
    ell([0, -0.014, 0.04], [0.082, 0.028, 0.064]),                 // the jaw
    mirror(ell([0.046, 0.05, 0.01], [0.03, 0.028, 0.03])),         // the bumps under the eyes
  ),
}]);
part('eye', 'an eye: a big golden ball', [{
  v: 'eye', axis: 'z', n: 16, levels: 10, mat: 'eye::f2c230', box: [[-0.04, 0.04], [-0.04, 0.04], [-0.04, 0.04]],
  sd: ell([0, 0, 0], [0.025, 0.024, 0.022]),
}]);
part('pupil', 'the pupil: a wide dark oval', [{
  v: 'pupil', axis: 'z', n: 12, levels: 6, mat: DARK, box: [[-0.02, 0.02], [-0.02, 0.02], [-0.01, 0.01]],
  sd: ell([0, 0, 0], [0.012, 0.0065, 0.003]),
}]);
part('glint', 'a glint of light in the eye', [{
  v: 'glint', axis: 'z', n: 10, levels: 5, mat: SHINE, box: [[-0.01, 0.01], [-0.01, 0.01], [-0.01, 0.01]],
  sd: ell([0, 0, 0], [0.005, 0.005, 0.003]),
}]);
// the smile: a thin dark line round the front of the head, along the jaw's seam
// (a tube; Sculta's frame: game (x, y, z) is Sculta (x, -z, y))
{
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * (0.1 + 0.8 * i / 16), x = 0.084 * Math.cos(a), z = 0.035 + 0.066 * Math.sin(a);
    const y = -0.004 + 0.008 * Math.abs(Math.cos(a)) ** 2;      // turning up at the corners
    pts.push(`(${f(x)}, ${f(-z)}, ${f(y)})`);
  }
  writeFileSync(new URL('mouth.sculta', dir), `# Zhabok: the smile, a thin dark line round the front of the head\n# (written by art/sculta/frog-gen.mjs)\nunits("m")\nmouth = tube([${pts.join(', ')}], r=0.0022, segs=5)\n  | mat("mouth::2a3a1c")\n`);
}

// ------------------------------------------------------------- the legs
const FU = 0.085, FL = 0.095, HU = 0.14, HL = 0.17;
part('fupper', 'a front upper leg: a thin arm', [{
  v: 'fupper', axis: 'y', n: 14, levels: 12, mat: SKIN, box: [[-0.06, 0.06], [-0.12, 0.05], [-0.06, 0.06]],
  sd: rcone([0, 0.01, 0], [0, -FU, 0], 0.028, 0.018),
}]);
part('flower', 'a front lower leg: a thin forearm', [{
  v: 'flower', axis: 'y', n: 12, levels: 10, mat: SKIN, box: [[-0.05, 0.05], [-0.12, 0.03], [-0.05, 0.05]],
  sd: rcone([0, 0, 0], [0, -FL, 0.004], 0.018, 0.014),
}]);
part('hupper', 'a hind upper leg: a big strong thigh', [{
  v: 'hupper', axis: 'y', n: 18, levels: 16, mat: SKIN, box: [[-0.11, 0.11], [-0.2, 0.08], [-0.11, 0.11]],
  sd: U(0.03, rcone([0, 0, 0], [0, -HU, 0], 0.045, 0.025), ell([0, -0.05, 0.0], [0.048, 0.08, 0.05])),
}]);
part('hlower', 'a hind lower leg: the shin, the long foot down from the heel', [{
  v: 'hlower', axis: 'y', n: 14, levels: 14, mat: SKIN, box: [[-0.06, 0.06], [-0.21, 0.04], [-0.07, 0.05]],
  sd: U(0.014, rcone([0, 0, 0], [0, -0.09, -0.02], 0.025, 0.016), rcone([0, -0.09, -0.02], [0, -HL, 0], 0.016, 0.012)),
}]);
// webbed feet: long thin toes with round pads, the web between them (the sole at y -0.012)
const foot = (s, n) => (x, y, z) => {
  const X = x / s, Y = y / s, Z = z / s, sp = n === 4 ? [-0.75, -0.25, 0.25, 0.75] : [-0.6, 0, 0.6];
  return Math.max(U(0.006,
    ell([0, -0.004, 0.01], [0.02, 0.008, 0.02]),
    ell([0, -0.008, 0.035], [0.032, 0.0035, 0.03]),               // the web
    ...sp.map((t) => rcone([0, -0.007, 0.008], [t * 0.034, -0.008, 0.058 - Math.abs(t) * 0.01], 0.005, 0.004)),
    ...sp.map((t) => ell([t * 0.034, -0.007, 0.058 - Math.abs(t) * 0.01], [0.0065, 0.005, 0.0065])),
  )(X, Y, Z), -0.012 - Y) * s;
};
part('paw', 'a front foot: three long fingers, round pads, webbed', [{
  v: 'paw', axis: 'y', n: 30, levels: 10, mat: SKIN, box: [[-0.06, 0.06], [-0.015, 0.02], [-0.03, 0.08]], sd: foot(0.85, 3),
}]);
part('hpaw', 'a hind foot: four long toes, round pads, a wide web', [{
  v: 'hpaw', axis: 'y', n: 32, levels: 10, mat: SKIN, box: [[-0.07, 0.07], [-0.017, 0.02], [-0.04, 0.1]], sd: foot(1.15, 4),
}]);
console.log('written');
