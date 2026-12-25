// The mistakes that kept coming back in the maps, looked for in all of them at once:
//   1. what moves is drawn wherever it gets to (the ball it is culled by holds
//      its whole way: the page that carries the hero must not vanish halfway);
//   2. a wheel that lifts one: all of it on the far side of the boards, held by
//      what runs under them (nobody walks through a rim or its spokes);
//   3. a liana is thin, and every hero hangs behind it, not round it.
//   node --no-warnings test/shapes.mjs [map ...]   (SHOW=1: the figures)
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import { updateDynamics, resetDynamics } from '../src/level.js';
import { MarketWorld } from '../src/market/MarketWorld.js';
import { JungleWorld } from '../src/jungle/JungleWorld.js';
import { Kit } from '../src/trail/trailMesh.js';
import { MAPS } from '../src/maps.js';
import { HEROES } from '../src/characters.js';
import { PlayerView } from '../src/playerView.js';
import { modelParts, farRim } from '../src/real/models.js';
import { RIVER_MODELS } from '../src/river/riverModels.js';
import { JUNGLE as JUNGLE_CFG } from '../src/jungle/jungleConfig.js';

const seen = [], only = process.argv.slice(2), show = (m) => { if (process.env.SHOW) console.log('  ' + m); }, on = (m) => !only.length || only.includes(m); let bad = 0;
const fail = (m) => { bad++; console.log('FAIL', m); };
const verts = (g) => { const p = g.attributes.position, out = []; for (let i = 0; i < p.count; i++) out.push([p.getX(i), p.getY(i), p.getZ(i)]); return out; };

