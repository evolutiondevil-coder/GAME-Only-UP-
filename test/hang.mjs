// Nothing hangs in the air over a step: every kind of step of every map that is
// built of pieces is made, and each of its pieces that is wholly over the top
// has to touch another one (a lit ring drawn with the frame of the thing before
// it floats metres above the step it belongs to).
//   node --no-warnings test/hang.mjs [map ...]
import { existsSync } from 'node:fs';
import { MAPS } from '../src/maps.js';
import { Kit } from '../src/trail/trailMesh.js';
const KINDS = new Set(['ferry', 'elev', 'wheel', 'plate', 'stair', 'bridge', 'topple', 'page', 'ship', 'disc', 'car', 'fold']), only = process.argv.slice(2);
let bad = 0;
for (const name of Object.keys(MAPS)) {
  const own = new URL(`../src/${name}/${name}Parts.js`, import.meta.url); if ((only.length && !only.includes(name)) || !existsSync(own) || !(await import(own)).partsFor) continue;
  const at = (f) => import(`../src/${name}/${name}${f}.js`), L = (await at('Level'))[`generate${name[0].toUpperCase()}${name.slice(1)}`]({ check: false }), { partsFor } = await at('Parts'), { moverFor, pieceFor } = await at('Pieces'), done = new Set();
  for (const c of L.colliders) {
    if (!c.type || c.kind === 'ground' || c.type === 'decor' || c.render === false) continue;
    const key = `${c.type} of zone ${c.zone}`, k = key + (c.tint || 0) % 6; if (done.has(k)) continue; done.add(k);
    const B = new Kit(); B.reset(); B.base(0, 0, 0, 0); if (KINDS.has(c.type)) moverFor(B, c, true, 0); else if (!partsFor(B, c, true, 0)) pieceFor(B, c, true, 0);
    // its pieces: what hangs together by its corners
    const g = B.geometry(), p = g.attributes.position.array, ix = g.index.array, n = p.length / 3, par = Int32Array.from({ length: n }, (_, i) => i), f = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
    for (let t = 0; t < ix.length; t += 3) { const a = f(ix[t]); par[f(ix[t + 1])] = a; par[f(ix[t + 2])] = f(a); }
    const same = new Map(); for (let i = 0; i < n; i++) { const q = `${Math.round(p[i * 3] * 500)},${Math.round(p[i * 3 + 1] * 500)},${Math.round(p[i * 3 + 2] * 500)}`; if (same.has(q)) par[f(i)] = f(same.get(q)); else same.set(q, i); }
    const box = new Map(); for (let i = 0; i < n; i++) { const r = f(i), b = box.get(r) || [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let j = 0; j < 3; j++) { const v = p[i * 3 + j]; if (v < b[j]) b[j] = v; if (v > b[j + 3]) b[j + 3] = v; } box.set(r, b); }
    const all = [...box.values()];
    for (const b of all) {
      if (b[1] < c.hy + 0.12 || Math.min(b[3] - b[0], b[5] - b[2]) < 0.02) continue;
      if (all.some((o) => o !== b && o[4] > b[1] - 0.05 && o[1] < b[4] + 0.05 && o[3] > b[0] - 0.03 && o[0] < b[3] + 0.03 && o[5] > b[2] - 0.03 && o[2] < b[5] + 0.03)) continue;
      bad++; console.log(`FAIL ${name}: ${key} (at ${Math.round(c.s)} m): something ${(b[3] - b[0]).toFixed(2)} x ${(b[5] - b[2]).toFixed(2)} m floats ${(b[1] - c.hy).toFixed(2)} m over it`);
    }
  }
  console.log(`${name}: ${done.size} steps built`);
}
console.log(bad ? `hang: ${bad} bad` : 'hang: ok'); process.exit(bad ? 1 : 0);
