// THE SUPERMARKET: numbers. A toy hero in a real store: everything is about
// fourteen times as big as at home. Twelve departments, one after the other,
// each on a floor a little higher than the last, from the car park up to the
// big sign on the roof.
import { JUNGLE } from '../jungle/jungleConfig.js';

export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const PARK = 0, FRUIT = 1, BAKERY = 2, DAIRY = 3, MEAT = 4, LOCAL = 5, DRINKS = 6, SWEETS = 7, FROZEN = 8, TILLS = 9, STORE = 10, ROOF = 11;
export const S_END = 7145;

// Each department: where it begins, how high its floor lies, how far apart its
// shelves stand (hw: from the middle to either side), how high its ceiling is.
export const ZONES = [
  { key: 'k1', s0: 0, floor: 0, hw: 64, top: 0 },
  { key: 'k2', s0: 490, floor: 0, hw: 34, top: 48 },
  { key: 'k3', s0: 1125, floor: 8, hw: 27, top: 42 },
  { key: 'k4', s0: 1750, floor: 16, hw: 25, top: 42 },
  { key: 'k5', s0: 2370, floor: 30, hw: 26, top: 42 },
  { key: 'k6', s0: 2995, floor: 38, hw: 29, top: 44 },
  { key: 'k7', s0: 3640, floor: 46, hw: 25, top: 46 },
  { key: 'k8', s0: 4300, floor: 60, hw: 30, top: 48 },
  { key: 'k9', s0: 4940, floor: 68, hw: 26, top: 42 },
  { key: 'k10', s0: 5575, floor: 76, hw: 36, top: 46 },
  { key: 'k11', s0: 6075, floor: 90, hw: 30, top: 35 },
  { key: 'k12', s0: 6710, floor: 126, hw: 60, top: 0 },
];
export function marketZoneAt(s) { let z = 0; for (let k = 1; k < ZONES.length; k++) if (s >= ZONES[k].s0) z = k; return z; }

// Where the floor climbs to the next department: ramps one walks up along the
// steps, and escalators (the way rides them).
export const ESC = { RUN: 0.62, RISE: 0.3, V: 1.9 };      // one stair: how long, how high; how fast it goes (m/s, along)
const escLen = (h) => (h / ESC.RISE) * ESC.RUN;
export const CLIMBS = ZONES.slice(1).map((z, i) => {
  const from = ZONES[i].floor, h = z.floor - from;
  if (!h) return null;
  if (i + 1 === ROOF) return { k: 'lift', s0: z.s0 - 6, s1: z.s0, from, h, zone: i };
  if (h > 10) return { k: 'esc', s0: z.s0 - 14 - escLen(h), s1: z.s0 - 14, from, h, zone: i };
  return { k: 'ramp', s0: z.s0 - 84, s1: z.s0 - 10, from, h, zone: i };
}).filter(Boolean);
// the roof over the end of the store room, and the hole in it the goods lift comes up through: from where to where, half as wide
export const ROOF_Y = 126, ROOF_S0 = 6588, ROOF_S1 = S_END + 44, HATCH = [6690, 6709.4, 9.5];
/** the floor's height at s */
export function floorAt(s) {
  let y = 0;
  for (const c of CLIMBS) {
    if (s >= c.s1) y = c.from + c.h;
    else if (s > c.s0) return c.from + c.h * (c.k === 'esc' ? (s - c.s0) / (c.s1 - c.s0) : smooth(c.s0, c.s1, s));
  }
  return y;
}

// how high over the floor the way runs
const HIGH = [
  [0, 2.4], [85, 2.8], [217, 6.5], [312, 4.2], [444, 6], [510, 5], [605, 3.6], [737, 9.5], [832, 6], [954, 12], [1049, 6], [1134, 5],
  [1228, 4], [1351, 10], [1446, 6], [1569, 12.5], [1673, 6.5], [1767, 5], [1871, 9], [1966, 5], [2107, 12], [2221, 6], [2306, 3.4], [2381, 4.5],
  [2495, 9.5], [2608, 5], [2740, 11.5], [2863, 6], [2977, 4.5], [3100, 4], [3232, 9], [3336, 5.5], [3478, 12], [3572, 6], [3667, 5],
  [3789, 11], [3903, 6], [4045, 13], [4158, 6.5], [4224, 3.4], [4309, 5], [4442, 10], [4555, 5.5], [4706, 13], [4820, 7], [4942, 4.5],
  [5056, 9], [5169, 5], [5311, 11.5], [5424, 6], [5566, 4.5], [5670, 7], [5774, 4.5], [5906, 9], [5991, 3.6], [6086, 5], [6199, 12],
  [6322, 6.5], [6454, 13], [6568, 16], [6662, 19.5], [6702, 20], [6711, 3.2], [6804, 4.5], [6898, 9], [7002, 7], [7089, 13], [S_END - 2, 24],
];
export function wayOver(s) {
  let k = 0;
  while (k < HIGH.length - 2 && s > HIGH[k + 1][0]) k++;
  const [a, u] = HIGH[k], [b, v] = HIGH[k + 1];
  return u + (v - u) * smooth(a, b, s);
}

export const MARKET = Object.freeze({
  ...JUNGLE,
  SEED: 0x5a1e2026, VERSION: 1, S_END,
  CP_EVERY: 62, CP_KEEP: 95,
  CRUMBLE: { DELAY: 0.85, BACK: 3.0 }, SINK: { DELAY: 0.5, V: 1.1, BACK: 2.0 },
  BLINK: { PERIOD: 4.4, ON: 3.0 }, BELT: 2.0,
  IDOLS: 40, IDOL_R: 1.25,
  DRAW: { low: 115, medium: 155, high: 210 },      // the steps (m along the way)
  SHELL: { low: 230, medium: 330, high: 430 },     // the halls and their shelves
});
