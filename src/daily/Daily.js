// The Mountain of Days on this phone (the rules: days.js). A day the game is
// opened on is noted at once; the server says whether it counts, and only then
// its gift is given. Without a connection the hero has made its step and the
// gift waits. The points of the day's task and of its first climb wait the
// same way while the day itself is not confirmed.
import { dayOf, acceptDays, mergeDaily, giftAt, taskOf, otherTask, HELPERS, TASK_PTS, DOUBLE_MAX, BACK_PTS, DAY_GOALS, GOAL_PTS, CHEST_PTS, GOALS_MAX, chestOf } from './days.js';

const KEY = 'daily', PHONE = 'dailyPhone';   // (the second stays on this phone)
/** how much there is to find on the maps, and where it is kept (checked by test/daily.mjs) */
export const FINDS = { peak: ['peak.idols', 40], market: ['market.idols', 40], book: ['book.idols', 30], fair: ['fair.idols', 30], station: ['station.idols', 30], city: ['city.idols', 30], jungle: ['jungle.idols', 32], town: ['town.idols', 30], volcano: ['volcano.crystals', 12], sky: ['sky.probes', 17] };

export class Daily {
  /**
   * o.store, o.account
   * o.points(v, why)  experience for the player ('gift' | 'back' | 'task' | 'double')
   * o.changed()       something to show anew
   */
  constructor(o) {
    this.o = o;
    this.s = mergeDaily(o.store.load(KEY, null), {});
    const p = o.store.load(PHONE, null) || {};
    this.p = {
      pend: Array.isArray(p.pend) ? p.pend.filter(Number.isInteger).slice(-60) : [], off: Number.isFinite(p.off) ? p.off : 0,
      hold: p.hold && typeof p.hold === 'object' ? p.hold : {}, holdH: p.holdH && typeof p.holdH === 'object' ? p.holdH : {}, seen: p.seen | 0, backSeen: p.backSeen | 0, shown: p.shown | 0,
    };
    this.busy = null;
    this.state = '';     // why a step waits: '' | 'offline' | 'nick'
    this.rev = 0;        // (goes up when the backpack changes)
    if (!p.seen && this.s.paid) { this.p.seen = this.s.paid; this.p.backSeen = this.s.backPaid; }   // (a new phone: what was given before is not news)
  }
  save() { this.o.store.save(KEY, this.s); }
  savePhone() { this.o.store.save(PHONE, this.p); }
  /** the account brought more from the cloud */
  reload() { this.s = mergeDaily(this.s, this.o.store.load(KEY, null)); this.rev++; if (this.o.changed) this.o.changed(); }

  get tz() { return -new Date().getTimezoneOffset(); }
  now() { return Date.now() + this.p.off; }
  today() { return dayOf(this.now(), this.tz); }
  /** the server has said that this day is a day */
  sure(day) { return this.s.last >= day; }
  /** the step the hero stands on (those still to be confirmed too), and how many of them wait */
  get step() { return this.s.n + this.waits; }
  get waits() { return this.p.pend.filter((d) => d > this.s.last).length; }
  /** something the player has not been shown yet */
  get news() { return this.step > this.p.seen || this.s.backPaid > this.p.backSeen; }

