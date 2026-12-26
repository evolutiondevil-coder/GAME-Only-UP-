// THE WAY DOWN: once a high map is climbed to the end, the hero may leap off its
// top and come down by parachute to the very start (only from the finish screen,
// only if the player asks for it; the run itself is over and saved by then).
//
// Every high map has a lane down through free air, made here: a leap off the top,
// a fall round the outside of all that was climbed, then under the canopy down to
// the start. The hero goes along the lane; the player steers across it, faster or
// slower along it, and opens the parachute (it opens by itself in good time).
// Nothing solid stands in a lane, all the way across it (test/chute.mjs).

const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** a table [[at, value], ...] (rising), read at x */
const read = (T, x) => {
  if (x <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (x - T[i - 1][0]) / (T[i][0] - T[i - 1][0]));
  return T[T.length - 1][1];
};

const soft = (T, x) => { let s = 0; for (let i = -3; i <= 3; i++) s += read(T, x + i * Math.min(12, x / 3)); return s / 7; };

// Made backwards, from the start up:
//   out: which way from the start one comes in (radians: x = cos, z = sin), or to: a
//   point one comes in over (a door, a window); run: how far straight; bend: the
//   tightest turn (its radius);
//   then round the outside: cx, cz: round what; r: how far out by the height; dir: which
//   way round; or way: points to fly over instead (the island is no tower);
//   slope: metres down for each metre along, by the height;
//   prof: how high by the metres along (the island), over: and that high over the land;
//   open: the height where the canopy opens by itself; join: how far under the top the
//   leap (vh along, up, g) has come round into the lane; leap: which way off the top (none:
//   straight for the lane); wide: how far to the side one may steer, by the metres left.
//   fall, glide: how fast (m/s) before and under the canopy.
const AIM = 150;   // (the leap goes for a place this far before the lane, along the way it goes there: a wide turn, no sharp one)
const STEER = [[0, 0.6], [14, 2.4], [60, 9], [130, 15]], INDOORS = [[0, 0.6], [14, 2.4], [50, 8], [130, 8], [170, 15]];
export const DIVES = Object.freeze({
  tower: { cx: 0, cz: 0, r: [[0, 58], [60, 52], [1000, 52]], dir: 1, out: -1, run: 18, bend: 24, slope: [[0, 0.2], [6, 0.45], [30, 0.85], [170, 0.95], [260, 2.2]], open: 215, join: 190, vh: 13, up: 7, g: 17, wide: STEER, fall: 52, glide: 15 },
  sky: { cx: 32, cz: 26, r: [[0, 112]], dir: 1, out: -0.5, run: 16, bend: 26, slope: [[0, 0.2], [6, 0.45], [30, 0.85], [170, 0.95], [260, 2.6]], open: 215, join: 290, vh: 16, up: 7, g: 17, wide: STEER, fall: 54, glide: 15 },
  volcano: { cx: 0, cz: 0, r: [[0, 214], [200, 172], [420, 142], [660, 118], [900, 104]], dir: 1, out: -1, run: 18, bend: 24, slope: [[0, 0.2], [6, 0.5], [30, 0.85], [170, 0.95], [260, 2.6]], open: 215, join: 270, vh: 21, up: 9, g: 17, wide: STEER, fall: 52, glide: 15 },
  house: { cx: 0, cz: 0, r: [[0, 165], [1000, 165]], dir: 1, to: [0, 84], run: 130, bend: 45, slope: [[0, 0.2], [6, 0.45], [24, 0.7], [170, 0.95], [260, 2.4]], open: 230, join: 310, vh: 17, up: 7, g: 17, wide: INDOORS, fall: 52, glide: 17 },
  gym: { cx: 0, cz: 0, r: [[0, 165], [1000, 165]], dir: 1, to: [40, 84], run: 130, bend: 45, slope: [[0, 0.25], [6, 0.7], [16, 1.2], [90, 1.2], [260, 2.4]], open: 250, join: 310, vh: 17, up: 12, g: 17, wide: INDOORS, fall: 52, glide: 17 },
  peak: { way: [[90, 860], [170, 480], [260, 180], [318, -80], [340, -300], [336, -420], [318, -490], [268, -533]], to: [70, 1000], run: 60, bend: 60,
    prof: [[0, 0], [44, 11], [144, 30], [344, 44], [900, 70], [1600, 300]], over: 34,
    open: 736, join: 20, leap: 0, vh: 24, up: 15, g: 16, arc: 2.5, start: [150, 330], wide: STEER, fall: 40, glide: 34 },
});
export const canDive = (map) => !!DIVES[map];

