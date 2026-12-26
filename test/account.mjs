// Accounts: the server's rules (server/accounts.mjs over node:sqlite) and the
// merging of progress (src/account/merge.js): nothing a player has is lost.
import { DatabaseSync } from 'node:sqlite';
import { AccountsCore } from '../server/accounts.mjs';
import { mergeProgress, MAP_PREFIX } from '../src/account/merge.js';
import { MAPS, keyOf } from '../src/maps.js';
import { nickProblem } from '../src/account/nick.js';
import { fakeGoogle } from './googleFake.mjs';

let failures = 0;
const ok = (c, m) => { if (!c) { failures++; console.log('FAIL', m); } };
const db = new DatabaseSync(':memory:');
const core = new AccountsCore({ all: (q, ...a) => db.prepare(q).all(...a), run: (q, ...a) => { db.prepare(q).run(...a); } });
let now = Date.UTC(2026, 11, 1);
const call = (path, o = {}) => core.handle({ method: o.method || 'POST', path, now, ip: o.ip || '1.2.3.4', ...o });

// a player who has played a lot already: all of it goes with the new account
const phone = {
  ach: { done: { first: 100, jump100: 200 }, stats: { jumps: 5000, points: 90000, heroes: ['alex', 'pincho'] } },
  profile: { xp: 12000, look: { hat: 'cowboy' }, seenLv: 9 },
  maps: {
    tower: { records: { v: 5, dist: 1, height: { normal: 800, hardcore: 120 }, time: { normal: 1500, hardcore: 0 }, splits: { normal: [1, 2], hardcore: null }, score: { normal: 4000, hardcore: 0 } } },
    volcano: { records: { v: 2, dist: 1, height: { normal: 300, hardcore: 0 }, time: { normal: 0, hardcore: 0 } }, crystals: [1, 4, 7] },
    jungle: { idols: [0, 3], idolsV: 2 },
  },
};

let r = await call('/acc/nick', { method: 'GET', query: { n: 'Bori' } });
ok(r.status === 200 && r.body.free, 'a free nickname');
r = await call('/acc/new', { body: { nick: 'Bori', data: phone } });
ok(r.status === 200 && r.body.token && /^[0-9A-Z]{5}-[0-9A-Z]{5}-[0-9A-Z]{5}$/.test(r.body.code), 'a new account: token and code');
const A = r.body;
ok(A.data.profile.xp === 12000 && A.data.ach.done.jump100 === 200 && A.data.maps.volcano.crystals.length === 3 && A.data.maps.tower.records.time.normal === 1500, 'all the phone had is in the account');
ok((await call('/acc/new', { body: { nick: 'bo_ri', data: {} } })).status === 409, 'the same nickname (other case, with _) is taken');
ok((await call('/acc/new', { body: { nick: 'BОRI' } })).status === 409, 'a Cyrillic look-alike is taken too');
r = await call('/acc/nick', { method: 'GET', query: { n: 'B.o.r.i' } });
ok(!r.body.free && r.body.why === 'taken', 'nick check: taken');
ok((await call('/acc/new', { body: { nick: 'admin' } })).status === 400, 'reserved');
ok((await call('/acc/new', { body: { nick: 'x' } })).status === 400, 'too short');
ok(nickProblem('Кураж') === '' && nickProblem('курва') === 'bad', 'the word check');

// a sync: the cloud keeps the better of each thing
r = await call('/acc/sync', { token: A.token, body: { data: { profile: { xp: 500 }, maps: { tower: { records: { v: 5, dist: 1, height: { normal: 900, hardcore: 0 }, time: { normal: 1700, hardcore: 2500 } } }, volcano: { crystals: [2] } } } } });
const d = r.body.data;
ok(r.status === 200 && d.profile.xp === 12000, 'sync: the higher experience stays');
ok(d.maps.tower.records.height.normal === 900 && d.maps.tower.records.time.normal === 1500 && d.maps.tower.records.time.hardcore === 2500, 'sync: best height and best times');
ok(d.maps.volcano.crystals.length === 4 && d.ach.done.first === 100, 'sync: crystals joined, achievements kept');
ok((await call('/acc/sync', { token: 'nope', body: { data: {} } })).status === 401, 'a wrong token');

