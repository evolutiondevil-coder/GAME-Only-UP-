// The room rules (src/mp/net/room.js), tested through real connections.
//   node test/room.mjs            the JavaScript relay (in memory)
//   node test/room.mjs tcp:PORT   the Java relay of the Wi-Fi host (LanRelay.java),
//                                 one JSON message per line over TCP
//   node test/room.mjs ws://HOST  the online server (server/worker.mjs, e.g. under
//                                 `wrangler dev`): each check in its own room code
// All must behave the same.
import net from 'node:net';
import { readFileSync } from 'node:fs';
import { Room, PROTO } from '../src/mp/net/room.js';

const target = process.argv[2] || 'mem';
let clock = 1000;
let room = null;

function memClient() {
  const c = { msgs: [], closed: false };
  const conn = {
    send: (m) => { c.msgs.push(JSON.parse(JSON.stringify(m))); },
    close: () => { if (!c.closed) { c.closed = true; room.close(conn); } },
  };
  room.open(conn);
  c.send = (m) => { if (!c.closed) room.message(conn, m); };
  c.drop = () => { if (!c.closed) { c.closed = true; room.close(conn); } };
  return Promise.resolve(c);
}

function tcpClient(port) {
  return new Promise((ok, bad) => {
    const c = { msgs: [], closed: false };
    const s = net.connect(port, '127.0.0.1', () => ok(c));
    let buf = '';
    s.setEncoding('utf8');
    s.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); if (line.trim()) c.msgs.push(JSON.parse(line)); }
    });
    s.on('close', () => { c.closed = true; });
    s.on('error', (e) => { c.closed = true; bad(e); });
    c.send = (m) => s.write(JSON.stringify(m) + '\n');
    c.drop = () => s.destroy();
  });
}

let code = 1000;   // (online: a new room code for each check)
async function wsClient(base) {
  const { WebSocket } = await import('ws');
  return new Promise((ok, bad) => {
    const c = { msgs: [], closed: false };
    const ws = new WebSocket(`${base.replace(/\/$/, '')}/r/${code}`);
    ws.on('open', () => ok(c));
    ws.on('message', (d) => c.msgs.push(JSON.parse(d.toString())));
    ws.on('close', () => { c.closed = true; });
    ws.on('error', (e) => { c.closed = true; bad(e); });
    c.send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
    c.drop = () => ws.terminate();
  });
}
const remote = target.startsWith('tcp:') || target.startsWith('ws');
const client = () => (target.startsWith('tcp:') ? tcpClient(+target.slice(4)) : target.startsWith('ws') ? wsClient(target) : memClient());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(c, pred, what, ms = 3000) {
  const t0 = Date.now();
  for (;;) {
    const i = c.msgs.findIndex(pred);
    if (i >= 0) return c.msgs.splice(i, 1)[0];
    if (Date.now() - t0 > ms) throw new Error('timed out waiting for ' + what + ' (have ' + JSON.stringify(c.msgs) + ')');
    await sleep(10);
  }
}
async function none(c, pred, what, ms = 150) {
  await sleep(ms);
  if (c.msgs.some(pred)) throw new Error('unexpected ' + what + ': ' + JSON.stringify(c.msgs.filter(pred)));
}
let fails = 0;
async function check(name, fn) {
  if (!remote) { clock = 1000; room = new Room({ now: () => clock, max: 4, grace: 20000 }); }
  code = 1000 + Math.floor(Math.random() * 9000);
  try { await fn(); console.log('ok  ', name); } catch (e) { fails++; console.log('FAIL', name, '-', e.message); }
}
const hello = (c, name, tok) => c.send({ t: 'hello', v: PROTO, name, hero: 'alex', tok });

// TCP: one relay for all checks (it is the host's own; each check uses new players)
let seq = 0;
const tok = (s) => s + '-' + (++seq) + '-' + Math.random().toString(36).slice(2, 7);

await check('seats, host, welcome and join', async () => {
  const a = await client(), b = await client();
  hello(a, 'Ana', tok('a'));
  const wa = await waitFor(a, (m) => m.t === 'welcome', 'welcome a');
  if (!(wa.id > 0) || typeof wa.s !== 'number') throw new Error('bad welcome ' + JSON.stringify(wa));
  hello(b, 'Bob', tok('b'));
  const wb = await waitFor(b, (m) => m.t === 'welcome', 'welcome b');
  if (wb.id === wa.id) throw new Error('same seat');
  if (wb.players.length < 2 || !wb.players.some((p) => p.name === 'Ana' && p.on)) throw new Error('players ' + JSON.stringify(wb.players));
  const j = await waitFor(a, (m) => m.t === 'join', 'join at a');
  if (j.p.name !== 'Bob' || j.p.id !== wb.id) throw new Error('join ' + JSON.stringify(j));
  if (wb.host !== wa.host) throw new Error('host differs');
  a.send({ t: 'bye' }); b.send({ t: 'bye' });
  await sleep(50);
});

