// Touch control layout: where the joystick, jump, pause, practice-point and
// emote (multiplayer) buttons sit, how big they are and how see-through. Positions are fractions
// of the screen (button centres), so a layout carries over between phones.
// The editor lets the player drag every control and resize it.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const BASE = { jump: 92, pause: 46, pcp: 64, emo: 50, joy: 124 }; // px at size 1 on a 390 px tall screen
export const JOY_R = 58;                                          // stick travel at size 1

export function defaultLayout() {
  return {
    v: 1,
    opacity: 1,
    joy: { x: 0.17, y: 0.68, s: 1, mode: 'float', zoneW: 0.42, zoneH: 1 },
    jump: { x: 0.9, y: 0.78, s: 1 },
    pause: { x: 0.955, y: 0.09, s: 1 },
    pcp: { x: 0.76, y: 0.83, s: 1 },
    emo: { x: 0.885, y: 0.09, s: 1 },
  };
}

export function sanitizeLayout(L) {
  const d = defaultLayout();
  if (!L || L.v !== 1) return d;
  const out = { v: 1, opacity: clamp(+L.opacity || 1, 0.2, 1) };
  for (const k of ['joy', 'jump', 'pause', 'pcp', 'emo']) {
    const a = L[k] || {}, b = d[k];
    out[k] = { ...b };
    for (const f of ['x', 'y']) if (Number.isFinite(a[f])) out[k][f] = clamp(a[f], 0, 1);
    if (Number.isFinite(a.s)) out[k].s = clamp(a.s, 0.6, 1.7);
  }
  const j = L.joy || {};
  out.joy.mode = j.mode === 'fixed' ? 'fixed' : 'float';
  if (Number.isFinite(j.zoneW)) out.joy.zoneW = clamp(j.zoneW, 0.25, 0.6);
  if (Number.isFinite(j.zoneH)) out.joy.zoneH = clamp(j.zoneH, 0.35, 1);
  return out;
}

// bigger phones get slightly bigger controls, small ones slightly smaller
export const screenFactor = () => clamp(Math.min(innerWidth, innerHeight) / 390, 0.84, 1.18);

let safe = null;
export function safeInsets() {
  if (safe) return safe;
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(d);
  const cs = getComputedStyle(d);
  safe = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  d.remove();
  setTimeout(() => { safe = null; }, 1000); // re-read after rotations
  return safe;
}

// centre of a control in pixels, kept fully on screen (and clear of cut-outs)
export function centerOf(it, size) {
  const W = innerWidth, H = innerHeight, s = safeInsets(), m = 4;
  return {
    x: clamp(it.x * W, s.l + size / 2 + m, W - s.r - size / 2 - m),
    y: clamp(it.y * H, s.t + size / 2 + m, H - s.b - size / 2 - m),
  };
}

// Put the in-game controls where the layout says.
export function applyLayout(L, els, input) {
  const f = screenFactor();
  const put = (el, it, base) => {
    const sz = Math.round(base * it.s * f);
    const c = centerOf(it, sz);
    Object.assign(el.style, { left: (c.x - sz / 2) + 'px', top: (c.y - sz / 2) + 'px', right: 'auto', bottom: 'auto', width: sz + 'px', height: sz + 'px', opacity: L.opacity });
  };
  put(els.jump, L.jump, BASE.jump);
  put(els.pause, L.pause, BASE.pause);
  put(els.pcp, L.pcp, BASE.pcp);
  if (els.emo) put(els.emo, L.emo, BASE.emo);
  const js = L.joy.s * f;
  const bs = Math.round(BASE.joy * js), ks = Math.round(58 * js);
  Object.assign(els.joyBase.style, { width: bs + 'px', height: bs + 'px', margin: `${-bs / 2}px 0 0 ${-bs / 2}px` });
  Object.assign(els.joyKnob.style, { width: ks + 'px', height: ks + 'px', margin: `${-ks / 2}px 0 0 ${-ks / 2}px` });
  document.body.style.setProperty('--ctl-op', L.opacity);
  const c = centerOf(L.joy, bs);
  input.setLayout({ mode: L.joy.mode, zoneW: L.joy.zoneW, zoneH: L.joy.zoneH, cx: c.x, cy: c.y, R: JOY_R * js, opacity: L.opacity });
}

