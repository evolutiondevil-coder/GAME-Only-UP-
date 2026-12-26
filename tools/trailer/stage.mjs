// A page with the trailer's build of the game on one map, its clock in the director's hands.
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
const { chromium } = createRequire('/tmp/x.cjs')('playwright');
const HERE = new URL('.', import.meta.url).pathname;
const TYPE = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
let browser = null;
export async function stage({ map = 'tower', world = 'real', w = 640, h = 360, quality = 'high', lang = 'en', dir = '/tmp/tr/game', menu = false }) {
  browser = browser || chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await (await browser).newContext({ viewport: { width: Math.round(w / 6), height: Math.round(h / 6) }, locale: 'en-US' }), page = await ctx.newPage(); page.setDefaultTimeout(120000);
  const errs = new Set(); page.on('pageerror', (e) => errs.add(e.stack.slice(0, 500)));
  await page.route('http://game.test/**', (r) => { const p = new URL(r.request().url()).pathname, f = join(dir, p === '/' ? 'index.html' : p); return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: TYPE[extname(f)] }) : r.fulfill({ status: 404 }); });
  await page.addInitScript({ path: join(HERE, 'clock.js') });
  // (textures read along their slope: many times over in a browser that draws without a graphics card; this many will do)
  await page.addInitScript((n) => { const P = WebGL2RenderingContext.prototype, f = P.texParameterf; P.texParameterf = function (t, k, v) { f.call(this, t, k, k === 0x84FE ? Math.min(v, n) : v); }; }, +(process.env.ANISO || 4));
  await page.addInitScript((s) => {
    if (localStorage.getItem('neonspire.settings')) return;
    localStorage.setItem('neonspire.account', JSON.stringify({ nick: 'Hero' }));
    localStorage.setItem('neonspire.settings', JSON.stringify({ cfgV: 4, cityV: 1, seenHelp: true, sfx: false, music: false, mode: 'practice', ghost: false, guide: false, powerups: false, ...s }));
    const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
    localStorage.setItem('neonspire.daily', JSON.stringify({ n: 6, last: day, paid: 6, back: 0, backPaid: 0 })); localStorage.setItem('neonspire.dailyPhone', JSON.stringify({ seen: 6, shown: day }));
  }, { map, world, quality, lang });
  await page.goto('http://game.test/?debug');
  await page.waitForFunction(() => window.__ns && window.__tr && document.getElementById('boot').classList.contains('gone'), null, { polling: 200 });
  if (!menu) {
    await page.evaluate(() => document.getElementById('btn-new').click());
    await page.waitForFunction(() => window.__ns.G.state === 'playing', null, { polling: 100 });
    await page.addScriptTag({ path: join(HERE, 'director.js') });
    // the page's own dress away (nothing of it is in the pictures, and it need not be drawn)
    await page.addStyleTag({ content: 'body > *:not(canvas):not(script):not(style) { display: none !important; }' });
  }
  // (small until the clock is taken: the game draws as often as it can till then, and big pictures would pile up in the memory)
  await page.evaluate(() => window.__clock.take()); await page.setViewportSize({ width: w, height: h }); await page.waitForFunction((n) => window.innerWidth === n && window.__tr.renderer.domElement.width === n, w, { polling: 100 });
  return { page, errs, close: () => ctx.close() };
}
export const done = async () => { if (browser) await (await browser).close(); browser = null; };
