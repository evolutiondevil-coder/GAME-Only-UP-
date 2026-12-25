// THE SPACE STATION: numbers. An old station wakes up as a tiny hero climbs
// through it: ten places, eight of them inside, each a deck higher than the
// last. Twice the way goes out through an airlock, where everything weighs half
// as much; and at the end of the mast the star gate waits to be lit.
import { JUNGLE } from '../jungle/jungleConfig.js';
import { wayOf } from '../trail/trailCourse.js';

export const HANGAR = 0, LIVING = 1, GREEN = 2, LAB = 3, SPACE = 4, ROBOT = 5, RING = 6, REACTOR = 7, CONTROL = 8, MAST = 9;
export const S_END = 7120;
export const ZONES = [
  { key: 'n1', s0: 0, floor: 0 },
  { key: 'n2', s0: 660, floor: 6 },
  { key: 'n3', s0: 1370, floor: 12 },
  { key: 'n4', s0: 2080, floor: 18 },
  { key: 'n5', s0: 2790, floor: 24 },
  { key: 'n6', s0: 3500, floor: 30 },
  { key: 'n7', s0: 4210, floor: 36 },
  { key: 'n8', s0: 4920, floor: 42 },
  { key: 'n9', s0: 5630, floor: 48 },
  { key: 'n10', s0: 6390, floor: 55 },
];
/** the places outside: no walls, no floor, half the weight */
export const OUT = new Set([SPACE, MAST]);
/** how wide the way is to either side; the walls stand a little behind that */
export const HW = 22, WALL = 23.2;
/** the hall over the floor: how high its walls are, how high the vault over the middle */
export const HALL = { wall: 13, top: 29 };
/** the round doors between two places: their middle over the floor behind them, how wide, where they open */
export const DOOR = { y: 7.2, r: 7.0, near: 34 };
export function stationZoneAt(s) { let z = 0; for (let k = 1; k < ZONES.length; k++) if (s >= ZONES[k].s0) z = k; return z; }
/** the height of the floor at s */
export function floorAt(s) { return ZONES[stationZoneAt(s)].floor; }
const RUN = [
  [[0, 2.0], [0.14, 3.2], [0.3, 7], [0.45, 4.4], [0.6, 9.5], [0.74, 5.5], [0.86, 8]],
  [[0.12, 5], [0.27, 10], [0.4, 5], [0.56, 11.5], [0.7, 6], [0.84, 10]],
  [[0.13, 4.6], [0.28, 11], [0.42, 5], [0.55, 9.5], [0.69, 13], [0.84, 8]],
  [[0.12, 5], [0.26, 10], [0.4, 4.6], [0.55, 11.5], [0.7, 5.5], [0.84, 10]],
  [[0.12, 7], [0.25, 13], [0.4, 6], [0.54, 12], [0.68, 6], [0.84, 13]],
  [[0.12, 5], [0.27, 10], [0.41, 5], [0.56, 12], [0.7, 6], [0.84, 11]],
  [[0.13, 6], [0.28, 12], [0.42, 6], [0.57, 10], [0.7, 13], [0.84, 8]],
  [[0.12, 5], [0.26, 11.5], [0.42, 5], [0.56, 12.5], [0.7, 6], [0.84, 11]],
  [[0.12, 6.5], [0.27, 12], [0.41, 6], [0.56, 12.5], [0.7, 7], [0.84, 12]],
  [[0.1, 8], [0.24, 15], [0.38, 9], [0.52, 17], [0.66, 11], [0.78, 16], [0.862, 14], [0.888, 42], [1, 47]],
];
/** the height the steps keep to */
export const wayAt = wayOf(ZONES, S_END, RUN, 3.4);
// the bends: the middle of each, how long it is, how far it turns (radians); none near a door
export const BENDS = [
  [180, 140, 0.55], [430, 140, -0.75], [870, 140, 0.6], [1150, 150, -0.7], [1580, 150, -0.6], [1870, 140, 0.8], [2290, 150, 0.6], [2580, 140, -0.7],
  [3000, 160, -0.55], [3290, 150, 0.8], [3710, 150, 0.65], [4000, 140, -0.75], [4420, 150, 0.7], [4710, 140, -0.65], [5130, 150, -0.7], [5420, 140, 0.8],
  [5860, 150, 0.6], [6170, 150, -0.8], [6610, 150, 0.55], [6840, 130, -0.35],
];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** how heavy one is at s: outside everything falls slowly */
export const LIGHT = 0.52;
export function gravAt(s) {
  const a = ZONES[SPACE].s0, b = ZONES[ROBOT].s0, c = ZONES[MAST].s0, k = smooth(a - 6, a + 20, s) * (1 - smooth(b - 40, b - 16, s)) + smooth(c - 6, c + 20, s);
  return 1 - (1 - LIGHT) * k;
}

export const STATION = Object.freeze({
  ...JUNGLE,
  SEED: 0x57a71026, VERSION: 1, S_END,
  CP_EVERY: 62, CP_KEEP: 95,
  CRUMBLE: { DELAY: 0.85, BACK: 3.0 }, SINK: { DELAY: 0.5, V: 1.1, BACK: 2.0 },
  BLINK: { PERIOD: 4.4, ON: 3.0 }, BELT: 2.0,
  IDOLS: 30, IDOL_R: 1.25,
  DRAW: { low: 110, medium: 150, high: 200 },      // the steps (m along the way)
  SIDE: { low: 170, medium: 230, high: 320 },      // what stands beside it
});
