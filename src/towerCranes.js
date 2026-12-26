// What carries the containers and the lifts of the tower's third zone. It is
// laid out with the level, solid, and the same for both looks:
//  - a crane: a jib on a ring round the tower. It turns as its container goes,
//    so the trolley is always right over it. The ropes go straight up from the
//    corners of the container to a frame above the highest jump, out of the way;
//  - a rail under the container, where there is no room for a crane overhead;
//  - a lift's mast, tied to the tower.
// Nothing of it comes near another step, nor into the room over one.
import { collider, boundOf, attach } from './level.js';
import { PAT } from './config.js';

export const CRANE = {
  CLEAR: 5.0,        // free over the head of who stands on a step: more than the double jump (4.82 m)
  FRAME: 5.05,       // the frame the ropes hang from, over the top of the container
  HOOK: 6.1,         // the hook block
  JIB: 7.0,          // the underside of the jib
  JIB_H: 0.9,        // how high it is
  R0: 3.4,           // where the jib begins (the tower is 3.2 m round its axis)
  TIP: 1.7,          // how far it reaches past the trolley
  SPACE: 5.2,        // between one ring on the tower and the next
  PASS: 0.65,        // from the middle of the way to a rope at the corner
  RAIL: 0.2,         // from the container's floor to the rail it rolls on
};
const LOW = 0.65;                // half the height of a container that rolls on a rail
const top = (c) => c.y + c.hy;
const MAST = { off: 0.42, half: 0.3, down: 1.2, up: 2.2 };

/** where a mover's container is, k: 0 at A, 1 at B */
const along = (c, k) => [c.ax + (c.bx - c.ax) * k, c.az + (c.bz - c.az) * k];
const N = 10;

/**
 * cols: the steps laid out so far (with their bnd); path: the way over them;
 * add(collider) puts one more in. Gives every mover its crane or its rail, and every lift its mast.
 */
export function planCranes(cols, path, add) {
  const steps = cols.filter((c) => c.kind !== 'ground' && c.kind !== 'spire'), cranes = [];
  const hit = (o, x, z, m) => Math.hypot(x - o.bnd.x, z - o.bnd.z) < o.bnd.r + m;
  const lowOf = (o) => (o.kind === 'elevator' ? Math.min(o.ay, o.by) - o.hy - MAST.down : o.y - o.hy);
  const highOf = (o) => (o.kind === 'elevator' ? Math.max(o.ay, o.by) + o.hy : top(o));

  // the way onto a container and off it goes between its ropes, not into one
  const at = new Map(path.map((p, i) => [p.ids[0], i])), end = (i, k) => { const q = cols[path[i].ids[0]]; return q.kind === 'mover' ? along(q, k) : [q.x, q.z]; };
  const gate = (c, k, i, m) => {
    const [x0, z0] = along(c, k), [x1, z1] = end(i, m), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), ux = (cs * dx - sn * dz) / l, uz = (sn * dx + cs * dz) / l;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const px = sx * (c.hx - 0.1), pz = sz * (c.hz - 0.1); if (px * ux + pz * uz > 0 && Math.abs(px * uz - pz * ux) < CRANE.PASS) return false; }
    return true;
  };
  // is there room for a crane over this container
  const fits = (c) => {
    const T = top(c), y0 = T + CRANE.JIB, y1 = y0 + CRANE.JIB_H + 0.5;
    const pts = Array.from({ length: N + 1 }, (_, k) => along(c, k / N)), rs = pts.map(([x, z]) => Math.hypot(x, z)), reach = Math.max(...rs) + CRANE.TIP;
    const i = at.get(c.id);
    if (Math.min(...rs) < 9 || !gate(c, 0, i - 1, 1) || !gate(c, 1, i + 1, 0)) return null;
    for (const o of steps) {
      if (o === c || lowOf(o) > y1) continue;
      // (over the container and its ropes; and all the jib goes over, with the room of whoever stands under it)
      if (highOf(o) > T && Math.hypot(o.bnd.x - c.bnd.x, o.bnd.z - c.bnd.z) < o.bnd.r + c.bnd.r + 0.3) return null;
      if (highOf(o) + CRANE.CLEAR < y0) continue;
      for (let i = 0; i <= N; i++) for (let r = 6.5; r <= reach; r += 0.5) if (hit(o, pts[i][0] / rs[i] * r, pts[i][1] / rs[i] * r, 0.8)) return null;
    }
    for (const q of cranes) {
      if (Math.abs(q.y0 - y0) < CRANE.SPACE) return null;
      // (its jib by our ropes, our jib by its)
      for (const [a, b] of [[q, { c, T, y0, y1, pts, rs, reach }], [{ c, T, y0, y1, pts, rs, reach }, q]]) {
        if (a.y1 < b.T - 2.7 || a.y0 > b.y1) continue;
        for (let i = 0; i <= N; i++) for (let r = 6.5; r <= a.reach; r += 0.5) if (hit(b.c, a.pts[i][0] / a.rs[i] * r, a.pts[i][1] / a.rs[i] * r, 0.8)) return null;
      }
    }
    return { c, T, y0, y1, pts, rs, reach };
  };

  let last = null;
  for (const c of steps) {
    if (c.kind !== 'mover') continue;
    // (never two of a kind one after the other)
    const q = last !== 'crane' && fits(c);
    last = q ? 'crane' : 'rail';
    c.rig = last;
    if (q) { cranes.push(q); jib(q, add); } else rail(c, add);
  }
  for (const c of steps) if (c.kind === 'elevator') mast(c, add, steps, cranes);
  return cranes.length;
}

