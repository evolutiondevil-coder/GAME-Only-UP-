// „НЕБЕСЕН ПЪТ“ — къде отива всяко въже. Въжето е права линия, затова мястото,
// на което се закача, се избира така, че по пътя му да няма нищо: стъпало (и
// 2 м над него, където е героят), дъска на мост, балон, термик или скок от
// едно стъпало до следващото. Опорите, по ред: балон наблизо, площадка точно
// отгоре (въжетата се хващат за дъното ѝ), собственият балон малко по-встрани
// или по-високо, нов малък балон, а където отгоре е пълно (мрежите под
// падащите дъски) — отделен балон за всеки ъгъл.
// Прави се веднъж, след като трасето е готово: стъпалата и твърдите стълбчета
// по ръба им (skyPosts) не се местят, мени се само това, което е над тях.
import { envelopeOf } from './skyCourse.js';
import { hangPosts, postHeight, POST } from './skyPosts.js';

const HEAD = 2.0;          // толкова над стъпалото е свободно за героя (м)
const SKIN = 0.12;         // и толкова встрани от ръба му
const RING = 0.42;         // товарният пръстен на балона: въжетата се хващат по него
const DY = [3.6, 17];      // колко над стъпалото е балонът, за който се хваща (от, до)
const SLOPE = 1.15;        // най-много толкова встрани на метър нагоре
const G = 8;               // клетка на мрежата за търсене (м)

// ---------------------------------------------------------------- линиите
/**
 * Въжетата и рамките над една платформа, в местните ѝ оси: [ax,ay,az,bx,by,bz].
 * ropes: въжетата над твърдите стълбчета P (до височина y1); frame, thin:
 * разпънката и шнуровете ѝ; under: ушите по дъното на горната площадка.
 * Едно място за картината (skyParts) и за избора на опора по-долу.
 */
export function hangLines(c, top, A, h) {
  const P = hangPosts(c);
  if (!P) return null;
  const H = postHeight(c, A.y - top), y1 = top + H;
  const out = { P, H, y1, frame: [], ropes: [], thin: [], hub: null };
  if (h && h.to) {      // всяко въже към своята точка (дъното на площадка или отделен балон)
    const U = h.to.map((q) => q && toLocal3(c, q));
    P.forEach(([x, z], i) => { if (U[i]) out.ropes.push([x, y1, z, ...U[i]]); });
    if (h.under) out.under = U;
    return out;
  }
  if (h && h.single) {
    const hy = y1 + 0.9;
    const fr = P.map(([x, z]) => [Math.sign(x || 1) * 0.3, hy, Math.sign(z || 1) * 0.3]);
    P.forEach(([x, z], i) => out.ropes.push([x, y1, z, ...fr[i]]));
    fr.forEach((f, i) => { out.frame.push([...f, ...fr[(i + 1) % fr.length]]); out.thin.push([...f, 0, hy + 0.5, 0]); });
    out.ropes.push([0, hy + 0.5, 0, A.x, A.y, A.z]);
    out.hub = [0, hy, 0];
  } else {
    for (const [x, z] of P) out.ropes.push([x, y1, z, A.x + Math.sign(x || 1) * RING, A.y, A.z + Math.sign(z || 1) * RING]);
  }
  return out;
}
function toLocal3(c, [wx, wy, wz]) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), dx = wx - c.x, dz = wz - c.z;
  return [cs * dx - sn * dz, wy - c.y, sn * dx + cs * dz];
}
function world(c, s) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  return [c.x + cs * s[0] + sn * s[2], c.y + s[1], c.z - sn * s[0] + cs * s[2], c.x + cs * s[3] + sn * s[5], c.y + s[4], c.z - sn * s[3] + cs * s[5]];
}