  /** the game is open today: a step (once a day), and the gifts of those confirmed */
  visit() {
    this.note();
    // (the phone's clock was wrong the last time: asked again, it may have been set right)
    if (!this.p.pend.length && !this.owed() && !this.p.off) return Promise.resolve('');
    return this.claim().then((r) => (!r && this.note() ? this.claim() : r));
  }
  /** today, written down (true: it is a new day) */
  note() {
    const d = this.today();
    if (d <= Math.max(this.s.last, ...this.p.pend, 0)) return false;
    this.p.pend.push(d); this.savePhone();
    if (this.o.changed) this.o.changed();
    return true;
  }
  owed() { return this.s.paid < this.s.n || this.s.backPaid < this.s.back; }
  claim() {
    if (this.busy) return this.busy;
    return (this.busy = this.ask().catch(() => 'offline').then((r) => { this.busy = null; this.state = r; if (this.o.changed) this.o.changed(); return r; }));
  }
  async ask() {
    const a = this.o.account;
    if (!a.url) {   // (a build without a server: the phone's own day)
      const t = this.today();
      this.confirm({ ...acceptDays(this.s, this.p.pend, t), today: t }, this.p.pend.length);
      return '';
    }
    if (!a.nick) return 'nick';
    // the progress first: what another phone of the same player was given is not given again
    const e = await a.sync();
    if (e) return e === 'gone' ? 'nick' : e === 'ban' ? 'ban' : 'offline';
    const days = [...this.p.pend], at = Date.now();
    const r = await a.req('/acc/daily', { body: { tz: this.tz, days } });
    if (r.status !== 200 || !Number.isInteger(r.body.n)) return 'offline';
    if (Number.isFinite(r.body.now)) this.p.off = Math.round(r.body.now - (at + Date.now()) / 2);
    if (Math.abs(this.p.off) < 60000) this.p.off = 0;
    const paid = this.s.paid + this.s.backPaid;
    this.confirm(r.body, days.length);
    if (this.s.paid + this.s.backPaid > paid) a.sync();   // (given: known to the player's other phones too)
    return '';
  }
  confirm(b, sent) {
    this.s = mergeDaily(this.s, { n: b.n, last: b.last, back: b.back });
    this.p.pend = this.p.pend.slice(sent).filter((d) => d > this.s.last && d <= b.today + 1);
    this.pay();
    // the points that waited for their day
    let v = 0;
    for (const [d, x] of Object.entries(this.p.hold)) {
      if (+d <= this.s.last) v += Math.min(TASK_PTS + DOUBLE_MAX + GOALS_MAX, +x || 0);
      if (+d <= this.s.last || +d > b.today + 1) delete this.p.hold[d];
    }
    for (const [d, x] of Object.entries(this.p.holdH)) {
      if (+d <= this.s.last && Array.isArray(x)) for (const id of x.slice(0, DAY_GOALS.length + 2)) if (HELPERS.includes(id)) this.put(id);
      if (+d <= this.s.last || +d > b.today + 1) delete this.p.holdH[d];
    }
    this.savePhone(); this.save();
    if (v > 0) this.o.points(v, 'hold');
  }
  /** the gifts of the steps confirmed and not given yet */
  pay() {
    const s = this.s;
    let v = 0;
    while (s.paid < s.n) {
      const g = giftAt(++s.paid);
      if (g.kind === 'pts') v += g.pts;
      else if (g.kind === 'help') this.put(g.help);
    }
    while (s.backPaid < s.back) { s.backPaid++; v += BACK_PTS; this.put('bubble'); this.put('flag'); }
    this.save();
    if (v > 0) this.o.points(v, 'gift');
  }
  /** the mountain was shown: nothing new until the next step */
  markSeen() { this.p.seen = this.step; this.p.backSeen = this.s.backPaid; this.p.shown = this.today(); this.savePhone(); }

  /** looked at, the new gift left for later: it does not come up by itself again today */
  markShown() { this.p.shown = this.today(); this.savePhone(); }

  // ------------------------------------------------------------ the backpack
  put(id, n = 1) { this.s.got[id] = (this.s.got[id] || 0) + n; this.rev++; }
  have(id) { return Math.max(0, (this.s.got[id] || 0) - (this.s.used[id] || 0)); }
  get bag() { return HELPERS.map((id) => [id, this.have(id)]).filter(([, n]) => n > 0); }
  spend(id) {
    if (!this.have(id)) return false;
    this.s.used[id] = (this.s.used[id] || 0) + 1;
    this.rev++;
    this.save();
    return true;
  }

