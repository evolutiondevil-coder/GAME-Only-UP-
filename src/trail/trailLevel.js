// THE LONG WAYS: what lays them out. The Living Book, the Night Fair and the
// Space Station are each some eight kilometres of steps along a winding line,
// and here is what they have in common: how one step follows the other, the
// flags, the ways of moving (ferries, lifts, wheels, throws, lines of plates,
// towers with a glide from the top, tracks with cars that carry you, great
// swings), the hidden things beside the way and what stands about. A map says
// what is its own in `def`:
//   map, name, CFG, course(), ZONES, S_END, zoneAt(s), gravAt(s): light places
//   T: its kinds of steps; STEPS: [{ key, gap, types }] of each zone; PLAIN,
//   LOOSE, STATIC, PIECES, SPRING by zone; FLY: the zones where what carries
//   one flies; pieces(z): the zone's list of set pieces [k, …]; tall: a zone
//   where one jumps higher; finish(api): how it ends; turn: what lies between
//   two zones; route: [least, most] metres.
// Built from a fixed seed; every swing, flight and throw is laid out by flying
// the hero along it with the game's own physics.
import { standPosts } from './trailPosts.js';
import { mulberry32 } from '../rng.js';
import { PAT, TAU, PHYS } from '../config.js';
import { collider, extentAlong, boundOf, cursorOf, thinCheckpoints, attach } from '../level.js';
import { setBounds, setHolds, setLand } from '../physics.js';
import { flyBot, landAt, boxesApart } from '../market/marketLevel.js';
import { Holds, cableY } from '../jungle/jungleHolds.js';

const smoothK = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const HEADROOM = 2.4, D2R = Math.PI / 180;

function planPieces({ ZONES, S_END, PIECES, turn, gates = [], plan = {} }) {
  const out = [], LAST = ZONES.length - 1, { from = 40, first = 34, till = 34, end = 96, step = 66 } = plan;
  for (const g of gates) out.push({ ...g });
  for (let z = 0; z < ZONES.length; z++) {
    const last = z === LAST, s0 = ZONES[z].s0 + (z ? from : first), s1 = last ? S_END - end : ZONES[z + 1].s0 - till;
    const list = PIECES[z], n = Math.min(list.length, Math.floor((s1 - s0) / step));
    for (let i = 0; i < n; i++) out.push({ ...list[i], zone: z, s: Math.round(s0 + ((s1 - s0) * (i + 0.12)) / n), lim: Math.round(s0 + ((s1 - s0) * (i + 1)) / n) });
    if (!last && turn) out.push({ k: 'turn', zone: z, s: ZONES[z + 1].s0 });
  }
  return out.sort((x, y) => x.s - y.s);
}

const boundFor = ({ T, tall = -1 }) => (c) => {
  const b = boundOf(c);
  if (c.kind === 'sway') b.r += Math.abs(c.swayA) + 0.05;
  if (c.kind === 'sink') b.y0 -= 2;
  if (c.foot !== undefined) b.y0 = Math.min(b.y0, c.foot);   // (what holds it up)
  if (c.kind === 'lift') { b.r = Math.max(b.r, c.fr + 0.2); b.y1 = Math.max(b.y1, c.fy1 + HEADROOM); }
  if (c.kind === 'boost') b.y1 += 1.5;
  if (tall.has ? tall.has(c.zone) : c.zone === tall) b.y1 += 1.5;      // (one jumps higher there)
  if (c.kind === 'page') { b.x = c.ax; b.z = c.az; b.r = c.wr + c.br; b.y0 = c.ay - (c.under ? c.wr + 1.2 : 0.3); b.y1 = c.ay + (c.under ? 1.5 : c.wr + HEADROOM); }
  if (c.kind === 'orbit') { b.x = c.ox; b.z = c.oz; b.r = c.or + c.br; }
  if (T[c.type] && T[c.type].sup === 'hang') b.y1 = Math.max(b.y1, c.y + c.hy + 6);   // (its strings)
  return b;
};

// The game uses one fixed layout of each map (CFG.SEED, checked by test/reach.mjs);
// should a change ever make it fail to build, the next seeds are tried.
export function generateTrail(def, opts = {}) {
  const t0 = Date.now();
  let err;
  for (let k = 0; k < 6; k++) {
    try {
      const L = buildTrail(def, ((opts.seed || def.CFG.SEED) + k * 0x9e37) >>> 0, opts);
      L.genMs = Date.now() - t0; L.seedTry = k;
      return L;
    } catch (e) {
      err = err || e;
      if (opts.verbose) console.log(def.name, 'seed', k, e.message);
    } finally { setHolds(null); setBounds(null); setLand(null); }
  }
  throw err;
}

function shapesClear(p, c, bound) {
  const still = (q) => q.shape === 'box' && !q.dynamic;
  const test = (box, o) => {
    const dx = o.x - box.x, dz = o.z - box.z, cs = Math.cos(box.yaw), sn = Math.sin(box.yaw);
    const ex = Math.max(0, Math.abs(cs * dx - sn * dz) - box.hx), ez = Math.max(0, Math.abs(sn * dx + cs * dz) - box.hz), r = o.r + 0.5;
    return ex * ex + ez * ez >= r * r;
  };
  if (still(p) && still(c)) return boxesApart(p, c, 0.5);
  return (still(p) && test(p, c.bnd)) || (still(c) && test(c, p.bnd || bound(p)));
}

