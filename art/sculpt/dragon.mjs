// Drakoncho: a little dragon. A round puppy of a lizard: scales laid like
// tiles, belly plates, a row of spikes from the crown to the tail, ivory horns,
// fins for ears, small ribbed wings and a spade at the tail's end.
import { V, clamp, mix, ss, bump, ball, ell, cone, path, curve, U, near, sym, smin, smax, inFrame, toLocal } from './lib.mjs';
import { at, quadFrames, quadBorders, LEGS, limb, lump, lidEye, paw, paws, whole, clumps, tailAt } from './beast.mjs';

export const RIG = {
  scale: 0.86, lookH: 0.86, frameH: 1.05, camScale: 0.54, cat: false, calm: true, zF: 0.19, jYF: -0.07, zH: 0.2, jYH: -0.03, pawH: 0.032, xF: 0.07, xH: 0.072,
  neck: [0.06, 0.25], neckRest: 0.62, head: [0.15, 1.25], headRest: -0.64, F: [0.15, 0.16], H: [0.17, 0.2], ru: { F: 0.05, H: -0.42 }, rl: { F: -0.05, H: 0.78 },
  ears: [[0.05, 0.026, -0.026], [-0.1, -0.5, -1.1]], tail: [7, 0.068, 0.045, -0.285], tailRest: 1.8, tailBend: -0.07, tailSway: 0.14, wings: [[0.045, 0.075, 0.13], [-0.35, 0, -0.45]],
};
export default async function dragon() {
  const F = quadFrames(RIG), O = { headAt: 0.045, tailAt: 0.006, earW: 0.05, earAt: 0.016, RF: 0.045, RH: 0.05 }, B = quadBorders(F, RIG, O);
  const eye = { c: [0.0385, 0.033, 0.045], r: 0.0205, yaw: 0.55, pitch: 0.08, up: 0.72, lo: 0.64, slant: 0.08, lid: 0.0032, k: 0.01 };
  const s1 = [1, -1];
  const skull = U(0.022, ell([0, 0.03, -0.012], [0.056, 0.047, 0.056]), ell([0, 0.01, 0.02], [0.052, 0.038, 0.045]), ell([0, 0.0, 0.082], [0.036, 0.0265, 0.046]), ell([0, 0.004, 0.108], [0.031, 0.021, 0.0265]), ...s1.map((q) => ell([q * 0.038, -0.002, 0.012], [0.024, 0.027, 0.034])));
  const jaw = U(0.012, path([[0, -0.021, 0.03, 0.024], [0, -0.0245, 0.075, 0.0205], [0, -0.0225, 0.106, 0.015]], 0.008)), brow = sym(path([[0.02, 0.054, 0.058, 0.0062], [0.038, 0.059, 0.044, 0.0072], [0.054, 0.051, 0.024, 0.004]], 0.004)), rims = sym(ell([0.0145, 0.0185, 0.122], [0.009, 0.0068, 0.0085])), nos = sym(ell([0.0158, 0.0185, 0.1295], [0.0036, 0.0034, 0.0062]));
  const mouth = sym(path(curve([[0.0002, -0.0125, 0.132, 0.0015], [0.0165, -0.0145, 0.1235, 0.0016], [0.031, -0.0165, 0.094, 0.0017], [0.041, -0.0125, 0.062, 0.0017], [0.049, 0.0005, 0.04, 0.0012]], 4), 0.001));
  let hd = (x, y, z) => { let d = smin(skull(x, y, z), jaw(x, y, z), 0.007); d = smin(d, brow(x, y, z), 0.008); d = smin(d, rims(x, y, z), 0.008); d = smax(d, -nos(x, y, z), 0.003); if (z > 0.03) d = smax(d, -mouth(Math.abs(x), y, z), 0.0022);
    if (d < 0.012 && y > -0.004) d -= clumps((0.12 - z) * 1 + 0.2, Math.atan2(x, y - 0.0) + Math.PI, { n: 48, m: 26, amp: 0.0014, tip: 0.35, seed: 4 }) * ss(-0.004, 0.012, y) * ss(0.1, 0.06, z); return d; };
  hd = lidEye(hd, eye);
  const headW = inFrame(F.head, hd);
  // horns: ringed, bent back; fangs; the fins behind the cheeks: ribs with skin between them
  const horn = sym(((p) => (x, y, z) => p(x, y, z) - 0.0011 * Math.sin((z + y * 0.4) * 420) * ss(0.12, 0.075, y))(path(curve([[0.031, 0.062, -0.022, 0.0135], [0.0385, 0.084, -0.034, 0.0115], [0.0435, 0.106, -0.053, 0.0078], [0.044, 0.124, -0.081, 0.0012]], 4), 0.002)));
  const fang = sym(path([[0.0225, -0.0135, 0.1195, 0.0036], [0.0232, -0.0225, 0.1212, 0.0024], [0.0232, -0.03, 0.1212, 0.0005]], 0.001));
  const finR = [[-0.5, 0.068], [-0.12, 0.084], [0.28, 0.074], [0.68, 0.056]];
  const fin = (x, y, z) => {        // (in the ear's frame: y out along it, z its face)
    const a = Math.atan2(x, Math.max(1e-4, y + 0.012)), r = Math.hypot(x, y + 0.012); let R = 0, rib = 1;
    for (let i = 0; i < 4; i++) { const [q, l] = finR[i]; rib = Math.min(rib, Math.hypot(Math.sin(a - q) * r, z) - mix(0.0036, 0.0011, clamp(r / l)) + Math.max(0, r - l) ); if (i < 3 && a >= q && a <= finR[i + 1][0]) { const t = (a - q) / (finR[i + 1][0] - q); R = mix(l, finR[i + 1][1], t) - 0.0155 * Math.sin(Math.PI * t); } }
    const web = smax(Math.abs(z) - 0.0014, R ? r - R : 0.02 + r * 0.2, 0.001); return smin(web, rib, 0.0022);
  };
  const eL = inFrame(F.eaL, (x, y, z) => fin(-x, y, z)), eR = inFrame(F.eaR, fin);
  const trunk = U(0.045, ell([0, -0.014, 0.175], [0.087, 0.105, 0.12]), ell([0, -0.016, 0.04], [0.092, 0.1, 0.15]), ell([0, 0.0, -0.09], [0.083, 0.086, 0.13]), ell([0, 0.01, -0.21], [0.077, 0.073, 0.085]));
  const neckB = path(curve([[0, 0.0, 0.19, 0.082], [...at(F.neck, 0, 0.04, 0.0), 0.07], [...at(F.neck, 0, 0.1, 0.0), 0.059], [...at(F.head, 0, 0.012, -0.018), 0.054]], 4), 0.01);
  const L = [], G = [];
  for (const s of ['L', 'R']) {
    L.push(U(0.018, limb(F, [['uF', -0.004, 0.035, -0.012, 0.045], ['uF', 0.002, -0.05, 0.0, 0.042], ['uF', 0, -0.12, -0.004, 0.0325], ['lF', 0, -0.012, -0.004, 0.0295], ['lF', 0, -0.075, 0.001, 0.0255], ['lF', 0, -0.125, 0.002, 0.025], ['pF', 0, 0.006, 0.002, 0.0252]], s), lump(F, 'uF', s, [0.004, 0.015, 0.008], [0.036, 0.07, 0.044])));
    G.push(U(0.02, limb(F, [['uH', -0.01, 0.03, -0.01, 0.056], ['uH', 0.002, -0.06, -0.004, 0.056], ['uH', 0.002, -0.135, 0.004, 0.041], ['lH', 0, -0.024, -0.004, 0.033], ['lH', 0, -0.085, -0.016, 0.026], ['lH', 0, -0.13, -0.021, 0.0245], ['lH', 0, -0.16, -0.012, 0.0245], ['pH', 0, 0.008, 0.0, 0.025]], s), lump(F, 'uH', s, [0.004, -0.05, -0.018], [0.038, 0.085, 0.05])));
  }
  Object.assign(O, { trunk, leg: { F: L, H: G } });
  const pf = paw({ h: 0.032, w: 0.0335, len: 0.055, toe: 0.0148, n: 3, wrist: 0.0245 }), ph = paw({ h: 0.032, w: 0.0335, len: 0.058, toe: 0.0148, n: 3, wrist: 0.0242 }), PW = paws(F, pf.sd, ph.sd);
  const claw = (o) => U(0, ...[-1, 0, 1].map((a) => { const x1 = a * 0.0335 * 0.72, z1 = o - Math.abs(a) * 0.0335 * 0.34; return path([[x1, -0.0195, z1 - 0.002, 0.0062], [x1 * 1.03, -0.0215, z1 + 0.0075, 0.0046], [x1 * 1.05, -0.0295, z1 + 0.0165, 0.0009]], 0.002); }));
  const CL = paws(F, claw(0.055), claw(0.058));
  const T = path(curve([[0, 0.03, -0.24, 0.058], [...at(F.t0, 0, 0, 0), 0.052], [...at(F.t1, 0, 0, 0), 0.043], [...at(F.t2, 0, 0, 0), 0.0355], [...at(F.t3, 0, 0, 0), 0.029], [...at(F.t4, 0, 0, 0), 0.0232], [...at(F.t5, 0, 0, 0), 0.018], [...at(F.t6, 0, 0, 0), 0.0135], [...at(F.t6, 0, -0.05, 0), 0.0088]], 3), 0.004), tuv = tailAt(F, 7, 0.068);
  O.tail = T;
  const nH = V.add(F.head.o, V.mul(F.head.Z, 0.05));
  // scales: big on the back, small on the limbs; plates across the belly
  const all = (x, y, z) => {
    let b = smin(trunk(x, y, z), neckB(x, y, z), 0.04);
    const legs = Math.min((x > 0 ? L[0] : L[1])(x, y, z), (x > 0 ? G[0] : G[1])(x, y, z)), t0 = T(x, y, z);
    let d = smin(b, legs, 0.026); d = smin(d, t0, 0.02);
    if (d < 0.012) {
      if (t0 < b && t0 < legs) { const [u, a] = tuv(x, y, z), un = Math.abs(a) < 1.0 ? 1 : 0; d -= clumps(u, a + Math.PI, { n: 3.1, m: 11, amp: 0.003, tip: 0.35, seed: 6 }) * ss(0.75, 1.25, Math.abs(a)) * ss(-0.3, 0.6, u) + 0.0016 * ss(0.95, 0.7, Math.abs(a)) * Math.abs(Math.sin(u * 5.2)); }
      else if (b < legs + 0.012) { const nk = z > 0.24, q = nk ? toLocal(F.neck, x, y, z) : null, a = nk ? Math.atan2(x, -q[2]) : Math.atan2(x, y + 0.02), u = nk ? 0.3 - q[1] * 1.0 : 0.3 - z + 0.24 - 0.24, bel = ss(1.95, 2.25, Math.abs(a)); d -= clumps(u + 1, a + Math.PI, { n: 24, m: 15, amp: 0.0042, tip: 0.35, seed: 1 }) * (1 - bel) - 0.004 * bel * ss(0.0, 0.35, 1 - Math.abs(((u * 21) % 1 + 1) % 1 * 2 - 1)) + 0.002 * bel; }
      else d -= clumps(-y * 1.0 + 1, Math.atan2(x - Math.sign(x) * 0.07, z - (z > 0 ? 0.19 : -0.2)) + Math.PI, { n: 34, m: 9, amp: 0.0026, tip: 0.35, seed: 8 }) * ss(-0.36, -0.3, y);
    }
    if (y < -0.28) d = smin(d, PW(x, y, z), 0.008);
    if (Math.hypot(x - nH[0], y - nH[1], z - nH[2]) < 0.34) { d = smin(d, headW(x, y, z), 0.022); d = smin(d, x > 0 ? eL(x, y, z) : eR(x, y, z), 0.006); }
    return d;
  };
  // the row of spikes and the spade: bent cones, flattened, on the joint they stand on
  const spike = (j, y0, z0, h, w, back) => { const f = j === 'body' ? null : F[j], p = path(curve([[0, 0, 0, w], [0, h * 0.5, -back * 0.35, w * 0.62], [0, h, -back, 0.0006]], 3), 0.001); const s = (x, y, z) => p(x * 1.9, y, z) * 0.7; return f ? inFrame(f, (x, y, z) => s(x, -(z - z0), -(y - y0))) : (x, y, z) => s(x, y - y0, z - z0); };
  const sp = (j, y, r, h, w, back = h * 0.55) => inFrame(F[j], ((p) => (x, yy, z) => p(x * 1.9, -z - r, yy - y) * 0.7)(path(curve([[0, -0.006, 0, w], [0, h * 0.5, -back * 0.35, w * 0.62], [0, h, -back, 0.0006]], 3), 0.001)));
  const bodySp = [[0.14, 0.093, 0.034], [0.075, 0.087, 0.037], [0.01, 0.085, 0.038], [-0.055, 0.083, 0.037], [-0.12, 0.083, 0.034], [-0.185, 0.081, 0.032], [-0.245, 0.077, 0.029]].map(([z, y, h]) => spike('body', y - 0.006, z, h, h * 0.44, h * 0.55));
  const neckSp = [[0.045, 0.064, 0.032], [0.1, 0.055, 0.03]].map(([y, r, h]) => sp('neck', y, r, h, h * 0.42)), headSp = [inFrame(F.head, ((p) => (x, y, z) => p(x * 1.9, y, z) * 0.7)(U(0.001, path(curve([[0, 0.068, -0.012, 0.0095], [0, 0.082, -0.017, 0.006], [0, 0.095, -0.029, 0.0005]], 3)), path(curve([[0, 0.05, -0.05, 0.0105], [0, 0.062, -0.064, 0.0065], [0, 0.068, -0.08, 0.0005]], 3)))))];
  const tr = [0.05, 0.0405, 0.0335, 0.027, 0.0215, 0.0165], tailSp = tr.map((r, i) => sp('t' + i, -0.034, r - 0.001, 0.03 - i * 0.0025, 0.0125 - i * 0.001));
  const spade = inFrame(F.t6, (x, y, z) => { const v = -(y + 0.045) / 0.085, w = v < 0 ? 0.001 : 0.036 * Math.pow(clamp(1 - v), 0.8) * ss(-0.05, 0.28, v) + 0.0025; return smax(smax(Math.abs(z) - 0.0062 * (1 - 0.7 * clamp(Math.abs(x) / 0.036)) , (Math.abs(x) - w) * 0.75, 0.002), Math.max(-0.05 - v * 0.085 - 0.0, (v - 1) * 0.085), 0.002); });
  const allSp = [...bodySp, ...neckSp, ...headSp, ...tailSp, spade], spikes = (x, y, z) => { let d = 1; for (const s of allSp) d = Math.min(d, s(x, y, z)); return d; };
  const horns = inFrame(F.head, (x, y, z) => Math.min(horn(x, y, z), fang(x, y, z)));
  // a wing: an arm and four fingers, skin hung between them (in its joint's frame, spread in x-y, the left one)
  const wrist = [0.05, 0.095, 0], root = [0, 0, 0], tips = [[0.036, 0.205, -0.004], [0.105, 0.175, -0.01], [0.142, 0.115, -0.014], [0.146, 0.048, -0.012]], heel = [0.05, 0.005, 0];
  const bones = U(0.003, path([[...root, 0.0115], [0.03, 0.05, 0.004, 0.0088], [...wrist, 0.0078]], 0.004), ...tips.map((t, i) => path(curve([[...wrist, 0.0062], [mix(wrist[0], t[0], 0.5) + 0.004 * (i - 1), mix(wrist[1], t[1], 0.5) + 0.006, 0.004 - 0.004 * i, 0.0041], [...t, 0.0012]], 4), 0.001)), path([[wrist[0], wrist[1], 0, 0.006], [wrist[0] - 0.012, wrist[1] + 0.022, 0.004, 0.0006]]));
  const poly = [root, wrist, ...tips, heel], edge = (x, y) => { let inside = false, dm = 9; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [x1, y1] = poly[i], [x2, y2] = poly[j]; if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) inside = !inside; const ex = x2 - x1, ey = y2 - y1, t = clamp(((x - x1) * ex + (y - y1) * ey) / (ex * ex + ey * ey)); dm = Math.min(dm, Math.hypot(x - x1 - ex * t, y - y1 - ey * t)); } return inside ? -dm : dm; };
  const scal = [[tips[0], tips[1]], [tips[1], tips[2]], [tips[2], tips[3]], [tips[3], heel]].map(([a, b]) => { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(m[0] - wrist[0]), (m[1] - wrist[1])], nl = Math.hypot(...n); return [m[0] + n[0] / nl * l * 0.36, m[1] + n[1] / nl * l * 0.36, l * 0.62]; });
  const web = (x, y, z) => { let d = edge(x, y); for (const [a, b, r] of scal) d = smax(d, r - Math.hypot(x - a, y - b), 0.004); const zc = -0.08 * Math.hypot(x - wrist[0], y - wrist[1]) + 0.004; return smax(Math.abs(z - zc) - 0.0016, d, 0.001) * 0.9; };
  const wing = (x, y, z) => smin(web(x, y, z), bones(x, y, z), 0.003);
  const hb = F.head.o, X = [['pFL', 1, 1], ['pFR', -1, 1], ['pHL', 1, -1], ['pHR', -1, -1]], inWhole = (x, y, z) => Math.min(all(x, y, z), spikes(x, y, z));
  return {
    info: { rig: RIG, eye },
    pieces: {
      ...whole({ all, B, tail: 7, head: [-0.17, 0.17, hb[1] - 0.12, hb[1] + 0.18, hb[2] - 0.14, hb[2] + 0.2], body: [-0.15, 0.15, -0.44, 0.3, -0.84, 0.42], hh: 0.0023, bh: 0.0042, ht: 8000, bt: 11500, he: 0.0006, be: 0.0011 }),
      horns: { sd: horns, box: [-0.08, 0.08, hb[1] - 0.05, hb[1] + 0.18, hb[2] - 0.13, hb[2] + 0.17], h: 0.0018, err: 0.0006, tris: 1100, first: 'head', whole: (x, y, z) => Math.min(all(x, y, z), horns(x, y, z)), reach: 0.03 },
      spikes: { sd: spikes, box: [-0.05, 0.05, -0.1, 0.4, -0.9, 0.36], h: 0.0028, err: 0.0008, tris: 2400, first: 'body', cuts: [{ from: 'body', to: 'head', f: (x, y, z) => -B[1].d(x, y, z) * 0 + B[1].d(x, y, z) }, { from: 'body', to: 'neck', f: (x, y, z) => toLocal(F.neck, x, y, z)[1] - 0.012 }, ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ from: i ? 't' + (i - 1) : 'body', to: 't' + i, f: (x, y, z) => -toLocal(F['t' + i], x, y, z)[1] - 0.008 }))], whole: inWhole, reach: 0.04 },
      claws: { sd: CL, box: [-0.13, 0.13, -0.43, -0.36, -0.32, 0.29], h: 0.0022, err: 0.0008, tris: 700, first: 'body', cuts: X.map(([to, sx, sz]) => ({ from: 'body', to, f: (x, y, z) => Math.min(x * sx, z * sz) })), shade: 0.4 },
      wing: { sd: wing, box: [-0.02, 0.17, -0.02, 0.215, -0.03, 0.02], h: 0.0021, err: 0.0007, tris: 1700, first: 'wiL', shade: 0.6 },
    },
  };
}
