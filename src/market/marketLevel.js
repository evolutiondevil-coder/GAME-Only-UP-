// THE SUPERMARKET: the way. Twelve departments, more than a hundred and thirty
// kinds of steps (marketSteps.js) and, in every department, ways of moving of
// its own: a ride in a trolley, moving lines of plates, stairs that run,
// strings of sausages to swing on, a rotisserie, a cork that throws you, a box
// that falls over and becomes a bridge, belts at the tills, a fork lift, and at
// last the lit letters of the sign on the roof. Built from a fixed seed like
// the other maps; every swing, cable and throw is laid out by flying the hero
// along it with the game's own physics.
import { mulberry32 } from '../rng.js';
import { PAT, TAU, PHYS } from '../config.js';
import { collider, extentAlong, boundOf, cursorOf, thinCheckpoints, attach } from '../level.js';
import { createPlayer, placePlayer, stepPlayer, footprintHit, setBounds, setHolds, setLand } from '../physics.js';
import { MarketCourse, MARKET, ZONES, CLIMBS, ESC, S_END, marketZoneAt, PARK, STORE, ROOF } from './marketCourse.js';
import { T, MARKET_ZONES, PLAIN, LOOSE, MARKET_STATIC, HURDLES, PIECES } from './marketSteps.js';
import { Holds, cableY } from '../jungle/jungleHolds.js';

const J = MARKET, HEADROOM = 2.4, D2R = Math.PI / 180;
export { S_END, MARKET_ZONES, MARKET_STATIC };

function planPieces() {
  const out = [];
  for (let z = 0; z < ZONES.length; z++) {
    const c = CLIMBS.find((q) => q.zone === z), s0 = ZONES[z].s0 + (z ? 22 : 34), s1 = z === ROOF ? S_END - 72 : c ? c.s0 - (c.k === 'ramp' ? 8 : 26) : ZONES[z + 1].s0 - 16;
    const list = PIECES[z], n = Math.min(list.length, Math.floor((s1 - s0) / 66));
    for (let i = 0; i < n; i++) out.push({ ...list[i], zone: z, s: Math.round(s0 + ((s1 - s0) * (i + 0.12)) / n), lim: Math.round(s0 + ((s1 - s0) * (i + 1)) / n) });
    if (c && c.k !== 'ramp') out.push({ k: c.k === 'esc' ? 'escalator' : 'golift', zone: z, s: c.s0, c });
  }
  return out.sort((x, y) => x.s - y.s);
}

function bound(c) {
  const b = boundOf(c);
  if (c.kind === 'sway') b.r += Math.abs(c.swayA) + 0.05;
  if (c.kind === 'sink') b.y0 -= 2;
  if (c.foot !== undefined) b.y0 = Math.min(b.y0, c.foot);   // (what holds it up)
  if (c.kind === 'lift') { b.r = Math.max(b.r, c.fr + 0.2); b.y1 = Math.max(b.y1, c.fy1 + HEADROOM); }
  if (c.kind === 'boost') b.y1 += 1.5;
  if (T[c.type] && T[c.type].sup === 'hang') b.y1 = Math.max(b.y1, c.y + c.hy + 6);   // (its cables)
  return b;
}

// The game uses one fixed layout (MARKET.SEED, checked by test/reach.mjs);
// should a change ever make it fail to build, the next seeds are tried.
export function generateMarket(opts = {}) {
  const t0 = Date.now();
  let err;
  for (let k = 0; k < 6; k++) {
    try {
      const L = buildMarket(((opts.seed || J.SEED) + k * 0x9e37) >>> 0, opts);
      L.genMs = Date.now() - t0; L.seedTry = k;
      return L;
    } catch (e) {
      err = err || e;
      if (opts.verbose) console.log('market seed', k, e.message);
    } finally { setHolds(null); setBounds(null); setLand(null); }
  }
  throw err;
}

const NOBOUNDS = () => {};
// Fly a bot along a set piece with the game's physics: run from `from` along
// (ux, uz), jump at the edge; on a rope let go once it has swung `thr` forward
// (the stick held forward all the while, as a player does); on a cable ride it.
export function flyBot(holds, cols, from, ux, uz, thr, o = {}) {
  setHolds(holds); setBounds(NOBOUNDS); setLand(null);
  const top = from.y + from.hy;
  const p = createPlayer(from.x, top, from.z);
  placePlayer(p, from.x, top, from.z);
  const inp = { mx: 0, mz: 0, jumpPressed: false, jumpHeld: false };
  const all = [], after = [], caught = [];
  let jumped = false, t = 0, released = 0, zipped = false;
  const stick = o.stick === undefined ? 1 : o.stick, low = o.low === undefined ? -Infinity : o.low;
  while (t < (o.maxT || 8)) {
    const k = caught.length || zipped ? stick : 1;
    inp.mx = ux * k; inp.mz = uz * k;
    if (p.hold) {
      if (p.hold.kind === 'swing' && p.hold.w > 0 && p.hold.th >= thr && p.hold.t > 0.13) inp.jumpPressed = true;
      if (p.hold.kind === 'zip') { inp.mx = 0; inp.mz = 0; }
    } else if (p.grounded && !jumped && !o.walk) {
      if (!footprintHit(p.ground, p.x + ux * 0.25, p.z + uz * 0.25, 0)) { inp.jumpPressed = true; jumped = true; }
    }
    inp.jumpHeld = jumped;
    stepPlayer(p, inp, cols, PHYS.DT);
    t += PHYS.DT;
    for (const e of p.events) {
      if (e.t === 'catch') caught.push(e.r.id);
      if (e.t === 'zipOn') { zipped = true; jumped = true; }
      if (e.t === 'swingOff' || e.t === 'zipOff') { released++; after.length = 0; }
    }
    const pt = { x: p.x, y: p.y, z: p.z, vy: p.vy, hold: !!p.hold };
    all.push(pt);
    if (!p.hold) after.push(pt);
    if (p.grounded && (jumped || zipped) && p.ground !== from) break;
    if (p.y < low) break;
  }
  setHolds(null); setBounds(null);
  return { all, after, caught, released, zipped, p };
}
// where a flight comes down through the height y: { x, z } or null
export function landAt(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (b.vy <= 0 && a.y >= y && b.y < y) {
      const k = (a.y - y) / Math.max(1e-6, a.y - b.y);
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, i };
    }
  }
  return null;
}
// Two wide static boxes, or a box and a circle, whose round bounds meet: is
// there a gap of half a metre between the shapes themselves?
export function boxesApart(a, b, m) {
  const A = [[Math.cos(a.yaw), -Math.sin(a.yaw)], [Math.sin(a.yaw), Math.cos(a.yaw)]], B = [[Math.cos(b.yaw), -Math.sin(b.yaw)], [Math.sin(b.yaw), Math.cos(b.yaw)]];
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [ux, uz] of [...A, ...B]) {
    const ra = a.hx * Math.abs(A[0][0] * ux + A[0][1] * uz) + a.hz * Math.abs(A[1][0] * ux + A[1][1] * uz);
    const rb = b.hx * Math.abs(B[0][0] * ux + B[0][1] * uz) + b.hz * Math.abs(B[1][0] * ux + B[1][1] * uz);
    if (Math.abs(dx * ux + dz * uz) >= ra + rb + m) return true;
  }
  return false;
}
function shapesClear(p, c) {
  const still = (q) => q.shape === 'box' && !q.dynamic;
  const test = (box, o) => {
    const dx = o.x - box.x, dz = o.z - box.z, cs = Math.cos(box.yaw), sn = Math.sin(box.yaw);
    const ex = Math.max(0, Math.abs(cs * dx - sn * dz) - box.hx), ez = Math.max(0, Math.abs(sn * dx + cs * dz) - box.hz), r = o.r + 0.5;
    return ex * ex + ez * ez >= r * r;
  };
  if (still(p) && still(c)) return boxesApart(p, c, 0.5);
  return (still(p) && test(p, c.bnd)) || (still(c) && test(c, p.bnd || bound(p)));
}

