// THE GIANT'S HOUSE: every number of the map in one place.
// A tiny hero climbs a giant's house from the kitchen floor to the top of the
// chimney: five rooms stacked one above the other, each about 200 m tall.
// Heights are metres from the kitchen floor (y = 0).

export const HOUSE = Object.freeze({
  // the layout's version: changing it makes old runs and ghosts of this map invalid
  VERSION: 2,   // 2: wider gaps between the steps
  SEED: 0x40ae2026,

  // ---------------------------------------------------------------- the rooms
  // y0: the floor of the room (each starts at a flag beside the vent you came up through)
  ZONES: Object.freeze([
    { key: 'h1', y0: 0 },     // the kitchen
    { key: 'h2', y0: 200 },   // the living room
    { key: 'h3', y0: 400 },   // the children's room
    { key: 'h4', y0: 600 },   // the attic
    { key: 'h5', y0: 780 },   // the roof and the chimney
  ]),
  SUMMIT: 1000,
  CP_EVERY: 22,               // a flag about every 22 m (as on the tower)
  HALF: 80,                   // a room's inner half width: walls at x, z = ±HALF
  WALL: 4,                    // wall thickness
  SLAB: 4,                    // the floor between two rooms
  // the attic's roof: walls up to KNEE, then a gable roof (ridge along x) up to RIDGE
  KNEE: 690, RIDGE: 790, ROOF_T: 2.2,
  // the chimney on the ridge, and the antenna mast on top of it
  CHIMNEY: Object.freeze({ X: 60, Z: 0, HALF: 7, TOP: 935, MAST_R: 0.45 }),

  // ---------------------------------------------------------------- the route
  // a loop round each room, between the furniture by the walls and the middle;
  // its size "breathes" with the height (superellipse: rounded square)
  LOOP: Object.freeze({ S: 40, WAVE: 8, P: 4 }),
  ROOF_LOOP: Object.freeze({ S: 16, WAVE: 3, MAST_S: 9 }),
  // per room: gap between edges (m), rise per step (m), platform types (weights)
  ROOMS: Object.freeze([
    Object.freeze({ gap: [1.45, 2.4], rise: [0.3, 0.82], types: [['cap', 4], ['sugar', 3], ['spoon', 3], ['matchbox', 2], ['cookie', 2.5], ['honey', 2], ['toast', 2], ['sponge', 1], ['plate', 1.5]] }),
    Object.freeze({ gap: [1.45, 2.4], rise: [0.3, 0.8], types: [['book', 4], ['coin', 2], ['domino', 2.5], ['record', 2.5], ['pendulum', 2.5], ['hand', 2], ['cushion', 1], ['lamp', 1.5]] }),
    Object.freeze({ gap: [1.45, 2.4], rise: [0.28, 0.76], types: [['block', 4], ['lego', 3], ['crayon', 3], ['top', 2.5], ['train', 3], ['trampoline', 1], ['star', 2], ['honey', 0.6]] }),
    Object.freeze({ gap: [1.45, 2.35], rise: [0.28, 0.76], types: [['trunk', 2], ['carton', 3], ['spool', 2.5], ['thimble', 1.5], ['bucket', 2], ['coil', 1], ['lantern', 2.5], ['book', 1.5]] }),
    Object.freeze({ gap: [1.45, 2.3], rise: [0.28, 0.74], types: [['tile', 3], ['leaf', 3], ['feather', 3], ['dry', 2.5], ['vane', 2], ['ball', 1], ['feeder', 1.5]] }),
  ]),

  // ---------------------------------------------------------------- mechanics
  HONEY: 0.42,                // run speed on honey (share of the normal)
  PENDULUM: Object.freeze({ LEN: [8, 11], DEG: 13, PERIOD: [4.6, 5.6] }),
  TRAIN: Object.freeze({ LEN: [4, 6.5], PERIOD: [6.5, 8.5] }),
  DRAFT: Object.freeze({ R: 1.75 }),          // the warm air that carries you up to the next room
  // fans blowing across the route: drift speed in the air and on the ground (m/s)
  FAN: Object.freeze({ AIR: 2.4, GROUND: 1.1, LEN: 15, R: 3.4, EVERY: 14 }),
  CRUMBLE: Object.freeze({ DELAY: 0.65, BACK: 3.8 }),

  // ---------------------------------------------------------------- the look
  DRAW: Object.freeze({ low: 150, medium: 190, high: 240 }),
});

// the room at a height
export function houseZoneAt(y) {
  const Z = HOUSE.ZONES;
  let z = 0;
  for (let i = 0; i < Z.length; i++) if (y >= Z[i].y0 - 0.01) z = i;
  return z;
}

// the underside of the roof inside the attic, and its top outside, at a distance |z| from the ridge
export const roofIn = (az) => HOUSE.RIDGE - Math.max(0, az) * (HOUSE.RIDGE - HOUSE.KNEE) / HOUSE.HALF;
export const roofOut = (az) => roofIn(az) + HOUSE.ROOF_T;
