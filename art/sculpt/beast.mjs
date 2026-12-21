// The animals: the rig they share (src/animals.js builds it from the same
// numbers: INFO.rig), standing the way they are sculpted, and what several of
// them are made of: eyes with lids, ears, paws, clumps of fur.
//   rig: neck [y, z], neckRest; head [y, scale], headRest; legs at x xF / xH, height jYF / jYH, zF before and zH behind the middle,
//   F / H: [upper, lower] lengths, ru / rl their turns, splay / toe of the hind legs; ears [[x, y, z], [rx, ry, rz]];
//   tail [n, len, y, z], tailRest, tailBend (cat: its own curl)
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, cut, both, grow, near, sym, smin, smax, inFrame, toLocal, toWorld, noise } from './lib.mjs';
import { cutsOf, joinOf } from './human.mjs';

/** a point of a frame, in the world */
export const at = (m, x, y, z) => toWorld(m, [x, y, z]);
// frames with turns as three.js makes them (Euler XYZ)
const rot = (x, y = 0, z = 0) => { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); return [[c * e, -c * f, d], [a * f + b * e * d, a * e - b * f * d, -b * c], [b * f - a * e * d, b * e + a * f * d, a * c]]; };   // rows
const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const app = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const child = (P, q0, r, s = 1) => { const M = mul(P.M, r); return { o: V.add(P.o, V.mul(app(P.M, q0), P.s)), M, s: P.s * s, X: M.map((q) => q[0]), Y: M.map((q) => q[1]), Z: M.map((q) => q[2]) }; };
export const tailTurn = (R, i) => (i ? (R.cat ? -0.18 - (i > 5 ? 0.62 : 0) : R.tailBend ?? -0.15) : R.tailRest);
export function quadFrames(R) {
  const I = rot(0), F = { body: { o: [0, 0, 0], M: I, s: 1, X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] } };
  F.neck = child(F.body, [0, R.neck[0], R.neck[1]], rot(R.neckRest));
  F.head = child(F.neck, [0, R.head[0], 0], rot(R.headRest), R.head[1]);
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    if (R.ears) { const [[x, y, z], [rx, ry, rz]] = R.ears; F['ea' + s] = child(F.head, [sx * x, y, z], rot(rx, sx * ry, sx * rz)); }
    for (const k of ['F', 'H']) {
      const [a, b] = R[k], sp = k === 'H' ? sx * (R.splay || 0) : 0, te = k === 'H' ? sx * (R.toe || 0) : 0;
      const u = F['u' + k + s] = child(F.body, [sx * R['x' + k], R['jY' + k], k === 'F' ? R.zF : -R.zH], rot(R.ru[k], 0, sp));
      const l = F['l' + k + s] = child(u, [0, -a, 0], rot(R.rl[k]));
      F['p' + k + s] = child(l, [0, -b, 0], rot(-R.ru[k] - R.rl[k], te));
    }
    if (R.wings) { const [[x, y, z], [rx, ry, rz]] = R.wings; F['wi' + s] = child(F.body, [sx * x, y, z], rot(rx, sx * ry, sx * rz)); }
  }
  if (R.tail) for (let i = 0, P = F.body; i < R.tail[0]; i++) P = F['t' + i] = child(P, i ? [0, -R.tail[1], 0] : [0, R.tail[2], R.tail[3]], rot(tailTurn(R, i)));
  return F;
}
/** where one joint's skin ends and the next one's begins */
export function quadBorders(F, R, o = {}) {
  const B = [], loc = (n, x, y, z) => toLocal(F[n], x, y, z);
  B.push({ a: 'body', b: 'neck', R: o.neckR || 0.055, d: (x, y, z) => loc('neck', x, y, z)[1] - (o.neckAt ?? 0.03) });
  B.push({ a: 'neck', b: 'head', R: o.headR || 0.04, d: (x, y, z) => { const q = loc('head', x, y, z); return (q[1] * (o.hy ?? 0.55) + q[2] * (o.hz ?? 0.83) + (o.headAt ?? 0.045)) * F.head.s; } });
  for (const s of ['L', 'R']) {
    const sx = s === 'L' ? 1 : -1;
    if (R.ears) B.push({ a: 'head', b: 'ea' + s, R: o.earR || 0.014, d: (x, y, z) => { const q = loc('ea' + s, x, y, z); return Math.min(q[1] - (o.earAt ?? 0.012), (o.earW ?? 0.034) - Math.hypot(q[0], q[2])) * F.head.s; } });
    for (const k of ['F', 'H']) {
      // a leg begins where its own surface comes out of the trunk (o.trunk, o.leg.F / .H: [left, right], set once they are made)
      const top = (k === 'F' ? o.atF : o.atH) ?? 0, i = s === 'L' ? 0 : 1, U0 = F['u' + k + s], L0 = F['l' + k + s], P0 = F['p' + k + s], n = V.norm(V.mul(V.add(U0.Y, L0.Y), -1));
      B.push({ a: 'body', b: 'u' + k + s, R: (k === 'F' ? o.RF : o.RH) || 0.05, d: (x, y, z) => { const l = o.leg[k][i](x, y, z); return Math.min((Math.min(o.trunk(x, y, z), o.leg[k === 'F' ? 'H' : 'F'][i](x, y, z)) - l) * 0.7, -loc('u' + k + s, x, y, z)[1] - top, x * sx * 2); } });
      B.push({ a: 'u' + k + s, b: 'l' + k + s, R: o.kneeR || 0.045, d: (x, y, z) => V.dot(V.sub([x, y, z], L0.o), n) });
      B.push({ a: 'l' + k + s, b: 'p' + k + s, R: o.pawR || 0.018, d: (x, y, z) => P0.o[1] + (o.pawAt ?? 0.004) - y });
    }
  }
  if (R.tail) for (let i = 0; i < R.tail[0]; i++) B.push({ a: i ? 't' + (i - 1) : 'body', b: 't' + i, R: Math.min(0.05, R.tail[1] * 0.55), d: (x, y, z) => { const d = -loc('t' + i, x, y, z)[1] - (i ? 0 : o.tailAt ?? 0.012); return i ? d : Math.min(d, (o.trunk(x, y, z) - o.tail(x, y, z)) * 0.7); } });
  return B;
}
export const legsOf = (k) => ['u', 'l', 'p'].flatMap((q) => [q + k + 'L', q + k + 'R']);
export const LEGS = [...legsOf('F'), ...legsOf('H')];
/** a path through points given in joints' frames: [joint, x, y, z, r] (x: outward on both sides) */
export const limb = (F, pts, s, k = 0.004, n = 4) => { const sx = s === 'L' ? 1 : -1; return path(curve(pts.map(([j, x, y, z, r]) => [...at(F[j.length < 3 ? j + s : j], x * sx, y, z), r]), n), k); };
/** a lump in a joint's frame */
export const lump = (F, j, s, c, r) => { const sx = s === 'L' ? 1 : -1; return inFrame(F[j.length < 3 ? j + s : j], ell([c[0] * sx, c[1], c[2]], r)); };

