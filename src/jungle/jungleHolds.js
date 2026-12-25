// THE JUNGLE: things the hero holds on to.
//   a liana: jump at it and the hands catch it; it swings you forward (the
//     stick along the swing pumps it higher, against it brakes); jump to let go
//     and fly on with the swing's speed;
//   a zip line: walk or jump into its handle and ride the cable down; at its
//     end you are put down on the deck under it (or jump off before).
// The physics calls step() instead of its own while the hero holds on, and
// grab() after every step in the air (physics.js: setHolds).
import { PHYS } from '../config.js';
import { JUNGLE } from './jungleConfig.js';

const SW = JUNGLE.SWING, ZP = JUNGLE.ZIP;
const D2R = Math.PI / 180;
const COS_MIN = Math.cos(SW.MIN_DEG * D2R), COS_MAX = Math.cos(SW.MAX_DEG * D2R);

// where a zip line's cable is at t (0..1 along it), its slope per metre
export function cableY(z, t) { return z.ay + (z.by - z.ay) * t - z.sag * 4 * t * (1 - t); }
export function cableSlope(z, t) { return ((z.by - z.ay) - z.sag * 4 * (1 - 2 * t)) / z.L; }

export class Holds {
  // ropes: { id, x, y (where it hangs from), z, L, ux, uz }
  // zips:  { id, ax, ay, az, bx, by, bz, sag } (ux, uz, L are filled in)
  constructor(ropes = [], zips = []) {
    this.ropes = ropes;
    this.zips = zips;
    for (const z of zips) {
      const dx = z.bx - z.ax, dz = z.bz - z.az;
      z.L = Math.hypot(dx, dz); z.ux = dx / z.L; z.uz = dz / z.L;
    }
    this.off = false;
  }

  // ------------------------------------------------------------ catching
  grab(p) {
    if (this.off) return false;
    if (p.holdCool > 0) p.holdCool -= PHYS.DT;
    if (p.grounded) p.footY = p.y;
    if (p.grounded && !(p.holdCool > 0)) p.lastHold = null;       // (on firm ground again: every hold is as good as new)
    const hand = p.y + SW.HAND;
    if (!p.grounded) {
      for (let i = 0; i < this.ropes.length; i++) {
        const r = this.ropes[i];
        if (p.holdCool > 0 && p.lastHold === r) continue;
        const dx = p.x - r.x, dz = p.z - r.z;
        // (wide: a rope the hero reaches out for; not the one he has just let go of)
        const wide = r.wide && p.lastHold !== r, cr = wide ? r.wide : SW.CATCH_R;
        if (dx * dx + dz * dz > cr * cr) continue;
        const ye = r.y - r.L;
        if (hand < ye - (wide ? 0.9 : SW.CATCH_LOW) || hand > ye + (wide ? 3.6 : SW.CATCH_HIGH)) continue;
        this.catchRope(p, r);
        return true;
      }
    }
    for (let i = 0; i < this.zips.length; i++) {
      const z = this.zips[i];
      if (p.holdCool > 0 && p.lastHold === z) continue;
      const dx = p.x - z.ax, dz = p.z - z.az;
      const along = dx * z.ux + dz * z.uz, t = along / z.L;
      // (wide: a handle for whoever comes to the edge of its deck, or jumps about there; not for one still on his way up to it)
      const easy = z.wide && p.lastHold !== z && Math.abs(p.footY - (z.ay - ZP.HANG)) < 0.6 ? z.wide : 0;
      if (along < (easy ? -1.1 : -Math.min(0.6, 0.02 * z.L)) || t > 0.9) continue;   // (a long cable: not from metres behind its start)
      const side = -dx * z.uz + dz * z.ux;
      if (Math.abs(side) > (easy && t < 0.1 ? easy : easy ? 1.4 : ZP.CATCH_R)) continue;
      // the handle: at the start a walk into it takes it, further on a jump at the cable
      const want = cableY(z, Math.max(0, t)) - ZP.HANG;
      if (p.grounded ? (t > 0.08 || Math.abs(p.y - want) > 0.45 || p.vx * z.ux + p.vz * z.uz < (easy ? 0.25 : 0.5)) : (easy ? p.y - want > 1.6 || p.y - want < -0.45 : Math.abs(p.y - want) > 0.6)) continue;
      this.catchZip(p, z, Math.max(0, t), side);
      return true;
    }
    return false;
  }

