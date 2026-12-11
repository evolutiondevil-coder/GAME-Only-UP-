// „НЕБЕСЕН ПЪТ“ — основата на трасето: списъците с всичко, което е на
// картата, и проверката, че нищо не влиза едно в друго и над всяка платформа
// има място за скок. Генераторът (skyLevel.js и skyPieces.js) слага части
// една след друга; ако нова част не се събира, тя се маха (restore) и се
// опитва друга.
//
// Посоките са в градуси: 0° е по +x, 90° е по +z.
// gap е празното място между ръбовете на две платформи, rise — с колко е по-висока следващата.
import { collider, extentAlong } from '../level.js';
import { PAT } from '../config.js';
import { skyZoneAt } from './skyConfig.js';

export const D2R = Math.PI / 180;
export const HEADROOM = 2.3;
export const JUMP_ROOM = 3.4;   // герой (1.75) + скок над платформа: тук не бива да има балон

// списъците, които частите пълнят (за snapshot/restore)
const LISTS = ['cols', 'path', 'alts', 'checkpoints', 'fields', 'balloons', 'ropes', 'softClouds', 'probes', 'signs', 'lines',
  'bridges', 'airships', 'fans', 'rods', 'winds', 'props', 'obstacles'];

export class Course {
  constructor() {
    this.cols = [];
    this.path = [];
    this.alts = [];          // странични пътеки (тестват се отделно): масиви от стъпки
    this.checkpoints = [];
    this.fields = [];        // термики: колони въздух, които те издигат
    this.balloons = [];      // балоните (само картина)
    this.ropes = [];         // свободни въжета (само картина): { a, b }
    this.softClouds = [];    // меки облаци — минаваш през тях
    this.probes = [];        // изгубени метеорологични сонди
    this.signs = [];         // табели на зоните
    this.lines = [];         // въжени линии, релси, мачти (само картина)
    this.bridges = [];       // въжените мостове (парапетите са картина)
    this.airships = [];      // дирижаблите: { x, y, z, yaw, s } (y е оста на корпуса)
    this.fans = [];          // перки, които се въртят (опасни при допир)
    this.rods = [];          // гръмоотводи (светкавиците удрят там)
    this.winds = [];         // постоянни ветрови течения: кутии с посока
    this.props = [];         // неподвижни неща без опора за стъпване (опашка на планер, антени...)
    this.obstacles = [];     // кълба, в които не бива да влиза нищо (корпусите на дирижаблите)
    this.riskyLadder = [];
  }

  // нова платформа (y е центърът; top/hy я определят)
  add(o) {
    const top = o.top;
    const hy = o.hy || 0.2;
    const c = collider({ ...o, y: top - hy, hy, zone: skyZoneAt(top) });
    delete c.top;
    c.id = this.cols.length;
    if (c.kind === 'checkpoint') c.pattern = PAT.CHECK;
    this.cols.push(c);
    return c;
  }

  // следващата платформа от `from` в посока dir (градуси)
  next(from, dir, gap, rise, o) {
    const ux = Math.cos(dir * D2R), uz = Math.sin(dir * D2R);
    const shape = o.r ? 'cyl' : 'box';
    // кутиите са обърнати с дългата си страна (hz) по посоката на движение
    const yaw = o.yaw !== undefined ? o.yaw : Math.atan2(ux, uz);
    const tmp = { shape, r: o.r || 1, hx: o.hx || 1, hz: o.hz || 1, yaw, x: 0, z: 0 };
    const d = extentAlong(from, ux, uz) + gap + extentAlong(tmp, ux, uz);
    return this.add({ shape, yaw, ...o, x: from.x + ux * d, z: from.z + uz * d, top: from.y + from.hy + rise });
  }

  // една стъпка на пътя (ids: всички платформи на стъпката)
  step(type, list, entry, exit) {
    const ids = list.map((c) => c.id);
    const s = { ids, type };
    if (entry !== undefined) s.entry = entry.id;
    if (exit !== undefined) s.exit = exit.id;
    this.path.push(s);
    return s;
  }

  checkpoint(c) {
    c.kind = 'checkpoint';
    c.pattern = PAT.CHECK;
    c.cp = this.checkpoints.length;
    this.checkpoints.push({ id: c.id, x: c.x, y: c.y + c.hy, z: c.z, zone: c.zone, nx: c.x + 1, nz: c.z });
    return c;
  }

