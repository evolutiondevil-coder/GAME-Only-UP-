// What several heroes wear: cloth over the body with its folds, trousers,
// sneakers and boots, hair out of locks.
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, cut, both, grow, near, front, sym, smin, smax, inFrame, toLocal, toWorld, noise } from './lib.mjs';
import { frames, body, borders, cutsOf, joinOf, rolls, pulls } from './human.mjs';

/** the arm a point is by (in its frame): { s, y down the arm, a round it, r from its middle } or null */
export function armAt(F, x, y, z) {
  const s = x > 0 ? 'L' : 'R', [u, v, w] = toLocal(F['sh' + s], x, y, z), r = Math.hypot(u, w);
  return { s, y: v, a: Math.atan2(w, u * (s === 'L' ? 1 : -1)), r };
}
/** cloth over a body: t(x, y, z) how thick, keep(x, y, z) < 0 where the garment is; its edge turned over by lip, hem: how much thicker along it */
export const cloth = (b, t, keep, lip = 0.004, hem = 0, hw = 0.011) => (x, y, z) => { const k = keep(x, y, z), d = b(x, y, z); return Math.abs(d) > 0.08 ? Math.max(d - 0.04, k) : smax(d - t(x, y, z) - (hem ? hem * ss(-hw - 0.0025, -hw, k) : 0), k, lip); };
/** a belt or a strap round a body at a height: h half its width, t how far it stands off */
export const band = (b, y0, h, t, k = 0.003, tilt = 0) => (x, y, z) => { const d = b(x, y, z), v = Math.abs(y - y0 - z * tilt) - h; return v > 0.03 ? Math.max(v, d - t) : Math.max(smax(d - t, v, k), -(d - t + 0.012)); };
/** the hole an arm goes through in a sleeveless garment */
export const armhole = (F, rx = 0.066, ry = 0.112, x0 = 0, y0 = -0.052) => (x, y) => { const X = Math.abs(x), v = y - F.shL.o[1] - y0; return Math.max((1 - Math.hypot(Math.min(0, X - F.shL.o[0] - x0) / rx, Math.max(0, v) * 0.6 / ry + Math.min(0, v) / ry)) * rx, X - 0.222); };
/** where the hair ends on the head: front at the forehead, side over the ear, back at the nape */
export const hairline = ({ front: a = 0.172, side = 0.098, back = 0.018, temple = 0.018 } = {}) => (x, y, z) => { const X = Math.abs(x), fr = ss(0.035, 0.07, z), sd = ss(0.045, 0.07, X) * (1 - fr); return y - (back + (side - back) * ss(-0.06, 0.0, z) + (a - side) * fr + temple * sd * ss(-0.03, 0.02, z)); };
/** close hair on a head: t its thickness */
export const cap = (fc, line, t, lip = 0.004) => { const ear = near([0.08, 0.089, -0.01], 0.05, sym(ell([0.082, 0.087, -0.01], [0.03, 0.035, 0.023]))); return (x, y, z) => smax(smax(fc.skin(x, y, z) - t(x, y, z), -line(x, y, z), lip), -ear(Math.abs(x), y, z), 0.003); };
export const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** the usual cuts and joins of a person's garments */
export const JOINTS = { top: ['spine', 'neck', 'hips', 'shL', 'elL', 'shR', 'elR', 'handL', 'handR'], legs: ['spine', 'hips', 'thL', 'knL', 'thR', 'knR', 'anL', 'anR'], head: ['spine', 'neck', 'head'] };
/** in the frame of a joint: a piece of its own (a hand, a shoe) */
export const headLocal = (F, f) => inFrame(F.head, f);