  catchRope(p, r) {
    const hand = p.y + SW.HAND;
    const R = Math.max(2.4, Math.min(r.L, r.y - hand));
    const dx = p.x - r.x, dz = p.z - r.z;
    const a = dx * r.ux + dz * r.uz, side = -dx * r.uz + dz * r.ux;
    const th = Math.asin(Math.max(-0.8, Math.min(0.8, a / R)));
    // the speed along the swing, then at least the least swing (and no more than the most)
    const vu = p.vx * r.ux + p.vz * r.uz;
    let w = (vu * Math.cos(th) + p.vy * Math.sin(th)) / R;
    const sg = w >= -0.3 ? 1 : -1;
    const e = 1 - Math.cos(th) + (w * w * R) / (2 * SW.G);      // the swing's energy, as 1 - cos(amplitude)
    const lo = 1 - COS_MIN, hi = 1 - COS_MAX;
    const want = Math.max(lo, Math.min(hi, e));
    w = sg * Math.sqrt(Math.max(0, (want - (1 - Math.cos(th))) * 2 * SW.G / R));
    p.hold = { kind: 'swing', o: r, R, th, w, side, sy: p.y, t: 0, in: r.wide ? 0.2 : 0.12 };
    p.grounded = false; p.ground = null; p.gliding = false; p.boost = 0; p.fling = 0; p.jumpHold = false;
    p.airJumps = (p.mods && p.mods.airJumps !== undefined) ? p.mods.airJumps : PHYS.AIR_JUMPS;
    p.events.push({ t: 'catch', r });
  }

  catchZip(p, z, t, side) {
    const vu = p.vx * z.ux + p.vz * z.uz;
    p.hold = { kind: 'zip', o: z, t, v: Math.max(ZP.V0, vu), side, oy: p.y - (cableY(z, t) - ZP.HANG), tt: 0 };
    p.grounded = false; p.ground = null; p.gliding = false; p.boost = 0; p.fling = 0; p.jumpHold = false;
    p.airJumps = (p.mods && p.mods.airJumps !== undefined) ? p.mods.airJumps : PHYS.AIR_JUMPS;
    p.events.push({ t: 'zipOn', z });
  }

  // ------------------------------------------------------------ holding on
  step(p, inp, dt) {
    const h = p.hold;
    if (inp.jumpPressed) p.buffer = PHYS.BUFFER; else p.buffer -= dt;
    inp.jumpPressed = false;
    if (h.kind === 'swing') this.stepSwing(p, h, inp, dt);
    else this.stepZip(p, h, inp, dt);
  }

