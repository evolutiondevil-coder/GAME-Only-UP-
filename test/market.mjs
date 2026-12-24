// The supermarket: its own ways of moving, ridden with the game's physics, and
// what was promised of its steps.
//   node test/market.mjs
import { generateMarket, MARKET_ZONES } from '../src/market/marketLevel.js';
import { T } from '../src/market/marketSteps.js';
import { updateDynamics, resetDynamics } from '../src/level.js';
import { createPlayer, placePlayer, stepPlayer, footprintHit, setBounds, setFields, setHolds } from '../src/physics.js';
import { PHYS } from '../src/config.js';
import { Near } from '../src/near.js';

const L = generateMarket({ check: true }), cols = L.colliders;
let bad = 0;
const check = (ok, m) => { if (!ok) { bad++; console.log('FAIL', m); } };
check(!L.problems.length, L.problems.join('; '));
setBounds((p) => L.course.clampPlayer(p)); setFields(L.fields); setHolds(L.holds);
const near = new Near(L);
let time = 0;
const go = (p, mx, mz, jump = false, held = false) => {
  time += PHYS.DT;
  updateDynamics(L.dynamic, time); L.near(p, time);
  stepPlayer(p, { mx, mz, jumpPressed: jump, jumpHeld: held }, near.at(p.x, p.y, p.z), PHYS.DT);
};
const stand = (x, y, z) => { const p = createPlayer(x, y, z); placePlayer(p, x, y, z); L.course.hint = -1; return p; };

// 1. the moving stairs: walked onto and then only stood on, and run up
for (const e of L.features.stairs) for (const walk of [false, true]) for (const off of [-0.55, 0, 0.55]) {
  const low = cols[e.low], high = cols[e.high], p = stand(low.x - e.uz * off, low.y + low.hy, low.z + e.ux * off);
  let ok = false, t = 0, most = -1e9;
  while (t < 40 && !ok) {
    const on = p.ground && p.ground.kind === 'stair', push = !on || walk ? 1 : 0;
    go(p, e.ux * push, e.uz * push);
    t += PHYS.DT; most = Math.max(most, p.y);
    ok = p.grounded && p.ground === high;
    if (p.y < low.y - 2 || (!p.grounded && t > 1 && p.y > high.y + 3)) break;
  }
  check(ok, `the escalator at s=${low.s.toFixed(0)}, ${walk ? 'running' : 'standing'}, ${off}: y ${p.y.toFixed(1)} of ${(high.y + high.hy).toFixed(1)} after ${t.toFixed(1)} s`);
}

// 2. the lines of plates: wait for one, jump on, ride along, jump off
for (const l of L.features.lines) {
  const i = L.stepOf.get(l.ids[0]), from = cols[L.path[i - 1].exit], to = cols[L.path[i + 1].entry], p = stand(from.x, from.y + from.hy, from.z);
  let ok = false, t = 0, phase = 0, jumped = 0;
  while (t < 60 && !ok) {
    t += PHYS.DT;
    let mx = 0, mz = 0, jump = false;
    const along = (q) => (q.x - l.x0) * l.ux + (q.z - l.z0) * l.uz, me = along(p);
    if (phase === 0) {
      // to the edge, and off when a plate has just come up in front
      const edge = !footprintHit(from, p.x + l.ux * 0.35, p.z + l.uz * 0.35, 0);
      if (!edge) { mx = l.ux * 0.4; mz = l.uz * 0.4; } else {
        const c = l.ids.map((id) => cols[id]).find((q) => along(q) > me + 2.0 && along(q) < me + 2.7 && q.y + q.hy > l.top - 0.1);
        if (c) { phase = 1; jump = true; jumped = t; }
      }
    } else if (phase === 1) {
      const c = l.ids.map((id) => cols[id]).filter((q) => along(q) > me - 1).sort((a, b) => Math.abs(along(a) - me - 0.4) - Math.abs(along(b) - me - 0.4))[0];
      if (p.grounded && p.ground.kind === 'stair' && t > jumped + 0.2) phase = 2;
      else if (c) { const d = Math.hypot(c.x - p.x, c.z - p.z) || 1; mx = (c.x - p.x) / Math.max(d, 0.6); mz = (c.z - p.z) / Math.max(d, 0.6); }
    } else if (phase === 2) {
      // (to its front edge, and off as soon as the deck is near enough)
      const c = p.ground, d = c ? (p.x - c.x) * l.ux + (p.z - c.z) * l.uz : 1;
      mx = l.ux * (d < 0.8 ? 0.35 : 0); mz = l.uz * (d < 0.8 ? 0.35 : 0);
      if (l.L + 0.55 - me < 2.9) { phase = 3; jump = true; mx = l.ux; mz = l.uz; }
    } else { const d = Math.hypot(to.x - p.x, to.z - p.z) || 1; mx = (to.x - p.x) / Math.max(1, d); mz = (to.z - p.z) / Math.max(1, d); }
    if (process.env.TR && cols[l.ids[0]].s.toFixed(0) === process.env.TR && phase === 3 && (t * 120 | 0) % 6 === 0) console.log(t.toFixed(2), 'me', (l.L - me).toFixed(2), 'y', (p.y - l.top).toFixed(2), 'v', (p.vx * l.ux + p.vz * l.uz).toFixed(2), p.grounded, 'to', (l.L - along(to)).toFixed(2), to.type, to.r, (to.y + to.hy - l.top).toFixed(2));
    go(p, mx, mz, jump, phase === 1 || phase === 3);
    ok = p.grounded && p.ground === to;
    if (p.y < l.top - 3) break;
  }
  check(ok, `the line at s=${cols[l.ids[0]].s.toFixed(0)}: phase ${phase}, y ${p.y.toFixed(1)} of ${l.top.toFixed(1)}, ${t.toFixed(1)} s`);
}

