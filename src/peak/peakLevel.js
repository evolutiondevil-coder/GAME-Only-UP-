// FROM THE SEA TO THE SUMMIT: the way. Eight stretches, each with steps of its
// own kind and a way of moving of its own:
//   the bay: boats, buoys, rafts, a lighthouse to climb round, whales that
//     throw you on with their spout, the pier;
//   the beach: sand to run on, castles, parasols that spring, stones the waves
//     come over;
//   the river in the meadows: stepping stones, a mill wheel, hay on rafts;
//   the forest: mushrooms, boughs, swings, a giant tree to climb round;
//   the gorge: columns of basalt, catwalks, wet stones, vapour that lifts you;
//   the high mountain: boulders, huts, gondolas, wild goats;
//   the clouds: clouds that give way, rainbows to walk over, balloons;
//   the snow: ice, a frozen pillar, a chairlift, and the spring on the top.
// Between the steps lie paths on firm ground (peakCourse.js: land), with marks
// to run over and things to jump over. Built from a fixed seed like the other
// maps; every swing, cable and throw is laid out by flying the hero along it
// with the game's own physics.
import { mulberry32 } from '../rng.js';
import { PAT, TAU, PHYS } from '../config.js';
import { collider, extentAlong, boundOf, cursorOf, thinCheckpoints, layDeck } from '../level.js';
import { createPlayer, placePlayer, stepPlayer, footprintHit, setBounds, setHolds, setLand } from '../physics.js';
import { PEAK } from './peakConfig.js';
import { PeakCourse, ZONES, PATHS, S_END, peakZoneAt, SEA, BEACH, MEADOW, FOREST, ROCKS, CLOUDS, SNOW } from './peakCourse.js';
import { deckOf } from './boats.js';
import { Holds, cableY } from '../jungle/jungleHolds.js';

const J = PEAK, HEADROOM = 2.4, D2R = Math.PI / 180;
export { S_END };

// The kinds of steps. c: [r0, r1] a round one; b: [hx0, hx1, hz0, hz1] a long
// one (hz along the way); at: [lowest, highest] top over the water; as: what
// it does; t: how thick (none: it stands on the bottom); small: aim well.
const T = {
  // ---- the bay
  rowboat: { b: [0.80, 0.88, 1.7, 2.0], at: [0.4, 1.0], as: 'float', t: 0.3 },
  buoy: { c: [0.86, 0.98], at: [0.35, 1.2], as: 'float', t: 0.35, small: 1 },
  pontoon: { b: [1.3, 1.6, 1.4, 1.8], at: [0.3, 1.0], as: 'float', t: 0.25 },
  raft: { b: [1.2, 1.4, 1.2, 1.5], at: [0.4, 1.1], as: 'float', t: 0.25 },
  sup: { b: [0.52, 0.58, 1.7, 2.0], at: [0.25, 0.7], as: 'float', t: 0.12, small: 1 },
  box: { b: [1.1, 1.2, 2.0, 2.5], at: [0.6, 1.7], as: 'float', t: 0.6 },
  pile: { c: [0.84, 0.98], at: [0.8, 6], small: 1 },
  searock: { c: [1.2, 1.6], at: [0.6, 3.6] },
  dock: { b: [1.3, 1.6, 1.5, 2.0], at: [0.9, 6], t: 0.2 },
  ring: { c: [1.1, 1.25], at: [0.35, 1.4], as: 'bounce', t: 0.2 },
  // ---- the beach
  castle: { c: [1.05, 1.35], at: [0.7, 4.2] },
  castlew: { b: [1.0, 1.3, 1.4, 1.8], at: [0.7, 2.6] },
  lounger: { b: [0.62, 0.68, 1.15, 1.3], at: [0.4, 1.3], t: 0.12, small: 1 },
  guard: { b: [1.15, 1.35, 1.15, 1.35], at: [1.9, 5], t: 0.15 },
  bar: { b: [1.6, 2.0, 1.6, 2.0], at: [2.3, 5], t: 0.2 },
  surf: { b: [0.5, 0.55, 1.6, 1.9], at: [0.6, 2.2], t: 0.1, small: 1 },
  drift: { b: [0.5, 0.58, 1.9, 2.5], at: [0.5, 2.2], t: 0.35 },
  parasol: { c: [1.2, 1.4], at: [1.6, 3.4], as: 'bounce', t: 0.15 },
  ball: { c: [0.95, 1.1], at: [0.9, 2.2], as: 'bounce', t: 0.9 },
  matt: { b: [0.78, 0.88, 1.3, 1.5], at: [0.3, 0.8], as: 'float', t: 0.15 },
  pedalo: { b: [0.95, 1.05, 1.3, 1.5], at: [0.6, 1.4], as: 'float', t: 0.4 },
  tide: { c: [1.15, 1.4], at: [0.4, 1.1], as: 'dive' },
  shell: { c: [1.1, 1.4], at: [0.5, 1.9] },
  // ---- the river in the meadows
  stone: { c: [1.1, 1.45], at: [0.4, 3.0] },
  hay: { c: [1.15, 1.35], at: [0.9, 2.2], as: 'float', t: 0.55 },
  jetty: { b: [1.1, 1.4, 1.4, 1.8], at: [0.7, 5], t: 0.18 },
  willow: { c: [0.95, 1.2], at: [0.5, 2.8] },
  lily: { c: [1.15, 1.4], at: [0.2, 0.6], as: 'sink', t: 0.06 },
  flolog: { b: [0.5, 0.58, 2.0, 2.7], at: [0.35, 1.2], as: 'float', t: 0.35 },
  wagon: { b: [1.0, 1.15, 1.6, 1.9], at: [1.1, 2.6], t: 0.2 },
  weir: { b: [1.5, 1.8, 0.8, 1.0], at: [0.7, 3.4] },
  timber: { b: [0.75, 0.85, 1.3, 1.5], at: [0.35, 1.3], as: 'cart', t: 0.3 },
  // ---- the forest
  stump: { c: [1.0, 1.3], at: [0.5, 4.0] },
  log: { b: [0.52, 0.6, 2.2, 3.0], at: [0.8, 8], t: 0.4 },
  shroom: { c: [1.15, 1.5], at: [0.8, 7], t: 0.3 },
  shroomb: { c: [1.1, 1.3], at: [0.8, 4.5], as: 'bounce', t: 0.3 },
  bough: { b: [0.5, 0.57, 2.1, 2.8], at: [2.0, 10], t: 0.3 },
  treedeck: { c: [1.6, 1.9], at: [2.0, 10], t: 0.18 },
  mossrock: { c: [1.25, 1.6], at: [0.5, 4.2] },
  rotten: { c: [1.1, 1.3], at: [0.6, 7], as: 'crumble', t: 0.3 },
  swinglog: { b: [0.52, 0.58, 1.6, 2.0], at: [1.6, 9], as: 'swing', t: 0.28 },
  nest: { c: [1.1, 1.3], at: [2.4, 10], t: 0.3 },
  // ---- the gorge
  basalt: { c: [1.0, 1.35], at: [0.6, 9] },
  crag: { c: [1.3, 1.7], at: [0.6, 9] },
  wet: { c: [1.15, 1.4], at: [0.5, 4.5], slip: 0.5 },
  catwalk: { b: [0.85, 1.0, 1.6, 2.1], at: [1.2, 10], t: 0.16 },
  iron: { b: [1.1, 1.3, 1.1, 1.4], at: [1.2, 10], t: 0.12 },
  jam: { b: [1.2, 1.5, 1.2, 1.6], at: [0.4, 1.8], as: 'float', t: 0.4 },
  whirl: { c: [1.55, 1.85], at: [0.6, 8], as: 'spin', t: 0.2 },
  arch: { b: [0.62, 0.72, 2.2, 3.0], at: [1.8, 9], t: 0.5 },
  // ---- the high mountain
  boulder: { c: [1.2, 1.6], at: [0.6, 9] },
  cairn: { c: [0.85, 1.0], at: [0.6, 5], small: 1 },
  slab: { b: [1.2, 1.5, 1.4, 1.9], at: [0.8, 10], t: 0.35 },
  hut: { b: [1.7, 2.1, 1.7, 2.1], at: [2.6, 8], t: 0.2 },
  scree: { c: [1.15, 1.35], at: [0.8, 9], as: 'crumble', t: 0.35 },
  trough: { b: [0.6, 0.68, 1.4, 1.8], at: [0.5, 3], t: 0.5 },
  rung: { b: [0.9, 1.1, 0.9, 1.2], at: [1, 10], t: 0.12 },
  // ---- the clouds
  cloud: { c: [1.55, 1.95], as: 'sink', t: 0.45 },
  puff: { c: [1.5, 1.85], t: 0.45 },
  grey: { c: [1.4, 1.7], as: 'crumble', t: 0.45 },
  drop: { c: [0.9, 1.05], t: 0.7, small: 1 },
  flake: { c: [1.65, 1.9], as: 'spin', t: 0.14 },
  basket: { b: [1.05, 1.15, 1.05, 1.15], as: 'float', t: 0.5 },
  kite: { b: [1.1, 1.3, 1.1, 1.3], as: 'swing', t: 0.12 },
  // ---- the snow
  floe: { c: [1.25, 1.6], at: [0.6, 8], slip: 0.5 },
  snowrock: { c: [1.25, 1.65], at: [0.6, 8] },
  icicle: { c: [0.88, 1.02], at: [0.8, 7], small: 1 },
  crystal: { c: [1.05, 1.25], at: [0.8, 8] },
  cornice: { b: [1.2, 1.4, 1.3, 1.6], at: [0.8, 8], as: 'crumble', t: 0.4 },
  snowball: { c: [1.15, 1.35], at: [0.8, 5] },
  icebeam: { b: [0.58, 0.66, 2.0, 2.7], at: [1, 8], slip: 0.55, t: 0.35 },
  cushion: { c: [1.15, 1.35], at: [0.8, 5], as: 'bounce', t: 0.4 },
  sled: { b: [0.7, 0.8, 1.3, 1.5], at: [0.8, 3], as: 'cart', t: 0.25 },
  // ---- on every stretch
  checkpoint: { c: [2.3, 2.3], t: 0.35 },
  launch: { c: [1.8, 2.1], t: 0.3 },
  goal: { c: [4.2, 4.2] },
};

