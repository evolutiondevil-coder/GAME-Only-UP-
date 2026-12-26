// What is round the hero. A map has 1000 to 2500 platforms and the physics runs
// 120 times a second, looking at each of them several times a step; only the
// few dozen near the hero can matter. Near keeps those in a list of its own
// (in the same order, so a step comes out exactly the same) and makes it anew
// when the hero has moved on. The moving ones far from the hero are advanced
// once a frame, not at each step, and out of sight a few of them a frame.
const DRIFT = 4;          // m the hero moves before the list is made again
const REACH = 20;         // m round the hero: the step, the grab, and the camera's arm (9.9 m) behind a target that lags a little
const SIGHT = 330;        // m: past this nothing is drawn

// where a platform can be at any time: a circle on the ground and a span of heights
export function reachOf(c) {
  const top = Math.max(0, ...(c.att || []).map((a) => a.y1));
  const o = { x: c.x, z: c.z, r: c.br, y0: c.y - c.hy, y1: c.y + c.hy };
  const span = (dx, y, dy) => { o.r = c.br + dx; o.y0 = y - dy - c.hy; o.y1 = y + dy + c.hy; };
  switch (c.dynamic ? c.kind : '') {
    case '': break;
    case 'bar': case 'arm': case 'spin': case 'blink': break;
    case 'crumble': o.y0 = c.baseY - c.hy - 9; o.y1 = c.baseY + c.hy; break;       // (it falls away, and is not solid then)
    case 'sink': o.y0 = c.baseY - c.hy - 8; o.y1 = c.baseY + c.hy; break;
    case 'mover': case 'elevator':
      o.x = (c.ax + c.bx) / 2; o.z = (c.az + c.bz) / 2;
      span(Math.hypot(c.bx - c.ax, c.bz - c.az) / 2, (c.ay + c.by) / 2, Math.abs(c.by - c.ay) / 2 + Math.abs(c.bob || 0));
      break;
    case 'jib': o.x = 0; o.z = 0; o.r = c.rc + c.br; break;
    case 'topple': break;
    case 'stair':
      o.x = (c.ax + c.bx) / 2; o.z = (c.az + c.bz) / 2;
      span(Math.hypot(c.bx - c.ax, c.bz - c.az) / 2, (c.ay + c.by) / 2, Math.abs(c.by - c.ay) / 2);
      o.y0 -= c.dip || 0;
      break;
    case 'orbit': o.x = c.ox; o.z = c.oz; span(c.or, c.oy, 0.05); break;
    case 'ride': o.x = c.track.x; o.z = c.track.z; o.r = c.track.r + c.br; o.y0 = c.track.y0 - 1; o.y1 = c.track.y1 + 1 + c.hy; break;
    case 'page': case 'wheel': o.x = c.ax; o.z = c.az; span(c.wr, c.ay, c.wr); break;
    case 'sway': o.x = c.ax; o.z = c.az; span(Math.abs(c.swayA), c.ay, Math.abs(c.swayA)); break;
    case 'bob': o.x = c.ax; o.z = c.az; span(Math.abs(c.bobA) * 1.3, c.ay, Math.abs(c.bobY)); break;
    case 'pendulum': o.x = c.ox; o.z = c.oz; o.r = c.br + Math.abs(Math.sin(c.amp)) * c.len; o.y0 = c.oy - c.len - 2 * c.hy; o.y1 = c.oy - Math.cos(c.amp) * c.len; break;
    default: return null;                                                              // (not known: always in the list)
  }
  o.y1 += top;
  return o;
}

export class Near {
  constructor(level) {
    this.level = level;
    this.all = level.colliders;
    this.cols = []; this.dyn = []; this.mid = []; this.far = [];
    this.under = [];        // what can be below the hero, however far down (its shadow, the landing ring)
    this.x = this.y = this.z = Infinity;
    this.n = 0; this.k = 0;
    this.reach = [];
  }
  /** the list round a point (made again only when the point has moved on) */
  at(x, y, z) {
    const dx = x - this.x, dy = y - this.y, dz = z - this.z;
    if (!(dx * dx + dy * dy + dz * dz < DRIFT * DRIFT) || this.n !== this.all.length) this.make(x, y, z);
    return this.cols;
  }
  make(x, y, z) {
    const { all, reach, cols, dyn, mid, far, under } = this, M = REACH + DRIFT;
    for (let i = this.n; i < all.length; i++) reach.push(reachOf(all[i]));
    this.n = all.length;
    this.x = x; this.y = y; this.z = z;
    cols.length = dyn.length = mid.length = far.length = under.length = 0;
    for (let i = 0; i < all.length; i++) {
      const c = all[i], o = reach[i];
      let near = true, seen = true, below = true;
      if (o) {
        const dx = o.x - x, dz = o.z - z, d2 = dx * dx + dz * dz, r = o.r + M;
        const b = o.r + DRIFT + 1;
        below = d2 <= b * b && o.y0 <= y + DRIFT + 1;
        near = d2 <= r * r && y >= o.y0 - M && y <= o.y1 + M;
        if (!near && c.dynamic) { const R = o.r + SIGHT; seen = d2 <= R * R && y >= o.y0 - SIGHT && y <= o.y1 + SIGHT; }
      }
      if (near) cols.push(c);
      if (below) under.push(c);
      if (c.dynamic) (near ? dyn : seen ? mid : far).push(c);
    }
  }
  /** those that go by once a frame: all in sight, and a sixteenth of the rest */
  frame(run) {
    run(this.mid);
    const n = this.far.length;
    if (!n) return;
    const list = this.turn || (this.turn = []);
    list.length = 0;
    for (let i = Math.min(n, Math.ceil(n / 16)); i > 0; i--) { this.k = (this.k + 1) % n; list.push(this.far[this.k]); }
    run(list);
  }
}
