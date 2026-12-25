// The camera on the stairs that wind up round a tower: it goes round with the
// hero, never into the tower, he is always seen, and the way the player has
// turned it stays as it is while he climbs on.
//   node --no-warnings test/camera.mjs [map ...]
import { raycast } from '../src/physics.js';
const { CameraRig, windsOf } = await import(process.env.RIG || '../src/cameraRig.js');
const W = windsOf || (await import('../src/cameraRig.js')).windsOf;
const MAPS = ['station', 'fair', 'book', 'market', 'peak'], only = process.argv.slice(2);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dt = 1 / 120, LOOK = 1.1;
let bad = 0;
for (const map of MAPS) {
  if (only.length && !only.includes(map)) continue;
  const L = (await import(`../src/${map}/${map}Level.js`))['generate' + map[0].toUpperCase() + map.slice(1)]({ check: false }), cols = L.colliders;
  const towers = W(L);
  L.features.towers.forEach((t, i) => {
    const T = towers[i], steps = t.steps.map((id) => cols[id]), near = cols.filter((c) => c.solid !== false && Math.hypot(c.x - t.x, c.z - t.z) < 22);
    // the hero: from stair to stair, a jump each
    const P = steps.map((c) => [c.x, c.y + c.hy, c.z]), LEG = 0.62, hero = (time) => { const f = Math.min(P.length - 1.001, time / LEG), k = Math.floor(f), e = f - k, a = P[k], b = P[k + 1], q = Math.min(1, e / 0.86); return { x: a[0] + (b[0] - a[0]) * e, y: a[1] + (b[1] - a[1]) * q + 4 * 1.1 * q * (1 - q), z: a[2] + (b[2] - a[2]) * e, vx: (b[0] - a[0]) / LEG, vz: (b[2] - a[2]) / LEG, g: q >= 1 }; };
    // turn: how fast the player turns the camera (radians a second), from when to when; the same picture has to stay after it
    const run = (name, turn, from, to, after) => {
      const cam = { position: { set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, lookAt() {} }, R = new CameraRig(cam); R.lookH = LOOK; R.dist = 6.2; R.towers = towers; R.seeFeet = true;
      const q0 = hero(0), D = Math.min((P.length - 1) * LEG, 11); R.snap(q0.x, q0.y, q0.z, Math.atan2(t.x - q0.x, t.z - q0.z)); R.ty = q0.y + LOOK;
      let idle = 9, hid = 0, closest = 99, inside = 0, w0 = 0, y0 = R.yaw, jolt = 0, rel0 = null, drift = 0, n = 0, relEnd = 0;
      for (let time = 0; time < D; time += dt) {
        const h = hero(time), on = turn && time >= from && time < to; if (on) { R.rotate(turn * dt, 0); idle = 0; } else idle += dt;
        R.follow(dt, h.x, h.y, h.z, h.vx, h.vz, h.g, idle); R.update(dt, h.x, h.y, h.z, 0, near);
        const p = cam.position, dx = p.x - h.x, dy = p.y - h.y - LOOK, dz = p.z - h.z, l = Math.hypot(dx, dy, dz) || 1; n++;
        if (raycast(near, h.x, h.y + LOOK, h.z, dx / l, dy / l, dz / l, l) < l - 0.05) hid++;
        if (time > 0.6) closest = Math.min(closest, l); if (Math.hypot(p.x - t.x, p.z - t.z) < t.r + 0.1 && p.y < t.top) inside++;
        const w = wrap(R.yaw - y0) / dt; y0 = R.yaw; if (time > 0.4 && !(turn && Math.abs(time - (from + to) / 2) < (to - from) / 2 + 0.05)) jolt = Math.max(jolt, Math.abs(w - w0)); w0 = w;
        const rel = wrap(R.yaw - Math.atan2(h.x - t.x, h.z - t.z)) * T.turn; relEnd = rel; if (turn && time > to + 0.15) { if (rel0 === null) rel0 = rel; if (time < to + after) drift = Math.max(drift, Math.abs(wrap(rel - rel0))); }
      }
      const bads = []; if (hid / n > 0.02) bads.push(`hidden ${(100 * hid / n).toFixed(0)}%`); if (closest < 2.2) bads.push(`close ${closest.toFixed(1)} m`); if (inside) bads.push('in the tower'); if (jolt > 1.6) bads.push(`jolt ${jolt.toFixed(1)}`); if (turn && drift > 0.32) bads.push(`turns back by itself ${drift.toFixed(2)}`); if (!turn && (relEnd < 0.2 || relEnd > 1.2)) bads.push(`ends ${relEnd.toFixed(2)} from out`);
      if (bads.length) { bad++; console.log(`FAIL ${map} tower ${i} ${name}: ${bads.join(', ')}`); }
      if (process.env.SHOW) console.log(`  ${map} ${i} ${name}: hidden ${(100 * hid / n).toFixed(1)}% closest ${closest.toFixed(1)} jolt ${jolt.toFixed(2)} drift ${drift.toFixed(2)} ends ${relEnd.toFixed(2)}`);
    };
    run('left alone', 0); run('turned back', 1.6 * T.turn, 1.5, 2.1, 3); run('turned ahead', -1.6 * T.turn, 1.5, 2.1, 3); run('turned far back', 2.6 * T.turn, 1.5, 3, 3); run('turned far ahead', -2.6 * T.turn, 1.5, 3, 3);
  });
  console.log(`${map}: ${L.features.towers.length} towers`);
}
console.log(bad ? `camera: ${bad} bad` : 'camera: ok'); process.exit(bad ? 1 : 0);