/** clumps of fur lying over each other down a body: u along it (0..), a round it; n rows a unit, m round, amp how far they stand off */
export const clumps = (u, a, { n = 10, m = 7, amp = 0.006, seed = 0, tip = 0.55 } = {}) => {
  const v = u * n; let best = 0;
  for (let k = 0; k < 3; k++) {
    const r = Math.floor(v) - k, h = Math.abs(Math.sin(r * 12.9898 + seed) * 43758.5453) % 1, c = (a / (Math.PI * 2)) * m + r * 0.5 + h * 0.6, j0 = Math.round(c);
    for (let q = -1; q < 2; q++) {
      const j = j0 + q, jr = Math.abs(Math.sin((((j % m) + m) % m) * 78.233 + r * 37.7 + seed) * 9631.17) % 1, f = v - r - 0.35 * jr, len = 1.75 + 0.5 * jr;
      if (f < 0 || f > len) continue;
      const g = f / len, hw = 0.85 * (0.55 + 0.6 * Math.min(1, g * 3)) * (1 - g ** (1 + 2.2 * tip)), w = (c - j) / Math.max(0.02, hw); if (w * w >= 1) continue;
      best = Math.max(best, amp * (0.25 + 0.75 * Math.sqrt(1 - w * w)) * Math.min(1, g * 2.2 + 0.1) * (0.65 + 0.35 * g) * Math.min(1, (1 - g) * 5) * (0.7 + 0.5 * jr));
    }
  }
  return best;
};

