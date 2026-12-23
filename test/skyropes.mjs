// „Небесен път“: нито едно въже, прът или рамка не минава през стъпало, през
// мястото на героя над него (2 м) или през балон; всяка висяща платформа и
// всяка линия си има опора. Въжетата се взимат от самата картина (skyParts),
// платформите се движат по часовника им.
import * as THREE from 'three';
import { generateSky } from '../src/sky/skyLevel.js';
import { skyParts, bridgeParts, lineParts } from '../src/sky/skyParts.js';
import { hangLines } from '../src/sky/skyRopes.js';
import { envelopeOf } from '../src/sky/skyCourse.js';
import { updateSkyDynamics } from '../src/sky/skyDynamics.js';
import { updateDynamics } from '../src/level.js';

const HEAD = 2.0, EPS = 0.02, V = THREE.Vector3;
const level = generateSky(), C = level.colliders;
const errors = [];
const say = (e) => { if (errors.length < 25) errors.push(e); else errors.more = (errors.more || 0) + 1; };

// оста на един прът — от собствените му върхове
function segments(p) {
  const g = p.geo, a = g.attributes.position, pr = g.parameters || {}, v = new V();
  if (g.type === 'CylinderGeometry' && pr.openEnded) {
    const n = pr.radialSegments, A = new V(), B = new V();
    for (let i = 0; i < n; i++) { A.add(v.fromBufferAttribute(a, i)); B.add(v.fromBufferAttribute(a, i + n + 1)); }
    return [[A.multiplyScalar(1 / n), B.multiplyScalar(1 / n), pr.radiusTop, p.mat]];
  }
  if (g.type === 'TorusGeometry' && pr.radius > 1) {
    const m = pr.tubularSegments, k = pr.radialSegments, pts = [];
    for (let i = 0; i <= m; i++) { const c = new V(); for (let j = 0; j < k; j++) c.add(v.fromBufferAttribute(a, j * (m + 1) + i)); pts.push(c.multiplyScalar(1 / k)); }
    return pts.slice(1).map((q, i) => [pts[i], q, pr.tube, p.mat]);
  }
  return [];
}
const lib = { tile: () => [1, 1] }, parts = skyParts();
const local = C.map((c) => (c.render === false && c.kind !== 'goal' ? [] : parts(c, lib).flatMap(segments)));
const bridges = bridgeParts(level).flatMap(segments);
const lines = level.lines.flatMap((L) => lineParts({ ...level, lines: [L] }).flatMap(segments).map((s) => [...s, L.type]));

// стъпалата, по клетки
const steps = C.filter((c) => c.solid && !c.noStand && c.kind !== 'lift' && c.type !== 'thermal' && c.kind !== 'furn');
const G = 8, grid = new Map(), key = (i, k) => i * 100003 + k;
const put = (c, x, z, m) => {
  for (let i = Math.floor((x - m) / G); i <= Math.floor((x + m) / G); i++) for (let k = Math.floor((z - m) / G); k <= Math.floor((z + m) / G); k++) {
    const q = key(i, k);
    if (!grid.has(q)) grid.set(q, new Set());
    grid.get(q).add(c);
  }
};
for (const c of steps) {
  put(c, c.x, c.z, 3.5 + c.br);
  if (c.kind === 'mover') for (let i = 0; i <= 4; i++) put(c, c.ax + (c.bx - c.ax) * i / 4, c.az + (c.bz - c.az) * i / 4, 1.5 + c.br);
}
function around(a, b) {
  const out = new Set(), n = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / (G / 2)) + 1;
  for (let i = 0; i <= n; i++) for (const c of grid.get(key(Math.floor((a.x + (b.x - a.x) * i / n) / G), Math.floor((a.z + (b.z - a.z) * i / n) / G))) || []) out.add(c);
  return out;
}
const seen = new Set();
function test(a, b, r, owner, what) {
  const half = a.distanceTo(b) / 2, my = (a.y + b.y) / 2, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
  for (const c of around(a, b)) {
    if (c === owner || (owner && owner.group && owner.group === c.group) || (what === 'парапет' && c.type === 'bridge')) continue;
    if (Math.abs(my - c.y) > half + c.hy + HEAD || Math.hypot(mx - c.x, mz - c.z) > half + c.br + 0.2) continue;
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), n = Math.max(2, Math.ceil(half * 2 / 0.08));
    for (let i = 0; i <= n; i++) {
      const t = i / n, y = a.y + (b.y - a.y) * t;
      // (най-долните 3 см: тук за дъното му са вързани въжета на друго)
      if (y < c.y - c.hy + 0.03 || y > c.y + c.hy + HEAD) continue;
      const dx = a.x + (b.x - a.x) * t - c.x, dz = a.z + (b.z - a.z) * t - c.z;
      const s = c.shape === 'cyl' ? Math.hypot(dx, dz) - c.r : Math.max(Math.abs(cs * dx - sn * dz) - c.hx, Math.abs(sn * dx + cs * dz) - c.hz);
      if (s > r) continue;
      const k = `${what}${owner ? ' на ' + owner.type + '#' + owner.id : ''} ${y <= c.y + c.hy + EPS ? 'минава през' : 'е над'} ${c.type}#${c.id} (y ${Math.round(c.y + c.hy)})`;
      if (!seen.has(k)) { seen.add(k); say(k); }
      break;
    }
  }
}

