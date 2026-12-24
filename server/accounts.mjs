// Accounts: a nickname and the progress kept with it (src/account/merge.js).
//
//   GET  /acc/nick?n=<nickname>      is it free?                 { free, why }
//   POST /acc/new      { nick, data }   a new account            { id, token, code, nick, data }
//   POST /acc/sync     { data }         the phone's progress in, the merged progress out
//   POST /acc/daily    { tz, days }     the Mountain of Days: the days the game was opened on    { n, last, back, today, now }
//   POST /acc/rename   { nick }         a new nickname (the first change any time, then once in 30 days)
//   POST /acc/recover  { code, data }   the account on this phone again, by its recovery code
//   POST /acc/delete                    the account and everything kept with it, gone
//   POST /acc/newcode                   a new recovery code (the old one stops working)
//   POST /acc/glogin   { idToken, data }   the account linked with this Google account, on this phone
//   POST /acc/glink    { idToken }      this account linked with a Google account
//   POST /acc/gunlink                   and unlinked again
//   GET  /acc/top, GET /acc/prof, POST /acc/ping, POST /acc/admin: the leaderboards,
//                                       a player's card, who is playing now, the administrators (board.mjs)
//
// The phone keeps a token (sent as "Authorization: Bearer <token>"); the server
// keeps only its SHA-256, and the same for the recovery code and for the
// number of a linked Google account. Nothing else is known about the player:
// no e-mail, no name, no address.
//
// The logic is plain (AccountsCore, over any SQLite: tested in Node with
// node:sqlite); on Cloudflare it lives in one SQLite-backed Durable Object.
import { nickProblem, nickKey, tidyNick } from '../src/account/nick.js';
import { mergeProgress, cleanProgress, MAX_BYTES } from '../src/account/merge.js';
import { acceptDays, mergeDaily, dayOf } from '../src/daily/days.js';
import { verifyGoogle, googleKeys, GOOGLE_CLIENT_ID } from '../src/account/google.js';
import { boardTables, boardIn, boardTop, profileOf, ping, admin, ownerCheck, roleOf, banOf, gBanned } from './board.mjs';

const DAY = 86400000;
const RENAME_EVERY = 30 * DAY;
// requests one address may make in an hour, by kind
const LIMITS = { nick: 600, new: 8, sync: 400, daily: 200, rename: 20, recover: 15, delete: 10, newcode: 10, glogin: 30, glink: 20, gunlink: 20, gweb: 120, gput: 60, gget: 1500, top: 900, prof: 900, ping: 300, admin: 3000 };

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const b64url = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// a recovery code: 15 letters and digits easy to read out (no 0/O, 1/I/L, U), in three groups
const CODE_ABC = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
function newCode() {
  const r = rand(15);
  let s = '';
  for (let i = 0; i < 15; i++) s += CODE_ABC[r[i] % CODE_ABC.length] + (i % 5 === 4 && i < 14 ? '-' : '');
  return s;
}
export const tidyCode = (c) => String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

