// The start screen over the islands (MenuWorld.js): the way from island to
// island with a finger, the plate with the chosen map, the way of playing, the
// big orange button, and the few buttons round them. What it needs to know of a
// map it reads from what is saved: the map itself is loaded only by "Play".
import { ORDER } from './islands.js';
import { MAPS } from '../maps.js';

const $ = (id) => document.getElementById(id);
const N = ORDER.length;
const icon = (id) => `<svg class="ic"><use href="#i-${id}"/></svg>`;
const MODES = { normal: 'flag', hardcore: 'skull', practice: 'pin' };

/**
 * d: { mw(): the MenuWorld, t, tm(map, key): a text as that map says it, settings, save(), sound, fmtTime,
 *      runOf(map), progOf(map, run), best(map), done(map), play(kind), face(hero): its picture's address,
 *      faceNow(): the chosen hero's id, active(): the start screen is the one shown, cheer() }
 */
export function bindTitle(d) {
  const { t, settings, sound } = d;
  const pad = $('tm-pad'), labs = $('tm-labs'), plate = $('tm-plate');
  const name = (m) => t(MAPS[m].name);
  const picked = () => settings.map;
  const click = () => { sound.resume(); sound.click(); };

  // ------------------------------------------------------------ the names on the islands
  const labels = ORDER.map((m) => { const el = document.createElement('span'); el.className = 'lab'; labs.appendChild(el); return { m, el, on: false, k: '', w: 0, h: 0 }; });
  let boxes = [], boxT = 0;
  // (a name under the plate or a button is not shown)
  function measure() {
    boxes = [...document.querySelectorAll('#scr-title .solid')].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
    for (const l of labels) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
    boxT = 0.6;
  }
  function names(W, H) {
    const w = d.mw();
    labels.forEach((l, i) => {
      const p = w.label(i, W, H);
      let a = p ? Math.min(1, Math.max(0, (Math.abs(p.d) - 0.35) * 4)) * Math.min(1, Math.max(0, (2.6 - Math.abs(p.d)) * 3)) : 0;
      if (a > 0) {
        const hw = l.w / 2 + 5, hh = l.h / 2 + 4;
        if (p.x < hw || p.x > W - hw || boxes.some((r) => p.x + hw > r.left && p.x - hw < r.right && p.y + hh > r.top && p.y - hh < r.bottom)) a = 0;
      }
      const on = a > 0.02;
      if (on) l.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      const k = on ? a.toFixed(2) : '0';
      if (k !== l.k) { l.k = k; l.el.style.opacity = k; }
    });
  }

  // ------------------------------------------------------------ the plate
  const way = $('tm-way');
  way.innerHTML = '<s></s>' + Array.from({ length: 9 }, (_, i) => `<i style="left:${(i + 1) * 10}%"></i>`).join('') + '<img alt="" width="96" height="96" draggable="false">';
  let shown = '';
  function map() {
    const m = picked(), M = MAPS[m], r = d.runOf(m), done = d.done(m), best = d.best(m), at = r ? Math.min(M.len, Math.floor(d.progOf(m, r))) : 0;
    const nm = name(m);
    $('tm-map').textContent = nm;
    $('tm-map').className = nm.length > 14 ? 'xs' : nm.length > 11 ? 's' : '';
    const flag = done ? `<em class="dn">${icon('flag')}${done.n > 1 ? t('mcDoneN').replace('{n}', done.n) : t('mcDone')}${done.hard ? ' ☠' : ''}</em>` : '';
    const line = r ? `<b>${at} m</b> ${t('tOf').replace('{n}', M.len)}`
      : done && done.time ? t('mcRecord').replace('{t}', `<b>${d.fmtTime(done.time)}</b>`)
        : best > 0 ? `${t('best')} <b>${best} m</b>` : d.tm(m, 'map' + m[0].toUpperCase() + m.slice(1) + 'Sub');
    $('tm-sub').innerHTML = flag + `<span>${line}</span>`;
    // (where the hero is on the way: the climb that waits, or the best so far)
    const p = r ? at / M.len : done ? 1 : Math.min(1, best / M.len);
    way.style.setProperty('--p', (p * 100).toFixed(1) + '%');
    way.querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', p * 10 > i + 1));
    const face = d.face(settings.hero), img = way.querySelector('img');
    if (img.getAttribute('src') !== face) img.setAttribute('src', face);
    $('tm-style').classList.toggle('hidden', !M.two);
    if (M.two) document.querySelectorAll('#tm-style button').forEach((b) => { const on = b.dataset.v === (settings.world === 'neon' ? 'neon' : 'real'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    plate.setAttribute('aria-label', `${nm}: ${$('tm-sub').textContent}`);
    if (shown && shown !== m) { plate.classList.remove('sw'); void plate.offsetWidth; plate.classList.add('sw'); }
    shown = m;
    // the main action: on with the climb if there is one, else play
    $('btn-continue').classList.toggle('hidden', !r); $('btn-fresh').classList.toggle('hidden', !r); $('btn-new').classList.toggle('hidden', !!r);
    if (r) $('continue-info').textContent = t('tFrom').replace('{n}', at) + (r.mode && r.mode !== 'normal' ? ' · ' + t(r.mode) : '');
    $('new-info').textContent = t(settings.mode);
    const md = $('btn-mode');
    if (md.dataset.m !== settings.mode) { md.dataset.m = settings.mode; md.querySelector('use').setAttribute('href', '#i-' + MODES[settings.mode]); }
    $('mode-name').textContent = t(settings.mode);
    document.querySelectorAll('#mode-pop button').forEach((b) => {
      const on = b.dataset.mode === settings.mode, k = b.dataset.mode;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      b.querySelector('small').textContent = d.tm(m, k === 'normal' ? 'normalDesc' : k === 'hardcore' ? 'hardcoreDesc' : 'practiceDesc');
    });
    boxT = 0;
  }
  function refresh() {
    for (const l of labels) { const h = `${name(l.m)}${d.done(l.m) ? '<em></em>' : ''}`; if (l.html !== h) { l.html = h; l.el.innerHTML = h; } }
    map();
  }

  // ------------------------------------------------------------ the two little sheets
  let pop = null;
  const btnOf = { 'mode-pop': 'btn-mode', 'more-pop': 'btn-more' };
  function sheet(id) {
    if (pop) { $(pop).classList.remove('on'); $(btnOf[pop]).setAttribute('aria-expanded', 'false'); }
    pop = pop === id ? null : id;
    if (pop) { $(pop).classList.add('on'); $(btnOf[pop]).setAttribute('aria-expanded', 'true'); }
  }
  for (const id in btnOf) $(btnOf[id]).addEventListener('click', () => { click(); sheet(id); });
  // (a tap beside it, or on one of its lines, closes it)
  document.addEventListener('pointerdown', (e) => { if (pop && !e.target.closest('.pop, #' + btnOf[pop])) sheet(pop); }, true);
  $('more-pop').addEventListener('click', (e) => { if (pop && e.target.closest('button')) sheet(pop); });
  document.querySelectorAll('#mode-pop button').forEach((b) => b.addEventListener('click', () => { click(); settings.mode = b.dataset.mode; d.save(); map(); sheet('mode-pop'); }));

  // ------------------------------------------------------------ from island to island
  const step = (k) => { const w = d.mw(); if (w.drag) return; click(); w.go(w.cur + k); };
  $('tm-prev').addEventListener('click', () => step(-1));
  $('tm-next').addEventListener('click', () => step(1));
  document.querySelectorAll('#tm-style button').forEach((b) => b.addEventListener('click', () => {
    if (b.classList.contains('on')) return;
    click(); settings.world = b.dataset.v; settings.cityV = 1; d.save();
    d.mw().build(ORDER.indexOf(picked()));
    map();
  }));
  // (how far a finger goes for one island)
  const span = () => (innerWidth < innerHeight ? innerWidth * 0.5 : Math.min(innerWidth * 0.36, innerHeight * 0.8));
  let drag = null;
  pad.addEventListener('pointerdown', (e) => {
    if (drag || (e.button && e.pointerType === 'mouse')) return;
    drag = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, t: performance.now(), v: 0, on: false };
    try { pad.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  pad.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.on && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
    const now = performance.now(), dx = (e.clientX - drag.x) / span(), dt = Math.max(8, now - drag.t) / 1000;
    if (!drag.on) { drag.on = true; pad.classList.add('drag'); }
    d.mw().pull(dx);
    drag.v = drag.v * 0.6 + (dx / dt) * 0.4; drag.x = e.clientX; drag.t = now;
  });
  const up = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const g = drag, w = d.mw(); drag = null; pad.classList.remove('drag');
    if (g.on) { const was = w.cur; w.release(performance.now() - g.t > 90 ? 0 : Math.max(-6, Math.min(6, g.v))); sound.resume(); if (w.cur !== was) sound.click(); return; }
    if (e.type !== 'pointerup') return;
    const h = w.hit(e.clientX, e.clientY, innerWidth, innerHeight);
    if (!h) return;
    if (h.hero) { sound.resume(); d.cheer(); return; }
    const k = Math.round(h.d); if (k) step(k);
  };
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  // (a mouse: a hand over an island that can be gone to)
  let overT = 0;
  pad.addEventListener('pointermove', (e) => { const now = performance.now(); if (drag || e.pointerType !== 'mouse' || now - overT < 60) return; overT = now; const h = d.mw().hit(e.clientX, e.clientY, innerWidth, innerHeight); pad.style.cursor = h && (h.hero || Math.round(h.d)) ? 'pointer' : ''; });
  let wheel = 0;
  pad.addEventListener('wheel', (e) => { const now = performance.now(), v = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(v) < 4 || now - wheel < 260) return; wheel = now; step(Math.sign(v)); }, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (!d.active() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
    if (e.code === 'ArrowLeft') step(-1); else if (e.code === 'ArrowRight') step(1);
    else if (e.code === 'Escape' && pop) sheet(pop);
    else if ((e.code === 'Enter' || e.code === 'Space') && !(e.target && e.target.closest && e.target.closest('button, [role=button]'))) { e.preventDefault(); click(); d.play(d.runOf(picked()) ? 'continue' : 'new'); }
  });

  return {
    refresh, map, name,
    /** the hero went to another island */
    pick(m) { settings.map = m; d.save(); map(); },
    /** go there (from another screen) */
    to(m) { d.mw().choose(m, true); if (settings.map !== m) { settings.map = m; d.save(); } map(); },
    frame(dt, W, H) { if ((boxT -= dt) <= 0) measure(); names(W, H); },
    /** the back button of a phone */
    back() { if (!pop) return false; sheet(pop); return true; },
    close() { if (pop) sheet(pop); drag = null; },
  };
}