// another phone: the recovery code brings the account (and joins that phone's progress in)
r = await call('/acc/recover', { body: { code: A.code.toLowerCase().replace(/-/g, ' '), data: { maps: { jungle: { idols: [5], idolsV: 2 } } } } });
ok(r.status === 200 && r.body.token && r.body.token !== A.token && r.body.nick === 'Bori', 'recovered on another phone');
ok(r.body.data.maps.jungle.idols.length === 3, 'recover: that phone\'s idols joined');
ok((await call('/acc/recover', { body: { code: 'AAAAA-AAAAA-AAAAA' } })).status === 404, 'a wrong code');
ok((await call('/acc/sync', { token: A.token, body: { data: {} } })).status === 200, 'the first phone still works');

// renaming: the first change any time, then once in 30 days
r = await call('/acc/rename', { token: A.token, body: { nick: 'Borko' } });
ok(r.status === 200 && r.body.nick === 'Borko', 'renamed');
ok((await call('/acc/nick', { method: 'GET', query: { n: 'Bori' } })).body.free, 'the old nickname is free again');
ok((await call('/acc/rename', { token: A.token, body: { nick: 'Borko2' } })).status === 429, 'not again so soon');
now += 31 * 86400000;
ok((await call('/acc/rename', { token: A.token, body: { nick: 'Borko2' } })).status === 200, 'again after 30 days');

// deleting: everything gone, the nickname free
ok((await call('/acc/delete', { token: A.token })).status === 200, 'deleted');
ok((await call('/acc/sync', { token: A.token, body: { data: {} } })).status === 401, 'its token no longer works');
ok((await call('/acc/nick', { method: 'GET', query: { n: 'Borko2' } })).body.free, 'the nickname is free');
ok(db.prepare('SELECT COUNT(*) AS n FROM acc').get().n === 0 && db.prepare('SELECT COUNT(*) AS n FROM tok').get().n === 0, 'nothing left of it');

// too many new accounts from one address
let last = 0;
for (let i = 0; i < 10; i++) last = (await call('/acc/new', { ip: '9.9.9.9', body: { nick: 'Spam' + i } })).status;
ok(last === 429, 'too many new accounts from one address');

// the merge on its own
ok(Object.keys(MAPS).every((k) => MAP_PREFIX[k] === keyOf(k, '')) && Object.keys(MAP_PREFIX).length === Object.keys(MAPS).length, 'the account keeps the progress of every map there is');
const m = mergeProgress({ maps: { tower: { records: { v: 6, dist: 1, height: { normal: 10, hardcore: 0 }, time: { normal: 0, hardcore: 0 } } } } },
  { maps: { tower: { records: { v: 5, dist: 1, height: { normal: 50, hardcore: 0 }, time: { normal: 900, hardcore: 0 } } } } });
ok(m.maps.tower.records.v === 6 && m.maps.tower.records.height.normal === 50 && m.maps.tower.records.time.normal === 0, 'a best time from an older laying of the map does not count, the height does');
const m2 = mergeProgress({ maps: { jungle: { idols: [1], idolsV: 3 } } }, { maps: { jungle: { idols: [1, 2, 3], idolsV: 2 } } });
ok(m2.maps.jungle.idols.length === 1 && m2.maps.jungle.idolsV === 3, 'idols of an older jungle do not count');
const m3 = mergeProgress({ maps: { tower: { records: { v: 5, height: { normal: 400 } } } } }, { maps: { tower: { records: { v: 5, dist: 1, height: { normal: 120 } } } } });
ok(m3.maps.tower.records.height.normal === 120 && m3.maps.tower.records.dist === 1, 'an old height (not yet a distance) is not mixed with a distance');
ok(JSON.stringify(mergeProgress(phone, phone)) === JSON.stringify(mergeProgress(phone, null)), 'merging with itself changes nothing');
// each hero's looks: a hero dressed on one phone only keeps it; on both, the side that played more
const lk = mergeProgress({ profile: { xp: 100, look: { hat: 'cap' }, looks: { dragon: { hat: 'crown' }, frog: { hat: 'cap' } } } },
  { profile: { xp: 500, looks: { frog: { hat: 'cowboy' }, mira: { outfit: 'fire' }, 'BAD KEY': { hat: 'x' } } } }).profile;
