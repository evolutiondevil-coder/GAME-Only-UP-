// Third-person orbit camera. Follows smoothly (less vertical jitter on jumps,
// faster catch-up while falling) and pulls in when geometry would block the
// view, then eases back out.
import { raycast } from './physics.js';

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
  }

  // Place camera behind a position, looking along heading (radians, same convention as player facing).
  snap(x, y, z, heading) {
    this.yaw = heading + Math.PI;
    this.tx = x; this.ty = y + this.lookH; this.tz = z;
    this.curDist = this.dist;
    this.lift = 0;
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

  // Unit vectors on the ground plane for camera-relative movement.
  forward() { return { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) }; }
  right() { return { x: Math.cos(this.yaw), z: -Math.sin(this.yaw) }; }

  update(dt, px, py, pz, vy, cols) {
    const kxz = 1 - Math.exp(-dt * 16);
    const ky = 1 - Math.exp(-dt * (6 + Math.abs(vy) * 0.7));
    this.tx += (px - this.tx) * kxz;
    this.tz += (pz - this.tz) * kxz;
    this.ty += (py + this.lookH - this.ty) * ky;

    // free distance behind the hero at a pitch
    const maxT = this.dist + 0.4;
    const free = (pitch) => {
      const c = Math.cos(pitch), dx = Math.sin(this.yaw) * c, dy = Math.sin(pitch), dz = Math.cos(this.yaw) * c;
      let hit = raycast(cols, this.tx, this.ty, this.tz, dx, dy, dz, maxT);
      if (this.block) hit = Math.min(hit, this.block(this.tx, this.ty, this.tz, dx, dy, dz, maxT));
      return hit;
    };
    // is the hero seen down to the knees from the camera at this pitch
    const feetY = this.ty - this.lookH + 0.45;
    const seen = (pitch, h) => {
      const d = Math.max(0.5, Math.min(this.dist, h - 0.4)), c = Math.cos(pitch);
      let vx = Math.sin(this.yaw) * c * d, vy = this.ty + Math.sin(pitch) * d - feetY, vz = Math.cos(this.yaw) * c * d;
      const L = Math.hypot(vx, vy, vz);
      vx /= L; vy /= L; vz /= L;
      let t = raycast(cols, this.tx, feetY, this.tz, vx, vy, vz, L);
      if (this.block) t = Math.min(t, this.block(this.tx, feetY, this.tz, vx, vy, vz, L));
      return t >= L - 0.25;
    };
    // A wall right behind the hero (a rock face, a trunk): look over it from
    // higher up instead of pressing the camera into the hero's back. The lift
    // comes quickly and goes slowly.
    const h0 = free(this.pitch);
    let need = 0;
    if (h0 - 0.4 < Math.min(1.8, this.dist)) {
      need = Math.max(0, 1.3 - this.pitch);
      for (let e = 0.2; this.pitch + e < 1.3 + 1e-6; e += 0.2) if (free(this.pitch + e) - 0.4 >= Math.min(2.4, this.dist)) { need = e; break; }
    } else if (this.seeFeet && this.pitch < 1.1 && !seen(this.pitch, h0)) {
      // look down over the edge, if a higher view shows the hero at all
      for (let e = 0.1; this.pitch + e < 1.3 + 1e-6; e += 0.1) {
        const h = free(this.pitch + e);
        if (h - 0.4 >= Math.min(2.4, this.dist) && seen(this.pitch + e, h)) { need = e; break; }
      }
    }
    this.lift += (need - this.lift) * (1 - Math.exp(-dt * (need > this.lift ? 8 : 1.5)));
    const pitch = this.pitch + this.lift;
    const cp = Math.cos(pitch);
    const dx = Math.sin(this.yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(this.yaw) * cp;
    const hit = this.lift > 0.01 ? free(pitch) : h0;
    // close up against a wall rather than inside it
    const want = Math.max(0.5, Math.min(this.dist, hit - 0.4));
    if (want < this.curDist) this.curDist = want;
    else this.curDist += (want - this.curDist) * (1 - Math.exp(-dt * 3));

    let cx = this.tx + dx * this.curDist, cy = this.ty + dy * this.curDist, cz = this.tz + dz * this.curDist;
    if (cy < 0.4) cy = 0.4;
    this.cam.position.set(cx, cy, cz);
    this.cam.lookAt(this.tx, this.ty, this.tz);
  }
}