/** the lane of a map from where the hero stands (from) down to the start (land); ground(x, z): how high the land is (the island): places a metre apart, from the top on */
export function diveLane(map, from, land, ground = null) {
  const D = DIVES[map], back = [];
  // ---- up from the start: straight, then round
  let x = land.x, z = land.z, y = land.y, d = 0, i = 0, w = 0;
  let h = D.to ? Math.atan2(D.to[1] - z, D.to[0] - x) : D.out;
  const top = D.prof ? 1e9 : from.y - D.join, H = 0.5;
  while (y < top && d < 6000) {
    back.push([x, y, z]);
    let want = h;
    if (d >= D.run) {
      if (D.way) {
        while (i < D.way.length && Math.hypot(D.way[i][0] - x, D.way[i][1] - z) < 40) i++;
        if (i >= D.way.length) break;
        want = Math.atan2(D.way[i][1] - z, D.way[i][0] - x);
      } else {
        const a = Math.atan2(z - D.cz, x - D.cx), r = Math.hypot(x - D.cx, z - D.cz), R = read(D.r, y);
        want = a - D.dir * (Math.PI / 2 - clamp((R - r) / 40, -1.2, 1.2));   // (backwards: against the way round)
      }
    }
    // (a turn begins and ends softly)
    const turn = clamp(wrap(want - h) / 6, -1 / D.bend, 1 / D.bend); w += (turn - w) * 0.08; h += w * H;
    x += Math.cos(h) * H; z += Math.sin(h) * H; d += H;
    y = D.prof ? land.y + soft(D.prof, d) : y + H * read(D.slope, y - land.y);
  }
  // over the land: as high over the highest of it near by, never up again on the way down
  if (D.over && ground) {
    const E = 16, G = [];
    for (let k = 0; k < back.length; k += E) { const [ax, , az] = back[k], [bx, , bz] = back[Math.max(0, k - 1)], [qx, , qz] = back[Math.min(back.length - 1, k + 1)], l = Math.hypot(qx - bx, qz - bz) || 1; let m = -1e9; for (const o of [-16, -8, 0, 8, 16]) m = Math.max(m, ground(ax - (qz - bz) / l * o, az + (qx - bx) / l * o)); G.push(m); }
    const N = G.length, hi = G.map((_, k) => Math.max(...G.slice(Math.max(0, k - 4), k + 5)) + D.over); let run = -1e9;
    for (let k = 0; k < N; k++) { run = Math.max(run, hi[k]); hi[k] = run; }
    const even = hi.map((_, k) => { let q = 0, c = 0; for (let j = Math.max(0, k - 4); j <= Math.min(N - 1, k + 4); j++) { q += hi[j]; c++; } return q / c; });
    back.forEach((p, k) => { const j = Math.min(N - 1.001, k / E), f = Math.floor(j), e = lerp(even[f], even[f + 1], j - f); p[1] = Math.max(p[1], lerp(p[1], e, smooth(300, 700, k * H))); });
  }
  const Q = back[back.length - 1], Q1 = back[back.length - 2];
  // ---- the leap: off the top in an arc, then round into the lane
  const la = D.leap !== undefined ? D.leap : Math.atan2(Q[2] - from.z - (Q1[2] - Q[2]) * AIM, Q[0] - from.x - (Q1[0] - Q[0]) * AIM), cx = Math.cos(la), cz = Math.sin(la), pts = [];
  const T0 = D.arc || 1.7;
  for (let t = 0; t < T0; t += 0.02) pts.push([from.x + cx * D.vh * t, from.y + D.up * t - D.g * t * t / 2, from.z + cz * D.vh * t]);
  const A = pts[pts.length - 1], va = [cx * D.vh, D.up - D.g * T0, cz * D.vh], vl = Math.hypot(...va), q = [Q1[0] - Q[0], Q1[1] - Q[1], Q1[2] - Q[2]], ql = Math.hypot(...q), L = Math.hypot(Q[0] - A[0], Q[1] - A[1], Q[2] - A[2]);
  for (let k = 1; k < 200; k++) {
    const t = k / 200, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = -2 * t3 + 3 * t2, e = t3 - t2;
    pts.push([0, 1, 2].map((j) => a * A[j] + b * va[j] / vl * L + c * Q[j] + e * q[j] / ql * L));
  }
  for (let k = back.length - 1; k >= 0; k--) pts.push(back[k]);
  // ---- soft all along (both ends stay where they are), then a metre from place to place
  const n = pts.length, S = pts.map((p) => p.slice());
  for (let pass = 0; pass < 2; pass++) for (let k = 40; k < n - 1; k++) { const m = Math.min(12, n - 1 - k); for (let j = 0; j < 3; j++) { let s = 0; for (let o = -m; o <= m; o++) s += pts[k + o][j]; S[k][j] = s / (2 * m + 1); } if (k === n - 2) for (let u = 40; u < n - 1; u++) pts[u] = S[u].slice(); }
  const X = [pts[0][0]], Y = [pts[0][1]], Z = [pts[0][2]];
  let px = X[0], py = Y[0], pz = Z[0], left = 1;
  for (let k = 1; k < n; k++) {
    let [ax, ay, az] = pts[k], l = Math.hypot(ax - px, ay - py, az - pz);
    while (l >= left) { const f = left / l; px += (ax - px) * f; py += (ay - py) * f; pz += (az - pz) * f; X.push(px); Y.push(py); Z.push(pz); l -= left; left = 1; }
    left -= l; px = ax; py = ay; pz = az;
  }
  X.push(land.x); Y.push(land.y); Z.push(land.z);
  return { X, Y, Z, n: X.length, len: X.length - 1, D, land };
}

