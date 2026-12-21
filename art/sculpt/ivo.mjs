// Ivo: a builder. A hard hat with a headlamp, a hi-vis vest open over a grey
// tee, bare forearms, a tool belt, work trousers with knee patches, heavy boots.
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, cut, both, grow, near, front, sym, smin, smax, inFrame, toLocal, noise } from './lib.mjs';
import { frames, body, face, hand, borders, cutsOf, joinOf, rolls } from './human.mjs';
import { cloth, band, armhole, hairline, cap, JOINTS, trunkFolds, sleeveFolds, trousers, shoe, armAt } from './wear.mjs';

/** a hard hat (the head's frame): the shell with its ribs, the peak, the band and the lamp */
export function hardhat(k = 1) {
  const C = [0, 0.137, -0.004], dome = ell(C, [0.1215 * k, 0.113 * k, 0.1345 * k]), inn = ell(C, [0.1165 * k, 0.108 * k, 0.1295 * k]);
  const sh = (x, y, z) => { const X = Math.abs(x); let t = 0.0065 * ss(0.0165, 0.0135, X) * ss(-0.13, -0.1, z) * ss(0.128, 0.1, z) + 0.0035 * ss(0.006, 0.003, Math.abs(X - 0.047 + 0.1 * z * z)) * ss(0.19, 0.2, y); return smax(dome(x, y, z) - t, 0.134 - y - 0.07 * Math.max(0, -z - 0.02) * -1 * 0, 0.002); };
  const brim = (x, y, z) => { const f = ss(0.0, 0.12, z), w = 0.0075 + 0.034 * f * f, a = Math.hypot(x / (0.1215 * k + w), (z + 0.004) / (0.1345 * k + w)), d = (a - 1) * 0.12, h = 0.1405 - 0.012 * f * f * (0.4 + z * 4) + 0.18 * x * x * f; return smax(d, Math.abs(y - h) - 0.0032 - 0.0015 * ss(-0.006, 0.0, d), 0.0025); };
  const strap = (x, y, z) => smax(dome(x, y, z) - 0.0045, Math.abs(y - 0.163 - 0.1 * z) - 0.0085, 0.002);
  const lz = 0.134 * k, lamp = U(0.004, cone([0, 0.177, lz - 0.012], [0, 0.177, lz + 0.013], 0.0225, 0.024), box([0, 0.177, lz - 0.006], [0.031, 0.014, 0.011], 0.005));
  const glass = cone([0, 0.177, lz + 0.03], [0, 0.177, lz + 0.05], 0.0185, 0.0185);
  const sd = (x, y, z) => smax(Math.min(smin(sh(x, y, z), brim(x, y, z), 0.005), strap(x, y, z), smax(lamp(x, y, z), -glass(x, y, z), 0.0015)), -inn(x, y, z), 0.002);
  return sd;
}
export default async function ivo() {
  const K = 0.026, F = frames(false, { head: 1.1 }), B = borders(F), bd = body(F, { bulk: K }), S = F.head.s;
  const fc = face({ w: 1.06, jaw: 0.95, chin: 1.12, nose: 1.14, brow: 1.35, eye: 0.98, mouth: 1.05, smile: 0.002, open: 0.44, cheek: 1.1 }), headW = inFrame(F.head, fc.sd);
  const skinAll = (x, y, z) => (y > 1.38 ? smin(headW(x, y, z), bd(x, y, z), 0.014) : bd(x, y, z));
  // ------------------------------------------------ the tee
  const tr = trunkFolds({ seed: 12, hem: 0.99, amp: 1.2 });
  const teeK = (x, y, z) => { const q = armAt(F, x, y, z); return q.r < 0.13 && q.y < 0 ? -0.142 - q.y : Math.max(0.93 - y, y - 1.5, Math.min(y - 1.392 + 0.55 * Math.max(0, -z), 0.094 - Math.hypot(x, z - 0.012))); };
  const tee = cloth(bd, (x, y, z) => { const q = armAt(F, x, y, z), arm = q.r < 0.13 && q.y < 0.02; return arm ? 0.011 + 0.0075 * ss(-0.05, -0.14, q.y) + rolls(q.y, q.a, { y0: -0.1, R: 0.06, amp: 0.006, n: 1.8, tilt: 1.4, seed: q.s === 'L' ? 1 : 4 }) : 0.0095 + tr(x, y, z); }, teeK, 0.003, 0.0022, 0.013);
  // ------------------------------------------------ the vest: boxy, open at the neck, zipped
  const hole = armhole(F, 0.068, 0.135, 0.002, -0.045);
  const vestK = (x, y, z) => { const X = Math.abs(x); return Math.max(0.965 - y, hole(x, y, z), y - 1.47, z > 0 ? (y - (1.262 + 1.95 * X)) * 0.46 : y - (1.44 + 1.2 * X * X)); };
  const tr2 = trunkFolds({ seed: 21, hem: 0.98, amp: 0.8 });
  const vest = cloth(bd, (x, y, z) => { let t = 0.0225 + 0.006 * ss(1.2, 0.98, y) + tr2(x, y, z); if (z > 0) { const X = Math.abs(x); t += 0.0028 * ss(0.0062, 0.0042, X) - 0.003 * bump(X, 0.0085, 0.002); const e = Math.max(Math.abs(X - 0.088) - 0.04, y - 1.105, 1.0 - y); t += 0.0055 * ss(0.002, -0.002, e) + 0.0035 * ss(0.0015, -0.0015, Math.max(Math.abs(X - 0.088) - 0.042, y - 1.112, 1.082 - y)); const g = Math.max(Math.abs(x - 0.085) - 0.026, y - 1.315, 1.24 - y); t += 0.004 * ss(0.0015, -0.0015, g); } return t; }, vestK, 0.0035, 0.0018, 0.012);
  const arms = (x, y, z) => { const q = armAt(F, x, y, z); return q.r > 0.12 ? 0.05 : Math.max(bd(x, y, z), q.y + 0.1, -0.53 - q.y); };
  // ------------------------------------------------ trousers with patches and pockets; the belt with its tools
  const tz = trousers(F, bd, { t: 0.0125, R0: 0.0715, R1: 0.0715, hem: 0.112, seed: 17, amp: 1.6 });
  const pants = (x, y, z) => {
    let t = 0; const X = Math.abs(x) - 0.092;
    if (y < 0.86) {
      if (z > 0) t += 0.0035 * ss(0.0015, -0.0015, Math.max(Math.abs(X) - 0.052, y - 0.6, 0.375 - y));
      if (X > 0.02 && y > 0.6) { const e = Math.max(Math.abs(z - 0.002) - 0.05, y - 0.785, 0.645 - y); t += 0.013 * ss(0.003, -0.004, e) + 0.0045 * ss(0.0015, -0.0015, Math.max(Math.abs(z - 0.002) - 0.053, y - 0.79, 0.745 - y)); }
    }
    return tz(x, y, z) - t;
  };
  const belt = band(bd, 1.0, 0.0205, 0.023, 0.003), buckle = cut(0.002, box([0, 1.0, 0.146], [0.03, 0.026, 0.007], 0.005), box([0, 1.0, 0.152], [0.021, 0.0165, 0.008], 0.003));
  const pouch = (c, h, q = 0) => { const b = box(c, h, 0.013); return (x, y, z) => { const X = x - c[0], Z = z - c[2]; let d = b(x, y, z) - 0.0035 * ss(0.0, 0.004, y - c[1] - h[1] * 0.45) - 0.0018 * Math.sin((y - c[1]) * 90 + q) * ss(h[1] * 0.4, 0, y - c[1]); return d; }; };
  const PL = pouch([0.198, 0.925, 0.028], [0.032, 0.066, 0.05]), PL2 = pouch([0.216, 0.905, 0.028], [0.022, 0.042, 0.036], 2), PR = pouch([-0.186, 0.955, -0.05], [0.03, 0.045, 0.034], 1);
  const tools = U(0, ...[[0.196, 0.004, 0.0068], [0.199, 0.026, 0.0062], [0.196, 0.05, 0.0072]].map(([x, z, r], i) => U(0.002, cone([x, 0.985, z], [x + 0.002, 1.044 + 0.008 * i, z], r, r * 1.12), ball([x + 0.002, 1.046 + 0.008 * i, z], r * 1.15))));
  const tape = U(0.002, box([-0.098, 0.988, 0.126], [0.029, 0.029, 0.0165], 0.009), cone([-0.098, 0.988, 0.135], [-0.098, 0.988, 0.1455], 0.0175, 0.0165));
  // the hammer in its loop
  const HM = { o: [-0.192, 1.0, 0.046], X: V.norm([1, -0.05, 0]), Y: V.norm([0.05, 1, 0]), Z: [0, 0, 1], s: 1 };
  const ham = inFrame(HM, U(0.0025, oval([0, 0.02, 0], [0, -0.115, 0], 0.0105, 0.0112, [1, 0, 0], 0.75), oval([0, -0.115, 0], [0, -0.235, 0], 0.0128, 0.0145, [1, 0, 0], 0.75), box([0, 0.036, 0], [0.0125, 0.016, 0.017], 0.004), cone([0, 0.037, 0.012], [0, 0.037, 0.046], 0.0105, 0.0125), cone([0, 0.037, 0.046], [0, 0.037, 0.058], 0.0155, 0.0155), path(curve([[0, 0.037, -0.012, 0.0095], [0, 0.036, -0.04, 0.0085], [0, 0.022, -0.066, 0.0035]], 4))));
  const loop = ring([-0.186, 0.985, 0.046], [0, 1, 0], 0.0195, 0.0045);
  const kit = (x, y, z) => Math.min(belt(x, y, z), buckle(x, y, z), PL(x, y, z), PL2(x, y, z), PR(x, y, z), tools(x, y, z), tape(x, y, z), ham(x, y, z), loop(x, y, z));
  // ------------------------------------------------ hands, boots, hair, hat
  const hs = hand(1, { k: 1.1 });
  const sh = shoe({ hi: 0.078, w: 1.12, sole: 0.034, shaft: 0.05, tread: 1.2, toe: 0.009 }), lace = sh.lace(6, 0.003);
  const upper = (x, y, z) => { const d = sh.upper(x, y, z); return d - 0.0028 * ss(0.098, 0.102, z) - 0.0022 * ss(-0.045, -0.049, z) * ss(0.03, 0.02, y) - 0.0045 * bump(y, 0.066, 0.016); };
  const line = hairline({ front: 0.158, side: 0.1, back: 0.015 }), hairH = cap(fc, line, (x, y, z) => 0.0042 + 0.0008 * noise(x * 140, y * 50, z * 140));
  const hair = inFrame(F.head, hairH), hat = hardhat(1);
  const hatW = inFrame(F.head, hat);
  const whole = (x, y, z) => { let d = Math.min(skinAll(x, y, z), vest(x, y, z), tee(x, y, z)); if (y < 1.1) d = Math.min(d, kit(x, y, z), pants(x, y, z)); if (y > 1.5) d = Math.min(d, hair(x, y, z), hatW(x, y, z)); return d; };
  const J = joinOf(B, JOINTS.top), JL = joinOf(B, JOINTS.legs);
  return {
    info: { eye: fc.eye, mouth: fc.mouth, nose: fc.nose },
    pieces: {
      head: { sd: (x, y, z) => Math.max(skinAll(x, y, z), 1.375 - y, Math.hypot(x, z) - 0.135), under: skinAll, box: [-0.15, 0.15, 1.37, 1.8, -0.16, 0.16], h: 0.0022, err: 0.0006, tris: 5200, first: 'neck', cuts: cutsOf(B, ['head']), join: joinOf(B, JOINTS.head), whole, reach: 0.05 },
      hair: { sd: hair, box: [-0.12, 0.12, 1.5, 1.74, -0.15, 0.12], h: 0.003, err: 0.0012, tris: 1500, first: 'head', whole, reach: 0.04 },
      hat: { sd: hat, box: [-0.15, 0.15, 0.1, 0.27, -0.16, 0.2], h: 0.0022, err: 0.0004, tris: 6400, first: 'head', reach: 0.03 },
      tee: { sd: tee, box: [-0.42, 0.42, 0.92, 1.5, -0.16, 0.17], h: 0.0042, err: 0.0013, tris: 4000, first: 'spine', cuts: cutsOf(B, ['hips', 'shL', 'shR']), join: J, whole },
      vest: { sd: vest, box: [-0.24, 0.24, 0.95, 1.5, -0.18, 0.19], h: 0.0036, err: 0.0011, tris: 4600, first: 'spine', cuts: cutsOf(B, ['hips', 'shL', 'shR']), join: J, whole },
      arms: { sd: arms, under: bd, box: [-0.62, 0.62, 0.95, 1.4, -0.08, 0.08], h: 0.0036, err: 0.0011, tris: 1500, first: 'shL', cuts: [{ from: 'shL', to: 'shR', f: (x) => -x }, ...cutsOf(B, ['elL', 'elR'])], join: J, whole },
      pants: { sd: pants, box: [-0.23, 0.23, 0.1, 1.05, -0.17, 0.15], h: 0.0043, err: 0.0014, tris: 4600, first: 'hips', cuts: cutsOf(B, ['thL', 'thR', 'knL', 'knR']), join: JL, whole },
      kit: { sd: kit, box: [-0.25, 0.26, 0.76, 1.07, -0.17, 0.17], h: 0.0027, err: 0.0009, tris: 5000, first: 'hips', whole },
      hand: { sd: hs, box: [-0.065, 0.055, -0.19, 0.045, -0.055, 0.075], h: 0.0023, err: 0.001, tris: 1000, first: 'handL', reach: 0.03 },
      shoe: { sd: upper, box: sh.box, h: 0.0028, err: 0.001, tris: 1200, first: 'anL', reach: 0.04, whole: (x, y, z) => Math.min(sh.upper(x, y, z), sh.sole(x, y, z), lace(x, y, z)) },
      sole: { sd: sh.sole, box: sh.box, h: 0.0028, err: 0.001, tris: 800, first: 'anL', reach: 0.03, whole: (x, y, z) => Math.min(sh.upper(x, y, z), sh.sole(x, y, z)) },
      lace: { sd: lace, box: sh.box, h: 0.0018, err: 0.0012, tris: 900, first: 'anL', reach: 0.02, whole: (x, y, z) => Math.min(sh.upper(x, y, z), lace(x, y, z)) },
    },
  };
}
