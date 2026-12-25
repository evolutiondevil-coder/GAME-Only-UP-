// Third-person orbit camera. Follows smoothly (less vertical jitter on jumps,
// faster catch-up while falling) and pulls in when geometry would block the
// view, then eases back out.
import { raycast } from './physics.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** the towers of a map with stairs that wind up round them, as the camera wants them */
export const windsOf = (level) => level.features.towers.map((t) => {
  const [a, b] = t.steps.map((id) => level.colliders[id]), top = level.colliders[t.steps[t.steps.length - 1]];
  return { x: t.x, z: t.z, r: t.r, y0: a.y - 0.7, y1: top.y + top.hy + 0.6, turn: Math.sign((a.x - t.x) * (b.z - t.z) - (a.z - t.z) * (b.x - t.x)) };
});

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
    this.liftV = 0; this.need = 0; this.needT = 0;
    // what the way winds up round: { x, z, r, reach, y0, y1, turn (1 / -1: the way up goes with / against the angle) }
    this.towers = null;
    this.wind = null; this.windOut = 0; this.windV = 0; this.own = false;   // the one he is on, which way out from it was, how fast the view swings, and has the player turned it here
    this.wire = false; this.wireK = 0; this.aside = 0; this.asideT = 0;
  }

  // Place camera behind a position, looking along heading (radians, same convention as player facing).
  snap(x, y, z, heading) {
    this.yaw = heading + Math.PI;
    this.tx = x; this.ty = y + this.lookH; this.tz = z;
    this.curDist = this.dist;
    this.lift = this.liftV = this.need = this.aside = 0;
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
  // player last turned the camera. On a tower's stairs the whole view goes
  // round with the hero instead: what he sees of it stays as it is, and so does
  // the way the player has turned it. Left alone it stands off the wall, out
  // and a little behind on the way up; it never goes into the tower. Returns
  // true there: the stick turns along with it, so holding it leads round.
  follow(dt, x, y, z, vx, vz, grounded, idle) {
    const sp = Math.hypot(vx, vz), t = this.towerAt(x, y, z);
    if (t) {
      const out = Math.atan2(this.tx - t.x, this.tz - t.z), l = Math.hypot(this.tx - t.x, this.tz - t.z);
      if (this.wind !== t) { this.wind = t; this.windOut = out; this.windV = 0; this.own = false; }
      this.yaw += wrap(out - this.windOut); this.windOut = out; this.aside = 0;
      if (idle < 0.02) this.own = true;
      // (0: from straight out; +: from behind on the way up, -: from ahead)
      let a = wrap(this.yaw - out) * t.turn; const a0 = a, lim = Math.PI - Math.asin(Math.min(0.98, (t.r + 0.5) / Math.max(l, 0.1)));
      if (this.own && idle > 4 && sp > 0.8 && (a < -0.5 || a > 1.9)) this.own = false;   // (left looking back: it comes round by itself again)
      const v = !this.own && sp > 0.8 ? Math.max(-1.7, Math.min(1.7, (0.64 - a) * 2.2)) : 0;
      this.windV += (v - this.windV) * (1 - Math.exp(-dt * (v ? 4 : 12))); a += this.windV * dt;
      if (Math.abs(a) > lim) a = Math.sign(a) * (lim + (Math.abs(a) - lim) * Math.exp(-dt * 18));
      this.yaw += (a - a0) * t.turn;
      if (!this.own) this.pitch += (0.36 - this.pitch) * (1 - Math.exp(-dt * 1.2));
      return true;
    }
    this.wind = null;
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

  // Unit vectors on the ground plane for camera-relative movement.
  forward() { return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) }; }
  right() { return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) }; }

  update(dt, px, py, pz, vy, cols) {
    const kxz = 1 - Math.exp(-dt * 16);
    const ky = 1 - Math.exp(-dt * (6 + Math.abs(vy) * 0.7));
    this.tx += (px - this.tx) * kxz;
    this.tz += (pz - this.tz) * kxz;
    this.ty += (py + this.lookH - this.ty) * ky;

    // under a wire: a little to the side of it, or it runs right through the picture
    this.wireK += ((this.wire ? 1 : 0) - this.wireK) * (1 - Math.exp(-dt * 3));
    const yaw = this.yaw + this.wireK * 0.36;

    // free distance behind the hero at a pitch (land: up to the land and the walls alone)
    const maxT = this.dist + 0.4;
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
      const d = Math.max(0.5, Math.min(this.dist, h - 0.4)), c = Math.cos(pitch);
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
    const h0 = free(this.pitch), near = Math.min(2.4, this.dist);
    let need = 0, clear = false;
    if (h0 - 0.4 < Math.min(1.8, this.dist)) {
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
    // on its way up over a step that hides the hero: no need to rush in and out again
    if (clear && this.lift < need - 0.04 && land >= maxT - 0.01) hit = Math.max(hit, near + 0.4);
    // close up against a wall rather than inside it: at once for the land, softly for the rest
    const want = Math.max(0.5, Math.min(this.dist, hit - 0.4));
    this.curDist += (want - this.curDist) * (1 - Math.exp(-dt * (want < this.curDist ? 13 : 3)));
    if (land < maxT) this.curDist = Math.min(this.curDist, Math.max(0.5, land - 0.35));

    let cx = this.tx + dx * this.curDist, cy = this.ty + dy * this.curDist, cz = this.tz + dz * this.curDist;
    if (cy < 0.4) cy = 0.4;
    this.cam.position.set(cx, cy, cz);
    this.cam.lookAt(this.tx, this.ty, this.tz);
  }
}