/** the folds of a sleeve: at the elbow, over the cuff, under the shoulder */
export const sleeveFolds = (F, { amp = 1, cuff = -0.47, seed = 0 } = {}) => (x, y, z) => {
  const q = armAt(F, x, y, z);
  if (q.r > 0.16 || q.y > 0.06) return 0;
  const k = q.s === 'L' ? 0 : 5.3, inn = 0.55 + 0.45 * Math.sin(q.a);     // (the front of the elbow folds more)
  return (rolls(q.y, q.a, { y0: -0.275, R: 0.06, amp: 0.0085 * amp, n: 2.6, tilt: 0.9, seed: seed + k }) * (0.55 + 0.45 * inn)
    + rolls(q.y, q.a, { y0: cuff + 0.03, R: 0.045, amp: 0.0085 * amp, n: 2.2, tilt: 0.7, seed: seed + 1.7 + k })
    + rolls(q.y, q.a, { y0: -0.12, R: 0.07, amp: 0.0045 * amp, n: 1.8, tilt: 1.5, seed: seed + 3.1 + k })) ;
};
/** the folds of a shirt: pulled from the armpits, gathered over the hem */
export const trunkFolds = ({ amp = 1, hem = 1.0, seed = 0 } = {}) => (x, y, z) => {
  if (Math.abs(x) > 0.24 || y < 0.9) return 0;
  const a = Math.atan2(z, x), p = [x, y, z], sz = z > 0 ? 1 : -1;
  let d = rolls(y, a, { y0: hem + 0.055, R: 0.055, amp: 0.0085 * amp, n: 2.2, tilt: 0.9, seed, turn: 2 }) + rolls(y, a, { y0: hem + 0.17, R: 0.08, amp: 0.004 * amp, n: 1.7, tilt: 1.8, seed: seed + 2, turn: 2 });
  for (const s of [1, -1]) d += pulls(p, [s * 0.14, 1.33, sz * 0.05], [s * 0.05, 1.13, sz * 0.09], { r: 0.075, amp: 0.0055 * amp, n: 2.2, seed: seed + s });
  return d;
};
/** trousers over the legs: t thickness at the thigh, sh at the shin (straight legs), folds at the knee, the groin and over the shoe */
export function trousers(F, b, { t = 0.009, R0 = 0.06, R1 = 0.058, top = 1.03, hem = 0.1, amp = 1, seed = 0, stack = 1 } = {}) {
  const tx = F.thL.o[0];
  const tubes = [1, -1].map((s) => cone([s * tx, 0.56, 0.0], [s * (tx + 0.004), hem - 0.03, -0.006], R0, R1));
  const folds = (x, y, z) => {
    const s = x > 0 ? 1 : -1, a = Math.atan2(z, (x - s * tx) * s), k = s > 0 ? 0 : 4.1, p = [x, y, z];
    let d = 0;
    if (y < 0.88) {
      const bk = 0.6 - 0.4 * Math.sin(a);                                   // (more behind the knee)
      d += rolls(y, a, { y0: 0.49, R: 0.07, amp: 0.0095 * amp, n: 2.6, tilt: 0.9, seed: seed + k }) * bk
        + rolls(y, a, { y0: hem + 0.05, R: 0.06, amp: 0.0105 * amp * stack, n: 2.8, tilt: 0.8, seed: seed + 1.3 + k })
        + rolls(y, a, { y0: 0.3, R: 0.08, amp: 0.0035 * amp, n: 1.6, tilt: 1.6, seed: seed + 2.9 + k });
    }
    if (y > 0.7) d += pulls(p, [s * 0.02, 0.872, 0.07], [s * 0.15, 0.955, 0.06], { r: 0.06, amp: 0.0055 * amp, n: 2.4, seed: seed + k }) + pulls(p, [s * 0.03, 0.85, 0.06], [s * 0.115, 0.72, 0.08], { r: 0.06, amp: 0.0045 * amp, n: 2, seed: seed + 1 + k })
      + pulls(p, [s * 0.03, 0.85, -0.05], [s * 0.13, 0.79, -0.07], { r: 0.07, amp: 0.006 * amp, n: 2.4, seed: seed + 2 + k });
    return d;
  };
  return (x, y, z) => {
    let d = b(x, y, z) - t;
    const s = x > 0 ? 0 : 1;
    d = smin(d, tubes[s](x, y, z), 0.03);
    if (Math.abs(d) < 0.03) d -= folds(x, y, z);
    if (y > 0.5 && y < 0.92 && Math.abs(x) < 0.03) d = smax(d, 0.0015 - Math.abs(x), 0.004);      // (the two legs apart)
    return smax(smax(d, y - top, 0.004), hem - y, 0.004);
  };
}

