// The progress kept with an account: what it holds and how two copies of it
// become one (the phone's and the cloud's). Nothing is ever lost in a merge:
// each thing keeps the better of the two (the higher level, every achievement
// from either side, the best time, every crystal found...). The same code runs
// in the game and on the server.

import { mergeDaily } from '../daily/days.js';

// the maps, by the prefix their saved data has (the tower's has none)
export const MAP_PREFIX = { tower: '', city: 'city.', river: 'river.', sky: 'sky.', house: 'house.', volcano: 'volcano.', jungle: 'jungle.', town: 'town.', peak: 'peak.', market: 'market.', book: 'book.', fair: 'fair.', station: 'station.', gym: 'gym.' };   // (all of maps.js: test/account.mjs)
// what is kept for each map
export const MAP_KEYS = ['records', 'crystals', 'idols', 'idolsV', 'probes', 'probesV'];
export const MAX_BYTES = 96 * 1024;

const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : null);
const ints = (x) => (Array.isArray(x) ? x.filter((i) => Number.isInteger(i) && i >= 0 && i < 10000) : []);
const union = (a, b, cap = 400) => [...new Set([...a, ...b])].slice(0, cap);

function mergeAch(a, b) {
  a = obj(a) || {}; b = obj(b) || {};
  const done = {};
  for (const src of [obj(a.done) || {}, obj(b.done) || {}]) {
    for (const [k, t] of Object.entries(src)) {
      if (typeof k !== 'string' || k.length > 40) continue;
      const v = num(t) || 1;
      done[k] = done[k] ? Math.min(done[k], v) : v;   // (the first time it was won)
    }
  }
  const stats = {};
  const sa = obj(a.stats) || {}, sb = obj(b.stats) || {};
  for (const k of new Set([...Object.keys(sa), ...Object.keys(sb)])) {
    if (k.length > 40) continue;
    const x = sa[k], y = sb[k];
    if (Array.isArray(x) || Array.isArray(y)) stats[k] = union((Array.isArray(x) ? x : []).filter((v) => typeof v === 'string' && v.length < 40), (Array.isArray(y) ? y : []).filter((v) => typeof v === 'string' && v.length < 40), 100);
    else stats[k] = Math.max(num(x), num(y));
  }
  return { done, stats };
}

// a look: { kind: item id } (cosmetics.js), plain strings only
function cleanLookObj(l) {
  l = obj(l);
  if (!l) return null;
  const out = {};
  for (const [k, v] of Object.entries(l).slice(0, 16)) if (k.length < 16 && typeof v === 'string' && v.length < 32) out[k] = v;
  return out;
}
// each hero's own looks: { heroId: look }; a hero dressed on one side only
// keeps it, on both: the side that wins
const HERO_ID = /^[a-z][a-z0-9_]{1,19}$/;
function mergeLooks(a, b, aWins) {
  const A = obj(a) || {}, B = obj(b) || {}, out = {};
  let n = 0;
  for (const h of new Set([...Object.keys(A), ...Object.keys(B)])) {
    if (!HERO_ID.test(h) || n >= 40) continue;
    const x = cleanLookObj(A[h]), y = cleanLookObj(B[h]);
    const v = x && y ? (aWins ? x : y) : x || y;
    if (v) { out[h] = v; n++; }
  }
  return out;
}

function mergeProfile(a, b) {
  a = obj(a); b = obj(b);
  if (!a && !b) return null;
  if (!a || !b) {
    const p = a || b, looks = mergeLooks(p.looks, null, true);
    return { xp: Math.max(0, num(p.xp)), look: cleanLookObj(p.look) || {}, ...(Object.keys(looks).length ? { looks } : {}), seenLv: Math.max(1, num(p.seenLv)) };
  }
  // (the looks: from the copy that has played more; the phone's when it is a tie)
  const aWins = !(num(b.xp) > num(a.xp)), win = aWins ? a : b;
  const looks = mergeLooks(a.looks, b.looks, aWins);
  return {
    xp: Math.max(0, num(a.xp), num(b.xp)),
    look: cleanLookObj(win.look) || cleanLookObj(a.look) || cleanLookObj(b.look) || {},
    ...(Object.keys(looks).length ? { looks } : {}),
    seenLv: Math.max(1, num(a.seenLv), num(b.seenLv)),
  };
}

