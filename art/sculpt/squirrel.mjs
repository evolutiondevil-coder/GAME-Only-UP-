// Katerichka: a red squirrel. A small round body, folded hind legs, little
// hands, a big head with tufted ears, and a plume of a tail as big as herself.
import { V, clamp, mix, ss, bump, ball, ell, cone, path, curve, U, near, sym, smin, smax, inFrame } from './lib.mjs';
import { at, quadFrames, quadBorders, LEGS, limb, lump, lidEye, earCup, paw, paws, whole, clumps, tailAt } from './beast.mjs';

export const RIG = {
  scale: 0.95, lookH: 0.55, frameH: 0.86, camScale: 0.48, cat: false, zF: 0.13, jYF: -0.045, zH: 0.13, jYH: -0.01, pawH: 0.021, xF: 0.05, xH: 0.056,
  neck: [0.05, 0.17], neckRest: 0.7, head: [0.09, 1.25], headRest: -0.78, F: [0.07, 0.08], H: [0.11, 0.15], ru: { F: 0.05, H: -0.85 }, rl: { F: -0.05, H: 1.5 },
  ears: [[0.031, 0.058, -0.01], [-0.1, -0.25, -0.22]], tail: [6, 0.06, 0.045, -0.19], tailRest: 3.25, tailBend: -0.36, tailSway: 0.08,
};
export default async function squirrel() {
  const F = quadFrames(RIG), O = { neckAt: 0.02, headAt: 0.03, tailAt: 0.0, earW: 0.042, RF: 0.034, RH: 0.04, neckR: 0.045, headR: 0.03 }, B = quadBorders(F, RIG, O);
  const eye = { c: [0.0355, 0.0265, 0.0345], r: 0.0172, yaw: 0.72, pitch: 0.05, up: 0.8, lo: 0.74, slant: 0.05, lid: 0.0026, w: 1.05 };
  const s1 = [1, -1];
  const skull = U(0.018, ell([0, 0.026, -0.004], [0.051, 0.046, 0.05]), ell([0, 0.008, 0.024], [0.044, 0.034, 0.04]), cone([0, 0.012, 0.045], [0, 0.0045, 0.075], 0.0255, 0.0145), ...s1.map((q) => ell([q * 0.034, -0.002, 0.026], [0.021, 0.0225, 0.027])));
  const pads = sym(ell([0.0085, -0.0055, 0.0745], [0.0125, 0.0092, 0.0125])), chin = ell([0, -0.0185, 0.064], [0.0105, 0.007, 0.011]);
  const nose = U(0.002, ell([0, 0.0045, 0.0862], [0.0072, 0.0048, 0.005]), ell([0, 0.001, 0.0858], [0.003, 0.0034, 0.0036])), nh = sym(ell([0.0038, 0.0035, 0.089], [0.0011, 0.0009, 0.002]));
  const mouth = U(0, path([[0, 0.0, 0.0885, 0.0008], [0, -0.0095, 0.0865, 0.0008]]), sym(path(curve([[0.0002, -0.0098, 0.0865, 0.0009], [0.0068, -0.0142, 0.0815, 0.001], [0.0155, -0.0118, 0.0735, 0.0008]], 4), 0.001)));
  let hd = (x, y, z) => { let d = skull(x, y, z); d = smin(d, pads(x, y, z), 0.005); d = smin(d, chin(x, y, z), 0.005); if (z > 0.055) d = smax(d, -mouth(Math.abs(x), y, z), 0.0013); return d; };
  hd = lidEye(hd, eye);
  const tooth = sym((x, y, z) => { const q = [Math.abs(x - 0.0031) - 0.0021, Math.abs(y + 0.0165) - 0.0058, Math.abs(z - 0.0785 + (y + 0.0165) * 0.16) - 0.0013]; return Math.hypot(...q.map((v) => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - 0.0007; });
  const headW = inFrame(F.head, hd), ear = earCup({ h: 0.062, w: 0.0212, d: 0.012, tip: 0.005, round: 1.2, lean: -0.001, inn: 0.0026 }), eL = inFrame(F.eaL, ear), eR = inFrame(F.eaR, ear);
  const tuft = (s) => U(0.003, ...[[-0.004, 0.103, -0.012], [0.004, 0.112, -0.006], [0.0, 0.1, 0.002], [0.007, 0.096, -0.014], [-0.008, 0.092, -0.004]].map(([a, b, c], i) => limb(F, [['ea', a * 0.35, 0.05, -0.002, 0.0062], ['ea', a * 0.7, 0.076, c * 0.5, 0.0042], ['ea', a, b, c, 0.0005]], s, 0.002)));
  const tL = tuft('L'), tR = tuft('R');
  const trunk = U(0.035, ell([0, -0.004, 0.115], [0.059, 0.075, 0.085]), ell([0, -0.012, 0.03], [0.066, 0.078, 0.1]), ell([0, 0.0, -0.075], [0.069, 0.078, 0.085]), ell([0, 0.012, -0.13], [0.056, 0.06, 0.06]));
  const neckB = path(curve([[0, 0.01, 0.12, 0.058], [...at(F.neck, 0, 0.03, 0.002), 0.0525], [...at(F.head, 0, 0.012, -0.008), 0.05]], 4), 0.01);
  const chest = U(0.008, ...[[0, 0.02, 0.2, 0, -0.03, 0.225, 0.022], [0.016, -0.012, 0.19, 0.02, -0.055, 0.2, 0.018], [-0.016, -0.012, 0.19, -0.02, -0.055, 0.2, 0.018], [0, -0.04, 0.175, 0, -0.082, 0.18, 0.02]].map(([a, b, c, d, e, f, r]) => path([[a, b, c, r], [(a + d) / 2, (b + e) / 2, (c + f) / 2 + 0.004, r * 0.7], [d, e, f, 0.0015]], 0.006)));
  const L = [], G = [];
  for (const s of ['L', 'R']) {
    L.push(U(0.014, limb(F, [['uF', -0.004, 0.025, -0.008, 0.0325], ['uF', 0, -0.025, 0.0, 0.0275], ['uF', 0, -0.06, -0.003, 0.0205], ['lF', 0, -0.012, -0.002, 0.0168], ['lF', 0, -0.045, 0.001, 0.0132], ['lF', 0, -0.068, 0.001, 0.0118], ['pF', 0, 0.004, 0.001, 0.0116]], s)));
    G.push(U(0.018, limb(F, [['uH', -0.012, 0.02, -0.006, 0.05], ['uH', 0.0, -0.035, -0.004, 0.0505], ['uH', 0.002, -0.085, 0.0, 0.036], ['lH', 0, -0.016, -0.006, 0.0255], ['lH', 0, -0.07, -0.012, 0.0158], ['lH', 0, -0.12, -0.012, 0.0122], ['pH', 0, 0.006, -0.004, 0.012]], s), lump(F, 'uH', s, [0.004, -0.03, -0.012], [0.036, 0.062, 0.05])));
  }
  Object.assign(O, { trunk, leg: { F: L, H: G } });
  const hand = paw({ h: 0.021, w: 0.0205, len: 0.041, toe: 0.0068, wrist: 0.0112, back: 0.009, spread: 1.15, gap: 0.0012 }), foot = paw({ h: 0.021, w: 0.0215, len: 0.066, toe: 0.0078, n: 5, wrist: 0.0122, back: 0.017, spread: 1.1, gap: 0.0014 });
  const PW = paws(F, hand.sd, foot.sd), CL = paws(F, hand.claws, foot.claws);
  const T = path(curve([[0, 0.02, -0.155, 0.03], [...at(F.t0, 0, -0.01, 0), 0.036], [...at(F.t1, 0, 0, 0), 0.052], [...at(F.t2, 0, 0, 0), 0.066], [...at(F.t3, 0, 0, 0), 0.074], [...at(F.t4, 0, 0, 0), 0.077], [...at(F.t5, 0, 0, 0), 0.07], [...at(F.t5, 0, -0.06, 0), 0.046], [...at(F.t5, 0, -0.112, 0.006), 0.006]], 5), 0.008), tuv = tailAt(F, 6, 0.06);
  O.tail = T;
  const nH = V.add(F.head.o, V.mul(F.head.Z, 0.02));
  const all = (x, y, z) => {
    let b = smin(trunk(x, y, z), neckB(x, y, z), 0.03); b = smin(b, chest(x, y, z), 0.012);
    if (b < 0.03) b -= clumps((0.3 - z) + (y < 0 ? -y * 0.4 : 0), Math.atan2(x, y + 0.01) + Math.PI, { n: 18, m: 22, amp: 0.0019, seed: 2, tip: 0.2 });
    let d = smin(b, (x > 0 ? L[0] : L[1])(x, y, z), 0.018); d = smin(d, (x > 0 ? G[0] : G[1])(x, y, z), 0.02);
    let t = T(x, y, z); if (t < 0.035) { const [u, a] = tuv(x, y, z); t -= clumps(u, a + Math.PI, { n: 1.25, m: 21, amp: 0.0115, seed: 9, tip: 0.15 }) * ss(-0.1, 0.9, u) * mix(1, 0.45, ss(5.4, 6.6, u)); }
    d = smin(d, t, 0.014); if (y < -0.12) d = smin(d, PW(x, y, z), 0.006);
    if (Math.hypot(x - nH[0], y - nH[1], z - nH[2]) < 0.27) { d = smin(d, headW(x, y, z), 0.016); d = smin(d, x > 0 ? eL(x, y, z) : eR(x, y, z), 0.009); d = smin(d, x > 0 ? tL(x, y, z) : tR(x, y, z), 0.004); }
    return d;
  };
  const hb = F.head.o, X = [['pFL', 1, 1], ['pFR', -1, 1], ['pHL', 1, -1], ['pHR', -1, -1]], gy = F.pFL.o[1];
  return {
    info: { rig: RIG, eye },
    pieces: {
      ...whole({ all, B, tail: 6, head: [-0.11, 0.11, hb[1] - 0.08, hb[1] + 0.25, hb[2] - 0.1, hb[2] + 0.14], body: [-0.13, 0.13, gy - 0.04, 0.52, -0.62, 0.26], hh: 0.002, bh: 0.0034, ht: 7000, bt: 11000, he: 0.0006, be: 0.0011 }),
      nose: { sd: inFrame(F.head, (x, y, z) => smax(nose(x, y, z), -nh(Math.abs(x), y, z), 0.0007)), box: [-0.013, 0.013, hb[1] - 0.02, hb[1] + 0.02, hb[2] + 0.095, hb[2] + 0.125], h: 0.0009, err: 0.0004, tris: 300, first: 'head', reach: 0.02 },
      teeth: { sd: inFrame(F.head, tooth), box: [-0.012, 0.012, hb[1] - 0.045, hb[1] + 0.005, hb[2] + 0.08, hb[2] + 0.11], h: 0.0009, err: 0.0004, tris: 160, first: 'head', shade: 0.5 },
      claws: { sd: CL, box: [-0.11, 0.11, gy - 0.03, gy + 0.03, -0.2, 0.22], h: 0.0014, err: 0.0006, tris: 700, first: 'body', cuts: X.map(([to, sx, sz]) => ({ from: 'body', to, f: (x, y, z) => Math.min(x * sx, (z - 0.03) * sz) })), shade: 0.4 },
    },
  };
}