export const PEAK_ZONES = [
  { key: 'p1', gap: [1.45, 2.15], types: [['rowboat', 4], ['buoy', 2.5], ['pontoon', 3], ['raft', 2.5], ['sup', 1.5], ['box', 2], ['pile', 2], ['searock', 2.5], ['dock', 2.5], ['ring', 1.2]] },
  { key: 'p2', gap: [1.45, 2.15], types: [['castle', 4], ['castlew', 2], ['lounger', 2], ['guard', 1.6], ['bar', 1.6], ['surf', 1.6], ['drift', 2], ['parasol', 2.2], ['ball', 1], ['matt', 1.6], ['pedalo', 1.6], ['tide', 2], ['shell', 1.8]] },
  { key: 'p3', gap: [1.45, 2.2], types: [['stone', 4], ['hay', 2.6], ['jetty', 2.6], ['willow', 1.6], ['lily', 1.6], ['flolog', 2], ['wagon', 1.6], ['weir', 2], ['timber', 1.6]] },
  { key: 'p4', gap: [1.45, 2.2], types: [['stump', 2.6], ['log', 3], ['shroom', 3.4], ['shroomb', 1.8], ['bough', 2.4], ['treedeck', 2], ['mossrock', 2.4], ['rotten', 1.4], ['swinglog', 1.8], ['nest', 1.4]] },
  { key: 'p5', gap: [1.45, 2.2], types: [['basalt', 3.6], ['crag', 2.4], ['wet', 2], ['catwalk', 3], ['iron', 1.6], ['jam', 1.6], ['whirl', 1.6], ['arch', 2]] },
  { key: 'p6', gap: [1.45, 2.2], types: [['boulder', 3.6], ['cairn', 1.6], ['slab', 3], ['hut', 1.8], ['scree', 2], ['trough', 1.4], ['rung', 2]] },
  { key: 'p7', gap: [1.4, 2.1], types: [['cloud', 3.6], ['puff', 3], ['grey', 2], ['drop', 2], ['flake', 1.8], ['basket', 2.2], ['kite', 1.6]] },
  { key: 'p8', gap: [1.4, 2.1], types: [['floe', 2.8], ['snowrock', 3], ['icicle', 1.8], ['crystal', 2.4], ['cornice', 2], ['snowball', 1.6], ['icebeam', 2], ['cushion', 1.4], ['sled', 1.2]] },
];
// what may always stand: a plain step for each stretch (by height)
const PLAIN = [['searock', 'dock', 'pile'], ['castle', 'shell', 'guard'], ['stone', 'jetty'], ['mossrock', 'stump', 'treedeck'], ['crag', 'basalt'], ['boulder', 'slab'], ['puff'], ['snowrock', 'crystal']];
const LOOSE = new Set(['bounce', 'cart', 'spin', 'crumble', 'sink', 'dive', 'swing']);
// marks and hurdles on the paths
const HURDLE = [null, ['hdrift', 'hcastle'], ['hfence', 'hhay'], ['hlog', 'hroot'], ['hrock'], ['hwall', 'hlog'], null, ['hsnow', 'hice']];
export const PEAK_STATIC = new Set([...Object.keys(T).filter((k) => !T[k].as && k !== 'goal'), 'mark', 'landing', 'gallery', 'pier']);
export const WALKED = new Set(['mark', ...HURDLE.flat().filter(Boolean)]);

// The set pieces of each stretch in the order they come round. They are laid
// in the parts of the way that go over the water, one about every 90 m.
const PIECES = [
  [{ k: 'ferry' }, { k: 'throw' }, { k: 'bridge', len: 13 }, { k: 'tower', H: 11.5 }, { k: 'ferry' }, { k: 'throw' }, { k: 'bridge', len: 15 }, { k: 'zip', len: 34, drop: 2.6 }, { k: 'throw' }],
  [{ k: 'springs', n: 3 }, { k: 'ferry' }, { k: 'bridge', len: 13 }, { k: 'springs', n: 2 }, { k: 'swing', n: 1 }, { k: 'zip', len: 32, drop: 2.2 }],
  [{ k: 'bridge', len: 14 }, { k: 'mill' }, { k: 'swing', n: 1 }, { k: 'ferry' }, { k: 'bridge', len: 16 }, { k: 'mill' }, { k: 'zip', len: 32, drop: 2.2 }, { k: 'swing', n: 2 }],
  [{ k: 'swing', n: 2 }, { k: 'springs', n: 3 }, { k: 'tower', H: 11.5 }, { k: 'bridge', len: 16 }, { k: 'swing', n: 3 }, { k: 'zip', len: 36, drop: 2.6 }, { k: 'bridge', len: 14 }, { k: 'springs', n: 2 }, { k: 'swing', n: 2 }],
  [{ k: 'vapour', H: 6.5 }, { k: 'bridge', len: 17 }, { k: 'throw' }, { k: 'swing', n: 1 }, { k: 'vapour', H: 7 }, { k: 'zip', len: 36, drop: 2.4 }, { k: 'bridge', len: 15 }],
  [{ k: 'ferry' }, { k: 'throw' }, { k: 'bridge', len: 15 }, { k: 'zip', len: 36, drop: 2.4 }, { k: 'ferry' }, { k: 'swing', n: 1 }, { k: 'throw' }],
  [{ k: 'balloon', H: 7 }, { k: 'rainbow' }, { k: 'vapour', H: 6.5 }, { k: 'throw' }, { k: 'rainbow' }, { k: 'ferry' }, { k: 'swing', n: 2 }, { k: 'balloon', H: 7.5 }, { k: 'throw' }, { k: 'rainbow' }, { k: 'zip', len: 40, drop: 2.6 }, { k: 'vapour', H: 7 }],
  [{ k: 'tower', H: 11.5 }, { k: 'ferry' }, { k: 'bridge', len: 14 }, { k: 'springs', n: 2 }, { k: 'throw' }, { k: 'ferry' }, { k: 'zip', len: 34, drop: 2.2 }, { k: 'bridge', len: 13 }],
];
const PIER_S = ZONES[BEACH].s0 - 50;
function planPieces() {
  const out = [];
  for (let z = 0; z < ZONES.length; z++) {
    const s0 = ZONES[z].s0, s1 = z + 1 < ZONES.length ? ZONES[z + 1].s0 : S_END - 40, list = PIECES[z];
    // the stretches without a path
    const free = [];
    let a = s0 + (z === SEA ? 40 : 8);
    for (const p of PATHS) { if (p.zone !== z) continue; if (p.s0 - 22 > a) free.push([a, p.s0 - 22]); a = p.s1 + 10; }
    const end = z === SEA ? PIER_S - 25 : s1 - 14;
    if (end > a) free.push([a, end]);
    let k = 0;
    for (const [u, v] of free) {
      const n = Math.floor((v - u) / 82);
      for (let i = 0; i < n; i++) out.push({ ...list[k++ % list.length], zone: z, s: Math.round(u + ((v - u) * (i + 0.16)) / n), lim: Math.round(u + ((v - u) * (i + 1)) / n) });
    }
  }
  out.push({ k: 'pier', zone: SEA, s: PIER_S, lim: PIER_S + 60 });
  for (const p of PATHS) out.push({ k: 'path', zone: p.zone, s: p.s0, p });
  return out.sort((x, y) => x.s - y.s);
}

function bound(c) {
  const b = boundOf(c);
  if (c.kind === 'sway') b.r += Math.abs(c.swayA) + 0.05;
  if (c.kind === 'dive' || c.kind === 'sink') b.y0 -= 2;
  if (c.foot !== undefined) b.y0 = Math.min(b.y0, c.foot);   // (what holds it up)
  if (c.kind === 'lift') { b.r = Math.max(b.r, c.fr + 0.2); b.y1 = Math.max(b.y1, c.fy1 + HEADROOM); }
  if (c.kind === 'boost') b.y1 += 1.5;
  return b;
}

// The game uses one fixed layout (PEAK.SEED, checked by test/reach.mjs);
// should a change ever make it fail to build, the next seeds are tried.
export function generatePeak(opts = {}) {
  const t0 = Date.now();
  let err;
  for (let k = 0; k < 6; k++) {
    try {
      const L = buildPeak((J.SEED + k * 0x9e37) >>> 0, opts);
      L.genMs = Date.now() - t0; L.seedTry = k;
      return L;
    } catch (e) {
      err = err || e;
      if (opts.verbose) console.log('peak seed', k, e.message);
    } finally { setHolds(null); setBounds(null); setLand(null); }
  }
  throw err;
}

const NOBOUNDS = () => {};
// Fly a bot along a set piece with the game's physics: run from `from` along
// (ux, uz), jump at the edge; on a rope let go once it has swung `thr` forward
// (the stick held forward all the while, as a player does); on a cable ride it.
function flyBot(holds, cols, from, ux, uz, thr, o = {}) {
  setHolds(holds); setBounds(NOBOUNDS); setLand(null);
  const top = from.y + from.hy;
  const p = createPlayer(from.x, top, from.z);
  placePlayer(p, from.x, top, from.z);
  const inp = { mx: 0, mz: 0, jumpPressed: false, jumpHeld: false };
  const all = [], after = [], caught = [];
  let jumped = false, t = 0, released = 0, zipped = false;
  const stick = o.stick === undefined ? 1 : o.stick, low = o.low === undefined ? -Infinity : o.low;
  while (t < (o.maxT || 8)) {
    const k = caught.length || zipped ? stick : 1;
    inp.mx = ux * k; inp.mz = uz * k;
    if (p.hold) {
      if (p.hold.kind === 'swing' && p.hold.w > 0 && p.hold.th >= thr && p.hold.t > 0.13) inp.jumpPressed = true;
      if (p.hold.kind === 'zip') { inp.mx = 0; inp.mz = 0; }
    } else if (p.grounded && !jumped && !o.walk) {
      if (!footprintHit(p.ground, p.x + ux * 0.25, p.z + uz * 0.25, 0)) { inp.jumpPressed = true; jumped = true; }
    }
    inp.jumpHeld = jumped;
    stepPlayer(p, inp, cols, PHYS.DT);
    t += PHYS.DT;
    for (const e of p.events) {
      if (e.t === 'catch') caught.push(e.r.id);
      if (e.t === 'zipOn') { zipped = true; jumped = true; }
      if (e.t === 'swingOff' || e.t === 'zipOff') { released++; after.length = 0; }
    }
    const pt = { x: p.x, y: p.y, z: p.z, vy: p.vy, hold: !!p.hold };
    all.push(pt);
    if (!p.hold) after.push(pt);
    if (p.grounded && (jumped || zipped) && p.ground !== from) break;
    if (p.y < low) break;
  }
  setHolds(null); setBounds(null);
  return { all, after, caught, released, zipped, p };
}
// where a flight comes down through the height y: { x, z } or null
function landAt(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (b.vy <= 0 && a.y >= y && b.y < y) {
      const k = (a.y - y) / Math.max(1e-6, a.y - b.y);
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, i };
    }
  }
  return null;
}
// Two wide static boxes, or a box and a circle, whose round bounds meet: is
// there a gap of half a metre between the shapes themselves?
function boxesApart(a, b, m) {
  const A = [[Math.cos(a.yaw), -Math.sin(a.yaw)], [Math.sin(a.yaw), Math.cos(a.yaw)]], B = [[Math.cos(b.yaw), -Math.sin(b.yaw)], [Math.sin(b.yaw), Math.cos(b.yaw)]];
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const [ux, uz] of [...A, ...B]) {
    const ra = a.hx * Math.abs(A[0][0] * ux + A[0][1] * uz) + a.hz * Math.abs(A[1][0] * ux + A[1][1] * uz);
    const rb = b.hx * Math.abs(B[0][0] * ux + B[0][1] * uz) + b.hz * Math.abs(B[1][0] * ux + B[1][1] * uz);
    if (Math.abs(dx * ux + dz * uz) >= ra + rb + m) return true;
  }
  return false;
}
function shapesClear(p, c) {
  const still = (q) => q.shape === 'box' && !q.dynamic;
  const test = (box, o) => {
    const dx = o.x - box.x, dz = o.z - box.z, cs = Math.cos(box.yaw), sn = Math.sin(box.yaw);
    const ex = Math.max(0, Math.abs(cs * dx - sn * dz) - box.hx), ez = Math.max(0, Math.abs(sn * dx + cs * dz) - box.hz), r = o.r + 0.5;
    return ex * ex + ez * ez >= r * r;
  };
  if (still(p) && still(c)) return boxesApart(p, c, 0.5);
  return (still(p) && test(p, c.bnd)) || (still(c) && test(c, p.bnd || bound(p)));
}

