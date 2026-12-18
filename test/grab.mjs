// The ledge grab (src/physics.js): the animals catch any edge a jump falls
// short of; the people (mods.grab 'edge') only one whose top their hands
// really touched: heading for it, against the wall, not in a fast fall.
import { createPlayer, stepPlayer, defaultMods, GRAB } from '../src/physics.js';
import { collider } from '../src/level.js';
import { PHYS } from '../src/config.js';

let fails = 0;
const ok = (c, msg) => { console.log((c ? 'ok   ' : 'FAIL ') + msg); if (!c) fails++; };
const DT = PHYS.DT;
const ground = collider({ kind: 'ground', x: 0, y: -0.5, z: 0, hx: 40, hy: 0.5, hz: 40 });
// a block 4 m wide whose top is h above the ground; its near face at z = 2
const block = (h) => collider({ x: 0, y: h / 2, z: 0, hx: 2, hy: h / 2, hz: 2 });

// run (stick: mz) from z0 towards the block, jump after `jumpAt` s; report what happened
function run(grab, h, { z0 = 3.2, mz = -1, jumpAt = 0.05, stickAfter = mz, y0 = 0, vy0 = 0, T = 2.5, leapt = false, under = null } = {}) {
  const b = block(h), cols = [under || ground, b];
  const p = createPlayer(0, y0, z0, Math.PI);
  p.mods = defaultMods(); p.mods.grab = grab; p.mods.hangY = 1.9;
  p.vy = vy0; p.leapt = leapt;
  const inp = { mx: 0, mz, jumpPressed: false, jumpHeld: false };
  let grabbed = false, climbed = false;
  for (let i = 0, t = 0; t < T; i++, t += DT) {
    inp.jumpPressed = Math.abs(t - jumpAt) < DT / 2;
    inp.jumpHeld = t > jumpAt - DT / 2 && t < jumpAt + 0.4;
    if (t > jumpAt + 0.05) inp.mz = grabbed ? 0 : stickAfter;   // once up: stand still (the block is only 4 m deep)
    p.events.length = 0;
    stepPlayer(p, inp, cols, DT);
    for (const e of p.events) { if (e.t === 'grab') grabbed = true; if (e.t === 'climbed') climbed = true; }
  }
  return { grabbed, climbed, onTop: p.grounded && p.y > h - 0.05, y: p.y };
}

// a ledge a jump cannot reach with the feet (apex ~1.67 m), but the hands can
const H = 2.6;
{
  const r = run('edge', H);
  ok(r.grabbed && r.climbed && r.onTop, `a person runs at a ${H} m ledge and jumps: grabs it and climbs up (y ${r.y.toFixed(2)})`);
}
{
  const r = run(true, H);
  ok(r.grabbed && r.onTop, `an animal does the same (y ${r.y.toFixed(2)})`);
}
{
  const r = run(false, H);
  ok(!r.grabbed && !r.onTop, `no grab at all: the jump falls short (y ${r.y.toFixed(2)})`);
}
{
  // the stick let go in the air: a person does not reach for the edge
  const r = run('edge', H, { stickAfter: 0 });
  ok(!r.grabbed, 'a person who stops heading for the edge does not catch it');
  const a = run(true, H, { stickAfter: 0 });
  ok(a.grabbed, '...an animal still does');
}
{
  // far too high: the hands never get to the top
  const top = 1.67 + GRAB.EDGE_HI + 0.25;
  const r = run('edge', top);
  ok(!r.grabbed, `a person cannot catch a ${top.toFixed(2)} m ledge (beyond the fingertips)`);
}
{
  // a jump that ends short of the wall: the hands never touch it
  const r = run('edge', H, { z0: 5.5, mz: 0, stickAfter: -1, jumpAt: 0.05, T: 1.2 });
  ok(!r.grabbed, 'a person jumping 3 m from the wall and drifting at it: no grab (the hands never touched it)');
}
{
  // falling past the edge: slow enough to hold, or too fast
  const slow = run('edge', H, { z0: 2.0 + PHYS.RADIUS + 0.01, y0: H - 1.0, vy0: -3, jumpAt: -1, T: 1.5, leapt: true });
  ok(slow.grabbed, 'sliding down the wall slowly with the top at the chest: a person catches it');
  const fast = run('edge', H, { z0: 2.0 + PHYS.RADIUS + 0.01, y0: H - 1.0, vy0: GRAB.EDGE_VY - 3, jumpAt: -1, T: 1.5, leapt: true });
  ok(!fast.grabbed, 'falling past it fast: the hands slip');
  const animal = run(true, H, { z0: 2.0 + PHYS.RADIUS + 0.01, y0: H - 1.0, vy0: GRAB.EDGE_VY - 3, jumpAt: -1, T: 1.5, leapt: true });
  ok(animal.grabbed, '...an animal catches even that');
}
{
  // walking off a platform towards a higher one, no jump: the hands catch nothing
  // (a 1.2 m high platform ending 0.6 m before the wall of a 2.6 m one)
  const shelf = collider({ x: 0, y: 0.6, z: 4.6, hx: 2, hy: 0.6, hz: 2 });
  for (const g of ['edge', true]) {
    const r = run(g, H, { z0: 4.2, y0: 1.2, jumpAt: -1, T: 2.0, under: shelf });
    ok(!r.grabbed, `${g === 'edge' ? 'a person' : 'an animal'} walking off a platform does not catch the next one's edge`);
  }
}
console.log(fails ? `grab: failures ${fails}` : 'grab: failures 0');
process.exit(fails ? 1 : 0);
