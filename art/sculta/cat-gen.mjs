// Writes art/sculta/cat/*.sculta: Panther the black cat, a part for each bone
// of the four-legged rig (src/animals.js buildPanther), in that bone's frame.
//
// Each part is sculpted here as a smooth union of simple shapes (ellipsoids,
// round cones: signed distance functions blended with a smooth minimum, so
// the cheeks flow into the muzzle and the haunches into the back), cut into
// slices across its long axis; Sculta lofts the slices into one closed mesh.
//
//   node art/sculta/cat-gen.mjs        (then: node tools/models.mjs cat --sculta ...)
//
// Frames: the game's (x right, y up, z forward). Sculta is Z-up with the
// front at -y: game (x, y, z) is Sculta (x, -z, y).
import { writeFileSync, mkdirSync } from 'node:fs';

const OUT = new URL('./cat/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const f = (v) => +v.toFixed(4);

// ------------------------------------------------------------- shapes (SDF)
const ell = (c, r) => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
  const k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]);
  return k1 > 0 ? k0 * (k0 - 1) / k1 : -Math.min(...r);
};
// a cone with round ends: from a (radius ra) to b (radius rb)
const rcone = (a, b, ra, rb) => (x, y, z) => {
  const ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], pa = [x - a[0], y - a[1], z - a[2]];
  const l2 = ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  const dot = pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2];
  const yv = dot, zv = yv - l2;
  const xv = [pa[0] * l2 - ba[0] * yv, pa[1] * l2 - ba[1] * yv, pa[2] * l2 - ba[2] * yv];
  const x2 = xv[0] ** 2 + xv[1] ** 2 + xv[2] ** 2, y2 = yv * yv * l2, z2 = zv * zv * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zv) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
  if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
  return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - ra;
};
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const U = (k, ...s) => (x, y, z) => s.reduce((d, g) => smin(d, g(x, y, z), k), Infinity);
const cut = (k, a, b) => (x, y, z) => -smin(-a(x, y, z), b(x, y, z), k);   // a without b
const mirror = (g) => (x, y, z) => g(Math.abs(x), y, z);                     // the same both sides

// ------------------------------------------------------------- slicing
// sd: (x, y, z) in the game's frame; axis: 'y' (slices across y) or 'z';
// box: [[x0, x1], [y0, y1], [z0, z1]] round the part; n: points round each slice
function slices(sd, axis, box, n, levels) {
  const ax = axis === 'y' ? 1 : 2, [u0, u1] = box[0], [v0, v1] = axis === 'y' ? box[2] : box[1];
  const at = (t, u, v) => (axis === 'y' ? sd(u, t, v) : sd(u, v, t));
  const G = 48;
  const inside = (t) => {
    let su = 0, sv = 0, c = 0;
    for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) {
      const u = u0 + (u1 - u0) * i / G, v = v0 + (v1 - v0) * j / G;
      if (at(t, u, v) < 0) { su += u; sv += v; c++; }
    }
    return c ? [su / c, sv / c, c] : null;
  };
  // where the part starts and ends along the axis
  const [t0, t1] = box[ax];
  let lo = null, hi = null;
  for (let i = 0; i <= 400; i++) {
    const t = t0 + (t1 - t0) * i / 400;
    if (inside(t)) { if (lo === null) lo = t; hi = t; }
  }
  const out = [];
  for (let k = 0; k < levels; k++) {
    // denser near the ends, where the surface turns
    const s = (1 - Math.cos(Math.PI * (k + 0.5) / levels)) / 2;
    const t = lo + (hi - lo) * s;
    const c = inside(t);
    if (!c) continue;
    const poly = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, du = Math.sin(a), dv = Math.cos(a);
      let r0 = 0, r1 = 0.002;
      while (at(t, c[0] + du * r1, c[1] + dv * r1) < 0 && r1 < 1) { r0 = r1; r1 *= 1.25; }
      for (let it = 0; it < 30; it++) { const m = (r0 + r1) / 2; if (at(t, c[0] + du * m, c[1] + dv * m) < 0) r0 = m; else r1 = m; }
      const r = (r0 + r1) / 2;
      poly.push([c[0] + du * r, c[1] + dv * r]);
    }
    let per = 0;
    for (let i = 0; i < n; i++) per += Math.hypot(poly[i][0] - poly[(i + 1) % n][0], poly[i][1] - poly[(i + 1) % n][1]);
    if (per > 0.004) out.push([t, poly]);
  }
  return out;
}

// a loft in Sculta's frame. axis 'y': slices at game y = Sculta z, points
// (game x, game z) -> (x, -z). axis 'z': lofted along a local z (game z) with
// points (game x, game y), then turned up into place.
function loftOf(sl, axis) {
  const secs = sl.map(([t, poly]) => {
    let pts = axis === 'y' ? poly.map(([u, v]) => [u, -v]) : poly.map(([u, v]) => [u, v]);
    let area = 0;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }
    if (area < 0) pts = pts.reverse();
    return `(${f(t)}, [${pts.map((p) => `(${f(p[0])}, ${f(p[1])})`).join(', ')}])`;
  });
  return `loft([\n  ${secs.join(',\n  ')}])` + (axis === 'z' ? '\n  | rot(90, 0, 0)' : '');
}