// ------------------------------------------------------------------ editor
export class LayoutEditor {
  constructor(root, { t, onChange }) {
    this.root = root; this.t = t; this.onChange = onChange;
    this.items = {};
    root.querySelectorAll('.lay-item').forEach((el) => { this.items[el.dataset.k] = el; this.bindItem(el); });
    this.zone = root.querySelector('#lay-zone');
    this.panel = root.querySelector('#lay-panel');
    const $ = (id) => root.querySelector('#' + id);
    this.size = $('lay-size'); this.op = $('lay-op'); this.zw = $('lay-zonew'); this.zh = $('lay-zoneh');
    this.size.addEventListener('input', () => { this.L[this.sel].s = +this.size.value; this.render(); });
    this.op.addEventListener('input', () => { this.L.opacity = +this.op.value; this.render(); });
    this.zw.addEventListener('input', () => { this.L.joy.zoneW = +this.zw.value; this.render(); });
    this.zh.addEventListener('input', () => { this.L.joy.zoneH = +this.zh.value; this.render(); });
    root.querySelectorAll('#lay-joymode button').forEach((b) => b.addEventListener('click', () => { this.L.joy.mode = b.dataset.v; this.render(); }));
    this.sel = 'jump';
  }

  open(L) { this.L = sanitizeLayout(JSON.parse(JSON.stringify(L))); this.select('jump'); }
  reset() { this.L = defaultLayout(); this.render(); }

  select(k) { this.sel = k; this.render(); }

  bindItem(el) {
    const k = el.dataset.k;
    let id = null, sx = 0, sy = 0, ox = 0, oy = 0, moved = false;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      id = e.pointerId; moved = false;
      try { el.setPointerCapture(id); } catch { /* ignore */ }
      sx = e.clientX; sy = e.clientY;
      const it = this.L[k]; ox = it.x; oy = it.y;
      this.select(k);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      if (k === 'joy' && this.L.joy.mode === 'float') return; // a floating stick appears under the thumb
      moved = true;
      const it = this.L[k];
      it.x = clamp(ox + dx / innerWidth, 0, 1);
      it.y = clamp(oy + dy / innerHeight, 0, 1);
      this.render();
    });
    const up = (e) => { if (e.pointerId === id) id = null; };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  render() {
    const L = this.L, f = screenFactor(), W = innerWidth, H = innerHeight;
    for (const [k, el] of Object.entries(this.items)) {
      const it = L[k];
      const sz = Math.round(BASE[k] * it.s * f);
      let c = centerOf(it, sz);
      if (k === 'joy' && L.joy.mode === 'float') c = { x: L.joy.zoneW * W * 0.5, y: H - Math.min(L.joy.zoneH * H * 0.5, H * 0.3) };
      el.style.left = c.x + 'px'; el.style.top = c.y + 'px';
      const inner = el.firstElementChild;
      inner.style.width = inner.style.height = sz + 'px';
      inner.style.opacity = L.opacity;
      el.classList.toggle('sel', k === this.sel);
    }
    this.zone.style.width = (L.joy.zoneW * 100) + '%';
    this.zone.style.height = (L.joy.zoneH * 100) + '%';
    const it = L[this.sel];
    this.size.value = it.s;
    this.root.querySelector('#lay-size-v').textContent = Math.round(it.s * 100) + '%';
    this.op.value = L.opacity;
    this.zw.value = L.joy.zoneW; this.zh.value = L.joy.zoneH;
    this.root.querySelectorAll('#lay-joymode button').forEach((b) => b.classList.toggle('on', b.dataset.v === L.joy.mode));
    const names = { joy: 'ctlJoy', jump: 'ctlJump', pause: 'ctlPause', pcp: 'ctlPoint', emo: 'ctlEmo' };
    this.root.querySelector('#lay-sel').textContent = this.t(names[this.sel]);
    this.panel.classList.toggle('joy', this.sel === 'joy');
    this.root.querySelector('#lay-hint').textContent = this.t(this.sel === 'joy' && L.joy.mode === 'float' ? 'layFloatHint' : 'layHint');
    // keep the panel away from the control being edited
    const selY = this.sel === 'joy' && L.joy.mode === 'float' ? 0.7 : it.y;
    this.panel.classList.toggle('low', selY < 0.5);
    this.fitPanel();
    if (this.onChange) this.onChange(L);
  }

  fitPanel() {
    const p = this.panel;
    p.style.transform = 'translateX(-50%)';
    const h = p.getBoundingClientRect().height, max = innerHeight * 0.56;
    const s = Math.min(1, max / h);
    if (s < 1) p.style.transform += ` scale(${s})`;
  }
}