ok(lk.looks.dragon.hat === 'crown' && lk.looks.mira.outfit === 'fire', 'looks of heroes dressed on one side only are kept');
ok(lk.looks.frog.hat === 'cowboy', 'the same hero on both sides: from the one that played more');
ok(!('BAD KEY' in lk.looks), 'nothing but hero names');
ok(mergeProgress({ profile: { xp: 5, look: { hat: 'cap' } } }, null).profile.looks === undefined, 'an old profile (one look for all) stays as it was');

// ---------------------------------------------------------------- Google
{
  const G = await fakeGoogle();
  const db2 = new DatabaseSync(':memory:');
  const c2 = new AccountsCore({ all: (q, ...a) => db2.prepare(q).all(...a), run: (q, ...a) => { db2.prepare(q).run(...a); } },
    { google: { clientId: 'game-client', keys: G.keys } });
  const g = (path, o = {}) => c2.handle({ method: 'POST', path, now: Date.now(), ip: '5.5.5.5', ...o });
  const off = await core.handle({ method: 'POST', path: '/acc/glogin', body: { idToken: 'x' }, ip: '1', now: Date.now() });
  ok(off.status === 503, 'no Google client: Google sign-in is off');
  const t1 = await G.token({ sub: '1001', aud: 'game-client' });
  r = await g('/acc/glogin', { body: { idToken: t1, data: {} } });
  ok(r.status === 404 && r.body.why === 'none', 'a Google account not linked yet: no game account');
  // the checks of the token
  const bad = async (tok, why, m) => { const x = await g('/acc/glogin', { body: { idToken: tok } }); ok(x.status === 400 && x.body.why === why, m + ' (' + x.body.why + ')'); };
  await bad(await G.token({ sub: '1001', aud: 'another-game' }), 'aud', 'a token for another app is refused');
  await bad(await G.token({ sub: '1001', aud: 'game-client', iss: 'evil.com' }), 'iss', 'a token not from Google is refused');
  await bad(await G.token({ sub: '1001', aud: 'game-client' }, { now: Date.now() - 3 * 3600000 }), 'exp', 'an expired token is refused');
  const other = await fakeGoogle();
  await bad(await other.token({ sub: '1001', aud: 'game-client' }, { kid: 'test-key' }), 'sig', 'a token signed by someone else is refused');
  await bad(t1.split('.').slice(0, 2).join('.') + '.' + t1.split('.')[2].slice(0, -4) + 'AAAA', 'sig', 'a changed signature is refused');
  const parts = t1.split('.');
  const forged = parts[0] + '.' + Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(parts[1], 'base64url')), sub: '2002' })).toString('base64url') + '.' + parts[2];
  await bad(forged, 'sig', 'a changed account number is refused');
  await bad('abc', 'form', 'not a token');
  await bad(await G.token({ sub: '1001', aud: 'game-client' }, { kid: 'nope' }), 'kid', 'an unknown key is refused');

  // linking: then any phone signs in with Google, with all its progress merged
  const P = (await g('/acc/new', { body: { nick: 'Gosho', data: phone } })).body;
  ok(P.google === false, 'a new account: not linked');
  r = await g('/acc/glink', { token: P.token, body: { idToken: t1 } });
  ok(r.status === 200 && r.body.google === true, 'linked with Google');
  ok(db2.prepare('SELECT h FROM gl').all().every((x) => /^[0-9a-f]{64}$/.test(x.h) && !x.h.includes('1001')), 'only a hash of the Google number is kept');
  ok(!JSON.stringify(db2.prepare('SELECT * FROM acc').all()).includes('nobody@example.com'), 'no e-mail is kept');
  r = await g('/acc/glogin', { body: { idToken: await G.token({ sub: '1001', aud: 'game-client' }), data: { profile: { xp: 99999 }, maps: { gym: { records: { v: 1, dist: 1, height: { normal: 70 } } } } } } });
  ok(r.status === 200 && r.body.token && r.body.nick === 'Gosho' && r.body.google, 'another phone: in with Google');
  ok(r.body.data.profile.xp === 99999 && r.body.data.maps.volcano.crystals.length === 3 && r.body.data.maps.gym.records.height.normal === 70, 'the two phones\' progress merged');
  ok(!('code' in r.body), 'the recovery code is not given out');
  const Q = (await g('/acc/new', { body: { nick: 'Pesho', data: {} } })).body;
  r = await g('/acc/glink', { token: Q.token, body: { idToken: t1 } });
  ok(r.status === 409 && r.body.why === 'other' && r.body.nick === 'Gosho', 'one Google account, one game account');
  ok((await g('/acc/glink', { token: P.token, body: { idToken: t1 } })).status === 200, 'linking again: fine');
  // a new recovery code
  r = await g('/acc/newcode', { token: P.token });
  ok(r.status === 200 && /^[0-9A-Z]{5}-/.test(r.body.code), 'a new recovery code');
  ok((await g('/acc/recover', { body: { code: P.code, data: {} } })).status === 404, 'the old code stops working');
  ok((await g('/acc/recover', { body: { code: r.body.code, data: {} } })).status === 200, 'the new one works');
  // unlinking, deleting
  ok((await g('/acc/gunlink', { token: P.token })).body.google === false, 'unlinked');
  ok((await g('/acc/glogin', { body: { idToken: t1 } })).status === 404, 'unlinked: no sign-in with it');
  ok((await g('/acc/glink', { token: Q.token, body: { idToken: t1 } })).status === 200, 'now free for another account');
  await g('/acc/delete', { token: Q.token });
  ok(db2.prepare('SELECT COUNT(*) AS n FROM gl').get().n === 0, 'deleting the account removes the link');

  // the browser: the server's page hands the token over, only to the game that knows the secret
  const { createHash } = await import('node:crypto');
  const sec = 'ab'.repeat(32), cc = createHash('sha256').update(sec).digest('hex');
  const page = await c2.handle({ method: 'GET', path: '/acc/gweb', query: { c: cc }, now: Date.now(), ip: '6' });
  ok(page.status === 200 && page.html.includes('"game-client"') && page.html.includes('accounts.google.com/gsi/client'), 'the sign-in page');
  ok((await core.handle({ method: 'GET', path: '/acc/gweb', now: Date.now(), ip: '6' })).status === 503, 'no Google client: no page');
  ok((await g('/acc/gget', { body: { s: sec } })).body.wait, 'nothing yet: wait');
  ok((await g('/acc/gput', { body: { c: cc, idToken: 'abc' } })).status === 400, 'the page cannot hand in a bad token');
  ok((await g('/acc/gput', { body: { c: 'zz', idToken: t1 } })).status === 400, 'a bad key');
  ok((await g('/acc/gput', { body: { c: cc, idToken: t1 } })).status === 200, 'the page hands the token in');
  ok(!(await g('/acc/gget', { body: { s: cc } })).body.idToken, 'the key alone does not give the token');
  ok((await g('/acc/gget', { body: { s: 'cd'.repeat(32) } })).body.wait, 'another secret: nothing');
  r = await g('/acc/gget', { body: { s: sec } });
  ok(r.body.idToken === t1, 'the game takes the token');
  ok((await g('/acc/gget', { body: { s: sec } })).body.wait, 'once only');
  await g('/acc/gput', { body: { c: cc, idToken: t1 } });
  ok((await c2.handle({ method: 'POST', path: '/acc/gget', body: { s: sec }, now: Date.now() + 400000, ip: '5.5.5.5' })).body.wait, 'kept a few minutes only');
}