// (the small painted spots of the heroes: no canvas here)
const ink = new Proxy({}, { get: () => () => ink, set: () => true }); globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ink }) };
for (const map of Object.keys(MAPS)) {      // (every map that is built of pieces, the new ones too)
  const own = new URL(`../src/${map}/${map}Parts.js`, import.meta.url); if (!on(map) || !existsSync(own) || !(await import(own)).partsFor) continue;
  const L = (await import(`../src/${map}/${map}Level.js`))['generate' + map[0].toUpperCase() + map.slice(1)]({ check: false }), P = await import(`../src/${map}/${map}Pieces.js`), C = L.colliders; seen.push(map);
  // 1. the ball round the way of what moves (MarketWorld.round), against where it really goes in a minute
  const D = L.dynamic.filter((c) => c.render !== false), B = D.map((c) => MarketWorld.prototype.round.call({ C: L.course }, [c])), most = new Map();
  resetDynamics(L);
  for (let t = 0; t < 60; t += 0.2) {
    for (const c of L.dynamic) if (c.called) c.pe = Math.min(1, t / 20);
    updateDynamics(L.dynamic, t, 0.2);
    D.forEach((c, i) => { const over = Math.hypot(c.x - B[i].x, c.y - B[i].y, c.z - B[i].z) + c.br - B[i].r, q = most.get(c.type); if (!q || over > q[0]) most.set(c.type, [over, c, t]); });
  }
  for (const [type, [over, c, t]] of most) if (over > 0) fail(`${map}: ${type} (${c.kind}, at ${Math.round(c.s)} m) leaves the ball it is drawn by by ${over.toFixed(1)} m after ${t.toFixed(0)} s: it vanishes there`);
  show(`${map}: ${D.length} moving things, the nearest to its edge: ${[...most].sort((a, b) => b[1][0] - a[1][0]).slice(0, 3).map(([k, v]) => `${k} ${v[0].toFixed(1)}`).join(', ')}`);
  resetDynamics(L);
  // 2. the wheels: in their own frame (z: the way on; one steps on from -z)
  for (const w of L.features.wheels) {
    const K = new Kit(); K.reset(); K.base?.(0, 0, 0, 0); const tray = C[w.ids[0]], hz = tray.hz, n = w.ids.length, old = map === 'market' || map === 'book'; if (old) P.rimFor(K, tray.zone, w.R, true); else P.rimFor(K, w, true);
    let near = 0, worst = null; const V = verts(K.geometry()); if (V.length < 50) fail(`${map}: the wheel at ${Math.round(w.s)} m has no rim`);
    for (const [x, y, z] of V) {
      if (z > hz - 0.02 || (z > hz - 0.3 && Math.hypot(x, y) < w.R - 1.4)) continue;   // (the hub may stand out a little: no board passes there)
      // before the far edge of the boards: only what runs under one of them (it is drawn 0.2 m lower)
      let under = false; for (let k = 0; k < n && !under; k++) { const a = -Math.PI / 2 + (k / n) * Math.PI * 2; under = Math.hypot(x - Math.cos(a) * w.R, y - Math.sin(a) * w.R) < 0.2 && z > -hz; }
      if (!under) { near++; worst = [x, y, z]; }
    }
    if (near) fail(`${map}: the wheel at ${Math.round(w.s)} m stands on the side one steps on from, or through its boards: ${near} points, e.g. ${worst.map((v) => v.toFixed(2))}`);
    show(`${map}: wheel at ${Math.round(w.s)} m, R ${w.R}, ${V.length} points`);
  }
  // 3. the lianas
  for (const zone of new Set(L.ropes.map((r) => r.zone))) {
    const r = L.ropes.find((q) => q.zone === zone), K = new Kit(); K.reset(); K.base?.(0, 0, 0, 0); P.ropeFor(K, zone, r.L + 0.4, true, 0); let in_ = 0;
    for (const [x, y, z] of verts(K.geometry())) if (y < -0.7) in_ = Math.max(in_, Math.hypot(x, z));
    if (in_ > 0.24) fail(`${map}: the liana of zone ${zone} is ${in_.toFixed(2)} m thick (at most 0.24 from its middle)`); show(`${map}: liana of zone ${zone}: ${in_.toFixed(2)} m from its middle`);
  }
}
// the wheels of the river and the peak: two rims were modelled, the one on the near side (+z there) is taken away
if (on('river') || on('peak')) {
  const whole = modelParts(RIVER_MODELS.millwheel, () => 1).flatMap((p) => verts(p.geo)), far = farRim(modelParts(RIVER_MODELS.millwheel, () => 1)); let most = -9; const hz = 0.6;
  for (const p of far) { const I = p.geo.index, V = verts(p.geo); for (let i = 0; i < (I ? I.count : V.length); i++) { const [x, y, z] = V[I ? I.getX(i) : i]; if (Math.hypot(x, y) > 1) most = Math.max(most, z); } }
  if (!whole.some((v) => v[2] > hz)) fail('river: the model of the wheel has changed'); if (most > -hz) fail(`river, peak: the mill wheel reaches to ${most.toFixed(2)} on the side one steps on from (its boards begin at ${-hz})`); show(`river, peak: the rim begins at ${most.toFixed(2)}`);
}
// the vines of the jungle (the town, the peak)
if (on('jungle')) {
  const w = { lib: { get: () => new THREE.MeshBasicMaterial() }, scene: new THREE.Scene(), level: { ropes: [{ x: 0, y: 0, z: 0, L: 4.5, ux: 0, uz: 1 }] } }; JungleWorld.prototype.buildRopes.call(w); let most = 0;
  for (const [x, y, z] of verts(w.ropes[0].m.geometry)) if (y < -0.7) most = Math.max(most, Math.hypot(x, z)); if (most > 0.24) fail(`jungle: the vine is ${most.toFixed(2)} m thick`); show(`jungle: vine ${most.toFixed(2)} m from its middle`);
}
// every hero on a liana that hangs straight and one that is swung far out: is the body behind it (the hands and the arms are at it)
if (on('heroes')) for (const h of HEROES) for (const tilt of [0, 0.5, -0.45]) {
  const view = new PlayerView(new THREE.Scene(), { hero: h.id, lights: false, blob: false }), HAND = JUNGLE_CFG.SWING.HAND, grip = new THREE.Vector3(0, 10, 0), axis = new THREE.Vector3(0, -Math.cos(tilt), Math.sin(tilt)), fwd = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
  const s = { x: 0, y: grip.y - HAND, z: 0, vx: 0, vy: 0, vz: 0, facing: 0, grounded: false, hang: false, hold: 'swing', grip, tilt, swingW: 0, run: 0 };
  let T = 0; for (let i = 0; i < 90; i++) { T += 1 / 60; view.update(1 / 60, s, null, T); }
  const rg = view.rig, arms = new Set(), mark = (o) => o && o.traverse((q) => arms.add(q)); if (rg.quad) for (const k of ['LF', 'RF']) mark(rg.legs[k].u || rg.legs[k].p); else { mark(rg.shL); mark(rg.shR); }
  view.holder.updateMatrixWorld(true); let front = -9, where = '', hands = 0;
  view.holder.traverse((m) => {
    if (!m.isSkinnedMesh || !m.geometry.attributes.aX) return; for (let q = m; q; q = q.parent) if (!q.visible) return;
    const g = m.geometry, p = g.attributes.position, p1 = g.attributes.aP1, si = g.attributes.skinIndex, ax = g.attributes.aX, bones = m.skeleton.bones, M = bones.map((b) => b.matrixWorld), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i).applyMatrix4(M[si.getX(i)]); const w = ax.array[i * 4] / 255; if (w) a.lerp(b.fromBufferAttribute(p1, i).applyMatrix4(M[si.getY(i)]), w);
      a.sub(grip); const al = a.dot(axis), f = a.dot(fwd); if (Math.abs(a.x) > 0.1 || al > 1.0) continue; if (arms.has(bones[si.getX(i)]) || arms.has(bones[si.getY(i)])) { hands++; continue; }
      if (f > front) { front = f; where = `${al > 0 ? 'under' : 'over'} the hands by ${Math.abs(al).toFixed(2)}`; }
    }
  });
  if (front < -8 || !hands) fail(`${h.id}: nothing measured`); else if (front > -0.085) fail(`${h.id} hangs through the liana (${tilt}): its front is ${(-front).toFixed(2)} m behind the middle, at least 0.09, ${where}`);
  show(`${h.id} (${tilt}): the body ends ${(-front).toFixed(2)} m behind the middle of the liana, ${where}`);
}
console.log(`maps of pieces: ${seen.join(', ')}`); console.log(bad ? `shapes: ${bad} bad` : 'shapes: ok'); process.exit(bad ? 1 : 0);