function buildPeak(seed, opts) {
  const rnd = mulberry32(seed), rr = (a, b) => a + (b - a) * rnd();
  const course = new PeakCourse();
  const cols = [], checkpoints = [], path = [], ropes = [], zips = [], bridgeList = [], idols = [], air = [], fields = [];
  const feat = { bridges: bridgeList, towers: [], ferries: [], balloons: [], mills: [], rainbows: [], throws: [], vapours: [], piers: [] };
  const problems = [], sOf = (x, z) => course.project(x, z).s;

  // ------------------------------------------------------------ what stands where (a coarse grid)
  const CG = 12, grid = new Map(), gk = (i, j) => i * 100003 + j;
  const cellsOf = (b, fn) => { for (let i = Math.floor((b.x - b.r - 0.6) / CG); i <= Math.floor((b.x + b.r + 0.6) / CG); i++) for (let j = Math.floor((b.z - b.r - 0.6) / CG); j <= Math.floor((b.z + b.r + 0.6) / CG); j++) fn(gk(i, j)); };
  const add = (c) => {
    c.id = cols.length; c.bnd = c.bnd || bound(c); cols.push(c);
    if (c.kind !== 'ground') cellsOf(c.bnd, (k) => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); });
    return c;
  };
  const drop = (n) => { while (cols.length > n) { const c = cols.pop(); cellsOf(c.bnd, (k) => { const l = grid.get(k), i = l.lastIndexOf(c); if (i >= 0) l.splice(i, 1); }); } };
  const around = (b) => { const out = new Set(); cellsOf(b, (k) => { for (const c of grid.get(k) || []) out.add(c); }); return out; };

  add(collider({ shape: 'box', hx: 3000, hy: 0.5, hz: 3000, x: 0, y: -80, z: 0, kind: 'ground', pattern: PAT.NONE, render: false }));

  // ------------------------------------------------------------ the air the hero flies through (kept clear)
  const AG = 6, airCells = new Map();
  const reserve = (pts) => {
    for (let k = 0; k < pts.length; k += 3) {
      const q = pts[k], key = gk(Math.floor(q.x / AG), Math.floor(q.z / AG));
      if (!airCells.has(key)) airCells.set(key, []);
      airCells.get(key).push(q);
      if (k % 12 === 0) air.push({ x: q.x, z: q.z, r: 1.2 });
    }
  };
  const hitsAir = (b) => {
    for (let i = Math.floor((b.x - b.r - 1) / AG); i <= Math.floor((b.x + b.r + 1) / AG); i++) for (let j = Math.floor((b.z - b.r - 1) / AG); j <= Math.floor((b.z + b.r + 1) / AG); j++) {
      for (const q of airCells.get(gk(i, j)) || []) {
        if (q.y + PHYS.HEIGHT + 0.2 < b.y0 || q.y > b.y1 - HEADROOM + 0.4) continue;
        const dx = q.x - b.x, dz = q.z - b.z, rq = b.r + 0.6;
        if (dx * dx + dz * dz < rq * rq) return true;
      }
    }
    return false;
  };
  // do the points of a new flight pass through anything already there, or the ground?
  const airBlocked = (pts, skip) => {
    for (let k = 0; k < pts.length; k += 3) {
      const q = pts[k];
      for (const c of around({ x: q.x, z: q.z, r: 0.5 })) {
        if (skip.has(c.id)) continue;
        const o = c.bnd;
        if (q.y + PHYS.HEIGHT + 0.1 < o.y0 || q.y > o.y1 - HEADROOM + 0.15) continue;
        const dx = q.x - o.x, dz = q.z - o.z, rq = o.r + 0.45;
        if (dx * dx + dz * dz < rq * rq) return true;
      }
      if (k % 9 === 0 && q.y < course.height(q.x, q.z) + 0.5) return true;
    }
    return false;
  };

  // ------------------------------------------------------------ the start: a deck by the buoys, out in the bay
  const f0 = course.frame(0), startTop = course.way(0);
  const footAt = (x, z) => { const p = course.project(x, z); return course.near(p.s, p.d, x, z) - 0.7; };
  const start = (() => {
    const y0 = footAt(f0.x, f0.z);
    return add(collider({ shape: 'cyl', r: 3.2, hy: (startTop - y0) / 2, x: f0.x, y: (startTop + y0) / 2, z: f0.z, kind: 'checkpoint', type: 'start', cp: 0, zone: 0, pattern: PAT.CHECK }));
  })();
  checkpoints.push({ id: start.id, x: start.x, y: startTop, z: start.z, zone: 0, nx: 0, nz: 0 });
  path.push({ ids: [start.id], type: 'checkpoint', entry: start.id, exit: start.id });

  let cur = cursorOf(start), curIds = new Set([start.id]);
  let prevLoose = false, afterBounce = false, steps = 0, cpNextS = J.CP_EVERY, lastTypes = [];

  const conflicts = (parts) => {
    for (const p of parts) {
      const b = p.bnd || (p.bnd = bound(p));
      for (const c of around(b)) {
        if (curIds.has(c.id)) continue;
        const o = c.bnd;
        if (b.y0 >= o.y1 || o.y0 >= b.y1) continue;
        const dx = b.x - o.x, dz = b.z - o.z, rq = b.r + o.r + 0.5;
        if (dx * dx + dz * dz < rq * rq && !shapesClear(p, c)) return true;
      }
      if (hitsAir(b)) return true;
    }
    return false;
  };
  // keep: the step before the next one stays the start of its jump (a mark on a path)
  const commit = (parts, type, cursor, entry, exit, extra) => {
    for (const p of parts) { if (!p.type) p.type = type; add(p); }
    const ids = parts.map((p) => p.id);
    path.push(Object.assign({ ids, type, entry: entry ? entry.id : ids[0], exit: exit ? exit.id : ids[ids.length - 1] }, extra || {}));
    prevLoose = LOOSE.has((T[type] || {}).as);
    afterBounce = parts[parts.length - 1].kind === 'bounce';
    cur = cursor; curIds = new Set(ids);
    lastTypes = [type, lastTypes[0], lastTypes[1]];
    if (path.length > 9000) throw new Error('peak too long');
    return parts;
  };
  const markCheckpoint = (c) => {
    c.kind = 'checkpoint'; c.pattern = PAT.CHECK; c.cp = checkpoints.length;
    checkpoints.push({ id: c.id, x: c.x, y: c.y + c.hy, z: c.z, zone: c.zone, nx: 0, nz: 0 });
  };
  const snap = () => ({ cur, curIds, prevLoose, afterBounce, ncols: cols.length, ncp: checkpoints.length, npath: path.length, cpNextS, steps, lastTypes, nf: Object.fromEntries(Object.entries(feat).map(([k, v]) => [k, v.length])), nfl: fields.length });
  const restore = (st) => {
    drop(st.ncols); checkpoints.length = st.ncp; path.length = st.npath; fields.length = st.nfl;
    for (const k in st.nf) feat[k].length = st.nf[k];
    ({ cur, curIds, prevLoose, afterBounce, cpNextS, steps, lastTypes } = st);
  };

  // is there water (not a bank) under a step with its top at `top`?
  const overWater = (x, z, r, top) => {
    for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (course.height(x + a, z + b) > top - 0.32) return false;
    return true;
  };

  // ------------------------------------------------------------ one step
  const pick = (list) => {
    let t = 0;
    for (const [, w] of list) t += w;
    t *= rnd();
    for (const [n, w] of list) { t -= w; if (t <= 0) return n; }
    return list[list.length - 1][0];
  };
  const fits = (type, up) => { const a = T[type].at; return !a || (up >= a[0] && up <= a[1]); };
  /** type: null = the stretch picks one that fits the height */
  function build(type, dir, o) {
    const zi = o.zone, sCur = sOf(cur.x, cur.z), e0 = extentAlong(cur, dir.x, dir.z);
    const fr = course.frame(sCur), along = dir.x * fr.tx + dir.z * fr.tz, sEst = sCur + (e0 + 2.6) * along;
    const lv = course.W(sEst + 1.4);
    let top;
    if (o.wantTop !== undefined) top = o.wantTop;
    else if (afterBounce) top = cur.top + rr(2.2, 2.8);
    else top = Math.max(cur.top - 1.5, Math.min(cur.top + 1.0, course.way(sEst + 1.6) + rr(-0.35, 0.35)));
    if (!type) {
      // every kind that can stand within a jump from here, near the height the way wants
      const free = o.wantTop === undefined && !afterBounce, plain = prevLoose || o.plain;
      const range = (t) => {
        const a = T[t].at || [-99, 999], tol = free ? 1.25 : 0;
        const lo = Math.max(a[0] + lv, top - tol, free ? cur.top - 1.45 : -1e9), hi = Math.min(a[1] + lv, top + tol, free ? cur.top + 0.95 : 1e9);
        return lo <= hi + 1e-9 ? Math.max(lo, Math.min(hi, top)) : null;
      };
      let list = plain ? PLAIN[zi].map((t) => [t, 1]) : PEAK_ZONES[zi].types.filter(([t]) => !(afterBounce && T[t].as) && !(o.still && LOOSE.has(T[t].as)) && !(T[t].as === 'bounce' && course.way(sEst + 9) - cur.top < -1.0))
        .map(([t, w]) => [t, lastTypes[0] === t ? w * 0.08 : lastTypes[1] === t ? w * 0.3 : lastTypes[2] === t ? w * 0.6 : w]);
      list = list.filter(([t]) => range(t) !== null);
      if (!list.length) list = PLAIN[zi].filter((t) => range(t) !== null).map((t) => [t, 1]);
      if (list.length) { type = pick(list); top = range(type); } else {
        // (too low or too high for anything here: the nearest height a plain step may have)
        type = PLAIN[zi][0];
        const a = T[type].at;
        top = lv + Math.max(a[0], Math.min(a[1], top - lv));
        if (top - cur.top > 1.0 + 1e-6 || top - cur.top < -1.5 - 1e-6) return null;
      }
    }
    const K = T[type];
    let r = 1, hx = 1, hz = 1;
    const round = !!K.c, q = rnd();
    if (round) r = o.r || (steps < 6 && !o.fixedGap ? 1.7 : K.c[0] + (K.c[1] - K.c[0]) * q); else { hx = rr(K.b[0], K.b[1]); hz = rr(K.b[2], K.b[3]); }
    const ext = round ? r : hz, rise = top - cur.top;
    let g0 = o.gap0, gmax = o.gap1;
    if (steps < 6) { g0 = 1.1; gmax = 1.6; }
    if (type === 'checkpoint' || type === 'goal') gmax = Math.min(gmax, 1.8);
    if (afterBounce) { g0 = 0.8; gmax = 1.5; }
    else if (rise >= 0) gmax = Math.min(gmax, 2.5 - 0.55 * rise);
    else gmax = Math.min(gmax + 0.3, 2.5 - 0.25 * rise, 2.7);
    if (K.small) gmax -= 0.2;
    if (K.b && K.b[0] < 0.6) gmax -= 0.1;
    if (cur.slip) gmax -= 0.35;
    if (cur.small) gmax -= 0.15;
    if (K.as === 'swing') gmax -= 0.3;
    if (cur.swing) gmax -= 0.35;
    const gap = o.fixedGap !== undefined ? o.fixedGap : rr(Math.max(0.6, Math.min(g0, gmax)), Math.max(0.6, gmax));
    const dd = e0 + gap + ext, ax = cur.x + dir.x * dd, az = cur.z + dir.z * dd;
    const pa = course.project(ax, az), side = round ? r : Math.hypot(hx, hz);
    if (!o.free && Math.abs(pa.d) + side > Math.max(6.5, course.halfW(pa.s)) + (course.wt[pa.i] > 0.05 ? 1 : 0)) return null;
    if (o.forward && pa.s < sCur + 0.4) return null;
    if (!o.ground && !overWater(ax, az, Math.min(side, 1.2), top)) return null;
    const yaw = round ? 0 : Math.atan2(dir.x, dir.z), foot = footAt(ax, az);
    const base = { shape: round ? 'cyl' : 'box', zone: zi, yaw, tint: Math.floor(rnd() * 8), v: rnd() };
    if (round) base.r = r; else { base.hx = hx; base.hz = hz; }
    const hy = K.t ? K.t / 2 : (top - foot) / 2, y = top - hy;
    let c, cursor = null;
    switch (K.as) {
      case 'float': {
        const bob = zi === CLOUDS ? rr(0.12, 0.2) : rr(0.04, 0.075);
        c = collider({ ...base, hy, x: ax, y, z: az, kind: 'mover', dynamic: true, ax, ay: y, az, bx: ax, by: y, bz: az, period: 8, phase: rnd() * TAU, bob, roll: zi === CLOUDS ? 0.03 : 0.045, still: true });
        break;
      }
      case 'cart': {
        const L = rr(3.2, 4.2), bx = ax + dir.x * L, bz = az + dir.z * L, pb = course.project(bx, bz);
        if (Math.abs(pb.d) + side > course.halfW(pb.s) - 0.4 || !overWater(bx, bz, 1.2, top)) return null;
        c = collider({ ...base, hy, x: ax, y, z: az, kind: 'mover', dynamic: true, ax, ay: y, az, bx, by: y, bz, period: rr(4.8, 6.2), phase: rnd() * TAU, bob: 0.03, roll: 0.02 });
        cursor = { x: bx, z: bz, top, shape: 'box', hx, hz, r: hz, yaw };
        break;
      }
      case 'swing': {
        // hung on two ropes: it swings from side to side
        const A = rr(0.7, 1.05), nx = -dir.z, nz = dir.x;
        c = collider({ ...base, hy, x: ax, y, z: az, kind: 'sway', dynamic: true, ax, ay: y, az, wnx: nx, wnz: nz, swayA: A, omega: TAU / rr(4.2, 5.2), phase: rnd() * TAU });
        break;
      }
      case 'crumble': c = collider({ ...base, hy, x: ax, y, z: az, kind: 'crumble', dynamic: true, pattern: PAT.CRUMBLE, crDelay: J.CRUMBLE.DELAY, crBack: J.CRUMBLE.BACK, foot }); break;
      case 'sink': c = collider({ ...base, hy, x: ax, y, z: az, kind: 'sink', dynamic: true, sinkDelay: J.SINK.DELAY, sinkV: J.SINK.V, sinkBack: J.SINK.BACK, wl: zi === CLOUDS ? top - 2.2 : lv }); break;
      case 'bounce': c = collider({ ...base, hy, x: ax, y, z: az, kind: 'bounce', pattern: PAT.BOUNCE, bounceV: J.LEAF_V, foot }); break;
      case 'spin': c = collider({ ...base, hy, x: ax, y, z: az, kind: 'spin', dynamic: true, omega: (rnd() < 0.5 ? -1 : 1) * rr(0.5, 0.8), foot: zi === CLOUDS ? undefined : foot }); break;
      case 'dive': {
        const D = J.TIDE;
        c = collider({ ...base, hy, x: ax, y, z: az, kind: 'dive', dynamic: true, wl: lv, period: rr(D.PERIOD[0], D.PERIOD[1]), under: D.UNDER, warnT: D.WARN, depth: D.DEPTH, phase: rnd() * 9 });
        break;
      }
      default: c = collider({ ...base, hy, x: ax, y, z: az, foot: zi === CLOUDS ? undefined : foot });
    }
    if (K.slip) c.slip = K.slip;
    if (type === 'checkpoint') { c.kind = 'checkpoint'; c.pattern = PAT.CHECK; }
    if (type === 'goal') { c.kind = 'goal'; c.pattern = PAT.GOAL; }
    c.type = type;
    cursor = cursor || cursorOf(c);
    cursor.small = !!K.small; cursor.slip = !!K.slip; cursor.swing = K.as === 'swing';
    return { parts: [c], cursor, type };
  }
  function place(type, dirFn, o) {
    for (let k = 0; k < 24; k++) {
      const cand = build(k >= 14 && !type ? PLAIN[o.zone][k % PLAIN[o.zone].length] : type, dirFn(k), o);
      if (cand && !conflicts(cand.parts)) return commit(cand.parts, cand.type, cand.cursor);
    }
    const p = course.project(cur.x, cur.z);
    throw new Error(`peak generation got stuck at s=${p.s.toFixed(1)} d=${p.d.toFixed(1)} top=${cur.top.toFixed(2)} way=${course.way(p.s).toFixed(2)} (${type})`);
  }

  // ------------------------------------------------------------ the way weaves across the water
  const phi = rnd() * TAU;
  let steer = null;
  const weave = (s) => {
    const A = Math.max(0, Math.min(course.halfW(s) - 3.6, 9)) * 0.7;
    let d = A * Math.sin(TAU * s / 74 + phi) + A * 0.3 * Math.sin(TAU * s / 31 + phi * 2);
    if (steer) { const k = Math.max(0, Math.min(1, (s - (steer.s - 30)) / 24)); d += (steer.d - d) * k * k * (3 - 2 * k); }
    return d * (1 - course.lerp(course.wt, s));
  };
  const flowDir = (ahead = 4.5) => (k) => {
    const pr = course.project(cur.x, cur.z), aim = course.toWorld(pr.s + ahead, weave(pr.s + ahead));
    let a = Math.atan2(aim.z - cur.z, aim.x - cur.x) + (rnd() - 0.5) * 0.55;
    if (k) a += (k % 2 ? 1 : -1) * Math.min(5, Math.ceil(k / 2)) * 0.26;
    return { x: Math.cos(a), z: Math.sin(a) };
  };
  const zoneOpts = (zi, extra = {}) => ({ zone: zi, gap0: PEAK_ZONES[zi].gap[0], gap1: PEAK_ZONES[zi].gap[1], ...extra });
  let backs = 0;
  function flowTo(sEnd, opt = {}) {
    const stack = [];
    for (;;) {
      if (sOf(cur.x, cur.z) >= sEnd && !afterBounce) return;
      stack.push(snap());
      try { flowStep(opt); } catch (e) {
        if (!/stuck/.test(e.message) || stack.length < 2 || ++backs > 900) throw e;
        const back = Math.min(stack.length, 1 + Math.floor(rnd() * 3)), st = stack[stack.length - back];
        stack.length -= back;
        restore(st);
      }
    }
  }
  function flowStep(opt) {
    const s = sOf(cur.x, cur.z), zi = peakZoneAt(s + 1.5);
    const bank = cols[path[path.length - 1].exit].path;
    if (s >= cpNextS - 0.01 && !afterBounce && !opt.noFlag && !bank) {
      markCheckpoint(place('checkpoint', flowDir(), zoneOpts(peakZoneAt(s + 3), { forward: true }))[0]);
      while (cpNextS <= s + 3) cpNextS += J.CP_EVERY;
      return;
    }
    // (the first step off a path may stand on its bank)
    place(null, flowDir(), zoneOpts(zi, { forward: true, still: opt.still, plain: steps < 3 || bank, ground: bank }));
    steps++;
  }
  // the direction of the way from here to some metres ahead (on its centre line, or `d` off it)
  const aimAhead = (ahead, d = 0) => {
    const pr = course.project(cur.x, cur.z), q = course.toWorld(pr.s + ahead, d);
    const dx = q.x - cur.x, dz = q.z - cur.z, l = Math.hypot(dx, dz) || 1;
    return { x: dx / l, z: dz / l };
  };
  const lastCol = () => cols[path[path.length - 1].exit];
  // a deck to start a set piece from (a flag, when one is due soon)
  function launchDeck(zi, o = {}) {
    const s = sOf(cur.x, cur.z), flag = s + 18 >= cpNextS;
    const c = place(flag ? 'checkpoint' : 'launch', flowDir(3), zoneOpts(zi, { forward: true, ...o }))[0];
    if (flag) { markCheckpoint(c); while (cpNextS <= s + 18) cpNextS += J.CP_EVERY; }
    return c;
  }
  const inside = (x, z, side) => { const p = course.project(x, z); return Math.abs(p.d) + side <= Math.max(7, course.halfW(p.s)); };
  // the deck a set piece ends on
  const landing = (zi, u, cx, cz, top, hx, hz) => collider({ shape: 'box', hx, hz, hy: 0.2, x: cx, y: top - 0.2, z: cz, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'landing', foot: zi === CLOUDS ? undefined : footAt(cx, cz), tint: Math.floor(rnd() * 8), v: rnd() });

  // ------------------------------------------------------------ ropes to swing on
  function swingPiece(n, zi) {
    const A = lastCol(), u = aimAhead(12 + 6 * n), Atop = A.y + A.hy, here = [];
    const hold = new Holds(here, []), sim = [cols[0], A], ea = extentAlong(A, u.x, u.z), low = course.W(sOf(A.x, A.z)) - 1;
    let L = rr(5.6, 6.4), ye = Atop + 1.9;
    const px = A.x + u.x * (ea + 1.45), pz = A.z + u.z * (ea + 1.45), id = () => 10000 + ropes.length + here.length;
    here.push({ id: id(), x: px, y: ye + L, z: pz, L, ux: u.x, uz: u.z });
    for (let k = 1; k < n; k++) {
      const f = flyBot(hold, sim, A, u.x, u.z, 32 * D2R, { low });
      if (f.caught.length < k || f.released < k) return null;
      const i = f.after.findIndex((q) => q.vy < -0.8);
      if (i < 0) return null;
      const q = f.after[i];
      L = rr(5.4, 6.4); ye = q.y + J.SWING.HAND - 1.25;
      here.push({ id: id(), x: q.x, y: ye + L, z: q.z, L, ux: u.x, uz: u.z });
    }
    const tries = [24, 32, 40].map((a) => flyBot(hold, sim, A, u.x, u.z, a * D2R, { low }));
    tries.push(flyBot(hold, sim, A, u.x, u.z, 32 * D2R, { stick: 0, low }));
    if (tries.some((f) => f.caught.length < n)) return null;
    const last = here[n - 1], sB = sOf(last.x, last.z) + 7;
    const rel = tries[1].all[tries[1].all.length - tries[1].after.length - 1] || tries[1].after[0];
    const Btop = Math.max(course.W(sB) + 0.9, Math.min(rel.y - 0.6, Math.max(course.way(sB), rel.y - 2.6)));
    const lands = tries.map((f) => landAt(f.after, Btop));
    if (lands.some((l) => !l)) return null;
    const dist = lands.map((l) => (l.x - last.x) * u.x + (l.z - last.z) * u.z);
    let a0 = Math.min(...dist) - 1.1, a1 = Math.max(...dist) + 1.5;
    if (a1 - a0 > 9) { a0 = Math.max(a0, dist[1] - 3.6); a1 = a0 + 9; }
    if (a1 - a0 < 4.8) { const m = (a0 + a1) / 2; a0 = m - 2.4; a1 = m + 2.4; }
    const cx = last.x + u.x * (a0 + a1) / 2, cz = last.z + u.z * (a0 + a1) / 2, hz = (a1 - a0) / 2, hx = rr(1.45, 1.7);
    if (!inside(cx, cz, Math.hypot(hx, hz) - 0.6) || !overWater(cx, cz, hz, Btop)) return null;
    const B = landing(zi, u, cx, cz, Btop, hx, hz);
    if (conflicts([B])) return null;
    const flown = tries.flatMap((f) => f.all);
    if (airBlocked(flown.filter((q) => q.y > Btop + 0.3 || Math.hypot(q.x - cx, q.z - cz) > hz + 1), new Set([A.id]))) return null;
    if ([24, 32, 40].some((a) => { const f = flyBot(hold, [cols[0], A, B], A, u.x, u.z, a * D2R, { low }); return !(f.p.grounded && f.p.ground === B); })) return null;
    for (const r of here) { r.zone = zi; r.s = sOf(r.x, r.z); ropes.push(r); }
    reserve(flown);
    commit([B], 'landing', cursorOf(B), null, null, { via: { kind: 'swing', ropes: here.map((r) => r.id) } });
    return B;
  }

  // ------------------------------------------------------------ a cable to ride down
  function zipPiece(zi, len, drop, sag = 0.6, u = aimAhead(len * 0.8)) {
    const A = lastCol(), Atop = A.y + A.hy, ea = extentAlong(A, u.x, u.z);
    const ax = A.x + u.x * (ea - 0.05), az = A.z + u.z * (ea - 0.05);
    const z = { id: 20000 + zips.length, ax, ay: Atop + J.ZIP.HANG, az, bx: ax + u.x * len, by: Atop + J.ZIP.HANG - drop, bz: az + u.z * len, sag, zone: zi };
    const hold = new Holds([], [z]), Btop = z.by - J.ZIP.HANG - 0.08, hz = 2.6, hx = 1.7;
    const cx = z.bx + u.x * (hz - 1.6), cz = z.bz + u.z * (hz - 1.6);
    if (!inside(cx, cz, 2.2) || !overWater(cx, cz, 2, Btop) || Btop < course.W(sOf(cx, cz)) + 0.5) return null;
    const B = landing(zi, u, cx, cz, Btop, hx, hz);
    if (conflicts([B])) return null;
    const f = flyBot(hold, [cols[0], A, B], A, u.x, u.z, 0, { walk: true, maxT: 20 });
    if (!f.zipped || !(f.p.grounded && f.p.ground === B)) return null;
    if (airBlocked(f.all.filter((q) => Math.hypot(q.x - cx, q.z - cz) > hz + 0.5 && Math.hypot(q.x - A.x, q.z - A.z) > ea + 0.4), new Set([A.id]))) return null;
    z.s0 = sOf(z.ax, z.az); z.s1 = sOf(z.bx, z.bz);
    zips.push(z);
    reserve(f.all);
    commit([B], 'landing', cursorOf(B), null, null, { via: { kind: 'zip', zip: z.id } });
    return B;
  }

  // ------------------------------------------------------------ a bridge of planks; the rainbow is one too, a high arch
  function bridgePiece(zi, len, o = {}) {
    const dir = aimAhead(len + 4), e0 = extentAlong(cur, dir.x, dir.z);
    const sx = cur.x + dir.x * (e0 + 0.05), sz = cur.z + dir.z * (e0 + 0.05), sE = sOf(cur.x, cur.z) + len + 3;
    const endTop = Math.max(cur.top - 0.6, Math.min(cur.top + (o.rise || 0.8), Math.max(course.W(sE) + 0.9, course.way(sE))));
    const pe = course.project(cur.x + dir.x * (len + 3), cur.z + dir.z * (len + 3));
    if (Math.abs(pe.d) + 3 > Math.max(7, course.halfW(pe.s))) return null;
    const st = snap(), arch = o.arch || 0, sag = arch ? 0 : 0.4, N = Math.max(5, Math.round(len / (arch ? 0.8 : 1.45))), segL = len / N, yaw = Math.atan2(dir.x, dir.z), t0 = cur.top;
    const omega = TAU / rr(3.0, 3.6), phase = rnd() * TAU, segs = [];
    for (let i = 0; i < N; i++) {
      const v = (i + 0.5) / N, top = t0 + (endTop - t0) * v - sag * Math.sin(Math.PI * v) + arch * Math.sin(Math.PI * v);
      const cx = sx + dir.x * segL * (i + 0.5), cz = sz + dir.z * segL * (i + 0.5), hy = arch ? 0.14 : 0.08;
      const b = { shape: 'box', hx: arch ? 0.95 : 0.62, hy, hz: segL / 2 + (arch ? 0.02 : -0.025), x: cx, y: top - hy, z: cz, yaw, zone: zi, type: arch ? 'rainbow' : 'bridge', seg: i, segN: N, bridge: -1, stepUp: 0.45 };
      segs.push(collider(arch ? b : { ...b, kind: 'sway', dynamic: true, ax: cx, ay: top - hy, az: cz, wnx: -dir.z, wnz: dir.x, swayA: 0.16 * Math.sin(Math.PI * v), omega, phase }));
    }
    for (const g of segs) { g.bnd = bound(g); g.bnd.y0 = g.y - 0.5; if (course.height(g.x, g.z) > g.y - 0.6) return null; }
    if (conflicts(segs)) return null;
    const ex = sx + dir.x * len, ez = sz + dir.z * len, from = path[path.length - 1].exit, bi = bridgeList.length;
    for (const g of segs) g.bridge = bi;
    commit(segs, arch ? 'rainbow' : 'bridge', { x: ex - dir.x * 0.5, z: ez - dir.z * 0.5, top: endTop, shape: 'box', hx: 0.6, hz: 0.5, r: 0.5, yaw }, segs[0], segs[segs.length - 1]);
    bridgeList.push({ ids: segs.map((g) => g.id), sx, sz, ex, ez, t0, t1: endTop, sag, arch, N, dir, len, from, zone: zi });
    try {
      const c = place('launch', () => dir, zoneOpts(zi, { wantTop: endTop + 0.02, fixedGap: 0.05, free: true }))[0];
      bridgeList[bi].to = c.id;
      return c;
    } catch (e) { restore(st); return null; }
  }

  // ------------------------------------------------------------ something that carries you on: a motor boat, a raft, a gondola, a chairlift
  function ferryPiece(zi) {
    const A = lastCol(), long = zi === ROCKS || zi === SNOW ? 15 : zi === CLOUDS ? 13 : 10.5, u = aimAhead(long + 5);
    const ea = extentAlong(A, u.x, u.z), hx = 1.15, hz = zi === SNOW ? 1.0 : 1.55, hy = 0.15, gap = 1.3;
    const ax = A.x + u.x * (ea + gap + hz), az = A.z + u.z * (ea + gap + hz), bx = ax + u.x * long, bz = az + u.z * long;
    const sB = sOf(bx, bz), afloat = zi <= MEADOW;
    const t0 = afloat ? Math.max(course.W(sB) + 0.5, Math.min(A.y + A.hy + 0.2, course.W(sB) + 1.1)) : A.y + A.hy + 0.15;
    if (Math.abs(t0 - A.y - A.hy) > 1.2) return null;
    const t1 = afloat ? t0 : Math.max(t0 - 1, Math.min(t0 + 3.2, course.way(sB + 3) + 0.4));
    if (!inside(bx, bz, 1.6) || !overWater(bx, bz, 1.6, t1) || !overWater((ax + bx) / 2, (az + bz) / 2, 1.6, Math.min(t0, t1))) return null;
    const c = collider({ shape: 'box', hx, hz, hy, x: ax, y: t0 - hy, z: az, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'ferry', kind: 'mover', dynamic: true, ax, ay: t0 - hy, az, bx, by: t1 - hy, bz, period: long * 0.98, phase: rnd() * TAU, bob: afloat ? 0.03 : 0, roll: afloat ? 0.02 : 0, tint: Math.floor(rnd() * 8) });
    c.bnd = bound(c); c.bnd.y0 = Math.min(t0, t1) - 1; c.bnd.y1 = Math.max(t0, t1) + (zi >= ROCKS ? 4.4 : 2.6);
    if (conflicts([c])) return null;
    const st = snap();
    commit([c], 'ferry', { x: bx, z: bz, top: t1, shape: 'box', hx, hz, r: hz, yaw: c.yaw });
    prevLoose = true;
    feat.ferries.push({ id: c.id, zone: zi, ax, ay: t0, az, bx, by: t1, bz, ux: u.x, uz: u.z });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: t1 + (afloat ? 0.3 : 0.1), fixedGap: 1.4 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ a balloon that rises and sinks
  function balloonPiece(zi, H) {
    const A = lastCol(), u = aimAhead(9), ea = extentAlong(A, u.x, u.z), h = 1.15, hy = 0.18, gap = 1.35, t0 = A.y + A.hy + 0.1;
    const x = A.x + u.x * (ea + gap + h), z = A.z + u.z * (ea + gap + h);
    if (!inside(x, z, 1.4)) return null;
    const c = collider({ shape: 'box', hx: h, hz: h, hy, x, y: t0 - hy, z, yaw: Math.atan2(u.x, u.z), zone: zi, type: 'balloon', kind: 'elevator', dynamic: true, ax: x, ay: t0 - hy, az: z, bx: x, by: t0 - hy + H, bz: z, period: rr(8.5, 10), phase: rnd() * TAU, tint: Math.floor(rnd() * 8) });
    c.bnd = bound(c); c.bnd.y1 += 6; c.bnd.r += 1.2;
    if (conflicts([c])) return null;
    const st = snap();
    commit([c], 'balloon', { x, z, top: t0 + H, shape: 'box', hx: h, hz: h, r: h, yaw: c.yaw });
    prevLoose = true;
    feat.balloons.push({ id: c.id, x, z, y0: t0, y1: t0 + H });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: t0 + H + 0.05, fixedGap: 1.5 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ vapour rising from the water carries you up
  function vapourPiece(zi, H) {
    const dir = aimAhead(8), e0 = extentAlong(cur, dir.x, dir.z), R = 1.4, gap = 1.3;
    const ex = cur.x + dir.x * (e0 + gap + R), ez = cur.z + dir.z * (e0 + gap + R), eTop = cur.top + rr(-0.2, 0.2), landTop = eTop + H, fr = R + 0.15;
    if (!inside(ex, ez, 1.6) || !overWater(ex, ez, R, eTop)) return null;
    const pad = collider({ shape: 'cyl', r: R, hy: 0.2, x: ex, y: eTop - 0.2, z: ez, zone: zi, kind: 'lift', type: 'vapour', fr, fy1: landTop + 0.85, foot: zi === CLOUDS ? undefined : footAt(ex, ez) });
    if (conflicts([pad])) return null;
    const st = snap();
    commit([pad], 'vapour', cursorOf(pad));
    fields.push({ x: ex, z: ez, fr, fy0: eTop, fy1: landTop + 0.85, id: pad.id, zone: zi });
    const r = 1.9, d = fr + 0.6 + r, lx = ex + dir.x * d, lz = ez + dir.z * d;
    const land = collider({ shape: 'cyl', r, hy: 0.2, x: lx, y: landTop - 0.2, z: lz, zone: zi, type: 'launch', foot: zi === CLOUDS ? undefined : footAt(lx, lz), tint: 3, v: rnd() });
    if (!inside(lx, lz, r - 0.6) || !overWater(lx, lz, r, landTop) || conflicts([land])) { restore(st); return null; }
    commit([land], 'launch', cursorOf(land));
    feat.vapours.push({ id: pad.id, x: ex, z: ez, y0: eTop, y1: landTop, r: fr, zone: zi });
    return land;
  }

  // ------------------------------------------------------------ something throws you on: a whale's spout, a goat, a whirlwind, a geyser, a snow cannon
  function throwPiece(zi) {
    const dir = aimAhead(16), e0 = extentAlong(cur, dir.x, dir.z), hx = 1.15, hz = 1.35, gap = 1.35;
    const x = cur.x + dir.x * (e0 + gap + hz), z = cur.z + dir.z * (e0 + gap + hz), top = Math.max(course.W(sOf(x, z)) + 0.55, Math.min(cur.top + 0.4, zi === SEA ? course.W(sOf(x, z)) + 0.9 : 1e9));
    if (Math.abs(top - cur.top) > 1.3 || !inside(x, z, 1.8) || !overWater(x, z, 1.2, top)) return null;
    const D = rr(12, 14.5), tx = x + dir.x * D, tz = z + dir.z * D, sB = sOf(tx, tz), F = 1.25;
    const ty = Math.max(top - 1.2, Math.min(top + 2.2, Math.max(course.W(sB) + 0.9, course.way(sB))));
    const pad = collider({ shape: 'box', hx, hz, hy: 0.2, x, y: top - 0.2, z, yaw: Math.atan2(dir.x, dir.z), zone: zi, kind: 'boost', type: 'throw', tgx: tx, tgy: ty, tgz: tz, flight: F, pattern: PAT.BOOST, foot: zi === CLOUDS ? undefined : footAt(x, z) });
    if (conflicts([pad])) return null;
    const land = collider({ shape: 'cyl', r: 2.2, hy: 0.2, x: tx + dir.x * 0.4, y: ty - 0.2, z: tz + dir.z * 0.4, zone: zi, type: 'launch', foot: zi === CLOUDS ? undefined : footAt(tx, tz), tint: 1, v: rnd() });
    if (!inside(land.x, land.z, 1.8) || !overWater(land.x, land.z, 2, ty) || conflicts([land])) return null;
    const pts = [], g = PHYS.GRAVITY, vy = (ty - top) / F + 0.5 * g * F;
    for (let k = 0; k <= 60; k++) { const t = (F * k) / 60; pts.push({ x: x + (tx - x) * k / 60, y: top + vy * t - 0.5 * g * t * t, z: z + (tz - z) * k / 60 }); }
    if (airBlocked(pts.slice(8, -5), new Set([...curIds]))) return null;
    commit([pad], 'throw', cursorOf(pad));
    commit([land], 'launch', cursorOf(land));
    reserve(pts);
    feat.throws.push({ id: pad.id, x, z, y: top, ux: dir.x, uz: dir.z, zone: zi });
    return land;
  }

  // ------------------------------------------------------------ a row of springs, each a leap higher or further
  function springsPiece(zi, n) {
    const type = zi === BEACH ? 'parasol' : zi === FOREST ? 'shroomb' : 'cushion', st = snap();
    try {
      const u = aimAhead(8 + n * 5);
      for (let k = 0; k < n; k++) {
        const s = sOf(cur.x, cur.z), top = Math.max(course.W(s + 4) + T[type].at[0], Math.min(course.W(s + 4) + T[type].at[1], k ? cur.top + rr(0.1, 0.5) : cur.top + rr(0, 0.6)));
        if (top - cur.top > 1.0 && !k) return null;
        const b = build(type, u, zoneOpts(zi, { wantTop: top, fixedGap: k ? rr(1.7, 2.1) : 1.5, forward: true }));
        if (!b || conflicts(b.parts)) { restore(st); return null; }
        commit(b.parts, type, b.cursor, null, null, k ? { spring: true } : null);
      }
      const c = place('launch', (k) => { const a = Math.atan2(u.z, u.x) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.12; return { x: Math.cos(a), z: Math.sin(a) }; }, zoneOpts(zi, { wantTop: cur.top + rr(2.0, 2.6), fixedGap: 1.2 }));
      return c[0];
    } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ steps that wind up round a tower, and a long cable down from its top:
  // the lighthouse, the old giant of the forest, the frozen pillar
  function towerPiece(zi, H, lim) {
    const A = lastCol(), u = aimAhead(12), ea = extentAlong(A, u.x, u.z), R = zi === FOREST ? 3.0 : 3.2, hr = 1.0, ht = 1.2, rho = R + hr + 0.05, st = snap();
    const reach = ea + 1.5 + hr + rho, cx = A.x + u.x * reach, cz = A.z + u.z * reach, sT = sOf(cx, cz);
    if (!inside(cx, cz, rho + 0.6) || !overWater(cx, cz, rho + 1, A.y + A.hy)) return null;
    const a0 = Math.atan2(-u.z, -u.x), sg = rnd() < 0.5 ? 1 : -1, dA = 2 * Math.asin(3.7 / (2 * rho)), rise = 0.82, base = A.y + A.hy + 0.35, n = Math.ceil(H / rise), top = base + rise * n, y0 = footAt(cx, cz);
    const body = collider({ shape: 'cyl', r: R, hy: (top - y0) / 2, x: cx, y: (top + y0) / 2, z: cz, zone: zi, type: 'gallery', tower: true });
    const parts = [];
    for (let k = 0; k < n; k++) {
      const a = a0 + sg * k * dA, x = cx + Math.cos(a) * rho, z = cz + Math.sin(a) * rho, t = base + rise * k;
      parts.push(collider({ shape: 'box', hx: hr, hz: ht, hy: 0.14, x, y: t - 0.14, z, yaw: Math.atan2(-Math.sin(a), Math.cos(a)), zone: zi, type: 'winder', tw: feat.towers.length, seg: k }));
    }
    for (const p of parts) { p.bnd = bound(p); p.bnd.y1 = p.y + p.hy + HEADROOM; }
    if (conflicts([body]) || conflicts(parts)) return null;
    for (const p of parts) commit([p], 'winder', { ...cursorOf(p) });
    body.bnd = { ...bound(body) };
    commit([body], 'gallery', cursorOf(body));
    feat.towers.push({ id: body.id, x: cx, z: cz, r: R, y0, top, zone: zi, steps: parts.map((p) => p.id), s: sT });
    // (the cable: straight on along the way; the last stair must not stand in it)
    const want = Math.min(62, Math.max(34, lim - sT - 8));
    for (const len of [want, want - 6, want - 12, want - 18]) {
      if (len < 30) break;
      const q = course.toWorld(sT + len, 0), dx = q.x - cx, dz = q.z - cz, l = Math.hypot(dx, dz), v = { x: dx / l, z: dz / l };
      const down = top - Math.max(course.W(sT + len) + 1.2, course.way(sT + len));
      if (zipPiece(zi, l - R, Math.min(down, l * 0.3), 1.2, v)) return true;
    }
    restore(st);
    return null;
  }

  // ------------------------------------------------------------ the mill: its wheel lifts you onto the dam
  function millPiece(zi) {
    const A = lastCol(), u = aimAhead(9), ea = extentAlong(A, u.x, u.z), R = 2.9, hy = 0.1, hx = 0.85, hz = 0.6, n = 6, st = snap();
    const x = A.x + u.x * (ea + 1.25 + hz), z = A.z + u.z * (ea + 1.25 + hz), bottom = A.y + A.hy + 0.05, ay = bottom - hy + R;
    if (!inside(x, z, R + 0.9) || bottom < course.W(sOf(x, z)) + 0.3 || !overWater(x, z, 2, bottom)) return null;
    const nx = -u.z, nz = u.x, omega = TAU / 14, yaw = Math.atan2(u.x, u.z), parts = [];
    for (let k = 0; k < n; k++) {
      const ph = -Math.PI / 2 + (k * TAU) / n;
      parts.push(collider({ shape: 'box', hx, hy, hz, x: x + Math.cos(ph) * R * nx, y: ay + Math.sin(ph) * R, z: z + Math.cos(ph) * R * nz, yaw, kind: 'wheel', type: 'wheel', dynamic: true, zone: zi, ax: x, ay, az: z, wr: R, wnx: nx, wnz: nz, omega, phase: ph }));
    }
    for (const p of parts) p.bnd = { x, z, r: R + 0.9, y0: ay - R - 0.4, y1: ay + R + HEADROOM + 0.2 };
    for (const p of parts) { for (const c of around(p.bnd)) if (!curIds.has(c.id) && Math.hypot(c.bnd.x - x, c.bnd.z - z) < c.bnd.r + R + 1.4 && c.bnd.y1 > p.bnd.y0 && c.bnd.y0 < p.bnd.y1) return null; if (hitsAir(p.bnd)) return null; break; }
    commit(parts, 'wheel', { x, z, top: ay + R + hy, shape: 'box', hx, hz, r: hz, yaw }, parts[0], parts[0]);
    prevLoose = true;
    feat.mills.push({ x, y: ay, z, R, ux: u.x, uz: u.z, ids: parts.map((p) => p.id), s: sOf(x, z), side: rnd() < 0.5 ? 1 : -1 });
    try { place('launch', () => u, zoneOpts(zi, { free: true, wantTop: ay + R + hy + 0.1, fixedGap: 1.3 })); return true; } catch (e) { if (!/stuck/.test(e.message)) throw e; restore(st); return null; }
  }

  // ------------------------------------------------------------ the old pier: long decks, a few planks gone, up to the sand
  function pierPiece() {
    const end = PATHS[0].s0 - 3.4, top = 1.5;
    flowTo(PIER_S - 8, { still: true });
    const ids = [];
    for (let k = 0; k < 9; k++) {
      const s = sOf(cur.x, cur.z), v = aimAhead(4), left = end - s - extentAlong(cur, v.x, v.z);
      if (left < 4.8) break;
      const n = Math.max(1, Math.round(left / 9.6)), hz = Math.max(1.5, (left / n - 1.55) / 2);
      const u = aimAhead(hz + 3), e0 = extentAlong(cur, u.x, u.z), t = Math.max(cur.top - 1, Math.min(cur.top + 0.8, top));
      const x = cur.x + u.x * (e0 + 1.55 + hz), z = cur.z + u.z * (e0 + 1.55 + hz);
      const c = collider({ shape: 'box', hx: 1.9, hz, hy: 0.15, x, y: t - 0.15, z, yaw: Math.atan2(u.x, u.z), zone: SEA, type: 'pier', foot: footAt(x, z), seg: k });
      if (conflicts([c])) throw new Error('stuck: the pier');
      commit([c], 'pier', cursorOf(c)); ids.push(c.id);
    }
    feat.piers.push({ ids });
    return true;
  }

  // ------------------------------------------------------------ a path on firm ground: marks to run over, things to jump over
  function pathPiece(p) {
    const zi = p.zone, off = Math.max(0.6, p.half - 2.3);
    flowTo(p.s0 - 5.2, { still: true, noFlag: true });
    const flag = p.s0 + 26 >= cpNextS;
    const flat = (type, s, d, o) => {
      // (flush with the ground: a little over the highest point under it)
      const q = course.toWorld(s, d), r = o.r || Math.hypot(o.hx, o.hz) * 0.8;
      let h = -Infinity;
      for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) h = Math.max(h, course.near(s + a * r, d + b * r, q.x, q.z));
      const top = h + (o.up || 0.05), hy = (o.deep || 0.5) / 2 + (o.up || 0) / 2;
      const c = collider({ shape: o.r ? 'cyl' : 'box', r: o.r || 1, hx: o.hx || 1, hz: o.hz || 1, hy, x: q.x, y: top - hy, z: q.z, yaw: Math.atan2(q.tx, q.tz) + (o.turn || 0), zone: zi, type, tint: Math.floor(rnd() * 8), v: rnd(), path: true });
      return c;
    };
    const first = flat(flag ? 'checkpoint' : 'mark', p.s0 + 0.6, 0, { r: flag ? 2.2 : 1.7 });
    // reach its edge with one jump
    for (let k = 0; k < 12; k++) {
      const dx = first.x - cur.x, dz = first.z - cur.z, D = Math.hypot(dx, dz), u = { x: dx / D, z: dz / D }, gap = D - extentAlong(cur, u.x, u.z) - first.r, dy = first.y + first.hy - cur.top;
      if (gap < 0.45) throw new Error('stuck: the path at ' + p.s0);
      if (gap < 2.2 - 0.4 * Math.max(0, dy) && Math.abs(dy) < 1.15) break;
      if (k === 11) throw new Error('stuck: the path at ' + p.s0);
      const far = gap > 6.4, r = far ? 1.3 : Math.max(0.95, Math.min(1.35, gap * 0.23)), g = far ? 1.7 : Math.max(0.75, Math.min(1.9, (gap - 2 * r) / 2));
      const want = Math.max(cur.top - 1.3, Math.min(cur.top + 0.9, first.y + first.hy + rr(0.05, 0.35)));
      place(PLAIN[zi].find((t) => T[t].c && fits(t, want - course.W(p.s0))) || PLAIN[zi][0], () => u, zoneOpts(zi, { wantTop: want, fixedGap: g, r, free: true, ground: gap < 7 }));
    }
    if (conflicts([first])) throw new Error('stuck: the path');
    commit([first], first.type, cursorOf(first), null, null, { walk: true });
    if (flag) { markCheckpoint(first); while (cpNextS <= p.s0 + 26) cpNextS += J.CP_EVERY; }
    const H = HURDLE[zi], a0 = p.s0 + 0.6, n = Math.round((p.s1 - 0.2 - a0) / 9.6), dl = (p.s1 - 0.2 - a0) / n;
    for (let k = 1; k <= n; k++) {
      const lastOne = k === n, s = a0 + dl * k + (lastOne ? 0 : rr(-1.1, 1.1));
      let c;
      if (k % 3 === 2 && !lastOne) c = flat(H[Math.floor(rnd() * H.length)], s, 0, { hx: p.half + 1.1, hz: rr(0.36, 0.44), up: rr(0.72, 0.95), deep: 1.6 });
      else c = flat('mark', s, lastOne ? 0 : (k % 2 ? 1 : -1) * rr(0.25, 1) * off, { r: rr(1.2, 1.5) });
      if (conflicts([c])) continue;
      commit([c], c.type, cursorOf(c), null, null, { walk: true });
      if (c.type === 'mark' && s >= cpNextS && !lastOne) { markCheckpoint(c); while (cpNextS <= s + 3) cpNextS += J.CP_EVERY; }
    }
    return true;
  }

  // ------------------------------------------------------------ lay it all out
  const doPiece = (pc) => {
    const zi = pc.zone;
    if (pc.k === 'path') {
      flowTo(pc.p.s0 - 18, { still: true, noFlag: true });
      const st = snap();
      for (let k = 0; ; k++) try { return pathPiece(pc.p); } catch (e) { if (!/stuck/.test(e.message) || k > 12) throw e; restore(st); }
    }
    if (pc.k === 'pier') return pierPiece();
    if (sOf(cur.x, cur.z) > pc.s + 30) return true;    // (the last one ran long: no room for this one)
    steer = { s: pc.s, d: 0 };
    flowTo(pc.s - 13);
    flowTo(pc.s - 4, { still: true });
    steer = null;
    for (let k = 0; k < 8; k++) {
      const st = snap();
      // (no room for it here: a bridge instead)
      if (k === 5) pc = { ...pc, k: 'bridge', len: 13 };
      let ok = null;
      try {
        const W = course.W(sOf(cur.x, cur.z) + 4);
        if (pc.k === 'swing') { launchDeck(zi); ok = swingPiece(pc.n, zi); }
        else if (pc.k === 'zip') {
          const A = launchDeck(zi, { wantTop: Math.max(cur.top - 0.4, Math.min(cur.top + 0.9, Math.max(cur.top + 0.4, W + pc.drop + 1.3))) });
          const l2 = pc.len - k * 2, sB = sOf(A.x, A.z) + l2 + 2, top = A.y + A.hy;
          ok = zipPiece(zi, l2, Math.max(0.9, Math.min(pc.drop, top - course.W(sB) - 1.0)));
        } else if (pc.k === 'bridge') { launchDeck(zi); ok = bridgePiece(zi, pc.len); }
        else if (pc.k === 'rainbow') { launchDeck(zi); ok = bridgePiece(zi, 22, { arch: 3.2, rise: 1.6 }); }
        else if (pc.k === 'ferry') { launchDeck(zi, zi <= MEADOW ? { wantTop: Math.max(cur.top - 1.3, Math.min(cur.top + 0.8, W + 0.9)) } : {}); ok = ferryPiece(zi); }
        else if (pc.k === 'balloon') { launchDeck(zi); ok = balloonPiece(zi, pc.H); }
        else if (pc.k === 'vapour') ok = vapourPiece(zi, pc.H);
        else if (pc.k === 'throw') { launchDeck(zi, zi === SEA ? { wantTop: Math.max(cur.top - 1.3, Math.min(cur.top + 0.8, W + 1.0)) } : {}); ok = throwPiece(zi); }
        else if (pc.k === 'springs') { launchDeck(zi); ok = springsPiece(zi, pc.n); }
        else if (pc.k === 'tower') { launchDeck(zi, { wantTop: Math.max(cur.top - 1.2, Math.min(cur.top + 0.6, W + 1.4)) }); ok = towerPiece(zi, pc.H, pc.lim); }
        else if (pc.k === 'mill') { launchDeck(zi, { wantTop: Math.max(cur.top - 1.3, Math.min(cur.top + 0.7, W + 0.9)) }); ok = millPiece(zi); }
      } catch (e) { if (!/stuck/.test(e.message)) throw e; }
      if (ok) return true;
      restore(st);
      flowTo(sOf(cur.x, cur.z) + 3, { still: true, noFlag: true });
    }
    problems.push(`${pc.k} at s=${pc.s} could not be laid`);
    return false;
  };
  for (const pc of planPieces()) {
    if (pc.k !== 'path' && pc.k !== 'pier') flowTo(pc.s - 30);
    const s0 = sOf(cur.x, cur.z), r = doPiece(pc);
    if (opts.verbose > 1) console.log(pc.k, pc.zone, pc.s, r, 'from', s0.toFixed(0), 'to', sOf(cur.x, cur.z).toFixed(0));
  }

  // ------------------------------------------------------------ the last steps to the spring on the top
  {
    const E = S_END - 1, g = course.toWorld(E, 0), goalTop = course.way(E);
    flowTo(E - 24, { still: true });
    for (let k = 0; k < 40; k++) {
      const dx = g.x - cur.x, dz = g.z - cur.z, D = Math.hypot(dx, dz), u = { x: dx / D, z: dz / D };
      if (D - extentAlong(cur, u.x, u.z) - 4.2 < 1.9 && cur.top > goalTop - 1.0) break;
      const left = Math.max(1, Math.round((D - extentAlong(cur, u.x, u.z) - 4.2 - 1.4) / 3.6));
      const want = Math.max(cur.top - 1.2, Math.min(cur.top + 0.95, cur.top + (goalTop - 0.7 - cur.top) / left));
      place('snowrock', () => u, zoneOpts(SNOW, { wantTop: want, free: true, fixedGap: rr(1.2, 1.5), r: rr(1.05, 1.2) }));
    }
    const goal = place('goal', () => { const dx = g.x - cur.x, dz = g.z - cur.z, D = Math.hypot(dx, dz); return { x: dx / D, z: dz / D }; }, zoneOpts(SNOW, { wantTop: goalTop, free: true, fixedGap: 1.3, ground: true }))[0];
    goal.cp = checkpoints.length;
    checkpoints.push({ id: goal.id, x: goal.x, y: goal.y + goal.hy, z: goal.z, zone: SNOW, nx: 0, nz: 0, goal: true });
  }

  // ------------------------------------------------------------ afterwards
  const goal = cols[checkpoints[checkpoints.length - 1].id];
  for (let i = 0; i + 1 < path.length; i++) {
    const c = cols[path[i].entry];
    if (c.cp >= 0) { const n = cols[path[i + 1].entry]; checkpoints[c.cp].nx = n.kind === 'mover' ? n.ax : n.x; checkpoints[c.cp].nz = n.kind === 'mover' ? n.az : n.z; }
  }
  // the distance along the route at every step
  const at = (c, end) => (c.kind === 'mover' || c.kind === 'elevator' ? { x: end ? c.bx : c.ax, y: (end ? c.by : c.ay) + c.hy, z: end ? c.bz : c.az } : c.kind === 'wheel' ? { x: c.ax, y: c.ay + (end ? c.wr : -c.wr), z: c.az } : c.kind === 'lift' && end ? { x: c.x, y: c.fy1, z: c.z } : { x: c.x, y: c.y + c.hy, z: c.z });
  const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const R = new Float32Array(path.length);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    R[i] = R[i - 1] + dist3(at(cols[a.entry]), at(cols[a.exit], true)) + dist3(at(cols[a.exit], true), at(cols[b.entry]));
  }
  const stepOf = new Map();
  path.forEach((e, i) => { for (const id of e.ids) stepOf.set(id, i); e.R = R[i]; });
  for (const cp of checkpoints) cp.dist = R[stepOf.get(cp.id)];
  const cpMap = thinCheckpoints(cols, checkpoints, J.CP_KEEP);
  for (const c of cols) {
    if (c.kind === 'ground') continue;
    const x = c.kind === 'mover' ? c.ax : c.x, z = c.kind === 'mover' ? c.az : c.z;
    c.s = sOf(x, z); c.zone = peakZoneAt(c.s + (c.kind === 'checkpoint' ? 3 : 0));
  }
  checkpoints.forEach((cp) => { cp.zone = cols[cp.id].zone; });

  // ------------------------------------------------------------ drops of the spring: off to the side, in the air, behind the bushes of a path
  const alts = [];
  {
    const ir = mulberry32(seed ^ 0x1d01), inAir = [], side = [], onPath = [];
    for (const f of [...ropes.filter((r, i) => i % 3 === 1), ...zips.filter((z, i) => i % 2 === 0)]) {
      if (inAir.length >= 8) break;
      if (f.L !== undefined && f.y !== undefined) inAir.push({ x: f.x + f.ux * 1.2, y: f.y - f.L * 0.98 + 0.4, z: f.z + f.uz * 1.2, air: true, s: f.s });
      else inAir.push({ x: f.ax + (f.bx - f.ax) * 0.55, y: cableY(f, 0.55) - J.ZIP.HANG + 0.9, z: f.az + (f.bz - f.az) * 0.55, air: true, s: f.s0 });
    }
    PATHS.forEach((p, i) => {
      if (i % 3 !== 1) return;
      const s = p.s0 + (p.s1 - p.s0) * (0.35 + 0.3 * ir()), d = (i % 2 ? 1 : -1) * (p.half + 0.4), q = course.toWorld(s, d), h = course.land(q.x, q.z);
      if (h > -1e6) onPath.push({ x: q.x, y: h + 1.0, z: q.z, s, path: true });
    });
    const want = J.IDOLS - inAir.length - onPath.length, clearOf = (s) => !side.some((o) => Math.abs(o.s - s) < 25);
    for (let k = 0; side.length < want && k < want * 3; k++) {
      const sT = 40 + ((k % want) + 0.5 + (k >= want ? ir() - 0.5 : 0)) * (S_END - 100) / want;
      const cand = [];
      for (let i = 1; i + 1 < path.length; i++) {
        const c = cols[path[i].exit];
        if (!PEAK_STATIC.has(c.type) || c.kind === 'checkpoint' || c.path || c.tower || ['landing', 'launch', 'pier'].includes(c.type)) continue;
        if (Math.abs(c.s - sT) < 45 && clearOf(c.s)) cand.push(i);
      }
      let done = false;
      for (let q = 0; q < cand.length * 2 && !done; q++) {
        const i = cand[Math.floor(ir() * cand.length)], c = cols[path[i].exit], f = course.frame(c.s), pr = course.project(c.x, c.z);
        for (let a = 0; a < 8 && !done; a++) {
          const sg = (pr.d > 0 ? -1 : 1) * (a < 5 ? 1 : -1), ang = Math.atan2(f.tx * sg, -f.tz * sg) + (ir() - 0.5) * 1.1, dx = Math.cos(ang), dz = Math.sin(ang);
          const r = 1.05 + ir() * 0.2, e0 = extentAlong(c, dx, dz) + 1.1 + ir() * 0.5 + r, x = c.x + dx * e0, z = c.z + dz * e0, pp = course.project(x, z), zi = peakZoneAt(pp.s);
          const top = c.y + c.hy + (ir() - 0.3) * 0.7, type = PLAIN[zi].find((t) => T[t].c && fits(t, top - course.W(pp.s)));
          if (!type || Math.abs(pp.d) + r > course.halfW(pp.s) || !overWater(x, z, r, top)) continue;
          const y0 = footAt(x, z), K = T[type], hy = K.t ? K.t / 2 : (top - y0) / 2;
          const o = collider({ shape: 'cyl', r, hy, y: top - hy, x, z, zone: zi, type, foot: zi === CLOUDS ? undefined : y0, tint: Math.floor(ir() * 8), v: ir() });
          o.bnd = bound(o);
          let bad = hitsAir(o.bnd);
          for (const k2 of around(o.bnd)) {
            if (bad) break;
            if (k2.id === c.id) continue;
            const b = k2.bnd;
            if (o.bnd.y0 >= b.y1 || b.y0 >= o.bnd.y1) continue;
            const ddx = o.bnd.x - b.x, ddz = o.bnd.z - b.z, rq = o.bnd.r + b.r + 0.5;
            if (ddx * ddx + ddz * ddz < rq * rq) bad = true;
          }
          if (bad) continue;
          add(o); o.s = pp.s; o.idolSpot = true;
          side.push({ x, y: top + 1.0, z, s: pp.s, plat: o.id });
          alts.push([path[i], { ids: [o.id], type, entry: o.id, exit: o.id }, path[i]]);
          done = true;
        }
      }
    }
    if (side.length < want) problems.push(`only ${side.length} of ${want} drops beside the way`);
    idols.push(...[...inAir, ...onPath, ...side].sort((a, b) => a.s - b.s));
  }

  // what reaches past the box one stands on carries the hero too: a boat's bow, a whale's back
  for (const c of cols) layDeck(c, deckOf(c));
  course.coverPlatforms(cols, air);
  course.shaped = true;       // (the steps stand: now the cliffs and the water round the paths)
  const dynamic = cols.filter((c) => c.dynamic), routeLen = R[R.length - 1];
  // the ground of the paths, as a thing to stand on
  const land = collider({ shape: 'box', hx: 1e6, hz: 1e6, hy: 0, kind: 'land', type: 'land', render: false });
  land.id = -7;
  // how far along the route a place on a path is (between the marks)
  const progAt = (s) => {
    let i = 0;
    for (let k = 1; k < path.length; k++) if (cols[path[k].entry].path && cols[path[k].entry].s <= s) i = k; else if (cols[path[k].entry].s > s + 40) break;
    return R[i] + Math.max(0, Math.min(12, s - cols[path[i].entry].s));
  };
  if (opts.check && !opts.lax) {
    checkpoints.forEach((k, i) => { const c = cols[k.id]; if (!c || c.cp !== i) problems.push(`flag ${i}: on #${k.id}, not its platform`); });
    if (routeLen < 10000) problems.push(`the route is only ${routeLen.toFixed(0)} m`);
  }
  return {
    map: 'peak', colliders: cols, dynamic, checkpoints, cpMap, cpv: 1, path, alts, goal, summitY: goal.y + goal.hy,
    course, routeLen, stepOf, ropes, zips, monkeys: [], holds: new Holds(ropes, zips), fields, idols, land, landAt: (x, z) => course.land(x, z), progAt,
    dives: dynamic.filter((c) => c.kind === 'dive'), bridges: bridgeList.map((b) => ({ planks: b.ids, ...b })),
    features: { ...feat, goal: { x: goal.x, y: goal.y + goal.hy, z: goal.z } },
    zones: PEAK_ZONES, staticTypes: PEAK_STATIC, problems, backs,
  };
}
