// The leaderboards, who is playing now, and the administrators (accounts.mjs
// calls in here; the same SQLite).
//
// Leaderboards: the best time of each account on each map and mode, taken
// from the progress every sync brings (merge.js: records.time). Only times on
// the map as it is laid now count (the highest records.v seen for it), none
// faster than MIN_T (a map takes minutes), none of a banned account, none an
// administrator took down.
//
//   GET  /acc/top?map=tower&mode=normal&n=50   the best (and the asker's place, with a token)
//   GET  /acc/top?map=xp&n=50                  all the points ever collected (the experience: the level)
//   GET  /acc/top?map=walk|ptime&n=50           the most km travelled, the most time played (the achievements' counters)
//   GET  /acc/prof?n=<nickname>                 a player's card: the level, the maps climbed, the figures
//   POST /acc/ping   { map, mode, st, room, hero, app }   "I am playing": who is on now, and where
//   POST /acc/admin  { op, ... }                the administrators' tools (op below)
//
// The roles: "owner" (all of it; the first is the account named OWNER_NICK
// once it is linked with Google, fixed to that account from then on) and
// "mod" (a moderator: looks, bans for at most a week, takes times down).
import { nickKey, tidyNick, nickProblem } from '../src/account/nick.js';
import { MAP_PREFIX } from '../src/account/merge.js';

export const OWNER_NICK = 'Borko';
export const MODES = ['normal', 'hardcore'];
export const MIN_T = 60;            // s: nothing faster counts
export const XP_MAX = 1e9;          // points: more than anyone could have
// the boards of the profile's figures (data.ach.stats), with what no one could have
export const STAT_MAX = { walk: 5e7, ptime: 3.2e7 };   // m (50 000 km), s (a year without a break)
const ONLINE = 150000;              // ms since the last ping: still playing
const MOD_MAX_H = 168;              // a moderator's ban: a week at most
const DAY = 86400000;

export function boardTables(db) {
  db.run(`CREATE TABLE IF NOT EXISTS lb (map TEXT NOT NULL, mode TEXT NOT NULL, acc TEXT NOT NULL, t REAL NOT NULL, v INTEGER NOT NULL,
    at INTEGER NOT NULL, hid INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (map, mode, acc))`);
  db.run('CREATE INDEX IF NOT EXISTS lb_t ON lb(map, mode, v, t)');
  db.run('CREATE INDEX IF NOT EXISTS lb_acc ON lb(acc)');
  // the points board: each account's experience (all its points), kept apart from its data to be sorted fast
  db.run('CREATE TABLE IF NOT EXISTS xpb (acc TEXT PRIMARY KEY, xp INTEGER NOT NULL, at INTEGER NOT NULL, hid INTEGER NOT NULL DEFAULT 0)');
  db.run('CREATE INDEX IF NOT EXISTS xpb_xp ON xpb(hid, xp DESC, at, acc)');
  // the figures' boards: k the figure (STAT_MAX), v how much (taken down with the points: xpb.hid)
  db.run('CREATE TABLE IF NOT EXISTS stb (k TEXT NOT NULL, acc TEXT NOT NULL, v INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (k, acc))');
  db.run('CREATE INDEX IF NOT EXISTS stb_v ON stb(k, v DESC, at, acc)');
  db.run(`CREATE TABLE IF NOT EXISTS pres (acc TEXT PRIMARY KEY, at INTEGER NOT NULL, since INTEGER NOT NULL, map TEXT, mode TEXT, st TEXT,
    room TEXT, hero TEXT, app INTEGER NOT NULL DEFAULT 0)`);
  // a ban: until 0 is for good; g: the account's Google link then (so a new account linked with it is banned too)
  db.run('CREATE TABLE IF NOT EXISTS ban (acc TEXT PRIMARY KEY, until INTEGER NOT NULL, why TEXT, by TEXT, at INTEGER NOT NULL, g TEXT)');
  db.run('CREATE INDEX IF NOT EXISTS ban_g ON ban(g)');
  db.run('CREATE TABLE IF NOT EXISTS role (acc TEXT PRIMARY KEY, role TEXT NOT NULL, at INTEGER NOT NULL)');
  db.run('CREATE TABLE IF NOT EXISTS alog (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, by TEXT, op TEXT, target TEXT, info TEXT)');
  db.run('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)');
}

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
const activeBan = (db, acc, now) => db.all('SELECT until, why, at FROM ban WHERE acc = ? AND (until = 0 OR until > ?)', acc, now)[0] || null;
const BANNED = '(SELECT 1 FROM ban b WHERE b.acc = l.acc AND (b.until = 0 OR b.until > ?))';

