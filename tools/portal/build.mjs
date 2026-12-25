// The game as a .zip for the sites for web games (itch.io, CrazyGames...):
//   node tools/portal/build.mjs [out.zip]     (npm run portal)
// Made apart from the game for the phone: a copy of it with the changes of changes.mjs.
// The zip has index.html at its top, as those sites ask, and it is checked here
// against their limits (the strictest: 1000 files, 200 MB a file, 50 MB at the start).
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, readdirSync, statSync, cpSync, rmSync, mkdtempSync } from 'node:fs';
import { join, resolve, relative, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { CHANGES, CSS } from './changes.mjs';

const out = resolve(process.argv[2] || 'TheClimbway-web.zip'), root = resolve(new URL('../..', import.meta.url).pathname);
const dir = mkdtempSync(join(tmpdir(), 'portal-'));
const changed = (file) => {
  let s = readFileSync(join(root, file), 'utf8');
  for (const [f, was, is] of CHANGES) if (f === file) { if (s.split(was).length !== 2) throw new Error(`portal: in ${file} this is not there once: ${was}`); s = s.replace(was, () => is); }
  return s;
};
for (const f of ['index.html', 'style.css', 'start.js', 'fonts', 'img']) cpSync(join(root, 'public', f), join(dir, f), { recursive: true });
for (const f of ['index.html', 'start.js']) writeFileSync(join(dir, f), changed('public/' + f));
writeFileSync(join(dir, 'style.css'), readFileSync(join(dir, 'style.css'), 'utf8') + CSS);
const files = new Set(CHANGES.map((c) => c[0]).filter((f) => f.startsWith('src/')));
await esbuild.build({
  entryPoints: [join(root, 'src/main.js')], bundle: true, minify: !process.env.DEV, format: 'iife', target: ['chrome90', 'safari15'], outfile: join(dir, 'game.js'), legalComments: 'none',
  define: { __RELAY__: JSON.stringify(process.env.RELAY_URL || ''), __VERSION__: JSON.stringify(process.env.APP_VERSION || '') },
  plugins: [{ name: 'portal', setup(b) { b.onLoad({ filter: /\.js$/ }, (a) => { const f = relative(root, a.path).split(sep).join('/'); return files.delete(f) || CHANGES.some((c) => c[0] === f) ? { contents: changed(f), loader: 'js' } : null; }); } }],
});
if (files.size) throw new Error('portal: not in the game any more: ' + [...files]);

// every file by its place next to the page: the sites serve it from a folder of theirs
const html = readFileSync(join(dir, 'index.html'), 'utf8'), css = readFileSync(join(dir, 'style.css'), 'utf8');
if (/(src|href)="(\/|https?:)/.test(html) || /url\(["']?(\/|https?:)/.test(css)) throw new Error('portal: a file is asked for by a full address');
let n = 0, bytes = 0;
(function walk(d) {
  for (const f of readdirSync(d)) { const p = join(d, f), s = statSync(p); if (s.isDirectory()) walk(p); else { n++; bytes += s.size; } }
})(dir);
if (n > 1000 || bytes > 50 * 1048576) throw new Error(`portal: too big (${n} files, ${(bytes / 1048576).toFixed(1)} MB)`);

rmSync(out, { force: true });
execFileSync('zip', ['-q', '-9', '-r', out, '.'], { cwd: dir });
rmSync(dir, { recursive: true });
console.log(`${out}: ${n} files, ${(bytes / 1048576).toFixed(1)} MB, zipped ${(statSync(out).size / 1048576).toFixed(1)} MB`);
