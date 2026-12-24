// Character controller: a vertical cylinder (radius RADIUS, height HEIGHT)
// against boxes that may be rotated around Y and against vertical cylinders.
//
// Per fixed step:
//   1. ride the platform we stand on (translation + rotation)
//   2. jump / double jump / jump-cut, acceleration, gravity
//   3. move horizontally, push out of walls
//   4. move vertically, land on tops (swept, so fast falls never tunnel) or bonk heads
//
// Ledges lower than STEP are climbed automatically, which also gives a small
// "ledge assist" when a jump comes up just short.

import { PHYS } from './config.js';

const tmp = { x: 0, z: 0 };

// Where the hero may go. The tower keeps you within a circle; the river map
// sets its own limit (the banks of the river).
let boundsFn = null;
export function setBounds(fn) { boundsFn = fn; }

// Grav beams (the neon city): columns of air that lift the hero up to a
// hover height at their top. { x, z, fr, fy0, fy1 }
let fieldList = [];
export function setFields(list) { fieldList = list || []; }

// Wind (the sky map): a function (p, dt) that may push the hero's speed
// sideways after the stick has been applied. null = no wind.
let windFn = null;
export function setWind(fn) { windFn = fn; }

// Things to hold on to (the jungle's lianas and zip lines): an object with
// grab(p) (called after a step, may catch one) and step(p, inp, dt) (called
// instead of the usual step while p.hold is set). null = none.
let holdsFn = null;
export function setHolds(h) { holdsFn = h; }
// Ground that is no platform (the paths on the way from the sea to the summit):
// a function (x, z) -> its height there, or -Infinity where there is none, and
// the collider the hero then stands on (kind 'land'). null = none.
let landFn = null, landC = null;
export function setLand(fn, c) { landFn = fn || null; landC = c || null; }
const LAND_SNAP = 0.3;    // walking downhill the feet stay on the ground
// let go of a liana: its speed carries on, the stick only nudges it
const FLING_ACC = 9;
export const LIFT = Object.freeze({ V: 7.2, K: 2.4, EASE: 5 });
export function fieldAt(x, y, z) {
  for (let i = 0; i < fieldList.length; i++) {
    const f = fieldList[i], dx = x - f.x, dz = z - f.z;
    if (f.off) continue;                 // (a geyser between its blows)
    if (dx * dx + dz * dz < f.fr * f.fr && y >= f.fy0 - 0.25 && y <= f.fy1 + 0.8) return f;
  }
  return null;
}

// Boosters (the neon city): stepping on one throws the hero along a fixed arc
// to its landing point, whatever the gravity, in c.flight seconds.
function launch(p, c) {
  const m = p.mods || NO_MODS;
  const g = PHYS.GRAVITY * (m.grav || 1), T = c.flight;
  p.vx = (c.tgx - p.x) / T; p.vz = (c.tgz - p.z) / T;
  p.vy = (c.tgy - p.y) / T + 0.5 * g * T;
  p.grounded = false; p.ground = null; p.coyote = 0; p.buffer = 0; p.jumpHold = false;
  p.boost = T + 0.3;
  p.airJumps = m.airJumps;
  p.airPeak = p.y;
  p.events.push({ t: 'boost', c });
}

// Power-up modifiers (PHYS itself is frozen). jump/grav/fall scale the jump
// speed, gravity and terminal fall speed; glide and grab switch on abilities.
export function defaultMods() {
  // run/acc/turn: the hero's own feel (the small animals are a little calmer to steer)
  return { jump: 1, grav: 1, fall: 1, airJumps: PHYS.AIR_JUMPS, glide: false, grab: false, hangY: 1.9, run: 1, acc: 1, turn: 1 };
}
const NO_MODS = Object.freeze(defaultMods());

// Ledge grab tuning
export const GRAB = Object.freeze({
  REACH: 2.05,     // highest ledge above the feet that the hands can catch
  MARGIN: 0.22,    // how far outside the edge the body may be
  HANG_Y: 1.9,     // feet this far below the ledge while hanging
  HANG_T: 0.2,     // pause on the ledge before pulling up
  CLIMB_T: 0.42,   // pull-up duration
  COOL: 0.45,      // no re-grab right after letting go
  GLIDE_V: 2.1,    // fall speed while gliding
  // the people's own grab (mods.grab === 'edge'): only a real touch of the top of the
  // edge counts: the body against the wall, the edge at the hands or the chest,
  // steering at it, and not in a fast fall
  EDGE_MARGIN: 0.08,  // the body touches the wall
  EDGE_LO: 0.7,       // edge at least at the chest...
  EDGE_HI: 1.95,      // ...and no higher than the fingertips
  EDGE_VY: -10,       // falling faster than this: the hands slip
  EDGE_AIM: 0.3,      // stick pointed at the wall (cosine)
});

