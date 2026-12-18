// THE VOLCANO: every number of the map in one place.
// The hero climbs a giant volcano from the jungle at its foot to the top of
// the lava dome in its crater: the way winds round the mountain on ledges
// that stick out of the cliff, through five zones about 200 m tall each, and
// at the rim it crosses into the crater, over the lake of lava.
// Heights are metres from the jungle floor (y = 0); the mountain stands on
// the origin.

export const VOLCANO = Object.freeze({
  // the layout's version: changing it makes old runs and ghosts of this map invalid
  VERSION: 2,   // 2: wider gaps between the steps
  SEED: 0x7a1c0de5,

  // ---------------------------------------------------------------- the zones
  ZONES: Object.freeze([
    { key: 'v1', y0: 0 },     // the jungle at the foot (waterfalls, an old temple)
    { key: 'v2', y0: 200 },   // the lava fields (pools of lava that rise and fall)
    { key: 'v3', y0: 400 },   // the obsidian cliffs (geysers, falls of lava)
    { key: 'v4', y0: 600 },   // the ash cloud (lava bombs, hot gas)
    { key: 'v5', y0: 800 },   // the crater (over the lava lake, up the lava dome)
  ]),
  SUMMIT: 1000,
  CP_EVERY: 22,               // a flag about every 22 m (as on the tower)

  // ---------------------------------------------------------------- the mountain
  // the outer slope: radius R(y) = TOP_R + (BASE_R - TOP_R) * (1 - y / RIM) ^ P
  CONE: Object.freeze({ BASE_R: 170, TOP_R: 62, RIM: 800, P: 1.5 }),
  // the crater: its wall comes down from the rim to the lake of lava
  CRATER: Object.freeze({ RIM_R: 54, LAKE_R: 44, LAKE_Y: 742 }),
  // the lava dome in the middle of the crater, up to the top
  DOME: Object.freeze({ R0: 15, R1: 7.5, TOP: 994 }),

  // ---------------------------------------------------------------- the route
  // how far out from the slope the way runs (centres of the ledges), breathing with the height
  OUT: Object.freeze({ D: 9, WAVE: 4.5 }),
  // in the crater: a loop round the dome
  RING: Object.freeze({ S: 27, WAVE: 6 }),
  // per zone: gap between edges (m), rise per step (m), platform types (weights)
  ZONE_SET: Object.freeze([
    Object.freeze({ gap: [1.45, 2.4], rise: [0.3, 0.82], types: [['mossy', 4], ['ruin', 3], ['branch', 3], ['stump', 2], ['wetstone', 2], ['vine', 2.5], ['flower', 1.2], ['idol', 1.5], ['slab', 2]] }),
    Object.freeze({ gap: [1.45, 2.4], rise: [0.3, 0.8], types: [['basalt', 5], ['crust', 3], ['scoria', 3], ['slab', 1.5], ['hexcol', 1.5], ['chain', 1]] }),
    Object.freeze({ gap: [1.45, 2.4], rise: [0.28, 0.76], types: [['obsidian', 4], ['shard', 3], ['hexcol', 3], ['basalt', 2], ['spinner', 2], ['crust', 1.5]] }),
    Object.freeze({ gap: [1.45, 2.35], rise: [0.28, 0.76], types: [['ashrock', 4], ['pumice', 3], ['crust', 2.5], ['scoria', 2], ['chain', 2], ['hexcol', 1]] }),
    Object.freeze({ gap: [1.45, 2.3], rise: [0.28, 0.74], types: [['dome', 3], ['float', 3.5], ['obsidian', 2], ['chain', 2], ['spinner', 2], ['crust', 1.5]] }),
  ]),

  // ---------------------------------------------------------------- mechanics
  // pools of lava on the ledges: the lava rises and falls (a tide); low stones
  // go under at high tide, loose columns sink when you stand on them
  POOL: Object.freeze({ R: [8.5, 11], AMP: [0.75, 1.0], PERIOD: [7, 9.5], EVERY: 38, SAFE: 0.4 }),
  SINK: Object.freeze({ DELAY: 0.55, V: 0.5, BACK: 3.2 }),
  RAFT: Object.freeze({ PERIOD: [9, 11] }),
  // geysers: steam that carries you up while it blows (ON of every PERIOD seconds)
  GEYSER: Object.freeze({ R: 1.7, RISE: [6.5, 7.8], PERIOD: [6.5, 7.5], ON: 3.4, WARN: 1.3, EVERY: 30 }),
  // falls of lava across the way between two ledges: they stop for a while (OFF)
  LAVAFALL: Object.freeze({ HALF: 2.6, THICK: 0.55, PERIOD: [6, 7], OFF: 3.2, EVERY: 22 }),
  // lava bombs from the crater: a glowing ring warns WARN seconds before one lands
  BOMB: Object.freeze({ R: 2.4, WARN: 1.8, PERIOD: [7, 10], KNOCK: 8.5, UP: 7.5, EVERY: 9 }),
  // vents of hot gas beside the way (they blow you sideways, like the house's fans)
  GAS: Object.freeze({ AIR: 2.4, GROUND: 1.1, LEN: 15, R: 3.4, EVERY: 16 }),
  // lava fountains in the crater: they spout up beside the way (hot to touch)
  FOUNTAIN: Object.freeze({ R: 1.6, PERIOD: [8, 10], ON: 2.2, WARN: 1.4, EVERY: 8 }),
  CRUMBLE: Object.freeze({ DELAY: 0.6, BACK: 3.8 }),
  PENDULUM: Object.freeze({ LEN: [8, 11], DEG: 13, PERIOD: [4.6, 5.6] }),
  // the crater's heat: one long ride up from low over the lake to the dome
  HEAT: Object.freeze({ R: 2.2 }),
  // fire crystals hidden beside the way (kept for good once found)
  CRYSTALS: 12, CRYSTAL_R: 1.3,

  // ---------------------------------------------------------------- the look
  DRAW: Object.freeze({ low: 160, medium: 210, high: 260 }),
});

