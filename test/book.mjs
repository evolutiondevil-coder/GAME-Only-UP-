// The living book: its own ways of moving, ridden with the game's physics, and
// what was promised of its steps.
//   node test/book.mjs
import { generateBook, BOOK_ZONES } from '../src/book/bookLevel.js';
import { ZONES, SPACE, TURN, LIGHT, secretLetters } from '../src/book/bookConfig.js';
import { T } from '../src/book/bookSteps.js';
import { updateDynamics, resetDynamics } from '../src/level.js';
import { createPlayer, placePlayer, stepPlayer, footprintHit, setBounds, setFields, setHolds } from '../src/physics.js';
import { PHYS } from '../src/config.js';
import { Near } from '../src/near.js';

const L = generateBook({ check: true }), cols = L.colliders;
let bad = 0;
const check = (ok, m) => { if (!ok) { bad++; console.log('FAIL', m); } };
check(!L.problems.length, L.problems.join('; '));
setBounds((p) => L.course.clampPlayer(p)); setFields(L.fields); setHolds(L.holds);
const near = new Near(L);
let time = 0;
const go = (p, mx, mz, jump = false, held = false) => {
  time += PHYS.DT;
  updateDynamics(L.dynamic, time); L.near(p, time);
  const g = L.gravity(p.x, p.z);
  if (p.mods) { p.mods.grav = g; p.mods.fall = g; }
  stepPlayer(p, { mx, mz, jumpPressed: jump, jumpHeld: held }, near.at(p.x, p.y, p.z), PHYS.DT);
};
const stand = (x, y, z) => { const p = createPlayer(x, y, z); placePlayer(p, x, y, z); L.course.hint = -1; return p; };
const before = (id) => cols[L.path[L.stepOf.get(id) - 1].exit], after = (id) => cols[L.path[L.stepOf.get(id) + 1].entry];

/** From deck to deck on something that comes and goes: wait at the edge till it is near and still
    enough, step over to it, ride, and off when the other deck is near. free: no jump is needed. */
function ride(id, name, most) {
  const c = cols[id], from = before(id), to = after(id), p = stand(from.x, from.y + from.hy, from.z);
  const toward = (q, m) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; return [dx / Math.max(d, m), dz / Math.max(d, m)]; };
  const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) - (a.shape === 'cyl' ? a.r : Math.min(a.hx, a.hz)) - (b.shape === 'cyl' ? b.r : Math.min(b.hx, b.hz));
  let t = 0, phase = 0, ok = false, low = 1e9, high = -1e9, away = 0;
  while (t < most && !ok) {
    t += PHYS.DT;
    let mx = 0, mz = 0, jump = false;
    if (phase === 0) {
      const l = Math.hypot(c.x - from.x, c.z - from.z) || 1, ux = (c.x - from.x) / l, uz = (c.z - from.z) / l, dy = c.y + c.hy - p.y;
      const near = gap(c, from) < 2.0 && dy < 0.75 && dy > -0.8;
      if (footprintHit(from, p.x + ux * 0.3, p.z + uz * 0.3, 0)) { if (gap(c, from) < 6) { mx = ux * 0.5; mz = uz * 0.5; } } else if (near) { jump = true; [mx, mz] = [ux, uz]; phase = 1; }
    } else if (phase === 1) {
      [mx, mz] = toward(c, 0.7);
      if (p.grounded && p.ground === c) phase = 2;
    } else if (phase === 2) {
      // (stood on, no hand moved, till the other deck is near)
      low = Math.min(low, p.y); high = Math.max(high, p.y); away = Math.max(away, Math.hypot(p.x - c.x, p.z - c.z));
      if (!p.grounded && p.y < c.y - 0.6) break;
      const dy = to.y + to.hy - p.y;
      if (gap(c, to) < 2.0 && dy < 0.8 && dy > -1.4) phase = 3;
    } else if (phase === 3) {
      [mx, mz] = toward(to, 0.7);
      if (p.grounded && p.ground === c && !footprintHit(c, p.x + mx * 0.3, p.z + mz * 0.3, 0)) jump = true;
    }
    go(p, mx, mz, jump, phase === 1 || phase === 3);
    ok = p.grounded && p.ground === to;
    if (p.y < Math.min(from.y, to.y, c.kind === 'page' ? 1e9 : 1e9) - 4) break;
  }
  check(ok, `${name} at s=${c.s === undefined ? '?' : c.s.toFixed(0)}: phase ${phase}, y ${p.y.toFixed(1)} of ${(to.y + to.hy).toFixed(1)}, after ${t.toFixed(1)} s`);
  return { t, low, high, away };
}

// 1. the pages that turn, the things that carry you on, the lifts
let slow = 0;
for (const f of L.features.turns) { const r = ride(f.id, f.big ? 'the great page' : 'a page', 45); slow = Math.max(slow, r.t); if (f.big) check(r.high - r.low > TURN.R * 0.5, `the great page rose only ${(r.high - r.low).toFixed(1)} m`); }
check(L.features.turns.filter((f) => f.big).length === ZONES.length - 1, 'a chapter without its page');
for (const f of L.features.ferries) ride(f.id, 'a ferry', 60);
for (const f of L.features.elevs) { const r = ride(f.id, 'a lift', 40); check(r.high - r.low > 2.5, `a lift of ${(r.high - r.low).toFixed(1)} m`); }

