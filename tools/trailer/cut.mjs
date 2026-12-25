// Puts the film together: pictures (capture.mjs), words and cuts (cut.js), sound (music.mjs).
//   node tools/trailer/cut.mjs wide|tall look <frame|@beat ...>   a sheet of single frames, <out>/look-<way>.jpg
//   node tools/trailer/cut.mjs wide|tall make <from> <to>          finished frames, <out>/o/<way>/
//   node tools/trailer/cut.mjs wide|tall film <file.mp4>           the film
import { createRequire } from 'node:module';
import { readFileSync, existsSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { SHOTS, BEATS, BEAT, FPS } from './shots.mjs';
import { WORDS } from './words.mjs';
const [way = 'wide', mode = 'look', ...rest] = process.argv.slice(2), OUT = process.env.OUT || '/tmp/tr', LANG = process.env.TLANG || 'bg', N = Math.round(BEATS * BEAT * FPS), D = `${OUT}/o/${way}`;
const HERE = new URL('.', import.meta.url).pathname, PUB = HERE + '../../public/', [W, H] = way === 'tall' ? [1080, 1920] : [1920, 1080];
if (mode === 'film') {
  const have = readdirSync(D).filter((f) => f.endsWith('.jpg')).length; if (have !== N) throw Error(`${have} frames of ${N}`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${D}/%05d.jpg`, '-i', `${OUT}/music.wav`, '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', process.env.PRESET || 'slow', '-crf', process.env.CRF || '19', '-maxrate', process.env.RATE || '16M', '-bufsize', '24M', '-profile:v', 'high', '-level', '4.2', '-g', '120', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-af', `aresample=192000,volume=${process.env.VOL || '-1.6'}dB,alimiter=limit=0.8:level=false:attack=2:release=60,aresample=48000`, '-c:a', 'aac', '-aac_coder', 'fast', '-b:a', '320k', '-ar', '48000', '-movflags', '+faststart', '-t', '60', rest[0]], { stdio: 'inherit' });
  process.exit();
}
const { chromium } = createRequire('/tmp/x.cjs')('playwright'), browser = await chromium.launch(), page = await (await browser.newContext({ viewport: { width: 400, height: 300 } })).newPage();
page.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 400)));
const shotOf = (f) => SHOTS.find((s) => f >= s.f0 && f < s.f1), src = (f) => { const s = shotOf(f); return `/f/${s.id}/${f - s.f0}`; };
await page.route('http://cut.test/**', (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === '/') return r.fulfill({ contentType: 'text/html', body: `<meta charset="utf-8"><style>@font-face{font-family:Rubik;font-weight:300 900;src:url(/pub/fonts/rubik-cyrillic.woff2);unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}@font-face{font-family:Rubik;font-weight:300 900;src:url(/pub/fonts/rubik-latin.woff2);unicode-range:U+0000-00FF,U+2000-206F}canvas{width:300px}</style><canvas width="${W}" height="${H}"></canvas>` });
  if (p.startsWith('/pub/')) return r.fulfill({ body: readFileSync(PUB + p.slice(5)), contentType: p.endsWith('.webp') ? 'image/webp' : 'font/woff2' });
  const [, , id, k] = p.split('/'), s = SHOTS.find((x) => x.id === id), f = `${OUT}/f/${way}/${id}/${String(k).padStart(4, '0')}.jpg`;
  if (existsSync(f)) return r.fulfill({ body: readFileSync(f), contentType: 'image/jpeg' });
  // not shot yet: one of the four small pictures will do for a look
  const st = `${OUT}/st-${way}-${id}-${Math.round(3 * k / (s.f1 - s.f0 - 1))}.jpg`; return mode === 'look' && existsSync(st) ? r.fulfill({ body: readFileSync(st), contentType: 'image/jpeg' }) : r.fulfill({ status: 404 });
});
await page.goto('http://cut.test/');
await page.evaluate((film) => { window.FILM = film; }, { SHOTS, WORDS, LANG }); await page.addScriptTag({ path: HERE + 'cut.js' }); await page.evaluate(() => CUT.ready('/pub/img/logo.webp'));
const make = async (f, to) => writeFileSync(to, Buffer.from((await page.evaluate(([f, s]) => CUT.frame(f, s), [f, src(f)])).slice(23), 'base64'));
if (mode === 'look') {
  const L = rest.map((x) => (x[0] === '@' ? Math.round(+x.slice(1) * BEAT * FPS) : +x)); mkdirSync(OUT + '/look', { recursive: true });
  const t0 = Date.now(); for (const f of [...L]) try { await make(f, `${OUT}/look/${way}-${f}.jpg`); } catch (e) { L.splice(L.indexOf(f), 1); console.log('not there yet:', shotOf(f).id); } console.log(((Date.now() - t0) / L.length).toFixed(0), 'ms a frame');
  execFileSync('montage', [...L.flatMap((f) => ['-label', `${f} = beat ${(f / BEAT / FPS).toFixed(2)} ${shotOf(f).id}`, `${OUT}/look/${way}-${f}.jpg`]), '-tile', way === 'tall' ? '7x' : '4x', '-geometry', (way === 'tall' ? '270x' : '480x') + '+3+3', `${OUT}/look-${way}.jpg`]);
} else {
  mkdirSync(D, { recursive: true }); const [a = 0, z = N] = rest.map(Number), t0 = Date.now(); let n = 0;
  for (let f = a; f < z; f++) { await make(f, `${D}/${String(f).padStart(5, '0')}.jpg`); n++; } console.log(way, a, z, ((Date.now() - t0) / n).toFixed(0), 'ms a frame');
}
await browser.close();
