// „НЕБЕСЕН ПЪТ“ — къде слизат въжетата на всяка висяща платформа. Едно място
// за картината (skyParts) и за физиката (skyLevel): въжетата слизат отвесно
// до ъглите ѝ, ОТВЪН ръба, и са твърди — героят не минава през тях, а
// когато стои на платформата, те не са в тялото му. Чак над главата
// (POST.H) се събират към балона.
import { attach } from '../level.js';

export const POST = Object.freeze({
  OUT: 0.1,      // колко отвън ръба е стълбчето (по всяка ос на правоъгълника)
  R: 0.07,       // дебелината му за физиката (въжето се вижда по-тънко)
  H: 3.0,        // докъде е отвесно (над скока на главата)
  LOW: 0.35,     // колко под горната повърхност слиза
});

// платформи, окачени с hangRopes
const ROPED = new Set(['deck', 'dock', 'grate', 'frost', 'alu', 'basket', 'crate', 'drop', 'plank', 'net',
  'girder', 'wing', 'tailplane', 'fuselage', 'gondola', 'panel', 'step', 'perch', 'payload']);

// виси ли платформата на въжета по ръба си
function roped(c) {
  const h = c.hang;
  if (!h || h.mast || h.struts || h.cable || h.pivot || h.rail) return false;
  return ROPED.has(c.type) || !!h.trolley;
}
// четири точки по ръба (отвън), на ъгли a0 + k·90° от средата
function ring(c, a0) {
  const out = [];
  for (let k = 0; k < 4; k++) {
    const a = a0 + k * Math.PI / 2, cx = Math.cos(a), cz = Math.sin(a);
    if (c.shape === 'cyl') { const R = c.r + POST.OUT; out.push([cx * R, cz * R]); continue; }
    // лъчът от средата до правоъгълника, разширен с OUT
    const X = c.hx + POST.OUT, Z = c.hz + POST.OUT;
    const t = Math.min(Math.abs(cx) > 1e-9 ? X / Math.abs(cx) : Infinity, Math.abs(cz) > 1e-9 ? Z / Math.abs(cz) : Infinity);
    out.push([cx * t, cz * t]);
  }
  return out;
}
// местни точки [x, z] на стълбчетата (null — платформата не виси на въжета по ръба);
// мястото им е избрано при строежа на трасето (c.posts), встрани от скоковете
export function hangPosts(c) {
  if (!roped(c)) return null;
  if (c.posts) return c.posts;
  return ring(c, c.shape === 'cyl' ? Math.PI / 4 : Math.atan2(c.hz, c.hx));
}

// къде да са стълбчетата: по ъглите, освен ако там минава скок към съседна
// платформа — тогава завъртени по ръба, колкото по-далеч от пътя на скока
const CLEAR = 0.32 + POST.R + 0.25;   // герой + стълбче + малко място
function choosePosts(c, others) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
  // посоките към съседите, в местните оси
  const dirs = [];
  for (const o of others) {
    if (o === c) continue;
    const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz);
    if (d < 1e-3 || d > 11 || Math.abs((o.y + o.hy) - (c.y + c.hy)) > 3.2) continue;
    const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
    dirs.push([lx / d, lz / d, d]);
  }
  const base = c.shape === 'cyl' ? Math.PI / 4 : Math.atan2(c.hz, c.hx);
  if (!dirs.length) return ring(c, base);
  let best = null, bestS = -Infinity;
  for (let i = 0; i < 18; i++) {
    // от ъглите нататък на стъпки по 5° (в двете посоки)
    const a0 = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 36);
    const P = ring(c, a0);
    let m = Infinity;
    for (const [x, z] of P) for (const [ux, uz] of dirs) {
      if (x * ux + z * uz <= 0) continue;            // стълбчето е от другата страна
      m = Math.min(m, Math.abs(x * uz - z * ux));    // колко е встрани от линията на скока
    }
    const sc = Math.min(m, 2) - i * 0.004;           // (при равни — по-близо до ъглите)
    if (sc > bestS) { bestS = sc; best = P; }
    if (m >= CLEAR + 0.6 && i === 0) break;
  }
  if (bestS >= CLEAR) return best;
  // малка площадка със съседи от всички страни: никое завъртане не стига —
  // остават само стълбчетата встрани от скоковете (поне две, най-свободните)
  const free = ([x, z]) => {
    let m = Infinity;
    for (const [ux, uz, d] of dirs) if (d <= 8 && x * ux + z * uz > 0) m = Math.min(m, Math.abs(x * uz - z * ux));
    return m;
  };
  const kept = best.filter((q) => free(q) >= CLEAR);
  if (kept.length >= 2) return kept;
  // по-малко от две: двете срещуположни с по-голям общ просвет
  const a = Math.min(free(best[0]), free(best[2])), b = Math.min(free(best[1]), free(best[3]));
  return a >= b ? [best[0], best[2]] : [best[1], best[3]];
}

