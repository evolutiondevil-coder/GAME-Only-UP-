// Spark: an android. White shells with panel lines over a titanium core, open
// at the joints; a helmet with a black glass face.
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, cut, both, grow, near, front, sym, smin, smax, inFrame, toLocal, noise } from './lib.mjs';
import { frames, body, hand, borders, cutsOf, joinOf } from './human.mjs';
import { JOINTS, shoe, armAt } from './wear.mjs';

export default async function spark() {
  const F = frames(false, { head: 1.04 }), B = borders(F), bd = body(F), tx = F.thL.o[0], S = F.head.s;
  // ------------------------------------------------ the head
  const sk = U(0.022, ell([0, 0.128, -0.01], [0.0795, 0.09, 0.0985]), ell([0, 0.075, 0.018], [0.0635, 0.066, 0.0715]), ell([0, 0.034, 0.038], [0.0405, 0.032, 0.0475]));
  const face = (x, y, z) => { const X = Math.abs(x), t = 0.141 - 7 * x * x * 0.6, lo = 0.066 + 0.35 * Math.max(0, X - 0.03); return Math.max(y - t, lo - y, X - 0.066 - 0.12 * (y - 0.1), 0.012 - z, (0.052 - y > 0 ? 1 : -1)); };
  const jawGap = (x, y, z) => Math.abs(y - 0.0545 - 0.25 * Math.max(0, 0.06 - z)) - 0.0022;
  const disc = (X, y, z, x0, x1, r) => smax(Math.hypot(y - 0.098, z + 0.008) - r, Math.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2, 0.003);
  const helmH = (x, y, z) => {
    const X = Math.abs(x); let d = sk(x, y, z) - 0.006 - 0.0055 * ss(0.012, 0.007, X) * ss(0.125, 0.16, y + 0.35 * Math.max(0, z));
    d = smax(d, -Math.max(face(x, y, z), -(sk(x, y, z) + 0.006)), 0.0025);          // the window
    d = smax(d, -Math.max(jawGap(x, y, z), 0.02 - z, -(sk(x, y, z) + 0.004)), 0.0015);
    d = smin(d, disc(X, y, z, 0.07, 0.0885, 0.033), 0.004); d = smax(d, -disc(X, y, z, 0.0845, 0.1, 0.0235), 0.0015); d = Math.min(d, disc(X, y, z, 0.07, 0.088, 0.0125));
    const fin = smax(smax(Math.abs(X - 0.0865) - 0.0028, Math.hypot((y - 0.135) / 1.7, z + 0.052) - 0.028, 0.002), 0.104 - y, 0.003);
    return smin(d, fin, 0.003);
  };
  const visorH = (x, y, z) => smax(sk(x, y, z) - 0.0035, Math.max(face(x, y, z) - 0.006, -(sk(x, y, z) + 0.004)), 0.002);
  const helm = inFrame(F.head, helmH), visor = inFrame(F.head, visorH);
  // ------------------------------------------------ the core: slim limbs, ribs, discs in the joints
  const neck = (x, y, z) => cone([0, 1.4, -0.008], [0, 1.6, 0.0], 0.044, 0.041)(x, y, z) - 0.0035 * Math.abs(Math.sin(y * 188));
  const chestIn = [0, 1.325, 0];
  const ax = [1, 0, 0], el = (s) => F['el' + s].o;
  const disk = (c, n, r, h, k = 0.003) => (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]], u = V.dot(p, n), q = Math.sqrt(Math.max(0, V.dot(p, p) - u * u)); return smax(q - r, Math.abs(u) - h, k); };
  const joints = [];
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? 1 : -1, A = F['sh' + s];
    joints.push(disk(A.o, A.X, 0.043, 0.052), disk(el(s), A.X, 0.031, 0.0425), ball(el(s), 0.037), disk(F['hand' + s].o, A.X, 0.019, 0.0255), ball(F['hand' + s].o, 0.0235));
    joints.push(disk([sg * tx, 0.5, 0.0], ax, 0.0405, 0.0545), ball([sg * tx, 0.5, 0.002], 0.047), disk([sg * tx, 0.08, 0], ax, 0.0265, 0.0385), ball([sg * tx, 0.08, 0], 0.0335), disk([sg * (tx + 0.035), 0.925, 0.0], ax, 0.05, 0.05, 0.005));
  }
  const pist = []; for (const sg of [1, -1]) { const K = (y, z) => [sg * tx, y, z]; pist.push(cone(K(0.44, -0.036), K(0.17, -0.03), 0.0085, 0.007), cone(K(0.17, -0.03), K(0.09, -0.026), 0.0045, 0.0045), cone(K(0.66, -0.045), K(0.52, -0.04), 0.009, 0.0065)); }
  const JU = U(0, ...joints), PU = U(0, ...pist);
  const core = (x, y, z) => {
    const q = armAt(F, x, y, z), arm = q.r < 0.12 && q.y < 0; let t = -0.011;
    if (!arm && y > 0.98 && y < 1.26) t = -0.0035 + 0.0055 * (Math.abs(Math.sin(y * 66)) - 0.5) + 0.004 * bump(x, 0, 0.02) * (z > 0 ? 1 : 0.4);
    if (arm) t = -0.008 + 0.0022 * Math.sin(q.y * 200) * (q.y > -0.4 ? 1 : 0);
    if (y < 0.88 && !arm) t = -0.012;
    let d = bd(x, y, z) - t;
    if (y > 1.38) d = smin(d, neck(x, y, z), 0.01);
    // the ring in the chest
    if (z > 0.02 && y > 1.26) { const r = Math.hypot(x, y - 1.325), zc = 0.116; d = smin(d, smax(r - 0.034, Math.abs(z - zc + 0.012) - 0.0165 - 0.0035 * bump(r, 0.0255, 0.004) + 0.003 * ss(0.021, 0.018, r), 0.002), 0.002); }
    return Math.min(d, JU(x, y, z), PU(x, y, z));
  };
  // ------------------------------------------------ the shells: what of the grown body stays white, each with a gap to the next
  const plates = (x, y, z) => {
    const X = Math.abs(x), q = armAt(F, x, y, z), b0 = bd(x, y, z); if (b0 > 0.05) return b0 - 0.01;
    let t = 0.0065, k = 1;                                                                // k > 0: no shell here
    const u = X - tx;
    if (q.r < 0.115 && q.y < 0.05 && X > 0.14) {
      const a = Math.atan2(z, (x * (x > 0 ? 1 : -1) - Math.abs(F.shL.o[0])) );
      const cap = Math.max(-0.082 - q.y - 0.1 * Math.abs(z), 0.15 - X, q.y - 0.05), up = Math.max(q.y + 0.094 + 0.1 * Math.abs(z), -0.235 - q.y), fo = Math.max(q.y + 0.326 - 0.012 * Math.cos(a), -0.505 - q.y);
      k = Math.min(cap, up, fo); t = cap < 0.002 ? 0.0145 : up < 0.002 ? 0.004 : 0.0055 + 0.0075 * bump(q.y, -0.36, 0.055); void a;
    } else if (y > 1.13) {        // the chest and the back, cut away under the arms, round the neck and the ring
      const R = Math.hypot(x, y - 1.325), lo = z > 0 ? 1.225 + 0.32 * X : 1.2 + 0.5 * Math.max(0, X - 0.06);
      const front1 = Math.max(lo - y, X - 0.158, y - (1.425 - 0.3 * Math.max(0, z)), 0.044 - Math.hypot(x, z > 0 ? y - 1.325 : 1));
      const neckH = 0.072 - Math.hypot(x, z + 0.004) - Math.max(0, 1.43 - y) * 3;
      k = Math.max(front1, neckH); t = 0.0105 + 0.0045 * (z > 0 ? ss(0.0, 0.004, y - 1.298 + 0.2 * X) : ss(0, 0.004, Math.abs(x) - 0.05)) + (z < 0 ? 0.006 * ss(0.045, 0.04, X) * ss(1.38, 1.36, y) : 0); void R;
    } else if (y > 0.9) {         // the pelvis: a front and a back plate
      const top = 1.015 - 0.42 * Math.max(0, X - 0.05), leg = y - 0.9 + 0.0 * X; k = Math.max(y - top, 0.6 * (X * 0.95 - (y - 0.845)) , 0.022 - Math.abs(z), -leg); t = 0.0085;
      const side = Math.max(Math.abs(y - 1.03) - 0.014, X - 0.2, 0.1 - X); if (side < k) { k = side; t = 0.009; }
    }
    if (y < 0.93 && X < 0.22 && !(q.r < 0.1 && q.y < -0.05)) {
      const th = Math.max(y - (0.885 + 0.6 * u - 0.1 * Math.max(0, z)), 0.575 - y - 0.2 * Math.max(0, z)), kn = Math.max(Math.abs(y - 0.505) - 0.047, 0.026 - z, Math.abs(u) - 0.043), sh = Math.max(y - 0.437 + 0.25 * Math.max(0, z), 0.123 - y);
      const m = Math.min(th, kn, sh); if (m < k) { k = m; t = th === m ? 0.0035 + 0.0045 * bump(y, 0.82, 0.08) * (u > 0 ? 1 : 0) : kn === m ? 0.0115 : 0.0045 + 0.005 * bump(y, 0.38, 0.07) * (z < 0 ? 1 : 0.6); }
    }
    return Math.max(smax(b0 - t, k, 0.0028), -(b0 - t + 0.009));
  };
  // ------------------------------------------------ hands with a plate on the back, feet
  const hs0 = hand(1, { k: 1.0 }), hs = (x, y, z) => hs0(x, y, z) + 0.0016 * bump(Math.sin(y * 163), -1, 0.35) * ss(-0.08, -0.09, y);
  const plate = (x, y, z) => smax(smax(hs0(x, y, z) - 0.0065, Math.max(0.003 - x, Math.abs(z) - 0.0275 + 0.12 * Math.max(0, -y - 0.05), Math.abs(y + 0.051) - 0.0275), 0.003), -hs0(x, y, z) - 0.002, 0.002);
  const cuff = (x, y, z) => { const c = Math.hypot(x, z) - 0.0355; return smax(Math.abs(c) - 0.0035, Math.abs(y - 0.0115) - 0.009, 0.002); };
  const sh = shoe({ hi: 0.0, w: 1.0, sole: 0.02, tongue: 0, toe: 0.003, cap: 0.4 });
  const foot = (x, y, z) => { let d = smin(sh.upper(x, y, z), sh.sole(x, y, z), 0.004) - 0.0015; const h = Math.hypot(y - 0.0, z) - 0.0425; d = smax(d, -Math.max(h, Math.abs(Math.abs(x) - 0.045) - 0.012), 0.002); return smax(d, -(Math.hypot(x, y - 0.0, z) - 0.038), 0.003); };
  const whole = (x, y, z) => { let d = Math.min(core(x, y, z), plates(x, y, z)); if (y > 1.48) d = Math.min(d, helm(x, y, z)); return d; };
  const all = cutsOf(B, ['hips', 'neck', 'shL', 'shR', 'elL', 'elR', 'handL', 'handR', 'thL', 'thR', 'knL', 'knR', 'anL', 'anR']);
  // the shells do not bend: each belongs to one joint
  const rigid = cutsOf(B, ['hips', 'shL', 'shR', 'elL', 'elR', 'thL', 'thR', 'knL', 'knR']).map((c) => c.to[0] === 's' && c.to !== 'spine' ? { ...c, f: (x, y, z) => { const q = armAt(F, x, y, z); return Math.abs(x) > 0.149 && q.y < 0.05 && q.r < 0.115 && (x > 0) === (c.to === 'shL') ? 0.01 : -0.01; } } : c.to[0] === 't' ? { ...c, f: (x, y, z) => { const s = c.to === 'thL' ? 1 : -1; return x * s > 0.004 ? 0.893 + 0.6 * (x * s - tx) - 0.1 * Math.max(0, z) - y : -0.01; } } : c.to[0] === 'k' ? { ...c, f: (x, y, z) => 0.56 - y } : c);
  return {
    info: {},
    pieces: {
      helm: { sd: helm, box: [-0.12, 0.12, 1.5, 1.79, -0.14, 0.14], h: 0.0022, err: 0.0005, tris: 5400, first: 'head', whole, reach: 0.03 },
      visor: { sd: visor, box: [-0.09, 0.09, 1.56, 1.7, 0.0, 0.12], h: 0.0026, err: 0.0005, tris: 900, first: 'head', whole, reach: 0.03 },
      core: { sd: core, box: [-0.56, 0.56, 0.03, 1.62, -0.16, 0.16], h: 0.0043, err: 0.0012, tris: 8200, first: 'spine', cuts: all, join: joinOf(B, [...JOINTS.top, ...JOINTS.legs]), whole, reach: 0.05 },
      plates: { sd: plates, box: [-0.56, 0.56, 0.1, 1.47, -0.16, 0.17], h: 0.0036, err: 0.0008, tris: 12500, first: 'spine', cuts: rigid, whole, reach: 0.05 },
      hand: { sd: hs, box: [-0.06, 0.05, -0.18, 0.035, -0.05, 0.07], h: 0.0022, err: 0.0008, tris: 1200, first: 'handL', reach: 0.03 },
      back: { sd: (x, y, z) => Math.min(plate(x, y, z), cuff(x, y, z)), box: [-0.045, 0.045, -0.09, 0.03, -0.045, 0.045], h: 0.0018, err: 0.0007, tris: 700, first: 'handL', reach: 0.03 },
      foot: { sd: foot, box: sh.box, h: 0.0028, err: 0.0008, tris: 1500, first: 'anL', reach: 0.03 },
    },
  };
}
