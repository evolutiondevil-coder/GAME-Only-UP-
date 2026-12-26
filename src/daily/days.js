// The Mountain of Days: the rules. Every day the game is opened the hero goes
// one step up a small mountain of 28 steps, and each step has a gift. A day
// missed loses nothing: the hero waits on the same step. At the top the big
// prize, and then a new mountain. The same code runs in the game and on the
// server (server/accounts.mjs), which alone says what day it is.
//
// Kept with the account ('daily'):
//   n      steps gone up, last: the day of the last one, back: times come back after a week away
//   paid   the steps whose gifts were given, backPaid: the same for the comebacks
//   got, used   the helpers of the backpack: how many ever, how many spent
//   task   { day, v, done }: the task of the day; tasks: how many were done
//   dbl    { day, v }: the double points of the day's first climb given so far
//   goal   { day, v, got, all }: the day's goals (DAY_GOALS): how far each is, how many of its
//          three rewards were given, and the chest for all of them; full: the days with all done
// (Every one of them only grows, or belongs to a day: two copies merge without a loss.)

export const STEPS = 28;
const DAY = 86400000;
/** a week away and more: a gift for coming back */
export const AWAY = 7;
export const TASK_PTS = 600;
/** the first climb of the day: its points count twice, up to this much more */
export const DOUBLE_MAX = 3000;
export const BACK_PTS = 1000;

/** minutes east of Greenwich, as a phone can have them */
export const cleanTz = (tz) => Math.max(-720, Math.min(840, Math.round(+tz || 0)));
/** the number of the day (counted from 1970) at a time, somewhere */
export const dayOf = (now, tz = 0) => Math.floor((now + cleanTz(tz) * 60000) / DAY);

// ------------------------------------------------------------ the gifts
const PTS = [500, 750, 1000], WEEK_K = [1, 1.5, 2, 3];
// a helper on the 2nd, 4th and 6th day of each week
const HELP = [['bubble', 'triple', 'flag'], ['glide', 'stable', 'bubble'], ['super', 'grab', 'flag'], ['moon', 'slow', 'bubble']];
/** what a backpack can hold (the capsules of a climb) */
export const HELPERS = ['bubble', 'flag', 'triple', 'glide', 'super', 'grab', 'stable', 'slow', 'moon'];
// the looks no level brings, on the 7th day of each week: three mountains of them
export const DAY_LOOKS = [
  ['trail', 'fireflies'], ['chute', 'sunrise'], ['land', 'ripples'], ['pet', 'bird'],
  ['trail', 'constellation'], ['chute', 'moonlit'], ['land', 'stardust'], ['pet', 'star'],
  ['trail', 'crystals'], ['chute', 'frost'], ['land', 'snowburst'], ['pet', 'owl'],
];
// ...and after them points
const BIG = [2000, 3000, 4000, 8000];

/** the gift of step n (1, 2, 3...): { n, d: 1..28, m: the mountain, week, kind, pts | help | look } */
export function giftAt(n) {
  const m = Math.floor((n - 1) / STEPS), d = ((n - 1) % STEPS) + 1, week = Math.floor((d - 1) / 7), x = (d - 1) % 7;
  const g = { n, d, m, week };
  if (x === 6) {
    const look = DAY_LOOKS[m * 4 + week];
    return look ? { ...g, kind: 'look', look: { kind: look[0], id: look[1] } } : { ...g, kind: 'pts', pts: BIG[week], big: true };
  }
  if (x % 2) return { ...g, kind: 'help', help: HELP[week][(x - 1) / 2] };
  return { ...g, kind: 'pts', pts: PTS[x / 2] * WEEK_K[week] };
}
/** the step that brings a look (0: none does) */
export const stepOfLook = (kind, id) => (DAY_LOOKS.findIndex((l) => l[0] === kind && l[1] === id) + 1) * 7;

// ------------------------------------------------------------ the goals of the day
/**
 * the same six every day, each in three parts with a reward: the way (m), the
 * time in a climb (s), the steps, the flight (s: the paraglider, the moon's long
 * jumps, the rising air), the tricks and the flags. The last part brings a
 * helper for the backpack too, and all six the chest of the day.
 * (About half an hour of climbing: 1000 steps are some 5 km.)
 */
export const DAY_GOALS = [
  { id: 'way', icon: '🏃', at: [1000, 3000, 5000], help: 'super' },
  { id: 'time', icon: '⏱️', at: [600, 1200, 1800], help: 'bubble' },
  { id: 'steps', icon: '👣', at: [250, 500, 1000], help: 'triple' },
  { id: 'fly', icon: '🪂', at: [30, 60, 120], help: 'glide' },
  { id: 'trick', icon: '🤸', at: [10, 25, 50], help: 'moon' },
  { id: 'flag', icon: '🚩', at: [5, 12, 25], help: 'flag' },
];
export const GOAL_PTS = [150, 300, 600];
export const CHEST_PTS = 2000;
/** the most points one day's goals can bring */
export const GOALS_MAX = DAY_GOALS.length * GOAL_PTS.reduce((a, b) => a + b, 0) + CHEST_PTS;
/** the two helpers in the chest: other ones every day */
export const chestOf = (day) => { const n = HELPERS.length, i = ((day % n) + n) % n; return [HELPERS[i], HELPERS[(i + 4) % n]]; };

// ------------------------------------------------------------ the state
const num = (x, max = 1e6) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.min(max, Math.floor(x)) : 0);
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const dayed = (a, b, join) => { a = obj(a); b = obj(b); const x = num(a.day), y = num(b.day); return !x && !y ? null : x > y ? join(a, a, x) : y > x ? join(b, b, y) : join(a, b, x); };

