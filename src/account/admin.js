// The administrators' screen (the owner of the game and its moderators): how
// many players there are and how many play now, where; every player, with
// their progress and times; bans (for a while, or for good: the owner only),
// a time taken off the leaderboard, a new name, moderators, deleting; and the
// log of all of it. The server checks every right again: this only shows.
import { levelOf } from '../cosmetics.js';
import { HEROES } from '../characters.js';
import { BOARD_MAPS, mapName, fmtRace } from '../board.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MOD_MAX_H = 168;
const HOURS = [1, 24, 72, 168, 720, 0];
const LIVE = 15000;   // the numbers and who is online: asked for again while shown

// (the administrators' words: kept here, not in every player's language file)
const W = {
  bg: {
    owner: 'Собственик', mod: 'Модератор', tStats: 'Общо', tOnline: 'Онлайн', tUsers: 'Играчи', tBans: 'Банове', tLog: 'Дневник',
    users: 'Регистрирани', online: 'Играят сега', new1: 'Нови днес', new7: 'Нови за 7 дни', act1: 'Активни днес', act7: 'Активни 7 дни', act30: 'Активни 30 дни',
    google: 'С Google', bans: 'Блокирани', devices: 'Устройства (30 дни)', xp: 'Общо точки', where: 'Къде играят сега', levels: 'Нива на играчите',
    finished: 'Изкачили върха (класация)', staff: 'Администратори', nobody: 'Никой не играе в момента.', none: 'Няма нищо тук.',
    st_menu: 'меню', st_play: 'играе', st_mp: 'онлайн игра', app: 'приложение', web: 'браузър', room: 'стая',
    search: 'Търси по име…', s_seen: 'Последно влизане', s_created: 'Най-нови', s_nick: 'По име', s_xp: 'Най-много точки', more: 'Още',
    seen: 'видян', created: 'създаден', renames: 'смени на името', devs: 'устройства', ach: 'постижения', lv: 'Ниво', pts: 'точки', roleL: 'роля', now: 'Сега',
    mapsT: 'Карти', best: 'Най-добро време', height: 'Височина', boardT: 'В класацията', hide: 'скрий', show: 'покажи', hidden: 'скрито',
    banT: 'Бан', why: 'Причина (вижда я играчът)', h1: '1 час', h24: '1 ден', h72: '3 дни', h168: '7 дни', h720: '30 дни', h0: 'Завинаги',
    doBan: 'Блокирай', unban: 'Махни бана', banned: 'Блокиран', until: 'до', forever: 'завинаги', by: 'от',
    renameT: 'Ново име', save: 'Запази', roleT: 'Модератор', mkMod: 'Направи модератор', rmMod: 'Махни модератора',
    del: 'Изтрий акаунта', delSure: 'Сигурен ли си? Натисни пак', done: 'Готово', backList: '← Назад',
    e_role: 'Нямаш права за това.', e_long: 'Модераторът може да блокира най-много за 7 дни.', e_none: 'Няма такъв играч.', e_nick: 'Името не става', e_off: 'Няма връзка със сървъра.',
    op_ban: 'бан', op_unban: 'махнат бан', op_hide: 'скрито време', op_show: 'показано време', op_rename: 'ново име', op_mod: 'нов модератор', op_unmod: 'махнат модератор', op_delete: 'изтрит акаунт', op_owner: 'става собственик', nick: 'Име',
    ago: 'преди', s: 'сек', m: 'мин', h: 'ч', d: 'дни', noRole: 'Нямаш администраторски права.',
  },
  en: {
    owner: 'Owner', mod: 'Moderator', tStats: 'Overview', tOnline: 'Online', tUsers: 'Players', tBans: 'Bans', tLog: 'Log',
    users: 'Registered', online: 'Playing now', new1: 'New today', new7: 'New in 7 days', act1: 'Active today', act7: 'Active 7 days', act30: 'Active 30 days',
    google: 'With Google', bans: 'Banned', devices: 'Devices (30 days)', xp: 'Points in all', where: 'Where they play now', levels: 'Players\' levels',
    finished: 'Reached the top (leaderboard)', staff: 'Administrators', nobody: 'Nobody is playing right now.', none: 'Nothing here.',
    st_menu: 'menu', st_play: 'playing', st_mp: 'online game', app: 'app', web: 'browser', room: 'room',
    search: 'Search by name…', s_seen: 'Last seen', s_created: 'Newest', s_nick: 'By name', s_xp: 'Most points', more: 'More',
    seen: 'seen', created: 'created', renames: 'name changes', devs: 'devices', ach: 'achievements', lv: 'Level', pts: 'points', roleL: 'role', now: 'Now',
    mapsT: 'Maps', best: 'Best time', height: 'Height', boardT: 'On the leaderboard', hide: 'hide', show: 'show', hidden: 'hidden',
    banT: 'Ban', why: 'Reason (the player sees it)', h1: '1 hour', h24: '1 day', h72: '3 days', h168: '7 days', h720: '30 days', h0: 'For good',
    doBan: 'Ban', unban: 'Lift the ban', banned: 'Banned', until: 'until', forever: 'for good', by: 'by',
    renameT: 'New name', save: 'Save', roleT: 'Moderator', mkMod: 'Make moderator', rmMod: 'Remove moderator',
    del: 'Delete the account', delSure: 'Sure? Tap again', done: 'Done', backList: '← Back',
    e_role: 'You have no right to do this.', e_long: 'A moderator can ban for 7 days at most.', e_none: 'No such player.', e_nick: 'The name does not do', e_off: 'No connection to the server.',
    op_ban: 'ban', op_unban: 'ban lifted', op_hide: 'time hidden', op_show: 'time shown', op_rename: 'new name', op_mod: 'new moderator', op_unmod: 'moderator removed', op_delete: 'account deleted', op_owner: 'became the owner', nick: 'Name',
    ago: '', s: 's', m: 'min', h: 'h', d: 'd', noRole: 'You have no administrator rights.',
  },
};

