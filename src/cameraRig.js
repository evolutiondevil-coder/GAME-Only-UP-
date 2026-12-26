// Third-person orbit camera. Follows smoothly (less vertical jitter on jumps,
// faster catch-up while falling) and pulls in when geometry would block the
// view, then eases back out.
import { raycast } from './physics.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** how low the camera may go: just over the ground, or lower where the way does (under the streets of the city) */
export const lowestOf = (level) => Math.min(0.4, ...level.path.flatMap((q) => q.ids.map((id) => level.colliders[id].y + level.colliders[id].hy + 0.4)));
/** What the way of a map winds up round, as the camera wants it: the towers with stairs (features.towers), the rocks (features.winds), thin masts (lines).
    turn: which way behind him is (1: against the angle atan2(x, z)); next: from each step on it to the one that comes after it; calm: nothing there hides the hero and he turns sharply: the camera stands still. */
export function windsOf(level) {
  const C = level.colliders, f = level.features || {}, W = [];
  for (const t of f.towers || []) {
    const [a, b] = t.steps.map((id) => C[id]), top = C[t.steps[t.steps.length - 1]];
    W.push({ x: t.x, z: t.z, r: t.r, y0: a.y - 0.7, y1: top.y + top.hy + 0.6, turn: Math.sign((a.x - t.x) * (b.z - t.z) - (a.z - t.z) * (b.x - t.x)) });
  }
  for (const w of f.winds || []) W.push({ ...w, turn: 0 });
  for (const l of level.lines || []) if (l.type === 'mast' || l.type === 'antenna') W.push({ x: l.x, z: l.z, r: 0, reach: 3.4, y0: l.y0, y1: l.y1, calm: true, turn: 0 });
  for (const w of W) {
    w.next = new Map(); let sum = 0, up = 0;
    const at = (c) => c && Math.hypot(c.x - w.x, c.z - w.z) < w.r + (w.reach || 2.6) + 1 && c.y > w.y0 - 1 && c.y < w.y1 + 1;
    for (const P of [level.path, ...(level.alts || [])]) for (let i = 0; i + 1 < P.length; i++) {
      const p = P[i], q = P[i + 1], c = C[p.exit ?? p.ids[0]], d = C[q.entry ?? q.ids[0]]; if (!at(c) || w.next.has(c.id) || Math.hypot(d.x - c.x, d.z - c.z) > 9) continue;
      w.next.set(c.id, d); up += d.y + d.hy - c.y - c.hy; sum += wrap(Math.atan2(d.x - w.x, d.z - w.z) - Math.atan2(c.x - w.x, c.z - w.z));
    }
    if (!w.turn) w.turn = -Math.sign(sum) || 1;
    // (little room between one turn and the next: seen from lower down, under the stairs overhead)
    const rise = up / Math.max(0.5, Math.abs(sum) / (2 * Math.PI)); w.pitch = Math.max(0.12, Math.min(0.42, (rise - 3.4) / 5.2));
  }
  return W;
}

/** On touch screens the camera swings in behind the running hero. The stick keeps the direction it had when it was pressed, so the swinging
    camera never bends the run; only round a tower it turns along with the hero, so holding it leads round. S: { moveYaw, yawDebt, manualT, stickWas }
    in: { dYaw: what the player has just turned, turning: a finger is on the camera, moved, stick: held, auto: may the camera turn by itself } */
export function steerCamera(rig, S, dt, i, p) {
  if (!i.stick || !S.stickWas) { S.moveYaw = rig.yaw; S.yawDebt = 0; } else S.moveYaw += i.dYaw;      // (pressed or let go: as it is seen; the player's own turning still steers)
  S.stickWas = i.stick;
  if (i.moved) S.manualT = 0; else S.manualT += dt;
  if (!i.auto) { if (!i.stick) S.moveYaw = rig.yaw; return; }
  // (on the stairs round a tower the view goes along with him, whether it is being turned or not)
  if ((i.turning || S.manualT < 0.5) && !rig.towerAt(p.x, p.y, p.z)) return;
  if (rig.follow(dt, p.x, p.y, p.z, p.vx, p.vz, p.grounded, S.manualT)) S.yawDebt += rig.turned;
  // (once the feet are on a step: a jump goes on where it was aimed)
  if (p.grounded && S.yawDebt) { const k = 1 - Math.exp(-dt * 25); S.moveYaw += S.yawDebt * k; S.yawDebt *= 1 - k; }
}

