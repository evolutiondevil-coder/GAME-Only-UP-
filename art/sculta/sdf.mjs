// The sculpting shared by the animal generators (cat-gen.mjs, dog-gen.mjs):
// each part is a smooth union of simple shapes (ellipsoids, round cones:
// signed distance functions blended with a smooth minimum), cut into slices
// across its long axis; Sculta lofts the slices into one closed mesh.
//
// Frames: the game's (x right, y up, z forward). Sculta is Z-up with the
// front at -y: game (x, y, z) is Sculta (x, -z, y).
import { writeFileSync, mkdirSync } from 'node:fs';

export const f = (v) => +v.toFixed(4);

// ------------------------------------------------------------- shapes (SDF)
export const ell = (c, r) => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
  const k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]);
  return k1 > 0 ? k0 * (k0 - 1) / k1 : -Math.min(...r);
};
// a cone with round ends: from a (radius ra) to b (radius rb)
export const rcone = (a, b, ra, rb) => (x, y, z) => {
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
// a box of half sizes h with its edges rounded by r
export const rbox = (c, h, r) => (x, y, z) => {
  const qx = Math.abs(x - c[0]) - h[0] + r, qy = Math.abs(y - c[1]) - h[1] + r, qz = Math.abs(z - c[2]) - h[2] + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const U = (k, ...s) => (x, y, z) => s.reduce((d, g) => smin(d, g(x, y, z), k), Infinity);
export const cut = (k, a, b) => (x, y, z) => -smin(-a(x, y, z), b(x, y, z), k);   // a without b
export const mirror = (g) => (x, y, z) => g(Math.abs(x), y, z);                     // the same both sides

// ------------------------------------------------------------- slicing
// sd: (x, y, z) in the game's frame; axis: 'y' (slices across y) or 'z';
// box: [[x0, x1], [y0, y1], [z0, z1]] round the part; n: points round each slice.
// opt.front (0..0.9): more points towards the front (+v); opt.dense(t): how
// closely to stack the slices at t (1 = evenly; default: denser at the ends)
export function slices(sd, axis, box, n, levels, opt = {}) {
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
  // where the slices go: denser near the ends, where the surface turns (or by opt.dense)
  const ts = [];
  if (opt.dense) {
    const N = 2000, cum = [0];
    // (and closer at the ends too, where the surface turns)
    const end = (s) => 1 + 2.5 * (Math.exp(-((s / 0.05) ** 2)) + Math.exp(-(((1 - s) / 0.05) ** 2)));
    for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + opt.dense(lo + (hi - lo) * (i - 0.5) / N) * end((i - 0.5) / N));
    for (let k = 0, i = 0; k < levels; k++) {
      const want = cum[N] * (k + 0.5) / levels;
      while (cum[i + 1] < want) i++;
      ts.push(lo + (hi - lo) * (i + (want - cum[i]) / (cum[i + 1] - cum[i])) / N);
    }
  } else for (let k = 0; k < levels; k++) ts.push(lo + (hi - lo) * (1 - Math.cos(Math.PI * (k + 0.5) / levels)) / 2);
  const fr = opt.front || 0;
  for (const t of ts) {
    const c = inside(t);
    if (!c) continue;
    const poly = [];
    for (let i = 0; i < n; i++) {
      const q = (i / n) * Math.PI * 2, a = q - fr * Math.sin(q), du = Math.sin(a), dv = Math.cos(a);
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
export function loftOf(sl, axis) {
  const secs = sl.map(([t, poly]) => {
    let pts = axis === 'y' ? poly.map(([u, v]) => [u, -v]) : poly.map(([u, v]) => [u, v]);
    let area = 0;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }
    if (area < 0) pts = pts.reverse();
    return `(${f(t)}, [${pts.map((p) => `(${f(p[0])}, ${f(p[1])})`).join(', ')}])`;
  });
  return `loft([\n  ${secs.join(',\n  ')}])` + (axis === 'z' ? '\n  | rot(90, 0, 0)' : '');
}

// a part writer: part(name, note, pieces) writes <dir>/<name>.sculta, one
// loft per piece ({ v, mat, axis, and sl: slices made outright, or sd, box, n, levels })
export function partWriter(dir, who, gen) {
  mkdirSync(dir, { recursive: true });
  return (name, note, pieces) => {
    const body = pieces.map(({ v, sd, sl, axis, box, n, levels, mat, opt }) =>
      `${v} = ${loftOf(sl || slices(sd, axis, box, n, levels, opt), axis)}\n  | mat("${mat}")`).join('\n');
    writeFileSync(new URL(name + '.sculta', dir), `# ${who}: ${note}\n# (written by art/sculta/${gen})\nunits("m")\n${body}\n`);
  };
}

// an ear (ear group: base at y 0, up its y, its opening to the front): a
// thin cupped shell, tall and pointed, the tip leaning back; and the paler
// inside of it. Its slices are drawn here outright (a crescent: the front
// curve across, then the back curve back)
export function earSlices(r, h, th, cup, y0, dz, levels, n, shape = {}) {
  const { pow = 1, bulge = 0.12, lean: L = 0.07 } = shape;
  const out = [];
  for (let k = 0; k < levels; k++) {
    const tt = 0.97 * k / (levels - 1), y = y0 + h * tt;
    const a = r * Math.pow(1 - tt, pow) * (1 + bulge * Math.sin(Math.PI * tt)) + 0.001;
    const lean = -L * h * tt * tt + dz, w = th * (1 - 0.6 * tt) + 0.0012;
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
