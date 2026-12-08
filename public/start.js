// Shows the loading screen (the game's logo and its maker's name) before the
// game's code starts. That code takes a few seconds on a phone and nothing on
// the page is drawn while it runs, so it is loaded only once the loading
// screen, with its pictures, has been put on the screen.
(function () {
  var started = false;
  function load() {
    if (started) return;
    started = true;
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
