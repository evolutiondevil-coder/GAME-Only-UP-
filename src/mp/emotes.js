// Emotes and quick phrases in a multiplayer run: a button opens a small panel
// of eight; the choice shows as a bubble over your hero for everyone in the
// room (in each player's own language: only the key travels), and the hero
// waves or cheers. On a keyboard: keys 1-8.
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
   * @param {object} o { btn, wheel, self: the bubble over your own hero, t, send(k), onLocal(k) }
   */
  constructor(o) {
    this.o = o;
    this.last = -1e9;
    this.selfT = 0;
    this.vec = new Vector3();
    const w = o.wheel;
    w.innerHTML = EMOTES.map((x, i) => `<button data-k="${x.k}"><i>${x.e}</i><span></span><u>${i + 1}</u></button>`).join('');
    w.querySelectorAll('button').forEach((b) => b.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      this.pick(b.dataset.k);
      this.close();
    }));
    o.btn.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); this.toggle(); });
    // a tap anywhere else closes the panel
    window.addEventListener('pointerdown', (ev) => { if (this.isOpen && !w.contains(ev.target) && ev.target !== o.btn) this.close(); }, true);
    // (after the controls are laid out again for the new size)
    window.addEventListener('resize', () => setTimeout(() => this.fitClock(), 80));
    this.labels();
  }

  labels() {
    this.o.wheel.querySelectorAll('button').forEach((b) => { b.querySelector('span').textContent = this.o.t('emo_' + b.dataset.k); });
  }

  get isOpen() { return this.o.wheel.classList.contains('on'); }

  toggle() { if (this.isOpen) this.close(); else this.open(); }

  open() {
    const w = this.o.wheel, r = this.o.btn.getBoundingClientRect();
    this.labels();
    w.classList.add('on');
    // under the button, its right edge under the button's (or above it, near the bottom of the screen)
    const ww = w.offsetWidth, wh = w.offsetHeight;
    let x = Math.min(innerWidth - ww - 6, Math.max(6, r.right - ww));
    let y = r.bottom + 8;
    if (y + wh > innerHeight - 6) y = Math.max(6, r.top - wh - 8);
    w.style.left = x + 'px'; w.style.top = y + 'px';
  }

  close() { this.o.wheel.classList.remove('on'); }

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
