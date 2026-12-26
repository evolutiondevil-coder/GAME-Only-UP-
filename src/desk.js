// The game on a computer: a mouse and a keyboard instead of fingers.
// Everything is drawn bigger the bigger the window is (--dz, see the end of
// style.css), the windows are walked through with the arrows, and the main
// buttons say which key they are on.

const mq = (q) => matchMedia(q).matches;
// (a laptop whose screen can be touched is still a computer: it has a mouse first)
const mouse = mq('(pointer: fine)') && mq('(hover: hover)') && !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
export const isTouch = !mouse && (mq('(pointer: coarse)') || 'ontouchstart' in window);
export const desk = !isTouch;

/** how much bigger the windows and the signs in the game are on this window: 1 on a small one */
export function deskScale(w = innerWidth, h = innerHeight) {
  return Math.round(Math.max(1, Math.min(w / 1100, h / 610, 3.4)) * 100) / 100;
}
export function deskFit() { if (desk) document.body.style.setProperty('--dz', deskScale()); }

const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const typing = (e) => !!e && (e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || (e.tagName === 'INPUT' && !/checkbox|radio|button|range/.test(e.type)));

/** the button nearest to `from` in a direction, of the list of boxes; -1: none (kept apart for the tests) */
export function nearest(from, boxes, [dx, dy]) {
  const mid = (r) => [(r.left + r.right) / 2, (r.top + r.bottom) / 2], [x, y] = mid(from);
  let best = -1, bd = Infinity;
  boxes.forEach((r, i) => {
    const [cx, cy] = mid(r);
    // along: from edge to edge; across: how far it is off the line (none when they overlap)
    const along = dx ? (dx > 0 ? r.left - from.right : from.left - r.right) : dy > 0 ? r.top - from.bottom : from.top - r.bottom;
    const way = dx ? (cx - x) * dx : (cy - y) * dy;
    if (way < 3 || along < -6) return;
    const off = dx ? Math.max(0, r.top - from.bottom, from.top - r.bottom) : Math.max(0, r.left - from.right, from.left - r.right);
    const slant = dx ? Math.abs(cy - y) : Math.abs(cx - x);
    const d = Math.max(0, along) + off * 3 + slant * 0.15;
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

/** the arrows go from button to button in an open window; own(screen): that screen has its own arrows now */
export function bindKeys(own) {
  if (!desk) return;
  window.addEventListener('keydown', (e) => {
    // (a key held down presses a button once)
    if (e.repeat && (e.code === 'Enter' || e.code === 'Space') && !typing(e.target)) { if (e.target.closest && e.target.closest('button, [role=button]')) e.preventDefault(); return; }
    const dir = ARROWS[e.code], a = document.activeElement;
    if (!dir || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typing(a) || (a && a.type === 'range' && dir[0])) return;
    const scr = document.querySelector('#upd.on') || document.querySelector('.screen.on');
    if (!scr) return;
    const pop = scr.querySelector('.pop.on');
    if (!pop && own(scr.id)) return;
    if (pop && scr.id === 'scr-title' && dir[0]) return;   // (left and right are the islands')
    const list = [...(pop || scr).querySelectorAll('button, input, [role=button]')].filter((el) => !el.disabled && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden');
    if (!list.length) return;
    e.preventDefault();
    let to = null;
    if (a && a !== document.body && list.includes(a)) {
      const rest = list.filter((el) => el !== a), i = nearest(a.getBoundingClientRect(), rest.map((el) => el.getBoundingClientRect()), dir);
      to = i < 0 ? null : rest[i];
    } else to = (!pop && scr.querySelector('.btn.primary:not(.hidden)')) || list[0];
    if (to && to.offsetParent !== null) { to.focus({ focusVisible: true }); to.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  });
}

/** a window opened: Enter presses its main button (for a question: the careful answer) */
export function deskFocus(id) {
  if (!desk) return;
  const a = document.activeElement;
  if (a && a !== document.body && a.blur) a.blur();
  if (!id || /title|heroes|day|nick/.test(id)) return;
  const s = document.getElementById(id), b = s && (id === 'scr-confirm' || id === 'scr-give' ? s.querySelector('.btn:not(.primary):not(.hidden)') : s.querySelector('.btn.primary:not(.hidden)'));
  if (b && b.offsetParent !== null) b.focus({ preventScroll: true });
}
