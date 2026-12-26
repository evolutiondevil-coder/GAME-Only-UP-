// A step is one thing: every piece it is made of touches another one, and all
// of them hold together (a bird whose wings hang beside its body, a key whose
// ring floats behind it). Every kind of step of every map that is built of
// pieces is made and gone through.
//   node --no-warnings test/joined.mjs [map ...]
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import { MAPS } from '../src/maps.js';
import { Kit } from '../src/trail/trailMesh.js';
const KINDS = new Set(['ferry', 'elev', 'wheel', 'plate', 'stair', 'bridge', 'topple', 'page', 'ship', 'disc', 'car', 'fold']), only = process.argv.slice(2);
const NEAR = 0.12, STEP = 0.1;   // (nearer than this looks joined; how closely their edges are gone along)
// what is meant to float: light and sparks, and what rides on the air round a thing of the station
const FREE = { fair: ['confet'], station: ['waterd', 'drops', 'bubbl', 'comet', 'rubbl', 'repul', 'orbx'] };   // drops, bubbles, rubble in the void, rings of force, a planet's ring
let bad = 0; const T = new THREE.Triangle(), V = new THREE.Vector3(), O = new THREE.Vector3();
for (const name of Object.keys(MAPS)) {
  const own = new URL(`../src/${name}/${name}Parts.js`, import.meta.url); if ((only.length && !only.includes(name)) || !existsSync(own) || !(await import(own)).partsFor) continue;
  const at = (f) => import(`../src/${name}/${name}${f}.js`), L = (await at('Level'))[`generate${name[0].toUpperCase()}${name.slice(1)}`]({ check: false }), { partsFor } = await at('Parts'), { moverFor, pieceFor } = await at('Pieces'), done = new Set();
  for (const c of L.colliders) {
    if (!c.type || c.kind === 'ground' || c.type === 'decor' || c.render === false || c.hx > 20 || c.type === 'throw') continue;
    const key = `${c.type} of zone ${c.zone}`; if (done.has(key)) continue; done.add(key);
    const B = new Kit(); B.reset(); B.base(0, 0, 0, 0); if (KINDS.has(c.type)) moverFor(B, c, true, 0); else if (!partsFor(B, c, true, 0)) pieceFor(B, c, true, 0);
    // its pieces: what hangs together by its corners
    const g = B.geometry(), p = g.attributes.position.array, ix = g.index.array, n = p.length / 3, par = Int32Array.from({ length: n }, (_, i) => i), f = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }; if (!n) continue;
    for (let t = 0; t < ix.length; t += 3) { const a = f(ix[t]); par[f(ix[t + 1])] = a; par[f(ix[t + 2])] = f(a); }
    const same = new Map(); for (let i = 0; i < n; i++) { const q = `${Math.round(p[i * 3] * 500)},${Math.round(p[i * 3 + 1] * 500)},${Math.round(p[i * 3 + 2] * 500)}`; if (same.has(q)) par[f(i)] = f(same.get(q)); else same.set(q, i); }
    const parts = new Map(), P = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
    for (let t = 0; t < ix.length; t += 3) { const r = f(ix[t]); let q = parts.get(r); if (!q) parts.set(r, q = { tri: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); const F = [P(ix[t]), P(ix[t + 1]), P(ix[t + 2])]; q.tri.push(F); for (const v of F) for (let j = 0; j < 3; j++) { q.lo[j] = Math.min(q.lo[j], v[j]); q.hi[j] = Math.max(q.hi[j], v[j]); } }
    const all = [...parts.values()], group = all.map((_, i) => i), G = (a) => { while (group[a] !== a) a = group[a]; return a; };
    const reach = (a, b) => { // does an edge of a come near a face of b
      const F = b.tri.filter((t) => [0, 1, 2].every((j) => Math.min(t[0][j], t[1][j], t[2][j]) < a.hi[j] + NEAR && Math.max(t[0][j], t[1][j], t[2][j]) > a.lo[j] - NEAR)); if (!F.length) return false;
      for (const t of a.tri) for (let e = 0; e < 3; e++) { const u = t[e], v = t[(e + 1) % 3], l = Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]), m = Math.max(1, Math.ceil(l / STEP)); for (let k = 0; k < m; k++) { const w = [0, 1, 2].map((j) => u[j] + ((v[j] - u[j]) * k) / m); if ([0, 1, 2].some((j) => w[j] < b.lo[j] - NEAR || w[j] > b.hi[j] + NEAR)) continue; V.set(...w); for (const q of F) { T.a.set(...q[0]); T.b.set(...q[1]); T.c.set(...q[2]); T.closestPointToPoint(V, O); if (O.distanceToSquared(V) < NEAR * NEAR) return true; } } }
      return false;
    };
    for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) { if (G(i) === G(k) || [0, 1, 2].some((j) => all[i].lo[j] > all[k].hi[j] + NEAR || all[k].lo[j] > all[i].hi[j] + NEAR)) continue; if (reach(all[i], all[k]) || reach(all[k], all[i])) group[G(k)] = G(i); }
    const sets = new Map(); all.forEach((q, i) => { const r = G(i), s = sets.get(r) || { n: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }; s.n += q.tri.length; for (let j = 0; j < 3; j++) { s.lo[j] = Math.min(s.lo[j], q.lo[j]); s.hi[j] = Math.max(s.hi[j], q.hi[j]); } sets.set(r, s); });
    if (sets.size > 1) { // (what lies wholly within another piece is not seen)
      const S = [...sets.values()].sort((a, b) => b.n - a.n), loose = S.slice(1).filter((s) => Math.max(...s.hi.map((h, j) => h - s.lo[j])) > 0.12 && !all.some((q) => q.tri.length > 11 && [0, 1, 2].every((j) => q.lo[j] < s.lo[j] - 0.02 && q.hi[j] > s.hi[j] + 0.02))); if (loose.length && !(FREE[name] || []).includes(c.type)) { bad++; const s = loose[0]; console.log(`FAIL ${name}: ${key} (at ${Math.round(c.s)} m): ${loose.length} loose of ${all.length} pieces, e.g. ${s.hi.map((h, j) => (h - s.lo[j]).toFixed(2)).join(' x ')} m at ${s.hi.map((h, j) => ((h + s.lo[j]) / 2).toFixed(2))} (half height ${c.hy.toFixed(2)})`); }
    }
  }
  console.log(`${name}: ${done.size} kinds of steps gone through`);
}
console.log(bad ? `joined: ${bad} bad` : 'joined: ok'); process.exit(bad ? 1 : 0);
