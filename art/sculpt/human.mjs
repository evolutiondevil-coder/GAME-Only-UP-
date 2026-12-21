// A person: where the joints are (characters.js skeleton()), the bare body,
// the head and its face, a hand; and what every sculpture of a person shares:
// where one part's skin ends and the next one's begins (cuts) and how much a
// point goes with the neighbour's joint (join).
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, cut, both, grow, near, front, sym, smin, smax, inFrame, toLocal, toWorld, noise } from './lib.mjs';

const ARM = 0.7;                        // the arms held out while sculpting (radians)
export const frames = (f = false, o = {}) => {
  const hips = [0, 0.95, 0], spine = [0, 1.03, 0], neck = [0, spine[1] + (f ? 0.425 : 0.435), 0], head = [0, neck[1] + (f ? 0.04 : 0.05), 0];
  const shX = f ? 0.165 : 0.19, shY = spine[1] + (f ? 0.36 : 0.375), thX = f ? 0.09 : 0.092;
  const id = (o2, s = 1) => ({ o: o2, X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], s });
  const F = { hips: id(hips), spine: id(spine), neck: id(neck), head: id(head, o.head || (f ? 1.1 : 1.12)) };
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    const c = Math.cos(ARM), q = Math.sin(ARM) * sx;
    const A = { X: [c, q, 0], Y: [-q, c, 0], Z: [0, 0, 1] };
    const down = (p, l) => V.add(p, V.mul(A.Y, -l)), sh = [sx * shX, shY, 0], el = down(sh, 0.28), ha = down(el, 0.26);
    F['sh' + s] = { o: sh, ...A }; F['el' + s] = { o: el, ...A }; F['hand' + s] = { o: ha, ...A };
    F['th' + s] = id([sx * thX, 0.93, 0]); F['kn' + s] = id([sx * thX, 0.5, 0]); F['an' + s] = id([sx * thX, 0.08, 0]);
  }
  F.arm = ARM;
  return F;
};
const S2 = [['L', 1], ['R', -1]];

// ------------------------------------------------------------------ parts and joints
// how far a point is past a border (> 0: on the outer part's side), and how wide the bend is
export function borders(F, f = false) {
  const B = [];
  B.push({ a: 'spine', b: 'hips', R: 0.07, d: (x, y) => Math.min(1.03 - y, 0.23 - Math.abs(x)) });
  B.push({ a: 'spine', b: 'neck', R: 0.035, d: (x, y, z) => y - (F.neck.o[1] + 0.006) + z * 0.35 });
  B.push({ a: 'neck', b: 'head', R: 0.03, d: (x, y, z) => y - (F.head.o[1] + 0.012) + z * 0.55 });
  for (const [s, sx] of S2) {
    const A = F['sh' + s], th = F['th' + s].o[0];
    B.push({ a: 'spine', b: 'sh' + s, R: 0.062, d: (x, y, z) => { const [u, v, w] = toLocal(A, x, y, z); return Math.min(0.012 - v + 0.32 * u * sx, 0.12 - Math.hypot(u, w)); } });
    B.push({ a: 'sh' + s, b: 'el' + s, R: 0.05, d: (x, y, z) => -0.28 - toLocal(A, x, y, z)[1] });
    B.push({ a: 'el' + s, b: 'hand' + s, R: 0.025, d: (x, y, z) => -0.545 - toLocal(A, x, y, z)[1] });
    B.push({ a: 'hips', b: 'th' + s, R: 0.06, d: (x, y) => Math.min((x * sx) * 0.507 + (0.888 - y) * 0.862, x * sx * 1.5) });
    B.push({ a: 'th' + s, b: 'kn' + s, R: 0.062, d: (x, y) => 0.5 - y });
    B.push({ a: 'kn' + s, b: 'an' + s, R: 0.03, d: (x, y) => 0.075 - y });
  }
  return B;
}
export const cutsOf = (B, only) => B.filter((b) => only.includes(b.b)).map((b) => ({ from: b.a, to: b.b, f: b.d }));
export const joinOf = (B, only) => (part, x, y, z) => {
  let best = null, bw = 0.002;
  for (const b of B) {
    if (b.a !== part && b.b !== part) continue;
    if (only && !(only.includes(b.a) && only.includes(b.b))) continue;
    const d = b.d(x, y, z), w = ss(-b.R, b.R, b.a === part ? d : -d);
    if (w > bw) { bw = w; best = b.a === part ? b.b : b.a; }
  }
  return best ? [best, bw] : null;
};

