// Writes art/sculta/looks/glider.sculta: the paraglider's ram-air wing is a
// row of airfoil loops along the arc of the span (too many numbers to write
// by hand), its lines and risers.   node art/sculta/glider-gen.mjs
import { writeFileSync } from 'node:fs';

const R = 1.25, TH = 0.95;            // the arc of the span: radius, half angle
const CELLS = 14, N = CELLS * 2 + 1;  // loops: on the ribs (even) and between them (odd)
const K = 9;                          // points along the chord, each side
const f = (v) => +v.toFixed(3);
// the airfoil: s 0 at the leading edge (front, -y) to 1 at the trailing edge
const half = (s) => 5 * 0.15 * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4) + 0.014 * s;
const camber = (s) => 0.05 * 4 * s * (1 - s);
const st = []; for (let k = 0; k < K; k++) st.push((1 - Math.cos(Math.PI * k / (K - 1))) / 2);

const rows = [], ribs = [];
for (let i = 0; i < N; i++) {
  const u = i / (N - 1) * 2 - 1, th = u * TH, w = Math.abs(u);
  const c = 0.74 * Math.sqrt(1 - 0.55 * w * w);      // the chord, shorter to the tips
  const lead = -0.42 * c + 0.1 * w * w;              // the tips swept back a little
  const cell = i % 2 ? 1 : 0.8;                      // puffed between the ribs
  const thick = cell * (1 - 0.75 * w ** 4);           // thin at the tips (open ends hidden)
  const nx = Math.sin(th), nz = Math.cos(th), cx = R * nx, cz = R * nz - R - 0.07;
  const P = (s, side) => {
    const h = (camber(s) + side * half(s) * thick * (side > 0 ? 1 : 0.7)) * c - 0.04 * s * s * (1 - w);
    return [f(cx + nx * h), f(lead + s * c), f(cz + nz * h)];
  };
  const loop = [];
  for (let k = 0; k < K; k++) loop.push(P(st[k], 1));            // over the top, front to back
  for (let k = K - 2; k > 0; k--) loop.push(P(st[k], -1));       // and back under it
  rows.push(loop);
  if (i % 4 === 2) ribs.push({ i, a: P(0.18, -1), b: P(0.55, -1), t: P(0.97, 0) });
}
const row = (l) => '[' + l.map((p) => `(${p.join(', ')})`).join(', ') + ']';

// the lines: from the ribs under the wing to the top of the risers (A at the front, B behind),
// and the brake lines from the trailing edge
const lines = [], brakes = [];
for (const r of ribs) {
  const sx = Math.sign(r.a[0]) || 1, top = [f(sx * 0.17), -0.02, -0.98];
  lines.push([r.a, [f(sx * 0.17), -0.05, -0.98]], [r.b, [f(sx * 0.17), 0.02, -0.98]]);
  brakes.push([r.t, [f(sx * 0.2), 0.1, -1.08]]);
}
const tubes = (ls) => '[' + ls.map((l) => `tube([${l.map((p) => `(${p.join(', ')})`).join(', ')}], r=0.007, segs=6)`).join(', ') + ']';

writeFileSync(new URL('./looks/glider.sculta', import.meta.url), `# The paraglider (written by art/sculta/glider-gen.mjs): a ram-air wing of
# ${CELLS} cells over an arc of radius ${R} (the top of the wing at the origin,
# front -y), lines from its ribs to two risers that end at (+-0.14, 0, -1.25),
# where the hero's hands are. The wing's stripes are the player's colours,
# painted on in the game (cosmetics.js makeGlider).
units("m")
wing = sheet([${rows.map(row).join(',\n  ')}], t=0.002, closed=true)
  | mat("canopy::ffffff")
lines = ${tubes(lines)}
  | mat("cord::e8eef4")
brakes = ${tubes(brakes)}
  | mat("cord::ff8a3d")
risers = [box(0.035, 0.012, 0.28, at=(s * 0.155, 0, -1.115), rot=(0, s * -6, 0)) for s in [-1, 1]]
  | mat("strap::22252c")
links = [torus(0.025, 0.007, segs=10, rings=4, rot=(90, 0, 0), at=(s * 0.14, 0, -1.26)) for s in [-1, 1]]
  | mat("metal::c9d1d9")
toggles = [cyl(0.012, 0.07, segs=6, axis=x, at=(s * 0.2, 0.1, -1.1)) for s in [-1, 1]]
  | mat("plastic::ff8a3d")
`);
console.log('rows', rows.length, 'pts', rows[0].length, 'ribs', ribs.length);