export class AccountsCore {
  /** db: { all(sql, ...args) -> rows, run(sql, ...args) } */
  constructor(db, o = {}) {
    this.db = db;
    this.limits = o.limits || LIMITS;
    this.hits = new Map();
    this.gweb = new Map();   // the browser's Google sign-in: sha(the game's secret) -> { tok, at } (a few minutes)
    db.run(`CREATE TABLE IF NOT EXISTS acc (id TEXT PRIMARY KEY, nick TEXT NOT NULL, nkey TEXT NOT NULL UNIQUE, nick_at INTEGER NOT NULL,
      renames INTEGER NOT NULL DEFAULT 0, rec TEXT NOT NULL UNIQUE, data TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL)`);
    db.run('CREATE TABLE IF NOT EXISTS tok (h TEXT PRIMARY KEY, acc TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL)');
    db.run('CREATE INDEX IF NOT EXISTS tok_acc ON tok(acc)');
    // a linked Google account: the SHA-256 of its number, one per game account
    db.run('CREATE TABLE IF NOT EXISTS gl (h TEXT PRIMARY KEY, acc TEXT NOT NULL UNIQUE, created INTEGER NOT NULL)');
    /** o.google: { clientId, keys(now, fresh) } (none: no Google sign-in) */
    this.google = o.google && o.google.clientId ? o.google : null;
    boardTables(db);
    // (the leaderboards started after the accounts: the times kept so far, in once)
    if (!db.all("SELECT 1 FROM meta WHERE k = 'lb1'").length) {
      const now = Date.now();
      for (const a of db.all('SELECT id, data FROM acc')) { try { boardIn(db, a.id, JSON.parse(a.data), now); } catch { /* broken: skipped */ } }
      db.run("INSERT OR REPLACE INTO meta (k, v) VALUES ('lb1', '1')");
    }
    // (the points board came later still: the points of every account so far, in once)
    if (!db.all("SELECT 1 FROM meta WHERE k = 'xp1'").length) {
      const now = Date.now();
      for (const a of db.all('SELECT id, data FROM acc')) { try { boardIn(db, a.id, JSON.parse(a.data), now); } catch { /* broken: skipped */ } }
      db.run("INSERT OR REPLACE INTO meta (k, v) VALUES ('xp1', '1')");
    }
    // (and the boards of the km travelled and the time played: the figures kept so far, in once)
    if (!db.all("SELECT 1 FROM meta WHERE k = 'st1'").length) {
      const now = Date.now();
      for (const a of db.all('SELECT id, data FROM acc')) { try { boardIn(db, a.id, JSON.parse(a.data), now); } catch { /* broken: skipped */ } }
      db.run("INSERT OR REPLACE INTO meta (k, v) VALUES ('st1', '1')");
    }
  }

  limited(ip, kind, now) {
    const k = kind + '|' + ip, h = this.hits.get(k);
    if (!h || now - h.t > 3600000) { this.hits.set(k, { t: now, n: 1 }); if (this.hits.size > 50000) this.hits.clear(); return false; }
    return ++h.n > (this.limits[kind] || 100);
  }

  async who(token, now) {
    if (!token || token.length > 100) return null;
    const h = await sha(token);
    const t = this.db.all('SELECT acc FROM tok WHERE h = ?', h)[0];
    if (!t) return null;
    const a = this.db.all('SELECT * FROM acc WHERE id = ?', t.acc)[0];
    if (!a) return null;
    this.db.run('UPDATE tok SET seen = ? WHERE h = ?', now, h);
    return a;
  }

  async token(acc, now) {
    const t = b64url(rand(32));
    this.db.run('INSERT INTO tok (h, acc, created, seen) VALUES (?, ?, ?, ?)', await sha(t), acc, now, now);
    return t;
  }

  data(body) {
    const d = cleanProgress(body && body.data);
    return JSON.stringify(d).length > MAX_BYTES ? null : d;
  }

  view(a, data) {
    const google = this.db.all('SELECT 1 FROM gl WHERE acc = ?', a.id).length > 0, role = roleOf(this.db, a.id);
    return { id: a.id, nick: a.nick, renameAt: a.renames ? a.nick_at + RENAME_EVERY : 0, google, ...(role ? { role } : {}), data };
  }