await check('messages go to the others with from; to: one player only', async () => {
  const a = await client(), b = await client(), c = await client();
  hello(a, 'A', tok('a')); hello(b, 'B', tok('b')); hello(c, 'C', tok('c'));
  const ia = (await waitFor(a, (m) => m.t === 'welcome', 'wa')).id;
  const ib = (await waitFor(b, (m) => m.t === 'welcome', 'wb')).id;
  await waitFor(c, (m) => m.t === 'welcome', 'wc');
  a.send({ t: 's', d: [1, 2, 3], from: 99 });
  const gb = await waitFor(b, (m) => m.t === 's', 's at b');
  await waitFor(c, (m) => m.t === 's', 's at c');
  if (gb.from !== ia || gb.d[2] !== 3) throw new Error('relayed ' + JSON.stringify(gb));
  await none(a, (m) => m.t === 's', 'echo to the sender');
  a.send({ t: 'atk', k: 'ice', to: ib });
  const ab = await waitFor(b, (m) => m.t === 'atk', 'atk at b');
  if (ab.to !== undefined || ab.from !== ia) throw new Error('to-message ' + JSON.stringify(ab));
  await none(c, (m) => m.t === 'atk', 'atk at c');
  for (const x of [a, b, c]) x.send({ t: 'bye' });
  await sleep(50);
});

await check('ping -> pong with the relay clock', async () => {
  const a = await client();
  hello(a, 'A', tok('a'));
  await waitFor(a, (m) => m.t === 'welcome', 'welcome');
  a.send({ t: 'ping', c: 12.5 });
  const p = await waitFor(a, (m) => m.t === 'pong', 'pong');
  if (p.c !== 12.5 || typeof p.s !== 'number') throw new Error('pong ' + JSON.stringify(p));
  a.send({ t: 'bye' });
  await sleep(50);
});

await check('room state: only from the host, kept for later arrivals', async () => {
  const a = await client(), b = await client();
  hello(a, 'Host', tok('h'));
  const wa = await waitFor(a, (m) => m.t === 'welcome', 'welcome a');
  hello(b, 'B', tok('b'));
  await waitFor(b, (m) => m.t === 'welcome', 'welcome b');
  const host = wa.host === wa.id ? a : b;
  const other = host === a ? b : a;
  other.send({ t: 'room', map: 'evil' });
  await none(host, (m) => m.t === 'room', 'room from a non-host');
  host.send({ t: 'room', map: 'sky', mode: 'race' });
  const r = await waitFor(other, (m) => m.t === 'room', 'room at other');
  if (r.map !== 'sky') throw new Error('room ' + JSON.stringify(r));
  const c = await client();
  hello(c, 'Late', tok('c'));
  const wc = await waitFor(c, (m) => m.t === 'welcome', 'welcome c');
  if (!wc.room || wc.room.map !== 'sky') throw new Error('late room ' + JSON.stringify(wc.room));
  for (const x of [a, b, c]) x.send({ t: 'bye' });
  await sleep(50);
});

await check('a dropped player keeps the seat and comes back with the same key', async () => {
  const a = await client(), b = await client();
  const ka = tok('a');
  hello(a, 'A', ka); hello(b, 'B', tok('b'));
  const ia = (await waitFor(a, (m) => m.t === 'welcome', 'wa')).id;
  await waitFor(b, (m) => m.t === 'welcome', 'wb');
  a.drop();
  const aw = await waitFor(b, (m) => m.t === 'away', 'away');
  if (aw.id !== ia) throw new Error('away ' + JSON.stringify(aw));
  const a2 = await client();
  hello(a2, 'A', ka);
  const w2 = await waitFor(a2, (m) => m.t === 'welcome', 'welcome again');
  if (w2.id !== ia) throw new Error('new seat ' + w2.id + ' instead of ' + ia);
  const j = await waitFor(b, (m) => m.t === 'join', 'join again');
  if (j.p.id !== ia || !j.p.on) throw new Error('join ' + JSON.stringify(j));
  a2.send({ t: 'bye' }); b.send({ t: 'bye' });
  await sleep(50);
});