/** an account's best times in from its progress (after a sync) */
export function boardIn(db, acc, data, now) {
  // the points: only up (a merge never loses any); at: when it got this many (ties: who was first)
  const xp = Math.floor(num(data && data.profile && data.profile.xp));
  if (xp > 0 && xp <= XP_MAX) {
    db.run(`INSERT INTO xpb (acc, xp, at) VALUES (?, ?, ?) ON CONFLICT(acc) DO UPDATE SET xp = excluded.xp, at = excluded.at
      WHERE excluded.xp > xpb.xp`, acc, xp, now);
  }
  const st = data && data.ach && data.ach.stats;
  if (st && typeof st === 'object') {
    for (const [k, max] of Object.entries(STAT_MAX)) {
      const v = Math.floor(num(st[k]));
      if (v > 0 && v <= max) {
        db.run(`INSERT INTO stb (k, acc, v, at) VALUES (?, ?, ?, ?) ON CONFLICT(k, acc) DO UPDATE SET v = excluded.v, at = excluded.at
          WHERE excluded.v > stb.v`, k, acc, v, now);
      }
    }
  }
  const maps = (data && data.maps) || {};
  for (const map of Object.keys(MAP_PREFIX)) {
    const r = maps[map] && maps[map].records;
    if (!r || !r.time) continue;
    const v = Math.floor(num(r.v));
    for (const mode of MODES) {
      const t = num(r.time[mode]);
      if (!(t >= MIN_T) || t > 360000) continue;
      const old = db.all('SELECT t, v FROM lb WHERE map = ? AND mode = ? AND acc = ?', map, mode, acc)[0];
      if (old && old.v === v && old.t <= t + 1e-6) continue;   // (no better)
      if (old && old.v > v) continue;                          // (an older laying of the map)
      if (old) db.run('UPDATE lb SET t = ?, v = ?, at = ? WHERE map = ? AND mode = ? AND acc = ?', t, v, now, map, mode, acc);
      else db.run('INSERT INTO lb (map, mode, acc, t, v, at) VALUES (?, ?, ?, ?, ?, ?)', map, mode, acc, t, v, now);
    }
  }
}

/** GET /acc/top: { map, mode, v, total, rows: [{ n, nick, t, at, xp, me }], me: { n, t } | null } */
export function boardTop(db, q, me, now) {
  if (q.map === 'xp') return xpTop(db, q, me, now);
  if (STAT_MAX[q.map]) return statTop(db, q.map, q, me, now);
  const map = MAP_PREFIX[q.map] !== undefined ? q.map : 'tower', mode = MODES.includes(q.mode) ? q.mode : 'normal';
  const n = Math.min(100, Math.max(1, Math.floor(+q.n) || 50));
  const v = (db.all('SELECT MAX(v) AS v FROM lb WHERE map = ? AND mode = ?', map, mode)[0] || {}).v;
  if (v == null) return { map, mode, v: 0, total: 0, rows: [], me: null };
  const W = `l.map = ? AND l.mode = ? AND l.v = ? AND l.hid = 0 AND NOT EXISTS ${BANNED}`;
  const rows = db.all(`SELECT l.acc, l.t, l.at, a.nick, json_extract(a.data, '$.profile.xp') AS xp FROM lb l JOIN acc a ON a.id = l.acc
    WHERE ${W} ORDER BY l.t, l.at LIMIT ?`, map, mode, v, now, n);
  const total = db.all(`SELECT COUNT(*) AS n FROM lb l WHERE ${W}`, map, mode, v, now)[0].n;
  let mine = null;
  if (me) {
    const m = db.all(`SELECT l.t, l.at FROM lb l WHERE l.acc = ? AND ${W}`, me, map, mode, v, now)[0];
    if (m) mine = { n: db.all(`SELECT COUNT(*) AS n FROM lb l WHERE ${W} AND (l.t < ? OR (l.t = ? AND l.at < ?))`, map, mode, v, now, m.t, m.t, m.at)[0].n + 1, t: m.t };
  }
  return {
    map, mode, v, total, me: mine,
    rows: rows.map((r, i) => ({ n: i + 1, nick: r.nick, t: r.t, at: r.at, xp: num(r.xp), ...(r.acc === me ? { me: true } : {}) })),
  };
}