// ------------------------------------------------------------------ the bare body
export function body(F, o = {}) {
  const f = !!o.f, k = o.bulk || 0, parts = [];
  // the trunk: ribs, chest, back, waist, pelvis
  const tr = f ? [
    ell([0, 1.29, -0.008], [0.122, 0.155, 0.09]), ell([0.052, 1.315, 0.052], [0.058, 0.056, 0.052]), ell([-0.052, 1.315, 0.052], [0.058, 0.056, 0.052]),
    ell([0.06, 1.3, -0.045], [0.068, 0.12, 0.048]), ell([-0.06, 1.3, -0.045], [0.068, 0.12, 0.048]),
    cone([0, 1.386, -0.01], [0.128, 1.368, -0.01], 0.043, 0.04), cone([0, 1.386, -0.01], [-0.128, 1.368, -0.01], 0.043, 0.04),
    ell([0, 1.12, 0], [0.1, 0.13, 0.078]), ell([0, 0.965, -0.004], [0.142, 0.095, 0.095]),
    ell([0.06, 0.925, -0.05], [0.076, 0.082, 0.067]), ell([-0.06, 0.925, -0.05], [0.076, 0.082, 0.067]),
  ] : [
    ell([0, 1.295, -0.008], [0.146 + k, 0.17, 0.102 + k * 0.7]), ell([0.063, 1.335, 0.052], [0.074 + k * 0.5, 0.056, 0.048 + k * 0.5]), ell([-0.063, 1.335, 0.052], [0.074 + k * 0.5, 0.056, 0.048 + k * 0.5]),
    ell([0.075, 1.31, -0.05], [0.08 + k * 0.5, 0.13, 0.054 + k * 0.4]), ell([-0.075, 1.31, -0.05], [0.08 + k * 0.5, 0.13, 0.054 + k * 0.4]),
    cone([0, 1.4, -0.01], [0.15, 1.386, -0.01], 0.05 + k * 0.5, 0.046 + k * 0.5), cone([0, 1.4, -0.01], [-0.15, 1.386, -0.01], 0.05 + k * 0.5, 0.046 + k * 0.5),
    ell([0, 1.12, 0.002], [0.122 + k, 0.16, 0.088 + k * 0.9]), ell([0, 0.972, -0.004], [0.142 + k * 0.7, 0.1, 0.096 + k * 0.6]),
    ell([0.062, 0.925, -0.046], [0.074 + k * 0.4, 0.08, 0.062 + k * 0.4]), ell([-0.062, 0.925, -0.046], [0.074 + k * 0.4, 0.08, 0.062 + k * 0.4]),
  ];
  const trunk = U(0.05, ...tr);
  const traps = [1, -1].map((s) => cone([s * 0.022, F.neck.o[1] + 0.035, -0.022], [s * (f ? 0.105 : 0.13), F.neck.o[1] - 0.055, -0.016], f ? 0.03 : 0.04 + k * 0.4, f ? 0.034 : 0.04 + k * 0.5));
  const neck = cone([0, F.neck.o[1] - 0.05, -0.012], [0, F.head.o[1] + 0.055, 0.0], f ? 0.05 : 0.06 + k * 0.4, f ? 0.044 : 0.053 + k * 0.4);
  // the limbs
  const arm = (s) => {
    const r = f ? 0.84 : 1 + k * 5, b = f ? 0.86 : 1 + k * 7;
    return inFrame(F['sh' + s], U(0.025,
      ell([(s === 'L' ? 1 : -1) * 0.004, -0.05, 0], [0.054 * b, 0.077, 0.056 * b]),
      cone([0, -0.02, 0], [0, -0.28, 0], 0.046 * r, 0.0365 * r), ell([0, -0.14, 0.013], [0.037 * b, 0.08, 0.037 * b]), ell([0, -0.13, -0.016], [0.035 * b, 0.085, 0.034 * b]),
      cone([0, -0.28, 0], [0, -0.53, 0], 0.0365 * r, 0.0255 * r), ell([(s === 'L' ? 1 : -1) * 0.004, -0.345, 0.002], [0.038 * r, 0.078, 0.037 * r])));
  };
  const leg = (s) => {
    const sx = s === 'L' ? 1 : -1, t = F['th' + s].o[0], b = f ? 0.98 : 1 + k * 2.2, q = 1 + k * 2;
    return U(0.03,
      cone([t * 0.98, 0.9, -0.002], [t, 0.51, 0.004], 0.083 * b, 0.05 * q), ell([t + sx * 0.006, 0.76, 0.022], [0.06 * b, 0.16, 0.05 * b]), ell([t, 0.75, -0.03], [0.055 * b, 0.15, 0.045 * b]),
      ell([t, 0.505, 0.014], [0.045 * q, 0.05, 0.043 * q]),
      cone([t, 0.49, 0], [t, 0.09, -0.004], 0.046 * q, 0.032 * q), ell([t + sx * 0.004, 0.375, -0.02], [0.046 * q, 0.105, 0.042 * q]), ell([t, 0.33, 0.012], [0.036 * q, 0.13, 0.03 * q]),
      ell([t, 0.085, 0.0], [0.034 * q, 0.03, 0.036 * q]));
  };
  const aL = arm('L'), aR = arm('R'), lL = leg('L'), lR = leg('R');
  const core = U(0.045, trunk, ...traps, neck);
  return (x, y, z) => {
    let d = core(x, y, z);
    d = smin(d, x > 0 ? aL(x, y, z) : aR(x, y, z), 0.04);
    const a = lL(x, y, z), b = lR(x, y, z);
    return smin(d, smin(a, b, 0.012), 0.045);
  };
}

