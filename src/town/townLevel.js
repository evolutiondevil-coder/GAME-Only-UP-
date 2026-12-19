// THE TOWN: the route. One long way across the town and the forest round it,
// over whatever stands out of the fog on the ground: wrecked cars on the road
// in, the cars, awnings and flat roofs of the main street, the ridges and
// porches of the houses, trampolines and a roundabout in the gardens, the
// graves and crypts of the old cemetery, stumps, boulders and boughs in the
// deep forest, log piles, carts and sheds at the sawmill, and the landings of
// the water tower and the radio mast on the hill. Between them the set
// pieces: ropes to swing on (tyre swings, ropes in the trees), cables to ride
// down (the power lines, a hauling line) and plank bridges. Built from a fixed
// seed, like the other maps; the swings and the cables are laid out by flying
// the hero along them with the game's own physics (as on the jungle, whose
// generator this is, with the town's own platforms).
import { mulberry32 } from '../rng.js';
import { PAT, TAU, PHYS } from '../config.js';
import { collider, extentAlong, boundOf, cursorOf, thinCheckpoints } from '../level.js';
import { createPlayer, placePlayer, stepPlayer, footprintHit, setBounds, setHolds } from '../physics.js';
import { TOWN, townZoneAt, townHeight as wayHeight } from './townConfig.js';
import { TownCourse as JungleCourse, PLAN } from './townCourse.js';
import { Holds, cableY } from '../jungle/jungleHolds.js';

const J = TOWN;
const W = J.WATER;
const jungleZoneAt = townZoneAt;
const HEADROOM = 2.4;
const BED = J.GROUND;
const D2R = Math.PI / 180;

export const TOWN_ZONES = [
  { id: 0, key: 't1', s0: J.ZONES[0].s0, color: 0x9aa4b0, gap: [1.45, 2.15],
    types: [['car', 4], ['van', 2], ['truck', 2], ['stump', 3], ['post', 2], ['logpile', 2], ['crates', 1], ['sign', 1]] },
  { id: 1, key: 't2', s0: J.ZONES[1].s0, color: 0xd8b070, gap: [1.45, 2.2],
    types: [['car', 3], ['van', 2], ['truck', 1], ['bus', 1], ['awning', 3], ['roof', 3], ['lamp', 2], ['crates', 1], ['cart', 1], ['sign', 1]] },
  { id: 2, key: 't3', s0: J.ZONES[2].s0, color: 0xa8c890, gap: [1.45, 2.2],
    types: [['ridge', 3], ['porch', 3], ['roof', 1], ['shed', 2], ['tramp', 3], ['spin', 1], ['post', 1], ['car', 1], ['rotten', 1], ['deck', 1]] },
  { id: 3, key: 't4', s0: J.ZONES[3].s0, color: 0xb0b0c8, gap: [1.45, 2.15],
    types: [['tomb', 4], ['crypt', 3], ['pillar', 2], ['stump', 1], ['rotten', 2], ['branch', 1]] },
  { id: 4, key: 't5', s0: J.ZONES[4].s0, color: 0x7fa070, gap: [1.45, 2.2],
    types: [['stump', 3], ['rock', 3], ['branch', 3], ['deck', 2], ['logpile', 2], ['rotten', 1], ['bus', 1], ['car', 1]] },
  { id: 5, key: 't6', s0: J.ZONES[5].s0, color: 0xc89a60, gap: [1.45, 2.2],
    types: [['logpile', 4], ['crates', 2], ['shed', 2], ['deck', 1], ['cart', 2], ['spin', 1], ['rotten', 2], ['tank', 1]] },
  { id: 6, key: 't7', s0: J.ZONES[6].s0, color: 0xe0a0a0, gap: [1.45, 2.2],
    types: [['grate', 4], ['roof', 1], ['tank', 2], ['pillar', 2], ['crates', 1], ['rotten', 1], ['spin', 1]] },
];
export const townZone = (s) => townZoneAt(s);

