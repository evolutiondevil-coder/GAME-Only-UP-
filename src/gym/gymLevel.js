// THE TITAN'S GYM: the route. Built from a fixed seed (every player sees the
// same gym), like the giant's house: each new platform is placed from the last
// one with a gap and a rise that one jump always covers. The route goes round
// and round each hall between the giant machines by the walls and the middle
// of the hall, and the air from a vent in the floor carries you up through the
// ceiling into the next hall (the last one out onto the roof). On the roof it
// winds up round the handle of a golden dumbbell standing on its end, to the
// plates on top.
//
// The platforms are the gym's small things, giant to the tiny hero: weight
// plates, benches, dumbbells, treadmills, plyo boxes, tyres, punch bags...
import { mulberry32 } from '../rng.js';
import { PAT, TAU } from '../config.js';
import { collider, extentAlong, boundOf as baseBound, cursorOf, KIND_COLORS, sweepHit } from '../level.js';
import { GYM, gymZoneAt, ROOF_Y, hangPoints } from './gymConfig.js';
import { furnish } from './gymRooms.js';

export { gymZoneAt };

// the platforms a power-up capsule may stand on
export const GYM_STATIC = new Set(['plate', 'bench', 'dumbbell', 'stack', 'step', 'shaker', 'plyo', 'tire', 'beam', 'tatami', 'stool', 'belt', 'medal', 'kick', 'lounger', 'scale']);
// what a platform type does
const KIND_OF = {
  smith: 'elevator', cable: 'elevator', rower: 'mover', tread: 'static', rope: 'sweeper',
  flywheel: 'spin', reflex: 'bar', hurdle: 'bar',
  bosu: 'bounce', tramp: 'bounce', mitt: 'bounce', float: 'bounce',
  swing: 'pendulum', trx: 'pendulum', bag: 'pendulum',
  monitor: 'blink', timer: 'blink', neon: 'blink',
  chalk: 'crumble', sandbag: 'crumble', wraps: 'crumble', pbar: 'crumble', towel: 'static',
};
const SPECIAL = new Set(['elevator', 'sweeper', 'spin', 'bar', 'bounce', 'mover', 'pendulum']);
// after a special platform, a plain one (per hall)
const PLAIN = [['plate', 'bench', 'stack', 'dumbbell'], ['step', 'shaker', 'step'], ['plyo', 'tire', 'beam'], ['tatami', 'stool', 'belt'], ['medal', 'kick', 'lounger', 'scale']];
const TALL = new Set(['stack', 'shaker', 'plyo', 'stool']);
const BEAM = new Set(['dumbbell', 'beam', 'bench']);
const HEADROOM = 2.4;
const H = GYM.HALF, Z = GYM.ZONES.map((z) => z.y0);
const slabBot = (zi) => Z[zi + 1] - GYM.SLAB;   // the ceiling of hall zi (zi < 4)
const B = GYM.BELL;

// the space a platform needs (its footprint, its height, room above it)
export function boundOf(c) {
  if (c.kind === 'pendulum') {
    return { x: c.ax, z: c.az, r: c.r + c.len * Math.sin(c.amp) + 0.3, y0: c.ay - c.hy - (c.hang || 0), y1: c.oy + 1 };
  }
  const b = baseBound(c);
  if (c.kind === 'lift') { b.r = Math.max(b.r, c.fr + 0.2); b.y1 = Math.max(b.y1, c.fy1 + HEADROOM); }
  if (c.pulley) b.y1 = Math.max(b.y1, c.pulley + 0.6);
  return b;
}

