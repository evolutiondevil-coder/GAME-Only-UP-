// Emotes and quick phrases in a multiplayer run: a button opens a small panel
// of eight; the choice shows as a bubble over your hero for everyone in the
// room (in each player's own language: only the key travels), and the hero
// waves or cheers. On a keyboard: keys 1-8. Under them, in a race or a
// battle: a hand up for a friend behind you (your flag for theirs, mp.js).
import { Vector3 } from 'three';

export const EMOTES = [
  { k: 'hi', e: '👋', anim: 'wave' },
  { k: 'here', e: '📍' },
  { k: 'wait', e: '✋', anim: 'wave' },
  { k: 'go', e: '🚀', anim: 'cheer' },
  { k: 'gg', e: '👏', anim: 'cheer' },
  { k: 'lol', e: '😂' },
  { k: 'oops', e: '😅' },
  { k: 'help', e: '🆘' },
];
export const EMOTE = Object.fromEntries(EMOTES.map((x) => [x.k, x]));
const GAP = 1.1;   // s between two emotes of one player

export class Emotes {
  /**
   * @param {object} o { btn, wheel, self: the bubble over your own hero, t, send(k), onLocal(k),
   *   hands(): the friends behind you that you may give a hand (your flag) to, [{ id, name, color, pg, wait }],
   *   or null where there is no such thing (the mode); hand(id): give it }
   */
  constructor(o) {
    this.o = o;
    this.last = -1e9;
    this.selfT = 0;
    this.vec = new Vector3();
    const w = o.wheel;
    w.innerHTML = EMOTES.map((x, i) => `<button data-k="${x.k}"><i>${x.e}</i><span></span><u>${i + 1}</u></button>`).join('')
      + '<div class="emo-hands"></div>';
    w.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      this.pick(b.dataset.k);
      this.close();
    }));
    // a hand up: one of the friends behind you (built anew each time the panel opens)
    this.handsEl = w.querySelector('.emo-hands');
    this.handsEl.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      const b = ev.target.closest('button[data-id]');
      if (!b || b.disabled || !o.hand) return;
      o.hand(+b.dataset.id);
      this.close();
    });
    o.btn.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.toggle(); });
    // a tap anywhere else closes the panel
    window.addEventListener('pointerdown', (ev) => { if (this.isOpen && !w.contains(ev.target) && ev.target !== o.btn) this.close(); }, true);
    // (after the controls are laid out again for the new size)
    window.addEventListener('resize', () => setTimeout(() => this.fitClock(), 80));
    this.labels();
  }

  labels() {
    this.o.wheel.querySelectorAll('button[data-k]').forEach((b) => { b.querySelector('span').textContent = this.o.t('emo_' + b.dataset.k); });
  }

  get isOpen() { return this.o.wheel.classList.contains('on'); }

  toggle() { if (this.isOpen) this.close(); else this.open(); }

  open() {
    const w = this.o.wheel, r = this.o.btn.getBoundingClientRect();
    this.labels();
    this.renderHands();
    w.classList.add('on');
    // under the button, its right edge under the button's (or above it, near the bottom of the screen)
    // (on a computer it is zoomed: its own measure is a smaller one than the screen's)
    const z = parseFloat(getComputedStyle(w).zoom) || 1, ww = w.offsetWidth * z, wh = w.offsetHeight * z;
    let x = Math.min(innerWidth - ww - 6, Math.max(6, r.right - ww));
    let y = r.bottom + 8;
    if (y + wh > innerHeight - 6) y = Math.max(6, r.top - wh - 8);
    w.style.left = x / z + 'px'; w.style.top = y / z + 'px';
  }

  close() { this.o.wheel.classList.remove('on'); }

  /** the row "give a hand": the friends behind you, or why there is nobody */
  renderHands() {
    const el = this.handsEl, list = this.o.hands ? this.o.hands() : null;
    el.style.display = list ? '' : 'none';
    if (!list) return;
    const t = this.o.t;
    const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    el.innerHTML = `<b>🤝 ${t('handT')}</b><small>${t(list.length ? 'handD' : 'handNone')}</small>`
      + list.map((p) => `<button data-id="${p.id}" style="--c:${p.color}"${p.wait ? ' disabled' : ''}><i></i><span>${esc(p.name)}</span><em>${p.wait ? '…' : p.pg + ' m'}</em></button>`).join('');
  }

  /** show / hide the button (in a multiplayer run only) */
  show(on) {
    this.o.btn.classList.toggle('hidden', !on);
    if (!on) { this.close(); this.o.self.classList.remove('on'); this.selfT = 0; }
    this.fitClock();
  }

  /** the run's clock moves left of the button where the button would cover it */
  fitClock() {
    const tr = document.querySelector('.hud-tr');
    if (!tr) return;
    tr.style.right = '';
    if (this.o.btn.classList.contains('hidden')) return;
    const b = this.o.btn.getBoundingClientRect(), c = tr.getBoundingClientRect();
    if (b.width && b.bottom > c.top && b.top < c.bottom && b.left < c.right + 6 && b.right > c.left - 6) {
      const z = parseFloat(getComputedStyle(tr).zoom) || 1;
      tr.style.right = ((innerWidth - b.left + 10) / z) + 'px';
    }
  }

  /** my emote: to the room, and over my own hero */
  pick(k) {
    const x = EMOTE[k];
    if (!x) return;
    const now = performance.now() / 1000;
    if (now - this.last < GAP) return;
    this.last = now;
    this.o.send(k);
    this.o.onLocal(k, x);
    this.bubble(k);
  }

  text(k) { const x = EMOTE[k]; return x ? `${x.e} ${this.o.t('emo_' + k)}` : ''; }

  bubble(k) {
    const el = this.o.self;
    el.textContent = this.text(k);
    el.classList.remove('on'); void el.offsetWidth;
    el.classList.add('on');
    this.selfT = 3.2;
  }

  /** every frame: the bubble over my own hero follows it on the screen */
  update(dt, camera, pos, top) {
    if (this.selfT <= 0) return;
    this.selfT -= dt;
    const el = this.o.self;
    if (this.selfT <= 0) { el.classList.remove('on'); return; }
    const v = this.vec.set(pos.x, pos.y + top, pos.z).project(camera);
    if (v.z > 1 || v.z < -1) { el.style.opacity = '0'; return; }
    el.style.opacity = '';
    const x = (v.x * 0.5 + 0.5) * innerWidth, y = (-v.y * 0.5 + 0.5) * innerHeight;
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  }
}
