// „Планината на дните“ (src/daily/): подаръците, дните (сървърът ги брои, пропуснат
// ден не губи нищо), сливането на две копия, задачите и раницата — с истинския
// сървър (server/accounts.mjs), без мрежа и с два телефона на един играч.
import { DatabaseSync } from 'node:sqlite';
import { DAY_GOALS, GOAL_PTS, CHEST_PTS, GOALS_MAX, chestOf, STEPS, giftAt, stepOfLook, DAY_LOOKS, HELPERS, mergeDaily, acceptDays, dayOf, taskOf, otherTask, FIND_MAPS, TASK_PTS, DOUBLE_MAX, BACK_PTS } from '../src/daily/days.js';
import { Daily, FINDS } from '../src/daily/Daily.js';
import { AccountsCore } from '../server/accounts.mjs';
import { mergeProgress } from '../src/account/merge.js';
import { itemOf, isOpen } from '../src/cosmetics.js';
import { POWER } from '../src/powerups.js';
import { setLang, t } from '../src/i18n.js';
import { generatePeak } from '../src/peak/peakLevel.js';
import { generateMarket } from '../src/market/marketLevel.js';
import { generateBook } from '../src/book/bookLevel.js';
import { generateFair } from '../src/fair/fairLevel.js';
import { generateStation } from '../src/station/stationLevel.js';
import { generateCity } from '../src/city/cityLevel.js';
import { generateJungle } from '../src/jungle/jungleLevel.js';
import { generateTown } from '../src/town/townLevel.js';
import { generateVolcano } from '../src/volcano/volcanoLevel.js';
import { generateSky } from '../src/sky/skyLevel.js';