// ------------------------------------------------------------------ the head (in its own frame)
// o: w width, jaw 0..1 squareness, chin, nose, lips, eye (size), open (the lids), brow, cheek, f: a woman's
export function face(o = {}) {
  const f = !!o.f, w = o.w || 1, J = o.jaw ?? (f ? 0.05 : 0.45), N = (o.nose || 1) * (f ? 0.86 : 1), L = o.lips || 1, er = 0.0178 * (o.eye || 1), ch = o.chin || 1, bk = o.brow ?? (f ? 0.3 : 1);
  const E = [0.0345 * w, 0.0975, 0.0692 + (o.eyeZ || 0)], S = [1, -1];
  // the skull and the mass of the face
  const skull = U(0.03, ell([0, 0.128, -0.016], [0.0795 * w, 0.089, 0.096]), ell([0, 0.13, 0.016], [0.069 * w, 0.073, 0.0745]), ell([0, 0.077, 0.014], [0.062 * w, 0.066, 0.068]));
  const jy = 0.03 - 0.006 * J, jx = mix(0.041, 0.053, J) * w, cw = mix(0.0105, 0.021, J) * w;
  const jaw = U(0.012, ...S.map((s) => path([[s * 0.0625 * w, 0.08, -0.006, 0.0125], [s * jx, jy + 0.004, 0.018, 0.0145], [s * cw, 0.0085, 0.06, 0.0125 * ch]], 0.006)));
  const chin = ell([0, 0.0095, 0.0655 + 0.002 * J], [mix(0.015, 0.023, J), 0.0145 * ch, 0.0135]);
  const cheek = U(0, ...S.map((s) => ell([s * 0.0455 * w, 0.0735, 0.05], [0.0225, 0.0195, 0.0225 * (o.cheek || 1)])));
  const fill = U(0, ...S.map((s) => ell([s * 0.031 * w, 0.042, 0.053], [0.025, 0.026, 0.024])));
  const muzzle = ell([0, 0.041, 0.0665], [0.03, 0.023, 0.0205]);
  let base = U(0.024, skull, jaw, chin, cheek, fill, muzzle);
  // the brow and the sockets under it
  if (bk) { const g = near([0, 0.118, 0.072], 0.075, U(0.004, ...S.map((s) => path([[s * 0.011, 0.114, 0.081, 0.0065 * bk], [s * 0.034 * w, 0.121, 0.0775, 0.0078 * bk], [s * 0.056 * w, 0.115, 0.055, 0.006 * bk]])))), b0 = base; base = (x, y, z) => smin(b0(x, y, z), g(x, y, z), 0.016); }
  const sock = sym(ell([E[0] - 0.0015, E[1] - 0.001, E[2] + er + 0.0055], [0.0215, 0.0125, 0.0105])), b1 = base;
  base = (x, y, z) => (z > 0.02 ? smax(b1(x, y, z), -sock(x, y, z), 0.016) : b1(x, y, z));
  // the nose: the bridge, the tip, the wings, the nostrils
  const nz = front(base, 0, 0.0735), ny = 0.072 + (f ? 0.0025 : 0), out = 0.0072 * N + (o.noseOut || 0);
  const nt = [0, ny, nz + out - 0.002], nb = [0, 0.104, front(base, 0, 0.104) - 0.0045];
  const nose = near([0, 0.083, nz], 0.036, U(0.009, cone(nb, V.add(nt, [0, 0.005, -0.0045]), 0.0066 * N, 0.0078 * N), ball(nt, 0.0088 * N), ...S.map((s) => ell([s * 0.0102 * N, ny - 0.0025, nz - 0.0005], [0.0062 * N, 0.0056 * N, 0.0078 * N]))));
  const nostril = near([0, ny - 0.008, nz], 0.015, U(0, ...S.map((s) => ell([s * 0.0056 * N, ny - 0.0092 * N, nz + 0.0025], [0.003 * N, 0.0026, 0.0042 * N]))));
  const b2 = base;
  let head = (x, y, z) => { const d = b2(x, y, z); return z < 0.03 ? d : smax(smin(d, nose(x, y, z), 0.0095), -nostril(x, y, z), 0.0025); };
  // the mouth: two lips laid on the face, the line between them, the hollows over and under
  const my = 0.0425, lw = (f ? 0.0222 : 0.0235) * (o.mouth || 1), sm = o.smile ?? 0.0015, zs = (x, y) => front(b2, x, y);
  const lay = (pts, r, q) => path(curve(pts.map(([x, y, s]) => [x, my + y, zs(x, my + y) - r * q, r * s]), 4), 0.0008);
  const up = lay([[-lw, 0.0002 + sm, 0.2], [-lw * 0.55, 0.0032, 0.8], [-0.0042, 0.0053, 0.95], [0, 0.0045, 0.9], [0.0042, 0.0053, 0.95], [lw * 0.55, 0.0032, 0.8], [lw, 0.0002 + sm, 0.2]], 0.0046 * L, 0.42);
  const lo = lay([[-lw, -0.0002 + sm, 0.2], [-lw * 0.5, -0.0048, 0.85], [0, -0.0066, 1.08], [lw * 0.5, -0.0048, 0.85], [lw, -0.0002 + sm, 0.2]], 0.005 * L, 0.36);
  const line = path(curve([[-lw - 0.0015, 0.0012 + sm], [-lw * 0.5, -0.0008], [0, 0.0001], [lw * 0.5, -0.0008], [lw + 0.0015, 0.0012 + sm]].map(([x, y]) => [x, my + y, zs(x, my + y) + 0.0024 * L * Math.max(0, 1 - (x / lw) ** 2) + 0.0006, 0.0012 - 0.0004 * Math.abs(x / lw)]), 5));
  const under = ell([0, 0.0295, zs(0, 0.0295) + 0.0022], [0.013, 0.0042, 0.0045]), phil = cone([0, 0.053, zs(0, 0.053) + 0.0012], [0, 0.0605, zs(0, 0.0605) + 0.0014], 0.0022, 0.0018);
  const mouthAt = near([0, my, nz - 0.01], 0.04, (x, y, z) => 0), h0 = head;
  head = (x, y, z) => {
    let d = h0(x, y, z);
    if (z < 0.03 || mouthAt(x, y, z) > 0) return d;
    d = smax(d, -under(x, y, z), 0.007); d = smax(d, -phil(x, y, z), 0.004);
    d = smin(d, smin(up(x, y, z), lo(x, y, z), 0.0014), 0.0036);
    return smax(d, -line(x, y, z), 0.0016);
  };
  // the lids: a shell round the eyeball, open in an almond; the crease over them
  const lr = er + 0.0023, a = er * 1.1, uo = (o.open || 0.5) * er, lo2 = 0.46 * er, slant = o.slant ?? (f ? 0.12 : 0.05), h1 = head;
  head = (x, y, z) => {
    let d = h1(x, y, z);
    const X = Math.abs(x) - E[0], Y = y - E[1], q = Math.hypot(X, Y, z - E[2]);
    if (q > 0.05 || z < 0.03) return d;
    d = smin(d, q - lr + 0.0016 * ss(0, -er, Y), 0.0052);
    if (z > E[2]) {
      const Ys = Y - slant * X, t = clamp(1 - (X / a) ** 2, -1, 1), sg = Math.sign(t), T = Math.abs(t);
      const yu = uo * sg * T ** 0.7 - 0.0004, yl = -lo2 * sg * T ** 0.85;
      d = smax(d, -Math.max((Ys - yu) * 0.75, (yl - Ys) * 0.75), 0.0022);
      const tc = 1 - (X / (a * 1.15)) ** 2;
      if (tc > 0 && Ys > 0) { const c = (Ys - uo * tc ** 0.6 - 0.0046) / 0.0017; d += 0.0012 * Math.exp(-c * c) * ss(0, 0.25, tc); }
    }
    return d;
  };
  // the ears: the rim, the lobe, the hollow
  const eb = ell([0.004, 0.002, -0.007], [0.0085, 0.0285, 0.0175]), ec = ell([0.0145, 0.0045, -0.0065], [0.0095, 0.0185, 0.0108]), eg = ell([0.0055, -0.002, 0.0075], [0.0035, 0.0055, 0.003]);
  const rim = path(curve([[0.004, 0.004, 0.0095, 0.0024], [0.0085, 0.0215, 0.006, 0.003], [0.0105, 0.029, -0.0055, 0.0032], [0.011, 0.02, -0.0185, 0.0033], [0.0095, 0.002, -0.0215, 0.0031], [0.007, -0.0145, -0.0155, 0.0034], [0.004, -0.0215, -0.0065, 0.0046], [0.002, -0.0165, 0.003, 0.0034]], 5), 0.003);
  const fold = path(curve([[0.0075, 0.018, -0.0075, 0.0022], [0.0085, 0.005, -0.013, 0.0025], [0.0065, -0.0105, -0.0085, 0.0022]], 3), 0.002);
  const ear = inFrame({ o: [0.0765 * w, 0.089, -0.008], X: V.norm([0.86, 0, -0.5]), Y: V.norm([-0.05, 0.99, -0.12]), Z: [0.5, 0.05, 0.86] }, (x, y, z) =>
    smin(smin(smax(smin(eb(x, y, z), rim(x, y, z), 0.004), -ec(x, y, z), 0.004), fold(x, y, z), 0.004), eg(x, y, z), 0.003));
  const h2 = head, ec0 = [0.08 * w, 0.089, -0.012];
  const sd = (x, y, z) => { const d = h2(x, y, z), X = Math.abs(x); return Math.hypot(X - ec0[0], y - ec0[1], z - ec0[2]) < 0.05 ? smin(d, ear(X, y, z), 0.006) : d; };
  return { sd, eye: { c: E, r: er }, mouth: { y: my, w: lw, z: zs(0, my) }, nose: nt, skin: b2, front: (x, y) => front(sd, x, y) };
}
const smU = (a, b, k) => (x, y, z) => smin(a(x, y, z), b(x, y, z), k);

