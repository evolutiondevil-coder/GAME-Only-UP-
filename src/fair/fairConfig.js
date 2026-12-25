// THE NIGHT FAIR: numbers. Long after closing time a tiny hero climbs through a
// fair that wakes up as he comes: the lamps go on round him, the rides begin to
// turn. Ten places on ten terraces of a hill, each a little higher than the
// last, and at the top the great wheel with the fireworks over it.
import { JUNGLE } from '../jungle/jungleConfig.js';
import { wayOf } from '../trail/trailCourse.js';

export const GATE = 0, SWEET = 1, CAROUSEL = 2, GAMES = 3, BUMPER = 4, GHOST = 5, FUN = 6, SPLASH = 7, COASTER = 8, WHEEL = 9;
export const S_END = 7120;
export const ZONES = [
  { key: 'f1', s0: 0, floor: 0 },
  { key: 'f2', s0: 640, floor: 6 },
  { key: 'f3', s0: 1350, floor: 12 },
  { key: 'f4', s0: 2060, floor: 18 },
  { key: 'f5', s0: 2770, floor: 24 },
  { key: 'f6', s0: 3480, floor: 30 },
  { key: 'f7', s0: 4190, floor: 36 },
  { key: 'f8', s0: 4900, floor: 42 },
  { key: 'f9', s0: 5610, floor: 48 },
  { key: 'f10', s0: 6400, floor: 55 },
];
export const HW = 25;
export function fairZoneAt(s) { let z = 0; for (let k = 1; k < ZONES.length; k++) if (s >= ZONES[k].s0) z = k; return z; }
/** the height of the ground at s: a terrace, and the bank up to the next */
export function floorAt(s) { return ZONES[fairZoneAt(s)].floor; }
const RUN = [
  [[0, 2.0], [0.14, 3], [0.3, 7], [0.45, 4.4], [0.6, 9], [0.74, 5.5], [0.86, 8]],
  [[0.12, 5], [0.27, 10], [0.4, 5], [0.56, 12], [0.7, 6], [0.84, 10]],
  [[0.13, 4.5], [0.28, 10], [0.41, 5], [0.55, 9], [0.69, 13], [0.84, 8]],
  [[0.12, 4.5], [0.26, 9], [0.4, 4.4], [0.55, 11], [0.7, 5], [0.84, 10]],
  [[0.12, 7], [0.25, 11], [0.4, 5], [0.54, 9], [0.68, 5], [0.84, 11]],
  [[0.12, 5], [0.27, 10], [0.41, 5], [0.56, 12.5], [0.7, 6], [0.84, 10]],
  [[0.13, 6], [0.28, 12], [0.42, 6], [0.57, 10], [0.7, 14], [0.84, 8]],
  [[0.12, 5], [0.26, 12], [0.42, 5], [0.56, 13], [0.7, 6], [0.84, 11]],
  [[0.12, 7], [0.27, 12], [0.41, 7], [0.56, 14], [0.7, 8], [0.84, 13]],
  [[0.1, 7], [0.24, 13], [0.38, 7], [0.52, 14], [0.66, 9], [0.8, 14], [0.9, 12], [1, 12]],
];
/** the height the steps keep to */
export const wayAt = wayOf(ZONES, S_END, RUN, 3.4);
// the bends: the middle of each, how long it is, how far it turns (radians); none near a gate
export const BENDS = [
  [170, 130, -0.5], [400, 130, 0.7], [850, 140, -0.65], [1130, 150, 0.75], [1560, 150, 0.6], [1850, 140, -0.8], [2270, 150, -0.55], [2560, 140, 0.75],
  [2980, 150, 0.6], [3270, 140, -0.75], [3690, 150, -0.6], [3980, 140, 0.8], [4400, 150, -0.7], [4690, 140, 0.65], [5110, 150, 0.7], [5400, 140, -0.75],
  [5840, 150, -0.65], [6160, 150, 0.8], [6600, 140, -0.6], [6840, 110, 0.4],
];

export const FAIR = Object.freeze({
  ...JUNGLE,
  SEED: 0xfa1c2026, VERSION: 1, S_END,
  CP_EVERY: 62, CP_KEEP: 95,
  CRUMBLE: { DELAY: 0.85, BACK: 3.0 }, SINK: { DELAY: 0.5, V: 1.1, BACK: 2.0 },
  BLINK: { PERIOD: 4.4, ON: 3.0 }, BELT: 2.0,
  IDOLS: 30, IDOL_R: 1.25,
  DRAW: { low: 120, medium: 155, high: 200 },      // the steps (m along the way)
  SIDE: { low: 230, medium: 330, high: 420 },      // what stands beside it
});
