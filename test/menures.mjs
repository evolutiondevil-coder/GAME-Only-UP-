// The menu's resolution (src/menuRes.js) with made-up frame times
import { createMenuRes, MENU_STEPS } from '../src/menuRes.js';

let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } };

// a device: how long a frame takes at a share k of the resolution
function run(frameAt, seconds, opts = {}) {
  const applied = [];
  const R = createMenuRes((k) => applied.push(k));
  let t = 0, i = 0;
  while (t < seconds * 1000) {
    const attract = opts.leaveAt === undefined || t < opts.leaveAt * 1000;
    const ms = frameAt(R.scale(), i++);
    R.frame(attract, ms);
    t += ms;
  }
  return { R, applied };
}
const vsync = (work, hz = 60) => { const p = 1000 / hz; return Math.ceil(work / p - 1e-9) * p; };

// fast: always on time, never touched
{
  const { R, applied } = run(() => 1000 / 60, 30);
  ok(R.k === 1 && applied.length === 0, 'a fast device keeps the full resolution');
}
// slow at the full resolution (every other frame late), fine at 0.8
{
  const { R } = run((k, i) => vsync(k > 0.9 ? (i % 2 ? 15 : 19) : 12), 30);
  ok(R.k === MENU_STEPS[1], 'a device late every other frame steps down once: ' + R.k);
}
// much too slow: down to the last step, no further
{
  const { R } = run((k) => vsync(60 * k * k), 60);
  ok(R.k === MENU_STEPS[MENU_STEPS.length - 1] && R.done, 'a very slow device stops at the last step: ' + R.k);
  const b = run((k) => vsync(30 * k * k), 60).R;
  ok(b.k === MENU_STEPS[MENU_STEPS.length - 1], 'a device that needs both steps takes both: ' + b.k);
}
// every page held to 30 a second: a step does nothing, so it is taken back
{
  const { R, applied } = run(() => 1000 / 30, 40);
  ok(R.k === 1 && R.done, 'a device held to 30 fps keeps the full resolution: ' + R.k);
  ok(applied.length === MENU_STEPS.length && applied[applied.length - 1] === 1, 'the steps were taken back: ' + applied.join(','));
}
// the hero screen or a run: the full resolution again, the menu's own when back
{
  const applied = [];
  const R = createMenuRes((k) => applied.push(k));
  for (let i = 0; i < 2000; i++) R.frame(true, vsync(R.k > 0.9 ? (i % 2 ? 15 : 19) : 12));
  const k = R.k;
  ok(k < 1, 'stepped down in the menu');
  R.frame(false, 16.7);
  ok(R.scale() === 1 && applied[applied.length - 1] === 1, 'full resolution out of the menu');
  R.frame(true, 16.7);
  ok(R.scale() === k && applied[applied.length - 1] === k, 'the menu\'s resolution when back');
}
// hitches and a hidden page are not counted
{
  const { R } = run((k, i) => (i % 40 === 0 ? 900 : 1000 / 60), 40);
  ok(R.k === 1, 'long hitches alone change nothing');
}
// a 120 Hz screen, frames late half the time
{
  const { R } = run((k, i) => vsync(k > 0.9 ? (i % 2 ? 7 : 10) : 6, 120), 30);
  ok(R.k === MENU_STEPS[1], 'a 120 Hz screen with late frames steps down: ' + R.k);
}

if (fails) { console.log(fails + ' menu resolution check(s) failed'); process.exit(1); }
console.log('menu resolution: all checks passed');
