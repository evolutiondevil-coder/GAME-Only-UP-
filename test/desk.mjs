// The heroes' pictures beside the chosen one (public/img/heroes/all.webp) and the
// game on a computer (src/desk.js): every hero has a picture, the scale of the
// windows, the arrows from button to button.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CELL, GRID, FOOT, LIST } from '../src/menu/heroPicsData.js';
import { HEROES } from '../src/characters.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// ---------------------------------------------------------------- the pictures
const ids = HEROES.map((h) => h.id), seen = new Set();
assert.deepEqual(Object.keys(LIST).sort(), [...ids].sort(), 'a hero without a picture: npm run build && node tools/heropics.mjs && npm run build'); n++;
for (const id of ids) {
  const p = LIST[id];
  ok(Number.isInteger(p.i) && p.i >= 0 && p.i < GRID[0] * GRID[1] && !seen.has(p.i), `${id}: its own cell`); seen.add(p.i);
  ok(p.high > 0.5 && p.high < 2.2, `${id}: its height`);
  ok(p.fill > 0.4 && p.fill < 1.6, `${id}: how much of the cell it takes`);
}
ok(FOOT > 0 && FOOT < 0.2, 'where the feet are');
// (the size of a lossy webp with see-through parts is in its VP8X block)
const b = readFileSync(new URL('../public/img/heroes/all.webp', import.meta.url));
ok(b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 16) === 'WEBPVP8X', 'a webp with see-through parts');
ok(b.readUIntLE(24, 3) + 1 === CELL[0] * GRID[0] && b.readUIntLE(27, 3) + 1 === CELL[1] * GRID[1], 'as big as its grid');
ok(b[20] & 16, 'it has see-through parts');
ok(b.length < 400e3, `light: ${(b.length / 1024).toFixed(0)} KB`);

// ---------------------------------------------------------------- a computer or a phone
const load = async (o, k) => {
  globalThis.window = o.touch ? { ontouchstart: null } : {};
  globalThis.matchMedia = (q) => ({ matches: /coarse/.test(q) ? !!o.coarse : /pointer: fine/.test(q) ? !o.coarse : /hover: hover/.test(q) ? !o.coarse : false });
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: o.ua || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140' }, configurable: true });
  return import(`../src/desk.js?${k}`);
};
const pc = await load({}, 'pc');
ok(pc.desk && !pc.isTouch, 'a computer');
ok((await load({ touch: true }, 'lap')).desk, 'a laptop with a touch screen has a mouse first');
ok(!(await load({ touch: true, coarse: true, ua: 'Mozilla/5.0 (Linux; Android 15; SM-S921B) Mobile' }, 'ph')).desk, 'a phone');
ok(!(await load({ touch: true, ua: 'Mozilla/5.0 (Linux; Android 15; SM-S921B) Mobile' }, 'dex')).desk, 'a phone that says it has a mouse');

const S = pc.deskScale;
ok(S(1024, 600) === 1 && S(1366, 650) < 1.1, 'a small window: as it is');
ok(S(1920, 950) > 1.5 && S(1920, 1080) > S(1920, 950), 'a big one: bigger');
ok(S(3840, 2000) <= 3.4 && S(9000, 9000) <= 3.4, 'not without end');
for (const [w, h] of [[1366, 650], [1536, 730], [1920, 950], [2560, 1300], [3840, 2000], [700, 1200]]) ok(S(w, h) === 1 || (S(w, h) * 880 < w * 0.94 && S(w, h) * 560 < h), `${w}x${h}: the windows fit`);

// ---------------------------------------------------------------- the arrows
const box = (x, y, w = 100, h = 40) => ({ left: x, top: y, right: x + w, bottom: y + h });
const near = pc.nearest, L = [-1, 0], R = [1, 0], U = [0, -1], D = [0, 1];
// (the pause: three wide buttons, four small ones under them)
const pause = [box(0, 0, 400), box(0, 50, 400), box(0, 100, 400), box(0, 150, 95), box(100, 150, 95), box(200, 150, 95), box(300, 150, 95)];
const go = (i, dir) => { const rest = pause.filter((_, k) => k !== i), k = near(pause[i], rest, dir); return k < 0 ? -1 : pause.indexOf(rest[k]); };
ok(go(0, D) === 1 && go(1, D) === 2 && go(2, U) === 1, 'down and up, one by one');
ok([4, 5].includes(go(2, D)), 'down to the one in the middle');
ok(go(3, R) === 4 && go(4, R) === 5 && go(6, L) === 5, 'left and right in a row');
ok(go(3, L) === -1 && go(6, R) === -1 && go(0, U) === -1 && go(3, D) === -1, 'nothing past the end');
ok(go(6, U) === 2, 'up from the corner');

// ---------------------------------------------------------------- what the screen says in a climb
// a capsule's few words are on for two seconds: they must be read at a glance
const { t, setLang } = await import('../src/i18n.js');
const { POWERS } = await import('../src/powerups.js');
for (const l of ['bg', 'en']) {
  setLang(l);
  for (const p of POWERS.filter((x) => !x.hit)) for (const k of ['_s', ...(p.id === 'glide' || p.id === 'flag' ? ['_k'] : [])]) {
    const s = t('pw_' + p.id + k);
    ok(!s.startsWith('pw_') && s.length <= 22 && s.split(' ').length <= 4, `${l} ${p.id}${k}: "${s}" is short`);
  }
}
// the state names of what is on the screen in a climb: none is also a part of the menu
// (.pop, the menu's white card, once put the combo's counter in a box)
const css = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const boxes = new Set([...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , d]) => /background|padding|position/.test(d))
  .flatMap(([, sel]) => sel.split(',').map((x) => /^\s*\.([\w-]+)\s*$/.exec(x)).filter(Boolean).map((m) => m[1])));
const states = [...css.matchAll(/#(?:combo|mp-countdown|pw-toast|toast|hint|zone-banner|split)((?:\.[\w-]+)+)/g)].flatMap((m) => m[1].slice(1).split('.'));
ok(states.length > 5 && boxes.has('pop') && boxes.has('go'), 'the state names are found');
for (const c of new Set(states)) ok(!boxes.has(c), `.${c} is only a state, not a box of its own`);

// ---------------------------------------------------------------- on a site for web games
const { PORTAL, portalLang } = await import('../src/portal.js');
ok(!PORTAL && portalLang(['bg-BG']) === 'bg' && portalLang(['en-US', 'bg']) === 'en' && portalLang(['de']) === 'en' && portalLang([undefined]) === 'en', 'its language there: the browser\'s');
const { Account } = await import('../src/account/account.js');
ok(new Account({}).needsNick && !new Account({ off: true }).needsNick, 'no name is asked for there');
console.log(`desk: ${n} checks, ${ids.length} heroes with pictures`);