// the loop the route follows at a height (centre, half sizes, roundness)
function guide(zi, y) {
  if (zi === 4) {
    const L = GYM.ROOF_LOOP, k = Math.max(0, Math.min(1, (y - ROOF_Y) / 110));
    const s = L.S0 + (L.S1 - L.S0) * k * k * (3 - 2 * k) + L.WAVE * Math.sin(y / 13);
    return { cx: 0, cz: 0, sx: s, sz: s, p: 2 };
  }
  const L = GYM.LOOP;
  const s = L.S + L.WAVE * Math.sin(y / 23 + zi * 1.7);
  return { cx: 0, cz: 0, sx: s, sz: s, p: L.P };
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

const GUIDE_GAP = 0.2;   // a guide's half-width beside a Smith machine's bar or a cable machine's stack
const BAG_HANG = 2.6;    // how far a punch bag hangs below its top

// one platform of a type, placed from the cursor in a direction
function build(type, cur, dir, zi, rnd, ctx) {
  const R = GYM.ROOMS[zi];
  const kind = type === 'checkpoint' ? 'checkpoint' : KIND_OF[type] || 'static';
  const rr = (a, b) => a + (b - a) * rnd();
  let rise0 = R.rise[0], rise1 = R.rise[1], gap0 = R.gap[0], gap1 = R.gap[1];
  if (ctx.tutorial) { rise0 = 0.35; rise1 = 0.75; gap0 = 1.1; gap1 = 1.7; }
  if (ctx.afterBounce) { rise0 = 3.8; rise1 = 4.5; gap0 = 0.8; gap1 = 1.8; }
  if (kind === 'elevator' || kind === 'bounce') { rise0 = 0.2; rise1 = 0.5; }
  if (kind === 'checkpoint') { rise0 = 0.3; rise1 = 0.7; gap1 = Math.min(gap1, 1.95); }
  // (off a wet towel, or a treadmill that pulls you back, the run-up is short)
  if (ctx.afterSlow) gap1 = Math.min(gap1, 1.35);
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
  const crumble = { kind: 'crumble', dynamic: true, color: KIND_COLORS.crumble, pattern: PAT.CRUMBLE, crDelay: GYM.CRUMBLE.DELAY, crBack: GYM.CRUMBLE.BACK };
  const bounce = { kind: 'bounce', color: KIND_COLORS.bounce, pattern: PAT.BOUNCE };
  const blink = () => ({ color: KIND_COLORS.blink, pattern: PAT.BLINK, kind: 'blink', dynamic: true, period: 3.0, onTime: 1.9, phase: (ctx.blinkCount++ % 2) * 1.5 });
  const spin = (lo, hi) => ({ pattern: PAT.SPIN, kind: 'spin', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(lo, hi) });

  switch (type) {
    // ---------------------------------------------------------- the free weights
    case 'plate': main = cylP(rr(1.1, 1.45), 0.3, { tint: Math.floor(rnd() * 4) }); break;
    case 'stack': main = cylP(rr(1.0, 1.2), 1.0, { tint: Math.floor(rnd() * 4) }); break;
    case 'bench': main = boxP(rr(0.62, 0.72), 0.4, rr(1.9, 2.5)); break;
    case 'dumbbell': main = boxP(0.62, 0.55, rr(1.9, 2.4)); break;
    // ---------------------------------------------------------- the cardio hall
    case 'step': main = boxP(rr(1.25, 1.55), rr(0.25, 0.35), rr(0.9, 1.1)); break;
    case 'shaker': main = cylP(rr(0.95, 1.1), 1.0, { tint: Math.floor(rnd() * 4) }); break;
    case 'tread': {
      // the belt carries you back the way you came
      main = boxP(1.05, 0.4, rr(2.2, 2.6), { belt: [-dir.x * GYM.BELT, -dir.z * GYM.BELT] });
      break;
    }
    // a wet towel: you walk slowly on it
    case 'towel': main = boxP(rr(1.3, 1.6), 0.25, rr(1.1, 1.4), { sticky: GYM.TOWEL, tint: Math.floor(rnd() * 4) }); break;
    // ---------------------------------------------------------- the CrossFit box
    case 'plyo': { const h = rr(1.0, 1.15); main = boxP(h * 1.1, h, h); break; }
    case 'tire': main = cylP(rr(1.25, 1.5), 0.45); break;
    case 'beam': main = boxP(0.5, 0.5, rr(2.0, 2.6)); break;
    // ---------------------------------------------------------- the fight hall
    case 'tatami': main = boxP(rr(1.2, 1.5), 0.2, rr(0.95, 1.2), { tint: Math.floor(rnd() * 2) }); break;
    case 'stool': main = cylP(0.95, 0.8); break;
    case 'belt': main = boxP(rr(1.3, 1.5), 0.14, rr(0.9, 1.05)); break;
    // ---------------------------------------------------------- the roof
    case 'medal': main = cylP(rr(1.2, 1.5), 0.14, { tint: Math.floor(rnd() * 3) }); break;
    case 'kick': main = boxP(rr(1.1, 1.3), 0.16, rr(1.5, 1.9), { tint: Math.floor(rnd() * 4) }); break;
    case 'lounger': main = boxP(0.95, 0.35, rr(1.9, 2.4)); break;
    case 'scale': main = boxP(rr(1.2, 1.4), 0.2, rr(1.2, 1.4)); break;
    // ---------------------------------------------------------- crumbling
    case 'chalk': main = boxP(1.2, 0.4, 1.2, crumble); break;
    case 'sandbag': main = boxP(1.3, 0.3, 1.0, crumble); break;
    case 'wraps': main = cylP(rr(1.15, 1.35), 0.22, crumble); break;
    case 'pbar': main = boxP(0.75, 0.2, 1.6, crumble); break;
    // ---------------------------------------------------------- springy: they throw you up
    case 'bosu': case 'tramp': case 'mitt': case 'float':
      main = cylP(1.0, 0.25, bounce); break;
    // ---------------------------------------------------------- blinking lights
    case 'monitor': case 'timer': case 'neon':
      main = boxP(1.25, 0.25, 1.25, blink());
      break;
    // ---------------------------------------------------------- turning
    case 'flywheel': main = cylP(rr(2.0, 2.4), 0.3, spin(0.6, 0.85)); break;
    case 'reflex': case 'hurdle': {
      const hz = rr(2.6, 3.0), hy = 0.2, p = at(hz), base = rnd() * Math.PI;
      main = collider({
        shape: 'box', hx: 0.45, hy, hz, x: p.x, y: top - hy, z: p.z, yaw: base, baseYaw: base,
        zone: zi, kind: 'bar', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.5, 0.65),
      });
      parts.push(main);
      cursor = { x: p.x, z: p.z, top, shape: 'cyl', r: hz, hx: hz, hz, yaw: 0 };
      break;
    }
    case 'rope': {
      // a round mat with a jump rope going round over it (jump the rope)
      const r = rr(2.5, 3.0), hy = 0.25, p = at(r);
      const disc = collider({ shape: 'cyl', r, hy, x: p.x, y: top - hy, z: p.z, zone: zi });
      const base = rnd() * Math.PI;
      const arm = collider({
        shape: 'box', hx: 0.12, hy: 0.3, hz: r - 0.1, x: p.x, y: top + 0.05 + 0.3, z: p.z,
        yaw: base, baseYaw: base, zone: zi, kind: 'arm', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(1.0, 1.3),
      });
      const hub = collider({ shape: 'cyl', r: 0.36, hy: 0.5, x: p.x, y: top + 0.5, z: p.z, zone: zi });
      disc.type = 'ropeMat'; arm.type = 'ropeArm'; hub.type = 'ropeHub';
      parts.push(disc, arm, hub); main = disc; cursor = cursorOf(disc);
      break;
    }
    // ---------------------------------------------------------- going up and down
    case 'smith': case 'cable': {
      // a barbell on the guides of a Smith machine; the weight stack of a cable machine
      const h = 1.2, hy = type === 'smith' ? 0.22 : 0.35, p = at(h), Hh = rr(4, 6);
      const y = top - hy;
      main = collider({
        shape: 'box', hx: h, hy, hz: h, x: p.x, y, z: p.z, yaw, zone: zi,
        kind: 'elevator', dynamic: true, ax: p.x, ay: y, az: p.z, bx: p.x, by: y + Hh, bz: p.z,
        period: rr(7, 9), phase: rnd() * TAU,
      });
      main.pulley = top + Hh + (type === 'smith' ? 3 : 5);   // the top of the guides
      parts.push(main);
      cursor = { x: p.x, z: p.z, top: top + Hh, shape: 'box', hx: h, hz: h, r: h, yaw };
      break;
    }
    case 'rower': {
      // the seat of a rowing machine sliding to and fro on its rail
      const hx = 1.0, hz = 1.3, hy = 0.5, A = at(hz), L = rr(GYM.ROWER.LEN[0], GYM.ROWER.LEN[1]);
      const Bp = { x: A.x + dir.x * L, z: A.z + dir.z * L };
      const y = top - hy;
      main = collider({
        shape: 'box', hx, hy, hz, x: A.x, y, z: A.z, yaw, zone: zi,
        kind: 'mover', dynamic: true, ax: A.x, ay: y, az: A.z, bx: Bp.x, by: y, bz: Bp.z,
        period: rr(GYM.ROWER.PERIOD[0], GYM.ROWER.PERIOD[1]), phase: rnd() * TAU,
      });
      const rail = collider({
        shape: 'box', hx: 0.7, hy: 0.15, hz: L / 2 + hz + 0.4, x: (A.x + Bp.x) / 2, y: top - 2 * hy - 0.15, z: (A.z + Bp.z) / 2,
        yaw, zone: zi, type: 'rail',
      });
      parts.push(main, rail);
      cursor = { x: Bp.x, z: Bp.z, top, shape: 'box', hx, hz, r: hz, yaw };
      break;
    }
    case 'swing': case 'trx': case 'bag': {
      // a weight plate on chains, a board on straps, the top of a punch bag: it swings sideways
      // (a bag is solid all the way down: its collider is the whole bag)
      const r = type === 'bag' ? rr(1.3, 1.5) : rr(1.4, 1.7), hy = type === 'bag' ? 0.2 + BAG_HANG / 2 : 0.2, p = at(r), len = rr(GYM.PENDULUM.LEN[0], GYM.PENDULUM.LEN[1]);
      const y = top - hy;
      main = collider({
        shape: 'cyl', r, hy, x: p.x, y, z: p.z, zone: zi, kind: 'pendulum', dynamic: true, rest: true,
        ax: p.x, ay: y, az: p.z, ox: p.x, oy: top + len, oz: p.z, len, wnx: -dir.z, wnz: dir.x,
        amp: GYM.PENDULUM.DEG * Math.PI / 180, period: rr(GYM.PENDULUM.PERIOD[0], GYM.PENDULUM.PERIOD[1]), phase: rnd() * TAU,
        hang: 0,
      });
      parts.push(main); cursor = cursorOf(main);
      break;
    }
    case 'checkpoint': main = cylP(2.4, 0.35, { kind: 'checkpoint', pattern: PAT.CHECK }); break;
    default: throw new Error('unknown gym platform ' + type);
  }
  for (const c of parts) if (!c.type) c.type = type;
  return { parts, cursor, main };
}

