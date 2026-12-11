// The whole game in ONE .html file, to play in a browser on a computer: opened
// straight from the disk (file://), no server and nothing else to download.
// Run after `npm run build`:  node tools/single.mjs [out.html]   (npm run single)
// (written outside dist/: the Android app is made from dist/ and needs none of it)
// Inside it: the page, its style with the fonts, every picture (as data: URLs)
// and the game's code (started by start.js as before, from the page itself).
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const DIST = 'dist';
const out = process.argv[2] || 'TheClimbway.html';
const MIME = { '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const dataURL = (f) => `data:${MIME[extname(f)]};base64,${readFileSync(join(DIST, f)).toString('base64')}`;
const must = (s, what, n = 1) => {
  const k = s.split(what).length - 1;
  if (k !== n) throw new Error(`single.mjs: expected ${n} × ${JSON.stringify(what)}, found ${k}`);
  return s;
};

let html = readFileSync(join(DIST, 'index.html'), 'utf8');
let css = readFileSync(join(DIST, 'style.css'), 'utf8');
let start = readFileSync(join(DIST, 'start.js'), 'utf8');
const game = readFileSync(join(DIST, 'game.js'), 'utf8');

// the fonts into the style
css = css.replace(/url\((fonts\/[^)]+\.woff2)\)/g, (_, f) => `url(${dataURL(f)})`);
if (/url\((?!data:)/.test(css)) throw new Error('single.mjs: a url() in style.css is still a file');

// every picture the code may ask for by its path (the map cards)
const assets = {};
(function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (MIME[extname(n)] && !n.endsWith('.woff2')) assets[relative(DIST, p).split('\\').join('/')] = dataURL(relative(DIST, p));
  }
})(join(DIST, 'img'));

// the page: its pictures, its style, no preloads (nothing to fetch)
html = html.replace(/<link rel="preload"[^>]*>\n?/g, '');
html = must(html, '<link rel="stylesheet" href="style.css">').replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}\n</style>`);
html = html.replace(/(src|href)="(img\/[^"]+)"/g, (m, a, f) => {
  if (!assets[f]) throw new Error('single.mjs: no picture ' + f);
  return `${a}="${assets[f]}"`;
});

if (/(src|href)="(?!data:|#|https?:|start\.js")/.test(html)) throw new Error('single.mjs: the page still points to a file');

// the code: kept as text in the page (</script would end it, so it is written <\/script),
// and run by start.js where it used to load game.js
if (/<\/script|<!--/i.test(game)) throw new Error('single.mjs: game.js holds </script or <!--');
start = must(start, "s.src = 'game.js';").replace("s.src = 'game.js';", "s.text = document.getElementById('game-code').textContent;");
const tail = `<script>window.__ASSETS = ${JSON.stringify(assets)};</script>\n` +
  `<script type="text/plain" id="game-code">${game}</script>\n` +
  `<script>\n${start}\n</script>`;
html = must(html, '<script src="start.js"></script>').replace('<script src="start.js"></script>', () => tail);

writeFileSync(out, html);
console.log(`${out}: ${(Buffer.byteLength(html) / 1048576).toFixed(2)} MB`);