export function createPlayer(x, y, z, facing = 0) {
  return {
    x, y, z, vx: 0, vy: 0, vz: 0,
    grounded: false, ground: null,
    coyote: 0, buffer: 0, jumpHold: false, airJumps: PHYS.AIR_JUMPS,
    facing, airPeak: y, events: [],
    mods: defaultMods(), hang: null, grabCool: 0, gliding: false, boost: 0, lifting: false,
    grabbed: null,   // the ledge last climbed: one grab per platform until we stand on another
    leapt: false,    // in the air by a jump (a rope, a booster): only then do the hands catch an edge
    hold: null, holdCool: 0, lastHold: null, fling: 0, flingV: 0,
  };
}

export function placePlayer(p, x, y, z, facing) {
  p.x = x; p.y = y; p.z = z; p.vx = p.vy = p.vz = 0;
  p.grounded = false; p.ground = null; p.coyote = 0; p.buffer = 0; p.jumpHold = false;
  p.airJumps = (p.mods || NO_MODS).airJumps; p.airPeak = y;
  p.hang = null; p.grabCool = 0; p.gliding = false; p.grabbed = null; p.boost = 0; p.lifting = false;
  p.hold = null; p.holdCool = 0; p.lastHold = null; p.fling = 0; p.flingV = 0;
  if (facing !== undefined) p.facing = facing;
}

// A floor that goes on past its box: the bow of a boat (c.deck: the corners of
// one more piece of it, bulging outwards, [x, z, ...] in the platform's own
// frame). How far the point (x, z) is from it (0: on it); near: the closest
// point of its edge.
const near = { x: 0, z: 0 };
function deckGap(D, x, z) {
  let best = Infinity, sign = 0, inside = true;
  for (let i = 0, j = D.length - 2; i < D.length; j = i, i += 2) {
    const ex = D[i] - D[j], ez = D[i + 1] - D[j + 1], px = x - D[j], pz = z - D[j + 1];
    const s = Math.sign(ex * pz - ez * px);
    if (s && sign && s !== sign) inside = false;
    if (s) sign = s;
    const t = Math.max(0, Math.min(1, (px * ex + pz * ez) / (ex * ex + ez * ez || 1))), qx = D[j] + ex * t, qz = D[j + 1] + ez * t;
    const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
    if (d2 < best) { best = d2; near.x = qx; near.z = qz; }
  }
  return inside ? -Math.sqrt(best) : Math.sqrt(best);
}

// Does a circle at (x,z) with radius r overlap the collider footprint?
export function footprintHit(c, x, z, r) {
  const dx = x - c.x, dz = z - c.z;
  if (c.shape === 'cyl') {
    const R = c.r + r;
    return dx * dx + dz * dz < R * R;
  }
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
  const ex = Math.abs(lx) - c.hx, ez = Math.abs(lz) - c.hz;
  if (ex <= r && ez <= r && (ex <= 0 || ez <= 0 || ex * ex + ez * ez < r * r)) return true;
  return c.deck ? deckGap(c.deck, lx, lz) < r : false;
}

