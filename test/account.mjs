// Accounts: the server's rules (server/accounts.mjs over node:sqlite) and the
// merging of progress (src/account/merge.js): nothing a player has is lost.
import { DatabaseSync } from 'node:sqlite';
import { AccountsCore } from '../server/accounts.mjs';
import { mergeProgress } from '../src/account/merge.js';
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
}

console.log(`account: failures ${failures}`);
process.exit(failures ? 1 : 0);
