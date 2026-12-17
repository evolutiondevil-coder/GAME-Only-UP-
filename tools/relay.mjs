// A relay for multiplayer tests and development: the same room rules as the
// online server and the Wi-Fi host (src/mp/net/room.js), over WebSockets.
//   node tools/relay.mjs [port]      ws://localhost:<port>/r/<room code>
// and the accounts (server/accounts.mjs, kept in memory): http://localhost:<port>/acc/...
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { Room } from '../src/mp/net/room.js';

async function accountsServer() {
  const { DatabaseSync } = await import('node:sqlite');
  const { AccountsCore, serveAccounts } = await import('../server/accounts.mjs');
  const db = new DatabaseSync(':memory:');
  // Google sign-in: the game's own client and Google's keys; for tests, a stand-in
  // (GOOGLE_TEST_KEYS: a JWK set file, GOOGLE_TEST_AUD: the client it is for)
  const { GOOGLE_CLIENT_ID, googleKeys } = await import('../src/account/google.js');
  let google = GOOGLE_CLIENT_ID ? { clientId: GOOGLE_CLIENT_ID, keys: googleKeys() } : null;
  if (process.env.GOOGLE_TEST_KEYS) {
    const { readFileSync } = await import('node:fs');
    const keys = JSON.parse(readFileSync(process.env.GOOGLE_TEST_KEYS, 'utf8')).keys;
    google = { clientId: process.env.GOOGLE_TEST_AUD || 'test-client', keys: async () => keys };
  }
  const core = new AccountsCore({ all: (q, ...a) => db.prepare(q).all(...a), run: (q, ...a) => { db.prepare(q).run(...a); } }, { google });
  return async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const r = await serveAccounts(core, new Request('http://localhost' + req.url, { method: req.method, headers: req.headers, body: req.method === 'POST' ? body : undefined }), req.socket.remoteAddress || '?');
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
  };
}

export function startRelay(port = 8787) {
  const rooms = new Map();
  const acc = accountsServer();
  const server = http.createServer(async (req, res) => {
    if (req.url.startsWith('/acc/')) return (await acc)(req, res);
    res.writeHead(404); res.end();
  });
  server.listen(port);
  const wss = new WebSocketServer({ server, maxPayload: 2 * 1024 * 1024 });
  wss.on('connection', (ws, req) => {
    const code = (req.url || '').replace(/^\/r\//, '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || 'main';
    let room = rooms.get(code);
    if (!room) { room = new Room(); rooms.set(code, room); }
    const conn = {
      send: (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); },
      close: () => { try { ws.close(); } catch { /* gone */ } },
    };
    room.open(conn);
    ws.on('message', (data) => {
      let m;
      try { m = JSON.parse(data.toString()); } catch { return; }
      room.message(conn, m);
    });
    ws.on('close', () => room.close(conn));
  });
  const timer = setInterval(() => {
    for (const [code, room] of rooms) { room.tick(); if (room.empty) rooms.delete(code); }
  }, 1000);
  return { wss, rooms, close: () => { clearInterval(timer); wss.close(); server.close(); } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = +process.argv[2] || 8787;
  startRelay(port);
  console.log(`relay on ws://localhost:${port}/r/<code>`);
}
