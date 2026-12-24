// THE JUNGLE: the route. One long way across the forest, never far above the
// water: stepping stones, stumps, bamboo and giant leaves, then the treetops
// (branches, nests, the decks of tree houses), the river of animals (turtles,
// crocodiles, hippos to stand on, lily pads, rafts), the gorge with its ruins
// and the lost golden temple. Between them the set pieces: lianas to swing on
// (alone and in chains), zip lines, monkeys that throw you on and rope bridges.
// Built from a fixed seed, like the other maps; the swings and the zip lines
// are laid out by flying the hero along them with the game's own physics.
import { mulberry32 } from '../rng.js';
import { PAT, TAU, PHYS } from '../config.js';
import { collider, extentAlong, boundOf, cursorOf, thinCheckpoints, layDeck, ovalDeck } from '../level.js';
import { createPlayer, placePlayer, stepPlayer, footprintHit, setBounds, setHolds } from '../physics.js';
import { JUNGLE, JS, jungleZoneAt, wayHeight } from './jungleConfig.js';
import { JungleCourse, PLAN } from './jungleCourse.js';
import { Holds, cableY } from './jungleHolds.js';

const J = JUNGLE;
const W = J.WATER;
const HEADROOM = 2.4;
const BED = W - 1.6;
const D2R = Math.PI / 180;

export const JUNGLE_ZONES = [
  { id: 0, key: 'j1', s0: J.ZONES[0].s0, color: 0x9be35a, gap: [1.45, 2.15],
    types: [['rock', 4], ['stump', 3], ['bamboo', 3], ['pole', 2], ['lily', 3], ['leaf', 1], ['mush', 1], ['log', 1]] },
  { id: 1, key: 'j2', s0: J.ZONES[1].s0, color: 0x6fd46a, gap: [1.45, 2.2],
    types: [['branch', 4], ['nest', 3], ['deck', 2], ['fungus', 3], ['leaf', 2], ['mush', 1]] },
  { id: 2, key: 'j3', s0: J.ZONES[2].s0, color: 0x6fc8e8, gap: [1.45, 2.15],
    types: [['wet', 3], ['turtle', 3], ['croc', 2], ['hippo', 2], ['lily', 2], ['root', 2], ['raft', 1], ['log', 1], ['mush', 1]] },
  { id: 3, key: 'j4', s0: J.ZONES[3].s0, color: 0xc8a8ff, gap: [1.45, 2.2],
    types: [['ruin', 4], ['crumble', 2], ['pillar', 2], ['spin', 1], ['glow', 2], ['root', 1]] },
  { id: 4, key: 'j5', s0: J.ZONES[4].s0, color: 0xffd34d, gap: [1.45, 2.2],
    types: [['block', 4], ['statue', 2], ['goldspin', 1], ['slide', 2], ['crumble', 1], ['pillar', 1], ['glow', 1]] },
];
export const jungleZone = (s) => jungleZoneAt(s);

const STATIC_NEXT = { 0: ['rock', 'stump', 'bamboo'], 1: ['branch', 'nest', 'fungus'], 2: ['wet', 'root'], 3: ['ruin', 'pillar'], 4: ['block', 'statue'] };
const SPECIAL = new Set(['log', 'croc', 'raft', 'slide', 'spin', 'goldspin', 'leaf', 'mush', 'glow', 'turtle', 'hippo', 'crumble']);
const BOUNCE = new Set(['leaf', 'mush', 'glow']);
// on the water: the top this far above it
const ON_WATER = { lily: 0.07, log: 0.26, turtle: 0.36, croc: 0.34, hippo: 0.62, raft: 0.32 };
// columns of rock (from the bed) only up to here; higher, the next of the zone's own
const ROCKY = { rock: 5, wet: 4, root: 4.5, stump: 7 };
// what may be a bounce's landing: rises after one (leaf, mushroom)
const BOUNCE_RISE = { leaf: [2.2, 2.8], mush: [3.4, 4.1], glow: [3.4, 4.1] };
const STATICS = new Set(['rock', 'wet', 'root', 'stump', 'pole', 'bamboo', 'branch', 'nest', 'deck', 'fungus', 'ruin', 'pillar', 'block', 'statue', 'checkpoint', 'goal', 'stair', 'launch', 'landing']);
export const JUNGLE_STATIC = STATICS;

// The pieces of the way, by where they start along it.
//   swing n: n lianas one after another; zip: a zip line (len, drop);
//   monkey: a monkey throws you on (rise); bridge: a rope bridge (len)
const PIECES0 = [
  { s: 52, k: 'swing', n: 1 },
  { s: 118, k: 'bridge', len: 12 },
  { s: 186, k: 'monkey', rise: 0.4 },
  { s: 262, k: 'swing', n: 1 },
  { s: 352, k: 'zip', len: 30, drop: 2.6 },
  { s: 436, k: 'swing', n: 2 },
  { s: 540, k: 'monkey', rise: 3.2 },
  { s: 662, k: 'bridge', len: 15 },
  { s: 712, k: 'zip', len: 34, drop: 2.2 },
  { s: 770, k: 'swing', n: 3 },
  { s: 836, k: 'monkey', rise: 1.0 },
  { s: 878, k: 'bridge', len: 13 },
  { s: 930, k: 'bigzip' },
  { s: 1080, k: 'swing', n: 1 },
  { s: 1170, k: 'monkey', rise: 0.6 },
  { s: 1250, k: 'swing', n: 2 },
  { s: 1340, k: 'bridge', len: 12 },
  { s: 1410, k: 'swing', n: 1 },
  { s: 1566, k: 'swing', n: 2 },
  { s: 1646, k: 'bridge', len: 17 },
  { s: 1726, k: 'monkey', rise: 2.6 },
  { s: 1806, k: 'swing', n: 3 },
  { s: 1906, k: 'bridge', len: 14 },
  { s: 2062, k: 'swing', n: 2 },
  { s: 2150, k: 'monkey', rise: 3.0 },
  { s: 2226, k: 'zip', len: 30, drop: 2.0 },
  { s: 2296, k: 'swing', n: 1 },
];
// The way is now 2.25 times as long (JS): the pieces stand where they stood
// on the first plan, and more of the same zone's kind go in between, so the
// lianas, the monkeys, the bridges and the zip lines come as often as before.
const EXTRA = {
  0: [{ k: 'swing', n: 1 }, { k: 'monkey', rise: 0.5 }, { k: 'bridge', len: 12 }, { k: 'swing', n: 2 }],
  1: [{ k: 'swing', n: 2 }, { k: 'bridge', len: 14 }, { k: 'monkey', rise: 1.0 }, { k: 'zip', len: 30, drop: 2.4 }, { k: 'swing', n: 1 }],
  2: [{ k: 'swing', n: 1 }, { k: 'monkey', rise: 0.6 }, { k: 'bridge', len: 12 }, { k: 'swing', n: 2 }],
  3: [{ k: 'swing', n: 2 }, { k: 'bridge', len: 14 }, { k: 'monkey', rise: 2.0 }, { k: 'swing', n: 1 }],
  4: [{ k: 'swing', n: 1 }, { k: 'monkey', rise: 2.2 }, { k: 'zip', len: 30, drop: 2.0 }, { k: 'bridge', len: 13 }],
};
const PIECES = (() => {
  const base = PIECES0.map((p) => ({ ...p, s: Math.round(JS(p.s)) }));
  const out = [], used = [0, 0, 0, 0, 0];
  for (let i = 0; i < base.length; i++) {
    const a = base[i], b = base[i + 1];
    out.push(a);
    // (none between the big zip line and the river it comes down to)
    if (!b || a.k === 'bigzip') continue;
    const n = Math.floor((b.s - a.s) / 95);
    for (let k = 1; k < n; k++) {
      const s = Math.round(a.s + ((b.s - a.s) * k) / n), z = jungleZoneAt(s), list = EXTRA[z];
      out.push({ ...list[used[z]++ % list.length], s });
    }
  }
  return out;
})();
const STAIRS_S = J.S_END - 34;