// 3. the tall boxes: run at them without waiting, they lie there in time
for (const q of L.features.topples) {
  resetDynamics(L);
  const c = cols[q.id], i = L.stepOf.get(q.id), before = cols[L.path[i - 2].exit], deck = cols[L.path[i - 1].exit], next = cols[L.path[i + 1].entry];
  check(!c.solid, 'a box lies before anyone came');
  const p = stand(before.x, before.y + before.hy, before.z), way = [deck, c, next];
  let k = 0, t = 0, ok = false;
  while (t < 15 && !ok) {
    t += PHYS.DT;
    const to = way[k], d = Math.hypot(to.x - p.x, to.z - p.z) || 1, mx = (to.x - p.x) / d, mz = (to.z - p.z) / d;
    let jump = false;
    if (p.grounded) { if (p.ground === to) { k++; if (k === 3) { ok = true; break; } continue; } if (!footprintHit(p.ground, p.x + mx * 0.25, p.z + mz * 0.25, 0)) jump = true; }
    go(p, mx, mz, jump, !p.grounded || jump);
    if (p.y < deck.y - 6) break;
  }
  check(ok, `the box at s=${c.s.toFixed(0)}: not over it (at ${k}, y ${p.y.toFixed(1)})`);
}

// 4. the belts carry whoever stands on them
for (const c of cols.filter((q) => q.belt)) {
  const p = stand(c.x, c.y + c.hy, c.z);
  for (let k = 0; k < 60; k++) go(p, 0, 0);
  const d = (p.x - c.x) * Math.sin(c.yaw) + (p.z - c.z) * Math.cos(c.yaw);
  check(Math.abs(d - c.beltV * 0.5) < 0.05, `belt ${c.id} carried ${d.toFixed(2)} m in half a second`);
}

// 5. many kinds, each department its own, never the same one twice in a row
const kinds = new Set(L.path.map((p) => p.type).filter((t) => T[t] && !['checkpoint', 'launch', 'goal'].includes(t)));
check(kinds.size >= 125, `only ${kinds.size} kinds of steps on the way`);
const own = new Map();
MARKET_ZONES.forEach((z, i) => z.types.forEach(([t]) => { check(!own.has(t), `${t} in two departments`); own.set(t, i); }));
let twice = 0;
for (let i = 1; i < L.path.length; i++) { const a = L.path[i - 1], b = L.path[i]; if (a.type === b.type && T[a.type] && !['launch', 'checkpoint'].includes(a.type) && !b.spring) { twice++; console.log('  twice', a.type, 'at', cols[a.entry].s.toFixed(0)); } }
check(!twice, `${twice} times the same step twice in a row`);

// 6. what holds them: everything thin has a stand on the floor, hangs from the ceiling or runs on a rail
for (const c of cols) if (T[c.type] && T[c.type].t && T[c.type].sup !== 'none' && T[c.type].sup !== 'hang' && c.kind !== 'mover' && c.foot === undefined) check(false, `${c.type} ${c.id} hangs in the air`);
setBounds(null); setFields([]); setHolds(null);
console.log(`market: ${kinds.size} kinds of steps, ${L.path.length} steps, ${L.routeLen.toFixed(0)} m, ${twice} twice in a row; escalators ${L.features.stairs.length}, lines ${L.features.lines.length}, boxes ${L.features.topples.length}, belts ${cols.filter((q) => q.belt).length}; failures ${bad}`);
process.exit(bad ? 1 : 0);
