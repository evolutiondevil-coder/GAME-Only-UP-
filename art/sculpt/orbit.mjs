// Orbit: an astronaut. A padded white suit with ribbed joints, hard shoulder,
// chest and knee plates, a round helmet with a gold visor, a life-support pack.
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, cut, both, grow, near, front, sym, smin, smax, inFrame, toLocal, noise } from './lib.mjs';
import { frames, body, hand, borders, cutsOf, joinOf, rolls } from './human.mjs';
import { cloth, band, JOINTS, trunkFolds, sleeveFolds, trousers, shoe, armAt } from './wear.mjs';

export default async function orbit() {
  const F = frames(false), B = borders(F), bd = body(F, { bulk: 0.012 }), S = F.head.s, tx = F.thL.o[0];
  // ------------------------------------------------ the helmet (the head's frame)
  const C = [0, 0.115, -0.004], sph = ell(C, [0.1385, 0.1415, 0.1425]);
  const win = (x, y, z) => { const X = Math.abs(x), Y = y - 0.118; return z < -0.02 ? 0.1 : (Math.pow(Math.pow(X / 0.107, 3) + Math.pow(Math.abs(Y) / 0.0735, 3), 1 / 3) - 1) * 0.0735; };
  const helmH = (x, y, z) => {
    const X = Math.abs(x), s0 = sph(x, y, z), w = win(x, y, z); let d = s0 - 0.0035 - 0.0045 * bump(w, 0.006, 0.0075) * 1.4;
    d = smax(d, -Math.max(w, -(s0 + 0.006)), 0.002);
    d -= 0.0035 * ss(0.0175, 0.0145, X) * ss(0.02, -0.01, z - 0.4 * (y - 0.2)) * (s0 > -0.01 ? 1 : 0);
    const can = smax(Math.hypot(y - 0.112, z + 0.01) - 0.0385, Math.abs(X - 0.143) - 0.0145, 0.005), rim = smax(Math.abs(Math.hypot(y - 0.112, z + 0.01) - 0.026) - 0.0035, X - 0.1605, 0.0015);
    d = smin(d, smax(can, -Math.max(Math.hypot(y - 0.112, z + 0.01) - 0.0215, 0.153 - X), 0.0015), 0.004); d = Math.min(d, Math.max(rim, 0.14 - X));
    const lamp = box([0.1, 0.216, 0.055], [0.0165, 0.0125, 0.02], 0.006); d = smin(d, lamp(X, y, z), 0.004);
    return smax(d, 0.004 - y, 0.004);
  };
  const visorH = (x, y, z) => smax(smax(sph(x, y, z) - 0.0012, win(x, y, z) - 0.006, 0.002), -(sph(x, y, z) + 0.012), 0.002);
  const helm = inFrame(F.head, helmH), visor = inFrame(F.head, visorH);
  const collar = (x, y, z) => { const q = Math.hypot(x, z + 0.004), rr = (y0, R, r, h) => Math.max(Math.hypot((q - R) / 1, Math.max(0, Math.abs(y - y0 + 0.12 * z) - h)) - r, -1); return U(0.003, (a, b, c) => rr(1.478, 0.102, 0.017, 0.006), (a, b, c) => rr(1.505, 0.1045, 0.0095, 0.004), (a, b, c) => rr(1.522, 0.1, 0.0065, 0.002))(x, y, z); };
  // ------------------------------------------------ the suit: padded, quilted at the sides, ribbed at the joints
  const sl = sleeveFolds(F, { seed: 71, cuff: -0.4, amp: 0.9 }), tj = trunkFolds({ seed: 72, hem: 1.0, amp: 1.1 });
  const ribs = (v, c, h, n, a) => { const m = ss(h, h * 0.86, Math.abs(v - c)); return m * (a * (0.35 + 0.65 * Math.abs(Math.sin((v - c) / h * n * Math.PI / 2)))); };
  const top = cloth(bd, (x, y, z) => {
    const q = armAt(F, x, y, z);
    if (q.r < 0.14 && q.y < 0.03) { const j = ss(0.052, 0.045, Math.abs(q.y + 0.28)); return mix(0.0245 + 0.004 * ss(-0.1, -0.2, q.y) + sl(x, y, z), 0.0155, j) + ribs(q.y, -0.28, 0.05, 5, 0.0125) + ribs(q.y, -0.045, 0.022, 2, 0.006); }
    const X = Math.abs(x); let t = 0.0275 + 0.005 * bump(y, 1.12, 0.07) + tj(x, y, z) - 0.006 * ss(1.36, 1.42, y);
    if (X > 0.1 && y < 1.26) t += 0.0045 * Math.abs(Math.sin((y - 0.98) * 72)) * ss(0.1, 0.125, X) - 0.002;
    return t;
  }, (x, y, z) => { const q = armAt(F, x, y, z); return q.r < 0.14 && q.y < 0 ? -0.505 - q.y : Math.max(0.95 - y, y - 1.475); }, 0.005);
  const legs0 = trousers(F, bd, { t: 0.0215, R0: 0.08, R1: 0.0775, hem: 0.12, seed: 73, amp: 1.0, top: 1.05 });
  const legs = (x, y, z) => { let t = 0; const u = Math.abs(x) - tx; if (y < 0.88) { t += ribs(y, 0.5, 0.05, 5, 0.012) * 1 - 0.006 * ss(0.05, 0.045, Math.abs(y - 0.5)) + ribs(y, 0.185, 0.034, 3, 0.009); if (u > 0.02 && y > 0.62) { const e = Math.max(Math.abs(z - 0.004) - 0.047, y - 0.8, 0.665 - y); t += 0.0165 * ss(0.004, -0.004, e) + 0.004 * ss(0.0015, -0.0015, Math.max(Math.abs(z - 0.004) - 0.05, y - 0.806, 0.766 - y)); } } return legs0(x, y, z) - t; };
  // ------------------------------------------------ hard parts on the trunk: the chest unit, the harness, the belt, hoses, the pack
  const tilt = { o: [0, 1.325, 0.118], X: [1, 0, 0], Y: V.norm([0, 1, -0.13]), Z: V.norm([0, 0.13, 1]), s: 1 };
  const chestF = (x, y, z) => { const X = Math.abs(x); let d = box([0, 0, 0.005], [0.108, 0.062 - 0.0, 0.027], 0.017)(x, y, z); d = smax(d, X * 0.8 + Math.abs(y) * 0.6 - 0.108, 0.006); d = smin(d, box([0, -0.092, 0.012], [0.041, 0.031, 0.023], 0.009)(x, y, z), 0.006); const f = z - 0.03; d = smax(d, -Math.max(box([0, 0.02, 0.034], [0.042, 0.021, 0.005], 0.003)(x, y, z), -1), 0.0012); d = Math.min(d, ...[-1, 0, 1].map((i) => smax(Math.hypot(X - 0.071, y - i * 0.021 - 0.002) - 0.0072, Math.abs(z - 0.033) - 0.0055, 0.0015))); d = smax(d, -Math.max(Math.abs(y + 0.0125) - 0.001, f * -1 - 0.002, X - 0.055), 0.0008); return Math.min(d, smax(Math.hypot(x, y + 0.092) - 0.0195, Math.abs(z - 0.036) - 0.005, 0.0015)); };
  const chest = inFrame(tilt, chestF);
  const pack = (x, y, z) => { const X = Math.abs(x); let d = box([0, 1.265, -0.196], [0.148, 0.202, 0.072], 0.034)(x, y, z); d = smin(d, box([0, 1.42, -0.2], [0.112, 0.062, 0.078], 0.03)(x, y, z), 0.012); d -= 0.007 * ss(0.002, -0.002, Math.max(X - 0.098, Math.abs(y - 1.25) - 0.115)) * ss(-0.24, -0.255, z) * (1 - 0.8 * ss(0.0016, 0.0008, Math.abs(((y - 1.25) / 0.038) % 1) * 0.038 - 0.0) * 0); d = smax(d, -Math.max(Math.abs(y - 1.392) - 0.0022, -(z + 0.24)), 0.002);
    const tank = cone([0.128, 1.1, -0.232], [0.128, 1.39, -0.232], 0.0325, 0.0325)(X, y, z) - 0.0035 * ss(0.006, 0.004, Math.abs(Math.abs(y - 1.245) - 0.085)); d = smin(d, tank, 0.004);
    const noz = smax(cone([0.078, 1.065, -0.196], [0.078, 1.015, -0.2], 0.026, 0.0395)(X, y, z), 1.02 - y, 0.002); d = smin(d, smax(noz, -cone([0.078, 1.04, -0.2], [0.078, 1.0, -0.2], 0.018, 0.034)(X, y, z), 0.002), 0.004);
    return Math.min(d, cone([0.088, 1.46, -0.21], [0.088, 1.63, -0.216], 0.0045, 0.0026)(x, y, z), ball([0.088, 1.634, -0.216], 0.0072)(x, y, z), cone([0.062, 1.46, -0.21], [0.062, 1.56, -0.213], 0.004, 0.0026)(x, y, z), ell([-0.075, 1.492, -0.2], [0.036, 0.0135, 0.036])(x, y, z)); };
  const surf = (P) => P;                                                                 // the harness runs over the suit
  const over = (x, y, off) => { let z = 0.3; for (let i = 0; i < 60; i++) { const d = top(x, y, z); if (d < 1e-4) break; z -= Math.max(0.8 * d, 1e-4); if (z < -0.02) break; } return z + off; };
  const hose = (s) => { const P = [[s * 0.03, 1.232, 0.166], [s * 0.075, 1.19, 0.172], [s * 0.135, 1.2, 0.142], [s * 0.183, 1.235, 0.075], [s * 0.192, 1.262, 0.0], [s * 0.168, 1.28, -0.085], [s * 0.142, 1.29, -0.15]], c = curve(P.map((p) => [...p, 0.0118]), 5), f = path(c); let L = [0]; for (let i = 1; i < c.length; i++) L.push(L[i - 1] + V.len(V.sub(c[i], c[i - 1]))); return (x, y, z) => { const d = f(x, y, z); if (d > 0.01) return d; let b = 0, m = 1; for (let i = 0; i < c.length; i++) { const e = Math.hypot(x - c[i][0], y - c[i][1], z - c[i][2]); if (e < m) { m = e; b = i; } } const j = Math.min(c.length - 2, b), t = V.norm(V.sub(c[j + 1], c[j])), u = L[j] + V.dot([x - c[j][0], y - c[j][1], z - c[j][2]], t); return d - 0.0014 * Math.sin(u * 520); }; };
  const strapF = (s) => (x, y, z) => { if (x * s < 0.02) return 0.05; const X = x * s, cx = 0.088 + 0.09 * Math.max(0, 1.36 - y) * 0 + 0.018 * ss(1.2, 1.4, y), d = top(x, y, z); return Math.max(smax(d - 0.0075, Math.abs(X - cx) - 0.0165, 0.0025), -(d + 0.004), 1.02 - y, y - 1.5); };
  const beltS = band(top, 1.035, 0.0175, 0.0085, 0.003);
  const bk = box([0, 1.035, 0.136], [0.03, 0.021, 0.0085], 0.005);
  const pch = (x, y, z) => Math.min(box([0.128, 1.0, 0.092], [0.03, 0.034, 0.02], 0.009)(x, y, z), box([-0.128, 1.0, 0.092], [0.03, 0.034, 0.02], 0.009)(x, y, z));
  const S1 = strapF(1), S2 = strapF(-1), h1 = hose(1), h2 = hose(-1);
  const gear = (x, y, z) => Math.min(chest(x, y, z), collar(x, y, z), S1(x, y, z), S2(x, y, z), h1(x, y, z), h2(x, y, z), beltS(x, y, z), bk(x, y, z), pch(x, y, z));
  // ------------------------------------------------ plates in the joints' frames (the left side)
  const sp0 = ell([0.012, -0.02, 0], [0.0905, 0.088, 0.093]), should = (x, y, z) => { const d = sp0(x, y, z); return Math.max(smax(d - 0.0035 * bump(y, -0.058, 0.008), -0.066 - y + 0.25 * Math.min(0, x), 0.004), -(d + 0.007)); };
  const fc0 = cone([0, -0.085, 0], [0, -0.2, 0], 0.0665, 0.0565), fore = (x, y, z) => { const d = fc0(x, y, z); let k = smax(d - 0.003 * bump(Math.min(-0.082 - y, y + 0.203), 0.004, 0.005), Math.max(y + 0.082, -0.203 - y), 0.003); k = smin(k, box([0.056, -0.142, 0.012], [0.0165, 0.034, 0.024], 0.006)(x, y, z), 0.004); return smax(k, -(d + 0.006), 0.002); };
  const cuffR = ring([0, -0.226, 0], [0, 1, 0], 0.0485, 0.0115);
  const kn0 = ell([0, -0.004, 0.006], [0.0745, 0.079, 0.0885]), kneeP = (x, y, z) => { const d = kn0(x, y, z); return Math.max(smax(smax(d + 0.0035 * ss(0.0022, 0.0008, Math.abs(Math.abs(y + 0.004) - 0.024)), 0.045 - z, 0.004), -(d + 0.008), 0.002)); };
  const hs0 = hand(1, { k: 1.17, curl: 1.1 }), hs = (x, y, z) => smin(hs0(x, y, z) - 0.0042 - 0.0014 * Math.sin(y * 150) * ss(-0.1, -0.11, y), cone([0, 0.0, 0], [0, 0.035, 0], 0.036, 0.0425)(x, y, z), 0.01) - 0.0045 * ss(0.002, -0.002, Math.max(Math.abs(z) - 0.028, Math.abs(y + 0.054) - 0.025)) * ss(0, 0.006, x);
  const sh = shoe({ hi: 0.085, w: 1.24, sole: 0.036, shaft: 0.057, tongue: 0, toe: 0.014, tread: 1.6 });
  const boot = (x, y, z) => { let d = sh.upper(x, y, z); d -= 0.0055 * bump(y, 0.058, 0.0125) + 0.0045 * ss(0.082, 0.086, z) + 0.0045 * ss(-0.042, -0.046, z) * ss(0.03, 0.024, y) + 0.0055 * ss(0.002, -0.002, Math.max(Math.abs(z - 0.034 - 0.3 * y) - 0.0125, -0.05 - y)) * ss(0.02, 0.0, y); return d; };
  const whole = (x, y, z) => { let d = Math.min(top(x, y, z), legs(x, y, z)); if (y > 0.95) d = Math.min(d, gear(x, y, z)); if (y > 1.0 && z < -0.05) d = Math.min(d, pack(x, y, z)); if (y > 1.48) d = Math.min(d, helm(x, y, z)); return d; };
  const J = joinOf(B, JOINTS.top), JL = joinOf(B, JOINTS.legs), l = (o) => ({ h: 0.0028, err: 0.0008, reach: 0.03, ...o });
  return {
    info: {},
    pieces: {
      helm: { sd: helm, box: [-0.19, 0.19, 1.51, 1.81, -0.18, 0.18], h: 0.0032, err: 0.0006, tris: 4600, first: 'head', whole, reach: 0.03 },
      visor: { sd: visor, box: [-0.14, 0.14, 1.54, 1.76, 0, 0.17], h: 0.0042, err: 0.0004, tris: 1000, first: 'head', reach: 0.02 },
      top: { sd: top, box: [-0.62, 0.62, 0.93, 1.5, -0.18, 0.18], h: 0.0045, err: 0.0013, tris: 6400, first: 'spine', cuts: cutsOf(B, ['hips', 'shL', 'shR', 'elL', 'elR']), join: J, whole },
      legs: { sd: legs, box: [-0.25, 0.25, 0.1, 1.07, -0.18, 0.17], h: 0.0046, err: 0.0013, tris: 5200, first: 'hips', cuts: cutsOf(B, ['thL', 'thR', 'knL', 'knR']), join: JL, whole },
      gear: { sd: gear, box: [-0.23, 0.23, 0.95, 1.55, -0.2, 0.21], h: 0.0036, err: 0.0009, tris: 6400, first: 'spine', whole, reach: 0.05 },
      pack: { sd: pack, box: [-0.18, 0.18, 1.0, 1.66, -0.32, -0.1], h: 0.0038, err: 0.0008, tris: 3000, first: 'spine', reach: 0.05 },
      should: l({ sd: should, box: [-0.09, 0.11, -0.12, 0.08, -0.1, 0.1], h: 0.0036, tris: 700, first: 'shL' }),
      fore: l({ sd: (x, y, z) => Math.min(fore(x, y, z), cuffR(x, y, z)), box: [-0.075, 0.08, -0.245, -0.07, -0.075, 0.075], tris: 1200, first: 'elL' }),
      knee: l({ sd: kneeP, box: [-0.085, 0.085, -0.09, 0.085, 0.03, 0.1], tris: 600, first: 'knL' }),
      hand: l({ sd: hs, box: [-0.075, 0.065, -0.21, 0.08, -0.065, 0.085], h: 0.0026, tris: 1300, first: 'handL' }),
      shoe: l({ sd: boot, box: sh.box, h: 0.0032, tris: 1300, first: 'anL', whole: (x, y, z) => Math.min(boot(x, y, z), sh.sole(x, y, z)) }),
      sole: l({ sd: sh.sole, box: sh.box, h: 0.003, tris: 900, first: 'anL' }),
    },
  };
}
