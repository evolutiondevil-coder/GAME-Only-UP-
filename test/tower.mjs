// The tower: nothing over the way to hit one's head on, and its cranes are real ones.
//   1. over every step, wherever what moves is, there is room for the highest
//      jump (the double one) and nobody hits a higher turn with his head;
//   2. no jib, rope, rail, mast or tie goes through a step or through the room
//      of whoever stands on it, nor through another crane, at any time;
//   3. what is drawn of them is solid (but for what is close to the tower, where nobody gets);
//   4. every crane holds: its jib comes out of the tower and is right over its
//      container all the time, the lifts' masts are tied to the tower.
//   node --no-warnings test/tower.mjs   (SHOW=1: the figures)
import { generateLevel, updateDynamics } from '../src/level.js';
import { platformParts } from '../src/real/platforms.js';
import { CRANE } from '../src/towerCranes.js';
import { PHYS } from '../src/config.js';

let bad = 0; const said = new Set(), fail = (m) => { if (said.has(m)) return; said.add(m); if (bad++ < 25) console.log('FAIL', m); };
const L = generateLevel(), C = L.colliders, own = new Set(['jib', 'rail', 'mast', 'tie']), solid = C.filter((c) => c.kind !== 'ground' && c.kind !== 'spire'), steps = solid.filter((c) => !own.has(c.kind) && c.kind !== 'arm' && c.type !== 'hub');
const name = (c) => `${c.type}#${c.id} at ${Math.round(c.y)} m`, top = (c) => c.y + c.hy;
const TOP = PHYS.HEIGHT + PHYS.JUMP_V ** 2 / (2 * PHYS.GRAVITY) + PHYS.AIR_JUMP_V ** 2 / (2 * PHYS.GRAVITY);
const at = (c, x, y, z) => { const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw); return [c.x + cs * x + sn * z, c.y + y, c.z - sn * x + cs * z]; };
/** how far (x, z) is from the shape (under 0: over it) */
const off = (c, x, z) => { const dx = x - c.x, dz = z - c.z; if (c.shape === 'cyl') return Math.hypot(dx, dz) - c.r; const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), ex = Math.abs(cs * dx - sn * dz) - c.hx, ez = Math.abs(sn * dx + cs * dz) - c.hz; return ex > 0 && ez > 0 ? Math.hypot(ex, ez) : Math.max(ex, ez); };

// what is drawn of a thing, as points not further than 0.3 m from one another
const lib = { tile: () => [1, 1] }, drawn = new Map();
for (const c of C) if (own.has(c.kind) || c.rig || c.kind === 'elevator') {
  const P = [];
  for (const { geo } of platformParts(c, lib)) {
    const p = geo.attributes.position, I = geo.index, n = I ? I.count : p.count, V = (i) => { const k = I ? I.getX(i) : i; return [p.getX(k), p.getY(k), p.getZ(k)]; };
    for (let i = 0; i < n; i += 3) { const t = [V(i), V(i + 1), V(i + 2)]; for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.3)); for (let k = 0; k < m; k++) P.push(a.map((v, j) => v + (b[j] - v) * k / m)); } }
  }
  const seen = new Set(); drawn.set(c, P.filter((q) => { const k = q.map((v) => Math.round(v * 12)).join(); return !seen.has(k) && seen.add(k); }));
}

// 3. it is solid where it is drawn
for (const [c, P] of drawn) {
  let worst = 0, w = null;
  for (const [x, y, z] of P) {
    const [X, , Z] = at(c, x, y, z); if (Math.hypot(X, Z) < 8.5) continue;     // (the ring, the cab, the weight: by the tower)
    const box = [{ x: 0, z: 0, hx: c.hx, hz: c.hz, y0: -2 * c.hy, y1: 0 }, ...(c.att || [])];
    let d = 1e9; for (const a of box) d = Math.min(d, Math.max(0, a.y0 + c.hy - y, y - a.y1 - c.hy) + Math.max(0, a.r ? Math.hypot(x - a.x, z - a.z) - a.r : Math.max(Math.abs(x - a.x) - a.hx, Math.abs(z - a.z) - a.hz)));
    // (the slings over the frame, the trolley and the rails of the lift: nobody gets up there / stands between them)
    if (c.rig === 'crane' && y > c.hy + CRANE.FRAME) continue;
    if (c.kind === 'elevator' && y > c.hy) continue;
    if (d > worst) { worst = d; w = [x, y, z]; }
  }
  if (worst > 0.45) fail(`${name(c)}: something is drawn ${worst.toFixed(2)} m from what is solid of it (${w.map((v) => v.toFixed(1))})`);
}