// ------------------------------------------------------------------ shoes (in the ankle's frame: the ankle at 0, the ground at -0.08)
const foot = (x, z, w = 1) => {     // the outline of the sole seen from above
  const c = (cx, cz, r) => Math.hypot(x - cx * w, z - cz) - r * w, k = (a, b, ra, rb) => { const bx = (b[0] - a[0]) * w, bz = b[1] - a[1], px = x - a[0] * w, pz = z - a[1], t = clamp((px * bx + pz * bz) / (bx * bx + bz * bz)); return Math.hypot(px - bx * t, pz - bz * t) - mix(ra, rb, t) * w; };
  return smin(smin(k([0, -0.046], [0.002, 0.03], 0.0375, 0.036), k([0.004, 0.06], [0.003, 0.1], 0.046, 0.048), 0.03), k([0.002, 0.1], [-0.007, 0.132], 0.047, 0.036), 0.02);
};
/** hi: how high the shaft goes; w: width; sole: its thickness; toe: a taller toe box (a boot) */
export function shoe({ hi = 0.075, w = 1, sole = 0.026, toe = 0, shaft = 0.047, tread = 0, cap = 1, soft = 0.02, lift = 0, tongue = 1 } = {}) {
  const g = -0.08, base = g + sole * 0.6;
  const up0 = U(soft,
    ell([0, -0.03, -0.042], [0.0365 * w, 0.045, 0.0385]), cone([0, -0.028, -0.024], [0.001, -0.036 + toe * 0.3, 0.05], 0.0385 * w, 0.034 * w),
    ell([0.003, -0.052 + toe * 0.5, 0.082], [0.0465 * w, 0.031 + toe, 0.052]), ell([-0.003, -0.056 + toe * 0.5, 0.118], [0.041 * w, 0.0235 + toe, 0.042]),
    cone([0, -0.02, -0.012], [0, hi, -0.006], shaft * 0.88 * w, shaft * w));
  const inside = cone([0, hi - 0.02, -0.006], [0, hi + 0.06, -0.006], shaft * w - 0.007, shaft * w - 0.004);
  const tng = oval([0, 0.0, 0.034], [0, hi + 0.018, 0.031 + hi * 0.12], 0.023 * w, 0.027 * w, [0, 0, 1], 0.38);
  const upper = (x, y, z) => {
    let d = up0(x, y, z);
    d = smax(d, (y - hi) - 0.012 * ss(0.0, -0.05, z), 0.006);
    if (tongue) { // the throat: open at the front, the tongue in it
      const th = Math.max(Math.abs(x) - (0.0125 + 0.05 * Math.max(0, y + 0.03)) * w, -0.034 - y, 0.012 - z);
      d = smax(d, -Math.max(th, -(up0(x, y, z) + 0.0065)), 0.003);
      d = smin(d, smax(tng(x, y, z), -0.03 - y, 0.004), 0.002);
    }
    if (hi > 0.02) d = smax(d, -inside(x, y, z), 0.004);
    return smax(d, base - y, 0.003);
  };
  const S = (x, y, z) => {
    const top = g + sole + 0.012 * ss(0.09, 0.15, z) * cap + 0.005 * ss(-0.05, -0.085, z), o = foot(x, z, w) - 0.0045 - 0.0018 * ss(g + sole, g, y);
    let d = smax(smax(o, y - top, 0.006), g + lift + 0.004 * ss(0.12, 0.165, z) - y, 0.005);
    if (tread) d += 0.0022 * tread * ss(g + 0.02, g + 0.004, y) * (Math.sin(z * 260) > 0 ? 1 : 0) * ss(-0.012, 0.0, o);
    return d;
  };
  // the laces: over the throat, crossing, laid on the shoe
  const top = (x, z) => { let y = 0.14; for (let i = 0; i < 60; i++) { const d = up0(x, y, z); if (d < 1e-4) break; y -= Math.max(d * 0.7, 1e-4); if (y < -0.08) break; } return y; };
  const lace = (n, r = 0.0027) => {
    const P = [];
    for (let i = 0; i < n; i++) {
      const z0 = 0.066 - i * 0.0155, h = (0.0135 + 0.0018 * i) * w, z1 = z0 - 0.012;
      if (z0 > 0.026) for (const s of [1, -1]) P.push(path(curve([[-s * h, top(-s * h, z0) + 0.0008, z0], [0, top(0, (z0 + z1) / 2) + 0.0034 + (s > 0 ? 0.0012 : 0), (z0 + z1) / 2], [s * h, top(s * h, z1) + 0.0008, z1]].map((p) => [...p, r]), 3)));
    }
    // up the shaft the rows lie on its front
    const fr = (x, y) => { let z = 0.14; for (let i = 0; i < 60; i++) { const d = up0(x, y, z); if (d < 1e-4) break; z -= Math.max(d * 0.7, 1e-4); } return z; };
    for (let y = 0.006; y < hi - 0.012; y += 0.0165) for (const s of [1, -1]) { const h = (0.0165 + 0.03 * y) * w; P.push(path(curve([[-s * h, y - 0.004, fr(-s * h, y - 0.004) + 0.0008], [0, y + 0.003, fr(0, y + 0.003) + 0.0036 + (s > 0 ? 0.0012 : 0)], [s * h, y + 0.0095, fr(s * h, y + 0.0095) + 0.0008]].map((p) => [...p, r]), 3))); }
    return U(0.0006, ...P);
  };
  // a bow on top
  const bow = (r = 0.0026) => { const y = hi - 0.008, z = 0.052 + hi * 0.13; return U(0.0006, ball([0, y, z], 0.0052), ...[1, -1].map((s) => path(curve([[0, y, z], [s * 0.016, y + 0.0045, z + 0.003], [s * 0.027, y - 0.006, z + 0.0], [s * 0.014, y - 0.008, z + 0.005], [0, y, z]].map((p) => [...p, r]), 4))), ...[1, -1].map((s) => path(curve([[0, y, z], [s * 0.011, y - 0.014, z + 0.007], [s * 0.017, y - 0.032, z + 0.006]].map((p) => [...p, r]), 4)))); };
  return { upper, sole: S, lace, bow, box: [-0.075 * w, 0.075 * w, -0.09, hi + 0.045, -0.11, 0.19] };
}

