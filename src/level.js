// Level generation. The tower is built from a fixed seed, so every player
// (and every saved checkpoint) sees exactly the same layout.
//
// The path spirals counter-clockwise around a central spire. Every new
// platform is placed relative to the previous one with a gap and rise that
// are always reachable with a single jump; the double jump is a safety net.

import { mulberry32 } from './rng.js';
import { CRUMBLE_DELAY, CRUMBLE_RESPAWN, PAT, TAU } from './config.js';
import { CRANE, planCranes, turnJib } from './towerCranes.js';

// The tower was first laid out 220 m tall; it is now 1000 m tall. The
// heights of that first layout (zones, sky, clouds, the look of the spire)
// are kept as the design and stretched with TY, so everything stays in step.
export const TOWER_SCALE = 1000 / 220;
export const TY = (y) => y * TOWER_SCALE;
export const SUMMIT_Y = TY(220);      // 1000 m
export const SPIRE_H = SUMMIT_Y - 6;  // the spire's roof, just under the summit
export const LEVEL_SEED = 0x5eed2026;

export const ZONES = [
  { id: 0, key: 'z1', y0: 0, color: 0x00e5ff, gap: [1.45, 2.4], rise: [0.35, 1.0],
    types: [['pad', 5], ['disc', 4], ['beam', 1]] },
  { id: 1, key: 'z2', y0: TY(42), color: 0xff2bd6, gap: [1.45, 2.4], rise: [0.3, 0.95],
    types: [['beam', 6], ['pole', 3], ['pad', 1]] },
  // (further out: the higher a turn is over the one below, the more room the cranes have)
  { id: 2, key: 'z3', y0: TY(86), color: 0xb4ff1f, gap: [1.45, 2.4], rise: [0.3, 0.8], out: 21,
    types: [['mover', 4], ['elevator', 2], ['disc', 2], ['beam', 2]] },
  { id: 3, key: 'z4', y0: TY(130), color: 0xff8c1a, gap: [1.45, 2.35], rise: [0.3, 0.8],
    types: [['bar', 3], ['sweeper', 3], ['spin', 2], ['pole', 2], ['disc', 1]] },
  { id: 4, key: 'z5', y0: TY(175), color: 0xff3b6b, gap: [1.45, 2.35], rise: [0.3, 0.8],
    types: [['blink', 4], ['crumble', 3], ['bounce', 2], ['beam', 1]] },
];

export const KIND_COLORS = {
  bounce: 0x7dff4d,
  crumble: 0xffa024,
  blink: 0xd9f3ff,
  goal: 0xffd34d,
};

const STATIC_TYPES = { 0: ['pad', 'disc'], 1: ['beam', 'pad'], 2: ['disc', 'pad', 'beam'], 3: ['disc', 'pole'], 4: ['pad', 'beam'] };
const SPECIAL = new Set(['mover', 'elevator', 'bar', 'sweeper', 'spin', 'bounce']);
// a flag at the start of every zone and two more inside it: about every 22 m,
// as before the tower grew, so a fall costs no more than it did
const CHECKPOINT_YS = ZONES.flatMap((z, i) => {
  const y1 = i + 1 < ZONES.length ? ZONES[i + 1].y0 : SUMMIT_Y;
  const n = Math.max(1, Math.round((y1 - z.y0) / 22));
  return Array.from({ length: n }, (_, k) => z.y0 + (k * (y1 - z.y0)) / n).filter((y) => y > 0);
}).map((y) => Math.round(y));
const HEADROOM = 2.4;
const MAX_PATH_R = 30;

export function zoneIndexAt(y) {
  let z = 0;
  for (let i = 0; i < ZONES.length; i++) if (y >= ZONES[i].y0 - 0.01) z = i;
  return z;
}

/**
 * Fewer flags on a map whose flags came too close together (the jungle, the
 * town): a flag is kept only this far (m along the way) from the last one
 * kept; the others become plain platforms (same place, same look, no flag).
 * The start and the goal always stay. Returns old flag index -> new one (the
 * last flag kept at or before it), for runs saved with the old flags.
 */
