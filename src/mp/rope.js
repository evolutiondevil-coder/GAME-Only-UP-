// The "Roped" mode: the team climbs tied together, each player to the next
// (in seat order). Every game moves only its own hero; the rope pulls it
// towards the friends next to it on the rope, where they are now (their
// latest snapshot carried on with its speed).
//
// - Slack up to LEN: no pull.
// - In the air, a stretched rope is a stiff spring: it catches a fall and
//   holds you dangling under a friend who stands above. Hanging there you get
//   your double jump back now and then, to climb up the rope.
// - On your feet the rope drags you towards the friend (to the edge, if they
//   hang over it; standing still you slide only slowly). Hold the stick away
//   from them to brace: you barely slide, and walking away slowly hauls them
//   up. A friend high above lifts you off your feet when the rope is very tight.
// - The rope bends over the edge between one who stands and one who hangs.
// - Further apart than SLIP (a jump across the map): the rope slips, no pull.
// When one of the team falls back to a flag, everyone does (mp.js).
import * as THREE from 'three';
import { groundBelow } from '../physics.js';

export const ROPE = {
  LEN: 5,          // m of slack
  K: 120,          // the spring in the air (m/s² per m stretched)
  DAMP: 18,        // ...and its damping of the speed along the rope
  A_AIR: 170,      // the most it pulls in the air (catches a fall within about a metre: gravity is 51 on the way down)
  DRAG: 2.6,       // on the ground: dragged at this speed per m stretched
  DRAG_MAX: 4.2,
  HANG_DRAG: 0.6,  // ...times this towards a friend who hangs below
  PLANT: 0.2,      // ...or this, standing still (feet planted)
  BRACE: 0.15,     // ...times this while bracing
  LIFT: 1.4,       // stretched this much by a friend above: lifted off your feet
  HAUL_RUN: 0.5,   // the run while hauling a friend who hangs below
  REJUMP: 0.6,     // s: hanging on the rope, a double jump again after this
  SWING: 1.2,      // hanging from an edge: the swing dies down at this rate (1/s)
  SLIP: 16,        // m: further apart than this, no pull
};

/**
 * Where the rope bends over an edge: between a hero who stands and one who
 * hangs below that floor, the first spot on the way from one to the other
 * with no floor under it (null: no edge between them; the rope runs straight).
 * @param {Array} cols the level's colliders
 * @param {object} a one end {x, y, z, grounded} (the feet)
 * @param {object} b the other end
 */
export function ropeEdge(cols, a, b) {
  if (a.grounded === b.grounded) return null;
  if (!a.grounded) { const t = a; a = b; b = t; }      // a stands, b is in the air
  if (b.y > a.y - 0.3) return null;
  const dx = b.x - a.x, dz = b.z - a.z, h = Math.hypot(dx, dz);
  if (h < 0.35) return null;                          // straight under: the rope hangs from a itself
  const ux = dx / h, uz = dz / h;
  // (on past b too: b may have swung in under a thin floor, the rope still over its edge)
  let last = 0;
  for (let s = 0.3; s < h + ROPE.LEN; s += 0.3) {
    const x = a.x + ux * s, z = a.z + uz * s;
    if (groundBelow(cols, x, a.y + 0.3, z) < a.y - 0.6) {
      const m = (last + s) / 2;
      return { x: a.x + ux * m, y: a.y + 0.08, z: a.z + uz * m };
    }
    last = s;
  }
  return null;
}

/**
 * The rope's pull on my hero for one physics step (before the step itself).
 * @param {object} p my player
 * @param {Array} others the friends next to me on the rope, where they are now:
 *   {x, y, z, grounded, top (where the rope is tied on them), pv (the edge it bends over, or null)}
 * @param {object} inp this step's input (mx, mz: the stick in world space)
 * @param {number} dt
 * @param {object} st the rope's state between steps: { held, haul, rejumpT, holdT, tension }
 * @param {number} top my hero's attach height (waist)
 */
export function ropeStep(p, others, inp, dt, st, top = 1) {
  st.haul = false; st.tension = 0;
  st.rejumpT -= dt;
  st.holdT = (st.holdT || 0) - dt;
  for (const o of others) {
    const fy = o.y + (o.top || top);
    // the rope pulls towards the edge it bends over (if any), else straight towards the friend
    const ax = o.pv ? o.pv.x : o.x, ay = o.pv ? o.pv.y : fy, az = o.pv ? o.pv.z : o.z;
    const used = o.pv ? Math.hypot(o.x - ax, fy - ay, o.z - az) : 0;
    const dx = ax - p.x, dy = ay - (p.y + top), dz = az - p.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist + used > ROPE.SLIP || dist < 1e-3) continue;
    const nx = dx / dist, ny = dy / dist, nz = dz / dist;
    const hangs = o.y < p.y - 0.3;     // the friend hangs (or stands) below my floor
    // hanging under a friend who stands (the rope tight or, mid-swing, slack): held, no fall
    // counted; and now and then the double jump comes back, to climb up the rope
    if (!p.grounded && o.grounded && ny > 0.35 && dist + used < ROPE.LEN + 3) {
      st.holdT = 0.4;
      p.airPeak = p.y;
      if (st.rejumpT <= 0 && p.airJumps < 1) { p.airJumps = 1; st.rejumpT = ROPE.REJUMP; }
    }
    const stretch = dist + used - ROPE.LEN;
    if (stretch <= 0) continue;
    st.tension = Math.max(st.tension, stretch);
    if (p.grounded) {
      const hl = Math.hypot(nx, nz);
      // a friend high above, the rope very tight: off your feet
      if (ny > 0.55 && stretch > ROPE.LIFT) {
        p.vy = Math.max(p.vy, Math.min(7, 3 * stretch));
        p.grounded = false; p.ground = null; p.coyote = 0;
        continue;
      }
      const im = Math.hypot(inp.mx, inp.mz);
      // the friend hangs (almost) straight under you: any walk hauls, no drag sideways
      if (hl < 0.2) { if (hangs && im > 0.3) st.haul = true; continue; }
      const hx = nx / hl, hz = nz / hl;
      const brace = im > 0.3 && (inp.mx * hx + inp.mz * hz) / im < -0.3;
      let v = Math.min(ROPE.DRAG_MAX, ROPE.DRAG * stretch) * hl;
      // a friend below: feet planted (no stick) you slide only slowly; walking you are pulled
      if (hangs) v *= im > 0.3 ? ROPE.HANG_DRAG : ROPE.PLANT;
      if (brace) v *= ROPE.BRACE;
      p.x += hx * v * dt; p.z += hz * v * dt;
      if (brace && hangs) st.haul = true;
    } else {
      // the spring, damped along the rope (a rope, not a bungee: little bounce back), and it never pushes
      const away = -(p.vx * nx + p.vy * ny + p.vz * nz);
      const a = Math.min(ROPE.A_AIR, ROPE.K * stretch + ROPE.DAMP * away);
      if (a > 0) { p.vx += nx * a * dt; p.vy += ny * a * dt; p.vz += nz * a * dt; }
      // hanging from an edge: the swing calms down
      if (o.pv && ny > 0.35) { const k = Math.exp(-ROPE.SWING * dt); p.vx *= k; p.vz *= k; }
    }
  }
  st.held = st.holdT > 0 && !p.grounded;
}

