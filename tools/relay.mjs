// A relay for multiplayer tests and development: the same room rules as the
// online server and the Wi-Fi host (src/mp/net/room.js), over WebSockets.
//   node tools/relay.mjs [port]      ws://localhost:<port>/r/<room code>
import { WebSocketServer } from 'ws';
import { Room } from '../src/mp/net/room.js';

export function startRelay(port = 8787) {
  const rooms = new Map();
  const wss = new WebSocketServer({ port, maxPayload: 2 * 1024 * 1024 });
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
  return { wss, rooms, close: () => { clearInterval(timer); wss.close(); } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = +process.argv[2] || 8787;
  startRelay(port);
  console.log(`relay on ws://localhost:${port}/r/<code>`);
}