function buildMarket(seed, opts) {
  const rnd = mulberry32(seed), rr = (a, b) => a + (b - a) * rnd();
  const course = new MarketCourse();
  const cols = [], checkpoints = [], path = [], ropes = [], zips = [], bridgeList = [], idols = [], air = [], fields = [];
  const feat = { bridges: bridgeList, towers: [], ferries: [], elevs: [], wheels: [], throws: [], lifts: [], runs: [], lines: [], stairs: [], topples: [], letters: [] };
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

  // ------------------------------------------------------------ the start: a mat in the car park, before the doors of the store
  const f0 = course.frame(0), startTop = course.way(0);
  const footAt = (x, z) => course.W(sOf(x, z));
  const start = add(collider({ shape: 'cyl', r: 3.2, hy: startTop / 2, x: f0.x, y: startTop / 2, z: f0.z, kind: 'checkpoint', type: 'start', cp: 0, zone: 0, pattern: PAT.CHECK }));
  checkpoints.push({ id: start.id, x: start.x, y: startTop, z: start.z, zone: 0, nx: 0, nz: 0 });
  path.push({ ids: [start.id], type: 'checkpoint', entry: start.id, exit: start.id });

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
        if (dx * dx + dz * dz < rq * rq && !shapesClear(p, c)) return true;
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
    if (path.length > 9000) throw new Error('market too long');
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
    const lv = course.W(sEst + 1.4);
    let top;
    if (o.wantTop !== undefined) top = o.wantTop;
    else if (afterBounce) top = cur.top + rr(2.0, 2.5);
    else top = Math.max(cur.top - 1.5, Math.min(cur.top + 1.0, course.way(sEst + 1.6) + rr(-0.35, 0.35)));
    if (!type) {
      // every kind that can stand within a jump from here, near the height the way wants
      const free = o.wantTop === undefined && !afterBounce, plain = prevLoose || o.plain;
      const range = (t) => {
        const a = T[t].at || [-99, 999], tol = free ? 1.25 : 0;
        const lo = Math.max(a[0] + lv, top - tol, free ? cur.top - 1.45 : -1e9), hi = Math.min(a[1] + lv, top + tol, free ? cur.top + 0.95 : 1e9);
        return lo <= hi + 1e-9 ? Math.max(lo, Math.min(hi, top)) : null;
      };
      // (after something that moves or gives way: something that stands still)
      let list = MARKET_ZONES[zi].types.filter(([t]) => !((afterBounce || plain) && T[t].as) && !(o.plain && T[t].small) && !(o.still && LOOSE.has(T[t].as)) && !(T[t].as === 'bounce' && course.way(sEst + 9) - cur.top < -1.0));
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
        if (top - cur.top > 1.0 + 1e-6 || top - cur.top < -1.5 - 1e-6) return null;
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
    if (cur.back) gmax -= 0.25;
    if (K.as === 'swing') gmax -= 0.3;
    if (cur.swing) gmax -= 0.35;
    const gap = o.fixedGap !== undefined ? o.fixedGap : rr(Math.max(0.6, Math.min(g0, gmax)), Math.max(0.6, gmax));
    const dd = e0 + gap + ext, ax = cur.x + dir.x * dd, az = cur.z + dir.z * dd;
    const pa = course.project(ax, az), side = round ? r : Math.hypot(hx, hz);
    if (!o.free && Math.abs(pa.d) + side > Math.min(16, course.halfW(pa.s) - 4)) return null;
    if (o.forward && pa.s < sCur + 0.4) return null;
    if (!overWater(ax, az, Math.min(side, 1.2), top)) return null;
    const yaw = round && K.sup !== 'hang' ? 0 : Math.atan2(dir.x, dir.z), foot = footAt(ax, az);
    const base = { shape: round ? 'cyl' : 'box', zone: zi, yaw, tint: Math.floor(rnd() * 8), v: rnd() };
    if (round) base.r = r; else { base.hx = hx; base.hz = hz; }
    const hy = K.t ? K.t / 2 : (top - foot) / 2, y = top - hy, hang = K.sup === 'hang' || K.sup === 'none';
    if (!hang) base.foot = foot;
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
      case 'belt': case 'beltb': {
        const v = J.BELT * (K.as === 'belt' ? 1 : -1);
        c = collider({ ...base, hy, x: ax, y, z: az, belt: [dir.x * v, dir.z * v], beltV: v });
        break;
      }
      default: c = collider({ ...base, hy, x: ax, y, z: az });
    }
    if (K.slip) c.slip = K.slip;
    if (type === 'checkpoint') { c.kind = 'checkpoint'; c.pattern = PAT.CHECK; }
    if (type === 'goal') { c.kind = 'goal'; c.pattern = PAT.GOAL; }
    c.type = type;
    cursor = cursor || cursorOf(c);
    cursor.small = !!K.small; cursor.slip = !!K.slip; cursor.swing = K.as === 'swing'; cursor.back = K.as === 'beltb';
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
    throw new Error(`market generation got stuck at s=${p.s.toFixed(1)} d=${p.d.toFixed(1)} top=${cur.top.toFixed(2)} way=${course.way(p.s).toFixed(2)} floor=${course.W(p.s).toFixed(2)} (${type})`);
  }

  // ------------------------------------------------------------ the way weaves from side to side of the aisle
  const phi = rnd() * TAU;
  let steer = null;
  const weave = (s) => {
    const A = Math.max(0, Math.min(course.halfW(s) - 12, 12)) * 0.42;
    let d = A * Math.sin(TAU * s / 118 + phi) + A * 0.3 * Math.sin(TAU * s / 41 + phi * 2);
    if (steer) { const k = Math.max(0, Math.min(1, (s - (steer.s - 34)) / 26)); d += (steer.d - d) * k * k * (3 - 2 * k); }
    // (through the middle of the doors between the halls)
    for (let z = 1; z < ZONES.length; z++) { const u = Math.abs(s - ZONES[z].s0); if (u < 40) d *= Math.max(0, Math.min(1, (u - 12) / 28)); }
    return d;
  };
  const flowDir = (ahead = 4.5) => (k) => {
    const pr = course.project(cur.x, cur.z), aim = course.toWorld(pr.s + ahead, weave(pr.s + ahead));
    let a = Math.atan2(aim.z - cur.z, aim.x - cur.x) + (rnd() - 0.5) * 0.55;
    if (k) a += (k % 2 ? 1 : -1) * Math.min(5, Math.ceil(k / 2)) * 0.26;
    return { x: Math.cos(a), z: Math.sin(a) };
  };
    const zoneOpts = (zi, extra = {}) => ({ zone: zi, gap0: MARKET_ZONES[zi].gap[0], gap1: MARKET_ZONES[zi].gap[1], ...extra });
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
    const s = sOf(cur.x, cur.z), zi = marketZoneAt(s + 1.5);
    if (s >= cpNextS - 0.01 && !afterBounce && !opt.noFlag) {
      markCheckpoint(place('checkpoint', flowDir(), zoneOpts(marketZoneAt(s + 3), { forward: true }))[0]);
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

    // ------------------------------------------------------------ ropes to swing on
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

  // ------------------------------------------------------------ a cable to ride down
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

    // ------------------------------------------------------------ a bridge of planks; the rainbow is one too, a high arch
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

  // ------------------------------------------------------------ something that carries you on along a rail: a trolley, a tray, a toy train; on the roof a drone
  function ferryPiece(zi) {
    const A = lastCol(), long = 13, u = aimAhead(long + 5);
    const ea = extentAlong(A, u.x, u.z), hx = 1.2, hz = 1.6, hy = 0.15, gap = 1.3;
    const ax = A.x + u.x * (ea + gap + hz), az = A.z + u.z * (ea + gap + hz), bx = ax + u.x * long, bz = az + u.z * long;
    const sB = sOf(bx, bz), t0 = A.y + A.hy + 0.15, t1 = Math.max(t0 - 1.4, Math.min(t0 + 3.2, course.way(sB + 3) + 0.3));
    if (!inside(bx, bz, 1.6) || !overWater(bx, bz, 1.6, t1 - 1) || !overWater(ax, az, 1.6, t0 - 1)) return null;
    const c = collider({ shape: 'box', hx, hz, hy, x: ax, y: t0 - hy, z: az, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'ferry', kind: 'mover', dynamic: true, ax, ay: t0 - hy, az, bx, by: t1 - hy, bz, period: long * 0.98, phase: rnd() * TAU, bob: zi === ROOF ? 0.05 : 0, tint: Math.floor(rnd() * 8), v: rnd() });
    c.bnd = bound(c); c.bnd.y0 = zi === ROOF ? Math.min(t0, t1) - 1.4 : Math.min(footAt(ax, az), footAt(bx, bz)); c.bnd.y1 = Math.max(t0, t1) + 2.8;
    if (conflicts([c])) return null;
    const st = snap();
    commit([c], 'ferry', { x: bx, z: bz, top: t1, shape: 'box', hx, hz, r: hz, yaw: c.yaw });
    prevLoose = true;
    feat.ferries.push({ id: c.id, zone: zi, ax, ay: t0, az, bx, by: t1, bz, ux: u.x, uz: u.z });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: t1 + 0.1, fixedGap: 1.4 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ up and down: a goods lift, balloons, the fork of a truck
  function elevPiece(zi, H, o = {}) {
    const A = lastCol(), u = o.u || aimAhead(9), ea = extentAlong(A, u.x, u.z), h = o.h || 1.25, hy = 0.18, gap = 1.3, t0 = A.y + A.hy + 0.1;
    const x = A.x + u.x * (ea + gap + h), z = A.z + u.z * (ea + gap + h);
    if (!inside(x, z, 1.4)) return null;
    const c = collider({ shape: 'box', hx: h, hz: h, hy, x, y: t0 - hy, z, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'elev', big: !!o.big, kind: 'elevator', dynamic: true, ax: x, ay: t0 - hy, az: z, bx: x, by: t0 - hy + H, bz: z, period: o.period || rr(8.5, 10), phase: rnd() * TAU, tint: Math.floor(rnd() * 8), v: rnd() });
    c.bnd = bound(c); c.bnd.y0 = footAt(x, z); c.bnd.y1 += 2; c.bnd.r += 1.2;
    if (conflicts([c])) return null;
    const st = snap();
    commit([c], 'elev', { x, z, top: t0 + H, shape: 'box', hx: h, hz: h, r: h, yaw: c.yaw });
    prevLoose = true;
    feat.elevs.push({ id: c.id, x, z, y0: t0, y1: t0 + H, h, zone: zi, big: !!o.big, ux: u.x, uz: u.z });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: t0 + H + 0.05, fixedGap: 1.45 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ air that carries you up: mist over the fruit, the heat of an oven, a fountain, the fan of a freezer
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

    // ------------------------------------------------------------ something throws you on: a whale's spout, a goat, a whirlwind, a geyser, a snow cannon
  function throwPiece(zi) {
    const dir = aimAhead(16), e0 = extentAlong(cur, dir.x, dir.z), hx = 1.15, hz = 1.35, gap = 1.35;
    const x = cur.x + dir.x * (e0 + gap + hz), z = cur.z + dir.z * (e0 + gap + hz), top = Math.max(course.W(sOf(x, z)) + 0.55, Math.min(cur.top + 0.4, 1e9));
    if (Math.abs(top - cur.top) > 1.3 || !inside(x, z, 1.8) || !overWater(x, z, 1.2, top)) return null;
    const D = rr(12, 14.5), tx = x + dir.x * D, tz = z + dir.z * D, sB = sOf(tx, tz), F = 1.25;
    const ty = Math.max(top - 1.2, Math.min(top + 2.2, Math.max(course.W(sB) + 0.9, course.way(sB))));
    const pad = collider({ shape: 'box', hx, hz, hy: 0.2, x, y: top - 0.2, z, yaw: Math.atan2(dir.x, dir.z), zone: zi, kind: 'boost', type: 'throw', tgx: tx, tgy: ty, tgz: tz, flight: F, pattern: PAT.BOOST, foot: footAt(x, z) });
    if (conflicts([pad])) return null;
    const land = collider({ shape: 'cyl', r: 2.2, hy: 0.2, x: tx + dir.x * 0.4, y: ty - 0.2, z: tz + dir.z * 0.4, zone: zi, type: 'launch', foot: footAt(tx, tz), tint: 1, v: rnd() });
    if (!inside(land.x, land.z, 1.8) || !overWater(land.x, land.z, 2, ty) || conflicts([land])) return null;
    const pts = [], g = PHYS.GRAVITY, vy = (ty - top) / F + 0.5 * g * F;
    for (let k = 0; k <= 60; k++) { const t = (F * k) / 60; pts.push({ x: x + (tx - x) * k / 60, y: top + vy * t - 0.5 * g * t * t, z: z + (tz - z) * k / 60 }); }
    if (airBlocked(pts.slice(8, -5), new Set([...curIds]))) return null;
    commit([pad], 'throw', cursorOf(pad));
    commit([land], 'launch', cursorOf(land));
    reserve(pts);
    feat.throws.push({ id: pad.id, x, z, y: top, ux: dir.x, uz: dir.z, zone: zi });
    return land;
  }

  // ------------------------------------------------------------ a row of springs, each a leap higher or further
  const SPRING = { [PARK]: 'umbrella', 1: 'champ', 2: 'dough', 3: 'cream', 4: 'bun', 5: 'drum', 6: 'fizz', 7: 'jelly', 8: 'scoop', 9: 'coin', [STORE]: 'bubble', [ROOF]: 'dish' };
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

    // ------------------------------------------------------------ steps that wind up round a tower, and a long cable down from its top:
  // the lighthouse, the old giant of the forest, the frozen pillar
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

    // ------------------------------------------------------------ the mill: its wheel lifts you onto the dam
  function wheelPiece(zi) {
    const A = lastCol(), u = aimAhead(9), ea = extentAlong(A, u.x, u.z), R = 2.9, hy = 0.1, hx = 0.85, hz = 0.6, n = 6, st = snap();
    const x = A.x + u.x * (ea + 1.25 + hz), z = A.z + u.z * (ea + 1.25 + hz), bottom = A.y + A.hy + 0.05, ay = bottom - hy + R;
    if (!inside(x, z, R + 0.9) || bottom < course.W(sOf(x, z)) + 1.0 || !overWater(x, z, 2, bottom)) return null;
    const nx = -u.z, nz = u.x, omega = TAU / 14, yaw = Math.atan2(u.x, u.z), parts = [];
    for (let k = 0; k < n; k++) {
      const ph = -Math.PI / 2 + (k * TAU) / n;
      parts.push(collider({ shape: 'box', hx, hy, hz, x: x + Math.cos(ph) * R * nx, y: ay + Math.sin(ph) * R, z: z + Math.cos(ph) * R * nz, yaw, kind: 'wheel', type: 'wheel', dynamic: true, zone: zi, ax: x, ay, az: z, wr: R, wnx: nx, wnz: nz, omega, phase: ph }));
    }
    for (const p of parts) p.bnd = { x, z, r: R + 0.9, y0: ay - R - 0.4, y1: ay + R + HEADROOM + 0.2 };
    for (const p of parts) { for (const c of around(p.bnd)) if (!curIds.has(c.id) && Math.hypot(c.bnd.x - x, c.bnd.z - z) < c.bnd.r + R + 1.4 && c.bnd.y1 > p.bnd.y0 && c.bnd.y0 < p.bnd.y1) return null; if (hitsAir(p.bnd)) return null; break; }
    commit(parts, 'wheel', { x, z, top: ay + R + hy, shape: 'box', hx, hz, r: hz, yaw }, parts[0], parts[0]);
    prevLoose = true;
    feat.wheels.push({ x, y: ay, z, R, ux: u.x, uz: u.z, ids: parts.map((p) => p.id), s: sOf(x, z), side: rnd() < 0.5 ? 1 : -1 });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: ay + R + hy + 0.1, fixedGap: 1.3 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ a line of plates that goes by all day: they come up at one end and go under at the other
  function linePiece(zi, len) {
    const A = lastCol(), u = aimAhead(len + 4), ea = extentAlong(A, u.x, u.z), r = 1.15, t = A.y + A.hy + 0.05, gap = 1.2;
    const N = Math.round(len / 3.7), dip = 1.7, x0 = A.x + u.x * (ea + gap + r - 1.6), z0 = A.z + u.z * (ea + gap + r - 1.6), L = len + 3.2, x1 = x0 + u.x * L, z1 = z0 + u.z * L;
    if (!inside(x1, z1, 2) || !overWater(x1, z1, 1.6, t - 2.4) || !overWater(x0, z0, 1.6, t - 2.4)) return null;
    const parts = [];
    for (let k = 0; k < N; k++) {
      const c = collider({ shape: 'cyl', r, hy: 0.12, x: x0, y: t - 0.12, z: z0, zone: zi, type: 'plate', kind: 'stair', dynamic: true, ax: x0, ay: t - 0.12, az: z0, bx: x1, by: t - 0.12, bz: z1, period: L / 1.9, phase: k / N, dip, flat: 0, uA: 1.6 / L + 0.01, uB: 1 - 1.6 / L - 0.01, tint: k % 8, v: rnd() });
      c.bnd = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: L / 2 + r, y0: footAt((x0 + x1) / 2, (z0 + z1) / 2), y1: t + HEADROOM };
      parts.push(c);
    }
    if (conflicts([parts[0]])) return null;
    const st = snap(), ex = x1 - u.x * 1.6, ez = z1 - u.z * 1.6;
    commit(parts, 'plate', { x: ex, z: ez, top: t, shape: 'cyl', r, hx: r, hz: r, yaw: 0 }, parts[0], parts[0]);
    prevLoose = true;
    feat.lines.push({ ids: parts.map((p) => p.id), x0, z0, x1, z1, top: t, L, ux: u.x, uz: u.z, zone: zi, r });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: t + 0.1, fixedGap: 0.75 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ moving stairs up to the next floor
  function escalatorPiece(c) {
    const zi = c.zone, H = c.h, run = ESC.RUN, slope = ESC.RISE / ESC.RUN, f = course.frame(c.s0), u = { x: f.tx, z: f.tz }, yaw = Math.atan2(u.x, u.z);
    const P = (s) => ({ x: f.x + u.x * (s - c.s0), z: f.z + u.z * (s - c.s0) });
    const y0 = course.W(c.s0 - 3) + 3.0, hx = 1.1, plate = 1.5, s0 = c.s0 - run;            // (s0: where the lower plate ends)
    steer = { s: s0 - 8, d: 0 };
    flowTo(s0 - 2 * plate - 9, { still: true });
    // up to its lower plate with plain steps
    const a = P(s0 - plate);
    for (let k = 0; k < 14; k++) {
      const dx = a.x - cur.x, dz = a.z - cur.z, D = Math.hypot(dx, dz), v = { x: dx / D, z: dz / D }, gap = D - extentAlong(cur, v.x, v.z) - plate, dy = y0 - cur.top;
      if (gap < 0.5) throw new Error('stuck: the escalator');
      if (gap < 2.1 - 0.4 * Math.max(0, dy) && Math.abs(dy) < 1.05) break;
      if (k === 13) throw new Error('stuck: the escalator');
      const far = gap > 6.2, r = far ? 1.3 : Math.max(1.05, Math.min(1.3, gap * 0.23)), g = far ? 1.6 : Math.max(0.75, Math.min(1.9, (gap - 2 * r) / 2));
      const want = Math.max(cur.top - 1.3, Math.min(cur.top + 0.9, y0 + rr(-0.2, 0.2)));
      place(PLAIN[zi].find((t) => T[t].c && t !== lastTypes[0] && fits(t, want - course.W(sOf(cur.x, cur.z)))) || 'launch', () => v, zoneOpts(zi, { wantTop: want, fixedGap: g, r, free: true }));
    }
    steer = null;
    const comb = (s, y) => { const q = P(s); return collider({ shape: 'box', hx: 1.75, hz: plate, hy: 0.2, x: q.x, y: y - 0.2, z: q.z, yaw, zone: zi, type: 'comb', foot: footAt(q.x, q.z) }); };
    const fl = 2 * run, Lx = H / slope + 2 * fl, N = Math.round(Lx / run), sA = s0 - run, qa = P(sA), qb = P(sA + Lx);
    const low = comb(s0 - plate, y0), high = comb(sA + Lx - run + plate, y0 + H), stairs = [];
    for (let k = 0; k < N; k++) {
      const st = collider({ shape: 'box', hx, hz: run / 2, hy: 0.14, x: qa.x, y: y0 - 0.17, z: qa.z, yaw, zone: zi, type: 'stair', kind: 'stair', dynamic: true, ax: qa.x, ay: y0 - 0.17, az: qa.z, bx: qb.x, by: y0 - 0.17 + H, bz: qb.z, period: Lx / ESC.V, phase: k / N, flat: fl / Lx, dip: 0, uA: 0.1, uB: 0.9 });
      st.bnd = { x: (qa.x + qb.x) / 2, z: (qa.z + qb.z) / 2, r: Lx / 2 + 1, y0: y0 - 3, y1: y0 + H + HEADROOM };
      stairs.push(st);
    }
    if (conflicts([low, high])) throw new Error('stuck: the escalator');
    const parts = [low, ...stairs, high];
    commit(parts, 'escalator', cursorOf(high), low, high);
    // (its glass sides ride along as something solid)
    for (const q of stairs) attach(q, [-1, 1].map((k) => ({ x: k * (hx + 0.1), z: 0, hx: 0.08, hz: run / 2 + 0.02, y0: -0.4, y1: 0.95 })));
    feat.stairs.push({ ids: stairs.map((q) => q.id), low: low.id, high: high.id, ax: qa.x, az: qa.z, y0, H, Lx, fl, N, ux: u.x, uz: u.z, hx, yaw, zone: zi });
    launchDeck(zi, { plain: true });
    return true;
  }

  // ------------------------------------------------------------ the goods lift up through the roof
  function goLiftPiece(c) {
    const f = course.frame(c.s1), u = { x: f.tx, z: f.tz };
    steer = { s: c.s1 - 24, d: 0 };
    flowTo(c.s1 - 19, { still: true, noFlag: true });
    const at = (d) => ({ x: f.x - u.x * d, z: f.z - u.z * d });
    const q = at(9.4);     // the deck one steps on from
    for (let k = 0; k < 12; k++) {
      const dx = q.x - cur.x, dz = q.z - cur.z, D = Math.hypot(dx, dz), v = { x: dx / D, z: dz / D }, gap = D - extentAlong(cur, v.x, v.z) - 2.2;
      if (gap < 0.5) throw new Error('stuck: the goods lift');
      if (gap < 2.0) break;
      const far = gap > 6.2, r = far ? 1.3 : Math.max(1.15, Math.min(1.3, gap * 0.23)), g = far ? 1.6 : Math.max(0.75, Math.min(1.9, (gap - 2 * r) / 2));
      place(k % 2 ? 'tape' : 'bluedrum', () => v, zoneOpts(STORE, { wantTop: Math.max(cur.top - 0.8, Math.min(cur.top + 0.8, course.W(c.s1 - 12) + 17.6 + rr(-0.2, 0.2))), fixedGap: g, r, free: true }));
    }
    steer = null;
    const deck = collider({ shape: 'cyl', r: 2.2, hy: 0.175, x: q.x, y: cur.top + 0.2 - 0.175, z: q.z, zone: STORE, type: 'checkpoint', foot: footAt(q.x, q.z), tint: 1, v: 0.5 });
    if (conflicts([deck])) throw new Error('stuck: the goods lift');
    commit([deck], 'checkpoint', cursorOf(deck));
    markCheckpoint(deck); while (cpNextS <= c.s1 + 6) cpNextS += J.CP_EVERY;
    if (!elevPiece(STORE, c.from + c.h + 3.3 - deck.y - deck.hy, { u, h: 1.9, big: true, period: 15 })) throw new Error('stuck: the goods lift');
    return true;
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

  // ------------------------------------------------------------ a tall box that falls over as you come and is a bridge then
  function topplePiece(zi) {
    const A = lastCol(), u = aimAhead(18), ea = extentAlong(A, u.x, u.z), H = 11.5, hx = 1.7, th = 0.9, top = A.y + A.hy + 0.1, g = 1.2;
    const x0 = A.x + u.x * (ea + g), z0 = A.z + u.z * (ea + g), cx = x0 + u.x * H / 2, cz = z0 + u.z * H / 2;
    if (top - 2 * th < footAt(cx, cz) + 1.0 || !inside(x0 + u.x * H, z0 + u.z * H, 1.8)) return null;
    const c = collider({ shape: 'box', hx, hz: H / 2, hy: th, x: cx, y: top - th, z: cz, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'topple', kind: 'topple', dynamic: true, tx: x0, tz: z0, tfall: 0.95, tint: Math.floor(rnd() * 8), v: rnd() });
    c.bnd = bound(c); c.bnd.y0 = footAt(cx, cz); c.bnd.y1 = top + H + 0.5;
    if (conflicts([c])) return null;
    const st = snap();
    commit([c], 'topple', cursorOf(c));
    feat.topples.push({ id: c.id, x0, z0, y: top - 2 * th, H, ux: u.x, uz: u.z, zone: zi });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: Math.max(top - 1, Math.min(top + 0.6, course.way(sOf(cx, cz) + 9))), fixedGap: 1.4 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ lay it all out
  const doPiece = (pc) => {
    const zi = pc.zone;
    if (pc.k === 'escalator' || pc.k === 'golift') {
      flowTo(pc.s - (pc.k === 'golift' ? 44 : 30), { still: true });
      const st = snap();
      for (let k = 0; ; k++) try { return pc.k === 'golift' ? goLiftPiece(pc.c) : escalatorPiece(pc.c); } catch (e) { if (!/stuck/.test(e.message) || k > 60) throw e; steer = null; restore(st); }
    }
    if (sOf(cur.x, cur.z) > pc.s + 34) return true;    // (the last one ran long: no room for this one)
    steer = { s: pc.s, d: 0 };
    flowTo(pc.s - 13);
    flowTo(pc.s - 4, { still: true });
    steer = null;
    for (let k = 0; k < 9; k++) {
      const st = snap();
      // (no room for it here: a bridge instead)
      if (k === 6) pc = { ...pc, k: 'bridge', len: 13 };
      let ok = null;
      try {
        const W = course.W(sOf(cur.x, cur.z) + 4);
        if (pc.k === 'swing') { launchDeck(zi); ok = swingPiece(pc.n, zi); }
        else if (pc.k === 'zip') {
          const A = launchDeck(zi, { wantTop: Math.max(cur.top - 0.4, Math.min(cur.top + 0.9, Math.max(cur.top + 0.4, W + pc.drop + 1.8))) });
          const l2 = pc.len - k * 2, sB = sOf(A.x, A.z) + l2 + 2, top = A.y + A.hy;
          ok = zipPiece(zi, l2, Math.max(0.9, Math.min(pc.drop, top - course.W(sB) - 1.4)));
        } else if (pc.k === 'bridge') { launchDeck(zi); ok = bridgePiece(zi, pc.len); }
        else if (pc.k === 'ferry') { launchDeck(zi); ok = ferryPiece(zi); }
        else if (pc.k === 'elev') { launchDeck(zi); ok = elevPiece(zi, pc.H); }
        else if (pc.k === 'lift') ok = liftPiece(zi, pc.H);
        else if (pc.k === 'throw') { launchDeck(zi); ok = throwPiece(zi); }
        else if (pc.k === 'springs') { launchDeck(zi); ok = springsPiece(zi, pc.n); }
        else if (pc.k === 'tower') { launchDeck(zi); ok = towerPiece(zi, pc.H, pc.lim); }
        else if (pc.k === 'wheel') { launchDeck(zi); ok = wheelPiece(zi); }
        else if (pc.k === 'line') { launchDeck(zi); ok = linePiece(zi, pc.len); }
        else if (pc.k === 'run') { launchDeck(zi); ok = runPiece(zi, pc.n); }
        else if (pc.k === 'topple') { launchDeck(zi); ok = topplePiece(zi); }
      } catch (e) { if (!/stuck/.test(e.message)) throw e; }
      if (ok) return true;
      restore(st);
      flowTo(sOf(cur.x, cur.z) + 3, { still: true, noFlag: true });
    }
    problems.push(`${pc.k} at s=${pc.s} could not be laid`);
    return false;
  };
  for (const pc of planPieces()) {
    if (pc.k !== 'escalator' && pc.k !== 'golift') flowTo(pc.s - 32);
    const s0 = sOf(cur.x, cur.z), r = doPiece(pc);
    if (opts.verbose > 1) console.log(pc.k, pc.zone, pc.s, r, 'from', s0.toFixed(0), 'to', sOf(cur.x, cur.z).toFixed(0));
  }

  // ------------------------------------------------------------ the sign on the roof: eleven lit letters, each a step higher, and the golden trolley behind them
  {
    const E = S_END - 1, g = course.toWorld(E, 0), goalTop = course.way(E), fr = course.frame(E), u = { x: fr.tx, z: fr.tz }, N = 11, h = 1.4, gap = 1.3, rise = 0.85;
    const d0 = 4.2 + 1.3 + h + (N - 1) * (2 * h + gap), at = (d) => ({ x: g.x - u.x * d, z: g.z - u.z * d }), first = at(d0), top1 = goalTop - 0.7 - rise * (N - 1);
    steer = { s: E - d0 - 14, d: 0 };
    flowTo(E - d0 - 17, { still: true });
    steer = null;
    const st = snap();
    for (let tr = 0; ; tr++) {
      try {
        for (let k = 0; k < 14; k++) {
          const dx = first.x - cur.x, dz = first.z - cur.z, D = Math.hypot(dx, dz), v = { x: dx / D, z: dz / D }, gp = D - extentAlong(cur, v.x, v.z) - h, dy = top1 - cur.top;
          if (gp < 0.5) throw new Error('stuck: the sign');
          if (gp < 2.1 - 0.4 * Math.max(0, dy) && Math.abs(dy) < 1.05) break;
          if (k === 13) throw new Error('stuck: the sign');
          const far = gp > 6.2, r = far ? 1.4 : Math.max(1.05, Math.min(1.3, gp * 0.23)), gg = far ? 1.5 : Math.max(0.75, Math.min(1.9, (gp - 2 * r) / 2));
          place(k % 2 ? 'tank' : 'vent', () => v, zoneOpts(ROOF, { wantTop: Math.max(cur.top - 1.2, Math.min(cur.top + 0.92, top1 + rr(-0.15, 0.1))), fixedGap: gg, r, free: true }));
        }
        break;
      } catch (e) { if (!/stuck/.test(e.message) || tr > 60) throw e; restore(st); }
    }
    for (let k = 0; k < N; k++) {
      const q = at(d0 - k * (2 * h + gap)), top = top1 + k * rise, foot = footAt(q.x, q.z);
      const c = collider({ shape: 'box', hx: h, hz: h, hy: h, x: q.x, y: top - h, z: q.z, yaw: Math.atan2(u.x, u.z), zone: ROOF, type: 'letter', seg: k, foot });
      if (conflicts([c])) throw new Error('stuck: a letter');
      commit([c], 'letter', cursorOf(c)); feat.letters.push(c.id);
      if (k === 0) { markCheckpoint(c); }
    }
    const goal = place('goal', () => u, zoneOpts(ROOF, { wantTop: goalTop, free: true, fixedGap: 1.3 }))[0];
    goal.cp = checkpoints.length;
    checkpoints.push({ id: goal.id, x: goal.x, y: goal.y + goal.hy, z: goal.z, zone: ROOF, nx: 0, nz: 0, goal: true });
  }

  // ------------------------------------------------------------ afterwards
  const goal = cols[checkpoints[checkpoints.length - 1].id];
  for (let i = 0; i + 1 < path.length; i++) {
    const c = cols[path[i].entry];
    if (c.cp >= 0) { const n = cols[path[i + 1].entry]; checkpoints[c.cp].nx = n.kind === 'mover' || n.kind === 'stair' ? n.ax : n.x; checkpoints[c.cp].nz = n.kind === 'mover' || n.kind === 'stair' ? n.az : n.z; }
  }
  // the distance along the route at every step
  const at = (c, end) => (c.kind === 'mover' || c.kind === 'elevator' || c.kind === 'stair' ? { x: end ? c.bx : c.ax, y: (end ? c.by : c.ay) + c.hy, z: end ? c.bz : c.az } : c.kind === 'wheel' ? { x: c.ax, y: c.ay + (end ? c.wr : -c.wr), z: c.az } : c.kind === 'lift' && end ? { x: c.x, y: c.fy1, z: c.z } : { x: c.x, y: c.y + c.hy, z: c.z });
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
    c.s = sOf(x, z); c.zone = marketZoneAt(c.s + (c.kind === 'checkpoint' ? 3 : 0));
  }
  checkpoints.forEach((cp) => { cp.zone = cols[cp.id].zone; });

  // ------------------------------------------------------------ golden trolley tokens: off to the side and in the air
  const alts = [];
  {
    const ir = mulberry32(seed ^ 0x1d01), inAir = [], side = [];
    for (const f of [...ropes.filter((r, i) => i % 3 === 1), ...zips.filter((z, i) => i % 2 === 0)]) {
      if (inAir.length >= 8) break;
      if (f.L !== undefined && f.y !== undefined) inAir.push({ x: f.x + f.ux * 1.2, y: f.y - f.L * 0.98 + 0.4, z: f.z + f.uz * 1.2, air: true, s: f.s });
      else inAir.push({ x: f.ax + (f.bx - f.ax) * 0.55, y: cableY(f, 0.55) - J.ZIP.HANG + 0.9, z: f.az + (f.bz - f.az) * 0.55, air: true, s: f.s0 });
    }
    const want = J.IDOLS - inAir.length, clearOf = (s) => !side.some((o) => Math.abs(o.s - s) < 25);
    for (let k = 0; side.length < want && k < want * 4; k++) {
      const sT = 40 + ((k % want) + 0.5 + (k >= want ? ir() - 0.5 : 0)) * (S_END - 140) / want;
      const cand = [];
      for (let i = 1; i + 1 < path.length; i++) {
        const c = cols[path[i].exit];
        if (!MARKET_STATIC.has(c.type) || c.kind === 'checkpoint' || c.tower || c.belt || ['landing', 'launch', 'run', 'hurdle', 'comb', 'letter'].includes(c.type)) continue;
        if (Math.abs(c.s - sT) < 45 && clearOf(c.s)) cand.push(i);
      }
      let done = false;
      for (let q = 0; q < cand.length * 2 && !done; q++) {
        const i = cand[Math.floor(ir() * cand.length)], c = cols[path[i].exit], f = course.frame(c.s), pr = course.project(c.x, c.z);
        for (let a = 0; a < 8 && !done; a++) {
          const sg = (pr.d > 0 ? -1 : 1) * (a < 5 ? 1 : -1), ang = Math.atan2(f.tx * sg, -f.tz * sg) + (ir() - 0.5) * 1.1, dx = Math.cos(ang), dz = Math.sin(ang);
          const r = 1.1 + ir() * 0.15, e0 = extentAlong(c, dx, dz) + 1.1 + ir() * 0.4 + r, x = c.x + dx * e0, z = c.z + dz * e0, pp = course.project(x, z), zi = marketZoneAt(pp.s);
          const F = course.W(pp.s), top = c.y + c.hy + (ir() - 0.3) * 0.7, type = PLAIN[zi].find((t) => T[t].c && fits(t, top - F));
          if (!type || Math.abs(pp.d) + r > Math.min(18, course.halfW(pp.s) - 4) || !overWater(x, z, r, top)) continue;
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
    if (side.length < want) problems.push(`only ${side.length} of ${want} tokens beside the way`);
    idols.push(...[...inAir, ...side].sort((a, b) => a.s - b.s));
  }

  // ------------------------------------------------------------ what stands on the floor beside the way (solid: nobody walks through a pile of crates)
  const decor = [];
  {
    const dr = mulberry32(seed ^ 0xdec0), nWay = cols.length;
    const free = (x, z, r, y0, y1) => {
      const b = { x, z, r, y0, y1 };
      if (hitsAir({ ...b, y1: y1 + HEADROOM })) return false;
      for (const c of around({ x, z, r: r + 2 })) { const o = c.bnd; if (o.y1 - HEADROOM + 1.4 < y0 || o.y0 > y1 + 0.4) continue; if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r + 0.9) ** 2) return false; }
      return true;
    };
    for (let s = 16; s < S_END - 60; s += 7.5) {
      const zi = marketZoneAt(s), hw = course.halfW(s), climb = CLIMBS.some((c) => s > c.s0 - 12 && s < c.s1 + 8), door = ZONES.some((q, k) => k && Math.abs(q.s0 - s) < 9);
      if (climb || door) continue;
      for (const sg of [-1, 1]) {
        if (dr() < 0.3) continue;
        const lim = Math.min(hw - 5.5, 30), d = sg * (5 + (lim - 5) * dr()), kind = Math.floor(dr() * 6), r = 2.2 + dr() * 1.2, h = 2.6 + dr() * 5.4, p = course.toWorld(s + (dr() - 0.5) * 5, d), F = footAt(p.x, p.z);
        if (Math.abs(d) + r > hw - 2.5 || !free(p.x, p.z, r, F, F + h)) continue;
        const c = collider({ shape: 'cyl', r: r * 0.92, hy: h / 2, x: p.x, y: F + h / 2, z: p.z, kind: 'furn', type: 'decor', noGrab: true, noStand: true, render: false, pattern: PAT.NONE, zone: zi });
        c.bnd = { x: p.x, z: p.z, r, y0: F, y1: F + h };
        add(c); c.s = s;
        decor.push({ id: c.id, x: p.x, y: F, z: p.z, r, h, kind, zone: zi, s, yaw: Math.atan2(p.tx, p.tz) + (dr() - 0.5) * 0.4, v: dr() });
      }
    }
    void nWay;
  }

  course.coverPlatforms(cols.filter((c) => c.type !== 'decor'), air);
  const dynamic = cols.filter((c) => c.dynamic), routeLen = R[R.length - 1], topples = dynamic.filter((c) => c.kind === 'topple');
  // the hanging ones: their cables are solid, out at the edges
  for (const c of cols) if (T[c.type] && T[c.type].sup === 'hang') { const w = (c.shape === 'cyl' ? c.r : c.hx) + 0.06; attach(c, [-1, 1].map((k) => ({ x: k * w, z: 0, r: 0.05, y0: -0.1, y1: 4 }))); }
  if (opts.check && !opts.lax) {
    checkpoints.forEach((k, i) => { const c = cols[k.id]; if (!c || c.cp !== i) problems.push(`flag ${i}: on #${k.id}, not its platform`); });
    if (routeLen < 7000 || routeLen > 8300) problems.push(`the route is ${routeLen.toFixed(0)} m`);
  }
  return {
    map: 'market', colliders: cols, dynamic, checkpoints, cpMap, cpv: 1, path, alts, goal, summitY: goal.y + goal.hy,
    course, routeLen, stepOf, ropes, zips, monkeys: [], holds: new Holds(ropes, zips), fields, idols, dives: [],
    bridges: bridgeList.map((b) => ({ planks: b.ids, ...b })),
    features: { ...feat, goal: { x: goal.x, y: goal.y + goal.hy, z: goal.z } },
    decor, zones: MARKET_ZONES, staticTypes: MARKET_STATIC, problems, backs,
    // the tall boxes fall over as the hero comes near
    near: (p, now) => { for (const c of topples) if (c.crumbleT < 0 && (p.x - c.tx) ** 2 + (p.z - c.tz) ** 2 < 15 * 15 && Math.abs(p.y - c.y) < 9) { c.crumbleT = now; return c; } return null; },
  };
}
