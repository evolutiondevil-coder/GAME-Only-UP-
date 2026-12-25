// The covers and the pictures for the sites for web games (art/store/), taken from the
// game itself. Run after `npm run build && node tools/portal.mjs`:
//   node tools/covers.mjs <unzipped game's folder> covers | cover-630x500 | <map>:<checkpoint> ...
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
const { chromium } = createRequire('/tmp/x.cjs')('playwright');
const [dir, ...jobs] = process.argv.slice(2), OUT = new URL('../art/store/', import.meta.url).pathname;
const TYPE = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function open(w, h, set) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, locale: 'en-US' })).newPage(); page.setDefaultTimeout(90000);
  await page.route('http://game.test/**', (r) => { const p = new URL(r.request().url()).pathname, f = join(dir, p === '/' ? 'index.html' : p); return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: TYPE[extname(f)] }) : r.fulfill({ status: 404 }); });
  await page.addInitScript((s) => localStorage.setItem('neonspire.settings', JSON.stringify({ lang: 'en', cfgV: 4, world: 'real', quality: 'high', seenHelp: true, ...s })), set);
  await page.goto('http://game.test/?debug');
  await page.waitForFunction(() => window.__ns && document.getElementById('boot').classList.contains('gone'), null, { polling: 200 });
  return page;
}
for (const job of jobs) {
  if (job.startsWith('cover')) {
    // the islands of the home screen with the title over them, and nothing else
    for (const [name, w, h, u, top] of [['cover-1920x1080', 1920, 1080, 190, 6], ['cover-800x1200', 800, 1200, 116, 5], ['cover-800x800', 800, 800, 116, 4], ['cover-630x500', 630, 500, 84, 4]]) {
      if (job !== 'covers' && job !== name) continue;
      const page = await open(w, h, { map: 'tower' });
      await page.addStyleTag({ content: `.sky .solid, .sky .pop, #sc-side, .isle-tag, .sky .lab { display: none !important; }
        #cv { position: fixed; left: 0; right: 0; top: ${top}%; z-index: 99; text-align: center; font: 900 ${u}px/0.92 Rubik, system-ui, sans-serif; letter-spacing: 0.01em; color: #fff; text-shadow: 0 ${u * 0.035}px 0 #0d4a86, 0 ${u * 0.07}px ${u * 0.16}px rgba(6, 40, 84, 0.65); }` });
      await page.evaluate((one) => { const d = document.createElement('div'); d.id = 'cv'; d.innerHTML = one ? 'THE CLIMBWAY' : '<span style="font-size:.5em">THE</span><br>CLIMBWAY'; document.body.append(d); }, w > 1000);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${OUT}${name}.jpg`, type: 'jpeg', quality: 92 }); console.log(name);
      await page.context().close();
    }
  } else {
    const [map, cp, yaw = 0] = job.split(':'), page = await open(1920, 1080, { map });
    await page.evaluate(() => document.getElementById('btn-new').click());
    await page.waitForFunction(() => window.__ns.G.state === 'playing', null, { polling: 100 });
    await page.addStyleTag({ content: '#hint, #notes, #zone-banner, #sc-side { display: none !important; }' });
    await page.evaluate(([i, y]) => { window.__ns.spawnAt(i); if (y && window.__ns.cam) window.__ns.cam.yaw += y; }, [+cp, +yaw]);
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `${OUT}shot-${map}.jpg`, type: 'jpeg', quality: 88 }); console.log(map);
    await page.context().close();
  }
}
await browser.close();
