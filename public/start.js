// Shows the loading screen (the game's logo and its maker's name) before the
// game's code starts. That code takes a few seconds on a phone and nothing on
// the page is drawn while it runs, so it is loaded only once the loading
// screen, with its pictures, has been put on the screen.
(function () {
  // A browser that keeps no memory for a game inside another site's page (a private
  // window): the page's own name holds it instead. It outlives the loading of another
  // map, not the closing of the page.
  function memory(kind) {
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
  var started = false;
  // (on a site for web games the language is the browser's: src/portal.js)
  var en = document.documentElement.hasAttribute('data-portal') && !/^bg\b/i.test(navigator.language || '');
  try { var l = JSON.parse(localStorage.getItem('neonspire.settings') || '{}').lang; if (l) en = l === 'en'; } catch (e) { /* no storage */ }
  // on the way to a climb on another map: its name under the logo
  try { var w = JSON.parse(sessionStorage.getItem('neonspire.play') || 'null'); if (w && w.name) document.getElementById('boot-map').textContent = w.name; } catch (e) { /* no storage */ }
  // Something stopped the game before its menu: say what on the loading screen
  // (instead of the logo staying there for ever), with what the player can do.
  var failed = false;
  window.__bootFail = function (msg, hint) {
    var boot = document.getElementById('boot');
    if (failed || !boot || boot.classList.contains('gone')) return;
    failed = true;
    var dots = document.getElementById('boot-msg');
    if (dots) dots.style.display = 'none';
    var box = document.createElement('div');
    box.className = 'boot-err';
    var b = document.createElement('b');
    b.textContent = en ? 'The game could not start' : 'Играта не можа да тръгне';
    var p = document.createElement('p');
    p.textContent = hint || (en ? 'Reload the page. If it happens again, try Chrome, Edge or Firefox.' : 'Презареди страницата. Ако пак стане, опитай с Chrome, Edge или Firefox.');
    var c = document.createElement('code');
    c.textContent = String(msg || '').slice(0, 300);
    box.appendChild(b); box.appendChild(p); if (msg) box.appendChild(c);
    boot.appendChild(box);
  };
  var noGL = en
    ? 'This browser gives no 3D graphics (WebGL 2). Turn on "Use graphics acceleration when available" in the browser\'s settings (System), restart the browser and open the game again. Or try another browser (Chrome, Edge, Firefox).'
    : 'Браузърът не дава 3D графика (WebGL 2). Включи „Използване на графично ускорение, когато е налице“ в настройките на браузъра (Система), рестартирай браузъра и отвори играта пак. Или опитай с друг браузър (Chrome, Edge, Firefox).';
  window.__bootNoGL = noGL;
  // errors until the menu is up
  window.addEventListener('error', function (e) {
    var m = (e.error && e.error.message) || e.message || '';
    window.__bootFail(m, /webgl/i.test(m) ? noGL : null);
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason; window.__bootFail((r && r.message) || String(r));
  });
  // the game needs WebGL 2: without it, say so at once
  function hasGL() {
    try {
      var c = document.createElement('canvas');
      var g = c.getContext('webgl2');
      if (!g) return false;
      var lose = g.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return true;
    } catch (e) { return false; }
  }
  function load() {
    if (started) return;
    started = true;
    if (!hasGL()) { window.__bootFail('', noGL); return; }
    window.__bootShownAt = performance.now();
    var s = document.createElement('script');
    s.src = 'game.js';
    document.body.appendChild(s);
  }
  // two frames: the second one starts after the first has been shown
  function afterPaint() { requestAnimationFrame(function () { requestAnimationFrame(function () { setTimeout(load, 0); }); }); }
  var imgs = Array.prototype.slice.call(document.querySelectorAll('#boot img'));
  var ready = imgs.map(function (img) { return img.decode ? img.decode().catch(function () {}) : Promise.resolve(); });
  Promise.race([Promise.all(ready), new Promise(function (done) { setTimeout(done, 800); })]).then(afterPaint);
  // (a page in the background gets no frames: start anyway)
  setTimeout(load, 2500);
})();
