// FROM THE SEA TO THE SUMMIT: one whole land in one map, an island like a
// model of the water's round: the sea, the beach, a river that winds through
// meadows and a forest, a gorge of waterfalls, the high mountain, the clouds
// beside it and the snow up to the very top. The way is the way of the water,
// backwards: from the sea to the spring on the summit. More than ten
// kilometres, folded over the slopes of one mountain: the summit is in sight
// from the first step, and from the top you see all the way you came.
//
// "s" is the distance along the centre line of the way, "d" the signed
// distance to the side of it (as on the river, the jungle and the town).
import { JUNGLE } from '../jungle/jungleConfig.js';

export const PEAK = Object.freeze({
  SEED: 0x5ea70b,
  VERSION: 1,
  CP_EVERY: 62,           // a flag about this often along the way
  CP_KEEP: 95,            // ...and one is kept only this far from the last
  WATER: 0,               // the sea
  SWING: JUNGLE.SWING,
  ZIP: JUNGLE.ZIP,
  // a parasol, a mushroom, a beach ball, a snow cushion throw you up
  LEAF_V: JUNGLE.LEAF_V,
  CRUMBLE: Object.freeze({ DELAY: 0.8, BACK: 3.0 }),
  // a soft cloud gives way slowly under you, then comes up again
  SINK: Object.freeze({ DELAY: 0.9, V: 0.55, BACK: 2.6 }),
  // columns of rising vapour (over the falls, under the clouds)
  VAPOUR: Object.freeze({ R: 1.9 }),
  // the waves come over the low stones of the beach now and then
  TIDE: Object.freeze({ PERIOD: [7, 9], UNDER: 1.5, WARN: 1.4, DEPTH: 0.9 }),
  IDOLS: 40,              // drops of water to find: the spring's own
  IDOL_R: 1.3,
  COMBO: JUNGLE.COMBO,
  // how far the steps of the way are drawn (the land itself is seen whole)
  DRAW: Object.freeze({ low: 120, medium: 160, high: 210 }),
});

// The way over the island: x (east), z (south), the level of the water there
// (the sea, then the river's; in the clouds the top of the mist; in the snow
// the floor of the way). `z` marks where a zone starts.
//   sea → beach (east along the shore) → the meadows' river (west) → the
//   forest (east) → the gorge (west) → the high mountain (east) → the clouds
//   (out in the air, round the mountain) → the snow (a spiral up to the top)
export const SC = 0.9;
export const POINTS = Object.freeze([
  [60, 1225, 0, 0], [20, 1090, 0], [-120, 985, 0], [-330, 945, 0], [-560, 950, 0], [-740, 860, 0], [-790, 715, 0],
  [-690, 612, 0, 1], [-450, 588, 0], [-200, 622, 0], [60, 584, 0], [320, 612, 0], [560, 578, 0], [715, 520, 0.2],
  [770, 420, 2, 2], [660, 335, 5], [420, 352, 11], [150, 318, 17], [-120, 362, 23], [-380, 320, 30], [-600, 345, 37],
  [-725, 262, 43, 3], [-640, 150, 50], [-400, 172, 62], [-130, 130, 75], [130, 172, 88], [400, 122, 101], [610, 145, 112],
  [715, 60, 121, 4], [620, -50, 132], [380, -30, 156], [120, -72, 182], [-150, -30, 208], [-400, -80, 233],
  [-540, -142, 249, 5], [-490, -250, 262], [-250, -226, 288], [0, -262, 314], [240, -232, 340], [430, -290, 364],
  [550, -420, 386, 6], [535, -640, 412], [390, -825, 438], [140, -895, 464], [-115, -850, 492], [-290, -715, 520],
  [-315, -575, 540, 7], [-240, -470, 558], [-80, -400, 580], [120, -385, 602], [285, -450, 624], [335, -590, 646], [262, -712, 667],
  [110, -745, 686], [-25, -690, 704], [-55, -585, 719], [15, -505, 733], [115, -500, 746], [165, -560, 757], [118, -610, 768],
]);
