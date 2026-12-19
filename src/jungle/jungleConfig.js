// THE JUNGLE: an expedition across, not up. About six kilometres of way
// along a winding line through a rain forest, never more than some forty metres
// above the water: from a camp in the bamboo up into the treetops, down to a
// river full of animals, through a gorge of fireflies and old ruins to the
// lost golden temple.
//
// "s" is the distance along the centre line of the way (as on the river).
// The water below the whole way is the fall: into it, back to the last flag.

// The way was first laid out 2460 m along its line. It is now 2.25 times as
// long, but for the big zip line down to the river and the temple's lake,
// which keep their size. JS() turns a place on the first plan into the same
// place now.
const JK = 2.25;
const KNOTS = [[0, 0], [930, 930 * JK], [1000, 930 * JK + 70], [2290, 930 * JK + 70 + 1290 * JK]];
export function JS(s) {
  if (s <= 0) return s;
  for (let i = 1; i < KNOTS.length; i++) {
    const [a0, b0] = KNOTS[i - 1], [a1, b1] = KNOTS[i];
    if (s <= a1) return b0 + ((s - a0) * (b1 - b0)) / (a1 - a0);
  }
  const [a, b] = KNOTS[KNOTS.length - 1];
  return b + (s - a);
}

export const JUNGLE = Object.freeze({
  SEED: 0x6a756e67,
  VERSION: 3,             // 2: six kilometres long; 3: wider gaps between the steps
  S_END: JS(2460),        // the temple's top (the goal)
  CP_EVERY: 50,           // a flag about this often along the way
  CP_KEEP: 100,           // ...but a flag is kept only this far from the last one (levelling: half as many)
  WATER: 0,               // the river, the swamp and the temple's moat
  ZONES: [
    { s0: 0 },            // the camp and the bamboo forest
    { s0: JS(500) },      // the treetops
    { s0: JS(1000) },     // the river of animals
    { s0: JS(1500) },     // the firefly gorge
    { s0: JS(2000) },     // the golden temple
  ],
  // the height the way aims for, along it (m above the water)
  HEIGHT: [
    [-40, 1.6], [30, 1.8], [90, 2.6], [150, 1.0], [230, 1.0], [300, 5], [430, 10], [505, 13],
    [640, 33], [720, 37], [810, 41], [880, 40], [935, 38],
    [1000, 6], [1040, 1.3], [1300, 1.4], [1460, 1.5],
    [1530, 6], [1700, 13], [1860, 19], [2000, 22],
    [2200, 29], [2380, 37], [2480, 43],
  ].map(([s, h]) => [JS(s), h]),
  // swinging on a liana
  SWING: {
    G: 15,                 // a softer gravity on the rope: long, floaty swings
    MIN_DEG: 50,           // a catch always swings at least this far
    MAX_DEG: 74,
    PUMP: 1.4,             // the stick along the swing adds to it
    DAMP: 0.06,
    CATCH_R: 1.15,         // how near the rope the hands must pass
    CATCH_LOW: 0.35,       // ...from a little under its end
    CATCH_HIGH: 2.6,       // ...to this far up it
    HAND: 1.55,            // hands above the feet
    REL_K: 1.12,           // let go: the swing's speed, a little more
    REL_UP: 3.6,           // ...and a lift up
    COOL: 0.7,             // the same rope is not caught again at once
  },
  // a zip line
  ZIP: {
    HANG: 1.75,            // feet under the cable
    BAR: 0.26,             // the handle's bar under the cable: the hands hold it (drawn only)
    V0: 5, VMAX: 15, ACC: 9, DRAG: 0.022,
    CATCH_R: 0.95,
    END_V: 3.2,            // the speed you are put down with at the end
    REL_UP: 3.4,
    COOL: 0.6,
  },
  // the bounce of a giant leaf (a mushroom bounces like the others)
  LEAF_V: 14.5,
  // turtles dive now and then (and come up again)
  TURTLE: { PERIOD: [9, 12], UNDER: 2.2, WARN: 1.4, DEPTH: 1.5 },
  CRUMBLE: { DELAY: 0.9, BACK: 3.0 },
  SINK: { DELAY: 0.7, V: 0.9, BACK: 2.2 },
  IDOLS: 32,
  IDOL_R: 1.25,
  // the combo: landings one after another without stopping
  COMBO: { GAP: 1.2, MIN: 5 },
  DRAW: { low: 150, medium: 190, high: 240 },
});

// which zone a place along the way is in
export function jungleZoneAt(s) {
  let z = 0;
  for (let i = 0; i < JUNGLE.ZONES.length; i++) if (s >= JUNGLE.ZONES[i].s0 - 0.01) z = i;
  return z;
}

const sm = (t) => t * t * (3 - 2 * t);
// the height the way aims for at s
export function wayHeight(s) {
  const H = JUNGLE.HEIGHT;
  if (s <= H[0][0]) return H[0][1];
  for (let i = 1; i < H.length; i++) {
    if (s <= H[i][0]) {
      const k = (s - H[i - 1][0]) / (H[i][0] - H[i - 1][0]);
      return H[i - 1][1] + (H[i][1] - H[i - 1][1]) * sm(k);
    }
  }
  return H[H.length - 1][1];
}
