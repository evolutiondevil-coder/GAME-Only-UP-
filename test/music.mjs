// The score (src/music): it can be read, bars are full, the long notes of the
// tunes belong to their chords; the instruments come out clean and in tune.
import { synthKernel, INST, notesOf } from '../src/music/kernel.js';
import { PIECES, readPiece, instrumentsOf } from '../src/music/pieces.js';

let bad = 0;
const fail = (m) => { bad++; console.log('  ✗ ' + m); };
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
for (const id of Object.keys(PIECES)) {
  let p;
  try { p = readPiece(id); } catch (e) { fail(`${id}: ${e.message}`); continue; }
  for (const i of instrumentsOf(id)) if (!INST[i]) fail(`${id}: no instrument ${i}`);
  const pats = [...p.keys.p, ...p.arp.p, ...p.bass.p, ...p.kit.flatMap((k) => k[2])];
  for (const [at, s] of pats) if (s.length !== p.steps || at < 0 || at > 1) fail(`${id}: pattern ${s} (${s.length})`);
  for (const [name, part] of Object.entries(p.parts)) {
    if (part.length !== 8) fail(`${id} ${name}: ${part.length} bars`);
    part.forEach((bar, b) => {
      for (const n of bar.mel) {
        const c = [...bar.ch].reverse().find((x) => x.at <= n.s).chord, pc = n.n % 12;
        const over = c.pcs.map((q) => (pc - q + 12) % 12);
        // a long note must not rub a semitone above a note of its chord; one of 4 and more
        // on a beat is of the chord or a ninth, a sixth, a fourth over a minor one
        const inside = over.includes(0), rel = (pc - c.root + 12) % 12, minor = c.pcs.includes((c.root + 3) % 12);
        if (!inside && over.includes(1) && n.len >= 3) fail(`${id} ${name} bar ${b + 1}: ${NAMES[pc]} rubs against ${c.name}`);
        if (!inside && n.len >= 4 && !(rel === 2 || rel === 9 || (minor && rel === 5) || rel === 7)) fail(`${id} ${name} bar ${b + 1}: ${NAMES[pc]} (${n.len}) does not belong to ${c.name}`);
      }
    });
  }
}
const render = synthKernel();
for (const [k, o] of Object.entries(INST)) {
  const n = notesOf(o)[notesOf(o).length >> 1], s = render(o, n);
  let peak = 0;
  for (const c of s.ch) for (const v of c) { if (!Number.isFinite(v)) { peak = Infinity; break; } peak = Math.max(peak, Math.abs(v)); }
  if (!(peak > 0.05 && peak <= 2.01)) fail(`${k}: peak ${peak}`);
}
console.log(bad ? `music: ${bad} failures` : 'music: all passed');
process.exit(bad ? 1 : 0);
