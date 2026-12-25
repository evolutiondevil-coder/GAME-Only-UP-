// (put in the page before the game) the game's clock: as it is until DIR takes it over, then a frame at a time
(() => {
  const now0 = performance.now.bind(performance), raf0 = window.requestAnimationFrame.bind(window);
  let v = null, q = [];
  // The game's canvas is taken out of the page as soon as it is one: the pictures are read
  // straight from it, and a browser without a graphics card that has to show it as well
  // spends two of four cores on that, and gigabytes of memory while the game loads.
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (k, ...a) { const c = get.call(this, k, ...a); if (c && /webgl/.test(k)) setTimeout(() => this.remove(), 0); return c; };
  performance.now = () => (v === null ? now0() : v);
  window.requestAnimationFrame = (f) => (v === null ? raf0((t) => f(v === null ? t : v)) : q.push(f));
  window.__clock = {
    take() { v = now0(); }, real: now0,
    tick(ms) { v += ms; const a = q; q = []; for (const f of a) f(v); return a.length; },
  };
})();