function part(name, note, pieces) {
  const body = pieces.map(({ v, sd, sl, axis, box, n, levels, mat }) =>
    `${v} = ${loftOf(sl || slices(sd, axis, box, n, levels), axis)}\n  | mat("${mat}")`).join('\n');
  writeFileSync(new URL(name + '.sculta', OUT), `# Panther: ${note}\n# (written by art/sculta/cat-gen.mjs)\nunits("m")\n${body}\n`);
}
const FUR = 'fur::0f0f1a', INNER = 'inner::3c2440';

// ------------------------------------------------------------- the body
// (the body bone: the front legs hang from (+-0.058, -0.05, 0.2), the hind
// legs from (+-0.058, -0.02, -0.22), the neck from (0, 0.04, 0.24), the tail
// from (0, 0.06, -0.28))
part('torso', 'the body: a deep chest, a slim tucked waist, round haunches, shoulder blades', [{
  v: 'torso', axis: 'z', n: 30, levels: 40, mat: FUR, box: [[-0.12, 0.12], [-0.14, 0.14], [-0.34, 0.36]],
  sd: U(0.045,
    ell([0, -0.012, 0.165], [0.064, 0.084, 0.115]),               // the chest
    ell([0, 0.0, 0.04], [0.062, 0.07, 0.12]),                      // the ribs
    ell([0, -0.004, -0.07], [0.056, 0.058, 0.1]),                  // the waist, tucked up
    ell([0, 0.012, -0.12], [0.052, 0.052, 0.07]),                  // the belly's low fold
    mirror(ell([0.04, 0.012, -0.205], [0.054, 0.072, 0.088])),     // the haunches
    ell([0, 0.034, -0.235], [0.05, 0.05, 0.065]),                  // the rump
    mirror(ell([0.03, 0.038, 0.2], [0.04, 0.05, 0.065])),          // the shoulder blades
    ell([0, 0.045, 0.265], [0.048, 0.055, 0.05]),                  // the root of the neck
  ),
}]);

part('neck', 'the neck, thick with a soft ruff at the front (neck bone, up its y)', [{
  v: 'neck', axis: 'y', n: 26, levels: 18, mat: FUR, box: [[-0.1, 0.1], [-0.12, 0.2], [-0.1, 0.12]],
  sd: U(0.03,
    rcone([0, -0.06, -0.004], [0, 0.125, 0.004], 0.056, 0.044),
    ell([0, 0.0, 0.022], [0.05, 0.075, 0.05]),
  ),
}]);

// ------------------------------------------------------------- the head
// (the head bone, before its scale of 1.32: the eyes at (+-0.032, 0.025,
// 0.054), the nose at (0, -0.006, 0.077), the ears at (+-0.044, 0.06, -0.012))
part('head', 'the head: a round skull, broad cheeks, a short muzzle with whisker pads, a chin; the eyes set in', [{
  v: 'head', axis: 'y', n: 40, levels: 34, mat: FUR, box: [[-0.12, 0.12], [-0.08, 0.12], [-0.1, 0.12]],
  sd: cut(0.012,
    U(0.022,
      ell([0, 0.03, -0.008], [0.066, 0.058, 0.064]),               // the skull
      mirror(ell([0.036, -0.006, 0.014], [0.042, 0.035, 0.044])),  // the cheeks
      ell([0, 0.012, 0.045], [0.03, 0.026, 0.028]),                // the brow and the bridge of the nose
      mirror(ell([0.0145, -0.021, 0.058], [0.0185, 0.0155, 0.017])), // the whisker pads
      ell([0, -0.006, 0.066], [0.011, 0.012, 0.012]),              // the nose
      ell([0, -0.035, 0.045], [0.017, 0.012, 0.018]),              // the chin
    ),
    mirror(ell([0.034, 0.026, 0.068], [0.021, 0.017, 0.016])),     // the eyes' hollows
  ),
}]);

// an ear (ear group: base at y 0, up its y, its opening to the front): a
// thin cupped shell, tall and pointed, the tip leaning back; and the paler
// inside of it. Its slices are drawn here outright (a crescent: the front
// curve across, then the back curve back)
function earSlices(r, h, th, cup, y0, dz, levels, n) {
  const out = [];
  for (let k = 0; k < levels; k++) {
    const tt = 0.97 * k / (levels - 1), y = y0 + h * tt;
    const a = r * Math.pow(1 - tt, 1.0) * (1 + 0.12 * Math.sin(Math.PI * tt)) + 0.001;
    const lean = -0.07 * h * tt * tt + dz, w = th * (1 - 0.6 * tt) + 0.0012;
    const front = [], back = [];
    for (let i = 0; i <= n; i++) {
      const q = -1 + 2 * i / n, x = q * a, zf = lean + cup * a * (q * q - 0.4);
      front.push([x, zf]);
      back.push([x, zf - w * Math.sqrt(Math.max(0, 1 - q * q)) - 0.0008]);
    }
    out.push([y, [...front, ...back.slice(1, -1).reverse()]]);
  }
  return out;
}
part('ear', 'an ear: a thin cupped shell, pointed, the tip leaning back', [{
  v: 'ear', axis: 'y', mat: FUR, sl: earSlices(0.04, 0.1, 0.011, 0.3, -0.006, 0, 14, 14),
}]);
part('earin', 'the inside of an ear, a paler panel in its cup', [{
  v: 'earin', axis: 'y', mat: INNER, sl: earSlices(0.027, 0.074, 0.003, 0.3, 0.012, 0.004, 10, 10),
}]);

