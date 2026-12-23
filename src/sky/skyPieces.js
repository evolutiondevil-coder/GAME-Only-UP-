// „НЕБЕСЕН ПЪТ“ — трасето над първия дирижабъл (от ~58 m до върха на SKY.SUMMIT).
// Частите са подредени на ръка (мост, стълба от кошници, асансьор, термик,
// дирижабъл, товари на кран, вагонетка, гредите в бурята, леденият планер...),
// а генераторът ги нарежда една след друга по широка спирала нагоре. Всяка
// част се проверява веднага: ако нещо влиза в друго, тя се маха и се опитва
// друга. Семето е фиксирано: всички играчи катерят едно и също трасе.
//
// Всяка част започва от площадка (g.cur) в посока g.dir и връща
// { c: последната площадка, dir: накъде продължава пътят }.
import { PAT } from '../config.js';
import { mulberry32 } from '../rng.js';
import { extentAlong } from '../level.js';
import { SKY, skyZoneAt } from './skyConfig.js';
import { D2R, ropeBridge, basketSpiral, envelopeOf } from './skyCourse.js';

const C = SKY.COURSE;
const U = (dir) => ({ x: Math.cos(dir * D2R), z: Math.sin(dir * D2R) });
const lerp = (a, b, t) => a + (b - a) * t;
const topOf = (c) => c.y + c.hy;

// профилът на корпуса на дирижабъла: [разстояние по оста, радиус] (опашката е при -x)
export const HULL = [[-24, 0.01], [-23.2, 1.3], [-21, 2.8], [-17, 4.6], [-11, 6.2], [-4, 6.9], [3, 7.0], [10, 6.6], [16, 5.4], [20.6, 3.4], [23, 1.4], [23.8, 0.01]];
export function hullR(x) {
  if (x <= HULL[0][0] || x >= HULL[HULL.length - 1][0]) return 0;
  for (let i = 0; i + 1 < HULL.length; i++) {
    const [x0, r0] = HULL[i], [x1, r1] = HULL[i + 1];
    if (x >= x0 && x <= x1) return lerp(r0, r1, (x - x0) / (x1 - x0));
  }
  return 0;
}
// дирижабълът като низ от кълба (за проверката): корпус, перки, гондола, двигатели
let grpN = 0;
export function airshipObstacles(a, on = []) {
  const out = [];
  const grp = 'ship' + grpN++;
  const cs = Math.cos(a.yaw), sn = Math.sin(a.yaw), s = a.s || 1;
  const W = (lx, ly, lz) => ({ x: a.x + (lx * cs + lz * sn) * s, y: a.y + ly * s, z: a.z + (-lx * sn + lz * cs) * s });
  // (по-гъсто към носа и опашката: там корпусът е тънък и кълбата са малки)
  for (let x = -23.2; x <= 23.4;) {
    const R = hullR(x) + 0.35, d = Math.max(0.8, Math.min(3, R * 0.7));
    out.push({ ...W(x, 0, 0), r: Math.sqrt(R * R + d * d / 4) * s, on });
    x += d;
  }
  out.push({ ...W(-19, 0, 0), r: 6.9 * s, on });                 // перките на опашката
  for (const x of [-2.6, 1, 4.6]) out.push({ ...W(x, -7.9, 0), r: 2.4 * s, on });   // гондолата
  for (const z of [-5.2, 5.2]) out.push({ ...W(-2.2, -6.2, z), r: 1.5 * s, on });   // двигателите
  for (const o of out) o.grp = grp;
  return out;
}

// ============================================================================
class Gen {
  constructor(K) {
    this.K = K;
    this.rnd = mulberry32(C.SEED);
    this.cur = null;
    this.dir = 0;
    this.last = '';
    this.sinceBig = 9;
  }
  get top() { return topOf(this.cur); }
  zoneOf(y) { return skyZoneAt(y); }
  get zone() { return skyZoneAt(this.top + 0.5); }
  get zc() { return SKY.ZONE_COURSE[this.zone]; }
  R(a, b) { return lerp(a, b, this.rnd()); }
  gap() { const z = this.zc; return this.R(z.gap[0], z.gap[1]); }
  rise() { const z = this.zc; return this.R(z.rise[0], z.rise[1]); }
  pick(list) { return list[Math.floor(this.rnd() * list.length)]; }
  P(type, c, e, x) { return this.K.step(type, Array.isArray(c) ? c : [c], e, x); }

  // посоката по спиралата (обратно на часовника) с привличане към радиуса
  steer(c, jitter = 0) {
    const dx = c.x - C.CX, dz = c.z - C.CZ;
    const R = Math.hypot(dx, dz) || 1;
    const rx = dx / R, rz = dz / R;
    const target = C.R + C.R_WAVE * Math.sin(topOf(c) / 41);
    const pull = Math.max(-0.9, Math.min(0.9, (target - R) * 0.09));
    const a = Math.atan2(rx + rz * pull, -rz + rx * pull);
    return a / D2R + jitter;
  }

  // балон над платформа: въжетата са толкова дълги, че балонът да не опре в
  // съседните (опитва h, после по-високо); off: изместен встрани {x, z}
  // най-ниската от височините y, y+5.5, y+11, на която балонът не опира в съседите
  freeY(type, s, x, y, z) {
    const K = this.K;
    const near = [];
    for (let i = Math.max(0, K.balloons.length - 90); i < K.balloons.length; i++) near.push(envelopeOf(K.balloons[i]));
    for (let i = Math.max(0, K.obstacles.length - 80); i < K.obstacles.length; i++) near.push(K.obstacles[i]);
    for (const yy of [y, y + 5.5, y + 11]) {
      const e = envelopeOf({ type, s, x, y: yy, z });
      if (!near.some((b) => Math.hypot(e.x - b.x, e.y - b.y, e.z - b.z) < e.r + b.r + 0.45)) return yy;
    }
    return y;
  }
  hangBalloon(c, type, h, extra = {}, off = null) {
    const K = this.K;
    const top = c.y + c.hy;
    const best = this.freeY(type, extra.s || 1, c.x + (off ? off.x : 0), top + h, c.z + (off ? off.z : 0)) - top;
    const b = K.balloon(c, type, best, extra);
    if (off) {
      b.x += off.x; b.z += off.z;
      if (b.follow >= 0) { b.dx += off.x; b.dz += off.z; }
      c.hang = { x: b.x, y: b.y, z: b.z };
    }
    return b;
  }

  // площадка в стила на зоната си, окачена на балон (или на подаденото)
  deck(from, dir, gap, rise, o = {}) {
    const K = this.K;
    const zt = this.zoneOf(topOf(from) + rise);
    const st = DECK[zt];
    const r = o.r || this.R(st.r[0], st.r[1]);
    const c = K.next(from, dir, gap, rise, { type: st.type, r, ...(o.opts || {}) });
    if (st.slip && !o.dry) c.slip = st.slip;
    if (o.hang) c.hang = o.hang;
    else if (!o.bare) {
      const [type, h, extra] = st.bal(this.rnd);
      c.bal = this.hangBalloon(c, type, h, { ...extra }, o.off || null);
    }
    return c;
  }