export class CameraRig {
  constructor(camera) {
    this.cam = camera;
    this.yaw = 0;
    this.pitch = 0.32;
    this.dist = 6.5;
    this.curDist = 6.5;
    this.tx = 0; this.ty = 0; this.tz = 0;
    this.lookH = 1.45; // what the camera aims at, above the feet (lower for the animals)
    // optional: (ox, oy, oz, dx, dy, dz, maxT) -> free distance along the ray,
    // for what is drawn but has no collider (the land, rocks, trees)
    this.block = null;
    this.lift = 0;     // extra pitch while a wall stands right behind the hero
    // also lift while something between the camera and the hero hides the
    // hero's legs (the edge of a high platform just stepped down from)
    this.seeFeet = false;
    this.minY = 0.4;                // (never under the ground; where a map goes below it, its own land holds the camera up)
    this.liftV = 0; this.need = 0; this.needT = 0;
    // what the way winds up round (windsOf): { x, z, r, reach, y0, y1, turn, next, calm }
    this.towers = null;
    // the one he is on; which way out from it he is; the same for the view, which goes after it softly, and how fast; the view's angle from there
    // (0: from straight out, +: from behind on the way up) and how fast that changes; has the player turned it here; how far the stick turns now
    this.wind = null; this.out = 0; this.outS = 0; this.outV = 0; this.rel = 0; this.relV = 0; this.own = false; this.turned = 0; this.seenYaw = 0;
    this.wide = 0; this.wideT = 0; this.from = -1; this.coast = 0; this.thin = []; this.rest = [];
    this.wire = false; this.wireK = 0; this.aside = 0; this.asideT = 0;
  }

  // Place camera behind a position, looking along heading (radians, same convention as player facing).
  snap(x, y, z, heading) {
    this.yaw = heading + Math.PI;
    this.tx = x; this.ty = y + this.lookH; this.tz = z;
    this.curDist = this.dist;
    this.lift = this.liftV = this.need = this.aside = 0; this.wind = null; this.wide = this.coast = 0;
  }

  // free distance from a point along the camera's line at a yaw and pitch
  clearance(x, y, z, yaw, pitch, cols, maxT = 8) {
    const c = Math.cos(pitch), dx = Math.sin(yaw) * c, dy = Math.sin(pitch), dz = Math.cos(yaw) * c;
    let hit = raycast(cols, x, y, z, dx, dy, dz, maxT);
    if (this.block) hit = Math.min(hit, this.block(x, y, z, dx, dy, dz, maxT));
    return hit;
  }

  rotate(dYaw, dPitch) {
    this.yaw += dYaw;
    this.pitch = Math.max(-0.45, Math.min(1.25, this.pitch + dPitch));
  }

  // the tower whose winding stairs the hero is on (once on it, a wide or a high jump does not lose it)
  towerAt(x, y, z) {
    for (const t of this.towers || []) { const e = t === this.wind ? 1.2 : 0; if (y > t.y0 - e && y < t.y1 + e * 1.2) { const d = Math.hypot(x - t.x, z - t.z); if (d < t.r + (t.reach || 2.6) + e && d > t.r - 0.3) return t; } }
    return null;
  }

