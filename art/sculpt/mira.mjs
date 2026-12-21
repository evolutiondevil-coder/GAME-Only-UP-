// Mira: a climber. Sleek hair pulled back under a headband into a high
// ponytail, a fitted tank top, wrapped wrists and fingerless gloves, cargo
// capris with a chalk bag on the belt, knee pads, trail shoes.
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, cut, both, grow, near, front, sym, smin, smax, inFrame, toLocal, noise } from './lib.mjs';
import { frames, body, face, hand, borders, cutsOf, joinOf, rolls } from './human.mjs';
import { cloth, band, armhole, hairline, cap, JOINTS, seeded, trunkFolds, trousers, shoe, lock, locks, skin, armAt } from './wear.mjs';

export const TAIL = { n: 6, len: 0.068, at: [0, 0.206, -0.112] };
export default async function mira() {
  const F = frames(true), B = borders(F, true), bd = body(F, { f: true }), S = F.head.s;
  const fc = face({ f: true, jaw: 0.14, eye: 1.08, open: 0.45, slant: 0.05, lips: 1.22, nose: 1.06, w: 0.945, smile: 0.0018, cheek: 1.05 }), headW = inFrame(F.head, fc.sd);
  const skinAll = (x, y, z) => (y > 1.36 ? smin(headW(x, y, z), bd(x, y, z), 0.012) : bd(x, y, z));
  // ------------------------------------------------ the tank top
  const tr = trunkFolds({ seed: 5, hem: 0.985, amp: 0.55 }), hole = armhole(F, 0.062, 0.118, 0.006, -0.045);
  const neckline = (x, y, z) => { const X = Math.abs(x); return y - (z > -0.01 ? 1.3 + 9 * X * X + 0.05 * ss(0.05, 0.075, X) : 1.375 + 3 * X * X) ; };
  const tk = (x, y, z) => Math.max(0.965 - y, neckline(x, y, z) * 0.8, hole(x, y, z), y - 1.47);
  const tank0 = cloth(bd, (x, y, z) => 0.0062 + tr(x, y, z), tk, 0.003, 0.0022, 0.0105);
  // ------------------------------------------------ capris, their pockets; the belt and what hangs on it
  const cap0 = trousers(F, bd, { t: 0.0105, R0: 0.0625, R1: 0.0575, hem: 0.255, seed: 8, amp: 1.25, stack: 1.4 });
  const pocket = (x, y, z) => { if (y > 0.82 || y < 0.62) return 0; const X = Math.abs(x) - F.thL.o[0]; if (X < 0.02) return 0; const e = Math.max(Math.abs(z - 0.004) - 0.046, y - 0.785, 0.655 - y), fl = Math.max(Math.abs(z - 0.004) - 0.049, y - 0.79, 0.748 - y); return 0.0125 * ss(0.003, -0.004, e) + 0.0045 * ss(0.0015, -0.0015, fl) - 0.0025 * bump(z, 0.004, 0.006) * ss(0.0, -0.004, e) * (y < 0.745 ? 1 : 0); };
  const capris = (x, y, z) => cap0(x, y, z) - pocket(x, y, z) - 0.004 * bump(y, 0.262, 0.008);
  const strap = band(cap0, 0.806, 0.009, 0.0042, 0.002), belt = band(bd, 1.008, 0.0145, 0.0165, 0.0025);
  const buckle = box([0, 1.008, 0.108], [0.022, 0.0165, 0.006], 0.003);
  const BC = [-0.108, 0.985, -0.098];
  const bag = U(0.004, cone([BC[0], BC[1] - 0.052, BC[2] - 0.004], [BC[0], BC[1] + 0.03, BC[2]], 0.037, 0.041), ring([BC[0], BC[1] + 0.034, BC[2]], [0, 1, 0], 0.041, 0.0065), ring([BC[0], BC[1] - 0.04, BC[2]], [0, 1, 0], 0.0415, 0.0035));
  const bagIn = cone([BC[0], BC[1] + 0.02, BC[2]], [BC[0], BC[1] + 0.09, BC[2]], 0.033, 0.033);
  const kit = (x, y, z) => Math.min(belt(x, y, z), buckle(x, y, z), smax(bag(x, y, z), -bagIn(x, y, z), 0.003), strap(x, y, z));
  // knee pads (the knee's own frame): a hard shell with a rim and ridges
  const kp0 = U(0.012, ell([0, 0.018, 0.026], [0.052, 0.05, 0.04]), ell([0, -0.05, 0.022], [0.045, 0.05, 0.036]));
  const pad = (x, y, z) => { const d = kp0(x, y, z), rim = Math.abs(d); return smax(smax(d - 0.003 + 0.0032 * ss(0.0016, 0, Math.abs(Math.abs(y + 0.012) - 0.018) - 0.0014) * ss(0.045, 0.03, Math.abs(x)), 0.012 - z, 0.004), -kp0(x, y, z + 0.012) - 0.004, 0.003); };
  // ------------------------------------------------ hands: wraps up the wrist, half-finger gloves
  const hs = hand(1, { k: 0.9 }), wrist = cone([0, 0.0, 0], [0, 0.075, 0], 0.0245, 0.0278);
  const glove = (x, y, z) => { const wrapd = y > -0.012 ? 0.0032 + 0.0026 * Math.abs(Math.sin(y * 190 + 0.35 * Math.sin(Math.atan2(z, x) + 0.5))) : 0; const w = 0.0024 + 0.0013 * bump(y, -0.088, 0.004) + wrapd; return smax(smin(hs(x, y, z), wrist(x, y, z), 0.012) - w, Math.max(-0.0905 - y, y - 0.062), 0.0014); };
  const handSd = (x, y, z) => Math.min(hs(x, y, z), glove(x, y, z));
  const sh = shoe({ hi: 0.034, w: 0.93, sole: 0.032, shaft: 0.041, tread: 1, toe: 0.002 }), lace = sh.lace(6, 0.0025), bow = sh.bow(0.0023);
  // ------------------------------------------------ hair: swept back to the tie; the headband over it
  const T = [0, 0.206, -0.088], AX = V.norm(V.sub(T, [0, 0.11, 0.0])), U1 = [1, 0, 0], U2 = V.cross(AX, U1);
  const sweep = (x, y, z) => { const p = [x, y - 0.11, z]; return Math.atan2(V.dot(p, U1), V.dot(p, U2)); };
  const line = hairline({ front: 0.17, side: 0.094, back: 0.03, temple: -0.008 });
  const bandAt = (x, y, z) => Math.abs(y - (0.141 + 0.27 * z)) - 0.0125;
  const thick = (x, y, z) => { const a = sweep(x, y, z), g = Math.sin(a * 26 + 2 * Math.sin(a * 7)); return 0.0052 + 0.0055 * ss(0.12, 0.2, y) + 0.0011 * g + 0.0042 * ss(0.0014, -0.0014, bandAt(x, y, z)); };
  const L2 = (x, y, z) => Math.max(line(x, y, z), -bandAt(x, y, z) * 0.9);
  const shell = cap(fc, L2, thick, 0.002);
  const L = [], rnd = seeded(91);
  for (const s of [1, -1]) for (let i = 0; i < 2; i++) {     // strands that got away at the temples
    const a = skin(fc.skin, [0, 0.1, 0], [s * 0.86, 0.36 - i * 0.05, 0.62 - i * 0.12]), b = skin(fc.skin, [0, 0.09, 0], [s * 0.95, -0.02 - i * 0.1, 0.66 - 0.16 * i]), c = skin(fc.skin, [0, 0.08, 0], [s * 0.86, -0.42 - 0.16 * i, 0.74 - 0.2 * i]);
    L.push(lock([[...a, 0.0052 - 0.002 * i], [b[0] + s * 0.007, b[1], b[2] + 0.006, 0.0046 - 0.0018 * i], [c[0] + s * (0.004 + 0.004 * i), c[1], c[2] + 0.006, 0.0005]], [s, 0, 0.6], 0.55));
  }
  const loose = locks(L, 0.002), bun = ell([0, 0.202, -0.082], [0.026, 0.024, 0.028]);
  const hairH = (x, y, z) => smin(smin(shell(x, y, z), bun(x, y, z), 0.012), loose.sd(x, y, z), 0.002);
  const hair = inFrame(F.head, hairH), tie = inFrame(F.head, ring(V.add(T, V.mul(AX, 0.012)), AX, 0.0175, 0.0082));
  // the ponytail, hanging straight down from the tie, on six joints
  const tl = {}, O = V.add(F.head.o, V.mul(TAIL.at, S)), at = (i) => V.add(O, [0, -TAIL.len * i * S, 0]);
  const Q = [], len = TAIL.len * TAIL.n;
  for (let i = 0; i < 20; i++) {
    const a = i * 2.4, q = Math.sqrt((i + 0.4) / 20), l = len * (0.78 + 0.24 * rnd()) * (1.02 - 0.16 * q), w = 0.012 + 0.003 * rnd(), ph = rnd() * 6, R = (t) => q * mix(0.013, 0.027, Math.sin(Math.min(1, t * 2.4) * Math.PI / 2)) * (1 - 0.62 * ss(0.5, 1, t));
    const pt = (t, r) => [Math.cos(a + t * 1.1) * R(t) + 0.004 * Math.sin(t * 6 + ph), 0.012 - l * t, Math.sin(a + t * 1.1) * R(t) * 0.8, r];
    Q.push(lock([pt(0, w * 0.6), pt(0.25, w), pt(0.55, w * 0.95), pt(0.82, w * 0.62), pt(1, 0.0008)], [Math.cos(a), 0, Math.sin(a)], 0.7, 4));
  }
  const tail = locks(Q, 0.0032), tailW = inFrame({ o: O, X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1], s: S }, tail.sd);
  const TB = [{ a: 'head', b: 't0', R: 0.0001, d: () => 1 }];
  for (let i = 1; i < TAIL.n; i++) TB.push({ a: 't' + (i - 1), b: 't' + i, R: 0.03, d: (x, y) => at(i)[1] - y });
  const TJ = ['t0', 't1', 't2', 't3', 't4', 't5'];

  const legsSkin = (x, y, z) => Math.max(bd(x, y, z), y - 0.33, 0.06 - y);
  const armSkin = (x, y, z) => { const q = armAt(F, x, y, z); return Math.max(bd(x, y, z), -0.515 - q.y > 0 && q.r < 0.1 ? -0.515 - q.y : 1.2 - y - (q.r < 0.09 ? 9 : 0), y - 1.452); };
  const whole = (x, y, z) => { let d = Math.min(skinAll(x, y, z), tank0(x, y, z), kit(x, y, z), capris(x, y, z)); if (y > 1.5) d = Math.min(d, hair(x, y, z)); return d; };
  const J = joinOf(B, [...JOINTS.top, 'head']);
  return {
    info: { eye: fc.eye, mouth: fc.mouth, nose: fc.nose },
    pieces: {
      head: { sd: (x, y, z) => Math.max(skinAll(x, y, z), 1.446 - y), under: skinAll, box: [-0.13, 0.13, 1.44, 1.8, -0.15, 0.15], h: 0.0021, err: 0.0006, tris: 5200, first: 'neck', cuts: cutsOf(B, ['head']), join: J, whole, reach: 0.05 },
      skin: { sd: armSkin, under: bd, box: [-0.6, 0.6, 0.96, 1.46, -0.13, 0.13], h: 0.004, err: 0.001, tris: 3000, first: 'spine', cuts: cutsOf(B, ['neck', 'shL', 'shR', 'elL', 'elR']), join: J, whole },
      shin: { sd: legsSkin, under: bd, box: [-0.16, 0.16, 0.055, 0.34, -0.08, 0.08], h: 0.0036, err: 0.0012, tris: 700, first: 'knL', cuts: [{ from: 'knL', to: 'knR', f: (x) => -x }, ...cutsOf(B, ['anL', 'anR'])], join: joinOf(B, ['knL', 'anL', 'knR', 'anR']), whole },
      hair: { sd: (x, y, z) => Math.min(hair(x, y, z), tie(x, y, z)), box: [-0.12, 0.12, 1.51, 1.8, -0.17, 0.15], h: 0.0023, err: 0.0008, tris: 4200, first: 'head', whole, reach: 0.04, aux: (x, y, z) => { const p = [x, y, z].map((v, i) => (v - F.head.o[i]) / S); return loose.sd(...p) < 0.001 ? loose.aux(...p) : 0.5 + 0.5 * Math.sin(sweep(...p) * 1.5); } },
      tail: { sd: tailW, box: [-0.06, 0.06, O[1] - len * S * 1.05, O[1] + 0.03, O[2] - 0.06, O[2] + 0.06], h: 0.0026, err: 0.001, tris: 2800, first: 't0', cuts: TB.slice(1).map((b) => ({ from: b.a, to: b.b, f: b.d })), join: joinOf(TB, TJ), reach: 0.03, aux: (x, y, z) => tail.aux((x - O[0]) / S, (y - O[1]) / S, (z - O[2]) / S) },
      tank: { sd: tank0, box: [-0.2, 0.2, 0.95, 1.46, -0.14, 0.14], h: 0.0034, err: 0.001, tris: 3600, first: 'spine', cuts: cutsOf(B, ['hips', 'shL', 'shR']), join: J, whole },
      capris: { sd: capris, box: [-0.2, 0.2, 0.24, 1.05, -0.16, 0.14], h: 0.004, err: 0.0012, tris: 4400, first: 'hips', cuts: cutsOf(B, ['thL', 'thR', 'knL', 'knR']), join: joinOf(B, JOINTS.legs), whole },
      kit: { sd: kit, box: [-0.2, 0.2, 0.8, 1.05, -0.16, 0.14], h: 0.0028, err: 0.0009, tris: 2400, first: 'hips', cuts: cutsOf(B, ['thL', 'thR']), join: joinOf(B, JOINTS.legs), whole },
      pad: { sd: pad, box: [-0.07, 0.07, -0.12, 0.09, 0, 0.085], h: 0.003, err: 0.0009, tris: 700, first: 'knL', reach: 0.03 },
      hand: { sd: handSd, box: [-0.06, 0.05, -0.17, 0.07, -0.05, 0.06], h: 0.002, err: 0.0009, tris: 1300, first: 'handL', reach: 0.03 },
      shoe: { sd: sh.upper, box: sh.box, h: 0.0026, err: 0.001, tris: 1000, first: 'anL', reach: 0.04, whole: (x, y, z) => Math.min(sh.upper(x, y, z), sh.sole(x, y, z), lace(x, y, z)) },
      sole: { sd: sh.sole, box: sh.box, h: 0.0028, err: 0.001, tris: 700, first: 'anL', reach: 0.03, whole: (x, y, z) => Math.min(sh.upper(x, y, z), sh.sole(x, y, z)) },
      lace: { sd: (x, y, z) => Math.min(lace(x, y, z), bow(x, y, z)), box: sh.box, h: 0.0016, err: 0.0011, tris: 1100, first: 'anL', reach: 0.02, whole: (x, y, z) => Math.min(sh.upper(x, y, z), lace(x, y, z)) },
    },
  };
}