// 2. the lines of plates: wait for one, jump on, ride along, jump off
for (const l of L.features.lines) {
  const from = before(l.ids[0]), to = after(l.ids[0]), p = stand(from.x, from.y + from.hy, from.z);
  let ok = false, t = 0, phase = 0, jumped = 0;
  while (t < 60 && !ok) {
    t += PHYS.DT;
    let mx = 0, mz = 0, jump = false;
    const along = (q) => (q.x - l.x0) * l.ux + (q.z - l.z0) * l.uz, me = along(p);
    if (phase === 0) {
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
      const c = p.ground, d = c ? (p.x - c.x) * l.ux + (p.z - c.z) * l.uz : 1;
      mx = l.ux * (d < 0.8 ? 0.35 : 0); mz = l.uz * (d < 0.8 ? 0.35 : 0);
      if (l.L + 0.55 - me < 2.9) { phase = 3; jump = true; mx = l.ux; mz = l.uz; }
    } else { const d = Math.hypot(to.x - p.x, to.z - p.z) || 1; mx = (to.x - p.x) / Math.max(1, d); mz = (to.z - p.z) / Math.max(1, d); }
    go(p, mx, mz, jump, phase === 1 || phase === 3);
    ok = p.grounded && p.ground === to;
    if (p.y < l.top - 3) break;
  }
  check(ok, `the line at s=${cols[l.ids[0]].s.toFixed(0)}: phase ${phase}, y ${p.y.toFixed(1)} of ${l.top.toFixed(1)}, ${t.toFixed(1)} s`);
}

// 3. the folded strips: run at them without waiting, they lie there in time
for (const q of L.features.topples) {
  resetDynamics(L);
  const c = cols[q.id], i = L.stepOf.get(q.id), first = cols[L.path[i - 2].exit], deck = cols[L.path[i - 1].exit], next = cols[L.path[i + 1].entry];
  check(!c.solid, 'a strip lies before anyone came');
  const p = stand(first.x, first.y + first.hy, first.z), way = [deck, c, next];
  let k = 0, t = 0, ok = false;
  while (t < 15 && !ok) {
    t += PHYS.DT;
    const to = way[k], d = Math.hypot(to.x - p.x, to.z - p.z) || 1, mx = (to.x - p.x) / d, mz = (to.z - p.z) / d;
    let jump = false;
    if (p.grounded) { if (p.ground === to) { k++; if (k === 3) { ok = true; break; } continue; } if (!footprintHit(p.ground, p.x + mx * 0.25, p.z + mz * 0.25, 0)) jump = true; }
    go(p, mx, mz, jump, !p.grounded || jump);
    if (p.y < deck.y - 6) break;
  }
  check(ok, `the strip at s=${c.s.toFixed(0)}: not over it (at ${k}, y ${p.y.toFixed(1)})`);
}

// 4. among the paper planets a jump goes twice as high, elsewhere it is what it is
const leap = (s) => {
  const c = cols.filter((q) => q.kind === 'checkpoint' && q.r > 1).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0], p = stand(c.x, c.y + c.hy, c.z);
  let top = 0;
  for (let k = 0; k < 20; k++) go(p, 0, 0);
  go(p, 0, 0, true, true);
  for (let k = 0; k < 200; k++) { go(p, 0, 0, false, true); top = Math.max(top, p.y - c.y - c.hy); }
  return top;
};
const a = leap(1000), b = leap((ZONES[SPACE].s0 + ZONES[SPACE + 1].s0) / 2);
check(b / a > 0.85 / LIGHT && b / a < 1.15 / LIGHT, `a jump of ${a.toFixed(2)} m, among the planets ${b.toFixed(2)} m`);

// 5. many kinds, each chapter its own, never the same one twice in a row but in the chains
const kinds = new Set(L.path.map((p) => p.type).filter((t) => T[t] && !['checkpoint', 'launch', 'goal'].includes(t)));
check(kinds.size >= 125, `only ${kinds.size} kinds of steps on the way`);
const own = new Map();
BOOK_ZONES.forEach((z, i) => z.types.forEach(([t]) => { check(!own.has(t), `${t} in two chapters`); own.set(t, i); }));
let twice = 0;
for (let i = 1; i < L.path.length; i++) {
  const p = L.path[i - 1], q = L.path[i], ch = cols[q.entry].chain;
  if (p.type === q.type && T[p.type] && !['launch', 'checkpoint'].includes(p.type) && !q.spring && (ch === undefined || cols[p.exit].chain !== ch)) { twice++; console.log('  twice', p.type, 'at', cols[p.entry].s.toFixed(0)); }
}
check(!twice, `${twice} times the same step twice in a row`);

// 6. what holds them, and a letter for every place in the phrase
for (const c of cols) if (T[c.type] && T[c.type].t && T[c.type].sup !== 'none' && T[c.type].sup !== 'hang' && c.kind !== 'mover' && c.foot === undefined) check(false, `${c.type} ${c.id} hangs in the air`);
for (const l of ['bg', 'en']) check(secretLetters(l).length === L.idols.length, `${secretLetters(l).length} letters in the phrase (${l}), ${L.idols.length} on the way`);
setBounds(null); setFields([]); setHolds(null);
const F = L.features;
console.log(`book: ${kinds.size} kinds of steps, ${L.path.length} steps, ${L.routeLen.toFixed(0)} m, ${twice} twice in a row; pages ${F.turns.length} (slowest ${slow.toFixed(0)} s), ferries ${F.ferries.length}, lifts ${F.elevs.length}, lines ${F.lines.length}, strips ${F.topples.length}; a jump ${a.toFixed(2)} m, among the planets ${b.toFixed(2)} m; failures ${bad}`);
process.exit(bad ? 1 : 0);
