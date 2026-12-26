// The camera and the stick where the way winds up round something (towers with
// stairs, the rocks of the river, the masts in the sky), in every map:
//   whoever pushes the stick on and jumps gets to the top, on touch, without
//     turning the camera: with the stick held as it was at the first stair,
//     or straight up; with a hand that trembles; with the slower heroes too;
//   the view goes round softly (no jerks, never faster than an easy turn), he
//     is always seen, the camera is never in the tower, and the way the player
//     has turned it stays as it is.
//   where the way goes lowest nothing pushes the camera up (it would look at him from right above);
//   and the camera knows of every such place: a way that turns more than once
//     round itself as it climbs is one (windsOf in src/cameraRig.js).
//   node --no-warnings test/camera.mjs [map ...]   (SHOW=1: the figures)
import { raycast, createPlayer, placePlayer, stepPlayer, defaultMods, footprintHit, setBounds, setFields, setHolds, setLand } from '../src/physics.js';
import { updateDynamics, generateLevel } from '../src/level.js';
import { Near } from '../src/near.js';
import { MAPS as ALL } from '../src/maps.js';
import { CameraRig, windsOf, lowestOf, steerCamera } from '../src/cameraRig.js';
const MAPS = Object.keys(ALL), only = process.argv.slice(2);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), LOOK = 1.45, DT = 1 / 120;
const SLOW = { run: 0.88, acc: 0.75, turn: 0.7 }; let bad = 0;
for (const map of MAPS) {
  if (only.length && !only.includes(map)) continue;
  const L = map === 'tower' ? generateLevel() : (await import(`../src/${map}/${map}Level.js`))['generate' + map[0].toUpperCase() + map.slice(1)]({ check: false }), C = L.colliders, towers = windsOf(L), near = new Near(L);
  if (L.course && L.course.clampPlayer) setBounds((p) => L.course.clampPlayer(p)); else setBounds(L.bounds || null);
  setFields(L.fields || []); setHolds(L.holds || null); setLand(L.landAt || null, L.land);
  const even = new Set(((L.features || {}).towers || []).map((t) => t.x)); let n = 0;
  towers.forEach((t, ti) => {
    // the stairs one after the other, from the first that is really beside it
    const ids = [...t.next.keys()], first = ids.find((id) => !ids.some((k) => t.next.get(k).id === id)) ?? ids[0], way = []; for (let c = C[first]; c && !way.includes(c) && ids.includes(c.id); c = t.next.get(c.id)) way.push(c);
    if (way.length < 5) return; n++;
    const seen = C.filter((c) => c.solid !== false && c.kind !== 'ground' && Math.hypot(c.x - t.x, c.z - t.z) < 24 && c.y < t.y1 + 12 && c.y > t.y0 - 20);
    const run = (name, { stick = 'held', mods = {}, turn = 0, seed = 1 } = {}) => {
      const cam = { position: { set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, lookAt() {} }, R = new CameraRig(cam); R.lookH = LOOK; R.dist = 4.2; R.towers = towers; R.seeFeet = map !== 'sky';
      const S = { moveYaw: 0, yawDebt: 0, manualT: 9, stickWas: false }, p = createPlayer(0, 0, 0), a = way[0], b = way[1], inp = { mx: 0, mz: 0, jumpHeld: false, jumpPressed: false }; p.mods = { ...defaultMods(), ...mods };
      placePlayer(p, a.x, a.y + a.hy + 0.01, a.z, Math.atan2(b.x - a.x, b.z - a.z)); R.snap(p.x, p.y, p.z, Math.atan2(t.x - a.x, t.z - a.z) - (t.calm ? 0 : -t.turn * 0.35));
      let sx = 0, sy = 0, k = 0, best = 0, yaw0 = null, w0 = 0, fast = 0, jolt = 0, hid = 0, run1 = 0, long = 0, looks = 0, blind = 0, wall = 0, frames = 0, inside = 0, closest = 99, where = '', rel0 = null, drift = 0, wait = 0, seedN = seed; const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647), LIM = way.length * 1.6 + 6;
      let T = 0; for (; T < LIM; T += DT) {
        updateDynamics(near.dyn || L.dynamic, T, 1);
        if (p.grounded && p.ground) { const i = way.indexOf(p.ground); if (i > best) best = i; k = i >= 0 ? i : k; if (best >= way.length - 1 || (best >= way.length - 3 && p.ground.y + p.ground.hy > way[way.length - 1].y - 0.2)) { best = way.length - 1; break; } }
        if (p.y < a.y - 6) break;
        const d = way[Math.min(way.length - 1, k + 1)], on = T > 0.7, dYaw = turn && T > 1.4 && T < 1.9 ? turn * DT : 0; if (dYaw) R.rotate(dYaw, 0);
        // the hand: held as it was at the first stair / straight up / (where nothing leads round) towards the next one; it trembles
        const dx = d.x - p.x, dz = d.z - p.z, l = Math.hypot(dx, dz) || 1, cs = Math.cos(S.moveYaw), sn = Math.sin(S.moveYaw), ax = (cs * dx - sn * dz) / l, ay = (-sn * dx - cs * dz) / l;
        if (on && (!S.held || dYaw)) { S.held = Math.atan2(ax, ay); S.e = 0; } S.e = (S.e || 0) * 0.995 + (rnd() - 0.5) * 0.012;
        const an = (t.calm || stick === 'aim' ? Math.atan2(ax, ay) : stick === 'up' ? 0 : S.held) + S.e; sx = on ? Math.sin(an) : 0; sy = on ? Math.cos(an) : 0;
        steerCamera(R, S, DT, { dYaw, moved: !!dYaw, turning: !!dYaw, stick: on, auto: true }, p);
        const c1 = Math.cos(S.moveYaw), s1 = Math.sin(S.moveYaw); inp.mx = -s1 * sy + c1 * sx; inp.mz = -c1 * sy - s1 * sx; R.steer(p, inp);
        // he jumps at the edge, a little sooner or later
        inp.jumpPressed = false; if (on && p.grounded && p.ground && (wait > 0 || !footprintHit(p.ground, p.x + inp.mx * 0.35, p.z + inp.mz * 0.35, 0))) { wait += DT; if (wait > 0.02) { inp.jumpPressed = true; wait = 0; } }
        inp.jumpHeld = !p.grounded || inp.jumpPressed;
        stepPlayer(p, inp, near.at(p.x, p.y, p.z), DT); for (const e of p.events) if (e.t === 'bounce') { const i = way.indexOf(e.c); if (i >= 0) { k = i; best = Math.max(best, i); } R.from = e.c.id; } p.events.length = 0;
        R.update(DT, p.x, p.y, p.z, p.vy, seen);
        const q = cam.position, ex = q.x - p.x, ey = q.y - p.y - LOOK, ez = q.z - p.z, D = Math.hypot(ex, ey, ez) || 1; frames++;
        if (raycast(seen, p.x, p.y + LOOK, p.z, ex / D, ey / D, ez / D, D) < D - 0.05) { hid++; run1++; long = Math.max(long, run1 * DT); } else run1 = 0; if (T > 1 && D < closest) { closest = D; where = `${T.toFixed(1)} s, stair ${k}`; } if (t.r && Math.hypot(q.x - t.x, q.z - t.z) < t.r + 0.1 && q.y < t.y1 && q.y > t.y0) inside++;
        // the tower: how far to the side of the hero does it reach in the picture (radians), and is the next stair before it
        if (t.r && T > 1.6 && best < way.length - 2) { const an = (x, z) => Math.atan2(x - q.x, z - q.z), h = an(R.tx, R.tz), m = wrap(an(t.x, t.z) - h), e = Math.asin(Math.min(1, t.r / Math.hypot(q.x - t.x, q.z - t.z))), nx = wrap(an(d.x, d.z) - h) * Math.sign(m); looks++; wall += Math.abs(m) + e; if (nx > 0.12 && p.grounded) blind++; }
        const w = yaw0 === null ? 0 : wrap(R.yaw - yaw0) / DT; yaw0 = R.yaw; if (T > 1 && !(turn && Math.abs(T - 1.65) < 0.3)) { fast = Math.max(fast, Math.abs(w)); jolt = Math.max(jolt, Math.abs(w - w0) / DT); } w0 = w;
        const rel = R.rel; if (turn && T > 2.1 && best < way.length - 2) { if (rel0 === null) rel0 = rel; drift = Math.max(drift, Math.abs(wrap(rel - rel0))); }
      }
      const e = []; if (best < way.length - 1) e.push(`fell after stair ${best} of ${way.length - 1}`); if (hid / frames > (turn ? 0.15 : 0.1) || long > (turn ? 0.9 : 0.5)) e.push(`hidden ${(100 * hid / frames).toFixed(0)}%, ${long.toFixed(2)} s`); if (t.r && !looks) e.push('nothing measured'); if (!turn && looks && wall / looks > 0.95) e.push(`the tower fills one side of the picture: ${(wall / looks).toFixed(2)} rad`); if (!turn && looks && blind / looks > 0.05) e.push(`the next stair behind the tower ${(100 * blind / looks).toFixed(0)}%`); if (closest < 2) e.push(`close ${closest.toFixed(1)} m`); if (inside) e.push('the camera in the tower'); if (fast > 2.6) e.push(`turns ${fast.toFixed(1)} rad/s`); if (jolt > 26) e.push(`jerks ${jolt.toFixed(0)}`); if (turn && drift > 0.45) e.push(`turns back by itself ${drift.toFixed(2)}`);
      if (e.length) { bad++; console.log(`FAIL ${map} tower ${ti} (${Math.round(a.s ?? a.y)}) ${name}: ${e.join(', ')}`); }
      if (process.env.SHOW) console.log(`  ${map} ${ti} ${name}: stair ${best}/${way.length - 1} in ${T.toFixed(1)} s, turns ${fast.toFixed(2)} rad/s, jerk ${jolt.toFixed(0)}, hidden ${(100 * hid / frames).toFixed(1)}% (${long.toFixed(2)} s), closest ${closest.toFixed(1)} (${where}), drift ${drift.toFixed(2)}, the tower to ${(wall / (looks || 1)).toFixed(2)} rad, next stair unseen ${(100 * blind / (looks || 1)).toFixed(0)}%`);
    };
    run('aimed', { stick: 'aim' }); if (t.calm) return;
    if (!even.has(t.x)) { for (const [name, o] of Object.entries({ 'aimed, slower hero': { mods: SLOW, seed: 7 }, 'aimed, turned back': { turn: 1.4 * t.turn, seed: 5 }, 'aimed, turned ahead': { turn: -1.4 * t.turn, seed: 9 } })) run(name, { stick: 'aim', ...o }); return; }
    run('held', {}); run('held, slower hero', { mods: SLOW, seed: 7 }); run('up', { stick: 'up', seed: 3 }); run('up, slower hero', { stick: 'up', mods: SLOW, seed: 11 });
    run('turned back', { turn: 1.4 * t.turn, seed: 5 }); run('turned ahead', { turn: -1.4 * t.turn, seed: 9 });
  });
  // under the ground too the camera stands behind him, as anywhere else
  { const c = L.path.flatMap((q) => q.ids.map((id) => C[id])).reduce((a, b) => (b.y + b.hy < a.y + a.hy ? b : a)), y = c.y + c.hy, up = [lowestOf(L), -1e9].map((minY) => { const cam = { position: { set(x, h) { this.y = h; } }, lookAt() {} }, R = new CameraRig(cam); R.lookH = LOOK; R.dist = 4.2; R.minY = minY; R.snap(c.x, y, c.z, 0); for (let k = 0; k < 120; k++) R.update(DT, c.x, y, c.z, 0, []); return cam.position.y - y; });
    if (Math.abs(up[0] - up[1]) > 0.05) { bad++; console.log(`FAIL ${map}: at ${Math.round(c.s ?? y)}, ${y.toFixed(1)} high, the camera is pushed ${(up[0] - up[1]).toFixed(1)} m up`); } }
  // is there a way that winds up of which the camera knows nothing
  { const P = L.path.map((p) => C[p.ids[0]]), known = new Set(towers.flatMap((t) => [...t.next.keys()])), dir = (a, b) => Math.atan2(b.x - a.x, b.z - a.z); let i = 1;
    while (i < P.length - 1) { let j = i, sum = 0; for (; j < P.length - 1; j++) { const w = wrap(dir(P[j], P[j + 1]) - dir(P[j - 1], P[j])); if (Math.abs(w) < 0.2 || Math.abs(w) > 2.3 || (sum && Math.sign(w) !== Math.sign(sum))) break; sum += w; }
      if (Math.abs(sum) > 7.5 && Math.max(...P.slice(i, j).map((c) => c.y)) - P[i - 1].y > 3 && P.slice(i, j).filter((c) => known.has(c.id)).length < (j - i) / 2) { bad++; console.log(`FAIL ${map}: the way winds up ${(Math.abs(sum) / 6.28).toFixed(1)} times round at ${Math.round(P[i].s ?? P[i].y)} (step ${i}): the camera does not know of it (windsOf)`); } i = Math.max(j, i + 1); } }
  console.log(`${map}: ${n} places`);
}
console.log(bad ? `camera: ${bad} bad` : 'camera: ok'); process.exit(bad ? 1 : 0);
