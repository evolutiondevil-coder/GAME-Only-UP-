// Simulates a simple bot on every consecutive pair of path platforms and
// checks that each jump is possible with a SINGLE jump (double jump is spare).
//   node test/reach.mjs [--map=river|city|sky|house|volcano] [--double] [--run=0.88 --acc=0.75]
// (sky: the side paths of a map, level.alts, are tested too)
import { generateLevel } from '../src/level.js';
import { generateRiver } from '../src/river/riverLevel.js';
import { generateCity } from '../src/city/cityLevel.js';
import { generateSky } from '../src/sky/skyLevel.js';
import { generateHouse } from '../src/house/houseLevel.js';
import { generateVolcano } from '../src/volcano/volcanoLevel.js';
import { createPlayer, placePlayer, stepPlayer, footprintHit, setBounds, setFields, fieldAt } from '../src/physics.js';
import { PHYS } from '../src/config.js';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const MAP = arg('map', 'tower');
const level = MAP === 'river' ? generateRiver() : MAP === 'city' ? generateCity() : MAP === 'sky' ? generateSky({ check: true }) : MAP === 'house' ? generateHouse({ check: true }) : MAP === 'volcano' ? generateVolcano({ check: true }) : generateLevel();
if (level.genMs !== undefined) console.log('generated in', level.genMs, 'ms');
if (level.problems && level.problems.length) { console.log('LAYOUT PROBLEMS:\n  ' + level.problems.join('\n  ')); process.exit(1); }
const cols = level.colliders;
const path = level.path;
const allowDouble = process.argv.includes('--double');
// --run=0.88 --acc=0.75: test with a hero's own movement feel (the animals)
const RUN_K = +arg('run', 1), ACC_K = +arg('acc', 1);
if (level.course) setBounds((p) => level.course.clampPlayer(p));
else if (level.bounds) setBounds(level.bounds);
setFields(level.fields || []);

const counts = {};
for (const s of path) counts[s.type] = (counts[s.type] || 0) + 1;
console.log(`[${MAP}] platform steps:`, path.length, 'colliders:', cols.length, 'dynamic:', level.dynamic.length);
console.log('types:', JSON.stringify(counts));
console.log('checkpoints:', level.checkpoints.map((c) => (level.course ? c.dist : c.y).toFixed(0)).join(', '), ' summit:', level.summitY.toFixed(1));

const entryOf = (st) => (st.entry !== undefined ? st.entry : st.ids[0]);
const exitOf = (st) => (st.exit !== undefined ? st.exit : st.ids[0]);

function freeze() {
  for (const c of level.dynamic) {
    c.solid = true;
    if (c.kind === 'arm') c.solid = false; // sweeper arms are timing obstacles; test the disc itself
    if (c.kind === 'sway') { c.x = c.ax; c.y = c.ay; c.z = c.az; }
    if (c.kind === 'sink') { c.y = c.baseY; c.crumbleT = -1; }
    if (c.rest) { c.x = c.ax; c.y = c.ay; c.z = c.az; }   // the sky's balloons and swings, at rest
    c.px = c.x; c.py = c.y; c.pz = c.z; c.pyaw = c.yaw;
  }
}
// a moving platform at one end of its way: A where you get on, B where you get off
function setAt(c, which) {
  if (c.kind === 'mover' || c.kind === 'elevator') {
    const s = which === 'B' ? 1 : 0;
    c.x = c.ax + (c.bx - c.ax) * s; c.y = c.ay + (c.by - c.ay) * s; c.z = c.az + (c.bz - c.az) * s;
    c.px = c.x; c.py = c.y; c.pz = c.z;
  }
  if (c.kind === 'orbit') {
    // a drone: at the near point of its circle (A) or the far one (B)
    const a = which === 'B' ? c.aB : c.aA;
    c.x = c.ox + Math.cos(a) * c.or; c.z = c.oz + Math.sin(a) * c.or; c.y = c.oy;
    c.px = c.x; c.py = c.y; c.pz = c.z;
  }
  if (c.kind === 'wheel') {
    // turn the whole wheel so this step is at the bottom (A) or the top (B)
    const want = which === 'B' ? Math.PI / 2 : -Math.PI / 2;
    const d = want - c.phase;
    for (const o of level.dynamic) {
      if (o.kind !== 'wheel' || o.ax !== c.ax || o.az !== c.az) continue;
      const a = o.phase + d, k = Math.cos(a) * o.wr;
      o.x = o.ax + o.wnx * k; o.z = o.az + o.wnz * k; o.y = o.ay + Math.sin(a) * o.wr;
      o.px = o.x; o.py = o.y; o.pz = o.z;
    }
  }
}

