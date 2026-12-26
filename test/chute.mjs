// The parachute jump from the top of a high map down to its start (src/chute.js):
//   1. every map that climbs high has it, the long level ones do not;
//   2. nothing solid stands in the lane, all the way across it and as high as the
//      canopy, movers all along their path (a wall only where its door or window
//      opens); the pole of the start's flag is well to the side;
//   3. it goes down all the time, turns no sharper than an eye can follow, and ends
//      in the middle of the start, under the open parachute, whatever the player does;
//   4. over the clouds one leaps from as high as the capsule has got by then.
//   node --no-warnings test/chute.mjs [map ...]   (SHOW=1: the figures)
import * as THREE from 'three';
import { MAPS } from '../src/maps.js';
import { placesOf } from '../src/level.js';
import { canDive, diveLane, laneAt, Dive } from '../src/chute.js';

const ink = new Proxy(() => ink, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : ink), set: () => true, apply: () => ink }); globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ink }) };
const only = process.argv.slice(2), cap = (m) => m[0].toUpperCase() + m.slice(1); let bad = 0; const fail = (m) => { bad++; if (bad < 40) console.log('FAIL', m); };
const HIGH = 500, ROOM = 2, POLE = 2.2, TURN = 62, SIZE = [0.2, 2.5, 5];   // (m; degrees a second; feet, hands, the canopy's top)

