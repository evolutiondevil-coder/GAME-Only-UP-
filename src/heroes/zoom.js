// The hero seen close on the hero screen, to look at a hat or a shoe: two
// fingers apart (or the wheel), at the place under them; the fingers moved
// together, or one finger up and down, look at another part. The camera stays
// where it is, the picture alone grows (so nothing is ever cut or bent).
// (Z, X, Y): wanted, (z, x, y): now. x and y are the place looked at, in pixels
// of the whole picture, from the hero's middle (cx, cy on the screen).
export const ZOOM_MAX = 4.5;
const clamp = (v, m) => Math.max(-m, Math.min(m, v));

export class HeroZoom {
  constructor(onClose = null) {
    this.onClose = onClose;   // (the player has found out how)
    this.cx = this.cy = 0; this.w = 100; this.h = 300;
    this.pinch = null;        // the two fingers now: their middle, how far apart
    this.reset(true);
  }
  reset(now = false) {
    this.Z = 1; this.X = this.Y = 0;
    if (now) { this.z = 1; this.x = this.y = 0; this.pinch = null; }
  }
  /** the place at (x0, y0) of the screen comes to (x1, y1), k times as large */
  at(x0, y0, x1, y1, k) {
    const px = (x0 - this.cx) / this.Z + this.X, py = (y0 - this.cy) / this.Z + this.Y;
    this.Z = Math.max(1, Math.min(ZOOM_MAX, this.Z * k));
    this.X = px - (x1 - this.cx) / this.Z; this.Y = py - (y1 - this.cy) / this.Z;
    this.keep();
    if (this.Z > 1.25 && this.onClose) this.onClose();
  }
  // (never past the hero; at its own size the hero stands in the middle)
  keep() {
    const f = 1 - 1 / this.Z;
    this.X = clamp(this.X, this.w * 0.62 * f); this.Y = clamp(this.Y, this.h * 0.56 * f);
  }
  /** every frame: where the hero stands on the screen and how large it is there */
  update(dt, cx, cy, w, h) {
    this.cx = cx; this.cy = cy; this.w = w; this.h = h;
    this.keep();
    const k = 1 - Math.exp(-dt * 20);
    this.z += (this.Z - this.z) * k; this.x += (this.X - this.x) * k; this.y += (this.Y - this.y) * k;
  }
}
