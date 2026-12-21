// Pincho: a miniature pinscher. A deep chest and a tucked-up loin, fine
// straight legs, a wedge of a head with tall cropped ears; a sleek short coat.
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, grow, near, sym, smin, smax, inFrame, toLocal } from './lib.mjs';
import { at, quadFrames, quadBorders, legsOf, LEGS, limb, lump, lidEye, earCup, paw, paws, cutsOf, joinOf } from './beast.mjs';

export const RIG = {
  scale: 0.86, lookH: 0.9, frameH: 1.05, camScale: 0.54, cat: false, zF: 0.2, jYF: -0.07, zH: 0.22, jYH: -0.02, pawH: 0.03, xF: 0.066, xH: 0.066,
  neck: [0.06, 0.24], neckRest: 0.62, head: [0.17, 1.28], headRest: -0.68, F: [0.2, 0.22], H: [0.22, 0.28], ru: { F: 0.05, H: -0.42 }, rl: { F: -0.05, H: 0.78 },
  ears: [[0.034, 0.066, -0.018], [-0.1, -0.35, -0.2]], tail: [3, 0.05, 0.088, -0.285], tailRest: 2.55,
};
/** a dog's or a fox's head: m muzzle length, mw its width, sk the skull, ch the cheeks */
export function canine({ m = 1, mw = 1, sk = 1, ch = 1, stop = 1, eye, nose = 1, lip = 1 }) {
  const L = 0.166 * m, s = [1, -1];
  const base = U(0.02,
    ell([0, 0.032, -0.012], [0.052 * sk, 0.043, 0.056]), ell([0, 0.018, 0.02], [0.047 * sk, 0.04, 0.048]),
    ...s.map((q) => ell([q * 0.033 * ch, 0.006, 0.012], [0.024, 0.029, 0.036])),
    cone([0, 0.017, 0.04], [0, 0.0055, L - 0.03], 0.0275 * mw, 0.0148 * mw), cone([0, -0.008, 0.035], [0, -0.0085, L - 0.028], 0.0265 * mw, 0.0155 * mw));
  const flews = U(0.006, ...s.map((q) => path([[q * 0.017 * mw, -0.006, 0.066, 0.0165 * mw], [q * 0.012 * mw, -0.007, L - 0.052, 0.0138 * mw], [q * 0.0072 * mw, -0.0068, L - 0.02, 0.0108 * mw]], 0.006)));
  const jaw = U(0.01, path([[0, -0.021, 0.03, 0.017 * mw], [0, -0.0248, 0.08, 0.0122 * mw], [0, -0.0232, L - 0.034, 0.0088 * mw]], 0.006));
  const brow = sym(ell([0.024, 0.0525, 0.034], [0.0135, 0.0085, 0.014])), fur = path([[0, 0.066, 0.02, 0.0045], [0, 0.052, 0.045, 0.005]], 0.001);
  const nz = L + 0.002, nb = U(0.0035, ell([0, 0.0035, nz - 0.0045], [0.0118 * nose, 0.0088 * nose, 0.0098]), ell([0, -0.0035, nz - 0.0055], [0.0062, 0.0062, 0.0075])), nh = sym(ell([0.0058 * nose, 0.0032, nz + 0.0035], [0.0026, 0.0024, 0.0045])), slit = sym(path([[0.0068 * nose, 0.0028, nz + 0.002, 0.0013], [0.0108 * nose, 0.0005, nz - 0.003, 0.0012]]));
  const mouth = sym(path(curve([[0.0006, -0.0168, L - 0.004, 0.0013], [0.0082 * mw, -0.0178, L - 0.018, 0.0014], [0.0175 * mw, -0.0165, L - 0.055, 0.0015], [0.0262 * mw, -0.0115, 0.068, 0.0016], [0.0315 * mw, -0.0025, 0.052, 0.0012]], 4), 0.001)), phil = path([[0, -0.0065, nz, 0.0009], [0, -0.0165, L - 0.002, 0.0009]]);
  let d0 = (x, y, z) => { let d = base(x, y, z); d = smin(d, flews(x, y, z), 0.006 * lip); d = smin(d, jaw(x, y, z), 0.0055); d = smin(d, brow(x, y, z), 0.012 * stop); d = smax(d, -fur(x, y, z), 0.012); if (z > 0.03) { d = smax(d, -mouth(Math.abs(x), y, z), 0.0016); d = smax(d, -phil(x, y, z), 0.0012); } return d; };
  if (eye) d0 = lidEye(d0, eye);
  const noseSd = (x, y, z) => smax(smax(nb(x, y, z), -nh(Math.abs(x), y, z), 0.0012), -slit(Math.abs(x), y, z), 0.0008);
  return { sd: d0, nose: noseSd, L };
}
export default async function pincho() {
  const F = quadFrames(RIG), O = { headAt: 0.04, tailAt: 0.008 }, B = quadBorders(F, RIG, O);
  const eye = { c: [0.0315, 0.0345, 0.0465], r: 0.0148, yaw: 0.52, pitch: 0.06, up: 0.62, lo: 0.56, slant: 0.1, lid: 0.0028 };
  const hd = canine({ eye, m: 1, mw: 0.95 });
  const ear = earCup({ h: 0.107, w: 0.0255, d: 0.0135, tip: 0.0035, lean: -0.004 });
  const S = F.head.s, headW = inFrame(F.head, hd.sd), eL = inFrame(F.eaL, ear), eR = inFrame(F.eaR, ear);
  const s2 = ['L', 'R'];
  const trunk = U(0.045,
    ell([0, -0.02, 0.185], [0.081, 0.121, 0.125]), ell([0, -0.055, 0.21], [0.056, 0.092, 0.095]), ell([0, 0.022, 0.05], [0.073, 0.088, 0.15]), ell([0, 0.034, -0.09], [0.062, 0.062, 0.13]), ell([0, 0.032, -0.215], [0.069, 0.07, 0.085]),
    cone([0, 0.066, 0.2], [0, 0.052, -0.24], 0.034, 0.036), ell([0, -0.035, 0.29], [0.026, 0.052, 0.03]));
  const neckB = path(curve([[0, 0.012, 0.18, 0.076], [...at(F.neck, 0, 0.045, 0.0), 0.0605], [...at(F.neck, 0, 0.12, -0.004), 0.0525], [...at(F.head, 0, 0.012, -0.022), 0.05]], 4), 0.01);
  const L = [], G = [];
  for (const s of s2) {
    L.push(U(0.018, limb(F, [['uF', -0.004, 0.035, -0.012, 0.043], ['uF', 0.002, -0.06, 0.0, 0.0385], ['uF', 0.001, -0.15, -0.004, 0.0285], ['lF', 0, -0.012, -0.004, 0.0225], ['lF', 0, -0.1, 0.001, 0.0172], ['lF', 0, -0.165, 0.002, 0.0168], ['pF', 0, 0.006, 0.002, 0.0172]], s), lump(F, 'uF', s, [0.004, 0.02, 0.012], [0.032, 0.075, 0.042]), lump(F, 'uF', s, [0.0, -0.085, -0.02], [0.022, 0.06, 0.024]), lump(F, 'lF', s, [0, -0.04, -0.002], [0.0195, 0.05, 0.0205])));
    G.push(U(0.02, limb(F, [['uH', -0.012, 0.03, -0.01, 0.052], ['uH', 0.0, -0.075, -0.006, 0.0485], ['uH', 0.002, -0.175, 0.004, 0.0335], ['lH', 0, -0.03, -0.004, 0.0255], ['lH', 0, -0.11, -0.021, 0.0175], ['lH', 0, -0.165, -0.0285, 0.0168], ['lH', 0, -0.205, -0.017, 0.0162], ['pH', 0, 0.01, 0.0, 0.0165]], s), lump(F, 'uH', s, [0.002, -0.06, -0.026], [0.032, 0.1, 0.045]), lump(F, 'lH', s, [0, -0.055, -0.0125], [0.019, 0.06, 0.02]), lump(F, 'lH', s, [0, -0.163, -0.036], [0.0105, 0.018, 0.0105])));
  }
  Object.assign(O, { trunk, leg: { F: L, H: G } });
  const pf = paw({ h: 0.03, w: 0.0265, len: 0.05, toe: 0.0108, wrist: 0.0165 }), ph = paw({ h: 0.03, w: 0.0255, len: 0.049, toe: 0.0105, wrist: 0.0158 }), PW = paws(F, pf.sd, ph.sd), CL = paws(F, pf.claws, ph.claws);
  const T = path(curve([[0, 0.055, -0.255, 0.028], [...at(F.t0, 0, 0, 0), 0.0195], [...at(F.t1, 0, 0, 0), 0.0155], [...at(F.t2, 0, 0, 0), 0.012], [...at(F.t2, 0, -0.05, 0), 0.0062]], 4), 0.004);
  O.tail = T;
  const bodyS = (x, y, z) => { let d = smin(trunk(x, y, z), neckB(x, y, z), 0.04); d = smin(d, (x > 0 ? L[0] : L[1])(x, y, z), 0.026); d = smin(d, (x > 0 ? G[0] : G[1])(x, y, z), 0.028); d = smin(d, T(x, y, z), 0.018); if (y < -0.35) d = smin(d, PW(x, y, z), 0.008); return d; };
  const nearH = V.add(F.head.o, V.mul(F.head.Z, 0.05));
  const all = (x, y, z) => { let d = bodyS(x, y, z); if (Math.hypot(x - nearH[0], y - nearH[1], z - nearH[2]) < 0.34) { d = smin(d, headW(x, y, z), 0.022); d = smin(d, x > 0 ? eL(x, y, z) : eR(x, y, z), 0.012); } return d; };
  // the collar: a band with its stitches, a ring and a tag
  const cf = { ...F.neck }, colR = (x, y, z) => { const q = Math.hypot(x, z - 0.001), k = Math.abs(y - 0.075 - 0.1 * z); return smax(smax(bodyS(...at(cf, x, y, z)) - 0.0062, k - 0.0135, 0.003), -(bodyS(...at(cf, x, y, z)) + 0.002), 0.001) + 0 * q; };
  const tagO = [0, 0.05, 0.0745], tag = U(0.001, (x, y, z) => smax(Math.hypot(x, y - tagO[1] + 0.012) - 0.0145, Math.abs(z - tagO[2] - 0.0015) - 0.0021, 0.001), ring([0, tagO[1] + 0.006, tagO[2]], [1, 0, 0], 0.0062, 0.0015));
  const collar = inFrame(cf, (x, y, z) => Math.min(colR(x, y, z), tag(x, y, z)));
  const inHead = (x, y, z) => -(B[1].d(x, y, z) + 0.004), legs = cutsOf(B, LEGS), J = joinOf(B), hb = F.head.o;
  return {
    info: { rig: RIG, eye },
    pieces: {
      head: { sd: (x, y, z) => Math.max(all(x, y, z), inHead(x, y, z)), under: all, box: [-0.13, 0.13, hb[1] - 0.1, hb[1] + 0.28, hb[2] - 0.12, hb[2] + 0.23], h: 0.0021, err: 0.0005, tris: 7000, first: 'head', cuts: cutsOf(B, ['eaL', 'eaR']), join: J, whole: all, reach: 0.05 },
      nose: { sd: inFrame(F.head, hd.nose), box: [-0.02, 0.02, hb[1] - 0.03, hb[1] + 0.03, hb[2] + 0.18, hb[2] + 0.235], h: 0.0013, err: 0.0004, tris: 500, first: 'head', reach: 0.02 },
      body: { sd: (x, y, z) => Math.max(all(x, y, z), B[1].d(x, y, z) - 0.004), under: all, box: [-0.14, 0.14, -0.53, 0.3, -0.42, 0.4], h: 0.0043, err: 0.0011, tris: 9500, first: 'body', cuts: [...cutsOf(B, ['neck']), ...legs, ...cutsOf(B, ['t0', 't1', 't2'])], join: J, whole: all },
      claws: { sd: CL, box: [-0.11, 0.11, -0.53, -0.44, -0.33, 0.28], h: 0.0019, err: 0.0008, tris: 700, first: 'body', cuts: [['pFL', (x, y, z) => Math.min(x, z)], ['pFR', (x, y, z) => Math.min(-x, z)], ['pHL', (x, y, z) => Math.min(x, -z)], ['pHR', (x, y, z) => Math.min(-x, -z)]].map(([to, f]) => ({ from: 'body', to, f })), shade: 0.4 },
      collar: { sd: collar, box: [-0.09, 0.09, 0.05, 0.22, 0.2, 0.38], h: 0.0026, err: 0.0008, tris: 1400, first: 'neck', whole: (x, y, z) => Math.min(all(x, y, z), collar(x, y, z)), reach: 0.04 },
    },
  };
}
