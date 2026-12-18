// Boughs, roots and branches that keep out of the platforms: whatever a tree
// reaches out with (to hold a platform, a rope or a cable) must not go
// through another platform, nor through the room a climber stands in over it.
//
// pathChecker(colliders) -> clear(a, b, r, own): is the tube from a to b
// (radius r) clear of every platform but `own` (a collider's id)?

export function pathChecker(cols, { head = 2.0, G = 12 } = {}) {
  const grid = new Map(), key = (i, j) => i * 100003 + j;
  for (const c of cols) {
    if (!c.render || c.kind === 'ground' || c.kind === 'wall') continue;
    const b = c.bnd;
    const o = {
      id: c.id, x: b ? b.x : c.x, z: b ? b.z : c.z, r: b ? b.r : c.br,
      y0: b && b.y0 !== undefined ? b.y0 : c.y - c.hy, y1: (b && b.y1 !== undefined ? b.y1 : c.y + c.hy) + head,
    };
    if (!(o.r > 0)) continue;
    // in every cell it reaches (a tube is at most a metre thick)
    const p = o.r + 1;
    for (let i = Math.floor((o.x - p) / G); i <= Math.floor((o.x + p) / G); i++) {
      for (let j = Math.floor((o.z - p) / G); j <= Math.floor((o.z + p) / G); j++) {
        const k = key(i, j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(o);
      }
    }
  }
  return (a, b, r, own = -1) => {
    const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(L / 0.5));
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t;
      for (const o of grid.get(key(Math.floor(x / G), Math.floor(z / G))) || []) {
        if (o.id === own || y < o.y0 - r - 0.1 || y > o.y1 + r) continue;
        if (Math.hypot(o.x - x, o.z - z) < o.r + r + 0.15) return false;
      }
    }
    return true;
  };
}
