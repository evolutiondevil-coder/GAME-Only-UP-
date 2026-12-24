// What one sees of a boat carries the hero, up to the tip of its bow (and so do
// a whale's back, a hippo's head, a crocodile's snout); and on the Island no
// path leads on by land past the steps: every one is a cove or an island.
//   node test/boats.mjs
import { updateDynamics } from '../src/level.js';
import { generatePeak } from '../src/peak/peakLevel.js';
import { generateJungle } from '../src/jungle/jungleLevel.js';
import { PATHS, SNOW, peakZoneAt } from '../src/peak/peakCourse.js';
import { peakParts } from '../src/peak/peakParts.js';
import { createPlayer, placePlayer, stepPlayer, footprintHit, circlePush, setBounds, setFields, setHolds, setLand } from '../src/physics.js';
import { PHYS } from '../src/config.js';

let bad = 0;
const fail = (m) => { if (bad++ < 20) console.log('FAIL ' + m); };
const SR = PHYS.RADIUS * PHYS.SUPPORT;
const peak = generatePeak(), jungle = generateJungle();
// (after the levels are made: they set these for themselves; no bounds = the tower's circle)
setHolds(null); setFields([]); setBounds(() => {}); setLand(null, null);
let boats = 0;
for (const L of [peak, jungle]) for (const c of L.colliders) {
  if (!c.deck) continue;
  boats++;
  const world = ([x, z]) => { const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); return [c.x + cs * x + sn * z, c.z - sn * x + cs * z]; };
  const D = c.deck, N = D.length / 2, name = `${L.map} ${c.type} #${c.id}`;
  // its corners bulge outwards
  for (let i = 0; i < N; i++) {
    const [a, b, e] = [i, (i + 1) % N, (i + 2) % N].map((k) => [D[k * 2], D[k * 2 + 1]]), x = (b[0] - a[0]) * (e[1] - b[1]) - (b[1] - a[1]) * (e[0] - b[0]);
    if (x < -1e-9) { fail(`${name}: the outline is dented at ${i}`); break; }
  }
  // dropped anywhere on it, one stands (or is thrown on)
  const dive = c.kind === 'dive', T0 = 3 + (c.id % 7), p = createPlayer(0, 0, 0);
  for (let k = 0; k < N; k++) {
    let T = T0;
    updateDynamics([c], T); if (dive && !c.solid) continue;
    const [x, z] = world([D[k * 2] * 0.98, D[k * 2 + 1] * 0.98]);
    placePlayer(p, x, c.y + c.hy + 0.06, z);
    let ok = false;
    for (let i = 0; i < 40 && !ok; i++) { T += PHYS.DT; updateDynamics([c], T); stepPlayer(p, { mx: 0, mz: 0 }, [c], PHYS.DT); ok = p.ground === c || p.events.some((e) => e.t === 'boost' || (e.t === 'land' && e.c === c)); }
    if (!ok && c.solid) { fail(`${name}: one falls through it at ${D[k * 2].toFixed(2)}, ${D[k * 2 + 1].toFixed(2)}`); break; }
  }
  // run from the stern over the bow: one falls only past its tip
  if (['rowboat', 'box', 'ferry'].includes(c.type)) {
    const tip = Math.max(...D.filter((_, i) => i % 2)); let T = T0, last = -9;
    updateDynamics([c], T); { const [x, z] = world([0, -c.hz * 0.8]); placePlayer(p, x, c.y + c.hy + 0.02, z); }
    for (let i = 0; i < 600; i++) {
      T += PHYS.DT; updateDynamics([c], T); stepPlayer(p, { mx: Math.sin(c.yaw) * 0.5, mz: Math.cos(c.yaw) * 0.5 }, [c], PHYS.DT);
      if (i > 5 && !p.grounded) break;
      last = Math.sin(c.yaw) * (p.x - c.x) + Math.cos(c.yaw) * (p.z - c.z);
    }
    if (last < tip) fail(`${name}: falls at ${last.toFixed(2)} m, the bow ends at ${tip.toFixed(2)}`);
  }
  // in the water beside it one is pushed out, never in
  const out = { x: 0, z: 0 };
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, r = c.br * 0.8, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
    let q = { x, z }; for (let i = 0; i < 4 && circlePush(c, q.x, q.z, PHYS.RADIUS, out); i++) q = { x: q.x + out.x * 1.0001, z: q.z + out.z * 1.0001 };
    if (footprintHit(c, q.x, q.z, PHYS.RADIUS * 0.98)) { fail(`${name}: stuck in its side`); break; }
  }
}
if (boats < 60) fail(`only ${boats} of them`);

// what is drawn of a boat at the height of its floor lies over what carries
{
  const parts = peakParts(), lib = { cache: new Map(), sets: {}, tile: () => [1, 1], get: () => null }, seen = new Map(), C = peak.course;
  for (const c of peak.colliders) {
    if (!['rowboat', 'box', 'ferry'].includes(c.type)) continue;
    const n = seen.get(c.type + c.zone) || 0; if (n > 2) continue; seen.set(c.type + c.zone, n + 1);
    c.aw = c.zone < 3 ? C.W(c.s) - (c.kind === 'mover' ? c.ay : c.y) : undefined;
    const q = { ...c, x: 0, z: 0, yaw: 0 }; let far = 0;
    for (const { geo } of parts(c, lib)) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - c.hy) < 0.09 && !footprintHit(q, p.getX(i), p.getZ(i), SR + 0.12)) far = Math.max(far, 1);
    }
    if (far) fail(`${c.type} #${c.id}: its floor is wider than what carries`);
  }
}

// from no path can one walk on past the steps: over dry land no steeper than a foot can hold
{
  const C = peak.course, G = 1, STEEP = 1.25;
  for (const p of PATHS) {
    const f = C.toWorld((p.s0 + p.s1) / 2, 0), mid = (p.s0 + p.s1) / 2, H = new Map(), todo = [[0, 0]], done = new Set(['0,0']);
    const at = (i, j) => { const k = i + ',' + j; if (!H.has(k)) { const x = f.x + i * G, z = f.z + j * G, h = C.height(x, z), s = C.last.near ? C.last.s : NaN; H.set(k, { h, s, d: C.last.d }); } return H.get(k); };
    let out = null, size = 0;
    while (todo.length && !out && size < 90000) {
      const [i, j] = todo.pop(), a = at(i, j); size++;
      if (a.s === a.s && Math.abs(a.s - mid) < 900 && (a.s > p.s1 + 45 || a.s < p.s0 - 45)) { out = a; break; }
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = (i + u) + ',' + (j + v); if (done.has(k)) continue;
        const b = at(i + u, j + v), W = p.zone === 1 ? 0 : peakZoneAt(p.s0) === SNOW ? C.W(mid) - 3 : C.W(b.s === b.s ? b.s : mid);
        if (b.h < W + 0.1) continue;
        // (on a slope like a roof nobody walks, not across it either)
        if (Math.hypot(at(i + u + 1, j + v).h - at(i + u - 1, j + v).h, at(i + u, j + v + 1).h - at(i + u, j + v - 1).h) / (2 * G) > STEEP) continue;
        done.add(k); todo.push([i + u, j + v]);
      }
    }
    if (out) fail(`path ${p.s0}-${p.s1} (zone ${p.zone}): one can walk round the steps, to ${out.s.toFixed(0)} m, ${out.d.toFixed(0)} m beside the way`);
  }
}
console.log(`boats: ${boats} floors, ${PATHS.length} paths, failures ${bad}`);
process.exit(bad ? 1 : 0);