// what may stand anywhere (any height): the fallbacks of a zone
const STATIC_NEXT = { 0: ['stump', 'crates', 'sign', 'post'], 1: ['roof', 'awning', 'crates'], 2: ['porch', 'roof', 'shed'], 3: ['crypt', 'pillar', 'tomb'], 4: ['stump', 'rock', 'branch'], 5: ['logpile', 'crates', 'deck'], 6: ['grate', 'pillar', 'tank'] };
const SPECIAL = new Set(['cart', 'spin', 'tramp', 'rotten']);
const BOUNCE = new Set(['tramp']);
// the heights (top above the fog) a thing may have: a car is as tall as a car
const RANGE = {
  car: [0.15, 0.9], van: [0.7, 1.5], truck: [1.3, 2.3], bus: [1.8, 2.6], tomb: [0.15, 1.4], crypt: [0.6, 3.2],
  stump: [0.2, 2.6], rock: [0.2, 3.2], logpile: [0.3, 3.6], shed: [0.9, 3.2], crates: [0.3, 4.2], tank: [0.8, 7],
  awning: [1.6, 7], porch: [1.4, 4.6], ridge: [3.0, 14], sign: [2.2, 9], lamp: [2.0, 5.5], tramp: [0.3, 3], cart: [0.4, 3.5],
};
const ON_WATER = {};
// what may be a bounce's landing: rises after one (a trampoline)
const BOUNCE_RISE = { tramp: [2.2, 2.8] };
const STATICS = new Set(['car', 'van', 'truck', 'bus', 'stump', 'post', 'logpile', 'crates', 'sign', 'awning', 'roof', 'lamp', 'ridge', 'porch', 'shed', 'deck',
  'tomb', 'crypt', 'pillar', 'branch', 'rock', 'tank', 'grate', 'checkpoint', 'goal', 'stair', 'launch']);
export const TOWN_STATIC = STATICS;

// The pieces of the way, by where they start along it.
//   swing n: n ropes one after another; zip: a cable to ride (len, drop);
//   bridge: a plank bridge (len); bigzip: down from the water tower
const PIECES = (() => {
  const plan = [
    // the road in: a rope from a dead tree, the power line, a bridge over a ditch
    [0, [{ k: 'swing', n: 1 }, { k: 'zip', len: 30, drop: 2.4 }, { k: 'bridge', len: 12 }, { k: 'swing', n: 2 }]],
    // the main street: the power lines over it, planks from roof to roof
    [1, [{ k: 'zip', len: 32, drop: 2.6 }, { k: 'bridge', len: 13 }, { k: 'swing', n: 1 }, { k: 'bridge', len: 15 }, { k: 'zip', len: 30, drop: 2.2 }]],
    // the houses: tyre swings, washing lines, planks between the roofs
    [2, [{ k: 'swing', n: 1 }, { k: 'bridge', len: 12 }, { k: 'swing', n: 2 }, { k: 'zip', len: 28, drop: 2.2 }, { k: 'bridge', len: 14 }]],
    // the cemetery: ropes from the old oaks, a bridge over the sunken graves
    [3, [{ k: 'swing', n: 1 }, { k: 'bridge', len: 13 }, { k: 'swing', n: 2 }]],
    // the deep forest: ropes in the trees, rope bridges, a line down
    [4, [{ k: 'swing', n: 2 }, { k: 'bridge', len: 16 }, { k: 'swing', n: 3 }, { k: 'zip', len: 34, drop: 2.6 }, { k: 'bridge', len: 14 }, { k: 'swing', n: 1 }]],
    // the sawmill: the hauling lines, walkways
    [5, [{ k: 'zip', len: 30, drop: 2.4 }, { k: 'bridge', len: 13 }, { k: 'swing', n: 1 }, { k: 'zip', len: 32, drop: 2.0 }, { k: 'bridge', len: 15 }]],
    // the towers: cables between the masts
    [6, [{ k: 'bridge', len: 14 }, { k: 'swing', n: 1 }, { k: 'zip', len: 30, drop: 2.0 }, { k: 'bridge', len: 12 }]],
  ];
  const out = [];
  for (const [z, list] of plan) {
    const s0 = J.ZONES[z].s0, s1 = z + 1 < J.ZONES.length ? J.ZONES[z + 1].s0 : J.S_END - 60;
    // (a piece about every 105 m, the first a little into the zone)
    const n = Math.max(list.length, Math.floor((s1 - s0 - 60) / 105));
    for (let k = 0; k < n; k++) {
      const s = Math.round(s0 + 50 + ((s1 - s0 - 100) * k) / n);
      if (z === 6 && s > J.BIGZIP.FROM - 70 && s < J.BIGZIP.TO + 40) continue;
      out.push({ ...list[k % list.length], s });
    }
    if (z === 6) out.push({ k: 'bigzip', s: J.BIGZIP.FROM });
  }
  return out.sort((a, b) => a.s - b.s);
})();
const STAIRS_S = J.S_END - 40;