// докъде са отвесни (aboveTop: височината на окачването над горната повърхност;
// ниско окачване — горелката на кошницата — ги спира под себе си)
export function postHeight(c, aboveTop) {
  if (c.hang && c.hang.single) return POST.H;
  return aboveTop === undefined || isNaN(aboveTop) ? POST.H : Math.max(1.9, Math.min(POST.H, aboveTop - 0.35));
}


// въжетата на люлката и на товара на крана: отпред и отзад (по пътя), отвън ръба;
// люлеенето е настрани (по местната x), затова те никога не влизат над дъската
export function swingRopes(c) {
  const X = c.hx - 0.05, Z = c.hz + 0.08;
  return [[-X, -Z], [X, -Z], [X, Z], [-X, Z]];
}


// физиката: твърдите стълбчета, парапети и въжета на всички платформи
export function attachSkyPosts(level) {
  const R = POST.R, post = (x, z, y1, r = R) => ({ x, z, r, y0: -POST.LOW, y1 });
  // съседите (по клетки от 12 м): платформите, на които се стъпва
  const G = 12, grid = new Map();
  const key = (i, k) => i * 100003 + k;
  for (const c of level.colliders) {
    if (!c.solid || c.noStand || c.type === 'thermal') continue;
    const k = key(Math.floor(c.x / G), Math.floor(c.z / G));
    (grid.get(k) || grid.set(k, []).get(k)).push(c);
  }
  const near = (c) => {
    const out = [], i0 = Math.floor(c.x / G), k0 = Math.floor(c.z / G);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let k = k0 - 1; k <= k0 + 1; k++) for (const o of grid.get(key(i, k)) || []) out.push(o);
    return out;
  };
  for (const c of level.colliders) if (roped(c)) c.posts = choosePosts(c, near(c));
  for (const c of level.colliders) {
    const h = c.hang;
    if (c.type === 'liftcage') {
      const X = c.hx + 0.06, Z = c.hz + 0.06;
      attach(c, [post(-X, -Z, 2.3), post(X, -Z, 2.3), post(X, Z, 2.3), post(-X, Z, 2.3),
        { x: -X, z: 0, hx: 0.05, hz: c.hz, y0: -0.2, y1: 1.05 }, { x: X, z: 0, hx: 0.05, hz: c.hz, y0: -0.2, y1: 1.05 }]);
      continue;
    }
    if (c.type === 'railcar') {
      const X = c.hx + 0.06, H = h && h.h ? h.h : 3.6;
      attach(c, [{ x: -X, z: 0, hx: 0.05, hz: c.hz - 0.1, y0: -0.2, y1: 1.0 }, { x: X, z: 0, hx: 0.05, hz: c.hz - 0.1, y0: -0.2, y1: 1.0 },
        post(-X, 0, H - 0.6), post(X, 0, H - 0.6)]);
      continue;
    }
    if (!h) continue;
    if (h.pivot) { attach(c, swingRopes(c).map(([x, z]) => post(x, z, 2.2, 0.06))); continue; }
    const P = hangPosts(c);
    if (!P) continue;
    const above = h.trolley ? h.y - (c.y + c.hy) - 0.35 : h.y !== undefined ? h.y - (c.y + c.hy) : undefined;
    const H = postHeight(c, above);
    attach(c, P.map(([x, z]) => post(x, z, H)));
  }
}