// Push vector (into out) that moves a circle out of the footprint. Returns false if no overlap.
export function circlePush(c, x, z, r, out) {
  const dx = x - c.x, dz = z - c.z;
  if (c.shape === 'cyl') {
    const R = c.r + r;
    const d2 = dx * dx + dz * dz;
    if (d2 >= R * R) return false;
    const d = Math.sqrt(d2);
    if (d > 1e-6) { out.x = dx / d * (R - d); out.z = dz / d * (R - d); }
    else { out.x = R; out.z = 0; }
    return true;
  }
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
  const qx = Math.max(-c.hx, Math.min(c.hx, lx));
  const qz = Math.max(-c.hz, Math.min(c.hz, lz));
  const ex = lx - qx, ez = lz - qz;
  const d2 = ex * ex + ez * ez;
  let px, pz;
  if (d2 >= r * r) {
    const d = c.deck ? deckGap(c.deck, lx, lz) : r;
    if (d >= r) return false;
    // (out of the bow, the short way)
    const vx = lx - near.x, vz = lz - near.z, l = Math.hypot(vx, vz) || 1, k = (r - d) / (d < 0 ? -l : l);
    px = vx * k; pz = vz * k;
  } else if (d2 > 1e-10) {
    const d = Math.sqrt(d2);
    px = ex / d * (r - d); pz = ez / d * (r - d);
  } else {
    const ox = c.hx - Math.abs(lx) + r, oz = c.hz - Math.abs(lz) + r;
    if (ox < oz) { px = (lx >= 0 ? 1 : -1) * ox; pz = 0; }
    else { px = 0; pz = (lz >= 0 ? 1 : -1) * oz; }
  }
  out.x = cs * px + sn * pz;
  out.z = -sn * px + cs * pz;
  return true;
}

function moveToward(p, tx, tz, maxDelta) {
  const dx = tx - p.vx, dz = tz - p.vz;
  const d = Math.hypot(dx, dz);
  if (d <= maxDelta || d < 1e-9) { p.vx = tx; p.vz = tz; return; }
  p.vx += dx / d * maxDelta; p.vz += dz / d * maxDelta;
}

// A platform's own solid parts (c.att): the posts of its ropes, a rail. They
// ride with it (offsets in its turned frame, heights from its top) and, like
// a pole, you can't stand on them: they only push you aside.
// { x, z, r } a post or { x, z, hx, hz, yaw } a slab; y0..y1 above the top.
const attC = { shape: 'cyl', x: 0, z: 0, r: 0, hx: 0, hz: 0, yaw: 0 };
function pushAway(p, out) {
  p.x += out.x; p.z += out.z;
  const len = Math.hypot(out.x, out.z);
  if (len > 1e-9) {
    const nx = out.x / len, nz = out.z / len;
    const vn = p.vx * nx + p.vz * nz;
    if (vn < 0) { p.vx -= vn * nx; p.vz -= vn * nz; }
  }
}
function resolveAttached(p, c, R, H) {
  const top = c.y + c.hy, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), att = c.att;
  for (let k = 0; k < att.length; k++) {
    const a = att[k];
    if (p.y >= top + a.y1 || p.y + H <= top + a.y0) continue;
    attC.x = c.x + cs * a.x + sn * a.z; attC.z = c.z - sn * a.x + cs * a.z;
    if (a.r) { attC.shape = 'cyl'; attC.r = a.r; } else { attC.shape = 'box'; attC.hx = a.hx; attC.hz = a.hz; attC.yaw = c.yaw + (a.yaw || 0); }
    if (circlePush(attC, p.x, p.z, R, tmp)) pushAway(p, tmp);
  }
}

function resolveHorizontal(p, cols) {
  const R = PHYS.RADIUS, H = PHYS.HEIGHT;
  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (!c.solid) continue;
      if (c.att) {
        const dx = p.x - c.x, dz = p.z - c.z, br = c.br + R;
        if (dx * dx + dz * dz <= br * br) resolveAttached(p, c, R, H);
      }
      const top = c.y + c.hy, bot = c.y - c.hy;
      if (p.y >= top - (c.noStand ? 0 : c.stepUp || PHYS.STEP)) continue;   // walkable / climbable from here (stepUp: a stair or a bridge; a pole is no step)
      if (p.y + H <= bot) continue;           // we are completely below it
      const dx = p.x - c.x, dz = p.z - c.z, br = c.br + R;
      if (dx * dx + dz * dz > br * br) continue;
      if (circlePush(c, p.x, p.z, R, tmp)) pushAway(p, tmp);
    }
  }
}

