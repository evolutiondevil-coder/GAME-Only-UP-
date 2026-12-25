// The game as a .zip for the sites for web games (itch.io, CrazyGames...).
// Run after `npm run build`:  node tools/portal.mjs [out.zip]   (npm run portal)
// The same files as dist/, with the page marked as a portal's (src/portal.js).
// The zip has index.html at its top, as those sites ask, and it is checked here
// against their limits (the strictest: 1000 files, 200 MB a file, 50 MB at the start).
import { readFileSync, writeFileSync, readdirSync, statSync, cpSync, rmSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';

const out = resolve(process.argv[2] || 'TheClimbway-web.zip');
const dir = mkdtempSync(join(tmpdir(), 'portal-'));
for (const f of ['index.html', 'style.css', 'start.js', 'game.js', 'fonts', 'img']) cpSync(join('dist', f), join(dir, f), { recursive: true });

const page = join(dir, 'index.html');
const html = readFileSync(page, 'utf8');
if (html.split('<html lang="bg">').length !== 2) throw new Error('portal.mjs: no <html lang="bg"> in the page');
writeFileSync(page, html.replace('<html lang="bg">', '<html lang="en" data-portal>'));

// every file by its place next to the page: the sites serve it from a folder of theirs
const css = readFileSync(join(dir, 'style.css'), 'utf8');
if (/(src|href)="(\/|https?:)/.test(html) || /url\(["']?(\/|https?:)/.test(css)) throw new Error('portal.mjs: a file is asked for by a full address');

let files = 0, bytes = 0;
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n), s = statSync(p);
    if (s.isDirectory()) walk(p); else { files++; bytes += s.size; }
  }
})(dir);
if (files > 1000 || bytes > 50 * 1048576) throw new Error(`portal.mjs: too big (${files} files, ${(bytes / 1048576).toFixed(1)} MB)`);

rmSync(out, { force: true });
execFileSync('zip', ['-q', '-9', '-r', out, '.'], { cwd: dir });
rmSync(dir, { recursive: true });
console.log(`${out}: ${files} files, ${(bytes / 1048576).toFixed(1)} MB, zipped ${(statSync(out).size / 1048576).toFixed(1)} MB`);
