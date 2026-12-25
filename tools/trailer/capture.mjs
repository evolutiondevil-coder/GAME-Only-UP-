// Shoots the trailer: node tools/trailer/capture.mjs wide|tall still|full [map | map:world | shot ...]
//   still: four small pictures of each shot, on one sheet; full: every frame, in <out>/<wide|tall>/<shot>/
import { stage, done } from './stage.mjs';
import { SHOTS, times } from './shots.mjs';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [way = 'wide', mode = 'still', ...pick] = process.argv.slice(2), OUT = process.env.OUT || '/tmp/tr/f';
const list = SHOTS.filter((s) => !pick.length || pick.includes(s.id) || pick.includes(s.map) || pick.includes(s.map + ':' + s.world));
const full = mode === 'full', size = full ? [1920, 1080] : [512, 288], [w, h] = way === 'tall' ? [size[1], size[0]] : size;
const save = (f, u) => writeFileSync(f, Buffer.from(u.slice(u.indexOf(',') + 1), 'base64'));
const maps = [...new Set(list.map((s) => s.map + ':' + s.world))], CREW = ['alex', 'mira', 'ivo', 'orbit', 'shade', 'spark', 'sheriff', 'pincho', 'panther', 'fox', 'squirrel', 'dragon', 'frog'];
const sheets = [];
for (const m of maps) {
  const mine = list.filter((s) => s.map + ':' + s.world === m && !(full && existsSync(`${OUT}/${way}/${s.id}/done`)));
  if (!mine.length) continue;
  const [map, world] = m.split(':'), S = await stage({ map, world, w, h });
  for (const s of mine) {
    const dt = times(s), spec = { ...s, dur: dt.reduce((a, b) => a + b, 0) };
    if (s.crew) spec.cast = crew(spec);
    const t0 = Date.now(), r = await S.page.evaluate((q) => DIR.setup(q), spec);
    console.log(way, s.id, m, `${dt.length} frames`, r.ok ? 'ok' : 'FELL at ' + (+r.bad).toFixed(2), (r.lost || []).length ? 'LOST ' + r.lost : '', JSON.stringify(r.steps.map(([t, k]) => [+t.toFixed(2), k])).slice(0, 260), 'of', spec.dur.toFixed(2));
    if (!full) {
      const at = [0, 0.34, 0.67, 1].map((u) => Math.round(u * (dt.length - 1)));
      for (let f = 0; f < dt.length; f++) {
        const see = at.indexOf(f), u = await S.page.evaluate(([d, see]) => { DIR.go(d, see); return see ? DIR.shot('image/jpeg', 0.86) : 0; }, [dt[f], see >= 0]);
        if (see >= 0) save(`/tmp/tr/st-${way}-${s.id}-${see}.jpg`, u);
      }
      execFileSync('montage', [0, 1, 2, 3].map((i) => `/tmp/tr/st-${way}-${s.id}-${i}.jpg`).concat(['-tile', '4x1', '-geometry', '+2+2', `/tmp/tr/row-${way}-${s.id}.jpg`])); sheets.push(s.id);
    } else {
      const d = `${OUT}/${way}/${s.id}`; mkdirSync(d, { recursive: true });
      for (let f = 0; f < dt.length; f++) {
        const to = `${d}/${String(f).padStart(4, '0')}.jpg`;   // (what is there already is only gone through: a shot can be left and taken up again)
        if (existsSync(to)) await S.page.evaluate((x) => DIR.go(x, false), dt[f]); else save(to, await S.page.evaluate((x) => { DIR.go(x); return DIR.shot('image/jpeg', 0.95); }, dt[f]));
      }
      const still = readFileSync(`${d}/0000.jpg`).equals(readFileSync(`${d}/${String(dt.length - 1).padStart(4, '0')}.jpg`));
      if (still) console.log('   STILL: nothing moves in', s.id); else writeFileSync(d + '/done', ''); console.log('  ', ((Date.now() - t0) / dt.length).toFixed(0), 'ms a frame');
    }
  }
  for (const e of S.errs) console.log('ERR', e);
  await S.close();
}
await done();
// all thirteen, in two rows round the lead
function crew(s) {
  return CREW.slice(1).map((hero, i) => { const small = i >= 6, j = small ? i - 6 : i, x = small ? (j - 2.5) * 0.95 : (j < 3 ? j - 3 : j - 2) * 1.0; return { hero, goal: true, fixed: true, h: s.h || 0, back: small ? -1.0 : 0.25 + Math.abs(x) * 0.12, side: x, cheer: ['hop', 'dance', 'spin', 'hop', 'flex'][i % 5] }; });
}