// ------------------------------------------------------------------ a hand (its own frame: fingers down, the palm in, the thumb forward)
// sx: 1 the left hand. curl: how far the fingers are bent
export function hand(sx = 1, o = {}) {
  const c = o.curl ?? 1, k = o.k || 1, P = [];
  const palm = U(0.012, oval([0, -0.012, 0.0], [0, -0.075, 0.001], 0.024, 0.036, [1, 0, 0], 0.46), ell([sx * -0.006, -0.045, 0.021], [0.0135, 0.027, 0.015]), ell([sx * 0.0, 0.004, 0], [0.0215, 0.02, 0.0265]));
  const fz = [0.0265, 0.0092, -0.0083, -0.0245], fl = [0.066, 0.074, 0.07, 0.055], fr = [0.0098, 0.0102, 0.0098, 0.0086];
  for (let i = 0; i < 4; i++) {
    let p = [sx * 0.001, -0.082 - (i === 0 ? -0.002 : i === 3 ? -0.007 : 0.001), fz[i]], a = (0.16 + 0.05 * i) * c, sp = 0.05 * (1.4 - i);
    const pts = [[...p, fr[i] * 1.04]], seg = [0.42, 0.32, 0.26];
    for (let j = 0; j < 3; j++) {
      const L = fl[i] * seg[j];
      p = [p[0] - sx * Math.sin(a) * L, p[1] - Math.cos(a) * L, p[2] + sp * L];
      pts.push([...p, fr[i] * (0.97 - 0.09 * (j + 1))]);
      a += (0.34 + 0.05 * i) * c;
    }
    P.push(path(pts, 0.002));
  }
  const th = path([[sx * -0.006, -0.02, 0.02, 0.0125], [sx * -0.0125, -0.046, 0.0375, 0.0118], [sx * -0.0175, -0.07, 0.0445, 0.0108], [sx * -0.0215, -0.089, 0.046, 0.0088]], 0.003);
  const f = (x, y, z) => { let d = palm(x, y, z); let q = 1; for (const g of P) q = Math.min(q, g(x, y, z)); d = smin(d, q, 0.0075); return smin(d, th(x, y, z), 0.011); };
  return k === 1 ? f : (x, y, z) => f(x / k, y / k, z / k) * k;
}