// 1, 2 and 4 at many times
let room = 1e9, lane = 1e9; const jibs = C.filter((c) => c.kind === 'jib'), T0 = 40;
for (let n = 0; n < T0; n++) {
  updateDynamics(L.dynamic, n * 0.93);
  // 1. the lowest thing over each step
  const S = solid.map((c) => ({ c, lo: c.y - c.hy, R: c.br })), H = [...S].sort((a, b) => a.lo - b.lo);
  if (n % 4 === 0 || n < 2) for (const s of steps) {
    const t = top(s);
    for (const { c, lo, R } of H) {
      if (lo < t + 0.6 || c === s) continue; if (lo > t + CRANE.CLEAR + 1) break;
      if (c.load === s.id || Math.hypot(c.x - s.x, c.z - s.z) > R + s.br) continue;
      // (is some place on the step under it)
      let under = false; const m = 8; for (let i = 0; i <= m && !under; i++) for (let k = 0; k <= m && !under; k++) { const X = s.shape === 'cyl' ? s.r : s.hx, Z = s.shape === 'cyl' ? s.r : s.hz, [x, , z] = at(s, (i / m * 2 - 1) * X, 0, (k / m * 2 - 1) * Z); under = off(s, x, z) <= 0.01 && off(c, x, z) < PHYS.RADIUS * PHYS.SUPPORT; }
      if (!under) continue;
      room = Math.min(room, lo - t); if (lo - t < TOP) fail(`${name(c)} is only ${(lo - t).toFixed(1)} m over ${name(s)}: a jump there needs ${TOP.toFixed(1)}`);
    }
  }
  // 2. what is drawn of the cranes, against every step and the room over it, and against one another
  if (n % 2 === 0) for (const [c, P] of drawn) {
    if (!c.dynamic && n) continue;
    const reach = Math.max(c.br, c.kind === 'jib' ? c.reach + 8 : 0) + 1;
    const N = steps.concat(jibs).filter((o) => o !== c && c.load !== o.id && o.load !== c.id && Math.hypot(o.x - c.x, o.z - c.z) < reach + o.br && Math.abs(o.y - c.y) < c.hy + o.hy + 9);
    for (const [x, y, z] of N.length ? P : []) {
      const [X, Y, Z] = at(c, x, y, z);
      for (const o of N) if (Y > o.y - o.hy + 0.02 && Y < top(o) + (o.kind === 'jib' ? 0 : 2.0) && off(o, X, Z) < 0.02) fail(`${name(c)} goes ${Y < top(o) ? 'through' : 'over the floor of'} ${name(o)}`);
    }
  }
  // 4. the jib is over its container
  for (const j of jibs) {
    const c = C[j.load], cs = Math.cos(j.yaw), sn = Math.sin(j.yaw), dx = c.x - j.x, dz = c.z - j.z, side = cs * dx - sn * dz, out = sn * dx + cs * dz;
    if (Math.abs(side) > 0.02 || Math.abs(out) > j.hz - 0.8) fail(`${name(j)}: the trolley is not under it (${side.toFixed(2)}, ${out.toFixed(2)})`);
    lane = Math.min(lane, j.hz - Math.abs(out));
    const [rx, , rz] = at(j, 0, 0, -j.hz); if (Math.hypot(rx, rz) > 3.7) fail(`${name(j)} does not come out of the tower`);
    if (Math.abs(j.y - j.hy - top(c) - CRANE.JIB) > 0.01) fail(`${name(j)} is not where the rope ends`);
  }
}
for (const c of C) {
  if (c.kind === 'mover' && !c.rig) fail(`${name(c)} hangs on nothing`);
  if (c.kind === 'elevator' && !(c.ties >= 2)) fail(`${name(c)}: its mast is not tied to the tower`);
}
for (const c of C) for (const a of c.att || []) if (a.y0 > 0 && a.y0 < TOP) fail(`${name(c)}: its frame is only ${a.y0} m over it`);
if (jibs.length < 8) fail(`only ${jibs.length} cranes`);

if (process.env.SHOW) console.log(`${steps.length} steps, ${jibs.length} cranes; least room over a step ${room.toFixed(2)} m (a double jump needs ${TOP.toFixed(2)}); the trolley at least ${lane.toFixed(1)} m from the end of its jib`);
console.log(bad ? `${bad} wrong` : 'tower ok: free over the head, and nothing of the cranes in the way'); process.exit(bad ? 1 : 0);
