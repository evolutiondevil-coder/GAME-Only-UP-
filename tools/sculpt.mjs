// Runs the heroes' sculptures (art/sculpt/<name>.mjs) and writes what the game
// loads (src/heroes/skins/<name>.js); each piece in a thread of its own.
//   node tools/sculpt.mjs alex mira ...        (no name: all of them)
//   node tools/sculpt.mjs alex:hair,head       (only these pieces again)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { cpus } from 'node:os';

const dir = new URL('../art/sculpt/', import.meta.url), out = new URL('../src/heroes/skins/', import.meta.url);
// how much of the triangles asked for a whole hero keeps (all of them about 25 000: drawn every frame, and again for the shadow)
const LESS = { orbit: 0.44, shade: 0.5, spark: 0.58, ivo: 0.5, mira: 0.68, sheriff: 0.78, alex: 0.95 };
if (!isMainThread) {
  const { piece } = await import('../art/sculpt/lib.mjs');
  const made = new Map();
  parentPort.on('message', async ({ name, key }) => {
    if (!made.has(name)) made.set(name, (await import(new URL(name + '.mjs', dir))).default());
    const p = (await made.get(name)).pieces[key], less = ['head', 'helm', 'hood', 'visor', 'hat'].includes(key) ? 1 : LESS[name] || 1;
    parentPort.postMessage({ name, key, q: await piece(p.sd, { name: name + ' ' + key, less, ...p }) });
  });
} else {
  const shared = ['lib.mjs', 'human.mjs', 'wear.mjs', 'beast.mjs'];
  const all = readdirSync(dir).filter((f) => f.endsWith('.mjs') && !shared.includes(f)).map((f) => f.slice(0, -4));
  const t0 = Date.now(), jobs = [], got = {}, info = {};
  for (const a of process.argv.slice(2).length ? process.argv.slice(2) : all) {
    const [name, only] = a.split(':'), m = await (await import(new URL(name + '.mjs', dir))).default(), file = new URL(name + '.js', out);
    got[name] = {}; info[name] = m.info || {};
    if (only && existsSync(file)) Object.assign(got[name], (await import(file)).default);
    for (const k of Object.keys(got[name])) if (!m.pieces[k]) delete got[name][k];
    for (const k of Object.keys(m.pieces)) if (!only || only.split(',').includes(k)) { got[name][k] = null; jobs.push({ name, key: k, cost: ((b, h) => (b[1] - b[0]) * (b[3] - b[2]) / h / h)(m.pieces[k].box, m.pieces[k].h || 0.004) }); }
  }
  jobs.sort((a, b) => b.cost - a.cost);
  await Promise.all(Array.from({ length: Math.min(jobs.length, cpus().length) }, () => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData });
    const next = () => { const j = jobs.shift(); if (j) w.postMessage(j); else { w.terminate(); ok(); } };
    w.on('message', ({ name, key, q }) => { got[name][key] = q; next(); }); w.on('error', no); next();
  })));
  for (const name of Object.keys(got)) {
    const js = `// ${name}: sculpted in art/sculpt/${name}.mjs, packed by tools/sculpt.mjs (do not edit)\nexport const INFO = ${JSON.stringify(info[name])};\nexport default ${JSON.stringify(got[name])};\n`;
    writeFileSync(new URL(name + '.js', out), js);
    console.log(`  ${name}: ${(js.length / 1024) | 0} KB`);
  }
  console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
