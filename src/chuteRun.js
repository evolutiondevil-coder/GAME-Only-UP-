// The parachute jump in the game (chute.js has the way down): its button on the
// finish screen, the hero, the camera, the sound and the few words on the screen.
import { Dive, canDive } from './chute.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const soft = (dt, k) => 1 - Math.exp(-dt * k);
const NONE = [];   // (nothing solid stands in a lane: the camera has nothing to keep clear of)

/** X: what the game lends: { map, G, $, t, player, level, rig, view, fxView, input, settings, sound, vibrate, world, touch(), ground, fireworks, copyPrev, showScreen, burst } */
export function bindDive(X) {
  const { G, $, t, player, level, rig, view, input, sound, world, settings } = X, cam = {}, C = { rel: 0, up: 0, pitch: 0, far: 1, high: 0 };
  let dive = null, hintT = 0, shown = -1;
  const ui = {
    get on() { return !!dive; },
    get now() { return dive; },
    /** the finish screen: the jump is offered at the top of a high map, after a climb of one's own */
    offer() { $('btn-dive').classList.toggle('hidden', !canDive(X.map) || !!G.mp); },
    start() {
      if (dive || G.mp || G.state !== 'win' || !canDive(X.map)) return;
      // (over the clouds the flight with the capsule goes on behind the results: one leaps from where it is by now)
      let lift = (G.cele && G.cele.lift) || 0; if (world.setFinale && lift < 60) { rig.ty += 60 - lift; world.setFinale(lift = 60); }
      const cp = level.checkpoints[0], facing = G.cele ? G.cele.face : player.facing;
      X.endCele(false); G.cele = null; view.stopCheer(); X.fireworks.clear();
      player.y += lift; player.vx = player.vy = player.vz = 0; player.facing = facing; X.copyPrev();
      dive = new Dive(X.map, { x: player.x, y: player.y, z: player.z }, { x: cp.x, y: cp.y, z: cp.z }, X.ground, facing);
      if (world.openWay) world.openWay(true);
      // (at the start its flag stands by: the camera comes to rest beside it, not behind it)
      const L = dive.lane, n = L.n - 1, back = Math.atan2(L.X[n - 12] - cp.x, L.Z[n - 12] - cp.z); let away = 0, near = 9;
      for (const q of level.colliders) {
        const d = q.type === 'flagpole' && Math.abs(q.y - cp.y) < 6 ? Math.hypot(q.x - cp.x, q.z - cp.z) : 9; if (d >= near) continue;
        near = d; const o = wrap(back - Math.atan2(q.x - cp.x, q.z - cp.z)); away = Math.abs(o) < 1.2 ? (o < 0 ? -1 : 1) * (1.2 - Math.abs(o)) : 0;
      }
      Object.assign(C, { rel: 0, up: rig.pitch, pitch: rig.pitch, far: 1, high: 0, turn: 0.6, away });
      X.fxView.big = 1.6; shown = -1;
      G.state = 'dive';
      X.showScreen(null);
      document.body.classList.add('playing', 'diving'); document.body.classList.remove('paused');
      input.releaseAll(); input.enabled = true;
      const touch = X.touch();
      $('jump-btn').classList.toggle('hidden', !touch);
      $('dive-skip').classList.remove('hidden');
      $('dv-hint').textContent = t(touch ? 'diveHow' : 'diveHowKeys'); $('dv-hint').classList.add('show'); hintT = 6.5;
      $('dive').classList.add('on');
      if (!touch) input.lockMouse();
    },
    frame(dt) {
      const c = input.consumeCamera(), k = (c.src === 'mouse' ? 0.0024 : 0.0058) * settings.sens, m = input.getMove(), jump = input.jumpPressed;
      input.jumpPressed = false;
      for (let n = Math.max(1, Math.ceil(dt / 0.02)), i = 0; i < n; i++) {
        dive.step(dt / n, m.x, m.y, jump && !i);
        for (const e of dive.events) {
          if (e === 'leap') { sound.jump(); view.onJump(); X.vibrate(20); }
          else if (e === 'open') { sound.chuteOpen(); X.vibrate([20, 40, 60]); $('jump-btn').classList.add('hidden'); hintT = Math.min(hintT, 0.01); }
          else if (e === 'land') { sound.land(0.4); view.onLand(9); X.vibrate(40); sound.checkpoint(); view.startCheer('hop'); X.burst(dive.land); $('dive-skip').classList.add('hidden'); $('dive').classList.remove('on'); }
        }
      }
      if (dive.phase === 'done') { ui.finish(); return; }
      Object.assign(player, { x: dive.x, y: dive.y, z: dive.z, vx: dive.vx, vy: dive.vy, vz: dive.vz, facing: dive.facing }); X.copyPrev();
      // the camera: behind him, however the player has turned it from there
      const dYaw = -c.dx * k, dUp = (settings.invertY ? -1 : 1) * c.dy * k;
      dive.camera(cam);
      C.rel += dYaw; C.turn += ((dive.phase === 'land' ? 1.2 : 3.4) - C.turn) * soft(dt, 1.5);
      const aside = C.away * Math.max(0, Math.min(1, (30 - dive.left) / 24));
      rig.yaw += dYaw + wrap(dive.facing + Math.PI + C.rel + aside - rig.yaw - dYaw) * soft(dt, C.turn);
      C.up += (cam.pitch - C.up) * soft(dt, 1.6); C.own = Math.max(-0.7, Math.min(0.8, (C.own || 0) + dUp));
      rig.pitch = Math.max(-0.45, Math.min(1.25, C.up + C.own));
      C.far += (cam.far - C.far) * soft(dt, 1.8); C.high += (cam.up - C.high) * soft(dt, 1.8);
      const s = view.rig.camScale || 1;
      rig.dist = settings.camDist * s * C.far; rig.lookH = (view.rig.lookH || 1.45) + C.high * (s < 1 ? 0.7 : 1); rig.wire = false;
      rig.update(dt, dive.x, dive.y, dive.z, dive.vy, NONE);
      sound.setWind(dive.phase !== 'air' ? 0 : dive.open ? 0.22 : Math.min(1, dive.v / 46));
      const a = Math.round(dive.alt); if (a !== shown) { shown = a; $('dv-m').textContent = a; }
      if (hintT > 0 && (hintT -= dt) <= 0) $('dv-hint').classList.remove('show');
    },
    /** over the open land of the island: the camera stays out of the ground and the sea */
    keepOut(camera) {
      if (!X.ground) return;
      const p = camera.position, y = Math.max(0, X.ground(p.x, p.z)) + 0.8; if (p.y < y) { p.y = y; camera.lookAt(rig.tx, rig.ty, rig.tz); }
    },
    /** how the hero is drawn (PlayerView) */
    pose(vs) {
      vs.grounded = dive.phase === 'ready' || dive.phase === 'land'; vs.hang = null; vs.glide = dive.open;
      vs.pitch = dive.fall * (view.rig.quad ? 0.12 : 1.22); vs.roll = dive.bank * (dive.open ? 0.6 : 1); vs.dive = dive.fall;
    },
    /** straight to the start (the back button, the one on the screen) */
    skip() {
      if (!dive) return;
      const p = dive.land; Object.assign(player, { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, facing: dive.lane ? Math.atan2(dive.lane.X[dive.lane.n - 1] - dive.lane.X[dive.lane.n - 6], dive.lane.Z[dive.lane.n - 1] - dive.lane.Z[dive.lane.n - 6]) : 0 });
      X.copyPrev(); rig.snap(p.x, p.y, p.z, player.facing); rig.pitch = 0.28; ui.finish();
    },
    finish() {
      player.vx = player.vy = player.vz = 0; X.copyPrev();
      ui.clear(); G.state = 'win';
      document.body.classList.add('paused');
      input.enabled = false; input.releaseAll();
      if (document.pointerLockElement) document.exitPointerLock();
      $('btn-dive').classList.add('hidden');   // (he is down: up there again only by climbing)
      X.showScreen('scr-win');
    },
    clear() {
      dive = null; C.own = 0; sound.setWind(0); X.fxView.big = 1;
      document.body.classList.remove('diving'); $('dive').classList.remove('on'); $('dive-skip').classList.add('hidden'); $('jump-btn').classList.add('hidden'); $('dv-hint').classList.remove('show');
    },
  };
  return ui;
}
