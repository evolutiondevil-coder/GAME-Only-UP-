// The Living Book, the Night Fair, the Space Station: is a rope or a zip line easy to take hold of?
// Heroes who start anywhere on the deck and aim badly (the same ones every time) run and jump at each
// of them; at least 9 in 10 must get hold and come down on the deck beyond.
import { createPlayer, placePlayer, stepPlayer, setBounds, setFields, setHolds, footprintHit } from '../src/physics.js';
import { Near } from '../src/near.js';
import { PHYS } from '../src/config.js';
import { generateBook } from '../src/book/bookLevel.js';
import { generateFair } from '../src/fair/fairLevel.js';
import { generateStation } from '../src/station/stationLevel.js';

const N = 16, NEED = 0.88;
let failed = 0;
for (const [name, make] of [['book', generateBook], ['fair', generateFair], ['station', generateStation]]) {
  const level = make(), cols = level.colliders, near = new Near(level), sum = { zip: [0, 0], swing: [0, 0] };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, off = (a) => (rnd() + rnd() - 1) * a;
  setBounds((p) => level.course.clampPlayer(p)); setFields(level.fields || []); setHolds(level.holds);
  level.path.forEach((st, i) => {
    if (!st.via) return;
    const before = level.path[i - 1], from = cols[before.exit ?? before.ids[0]], to = cols[st.entry ?? st.ids[0]], zip = st.via.kind === 'zip';
    const o = zip ? level.zips.find((z) => z.id === st.via.zip) : level.ropes.find((r) => r.id === st.via.ropes[0]);
    const top = from.y + from.hy, q = 0.9 * (from.r || Math.min(from.hx, from.hz));
    for (let n = 0; n < N; n++) {
      const x = from.x + off(q), z = from.z + off(q), p = createPlayer(x, top, z), inp = { mx: 0, mz: 0, jumpPressed: false, jumpHeld: true };
      placePlayer(p, x, top, z);
      const err = off(0.8), let_go = (24 + rnd() * 18) * Math.PI / 180, jumpAt = rnd() < 0.6 ? rnd() : 9, edge = 0.1 + rnd() * 0.7;
      let a = Math.atan2(o.ax !== undefined ? o.ax + o.ux * 1.2 - x : o.x - x, o.az !== undefined ? o.az + o.uz * 1.2 - z : o.z - z) + err, jumped = false, held = false, ok = false;
      for (let t = 0; t < 20 && !ok; t += PHYS.DT) {
        const h = p.hold; inp.jumpPressed = false;
        if (h) { held = true; a = Math.atan2(h.o.ux, h.o.uz) + err * 0.6; if (h.kind === 'swing' && h.w > 0 && h.th > let_go && h.t > 0.2) inp.jumpPressed = true; }
        else if (p.grounded && !jumped && !held && (zip ? t > jumpAt : !footprintHit(p.ground, p.x + Math.sin(a) * edge, p.z + Math.cos(a) * edge, 0))) inp.jumpPressed = jumped = true;
        const k = h && h.kind === 'zip' ? 0 : 1; inp.mx = Math.sin(a) * k; inp.mz = Math.cos(a) * k;
        p.mods.grav = level.gravity(p.x, p.z);
        stepPlayer(p, inp, near.at(p.x, p.y, p.z), PHYS.DT);
        ok = held && p.grounded && p.ground === to;
        if (p.y < Math.min(top, to.y + to.hy) - 3 || (!held && t > 4)) break;
      }
      sum[st.via.kind][0] += ok; sum[st.via.kind][1]++;
    }
  });
  const bad = Object.values(sum).some(([a, b]) => b && a / b < NEED); if (bad) failed++;
  console.log(`${name}: ${Object.entries(sum).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(', ')}${bad ? '  FAIL' : ''}`);
}
console.log('failures', failed); process.exit(failed ? 1 : 0);
