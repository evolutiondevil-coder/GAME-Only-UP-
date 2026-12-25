// THE NIGHT FAIR: the way. Ten places, more than a hundred and thirty kinds of
// steps (fairSteps.js) and what a fair can do: cars that run over the hills of
// a track with you, boats that swing between their pylons, discs that turn with
// horses on them, wheels that lift you, bunches of balloons that carry you up,
// and at last the great wheel. How a way is laid out: trail/trailLevel.js.
import { extentAlong } from '../level.js';
import { generateTrail } from '../trail/trailLevel.js';
import { TrailCourse } from '../trail/trailCourse.js';
import { FAIR, ZONES, S_END, HW, BENDS, fairZoneAt, floorAt, wayAt, BUMPER, GHOST, FUN, SPLASH } from './fairConfig.js';
import { T, FAIR_ZONES, PLAIN, LOOSE, FAIR_STATIC, PIECES, SPRING } from './fairSteps.js';

export { S_END, FAIR_ZONES, FAIR_STATIC };
/** the great wheel at the end: how large, how fast (s a turn) */
export const GREAT = { R: 15, n: 14, turn: 52, hx: 1.25, hz: 0.95 };

const DEF = {
  map: 'fair', name: 'fair', CFG: FAIR, course: () => new TrailCourse({ BENDS, S_END, floorAt, wayAt, hwAt: () => HW }), ZONES, S_END, zoneAt: fairZoneAt, arms: true, posts: { rope: 0.21, zip: 0.17, lift: 0.17, bridge: 0.1 },
  T, STEPS: FAIR_ZONES, PLAIN, LOOSE, STATIC: FAIR_STATIC, PIECES, SPRING, FLY: new Set([]), route: [7000, 9200], plan: { end: 120 },
  // the great wheel: thirty metres up in one of its cabins, and over to the platform beside its top
  finish(A) {
    const { course, flowTo, snap, restore, place, zoneOpts, LAST, pieces, feat, sOf, markCheckpoint, aimAhead } = A, E = S_END - 1, sW = E - 13;
    const st = snap();
    for (let tr = 0; ; tr++) {
      try {
        A.steer({ s: sW - 6, d: 0 });
        flowTo(sW - 13 - (tr % 4), { still: true });
        A.steer(null);
        const c = place('checkpoint', () => aimAhead(8), zoneOpts(LAST, { free: true, forward: true }))[0]; markCheckpoint(c);
        if (!pieces.wheel(LAST, GREAT)) throw new Error('stuck: the great wheel');
        const w = feat.wheels[feat.wheels.length - 1]; w.great = true;
        const nx = -w.uz, nz = w.ux, y0 = course.W(sOf(w.x, w.z)), h = w.y - y0, off = w.hz + 1.0; w.legs = { off, w: 8.6 };
        for (const s of [-1, 1]) for (const k of [0.3, 0.55, 0.8, 1]) pieces.solid(w.x + w.ux * off + nx * s * 8.6 * k, w.z + w.uz * off + nz * s * 8.6 * k, 0.42, y0 + h * (1.27 - k), LAST, 'pylon', y0 + h * Math.max(0, 0.98 - k));
        break;
      } catch (e) { A.steer(null); if (!/stuck/.test(e.message) || tr > 60) throw e; restore(st); }
    }
    const top = A.cur.top;
    A.finishGoal(top + 0.7, aimAhead(8), 1.3);
    void extentAlong;
  },
};
export const generateFair = (opts) => generateTrail(DEF, opts);
void [BUMPER, GHOST, FUN, SPLASH];
