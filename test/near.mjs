// The list of what is round the hero (src/near.js) must change nothing: two
// heroes with the same hands, one that looks at every platform of the map and
// one that looks only at the near ones, have to stay in the same place to the
// last digit. And no moving platform may leave the bounds the list trusts.
//   node test/near.mjs [map ...]
import { generateLevel, updateDynamics } from '../src/level.js';
import { generateRiver } from '../src/river/riverLevel.js';
import { generateCity } from '../src/city/cityLevel.js';
import { generateSky } from '../src/sky/skyLevel.js';
import { generateHouse } from '../src/house/houseLevel.js';
import { generateVolcano } from '../src/volcano/volcanoLevel.js';
import { generateJungle } from '../src/jungle/jungleLevel.js';
import { generateTown } from '../src/town/townLevel.js';
import { generateGym } from '../src/gym/gymLevel.js';
import { generatePeak } from '../src/peak/peakLevel.js';
import { generateMarket } from '../src/market/marketLevel.js';
import { generateBook } from '../src/book/bookLevel.js';
import { generateFair } from '../src/fair/fairLevel.js';
import { generateStation } from '../src/station/stationLevel.js';
import { updateSkyDynamics } from '../src/sky/skyDynamics.js';
import { createPlayer, placePlayer, stepPlayer, groundBelow, raycast, setBounds, setFields, setHolds, setLand } from '../src/physics.js';
import { Near, reachOf } from '../src/near.js';
import { PHYS } from '../src/config.js';
import { mulberry32 } from '../src/rng.js';

const MAPS = { tower: generateLevel, river: generateRiver, city: generateCity, sky: generateSky, house: generateHouse, volcano: generateVolcano, jungle: generateJungle, town: generateTown, gym: generateGym, peak: generatePeak, market: generateMarket, book: generateBook, fair: generateFair, station: generateStation };
const only = process.argv.slice(2);
let bad = 0;
const fail = (m) => { if (bad++ < 20) console.log('FAIL ' + m); };

for (const [name, gen] of Object.entries(MAPS)) {
  if (only.length && !only.includes(name)) continue;
  const level = gen(), all = level.colliders, dyn = level.dynamic, rnd = mulberry32(5);
  if (level.course) setBounds((p) => level.course.clampPlayer(p)); else setBounds(level.bounds || null);
  setFields(level.fields || []); setHolds(null); setLand(level.landAt || null, level.land);
  const swing = ['sky', 'house', 'gym', 'volcano'].includes(name);
  const move = (list, T) => { updateDynamics(list, T); if (swing) updateSkyDynamics(list, T); };

  // 1. nothing leaves its bounds
  const reach = dyn.map(reachOf);
  let known = 0;
  for (const o of reach) if (o) known++;
  for (let T = 0; T < 40; T += 0.17) {
    move(dyn, T);
    dyn.forEach((c, i) => {
      const o = reach[i];
      if (o && (Math.hypot(c.x - o.x, c.z - o.z) + c.br > o.r + 1e-6 || c.y - c.hy < o.y0 - 1e-6 || c.y + c.hy > o.y1 + 1e-6)) fail(`${name}: ${c.kind} ${c.id} out of its bounds at ${T.toFixed(1)} s`);
    });
  }

  // 2. the same hands, the same way
  const near = new Near(level), a = createPlayer(0, 0, 0), b = createPlayer(0, 0, 0);
  for (const p of [a, b]) p.mods.grab = true;
  let T = 0, most = 0, sum = 0, n = 0;
  for (let run = 0; run < 9; run++) {
    const at = level.path[Math.floor(rnd() * (level.path.length - 2))], c = all[at.ids[0]], nx = all[level.path[level.path.indexOf(at) + 1].ids[0]];
    if (level.course) level.course.hint = -1;
    for (const p of [a, b]) { placePlayer(p, c.x, c.y + c.hy + 0.05, c.z); p.grabbed = null; p.fling = 0; p.boost = 0; }
    let h = Math.atan2(nx.x - c.x, nx.z - c.z);
    for (let i = 0; i < 420; i++) {
      T += PHYS.DT;
      if (i % 50 === 0) h += (rnd() - 0.5) * 0.9;
      const jump = rnd() < 0.03, held = (i % 60) < 40;
      const inp = () => ({ mx: Math.sin(h), mz: Math.cos(h), jumpPressed: jump, jumpHeld: held });
      move(dyn, T);
      const list = near.at(b.x, b.y, b.z);
      const hint = level.course ? level.course.hint : 0;
      stepPlayer(a, inp(), all, PHYS.DT);
      if (level.course) level.course.hint = hint;   // (the way's own memory of where the hero is)
      stepPlayer(b, inp(), list, PHYS.DT);
      most = Math.max(most, list.length); sum += list.length; n++;
      const [dx, dy, dz] = [Math.sin(i), 0.4, Math.cos(i)].map((v) => v / Math.hypot(1, 0.4));
      if (a.x !== b.x || a.y !== b.y || a.z !== b.z || a.vy !== b.vy || a.ground !== b.ground || a.events.length !== b.events.length) { fail(`${name}: step ${i} of run ${run} differs (${a.y} / ${b.y})`); break; }
      if (groundBelow(all, a.x, a.y + 0.05, a.z) !== (near.at(a.x, a.y, a.z), groundBelow(near.under, a.x, a.y + 0.05, a.z))) { fail(`${name}: the ground below differs`); break; }
      if (i % 7 === 0 && raycast(all, a.x, a.y + 1.4, a.z, dx, dy, dz, 9.9) !== raycast(near.cols, a.x, a.y + 1.4, a.z, dx, dy, dz, 9.9)) { fail(`${name}: the camera's ray differs`); break; }
      for (const c2 of dyn) if (c2.kind === 'crumble' && a.ground === c2 && c2.crumbleT < 0 && rnd() < 0.05) c2.crumbleT = T;
    }
  }
  console.log(`${name.padEnd(8)} ${all.length} platforms, ${dyn.length} moving (${known} with bounds): near the hero ${(sum / n).toFixed(0)} on average, ${most} at most`);
}
console.log('near: failures', bad);
process.exit(bad ? 1 : 0);