  // Swing in behind the running hero (touch screens). idle: seconds since the
  // player last turned the camera. On a tower's stairs the view goes round with
  // the hero instead, softly: what he sees of the tower stays as it is, and so
  // does the way the player has turned it. Left alone it stands off the wall,
  // behind him on the way up, the next stair before him; it never goes into the
  // tower. Returns true there (turned: how far the stick turns along).
  follow(dt, x, y, z, vx, vz, grounded, idle) {
    const sp = Math.hypot(vx, vz), t = this.towerAt(x, y, z);
    this.turned = 0;
    if (t && t.calm) { this.wind = t; this.wideT = 0.3; if (idle > 2) this.pitch += (t.pitch - this.pitch) * (1 - Math.exp(-dt * 1.2)); return true; }
    if (t) {
      const out = Math.atan2(x - t.x, z - t.z), l = Math.hypot(x - t.x, z - t.z);
      if (this.wind !== t) { this.wind = t; this.out = this.outS = out; this.outV = 0; this.rel = wrap(this.yaw - out) * t.turn; this.relV = 0; this.own = false; } else { const d = wrap(this.yaw - this.seenYaw); if (d) this.rel += d * t.turn; }      // (what the player has turned)
      this.turned = wrap(out - this.out); this.out = out;
      if (idle < 0.02) this.own = true;
      // after him, with a soft start and a soft stop: a jump is no jerk of the view
      const om = 8, q = om * dt, e = 1 / (1 + q + 0.48 * q * q + 0.235 * q * q * q), off = wrap(this.outS - out), tmp = (this.outV + om * off) * dt;
      this.outV = (this.outV - om * tmp) * e; this.outS = out + (off + tmp) * e;
      const v = !this.own && sp > 0.8 ? Math.max(-0.9, Math.min(0.9, ((t.r > 8 ? 0.27 : 0.35) - this.rel) * 1.8)) : 0;
      this.relV += (v - this.relV) * (1 - Math.exp(-dt * (v ? 3 : 12))); this.rel += this.relV * dt;
      // (never so far that the wall is between them)
      const lim = Math.PI - Math.asin(Math.min(0.98, (t.r + 0.5) / Math.max(l, 0.1))) - 0.05, a = wrap(this.outS + this.rel * t.turn - out) * t.turn;
      if (Math.abs(a) > lim) this.rel -= Math.sign(a) * (Math.abs(a) - lim) * (1 - Math.exp(-dt * 8));
      this.yaw = this.seenYaw = this.outS + this.rel * t.turn; this.aside = 0; this.wideT = 0.3; this.coast = this.outV + this.relV * t.turn;
      if (!this.own) this.pitch += (t.pitch - this.pitch) * (1 - Math.exp(-dt * 1.2));
      return true;
    }
    this.wind = null;
    if (this.coast) { this.yaw += this.coast * dt; this.coast *= Math.exp(-dt * 5); if (Math.abs(this.coast) < 0.01) this.coast = 0; }      // (off the tower: the swing of the view runs out softly)
    if (sp < 1.2) return false;
    const back = Math.atan2(-vx, -vz);
    // a cliff right behind: stand beside it, where the hero is seen
    if (this.block && (this.asideT -= dt) <= 0) {
      this.asideT = 0.12;
      const want = Math.min(this.dist, 3.6), ok = (o) => { const c = Math.cos(0.3); return this.block(this.tx, this.ty, this.tz, Math.sin(back + o) * c, Math.sin(0.3), Math.cos(back + o) * c, want + 0.5) >= want + 0.4; };
      const side = this.aside < 0 ? -1 : 1, was = this.aside;
      this.aside = 0;
      if (!ok(0) || (was && !ok(was * 0.4))) for (const o of [0.35, 0.7, 1.05, 1.4]) { if (ok(o * side)) { this.aside = o * side; break; } if (ok(-o * side)) { this.aside = -o * side; break; } }
    }
    const d = wrap(back + this.aside - this.yaw);
    // running towards the camera: leave it alone instead of spinning around
    const w = 1 - Math.max(0, Math.min(1, (Math.abs(d) - 1.9) / 0.7));
    this.yaw += d * (1 - Math.exp(-dt * 2.6 * Math.min(1, sp / 5))) * w * (grounded ? 1 : 0.6);
    this.pitch += (0.3 - this.pitch) * (1 - Math.exp(-dt * 1.2)) * w;
    return false;
  }

  // On a tower: a stick held about towards the next stair leads right to it
  // (mx, mz: the way he is steered on the ground plane; it is turned a little).
  steer(p, inp) {
    const t = this.wind; if (!t || !t.next || this.wideT <= 0) return;
    if (p.grounded && p.ground) this.from = p.ground.id;
    const c = t.next.get(this.from); if (!c || Math.hypot(inp.mx, inp.mz) < 0.3) return;
    const dx = c.x - p.x, dz = c.z - p.z; if (dx * dx + dz * dz < 0.16) return;
    const e = wrap(Math.atan2(dx, dz) - Math.atan2(inp.mx, inp.mz)), a = Math.abs(e); if (a > 1.15) return;
    const k = e * 0.85 * Math.min(1, (1.15 - a) / 0.45), cs = Math.cos(k), sn = Math.sin(k), x = inp.mx, z = inp.mz;
    inp.mx = x * cs + z * sn; inp.mz = z * cs - x * sn;
  }

