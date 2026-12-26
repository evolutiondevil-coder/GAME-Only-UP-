// The question whether one wants to support the game (src/support.js): asked only
// back in the menu, after some play, and seldom.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ASK, askNow, SUPPORT, supportLinks } from '../src/support.js';
import { t, setLang } from '../src/i18n.js';

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const DAY = 864e5, NOW = Date.UTC(2027, 0, 10), H = 3600;
ok(supportLinks().length > 0 && SUPPORT.every((s) => /^https:\/\//.test(s.url)), 'there are pages to support it');

// ---------------------------------------------------------------- when
ok(!askNow(null, 0, 0, NOW), 'not to one who has not played');
ok(!askNow(null, ASK.first - 1, ASK.first - 1, NOW), 'not after a glance');
ok(askNow(null, ASK.first, ASK.first, NOW), 'after some play');
ok(!askNow(null, 50 * H, 20, NOW), 'not when he has only just opened the game');
ok(askNow(null, 50 * H, ASK.here, NOW), 'one who played long before the question came');
const asked = { at: NOW, p: 1 * H };
ok(!askNow(asked, 9 * H, 8 * H, NOW + 0.5 * DAY), 'not twice in a day, however much he plays');
ok(!askNow(asked, 1 * H + 300, 300, NOW + 30 * DAY), 'not after weeks away, when he has hardly played since');
ok(askNow(asked, 1 * H + ASK.more, 600, NOW + ASK.days * DAY), 'again after days and more play');
ok(!askNow({ ...asked, gave: NOW }, 90 * H, 2 * H, NOW + 30 * DAY), 'one who went to a page is left alone for long');
ok(askNow({ ...asked, gave: NOW }, 90 * H, 2 * H, NOW + (ASK.after + 1) * DAY), '…but not for ever');
ok(askNow({ ...asked, no: true }, 90 * H, 2 * H, NOW + 30 * DAY), 'one who once pressed "never again" (1.2.114) is asked too');
// a phone whose clock was wrong (a question "in the future") does not silence it for ever
ok(askNow({ at: NOW + 900 * DAY, p: 0 }, 9 * H, 2 * H, NOW), 'a clock that was wrong');
// a player's month: every day two hours of play, a way back to the menu every ten minutes
{ let s = null, times = 0, all = 0; for (let d = 0; d < 30; d++) for (let k = 1; k <= 12; k++) { all += 600; const t = NOW + d * DAY + k * 600e3; if (askNow(s, all, k * 600, t)) { times++; s = { ...s, at: t, p: all }; } }
  ok(times >= 3 && times <= 5, `asked ${times} times in a month of much play`); }

// ---------------------------------------------------------------- where: only on the way back to the menu, and he can always say no
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const open = [...main.matchAll(/openGive\(/g)].length, soon = [...main.matchAll(/giveSoon\(\)/g)].length;
ok(open === 2 && soon === 3, 'asked from one place only: back in the menu (from a climb, from a room)');
ok(/if \(G\.state === 'menu' && \$\('scr-title'\)\.classList\.contains\('on'\)[^\n]*openGive/.test(main), 'never over a climb or another window');
for (const id of ['btn-give-no', 'btn-give-ok']) ok(html.includes(`id="${id}"`) && main.includes(`'${id}'`), `${id}: in the window and does something`);
ok(!/giveNever|btn-give-never/.test(main + html), 'no "never again"');
ok(/scr-give'\)\.classList\.contains\('on'\)\) \{ giveClose/.test(main), 'the back button closes it');

// ---------------------------------------------------------------- what it says, in both languages
for (const l of ['bg', 'en']) {
  setLang(l);
  for (const k of ['giveT', 'giveD', 'giveS', 'giveNo', 'giveOk', 'giveThT', 'giveThD']) ok(t(k) !== k && t(k).length > 2 && /[а-я]/i.test(t(k)) === (l === 'bg'), `${l}.${k}`);
  ok(t('giveD').includes('{t}') && t('giveD').length < 170, `${l}: short`);
}
console.log(`support: ok (${n})`);
