// Multiplayer: playing the same map with friends in one room.
//
// - Wi-Fi (the Android app): one phone opens a room, the others on the same
//   network find it (or type its number) and join. No server, no accounts.
// - Online: the same room through the room server (server/worker.mjs on
//   Cloudflare), with a 4-digit room code. Its address comes with the build
//   (RELAY_URL; tests use ?relay=ws://...).
//
// The room's host chooses the map (theirs), the mode and the power-ups, and
// starts a run: everyone starts together after a countdown on the room's
// shared clock, so the moving platforms move the same for all. Each game
// sends where its hero is 12 times a second; the others are drawn between
// those snapshots (remotes.js).
//
// The modes:
//   race   - first to the top; live standings, then the results.
//   coop   - one team: flags are shared, a friend's head is a springboard, a
//            friend standing above catches your hand, and some flags are lift
//            pads that fly everyone on them to the next flag when two or more
//            stand on them together. The team is done when all are at the top.
//   battle - a race where every other capsule is an attack: wind, ice, fog or
//            weight hits the players ahead of you; a shield stops one hit.
//   rope   - one team tied together, each to the next (rope.js): the rope
//            catches a fall and a friend hauls you up; when one falls back
//            to a flag, the whole team does. Flags are shared.
//   tag    - one chases, the others run, anywhere on the map; a touch and the
//            one touched chases. After 3 minutes the one who chased least wins.
// In every mode: emotes and quick phrases (emotes.js); in Together a fall
// leaves you as a spirit where you last stood, for a friend to come and bring
// you back (or back to the flag after a while); and once at the top you can
// watch a friend who is still climbing.
// A friend's ghost can be shared in the room and raced later alone.
import * as THREE from 'three';
import { Session } from './net/session.js';
import { WsTransport, LanTransport, lan, onLan } from './net/transports.js';
import { Remotes, F, colorOf, ghostly, worldToPlat } from './remotes.js';
import { Emotes, EMOTES, EMOTE } from './emotes.js';
import { ropeStep, ropeEdge, RopeView, ROPE } from './rope.js';
import { MAX_PLAYERS } from './net/room.js';
import { HEROES } from '../characters.js';
import { POWER, grant, consume, PK_RADIUS } from '../powerups.js';
import { PHYS } from '../config.js';
import { encode } from '../ghost.js';
import { cleanLook, MAX_LV } from '../cosmetics.js';

/** the online room server, from the build (empty: online play is "coming soon") */
// eslint-disable-next-line no-undef
export const ONLINE_URL = typeof __RELAY__ === 'string' ? __RELAY__ : '';
const LAN_PORT = 47827;
const SNAP_HZ = 12;
const COUNTDOWN = 5000;          // ms from "start" to "go"
const ATK_CYCLE = ['gust', 'ice', 'shield', 'fog', 'heavy'];
const ATK_RESPAWN = 25;          // s: an attack capsule comes back (for you) after this
const LIFT_HOLD = 1.2;           // s: two on a lift pad together for this long and up it goes
const LIFT_FLY = 2.4;            // s: the flight to the next flag
const MAPS = ['tower', 'city', 'river', 'sky', 'house', 'volcano', 'jungle', 'town', 'peak', 'market', 'book', 'fair', 'station', 'gym'];
const MODES = ['race', 'coop', 'battle', 'rope', 'tag'];
const TEAM = new Set(['coop', 'rope']);   // one team: shared flags, done when all are at the top
// a friend's numbers (points, clean, best series, comebacks, series now, falls, saved), as sent: whole and not negative
const cleanStats = (a) => Array.from({ length: 7 }, (_, i) => Math.max(0, Math.min(1e8, Math.round(+a[i] || 0))));
const SPIRIT_T = 9;              // s a fallen spirit waits for a friend (Together)
const SPIRIT_R = 1.6;            // m: a friend this close brings you back
const TAG_DUR = +((/[?&]tagdur=(\d+)/.exec(location.search) || [0, 180])[1]);   // s: a round of tag (?tagdur=: the tests)
const TAG_HEAD = 3;              // s: the first chaser waits, the others run
const TAG_BACK = 3;              // s: no tagging straight back
const TAG_R = 1.05, TAG_DY = 1.6;
// a hand up: your flag for a friend behind you (a race, a battle)
const HAND_MODES = new Set(['race', 'battle']);
const HAND_T = 15;               // s to say yes or no
const HAND_AGAIN = 20;           // s before the same friend can be asked again after a no
const HAND_GO_T = 8;             // s the "go there now" button stays after a yes
// (not firm footing to come back to: it springs, sinks, crumbles or blinks away)
const LOOSE = new Set(['bounce', 'boost', 'crumble', 'sink', 'blink', 'lift']);

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cm = (v) => Math.round(v * 100);
const relayParam = () => { const m = /[?&]relay=([^&]+)/.exec(location.search); return m ? decodeURIComponent(m[1]) : ''; };
const onlineBase = () => relayParam() || ONLINE_URL;
const hasWorlds = (map) => map === 'tower' || map === 'city';

function sget(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch { return null; } }
function sset(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }

export class MP {
  /** @param {object} api what the game lends multiplayer (see main.js) */
  constructor(api) {
    this.api = api;
    this.ses = null;
    this.kind = '';            // 'lan' | 'ws'
    this.how = null;
    this.code = '';            // what the others type to join
    this.room = null;          // the host's room state
    this.run = null;           // the run now played (or last played)
    this.inRun = false;
    this.lastRunId = 0;
    this.myFin = null;
    this.ps = new Map();       // id -> what the others do in the run { r, pg, cp, pad, fin, fl, ts, hits }
    this.jumps = 0; this.djumps = 0;
    this.snapT = 0; this.boardT = 0; this.resT = 0;
    this.drive = null;         // a lift flight or a friend's pull: { kind, t, dur, from, to }
    this.cool = { boost: 0, catch: 0 };
    this.pad = -1; this.padT = 0;
    this.atkTaken = {};
    this.retry = null;
    this.tries = 0;
    this.tab = lan ? 'lan' : 'net';
    this.rooms = [];
    this.offRooms = null;
    this.feedEls = [];
    this.remotes = new Remotes(api.scene, api.cols, { shadows: api.realShadows, tags: $('mp-tags'), fx: api.sparkles, tone: api.tone });
    this.saves = 0;            // friends I brought back in this run (Together)
    this.lookTo = new Set();   // who has my looks already
    this.atkView = null; this.atkSpots = null;
    this.lifts = null;
    this.ropeView = null;
    this.ropeSt = { held: false, haul: false, rejumpT: 0, holdT: 0, tension: 0 };
    this.ropeEdges = new Map(); this.edgeT = 0;
    this.spirit = null;        // Together: fallen, waiting where I last stood { t, x, y, z, facing, water }
    this.footing = null;       // ...that place
    this.tag = null;           // tag: { it, n, at, tot: Map id -> ms chased, done }
    this.spec = null;          // watching a friend: { id }
    this.emotes = $('emo-btn') ? new Emotes({
      btn: $('emo-btn'), wheel: $('emo-wheel'), self: $('emo-self'), t: (k) => this.t(k),
      send: (k) => { if (this.connected) this.ses.send({ t: 'emo', k }); },
      onLocal: (k, x) => { if (x.anim) this.api.heroView.startEmote(x.anim); },
      hands: () => this.handTargets(), hand: (id) => this.offerHand(id),
    }) : null;
    this.handOut = new Map();  // id -> { i, until }: my hand to a friend (waiting for the answer, or turned down)
    this.handIn = null;        // a friend's hand to me: { from, i, t, got }
    this.bind();
  }

