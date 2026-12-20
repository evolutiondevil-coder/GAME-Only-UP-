// THE TITAN'S GYM: every number of the map in one place.
// A tiny hero climbs a giant's gym: four halls stacked one above the other,
// each about 200 m tall (the free weights, the cardio hall, the CrossFit box,
// the fight hall), then out onto the roof, where a golden dumbbell stands on
// its end: up round its handle to the plates on top.
// Heights are metres from the floor of the first hall (y = 0).

export const GYM = Object.freeze({
  // the layout's version: changing it makes old runs and ghosts of this map invalid
  VERSION: 2,   // 2: wider gaps between the steps
  SEED: 0x71a2026b,

  // ---------------------------------------------------------------- the halls
  // y0: the floor of the hall (each starts at a flag beside the vent you came up through)
  ZONES: Object.freeze([
    { key: 'g1', y0: 0 },     // the free weights
    { key: 'g2', y0: 200 },   // the cardio hall
    { key: 'g3', y0: 400 },   // the CrossFit box
    { key: 'g4', y0: 600 },   // the fight hall
    { key: 'g5', y0: 800 },   // the roof and the Titan's dumbbell
  ]),
  SUMMIT: 1000,
  CP_EVERY: 22,               // a flag about every 22 m (as on the tower)
  HALF: 80,                   // a hall's inner half width: walls at x, z = ±HALF
  WALL: 4,                    // wall thickness
  SLAB: 4,                    // the floor between two halls (the top one is the roof)
  PARAPET: 3,                 // the low wall round the roof

  // the golden dumbbell on the roof: the lower plates on the roof, the handle
  // up the middle, the upper plates the goal
  BELL: Object.freeze({ R: 10, PLATES: 3, PLATE_T: 3.2, HANDLE_R: 1.7, TOP_T: 7 }),

  // ---------------------------------------------------------------- the route
  // a loop round each hall, between the machines by the walls and the middle;
  // its size "breathes" with the height (superellipse: rounded square)
  LOOP: Object.freeze({ S: 40, WAVE: 8, P: 4 }),
  // on the roof: wide at first, then close round the dumbbell's handle
  ROOF_LOOP: Object.freeze({ S0: 42, S1: 16, WAVE: 2.5 }),
  // per hall: gap between edges (m), rise per step (m), platform types (weights)
  ROOMS: Object.freeze([
    Object.freeze({ gap: [1.45, 2.4], rise: [0.3, 0.82], types: [['plate', 4], ['bench', 3], ['dumbbell', 3], ['stack', 2], ['chalk', 2.5], ['bosu', 1], ['smith', 2], ['swing', 2.5]] }),
    Object.freeze({ gap: [1.45, 2.4], rise: [0.3, 0.8], types: [['tread', 4], ['step', 3], ['shaker', 2.5], ['flywheel', 2.5], ['rower', 3], ['towel', 1.5], ['monitor', 2], ['bosu', 0.8]] }),
    Object.freeze({ gap: [1.45, 2.4], rise: [0.28, 0.76], types: [['plyo', 4], ['tire', 3], ['beam', 3], ['sandbag', 2.5], ['tramp', 1], ['rope', 1.5], ['trx', 2.5], ['cable', 2]] }),
    Object.freeze({ gap: [1.45, 2.35], rise: [0.28, 0.76], types: [['tatami', 4], ['stool', 3], ['belt', 2], ['bag', 2.5], ['reflex', 2], ['mitt', 1], ['timer', 2], ['wraps', 2]] }),
    Object.freeze({ gap: [1.45, 2.3], rise: [0.28, 0.74], types: [['medal', 3], ['kick', 3], ['lounger', 2.5], ['scale', 2], ['float', 1], ['hurdle', 2], ['pbar', 2.5], ['neon', 1.5]] }),
  ]),

  // ---------------------------------------------------------------- mechanics
  TOWEL: 0.42,                // run speed on a wet towel (share of the normal)
  // a treadmill's belt carries you back the way you came (m/s)
  BELT: 1.7,
  PENDULUM: Object.freeze({ LEN: [8, 11], DEG: 13, PERIOD: [4.6, 5.6] }),
  ROWER: Object.freeze({ LEN: [4, 6.5], PERIOD: [6.5, 8.5] }),
  DRAFT: Object.freeze({ R: 1.75 }),          // the air from a vent that carries you up to the next hall
  // fans blowing across the route: drift speed in the air and on the ground (m/s)
  FAN: Object.freeze({ AIR: 2.4, GROUND: 1.1, LEN: 15, R: 3.4, EVERY: 14 }),
  CRUMBLE: Object.freeze({ DELAY: 0.65, BACK: 3.8 }),

  // ---------------------------------------------------------------- the look
  DRAW: Object.freeze({ low: 150, medium: 190, high: 240 }),
});

// the hall at a height
export function gymZoneAt(y) {
  const Z = GYM.ZONES;
  let z = 0;
  for (let i = 0; i < Z.length; i++) if (y >= Z[i].y0 - 0.01) z = i;
  return z;
}
// the roof (the top of the fight hall's ceiling)
export const ROOF_Y = GYM.ZONES[4].y0;

// Where the chains (or straps) of a swinging plate, board or bag hold it: four
// points just outside its rim, 45° either side of the way it swings, so none
// is on the way on or off it (that runs across the swing). From there they go
// straight up to the pivot. In the pan's own frame: [x, z] pairs.
export const HANG_OUT = 0.05;
// (c.hangA: the turn of the four chains, chosen by the level away from the
// jumps to the neighbours; 45° from the swing when there is none)
export function hangPoints(c) {
  const a0 = Math.atan2(c.wnz, c.wnx) + (c.hangA === undefined ? Math.PI / 4 : c.hangA), R = c.r + HANG_OUT, out = [];
  for (let k = 0; k < 4; k++) { const a = a0 + (k * Math.PI) / 2; out.push([Math.cos(a) * R, Math.sin(a) * R]); }
  return out;
}
