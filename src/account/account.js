// The player's account on this phone: the nickname (needed to play), and the
// progress kept in the cloud with it (server/accounts.mjs). The phone always
// keeps its own copy and the game never waits for the network: a sync sends
// everything the phone has, the server merges it with what it keeps
// (src/account/merge.js: nothing is ever lost) and the merged progress comes
// back into the game.
import * as baseStore from '../storage.js';
import { MAP_PREFIX, MAP_KEYS, mergeProgress } from './merge.js';
import { tidyNick, nickProblem } from './nick.js';
import { GOOGLE_CLIENT_ID } from './google.js';

const KEY = 'account';
const SYNC_SOON = 20000;     // after something new (an achievement, a record): this long later
const SYNC_PLAY = 120000;    // ...and in a climb, where the whole progress is put together less often
const SYNC_EVERY = 300000;   // and while the game is open, this often

// the server: the same Worker as the online rooms (wss://... -> https://...)
export function accountsURL(relay) {
  if (!relay) return '';
  return relay.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/+$/, '');
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export class Account {
  /**
   * o.url      the server (none: the account is only on this phone)
   * o.off      no accounts at all (a site for web games: src/portal.js)
   * o.flush()  the game saves what it has in memory
   * o.apply()  the game reads its progress again (after a merge brought more)
   * o.changed() the account's state changed (for the menus)
   * o.playing() in a climb now (the syncs are fewer then)
   */
  constructor(o) {
    this.o = o;
    this.url = o.url || '';
    this.gclient = o.googleClient || GOOGLE_CLIENT_ID;
    this.pendingG = null;  // a Google sign-in with no account yet: linked once a name is chosen
    this.s = baseStore.load(KEY, null) || {};
    this.busy = null;
    this.timer = 0;
    this.err = '';        // the last sync's trouble: '' | 'offline' | 'taken' | 'gone'
    if (this.url) setInterval(() => this.sync(), SYNC_EVERY);
  }
  get nick() { return this.s.nick || ''; }
  /** the account is on the server (not only chosen on this phone) */
  get linked() { return !!this.s.token; }
  get code() { return this.s.code || ''; }
  get syncedAt() { return this.s.syncedAt || 0; }
  get renameAt() { return this.s.renameAt || 0; }
  /** the account is linked with a Google account */
  get google() { return !!this.s.google; }
  /**
   * Google sign-in can be offered (the game's Google client set up): the
   * Android app through its own bridge, a browser through a page on the server
   */
  get googleOn() {
    if (!this.url || !this.gclient || typeof window === 'undefined') return false;
    return !!(window.AndroidGoogle || (window.open && window.crypto && window.crypto.subtle));
  }
  /** a nickname has to be chosen (none yet, or the one chosen offline was taken meanwhile) */
  /** the account was deleted (from another phone): nothing is made again until a name is chosen */
  get gone() { return !!this.s.gone; }
  /** an administrator's role: 'owner' | 'mod' | '' */
  get role() { return this.s.role || ''; }
  /** banned now: { until (0: for good), why } | null */
  get ban() { const b = this.s.ban; return b && (!b.until || b.until > Date.now()) ? b : null; }
  get needsNick() { return !this.o.off && (!this.nick || this.err === 'taken' || this.gone); }
  save() { baseStore.save(KEY, this.s); if (this.o.changed) this.o.changed(); }

  // ------------------------------------------------------------ the progress on this phone
  collect() {
    if (this.o.flush) this.o.flush();
    const maps = {};
    for (const [m, p] of Object.entries(MAP_PREFIX)) {
      const d = {};
      for (const k of MAP_KEYS) { const v = baseStore.load(p + k, undefined); if (v !== undefined && v !== null) d[k] = v; }
      // (the game's own defaults for the laying of the jungle and the sky road)
      if (d.idols && d.idolsV === undefined) d.idolsV = 1;
      if (d.probes && d.probesV === undefined) d.probesV = 2;
      if (Object.keys(d).length) maps[m] = d;
    }
    const out = { maps };
    const ach = baseStore.load('ach', null), prof = baseStore.load('profile', null);
    if (ach) out.ach = ach;
    if (prof) out.profile = prof;
    const daily = baseStore.load('daily', null);
    if (daily) out.daily = daily;
    return out;
  }
  /** the merged progress back on the phone (only what changed is written) */
  write(data) {
    let any = false;
    this.writing = true;
    const put = (k, v) => { if (v === undefined) return; if (!same(baseStore.load(k, null), v)) { baseStore.save(k, v); any = true; } };
    if (data.ach) put('ach', data.ach);
    if (data.daily) put('daily', data.daily);
    if (data.profile) put('profile', data.profile);
    for (const [m, d] of Object.entries(data.maps || {})) {
      const p = MAP_PREFIX[m];
      if (p === undefined) continue;
      for (const k of MAP_KEYS) put(p + k, d[k]);
    }
    this.writing = false;
    if (any && this.o.apply) this.o.apply();
    return any;
  }
  take(body) {
    // (the phone may have more by now: merged with it once more)
    this.write(mergeProgress(this.collect(), body.data));
    if (body.nick) this.s.nick = body.nick;
    if (body.renameAt !== undefined) this.s.renameAt = body.renameAt;
    if (body.google !== undefined) this.s.google = !!body.google;
    this.s.role = body.role || '';
    delete this.s.ban;
    this.s.syncedAt = Date.now();
    this.err = '';
    this.save();
  }

  // ------------------------------------------------------------ the server
  async req(path, o = {}) {
    if (!this.url) return { status: 0, body: {} };
    try {
      const r = await fetch(this.url + path, {
        method: o.method || 'POST',
        headers: { 'content-type': 'application/json', ...(this.s.token && o.auth !== false ? { authorization: 'Bearer ' + this.s.token } : {}) },
        body: o.method === 'GET' ? undefined : JSON.stringify(o.body || {}),
        keepalive: !!o.keepalive,
      });
      let body = {};
      try { body = await r.json(); } catch { /* not JSON */ }
      return { status: r.status, body };
    } catch { return { status: 0, body: {} }; }
  }

  /** is a nickname free? { free, why } ('offline' when the server cannot be asked) */
  async check(nick) {
    const n = tidyNick(nick), why = nickProblem(n);
    if (why) return { free: false, why };
    if (!this.url) return { free: true, why: 'offline' };
    const r = await this.req('/acc/nick?n=' + encodeURIComponent(n), { method: 'GET', auth: false });
    if (r.status === 200) return { free: !!r.body.free, why: r.body.why || '' };
    return { free: true, why: 'offline' };
  }

  /**
   * the nickname chosen: the account is made on the server with all the
   * progress this phone has (offline: kept, and made at the next sync)
   * -> '' | 'taken' | a reason from nickProblem
   */
  async choose(nick) {
    const n = tidyNick(nick), why = nickProblem(n);
    if (why) return why;
    if (this.linked) return this.rename(n);
    this.s.nick = n;
    delete this.s.gone;
    this.err = '';
    this.save();
    const r = await this.create();
    if (r === 'taken') return 'taken';
    // signed in with Google before there was an account: linked now
    const g = this.pendingG;
    this.pendingG = null;
    if (!r && g && Date.now() - g.at < 50 * 60000) await this.googleLink(g.token);
    return '';
  }
  /** (one at a time: asked twice at once, the second would find its own nickname taken) */
  create() { return this.making || (this.making = this.make().finally(() => { this.making = null; })); }
  async make() {
    if (this.url && this.linked) return '';
    if (!this.url || !this.nick) return 'offline';
    const r = await this.req('/acc/new', { body: { nick: this.nick, data: this.collect() }, auth: false });
    if (r.status === 200 && r.body.token) {
      this.s.token = r.body.token; this.s.code = r.body.code; this.s.id = r.body.id;
      this.take(r.body);
      return '';
    }
    if (r.status === 409 || r.status === 400) { this.err = 'taken'; this.save(); return 'taken'; }
    this.err = 'offline';
    return 'offline';
  }

  /** the phone's progress up, the merged progress down */
  sync(o = {}) {
    if (this.busy) return this.busy;
    this.busy = (async () => {
      try {
        if (!this.url || !this.nick) return 'offline';
        if (this.gone) return 'gone';
        if (!this.linked) return await this.create();
        const r = await this.req('/acc/sync', { body: { data: this.collect() }, keepalive: o.keepalive });
        if (r.status === 200) { this.take(r.body); return ''; }
        if (this.banned(r)) return 'ban';
        if (r.status === 401) {
          // the account is gone (deleted from another phone): the progress stays
          // here, and a nickname is chosen again for a new one
          this.s = { nick: this.s.nick, gone: 1 };
          this.err = 'gone';
          this.save();
          return 'gone';
        }
        this.err = 'offline';
        if (this.o.changed) this.o.changed();
        return 'offline';
      } finally { this.busy = null; }
    })();
    return this.busy;
  }
  /** a ban in a reply: kept (shown on the account screen; online play off) */
  banned(r) {
    if (r.status !== 403 || r.body.error !== 'ban') return false;
    this.s.ban = { until: r.body.until || 0, why: r.body.why || '' };
    this.err = 'ban';
    this.save();
    return true;
  }
  /** "playing now": { map, mode, st: 'menu' | 'play' | 'mp' | 'off', room, hero, app } */
  async ping(info, o = {}) {
    if (!this.url || !this.linked || this.gone) return;
    const r = await this.req('/acc/ping', { body: info, keepalive: o.keepalive });
    if (r.status === 200) {
      const role = r.body.role || '';
      if (role !== this.role || this.s.ban) { this.s.role = role; delete this.s.ban; this.save(); }
    } else this.banned(r);
  }
  /** a leaderboard: { rows, me, total, v } | null (offline) */
  async top(map, mode, n = 50) {
    if (!this.url) return null;
    const r = await this.req(`/acc/top?map=${encodeURIComponent(map)}&mode=${encodeURIComponent(mode)}&n=${n}`, { method: 'GET', auth: this.linked });
    return r.status === 200 ? r.body : null;
  }
  /** a player's card (by the nickname shown on a board): {...} | 'none' | null (offline) */
  async prof(nick) {
    if (!this.url) return null;
    const r = await this.req(`/acc/prof?n=${encodeURIComponent(nick)}`, { method: 'GET', auth: false });
    return r.status === 200 ? r.body : r.status === 404 ? 'none' : null;
  }
  /** an administrator's request -> { status, body } */
  admin(op, o = {}) { return this.req('/acc/admin', { body: { ...o, op } }); }
  /** something new to keep: a sync a little later (many at once make one) */
  soon() {
    if (!this.url || this.writing) return;
    const wait = this.o.playing && this.o.playing() ? SYNC_PLAY : SYNC_SOON, at = Date.now() + wait;
    if (this.timer) { if (at >= this.due - 500) return; clearTimeout(this.timer); }   // (the climb is over: sooner)
    this.due = at;
    this.timer = setTimeout(() => { this.timer = 0; this.sync(); }, wait);
  }

  async rename(nick) {
    const n = tidyNick(nick), why = nickProblem(n);
    if (why) return why;
    if (!this.linked) { this.s.nick = n; this.err = ''; this.save(); return (await this.create()) === 'taken' ? 'taken' : ''; }
    const r = await this.req('/acc/rename', { body: { nick: n } });
    if (r.status === 200) { this.s.nick = r.body.nick; this.s.renameAt = r.body.renameAt; this.save(); return ''; }
    if (r.status === 409) return 'taken';
    if (r.status === 429 && r.body.at) return 'wait';
    if (r.status === 400) return r.body.why || 'chars';
    return 'offline';
  }

  /** this phone joins the account of a recovery code (its own progress joins in) */
  async recover(code) {
    const r = await this.req('/acc/recover', { body: { code, data: this.collect() }, auth: false });
    if (r.status === 200 && r.body.token) {
      this.s = { token: r.body.token, id: r.body.id, code: String(code).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/(.{5})(?=.)/g, '$1-') };
      this.take(r.body);
      return '';
    }
    if (r.status === 404 || r.status === 400) return 'code';
    return 'offline';
  }

  /** a new recovery code (the old one stops working) -> '' | 'offline' */
  async newCode() {
    const r = await this.req('/acc/newcode', {});
    if (r.status === 200 && r.body.code) { this.s.code = r.body.code; this.save(); return ''; }
    return 'offline';
  }

  // ------------------------------------------------------------ Google
  /** a Google ID token from the phone -> { idToken } | { error: 'cancel' | 'none' | 'fail' } */
  googleToken() {
    if (!this.googleOn) return Promise.resolve({ error: 'fail' });
    if (!window.AndroidGoogle) return this.webToken();
    return new Promise((done) => {
      const end = (o) => { clearTimeout(timer); window.__googleSignIn = null; done(o); };
      const timer = setTimeout(() => end({ error: 'fail' }), 180000);
      window.__googleSignIn = (json) => { let o; try { o = JSON.parse(json); } catch { o = { error: 'fail' }; } end(o); };
      try { window.AndroidGoogle.signIn(this.gclient); } catch { end({ error: 'fail' }); }
    });
  }
  /**
   * in a browser (the one-file game too, which has no web address Google
   * knows): the server's sign-in page in a window of its own; it hands the
   * token to the server under sha(a secret), and only this game knows the
   * secret. (Called straight from a tap: the window is opened before any wait.)
   */
  async webToken() {
    const w = window.open('about:blank', 'climbway-google', 'popup=yes,width=480,height=620');
    if (!w) return { error: 'fail' };
    const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
    const s = hex(crypto.getRandomValues(new Uint8Array(32)));
    try {
      w.location.href = this.url + '/acc/gweb?c=' + hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
    } catch { try { w.close(); } catch { /* gone */ } return { error: 'fail' }; }
    const until = Date.now() + 240000;
    let shut = 0;
    while (Date.now() < until) {
      await new Promise((ok) => setTimeout(ok, 1500));
      const r = await this.req('/acc/gget', { body: { s }, auth: false });
      if (r.status === 200 && r.body.idToken) { try { w.close(); } catch { /* gone */ } return { idToken: r.body.idToken }; }
      if (r.status === 400) break;
      // the window closed: the token may still be on its way (a few more asks)
      if (w.closed) { if (!shut) shut = Date.now(); else if (Date.now() - shut > 4500) return { error: 'cancel' }; }
    }
    try { w.close(); } catch { /* gone */ }
    return { error: 'fail' };
  }
  /**
   * this phone into the account linked with a Google account (its own
   * progress joins in) -> '' | 'none' (no account linked with it yet: kept for
   * the name chosen next) | 'cancel' | 'fail' | 'offline'
   */
  async googleLogin() {
    const g = await this.googleToken();
    if (!g.idToken) return g.error === 'cancel' ? 'cancel' : 'fail';
    const r = await this.req('/acc/glogin', { body: { idToken: g.idToken, data: this.collect() }, auth: false });
    if (r.status === 200 && r.body.token) {
      // (the recovery code is not given out: a new one can be made on the account screen)
      this.s = { token: r.body.token, id: r.body.id };
      this.take(r.body);
      return '';
    }
    if (r.status === 404) { this.pendingG = { token: g.idToken, at: Date.now() }; return 'none'; }
    return r.status === 400 ? 'fail' : 'offline';
  }
  /** this account linked with a Google account -> '' | 'other' (this.otherNick) | 'cancel' | 'fail' | 'offline' */
  async googleLink(idToken) {
    if (!this.linked) return 'offline';
    if (!idToken) {
      const g = await this.googleToken();
      if (!g.idToken) return g.error === 'cancel' ? 'cancel' : 'fail';
      idToken = g.idToken;
    }
    const r = await this.req('/acc/glink', { body: { idToken } });
    if (r.status === 200) { this.s.google = true; this.save(); return ''; }
    if (r.status === 409) { this.otherNick = r.body.nick || ''; return 'other'; }
    return r.status === 400 ? 'fail' : 'offline';
  }
  async googleUnlink() {
    const r = await this.req('/acc/gunlink', {});
    if (r.status === 200) { this.s.google = false; this.save(); return ''; }
    return 'offline';
  }

  /** the account and everything kept with it deleted from the server (the phone keeps its own copy) */
  async remove() {
    if (this.linked) {
      const r = await this.req('/acc/delete', {});
      if (r.status !== 200 && r.status !== 401) return 'offline';
    }
    this.s = {};
    this.err = '';
    this.save();
    return '';
  }
}