function resolveVertical(p, cols, prevY) {
  const SR = PHYS.RADIUS * PHYS.SUPPORT, H = PHYS.HEIGHT;
  let land = null, landTop = -Infinity;
  let bonk = null, bonkBot = Infinity;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (!c.solid) continue;
    const top = c.y + c.hy, bot = c.y - c.hy;
    if (p.vy <= 0) {
      if (!c.noStand && prevY >= top - (c.stepUp || PHYS.STEP) && p.y <= top && top > landTop) {
        const dx = p.x - c.x, dz = p.z - c.z, br = c.br + SR;
        if (dx * dx + dz * dz <= br * br && footprintHit(c, p.x, p.z, SR)) { land = c; landTop = top; }
      }
    } else if (prevY + H <= bot + 1e-4 && p.y + H > bot && bot < bonkBot) {
      const dx = p.x - c.x, dz = p.z - c.z, br = c.br + SR;
      if (dx * dx + dz * dz <= br * br && footprintHit(c, p.x, p.z, SR)) { bonk = c; bonkBot = bot; }
    }
  }
  if (landFn && p.vy <= 0) {
    const h = landFn(p.x, p.z);
    if (h > landTop && prevY >= h - PHYS.STEP && p.y <= h + (p.grounded && p.ground === landC ? LAND_SNAP : 0)) { land = landC; landTop = h; landC.y = h; }
  }
  const wasGrounded = p.grounded;
  if (land) {
    const impact = -p.vy;
    p.y = landTop;
    p.vy = 0;
    p.grounded = true;
    p.ground = land;
    p.airJumps = (p.mods || NO_MODS).airJumps;
    if (p.grabbed && land !== p.grabbed) p.grabbed = null;   // a new platform: the grab is ready again
    if (!wasGrounded) {
      p.events.push({ t: 'land', c: land, impact, drop: p.airPeak - landTop });
      p.airPeak = landTop;
    }
    if (p.fling > 0) {
      // down from a liana: the landing takes most of the speed
      const sp = Math.hypot(p.vx, p.vz), lim = PHYS.RUN;
      if (sp > lim) { p.vx *= lim / sp; p.vz *= lim / sp; }
      p.fling = 0;
    }
    if (p.boost > 0 && land.kind !== 'boost') {
      // the end of a booster's arc: the hero sticks the landing
      const sp = Math.hypot(p.vx, p.vz), lim = 2.5;
      if (sp > lim) { p.vx *= lim / sp; p.vz *= lim / sp; }
      p.boost = 0;
    }
    if (land.kind === 'boost') {
      launch(p, land);
    } else if (land.kind === 'bounce') {
      p.vy = land.bounceV || PHYS.BOUNCE_V;
      p.grounded = false;
      p.ground = null;
      p.coyote = 0;
      p.jumpHold = false;
      p.events.push({ t: 'bounce', c: land });
    } else if (land.kind === 'crumble' || land.kind === 'goal' || land.kind === 'checkpoint' || land.kind === 'sink') {
      p.events.push({ t: 'stand', c: land });
    }
  } else {
    p.grounded = false;
    p.ground = null;
    if (bonk) { p.y = bonk.y - bonk.hy - H; p.vy = 0; }
  }
}

/**
 * Advance the player by one fixed step.
 * inp: { mx, mz } world-space move vector (length <= 1), jumpPressed (edge), jumpHeld
 */