let fails = 0, tested = 0, skipped = 0;
// the main path, then each side path (safe and risky ways, the way back from a net)
const runs = [path, ...(level.alts || [])];
for (const path of runs) for (let i = 0; i + 1 < path.length; i++) {
  const from = cols[exitOf(path[i])], to = cols[entryOf(path[i + 1])];
  if (from.kind === 'bar' || to.kind === 'bar') { skipped++; continue; }
  freeze();
  setAt(from, 'B'); setAt(to, 'A');
  const top = from.y + from.hy;
  const p = createPlayer(from.x, top, from.z);
  placePlayer(p, from.x, top, from.z);
  if (level.course) level.course.hint = -1;
  p.mods.run = RUN_K; p.mods.acc = ACC_K;
  const inp = { mx: 0, mz: 0, jumpPressed: false, jumpHeld: false };
  let ok = false, t = 0, jumped = false, usedDouble = false, still = 0;
  const targetIds = new Set(path[i + 1].ids);
  // a grav beam: ride it up to the top, then step off towards the landing
  const beam = from.kind === 'lift' ? level.fields.find((f) => f.id === from.id) : null;
  while (t < 9) {
    if (beam && !jumped) {
      inp.mx = 0; inp.mz = 0; inp.jumpPressed = false; inp.jumpHeld = false;
      stepPlayer(p, inp, cols, PHYS.DT);
      t += PHYS.DT;
      if (p.y >= beam.fy1 - 0.4) jumped = true;
      continue;
    }
    let dx = to.x - p.x, dz = to.z - p.z;
    const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    // arrival controller: full speed far away, brake so we stop over the target
    const RUN = PHYS.RUN * RUN_K;
    const want = Math.min(RUN, Math.sqrt(2 * PHYS.ACC_AIR * ACC_K * Math.max(0, d - 0.05)) * 0.85);
    const k = p.grounded && !jumped ? 1 : want / RUN;
    inp.mx = dx * k; inp.mz = dz * k;
    if (p.grounded && !jumped) {
      const ax = p.x + dx * 0.25, az = p.z + dz * 0.25;
      // jump at the edge, or when something blocks the way (a ledge up a rock face)
      still = Math.hypot(p.vx, p.vz) < 0.4 && t > 0.3 ? still + PHYS.DT : 0;
      if (!footprintHit(p.ground, ax, az, 0) || still > 0.1) { inp.jumpPressed = true; jumped = true; }
    }
    inp.jumpHeld = jumped;
    if (allowDouble && jumped && !p.grounded && p.vy < -2 && !usedDouble && p.y < to.y + to.hy + 0.3) {
      inp.jumpPressed = true; inp.jumpHeld = true; usedDouble = true;
    }
    stepPlayer(p, inp, cols, PHYS.DT);
    t += PHYS.DT;
    if (p.grounded && p.ground && targetIds.has(p.ground.id) && jumped) { ok = true; break; }
    if (p.grounded && p.ground && to.kind === 'bounce' && p.ground.id === to.id) { ok = true; break; }
    for (const e of p.events) {
      if ((e.t === 'bounce' || e.t === 'boost') && targetIds.has(e.c.id)) ok = true;
      if (e.t === 'bounce' || e.t === 'boost') jumped = true;
    }
    // into a grav beam: it carries you from here
    if (to.kind === 'lift' && jumped) { const f = fieldAt(p.x, p.y, p.z); if (f && f.id === to.id) ok = true; }
    if (ok) break;
    if (p.y < Math.min(top, to.y + to.hy) - 3) break;
    if (t > 5 && !beam) break;
    if (p.grounded && jumped && p.ground !== from) break;
  }
  tested++;
  if (!ok) {
    fails++;
    const gap = Math.hypot(to.x - from.x, to.z - from.z);
    const where = level.course ? ` s=${level.course.project(from.x, from.z).s.toFixed(0)}` : '';
    console.log(`FAIL step ${i}: ${path[i].type} -> ${path[i + 1].type} at y=${top.toFixed(1)}${where} rise=${(to.y + to.hy - top).toFixed(2)} centerDist=${gap.toFixed(2)} endY=${p.y.toFixed(2)} ground=${p.ground ? p.ground.kind + '#' + p.ground.id : '-'}`);
  }
}
// the sky's rope bridges: you walk up them, no jump needed (stairs that stop
// you on the last planks were a bug)
let walked = 0;
for (const b of level.bridges || []) {
  freeze();
  const from = cols[b.from], to = cols[b.to];
  const pts = [...b.planks.map((id) => cols[id]), to];
  const ux = pts[0].x - from.x, uz = pts[0].z - from.z, ul = Math.hypot(ux, uz);
  const sx = pts[0].x - ux / ul * 1.4, sz = pts[0].z - uz / ul * 1.4;
  const p = createPlayer(sx, from.y + from.hy, sz);
  placePlayer(p, sx, from.y + from.hy, sz);
  const inp = { mx: 0, mz: 0, jumpPressed: false, jumpHeld: false };
  let k = 0, t = 0, ok = false;
  while (t < 20) {
    const w = pts[k];
    let dx = w.x - p.x, dz = w.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.35 && k < pts.length - 1) { k++; continue; }
    inp.mx = dx / (d || 1); inp.mz = dz / (d || 1);
    stepPlayer(p, inp, cols, PHYS.DT);
    t += PHYS.DT;
    if (p.events.some((e) => e.t === 'jump')) break;
    if (p.grounded && p.ground === to) { ok = true; break; }
    if (p.y < from.y + from.hy - 2) break;
  }
  walked++;
  if (!ok) {
    fails++;
    console.log(`FAIL bridge #${b.from} -> #${b.to}: stuck at plank ${k}/${pts.length - 1} y=${p.y.toFixed(2)} ground=${p.ground ? p.ground.type + '#' + p.ground.id : '-'}`);
  }
}
if (walked) console.log(`rope bridges walked without a jump: ${walked}`);
setBounds(null);
setFields([]);
console.log(`tested ${tested}, skipped ${skipped} (rotating bars), failures ${fails}${allowDouble ? ' (double jump allowed)' : ' (single jump only)'}`);
process.exit(fails ? 1 : 0);
