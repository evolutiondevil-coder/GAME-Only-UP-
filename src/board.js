// The world's leaderboards: one for each map and mode, the fastest climbs of
// everyone with an account (the best time kept on the server from the synced
// records); one of the most points ever collected (the experience, with
// the level and its title); and of the most km travelled and time played. Opened from the menu (the map in play) and from the results.
import { levelOf, titleOf } from './cosmetics.js';
import { ACH } from './achievements.js';
import { HEROES } from './characters.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const BOARD_MAPS = ['tower', 'city', 'river', 'sky', 'house', 'volcano', 'jungle', 'town', 'peak', 'market', 'book', 'fair', 'station', 'gym'];
const NAME = { tower: 'mapTower', city: 'mapCity', river: 'mapRiver', sky: 'mapSky', house: 'mapHouseS', volcano: 'mapVolcanoS', jungle: 'mapJungleS', town: 'mapTownS', peak: 'mapPeakS', market: 'mapMarketS', book: 'mapBookS', fair: 'mapFairS', station: 'mapStationS', gym: 'mapGymS' };
export const mapName = (t, m) => t(NAME[m] || m);
const KEEP = 60000;
const KINDS = ['time', 'xp', 'walk', 'ptime'];   // the fastest; the most points, km, hours   // a list shown again within a minute is not asked for again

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
  const fmtDist = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 100000 ? 1 : 0).replace('.', d.getLang() === 'bg' ? ',' : '.')} km`);
  const fmtHours = (s) => {
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return h ? `${fmtPts(h)} ${t('tpH')} ${m} ${t('tpM')}` : `${m} ${t('tpM')}`;
  };
  // a board of the most (points, km, time): how much, shown
  const amount = (r) => (kind === 'walk' ? fmtDist(r.v || 0) : kind === 'ptime' ? fmtHours(r.v || 0) : fmtPts(r.xp || 0));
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
    document.querySelector('.top-panel').classList.toggle('xp', kind !== 'time');
    for (const b of maps.children) { b.textContent = mapName(t, b.dataset.v); b.classList.toggle('on', b.dataset.v === map); }
    for (const b of $('top-mode').children) b.classList.toggle('on', b.dataset.v === mode);
    const on = maps.querySelector('.on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const row = (r, me) => {
    const lv = levelOf(r.xp || 0).lv;
    if (kind !== 'time') {
      // the points (km, time): the level and its title beside them
      return `<div class="top-row${r.n <= 3 ? ' p' + r.n : ''}${me ? ' me' : ''}" data-n="${esc(r.nick)}"><b class="rk">${r.n}</b>`
        + `<span class="nk"><b>${esc(r.nick)}</b><small>${esc(titleOf(lv, d.getLang()))}</small></span>`
        + `<b class="pt">${amount(r)}</b><span class="lvb"><small>${t('lvShort')}</small>${lv}</span></div>`;
    }
    return `<div class="top-row${r.n <= 3 ? ' p' + r.n : ''}${me ? ' me' : ''}" data-n="${esc(r.nick)}"><b class="rk">${r.n}</b>`
      + `<span class="nk"><b>${esc(r.nick)}</b><small>${t('lvShort')} ${lv}</small></span>`
      + `<b class="tm">${fmtRace(r.t)}</b><small class="dt">${r.at ? dateOf(r.at) : ''}</small></div>`;
  };
  function show(b) {
    const list = $('top-list'), note = $('top-note'), meBox = $('top-me');
    meBox.innerHTML = '';
    if (b === 'wait') { list.innerHTML = `<p class="top-empty">${t('topWait')}</p>`; note.textContent = ''; return; }
    if (!b) { list.innerHTML = `<p class="top-empty">${t(A.url ? 'topOffline' : 'topNoServer')}</p>`; note.textContent = ''; return; }
    list.innerHTML = b.rows.length ? b.rows.map((r) => row(r, r.me)).join('') : `<p class="top-empty">${t(kind === 'xp' ? 'topEmptyXp' : kind === 'time' ? 'topEmpty' : 'topEmptySt')}</p>`;
    list.scrollTop = 0;
    let n = t('topTotal').replace('{n}', b.total);
    if (A.ban) n = t('topBanned');
    else if (!b.me && A.linked) n += ' · ' + t(kind !== 'time' ? 'topNotYouXp' : 'topNotYou');
    else if (!A.linked) n += ' · ' + t('topNoAcc');
    if (b.rows.length) n += ' · ' + t('topTapHint');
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
  // ------------------------------------------------ a player's card (a row tapped)
  const profs = new Map();   // nickname -> { b, at } (a card seen again within a minute: not asked for again)
  const card = $('tp-card'), cardBox = $('top-prof');
  let cardAsk = 0;
  const lang = () => d.getLang();
  const heroName = (id) => { const h = HEROES.find((x) => x.id === id); return h ? h.name[lang()] || h.name.en : ''; };
  const tile = (ic, v, k, wide) => `<div class="tp-t${wide ? ' w' : ''}"><i>${ic}</i><b>${v}</b><small>${t(k)}</small></div>`;
  function cardHtml(nick, b) {
    if (b === 'wait' || !b || b === 'none') {
      const msg = b === 'wait' ? t('topWait') : b === 'none' ? t('tpNone') : t('topOffline');
      return `<div class="tp-head"><span class="tp-nk"><b>${esc(nick)}</b></span><button class="tp-x" aria-label="${t('back')}">✕</button></div><p class="top-empty">${msg}</p>`;
    }
    const L = levelOf(b.xp || 0), st = b.stats || {}, maps = b.maps || {};
    const ids = new Set(b.ach || []), won = ACH.filter((a) => ids.has(a.id)).length;
    const done = BOARD_MAPS.filter((m) => maps[m] & 1).length, hard = BOARD_MAPS.filter((m) => maps[m] & 2).length;
    const since = b.since ? new Date(b.since).toLocaleDateString(lang() === 'bg' ? 'bg-BG' : 'en-GB', { month: 'long', year: 'numeric' }) : '';
    const pct = Math.round(Math.max(0, Math.min(1, L.need ? L.into / L.need : 1)) * 100);
    return `<div class="tp-head"><span class="tp-lv"><small>${t('lvShort')}</small>${L.lv}</span>`
      + `<span class="tp-nk"><b>${esc(b.nick)}</b><small>${esc(titleOf(L.lv, lang()))}</small></span><button class="tp-x" aria-label="${t('back')}">✕</button></div>`
      + `<div class="tp-xp"><span>⭐ <b>${fmtPts(b.xp || 0)}</b> ${t('tpPts')}</span><span class="tp-bar"><i style="width:${pct}%"></i></span></div>`
      + `<div class="tp-maps">${BOARD_MAPS.map((m) => `<span class="${maps[m] ? 'on' : ''}">${maps[m] & 2 ? '☠ ' : maps[m] ? '✓ ' : ''}${esc(mapName(t, m))}</span>`).join('')}</div>`
      + `<div class="tp-grid">`
      + tile('🏁', `${done} / ${BOARD_MAPS.length}${hard ? ` <em>☠ ${hard}</em>` : ''}`, 'tpMaps')
      + tile('🥾', fmtDist(st.walk || 0), 'tpWalk')
      + tile('⛰️', fmtDist(st.dist || 0), 'tpDist')
      + tile('⏱', fmtHours(st.ptime || 0), 'tpTime')
      + tile('🏆', `${won} / ${ACH.length}`, 'tpAch')
      + tile('🤸', fmtPts(st.tricks || 0), 'tpTricks')
      + tile('🔥', fmtPts(st.series || 0), 'tpSeries')
      + tile('🦘', fmtPts(st.jumps || 0), 'tpJumpsT')
      + tile('🦸', esc(heroName(b.fav && b.fav.hero) || '—'), 'tpHero')
      + tile('🗺️', esc(b.fav && BOARD_MAPS.includes(b.fav.map) ? mapName(t, b.fav.map) : '—'), 'tpMap')
      + `</div>${since ? `<p class="tp-foot">${t('tpSince').replace('{d}', esc(since))}</p>` : ''}`;
  }
  async function openCard(nick) {
    const my = ++cardAsk;
    cardBox.hidden = false;
    const c = profs.get(nick);
    if (c && Date.now() - c.at < KEEP) { card.innerHTML = cardHtml(nick, c.b); return; }
    card.innerHTML = cardHtml(nick, 'wait');
    const b = await A.prof(nick);
    if (my !== cardAsk) return;
    if (b && b !== 'none') profs.set(nick, { b, at: Date.now() });
    card.innerHTML = cardHtml(nick, b);
  }
  function closeCard() { cardAsk++; cardBox.hidden = true; }
  const onRow = (e) => {
    const r = e.target.closest('.top-row');
    if (!r || !r.dataset.n || !A.url) return;
    d.sound.click(); openCard(r.dataset.n);
  };
  $('top-list').addEventListener('click', onRow);
  $('top-me').addEventListener('click', onRow);
  cardBox.addEventListener('click', (e) => {
    // the cross, or a tap outside the card
    if (e.target === cardBox || e.target.closest('.tp-x')) { d.sound.click(); closeCard(); }
  });

  async function load() {
    chips();
    const k = kind !== 'time' ? kind : map + '/' + mode, c = cache.get(k), my = ++ask;
    if (c && Date.now() - c.at < KEEP) { show(c.b); return; }
    show('wait');
    const b = await A.top(kind !== 'time' ? kind : map, mode);
    if (my !== ask) return;
    if (b) cache.set(k, { b, at: Date.now() });
    show(b);
    if (d.fitUI) d.fitUI();
    pin(b);
  }
  /** open on a map and mode (or o.kind 'xp', 'walk', 'ptime': the points, km, time), coming back to `from` */
  async function open(o = {}) {
    if (o.kind) kind = KINDS.includes(o.kind) ? o.kind : 'time';
    map = BOARD_MAPS.includes(o.map) ? o.map : d.map;
    mode = o.mode === 'hardcore' ? 'hardcore' : 'normal';
    back = o.from || 'scr-title';
    closeCard();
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
    if (!cardBox.hidden) { closeCard(); return 'handled'; }
    leave(); return 'handled';
  }
  return { open, back: back_, placeAfterWin, forget: () => { cache.clear(); profs.clear(); } };
}
