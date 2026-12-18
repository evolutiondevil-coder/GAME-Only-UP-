// "The neon city": the third map. A night run across the megapolis: over the
// rooftops of the old quarter (water tanks, vents, chimneys, masts), across
// the neon avenue on floating billboards and signs, flying cars and drones,
// along the skyway (deck pieces, cars in the lanes, boosters that throw you
// over the gaps, grav beams that lift you to the next level), through the club
// district where the tiles play to the beat, and round and up the Zenith
// tower to its roof. The streets far below are the drop.
//
// Built from a fixed seed, like the other maps, so every player gets the same
// city and saved runs stay valid. test/reach.mjs checks every step.
import { mulberry32 } from '../rng.js';
import { PAT, TAU } from '../config.js';
import { collider, extentAlong, boundOf, cursorOf } from '../level.js';
import { CityCourse, CPLAN, CS, heightPlan, smooth } from './course.js';

export const CITY_SEED = 0xc1e0e5;
export const CITY_BPM = 112;
export const BEAT = 60 / CITY_BPM;

export const CITY_ZONES = [
  { id: 0, key: 'c1', s0: 0, color: 0x29f6ff, gap: [1.45, 2.4], types: [['chimney', 3], ['mast', 2], ['pad', 2]] },
  { id: 1, key: 'c2', s0: CPLAN.AVENUE, color: 0xff2bd6, gap: [1.45, 2.4], types: [['board', 3], ['sign', 3], ['car', 3], ['drone', 2], ['pad', 1], ['boost', 1]] },
  { id: 2, key: 'c3', s0: CPLAN.SKYWAY, color: 0xb4ff1f, gap: [1.45, 2.4], types: [['deck', 3], ['car', 3], ['drone', 2], ['pad', 1], ['boost', 2]] },
  { id: 3, key: 'c4', s0: CPLAN.BEAT, color: 0xff8c1a, gap: [1.45, 2.4], types: [['beat', 5], ['pad', 2], ['speaker', 1], ['drone', 1]] },
  { id: 4, key: 'c5', s0: CPLAN.ZENITH, color: 0xff3b6b, gap: [1.45, 2.3], types: [['ledge', 5], ['gondola', 1], ['beatledge', 1]] },
];
export function cityZoneAt(s) {
  let z = 0;
  for (let i = 0; i < CITY_ZONES.length; i++) if (s >= CITY_ZONES[i].s0 - 0.01) z = i;
  return z;
}

export const CITY_STATIC = new Set(['roof', 'vent', 'tank', 'hut', 'chimney', 'mast', 'pad', 'board', 'sign', 'deck', 'ledge']);
const STATIC_NEXT = { 0: ['pad', 'chimney'], 1: ['pad', 'sign'], 2: ['deck', 'pad'], 3: ['pad'], 4: ['ledge'] };
const SPECIAL = new Set(['car', 'drone', 'speaker', 'boost', 'lift', 'gondola']);
// the flags, and on the long streets more between them: one at least every 110 m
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
const CP_S = denser([CS(50), CS(100), CS(152), CPLAN.AVENUE, CS(255), CS(305), CS(355), CPLAN.SKYWAY, CS(432), CS(505), CPLAN.BEAT, CS(660), CS(705), CS(750), CPLAN.ZENITH - 14], 110);
const HEADROOM = 2.4;
const TOWER_TOP = 128;
const LIFTS_S = [CS(452), CS(562)];

// how far a point is from a box's footprint (0 inside)
function boxDist(c, x, z) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), dx = x - c.x, dz = z - c.z;
  const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
  return Math.hypot(Math.max(0, Math.abs(lx) - c.hx), Math.max(0, Math.abs(lz) - c.hz));
}

function bound(c) {
  if (c.kind === 'orbit') return { x: c.ox, z: c.oz, r: c.or + c.br, y0: c.oy - c.hy - 0.2, y1: c.oy + c.hy + HEADROOM };
  const b = boundOf(c);
  if (c.kind === 'mover') { b.y0 = Math.min(c.ay, c.by) - c.hy; b.y1 = Math.max(c.ay, c.by) + c.hy + HEADROOM; }
  if (c.kind === 'lift') { b.r = Math.max(b.r, c.fr + 0.2); b.y1 = Math.max(b.y1, c.fy1 + HEADROOM); }
  if (c.kind === 'boost') b.y1 += 1.5;
  if (c.tall || c.pylon) b.y0 = 0;
  return b;
}

// The game uses one fixed layout (CITY_SEED, checked by test/reach.mjs).
// Should a change ever make that seed fail to build, fall back to the next
// seeds instead of leaving the map unplayable.
export function generateCity(seed = CITY_SEED) {
  let err;
  for (let k = 0; k < 8; k++) {
    try { return buildCity((seed + k * 0x9e37) >>> 0); } catch (e) { err = err || e; }
  }
  throw err;
}