const MODES = ['normal', 'hardcore'];
function mergeRecords(a, b) {
  a = obj(a); b = obj(b);
  if (!a && !b) return null;
  if (!a || !b) a = b = a || b;   // (one copy: cleaned up the same way)
  const v = Math.max(num(a.v), num(b.v));
  const out = { ...b, ...a, v, height: {}, time: {}, splits: {}, score: {} };
  // heights: once both are distances along the path (dist), only those count
  const anyDist = !!(a.dist || b.dist);
  if (anyDist) out.dist = 1;
  for (const m of MODES) {
    const ha = !anyDist || a.dist ? num(obj(a.height)?.[m]) : 0, hb = !anyDist || b.dist ? num(obj(b.height)?.[m]) : 0;
    out.height[m] = Math.max(ha, hb);
    // times and splits: only from the same laying of the map; the best one
    const ta = num(a.v) === v ? num(obj(a.time)?.[m]) : 0, tb = num(b.v) === v ? num(obj(b.time)?.[m]) : 0;
    const useB = tb > 0 && (ta <= 0 || tb < ta);
    out.time[m] = useB ? tb : ta;
    out.splits[m] = (useB ? (num(b.v) === v ? obj(b.splits)?.[m] : null) : (num(a.v) === v ? obj(a.splits)?.[m] : null)) ?? null;
    out.score[m] = Math.max(num(obj(a.score)?.[m]), num(obj(b.score)?.[m]));
  }
  // the times the map was climbed to the end (the title menu's mark): the more of the two
  if (a.fin || b.fin) {
    out.fin = {};
    for (const m of MODES) out.fin[m] = Math.min(1e6, Math.max(num(obj(a.fin)?.[m]), num(obj(b.fin)?.[m])));
  }
  return out;
}

// things found on a map: every one from either side (the same laying of it)
function mergeFound(a, b, va, vb) {
  if (va !== undefined || vb !== undefined) {
    const x = num(va), y = num(vb);
    if (x !== y) return x > y ? [ints(a), x] : [ints(b), y];
    return [union(ints(a), ints(b)), x];
  }
  return [union(ints(a), ints(b))];
}

function mergeMap(a, b) {
  a = obj(a) || {}; b = obj(b) || {};
  const out = {};
  const r = mergeRecords(a.records, b.records);
  if (r) out.records = r;
  if (a.crystals || b.crystals) out.crystals = mergeFound(a.crystals, b.crystals)[0];
  if (a.idols || b.idols) { const [l, v] = mergeFound(a.idols, b.idols, a.idolsV, b.idolsV); out.idols = l; out.idolsV = v; }
  if (a.probes || b.probes) { const [l, v] = mergeFound(a.probes, b.probes, a.probesV, b.probesV); out.probes = l; out.probesV = v; }
  return out;
}

/** two copies of the progress made one (either may be missing) */
export function mergeProgress(a, b) {
  a = obj(a) || {}; b = obj(b) || {};
  const out = { v: 1, ach: mergeAch(a.ach, b.ach), maps: {} };
  const p = mergeProfile(a.profile, b.profile);
  if (p) out.profile = p;
  const day = mergeDaily(a.daily, b.daily);
  if (day) out.daily = day;
  const ma = obj(a.maps) || {}, mb = obj(b.maps) || {};
  for (const m of Object.keys(MAP_PREFIX)) {
    if (!ma[m] && !mb[m]) continue;
    const x = mergeMap(ma[m], mb[m]);
    if (Object.keys(x).length) out.maps[m] = x;
  }
  return out;
}

/** a copy of the progress cleaned up (from the phone: kept only as it should be) */
export const cleanProgress = (p) => mergeProgress(p, null);
