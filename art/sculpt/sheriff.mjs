// The Sheriff: a canvas work jacket with a fleece collar, open over a khaki
// shirt, dark jeans over worn boots; a short moustache, grey at the temples.
// (His hat, star, radio and flashlight: art/sculta/sheriff/.)
import { V, clamp, mix, ss, bump, ball, ell, cone, oval, box, ring, path, curve, U, cut, both, grow, near, front, sym, smin, smax, inFrame, toLocal, noise } from './lib.mjs';
import { frames, body, face, hand, borders, cutsOf, joinOf, rolls } from './human.mjs';
import { cloth, band, hairline, cap, JOINTS, seeded, trunkFolds, sleeveFolds, trousers, shoe, lock, locks, armAt } from './wear.mjs';

export default async function sheriff() {
  const F = frames(false, { head: 1.1 }), B = borders(F), bd = body(F, { bulk: 0.01 }), S = F.head.s;
  const fc = face({ w: 1.04, jaw: 0.8, chin: 1.12, nose: 1.1, brow: 1.25, eye: 0.95, open: 0.4, smile: 0.0002, cheek: 1.12 }), headW = inFrame(F.head, fc.sd);
  const skinAll = (x, y, z) => (y > 1.38 ? smin(headW(x, y, z), bd(x, y, z), 0.013) : bd(x, y, z));
  // the V the jacket is open in
  const V0 = (x, y, z) => { const X = Math.abs(x); return z > 0 ? (y - (1.2 + 1.55 * X)) * 0.54 : -1; };
  // ------------------------------------------------ the shirt: a placket with buttons, a collar
  const tr = trunkFolds({ seed: 32, hem: 1.0, amp: 0.7 });
  const shirt0 = cloth(bd, (x, y, z) => { let t = 0.0095 + tr(x, y, z); if (z > 0) { t += 0.0024 * ss(0.0145, 0.0125, Math.abs(x)); for (const yb of [1.375, 1.31, 1.245, 1.18, 1.115, 1.05]) t += 0.0022 * ss(0.0052, 0.0042, Math.hypot(x, y - yb)); } return t; }, (x, y, z) => Math.max(0.955 - y, y - (1.462 - z * 0.36) - (z > 0.03 ? -0.012 * ss(0.03, 0.0, Math.abs(x)) : 0), Math.abs(x) - 0.17), 0.003);
  const wing = (s) => { const f = { o: [s * 0.044, 1.427, 0.083], X: V.norm([s * 0.85, -0.42, -0.3]), Y: V.norm([s * 0.36, 0.72, -0.6]), Z: [0, 0, 1], s: 1 }; f.Z = V.norm(V.cross(f.X, f.Y)); f.Y = V.cross(f.Z, f.X); if (s < 0) { f.Z = V.mul(f.Z, 1); } return inFrame(f, (x, y, z) => { const e = Math.max(Math.abs(x) - 0.03, Math.abs(y + 0.012 * x / 0.03) - 0.019 - 0.012 * ss(0.03, -0.03, x)); return smax(Math.abs(z) - 0.0026 + 6 * 0 * x, e, 0.002); }); };
  const stand = (x, y, z) => { const R = Math.hypot(x, (z - 0.004)) - 0.0755 + (y - 1.45) * 0.1; return smax(Math.abs(R) - 0.0035, Math.max(Math.abs(y - 1.452 + z * 0.3) - 0.017, z > 0 ? 0.02 - Math.abs(x) : -1), 0.002); };
  const shirt = (x, y, z) => Math.min(shirt0(x, y, z), y > 1.36 ? Math.min(stand(x, y, z), wing(1)(x, y, z), wing(-1)(x, y, z)) : 1);
  // ------------------------------------------------ the jacket: stiff canvas; pockets, a yoke, plackets, cuffs
  const sl = sleeveFolds(F, { seed: 31, cuff: -0.485, amp: 1.55 }), tj = trunkFolds({ seed: 35, hem: 1.0, amp: 1.45 });
  const thick = (x, y, z) => {
    const q = armAt(F, x, y, z);
    if (q.r < 0.13 && q.y < 0.03) { const cu = ss(-0.462, -0.466, q.y); return 0.0135 + 0.0085 * ss(-0.05, -0.3, q.y) * (1 - 0.3 * cu) + sl(x, y, z) * (1 - cu) + 0.0035 * cu; }
    const X = Math.abs(x); let t = 0.021 - 0.0085 * ss(0.1, 0.165, X) * ss(1.3, 1.37, y) + 0.007 * ss(1.2, 0.98, y) + tj(x, y, z) + 0.003 * ss(1.04, 1.037, y);
    if (z > 0) {
      const e = Math.max(Math.abs(X - 0.089) - 0.037, y - 1.33, 1.238 - y + Math.abs(X - 0.089) * 0.22), f = Math.max(Math.abs(X - 0.089) - 0.0395, y - 1.337, 1.302 - y - 0.3 * Math.max(0, 0.02 - Math.abs(X - 0.089)));
      t += 0.0055 * ss(0.002, -0.002, e) + 0.0042 * ss(0.0014, -0.0014, f) + 0.0025 * ss(0.0055, 0.0045, Math.hypot(X - 0.089, y - 1.306));
      const h = Math.max(Math.abs(X - 0.115) - 0.034, y - 1.135, 1.05 - y, -(X - 0.115) * 0.9 - (1.115 - y) * 0.35 - 0.02); t += 0.0045 * ss(0.002, -0.002, h);
      const v = V0(x, y, z); t += 0.0035 * ss(-0.0235, -0.021, Math.max(v, y < 1.2 ? -Math.abs(X - 0.0) + 0.0 - 0.0 : -1)) * (y > 1.2 ? 1 : 0) + (y <= 1.2 ? 0.0035 * ss(0.0235, 0.021, X) : 0);
      if (y < 1.21) t -= 0.0055 * ss(0.0028, 0.001, X);
    }
    t += 0.0026 * ss(1.392, 1.396, y);
    return t;
  };
  const jacket = cloth(bd, thick, (x, y, z) => { const q = armAt(F, x, y, z); return q.r < 0.13 && q.y < 0 ? -0.5 - q.y : Math.max(0.972 - y, y - (1.437 + 0.5 * Math.max(0, Math.abs(x) - 0.1)), V0(x, y, z)); }, 0.004, 0.0012, 0.01);
  // the collar: turned-down fleece, thick, lumpy
  const col = (s) => path(curve([[s * 0.075, 1.318, 0.112, 0.0155], [s * 0.098, 1.375, 0.086, 0.021], [s * 0.106, 1.428, 0.036, 0.0245], [s * 0.094, 1.462, -0.03, 0.026], [s * 0.056, 1.472, -0.078, 0.026], [0, 1.473, -0.088, 0.026]], 6), 0.004);
  const col2 = (s) => path(curve([[s * 0.093, 1.33, 0.104, 0.012], [s * 0.121, 1.382, 0.068, 0.0165], [s * 0.129, 1.418, 0.01, 0.0185], [s * 0.112, 1.437, -0.062, 0.019], [s * 0.06, 1.436, -0.108, 0.0195], [0, 1.436, -0.118, 0.0195]], 6), 0.004);
  const c0 = U(0.012, col(1), col(-1), col2(1), col2(-1)), hole = cone([0, 1.4, 0], [0, 1.52, 0.012], 0.0705, 0.0785);
  const fleece = (x, y, z) => { const d = c0(x, y, z); return d > 0.02 ? d : smax(d - 0.0042 * noise(x * 62, y * 62, z * 62) - 0.001 * noise(x * 140, y * 140, z * 140), -hole(x, y, z), 0.006); };
  // ------------------------------------------------ jeans, the belt; hands; boots
  const jeans = trousers(F, bd, { t: 0.0095, R0: 0.0625, R1: 0.0665, hem: 0.088, seed: 44, amp: 1.5 });
  const pock = (x, y, z) => { if (z > -0.03) return 0; const X = Math.abs(x) - 0.075, e = Math.max(Math.abs(X) - 0.037, y - 0.978, 0.9 + Math.abs(X) * 0.42 - y); return 0.0035 * ss(0.002, -0.002, e); };
  const jean = (x, y, z) => jeans(x, y, z) - pock(x, y, z);
  const belt = band(bd, 1.0, 0.0195, 0.0195, 0.003), buckle = cut(0.0015, box([0, 1.0, 0.13], [0.029, 0.0235, 0.007], 0.006), box([0, 1.0, 0.137], [0.0205, 0.0155, 0.006], 0.003));
  const pch = U(0.003, box([-0.176, 0.958, 0.02], [0.026, 0.042, 0.032], 0.011), box([-0.181, 0.985, 0.02], [0.024, 0.017, 0.0345], 0.008)), snap = ball([-0.2055, 0.975, 0.02], 0.0055);
  const holster = U(0.004, box([0.17, 0.965, 0.03], [0.02, 0.045, 0.026], 0.008));
  const kit = (x, y, z) => Math.min(belt(x, y, z), buckle(x, y, z), pch(x, y, z), snap(x, y, z), holster(x, y, z));
  const hs = hand(1, { k: 1.05, curl: 1.15 });
  const sh = shoe({ hi: 0.07, w: 1.05, sole: 0.03, shaft: 0.05, tread: 0.9, toe: 0.005, tongue: 0 });
  const upper = (x, y, z) => sh.upper(x, y, z) - 0.0022 * ss(0.088, 0.092, z + 0.9 * Math.abs(x)) - 0.002 * ss(-0.04, -0.044, z + 0.3 * y) + 0.0022 * bump(z - 0.35 * y, 0.052, 0.006) * ss(-0.03, -0.01, y) + 0.0016 * bump(z - 0.35 * y, 0.067, 0.005) * ss(-0.03, -0.01, y);
  // ------------------------------------------------ hair, moustache
  const line = hairline({ front: 0.166, side: 0.098, back: 0.012, temple: -0.022 }), hairH = cap(fc, line, (x, y, z) => { const a = Math.atan2(x, -z); return 0.0055 + 0.003 * ss(0.1, 0.03, y) * ss(0, -0.05, z) + 0.0011 * Math.sin(a * 24 + 3 * Math.sin(y * 40)); });
  const M = fc.mouth, rnd = seeded(5), ML = [], zm = (x, y) => front(fc.skin, x, y);
  for (const s of [1, -1]) for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9, x0 = s * 0.0205 * u, y0 = M.y + 0.0165 - 0.0035 * u, x1 = s * (0.004 + 0.029 * u), y1 = M.y + 0.0058 - 0.0095 * u * u - 0.0014 * rnd(); ML.push(lock([[x0, y0, zm(x0, y0) - 0.0008, 0.0032], [(x0 + x1) / 2, (y0 + y1) / 2 + 0.0012, zm((x0 + x1) / 2, (y0 + y1) / 2) + 0.0032, 0.0037], [x1, y1, zm(x1, y1) + 0.0018, 0.0011]], [0, 0.2, 1], 0.7, 3)); }
  const mous = locks(ML, 0.0016);
  const hair = inFrame(F.head, (x, y, z) => Math.min(hairH(x, y, z), mous.sd(x, y, z)));
  const whole = (x, y, z) => { let d = Math.min(skinAll(x, y, z), jacket(x, y, z), shirt(x, y, z), fleece(x, y, z)); if (y < 1.07) d = Math.min(d, kit(x, y, z), jean(x, y, z)); if (y > 1.5) d = Math.min(d, hair(x, y, z)); return d; };
  const J = joinOf(B, JOINTS.top), JL = joinOf(B, JOINTS.legs);
  return {
    info: { eye: fc.eye, mouth: fc.mouth, nose: fc.nose },
    pieces: {
      head: { sd: (x, y, z) => Math.max(skinAll(x, y, z), 1.4 - y, Math.hypot(x, z) - 0.115), under: skinAll, box: [-0.12, 0.12, 1.395, 1.8, -0.15, 0.16], h: 0.0021, err: 0.0006, tris: 5400, first: 'neck', cuts: cutsOf(B, ['head']), join: joinOf(B, JOINTS.head), whole, reach: 0.05 },
      hair: { sd: hair, box: [-0.12, 0.12, 1.5, 1.8, -0.15, 0.16], h: 0.0021, err: 0.0008, tris: 3200, first: 'head', whole, reach: 0.04, aux: (x, y, z) => { const p = [x, y, z].map((v, i) => (v - F.head.o[i]) / S); return mous.sd(...p) < 0.001 ? mous.aux(...p) : 0.5 + 0.5 * Math.sin(Math.atan2(p[0], -p[2]) * 2.2); } },
      shirt: { sd: (x, y, z) => smax(shirt(x, y, z), Math.max(-z - 0.0, 1.17 - y), 0.002), under: shirt, box: [-0.18, 0.18, 1.16, 1.49, -0.02, 0.17], h: 0.0027, err: 0.0009, tris: 2200, first: 'spine', cuts: cutsOf(B, ['neck']), join: J, whole },
      jacket: { sd: jacket, box: [-0.62, 0.62, 0.95, 1.5, -0.19, 0.18], h: 0.004, err: 0.0012, tris: 6800, first: 'spine', cuts: cutsOf(B, ['hips', 'shL', 'shR', 'elL', 'elR']), join: J, whole },
      fleece: { sd: fleece, box: [-0.16, 0.16, 1.29, 1.51, -0.15, 0.14], h: 0.0034, err: 0.0016, tris: 2600, first: 'spine', cuts: cutsOf(B, ['shL', 'shR']), join: J, whole },
      jeans: { sd: jean, box: [-0.22, 0.22, 0.08, 1.05, -0.16, 0.15], h: 0.0042, err: 0.0013, tris: 4200, first: 'hips', cuts: cutsOf(B, ['thL', 'thR', 'knL', 'knR']), join: JL, whole },
      kit: { sd: kit, box: [-0.22, 0.22, 0.9, 1.04, -0.15, 0.15], h: 0.0027, err: 0.0009, tris: 1700, first: 'hips', whole },
      hand: { sd: hs, box: [-0.065, 0.055, -0.18, 0.045, -0.055, 0.075], h: 0.0022, err: 0.001, tris: 1000, first: 'handL', reach: 0.03 },
      shoe: { sd: upper, box: sh.box, h: 0.0028, err: 0.0009, tris: 1300, first: 'anL', reach: 0.04, whole: (x, y, z) => Math.min(sh.upper(x, y, z), sh.sole(x, y, z)) },
      sole: { sd: sh.sole, box: sh.box, h: 0.0028, err: 0.001, tris: 700, first: 'anL', reach: 0.03, whole: (x, y, z) => Math.min(sh.upper(x, y, z), sh.sole(x, y, z)) },
    },
  };
}