export function thinCheckpoints(cols, checkpoints, minGap) {
  const keep = [], map = [];
  let last = -Infinity;
  checkpoints.forEach((cp, i) => {
    const k = i === 0 || cp.goal || i === checkpoints.length - 1 || (cp.dist || 0) - last >= minGap;
    if (k) { keep.push(cp); last = cp.dist || 0; }
    map.push(keep.length - 1);
  });
  checkpoints.forEach((cp, i) => {
    const c = cols[cp.id];
    if (!c) return;
    const n = keep.indexOf(cp);
    if (n >= 0) c.cp = n;
    else if (c.kind === 'checkpoint') { c.kind = 'static'; c.pattern = PAT.NORMAL; c.cp = -1; }
  });
  checkpoints.length = 0;
  checkpoints.push(...keep);
  return map;
}

export function collider(o) {
  const c = Object.assign({
    id: -1, shape: 'box', hx: 1, hy: 0.25, hz: 1, r: 1,
    x: 0, y: 0, z: 0, yaw: 0, px: 0, py: 0, pz: 0, pyaw: 0,
    kind: 'static', type: '', solid: true, dynamic: false, zone: 0, color: 0xffffff,
    pattern: PAT.NORMAL, alpha: 1, warn: 0, br: 0, cp: -1,
    period: 0, phase: 0, ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0,
    omega: 0, baseYaw: 0, baseY: 0, crumbleT: -1, onTime: 0, bnd: null, render: true, stepUp: 0,
  }, o);
  c.br = c.shape === 'cyl' ? c.r : Math.hypot(c.hx, c.hz);
  c.px = c.x; c.py = c.y; c.pz = c.z; c.pyaw = c.yaw;
  c.baseY = c.y;
  if (!o.baseYaw) c.baseYaw = c.yaw;
  return c;
}

// A solid part of the scenery added after the level is laid out (a flag's
// pole, a machine's guide, a chain): you cannot walk or fall through it, you
// cannot stand on its top (noStand: a pole is no step) or grab it. It is not
// drawn from the collider (the world draws it). Returns the collider.
// solid parts that ride with a platform (see resolveAttached in physics.js)
export function attach(c, parts) {
  if (!parts || !parts.length) return;
  (c.att || (c.att = [])).push(...parts);
  for (const a of parts) c.br = Math.max(c.br, Math.hypot(a.x, a.z) + (a.r || Math.hypot(a.hx, a.hz)));
}

// A floor that goes on past its box (a boat's bow, a hippo's head): c.deck, one
// more piece of it that carries the hero, its corners bulging outwards
// ([x, z, ...] in the platform's own frame, see deckGap in physics.js). Laid on
// when the level stands, so that nothing of the way is planned by it.
export function layDeck(c, deck) {
  if (!deck) return;
  let r = c.br;
  for (let k = 0; k < deck.length; k += 2) r = Math.max(r, Math.hypot(deck[k], deck[k + 1]));
  if (c.bnd) c.bnd.r += r - c.br;
  c.deck = deck; c.br = r;
}
/** an oval one, round (x, z) */
export const ovalDeck = (a, b, x = 0, z = 0, n = 12) => Array.from({ length: n }, (_, k) => [x + a * Math.cos((k / n) * Math.PI * 2), z + b * Math.sin((k / n) * Math.PI * 2)]).flat();

export function addSolid(level, o) {
  const c = collider({ kind: 'furn', type: 'solid', noGrab: true, noStand: true, render: false, pattern: PAT.NONE, ...o });
  c.id = level.colliders.length;
  level.colliders.push(c);
  if (c.dynamic && level.dynamic) level.dynamic.push(c);
  return c;
}

// Distance from the centre of a shape to its edge along a horizontal unit direction.
export function extentAlong(s, dx, dz) {
  if (s.shape === 'cyl') return s.r;
  const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw);
  const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
  const tx = Math.abs(lx) > 1e-6 ? s.hx / Math.abs(lx) : Infinity;
  const tz = Math.abs(lz) > 1e-6 ? s.hz / Math.abs(lz) : Infinity;
  return Math.min(tx, tz);
}

export function boundOf(c) {
  let x = c.x, z = c.z, r = c.br, y0 = c.y - c.hy, y1 = c.y + c.hy;
  if (c.kind === 'mover') {
    x = (c.ax + c.bx) / 2; z = (c.az + c.bz) / 2;
    r = Math.hypot(c.bx - c.ax, c.bz - c.az) / 2 + c.br;
  }
  if (c.kind === 'elevator') {
    y0 = Math.min(c.ay, c.by) - c.hy; y1 = Math.max(c.ay, c.by) + c.hy;
  }
  if (c.kind === 'bounce') y1 += 5.5;
  return { x, z, r, y0, y1: y1 + HEADROOM };
}

