// The app's updates come from the game's own server, not from the repository
// (which may be private): what tools/files.mjs writes is what the app reads
// (android/.../Feed.java), and nothing a player needs is on GitHub.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { APK, HEADERS, latest, privacyPage } from '../tools/files.mjs';
import { setLang, t } from '../src/i18n.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }, read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const J = 'android/app/src/main/java/com/neonspire/game/', feed = read(J + 'Feed.java'), toml = read('server/files.toml'), yml = read('.github/workflows/release.yml');

// ---------------------------------------------------------------- the app and the files speak of the same things
const base = feed.match(/BASE = "([^"]+)"/)[1], worker = toml.match(/^name = "([^"]+)"/m)[1];
ok(/^https:\/\/[a-z0-9.-]+\.workers\.dev\/$/.test(base) && base.startsWith(`https://${worker}.`), 'the address is the worker the files go to');
const host = (u) => new URL(u.replace('wss:', 'https:')).host.split('.').slice(1).join('.');
ok(host(base) === host(yml.match(/wss:\/\/[a-z0-9.-]+/)[0]), 'on the same account as the rooms');
const j = latest('1.2.114', 6e6, ' • a\n• b\n');
ok(feed.includes('"latest.json"') && Object.keys(j).every((k) => feed.includes(`"${k}"`)), 'every field is read');
ok(j.file === APK && /^[A-Za-z0-9._-]+\.apk$/.test(APK) && j.notes === '• a\n• b', 'the file and the notes');
for (const [v, s] of [['', 6e6], ['v1.2.3', 6e6], ['1.2.3', 0], ['1.2.3', 9e7]]) { assert.throws(() => latest(v, s, '')); n++; }
ok(HEADERS.includes(`/${APK}\n`) && /latest\.json\n\s+Cache-Control: no-store/.test(HEADERS), 'a new version is seen at once');
ok(/tools\/files\.mjs/.test(yml) && /deploy -c server\/files\.toml/.test(yml), 'every release uploads them');
ok(yml.indexOf('files.toml; then') > yml.indexOf('gradlew assembleRelease'), '…once the APK is there');

// ---------------------------------------------------------------- the privacy page, and no way to GitHub
const page = privacyPage(); for (const l of ['bg', 'en']) { setLang(l); ok(page.includes(t('privHtml')), `privacy: ${l}`); }
const player = [...readdirSync(new URL('../' + J, import.meta.url)).filter((f) => f.endsWith('.java')).map((f) => J + f), 'public/index.html', 'public/start.js', 'src/i18n.js', 'src/updater.js', 'src/support.js', 'src/main.js', 'PRIVACY.md'];
for (const f of player) ok(!/github/i.test(read(f)), `${f}: nothing leads to the repository`);
console.log(`files: ok (${n})`);
