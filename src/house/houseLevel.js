// THE GIANT'S HOUSE: the route. Built from a fixed seed (every player sees the
// same house), like the tower: each new platform is placed from the last one
// with a gap and a rise that one jump always covers. The route goes round and
// round each room between the furniture by the walls and the middle of the
// room, and the warm air from a vent carries you up through the ceiling into
// the next room (and in the end out through the roof). On the roof it winds
// up round the chimney and the TV mast to the top.
//
// The platforms are the small things of the house, giant to the tiny hero:
// bottle caps, sugar cubes, spoons, books, coins, toy blocks, crayons...
import { mulberry32 } from '../rng.js';
import { PAT, TAU } from '../config.js';
import { collider, extentAlong, boundOf as baseBound, cursorOf, KIND_COLORS, sweepHit } from '../level.js';
import { HOUSE, houseZoneAt, roofIn, roofOut } from './houseConfig.js';
import { furnish } from './houseRooms.js';

export { houseZoneAt };

// the platforms a power-up capsule may stand on
export const HOUSE_STATIC = new Set(['cap', 'sugar', 'spoon', 'matchbox', 'book', 'coin', 'domino', 'block', 'lego', 'crayon', 'trunk', 'spool', 'thimble', 'tile', 'leaf', 'feather']);
// what a platform type does
const KIND_OF = {
  toast: 'elevator', bucket: 'elevator', plate: 'sweeper', record: 'spin', top: 'spin', hand: 'bar', vane: 'bar',
  sponge: 'bounce', cushion: 'bounce', trampoline: 'bounce', coil: 'bounce', ball: 'bounce', train: 'mover',
  pendulum: 'pendulum', lantern: 'pendulum', feeder: 'pendulum', lamp: 'blink', star: 'blink',
  cookie: 'crumble', carton: 'crumble', dry: 'crumble', honey: 'static', slime: 'static',
};
const SPECIAL = new Set(['elevator', 'sweeper', 'spin', 'bar', 'bounce', 'mover', 'pendulum']);
// after a special platform, a plain one (per room)
const PLAIN = [['cap', 'sugar', 'matchbox', 'spoon'], ['book', 'coin', 'domino'], ['block', 'lego', 'crayon'], ['trunk', 'spool', 'thimble', 'book'], ['tile', 'leaf', 'feather']];
const TALL = new Set(['sugar', 'block', 'spool', 'thimble']);
const BEAM = new Set(['spoon', 'crayon', 'feather']);
const HEADROOM = 2.4;
const H = HOUSE.HALF, Z = HOUSE.ZONES.map((z) => z.y0);
const slabBot = (zi) => Z[zi + 1] - HOUSE.SLAB;   // the ceiling of room zi (zi < 3)

// the space a platform needs (its footprint, its height, room above it)
export function boundOf(c) {
  if (c.kind === 'pendulum') {
    return { x: c.ax, z: c.az, r: c.r + c.len * Math.sin(c.amp) + 0.3, y0: c.ay - c.hy, y1: c.oy + 1 };
  }
  const b = baseBound(c);
  if (c.kind === 'lift') { b.r = Math.max(b.r, c.fr + 0.2); b.y1 = Math.max(b.y1, c.fy1 + HEADROOM); }
  if (c.pulley) b.y1 = Math.max(b.y1, c.pulley + 0.6);
  return b;
}

// the loop the route follows at a height (centre, half sizes, roundness)
function guide(zi, y) {
  if (zi === 4) {
    const L = HOUSE.ROOF_LOOP, K = HOUSE.CHIMNEY;
    const s = y > K.TOP + 3 ? L.MAST_S + 1.5 * Math.sin(y / 11) : L.S + L.WAVE * Math.sin(y / 19);
    return { cx: K.X, cz: K.Z, sx: s, sz: s, p: 2 };
  }
  const L = HOUSE.LOOP;
  const s = L.S + L.WAVE * Math.sin(y / 23 + zi * 1.7);
  let sz = s;
  // under the attic roof: a long narrow loop along the ridge
  if (zi === 3) sz = Math.min(s, Math.max(8, H - (y + 8 - HOUSE.KNEE) * H / (HOUSE.RIDGE - HOUSE.KNEE) - 4));
  return { cx: 0, cz: 0, sx: s, sz, p: L.P };
}

