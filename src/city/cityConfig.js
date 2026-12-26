// THE CITY: numbers. One day on foot from the grass of the park to the top of
// the highest tower: twelve places that have nothing in common but the town
// they lie in. "s" runs along the way; the ground lies in terraces (GROUND),
// what is under a roof (HALLS) has walls, and over the roofs one looks down
// into the streets.
import { JUNGLE } from '../jungle/jungleConfig.js';

export const PARK = 0, STREET = 1, METRO = 2, CROSS = 3, GARAGE = 4, BUILD = 5, HARBOR = 6, STADIUM = 7, MUSEUM = 8, AIRPORT = 9, ROOFS = 10, ZENITH = 11;
export const S_END = 7640;
export const ZONES = [
  { key: 'c1', s0: 0 }, { key: 'c2', s0: 660 }, { key: 'c3', s0: 1320 }, { key: 'c4', s0: 1980 }, { key: 'c5', s0: 2620 }, { key: 'c6', s0: 3270 },
  { key: 'c7', s0: 3950 }, { key: 'c8', s0: 4620 }, { key: 'c9', s0: 5270 }, { key: 'c10', s0: 5920 }, { key: 'c11', s0: 6600 }, { key: 'c12', s0: 7290 },
];
// where the ground lies: [from s, how high, what (roof: a roof, gap: a street far below)]
export const DROP = 13;                 // (over a street: so far under the roofs one is caught)
export const GROUND = [
  [-1e9, 0], [660, 2], [1320, -10], [1980, 2], [2620, 2], [2800, 6], [2960, 10], [3270, 10], [3440, 14], [3610, 18], [3780, 22], [3922, 0], [4620, 2], [5270, 4], [5920, 5],
  [6594, 34, 'roof'], [6672, 34 - DROP, 'gap'], [6690, 36, 'roof'], [6782, 36 - DROP, 'gap'], [6802, 34, 'roof'], [6896, 34 - DROP, 'gap'], [6914, 37, 'roof'], [7006, 37 - DROP, 'gap'], [7028, 35, 'roof'], [7118, 35 - DROP, 'gap'], [7136, 38, 'roof'], [7228, 38 - DROP, 'gap'], [7250, 36, 'roof'],
  [7400, 36 - DROP, 'gap'], [7424, 38, 'roof'],
];
export const STREETS = 4;               // (the streets one looks down into from the roofs)
export const HW = 25;
export function cityZoneAt(s) { let z = 0; for (let k = 1; k < ZONES.length; k++) if (s >= ZONES[k].s0) z = k; return z; }
export const groundIndex = (s) => { let a = 0, b = GROUND.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (GROUND[m][0] <= s) a = m; else b = m - 1; } return a; };
/** the height of the ground at s (over a street between the roofs: where one is caught) */
export function floorAt(s) { return GROUND[groundIndex(s)][1]; }
// the places under a roof: how far out the walls stand, how high they are, how high the roof is in its middle
export const HALLS = { [METRO]: { w: 21.5, wall: 11, top: 25 }, [GARAGE]: { w: 24, wall: 30, top: 30 }, [MUSEUM]: { w: 22, wall: 17, top: 26 } };

// the car park, 65 m at a time, left and right of the way: 0 decks of cars, 1 ramps that wind up, 2 round towers of cars, 3 a yard with painted walls
const BAY = [[0, 0], [0, 1], [2, 0], [0, 3], [1, 0], [0, 2], [3, 0], [0, 1], [2, 0], [0, 3]];
export const bayAt = (s, e) => { const g = BAY[Math.floor((s - 2620) / 65)]; return g ? g[e > 0 ? 1 : 0] : 0; };

// the height the steps keep to: [s, height], softly from one to the next
const WAY = [
  [0, 2], [90, 3], [200, 7], [300, 4.4], [400, 9], [490, 5.5], [580, 8], [636, 5.4], [690, 5.4],
  [745, 7], [840, 12], [925, 6.6], [1030, 13.5], [1120, 7.5], [1215, 12], [1290, 5.6], [1350, 5.6],
  [1420, 1.5], [1500, -5], [1590, 1.5], [1680, -5.2], [1770, 2.5], [1850, -4], [1930, 4.4], [2005, 5.6],
  [2070, 8], [2160, 12.5], [2250, 6.6], [2350, 13.5], [2440, 7], [2530, 12.5], [2596, 5.6], [2645, 5.6],
  [2720, 8], [2790, 10.4], [2880, 14], [2950, 15], [3050, 20], [3140, 14.6], [3215, 17], [3250, 14], [3290, 14],
  [3360, 15], [3430, 18.4], [3520, 23], [3600, 22.4], [3690, 28], [3775, 26.6], [3850, 31], [3905, 31], [3990, 12], [4040, 5],
  [4130, 10], [4230, 4.6], [4330, 11.5], [4420, 5], [4520, 11], [4598, 5.6], [4646, 5.6],
  [4720, 8], [4810, 14], [4900, 7], [5000, 14], [5090, 7.4], [5180, 13], [5246, 8], [5296, 8],
  [5370, 10], [5460, 17], [5550, 9], [5640, 17], [5730, 10], [5820, 15], [5896, 9], [5946, 9],
  [6010, 11], [6100, 17], [6190, 10], [6280, 18], [6370, 12], [6470, 19], [6530, 21], [6600, 39], [6660, 39],
  [6735, 41], [6850, 39.6], [6960, 43], [7070, 40.5], [7180, 44], [7270, 41], [7340, 41], [7410, 42], [7480, 42.4], [7700, 42.4],
];
const soft = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function wayAt(s) {
  let k = 0; while (k < WAY.length - 2 && s > WAY[k + 1][0]) k++;
  const [a, u] = WAY[k], [b, v] = WAY[k + 1]; return u + (v - u) * soft(a, b, s);
}
// the bends: the middle of each, how long it is, how far it turns (radians); none near a gate
export const BENDS = [
  [180, 130, -0.5], [420, 130, 0.7], [860, 140, -0.65], [1130, 150, 0.75], [1520, 130, 0.45], [1790, 130, -0.5], [2180, 150, -0.6], [2430, 140, 0.75],
  [2890, 130, 0.4], [3090, 130, -0.45], [3480, 150, 0.6], [3740, 130, -0.6], [4170, 150, -0.6], [4430, 140, 0.8], [4830, 150, -0.6], [5070, 140, 0.65], [5460, 130, 0.4], [5720, 130, -0.45],
  [6130, 150, -0.65], [6380, 140, 0.7], [6760, 130, 0.5], [6980, 130, -0.6], [7170, 90, 0.35],
];

export const CITY = Object.freeze({
  ...JUNGLE,
  SEED: 0xc172026, VERSION: 5, S_END,
  CP_EVERY: 62, CP_KEEP: 95,
  CRUMBLE: { DELAY: 0.85, BACK: 3.0 }, SINK: { DELAY: 0.5, V: 1.1, BACK: 2.0 },
  BLINK: { PERIOD: 4.4, ON: 3.0 }, BELT: 2.0,
  IDOLS: 30, IDOL_R: 1.25,
  DRAW: { low: 120, medium: 155, high: 200 },      // the steps (m along the way)
  SIDE: { low: 230, medium: 330, high: 420 },      // what stands beside it
});
/** the tower at the end: how wide, how high over its square */
export const TOWER = { R: 10.5, H: 62 };