  // балон над платформа: въжетата слизат от товарния пръстен до ъглите ѝ
  balloon(c, type, h, extra = {}) {
    const b = { type, x: c.x, y: c.y + c.hy + h, z: c.z, s: 1, pal: this.balloons.length % 5, follow: c.dynamic ? c.id : -1, phase: this.balloons.length * 1.7, ...extra };
    if (b.follow >= 0) { b.dx = b.x - c.x; b.dy = b.y - c.y; b.dz = b.z - c.z; }
    this.balloons.push(b);
    c.hang = { x: b.x, y: b.y, z: b.z };
    return b;
  }

  // ---------------------------------------------------------------- опит и връщане назад
  snapshot(keep = []) {
    const s = { n: {}, hangs: keep.map((c) => [c, c.hang ? { ...c.hang } : null, c.kind, c.cp]) };
    for (const k of LISTS) s.n[k] = this[k].length;
    s.risky = this.riskyLadder.length;
    return s;
  }
  restore(s) {
    for (const k of LISTS) this[k].length = s.n[k];
    this.riskyLadder.length = s.risky;
    for (const [c, h, kind, cp] of s.hangs) { c.hang = h; c.kind = kind; c.cp = cp; }
  }

  // всичко, добавено след snapshot s, събира ли се с останалото?
  fits(s) {
    return this.problemsSince(s, true).length === 0;
  }

  // проблемите на новите неща (след s); quick: спира на първия
  problemsSince(s, quick = false) {
    const errs = [];
    const all = this.cols;
    const c0 = s ? s.n.cols : 0, b0 = s ? s.n.balloons : 0, f0 = s ? s.n.fields : 0, o0 = s ? s.n.obstacles : 0;
    const solid = (c) => c.solid && c.kind !== 'lift';
    // (обхватите на платформите се смятат веднъж: след като частта е готова, те не се менят)
    const Y = this._yr || (this._yr = []), R = this._re || (this._re = []);
    Y.length = Math.min(Y.length, c0); R.length = Math.min(R.length, c0);
    for (let i = Y.length; i < all.length; i++) { Y.push(yRange(all[i])); R.push(reachOf(all[i])); }
    // платформа срещу платформа
    for (let i = c0; i < all.length; i++) {
      const a = all[i];
      if (!solid(a)) continue;
      for (let j = 0; j < all.length; j++) {
        if (j === i || (j >= c0 && j < i)) continue;          // новите двойки — веднъж
        const b = all[j];
        if (!solid(b) || (a.group && a.group === b.group)) continue;
        const A = Y[i], B = Y[j];
        if (A[0] > B[1] + HEADROOM + 0.1 || B[0] > A[1] + HEADROOM + 0.1) continue;
        const ra = R[i], rb = R[j];
        if (Math.hypot(ra.x - rb.x, ra.z - rb.z) > ra.r + rb.r + 0.5) continue;
        const [lo, hi] = A[0] < B[0] ? [a, b] : [b, a];
        const L = lo === a ? A : B, H = lo === a ? B : A;
        const sep = sepXZ(a, b);
        if (L[1] > H[0] + 0.01) {
          if (sep < 0.02) errs.push(`overlap #${a.id}(${a.type}) #${b.id}(${b.type}) sep=${sep.toFixed(2)}`);
        } else if (H[0] - L[1] < HEADROOM && sep < 0.25 && !(hi.stepUp && H[1] - L[1] <= hi.stepUp)) {   // (стъпало, на което се стъпва: не е таван)
          errs.push(`headroom #${lo.id}(${lo.type}) under #${hi.id}(${hi.type}) gap=${(H[0] - L[1]).toFixed(2)} sep=${sep.toFixed(2)}`);
        }
        if (quick && errs.length) return errs;
      }
    }
    // балоните и кълбата-препятствия (корпусите) не закриват платформи
    const spheres = this.balloons.map((bl, k) => ({ e: envelopeOf(bl), k, bl, isNew: k >= b0 }));
    this.obstacles.forEach((o, k) => spheres.push({ e: o, k: 'o' + k, bl: { follow: -1, on: o.on }, isNew: k >= o0, grp: o.grp }));
    const owns = (bl, c) => bl.follow === c.id || bl.on === c.id || (Array.isArray(bl.on) && bl.on.includes(c.id));
    for (const S of spheres) {
      const e = S.e;
      // новите кълба — срещу всички платформи; старите — само срещу новите
      for (let i = S.isNew ? 0 : c0; i < all.length; i++) {
        const c = all[i];
        if (!solid(c) || owns(S.bl, c)) continue;
        const [y0, y1] = Y[i];
        if (y0 > e.y + e.r + 0.6 || y1 + JUMP_ROOM < e.y - e.r - 0.6) continue;
        const rc = R[i];
        if (Math.hypot(rc.x - e.x, rc.z - e.z) > rc.r + e.r + 0.7) continue;
        const d = Math.max(0, sepPoint(c, e.x, e.z) - wobble(c) - (c.kind === 'pendulum' ? c.len * Math.sin(c.amp) : 0));
        const dy = Math.max(0, y0 - e.y, e.y - y1);
        if (d * d + dy * dy < (e.r + 0.6) * (e.r + 0.6)) errs.push(`balloon ${S.k} over #${c.id}(${c.type})`);
        const dj = Math.max(0, y0 - e.y, e.y - (y1 + JUMP_ROOM));
        if (d * d + dj * dj < (e.r + 0.3) * (e.r + 0.3)) errs.push(`balloon ${S.k} low over #${c.id}(${c.type}) by ${(e.r + 0.3 - Math.hypot(d, dj)).toFixed(2)}`);
        if (quick && errs.length) return errs;
      }
      // термиците: героят се издига покрай балона, без да го докосва
      for (let fi = S.isNew ? 0 : f0; fi < this.fields.length; fi++) {
        const f = this.fields[fi];
        if (e.y + e.r < f.fy0 || e.y - e.r > f.fy1 + JUMP_ROOM) continue;
        const clear = Math.hypot(e.x - f.x, e.z - f.z) - e.r - f.fr;
        if (clear < 1.2) errs.push(`balloon ${S.k} by the thermal: clear ${clear.toFixed(2)}`);
      }
      if (quick && errs.length) return errs;
      // балон до балон (и до корпус): всяко ново кълбо срещу всички останали
      if (!S.isNew) continue;
      for (const T of spheres) {
        if (T === S || (T.isNew && spheres.indexOf(T) < spheres.indexOf(S))) continue;
        if (S.grp !== undefined && S.grp === T.grp) continue;          // части на един и същ дирижабъл
        const b = T.e;
        if (Math.hypot(e.x - b.x, e.y - b.y, e.z - b.z) < e.r + b.r + 0.4) errs.push(`balloon ${S.k} touches balloon ${T.k}`);
        if (quick && errs.length) return errs;
      }
    }
    return errs;
  }
}

