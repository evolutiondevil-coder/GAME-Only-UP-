// Alex: a hoodie with a kangaroo pocket and a hood on his back, faded jeans
// stacked over high-top sneakers, fingerless gloves, a swept quiff.
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, cut, both, grow, near, front, sym, smin, smax, inFrame, toLocal, noise } from './lib.mjs';
import { frames, body, face, hand, borders, cutsOf, joinOf, rolls } from './human.mjs';
import { cloth, sleeveFolds, trunkFolds, trousers, shoe, lock, locks, skin, armAt } from './wear.mjs';

export default async function alex() {
  const F = frames(false), B = borders(F), bd = body(F), O = F.head.o;
  const fc = face({ jaw: 0.42, eye: 1.06, nose: 0.96, w: 0.985, smile: 0.0022, open: 0.45 }), headW = inFrame(F.head, fc.sd);
  const skinAll = (x, y, z) => smin(headW(x, y, z), bd(x, y, z), 0.012);
  // ------------------------------------------------ the hoodie
  const sl = sleeveFolds(F, { seed: 1, cuff: -0.475, amp: 1.5 }), tr = trunkFolds({ seed: 2, hem: 0.985, amp: 1.45 });
  const thick = (x, y, z) => {
    const q = armAt(F, x, y, z), arm = q.r < 0.13 && q.y < 0.03;
    if (arm) {
      const rib = ss(-0.478, -0.486, q.y), drop = 0.0115 + 0.0095 * ss(-0.1, -0.3, q.y) + 0.007 * bump(q.y, -0.455, 0.03);
      return mix(drop + sl(x, y, z), 0.0075, rib);
    }
    const rib = ss(0.992, 0.984, y);
    let t = 0.0165 + 0.01 * bump(y, 1.03, 0.04) + 0.004 * bump(y, 1.14, 0.08) + tr(x, y, z);
    // the pocket: a second layer, its mouths cut aslant
    if (z > 0) { const X = Math.abs(x), e = Math.max(X - 0.112, X - 0.112 + (y - 1.075) * 0.62, y - 1.155, 0.998 - y); t += 0.0055 * ss(0.002, -0.002, e); }
    return mix(t, 0.0125, rib);
  };
  const keep = (x, y, z) => { const q = armAt(F, x, y, z); return q.r < 0.13 && q.y < 0 ? -0.522 - q.y : Math.max(0.945 - y, y - (1.475 - z * 0.25)); };
  const shell = cloth(bd, thick, keep, 0.005);
  // the hood: a thick roll round the neck, open in front, the rest of it hanging on the back
  const roll = (s) => path(curve([[s * 0.014, 1.402, 0.111, 0.0135], [s * 0.046, 1.437, 0.094, 0.0165], [s * 0.081, 1.476, 0.05, 0.0205], [s * 0.094, 1.502, -0.008, 0.0245], [s * 0.073, 1.513, -0.066, 0.029], [0, 1.514, -0.094, 0.0315]], 6), 0.004);
  const bag = U(0.028, ell([0, 1.455, -0.112], [0.118, 0.056, 0.045]), ell([0, 1.392, -0.131], [0.094, 0.06, 0.032]), ell([0, 1.335, -0.126], [0.05, 0.045, 0.02]));
  const hood0 = U(0.012, roll(1), roll(-1), bag);
  const crease = U(0, ...[1, -1].map((s) => path(curve([[s * 0.1, 1.475, -0.13, 0.004], [s * 0.055, 1.42, -0.172, 0.006], [s * 0.012, 1.375, -0.172, 0.004]], 5))));
  const neckHole = cone([0, 1.44, -0.002], [0, 1.6, 0.012], 0.067, 0.079);
  const hood = (x, y, z) => { let d = hood0(x, y, z) - 0.0022 * noise(x * 26, y * 26, z * 26); d = smax(d, -crease(x, y, z), 0.012); return smax(d, -neckHole(x, y, z), 0.008); };
  const hoodie = (x, y, z) => smin(shell(x, y, z), hood(x, y, z), 0.014);
  // ------------------------------------------------ jeans
  const jeans = trousers(F, bd, { t: 0.0085, R0: 0.06, R1: 0.0605, hem: 0.112, seed: 3, amp: 1.5 });
  const pock = (x, y, z) => { if (z > -0.03) return 0; const X = Math.abs(x) - 0.072, e = Math.max(Math.abs(X) - 0.036, y - 0.985, 0.905 + Math.abs(X) * 0.42 - y); return 0.0035 * ss(0.002, -0.002, e); };
  const jean = (x, y, z) => jeans(x, y, z) - pock(x, y, z);
  // ------------------------------------------------ sneakers, hands
  const sh = shoe({ hi: 0.088, w: 1.04, sole: 0.027, shaft: 0.05 }), lace = sh.lace(6);
  const hs = hand(1), glove = (x, y, z) => { const w = 0.0024 + 0.0014 * bump(y, -0.098, 0.004) + 0.0035 * bump(y, 0.012, 0.012); return smax(hs(x, y, z) - w, Math.max(-0.1005 - y, y - 0.03), 0.0014); };
  const handSd = (x, y, z) => Math.min(hs(x, y, z), glove(x, y, z));
  // ------------------------------------------------ hair: short at the sides, a quiff swept up and over
  const C = [0, 0.12, -0.004], H = (d) => skin(fc.skin, C, d), L = [];
  const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
  // rows from the forehead back; each lock rises from its root, over and back, a little to one side
  for (let r = 0; r < 7; r++) for (let i = 0; i < 11; i++) {
    const u = (i + 0.5 + (r % 2) * 0.5 - 0.25) / 11 * 2 - 1, f = 1 - r / 6;                         // (f: 1 at the forehead, 0 at the crown)
    if (Math.abs(u) > 0.98) continue;
    const root = H([u * 0.68, 0.6 + 0.5 * (1 - f) - 0.14 * u * u, mix(-0.62, 0.74, f)]);
    const len = mix(0.042, 0.064, f) * (0.8 + 0.4 * rnd()) * (1 - 0.3 * u * u), up = mix(0.25, 0.72, f), side = 0.3 + 0.42 * u + 0.3 * (rnd() - 0.5);
    const n0 = V.norm(V.sub(root, C)), d0 = V.norm([n0[0] * 0.5 + side * 0.4, up, n0[2] * 0.4 + 0.42 * f]), d1 = V.norm([side * 0.9, mix(0.02, 0.34, f), -0.75 + 0.3 * (rnd() - 0.5)]);
    const p0 = V.add(root, V.mul(n0, -0.005)), p1 = V.add(p0, V.mul(d0, len * 0.42)), p2 = V.add(p1, V.mul(V.norm(V.add(d0, d1)), len * 0.42)), p3 = V.add(p2, V.mul(d1, len * 0.6));
    const w = 0.0088 * (0.85 + 0.35 * rnd());
    L.push(lock([[...p0, w * 0.7], [...p1, w * 1.05], [...p2, w * 0.8], [...p3, w * 0.05]], V.norm(V.cross(V.cross(d0, d1), d0)), 0.62));
  }
  const top = locks(L, 0.004), topBall = near([0, 0.2, 0.01], 0.115, top.sd);
  // the sides and the back: close-cropped, longer up
  const line = (x, y, z) => { const X = Math.abs(x), Y = y - 0.105, fr = ss(0.035, 0.07, z), sd = ss(0.045, 0.07, X) * (1 - fr); return y - (0.018 + 0.062 * ss(-0.06, 0.0, z) + 0.092 * fr + 0.018 * sd * ss(-0.03, 0.02, z)) + 0 * Y; };
  const burns = sym(oval([0.0765, 0.1, 0.016], [0.0735, 0.071, 0.0205], 0.0095, 0.006, [1, 0, 0.1], 0.45));
  const crop = (x, y, z) => { const t = 0.0035 + 0.0075 * ss(0.12, 0.19, y); return smax(fc.skin(x, y, z) - t - 0.0009 * noise(x * 130, y * 46, z * 130), -line(x, y, z), 0.004); };
  const earHole = near([0.08, 0.089, -0.01], 0.05, sym(ell([0.082, 0.087, -0.01], [0.03, 0.035, 0.023])));
  const hairH = (x, y, z) => smin(smin(smax(crop(x, y, z), -earHole(Math.abs(x), y, z), 0.003), burns(x, y, z), 0.004), topBall(x, y, z), 0.006);
  const hair = inFrame(F.head, hairH);
  const [ox, oy, oz] = O, hs1 = F.head.s;

  const all = (x, y, z) => Math.min(skinAll(x, y, z), hoodie(x, y, z), jean(x, y, z), hair(x, y, z));
  const whole = (x, y, z) => { let d = Math.min(bd(x, y, z), hoodie(x, y, z), jean(x, y, z)); if (y > 1.42) d = Math.min(d, headW(x, y, z), hair(x, y, z)); return d; };
  void all;
  const J = ['spine', 'neck', 'head'], T = ['spine', 'hips', 'shL', 'elL', 'shR', 'elR', 'handL', 'handR'], P = ['hips', 'thL', 'knL', 'thR', 'knR', 'anL', 'anR', 'spine'];
  return {
    info: { eye: fc.eye, mouth: fc.mouth, nose: fc.nose },
    pieces: {
      head: { sd: (x, y, z) => smax(skinAll(x, y, z), 1.452 - y, 0.004), box: [-0.12, 0.12, 1.445, 1.8, -0.15, 0.155], h: 0.0021, err: 0.0006, tris: 5200, first: 'neck', cuts: [{ from: 'neck', to: 'head', f: B[2].d }], join: joinOf(B, J), whole, reach: 0.05 },
      hair: { sd: hair, box: [-0.12, 0.13, 1.5, 1.86, -0.15, 0.16], h: 0.0026, err: 0.0014, tris: 5000, first: 'head', whole, reach: 0.04, aux: (x, y, z) => { const p = [(x - ox) / hs1, (y - oy) / hs1, (z - oz) / hs1]; return top.sd(...p) < 0.0015 ? top.aux(...p) : 0.5 + 0.5 * Math.sin(Math.atan2(p[0], -p[2] - 0.01) * 2.2); } },
      hoodie: { sd: hoodie, box: [-0.62, 0.62, 0.93, 1.56, -0.2, 0.16], h: 0.0042, err: 0.0012, tris: 6200, first: 'spine', cuts: cutsOf(B, ['hips', 'shL', 'shR', 'elL', 'elR']), join: joinOf(B, T), whole },
      jeans: { sd: jean, box: [-0.22, 0.22, 0.08, 1.05, -0.16, 0.15], h: 0.0042, err: 0.0012, tris: 4400, first: 'hips', cuts: cutsOf(B, ['thL', 'thR', 'knL', 'knR']), join: joinOf(B, P), whole },
      hand: { sd: handSd, box: [-0.06, 0.05, -0.18, 0.04, -0.05, 0.07], h: 0.0021, err: 0.001, tris: 1000, first: 'handL', reach: 0.03 },
      shoe: { sd: sh.upper, box: sh.box, h: 0.0026, err: 0.0012, tris: 1000, first: 'anL', reach: 0.04, whole: (x, y, z) => Math.min(sh.upper(x, y, z), sh.sole(x, y, z), lace(x, y, z)) },
      sole: { sd: sh.sole, box: sh.box, h: 0.0028, err: 0.0012, tris: 420, first: 'anL', reach: 0.03, whole: (x, y, z) => Math.min(sh.upper(x, y, z), sh.sole(x, y, z)) },
      lace: { sd: (x, y, z) => lace(x, y, z), box: sh.box, h: 0.0017, err: 0.0012, tris: 900, first: 'anL', reach: 0.02, whole: (x, y, z) => Math.min(sh.upper(x, y, z), lace(x, y, z)) },
    },
  };
}