  // ------------------------------------------------------------------ helpers
  get G() { return this.api.G; }
  get me() { return this.ses ? this.ses.id : 0; }
  get isHost() { return !!(this.ses && this.ses.isHost); }
  get connected() { return !!(this.ses && this.ses.state === 'in'); }
  now() { return this.ses ? this.ses.now() : performance.now(); }
  t(k) { return this.api.t(k); }
  myName() {
    // (the account's nickname, when there is one)
    const a = this.api.nick ? this.api.nick() : '';
    if (a) return a.slice(0, 16);
    const n = (this.api.settings.mpName || '').trim();
    if (n) return n.slice(0, 16);
    const h = HEROES.find((x) => x.id === this.api.settings.hero) || HEROES[0];
    return h.name[this.api.getLang()] || 'Player';
  }
  tok() {
    let k = sget('mpTok');
    if (!k) { k = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); sset('mpTok', k); }
    return k;
  }
  nameOf(id) { const p = this.ses && this.ses.players.get(id); return p ? p.name : '?'; }
  /** one team (shared flags, all to the top)? */
  get team() { return !!this.run && TEAM.has(this.run.mode); }
  get mode() { return this.run ? this.run.mode : ''; }
  /** the players now in this run (that we have heard from in it), and me */
  runIds() {
    const ids = [this.me];
    if (!this.run) return ids;
    for (const [id, s] of this.ps) if (id !== this.me && s.r === this.run.id && this.ses.players.has(id)) ids.push(id);
    return ids;
  }
  /** (the run's time on the shared clock, seconds; negative in the countdown) */
  runTime() { return this.run ? (this.now() - this.run.at) / 1000 : 0; }
  frozen() { return this.inRun && this.now() < this.run.at; }

  // ------------------------------------------------------------------ connecting
  /** after a page reload (a new map for the room): back into the room */
  resume() {
    const s = sget('mp');
    if (!s || !s.kind) return false;
    if (s.kind === 'lan' && !lan) { sset('mp', null); return false; }
    this.connect(s.kind, s.how, s.code);
    this.openLobby();
    return true;
  }

  connect(kind, how, code) {
    this.drop(false);
    this.open(kind, how, code);
    this.renderLobby();
  }

  /** a new connection to the room (also after a drop: the same seat, by the key) */
  open(kind, how, code) {
    const tr = kind === 'lan' ? new LanTransport(how) : new WsTransport(how.url);
    // (online: a new room only on a free code, a code to join only where someone is)
    const ses = new Session(tr, { name: this.myName(), hero: this.api.settings.hero, tok: this.tok(), want: how && how.want });
    this.ses = ses; this.kind = kind; this.how = how; this.code = code || '';
    sset('mp', { kind, how, code: this.code });
    ses.on('welcome', () => this.onWelcome());
    ses.on('players', () => this.onPlayers());
    ses.on('room', (r) => this.onRoom(r));
    ses.on('host', () => { if (this.isHost) { this.feed(this.t('mpYouHost')); this.fixRoom(); } });
    ses.on('lost', (why) => this.onLost(why));
    ses.on('refused', (why) => {
      // that code is in use: another one
      if (why === 'taken' && this.kind === 'ws' && ++this.tries < 8) { this.hostNet(true); return; }
      this.fail(why === 'full' ? 'mpFull' : why === 'none' ? 'mpNoRoom' : why === 'old' ? 'mpOld' : 'mpNet');
    });
    ses.on('leave', (m) => { this.remotes.drop(m.id); this.ps.delete(m.id); this.checkTeam(); });
    ses.on('s', (m) => this.onSnap(m));
    ses.on('fin', (m) => this.onFin(m));
    ses.on('cp', (m) => this.onCp(m));
    ses.on('lift', (m) => this.onLift(m));
    ses.on('help', (m) => this.onHelp(m));
    ses.on('atk', (m) => this.onAtk(m));
    ses.on('blk', (m) => { if (m.to === this.me || m.to === undefined) this.feed(`🛡️ ${esc(this.nameOf(m.from))} ${this.t('mpBlocked')}`); });
    ses.on('ghost', (m) => this.onGhost(m));
    ses.on('emo', (m) => this.onEmote(m));
    ses.on('rfall', (m) => this.onRopeFall(m));
    ses.on('sos', (m) => { if (this.inRun && m.r === this.run.id && this.myFin == null) this.feed(`🆘 ${esc(this.nameOf(m.from))} ${this.t('mpSos')}`); });
    ses.on('tag', (m) => this.applyTag(m));
    ses.on('look', (m) => this.onLook(m));
    ses.on('hand', (m) => this.onHand(m));
    ses.on('handr', (m) => this.onHandReply(m));
    ses.on('sbrk', (m) => this.onTeamBreak(m));
    ses.on('left', (m) => { const s = this.ps.get(m.from); if (s && this.run && m.r === this.run.id) { s.r = 0; this.checkTeam(); } });
    ses.start();
  }

  // ------------------------------------------------------------------ looks and points
  /** my level and looks (cosmetics.js) for the others: their heroes show my hat, trail and name tag */
  sendLook() {
    if (!this.connected) return;
    const pr = this.api.profile;
    this.ses.send({ t: 'look', lv: pr.lv, c: pr.lookOf(this.api.settings.hero) });
    for (const id of this.ses.players.keys()) if (id !== this.me) this.lookTo.add(id);
  }

  onLook(m) {
    if (!Number.isInteger(m.from) || m.from === this.me || !m.c || typeof m.c !== 'object') return;
    const lv = Math.max(1, Math.min(MAX_LV, m.lv | 0));
    this.remotes.setLook(m.from, cleanLook(m.c, lv), lv);
    // (someone who never had mine: came in after me)
    if (!this.lookTo.has(m.from)) this.sendLook();
  }

  /** points this run? (not in tag) */
  scoring() { return !!this.run && this.run.mode !== 'tag'; }

  /** my numbers for the others: [points, clean, best series, comebacks, series now, falls, friends saved] */
  myStats() { return [...this.api.score.stats(), this.G.falls | 0, this.saves | 0]; }

  /** I fell (one team, Together or roped): the team's series is over for all */
  onFallScore() {
    if (!this.inRun || !this.team || this.myFin != null || !this.connected) return;
    this.ses.send({ t: 'sbrk', r: this.run.id });
  }

  onTeamBreak(m) {
    if (!this.inRun || !this.team || m.r !== this.run.id || this.myFin != null) return;
    const sc = this.api.score;
    if (sc.series + sc.team >= 5) this.feed(`💔 ${esc(this.nameOf(m.from))} ${this.t('scTeamBrk')}`);
    sc.teamBreak();
    sc.team = 0;
  }

  /** Together: the friends' series count for my multiplier too */
  teamSeries() {
    const sc = this.api.score;
    if (!this.inRun || !this.team || this.myFin != null) { sc.team = 0; return; }
    let n = 0;
    for (const id of this.runIds()) {
      if (id === this.me || !this.fresh(id)) continue;
      const s = this.ps.get(id);
      if (s && s.fin == null && s.sc) n += s.sc[4] | 0;
    }
    sc.team = n;
  }

  /** the end of a run: who did what (for the awards) */
  awards(rows) {
    if (!this.scoring() || rows.length < 2) return [];
    const st = rows.filter((r) => Array.isArray(r.sc));
    if (st.length < 2) return [];
    const top = (i, min = 1, low = false) => {
      let best = null;
      for (const r of st) {
        const v = r.sc[i] | 0;
        if (v < min) continue;
        if (!best || (low ? v < best.v : v > best.v)) best = { v, r: [r] };
        else if (v === best.v) best.r.push(r);
      }
      return best;
    };
    const out = [];
    const add = (k, icon, b, txt) => { if (b && b.r.length < st.length) out.push({ k, icon, who: b.r, txt }); };
    const pts = this.api.fmtPts, P = this.t('pts');
    let b = top(0); add('pts', '🏆', b, b && `${pts(b.v)} ${P}`);
    b = top(1); add('clean', '✨', b, b && `${b.v}`);
    b = top(2, 5); add('series', '🔥', b, b && `${b.v}`);
    // the rock: no fall at all, and at the top
    const rock = st.filter((r) => (r.sc[5] | 0) === 0 && r.fin != null);
    if (rock.length && rock.length < st.length) out.push({ k: 'rock', icon: '🪨', who: rock, txt: '' });
    b = top(5, 3); add('kami', '💥', b, b && `${b.v}`);
    b = top(3); add('back', '🐦‍🔥', b, b && `${b.v}`);
    if (this.team) { b = top(6); if (b) out.push({ k: 'save', icon: '🛟', who: b.r, txt: `${b.v}` }); }
    return out;
  }

  /** the connection was lost: try again, keeping the seat and the run */
  reconnect() {
    const old = this.ses;
    if (!old) return;
    old.handlers.clear(); old.closing = true; old.stopPings();
    // (not close(): that would say bye and give the seat away; a Wi-Fi player's app is already disconnected)
    try { if (old.tr.drop) old.tr.drop(); else old.tr.close(); } catch { /* gone */ }
    this.open(this.kind, this.how, this.code);
    this.renderLobby();
  }

  /** leave the room (bye = the seat is freed at once) */
  drop(toTitle = true) {
    clearTimeout(this.retry); this.retry = null;
    if (this.inRun) this.endRun();
    if (this.ses) { const s = this.ses; this.ses = null; s.handlers.clear(); s.close(); }
    sset('mp', null);
    this.room = null; this.run = null; this.lastRunId = 0; this.code = '';
    this.ps.clear();
    this.remotes.clear();
    if (toTitle) this.api.toTitle();
  }

  onWelcome() {
    clearTimeout(this.retry); this.retry = null;
    this.lostAt = 0;
    // in the room: coming back later (a drop, a new map) is to the same seat
    if (this.how && this.how.want) { delete this.how.want; sset('mp', { kind: this.kind, how: this.how, code: this.code }); }
    // the Wi-Fi host: the room's number from the port the app really got
    if (this.kind === 'lan' && this.how && this.how.host) {
      try { const i = JSON.parse(lan.info()) || {}; if (i.ip) { this.code = this.lanCode(i.ip, i.port); sset('mp', { kind: this.kind, how: this.how, code: this.code }); } } catch { /* old app */ }
    }
    if (this.isHost && !this.ses.room) {
      // (a new room is for the map picked on the start screen: loaded first, then back in the room)
      const p = this.api.chosen();
      if (p.map !== this.api.MAP || (hasWorlds(p.map) && p.world !== this.api.WORLD)) { this.api.loadMap(p.map, p.world); return; }
      this.fixRoom();
    }
    this.lookTo.clear();
    this.sendLook();
    this.renderLobby();
  }

  /** the room's state as the host wants it: their map, and a mode */
  fixRoom() {
    if (!this.isHost) return;
    const r = this.ses.room || {};
    const want = {
      map: this.api.MAP, world: this.api.WORLD,
      mode: MODES.includes(r.mode) ? r.mode : (MODES.includes(this.api.settings.mpMode) ? this.api.settings.mpMode : 'race'),
      pw: r.pw !== false,
      run: r.map === this.api.MAP && r.world === this.api.WORLD ? r.run || null : null,
    };
    if (r.map !== want.map || r.world !== want.world || r.mode !== want.mode || r.pw !== want.pw || !('run' in r)) this.ses.setRoom(want);
  }

  setRoom(patch) {
    if (!this.isHost) return;
    const r = this.ses.room || {};
    this.ses.setRoom({ map: r.map, world: r.world, mode: r.mode, pw: r.pw, run: r.run || null, ...patch });
  }

  onPlayers() {
    const ses = this.ses;
    for (const p of ses.players.values()) if (p.id !== ses.id) this.remotes.ensure({ id: p.id, name: p.name, hero: HEROES.some((h) => h.id === p.hero) ? p.hero : 'alex' });
    for (const id of [...this.remotes.map.keys()]) if (!ses.players.has(id)) this.remotes.drop(id);
    // someone new: they get my looks
    for (const id of [...this.lookTo]) if (!ses.players.has(id)) this.lookTo.delete(id);
    if ([...ses.players.keys()].some((id) => id !== ses.id && !this.lookTo.has(id))) this.sendLook();
    this.renderLobby();
    this.renderResults();
  }

  onRoom(r) {
    if (!r || typeof r !== 'object') return;
    this.room = r;
    const map = MAPS.includes(r.map) ? r.map : null;
    const world = r.world === 'neon' ? 'neon' : 'real';
    if (map && (map !== this.api.MAP || (hasWorlds(map) && world !== this.api.WORLD))) {
      if (this.isHost) { this.fixRoom(); return; }
      // the room plays another map: load it, then come back into the room
      if (this.inRun) this.endRun();
      // (the same reload again so soon: this game cannot play that map; no endless reloads)
      const last = sget('mpLoad');
      if (last && last.map === map && last.world === world && Date.now() - last.at < 15000) { sset('mpLoad', null); this.fail('mpOld'); return; }
      sset('mpLoad', { map, world, at: Date.now() });
      this.api.loadMap(map, world);
      return;
    }
    const run = r.run;
    if (run && Number.isFinite(run.id) && Number.isFinite(run.at) && run.id !== this.lastRunId) {
      this.lastRunId = run.id;
      const fresh = this.now() < run.at + 3000;
      // a new run: everyone in the lobby or on the results goes (and a runner of an old run too)
      if (fresh || this.inRun || this.onScreen('scr-mpres')) this.beginRun(run);
    }
    this.renderLobby();
  }

  onLost(why) {
    if (!this.ses) return;
    if (!this.lostAt) this.lostAt = performance.now();
    this.renderLobby();
    // the host's own phone: nothing to come back to
    if (this.kind === 'lan' && this.how && this.how.host) { this.fail('mpClosed'); return; }
    if (performance.now() - this.lostAt > 20000 || why === 'port') { this.fail(this.kind === 'lan' ? 'mpClosed' : 'mpNet'); return; }
    this.feed(this.t('mpReconnect'));
    clearTimeout(this.retry);
    this.retry = setTimeout(() => { if (this.ses) this.reconnect(); }, why === 'join' ? 3000 : 1500);
  }

  fail(key) {
    this.api.toast(this.t(key), true);
    const inRoom = this.onScreen('scr-mp') || this.onScreen('scr-mpres') || this.inRun;
    this.drop(false);
    if (inRoom) this.openLobby();
  }

  // ------------------------------------------------------------------ the lobby
  onScreen(id) { const el = $(id); return !!el && el.classList.contains('on'); }

  openLobby() {
    this.api.showScreen('scr-mp');
    if (!this.ses) this.showTab(this.tab);
    this.renderLobby();
  }

  showTab(tab) {
    this.tab = tab;
    document.querySelectorAll('#mp-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    document.querySelectorAll('#mp-connect .mp-tab').forEach((d) => d.classList.toggle('on', d.dataset.tab === tab));
    this.discover(tab === 'lan' && !this.ses && this.onScreen('scr-mp'));
    this.api.fitUI();
  }

  /** looking for rooms on this Wi-Fi (the Android app) */
  discover(on) {
    if (!lan) return;
    if (on && !this.offRooms) {
      this.rooms = [];
      this.offRooms = onLan((ev) => {
        if (ev.e === 'rooms') { this.rooms = Array.isArray(ev.list) ? ev.list : []; this.renderRooms(); }
        else if (ev.e === 'err' && ev.code === 'discover') this.renderRooms();
      });
      try { lan.discover(true); } catch { /* old app */ }
      this.renderRooms();
    } else if (!on && this.offRooms) {
      this.offRooms(); this.offRooms = null;
      try { lan.discover(false); } catch { /* old app */ }
    }
  }

  renderRooms() {
    const box = $('mp-rooms');
    if (!box) return;
    const mapName = (m) => this.t('map' + (MAPS.includes(m) ? m[0].toUpperCase() + m.slice(1) : 'Tower'));
    box.innerHTML = this.rooms.length
      ? this.rooms.map((r, i) => `<button class="mp-room" data-i="${i}"><svg class="ic"><use href="#i-users"/></svg><span><b>${esc(r.name || '?')}</b><small>${esc(mapName(r.map))} · ${esc(r.ip)}</small></span></button>`).join('')
      : `<div class="mp-searching"><i></i>${this.t('mpSearching')}</div>`;
    box.querySelectorAll('.mp-room').forEach((b) => b.addEventListener('click', () => {
      const r = this.rooms[+b.dataset.i];
      if (r) { this.click(); this.joinLan(r.ip, r.port); }
    }));
  }

  hostLan() {
    if (!lan) return;
    let info = {};
    try { info = JSON.parse(lan.info()) || {}; } catch { /* old app */ }
    if (!info.ip) { this.api.toast(this.t('mpNoWifi'), true); return; }
    this.discover(false);
    const code = this.lanCode(info.ip, LAN_PORT);
    this.connect('lan', { host: { name: this.myName(), map: this.api.MAP } }, code);
  }

  /** a room's number: the end of the host's address (the rest is the same Wi-Fi) */
  lanCode(ip, port) {
    const p = String(ip).split('.');
    return p[3] + (port && port !== LAN_PORT ? ':' + port : '');
  }

  joinLan(ip, port) {
    this.discover(false);
    this.connect('lan', { join: { ip, port: port || LAN_PORT } }, this.lanCode(ip, port));
  }

  /** "23", "1.23", "192.168.1.23", with ":port" if it is not the usual one */
  joinLanCode(text) {
    let s = String(text || '').trim().replace(/,/g, '.');
    let port = LAN_PORT;
    const pm = /:(\d{2,5})$/.exec(s);
    if (pm) { port = +pm[1]; s = s.slice(0, pm.index); }
    const parts = s.split('.').filter((x) => x !== '');
    if (!parts.length || parts.length > 4 || parts.some((x) => !/^\d{1,3}$/.test(x) || +x > 255)) { this.api.toast(this.t('mpBadCode'), true); return; }
    let ip = parts.join('.');
    if (parts.length < 4) {
      let info = {};
      try { info = JSON.parse(lan.info()) || {}; } catch { /* old app */ }
      if (!info.ip) { this.api.toast(this.t('mpNoWifi'), true); return; }
      const mine = info.ip.split('.');
      ip = mine.slice(0, 4 - parts.length).concat(parts).join('.');
    }
    this.joinLan(ip, port);
  }

  hostNet(again = false) {
    const base = onlineBase();
    if (!base) return;
    if (!again) this.tries = 0;
    const code = String(1000 + Math.floor(Math.random() * 9000));
    this.connect('ws', { url: `${base.replace(/\/$/, '')}/r/${code}`, want: 'new' }, code);
  }

  joinNet(text) {
    const base = onlineBase();
    const code = String(text || '').replace(/\D/g, '');
    if (!base) return;
    if (code.length !== 4) { this.api.toast(this.t('mpBadCode'), true); return; }
    this.connect('ws', { url: `${base.replace(/\/$/, '')}/r/${code}`, want: 'join' }, code);
  }

  renderLobby() {
    const scr = $('scr-mp');
    if (!scr) return;
    const ses = this.ses, inRoom = !!ses;
    $('mp-connect').classList.toggle('hidden', inRoom);
    $('mp-room').classList.toggle('hidden', !inRoom);
    if (!inRoom) {
      $('mp-name').value = this.api.settings.mpName || '';
      $('mp-name').placeholder = this.myName();
      // (with an account, the nickname is the name)
      $('mp-name').closest('.mp-name-row').classList.toggle('hidden', !!(this.api.nick && this.api.nick()));
      const app = !!lan, base = onlineBase();
      $('mp-lan-note').textContent = this.t(app ? 'mpLanNote' : 'mpLanApp');
      $('mp-lan-tools').classList.toggle('hidden', !app);
      $('mp-net-note').textContent = this.t(base ? 'mpNetNote' : 'mpNetSoon');
      $('mp-net-tools').classList.toggle('hidden', !base);
      $('mp-lan-code').placeholder = this.t('mpCodePh');
      $('mp-net-code').placeholder = this.t('mpCodeNetPh');
      this.api.fitUI();
      return;
    }
    const st = ses.state;
    const status = st === 'in' ? '' : st === 'connecting' ? this.t('mpConnecting') : this.t('mpReconnect');
    $('mp-status').textContent = status;
    $('mp-status').classList.toggle('hidden', !status);
    $('mp-code').textContent = this.code || '—';
    $('mp-code-kind').textContent = this.t(this.kind === 'lan' ? 'mpCodeLan' : 'mpCodeNet');
    let ipHint = '';
    if (this.kind === 'lan' && this.how) {
      if (this.how.join) ipHint = this.how.join.ip;
      else { try { ipHint = (JSON.parse(lan.info()) || {}).ip || ''; } catch { /* old app */ } }
    }
    $('mp-code-ip').textContent = ipHint;
    // the players
    const list = [...ses.players.values()].sort((a, b) => a.id - b.id);
    $('mp-count').textContent = `${list.length}/${MAX_PLAYERS}`;
    $('mp-players').innerHTML = list.map((p) => {
      const h = HEROES.find((x) => x.id === p.hero) || HEROES[0];
      const s = this.ps.get(p.id);
      const runNow = this.room && this.room.run && s && s.r === this.room.run.id;
      const tags = [
        p.id === ses.host ? `<em class="host">${this.t('mpHost')}</em>` : '',
        p.id === ses.id ? `<em>${this.t('mpYou')}</em>` : '',
        !p.on ? `<em class="off">${this.t('mpAway')}</em>` : runNow && s.fin == null ? `<em class="run">${this.t('mpInRun')}</em>` : '',
      ].join('');
      return `<div class="mp-p${p.on ? '' : ' off'}" style="--c:${colorOf(p.id)}"><i></i><span><b>${esc(p.name)}</b><small>${esc(h.name[this.api.getLang()] || '')}</small></span>${tags}</div>`;
    }).join('') + (list.length < 2 ? `<div class="mp-p wait"><span><small>${this.t('mpWaitFriends')}</small></span></div>` : '');
    // the room's settings (only the host changes them)
    const r = this.room || {};
    const host = this.isHost;
    const mode = MODES.includes(r.mode) ? r.mode : 'race';
    document.querySelectorAll('#mp-mode button').forEach((b) => {
      b.classList.toggle('on', b.dataset.v === mode);
      b.disabled = !host;
    });
    $('mp-mode-desc').textContent = this.t('mpDesc_' + mode);
    $('mp-pw').checked = r.pw !== false;
    $('mp-pw').disabled = !host || mode === 'battle';
    $('mp-pw-row').classList.toggle('dis', !host || mode === 'battle');
    const mapKey = MAPS.includes(r.map) ? r.map : this.api.MAP;
    $('mp-map').textContent = this.t('map' + mapKey[0].toUpperCase() + mapKey.slice(1)) + (hasWorlds(mapKey) ? ' · ' + this.t(r.world === 'neon' ? 'styleNeon' : 'styleReal') : '');
    $('mp-map').classList.toggle('hidden', host);
    $('mp-maps').classList.toggle('hidden', !host);
    document.querySelectorAll('#mp-maps [data-map]').forEach((b) => b.classList.toggle('on', b.dataset.map === this.api.MAP && (!hasWorlds(b.dataset.map) || (b.dataset.look || 'real') === this.api.WORLD)));
    const run = r.run;
    const s = run && this.ps.get(this.me);
    const going = !!run && this.now() < run.at + 2 * 3600e3 && this.lastRunId === run.id && !this.inRun && !(s && s.fin != null && this.run && this.run.id === run.id);
    $('mp-start').classList.toggle('hidden', !host);
    $('mp-start').disabled = st !== 'in';
    $('mp-joinrun').classList.toggle('hidden', !going);
    $('mp-wait').classList.toggle('hidden', host || going);
    $('mp-wait').textContent = this.t('mpWaitHost');
    this.api.fitUI();
  }

  /** the host: everyone into a new run (it starts after the countdown) */
  startNew() {
    if (!this.isHost || !this.connected) return;
    const r = this.room || {};
    const id = (Date.now() % 2e9) + Math.floor(Math.random() * 1000);
    const mode = MODES.includes(r.mode) ? r.mode : 'race';
    const run = { id, at: Math.round(this.now() + COUNTDOWN), mode, pw: mode === 'battle' ? true : r.pw !== false };
    if (mode === 'tag') {
      // the first chaser: one of the players here, by lot
      const here = [...this.ses.players.values()].filter((p) => p.on).map((p) => p.id);
      run.it = here.length ? here[Math.floor(Math.random() * here.length)] : this.me;
      run.dur = TAG_DUR;
    }
    this.setRoom({ run });
  }

  /** share my best ghost of this map with the room */
  sendGhost() {
    const g = this.api.loadGhost();
    if (!g || !Array.isArray(g.data) || !g.finished) { this.api.toast(this.t('mpNoGhost'), true); return; }
    this.ses.send({ t: 'ghost', g: { v: g.v, time: g.time, finished: true, maxY: g.maxY, hero: g.hero, data: g.data, name: this.myName() } });
    this.api.toast(this.t('mpGhostSent'));
  }

  onGhost(m) {
    const g = m.g;
    if (!g || !Array.isArray(g.data) || g.data.length < 40 || !Number.isFinite(g.time) || g.v !== this.api.levelVersion) return;
    const name = String(g.name || this.nameOf(m.from)).slice(0, 16);
    const list = (this.api.store.load('fghosts', []) || []).filter((x) => x && (x.name !== name || x.time < g.time));
    if (list.some((x) => x.name === name)) return;   // theirs was already faster
    list.unshift({ v: g.v, time: g.time, finished: true, maxY: +g.maxY || 0, hero: HEROES.some((h) => h.id === g.hero) ? g.hero : 'alex', data: g.data, name, date: Date.now() });
    this.api.store.save('fghosts', list.slice(0, 5));
    this.feed(`👻 ${this.t('mpGhostGot')} ${esc(name)}`);
  }

  // ------------------------------------------------------------------ the run
  beginRun(run) {
    if (!MODES.includes(run.mode)) run.mode = 'race';
    if (this.inRun) this.endRun(true);
    this.stopWatch(false);
    this.run = run; this.inRun = true; this.myFin = null;
    this.spirit = null; this.footing = null; this.itShown = '';
    Object.assign(this.ropeSt, { held: false, haul: false, rejumpT: 0, holdT: 0, tension: 0 }); this.ropeEdges.clear();
    this.tag = run.mode === 'tag' ? { it: Number.isInteger(run.it) ? run.it : 0, n: 0, at: run.at + TAG_HEAD * 1000, tot: new Map(), done: false, dur: (+run.dur || TAG_DUR) * 1000 } : null;
    // (the others' tags: how far away they are in tag, else how high)
    this.remotes.tagText = this.tag ? (e, s) => `${Math.round(Math.hypot(s.x - this.api.player.x, s.y - this.api.player.y, s.z - this.api.player.z))} m` : null;
    this.jumps = 0; this.djumps = 0; this.snapT = 0;
    this.drive = null; this.cool.boost = this.cool.catch = 0; this.pad = -1; this.padT = 0;
    this.atkTaken = {}; this.hits = 0; this.fogT = 0; this.teamDone = false; this.saves = 0;
    this.handOut.clear(); this.closeHand();
    for (const s of this.ps.values()) { s.fin = null; s.pg = 0; s.pad = -1; s.sc = null; if (s.r !== run.id) s.r = 0; }
    this.ps.set(this.me, { r: run.id, pg: 0, cp: 0, pad: -1, fin: null, fl: 0, ts: 0, sc: null });
    this.remotes.reset();
    // where I start: side by side with the others, where there is ground
    const ids = [...this.ses.players.keys()].sort((a, b) => a - b);
    const slot = Math.max(0, ids.indexOf(this.me)), n = Math.max(1, ids.length);
    this.slotOffset = (slot - (n - 1) / 2) * 1.1;
    this.api.startRun(run, this.slotOffset);
    this.setupMode();
    $('mp-hud').classList.add('on');
    $('mp-countdown').className = '';
    this.lastCount = null;
    if (this.emotes) this.emotes.show(true);
    this.renderBoard();
  }

  /** out of the run (to the lobby); quiet: a new run follows at once */
  endRun(quiet = false) {
    if (!this.inRun) return;
    this.inRun = false;
    if (this.ses && this.run && this.myFin == null) this.ses.send({ t: 'left', r: this.run.id });
    this.drive = null;
    this.stopWatch(false);
    if (this.spirit) this.clearSpirit();
    this.closeHand(true);
    this.teardownMode();
    if (this.emotes) this.emotes.show(false);
    $('mp-hud').classList.remove('on');
    $('mp-fog').classList.remove('on');
    $('mp-countdown').className = '';
    if (!quiet) this.api.leaveRun();
  }

  /** from the pause menu: leave the run, stay in the room */
  quitRun() { this.endRun(); this.openLobby(); }

  setupMode() {
    const mode = this.run.mode;
    // battle: every other capsule (and the ones that would bend the shared clock) is an attack
    if (mode === 'battle') {
      if (!this.atkView) {
        const spots = this.api.pkSpots;
        this.atkSpots = [];
        spots.forEach((s, i) => {
          if (i % 2 === 1 || s.type === 'slow' || s.type === 'stable') {
            this.atkSpots.push({ ...s, i, type: ATK_CYCLE[this.atkSpots.length % ATK_CYCLE.length] });
          }
        });
        this.atkSet = new Set(this.atkSpots.map((s) => s.i));
        this.atkView = this.api.makePickups(this.atkSpots);
      }
      this.atkView.setVisible(true);
    } else if (this.atkView) this.atkView.setVisible(false);
    // co-op: lift pads on every other flag (never the last one before the top)
    if (mode === 'coop') this.buildLifts();
    if (mode === 'rope') this.ropeView = new RopeView(this.api.scene);
    document.body.classList.toggle('mode-tag', mode === 'tag');
  }

  teardownMode() {
    if (this.atkView) this.atkView.setVisible(false);
    if (this.ropeView) { this.ropeView.dispose(); this.ropeView = null; }
    document.body.classList.remove('mode-tag', 'mp-it');
    $('mp-it').classList.remove('on');
    if (this.lifts) {
      for (const l of this.lifts) { this.api.scene.remove(l.g); l.g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
      this.lifts = null;
    }
  }

  /** does multiplayer take this (normal) capsule away? */
  hidesSpot(i) {
    if (!this.inRun) return false;
    const sp = this.api.pkSpots[i];
    if (sp.type === 'slow' || sp.type === 'stable') return true;   // they would bend the shared clock
    if (sp.type === 'flag' && this.run.mode === 'rope') return true;  // tied together: one flag for all
    return this.run.mode === 'battle' && !!this.atkSet && this.atkSet.has(i);
  }

  liftable(i) {
    const n = this.api.level.checkpoints.length;
    return i >= 1 && i % 2 === 1 && i + 1 < n - 1;
  }

  buildLifts() {
    this.lifts = [];
    const cps = this.api.level.checkpoints;
    const ringGeo = () => new THREE.TorusGeometry(1.25, 0.07, 8, 48);
    for (let i = 0; i < cps.length; i++) {
      if (!this.liftable(i)) continue;
      const c = cps[i];
      const g = new THREE.Group();
      g.position.set(c.x, c.y + (c.hy || 0) + 0.06, c.z);
      const ring = new THREE.Mesh(ringGeo(), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.85, depthWrite: false }));
      ring.rotation.x = Math.PI / 2;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 5, 24, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      beam.position.y = 2.5;
      g.add(ring, beam);
      this.api.scene.add(g);
      this.lifts.push({ i, g, ring, beam });
    }
  }

  // ------------------------------------------------------------------ hooks from the game
  jumped(double) { if (double) this.djumps++; else this.jumps++; }

  /** the player's movement, after the power-ups and the hero's own feel */
  mods(m) {
    const fx = this.G.fx;
    if ((fx.t.iced || 0) > 0) { m.acc *= 0.2; m.run *= 0.92; }
    if (!this.inRun) return;
    // hauling a friend who hangs on the rope below: slowly
    if (this.ropeSt.haul) m.run *= ROPE.HAUL_RUN;
    // tag: the first chaser waits while the others run
    if (this.tag && this.tag.it === this.me && this.tag.n === 0 && this.now() < this.tag.at) { m.run = 0; m.jump = 0; m.airJumps = 0; }
  }

  /** before each physics step: the rope's pull */
  preStep(dt, inp) {
    if (!this.inRun || this.myFin != null || this.run.mode !== 'rope' || this.frozen() || this.G.respawnT >= 0) { this.ropeSt.held = false; this.ropeSt.haul = false; this.ropeSt.holdT = 0; return; }
    const now = this.now(), others = [], p = this.api.player;
    // (the edge the rope bends over: looked for 20 times a second)
    const look = (this.edgeT -= dt) <= 0;
    if (look) this.edgeT = 0.05;
    for (const id of this.ropeMates()) {
      const q = this.remotes.present(id, now);
      const e = this.remotes.get(id);
      if (!q || (q.fl & (F.HIDE | F.FIN))) continue;
      const o = { x: q.x, y: q.y, z: q.z, grounded: q.grounded, top: e && e.view.rig.quad ? 0.4 : 0.95, pv: null };
      if (look) this.ropeEdges.set(id, ropeEdge(this.api.cols, p, o));
      o.pv = this.ropeEdges.get(id) || null;
      others.push(o);
    }
    ropeStep(p, others, inp, dt, this.ropeSt, this.attach(this.api.heroView));
  }

  /** where the rope is tied on a hero (the waist) */
  attach(view) { return view.rig.quad ? 0.4 : 0.95; }

  /** the team on the rope, in seat order: those still climbing (the rope closes up over the others) */
  ropeChain() {
    return this.runIds().filter((id) => id === this.me ? this.myFin == null : this.ps.get(id).fin == null && this.fresh(id)).sort((a, b) => a - b);
  }

  /** the friends next to me on the rope */
  ropeMates() {
    const ids = this.ropeChain(), i = ids.indexOf(this.me);
    return i < 0 ? [] : [ids[i - 1], ids[i + 1]].filter((x) => x !== undefined);
  }

  /** held by the rope under a friend: no fall back to the flag for hanging there */
  held() { return !!(this.inRun && this.run.mode === 'rope' && this.ropeSt.held); }

  /** I fell back to a flag: tied together, the whole team does */
  onRespawn() {
    if (this.spirit) this.clearSpirit();   // ("to the flag" from the pause menu)
    if (this.inRun && this.run.mode === 'rope' && this.myFin != null) return;
    if (this.inRun && this.run.mode === 'rope' && this.connected) this.ses.send({ t: 'rfall', r: this.run.id });
  }

  onRopeFall(m) {
    if (!this.inRun || m.r !== this.run.id || this.run.mode !== 'rope' || this.myFin != null || this.frozen()) return;
    if (this.G.respawnT >= 0 || this.G.state !== 'playing') return;
    this.api.teamFall(`🪢 ${this.nameOf(m.from)} ${this.t('mpRopeFall')}`);
    this.feed(`🪢 ${esc(this.nameOf(m.from))} ${this.t('mpRopeFall')}`);
  }

  // ------------------------------------------------------------------ Together: the spirit
  /** a fall that would send me back to the flag: wait for a friend instead, where I last stood */
  trySpirit(water) {
    if (!this.inRun || this.run.mode !== 'coop' || this.myFin != null || this.spirit || this.frozen() || !this.connected) return false;
    const f = this.footing, cps = this.api.level.checkpoints;
    if (!f) return false;
    const cp = cps[Math.min(this.G.cp, cps.length - 1)];
    if (f.y < cp.y - 1) return false;                                                 // the flag is higher: go there
    if (f.y < cp.y + 1.5 && Math.hypot(f.x - cp.x, f.z - cp.z) < 12) return false;   // as good as the flag
    // a friend who can still come
    if (!this.runIds().some((id) => id !== this.me && this.ps.get(id).fin == null && this.fresh(id))) return false;
    this.spirit = { t: SPIRIT_T, x: f.x, y: f.y, z: f.z, facing: f.facing, water: !!water };
    const p = this.api.player;
    this.api.place(f.x, f.y + 0.5, f.z, f.facing);
    p.vx = p.vy = p.vz = 0; p.hang = null;
    ghostly(this.api.heroView, true);
    this.ses.send({ t: 'sos', r: this.run.id });
    this.api.sound.bubble();
    this.api.vibrate([20, 40, 20]);
    $('mp-spirit').classList.add('on');
    this.renderSpirit();
    return true;
  }

  renderSpirit() {
    if (!this.spirit) return;
    const n = Math.max(0, Math.ceil(this.spirit.t));
    if (n !== this.spiritN) { this.spiritN = n; $('mp-spirit-n').textContent = n; }
  }

  /** each physics step while a spirit: hover there; a friend who comes brings me back */
  spiritStep(dt) {
    const S = this.spirit, p = this.api.player;
    S.t -= dt;
    p.x = S.x; p.z = S.z; p.y = S.y + 0.45 + Math.sin(this.G.T * 3) * 0.08;
    p.vx = p.vy = p.vz = 0; p.grounded = true; p.ground = null; p.hang = null; p.gliding = false;
    p.facing = S.facing;
    const now = this.now();
    for (const e of this.remotes.map.values()) {
      const q = this.remotes.present(e.id, now);
      if (!q || !this.fresh(e.id) || (q.fl & (F.SPIRIT | F.HIDE | F.FIN))) continue;
      const s = this.ps.get(e.id);
      if (!s || s.r !== this.run.id) continue;
      if (Math.hypot(q.x - S.x, q.z - S.z) < SPIRIT_R && Math.abs(q.y - S.y) < 2.2) { this.revive(e.id); return; }
    }
    if (S.t <= 0) this.spiritOver();
  }

  revive(by) {
    const S = this.spirit;
    this.clearSpirit();
    this.api.place(S.x, S.y + 0.05, S.z, S.facing);
    this.ses.send({ t: 'help', to: by, k: 'revive' });
    this.feed(`🛟 ${esc(this.nameOf(by))} ${this.t('mpSaved')}`);
    this.api.toast(`${this.nameOf(by)} ${this.t('mpSaved')}`);
    this.api.sound.pop(); this.api.vibrate([10, 30, 10]);
  }

  /** nobody came (or "back to the flag"): the fall after all */
  spiritOver() {
    const S = this.spirit;
    if (!S) return;
    this.clearSpirit();
    this.api.respawnNow(S.water);
  }

  clearSpirit() {
    this.spirit = null; this.spiritN = -1;
    ghostly(this.api.heroView, false);
    $('mp-spirit').classList.remove('on');
  }

  /** a lift flight or a friend's pull moves the hero (true: it did this step) */
  driveStep(dt) {
    if (this.spirit) { this.spiritStep(dt); return true; }
    const d = this.drive;
    if (!d) return false;
    const p = this.api.player;
    d.t += dt;
    const u = Math.min(1, d.t / d.dur), e = u * u * (3 - 2 * u);
    p.x = d.from.x + (d.to.x - d.from.x) * e;
    p.z = d.from.z + (d.to.z - d.from.z) * e;
    p.y = d.from.y + (d.to.y - d.from.y) * e + Math.sin(u * Math.PI) * d.arc;
    p.vx = p.vy = p.vz = 0;
    p.grounded = false;
    if (d.face !== undefined) p.facing = d.face;
    if (u >= 1) {
      this.drive = null;
      this.api.place(d.to.x, d.to.y + 0.05, d.to.z, p.facing);
      if (d.kind === 'lift') this.api.sound.bounce();
    }
    return true;
  }

  /** after each physics step: co-op help, lift pads, attack capsules */
  step(dt) {
    if (!this.inRun || this.myFin != null) return;
    const G = this.G, p = this.api.player;
    this.cool.boost -= dt; this.cool.catch -= dt;
    if (G.respawnT >= 0 || this.drive) return;
    const mode = this.run.mode;
    if (mode === 'coop') this.coopStep(dt, p);
    if (mode === 'battle') this.battleStep(p);
    if (mode === 'tag') this.tagStep();
    // Together: the last firm footing (where a fall leaves the spirit)
    const g = p.ground;
    if (mode === 'coop' && p.grounded && g && !g.dynamic && !LOOSE.has(g.kind)) {
      const f = this.footing || (this.footing = { x: 0, y: 0, z: 0, facing: 0 });
      f.x = p.x; f.y = p.y; f.z = p.z; f.facing = p.facing;
    }
  }

  // ------------------------------------------------------------------ tag
  /** the chaser: a touch passes it on */
  tagStep() {
    const T = this.tag;
    if (!T || T.done || T.it !== this.me) return;
    const now = this.now();
    if (now < T.at + (T.n ? TAG_BACK * 1000 : 0)) return;
    const p = this.api.player;
    for (const e of this.remotes.map.values()) {
      const s = this.ps.get(e.id);
      if (!s || s.r !== this.run.id || !this.fresh(e.id)) continue;
      const q = this.remotes.present(e.id, now);
      if (!q || (q.fl & F.HIDE)) continue;
      if (Math.hypot(q.x - p.x, q.z - p.z) < TAG_R && Math.abs(q.y - p.y) < TAG_DY) {
        // (to everyone: "who", not "to", which the room server reads as a message for that one player only)
        const m = { t: 'tag', who: e.id, n: T.n + 1, at: Math.round(now), r: this.run.id };
        this.ses.send(m);
        this.applyTag({ ...m, from: this.me });
        return;
      }
    }
  }

  /** a touch (mine or another's): the one touched chases now */
  applyTag(m) {
    const T = this.tag;
    if (!T || T.done || !this.run || m.r !== this.run.id || !Number.isInteger(m.who) || !Number.isFinite(m.at) || !(m.n > T.n)) return;
    if (m.n === T.n + 1) T.tot.set(T.it, (T.tot.get(T.it) || 0) + Math.max(0, m.at - T.at));
    T.from = T.it; T.it = m.who; T.n = m.n; T.at = m.at;
    const by = m.from === this.me ? this.myName() : this.nameOf(m.from), who = m.who === this.me ? this.myName() : this.nameOf(m.who);
    this.feed(`🏷️ ${esc(by)} ${this.t('mpTagged')} ${esc(who)}`);
    if (m.who === this.me) {
      this.api.toast(this.t('mpIt'), true);
      this.api.sound.crumble(); this.api.vibrate([40, 30, 40]);
    } else if (m.from === this.me) { this.api.sound.checkpoint(); this.api.vibrate(20); }
    this.renderIt();
  }

  renderIt() {
    const me = !!(this.tag && this.tag.it === this.me && !this.tag.done);
    document.body.classList.toggle('mp-it', me);
    $('mp-it').classList.toggle('on', !!this.tag && !this.tag.done);
    if (this.tag) $('mp-it').textContent = me ? this.t('mpIt') : `🏷️ ${this.nameOf(this.tag.it)} ${this.t('mpItIs')}`;
  }

  /** ms chased so far */
  itTime(id) {
    const T = this.tag;
    if (!T) return 0;
    let v = T.tot.get(id) || 0;
    if (id === T.it && !T.done) v += Math.max(0, Math.min(this.now(), this.run.at + T.dur) - T.at);
    return v;
  }

  /** the round is over: everyone at once; the one who chased least wins */
  tagEnd() {
    const T = this.tag, end = this.run.at + T.dur;
    T.tot.set(T.it, (T.tot.get(T.it) || 0) + Math.max(0, end - T.at));
    T.at = end; T.done = true;
    const ids = this.runIds();
    for (const id of ids) { const s = this.ps.get(id); if (s) s.fin = T.dur / 1000; }
    this.myFin = T.dur / 1000;
    this.renderIt();
    const rows = this.standings();
    const place = 1 + rows.findIndex((r) => r.id === this.me);
    if (ids.length > 1) this.api.ach.unlock('mp_play');
    if (place === 1 && ids.length > 1) this.api.ach.unlock('mp_tag');
    this.api.finishRun(place === 1 ? this.t('mpTagWin') : `${this.t('ord' + Math.min(4, place))} ${this.t('mpPlace')}`);
  }

  // ------------------------------------------------------------------ emotes
  emote(k) { if (this.emotes && this.inRun) this.emotes.pick(k); }

  onEmote(m) {
    const x = EMOTE[m.k];
    if (!x || !this.inRun) return;
    const shown = this.remotes.emote(m.from, this.emotes ? this.emotes.text(m.k) : x.e, x.anim);
    // (someone out of sight: in the messages instead)
    if (!shown) this.feed(`${esc(this.nameOf(m.from))}: ${esc(this.emotes ? this.emotes.text(m.k) : x.e)}`);
  }

  // ------------------------------------------------------------------ a hand up
  // Ahead of a friend in a race or a battle, you can give them your flag (the
  // last one you passed, where you come back after a fall). They are asked:
  // yes and it is their flag too (where they come back, or go to now), no and
  // nothing changes.

  /** may I give a hand in this run at all? (my flag: not the start) */
  canHand() {
    return this.inRun && this.connected && HAND_MODES.has(this.run.mode) && !this.frozen() && this.G.cp > 0;
  }

  /** the friends behind me that my flag would help, [{ id, name, color, pg, wait }]; null: not in this mode */
  handTargets() {
    if (!this.inRun || !HAND_MODES.has(this.run.mode)) return null;
    if (!this.canHand()) return [];
    const my = Math.floor(this.api.progNow()), cp = this.G.cp, now = performance.now();
    const out = [];
    for (const id of this.runIds()) {
      if (id === this.me) continue;
      const s = this.ps.get(id);
      if (!s || s.fin != null || !this.fresh(id) || s.pg >= my || s.cp >= cp) continue;
      const o = this.handOut.get(id);
      const wait = !!(o && o.until > now && o.i >= cp);
      out.push({ id, name: this.nameOf(id), color: colorOf(id), pg: s.pg, wait });
    }
    return out.sort((a, b) => b.pg - a.pg);
  }

  /** my flag to a friend behind me (they say yes or no) */
  offerHand(id) {
    const t = this.handTargets();
    if (!t || !t.some((x) => x.id === id && !x.wait)) return;
    this.handOut.set(id, { i: this.G.cp, until: performance.now() + (HAND_T + 2) * 1000 });
    this.ses.send({ t: 'hand', to: id, r: this.run.id, i: this.G.cp });
    this.click();
    this.feed(`🤝 ${this.t('handSent')} ${esc(this.nameOf(id))}…`);
  }

  /** a friend gives me a hand: is it any use? then ask */
  onHand(m) {
    if (m.to !== undefined && m.to !== this.me) return;
    const from = m.from, cps = this.api.level.checkpoints;
    if (!Number.isInteger(from) || from === this.me || !this.inRun || m.r !== this.run.id || !HAND_MODES.has(this.run.mode)) return;
    const i = m.i;
    const no = (why) => this.ses.send({ t: 'handr', to: from, r: this.run.id, i, ok: false, why });
    if (!Number.isInteger(i) || i < 1 || i >= cps.length - 1) return;
    if (this.myFin != null) { no('fin'); return; }
    if (i <= this.G.cp) { no('have'); return; }
    // (a new hand while another waits: the older one is answered no)
    if (this.handIn && !this.handIn.got && this.handIn.from !== from) this.answerHand(false, 'busy');
    this.handIn = { from, i, t: HAND_T, got: false };
    this.renderHand();
    this.api.sound.bubble();
    this.api.vibrate([15, 40, 15]);
  }

  /** my answer to the hand I was given (ok: yes) */
  answerHand(ok, why) {
    const h = this.handIn;
    if (!h || h.got) return;
    const run = this.run;
    if (ok && (!this.inRun || this.myFin != null || h.i <= this.G.cp)) {
      // (meanwhile I got there on my own)
      this.api.toast(this.t('handPast'));
      ok = false; why = 'have';
    }
    if (this.connected && run) this.ses.send({ t: 'handr', to: h.from, r: run.id, i: h.i, ok, ...(why ? { why } : {}) });
    if (!ok) { this.closeHand(true); return; }
    this.api.setCheckpoint(h.i);
    const me = this.ps.get(this.me);
    if (me) me.cp = h.i;
    this.feed(`🚩 ${esc(this.nameOf(h.from))} ${this.t('handGave')}`);
    h.got = true; h.t = HAND_GO_T;
    this.renderHand();
  }

  /** the answer to my hand */
  onHandReply(m) {
    if (m.to !== undefined && m.to !== this.me) return;
    if (!Number.isInteger(m.from) || !this.run || m.r !== this.run.id) return;
    const o = this.handOut.get(m.from), who = this.nameOf(m.from);
    if (m.ok) {
      this.handOut.delete(m.from);
      this.feed(`🤝 ${esc(who)} ${this.t('handOk')}`);
      this.api.toast(`🤝 ${who} ${this.t('handOk')}`);
      this.api.sound.checkpoint();
      this.api.ach.add('mphand');
      return;
    }
    // (turned down: not that flag again for a while; "already past it" or busy: no wait)
    if (o) o.until = m.why === 'no' || m.why === 'time' ? performance.now() + HAND_AGAIN * 1000 : 0;
    const k = { have: 'handHave', fin: 'handFin', time: 'handTime', busy: 'handBusy' }[m.why] || 'handNo2';
    this.feed(`🤝 ${esc(who)} ${this.t(k)}`);
  }

  /** the card: the hand offered (yes / no, the time left), or taken (go there now) */
  renderHand() {
    const el = $('mp-hand'), h = this.handIn;
    if (!el) return;
    if (!h) { el.classList.remove('on'); return; }
    const cps = this.api.level.checkpoints, mine = cps[Math.min(this.G.cp, cps.length - 1)], c = cps[h.i];
    const ahead = c && mine ? Math.max(0, Math.round((c.dist != null && mine.dist != null ? c.dist - mine.dist : c.y - mine.y))) : 0;
    const key = h.got ? 'got' : 'ask';
    if (el.dataset.k !== key + h.from + ':' + h.i) {
      el.dataset.k = key + h.from + ':' + h.i;
      el.style.setProperty('--c', colorOf(h.from));
      el.style.setProperty('--t', (h.got ? HAND_GO_T : HAND_T) + 's');
      el.classList.toggle('got', h.got);
      $('mp-hand-t').textContent = h.got ? `🚩 ${this.t('handGot')}` : `🤝 ${this.nameOf(h.from)} ${this.t('handFrom')}`;
      $('mp-hand-d').textContent = h.got ? this.t('handGotD') : this.t('handWhat').replace('{m}', ahead);
      // (the bar of time left: started again)
      const bar = $('mp-hand-bar');
      bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
    }
    el.classList.add('on');
  }

  closeHand(quiet = false) {
    if (!quiet && this.handIn && !this.handIn.got) { this.answerHand(false, 'no'); return; }
    this.handIn = null;
    const el = $('mp-hand');
    if (el) { el.classList.remove('on'); el.dataset.k = ''; }
  }

  /** "go there now": to the flag I was given */
  handGo() {
    const h = this.handIn;
    if (!h || !h.got || !this.inRun || this.myFin != null) return;
    if (this.G.cp === h.i) this.api.toFlag();
    this.closeHand(true);
  }

  /** every frame: the time to answer runs out */
  handStep(dt) {
    const h = this.handIn;
    if (!h) return;
    if (this.G.state === 'paused') return;
    h.t -= dt;
    if (h.t > 0) return;
    if (h.got) this.closeHand(true);
    else this.answerHand(false, 'time');
  }

  // ------------------------------------------------------------------ watching a friend
  /** the others still climbing in this run, highest first */
  climbers() {
    if (!this.run || this.run.mode === 'tag') return [];
    return this.runIds().filter((id) => id !== this.me && this.ps.get(id).fin == null && this.fresh(id) && this.remotes.pos(id))
      .sort((a, b) => this.ps.get(b).pg - this.ps.get(a).pg);
  }

  watch(dir = 0) {
    const list = this.climbers();
    if (!list.length) { this.stopWatch(true); return; }
    let i = this.spec ? list.indexOf(this.spec.id) : -1;
    i = i < 0 ? 0 : (i + dir + list.length) % list.length;
    const fresh = !this.spec;
    this.spec = { id: list[i] };
    if (fresh) this.api.watch(true);
    $('mp-spec').classList.add('on');
    $('mp-spec-nav').classList.toggle('hidden', list.length < 2);
    this.renderSpec();
  }

  stopWatch(toResults) {
    if (!this.spec) return;
    this.spec = null;
    $('mp-spec').classList.remove('on');
    this.api.watch(false);
    if (toResults && this.run) { this.api.showScreen('scr-mpres'); this.renderResults(); }
  }

  /** where the camera looks while watching (the friend as drawn) */
  specTarget() { return this.spec ? this.remotes.pos(this.spec.id) : null; }

  renderSpec() {
    if (!this.spec) return;
    const s = this.ps.get(this.spec.id), cur = this.remotes.pos(this.spec.id);
    $('mp-spec-name').textContent = this.nameOf(this.spec.id);
    $('mp-spec-h').textContent = s ? `${s.pg} m` : '';
    $('mp-spec').style.setProperty('--c', colorOf(this.spec.id));
    if (cur && (cur.fl & F.SPIRIT)) $('mp-spec-h').textContent += ' · 🆘';
  }

  coopStep(dt, p) {
    const G = this.G;
    // a friend's head is a springboard
    if (!p.grounded && p.vy < -1 && this.cool.boost <= 0) {
      for (const e of this.remotes.map.values()) {
        const s = e.cur;
        if (!s || !e.visible || !this.fresh(e.id) || (s.fl & F.SPIRIT)) continue;   // (a spirit is no springboard)
        const top = s.y + (e.view.rig.quad ? 0.62 : 1.75);
        if (p.y < top - 0.3 || p.y > top + 0.35 || Math.hypot(p.x - s.x, p.z - s.z) > 0.6) continue;
        p.vy = PHYS.JUMP_V * 1.3 * (p.mods.jump || 1);
        p.y = Math.max(p.y, top);
        p.airJumps = p.mods.airJumps;
        this.cool.boost = 0.5;
        this.api.sound.bounce(); this.api.vibrate(18);
        this.ses.send({ t: 'help', to: e.id, k: 'boost' });
        this.jumped(false);
        break;
      }
    }
    // falling past a friend who stands above: they catch your hand
    if (!p.grounded && !p.hang && !p.gliding && this.cool.catch <= 0) {
      for (const e of this.remotes.map.values()) {
        const s = e.cur;
        if (!s || !e.visible || !s.grounded || !this.fresh(e.id) || (s.fl & F.SPIRIT)) continue;   // (nor a hand)
        const dy = s.y - p.y, dh = Math.hypot(p.x - s.x, p.z - s.z);
        if (dh > 1.2 || dy < 0.4 || dy > 2.6 || p.vy > 0) continue;
        // (only a climber who was trying to get up there: not one who jumps or walks down past them)
        if (p.airPeak > s.y + 1 || p.vx * (s.x - p.x) + p.vz * (s.z - p.z) < -0.5) continue;
        this.cool.catch = 1.5;
        const ang = Math.atan2(p.x - s.x, p.z - s.z);
        const to = { x: s.x + Math.sin(ang) * 0.45, y: s.y, z: s.z + Math.cos(ang) * 0.45 };
        this.drive = { kind: 'pull', t: 0, dur: 0.32, from: { x: p.x, y: p.y, z: p.z }, to, arc: 0.4 };
        this.api.sound.grab(); this.api.vibrate([10, 30, 10]);
        this.ses.send({ t: 'help', to: e.id, k: 'catch' });
        this.feed(`🤝 ${esc(e.name)} ${this.t('mpCaughtYou')}`);
        break;
      }
    }
    // lift pads: two or more on one together, and up they go
    const g = p.ground;
    this.pad = p.grounded && g && g.kind === 'checkpoint' && this.liftable(g.cp) ? g.cp : -1;
    if (this.pad >= 0) {
      let others = 0;
      for (const [id, s] of this.ps) if (id !== this.me && s.r === this.run.id && s.pad === this.pad && this.fresh(id)) others++;
      if (others > 0) {
        this.padT += dt;
        if (this.padT >= LIFT_HOLD) { const i = this.pad; this.launch(i); this.ses.send({ t: 'lift', i, r: this.run.id }); }
      } else this.padT = 0;
    } else this.padT = 0;
  }

  /** a lift pad: fly to the next flag */
  launch(i) {
    const p = this.api.player, cps = this.api.level.checkpoints;
    const c = cps[i + 1];
    if (!this.liftable(i) || !c || this.drive) return;
    this.padT = 0; this.pad = -1;
    const off = this.slotOffset || 0;
    const head = Math.atan2(c.nx - c.x, c.nz - c.z);
    const to = { x: c.x + Math.cos(head) * off, y: c.y + (c.hy || 0), z: c.z - Math.sin(head) * off };
    const dist = Math.hypot(to.x - p.x, to.y - p.y, to.z - p.z);
    this.drive = { kind: 'lift', t: 0, dur: Math.min(3.2, LIFT_FLY + dist / 60), from: { x: p.x, y: p.y, z: p.z }, to, arc: Math.max(4, dist * 0.25), face: head };
    this.api.sound.boost(); this.api.vibrate([12, 40, 20]);
    this.feed(`🛗 ${this.t('mpLift')}`);
  }

  battleStep(p) {
    if (!this.atkSpots) return;
    const G = this.G, cy = p.y + 0.8;
    for (const sp of this.atkSpots) {
      if (Math.abs(sp.y - cy) > 2.2) continue;
      const dx = sp.x - p.x, dy = sp.y - cy, dz = sp.z - p.z;
      if (dx * dx + dy * dy + dz * dz > PK_RADIUS * PK_RADIUS || this.atkGone(sp.i)) continue;
      if (sp.type === 'shield') {
        if (!grant(G.fx, 'shield')) { if (!sp.full) { sp.full = true; this.api.toast(this.t('pwFull')); } continue; }
        sp.full = false;
        this.atkTaken[sp.i] = G.time;
        this.api.picked(sp, 'shield');
        continue;
      }
      this.atkTaken[sp.i] = G.time;
      this.api.picked(sp, sp.type);
      this.fire(sp.type);
    }
  }

  atkGone(i) {
    const t0 = this.atkTaken[i];
    if (t0 === undefined) return false;
    if (this.G.time - t0 >= ATK_RESPAWN || this.G.time < t0) { delete this.atkTaken[i]; return false; }
    return true;
  }

  /** an attack: at the players ahead of me (or, if I lead, at all the others) */
  fire(k) {
    const mine = this.api.progNow();
    const live = this.runIds().filter((id) => id !== this.me && this.ps.get(id).fin == null);
    let tg = live.filter((id) => this.ps.get(id).pg > mine + 0.5);
    if (!tg.length) tg = live;
    if (!tg.length) { this.feed(this.t('mpNoTarget')); return; }
    this.ses.send({ t: 'atk', k, tg, r: this.run.id });
    this.hits += tg.length;
    this.api.ach.add('mphits', tg.length);
    this.feed(`${POWER[k].emoji} → ${tg.map((id) => esc(this.nameOf(id))).join(', ')}`);
  }

  onAtk(m) {
    if (!this.inRun || !this.run || m.r !== this.run.id || this.myFin != null || this.frozen()) return;
    if (!Array.isArray(m.tg) || !m.tg.includes(this.me) || !POWER[m.k] || !POWER[m.k].atk) return;
    const G = this.G, p = this.api.player, who = esc(this.nameOf(m.from));
    if (consume(G.fx, 'shield')) {
      this.ses.send({ t: 'blk', to: m.from });
      this.api.toast(`🛡️ ${this.t('mpShieldSaved')}`);
      this.api.updatePwHud();
      return;
    }
    const k = m.k;
    if (k === 'gust') {
      // blown off your feet: sideways and up, the stick can only nudge it
      const a = Math.random() * Math.PI * 2;
      p.vx += Math.sin(a) * 7.5; p.vz += Math.cos(a) * 7.5;
      p.vy = Math.max(p.vy, 7);
      p.grounded = false; p.ground = null; p.boost = 0.5;
      p.hang = null;
      this.api.sound.boost();
    } else if (k === 'ice') { grant(G.fx, 'iced'); this.api.sound.crumble(); }
    else if (k === 'heavy') { grant(G.fx, 'heavied'); this.api.sound.land(0.6); }
    else if (k === 'fog') { grant(G.fx, 'fogged'); this.api.sound.powerEnd(); }
    this.api.vibrate([30, 40, 30]);
    this.api.hitToast(k, who);
    this.api.updatePwHud();
  }

  onHelp(m) {
    // (the room server hands a message with "to" only to that player, without the "to")
    if (m.to !== undefined && m.to !== this.me) return;
    const who = esc(this.nameOf(m.from));
    if (m.k === 'boost') this.feed(`⬆️ ${who} ${this.t('mpUsedHead')}`);
    else if (m.k === 'catch') { this.feed(`🤝 ${this.t('mpYouCaught')} ${who}`); this.api.ach.add('mpcatch'); }
    else if (m.k === 'revive') { this.saves++; this.feed(`🛟 ${this.t('mpYouSaved')} ${who}!`); this.api.toast(`🛟 ${this.t('mpYouSaved')} ${this.nameOf(m.from)}!`); this.api.ach.add('mprescue'); this.api.sound.checkpoint(); }
  }

  onCheckpoint(i) {
    if (!this.inRun) return;
    const s = this.ps.get(this.me);
    if (s) s.cp = i;
    if (this.team) this.ses.send({ t: 'cp', i, r: this.run.id });
  }

  onCp(m) {
    if (!this.inRun || m.r !== this.run.id || !this.team || this.myFin != null) return;
    if (Number.isInteger(m.i) && m.i > this.G.cp && m.i < this.api.level.checkpoints.length - 1) {
      this.api.setCheckpoint(m.i);
      this.feed(`🚩 ${esc(this.nameOf(m.from))} ${this.t('mpFlagUp')}`);
    }
  }

  onLift(m) {
    if (!this.inRun || m.r !== this.run.id || this.myFin != null) return;
    // the others on the same pad fly too
    if (Number.isInteger(m.i) && this.liftable(m.i) && this.pad === m.i && !this.drive) this.launch(m.i);
  }

  /** the top: my run is over (the others may still be climbing) */
  onGoal() {
    if (!this.inRun || this.myFin != null || this.run.mode === 'tag') return;   // (tag goes on at the top too)
    const G = this.G;
    this.myFin = G.time;
    const me = this.ps.get(this.me);
    if (me) me.fin = this.myFin;
    // (the points with the finish's bonus, for the standings)
    this.api.finishScore();
    const sc = this.scoring() ? this.myStats() : null;
    if (me) me.sc = sc;
    this.ses.send({ t: 'fin', r: this.run.id, time: this.myFin, ...(sc ? { sc } : {}) });
    const ids = this.runIds();
    const others = ids.length - 1;
    if (others > 0) this.api.ach.unlock('mp_play');
    const place = 1 + ids.filter((id) => id !== this.me && this.ps.get(id).fin != null && this.ps.get(id).fin <= this.myFin).length;
    if (!this.team && place === 1 && others > 0) this.api.ach.unlock('mp_win');
    // a race: my climb as a ghost for the others to race later
    if (this.run.mode === 'race') {
      const rec = this.api.recorder;
      if (rec.ok && rec.count > 50) {
        this.ses.send({ t: 'ghost', g: { v: this.api.levelVersion, time: this.myFin, finished: true, maxY: this.api.progNow(), hero: this.api.settings.hero, data: encode(rec.d), name: this.myName() } });
      }
    }
    this.checkTeam();
    this.api.finishRun(this.team ? this.t('mpTeamUp') : place === 1 ? this.t('mpFirst') : `${this.t('ord' + Math.min(4, place))} ${this.t('mpPlace')}`);
  }

  onFin(m) {
    const s = this.ps.get(m.from);
    if (!s || !this.run || m.r !== this.run.id || !Number.isFinite(m.time)) return;
    s.fin = m.time; s.r = this.run.id;
    if (Array.isArray(m.sc)) s.sc = cleanStats(m.sc);
    if (this.inRun || this.onScreen('scr-mpres')) {
      const ids = this.runIds();
      const place = ids.filter((id) => this.ps.get(id).fin != null && this.ps.get(id).fin <= m.time).length;
      this.feed(`🏁 ${esc(this.nameOf(m.from))} ${this.team ? this.t('mpAtTop') : `· ${this.t('ord' + Math.min(4, place))} ${this.t('mpPlace')}`}`);
    }
    this.checkTeam();
    this.renderResults();
  }

  /** co-op: the whole team at the top? */
  checkTeam() {
    if (!this.run || !this.team || this.teamDone || this.myFin == null) return;
    const ids = this.runIds();
    if (ids.every((id) => this.ps.get(id).fin != null)) {
      this.teamDone = true;
      if (ids.length > 1) this.api.ach.unlock(this.run.mode === 'rope' ? 'mp_rope' : 'mp_team');
      this.feed(`🫂 ${this.t('mpTeamDone')}`);
      this.renderResults();
    }
  }

  /** a snapshot from a friend */
  onSnap(m) {
    const id = m.from;
    if (!Number.isInteger(id) || !Array.isArray(m.d) || m.d.length < 7 || !Number.isFinite(m.ts)) return;
    let s = this.ps.get(id);
    if (!s) { s = { r: 0, pg: 0, cp: 0, pad: -1, fin: null, fl: 0, ts: 0, sc: null }; this.ps.set(id, s); }
    const same = !!(this.run && m.r === this.run.id);
    if (s.r !== m.r && same) { s.fin = null; }
    s.r = m.r; s.pg = +m.pg || 0; s.cp = m.cp | 0; s.pad = Number.isInteger(m.pad) ? m.pad : -1; s.fl = m.fl | 0; s.ts = m.ts; s.seen = performance.now();
    if (Array.isArray(m.sc) && same) s.sc = cleanStats(m.sc);
    if (!same || !this.inRun) return;
    // tag: a touch I did not hear about (I came in late, or it got lost): their word for who chases
    const tg = m.tg;
    if (this.tag && !this.tag.done && Array.isArray(tg) && tg[1] > this.tag.n && Number.isInteger(tg[0]) && Number.isFinite(tg[2])) {
      Object.assign(this.tag, { it: tg[0], n: tg[1], at: tg[2] });
      this.renderIt();
    }
    const d = m.d;
    if (!d.slice(0, 7).every(Number.isFinite)) return;
    // on a moving platform: its number, where on it (cm), which way (rad/100)
    const gg = m.g;
    const g = Array.isArray(gg) && gg.length >= 5 && Number.isInteger(gg[0]) && gg[0] >= 0 && gg[0] < this.api.level.colliders.length
      && gg.slice(1, 5).every(Number.isFinite) && Math.abs(gg[1]) < 5000 && Math.abs(gg[2]) < 5000 && Math.abs(gg[3]) < 5000
      ? [gg[0], gg[1] / 100, gg[2] / 100, gg[3] / 100, gg[4] / 100] : null;
    this.remotes.push(id, {
      ts: m.ts, x: d[0] / 100, y: d[1] / 100, z: d[2] / 100, f: d[3] / 100, vx: d[4] / 100, vy: d[5] / 100, vz: d[6] / 100,
      fl: s.fl, hk: (m.hk | 0) / 100, j: m.j | 0, dj: m.dj | 0, pg: s.pg, g,
    });
  }

  fresh(id) { const s = this.ps.get(id); return !!s && performance.now() - (s.seen || 0) < 1500; }

  // ------------------------------------------------------------------ every frame
  update(dt, camera) {
    const show = this.inRun && this.G.state !== 'menu';
    this.remotes.update(dt, this.now(), this.api.worldTime(), camera, innerWidth, innerHeight, show);
    if (!this.ses) return;
    if (!this.inRun) return;
    const G = this.G, p = this.api.player;
    // the countdown
    const left = this.run.at - this.now();
    const cd = $('mp-countdown');
    if (left > -900) {
      const n = left > 0 ? Math.ceil(left / 1000) : 0;
      const shown = n > 3 ? 4 : n;   // (before 3: the mode's name, once)
      if (shown !== this.lastCount) {
        this.lastCount = shown;
        let cls;
        if (n > 3) { cd.textContent = this.t('mpGo_' + this.run.mode); cls = 'mode'; }
        else if (n > 0) { cd.textContent = String(n); cls = 'n'; this.api.sound.click(); }
        else {
          cd.textContent = this.t('mpGo'); cls = 'begin';
          this.api.sound.checkpoint(); this.api.vibrate(30); this.api.zoneBanner();
          if (this.ses.players.size >= 2) this.api.ach.unlock('mp_play');
        }
        cd.className = '';
        void cd.offsetWidth;   // (the animation again for each number)
        cd.className = 'on ' + cls;
      }
    } else if (cd.className) cd.className = '';
    // my snapshot, 12 times a second
    this.snapT -= dt;
    if (this.snapT <= 0 && this.connected) {
      this.snapT += 1 / SNAP_HZ;
      if (this.snapT < 0) this.snapT = 0;
      const fin = this.myFin != null;
      const fl = (p.grounded ? F.GROUND : 0) | (p.hang ? F.HANG | (p.hang.phase === 'climb' ? F.CLIMB : 0) : 0)
        | (p.gliding ? F.GLIDE : 0) | (fin ? F.FIN : 0) | (G.respawnT >= 0 && !fin ? F.HIDE : 0)
        | (this.spirit ? F.SPIRIT : 0) | (this.tag && !this.tag.done && this.tag.it === this.me ? F.IT : 0);
      const pg = Math.floor(this.api.progNow());
      const me = this.ps.get(this.me);
      if (me) me.pg = pg;
      const sc = this.scoring() ? this.myStats() : null;
      if (me) me.sc = sc;
      // on a moving platform (or hanging from one): where on it, so the others draw me on it
      const pc = p.hang ? p.hang.c : p.grounded ? p.ground : null;
      let g = null;
      if (pc && pc.dynamic && pc.solid && Number.isInteger(pc.id)) {
        const l = worldToPlat(pc, p.x, p.y, p.z, p.facing);
        g = [pc.id, cm(l[0]), cm(l[1]), cm(l[2]), Math.round(l[3] * 100)];
      }
      this.ses.send({
        t: 's', ts: Math.round(this.now()), r: this.run.id,
        d: [cm(p.x), cm(p.y), cm(p.z), Math.round(p.facing * 100), cm(p.vx), cm(p.vy), cm(p.vz)],
        fl, hk: p.hang ? Math.round((p.hang.k || 0) * 100) : 0, j: this.jumps, dj: this.djumps, pg, cp: G.cp, pad: this.pad,
        ...(this.tag ? { tg: [this.tag.it, this.tag.n, this.tag.at] } : {}),
        ...(sc ? { sc } : {}),
        ...(g ? { g } : {}),
      });
    }
    // battle capsules and lift pads
    if (this.atkView && this.run.mode === 'battle') {
      this.atkView.update(dt, this.api.worldTime(), p, (i) => !this.atkGone(i));
    }
    if (this.lifts) {
      const w = this.api.worldTime();
      for (const l of this.lifts) {
        let on = 0;
        for (const [id, s] of this.ps) if (s.r === this.run.id && s.pad === l.i && (id === this.me ? this.pad === l.i : this.fresh(id))) on++;
        const k = on >= 2 ? 1 : on === 1 ? 0.55 : 0.25;
        l.ring.material.opacity = 0.45 + 0.5 * k * (0.75 + 0.25 * Math.sin(w * 6));
        l.beam.material.opacity = 0.06 + 0.22 * k;
        l.ring.scale.setScalar(1 + (on >= 2 ? 0.08 * Math.sin(w * 10) : 0));
      }
    }
    // fog: a hit clouds your view for a while
    const fog = (G.fx.t.fogged || 0) > 0;
    $('mp-fog').classList.toggle('on', fog);
    // my emote's bubble over my hero
    if (this.emotes) this.emotes.update(dt, camera, this.api.heroView.holder.position, this.api.heroView.rig.quad ? 1.05 : 2.25);
    // the ropes between the team (as drawn)
    if (this.ropeView) {
      const ids = this.ropeChain(), pairs = [];
      const end = (id) => {
        if (id === this.me) { const h = this.api.heroView.holder.position; return { x: h.x, y: h.y + this.attach(this.api.heroView), z: h.z, feet: h.y, grounded: this.api.player.grounded }; }
        const e = this.remotes.get(id);
        if (!e || !e.visible || !e.cur) return null;
        const h = e.view.holder.position;
        return { x: h.x, y: h.y + this.attach(e.view), z: h.z, feet: h.y, grounded: e.cur.grounded };
      };
      const look = (this.drawEdgeT = (this.drawEdgeT || 0) - dt) <= 0;
      if (look) { this.drawEdgeT = 0.1; this.drawEdges = []; }
      for (let k = 0; k + 1 < ids.length; k++) {
        const a = end(ids[k]), b = end(ids[k + 1]);
        if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) >= ROPE.SLIP) continue;
        // over an edge (looked for 10 times a second, at the feet)
        if (look) this.drawEdges[k] = ropeEdge(this.api.cols, { x: a.x, y: a.feet, z: a.z, grounded: a.grounded }, { x: b.x, y: b.feet, z: b.z, grounded: b.grounded });
        pairs.push([a, b, (this.drawEdges && this.drawEdges[k]) || null]);
      }
      this.ropeView.draw(pairs, camera);
    }
    // Together: the spirit's countdown
    if (this.spirit) this.renderSpirit();
    // tag: the time left on the clock; the round ends for everyone at once
    if (this.tag) {
      const left = Math.max(0, (this.run.at + this.tag.dur - this.now()) / 1000);
      if (this.now() > this.run.at) { const s = this.api.fmtTime(left), el = $('timer'); if (el.textContent !== s) el.textContent = s; }
      if (!this.tag.done && left <= 0 && this.myFin == null && G.state === 'playing') this.tagEnd();
      if (this.itShown !== `${this.tag.it}:${this.tag.done}`) { this.itShown = `${this.tag.it}:${this.tag.done}`; this.renderIt(); }
    }
    // watching a friend: on to the next when they reach the top
    if (this.spec) {
      const s = this.ps.get(this.spec.id);
      if (!s || s.fin != null || !this.fresh(this.spec.id) || !this.remotes.pos(this.spec.id)) this.watch(1);
      else this.renderSpec();
    }
    // Together: the team's series
    this.teamSeries();
    // a hand up: the time to answer
    this.handStep(dt);
    // the standings, 4 times a second
    this.boardT -= dt;
    if (this.boardT <= 0) { this.boardT = 0.25; this.renderBoard(); }
    this.resT -= dt;
    if (this.resT <= 0 && this.onScreen('scr-mpres')) { this.resT = 0.5; this.renderResults(); }
  }

  /** everyone in the run, best first: those at the top by time, then by how far */
  standings() {
    const ids = this.runIds();
    const rows = ids.map((id) => ({ id, ...this.ps.get(id), name: id === this.me ? this.myName() : this.nameOf(id) }));
    // tag: who chased least first
    if (this.tag) { for (const r of rows) r.it = this.itTime(r.id); return rows.sort((a, b) => a.it - b.it || a.id - b.id); }
    return rows.sort((a, b) => (a.fin != null && b.fin != null ? a.fin - b.fin : a.fin != null ? -1 : b.fin != null ? 1 : b.pg - a.pg));
  }

  renderBoard() {
    if (!this.inRun) return;
    const rows = this.standings();
    const fmt = this.api.fmtTime;
    const coop = this.team, tag = this.tag;
    const pts = (r) => (!tag && r.sc ? `<small>${this.api.fmtPts(r.sc[0])} ${this.t('pts')}</small>` : '');
    const val = (r) => (tag ? `${!tag.done && tag.it === r.id ? '🏷️ ' : ''}${fmt(r.it / 1000)}` : (r.fin != null ? (coop ? '✔' : fmt(r.fin)) : r.pg + ' m') + pts(r));
    $('mp-board').innerHTML = rows.map((r, k) => `<div class="${r.id === this.me ? 'me' : ''}${tag && !tag.done && tag.it === r.id ? ' it' : ''}" style="--c:${colorOf(r.id)}"><u>${coop ? '' : k + 1}</u><i></i><span>${esc(r.name)}</span><b>${val(r)}</b></div>`).join('');
    // the others on the progress bar
    const track = document.querySelector('#progress .track');
    if (track) {
      const want = new Set();
      for (const r of rows) {
        if (r.id === this.me) continue;
        want.add(r.id);
        let el = track.querySelector(`.mp-dot[data-id="${r.id}"]`);
        if (!el) { el = document.createElement('i'); el.className = 'mp-dot'; el.dataset.id = r.id; el.style.setProperty('--c', colorOf(r.id)); track.appendChild(el); }
        el.style.bottom = Math.min(100, (r.fin != null ? this.api.SUMMIT : r.pg) / this.api.SUMMIT * 100) + '%';
      }
      track.querySelectorAll('.mp-dot').forEach((el) => { if (!want.has(+el.dataset.id)) el.remove(); });
    }
  }

  clearDots() { document.querySelectorAll('#progress .mp-dot').forEach((el) => el.remove()); }

  renderResults() {
    if (!this.run || !this.onScreen('scr-mpres')) return;
    const rows = this.standings();
    const fmt = this.api.fmtTime;
    const coop = this.team, tag = this.tag;
    const done = rows.filter((r) => r.fin != null).length;
    $('mpres-title').textContent = coop ? this.t(this.teamDone ? 'mpTeamDone' : 'mpTeamWait') : this.t('mpResults');
    $('mpres-sub').textContent = tag ? `${this.t('mpMode_tag')} · ${this.t('mpTagRule')}` : `${this.t('mpMode_' + this.run.mode)} · ${done}/${rows.length} ${this.t('mpAtTopN')}`;
    $('mpres-list').innerHTML = rows.map((r, k) => {
      const place = (r.fin != null || tag) && !coop ? `<u>${k + 1}</u>` : '<u></u>';
      const val = (tag ? `🏷️ ${fmt(r.it / 1000)}` : r.fin != null ? fmt(r.fin) : `${r.pg} m · ${this.t('mpStillClimbing')}`)
        + (!tag && r.sc ? `<small>${this.api.fmtPts(r.sc[0])} ${this.t('pts')}</small>` : '');
      return `<div class="mp-r${r.id === this.me ? ' me' : ''}${r.fin != null || tag ? ' fin' : ''}" style="--c:${colorOf(r.id)}">${place}<i></i><span>${esc(r.name)}</span><b>${val}</b></div>`;
    }).join('');
    // the awards (a little fun at the end): once all are at the top, or the run is over
    const aw = $('mpres-aw');
    const over = tag ? tag.done : rows.every((r) => r.fin != null) || !this.inRun;
    const list = over ? this.awards(rows) : [];
    aw.classList.toggle('on', list.length > 0);
    const key = list.map((a) => a.k + a.who.map((r) => r.id).join(',') + a.txt).join('|');
    if (aw.dataset.k !== key) {
      aw.dataset.k = key;
      aw.innerHTML = list.length ? `<h3>${this.t('awT')}</h3>` + list.map((a) => `<div class="aw" style="--c:${colorOf(a.who[0].id)}"><i>${a.icon}</i><span><b>${this.t('aw_' + a.k)}</b><small>${this.t('aw_' + a.k + '_d')}${a.txt ? ' · ' + a.txt : ''}</small></span><em>${a.who.map((r) => esc(r.name)).join(', ')}</em></div>`).join('') : '';
    }
    $('mpres-again').classList.toggle('hidden', !this.isHost);
    // someone is still climbing: watch them
    $('mpres-watch').classList.toggle('hidden', !this.inRun || this.climbers().length === 0);
    this.api.fitUI();
  }

  // ------------------------------------------------------------------ messages on screen
  feed(html) {
    const box = $('mp-feed');
    if (!box) return;
    const el = document.createElement('div');
    el.innerHTML = html;
    box.appendChild(el);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 500); }, 4200);
  }

  click() { this.api.sound.resume(); this.api.sound.click(); }

  // ------------------------------------------------------------------ the screens' buttons
  bind() {
    const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', (e) => { e.preventDefault(); this.click(); fn(); }); };
    on('mp-back', () => { this.discover(false); this.api.toTitle(); });
    on('mp-host', () => this.hostLan());
    on('mp-lan-join', () => this.joinLanCode($('mp-lan-code').value));
    on('mp-net-host', () => this.hostNet());
    on('mp-net-join', () => this.joinNet($('mp-net-code').value));
    on('mp-leave', () => this.drop(true));
    on('mp-start', () => this.startNew());
    on('mp-joinrun', () => { const r = this.room && this.room.run; if (r) this.beginRun(r); });
    on('mp-ghost', () => this.sendGhost());
    document.querySelectorAll('#mp-maps [data-map]').forEach((b) => b.addEventListener('click', () => {
      if (!this.isHost || b.classList.contains('on')) return;
      this.click();
      // the host loads the new map; back in the room, the others follow
      this.api.loadMap(b.dataset.map, b.dataset.look || this.api.settings.world);
    }));
    on('mpres-again', () => this.startNew());
    on('mpres-lobby', () => { this.endRun(); this.openLobby(); });
    on('mpres-watch', () => this.watch(0));
    on('mp-spec-prev', () => this.watch(-1));
    on('mp-spec-next', () => this.watch(1));
    on('mp-spec-close', () => this.stopWatch(true));
    on('mp-spirit-back', () => this.spiritOver());
    on('mp-hand-yes', () => this.answerHand(true));
    on('mp-hand-no', () => this.closeHand());
    on('mp-hand-go', () => this.handGo());
    on('mp-hand-x', () => this.closeHand(true));
    // a hand up from the keyboard: H opens the panel with the friends behind (the mouse is let go
    // to pick one), Y yes, N no (G: go there now)
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyH' && !e.repeat && this.emotes && this.inRun && this.G.state === 'playing' && this.handTargets()) {
        if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
        if (this.emotes.isOpen) { this.emotes.close(); return; }
        if (this.api.freeMouse) this.api.freeMouse();
        this.emotes.open();
        return;
      }
      const h = this.handIn;
      if (!h || e.repeat || this.G.state !== 'playing') return;
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      if (!h.got && e.code === 'KeyY') this.answerHand(true);
      else if (!h.got && e.code === 'KeyN') this.closeHand();
      else if (h.got && e.code === 'KeyG') this.handGo();
    });
    // emotes from the keyboard: 1-8
    window.addEventListener('keydown', (e) => {
      if (!this.inRun || e.repeat || !/^Digit[1-8]$/.test(e.code) || !(this.G.state === 'playing' || this.spec)) return;
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      this.emote(EMOTES[+e.code.slice(5) - 1].k);
    });
    document.querySelectorAll('#mp-tabs button').forEach((b) => b.addEventListener('click', () => { this.click(); this.showTab(b.dataset.tab); }));
    document.querySelectorAll('#mp-mode button').forEach((b) => b.addEventListener('click', () => {
      if (!this.isHost) return;
      this.click();
      this.api.settings.mpMode = b.dataset.v; this.api.saveSettings();
      this.setRoom({ mode: b.dataset.v });
    }));
    const pw = $('mp-pw');
    if (pw) pw.addEventListener('change', () => { if (this.isHost) this.setRoom({ pw: pw.checked }); else pw.checked = !pw.checked; });
    const name = $('mp-name');
    if (name) name.addEventListener('change', () => { this.api.settings.mpName = name.value.trim().slice(0, 16); this.api.saveSettings(); name.placeholder = this.myName(); });
    for (const id of ['mp-lan-code', 'mp-net-code']) {
      const el = $(id);
      if (el) el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $(id === 'mp-lan-code' ? 'mp-lan-join' : 'mp-net-join').click(); } });
    }
  }

  /** the Android back button on a multiplayer screen */
  back() {
    if (this.spec) { this.stopWatch(true); return true; }
    if (this.onScreen('scr-mpres')) { this.endRun(); this.openLobby(); return true; }
    if (this.onScreen('scr-mp')) { if (this.ses) this.drop(true); else { this.discover(false); this.api.toTitle(); } return true; }
    return false;
  }
}
