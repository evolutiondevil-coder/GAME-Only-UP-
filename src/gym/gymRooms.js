// THE TITAN'S GYM: the giant machines of the five halls. Each is a box or an
// upright cylinder for the route (you can land on a bench the size of a
// house); how it is drawn is its `part` (gymShell.js, mostly modelled pieces
// made big). The route keeps to the middle of each hall: the machines stand
// in the band along the walls (|x| or |z| > 56) and one big thing stands in
// the very middle (|x|, |z| < 20).
//
// An item: { zone, mat, shape: 'box' | 'cyl', x, y, z (centre), hx, hy, hz | r,
//            solid, part, yaw (how the drawing turns; the box stays square) }
import { GYM } from './gymConfig.js';

export function furnish() {
  const items = [], windows = [], pictures = [];
  // a box from its bounds: x0..x1, y0..y1 (bottom, top), z0..z1
  const Bx = (zone, part, x0, x1, y0, y1, z0, z1, o = {}) => {
    const it = { zone, part, shape: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hy: (y1 - y0) / 2, hz: (z1 - z0) / 2, solid: true, ...o };
    items.push(it);
    return it;
  };
  // an upright cylinder
  const Cy = (zone, part, x, z, y0, y1, r, o = {}) => {
    const it = { zone, part, shape: 'cyl', x, y: (y0 + y1) / 2, z, r, hy: (y1 - y0) / 2, solid: true, ...o };
    items.push(it);
    return it;
  };
  const Z = GYM.ZONES.map((z) => z.y0);
  const ceil = (zi) => (zi < 4 ? Z[zi + 1] - GYM.SLAB : Z[4] + 200);
  const win = (zone, wall, a0, a1, y0, y1) => windows.push({ zone, wall, a0, a1, y0, y1 });
  // a poster on a wall: u along it, y its middle, w and h its size, kind what it shows
  const poster = (zone, wall, u, y, w, h, kind) => pictures.push({ zone, wall, u, y, w, h, kind });

  // ------------------------------------------------------------ 1. the free weights
  {
    const F = Z[0];
    // a dumbbell rack along the north wall, two shelves of dumbbells, the mirror over it
    Bx(0, 'rack', -66, 40, F, F + 46, -80, -60, { yaw: 0 });
    // the power rack in the east, a barbell racked in it
    Bx(0, 'powerRack', 58, 80, F, F + 150, -36, 36, { solid: false });
    for (const [x, z] of [[60, -34], [78, -34], [60, 34], [78, 34]]) Bx(0, 'none', x - 2, x + 2, F, F + 150, z - 2, z + 2);
    Bx(0, 'none', 58, 80, F + 96, F + 100, -50, 50, { solid: false });
    // a flat bench in the south-west, giant kettlebells beside it
    Bx(0, 'bigBench', -50, -6, F, F + 40, 58, 80);
    Cy(0, 'bigKettle', 22, 68, F, F + 34, 12);
    Cy(0, 'bigKettle', 46, 70, F, F + 26, 9.5);
    // plates on a tree in the west, two leaning on the wall
    Cy(0, 'plateTree', -68, -6, F, F + 92, 11);
    Bx(0, 'leanPlate', -80, -74, F, F + 62, 14, 48, { solid: false });
    // in the middle: a barbell on the floor, loaded (you can stand on its plates)
    Bx(0, 'bigBarbell', -16, 16, F, F + 16, -6, 6);
    win(0, 'e', -70, -40, F + 110, F + 170); win(0, 'e', 40, 70, F + 110, F + 170);
    win(0, 's', 10, 70, F + 80, F + 160);
    poster(0, 'w', -50, F + 120, 40, 54, 'lift'); poster(0, 'w', 52, F + 120, 40, 54, 'titan');
  }
  // ------------------------------------------------------------ 2. the cardio hall
  {
    const F = Z[1];
    // three treadmills along the north wall, facing the wall (the big screens over them)
    for (const x of [-48, -6, 36]) Bx(1, 'bigTread', x - 15, x + 15, F, F + 18, -80, -58);
    // spinning bikes along the east wall
    for (const z of [-40, 0, 40]) Bx(1, 'bigBike', 58, 80, F, F + 52, z - 9, z + 9);
    // a rowing machine in the west
    Bx(1, 'bigRower', -80, -58, F, F + 14, -60, 20);
    // a water cooler and a stack of towels in the south
    Cy(1, 'cooler', -60, 68, F, F + 70, 10);
    Bx(1, 'towels', 20, 56, F, F + 24, 60, 80);
    // in the middle: a fitness ball
    Cy(1, 'bigBall', 0, 0, F, F + 34, 17);
    win(1, 's', -40, 10, F + 50, F + 160); win(1, 'w', 30, 70, F + 60, F + 150); win(1, 'e', 52, 72, F + 70, F + 150);
    poster(1, 'n', -48, F + 110, 34, 22, 'screen'); poster(1, 'n', -6, F + 110, 34, 22, 'screen'); poster(1, 'n', 36, F + 110, 34, 22, 'screen');
    poster(1, 'w', -40, F + 100, 36, 50, 'run');
  }
  // ------------------------------------------------------------ 3. the CrossFit box
  {
    const F = Z[2];
    // the pull-up rig along the north wall (its posts stand; the bars are drawn)
    Bx(2, 'rig', -70, 70, F, F + 120, -80, -62, { solid: false });
    for (let x = -70; x <= 70; x += 35) Bx(2, 'none', x - 2, x + 2, F, F + 120, -73, -69);
    // plyo boxes stacked in the east, a rack of kettlebells
    Bx(2, 'bigPlyo', 58, 80, F, F + 26, -30, -4);
    Bx(2, 'bigPlyo', 60, 78, F + 26, F + 46, -26, -8);
    Bx(2, 'kbRack', 58, 80, F, F + 20, 14, 60);
    // a tractor tyre leaning on the west wall, wall balls on the floor
    Bx(2, 'leanTire', -80, -64, F, F + 60, -40, 6, { solid: false });
    Cy(2, 'wallBall', -68, 40, F, F + 18, 9);
    Cy(2, 'wallBall', -50, 64, F, F + 14, 7);
    // climbing ropes hanging in the south
    for (const x of [-20, 10, 40]) Cy(2, 'climbRope', x, 70, F + 6, ceil(2), 1.6, { solid: false });
    // in the middle: a tractor tyre lying flat
    Cy(2, 'bigTire', 0, 0, F, F + 14, 17);
    win(2, 'e', 20, 70, F + 70, F + 150); win(2, 'w', 20, 64, F + 80, F + 160);
    poster(2, 's', -50, F + 120, 30, 30, 'target'); poster(2, 's', 64, F + 120, 26, 40, 'wod');
  }
  // ------------------------------------------------------------ 4. the fight hall
  {
    const F = Z[3];
    // in the middle: the ring (its posts and ropes are drawn)
    Bx(3, 'ring', -19, 19, F, F + 8, -19, 19);
    // heavy bags hanging along the north wall
    for (const x of [-60, -30, 0, 30, 60]) Cy(3, 'bigBag', x, -68, F + 40, F + 120, 7);
    // bleachers in the south: three steps
    Bx(3, 'bleach', -60, 60, F, F + 12, 56, 80);
    Bx(3, 'bleach', -60, 60, F + 12, F + 24, 64, 80);
    Bx(3, 'bleach', -60, 60, F + 24, F + 36, 72, 80);
    // lockers in the east, a speed bag platform in the west
    Bx(3, 'lockers', 62, 80, F, F + 90, -40, 40);
    Bx(3, 'speedBag', -80, -64, F + 70, F + 78, -26, 26);
    win(3, 'w', -70, -36, F + 60, F + 150); win(3, 'e', 48, 72, F + 100, F + 160);
    poster(3, 'w', 50, F + 120, 40, 54, 'fight'); poster(3, 'n', -50, F + 160, 70, 22, 'belt');
  }
  // ------------------------------------------------------------ 5. the roof
  {
    const F = Z[4];
    // air conditioners and a water tank by the parapet; the sign over the street
    Bx(4, 'ac', -78, -58, F, F + 9, -78, -62);
    Bx(4, 'ac', 58, 78, F, F + 9, 60, 76);
    Cy(4, 'tank', 66, -66, F, F + 16, 9);
    Bx(4, 'sign', -40, 40, F, F + 18, 76, 79, { solid: false });
  }
  return { items, windows, pictures };
}