// the leaderboards, who is playing, the administrators and bans (server/board.mjs)
{
  const G = await fakeGoogle();
  const db3 = new DatabaseSync(':memory:');
  const c3 = new AccountsCore({ all: (q, ...a) => db3.prepare(q).all(...a), run: (q, ...a) => { db3.prepare(q).run(...a); } },
    { google: { clientId: 'game-client', keys: G.keys } });
  let T = Date.UTC(2026, 11, 10);
  const h = (path, o = {}) => c3.handle({ method: 'POST', path, now: T, ip: '7.7.7.' + (o.ipn || 1), ...o });
  const rec = (v, tn, th = 0) => ({ maps: { tower: { records: { v, dist: 1, height: { normal: 900, hardcore: 0 }, time: { normal: tn, hardcore: th } } } } });
  const mk = async (nick, data) => (await h('/acc/new', { body: { nick, data }, ipn: nick.length })).body;
  const P = await mk('Pesho', rec(5, 900));
  const Q = await mk('Gosho', rec(5, 700, 2000));
  const R = await mk('Mitko', rec(4, 300));          // an older laying of the map
  const S = await mk('Speedy', rec(5, 12));          // too fast to be true
  let r = await h('/acc/top', { method: 'GET', query: { map: 'tower', mode: 'normal' } });
  ok(r.status === 200 && r.body.v === 5 && r.body.rows.map((x) => x.nick).join() === 'Gosho,Pesho' && r.body.total === 2, 'board: the best first, this laying only, nothing impossible');
  ok(!('acc' in r.body.rows[0]) && !('id' in r.body.rows[0]), 'board: no account numbers given out');
  r = await h('/acc/top', { method: 'GET', query: { map: 'tower', mode: 'normal' }, token: P.token });
  ok(r.body.me && r.body.me.n === 2 && r.body.rows[1].me, 'board: my place');
  // a better time comes with a sync
  await h('/acc/sync', { token: P.token, body: { data: rec(5, 650) } });
  r = await h('/acc/top', { method: 'GET', query: { map: 'tower', mode: 'normal' }, token: P.token });
  ok(r.body.rows[0].nick === 'Pesho' && r.body.rows[0].t === 650 && r.body.me.n === 1, 'board: a better time after a sync');
  ok((await h('/acc/top', { method: 'GET', query: { map: 'tower', mode: 'hardcore' } })).body.rows.length === 1, 'board: each mode its own');
  // the map laid again: the new times only
  await h('/acc/sync', { token: R.token, body: { data: rec(6, 1200) } });
  r = await h('/acc/top', { method: 'GET', query: { map: 'tower', mode: 'normal' } });
  ok(r.body.v === 6 && r.body.rows.map((x) => x.nick).join() === 'Mitko', 'board: a new laying of the map starts a new board');
  await h('/acc/sync', { token: P.token, body: { data: rec(6, 1000) } });
  await h('/acc/sync', { token: Q.token, body: { data: rec(6, 1100) } });
  // the points board: all the points of each account, the most first
  const withXp = (d, xp) => ({ ...d, profile: { xp, look: {}, seenLv: 1 } });
  await h('/acc/sync', { token: P.token, body: { data: withXp(rec(6, 1000), 5000) } });
  await h('/acc/sync', { token: Q.token, body: { data: withXp(rec(6, 1100), 9000) } });
  await h('/acc/sync', { token: S.token, body: { data: withXp(rec(5, 12), 5000) } });
  r = await h('/acc/top', { method: 'GET', query: { map: 'xp' }, token: S.token });
  ok(r.status === 200 && r.body.map === 'xp' && r.body.rows.map((x) => x.xp).join() === '9000,5000,5000' && r.body.rows[0].nick === 'Gosho' && r.body.total === 3,
    'points board: the most first');
  ok(r.body.me && r.body.rows[r.body.me.n - 1].me && !('acc' in r.body.rows[0]), 'points board: my place (as in the list), no account numbers');
  await h('/acc/sync', { token: Q.token, body: { data: withXp(rec(6, 1100), 100) } });
  ok((await h('/acc/top', { method: 'GET', query: { map: 'xp' } })).body.rows[0].xp === 9000, 'points board: never down');

  // a player's card: the level, the maps climbed, the figures, the favourites
  {
    const d = withXp(rec(6, 1100, 2000), 9000);
    d.maps.jungle = { records: { v: 3, fin: { normal: 2, hardcore: 0 } } };
    d.ach = { done: { start: 1, z2: 2, summit: 3 }, stats: { jumps: 400, dist: 12345, ptime: 7200, tricks: 33, series: 41, heroes: ['alex', 'fox'],
      tm_tower: 600, tm_jungle: 6000, th_alex: 100, th_fox: 7000 } };
    await h('/acc/sync', { token: Q.token, body: { data: d } });
    r = await h('/acc/prof', { method: 'GET', query: { n: 'gosho' } });
    const b = r.body;
    ok(r.status === 200 && b.nick === 'Gosho' && b.xp === 9000 && b.maps.tower === 3 && b.maps.jungle === 1 && !b.maps.city, 'card: the points, the maps climbed (and in Hardcore)');
    ok(b.stats.dist === 12345 && b.stats.ptime === 7200 && b.stats.tricks === 33 && b.stats.series === 41 && b.heroes === 2 && b.ach.length === 3, 'card: the figures');
    ok(b.fav.map === 'jungle' && b.fav.hero === 'fox', 'card: the favourite map and hero');
    ok(!('id' in b) && !('acc' in b) && !JSON.stringify(b).includes(Q.id), 'card: no account numbers');
    ok((await h('/acc/prof', { method: 'GET', query: { n: 'nobody' } })).status === 404, 'card: no such player');
    // the boards of the km travelled and the time played
    const st = (walk, ptime, d = rec(6, 1000)) => ({ ...withXp(d, 5000), ach: { done: {}, stats: { walk, ptime } } });
    await h('/acc/sync', { token: P.token, body: { data: st(50000, 9000) } });
    await h('/acc/sync', { token: S.token, body: { data: st(9e9, 100, rec(5, 12)) } });   // more than anyone could walk: not on the board
    r = await h('/acc/top', { method: 'GET', query: { map: 'walk' }, token: P.token });
    ok(r.status === 200 && r.body.map === 'walk' && r.body.rows.map((x) => x.nick + ':' + x.v).join() === 'Pesho:50000' && r.body.me.n === 1 && r.body.rows[0].xp === 5000,
      'km board: the most first, nothing impossible');
    r = await h('/acc/top', { method: 'GET', query: { map: 'ptime' }, token: S.token });
    ok(r.body.rows.map((x) => x.nick + ':' + x.v).join() === 'Pesho:9000,Gosho:7200,Speedy:100' && r.body.me.n === 3 && r.body.rows[2].me, 'time board: the most first, my place');
    await h('/acc/sync', { token: P.token, body: { data: st(100, 100) } });
    ok((await h('/acc/top', { method: 'GET', query: { map: 'walk' } })).body.rows[0].v === 50000, 'km board: never down');
    ok((await h('/acc/prof', { method: 'GET', query: { n: 'Pesho' } })).body.stats.walk === 50000, 'card: the km travelled');
  }

  // playing now
  ok((await h('/acc/ping', { token: P.token, body: { map: 'tower', mode: 'normal', st: 'play', hero: 'fox' } })).status === 200, 'ping');
  // the owner: the account named Borko, once linked with Google
  const B = await mk('Borko', rec(6, 5000));
  ok((await h('/acc/admin', { token: B.token, body: { op: 'me' } })).status === 403, 'Borko without Google: not the owner');
  const gt = (sub) => G.token({ sub, aud: 'game-client', iat: Math.floor(T / 1000), exp: Math.floor(T / 1000) + 3600 });
  const tb = await gt('777');
  ok((await h('/acc/glink', { token: B.token, body: { idToken: tb } })).status === 200, 'Borko links Google');
  r = await h('/acc/admin', { token: B.token, body: { op: 'me' } });
  ok(r.status === 200 && r.body.role === 'owner', 'Borko (Google) is the owner');
  ok((await h('/acc/admin', { token: P.token, body: { op: 'stats' } })).status === 403, 'others: no admin');
  r = await h('/acc/admin', { token: B.token, body: { op: 'stats' } });
  ok(r.status === 200 && r.body.users === 5 && r.body.online === 1 && r.body.google === 1 && r.body.where[0].map === 'tower', 'stats: users, online, where');
  r = await h('/acc/admin', { token: B.token, body: { op: 'online' } });
  ok(r.body.rows.length === 1 && r.body.rows[0].nick === 'Pesho' && r.body.rows[0].hero === 'fox', 'online: who and where');
  T += 200000;
  ok((await h('/acc/admin', { token: B.token, body: { op: 'stats' } })).body.online === 0, 'online: gone after no ping');
  r = await h('/acc/admin', { token: B.token, body: { op: 'users', q: 'go' } });
  ok(r.body.rows.length === 1 && r.body.rows[0].nick === 'Gosho', 'users: search by nickname');
  r = await h('/acc/admin', { token: B.token, body: { op: 'user', id: Q.id } });
  ok(r.body.nick === 'Gosho' && r.body.board.length === 2 && r.body.maps.tower.time.normal === 1100, 'user: the details');

  // a moderator
  ok((await h('/acc/admin', { token: B.token, body: { op: 'role', id: Q.id, role: 'mod' } })).status === 200, 'a moderator named');
  ok((await h('/acc/admin', { token: Q.token, body: { op: 'ban', id: P.id, hours: 0 } })).status === 403, 'a moderator: no ban for good');
  ok((await h('/acc/admin', { token: Q.token, body: { op: 'ban', id: B.id, hours: 2 } })).status === 403, 'no one bans the owner');
  ok((await h('/acc/admin', { token: Q.token, body: { op: 'delete', id: P.id } })).status === 403, 'a moderator: no deleting');
  // a ban for a day
  r = await h('/acc/admin', { token: Q.token, body: { op: 'ban', id: P.id, hours: 24, why: 'cheating' } });
  ok(r.status === 200, 'a moderator bans for a day');
  r = await h('/acc/sync', { token: P.token, body: { data: rec(6, 900) } });
  ok(r.status === 403 && r.body.error === 'ban' && r.body.why === 'cheating', 'banned: sync refused, with the reason');
  ok((await h('/acc/ping', { token: P.token, body: { st: 'play' } })).status === 403, 'banned: no ping');
  r = await h('/acc/top', { method: 'GET', query: { map: 'tower', mode: 'normal' } });
  ok(!r.body.rows.some((x) => x.nick === 'Pesho'), 'banned: off the board');
  ok((await h('/acc/prof', { method: 'GET', query: { n: 'Pesho' } })).status === 404, 'banned: no card');
  ok((await h('/acc/admin', { token: B.token, body: { op: 'bans' } })).body.rows[0].nick === 'Pesho', 'the bans listed');
  T += 25 * 3600000;
  ok((await h('/acc/sync', { token: P.token, body: { data: rec(6, 900) } })).status === 200, 'the ban ends by itself');
  ok((await h('/acc/top', { method: 'GET', query: { map: 'tower', mode: 'normal' } })).body.rows[0].nick === 'Pesho', 'back on the board');
  // a time taken down; a nickname changed by force
  await h('/acc/admin', { token: B.token, body: { op: 'hide', id: P.id, map: 'tower', mode: 'normal', hid: 1 } });
  ok((await h('/acc/top', { method: 'GET', query: { map: 'tower', mode: 'normal' } })).body.rows[0].nick === 'Gosho', 'a time taken down');
  await h('/acc/admin', { token: B.token, body: { op: 'hide', id: S.id, map: 'xp', hid: 1 } });
  r = await h('/acc/top', { method: 'GET', query: { map: 'xp' } });
  ok(!r.body.rows.some((x) => x.nick === 'Speedy') && r.body.total === 2, 'points taken down');
  ok(!(await h('/acc/top', { method: 'GET', query: { map: 'ptime' } })).body.rows.some((x) => x.nick === 'Speedy'), 'points taken down: off the time board too');
  ok((await h('/acc/admin', { token: B.token, body: { op: 'user', id: S.id } })).body.xpb.hid === 1, 'user: the points board shown');
  r = await h('/acc/admin', { token: B.token, body: { op: 'rename', id: R.id, nick: 'Kaloyan' } });
  ok(r.status === 200 && (await h('/acc/nick', { method: 'GET', query: { n: 'Mitko' } })).body.free, 'renamed by an administrator');
  // a ban for good follows the Google link to a new account
  const tp = await gt('888');
  await h('/acc/glink', { token: R.token, body: { idToken: tp } });
  ok((await h('/acc/admin', { token: B.token, body: { op: 'ban', id: R.id, hours: 0, why: 'x' } })).status === 200, 'the owner bans for good');
  await h('/acc/delete', { token: R.token });
  const R2 = await mk('Mitko2', {});
  ok((await h('/acc/glink', { token: R2.token, body: { idToken: tp } })).status === 403, 'a new account with the banned Google link: refused');
  T += 400 * 86400000;
  ok((await h('/acc/glink', { token: R2.token, body: { idToken: await gt('888') } })).status === 403, 'for good is for good');
  r = await h('/acc/admin', { token: B.token, body: { op: 'log' } });
  ok(r.body.rows.length >= 6 && r.body.rows.some((x) => x.op === 'ban' && x.byNick === 'Gosho'), 'the log of what the administrators did');
  ok((await h('/acc/admin', { token: B.token, body: { op: 'delete', id: S.id } })).status === 200 && (await h('/acc/sync', { token: S.token, body: { data: {} } })).status === 401, 'the owner deletes an account');
  // the boards filled from what was kept before they were there
  const db4 = new DatabaseSync(':memory:');
  db4.exec(`CREATE TABLE acc (id TEXT PRIMARY KEY, nick TEXT NOT NULL, nkey TEXT NOT NULL UNIQUE, nick_at INTEGER NOT NULL, renames INTEGER NOT NULL DEFAULT 0,
    rec TEXT NOT NULL UNIQUE, data TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL)`);
  db4.prepare('INSERT INTO acc VALUES (?, ?, ?, 0, 0, ?, ?, 0, 0)').run('x1', 'Old', 'old', 'r1', JSON.stringify(rec(5, 800)));
  const c4 = new AccountsCore({ all: (q, ...a) => db4.prepare(q).all(...a), run: (q, ...a) => { db4.prepare(q).run(...a); } });
  r = await c4.handle({ method: 'GET', path: '/acc/top', query: { map: 'tower' }, now: T, ip: '1' });
  ok(r.body.rows.length === 1 && r.body.rows[0].nick === 'Old', 'the boards filled from the times kept before');
}