function chooseDir(cur, zi, attempt, rnd, aim = null) {
  if (aim) {
    // straight for a point (the last steps to the top)
    let a = Math.atan2(aim.z - cur.z, aim.x - cur.x) + (rnd() - 0.5) * 0.3;
    if (attempt) a += (attempt % 2 ? 1 : -1) * Math.ceil(attempt / 2) * 0.2;
    return { x: Math.cos(a), z: Math.sin(a) };
  }
  const g = guide(zi, cur.top);
  const x = cur.x - g.cx, z = cur.z - g.cz, p = g.p;
  const ux = Math.abs(x) / g.sx, uz = Math.abs(z) / g.sz;
  const N = Math.pow(Math.pow(ux, p) + Math.pow(uz, p), 1 / p);
  let gx = Math.sign(x) * Math.pow(ux, p - 1) / g.sx, gz = Math.sign(z) * Math.pow(uz, p - 1) / g.sz;
  const gl = Math.hypot(gx, gz);
  if (gl < 1e-9) { gx = 1; gz = 0; } else { gx /= gl; gz /= gl; }
  // along the loop (counter-clockwise), pulled back onto it
  const tx = -gz, tz = gx;
  const pull = Math.max(-0.7, Math.min(0.7, (1 - N) * 0.15 * Math.sqrt(g.sx * g.sz)));
  let a = Math.atan2(tz + gz * pull, tx + gx * pull);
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
  const R = HOUSE.ROOMS[zi];
  const kind = type === 'checkpoint' ? 'checkpoint' : KIND_OF[type] || 'static';
  const rr = (a, b) => a + (b - a) * rnd();
  let rise0 = R.rise[0], rise1 = R.rise[1], gap0 = R.gap[0], gap1 = R.gap[1];
  if (ctx.tutorial) { rise0 = 0.35; rise1 = 0.75; gap0 = 1.1; gap1 = 1.7; }
  if (ctx.afterBounce) { rise0 = 3.8; rise1 = 4.5; gap0 = 0.8; gap1 = 1.8; }
  if (kind === 'elevator' || kind === 'bounce') { rise0 = 0.2; rise1 = 0.5; }
  if (kind === 'checkpoint') { rise0 = 0.3; rise1 = 0.7; gap1 = Math.min(gap1, 1.95); }
  if (ctx.afterHoney) gap1 = Math.min(gap1, 1.35);
  const rise = rr(rise0, rise1);
  let gmax = ctx.afterBounce ? gap1 : Math.min(gap1, 2.9 - 0.55 * rise);
  if (TALL.has(type)) gmax -= 0.2;
  if (BEAM.has(type)) gmax -= 0.15;
  if (kind === 'bar' || kind === 'spin') gmax -= 0.25;
  if (kind === 'pendulum') gmax -= 0.3;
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
  const crumble = { kind: 'crumble', dynamic: true, color: KIND_COLORS.crumble, pattern: PAT.CRUMBLE, crDelay: HOUSE.CRUMBLE.DELAY, crBack: HOUSE.CRUMBLE.BACK };
  const bounce = { kind: 'bounce', color: KIND_COLORS.bounce, pattern: PAT.BOUNCE };

  switch (type) {
    // ---------------------------------------------------------- plain things
    case 'cap': main = cylP(rr(1.1, 1.45), 0.3); break;
    case 'coin': main = cylP(rr(1.2, 1.55), 0.12); break;
    case 'sugar': { const h = rr(0.95, 1.1); main = boxP(h, h, h); break; }
    case 'block': { const h = rr(1.0, 1.15); main = boxP(h, h, h); break; }
    case 'spoon': main = boxP(rr(0.55, 0.65), 0.16, rr(1.9, 2.7)); break;
    case 'crayon': main = boxP(0.5, 0.5, rr(1.9, 2.5)); break;
    case 'feather': main = boxP(0.6, 0.12, rr(2.0, 2.7)); break;
    case 'matchbox': main = boxP(rr(1.2, 1.5), 0.5, rr(0.85, 1.05)); break;
    case 'book': {
      const big = ctx.tutorial;
      main = boxP(big ? rr(1.6, 2.0) : rr(1.2, 1.7), rr(0.25, 0.4), big ? rr(1.5, 1.9) : rr(0.95, 1.3));
      break;
    }
    case 'domino': main = boxP(0.7, 0.25, 1.4); break;
    case 'lego': main = boxP(0.85, 0.6, 1.65); break;
    case 'trunk': main = boxP(rr(1.6, 1.9), 0.8, rr(1.1, 1.35)); break;
    case 'spool': main = cylP(rr(1.0, 1.2), 1.0); break;
    case 'thimble': main = cylP(0.95, 0.8); break;
    case 'tile': main = boxP(rr(1.2, 1.5), 0.2, rr(0.95, 1.15)); break;
    case 'leaf': main = boxP(rr(1.1, 1.4), 0.12, rr(1.5, 1.9)); break;
    // honey on a slice of bread, slime: sticky, you walk slowly on it
    case 'honey': case 'slime': main = boxP(rr(1.3, 1.6), 0.25, rr(1.1, 1.4), { sticky: HOUSE.HONEY }); break;
    // ---------------------------------------------------------- crumbling
    case 'cookie': main = cylP(rr(1.15, 1.35), 0.22, crumble); break;
    case 'carton': main = boxP(1.25, 0.35, 1.25, crumble); break;
    case 'dry': main = boxP(1.2, 0.1, 1.45, crumble); break;
    // ---------------------------------------------------------- springy: they throw you up
    case 'sponge': case 'cushion': case 'trampoline': case 'coil': case 'ball':
      main = cylP(1.0, 0.25, bounce); break;
    // ---------------------------------------------------------- blinking lights
    case 'lamp': case 'star':
      main = boxP(1.25, 0.25, 1.25, { color: KIND_COLORS.blink, pattern: PAT.BLINK, kind: 'blink', dynamic: true, period: 3.0, onTime: 1.9, phase: (ctx.blinkCount++ % 2) * 1.5 });
      break;
    // ---------------------------------------------------------- turning
    case 'record': main = cylP(rr(2.0, 2.5), 0.3, { pattern: PAT.SPIN, kind: 'spin', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.6, 0.85) }); break;
    case 'top': main = cylP(rr(1.9, 2.3), 0.35, { pattern: PAT.SPIN, kind: 'spin', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.7, 0.95) }); break;
    case 'hand': case 'vane': {
      const hz = rr(2.6, 3.0), hy = 0.2, p = at(hz), base = rnd() * Math.PI;
      main = collider({
        shape: 'box', hx: 0.45, hy, hz, x: p.x, y: top - hy, z: p.z, yaw: base, baseYaw: base,
        zone: zi, kind: 'bar', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.5, 0.65),
      });
      parts.push(main);
      cursor = { x: p.x, z: p.z, top, shape: 'cyl', r: hz, hx: hz, hz, yaw: 0 };
      break;
    }
    case 'plate': {
      // a plate with a spoon going round on it (jump over the spoon)
      const r = rr(2.5, 3.0), hy = 0.25, p = at(r);
      const disc = collider({ shape: 'cyl', r, hy, x: p.x, y: top - hy, z: p.z, zone: zi });
      const base = rnd() * Math.PI;
      const arm = collider({
        shape: 'box', hx: 0.16, hy: 0.33, hz: r - 0.1, x: p.x, y: top + 0.05 + 0.33, z: p.z,
        yaw: base, baseYaw: base, zone: zi, kind: 'arm', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(1.0, 1.3),
      });
      const hub = collider({ shape: 'cyl', r: 0.36, hy: 0.5, x: p.x, y: top + 0.5, z: p.z, zone: zi });
      disc.type = 'plate'; arm.type = 'spoonArm'; hub.type = 'hub';
      parts.push(disc, arm, hub); main = disc; cursor = cursorOf(disc);
      break;
    }
    // ---------------------------------------------------------- going up and down
    case 'toast': case 'bucket': {
      const h = type === 'toast' ? 1.25 : 1.2, hy = type === 'toast' ? 0.22 : 0.3, p = at(h), Hh = rr(4, 6);
      const y = top - hy;
      main = collider({
        shape: 'box', hx: h, hy, hz: h, x: p.x, y, z: p.z, yaw, zone: zi,
        kind: 'elevator', dynamic: true, ax: p.x, ay: y, az: p.z, bx: p.x, by: y + Hh, bz: p.z,
        period: rr(7, 9), phase: rnd() * TAU,
      });
      parts.push(main);
      if (type === 'toast') {
        // the toaster it pops out of
        const t = collider({ shape: 'box', hx: 1.45, hy: 1.2, hz: 1.15, x: p.x, y: top - 2 * hy - 1.2, z: p.z, yaw: yaw + Math.PI / 2, zone: zi, type: 'toaster', noGrab: true });
        parts.push(t);
      } else main.pulley = top + Hh + 5;      // the beam with the pulley above the crate
      cursor = { x: p.x, z: p.z, top: top + Hh, shape: 'box', hx: h, hz: h, r: h, yaw };
      break;
    }
    case 'train': {
      // a toy train going to and fro on its track
      const hx = 1.15, hz = 1.6, hy = 0.75, A = at(hz), L = rr(HOUSE.TRAIN.LEN[0], HOUSE.TRAIN.LEN[1]);
      const B = { x: A.x + dir.x * L, z: A.z + dir.z * L };
      const y = top - hy;
      main = collider({
        shape: 'box', hx, hy, hz, x: A.x, y, z: A.z, yaw, zone: zi,
        kind: 'mover', dynamic: true, ax: A.x, ay: y, az: A.z, bx: B.x, by: y, bz: B.z,
        period: rr(HOUSE.TRAIN.PERIOD[0], HOUSE.TRAIN.PERIOD[1]), phase: rnd() * TAU,
      });
      const track = collider({
        shape: 'box', hx: 0.95, hy: 0.1, hz: L / 2 + hz + 0.4, x: (A.x + B.x) / 2, y: top - 2 * hy - 0.1, z: (A.z + B.z) / 2,
        yaw, zone: zi, type: 'track',
      });
      parts.push(main, track);
      cursor = { x: B.x, z: B.z, top, shape: 'box', hx, hz, r: hz, yaw };
      break;
    }
    case 'pendulum': case 'lantern': case 'feeder': {
      // a pan on a long rod (a clock's pendulum, a lantern, a bird feeder): it swings sideways
      const r = rr(1.4, 1.7), hy = 0.2, p = at(r), len = rr(HOUSE.PENDULUM.LEN[0], HOUSE.PENDULUM.LEN[1]);
      const y = top - hy;
      main = collider({
        shape: 'cyl', r, hy, x: p.x, y, z: p.z, zone: zi, kind: 'pendulum', dynamic: true, rest: true,
        ax: p.x, ay: y, az: p.z, ox: p.x, oy: top + len, oz: p.z, len, wnx: -dir.z, wnz: dir.x,
        amp: HOUSE.PENDULUM.DEG * Math.PI / 180, period: rr(HOUSE.PENDULUM.PERIOD[0], HOUSE.PENDULUM.PERIOD[1]), phase: rnd() * TAU,
      });
      parts.push(main); cursor = cursorOf(main);
      break;
    }
    case 'checkpoint': main = cylP(2.4, 0.35, { kind: 'checkpoint', pattern: PAT.CHECK }); break;
    default: throw new Error('unknown house platform ' + type);
  }
  for (const c of parts) if (!c.type) c.type = type;
  return { parts, cursor, main };
}

