// The resolution of the flight behind the menu.
//
// The flight is only a backdrop. Where a device cannot draw it at the full
// resolution, its frames miss the screen's refresh now and then and the slow,
// even flight judders. Then the backdrop is drawn at a little less, a step at a
// time, and only while the menu's flight is on screen: the hero screen and the
// run keep the full resolution. Steps that do not help (a phone that holds
// every page to 30 frames a second, say) are taken back, and no more are tried.
// It never steps up again while the page lives: up and down again would judder.

export const MENU_STEPS = [1, 0.8, 0.66];
const WINDOW = 120;          // frames looked at together (two seconds at 60)
const SETTLE = 1.2;          // seconds not counted after the menu comes up or a step
const GAP = 250;             // a longer frame is a hitch or a hidden page, not drawing

/** apply(k): sets the renderer's pixel ratio to the quality's × k */
export function createMenuRes(apply) {
  const R = { step: 0, on: false, done: false, ts: [], wait: SETTLE, ref: null, k: 1 };

  // how a window of frames went: the screen's refresh is the quickest tenth;
  // a frame half as long again missed it
  function judge(ts) {
    const s = ts.slice().sort((a, b) => a - b);
    const base = s[Math.floor(s.length * 0.1)], mid = s[s.length >> 1];
    let slow = 0;
    for (const t of ts) if (t > base * 1.45) slow++;
    return { base, mid, slow: slow / ts.length };
  }

  function set(step) {
    R.step = step;
    R.k = MENU_STEPS[step];
    R.ts.length = 0;
    R.wait = SETTLE;
    apply(R.k);
  }

  /** each frame: is the menu's flight on screen, and the time since the last frame (ms) */
  R.frame = (attract, ms) => {
    if (attract !== R.on) {
      R.on = attract;
      R.ts.length = 0;
      R.wait = SETTLE;
      if (R.k !== 1) apply(attract ? R.k : 1);
      return;
    }
    if (!attract || R.done) return;
    if (!(ms > 0) || ms > GAP) return;
    if (R.wait > 0) { R.wait -= ms / 1000; return; }
    R.ts.push(ms);
    if (R.ts.length < WINDOW) return;
    const j = judge(R.ts);
    R.ts.length = 0;
    if (R.ref) {
      // after a step: better than before the steps began?
      if (j.mid < R.ref.mid * 0.9 || j.slow < R.ref.slow * 0.6) R.ref = null;
      else if (R.step + 1 < MENU_STEPS.length) { set(R.step + 1); return; }
      // the steps did nothing: back to where they began, and no more
      else { R.done = true; set(R.ref.step); return; }
    }
    // a fifth of the frames late, or every frame slower than 42 a second
    const bad = j.slow > 0.2 || j.base > 24;
    if (!bad) return;
    if (R.step + 1 >= MENU_STEPS.length) { R.done = true; return; }
    R.ref = { ...j, step: R.step };
    set(R.step + 1);
  };
  /** the share of the quality's pixel ratio drawn now */
  R.scale = () => (R.on ? R.k : 1);
  return R;
}