// ---------------------------------------------------------------- пречките
// какво заема едно стъпало (с движението си и с мястото за героя над него)
function volumes(c) {
  const v = (x, y0, y1, z) => ({ id: c.id, group: c.group, cyl: c.shape === 'cyl', r: c.r, hx: c.type === 'bridge' ? c.hx + 0.1 : c.hx, hz: c.hz, cs: Math.cos(c.yaw), sn: Math.sin(c.yaw), x, z, y0: y0 - 0.05, y1: y1 + HEAD, br: c.br });
  if (c.kind === 'elevator') return [v(c.ax, Math.min(c.ay, c.by) - c.hy, Math.max(c.ay, c.by) + c.hy, c.az)];
  if (c.kind === 'mover') {
    const n = Math.max(4, Math.ceil(Math.hypot(c.bx - c.ax, c.bz - c.az) / 0.8)), out = [];
    for (let i = 0; i <= n; i++) { const t = i / n, y = c.ay + (c.by - c.ay) * t; out.push(v(c.ax + (c.bx - c.ax) * t, y - c.hy, y + c.hy, c.az + (c.bz - c.az) * t)); }
    return out;
  }
  if (c.kind === 'pendulum') {
    const out = [];
    for (let k = -3; k <= 3; k++) { const a = c.amp * k / 3, s = Math.sin(a) * c.len, up = c.len * (1 - Math.cos(a)); out.push(v(c.ox + c.wnx * s, c.y - c.hy + up, c.y + c.hy + up, c.oz + c.wnz * s)); }
    return out;
  }
  const w = c.kind === 'bob' ? c.bobY : 0, q = v(c.x, c.y - c.hy - w, c.y + c.hy + w, c.z);
  if (c.kind === 'bob' || c.kind === 'sway') { const m = c.bobA || c.swayA || 0; q.hx += m; q.hz += m; q.r += m; }
  return [q];
}
// отсечка срещу обем (кръг или завъртян правоъгълник между две височини)
function hits(s, o, m) {
  let t0 = 0, t1 = 1;
  const dy = s[4] - s[1];
  if (Math.abs(dy) < 1e-9) { if (s[1] < o.y0 || s[1] > o.y1) return false; }
  else { const a = (o.y0 - s[1]) / dy, b = (o.y1 - s[1]) / dy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 > t1) return false; }
  const px = s[0] - o.x, pz = s[2] - o.z, dx = s[3] - s[0], dz = s[5] - s[2];
  if (o.cyl) {
    const R = o.r + m, A = dx * dx + dz * dz;
    const t = A < 1e-12 ? t0 : Math.max(t0, Math.min(t1, -(px * dx + pz * dz) / A));
    return (px + dx * t) ** 2 + (pz + dz * t) ** 2 < R * R;
  }
  for (const [p, d, e] of [[o.cs * px - o.sn * pz, o.cs * dx - o.sn * dz, o.hx + m], [o.sn * px + o.cs * pz, o.sn * dx + o.cs * dz, o.hz + m]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(p) > e) return false; continue; }
    const a = (-e - p) / d, b = (e - p) / d;
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
    if (t0 > t1) return false;
  }
  return true;
}
// най-близкото разстояние от точка до отсечка
function pointSeg(x, y, z, s) {
  const dx = s[3] - s[0], dy = s[4] - s[1], dz = s[5] - s[2], L = dx * dx + dy * dy + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy + (z - s[2]) * dz) / L));
  return Math.hypot(s[0] + dx * t - x, s[1] + dy * t - y, s[2] + dz * t - z);
}
// от точка до обема на стъпало
function pointVol(x, y, z, o) {
  const dx = x - o.x, dz = z - o.z, ey = Math.max(0, o.y0 - y, y - o.y1);
  const e = o.cyl ? Math.max(0, Math.hypot(dx, dz) - o.r)
    : Math.hypot(Math.max(0, Math.abs(o.cs * dx - o.sn * dz) - o.hx), Math.max(0, Math.abs(o.sn * dx + o.cs * dz) - o.hz));
  return Math.hypot(e, ey);
}

