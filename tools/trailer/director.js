// The director: heroes who run the way by themselves, cameras that move as in a film,
// and the game drawn a frame at a time (tools/trailer/capture.mjs drives it).
window.DIR = (() => {
  const R = window.__tr, { THREE, PHYS, G, player, level, rig, camera, view, input, nearby, cols, mp } = R;
  const path = level.path, byRope = new Map((level.ropes || []).map((r) => [r.id, r])), byZip = new Map((level.zips || []).map((z) => [z.id, z]));
  const entry = (s) => (s.entry !== undefined ? s.entry : s.ids[0]), exit = (s) => (s.exit !== undefined ? s.exit : s.ids[0]);
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (k) => k * k * (3 - 2 * k);
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // ------------------------------------------------------------ a hero who knows the way
  class Bot {
    constructor(p, k, o = {}) { this.p = p; this.k = k; this.o = o; this.t = 0; this.air = false; this.dj = false; this.wait = 0; this.failed = false; this.log = []; this.still = 0; this.held = false; }
    at() { return path[this.k]; }
    out(mx, mz, jump = false, held = this.held) { this.held = held; return { mx, mz, jump, held }; }
    step(dt) {
      const p = this.p, o = this.o; this.t += dt;
      if (o.delay && this.t < o.delay) return this.out(0, 0, false, false);
      if (o.act === 'glide') { if (o.flying) { this.air = this.dj = true; } return this.glide(); }
      if (o.act === 'run') return this.run();
      if (o.act === 'stand') return this.out(0, 0, false, false);
      // where the feet are
      for (const e of p.events) if (e.t === 'bounce' || e.t === 'boost') for (let j = this.k; j < Math.min(path.length, this.k + 4); j++) if (path[j].ids.includes(e.c.id)) { this.k = j; this.air = true; this.dj = true; this.log.push([this.t, e.t]); }
      if (p.grounded && p.ground) {
        for (let j = this.k; j < Math.min(path.length, this.k + 5); j++) if (path[j].ids.includes(p.ground.id)) { if (j > this.k) this.log.push([this.t, 'step']); this.k = j; }
        if (this.t0g === undefined) this.t0g = this.t;
        if (this.t - this.t0g > 0.02) { this.air = false; this.dj = false; }
      } else this.t0g = undefined;
      const here = path[this.k], next = path[this.k + 1];
      if (!next) return this.out(0, 0, false, false);
      const via = next.via;
      if (p.hold) {
        this.caught = true; this.air = true;
        if (p.hold.kind === 'zip') return this.out(0, 0, false, false);
        const j = p.hold.w > 0 && p.hold.th >= (o.let || 0.6) && p.hold.t > 0.13;
        return this.out(p.hold.ux || this.ux || 0, p.hold.uz || this.uz || 0, j, true);
      }
      let to = cols[entry(next)];
      // over a wide place first to its far side
      if (p.grounded && here && here.ids.length > 1 && p.ground && p.ground.id !== exit(here) && here.ids.includes(p.ground.id)) { const E = cols[exit(here)]; if (E && Math.hypot(E.x - p.x, E.z - p.z) > 0.6 && Math.abs(E.y + E.hy - p.y) < 0.4) to = E; }
      if (via && !this.caught) {
        let ux, uz;
        if (via.kind === 'zip') { const z = byZip.get(via.zip); ux = z.bx - z.ax; uz = z.bz - z.az; }
        else { const r = byRope.get(via.ropes[0]); ux = r.ux; uz = r.uz; }
        const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; this.ux = ux; this.uz = uz;
        // (first into the line of it)
        const from = cols[exit(here)], sx = p.x - from.x, sz = p.z - from.z, side = sx * uz - sz * ux;
        if (p.grounded) {
          const mx = ux - uz * clamp(side * 1.6, -1, 1), mz = uz + ux * clamp(side * 1.6, -1, 1), ml = Math.hypot(mx, mz) || 1;
          const edge = !R.footprintHit(p.ground, p.x + ux * 0.25, p.z + uz * 0.25, 0);
          return this.out(mx / ml, mz / ml, edge && via.kind === 'swing', edge || this.held);
        }
        return this.out(ux, uz, false, true);
      }
      if (p.grounded) this.caught = false;
      let dx = to.x - p.x, dz = to.z - p.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      const top = to.y + to.hy;
      if (p.lifting) { const f = level.fields && level.fields.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.fr); if (f && p.y < f.fy1 - 0.5) return this.out(0, 0, false, false); }
      if (p.grounded) {
        const edge = !p.ground || !R.footprintHit(p.ground, p.x + dx * 0.25, p.z + dz * 0.25, 0);
        this.still = Math.hypot(p.vx, p.vz) < 0.4 && this.t > 0.3 ? this.still + dt : 0;
        if ((next.walk || to === cols[exit(here)]) && top - p.y < 0.32 && this.still < 0.1) return this.out(dx, dz, false, false);
        if (edge || this.still > 0.12) {
          const near = R.footprintHit(to, p.x, p.z, top > p.y + 0.6 ? 3.5 : 3.9) && top - p.y < 1.62;
          if (!near && this.wait < (o.patience ?? 0.4)) { this.wait += dt; return this.out(0, 0, false, false); }
          this.wait = 0; this.air = true; this.j0 = p.y; this.log.push([this.t, 'jump']);
          return this.out(dx, dz, true, true);
        }
        return this.out(dx, dz, false, false);
      }
      // in the air: slower as it comes over the target
      const RUN = PHYS.RUN * (p.mods.run || 1), want = Math.min(RUN, Math.sqrt(2 * PHYS.ACC_AIR * (p.mods.acc || 1) * Math.max(0, d - 0.05)) * 0.85), k = want / RUN;
      let jump = false;
      const far = !R.footprintHit(to, p.x, p.z, 0.2), low = p.y < top + 0.5;
      if (!this.dj && this.air && p.airJumps > 0 && ((p.vy < -1.5 && low && far) || (o.flair && p.vy < 1.2 && p.vy > -1 && far && d > 1.6))) { jump = true; this.dj = true; this.log.push([this.t, 'double']); }
      if (p.y < Math.min(top, this.j0 ?? p.y) - 5) this.failed = true;
      return this.out(dx * k, dz * k, jump, true);
    }
    // off an edge and down under the wing; h: the way it goes (radians), turn: how it bends
    glide() {
      const p = this.p, o = this.o, h = o.h + (o.turn || 0) * Math.max(0, this.t - 0.8), mx = Math.sin(h), mz = Math.cos(h);
      let jump = false;
      if (p.grounded) { if (!R.footprintHit(p.ground || {}, p.x + mx * 0.25, p.z + mz * 0.25, 0)) { jump = true; this.air = true; } }
      else if (!this.dj && p.vy < 0 && o.double !== false) { jump = true; this.dj = true; }
      return this.out(mx, mz, jump, this.air);
    }
    run() {
      const p = this.p, o = this.o; let jump = false;
      const mx = Math.sin(o.h), mz = Math.cos(o.h);
      if (p.grounded && p.ground && !R.footprintHit(p.ground, p.x + mx * 0.25, p.z + mz * 0.25, 0) && o.leap !== false) { jump = true; this.air = true; }
      if (o.jumps) for (const t of o.jumps) if (this.t >= t && this.t - t < dt0) jump = true;
      return this.out(mx, mz, jump, this.air || jump);
    }
  }
  const dt0 = PHYS.DT;

  // ------------------------------------------------------------ the shot
  let frozen = false, S = null, bot = null, actors = [], track = null, clockT = 0, recording = false, zero = null;
  function resetWorld(T) {
    G.T = T; G.acc = 0; G.respawnT = -1; G.rescue = null; G.cele = null; G.hold = null;
    for (const c of level.dynamic) { if (c.crumbleT !== undefined) c.crumbleT = -1; if (c.kind === 'crumble' || c.kind === 'sink') { c.solid = true; if (c.baseY !== undefined) c.y = c.baseY; } }
    R.moveDyn(level.dynamic, T, 0);
    R.moveDyn(level.dynamic, T, 0);
    G.fx.t = {}; G.fx.n = {};
    for (const k in (S && S.fx) || {}) G.fx.t[k] = S.fx[k];
  }
  function start(o) {
    // where it begins: a step of the way (the middle of it, or off the middle), or a place
    if (o.pos) return { x: o.pos[0], y: o.pos[1], z: o.pos[2] };
    if (o.over) { const g = level.goal, h = o.h || 0; return { x: g.x + Math.sin(o.over[0]) * o.over[1], y: g.y + o.over[2], z: g.z + Math.cos(o.over[0]) * o.over[1], h }; }
    if (o.goal) { const g = level.goal, h = o.h || 0, b = o.back || 0, d = o.side || 0; return { x: g.x - Math.sin(h) * b - Math.cos(h) * d, y: g.y + (g.hy || 0), z: g.z - Math.cos(h) * b + Math.sin(h) * d, h }; }
    const c = cols[o.enter ? entry(path[o.step]) : exit(path[o.step])], n = path[o.step + 1] ? cols[entry(path[o.step + 1])] : c;
    let dx = n.x - c.x, dz = n.z - c.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const b = o.back || 0, s = o.side || 0;
    return { x: c.x - dx * b + dz * s, y: c.y + c.hy, z: c.z - dz * b - dx * s, h: Math.atan2(dx, dz) };
  }
  function place(p, o) { const q = start(o); if (o.h !== undefined) q.h = o.h; R.placePlayer(p, q.x, q.y + 0.01, q.z, q.h ?? 0); return q; }
  function begin(s) {
    resetWorld(s.T || 0);
    const q = place(player, s);
    if (level.course) level.course.hint = -1;
    R.copyPrev();
    G.lead = q;
    bot = new Bot(player, s.step || 0, { ...s.bot, act: s.act, h: s.h ?? q.h, turn: s.turn });
    if (s.flying) { player.grounded = false; player.ground = null; bot.o.flying = true; }
    if (s.v0) { player.vx = Math.sin(bot.o.h) * s.v0; player.vz = Math.cos(bot.o.h) * s.v0; if (s.vy0) player.vy = s.vy0; }
    for (const a of actors) {
      const A = a.o;
      place(a.p, { ...s, ...A }); a.prev = { x: a.p.x, y: a.p.y, z: a.p.z };
      a.bot = new Bot(a.p, (A.step ?? s.step) || 0, { ...s.bot, act: A.act || s.act, h: A.h ?? s.h ?? q.h, ...A.bot });
    }
    clockT = 0;
    fresh(view); for (const a of actors) fresh(a.view);
  }
  // the lead's keys come from its bot; the friends take their steps at the same time
  input.getMove = () => {
    if (!bot || frozen) { input.jumpPressed = false; return { x: 0, y: 0 }; }
    for (const a of actors) {
      if (a.fixed) continue;
      const p = a.p, b = a.bot.step(dt0);
      a.prev.x = p.x; a.prev.y = p.y; a.prev.z = p.z;
      Object.assign(p.mods, { jump: player.mods.jump, grav: player.mods.grav, fall: player.mods.fall, glide: player.mods.glide, run: a.mv ? a.mv.run : 1, acc: a.mv ? a.mv.acc : 1, turn: a.mv ? a.mv.turn : 1, airJumps: player.mods.airJumps });
      p.events.length = 0;
      R.stepPlayer(p, { mx: b.mx, mz: b.mz, jumpPressed: b.jump, jumpHeld: b.held }, nearby.at(p.x, p.y, p.z), dt0);
      for (const e of p.events) {
        if (e.t === 'jump' || e.t === 'bounce' || e.t === 'boost') a.view.onJump();
        else if (e.t === 'jump2') a.view.onDoubleJump(p.x, p.y, p.z);
        else if (e.t === 'land' && e.impact > 3) { a.view.onLand(e.impact); if (a.look) R.landing(R.sparkles, a.look.land, p.x, p.y, p.z, Math.min(1, e.impact / 18), 1.7); }
      }
    }
    nearby.at(player.x, player.y, player.z);
    if (S && (S.act === 'drone' || S.act === 'hover')) { const q = trackAt(clockT); R.placePlayer(player, q.x, q.y, q.z); return { x: 0, y: 0 }; }
    const b = bot.step(dt0);
    input.jumpHeld = b.held; if (b.jump) input.jumpPressed = true;
    const sy = Math.sin(G.moveYaw), cy = Math.cos(G.moveYaw);
    if (recording) zero.push([player.x, player.y, player.z, player.vx, player.vy, player.vz, player.grounded ? 1 : 0]);
    return { x: cy * b.mx - sy * b.mz, y: -sy * b.mx - cy * b.mz };
  };
  // the way of the lead, run once unseen: the camera knows where it will be
  function rehearse(s) {
    if (s.act === 'drone') {
      const P = []; for (let i = s.step; i <= s.to; i++) { const c = cols[entry(path[i])]; P.push(new THREE.Vector3(c.x, c.y + c.hy, c.z)); }
      const cv = new THREE.CatmullRomCurve3(P), L = cv.getLength(), n = Math.ceil((s.dur + (s.pre || 0)) / dt0) + 2, v = s.v || L / s.dur; track = [];
      for (let i = 0; i < n; i++) { const q = cv.getPointAt(clamp((i * dt0 * v) / L)); track.push([q.x, q.y, q.z, 0, 0, 0, 1]); }
      smoothTrack(s.soft ?? 1.2); return { ok: true, len: L, steps: [] };
    }
    const D = s.dur + (s.pre || 0);
    if (s.act === 'hover') { const q = start(s); begin(s); bot.o.h = s.h || 0; track = Array.from({ length: Math.ceil(D / dt0) + 2 }, () => [q.x, q.y, q.z, 0, 0, 0, 1]); smoothTrack(0.3); return { ok: true, steps: [] }; }
    begin(s); zero = []; recording = true;
    const quiet = R.settings.sfx; let bad = false;
    for (let i = 0; i < D / dt0 + 2; i++) { R.copyPrev(); R.physicsStep(dt0); if (G.state !== 'playing') { G.state = 'playing'; } if (G.respawnT >= 0 || bot.failed) { bad = bot.t; break; } }
    recording = false; track = zero;
    const st = { ok: !bad, bad, steps: bot.log, k: bot.k, hold: zero.length, lost: actors.filter((a) => !a.fixed && a.bot.failed).map((a) => a.o.hero) };
    while (track.length < D / dt0 + 2) track.push(track[track.length - 1] || [player.x, player.y, player.z, 0, 0, 0, 1]);
    smoothTrack(s.soft ?? (TALL ? 0.22 : 0.35));
    return st;
  }
  let soft = null;
  function smoothTrack(sig) {
    // positions and the heading, softened over time (both ways: nothing lags behind)
    const n = track.length, w = Math.max(1, Math.round(sig / dt0 / 2)), blur = (a) => { for (let r = 0; r < 3; r++) { const b = a.slice(); let s = 0; for (let i = -w; i <= w; i++) s += b[clamp(i, 0, n - 1)]; for (let i = 0; i < n; i++) { a[i] = s / (2 * w + 1); s += b[clamp(i + w + 1, 0, n - 1)] - b[clamp(i - w, 0, n - 1)]; } } return a; };
    soft = { x: blur(track.map((q) => q[0])), y: blur(track.map((q) => q[1])), z: blur(track.map((q) => q[2])) };
    const hw = Math.round(0.5 / dt0), hx = [], hz = [];
    for (let i = 0; i < n; i++) { const a = clamp(i - hw, 0, n - 1), b = clamp(i + hw, 0, n - 1); let x = soft.x[b] - soft.x[a], z = soft.z[b] - soft.z[a]; const l = Math.hypot(x, z); if (l < 0.3) { x = hx[i - 1] ?? Math.sin(bot ? bot.o.h ?? 0 : 0); z = hz[i - 1] ?? Math.cos(bot ? bot.o.h ?? 0 : 0); } else { x /= l; z /= l; } hx.push(x); hz.push(z); }
    soft.hx = blur(hx); soft.hz = blur(hz);
  }
  function trackAt(t) {
    const f = clamp(t / dt0, 0, track.length - 1.001), i = Math.floor(f), k = f - i, g = (a) => lerp(a[i], a[i + 1], k);
    return { x: g(soft.x), y: g(soft.y), z: g(soft.z), h: Math.atan2(g(soft.hx), g(soft.hz)), raw: track[i] };
  }

  // ------------------------------------------------------------ the camera
  // keys: [u 0..1, side, up, along, lookSide, lookUp, lookAlong, fov, roll], in the hero's own way
  // (to the right of it, over the feet, ahead); 'fix': t of the shot whose place holds the camera's ends
  const _m = new THREE.Vector3(), _a = new THREE.Vector3();
  const N = (t, s) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 2.9 + s * 2.3) * 0.3 + Math.sin(t * 5.3 + s * 4.1) * 0.2;
  function catmull(K, u, j) {
    let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++;
    if (K.length === 1) return K[0][j];
    const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c[0] - b[0] || 1, k = clamp((u - b[0]) / h);
    if (K.length === 2) return lerp(b[j], c[j], S.cam.ease === 'line' ? k : smooth(k));
    const m0 = i === 0 ? (c[j] - b[j]) / h : (c[j] - a[j]) / (c[0] - a[0]), m1 = i >= K.length - 2 ? (c[j] - b[j]) / h : (d[j] - b[j]) / (d[0] - b[0]);
    const k2 = k * k, k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * b[j] + (k3 - 2 * k2 + k) * h * m0 + (-2 * k3 + 3 * k2) * c[j] + (k3 - k2) * h * m1;
  }
  const TALL = innerHeight > innerWidth;
  // the same camera for an upright picture: nearer the middle, a taller view (or its own keys)
  function tall(C) { return C.tall || (C.auto || (C.auto = C.keys.map((k) => { const q = k.slice(); q[1] *= 0.8; if (q[4] !== undefined) q[4] *= 0.45; if (q[6] > 0) q[6] *= 0.35; if (S.portrait) { q[1] *= 0.7; q[4] = 0; } q[7] = Math.min(98, (k[7] ?? 60) * 1.28); return q; }))); }
  function camUpdate() {
    if (!S) return;
    const C = S.cam, t = clockT, u = clamp((t - (S.pre || 0)) / S.dur), q = trackAt(t), F = C.fix !== undefined ? trackAt(C.fix) : q;
    const K = TALL ? tall(C) : C.keys, v = (j) => catmull(K, u, j), D = [0, 1.2, -5, 0, 1.2, 0, 60, 0];
    const g = (j) => (K[0][j] === undefined ? D[j - 1] : v(j));
    const pos = (o, s, y, a, out) => { const fx = Math.sin(o.h), fz = Math.cos(o.h); return out.set(o.x - fz * s + fx * a, o.y + y, o.z + fx * s + fz * a); };
    if (C.h !== undefined) F.h = C.h;
    pos(F, g(1), g(2), g(3), _m); pos(C.lookFix ? F : q, g(4), g(5), g(6), _a);
    const sh = (C.shake ?? 0.03), T = t * (C.shakeV || 1) + (S.seed || 0);
    _m.x += N(T, 1) * sh; _m.y += N(T, 5) * sh; _m.z += N(T, 9) * sh; _a.x += N(T, 13) * sh * 1.4; _a.y += N(T, 17) * sh * 1.4;
    for (const [ti, k] of C.hits || []) if (t > ti) { const e = Math.exp(-(t - ti) * 9) * k; _m.y += Math.sin((t - ti) * 70) * e * 0.12; _a.x += Math.sin((t - ti) * 55) * e * 0.1; }
    camera.position.copy(_m); camera.up.set(0, 1, 0); camera.lookAt(_a);
    const r = g(8) || 0; if (r) camera.rotateZ(r * Math.PI / 180);
    const fov = g(7); if (Math.abs(camera.fov - fov) > 0.001) { camera.fov = fov; camera.updateProjectionMatrix(); }
    rig.tx = _a.x; rig.ty = _a.y; rig.tz = _a.z; rig.curDist = Math.max(3, _m.distanceTo(_a));
    rig.yaw = Math.atan2(_m.x - _a.x, _m.z - _a.z);
  }
  let after = 0;
  rig.update = (dt) => {
    after = dt; if (!frozen) clockT += dt; camUpdate();
    const k = Math.min(1, G.acc / dt0), t = world.time;
    for (const a of actors) {
      const p = a.p, x = lerp(a.prev.x, p.x, k), y = lerp(a.prev.y, p.y, k), z = lerp(a.prev.z, p.z, k);
      const s = a.s; s.x = x; s.y = y; s.z = z; s.facing = a.face !== undefined ? a.face : p.facing; s.vx = p.vx; s.vy = p.vy; s.vz = p.vz; s.grounded = a.fixed || p.grounded; s.glide = p.gliding || !!p.hold; s.hang = p.hang ? p.hang.phase : null; s.hangK = p.hang ? p.hang.k : 0;
      a.view.update(dt, s, a.fixed ? y : R.groundBelow(nearby.at(x, y, z), x, y + 0.05, z), t + a.i * 1.37); R.keepHat(a.view, t + a.i);
      if (a.look && a.look.trail && !a.fixed) R.trail(R.sparkles, a.look.trail, s, dt, a.acc, 1.7, t);
    }
    if (S && S.hide) view.holder.visible = false;
    if (S && S.each) S.each(clockT, api);
  };
  const world = R.world;
  const LOOK = { outfit: 'own', hat: 'none', back: 'none', trail: 'none', land: 'none', pet: 'none' };
  let actorId = 900;
  function cast(list) {
    for (const a of actors) { a.view.holder.visible = false; if (a.view.shadow) a.view.shadow.visible = false; }
    const pool = cast.pool || (cast.pool = new Map());
    actors = (list || []).map((o, i) => {
      let a = pool.get(o.hero + i);
      if (!a) {
        const id = actorId++, e = mp.remotes.ensure({ id, hero: o.hero, name: '' }); mp.remotes.map.delete(id); e.tag.remove();
        a = { view: e.view, p: R.createPlayer(0, 0, 0), s: { x: 0, y: 0, z: 0, facing: 0, vx: 0, vy: 0, vz: 0, grounded: true, hang: null, hangK: 0, glide: false }, acc: {} };
        pool.set(o.hero + i, a);
      }
      a.o = o; a.i = i; a.fixed = !!o.fixed; a.face = o.face; a.mv = (R.HEROES.find((h) => h.id === o.hero) || {}).move;
      a.look = { ...LOOK, ...o.look };
      R.wearOutfit(a.view, a.look.outfit); R.wearHat(a.view, a.look.hat); R.wearBack(a.view, a.look.back); mp.remotes.castShadows(a);
      a.view.holder.visible = true; fresh(a.view);
      if (a.view.stopCheer) a.view.stopCheer();
      return a;
    });
  }
  // a pose left from the shot before (or a number gone wrong in it) must not come along
  function fresh(v) { for (const j in v.pose) v.pose[j] = 0; Object.assign(v, { phase: 0, crouch: 0, crouchV: 0, tuck: 0, air: 0, wave: 0 }); }
  /** ready a shot: s as in shots.mjs; returns how the rehearsal went */
  function setup(s) {
    S = s; G.mode = 'practice'; R.settings.practiceSpeed = 1; R.settings.guide = false; R.settings.ghost = false; R.settings.powerups = !!s.powerups;
    R.settings.hero = s.hero || 'alex'; R.profile.hero = R.settings.hero;
    Object.assign(R.profile.look, LOOK, s.look || {}); R.syncHero();
    fresh(view); view.showGuide = false; view.stopCheer(); view.holder.visible = !s.hide;
    cast(s.cast);
    const r = rehearse(s);
    // the world settles round the place first (its light, the mist, what lives there), the hero waiting
    begin(s); frozen = true;
    for (let i = 0; i < (s.warm ?? 40); i++) go(0.1, false);
    frozen = false; begin(s);
    if (world.goalGroup) world.goalGroup.visible = false;
    if (s.cheer) view.startCheer(s.cheer);
    for (const a of actors) if (a.o.cheer) a.view.startCheer(a.o.cheer);
    if (s.fireworks) R.fireworks.show(player.x, player.y, player.z, { x: Math.sin(s.fireworks.h ?? 0), z: Math.cos(s.fireworks.h ?? 0) }, s.fireworks.dur || 6, true); else R.fireworks.clear();
    for (let t = s.pre || 0; t > 1e-6; t -= 1 / 60) go(Math.min(t, 1 / 60), false);
    return r;
  }
  const c = R.renderer.domElement;
  let mute = false;
  for (const [o, k] of [[R.renderer, 'render']]) { const f = o[k].bind(o); o[k] = (...a) => { if (!mute) f(...a); }; }
  const comp = window.__ns.composer; if (comp) { const f = comp.render.bind(comp); comp.render = (d) => { if (!mute) f(d); }; }
  /** go on by dt seconds of the game's time; seen: draw it */
  function go(dt, seen = true) { mute = !seen; if (G.state !== 'playing') G.state = 'playing'; window.__clock.tick(dt * 1000); mute = false; }
  const shot = (type = 'image/jpeg', q = 0.95) => c.toDataURL(type, q);
  const api = { R, path, cols, setup, go, shot, Bot, get bot() { return bot; }, get actors() { return actors; }, get S() { return S; }, get t() { return clockT; }, trackAt, start, entry, exit, rehearse, begin, G };
  return api;
})();
