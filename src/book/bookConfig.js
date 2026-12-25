// THE LIVING BOOK: numbers. A tiny hero on a desk climbs into a huge old book,
// and the pages stand up round him as he comes: ten chapters one after the
// other, each its own world and drawn in its own way, each on a page a little
// higher than the last. Between two chapters a page turns, and carries him over.
import { JUNGLE } from '../jungle/jungleConfig.js';

export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const DESK = 0, FOREST = 1, APPLE = 2, SEA = 3, INK = 4, COMIC = 5, ORIGAMI = 6, SPACE = 7, SKETCH = 8, LAST = 9;
export const S_END = 7090;

// Each chapter: where it begins and how high its page lies. (hw: the stage the
// steps stand on, from the middle to either side; the pictures stand beyond it.)
export const ZONES = [
  { key: 'c1', s0: 0, floor: 0 },
  { key: 'c2', s0: 590, floor: 24 },
  { key: 'c3', s0: 1312, floor: 30 },
  { key: 'c4', s0: 2034, floor: 37 },
  { key: 'c5', s0: 2756, floor: 43 },
  { key: 'c6', s0: 3478, floor: 50 },
  { key: 'c7', s0: 4200, floor: 57 },
  { key: 'c8', s0: 4922, floor: 63 },
  { key: 'c9', s0: 5644, floor: 70 },
  { key: 'c10', s0: 6366, floor: 77 },
];
export const HW = 24;
export function bookZoneAt(s) { let z = 0; for (let k = 1; k < ZONES.length; k++) if (s >= ZONES[k].s0) z = k; return z; }

// The page that turns at the end of a chapter: it hangs in the binding (where
// the next chapter begins), R long to the clip one stands on; A0: how far it
// lies down on either side.
export const TURN = { R: 11.5, A0: 0.44, PERIOD: 14, REST: 0.17, W: 9.5 };
const TURN_Y = 0.3 + TURN.R * Math.sin(TURN.A0);      // the clip over the new page, at rest

/** the height of the page at s */
export function floorAt(s) { return ZONES[bookZoneAt(s)].floor; }

// how high the way runs: [part of the chapter, over its page]; at its end it is
// up at the clip of the page that turns
const RUN = [
  [[0, 2.2], [0.14, 3], [0.3, 6.5], [0.43, 4.2], [0.58, 8], [0.72, 6], [0.8, 12]],
  [[0.12, 5], [0.27, 9.5], [0.4, 4.5], [0.56, 12], [0.7, 5.5], [0.84, 9.5]],
  [[0.13, 4], [0.28, 10], [0.41, 5], [0.55, 9], [0.69, 13], [0.84, 7]],
  [[0.12, 3.6], [0.26, 7.5], [0.4, 3.8], [0.55, 11], [0.7, 4.5], [0.84, 9]],
  [[0.12, 7], [0.25, 13], [0.4, 8], [0.54, 14], [0.68, 7], [0.84, 12]],
  [[0.12, 4.5], [0.27, 10], [0.41, 5], [0.56, 12.5], [0.7, 6], [0.84, 10]],
  [[0.13, 6], [0.28, 11], [0.42, 5], [0.57, 9], [0.7, 13], [0.84, 7.5]],
  [[0.12, 7], [0.26, 14], [0.42, 8], [0.56, 16], [0.7, 9], [0.84, 13]],
  [[0.12, 4], [0.27, 9], [0.41, 4.5], [0.56, 11], [0.7, 5], [0.84, 10]],
  [[0.1, 6], [0.24, 11], [0.38, 6], [0.52, 13], [0.66, 18], [0.8, 26], [0.9, 38], [1, 47]],
];
const WAY = [];
ZONES.forEach((z, k) => {
  const e = k + 1 < ZONES.length ? ZONES[k + 1].s0 : S_END - 2, L = e - z.s0;
  if (k) WAY.push([z.s0 - 24, z.floor + TURN_Y], [z.s0 + 24, z.floor + TURN_Y]);
  for (const [f, h] of RUN[k]) WAY.push([z.s0 + f * L, z.floor + h]);
});
/** the height the steps keep to */
export function wayAt(s) {
  let k = 0;
  while (k < WAY.length - 2 && s > WAY[k + 1][0]) k++;
  const [a, u] = WAY[k], [b, v] = WAY[k + 1];
  return u + (v - u) * smooth(a, b, s);
}

/** how heavy one is at s: among the paper planets everything falls slowly */
export const LIGHT = 0.52;
export function gravAt(s) { return s < ZONES[SPACE].s0 - 6 || s > ZONES[SKETCH].s0 ? 1 : 1 - (1 - LIGHT) * smooth(ZONES[SPACE].s0 - 6, ZONES[SPACE].s0 + 20, s) * (1 - smooth(ZONES[SKETCH].s0 - 40, ZONES[SKETCH].s0 - 16, s)); }

// how far ahead of the hero things stand up from the page (m along the way):
// the steps are up long before he can get to one, the pictures from further off
export const OPEN = { STEP: 46, STEP_W: 13, SIDE: 104, SIDE_W: 34 };

// the lost letters: together they say this, in either language of the game
export const SECRET = { bg: 'ДОКАТО НЯКОЙ ЧЕТЕ, ПРИКАЗКАТА Е ЖИВА', en: 'WHILE SOMEONE READS, THE STORY LIVES' };
export const secretLetters = (lang) => [...SECRET[lang === 'bg' ? 'bg' : 'en']].filter((c) => /\p{L}/u.test(c));

export const BOOK = Object.freeze({
  ...JUNGLE,
  SEED: 0xb00c2026, VERSION: 1, S_END,
  CP_EVERY: 62, CP_KEEP: 95,
  CRUMBLE: { DELAY: 0.85, BACK: 3.0 }, SINK: { DELAY: 0.5, V: 1.1, BACK: 2.0 },
  BLINK: { PERIOD: 4.4, ON: 3.0 },
  IDOLS: 30, IDOL_R: 1.25,
  DRAW: { low: 120, medium: 155, high: 200 },      // the steps (m along the way)
  SIDE: { low: 210, medium: 300, high: 380 },      // the pictures beside it
});
