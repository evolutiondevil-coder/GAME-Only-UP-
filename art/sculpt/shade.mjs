// Shade: a hood and a mask with only the eyes showing, a wrap jacket under a
// sash, wide trousers tied into shin guards, split-toed shoes; a long scarf and
// a sword across his back.
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, cut, both, grow, near, front, sym, smin, smax, inFrame, toLocal, noise } from './lib.mjs';
import { frames, body, face, hand, borders, cutsOf, joinOf, rolls } from './human.mjs';
import { cloth, band, JOINTS, trunkFolds, sleeveFolds, trousers, shoe, armAt } from './wear.mjs';

export default async function shade() {
  const F = frames(false), B = borders(F), bd = body(F), S = F.head.s;
  const fc = face({ w: 0.98, jaw: 0.35, brow: 1.25, eye: 1.0, open: 0.4, slant: 0.05, nose: 0.95, noseOut: -0.0012 });
  // ------------------------------------------------ head: the hood, the mask, what shows between them
  const open = (x, y, z) => z < 0.02 ? 1 : (Math.hypot(x / 0.0605, (y - 0.1055 - 0.0035 * Math.cos(x * 40)) / 0.0275) - 1) * 0.0275;
  const eyesAt = (x, y, z) => smax(fc.sd(x, y, z), Math.max(open(x, y, z) - 0.012, 0.03 - z), 0.002);
  const hoodH = (x, y, z) => {
    let t = 0.012 + 0.013 * ss(0.0, -0.08, z) + 0.008 * ss(0.15, 0.22, y) + 0.0035 * ss(0.012, 0.004, open(x, y, z));
    const a = Math.atan2(y - 0.1, Math.abs(x)); t += 0.0035 * Math.sin(a * 9 + z * 60 + 1.5 * Math.sin(z * 33)) * ss(0.05, 0.0, z) * ss(0.2, 0.1, y) + 0.0028 * bump(x, 0, 0.004) * ss(0.12, 0.16, y);
    return smax(fc.skin(x, y, z) - t, -open(x, y, z), 0.0035);
  };
  const mask = (x, y, z) => { const top = 0.0885 + 0.05 * Math.abs(x) - 0.0045 * bump(x, 0, 0.012); const f = 0.0062 + 0.0022 * Math.sin(y * 260 + Math.abs(x) * 130) * ss(0.025, 0.045, Math.abs(x)) + 0.0012 * ss(top - 0.006, top - 0.004, y); return smax(fc.sd(x, y, z) - f, Math.max(y - top, 0.012 - z, 0.012 - y), 0.0022); };
  const headH = (x, y, z) => Math.min(hoodH(x, y, z), mask(x, y, z));
  const hoodW = inFrame(F.head, headH);
  // the hood falling on the shoulders; the scarf wound round the neck over it
  const cowl0 = U(0.03, cone([0, 1.43, -0.012], [0, 1.56, 0.0], 0.108, 0.086), ell([0, 1.42, -0.02], [0.135, 0.045, 0.1]));
  const cowl = (x, y, z) => { const a = Math.atan2(z, x); return smax(cowl0(x, y, z) - 0.005 * Math.sin(a * 7 + y * 50 + 1.4 * Math.sin(a * 3)), Math.max(1.385 - y - 0.12 * z, y - 1.58), 0.004); };
  const wrapAt = (y0, tilt, R, r, n, seed) => (x, y, z) => { const a = Math.atan2(z - 0.004, x), q = Math.hypot(x / 1.1, z - 0.004) - R, h = y - y0 - tilt * z - 0.006 * Math.sin(a * 2 + seed); const w = 0.004 * Math.sin(a * n + h * 160 + seed) + 0.0025 * Math.sin(h * 330 + a * 2 + seed); return (Math.hypot(q / 1.0, h / 1.25) - r - w) * 0.8; };
  const scarf0 = (x, y, z) => smin(smin(wrapAt(1.468, -0.16, 0.088, 0.03, 5, 0)(x, y, z), wrapAt(1.445, 0.2, 0.1, 0.027, 6, 2)(x, y, z), 0.006), wrapAt(1.492, 0.1, 0.083, 0.022, 4, 4)(x, y, z), 0.005);
  const knot = U(0.008, ell([0.044, 1.452, -0.108], [0.026, 0.022, 0.018]), ell([0.052, 1.43, -0.104], [0.018, 0.026, 0.014]));
  // its long end: six lengths of cloth, folded lengthways
  const SO = V.add(F.neck.o, [0.045, 0.0, -0.098]), SL = 0.11, SN = 6, st = (i) => SO[1] - SL * i;
  const strip = (x, y, z) => { const t = clamp((SO[1] + 0.02 - y) / (SL * SN + 0.02)), X = x - SO[0], w = mix(0.036, 0.052, Math.sin(Math.min(1, t * 1.6) * 1.57)) * (1 - 0.15 * t), wave = 0.0075 * Math.sin(X * 105 + 3 * Math.sin(t * 5)) * (1 - 0.35 * t) + 0.004 * Math.sin(X * 60 + t * 14); const end = SO[1] - SL * SN + 0.012 + 0.018 * Math.abs(Math.sin(X * 90)) * 1 + 0.4 * X; return smax(smax(Math.abs(z - SO[2] - wave) - 0.0038, Math.abs(X) - w, 0.003), Math.max(end - y, y - SO[1] - 0.02), 0.002) * 0.72; };
  const SB = []; for (let i = 1; i < SN; i++) SB.push({ a: 's' + (i - 1), b: 's' + i, R: 0.045, d: (x, y) => st(i) - y });
  // ------------------------------------------------ the jacket: wrapped over, its edge a thick band; sleeves into the forearm guards
  const sl = sleeveFolds(F, { seed: 61, cuff: -0.32, amp: 1.7 }), tj = trunkFolds({ seed: 62, hem: 1.12, amp: 1.5 });
  const edge = (x, y) => (x - (y - 1.375) * 0.52 + 0.012) * 0.88;                             // (> 0: the upper layer)
  const jacket = cloth(bd, (x, y, z) => {
    const q = armAt(F, x, y, z);
    if (q.r < 0.13 && q.y < 0.03) return 0.0115 + 0.0125 * ss(-0.02, -0.2, q.y) * ss(-0.33, -0.29, q.y) + sl(x, y, z);
    let t = 0.0135 + tj(x, y, z);
    if (z > 0) { const e = edge(x, y); t += 0.0055 * ss(-0.0015, 0.0015, e) + 0.0035 * ss(0.0205, 0.0185, e) * ss(-0.0015, 0.0015, e); const e2 = edge(-x, y); if (e < 0) t += 0.003 * ss(0.0205, 0.0185, e2); }
    return t;
  }, (x, y, z) => { const q = armAt(F, x, y, z); return q.r < 0.13 && q.y < 0 ? -0.36 - q.y : Math.max(1.02 - y, y - 1.47); }, 0.004);
  // the skirt of it below the sash, slit at the sides
  const R = (y, a) => 0.163 + 0.115 * (1.06 - y) + 0.0075 * Math.sin(a * 11 + 1.5 * Math.sin(a * 3)) * ss(1.04, 0.86, y);
  const skirt = (x, y, z) => { const a = Math.atan2(z / 0.72, x), q = Math.hypot(x, z / 0.72) - R(y, a); return smax(Math.abs(q * 0.8) - 0.0042, Math.max(0.852 + 0.012 * Math.sin(a * 5) - y, y - 1.09, (0.007 + 0.07 * (1.02 - y)) - Math.abs(z + 0.012) - (y > 1.0 ? 1 : 0)), 0.003); };
  const sash0 = band(bd, 1.105, 0.034, 0.0275, 0.008), sash = (x, y, z) => { const d = sash0(x, y, z); return d > 0.03 ? d : d - 0.0035 * Math.sin(y * 210 + 1.6 * Math.sin(Math.atan2(z, x) * 2 + 1)); };
  const knotS = U(0.006, ell([0.058, 1.1, 0.127], [0.026, 0.021, 0.016]), oval([0.05, 1.088, 0.132], [0.03, 0.965, 0.137], 0.017, 0.022, [0, 0, 1], 0.32), oval([0.066, 1.088, 0.13], [0.092, 0.99, 0.128], 0.016, 0.02, [0, 0, 1], 0.32));
  const pouch = U(0.003, box([-0.112, 1.095, 0.098], [0.026, 0.028, 0.017], 0.008), box([-0.113, 1.11, 0.1], [0.028, 0.013, 0.019], 0.006));
  // ------------------------------------------------ trousers, wide to the knee, tied into the guards
  const pants = trousers(F, bd, { t: 0.02, R0: 0.0785, R1: 0.066, hem: 0.385, seed: 66, amp: 1.9, top: 1.06 });
  // the guards (each in its joint's frame, the left side): plates with rims and cords
  const guard = (y0, y1, r0, r1, n) => { const c = cone([0, y0, 0], [0, y1, 0], r0, r1), hi = Math.max(y0, y1), lo = Math.min(y0, y1), L = hi - lo; return (x, y, z) => { const d = c(x, y, z), u = (hi - y) / L * n, f = u - Math.floor(u); let t = 0.0035 * (1 - f) + 0.0028 * bump(Math.min(y - lo, hi - y), 0.002, 0.0045); t += 0.0035 * bump(Math.atan2(x, z), 0, 0.16); return smax(smax(d - t, Math.max(lo - y, y - hi), 0.002), -(d + 0.0035), 0.0015); }; };
  const cords = (r, ys) => U(0, ...ys.map(([y, k]) => (x, y2, z) => { const q = Math.hypot(x, z) - r - k; return Math.hypot(q, y2 - y + 0.01 * Math.sin(Math.atan2(z, x))) - 0.0035; }));
  const fore0 = guard(-0.045, -0.222, 0.0465, 0.037, 3), fore = (x, y, z) => smax(fore0(x, y, z), -0.03 - x, 0.002), foreC = cords(0.043, [[-0.09, 0.003], [-0.17, -0.0015]]);
  const shin0 = guard(-0.075, -0.385, 0.0655, 0.051, 4), shin = (x, y, z) => smax(shin0(x, y, z), -0.036 - z, 0.002), shinC = cords(0.063, [[-0.15, 0.002], [-0.3, -0.006]]);
  const calf0 = cone([0, -0.09, 0], [0, -0.4, 0], 0.0605, 0.0445), calf = (x, y, z) => calf0(x, y, z) - 0.0035 * Math.abs(Math.sin(y * 62 + 0.5 * Math.sin(Math.atan2(x, z)))) * ss(0.0, -0.03, z);
  const knee0 = ell([0, 0.0, 0.012], [0.062, 0.064, 0.066]), knee = (x, y, z) => smax(smax(knee0(x, y, z) - 0.004 * bump(x, 0, 0.006) - 0.003 * bump(Math.hypot(x, y), 0.048, 0.004), 0.034 - z, 0.003), -knee0(x, y, z) - 0.005, 0.002);
  // ------------------------------------------------ hands, the split-toed shoes, the sword
  const hs = hand(1), wr = cone([0, -0.004, 0], [0, 0.05, 0], 0.027, 0.0305);
  const glove = (x, y, z) => { const d = smin(hs(x, y, z), wr(x, y, z), 0.012) - 0.0021; return d - (y > -0.02 ? 0.0024 * Math.abs(Math.sin(y * 170 + 0.4 * Math.sin(Math.atan2(z, x)))) : 0) - 0.0032 * ss(0.002, -0.001, Math.max(Math.abs(z) - 0.024, Math.abs(y + 0.05) - 0.02)) * ss(0.0, 0.006, x); };
  const sh = shoe({ hi: 0.062, w: 0.98, sole: 0.0165, shaft: 0.047, tongue: 0, cap: 0 });
  const tabi = (x, y, z) => { let d = sh.upper(x, y, z) - 0.0024 * Math.abs(Math.sin(y * 150 + z * 40)) * ss(-0.01, 0.01, y); return smax(d, -smax(Math.abs(x + 0.012 + (z - 0.1) * 0.12) - 0.0022, 0.094 - z, 0.002), 0.004); };
  const katana = {
    saya: (x, y, z) => { const c = 0.02 * (y * y) * 4; return U(0.002, oval([0, 0.2, 0], [0, -0.42, 0], 0.0185, 0.016, [1, 0, 0], 0.62))(x, y, z + c - 0.0) - 0.0028 * ss(0.004, 0.002, Math.min(Math.abs(y - 0.155), Math.abs(y - 0.1), Math.abs(y + 0.4) - 0.01)); },
    tsuba: (x, y, z) => smax(Math.hypot(x * 1.12, z) - 0.034 + 0.003 * Math.cos(Math.atan2(z, x) * 4), Math.abs(y - 0.212) - 0.0042, 0.0016),
    grip: (x, y, z) => { const o = oval([0, 0.216, 0], [0, 0.44, 0], 0.0162, 0.0158, [1, 0, 0], 0.74)(x, y, z), a = Math.atan2(z, x * 1.3); const w = Math.max(Math.sin(a * 2 + y * 175), Math.sin(-a * 2 + y * 175)); return smax(o - 0.0016 * ss(-0.1, 0.55, w) - 0.003 * ss(0.432, 0.436, y) - 0.002 * ss(0.226, 0.222, y), y - 0.449, 0.003); },
  };
  const skinAll = inFrame(F.head, eyesAt);
  const whole = (x, y, z) => { let d = Math.min(jacket(x, y, z), bd(x, y, z)); if (y > 1.36) d = Math.min(d, hoodW(x, y, z), cowl(x, y, z), scarf0(x, y, z), skinAll(x, y, z)); if (y < 1.16) d = Math.min(d, sash(x, y, z), skirt(x, y, z), pants(x, y, z)); return d; };
  const J = joinOf(B, JOINTS.top), JL = joinOf(B, JOINTS.legs);
  const l = (o) => ({ h: 0.0028, err: 0.0009, reach: 0.03, ...o });
  return {
    info: { eye: fc.eye, mouth: fc.mouth, nose: fc.nose },
    pieces: {
      head: { sd: skinAll, box: [-0.1, 0.1, 1.58, 1.68, 0.02, 0.15], h: 0.002, err: 0.0005, tris: 1800, first: 'head', whole, reach: 0.04 },
      hood: { sd: hoodW, box: [-0.13, 0.13, 1.5, 1.81, -0.16, 0.16], h: 0.0026, err: 0.0007, tris: 4600, first: 'head', join: joinOf(B, JOINTS.head), whole, reach: 0.05 },
      cowl: { sd: cowl, box: [-0.17, 0.17, 1.36, 1.6, -0.16, 0.13], h: 0.0042, err: 0.0013, tris: 1500, first: 'spine', cuts: cutsOf(B, ['neck', 'head']), join: joinOf(B, JOINTS.head), whole },
      scarf: { sd: (x, y, z) => smin(scarf0(x, y, z), knot(x, y, z), 0.006), box: [-0.15, 0.15, 1.38, 1.54, -0.15, 0.14], h: 0.0031, err: 0.001, tris: 3200, first: 'neck', whole, reach: 0.05 },
      tail: { sd: strip, box: [SO[0] - 0.07, SO[0] + 0.07, SO[1] - SL * SN - 0.03, SO[1] + 0.03, SO[2] - 0.03, SO[2] + 0.03], h: 0.0026, err: 0.0011, tris: 2400, first: 's0', cuts: SB.map((b) => ({ from: b.a, to: b.b, f: b.d })), join: joinOf(SB, ['s0', 's1', 's2', 's3', 's4', 's5']), reach: 0.02 },
      jacket: { sd: jacket, box: [-0.52, 0.52, 1.0, 1.5, -0.16, 0.16], h: 0.004, err: 0.0012, tris: 5200, first: 'spine', cuts: cutsOf(B, ['shL', 'shR', 'elL', 'elR']), join: J, whole },
      skirt: { sd: skirt, box: [-0.21, 0.21, 0.83, 1.1, -0.16, 0.16], h: 0.0036, err: 0.0011, tris: 2400, first: 'hips', cuts: cutsOf(B, ['thL', 'thR']), join: JL, whole },
      sash: { sd: (x, y, z) => Math.min(sash(x, y, z), knotS(x, y, z), pouch(x, y, z)), box: [-0.19, 0.19, 0.93, 1.16, -0.15, 0.16], h: 0.003, err: 0.001, tris: 2600, first: 'spine', whole },
      pants: { sd: pants, box: [-0.23, 0.23, 0.15, 1.08, -0.17, 0.16], h: 0.0045, err: 0.0015, tris: 4200, first: 'hips', cuts: cutsOf(B, ['thL', 'thR', 'knL', 'knR']), join: JL, whole },
      fore: l({ sd: (x, y, z) => Math.min(fore(x, y, z), foreC(x, y, z)), box: [-0.062, 0.062, -0.24, -0.03, -0.062, 0.062], tris: 1300, first: 'elL' }),
      shin: l({ sd: (x, y, z) => Math.min(shin(x, y, z), shinC(x, y, z), knee(x, y, z), calf(x, y, z)), box: [-0.08, 0.08, -0.4, 0.08, -0.08, 0.09], tris: 2400, first: 'knL' }),
      hand: l({ sd: glove, box: [-0.06, 0.055, -0.18, 0.06, -0.05, 0.07], h: 0.0022, tris: 1200, first: 'handL' }),
      shoe: l({ sd: tabi, box: sh.box, tris: 1300, first: 'anL', whole: (x, y, z) => Math.min(tabi(x, y, z), sh.sole(x, y, z)) }),
      sole: l({ sd: sh.sole, box: sh.box, tris: 500, first: 'anL' }),
      saya: l({ sd: katana.saya, box: [-0.03, 0.03, -0.46, 0.22, -0.06, 0.03], tris: 700, first: 'kat' }),
      tsuba: l({ sd: katana.tsuba, box: [-0.045, 0.045, 0.2, 0.225, -0.045, 0.045], h: 0.002, tris: 400, first: 'kat' }),
      grip: l({ sd: katana.grip, box: [-0.03, 0.03, 0.21, 0.46, -0.03, 0.03], h: 0.0018, err: 0.0006, tris: 1600, first: 'kat' }),
    },
  };
}