// the phone: the nickname chosen and a sync at the same moment make one account
// (two requests: the second found its own nickname taken)
{
  const { Account } = await import('../src/account/account.js');
  const kv = new Map(), was = globalThis.fetch; let made = 0;
  globalThis.localStorage = { getItem: (k) => (kv.has(k) ? kv.get(k) : null), setItem: (k, v) => kv.set(k, String(v)), removeItem: (k) => kv.delete(k) };
  globalThis.fetch = async (u, q) => {
    await new Promise((r) => setTimeout(r, 5));
    const path = new URL(u).pathname; if (path === '/acc/new') made++;
    const x = await call(path, { ip: '7.7.7.7', body: JSON.parse(q.body), token: (q.headers.authorization || '').slice(7) });
    return { status: x.status, json: async () => x.body };
  };
  const A = new Account({ url: 'https://x.test', flush() {}, apply() {}, changed() {} });
  const [a, b] = await Promise.all([A.choose('Twice'), A.sync(), A.sync()]);
  ok(a === '' && b === '' && made === 1 && A.linked && !A.needsNick, 'one account from two requests at once');
  // in a climb the cloud is asked less often, and soon again when the climb is over
  clearTimeout(A.timer); A.timer = 0; A.o.playing = () => true; A.soon();
  const far = A.due - Date.now(); A.soon(); A.o.playing = () => false; A.soon();
  ok(far > 100000 && A.due - Date.now() < 25000 && A.due > Date.now(), `the syncs: ${far} ms in a climb`);
  clearTimeout(A.timer); A.timer = 0;
  globalThis.fetch = was;
}

console.log(`account: failures ${failures}`);
process.exit(failures ? 1 : 0);
