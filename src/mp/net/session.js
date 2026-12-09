// A player's side of a room: the seat, the other players, the host's room
// state and a clock shared with everyone in the room.
//
// The shared clock: the relay's own clock, learnt from ping / pong round trips
// (the quickest round trip of the last few gives the best estimate). Every
// game times the race and its moving platforms by it, so all of them see the
// same start and the same platforms at the same moment.
import { PROTO } from './room.js';

export class Session {
  /**
   * @param {object} transport see transports.js
   * @param {{name: string, hero: string, tok: string, want?: 'new'|'join'}} me
   */
  constructor(transport, me) {
    this.tr = transport;
    this.me = me;
    this.id = 0;
    this.host = 0;
    this.players = new Map();   // id -> { id, name, hero, on }
    this.room = null;           // the host's latest room state
    this.handlers = new Map();
    this.offset = 0;            // shared clock = performance.now() + offset
    this.samples = [];          // [rtt, offset]
    this.synced = false;
    this.state = 'connecting';  // connecting | in | lost | closed
    this.lastHeard = performance.now();
    this.pingT = null;
    this.closing = false;
  }

  get isHost() { return this.id !== 0 && this.id === this.host; }
  get count() { return this.players.size; }

  on(type, fn) {
    if (!this.handlers.has(type)) this.handlers.set(type, new Set());
    this.handlers.get(type).add(fn);
    return () => this.handlers.get(type).delete(fn);
  }
  emit(type, m) { const h = this.handlers.get(type); if (h) for (const f of [...h]) f(m); }

  start() {
    const tr = this.tr;
    tr.onopen = () => {
      this.lastHeard = performance.now();
      const hi = { t: 'hello', v: PROTO, name: this.me.name, hero: this.me.hero, tok: this.me.tok };
      if (this.me.want) hi.want = this.me.want;
      tr.send(hi);
    };
    tr.onmessage = (m) => this.handle(m);
    tr.onclose = (why) => {
      if (this.closing) return;
      this.stopPings();
      this.state = 'lost';
      this.emit('lost', why);
    };
    tr.open();
  }

  handle(m) {
    this.lastHeard = performance.now();
    switch (m.t) {
      case 'welcome':
        this.me.want = undefined;   // (in now: a new connection later is the same seat again)
        this.id = m.id; this.host = m.host;
        this.players = new Map((m.players || []).map((p) => [p.id, p]));
        this.room = m.room || null;
        if (!this.synced) this.offset = m.s - performance.now();
        this.state = 'in';
        this.startPings();
        this.emit('welcome', m);
        this.emit('players');
        if (this.room) this.emit('room', this.room);
        break;
      case 'join': this.players.set(m.p.id, m.p); this.emit('players'); this.emit('join', m.p); break;
      case 'away': { const p = this.players.get(m.id); if (p) p.on = false; this.emit('players'); this.emit('away', m); break; }
      case 'leave': this.players.delete(m.id); this.emit('players'); this.emit('leave', m); break;
      case 'host': this.host = m.id; this.emit('players'); this.emit('host', m); break;
      case 'pong': this.clock(m); break;
      case 'room': this.room = m; this.emit('room', m); break;
      case 'full': case 'old': case 'taken': case 'none': this.closing = true; this.state = 'closed'; this.emit('refused', m.t); break;
      default:
        if (Number.isInteger(m.from)) {
          const p = this.players.get(m.from);
          if (p && !p.on) { p.on = true; this.emit('players'); }
        }
        this.emit(m.t, m);
    }
  }

  // ---- the shared clock ------------------------------------------------------
  startPings() {
    this.stopPings();
    let n = 0;
    const ping = () => {
      this.tr.send({ t: 'ping', c: performance.now() });
      n++;
      // quickly at first (a good estimate before the race starts), then now and then
      this.pingT = setTimeout(ping, n < 6 ? 250 : 4000);
      // nothing from the relay for a long time: the connection is dead
      if (performance.now() - this.lastHeard > 14000) { this.stopPings(); this.state = 'lost'; this.emit('lost', 'timeout'); }
    };
    ping();
  }
  stopPings() { clearTimeout(this.pingT); this.pingT = null; }
  clock(m) {
    const now = performance.now(), rtt = now - m.c;
    if (!(rtt >= 0) || rtt > 5000) return;
    this.samples.push([rtt, m.s + rtt / 2 - now]);
    if (this.samples.length > 8) this.samples.shift();
    let best = this.samples[0];
    for (const s of this.samples) if (s[0] < best[0]) best = s;
    const was = this.synced;
    this.offset = best[1];
    this.rtt = best[0];
    this.synced = this.samples.length >= 3;
    if (this.synced && !was) this.emit('synced');
  }
  /** the shared clock (ms) */
  now() { return performance.now() + this.offset; }

  // ---- sending ---------------------------------------------------------------
  send(m) { this.tr.send(m); }
  /** the host's room state: kept by the relay for later arrivals */
  setRoom(state) {
    if (!this.isHost) return;
    this.room = { t: 'room', ...state, from: this.id };
    this.tr.send({ t: 'room', ...state });
    this.emit('room', this.room);
  }
  close() {
    this.closing = true;
    this.stopPings();
    this.state = 'closed';
    try { this.tr.send({ t: 'bye' }); } catch { /* gone */ }
    setTimeout(() => this.tr.close(), 50);
  }
}
