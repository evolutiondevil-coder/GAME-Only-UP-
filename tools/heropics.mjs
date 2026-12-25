// The pictures of the heroes who stand beside the chosen one on the heroes'
// screen: public/img/heroes/all.webp and src/menu/heroPicsData.js. Made by the
// game itself (MenuWorld.snap), so a hero changed or added needs them anew:
//   npm run build && node tools/heropics.mjs && npm run build
// (needs Playwright with its Chromium: npx playwright install chromium)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';

const need = (() => { for (const from of [import.meta.url, '/tmp/x.cjs']) try { return createRequire(from)('playwright'); } catch { /* the next place */ } throw new Error('heropics.mjs: Playwright is not here'); })();
const DIST = 'dist', CELL = [292, 512], COLS = 7, FOOT = 0.06, UP = 3;   // (UP: drawn so many times bigger, then made smaller)
const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const browser = await need.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: CELL[0] * UP + 24, height: CELL[1] * UP + 24 } });
page.on('pageerror', (e) => console.log(String(e.stack).slice(0, 600)));
await page.route('http://game.test/**', (r) => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = join(DIST, p); return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: MIME[extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' }); });
await page.addInitScript(() => { localStorage.setItem('neonspire.account', '{"nick":"x"}'); localStorage.setItem('neonspire.settings', JSON.stringify({ seenHelp: true, lang: 'en', quality: 'high', map: 'tower', cfgV: 4, world: 'real' })); });
await page.goto('http://game.test/?debug');
await page.waitForFunction(() => window.__ns && window.__ns.menuW && document.getElementById('boot').classList.contains('gone'), null, { timeout: 120000, polling: 300 });
const out = await page.evaluate(async ({ CELL, COLS, FOOT, UP }) => {
  const W = window.__ns.menuW, ids = W.o.heroes, rows = Math.ceil(ids.length / COLS), cv = document.createElement('canvas'), list = {};
  cv.width = CELL[0] * COLS; cv.height = CELL[1] * rows; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
  const w = CELL[0] * UP, h = CELL[1] * UP, plain = { hat: 'none', outfit: 'own', back: 'none', trail: 'none', land: 'none', chute: 'classic', wing: 'para', cheer: 'hop', pet: 'none', tag: 'plain' };
  const box = (c) => { const d = c.getContext('2d').getImageData(0, 0, w, h).data, b = [w, h, 0, 0]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 20) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; };
  for (const [i, id] of ids.entries()) {
    const sp = W.spot(id); if (sp.real) sp.drop(); sp.dress(plain); W.make(sp, true);
    const M = sp.real, high = M.high, quad = M.quad, yaw = quad ? 0.45 : 0.2, F = 0.5;
    // how big it may be in its cell: a little room at the top and at both sides of the middle
    const b = box(await W.snap(M, w, h, F, yaw, high)), foot = h * (1 - FOOT);
    const k = Math.min((foot - 0.035 * h) / (foot - b[1]), (w / 2 - 0.03 * w) / Math.max(w / 2 - b[0], b[2] - w / 2)), fill = Math.round(F * k * 1000) / 1000;
    const c = await W.snap(M, w, h, fill, yaw, high), q = document.createElement('canvas'); q.width = w; q.height = h; q.getContext('2d').drawImage(c, 0, 0);
    let s = q, n = UP; while (n > 1.9) { n = n > 2 ? n / 1.5 : 1; const t = document.createElement('canvas'); t.width = Math.round(CELL[0] * n); t.height = Math.round(CELL[1] * n); const x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, t.width, t.height); s = t; }
    g.drawImage(s, (i % COLS) * CELL[0], Math.floor(i / COLS) * CELL[1], CELL[0], CELL[1]);
    list[id] = { i, high, quad, fill }; sp.drop();
  }
  return { rows, list, img: cv.toDataURL('image/webp', 0.9) };
}, { CELL, COLS, FOOT, UP });
await browser.close();
const buf = Buffer.from(out.img.split(',')[1], 'base64');
writeFileSync(resolve('public/img/heroes/all.webp'), buf);
writeFileSync(resolve('src/menu/heroPicsData.js'), `// Written by tools/heropics.mjs: the grid of public/img/heroes/all.webp. A cell's size (px), columns and rows, where the
// feet are in a cell; every hero: its cell, how tall it stands (m), on four legs or not, how much of the cell that height takes.
export const CELL = [${CELL.join(', ')}], GRID = [${COLS}, ${out.rows}], FOOT = ${FOOT};
export const LIST = {
${Object.entries(out.list).map(([id, o]) => `  ${id}: { i: ${o.i}, high: ${o.high}, quad: ${o.quad}, fill: ${o.fill} },`).join('\n')}
};
`);
console.log(`${Object.keys(out.list).length} heroes, ${(buf.length / 1024).toFixed(0)} KB`);