  // проста стъпка: малка платформа в стила на зоната
  stepPlat(from, dir, o = {}) {
    const K = this.K;
    const zt = this.zoneOf(topOf(from) + 0.8);
    const st = SMALL[zt];
    const size = SKY.ZONE_COURSE[zt].size;
    const c = K.next(from, dir, o.gap !== undefined ? o.gap : this.gap(), o.rise !== undefined ? o.rise : this.rise(), { ...st.opts(size, this.rnd), ...(o.opts || {}) });
    if (st.slip) c.slip = st.slip;
    c.hang = { auto: true };
    return c;
  }
}

// площадките за почивка по зони
const DECK = [
  { type: 'deck', r: [2.7, 3.1], bal: (rnd) => (rnd() < 0.55 ? ['hot', 8.5, { s: 1 }] : ['gas', 8.4, { s: 0.9 }]) },
  { type: 'dock', r: [2.9, 3.3], bal: (rnd) => ['gas', 8.6, { s: rnd() < 0.5 ? 1.0 : 0.9 }] },
  { type: 'grate', r: [3.1, 3.4], slip: SKY.SLIP.WET, bal: (rnd) => ['gas', 8.4, { s: 0.95, storm: true, pal: Math.floor(rnd() * 3) }] },
  { type: 'frost', r: [2.8, 3.1], bal: () => ['latex', 8.6, { s: 0.85 }] },
  { type: 'alu', r: [2.6, 2.9], bal: () => ['latex', 9.6, { s: 1.0 }] },
];
// малките стъпки по зони
const SMALL = [
  { opts: (s) => ({ type: 'plank', hx: 0.95 * s, hz: 1.2 * s, hy: 0.15 }) },
  { opts: (s) => ({ type: 'crate', hx: 1.0 * s, hz: 1.0 * s, hy: 0.5 }) },
  { opts: (s) => ({ type: 'girder', hx: 0.78 * s, hz: 1.6 * s, hy: 0.18 }), slip: SKY.SLIP.WET },
  { opts: (s) => ({ type: 'wing', hx: 0.9 * s, hz: 1.7 * s, hy: 0.12 }) },
  { opts: (s) => ({ type: 'panel', hx: 0.9 * s, hz: 1.25 * s, hy: 0.07 }) },
];

// ============================================================================
// ЗОНА 1 — Облачната база (балони, мостове, кошници)
// ============================================================================
const Z1 = {
  bridge: { w: 3, est: 3, fn(g) {
    const K = g.K;
    const n = 7 + Math.floor(g.rnd() * 4), rise = g.R(1.6, 2.6);
    const br = ropeBridge(K, g.cur, g.dir, n, rise, 2.8, 'deck');
    br.end.bal = g.hangBalloon(br.end, g.rnd() < 0.5 ? 'gas' : 'hot', g.rnd() < 0.5 ? 10.0 : 8.5, { s: 0.9 });
    g.P('bridge', br.planks, br.planks[0], br.planks[br.planks.length - 1]);
    g.P('deck', br.end);
    return { c: br.end, dir: g.dir };
  } },
  baskets: { w: 3, est: 8, fn(g) { return basketStair(g, 'basket', g.rnd() < 0.5 ? 'gas' : 'hot'); } },
  bob: { w: 2, est: 6, fn(g) { return bobRun(g, 'basket', 'hot', 0.62); } },
  drops: { w: 2, est: 3, fn(g) { return dropRun(g); } },
  lift: { w: 1.5, est: 14, big: true, fn(g) { return liftPiece(g); } },
  thermal: { w: 1.5, est: 15, big: true, fn(g) { return thermalPiece(g); } },
  swing: { w: 1.5, est: 2, fn(g) { return swingPiece(g, 'swing'); } },
  pallet: { w: 1.5, est: 1, fn(g) { return palletPiece(g); } },
  planks: { w: 2, est: 5, fn(g) { return plankPath(g); } },
  soft: { w: 1, est: 3, fn(g) { return softCloud(g); } },
};

// стълба от кошници около товарен балон
function basketStair(g, type, btype, extra = {}) {
  const K = g.K;
  const n = 5 + Math.floor(g.rnd() * 3), rise = extra.rise || 1.0, turn = g.rnd() < 0.5 ? 1 : -1;
  const size = SKY.ZONE_COURSE[g.zone].size;
  const st = basketSpiral(K, g.cur, g.dir, n, rise, 4.6 * Math.max(1, size), turn, btype, (n - 1) * rise + 14.5,
    { size, opts: { type, ...(extra.opts || {}) }, balloon: extra.balloon, s: extra.s });
  for (const b of st.baskets) { if (extra.slip) b.slip = extra.slip; g.P(type, b); }
  const d = g.deck(st.last, st.exitDir, 1.3, 1.0, { hang: { ...st.load } });
  g.P('deck', d);
  return { c: d, dir: st.exitDir };
}

// свободни балони с кошници, които леко се поклащат
function bobRun(g, type, btype, s, o = {}) {
  const K = g.K;
  let c = g.cur, d = g.dir;
  const n = 4 + Math.floor(g.rnd() * 2);
  const size = SKY.ZONE_COURSE[g.zone].size;
  for (let i = 0; i < n; i++) {
    d += i % 2 ? -18 : 22;
    c = K.next(c, d, 1.35, g.R(0.8, 0.95), {
      type, hx: 1.0 * size, hz: 1.0 * size, hy: 0.55, kind: 'bob', dynamic: true, rest: true,
      bobA: SKY.BOB.A * (o.bobK || 1), bobY: SKY.BOB.Y, period: SKY.BOB.PERIOD + i * 0.7, phase: i * 1.9 + g.rnd() * 2,
    });
    c.ax = c.x; c.ay = c.y; c.az = c.z;
    if (o.slip) c.slip = o.slip;
    g.hangBalloon(c, btype, i % 2 ? 8.6 : 2.6, { s, ...(o.balloon || {}) });   // въжета с различна дължина: балоните не се допират
    g.P(type, c);
  }
  const deck = g.deck(c, d + 15, 1.4, 0.8);
  g.P('deck', deck);
  return { c: deck, dir: d + 15 };
}

