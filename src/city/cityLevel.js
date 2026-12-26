// THE CITY: the way. Twelve places and more than a hundred and sixty kinds of
// steps (citySteps.js), and what a town can do: trains that carry one through
// the underground, escalators, a car on the test track of a crossing, the arm
// of a crane, a helicopter up to the roofs, and at last the way round the
// highest tower of them all. How a way is laid out: trail/trailLevel.js.
import { generateTrail } from '../trail/trailLevel.js';
import { TrailCourse } from '../trail/trailCourse.js';
import { PAT } from '../config.js';
import { collider, cursorOf } from '../level.js';
import { CITY, ZONES, S_END, HW, HALLS, BENDS, TOWER, cityZoneAt, floorAt, wayAt, ROOFS, ZENITH, BUILD, AIRPORT } from './cityConfig.js';
import { T, CITY_ZONES, PLAIN, LOOSE, CITY_STATIC, PIECES, SPRING } from './citySteps.js';

export { S_END, CITY_ZONES, CITY_STATIC };

const DEF = {
  map: 'city', name: 'city', CFG: CITY, course: () => new TrailCourse({ BENDS, S_END, floorAt, wayAt, hwAt: (s) => { const h = HALLS[cityZoneAt(s)]; return h ? h.w - 1.2 : HW; } }), ZONES, S_END, zoneAt: cityZoneAt, arms: true, posts: { rope: 0.21, zip: 0.17, lift: 0.17, bridge: 0.1 },
  T, STEPS: CITY_ZONES, PLAIN, LOOSE, STATIC: CITY_STATIC, PIECES, SPRING, FLY: new Set([ROOFS]), route: [7600, 9900], plan: { end: 168, till: 62, step: 62 },
  // from the building site far down to the sea, and from the airfield up to the roofs
  gates: [{ k: 'gate', zone: BUILD, s: 3914, len: 76, sag: 1.0 }, { k: 'gate', zone: AIRPORT, s: 6528, len: 80 }],
  // the tower: round it and up, from ledge to ledge, two cradles on the way; the goal is the landing place on its roof
  finish(A) {
    const { course, flowTo, snap, restore, place, zoneOpts, feat, add, rr, markCheckpoint, commit, checkpoints } = A, sT = S_END - 24, sq = course.W(sT), c = course.toWorld(sT, 0), { R, H } = TOWER, st = snap();
    for (let tr = 0; ; tr++) {
      try {
        A.steer({ s: sT - R - 8, d: 0 });
        flowTo(sT - R - 7 - (tr % 5) * 0.8, { still: true });
        A.steer(null);
        const body = add(collider({ shape: 'cyl', r: R, hy: H / 2, x: c.x, y: sq + H / 2, z: c.z, zone: ZENITH, type: 'gallery', tower: true, great: true, noStand: true }));
        const sg = tr % 2 ? 1 : -1, y0 = A.cur.top, top = sq + H, steps = [], ang = () => Math.atan2(A.cur.z - c.z, A.cur.x - c.x); let run = 0, last = { x: A.cur.x, z: A.cur.z }, turned = 0, was = ang();
        // (out to the ring and round it: a step aims at the point a little further on the circle)
        const aim = (rho, on = 3.6) => (k) => { const a = ang() + sg * on / rho, j = k ? (k % 2 ? 1 : -1) * Math.min(6, Math.ceil(k / 2)) * 0.1 : 0, x = c.x + Math.cos(a) * rho - A.cur.x, z = c.z + Math.sin(a) * rho - A.cur.z, e = Math.atan2(z, x) + j; return { x: Math.cos(e), z: Math.sin(e) }; };
        const rho = () => R + 1.95;
        const stack = [], wall = { x: c.x, z: c.z, r: R }; let backs = 0;
        while (A.cur.top < top - 0.32) {
          const at = { st: snap(), run, last, turned, was, n: steps.length }; stack.push(at);
          try {
            const left = top - A.cur.top, up = left < 2 ? Math.min(0.85, left) : rr(0.42, 0.9), o = zoneOpts(ZENITH, { free: true, wall, wantTop: A.cur.top + up, gap0: 1.2, gap1: 1.9 });
            let q;
            if (run > 62) { q = place('checkpoint', aim(R + 2.75, 4.6), { ...o, wantTop: A.cur.top + 0.35, gap1: 1.5 })[0]; if (Math.hypot(q.x - c.x, q.z - c.z) < R + 2.45) throw new Error('stuck: a flag in the wall'); markCheckpoint(q); run = 0; } else q = place(null, aim(rho()), o)[0];
            if (Math.hypot(q.x - c.x, q.z - c.z) < R + 1.35) throw new Error('stuck: in the wall of the tower');
            run += Math.hypot(A.cur.x - last.x, A.cur.z - last.z) + 0.6; last = { x: A.cur.x, z: A.cur.z }; steps.push(q.id);
            const a = ang(); turned += Math.atan2(Math.sin(a - was), Math.cos(a - was)); was = a;
          } catch (e) {
            if (!/stuck/.test(e.message) || ++backs > 160) throw e;
            const k = Math.min(stack.length, 1 + Math.floor(rr(0, 4))), b = stack[stack.length - k]; stack.length -= k; restore(b.st); ({ run, last, turned, was } = b); steps.length = b.n;
          }
        }
        feat.great = { id: body.id, x: c.x, z: c.z, r: R, y0: sq, top, turn: sg, turns: Math.abs(turned) / (2 * Math.PI), steps };
        feat.winds = [{ x: c.x, z: c.z, r: R, reach: 5.2, y0: y0 - 1, y1: top + 1.2 }];
        // (in over the edge of the roof)
        const g = collider({ shape: 'cyl', r: R + 0.2, hy: 0.3, x: c.x, y: top + 0.3, z: c.z, zone: ZENITH, type: 'goal', kind: 'goal', pattern: PAT.GOAL, cp: checkpoints.length, foot: top });
        commit([g], 'goal', cursorOf(g)); checkpoints.push({ id: g.id, x: g.x, y: g.y + g.hy, z: g.z, zone: ZENITH, nx: 0, nz: 0, goal: true });
        break;
      } catch (e) { A.steer(null); if (!/stuck/.test(e.message) || tr > 80) throw e; restore(st); }
    }
  },
};
export const generateCity = (opts) => generateTrail(DEF, opts);
