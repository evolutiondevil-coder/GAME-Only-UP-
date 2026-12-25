// Touch: floating joystick on the left ~42% of the screen, camera drag
// anywhere else, a big JUMP button (dragging from it also turns the camera).
// Desktop: WASD/arrows + Space, mouse look with pointer lock, Esc pauses.

const DEAD = 0.12;

export class Input {
  constructor({ layer, joyBase, joyKnob, jumpBtn, canvas }) {
    this.layer = layer; this.joyBase = joyBase; this.joyKnob = joyKnob; this.jumpBtn = jumpBtn; this.canvas = canvas;
    this.joyX = 0; this.joyY = 0;      // stick: x right, y forward
    this.camDX = 0; this.camDY = 0;    // accumulated pixels (touch) or mouse units
    this.camSource = 'touch';
    this.jumpPressed = false; this.jumpHeld = false;
    this.keys = new Set();
    this.joyId = null; this.camId = null; this.jumpId = null;
    this.joyCX = 0; this.joyCY = 0;
    this.camLX = 0; this.camLY = 0; this.jumpLX = 0; this.jumpLY = 0;
    this.enabled = false;
    this.usedTouch = false;
    this.onPause = null;
    this.onAnyInput = null;
    this.mouseDrag = false;
    // joystick layout (see layout.js): floating inside a zone, or fixed at a spot
    this.lay = { mode: 'float', zoneW: 0.42, zoneH: 1, cx: 120, cy: 260, R: 58 };
    this.bind();
  }

  setLayout(l) {
    this.lay = l;
    const fixed = l.mode === 'fixed';
    this.joyBase.classList.toggle('fixed', fixed);
    this.joyKnob.classList.toggle('fixed', fixed);
    if (fixed && this.joyId === null) { this.joyCX = l.cx; this.joyCY = l.cy; this.placeJoy(l.cx, l.cy); }
  }

  inJoyZone(x, y) {
    const l = this.lay;
    if (x < window.innerWidth * l.zoneW && y > window.innerHeight * (1 - l.zoneH)) return true;
    // a fixed stick can also be grabbed right where it is drawn
    return l.mode === 'fixed' && Math.hypot(x - l.cx, y - l.cy) < l.R * 1.9;
  }

