// THE LIVING BOOK: the way. Ten chapters, a hundred and thirty kinds of paper
// steps (bookSteps.js) and what a book can do: pages that turn and carry you
// over, a bridge that folds out, a paper plane to hang on, ribbons to swing on,
// rows of steps that belong together (the back of a dragon, the strip of a
// comic, dots to be joined), planets one jumps between slowly, and at last the
// letters of the end and the golden quill. How a way is laid out: trailLevel.js.
import { collider, extentAlong, cursorOf } from '../level.js';
import { generateTrail } from '../trail/trailLevel.js';
import { BookCourse, BOOK, ZONES, S_END, TURN, bookZoneAt, gravAt, FOREST, ORIGAMI, SPACE, LAST } from './bookCourse.js';
import { T, BOOK_ZONES, PLAIN, LOOSE, BOOK_STATIC, PIECES, SPRING } from './bookSteps.js';

export { S_END, BOOK_ZONES, BOOK_STATIC };

const DEF = {
  map: 'book', name: 'book', CFG: BOOK, course: () => new BookCourse(), ZONES, S_END, zoneAt: bookZoneAt, gravAt, tall: SPACE, turn: TURN,
  T, STEPS: BOOK_ZONES, PLAIN, LOOSE, STATIC: BOOK_STATIC, PIECES, SPRING, FLY: new Set([FOREST, ORIGAMI, SPACE, LAST]), route: [7000, 8800],
  // its six letters, each a step higher, and the golden quill behind them
  finish(A) {
    const { course, rr, place, commit, conflicts, flowTo, snap, restore, zoneOpts, footAt, markCheckpoint, feat } = A;
    const E = S_END - 1, g = course.toWorld(E, 0), goalTop = course.way(E), fr = course.frame(E), u = { x: fr.tx, z: fr.tz }, N = 6, h = 1.4, gap = 1.35, rise = 0.85;
    const d0 = 4.2 + 1.3 + h + (N - 1) * (2 * h + gap), at = (d) => ({ x: g.x - u.x * d, z: g.z - u.z * d }), first = at(d0), top1 = goalTop - 0.7 - rise * (N - 1);
    A.steer({ s: E - d0 - 14, d: 0 });
    flowTo(E - d0 - 17, { still: true });
    A.steer(null);
    const st = snap();
    for (let tr = 0; ; tr++) {
      try {
        for (let k = 0; k < 14; k++) {
          const dx = first.x - A.cur.x, dz = first.z - A.cur.z, D = Math.hypot(dx, dz), v = { x: dx / D, z: dz / D }, gp = D - extentAlong(A.cur, v.x, v.z) - h, dy = top1 - A.cur.top;
          if (gp < 0.5) throw new Error('stuck: the end');
          if (gp < 2.1 - 0.4 * Math.max(0, dy) && Math.abs(dy) < 1.05) break;
          if (k === 13) throw new Error('stuck: the end');
          const far = gp > 6.2, r = far ? 1.4 : Math.max(1.05, Math.min(1.3, gp * 0.23)), gg = far ? 1.5 : Math.max(0.75, Math.min(1.9, (gp - 2 * r) / 2));
          place(k % 2 ? 'seal' : 'crownb', () => v, zoneOpts(LAST, { wantTop: Math.max(A.cur.top - 1.2, Math.min(A.cur.top + 0.92, top1 + rr(-0.15, 0.1))), fixedGap: gg, r, free: true }));
        }
        break;
      } catch (e) { if (!/stuck/.test(e.message) || tr > 60) throw e; restore(st); }
    }
    for (let k = 0; k < N; k++) {
      const q = at(d0 - k * (2 * h + gap)), top = top1 + k * rise, foot = footAt(q.x, q.z);
      const c = collider({ shape: 'box', hx: h, hz: h, hy: h, x: q.x, y: top - h, z: q.z, yaw: Math.atan2(u.x, u.z), zone: LAST, type: 'letter', seg: k, foot });
      if (conflicts([c])) throw new Error('stuck: a letter');
      commit([c], 'letter', cursorOf(c)); feat.letters.push(c.id);
      if (k === 0) { markCheckpoint(c); }
    }
    A.finishGoal(goalTop, u);
  },
};
export const generateBook = (opts) => generateTrail(DEF, opts);
