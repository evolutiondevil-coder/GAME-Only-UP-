// THE GIANT'S HOUSE: the furniture of the five rooms. Each piece is a box or
// an upright cylinder; the solid ones are colliders too (you can land on a
// cupboard), the rest is only drawn. The route keeps to the middle of each
// room: the furniture stands in the band along the walls (|x| or |z| > 56)
// and a few things hang or stand in the very middle (|x|, |z| < 18).
//
// An item: { zone, mat, shape: 'box' | 'cyl', x, y, z (centre), hx, hy, hz | r,
//            solid, part (how the world draws it, if not as a plain shape) }
import { HOUSE } from './houseConfig.js';
import { mulberry32 } from '../rng.js';

const H = HOUSE.HALF;

export function furnish() {
  const items = [], windows = [], pictures = [];
  const rnd = mulberry32(0xf0e2026);
  // a box from its bounds: x0..x1, y0..y1 (bottom, top), z0..z1
  const B = (zone, mat, x0, x1, y0, y1, z0, z1, o = {}) => {
    const it = { zone, mat, shape: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hy: (y1 - y0) / 2, hz: (z1 - z0) / 2, solid: true, ...o };
    items.push(it);
    return it;
  };
  // an upright cylinder
  const C = (zone, mat, x, z, y0, y1, r, o = {}) => {
    const it = { zone, mat, shape: 'cyl', x, y: (y0 + y1) / 2, z, r, hy: (y1 - y0) / 2, solid: true, ...o };
    items.push(it);
    return it;
  };
  const Z = HOUSE.ZONES.map((z) => z.y0);

  // ------------------------------------------------------------ the kitchen
  {
    const F = Z[0];
    // lower cupboards and the worktop along the north wall, the sink in it
    B(0, 'cream', -78, 40, F, F + 86, -80, -58, { part: 'cupboards' });
    B(0, 'counter', -79, 42, F + 86, F + 90, -80, -56);
    B(0, 'steel', -6, 16, F + 90, F + 90.4, -76, -62, { solid: false, part: 'sink' });
    C(0, 'steel', 5, -77, F + 90, F + 116, 1.4, { part: 'tap' });
    // the wall cupboards either side of the window
    B(0, 'cream', -78, -14, F + 128, F + 190, -80, -66, { part: 'cupboards' });
    B(0, 'cream', 22, 42, F + 128, F + 190, -80, -66, { part: 'cupboards' });
    windows.push({ zone: 0, wall: 'n', a0: -10, a1: 20, y0: F + 100, y1: F + 172 });
    // the fridge in the corner
    B(0, 'white', 44, 78, F, F + 188, -80, -56, { part: 'fridge' });
    // the cooker on the west wall, the hood above it
    B(0, 'cream', -80, -58, F, F + 86, -50, -12, { part: 'oven' });
    B(0, 'black', -80, -57, F + 86, F + 89, -50, -12, { part: 'hob' });
    B(0, 'steel', -80, -62, F + 150, F + 196, -46, -16);
    // open shelves with jars on the east wall
    B(0, 'wood', 62, 80, F, F + 182, -33, -30);
    B(0, 'wood', 62, 80, F, F + 182, 30, 33);
    for (const y of [40, 80, 120, 160]) {
      B(0, 'wood', 62, 80, F + y, F + y + 3, -33, 33);
      for (let z = -24; z <= 24; z += 12 + rnd() * 2) {
        const r = 3 + rnd() * 1.5, h = 9 + rnd() * 10;
        C(0, 'glass', 71, z, F + y + 3, F + y + 3 + h, r, { solid: false, part: 'jar', tint: rnd() });
      }
    }
    // the bin, a broom against the wall
    C(0, 'steel', -55, 66, F, F + 44, 10);
    B(0, 'woodLight', -70, -68, F, F + 150, 74, 76, { solid: false, part: 'broom' });
    windows.push({ zone: 0, wall: 's', a0: -22, a1: 22, y0: F, y1: F + 150, door: true });
    // the table in the middle, a fruit bowl on it, the lamp over it
    B(0, 'wood', -17, 17, F + 72, F + 76, -11, 11);
    for (const [x, z] of [[-14, -8], [14, -8], [-14, 8], [14, 8]]) C(0, 'wood', x, z, F, F + 72, 1.6);
    C(0, 'white', 3, -2, F + 76, F + 81, 6, { part: 'bowl' });
    C(0, 'black', 0, 0, F + 150, Z[1] - HOUSE.SLAB, 0.35, { solid: false });
    C(0, 'shade', 0, 0, F + 140, F + 150, 9, { part: 'shade' });
    pictures.push({ zone: 0, wall: 'e', a: -55, y: F + 120, w: 18, h: 24, kind: 'calendar' });
    pictures.push({ zone: 0, wall: 's', a: 48, y: F + 150, w: 14, h: 14, kind: 'clock' });
  }

  // ------------------------------------------------------------ the living room
  {
    const F = Z[1];
    // the sofa along the south wall
    B(1, 'sofa', -50, 30, F, F + 36, 58, 80);
    B(1, 'sofa', -50, 30, F + 36, F + 82, 71, 80);
    B(1, 'sofa', -58, -50, F, F + 54, 58, 80);
    B(1, 'sofa', 30, 38, F, F + 54, 58, 80);
    for (let i = 0; i < 3; i++) B(1, 'cushion', -48 + i * 26, -26 + i * 26, F + 36, F + 43, 60, 71, { solid: false, part: 'cushion' });
    // the bookcase on the west wall, full of books
    B(1, 'woodDark', -80, -62, F, F + 190, -53, -50);
    B(1, 'woodDark', -80, -62, F, F + 190, 30, 33);
    const shelves = [0, 38, 76, 114, 152, 187];
    for (const y of shelves) B(1, 'woodDark', -80, -62, F + y, F + y + 3, -53, 33);
    for (let s = 0; s + 1 < shelves.length; s++) {
      let z = -49;
      while (z < 28) {
        const w = 2 + rnd() * 2.6, h = 18 + rnd() * 14, d = 13 + rnd() * 3;
        if (z + w > 29) break;
        if (rnd() < 0.08) { z += w; continue; }        // a gap
        B(1, 'book', -79, -79 + d, F + shelves[s] + 3, F + shelves[s] + 3 + Math.min(h, 33), z, z + w, { solid: false, part: 'book', tint: rnd() });
        z += w + 0.15;
      }
    }
    // the television on its cabinet
    B(1, 'woodDark', -30, 30, F, F + 40, -80, -62);
    B(1, 'black', -4, 4, F + 40, F + 46, -75, -70);
    B(1, 'black', -28, 28, F + 46, F + 82, -74, -71, { part: 'tv' });
    // the sideboard with the record player
    B(1, 'wood', 62, 80, F, F + 44, -40, 4);
    B(1, 'woodLight', 64, 78, F + 44, F + 48, -30, -16, { solid: false });
    C(1, 'black', 71, -23, F + 48, F + 49, 5.5, { solid: false, part: 'record' });
    // the grandfather clock in the corner
    B(1, 'woodDark', 62, 78, F, F + 180, -78, -62, { part: 'gclock' });
    // the standard lamp
    C(1, 'brass', -69, 68, F, F + 2, 6);
    C(1, 'brass', -69, 68, F + 2, F + 146, 0.7);
    C(1, 'shade', -69, 68, F + 146, F + 168, 10, { part: 'shade' });
    // the window and its curtains
    windows.push({ zone: 1, wall: 'e', a0: 8, a1: 52, y0: F + 60, y1: F + 160 });
    B(1, 'curtain', 74, 79, F + 14, F + 191, 0, 8);   // (the top inside the rod: no flat face on its top)
    B(1, 'curtain', 74, 79, F + 14, F + 191, 52, 60);
    B(1, 'brass', 76, 78, F + 190, F + 192, -2, 62, { solid: false });
    // the coffee table and the rug
    B(1, 'woodLight', -14, 14, F + 36, F + 40, -9, 9);
    for (const [x, z] of [[-11, -6], [11, -6], [-11, 6], [11, 6]]) C(1, 'woodLight', x, z, F, F + 36, 1.2);
    C(1, 'blue', 4, 2, F + 40, F + 52, 2.5, { part: 'vase' });
    B(1, 'rug', -36, 36, F, F + 0.3, -26, 26, { solid: false });
    // the chandelier
    C(1, 'brass', 0, 0, F + 166, Z[2] - HOUSE.SLAB, 0.3, { solid: false });
    C(1, 'brass', 0, 0, F + 154, F + 166, 9.5, { part: 'chandelier' });
    pictures.push({ zone: 1, wall: 'n', a: -55, y: F + 120, w: 26, h: 20, kind: 'landscape' });
    pictures.push({ zone: 1, wall: 'n', a: 52, y: F + 130, w: 18, h: 24, kind: 'portrait' });
    pictures.push({ zone: 1, wall: 's', a: -8, y: F + 130, w: 34, h: 22, kind: 'sea' });
  }

  // ------------------------------------------------------------ the children's room
  {
    const F = Z[2];
    // the bed along the west wall
    B(2, 'woodLight', -80, -58, F, F + 18, -40, 40);
    B(2, 'white', -79, -59, F + 18, F + 28, -39, 39);
    B(2, 'blanket', -79.5, -58.5, F + 28, F + 31, -39.5, 20);
    B(2, 'white', -77, -61, F + 28, F + 34, 24, 36, { part: 'pillow' });
    B(2, 'woodLight', -80, -58, F, F + 70, 38, 42);
    // the wardrobe
    B(2, 'paintBlue', -79, -58, F, F + 182, -79, -52, { part: 'wardrobe' });
    // the toy chest
    B(2, 'red', -20, 20, F, F + 28, -80, -62);
    B(2, 'yellow', -21, 21, F + 28, F + 31, -81, -61);
    // shelves with toys on the east wall
    for (const y of [60, 100, 140]) {
      B(2, 'white', 66, 80, F + y, F + y + 2.5, -30, 30);
      for (let z = -25; z < 26; z += 9 + rnd() * 4) {
        const k = rnd();
        if (k < 0.4) B(2, 'toy', 68, 76, F + y + 2.5, F + y + 2.5 + 4 + rnd() * 6, z - 3, z + 3, { solid: false, part: 'toybox', tint: rnd() });
        else if (k < 0.75) C(2, 'toy', 72, z, F + y + 2.5, F + y + 2.5 + 7, 3.2, { solid: false, part: 'toyball', tint: rnd() });
        else C(2, 'toy', 72, z, F + y + 2.5, F + y + 2.5 + 10, 3, { solid: false, part: 'toycone', tint: rnd() });
      }
    }
    // the teddy bear in the corner
    C(2, 'teddy', 64, 64, F, F + 34, 12, { part: 'teddy' });
    C(2, 'teddy', 64, 64, F + 34, F + 54, 8.5, { part: 'teddyHead' });
    // the desk and its lamp
    B(2, 'white', -50, -10, F + 48, F + 51, 60, 80);
    B(2, 'white', -50, -47, F, F + 48, 60, 80);
    B(2, 'white', -13, -10, F, F + 48, 60, 80);
    C(2, 'yellow', -20, 72, F + 51, F + 53, 4, { solid: false, part: 'desklamp' });
    // a beach ball on the floor, the round rug, the mobile over the middle
    C(2, 'toy', 30, 68, F, F + 20, 10, { part: 'beachball' });
    C(2, 'rugK', 0, 0, F, F + 0.3, 30, { solid: false });
    C(2, 'white', 0, 0, F + 140, Z[3] - HOUSE.SLAB, 13, { solid: false, part: 'mobile' });
    windows.push({ zone: 2, wall: 'n', a0: 28, a1: 60, y0: F + 70, y1: F + 160 });
    pictures.push({ zone: 2, wall: 's', a: 30, y: F + 120, w: 22, h: 30, kind: 'rocket' });
    pictures.push({ zone: 2, wall: 'e', a: 52, y: F + 110, w: 20, h: 20, kind: 'drawing' });
  }

  // ------------------------------------------------------------ the attic
  {
    const F = Z[3];
    // cardboard boxes under the low roof
    B(3, 'cardboard', -70, -40, F, F + 30, -80, -58, { part: 'carton' });
    B(3, 'cardboard', -66, -44, F + 30, F + 55, -78, -60, { part: 'carton' });
    B(3, 'cardboard', -30, 0, F, F + 40, -80, -60, { part: 'carton' });
    B(3, 'cardboard', 20, 50, F, F + 25, -80, -58, { part: 'carton' });
    B(3, 'cardboard', 54, 76, F, F + 34, 58, 80, { part: 'carton' });
    // an old trunk, an armchair under a sheet
    B(3, 'woodDark', -40, -10, F, F + 22, 60, 78, { part: 'chest' });
    B(3, 'sheet', 14, 44, F, F + 40, 58, 80, { part: 'sheet' });
    // a mirror against the west gable
    B(3, 'woodDark', -80, -77, F + 10, F + 80, -20, 20, { part: 'mirror' });
    // the bulb under the ridge
    C(3, 'black', 0, 0, F + 140, HOUSE.RIDGE, 0.25, { solid: false });
    C(3, 'bulb', 0, 0, F + 136, F + 140, 1.6, { solid: false, part: 'bulb' });
    windows.push({ zone: 3, wall: 'e', a0: -12, a1: 12, y0: F + 108, y1: F + 132, round: true });
    windows.push({ zone: 3, wall: 'w', a0: -12, a1: 12, y0: F + 108, y1: F + 132, round: true });
  }

  // ------------------------------------------------------------ the chimney (it goes up through the attic)
  {
    const K = HOUSE.CHIMNEY;
    B(4, 'brick', K.X - K.HALF, K.X + K.HALF, Z[3], K.TOP, K.Z - K.HALF, K.Z + K.HALF, { kind: 'chimney', part: 'chimney' });
    B(4, 'stone', K.X - K.HALF - 1, K.X + K.HALF + 1, K.TOP, K.TOP + 2, K.Z - K.HALF - 1, K.Z + K.HALF + 1, { kind: 'chimney' });
  }

  for (const it of items) it.cyl = it.shape === 'cyl';
  return { items, windows, pictures };
}