  bind() {
    const opt = { passive: false };
    const L = this.layer;
    L.addEventListener('touchstart', (e) => this.touchStart(e), opt);
    L.addEventListener('touchmove', (e) => this.touchMove(e), opt);
    L.addEventListener('touchend', (e) => this.touchEnd(e), opt);
    L.addEventListener('touchcancel', (e) => this.touchEnd(e), opt);

    const J = this.jumpBtn;
    J.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.usedTouch = true;
      const tt = e.changedTouches[0];
      if (this.jumpId === null) {
        this.jumpId = tt.identifier; this.jumpLX = tt.clientX; this.jumpLY = tt.clientY;
        this.jumpPressed = true; this.jumpHeld = true;
        J.classList.add('down');
        this.anyInput();
      }
    }, opt);
    J.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const tt of e.changedTouches) {
        if (tt.identifier !== this.jumpId) continue;
        this.camDX += tt.clientX - this.jumpLX; this.camDY += tt.clientY - this.jumpLY;
        this.camSource = 'touch';
        this.jumpLX = tt.clientX; this.jumpLY = tt.clientY;
      }
    }, opt);
    const jumpEnd = (e) => {
      e.preventDefault();
      for (const tt of e.changedTouches) {
        if (tt.identifier !== this.jumpId) continue;
        this.jumpId = null; this.jumpHeld = false; J.classList.remove('down');
      }
    };
    J.addEventListener('touchend', jumpEnd, opt);
    J.addEventListener('touchcancel', jumpEnd, opt);
    // mouse click on the jump button (desktop testing)
    J.addEventListener('mousedown', (e) => { e.preventDefault(); this.jumpPressed = true; this.jumpHeld = true; });
    window.addEventListener('mouseup', () => { if (!this.keys.has('Space')) this.jumpHeld = false; });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' || (e.code === 'KeyP' && !/INPUT|TEXTAREA/.test(e.target && e.target.tagName))) { if (!e.repeat && this.onPause) this.onPause(); return; }
      if (!this.enabled) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'Space' && !e.repeat) { this.jumpPressed = true; this.jumpHeld = true; }
      this.keys.add(e.code);
      this.anyInput();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') this.jumpHeld = false;
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.jumpHeld = false; this.releaseAll(); });

    // mouse look
    L.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (this.canvas.requestPointerLock && !document.pointerLockElement) {
        this.lockMouse();
      }
      this.mouseDrag = true;
    });
    window.addEventListener('mouseup', () => { this.mouseDrag = false; });
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === this.canvas || this.mouseDrag) {
        this.camDX += e.movementX; this.camDY += e.movementY; this.camSource = 'mouse';
      }
    });
  }

  anyInput() { if (this.onAnyInput) this.onAnyInput(); }

  touchStart(e) {
    e.preventDefault();
    this.usedTouch = true;
    if (!this.enabled) return;
    for (const tt of e.changedTouches) {
      if (this.joyId === null && this.inJoyZone(tt.clientX, tt.clientY)) {
        this.joyId = tt.identifier;
        if (this.lay.mode === 'fixed') { this.joyCX = this.lay.cx; this.joyCY = this.lay.cy; }
        else { this.joyCX = tt.clientX; this.joyCY = tt.clientY; }
        this.joyX = 0; this.joyY = 0;
        this.showJoy(true);
        this.placeJoy(tt.clientX, tt.clientY);
        this.stickFrom(tt.clientX, tt.clientY);
      } else if (this.camId === null) {
        this.camId = tt.identifier; this.camLX = tt.clientX; this.camLY = tt.clientY;
      }
    }
    this.anyInput();
  }

  touchMove(e) {
    e.preventDefault();
    for (const tt of e.changedTouches) {
      if (tt.identifier === this.joyId) {
        this.stickFrom(tt.clientX, tt.clientY);
        this.placeJoy(tt.clientX, tt.clientY);
      } else if (tt.identifier === this.camId) {
        this.camDX += tt.clientX - this.camLX; this.camDY += tt.clientY - this.camLY;
        this.camSource = 'touch';
        this.camLX = tt.clientX; this.camLY = tt.clientY;
      }
    }
  }

  stickFrom(fx, fy) {
    const R = this.lay.R;
    let dx = fx - this.joyCX, dy = fy - this.joyCY;
    let d = Math.hypot(dx, dy);
    // floating stick: drag the base along if the thumb wanders too far
    if (this.lay.mode !== 'fixed' && d > R * 1.35) {
      const k = (d - R * 1.35) / d;
      this.joyCX += dx * k; this.joyCY += dy * k;
      dx = fx - this.joyCX; dy = fy - this.joyCY; d = Math.hypot(dx, dy);
    }
    let m = Math.min(1, d / R);
    m = m < DEAD ? 0 : Math.min(1, (m - DEAD) / 0.75);
    this.joyX = d > 0 ? dx / d * m : 0;
    this.joyY = d > 0 ? -dy / d * m : 0;
  }

  touchEnd(e) {
    e.preventDefault();
    for (const tt of e.changedTouches) {
      if (tt.identifier === this.joyId) { this.joyId = null; this.joyX = 0; this.joyY = 0; this.showJoy(false); this.recenter(); }
      else if (tt.identifier === this.camId) this.camId = null;
    }
  }

  recenter() {
    if (this.lay.mode !== 'fixed') return;
    this.joyCX = this.lay.cx; this.joyCY = this.lay.cy; this.placeJoy(this.joyCX, this.joyCY);
  }

  placeJoy(fx, fy) {
    const R = this.lay.R;
    const kx = Math.max(-R, Math.min(R, fx - this.joyCX));
    const ky = Math.max(-R, Math.min(R, fy - this.joyCY));
    const d = Math.hypot(kx, ky), lim = d > R ? R / d : 1;
    this.joyBase.style.transform = `translate(${this.joyCX}px, ${this.joyCY}px)`;
    this.joyKnob.style.transform = `translate(${this.joyCX + kx * lim}px, ${this.joyCY + ky * lim}px)`;
  }

  showJoy(on) { this.joyBase.classList.toggle('active', on); this.joyKnob.classList.toggle('active', on); }

  /** the mouse turns the camera (asked for on a click or a key; the browser may refuse for a moment after Esc: then the first click does it) */
  lockMouse() {
    if (!this.canvas.requestPointerLock || document.pointerLockElement) return;
    try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ }
  }
  releaseAll() {
    this.joyId = null; this.camId = null; this.jumpId = null;
    this.joyX = this.joyY = 0; this.jumpHeld = false; this.jumpPressed = false;
    this.camDX = this.camDY = 0;
    this.showJoy(false);
    this.recenter();
    this.jumpBtn.classList.remove('down');
  }

  // Combined stick in camera space: x right, y forward. Magnitude <= 1.
  getMove() {
    let x = this.joyX, y = this.joyY;
    const k = this.keys;
    let kx = 0, ky = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) ky += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) ky -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) kx += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) kx -= 1;
    if (kx || ky) {
      const walk = k.has('ShiftLeft') || k.has('ShiftRight') ? 0.45 : 1;
      const d = Math.hypot(kx, ky);
      x = kx / d * walk; y = ky / d * walk;
    }
    return { x, y };
  }

  consumeCamera() {
    const r = { dx: this.camDX, dy: this.camDY, src: this.camSource };
    this.camDX = 0; this.camDY = 0;
    return r;
  }
}
