// The rope of the "Roped" mode (src/mp/rope.js): its pull on one hero, step by step.
import { ropeStep, ropeEdge, ROPE } from '../src/mp/rope.js';
import { PHYS } from '../src/config.js';

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'ok   ' : 'FAIL ') + msg); if (!c) fails++; };
const DT = PHYS.DT;
const hero = (x, y, z, grounded) => ({ x, y, z, vx: 0, vy: 0, vz: 0, grounded, ground: grounded ? {} : null, coyote: 0, airJumps: 0, airPeak: y });
const st = () => ({ held: false, haul: false, rejumpT: 0, holdT: 0, tension: 0 });
const still = { mx: 0, mz: 0 };

// 1. a fall under a friend who stands: the rope catches it and holds
{
  const friend = { x: 0, y: 10, z: 0, grounded: true };
  const p = hero(0.5, 10 - 4.8, 0, false), s = st();
  let lo = p.y, hi = p.y, held = 0;
  for (let i = 0; i < 240; i++) {
    ropeStep(p, [friend], still, DT, s);
    p.vy -= PHYS.GRAVITY * (p.vy < 0 ? PHYS.FALL_G : 1) * DT;
    p.x += p.vx * DT; p.y += p.vy * DT; p.z += p.vz * DT;
    lo = Math.min(lo, p.y); hi = Math.max(hi, p.y);
    if (s.held) held++;
  }
  ok(lo > 10 - ROPE.LEN - 2.2, `a fall is caught: the lowest point ${(lo - 10).toFixed(2)} m under the friend`);
  ok(hi < 10, `...and it does not throw you over them (highest ${(hi - 10).toFixed(2)} m)`);
  ok(Math.abs(p.vy) < 1.5, `...and you hang there (vy ${p.vy.toFixed(2)})`);
  ok(held > 150, `held most of the time (${held}/240 steps): no fall back to the flag`);
  ok(p.airJumps === 1, 'hanging on the rope: the double jump comes back');
}
// 2. on your feet: dragged towards a friend far off; bracing (stick away) barely
{
  const friend = { x: 8, y: 0, z: 0, grounded: true };
  const p = hero(0, 0, 0, true), s = st();
  for (let i = 0; i < 120; i++) ropeStep(p, [friend], still, DT, s);
  ok(p.x > 1.5 && p.x < 3.1, `standing: dragged ${p.x.toFixed(2)} m towards the friend in 1 s (no further than the slack)`);
  const q = hero(0, 0, 0, true), s2 = st();
  for (let i = 0; i < 120; i++) ropeStep(q, [friend], { mx: -1, mz: 0 }, DT, s2);
  ok(q.x > 0 && q.x < 0.7, `bracing (stick away): only ${q.x.toFixed(2)} m`);
}
// 3. bracing against a friend who hangs below: hauling (a slower run)
{
  const friend = { x: 1, y: -5.5, z: 0, grounded: false };
  const p = hero(0, 0, 0, true), s = st();
  ropeStep(p, [friend], { mx: -1, mz: 0 }, DT, s);
  ok(s.haul, 'walking away from a friend who hangs straight below: hauling');
  const q = hero(0, 0, 0, true), s2 = st();
  ropeStep(q, [{ x: 3, y: -5, z: 0, grounded: false }], { mx: -1, mz: 0 }, DT, s2);
  ok(s2.haul && q.x < 0.01, 'bracing against a friend who hangs below the edge: hauling, and hardly dragged towards it');
}
// 4. slack, or much too far apart: no pull
{
  const p = hero(0, 0, 0, true), s = st();
  ropeStep(p, [{ x: 4, y: 0, z: 0, grounded: true }], still, DT, s);
  ok(p.x === 0 && p.vx === 0, 'a slack rope does not pull');
  ropeStep(p, [{ x: ROPE.SLIP + 2, y: 0, z: 0, grounded: true }], still, DT, s);
  ok(p.x === 0 && p.vx === 0, 'too far apart: the rope slips');
}
// 5. a friend high above and the rope very tight: off your feet
{
  const p = hero(0, 0, 0, true), s = st();
  ropeStep(p, [{ x: 1, y: 6.8, z: 0, grounded: true }], still, DT, s);
  ok(!p.grounded && p.vy > 2, `lifted off your feet by a friend above (vy ${p.vy.toFixed(2)})`);
}
// 6. two friends (the middle of the rope): both pull
{
  const p = hero(0, 5, 0, false), s = st();
  ropeStep(p, [{ x: -6, y: 5, z: 0, grounded: true }, { x: 0, y: 5, z: 7, grounded: true }], still, DT, s);
  ok(p.vx < 0 && p.vz > 0, 'in the middle of the rope: pulled towards both friends');
}

// 7. over an edge: a 6 x 6 slab (top at y 0, x from -3 to 3)
{
  const slab = { solid: true, shape: 'box', x: 0, y: -0.5, z: 0, hx: 3, hy: 0.5, hz: 3, yaw: 0, br: 4.3 };
  const cols = [slab];
  const a = { x: 1, y: 0, z: 0, grounded: true }, b = { x: 4.2, y: -4, z: 0, grounded: false };
  const pv = ropeEdge(cols, a, b);
  ok(pv && Math.abs(pv.x - 3) < 0.2 && Math.abs(pv.z) < 1e-6 && Math.abs(pv.y) < 0.1, 'the edge between one who stands and one who hangs: ' + (pv && pv.x.toFixed(2)));
  ok(ropeEdge(cols, b, a) && Math.abs(ropeEdge(cols, b, a).x - pv.x) < 1e-9, '...the same from either end');
  ok(!ropeEdge(cols, a, { x: 2, y: 0, z: 0, grounded: true }), 'no edge between two who stand');
  ok(!ropeEdge(cols, a, { x: 1.1, y: -4, z: 0, grounded: false }), 'no edge for one straight below');
  // a fall off the slab's edge: the rope over the edge; you end up hanging under the edge, not under the friend
  const friend = { x: 1.5, y: 0, z: 0, grounded: true, top: 0.95 };
  const p = hero(3.6, -0.5, 0, false), s = st();
  let lo = 1e9, held = 0;
  for (let i = 0; i < 600; i++) {
    friend.pv = ropeEdge(cols, friend, p);
    ropeStep(p, [friend], still, DT, s, 0.95);
    p.vy -= PHYS.GRAVITY * (p.vy < 0 ? PHYS.FALL_G : 1) * DT;
    p.x += p.vx * DT; p.y += p.vy * DT; p.z += p.vz * DT;
    if (p.y > -1 - 1.9 && p.y < 0 && p.x < 3.3 && p.x > 2) p.x = 3.3;   // (the slab's side; the hero is 1.9 m tall)
    lo = Math.min(lo, p.y);
    if (s.held) held++;
  }
  const rest = 5 - Math.hypot(3 - 1.5, 0.95 - 0.08);
  ok(lo > 0.08 - rest - 0.95 - 2, `hanging over the edge: lowest ${lo.toFixed(2)}`);
  ok(Math.abs(p.x - 3) < 0.8, `...after 5 s under the edge (x ${p.x.toFixed(2)}; the friend stands at 1.5)`);
  ok(Math.abs(p.y - (0.08 - rest - 0.95)) < 1, `...about the rope's length below it (y ${p.y.toFixed(2)})`);
  ok(held > 560, `...held all along (${held}/600)`);
}

console.log(fails ? `${fails} FAILED` : 'rope: all passed');
process.exit(fails ? 1 : 0);