// парапетите на въжените мостове и стълбовете в краищата им: неподвижни и
// твърди (дъските под тях се люлеят малко, а парапетът остава — като истински)
export const BRIDGE_RAIL = Object.freeze({ OFF: 0.88, H: 0.95 });
export function bridgeRailPoints(level, b) {
  const C = level.colliders;
  const planks = b.planks.map((id) => C[id]);
  const first = planks[0], last = planks[planks.length - 1];
  const ux = Math.cos(b.dir * Math.PI / 180), uz = Math.sin(b.dir * Math.PI / 180), nx = -uz, nz = ux;
  const from = C[b.from], to = C[b.to];
  const y0 = from.y + from.hy, y1 = to.y + to.hy;
  const sx = first.x - ux * 0.55, sz = first.z - uz * 0.55, ex = last.x + ux * 0.55, ez = last.z + uz * 0.55;
  const sides = [];
  for (const s of [-1, 1]) {
    const off = BRIDGE_RAIL.OFF * s;
    const pts = [[sx + nx * off, y0, sz + nz * off]];
    for (const p of planks) pts.push([p.ax + nx * off, p.ay + p.hy, p.az + nz * off]);
    pts.push([ex + nx * off, y1, ez + nz * off]);
    sides.push(pts);
  }
  return { sides, y0, y1 };
}
export function bridgeRails(level, make) {
  const out = [];
  for (const b of level.bridges) {
    const { sides, y0, y1 } = bridgeRailPoints(level, b);
    for (const pts of sides) {
      const n = pts.length;
      for (let i = 0; i + 1 < n; i++) {
        const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 1e-3) continue;
        const sag = (k) => BRIDGE_RAIL.H - 0.12 * Math.sin(Math.PI * k / (n - 1));
        const lo = Math.min(ay, by) - 0.3, hi = Math.max(ay + sag(i), by + sag(i + 1)) + 0.04;
        out.push(make({ x: (ax + bx) / 2, z: (az + bz) / 2, y: (lo + hi) / 2, hy: (hi - lo) / 2, hx: 0.05, hz: len / 2,
          yaw: Math.atan2(bx - ax, bz - az), type: 'rail' }));
      }
      for (const [p, yb] of [[pts[0], y0], [pts[n - 1], y1]]) {
        out.push(make({ shape: 'cyl', r: 0.09, x: p[0], z: p[2], y: yb + 0.4, hy: 0.75, type: 'railpost' }));
      }
    }
  }
  return out;
}

// противотежестта на асансьора: виси отстрани на кабината (отвън, вдясно от
// пътя) и се движи обратно на нея — въжето ѝ вече не минава през кабината
export const CW = Object.freeze({ SIDE: 0.95, HX: 0.3, HY: 0.55 });
export function counterweights(level, make) {
  const out = [];
  for (const L of level.lines) {
    if (L.type !== 'hoist') continue;
    const cage = level.colliders[L.cage];
    if (!cage) continue;
    const cs = Math.cos(cage.yaw), sn = Math.sin(cage.yaw), D = cage.hx + CW.SIDE;
    const x = L.x + cs * D, z = L.z - sn * D;
    const ay = L.y1 - 1.0 - CW.HY, travel = cage.by - cage.ay;
    const c = make({ type: 'counterweight', kind: 'elevator', dynamic: true, x, z, y: ay, hx: CW.HX, hz: CW.HX, hy: CW.HY, yaw: cage.yaw,
      ax: x, ay, az: z, bx: x, by: ay - travel, bz: z, period: cage.period, phase: cage.phase });
    c.id = level.colliders.length + out.length;   // (the caller adds them in this order)
    L.cw = c.id; L.cx = x; L.cz = z;
    out.push(c);
  }
  return out;
}

// метеостанцията на върха (старта): мачта с обтяжки зад ниска оградка,
// будка на крачета, слънчев панел и ръкав за вятъра — всички твърди
export const STATION = Object.freeze({
  mast: [-3.4, -2.4], fence: 0.85, box: [-1.2, -4.1], panel: [-4.6, 0.6], sock: [2.6, -5.1],
  guys: [[0.62, 0.38], [-0.55, 0.45], [0.1, -0.68]],   // обтяжките слизат вътре в оградката
});
// табелите на зоните: два стълба и дъска (от земята до 2.31 м)
export const SIGN = Object.freeze({ W: 2.2, H: 2.31, Z: -0.05 });
export function propSolids(level, make) {
  const S = STATION, out = [];
  out.push(make({ shape: 'cyl', r: S.fence + 0.05, x: S.mast[0], z: S.mast[1], y: 0.5, hy: 0.5, type: 'fence' }));
  out.push(make({ shape: 'cyl', r: 0.08, x: S.mast[0], z: S.mast[1], y: 2.8, hy: 2.8, type: 'mast' }));
  out.push(make({ x: S.box[0], z: S.box[1], hx: 0.48, hz: 0.4, y: 1.02, hy: 1.02, type: 'hut' }));
  out.push(make({ x: S.panel[0], z: S.panel[1], hx: 0.6, hz: 0.42, y: 0.73, hy: 0.73, type: 'panel' }));
  out.push(make({ shape: 'cyl', r: 0.08, x: S.sock[0], z: S.sock[1], y: 1.55, hy: 1.55, type: 'pole' }));
  for (const s of level.signs) {
    const sn = Math.sin(s.yaw), cs = Math.cos(s.yaw);
    out.push(make({ x: s.x + sn * SIGN.Z, z: s.z + cs * SIGN.Z, hx: SIGN.W / 2, hz: 0.07, yaw: s.yaw, y: s.top + SIGN.H / 2 - 0.2, hy: SIGN.H / 2 + 0.2, type: 'sign' }));
  }
  return out;
}
