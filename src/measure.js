// Every map is measured by the way walked, not by the height reached: the HUD,
// the records and the progress bar count the metres along the path from
// platform to platform. The river, the city and the jungle lay their routes
// out with that distance already (stepOf, routeLen); the climbs (the tower,
// the sky road, the giant's house, the volcano) get it here, from their
// path: every platform of it, in order, gets the distance walked to it.
const MOVES = new Set(['mover', 'elevator']);

const top = (c) => (MOVES.has(c.kind) ? { x: c.ax, y: c.ay + c.hy, z: c.az } : { x: c.x, y: c.y + c.hy, z: c.z });
const end = (c) => (MOVES.has(c.kind) ? { x: c.bx, y: c.by + c.hy, z: c.bz } : top(c));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/**
 * Adds to a climb's level: `distOf` (collider id → metres walked to it),
 * `routeLen` (to the goal), `cp.dist` for every checkpoint, `e.R` for every
 * step of the path, and `distAtHeight(y)` for records and saves from before
 * (when the climbs counted the height).
 */
export function measureClimb(level) {
  const cols = level.colliders;
  const distOf = new Map();
  let R = 0, prev = null;
  for (const e of level.path) {
    for (const id of e.ids) {
      const c = cols[id];
      if (!c || distOf.has(id)) continue;
      const p = top(c);
      if (prev) R += dist(prev, p);
      distOf.set(id, R);
      if (MOVES.has(c.kind)) { const q = end(c); R += dist(p, q); prev = q; } else prev = p;
    }
    e.R = distOf.get(e.ids[0]) || 0;
  }
  level.distOf = distOf;
  level.routeLen = level.goal && distOf.has(level.goal.id) ? distOf.get(level.goal.id) : R;
  for (const cp of level.checkpoints) cp.dist = distOf.has(cp.id) ? distOf.get(cp.id) : 0;
  // a height (an old record, an old save) as the distance walked to it: the
  // first platform of the path that high
  const tops = [];
  for (const e of level.path) for (const id of e.ids) if (cols[id] && distOf.has(id)) tops.push([top(cols[id]).y, distOf.get(id)]);
  level.distAtHeight = (y) => {
    if (!(y > 0)) return 0;
    for (const [h, d] of tops) if (h >= y - 0.5) return d;
    return level.routeLen;
  };
  return level;
}
