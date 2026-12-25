// What is different in the game on a site for web games (itch.io, CrazyGames...), and
// nowhere else: the game itself (src/, public/) knows nothing of it, so the phone's
// game is never touched by it. tools/portal/build.mjs puts these into a copy of the
// game: [file, the text there, the text instead]. Each text must be found exactly
// once, or the package is not made (the game changed there: look at it again).
//
// Those sites do not want a sign-in of the game's own, links that lead out of the game
// or its own way to be paid, and their players come from everywhere. So there: no
// account (the progress stays in the browser), no leaderboard, no links, no Wi-Fi tab
// (it works only in the app), and the language is the browser's: Bulgarian or English.
export const lang = (langs) => (/^bg\b/i.test(langs[0] || '') ? 'bg' : 'en');

// A browser that keeps no memory for a game inside another site's page (a private
// window): the page's own name holds it instead. It outlives the loading of another
// map, not the closing of the page.
const MEMORY = `  function memory(kind) {
    try { window[kind].getItem('x'); return; } catch (e) { /* not allowed */ }
    var all;
    try { all = JSON.parse(window.name); } catch (e) { /* the first time */ }
    if (!all || typeof all !== 'object' || !all.climbway) all = { climbway: 1 };
    var m = all[kind] = all[kind] || {};
    var keep = function () {
      var o = {};
      try { o = JSON.parse(window.name) || {}; } catch (e) { /* the first time */ }
      if (!o.climbway) o = { climbway: 1 };
      o[kind] = m; window.name = JSON.stringify(o);
    };
    try {
      Object.defineProperty(window, kind, { configurable: true, value: {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
        setItem: function (k, v) { m[k] = String(v); keep(); },
        removeItem: function (k) { delete m[k]; keep(); },
      } });
    } catch (e) { /* then nothing is kept */ }
  }
  memory('localStorage'); memory('sessionStorage');
`;
export const CHANGES = [
  ['public/index.html', '<html lang="bg">', '<html lang="en">'],
  ['public/start.js', '  var started = false;\n', `${MEMORY}  var started = false;\n`],
  ['public/start.js', "  var en = false;\n  try { en = JSON.parse(localStorage.getItem('neonspire.settings') || '{}').lang === 'en'; }", "  var en = !/^bg\\b/i.test(navigator.language || '');\n  try { var l = JSON.parse(localStorage.getItem('neonspire.settings') || '{}').lang; if (l) en = l === 'en'; }"],
  ['src/account/account.js', "get needsNick() { return !this.nick || this.err === 'taken' || this.gone; }", 'get needsNick() { return false; }'],
  ['src/support.js', 'export const supportLinks = () => SUPPORT.filter((s) => s.url);', 'export const supportLinks = () => [];'],
  ['src/main.js', "guide: true, lang: 'bg', mode: 'normal',", `guide: true, lang: (${lang})(navigator.languages || [navigator.language]), mode: 'normal',`],
  ['src/main.js', "settings.lang = 'bg'; settings.cfgV = 3;", 'settings.lang = DEFAULTS.lang; settings.cfgV = 3;'],
  ['src/main.js', 'return q ? decodeURIComponent(q[1]) : accountsURL(ONLINE_URL); })();', "return q ? decodeURIComponent(q[1]) : ''; })();"],
  // (a new player sees the game first, the days after a climb)
  ['src/main.js', 'function play(kind, slot = 0) {\n', 'function play(kind, slot = 0) {\n  if (!settings.played) { settings.played = true; saveSettings(); }\n'],
  ['src/main.js', 'if (bootGone && daily.news && (!daily.busy', 'if (bootGone && daily.news && settings.played && (!daily.busy'],
];
export const CSS = '\n:is(#btn-top, #btn-acc, #set-acc-row, #mp-tabs) { display: none !important; }\n';