function bound(c) {
  const b = boundOf(c);
  if (c.kind === 'sway') b.r += c.swayA + 0.05;
  if (c.kind === 'dive' || c.kind === 'sink') b.y0 -= 2;
  // what holds it up (a column, a trunk, stilts) reaches the water
  b.y0 = Math.min(b.y0, BED);
  return b;
}

// The game uses one fixed layout (TOWN.SEED, checked by test/reach.mjs);
// should a change ever make it fail to build, the next seeds are tried.
export function generateTown(opts = {}) {
  const t0 = Date.now();
  let err;
  for (let k = 0; k < 6; k++) {
    try {
      const L = buildTown((J.SEED + k * 0x9e37) >>> 0, opts);
      L.genMs = Date.now() - t0;
      return L;
    } catch (e) {
      err = err || e;
      if (opts.verbose) console.log('town seed', k, e.message);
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

function buildTown(seed, opts) {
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
    shape: 'cyl', r: 3.2, hy: (startTop - BED) / 2, x: sp.x, y: (startTop + BED) / 2, z: sp.z,
    kind: 'checkpoint', type: 'start', cp: 0, zone: 0, pattern: PAT.CHECK,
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
    if (++count > 9000) throw new Error('town too long');
    return parts;
  };
  const markCheckpoint = (c) => {
    c.kind = 'checkpoint'; c.pattern = PAT.CHECK; c.cp = checkpoints.length;
    checkpoints.push({ id: c.id, x: c.x, y: c.y + c.hy, z: c.z, zone: c.zone, nx: 0, nz: 0 });
  };

  // ------------------------------------------------------------ one platform
  const fits = (type, top) => { const g = RANGE[type]; return !g || (top >= g[0] - 0.01 && top <= g[1] + 0.01); };
  // the first of the zone's fallbacks that may stand this high
  const fallback = (zi, top) => STATIC_NEXT[zi].find((t) => fits(t, top)) || 'post';
  function build(type, dir, o) {
    const zi = o.zone;
    const sCur = sOf(cur.x, cur.z);
    const e0 = extentAlong(cur, dir.x, dir.z);
    const yaw = Math.atan2(dir.x, dir.z);
    const fr = course.frame(sCur);
    const along = dir.x * fr.tx + dir.z * fr.tz;
    const sEst = sCur + (e0 + 2.6) * along;
    const way = o.wantTop !== undefined ? o.wantTop : wayHeight(sEst + 3);
    // a bounce only where the way goes up
    if (BOUNCE.has(type) && !afterBounce && (wayHeight(sEst + 10) - cur.top < -1.0 || o.wantTop !== undefined)) type = STATIC_NEXT[zi][0];
    if (type === 'cart' && o.wantTop !== undefined) type = STATIC_NEXT[zi][0];
    // height: towards the way's height, a step at a time
    let top;
    const small0 = type === 'post' || type === 'lamp' || type === 'pillar';
    const riseMax = small0 ? 0.9 : 1.0, dropMax = 1.5;
    if (o.wantTop !== undefined) top = o.wantTop;
    else if (afterBounce) {
      // a bounce always goes up: to a perch above the way, and on from there step by step down
      const k = BOUNCE_RISE[afterBounce];
      top = cur.top + rr(k[0], k[1]);
    } else {
      const want = way + rr(-0.35, 0.35);
      top = Math.max(cur.top - dropMax, Math.min(cur.top + riseMax, want));
    }
    if (top - cur.top < -dropMax - 0.01 && !afterBounce) return null;
    // (a car is as tall as a car: higher or lower, something else)
    if (!fits(type, top) && !['checkpoint', 'goal', 'stair', 'launch'].includes(type)) type = fallback(zi, top);
    let shape = 'cyl', r = 1, hx = 1, hz = 1;
    switch (type) {
      case 'stump': r = o.tutorial ? rr(1.5, 1.8) : rr(1.0, 1.25); break;
      case 'post': r = rr(0.78, 0.92); break;
      case 'lamp': r = rr(0.8, 0.92); break;
      case 'rock': r = rr(1.3, 1.65); break;
      case 'tank': r = rr(1.4, 1.7); break;
      case 'deck': case 'launch': r = rr(1.8, 2.1); break;
      case 'tramp': r = rr(1.05, 1.25); break;
      case 'spin': r = rr(1.55, 1.8); break;
      case 'rotten': r = rr(1.15, 1.35); break;
      case 'checkpoint': r = 2.4; break;
      case 'goal': r = 4.2; break;
      case 'car': shape = 'box'; hx = rr(0.85, 0.95); hz = rr(1.25, 1.45); break;
      case 'van': shape = 'box'; hx = rr(0.95, 1.05); hz = rr(2.3, 2.55); break;
      case 'truck': shape = 'box'; hx = rr(1.1, 1.2); hz = rr(2.8, 3.2); break;
      case 'bus': shape = 'box'; hx = 1.25; hz = rr(4.6, 5.2); break;
      case 'logpile': shape = 'box'; hx = rr(1.2, 1.4); hz = rr(1.5, 1.9); break;
      case 'crates': shape = 'box'; hx = rr(1.0, 1.25); hz = rr(1.0, 1.25); break;
      case 'tomb': shape = 'box'; hx = rr(0.95, 1.1); hz = rr(0.55, 0.65); break;
      case 'crypt': shape = 'box'; hx = rr(1.4, 1.7); hz = rr(1.6, 2.0); break;
      case 'pillar': shape = 'box'; hx = rr(0.9, 1.05); hz = hx; break;
      case 'shed': shape = 'box'; hx = rr(1.5, 1.8); hz = rr(1.6, 2.0); break;
      case 'awning': shape = 'box'; hx = rr(1.1, 1.3); hz = rr(1.6, 2.0); break;
      case 'roof': shape = 'box'; hx = rr(1.9, 2.4); hz = rr(1.9, 2.4); break;
      case 'ridge': shape = 'box'; hx = 0.55; hz = rr(2.2, 3.0); break;
      case 'porch': shape = 'box'; hx = rr(1.3, 1.6); hz = rr(1.6, 2.0); break;
      case 'sign': shape = 'box'; hx = 0.45; hz = rr(1.8, 2.3); break;
      case 'branch': shape = 'box'; hx = 0.55; hz = rr(2.2, 3.0); break;
      case 'grate': shape = 'box'; hx = rr(1.4, 1.7); hz = rr(1.4, 1.7); break;
      case 'cart': shape = 'box'; hx = 0.75; hz = 1.15; break;
      case 'stair': shape = 'box'; hx = 2.4; hz = 0.95; break;
      default: throw new Error('town type ' + type);
    }
    if (o.r && shape === 'cyl' && type !== 'checkpoint' && type !== 'goal') r = o.r;
    const ext = shape === 'cyl' ? r : hz;
    const rise = top - cur.top;
    let g0 = o.gap0, g1 = o.gap1;
    if (o.tutorial) { g0 = 1.1; g1 = 1.7; }
    if (type === 'checkpoint' || type === 'goal' || type === 'stair') g1 = Math.min(g1, 1.8);
    let gmax;
    if (afterBounce) { g0 = 0.8; gmax = 1.55; }
    else if (rise >= 0) gmax = Math.min(g1, 2.5 - 0.55 * rise);
    else gmax = Math.min(g1 + 0.3, 2.5 - 0.25 * rise, 2.7);
    if (type === 'post' || type === 'lamp' || type === 'pillar' || type === 'tomb') gmax -= 0.2;
    if (type === 'branch' || type === 'ridge' || type === 'sign') gmax -= 0.1;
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
      case 'car': case 'van': case 'truck': case 'bus': case 'stump': case 'post': case 'lamp': case 'logpile': case 'crates':
      case 'tomb': case 'crypt': case 'pillar': case 'rock': case 'tank': case 'shed': case 'checkpoint': case 'goal': {
        // standing on the ground, in the fog
        const v = column(top);
        const c = collider({ ...base, shape, r, hx, hz, hy: v.hy, x: ax, y: v.y, z: az });
        if (type === 'checkpoint') { c.kind = 'checkpoint'; c.pattern = PAT.CHECK; }
        if (type === 'goal') { c.kind = 'goal'; c.pattern = PAT.GOAL; }
        if (type === 'post' || type === 'lamp' || type === 'stump' || type === 'pillar' || type === 'tomb') c.small = true;
        c.tint = Math.floor(rnd() * 8);
        parts.push(c); cursor = cursorOf(c); cursor.small = c.small;
        break;
      }
      case 'awning': case 'roof': case 'ridge': case 'porch': case 'sign': case 'deck': case 'branch': case 'launch': case 'grate': case 'stair': {
        // held up by what is drawn under it (a shop front, a house, posts, a tree, the tower)
        const hy = type === 'branch' ? 0.3 : type === 'ridge' ? 0.25 : type === 'deck' || type === 'launch' ? 0.22 : type === 'roof' ? 0.2 : type === 'grate' || type === 'stair' ? 0.12 : 0.15;
        const c = collider({ ...base, shape, r, hx, hz, hy, x: ax, y: top - hy, z: az });
        c.tint = Math.floor(rnd() * 8);
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'rotten': {
        const v = column(top);
        const c = collider({ ...base, shape, r, hy: 0.3, x: ax, y: top - 0.3, z: az, kind: 'crumble', dynamic: true, pattern: PAT.CRUMBLE, crDelay: J.CRUMBLE.DELAY, crBack: J.CRUMBLE.BACK, foot: v });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'tramp': {
        const c = collider({ ...base, shape, r, hy: 0.12, x: ax, y: top - 0.12, z: az, kind: 'bounce', pattern: PAT.BOUNCE, bounceV: J.LEAF_V });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'spin': {
        const v = column(top);
        const omega = (rnd() < 0.5 ? -1 : 1) * rr(0.5, 0.8);
        const c = collider({ ...base, shape, r, hy: 0.2, x: ax, y: top - 0.2, z: az, kind: 'spin', dynamic: true, omega, foot: v });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'cart': {
        // a cart on rails (the main street's handcart, the sawmill's log carriage)
        const L = rr(3.2, 4.2);
        const bx = ax + dir.x * L, bz = az + dir.z * L;
        const pb = course.project(bx, bz);
        if (!o.free && Math.abs(pb.d) + side > course.halfW(pb.s) - 1.2) return null;
        const hy = 0.3, y = top - hy;
        const period = rr(4.5, 6);
        const c = collider({
          ...base, shape, hx, hz, hy, x: ax, y, z: az, kind: 'mover', dynamic: true,
          ax, ay: y, az, bx, by: y, bz, period, phase: rnd() * TAU, bob: 0, roll: 0,
        });
        c.foot = column(top);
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
    throw new Error(`town generation got stuck at s=${ps.s.toFixed(1)} d=${ps.d.toFixed(1)} top=${cur.top.toFixed(2)} way=${wayHeight(ps.s).toFixed(2)} hw=${course.halfW(ps.s).toFixed(1)} (${type})${why}`);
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
  const zoneOpts = (zi, extra = {}) => ({ zone: zi, gap0: TOWN_ZONES[zi].gap[0], gap1: TOWN_ZONES[zi].gap[1], ...extra });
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
    if (tutorial) type = 'stump';
    else if (prevSpecial) { const l = STATIC_NEXT[zi]; type = l[Math.floor(rnd() * l.length)]; }
    else type = pick(opt.types || TOWN_ZONES[zi].types);
    if (opt.noMove && (type === 'cart' || BOUNCE.has(type))) type = STATIC_NEXT[zi][0];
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
      const parts = place(['deck', 'roof', 'roof', 'crypt', 'deck', 'deck', 'grate'][zi], () => dir, zoneOpts(zi, { wantTop: endTop + 0.02, fixedGap: 0.05, free: true }));
      bridgeList[bi].to = parts[0].id;
      return parts[0];
    } catch (e) { restore(st); bridgeList.length = bi; return null; }
  }

  // ------------------------------------------------------------ the big cable down from the water tower
  function bigZip() {
    const sA = sOf(cur.x, cur.z);
    const target = J.BIGZIP.TO + 6;
    const len = target - sA;
    // the water tower's walkway to start from
    launchDeck(6, { wantTop: Math.max(cur.top - 0.4, Math.min(cur.top + 0.6, wayHeight(sA + 3))) });
    const drop = (cur.top + J.ZIP.HANG) - (wayHeight(target) + J.ZIP.HANG + 0.08);
    return zipPiece(6, len, drop, 1.4);
  }

  // ------------------------------------------------------------ lay it all out
  const doPiece = (pc) => {
    const zi = jungleZoneAt(pc.s);
    steer = { s: pc.s, d: 0 };
    flowTo(pc.s - 4, { noMove: true });
    steer = null;
    for (let attempt = 0; attempt < 7; attempt++) {
      const st = snap();
      let ok = null;
      try {
        if (pc.k === 'swing') { launchDeck(zi); ok = swingPiece(pc.n, zi); }
        else if (pc.k === 'zip') {
          // (low down the cable ends near the ground: start a little higher, and drop less)
          const A = launchDeck(zi, { wantTop: Math.max(cur.top + Math.min(1, Math.max(0, pc.drop - 1)), Math.min(cur.top + 1.1, BED + pc.drop + 1.6)) });
          const drop = Math.max(1.2, Math.min(pc.drop, A.y + A.hy - BED - 1.5));
          ok = zipPiece(zi, pc.len, drop);
        }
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
      const parts = place('stair', () => ({ x: dx / D, z: dz / D }), zoneOpts(6, { wantTop: want, fixedGap: rr(0.85, 1.05), free: true }));
      parts[0].yaw = yaw; parts[0].baseYaw = yaw; parts[0].pyaw = yaw;
      cur.yaw = yaw;
    }
    const parts = place('goal', () => { const dx = g.x - cur.x, dz = g.z - cur.z, D = Math.hypot(dx, dz); return { x: dx / D, z: dz / D }; }, zoneOpts(6, { wantTop: goalTop, free: true, fixedGap: 1.2 }));
    const goal = parts[0];
    goal.cp = checkpoints.length;
    checkpoints.push({ id: goal.id, x: goal.x, y: goal.y + goal.hy, z: goal.z, zone: 6, nx: 0, nz: 0, goal: true });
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
        if (!STATICS.has(c.type) || c.kind === 'checkpoint' || c.type === 'landing' || c.type === 'launch' || c.type === 'bridge' || c.type === 'stair') continue;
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
          const typ = ['stump', 'crates', 'post', 'tomb', 'stump', 'logpile', 'pillar'][zi];
          const tall = true;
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
  course.coverPlatforms(cols, air);
  const dynamic = cols.filter((c) => c.dynamic);
  const routeLen = R[R.length - 1];
  if (opts.check) {
    checkpoints.forEach((k, i) => { const c = cols[k.id]; if (!c || c.cp !== i) problems.push(`flag ${i}: on #${k.id}, not its platform`); });
    if (idols.length < J.IDOLS) problems.push(`only ${idols.length} idols placed`);
    if (routeLen < 10000) problems.push(`the route is only ${routeLen.toFixed(0)} m`);
  }
  const holds = new Holds(ropes, zips);
  return {
    map: 'town', colliders: cols, dynamic, checkpoints, cpMap, cpv: 2, path, alts, goal, summitY: goal.y + goal.hy,
    course, routeLen, stepOf, ropes, zips, monkeys, holds, idols, dives: dynamic.filter((c) => c.kind === 'dive'), bridges: bridgeList.filter((b) => b.to !== undefined).map((b) => ({ from: b.from, to: b.to, planks: b.ids, ...b })),
    features: { bridges: bridgeList, goal: { x: goal.x, y: goal.y + goal.hy, z: goal.z } },
    zones: TOWN_ZONES, staticTypes: STATICS, problems,
  };
}
