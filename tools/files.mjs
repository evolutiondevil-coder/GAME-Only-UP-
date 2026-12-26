// The files for server/files.toml (the app's updates and the privacy page):
//   node tools/files.mjs <version> <the apk> <notes.txt>   -> files/
import { copyFileSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setLang, t } from '../src/i18n.js';
import { SUPPORT } from '../src/support.js';

export const APK = 'TheClimbway.apk';   // (always the same name: a link that never grows old)
export const MAX = 25 * 1024 * 1024;    // the most a file may have there

export function latest(version, size, notes) {
  if (!/^\d+(\.\d+)+$/.test(version)) throw new Error('not a version: ' + version);
  if (!(size > 1e5 && size < MAX)) throw new Error('the apk is too small or too big: ' + size);
  return { version, file: APK, size, notes: String(notes || '').trim().slice(0, 1200) };
}
export function privacyPage() {
  const part = (l) => { setLang(l); return `<section lang="${l}"><h2>${t('privT')}</h2>${t('privHtml')}</section>`; };
  const kofi = SUPPORT.find((s) => s.id === 'kofi').url;
  const html = `<!DOCTYPE html>
<html lang="bg"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Climbway – Поверителност / Privacy</title>
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:720px;margin:0 auto;padding:24px 18px 60px;color:#1d2733;background:#fff}h1{font-size:26px}h2{margin-top:36px}h4{margin:20px 0 4px;font-size:17px}@media(prefers-color-scheme:dark){body{color:#e6ebf2;background:#121821}a{color:#8fc0ff}}</style></head>
<body><h1>The Climbway</h1>${part('bg')}${part('en')}<p><a href="${kofi}">Въпроси / Questions: Ko-fi</a></p></body></html>
`;
  setLang('bg'); return html;
}
export const HEADERS = `/*
  X-Robots-Tag: noindex
  X-Content-Type-Options: nosniff
/latest.json
  Cache-Control: no-store
/${APK}
  Cache-Control: no-cache
  Content-Type: application/vnd.android.package-archive
  Content-Disposition: attachment; filename="${APK}"
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [version, apk, notes] = process.argv.slice(2), dir = new URL('../files/', import.meta.url), put = (n, s) => writeFileSync(new URL(n, dir), s);
  const j = latest(version, statSync(apk).size, readFileSync(notes, 'utf8'));
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir);
  copyFileSync(apk, new URL(APK, dir)); put('latest.json', JSON.stringify(j)); put('privacy.html', privacyPage()); put('_headers', HEADERS);
  console.log(`files/: ${j.version}, ${(j.size / 1048576).toFixed(1)} MB`);
}