// Does a swinging pan (with its rod and chains) pass through collider c? The pan
// sweeps a strip across its pivot (len·sin(amp) each way) from its lowest point
// up to the pivot: the steps right before and after it must keep out of it.
export function sweepHit(p, c, margin = 0.35) {
  if (c === p) return false;
  const hang = p.hang || 0;
  const y0 = p.ay - p.hy - hang, y1 = p.oy;
  let cy0 = c.y - c.hy, cy1 = c.y + c.hy;
  const moving = c.kind !== 'static' && c.kind !== 'checkpoint' && c.dynamic;
  if (moving) { const b = boundOf(c); cy0 = b.y0; cy1 = b.y1 - HEADROOM; }
  if (cy0 >= y1 || cy1 <= y0) return false;
  const A = Math.sin(p.amp) * p.len, R = p.r + margin;
  for (let i = 0; i <= 12; i++) {
    const t = -A + (2 * A * i) / 12, px = p.ax + p.wnx * t, pz = p.az + p.wnz * t;
    let d;
    if (moving) { const b = boundOf(c); d = Math.hypot(px - b.x, pz - b.z) - b.r; }
    else if (c.shape === 'cyl') d = Math.hypot(px - c.x, pz - c.z) - c.r;
    else {
      const cs = Math.cos(c.yaw || 0), sn = Math.sin(c.yaw || 0), dx = px - c.x, dz = pz - c.z;
      const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
      d = Math.hypot(Math.max(0, Math.abs(lx) - c.hx), Math.max(0, Math.abs(lz) - c.hz));
    }
    if (d < R) return true;
  }
  return false;
}

export function cursorOf(c) {
  return { x: c.x, z: c.z, top: c.y + c.hy, shape: c.shape, hx: c.hx, hz: c.hz, r: c.r, yaw: c.yaw };
}

function pickWeighted(list, rnd) {
  let total = 0;
  for (const [, w] of list) total += w;
  let t = rnd() * total;
  for (const [name, w] of list) { t -= w; if (t <= 0) return name; }
  return list[list.length - 1][0];
}