await check('bye frees the seat; the next player becomes host', async () => {
  const a = await client(), b = await client();
  hello(a, 'A', tok('a'));
  const wa = await waitFor(a, (m) => m.t === 'welcome', 'wa');
  hello(b, 'B', tok('b'));
  const wb = await waitFor(b, (m) => m.t === 'welcome', 'wb');
  if (wa.host !== wa.id) { a.send({ t: 'bye' }); b.send({ t: 'bye' }); return; }   // (TCP: the phone's own seat is the host)
  a.send({ t: 'bye' });
  const l = await waitFor(b, (m) => m.t === 'leave', 'leave');
  if (l.id !== wa.id) throw new Error('leave ' + JSON.stringify(l));
  const h = await waitFor(b, (m) => m.t === 'host', 'host');
  if (h.id !== wb.id) throw new Error('host ' + JSON.stringify(h));
  b.send({ t: 'bye' });
  await sleep(50);
});

await check('a full room and an old game are refused', async () => {
  const cs = [];
  for (let i = 0; i < 4; i++) { const c = await client(); hello(c, 'P' + i, tok('p')); cs.push(c); }
  for (const c of cs) await waitFor(c, (m) => m.t === 'welcome' || m.t === 'full', 'seat');
  const e = await client();
  hello(e, 'Extra', tok('e'));
  await waitFor(e, (m) => m.t === 'full', 'full');
  const o = await client();
  o.send({ t: 'hello', v: 999, name: 'Old', tok: tok('o') });
  const om = await waitFor(o, (m) => m.t === 'old', 'old');
  if (om.v !== PROTO) throw new Error('old ' + JSON.stringify(om));
  for (const c of cs) c.send({ t: 'bye' });
  await sleep(50);
});

await check('want new: only an empty room; want join: only a room with players', async () => {
  const x = await client();
  x.send({ t: 'hello', v: PROTO, name: 'X', hero: 'alex', tok: tok('x'), want: 'join' });
  await waitFor(x, (m) => m.t === 'none', 'none (nobody in the room)');
  const a = await client();
  a.send({ t: 'hello', v: PROTO, name: 'A', hero: 'alex', tok: tok('a'), want: 'new' });
  const wa = await waitFor(a, (m) => m.t === 'welcome', 'welcome a (a new room)');
  const b = await client();
  b.send({ t: 'hello', v: PROTO, name: 'B', hero: 'alex', tok: tok('b'), want: 'new' });
  await waitFor(b, (m) => m.t === 'taken', 'taken (the room has a player)');
  const c = await client();
  c.send({ t: 'hello', v: PROTO, name: 'C', hero: 'alex', tok: tok('c'), want: 'join' });
  const wc = await waitFor(c, (m) => m.t === 'welcome', 'welcome c (join)');
  if (wc.host !== wa.id || wc.players.length !== 2) throw new Error('welcome c ' + JSON.stringify(wc));
  await none(a, (m) => m.t === 'join' && m.p.name !== 'C', 'X or B seated');
  a.send({ t: 'bye' }); c.send({ t: 'bye' });
  await sleep(50);
});

if (!remote) {
  await check('the Wi-Fi host (Java) speaks the same version', async () => {
    const java = readFileSync(new URL('../android/app/src/main/java/com/neonspire/game/LanRelay.java', import.meta.url), 'utf8');
    const v = +(/int PROTO = (\d+);/.exec(java) || [])[1];
    if (v !== PROTO) throw new Error(`LanRelay.java has ${v}, room.js has ${PROTO}`);
  });
  await check('a room with a connection that has not said hello yet is not empty', async () => {
    const a = await client();
    if (room.empty) throw new Error('empty with a connection open');
    a.drop();
    if (!room.empty) throw new Error('not empty after the only connection closed');
  });
  await check('the seat is freed after the grace time', async () => {
    const a = await client(), b = await client();
    hello(a, 'A', tok('a')); hello(b, 'B', tok('b'));
    const ia = (await waitFor(a, (m) => m.t === 'welcome', 'wa')).id;
    await waitFor(b, (m) => m.t === 'welcome', 'wb');
    a.drop();
    await waitFor(b, (m) => m.t === 'away', 'away');
    clock += 19000; room.tick();
    await none(b, (m) => m.t === 'leave', 'early leave', 20);
    clock += 2000; room.tick();
    const l = await waitFor(b, (m) => m.t === 'leave', 'leave');
    if (l.id !== ia) throw new Error('leave ' + JSON.stringify(l));
  });
}

console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