export function generateGym(opts = {}) {
  const t0 = Date.now();
  const rnd = mulberry32(GYM.SEED);
  const rr = (a, b) => a + (b - a) * rnd();
  const cols = [], checkpoints = [], path = [], fields = [], vents = [], fans = [];
  const add = (c) => {
    c.id = cols.length; c.bnd = boundOf(c);
    // big machines, walls and the dumbbell: a rectangle, not a circle round it
    if (c.noGrab && c.shape === 'box' && !c.yaw) c.bnd.rect = [c.hx, c.hz];
    cols.push(c); return c;
  };
  const struct = (o) => add(collider({ kind: 'wall', noGrab: true, render: false, pattern: PAT.NONE, ...o }));

  // ------------------------------------------------------------ the gym itself
  // the ground (the first hall's floor and the street round the gym)
  struct({ shape: 'box', hx: 400, hy: 0.5, hz: 400, x: 0, y: -0.5, z: 0, kind: 'ground', type: 'ground' });
  // the walls up to the roof, the parapet round the roof
  const W = GYM.WALL, TOPW = ROOF_Y + GYM.PARAPET;
  struct({ shape: 'box', hx: H + W, hy: TOPW / 2, hz: W / 2, x: 0, y: TOPW / 2, z: -H - W / 2, type: 'wall' });
  struct({ shape: 'box', hx: H + W, hy: TOPW / 2, hz: W / 2, x: 0, y: TOPW / 2, z: H + W / 2, type: 'wall' });
  struct({ shape: 'box', hx: W / 2, hy: TOPW / 2, hz: H, x: -H - W / 2, y: TOPW / 2, z: 0, type: 'wall' });
  struct({ shape: 'box', hx: W / 2, hy: TOPW / 2, hz: H, x: H + W / 2, y: TOPW / 2, z: 0, type: 'wall' });
  // the machines by the walls
  const { items, windows, pictures } = furnish();
  for (const it of items) {
    if (!it.solid) continue;
    it.col = add(collider({
      shape: it.shape, hx: it.hx || it.r, hy: it.hy, hz: it.hz || it.r, r: it.r || 1, x: it.x, y: it.y, z: it.z,
      zone: it.zone, kind: it.kind || 'furn', type: 'furn', noGrab: true, render: false, pattern: PAT.NONE,
    }));
  }
  // the golden dumbbell on the roof: its lower plates, the handle (to its full
  // height for now), and the room its upper plates will take (the route keeps
  // clear of them; they are put on once the route has reached the top)
  const bellBase = ROOF_Y + B.PLATES * B.PLATE_T;
  for (let i = 0; i < B.PLATES; i++) {
    const r = B.R - i * 0.6;
    add(collider({ shape: 'cyl', r, hy: B.PLATE_T / 2, x: 0, y: ROOF_Y + B.PLATE_T * (i + 0.5), z: 0, zone: 4, kind: 'bell', type: 'bellPlate', noGrab: true, render: false, pattern: PAT.NONE }));
  }
  const handle = add(collider({ shape: 'cyl', r: B.HANDLE_R, hy: (GYM.SUMMIT + 10 - bellBase) / 2, x: 0, y: (GYM.SUMMIT + 10 + bellBase) / 2, z: 0, kind: 'mast', type: 'handle', noGrab: true, render: false, zone: 4 }));
  const keep = add(collider({ shape: 'cyl', r: B.R + 0.6, hy: 22, x: 0, y: GYM.SUMMIT - 4, z: 0, kind: 'keep', type: 'keep', noGrab: true, render: false, zone: 4, solid: false }));

  // ------------------------------------------------------------ fitting a platform in
  const SKIP = new Set(['ground', 'wall', 'slab']);
  // the hall's own limits: inside the walls, under the ceiling; on the roof inside the parapet
  const fits = (b, zi, o = {}) => {
    if (Math.abs(b.x) + b.r > H - 1.5 || Math.abs(b.z) + b.r > H - 1.5) return false;
    if (zi <= 3 && !o.through && b.y1 > slabBot(zi) - 0.3) return false;
    if (zi === 4 && b.y0 < ROOF_Y - 0.01) return false;
    return true;
  };
  // the cord each pivot hangs on, up to the ceiling: nothing may be put across it
  const cords = [];
  const cordOf = (c) => ({ x: c.ox, z: c.oz, r: c.zone === 4 ? 1.4 : 0.35, y0: c.oy - 0.3, y1: c.zone < 4 ? GYM.ZONES[c.zone + 1].y0 - GYM.SLAB : c.oy + 0.5 });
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
  const conflicts = (parts, zi, exclude) => parts.some((p) => { const b = boundOf(p); return !fits(b, zi) || clash(b, exclude) || (p.kind === 'pendulum' && (b.y0 < Z[zi] + 0.3 || clash(cordOf(p), exclude))); });

  // ------------------------------------------------------------ the start: a flag on the floor of the first hall
  const start = add(collider({
    shape: 'cyl', r: 3.2, hy: 0.3, x: GYM.LOOP.S, y: 0.3, z: 0, kind: 'checkpoint', type: 'checkpoint', cp: 0, zone: 0, pattern: PAT.CHECK,
  }));
  checkpoints.push({ id: start.id, x: start.x, y: start.y + start.hy, z: start.z, zone: 0, nx: 0, nz: 0 });
  path.push({ ids: [start.id], type: 'checkpoint' });
  let cur = cursorOf(start), curIds = new Set([start.id]), prevIds = new Set();
  const ctx = { blinkCount: 0, tutorial: false, afterBounce: false, afterSlow: false };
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
    prevIds = curIds;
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
    // (hemmed in by the swing of the step before last: out of its reach the way it came)
    const both = new Set([...curIds, ...prevIds]);
    for (let attempt = 0; attempt < 30; attempt++) {
      const t = type === 'checkpoint' ? type : PLAIN[zi][attempt % PLAIN[zi].length];
      const dir = chooseDir(cur, zi, attempt, rnd, ctx.aim);
      const cand = build(t, cur, dir, zi, rnd, ctx);
      if (!conflicts(cand.parts, zi, both) && swingOK(cand.parts, both)) return { ...cand, type: t };
    }
    for (let attempt = 0; attempt < 30; attempt++) {
      const t = type === 'checkpoint' ? type : PLAIN[zi][attempt % PLAIN[zi].length];
      const dir = chooseDir(cur, zi, attempt, rnd, ctx.aim);
      const cand = build(t, cur, dir, zi, rnd, ctx);
      if (!conflicts(cand.parts, zi, both) && calmOK(cand.parts, both)) return { ...cand, type: t };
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
    throw new Error(`gym generation got stuck in hall ${zi + 1} at y=${cur.top.toFixed(1)}`);
  };

  // the air from a vent: up through the ceiling into the next hall (the last one onto the roof)
  const draft = (zi) => {
    const R = GYM.DRAFT.R, fr = R + 0.1, lr = 2.4, hole = fr + 0.45;
    for (let attempt = 0; attempt < 40; attempt++) {
      const dir = chooseDir(cur, zi, attempt, rnd);
      const e0 = extentAlong(cur, dir.x, dir.z), gap = rr(0.9, 1.4);
      const ex = cur.x + dir.x * (e0 + gap + R), ez = cur.z + dir.z * (e0 + gap + R);
      const eTop = cur.top + rr(-0.2, 0.3);
      // land beside the column along the nearest axis (the hole in the floor is square)
      let ax, az;
      if (Math.abs(dir.x) > Math.abs(dir.z)) { ax = Math.sign(dir.x); az = 0; } else { ax = 0; az = Math.sign(dir.z); }
      const landTop = Z[zi + 1] + 0.7;
      if (eTop + 3.4 > slabBot(zi)) continue;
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
      vents.push({ x: ex, z: ez, half: hole, zone: zi + 1, y: Z[zi + 1], roof: zi === 3 });
      // the floor of the next hall (or the roof), with the hole for the vent
      const y0 = slabBot(zi), y1 = Z[zi + 1], hs = hole;
      const slab = (x0, x1, z0, z1) => {
        if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
        struct({ shape: 'box', hx: (x1 - x0) / 2, hy: (y1 - y0) / 2, hz: (z1 - z0) / 2, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, kind: 'slab', type: 'slab', zone: zi + 1 });
      };
      slab(-H, ex - hs, -H, H);
      slab(ex + hs, H, -H, H);
      slab(ex - hs, ex + hs, -H, ez - hs);
      slab(ex - hs, ex + hs, ez + hs, H);
      return;
    }
    throw new Error(`gym generation: no way up out of hall ${zi + 1} at y=${cur.top.toFixed(1)}`);
  };

  // the flags: about every CP_EVERY m inside each hall (the first is at the vent you came in by)
  const ends = Z.map((y0, zi) => (zi < 4 ? slabBot(zi) - 4.4 : GYM.SUMMIT - 1.1));
  const cpYs = Z.map((y0, zi) => {
    const y1 = zi < 4 ? Z[zi + 1] : GYM.SUMMIT, n = Math.max(1, Math.round((y1 - y0) / GYM.CP_EVERY));
    return Array.from({ length: n - 1 }, (_, k) => y0 + ((k + 1) * (y1 - y0)) / n).filter((y) => y < ends[zi] - 5);
  });

  // ------------------------------------------------------------ hall by hall
  let count = 0;
  for (let zi = 0; zi < 5; zi++) {
    const room = GYM.ROOMS[zi], ys = cpYs[zi];
    let cpNext = 0;
    while (cur.top < ends[zi]) {
      ctx.tutorial = cur.top < 6;
      let type;
      const nearEnd = cur.top > ends[zi] - 8;
      if (cpNext < ys.length && cur.top >= ys[cpNext] - 0.01) type = 'checkpoint';
      else if (ctx.tutorial) type = 'bench';
      else if (prevSpecial || ctx.afterBounce || nearEnd) type = PLAIN[zi][Math.floor(rnd() * PLAIN[zi].length)];
      else type = pickWeighted(room.types, rnd);
      const res = place(type, zi);
      const kind = KIND_OF[res.type] || 'static';
      if (res.type === 'checkpoint') while (cpNext < ys.length && ys[cpNext] <= cur.top + 0.8) cpNext++;
      const mover = res.type === 'rower';
      commit(res.parts, res.type, res.cursor, mover ? { entry: res.main } : {});
      // (after commit: the flag needs the platform's id)
      if (res.type === 'checkpoint') markCp(res.main);
      ctx.afterBounce = kind === 'bounce';
      ctx.afterSlow = !!res.main.sticky || !!res.main.belt;
      prevSpecial = SPECIAL.has(kind) || !!res.main.belt;
      if (++count > 3000) throw new Error('gym too long');
    }
    if (zi < 4) { draft(zi); prevSpecial = false; ctx.afterBounce = false; ctx.afterSlow = false; }
  }

  // ------------------------------------------------------------ the top: the upper plates of the dumbbell
  // (a few last steps straight towards the handle, till the plates are one jump away)
  const reach = () => {
    const d = Math.hypot(cur.x, cur.z);
    return { d, ext: extentAlong(cur, -cur.x / (d || 1), -cur.z / (d || 1)) };
  };
  ctx.aim = { x: 0, z: 0 };
  for (let n = 0; n < 8 && reach().d - reach().ext - B.R > 1.5; n++) {
    const res = place(PLAIN[4][n % PLAIN[4].length], 4);
    commit(res.parts, res.type, res.cursor);
  }
  ctx.aim = null;
  const gTop = cur.top + 0.5;
  // (the room kept for the plates goes; the plates take it)
  keep.solid = false; keep.kind = 'none';
  const goal = add(collider({
    shape: 'cyl', r: B.R, hy: B.TOP_T / 2, x: 0, y: gTop - B.TOP_T / 2, z: 0, zone: 4, kind: 'goal', type: 'goal', color: KIND_COLORS.goal, pattern: PAT.GOAL,
  }));
  // the handle ends under them
  handle.hy = (goal.y - goal.hy - bellBase) / 2; handle.y = bellBase + handle.hy; handle.baseY = handle.y; handle.py = handle.y;
  handle.bnd = boundOf(handle);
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
  // (the cardio hall and the fight hall: big fans hanging beside the way)
  const F = GYM.FAN;
  for (let i = 4; i + 1 < path.length; i += F.EVERY) {
    const a = cols[path[i].ids[0]];
    if ((a.zone !== 1 && a.zone !== 3) || !GYM_STATIC.has(path[i].type) || !GYM_STATIC.has(path[i + 1].type)) continue;
    const b = cols[path[i + 1].ids[0]];
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, top = Math.max(a.y + a.hy, b.y + b.hy);
    const dl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    for (const sg of [1, -1]) {
      // the fan hangs to one side and blows across the gap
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

  // ------------------------------------------------------------ the solid parts of the machines
  // (added once the route is laid: they are inside the room each machine was
  // given, so nothing else is moved by them)
  const solid = (o) => add(collider({ kind: 'furn', type: 'solid', noGrab: true, noStand: true, render: false, pattern: PAT.NONE, ...o }));
  for (const c of cols.slice()) {
    if (c.pulley) {
      // the two guides of a Smith machine or a cable machine (and the cable
      // beside each): from the feet on the floor below to the bar across the top
      const y0 = c.ay - c.hy - 0.6, y1 = c.pulley + 0.5, sx = Math.cos(c.yaw), sz = -Math.sin(c.yaw);
      for (const s of [-1, 1]) {
        const off = c.hx + GUIDE_GAP;
        solid({ shape: 'box', hx: GUIDE_GAP, hy: (y1 - y0) / 2, hz: 0.3, x: c.ax + sx * off * s, y: (y0 + y1) / 2, z: c.az + sz * off * s, yaw: c.yaw, zone: c.zone, type: 'guide' });
      }
    }
    if (c.kind === 'pendulum') {
      // its chains, from the rim up past the head of whoever stands on it: they
      // swing with it (a pendulum of their own, hung the same way)
      const hy = 0.9, L = c.len;
      // turned so that no chain is in the way of a jump to or from a neighbour
      const dirs = [];
      for (const o of cols) {
        if (o === c || !o.solid || o.noStand || o.type === 'chain' || o.type === 'guide') continue;
        const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz);
        if (d < 1e-3 || d > 7 || Math.abs((o.y + o.hy) - (c.y + c.hy)) > 3) continue;
        dirs.push([dx / d, dz / d]);
      }
      let bestA = Math.PI / 4, bestS = -Infinity;
      for (let i = 0; i < 18; i++) {
        const a = Math.PI / 4 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 36);
        c.hangA = a;
        let m = Infinity;
        for (const [px, pz] of hangPoints(c)) for (const [ux, uz] of dirs) if (px * ux + pz * uz > 0) m = Math.min(m, Math.abs(px * uz - pz * ux));
        const sc = Math.min(m, 2) - i * 0.004;
        if (sc > bestS) { bestS = sc; bestA = a; }
      }
      c.hangA = bestA;
      for (const [px, pz] of hangPoints(c)) {
        const k = 1 - hy / L, fx = px * k, fz = pz * k;
        solid({
          shape: 'cyl', r: 0.14, hy, x: c.ax + fx, y: c.ay + c.hy + hy, z: c.az + fz, zone: c.zone, type: 'chain',
          kind: 'pendulum', dynamic: true, rest: true, ax: c.ax + fx, ay: c.ay + c.hy + hy, az: c.az + fz,
          ox: c.ox + fx, oy: c.oy + 2 * hy, oz: c.oz + fz, len: L, wnx: c.wnx, wnz: c.wnz, amp: c.amp, period: c.period, phase: c.phase,
        });
      }
    }
  }

  const dynamic = cols.filter((c) => c.dynamic);
  const problems = [];
  if (opts.check) {
    for (const st of path) for (const id of st.ids) {
      const c = cols[id];
      if (c.zone > 4 || c.zone < 0) problems.push(`#${id} ${c.type}: no hall`);
    }
    checkpoints.forEach((k, i) => { const c = cols[k.id]; if (!c || c.cp !== i) problems.push(`flag ${i}: on #${k.id}, not its platform`); });
  }
  return {
    colliders: cols, dynamic, checkpoints, path, goal, summitY: goal.y + goal.hy,
    fields, fans, vents, furniture: items, windows, pictures,
    zones: GYM.ZONES, staticTypes: GYM_STATIC, problems, genMs: Date.now() - t0,
  };
}