/** d: { account, t, getLang, showScreen, sound, fitUI, back() } */
export function bindAdmin(d) {
  const { account: A } = d;
  const w = (k) => (W[d.getLang()] || W.en)[k] || W.en[k] || k;
  const L = () => (d.getLang() === 'bg' ? 'bg-BG' : 'en-GB');
  const date = (ms) => (ms ? new Date(ms).toLocaleDateString(L(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const dateTime = (ms) => (ms ? new Date(ms).toLocaleString(L(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
  const ago = (ms) => {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    const v = s < 60 ? `${Math.round(s)} ${w('s')}` : s < 3600 ? `${Math.round(s / 60)} ${w('m')}` : s < 86400 ? `${Math.round(s / 3600)} ${w('h')}` : `${Math.round(s / 86400)} ${w('d')}`;
    return w('ago') ? `${w('ago')} ${v}` : `${v} ago`;
  };
  const lvOf = (xp) => levelOf(xp || 0).lv;
  const heroName = (id) => { const h = HEROES.find((x) => x.id === id); return h ? h.name[d.getLang()] || h.name.en : id || '—'; };
  const pts = (n) => Math.round(n || 0).toLocaleString(L());
  const roleName = (r) => (r ? w(r) : '—');
  const stTag = (st) => `<span class="adm-tag ${st === 'mp' ? 'mp' : st === 'play' ? 'play' : ''}">${w('st_' + st)}</span>`;

  let tab = 'stats', role = '', meId = '', userId = '', liveT = 0, my = 0;
  let uq = '', usort = 'seen', uoff = 0, urows = [];
  const body = $('adm-body');

  async function call(op, o) {
    const r = await A.admin(op, o);
    if (r.status === 200) return r.body;
    const e = r.status === 0 ? 'e_off' : 'e_' + (r.body.error || 'role');
    return { _err: w(e) + (r.body.why ? ` (${r.body.why})` : '') };
  }
  const errBox = (b) => `<p class="adm-empty">${esc(b._err)}</p>`;

  // ------------------------------------------------------------ the tabs
  const TABS = ['stats', 'online', 'users', 'bans', 'log'];
  function tabs() {
    const t = $('adm-tabs');
    t.innerHTML = TABS.map((k) => `<button data-v="${k}" class="${k === tab && !userId ? 'on' : ''}">${w('t' + k[0].toUpperCase() + k.slice(1))}</button>`).join('');
  }
  $('adm-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    d.sound.click(); tab = b.dataset.v; userId = ''; uoff = 0; render();
  });
  $('adm-reload').addEventListener('click', (e) => { e.preventDefault(); d.sound.click(); render(); });
  $('btn-adm-back').addEventListener('click', (e) => { e.preventDefault(); d.sound.click(); back(); });

  async function render(quiet) {
    clearTimeout(liveT);
    tabs();
    const n = ++my;
    if (!quiet) body.innerHTML = `<p class="adm-empty">…</p>`;
    const html = userId ? await userView() : await ({ stats: statsView, online: onlineView, users: usersView, bans: bansView, log: logView })[tab]();
    if (n !== my || !$('scr-admin').classList.contains('on')) return;
    const y = body.scrollTop;
    body.innerHTML = html;
    if (quiet) body.scrollTop = y;
    if (d.fitUI) d.fitUI();
    // the numbers and who is online stay live while they are shown
    if (!userId && (tab === 'stats' || tab === 'online')) liveT = setTimeout(() => render(true), LIVE);
  }

  // ------------------------------------------------------------ overview
  async function statsView() {
    const s = await call('stats');
    if (s._err) return errBox(s);
    const card = (k, v, hot) => `<span class="${hot ? 'hot' : ''}"><small>${w(k)}</small><b>${typeof v === 'number' ? pts(v) : v}</b></span>`;
    let h = `<div class="adm-cards">${card('online', s.online, 1)}${card('users', s.users)}${card('new1', s.new1)}${card('new7', s.new7)}`
      + `${card('act1', s.act1)}${card('act7', s.act7)}${card('act30', s.act30)}${card('google', s.google)}`
      + `${card('devices', s.devices)}${card('bans', s.bans)}${card('xp', s.xp)}</div>`;
    // where: each map, how many and doing what
    const per = {};
    for (const r of s.where) { const m = per[r.map || '?'] || (per[r.map || '?'] = { n: 0, st: {} }); m.n += r.n; m.st[r.st] = (m.st[r.st] || 0) + r.n; }
    const maxN = Math.max(1, ...Object.values(per).map((x) => x.n));
    h += `<h3 class="adm-h">${w('where')}</h3>`;
    h += Object.keys(per).length ? `<div class="adm-bars">${Object.entries(per).sort((a, b) => b[1].n - a[1].n).map(([m, x]) =>
      `<div class="adm-bar"><span>${esc(BOARD_MAPS.includes(m) ? mapName(d.t, m) : m)}</span><span><i style="width:${(x.n / maxN) * 100}%"></i>`
      + `<small>${Object.entries(x.st).map(([k, v]) => `${v} ${w('st_' + k)}`).join(' · ')}</small></span><b>${x.n}</b></div>`).join('')}</div>`
      : `<p class="adm-empty">${w('nobody')}</p>`;
    // the levels: in tens
    const buckets = new Array(10).fill(0);
    for (const x of s.xps) buckets[Math.min(9, Math.floor((lvOf(x) - 1) / 10))]++;
    const maxB = Math.max(1, ...buckets);
    h += `<h3 class="adm-h">${w('levels')}</h3><div class="adm-bars">${buckets.map((n, i) => (n || i < 3
      ? `<div class="adm-bar"><span>${w('lv')} ${i * 10 + 1}–${i === 9 ? 100 : i * 10 + 10}</span><span><i style="width:${(n / maxB) * 100}%"></i></span><b>${n}</b></div>` : '')).join('')}</div>`;
    // who reached the top, on each map
    if (s.finished.length) {
      h += `<h3 class="adm-h">${w('finished')}</h3><div class="adm-tbl"><small></small><small></small><small>#</small><small>${w('best')}</small>`;
      for (const f of s.finished.sort((a, b) => BOARD_MAPS.indexOf(a.map) - BOARD_MAPS.indexOf(b.map) || (a.mode < b.mode ? 1 : -1))) {
        h += `<span>${esc(mapName(d.t, f.map))}</span><span>${esc(d.t(f.mode))}</span><span class="num">${f.n}</span><span class="num">${fmtRace(f.best)}</span>`;
      }
      h += '</div>';
    }
    h += `<h3 class="adm-h">${w('staff')}</h3><div class="adm-list">${s.staff.map((x) =>
      `<button class="adm-row staff" data-id="${esc(x.id)}"><b>${esc(x.nick || '?')}</b><small class="r">${roleName(x.role)}</small></button>`).join('')}</div>`;
    return h;
  }

  // ------------------------------------------------------------ who is online
  async function onlineView() {
    const s = await call('online');
    if (s._err) return errBox(s);
    if (!s.rows.length) return `<p class="adm-empty">${w('nobody')}</p>`;
    return `<div class="adm-list">${s.rows.map((r) => `<button class="adm-row" data-id="${esc(r.id)}">`
      + `<b>${esc(r.nick)} <small>· ${w('lv')} ${lvOf(r.xp)}</small></b><span class="r">${stTag(r.st)}</span>`
      + `<small>${esc(r.map ? mapName(d.t, r.map) : '—')}${r.mode ? ' · ' + esc(d.t(r.mode)) : ''}${r.room ? ` · ${w('room')} ${esc(r.room)}` : ''} · ${esc(heroName(r.hero))}</small>`
      + `<small class="r">${w(r.app ? 'app' : 'web')} · ${ago(r.since)}</small></button>`).join('')}</div>`;
  }

  // ------------------------------------------------------------ the players
  async function usersView() {
    const s = await call('users', { q: uq, sort: usort, off: uoff });
    if (s._err) return errBox(s);
    urows = uoff ? urows.concat(s.rows) : s.rows;
    const opts = ['seen', 'created', 'nick', 'xp'].map((k) => `<option value="${k}"${k === usort ? ' selected' : ''}>${w('s_' + k)}</option>`).join('');
    return `<div class="adm-tools"><input id="adm-q" value="${esc(uq)}" placeholder="${w('search')}" maxlength="16" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">`
      + `<select id="adm-sort">${opts}</select></div>`
      + (urows.length ? `<div class="adm-list">${urows.map((r) => `<button class="adm-row${r.ban != null ? ' ban' : ''}${r.role ? ' staff' : ''}" data-id="${esc(r.id)}">`
        + `<b>${esc(r.nick)} <small>· ${w('lv')} ${lvOf(r.xp)}</small></b>`
        + `<span class="r">${r.google ? '<span class="adm-tag">G</span>' : ''}${r.ban != null ? `<span class="adm-tag bad">${w('banned')}</span>` : ''}</span>`
        + `<small>${w('created')} ${date(r.created)}</small><small class="r">${w('seen')} ${ago(r.seen)}</small></button>`).join('')}</div>`
        : `<p class="adm-empty">${w('none')}</p>`)
      + (s.more ? `<button class="btn" id="adm-more">${w('more')}</button>` : '');
  }
  let qT = 0;
  body.addEventListener('input', (e) => {
    if (e.target.id !== 'adm-q') return;
    clearTimeout(qT);
    qT = setTimeout(async () => {
      uq = e.target.value; uoff = 0;
      const pos = e.target.selectionStart;
      await render(true);
      const i = $('adm-q');
      if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch { /* */ } }
    }, 350);
  });
  body.addEventListener('change', (e) => { if (e.target.id === 'adm-sort') { usort = e.target.value; uoff = 0; render(true); } });

  // ------------------------------------------------------------ bans and the log
  async function bansView() {
    const s = await call('bans');
    if (s._err) return errBox(s);
    if (!s.rows.length) return `<p class="adm-empty">${w('none')}</p>`;
    return `<div class="adm-list">${s.rows.map((r) => `<button class="adm-row ban" data-id="${r.nick ? esc(r.id) : ''}">`
      + `<b>${esc(r.nick || '(' + w('op_delete') + ')')}</b><small class="r">${r.until ? `${w('until')} ${dateTime(r.until)}` : w('forever')}</small>`
      + `<small>${esc(r.why || '—')}</small><small class="r">${w('by')} ${esc(r.byNick || '?')} · ${date(r.at)}</small></button>`).join('')}</div>`;
  }
  async function logView() {
    const s = await call('log');
    if (s._err) return errBox(s);
    if (!s.rows.length) return `<p class="adm-empty">${w('none')}</p>`;
    return `<div class="adm-log">${s.rows.map((r) => `<div><small>${dateTime(r.at)}</small><b>${esc(r.byNick || '?')}</b> → ${w('op_' + r.op)} `
      + `<b>${esc(r.targetNick || '?')}</b> <small>${esc(r.info || '')}</small></div>`).join('')}</div>`;
  }

  // ------------------------------------------------------------ one player
  let banH = 24;
  async function userView() {
    const u = await call('user', { id: userId });
    if (u._err) return `<button class="acc-link" id="adm-list">${w('backList')}</button>` + errBox(u);
    const owner = role === 'owner', self = u.id === meId, theirs = u.role === 'owner' || (!owner && u.role);
    if (!owner && banH > MOD_MAX_H || (!owner && banH === 0)) banH = 24;
    const kv = (k, v) => `<small>${w(k)}</small><b>${v}</b>`;
    let h = `<button class="acc-link" id="adm-list" style="align-self:flex-start">${w('backList')}</button>`;
    h += `<div class="adm-box${u.ban ? ' bad' : ''}"><div class="adm-kv">`
      + `<small>${w('nick')}</small><b>${esc(u.nick)}${u.google ? ' <span class="adm-tag">G</span>' : ''}</b>`
      + kv('lv', `${lvOf(u.xp)} · ${pts(u.xp)} ${w('pts')}`) + kv('roleL', roleName(u.role))
      + kv('created', dateTime(u.created)) + kv('seen', `${dateTime(u.seen)} (${ago(u.seen)})`)
      + kv('renames', u.renames) + kv('devs', u.devices) + kv('ach', u.ach)
      + (u.pres ? kv('now', `${stTag(u.pres.st)} ${esc(u.pres.map ? mapName(d.t, u.pres.map) : '')}${u.pres.room ? ` · ${w('room')} ${esc(u.pres.room)}` : ''} · ${esc(heroName(u.pres.hero))} · ${w(u.pres.app ? 'app' : 'web')}`) : '')
      + `<small>ID</small><b style="font-size:10.5px;opacity:.6">${esc(u.id)}</b></div></div>`;
    // the maps: best times and heights
    const ms = Object.entries(u.maps).filter(([, x]) => x.time.normal || x.time.hardcore || x.height.normal || x.height.hardcore);
    if (ms.length) {
      h += `<h3 class="adm-h">${w('mapsT')}</h3><div class="adm-tbl"><small></small><small>${esc(d.t('normal'))}</small><small>${esc(d.t('hardcore'))}</small><small>${w('height')}</small>`;
      for (const [m, x] of ms) {
        h += `<span>${esc(BOARD_MAPS.includes(m) ? mapName(d.t, m) : m)}</span><span class="num">${x.time.normal ? fmtRace(x.time.normal) : '—'}</span>`
          + `<span class="num">${x.time.hardcore ? fmtRace(x.time.hardcore) : '—'}</span><span class="num">${Math.round(Math.max(x.height.normal || 0, x.height.hardcore || 0))} m</span>`;
      }
      h += '</div>';
    }
    if (u.board.length || u.xpb) {
      h += `<h3 class="adm-h">${w('boardT')}</h3><div class="adm-tbl"><small></small><small></small><small></small><small></small>`;
      // the points board
      if (u.xpb) {
        h += `<span>${esc(d.t('topKXp'))}</span><span></span><span class="num">${u.xpb.xp}${u.xpb.hid ? ` <span class="adm-tag bad">${w('hidden')}</span>` : ''}</span>`
          + `<span>${theirs ? '' : `<button class="acc-link" data-hide="${u.xpb.hid ? 0 : 1}" data-map="xp" data-mode="">${w(u.xpb.hid ? 'show' : 'hide')}</button>`}</span>`;
      }
      for (const b of u.board) {
        h += `<span>${esc(mapName(d.t, b.map))}</span><span>${esc(d.t(b.mode))}</span><span class="num">${fmtRace(b.t)}${b.hid ? ` <span class="adm-tag bad">${w('hidden')}</span>` : ''}</span>`
          + `<span>${theirs ? '' : `<button class="acc-link" data-hide="${b.hid ? 0 : 1}" data-map="${esc(b.map)}" data-mode="${esc(b.mode)}">${w(b.hid ? 'show' : 'hide')}</button>`}</span>`;
      }
      h += '</div>';
    }
    h += `<span class="adm-msg" id="adm-msg"></span>`;
    if (self || theirs) return h;
    // a ban
    if (u.ban) {
      h += `<div class="adm-box bad"><b>${w('banned')} ${u.ban.until ? `${w('until')} ${dateTime(u.ban.until)}` : w('forever')}</b><small>${esc(u.ban.why || '—')}</small>`
        + `<button class="btn" data-act="unban">${w('unban')}</button></div>`;
    } else {
      h += `<div class="adm-box"><b>${w('banT')}</b><input id="adm-why" maxlength="200" placeholder="${w('why')}">`
        + `<div class="adm-hours">${HOURS.map((x) => `<button data-h="${x}" class="${x === banH ? 'on' : ''}"${!owner && (x === 0 || x > MOD_MAX_H) ? ' disabled' : ''}>${w('h' + x)}</button>`).join('')}</div>`
        + `<button class="btn" data-act="ban" style="border-color:#ff6b6b">${w('doBan')}</button></div>`;
    }
    h += `<div class="adm-box"><b>${w('renameT')}</b><div class="adm-tools"><input id="adm-nick" maxlength="16" value="${esc(u.nick)}" autocomplete="off" autocapitalize="off" spellcheck="false">`
      + `<button class="btn" data-act="rename">${w('save')}</button></div></div>`;
    if (owner) {
      h += `<div class="adm-btns"><button class="btn" data-act="${u.role === 'mod' ? 'unmod' : 'mod'}">${w(u.role === 'mod' ? 'rmMod' : 'mkMod')}</button>`
        + `<button class="btn acc-del" data-act="delete">${w('del')}</button></div>`;
    }
    return h;
  }
  const msg = (text, good) => { const m = $('adm-msg'); if (m) { m.textContent = text; m.className = 'adm-msg ' + (good ? 'good' : 'bad'); } };
  let armT = 0;
  async function act(a, el) {
    let r;
    if (a === 'ban') r = await call('ban', { id: userId, hours: banH, why: ($('adm-why') || {}).value || '' });
    else if (a === 'unban') r = await call('unban', { id: userId });
    else if (a === 'rename') r = await call('rename', { id: userId, nick: ($('adm-nick') || {}).value || '' });
    else if (a === 'mod' || a === 'unmod') r = await call('role', { id: userId, role: a === 'mod' ? 'mod' : '' });
    else if (a === 'delete') {
      if (!el.classList.contains('armed')) {
        el.classList.add('armed'); el.textContent = w('delSure');
        clearTimeout(armT); armT = setTimeout(() => { el.classList.remove('armed'); el.textContent = w('del'); }, 5000);
        return;
      }
      r = await call('delete', { id: userId });
      if (!r._err) { userId = ''; tab = 'users'; uoff = 0; render(); return; }
    }
    if (r._err) { msg(r._err); return; }
    await render(true);
    msg(w('done'), true);
  }
  body.addEventListener('click', async (e) => {
    const el = e.target.closest('button');
    if (!el) return;
    d.sound.click();
    if (el.id === 'adm-list') { userId = ''; render(); return; }
    if (el.id === 'adm-more') { uoff += 50; render(true); return; }
    if (el.dataset.h !== undefined) { banH = +el.dataset.h; el.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el)); return; }
    if (el.dataset.hide !== undefined) {
      const r = await call('hide', { id: userId, map: el.dataset.map, mode: el.dataset.mode, hid: +el.dataset.hide });
      if (r._err) msg(r._err); else { await render(true); msg(w('done'), true); }
      return;
    }
    if (el.dataset.act) { el.disabled = el.dataset.act !== 'delete'; await act(el.dataset.act, el); el.disabled = false; return; }
    if (el.dataset.id) { userId = el.dataset.id; body.scrollTop = 0; render(); }
  });

  async function open() {
    d.showScreen('scr-admin');
    $('adm-title').textContent = '';
    const me = await call('me');
    if (me._err) { tabs(); body.innerHTML = `<p class="adm-empty">${esc(me._err === w('e_role') ? w('noRole') : me._err)}</p>`; return; }
    role = me.role; meId = me.id;
    $('adm-title').textContent = w(role).toUpperCase();
    render();
  }
  function back() {
    clearTimeout(liveT); my++;
    if (userId) { userId = ''; render(); return; }
    d.back();
  }
  return {
    open,
    back: () => { if (!$('scr-admin').classList.contains('on')) return ''; back(); return 'handled'; },
  };
}
