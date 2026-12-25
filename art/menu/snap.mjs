import { createRequire } from 'node:module'; const { chromium } = createRequire('/tmp/x.cjs')('playwright'); const D = +(process.argv[2] || 1), only = process.argv.slice(3);
const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1170, height: 600 }, deviceScaleFactor: D })).newPage(); p.on('requestfailed', (r) => console.log('FAIL', r.url())); await p.goto('file:///tmp/menu/ui.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
for (const e of await p.$$('.s')) { const id = await e.getAttribute('id'); if (only.length && !only.includes(id)) continue; await e.screenshot({ path: `/tmp/menu/o/${id}@${D}.png` }); }
await b.close();