const C = VOLCANO.CONE, K = VOLCANO.CRATER;
// the outer slope's radius at a height (above the rim: none)
export function coneR(y) {
  if (y >= C.RIM) return 0;
  const u = 1 - Math.max(0, y) / C.RIM;
  return C.TOP_R + (C.BASE_R - C.TOP_R) * Math.pow(u, C.P);
}
// the crater's inner wall at a height (0: solid rock all through)
export function craterR(y) {
  if (y < K.LAKE_Y - 30) return 0;
  if (y < K.LAKE_Y) return K.LAKE_R * Math.sqrt(Math.max(0, (y - (K.LAKE_Y - 30)) / 30));
  return K.LAKE_R + (K.RIM_R - K.LAKE_R) * Math.min(1, (y - K.LAKE_Y) / (C.RIM - K.LAKE_Y));
}
// the dome's radius at a height
export function domeR(y) {
  const D = VOLCANO.DOME;
  if (y > D.TOP) return 0;
  const k = Math.max(0, Math.min(1, (y - K.LAKE_Y) / (D.TOP - K.LAKE_Y)));
  return D.R0 + (D.R1 - D.R0) * Math.pow(k, 0.8);
}

// the zone at a height
export function volcanoZoneAt(y) {
  const Z = VOLCANO.ZONES;
  let z = 0;
  for (let i = 0; i < Z.length; i++) if (y >= Z[i].y0 - 0.01) z = i;
  return z;
}

// a pool's lava at time T (the tide)
export function poolLevel(p, T) {
  return p.y0 + p.amp * (0.5 - 0.5 * Math.cos((Math.PI * 2 * T) / p.period + p.phase));
}
// a timed thing (geyser, fall, fountain): seconds into its cycle
export const cycle = (o, T) => ((((T + o.phase) % o.period) + o.period) % o.period);