// ------------------------------------------------------------------ folds in cloth
// rolls of cloth pushed together along a limb: at height y0 (its own frame), over
// a length R, by amp; they run round it aslant and break up
export const rolls = (y, a, { y0, R, amp, n = 3, tilt = 0.6, seed = 0, turn = 1 }) => {
  const m = bump(y, y0, R); if (m < 0.02) return 0;
  const w = noise(Math.cos(a) * 1.3 + seed * 3.1, Math.sin(a) * 1.3, y * 14 + seed), q = (y - y0) / R * n * Math.PI + tilt * Math.sin(a * turn + seed) + w * 1.1;
  const s = 0.5 + 0.5 * Math.sin(q), br = 0.55 + 0.45 * noise(Math.cos(a) * 1.7, Math.sin(a) * 1.7 + seed, seed * 7 + y * 5);
  return amp * m * (Math.pow(s, 1.7) - 0.38) * clamp(br + 0.35, 0.25, 1.2);
};
// long soft creases pulled between two places
export const pulls = (p, a, b, { r = 0.05, amp = 0.003, n = 3, seed = 0 }) => {
  const d = V.sub(b, a), l2 = V.dot(d, d), q = V.sub(p, a), t = clamp(V.dot(q, d) / l2), c = V.sub(q, V.mul(d, t)), w = V.len(c);
  if (w > r * 1.6) return 0;
  const side = V.norm(V.cross(d, [0.3, 0.2, 1])), u = V.dot(c, side) / r;
  return amp * Math.exp(-1.4 * (w / r) ** 2) * Math.sin(Math.PI * t) * Math.sin(u * n * Math.PI + noise(t * 3 + seed, seed, u) * 1.2 + seed);
};