/** the place s metres down the lane, which way it goes there (tx, ty, tz), its heading (as the hero faces) and how far to the side one may be */
export function laneAt(Ln, s, o = {}) {
  const { X, Y, Z, n } = Ln, k = clamp(s, 0, n - 1.001), i = Math.floor(k), f = k - i, a = Math.max(0, i - 2), b = Math.min(n - 1, i + 3);
  o.x = lerp(X[i], X[i + 1], f); o.y = lerp(Y[i], Y[i + 1], f); o.z = lerp(Z[i], Z[i + 1], f);
  let tx = X[b] - X[a], ty = Y[b] - Y[a], tz = Z[b] - Z[a]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
  o.tx = tx; o.ty = ty; o.tz = tz; o.h = Math.atan2(tx, tz);
  const [w0, w1] = Ln.D.start || [0, 90];
  o.w = Math.min(read(Ln.D.wide, Ln.len - s), smooth(w0, w1, s) * 15);
  return o;
}

// the hero stands and turns to the edge; how long after touching down the results come back
const READY = 1.15, HOME = 2.1;

/** One jump from the top to the start (nothing drawn here): step() moves it on by the
 *  stick (x: to the side, y: faster or slower) and the jump button (opens the parachute). */
export class Dive {
  constructor(map, from, land, ground = null, facing = 0) {
    this.lane = diveLane(map, from, land, ground); this.D = this.lane.D; this.land = land; this.from = from;
    this.phase = 'ready'; this.t = 0; this.s = 0; this.u = 0; this.uv = 0; this.open = false; this.alt = from.y - land.y; this.bank = 0; this.events = [];
    this.v = Math.hypot(this.D.vh, this.D.up); this.p = laneAt(this.lane, 0);
    this.facing = facing; this.x = from.x; this.y = from.y; this.z = from.z; this.vx = this.vy = this.vz = 0; this.k = 0; this.fall = 0;
  }
  /** how far still to the start (m along the lane) */
  get left() { return this.lane.len - this.s; }
  step(dt, mx = 0, my = 0, jump = false) {
    const D = this.D, L = this.lane; this.t += dt; this.events.length = 0;
    const turn = (to, k) => { this.facing += wrap(to - this.facing) * (1 - Math.exp(-dt * k)); };
    if (this.phase === 'ready') {
      turn(this.p.h, 5);
      if (this.t >= READY) { this.phase = 'air'; this.t = 0; this.events.push('leap'); }
      return this;
    }
    if (this.phase === 'land') { this.vx = this.vy = this.vz = 0; this.bank *= Math.exp(-dt * 8); if (this.t >= HOME) this.phase = 'done'; return this; }
    if (this.phase === 'done') return this;
    const p = this.p, left = L.len - this.s;
    if (!this.open && ((jump && this.t > 0.9) || p.y - this.land.y < D.open)) { this.open = true; this.openT = this.t; this.events.push('open'); }
    // how fast along the lane: falling, the pull of the earth against the air (its top speed: fall);
    // under the canopy at its own pace (opened high up: a little quicker till it is lower), gently at the very end
    if (!this.open) { const top = D.fall * (1 + 0.16 * my); this.v += (D.g * -p.ty - D.g * 0.94 * (this.v / top) * Math.abs(this.v / top)) * dt; this.v = Math.max(8, this.v); }
    else { const hi = Math.max(0, Math.min(1, (p.y - this.land.y - D.open) / 250)), want = Math.min(D.glide * (1 + 0.9 * hi) * (1 + (my > 0 ? 0.6 : 0.4) * my), 4.6 + left * 0.42); this.v += (want - this.v) * (1 - Math.exp(-dt * 1.9)); }
    this.s = Math.min(L.len, this.s + this.v * dt);
    laneAt(L, this.s, p);
    // to the side: as far as there is room
    const side = this.open ? 11 : 15, want = mx * side; this.uv += (want - this.uv) * (1 - Math.exp(-dt * 2.6));
    this.u += this.uv * dt;
    const over = Math.abs(this.u) - p.w; if (over > 0) { const s = Math.sign(this.u); this.u = s * p.w; if (this.uv * s > 0) this.uv *= Math.exp(-dt * 12); }
    // (the right hand of who looks along the lane)
    const rx = -Math.cos(p.h), rz = Math.sin(p.h), x = p.x + rx * this.u, y = p.y, z = p.z + rz * this.u, q = 1 / Math.max(dt, 1e-4);
    this.vx = (x - this.x) * q; this.vy = (y - this.y) * q; this.vz = (z - this.z) * q; this.x = x; this.y = y; this.z = z;
    this.alt = Math.max(0, y - this.land.y);
    const was = this.facing; turn(p.h - Math.atan2(this.uv, Math.max(9, this.v * 0.6)) * 0.8, this.open ? 4 : 5);
    const lean = clamp(-wrap(this.facing - was) * q * 0.32 + this.uv * 0.012, -0.55, 0.55); this.bank += (lean - this.bank) * (1 - Math.exp(-dt * 5));
    // (belly to the ground once he falls fast; under the canopy upright again)
    const dive = this.open ? 0 : smooth(0.35, 1.25, this.t); this.fall += (dive - this.fall) * (1 - Math.exp(-dt * (this.open ? 6 : 9)));
    if (this.s >= L.len - 0.02) { this.phase = 'land'; this.t = 0; this.open = false; this.events.push('land'); }
    return this;
  }
  /** how the camera should stand: its height over him, how far off, where it looks (metres over the feet) */
  camera(o = {}) {
    const air = this.phase === 'air', a = air ? this.fall : 0, b = air && this.open ? 1 : 0;
    o.pitch = 0.24 + 0.5 * a + b * (0.04 + 1.1 * Math.max(0, -this.p.ty - 0.55)); o.far = 1 + 0.3 * a + 0.95 * b; o.up = 1.5 * b; return o;
  }
}