function buildTrail(def, seed, opts) {
  const { CFG: J, ZONES, S_END, zoneAt, gravAt = () => 1, T, STEPS, PLAIN, LOOSE, STATIC, SPRING, FLY = new Set(), turn: TURN, reachD = 16, name } = def, LAST = ZONES.length - 1, bound = boundFor(def);
  const rnd = mulberry32(seed), rr = (a, b) => a + (b - a) * rnd();
  const course = def.course();
  const cols = [], checkpoints = [], path = [], ropes = [], zips = [], bridgeList = [], idols = [], air = [], fields = [];
  const feat = { bridges: bridgeList, towers: [], ferries: [], elevs: [], wheels: [], throws: [], lifts: [], runs: [], lines: [], turns: [], chains: [], topples: [], letters: [], tracks: [], discs: [] };
  const problems = [], sOf = (x, z) => course.project(x, z).s;

  // ------------------------------------------------------------ what stands where (a coarse grid)
  const CG = 12, grid = new Map(), gk = (i, j) => i * 100003 + j;
  const cellsOf = (b, fn) => { for (let i = Math.floor((b.x - b.r - 0.6) / CG); i <= Math.floor((b.x + b.r + 0.6) / CG); i++) for (let j = Math.floor((b.z - b.r - 0.6) / CG); j <= Math.floor((b.z + b.r + 0.6) / CG); j++) fn(gk(i, j)); };
  const add = (c) => {
    c.id = cols.length; c.bnd = c.bnd || bound(c); cols.push(c);
    if (c.kind !== 'ground') cellsOf(c.bnd, (k) => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); });
    return c;
  };
  const drop = (n) => { while (cols.length > n) { const c = cols.pop(); cellsOf(c.bnd, (k) => { const l = grid.get(k), i = l.lastIndexOf(c); if (i >= 0) l.splice(i, 1); }); } };
  const around = (b) => { const out = new Set(); cellsOf(b, (k) => { for (const c of grid.get(k) || []) out.add(c); }); return out; };

  add(collider({ shape: 'box', hx: 3000, hy: 0.5, hz: 3000, x: 0, y: -80, z: 0, kind: 'ground', pattern: PAT.NONE, render: false }));

  // ------------------------------------------------------------ the air the hero flies through (kept clear)
  const AG = 6, airCells = new Map();
  const reserve = (pts) => {
    for (let k = 0; k < pts.length; k += 3) {
      const q = pts[k], key = gk(Math.floor(q.x / AG), Math.floor(q.z / AG));
      if (!airCells.has(key)) airCells.set(key, []);
      airCells.get(key).push(q);
      if (k % 12 === 0) air.push({ x: q.x, z: q.z, r: 1.2 });
    }
  };
  const hitsAir = (b) => {
    for (let i = Math.floor((b.x - b.r - 1) / AG); i <= Math.floor((b.x + b.r + 1) / AG); i++) for (let j = Math.floor((b.z - b.r - 1) / AG); j <= Math.floor((b.z + b.r + 1) / AG); j++) {
      for (const q of airCells.get(gk(i, j)) || []) {
        if (q.y + PHYS.HEIGHT + 0.2 < b.y0 || q.y > b.y1 - HEADROOM + 0.4) continue;
        const dx = q.x - b.x, dz = q.z - b.z, rq = b.r + 0.6;
        if (dx * dx + dz * dz < rq * rq) return true;
      }
    }
    return false;
  };
  // do the points of a new flight pass through anything already there, or the ground?
  const airBlocked = (pts, skip) => {
    for (let k = 0; k < pts.length; k += 3) {
      const q = pts[k];
      for (const c of around({ x: q.x, z: q.z, r: 0.5 })) {
        if (skip.has(c.id)) continue;
        const o = c.bnd;
        if (q.y + PHYS.HEIGHT + 0.1 < o.y0 || q.y > o.y1 - HEADROOM + 0.15) continue;
        const dx = q.x - o.x, dz = q.z - o.z, rq = o.r + 0.45;
        if (dx * dx + dz * dz < rq * rq) return true;
      }
      if (k % 9 === 0 && q.y < course.height(q.x, q.z) + 0.6) return true;
    }
    return false;
  };

  // ------------------------------------------------------------ the start: a pile of notes on the desk
  const f0 = course.frame(0), startTop = course.way(0);
  const footAt = (x, z) => course.W(sOf(x, z));
  const start = add(collider({ shape: 'cyl', r: 3.2, hy: startTop / 2, x: f0.x, y: startTop / 2, z: f0.z, kind: 'checkpoint', type: 'start', cp: 0, zone: 0, pattern: PAT.CHECK }));
  checkpoints.push({ id: start.id, x: start.x, y: startTop, z: start.z, zone: 0, nx: 0, nz: 0 });
  path.push({ ids: [start.id], type: 'checkpoint', entry: start.id, exit: start.id });
  if (def.before) def.before({ course, add });       // (what is there before the way: the way is laid round it)

  let cur = cursorOf(start), curIds = new Set([start.id]);
  let prevLoose = false, afterBounce = false, steps = 0, cpNextS = J.CP_EVERY, lastTypes = [];

  const conflicts = (parts) => {
    for (const p of parts) {
      const b = p.bnd || (p.bnd = bound(p));
      for (const c of around(b)) {
        if (curIds.has(c.id)) continue;
        const o = c.bnd;
        if (b.y0 >= o.y1 || o.y0 >= b.y1) continue;
        const dx = b.x - o.x, dz = b.z - o.z, rq = b.r + o.r + 0.5;
        if (dx * dx + dz * dz < rq * rq && !shapesClear(p, c, bound)) return true;
      }
      if (hitsAir(b)) return true;
    }
    return false;
  };
  // keep: the step before the next one stays the start of its jump (a mark on a path)
  const commit = (parts, type, cursor, entry, exit, extra) => {
    for (const p of parts) { if (!p.type) p.type = type; add(p); }
    const ids = parts.map((p) => p.id);
    path.push(Object.assign({ ids, type, entry: entry ? entry.id : ids[0], exit: exit ? exit.id : ids[ids.length - 1] }, extra || {}));
    prevLoose = LOOSE.has((T[type] || {}).as);
    afterBounce = parts[parts.length - 1].kind === 'bounce';
    cur = cursor; curIds = new Set(ids);
    lastTypes = [type, lastTypes[0], lastTypes[1]];
    if (path.length > 9000) throw new Error(name + ' too long');
    return parts;
  };
  const markCheckpoint = (c) => {
    c.kind = 'checkpoint'; c.pattern = PAT.CHECK; c.cp = checkpoints.length;
    checkpoints.push({ id: c.id, x: c.x, y: c.y + c.hy, z: c.z, zone: c.zone, nx: 0, nz: 0 });
  };
  const snap = () => ({ cur, curIds, prevLoose, afterBounce, ncols: cols.length, ncp: checkpoints.length, npath: path.length, cpNextS, steps, lastTypes, nf: Object.fromEntries(Object.entries(feat).map(([k, v]) => [k, v.length])), nfl: fields.length });
  const restore = (st) => {
    drop(st.ncols); checkpoints.length = st.ncp; path.length = st.npath; fields.length = st.nfl;
    for (const k in st.nf) feat[k].length = st.nf[k];
    ({ cur, curIds, prevLoose, afterBounce, cpNextS, steps, lastTypes } = st);
  };

  // is there water (not a bank) under a step with its top at `top`?
  const overWater = (x, z, r, top) => {
    for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (course.height(x + a, z + b) > top - 0.32) return false;
    return true;
  };

  // ------------------------------------------------------------ one step
  // (a bag, as it were: each kind comes round before any comes twice)
  const used = new Map();
  const pick = (list) => {
    let t = 0;
    const w2 = list.map(([n, w]) => w / (1 + 0.9 * (used.get(n) || 0)));
    for (const w of w2) t += w;
    t *= rnd();
    for (let i = 0; i < list.length; i++) { t -= w2[i]; if (t <= 0) return list[i][0]; }
    return list[list.length - 1][0];
  };
  const fits = (type, up) => { const a = T[type].at; return !a || (up >= a[0] && up <= a[1]); };
  /** type: null = the department picks one that fits the height */
  function build(type, dir, o) {
    const zi = o.zone, sCur = sOf(cur.x, cur.z), e0 = extentAlong(cur, dir.x, dir.z);
    const fr = course.frame(sCur), along = dir.x * fr.tx + dir.z * fr.tz, sEst = sCur + (e0 + 2.6) * along;
    const lv = course.W(sEst + 1.4), light = gravAt(sCur - 1) < 0.53 && gravAt(sEst + 3) < 0.53;      // (among the planets: further, and higher)
    let top;
    if (o.wantTop !== undefined) top = o.wantTop;
    else if (afterBounce) top = cur.top + rr(2.0, 2.5);
    else { const q = light ? 0.95 : 0.35; top = Math.max(cur.top - 1.5, Math.min(cur.top + (light ? 1.9 : 1.0), course.way(sEst + 1.6) + rr(-q, q))); }
    if (!type) {
      // every kind that can stand within a jump from here, near the height the way wants
      const free = o.wantTop === undefined && !afterBounce, plain = prevLoose || o.plain;
      const range = (t) => {
        const a = T[t].at || [-99, 999], tol = free ? 1.25 : 0, most = light ? 1.85 : 0.95;
        const lo = Math.max(a[0] + lv, top - tol, free ? cur.top - 1.45 : -1e9), hi = Math.min(a[1] + lv, top + tol, free ? cur.top + most : 1e9);
        return lo <= hi + 1e-9 ? Math.max(lo, Math.min(hi, top)) : null;
      };
      // (after something that moves or gives way: something that stands still)
      let list = STEPS[zi].types.filter(([t]) => !((afterBounce || plain) && T[t].as) && !(o.plain && T[t].small) && !(o.still && LOOSE.has(T[t].as)) && !(T[t].as === 'bounce' && course.way(sEst + 9) - cur.top < -1.0));
      // (never the same kind again within three steps)
      const fresh = list.filter(([t]) => !lastTypes.includes(t) && range(t) !== null);
      list = fresh.length ? fresh : list.filter(([t]) => t !== lastTypes[0] && range(t) !== null);
      if (!list.length) list = PLAIN[zi].filter((t) => range(t) !== null && t !== lastTypes[0]).map((t) => [t, 1]);
      if (!list.length) list = PLAIN[zi].filter((t) => range(t) !== null).map((t) => [t, 1]);
      if (list.length) { type = pick(list); top = range(type); } else {
        // (too low or too high for anything here: the nearest height a plain step may have)
        type = PLAIN[zi][PLAIN[zi][0] === lastTypes[0] ? 1 : 0];
        const a = T[type].at;
        top = lv + Math.max(a[0], Math.min(a[1], top - lv));
        if (top - cur.top > (light ? 1.9 : 1.0) + 1e-6 || top - cur.top < -1.5 - 1e-6) return null;
      }
    }
    const K = T[type];
    let r = 1, hx = 1, hz = 1;
    const round = !!K.c, q = rnd();
    if (round) r = o.r || (steps < 6 && !o.fixedGap && !K.t ? Math.max(1.5, K.c[1]) : K.c[0] + (K.c[1] - K.c[0]) * q); else { hx = rr(K.b[0], K.b[1]); hz = rr(K.b[2], K.b[3]); }
    const ext = round ? r : hz, rise = top - cur.top;
    let g0 = o.gap0, gmax = o.gap1;
    if (steps < 6) { g0 = 1.1; gmax = 1.6; }
    if (type === 'checkpoint' || type === 'goal') gmax = Math.min(gmax, 1.8);
    if (afterBounce) { g0 = 0.75; gmax = 1.25; }
    else if (rise >= 0) gmax = Math.min(gmax, 2.5 - 0.55 * rise);
    else gmax = Math.min(gmax + 0.3, 2.5 - 0.25 * rise, 2.7);
    if (K.small) gmax -= 0.2;
    if (K.b && K.b[0] < 0.6) gmax -= 0.1;
    if (cur.slip) gmax -= 0.35;
    if (cur.small) gmax -= 0.15;
    if (K.as === 'swing') gmax -= 0.3;
    if (cur.swing) gmax -= 0.35;
    if (cur.back) gmax -= 0.25;
    if (light && !afterBounce) { g0 = 2.5; gmax = Math.min(3.9, 4.1 - 0.75 * Math.max(0, rise)) - (type === 'checkpoint' ? 0.7 : 0) - (K.as === 'swing' ? 0.3 : 0) - (cur.slip ? 0.35 : 0); }
    const gap = o.fixedGap !== undefined ? o.fixedGap : rr(Math.max(0.6, Math.min(g0, gmax)), Math.max(0.6, gmax));
    const dd = e0 + gap + ext, ax = cur.x + dir.x * dd, az = cur.z + dir.z * dd;
    const pa = course.project(ax, az), side = round ? r : Math.hypot(hx, hz);
    if (!o.free && Math.abs(pa.d) + side > Math.min(reachD, course.halfW(pa.s) - 4)) return null;
    if (o.forward && pa.s < sCur + 0.4) return null;
    if (!overWater(ax, az, Math.min(side, 1.2), top)) return null;
    const yaw = round && K.sup !== 'hang' ? 0 : Math.atan2(dir.x, dir.z), foot = footAt(ax, az);
    const base = { shape: round ? 'cyl' : 'box', zone: zi, yaw, tint: Math.floor(rnd() * 8), v: rnd() };
    if (round) base.r = r; else { base.hx = hx; base.hz = hz; }
    const hy = K.t ? K.t / 2 : (top - foot) / 2, y = top - hy, hang = K.sup === 'hang' || K.sup === 'none';
    if (o.wall) base.wall = o.wall; else if (!hang) base.foot = foot;      // (held by a wall beside it, not from below)
    let c, cursor = null;
    switch (K.as) {
      case 'float': {
        c = collider({ ...base, hy, x: ax, y, z: az, kind: 'mover', dynamic: true, ax, ay: y, az, bx: ax, by: y, bz: az, period: 8, phase: rnd() * TAU, bob: rr(0.08, 0.13), roll: 0.02, still: true });
        break;
      }
      case 'cart': {
        const L = rr(3.2, 4.2), bx = ax + dir.x * L, bz = az + dir.z * L, pb = course.project(bx, bz);
        if (Math.abs(pb.d) + side > 16 || !overWater(bx, bz, 1.2, top)) return null;
        c = collider({ ...base, hy, x: ax, y, z: az, kind: 'mover', dynamic: true, ax, ay: y, az, bx, by: y, bz, period: rr(4.8, 6.2), phase: rnd() * TAU });
        cursor = { x: bx, z: bz, top, shape: 'box', hx, hz, r: hz, yaw };
        break;
      }
      case 'swing': {
        // hung on two cables: it swings from side to side
        const A = rr(0.6, 0.9), nx = -dir.z, nz = dir.x;
        c = collider({ ...base, hy, x: ax, y, z: az, kind: 'sway', dynamic: true, ax, ay: y, az, wnx: nx, wnz: nz, swayA: A, omega: TAU / rr(4.4, 5.4), phase: rnd() * TAU });
        break;
      }
      case 'crumble': c = collider({ ...base, hy, x: ax, y, z: az, kind: 'crumble', dynamic: true, pattern: PAT.CRUMBLE, crDelay: J.CRUMBLE.DELAY, crBack: J.CRUMBLE.BACK }); break;
      case 'sink': c = collider({ ...base, hy, x: ax, y, z: az, kind: 'sink', dynamic: true, sinkDelay: J.SINK.DELAY, sinkV: J.SINK.V, sinkBack: J.SINK.BACK, wl: Math.max(foot + 0.4, top - 1.5) }); break;
      case 'bounce': c = collider({ ...base, hy, x: ax, y, z: az, kind: 'bounce', pattern: PAT.BOUNCE, bounceV: J.LEAF_V }); break;
      case 'spin': c = collider({ ...base, hy, x: ax, y, z: az, kind: 'spin', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.45, 0.75) }); break;
      case 'blink': c = collider({ ...base, hy, x: ax, y, z: az, kind: 'blink', dynamic: true, pattern: PAT.BLINK, period: J.BLINK.PERIOD, onTime: J.BLINK.ON, phase: rnd() * 9 }); break;
      case 'belt': case 'beltb': { const v = J.BELT * (K.as === 'belt' ? 1 : -1); c = collider({ ...base, hy, x: ax, y, z: az, belt: [dir.x * v, dir.z * v], beltV: v }); break; }
      case 'bob': c = collider({ ...base, hy, x: ax, y, z: az, kind: 'mover', dynamic: true, ax, ay: y, az, bx: ax, by: y + rr(0.55, 0.75), bz: az, period: rr(3.2, 4.2), phase: rnd() * TAU }); break;      // (up and down on its pole)
      case 'orbit': { // it flies a small circle: got on where it comes nearest, left where it is furthest on
        const R = 0.85, ox = ax + dir.x * R, oz = az + dir.z * R, aA = Math.atan2(-dir.z, -dir.x);
        c = collider({ ...base, hy, x: ax, y, z: az, kind: 'orbit', dynamic: true, ox, oy: y, oz, or: R, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.75, 1.0), phase: aA, aA, aB: aA + Math.PI });
        cursor = { x: ax + dir.x * 2 * R, z: az + dir.z * 2 * R, top, shape: 'cyl', r, hx: r, hz: r, yaw: 0 };
        break;
      }
      default: c = collider({ ...base, hy, x: ax, y, z: az });
    }
    if (K.slip) c.slip = K.slip;
    if (type === 'checkpoint') { c.kind = 'checkpoint'; c.pattern = PAT.CHECK; }
    if (type === 'goal') { c.kind = 'goal'; c.pattern = PAT.GOAL; }
    c.type = type; c.hd = Math.atan2(dir.x, dir.z);
    cursor = cursor || cursorOf(c);
    cursor.small = !!K.small; cursor.slip = !!K.slip; cursor.swing = K.as === 'swing'; if (K.as === 'beltb') cursor.back = true;
    return { parts: [c], cursor, type };
  }
  function place(type, dirFn, o) {
    for (let k = 0; k < 24; k++) {
      const pl = PLAIN[o.zone], alt = k >= 14 && !type ? pl[k % pl.length] : type;
      if (alt && alt === lastTypes[0] && !type) continue;
      const cand = build(alt, dirFn(k), o);
      if (cand && !conflicts(cand.parts)) { used.set(cand.type, (used.get(cand.type) || 0) + 1); return commit(cand.parts, cand.type, cand.cursor); }
    }
    const p = course.project(cur.x, cur.z);
    throw new Error(`${name} generation got stuck at s=${p.s.toFixed(1)} d=${p.d.toFixed(1)} top=${cur.top.toFixed(2)} way=${course.way(p.s).toFixed(2)} floor=${course.W(p.s).toFixed(2)} (${type})`);
  }

  // ------------------------------------------------------------ the way weaves from side to side of the page
  const phi = rnd() * TAU;
  let steer = null;
  const weave = (s) => {
    const A = Math.max(0, Math.min(course.halfW(s) - 12, 12)) * 0.42;
    let d = A * Math.sin(TAU * s / 118 + phi) + A * 0.3 * Math.sin(TAU * s / 41 + phi * 2);
    if (steer) { const k = Math.max(0, Math.min(1, (s - (steer.s - 34)) / 26)); d += (steer.d - d) * k * k * (3 - 2 * k); }
    // (through the middle where a page turns)
    for (let z = 1; z < ZONES.length; z++) { const u = Math.abs(s - ZONES[z].s0); if (u < 40) d *= Math.max(0, Math.min(1, (u - 12) / 28)); }
    return d;
  };
  const flowDir = (ahead = 4.5) => (k) => {
    const pr = course.project(cur.x, cur.z), aim = course.toWorld(pr.s + ahead, weave(pr.s + ahead));
    let a = Math.atan2(aim.z - cur.z, aim.x - cur.x) + (rnd() - 0.5) * 0.55;
    if (k) a += (k % 2 ? 1 : -1) * Math.min(5, Math.ceil(k / 2)) * 0.26;
    return { x: Math.cos(a), z: Math.sin(a) };
  };
  const zoneOpts = (zi, extra = {}) => ({ zone: zi, gap0: STEPS[zi].gap[0], gap1: STEPS[zi].gap[1], ...extra });
  let backs = 0;
  function flowTo(sEnd, opt = {}) {
    const stack = [];
    for (;;) {
      if (sOf(cur.x, cur.z) >= sEnd && !afterBounce) return;
      stack.push(snap());
      try { flowStep(opt); } catch (e) {
        if (!/stuck/.test(e.message) || stack.length < 2 || ++backs > 900) throw e;
        const back = Math.min(stack.length, 1 + Math.floor(rnd() * 3)), st = stack[stack.length - back];
        stack.length -= back;
        restore(st);
      }
    }
  }
  function flowStep(opt) {
    const s = sOf(cur.x, cur.z), zi = zoneAt(s + 1.5);
    if (s >= cpNextS - 0.01 && !afterBounce && !opt.noFlag) {
      markCheckpoint(place('checkpoint', flowDir(), zoneOpts(zoneAt(s + 3), { forward: true }))[0]);
      while (cpNextS <= s + 3) cpNextS += J.CP_EVERY;
      return;
    }
    place(null, flowDir(), zoneOpts(zi, { forward: true, still: opt.still, plain: steps < 3 }));
    steps++;
  }
  // the direction of the way from here to some metres ahead (on its centre line, or `d` off it)
  const aimAhead = (ahead, d = 0) => {
    const pr = course.project(cur.x, cur.z), q = course.toWorld(pr.s + ahead, d);
    const dx = q.x - cur.x, dz = q.z - cur.z, l = Math.hypot(dx, dz) || 1;
    return { x: dx / l, z: dz / l };
  };
  const lastCol = () => cols[path[path.length - 1].exit];
  // a deck to start a set piece from (a flag, when one is due soon)
  function launchDeck(zi, o = {}) {
    const s = sOf(cur.x, cur.z), flag = s + 18 >= cpNextS;
    const c = place(flag ? 'checkpoint' : 'launch', flowDir(3), zoneOpts(zi, { forward: true, ...o }))[0];
    if (flag) { markCheckpoint(c); while (cpNextS <= s + 18) cpNextS += J.CP_EVERY; }
    return c;
  }
  const inside = (x, z, side) => { const p = course.project(x, z); return Math.abs(p.d) + side <= Math.max(7, course.halfW(p.s)); };
  // the deck a set piece ends on
  const landing = (zi, u, cx, cz, top, hx, hz) => collider({ shape: 'box', hx, hz, hy: 0.2, x: cx, y: top - 0.2, z: cz, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'landing', foot: footAt(cx, cz), tint: Math.floor(rnd() * 8), v: rnd() });

  // ------------------------------------------------------------ ribbons to swing on
  function swingPiece(n, zi) {
    const A = lastCol(), u = aimAhead(12 + 6 * n), Atop = A.y + A.hy, here = [];
    const hold = new Holds(here, []), sim = [cols[0], A], ea = extentAlong(A, u.x, u.z), low = course.W(sOf(A.x, A.z)) - 1;
    let L = rr(5.6, 6.4), ye = Atop + 1.9;
    const px = A.x + u.x * (ea + 1.45), pz = A.z + u.z * (ea + 1.45), id = () => 10000 + ropes.length + here.length;
    here.push({ id: id(), x: px, y: ye + L, z: pz, L, ux: u.x, uz: u.z });
    for (let k = 1; k < n; k++) {
      const f = flyBot(hold, sim, A, u.x, u.z, 32 * D2R, { low });
      if (f.caught.length < k || f.released < k) return null;
      const i = f.after.findIndex((q) => q.vy < -0.8);
      if (i < 0) return null;
      const q = f.after[i];
      L = rr(5.4, 6.4); ye = q.y + J.SWING.HAND - 1.25;
      here.push({ id: id(), x: q.x, y: ye + L, z: q.z, L, ux: u.x, uz: u.z });
    }
    const tries = [24, 32, 40].map((a) => flyBot(hold, sim, A, u.x, u.z, a * D2R, { low }));
    tries.push(flyBot(hold, sim, A, u.x, u.z, 32 * D2R, { stick: 0, low }));
    if (tries.some((f) => f.caught.length < n)) return null;
    const last = here[n - 1], sB = sOf(last.x, last.z) + 7;
    const rel = tries[1].all[tries[1].all.length - tries[1].after.length - 1] || tries[1].after[0];
    const Btop = Math.max(course.W(sB) + 0.9, Math.min(rel.y - 0.6, Math.max(course.way(sB), rel.y - 2.6)));
    const lands = tries.map((f) => landAt(f.after, Btop));
    if (lands.some((l) => !l)) return null;
    const dist = lands.map((l) => (l.x - last.x) * u.x + (l.z - last.z) * u.z);
    let a0 = Math.min(...dist) - 1.1, a1 = Math.max(...dist) + 1.5;
    if (a1 - a0 > 9) { a0 = Math.max(a0, dist[1] - 3.6); a1 = a0 + 9; }
    if (a1 - a0 < 4.8) { const m = (a0 + a1) / 2; a0 = m - 2.4; a1 = m + 2.4; }
    const cx = last.x + u.x * (a0 + a1) / 2, cz = last.z + u.z * (a0 + a1) / 2, hz = (a1 - a0) / 2, hx = rr(1.45, 1.7);
    if (!inside(cx, cz, Math.hypot(hx, hz) - 0.6) || !overWater(cx, cz, hz, Btop)) return null;
    const B = landing(zi, u, cx, cz, Btop, hx, hz);
    if (conflicts([B])) return null;
    // (as far as the deck: what a flight past it would do is of no account)
    const flown = tries.flatMap((f, k) => f.all.slice(0, f.all.length - f.after.length + lands[k].i + 1));
    if (airBlocked(flown.filter((q) => q.y > Btop + 0.3 || Math.hypot(q.x - cx, q.z - cz) > hz + 1), new Set([A.id]))) return null;
    if ([24, 32, 40].some((a) => { const f = flyBot(hold, [cols[0], A, B], A, u.x, u.z, a * D2R, { low }); return !(f.p.grounded && f.p.ground === B); })) return null;
    for (const r of here) { r.zone = zi; r.s = sOf(r.x, r.z); ropes.push(r); }
    reserve(flown);
    commit([B], 'landing', cursorOf(B), null, null, { via: { kind: 'swing', ropes: here.map((r) => r.id) } });
    return B;
  }

  // ------------------------------------------------------------ a paper plane to hang on: it glides down along a line of dashes
  function zipPiece(zi, len, drop, sag = 0.6, u = aimAhead(len * 0.8)) {
    const A = lastCol(), Atop = A.y + A.hy, ea = extentAlong(A, u.x, u.z);
    const ax = A.x + u.x * (ea - 0.05), az = A.z + u.z * (ea - 0.05);
    const z = { id: 20000 + zips.length, ax, ay: Atop + J.ZIP.HANG, az, bx: ax + u.x * len, by: Atop + J.ZIP.HANG - drop, bz: az + u.z * len, sag, zone: zi };
    const hold = new Holds([], [z]), Btop = z.by - J.ZIP.HANG - 0.08, hz = 2.6, hx = 1.7;
    const cx = z.bx + u.x * (hz - 1.6), cz = z.bz + u.z * (hz - 1.6);
    if (!inside(cx, cz, 2.2) || !overWater(cx, cz, 2, Btop) || Btop < course.W(sOf(cx, cz)) + 0.5) return null;
    const B = landing(zi, u, cx, cz, Btop, hx, hz);
    if (conflicts([B])) return null;
    const f = flyBot(hold, [cols[0], A, B], A, u.x, u.z, 0, { walk: true, maxT: 20 });
    if (!f.zipped || !(f.p.grounded && f.p.ground === B)) return null;
    if (airBlocked(f.all.filter((q) => Math.hypot(q.x - cx, q.z - cz) > hz + 0.5 && Math.hypot(q.x - A.x, q.z - A.z) > ea + 0.4), new Set([A.id]))) return null;
    z.s0 = sOf(z.ax, z.az); z.s1 = sOf(z.bx, z.bz);
    zips.push(z);
    reserve(f.all);
    commit([B], 'landing', cursorOf(B), null, null, { via: { kind: 'zip', zip: z.id } });
    return B;
  }

  // ------------------------------------------------------------ a bridge that hangs in the air
  function bridgePiece(zi, len, o = {}) {
    const dir = aimAhead(len + 4), e0 = extentAlong(cur, dir.x, dir.z);
    const sx = cur.x + dir.x * (e0 + 0.05), sz = cur.z + dir.z * (e0 + 0.05), sE = sOf(cur.x, cur.z) + len + 3;
    const endTop = Math.max(cur.top - 0.6, Math.min(cur.top + (o.rise || 0.8), Math.max(course.W(sE) + 0.9, course.way(sE))));
    const pe = course.project(cur.x + dir.x * (len + 3), cur.z + dir.z * (len + 3));
    if (Math.abs(pe.d) + 3 > Math.max(7, course.halfW(pe.s))) return null;
    const st = snap(), arch = o.arch || 0, sag = arch ? 0 : 0.4, N = Math.max(5, Math.round(len / (arch ? 0.8 : 1.45))), segL = len / N, yaw = Math.atan2(dir.x, dir.z), t0 = cur.top;
    const omega = TAU / rr(3.0, 3.6), phase = rnd() * TAU, segs = [];
    for (let i = 0; i < N; i++) {
      const v = (i + 0.5) / N, top = t0 + (endTop - t0) * v - sag * Math.sin(Math.PI * v) + arch * Math.sin(Math.PI * v);
      const cx = sx + dir.x * segL * (i + 0.5), cz = sz + dir.z * segL * (i + 0.5), hy = arch ? 0.14 : 0.08;
      const b = { shape: 'box', hx: arch ? 0.95 : 0.62, hy, hz: segL / 2 + (arch ? 0.02 : -0.025), x: cx, y: top - hy, z: cz, yaw, zone: zi, type: arch ? 'rainbow' : 'bridge', seg: i, segN: N, bridge: -1, stepUp: 0.45 };
      segs.push(collider(arch ? b : { ...b, kind: 'sway', dynamic: true, ax: cx, ay: top - hy, az: cz, wnx: -dir.z, wnz: dir.x, swayA: 0.16 * Math.sin(Math.PI * v), omega, phase }));
    }
    for (const g of segs) { g.bnd = bound(g); g.bnd.y0 = g.y - 0.5; if (course.height(g.x, g.z) > g.y - 0.6) return null; }
    if (conflicts(segs)) return null;
    const ex = sx + dir.x * len, ez = sz + dir.z * len, from = path[path.length - 1].exit, bi = bridgeList.length;
    for (const g of segs) g.bridge = bi;
    commit(segs, arch ? 'rainbow' : 'bridge', { x: ex - dir.x * 0.5, z: ez - dir.z * 0.5, top: endTop, shape: 'box', hx: 0.6, hz: 0.5, r: 0.5, yaw }, segs[0], segs[segs.length - 1]);
    bridgeList.push({ ids: segs.map((g) => g.id), sx, sz, ex, ez, t0, t1: endTop, sag, arch, N, dir, len, from, zone: zi });
    try {
      const c = place('launch', () => dir, zoneOpts(zi, { wantTop: endTop + 0.02, fixedGap: 0.05, free: true }))[0];
      bridgeList[bi].to = c.id;
      return c;
    } catch (e) { restore(st); return null; }
  }

  // ------------------------------------------------------------ something that carries you on: along a slit in the page, or through the air (a crane, a saucer)
  function ferryPiece(zi, long = 13) {
    const A = lastCol(), u = aimAhead(long + 5);
    const ea = extentAlong(A, u.x, u.z), hx = 1.2, hz = 1.6, hy = 0.15, gap = 1.3;
    const ax = A.x + u.x * (ea + gap + hz), az = A.z + u.z * (ea + gap + hz), bx = ax + u.x * long, bz = az + u.z * long;
    const sB = sOf(bx, bz), t0 = A.y + A.hy + 0.15, t1 = Math.max(t0 - 1.4, Math.min(t0 + 3.2, course.way(sB + 3) + 0.3));
    if (!inside(bx, bz, 1.6) || !overWater(bx, bz, 1.6, t1 - 1) || !overWater(ax, az, 1.6, t0 - 1)) return null;
    const c = collider({ shape: 'box', hx, hz, hy, x: ax, y: t0 - hy, z: az, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'ferry', kind: 'mover', dynamic: true, ax, ay: t0 - hy, az, bx, by: t1 - hy, bz, period: long * 0.98, phase: rnd() * TAU, bob: FLY.has(zi) ? 0.05 : 0, tint: Math.floor(rnd() * 8), v: rnd() });
    c.bnd = bound(c); c.bnd.y0 = FLY.has(zi) ? Math.min(t0, t1) - 1.6 : Math.min(footAt(ax, az), footAt(bx, bz)); c.bnd.y1 = Math.max(t0, t1) + 2.8;
    if (conflicts([c])) return null;
    const st = snap();
    commit([c], 'ferry', { x: bx, z: bz, top: t1, shape: 'box', hx, hz, r: hz, yaw: c.yaw });
    prevLoose = true;
    feat.ferries.push({ id: c.id, zone: zi, ax, ay: t0, az, bx, by: t1, bz, ux: u.x, uz: u.z, fly: FLY.has(zi) });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: t1 + 0.1, fixedGap: 1.4 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ up and down: a bucket, a lift, balloons, a rocket
  function elevPiece(zi, H) {
    const A = lastCol(), u = aimAhead(9), ea = extentAlong(A, u.x, u.z), h = 1.25, hy = 0.18, gap = 1.3, t0 = A.y + A.hy + 0.1;
    const x = A.x + u.x * (ea + gap + h), z = A.z + u.z * (ea + gap + h);
    if (!inside(x, z, 1.4)) return null;
    const c = collider({ shape: 'box', hx: h, hz: h, hy, x, y: t0 - hy, z, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'elev', kind: 'elevator', dynamic: true, ax: x, ay: t0 - hy, az: z, bx: x, by: t0 - hy + H, bz: z, period: rr(8.5, 10), phase: rnd() * TAU, tint: Math.floor(rnd() * 8), v: rnd() });
    c.bnd = bound(c); c.bnd.y0 = footAt(x, z); c.bnd.y1 += 2; c.bnd.r += 1.2;
    if (conflicts([c])) return null;
    const st = snap();
    commit([c], 'elev', { x, z, top: t0 + H, shape: 'box', hx: h, hz: h, r: h, yaw: c.yaw });
    prevLoose = true;
    feat.elevs.push({ id: c.id, x, z, y0: t0, y1: t0 + H, h, zone: zi, ux: u.x, uz: u.z });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: t0 + H + 0.05, fixedGap: 1.45 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ air that carries you up: a whirl of leaves, of letters, of stars
  function liftPiece(zi, H) {
    const dir = aimAhead(8), e0 = extentAlong(cur, dir.x, dir.z), R = 1.4, gap = 1.3;
    const ex = cur.x + dir.x * (e0 + gap + R), ez = cur.z + dir.z * (e0 + gap + R), eTop = cur.top + rr(-0.2, 0.2), landTop = eTop + H, fr = R + 0.15;
    if (!inside(ex, ez, 1.6) || !overWater(ex, ez, R, eTop - 0.6)) return null;
    const pad = collider({ shape: 'cyl', r: R, hy: 0.2, x: ex, y: eTop - 0.2, z: ez, zone: zi, kind: 'lift', type: 'lift', fr, fy1: landTop + 0.85, foot: footAt(ex, ez) });
    if (conflicts([pad])) return null;
    const st = snap();
    commit([pad], 'lift', cursorOf(pad));
    fields.push({ x: ex, z: ez, fr, fy0: eTop, fy1: landTop + 0.85, id: pad.id, zone: zi });
    const r = 1.9, d = fr + 0.6 + r, lx = ex + dir.x * d, lz = ez + dir.z * d;
    const land = collider({ shape: 'cyl', r, hy: 0.15, x: lx, y: landTop - 0.15, z: lz, zone: zi, type: 'launch', foot: footAt(lx, lz), tint: 3, v: rnd() });
    if (!inside(lx, lz, r - 0.6) || conflicts([land])) { restore(st); return null; }
    commit([land], 'launch', cursorOf(land));
    feat.lifts.push({ id: pad.id, x: ex, z: ez, y0: eTop, y1: landTop, r: fr, zone: zi });
    return land;
  }

  // ------------------------------------------------------------ something throws you on: a ruler over the edge, a whale's spout, a big BOOM
  function throwPiece(zi) {
    const dir = aimAhead(16), e0 = extentAlong(cur, dir.x, dir.z), hx = 1.15, hz = 1.35, gap = 1.35;
    const x = cur.x + dir.x * (e0 + gap + hz), z = cur.z + dir.z * (e0 + gap + hz), top = Math.max(course.W(sOf(x, z)) + 0.55, Math.min(cur.top + 0.4, 1e9));
    if (Math.abs(top - cur.top) > 1.3 || !inside(x, z, 1.8) || !overWater(x, z, 1.2, top)) return null;
    const G = PHYS.GRAVITY * gravAt(sOf(x, z)), light = G < PHYS.GRAVITY * 0.6, D = light ? rr(17, 20) : rr(12, 14.5), tx = x + dir.x * D, tz = z + dir.z * D, sB = sOf(tx, tz), F = light ? 2.1 : 1.25;
    if (gravAt(sB) !== gravAt(sOf(x, z))) return null;
    const ty = Math.max(top - 1.2, Math.min(top + 2.2, Math.max(course.W(sB) + 0.9, course.way(sB))));
    const pad = collider({ shape: 'box', hx, hz, hy: 0.2, x, y: top - 0.2, z, yaw: Math.atan2(dir.x, dir.z), zone: zi, kind: 'boost', type: 'throw', tgx: tx, tgy: ty, tgz: tz, flight: F, pattern: PAT.BOOST, foot: footAt(x, z) });
    if (conflicts([pad])) return null;
    const land = collider({ shape: 'cyl', r: 2.2, hy: 0.2, x: tx + dir.x * 0.4, y: ty - 0.2, z: tz + dir.z * 0.4, zone: zi, type: 'launch', foot: footAt(tx, tz), tint: 1, v: rnd() });
    if (!inside(land.x, land.z, 1.8) || !overWater(land.x, land.z, 2, ty) || conflicts([land])) return null;
    const pts = [], g = G, vy = (ty - top) / F + 0.5 * g * F;
    for (let k = 0; k <= 60; k++) { const t = (F * k) / 60; pts.push({ x: x + (tx - x) * k / 60, y: top + vy * t - 0.5 * g * t * t, z: z + (tz - z) * k / 60 }); }
    if (airBlocked(pts.slice(8, -5), new Set([...curIds]))) return null;
    commit([pad], 'throw', cursorOf(pad));
    commit([land], 'launch', cursorOf(land));
    reserve(pts);
    feat.throws.push({ id: pad.id, x, z, y: top, ux: dir.x, uz: dir.z, zone: zi });
    return land;
  }

  // ------------------------------------------------------------ a row of springs, each a leap higher or further
  function springsPiece(zi, n) {
    const type = SPRING[zi], st = snap();
    try {
      const u = aimAhead(8 + n * 5);
      for (let k = 0; k < n; k++) {
        const s = sOf(cur.x, cur.z), F = course.W(s + 4), top = Math.max(F + T[type].at[0], Math.min(F + 11, k ? cur.top + rr(0.1, 0.5) : cur.top + rr(0, 0.6)));
        if (top - cur.top > 1.0 && !k) return null;
        const b = build(type, u, zoneOpts(zi, { wantTop: top, fixedGap: k ? rr(1.7, 2.1) : 1.5, forward: true }));
        if (!b || conflicts(b.parts)) { restore(st); return null; }
        commit(b.parts, type, b.cursor, null, null, k ? { spring: true } : null);
      }
      const c = place('launch', (k) => { const a = Math.atan2(u.z, u.x) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.12; return { x: Math.cos(a), z: Math.sin(a) }; }, zoneOpts(zi, { wantTop: cur.top + rr(2.0, 2.45), fixedGap: 1.1 }));
      return c[0];
    } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ steps that wind up round a tower, and a long glide down from its top
  function towerPiece(zi, H, lim) {
    const A = lastCol(), u = aimAhead(12), ea = extentAlong(A, u.x, u.z), R = 3.2, hr = 1.0, ht = 1.2, rho = R + hr + 0.05, st = snap();
    const reach = ea + 1.5 + hr + rho, cx = A.x + u.x * reach, cz = A.z + u.z * reach, sT = sOf(cx, cz);
    if (!inside(cx, cz, rho + 0.6) || !overWater(cx, cz, rho + 1, A.y + A.hy)) return null;
    const a0 = Math.atan2(-u.z, -u.x), sg = rnd() < 0.5 ? 1 : -1, dA = 2 * Math.asin(3.7 / (2 * rho)), rise = 0.82, base = A.y + A.hy + 0.35, n = Math.ceil(H / rise), top = base + rise * n, y0 = footAt(cx, cz);
    const body = collider({ shape: 'cyl', r: R, hy: (top - y0) / 2, x: cx, y: (top + y0) / 2, z: cz, zone: zi, type: 'gallery', tower: true });
    const parts = [];
    for (let k = 0; k < n; k++) {
      const a = a0 + sg * k * dA, x = cx + Math.cos(a) * rho, z = cz + Math.sin(a) * rho, t = base + rise * k;
      parts.push(collider({ shape: 'box', hx: hr, hz: ht, hy: 0.14, x, y: t - 0.14, z, yaw: Math.atan2(-Math.sin(a), Math.cos(a)), zone: zi, type: 'winder', tw: feat.towers.length, seg: k }));
    }
    for (const p of parts) { p.bnd = bound(p); p.bnd.y1 = p.y + p.hy + HEADROOM; }
    if (conflicts([body]) || conflicts(parts)) return null;
    for (const p of parts) commit([p], 'winder', { ...cursorOf(p) });
    body.bnd = { ...bound(body) };
    commit([body], 'gallery', cursorOf(body));
    feat.towers.push({ id: body.id, x: cx, z: cz, r: R, y0, top, zone: zi, steps: parts.map((p) => p.id), s: sT });
    // (the cable: straight on along the way; the last stair must not stand in it)
    const want = Math.min(62, Math.max(34, lim - sT - 8));
    for (const len of [want, want - 6, want - 12, want - 18]) {
      if (len < 30) break;
      const q = course.toWorld(sT + len, 0), dx = q.x - cx, dz = q.z - cz, l = Math.hypot(dx, dz), v = { x: dx / l, z: dz / l };
      const down = top - Math.max(course.W(sT + len) + 1.2, course.way(sT + len));
      if (zipPiece(zi, l - R, Math.min(down, l * 0.3), 1.2, v)) return true;
    }
    restore(st);
    return null;
  }

  // ------------------------------------------------------------ a wheel that lifts you
  function wheelPiece(zi, { R = 2.9, n = 6, turn = 14, hx = 0.85, hz = 0.6 } = {}) {
    const A = lastCol(), u = aimAhead(9), ea = extentAlong(A, u.x, u.z), hy = 0.1, st = snap();
    const x = A.x + u.x * (ea + 1.25 + hz), z = A.z + u.z * (ea + 1.25 + hz), bottom = A.y + A.hy + 0.05, ay = bottom - hy + R;
    if (!inside(x, z, R + 0.9) || bottom < course.W(sOf(x, z)) + 1.0 || !overWater(x, z, 2, bottom)) return null;
    const nx = -u.z, nz = u.x, omega = TAU / turn, yaw = Math.atan2(u.x, u.z), parts = [];
    for (let k = 0; k < n; k++) {
      const ph = -Math.PI / 2 + (k * TAU) / n;
      parts.push(collider({ shape: 'box', hx, hy, hz, x: x + Math.cos(ph) * R * nx, y: ay + Math.sin(ph) * R, z: z + Math.cos(ph) * R * nz, yaw, kind: 'wheel', type: 'wheel', dynamic: true, zone: zi, ax: x, ay, az: z, wr: R, wnx: nx, wnz: nz, omega, phase: ph }));
    }
    for (const p of parts) p.bnd = { x, z, r: R + 0.9, y0: ay - R - 0.4, y1: ay + R + HEADROOM + 0.2 };
    if (R > 3) parts.forEach((p, k) => { const q = ((k + 0.5) / n * 2 - 1) * (R + hx); Object.assign(p.bnd, { x: x + nx * q, z: z + nz * q, r: Math.max(hz + 0.5, (R + hx) / n + 0.5) }); });
    // (a large one is a slab, not a drum: what stands before it is only in its way near its plane)
    const inWay = (c) => { const dx = c.bnd.x - x, dz = c.bnd.z - z; return R < 3 ? Math.hypot(dx, dz) < c.bnd.r + R + 1.4 : Math.abs(dx * u.x + dz * u.z) < c.bnd.r + hz + 0.8 && Math.abs(dx * nx + dz * nz) < c.bnd.r + R + hx + 0.7; };
    const seen = new Set(); for (const p of parts) for (const c of around(p.bnd)) seen.add(c);
    for (const p of parts) { for (const c of seen) if (!curIds.has(c.id) && inWay(c) && c.bnd.y1 > p.bnd.y0 && c.bnd.y0 < p.bnd.y1) return null; if (R < 3 && hitsAir(p.bnd)) return null; break; }
    commit(parts, 'wheel', { x, z, top: ay + R + hy, shape: 'box', hx, hz, r: hz, yaw }, parts[0], parts[0]);
    prevLoose = true;
    feat.wheels.push({ x, y: ay, z, R, hx, hz, zone: zi, ux: u.x, uz: u.z, ids: parts.map((p) => p.id), s: sOf(x, z), side: rnd() < 0.5 ? 1 : -1 });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: ay + R + hy + 0.1, fixedGap: 1.3 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ a line of things that go by all day: they come up at one end and go under at the other
  function linePiece(zi, len, rise = 0) {
    const A = lastCol(), u = aimAhead(len + 4), ea = extentAlong(A, u.x, u.z), r = 1.15, t = A.y + A.hy + 0.05, gap = 1.2;
    const N = Math.round(len / 3.7), dip = 1.7, x0 = A.x + u.x * (ea + gap + r - 1.6), z0 = A.z + u.z * (ea + gap + r - 1.6), L = len + 3.2, x1 = x0 + u.x * L, z1 = z0 + u.z * L;
    if (!inside(x1, z1, 2) || !overWater(x1, z1, 1.6, t - 2.4) || !overWater(x0, z0, 1.6, t - 2.4)) return null;
    const parts = [];
    for (let k = 0; k < N; k++) {
      const c = collider({ shape: 'cyl', r, hy: 0.12, x: x0, y: t - 0.12, z: z0, zone: zi, type: 'plate', kind: 'stair', dynamic: true, ax: x0, ay: t - 0.12, az: z0, bx: x1, by: t + rise - 0.12, bz: z1, period: L / 1.9, phase: k / N, dip, flat: 0, uA: 1.6 / L + 0.01, uB: 1 - 1.6 / L - 0.01, tint: k % 8, v: rnd() });
      c.bnd = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: L / 2 + r, y0: footAt((x0 + x1) / 2, (z0 + z1) / 2), y1: t + rise + HEADROOM };
      parts.push(c);
    }
    if (conflicts([parts[0]])) return null;
    const st = snap(), ex = x1 - u.x * 1.6, ez = z1 - u.z * 1.6;
    commit(parts, 'plate', { x: ex, z: ez, top: t + rise * 0.94, shape: 'cyl', r, hx: r, hz: r, yaw: 0 }, parts[0], parts[0]);
    prevLoose = true;
    feat.lines.push({ ids: parts.map((p) => p.id), x0, z0, x1, z1, top: t, rise, L, ux: u.x, uz: u.z, zone: zi, r });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: t + rise * 0.94 + 0.1, fixedGap: 0.75 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ a page that turns: it lies on this side for a while, goes over, lies on that side, comes back
  const pageAt = (o) => {
    const hx = o.big ? 1.7 : 1.3, hz = 1.3, hy = 0.15, { x, y, z, u, R, a0, zone } = o, ax = x - u.x * R * Math.cos(a0), az = z - u.z * R * Math.cos(a0), ay = y + R * Math.sin(a0);
    return collider({ shape: 'box', hx, hz, hy, x: ax, y: ay, z: az, yaw: Math.atan2(u.x, u.z), zone, type: 'page', kind: 'page', dynamic: true, big: !!o.big, ax: x, ay: y, az: z, wr: R, wnx: u.x, wnz: u.z, a0, rest: TURN ? TURN.REST : 0.17, period: o.period, phase: rnd() * 9, tint: Math.floor(rnd() * 8), v: rnd() });
  };
  const pageEnd = (c) => { const q = c.wr * Math.cos(c.a0); return { x: c.ax + c.wnx * q, z: c.az + c.wnz * q, top: c.ay + c.wr * Math.sin(c.a0) + c.hy, shape: 'box', hx: c.hx, hz: c.hz, r: c.hz, yaw: c.yaw }; };
  function pagePiece(zi) {
    const A = lastCol(), R = 7.6, a0 = 0.36, post = def.arms, u = aimAhead(2 * R + 6), ea = extentAlong(A, u.x, u.z), hz = 1.3, t0 = A.y + A.hy + 0.1, D = ea + 1.3 + hz + R * Math.cos(a0);
    const x = A.x + u.x * D, z = A.z + u.z * D, y = t0 - 0.15 - R * Math.sin(a0);
    if (!inside(x, z, 5) || !inside(x + u.x * R, z + u.z * R, 2) || y < footAt(x, z) + 0.6 || y < footAt(x + u.x * R, z + u.z * R) + 0.6) return null;
    const c = pageAt({ x, y, z, u, R, a0, zone: zi, period: 10 });
    c.bnd = bound(c);
    if (conflicts([c])) return null;
    const st = snap();
    commit([c], 'page', pageEnd(c));
    prevLoose = true;
    feat.turns.push({ id: c.id, x, y, z, R, a0, ux: u.x, uz: u.z, zone: zi, w: 3.2 });
    if (post) solidPost(x, z, 0.55, y - 0.1, zi, 'pivot');      // (what the arm turns on)
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: t0 + 0.1, fixedGap: 1.35 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }
  // the great one at the end of a chapter: it hangs in the binding, and over it lies the next
  function turnPiece(s0, zi) {
    const f = course.frame(s0), u = { x: f.tx, z: f.tz }, y = course.W(s0 + 1) + 0.3, R = TURN.R, back = R * Math.cos(TURN.A0) + 1.3, top = y + R * Math.sin(TURN.A0) + 0.15;
    const at = (d) => ({ x: f.x - u.x * d, z: f.z - u.z * d }), q = at(back + 1.35 + 2.1);      // the deck one steps on from
    steer = { s: s0 - back - 18, d: 0 };
    flowTo(s0 - back - 22, { still: true, noFlag: true });
    for (let k = 0; k < 16; k++) {
      const dx = q.x - cur.x, dz = q.z - cur.z, D = Math.hypot(dx, dz), v = { x: dx / D, z: dz / D }, gap = D - extentAlong(cur, v.x, v.z) - 2.1, dy = top - 0.1 - cur.top;
      if (gap < 0.5) throw new Error('stuck: the page that turns');
      if (gap < 2.1 - 0.4 * Math.max(0, dy) && Math.abs(dy) < 1.05) break;
      if (k === 15) throw new Error('stuck: the page that turns');
      const far = gap > 6.2, r = far ? 1.3 : Math.max(1.05, Math.min(1.3, gap * 0.23)), g = far ? 1.6 : Math.max(0.75, Math.min(1.9, (gap - 2 * r) / 2));
      const want = Math.max(cur.top - 1.3, Math.min(cur.top + 0.92, top - 0.1 + rr(-0.15, 0.15))), up = want - footAt(cur.x + v.x * 3.5, cur.z + v.z * 3.5);
      place(PLAIN[zi].find((t) => T[t].c && t !== lastTypes[0] && fits(t, up)) || 'launch', () => v, zoneOpts(zi, { wantTop: want, fixedGap: g, r, free: true }));
    }
    steer = null;
    const deck = collider({ shape: 'cyl', r: 2.1, hy: 0.175, x: q.x, y: top - 0.1 - 0.175, z: q.z, zone: zi, type: 'checkpoint', foot: footAt(q.x, q.z), tint: 1, v: 0.5 });
    if (conflicts([deck])) throw new Error('stuck: the page that turns');
    commit([deck], 'checkpoint', cursorOf(deck));
    markCheckpoint(deck); while (cpNextS <= s0 - 4) cpNextS += J.CP_EVERY;
    const c = pageAt({ x: f.x, y, z: f.z, u, R, a0: TURN.A0, zone: zi, big: true, period: 12.4 });
    c.bnd = bound(c);
    if (conflicts([c])) throw new Error('stuck: the page that turns');
    commit([c], 'page', pageEnd(c));
    prevLoose = true;
    feat.turns.push({ id: c.id, x: f.x, y, z: f.z, R, a0: TURN.A0, ux: u.x, uz: u.z, zone: zi, w: TURN.W, big: true, next: zi + 1 });
    place('launch', () => u, zoneOpts(zi + 1, { free: true, wantTop: top + 0.1, fixedGap: 1.35 }));
    return true;
  }

  // ------------------------------------------------------------ a row of steps that belong together
  function chainPiece(zi, { type, n, wind, wave }) {
    const st = snap(), sg = rnd() < 0.5 ? -1 : 1, id = feat.chains.length, ids = [], light = gravAt(sOf(cur.x, cur.z)) < 0.53, turns = n > 11 ? 7.5 : 6.2;
    for (let k = 0; k < n; k++) {
      const pr = course.project(cur.x, cur.z), f = course.frame(pr.s + 3), a = Math.atan2(f.tz, f.tx) + sg * wind * Math.cos((TAU * k) / turns) - pr.d * 0.05, dir = { x: Math.cos(a), z: Math.sin(a) };
      const F = course.W(pr.s + 4), up = wave * Math.sin((TAU * (k + 0.5)) / (turns * 0.8)) + 0.3 * (course.way(pr.s + 5) - cur.top), want = Math.max(F + T[type].at[0], Math.min(F + T[type].at[1], cur.top + Math.max(-1.1, Math.min(light ? 1.5 : 0.82, up))));
      if (Math.abs(want - cur.top) > (light ? 1.7 : 1.25)) { restore(st); return null; }
      const b = build(type, dir, zoneOpts(zi, { wantTop: want, fixedGap: light ? 2.7 : 1.5, forward: true }));
      if (!b || conflicts(b.parts)) { restore(st); return null; }
      Object.assign(b.parts[0], { seg: k, segN: n, chain: id });
      commit(b.parts, type, b.cursor);
      ids.push(b.parts[0].id);
    }
    feat.chains.push({ ids, type, zone: zi });
    try { place('launch', flowDir(), zoneOpts(zi, { forward: true, plain: true })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ a long deck to run along, with things in the way
  function runPiece(zi, n) {
    const A = lastCol(), hx = 2.0, half = 3.7, gap = 1.6, u = aimAhead(n * (4 * half + gap) * 0.6), yaw = Math.atan2(u.x, u.z), parts = [], seq = [];
    let e = extentAlong(A, u.x, u.z) + 1.35, top = A.y + A.hy;
    for (let k = 0; k < n; k++) {
      const v = k ? aimAhead2(parts[parts.length - 1], 12) : u, y2 = Math.atan2(v.x, v.z), P = parts.length ? { x: seq.end.x, z: seq.end.z } : { x: A.x + u.x * e, z: A.z + u.z * e };
      top = Math.max(top - 0.5, Math.min(top + 0.6, course.way(sOf(P.x, P.z) + 8)));
      const mk = (d, o) => collider({ shape: 'box', x: P.x + v.x * d, z: P.z + v.z * d, yaw: y2, zone: zi, tint: Math.floor(rnd() * 8), v: rnd(), ...o });
      const a = mk(half, { hx, hz: half, hy: 0.25, y: top - 0.25, type: 'run', run: 0 }), b = mk(3 * half, { hx, hz: half, hy: 0.25, y: top - 0.25, type: 'run', run: 1 });
      a.foot = b.foot = footAt(b.x, b.z);
      const hh = rr(0.62, 0.88), box = rnd() < 0.5, hz = rr(0.42, 0.55), h = collider({ shape: 'box', hx: rr(1.2, 1.5), hz, hy: hh / 2, x: P.x + v.x * 2 * half, z: P.z + v.z * 2 * half, y: top + hh / 2, yaw: y2, zone: zi, type: 'hurdle', v: rnd(), tint: Math.floor(rnd() * 8), box });
      parts.push(a, h, b);
      seq.end = { x: P.x + v.x * (4 * half + gap), z: P.z + v.z * (4 * half + gap) };
      if (!inside(b.x, b.z, half) || !overWater(b.x, b.z, 2, top - 0.8) || !overWater(a.x, a.z, 2, top - 0.8)) return null;
    }
    for (const p of parts) p.bnd = bound(p);
    if (conflicts(parts)) return null;
    parts.forEach((p, i) => commit([p], p.type, cursorOf(p), null, null, i % 3 ? { walk: true } : null));
    feat.runs.push({ ids: parts.map((p) => p.id), zone: zi });
    return true;
  }
  const aimAhead2 = (c, ahead) => { const pr = course.project(c.x, c.z), q = course.toWorld(pr.s + ahead, pr.d * 0.5), dx = q.x - c.x, dz = q.z - c.z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l }; };

  // ------------------------------------------------------------ a folded strip that opens out as you come, and is a bridge then
  function foldPiece(zi) {
    const A = lastCol(), u = aimAhead(18), ea = extentAlong(A, u.x, u.z), H = 11.5, hx = 1.45, th = 0.12, top = A.y + A.hy + 0.1, g = 1.2;
    const x0 = A.x + u.x * (ea + g), z0 = A.z + u.z * (ea + g), cx = x0 + u.x * H / 2, cz = z0 + u.z * H / 2;
    if (top - 2 * th < footAt(cx, cz) + 1.6 || !inside(x0 + u.x * H, z0 + u.z * H, 1.8)) return null;
    const c = collider({ shape: 'box', hx, hz: H / 2, hy: th, x: cx, y: top - th, z: cz, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'fold', kind: 'topple', dynamic: true, tx: x0, tz: z0, tfall: 0.9, tint: Math.floor(rnd() * 8), v: rnd() });
    c.bnd = bound(c); c.bnd.y0 = footAt(cx, cz); c.bnd.y1 = top + 4;
    if (conflicts([c])) return null;
    const st = snap();
    commit([c], 'fold', cursorOf(c));
    feat.topples.push({ id: c.id, x0, z0, y: top - 2 * th, H, ux: u.x, uz: u.z, zone: zi });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: Math.max(top - 1, Math.min(top + 0.6, course.way(sOf(cx, cz) + 9))), fixedGap: 1.4 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  /** something solid that carries nothing: a pole, a pylon, a rail (drawn by the world) */
  const solidPost = (x, z, r, top, zi, type, y0 = footAt(x, z)) => { const c = collider({ shape: 'cyl', r, hy: (top - y0) / 2, x, y: (top + y0) / 2, z, kind: 'furn', type, noGrab: true, noStand: true, render: false, pattern: PAT.NONE, zone: zi }); c.bnd = { x, z, r, y0, y1: top }; return add(c); };

  // ------------------------------------------------------------ a great swing: a boat that hangs between two pylons
  function shipPiece(zi, { R = 8.6, a0 = 0.68 } = {}) {
    const A = lastCol(), hx = 1.35, hz = 1.7, hy = 0.18, C0 = R * Math.cos(a0), u = aimAhead(2 * C0 + 7), ea = extentAlong(A, u.x, u.z), t0 = A.y + A.hy + 0.08, D = ea + 1.25 + hz + C0;
    const x = A.x + u.x * D, z = A.z + u.z * D, y = t0 - hy + R * Math.sin(a0), nx = -u.z, nz = u.x, w = hx + 1.35;
    if (!inside(x, z, w + 1) || !inside(x + u.x * C0, z + u.z * C0, 2.4) || y - R - 1.1 < footAt(x, z) + 0.4) return null;
    const c = collider({ shape: 'box', hx, hz, hy, x: x - u.x * C0, y: t0 - hy, z: z - u.z * C0, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'ship', kind: 'page', under: true, dynamic: true, ax: x, ay: y, az: z, wr: R, wnx: u.x, wnz: u.z, a0, rest: 0.06, period: 9.4, phase: rnd() * 9, tint: Math.floor(rnd() * 8), v: rnd() });
    c.bnd = bound(c); c.bnd.r = C0 + hz + 0.4; c.bnd.y1 = y + 1.6;
    if (conflicts([c])) return null;
    const st = snap(), q = c.bnd;
    commit([c], 'ship', { x: x + u.x * C0, z: z + u.z * C0, top: t0, shape: 'box', hx, hz, r: hz, yaw: c.yaw });
    prevLoose = true;
    for (const s of [-1, 1]) solidPost(x + nx * s * w, z + nz * s * w, 0.3, y + 0.5, zi, 'pylon');
    attach(c, [-1, 1].map((s) => ({ x: s * (hx - 0.06), z: 0, r: 0.07, y0: hy, y1: 2.6 }))); c.bnd = q;
    feat.turns.push({ id: c.id, x, y, z, R, a0, ux: u.x, uz: u.z, zone: zi, under: true, w });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: t0 + 0.05, fixedGap: 1.3 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ a great disc that turns, with figures on it to go round
  function discPiece(zi, { r = 4.3, figures = 6, h = 1.5 } = {}) {
    const A = lastCol(), u = aimAhead(12), ea = extentAlong(A, u.x, u.z), hy = 0.24, top = Math.max(footAt(A.x, A.z) + 0.8, A.y + A.hy + rr(-0.1, 0.25)), D = ea + 1.35 + r, x = A.x + u.x * D, z = A.z + u.z * D;
    if (!inside(x, z, r + 0.4) || top - (A.y + A.hy) > 0.6) return null;
    const c = collider({ shape: 'cyl', r, hy, x, y: top - hy, z, zone: zi, type: 'disc', kind: 'spin', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.28, 0.36), foot: footAt(x, z), tint: Math.floor(rnd() * 8), v: rnd() });
    if (conflicts([c])) return null;
    const st = snap(), q = c.bnd;
    commit([c], 'disc', cursorOf(c));
    prevLoose = true;
    attach(c, [{ x: 0, z: 0, r: 0.75, y0: hy, y1: 3.4 }, ...Array.from({ length: figures }, (_, k) => { const a = (k / figures) * TAU; return { x: Math.cos(a) * r * 0.72, z: Math.sin(a) * r * 0.72, r: 0.3, y0: hy, y1: hy + h }; })]); c.bnd = q;
    feat.discs.push({ id: c.id, x, y: top, z, r, figures, zone: zi });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: top + 0.1, fixedGap: 1.35 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ cars on a track that goes round: over the hills to the next deck, and back beside it
  function trackPiece(zi, { len = 44, H = 5, cars = 3, wave = 2.4, vGo = 6.6, vBack = 11 } = {}) {
    const A = lastCol(), pa = course.project(A.x, A.z), sg = pa.d > 0 ? -1 : 1, hx = 1.15, hz = 1.5, hy = 0.16, UP = 1.0 - hy, LANE = 7, EXT = 3.2;
    const rA = A.shape === 'cyl' ? A.r : A.hx, a = pa.s + 0.4, b = a + len, d1 = pa.d + sg * (rA + 1.15 + hx), d2 = d1 + sg * LANE, t0 = A.y + A.hy + 0.05;
    const no = (why) => { if (opts.verbose > 1) console.log('    track:', why, 'at', a.toFixed(0), 'd', pa.d.toFixed(1)); return null; };
    if (Math.abs(d2) + 1.6 > course.halfW(a) - 2 || Math.abs(d2) + 1.6 > course.halfW(b) - 2) return no('too far out');
    const F = (s) => course.W(s), t1 = Math.max(F(b) + 1.6, Math.min(t0 + 3.4, course.way(b + 5))), pts = [], y0 = t0 - 1, y1 = t1 - 1, dip = Math.max(0, Math.min(y0, y1) - Math.max(F(a), F(b)) - 1.0);
    // (the hills as high as they can be without being too steep)
    const hump = (k) => Math.sin(Math.PI * k) ** 2 * (0.7 + 0.3 * Math.cos(TAU * 2 * k)); let top = H;
    const hill = (k) => top * hump(k), steepest = () => { let m = 0; for (let k = 0; k < 1; k += 0.02) m = Math.max(m, Math.abs((y1 - y0) * (smoothK(k + 0.02) - smoothK(k)) + hill(k + 0.02) - hill(k)) / (0.02 * len)); return m; };
    while (top > 1 && steepest() > 0.42) top *= 0.93;
    // (the line of it: along, to the side, how high)
    for (let s = a; s <= b; s += 0.5) { const k = (s - a) / len, e = smoothK(k), q = Math.sin(Math.PI * k); pts.push([s, d1 + sg * -wave * Math.sin(TAU * k) * q * q, y0 + (y1 - y0) * e + hill(k)]); }
    const turn = (s0, d0, dir, y) => { for (let k = 0.5; k < EXT; k += 0.5) pts.push([s0 + dir * k, d0, y]); const m = (d1 + d2) / 2, r = LANE / 2, e = d0 === d1 ? -sg : sg; for (let k = 0; k <= 16; k++) { const w = (k / 16) * Math.PI; pts.push([s0 + dir * (EXT + Math.sin(w) * r), m + e * Math.cos(w) * r, y]); } for (let k = EXT - 0.5; k > 0; k -= 0.5) pts.push([s0 + dir * k, 2 * m - d0, y]); };
    turn(b, d1, 1, y1);
    for (let s = b; s >= a; s -= 0.5) { const k = (b - s) / len, q = Math.sin(Math.PI * k); pts.push([s, d2, y1 + (y0 - y1) * smoothK(k) - dip * q * q * 0.8]); }
    turn(a, d2, -1, y0);
    // (in the world, at even distances)
    const W = pts.map(([s, d, y]) => { const q = course.toWorld(s, d); return [q.x, y, q.z]; }), acc = [0];
    for (let i = 1; i <= W.length; i++) { const p = W[i - 1], q = W[i % W.length]; acc.push(acc[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])); }
    const L = acc[W.length], n = Math.round(L / 0.25), ds = L / n, P = new Float32Array(n * 3); let j = 0;
    for (let i = 0; i < n; i++) { const w = i * ds; while (acc[j + 1] < w) j++; const f = (w - acc[j]) / (acc[j + 1] - acc[j] || 1), p = W[j], q = W[(j + 1) % W.length]; for (let m = 0; m < 3; m++) P[i * 3 + m] = p[m] + (q[m] - p[m]) * f; }
    for (let r = 0; r < 6; r++) { const Q = P.slice(); for (let i = 0; i < n; i++) P[i * 3 + 1] = (Q[((i + n - 2) % n) * 3 + 1] + 2 * Q[i * 3 + 1] + Q[((i + 2) % n) * 3 + 1]) / 4; }
    const nGo = Math.round(len / 0.5) + 1, R = { P, n, ds, L, up: UP, sA: 0, sB: Math.round(acc[nGo - 1] / ds) * ds, wait: 2.8, zone: zi };
    R.go = (R.sB - R.sA) / vGo; R.back = (L - R.sB) / vBack;
    for (let i = 0; i < n; i++) { const q = ((i + 4) % n) * 3; if (Math.abs(P[q + 1] - P[i * 3 + 1]) > 0.5 * 4 * ds) return no('too steep'); if (P[i * 3 + 1] < footAt(P[i * 3], P[i * 3 + 2]) + 0.7) return no('too low'); }
    const B = { x: 0, z: 0, y0: 1e9, y1: -1e9 }; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]); B.y0 = Math.min(B.y0, P[i * 3 + 1]); B.y1 = Math.max(B.y1, P[i * 3 + 1] + UP); }
    Object.assign(R, B, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 });
    // what of it is solid: the rails, and a pillar every few metres
    const rails = [], step = Math.round(1.5 / ds), foot = [];
    for (let i = 0; i < n; i += step) {
      const p = i * 3, q = ((i + step) % n) * 3, x = (P[p] + P[q]) / 2, z = (P[p + 2] + P[q + 2]) / 2, y = (P[p + 1] + P[q + 1]) / 2, fl = footAt(x, z);
      const c = collider({ shape: 'box', hx: 0.5, hz: 0.8, hy: 0.09, x, y: y - 0.05, z, yaw: Math.atan2(P[q] - P[p], P[q + 2] - P[p + 2]), kind: 'furn', type: 'rail', noGrab: true, noStand: true, render: false, pattern: PAT.NONE, zone: zi });
      c.bnd = { x, z, r: 1.42, y0: fl, y1: y + UP + hy + HEADROOM + 0.2 }; rails.push(c);
      if ((i / step) % 4 === 2 && y - fl > 0.8) foot.push([x, z, y - 0.14, fl]);
    }
    if (conflicts(rails)) return no('in the way');
    const st = snap(), at = (s) => { const i = Math.round(s / ds) % n * 3; return { x: P[i], y: P[i + 1] + UP, z: P[i + 2] }; }, S = at(R.sA), E = at(R.sB), period = 2 * R.wait + R.go + R.back, own = [];
    for (let k = 0; k < cars; k++) { const c = collider({ shape: 'box', hx, hz, hy, x: S.x, y: S.y, z: S.z, yaw: Math.atan2(pa.tx || 0, pa.tz || 0), zone: zi, type: 'car', kind: 'ride', dynamic: true, track: R, period, phase: k / cars, tint: k + zi, v: rnd(), ax: S.x, ay: S.y, az: S.z, bx: E.x, by: E.y, bz: E.z }); c.bnd = { x: S.x, z: S.z, r: 1.42, y0: footAt(S.x, S.z), y1: t0 + HEADROOM }; own.push(c); }
    const pb = course.toWorld(b, d1 - sg * (hx + 1.15 + 2.0)), deck = collider({ shape: 'cyl', r: 2.0, hy: 0.15, x: pb.x, y: t1 - 0.1, z: pb.z, zone: zi, type: 'launch', foot: footAt(pb.x, pb.z), tint: 2, v: rnd() });
    commit(own, 'car', { x: E.x, z: E.z, top: t1, shape: 'box', hx, hz, r: hx, yaw: 0 }, own[0], own[0]);
    if (conflicts([deck])) { restore(st); return no('no room for the deck'); }
    const railIds = rails.map((c) => add(c).id); for (const [x, z, y, fl] of foot) solidPost(x, z, 0.13, y, zi, 'pillar', fl);
    if (conflicts([deck].map((c) => { delete c.bnd; return c; }))) { restore(st); return no('the deck is in the rails'); }
    commit([deck], 'launch', cursorOf(deck));
    feat.tracks.push({ ids: own.map((c) => c.id), rails: railIds, foot, R, zone: zi, hx, hz, s0: a, s1: b, A: S, B: E, side: -sg });
    try { steer = { s: b + 18, d: pb.d === undefined ? course.project(pb.x, pb.z).d : pb.d }; flowTo(b + 15, { still: true, noFlag: true }); steer = null; return true; } catch (e) { steer = null; if (!/stuck/.test(e.message)) throw e; restore(st); return no('no way on: ' + e.message.slice(0, 60)); }
  }

  // ------------------------------------------------------------ a great wheel up, and a long glide down from beside its top
  function bigwheelPiece(zi, { lim, ...o }) {
    const st = snap(); if (!wheelPiece(zi, o)) return null;
    const w = feat.wheels[feat.wheels.length - 1], A = lastCol(), top = A.y + A.hy, sT = sOf(A.x, A.z), nx = -w.uz, nz = w.ux;
    // (it hangs on its far side, so that nothing is in the way where one steps on: the stand is there as well)
    for (const s of [-1, 1]) for (const k of [0.34, 0.67, 1]) { const y0 = footAt(w.x, w.z), h = w.y - y0, off = w.hz + 0.85, q = w.R * 0.62 * k; w.legs = { off, w: w.R * 0.62 }; solidPost(w.x + w.ux * off + nx * s * q, w.z + w.uz * off + nz * s * q, 0.26, y0 + h * (1.34 - k), zi, 'pylon', y0 + h * Math.max(0, 1 - k - 0.02)); }
    const want = Math.min(66, Math.max(36, lim - sT - 8));
    for (const len of [want, want - 6, want - 12, want - 18, 34]) {
      if (len < 30) break;
      const q = course.toWorld(sT + len, 0), dx = q.x - A.x, dz = q.z - A.z, l = Math.hypot(dx, dz), v = { x: dx / l, z: dz / l }, down = top - Math.max(course.W(sT + len) + 1.2, course.way(sT + len));
      if (zipPiece(zi, l - 2, Math.min(down, l * 0.34), 1.2, v)) return true;
    }
    restore(st); return null;
  }

  const pieces = { track: trackPiece, ship: shipPiece, disc: discPiece, bigwheel: bigwheelPiece, solid: solidPost, swing: swingPiece, zip: zipPiece, bridge: bridgePiece, ferry: ferryPiece, elev: elevPiece, lift: liftPiece, throw: throwPiece, springs: springsPiece, tower: towerPiece, wheel: wheelPiece, line: linePiece, run: runPiece, fold: foldPiece, page: pagePiece, chain: chainPiece };

  // ------------------------------------------------------------ lay it all out
  const doPiece = (pc) => {
    const zi = pc.zone;
    if (pc.k === 'turn') {
      flowTo(pc.s - 46, { still: true });
      const st = snap();
      for (let k = 0; ; k++) try { return turnPiece(pc.s, zi); } catch (e) { if (!/stuck/.test(e.message) || k > 90) throw e; steer = null; restore(st); }
    }
    if (sOf(cur.x, cur.z) > pc.s + 34) return true;    // (the last one ran long: no room for this one)
    steer = { s: pc.s, d: 0 };
    flowTo(pc.s - 13);
    flowTo(pc.s - 4, { still: true });
    steer = null;
    for (let k = 0; k < 9; k++) {
      const st = snap();
      // (no room for it here: a bridge instead)
      if (k === 6) { if (opts.verbose) console.log('  no room for', pc.k, 'at', pc.s); pc = { ...pc, k: 'bridge', len: 13 }; }
      let ok = null;
      try {
        const W = course.W(sOf(cur.x, cur.z) + 4);
        if (pc.k === 'swing') { launchDeck(zi); ok = swingPiece(pc.n, zi); }
        else if (pc.k === 'zip') {
          const A = launchDeck(zi, { wantTop: Math.max(cur.top - 0.4, Math.min(cur.top + 0.9, Math.max(cur.top + 0.4, W + pc.drop + 1.8))) });
          const l2 = pc.len - k * 2, sB = sOf(A.x, A.z) + l2 + 2, top = A.y + A.hy;
          ok = zipPiece(zi, l2, Math.max(0.9, Math.min(pc.drop, top - course.W(sB) - 1.4)));
        } else if (pc.k === 'bridge') { launchDeck(zi); ok = bridgePiece(zi, pc.len); }
        else if (pc.k === 'ferry') { launchDeck(zi); ok = ferryPiece(zi, pc.long); }
        else if (pc.k === 'elev') { launchDeck(zi); ok = elevPiece(zi, pc.H); }
        else if (pc.k === 'lift') ok = liftPiece(zi, pc.H);
        else if (pc.k === 'throw') { launchDeck(zi); ok = throwPiece(zi); }
        else if (pc.k === 'springs') { launchDeck(zi); ok = springsPiece(zi, pc.n); }
        else if (pc.k === 'tower') { launchDeck(zi); ok = towerPiece(zi, pc.H, pc.lim); }
        else if (pc.k === 'wheel') { launchDeck(zi); ok = wheelPiece(zi); }
        else if (pc.k === 'line') { launchDeck(zi); ok = linePiece(zi, pc.len, pc.rise); }
        else if (pc.k === 'run') { launchDeck(zi); ok = runPiece(zi, pc.n); }
        else if (pc.k === 'fold') { launchDeck(zi); ok = foldPiece(zi); }
        else if (pc.k === 'page') { launchDeck(zi); ok = pagePiece(zi); }
        else if (pc.k === 'chain') { launchDeck(zi); ok = chainPiece(zi, pc); }
        else if (pc.k === 'gate') { // (over the border to the next place: far down, or far up)
          launchDeck(zi); const A = lastCol(), top = A.y + A.hy, sA = sOf(A.x, A.z), l2 = pc.len - (k % 5) * 3, sB = sA + l2 + 4;
          ok = zipPiece(zi, l2, top - Math.max(course.W(sB) + 1.2, course.way(sB)), pc.sag || 0); if (!ok && k > 4) throw new Error(`${name}: no way over the gate at ${pc.s}`);
        } else if (pc.k === 'balloon') { launchDeck(zi); ok = zipPiece(zi, pc.len - k * 2, -pc.up, 0); }
        else if (pc.k === 'ship') { launchDeck(zi, { wantTop: Math.max(cur.top - 0.4, Math.min(cur.top + 0.9, W + 5.2)) }); ok = shipPiece(zi, pc); }
        else if (pc.k === 'disc') { launchDeck(zi); ok = discPiece(zi, pc); }
        else if (pc.k === 'bigwheel') { launchDeck(zi); ok = bigwheelPiece(zi, pc); }
        else if (pc.k === 'track') { steer = { s: sOf(cur.x, cur.z) + 12, d: (k % 2 ? -1 : 1) * 5 }; flowTo(sOf(cur.x, cur.z) + 14, { still: true }); steer = null; launchDeck(zi); ok = trackPiece(zi, pc); }
      } catch (e) { if (!/stuck/.test(e.message)) throw e; }
      if (ok) return true;
      restore(st);
      flowTo(sOf(cur.x, cur.z) + 3, { still: true, noFlag: true });
    }
    problems.push(`${pc.k} at s=${pc.s} could not be laid`);
    return false;
  };
  for (const pc of planPieces(def)) {
    if (pc.k !== 'turn') flowTo(pc.s - 32);
    const s0 = sOf(cur.x, cur.z), r = doPiece(pc);
    if (opts.verbose > 1) console.log(pc.k, pc.zone, pc.s, r, 'from', s0.toFixed(0), 'to', sOf(cur.x, cur.z).toFixed(0));
  }

  // ------------------------------------------------------------ how it ends: the map's own
  const finishGoal = (top, dir, gap = 1.3) => {
    const goal = place('goal', () => dir, zoneOpts(LAST, { wantTop: top, free: true, fixedGap: gap }))[0];
    goal.cp = checkpoints.length;
    checkpoints.push({ id: goal.id, x: goal.x, y: goal.y + goal.hy, z: goal.z, zone: LAST, nx: 0, nz: 0, goal: true });
    return goal;
  };
  def.finish({ course, rr, rnd, feat, cols, path, checkpoints, LAST, place, commit, conflicts, flowTo, snap, restore, zoneOpts, sOf, footAt, markCheckpoint, launchDeck, aimAhead, pieces, finishGoal, add, bound,
    get cur() { return cur; }, steer(q) { steer = q; } });

  // ------------------------------------------------------------ afterwards
  // (two piles alike side by side, where nothing else had the height: the second is another thing)
  for (let i = 1; i + 1 < path.length; i++) {
    const was = path[i].type, zi = cols[path[i].entry].zone, c = cols[path[i].entry];
    if (was !== path[i - 1].type || !PLAIN[zi].includes(was) || c.shape !== 'box' || c.chain !== undefined || c.kind !== 'static') continue;
    const type = PLAIN[zi].find((q) => q !== was && q !== path[i + 1].type && T[q].b && T[q].t);
    if (type) { const top = c.y + c.hy; path[i].type = c.type = type; c.hy = T[type].t / 2; c.y = top - c.hy; }
  }
  const goal = cols[checkpoints[checkpoints.length - 1].id];
  for (let i = 0; i + 1 < path.length; i++) {
    const c = cols[path[i].entry];
    if (c.cp >= 0) { const n = cols[path[i + 1].entry]; checkpoints[c.cp].nx = n.kind === 'mover' || n.kind === 'stair' ? n.ax : n.x; checkpoints[c.cp].nz = n.kind === 'mover' || n.kind === 'stair' ? n.az : n.z; }
  }
  // the distance along the route at every step
  const at = (c, end) => (c.kind === 'mover' || c.kind === 'elevator' || c.kind === 'stair' ? { x: end ? c.bx : c.ax, y: (end ? c.by : c.ay) + c.hy, z: end ? c.bz : c.az } : c.kind === 'wheel' ? { x: c.ax, y: c.ay + (end ? c.wr : -c.wr), z: c.az } : c.kind === 'page' ? { x: c.ax + (end ? 1 : -1) * c.wnx * c.wr * Math.cos(c.a0), y: c.ay + c.wr * Math.sin(c.a0) + c.hy, z: c.az + (end ? 1 : -1) * c.wnz * c.wr * Math.cos(c.a0) } : c.kind === 'lift' && end ? { x: c.x, y: c.fy1, z: c.z } : { x: c.x, y: c.y + c.hy, z: c.z });
  const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const R = new Float32Array(path.length);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    R[i] = R[i - 1] + dist3(at(cols[a.entry]), at(cols[a.exit], true)) + dist3(at(cols[a.exit], true), at(cols[b.entry]));
  }
  const stepOf = new Map();
  path.forEach((e, i) => { for (const id of e.ids) stepOf.set(id, i); e.R = R[i]; });
  for (const cp of checkpoints) cp.dist = R[stepOf.get(cp.id)];
  const cpMap = thinCheckpoints(cols, checkpoints, J.CP_KEEP);
  const PT = (c) => (c.kind === 'mover' ? [c.ax, c.az] : c.kind === 'stair' ? [(c.ax + c.bx) / 2, (c.az + c.bz) / 2] : [c.x, c.z]);
  for (const c of cols) {
    if (c.kind === 'ground') continue;
    const [x, z] = PT(c);
    c.s = sOf(x, z); c.zone = zoneAt(c.s + (c.kind === 'checkpoint' ? 3 : 0));
  }
  checkpoints.forEach((cp) => { cp.zone = cols[cp.id].zone; });

  // ------------------------------------------------------------ the lost letters: off to the side and in the air
  const alts = [];
  {
    const ir = mulberry32(seed ^ 0x1d01), inAir = [], side = [];
    for (const f of [...ropes.filter((r, i) => i % 3 === 1), ...zips.filter((z, i) => i % 2 === 0)]) {
      if (inAir.length >= 6) break;
      if (f.L !== undefined && f.y !== undefined) inAir.push({ x: f.x + f.ux * 1.2, y: f.y - f.L * 0.98 + 0.4, z: f.z + f.uz * 1.2, air: true, s: f.s });
      else inAir.push({ x: f.ax + (f.bx - f.ax) * 0.55, y: cableY(f, 0.55) - J.ZIP.HANG + 0.9, z: f.az + (f.bz - f.az) * 0.55, air: true, s: f.s0 });
    }
    const want = J.IDOLS - inAir.length, clearOf = (s) => !side.some((o) => Math.abs(o.s - s) < 25);
    for (let k = 0; side.length < want && k < want * 4; k++) {
      const sT = 40 + ((k % want) + 0.5 + (k >= want ? ir() - 0.5 : 0)) * (S_END - 140) / want;
      const cand = [];
      for (let i = 1; i + 1 < path.length; i++) {
        const c = cols[path[i].exit];
        if (!STATIC.has(c.type) || c.kind === 'checkpoint' || c.tower || c.chain !== undefined || ['landing', 'launch', 'run', 'hurdle', 'letter'].includes(c.type)) continue;
        if (Math.abs(c.s - sT) < 45 && clearOf(c.s)) cand.push(i);
      }
      let done = false;
      for (let q = 0; q < cand.length * 2 && !done; q++) {
        const i = cand[Math.floor(ir() * cand.length)], c = cols[path[i].exit], f = course.frame(c.s), pr = course.project(c.x, c.z);
        for (let a = 0; a < 8 && !done; a++) {
          const sg = (pr.d > 0 ? -1 : 1) * (a < 5 ? 1 : -1), ang = Math.atan2(f.tx * sg, -f.tz * sg) + (ir() - 0.5) * 1.1, dx = Math.cos(ang), dz = Math.sin(ang);
          const r = 1.1 + ir() * 0.15, e0 = extentAlong(c, dx, dz) + 1.1 + ir() * 0.4 + r, x = c.x + dx * e0, z = c.z + dz * e0, pp = course.project(x, z), zi = zoneAt(pp.s);
          const F = course.W(pp.s), top = c.y + c.hy + (ir() - 0.3) * 0.7, type = PLAIN[zi].find((t) => T[t].c && fits(t, top - F));
          if (!type || Math.abs(pp.d) + r > 18 || !overWater(x, z, r, top)) continue;
          const K = T[type], hy = K.t ? K.t / 2 : (top - F) / 2;
          const o = collider({ shape: 'cyl', r, hy, y: top - hy, x, z, zone: zi, type, foot: F, tint: Math.floor(ir() * 8), v: ir() });
          o.bnd = bound(o);
          let bad = hitsAir(o.bnd);
          for (const k2 of around(o.bnd)) {
            if (bad) break;
            if (k2.id === c.id) continue;
            const b = k2.bnd;
            if (o.bnd.y0 >= b.y1 || b.y0 >= o.bnd.y1) continue;
            const ddx = o.bnd.x - b.x, ddz = o.bnd.z - b.z, rq = o.bnd.r + b.r + 0.5;
            if (ddx * ddx + ddz * ddz < rq * rq) bad = true;
          }
          if (bad) continue;
          add(o); o.s = pp.s; o.idolSpot = true;
          side.push({ x, y: top + 1.0, z, s: pp.s, plat: o.id });
          alts.push([path[i], { ids: [o.id], type, entry: o.id, exit: o.id }, path[i]]);
          done = true;
        }
      }
    }
    if (side.length < want) problems.push(`only ${side.length} of ${want} letters beside the way`);
    idols.push(...[...inAir, ...side].sort((a, b) => a.s - b.s));
  }

  const tight = def.posts ? standPosts({ cols, ropes, zips, bridges: bridgeList, feat, solidPost, footAt }, def.posts) : [];
  // ------------------------------------------------------------ small things that stand up from the page beside the way (solid, all of them)
  const decor = [];
  {
    const dr = mulberry32(seed ^ 0xdec0);
    const free = (x, z, r, y0, y1) => {
      const b = { x, z, r, y0, y1 };
      if (hitsAir({ ...b, y1: y1 + HEADROOM })) return false;
      for (const c of around({ x, z, r: r + 2 })) { const o = c.bnd; if (o.y1 - HEADROOM + 1.4 < y0 || o.y0 > y1 + 0.4) continue; if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r + 0.9) ** 2) return false; }
      return true;
    };
    for (let s = 16; s < S_END - 60; s += 7.5) {
      const zi = zoneAt(s), hw = course.halfW(s), turn = ZONES.some((q, k) => k && Math.abs(q.s0 - s) < 17);
      if (turn) continue;
      for (const sg of [-1, 1]) {
        if (dr() < 0.3) continue;
        const lim = hw - 4.5, d = sg * (5 + (lim - 5) * dr()), kind = Math.floor(dr() * 6), r = 2.2 + dr() * 1.2, h = 2.6 + dr() * 5.4, p = course.toWorld(s + (dr() - 0.5) * 5, d), F = footAt(p.x, p.z);
        if (Math.abs(d) + r > hw - 2.5 || !free(p.x, p.z, r, F, F + h)) continue;
        const c = collider({ shape: 'cyl', r: r * 0.92, hy: h / 2, x: p.x, y: F + h / 2, z: p.z, kind: 'furn', type: 'decor', noGrab: true, noStand: true, render: false, pattern: PAT.NONE, zone: zi });
        c.bnd = { x: p.x, z: p.z, r, y0: F, y1: F + h };
        add(c); c.s = s;
        decor.push({ id: c.id, x: p.x, y: F, z: p.z, r, h, kind, zone: zi, s, yaw: Math.atan2(p.tx, p.tz) + (dr() - 0.5) * 0.4, v: dr() });
      }
    }
  }

  // the handles are easy to take hold of: whoever comes to the edge of the deck has them
  for (const z of zips) z.wide = 2.2;
  for (const r of ropes) r.wide = 2.2;
  // the pages, and the arms that swing over: they lie on the far side, and come when the hero does
  const pages = cols.filter((c) => c.kind === 'page' && !c.under);
  for (const c of pages) Object.assign(c, { called: true, pe: 1, want: 1, from: 1, stood: 0, off: 9 });
  course.coverPlatforms(cols.filter((c) => c.type !== 'decor'), air);
  const dynamic = cols.filter((c) => c.dynamic), routeLen = R[R.length - 1], topples = dynamic.filter((c) => c.kind === 'topple');
  // the hanging ones: their strings are solid, out at the edges
  for (const c of cols) if (T[c.type] && T[c.type].sup === 'hang') { const w = (c.shape === 'cyl' ? c.r : c.hx) + 0.06; attach(c, [-1, 1].map((k) => ({ x: k * w, z: 0, r: 0.05, y0: -0.1, y1: 4 }))); }
  if (opts.check && !opts.lax) {
    checkpoints.forEach((k, i) => { const c = cols[k.id]; if (!c || c.cp !== i) problems.push(`flag ${i}: on #${k.id}, not its platform`); });
    if (routeLen < def.route[0] || routeLen > def.route[1]) problems.push(`the route is ${routeLen.toFixed(0)} m`);
  }
  return {
    map: def.map, colliders: cols, dynamic, checkpoints, cpMap, cpv: 1, path, alts, goal, summitY: goal.y + goal.hy,
    course, routeLen, stepOf, ropes, zips, monkeys: [], holds: new Holds(ropes, zips), fields, idols, dives: [],
    bridges: bridgeList.map((b) => ({ planks: b.ids, ...b })),
    features: { ...feat, goal: { x: goal.x, y: goal.y + goal.hy, z: goal.z } },
    decor, tight, zones: STEPS, staticTypes: STATIC, problems, backs,
    // how heavy one is at a place (among the planets: about half)
    gravity: (() => { let h = -1; return (x, z) => { const p = course.project(x, z, h); h = p.i; return gravAt(p.s); }; })(),
    // the folded strips open out as the hero comes near
    near: (p, now, others) => { turnPages(pages, p, now, others); for (const c of topples) if (c.crumbleT < 0 && (p.x - c.tx) ** 2 + (p.z - c.tz) ** 2 < 15 * 15 && Math.abs(p.y - c.y) < 9) { c.crumbleT = now; return c; } return null; },
  };
}

