// Graphics that fit the device: picked when the game starts, never mid-climb.
//
// 1. A first guess from what the device is: its graphics chip (the name the
//    browser gives), its cores and memory, a phone or a computer. A new
//    device (or browser) gets a new guess.
// 2. Then the flight behind the menu is timed for a few seconds. Too slow:
//    the graphics go down (two steps when far too slow) and the game starts
//    again at once, still in the menu, down to the lowest if need be.
//    Smooth on a strong device: a step up. After a step down nothing goes up again
//    for a few days (no seesaw); at most three starts in a row change it.
// The player can always pick the graphics by hand ("auto" then stays off).
// The same in the Android app and in a browser (the one-file game too).

export const Q_ORDER = ['min', 'low', 'medium', 'high'];
const SETTLE = 1.5;          // seconds not counted after the menu comes up
const FRAMES = 150;          // frames timed (two and a half seconds at 60)...
const SPAN = 4;              // ...or four seconds of them on a slow device (at least MIN_N)
const MIN_N = 8;
const GAP = 2000;            // a longer frame: the page was away (a slow device still counts)
const UP_AGAIN = 3 * 86400000;
const MAX_CHAIN = 3;         // starts in a row the graphics may change on their own

const SOFT = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i;
const WEAK = /mali-(4\d\d|t6\d\d|t7\d\d|g31|g51|g52|g57)|adreno \(tm\) ([1-5]\d\d|6[0-1]\d)\b|powervr|sgx|intel\(r\) (hd|uhd) graphics( [2-6]\d\d)?(?!\s*\d)|gma |vivante|videocore|mesa dri intel/i;
const STRONG = /geforce|rtx|gtx|quadro|radeon (rx|pro)|radeon\(tm\) rx|apple m\d|apple gpu|intel\(r\) arc|adreno \(tm\) (7[3-9]\d|8\d\d)|mali-g7[1-9]|mali-g[6-9]\d\d|immortalis/i;

/** what the device is (the graphics chip asked of a throwaway canvas) */
export function deviceInfo(touch) {
  let gpu = '';
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }
  } catch { /* no WebGL to ask */ }
  const cores = navigator.hardwareConcurrency || 0, mem = navigator.deviceMemory || 0;
  return { gpu, cores, mem, touch: !!touch, sig: [gpu, cores, mem, touch ? 't' : 'd'].join('|') };
}

/** the first guess for a device */
export function firstGuess(d) {
  if (SOFT.test(d.gpu)) return 'min';
  if (d.touch) {
    if ((d.mem && d.mem <= 2) || (d.cores && d.cores <= 4)) return 'min';
    if ((d.mem && d.mem <= 4) || WEAK.test(d.gpu)) return 'low';
    return 'medium';
  }
  if (WEAK.test(d.gpu) || (d.mem && d.mem <= 2) || (d.cores && d.cores <= 2)) return 'low';
  if (STRONG.test(d.gpu)) return 'high';
  return 'medium';
}

/**
 * how a window of frames went -> 'down2' | 'down' | 'up' | 'keep'
 * (ms: frame times; strong: a strong graphics chip by its name)
 */
export function judgeFrames(ms, q, strong) {
  const s = ms.slice().sort((a, b) => a - b);
  const mid = s[s.length >> 1], p90 = s[Math.floor(s.length * 0.9)];
  if (mid > 42 || p90 > 70) return { v: 'down2', mid, p90 };            // under 24 a second
  if (mid > 25.5 || p90 > 42) return { v: 'down', mid, p90 };           // under 40 a second, or a lot of hitches
  const i = Q_ORDER.indexOf(q);
  if (i < Q_ORDER.length - 1 && mid <= 17.6 && p90 <= 21) {
    // a step up: from the lowest two whenever it is smooth; to "high" on a strong chip or far above 60
    if (i < 2 || strong || mid <= 9.5) return { v: 'up', mid, p90 };
  }
  return { v: 'keep', mid, p90 };
}

/**
 * o: { settings, save(), info, apply(q, dir) (the game starts again with q) }
 * Returns { frame(menuOn, ms), done }
 */
export function createAutoQ(o) {
  const { settings, info } = o;
  const aq = settings.aq || (settings.aq = {});
  const A = { done: !settings.autoQ || (aq.chain || 0) >= MAX_CHAIN, ts: [], sum: 0, wait: SETTLE };
  if (A.done && (aq.chain || 0) >= MAX_CHAIN) { aq.chain = 0; o.save(); }
  const strong = STRONG.test(info.gpu);
  const finish = () => { A.done = true; if (aq.chain) { aq.chain = 0; o.save(); } };
  /** each frame of the menu at the start; any other screen ends the timing for this start */
  A.frame = (menuOn, ms) => {
    if (A.done) return;
    if (!menuOn) { if (A.started) finish(); return; }
    A.started = true;
    if (!(ms > 0) || ms > GAP || document.hidden) return;
    if (A.wait > 0) { A.wait -= ms / 1000; return; }
    A.ts.push(ms); A.sum += ms;
    if (A.ts.length < FRAMES && !(A.sum >= SPAN * 1000 && A.ts.length >= MIN_N)) return;
    const q = settings.quality, i = Math.max(0, Q_ORDER.indexOf(q));
    const j = judgeFrames(A.ts, q, strong);
    A.ts.length = 0; A.sum = 0;
    let to = q;
    if (j.v === 'down' || j.v === 'down2') to = Q_ORDER[Math.max(0, i - (j.v === 'down2' ? 2 : 1))];
    else if (j.v === 'up' && !(aq.down && Date.now() - aq.down < UP_AGAIN)) to = Q_ORDER[i + 1];
    if (to === q) { finish(); return; }
    const down = Q_ORDER.indexOf(to) < i;
    if (down) aq.down = Date.now();
    aq.chain = (aq.chain || 0) + 1;
    aq.msg = down ? 'down' : 'up';
    settings.quality = to;
    A.done = true;
    o.save();
    o.apply(to, down ? 'down' : 'up');
  };
  return A;
}

/**
 * at the start: the guess for a new device (with "auto" on); keep: graphics
 * picked before "auto" came in stay as they were (only timed: too slow still goes down)
 */
export function startQuality(settings, info, keep) {
  const aq = settings.aq || (settings.aq = {});
  if (settings.autoQ && aq.sig !== info.sig) {
    if (!(keep && Q_ORDER.includes(settings.quality))) settings.quality = firstGuess(info);
    Object.assign(aq, { sig: info.sig, down: 0, chain: 0, msg: '' });
    return true;
  }
  if (!Q_ORDER.includes(settings.quality)) settings.quality = 'medium';
  return false;
}
