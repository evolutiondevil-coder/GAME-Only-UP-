// The checkpoints, in every map: known from afar and never in the way.
//   1. all of them come from one place (src/real/cpFlag.js): a badge on the
//      floor, a rim round the edge, and a flag (in the neon look a sign in a
//      pillar of light); orange while it waits, green once it is taken;
//   2. the badge and the rim lie on their own platform, the cloth is over the
//      heads and in nobody's step, the pole stands in no step;
//   3. in the comic a word shows only when a checkpoint is taken: small, beside
//      the hero, for a moment. It never covers him or the way on.
//   node --no-warnings test/flags.mjs [map ...]   (SHOW=1: the figures)
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { MAPS } from '../src/maps.js';
import { placesOf } from '../src/level.js';
import { CP, badgeGeometry, badgeOf, neonCheckpoints, setCheckpoints, setNeonCheckpoints, updateCheckpoints, updateNeonCheckpoints } from '../src/real/cpFlag.js';
import { SHOUT, shoutAt, sideOf } from '../src/book/bookShout.js';
import { COMIC } from '../src/book/bookConfig.js';

// (no canvas here: the emblem on the cloth and the glow stay unpainted)
const ink = new Proxy(() => ink, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : ink), set: () => true, apply: () => ink }); globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ink }) };
const only = process.argv.slice(2); let bad = 0; const fail = (m) => { bad++; if (bad < 40) console.log('FAIL', m); };
const cap = (m) => m[0].toUpperCase() + m.slice(1), WORLD = { tower: 'real/RealWorld', city: 'city/RealCityWorld' }, NEON = { tower: 'world', city: 'city/CityWorld' };

// 1. one look: orange and green are far apart, also in how light they are to who does not tell them apart
{ const l = (h) => { const c = new THREE.Color(h); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; }, a = l(CP.WAIT), b = l(CP.DONE), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (k < 1.2) fail(`waiting and taken are as light as each other (${k.toFixed(2)})`); }

for (const map of Object.keys(MAPS)) {
  if (only.length && !only.includes(map)) continue;
  const file = WORLD[map] || `${map}/${cap(map)}World`, src = readFileSync(new URL(`../src/${file}.js`, import.meta.url), 'utf8');
  const L = map === 'tower' ? (await import('../src/level.js')).generateLevel() : (await import(`../src/${map}/${map}Level.js`))['generate' + cap(map)]({ check: false }), W = (await import(`../src/${file}.js`))[file.split('/').pop()], C = L.colliders, n0 = C.length;
  // (the world itself is not built: only its flags, with the land they ask for)
  const w = Object.create(W.prototype); Object.assign(w, { level: L, C: L.course, scene: { add() {} }, glowTex: new THREE.Texture(), gh: -1 }); (w.buildFlags || w.buildCheckpoints).call(w);
  const want = L.checkpoints.filter((c) => !c.goal).length; if (!w.flags || w.flags.length !== want) { fail(`${map}: ${w.flags ? w.flags.length : 'no'} flags for ${want} checkpoints`); continue; }
  let tight = 0; const poles = C.slice(n0).filter((q) => q.type === 'flagpole');
  for (const f of w.flags) {
    const cp = L.checkpoints[f.i], c = C[cp.id], who = `${map}: checkpoint ${f.i}`; if (!f.i) { if (f.badge) fail(`${who}: the start has a badge`); continue; }
    if (!f.badge) { fail(`${who}: no badge on its floor`); continue; } if (!f.fits) tight++;
    const { r, rim } = badgeOf(c), X = c.shape === 'cyl' ? c.r : c.hx, Z = c.shape === 'cyl' ? c.r : c.hz; if (r < 0.55) fail(`${who}: its badge is only ${r.toFixed(2)} m`); if (!rim && r < 1.6) fail(`${who}: neither a rim nor a large badge`);
    const p = badgeGeometry(c).attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), o = c.shape === 'cyl' ? Math.hypot(x, z) - X : Math.max(Math.abs(x) - X, Math.abs(z) - Z); if (o > 0.06 || p.getY(i) > 0.05) { fail(`${who}: its badge lies past its edge (${o.toFixed(2)}) or stands up (${p.getY(i).toFixed(2)})`); break; } }
    if (f.h - CP.H < 2.1) fail(`${who}: the cloth hangs ${(f.h - CP.H).toFixed(1)} m over the floor: into the faces`);
  }
  // the poles: in no step, wherever it goes
  for (const q of poles) for (const c of C) {
    if (c === q || c.type === 'flagpole' || c.kind === 'ground' || c.solid === false || Math.abs(c.x - q.x) > 40 || Math.abs(c.z - q.z) > 40 || c.hx > 40) continue;
    for (const [x, y, z] of c.dynamic ? placesOf(c) : [[c.x, c.y, c.z]]) {
      if (y - c.hy > q.y + q.hy - 0.05 || y + c.hy < q.y - q.hy + 0.5) continue; const dx = q.x - x, dz = q.z - z, cs = Math.cos(c.yaw || 0), sn = Math.sin(c.yaw || 0);
      if (c.shape === 'cyl' ? Math.hypot(dx, dz) < c.r - 0.05 : Math.abs(cs * dx - sn * dz) < c.hx - 0.05 && Math.abs(sn * dx + cs * dz) < c.hz - 0.05) { fail(`${map}: the pole of a flag at ${q.x.toFixed(1)}, ${q.z.toFixed(1)} stands in ${c.type || c.kind} ${c.id}`); break; }
    }
  }
  if (tight > want * 0.06) fail(`${map}: ${tight} of ${want} flags have no free place for their cloth`);
  // taken one after another
  w.setCheckpointState(0); const F = w.flags, two = F[Math.min(2, F.length - 1)]; for (let i = 0; i < 30; i++) updateCheckpoints(F, i / 30, 1 / 30); const col = (f) => f.clothMat.color.getHex();
  if (col(two) !== CP.WAIT || two.u.uOn.value > 0.1) fail(`${map}: a waiting checkpoint is not orange`); w.setCheckpointState(two.i, true); for (let i = 0; i < 60; i++) updateCheckpoints(F, i / 30, 1 / 30);
  if (col(two) !== CP.DONE || two.u.uOn.value < 0.9) fail(`${map}: a taken checkpoint is not green`); setCheckpoints(F, -1); updateCheckpoints(F, 0, 1 / 30); if (col(two) !== CP.NONE || two.badge.visible) fail(`${map}: without checkpoints (hardcore) they still look like checkpoints`);
  if (NEON[map]) {
    const s = readFileSync(new URL(`../src/${NEON[map]}.js`, import.meta.url), 'utf8'); if (!/neonCheckpoints\(this\.scene, this\.level\)/.test(s)) fail(`${map}, neon: its checkpoints are not those of cpFlag.js`);
    const N = neonCheckpoints({ add() {} }, L), cam = new THREE.Vector3(), a = N[0].g.position; if (N.length !== want - 1) fail(`${map}, neon: ${N.length} signs`); setNeonCheckpoints(N, 0);
    updateNeonCheckpoints(N, 0, 0.1, cam.set(a.x + 20, a.y, a.z)); if (!N[0].sign.visible) fail(`${map}, neon: the sign is not seen from afar`); updateNeonCheckpoints(N, 0, 0.1, cam.set(a.x + 5, a.y + 2, a.z)); if (N[0].sign.visible) fail(`${map}, neon: the sign hangs before the camera of who stands there`);
  }
  if (process.env.SHOW) console.log(`  ${map}: ${want} checkpoints, ${tight} without a free place for the cloth, ${poles.length} poles`);
  void src;
}

