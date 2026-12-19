// The world's leaderboards: one for each map and mode, the fastest climbs of
// everyone with an account (the best time kept on the server from the synced
// records); and one of the most points ever collected (the experience, with
// the level and its title). Opened from the menu (the map in play) and from the results.
import { levelOf, titleOf } from './cosmetics.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const BOARD_MAPS = ['tower', 'city', 'river', 'sky', 'house', 'volcano', 'jungle', 'town', 'gym'];
const NAME = { tower: 'mapTower', city: 'mapCity', river: 'mapRiver', sky: 'mapSky', house: 'mapHouseS', volcano: 'mapVolcanoS', jungle: 'mapJungleS', town: 'mapTownS', gym: 'mapGymS' };
export const mapName = (t, m) => t(NAME[m] || m);
const KEEP = 60000;   // a list shown again within a minute is not asked for again

/** a time with tenths: 4:07.3, 1:02:07.3 */
export function fmtRace(s) {
  const d = Math.round(s * 10), h = Math.floor(d / 36000), m = Math.floor(d / 600) % 60, x = Math.floor(d / 10) % 60;
  const ss = String(x).padStart(2, '0') + '.' + (d % 10);
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** d: { account, t, getLang, showScreen, sound, fitUI, map, toTitle, xp() } */
export function bindBoard(d) {
  const { account: A, t } = d;
  let map = d.map, mode = 'normal', kind = 'time', back = 'scr-title', ask = 0;
  const fmtPts = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const cache = new Map();
  const dateOf = (ms) => new Date(ms).toLocaleDateString(d.getLang() === 'bg' ? 'bg-BG' : 'en-GB', { day: 'numeric', month: 'short' });

  // the map chips (built once; the names follow the language in fill)
  const maps = $('top-maps');
  maps.innerHTML = BOARD_MAPS.map((m) => `<button data-v="${m}"></button>`).join('');
  maps.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.v === map) return;
    d.sound.click(); map = b.dataset.v; load();
  });
  $('top-mode').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.v === mode) return;
    d.sound.click(); mode = b.dataset.v; load();
  });
  $('top-kind').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.v === kind) return;
    d.sound.click(); kind = b.dataset.v; load();
  });
  $('btn-top-back').addEventListener('click', (e) => { e.preventDefault(); d.sound.click(); leave(); });

  function chips() {
    for (const b of $('top-kind').children) b.classList.toggle('on', b.dataset.v === kind);
    document.querySelector('.top-panel').classList.toggle('xp', kind === 'xp');
    for (const b of maps.children) { b.textContent = mapName(t, b.dataset.v); b.classList.toggle('on', b.dataset.v === map); }
    for (const b of $('top-mode').children) b.classList.toggle('on', b.dataset.v === mode);
    const on = maps.querySelector('.on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const row = (r, me) => {
    const lv = levelOf(r.xp || 0).lv;
    if (kind === 'xp') {
      // the points: the level and its title beside them
      return `<div class="top-row${r.n <= 3 ? ' p' + r.n : ''}${me ? ' me' : ''}"><b class="rk">${r.n}</b>`
        + `<span class="nk"><b>${esc(r.nick)}</b><small>${esc(titleOf(lv, d.getLang()))}</small></span>`
        + `<b class="pt">${fmtPts(r.xp || 0)}</b><span class="lvb"><small>${t('lvShort')}</small>${lv}</span></div>`;
    }
    return `<div class="top-row${r.n <= 3 ? ' p' + r.n : ''}${me ? ' me' : ''}"><b class="rk">${r.n}</b>`
      + `<span class="nk"><b>${esc(r.nick)}</b><small>${t('lvShort')} ${lv}</small></span>`
      + `<b class="tm">${fmtRace(r.t)}</b><small class="dt">${r.at ? dateOf(r.at) : ''}</small></div>`;
  };
  function show(b) {
    const list = $('top-list'), note = $('top-note'), meBox = $('top-me');
    meBox.innerHTML = '';
    if (b === 'wait') { list.innerHTML = `<p class="top-empty">${t('topWait')}</p>`; note.textContent = ''; return; }
    if (!b) { list.innerHTML = `<p class="top-empty">${t(A.url ? 'topOffline' : 'topNoServer')}</p>`; note.textContent = ''; return; }
    list.innerHTML = b.rows.length ? b.rows.map((r) => row(r, r.me)).join('') : `<p class="top-empty">${t(kind === 'xp' ? 'topEmptyXp' : 'topEmpty')}</p>`;
    list.scrollTop = 0;
    let n = t('topTotal').replace('{n}', b.total);
    if (A.ban) n = t('topBanned');
    else if (!b.me && A.linked) n += ' · ' + t(kind === 'xp' ? 'topNotYouXp' : 'topNotYou');
    else if (!A.linked) n += ' · ' + t('topNoAcc');
    note.textContent = n;
    pin(b);
  }
  // the player's own place under the list, when it is not in sight (the first
  // places stay in view; the own row is never hidden below them)
  let last = null;
  function pin(b) {
    last = b;
    const list = $('top-list'), meBox = $('top-me'), mine = list.querySelector('.me');
    let seen = false;
    if (mine) { const r = mine.getBoundingClientRect(), l = list.getBoundingClientRect(); seen = r.top >= l.top - 2 && r.bottom <= l.bottom + 2; }
    const want = !!(b && b.me) && !seen;
    if (want === !!meBox.firstChild) return;
    meBox.innerHTML = want ? `<small>${t('topYou')}</small>` + row({ ...b.me, nick: A.nick, xp: kind === 'xp' ? b.me.xp : d.xp(), at: (mine && b.rows.find((r) => r.me) || {}).at || 0 }, true) : '';
  }
  $('top-list').addEventListener('scroll', () => { if (last) pin(last); }, { passive: true });
  async function load() {
    chips();
    const k = kind === 'xp' ? 'xp' : map + '/' + mode, c = cache.get(k), my = ++ask;
    if (c && Date.now() - c.at < KEEP) { show(c.b); return; }
    show('wait');
    const b = await A.top(kind === 'xp' ? 'xp' : map, mode);
    if (my !== ask) return;
    if (b) cache.set(k, { b, at: Date.now() });
    show(b);
    if (d.fitUI) d.fitUI();
    pin(b);
  }
  /** open on a map and mode (or o.kind 'xp': the points), coming back to `from` */
  async function open(o = {}) {
    if (o.kind) kind = o.kind === 'xp' ? 'xp' : 'time';
    map = BOARD_MAPS.includes(o.map) ? o.map : d.map;
    mode = o.mode === 'hardcore' ? 'hardcore' : 'normal';
    back = o.from || 'scr-title';
    d.showScreen('scr-top');
    // a new time waiting to be synced goes up first (else the list misses it)
    if (A.timer && A.linked) {
      clearTimeout(A.timer); A.timer = 0;
      show('wait'); chips();
      await A.sync();
      cache.clear();
    }
    load();
  }
  function leave() { if (back === 'scr-title') d.toTitle(); else d.showScreen(back); }
  /** after a finish: the place in the world, once the time is up */
  async function placeAfterWin(mapId, md, el) {
    el.textContent = '';
    if (!A.linked || A.ban) return;
    await A.sync();
    cache.clear();
    const b = await A.top(mapId, md, 3);
    if (!b || !b.me) return;
    el.textContent = t('topPlace').replace('{n}', b.me.n).replace('{t}', b.total);
  }
  function back_() {
    if (!$('scr-top').classList.contains('on')) return '';
    leave(); return 'handled';
  }
  return { open, back: back_, placeAfterWin, forget: () => cache.clear() };
}