const SEG = 20;
const TAN = new THREE.Color(0xd7a35b), RED = new THREE.Color(0xff5a3c);

/** the ropes drawn between the heroes: a flat ribbon that always faces the camera, sagging when slack */
export class RopeView {
  constructor(scene) {
    this.scene = scene;
    this.lines = [];
  }

  line(i) {
    let L = this.lines[i];
    if (L) return L;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array((SEG + 1) * 2 * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const idx = [];
    for (let k = 0; k < SEG; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ color: TAN.clone(), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    L = { mesh, pos };
    this.lines[i] = L;
    return L;
  }

  /**
   * @param {Array} pairs [[a, b, edge]] the two ends ({x, y, z}: the attach points, as drawn),
   *   and the edge the rope bends over (or null)
   * @param {THREE.Camera} camera
   */
  draw(pairs, camera) {
    const cp = camera.position, P = this.pts || (this.pts = new Float32Array((SEG + 1) * 3));
    for (let i = 0; i < Math.max(pairs.length, this.lines.length); i++) {
      if (i >= pairs.length) { if (this.lines[i]) this.lines[i].mesh.visible = false; continue; }
      const [a, b, m] = pairs[i];
      const L = this.line(i);
      L.mesh.visible = true;
      const d1 = m ? Math.hypot(m.x - a.x, m.y - a.y, m.z - a.z) : 0;
      const dist = m ? d1 + Math.hypot(b.x - m.x, b.y - m.y, b.z - m.z) : Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      // slack: the middle hangs down (about as far as a rope of LEN would)
      const sag = !m && dist < ROPE.LEN ? Math.sqrt(ROPE.LEN * ROPE.LEN - dist * dist) * 0.42 : 0;
      const tight = Math.max(0, Math.min(1, (dist - ROPE.LEN) / 2));
      L.mesh.material.color.copy(TAN).lerp(RED, tight);
      // the points along it: a curve, or two straight runs over the edge
      const km = m ? Math.max(1, Math.min(SEG - 1, Math.round(SEG * d1 / Math.max(dist, 1e-3)))) : 0;
      for (let k = 0; k <= SEG; k++) {
        let x, y, z;
        if (!m) {
          const u = k / SEG;
          x = a.x + (b.x - a.x) * u; z = a.z + (b.z - a.z) * u; y = a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u);
        } else if (k <= km) {
          const u = k / km;
          x = a.x + (m.x - a.x) * u; y = a.y + (m.y - a.y) * u; z = a.z + (m.z - a.z) * u;
        } else {
          const u = (k - km) / (SEG - km);
          x = m.x + (b.x - m.x) * u; y = m.y + (b.y - m.y) * u; z = m.z + (b.z - m.z) * u;
        }
        P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z;
      }
      const w = 0.035;
      for (let k = 0; k <= SEG; k++) {
        const k0 = Math.max(0, k - 1) * 3, k1 = Math.min(SEG, k + 1) * 3, o3 = k * 3;
        // the tangent, and the side away from it as the camera sees it
        const tx = P[k1] - P[k0], ty = P[k1 + 1] - P[k0 + 1], tz = P[k1 + 2] - P[k0 + 2];
        const x = P[o3], y = P[o3 + 1], z = P[o3 + 2];
        const vx = x - cp.x, vy = y - cp.y, vz = z - cp.z;
        let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx;
        const sl = Math.hypot(sx, sy, sz) || 1;
        sx *= w / sl; sy *= w / sl; sz *= w / sl;
        const o = k * 6;
        L.pos[o] = x - sx; L.pos[o + 1] = y - sy; L.pos[o + 2] = z - sz;
        L.pos[o + 3] = x + sx; L.pos[o + 4] = y + sy; L.pos[o + 5] = z + sz;
      }
      L.mesh.geometry.attributes.position.needsUpdate = true;
    }
  }

  dispose() {
    for (const L of this.lines) { if (!L) continue; this.scene.remove(L.mesh); L.mesh.geometry.dispose(); L.mesh.material.dispose(); }
    this.lines = [];
  }
}
