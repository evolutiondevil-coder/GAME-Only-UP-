// THE TOWN: a small town lost in a forest, at night, that no road leads out
// of. Across, not up: more than ten kilometres of way over what stands out of
// the fog that lies on the ground (the cars, the awnings, the roofs, the
// porches, the graves, the stumps and the log piles), up and down all the
// while, from the road in through the forest to the main street, the houses,
// the old cemetery, the deep forest, the sawmill and at last the towers on
// the hill: the water tower and the radio mast, where the dawn comes.
//
// "s" is the distance along the centre line of the way (as on the jungle).
// The fog on the ground is the fall: into it, back to the last flag.
import { JUNGLE } from '../jungle/jungleConfig.js';

export const TOWN = Object.freeze({
  SEED: 0x746f776e,
  VERSION: 3,   // 2: wider gaps between the steps; 3: the big zip line a third shorter
  S_END: 9200,            // the radio mast's top (the goal)
  CP_EVERY: 55,           // a flag about this often along the way
  CP_KEEP: 100,           // ...but a flag is kept only this far from the last one (levelling: half as many)
  WATER: 0,               // the top of the fog (the name the jungle's code knows it by)
  GROUND: -1.2,           // the ground under it
  ZONES: [
    { s0: 0 },            // the road in through the forest
    { s0: 1150 },         // the main street
    { s0: 2650 },         // the houses
    { s0: 4050 },         // the old cemetery
    { s0: 5250 },         // the deep forest
    { s0: 6750 },         // the sawmill
    { s0: 7950 },         // the towers on the hill
  ],
  // the height the way aims for, along it (m above the fog): up and down,
  // never one long climb
  HEIGHT: [
    [-40, 0.7], [60, 0.8], [180, 1.6], [320, 0.7], [470, 2.4], [600, 5.5], [700, 5.0], [820, 1.4], [980, 0.6], [1100, 1.6],
    [1250, 0.7], [1380, 3.5], [1500, 1.0], [1640, 7.5], [1760, 7.0], [1880, 1.6], [2000, 0.6], [2140, 5.0], [2300, 13.0], [2420, 12.5], [2540, 5.0], [2640, 1.2],
    [2760, 2.6], [2900, 7.0], [3020, 6.5], [3150, 1.6], [3280, 3.6], [3420, 9.0], [3540, 10.5], [3660, 5.0], [3800, 1.4], [3920, 4.5], [4030, 1.6],
    [4150, 0.6], [4300, 1.0], [4460, 0.5], [4620, 2.6], [4780, 6.0], [4900, 5.5], [5040, 1.4], [5200, 0.7],
    [5320, 1.6], [5480, 8.0], [5640, 15.0], [5800, 21.0], [5900, 20.0], [6040, 11.0], [6180, 2.6], [6320, 1.0], [6480, 8.5], [6620, 6.0], [6740, 2.0],
    [6860, 2.6], [7000, 8.0], [7140, 12.5], [7260, 12.0], [7400, 5.0], [7540, 9.5], [7680, 3.0], [7820, 1.4], [7940, 2.6],
    [8060, 7.0], [8200, 14.0], [8330, 21.0], [8400, 22.0],
    [8560, 7.0], [8640, 6.0], [8780, 12.0], [8900, 19.0], [9020, 27.0], [9120, 33.0], [9230, 38.0],
  ],
  // the big zip line down from the water tower
  BIGZIP: { FROM: 8400, TO: 8504 },   // (was to 8560: a third shorter, it went on too long)
  SWING: JUNGLE.SWING,
  ZIP: JUNGLE.ZIP,
  // a trampoline throws you up like the jungle's leaf
  LEAF_V: JUNGLE.LEAF_V,
  CRUMBLE: { DELAY: 0.8, BACK: 3.0 },
  IDOLS: 30,              // old keys to find
  IDOL_R: 1.25,
  COMBO: JUNGLE.COMBO,
  // the fog closes in: the platforms are drawn no further than this
  DRAW: { low: 110, medium: 140, high: 180 },
});

// which zone a place along the way is in
export function townZoneAt(s) {
  let z = 0;
  for (let i = 0; i < TOWN.ZONES.length; i++) if (s >= TOWN.ZONES[i].s0 - 0.01) z = i;
  return z;
}

const sm = (t) => t * t * (3 - 2 * t);
// the height the way aims for at s
export function townHeight(s) {
  const H = TOWN.HEIGHT;
  if (s <= H[0][0]) return H[0][1];
  for (let i = 1; i < H.length; i++) {
    if (s <= H[i][0]) {
      const k = (s - H[i - 1][0]) / (H[i][0] - H[i - 1][0]);
      return H[i - 1][1] + (H[i][1] - H[i - 1][1]) * sm(k);
    }
  }
  return H[H.length - 1][1];
}