let failures = 0;
const ok = (c, m) => { if (!c) { failures++; console.log('FAIL', m); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------------------------------------------------------------- подаръците
let pts = 0;
for (let n = 1; n <= STEPS; n++) {
  const g = giftAt(n), x = (n - 1) % 7;
  ok(g.d === n && g.kind === (x === 6 ? 'look' : x % 2 ? 'help' : 'pts'), `ден ${n}: ${g.kind}`);
  pts += g.pts || 0;
}
ok(pts > 15000 && pts < 19000, `точките за 28 дни: ${pts}`);
DAY_LOOKS.forEach(([kind, id], i) => {
  const it = itemOf(kind, id), day = (i + 1) * 7;
  ok(it && it.id === id && it.day === day && stepOfLook(kind, id) === day, `украсата ${kind}/${id} е за ден ${day}`);
  ok(it.bg && it.en && it.icon, `${id}: име и знак`);
  ok(!isOpen(it, 60, day - 1) && isOpen(it, 1, day), `${id}: отключва се от деня, не от нивото`);
});
for (let n = 1; n <= STEPS * 5; n++) { const g = giftAt(n); if (g.kind === 'help') ok(HELPERS.includes(g.help) && POWER[g.help], `помощник ${g.help}`); if (n > 84 && g.d % 7 === 0) ok(g.pts > 0 && g.big, `ден ${n}: след третата планина – точки`); }

// ---------------------------------------------------------------- задачите
let prev = '';
for (let d = 20000; d < 22000; d++) {
  const k = taskOf(d);
  ok(k.goal > 0 && k.map !== prev, `задача за ден ${d}`); prev = k.map;
  ok(same(k, taskOf(d)), 'една и съща за всички');
  if (k.kind === 'find') ok(FINDS[k.map] && otherTask(k).kind === 'dist', 'има какво да се намери');
  for (const L of ['bg', 'en']) { const key = k.kind === 'find' ? 'dt_find_' + k.map : 'dt_' + k.kind; setLang(L); if (!t(key).includes('{n}')) ok(false, `текст ${L} ${key}`); }
}
const have = { city: generateCity().idols, station: generateStation().idols, fair: generateFair().idols, book: generateBook().idols, market: generateMarket().idols, peak: generatePeak().idols, jungle: generateJungle().idols, town: generateTown().idols, volcano: generateVolcano().crystals, sky: generateSky().probes };
for (const m of Object.keys(FINDS)) ok(have[m] && have[m].length === FINDS[m][1], `${m}: в картата са ${have[m].length}, в задачите ${FINDS[m][1]}`);

// ---------------------------------------------------------------- целите за деня
for (const G of DAY_GOALS) {
  ok(G.at.length === 3 && G.at[0] < G.at[1] && G.at[1] < G.at[2] && HELPERS.includes(G.help), `цел ${G.id}`);
  for (const L of ['bg', 'en']) { setLang(L); ok(t('dg_' + G.id) !== 'dg_' + G.id, `текст ${L} dg_${G.id}`); }
}
for (let d = -3; d < 40; d++) { const [a, b] = chestOf(d); ok(a !== b && HELPERS.includes(a) && HELPERS.includes(b), `сандъкът за ден ${d}`); }
{
  const m = new Map(); let v = 0, writes = 0, now = 20900;
  const mk = () => { const d = new Daily({ store: { load: (k, x) => (m.has(k) ? JSON.parse(m.get(k)) : x), save: (k, x) => { writes++; m.set(k, JSON.stringify(x)); } }, account: { url: '' }, points: (x) => { v += x; }, changed() {} }); d.today = () => now; return d; };
  let d = mk(); await d.visit(); v = 0; writes = 0;
  const acc = new Float64Array(6);
  // половин час по 1/60 от секундата: нито една десета не се губи, а записите са малко
  let ev = 0;
  for (let s = 0; s < 1801; s++) { acc[0] += 2.8; acc[1] += 1.0001; const e = d.addGoals(acc); if (e) ev += e.length; }
  ok(d.goals.v[0] === 5000 && d.goals.v[1] === 1800 && d.goals.got[0] === 3 && d.goals.got[1] === 3 && ev === 6, `5 km и 30 минути: ${ev} награди`);
  ok(v === 2 * GOAL_PTS.reduce((a, b) => a + b, 0) && d.have('super') === 1 && d.have('bubble') === 1, `точките им: ${v}`);
  ok(writes < 30, `записи за половин час: ${writes}`);
  ok(d.goalsDone === 2 && !d.goals.all, 'две от шест');
  // наведнъж всичко останало: и сандъкът
  acc.set([0, 0, 1000, 120, 50, 25]); const e = d.addGoals(acc);
  ok(e.length === 13 && e[12].all && d.goals.all === 1 && d.s.full === 1 && v === GOALS_MAX, `сандъкът: ${v} / ${GOALS_MAX}`);
  ok(d.bag.reduce((n, x) => n + x[1], 0) === 8, 'и осем помощника');
  acc.fill(9999); ok(d.addGoals(acc) === null && v === GOALS_MAX, 'всичко само веднъж');
  d = mk(); ok(d.goalsDone === 6, 'записано');
  now++; ok(d.goals.v.every((x) => x === 0) && d.goalsDone === 0, 'нов ден: отначало');
  now -= 2; acc.set([5000, 0, 0, 0, 0, 0]); ok(d.addGoals(acc) === null && acc[0] === 0 && v === GOALS_MAX, 'часовник назад: нищо');
  // две копия от един ден
  const x = { goal: { day: 9, v: [900, 60, 0, 0, 0, 0], got: [0, 0, 0, 0, 0, 0], all: 0 }, full: 2 }, y = { goal: { day: 9, v: [100, 700, 5, 1e9, 'x', -4], got: [0, 1, 9, 0, 0, 0] }, full: 1 };
  const z = mergeDaily(x, y);
  ok(same(z, mergeDaily(y, x)) && same(z, mergeDaily(z, z)) && same(z.goal.v, [900, 700, 5, 120, 0, 0]) && same(z.goal.got, [0, 1, 3, 0, 0, 0]) && z.full === 2, 'сливане на целите');
  ok(mergeDaily(x, { goal: { day: 10, v: [1] } }).goal.v[0] === 1 && !mergeDaily({ n: 1 }, null).goal, 'сливане: новият ден');
}

// ---------------------------------------------------------------- дните
const T = 20800;
let s = acceptDays(null, [T], T);
ok(s.n === 1 && s.last === T && s.back === 0, 'първи ден');
ok(acceptDays(s, [T], T).n === 1, 'един ден не се брои два пъти');
ok(acceptDays(s, [T + 1, T + 5], T).n === 1, 'бъдещ ден (сменен часовник) не се брои');
ok(acceptDays(s, [T - 1, T - 2], T).n === 1, 'минал ден след последния не се брои');
s = acceptDays(s, [T + 3], T + 3); ok(s.n === 2 && s.back === 0, 'пропуснати два дни: героят продължава');
s = acceptDays(s, [T + 11], T + 11); ok(s.n === 3 && s.back === 1, 'след седмица и повече: подарък за връщане');
ok(acceptDays(s, [T + 12, T + 13, T + 14], T + 14).n === 6, 'дни без интернет: всички наведнъж');
ok(acceptDays(null, [T - 40, T - 30, T], T).n === 1, 'нов играч: без измислени стари дни');
for (const bad of [null, 'x', [NaN, 1.5, '3', {}, -5], { length: 5 }]) ok(acceptDays({ n: 4, last: T }, bad, T).n === 4, 'развалени данни');
ok(dayOf(Date.UTC(2026, 0, 1, 22, 30), 120) === dayOf(Date.UTC(2026, 0, 2, 5), 120), 'денят е този на играча');

// ---------------------------------------------------------------- сливането
const A = { n: 9, last: T, back: 1, paid: 9, backPaid: 1, got: { bubble: 3, flag: 1 }, used: { bubble: 1 }, tasks: 2, task: { day: T, v: 5, done: 0 }, dbl: { day: T, v: 900 } };
const B = { n: 8, last: T - 1, back: 1, paid: 8, backPaid: 1, got: { bubble: 2 }, used: { bubble: 2 }, tasks: 3, task: { day: T - 1, v: 99, done: 1 }, dbl: { day: T, v: 1200 } };
const M = mergeDaily(A, B);
ok(same(M, mergeDaily(B, A)) && same(M, mergeDaily(M, A)) && same(M, mergeDaily(M, M)), 'сливане: редът и повторението не променят нищо');
ok(M.n === 9 && M.got.bubble === 3 && M.used.bubble === 2 && M.tasks === 3 && M.task.day === T && M.task.v === 5 && M.dbl.v === 1200, 'сливане: най-новото от двете');
ok(mergeDaily(null, null) === null && mergeDaily({ n: 'x', got: [], used: 5 }, null).n === 0, 'сливане: празно и развалено');
ok(same(mergeProgress({ daily: A }, { daily: B }).daily, M) && !mergeProgress({}, {}).daily, 'сливане: в профила');

// ---------------------------------------------------------------- телефоните, със сървъра
const realNow = Date.now;
let clock = Date.UTC(2026, 11, 24, 10);
const db = new DatabaseSync(':memory:');
const core = new AccountsCore({ all: (q, ...a) => db.prepare(q).all(...a), run: (q, ...a) => { db.prepare(q).run(...a); } });
/** един телефон: свой запис, часовник (грешка skew) и мрежа */
class Phone {
  constructor() { this.db = new Map(); this.skew = 0; this.net = true; this.xp = 0; this.token = ''; this.nick = ''; this.open(); }
  open() {
    const store = { load: (k, d) => (this.db.has(k) ? JSON.parse(this.db.get(k)) : d), save: (k, v) => this.db.set(k, JSON.stringify(v)) }, me = this;
    this.store = store;
    const data = () => { me.d.flush(); return { profile: { xp: me.xp }, daily: store.load('daily', undefined) }; };
    const take = (b) => { me.xp = Math.max(me.xp, b.data.profile.xp); if (b.data.daily) store.save('daily', b.data.daily); me.d.reload(); };
    this.account = {
      url: 'x', get nick() { return me.nick; },
      async req(path, o) { if (!me.net) return { status: 0, body: {} }; const now = clock; const r = await me.at(clock, () => core.handle({ method: 'POST', path, now, ip: '1.1.1.1', body: JSON.parse(JSON.stringify(o.body)), token: me.token })); return JSON.parse(JSON.stringify(r)); },
      async sync() {
        if (!me.net) return 'offline';
        if (!me.token) { const r = await this.req('/acc/new', { body: { nick: me.nick, data: data() } }); me.token = r.body.token; me.code = r.body.code; take(r.body); return ''; }
        const r = await this.req('/acc/sync', { body: { data: data() } });
        if (r.status !== 200) return 'offline'; take(r.body); return '';
      },
    };
    this.d = new Daily({ store, account: this.account, points: (v) => { this.xp += v; }, changed() {} });
  }
  async at(t, f) { const was = Date.now; Date.now = () => t; try { return await f(); } finally { Date.now = was; } }
  /** играта се отваря (отново) и героят се вижда */
  async day(show = true) { this.open(); return this.run(async () => { const r = await this.d.visit(); await new Promise((q) => setTimeout(q, 5)); if (show) this.d.markSeen(); return r; }); }
  async run(f) { const was = Date.now; Date.now = () => clock + this.skew; try { return await f(); } finally { Date.now = was; } }
}
const DAY = 86400000, one = new Phone();
await one.day(false);
ok(one.d.state === 'nick' && one.d.step === 1 && one.xp === 0 && one.d.news, 'без име: стъпалото е направено, подаръкът чака');
one.nick = 'Bori'; await one.day();
ok(one.d.s.n === 1 && one.d.waits === 0 && one.xp === 500 && !one.d.news, `първият подарък: ${one.xp}`);
await one.day(); await one.day();
ok(one.d.s.n === 1 && one.xp === 500, 'още две отваряния днес: нищо ново');
clock += DAY; await one.day();
ok(one.d.s.n === 2 && one.xp === 500 && one.d.have('bubble') === 1, 'втори ден: помощник в раницата');
// часовникът напред
one.skew = 5 * DAY; await one.day(); await one.day();
ok(one.d.s.n === 2 && one.d.s.last === dayOf(clock, one.d.tz), 'часовник 5 дни напред: нищо');
await one.run(async () => ok(one.d.today() === dayOf(clock, one.d.tz) && one.d.step === 2, 'денят на телефона се поправя по сървъра'));
one.skew = 0; await one.day();
ok(one.d.step === 2 && one.d.p.off === 0, 'и обратно');
{
  const p = new Phone(); p.nick = 'Skew'; p.skew = 3 * DAY; await p.day();
  ok(p.d.s.n === 1 && p.d.step === 1 && p.xp === 500, 'сгрешен часовник от самото начало: днешният ден се брои, веднъж и веднага');
}
// без интернет: задача и двоен опит чакат деня
clock += DAY; one.net = false; await one.day();
ok(one.d.s.n === 2 && one.d.step === 3 && one.d.state === 'offline', 'без интернет: чака');
let xp = one.xp;
await one.run(async () => {
  const k = one.d.task;
  ok(one.d.double(1000) === 0 && one.d.doubleLeft === DOUBLE_MAX - 1000, 'двойният опит чака');
  ok(!one.d.progress(k.kind, k.goal - 1, k.map) && !one.d.progress(k.kind, 5, 'друга') && one.d.progress(k.kind, 1, k.map) && one.d.task.done === 1, 'задачата е изпълнена');
  ok(!one.d.progress(k.kind, 5, k.map), 'само веднъж');
  ok(one.d.addGoals([0, 0, 0, 120, 0, 0]).length === 3 && one.d.have('glide') === 0, 'целта е изпълнена, наградата ѝ чака');
});
ok(one.xp === xp, 'точките чакат');
clock += DAY; one.net = true; await one.day();
ok(one.d.s.n === 4 && one.xp === xp + 750 + 1000 + TASK_PTS + 1050 && one.d.have('triple') === 1 && one.d.have('glide') === 1, `с интернет: и двата дни, задачата и двойният опит (${one.xp - xp})`);
xp = one.xp;
await one.run(async () => {
  ok(one.d.double(2000) === 2000 && one.d.double(2000) === 1000 && one.d.double(50) === 0 && one.d.doubleLeft === 0, 'двойният опит: до границата');
  ok(one.d.spend('bubble') && !one.d.spend('bubble') && one.d.have('bubble') === 0, 'помощникът се харчи веднъж');
  ok(one.d.addGoals([1200, 0, 0, 0, 0, 0]).length === 1, 'първата част от пътя');
  await one.account.sync();
});
// втори телефон на същия играч
const two = new Phone();
{
  const r = await core.handle({ method: 'POST', path: '/acc/recover', now: clock, ip: '2.2.2.2', body: { code: one.code, data: {} } });
  two.token = r.body.token; two.nick = 'Bori'; two.store.save('daily', r.body.data.daily); two.xp = r.body.data.profile.xp;
}
let had = two.xp; await two.day();
ok(two.d.s.n === 4 && two.xp === had && two.d.have('bubble') === 0 && two.d.have('triple') === 1 && !two.d.news, 'друг телефон: същата планина, нищо втори път');
await two.run(async () => ok(two.d.goals.v[0] === 1200 && two.d.goals.got[0] === 1 && two.d.addGoals([100, 0, 0, 0, 0, 0]) === null && two.xp === had, 'и същите цели за деня, без втора награда'));
clock += DAY; await two.day(); await one.day();
ok(one.d.s.n === 5 && two.d.s.n === 5 && one.xp === two.xp, `същият ден на двата телефона: един подарък (${one.xp} / ${two.xp})`);
// след дълго отсъствие
clock += 12 * DAY; xp = one.xp; had = one.d.have('flag'); await one.day(false);
ok(one.d.s.n === 6 && one.d.s.back === 1 && one.xp === xp + BACK_PTS && one.d.have('flag') === had + 2 && one.d.s.backPaid > one.d.p.backSeen, 'връщане след 12 дни: подарък и нищо изгубено');
// измислени стъпала
{
  const r = await one.account.req('/acc/sync', { body: { data: { profile: { xp: 5 }, daily: { n: 500, last: 99999, paid: 500, got: {} } } } });
  ok(r.body.data.daily.n === 6 && r.body.data.daily.paid <= 6, 'сървърът не вярва на телефона колко стъпала има');
}
// до върха и нататък
for (let i = 0; i < 24; i++) { clock += DAY; await one.day(); }
ok(one.d.s.n === 30 && one.d.s.paid === 30, 'върхът и новата планина');
ok(isOpen(itemOf('pet', 'bird'), 1, one.d.s.paid) && !isOpen(itemOf('pet', 'star'), 1, one.d.s.paid), 'спътникът е отключен');
// без сървър (своя компилация): денят на телефона
{
  const m = new Map(); let v = 0;
  const d = new Daily({ store: { load: (k, x) => (m.has(k) ? m.get(k) : x), save: (k, x) => m.set(k, x) }, account: { url: '' }, points: (x) => { v += x; }, changed() {} });
  await d.visit(); ok(d.s.n === 1 && v === 500 && !d.waits, 'без сървър');
  // всичко намерено: друга задача
  for (let i = 0; i < 400; i++) { const day = d.today() + i, k = taskOf(day); if (k.kind !== 'find') continue; m.set(FINDS[k.map][0], [...Array(FINDS[k.map][1]).keys()]); d.today = () => day; ok(d.task.kind === 'dist' && d.task.goal === 800, 'всичко е намерено: друга задача'); break; }
}
Date.now = realNow;
console.log(failures ? `${failures} FAILED` : 'Планината на дните: всичко е наред');
process.exit(failures ? 1 : 0);