function chooseDir(cur, attempt, rnd, out) {
  const R = Math.hypot(cur.x, cur.z) || 1;
  const rx = cur.x / R, rz = cur.z / R;
  const tx = -rz, tz = rx;                       // counter-clockwise tangent
  const target = out ? out + 2 * Math.sin(cur.top / 17) : 16 + 5 * Math.sin(cur.top / 17); // breathing radius
  const pull = Math.max(-0.7, Math.min(0.7, (target - R) * 0.15));
  let a = Math.atan2(tz + rz * pull, tx + rx * pull);
  a += (rnd() - 0.5) * 0.8;
  if (attempt) a += (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * 0.3;
  return { x: Math.cos(a), z: Math.sin(a) };
}

function build(type, cur, dir, zone, rnd, ctx) {
  const rr = (a, b) => a + (b - a) * rnd();
  let rise0 = zone.rise[0], rise1 = zone.rise[1], gap0 = zone.gap[0], gap1 = zone.gap[1];
  if (ctx.tutorial) { rise0 = 0.35; rise1 = 0.75; gap0 = 1.1; gap1 = 1.7; }
  if (ctx.afterBounce) { rise0 = 3.8; rise1 = 4.5; gap0 = 0.8; gap1 = 1.8; }
  if (type === 'elevator' || type === 'bounce') { rise0 = 0.2; rise1 = 0.5; }
  if (type === 'checkpoint' || type === 'goal') { rise0 = 0.3; rise1 = 0.7; gap1 = Math.min(gap1, 1.95); }
  const rise = rr(rise0, rise1);
  let gmax = ctx.afterBounce ? gap1 : Math.min(gap1, 2.9 - 0.55 * rise);
  if (type === 'pole') gmax -= 0.2;
  if (type === 'beam') gmax -= 0.15;
  if (type === 'bar' || type === 'spin') gmax -= 0.25;
  const gap = rr(Math.max(0.6, Math.min(gap0, gmax)), Math.max(0.6, gmax));
  const e0 = extentAlong(cur, dir.x, dir.z);
  const top = cur.top + rise;
  const yaw = Math.atan2(dir.x, dir.z);
  const at = (ext) => ({ x: cur.x + dir.x * (e0 + gap + ext), z: cur.z + dir.z * (e0 + gap + ext) });
  const zi = zone.id, col = zone.color;
  const parts = [];
  let cursor;

  switch (type) {
    case 'pad': {
      const big = ctx.tutorial;
      const hx = big ? rr(1.5, 2.0) : rr(1.0, 1.7), hz = big ? rr(1.5, 2.0) : rr(1.0, 1.7), hy = 0.3;
      const p = at(hz);
      const c = collider({ shape: 'box', hx, hy, hz, x: p.x, y: top - hy, z: p.z, yaw, zone: zi, color: col });
      parts.push(c); cursor = cursorOf(c); break;
    }
    case 'disc': {
      const r = rr(1.1, 1.8), hy = 0.3, p = at(r);
      const c = collider({ shape: 'cyl', r, hy, x: p.x, y: top - hy, z: p.z, zone: zi, color: col });
      parts.push(c); cursor = cursorOf(c); break;
    }
    case 'beam': {
      const hx = rr(0.5, 0.62), hz = rr(1.8, 3.0), hy = 0.2, p = at(hz);
      const c = collider({ shape: 'box', hx, hy, hz, x: p.x, y: top - hy, z: p.z, yaw, zone: zi, color: col });
      parts.push(c); cursor = cursorOf(c); break;
    }
    case 'pole': {
      const r = rr(0.9, 1.1), hy = 1.4, p = at(r);
      const c = collider({ shape: 'cyl', r, hy, x: p.x, y: top - hy, z: p.z, zone: zi, color: col });
      parts.push(c); cursor = cursorOf(c); break;
    }
    case 'checkpoint': case 'goal': {
      const goal = type === 'goal';
      const r = goal ? 5 : 2.4, hy = goal ? 0.5 : 0.35, p = at(r);
      const c = collider({
        shape: 'cyl', r, hy, x: p.x, y: top - hy, z: p.z, zone: zi,
        kind: type, color: goal ? KIND_COLORS.goal : col, pattern: goal ? PAT.GOAL : PAT.CHECK,
      });
      parts.push(c); cursor = cursorOf(c); break;
    }
    case 'mover': {
      const hx = 1.2, hz = 1.5, hy = 1.3, A = at(hz), L = rr(3.0, 5.0);
      const B = { x: A.x + dir.x * L, z: A.z + dir.z * L };
      const y = top - hy;
      const c = collider({
        shape: 'box', hx, hy, hz, x: A.x, y, z: A.z, yaw, zone: zi, color: col,
        kind: 'mover', dynamic: true, ax: A.x, ay: y, az: A.z, bx: B.x, by: y, bz: B.z,
        period: rr(6, 8), phase: rnd() * TAU,
      });
      parts.push(c);
      cursor = { x: B.x, z: B.z, top, shape: 'box', hx, hz, r: hz, yaw };
      break;
    }
    case 'elevator': {
      const h = 1.2, hy = 0.25, p = at(h), H = rr(4, 6);
      const y = top - hy;
      const c = collider({
        shape: 'box', hx: h, hy, hz: h, x: p.x, y, z: p.z, yaw, zone: zi, color: col,
        kind: 'elevator', dynamic: true, ax: p.x, ay: y, az: p.z, bx: p.x, by: y + H, bz: p.z,
        period: rr(7, 9), phase: rnd() * TAU,
      });
      parts.push(c);
      cursor = { x: p.x, z: p.z, top: top + H, shape: 'box', hx: h, hz: h, r: h, yaw };
      break;
    }
    case 'bar': {
      const hz = rr(2.6, 3.1), hy = 0.22, p = at(hz);
      const base = rnd() * Math.PI;
      const c = collider({
        shape: 'box', hx: 0.38, hy, hz, x: p.x, y: top - hy, z: p.z, yaw: base, baseYaw: base,
        zone: zi, color: col, kind: 'bar', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.5, 0.65),
      });
      parts.push(c);
      cursor = { x: p.x, z: p.z, top, shape: 'cyl', r: hz, hx: hz, hz, yaw: 0 };
      break;
    }
    case 'spin': {
      const r = rr(2.0, 2.6), hy = 0.3, p = at(r);
      const c = collider({
        shape: 'cyl', r, hy, x: p.x, y: top - hy, z: p.z, zone: zi, color: col, pattern: PAT.SPIN,
        kind: 'spin', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.6, 0.9),
      });
      parts.push(c); cursor = cursorOf(c); break;
    }
    case 'sweeper': {
      const r = rr(2.5, 3.0), hy = 0.3, p = at(r);
      const disc = collider({ shape: 'cyl', r, hy, x: p.x, y: top - hy, z: p.z, zone: zi, color: col });
      const base = rnd() * Math.PI;
      const arm = collider({
        shape: 'box', hx: 0.16, hy: 0.33, hz: r - 0.1, x: p.x, y: top + 0.05 + 0.33, z: p.z,
        yaw: base, baseYaw: base, zone: zi, color: KIND_COLORS.crumble, kind: 'arm', dynamic: true,
        omega: (rnd() < 0.5 ? -1 : 1) * rr(1.0, 1.3),
      });
      const hub = collider({ shape: 'cyl', r: 0.36, hy: 0.5, x: p.x, y: top + 0.5, z: p.z, zone: zi, color: col });
      disc.type = 'sweeper'; arm.type = 'arm'; hub.type = 'hub';
      parts.push(disc, arm, hub); cursor = cursorOf(disc); break;
    }
    case 'blink': {
      const h = 1.25, hy = 0.25, p = at(h);
      const c = collider({
        shape: 'box', hx: h, hy, hz: h, x: p.x, y: top - hy, z: p.z, yaw, zone: zi,
        color: KIND_COLORS.blink, pattern: PAT.BLINK, kind: 'blink', dynamic: true,
        period: 3.0, onTime: 1.9, phase: (ctx.blinkCount++ % 2) * 1.5,
      });
      parts.push(c); cursor = cursorOf(c); break;
    }
    case 'crumble': {
      const h = 1.2, hy = 0.25, p = at(h);
      const c = collider({
        shape: 'box', hx: h, hy, hz: h, x: p.x, y: top - hy, z: p.z, yaw, zone: zi,
        color: KIND_COLORS.crumble, pattern: PAT.CRUMBLE, kind: 'crumble', dynamic: true,
      });
      parts.push(c); cursor = cursorOf(c); break;
    }
    case 'bounce': {
      const r = 0.95, hy = 0.2, p = at(r);
      const c = collider({
        shape: 'cyl', r, hy, x: p.x, y: top - hy, z: p.z, zone: zi,
        color: KIND_COLORS.bounce, pattern: PAT.BOUNCE, kind: 'bounce',
      });
      parts.push(c); cursor = cursorOf(c); break;
    }
    default: throw new Error('unknown platform type ' + type);
  }
  for (const p of parts) if (!p.type) p.type = type;
  return { parts, cursor };
}