export function stepPlayer(p, inp, cols, dt) {
  p.events.length = 0;
  const m = p.mods || NO_MODS;
  if (p.hang) { stepHang(p, inp, dt); return; }
  if (p.hold && holdsFn) { holdsFn.step(p, inp, dt); return; }
  if (p.grabCool > 0) p.grabCool -= dt;
  if (p.fling > 0 || p.boost > 0) p.leapt = true;

  // 1. ride moving / rotating platforms
  const g = p.ground;
  if (p.grounded && g && g.dynamic && g.solid) {
    const dyaw = g.yaw - g.pyaw;
    if (dyaw !== 0) {
      const rx = p.x - g.px, rz = p.z - g.pz;
      const cs = Math.cos(dyaw), sn = Math.sin(dyaw);
      p.x = g.px + cs * rx + sn * rz;
      p.z = g.pz - sn * rx + cs * rz;
      p.facing += dyaw;
    }
    p.x += g.x - g.px; p.y += g.y - g.py; p.z += g.z - g.pz;
  }
  // a treadmill (the Titan's gym): its belt carries you back
  if (p.grounded && g && g.belt) { p.x += g.belt[0] * dt; p.z += g.belt[1] * dt; }

  // 2. timers, jumping
  if (p.grounded) p.coyote = PHYS.COYOTE; else p.coyote -= dt;
  if (inp.jumpPressed) p.buffer = PHYS.BUFFER; else p.buffer -= dt;
  inp.jumpPressed = false;

  const mag = Math.hypot(inp.mx, inp.mz);
  // wet rocks, wet steel, ice: the feet find little grip (slip: true = 0.38, or a number)
  const gs = p.grounded && p.ground ? p.ground.slip : 0;
  const slip = gs === true ? 0.38 : gs > 0 ? gs : 1;
  const acc = p.grounded
    ? (mag > 0.01 ? PHYS.ACC_GROUND : PHYS.DEC_GROUND) * slip
    : mag < 0.01 ? PHYS.DEC_AIR
      // pulling against the motion brakes hard; once stopped, normal air control takes over
      : inp.mx * p.vx + inp.mz * p.vz < 0 ? PHYS.AIR_BRAKE : PHYS.ACC_AIR;
  // honey and slime (the giant's house): you walk slowly on them
  const run = PHYS.RUN * (m.run || 1) * (p.grounded && p.ground && p.ground.sticky ? p.ground.sticky : 1);
  if (p.boost > 0) {
    // flying off a booster: the arc is fixed, the stick can only nudge it
    p.boost -= dt;
    if (p.grounded) p.boost = 0;
  } else if (p.fling > 0 && !p.grounded) {
    // flying off a liana: its speed carries on; the stick steers a little
    p.fling -= dt;
    p.vx += inp.mx * FLING_ACC * dt; p.vz += inp.mz * FLING_ACC * dt;
    const cap = Math.max(run * PHYS.AIR_RUN, p.flingV), sp = Math.hypot(p.vx, p.vz);
    if (sp > cap) { p.vx *= cap / sp; p.vz *= cap / sp; }
  } else {
    p.fling = 0;
    // in the air the stick holds a little less than a full run: shorter, easier to judge jumps
    const k = p.grounded ? run : run * PHYS.AIR_RUN;
    moveToward(p, inp.mx * k, inp.mz * k, acc * (m.acc || 1) * dt);
  }

  if (p.buffer > 0) {
    if (p.coyote > 0) {
      p.vy = PHYS.JUMP_V * m.jump;
      p.grounded = false; p.ground = null; p.coyote = 0; p.buffer = 0; p.jumpHold = true;
      p.airPeak = Math.max(p.airPeak, p.y);
      p.leapt = true;
      p.events.push({ t: 'jump' });
    } else if (p.airJumps > 0) {
      // Double jump: resets vertical speed and lets you redirect instantly.
      p.airJumps--;
      p.boost = 0; p.fling = 0;
      p.vy = PHYS.AIR_JUMP_V * m.jump;
      p.buffer = 0; p.jumpHold = true;
      if (mag > 0.01) {
        const sp = Math.max(Math.hypot(p.vx, p.vz), run * mag * 0.85);
        p.vx = inp.mx / mag * sp; p.vz = inp.mz / mag * sp;
      }
      p.leapt = true;
      p.events.push({ t: 'jump2' });
    }
  }
  if (p.jumpHold && !inp.jumpHeld) {
    if (p.vy > PHYS.JUMP_CUT_V * m.jump) p.vy = PHYS.JUMP_CUT_V * m.jump;
    p.jumpHold = false;
  }
  if (p.vy <= 0) p.jumpHold = false;

  // a grav beam carries the hero up to its hover height instead of gravity
  const fld = fieldList.length ? fieldAt(p.x, p.y, p.z) : null;
  p.lifting = !!fld;
  if (fld) {
    const want = Math.max(-1.6, Math.min(LIFT.V, (fld.fy1 - p.y) * LIFT.K));
    p.vy += (want - p.vy) * Math.min(1, dt * LIFT.EASE);
    p.airJumps = m.airJumps; p.boost = 0;
    if (p.vy > 0.2) { p.grounded = false; p.ground = null; p.coyote = 0; }
  } else {
    p.vy -= PHYS.GRAVITY * m.grav * (p.vy < 0 && !(p.boost > 0) ? PHYS.FALL_G : 1) * dt;
    if (p.vy < -PHYS.MAX_FALL * m.fall) p.vy = -PHYS.MAX_FALL * m.fall;
  }

  // glide: holding jump while falling turns the fall into a slow drift
  p.gliding = m.glide && !p.grounded && inp.jumpHeld && p.vy < 0 && !(p.boost > 0) && !fld;
  if (p.gliding && p.vy < -GRAB.GLIDE_V) p.vy = Math.min(-GRAB.GLIDE_V, p.vy + 70 * dt);

  // wind and gusts push the hero along
  if (windFn) windFn(p, dt);

  // 3. horizontal
  p.x += p.vx * dt; p.z += p.vz * dt;
  resolveHorizontal(p, cols);

  // soft world boundary
  if (boundsFn) boundsFn(p);
  else {
    const rr = Math.hypot(p.x, p.z);
    if (rr > PHYS.WORLD_R) { p.x *= PHYS.WORLD_R / rr; p.z *= PHYS.WORLD_R / rr; }
  }

  // 4. vertical
  const prevY = p.y;
  p.y += p.vy * dt;
  resolveVertical(p, cols, prevY);

  if (!p.grounded && p.y > p.airPeak) p.airPeak = p.y;
  if (p.grounded) p.airPeak = p.y;
  // (a glide is no fall: a drop counts from where the glide ended)
  if (p.gliding && !p.grounded) p.airPeak = p.y;
  if (p.grounded) p.leapt = false;
  else if (p.vy > 1.5) p.leapt = true;   // (thrown up: a spring, a blast, a geyser, a friend's rope)

  if (m.grab && !p.grounded && p.vy <= 0.5 && p.grabCool <= 0) tryGrab(p, inp, cols);
  if (holdsFn && !p.hang && holdsFn.grab(p)) return;

  // face the direction of travel
  const sp2 = p.vx * p.vx + p.vz * p.vz;
  if (sp2 > 0.25) {
    const target = Math.atan2(p.vx, p.vz);
    let d = target - p.facing;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    p.facing += d * Math.min(1, dt * 14 * (m.turn || 1));
  }
}