// 3. the words of the comic
if (!only.length || only.includes('book')) {
  const { BookWorld } = await import('../src/book/BookWorld.js'), cam = new THREE.PerspectiveCamera(62, 2340 / 1080, 0.1, 500), f = { x: 0, y: 0, z: 0 }, w = Object.create(BookWorld.prototype), P = new THREE.Vector3(), Q = new THREE.Vector3();
  Object.assign(w, { flags: [], shoutK: 0, shout: null, fall: { y: 0, vy: 0, air: 0 }, shouts: Array.from({ length: 4 }, () => ({ m: new THREE.Object3D(), t: 9 })), level: { checkpoints: [{}, { nx: 6, nz: 6 }] } }); w.shouts.forEach((s) => { s.m.visible = false; });
  const step = (t) => { cam.position.set(f.x - 1, f.y + 3.1, f.z - 6); cam.lookAt(f.x, f.y + 1.2, f.z); cam.updateMatrixWorld(); w.updateShouts(1 / 60, f, COMIC, cam); void t; return w.shouts.filter((s) => s.m.visible); };
  let vy = 0, rest = 0, seen = 0; for (let i = 0; i < 900; i++) { if (rest > 0) rest--; else { vy -= 24 / 60; f.y += vy / 60; } f.z += 5 / 60; if (f.y < 0) { f.y = 0; vy = 9; rest = 12; } seen += step(i).length; } if (seen) fail(`book: jumping about in the comic brings words up (${seen} pictures with one)`);
  f.y = 0; w.setCheckpointState(1, true); let shown = 0, most = 0; for (let i = 0; i < 300; i++) {
    for (const { m } of step(i)) {
      shown++; const s = m.scale.x, up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1), right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0); P.copy(m.position).project(cam); Q.copy(m.position).addScaledVector(up, s * SHOUT.HALF[1]).project(cam); const hh = Math.abs(Q.y - P.y); Q.copy(m.position).addScaledVector(right, s * SHOUT.HALF[0]).project(cam); const hw = Math.abs(Q.x - P.x);
      most = Math.max(most, hh); const H = new THREE.Vector3(f.x, f.y + 1, f.z).project(cam); if (Math.abs(P.x - H.x) - hw < 0.12) fail('book: the word covers the hero');
    }
  }
  if (!shown) fail('book: a checkpoint of the comic is taken without a word'); if (shown > 100) fail(`book: the word stays for ${(shown / 60).toFixed(1)} s`); if (most > 0.24) fail(`book: the word takes ${(most * 100).toFixed(0)}% of the height of the picture`);
  if (sideOf(cam, f, { x: f.x + 6, z: f.z + 6 }) === sideOf(cam, f, { x: f.x - 6, z: f.z + 6 })) fail('book: the word is always on the same side, also over the way on'); void shoutAt;
  if (process.env.SHOW) console.log(`  comic: shown for ${(shown / 60).toFixed(1)} s, ${(most * 100).toFixed(0)}% of the height`);
}
console.log(bad ? `flags: ${bad} bad` : 'flags: ok'); process.exit(bad ? 1 : 0);