// мрежа от клетки по трите оси (трасето е спирала, висока над километър)
class Cells {
  constructor() { this.m = new Map(); this.n = 0; }
  each(x0, y0, z0, x1, y1, z1, f) {
    for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(y0 / G); j <= Math.floor(y1 / G); j++) for (let k = Math.floor(z0 / G); k <= Math.floor(z1 / G); k++) f(((i + 64) * 512 + (j + 32)) * 128 + (k + 64));
  }
  add(o, x0, y0, z0, x1, y1, z1) { this.each(x0, y0, z0, x1, y1, z1, (q) => { const l = this.m.get(q); if (l) l.push(o); else this.m.set(q, [o]); }); }
  // първото, за което f е вярно, в кутията
  find(x0, y0, z0, x1, y1, z1, f) {
    const seen = ++this.n;
    for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(y0 / G); j <= Math.floor(y1 / G); j++) for (let k = Math.floor(z0 / G); k <= Math.floor(z1 / G); k++) {
      const l = this.m.get(((i + 64) * 512 + (j + 32)) * 128 + (k + 64));
      if (l) for (const o of l) { if (o.seen === seen) continue; o.seen = seen; if (f(o)) return o; }
    }
    return null;
  }
  // по протежение на отсечка (на парчета колкото клетка)
  along(s, m, f) {
    const n = Math.max(1, Math.ceil(Math.hypot(s[3] - s[0], s[4] - s[1], s[5] - s[2]) / G));
    for (let i = 0; i < n; i++) {
      const p = (k, t) => s[k] + (s[k + 3] - s[k]) * t, a = i / n, b = (i + 1) / n;
      const q = this.find(Math.min(p(0, a), p(0, b)) - m, Math.min(p(1, a), p(1, b)) - m, Math.min(p(2, a), p(2, b)) - m, Math.max(p(0, a), p(0, b)) + m, Math.max(p(1, a), p(1, b)) + m, Math.max(p(2, a), p(2, b)) + m, f);
      if (q) return q;
    }
    return null;
  }
}