  stepSwing(p, h, inp, dt) {
    const r = h.o, R = h.R;
    h.t += dt;
    const k = inp.mx * r.ux + inp.mz * r.uz;
    let acc = -(SW.G / R) * Math.sin(h.th) - SW.DAMP * h.w;
    if (k * h.w > 0) acc += SW.PUMP * k;            // with the swing: higher
    else if (k * h.w < 0) acc += SW.PUMP * 0.6 * k;  // against it: lower
    h.w += acc * dt;
    // never more than the most a swing may go
    const e = 1 - Math.cos(h.th) + (h.w * h.w * R) / (2 * SW.G), hi = 1 - COS_MAX;
    if (e > hi) {
      const left = hi - (1 - Math.cos(h.th));
      h.w = Math.sign(h.w) * Math.sqrt(Math.max(0, left * 2 * SW.G / R));
    }
    h.th += h.w * dt;
    h.side *= Math.exp(-dt * 9);
    const nx = -r.uz, nz = r.ux;
    const sn = Math.sin(h.th), cs = Math.cos(h.th);
    p.x = r.x + r.ux * R * sn + nx * h.side;
    p.z = r.z + r.uz * R * sn + nz * h.side;
    const y = r.y - R * cs - SW.HAND;
    // (the first moment: from where the hands caught it)
    const bl = Math.max(0, 1 - h.t / h.in);
    p.y = y + (h.sy - y) * bl * bl;
    const v = h.w * R;
    p.vx = r.ux * v * cs; p.vz = r.uz * v * cs; p.vy = v * sn;
    p.facing = Math.atan2(r.ux, r.uz);
    p.airPeak = p.y;
    if (p.buffer > 0 && h.t > 0.12) {
      // let go: fly on with the swing, a little more, and up
      p.buffer = 0;
      p.vx *= SW.REL_K; p.vz *= SW.REL_K;
      p.vy = p.vy * SW.REL_K + SW.REL_UP;
      this.letGo(p, r, SW.COOL);
      p.fling = 1.8; p.flingV = Math.hypot(p.vx, p.vz);
      p.events.push({ t: 'swingOff', r });
    }
  }

  stepZip(p, h, inp, dt) {
    const z = h.o;
    h.tt += dt;
    const sl = cableSlope(z, h.t), n = Math.sqrt(1 + sl * sl);
    const down = -sl / n;                            // the sine of the cable's slope (down = +)
    const k = inp.mx * z.ux + inp.mz * z.uz;
    let a = ZP.ACC * Math.max(0.15, Math.min(1, down * 2)) + 1.2 - ZP.DRAG * h.v * h.v;
    if (k < -0.3) a -= 5 * -k;                       // pulling back brakes
    h.v = Math.max(1.5, Math.min(ZP.VMAX, h.v + a * dt));
    const vh = h.v / n;
    h.t += vh * dt / z.L;
    h.side *= Math.exp(-dt * 8);
    h.oy *= Math.exp(-dt * 12);
    const nx = -z.uz, nz = z.ux;
    const t = Math.min(1, h.t);
    p.x = z.ax + z.ux * z.L * t + nx * h.side;
    p.z = z.az + z.uz * z.L * t + nz * h.side;
    p.y = cableY(z, t) - ZP.HANG + h.oy;
    p.vx = z.ux * vh; p.vz = z.uz * vh; p.vy = sl * vh;
    p.facing = Math.atan2(z.ux, z.uz);
    p.airPeak = p.y;
    if (h.t >= 1) {
      // the end: put down on the deck under it, still walking on a little
      p.vx = z.ux * ZP.END_V; p.vz = z.uz * ZP.END_V; p.vy = 0;
      this.letGo(p, z, ZP.COOL);
      p.events.push({ t: 'zipOff', z, end: true });
    } else if (p.buffer > 0 && h.tt > 0.15) {
      p.buffer = 0;
      p.vy = Math.max(0, p.vy) + ZP.REL_UP;
      this.letGo(p, z, ZP.COOL);
      p.fling = 1.6; p.flingV = Math.hypot(p.vx, p.vz);
      p.events.push({ t: 'zipOff', z, end: false });
    }
  }

  letGo(p, o, cool) {
    p.hold = null; p.holdCool = cool; p.lastHold = o;
    p.coyote = 0; p.jumpHold = false;
    p.airPeak = p.y;
  }
}

// a liana's state for the picture: the angle it hangs at (a rope nobody holds
// sways a little in the air)
export function ropeAngle(r, p, T) {
  if (p && p.hold && p.hold.o === r) return { th: p.hold.th, R: p.hold.R, held: true };
  return { th: 0.05 * Math.sin(T * 0.9 + r.id * 1.7), R: r.L, held: false };
}