// от каква до каква височина стига една платформа (с движението ѝ)
export function yRange(c) {
  let y0 = c.y - c.hy, y1 = c.y + c.hy;
  if (c.kind === 'elevator' || c.kind === 'mover') { y0 = Math.min(c.ay, c.by) - c.hy; y1 = Math.max(c.ay, c.by) + c.hy; }
  if (c.kind === 'bob') { y0 -= c.bobY; y1 += c.bobY; }
  if (c.kind === 'pendulum') y1 += c.len * (1 - Math.cos(c.amp));
  return [y0, y1];
}
// местата, през които минава една платформа (за проверката)
function poses(c) {
  if (c.kind === 'mover') {
    const out = [];
    const n = Math.max(6, Math.ceil(Math.hypot(c.bx - c.ax, c.bz - c.az) / 1.5));
    for (let k = 0; k <= n; k++) { const t = k / n; out.push({ x: c.ax + (c.bx - c.ax) * t, z: c.az + (c.bz - c.az) * t }); }
    return out;
  }
  if (c.kind === 'pendulum') {
    const s = Math.sin(c.amp) * c.len;
    return [-1, -0.5, 0, 0.5, 1].map((k) => ({ x: c.ox + c.wnx * s * k, z: c.oz + c.wnz * s * k }));
  }
  return [{ x: c.x, z: c.z }];
}
// малкото поклащане се смята като по-дебел ръб
const wobble = (c) => (c.kind === 'bob' ? c.bobA : c.kind === 'sway' ? c.swayA : 0);
// най-малкото разстояние между отпечатъците на две платформи (отрицателно: застъпват се)
export function sepXZ(a, b) {
  let best = Infinity;
  for (const pa of poses(a)) for (const pb of poses(b)) {
    best = Math.min(best, sepShapes({ ...a, x: pa.x, z: pa.z }, { ...b, x: pb.x, z: pb.z }));
  }
  return best - wobble(a) - wobble(b);
}
// разстояние от точка до отпечатъка (отрицателно: точката е вътре)
export function sepPoint(c, x, z) {
  if (c.kind === 'mover') {
    let best = Infinity;
    for (const p of poses(c)) best = Math.min(best, sepPoint({ ...c, kind: 'static', x: p.x, z: p.z }, x, z));
    return best;
  }
  if (c.shape === 'cyl') return Math.hypot(x - c.x, z - c.z) - c.r;
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), dx = x - c.x, dz = z - c.z;
  const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
  const ex = Math.max(0, Math.abs(lx) - c.hx), ez = Math.max(0, Math.abs(lz) - c.hz);
  if (ex > 0 || ez > 0) return Math.hypot(ex, ez);
  return -Math.min(c.hx - Math.abs(lx), c.hz - Math.abs(lz));
}
function sepShapes(a, b) {
  if (a.shape === 'cyl' && b.shape === 'cyl') return Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
  if (a.shape === 'cyl') return sepPoint({ ...b, kind: 'static' }, a.x, a.z) - a.r;
  if (b.shape === 'cyl') return sepPoint({ ...a, kind: 'static' }, b.x, b.z) - b.r;
  // две кутии: най-голямата празнина по разделящите оси
  let best = -Infinity;
  for (const s of [a, b]) {
    const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    for (const [ax, az] of [[cs, -sn], [sn, cs]]) {
      const pa = proj(a, ax, az), pb = proj(b, ax, az);
      best = Math.max(best, pb[0] - pa[1], pa[0] - pb[1]);
    }
  }
  return best;
}
// проекция на кутия върху ос: [от, до]
function proj(s, ax, az) {
  const c = s.x * ax + s.z * az;
  const cs = Math.cos(s.yaw), sn = Math.sin(s.yaw);
  const r = Math.abs(s.hx * (cs * ax - sn * az)) + Math.abs(s.hz * (sn * ax + cs * az));
  return [c - r, c + r];
}
// докъде стига една платформа (с движението ѝ) — за бързото отсяване и за капсулите
export function reachOf(c) {
  if (c.kind === 'mover' || c.kind === 'elevator') {
    return { x: (c.ax + c.bx) / 2, z: (c.az + c.bz) / 2, r: Math.hypot(c.bx - c.ax, c.bz - c.az) / 2 + c.br };
  }
  if (c.kind === 'pendulum') return { x: c.ox, z: c.oz, r: c.br + c.len * Math.sin(c.amp) };
  return { x: c.x, z: c.z, r: c.br + wobble(c) };
}
// обвивката на балона като кълбо (за проверката)
export function envelopeOf(b) {
  const s = b.s || 1;
  if (b.type === 'gas') return { x: b.x, y: b.y + 1.0 + 4.2 * s, z: b.z, r: 4.2 * s };
  if (b.type === 'latex') return { x: b.x, y: b.y + 1.2 + 5.0 * s, z: b.z, r: 5.0 * s };
  return { x: b.x, y: b.y + 1.3 + 6.0 * s, z: b.z, r: 4.5 * s };
}

