// One multiplayer room: the relay between the players' games.
//
// The same rules run in three places: the test relay (tools/relay.mjs), the
// online server, and (written again in Java, LanRelay.java) on the phone that
// hosts a Wi-Fi room. The relay knows nothing about the game: it gives every
// player a seat number, passes their messages on to the others, keeps the
// host's latest room state for players who come in later, and tells the time.
//
// Messages are JSON objects with a type in `t`:
//   from a player:  hello {v, name, hero, tok, want}
//                                                 take a seat (tok: the player's own
//                                                 random key; with it the seat is kept
//                                                 through a page reload or a short drop;
//                                                 want 'new': only into an empty room,
//                                                 want 'join': only into a room with players)
//                   ping {c}                      -> pong {c, s: the relay's clock in ms}
//                   room {...}                    the host's room state (kept, passed on)
//                   bye                           leave the room
//                   anything else                 passed on to the others (or only to
//                                                 seat `to`), with `from` added
//   from the relay: welcome {id, host, players, room, s}
//                   join {p}  away {id}  leave {id}  host {id}
//                   full  old {v}  taken (want 'new', the room has players)
//                   none (want 'join', nobody in the room)
// (2: the river was laid out anew after 1.2.7: older games would race on another map;
//  3: the rope and tag modes, emotes and Together's spirits: older games would not know them;
//  4: the giant's house: older games do not have the map;
//  5: the volcano: older games do not have the map;
//  6: the jungle;
//  7: progress is the distance walked on every map, older games count the climbs' height;
//  8: the river, the city and the jungle about 6 km long;
//  9: the sky road 1240 m high, about 6 km long;
// 10: points, series and looks: older games would not count or show them;
// 11: players drawn on the moving platforms they stand on, a hand up (your flag) to a friend behind;
// 12: the Titan's gym: older games do not have the map;
// 13: the town: older games do not have the map;
// 14: wider gaps between the steps on every map: older games lay them otherwise;
// 15: the island: older games do not have the map)
export const PROTO = 15;   // (LanRelay.java carries the same number: test/room.mjs checks it)
export const MAX_PLAYERS = 4;
export const GRACE_MS = 20000;   // a dropped player keeps the seat this long

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

export class Room {
  /**
   * @param {{now?: () => number, max?: number, grace?: number}} [o]
   */
  constructor(o = {}) {
    this.now = o.now || (() => Date.now());
    this.max = o.max || MAX_PLAYERS;
    this.grace = o.grace || GRACE_MS;
    this.seats = new Map();   // id -> { id, tok, name, hero, conn, awayAt }
    this.host = 0;
    this.state = null;
    this.nextId = 1;
    this.conns = 0;           // connections open now (some may not have said hello yet)
  }

  /** nobody seated and nobody connected: the room can go */
  get empty() { return this.seats.size === 0 && this.conns === 0; }

  /** a connection: { send(obj), close() }; `seat` is set here */
  open(conn) { conn.seat = null; conn.open = true; this.conns++; }

  /** a message from a connection (already parsed) */
  message(conn, m) {
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    if (m.t === 'hello') { this.hello(conn, m); return; }
    const seat = conn.seat;
    if (!seat || seat.conn !== conn) return;
    switch (m.t) {
      case 'ping':
        conn.send({ t: 'pong', c: m.c, s: this.now() });
        return;
      case 'bye':
        this.free(seat);
        conn.seat = null;
        conn.close();
        return;
      case 'room': {
        if (seat.id !== this.host) return;
        const s = { ...m };
        delete s.from; delete s.to;
        this.state = s;
        this.others(seat, { ...s, from: seat.id });
        return;
      }
      case 'welcome': case 'join': case 'away': case 'leave': case 'host': case 'pong': case 'full': case 'old': case 'taken': case 'none':
        return;   // the relay's own words: never from a player
      default: {
        const out = { ...m, from: seat.id };
        if (Number.isInteger(m.to)) {
          delete out.to;
          const s = this.seats.get(m.to);
          if (s && s.conn) s.conn.send(out);
        } else this.others(seat, out);
      }
    }
  }

  hello(conn, m) {
    if (m.v !== PROTO) { conn.send({ t: 'old', v: PROTO }); conn.close(); return; }
    const tok = str(m.tok, 40);
    let seat = null;
    if (tok) for (const s of this.seats.values()) if (s.tok === tok) { seat = s; break; }
    if (!seat) {
      // (online room codes: a new room never lands in someone else's, a wrong code finds nobody)
      if (m.want === 'new' && this.seats.size > 0) { conn.send({ t: 'taken' }); conn.close(); return; }
      if (m.want === 'join' && this.seats.size === 0) { conn.send({ t: 'none' }); conn.close(); return; }
      if (this.seats.size >= this.max) { conn.send({ t: 'full' }); conn.close(); return; }
      seat = { id: this.nextId++, tok, name: '', hero: '', conn: null, awayAt: 0 };
      this.seats.set(seat.id, seat);
      if (!this.host) this.host = seat.id;
    }
    // the same player again (a reload, or a new connection after a drop)
    if (seat.conn && seat.conn !== conn) { const old = seat.conn; old.seat = null; old.close(); }
    if (conn.seat && conn.seat !== seat) this.free(conn.seat);
    seat.conn = conn; seat.awayAt = 0;
    seat.name = str(m.name, 16) || 'Player ' + seat.id;
    seat.hero = str(m.hero, 12);
    conn.seat = seat;
    conn.send({ t: 'welcome', id: seat.id, host: this.host, players: this.list(), room: this.state, s: this.now() });
    this.others(seat, { t: 'join', p: this.info(seat) });
  }

  /** the connection is gone (the seat waits for the player to come back) */
  close(conn) {
    if (conn.open) { conn.open = false; this.conns--; }
    const seat = conn.seat;
    conn.seat = null;
    if (!seat || seat.conn !== conn) return;
    seat.conn = null;
    seat.awayAt = this.now();
    this.others(seat, { t: 'away', id: seat.id });
  }

  /** frees the seats of players who did not come back in time (call every second or so) */
  tick() {
    const now = this.now();
    for (const s of [...this.seats.values()]) if (!s.conn && now - s.awayAt > this.grace) this.free(s);
  }

  free(seat) {
    if (!this.seats.delete(seat.id)) return;
    this.others(seat, { t: 'leave', id: seat.id });
    if (seat.id === this.host) {
      // the longest-seated player who is still here takes over
      let next = 0;
      for (const s of this.seats.values()) if (s.conn && (!next || s.id < next)) next = s.id;
      if (!next) for (const s of this.seats.values()) if (!next || s.id < next) next = s.id;
      this.host = next;
      if (next) this.others(null, { t: 'host', id: next });
    }
    if (!this.seats.size) { this.state = null; this.host = 0; }
  }

  info(s) { return { id: s.id, name: s.name, hero: s.hero, on: !!s.conn }; }
  list() { return [...this.seats.values()].map((s) => this.info(s)); }

  others(from, m) {
    for (const s of this.seats.values()) if (s !== from && s.conn) s.conn.send(m);
  }
}