// Is a new step in the way of the ones there are? Over every step there is room
// for the highest jump from it (CRANE.CLEAR): nobody hits his head on a higher turn.
function conflicts(parts, cols, exclude) {
  const MORE = CRANE.CLEAR - HEADROOM;   // (read here: towerCranes.js loads this file too)
  for (const p of parts) {
    const b = boundOf(p);
    if (Math.hypot(b.x, b.z) + b.r > MAX_PATH_R) return true;
    for (const c of cols) {
      if (c.kind === 'ground' || exclude.has(c.id)) continue;
      const o = c.bnd;
      if (b.y0 >= o.y1 + MORE || o.y0 >= b.y1 + MORE) continue;
      const dx = b.x - o.x, dz = b.z - o.z, rr = b.r + o.r + 0.5;
      if (dx * dx + dz * dz < rr * rr) return true;
    }
  }
  return false;
}

export function generateLevel(seed = LEVEL_SEED) {
  const rnd = mulberry32(seed);
  const cols = [];
  const checkpoints = [];
  const path = [];   // ids of walkable path platforms in order (for tests / guidance)
  const add = (c) => { c.id = cols.length; c.bnd = boundOf(c); cols.push(c); return c; };

  add(collider({ shape: 'box', hx: 320, hy: 0.5, hz: 320, x: 0, y: -0.5, z: 0, kind: 'ground', pattern: PAT.NONE, render: false }));
  add(collider({ shape: 'cyl', r: 3.2, hy: SPIRE_H / 2, x: 0, y: SPIRE_H / 2, z: 0, kind: 'spire', pattern: PAT.NONE, render: false }));

  const start = add(collider({
    shape: 'cyl', r: 3.2, hy: 0.3, x: 17, y: 0.3, z: 0, kind: 'checkpoint', type: 'checkpoint', cp: 0, zone: 0,
    color: ZONES[0].color, pattern: PAT.CHECK,
  }));
  checkpoints.push({ id: start.id, x: start.x, y: start.y + start.hy, z: start.z, zone: 0, nx: 0, nz: 0 });
  path.push({ ids: [start.id], type: 'checkpoint' });

  let cur = cursorOf(start);
  let curIds = new Set([start.id]);
  let prevSpecial = false, afterBounce = false;
  let cpNext = 0, count = 0;
  const ctx = { blinkCount: 0, tutorial: false, afterBounce: false };

  const place = (type, zone) => {
    let res = null;
    for (let attempt = 0; attempt < 16 && !res; attempt++) {
      let t = type;
      if (attempt >= 10 && t !== 'checkpoint' && t !== 'goal') t = 'disc';
      const dir = chooseDir(cur, attempt, rnd, zone.out);
      const cand = build(t, cur, dir, zone, rnd, ctx);
      if (!conflicts(cand.parts, cols, curIds)) res = { ...cand, type: t };
    }
    if (!res) throw new Error('level generation got stuck at y=' + cur.top.toFixed(1));
    for (const p of res.parts) add(p);
    return res;
  };

  while (cur.top < SUMMIT_Y) {
    const zone = ZONES[zoneIndexAt(cur.top)];
    let type;
    ctx.tutorial = cur.top < 6;
    ctx.afterBounce = afterBounce;
    if (cpNext < CHECKPOINT_YS.length && cur.top >= CHECKPOINT_YS[cpNext] - 0.01) type = 'checkpoint';
    else if (ctx.tutorial) type = 'pad';
    else if (prevSpecial || afterBounce) {
      const list = STATIC_TYPES[zone.id];
      type = list[Math.floor(rnd() * list.length)];
    } else type = pickWeighted(zone.types, rnd);

    const zoneForColor = type === 'checkpoint' ? ZONES[zoneIndexAt(cur.top + 0.8)] : zone;
    const res = place(type, zoneForColor);
    if (res.type === 'checkpoint') {
      const c = res.parts[0];
      c.cp = checkpoints.length;
      checkpoints.push({ id: c.id, x: c.x, y: c.y + c.hy, z: c.z, zone: c.zone, nx: 0, nz: 0 });
      while (cpNext < CHECKPOINT_YS.length && CHECKPOINT_YS[cpNext] <= cur.top + 0.8) cpNext++;
    }
    path.push({ ids: res.parts.map((p) => p.id), type: res.type });
    afterBounce = res.type === 'bounce';
    prevSpecial = SPECIAL.has(res.type);
    cur = res.cursor;
    curIds = new Set(res.parts.map((p) => p.id));
    if (++count > 2000) throw new Error('level too long');
  }

  const goalRes = place('goal', ZONES[ZONES.length - 1]);
  const goal = goalRes.parts[0];
  goal.cp = checkpoints.length;
  checkpoints.push({ id: goal.id, x: goal.x, y: goal.y + goal.hy, z: goal.z, zone: 4, nx: 0, nz: 0, goal: true });
  path.push({ ids: [goal.id], type: 'goal' });

  // Each checkpoint remembers where the next platform is so a respawn faces the right way.
  for (let i = 0; i < path.length; i++) {
    const first = cols[path[i].ids[0]];
    if (first.cp >= 0 && i + 1 < path.length) {
      const nxt = cols[path[i + 1].ids[0]];
      checkpoints[first.cp].nx = nxt.x;
      checkpoints[first.cp].nz = nxt.z;
    }
  }

  const cranes = planCranes(cols, path, add);

  const dynamic = cols.filter((c) => c.dynamic);
  return { colliders: cols, dynamic, checkpoints, path, goal, cranes, summitY: goal.y + goal.hy };
}

