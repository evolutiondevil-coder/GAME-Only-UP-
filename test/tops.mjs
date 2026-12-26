// The top of a step is what one stands on, in every map that is built of pieces:
//   1. it is drawn where it is solid (a square step on a round pedestal: one
//      stood on air at its corners, and the marks on it stuck out like rails);
//   2. nothing at the height of the top reaches far past it (it would look like
//      floor and one would fall through it): a mark, a tail, a wing.
//   node --no-warnings test/tops.mjs [map ...]   (SHOW=1: the figures)
import { existsSync } from 'node:fs';
import { MAPS } from '../src/maps.js';
import { Kit } from '../src/trail/trailMesh.js';
const KINDS = new Set(['ferry', 'elev', 'wheel', 'plate', 'stair', 'bridge', 'topple', 'page', 'ship', 'disc', 'car', 'fold']), only = process.argv.slice(2);
const MISS = 0.12, PAST = 0.3;   // (how much of the top may be a gap; how far past the edge something may lie at its height)
let bad = 0;
for (const name of Object.keys(MAPS)) {
  const own = new URL(`../src/${name}/${name}Parts.js`, import.meta.url); if ((only.length && !only.includes(name)) || !existsSync(own) || !(await import(own)).partsFor) continue;
  const at = (f) => import(`../src/${name}/${name}${f}.js`), L = (await at('Level'))[`generate${name[0].toUpperCase()}${name.slice(1)}`]({ check: false }), { partsFor } = await at('Parts'), { moverFor, pieceFor } = await at('Pieces'), W = new Map();
  for (const c of L.colliders) {
    if (!c.type || c.kind === 'ground' || c.type === 'decor' || c.render === false || c.hx > 20 || c.type === 'throw') continue;   // (a throw is drawn apart from the steps: its arm moves)
    const key = `${c.type} of zone ${c.zone}`, w = W.get(key) || { n: 0, miss: 0, past: 0 }; if (w.n >= 2) continue; W.set(key, w);
    const B = new Kit(); B.reset(); B.base(0, 0, 0, 0); if (KINDS.has(c.type)) { if (moverFor(B, c, true, 0) === false) continue; } else if (!partsFor(B, c, true, 0)) pieceFor(B, c, true, 0);
    const g = B.geometry(), p = g.attributes.position.array, ix = g.index.array, T = [], cyl = c.shape === 'cyl', hy = c.hy, X = cyl ? c.r : c.hx, Z = cyl ? c.r : c.hz; if (!ix.length) continue; w.n++;
    const past = (x, z) => (cyl ? Math.hypot(x, z) - X : Math.max(Math.abs(x) - X, Math.abs(z) - Z));
    for (let i = 0; i < ix.length; i += 3) {
      const t = [0, 1, 2].map((k) => [p[ix[i + k] * 3], p[ix[i + k] * 3 + 1], p[ix[i + k] * 3 + 2]]); if (Math.max(t[0][1], t[1][1], t[2][1]) > hy - 0.6) T.push(t);
      // flat, as high as the top, and more than a speck: how far out does it go
      const [u, v] = [1, 2].map((k) => [t[k][0] - t[0][0], t[k][2] - t[0][2]]), area = Math.abs(u[0] * v[1] - u[1] * v[0]) / 2;
      if (area > 0.02 && t.every((q) => Math.abs(q[1] - hy) < 0.05)) for (const q of t) { const o = past(q[0], q[2]); if (o > w.past) { w.past = o; w.p = c; } }
    }
    const hit = (x, z) => { let best = -9; for (const [a, b, q] of T) { const d = (b[2] - q[2]) * (a[0] - q[0]) + (q[0] - b[0]) * (a[2] - q[2]); if (Math.abs(d) < 1e-9) continue; const u = ((b[2] - q[2]) * (x - q[0]) + (q[0] - b[0]) * (z - q[2])) / d, v = ((q[2] - a[2]) * (x - q[0]) + (a[0] - q[0]) * (z - q[2])) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; const y = u * a[1] + v * b[1] + (1 - u - v) * q[1]; if (y > best && y < hy + 0.6) best = y; } return best; };
    let miss = 0, all = 0; for (let i = 0; i < 17; i++) for (let j = 0; j < 17; j++) { const x = (((i + 0.5 + 0.31 * Math.sin(j * 2.3)) / 17) * 2 - 1) * X, z = (((j + 0.5 + 0.31 * Math.sin(i * 1.7)) / 17) * 2 - 1) * Z; if (past(x, z) < -0.1) { all++; if (Math.abs(hit(x, z) - hy) > 0.25) miss++; } }
    if (all && miss / all > w.miss) { w.miss = miss / all; w.m = c; }
  }
  for (const [k, w] of W) {
    if (w.miss > MISS) { bad++; console.log(`FAIL ${name}: ${k} (at ${Math.round(w.m.s)} m): ${Math.round(w.miss * 100)}% of its top is not drawn: one stands on air there`); }
    if (w.past > PAST) { bad++; console.log(`FAIL ${name}: ${k} (at ${Math.round(w.p.s)} m): something as high as its top reaches ${w.past.toFixed(2)} m past its edge, like floor that does not hold`); }
  }
  if (process.env.SHOW) { const q = [...W]; console.log(`  ${name} gaps: ${q.sort((a, b) => b[1].miss - a[1].miss).slice(0, 14).map(([k, w]) => `${k} ${(w.miss * 100).toFixed(0)}%`).join(', ')}\n  past: ${q.sort((a, b) => b[1].past - a[1].past).slice(0, 16).map(([k, w]) => `${k} ${w.past.toFixed(2)}`).join(', ')}`); }
  console.log(`${name}: ${W.size} kinds of steps looked at`);
}
console.log(bad ? `tops: ${bad} bad` : 'tops: ok'); process.exit(bad ? 1 : 0);
