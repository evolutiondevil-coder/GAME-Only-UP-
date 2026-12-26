// The maps laid by trail/trailLevel.js on their own (the Night Fair, the Space
// Station, the City): what moves is ridden with the game's physics, and what was promised
// of the steps holds.
//   node test/trail.mjs [fair|station|city]
import { updateDynamics, resetDynamics } from '../src/level.js';
import { createPlayer, placePlayer, stepPlayer, footprintHit, setBounds, setFields, setHolds } from '../src/physics.js';
import { PHYS } from '../src/config.js';
import { Near } from '../src/near.js';
import { generateFair, FAIR_ZONES, GREAT } from '../src/fair/fairLevel.js';
import { T as FAIR_T } from '../src/fair/fairSteps.js';
import { generateStation, STATION_ZONES } from '../src/station/stationLevel.js';
import { T as STATION_T } from '../src/station/stationSteps.js';
import { generateCity, CITY_ZONES } from '../src/city/cityLevel.js';
import { T as CITY_T } from '../src/city/citySteps.js';

const MAPS = { fair: { gen: generateFair, zones: FAIR_ZONES, T: FAIR_T, kinds: 130 }, station: { gen: generateStation, zones: STATION_ZONES, T: STATION_T, kinds: 135 }, city: { gen: generateCity, zones: CITY_ZONES, T: CITY_T, kinds: 170 } };
const only = process.argv.slice(2);
let bad = 0;

