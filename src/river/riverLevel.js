// "The river": a second map. The route runs upstream from a lake in the valley
// to the spring above a waterfall: across the lake, over the ford and the
// mill, up the rapids, through a flooded forest, behind the waterfall and up a
// rock pillar beside it. Water counts as a fall, as the empty air does on the
// tower. Built from a fixed seed, like the tower, so every player gets the
// same river and saved runs stay valid.
import { mulberry32 } from '../rng.js';
import { PAT, TAU, PHYS } from '../config.js';
import { collider, extentAlong, boundOf, cursorOf, attach } from '../level.js';

export const BRIDGE_POST = 0.72;   // the posts at the ends of a rope bridge, out from its middle
import { Course, PLAN, RS, smooth } from './course.js';

export const RIVER_SEED = 0x7a11e5;

export const RIVER_ZONES = [
  { id: 0, key: 'v1', s0: 0, color: 0x6fd0ff, gap: [1.45, 2.15], types: [['stone', 5], ['lily', 3], ['post', 2], ['log', 2]] },
  { id: 1, key: 'v2', s0: PLAN.LAKE_END, color: 0x8fe36a, gap: [1.45, 2.2], types: [['stone', 4], ['sinkstone', 3], ['raft', 2], ['post', 2], ['lily', 1]] },
  { id: 2, key: 'v3', s0: PLAN.RAPIDS, color: 0x5fb8e8, gap: [1.45, 2.15], types: [['wet', 5], ['stone', 2], ['sinkstone', 2], ['log', 2]] },
  { id: 3, key: 'v4', s0: PLAN.FOREST, color: 0xb5d86a, gap: [1.45, 2.15], types: [['stump', 4], ['trunk', 3], ['mush', 2], ['lily', 1], ['stone', 1]] },
  { id: 4, key: 'v5', s0: PLAN.POOL, color: 0x9fe8ff, gap: [1.45, 2.15], types: [['wet', 3], ['stone', 3], ['sinkstone', 2], ['lily', 1]] },
];
export function riverZoneAt(s) {
  let z = 0;
  for (let i = 0; i < RIVER_ZONES.length; i++) if (s >= RIVER_ZONES[i].s0 - 0.01) z = i;
  return z;
}

const STATIC_NEXT = { 0: ['stone'], 1: ['stone', 'post'], 2: ['wet', 'stone'], 3: ['stump', 'stone'], 4: ['wet', 'stone'] };
const SPECIAL = new Set(['log', 'raft', 'mush']);
// the flags, and on the long river more between them: one at least every 120 m
const denser = (list, max) => {
  const out = [];
  let prev = 0;
  for (const s of list) {
    const n = Math.ceil((s - prev) / max);
    for (let k = 1; k < n; k++) out.push(prev + ((s - prev) * k) / n);
    out.push(s); prev = s;
  }
  return out;
};
const CP_S = denser([RS(95), PLAN.LAKE_END, RS(255), RS(320), RS(470), RS(555), PLAN.FOREST, RS(695), RS(810), PLAN.POOL], 120);
const HEADROOM = 2.4;
// sink: wobble for `delay` seconds, then go down at `v` m/s; back after `back` s
const SINK = { lily: { delay: 0.45, v: 0.14, back: 4 }, sinkstone: { delay: 0.45, v: 0.5, back: 3.5 } };
// height of the top above the water: [min, max]
const CLEAR = {
  stone: [0.35, 0.85], wet: [0.25, 0.6], sinkstone: [0.42, 0.55], lily: [0.07, 0.07], post: [0.5, 1.1],
  stump: [0.4, 1.3], log: [0.24, 0.24], raft: [0.32, 0.32], trunk: [0.45, 1.0], mush: [0.75, 1.3],
  checkpoint: [0.45, 0.7], goal: [0.6, 0.8], slab: [0.35, 0.7], deck: [0.4, 0.6],
};
const MIN_CLEAR = { lily: 0.05, log: 0.2, raft: 0.28 };
const FLAT = new Set(['lily', 'log', 'raft']);
// what may stand high above the water (a broken trunk, a deck on stilts)
const TALL_OK = new Set(['checkpoint', 'goal', 'deck', 'slab', 'stump']);
// how far a step may go down: from high up (after a mushroom's bounce, or on
// the way down from the tree house) in bigger steps, so few tall ones are needed
const HIGH = 2.2;
const dropFrom = (aboveWater) => (aboveWater > HIGH ? 2.4 : 1.2);

function bound(c) {
  if (c.kind === 'wheel') {
    return { x: c.ax, z: c.az, r: c.wr + Math.hypot(c.hx, c.hz), y0: c.ay - c.wr - c.hy, y1: c.ay + c.wr + c.hy + HEADROOM };
  }
  const b = boundOf(c);
  if (c.kind === 'sway') b.r += c.swayA + 0.05;
  if (c.kind === 'sink') b.y0 -= 2;
  return b;
}

// The game uses one fixed layout (RIVER_SEED, checked by test/reach.mjs).
// Should a change ever make that seed fail to build, fall back to the next
// seeds instead of leaving the map unplayable.
export function generateRiver(seed = RIVER_SEED) {
  let err;
  for (let k = 0; k < 8; k++) {
    try { return buildRiver((seed + k * 0x9e37) >>> 0); } catch (e) { err = err || e; }
  }
  throw err;
}

