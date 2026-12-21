// THE VOLCANO: the route. Built from a fixed seed (every player sees the same
// mountain), like the tower: each new platform is placed from the last one
// with a gap and a rise that one jump always covers.
//
// Round the mountain the way runs on ledges a few metres out from the cliff
// (counter-clockwise, about once round per zone); at the rim it crosses into
// the crater and winds up round the lava dome to the top.
//
// What makes it the volcano's own:
//   • pools of lava on the ledges (the lava fields): the lava rises and falls,
//     low stones go under at high tide, loose columns sink under you, a raft
//     of basalt floats across;
//   • geysers that carry you up while they blow (the obsidian cliffs, the crater);
//   • falls of lava across the way that stop for a while;
//   • lava bombs from the crater (the ash cloud): a glowing ring shows where;
//   • vents of hot gas that blow you sideways;
//   • lava fountains spouting up from the lake between two rocks (the crater);
//   • fire crystals hidden beside the way.
import { mulberry32 } from '../rng.js';
import { PAT, TAU } from '../config.js';
import { collider, extentAlong, boundOf as baseBound, cursorOf, KIND_COLORS, sweepHit, attach } from '../level.js';
import { VOLCANO, coneR, domeR, volcanoZoneAt } from './volcanoConfig.js';
import { makeVolcanoBounds } from './volcanoPhys.js';

export { volcanoZoneAt };

const V = VOLCANO;
// the platforms a power-up capsule (and a lava bomb) may land on
export const VOLCANO_STATIC = new Set(['mossy', 'ruin', 'branch', 'stump', 'idol', 'basalt', 'scoria', 'obsidian', 'shard', 'ashrock', 'dome', 'rimstone']);
// what a platform type does
const KIND_OF = {
  vine: 'pendulum', chain: 'pendulum', flower: 'bounce', slab: 'crumble', crust: 'crumble',
  hexcol: 'elevator', spinner: 'spin', pumice: 'bob', float: 'bob',
};
const SPECIAL = new Set(['elevator', 'spin', 'bounce', 'pendulum', 'bob', 'mover']);
// after a special platform, a plain one (per zone)
const PLAIN = [['mossy', 'ruin', 'stump'], ['basalt', 'scoria'], ['basalt', 'obsidian'], ['ashrock', 'scoria'], ['dome', 'basalt']];
const TALL = new Set(['stump', 'idol']);
const BEAM = new Set(['branch', 'shard']);
const SLIP_OBS = 0.55;
const HEADROOM = 2.4;
const Z = V.ZONES.map((z) => z.y0);
const RIM = V.CONE.RIM;

// the space a platform needs (its footprint, its height, room above it)
export function boundOf(c) {
  if (c.kind === 'pendulum') {
    return { x: c.ax, z: c.az, r: c.r + c.len * Math.sin(c.amp) + 0.3, y0: c.ay - c.hy, y1: c.oy + 1 };
  }
  const b = baseBound(c);
  if (c.kind === 'lift') { b.r = Math.max(b.r, c.fr + 0.2); b.y1 = Math.max(b.y1, c.fy1 + HEADROOM); }
  if (c.kind === 'bob') { b.r += c.bobA * 1.2 + 0.1; b.y0 -= c.bobY; b.y1 += c.bobY; }
  if (c.kind === 'sink') b.y0 -= 2;
  return b;
}

// the loop the route follows at a height: round the mountain, or round the dome in the crater
function target(zi, y) {
  if (zi === 4) return domeR(y) + V.RING.S + V.RING.WAVE * Math.sin(y / 17);
  return coneR(y) + V.OUT.D + V.OUT.WAVE * Math.sin(y / 23 + zi * 1.3);
}