// ---- ledge grab -------------------------------------------------------------
// Collider-local <-> world helpers (same rotation convention as footprintHit).
function toLocal(c, x, z, out) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), dx = x - c.x, dz = z - c.z;
  out.x = cs * dx - sn * dz; out.z = sn * dx + cs * dz; return out;
}
function toWorld(c, lx, lz, out) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  out.x = c.x + cs * lx + sn * lz; out.z = c.z - sn * lx + cs * lz; return out;
}
function dirToLocal(c, x, z, out) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  out.x = cs * x - sn * z; out.z = sn * x + cs * z; return out;
}
function dirToWorld(c, x, z, out) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  out.x = cs * x + sn * z; out.z = -sn * x + cs * z; return out;
}
const gA = { x: 0, z: 0 }, gB = { x: 0, z: 0 };

// Is there room to stand on top of c at (x, z)?
function headroom(cols, c, x, z, top) {
  for (let i = 0; i < cols.length; i++) {
    const o = cols[i];
    if (o === c || !o.solid) continue;
    const bot = o.y - o.hy, otop = o.y + o.hy;
    if (otop <= top + 0.05 || bot >= top + PHYS.HEIGHT) continue;
    const dx = x - o.x, dz = z - o.z, br = o.br + PHYS.RADIUS;
    if (dx * dx + dz * dz > br * br) continue;
    if (footprintHit(o, x, z, PHYS.RADIUS * 0.9)) return false;
  }
  return true;
}