/** an eye with its lids in a head (its own frame): c, r, yaw / pitch outward; up / lo how open (of r), slant, lid its thickness, w how wide */
export function lidEye(sd, { c, r, yaw = 0, pitch = 0, up = 0.6, lo = 0.6, slant = 0, lid = 0.0028, w = 1.1, k = 0.006, crease = 0.0008, sh = 0.75 }) {
  const M = rot(-pitch, yaw), E = { o: c, X: M.map((q) => q[0]), Y: M.map((q) => q[1]), Z: M.map((q) => q[2]), s: 1 };
  return (x, y, z) => {
    let d = sd(x, y, z); const X = Math.abs(x), q = Math.hypot(X - c[0], y - c[1], z - c[2]);
    if (q > r * 2.6) return d;
    const [u, v0, f] = toLocal(E, X, y, z), v = v0 - slant * u;
    d = smin(d, q - r - lid, k);
    if (f > 0) {
      const t = clamp(1 - (u / (r * w)) ** 2, -1, 1), sg = Math.sign(t), T = Math.abs(t), yu = up * r * sg * T ** sh, yl = -lo * r * sg * T ** 0.85;
      d = smax(d, -Math.max((v - yu) * 0.75, (yl - v) * 0.75), lid * 1.7);
      if (crease && t > 0 && v > 0) { const e = (v - yu - lid * 1.9) / (lid * 0.75); d += crease * Math.exp(-e * e) * ss(0, 0.3, t); }
    }
    return d;
  };
}
/** an ear in its own frame (y up it, opening to z): h high, w half as wide, base b deep; f fold of the tip */
export function earCup({ h = 0.09, w = 0.026, d = 0.014, tip = 0.004, inn = 0.0035, lean = 0, round = 0 }) {
  const outer = (x, y, z) => { const t = clamp(y / h), W = w * (round ? Math.sqrt(Math.max(0.002, 1 - t ** (2 + round))) : (1 - t) ** 0.72) * (1 + 0.35 * Math.sin(t * Math.PI)) + tip * 0.4, D = d * (1 - 0.75 * t) + 0.002, zc = lean * t * t; return smax((Math.hypot(x / W, (z - zc) / D) - 1) * Math.min(W, D) * 0.8, Math.max(y - h - 0.001, -0.02 - y), 0.004); };
  const inner = (x, y, z) => { const t = clamp(y / h), W = Math.max(0.0006, w * (round ? Math.sqrt(Math.max(0.002, 1 - t ** (2 + round))) : (1 - t) ** 0.72) * (1 + 0.35 * Math.sin(t * Math.PI)) - inn), D = d * (1 - 0.7 * t) + 0.002, zc = lean * t * t + D * 0.62; return smax((Math.hypot(x / W, (z - zc) / (D * 1.15)) - 1) * Math.min(W, D) * 0.8, Math.max(y - h * 0.93, 0.004 - y), 0.003); };
  return (x, y, z) => smax(outer(x, y, z), -inner(x, y, z), 0.003);
}
/** a paw in its joint's frame (the wrist at 0, the ground at -h): toes, pads; claws: a second shape */
export function paw({ h = 0.028, w = 0.03, len = 0.055, toe = 0.0125, n = 4, wrist = 0.02, spread = 1, back = 0.016, gap = 0.0025 }) {
  const T = [], C = [], A = n === 4 ? [-1, -0.36, 0.36, 1] : n === 3 ? [-1, 0, 1] : [-1.1, -0.55, 0, 0.55, 1.1];
  for (const a of A) {
    const x1 = a * w * 0.72, z1 = len - Math.abs(a) * w * 0.34, x0 = a * w * 0.42;
    T.push(path(curve([[x0, -h * 0.15, 0.004, toe * 0.95], [x1 * 0.95, -h + toe * 1.55, z1 * 0.62, toe * 1.06], [x1 * spread, -h + toe * 0.98, z1 - toe * 0.6, toe]], 3), 0.002));
    C.push(path([[x1 * spread, -h + toe * 1.05, z1 + toe * 0.2, 0.0034], [x1 * spread * 1.02, -h + toe * 0.8, z1 + toe * 0.75, 0.0026], [x1 * spread * 1.03, -h + 0.002, z1 + toe * 1.25, 0.0007]], 0.0015));
  }
  const heel = U(0.012, ell([0, -h * 0.45, 0.004], [w * 0.82, h * 0.62, back + 0.014]), ell([0, -h + 0.008, -0.004], [w * 0.62, 0.0095, back]), ball([0, 0.012, 0], wrist));
  const toes = U(gap, ...T);
  return { sd: (x, y, z) => smax(smin(heel(x, y, z), toes(x, y, z), 0.008), -h - y, 0.004), claws: U(0, ...C) };
}
/** all of the paws in the world: the same paw in the four frames */
export const paws = (F, pf, ph) => { const f = []; for (const s of ['L', 'R']) { const sx = s === 'L' ? 1 : -1; for (const [k, q] of [['F', pf], ['H', ph]]) { const o = F['p' + k + s].o; f.push(near(o, 0.13, inFrame(F['p' + k + s], (x, y, z) => q(x * sx, y, z)))); } } return (x, y, z) => { let d = 1; for (const q of f) d = Math.min(d, q(x, y, z)); return d; }; };
/** the skin of a whole animal in two pieces: the head, finer, and the rest of it */
export function whole({ all, B, tail = 0, head, body, hh = 0.0025, bh = 0.0043, ht = 7000, bt = 9500, ears = true, he = 0.0006, be = 0.0011 }) {
  const J = joinOf(B), H = B[1].d, names = []; for (let i = 0; i < tail; i++) names.push('t' + i);
  return {
    head: { sd: (x, y, z) => Math.max(all(x, y, z), -(H(x, y, z) + 0.004)), under: all, box: head, h: hh, err: he, tris: ht, first: 'head', cuts: ears ? cutsOf(B, ['eaL', 'eaR']) : [], join: J, whole: all, reach: 0.05 },
    body: { sd: (x, y, z) => Math.max(all(x, y, z), H(x, y, z) - 0.004), under: all, box: body, h: bh, err: be, tris: bt, first: 'body', cuts: [...cutsOf(B, ['neck']), ...cutsOf(B, LEGS), ...cutsOf(B, names)], join: J, whole: all },
  };
}
/** where a point is on a tail: [0..n along it, the angle round it, how far from its line] */
export const tailAt = (F, n, len) => (x, y, z) => {
  let best = 9, u = 0, a = 0;
  for (let i = 0; i < n; i++) { const q = toLocal(F['t' + i], x, y, z), t = clamp(-q[1] / len, i ? 0 : -1, i === n - 1 ? 3 : 1), d = Math.hypot(q[0], q[1] + t * len, q[2]); if (d < best) { best = d; u = i + t; a = Math.atan2(q[0], q[2]); } }
  return [u, a, best];
};
export { cutsOf, joinOf };
