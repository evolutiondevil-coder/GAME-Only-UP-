// THE LONG WAYS: the posts that carry what hangs over the way or beside it: the
// arches the ropes hang from, the masts of the wires and of the lifts, the
// corners of the bridges. Where each one stands is worked out here, once the way
// is laid: beside every step and beside whatever moves there, as wide as it
// must; they are solid (no one walks through a post), and the world draws them
// just where they stand.
const SPAN = 0.16;

/** where a thing is, over its whole course: [x, z, how far round, from y, to y] */
function spots(c) {
  const r = c.shape === 'cyl' ? c.r : 0, one = (x, y, z) => [x, z, r, y - c.hy, y + c.hy], out = [];
  if (c.kind === 'mover' || c.kind === 'elevator') { for (let i = 0; i <= 12; i++) { const k = i / 12; out.push(one(c.ax + (c.bx - c.ax) * k, c.ay + (c.by - c.ay) * k, c.az + (c.bz - c.az) * k)); } return out; }
  if (c.kind === 'orbit') { for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; out.push(one(c.ox + Math.cos(a) * c.or, c.y, c.oz + Math.sin(a) * c.or)); } return out; }
  if (c.track) { const P = c.track.P; for (let i = 0; i < P.length; i += 9) out.push([P[i], P[i + 2], 0.9, P[i + 1] - 0.6, P[i + 1] + 2]); return out; }
  return [one(c.x, c.y, c.z)];
}
/** how far a post at (x, z) from y0 to y1 keeps from the nearest thing (0: it goes through it) */
function room(x, z, y0, y1, near) {
  let m = 9;
  for (const [c, at] of near) for (const [cx, cz, r, a, b] of at) {
    if (a > y1 || b < y0) continue; const dx = x - cx, dz = z - cz; let d;
    if (r || c.track) d = Math.hypot(dx, dz) - r; else { const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), lx = Math.abs(cs * dx - sn * dz) - c.hx, lz = Math.abs(sn * dx + cs * dz) - c.hz; d = Math.hypot(Math.max(0, lx), Math.max(0, lz)); }
    if (d < m) m = d;
  }
  return Math.max(0, m);
}

/** A: { cols, ropes, zips, bridges, feat, solidPost, footAt } → each gets .post (how far out its two posts stand: [left, right], each with the height it stands on) */
export function standPosts(A, R = {}) {
  const { cols, ropes, zips, bridges, feat, solidPost, footAt } = A, all = cols.filter((c) => c.kind !== 'ground' && c.type !== 'rail').map((c) => [c, spots(c)]), made = [];
  const reach = (c, at, x, z) => at.some((q) => Math.hypot(q[0] - x, q[1] - z) < 9 + (q[2] || Math.hypot(c.hx, c.hz))), nearOf = (x, z, skip) => all.filter(([c, at]) => !(skip && skip.has(c.id)) && reach(c, at, x, z));
  /** the top of the broad thing (a tower) under (x, z), below y (or null) */
  const topAt = (x, z, y, near) => { let t = null; for (const [c] of near) { if (c.dynamic || c.shape !== 'cyl' || c.r < 2.6) continue; const h = c.y + c.hy; if (h < y - 1.5 && Math.hypot(x - c.x, z - c.z) < c.r - 0.3 && (t === null || h > t)) t = h; } return t; };
  /** two posts across the way at (x, z), as near w as there is room for: [[how far out, from what height]] */
  const pair = (x, z, nx, nz, top, r, w, more, type, zone, skip) => {
    const g = footAt(x, z), near = nearOf(x, z, skip);
    return [-1, 1].map((s) => {
      let best = w, foot = g, m = -1;
      for (const e of more) { const px = x + nx * s * e, pz = z + nz * s * e, h = topAt(px, pz, top, near); for (const y0 of h === null ? [g] : [h, g]) { const q = Math.min(room(px, pz, y0 + 0.05, top, near), r + SPAN) - (made.some((p) => Math.hypot(p[0] - px, p[1] - pz) < 0.7) ? 0.4 : 0) - Math.abs(e - w) * 0.01; if (q > m) { m = q; best = e; foot = y0; } } }
      const px = x + nx * s * best, pz = z + nz * s * best; made.push([px, pz]); solidPost(px, pz, r * 0.8, top, zone, type, foot); if (m < r - 0.06) (A.tight = A.tight || []).push(`${type} at ${px.toFixed(0)},${pz.toFixed(0)}: ${m.toFixed(2)}`); return [best, foot];
    });
  };
  for (const r of ropes) r.post = pair(r.x, r.z, r.uz, -r.ux, r.y + 0.3, R.rope || 0.21, 3.4, [3.4, 3.8, 3.0, 4.3, 2.7, 4.9, 5.6, 2.4], 'mast', r.zone);
  for (const z of zips) z.post = [[z.ax - z.ux * 0.9, z.ay + 0.5, z.az - z.uz * 0.9], [z.bx + z.ux * 0.9, z.by + 0.5, z.bz + z.uz * 0.9]].map(([x, y, q]) => pair(x, q, z.uz, -z.ux, y, R.zip || 0.17, 1.55, [1.55, 1.8, 2.1, 1.35, 2.5, 3.0, 3.6, 4.2], 'mast', z.zone));
  for (const e of feat.elevs) e.post = pair(e.x, e.z, e.uz, -e.ux, e.y1 + 2.9, R.lift || 0.16, e.h + 0.3, [e.h + 0.3, e.h + 0.55, e.h + 0.85, e.h + 1.2], 'mast', e.zone, new Set([e.id]));
  for (const b of bridges) { const l = Math.hypot(b.dir.x, b.dir.z) || 1, nx = b.dir.z / l, nz = -b.dir.x / l, skip = new Set(b.ids); b.post = [[b.sx, b.sz, b.t0], [b.ex, b.ez, b.t1]].map(([x, z, y]) => pair(x, z, nx, nz, y + 1.05, R.bridge || 0.1, 0.8, [0.8, 0.95, 1.1, 1.3, 1.6], 'mast', b.zone, skip)); }
  return A.tight || [];
}