for (const map of Object.keys(MAPS)) {
  if (only.length && !only.includes(map)) continue;
  const L = map === 'tower' ? (await import('../src/level.js')).generateLevel() : (await import(`../src/${map}/${map}Level.js`))['generate' + cap(map)]({ check: false });
  const g = L.goal, cp = L.checkpoints[0], top = g.y + g.hy, land = { x: cp.x, y: cp.y, z: cp.z }, high = top - cp.y > HIGH;
  if (high !== canDive(map)) { fail(`${map} climbs ${(top - cp.y).toFixed(0)} m and has ${high ? 'no' : 'a'} way down by parachute`); continue; } if (!high) continue;
  // its flags bring their poles
  { const f = map === 'tower' ? 'real/RealWorld' : `${map}/${cap(map)}World`, W = (await import(`../src/${f}.js`))[f.split('/')[1]], w = Object.create(W.prototype); Object.assign(w, { level: L, C: L.course, scene: { add() {} }, glowTex: new THREE.Texture(), gh: -1 }); (w.buildFlags || w.buildCheckpoints).call(w); }
  const ground = map === 'peak' ? (x, z) => L.course.height(x, z) : null, S = L.colliders.filter((c) => !c.dead && c.solid !== false && c !== g).flatMap((c) => placesOf(c).map((p) => ({ c, x: p[0] ?? p.x, y: p[1] ?? p.y, z: p[2] ?? p.z })));
  // (the ways in: the kitchen door; the three middle panes of the two lowest rows of the window over the start)
  const ways = (L.windows || []).filter((q) => q.door || (map === 'gym' && q.zone === 0 && q.wall === 's')).map((q) => { if (q.door) return [q.a0, q.a1, q.y0, q.y1]; const n = Math.max(1, Math.round((q.a1 - q.a0) / 12)), r = Math.max(1, Math.round((q.y1 - q.y0) / 14)), p = (q.a1 - q.a0) / n; return [q.a0 + p, q.a0 + 4 * p, q.y0, q.y0 + 2 * (q.y1 - q.y0) / r]; });
  const near = (px, py, pz) => { let b = 1e9, w = null; for (const { c, x, y, z } of S) {
    const v = Math.max(0, Math.abs(py - y) - c.hy); if (v >= b || Math.abs(px - x) > b + 220 || Math.abs(pz - z) > b + 220) continue; const a = c.yaw || 0, dx = px - x, dz = pz - z, cs = Math.cos(a), sn = Math.sin(a), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
    if (c.type === 'wall' && ways.some((o) => px > o[0] + ROOM && px < o[1] - ROOM && py > o[2] + 0.5 && py < o[3] - 0.5)) continue;
    const d = Math.hypot(c.shape === 'cyl' ? Math.max(0, Math.hypot(lx, lz) - c.r) : Math.hypot(Math.max(0, Math.abs(lx) - c.hx), Math.max(0, Math.abs(lz) - c.hz)), v); if (d < b) { b = d; w = c; } } return [b, w]; };

  for (const lift of map === 'sky' ? [60, 200, 400] : [0]) {
    const from = { x: g.x, y: top + lift, z: g.z }, Ln = diveLane(map, from, land, ground), n = Ln.len, who = `${map}${lift ? ' +' + lift + ' m' : ''}`;
    let low = 1e9, lw = null, ls = 0, sharp = 0, up = 0, v = 15, h0 = null, y0 = 1e9, soil = 1e9;
    for (let s = 0; s <= n; s++) {
      const p = laneAt(Ln, s, {}), left = n - s; v += ((p.y - land.y < Ln.D.open ? Ln.D.glide : Ln.D.fall) - v) * 0.03;
      if (h0 !== null) sharp = Math.max(sharp, Math.abs(Math.atan2(Math.sin(p.h - h0), Math.cos(p.h - h0))) * v * 57.3); h0 = p.h; if (s > 60) up = Math.max(up, p.y - y0); y0 = Math.min(y0, p.y);
      if (s < 12 || s % 3) continue;   // (off the edge of the top first)
      for (const o of [-1, 0, 1]) { const x = p.x + Math.cos(p.h) * p.w * o, z = p.z - Math.sin(p.h) * p.w * o;
        if (ground && left > 60 && s > 30) soil = Math.min(soil, p.y - ground(x, z));
        for (const e of SIZE) { const [d, c] = near(x, p.y + e, z); if (left > 9 && d < low) { low = d; lw = c; ls = left; } if (left <= 9 && c && c.type !== 'ground' && c !== L.colliders[cp.id] && d < 0.6) fail(`${who}: ${c.type} is ${d.toFixed(1)} m from who lands, ${left} m before the start`); } }
    }
    if (low < ROOM) fail(`${who}: ${lw.type} stands ${low.toFixed(1)} m from the lane, ${ls} m before the start`);
    if (sharp > TURN) fail(`${who}: turns ${sharp.toFixed(0)} degrees a second`); if (up > 0.05) fail(`${who}: goes up again (${up.toFixed(1)} m)`); if (soil < 12) fail(`${who}: only ${soil.toFixed(0)} m over the land`);
    for (const q of S) if (q.c.type === 'flagpole' && Math.abs(q.y - cp.y) < 6 && Math.hypot(q.x - cp.x, q.z - cp.z) < 9) for (let s = Math.max(0, n - 20); s <= n; s++) { const p = laneAt(Ln, s, {}), d = Math.hypot(p.x - q.x, p.z - q.z); if (d < POLE) { fail(`${who}: the start's flagpole is ${d.toFixed(1)} m from the lane`); break; } }
    // flown: left alone, all to one side, wildly, opened at once and never
    const T = []; for (const mode of ['alone', 'left', 'right', 'fast', 'slow', 'wild', 'early']) {
      const D = new Dive(map, from, land, ground, 1); let t = 0, worst = 0, opened = 0, k = 0;
      while (D.phase !== 'done' && t < 200) { const m = { alone: [0, 0], left: [-1, 0], right: [1, 0], fast: [0, 1], slow: [0, -1], early: [0, 0], wild: [Math.sin(t * 1.7) > 0 ? 1 : -1, Math.sin(t * 0.9) > 0 ? 1 : -1] }[mode];
        D.step(1 / 60, m[0], m[1], mode === 'early' && k++ % 40 === 0); t += 1 / 60; if (D.events.includes('open')) opened = D.alt; if (D.phase === 'air' && Math.hypot(D.vx, D.vy, D.vz) > 80) worst = Math.hypot(D.vx, D.vy, D.vz);
        if (![D.x, D.y, D.z, D.facing, D.vx, D.vy, D.vz].every(Number.isFinite)) { fail(`${who} ${mode}: lost in the air`); break; } }
      const off = Math.hypot(D.x - land.x, D.y - land.y, D.z - land.z); if (off > 0.7) fail(`${who} ${mode}: ends ${off.toFixed(1)} m from the start`); if (t > 130) fail(`${who} ${mode}: takes ${t.toFixed(0)} s`); if (opened < 100) fail(`${who} ${mode}: the parachute opens only ${opened.toFixed(0)} m up`); if (worst) fail(`${who} ${mode}: ${worst.toFixed(0)} m/s`); T.push(`${mode} ${t.toFixed(0)}`);
    }
    if (process.env.SHOW) console.log(`${who}: ${n.toFixed(0)} m, clear by ${low.toFixed(1)} m (${lw && lw.type}, ${ls} m left), turn ${sharp.toFixed(0)}/s${ground ? ', over the land ' + soil.toFixed(0) + ' m' : ''}; seconds: ${T.join(', ')}`);
  }
}
if (bad) { console.log(`${bad} wrong`); process.exit(1); }
console.log('chute ok: from every high top free air all the way down to the start');
