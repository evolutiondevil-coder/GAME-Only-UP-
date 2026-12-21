// Panther: a sleek black cat. A long supple body, round haunches, a round
// head with a short muzzle, huge eyes and tall ears; a long tail.
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, grow, near, sym, smin, smax, inFrame } from './lib.mjs';
import { at, quadFrames, quadBorders, LEGS, limb, lump, lidEye, earCup, paw, paws, whole, cutsOf, joinOf } from './beast.mjs';

export const RIG = {
  scale: 0.9, lookH: 0.74, frameH: 0.9, camScale: 0.52, cat: true, zF: 0.2, jYF: -0.05, zH: 0.22, jYH: -0.02, pawH: 0.028, xF: 0.056, xH: 0.06,
  neck: [0.04, 0.24], neckRest: 0.85, head: [0.13, 1.4], headRest: -0.85, F: [0.14, 0.14], H: [0.165, 0.175], ru: { F: 0.05, H: -0.5 }, rl: { F: -0.05, H: 0.95 },
  ears: [[0.034, 0.056, -0.008], [-0.1, -0.3, -0.36]], tail: [9, 0.062, 0.055, -0.275], tailRest: 2.35,
};
export default async function panther() {
  const F = quadFrames(RIG), O = { neckAt: 0.02, headAt: 0.036, tailAt: 0.008, earAt: 0.012, earW: 0.05 }, B = quadBorders(F, RIG, O);
  const eye = { c: [0.0315, 0.0215, 0.0405], r: 0.0212, yaw: 0.36, pitch: 0.05, up: 0.74, lo: 0.66, slant: 0.17, lid: 0.0028, w: 1.08, k: 0.01 };
  const s1 = [1, -1];
  const skull = U(0.02, ell([0, 0.024, -0.002], [0.061, 0.05, 0.056]), ell([0, 0.003, 0.02], [0.056, 0.036, 0.042]), cone([0, 0.008, 0.045], [0, -0.004, 0.066], 0.02, 0.0135), ...s1.map((q) => ell([q * 0.043, -0.002, 0.014], [0.021, 0.027, 0.032])));
  const pads = sym(ell([0.0125, -0.0135, 0.0645], [0.0155, 0.0118, 0.0145])), chin = ell([0, -0.0265, 0.056], [0.0125, 0.009, 0.0125]), bridge = cone([0, 0.02, 0.054], [0, 0.0015, 0.0745], 0.0095, 0.0068);
  const nose = U(0.0025, ell([0, -0.0015, 0.0785], [0.0078, 0.0046, 0.0052]), ell([0, -0.0055, 0.0785], [0.0036, 0.0038, 0.0042])), nh = sym(ell([0.0046, -0.0022, 0.0822], [0.0017, 0.0014, 0.0028]));
  const mouth = U(0, path([[0, -0.0075, 0.082, 0.0009], [0, -0.0175, 0.0785, 0.0009]]), sym(path(curve([[0.0002, -0.0178, 0.0785, 0.001], [0.0085, -0.0232, 0.073, 0.0011], [0.0185, -0.0208, 0.0665, 0.001], [0.0265, -0.0145, 0.06, 0.0008]], 4), 0.001)));
  let hd = (x, y, z) => { let d = skull(x, y, z); d = smin(d, bridge(x, y, z), 0.014); d = smin(d, pads(x, y, z), 0.0045); d = smin(d, chin(x, y, z), 0.005); if (z > 0.045) d = smax(d, -mouth(Math.abs(x), y, z), 0.0015); return d; };
  hd = lidEye(hd, eye);
  const headW = inFrame(F.head, hd), ear = earCup({ h: 0.082, w: 0.0285, d: 0.015, tip: 0.004, lean: 0.002, inn: 0.003 }), eL = inFrame(F.eaL, ear), eR = inFrame(F.eaR, ear);
  const trunk = U(0.045, ell([0, -0.008, 0.175], [0.067, 0.086, 0.115]), ell([0, -0.03, 0.215], [0.046, 0.066, 0.075]), ell([0, 0.004, 0.03], [0.061, 0.068, 0.155]), ell([0, 0.012, -0.11], [0.056, 0.055, 0.12]), ell([0, 0.014, -0.215], [0.062, 0.062, 0.075]),
    cone([0, 0.042, 0.19], [0, 0.03, -0.22], 0.033, 0.036));
  const neckB = path(curve([[0, 0.0, 0.18, 0.062], [...at(F.neck, 0, 0.03, 0.0), 0.0555], [...at(F.neck, 0, 0.08, -0.002), 0.0505], [...at(F.head, 0, 0.012, -0.012), 0.05]], 4), 0.01);
  const L = [], G = [];
  for (const s of ['L', 'R']) {
    L.push(U(0.018, limb(F, [['uF', -0.004, 0.03, -0.012, 0.036], ['uF', 0.0, -0.05, -0.002, 0.0325], ['uF', 0, -0.115, -0.004, 0.0265], ['lF', 0, -0.01, -0.003, 0.0235], ['lF', 0, -0.07, 0.001, 0.0198], ['lF', 0, -0.115, 0.001, 0.0192], ['pF', 0, 0.004, 0.002, 0.0195]], s), lump(F, 'uF', s, [0.004, 0.02, 0.006], [0.028, 0.06, 0.036])));
    G.push(U(0.02, limb(F, [['uH', -0.014, 0.03, -0.01, 0.047], ['uH', -0.002, -0.055, -0.004, 0.0455], ['uH', 0.0, -0.13, 0.004, 0.0325], ['lH', 0, -0.022, -0.003, 0.0265], ['lH', 0, -0.07, -0.014, 0.0205], ['lH', 0, -0.112, -0.021, 0.0186], ['lH', 0, -0.138, -0.012, 0.0182], ['pH', 0, 0.006, 0.0, 0.0186]], s), lump(F, 'uH', s, [0.0, -0.05, -0.016], [0.032, 0.08, 0.045]), lump(F, 'lH', s, [0, -0.108, -0.026], [0.011, 0.015, 0.0105])));
  }
  Object.assign(O, { trunk, leg: { F: L, H: G } });
  const pf = paw({ h: 0.028, w: 0.0275, len: 0.0465, toe: 0.0122, wrist: 0.0188, back: 0.015 }), ph = paw({ h: 0.028, w: 0.0265, len: 0.049, toe: 0.0118, wrist: 0.0182, back: 0.016 }), PW = paws(F, pf.sd, ph.sd);
  const tr = [0.0245, 0.021, 0.0195, 0.0188, 0.0182, 0.0178, 0.0172, 0.016, 0.0142];
  const T = path(curve([[0, 0.035, -0.235, 0.034], ...tr.map((r, i) => [...at(F['t' + i], 0, 0, 0), r]), [...at(F.t8, 0, -0.04, 0), 0.0105], [...at(F.t8, 0, -0.056, 0), 0.006]], 3), 0.003);
  O.tail = T;
  const nH = V.add(F.head.o, V.mul(F.head.Z, 0.02));
  const all = (x, y, z) => {
    let d = smin(trunk(x, y, z), neckB(x, y, z), 0.035); d = smin(d, (x > 0 ? L[0] : L[1])(x, y, z), 0.024); d = smin(d, (x > 0 ? G[0] : G[1])(x, y, z), 0.026); d = smin(d, T(x, y, z), 0.014); if (y < -0.24) d = smin(d, PW(x, y, z), 0.008);
    if (Math.hypot(x - nH[0], y - nH[1], z - nH[2]) < 0.3) { d = smin(d, headW(x, y, z), 0.024); d = smin(d, x > 0 ? eL(x, y, z) : eR(x, y, z), 0.01); }
    return d;
  };
  // the collar: a dark band with raised edges and a round medallion
  const band = (x, y, z) => { const w = at(F.neck, x, y, z), d = all(...w), k = Math.abs(y - 0.046 - 0.12 * z), e = Math.abs(k - 0.0135); return smax(smin(smax(d - 0.0052, k - 0.0145, 0.002), Math.hypot(e, d - 0.0052) - 0.0018, 0.001), -(d + 0.0015), 0.001); };
  const mO = [0, 0.0385, 0.0655], medal = (x, y, z) => { const r = Math.hypot(x, y - mO[1]), q = z - mO[2] + 0.1 * (y - mO[1]); return smax(r - 0.0195, Math.abs(q) - 0.004, 0.0015); };
  const collar = inFrame(F.neck, (x, y, z) => Math.min(band(x, y, z), medal(x, y, z)));
  const wh = []; for (const q of s1) for (let k = 0; k < 4; k++) { const a = 0.24 - 0.17 * k, l = 0.062 - 0.006 * Math.abs(k - 1); wh.push(path([[q * 0.0175, -0.0105 - k * 0.0032, 0.0755 - 0.002 * k, 0.00085], [q * (0.0175 + l * 0.55), -0.0105 - k * 0.0032 + a * l * 0.62, 0.0755 + 0.006, 0.0007], [q * (0.0175 + l), -0.0105 - k * 0.0032 + a * l * 0.85, 0.0755 - 0.006, 0.0003]])); }
  const hb = F.head.o, noseSd = (x, y, z) => smax(nose(x, y, z), -nh(Math.abs(x), y, z), 0.0008);
  return {
    info: { rig: RIG, eye },
    pieces: {
      ...whole({ all, B, tail: 9, head: [-0.14, 0.14, hb[1] - 0.1, hb[1] + 0.24, hb[2] - 0.12, hb[2] + 0.14], body: [-0.13, 0.13, -0.35, 0.5, -0.86, 0.42], hh: 0.0021, bh: 0.0042, ht: 6000, bt: 9500 }),
      nose: { sd: inFrame(F.head, noseSd), box: [-0.015, 0.015, hb[1] - 0.03, hb[1] + 0.02, hb[2] + 0.095, hb[2] + 0.125], h: 0.0011, err: 0.0004, tris: 360, first: 'head', reach: 0.02 },
      whiskers: { sd: inFrame(F.head, U(0, ...wh)), box: [-0.13, 0.13, hb[1] - 0.06, hb[1] + 0.04, hb[2] + 0.08, hb[2] + 0.13], h: 0.0011, err: 0.0006, tris: 500, first: 'head', shade: 0 },
      collar: { sd: collar, box: [-0.08, 0.08, 0.0, 0.16, 0.21, 0.36], h: 0.0021, err: 0.0006, tris: 1800, first: 'neck', whole: (x, y, z) => Math.min(all(x, y, z), collar(x, y, z)), reach: 0.03 },
    },
  };
}
