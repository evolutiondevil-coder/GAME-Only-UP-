// Zhabok: a frog. A wide flat head with the eyes on top, a smile from ear to
// ear, a pale throat, thin arms, big folded hind legs and webbed feet.
import { V, clamp, mix, ss, bump, ball, ell, cone, path, curve, U, near, sym, smin, smax, inFrame, noise } from './lib.mjs';
import { at, quadFrames, quadBorders, LEGS, limb, lump, lidEye, paws, whole } from './beast.mjs';

export const RIG = {
  scale: 0.95, lookH: 0.55, frameH: 0.86, camScale: 0.48, cat: false, calm: true, zF: 0.11, jYF: -0.04, zH: 0.1, jYH: 0, pawH: 0.012, xF: 0.066, xH: 0.072,
  neck: [0.035, 0.14], neckRest: 1.1, head: [0.03, 1.1], headRest: -1.1, F: [0.085, 0.095], H: [0.14, 0.17], ru: { F: 0.15, H: -1.0 }, rl: { F: -0.1, H: 1.9 }, splay: 0.22, toe: 0.3, tailRest: 0,
};
export default async function frog() {
  const F = quadFrames(RIG), O = { neckAt: 0.0, neckR: 0.03, headAt: 0.018, headR: 0.03, hy: 0.25, hz: 0.97, RF: 0.03, RH: 0.04, pawR: 0.016, pawAt: 0.002 }, B = quadBorders(F, RIG, O);
  const eye = { c: [0.0475, 0.058, 0.012], r: 0.0245, yaw: 0.62, pitch: 0.12, up: 0.78, lo: 0.74, slant: 0, lid: 0.0036, k: 0.016, w: 1.05, crease: 0.001 };
  const s1 = [1, -1];
  const head0 = U(0.03, ell([0, 0.012, 0.0], [0.088, 0.05, 0.066]), ell([0, 0.006, 0.052], [0.068, 0.036, 0.05]), ell([0, -0.012, 0.0], [0.084, 0.032, 0.06]));
  const mouth = sym(path(curve([[0, -0.0045, 0.104, 0.0019], [0.03, -0.0075, 0.0975, 0.002], [0.0585, -0.007, 0.07, 0.0021], [0.079, 0.0, 0.032, 0.0021], [0.0875, 0.0125, 0.008, 0.0015]], 5), 0.001)), corner = sym(ell([0.0885, 0.0135, 0.002], [0.0075, 0.0085, 0.009]));
  const nos = sym(ell([0.0135, 0.026, 0.093], [0.0026, 0.0022, 0.005])), rim = sym(ell([0.0135, 0.0245, 0.09], [0.0062, 0.0046, 0.0075])), drum = sym((x, y, z) => Math.hypot(Math.hypot(y - 0.021, z + 0.026) - 0.0125, x - 0.081) - 0.0016), throat = ell([0, -0.026, 0.03], [0.062, 0.027, 0.055]);
  let hd = (x, y, z) => { let d = smin(head0(x, y, z), throat(x, y, z), 0.016); d = smin(d, corner(x, y, z), 0.01); d = smin(d, rim(x, y, z), 0.008); d = smin(d, drum(x, y, z), 0.004); d = smax(d, -mouth(Math.abs(x), y, z), 0.0035); d = smax(d, -nos(x, y, z), 0.002); return d; };
  hd = lidEye(hd, eye);
  const wart = (x, y, z) => { let d = 0; const c = 0.021, i = Math.round(x / c), j = Math.round(y / c), k = Math.round(z / c); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) { const h = (n) => Math.abs(Math.sin((i + a) * 127.1 + (j + b) * 311.7 + (k + e) * 74.7 + n) * 43758.5) % 1; if (h(3) < 0.45) continue; const r = 0.0035 + 0.0045 * h(4), q = Math.hypot(x - (i + a + (h(0) - 0.5) * 0.8) * c, y - (j + b + (h(1) - 0.5) * 0.8) * c, z - (k + e + (h(2) - 0.5) * 0.8) * c); if (q < r) d = Math.max(d, 0.0022 * (1 - (q / r) ** 2)); } return d; };
  const headW = inFrame(F.head, hd);
  const trunk = U(0.045, ell([0, 0.006, 0.085], [0.08, 0.062, 0.075]), ell([0, -0.004, 0.02], [0.088, 0.068, 0.09]), ell([0, 0.006, -0.06], [0.074, 0.058, 0.08]), ell([0, 0.004, -0.115], [0.042, 0.038, 0.045])), hump = cone([0, 0.052, -0.02], [0, 0.036, -0.12], 0.024, 0.02), ridge = sym(path(curve([[0.05, 0.06, 0.1, 0.004], [0.056, 0.062, 0.03, 0.0045], [0.045, 0.053, -0.05, 0.004], [0.022, 0.04, -0.125, 0.002]], 5), 0.002));
  const L = [], G = [];
  for (const s of ['L', 'R']) {
    L.push(U(0.012, limb(F, [['uF', -0.012, 0.02, -0.006, 0.029], ['uF', 0.004, -0.03, 0.0, 0.0215], ['uF', 0.004, -0.07, -0.002, 0.0168], ['lF', 0.002, -0.014, 0.0, 0.0165], ['lF', 0, -0.045, 0.001, 0.0162], ['lF', 0, -0.082, 0.0, 0.0108], ['pF', 0, 0.004, 0.0, 0.0102]], s)));
    G.push(U(0.014, limb(F, [['uH', -0.012, 0.014, 0.0, 0.041], ['uH', 0.0, -0.045, 0.004, 0.0435], ['uH', 0.0, -0.105, 0.002, 0.031], ['uH', 0.0, -0.138, -0.002, 0.0215], ['lH', 0, -0.045, -0.006, 0.0255], ['lH', 0, -0.1, -0.002, 0.0205], ['lH', 0, -0.15, 0.0, 0.0125], ['pH', 0, 0.004, -0.002, 0.0118]], s)));
  }
  Object.assign(O, { trunk, leg: { F: L, H: G } });
  // hands with four long fingers, feet with five toes and the skin between them
  const digits = (A, len, r, tip) => A.map(([a, l]) => [Math.sin(a) * len * l, Math.cos(a) * len * l, a, r, tip]);
  const footSd = (D, web, wr) => {
    const palm = U(0.006, ell([0, -0.0045, 0.006], [0.014, 0.0085, 0.015]), ball([0, 0.004, 0], wr));
    const T = D.map(([x, z, , r, tip]) => path(curve([[x * 0.12, -0.005, z * 0.12 + 0.002, r * 1.25], [x * 0.55, -0.0035, z * 0.55, r], [x * 0.94, -0.0075, z * 0.94, r * 0.9], [x, -0.0078, z, tip]], 3), 0.0015));
    const an = D.map((d) => d[2]), rl = D.map((d) => Math.hypot(d[0], d[1]));
    const skin = (x, y, z) => { const a = Math.atan2(x, z), r = Math.hypot(x, z); let R = 0; for (let i = 0; i + 1 < an.length; i++) if (a >= an[i] && a <= an[i + 1]) { const t = (a - an[i]) / (an[i + 1] - an[i]); R = (mix(rl[i], rl[i + 1], t) - Math.sin(Math.PI * t) * rl[i] * 0.24) * web; } return smax(Math.abs(y + 0.0078) - 0.0013, R ? (r - R) * 0.8 : 0.012 + r * 0.2, 0.001); };
    return (x, y, z) => { let d = palm(x, y, z); for (const t of T) d = smin(d, t(x, y, z), 0.003); if (web) d = smin(d, skin(x, y, z), 0.003); return smax(d, -0.012 - y, 0.002); };
  };
  const hand = footSd(digits([[-0.85, 0.78], [-0.25, 1], [0.35, 1.02], [0.95, 0.82]], 0.052, 0.0046, 0.0066), 0, 0.0102), foot = footSd(digits([[-0.72, 0.62], [-0.38, 0.82], [-0.04, 1], [0.3, 1.02], [0.64, 0.84]], 0.098, 0.0052, 0.0072), 0.93, 0.0118);
  const PW = paws(F, hand, foot);
  const nH = V.add(F.head.o, V.mul(F.head.Z, 0.02));
  const all = (x, y, z) => {
    let d = smin(trunk(x, y, z), hump(x, y, z), 0.03); d = smin(d, ridge(x, y, z), 0.008); d = smin(d, (x > 0 ? L[0] : L[1])(x, y, z), 0.02); d = smin(d, (x > 0 ? G[0] : G[1])(x, y, z), 0.014);
    if (y < -0.13) d = smin(d, PW(x, y, z), 0.006);
    if (Math.hypot(x - nH[0], y - nH[1], z - nH[2]) < 0.26) d = smin(d, headW(x, y, z), 0.026);
    if (d < 0.006 && y > -0.02) d -= wart(x, y, z) * ss(-0.02, 0.01, y) * ss(F.head.o[2] + 0.02, F.head.o[2] - 0.02, z);
    return d;
  };
  const hb = F.head.o, gy = F.pFL.o[1], W = whole({ all, B, tail: 0, ears: false, head: [-0.13, 0.13, hb[1] - 0.09, hb[1] + 0.12, hb[2] - 0.12, hb[2] + 0.14], body: [-0.18, 0.18, gy - 0.03, 0.16, -0.24, 0.26], hh: 0.0021, bh: 0.0032, ht: 6500, bt: 12000, he: 0.0006, be: 0.0009 });
  return { info: { rig: RIG, eye }, pieces: W };
}
