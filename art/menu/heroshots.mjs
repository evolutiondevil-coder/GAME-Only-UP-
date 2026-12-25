import { createRequire } from 'node:module'; const { chromium } = createRequire('/tmp/x.cjs')('playwright'); import fs from 'node:fs'; import { execSync } from 'node:child_process';
const LIST = JSON.parse(fs.readFileSync(process.argv[2])); fs.mkdirSync('/tmp/menu/a', { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 600))); p.on('console', (m) => m.type() === 'error' && console.log('CON', m.text().slice(0, 500)));
await p.route('http://h.test/**', (r) => r.request().url().endsWith('.js') ? r.fulfill({ body: fs.readFileSync('/tmp/menu/heroes.out.js'), contentType: 'text/javascript' }) : r.fulfill({ body: '<!doctype html><canvas></canvas><script type="module" src="/h.js"></script>', contentType: 'text/html' }));
await p.goto('http://h.test/'); await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
for (const o of LIST) { const u = await p.evaluate((o) => window.shoot(o), o); fs.writeFileSync(`/tmp/menu/a/${o.name}.png`, Buffer.from(u.split(',')[1], 'base64')); console.log(o.name); }
await b.close();