export function generateHouse(opts = {}) {
  const t0 = Date.now();
  const rnd = mulberry32(HOUSE.SEED);
  const rr = (a, b) => a + (b - a) * rnd();
  const cols = [], checkpoints = [], path = [], fields = [], vents = [], fans = [];
  const add = (c) => {
    c.id = cols.length; c.bnd = boundOf(c);
    // big furniture, walls and the chimney: a rectangle, not a circle round it
    if (c.noGrab && c.shape === 'box' && !c.yaw) c.bnd.rect = [c.hx, c.hz];
    cols.push(c); return c;
  };
  const struct = (o) => add(collider({ kind: 'wall', noGrab: true, render: false, pattern: PAT.NONE, ...o }));

  // ------------------------------------------------------------ the house itself
  // the ground (the kitchen floor and the garden round the house)
  struct({ shape: 'box', hx: 400, hy: 0.5, hz: 400, x: 0, y: -0.5, z: 0, kind: 'ground', type: 'ground' });
  // the walls: the long ones up to the eaves, the gables up to the ridge
  const W = HOUSE.WALL;
  struct({ shape: 'box', hx: H + W, hy: HOUSE.KNEE / 2, hz: W / 2, x: 0, y: HOUSE.KNEE / 2, z: -H - W / 2, type: 'wall' });
  struct({ shape: 'box', hx: H + W, hy: HOUSE.KNEE / 2, hz: W / 2, x: 0, y: HOUSE.KNEE / 2, z: H + W / 2, type: 'wall' });
  struct({ shape: 'box', hx: W / 2, hy: HOUSE.RIDGE / 2, hz: H, x: -H - W / 2, y: HOUSE.RIDGE / 2, z: 0, type: 'wall' });
  struct({ shape: 'box', hx: W / 2, hy: HOUSE.RIDGE / 2, hz: H, x: H + W / 2, y: HOUSE.RIDGE / 2, z: 0, type: 'wall' });
  // the furniture
  const { items, windows, pictures } = furnish();
  for (const it of items) {
    if (!it.solid) continue;
    it.col = add(collider({
      shape: it.shape, hx: it.hx || it.r, hy: it.hy, hz: it.hz || it.r, r: it.r || 1, x: it.x, y: it.y, z: it.z,
      zone: it.zone, kind: it.kind || 'furn', type: 'furn', noGrab: true, render: false, pattern: PAT.NONE,
    }));
  }
  const chimney = cols.filter((c) => c.kind === 'chimney');
  const K = HOUSE.CHIMNEY;
  const mastBase = Math.max(...chimney.map((c) => c.y + c.hy));
  const mast = add(collider({ shape: 'cyl', r: K.MAST_R, hy: (HOUSE.SUMMIT + 6 - mastBase) / 2, x: K.X, y: (HOUSE.SUMMIT + 6 + mastBase) / 2, z: K.Z, kind: 'mast', type: 'mast', noGrab: true, render: false, zone: 4 }));

  // ------------------------------------------------------------ fitting a platform in
  const SKIP = new Set(['ground', 'wall', 'slab']);
  // the room's own limits: inside the walls, under the ceiling or the roof, above the roof outside
  const fits = (b, zi, o = {}) => {
    if (zi <= 3 && (Math.abs(b.x) + b.r > H - 1.5 || Math.abs(b.z) + b.r > H - 1.5)) return false;
    if (zi <= 2 && !o.through && b.y1 > slabBot(zi) - 0.3) return false;
    if (zi === 3 && !o.through && b.y1 > roofIn(Math.abs(b.z) + b.r) - 0.6) return false;
    if (zi === 4) {
      if (Math.hypot(b.x, b.z) + b.r > 140) return false;
      if (Math.abs(b.x) - b.r < H + W + 1 && b.y0 < roofOut(Math.max(0, Math.abs(b.z) - b.r)) + 0.4) return false;
      // the last steps keep out from under the top (the goal's disc round the mast, up to 6 m)
      if (b.y1 > HOUSE.SUMMIT - 4 && Math.hypot(b.x - K.X, b.z - K.Z) - b.r < 6.5) return false;
    }
    return true;
  };
  // the cord each pivot hangs on, up to the ceiling (or its balloons, outside):
  // nothing may be put across it
  const cords = [];
  const cordOf = (c) => ({ x: c.ox, z: c.oz, r: c.zone === 4 ? 1.4 : 0.35, y0: c.oy - 0.3, y1: c.zone <= 2 ? HOUSE.ZONES[c.zone + 1].y0 - HOUSE.SLAB : c.zone === 3 ? roofIn(Math.abs(c.oz)) - 0.3 : c.oy + 6 });
  const clash = (b, exclude) => {
    for (const c of cols) {
      if (SKIP.has(c.kind) || exclude.has(c.id)) continue;
      const o = c.bnd;
      if (b.y0 >= o.y1 || o.y0 >= b.y1) continue;
      if (o.rect) {
        const qx = Math.max(0, Math.abs(b.x - o.x) - o.rect[0]), qz = Math.max(0, Math.abs(b.z - o.z) - o.rect[1]);
        if (qx * qx + qz * qz < (b.r + 0.5) * (b.r + 0.5)) return true;
        continue;
      }
      const dx = b.x - o.x, dz = b.z - o.z, rr2 = b.r + o.r + 0.5;
      if (dx * dx + dz * dz < rr2 * rr2) return true;
    }
    for (const k of cords) {
      if (b.y0 >= k.y1 || k.y0 >= b.y1) continue;
      const dx = b.x - k.x, dz = b.z - k.z, rr2 = b.r + k.r + 0.2;
      if (dx * dx + dz * dz < rr2 * rr2) return true;
    }
    return false;
  };
  const conflicts = (parts, zi, exclude) => parts.some((p) => { const b = boundOf(p); return !fits(b, zi) || clash(b, exclude) || (p.kind === 'pendulum' && clash(cordOf(p), exclude)); });

  // ------------------------------------------------------------ the start: a flag on the kitchen floor
  const start = add(collider({
    shape: 'cyl', r: 3.2, hy: 0.3, x: HOUSE.LOOP.S, y: 0.3, z: 0, kind: 'checkpoint', type: 'checkpoint', cp: 0, zone: 0, pattern: PAT.CHECK,
  }));
  checkpoints.push({ id: start.id, x: start.x, y: start.y + start.hy, z: start.z, zone: 0, nx: 0, nz: 0 });
  path.push({ ids: [start.id], type: 'checkpoint' });
  let cur = cursorOf(start), curIds = new Set([start.id]);
  const ctx = { blinkCount: 0, tutorial: false, afterBounce: false, afterHoney: false };
  let prevSpecial = false;
  const markCp = (c) => {
    c.cp = checkpoints.length;
    checkpoints.push({ id: c.id, x: c.x, y: c.y + c.hy, z: c.z, zone: c.zone, nx: 0, nz: 0 });
  };
  const commit = (parts, type, cursor, o = {}) => {
    for (const p of parts) add(p);
    for (const p of parts) if (p.kind === 'pendulum') cords.push(cordOf(p));
    path.push({ ids: parts.filter((p) => !o.only || o.only.includes(p)).map((p) => p.id), type, ...(o.entry ? { entry: o.entry.id, exit: o.entry.id } : {}) });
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
      const dir = chooseDir(cur, zi, attempt, rnd, ctx.aim);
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
      for (let attempt = 0; attempt < 30; attempt += 5) {
        const dir = chooseDir(cur, zi, attempt, rnd);
        const cand = build(PLAIN[zi][0], cur, dir, zi, rnd, ctx);
        for (const p of cand.parts) {
          const b = boundOf(p);
          opts.debug(`cur ${cur.x.toFixed(1)},${cur.z.toFixed(1)} top ${cur.top.toFixed(1)} -> ${b.x.toFixed(1)},${b.z.toFixed(1)} r ${b.r.toFixed(1)} fits ${fits(b, zi)}`);
          for (const c of cols) if (!SKIP.has(c.kind) && !curIds.has(c.id) && clash(b, new Set(cols.filter((q) => q !== c).map((q) => q.id)))) opts.debug(`  clash #${c.id} ${c.kind}/${c.type} ${JSON.stringify(c.bnd)}`);
        }
      }
    }
    throw new Error(`house generation got stuck in room ${zi + 1} at y=${cur.top.toFixed(1)}`);
  };

  // the warm air from a vent: up through the floor of the next room (or out through the roof)
  const draft = (zi) => {
    const R = HOUSE.DRAFT.R, fr = R + 0.1, lr = 2.4, hole = fr + 0.45;
    for (let attempt = 0; attempt < 40; attempt++) {
      const dir = chooseDir(cur, zi, attempt, rnd);
      const e0 = extentAlong(cur, dir.x, dir.z), gap = rr(0.9, 1.4);
      const ex = cur.x + dir.x * (e0 + gap + R), ez = cur.z + dir.z * (e0 + gap + R);
      const eTop = cur.top + rr(-0.2, 0.3);
      // land beside the column along the nearest axis (the hole in the floor is square)
      let ax, az, landTop;
      if (zi < 3) {
        if (Math.abs(dir.x) > Math.abs(dir.z)) { ax = Math.sign(dir.x); az = 0; } else { ax = 0; az = Math.sign(dir.z); }
        landTop = Z[zi + 1] + 0.7;
        if (eTop + 3.4 > slabBot(zi)) continue;
      } else {
        // out through the roof: land on the roof beside the skylight, along the ridge
        ax = dir.x >= 0 ? 1 : -1; az = 0;
        landTop = Math.max(Z[4] + 1.2, roofOut(Math.max(0, Math.abs(ez) - lr - 0.3)) + 1.1);
        if (eTop + 4 > roofIn(Math.abs(ez) + hole)) continue;
      }
      const emitter = collider({
        shape: 'cyl', r: R, hy: 0.25, x: ex, y: eTop - 0.25, z: ez, zone: zi, kind: 'lift', type: 'draft', fr, fy1: landTop + 1.0,
      });
      const eb = boundOf(emitter);
      if (!fits({ ...eb, y1: eTop + 2 }, zi) || clash(eb, curIds) || !swingOK([emitter])) continue;
      const lg = rr(0.5, 0.65), d = fr + lg + lr;
      const land = collider({
        shape: 'cyl', r: lr, hy: 0.35, x: ex + ax * d, y: landTop - 0.35, z: ez + az * d, zone: zi + 1,
        kind: 'checkpoint', type: 'checkpoint', pattern: PAT.CHECK,
      });
      const lb = boundOf(land);
      if (!fits(lb, zi + 1) || clash(lb, curIds) || !swingOK([land])) continue;
      commit([emitter], 'draft', cursorOf(emitter));
      fields.push({ x: ex, z: ez, fr, fy0: eTop, fy1: landTop + 1.0, id: emitter.id, zone: zi });
      commit([land], 'checkpoint', cursorOf(land));
      markCp(land);
      vents.push({ x: ex, z: ez, half: hole, zone: zi + 1, y: zi < 3 ? Z[zi + 1] : roofOut(Math.abs(ez)), roof: zi === 3 });
      if (zi < 3) {
        // the floor of the next room, with the hole for the vent
        const y0 = slabBot(zi), y1 = Z[zi + 1], hs = hole;
        const slab = (x0, x1, z0, z1) => {
          if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
          struct({ shape: 'box', hx: (x1 - x0) / 2, hy: (y1 - y0) / 2, hz: (z1 - z0) / 2, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, kind: 'slab', type: 'slab', zone: zi + 1 });
        };
        slab(-H, ex - hs, -H, H);
        slab(ex + hs, H, -H, H);
        slab(ex - hs, ex + hs, -H, ez - hs);
        slab(ex - hs, ex + hs, ez + hs, H);
      }
      return;
    }
    throw new Error(`house generation: no way up out of room ${zi + 1} at y=${cur.top.toFixed(1)}`);
  };

  // the flags: about every CP_EVERY m inside each room (the first is at the vent you came in by)
  const ends = Z.map((y0, zi) => (zi < 3 ? slabBot(zi) - 4.4 : zi === 3 ? 762 : HOUSE.SUMMIT - 1.1));
  const cpYs = Z.map((y0, zi) => {
    const y1 = zi < 4 ? Z[zi + 1] : HOUSE.SUMMIT, n = Math.max(1, Math.round((y1 - y0) / HOUSE.CP_EVERY));
    return Array.from({ length: n - 1 }, (_, k) => y0 + ((k + 1) * (y1 - y0)) / n).filter((y) => y < ends[zi] - 5);
  });

  // ------------------------------------------------------------ room by room
  let count = 0;
  for (let zi = 0; zi < 5; zi++) {
    const room = HOUSE.ROOMS[zi], ys = cpYs[zi];
    let cpNext = 0;
    while (cur.top < ends[zi]) {
      ctx.tutorial = cur.top < 6;
      let type;
      const nearEnd = cur.top > ends[zi] - 8;
      if (cpNext < ys.length && cur.top >= ys[cpNext] - 0.01) type = 'checkpoint';
      else if (ctx.tutorial) type = 'book';
      else if (prevSpecial || ctx.afterBounce || nearEnd) type = PLAIN[zi][Math.floor(rnd() * PLAIN[zi].length)];
      else type = pickWeighted(room.types, rnd);
      const res = place(type, zi);
      const kind = KIND_OF[res.type] || 'static';
      if (res.type === 'checkpoint') while (cpNext < ys.length && ys[cpNext] <= cur.top + 0.8) cpNext++;
      const train = res.type === 'train';
      commit(res.parts, res.type, res.cursor, train ? { entry: res.main } : {});
      // (after commit: the flag needs the platform's id)
      if (res.type === 'checkpoint') markCp(res.main);
      ctx.afterBounce = kind === 'bounce';
      ctx.afterHoney = !!res.main.sticky;
      prevSpecial = SPECIAL.has(kind);
      if (++count > 3000) throw new Error('house too long');
    }
    if (zi < 4) { draft(zi); prevSpecial = false; ctx.afterBounce = false; ctx.afterHoney = false; }
  }

  // ------------------------------------------------------------ the top: a round platform on the TV mast
  // (a few last steps straight towards the mast, till the top is one jump away)
  const reach = () => {
    const d = Math.hypot(cur.x - K.X, cur.z - K.Z);
    return { d, ext: extentAlong(cur, (K.X - cur.x) / (d || 1), (K.Z - cur.z) / (d || 1)) };
  };
  ctx.aim = { x: K.X, z: K.Z };
  for (let n = 0; n < 6 && reach().d - reach().ext - 6 > 1.5; n++) {
    const res = place(PLAIN[4][n % PLAIN[4].length], 4);
    commit(res.parts, res.type, res.cursor);
  }
  ctx.aim = null;
  const { d: dTo, ext } = reach();
  const gr = Math.max(3.5, Math.min(6, dTo - ext - 1.4));
  const gTop = cur.top + 0.5;
  const goal = add(collider({
    shape: 'cyl', r: gr, hy: 0.5, x: K.X, y: gTop - 0.5, z: K.Z, zone: 4, kind: 'goal', type: 'goal', color: KIND_COLORS.goal, pattern: PAT.GOAL,
  }));
  // the mast ends under it
  mast.hy = (goal.y - goal.hy - mastBase) / 2; mast.y = mastBase + mast.hy; mast.baseY = mast.y; mast.py = mast.y;
  mast.bnd = boundOf(mast);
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

  // ------------------------------------------------------------ fans blowing across the route
  // (the living room and the attic: a desk fan and an old fan beside the way)
  const F = HOUSE.FAN;
  for (let i = 4; i + 1 < path.length; i += F.EVERY) {
    const a = cols[path[i].ids[0]];
    if ((a.zone !== 1 && a.zone !== 3) || !HOUSE_STATIC.has(path[i].type) || !HOUSE_STATIC.has(path[i + 1].type)) continue;
    const b = cols[path[i + 1].ids[0]];
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, top = Math.max(a.y + a.hy, b.y + b.hy);
    const dl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    for (const sg of [1, -1]) {
      // the fan stands to one side and blows across the gap
      const nx = (-(b.z - a.z) / dl) * sg, nz = ((b.x - a.x) / dl) * sg;
      const fx = mx - nx * 7, fz = mz - nz * 7, fy = top + 1.2;
      const body = collider({ shape: 'box', hx: 2.6, hy: 3.6, hz: 1.2, x: fx, y: fy - 1.0, z: fz, yaw: Math.atan2(nx, nz), zone: a.zone, kind: 'furn', type: 'fan', noGrab: true, render: false, pattern: PAT.NONE });
      const bb = boundOf(body);
      if (!fits(bb, a.zone) || clash(bb, new Set())) continue;
      add(body);
      fans.push({ x: fx, y: fy, z: fz, nx, nz, len: F.LEN, r: F.R, zone: a.zone, id: body.id });
      break;
    }
  }

  const dynamic = cols.filter((c) => c.dynamic);
  const problems = [];
  if (opts.check) {
    // every path platform clear of the furniture and of the others
    for (const st of path) for (const id of st.ids) {
      const c = cols[id];
      if (c.zone > 4 || c.zone < 0) problems.push(`#${id} ${c.type}: no room`);
    }
    // every flag on its own platform
    checkpoints.forEach((k, i) => { const c = cols[k.id]; if (!c || c.cp !== i) problems.push(`flag ${i}: on #${k.id}, not its platform`); });
  }
  return {
    colliders: cols, dynamic, checkpoints, path, goal, summitY: goal.y + goal.hy,
    fields, fans, vents, furniture: items, windows, pictures,
    zones: HOUSE.ZONES, staticTypes: HOUSE_STATIC, problems, genMs: Date.now() - t0,
  };
}
