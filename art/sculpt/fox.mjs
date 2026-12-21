// Rizhko: a red fox. The dog's build in a thicker coat: tufts on the cheeks,
// the chest and the haunches, big black-backed ears, a great brush of a tail.
import { V, clamp, mix, ss, bump, ball, ell, cone, path, curve, U, near, sym, smin, smax, inFrame, toLocal } from './lib.mjs';
import { at, quadFrames, quadBorders, LEGS, limb, lump, earCup, paw, paws, whole, clumps, tailAt } from './beast.mjs';
import { canine } from './pincho.mjs';

export const RIG = {
  scale: 0.86, lookH: 0.88, frameH: 1.02, camScale: 0.54, cat: false, zF: 0.2, jYF: -0.07, zH: 0.22, jYH: -0.02, pawH: 0.03, xF: 0.062, xH: 0.064,
  neck: [0.06, 0.24], neckRest: 0.66, head: [0.17, 1.25], headRest: -0.7, F: [0.16, 0.17], H: [0.18, 0.22], ru: { F: 0.05, H: -0.42 }, rl: { F: -0.05, H: 0.78 },
  ears: [[0.0375, 0.057, -0.014], [-0.1, -0.3, -0.3]], tail: [5, 0.07, 0.062, -0.285], tailRest: 1.75, tailBend: -0.12, tailSway: 0.1,
};
export default async function fox() {
  const F = quadFrames(RIG), O = { headAt: 0.045, tailAt: 0.01, earW: 0.05, RF: 0.045, RH: 0.05 }, B = quadBorders(F, RIG, O);
  const eye = { c: [0.0315, 0.0325, 0.0465], r: 0.0148, yaw: 0.55, pitch: 0.06, up: 0.68, lo: 0.56, slant: 0.2, lid: 0.0028 };
  const hd = canine({ eye, m: 0.97, mw: 0.86, ch: 1.12, sk: 1.05, stop: 0.8, nose: 0.92 });
  // the cheeks' ruff: tufts pointing back and out
  const ruff = sym(U(0.008, ...[[0.05, 0.006, 0.0, 0.077, -0.004, -0.03], [0.049, -0.01, 0.004, 0.073, -0.026, -0.022], [0.042, -0.022, 0.006, 0.058, -0.043, -0.014], [0.05, 0.02, -0.008, 0.07, 0.018, -0.038]].map(([a, b, c, d, e, f]) => path([[a, b, c, 0.014], [(a + d) / 2 + 0.003, (b + e) / 2, (c + f) / 2, 0.0095], [d, e, f, 0.001]], 0.004))));
  const headS = (x, y, z) => { let d = smin(hd.sd(x, y, z), ruff(x, y, z), 0.012); if (z < 0.03 && d < 0.02) d -= clumps((0.05 - z) * 9 + Math.abs(y) * 2, Math.atan2(x, y - 0.02) + Math.PI, { n: 2.2, m: 15, amp: 0.0028, seed: 3 }) * ss(0.035, 0.0, z); return d; };
  const headW = inFrame(F.head, headS), ear = earCup({ h: 0.1, w: 0.0285, d: 0.016, tip: 0.0025, lean: 0.001, inn: 0.003 }), eL = inFrame(F.eaL, ear), eR = inFrame(F.eaR, ear);
  const trunk = U(0.045, ell([0, -0.022, 0.185], [0.083, 0.112, 0.122]), ell([0, -0.05, 0.225], [0.06, 0.095, 0.085]), ell([0, 0.004, 0.04], [0.078, 0.088, 0.155]), ell([0, 0.014, -0.1], [0.071, 0.072, 0.13]), ell([0, 0.018, -0.215], [0.073, 0.074, 0.085]), cone([0, 0.055, 0.19], [0, 0.042, -0.24], 0.036, 0.038));
  const neckB = path(curve([[0, -0.005, 0.185, 0.082], [...at(F.neck, 0, 0.04, 0.004), 0.072], [...at(F.neck, 0, 0.11, 0.0), 0.061], [...at(F.head, 0, 0.01, -0.02), 0.053]], 4), 0.01);
  const chest = U(0.012, ...[[0, 0.02, 0.325, 0, -0.045, 0.365, 0.03], [0.022, -0.02, 0.315, 0.03, -0.085, 0.332, 0.026], [-0.022, -0.02, 0.315, -0.03, -0.085, 0.332, 0.026], [0, -0.055, 0.31, 0, -0.125, 0.315, 0.028], [0.02, -0.08, 0.28, 0.026, -0.148, 0.27, 0.022], [-0.02, -0.08, 0.28, -0.026, -0.148, 0.27, 0.022]].map(([a, b, c, d, e, f, r]) => path([[a, b, c, r], [(a + d) / 2, (b + e) / 2, (c + f) / 2 + 0.006, r * 0.72], [d, e, f, 0.002]], 0.008)));
  const L = [], G = [];
  for (const s of ['L', 'R']) {
    L.push(U(0.018, limb(F, [['uF', -0.004, 0.035, -0.012, 0.044], ['uF', 0.0, -0.05, -0.001, 0.0385], ['uF', 0, -0.125, -0.004, 0.028], ['lF', 0, -0.012, -0.004, 0.0238], ['lF', 0, -0.08, 0.001, 0.0186], ['lF', 0, -0.135, 0.002, 0.0182], ['pF', 0, 0.006, 0.002, 0.0186]], s), lump(F, 'uF', s, [0.004, 0.02, 0.01], [0.032, 0.07, 0.042]), limb(F, [['uF', 0, -0.09, -0.022, 0.02], ['uF', 0, -0.165, -0.036, 0.002]], s)));
    G.push(U(0.02, limb(F, [['uH', -0.012, 0.03, -0.01, 0.054], ['uH', 0.0, -0.06, -0.005, 0.051], ['uH', 0.002, -0.14, 0.004, 0.0355], ['lH', 0, -0.024, -0.004, 0.0272], ['lH', 0, -0.085, -0.018, 0.0192], ['lH', 0, -0.13, -0.0265, 0.0176], ['lH', 0, -0.165, -0.015, 0.0172], ['pH', 0, 0.008, 0.0, 0.0178]], s), lump(F, 'uH', s, [0.002, -0.05, -0.022], [0.035, 0.088, 0.047]), lump(F, 'lH', s, [0, -0.128, -0.033], [0.011, 0.017, 0.0105]), limb(F, [['uH', 0.004, -0.06, -0.045, 0.024], ['uH', 0.002, -0.125, -0.062, 0.002]], s)));
  }
  Object.assign(O, { trunk, leg: { F: L, H: G } });
  const pf = paw({ h: 0.03, w: 0.0275, len: 0.05, toe: 0.0115, wrist: 0.0178 }), ph = paw({ h: 0.03, w: 0.0265, len: 0.05, toe: 0.0112, wrist: 0.017 }), PW = paws(F, pf.sd, ph.sd), CL = paws(F, pf.claws, ph.claws);
  const T = path(curve([[0, 0.035, -0.245, 0.03], [...at(F.t0, 0, -0.01, 0), 0.034], [...at(F.t1, 0, 0, 0), 0.05], [...at(F.t2, 0, 0, 0), 0.066], [...at(F.t3, 0, 0, 0), 0.071], [...at(F.t4, 0, 0, 0), 0.061], [...at(F.t4, 0, -0.06, 0), 0.036], [...at(F.t4, 0, -0.125, 0), 0.003]], 5), 0.008), tuv = tailAt(F, 5, 0.07);
  O.tail = T;
  const nH = V.add(F.head.o, V.mul(F.head.Z, 0.05));
  const all = (x, y, z) => {
    let b = smin(trunk(x, y, z), neckB(x, y, z), 0.04); b = smin(b, chest(x, y, z), 0.016);
    if (b < 0.03) b -= clumps((0.42 - z) * 1.0 + (y < 0 ? -y * 0.5 : 0), Math.atan2(x, y + 0.01) + Math.PI, { n: 13, m: 22, amp: 0.0032, seed: 1, tip: 0.2 });
    let d = smin(b, (x > 0 ? L[0] : L[1])(x, y, z), 0.024); d = smin(d, (x > 0 ? G[0] : G[1])(x, y, z), 0.026);
    let t = T(x, y, z); if (t < 0.03) { const [u, a] = tuv(x, y, z); t -= clumps(u, a + Math.PI, { n: 1.7, m: 15, amp: 0.012, seed: 5, tip: 0.2 }) * ss(-0.2, 0.8, u) * mix(1, 0.4, ss(4.6, 5.6, u)); }
    d = smin(d, t, 0.018); if (y < -0.28) d = smin(d, PW(x, y, z), 0.008);
    if (Math.hypot(x - nH[0], y - nH[1], z - nH[2]) < 0.34) { d = smin(d, headW(x, y, z), 0.018); d = smin(d, x > 0 ? eL(x, y, z) : eR(x, y, z), 0.012); }
    return d;
  };
  const hb = F.head.o, X = [['pFL', 1, 1], ['pFR', -1, 1], ['pHL', 1, -1], ['pHR', -1, -1]];
  return {
    info: { rig: RIG, eye },
    pieces: {
      ...whole({ all, B, tail: 5, head: [-0.13, 0.13, hb[1] - 0.12, hb[1] + 0.26, hb[2] - 0.12, hb[2] + 0.23], body: [-0.14, 0.14, -0.43, 0.28, -0.82, 0.42], hh: 0.0022, bh: 0.0042, ht: 7500, bt: 11500, he: 0.0006, be: 0.0013 }),
      nose: { sd: inFrame(F.head, hd.nose), box: [-0.02, 0.02, hb[1] - 0.03, hb[1] + 0.03, hb[2] + 0.17, hb[2] + 0.225], h: 0.0013, err: 0.0004, tris: 420, first: 'head', reach: 0.02 },
      claws: { sd: CL, box: [-0.11, 0.11, -0.43, -0.34, -0.33, 0.28], h: 0.0019, err: 0.0008, tris: 600, first: 'body', cuts: X.map(([to, sx, sz]) => ({ from: 'body', to, f: (x, y, z) => Math.min(x * sx, z * sz) })), shade: 0.4 },
    },
  };
}