// How far along its track a car is (m): track { L round, sA, sB where it waits,
// wait, go, back: seconds of each }, u: how many times it has gone round.
const eased = (k, a = 0.22) => (k <= 0 ? 0 : k >= 1 ? 1 : k < a ? (k * k) / (2 * a * (1 - a)) : k > 1 - a ? 1 - (1 - k) ** 2 / (2 * a * (1 - a)) : (k - a / 2) / (1 - a));
export function rideAt(R, u) {
  let t = (u - Math.floor(u)) * (2 * R.wait + R.go + R.back);
  if (t < R.wait) return R.sA;
  t -= R.wait;
  if (t < R.go) return R.sA + (R.sB - R.sA) * eased(t / R.go);
  t -= R.go;
  if (t < R.wait) return R.sB;
  return (R.sB + (R.L - R.sB + R.sA) * eased((t - R.wait) / R.back)) % R.L;
}

// Advance every moving / timed platform to absolute time T.
// stable > 0: the stabiliser power-up holds blinking platforms in place (they
// warn in its last second if they are about to be off).
export function updateDynamics(dyn, T, stable = 0) {
  for (let i = 0; i < dyn.length; i++) {
    const c = dyn[i];
    c.px = c.x; c.py = c.y; c.pz = c.z; c.pyaw = c.yaw;
    switch (c.kind) {
      case 'mover': case 'elevator': {
        const s = 0.5 - 0.5 * Math.cos(TAU * T / c.period + c.phase);
        c.x = c.ax + (c.bx - c.ax) * s;
        c.y = c.ay + (c.by - c.ay) * s + (c.bob ? c.bob * Math.sin(T * 1.9 + c.phase * 3) : 0);
        c.z = c.az + (c.bz - c.az) * s;
        break;
      }
      case 'jib':
        // a crane on the tower: it turns with its container
        turnJib(c, 0.5 - 0.5 * Math.cos(TAU * T / c.period + c.phase));
        break;
      case 'orbit': {
        // a drone flying round a small circle (the neon city)
        const a = c.phase + c.omega * T;
        c.x = c.ox + Math.cos(a) * c.or; c.z = c.oz + Math.sin(a) * c.or;
        c.y = c.oy + Math.sin(T * 2.1 + c.phase * 3) * 0.05;
        break;
      }
      case 'wheel': {
        // a step hanging on a turning water wheel: it stays level
        const a = c.phase + c.omega * T, k = Math.cos(a) * c.wr;
        c.x = c.ax + c.wnx * k; c.z = c.az + c.wnz * k;
        c.y = c.ay + Math.sin(a) * c.wr;
        break;
      }
      case 'page': {
        // a deck at the edge of a page (the Living Book): it lies on the one side,
        // the page turns in its binding, and it lies on the other, and back again
        // (called: it comes to the hero and carries him over, how far it is is
        // told by the level's near(); the others go to and fro by the clock)
        let e = c.pe;
        if (!c.called) {
          let u = (T / c.period + c.phase) % 1;
          if (u < 0) u += 1;
          const m = 0.5 - c.rest;
          e = u < c.rest ? 0 : u < 0.5 ? (u - c.rest) / m : u < 0.5 + c.rest ? 1 : 1 - (u - 0.5 - c.rest) / m;
        }
        c.turn = e * e * (3 - 2 * e);
        const a = Math.PI - c.a0 - (Math.PI - 2 * c.a0) * c.turn, k = Math.cos(a) * c.wr;
        c.x = c.ax + c.wnx * k; c.z = c.az + c.wnz * k;
        c.y = c.ay + (c.under ? -1 : 1) * Math.sin(a) * c.wr;       // (under: a great swing, it hangs from its axle)
        break;
      }
      case 'ride': {
        // a car on a track that goes round (the Night Fair, the Space Station): it
        // waits at A, runs over the hills to B, waits, and comes back to A
        const R = c.track, q = rideAt(R, T / c.period + c.phase), k = q / R.ds, i = Math.floor(k), f = k - i, P = R.P, a = (i % R.n) * 3, b = ((i + 1) % R.n) * 3;
        c.x = P[a] + (P[b] - P[a]) * f; c.z = P[a + 2] + (P[b + 2] - P[a + 2]) * f;
        c.y = P[a + 1] + (P[b + 1] - P[a + 1]) * f + R.up;
        const x = (i + R.n - 3) % R.n * 3, y = (i + 4) % R.n * 3;
        c.yaw = Math.atan2(P[y] - P[x], P[y + 2] - P[x + 2]);
        c.at = q;
        break;
      }
      case 'stair': {
        // one of a line that goes round and round from A to B: a stair of an
        // escalator (flat: the level part at either end), a plate on a belt
        // (dip: it comes up at A and goes under at B)
        let u = (T / c.period + c.phase) % 1;
        if (u < 0) u += 1;
        const k = c.flat ? Math.max(0, Math.min(1, (u - c.flat) / (1 - 2 * c.flat))) : u;
        let dip = 0;
        if (c.dip) { const e = Math.max(0, 1 - Math.min(u, 1 - u) / 0.065); dip = c.dip * e * e * (3 - 2 * e); }
        c.x = c.ax + (c.bx - c.ax) * u; c.z = c.az + (c.bz - c.az) * u;
        c.y = c.ay + (c.by - c.ay) * k - dip;
        // (back at the start: nobody rides along there)
        if (u < c.u0 || u - c.u0 > 0.5) { c.px = c.x; c.py = c.y; c.pz = c.z; }
        c.u0 = u;
        break;
      }
      case 'topple':
        // a tall box: once it has been set off (crumbleT) it falls over and is a bridge
        c.solid = c.crumbleT >= 0 && T - c.crumbleT >= c.tfall;
        c.fall = c.crumbleT < 0 ? 0 : Math.max(0, Math.min(1, (T - c.crumbleT) / c.tfall));
        break;
      case 'sway': {
        // a plank of a rope bridge: swings sideways and bobs a little
        const a = c.omega * T + c.phase, k = Math.sin(a) * c.swayA;
        c.x = c.ax + c.wnx * k; c.z = c.az + c.wnz * k;
        c.y = c.ay - Math.abs(Math.sin(a)) * c.swayA * 0.25;
        break;
      }
      case 'sink': {
        // lily pads and loose stones go under some time after you step on them
        if (c.crumbleT < 0) break;
        if (stable > 0 && c.solid && c.y >= c.baseY - 1e-6) { c.crumbleT = -1; c.warn = 0; break; }
        const e = T - c.crumbleT;
        const down = Math.max(0, e - c.sinkDelay) * c.sinkV;
        const top = c.baseY + c.hy - down;
        if (e < c.sinkDelay) { c.warn = e / c.sinkDelay; c.y = c.baseY; }
        else if (top > c.wl - 0.6) { c.warn = 1; c.y = c.baseY - down; c.solid = true; c.alpha = 1; }
        else if (e < c.sinkDelay + (c.baseY + c.hy - c.wl + 0.6) / c.sinkV + c.sinkBack) { c.solid = false; c.warn = 0; c.alpha = 0; c.y = c.baseY - down; }
        else { c.crumbleT = -1; c.solid = true; c.y = c.baseY; c.py = c.y; c.alpha = 1; c.warn = 0; }
        break;
      }
      case 'bar': case 'arm': case 'spin':
        c.yaw = c.baseYaw + c.omega * T;
        break;
      case 'blink': {
        const ph = (((T + c.phase) % c.period) + c.period) % c.period;
        const on = ph < c.onTime;
        if (stable > 0) { c.solid = true; c.alpha = 1; c.warn = !on && stable < 1.2 ? 1 : 0; break; }
        c.solid = on;
        c.warn = on && ph > c.onTime - 0.55 ? 1 : 0;
        c.alpha = on ? 1 : 0.14;
        break;
      }
      case 'crumble': {
        if (c.crumbleT < 0) break;
        // (a map may give a platform its own timing: crDelay, crBack)
        const e = T - c.crumbleT, CD = c.crDelay || CRUMBLE_DELAY, CR = c.crBack || CRUMBLE_RESPAWN;
        if (e < CD) {
          c.warn = e / CD;
        } else if (e < CD + CR) {
          const f = e - CD;
          c.solid = false; c.warn = 0;
          c.y = c.baseY - 9 * f * f;
          c.alpha = Math.max(0, 1 - f * 1.2);
        } else {
          c.crumbleT = -1; c.solid = true; c.y = c.baseY; c.py = c.y; c.alpha = 1; c.warn = 0;
        }
        break;
      }
    }
  }
}

/** all the places a moving platform gets to, [x, y, z] each: what draws it has to know them (whatever its kind: it is simply moved once round) */
export function placesOf(c) {
  const at = [[c.x, c.y, c.z]]; if (!c.dynamic) return at;
  const q = { ...c }, one = [q], per = c.period || (c.omega ? TAU / Math.abs(c.omega) : 0), n = 24;
  for (let i = 0; i < (per || c.called ? n : 0); i++) { if (c.called) q.pe = i / (n - 1); updateDynamics(one, (per * i) / n); at.push([q.x, q.y, q.z]); }
  return at;
}

export function resetDynamics(level) {
  for (const c of level.dynamic) {
    c.crumbleT = -1; c.solid = true; c.alpha = 1; c.warn = 0;
    if (c.kind === 'crumble' || c.kind === 'sink') c.y = c.baseY;
    if (c.kind === 'topple') { c.solid = false; c.fall = 0; }
    if (c.called) { c.pe = c.want = c.from = 1; c.stood = 0; c.off = 9; }
  }
}