/** two copies made one (either may be missing); null: nothing in either */
export function mergeDaily(a, b) {
  if (!a && !b) return null;
  a = obj(a); b = obj(b);
  const most = (k, max) => Math.max(num(a[k], max), num(b[k], max));
  const out = { n: most('n', 1e5), last: most('last', 1e5), back: most('back', 1e4), got: {}, used: {}, tasks: most('tasks', 1e5) };
  out.paid = Math.min(out.n, most('paid', 1e5));
  out.backPaid = Math.min(out.back, most('backPaid', 1e4));
  for (const id of HELPERS) {
    const g = Math.max(num(obj(a.got)[id], 1e4), num(obj(b.got)[id], 1e4)), u = Math.max(num(obj(a.used)[id], 1e4), num(obj(b.used)[id], 1e4));
    if (g) out.got[id] = g;
    if (u) out.used[id] = Math.min(g, u);
  }
  const task = dayed(a.task, b.task, (x, y, day) => { const w = num(y.v) > num(x.v) ? y : x; return { day, v: num(w.v), done: x.done || y.done ? 1 : 0, ...(w.alt ? { alt: 1 } : {}) }; });
  if (task) out.task = task;
  const dbl = dayed(a.dbl, b.dbl, (x, y, day) => ({ day, v: Math.max(num(x.v, DOUBLE_MAX), num(y.v, DOUBLE_MAX)) }));
  if (dbl) out.dbl = dbl;
  const arr = (x) => (Array.isArray(x) ? x : []);
  const goal = dayed(a.goal, b.goal, (x, y, day) => ({
    day, v: DAY_GOALS.map((g, i) => Math.max(num(arr(x.v)[i], g.at[2]), num(arr(y.v)[i], g.at[2]))),
    got: DAY_GOALS.map((g, i) => Math.max(num(arr(x.got)[i], 3), num(arr(y.got)[i], 3))), all: x.all || y.all ? 1 : 0,
  }));
  if (goal) out.goal = goal;
  const full = most('full', 1e5);
  if (full) out.full = full;
  return out;
}

/**
 * the days a phone was opened on, in (the server: today is its own day, at the
 * phone's place): each new one is a step up. Never a day still to come, never
 * one before the last: the clock of the phone turned either way brings nothing.
 */
export function acceptDays(s, days, today) {
  const o = { n: num(obj(s).n, 1e5), last: num(obj(s).last, 1e5), back: num(obj(s).back, 1e4) };
  if (o.last > today + 1) o.last = today;   // (a broken save: not stuck for ever)
  const list = [...new Set((Array.isArray(days) ? days : []).filter((d) => Number.isInteger(d)))].sort((a, b) => a - b).slice(-60);
  for (const d of list) {
    if (d > today || d <= o.last || (!o.last && d <= today - 14)) continue;
    if (o.last && d - o.last > AWAY) o.back++;
    o.n++; o.last = d;
  }
  return o;
}

// ------------------------------------------------------------ the task of the day (the same for everyone)
const MAPS = ['peak', 'jungle', 'tower', 'river', 'sky', 'city', 'house', 'volcano', 'town', 'gym'];
// (the supermarket, the book, the fair and the station join them from these blocks of ten days on: the days before keep the task they had)
const WITH_MARKET = 2082, WITH_BOOK = 2083, WITH_FAIR = 2084, WITH_STATION = 2085, CITY_KEYS = 2082;   // (CITY_KEYS: from here on there are keys to find in the new city)
export const FIND_MAPS = ['peak', 'jungle', 'town', 'volcano', 'sky', 'market', 'book', 'fair', 'station'];
const SWING_MAPS = ['peak', 'jungle', 'town', 'market', 'book', 'fair', 'station'];
const GOALS = {
  dist: [600, 800, 1000], find: [2, 3], clean: [20, 30], trick: [5, 8], flag: [4, 6], series: [15, 22], nofall: [250, 400], swing: [3, 5],
};
const hash = (n) => { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
/** { day, map, kind, goal } */
export function taskOf(day) {
  // (ten days, each on another map: shuffled anew every ten, no map twice in a row)
  const order = (block) => {
    const a = [...MAPS, ...(block >= WITH_MARKET ? ['market'] : []), ...(block >= WITH_BOOK ? ['book'] : []), ...(block >= WITH_FAIR ? ['fair'] : []), ...(block >= WITH_STATION ? ['station'] : [])];
    for (let i = a.length - 1; i > 0; i--) { const j = hash(block * 64 + i) % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const block = Math.floor(day / 10), i = ((day % 10) + 10) % 10, now = order(block);
  if (now[0] === order(block - 1)[9]) [now[0], now[1]] = [now[1], now[0]];
  const map = now[i], h = hash(day * 7 + 3);
  const kinds = ['dist', 'clean', 'trick', 'flag', 'series', 'nofall'];
  const keys = map === 'city' && block >= CITY_KEYS;
  if (FIND_MAPS.includes(map) || keys) kinds.push('find', 'find');
  if (SWING_MAPS.includes(map) || keys) kinds.push('swing');
  const kind = kinds[h % kinds.length], goals = GOALS[kind];
  return { day, map, kind, goal: goals[(h >>> 8) % goals.length] };
}
/** the task for a player who has found all there is to find on its map */
export const otherTask = (t) => (t.kind === 'find' ? { ...t, kind: 'dist', goal: 800 } : t);