function bound(c) {
  const b = boundOf(c);
  if (c.kind === 'sway') b.r += c.swayA + 0.05;
  if (c.kind === 'dive' || c.kind === 'sink') b.y0 -= 2;
  // what holds it up (a column, a trunk, stilts) reaches the water
  b.y0 = Math.min(b.y0, BED);
  return b;
}

// The game uses one fixed layout (JUNGLE.SEED, checked by test/reach.mjs);
// should a change ever make it fail to build, the next seeds are tried.
export function generateJungle(opts = {}) {
  const t0 = Date.now();
  let err;
  for (let k = 0; k < 6; k++) {
    try {
      const L = buildJungle((J.SEED + k * 0x9e37) >>> 0, opts);
      L.genMs = Date.now() - t0;
      return L;
    } catch (e) {
      err = err || e;
      if (opts.verbose) console.log('jungle seed', k, e.message);
    } finally {
      setHolds(null); setBounds(null);
    }
  }
  throw err;
}

const NOBOUNDS = () => {};

// Fly a bot along a set piece with the game's physics: run from `from` along
// (ux, uz), jump at the edge; on a liana let go once it has swung `thr`
// forward (the stick held forward all the while, as a player does); on a zip
// line ride it. Returns the points flown through and what was caught.
function flyBot(holds, cols, from, ux, uz, thr, o = {}) {
  setHolds(holds); setBounds(NOBOUNDS);
  const top = from.y + from.hy;
  const sx = o.sx !== undefined ? o.sx : from.x, sz = o.sz !== undefined ? o.sz : from.z;
  const p = createPlayer(sx, top, sz);
  placePlayer(p, sx, top, sz);
  const inp = { mx: 0, mz: 0, jumpPressed: false, jumpHeld: false };
  const all = [], after = [], caught = [];
  let jumped = false, t = 0, released = 0, zipped = false;
  const stick = o.stick === undefined ? 1 : o.stick;
  while (t < (o.maxT || 8)) {
    // the stick: all the way to the jump, then as asked (once on a rope or a line)
    const k = caught.length || zipped ? stick : 1;
    inp.mx = ux * k; inp.mz = uz * k;
    if (p.hold) {
      if (p.hold.kind === 'swing' && p.hold.w > 0 && p.hold.th >= thr && p.hold.t > 0.13) inp.jumpPressed = true;
      if (p.hold.kind === 'zip') { inp.mx = 0; inp.mz = 0; }
    } else if (!p.hold && p.grounded && !jumped && !o.walk) {
      if (!footprintHit(p.ground, p.x + ux * 0.25, p.z + uz * 0.25, 0)) { inp.jumpPressed = true; jumped = true; }
    }
    if (o.walk && p.grounded && p.ground === from) inp.mx = ux, inp.mz = uz;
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
    if (p.y < W - 0.5) break;
  }
  setHolds(null); setBounds(null);
  return { all, after, caught, released, zipped, p };
}
// where a flight comes down through the height y: { x, z } or null
function landAt(pts, y) {
  let up = false;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (b.vy > 0) up = true;
    if ((up || b.vy < 0) && b.vy <= 0 && a.y >= y && b.y < y) {
      const k = (a.y - y) / Math.max(1e-6, a.y - b.y);
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, i };
    }
  }
  return null;
}

// A wide static box (a stair, a block) and another platform: the circles
// round them meet, but do the box itself and the other's circle?
function boxClear(p, c) {
  const still = (q) => q.shape === 'box' && !q.dynamic && q.kind !== 'mover' && q.kind !== 'sway';
  const test = (box, o) => {
    const dx = o.x - box.x, dz = o.z - box.z;
    const cs = Math.cos(box.yaw), sn = Math.sin(box.yaw);
    const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
    const ex = Math.max(0, Math.abs(lx) - box.hx), ez = Math.max(0, Math.abs(lz) - box.hz);
    const r = o.r + 0.5;
    return ex * ex + ez * ez >= r * r;
  };
  const bp = p.bnd || bound(p), bc = c.bnd;
  if (still(p) && still(c)) return boxesApart(p, c, 0.5);
  if (still(p) && test(p, bc)) return true;
  if (still(c) && test(c, bp)) return true;
  return false;
}

// two boxes seen from above: is there a gap of at least m between them? (separating axes)
function boxesApart(a, b, m) {
  const ax = [[Math.cos(a.yaw), -Math.sin(a.yaw)], [Math.sin(a.yaw), Math.cos(a.yaw)]];
  const bx = [[Math.cos(b.yaw), -Math.sin(b.yaw)], [Math.sin(b.yaw), Math.cos(b.yaw)]];
  // local x of a box is (cs, -sn) in world, local z is (sn, cs) (as in physics' footprint)
  const axesA = [[ax[0][0], ax[0][1]], [ax[1][0], ax[1][1]]], axesB = [[bx[0][0], bx[0][1]], [bx[1][0], bx[1][1]]];
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [ux, uz] of [...axesA, ...axesB]) {
    const ra = a.hx * Math.abs(axesA[0][0] * ux + axesA[0][1] * uz) + a.hz * Math.abs(axesA[1][0] * ux + axesA[1][1] * uz);
    const rb = b.hx * Math.abs(axesB[0][0] * ux + axesB[0][1] * uz) + b.hz * Math.abs(axesB[1][0] * ux + axesB[1][1] * uz);
    if (Math.abs(dx * ux + dz * uz) >= ra + rb + m) return true;
  }
  return false;
}