// стари дъски, които падат; под тях — мрежа и пътечка обратно
function dropRun(g, o = {}) {
  const K = g.K;
  const deckC = g.cur;
  const dirE = g.dir;
  const drops = [];
  let c = deckC;
  for (let i = 0; i < 3; i++) {
    c = K.next(c, dirE, 1.25, 0.55, { type: 'drop', kind: 'crumble', hx: 0.8, hz: 1.25, dynamic: true, crDelay: SKY.CRUMBLE.DELAY, crBack: SKY.CRUMBLE.BACK, pattern: PAT.CRUMBLE });
    c.hang = { auto: true, two: true };
    if (o.slip) c.slip = o.slip;
    drops.push(c);
    g.P('drop', c);
  }
  const deckD = g.deck(c, dirE + 10, 1.3, 0.55);
  g.P('deck', deckD);
  const mid = drops[1];
  const net = K.add({ type: 'net', shape: 'box', hx: 2.6, hz: 4.4, yaw: mid.yaw, x: mid.x, z: mid.z, top: mid.y + mid.hy - 4.6, hy: 0.12 });
  const nu = U(dirE), nl = { x: -nu.z, z: nu.x };
  const e = extentAlong(deckC, nu.x, nu.z) - 3.0;          // (числата са за площадка с радиус 3)
  const atC = (u, l) => ({ x: deckC.x + nu.x * (u + e) + nl.x * l, z: deckC.z + nu.z * (u + e) + nl.z * l });
  const side = g.rnd() < 0.5 ? 1 : -1;
  const box2 = (p, top) => K.add({ type: 'crate', shape: 'box', hx: 1.0, hz: 1.0, hy: 0.5, yaw: mid.yaw, x: p.x, z: p.z, top });
  const netTop = net.y + net.hy;
  const b1 = box2(atC(8.0, 4.8 * side), netTop + 0.9);
  const b2 = box2(atC(5.0, 5.2 * side), netTop + 1.8);
  const b3 = box2(atC(2.0, 5.0 * side), netTop + 2.7);
  for (const b of [net, b1, b2, b3]) b.hang = { auto: true };
  K.alts.push([{ ids: [net.id], type: 'net' }, { ids: [b1.id], type: 'crate' }, { ids: [b2.id], type: 'crate' }, { ids: [b3.id], type: 'crate' }, { ids: [deckC.id], type: 'deck' }]);
  return { c: deckD, dir: dirE + 10 };
}

// асансьор на макара (бавен, сигурен) и рисков път по дъски около мачта
function liftPiece(g, o = {}) {
  const K = g.K;
  const dirG = g.dir;
  const ug = U(dirG);
  // долната станция: без свой балон (виси на балона на горната площадка)
  const deckE = g.deck(g.cur, dirG - 25, g.gap(), g.rise(), { r: 3.0, bare: true });
  g.P('deck', deckE);
  const topE = topOf(deckE);
  const RISE = g.R(10, 13);
  const e = extentAlong(deckE, ug.x, ug.z);
  const lift = K.add({
    type: 'liftcage', shape: 'box', hx: 1.2, hz: 1.2, yaw: Math.atan2(ug.x, ug.z), kind: 'elevator', dynamic: true,
    x: deckE.x + ug.x * (e + 0.3 + 1.2), z: deckE.z + ug.z * (e + 0.3 + 1.2), top: topE, hy: 0.2, period: SKY.LIFT.PERIOD, phase: 0,
    metal: o.metal || false,
  });
  lift.ax = lift.x; lift.ay = lift.y; lift.az = lift.z; lift.bx = lift.x; lift.by = lift.y + RISE; lift.bz = lift.z;
  lift.hang = { cable: true };
  const deckF = g.deck({ ...lift, y: lift.by }, dirG, 0.35, 0.8, { r: 3.2 });
  if (deckF.bal) deckE.hang = { x: deckF.bal.x, y: deckF.bal.y, z: deckF.bal.z };
  else deckE.hang = { auto: true };
  g.P('lift', lift);
  g.P('deck', deckF);
  K.lines.push({ type: 'hoist', x: lift.x, z: lift.z, y0: topE - 30, y1: lift.by + lift.hy + 10.5, cage: lift.id });
  // рисковано, но по-бързо: тесни дъски около висящо въже. Мачтата е така,
  // че първата дъска е до долната станция, а последната — до горната площадка.
  if (g.rnd() < 0.7) riskyLadder(g, deckE, deckF, o);
  return { c: deckF, dir: dirG };
}