// ------------------------------------------------------------------ hair
/** where the ray from c along d leaves the head */
export const skin = (sd, c, d, r0 = 0.16) => { const n = V.norm(d); let r = r0; for (let i = 0; i < 60; i++) { const v = sd(c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r); if (v < 1e-4) break; r -= Math.max(v * 0.8, 1e-4); if (r < 0) break; } return V.add(c, V.mul(n, r)); };
/** a lock of hair along points [x, y, z, r], flattened across n by k */
export function lock(pts, n, k = 0.55, steps = 4) {
  const c = curve(pts, steps), parts = [];
  for (let i = 0; i < c.length - 1; i++) parts.push(oval(c[i], c[i + 1], Math.max(c[i][3], 0.0006), Math.max(c[i + 1][3], 0.0006), n, k));
  let m = [0, 0, 0], R = 0;
  for (const p of c) m = V.add(m, V.mul(p, 1 / c.length));
  for (const p of c) R = Math.max(R, Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]) + p[3]);
  return { f: near(m, R, U(0.0015, ...parts)), c, n: V.norm(n) };
}
/** many locks as one: { sd, aux: across the nearest lock, for the strands } */
export function locks(list, k = 0.0035) {
  const sd = (x, y, z) => { let d = 1; for (const l of list) d = smin(d, l.f(x, y, z), k); return d; };
  const aux = (x, y, z) => {
    let b = 0, m = 1;
    for (let i = 0; i < list.length; i++) { const d = list[i].f(x, y, z); if (d < m) { m = d; b = i; } }
    const l = list[b]; if (!l) return 0;
    let j = 0, q = 1; for (let i = 0; i < l.c.length - 1; i++) { const e = Math.hypot(x - l.c[i][0], y - l.c[i][1], z - l.c[i][2]); if (e < q) { q = e; j = i; } }
    const t = V.norm(V.sub(l.c[j + 1], l.c[j])), s = V.norm(V.cross(t, l.n)), u = V.dot([x - l.c[j][0], y - l.c[j][1], z - l.c[j][2]], s);
    return clamp(0.5 + u * 9 + (((b * 0.37) % 1) - 0.5) * 0.5);
  };
  return { sd, aux };
}