function buildRiver(seed) {
  const rnd = mulberry32(seed);
  const rr = (a, b) => a + (b - a) * rnd();
  const course = new Course();
  const P = PLAN;
  const cols = [], checkpoints = [], path = [], trees = [];
  const add = (c) => { c.id = cols.length; c.bnd = bound(c); cols.push(c); return c; };
  const sOf = (x, z) => course.project(x, z).s;
  const zoneAt = (s) => riverZoneAt(s);

  add(collider({ shape: 'box', hx: 2000, hy: 0.5, hz: 2000, x: 0, y: -80, z: 0, kind: 'ground', pattern: PAT.NONE, render: false }));

  // ------------------------------------------------------------ the start: a pier on the lake shore
  const f0 = course.frame(0);
  const yaw0 = Math.atan2(f0.tx, f0.tz);
  const pierTop = 0.9;
  const pierBack = course.toWorld(-6.5, 0);
  add(collider({ shape: 'box', hx: 1.1, hy: 1.2, hz: 4.2, x: pierBack.x, y: pierTop - 1.2, z: pierBack.z, yaw: yaw0, kind: 'static', type: 'pier', zone: 0 }));
  const sp = course.toWorld(0, 0);
  const start = add(collider({
    shape: 'box', hx: 2.6, hy: 1.2, hz: 2.3, x: sp.x, y: pierTop - 1.2, z: sp.z, yaw: yaw0,
    kind: 'checkpoint', type: 'checkpoint', cp: 0, zone: 0, pattern: PAT.CHECK, dock: true,
  }));
  start.r = 2.3;
  checkpoints.push({ id: start.id, x: start.x, y: pierTop, z: start.z, zone: 0, nx: 0, nz: 0 });
  path.push({ ids: [start.id], type: 'checkpoint', entry: start.id, exit: start.id });

  let cur = cursorOf(start);
  let curIds = new Set([start.id]);
  let prevSpecial = false, afterBounce = false, count = 0, cpNext = 0;
  const ignore = new Set();   // tree trunks / the pillar the current spiral clings to

  // A climb that must not be skipped (the big tree): while `guard` is set, no
  // new platform may be within one jump of it, a double jump and a drop
  // included (from a low shelf of the tree straight onto the route after it).
  let guard = null;
  const H1 = PHYS.JUMP_V ** 2 / (2 * PHYS.GRAVITY), H2 = PHYS.AIR_JUMP_V ** 2 / (2 * PHYS.GRAVITY);
  const jumpReach = (drop) => {
    if (drop < -(H1 + H2)) return -Infinity;
    const T = (PHYS.JUMP_V + PHYS.AIR_JUMP_V) / PHYS.GRAVITY + Math.sqrt(2 * (H1 + H2 + drop) / (PHYS.GRAVITY * PHYS.FALL_G));
    return PHYS.RUN * PHYS.AIR_RUN * T + PHYS.RADIUS;
  };
  const skipsGuard = (p) => {
    const ends = p.kind === 'mover' ? [[p.ax, p.az], [p.bx, p.bz]] : [[p.x, p.z]];
    const pt = p.y + p.hy;
    for (const g of guard) {
      const reach = jumpReach(g.y + g.hy - pt) + 0.6;
      if (reach < 0) continue;
      for (const [x, z] of ends) {
        const dx = x - g.x, dz = z - g.z, D = Math.hypot(dx, dz) || 1e-6;
        if (D - extentAlong(g, dx / D, dz / D) - extentAlong(p, -dx / D, -dz / D) < reach) return true;
      }
    }
    return false;
  };
  const conflicts = (parts) => {
    for (const p of parts) {
      const b = bound(p);
      for (const c of cols) {
        if (c.kind === 'ground' || curIds.has(c.id) || ignore.has(c.id)) continue;
        const o = c.bnd;
        if (b.y0 >= o.y1 || o.y0 >= b.y1) continue;
        const dx = b.x - o.x, dz = b.z - o.z, rq = b.r + o.r + 0.5;
        if (dx * dx + dz * dz < rq * rq) return true;
      }
      if (guard && skipsGuard(p)) return true;
    }
    return false;
  };
  const commit = (parts, type, cursor, entry, exit) => {
    for (const p of parts) { add(p); if (!p.type) p.type = type; }
    const ids = parts.map((p) => p.id);
    path.push({ ids, type, entry: entry !== undefined ? entry.id : ids[0], exit: exit !== undefined ? exit.id : ids[0] });
    prevSpecial = SPECIAL.has(type);
    afterBounce = type === 'mush';
    cur = cursor;
    curIds = new Set(ids);
    if (++count > 3000) throw new Error('river too long');
    return parts;
  };
  const markCheckpoint = (c) => {
    c.kind = 'checkpoint'; c.pattern = PAT.CHECK; c.cp = checkpoints.length;
    checkpoints.push({ id: c.id, x: c.x, y: c.y + c.hy, z: c.z, zone: c.zone, nx: 0, nz: 0 });
  };

  // ------------------------------------------------------------ one platform
  // dir: unit direction from the cursor; o: { zone, gap0, gap1, wantTop, free, fixedGap, rc }
  function build(type, dir, o) {
    const zi = o.zone;
    // Nothing floats in the air: a log, a raft, a lily pad, a fallen trunk or a
    // loose stone lies on the water, and no smooth column of rock stands metres
    // out of it. Where the route is still high above the water, the next step is
    // a broken trunk or a deck on stilts.
    if (o.wantTop === undefined && !TALL_OK.has(type)) {
      const sC = sOf(cur.x, cur.z);
      const low = afterBounce ? Infinity : cur.top - dropFrom(cur.top - course.Wd(sC)) - course.Wd(sC + 2);
      if (low > 1.7) type = rnd() < 0.55 ? 'stump' : 'deck';
      else if (low > CLEAR[type][1] + 0.3) type = low > 1.0 ? 'stump' : STATIC_NEXT[zi][0];
    }
    const e0 = extentAlong(cur, dir.x, dir.z);
    const yaw = Math.atan2(dir.x, dir.z);
    let shape = 'cyl', r = 1, hx = 1, hz = 1, ext;
    switch (type) {
      case 'stone': r = o.tutorial ? rr(1.6, 2.0) : rr(1.25, 1.65); break;
      case 'wet': r = rr(1.3, 1.6); break;
      case 'sinkstone': r = rr(1.15, 1.35); break;
      case 'lily': r = rr(1.4, 1.75); break;
      case 'post': r = rr(0.72, 0.88); break;
      case 'stump': r = rr(1.0, 1.25); break;
      case 'mush': r = rr(0.95, 1.1); break;
      case 'checkpoint': r = 2.4; break;
      case 'goal': r = 5; break;
      case 'deck': r = 2.0; break;
      case 'log': shape = 'box'; hx = 0.42; hz = rr(1.9, 2.6); break;
      case 'raft': shape = 'box'; hx = 1.3; hz = 1.45; break;
      case 'trunk': shape = 'box'; hx = 0.42; hz = rr(2.4, 3.8); break;
      case 'slab': shape = 'box'; hx = rr(1.2, 1.6); hz = rr(1.2, 1.6); break;
      default: throw new Error('river type ' + type);
    }
    if (o.r && shape === 'cyl' && type !== 'checkpoint' && type !== 'goal') r = o.r;
    ext = shape === 'cyl' ? r : hz;
    const sCur = sOf(cur.x, cur.z);
    const fr = course.frame(sCur);
    const along = dir.x * fr.tx + dir.z * fr.tz;
    const sEst = sCur + (e0 + 1.4 + ext) * along;
    // height: so much above the water, rising early when a cascade is ahead
    const cl = CLEAR[type];
    let top;
    const riseMax = 1.0, dropMax = dropFrom(cur.top - course.Wd(sCur));
    if (o.wantTop !== undefined) top = o.wantTop;
    else if (afterBounce) top = cur.top + rr(3.8, 4.5);
    else {
      const W1 = course.Wd(sEst);
      let want = W1 + cl[0] + rnd() * (cl[1] - cl[0]);
      if (!FLAT.has(type)) want = Math.max(want, course.maxW(sEst - 1, sEst + 7) + 0.3 + (type === 'post' || type === 'stump' ? 0.2 : 0));
      if (o.lift) want = Math.max(want, course.Wd(sEst) + o.lift);
      top = Math.max(cur.top - dropMax, Math.min(cur.top + (type === 'mush' ? 0.5 : riseMax), want));
    }
    const rise = top - cur.top;
    if (o.tutorial) { /* keep it gentle */ }
    let g0 = o.gap0, g1 = o.gap1;
    if (o.tutorial) { g0 = 1.1; g1 = 1.7; }
    if (type === 'checkpoint' || type === 'goal') g1 = Math.min(g1, 1.85);
    let gmax;
    if (afterBounce) { g0 = 0.8; gmax = 1.8; }
    else if (rise >= 0) gmax = Math.min(g1, 2.5 - 0.55 * rise);
    else gmax = Math.min(g1 + 0.3, 2.5 - 0.25 * rise, 2.7);
    if (type === 'post' || type === 'stump') gmax -= 0.2;
    if (type === 'log' || type === 'trunk') gmax -= 0.1;
    if (cur.slip) gmax -= 0.45;
    if (cur.small) gmax -= 0.15;
    const gap = o.fixedGap !== undefined ? o.fixedGap : rr(Math.max(0.6, Math.min(g0, gmax)), Math.max(0.6, gmax));
    const dd = e0 + gap + ext;
    const ax = cur.x + dir.x * dd, az = cur.z + dir.z * dd;
    const pa = course.project(ax, az);
    // inside the river, away from the banks
    const side = shape === 'cyl' ? r : Math.hypot(hx, hz);
    if (!o.free && Math.abs(pa.d) + side > course.halfW(pa.s) - 0.6) return null;
    if (pa.s < -2) return null;
    if (o.forward && pa.s < sCur + 0.4) return null;
    const Wa = course.Wd(pa.s);
    const minC = MIN_CLEAR[type] !== undefined ? MIN_CLEAR[type] : 0.25;
    if (top < Wa + minC - 0.02) return null;
    const bed = Math.min(Wa, top) - 1.6;
    const tall = (t) => ({ hy: (t - bed) / 2, y: (t + bed) / 2 });
    const parts = [];
    let cursor;
    const base = { zone: zi, yaw: shape === 'box' ? yaw : 0 };
    switch (type) {
      case 'stone': case 'wet': case 'post': case 'stump': case 'checkpoint': case 'goal': case 'slab': {
        const v = tall(top);
        const c = collider({ ...base, shape, r, hx, hz, hy: v.hy, x: ax, y: v.y, z: az, slip: type === 'wet' });
        if (type === 'checkpoint') { c.kind = 'checkpoint'; c.pattern = PAT.CHECK; }
        if (type === 'goal') { c.kind = 'goal'; c.pattern = PAT.GOAL; }
        if (type === 'post' || type === 'stump') c.small = true;
        parts.push(c); cursor = cursorOf(c); cursor.slip = c.slip; cursor.small = c.small;
        break;
      }
      case 'deck': {
        const c = collider({ ...base, shape, r, hy: 0.25, x: ax, y: top - 0.25, z: az });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'sinkstone': case 'lily': {
        const k = SINK[type];
        const hy = type === 'lily' ? 0.04 : (top - bed) / 2;
        const c = collider({
          ...base, shape, r, hy, x: ax, y: top - hy, z: az, kind: 'sink', dynamic: true, pattern: PAT.CRUMBLE,
          sinkDelay: k.delay, sinkV: k.v, sinkBack: k.back, wl: Wa,
        });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'mush': {
        const c = collider({ ...base, shape, r, hy: 0.2, x: ax, y: top - 0.2, z: az, kind: 'bounce', pattern: PAT.BOUNCE, stalk: top - 0.35 - bed, wl: Wa });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'trunk': {
        const c = collider({ ...base, shape, hx, hz, hy: 0.42, x: ax, y: top - 0.42, z: az, wl: Wa });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'log': case 'raft': {
        if (along < 0.82) return null;
        const L = type === 'log' ? rr(3.5, 5.5) : rr(6, 9);
        const bx = ax + dir.x * L, bz = az + dir.z * L;
        const pb = course.project(bx, bz);
        if (Math.abs(pb.d) + side > course.halfW(pb.s) - 0.6) return null;
        const Wb = course.Wd(pb.s);
        if (Math.abs(Wb - Wa) > 0.12 || course.maxW(pa.s - 2, pb.s + 2) - Wa > 0.15) return null;
        const t = Wa + CLEAR[type][0];
        if (t - cur.top > riseMax || t - cur.top < -dropMax) return null;
        const hy = type === 'log' ? 0.3 : 0.25, y = t - hy;
        const period = type === 'log' ? (zi === 2 ? rr(6, 7.5) : rr(8, 10)) : rr(10, 13);
        const c = collider({
          ...base, shape, hx, hz, hy, x: ax, y, z: az, kind: 'mover', dynamic: true,
          ax, ay: y, az, bx, by: y, bz, period, phase: rnd() * TAU, bob: type === 'log' ? 0.035 : 0.02, wl: Wa,
        });
        parts.push(c);
        cursor = { x: bx, z: bz, top: t, shape: 'box', hx, hz, r: hz, yaw };
        break;
      }
    }
    return { parts, cursor, type };
  }

  // try a type a few times in directions around dirFn's choice
  function place(type, dirFn, o) {
    for (let attempt = 0; attempt < 18; attempt++) {
      let t = type;
      if (attempt >= 11 && !['checkpoint', 'goal', 'deck', 'slab'].includes(t)) t = STATIC_NEXT[o.zone][0];
      const dir = dirFn(attempt);
      const cand = build(t, dir, o);
      if (cand && !conflicts(cand.parts)) return commit(cand.parts, cand.type, cand.cursor);
    }
    const ps = course.project(cur.x, cur.z);
    throw new Error(`river generation got stuck at s=${ps.s.toFixed(1)} d=${ps.d.toFixed(1)} top=${cur.top.toFixed(2)} W=${course.Wd(ps.s).toFixed(2)} ahead=${course.maxW(ps.s, ps.s + 8).toFixed(2)} hw=${course.halfW(ps.s).toFixed(1)} (${type})`);
  }

  // ------------------------------------------------------------ the route along the river
  // the path snakes from side to side of the water
  const phi = rnd() * TAU;
  let steer = null;
  const weave = (s) => {
    const hw = course.halfW(s);
    const A = Math.max(0, Math.min(hw - 3.5, s < RS(180) ? 17 : 13)) * 0.75;
    const lambda = s < RS(180) ? 95 : 58;
    let d = A * Math.sin(TAU * s / lambda + phi);
    if (steer) d += (steer.d - d) * smooth(steer.s - 34, steer.s - 6, s);
    return d;
  };
  const flowDir = (ahead = 4.5) => (attempt) => {
    const pr = course.project(cur.x, cur.z);
    const aim = course.toWorld(pr.s + ahead, weave(pr.s + ahead));
    let a = Math.atan2(aim.z - cur.z, aim.x - cur.x) + (rnd() - 0.5) * 0.55;
    if (attempt) a += (attempt % 2 ? 1 : -1) * Math.min(5, Math.ceil(attempt / 2)) * 0.28;
    return { x: Math.cos(a), z: Math.sin(a) };
  };
  const towardDir = (tx, tz, spread = 0.25) => (attempt) => {
    let a = Math.atan2(tz - cur.z, tx - cur.x);
    if (attempt) a += (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * spread;
    return { x: Math.cos(a), z: Math.sin(a) };
  };
  const zoneOpts = (zi, extra = {}) => ({ zone: zi, gap0: RIVER_ZONES[zi].gap[0], gap1: RIVER_ZONES[zi].gap[1], ...extra });
  const pick = (list) => {
    let total = 0;
    for (const [, w] of list) total += w;
    let t = rnd() * total;
    for (const [n, w] of list) { t -= w; if (t <= 0) return n; }
    return list[list.length - 1][0];
  };
  let steps = 0, backtracks = 0;
  const snap = () => ({ cur, curIds, prevSpecial, afterBounce, ncols: cols.length, ncp: checkpoints.length, npath: path.length, cpNext, steps });
  const restore = (st) => {
    cols.length = st.ncols; checkpoints.length = st.ncp; path.length = st.npath;
    cur = st.cur; curIds = st.curIds; prevSpecial = st.prevSpecial; afterBounce = st.afterBounce; cpNext = st.cpNext; steps = st.steps;
  };
  function flowTo(sEnd, opt = {}) {
    const stack = [];
    for (;;) {
      try { flowStep(sEnd, opt, stack); } catch (e) {
        // stuck in a corner: take back a few steps and try another way
        if (!/stuck/.test(e.message) || stack.length < 2 || ++backtracks > 400) throw e;
        const back = Math.min(stack.length, 1 + Math.floor(rnd() * 3));
        const st = stack[stack.length - back];
        stack.length -= back;
        restore(st);
        continue;
      }
      if (sOf(cur.x, cur.z) >= sEnd) return;
    }
  }
  function flowStep(sEnd, opt, stack) {
    {
      const s = sOf(cur.x, cur.z);
      if (s >= sEnd) return;
      stack.push(snap());
      const zi = zoneAt(s);
      if (cpNext < CP_S.length && s >= CP_S[cpNext] - 0.01) {
        const zc = zoneAt(s + 3);
        const parts = place('checkpoint', flowDir(), zoneOpts(zc));
        markCheckpoint(parts[0]);
        while (cpNext < CP_S.length && CP_S[cpNext] <= s + 3) cpNext++;
        return;
      }
      const tutorial = steps < 6;
      let type;
      if (tutorial) type = 'stone';
      else if (prevSpecial) { const l = STATIC_NEXT[zi]; type = l[Math.floor(rnd() * l.length)]; }
      else type = pick(opt.types || RIVER_ZONES[zi].types);
      if (opt.noMove && (type === 'log' || type === 'raft' || type === 'mush')) type = STATIC_NEXT[zi][0];
      const lift = opt.lift && s >= opt.lift.s ? opt.lift.h : 0;
      if (lift && FLAT.has(type)) type = STATIC_NEXT[zi][0];
      place(type, flowDir(), zoneOpts(zi, { tutorial, lift, forward: true }));
      steps++;
    }
  }
  // step towards a point until a platform of radius ext there is within one jump
  function approach(tx, tz, ext, zi, maxGap = 1.9, opt = {}) {
    for (let k = 0; k < 40; k++) {
      const dx = tx - cur.x, dz = tz - cur.z, D = Math.hypot(dx, dz);
      const e0 = extentAlong(cur, dx / D, dz / D);
      const gap = D - e0 - ext;
      if (gap <= maxGap) return gap;
      // a stepping stone in between, with about the same jump on both sides
      let r = Math.min(1.3, Math.max(0.55, gap * 0.22)), g = (gap - 2 * r) / 2;
      if (g < 0.55) { r = (gap - 1.1) / 2; g = 0.55; }
      if (r < 0.45) return gap;
      g = Math.min(g, 1.7);
      const type = opt.types ? pick(opt.types) : STATIC_NEXT[zi][0];
      const lift = opt.lift ? opt.lift : 0;
      place(type, towardDir(tx, tz), zoneOpts(zi, { fixedGap: g, r, lift }));
    }
    throw new Error('approach failed');
  }

  // ------------------------------------------------------------ zone 1 + 2: lake and ford
  flowTo(P.WEIR - 34);
  // ------------------------------------------------------------ the mill: a water wheel lifts you over the weir
  const DW = -(course.halfW(P.WEIR) - 4.8);
  steer = { s: P.WEIR, d: DW };
  flowTo(P.WEIR - 14, { noMove: true });
  const wheelS = P.WEIR - 0.95;
  const wf = course.frame(wheelS);
  const wc = course.toWorld(wheelS, DW);
  approach(wc.x, wc.z, 0.85, 1, 1.4);
  steer = null;
  {
    const R = 3.0, hy = 0.1, hx = 0.85, hz = 0.6, nSteps = 6;
    const wLow = course.Wd(wheelS);
    const bottomTop = Math.max(wLow + 0.4, cur.top - 0.25);
    const ay = bottomTop - hy + R;
    const nx = -wf.tz, nz = wf.tx;
    const yaw = Math.atan2(wf.tx, wf.tz);
    const omega = TAU / 14;
    const parts = [];
    for (let k = 0; k < nSteps; k++) {
      const ph = -Math.PI / 2 + k * TAU / nSteps;
      parts.push(collider({
        shape: 'box', hx, hy, hz, x: wc.x + Math.cos(ph) * R * nx, y: ay + Math.sin(ph) * R, z: wc.z + Math.cos(ph) * R * nz, yaw,
        kind: 'wheel', type: 'wheel', dynamic: true, zone: 1, ax: wc.x, ay, az: wc.z, wr: R, wnx: nx, wnz: nz, omega, phase: ph,
      }));
    }
    // nothing of the approach may stand in the wheel's path
    for (let k = path.length - 1; k >= Math.max(0, path.length - 4); k--) {
      const c = cols[path[k].exit];
      const ds = Math.abs((c.x - wc.x) * wf.tx + (c.z - wc.z) * wf.tz);
      if (ds - c.br < hz + 0.15 && Math.abs((c.x - wc.x) * nx + (c.z - wc.z) * nz) < R + hx + c.br) throw new Error('wheel blocked');
    }
    commit(parts, 'wheel', { x: wc.x, z: wc.z, top: ay + R + hy, shape: 'box', hx, hz, r: hz, yaw }, parts[0], parts[0]);
    // the mill dock above the weir: a flag
    const cp = place('checkpoint', () => ({ x: wf.tx, z: wf.tz }), zoneOpts(2, { wantTop: course.Wd(P.WEIR + 3) + 0.5, fixedGap: 1.3, free: true }));
    markCheckpoint(cp[0]);
    cpNext = CP_S.findIndex((v) => v > P.WEIR);
  }
  const mill = { s: wheelS, d: DW, x: wc.x, z: wc.z, R: 3.0, wheelIds: path[path.length - 2].ids };

  // ------------------------------------------------------------ zone 3: the rapids, with a rope bridge across
  const BRIDGE1_S = RS(598);
  const sideD = course.halfW(BRIDGE1_S) - 2.8;
  flowTo(BRIDGE1_S - 30);
  steer = { s: BRIDGE1_S, d: sideD };
  flowTo(BRIDGE1_S - 9, { noMove: true, lift: { s: BRIDGE1_S - 22, h: 2.4 } });
  {
    // a tall rock to anchor the bridge on
    const a0 = course.toWorld(BRIDGE1_S - 5, sideD);
    approach(a0.x, a0.z, 1.4, 2, 1.6, { types: [['wet', 1]], lift: 2.4 });
    place('slab', towardDir(a0.x, a0.z), zoneOpts(2, { wantTop: Math.max(cur.top, course.Wd(BRIDGE1_S) + 2.6), fixedGap: 1.2, free: true }));
  }
  steer = null;
  const bridgeAcross = (zi, toD, len, endTop, sag = 0.35) => {
    const ps = sOf(cur.x, cur.z);
    const target = course.toWorld(ps + len * 0.45, toD);
    const dx = target.x - cur.x, dz = target.z - cur.z, D = Math.hypot(dx, dz);
    return ropeBridge({ x: dx / D, z: dz / D }, len, endTop, zi, sag);
  };
  function ropeBridge(dir, len, endTop, zi, sag = 0.35, gapAt = -1) {
    const e0 = extentAlong(cur, dir.x, dir.z);
    const sx = cur.x + dir.x * (e0 + 0.05), sz = cur.z + dir.z * (e0 + 0.05);
    const N = Math.max(5, Math.round(len / 1.45)), segL = len / N;
    const yaw = Math.atan2(dir.x, dir.z);
    const t0 = cur.top, nx = -dir.z, nz = dir.x;
    const omega = TAU / rr(3.0, 3.6), phase = rnd() * TAU;
    const segs = [];
    for (let i = 0; i < N; i++) {
      if (gapAt >= 0 && (i === gapAt || i === gapAt + 1)) continue;
      const u = (i + 0.5) / N;
      const top = t0 + (endTop - t0) * u - sag * Math.sin(Math.PI * u);
      const cx = sx + dir.x * segL * (i + 0.5), cz = sz + dir.z * segL * (i + 0.5);
      segs.push(collider({
        shape: 'box', hx: 0.56, hy: 0.08, hz: segL / 2 - 0.025, x: cx, y: top - 0.08, z: cz, yaw, zone: zi,
        kind: 'sway', type: 'bridge', dynamic: true, ax: cx, ay: top - 0.08, az: cz, wnx: nx, wnz: nz,
        swayA: 0.2 * Math.sin(Math.PI * u), omega, phase, seg: i, segN: N, bridge: -1,
      }));
    }
    if (conflicts(segs)) throw new Error('rope bridge blocked at s=' + sOf(sx, sz).toFixed(1));
    const ex = sx + dir.x * len, ez = sz + dir.z * len;
    const endCursor = { x: ex - dir.x * 0.5, z: ez - dir.z * 0.5, top: endTop, shape: 'box', hx: 0.56, hz: 0.5, r: 0.5, yaw };
    if (gapAt < 0) {
      for (const sg of segs) { sg.bridge = bridgeList.length; }
      commit(segs, 'bridge', endCursor, segs[0], segs[segs.length - 1]);
      bridgeList.push({ ids: segs.map((sg) => sg.id), sx, sz, ex, ez, t0, t1: endTop, sag, N, dir, len });
    } else {
      // two halves with a missing pair of planks: two steps of the route
      const a = segs.filter((s) => s.seg < gapAt), b = segs.filter((s) => s.seg > gapAt + 1);
      const bi = bridgeList.length;
      for (const sg of segs) sg.bridge = bi;
      const la = a[a.length - 1];
      commit(a, 'bridge', { x: la.x, z: la.z, top: la.y + la.hy, shape: 'box', hx: la.hx, hz: la.hz, r: la.hz, yaw }, a[0], la);
      commit(b, 'bridge', endCursor, b[0], b[b.length - 1]);
      bridgeList.push({ ids: segs.map((sg) => sg.id), sx, sz, ex, ez, t0, t1: endTop, sag, N, dir, len, gapAt });
    }
    return { ex, ez };
  }
  const bridgeList = [];
  {
    const far = -sideD;
    const endTop = course.Wd(BRIDGE1_S + 6) + 2.6;
    bridgeAcross(2, far, 15.5, Math.min(endTop, cur.top + 0.8));
    // the far anchor rock
    place('slab', () => {
      const d = bridgeList[bridgeList.length - 1].dir; return { x: d.x, z: d.z };
    }, zoneOpts(2, { wantTop: cur.top + 0.05, fixedGap: 0.05, free: true }));
    // carry on along the far bank for a while, away from the bridge
    const q = course.project(cur.x, cur.z);
    steer = { s: q.s - 40, d: Math.sign(q.d) * (course.halfW(q.s) - 3.2) };
    flowTo(q.s + 14);
    steer = null;
  }
  flowTo(P.FOREST + 70);

  // ------------------------------------------------------------ zone 4: the flooded forest and the big tree
  const spiralStep = (cx, cz, coreR, type, rise, dirSign, gap, zi, opts = {}) => {
    // next platform clinging to a round core (a tree trunk, the rock pillar)
    let r = 1, hx = 0.42, hz = 1, shape = 'cyl', rc;
    switch (type) {
      case 'shelf': r = rr(1.05, 1.3); rc = coreR + r * 0.55; break;
      case 'mush': r = rr(0.95, 1.05); rc = coreR + 0.75; break;
      case 'checkpoint': r = opts.r || 2.4; rc = coreR + r * 0.6; break;
      case 'branch': shape = 'box'; hz = rr(1.0, 1.35); rc = coreR + hz - 0.25; break;
      case 'ledge': shape = 'box'; hx = 0.9; hz = opts.topFn ? rr(1.0, 1.2) : rr(1.0, 1.5); rc = coreR + 0.6; break;
      default: throw new Error('spiral type ' + type);
    }
    const a0 = Math.atan2(cur.z - cz, cur.x - cx);
    let top = cur.top + rise;
    for (let k = 1; k < 400; k++) {
      const a = a0 + dirSign * k * 0.01;
      if (opts.topFn) top = opts.topFn(k * 0.01);
      const x = cx + Math.cos(a) * rc, z = cz + Math.sin(a) * rc;
      const dx = x - cur.x, dz = z - cur.z, D = Math.hypot(dx, dz);
      if (D < 0.01) continue;
      const ux = dx / D, uz = dz / D;
      // radial boxes point out of the core; ledges run along it
      const yaw = type === 'branch' ? Math.atan2(Math.cos(a), Math.sin(a)) : type === 'ledge' ? Math.atan2(-Math.sin(a) * dirSign, Math.cos(a) * dirSign) : 0;
      const probe = { shape, r, hx, hz, yaw };
      const g = D - extentAlong(cur, ux, uz) - extentAlong(probe, -ux, -uz);
      if (g < gap) continue;
      if (g > gap + 0.5) return null;   // pushed too far round: no good spot
      if (opts.avoid && top > opts.avoid.above) {
        let da = a - opts.avoid.angle;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) < opts.avoid.width) continue;
      }
      const hy = type === 'checkpoint' ? 0.35 : 0.2;
      const c = collider({ shape, r, hx, hz, hy, x, y: top - hy, z, yaw, zone: zi, wl: course.Wd(sOf(x, z)) });
      if (type === 'mush') { c.kind = 'bounce'; c.pattern = PAT.BOUNCE; c.stalk = 0.5; c.onCore = true; }
      if (type === 'checkpoint') { c.kind = 'checkpoint'; c.pattern = PAT.CHECK; }
      c.core = opts.coreId;
      if (conflicts([c])) continue;
      const parts = commit([c], type, null);
      cur = cursorOf(parts[0]);
      return parts[0];
    }
    return null;
  };
  function spiralFlag(cx, cz, coreR, coreId, dirSign, zi, opts = {}) {
    for (let k = 0; k < 24; k++) {
      const r = k < 12 ? 2.4 : 2.0;
      const c = spiralStep(cx, cz, coreR, 'checkpoint', 0.3 + (k % 6) * 0.12, dirSign, 0.8 + (k % 4) * 0.25, zi, { coreId, r, avoid: opts.avoid });
      if (c) { markCheckpoint(c); return c; }
    }
    throw new Error('no room for a flag on the core at y=' + cur.top.toFixed(1));
  }
  const winds = [];
  function spiral(cx, cz, coreR, coreId, toTop, zi, opts = {}) {
    ignore.add(coreId);
    const dirSign = opts.dirSign || 1;
    const types = opts.types || [['shelf', 3], ['branch', 2]];
    let bounceLeft = opts.bounces || 0, n = 0;
    // With a way out at the top (a bridge leaving over one side of the core),
    // the last metres are climbed at a planned rate so the top is reached just
    // before that side, and every earlier turn passes under the bridge low.
    const av = opts.avoid;
    const endA = av ? av.angle - dirSign * (av.width + 0.85) : 0;
    const angNow = () => Math.atan2(cur.z - cz, cur.x - cx);
    const fwd = (from, to) => ((((to - from) * dirSign) % TAU) + TAU) % TAU;
    let lastA = angNow(), theta = 0, plan = null;
    winds.push({ x: cx, z: cz, r: coreR, reach: 3.2, y0: cur.top - 0.8, y1: toTop, turn: dirSign });   // (the camera stands off it)
    const hEnd = toTop - 0.95 + 0.1;
    while (cur.top < toTop - 0.95) {
      const aNow = angNow();
      theta += fwd(lastA, aNow); lastA = aNow;
      if (opts.cpAt !== undefined && cur.top >= opts.cpAt && !opts.cpDone) {
        spiralFlag(cx, cz, coreR, coreId, dirSign, zi, opts);
        opts.cpDone = true;
        continue;
      }
      const H = hEnd - cur.top;
      if (av && !plan && !afterBounce && H <= 18) {
        // pick the number of turns that gives a climb rate in the band:
        // fast enough to stay under the bridge, slow enough to keep up
        const toEnd = fwd(aNow, endA);
        let best = null;
        for (let m = 0; m < 6; m++) {
          const span = toEnd + m * TAU;
          if (span < 0.5) continue;
          const rate = H / span, miss = rate > 1.12 ? rate - 1.12 : rate < 0.82 ? 0.82 - rate : 0;
          if (!best || miss < best.miss || (miss === best.miss && Math.abs(rate - 0.97) < Math.abs(best.rate - 0.97))) best = { span, rate, miss };
        }
        plan = { end: theta + best.span };
      }
      let type = afterBounce || prevSpecial ? 'shelf' : pick(types);
      if (plan && type === 'branch') type = 'shelf';
      // (a mushroom throws you up about 4 m: with a way out planned at the
      // top, only while that plan has not begun)
      const lowEnough = cur.top < toTop - 7 && (!av || H > 23);
      if (bounceLeft > 0 && n > 3 && !afterBounce && lowEnough && rnd() < 0.3) { type = 'mush'; bounceLeft--; }
      let placed = null;
      const rz = opts.riseR || [0.55, 0.9];
      for (let attempt = 0; attempt < 14 && !placed; attempt++) {
        const rise = afterBounce ? rr(3.8, 4.4) : type === 'mush' ? rr(0.2, 0.4) : Math.min(toTop - 0.95 - cur.top + 0.3, rr(rz[0], rz[1]) + attempt * 0.02);
        let topFn = null, gap;
        if (plan && !afterBounce) {
          const left = plan.end - theta, h0 = cur.top;
          const rate = left > 0.3 ? (hEnd - h0) / left : 9;
          const lo = 0.25, hi = 0.95;
          // near the end, finish in one step if that step is still short of the bridge side
          const fin = toTop - 0.93;
          topFn = (dA) => {
            const t = h0 + Math.max(lo, Math.min(hi, rate * dA));
            return left - dA < 0.75 && fin - h0 <= hi ? Math.max(t, fin) : t;
          };
          gap = rr(0.9, 1.25) + Math.min(attempt, 6) * 0.03;
        } else {
          gap = afterBounce ? rr(0.8, 1.5) : Math.min(rr(0.9, 1.5) + attempt * 0.08, 2.6 - 0.55 * Math.max(0, rise));
        }
        placed = spiralStep(cx, cz, coreR, attempt > 5 ? 'shelf' : type, Math.max(0.2, rise), dirSign, gap, zi, { coreId, avoid: av, topFn });
      }
      if (!placed) {
        const ang = Math.atan2(cur.z - cz, cur.x - cx);
        const lastC = cols[path[path.length - 1].exit];
        throw new Error('spiral got stuck at y=' + cur.top.toFixed(1) + ' ang=' + ang.toFixed(2) + ' after ' + lastC.type + (plan ? ' planned, ' + (plan.end - theta).toFixed(2) + ' rad left' : ''));
      }
      n++;
    }
    ignore.delete(coreId);
  }
  const addTree = (x, z, r, y0, y1, kind, collide = true) => {
    const t = { x, z, r, y0, y1, kind };
    if (collide) {
      const c = add(collider({ shape: 'cyl', r, hy: (y1 - y0) / 2, x, y: (y0 + y1) / 2, z, kind: 'trunk', type: 'trunk', render: false, noGrab: true, pattern: PAT.NONE }));
      t.id = c.id;
    }
    trees.push(t);
    return t;
  };
  let bigTree, tree2;
  {
    const TREE_S = P.FOREST + 180;
    flowTo(TREE_S - 20);
    const pr = course.project(cur.x, cur.z);
    const td = Math.max(-8, Math.min(8, pr.d * 0.4));
    const tc = course.toWorld(TREE_S, td);
    const W = course.Wd(TREE_S);
    const TR = 2.6;
    const g0 = Math.max(0, path.length - 6);
    approach(tc.x, tc.z, TR + 1.5, 3, 1.4, { types: [['stump', 1]] });
    bigTree = addTree(tc.x, tc.z, TR, W - 2, W + 16, 'giant');
    const dirSign = rnd() < 0.5 ? 1 : -1;
    spiral(tc.x, tc.z, TR, bigTree.id, W + 10.5, 3, { dirSign, types: [['shelf', 3], ['branch', 3]] });
    // the way to the tree and every step up it: the route after the tree house keeps out of their reach
    const guarded = [];
    for (let i = g0; i < path.length; i++) for (const id of path[i].ids) guarded.push(cols[id]);
    // the tree house deck: a flag
    ignore.add(bigTree.id);
    const c = spiralFlag(tc.x, tc.z, TR, bigTree.id, dirSign, 3);
    ignore.delete(bigTree.id);
    // rope bridge away from the trunk, upstream, to a deck on a second tree
    const fr = course.frame(sOf(c.x, c.z));
    let ox = c.x - tc.x, oz = c.z - tc.z;
    const ol = Math.hypot(ox, oz); ox /= ol; oz /= ol;
    const ao = Math.atan2(oz, ox);
    let da = Math.atan2(fr.tz, fr.tx) - ao;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    da = Math.max(-1.15, Math.min(1.15, da));
    const bx = Math.cos(ao + da), bz = Math.sin(ao + da);
    const endTop = cur.top - 0.4;
    const len = 12;
    const e = ropeBridge({ x: bx, z: bz }, len, endTop, 3, 0.45);
    const d2 = place('deck', () => ({ x: bx, z: bz }), zoneOpts(3, { wantTop: endTop + 0.02, fixedGap: 0.05, free: true }));
    const dk = d2[0];
    tree2 = addTree(dk.x + bx * 2.9, dk.z + bz * 2.9, 1.3, course.Wd(sOf(dk.x, dk.z)) - 2, endTop + 9, 'tall');
    void e;
    // down from the second tree on its own side of the river, well away from
    // the big one (it used to come back past its foot: a jump from the lowest
    // shelves skipped the whole climb)
    const pd = course.project(dk.x, dk.z), lim = course.halfW(pd.s) - 5;
    steer = { s: pd.s + 6, d: Math.max(-lim, Math.min(lim, pd.d)) };
    guard = guarded;
    flowTo(TREE_S + 22, { types: [['stump', 4], ['trunk', 3], ['lily', 1], ['stone', 1]] });
    steer = null;
    guard = null;
  }
  flowTo(P.POOL - 1, { types: [['stump', 4], ['trunk', 3], ['mush', 1], ['lily', 1], ['stone', 1]] });

  // ------------------------------------------------------------ zone 5: the pool, behind the falls, up the pillar
  const WP = course.Wd(P.FALL - 2), WT = course.Wd(P.FALL + P.RECESS + 1);
  const LINE_S = P.FALL + 2.45;   // the line behind the falling water, close to the rock
  steer = { s: P.FALL - 4, d: -12.5 };
  flowTo(P.FALL - 16, { noMove: true });
  steer = null;
  {
    // The way in comes round the side of the curtain and then runs along the
    // line behind it, so the camera follows from inside the hollow (from the
    // pool side it looked at the ledges through the falling water). The outer
    // ledges stand clear of the edges of the curtain (|d| < 7.4), the inner
    // ones well behind it; all of them deep and pale enough to see at once.
    const fr = course.frame(LINE_S);
    const nx = -fr.tz, nz = fr.tx, yaw = Math.atan2(nx, nz);
    const bed = WP - 1.6;
    const stoneAt = (d, r, top) => {
      const p = course.toWorld(LINE_S - 0.35, d);
      return collider({ shape: 'cyl', r, hy: (top - bed) / 2, x: p.x, y: (top + bed) / 2, z: p.z, zone: 4, slip: false, wl: WP });
    };
    const e0 = course.toWorld(LINE_S - 0.35, -12.8);
    approach(e0.x, e0.z, 1.0, 4, 1.5, { types: [['wet', 1], ['stone', 1]] });
    {
      const c = stoneAt(-12.8, 1.0, Math.max(WP + 1.1, Math.min(cur.top + 0.8, WP + 1.9)));
      if (conflicts([c])) throw new Error('falls: no room for the first stone');
      commit([c], 'stone', cursorOf(c));
    }
    // two ledges clear of the edges of the curtain (|d| < 7.4), three behind it
    for (const d0 of [-9.4, -4.6, 0, 4.6, 9.4]) {
      let ok = false;
      for (let attempt = 0; attempt < 16 && !ok; attempt++) {
        const hx = rr(0.8, 0.9), hz = rr(1.4, 1.5);
        const p = course.toWorld(LINE_S, d0 + (rnd() - 0.5) * 0.3);
        const top = Math.min(WP + rr(1.2, 2.1), cur.top + 0.7);
        const c = collider({ shape: 'box', hx, hz, hy: 0.3, x: p.x, y: top - 0.3, z: p.z, yaw, zone: 4, slip: false, wl: WP });
        c.behindFalls = true;
        // one comfortable jump from the last one
        const dx = c.x - cur.x, dz = c.z - cur.z, D = Math.hypot(dx, dz);
        const gap = D - extentAlong(cur, dx / D, dz / D) - extentAlong(c, -dx / D, -dz / D), rise = top - cur.top;
        if (gap < 0.7 || gap > Math.min(2.1, 2.45 - 0.55 * Math.max(0, rise))) continue;
        if (conflicts([c])) continue;
        commit([c], 'ledge', cursorOf(c));
        ok = true;
      }
      if (!ok) throw new Error('falls ledges');
    }
    // and out the other side the same way
    {
      const c = stoneAt(12.8, 1.0, Math.min(cur.top + 0.6, WP + 2.2));
      if (conflicts([c])) throw new Error('falls: no room for the last stone');
      commit([c], 'stone', cursorOf(c));
    }
  }
  // the rock pillar beside the falls
  const PC = course.toWorld(P.FALL - 9.6, 16.4), PR = 4.2;
  const pillarTop = WT + 1.2;
  const pillar = collider({ shape: 'cyl', r: PR, hy: (pillarTop - (WP - 3)) / 2, x: PC.x, y: (pillarTop + WP - 3) / 2, z: PC.z, kind: 'static', type: 'summit', zone: 4, render: false });
  add(pillar);
  {
    // the flag at its foot, facing the falls
    let ux = cur.x - PC.x, uz = cur.z - PC.z;
    const ul = Math.hypot(ux, uz); ux /= ul; uz /= ul;
    // turn a little towards the way we came round
    const cpx = PC.x + ux * (PR + 1.45), cpz = PC.z + uz * (PR + 1.45);
    approach(cpx, cpz, 2.4, 4, 1.4, { types: [['wet', 1]] });
    ignore.add(pillar.id);
    const parts = place('checkpoint', towardDir(cpx, cpz, 0.12), zoneOpts(4, { wantTop: WP + 0.8, free: true }));
    markCheckpoint(parts[0]);
    ignore.delete(pillar.id);
    const dirSign = 1;
    // round and round up the rock, with a flag half way up
    const land0 = course.toWorld(P.FALL + 8, 2.2);
    spiral(PC.x, PC.z, PR, pillar.id, pillarTop, 4, {
      dirSign, types: [['ledge', 4], ['shelf', 3]], bounces: 2, cpAt: WP + 15, riseR: [0.78, 1.0],
      avoid: { angle: Math.atan2(land0.z - PC.z, land0.x - PC.x), width: 0.75, above: pillarTop - 3.1 },
    });
    // onto the top of the pillar
    const pathTo = path.length;
    path.push({ ids: [pillar.id], type: 'summit', entry: pillar.id, exit: pillar.id });
    curIds = new Set([pillar.id]);
    cur = cursorOf(pillar);
    void pathTo;
  }
  // over the edge of the falls on a rope bridge, onto the plateau
  {
    const land = course.toWorld(P.FALL + 8, 2.2);
    let dx = land.x - PC.x, dz = land.z - PC.z;
    const D = Math.hypot(dx, dz); dx /= D; dz /= D;
    const slabTop = WT + 0.7;
    const len = D - PR - 1.5 - 0.1;
    ropeBridge({ x: dx, z: dz }, len, slabTop, 4, 0.5);
    place('slab', () => ({ x: dx, z: dz }), zoneOpts(4, { wantTop: slabTop + 0.02, fixedGap: 0.05, free: true }));
  }
  // up the stream to the spring
  flowTo(P.SPRING - 9, { types: [['stone', 3], ['wet', 2]], noMove: true });
  {
    const g = course.toWorld(P.SPRING, 0);
    approach(g.x, g.z, 5, 4, 1.4, { types: [['stone', 1]] });
    const parts = place('goal', towardDir(g.x, g.z, 0.1), zoneOpts(4, { wantTop: course.Wd(P.SPRING) + 0.7, free: true }));
    const goal = parts[0];
    goal.cp = checkpoints.length;
    checkpoints.push({ id: goal.id, x: goal.x, y: goal.y + goal.hy, z: goal.z, zone: 4, nx: 0, nz: 0, goal: true });
  }

  // ------------------------------------------------------------ afterwards
  const goal = cols[checkpoints[checkpoints.length - 1].id];
  // each checkpoint faces the next platform on a respawn
  for (let i = 0; i < path.length; i++) {
    const first = cols[path[i].entry];
    if (first.cp >= 0 && i + 1 < path.length) {
      const nxt = cols[path[i + 1].entry];
      checkpoints[first.cp].nx = nxt.x;
      checkpoints[first.cp].nz = nxt.z;
    }
  }
  // the distance along the route at every step (the HUD shows it instead of a height)
  const pt = (c) => (c.kind === 'mover' ? { x: c.ax, y: c.ay + c.hy, z: c.az } : c.kind === 'wheel' ? { x: c.ax, y: c.ay - c.wr, z: c.az } : { x: c.x, y: c.y + c.hy, z: c.z });
  const ptB = (c) => (c.kind === 'mover' ? { x: c.bx, y: c.by + c.hy, z: c.bz } : c.kind === 'wheel' ? { x: c.ax, y: c.ay + c.wr, z: c.az } : { x: c.x, y: c.y + c.hy, z: c.z });
  const dist3 = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.0, a.z - b.z);
  const R = new Float32Array(path.length);
  for (let i = 1; i < path.length; i++) {
    const prv = path[i - 1], nw = path[i];
    const inner = dist3(pt(cols[prv.entry]), ptB(cols[prv.exit]));
    R[i] = R[i - 1] + inner + dist3(ptB(cols[prv.exit]), pt(cols[nw.entry]));
  }
  const stepOf = new Map();
  path.forEach((e, i) => { for (const id of e.ids) stepOf.set(id, i); e.R = R[i]; });
  for (const cp of checkpoints) cp.dist = R[stepOf.get(cp.id)];
  // zone of every platform from where it is along the river
  for (const c of cols) {
    if (c.kind === 'ground' || c.kind === 'trunk') continue;
    if (c.type === 'summit' || c.behindFalls) { c.zone = 4; continue; }
    c.zone = zoneAt(sOf(c.x, c.z));
  }
  for (let i = 0; i < path.length; i++) {
    const c = cols[path[i].entry];
    if (c.kind === 'checkpoint' && c.cp > 0) c.zone = zoneAt(sOf(c.x, c.z) + 3);
  }
  checkpoints.forEach((cp) => { cp.zone = cols[cp.id].zone; });
  // the flooded forest: trees standing in the water, clear of the route
  {
    const tr = mulberry32(seed ^ 0x51f0);
    const segs = [];
    for (let i = 0; i + 1 < path.length; i++) {
      const a = cols[path[i].exit], b = cols[path[i + 1].entry];
      segs.push([a.kind === 'mover' ? a.bx : a.x, a.kind === 'mover' ? a.bz : a.z, b.kind === 'mover' ? b.ax : b.x, b.kind === 'mover' ? b.az : b.z]);
    }
    const segDist = (x, z, sg) => {
      const dx = sg[2] - sg[0], dz = sg[3] - sg[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - sg[0]) * dx + (z - sg[1]) * dz) / l2));
      return Math.hypot(x - sg[0] - dx * t, z - sg[1] - dz * t);
    };
    const near = [];
    for (let k = 0; k < Math.round(900 * (P.POOL - P.FOREST) / 230); k++) {
      const s0 = P.FOREST + 4 + tr() * (P.POOL - P.FOREST - 10);
      const hw = course.halfW(s0);
      const d0 = (tr() * 2 - 1) * (hw + 1.5);
      const p0 = course.toWorld(s0, d0);
      const r = 0.28 + tr() * 0.32;
      if (near.some((t) => Math.hypot(t.x - p0.x, t.z - p0.z) < 4.2)) continue;
      let ok = true;
      for (const c of cols) {
        if (c.kind === 'ground' || !c.bnd) continue;
        if (Math.hypot(c.bnd.x - p0.x, c.bnd.z - p0.z) < c.bnd.r + r + 1.4) { ok = false; break; }
      }
      if (!ok) continue;
      if (segs.some((sg) => segDist(p0.x, p0.z, sg) < r + 1.9)) continue;
      const W = course.Wd(s0);
      const t = addTree(p0.x, p0.z, r, W - 2, W + 9 + tr() * 6, tr() < 0.15 ? 'snag' : 'water', Math.abs(d0) < hw + 1);
      near.push(t);
    }
  }
  // where the hero may go sideways
  course.coverPlatforms(cols);
  // the rock face at the back of the hollow behind the falls: a wall, not a
  // place to walk into (added last: it plays no part in laying out the route)
  {
    const bf = course.frame(P.FALL + P.RECESS + 0.9);
    add(collider({
      shape: 'box', hx: 13.5, hz: 0.8, hy: (WT - 1 - (WP - 3)) / 2, x: bf.x, y: (WT - 1 + WP - 3) / 2, z: bf.z,
      yaw: Math.atan2(bf.tx, bf.tz), kind: 'static', type: 'cliff', render: false, noGrab: true, pattern: PAT.NONE, zone: 4,
    }));
  }

  // the hand ropes of the rope bridges are solid (they swing with their plank),
  // and so are the posts at both ends (props.js / RiverWorld.buildBridgeEnds)
  for (const c of cols) {
    if (c.type !== 'bridge' || c.bridge === undefined) continue;
    attach(c, [-1, 1].map((sx) => ({ x: sx * (c.hx + 0.04), z: 0, hx: 0.03, hz: c.hz + 0.03, y0: -0.1, y1: 1.0 })));
  }
  for (const b of bridgeList) {
    const nx = -b.dir.z, nz = b.dir.x;
    for (const [x, z, t, sg] of [[b.sx, b.sz, b.t0, 1], [b.ex, b.ez, b.t1, -1]]) {
      for (const sd of [-1, 1]) {
        add(collider({
          shape: 'cyl', r: 0.11, x: x + nx * sd * BRIDGE_POST - b.dir.x * sg * 0.1, z: z + nz * sd * BRIDGE_POST - b.dir.z * sg * 0.1, y: t + 0.25, hy: 0.86,
          kind: 'static', type: 'post', render: false, noGrab: true, noStand: true, pattern: PAT.NONE,
        }));
      }
    }
  }

  const dynamic = cols.filter((c) => c.dynamic);
  const routeLen = R[R.length - 1];
  const features = {
    winds,
    mill, bridges: bridgeList, bigTree, tree2, pillar: { x: PC.x, z: PC.z, r: PR, top: pillarTop, bottom: WP - 3, id: pillar.id },
    falls: { s: P.FALL, waterTop: WT, waterPool: WP, recess: P.RECESS, halfW: 7, hollow: 13.5, back: P.FALL + P.RECESS + 0.1 },
    spring: course.toWorld(P.SPRING, 0), springS: P.SPRING,
    pier: { back: pierBack, top: pierTop, yaw: yaw0 },
  };
  return {
    map: 'river', colliders: cols, dynamic, checkpoints, path, goal, summitY: goal.y + goal.hy,
    course, routeLen, stepOf, trees, features, zones: RIVER_ZONES,
  };
}