/** GET /acc/top?map=xp: { map: 'xp', total, rows: [{ n, nick, xp, at, me }], me: { n, xp } | null } */
function xpTop(db, q, me, now) {
  const n = Math.min(100, Math.max(1, Math.floor(+q.n) || 50));
  const W = `l.hid = 0 AND NOT EXISTS ${BANNED}`;
  const rows = db.all(`SELECT l.acc, l.xp, l.at, a.nick FROM xpb l JOIN acc a ON a.id = l.acc WHERE ${W} ORDER BY l.xp DESC, l.at, l.acc LIMIT ?`, now, n);
  const total = db.all(`SELECT COUNT(*) AS n FROM xpb l WHERE ${W}`, now)[0].n;
  let mine = null;
  if (me) {
    const m = db.all(`SELECT l.xp, l.at FROM xpb l WHERE l.acc = ? AND ${W}`, me, now)[0];
    if (m) mine = { n: db.all(`SELECT COUNT(*) AS n FROM xpb l WHERE ${W} AND (l.xp > ? OR (l.xp = ? AND (l.at < ? OR (l.at = ? AND l.acc < ?))))`, now, m.xp, m.xp, m.at, m.at, me)[0].n + 1, xp: m.xp };
  }
  return { map: 'xp', total, me: mine, rows: rows.map((r, i) => ({ n: i + 1, nick: r.nick, xp: r.xp, at: r.at, ...(r.acc === me ? { me: true } : {}) })) };
}

/** GET /acc/top?map=walk|ptime: { map, total, rows: [{ n, nick, v, xp, me }], me: { n, v } | null } */
function statTop(db, k, q, me, now) {
  const n = Math.min(100, Math.max(1, Math.floor(+q.n) || 50));
  const W = `l.k = ? AND NOT EXISTS ${BANNED} AND NOT EXISTS (SELECT 1 FROM xpb x WHERE x.acc = l.acc AND x.hid = 1)`;
  const rows = db.all(`SELECT l.acc, l.v, l.at, a.nick, json_extract(a.data, '$.profile.xp') AS xp FROM stb l JOIN acc a ON a.id = l.acc
    WHERE ${W} ORDER BY l.v DESC, l.at, l.acc LIMIT ?`, k, now, n);
  const total = db.all(`SELECT COUNT(*) AS n FROM stb l WHERE ${W}`, k, now)[0].n;
  let mine = null;
  if (me) {
    const m = db.all(`SELECT l.v, l.at FROM stb l WHERE l.acc = ? AND ${W}`, me, k, now)[0];
    if (m) mine = { n: db.all(`SELECT COUNT(*) AS n FROM stb l WHERE ${W} AND (l.v > ? OR (l.v = ? AND (l.at < ? OR (l.at = ? AND l.acc < ?))))`, k, now, m.v, m.v, m.at, m.at, me)[0].n + 1, v: m.v };
  }
  return { map: k, total, me: mine, rows: rows.map((r, i) => ({ n: i + 1, nick: r.nick, v: r.v, xp: num(r.xp), ...(r.acc === me ? { me: true } : {}) })) };
}