// ---------------------------------------------------------------- a page that turns when it is wanted
/** The hero comes near: it swings over to his side and waits. He stands on it: it
    carries him to the other side, and stays there. others: the heroes of the other
    players (plat: what they stand on); where the hero is not, it does the same for them. */
let pagesAt = 0;
function turnPages(pages, p, now, others) {
  const dt = Math.max(0, Math.min(0.1, now - pagesAt)); pagesAt = now;
  for (const c of pages) {
    const near = (o) => Math.abs(o.x - c.ax) < c.wr + 17 && Math.abs(o.z - c.az) < c.wr + 17 && Math.abs(o.y - c.ay) < c.wr + 14 && Math.hypot(o.x - c.ax, o.z - c.az) < c.wr + 17;
    const o = near(p) ? p : others && others.find(near), slow = (0.5 - c.rest) * c.period;
    let took = slow * 0.55;
    if (o) {
      const on = o === p ? p.ground === c : o.plat === c.id;
      if (on) c.off = 0; else c.off += dt;
      if (on || (c.off < 1 && Math.hypot(o.x - c.x, o.z - c.z) < 2.6)) {        // (a hop on it is no leaving it)
        c.stood += dt; took = slow * 0.88;
        if (on && c.pe === c.want && c.stood > 0.3) { c.want = 1 - c.from; c.stood = -1e9; }
      } else { c.stood = 0; c.want = c.from = (o.x - c.ax) * c.wnx + (o.z - c.az) * c.wnz < 0 ? 0 : 1; }
    }
    if (c.pe !== c.want) c.pe = c.pe < c.want ? Math.min(c.want, c.pe + dt / took) : Math.max(c.want, c.pe - dt / took);
  }
}