  // Unit vectors on the ground plane for camera-relative movement.
  forward() { return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) }; }
  right() { return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) }; }

  update(dt, px, py, pz, vy, cols) {
    // (round a tower from a little further off)
    this.wideT = Math.max(0, this.wideT - dt); this.wide += ((this.wideT > 0 ? 1 : 0) - this.wide) * (1 - Math.exp(-dt * 1.8));
    const dist = this.dist * (1 + 0.25 * this.wide);
    const kxz = 1 - Math.exp(-dt * 16);
    const ky = 1 - Math.exp(-dt * (6 + Math.abs(vy) * 0.7));
    this.tx += (px - this.tx) * kxz;
    this.tz += (pz - this.tz) * kxz;
    this.ty += (py + this.lookH - this.ty) * ky;

    // where the way winds: a stair that passes by overhead for a moment does not draw the camera in to the hero and out again
    const winds = this.wideT > 0 && this.wind, thin = this.thin; thin.length = 0;
    if (winds) { const o = this.rest; o.length = 0; for (const c of cols) (winds.next.has(c.id) && c.hy < 0.7 ? thin : o).push(c); cols = o; }

    // under a wire: a little to the side of it, or it runs right through the picture
    this.wireK += ((this.wire ? 1 : 0) - this.wireK) * (1 - Math.exp(-dt * 3));
    const yaw = this.yaw + this.wireK * 0.36;

    // free distance behind the hero at a pitch (land: up to the land and the walls alone)
    const maxT = dist + 0.4;
    let land = maxT;
    const free = (pitch) => {
      const c = Math.cos(pitch), dx = Math.sin(yaw) * c, dy = Math.sin(pitch), dz = Math.cos(yaw) * c;
      const hit = raycast(cols, this.tx, this.ty, this.tz, dx, dy, dz, maxT);
      land = this.block ? this.block(this.tx, this.ty, this.tz, dx, dy, dz, maxT) : maxT;
      return Math.min(hit, land);
    };
    // is the hero seen down to the knees from the camera at this pitch
    const feetY = this.ty - this.lookH + 0.45;
    const seen = (pitch, h) => {
      const d = Math.max(0.5, Math.min(dist, h - 0.4)), c = Math.cos(pitch);
      let vx = Math.sin(yaw) * c * d, vy = this.ty + Math.sin(pitch) * d - feetY, vz = Math.cos(yaw) * c * d;
      const L = Math.hypot(vx, vy, vz);
      vx /= L; vy /= L; vz /= L;
      let t = raycast(cols, this.tx, feetY, this.tz, vx, vy, vz, L);
      if (this.block) t = Math.min(t, this.block(this.tx, feetY, this.tz, vx, vy, vz, L));
      return t >= L - 0.25;
    };
    // A wall right behind the hero (a rock face, a trunk): look over it from
    // higher up instead of pressing the camera into the hero's back. The lift
    // comes quickly and goes slowly.
    const h0 = free(this.pitch), near = Math.min(2.4, dist);
    let need = 0, clear = false;
    if (h0 - 0.4 < Math.min(1.8, dist)) {
      need = Math.max(0, 1.3 - this.pitch);
      for (let e = 0.2; this.pitch + e < 1.3 + 1e-6; e += 0.2) if (free(this.pitch + e) - 0.4 >= near) { need = e; clear = true; break; }
    } else if (this.seeFeet && this.pitch < 1.1 && !seen(this.pitch, h0)) {
      // look down over the edge, if a higher view shows the hero at all
      for (let e = 0.1; this.pitch + e < 1.3 + 1e-6; e += 0.1) {
        const h = free(this.pitch + e);
        if (h - 0.4 >= near && seen(this.pitch + e, h)) { need = e; clear = true; break; }
      }
    }
    // what only passes by behind the hero (a step, a beam) does not rock the view: the lift stays a moment
    if (need >= this.need) { this.need = need; this.needT = 0; } else if ((this.needT += dt) > 0.4) this.need = need;
    // (a soft start and a soft stop, whichever way)
    const om = this.need > this.lift ? 11 : 3, x = om * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), off = this.lift - this.need, tmp = (this.liftV + om * off) * dt;
    this.liftV = (this.liftV - om * tmp) * ex;
    this.lift = Math.max(0, this.need + (off + tmp) * ex);
    const pitch = Math.min(Math.max(1.3, this.pitch), this.pitch + this.lift);
    const cp = Math.cos(pitch);
    const dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp;
    let hit = free(pitch);
    if (thin.length) { const h = raycast(thin, this.tx, this.ty, this.tz, dx, dy, dz, maxT); if (h > dist - 2.2) hit = Math.min(hit, h); }      // (only never inside one)
    // on its way up over a step that hides the hero: no need to rush in and out again
    if (clear && this.lift < need - 0.04 && land >= maxT - 0.01) hit = Math.max(hit, near + 0.4);
    // close up against a wall rather than inside it: at once for the land, softly for the rest
    const want = Math.max(0.5, Math.min(dist, hit - 0.4));
    this.curDist += (want - this.curDist) * (1 - Math.exp(-dt * (want < this.curDist ? 13 : 3)));
    if (land < maxT) this.curDist = Math.min(this.curDist, Math.max(0.5, land - 0.35));

    let cx = this.tx + dx * this.curDist, cy = this.ty + dy * this.curDist, cz = this.tz + dz * this.curDist;
    if (cy < this.minY) cy = this.minY;
    this.cam.position.set(cx, cy, cz);
    this.cam.lookAt(this.tx, this.ty, this.tz);
  }
}