function jib({ c, T, y0, reach }, add) {
  const hz = (reach - CRANE.R0) / 2, hy = CRANE.JIB_H / 2;
  // the ropes from the corners, the frame they hang from, the rope from it up
  const x = c.hx - 0.1, z = c.hz - 0.1, f = CRANE.FRAME, w = 0.07;
  attach(c, [
    ...[[-x, -z], [x, -z], [x, z], [-x, z]].map(([px, pz]) => ({ x: px, z: pz, r: 0.045, y0: 0, y1: f })),
    ...[-x, x].map((px) => ({ x: px, z: 0, hx: w, hz: z + w, y0: f, y1: f + 0.16 })),
    ...[-z, z].map((pz) => ({ x: 0, z: pz, hx: x - w, hz: w, y0: f, y1: f + 0.16 })),
    { x: 0, z: 0, r: 0.12, y0: CRANE.HOOK - 0.3, y1: CRANE.JIB },
  ]);
  const j = collider({
    shape: 'box', hx: 0.42, hy, hz, x: 0, y: y0 + hy, z: 0, zone: c.zone, color: c.color, kind: 'jib', type: 'jib', dynamic: true,
    noStand: true, noGrab: true, ax: c.ax, az: c.az, bx: c.bx, bz: c.bz, ay: y0 + hy, by: y0 + hy, period: c.period, phase: c.phase, rc: CRANE.R0 + hz, reach, load: c.id,
  });
  turnJib(j, 0);
  j.px = j.x; j.pz = j.z; j.pyaw = j.baseYaw = j.yaw;
  add(j);
}

/** the jib turned to where its container is, s of the way from A to B */
export function turnJib(j, s) {
  j.yaw = Math.atan2(j.ax + (j.bx - j.ax) * s, j.az + (j.bz - j.az) * s);
  j.x = Math.sin(j.yaw) * j.rc; j.z = Math.cos(j.yaw) * j.rc;
}

function rail(c, add) {
  // (half as high: a wagon, not a wall)
  const T = top(c);
  c.hy = LOW; c.y = c.py = c.ay = c.by = c.baseY = T - LOW; c.bnd = boundOf(c);
  const L = Math.hypot(c.bx - c.ax, c.bz - c.az), hy = 0.25;
  add(collider({
    shape: 'box', hx: 0.26, hy, hz: L / 2 + c.hz + 0.35, x: (c.ax + c.bx) / 2, y: T - 2 * LOW - CRANE.RAIL - hy, z: (c.az + c.bz) / 2,
    yaw: Math.atan2(c.bx - c.ax, c.bz - c.az), zone: c.zone, color: c.color, kind: 'rail', type: 'rail', pattern: PAT.NORMAL,
  }));
}

function mast(c, add, steps, cranes) {
  // on the side of the tower
  const y0 = Math.min(c.ay, c.by) - c.hy - MAST.down, y1 = Math.max(c.ay, c.by) + c.hy + MAST.up, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  const at = (k) => { const lx = k * (c.hx + MAST.off); return [c.x + cs * lx, c.z - sn * lx]; };
  const k = Math.hypot(...at(-1)) < Math.hypot(...at(1)) ? -1 : 1, [x, z] = at(k), R = Math.hypot(x, z), a = Math.atan2(x, z);
  c.mast = k;
  const o = { shape: 'box', zone: c.zone, color: c.color, noGrab: true };
  add(collider({ ...o, hx: MAST.half, hz: MAST.half, hy: (y1 - y0) / 2, x, y: (y0 + y1) / 2, z, yaw: c.yaw, kind: 'mast', type: 'mast', noStand: true, side: -k }));
  // and two ties from it to the tower, as low and as high as nothing is in their way
  const free = (y) => {
    const near = (q, m) => { for (let r = 5; r <= R; r += 0.4) if (Math.hypot(x / R * r - q.bnd.x, z / R * r - q.bnd.z) < q.bnd.r + m) return true; return false; };
    for (const q of steps) if (q !== c && y + 0.4 > q.bnd.y0 && y - 0.3 < q.bnd.y1 - 2.4 + CRANE.CLEAR && near(q, 0.4)) return false;
    for (const q of cranes) if (y + 0.3 > q.T && y - 0.3 < q.y1 && (near(q.c, 0.5) || y + 0.3 > q.y0)) return false;
    return true;
  };
  const ys = [];
  for (let y = y0 + 0.35; y <= y1 - 0.35 + 1e-6; y += 0.2) if (free(y)) ys.push(y);
  for (const y of ys.length > 1 ? [ys[0], ys[ys.length - 1]] : ys) {
    const r0 = 3.1, r1 = R - 0.1;
    add(collider({ ...o, hx: 0.25, hz: (r1 - r0) / 2, hy: 0.25, x: Math.sin(a) * (r0 + r1) / 2, y, z: Math.cos(a) * (r0 + r1) / 2, yaw: a, kind: 'tie', type: 'tie' }));
  }
  c.ties = ys.length;
}

/** the ropes of the cranes as things of their own that go with the containers, for the look that draws boxes (the neon one) */
export const ropesOf = (cols) => cols.filter((c) => c.rig === 'crane').flatMap((c) => c.att.map((a) => {
  const o = { shape: 'box', hx: a.hx || 0.02, hz: a.hz || 0.02, hy: (a.y1 - a.y0) / 2, kind: 'rope', dynamic: true, color: c.color, pattern: PAT.NONE, alpha: 1, warn: 0 };
  Object.defineProperties(o, {
    x: { get: () => c.x + Math.cos(c.yaw) * a.x + Math.sin(c.yaw) * a.z }, z: { get: () => c.z - Math.sin(c.yaw) * a.x + Math.cos(c.yaw) * a.z },
    y: { get: () => top(c) + (a.y0 + a.y1) / 2 }, yaw: { get: () => c.yaw },
  });
  return o;
}));