  /** one request: { status, body } */
  async handle({ method, path, query = {}, body = {}, token = '', ip = '?', now = Date.now() }) {
    const kind = path.replace(/^\/acc\//, '');
    if (!(kind in this.limits)) return { status: 404, body: { error: 'not found' } };
    if (this.limited(ip, kind, now)) return { status: 429, body: { error: 'slow down' } };
    if (kind === 'nick' && method === 'GET') {
      const n = tidyNick(query.n);
      let why = nickProblem(n);
      if (!why && this.db.all('SELECT 1 FROM acc WHERE nkey = ?', nickKey(n)).length) why = 'taken';
      return { status: 200, body: { free: !why, why } };
    }
    if (kind === 'top' && method === 'GET') {
      const me = token ? await this.who(token, now) : null;
      return { status: 200, body: boardTop(this.db, query, me ? me.id : '', now) };
    }
    if (kind === 'prof' && method === 'GET') return profileOf(this.db, query, now);
    if (kind === 'gweb' && method === 'GET') {
      if (!this.google) return { status: 503, body: { error: 'google off' } };
      return { status: 200, html: googlePage(this.google.clientId) };
    }
    if (method !== 'POST') return { status: 405, body: { error: 'POST' } };

    // the browser's Google sign-in (the one-file game has no web address of its
    // own for Google): the game opens /acc/gweb?c=sha(secret), that page hands
    // the token in here, and the game, which alone knows the secret, takes it
    if (kind === 'gput') {
      if (!this.google) return { status: 503, body: { error: 'google off' } };
      const c = String(body.c || '');
      if (!/^[0-9a-f]{64}$/.test(c)) return { status: 400, body: { error: 'c' } };
      const v = await verifyGoogle(body.idToken, { ...this.google, now });
      if (!v.sub) return { status: v.error === 'keys' ? 503 : 400, body: { error: 'google', why: v.error } };
      for (const [k, e] of this.gweb) if (now - e.at > GWEB_KEEP) this.gweb.delete(k);
      if (this.gweb.size >= 5000) return { status: 429, body: { error: 'slow down' } };
      this.gweb.set(c, { tok: body.idToken, at: now });
      return { status: 200, body: { ok: true } };
    }
    if (kind === 'gget') {
      const s = String(body.s || '');
      if (!/^[0-9a-f]{64}$/.test(s)) return { status: 400, body: { error: 's' } };
      const c = await sha(s), e = this.gweb.get(c);
      if (!e || now - e.at > GWEB_KEEP) { this.gweb.delete(c); return { status: 200, body: { wait: true } }; }
      this.gweb.delete(c);
      return { status: 200, body: { idToken: e.tok } };
    }

    if (kind === 'new') {
      const n = tidyNick(body.nick);
      const why = nickProblem(n);
      if (why) return { status: 400, body: { error: 'nick', why } };
      if (this.db.all('SELECT 1 FROM acc WHERE nkey = ?', nickKey(n)).length) return { status: 409, body: { error: 'nick', why: 'taken' } };
      const data = this.data(body);
      if (!data) return { status: 413, body: { error: 'too big' } };
      const id = b64url(rand(12)), code = newCode();
      this.db.run('INSERT INTO acc (id, nick, nkey, nick_at, rec, data, created, seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        id, n, nickKey(n), now, await sha(tidyCode(code)), JSON.stringify(data), now, now);
      boardIn(this.db, id, data, now);
      const token = await this.token(id, now);
      return { status: 200, body: { ...this.view({ id, nick: n, renames: 0, nick_at: now }, data), token, code } };
    }

    if (kind === 'recover') {
      const c = tidyCode(body.code);
      if (c.length !== 15) return { status: 400, body: { error: 'code' } };
      const a = this.db.all('SELECT * FROM acc WHERE rec = ?', await sha(c))[0];
      if (!a) return { status: 404, body: { error: 'code' } };
      const mine = this.data(body) || {};
      const data = mergeProgress(JSON.parse(a.data), mine);
      this.db.run('UPDATE acc SET data = ?, seen = ? WHERE id = ?', JSON.stringify(data), now, a.id);
      boardIn(this.db, a.id, data, now);
      const token = await this.token(a.id, now);
      return { status: 200, body: { ...this.view(a, data), token } };
    }

    // Google: the token checked first (its number, hashed, is all that is kept)
    let g = null;
    if (kind === 'glogin' || kind === 'glink') {
      if (!this.google) return { status: 503, body: { error: 'google off' } };
      const v = await verifyGoogle(body.idToken, { ...this.google, now });
      if (!v.sub) return { status: v.error === 'keys' ? 503 : 400, body: { error: 'google', why: v.error } };
      g = await sha('g:' + v.sub);
    }
    if (kind === 'glogin') {
      const l = this.db.all('SELECT acc FROM gl WHERE h = ?', g)[0];
      const a = l && this.db.all('SELECT * FROM acc WHERE id = ?', l.acc)[0];
      if (!a) return { status: 404, body: { error: 'google', why: 'none' } };
      const b = banOf(this.db, a.id, now);
      if (b) return { status: 403, body: { error: 'ban', until: b.until, why: b.why } };
      const mine = this.data(body) || {};
      const data = mergeProgress(JSON.parse(a.data), mine);
      this.db.run('UPDATE acc SET data = ?, seen = ? WHERE id = ?', JSON.stringify(data), now, a.id);
      boardIn(this.db, a.id, data, now);
      const token = await this.token(a.id, now);
      return { status: 200, body: { ...this.view(a, data), token } };
    }

    const a = await this.who(token, now);
    if (!a) return { status: 401, body: { error: 'who' } };
    // a banned account: nothing kept, nothing on the boards (it may still be deleted)
    if (kind !== 'delete') {
      const b = banOf(this.db, a.id, now);
      if (b) return { status: 403, body: { error: 'ban', until: b.until, why: b.why } };
    }
    if (kind === 'ping') {
      ownerCheck(this.db, a, now);
      ping(this.db, a, body, now);
      const role = roleOf(this.db, a.id);
      return { status: 200, body: { ok: true, ...(role ? { role } : {}) } };
    }
    if (kind === 'admin') {
      ownerCheck(this.db, a, now);
      return admin(this.db, a, body, now);
    }

    if (kind === 'sync') {
      const mine = this.data(body);
      if (!mine) return { status: 413, body: { error: 'too big' } };
      const had = JSON.parse(a.data), data = mergeProgress(mine, had);
      // (the steps of the Mountain of Days are counted here, below: a phone cannot say how many)
      if (data.daily) { const h = had.daily || {}, y = data.daily; y.n = h.n || 0; y.last = h.last || 0; y.back = h.back || 0; y.paid = Math.min(y.paid, y.n); y.backPaid = Math.min(y.backPaid, y.back); }
      const s = JSON.stringify(data);
      if (s.length > MAX_BYTES) return { status: 413, body: { error: 'too big' } };
      this.db.run('UPDATE acc SET data = ?, seen = ? WHERE id = ?', s, now, a.id);
      boardIn(this.db, a.id, data, now);
      return { status: 200, body: this.view(a, data) };
    }
    // the Mountain of Days (src/daily/days.js): only this clock says what day it is
    if (kind === 'daily') {
      const data = JSON.parse(a.data), today = dayOf(now, body.tz), s = acceptDays(data.daily, body.days, today);
      data.daily = mergeDaily(data.daily, s);
      data.daily.last = s.last;
      this.db.run('UPDATE acc SET data = ?, seen = ? WHERE id = ?', JSON.stringify(data), now, a.id);
      return { status: 200, body: { n: data.daily.n, last: s.last, back: data.daily.back, today, now } };
    }
    if (kind === 'rename') {
      const n = tidyNick(body.nick);
      const why = nickProblem(n);
      if (why) return { status: 400, body: { error: 'nick', why } };
      const k = nickKey(n);
      if (k !== a.nkey && this.db.all('SELECT 1 FROM acc WHERE nkey = ?', k).length) return { status: 409, body: { error: 'nick', why: 'taken' } };
      if (a.renames && now - a.nick_at < RENAME_EVERY) return { status: 429, body: { error: 'wait', at: a.nick_at + RENAME_EVERY } };
      this.db.run('UPDATE acc SET nick = ?, nkey = ?, nick_at = ?, renames = renames + 1 WHERE id = ?', n, k, now, a.id);
      return { status: 200, body: this.view({ ...a, nick: n, nick_at: now, renames: a.renames + 1 }, JSON.parse(a.data)) };
    }
    if (kind === 'glink') {
      const gb = gBanned(this.db, g, now);
      if (gb) return { status: 403, body: { error: 'ban', until: gb.until, why: gb.why } };
      const l = this.db.all('SELECT acc FROM gl WHERE h = ?', g)[0];
      if (l && l.acc !== a.id) {
        const o = this.db.all('SELECT nick FROM acc WHERE id = ?', l.acc)[0];
        return { status: 409, body: { error: 'google', why: 'other', nick: o ? o.nick : '' } };
      }
      if (!l) {
        this.db.run('DELETE FROM gl WHERE acc = ?', a.id);
        this.db.run('INSERT INTO gl (h, acc, created) VALUES (?, ?, ?)', g, a.id, now);
      }
      return { status: 200, body: this.view(a, JSON.parse(a.data)) };
    }
    if (kind === 'gunlink') {
      this.db.run('DELETE FROM gl WHERE acc = ?', a.id);
      return { status: 200, body: this.view(a, JSON.parse(a.data)) };
    }
    if (kind === 'newcode') {
      const code = newCode();
      this.db.run('UPDATE acc SET rec = ? WHERE id = ?', await sha(tidyCode(code)), a.id);
      return { status: 200, body: { code } };
    }
    if (kind === 'delete') {
      // (a ban stays: kept by the account's number and its Google link)
      for (const q of ['DELETE FROM gl WHERE acc = ?', 'DELETE FROM tok WHERE acc = ?', 'DELETE FROM lb WHERE acc = ?', 'DELETE FROM xpb WHERE acc = ?', 'DELETE FROM stb WHERE acc = ?', 'DELETE FROM pres WHERE acc = ?',
        'DELETE FROM role WHERE acc = ?', 'DELETE FROM acc WHERE id = ?']) this.db.run(q, a.id);
      return { status: 200, body: { ok: true } };
    }
    return { status: 404, body: { error: 'not found' } };
  }
}

const GWEB_KEEP = 300000;
/** the page the browser game opens to sign in with Google (Google Identity Services) */
export function googlePage(clientId) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>The Climbway · Google</title>
<style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
background:#0f141c;color:#e9edf3;font:16px/1.4 system-ui,sans-serif;text-align:center;padding:20px;box-sizing:border-box}
h1{font-size:22px;margin:0}p{margin:0;max-width:340px;color:#aab4c3}#b{min-height:44px}</style></head><body>
<h1>The Climbway</h1><p id="t">Влез с Google<br>Sign in with Google</p><div id="b"></div>
<script>
var c = new URLSearchParams(location.search).get('c') || '', t = document.getElementById('t');
function say(bg, en) { t.innerHTML = bg + '<br>' + en; }
function got(r) {
  say('Момент…', 'One moment…');
  fetch('gput', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ c: c, idToken: r.credential }) })
    .then(function (x) {
      if (!x.ok) return say('Входът не успя. Опитай пак.', 'Sign-in did not work. Try again.');
      say('Готово – върни се в играта.', 'Done – back to the game.');
      setTimeout(function () { window.close(); }, 700);
    }).catch(function () { say('Няма връзка.', 'No connection.'); });
}
function go() {
  if (!/^[0-9a-f]{64}$/.test(c)) return say('Отвори това от играта.', 'Open this from the game.');
  google.accounts.id.initialize({ client_id: ${JSON.stringify(clientId)}, callback: got, ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: false });
  google.accounts.id.renderButton(document.getElementById('b'), { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'signin_with' });
  google.accounts.id.prompt();
}
</script>
<script src="https://accounts.google.com/gsi/client" async defer onload="go()" onerror="say('Google не отговаря.', 'Google does not answer.')"></script>
</body></html>`;
}

// ---------------------------------------------------------------- over HTTP (the Worker and the test server)
export const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, authorization',
  'access-control-max-age': '86400',
};

/** a Request in, a Response out */
export async function serveAccounts(core, req, ip) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  let body = {};
  if (req.method === 'POST') {
    const text = await req.text();
    if (text.length > MAX_BYTES + 4096) return new Response('{"error":"too big"}', { status: 413, headers: { ...CORS, 'content-type': 'application/json' } });
    try { body = text ? JSON.parse(text) : {}; } catch { body = {}; }
  }
  const auth = req.headers.get('authorization') || '';
  const r = await core.handle({
    method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body,
    token: auth.startsWith('Bearer ') ? auth.slice(7).trim() : '', ip,
  });
  if (r.html) {
    return new Response(r.html, { status: r.status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
      'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff' } });
  }
  return new Response(JSON.stringify(r.body), { status: r.status, headers: { ...CORS, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}

/** on Cloudflare: all the accounts in one SQLite-backed Durable Object */
export class AccountsDO {
  constructor(ctx) {
    const sql = ctx.storage.sql;
    this.core = new AccountsCore({
      all: (q, ...a) => sql.exec(q, ...a).toArray(),
      run: (q, ...a) => { sql.exec(q, ...a); },
    }, { google: GOOGLE_CLIENT_ID ? { clientId: GOOGLE_CLIENT_ID, keys: googleKeys() } : null });
  }
  fetch(req) {
    return serveAccounts(this.core, req, req.headers.get('cf-connecting-ip') || '?');
  }
}