// ------------------------------------------------------------- the legs
// (the bones' lengths: src/animals.js buildPanther)
const FU = 0.14, FL = 0.14, HU = 0.165, HL = 0.175;
// (each bone hangs down its y: the upper leg from the body, the lower leg from
// the upper's end, the paw from the lower's end)
part('fupper', 'a front upper leg: the shoulder\'s muscle down to the elbow', [{
  v: 'fupper', axis: 'y', n: 18, levels: 16, mat: FUR, box: [[-0.08, 0.08], [-0.22, 0.08], [-0.08, 0.08]],
  sd: U(0.03,
    rcone([0, 0.02, 0], [0, -FU, -0.002], 0.04, 0.024),
    ell([0, -0.025, 0.004], [0.032, 0.06, 0.04]),
  ),
}]);
part('flower', 'a front lower leg: the forearm down to the wrist', [{
  v: 'flower', axis: 'y', n: 16, levels: 14, mat: FUR, box: [[-0.06, 0.06], [-0.2, 0.04], [-0.06, 0.06]],
  sd: U(0.02,
    rcone([0, 0.0, 0], [0, -FL, 0.003], 0.024, 0.018),
    ell([0, -0.045, 0.003], [0.023, 0.05, 0.025]),
  ),
}]);
part('hupper', 'a hind upper leg: the broad thigh', [{
  v: 'hupper', axis: 'y', n: 20, levels: 18, mat: FUR, box: [[-0.1, 0.1], [-0.25, 0.1], [-0.12, 0.12]],
  sd: U(0.035,
    rcone([0, 0.0, 0], [0, -HU, 0], 0.036, 0.024),
    ell([0, -0.035, 0.006], [0.031, 0.095, 0.066]),
  ),
}]);
part('hlower', 'a hind lower leg: the shin back to the heel, the long foot down from it', [{
  v: 'hlower', axis: 'y', n: 16, levels: 16, mat: FUR, box: [[-0.06, 0.06], [-0.24, 0.04], [-0.06, 0.06]],
  sd: U(0.016,
    rcone([0, 0.0, 0], [0, -HL * 0.58, -0.03], 0.024, 0.017),     // the shin, back to the heel
    rcone([0, -HL * 0.58, -0.03], [0, -HL, 0.002], 0.016, 0.018), // the long foot, down to the paw
    ell([0, -0.03, -0.005], [0.021, 0.048, 0.026]),
  ),
}]);
part('paw', 'a paw: a round foot, four toes at the front, a flat sole', [{
  v: 'paw', axis: 'y', n: 26, levels: 14, mat: FUR, box: [[-0.07, 0.07], [-0.045, 0.045], [-0.07, 0.09]],
  sd: (x, y, z) => pawSd(x / 1.2, (y + 0.0275) / 1.2 - 0.0275, z / 1.2) * 1.2,   // a fifth bigger, the sole where it was
}]);
function pawSd(x, y, z) {
  return Math.max(U(0.008,
    rcone([0, 0.01, 0], [0, -0.012, 0.008], 0.019, 0.023),
    ell([0, -0.014, 0.012], [0.029, 0.014, 0.033]),
    ...[-0.72, -0.25, 0.25, 0.72].map((tx) => ell([tx * 0.026, -0.016, 0.03 + (1 - Math.abs(tx)) * 0.012], [0.0115, 0.011, 0.013])),
  )(x, y, z), -0.0275 - y);
}

// ------------------------------------------------------------- the tail
// nine bones, each 0.062 down its y, thinning from 0.027 to 0.016; each a
// capsule as round at its ends as its thickness there, so the bends are smooth
for (let i = 0; i < 9; i++) {
  const k0 = 0.027 + (0.016 - 0.027) * (i / 9), k1 = 0.027 + (0.016 - 0.027) * ((i + 1) / 9);
  part('tail' + i, `the tail, piece ${i + 1} of 9`, [{
    v: 'tail', axis: 'y', n: 14, levels: 10, mat: FUR, box: [[-0.04, 0.04], [-0.1, 0.04], [-0.04, 0.04]],
    sd: i === 8 ? rcone([0, 0, 0], [0, -0.07, 0], k0, k1 * 0.7) : rcone([0, 0, 0], [0, -0.062, 0], k0, k1),
  }]);
}
console.log('written');