// ============================================================================
// общи части
// ============================================================================

// въжен мост от ръба на `from` в посока dir: n дъски, издига се с rise
// и свършва на площадка с радиус endR
export function ropeBridge(K, from, dir, n, rise, endR, endType, endOpts = {}) {
  const ux = Math.cos(dir * D2R), uz = Math.sin(dir * D2R);
  const yaw = Math.atan2(ux, uz);
  const top0 = from.y + from.hy;
  const e0 = extentAlong(from, ux, uz);
  const STEP = 1.0, SAG = 0.55, group = 'bridge' + K.cols.length;
  const planks = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const d = e0 + 0.03 + STEP * (i + 0.5);
    const top = top0 + rise * t - SAG * Math.sin(Math.PI * t);
    const c = K.add({
      type: 'bridge', shape: 'box', hx: 0.82, hz: 0.47, yaw, x: from.x + ux * d, z: from.z + uz * d, top, hy: 0.06,
      kind: 'sway', dynamic: true, swayA: 0.1 * Math.sin(Math.PI * t), omega: 1.15, phase: i * 0.22, group, ...(endOpts.plank || {}),
    });
    c.ax = c.x; c.ay = c.y; c.az = c.z; c.wnx = -uz; c.wnz = ux;
    planks.push(c);
  }
  const L = e0 + 0.03 + STEP * n + 0.03 + endR;
  const end = K.add({ type: endType, shape: 'cyl', r: endR, x: from.x + ux * L, z: from.z + uz * L, top: top0 + rise, ...(endOpts.end || {}) });
  K.bridges.push({ from: from.id, to: end.id, planks: planks.map((p) => p.id), dir, n });
  return { planks, end };
}