  // ------------------------------------------------------------ the task and the first climb of the day
  /** { day, map, kind, goal, v, done } */
  get task() {
    const day = this.today(), base = taskOf(day);
    let k = this.s.task;
    if (!k || k.day !== day) {
      if (k && k.day > day) return { ...base, day, v: 0, done: 0, off: 1 };   // (the clock turned back)
      k = this.s.task = { day, v: 0, done: 0 };
    }
    // everything on that map found already: a way to walk instead
    if (base.kind === 'find' && !k.alt && !k.done && this.left(base.map) < base.goal - k.v) k.alt = 1;
    return { ...(k.alt ? otherTask(base) : base), v: k.v, done: k.done };
  }
  left(map) {
    if (!FINDS[map]) return 0;
    const l = this.o.store.load(FINDS[map][0], null);
    return FINDS[map][1] - (Array.isArray(l) ? l.length : 0);
  }
  /** n more of a kind on a map (abs: that much in all, when more than before); true: the task is done with this */
  progress(kind, n, map, abs = false) {
    const k = this.task;
    if (k.done || k.off || k.map !== map || k.kind !== kind || !(n > 0)) return false;
    const s = this.s.task;
    s.v = Math.min(k.goal, abs ? Math.max(s.v, n) : s.v + n);
    this.dirty = true;
    if (s.v < k.goal) return false;
    s.v = k.goal; s.done = 1; this.s.tasks++;
    this.give(TASK_PTS, k.day, 'task');
    this.save(); this.dirty = false;
    return true;
  }
  give(v, day, why) {
    if (this.sure(day)) { this.o.points(v, why); return true; }
    this.p.hold[day] = (this.p.hold[day] || 0) + v;
    this.savePhone();
    return false;
  }
  /** the points of a climb: how much more they are worth (the first ones of the day count twice) */
  double(v) {
    const day = this.today();
    let d = this.s.dbl;
    if (!d || d.day < day) d = this.s.dbl = { day, v: 0 };
    if (d.day > day) return 0;
    const x = Math.min(DOUBLE_MAX - d.v, Math.round(v));
    if (!(x > 0)) return 0;
    d.v += x; this.dirty = true;
    if (this.sure(day)) return x;
    this.p.hold[day] = (this.p.hold[day] || 0) + x;
    return 0;
  }
  get doubleLeft() { const d = this.s.dbl, day = this.today(); return !d || d.day < day ? DOUBLE_MAX : d.day > day ? 0 : DOUBLE_MAX - d.v; }

  // ------------------------------------------------------------ the goals of the day
  /** { day, v: [...], got: [...], all } (DAY_GOALS in order) */
  get goals() {
    const day = this.today();
    let g = this.s.goal;
    if (g && g.day > day) return { ...g, off: 1 };   // (the clock turned back)
    if (!g || g.day < day) g = this.s.goal = { day, v: DAY_GOALS.map(() => 0), got: DAY_GOALS.map(() => 0), all: 0 };
    return g;
  }
  /** how many of the goals are done to the end */
  get goalsDone() { return this.goals.got.reduce((n, x) => n + (x >= 3 ? 1 : 0), 0); }
  /**
   * what was gained since the last time (acc, in the order of DAY_GOALS: the
   * whole units are taken out of it). Asked once a second while playing.
   * -> the rewards it brought: [{ i, k (0..2), pts, help } | { all, pts, helps }], or null
   */
  addGoals(acc) {
    const g = this.goals;
    if (g.off) { acc.fill(0); return null; }
    let ev = null;
    for (let i = 0; i < DAY_GOALS.length; i++) {
      const n = Math.floor(acc[i]);
      if (!(n > 0)) continue;
      acc[i] -= n;
      const G = DAY_GOALS[i];
      if (g.v[i] >= G.at[2]) continue;
      g.v[i] = Math.min(G.at[2], g.v[i] + n);
      this.slow = true;
      while (g.got[i] < 3 && g.v[i] >= G.at[g.got[i]]) {
        const k = g.got[i]++, help = k === 2 ? G.help : '';
        this.give(GOAL_PTS[k], g.day, 'goal');
        if (help) this.giveHelp(help, g.day);
        (ev || (ev = [])).push({ i, k, pts: GOAL_PTS[k], help });
      }
    }
    if (!ev) return null;
    if (!g.all && g.got.every((x) => x >= 3)) {
      const helps = chestOf(g.day);
      g.all = 1; this.s.full = (this.s.full || 0) + 1;
      this.give(CHEST_PTS, g.day, 'goal');
      for (const id of helps) this.giveHelp(id, g.day);
      ev.push({ all: 1, pts: CHEST_PTS, helps });
    }
    this.flush(true);
    return ev;
  }
  giveHelp(id, day) {
    if (this.sure(day)) { this.put(id); return; }
    (this.p.holdH[day] || (this.p.holdH[day] = [])).push(id);
    this.savePhone();
  }
  /**
   * (called now and then while playing) The task and the double points are
   * written soon; the goals, which move all the time, only every half a minute
   * (all: now, at a pause and at the end)
   */
  flush(all = false) {
    const now = Date.now();
    if (!this.dirty && !(this.slow && (all || !(Math.abs(now - this.wroteAt) < 30000)))) return;
    this.dirty = this.slow = false; this.wroteAt = now;
    this.save(); this.savePhone();
  }
}
