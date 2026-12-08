// What the camera may not go into on the river, as it is drawn: the land (the
// height field triangle by triangle, not the smooth function under it), the
// rock over the hollow behind the falls and the face at its back, the rock
// pillar, the trees standing in the water, the boulders on the banks and the
// mill house. The camera rig sweeps along its line of sight with it and stops
// short of the first of them, so it never looks out from inside a rock.
import { PLAN } from './course.js';

export class RiverCameraSolid {
  constructor(world) {
    const { level, terrain } = world;
    this.C = level.course;
    this.T = terrain;
    this.step = terrain.res0;
    this.cache = new Map();
    this.hint = -1;
    this.fhint = -1;
    const F = level.features.falls;
    this.falls = world.fallsRock ? { ...world.fallsRock, back: F.back, hollow: F.hollow, top: F.waterTop } : null;
    this.fallsC = this.C.toWorld(PLAN.FALL + 2, 0);
    const pl = level.features.pillar;
    // (the drawn rock bulges up to half a metre past the pillar's collider: the
    // camera's own margin of 0.4 m covers the rest, and a hero standing against
    // the rock is never inside this)
    this.pillar = { x: pl.x, z: pl.z, r2: (pl.r + 0.15) ** 2, top: pl.top + 0.3, bottom: pl.bottom - 3 };
    // round things in a coarse grid
    this.G = 10;
    this.grid = new Map();
    for (const t of level.trees) {
      // the trunk as drawn (a little thicker than its collider), and the great
      // tree's buttress roots low down at the water
      this.addRound(t.x, t.z, t.r + 0.06, t.y0 - 1, t.y1 + 1);
      if (t.kind === 'giant') this.addRound(t.x, t.z, t.r + 2.4, t.y0 - 1, t.y0 + 3.6);
    }
    for (const r of world.decoRocks || []) this.addRound(r.x, r.z, r.r * 1.3 + 0.2, r.bottom, r.top + 0.25);
    this.house = world.millHouse || null;
  }

  key(i, j) { return (i + 50000) * 100000 + (j + 50000); }
  addRound(x, z, r, y0, y1) {
    const G = this.G, o = { x, z, r2: r * r, y0, y1 };
    for (let i = Math.floor((x - r) / G); i <= Math.floor((x + r) / G); i++) {
      for (let j = Math.floor((z - r) / G); j <= Math.floor((z + r) / G); j++) {
        const k = this.key(i, j);
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(o);
      }
    }
  }

  // a vertex of the land mesh near the river (its finest grid)
  vh(i, j) {
    const k = this.key(i, j);
    let h = this.cache.get(k);
    if (h === undefined) {
      if (this.cache.size > 60000) this.cache.clear();
      h = this.T.height(i * this.step, j * this.step, this.hint);
      if (this.T.last.near) this.hint = this.T.last.hint;
      this.cache.set(k, h);
    }
    return h;
  }
  // the height of the land as drawn: the same split of each cell into two
  // triangles as Terrain.chunk makes
  meshH(x, z) {
    const st = this.step, fx = x / st, fz = z / st, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = this.vh(i, j), b = this.vh(i + 1, j), c = this.vh(i, j + 1), d = this.vh(i + 1, j + 1);
    if (Math.abs(a - d) < Math.abs(b - c)) return u >= v ? a + (b - a) * u + (d - b) * v : a + (c - a) * v + (d - c) * u;
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  // The lowest the camera may go at a point (pr: the point on the course):
  // above the water and the land. In the hollow behind the falls the water
  // below is the pool's, not the river's up on top of the rock.
  floorAt(x, z, pr) {
    const F = this.falls;
    const hollow = F && pr.s > PLAN.FALL - 1 && pr.s < F.back + 0.5 && Math.abs(pr.d) < F.hollow + 0.5;
    return Math.max(this.C.Wd(hollow ? PLAN.FALL : pr.s), this.meshH(x, z)) + 0.3;
  }

  solid(x, y, z, m = 0.3) {
    if (y < this.meshH(x, z) + m) return true;
    const P = this.pillar;
    let dx = x - P.x, dz = z - P.z;
    if (dx * dx + dz * dz < P.r2 && y < P.top && y > P.bottom) return true;
    const list = this.grid.get(this.key(Math.floor(x / this.G), Math.floor(z / this.G)));
    if (list) {
      for (const o of list) {
        dx = x - o.x; dz = z - o.z;
        if (dx * dx + dz * dz < o.r2 && y > o.y0 && y < o.y1) return true;
      }
    }
    const H = this.house;
    if (H && y > H.y0 && y < H.y1) {
      dx = x - H.x; dz = z - H.z;
      const lx = dx * H.cos - dz * H.sin, lz = dx * H.sin + dz * H.cos;
      if (Math.abs(lx) < H.hx + 0.3 && Math.abs(lz) < H.hz + 0.3) return true;
    }
    const F = this.falls;
    if (F) {
      dx = x - this.fallsC.x; dz = z - this.fallsC.z;
      if (dx * dx + dz * dz < 900) {
        const pr = this.C.project(x, z, this.fhint);
        this.fhint = pr.i;
        const a = Math.abs(pr.d);
        // the slab of rock the river pours over
        if (a < F.half && pr.s > F.s0 - 0.9 && pr.s < F.s1 && y > F.botAt(pr.s, pr.d) - 0.35 && y < F.topAt(pr.s, pr.d) + 0.25) return true;
        // behind the face at the back of the hollow
        if (a < F.hollow + 0.3 && pr.s > F.back + 0.1 && pr.s < F.s1 + 1 && y < F.top) return true;
      }
    }
    return false;
  }

  // free distance from (ox, oy, oz) along the unit vector (dx, dy, dz), up to maxT
  sweep(ox, oy, oz, dx, dy, dz, maxT) {
    let prev = 0, free = false;
    for (let t = 0.3; t <= maxT + 1e-6; t += 0.2) {
      if (this.solid(ox + dx * t, oy + dy * t, oz + dz * t)) {
        // (a solid the ray starts in does not count for its first half metre)
        if (!free && t < 0.8) { prev = t; continue; }
        if (!free) return prev;
        let a = prev, b = t;
        for (let k = 0; k < 4; k++) {
          const m = (a + b) / 2;
          if (this.solid(ox + dx * m, oy + dy * m, oz + dz * m)) b = m; else a = m;
        }
        return a;
      }
      prev = t;
      free = true;
    }
    return Infinity;
  }
}