// По въжените мостове се върви, без да се скача: всяка дъска е най-много M над
// предишната (провисването свършва в равна рампа към площадката в края), а
// дъските и площадката в края се изкачват сами с малко по-високо стъпало.
// Прави се, след като трасето е готово, за да не се мести нищо друго по картата.
export function walkableBridges(K) {
  for (const b of K.bridges) {
    const from = K.cols[b.from], to = K.cols[b.to], planks = b.planks.map((id) => K.cols[id]);
    const top0 = from.y + from.hy, end = to.y + to.hy, n = planks.length;
    const M = Math.max(0.26, (end - top0) / (n + 1) + 0.01), stepUp = Math.max(0.4, M + 0.1);
    for (let i = n - 1, up = end; i >= 0; i--) {
      const c = planks[i], top = Math.max(c.y + c.hy, up - M);
      c.y = c.ay = c.baseY = top - c.hy;
      c.stepUp = stepUp;
      up = top;
    }
    to.stepUp = Math.max(to.stepUp || 0, stepUp);
  }
}

// стълба от кошници по дъга около въже от товарен балон.
// turn: +1 наляво, -1 надясно; R: радиус на дъгата; loadH: височина на товарния пръстен над първата кошница
export function basketSpiral(K, from, dir, n, rise, R, turn, btype, loadH, extra = {}) {
  const ux = Math.cos(dir * D2R), uz = Math.sin(dir * D2R);
  const size = extra.size || 1;
  const hw = 1.0 * size;
  const opts = { type: 'basket', hx: hw, hz: hw, hy: 0.55, ...(extra.opts || {}) };
  const first = K.next(from, dir, 1.3, rise, opts);
  // центърът на дъгата е встрани от първата кошница
  const nx = -uz * turn, nz = ux * turn;
  const ox = first.x + nx * R, oz = first.z + nz * R;
  const chord = 2 * hw + 1.25;
  const step = 2 * Math.asin(Math.min(1, chord / 2 / R));
  let a = Math.atan2(first.z - oz, first.x - ox);
  const baskets = [first];
  let last = first;
  for (let i = 1; i < n; i++) {
    a += step * turn;
    const x = ox + Math.cos(a) * R, z = oz + Math.sin(a) * R;
    const tx = -Math.sin(a) * turn, tz = Math.cos(a) * turn;
    last = K.add({ ...opts, shape: 'box', yaw: Math.atan2(tx, tz), x, z, top: last.y + last.hy + rise });
    baskets.push(last);
  }
  const loadY = first.y + first.hy + loadH;
  for (const b of baskets) b.hang = { x: ox, y: loadY, z: oz, single: true };
  K.balloons.push({ type: btype, x: ox, y: loadY, z: oz, s: extra.s || 1.15, pal: K.balloons.length % 5, follow: -1, phase: K.balloons.length * 1.7, ...(extra.balloon || {}) });
  const load = { x: ox, y: loadY, z: oz };
  // посока на излизане: по допирателната след последната кошница
  const ex = -Math.sin(a) * turn, ez = Math.cos(a) * turn;
  return { baskets, last, load, exitDir: Math.atan2(ez, ex) / D2R };
}

// граници на платформа за капсулите (като в level.js, с движението)
export function boundOf(c) {
  const r = reachOf(c);
  let y0 = c.y - c.hy, y1 = c.y + c.hy;
  if (c.kind === 'elevator') { y0 = Math.min(c.ay, c.by) - c.hy; y1 = Math.max(c.ay, c.by) + c.hy; }
  return { x: r.x, z: r.z, r: r.r, y0, y1: y1 + 2.4 };
}