// ---------------------------------------------------------------- изборът
export function routeRopes(level) {
  const C = level.colliders, B = level.balloons;
  const vol = new Cells(), air = new Cells(), rope = new Cells(), hop = new Cells();
  for (const c of C) {
    if (!c.solid || c.noStand || c.kind === 'furn' || c.kind === 'lift' || c.type === 'thermal') continue;
    for (const o of volumes(c)) vol.add(o, o.x - o.br - 0.3, o.y0, o.z - o.br - 0.3, o.x + o.br + 0.3, o.y1, o.z + o.br + 0.3);
  }
  // колоната на термика: там героят се издига
  for (const f of level.fields) vol.add({ id: -1, cyl: true, r: f.fr + 0.3, x: f.x, z: f.z, y0: f.fy0, y1: f.fy1 + 2 }, f.x - f.fr, f.fy0, f.z - f.fr, f.x + f.fr, f.fy1 + 2, f.z + f.fr);
  // скоковете по пътя: ивица от едно стъпало до следващото, висока колкото героя със скока
  const leg = (a, b) => {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), ya = a.y + a.hy, yb = b.y + b.hy;
    if (d < 0.5 || d > 11 || Math.abs(ya - yb) > 3) return;
    const o = { a: a.id, b: b.id, cyl: false, hx: 0.4, hz: d / 2, cs: dz / d, sn: dx / d, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, y0: Math.min(ya, yb) + 0.1, y1: Math.max(ya, yb) + 2.6 };
    hop.add(o, o.x - d / 2 - 0.5, o.y0, o.z - d / 2 - 0.5, o.x + d / 2 + 0.5, o.y1, o.z + d / 2 + 0.5);
  };
  for (const way of [level.path, ...level.alts]) for (let i = 0; i + 1 < way.length; i++) {
    const a = way[i], b = way[i + 1];
    leg(C[a.exit !== undefined ? a.exit : a.ids[a.ids.length - 1]], C[b.entry !== undefined ? b.entry : b.ids[0]]);
  }
  const addAir = (e, b, on) => { const o = { x: e.x, y: e.y, z: e.z, r: e.r, b, on, gone: false }; air.add(o, e.x - e.r, e.y - e.r, e.z - e.r, e.x + e.r, e.y + e.r, e.z + e.r); return o; };
  const envs = new Map();
  for (const b of B) envs.set(b, addAir(envelopeOf(b), b, null));
  for (const o of level.obstacles) if (!(o.r > 4 && o.on && o.on.length === 1)) addAir(o, null, o.on || null);   // (без въздушната колона с въжетата на пристана)
  const addRope = (s, own) => rope.add({ s, own }, Math.min(s[0], s[3]), Math.min(s[1], s[4]), Math.min(s[2], s[5]), Math.max(s[0], s[3]), Math.max(s[1], s[4]), Math.max(s[2], s[5]));

  // пречи ли нещо на отсечката? c: чия е; b: балонът, към който отива (0 — чисто, 1 — пресича скок, 2 — не става)
  const block = (s, c, b) => {
    const id = c ? c.id : -2, gr = c && c.group;
    if (vol.along(s, SKIN, (o) => o.id !== id && !(gr && o.group === gr) && hits(s, o, SKIN))) return 2;
    if (air.along(s, 0.1, (o) => !o.gone && o.b !== b && !(o.on && o.on.includes(id)) && pointSeg(o.x, o.y, o.z, s) < o.r + 0.1)) return 2;
    return hop.along(s, 0.05, (o) => o.a !== id && o.b !== id && hits(s, o, 0.05)) ? 1 : 0;
  };
  const linesOf = (c, h) => {
    const [x, y, z] = toLocal3(c, [h.x, h.y, h.z]);
    const L = hangLines(c, c.hy, { x, y, z }, h);
    return L ? L.ropes.map((s) => world(c, s)) : [];
  };
  const judge = (segs, c, b, limit) => {
    let n = 0;
    for (const s of segs) { const k = block(s, c, b); if (k === 2) return Infinity; n += k * 2.5; if (n >= limit) return Infinity; }
    return n;
  };
  // има ли място за балон (без чуждо стъпало, балон, въже и скок в него)
  const fitsAir = (b, own) => {
    const e = envelopeOf(b), R = e.r + 0.45;
    if (vol.find(e.x - R, e.y - R, e.z - R, e.x + R, e.y + R, e.z + R, (o) => pointVol(e.x, e.y, e.z, o) < R)) return false;
    if (air.find(e.x - R, e.y - R, e.z - R, e.x + R, e.y + R, e.z + R, (o) => !o.gone && o.b !== b && o.b !== own && Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z) < o.r + R)) return false;
    if (rope.find(e.x - R, e.y - R, e.z - R, e.x + R, e.y + R, e.z + R, (o) => o.own !== own && pointSeg(e.x, e.y, e.z, o.s) < e.r + 0.15)) return false;
    return !hop.find(e.x - R, e.y - R, e.z - R, e.x + R, e.y + R, e.z + R, (o) => pointVol(e.x, e.y, e.z, o) < R);
  };
  // местата за собствен балон: точно отгоре, после все по-встрани и по-високо
  const around = (dys, ds, slope) => {
    const out = [], y0 = dys[0];
    for (const dy of dys) for (const d of ds) for (let k = 0; k < (d ? 8 : 1); k++) {
      if (d <= dy * slope) out.push([Math.cos(k * Math.PI / 4) * d, dy, Math.sin(k * Math.PI / 4) * d, Math.abs(dy - y0) * 0.35 + d * 0.6]);
    }
    return out.sort((p, q) => p[3] - q[3]);
  };
  const OVER = around([6.5, 5.2, 8, 9.6, 11.4, 13.4, 15.5], [0, 1.6, 3.2, 4.8], 0.62);
  const ENDS = around([4, 2.6, 5.5, 7, 9, 11], [0, 1.4, 2.8, 4.2, 5.6], 1.1);
  const CORNER = around([2.4, 3.4, 4.6, 6, 8, 10], [0, 1.2, 2.4, 3.6, 5, 6.5], 1.3);

  // балоните по клетки (само неподвижните: за тях се хващат и други)
  const load = new Map();       // балон → колко платформи държи
  const near = new Cells();
  const addNear = (b) => { b.nx = { b }; near.add(b.nx, b.x, b.y, b.z, b.x, b.y, b.z); };
  for (const b of B) if (b.follow < 0 && !b.finale) addNear(b);

  /** опора за точките pts (въжетата ги дава lines(цел)); size: колко голям е новият балон */
  const support = ({ c, x, y, z, lines, cost0 = 0, size, dys = DY, own = null, reach = 9, spots = OVER, roof = true }) => {
    let best = null, bs = Infinity;
    const take = (cost, h, b, make) => { if (cost < bs) { bs = cost; best = { h, b, make }; } };
    // 1. балон наблизо
    const list = [];
    near.find(x - reach, y + dys[0], z - reach, x + reach, y + dys[1], z + reach, ({ b }) => {
      const dh = Math.hypot(b.x - x, b.z - z), dy = b.y - y;
      if (dy >= dys[0] && dy <= dys[1] && dh <= reach && dh <= dy * SLOPE + 0.8 && !(b.pilot && (load.get(b) || 0) >= 2)) list.push([dh + dy * 0.35, b]);
      return false;
    });
    list.sort((p, q) => p[0] - q[0]);
    for (const [cost, b] of list) {
      if (cost >= bs) break;
      const h = { x: b.x, y: b.y, z: b.z };
      take(cost + judge(lines(h), c, b, bs - cost), h, b);
    }
    // 2. дъното на площадка точно отгоре
    if (c && roof) {
      const P = hangPosts(c), top = c.y + c.hy;
      vol.find(x - 2, y + POST.H, z - 2, x + 2, y + 14, z + 2, (o) => {
        const u = C[o.id];
        if (!u || o.id === c.id || !u.cp && u.cp !== 0 && u.kind !== 'static' || u.dynamic || u.shape !== 'cyl' || u.r < 2.4 || u.type === 'summit' || u.type === 'valve') return false;
        const uy = u.y - u.hy;
        if (uy < top + POST.H + 0.4 || uy > top + 13) return false;
        let worst = 0;
        const to = P.map(([px, pz]) => {
          const w = world(c, [px, 0, pz, 0, 0, 0]), dx = w[0] - u.x, dz = w[2] - u.z, d = Math.hypot(dx, dz), k = Math.min(1, (u.r - 0.35) / (d || 1));
          worst = Math.max(worst, d * (1 - k));
          return [u.x + dx * k, uy, u.z + dz * k];
        });
        if (worst > (uy - top - POST.H) * 0.7) return false;
        const h = { x: u.x, y: uy, z: u.z, to, under: true }, cost = 2.5 + (uy - top) * 0.3 + worst;
        if (cost < bs) take(cost + judgeUnder(lines(h), c, u, bs - cost), h, null);
        return false;
      });
    }
    // 3. собствен балон (преместен) или нов малък
    for (const [dx, dy, dz, k] of spots) {
      const cost = 6 + cost0 + k;
      if (cost >= bs) break;
      for (const s of size) {
        const b = own ? { ...own, x: x + dx, y: y + dy, z: z + dz } : { type: 'gas', x: x + dx, y: y + dy, z: z + dz, s, pal: 0, follow: -1, pilot: true, phase: (x * 1.3 + z * 0.7) % 6.28 };
        if (!fitsAir(b, own)) continue;
        const h = { x: b.x, y: b.y, z: b.z };
        const j = judge(lines(h), c, own || b, bs - cost);
        if (j < Infinity) take(cost + j, h, b, true);
        break;
      }
    }
    return best;
  };
  const judgeUnder = (segs, c, u, limit) => {
    let n = 0;
    for (const s of segs) {
      const id = c.id;
      const e = s.slice(); e[4] -= 0.02;
      if (vol.along(e, SKIN, (o) => o.id !== id && o.id !== u.id && hits(e, o, SKIN))) return Infinity;
      if (air.along(e, 0.1, (o) => !o.gone && pointSeg(o.x, o.y, o.z, e) < o.r + 0.1)) return Infinity;
      if (hop.along(e, 0.05, (o) => o.a !== id && o.b !== id && hits(e, o, 0.05))) n += 2.5;
      if (n >= limit) return Infinity;
    }
    return n;
  };
  const settle = (r) => {
    if (r.make) { B.push(r.b); envs.set(r.b, addAir(envelopeOf(r.b), r.b, null)); if (r.b.follow < 0) addNear(r.b); }
    if (r.b) load.set(r.b, (load.get(r.b) || 0) + 1);
  };

  // --- чии въжета вече са чисти: остават, където са
  const byPos = new Map();
  for (const b of B) byPos.set(b.x.toFixed(3) + ',' + b.y.toFixed(3) + ',' + b.z.toFixed(3), b);
  const todo = [];
  for (const c of C) {
    const h = c.hang;
    if (!h || h.trolley || !hangPosts(c)) continue;
    if (h.auto) { todo.push([c, null]); continue; }
    const b = byPos.get(h.x.toFixed(3) + ',' + h.y.toFixed(3) + ',' + h.z.toFixed(3)) || null;
    const segs = linesOf(c, h);
    if (h.airship || judge(segs, c, b, Infinity) < 2.5) { for (const s of segs) addRope(s, b); if (b) load.set(b, (load.get(b) || 0) + 1); } else todo.push([c, b]);
  }
  // --- линиите: краищата на релсите, макарите и люлките
  const ends = [];
  for (const L of level.lines) {
    if (L.type === 'pulley') { L.up = []; ends.push([L, 0, L.ax, L.y, L.az, 0.2], [L, 1, L.bx, L.y, L.bz, 0.2]); }
    else if (L.type === 'hoist') { L.up = []; ends.push([L, 0, L.x, L.y1 + 0.75, L.z, 2.5]); }
    else if (L.type === 'rail') { L.up = []; ends.push([L, 0, L.ax, L.ay + 0.2, L.az, 2.5], [L, 1, L.bx, L.by + 0.2, L.bz, 2.5]); }
    else if (L.type === 'swingbar') {
      L.up = [];
      [L.a, L.b].forEach((b) => {
        if (!b) return;
        const s = [L.x, L.y + 0.05, L.z, b.x, b.y, b.z];
        if (block(s, null, b) < 2) { L.up.push([b.x, b.y, b.z]); addRope(s, b); }
      });
      if (!L.up.length) ends.push([L, 0, L.x, L.y + 0.05, L.z, 2.5]);
    }
  }
  // --- останалите: първо тези с най-малко избор (стъпалата), после линиите
  let lost = 0;
  for (const [c, b0] of todo) {
    const h0 = c.hang, top = c.y + c.hy, big = c.shape === 'cyl' && c.r > 2.2;
    const flags = big ? {} : h0.auto ? { single: !h0.two, two: !!h0.two } : { single: !!h0.single, two: !!h0.two };
    // собственият му балон, ако държи само него, се мести; иначе — чужд или нов
    const own = b0 && !h0.single && (b0.follow === c.id || C.filter((q) => q.hang && q.hang.x === b0.x && q.hang.y === b0.y && q.hang.z === b0.z).length === 1) ? b0 : null;
    if (own) envs.get(own).gone = true;
    const lines = (h) => linesOf(c, { ...flags, ...h });
    let r = support({ c, x: c.x, y: top, z: c.z, lines, size: big ? [0.8, 0.62, 0.45] : [0.3], own, cost0: own ? -6 : 0 });
    if (!r && !flags.single) { flags.single = true; flags.two = false; r = support({ c, x: c.x, y: top, z: c.z, lines, size: big ? [0.62, 0.45, 0.3] : [0.3], own }); }
    if (!r) {
      // отгоре е пълно: всеки ъгъл — на свой балон
      if (own) envs.get(own).gone = false;
      const L = hangLines(c, c.hy, { x: 0, y: 99, z: 0 }, null), to = [], ropes = [];
      for (const s0 of L.ropes) {
        const [x, y, z] = world(c, s0), one = (h) => [[x, y, z, h.x, h.y, h.z]];
        const q = support({ c, x, y, z, lines: one, size: [0.34, 0.26, 0.2], dys: [1.2, 14], reach: 8, spots: CORNER, roof: false });
        if (!q) { lost++; to.push(null); continue; }
        settle(q);
        to.push([q.h.x, q.h.y, q.h.z]);
        for (const s of one(q.h)) { addRope(s, q.b); ropes.push(s); }
      }
      if (ropes.length) { const f = to.find((q) => q); c.hang = { x: f[0], y: f[1], z: f[2], to }; } else if (h0.auto) c.hang = null;
      continue;
    }
    if (own) {
      if (!r.make) envs.get(own).gone = false;
      else {                                      // същият балон на ново място
        Object.assign(own, { x: r.b.x, y: r.b.y, z: r.b.z });
        if (own.follow >= 0) { own.dx = own.x - c.x; own.dy = own.y - c.y; own.dz = own.z - c.z; }
        envs.set(own, addAir(envelopeOf(own), own, null));
        r = { h: r.h, b: own };
      }
    }
    c.hang = { ...flags, ...r.h };
    settle(r);
    for (const s of linesOf(c, c.hang)) addRope(s, r.b);
  }
  for (const [L, i, x, y, z, dy0] of ends) {
    const r = support({ c: null, x, y, z, lines: (h) => [[x, y, z, h.x, h.y, h.z]], size: [0.5, 0.38, 0.3], dys: [dy0, 14], reach: 8, spots: ENDS });
    if (!r) { lost++; continue; }
    settle(r);
    L.up[i] = [r.h.x, r.h.y, r.h.z];
    addRope([x, y, z, r.h.x, r.h.y, r.h.z], r.b);
  }
  for (const b of B) delete b.nx;
  return { moved: todo.length, lost };
}