function chooseDir(cur, zi, attempt, rnd, aim = null) {
  let a;
  if (aim) {
    a = Math.atan2(aim.z - cur.z, aim.x - cur.x) + (rnd() - 0.5) * 0.3;
    if (attempt) a += (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * 0.2;
    return { x: Math.cos(a), z: Math.sin(a) };
  }
  const R = Math.hypot(cur.x, cur.z) || 1;
  const rx = cur.x / R, rz = cur.z / R;
  const tx = -rz, tz = rx;                       // counter-clockwise
  const pull = Math.max(-0.7, Math.min(0.7, (target(zi, cur.top) - R) * 0.15));
  a = Math.atan2(tz + rz * pull, tx + rx * pull);
  a += (rnd() - 0.5) * 0.8;
  if (attempt) a += (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * 0.28;
  return { x: Math.cos(a), z: Math.sin(a) };
}

function pickWeighted(list, rnd) {
  let total = 0;
  for (const [, w] of list) total += w;
  let t = rnd() * total;
  for (const [name, w] of list) { t -= w; if (t <= 0) return name; }
  return list[list.length - 1][0];
}

// one platform of a type, placed from the cursor in a direction
function build(type, cur, dir, zi, rnd, ctx) {
  const R = V.ZONE_SET[zi];
  const kind = type === 'checkpoint' ? 'checkpoint' : KIND_OF[type] || 'static';
  const rr = (a, b) => a + (b - a) * rnd();
  let rise0 = R.rise[0], rise1 = R.rise[1], gap0 = R.gap[0], gap1 = R.gap[1];
  if (ctx.tutorial) { rise0 = 0.35; rise1 = 0.75; gap0 = 1.1; gap1 = 1.7; }
  if (ctx.afterBounce) { rise0 = 3.8; rise1 = 4.5; gap0 = 0.8; gap1 = 1.8; }
  if (kind === 'elevator' || kind === 'bounce') { rise0 = 0.2; rise1 = 0.5; }
  if (kind === 'checkpoint') { rise0 = 0.3; rise1 = 0.7; gap1 = Math.min(gap1, 1.95); }
  if (ctx.afterSlip) gap1 = Math.min(gap1, 1.5);
  if (ctx.flat) { rise0 = 0.15; rise1 = 0.45; gap1 = Math.min(gap1, 1.95); }
  const rise = rr(rise0, rise1);
  let gmax = ctx.afterBounce ? gap1 : Math.min(gap1, 2.9 - 0.55 * rise);
  if (TALL.has(type)) gmax -= 0.2;
  if (BEAM.has(type)) gmax -= 0.15;
  if (kind === 'spin') gmax -= 0.25;
  if (kind === 'pendulum') gmax -= 0.3;
  if (kind === 'bob') gmax -= 0.4;
  const gap = rr(Math.max(0.6, Math.min(gap0, gmax)), Math.max(0.6, gmax));
  const e0 = extentAlong(cur, dir.x, dir.z);
  const top = cur.top + rise;
  const yaw = Math.atan2(dir.x, dir.z);
  const at = (ext) => ({ x: cur.x + dir.x * (e0 + gap + ext), z: cur.z + dir.z * (e0 + gap + ext) });
  const parts = [];
  let cursor, main;
  const boxP = (hx, hy, hz, o = {}) => {
    const p = at(hz);
    const c = collider({ shape: 'box', hx, hy, hz, x: p.x, y: top - hy, z: p.z, yaw, zone: zi, ...o });
    parts.push(c); cursor = cursorOf(c); return c;
  };
  const cylP = (r, hy, o = {}) => {
    const p = at(r);
    const c = collider({ shape: 'cyl', r, hy, x: p.x, y: top - hy, z: p.z, zone: zi, ...o });
    parts.push(c); cursor = cursorOf(c); return c;
  };
  const crumble = { kind: 'crumble', dynamic: true, color: KIND_COLORS.crumble, pattern: PAT.CRUMBLE, crDelay: V.CRUMBLE.DELAY, crBack: V.CRUMBLE.BACK };
  const bounce = { kind: 'bounce', color: KIND_COLORS.bounce, pattern: PAT.BOUNCE };

  switch (type) {
    // ---------------------------------------------------------- the jungle
    case 'mossy': main = cylP(rr(1.15, 1.5), rr(0.35, 0.6)); break;
    case 'ruin': {
      const big = ctx.tutorial;
      main = boxP(big ? rr(1.7, 2.1) : rr(1.2, 1.6), rr(0.4, 0.7), big ? rr(1.5, 1.9) : rr(1.0, 1.4));
      break;
    }
    case 'branch': main = boxP(0.55, 0.35, rr(2.0, 2.6)); break;
    case 'stump': main = cylP(rr(1.0, 1.25), rr(0.8, 1.2)); break;
    case 'idol': main = boxP(1.25, 0.95, 1.1); break;
    // mossy stones in the spray of a waterfall: slippery
    case 'wetstone': main = cylP(rr(1.15, 1.4), 0.4, { slip: true }); break;
    case 'flower': main = cylP(1.05, 0.25, bounce); break;
    case 'slab': main = boxP(1.3, 0.3, 1.3, crumble); break;
    // ---------------------------------------------------------- the lava
    case 'basalt': main = cylP(rr(1.15, 1.5), rr(0.5, 0.9)); break;
    case 'scoria': main = cylP(rr(1.1, 1.4), rr(0.35, 0.6)); break;
    // a crust of cooled lava over hot lava: it cracks and falls in
    case 'crust': main = boxP(rr(1.2, 1.45), 0.22, rr(1.1, 1.35), crumble); break;
    // glassy black obsidian: the feet find little grip
    case 'obsidian': main = boxP(rr(1.2, 1.6), rr(0.3, 0.5), rr(1.0, 1.3), { slip: SLIP_OBS }); break;
    case 'shard': main = boxP(0.6, 0.3, rr(1.9, 2.5), { slip: SLIP_OBS }); break;
    case 'ashrock': main = cylP(rr(1.15, 1.45), rr(0.4, 0.7)); break;
    case 'dome': main = boxP(rr(1.3, 1.7), rr(0.4, 0.7), rr(1.1, 1.4)); break;
    case 'rimstone': main = boxP(1.5, 0.45, 1.3); break;
    // ---------------------------------------------------------- turning
    case 'spinner': main = cylP(rr(2.0, 2.4), 0.35, { pattern: PAT.SPIN, kind: 'spin', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.6, 0.85) }); break;
    // ---------------------------------------------------------- floating in the heat (they bob)
    case 'pumice': case 'float': {
      const big = type === 'float';
      main = cylP(big ? rr(1.4, 1.7) : rr(1.3, 1.5), big ? 0.6 : 0.45, {
        kind: 'bob', dynamic: true, rest: true, bobA: big ? 0.35 : 0.3, bobY: big ? 0.28 : 0.2,
        period: rr(6, 8), phase: rnd() * TAU,
      });
      main.ax = main.x; main.ay = main.y; main.az = main.z;
      break;
    }
    // ---------------------------------------------------------- columns of basalt going up and down
    case 'hexcol': {
      const r = 1.25, hy = 2.0, p = at(r), Hh = rr(4, 6), y = top - hy;
      main = collider({
        shape: 'cyl', r, hy, x: p.x, y, z: p.z, zone: zi,
        kind: 'elevator', dynamic: true, ax: p.x, ay: y, az: p.z, bx: p.x, by: y + Hh, bz: p.z,
        period: rr(7, 9), phase: rnd() * TAU,
      });
      parts.push(main);
      cursor = { x: p.x, z: p.z, top: top + Hh, shape: 'cyl', hx: r, hz: r, r, yaw: 0 };
      break;
    }
    // ---------------------------------------------------------- swinging
    case 'vine': case 'chain': {
      // a stone on a liana (the jungle) or a slab of basalt on a chain: it swings sideways
      const r = rr(1.4, 1.7), hy = 0.25, p = at(r), len = rr(V.PENDULUM.LEN[0], V.PENDULUM.LEN[1]);
      const y = top - hy;
      main = collider({
        shape: 'cyl', r, hy, x: p.x, y, z: p.z, zone: zi, kind: 'pendulum', dynamic: true, rest: true,
        ax: p.x, ay: y, az: p.z, ox: p.x, oy: top + len, oz: p.z, len, wnx: -dir.z, wnz: dir.x,
        amp: V.PENDULUM.DEG * Math.PI / 180, period: rr(V.PENDULUM.PERIOD[0], V.PENDULUM.PERIOD[1]), phase: rnd() * TAU,
      });
      parts.push(main); cursor = cursorOf(main);
      break;
    }
    case 'perch': main = cylP(rr(0.95, 1.1), 0.5); break;
    case 'checkpoint': main = cylP(2.4, 0.35, { kind: 'checkpoint', pattern: PAT.CHECK }); break;
    default: throw new Error('unknown volcano platform ' + type);
  }
  for (const c of parts) if (!c.type) c.type = type;
  return { parts, cursor, main };
}

// the ropes of a swinging stone (local x, z; the stone does not turn): two on
// each side across the swing, just out from the rim
// the flat rock round a pool of lava (from the lava's edge, m) and its rocks
export const POOL_RIM = Object.freeze({ IN: 0.15, OUT: 2.0, LIP: 0.4, ROCKS: 14 });

export function pendulumRopes(c) {
  const R = c.r + 0.12, ux = c.wnz, uz = -c.wnx;   // along the way
  const out = [];
  for (const s of [-1, 1]) for (const t of [-0.4, 0.4]) out.push([c.wnx * R * s + ux * t, c.wnz * R * s + uz * t]);
  return out;
}

export function generateVolcano(opts = {}) {
  const t0 = Date.now();
  const rnd = mulberry32(V.SEED);
  const rr = (a, b) => a + (b - a) * rnd();
  const cols = [], checkpoints = [], path = [], fields = [], alts = [];
  const pools = [], lavafalls = [], bombs = [], fans = [], fountains = [], crystals = [];
  const reserved = [];       // space kept free (a pool and the air over it)
  const add = (c) => { c.id = cols.length; c.bnd = boundOf(c); cols.push(c); return c; };
  const struct = (o) => add(collider({ kind: 'wall', noGrab: true, render: false, pattern: PAT.NONE, ...o }));

  const ctx = { tutorial: false, afterBounce: false, afterSlip: false, flat: false, aim: null };
  // the jungle floor round the mountain
  struct({ shape: 'box', hx: 420, hy: 0.5, hz: 420, x: 0, y: -0.5, z: 0, kind: 'ground', type: 'ground' });
  // the crater's rim: a ring of rock you can walk round (the slope and the walls are kept out by makeVolcanoBounds)
  const RIM_N = 36, rimMid = (V.CRATER.RIM_R + V.CONE.TOP_R) / 2, rimHalf = (V.CONE.TOP_R - V.CRATER.RIM_R) / 2 + 0.2;
  for (let i = 0; i < RIM_N; i++) {
    const a = (i / RIM_N) * TAU;
    struct({ shape: 'box', hx: rimHalf, hy: 3, hz: rimMid * Math.PI / RIM_N + 0.25, x: Math.cos(a) * rimMid, y: RIM - 3, z: Math.sin(a) * rimMid, yaw: -a, type: 'rim', zone: 3 });
  }

  // ------------------------------------------------------------ fitting a platform in
  const SKIP = new Set(['ground', 'wall']);
  const fits = (b, zi) => {
    const d = Math.hypot(b.x, b.z);
    if (b.y0 < -0.01) return false;
    if (b.y0 < RIM + 1) {
      // out of the slope (it is wider lower down), and not far out over the jungle
      const yLow = Math.max(0, Math.min(b.y0 - 1.5, RIM - 1));
      if (d - b.r < coneR(yLow) + 1.2) return false;
      if (d + b.r > coneR(Math.min(b.y0, RIM - 1)) + 34) return false;
    }
    if (zi === 4 && b.y0 >= RIM + 1) {
      // round the dome, over the lake (not out past the rim; over the rim only while crossing it)
      if (d - b.r < domeR(b.y0 - 1) + 1.5) return false;
      if (d + b.r > (ctx.flat ? 82 : 50)) return false;
    }
    return true;
  };
  const clash = (b, exclude) => {
    for (const a of arms) if (armHit(a, b)) return true;   // (the arms the stones hang from: below)
    for (const o of reserved) {
      if (b.y0 >= o.y1 || o.y0 >= b.y1) continue;
      const dx = b.x - o.x, dz = b.z - o.z, rr2 = b.r + o.r;
      if (dx * dx + dz * dz < rr2 * rr2 && !(o.pool !== undefined && exclude.pool === o.pool)) return true;
    }
    for (const c of cols) {
      if (SKIP.has(c.kind) || exclude.has(c.id)) continue;
      const o = c.bnd;
      if (b.y0 >= o.y1 || o.y0 >= b.y1) continue;
      const dx = b.x - o.x, dz = b.z - o.z, rr2 = b.r + o.r + 0.5;
      if (dx * dx + dz * dz < rr2 * rr2) return true;
    }
    return false;
  };
  // each swinging stone hangs from an arm: a bough (or a spur of basalt) out of the
  // slope, or out of the dome in the crater; nothing may be put across it
  const arms = [];
  const armOf = (c) => {
    const d = Math.hypot(c.ox, c.oz) || 1, ux = c.ox / d, uz = c.oz / d;
    const y = c.oy + 1.4;
    let rIn;
    if (c.zone === 4) {
      if (domeR(y + 1.5) < 3) return null;          // over the top of the dome: nothing to hang from
      rIn = Math.max(0, domeR(y) - 3);
    } else {
      if (y + 1.5 > RIM - 1) return null;            // up at the rim: no slope above it
      rIn = coneR(y) - 8;                            // (well into the slope, past its gullies)
    }
    if (d - rIn > (c.zone === 4 ? 42 : 28)) return null;
    return { x0: c.ox, z0: c.oz, x1: ux * rIn, z1: uz * rIn, y0: c.oy - 0.5, y1: c.oy + 2.6, y: y, r: 0.7 };
  };
  const armHit = (a, b, m = 0.3) => {
    if (b.y0 >= a.y1 || a.y0 >= b.y1) return false;
    const vx = a.x1 - a.x0, vz = a.z1 - a.z0, l2 = vx * vx + vz * vz || 1;
    const t = Math.max(0, Math.min(1, ((b.x - a.x0) * vx + (b.z - a.z0) * vz) / l2));
    return Math.hypot(b.x - (a.x0 + vx * t), b.z - (a.z0 + vz * t)) < b.r + a.r + m;
  };
  const armClear = (p, exclude) => {
    const a = armOf(p);
    if (!a) return false;
    for (const o of reserved) if (armHit(a, o, 0)) return false;
    for (const c of cols) if (!SKIP.has(c.kind) && !exclude.has(c.id) && armHit(a, c.bnd)) return false;
    for (const k of arms) if (armHit(a, { x: (k.x0 + k.x1) / 2, z: (k.z0 + k.z1) / 2, r: Math.hypot(k.x1 - k.x0, k.z1 - k.z0) / 2 + k.r, y0: k.y0, y1: k.y1 })) return false;
    return true;
  };
  const conflicts = (parts, zi, exclude) => parts.some((p) => {
    const b = boundOf(p);
    if (!fits(b, zi) || clash(b, exclude)) return true;
    return p.kind === 'pendulum' && !armClear(p, exclude);
  });

  // ------------------------------------------------------------ the start: a flag on the jungle floor
  const R0 = target(0, 0);
  const start = add(collider({
    shape: 'cyl', r: 3.2, hy: 0.3, x: R0, y: 0.3, z: 0, kind: 'checkpoint', type: 'checkpoint', cp: 0, zone: 0, pattern: PAT.CHECK,
  }));
  checkpoints.push({ id: start.id, x: start.x, y: start.y + start.hy, z: start.z, zone: 0, nx: 0, nz: 0 });
  path.push({ ids: [start.id], type: 'checkpoint' });
  let cur = cursorOf(start), curIds = new Set([start.id]);
  let prevSpecial = false;
  const markCp = (c) => {
    c.cp = checkpoints.length;
    checkpoints.push({ id: c.id, x: c.x, y: c.y + c.hy, z: c.z, zone: c.zone, nx: 0, nz: 0 });
  };
  const commit = (parts, type, cursor, o = {}) => {
    for (const p of parts) add(p);
    for (const p of parts) if (p.kind === 'pendulum') { const a = armOf(p); arms.push(a); p.arm = [a.x1, a.y, a.z1]; }
    path.push({ ids: parts.map((p) => p.id), type, ...(o.entry ? { entry: o.entry.id, exit: o.entry.id } : {}) });
    cur = cursor;
    curIds = new Set(parts.map((p) => p.id));
  };

  // the steps right before and after a swinging pan keep out of its swing
  const swingOK = (parts, ids = curIds) => {
    for (const id of ids) {
      const q = cols[id];
      if (!q) continue;
      for (const p of parts) {
        if (q.kind === 'pendulum' && sweepHit(q, p)) return false;
        if (p.kind === 'pendulum' && sweepHit(p, q)) return false;
      }
    }
    return true;
  };
  // the last way out: a calmer swing (down to about a quarter) that clears the step
  const calmOK = (parts, ids = curIds) => {
    const pairs = [];
    for (const id of ids) {
      const q = cols[id];
      if (!q) continue;
      for (const p of parts) {
        if (q.kind === 'pendulum') pairs.push([q, p]);
        if (p.kind === 'pendulum') pairs.push([p, q]);
      }
    }
    const amp0 = pairs.map(([q]) => q.amp);
    for (let k = 0; k < 9; k++) {
      if (pairs.every(([q, p]) => !sweepHit(q, p))) {
        for (const [q] of pairs) if (q.bnd) q.bnd = boundOf(q);
        return true;
      }
      for (const [q, p] of pairs) if (sweepHit(q, p)) q.amp *= 0.85;
    }
    pairs.forEach(([q], i) => { q.amp = amp0[i]; });
    return false;
  };
  const place = (type, zi) => {
    for (let attempt = 0; attempt < 30; attempt++) {
      let t = type;
      if (attempt >= 12 && t !== 'checkpoint') t = PLAIN[zi][attempt % PLAIN[zi].length];
      // (a plain one tries the same directions again, from straight on)
      const dir = chooseDir(cur, zi, attempt >= 12 && t !== type ? attempt - 12 : attempt, rnd, ctx.aim);
      const cand = build(t, cur, dir, zi, rnd, ctx);
      if (!conflicts(cand.parts, zi, curIds) && swingOK(cand.parts)) return { ...cand, type: t };
    }
    // (hemmed in by the swing of a pan close by: its exact swing, not the circle round it)
    const prevPend = cols.filter((c) => c.kind === 'pendulum' && Math.hypot(c.ox - cur.x, c.oz - cur.z) < 18 && Math.abs(c.oy - cur.top) < 16).map((c) => c.id);
    const near = new Set([...curIds, ...prevPend]);
    if (prevPend.length) {
      const both = near;
      for (let attempt = 0; attempt < 30; attempt++) {
        const t = type === 'checkpoint' ? type : PLAIN[zi][attempt % PLAIN[zi].length];
        const dir = chooseDir(cur, zi, attempt, rnd, ctx.aim);
        const cand = build(t, cur, dir, zi, rnd, ctx);
        if (!conflicts(cand.parts, zi, both) && swingOK(cand.parts, both)) return { ...cand, type: t };
      }
    }
    for (let attempt = 0; attempt < 30; attempt++) {
      const t = type === 'checkpoint' ? type : PLAIN[zi][attempt % PLAIN[zi].length];
      const dir = chooseDir(cur, zi, attempt, rnd, ctx.aim);
      const cand = build(t, cur, dir, zi, rnd, ctx);
      if (!conflicts(cand.parts, zi, near) && calmOK(cand.parts, near)) return { ...cand, type: t };
    }
    if (opts.debug) {
      const dir = chooseDir(cur, zi, 0, rnd, ctx.aim);
      const cand = build(type, cur, dir, zi, rnd, ctx);
      opts.debug('type ' + type + ' ctx ' + JSON.stringify(ctx));
      for (const p of cand.parts) {
        const b = boundOf(p);
        opts.debug(`cur ${cur.x.toFixed(1)},${cur.z.toFixed(1)} top ${cur.top.toFixed(1)} -> ${b.x.toFixed(1)},${b.z.toFixed(1)} r ${b.r.toFixed(1)} fits ${fits(b, zi)} coneR ${coneR(b.y0).toFixed(1)} d ${Math.hypot(b.x, b.z).toFixed(1)}`);
        for (const c of cols) {
          if (SKIP.has(c.kind) || curIds.has(c.id)) continue;
          const o = c.bnd;
          if (b.y0 >= o.y1 || o.y0 >= b.y1) continue;
          if (Math.hypot(b.x - o.x, b.z - o.z) < b.r + o.r + 0.5) opts.debug(`  clash #${c.id} ${c.type} ${c.kind} at ${o.x.toFixed(1)},${o.z.toFixed(1)} r ${o.r.toFixed(1)} y ${o.y0.toFixed(1)}..${o.y1.toFixed(1)}`);
        }
        for (const o of reserved) if (!(b.y0 >= o.y1 || o.y0 >= b.y1) && Math.hypot(b.x - o.x, b.z - o.z) < b.r + o.r) opts.debug('  reserved pool ' + o.pool);
      }
    }
    throw new Error(`volcano generation got stuck in zone ${zi + 1} at y=${cur.top.toFixed(1)}`);
  };
  // a step of the way, of a type (with the after-effects on the next one)
  const step = (type, zi) => {
    const res = place(type, zi);
    const kind = KIND_OF[res.type] || 'static';
    commit(res.parts, res.type, res.cursor);
    if (res.type === 'checkpoint') markCp(res.main);
    ctx.afterBounce = kind === 'bounce';
    ctx.afterSlip = !!res.main.slip;
    prevSpecial = SPECIAL.has(kind);
    return res;
  };

  // ------------------------------------------------------------ a pool of lava on a ledge
  // mode: 'stones' (stones, some low ones that go under at high tide, loose
  // columns that sink), 'columns' (mostly sinking columns), 'raft' (a raft of
  // basalt floats across and back)
  const PL = V.POOL;
  const pool = (zi, mode) => {
    const R = Math.hypot(cur.x, cur.z) || 1;
    const ux = cur.x / R, uz = cur.z / R, tx = -uz, tz = ux;
    for (let attempt = 0; attempt < 40; attempt++) {
      // out from the cliff a little more than the way: the pool is a balcony
      const phi = 0.15 + (attempt % 10) * 0.11 + Math.floor(attempt / 10) * 0.05;
      let dx = tx * Math.cos(phi) + ux * Math.sin(phi), dz = tz * Math.cos(phi) + uz * Math.sin(phi);
      const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
      const r = rr(PL.R[0], PL.R[1]) + (mode === 'raft' ? 1.2 : 0);
      const e0 = extentAlong(cur, dx, dz);
      const cx = cur.x + dx * (e0 + 0.9 + r), cz = cur.z + dz * (e0 + 0.9 + r);
      const amp = rr(PL.AMP[0], PL.AMP[1]);
      const yMax = cur.top - PL.SAFE - 0.15;          // the highest the lava comes
      const y0 = yMax - amp;
      const pb = { x: cx, z: cz, r: r + 1.6, y0: y0 - 2, y1: yMax + 4.5 };
      if (!fits(pb, zi) || clash(pb, curIds) || !swingOK([{ shape: 'cyl', kind: 'static', x: cx, z: cz, r: pb.r, y: (pb.y0 + pb.y1) / 2, hy: (pb.y1 - pb.y0) / 2 }])) continue;
      const P = { id: pools.length, x: cx, z: cz, r, y0, amp, period: rr(PL.PERIOD[0], PL.PERIOD[1]), phase: rnd() * TAU, zone: zi, mode };
      // where the way leaves the pool: across it, turned back along the mountain
      const ex = cx + (dx * 0.55 + tx * 0.45) * (r - 1.6), ez = cz + (dz * 0.55 + tz * 0.45) * (r - 1.6);
      const inside = (c) => { const b = boundOf(c); return Math.hypot(b.x - cx, b.z - cz) + b.r <= r - 0.25; };
      const stones = [];
      let k = 0, c0 = cur, ok = true, unsafe = 0;
      const local = new Set(curIds);
      local.pool = P.id;
      const roleOf = (i) => {
        if (mode === 'columns') return i % 3 === 2 ? 'poolstone' : 'sinkcol';
        const pat = ['tidestone', 'poolstone', 'sinkcol', 'tidestone', 'poolstone', 'tidestone', 'sinkcol', 'poolstone'];
        return pat[i % pat.length];
      };
      if (mode === 'raft') {
        // the raft: from beside the way in, across to the way out
        const hx = 1.45, hy = 0.4, topR = yMax + 0.4;
        const g0 = rr(0.9, 1.3);
        const A = { x: cur.x + dx * (e0 + g0 + hx), z: cur.z + dz * (e0 + g0 + hx) };
        const Bd = Math.hypot(ex - A.x, ez - A.z);
        const ux2 = (ex - A.x) / Bd, uz2 = (ez - A.z) / Bd;
        const B = { x: ex - ux2 * 1.2, z: ez - uz2 * 1.2 };
        const raft = collider({
          shape: 'box', hx, hy, hz: hx, x: A.x, y: topR - hy, z: A.z, yaw: Math.atan2(ux2, uz2), zone: zi,
          kind: 'mover', dynamic: true, ax: A.x, ay: topR - hy, az: A.z, bx: B.x, by: topR - hy, bz: B.z,
          period: rr(V.RAFT.PERIOD[0], V.RAFT.PERIOD[1]), phase: rnd() * TAU, type: 'raft', pool: P.id, roll: 0.03,
        });
        // (both ends in the pool: the way between them is too)
        const br = Math.hypot(hx, hx);
        if (Math.hypot(A.x - cx, A.z - cz) + br > r + 0.3 || Math.hypot(B.x - cx, B.z - cz) + br > r + 0.3) continue;
        if (clash(boundOf(raft), local)) continue;
        stones.push({ parts: [raft], cursor: { x: B.x, z: B.z, top: topR, shape: 'box', hx, hz: hx, r: hx, yaw: raft.yaw }, type: 'raft', entry: raft });
        c0 = stones[0].cursor;
      }
      for (; ok && mode !== 'raft'; k++) {
        if (Math.hypot(c0.x - ex, c0.z - ez) < 2.4 || k > 14) break;
        let role = roleOf(k);
        if (role !== 'poolstone') unsafe++; else unsafe = 0;
        if (unsafe > 2) { role = 'poolstone'; unsafe = 0; }
        let placed = null;
        for (let a2 = 0; a2 < 24 && !placed; a2++) {
          let ang = Math.atan2(ez - c0.z, ex - c0.x) + (rnd() - 0.5) * 0.6;
          if (a2) ang += (a2 % 2 ? 1 : -1) * Math.ceil(a2 / 2) * 0.22;
          const ddx = Math.cos(ang), ddz = Math.sin(ang);
          const top = role === 'tidestone' ? y0 + amp * rr(0.35, 0.55) : yMax + rr(0.35, 0.7);
          const rise = top - c0.top;
          const gmax = Math.min(1.8, 2.9 - 0.55 * Math.max(0, rise));
          const gap = rr(0.9, Math.max(0.95, gmax));
          const rad = role === 'sinkcol' ? rr(0.95, 1.1) : rr(1.05, 1.35);
          const e1 = extentAlong(c0, ddx, ddz);
          const px = c0.x + ddx * (e1 + gap + rad), pz = c0.z + ddz * (e1 + gap + rad);
          const hy = role === 'sinkcol' ? 1.4 : 0.9;
          const o = { shape: 'cyl', r: rad, hy, x: px, y: top - hy, z: pz, zone: zi, type: role, pool: P.id };
          if (role === 'sinkcol') Object.assign(o, { kind: 'sink', dynamic: true, pattern: PAT.CRUMBLE, sinkDelay: V.SINK.DELAY, sinkV: V.SINK.V, sinkBack: V.SINK.BACK, wl: yMax });
          const c = collider(o);
          if (!inside(c) || clash(boundOf(c), local) || !swingOK([c])) continue;
          placed = c;
        }
        if (!placed) { ok = false; break; }
        stones.push({ parts: [placed], cursor: cursorOf(placed), type: placed.type });
        local.add(-1);
        c0 = cursorOf(placed);
        // (the next stone may not overlap this one)
        placed.bnd = boundOf(placed);
        reserved.push({ x: placed.x, z: placed.z, r: placed.bnd.r + 0.5, y0: placed.bnd.y0, y1: placed.bnd.y1, tmp: true });
      }
      // (the stones placed so far were held in reserve only for each other)
      for (let i = reserved.length - 1; i >= 0; i--) if (reserved[i].tmp) reserved.splice(i, 1);
      if (!ok) continue;
      // the last one: a safe stone by the way out
      let exitC = null;
      for (let a2 = 0; a2 < 24 && !exitC; a2++) {
        let ang = Math.atan2(ez - c0.z, ex - c0.x) + (rnd() - 0.5) * 0.4;
        if (a2) ang += (a2 % 2 ? 1 : -1) * Math.ceil(a2 / 2) * 0.22;
        const ddx = Math.cos(ang), ddz = Math.sin(ang);
        const top = Math.max(yMax + 0.5, c0.top + rr(0.1, 0.4));
        const rise = top - c0.top;
        const gap = rr(0.9, Math.max(0.95, Math.min(1.7, 2.9 - 0.55 * Math.max(0, rise))));
        const rad = 1.4, e1 = extentAlong(c0, ddx, ddz);
        const px = c0.x + ddx * (e1 + gap + rad), pz = c0.z + ddz * (e1 + gap + rad);
        const c = collider({ shape: 'cyl', r: rad, hy: 0.9, x: px, y: top - 0.9, z: pz, zone: zi, type: 'poolstone', pool: P.id });
        const b = boundOf(c);
        // (on the shore: half in the lava, so the way goes on out of the pool)
        const dc = Math.hypot(b.x - cx, b.z - cz);
        if (dc > r + 0.8 || dc < r - 0.6) continue;
        const ids = new Set(stones.flatMap((s) => s.parts.map((p) => p.id)));
        ids.pool = P.id;
        if (clash(b, ids)) continue;
        exitC = c;
      }
      if (!exitC) continue;
      stones.push({ parts: [exitC], cursor: cursorOf(exitC), type: 'poolstone' });
      // all fine: the pool and its stones go in
      pools.push(P);
      for (const s of stones) {
        commit(s.parts, s.type, s.cursor, s.entry ? { entry: s.entry } : {});
      }
      reserved.push({ x: cx, z: cz, r: r + 0.6, y0: y0 - 2, y1: yMax + 4.5, pool: P.id });
      curIds.pool = P.id;
      ctx.afterBounce = false; ctx.afterSlip = false; prevSpecial = false;
      return true;
    }
    return false;
  };

  // ------------------------------------------------------------ a geyser: steam carries you up to a ledge
  const GY = V.GEYSER;
  const geyser = (zi, o = {}) => {
    const R = o.r || GY.R;
    for (let attempt = 0; attempt < 40; attempt++) {
      const dir = chooseDir(cur, zi, attempt, rnd);
      const e0 = extentAlong(cur, dir.x, dir.z), gap = rr(0.9, 1.4);
      const ex = cur.x + dir.x * (e0 + gap + R), ez = cur.z + dir.z * (e0 + gap + R);
      const eTop = cur.top + rr(-0.1, 0.3);
      const rise = o.rise || rr(GY.RISE[0], GY.RISE[1]);
      const landTop = eTop + rise;
      const fr = R + 0.1;
      const emitter = collider({
        shape: 'cyl', r: R, hy: 0.3, x: ex, y: eTop - 0.3, z: ez, zone: zi, kind: 'lift', type: o.type || 'geyser', fr, fy1: landTop + 1.0,
      });
      const eb = boundOf(emitter);
      if (!fits(eb, zi) || clash(eb, curIds) || !swingOK([emitter])) continue;
      // land beside the column, on along the way
      const nd = chooseDir({ ...cursorOf(emitter), top: landTop }, zi, 0, rnd);
      const lr = rr(1.5, 1.8), d = fr + rr(0.5, 0.65) + lr;
      const land = collider({
        shape: 'cyl', r: lr, hy: 0.6, x: ex + nd.x * d, y: landTop - 0.6, z: ez + nd.z * d, zone: zi, type: 'ledge',
      });
      const lb = boundOf(land);
      if (!fits(lb, zi) || clash(lb, curIds) || !swingOK([land])) continue;
      commit([emitter], o.type || 'geyser', cursorOf(emitter));
      fields.push({
        x: ex, z: ez, fr, fy0: eTop, fy1: landTop + 1.0, id: emitter.id, zone: zi,
        ...(o.always ? { heat: true } : { geyser: true, period: rr(GY.PERIOD[0], GY.PERIOD[1]), dur: GY.ON, phase: rnd() * TAU }),
      });
      commit([land], 'ledge', cursorOf(land));
      ctx.afterBounce = false; ctx.afterSlip = false; prevSpecial = false;
      return true;
    }
    return false;
  };

  // the flags: about every CP_EVERY m (one at the start of each zone)
  const ends = Z.map((y0, zi) => (zi < 3 ? Z[zi + 1] : zi === 3 ? RIM + 2.5 : V.SUMMIT - 1.1));
  const cpYs = Z.map((y0, zi) => {
    const y1 = zi < 4 ? Z[zi + 1] : V.SUMMIT, n = Math.max(1, Math.round((y1 - y0) / V.CP_EVERY));
    return Array.from({ length: n }, (_, k) => y0 + (k * (y1 - y0)) / n).filter((y) => y > 0 && y < ends[zi] - 5);
  });
  // what each zone has, by height: pools (lava fields), geysers (obsidian, crater)
  const POOLS = [[], [212, 248, 286, 322, 358, 388], [436, 520], [650], []];
  const POOL_MODES = ['stones', 'raft', 'columns', 'stones', 'raft', 'stones', 'columns', 'stones', 'stones'];
  const GEYSERS = [[], [], [412, 448, 478, 512, 548, 578], [], [818, 905, 950]];
  const HEAT_Y = 860;

  // ------------------------------------------------------------ zone by zone
  let count = 0, poolN = 0;
  for (let zi = 0; zi < 5; zi++) {
    const zone = V.ZONE_SET[zi], ys = cpYs[zi];
    const pl = POOLS[zi].slice(), gy = GEYSERS[zi].slice();
    let cpNext = 0, heat = zi === 4;
    // into the crater: over the rim, straight for a point over the lake
    if (zi === 4) {
      const a = Math.atan2(cur.z, cur.x) + 0.3;
      ctx.aim = { x: Math.cos(a) * 34, z: Math.sin(a) * 34 };
      ctx.flat = true;
      for (let n = 0; n < 20 && Math.hypot(cur.x - ctx.aim.x, cur.z - ctx.aim.z) > 5; n++) {
        const res = place('rimstone', 4);
        commit(res.parts, res.type, res.cursor);
      }
      ctx.aim = null; ctx.flat = false; prevSpecial = false;
    }
    while (cur.top < ends[zi]) {
      ctx.tutorial = cur.top < 6;
      const nearEnd = cur.top > ends[zi] - 8;
      // the zone's big pieces, at their heights (not right on a flag)
      if (pl.length && cur.top >= pl[0] && !nearEnd && !(cpNext < ys.length && cur.top >= ys[cpNext] - 0.01)) {
        pl.shift();
        for (let m = 0; m < 3; m++) if (pool(zi, POOL_MODES[(poolN + m) % POOL_MODES.length])) break;
        poolN++;
        continue;
      }
      if (gy.length && cur.top >= gy[0] && !nearEnd && !(cpNext < ys.length && cur.top >= ys[cpNext] - 0.01)) {
        gy.shift();
        geyser(zi);
        continue;
      }
      if (heat && cur.top >= HEAT_Y && !(cpNext < ys.length && cur.top >= ys[cpNext] - 0.01)) {
        heat = false;
        geyser(zi, { always: true, r: V.HEAT.R, rise: 16, type: 'heat' });
        continue;
      }
      let type;
      if (cpNext < ys.length && cur.top >= ys[cpNext] - 0.01) type = 'checkpoint';
      else if (ctx.tutorial) type = 'ruin';
      else if (prevSpecial || ctx.afterBounce || nearEnd) type = PLAIN[zi][Math.floor(rnd() * PLAIN[zi].length)];
      else type = pickWeighted(zone.types, rnd);
      const res = step(type, zi);
      if (res.type === 'checkpoint') while (cpNext < ys.length && ys[cpNext] <= cur.top + 0.8) cpNext++;
      if (++count > 3000) throw new Error('volcano too long');
    }
  }

  // ------------------------------------------------------------ the top: the crown of the lava dome
  const reach = () => {
    const d = Math.hypot(cur.x, cur.z);
    return { d, ext: extentAlong(cur, -cur.x / (d || 1), -cur.z / (d || 1)) };
  };
  ctx.aim = { x: 0, z: 0 };
  for (let n = 0; n < 12 && reach().d - reach().ext - 6 > 1.5; n++) {
    const res = place(PLAIN[4][n % PLAIN[4].length], 4);
    commit(res.parts, res.type, res.cursor);
  }
  ctx.aim = null;
  const { d: dTo, ext } = reach();
  const gr = Math.max(4, Math.min(6, dTo - ext - 1.4));
  const gTop = cur.top + 0.5;
  const goal = add(collider({
    shape: 'cyl', r: gr, hy: 0.6, x: 0, y: gTop - 0.6, z: 0, zone: 4, kind: 'goal', type: 'goal', color: KIND_COLORS.goal, pattern: PAT.GOAL,
  }));
  goal.cp = checkpoints.length;
  checkpoints.push({ id: goal.id, x: goal.x, y: goal.y + goal.hy, z: goal.z, zone: 4, nx: goal.x + 1, nz: goal.z, goal: true });
  path.push({ ids: [goal.id], type: 'goal' });

  // each flag faces the next platform (a respawn looks the right way)
  for (let i = 0; i < path.length; i++) {
    const first = cols[path[i].ids[0]];
    if (first.cp >= 0 && !first.goal && first.kind === 'checkpoint' && i + 1 < path.length) {
      const nxt = cols[path[i + 1].entry !== undefined ? path[i + 1].entry : path[i + 1].ids[0]];
      checkpoints[first.cp].nx = nxt.x;
      checkpoints[first.cp].nz = nxt.z;
    }
  }

  // ------------------------------------------------------------ hazards between two plain ledges
  const plain = (st) => VOLCANO_STATIC.has(st.type);
  const top = (c) => c.y + c.hy;
  const edgeGap = (a, b) => {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1;
    return d - extentAlong(a, dx / d, dz / d) - extentAlong(b, -dx / d, -dz / d);
  };
  // is the space of a hazard free of every collider but the two ledges?
  const freeBox = (x, z, r, y0, y1, a, b) => {
    for (const c of cols) {
      if (SKIP.has(c.kind) || c === a || c === b) continue;
      const o = c.bnd;
      if (y0 >= o.y1 || o.y0 >= y1) continue;
      if (Math.hypot(o.x - x, o.z - z) < o.r + r + 0.3) return false;
    }
    return true;
  };
  // falls of lava (the obsidian cliffs): a sheet across the gap, pouring from a lip above
  const LF = V.LAVAFALL;
  let last = -99;
  for (let i = 1; i + 1 < path.length; i++) {
    const a = cols[path[i].ids[0]], b = cols[path[i + 1].ids[0]];
    if (a.zone !== 2 || !plain(path[i]) || !plain(path[i + 1]) || i - last < LF.EVERY) continue;
    const g = edgeGap(a, b);
    if (g < 1.15) continue;
    const ea = extentAlong(a, (b.x - a.x), (b.z - a.z)) / (Math.hypot(b.x - a.x, b.z - a.z) || 1);
    const ux = (b.x - a.x) / Math.hypot(b.x - a.x, b.z - a.z), uz = (b.z - a.z) / Math.hypot(b.x - a.x, b.z - a.z);
    const ea2 = extentAlong(a, ux, uz);
    const mx = a.x + ux * (ea2 + g / 2), mz = a.z + uz * (ea2 + g / 2);
    const y0 = Math.min(top(a), top(b)) - 9, y1 = Math.max(top(a), top(b)) + 11;
    if (!freeBox(mx, mz, LF.HALF, y0, y1, a, b) || ea < 0) continue;
    lavafalls.push({ x: mx, z: mz, ux, uz, half: LF.HALF, thick: Math.min(LF.THICK, g / 2 - 0.2), y0, y1, period: rr(LF.PERIOD[0], LF.PERIOD[1]), rest: LF.OFF, phase: rnd() * TAU, a: a.id, b: b.id });
    last = i;
  }
  // lava fountains (the crater): a column spouting up from the lake through the gap
  const FT = V.FOUNTAIN;
  last = -99;
  for (let i = 1; i + 1 < path.length; i++) {
    const a = cols[path[i].ids[0]], b = cols[path[i + 1].ids[0]];
    if (a.zone !== 4 || top(a) < RIM + 6 || top(a) > 900 || !plain(path[i]) || !plain(path[i + 1]) || i - last < FT.EVERY) continue;
    const g = edgeGap(a, b);
    if (g < 1.5) continue;
    const d = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / d, uz = (b.z - a.z) / d;
    const ea = extentAlong(a, ux, uz);
    const mx = a.x + ux * (ea + g / 2), mz = a.z + uz * (ea + g / 2);
    const r = Math.min(FT.R, g / 2 - 0.1);
    const y1 = Math.max(top(a), top(b)) + 4;
    if (!freeBox(mx, mz, r, V.CRATER.LAKE_Y, y1, a, b)) continue;
    // (FT.EVERY plain pairs apart)
    fountains.push({ x: mx, z: mz, r, y0: V.CRATER.LAKE_Y, y1, period: rr(FT.PERIOD[0], FT.PERIOD[1]), dur: FT.ON, phase: rnd() * TAU });
    last = i;
  }
  // lava bombs (the ash cloud): they land on a ledge of the way, a ring shows where first
  const BM = V.BOMB;
  last = -99;
  for (let i = 1; i < path.length; i++) {
    const a = cols[path[i].ids[0]];
    if (a.zone !== 3 || !plain(path[i]) || i - last < BM.EVERY) continue;
    bombs.push({ x: a.x, y: top(a), z: a.z, r: BM.R, period: rr(BM.PERIOD[0], BM.PERIOD[1]), phase: rnd() * TAU, id: a.id });
    last = i;
  }
  // vents of hot gas in the cliff (the obsidian cliffs, the ash cloud): they blow out across a gap
  const GS = V.GAS;
  last = -99;
  for (let i = 1; i + 1 < path.length; i++) {
    const a = cols[path[i].ids[0]], b = cols[path[i + 1].ids[0]];
    if ((a.zone !== 2 && a.zone !== 3) || !plain(path[i]) || !plain(path[i + 1]) || i - last < GS.EVERY) continue;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, y = Math.max(top(a), top(b)) + 1.2;
    const d = Math.hypot(mx, mz), s = d - coneR(y);
    if (s > 13 || s < 2) continue;
    const nx = mx / d, nz = mz / d;
    // (not where a fall of lava already is)
    if (lavafalls.some((f) => Math.hypot(f.x - mx, f.z - mz) < 8)) continue;
    fans.push({ x: mx - nx * (s - 0.6), y, z: mz - nz * (s - 0.6), nx, nz, len: s + 7, r: GS.R, zone: a.zone, gas: true });
    last = i;
  }

  // ------------------------------------------------------------ fire crystals, each on a small rock beside the way
  const CRY_Y = [55, 130, 235, 300, 395, 470, 545, 640, 715, 785, 870, 955].slice(0, V.CRYSTALS);
  for (const want of CRY_Y) {
    let done = false;
    for (let i = 1; i < path.length && !done; i++) {
      const a = cols[path[i].ids[0]];
      if (!plain(path[i]) || Math.abs(top(a) - want) > 9) continue;
      const zi = a.zone;
      const n = cols[path[Math.min(path.length - 1, i + 1)].ids[0]];
      // away from the way on: out from the cliff (or the dome), or back the other way
      const R = Math.hypot(a.x, a.z) || 1;
      const outs = [[a.x / R, a.z / R], [-(n.x - a.x), -(n.z - a.z)], [-a.x / R, -a.z / R]];
      for (const [ox, oz] of outs) {
        if (done) break;
        const l = Math.hypot(ox, oz) || 1;
        for (let k = 0; k < 6 && !done; k++) {
          const ang = Math.atan2(oz / l, ox / l) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35;
          const dir = { x: Math.cos(ang), z: Math.sin(ang) };
          const cand = build('perch', cursorOf(a), dir, zi, rnd, { tutorial: false });
          const p = cand.main, b = boundOf(p);
          if (!fits(b, zi) || clash(b, new Set([a.id]))) continue;
          // (not in the way of a hazard)
          if (lavafalls.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < 4) || fountains.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < 4)) continue;
          add(p);
          p.type = 'perch';
          crystals.push({ x: p.x, y: top(p) + 1.1, z: p.z, id: p.id, zone: zi });
          alts.push([{ ids: [a.id], type: path[i].type }, { ids: [p.id], type: 'perch' }]);
          done = true;
        }
      }
    }
  }

  // the ropes of the swinging stones are solid where they come down (added
  // after the layout: they play no part in it)
  for (const c of cols) if (c.kind === 'pendulum' && (c.type === 'vine' || c.type === 'chain')) attach(c, pendulumRopes(c).map(([x, z]) => ({ x, z, r: 0.36, y0: -0.3, y1: 1.9 })));
  // the rim of each pool of lava: a flat ledge of rock right round it, with
  // rocks on it, all solid, so you can go round the lava instead of only across
  // it (added after the layout: it plays no part in it). Not in the mountain;
  // the rocks not where the way comes in or goes out.
  for (const p of pools) {
    const yMax = p.y0 + p.amp, lip = yMax + POOL_RIM.LIP;
    const near = cols.filter((c) => c.render && Math.hypot(c.x - p.x, c.z - p.z) < p.r + 4 && c.y + c.hy > yMax - 1 && c.y < yMax + 6);
    p.rocks = [];
    for (let k = 0; k < POOL_RIM.ROCKS; k++) {
      const a = (k / POOL_RIM.ROCKS) * TAU + p.id;
      // (in the middle of the flat rock, all on it: round them or over them)
      const rm = p.r + (POOL_RIM.IN + POOL_RIM.OUT) / 2;
      const x = p.x + Math.cos(a) * rm, z = p.z + Math.sin(a) * rm;
      if (near.some((c) => Math.hypot(c.x - x, c.z - z) < c.br + 2.6)) continue;
      if (Math.hypot(x, z) < coneR(yMax) + 0.5) continue;
      const r = 0.55 + ((k * 7 + p.id * 3) % 5) * 0.1, top = lip + 0.25 + r * 0.35, bot = yMax - 1.5;
      p.rocks.push({ x, z, r, top, bot, k });
      add(collider({ shape: 'cyl', r: r * 0.94, hy: (top - bot) / 2, x, y: (top + bot) / 2, z, zone: p.zone, type: 'poolrock', render: false, pattern: PAT.NONE }));
    }
    const rc = p.r + (POOL_RIM.IN + POOL_RIM.OUT) / 2, n = Math.ceil((TAU * rc) / 1.5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, x = p.x + Math.cos(a) * rc, z = p.z + Math.sin(a) * rc;
      if (Math.hypot(x, z) < coneR(lip) - 0.5) continue;
      struct({ shape: 'box', hx: (POOL_RIM.OUT - POOL_RIM.IN) / 2, hy: 0.8, hz: (Math.PI * rc) / n + 0.06, x, y: lip - 0.8, z, yaw: -a, type: 'poolrim', zone: p.zone });
    }
  }
  const dynamic = cols.filter((c) => c.dynamic);
  const problems = [];
  if (opts.check) {
    checkpoints.forEach((k, i) => { const c = cols[k.id]; if (!c || c.cp !== i) problems.push(`flag ${i}: on #${k.id}, not its platform`); });
    if (pools.length < 6) problems.push(`only ${pools.length} pools of lava`);
    if (crystals.length < V.CRYSTALS) problems.push(`only ${crystals.length} crystals placed`);
  }
  const level = {
    colliders: cols, dynamic, checkpoints, path, alts, goal, summitY: goal.y + goal.hy,
    fields, fans, pools, lavafalls, bombs, fountains, crystals,
    zones: V.ZONES, staticTypes: VOLCANO_STATIC, problems, genMs: Date.now() - t0,
  };
  level.bounds = makeVolcanoBounds(level);
  return level;
}