// всичко, което виси, виси на нещо; твърдите въжета са там, където се виждат
let hung = 0;
for (const c of C) {
  if (!c.posts) continue;
  hung++;
  const h = c.hang;
  if (!h || (h.x === undefined && !h.to && !h.trolley)) { say(`${c.type}#${c.id} не виси на нищо (y ${Math.round(c.y + c.hy)})`); continue; }
  const L = hangLines(c, c.hy, { x: 0, y: h.y - c.y - (h.trolley ? 0.35 : 0), z: 0 }, h), a = c.att && c.att[0];
  if (L && a && Math.abs(a.y1 - L.H) > 0.02) say(`${c.type}#${c.id}: твърдите въжета са до ${a.y1.toFixed(2)} м, а се виждат до ${L.H.toFixed(2)} м`);
}

for (const T of [0, 1.3, 2.9, 4.4, 6.1, 8.3]) {
  updateDynamics(level.dynamic, T); updateSkyDynamics(level.dynamic, T);
  C.forEach((c, i) => {
    if (T && !c.dynamic) return;
    const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), th = c.tilt || 0;
    // (въжетата на махалото остават прави от въртенето му)
    const w = (p, rope) => {
      const x = rope ? p.x + Math.sin(th) * (p.y - c.hy) : p.x, y = rope ? c.hy + Math.cos(th) * (p.y - c.hy) : p.y;
      return new V(c.x + cs * x + sn * p.z, c.y + y, c.z - sn * x + cs * p.z);
    };
    for (const [a, b, r, mat] of local[i]) {
      const rope = mat === 'rope' || mat === 'ropeOld', sw = c.kind === 'pendulum' && rope, A = w(a, sw), B = w(b, sw);
      test(A, B, r, c, rope ? 'въже' : 'прът');
      if (T) continue;
      const d = B.clone().sub(A), L = d.lengthSq() || 1;
      for (const bl of level.balloons) {
        const e = envelopeOf(bl);
        if (bl.follow === c.id) continue;
        const t = Math.max(0, Math.min(1, ((e.x - A.x) * d.x + (e.y - A.y) * d.y + (e.z - A.z) * d.z) / L));
        if (Math.hypot(A.x + d.x * t - e.x, A.y + d.y * t - e.y, A.z + d.z * t - e.z) < e.r - 0.15) { const k = `въже на ${c.type}#${c.id} минава през балон (y ${Math.round(e.y)})`; if (!seen.has(k)) { seen.add(k); say(k); } }
      }
    }
  });
  for (const L of level.lines) {
    if (L.type !== 'hoist') continue;     // (въжетата на асансьорите: до клетката и до тежестта)
    const c = C[L.cage], q = C[L.cw];
    test(new V(c.x, c.y + c.hy + 3.1, c.z), new V(c.x, L.y1, c.z), 0.03, c, 'въже');
    if (q) test(new V(q.x, q.y + q.hy, q.z), new V(q.x, L.y1, q.z), 0.03, q, 'въже');
  }
  if (!T) for (const [a, b, r] of bridges) test(a, b, r, null, 'парапет');
  for (const [a, b, r, , type] of lines) test(a, b, r, null, 'линия ' + type);
}

// и всяка линия има въже нагоре
for (const L of level.lines) if (['pulley', 'hoist', 'rail', 'swingbar'].includes(L.type) && (!L.up || !L.up.length || L.up.some((q) => !q))) say(`линия ${L.type} без въже нагоре (y ${Math.round(L.y1 || L.y || 0)})`);

if (errors.length) { console.error('Небе — въжета: ' + (errors.length + (errors.more || 0)) + ' проблема\n  ' + errors.join('\n  ')); process.exit(1); }
console.log(`Небе — въжета: ${steps.length} стъпала, ${hung} висящи площадки, ${level.balloons.length} балона: нито едно въже не минава през стъпало или балон.`);