// ---------------------------------------------------------------- a player's card
// What anyone may see of a player who is on the leaderboards: the nickname, the
// points (the level), the maps climbed to the end, the achievements won, a few
// figures (achievements' counters, src/main.js statFlush) and the favourite
// map and hero (the most time played). No id, nothing about the account itself.
const SHOW = ['dist', 'walk', 'ptime', 'tricks', 'series', 'jumps'];
const favOf = (st, pre) => {
  let best = '', t = 0;
  for (const [k, v] of Object.entries(st)) if (k.startsWith(pre) && num(v) > t && k.length - pre.length <= 20) { best = k.slice(pre.length); t = num(v); }
  return best;
};
/** GET /acc/prof: { status, body } */
export function profileOf(db, q, now) {
  const k = nickKey(tidyNick(str(q.n, 40)));
  const a = k && db.all('SELECT id, nick, created, data FROM acc WHERE nkey = ?', k)[0];
  if (!a || activeBan(db, a.id, now)) return { status: 404, body: { error: 'none' } };
  let data = {};
  try { data = JSON.parse(a.data) || {}; } catch { /* broken: shown empty */ }
  const maps = {};
  for (const m of Object.keys(MAP_PREFIX)) {
    const r = (data.maps && data.maps[m] && data.maps[m].records) || {};
    const fin = r.fin || {}, tm = r.time || {};
    const n = num(fin.normal) > 0 || num(tm.normal) > 0, h = num(fin.hardcore) > 0 || num(tm.hardcore) > 0;
    if (n || h) maps[m] = (n ? 1 : 0) | (h ? 2 : 0);
  }
  const ach = data.ach || {}, st = (ach.stats && typeof ach.stats === 'object') ? ach.stats : {};
  const stats = {};
  for (const s of SHOW) stats[s] = Math.floor(num(st[s]));
  const xp = db.all('SELECT xp, hid FROM xpb WHERE acc = ?', a.id)[0];
  return {
    status: 200, body: {
      nick: a.nick, since: a.created, xp: xp && !xp.hid ? xp.xp : 0, maps, stats,
      ach: Object.keys(ach.done || {}).filter((x) => x.length <= 40).slice(0, 300),
      heroes: Array.isArray(st.heroes) ? st.heroes.length : 0, fav: { map: favOf(st, 'tm_'), hero: favOf(st, 'th_') },
    },
  };
}

// ---------------------------------------------------------------- roles and bans
export function roleOf(db, acc) { const r = db.all('SELECT role FROM role WHERE acc = ?', acc)[0]; return r ? r.role : ''; }
/** the first owner: the account named OWNER_NICK, once linked with Google */
export function ownerCheck(db, a, now) {
  if (db.all("SELECT 1 FROM role WHERE role = 'owner'").length) return;
  if (a.nkey !== nickKey(OWNER_NICK) || !db.all('SELECT 1 FROM gl WHERE acc = ?', a.id).length) return;
  db.run("INSERT OR REPLACE INTO role (acc, role, at) VALUES (?, 'owner', ?)", a.id, now);
  db.run("INSERT INTO alog (at, by, op, target, info) VALUES (?, ?, 'owner', ?, '')", now, a.id, a.id);
}
export const banOf = activeBan;
/** a Google link (its hash) on a banned account */
export const gBanned = (db, g, now) => db.all('SELECT until, why FROM ban WHERE g = ? AND (until = 0 OR until > ?)', g, now)[0] || null;

