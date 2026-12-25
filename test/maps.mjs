// what the menu knows of the maps without loading them (src/maps.js): each has
// an island, its length is that of the level itself, and its own texts are there.
import fs from 'node:fs';
import { MAPS, keyOf } from '../src/maps.js';
import { ORDER } from '../src/menu/islands.js';
import { measureClimb } from '../src/measure.js';
import { t, setLang } from '../src/i18n.js';

const OF = { tower: ['level', 'generateLevel'], river: ['river/riverLevel', 'generateRiver'], city: ['city/cityLevel', 'generateCity'] };
let bad = 0;
const say = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } };
say(ORDER.length === Object.keys(MAPS).length && ORDER.every((m) => MAPS[m]), 'every island is a map, every map has an island');
await Promise.all(ORDER.map(async (m) => {
  const M = MAPS[m], [file, fn] = OF[m] || [`${m}/${m}Level`, 'generate' + m[0].toUpperCase() + m.slice(1)];
  const l = (await import(`../src/${file}.js`))[fn]();
  if (!l.routeLen) measureClimb(l);
  say(Math.abs(l.routeLen - M.len) <= 1.5, `${m}: ${l.routeLen.toFixed(1)} m, the menu says ${M.len}`);
}));
for (const L of ['bg', 'en']) { setLang(L); for (const m of ORDER) say(t(MAPS[m].name) !== MAPS[m].name, `${m}: its name in ${L}`); }
say(keyOf('tower', 'run') === 'run' && keyOf('fair', 'run') === 'fair.run', 'where the climbs are kept');
// the rooms of the multiplayer can play them all
const page = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8'), mp = fs.readFileSync(new URL('../src/mp/mp.js', import.meta.url), 'utf8').match(/const MAPS = \[([^\]]*)\]/)[1];
for (const m of ORDER) {
  say(mp.includes(`'${m}'`), `${m}: a room can be on it`);
  const n = page.split(`<button data-map="${m}"`).length - 1;
  say(n === (MAPS[m].two ? 2 : 1), `${m}: ${n} tiles in the room's list of maps`);
}
// the loader reads the name of the map from what main.js writes there
say(/neonspire\.play/.test(fs.readFileSync(new URL('../public/start.js', import.meta.url), 'utf8')) && /boot-map/.test(fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')), 'the name of the map on the loading screen');
console.log(bad ? `${bad} wrong` : `the maps in the menu: ${ORDER.length}, all right`);
process.exit(bad ? 1 : 0);
