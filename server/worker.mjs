// The online room server: a Cloudflare Worker (the free plan is enough).
//
//   wss://<the worker's address>/r/<4-digit room code>
//
// Each room code is its own Durable Object, so everyone with the same code
// meets in the same place. Inside, the room follows the same rules as the
// test relay (tools/relay.mjs) and the Wi-Fi host (LanRelay.java):
// src/mp/net/room.js. The server knows nothing about the game itself.
//
// Deployed by GitHub (.github/workflows/release.yml) when the repository has
// the secret CLOUDFLARE_API_TOKEN. Locally: npx wrangler dev -c server/wrangler.toml
import { Room } from '../src/mp/net/room.js';
export { AccountsDO } from './accounts.mjs';

const MAX_MSG = 1024 * 1024;   // a ghost is the biggest message (well under this)
const RATE = 60;               // messages a second a player may send (12 snapshots + the rest)

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response('The Climbway rooms: ok\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    // the accounts (accounts.mjs): all in one place, so a nickname is never taken twice
    if (url.pathname.startsWith('/acc/')) return env.ACCOUNTS.get(env.ACCOUNTS.idFromName('main')).fetch(req);
    const m = /^\/r\/(\d{4})$/.exec(url.pathname);
    if (!m) return new Response('not found\n', { status: 404 });
    if ((req.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return new Response('a WebSocket only\n', { status: 426 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};

/** one room (one room code) */
export class RoomDO {
  constructor(state, env) {
    this.state = state;
    this.room = new Room();
    this.timer = null;
  }

  async fetch(req) {
    const [client, ws] = Object.values(new WebSocketPair());
    ws.accept();
    const conn = {
      send: (m) => { try { ws.send(JSON.stringify(m)); } catch { /* gone */ } },
      close: () => { try { ws.close(1000, 'bye'); } catch { /* gone */ } },
    };
    this.room.open(conn);
    // (a player who floods the room: their messages are dropped past the rate)
    let sec = 0, n = 0;
    ws.addEventListener('message', (ev) => {
      if (typeof ev.data !== 'string' || ev.data.length > MAX_MSG) return;
      const s = Math.floor(Date.now() / 1000);
      if (s !== sec) { sec = s; n = 0; }
      if (++n > RATE) return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      this.room.message(conn, msg);
    });
    // the player's side closed: close ours too (an unanswered close keeps their
    // browser waiting before it opens a new connection, e.g. after a page reload)
    ws.addEventListener('close', (ev) => {
      this.room.close(conn);
      try { ws.close(ev.code === 1005 || ev.code === 1006 ? 1000 : ev.code, 'bye'); } catch { /* already closed */ }
    });
    ws.addEventListener('error', () => this.room.close(conn));
    // seats of players who dropped are freed after the grace time
    if (!this.timer) {
      this.timer = setInterval(() => {
        this.room.tick();
        if (this.room.empty) { clearInterval(this.timer); this.timer = null; }
      }, 1000);
    }
    return new Response(null, { status: 101, webSocket: client });
  }
}
