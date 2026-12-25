import { createRequire } from 'node:module'; const { chromium } = createRequire('/tmp/x.cjs')('playwright'); import fs from 'node:fs';
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.setDefaultTimeout(110000);
p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 600))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall/.test(m.text()) && console.log('CON', m.text().slice(0, 300)));
await p.route('http://h.test/**', (r) => r.request().url().endsWith('.js') ? r.fulfill({ body: fs.readFileSync('/tmp/menu/scene.out.js'), contentType: 'text/javascript' }) : r.fulfill({ body: '<!doctype html><script type="module" src="/h.js"></script>', contentType: 'text/html' }));
await p.goto('http://h.test/'); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
for (const k of process.argv.slice(2)) { const t = Date.now(), [u, j] = await p.evaluate((k) => window.S[k](), k); fs.writeFileSync(`/tmp/menu/a/${k}.png`, Buffer.from(u.split(',')[1], 'base64')); fs.writeFileSync(`/tmp/menu/a/${k}.json`, JSON.stringify(j)); console.log(k, ((Date.now() - t) / 1000).toFixed(1), JSON.stringify(j).slice(0, 900)); }
await b.close();