function buildCity(seed) {
  const rnd = mulberry32(seed);
  const rr = (a, b) => a + (b - a) * rnd();
  const course = new CityCourse();
  const P = CPLAN;
  const cols = [], checkpoints = [], path = [], fields = [], roofs = [];
  const add = (c) => { c.id = cols.length; c.bnd = bound(c); cols.push(c); return c; };
  const sOf = (x, z) => course.project(x, z).s;
  const zoneAt = (s) => cityZoneAt(s);

  add(collider({ shape: 'box', hx: 3000, hy: 0.5, hz: 3000, x: 0, y: -60, z: 0, kind: 'ground', pattern: PAT.NONE, render: false }));

  // ------------------------------------------------------------ the start: a wide roof in the old quarter
  const f0 = course.frame(0);
  const yaw0 = Math.atan2(f0.tx, f0.tz);
  const top0 = 26;
  const start = add(collider({
    shape: 'box', hx: 5.2, hz: 5.6, hy: top0 / 2, x: f0.x, y: top0 / 2, z: f0.z, yaw: yaw0,
    kind: 'checkpoint', type: 'roof', cp: 0, zone: 0, pattern: PAT.CHECK, tall: true, route: true,
  }));
  start.bnd = bound(start);
  checkpoints.push({ id: start.id, x: start.x, y: top0, z: start.z, zone: 0, nx: 0, nz: 0 });
  path.push({ ids: [start.id], type: 'roof', entry: start.id, exit: start.id });
  roofs.push({ id: start.id, props: [] });

  let cur = cursorOf(start);
  // start from the far part of the roof
  let curIds = new Set([start.id]);
  let prevSpecial = false, afterBounce = false, count = 0, cpNext = 0, liftAdd = 0, beatK = 0;
  let lastRoofS = 0;
  // a tile that plays to the beat: on for seven beats of eight, off for one;
  // every other one four beats later, so of two neighbours one is always there
  const beatTile = (c) => {
    c.kind = 'blink'; c.dynamic = true; c.pattern = PAT.BLINK; c.beat = true;
    c.period = 8 * BEAT; c.onTime = 7 * BEAT; c.phase = -((beatK++ % 2) * 4 * BEAT);
  };
  const ignore = new Set();

  const conflicts = (parts) => {
    for (const p of parts) {
      const b = bound(p);
      for (const c of cols) {
        if (c.kind === 'ground' || curIds.has(c.id) || ignore.has(c.id)) continue;
        const o = c.bnd;
        if (b.y0 >= o.y1 || o.y0 >= b.y1) continue;
        if (c.tall && c.shape === 'box') {
          // a building: its real footprint, not the circle round it
          if (boxDist(c, b.x, b.z) < b.r + 0.5) return true;
          continue;
        }
        const dx = b.x - o.x, dz = b.z - o.z, rq = b.r + o.r + 0.5;
        if (dx * dx + dz * dz < rq * rq) return true;
      }
    }
    return false;
  };
  const commit = (parts, type, cursor, entry, exit) => {
    for (const p of parts) { p.route = true; add(p); if (!p.type) p.type = type; }
    const ids = parts.map((p) => p.id);
    path.push({ ids, type, entry: entry !== undefined ? entry.id : ids[0], exit: exit !== undefined ? exit.id : ids[0] });
    prevSpecial = SPECIAL.has(type);
    afterBounce = type === 'speaker';
    cur = cursor;
    curIds = new Set(ids);
    if (++count > 3000) throw new Error('city too long');
    return parts;
  };
  const markCheckpoint = (c) => {
    c.kind = 'checkpoint'; c.pattern = PAT.CHECK; c.cp = checkpoints.length;
    checkpoints.push({ id: c.id, x: c.x, y: c.y + c.hy, z: c.z, zone: c.zone, nx: 0, nz: 0 });
  };
  const wantAt = (s) => heightPlan(s) + liftAdd;

  // ------------------------------------------------------------ one platform
  // dir: unit direction from the cursor; o: { zone, gap0, gap1, wantTop, free, fixedGap, forward, r }
  function build(type, dir, o) {
    const zi = o.zone;
    const e0 = extentAlong(cur, dir.x, dir.z);
    const yaw = Math.atan2(dir.x, dir.z);
    let shape = 'cyl', r = 1, hx = 1, hz = 1;
    switch (type) {
      case 'pad': r = o.r || rr(1.05, 1.45); break;
      case 'chimney': r = rr(0.68, 0.86); break;
      case 'mast': r = rr(0.52, 0.6); break;
      case 'drone': r = rr(0.92, 1.05); break;
      case 'speaker': r = 0.95; break;
      case 'checkpoint': r = 2.4; break;
      case 'roof': shape = 'box'; hx = rr(3.6, 5.2); hz = rr(4.2, 6.8); break;
      case 'board': shape = 'box'; hx = 0.42; hz = rr(1.9, 2.7); break;
      case 'sign': shape = 'box'; hx = 0.5; hz = rr(1.0, 1.35); break;
      case 'deck': shape = 'box'; hx = rr(1.3, 1.75); hz = rr(2.4, 4.2); break;
      case 'car': shape = 'box'; hx = 1.0; hz = 2.05; break;
      case 'beat': shape = 'box'; hx = rr(1.1, 1.3); hz = rr(1.1, 1.3); break;
      case 'boost': shape = 'box'; hx = 1.0; hz = 1.3; break;
      default: throw new Error('city type ' + type);
    }
    if (o.r && shape === 'cyl' && type !== 'checkpoint') r = o.r;
    const ext = shape === 'cyl' ? r : hz;
    const sCur = sOf(cur.x, cur.z);
    // height: follow the plan, a little up and down
    let top;
    const riseMax = 1.0, dropMax = type === 'roof' ? 1.6 : 1.2;
    if (o.wantTop !== undefined) top = o.wantTop;
    else if (afterBounce) top = cur.top + rr(3.8, 4.4);
    else {
      let want = wantAt(sCur + 3) + rr(-1.0, 1.0);
      if (type === 'beat') want = cur.top + rr(-0.35, 0.45);
      top = Math.max(cur.top - dropMax, Math.min(cur.top + riseMax, want));
    }
    const rise = top - cur.top;
    let g0 = o.gap0, g1 = o.gap1;
    if (o.tutorial) { g0 = 1.1; g1 = 1.7; }
    if (type === 'checkpoint') g1 = Math.min(g1, 1.85);
    let gmax;
    if (afterBounce) { g0 = 0.8; gmax = 1.8; }
    else if (rise >= 0) gmax = Math.min(g1, 2.9 - 0.55 * rise);
    else gmax = Math.min(g1 + 0.3, 2.9 - 0.25 * rise, 3.1);
    if (type === 'mast' || type === 'sign') gmax -= 0.2;
    if (type === 'board') gmax -= 0.1;
    if (cur.small) gmax -= 0.15;
    if (type === 'roof') { g0 = Math.max(g0, 1.3); gmax = Math.max(g0, gmax); }
    const gap = o.fixedGap !== undefined ? o.fixedGap : rr(Math.max(0.6, Math.min(g0, gmax)), Math.max(0.6, gmax));
    const dd = e0 + gap + ext;
    const ax = cur.x + dir.x * dd, az = cur.z + dir.z * dd;
    const pa = course.project(ax, az);
    const side = shape === 'cyl' ? r : Math.hypot(hx, hz);
    if (!o.free && Math.abs(pa.d) + side > course.halfW(pa.s) - 0.6) return null;
    if (pa.s < -2) return null;
    if (o.forward && pa.s < sCur + 0.4) return null;
    const parts = [];
    let cursor;
    const base = { zone: zi, yaw: shape === 'box' ? yaw : 0 };
    switch (type) {
      case 'roof': case 'chimney': case 'mast': {
        // standing on the street: the collider goes all the way down
        const c = collider({ ...base, shape, r, hx, hz, hy: top / 2, x: ax, y: top / 2, z: az, tall: true });
        if (type !== 'roof') c.small = true;
        parts.push(c); cursor = cursorOf(c); cursor.small = c.small;
        break;
      }
      case 'pad': case 'checkpoint': case 'board': case 'sign': case 'beat': case 'deck': {
        const hy = type === 'checkpoint' ? 0.35 : type === 'deck' ? 0.4 : type === 'beat' ? 0.18 : 0.16;
        const c = collider({ ...base, shape, r, hx, hz, hy, x: ax, y: top - hy, z: az });
        if (type === 'checkpoint') { c.kind = 'checkpoint'; c.pattern = PAT.CHECK; }
        if (type === 'deck') c.pylon = true;
        if (type === 'sign' || type === 'board') c.small = type === 'sign';
        if (type === 'beat') {
          // on for seven beats of eight, off for one; neighbours are four
          // beats apart, so the next tile is always there while this one is
          // out (it was on three of four, two apart: too quick to cross but by luck)
          beatTile(c);
        }
        parts.push(c); cursor = cursorOf(c); cursor.small = c.small;
        break;
      }
      case 'speaker': {
        const c = collider({ ...base, shape, r, hy: 0.25, x: ax, y: top - 0.25, z: az, kind: 'bounce', pattern: PAT.BOUNCE });
        parts.push(c); cursor = cursorOf(c); break;
      }
      case 'drone': {
        // the near point of its circle is a normal jump away; it carries you
        // round to the far point
        const R = rr(1.25, 1.65), om = (rnd() < 0.5 ? -1 : 1) * TAU / rr(7.5, 9.5);
        const ox = ax + dir.x * R, oz = az + dir.z * R;
        const aA = Math.atan2(az - oz, ax - ox);
        const c = collider({
          ...base, shape, r, hy: 0.12, x: ax, y: top - 0.12, z: az, kind: 'orbit', dynamic: true,
          ox, oy: top - 0.12, oz, or: R, omega: om, phase: aA, aA, aB: aA + Math.PI,
        });
        parts.push(c);
        cursor = { x: ox + dir.x * R, z: oz + dir.z * R, top, shape: 'cyl', r, hx: r, hz: r, yaw: 0 };
        break;
      }
      case 'car': {
        const L = zi === 1 ? rr(7, 11) : rr(10, 15);
        const up = zi === 2 ? rr(-0.6, 2.2) : rr(-0.4, 0.8);
        const bx = ax + dir.x * L, bz = az + dir.z * L;
        const pb = course.project(bx, bz);
        if (!o.free && Math.abs(pb.d) + side > course.halfW(pb.s) - 0.6) return null;
        const hy = 0.35, y = top - hy;
        const c = collider({
          ...base, shape, hx, hz, hy, x: ax, y, z: az, kind: 'mover', dynamic: true,
          ax, ay: y, az, bx, by: y + up, bz, period: rr(9, 12), phase: rnd() * TAU, bob: 0.05,
        });
        parts.push(c);
        cursor = { x: bx, z: bz, top: top + up, shape: 'box', hx, hz, r: hz, yaw };
        break;
      }
      case 'boost': {
        const c = collider({ ...base, shape, hx, hz, hy: 0.2, x: ax, y: top - 0.2, z: az, kind: 'boost', flight: 1 });
        parts.push(c); cursor = cursorOf(c); break;
      }
    }
    return { parts, cursor, type };
  }

  // try a type a few times in directions around dirFn's choice
  function place(type, dirFn, o) {
    for (let attempt = 0; attempt < 18; attempt++) {
      let t = type;
      if (attempt >= 11 && !['checkpoint', 'roof'].includes(t)) t = STATIC_NEXT[o.zone][0];
      const dir = dirFn(attempt);
      const cand = build(t, dir, o);
      if (cand && !conflicts(cand.parts)) return commit(cand.parts, t, cand.cursor);
    }
    const ps = course.project(cur.x, cur.z);
    throw new Error(`city generation got stuck at s=${ps.s.toFixed(1)} d=${ps.d.toFixed(1)} top=${cur.top.toFixed(2)} hw=${course.halfW(ps.s).toFixed(1)} (${type})`);
  }

  // ------------------------------------------------------------ steering
  const phi = rnd() * TAU;
  let steer = null;
  const weave = (s) => {
    const hw = course.halfW(s);
    const z = zoneAt(s);
    const A = Math.max(0, Math.min(hw - 3.5, z === 1 ? 10 : 7)) * 0.75;
    const lambda = z === 1 ? 70 : 52;
    let d = A * Math.sin(TAU * s / lambda + phi);
    if (steer) d += (steer.d - d) * smooth(steer.s - 34, steer.s - 6, s);
    return d;
  };
  const flowDir = (ahead = 4.5) => (attempt) => {
    const pr = course.project(cur.x, cur.z);
    const aim = course.toWorld(pr.s + ahead, weave(pr.s + ahead));
    let a = Math.atan2(aim.z - cur.z, aim.x - cur.x) + (rnd() - 0.5) * 0.5;
    if (attempt) a += (attempt % 2 ? 1 : -1) * Math.min(5, Math.ceil(attempt / 2)) * 0.28;
    return { x: Math.cos(a), z: Math.sin(a) };
  };
  const towardDir = (tx, tz, spread = 0.25) => (attempt) => {
    let a = Math.atan2(tz - cur.z, tx - cur.x);
    if (attempt) a += (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * spread;
    return { x: Math.cos(a), z: Math.sin(a) };
  };
  const zoneOpts = (zi, extra = {}) => ({ zone: zi, gap0: CITY_ZONES[zi].gap[0], gap1: CITY_ZONES[zi].gap[1], ...extra });
  const pick = (list) => {
    let total = 0;
    for (const [, w] of list) total += w;
    let t = rnd() * total;
    for (const [n, w] of list) { t -= w; if (t <= 0) return n; }
    return list[list.length - 1][0];
  };

  // ------------------------------------------------------------ roofs and what stands on them
  // A building's roof, and maybe a vent and a water tank (or a stair hut) by
  // its far edge as steps up: the next jump goes from the highest of them.
  function roofBlock(zi, asCheckpoint) {
    const parts = place('roof', flowDir(7), zoneOpts(zi, { gap0: 1.4, gap1: 2.3, forward: true }));
    const roof = parts[0];
    lastRoofS = sOf(roof.x, roof.z);
    const rec = { id: roof.id, props: [] };
    roofs.push(rec);
    if (asCheckpoint) { markCheckpoint(roof); return; }
    if (rnd() < 0.12) return;
    const roofTop = roof.y + roof.hy;
    const cs = Math.cos(roof.yaw), sn = Math.sin(roof.yaw);
    const at = (lx, lz) => ({ x: roof.x + cs * lx + sn * lz, z: roof.z - sn * lx + cs * lz });
    ignore.add(roof.id);
    const two = roof.hz > 4.9 && rnd() < 0.7;
    const lat = rr(-1, 1) * Math.max(0, roof.hx - 2.2);
    // the tall one by the far edge
    const tall = rnd() < 0.55 ? 'tank' : 'hut';
    const tr = tall === 'tank' ? rr(0.95, 1.15) : 0;
    const thx = tall === 'hut' ? rr(0.95, 1.2) : tr, thz = tall === 'hut' ? rr(0.8, 1.0) : tr;
    const tTop = roofTop + (two ? rr(1.7, 1.95) : rr(0.75, 0.95));
    const tz = roof.hz - thz - rr(0.15, 0.4);
    const tp = at(lat, tz);
    const tallC = collider({
      shape: tall === 'tank' ? 'cyl' : 'box', r: tr, hx: thx, hz: thz, hy: (tTop - roofTop) / 2, x: tp.x, y: (tTop + roofTop) / 2, z: tp.z,
      yaw: tall === 'hut' ? roof.yaw : 0, zone: zi, type: tall, onRoof: roof.id,
    });
    let low = null;
    if (two) {
      const vhx = rr(0.7, 0.9), vhz = rr(0.55, 0.7);
      const vTop = roofTop + rr(0.85, 0.98);
      const vz = tz - thz - rr(0.6, 1.1) - vhz;
      if (vz - vhz > -roof.hz + 1.0) {
        const vp = at(lat + rr(-0.6, 0.6), vz);
        low = collider({ shape: 'box', hx: vhx, hz: vhz, hy: (vTop - roofTop) / 2, x: vp.x, y: (vTop + roofTop) / 2, z: vp.z, yaw: roof.yaw, zone: zi, type: 'vent', onRoof: roof.id });
      }
    }
    if (!low) { tallC.hy = (roofTop + rr(0.75, 0.95) - roofTop) / 2; tallC.y = roofTop + tallC.hy; }
    const chain = low ? [low, tallC] : [tallC];
    if (!conflicts(chain)) {
      for (const c of chain) { commit([c], c.type, cursorOf(c)); rec.props.push(c.id); }
    }
    ignore.delete(roof.id);
  }

  // ------------------------------------------------------------ the flow along the route
  let steps = 0, backtracks = 0;
  const snap = () => ({ cur, curIds, prevSpecial, afterBounce, ncols: cols.length, ncp: checkpoints.length, npath: path.length, cpNext, steps, lastRoofS, nroofs: roofs.length, beatK, nfields: fields.length });
  const restore = (st) => {
    cols.length = st.ncols; checkpoints.length = st.ncp; path.length = st.npath; roofs.length = st.nroofs; fields.length = st.nfields;
    cur = st.cur; curIds = st.curIds; prevSpecial = st.prevSpecial; afterBounce = st.afterBounce; cpNext = st.cpNext; steps = st.steps;
    lastRoofS = st.lastRoofS; beatK = st.beatK;
  };
  function flowTo(sEnd, opt = {}) {
    const stack = [];
    for (;;) {
      try { flowStep(sEnd, opt, stack); } catch (e) {
        if (!/stuck/.test(e.message) || stack.length < 2 || ++backtracks > 500) throw e;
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
    const s = sOf(cur.x, cur.z);
    if (s >= sEnd) return;
    stack.push(snap());
    const zi = zoneAt(s + 2);
    if (cpNext < CP_S.length && s >= CP_S[cpNext] - 0.01) {
      if (zi === 0) roofBlock(0, true);
      else { const parts = place('checkpoint', flowDir(), zoneOpts(zi, { forward: true })); markCheckpoint(parts[0]); }
      while (cpNext < CP_S.length && CP_S[cpNext] <= s + 3) cpNext++;
      return;
    }
    // the old quarter: a roof every so often, chimneys, masts and pads between
    if (zi === 0 && !afterBounce && s - lastRoofS > rr(10, 18)) { roofBlock(0, false); steps++; return; }
    const tutorial = steps < 5;
    let type;
    if (tutorial) type = 'pad';
    else if (prevSpecial || afterBounce) { const l = STATIC_NEXT[zi]; type = l[Math.floor(rnd() * l.length)]; }
    else type = pick(opt.types || CITY_ZONES[zi].types);
    if (opt.noMove && SPECIAL.has(type)) type = STATIC_NEXT[zi][0];
    if (type === 'boost') { if (!boostJump(zi)) type = STATIC_NEXT[zi][0]; else { steps++; return; } }
    if (type === 'beat') {
      // a run of tiles that play to the beat
      const n = 3 + Math.floor(rnd() * 3);
      beatK = 0;
      for (let k = 0; k < n; k++) place('beat', flowDir(), zoneOpts(zi, { forward: true }));
      steps += n;
      return;
    }
    place(type, flowDir(), zoneOpts(zi, { tutorial, forward: true, r: tutorial ? rr(1.5, 1.8) : undefined }));
    steps++;
  }

  // A booster and where it throws you: a landing platform 9-12 m further on.
  // The flight is a fixed arc, so nothing may stand in its way.
  function boostJump(zi, opts = {}) {
    const st = snap();
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        const pad = place('boost', flowDir(opts.ahead || 6), zoneOpts(zi, { forward: true, wantTop: Math.max(cur.top - 0.4, Math.min(cur.top + 0.6, wantAt(sOf(cur.x, cur.z) + 3))) }))[0];
        const dir = { x: Math.sin(pad.yaw), z: Math.cos(pad.yaw) };
        const D = opts.D || rr(9, 12), dy = opts.dy !== undefined ? opts.dy : rr(-1.2, 0.6);
        const padTop = pad.y + pad.hy;
        const tgx = pad.x + dir.x * D, tgz = pad.z + dir.z * D, tgy = padTop + dy;
        const T = Math.max(0.75, Math.min(1.15, D / 11.5));
        pad.tgx = tgx; pad.tgy = tgy; pad.tgz = tgz; pad.flight = T;
        // the landing: a deck on the skyway, a big pad elsewhere
        const landType = opts.land || (zi === 2 ? 'deck' : 'pad');
        const land = landType === 'deck'
          ? collider({ shape: 'box', hx: rr(1.6, 1.9), hz: rr(2.8, 3.6), hy: 0.4, x: tgx + dir.x * 0.6, y: tgy - 0.4, z: tgz + dir.z * 0.6, yaw: pad.yaw, zone: zi, pylon: true })
          : landType === 'checkpoint'
            ? collider({ shape: 'cyl', r: 2.4, hy: 0.35, x: tgx + dir.x * 0.4, y: tgy - 0.35, z: tgz + dir.z * 0.4, zone: zi, kind: 'checkpoint', pattern: PAT.CHECK })
            : collider({ shape: 'cyl', r: rr(1.8, 2.1), hy: 0.2, x: tgx + dir.x * 0.4, y: tgy - 0.2, z: tgz + dir.z * 0.4, zone: zi });
        const pl = course.project(land.x, land.z);
        const side = land.shape === 'cyl' ? land.r : Math.hypot(land.hx, land.hz);
        if (Math.abs(pl.d) + side > course.halfW(pl.s) - 0.6) throw new Error('stuck: landing outside');
        // keep the arc clear: sample it against everything around
        const g = 26, vy0 = (tgy - padTop) / T + 0.5 * g * T;
        for (let k = 1; k < 12; k++) {
          const tt = T * k / 12, u = k / 12;
          const px = pad.x + (tgx - pad.x) * u, pz = pad.z + (tgz - pad.z) * u, py = padTop + vy0 * tt - 0.5 * g * tt * tt;
          for (const c of cols) {
            if (c.kind === 'ground' || c === pad) continue;
            const o = c.bnd;
            if (py + 1.8 < o.y0 || py > o.y1 - HEADROOM + 0.3) continue;
            if (Math.hypot(px - o.x, pz - o.z) < o.r + 0.6) throw new Error('stuck: arc blocked');
          }
        }
        if (conflicts([land])) throw new Error('stuck: landing blocked');
        if (land.kind === 'checkpoint') { commit([land], 'checkpoint', cursorOf(land)); markCheckpoint(land); }
        else commit([land], landType, cursorOf(land));
        prevSpecial = true;
        return true;
      } catch (e) {
        if (!/stuck/.test(e.message)) throw e;
        restore(st);
      }
    }
    return false;
  }

  // A grav beam: an emitter pad, a column of rising air H metres high and
  // the platform at its top, a short step off to the side.
  function gravLift(zi, H, opts = {}) {
    const st = snap();
    for (let attempt = 0; attempt < 10; attempt++) {
      try {
        const dirFn = opts.dirFn || flowDir(5);
        const dir = dirFn(attempt);
        const e0 = extentAlong(cur, dir.x, dir.z);
        const R = 1.25, gap = rr(0.9, 1.5);
        const ex = cur.x + dir.x * (e0 + gap + R), ez = cur.z + dir.z * (e0 + gap + R);
        const pe = course.project(ex, ez);
        if (!opts.free && Math.abs(pe.d) + R > course.halfW(pe.s) - 0.6) throw new Error('stuck: lift outside');
        if (opts.clear && !opts.clear(ex, ez, R + 0.25)) throw new Error('stuck: lift in the wall');
        const eTop = cur.top + rr(-0.2, 0.3);
        const landTop = eTop + H;
        const fr = R + 0.1;
        const emitter = collider({
          shape: 'cyl', r: R, hy: 0.22, x: ex, y: eTop - 0.22, z: ez, zone: zi, kind: 'lift', type: 'lift',
          fr, fy1: landTop + 0.85, pylon: !opts.onTower,
        });
        if (conflicts([emitter])) throw new Error('stuck: lift blocked');
        commit([emitter], 'lift', cursorOf(emitter));
        fields.push({ x: ex, z: ez, fr, fy0: eTop, fy1: landTop + 0.85, id: emitter.id, zone: zi });
        // the landing, beside the top of the beam
        const ldir = opts.landDir ? opts.landDir(dir) : dir;
        const lt = opts.landType || 'pad';
        let land;
        const lg = rr(0.45, 0.75);
        if (lt === 'ledge') {
          land = opts.makeLedge(ex, ez, landTop, fr + lg);
          if (!land) throw new Error('stuck: no ledge');
        } else if (lt === 'checkpoint') {
          land = collider({ shape: 'cyl', r: 2.4, hy: 0.35, x: ex + ldir.x * (fr + lg + 2.4), y: landTop - 0.35, z: ez + ldir.z * (fr + lg + 2.4), zone: zi, kind: 'checkpoint', pattern: PAT.CHECK });
        } else {
          const r = rr(1.4, 1.7);
          land = collider({ shape: 'cyl', r, hy: 0.2, x: ex + ldir.x * (fr + lg + r), y: landTop - 0.2, z: ez + ldir.z * (fr + lg + r), zone: zi });
        }
        const pl = course.project(land.x, land.z);
        const side = land.shape === 'cyl' ? land.r : Math.hypot(land.hx, land.hz);
        if (!opts.free && Math.abs(pl.d) + side > course.halfW(pl.s) - 0.6) throw new Error('stuck: lift landing outside');
        if (conflicts([land])) throw new Error('stuck: lift landing blocked');
        if (land.kind === 'checkpoint') { commit([land], 'checkpoint', cursorOf(land)); markCheckpoint(land); }
        else commit([land], lt === 'ledge' ? 'ledge' : 'pad', cursorOf(land));
        liftAdd += H;
        return land;
      } catch (e) {
        if (!/stuck/.test(e.message)) throw e;
        restore(st);
      }
    }
    throw new Error('lift failed at s=' + sOf(cur.x, cur.z).toFixed(1));
  }

  // step towards a point until a platform of radius ext there is within one jump
  function approach(tx, tz, ext, zi, maxGap = 1.8, opt = {}) {
    for (let k = 0; k < 40; k++) {
      const dx = tx - cur.x, dz = tz - cur.z, D = Math.hypot(dx, dz);
      const e0 = extentAlong(cur, dx / D, dz / D);
      const gap = D - e0 - ext;
      if (gap <= maxGap) return gap;
      let r = Math.min(1.3, Math.max(0.8, gap * 0.22)), g = (gap - 2 * r) / 2;
      if (g < 0.6) { r = (gap - 1.2) / 2; g = 0.6; }
      if (r < 0.7) return gap;
      g = Math.min(g, 1.6);
      place(opt.type || 'pad', towardDir(tx, tz), zoneOpts(zi, { fixedGap: g, r, free: true, wantTop: opt.top !== undefined ? opt.top : cur.top + rr(-0.2, 0.4) }));
    }
    throw new Error('approach failed');
  }

  // ------------------------------------------------------------ zone 1: the rooftops
  flowTo(P.AVENUE - 16, { noMove: true });
  // over the wide street onto the avenue: the first booster
  {
    const ok = boostJump(0, { D: 11.5, dy: -0.4, land: 'pad', ahead: 8 });
    if (!ok) throw new Error('first booster');
  }
  // ------------------------------------------------------------ zone 2: the neon avenue
  flowTo(P.SKYWAY - 10);
  // ------------------------------------------------------------ zone 3: the skyway, lifted twice
  for (const ls of LIFTS_S) {
    flowTo(ls - 22);
    flowTo(ls - 6, { types: [['deck', 3], ['pad', 1]], noMove: true });
    gravLift(2, ls === LIFTS_S[0] ? 12 : 13, { landType: ls === LIFTS_S[1] ? 'checkpoint' : 'pad' });
    if (ls === LIFTS_S[1]) cpNext = CP_S.findIndex((v) => v > ls + 5);
  }
  flowTo(P.BEAT - 2);
  // ------------------------------------------------------------ zone 4: the club district
  flowTo(P.ZENITH - 6, { types: [['beat', 5], ['pad', 2], ['speaker', 1], ['drone', 1], ['boost', 1]] });

  // ------------------------------------------------------------ zone 5: round and up the Zenith tower
  const TC = course.toWorld(P.TOWER_S, 0);
  const TA = P.TOWER_A;
  const tf = course.frame(P.TOWER_S);
  const tYaw = Math.atan2(tf.tx, tf.tz);
  const tower = add(collider({
    shape: 'box', hx: TA, hz: TA, hy: TOWER_TOP / 2, x: TC.x, y: TOWER_TOP / 2, z: TC.z, yaw: tYaw,
    kind: 'goal', type: 'tower', zone: 4, pattern: PAT.GOAL, render: false, tall: true,
  }));
  // tower-local frame: u along the tower's local x, v along its local z (the way we came)
  const tcs = Math.cos(tYaw), tsn = Math.sin(tYaw);
  const tw = (lx, lz) => ({ x: TC.x + tcs * lx + tsn * lz, z: TC.z - tsn * lx + tcs * lz });
  const tl = (x, z) => { const dx = x - TC.x, dz = z - TC.z; return { x: tcs * dx - tsn * dz, z: tsn * dx + tcs * dz }; };
  // a point on the loop round the tower at distance `off` from the facade:
  // perimeter coordinate q in [0, 8 TA) counter-clockwise from the corner (-TA, -TA)
  const PER = 8 * TA;
  function onLoop(q, off) {
    q = ((q % PER) + PER) % PER;
    const side = Math.floor(q / (2 * TA)), k = q - side * 2 * TA - TA;   // k in [-TA, TA)
    const e = TA + off;
    switch (side) {
      case 0: return { lx: k, lz: -e, nx: 0, nz: -1, along: { x: 1, z: 0 } };
      case 1: return { lx: e, lz: k, nx: 1, nz: 0, along: { x: 0, z: 1 } };
      case 2: return { lx: -k, lz: e, nx: 0, nz: 1, along: { x: -1, z: 0 } };
      default: return { lx: -e, lz: -k, nx: -1, nz: 0, along: { x: 0, z: -1 } };
    }
  }
  const qOf = (x, z) => {
    const l = tl(x, z);
    const ax = Math.abs(l.x), az = Math.abs(l.z);
    if (az >= ax) return l.z < 0 ? l.x + TA : 4 * TA - l.x + TA;
    return l.x > 0 ? 2 * TA + l.z + TA : 6 * TA - l.z + TA;
  };
  // The climb goes round the tower anticlockwise seen from above: along a
  // face on ledges, round the corner on a square balcony, along the next face.
  // Face f runs from corner f to corner f+1; k is the place along it (-TA..TA).
  const faceQ = (f, k) => f * 2 * TA + k + TA;
  function faceLedge(f, k, top, hx, dep) {
    const L = onLoop(faceQ(f, k), dep);
    const wl = tw(L.lx, L.lz);
    // local z along the facade normal, hx along the facade
    const yawL = tYaw + Math.atan2(L.nx, L.nz);
    const c = collider({ shape: 'box', hx, hz: dep, hy: 0.2, x: wl.x, y: top - 0.2, z: wl.z, yaw: yawL, zone: 4, onTower: true });
    c.face = f; c.k = k;
    return c;
  }
  function balcony(ci, top, d) {
    const sx = ci === 0 || ci === 3 ? -1 : 1, sz = ci < 2 ? -1 : 1;
    const wl = tw(sx * (TA + d), sz * (TA + d));
    const c = collider({ shape: 'box', hx: d, hz: d, hy: 0.2, x: wl.x, y: top - 0.2, z: wl.z, yaw: tYaw, zone: 4, onTower: true });
    c.corner = true; c.face = ci;
    return c;
  }
  const insideTower = (x, z, r) => { const l = tl(x, z); return Math.max(Math.abs(l.x), Math.abs(l.z)) < TA + r; };
  // where along its face a platform ends (the far end, the way we go round)
  function tState(c) {
    if (c.corner) return { f: c.face, fe: -TA };
    const q = ((qOf(c.x, c.z) % PER) + PER) % PER;
    const f = Math.floor(q / (2 * TA)), k = q - f * 2 * TA - TA;
    return { f, fe: k + (c.shape === 'cyl' ? c.r : c.hx) };
  }
  let tcur = null;
  const GN = 1.9;             // the longest gap left before a corner
  const ROOM = 0.9 + 2.0 + 0.6;   // room for one more ledge before it
  const asBeat = beatTile;
  function towerCommit(c, type, cursor) {
    if (type === 'beatledge') asBeat(c);
    if (type === 'checkpoint') { c.hy = 0.3; c.y = c.y + 0.2 - 0.3; }
    if (conflicts([c])) return null;
    commit([c], type === 'beatledge' ? 'beat' : type === 'checkpoint' ? 'checkpoint' : type === 'gondola' ? 'gondola' : 'ledge', cursor || cursorOf(c));
    if (type === 'checkpoint') markCheckpoint(c);
    tcur = tState(c);
    return c;
  }
  // the next step round the tower: rise, the gap wanted and the most allowed
  function towerStep(type, rise, gap, gmax) {
    const { f, fe } = tcur;
    const rem = TA - fe;
    if (rem <= 2.45) {
      // round the corner: a balcony on it (a lower step if the way there is long)
      const r2 = rem > gmax ? Math.max(0, Math.min(rise, (2.55 - rem) / 0.55)) : rise;
      const t2 = type === 'gondola' ? 'ledge' : type;
      return towerCommit(balcony((f + 1) % 4, cur.top + r2, t2 === 'checkpoint' ? 1.35 : rr(0.85, 1.0)), t2);
    }
    const top = cur.top + rise;
    let hx = type === 'checkpoint' ? 1.6 : type === 'gondola' ? 1.3 : rr(1.0, 1.45);
    let g = rr(gap, gmax);
    let after = rem - g - 2 * hx;
    if (after < 0.4 || (after > GN && after < ROOM)) {
      // fit it: leave a short gap to the corner, or room for one more ledge
      const opts = [];
      for (const want of [rr(0.5, 1.5), ROOM + rr(0, 1)]) {
        const g2 = rem - 2 * hx - want;
        if (g2 >= Math.min(gap, 0.7) && g2 <= gmax) opts.push(g2);
      }
      if (opts.length) g = opts[Math.floor(rnd() * opts.length)];
      else { g = 0.7; hx = Math.max(0.7, (rem - g - 0.5) / 2); }
      after = rem - g - 2 * hx;
    }
    const dep = type === 'checkpoint' ? 1.25 : type === 'gondola' ? 0.85 : rr(0.72, 0.9);
    const c = faceLedge(f, fe + g + hx, top, hx, dep);
    if (type === 'gondola') {
      const H = rr(4, 5.5);
      c.kind = 'elevator'; c.dynamic = true; c.ax = c.x; c.ay = c.y; c.az = c.z; c.bx = c.x; c.by = c.y + H; c.bz = c.z;
      c.period = rr(7, 9); c.phase = rnd() * TAU;
      return towerCommit(c, 'gondola', { ...cursorOf(c), top: top + H });
    }
    return towerCommit(c, type);
  }
  {
    // across the plaza to the foot of the climb
    const startK = 4;
    const L = onLoop(faceQ(0, startK), 3);
    const p0 = tw(L.lx, L.lz);
    approach(p0.x, p0.z, 2.4, 4, 1.5, { top: cur.top + 0.2 });
    ignore.add(tower.id);
    {
      const parts = place('checkpoint', towardDir(p0.x, p0.z, 0.12), zoneOpts(4, { free: true, wantTop: cur.top + 0.3 }));
      markCheckpoint(parts[0]);
      if (insideTower(parts[0].x, parts[0].z, parts[0].r + 0.3)) throw new Error('flag in the tower');
      tcur = tState(parts[0]);
    }
    // round and up
    const plan = [
      { rise: 16, types: [['ledge', 5], ['gondola', 1]] },
      { lift: 11 },
      { rise: 14, types: [['ledge', 4], ['beatledge', 2], ['gondola', 1]], cp: true },
      { lift: 12 },
      { until: TOWER_TOP - 0.9, types: [['ledge', 5], ['beatledge', 1]] },
    ];
    const stepOnce = (types, until) => {
      const type = afterBounce || prevSpecial ? 'ledge' : pick(types);
      for (let attempt = 0; attempt < 14; attempt++) {
        const t2 = attempt > 6 ? 'ledge' : type;
        let rise = until !== undefined ? Math.min(until - cur.top + 0.02, rr(0.55, 0.9)) : rr(0.55, 0.9);
        if (t2 === 'gondola') rise = rr(-0.1, 0.2);
        rise = Math.max(t2 === 'gondola' ? -0.1 : 0.2, rise);
        const gap = Math.min(rr(0.9, 1.5), 2.3 - 0.55 * Math.max(0, rise));
        const gmax = Math.max(gap + 0.2, Math.min(GN, 2.55 - 0.55 * Math.max(0, rise)));
        if (towerStep(t2, rise, gap, gmax)) return;
      }
      throw new Error('tower spiral stuck at y=' + cur.top.toFixed(1));
    };
    for (const stage of plan) {
      if (stage.lift) {
        // a beam up the facade: the emitter stands off the wall, the landing
        // ledge beside the top of it, on the same face
        while (TA - tcur.fe < 9) stepOnce([['ledge', 1]]);
        const H = stage.lift;
        const f0 = tcur.f, fe0 = tcur.fe;
        gravLift(4, H, {
          free: true, onTower: true, landType: 'ledge', clear: (x, z, r) => !insideTower(x, z, r),
          dirFn: (attempt) => {
            const L2 = onLoop(faceQ(f0, fe0 + 2.6 + (attempt % 3) * 0.4), 2.0 + (attempt % 2) * 0.3), w2 = tw(L2.lx, L2.lz);
            const dx = w2.x - cur.x, dz = w2.z - cur.z, D = Math.hypot(dx, dz);
            return { x: dx / D, z: dz / D };
          },
          makeLedge: (ex, ez, topL) => {
            const st = tState({ x: ex, z: ez, shape: 'cyl', r: 0 });
            if (st.f !== f0) return null;
            const hx = rr(1.1, 1.4), dep = rr(0.8, 0.9);
            for (let g = 0.45; g <= 0.8; g += 0.05) {
              const k = st.fe + 1.35 + g + hx;
              if (k + hx > TA - 0.4) return null;
              const c = faceLedge(f0, k, topL, hx, dep);
              const dx = c.x - ex, dz = c.z - ez, D = Math.hypot(dx, dz);
              const gg = D - 1.35 - extentAlong(c, -dx / D, -dz / D);
              if (gg >= 0.4 && gg <= 0.85) return c;
            }
            return null;
          },
        });
        tcur = tState(cols[cols.length - 1]);
        continue;
      }
      const until = stage.until !== undefined ? stage.until : cur.top + stage.rise;
      let cpDone = !stage.cp;
      while (cur.top < until - 0.05) {
        if (!cpDone && cur.top > until - 9) {
          let ok = null;
          for (let a = 0; a < 10 && !ok; a++) ok = towerStep('checkpoint', rr(0.3, 0.6), 0.9 + a * 0.05, 1.6);
          if (!ok) throw new Error('no flag on the tower');
          cpDone = true; continue;
        }
        stepOnce(stage.types, stage.until);
      }
    }
    // onto the roof: the goal
    ignore.delete(tower.id);
    path.push({ ids: [tower.id], type: 'goal', entry: tower.id, exit: tower.id });
    tower.route = true;
    tower.cp = checkpoints.length;
    checkpoints.push({ id: tower.id, x: tower.x, y: TOWER_TOP, z: tower.z, zone: 4, nx: 0, nz: 0, goal: true });
  }

  // ------------------------------------------------------------ afterwards
  const goal = tower;
  for (let i = 0; i < path.length; i++) {
    const first = cols[path[i].entry];
    if (first.cp >= 0 && i + 1 < path.length) {
      const nxt = cols[path[i + 1].entry];
      checkpoints[first.cp].nx = nxt.kind === 'orbit' ? nxt.ox : nxt.x;
      checkpoints[first.cp].nz = nxt.kind === 'orbit' ? nxt.oz : nxt.z;
    }
  }
  // the distance along the route at every step (the HUD shows it)
  const pt = (c) => (c.kind === 'mover' ? { x: c.ax, y: c.ay + c.hy, z: c.az } : c.kind === 'orbit' ? { x: c.ox, y: c.oy + c.hy, z: c.oz } : c.kind === 'elevator' ? { x: c.ax, y: c.ay + c.hy, z: c.az } : { x: c.x, y: c.y + c.hy, z: c.z });
  const ptB = (c) => (c.kind === 'mover' ? { x: c.bx, y: c.by + c.hy, z: c.bz } : c.kind === 'elevator' ? { x: c.bx, y: c.by + c.hy, z: c.bz } : c.kind === 'lift' ? { x: c.x, y: c.fy1, z: c.z } : pt(c));
  const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const R = new Float32Array(path.length);
  for (let i = 1; i < path.length; i++) {
    const prv = path[i - 1], nw = path[i];
    const inner = dist3(pt(cols[prv.entry]), ptB(cols[prv.exit]));
    const toC = nw.type === 'goal' ? { x: cols[path[i - 1].exit].x, y: TOWER_TOP, z: cols[path[i - 1].exit].z } : pt(cols[nw.entry]);
    R[i] = R[i - 1] + inner + dist3(ptB(cols[prv.exit]), toC);
  }
  const stepOf = new Map();
  path.forEach((e, i) => { for (const id of e.ids) stepOf.set(id, i); e.R = R[i]; });
  for (const cp of checkpoints) cp.dist = R[stepOf.get(cp.id)];
  // zone of every platform from where it is along the route
  for (const c of cols) {
    if (c.kind === 'ground') continue;
    if (c.onTower || c.type === 'tower') { c.zone = 4; continue; }
    const pc = c.kind === 'orbit' ? { x: c.ox, z: c.oz } : c;
    c.zone = zoneAt(sOf(pc.x, pc.z));
  }
  for (const f of fields) f.zone = cols[f.id].zone;
  for (let i = 0; i < path.length; i++) {
    const c = cols[path[i].entry];
    if (c.kind === 'checkpoint' && c.cp > 0 && !c.onTower) c.zone = zoneAt(sOf(c.x, c.z) + 3);
  }
  checkpoints.forEach((cp) => { cp.zone = cols[cp.id].zone; });
  // colours and patterns for the renderer
  const BEAT_COLS = [0xff2bd6, 0x29f6ff, 0xffd34d, 0x39ffb0];
  let bk = 0;
  for (const c of cols) {
    if (c.kind === 'ground') continue;
    c.color = CITY_ZONES[c.zone].color;
    if (c.kind === 'bounce') c.color = 0x7dff4d;
    else if (c.kind === 'boost') { c.color = 0xffd34d; c.pattern = PAT.BOOST; }
    else if (c.kind === 'lift') { c.color = 0x39ffb0; c.pattern = PAT.LIFT; }
    else if (c.beat) { c.color = BEAT_COLS[bk++ % BEAT_COLS.length]; c.pattern = PAT.BEAT; }
    else if (c.kind === 'goal') c.color = 0xffd34d;
  }
  // where the hero may go sideways, and how low is a fall
  course.coverPlatforms(cols);
  const tops = [];
  for (const e of path) {
    for (const id of e.ids) {
      const c = cols[id];
      if (c.type === 'tower') continue;
      const p = pt(c);
      tops.push({ s: sOf(p.x, p.z), top: c.kind === 'mover' ? Math.min(c.ay, c.by) + c.hy : p.y });
    }
  }
  course.setVoid(tops);

  const dynamic = cols.filter((c) => c.dynamic);
  const routeLen = R[R.length - 1];
  const features = {
    tower: { x: TC.x, z: TC.z, a: TA, top: TOWER_TOP, yaw: tYaw, id: tower.id },
    roofs, fields, bpm: CITY_BPM,
  };
  return {
    map: 'city', colliders: cols, dynamic, checkpoints, path, goal, summitY: TOWER_TOP,
    course, routeLen, stepOf, fields, features, zones: CITY_ZONES, staticTypes: CITY_STATIC,
  };
}