// (who stopped playing is forgotten: the old rows go, at most once a minute)
const swept = new WeakMap();
/** POST /acc/ping */
export function ping(db, a, body, now) {
  if (now - (swept.get(db) || 0) > 60000) { swept.set(db, now); db.run('DELETE FROM pres WHERE at < ?', now - ONLINE); }
  const st = ['menu', 'play', 'mp', 'off'].includes(body.st) ? body.st : 'menu';
  if (st === 'off') { db.run('DELETE FROM pres WHERE acc = ?', a.id); return; }
  const old = db.all('SELECT at, since FROM pres WHERE acc = ?', a.id)[0];
  const since = old && now - old.at < ONLINE ? old.since : now;
  const map = MAP_PREFIX[body.map] !== undefined ? body.map : '';
  db.run('INSERT OR REPLACE INTO pres (acc, at, since, map, mode, st, room, hero, app) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    a.id, now, since, map, MODES.includes(body.mode) ? body.mode : '', st, str(body.room, 24), str(body.hero, 20), body.app ? 1 : 0);
  db.run('UPDATE acc SET seen = ? WHERE id = ?', now, a.id);
}

// ---------------------------------------------------------------- the administrators' tools
const xpOf = (data) => { try { return num(JSON.parse(data).profile.xp); } catch { return 0; } };
const log = (db, now, by, op, target, info) => db.run('INSERT INTO alog (at, by, op, target, info) VALUES (?, ?, ?, ?, ?)', now, by, op, target || '', str(info, 200));
const nickOf = (db, id) => (db.all('SELECT nick FROM acc WHERE id = ?', id)[0] || {}).nick || '';

/** POST /acc/admin { op }: { status, body } */
export function admin(db, a, body, now) {
  const role = roleOf(db, a.id);
  if (!role) return { status: 403, body: { error: 'role' } };
  const owner = role === 'owner', op = String(body.op || '');
  const target = () => {
    const t = db.all('SELECT * FROM acc WHERE id = ?', str(body.id, 40))[0];
    return t || null;
  };
  // (no one acts on the owner, and a moderator not on another administrator)
  const above = (t) => { const r = roleOf(db, t.id); return r === 'owner' || (!owner && r); };

  if (op === 'me') return { status: 200, body: { role, id: a.id } };

  if (op === 'stats') {
    const one = (q, ...x) => db.all(q, ...x)[0].n;
    const xps = db.all("SELECT json_extract(data, '$.profile.xp') AS xp FROM acc").map((r) => num(r.xp));
    return {
      status: 200, body: {
        users: one('SELECT COUNT(*) AS n FROM acc'), google: one('SELECT COUNT(*) AS n FROM gl'),
        new1: one('SELECT COUNT(*) AS n FROM acc WHERE created > ?', now - DAY), new7: one('SELECT COUNT(*) AS n FROM acc WHERE created > ?', now - 7 * DAY),
        act1: one('SELECT COUNT(*) AS n FROM acc WHERE seen > ?', now - DAY), act7: one('SELECT COUNT(*) AS n FROM acc WHERE seen > ?', now - 7 * DAY),
        act30: one('SELECT COUNT(*) AS n FROM acc WHERE seen > ?', now - 30 * DAY),
        online: one('SELECT COUNT(*) AS n FROM pres WHERE at > ?', now - ONLINE),
        where: db.all('SELECT map, st, COUNT(*) AS n FROM pres WHERE at > ? GROUP BY map, st ORDER BY n DESC', now - ONLINE),
        bans: one('SELECT COUNT(*) AS n FROM ban WHERE until = 0 OR until > ?', now),
        devices: one('SELECT COUNT(*) AS n FROM tok WHERE seen > ?', now - 30 * DAY),
        finished: db.all(`SELECT l.map, l.mode, COUNT(*) AS n, MIN(l.t) AS best FROM lb l WHERE l.hid = 0 AND l.v = (SELECT MAX(v) FROM lb x WHERE x.map = l.map AND x.mode = l.mode)
          GROUP BY l.map, l.mode`),
        xp: xps.reduce((s, x) => s + x, 0), xps: xps.slice(0, 5000),
        staff: db.all('SELECT r.acc AS id, r.role, a.nick FROM role r LEFT JOIN acc a ON a.id = r.acc'),
      },
    };
  }
  if (op === 'online') {
    return {
      status: 200, body: {
        rows: db.all(`SELECT p.acc AS id, a.nick, p.map, p.mode, p.st, p.room, p.hero, p.app, p.since, p.at, json_extract(a.data, '$.profile.xp') AS xp
          FROM pres p JOIN acc a ON a.id = p.acc WHERE p.at > ? ORDER BY p.since`, now - ONLINE).map((r) => ({ ...r, xp: num(r.xp) })),
      },
    };
  }
  if (op === 'users') {
    const sort = { seen: 'a.seen DESC', created: 'a.created DESC', nick: 'a.nkey', xp: 'xp DESC' }[body.sort] || 'a.seen DESC';
    const off = Math.max(0, Math.floor(+body.off) || 0), q = nickKey(tidyNick(str(body.q, 20)));
    const rows = db.all(`SELECT a.id, a.nick, a.created, a.seen, json_extract(a.data, '$.profile.xp') AS xp,
        EXISTS (SELECT 1 FROM gl WHERE gl.acc = a.id) AS google, (SELECT role FROM role WHERE role.acc = a.id) AS role,
        (SELECT until FROM ban WHERE ban.acc = a.id AND (until = 0 OR until > ?)) AS ban
      FROM acc a WHERE a.nkey LIKE ? ORDER BY ${sort} LIMIT 50 OFFSET ?`, now, q + '%', off);
    return { status: 200, body: { rows: rows.map((r) => ({ ...r, xp: num(r.xp), google: !!r.google })), more: rows.length === 50 } };
  }
  if (op === 'user') {
    const t = target();
    if (!t) return { status: 404, body: { error: 'none' } };
    let data = {};
    try { data = JSON.parse(t.data); } catch { /* broken: shown empty */ }
    const maps = {};
    for (const [m, x] of Object.entries(data.maps || {})) {
      const r = x.records || {};
      maps[m] = { height: r.height || {}, time: r.time || {}, score: r.score || {}, crystals: (x.crystals || []).length, idols: (x.idols || []).length, probes: (x.probes || []).length };
    }
    return {
      status: 200, body: {
        id: t.id, nick: t.nick, created: t.created, seen: t.seen, renames: t.renames, nickAt: t.nick_at,
        google: db.all('SELECT 1 FROM gl WHERE acc = ?', t.id).length > 0, devices: db.all('SELECT COUNT(*) AS n FROM tok WHERE acc = ?', t.id)[0].n,
        xp: num(data.profile && data.profile.xp), ach: Object.keys((data.ach && data.ach.done) || {}).length, maps,
        board: db.all('SELECT map, mode, t, v, at, hid FROM lb WHERE acc = ? ORDER BY map, mode', t.id),
        xpb: db.all('SELECT xp, hid FROM xpb WHERE acc = ?', t.id)[0] || null,
        ban: activeBan(db, t.id, now), role: roleOf(db, t.id),
        pres: db.all('SELECT map, mode, st, room, hero, app, since, at FROM pres WHERE acc = ? AND at > ?', t.id, now - ONLINE)[0] || null,
      },
    };
  }
  if (op === 'ban') {
    const t = target();
    if (!t) return { status: 404, body: { error: 'none' } };
    if (above(t) || t.id === a.id) return { status: 403, body: { error: 'role' } };
    const h = Math.max(0, +body.hours || 0);
    if (!owner && (h <= 0 || h > MOD_MAX_H)) return { status: 403, body: { error: 'long' } };
    const until = h > 0 ? now + h * 3600000 : 0, why = str(body.why, 200);
    const g = (db.all('SELECT h FROM gl WHERE acc = ?', t.id)[0] || {}).h || null;
    db.run('INSERT OR REPLACE INTO ban (acc, until, why, by, at, g) VALUES (?, ?, ?, ?, ?, ?)', t.id, until, why, a.id, now, g);
    db.run('DELETE FROM pres WHERE acc = ?', t.id);
    log(db, now, a.id, 'ban', t.id, `${h ? h + ' h' : '∞'} ${why}`);
    return { status: 200, body: { ok: true, until } };
  }
  if (op === 'unban') {
    const t = target();
    if (!t) return { status: 404, body: { error: 'none' } };
    db.run('DELETE FROM ban WHERE acc = ?', t.id);
    log(db, now, a.id, 'unban', t.id, '');
    return { status: 200, body: { ok: true } };
  }
  if (op === 'hide') {
    const t = target();
    if (!t) return { status: 404, body: { error: 'none' } };
    if (above(t)) return { status: 403, body: { error: 'role' } };
    const hid = body.hid ? 1 : 0;
    if (body.map === 'xp') db.run('UPDATE xpb SET hid = ? WHERE acc = ?', hid, t.id);
    else db.run('UPDATE lb SET hid = ? WHERE acc = ? AND map = ? AND mode = ?', hid, t.id, str(body.map, 12), str(body.mode, 12));
    log(db, now, a.id, hid ? 'hide' : 'show', t.id, `${body.map} ${body.mode}`);
    return { status: 200, body: { ok: true } };
  }
  if (op === 'rename') {
    const t = target();
    if (!t) return { status: 404, body: { error: 'none' } };
    if (above(t)) return { status: 403, body: { error: 'role' } };
    const n = tidyNick(body.nick), why = nickProblem(n);
    if (why) return { status: 400, body: { error: 'nick', why } };
    const k = nickKey(n);
    if (k !== t.nkey && db.all('SELECT 1 FROM acc WHERE nkey = ?', k).length) return { status: 409, body: { error: 'nick', why: 'taken' } };
    db.run('UPDATE acc SET nick = ?, nkey = ? WHERE id = ?', n, k, t.id);
    log(db, now, a.id, 'rename', t.id, `${t.nick} → ${n}`);
    return { status: 200, body: { ok: true, nick: n } };
  }
  if (op === 'role') {
    if (!owner) return { status: 403, body: { error: 'role' } };
    const t = target();
    if (!t || t.id === a.id) return { status: 400, body: { error: 'none' } };
    if (body.role === 'mod') db.run("INSERT OR REPLACE INTO role (acc, role, at) VALUES (?, 'mod', ?)", t.id, now);
    else db.run("DELETE FROM role WHERE acc = ? AND role = 'mod'", t.id);
    log(db, now, a.id, body.role === 'mod' ? 'mod' : 'unmod', t.id, '');
    return { status: 200, body: { ok: true } };
  }
  if (op === 'delete') {
    if (!owner) return { status: 403, body: { error: 'role' } };
    const t = target();
    if (!t || t.id === a.id) return { status: 400, body: { error: 'none' } };
    for (const q of ['DELETE FROM gl WHERE acc = ?', 'DELETE FROM tok WHERE acc = ?', 'DELETE FROM lb WHERE acc = ?', 'DELETE FROM xpb WHERE acc = ?', 'DELETE FROM stb WHERE acc = ?', 'DELETE FROM pres WHERE acc = ?',
      'DELETE FROM role WHERE acc = ?', 'DELETE FROM acc WHERE id = ?']) db.run(q, t.id);
    log(db, now, a.id, 'delete', t.id, t.nick);
    return { status: 200, body: { ok: true } };
  }
  if (op === 'bans') {
    return {
      status: 200, body: {
        rows: db.all(`SELECT b.acc AS id, a.nick, b.until, b.why, b.at, b.by FROM ban b LEFT JOIN acc a ON a.id = b.acc
          WHERE b.until = 0 OR b.until > ? ORDER BY b.at DESC LIMIT 200`, now).map((r) => ({ ...r, byNick: nickOf(db, r.by) })),
      },
    };
  }
  if (op === 'log') {
    return {
      status: 200, body: {
        rows: db.all('SELECT at, by, op, target, info FROM alog ORDER BY id DESC LIMIT 100').map((r) => ({ ...r, byNick: nickOf(db, r.by), targetNick: nickOf(db, r.target) })),
      },
    };
  }
  return { status: 400, body: { error: 'op' } };
}