function buildJungle(seed, opts) {
  const rnd = mulberry32(seed);
  const rr = (a, b) => a + (b - a) * rnd();
  const course = new JungleCourse();
  const cols = [], checkpoints = [], path = [], ropes = [], zips = [], monkeys = [], bridgeList = [], idols = [], air = [];
  const add = (c) => { c.id = cols.length; c.bnd = bound(c); cols.push(c); return c; };
  const sOf = (x, z) => course.project(x, z).s;
  const problems = [];

  add(collider({ shape: 'box', hx: 3000, hy: 0.5, hz: 3000, x: 0, y: -80, z: 0, kind: 'ground', pattern: PAT.NONE, render: false }));

  // ------------------------------------------------------------ the air the hero flies through (kept clear)
  const AG = 6, airCells = new Map();
  const akey = (i, j) => i * 100003 + j;
  const reserve = (pts) => {
    for (let k = 0; k < pts.length; k += 3) {
      const q = pts[k];
      const key = akey(Math.floor(q.x / AG), Math.floor(q.z / AG));
      if (!airCells.has(key)) airCells.set(key, []);
      airCells.get(key).push(q);
      if (k % 12 === 0) air.push({ x: q.x, z: q.z, r: 1.2 });
    }
  };
  const hitsAir = (b) => {
    const i0 = Math.floor((b.x - b.r - 1) / AG), i1 = Math.floor((b.x + b.r + 1) / AG);
    const j0 = Math.floor((b.z - b.r - 1) / AG), j1 = Math.floor((b.z + b.r + 1) / AG);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const list = airCells.get(akey(i, j));
      if (!list) continue;
      for (const q of list) {
        if (q.y + PHYS.HEIGHT + 0.2 < b.y0 || q.y > b.y1 - HEADROOM + 0.4) continue;
        const dx = q.x - b.x, dz = q.z - b.z, rq = b.r + 0.6;
        if (dx * dx + dz * dz < rq * rq) return true;
      }
    }
    return false;
  };
  // do the points of a new flight pass through anything already there?
  const airBlocked = (pts, skip) => {
    for (let k = 0; k < pts.length; k += 2) {
      const q = pts[k];
      for (const c of cols) {
        if (c.kind === 'ground' || skip.has(c.id)) continue;
        const o = c.bnd;
        if (q.y + PHYS.HEIGHT + 0.1 < o.y0 || q.y > o.y1 - HEADROOM + 0.15) continue;
        const dx = q.x - o.x, dz = q.z - o.z, rq = o.r + 0.45;
        if (dx * dx + dz * dz < rq * rq) return true;
      }
    }
    return false;
  };

  // ------------------------------------------------------------ the start: the camp's deck
  const f0 = course.frame(0);
  const yaw0 = Math.atan2(f0.tx, f0.tz);
  const startTop = wayHeight(0);
  const sp = course.toWorld(0, 0);
  const start = add(collider({
    shape: 'cyl', r: 3.2, hy: 0.3, x: sp.x, y: startTop - 0.3, z: sp.z,
    kind: 'checkpoint', type: 'camp', cp: 0, zone: 0, pattern: PAT.CHECK,
  }));
  checkpoints.push({ id: start.id, x: start.x, y: startTop, z: start.z, zone: 0, nx: 0, nz: 0 });
  path.push({ ids: [start.id], type: 'checkpoint', entry: start.id, exit: start.id });

  let cur = cursorOf(start);
  let curIds = new Set([start.id]);
  let prevSpecial = false, afterBounce = null, count = 0, steps = 0;
  let cpNextS = J.CP_EVERY;

  const conflicts = (parts, extraSkip) => {
    for (const p of parts) {
      const b = p.bnd || bound(p);
      for (const c of cols) {
        if (c.kind === 'ground' || curIds.has(c.id) || (extraSkip && extraSkip.has(c.id))) continue;
        const o = c.bnd;
        if (b.y0 >= o.y1 || o.y0 >= b.y1) continue;
        const dx = b.x - o.x, dz = b.z - o.z, rq = b.r + o.r + 0.5;
        if (dx * dx + dz * dz < rq * rq && !boxClear(p, c)) return true;
      }
      if (hitsAir(b)) return true;
    }
    return false;
  };
  const commit = (parts, type, cursor, entry, exit, extra) => {
    for (const p of parts) { add(p); if (!p.type) p.type = type; }
    const ids = parts.map((p) => p.id);
    path.push(Object.assign({ ids, type, entry: entry !== undefined ? entry.id : ids[0], exit: exit !== undefined ? exit.id : ids[ids.length - 1] }, extra || {}));
    prevSpecial = SPECIAL.has(type);
    afterBounce = BOUNCE.has(type) ? type : null;
    cur = cursor;
    curIds = new Set(ids);
    if (++count > 4000) throw new Error('jungle too long');
    return parts;
  };
  const markCheckpoint = (c) => {
    c.kind = 'checkpoint'; c.pattern = PAT.CHECK; c.cp = checkpoints.length;
    checkpoints.push({ id: c.id, x: c.x, y: c.y + c.hy, z: c.z, zone: c.zone, nx: 0, nz: 0 });
  };

  // ------------------------------------------------------------ one platform
  function build(type, dir, o) {
    const zi = o.zone;
    const sCur = sOf(cur.x, cur.z);
    const e0 = extentAlong(cur, dir.x, dir.z);
    const yaw = Math.atan2(dir.x, dir.z);
    const fr = course.frame(sCur);
    const along = dir.x * fr.tx + dir.z * fr.tz;
    const sEst = sCur + (e0 + 2.6) * along;
    const way = o.wantTop !== undefined ? o.wantTop : wayHeight(sEst + 3);
    // the water's own: only near it, and not a long way down to them
    if (ON_WATER[type] !== undefined && (way > 2.3 || cur.top - (W + ON_WATER[type]) > 1.55 || o.wantTop !== undefined)) type = STATIC_NEXT[zi][0];
    if (ROCKY[type] !== undefined && way > ROCKY[type]) type = zi === 0 ? (rnd() < 0.5 ? 'bamboo' : 'pole') : STATIC_NEXT[zi][0];
    // a bounce only where the way goes up
    if (BOUNCE.has(type) && !afterBounce && (wayHeight(sEst + 10) - cur.top < -1.0 || o.wantTop !== undefined)) type = STATIC_NEXT[zi][0];
    let shape = 'cyl', r = 1, hx = 1, hz = 1;
    switch (type) {
      case 'rock': r = o.tutorial ? rr(1.6, 1.9) : rr(1.3, 1.65); break;
      case 'wet': r = rr(1.3, 1.6); break;
      case 'root': r = rr(1.15, 1.4); break;
      case 'stump': r = rr(1.0, 1.25); break;
      case 'pole': r = rr(0.78, 0.92); break;
      case 'lily': r = rr(1.4, 1.7); break;
      case 'leaf': r = rr(1.05, 1.25); break;
      case 'mush': case 'glow': r = rr(0.95, 1.1); break;
      case 'nest': r = rr(1.3, 1.6); break;
      case 'deck': case 'launch': r = rr(1.9, 2.2); break;
      case 'fungus': r = rr(1.05, 1.3); break;
      case 'turtle': r = rr(1.2, 1.4); break;
      case 'crumble': r = rr(1.15, 1.35); break;
      case 'pillar': r = rr(0.85, 1.0); break;
      case 'statue': r = rr(1.0, 1.2); break;
      case 'spin': case 'goldspin': r = rr(1.55, 1.8); break;
      case 'checkpoint': r = 2.4; break;
      case 'goal': r = 5.5; break;
      case 'bamboo': shape = 'box'; hx = 1.25; hz = rr(1.3, 1.5); break;
      case 'branch': shape = 'box'; hx = 0.55; hz = rr(2.2, 3.1); break;
      case 'log': shape = 'box'; hx = 0.45; hz = rr(1.9, 2.5); break;
      case 'croc': shape = 'box'; hx = 0.6; hz = 2.0; break;
      case 'hippo': shape = 'box'; hx = 1.15; hz = 1.65; break;
      case 'raft': shape = 'box'; hx = 1.35; hz = 1.5; break;
      case 'ruin': case 'block': shape = 'box'; hx = rr(1.2, 1.55); hz = rr(1.2, 1.55); break;
      case 'slide': shape = 'box'; hx = 1.25; hz = 1.25; break;
      case 'stair': shape = 'box'; hx = 3.2; hz = 0.95; break;
      default: throw new Error('jungle type ' + type);
    }
    if (o.r && shape === 'cyl' && type !== 'checkpoint' && type !== 'goal') r = o.r;
    const ext = shape === 'cyl' ? r : hz;
    // height: towards the way's height, a step at a time
    let top;
    const riseMax = type === 'pole' || type === 'pillar' ? 0.9 : 1.0, dropMax = 1.5;
    if (ON_WATER[type] !== undefined) top = W + ON_WATER[type];
    else if (o.wantTop !== undefined) top = o.wantTop;
    else if (afterBounce) {
      // a bounce always goes up: to a perch above the way, and on from there step by step down
      const k = BOUNCE_RISE[afterBounce];
      top = cur.top + rr(k[0], k[1]);
    } else {
      const want = way + rr(-0.35, 0.35);
      top = Math.max(cur.top - dropMax, Math.min(cur.top + riseMax, want));
    }
    if (top - cur.top < -dropMax - 0.01 && !afterBounce) return null;
    const rise = top - cur.top;
    let g0 = o.gap0, g1 = o.gap1;
    if (o.tutorial) { g0 = 1.1; g1 = 1.7; }
    if (type === 'checkpoint' || type === 'goal' || type === 'stair') g1 = Math.min(g1, 1.8);
    let gmax;
    // a leaf throws you less high than a mushroom: a little less far from it, or a slower hero falls short
    if (afterBounce) { g0 = 0.8; gmax = afterBounce === 'leaf' ? 1.55 : 1.8; }
    else if (rise >= 0) gmax = Math.min(g1, 2.5 - 0.55 * rise);
    else gmax = Math.min(g1 + 0.3, 2.5 - 0.25 * rise, 2.7);
    if (type === 'pole' || type === 'pillar' || type === 'statue') gmax -= 0.2;
    if (type === 'branch' || type === 'log' || type === 'croc') gmax -= 0.1;
    if (cur.slip) gmax -= 0.4;
    if (cur.small) gmax -= 0.15;
    const gap = o.fixedGap !== undefined ? o.fixedGap : rr(Math.max(0.6, Math.min(g0, gmax)), Math.max(0.6, gmax));
    const dd = e0 + gap + ext;
    const ax = cur.x + dir.x * dd, az = cur.z + dir.z * dd;
    const pa = course.project(ax, az);
    const side = shape === 'cyl' ? r : Math.hypot(hx, hz);
    if (!o.free && Math.abs(pa.d) + side > course.halfW(pa.s) - 1.2) return null;
    if (pa.s < -4) return null;
    if (o.forward && pa.s < sCur + 0.4) return null;
    const parts = [];
    let cursor;
    const base = { zone: zi, yaw: shape === 'box' ? yaw : 0 };
    const column = (t) => ({ hy: (t - BED) / 2, y: (t + BED) / 2 });
    switch (type) {
      case 'rock': case 'wet': case 'root': case 'stump': case 'pole': case 'ruin': case 'pillar':
      case 'block': case 'statue': case 'checkpoint': case 'goal': case 'stair': {
        // a column from the bed (rock, a trunk, a carved pillar, a block of the temple)
        const v = column(top);
        const c = collider({ ...base, shape, r, hx, hz, hy: v.hy, x: ax, y: v.y, z: az, slip: type === 'wet' ? 0.5 : 0 });
        if (type === 'checkpoint') { c.kind = 'checkpoint'; c.pattern = PAT.CHECK; }
        if (type === 'goal') { c.kind = 'goal'; c.pattern = PAT.GOAL; }
        if (type === 'pole' || type === 'stump' || type === 'pillar' || type === 'statue') c.small = true;
        parts.push(c); cursor = cursorOf(c); cursor.slip = c.slip; cursor.small = c.small;
        break;
      }
      case 'bamboo': case 'branch': case 'nest': case 'deck': case 'fungus': case 'launch': {
        // held up by stilts, a trunk, a tree (drawn)
        const hy = type === 'branch' ? 0.3 : type === 'nest' ? 0.35 : 0.22;
        const c = collider({ ...base, shape, r, hx, hz, hy, x: ax, y: top - hy, z: az });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'lily': {
        const k = J.SINK;
        const c = collider({ ...base, shape, r, hy: 0.04, x: ax, y: top - 0.04, z: az, kind: 'sink', dynamic: true, pattern: PAT.CRUMBLE, sinkDelay: k.DELAY, sinkV: 0.16, sinkBack: 4, wl: W });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'crumble': {
        const v = column(top);
        const c = collider({ ...base, shape, r, hy: 0.35, x: ax, y: top - 0.35, z: az, kind: 'crumble', dynamic: true, pattern: PAT.CRUMBLE, crDelay: J.CRUMBLE.DELAY, crBack: J.CRUMBLE.BACK, foot: v });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'leaf': case 'mush': case 'glow': {
        const c = collider({ ...base, shape, r, hy: 0.18, x: ax, y: top - 0.18, z: az, kind: 'bounce', pattern: PAT.BOUNCE, bounceV: type === 'leaf' ? J.LEAF_V : 0 });
        if (!c.bounceV) delete c.bounceV;
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'spin': case 'goldspin': {
        const v = column(top);
        const omega = (rnd() < 0.5 ? -1 : 1) * rr(0.5, 0.8);
        const c = collider({ ...base, shape, r, hy: 0.25, x: ax, y: top - 0.25, z: az, kind: 'spin', dynamic: true, omega, foot: v });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'turtle': case 'hippo': {
        const T = J.TURTLE;
        const hy = type === 'hippo' ? 0.5 : 0.25;
        const period = type === 'hippo' ? rr(11, 14) : rr(T.PERIOD[0], T.PERIOD[1]);
        const c = collider({
          ...base, shape, r, hx, hz, hy, x: ax, y: top - hy, z: az, kind: 'dive', dynamic: true,
          period, phase: rnd() * period, under: type === 'hippo' ? 2.6 : T.UNDER, warnT: T.WARN, depth: T.DEPTH + hy, wl: W,
        });
        parts.push(c); cursor = cursorOf(c); cursor.small = type === 'turtle'; break;
      }
      case 'log': case 'croc': case 'raft': case 'slide': {
        if (type !== 'slide' && along < 0.8) return null;
        const L = type === 'log' ? rr(3.5, 5) : type === 'croc' ? rr(4, 5.5) : type === 'raft' ? rr(6, 9) : rr(3.2, 4.2);
        const bx = ax + dir.x * L, bz = az + dir.z * L;
        const pb = course.project(bx, bz);
        if (!o.free && Math.abs(pb.d) + side > course.halfW(pb.s) - 1.2) return null;
        const hy = type === 'slide' ? 0.3 : type === 'raft' ? 0.25 : 0.3, y = top - hy;
        const period = type === 'log' ? rr(7, 9) : type === 'croc' ? rr(6.5, 8.5) : type === 'raft' ? rr(11, 14) : rr(4.5, 6);
        const c = collider({
          ...base, shape, hx, hz, hy, x: ax, y, z: az, kind: 'mover', dynamic: true,
          ax, ay: y, az, bx, by: y, bz, period, phase: rnd() * TAU, wl: W,
          bob: type === 'slide' ? 0 : type === 'raft' ? 0.02 : 0.03, roll: type === 'log' ? 0.05 : type === 'raft' ? 0.025 : 0,
        });
        if (type === 'slide') c.foot = column(top);
        parts.push(c);
        cursor = { x: bx, z: bz, top, shape: 'box', hx, hz, r: hz, yaw };
        break;
      }
    }
    return { parts, cursor, type };
  }

  function place(type, dirFn, o) {
    for (let attempt = 0; attempt < 20; attempt++) {
      let t = type;
      if (attempt >= 12 && !['checkpoint', 'goal', 'launch', 'stair'].includes(t)) t = STATIC_NEXT[o.zone][attempt % STATIC_NEXT[o.zone].length];
      const dir = dirFn(attempt);
      const cand = build(t, dir, o);
      if (cand && !conflicts(cand.parts)) return commit(cand.parts, cand.type, cand.cursor);
    }
    const ps = course.project(cur.x, cur.z);
    let why = '';
    if (opts.verbose) {
      const cand = build(type, dirFn(0), o);
      if (!cand) why = ' build=null';
      else for (const p of cand.parts) {
        const b = p.bnd || bound(p);
        if (hitsAir(b)) why += ' air';
        for (const c of cols) {
          if (c.kind === 'ground' || curIds.has(c.id)) continue;
          const q = c.bnd;
          if (b.y0 >= q.y1 || q.y0 >= b.y1) continue;
          const dx = b.x - q.x, dz = b.z - q.z, rq = b.r + q.r + 0.5;
          if (dx * dx + dz * dz < rq * rq) why += ` #${c.id}:${c.type}@s${sOf(c.x, c.z).toFixed(0)},y${q.y0.toFixed(1)}-${q.y1.toFixed(1)}`;
        }
      }
    }
    throw new Error(`jungle generation got stuck at s=${ps.s.toFixed(1)} d=${ps.d.toFixed(1)} top=${cur.top.toFixed(2)} way=${wayHeight(ps.s).toFixed(2)} hw=${course.halfW(ps.s).toFixed(1)} (${type})${why}`);
  }

  // ------------------------------------------------------------ the way weaves across the water
  const phi = rnd() * TAU;
  let steer = null;
  const weave = (s) => {
    const hw = course.halfW(s);
    const A = Math.max(0, Math.min(hw - 5, 11)) * 0.7;
    let d = A * Math.sin(TAU * s / 74 + phi) + A * 0.3 * Math.sin(TAU * s / 31 + phi * 2);
    if (steer) {
      const k = Math.max(0, Math.min(1, (s - (steer.s - 30)) / 24));
      d += (steer.d - d) * k * k * (3 - 2 * k);
    }
    return d;
  };
  const flowDir = (ahead = 4.5) => (attempt) => {
    const pr = course.project(cur.x, cur.z);
    const aim = course.toWorld(pr.s + ahead, weave(pr.s + ahead));
    let a = Math.atan2(aim.z - cur.z, aim.x - cur.x) + (rnd() - 0.5) * 0.55;
    if (attempt) a += (attempt % 2 ? 1 : -1) * Math.min(5, Math.ceil(attempt / 2)) * 0.28;
    return { x: Math.cos(a), z: Math.sin(a) };
  };
  const zoneOpts = (zi, extra = {}) => ({ zone: zi, gap0: JUNGLE_ZONES[zi].gap[0], gap1: JUNGLE_ZONES[zi].gap[1], ...extra });
  const pick = (list) => {
    let total = 0;
    for (const [, w] of list) total += w;
    let t = rnd() * total;
    for (const [n, w] of list) { t -= w; if (t <= 0) return n; }
    return list[list.length - 1][0];
  };
  let backtracks = 0;
  const snap = () => ({ cur, curIds, prevSpecial, afterBounce, ncols: cols.length, ncp: checkpoints.length, npath: path.length, cpNextS, steps });
  const restore = (st) => {
    cols.length = st.ncols; checkpoints.length = st.ncp; path.length = st.npath;
    cur = st.cur; curIds = st.curIds; prevSpecial = st.prevSpecial; afterBounce = st.afterBounce; cpNextS = st.cpNextS; steps = st.steps;
  };
  function flowTo(sEnd, opt = {}) {
    const stack = [];
    for (;;) {
      if (sOf(cur.x, cur.z) >= sEnd && !afterBounce) return;
      stack.push(snap());
      try { flowStep(opt); } catch (e) {
        if (!/stuck/.test(e.message) || stack.length < 2 || ++backtracks > 600) throw e;
        const back = Math.min(stack.length, 1 + Math.floor(rnd() * 3));
        const st = stack[stack.length - back];
        stack.length -= back;
        restore(st);
      }
    }
  }
  function flowStep(opt) {
    const s = sOf(cur.x, cur.z);
    const zi = jungleZoneAt(s);
    if (s >= cpNextS - 0.01 && !afterBounce && !opt.noFlag) {
      const zc = jungleZoneAt(s + 3);
      const parts = place('checkpoint', flowDir(), zoneOpts(zc, { forward: true }));
      markCheckpoint(parts[0]);
      while (cpNextS <= s + 3) cpNextS += J.CP_EVERY;
      return;
    }
    const tutorial = steps < 6;
    let type;
    if (tutorial) type = 'rock';
    else if (prevSpecial) { const l = STATIC_NEXT[zi]; type = l[Math.floor(rnd() * l.length)]; }
    else type = pick(opt.types || JUNGLE_ZONES[zi].types);
    if (opt.noMove && (type === 'log' || type === 'croc' || type === 'raft' || type === 'slide' || BOUNCE.has(type))) type = STATIC_NEXT[zi][0];
    place(type, flowDir(), zoneOpts(zi, { tutorial, forward: true }));
    steps++;
  }

  // the direction of the way from here to some metres ahead (on its centre line, or `d` off it)
  const aimAhead = (ahead, d = 0) => {
    const pr = course.project(cur.x, cur.z);
    const q = course.toWorld(pr.s + ahead, d);
    const dx = q.x - cur.x, dz = q.z - cur.z, l = Math.hypot(dx, dz) || 1;
    return { x: dx / l, z: dz / l };
  };
  // a launch deck for a set piece (a flag, when one is due soon)
  function launchDeck(zi, o = {}) {
    const s = sOf(cur.x, cur.z);
    const flag = s + 18 >= cpNextS;
    const parts = place(flag ? 'checkpoint' : 'launch', flowDir(3), zoneOpts(zi, { forward: true, noBounce: true, ...o }));
    if (flag) { markCheckpoint(parts[0]); while (cpNextS <= s + 18) cpNextS += J.CP_EVERY; }
    else parts[0].type = 'launch';
    return parts[0];
  }

  // ------------------------------------------------------------ set piece: lianas
  function swingPiece(n, zi) {
    const no = (w) => { if (opts.verbose) (opts.why || (opts.why = [])).push('swing' + n + ':' + w); return null; };
    const A = cols[path[path.length - 1].exit];
    const sA = sOf(A.x, A.z);
    const u = aimAhead(12 + 6 * n);
    const Atop = A.y + A.hy;
    const ropesHere = [];
    const hold = new Holds(ropesHere, []);
    const simCols = [cols[0], A];
    const ea = extentAlong(A, u.x, u.z);
    // the first liana: a short jump out from the deck
    let L = rr(5.6, 6.4);
    let px = A.x + u.x * (ea + 1.45), pz = A.z + u.z * (ea + 1.45), ye = Atop + 1.9;
    const nextId = () => 10000 + ropes.length + ropesHere.length;
    ropesHere.push({ id: nextId(), x: px, y: ye + L, z: pz, L, ux: u.x, uz: u.z });
    for (let k = 1; k < n; k++) {
      // the next liana where the flight from this one starts to come down
      const f = flyBot(hold, simCols, A, u.x, u.z, 32 * D2R);
      if (f.caught.length < k || f.released < k) return no('1');
      const i = f.after.findIndex((q) => q.vy < -0.8);
      if (i < 0) return no('2');
      const q = f.after[i];
      L = rr(5.4, 6.4);
      const hand = q.y + J.SWING.HAND;
      ye = hand - 1.25;
      ropesHere.push({ id: nextId(), x: q.x, y: ye + L, z: q.z, L, ux: u.x, uz: u.z });
    }
    // where the last flight comes down, for a few ways of letting go
    const tries = [24, 32, 40].map((a) => flyBot(hold, simCols, A, u.x, u.z, a * D2R));
    tries.push(flyBot(hold, simCols, A, u.x, u.z, 32 * D2R, { stick: 0 }));
    if (tries.some((f) => f.caught.length < n)) {
      if (opts.verbose && !opts.dumped) {
        opts.dumped = 1;
        const f = tries[0];
        console.log('A', A.x.toFixed(2), Atop.toFixed(2), A.z.toFixed(2), A.shape, A.r, A.hx, A.hz, 'u', u.x.toFixed(2), u.z.toFixed(2), 'rope', JSON.stringify(ropesHere[0]));
        for (let i = 0; i < f.all.length; i += 6) { const q = f.all[i]; console.log(i, q.x.toFixed(2), q.y.toFixed(2), q.z.toFixed(2), q.vy.toFixed(2), q.hold); }
        console.log('caught', f.caught, 'grounded', f.p.grounded, f.p.ground && f.p.ground.id);
      }
      return no('3');
    }
    const last = ropesHere[n - 1];
    // the landing deck: a step down from where the hands let go
    const sB = sOf(last.x, last.z) + 7;
    const relFeet = tries[1].all[tries[1].all.length - tries[1].after.length - 1] || tries[1].after[0];
    let Btop = Math.max(W + 0.9, Math.min(relFeet.y - 0.6, Math.max(wayHeight(sB), relFeet.y - 2.6)));
    const lands = tries.map((f) => landAt(f.after, Btop));
    if (lands.some((l) => !l)) return no('4');
    const dist = lands.map((l) => (l.x - last.x) * u.x + (l.z - last.z) * u.z);
    const near = Math.min(...dist), far = Math.max(...dist);
    let a0 = near - 1.1, a1 = far + 1.5;
    if (a1 - a0 > 9) { const mid = dist[1]; a0 = Math.max(a0, mid - 3.6); a1 = a0 + 9; }
    if (a1 - a0 < 4.8) { const m = (a0 + a1) / 2; a0 = m - 2.4; a1 = m + 2.4; }
    const cx = last.x + u.x * (a0 + a1) / 2, cz = last.z + u.z * (a0 + a1) / 2;
    const hz = (a1 - a0) / 2, hx = rr(1.45, 1.7);
    const B = collider({ shape: 'box', hx, hz, hy: 0.25, x: cx, y: Btop - 0.25, z: cz, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'landing' });
    const pb = course.project(cx, cz);
    if (Math.abs(pb.d) + Math.hypot(hx, hz) > course.halfW(pb.s) - 0.8) return no('5');
    B.bnd = bound(B);
    const skip = new Set([A.id]);
    if (conflicts([B])) return no('6');
    const flown = tries.flatMap((f) => f.all);
    if (airBlocked(flown.filter((q) => q.y > Btop + 0.3 || Math.hypot(q.x - cx, q.z - cz) > hz + 1), skip)) return no('7');
    // check it, with the deck there
    const check = [24, 32, 40].map((a) => flyBot(hold, [cols[0], A, B], A, u.x, u.z, a * D2R));
    if (check.filter((f) => f.p.grounded && f.p.ground === B).length < 3) return no('8');
    for (const r of ropesHere) { r.zone = zi; r.s = sOf(r.x, r.z); ropes.push(r); }
    reserve(flown);
    commit([B], 'landing', cursorOf(B), undefined, undefined, { via: { kind: 'swing', ropes: ropesHere.map((r) => r.id) } });
    void sA;
    return B;
  }

  // ------------------------------------------------------------ set piece: a zip line
  function zipPiece(zi, len, drop, sag = 0.6) {
    const A = cols[path[path.length - 1].exit];
    const u = aimAhead(len * 0.8);
    const Atop = A.y + A.hy;
    const ea = extentAlong(A, u.x, u.z);
    const ax = A.x + u.x * (ea - 0.05), az = A.z + u.z * (ea - 0.05);
    const z = { id: 20000 + zips.length, ax, ay: Atop + J.ZIP.HANG, az, bx: ax + u.x * len, by: Atop + J.ZIP.HANG - drop, bz: az + u.z * len, sag, zone: zi };
    const hold = new Holds([], [z]);
    const Btop = z.by - J.ZIP.HANG - 0.08;
    // the deck at its end: the end of the cable over its near third
    const hz = 2.6, hx = 1.7;
    const cx = z.bx + u.x * (hz - 1.6), cz = z.bz + u.z * (hz - 1.6);
    const B = collider({ shape: 'box', hx, hz, hy: 0.25, x: cx, y: Btop - 0.25, z: cz, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'landing' });
    const pb = course.project(cx, cz);
    if (Math.abs(pb.d) + 3.2 > course.halfW(pb.s) - 0.8) return null;
    B.bnd = bound(B);
    if (conflicts([B])) return null;
    const f = flyBot(hold, [cols[0], A, B], A, u.x, u.z, 0, { walk: true, maxT: 20 });
    if (!f.zipped || !(f.p.grounded && f.p.ground === B)) return null;
    if (airBlocked(f.all.filter((q) => Math.hypot(q.x - cx, q.z - cz) > hz + 0.5 && Math.hypot(q.x - A.x, q.z - A.z) > ea + 0.4), new Set([A.id]))) return null;
    // (the air above the cable too: nothing in the way of the hanging hero)
    z.s0 = sOf(z.ax, z.az); z.s1 = sOf(z.bx, z.bz);
    zips.push(z);
    reserve(f.all);
    commit([B], 'landing', cursorOf(B), undefined, undefined, { via: { kind: 'zip', zip: z.id } });
    return B;
  }

  // ------------------------------------------------------------ set piece: a monkey throws you on
  function monkeyPiece(zi, riseWant) {
    const u = aimAhead(14);
    // the monkey's branch, a step from here
    const sCur = sOf(cur.x, cur.z);
    const parts = place('branch', () => u, zoneOpts(zi, { wantTop: Math.min(cur.top + 0.4, Math.max(cur.top - 0.5, wayHeight(sCur + 3))), fixedGap: rr(0.8, 1.2), free: false }));
    const M = parts[0];
    M.kind = 'boost'; M.type = 'monkey';
    const Mtop = M.y + M.hy;
    for (let attempt = 0; attempt < 8; attempt++) {
      const dist = rr(8, 10.5) + attempt * 0.2;
      const em = extentAlong(M, u.x, u.z);
      const r = rr(1.9, 2.2);
      const tx = M.x + u.x * (em + dist), tz = M.z + u.z * (em + dist);
      const ttop = Mtop + riseWant + rr(-0.3, 0.3);
      const T = collider({ shape: 'cyl', r, hy: 0.25, x: tx, y: ttop - 0.25, z: tz, zone: zi, type: zi === 1 ? 'nest' : zi === 0 ? 'deck' : zi === 2 ? 'deck' : zi === 3 ? 'deck' : 'deck' });
      if (zi === 3 || zi === 4) { T.type = zi === 3 ? 'ruin' : 'block'; T.hy = (ttop - BED) / 2; T.y = (ttop + BED) / 2; }
      const pt = course.project(tx, tz);
      if (Math.abs(pt.d) + r > course.halfW(pt.s) - 1) continue;
      T.bnd = bound(T);
      if (conflicts([T])) continue;
      // the throw: to the middle of it, a little short of its centre
      const lx = tx - u.x * r * 0.25, lz = tz - u.z * r * 0.25;
      const D = Math.hypot(lx - M.x, lz - M.z);
      const flight = 0.72 + 0.035 * D;
      M.tgx = lx; M.tgy = ttop + 0.02; M.tgz = lz; M.flight = flight;
      // the arc (gravity as in a boost: no faster fall)
      const g = PHYS.GRAVITY, vy0 = (M.tgy - Mtop) / flight + 0.5 * g * flight;
      const arc = [];
      for (let k = 0; k <= 40; k++) {
        const t = flight * k / 40;
        arc.push({ x: M.x + (lx - M.x) * t / flight, y: Mtop + vy0 * t - 0.5 * g * t * t, z: M.z + (lz - M.z) * t / flight, vy: vy0 - g * t });
      }
      if (airBlocked(arc.filter((q, k) => k > 3 && k < 37), new Set([M.id]))) continue;
      reserve(arc);
      monkeys.push({ id: M.id, x: M.x, y: Mtop, z: M.z, yaw: Math.atan2(u.x, u.z), zone: zi });
      commit([T], T.type, cursorOf(T));
      return T;
    }
    return null;
  }

  // ------------------------------------------------------------ set piece: a rope bridge
  function ropeBridge(dir, len, endTop, zi, sag = 0.4) {
    const e0 = extentAlong(cur, dir.x, dir.z);
    const sx = cur.x + dir.x * (e0 + 0.05), sz = cur.z + dir.z * (e0 + 0.05);
    const N = Math.max(5, Math.round(len / 1.45)), segL = len / N;
    const yaw = Math.atan2(dir.x, dir.z);
    const t0 = cur.top, nx = -dir.z, nz = dir.x;
    const omega = TAU / rr(3.0, 3.6), phase = rnd() * TAU;
    const segs = [];
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N;
      const top = t0 + (endTop - t0) * u - sag * Math.sin(Math.PI * u);
      const cx = sx + dir.x * segL * (i + 0.5), cz = sz + dir.z * segL * (i + 0.5);
      segs.push(collider({
        shape: 'box', hx: 0.6, hy: 0.08, hz: segL / 2 - 0.025, x: cx, y: top - 0.08, z: cz, yaw, zone: zi,
        kind: 'sway', type: 'bridge', dynamic: true, ax: cx, ay: top - 0.08, az: cz, wnx: nx, wnz: nz,
        swayA: 0.16 * Math.sin(Math.PI * u), omega, phase, seg: i, segN: N, bridge: -1, stepUp: 0.4,
      }));
    }
    for (const sg of segs) { sg.bnd = bound(sg); sg.bnd.y0 = sg.y - 0.5; }
    if (conflicts(segs)) return null;
    const ex = sx + dir.x * len, ez = sz + dir.z * len;
    const endCursor = { x: ex - dir.x * 0.5, z: ez - dir.z * 0.5, top: endTop, shape: 'box', hx: 0.6, hz: 0.5, r: 0.5, yaw };
    const from = path[path.length - 1].exit;
    for (const sg of segs) sg.bridge = bridgeList.length;
    // (the planks hang: they need nothing under them)
    const keep = cols.length;
    for (const sg of segs) { const b = sg.bnd; add(sg); sg.bnd = b; }
    cols.length = keep;
    commit(segs, 'bridge', endCursor, segs[0], segs[segs.length - 1]);
    for (const sg of segs) sg.bnd = Object.assign(bound(sg), { y0: sg.y - 0.5 });
    bridgeList.push({ ids: segs.map((sg) => sg.id), sx, sz, ex, ez, t0, t1: endTop, sag, N, dir, len, from, zone: zi });
    return { ex, ez };
  }
  function bridgePiece(zi, len) {
    const dir = aimAhead(len + 4);
    const endTop = Math.max(cur.top - 0.6, Math.min(cur.top + 0.8, wayHeight(sOf(cur.x, cur.z) + len + 3)));
    const pe = course.project(cur.x + dir.x * (len + 3), cur.z + dir.z * (len + 3));
    if (Math.abs(pe.d) + 3 > course.halfW(pe.s)) return null;
    const st = snap();
    if (!ropeBridge(dir, len, endTop, zi)) { restore(st); return null; }
    const bi = bridgeList.length - 1;
    // the deck at the far end
    try {
      const parts = place(zi === 1 ? 'deck' : zi >= 3 ? (zi === 3 ? 'ruin' : 'block') : 'deck', () => dir, zoneOpts(zi, { wantTop: endTop + 0.02, fixedGap: 0.05, free: true }));
      bridgeList[bi].to = parts[0].id;
      return parts[0];
    } catch (e) { restore(st); bridgeList.length = bi; return null; }
  }

  // ------------------------------------------------------------ the big zip line down from the treetops
  function bigZip() {
    const sA = sOf(cur.x, cur.z);
    const target = PLAN.RIVER + 6;
    const len = target - sA;
    // a tall deck to start from
    const A = launchDeck(1, { wantTop: Math.max(cur.top - 0.4, Math.min(cur.top + 0.6, wayHeight(sA + 3))) });
    void A;
    const drop = (cur.top + J.ZIP.HANG) - (wayHeight(target) + J.ZIP.HANG + 0.08);
    return zipPiece(1, len, drop, 1.2);
  }

  // ------------------------------------------------------------ lay it all out
  const doPiece = (pc) => {
    const zi = jungleZoneAt(pc.s);
    steer = { s: pc.s, d: 0 };
    flowTo(pc.s - 4, { noMove: true });
    steer = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const st = snap();
      let ok = null;
      try {
        if (pc.k === 'swing') { launchDeck(zi); ok = swingPiece(pc.n, zi); }
        else if (pc.k === 'zip') {
          const A = launchDeck(zi, { wantTop: cur.top + Math.min(1, Math.max(0, pc.drop - 1)) });
          void A;
          ok = zipPiece(zi, pc.len, pc.drop);
        } else if (pc.k === 'monkey') ok = monkeyPiece(zi, pc.rise);
        else if (pc.k === 'bridge') { launchDeck(zi); ok = bridgePiece(zi, pc.len); }
        else if (pc.k === 'bigzip') ok = bigZip();
      } catch (e) { if (!/stuck/.test(e.message)) throw e; }
      if (ok) return true;
      restore(st);
      // a step or two on, and try again
      flowTo(sOf(cur.x, cur.z) + 4, { noMove: true, noFlag: true });
    }
    problems.push(`${pc.k} at s=${pc.s} could not be laid`);
    return false;
  };
  for (const pc of PIECES) {
    flowTo(pc.s - 30);
    doPiece(pc);
  }
  flowTo(STAIRS_S, { noMove: true });

  // ------------------------------------------------------------ the grand stairs up to the temple's top
  {
    const g = course.toWorld(J.S_END, 0);
    const goalTop = wayHeight(J.S_END);
    const dir0 = aimAhead(J.S_END - sOf(cur.x, cur.z));
    const yaw = Math.atan2(dir0.x, dir0.z);
    for (let k = 0; k < 40; k++) {
      const dx = g.x - cur.x, dz = g.z - cur.z, D = Math.hypot(dx, dz);
      const e0 = extentAlong(cur, dx / D, dz / D);
      if (D - e0 - 5.5 < 1.6 && cur.top > goalTop - 1.05) break;
      const left = Math.max(1, Math.round((D - e0 - 5.5) / 2.3));
      const want = Math.min(cur.top + 0.95, cur.top + Math.max(cur.top > goalTop - 0.4 ? 0 : 0.3, (goalTop - cur.top) / left));
      const parts = place('stair', () => ({ x: dx / D, z: dz / D }), zoneOpts(4, { wantTop: want, fixedGap: rr(0.85, 1.05), free: true }));
      parts[0].yaw = yaw; parts[0].baseYaw = yaw; parts[0].pyaw = yaw;
      cur.yaw = yaw;
    }
    const parts = place('goal', () => { const dx = g.x - cur.x, dz = g.z - cur.z, D = Math.hypot(dx, dz); return { x: dx / D, z: dz / D }; }, zoneOpts(4, { wantTop: goalTop, free: true, fixedGap: 1.2 }));
    const goal = parts[0];
    goal.cp = checkpoints.length;
    checkpoints.push({ id: goal.id, x: goal.x, y: goal.y + goal.hy, z: goal.z, zone: 4, nx: 0, nz: 0, goal: true });
  }

  // ------------------------------------------------------------ afterwards
  const goal = cols[checkpoints[checkpoints.length - 1].id];
  for (let i = 0; i < path.length; i++) {
    const first = cols[path[i].entry];
    if (first.cp >= 0 && i + 1 < path.length) {
      const nxt = cols[path[i + 1].entry];
      checkpoints[first.cp].nx = nxt.kind === 'mover' ? nxt.ax : nxt.x;
      checkpoints[first.cp].nz = nxt.kind === 'mover' ? nxt.az : nxt.z;
    }
  }
  // the distance along the route at every step
  const pt = (c) => (c.kind === 'mover' ? { x: c.ax, y: c.ay + c.hy, z: c.az } : { x: c.x, y: c.y + c.hy, z: c.z });
  const ptB = (c) => (c.kind === 'mover' ? { x: c.bx, y: c.by + c.hy, z: c.bz } : { x: c.x, y: c.y + c.hy, z: c.z });
  const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const R = new Float32Array(path.length);
  for (let i = 1; i < path.length; i++) {
    const prv = path[i - 1], nw = path[i];
    R[i] = R[i - 1] + dist3(pt(cols[prv.entry]), ptB(cols[prv.exit])) + dist3(ptB(cols[prv.exit]), pt(cols[nw.entry]));
  }
  const stepOf = new Map();
  path.forEach((e, i) => { for (const id of e.ids) stepOf.set(id, i); e.R = R[i]; });
  for (const cp of checkpoints) cp.dist = R[stepOf.get(cp.id)];
  // (the flags are laid every CP_EVERY m while the way is built; every other one
  // or so is taken away again: they came far too often. The way stays the same.)
  const cpMap = thinCheckpoints(cols, checkpoints, J.CP_KEEP);
  for (const c of cols) {
    if (c.kind === 'ground') continue;
    c.zone = jungleZoneAt(sOf(c.kind === 'mover' ? c.ax : c.x, c.kind === 'mover' ? c.az : c.z));
    c.s = sOf(c.x, c.z);
  }
  for (let i = 0; i < path.length; i++) {
    const c = cols[path[i].entry];
    if (c.kind === 'checkpoint' && c.cp > 0) c.zone = jungleZoneAt(sOf(c.x, c.z) + 3);
  }
  checkpoints.forEach((cp) => { cp.zone = cols[cp.id].zone; });

  // ------------------------------------------------------------ golden idols: off to the side, and in the air
  const alts = [];
  {
    const ir = mulberry32(seed ^ 0x1d01);
    const airIdols = [];
    // some on the way of a swing or a zip line (fly through them)
    const flights = [...ropes.filter((r, i) => i % 3 === 1), ...zips.filter((z, i) => i % 2 === 0)];
    for (const f of flights) {
      if (airIdols.length >= 5) break;
      if (f.L !== undefined && f.ux !== undefined && f.y !== undefined) {
        // the bottom of the swing, just ahead of the rope
        airIdols.push({ x: f.x + f.ux * 1.2, y: f.y - f.L * 0.98 + 0.4, z: f.z + f.uz * 1.2, air: true, s: f.s });
      } else {
        const t = 0.55;
        airIdols.push({ x: f.ax + (f.bx - f.ax) * t, y: cableY(f, t) - J.ZIP.HANG + 0.9, z: f.az + (f.bz - f.az) * t, air: true, s: sOf(f.ax, f.az) });
      }
    }
    const want = J.IDOLS - airIdols.length;
    const side = [];
    for (let k = 0; k < want && side.length < want; k++) {
      const sT = 40 + (k + 0.5) * (J.S_END - 120) / want;
      let done = false;
      // (near where it should be; failing that, a little further along or back)
      for (const win of [30, 60]) {
      if (done) break;
      const cand = [];
      for (let i = 1; i + 1 < path.length; i++) {
        const c = cols[path[i].exit];
        if (!STATICS.has(c.type) || c.kind === 'checkpoint' || c.type === 'landing' || c.type === 'bridge' || c.type === 'stair') continue;
        if (Math.abs(c.s - sT) < win && !side.some((o) => Math.abs(o.s - c.s) < 25)) cand.push(i);
      }
      for (let q = 0; q < cand.length * 2 && !done; q++) {
        const i = cand[Math.floor(ir() * cand.length)];
        const c = cols[path[i].exit];
        const fr = course.frame(c.s), pr = course.project(c.x, c.z);
        // out towards the wider side of the water (then the other)
        for (let a = 0; a < 8 && !done; a++) {
          const sg = (pr.d > 0 ? -1 : 1) * (a < 5 ? 1 : -1);
          const ang = Math.atan2(fr.tx * 0 + (-fr.tz) * sg, fr.tz * 0 + fr.tx * sg) + (ir() - 0.5) * 1.1;
          const dx = Math.cos(ang), dz = Math.sin(ang);
          const top = c.y + c.hy + (ir() - 0.3) * 0.7;
          const r = 1.05 + ir() * 0.2;
          const e0 = extentAlong(c, dx, dz), gap = 1.1 + ir() * 0.5;
          const x = c.x + dx * (e0 + gap + r), z = c.z + dz * (e0 + gap + r);
          const pp = course.project(x, z);
          if (Math.abs(pp.d) + r > course.halfW(pp.s) - 0.8) continue;
          const zi = jungleZoneAt(pp.s);
          const typ = zi === 1 ? 'fungus' : zi === 0 ? 'stump' : zi === 2 ? 'root' : zi === 3 ? 'pillar' : 'statue';
          const tall = typ !== 'fungus';
          const o = collider(tall
            ? { shape: 'cyl', r, hy: (top - BED) / 2, y: (top + BED) / 2, x, z, zone: zi, type: typ, small: true }
            : { shape: 'cyl', r, hy: 0.22, y: top - 0.22, x, z, zone: zi, type: typ });
          o.bnd = bound(o);
          let bad = hitsAir(o.bnd);
          for (const k2 of cols) {
            if (bad) break;
            if (k2.kind === 'ground' || k2.id === c.id) continue;
            const b = k2.bnd;
            if (o.bnd.y0 >= b.y1 || b.y0 >= o.bnd.y1) continue;
            const ddx = o.bnd.x - b.x, ddz = o.bnd.z - b.z, rq = o.bnd.r + b.r + 0.5;
            if (ddx * ddx + ddz * ddz < rq * rq) bad = true;
          }
          if (bad) continue;
          add(o);
          o.s = pp.s; o.idolSpot = true;
          side.push({ x, y: top + 1.0, z, s: pp.s, plat: o.id });
          alts.push([path[i], { ids: [o.id], type: typ, entry: o.id, exit: o.id }, path[i]]);
          done = true;
        }
      }
      }
      if (!done && opts.check) problems.push(`no room for the idol near s=${sT.toFixed(0)}`);
    }
    idols.push(...[...airIdols, ...side].sort((a, b) => a.s - b.s));
  }

  // where the hero may go sideways
  // (the head of a hippo and the snout of a crocodile carry you as well)
  for (const c of cols) if (c.type === 'hippo') layDeck(c, ovalDeck(c.hx * 0.66, 0.7, 0, c.hz + 0.42)); else if (c.type === 'croc') layDeck(c, ovalDeck(c.hx * 0.56, 0.9, 0, c.hz + 0.58));
  course.coverPlatforms(cols, air);
  const dynamic = cols.filter((c) => c.dynamic);
  const routeLen = R[R.length - 1];
  if (opts.check) {
    checkpoints.forEach((k, i) => { const c = cols[k.id]; if (!c || c.cp !== i) problems.push(`flag ${i}: on #${k.id}, not its platform`); });
    if (idols.length < J.IDOLS) problems.push(`only ${idols.length} idols placed`);
    if (routeLen < 2300) problems.push(`the route is only ${routeLen.toFixed(0)} m`);
  }
  const holds = new Holds(ropes, zips);
  return {
    map: 'jungle', colliders: cols, dynamic, checkpoints, cpMap, cpv: 2, path, alts, goal, summitY: goal.y + goal.hy,
    course, routeLen, stepOf, ropes, zips, monkeys, holds, idols, dives: dynamic.filter((c) => c.kind === 'dive'), bridges: bridgeList.filter((b) => b.to !== undefined).map((b) => ({ from: b.from, to: b.to, planks: b.ids, ...b })),
    features: { bridges: bridgeList, goal: { x: goal.x, y: goal.y + goal.hy, z: goal.z } },
    zones: JUNGLE_ZONES, staticTypes: STATICS, problems,
  };
}
