// No two surfaces of a step lie in one another: where two faces of a different
// colour or picture look the same way from the same place, the graphics card
// cannot tell which is in front, and they flicker as one moves (z-fighting).
// Every kind of step of every map that is built of pieces is made and searched.
//   node --no-warnings test/flicker.mjs [map ...]
import { existsSync } from 'node:fs';
import { MAPS } from '../src/maps.js';
import { Kit } from '../src/trail/trailMesh.js';
const KINDS = new Set(['ferry', 'elev', 'wheel', 'plate', 'stair', 'bridge', 'topple', 'page', 'ship', 'disc', 'car', 'fold']), only = process.argv.slice(2);
const GAP = 0.0025, AREA = 0.012;   // (nearer than this is one place; and how much of them has to overlap, m2)
let bad = 0;
/** how much of the triangles a and b, both in one plane, overlap */
function overlap(a, b) {
  let P = a; const s = Math.sign((b[1][0] - b[0][0]) * (b[2][1] - b[0][1]) - (b[1][1] - b[0][1]) * (b[2][0] - b[0][0])); if (!s) return 0;
  for (let i = 0; i < 3 && P.length; i++) {
    const [px, py] = b[i], [qx, qy] = b[(i + 1) % 3], d = (p) => s * ((qx - px) * (p[1] - py) - (qy - py) * (p[0] - px)), out = [];
    for (let k = 0; k < P.length; k++) { const u = P[k], v = P[(k + 1) % P.length], du = d(u), dv = d(v); if (du >= 0) out.push(u); if ((du > 0 && dv < 0) || (du < 0 && dv > 0)) { const t = du / (du - dv); out.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]); } }
    P = out;
  }
  let A = 0; for (let k = 0; k < P.length; k++) { const u = P[k], v = P[(k + 1) % P.length]; A += u[0] * v[1] - u[1] * v[0]; } return Math.abs(A) / 2;
}
for (const name of Object.keys(MAPS)) {
  const own = new URL(`../src/${name}/${name}Parts.js`, import.meta.url); if ((only.length && !only.includes(name)) || !existsSync(own) || !(await import(own)).partsFor) continue;
  const at = (f) => import(`../src/${name}/${name}${f}.js`), L = (await at('Level'))[`generate${name[0].toUpperCase()}${name.slice(1)}`]({ check: false }), { partsFor } = await at('Parts'), { moverFor, pieceFor } = await at('Pieces'), done = new Map(), said = new Set();
  for (const c of L.colliders) {
    if (!c.type || c.kind === 'ground' || c.type === 'decor' || c.render === false || c.hx > 20) continue;
    const key = `${c.type} of zone ${c.zone}`, n = done.get(key) || 0; if (n >= 5) continue; done.set(key, n + 1);
    const B = new Kit(); B.reset(); B.base(0, 0, 0, 0); if (KINDS.has(c.type)) moverFor(B, c, true, 0); else if (!partsFor(B, c, true, 0)) pieceFor(B, c, true, 0);
    const g = B.geometry(), p = g.attributes.position.array, ix = g.index.array, col = g.attributes.aCol, mat = g.attributes.aMat, planes = new Map();
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, d] = [0, 1, 2].map((k) => { const j = ix[i + k] * 3; return [p[j], p[j + 1], p[j + 2]]; }), u = b.map((v, k) => v - a[k]), v = d.map((e, k) => e - a[k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m); if (l < 0.012) continue;
      m.forEach((_, k) => { m[k] /= l; }); const off = m[0] * a[0] + m[1] * a[1] + m[2] * a[2], j = ix[i], look = [0, 1, 2].map((k) => Math.round(col.array[j * col.itemSize + k] * 40 / (col.normalized ? 255 : 1))).join() + '/' + Math.round(mat.array[j * mat.itemSize]);
      const ax = Math.abs(m[0]) > 0.7 ? [1, 2] : Math.abs(m[1]) > 0.7 ? [0, 2] : [0, 1], T = { q: [a, b, d].map((e) => [e[ax[0]], e[ax[1]]]), m, off, look, at: a, f: Math.max(Math.abs(m[0]), Math.abs(m[1]), Math.abs(m[2])) };
      const k0 = m.map((e) => Math.round(e * 12)).join(); if (!planes.has(k0)) planes.set(k0, []); planes.get(k0).push(T);
    }
    for (const S of planes.values()) {
      S.sort((a, b) => a.off - b.off); let sum = 0, w = null;
      for (let i = 0; i < S.length; i++) for (let k = i + 1; k < S.length && S[k].off - S[i].off < GAP; k++) { if (S[i].look === S[k].look || S[i].m[0] * S[k].m[0] + S[i].m[1] * S[k].m[1] + S[i].m[2] * S[k].m[2] < 0.99999) continue; const A = overlap(S[i].q, S[k].q) / S[i].f; if (A > 0.0004) { sum += A; w = [S[i], S[k]]; } }
      if (sum > AREA && !said.has(key)) { said.add(key); bad++; console.log(`FAIL ${name}: ${key} (at ${Math.round(c.s)} m): two surfaces lie in one another on ${sum.toFixed(3)} m2, looking ${w[0].m.map((e) => e.toFixed(1))}, near ${w[0].at.map((e) => e.toFixed(2))} (its top is at ${c.hy.toFixed(2)})`); }
    }
  }
  console.log(`${name}: ${done.size} kinds of steps searched`);
}
console.log(bad ? `flicker: ${bad} bad` : 'flicker: ok'); process.exit(bad ? 1 : 0);
