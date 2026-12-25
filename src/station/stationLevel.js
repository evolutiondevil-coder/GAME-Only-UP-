// THE SPACE STATION: the way. Ten places, more than a hundred and forty kinds
// of steps (stationSteps.js) and what a station can do: beams that lift, arms
// of robots that hand you on, maglev cars, drones, a great wheel inside the
// ring, and twice out through an airlock where one leaps twice as far. How a
// way is laid out: trail/trailLevel.js.
import { generateTrail } from '../trail/trailLevel.js';
import { TrailCourse } from '../trail/trailCourse.js';
import { collider } from '../level.js';
import { PAT } from '../config.js';
import { STATION, ZONES, S_END, HW, WALL, HALL, DOOR, OUT, BENDS, stationZoneAt, floorAt, wayAt, gravAt } from './stationConfig.js';
import { T, STATION_ZONES, PLAIN, LOOSE, STATION_STATIC, PIECES, SPRING } from './stationSteps.js';

export { S_END, STATION_ZONES, STATION_STATIC };

const DEF = {
  map: 'station', name: 'station', CFG: STATION, course: () => new TrailCourse({ BENDS, S_END, floorAt, wayAt, hwAt: () => HW }), ZONES, S_END, zoneAt: stationZoneAt, gravAt, tall: OUT, arms: true, posts: { rope: 0.2, zip: 0.17, lift: 0.17, bridge: 0.1 },
  T, STEPS: STATION_ZONES, PLAIN, LOOSE, STATIC: STATION_STATIC, PIECES, SPRING, FLY: OUT, route: [7000, 9400], plan: { end: 150 },
  // the bulkheads between the places are solid all round their doors: the way is laid through these
  before({ course, add }) {
    for (let k = 1; k < ZONES.length; k++) {
      const s0 = ZONES[k].s0, F = ZONES[k].floor, F0 = ZONES[k - 1].floor, R = DOOR.r, f = course.frame(s0), yaw = Math.atan2(f.tx, f.tz), y = F + DOOR.y, top = F0 + HALL.top + 6;
      const wall = (d0, d1, y0, y1) => { const p = course.toWorld(s0, (d0 + d1) / 2), c = collider({ shape: 'box', hx: (d1 - d0) / 2, hz: 0.4, hy: (y1 - y0) / 2, x: p.x, y: (y0 + y1) / 2, z: p.z, yaw, zone: k, kind: 'furn', type: 'bulkhead', noGrab: true, noStand: true, render: false, pattern: PAT.NONE }); add(c); };
      wall(-WALL, WALL, F0, y - R); wall(-WALL, WALL, y + R, top);
      for (const [h0, h1] of [[-1, -0.75], [-0.75, -0.4], [-0.4, 0.4], [0.4, 0.75], [0.75, 1]]) { const w = Math.sqrt(1 - ((h0 + h1) / 2) ** 2) * R; wall(-WALL, -w, y + h0 * R, y + h1 * R); wall(w, WALL, y + h0 * R, y + h1 * R); }
    }
  },
  // up the last beam, and over a few steps of light to the platform before the star gate
  finish(A) {
    const { flowTo, snap, restore, place, zoneOpts, LAST, pieces, markCheckpoint, aimAhead } = A, E = S_END - 1, st = snap();
    for (let tr = 0; ; tr++) {
      try {
        A.steer({ s: E - 96, d: 0 });
        flowTo(E - 108 - (tr % 5), { still: true });
        const c = place('checkpoint', () => aimAhead(8), zoneOpts(LAST, { free: true, forward: true }))[0]; markCheckpoint(c);
        A.steer(null);
        if (!pieces.lift(LAST, 27)) throw new Error('stuck: the last beam');
        flowTo(E - 14, { still: true, noFlag: true });
        break;
      } catch (e) { A.steer(null); if (!/stuck/.test(e.message) || tr > 60) throw e; restore(st); }
    }
    A.finishGoal(A.cur.top + 0.7, aimAhead(8), 1.6);
  },
};
export const generateStation = (opts) => generateTrail(DEF, opts);