function tryGrab(p, inp, cols) {
  // (walking off a platform catches nothing: the next step is reached by a jump)
  if (!p.leapt) return false;
  const edge = p.mods && p.mods.grab === 'edge';
  if (edge && p.vy < GRAB.EDGE_VY) return false;
  const im = Math.hypot(inp.mx, inp.mz);
  if (edge && im < 0.3) return false;                  // a person reaches only for the edge they head to
  const R = PHYS.RADIUS, RM = R + (edge ? GRAB.EDGE_MARGIN : GRAB.MARGIN);
  const lo = edge ? GRAB.EDGE_LO : 0.05, hi = edge ? GRAB.EDGE_HI : GRAB.REACH;
  let best = null, bestDh = Infinity, bnx = 0, bnz = 0, bqx = 0, bqz = 0;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (!c.solid || c.kind === 'ground' || c.kind === 'spire' || c.kind === 'arm' || c.noGrab || c === p.grabbed) continue;
    const top = c.y + c.hy, dh = top - p.y;
    if (dh < lo || dh > hi || dh >= bestDh) continue;
    const dx = p.x - c.x, dz = p.z - c.z, br = c.br + RM;
    if (dx * dx + dz * dz > br * br) continue;
    if (!circlePush(c, p.x, p.z, RM, tmp)) continue;
    const len = Math.hypot(tmp.x, tmp.z);
    if (len < 1e-6) continue;
    const nx = tmp.x / len, nz = tmp.z / len;          // points from the ledge to us
    if (im > 0.3 && (inp.mx * -nx + inp.mz * -nz) / im < (edge ? GRAB.EDGE_AIM : -0.2)) continue; // steering away: let go
    // closest point of the edge (circlePush gives the overlap depth, so the
    // distance from us to the shape is RM - len), and a standing spot a little way in
    const gap = RM - len;
    const qx = p.x - nx * gap, qz = p.z - nz * gap;
    best = c; bestDh = dh; bnx = nx; bnz = nz; bqx = qx; bqz = qz;
  }
  if (!best) return false;
  const c = best, top = c.y + c.hy;
  // standing spot: step in from the edge, but stay on the shape
  let tx = bqx - bnx * 0.34, tz = bqz - bnz * 0.34;
  if (!footprintHit(c, tx, tz, 0.001)) { tx = bqx - bnx * 0.08; tz = bqz - bnz * 0.08; }
  if (!footprintHit(c, tx, tz, PHYS.RADIUS * PHYS.SUPPORT * 0.5)) return false;   // nowhere to stand: don't grab
  if (!headroom(cols, c, tx, tz, top)) return false;
  const hx = bqx + bnx * (R * 0.62), hz = bqz + bnz * (R * 0.62);   // chest close to the wall
  toLocal(c, hx, hz, gA); const lhx = gA.x, lhz = gA.z;
  toLocal(c, tx, tz, gA); const ltx = gA.x, ltz = gA.z;
  dirToLocal(c, bnx, bnz, gB);
  const dh = top - p.y, hangY = (p.mods && p.mods.hangY) || GRAB.HANG_Y;
  p.grabbed = c;
  p.hang = {
    c, lhx, lhz, ltx, ltz, lnx: gB.x, lnz: gB.z,
    ledge: top - c.y,            // ledge height relative to the collider centre (rides elevators)
    hangY: Math.min(hangY, Math.max(dh, 1.15)),
    startY: p.y, t: 0, tt: 0, phase: dh < Math.min(1.2, hangY) ? 'climb' : 'hang', k: 0,
    ox: p.x - hx, oz: p.z - hz,   // blend away the small snap onto the edge
  };
  p.vx = p.vy = p.vz = 0;
  p.grounded = false; p.ground = null; p.gliding = false; p.jumpHold = false;
  p.events.push({ t: 'grab', c, dh });
  if (p.hang.phase === 'climb') p.events.push({ t: 'climb', c });
  return true;
}

function releaseHang(p) {
  p.hang = null; p.grabCool = GRAB.COOL; p.vy = Math.min(p.vy, 0);
  p.events.push({ t: 'release' });
}

function stepHang(p, inp, dt) {
  const h = p.hang, c = h.c;
  if (!c.solid) { releaseHang(p); return; }
  if (inp.jumpPressed) { p.buffer = 0; inp.jumpPressed = false; if (h.phase === 'hang') { h.phase = 'climb'; h.t = 0; p.events.push({ t: 'climb', c }); } }
  h.t += dt; h.tt += dt;
  const top = c.y + h.ledge;
  dirToWorld(c, h.lnx, h.lnz, gB);
  const nx = gB.x, nz = gB.z;
  p.facing = Math.atan2(-nx, -nz);
  toWorld(c, h.lhx, h.lhz, gA);
  const blend = Math.max(0, 1 - h.tt / 0.12);
  const hx = gA.x + h.ox * blend, hz = gA.z + h.oz * blend;
  if (h.phase === 'hang') {
    // settle into the hang, then pull up on our own; steering away drops us
    const k = Math.min(1, h.t / 0.12);
    p.x = hx; p.z = hz;
    p.y = (h.startY + (top - h.hangY - h.startY) * k);
    h.k = 0;
    const im = Math.hypot(inp.mx, inp.mz);
    if (h.t > 0.12 && im > 0.5 && (inp.mx * nx + inp.mz * nz) / im > 0.6) { releaseHang(p); return; }
    if (h.t >= GRAB.HANG_T) { h.phase = 'climb'; h.t = 0; h.startY = p.y; p.events.push({ t: 'climb', c }); }
    return;
  }
  // climb: up first, then over the edge
  const u = Math.min(1, h.t / GRAB.CLIMB_T);
  h.k = u;
  const up = u < 0.65 ? u / 0.65 : 1;
  const over = u < 0.45 ? 0 : (u - 0.45) / 0.55;
  const su = up * up * (3 - 2 * up), so = over * over * (3 - 2 * over);
  toWorld(c, h.ltx, h.ltz, gA);
  p.x = hx + (gA.x - hx) * so; p.z = hz + (gA.z - hz) * so;
  p.y = h.startY + (top + 0.06 - h.startY) * su;
  if (u >= 1) {
    p.hang = null; p.grabCool = 0.2;
    p.x = gA.x; p.z = gA.z; p.y = top + 0.02;
    p.vx = p.vz = 0; p.vy = -0.5;
    p.airPeak = top + 0.02; p.coyote = 0;
    p.events.push({ t: 'climbed', c });
  }
}