function riskyLadder(g, E, F, o = {}) {
  const K = g.K;
  const R = 2.0, PR = 0.7, GAP = 1.3;
  const topE = topOf(E), H = topOf(F) - topE;
  const dE = E.r + GAP + PR + R, dF = F.r + GAP + PR + R;
  const ex = F.x - E.x, ez = F.z - E.z, D = Math.hypot(ex, ez);
  if (D > dE + dF - 0.5 || D < Math.abs(dE - dF) + 0.5) return false;
  // мачтата: пресечната точка на двата кръга (встрани от асансьора)
  const a = (dE * dE - dF * dF + D * D) / (2 * D), h = Math.sqrt(Math.max(0, dE * dE - a * a));
  const mx = E.x + ex * a / D, mz = E.z + ez * a / D;
  for (const side of g.rnd() < 0.5 ? [1, -1] : [-1, 1]) {
    const cx = mx - ez / D * h * side, cz = mz + ex / D * h * side;
    const th0 = Math.atan2(E.z - cz, E.x - cx), th1 = Math.atan2(F.z - cz, F.x - cx);
    for (const turn of [1, -1]) {
      // ъгълът от първата до последната дъска (в посоката на въртене) + цели обиколки
      let base = (th1 - th0) * turn;
      base = ((base % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      for (let n = 8; n <= 14; n++) {
        const per = H / (n + 1);
        if (per < 0.85 || per > 1.2) continue;
        let ok = -1;
        for (let k = 0; k < 6 && ok < 0; k++) {
          const step = (base + 2 * Math.PI * k) / (n - 1);
          if (step >= 100 * D2R && step <= 122 * D2R) ok = step;
        }
        if (ok < 0) continue;
        const sub = K.snapshot();
        const alt = [{ ids: [E.id], type: E.type }];
        let th = th0;
        for (let i = 0; i < n; i++) {
          const x = cx + Math.cos(th) * R, z = cz + Math.sin(th) * R;
          const tx = -Math.sin(th) * turn, tz = Math.cos(th) * turn;
          const p = K.add({ type: 'plank', shape: 'box', hx: PR, hz: 1.05, hy: 0.12, yaw: Math.atan2(tx, tz), x, z, top: topE + per * (i + 1) });
          if (o.slip) p.slip = o.slip;
          p.hang = { x: cx, y: p.y, z: cz, mast: true };
          alt.push({ ids: [p.id], type: 'plank' });
          th += turn * ok;
        }
        alt.push({ ids: [F.id], type: F.type });
        K.alts.push(alt);
        K.lines.push({ type: 'mast', x: cx, z: cz, y0: topE - 1.5, y1: topE + per * n + 9 });
        K.balloons.push({ type: o.mastBalloon || 'gas', x: cx, y: topE + per * n + 9, z: cz, s: 0.62, pal: 3, follow: -1, phase: 2.2, ...(o.balloon || {}) });
        if (K.fits(sub)) return true;
        K.restore(sub);
      }
    }
  }
  return false;
}

// термик: колона топъл въздух те вдига до горната площадка
function thermalPiece(g) {
  const K = g.K;
  const dirH = g.dir;
  const uh = U(dirH);
  const deckF = g.deck(g.cur, dirH - 20, g.gap(), g.rise(), { r: 3.0, bare: true });
  g.P('deck', deckF);
  {
    const [type, h, extra] = DECK[g.zoneOf(topOf(deckF))].bal(g.rnd);
    deckF.bal = g.hangBalloon(deckF, type, h, { ...extra, s: Math.min(extra.s || 1, 0.8) }, { x: -uh.x * 2.2, z: -uh.z * 2.2 });
  }
  const tR = SKY.THERMAL.R, topF = topOf(deckF);
  const e = extentAlong(deckF, uh.x, uh.z);
  const tx = deckF.x + uh.x * (e + 1.5 + tR), tz = deckF.z + uh.z * (e + 1.5 + tR);
  const RISE = g.R(11, 15);
  const therm = K.add({ type: 'thermal', kind: 'lift', shape: 'cyl', r: tR, x: tx, z: tz, top: topF - 0.6, hy: 0.1, solid: false, render: false });
  K.fields.push({ id: therm.id, x: tx, z: tz, fr: tR, fy0: topF - 9, fy1: topF + RISE });
  g.P('thermal', therm);
  const r = 3.0;
  const fake = { shape: 'cyl', r: tR, x: tx, z: tz, y: topF + RISE - 0.55 - 0.2, hy: 0.2 };
  const deckG = g.deck(fake, dirH, 0.55, 0.0, { r });
  g.P('deck', deckG);
  return { c: deckG, dir: dirH };
}

// люлка (дъска или товар) между две площадки
function swingPiece(g, type, o = {}) {
  const K = g.K;
  const from = g.cur;
  if (!from.bal) return null;               // гредата на люлката виси на балона на тази площадка
  const dirK = g.dir;
  const uk = U(dirK);
  const isCargo = type === 'cargo';
  const swing = K.next(from, dirK, 1.45, 0.6, isCargo
    ? { type, hx: 1.1, hz: 1.1, hy: 0.45, kind: 'pendulum', dynamic: true, rest: true }
    : { type, hx: 1.0, hz: 1.2, hy: 0.12, kind: 'pendulum', dynamic: true, rest: true });
  swing.ax = swing.x; swing.ay = swing.y; swing.az = swing.z;
  swing.len = 6.5;
  swing.amp = (isCargo ? SKY.CARGO.DEG : SKY.PENDULUM.DEG) * D2R;
  swing.period = isCargo ? SKY.CARGO.PERIOD : SKY.PENDULUM.PERIOD;
  swing.phase = o.phase || 0;
  swing.wnx = -uk.z; swing.wnz = uk.x;
  swing.ox = swing.x; swing.oy = swing.y + swing.hy + swing.len; swing.oz = swing.z;
  swing.hang = { pivot: true };
  if (o.slip) swing.slip = o.slip;
  g.P(type, swing);
  const deckJ = g.deck(swing, dirK + 15, 1.4, 0.75);
  g.P('deck', deckJ);
  K.lines.push({ type: 'swingbar', x: swing.ox, y: swing.oy, z: swing.oz, yaw: swing.yaw, hx: swing.hx, hz: swing.hz, a: from.bal, b: deckJ.bal || null });
  return { c: deckJ, dir: dirK + 15 };
}

// палет на макара по въжена линия
function palletPiece(g) {
  const K = g.K;
  const deckH = g.cur;
  const dirJ = g.dir;
  const uj = U(dirJ);
  const topH = topOf(deckH);
  const SPAN = g.R(6.5, 8.5);
  const e = extentAlong(deckH, uj.x, uj.z);
  const ax0 = deckH.x + uj.x * (e + 0.35 + 1.15), az0 = deckH.z + uj.z * (e + 0.35 + 1.15);
  const pallet = K.add({
    type: 'pallet', shape: 'box', hx: 1.15, hz: 1.15, yaw: Math.atan2(uj.x, uj.z), kind: 'mover', dynamic: true,
    x: ax0, z: az0, top: topH, hy: 0.15, period: SKY.PULLEY.PERIOD, phase: 0,
  });
  pallet.ax = ax0; pallet.ay = pallet.y; pallet.az = az0;
  pallet.bx = ax0 + uj.x * SPAN; pallet.by = pallet.y; pallet.bz = az0 + uj.z * SPAN;
  const lineY = topH + 7.2;
  pallet.hang = { trolley: true, y: lineY };
  g.P('pallet', pallet);
  const fake = { ...pallet, x: pallet.bx, z: pallet.bz };
  const deckI = g.deck(fake, dirJ, 0.35, 0.0, { r: 2.8 });
  g.P('deck', deckI);
  K.lines.push({ type: 'pulley', ax: deckH.x, az: deckH.z, bx: deckI.x, bz: deckI.z, y: lineY, mover: pallet.id });
  return { c: deckI, dir: dirJ };
}

// дъски на въжета, после площадка
function plankPath(g) {
  let c = g.cur, d = g.dir;
  const n = 3 + Math.floor(g.rnd() * 2);
  for (let i = 0; i < n; i++) {
    d += (g.rnd() - 0.5) * 50;
    c = g.stepPlat(c, d);
    g.P(c.type, c);
  }
  const deck = g.deck(c, d + (g.rnd() - 0.5) * 30, 1.3, 0.7);
  g.P('deck', deck);
  return { c: deck, dir: d };
}

// мек облак: изглежда като стъпало, но минаваш през него; под него — мрежа
// (понякога със сонда) и пътечка обратно; главният път заобикаля по дъски
function softCloud(g) {
  const K = g.K;
  const deckG = g.cur;
  if (deckG.shape !== 'cyl') return null;
  const dirI = g.dir;
  const ui = U(dirI);
  const topG = topOf(deckG);
  const er = deckG.r;
  const cloudC = { x: deckG.x + ui.x * (er + 1.6 + 2.2), z: deckG.z + ui.z * (er + 1.6 + 2.2) };
  K.softClouds.push({ x: cloudC.x, y: topG + 0.3, z: cloudC.z, r: 2.4 });
  const side = g.rnd() < 0.5 ? 1 : -1;
  const left = { x: -ui.z * side, z: ui.x * side };
  const at = (u, l) => ({ x: deckG.x + ui.x * (u + er - 3.0) + left.x * l, z: deckG.z + ui.z * (u + er - 3.0) + left.z * l });
  const net2 = K.add({ type: 'net', shape: 'box', hx: 2.4, hz: 2.4, yaw: Math.atan2(ui.x, ui.z), x: cloudC.x, z: cloudC.z, top: topG - 4.0, hy: 0.12 });
  if (g.wantProbe) { K.probes.push({ x: net2.x + ui.x * 0.8, y: net2.y + net2.hy + 0.7, z: net2.z + ui.z * 0.8 }); g.wantProbe = false; }
  let p = deckG;
  for (const [d, rise] of [[dirI - 58 * side, 0.7], [dirI - 20 * side, 0.7], [dirI + 22 * side, 0.7]]) {
    p = K.next(p, d, 1.2, rise, { type: 'plank', hx: 0.95, hz: 1.2, hy: 0.15 });
    p.hang = { auto: true };
    g.P('plank', p);
  }
  const crate = (q, top) => K.add({ type: 'crate', shape: 'box', hx: 0.95, hz: 0.95, hy: 0.5, yaw: net2.yaw, x: q.x, z: q.z, top });
  const nb1 = crate(at(7.0, 4.35), topG - 3.0);
  const nb2 = crate(at(4.0, 5.3), topG - 2.0);
  const nb3 = crate(at(1.0, 5.4), topG - 1.0);
  for (const b of [net2, nb1, nb2, nb3]) b.hang = { auto: true };
  K.alts.push([{ ids: [net2.id], type: 'net' }, { ids: [nb1.id], type: 'crate' }, { ids: [nb2.id], type: 'crate' }, { ids: [nb3.id], type: 'crate' }, { ids: [deckG.id], type: 'deck' }]);
  const deckH = g.deck(p, dirI + 40 * side, 1.3, 0.7);
  g.P('deck', deckH);
  return { c: deckH, dir: dirI + 40 * side };
}

// ============================================================================
// ЗОНА 2 — Въздушният пристан (дирижабли, товари, релси, перки)
// ============================================================================
const Z2 = {
  airship: { w: 2.6, est: 7, fn(g) { return airshipBase(g); } },
  cargo: { w: 2.4, est: 3, fn(g) { return cargoRun(g); } },
  rail: { w: 2.4, est: 6, fn(g) { return railPiece(g); } },
  crates: { w: 2, est: 6, fn(g) { return crateHop(g); } },
  gangway: { w: 1.8, est: 3, fn(g) { return gangway(g); } },
  lift: { w: 1.4, est: 14, big: true, fn(g) { return liftPiece(g, { metal: true }); } },
  baskets: { w: 1, est: 8, fn(g) { return basketStair(g, 'crate', 'gas', { opts: { hy: 0.5 } }); } },
};

// дирижабъл, превърнат в база: метални стъпала по носа му, платформа на
// гърба, а по средата ѝ — тясна пътека през перка (лопатките минават напряко
// на пътя; докоснеш ли ги — отхвърлят те назад, към началото на платформата)
function airshipBase(g) {
  const K = g.K;
  const dir = g.dir, u = U(dir);
  let c = g.cur;
  const steps = [];
  for (let i = 0; i < 5; i++) {
    c = K.next(c, dir, 1.3, 0.9, { type: 'hullstep', hx: 1.0, hz: 0.9, hy: 0.15 });
    steps.push(c);
  }
  // гърбът: широка част, тясна пътека през перката, широка част (една стъпка на пътя)
  const group = 'hull' + K.cols.length;
  const HX = 2.6, LA = 3.4, LG = 1.3, LB = 3.4;
  const A = K.next(c, dir, 1.3, 0.9, { type: 'hulldeck', hx: HX, hz: LA, hy: 0.3, group });
  const G = K.next(A, dir, 0, 0, { type: 'gangway', hx: 0.95, hz: LG, hy: 0.3, group });
  const B = K.next(G, dir, 0, 0, { type: 'hulldeck', hx: HX, hz: LB, hy: 0.3, group });
  const D = topOf(A);
  // корпусът: носът (+x на корпуса) гледа към идващия; гангуейът е над x = -3
  const s = 1, cxL = -3;
  const yawA = Math.atan2(u.z, -u.x);
  const ship = { x: G.x + u.x * cxL, y: D - 0.6 - 3.0 - 7.0 * s, z: G.z + u.z * cxL, yaw: yawA, s, fan: -1, decks: [A.id, G.id, B.id] };
  const own = [A.id, G.id, B.id, ...steps.map((q) => q.id)];
  K.obstacles.push(...airshipObstacles(ship, own));
  // стъпалата и платформите стоят на подпори върху корпуса
  const surf = (q) => {
    const dx = q.x - ship.x, dz = q.z - ship.z;
    const lx = dx * Math.cos(yawA) - dz * Math.sin(yawA);
    const lz = dx * Math.sin(yawA) + dz * Math.cos(yawA);
    const r = hullR(lx);
    return ship.y + Math.sqrt(Math.max(0, r * r - lz * lz));
  };
  for (const q of [...steps, A, G, B]) q.hang = { struts: true, y: surf(q) };
  // перката: оста е по пътя, дискът е напряко; R покрива целия гангуей
  const fan = { x: G.x, y: D + 2.45, z: G.z, ax: u.x, az: u.z, R: 2.45, omega: SKY.FAN.OMEGA * (g.rnd() < 0.5 ? 1 : -1), phase: g.rnd() * 6, blades: 3, ship: K.airships.length, gate: HX + 0.35 };
  K.fans.push(fan);
  ship.fan = K.fans.length - 1;
  K.airships.push(ship);
  for (const q of steps) g.P('hullstep', q);
  g.P('hull', [A, G, B], A, B);
  return { c: B, dir };
}

// товари на кран: два-три сандъка се люлеят напряко на пътя (един срещу друг)
function cargoRun(g) {
  const K = g.K;
  let from = g.cur;
  const dir = g.dir, uk = U(dir);
  const n = 2 + (g.rnd() < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const cg = K.next(from, dir, i === 0 ? 1.45 : 1.35, 0.55, { type: 'cargo', hx: 1.1, hz: 1.1, hy: 0.45, kind: 'pendulum', dynamic: true, rest: true });
    cg.ax = cg.x; cg.ay = cg.y; cg.az = cg.z;
    cg.len = 6.5; cg.amp = SKY.CARGO.DEG * D2R; cg.period = SKY.CARGO.PERIOD; cg.phase = i % 2 ? Math.PI : 0;
    cg.wnx = -uk.z; cg.wnz = uk.x;
    cg.ox = cg.x; cg.oy = cg.y + cg.hy + cg.len; cg.oz = cg.z;
    cg.hang = { pivot: true };
    g.P('cargo', cg);
    // гредата на крана виси на малък газов балон над нея
    const b = { type: 'gas', x: cg.ox, y: g.freeY('gas', 0.62, cg.ox, cg.oy + 1.2, cg.oz), z: cg.oz, s: 0.62, pal: (K.balloons.length + i) % 5, follow: -1, phase: K.balloons.length * 1.7 };
    K.balloons.push(b);
    K.lines.push({ type: 'swingbar', crane: true, x: cg.ox, y: cg.oy, z: cg.oz, yaw: cg.yaw, hx: cg.hx, hz: cg.hz, a: b, b: null });
    from = cg;
  }
  const deck = g.deck(from, dir + 10, 1.4, 0.7);
  g.P('deck', deck);
  return { c: deck, dir: dir + 10 };
}

// вагонетка по наклонена релса между две площадки
function railPiece(g) {
  const K = g.K;
  const deckA = g.cur;
  const dir = g.dir, u = U(dir);
  const topA = topOf(deckA);
  const SPAN = g.R(9, 12), RISE = g.R(3.5, 5.5);
  const e = extentAlong(deckA, u.x, u.z);
  const ax0 = deckA.x + u.x * (e + 0.35 + 1.2), az0 = deckA.z + u.z * (e + 0.35 + 1.2);
  const car = K.add({
    type: 'railcar', shape: 'box', hx: 1.2, hz: 1.2, yaw: Math.atan2(u.x, u.z), kind: 'mover', dynamic: true,
    x: ax0, z: az0, top: topA, hy: 0.15, period: SKY.RAIL.PERIOD, phase: 0,
  });
  car.ax = ax0; car.ay = car.y; car.az = az0;
  car.bx = ax0 + u.x * SPAN; car.by = car.y + RISE; car.bz = az0 + u.z * SPAN;
  const hangH = 3.6;                                       // релсата е толкова над вагонетката
  car.hang = { rail: true, h: hangH };
  g.P('railcar', car);
  const fake = { ...car, x: car.bx, y: car.by, z: car.bz };
  const deckB = g.deck(fake, dir, 0.35, 0.0, { r: 3.0 });
  g.P('deck', deckB);
  K.lines.push({ type: 'rail', ax: car.ax, ay: topA + hangH, az: car.az, bx: car.bx, by: car.by + car.hy + hangH, bz: car.bz, mover: car.id, from: deckA.id, to: deckB.id });
  return { c: deckB, dir };
}

// сандъци на въжета под товарна мрежа
function crateHop(g) {
  let c = g.cur, d = g.dir;
  const n = 4 + Math.floor(g.rnd() * 2);
  for (let i = 0; i < n; i++) {
    d += (g.rnd() - 0.5) * 40;
    c = g.stepPlat(c, d, { opts: { type: 'crate', hx: 1.0, hz: 1.0, hy: 0.5 } });
    g.P('crate', c);
  }
  const deck = g.deck(c, d, 1.3, 0.8);
  g.P('deck', deck);
  return { c: deck, dir: d };
}

// метален мост (решетка) между две площадки
function gangway(g) {
  const K = g.K;
  const n = 7 + Math.floor(g.rnd() * 3), rise = g.R(1.6, 2.4);
  const br = ropeBridge(K, g.cur, g.dir, n, rise, 3.0, DECK[g.zoneOf(g.top + rise)].type, { plank: { metal: true } });
  const [type, h, extra] = DECK[g.zoneOf(g.top + rise)].bal(g.rnd);
  br.end.bal = g.hangBalloon(br.end, type, h, extra);
  g.P('bridge', br.planks, br.planks[0], br.planks[br.planks.length - 1]);
  g.P('deck', br.end);
  return { c: br.end, dir: g.dir };
}

// ============================================================================
// ЗОНА 3 — Буреносният фронт (мокро, пориви, гръмоотводи)
// ============================================================================
const WET = SKY.SLIP.WET;
const Z3 = {
  girders: { w: 3, est: 5, fn(g) { return girderRun(g, WET, false); } },
  rodmast: { w: 2.6, est: 2, fn(g) { return rodMast(g); } },
  bridge: { w: 2, est: 3, fn(g) {
    const K = g.K;
    const n = 9 + Math.floor(g.rnd() * 3), rise = g.R(1.8, 2.6);
    const br = ropeBridge(K, g.cur, g.dir, n, rise, 3.2, 'grate', { plank: { slip: WET } });
    br.end.slip = WET;
    const [type, h, extra] = DECK[2].bal(g.rnd);
    br.end.bal = g.hangBalloon(br.end, type, h, extra);
    g.P('bridge', br.planks, br.planks[0], br.planks[br.planks.length - 1]);
    g.P('deck', br.end);
    return { c: br.end, dir: g.dir };
  } },
  bob: { w: 2, est: 6, fn(g) { return bobRun(g, 'basket', 'gas', 0.6, { bobK: 1.4, slip: WET, balloon: { storm: true } }); } },
  thermal: { w: 1.5, est: 15, big: true, fn(g) { return thermalPiece(g); } },
  drops: { w: 1.8, est: 3, fn(g) { return dropRun(g, { slip: WET }); } },
  lift: { w: 1.4, est: 14, big: true, fn(g) { return liftPiece(g, { metal: true, slip: WET, balloon: { storm: true } }); } },
};

// стоманени греди на вериги (мокри и хлъзгави; над бурята — заледени)
function girderRun(g, slip, ice, o = {}) {
  const K = g.K;
  let c = g.cur, d = g.dir;
  const n = 3 + Math.floor(g.rnd() * 2);
  const size = SKY.ZONE_COURSE[g.zone].size;
  const list = [];
  for (let i = 0; i < n; i++) {
    d += (g.rnd() - 0.5) * 36;
    c = K.next(c, d, g.gap(), g.rise(), { type: 'girder', hx: 0.78 * size, hz: g.R(1.9, 2.5), hy: 0.18, ice, kind: 'sway', dynamic: true, swayA: 0.1, omega: 0.9 + g.rnd() * 0.3, phase: g.rnd() * 6 });
    c.ax = c.x; c.ay = c.y; c.az = c.z;
    const uu = U(d); c.wnx = -uu.z; c.wnz = uu.x;
    c.slip = slip;
    if (i % 2 === 0) c.bal = g.hangBalloon(c, ice ? 'latex' : 'gas', 7.6, { s: 0.7, storm: !ice });
    else c.hang = { auto: true, two: true };
    list.push(c);
    g.P('girder', c);
  }
  // постоянен страничен вятър над гредите (над бурята): ленти от частици, ветропоказатели
  if (o.wind) {
    const a = list[0], b = list[list.length - 1];
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, len = Math.hypot(b.x - a.x, b.z - a.z) + 5;
    const L0 = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const uu = { x: (b.x - a.x) / L0, z: (b.z - a.z) / L0 }, side = g.rnd() < 0.5 ? 1 : -1;
    K.winds.push({ x: mx, y: (topOf(a) + topOf(b)) / 2 + 1.5, z: mz, hx: 4.5, hy: (topOf(b) - topOf(a)) / 2 + 3.5, hz: len / 2, yaw: Math.atan2(uu.x, uu.z), dx: -uu.z * side, dz: uu.x * side, air: SKY.WIND_BAND.AIR, ground: SKY.WIND_BAND.GROUND, ph: g.rnd() * 6, ends: [a.id, b.id] });
  }
  const deck = g.deck(c, d, 1.3, 0.8);
  g.P('deck', deck);
  return { c: deck, dir: d };
}

// площадка с гръмоотвод: светкавицата удря през няколко секунди (искри 1,5 s преди това)
function rodMast(g) {
  const K = g.K;
  const dir = g.dir;
  const big = g.rnd() < 0.5;
  const deck = g.deck(g.cur, dir, g.gap(), g.rise(), { r: big ? 3.6 : 3.2 });
  const u = U(dir);
  // на голямата площадка гръмоотводът е встрани (заобикаляш го); на малката — в средата (минаваш между ударите)
  const off = big ? 1.6 : 0, side = g.rnd() < 0.5 ? 1 : -1;
  const rx = deck.x - u.z * off * side, rz = deck.z + u.x * off * side;
  const L = SKY.LIGHTNING;
  K.rods.push({ x: rx, z: rz, y0: topOf(deck), y1: topOf(deck) + 6.0, r: L.R, period: g.R(L.EVERY[0], L.EVERY[1]), phase: g.rnd() * 10, deck: deck.id });
  g.P('deck', deck);
  return { c: deck, dir };
}

// ============================================================================
// ЗОНА 4 — Над бурята (лед, постоянен вятър, останки от планер)
// ============================================================================
const ICE = SKY.SLIP.ICE;
const Z4 = {
  ice: { w: 3, est: 5, fn(g) { return girderRun(g, ICE, true, { wind: g.rnd() < 0.7 }); } },
  glider: { w: 3, est: 5, fn(g) { return gliderWreck(g); } },
  baskets: { w: 1.8, est: 8, fn(g) { return basketStair(g, 'gondola', 'latex', { s: 0.95 }); } },
  lift: { w: 1.4, est: 14, big: true, fn(g) { return liftPiece(g, { metal: true, mastBalloon: 'latex' }); } },
  swing: { w: 1.4, est: 2, fn(g) { return swingPiece(g, 'swing', { slip: ICE }); } },
  bridge: { w: 1.4, est: 3, fn(g) {
    const K = g.K;
    const n = 7 + Math.floor(g.rnd() * 3), rise = g.R(1.6, 2.4);
    const br = ropeBridge(K, g.cur, g.dir, n, rise, 3.0, 'frost', { plank: { frost: true } });
    br.end.bal = g.hangBalloon(br.end, 'latex', 8.6, { s: 0.85 });
    g.P('bridge', br.planks, br.planks[0], br.planks[br.planks.length - 1]);
    g.P('deck', br.end);
    return { c: br.end, dir: g.dir };
  } },
  planks: { w: 1, est: 5, fn(g) { return plankPath(g); } },
};

// останки от планер: крило, корпус, хоризонтален стабилизатор, другото крило
function gliderWreck(g) {
  const K = g.K;
  let c = g.cur, d = g.dir;
  const parts = [
    { type: 'wing', hx: 0.85, hz: 3.0, hy: 0.12 },
    { type: 'fuselage', hx: 0.72, hz: 2.4, hy: 0.4 },
    { type: 'tailplane', hx: 0.7, hz: 1.5, hy: 0.1 },
    { type: 'wing', hx: 0.85, hz: 3.0, hy: 0.12, flip: true },
  ];
  for (const p of parts) {
    d += (g.rnd() - 0.5) * 40;
    c = K.next(c, d, g.gap(), g.rise(), { ...p });
    if (c.type === 'fuselage') c.bal = g.hangBalloon(c, 'latex', 8.0, { s: 0.75 });
    else c.hang = { auto: true, two: c.type === 'wing' };
    g.P(c.type, c);
  }
  // опашката (кил) стърчи от корпуса — само картина
  const deck = g.deck(c, d, 1.3, 0.8);
  g.P('deck', deck);
  return { c: deck, dir: d };
}

// ============================================================================
// ЗОНА 5 — Ръбът на стратосферата (по-тесни платформи, слънчеви панели, антени)
// ============================================================================
const Z5 = {
  panels: { w: 3, est: 6, fn(g) {
    let c = g.cur, d = g.dir;
    const n = 4 + Math.floor(g.rnd() * 2);
    for (let i = 0; i < n; i++) {
      d += (g.rnd() - 0.5) * 44;
      c = g.stepPlat(c, d);
      if (i === 1 || i === 3) { c.hang = null; c.bal = g.hangBalloon(c, 'latex', 7.4, { s: 0.62 }); }
      g.P('panel', c);
    }
    const deck = g.deck(c, d, 1.3, 0.8);
    g.P('deck', deck);
    return { c: deck, dir: d };
  } },
  mast: { w: 2, est: 11, fn(g) { return antennaMast(g); } },
  gondolas: { w: 2, est: 6, fn(g) { return bobRun(g, 'gondola', 'latex', 0.55, { bobK: 0.8 }); } },
  lift: { w: 1.4, est: 14, big: true, fn(g) { return liftPiece(g, { metal: true, mastBalloon: 'latex' }); } },
  baskets: { w: 1.4, est: 8, fn(g) { return basketStair(g, 'gondola', 'latex', { s: 1.0 }); } },
};

// антенна мачта: тесни стъпала около нея нагоре
function antennaMast(g) {
  const K = g.K;
  const from = g.cur;
  const dir = g.dir, u = U(dir);
  const turn = g.rnd() < 0.5 ? 1 : -1;
  const e = extentAlong(from, u.x, u.z);
  const R = 2.2;
  const cx = from.x + u.x * (e + 1.3 + 0.75 + R), cz = from.z + u.z * (e + 1.3 + 0.75 + R);
  const n = 8 + Math.floor(g.rnd() * 3), per = 0.95;
  let th = Math.atan2(from.z - cz, from.x - cx);
  const top0 = topOf(from);
  let last = null;
  for (let i = 0; i < n; i++) {
    if (i) th += turn * (2 * Math.PI) / 3.4;          // (първото стъпало е откъм идващия)
    const x = cx + Math.cos(th) * R, z = cz + Math.sin(th) * R;
    const tx = -Math.sin(th) * turn, tz = Math.cos(th) * turn;
    last = K.add({ type: 'step', shape: 'box', hx: 0.75, hz: 1.0, hy: 0.1, yaw: Math.atan2(tx, tz), x, z, top: top0 + per * (i + 1) });
    last.hang = { x: cx, y: last.y, z: cz, mast: true };
    g.P('step', last);
  }
  K.lines.push({ type: 'antenna', x: cx, z: cz, y0: top0 - 1.5, y1: top0 + per * n + 6 });
  K.balloons.push({ type: 'latex', x: cx, y: top0 + per * n + 6.5, z: cz, s: 0.7, pal: 0, follow: -1, phase: 1.1 });
  const ex = -Math.sin(th) * turn, ez = Math.cos(th) * turn;
  const outDir = Math.atan2(ez, ex) / D2R;
  const deck = g.deck(last, outDir, 1.3, 0.8);
  g.P('deck', deck);
  return { c: deck, dir: outDir };
}

const ZONE_PIECES = [Z1, Z2, Z3, Z4, Z5];

// ============================================================================
// страничен път до скрита сонда: рискови скокове встрани и обратно
// ============================================================================
function probeSide(g) {
  const K = g.K;
  const from = g.cur;
  const side = g.rnd() < 0.5 ? 1 : -1;
  const d0 = g.dir + 95 * side;
  let c = from;
  const alt = [{ ids: [from.id], type: from.type }];
  for (let i = 0; i < 2; i++) {
    c = K.next(c, d0 + (i ? -25 * side : 0), 1.75, 0.35, { type: 'perch', hx: 0.6, hz: 0.75, hy: 0.1 });
    c.hang = { auto: true };
    alt.push({ ids: [c.id], type: 'perch' });
  }
  K.probes.push({ x: c.x, y: topOf(c) + 0.7, z: c.z });
  // обратно по същите стъпки
  for (let i = alt.length - 2; i >= 0; i--) alt.push({ ...alt[i] });
  K.alts.push(alt);
  return true;
}

// ============================================================================
// главният цикъл
// ============================================================================
export function buildUpper(K, start, startDir) {
  const g = new Gen(K);
  g.cur = start;
  g.dir = startDir;
  const zones = SKY.ZONES.map((z) => z.y0);
  let nextCp = topOf(start) + SKY.CP_EVERY;
  let probeAt = topOf(start) + 25;
  let tries = 0;

  // limit: частта не бива да прескача входа на следващата зона
  const attempt = (fn, limit = Infinity, tag = '') => {
    const s = K.snapshot([g.cur]);
    const prevCur = g.cur, prevDir = g.dir;
    const res = fn(g);
    if (res && topOf(res.c) <= limit && K.fits(s)) { g.cur = res.c; g.dir = res.dir; return true; }
    if (K.debug) K.debug(tag, g.top, !res ? 'null' : topOf(res.c) > limit ? 'limit' : K.problemsSince(s, true)[0]);
    K.restore(s);
    g.cur = prevCur; g.dir = prevDir;
    return false;
  };

  while (g.top < SKY.SUMMIT - 14) {
    if (++tries > 4000) throw new Error('sky: course generation stuck at ' + g.top.toFixed(1));
    const t = g.top;
    const zNext = zones.find((y) => y > t + 0.01);
    const toZone = zNext !== undefined ? zNext - t : SKY.SUMMIT - t;

    // входът на нова зона: знаме и табела
    if (zNext !== undefined && toZone <= 1.0) {
      let ok = false;
      for (let k = 0; k < 24 && !ok; k++) {
        ok = attempt((g2) => {
          const d = g2.steer(g2.cur, (g2.rnd() - 0.5) * 70);
          const c = g2.deck(g2.cur, d, g2.gap(), Math.max(0.6, toZone + 0.05), { r: 3.3, dry: true });
          K.checkpoint(c);
          const u = U(d);
          K.signs.push({ x: c.x - u.z * (c.r - 0.9), z: c.z + u.x * (c.r - 0.9), top: topOf(c), yaw: Math.atan2(-u.x, -u.z) + Math.PI / 2, zone: skyZoneAt(topOf(c)) });
          g2.P('deck', c);
          return { c, dir: d };
        }, Infinity, 'entry');
      }
      if (!ok) throw new Error('sky: no room for the zone entry at ' + t.toFixed(1));
      nextCp = g.top + SKY.CP_EVERY;
      continue;
    }

    // знаме: площадката за почивка, на която сме, става знаме (суха)
    if (t >= nextCp && toZone > 10) {   // не точно под знамето на входа на зоната
      const c = g.cur;
      if (c.shape === 'cyl' && c.r >= 2.6 && c.kind === 'static' && !c.group) {
        K.checkpoint(c);
        delete c.slip;
        nextCp = g.top + SKY.CP_EVERY;
        continue;
      }
      let ok = false;
      for (let k = 0; k < 24 && !ok; k++) {
        ok = attempt((g2) => {
          const d = g2.steer(g2.cur, (g2.rnd() - 0.5) * 70);
          const c = g2.deck(g2.cur, d, g2.gap(), g2.rise(), { r: 3.2, dry: true });
          K.checkpoint(c);
          g2.P('deck', c);
          return { c, dir: d };
        }, Infinity, 'cp');
      }
      if (ok) { nextCp = g.top + SKY.CP_EVERY; continue; }
    }

    // скрита сонда встрани (рискови скокове)
    if (t >= probeAt && toZone > 8) {
      probeAt = t + 62 + g.rnd() * 10;
      if (attempt((g2) => (probeSide(g2) ? { c: g2.cur, dir: g2.dir } : null))) continue;
    }

    // обикновена част от зоната
    const lim = (zNext !== undefined ? zNext : SKY.SUMMIT) - 0.45;
    const Z = ZONE_PIECES[g.zone];
    const names = Object.keys(Z).filter((n) => n !== g.last && Z[n].est < toZone - 1.5 && !(Z[n].big && g.sinceBig < 3));
    let placed = false;
    if (names.length) {
      for (let k = 0; k < 10 && !placed; k++) {
        let tot = 0;
        for (const n of names) tot += Z[n].w;
        let r = g.rnd() * tot, name = names[0];
        for (const n of names) { r -= Z[n].w; if (r <= 0) { name = n; break; } }
        g.dir = g.steer(g.cur, (g.rnd() - 0.5) * 50);
        if (attempt(Z[name].fn.bind(Z[name]), lim, name)) {
          placed = true;
          g.last = name;
          g.sinceBig = Z[name].big ? 0 : g.sinceBig + 1;
        }
      }
    }
    if (placed) continue;
    // нищо голямо не се събира (или зоната свършва): една малка стъпка
    for (let k = 0; k < 30 && !placed; k++) {
      placed = attempt((g2) => {
        const d = g2.steer(g2.cur, (g2.rnd() - 0.5) * (40 + k * 6));
        const rise = Math.min(g2.rise(), Math.max(0.55, toZone - 1.0));
        const c = g2.stepPlat(g2.cur, d, { rise });
        g2.P(c.type, c);
        return { c, dir: d };
      }, lim);
    }
    if (!placed) throw new Error('sky: stuck at ' + t.toFixed(1));
  }
  return g;
}

// финалът: последните тесни стъпки и товарът на големия метеорологичен балон
export function buildFinale(K, g) {
  let goal = null;
  for (let k = 0; k < 40 && !goal; k++) {
    const s = K.snapshot([g.cur]);
    let c = g.cur, d = g.steer(c, (g.rnd() - 0.5) * 60);
    const need = SKY.SUMMIT - topOf(c);
    const n = Math.max(3, Math.ceil(need / 0.95));
    const per = need / (n + 1);
    for (let i = 0; i < n; i++) {
      d += (g.rnd() - 0.5) * 30;
      c = g.stepPlat(c, d, { rise: per });
      g.P(c.type, c);
    }
    const p = K.next(c, d, 1.3, per, { type: 'payload', hx: 1.35, hz: 1.35, hy: 0.4 });
    p.kind = 'goal';
    p.pattern = PAT.GOAL;
    // огромен метеорологичен балон: товарът виси на 7 м под него
    const b = K.balloon(p, 'latex', 7.0, { s: 2.1, finale: true });
    p.bal = b;
    g.P('goal', p);
    if (K.fits(s)) goal = p;
    else K.restore(s);
  }
  if (!goal) throw new Error('sky: no room for the finale');
  return goal;
}