for (const [name, M] of Object.entries(MAPS)) {
  if (only.length && !only.includes(name)) continue;
  const L = M.gen({ check: true }), cols = L.colliders, T = M.T, F = L.features, was = bad;
  const check = (ok, m) => { if (!ok) { bad++; console.log('FAIL', name, m); } };
  check(!L.problems.length, L.problems.join('; '));
  setBounds((p) => L.course.clampPlayer(p)); setFields(L.fields); setHolds(L.holds);
  const near = new Near(L);
  let time = 0;
  const go = (p, mx, mz, jump = false, held = false) => {
    time += PHYS.DT;
    updateDynamics(L.dynamic, time); L.near(p, time);
    if (L.gravity && p.mods) { const g = L.gravity(p.x, p.z); p.mods.grav = g; p.mods.fall = g; }
    stepPlayer(p, { mx, mz, jumpPressed: jump, jumpHeld: held }, near.at(p.x, p.y, p.z), PHYS.DT);
  };
  const stand = (x, y, z) => { const p = createPlayer(x, y, z); placePlayer(p, x, y, z); L.course.hint = -1; return p; };
  const before = (id) => cols[L.path[L.stepOf.get(id) - 1].exit], after = (id) => cols[L.path[L.stepOf.get(id) + 1].entry];
  const S = (c) => (c.s === undefined ? L.course.project(c.x, c.z).s : c.s).toFixed(0);
  // (how far a deck's edge is, measured towards the hero)
  const reach = (c, x, z) => { if (c.shape === 'cyl') return Math.hypot(x - c.x, z - c.z) - c.r; const a = c.yaw || 0, dx = x - c.x, dz = z - c.z, u = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) - c.hx, v = Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) - c.hz; return Math.hypot(Math.max(0, u), Math.max(0, v)); };

  /** From deck to deck on something that comes and goes (any of ids): wait at the edge till one is
      near, step over to it, ride with no hand moved, and off when the other deck is near. */
  const ride = (ids, what, most, first = ids[0]) => {
    const from = before(first), to = after(first), p = stand(from.x, from.y + from.hy, from.z);
    const toward = (q, m) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; return [dx / Math.max(d, m), dz / Math.max(d, m)]; };
    let t = 0, phase = 0, ok = false, low = 1e9, high = -1e9, away = 0, c = null, t2 = 0;
    // (which way to stand: where the thing is when it comes nearest)
    let bx = 0, bz = 0, best = 1e9; for (let k = 0; k < 400; k++) { updateDynamics(L.dynamic, k * 0.15); for (const id of ids) { const q = cols[id], g = reach(from, q.x, q.z) + Math.abs(q.y + q.hy - from.y - from.hy) * 2; if (g < best) { best = g; bx = q.x; bz = q.z; } } }
    while (t < most && !ok) {
      t += PHYS.DT;
      let mx = 0, mz = 0, jump = false;
      if (phase === 0) {
        const l = Math.hypot(bx - from.x, bz - from.z) || 1, ux = (bx - from.x) / l, uz = (bz - from.z) / l;
        if (footprintHit(from, p.x + ux * 0.3, p.z + uz * 0.3, 0)) { mx = ux * 0.5; mz = uz * 0.5; } else {
          c = ids.map((id) => cols[id]).find((q) => { const dy = q.y + q.hy - p.y, still = Math.hypot(q.x - q.px, q.y - q.py, q.z - q.pz) / PHYS.DT; return reach(q, p.x, p.z) < 1.9 && dy < 0.75 && dy > -0.8 && still < 2.6 && (q.kind !== 'wheel' || (q.y - q.py) / PHYS.DT < 0.25); }) || null;
          if (c) { jump = true; [mx, mz] = toward(c, 0.7); phase = 1; }
        }
      } else if (phase === 1) {
        [mx, mz] = toward(c, 0.7);
        if (p.grounded && p.ground === c) { phase = 2; t2 = t; }
      } else if (phase === 2) {
        low = Math.min(low, p.y); high = Math.max(high, p.y); if (t > t2 + 0.6) away = Math.max(away, Math.hypot(p.x - c.x, p.z - c.z));
        if (t < t2 + 0.5) [mx, mz] = toward(c, 1.4);
        if (!p.grounded && p.y < c.y - 0.6) break;
        const dy = to.y + to.hy - p.y;
        if (t > t2 + 0.5 && reach(to, p.x, p.z) < 1.7 + (c.shape === 'cyl' ? c.r : Math.max(c.hx, c.hz)) && dy < 0.8 && dy > -1.4) phase = 3;
      } else if (phase === 3) {
        [mx, mz] = toward(to, 0.7);
        if (p.grounded && p.ground === c && !footprintHit(c, p.x + mx * 0.3, p.z + mz * 0.3, 0)) jump = true;
      }
      go(p, mx, mz, jump, phase === 1 || phase === 3);
      ok = p.grounded && p.ground === to;
      if (p.y < Math.min(from.y, to.y) - 14) break;
      if (phase === 1 && p.y < from.y - 4) break;
    }
    check(ok, `${what} at s=${S(cols[first])}: phase ${phase}, y ${p.y.toFixed(1)} of ${(to.y + to.hy).toFixed(1)}, after ${t.toFixed(1)} s, slid ${away.toFixed(1)}`);
    return { t, low, high, away };
  };

  // 1. what carries one: boats, arms, cars, wheels, lifts, ferries
  const slow = {}, time1 = (k, r) => { slow[k] = Math.max(slow[k] || 0, r.t); return r; };
  for (const f of F.turns) { const r = time1(f.under ? 'boat' : 'arm', ride([f.id], f.under ? 'a boat' : 'an arm', 45)); check(r.high - r.low > 1.8 + (f.under ? 0.8 : 0), `a swing of only ${(r.high - r.low).toFixed(1)} m`); }
  for (const f of F.tracks) { const r = time1('track', ride(f.ids, 'a car', 60)); check(r.away < 2.2, `the hero slid ${r.away.toFixed(1)} m in the car`); }
  for (const w of F.wheels) { const r = time1(w.great ? 'great wheel' : 'wheel', ride(w.ids, w.great ? 'the great wheel' : 'a wheel', 120, w.ids.find((id) => L.stepOf.has(id)))); if (w.great) check(r.high - r.low > 25, `the great wheel lifts only ${(r.high - r.low).toFixed(1)} m`); }
  for (const f of F.ferries) time1('ferry', ride([f.id], 'a ferry', 60));
  for (const f of F.elevs) { const r = time1('lift', ride([f.id], 'a lift', 40)); check(r.high - r.low > 2.5, `a lift of ${(r.high - r.low).toFixed(1)} m`); }

  // 2. the strips that fall into place: run at them without waiting, they lie there in time
  for (const q of F.topples) {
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
    check(ok, `the strip at s=${S(c)}: not over it (at ${k}, y ${p.y.toFixed(1)})`);
  }

  // 3. across the discs: jump on, walk round what stands on them, jump off
  for (const f of F.discs) {
    const c = cols[f.id], from = before(f.id), to = after(f.id), p = stand(from.x, from.y + from.hy, from.z);
    let t = 0, ok = false, phase = 0;
    while (t < 40 && !ok) {
      t += PHYS.DT; let mx = 0, mz = 0, jump = false;
      const aim = (x, z) => { const d = Math.hypot(x - p.x, z - p.z) || 1; mx = (x - p.x) / Math.max(0.4, d); mz = (z - p.z) / Math.max(0.4, d); };
      if (phase === 0) { aim(c.x, c.z); if (p.grounded && p.ground === c) phase = 1; else if (p.grounded && !footprintHit(from, p.x + mx * 0.25, p.z + mz * 0.25, 0)) jump = true; } else if (phase === 1) {
        // round the edge, outside the figures
        const a = Math.atan2(p.z - c.z, p.x - c.x), b = Math.atan2(to.z - c.z, to.x - c.x), d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
        if (Math.abs(d) < 0.2) phase = 2; else { const q = a + Math.sign(d) * 0.35; aim(c.x + Math.cos(q) * (f.r - 0.45), c.z + Math.sin(q) * (f.r - 0.45)); }
      } else { aim(to.x, to.z); if (p.grounded && p.ground === c && !footprintHit(c, p.x + mx * 0.25, p.z + mz * 0.25, 0)) jump = true; }
      go(p, mx, mz, jump, !p.grounded || jump); ok = p.grounded && p.ground === to; if (p.y < c.y - 4) break;
    }
    check(ok, `the disc at s=${S(c)}: phase ${phase}, ${t.toFixed(1)} s, y ${p.y.toFixed(1)} of ${(c.y + c.hy).toFixed(1)}`);
    slow.disc = Math.max(slow.disc || 0, t);
  }

  // 4. many kinds, each place its own, never the same one twice in a row but in the rows
  const kinds = new Set(L.path.map((p) => p.type).filter((t) => T[t] && !['checkpoint', 'launch', 'goal'].includes(t)));
  check(kinds.size >= M.kinds, `only ${kinds.size} kinds of steps on the way`);
  const own = new Map();
  M.zones.forEach((z, i) => z.types.forEach(([t]) => { check(!own.has(t), `${t} in two places`); check(T[t], `${t} is not a kind of step`); own.set(t, i); }));
  let twice = 0;
  for (let i = 1; i < L.path.length; i++) {
    const p = L.path[i - 1], q = L.path[i], ch = cols[q.entry].chain;
    if (p.type === q.type && T[p.type] && !['launch', 'checkpoint'].includes(p.type) && !q.spring && (ch === undefined || cols[p.exit].chain !== ch)) { twice++; console.log('  twice', p.type, 'at', S(cols[p.entry])); }
  }
  check(!twice, `${twice} times the same step twice in a row`);

  // 5. what holds them up, and what there is to find
  for (const c of cols) if (T[c.type] && T[c.type].t && T[c.type].sup !== 'none' && T[c.type].sup !== 'hang' && !['mover', 'orbit'].includes(c.kind) && c.foot === undefined && !c.wall) check(false, `${c.type} ${c.id} hangs in the air`);
  check(L.idols.length === 30, `${L.idols.length} things to find`);
  setBounds(null); setFields([]); setHolds(null);
  console.log(`${name}: ${kinds.size} kinds of steps, ${L.path.length} steps, ${L.routeLen.toFixed(0)} m, summit ${L.summitY.toFixed(0)} m; tracks ${F.tracks.length}, boats ${F.turns.filter((f) => f.under).length}, arms ${F.turns.filter((f) => !f.under).length}, wheels ${F.wheels.length}, discs ${F.discs.length}, ferries ${F.ferries.length}, lifts ${F.elevs.length}, strips ${F.topples.length}; slowest (s): ${Object.entries(slow).map(([k, t]) => k + ' ' + t.toFixed(0)).join(', ')}; failures ${bad - was}`);
}
void GREAT;
process.exit(bad ? 1 : 0);