// Highest walkable surface under (x, z) at or below y (for the blob shadow / landing guide).
export function groundBelow(cols, x, y, z) {
  let best = -Infinity;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (!c.solid || c.noStand) continue;
    const top = c.y + c.hy;
    if (top > y + 0.05 || top <= best) continue;
    const dx = x - c.x, dz = z - c.z;
    if (dx * dx + dz * dz > c.br * c.br) continue;
    if (footprintHit(c, x, z, 0.001)) best = top;
  }
  return best;
}

// Ray against all colliders; returns distance to first hit or maxT.
export function raycast(cols, ox, oy, oz, dx, dy, dz, maxT) {
  let best = maxT;
  const yMin = Math.min(oy, oy + dy * maxT), yMax = Math.max(oy, oy + dy * maxT);
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (!c.solid || c.noStand) continue;   // (a thin pole or a chain does not pull the camera in)
    const top = c.y + c.hy, bot = c.y - c.hy;
    if (bot > yMax || top < yMin) continue;
    let t;
    if (c.shape === 'cyl') t = rayCyl(c, ox, oy, oz, dx, dy, dz, top, bot);
    else t = rayBox(c, ox, oy, oz, dx, dy, dz);
    if (t >= 0 && t < best) best = t;
  }
  return best;
}

function rayBox(c, ox, oy, oz, dx, dy, dz) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  const rx = ox - c.x, rz = oz - c.z;
  const lox = cs * rx - sn * rz, loz = sn * rx + cs * rz, loy = oy - c.y;
  const ldx = cs * dx - sn * dz, ldz = sn * dx + cs * dz, ldy = dy;
  let t0 = -Infinity, t1 = Infinity;
  const o = [lox, loy, loz], d = [ldx, ldy, ldz], h = [c.hx, c.hy, c.hz];
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-9) {
      if (o[k] < -h[k] || o[k] > h[k]) return -1;
    } else {
      let a = (-h[k] - o[k]) / d[k], b = (h[k] - o[k]) / d[k];
      if (a > b) { const s = a; a = b; b = s; }
      if (a > t0) t0 = a;
      if (b < t1) t1 = b;
      if (t0 > t1) return -1;
    }
  }
  if (t1 < 0) return -1;
  return t0 >= 0 ? t0 : -1; // origin inside: ignore
}

function rayCyl(c, ox, oy, oz, dx, dy, dz, top, bot) {
  const rx = ox - c.x, rz = oz - c.z;
  let best = Infinity;
  const a = dx * dx + dz * dz;
  if (a > 1e-12) {
    const b = 2 * (rx * dx + rz * dz);
    const cc = rx * rx + rz * rz - c.r * c.r;
    const disc = b * b - 4 * a * cc;
    if (disc >= 0) {
      const t = (-b - Math.sqrt(disc)) / (2 * a);
      const y = oy + dy * t;
      if (t >= 0 && y >= bot && y <= top) best = t;
    }
  }
  if (Math.abs(dy) > 1e-9) {
    for (const py of [top, bot]) {
      const t = (py - oy) / dy;
      if (t >= 0 && t < best) {
        const x = rx + dx * t, z = rz + dz * t;
        if (x * x + z * z <= c.r * c.r) best = t;
      }
    }
  }
  return best === Infinity ? -1 : best;
}
