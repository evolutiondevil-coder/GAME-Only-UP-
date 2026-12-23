// „НЕБЕСЕН ПЪТ“ — трасето. За разлика от кулата то не е случайно: всяка част
// е подредена на ръка, за да има обучение, почивки, две пътеки на ключовите
// места и скрити сонди. Всичко се държи на нещо истинско: на балони, въжета,
// макари и скали — нищо не виси във въздуха без опора.
//
// Посоките са в градуси: 0° е по +x, 90° е по +z.
// gap е празното място между ръбовете на две платформи, rise — с колко е по-висока следващата.
import { PAT } from '../config.js';
import { SKY, skyZoneAt } from './skyConfig.js';
import { Course, D2R, ropeBridge, basketSpiral, boundOf, envelopeOf, walkableBridges } from './skyCourse.js';
import { buildUpper, buildFinale, airshipObstacles } from './skyPieces.js';
import { collider } from '../level.js';
import { attachSkyPosts, bridgeRails, counterweights, propSolids } from './skyPosts.js';
import { routeRopes } from './skyRopes.js';

export { envelopeOf };

// видове платформи, на които могат да стоят капсулите с бонуси
export const SKY_STATIC = new Set(['deck', 'crate', 'basket', 'spire', 'plank', 'dock', 'grate', 'frost', 'alu', 'hulldeck']);

// ============================================================================
// Зона 1 — ОБЛАЧНАТА БАЗА: светла и спокойна, учи на всичко по малко.
// ============================================================================
function zone1(K) {
  const P = (type, c, e, x) => K.step(type, Array.isArray(c) ? c : [c], e, x);

  // --- върхът: метеостанция на скала над морето от облаци (старт, знаме 0)
  const summit = K.add({ type: 'summit', shape: 'cyl', r: 6.0, x: 0, z: 0, top: 0, hy: 3.0 });
  K.checkpoint(summit);
  P('summit', summit);
  K.signs.push({ x: -3.2, z: 3.6, top: 0, yaw: -0.6, zone: 0 });

  // --- каменни зъбери по билото: първите лесни скокове
  let c = summit;
  const spires = [[0, 1.3, 0.5, 1.6], [12, 1.4, 0.8, 1.5], [24, 1.5, 0.9, 1.5], [36, 1.6, 0.9, 1.45]];
  for (const [dir, gap, rise, r] of spires) {
    c = K.next(c, dir, gap, rise, { type: 'spire', r, hy: 3.5 });
    P('spire', c);
  }

  // --- първият балон: дървена площадка под балон с горещ въздух
  const deckA = K.next(c, 52, 1.6, 0.8, { type: 'deck', r: 3.0 });
  K.balloon(deckA, 'hot', 8.5);
  P('deck', deckA);

  // --- въжен мост (дъските се люлеят леко) до площадка под газов балон
  const bridge1 = ropeBridge(K, deckA, 86, 8, 1.6, 2.8, 'deck');
  K.balloon(bridge1.end, 'gas', 10.0);   // (по-високо: дъските и сандъците отдолу имат място за скок)
  P('bridge', bridge1.planks, bridge1.planks[0], bridge1.planks[bridge1.planks.length - 1]);
  P('deck', bridge1.end);

  // --- стълба от кошници, окачени на товарен балон
  const st = basketSpiral(K, bridge1.end, 112, 6, 1.0, 4.6, +1, 'gas', 19.5);
  for (const b of st.baskets) P('basket', b);

  // --- площадка за почивка под балон
  const deckC = K.next(st.last, st.exitDir, 1.3, 1.0, { type: 'deck', r: 2.7 });
  deckC.hang = { ...st.load };    // виси на същия товарен балон като кошниците
  P('deck', deckC);

  // --- първите падащи дъски: под тях е опъната мрежа, която те хваща
  let dirE = st.exitDir + 40;
  const drops = [];
  c = deckC;
  for (let i = 0; i < 3; i++) {
    c = K.next(c, dirE, 1.25, 0.55, { type: 'drop', kind: 'crumble', hx: 0.8, hz: 1.25, dynamic: true, crDelay: SKY.CRUMBLE.DELAY, crBack: SKY.CRUMBLE.BACK, pattern: PAT.CRUMBLE });
    c.hang = { auto: true, two: true };   // две протрити въжета: при падане се скъсват
    drops.push(c);
    P('drop', c);
  }
  const deckD = K.next(c, dirE + 10, 1.3, 0.55, { type: 'deck', r: 2.8 });
  K.balloon(deckD, 'hot', 8.5);
  P('deck', deckD);
  // мрежата под дъските и пътят обратно нагоре (странична пътека)
  const mid = drops[1];
  const net = K.add({ type: 'net', shape: 'box', hx: 2.6, hz: 4.4, yaw: mid.yaw, x: mid.x, z: mid.z, top: mid.y + mid.hy - 4.6, hy: 0.12 });
  const nu = { x: Math.cos(dirE * D2R), z: Math.sin(dirE * D2R) }, nl = { x: -nu.z, z: nu.x };
  const atC = (u, l) => ({ x: deckC.x + nu.x * u + nl.x * l, z: deckC.z + nu.z * u + nl.z * l });
  const box2 = (p, top) => K.add({ type: 'crate', shape: 'box', hx: 1.0, hz: 1.0, hy: 0.5, yaw: mid.yaw, x: p.x, z: p.z, top });
  const netTop = net.y + net.hy;
  const back1 = box2(atC(8.0, 4.8), netTop + 0.9);
  const back2 = box2(atC(5.0, 5.2), netTop + 1.8);
  const back3 = box2(atC(2.0, 5.0), netTop + 2.7);
  // (сандъчетата и мрежата висят на най-близкия балон над тях: светът ги свързва с въжета)
  for (const b of [net, back1, back2, back3]) b.hang = { auto: true };
  K.alts.push([{ ids: [net.id], type: 'net' }, { ids: [back1.id], type: 'crate' }, { ids: [back2.id], type: 'crate' }, { ids: [back3.id], type: 'crate' }, { ids: [deckC.id], type: 'deck' }]);

  // --- свободни балони: кошниците леко се поклащат
  let dirF = dirE + 25;
  c = deckD;
  for (let i = 0; i < 5; i++) {
    dirF += i % 2 ? -18 : 26;
    c = K.next(c, dirF, 1.35, 0.95, { type: 'basket', hx: 1.0, hz: 1.0, hy: 0.55, kind: 'bob', dynamic: true, rest: true, bobA: SKY.BOB.A, bobY: SKY.BOB.Y, period: SKY.BOB.PERIOD + i * 0.7, phase: i * 1.9 });
    c.ax = c.x; c.ay = c.y; c.az = c.z;
    K.balloon(c, 'hot', i % 2 ? 8.6 : 2.6, { s: 0.62 });   // въжета с различна дължина: балоните не се допират
    P('basket', c);
  }

  // --- станцията на макарата (разклонение)
  const deckE = K.next(c, dirF + 20, 1.4, 0.8, { type: 'deck', r: 3.0 });
  P('deck', deckE);
  const topE = deckE.y + deckE.hy;
  const RISE_LIFT = 11.0;
  // безопасно: асансьор на макара (бавен, чакаш го)
  const dirG = dirF + 70;
  const ug = { x: Math.cos(dirG * D2R), z: Math.sin(dirG * D2R) };
  const lift = K.add({
    type: 'liftcage', shape: 'box', hx: 1.2, hz: 1.2, yaw: Math.atan2(ug.x, ug.z), kind: 'elevator', dynamic: true,
    x: deckE.x + ug.x * (3.0 + 0.3 + 1.2), z: deckE.z + ug.z * (3.0 + 0.3 + 1.2), top: topE, hy: 0.2, period: SKY.LIFT.PERIOD, phase: 0,
  });
  lift.ax = lift.x; lift.ay = lift.y; lift.az = lift.z; lift.bx = lift.x; lift.by = lift.y + RISE_LIFT; lift.bz = lift.z;
  lift.hang = { cable: true };
  const deckF = K.next({ ...lift, y: lift.by }, dirG, 0.35, 0.8, { type: 'deck', r: 3.3 });
  K.checkpoint(deckF);    // знаме 1: средата на зоната
  const balF = K.balloon(deckF, 'gas', 8.0, { s: 0.8 });   // (по-малък: термикът минава покрай него)
  deckE.hang = { x: balF.x, y: balF.y, z: balF.z };   // площадката на макарата виси на същия балон
  P('lift', lift);
  P('deck', deckF);
  K.lines.push({ type: 'hoist', x: lift.x, z: lift.z, y0: topE - 30, y1: lift.by + lift.hy + 10.5, cage: lift.id });
  // рисковано, но по-бързо: тесни дъски около висящо въже, по-високи стъпки
  {
    const vg = { x: -ug.z, z: ug.x };                 // наляво от пътя E → F
    const cx = deckE.x + ug.x * 4.7 - vg.x * 5.6, cz = deckE.z + ug.z * 4.7 - vg.z * 5.6;
    const R = 2.0, n = 9, per = (deckF.y + deckF.hy - topE) / (n + 1);
    let th = Math.atan2(deckE.z - cz, deckE.x - cx);
    const alt = [{ ids: [deckE.id], type: 'deck' }];
    const ids = [];
    for (let i = 0; i < n; i++) {
      // посоката на въртене: обратно на часовника, ако гледаме отгоре (+x → +z)
      const x = cx + Math.cos(th) * R, z = cz + Math.sin(th) * R;
      const tx = -Math.sin(th), tz = Math.cos(th);
      const a = K.add({ type: 'plank', shape: 'box', hx: 0.7, hz: 1.05, hy: 0.12, yaw: Math.atan2(tx, tz), x, z, top: topE + per * (i + 1) });
      a.hang = { x: cx, y: a.y, z: cz, mast: true };   // закрепена за въжето в средата
      alt.push({ ids: [a.id], type: 'plank' });
      ids.push(a.id);
      th += (2 * Math.PI) / 3;
    }
    alt.push({ ids: [deckF.id], type: 'deck' });
    K.alts.push(alt);
    K.riskyLadder = ids;
    K.lines.push({ type: 'mast', x: cx, z: cz, y0: topE - 1.5, y1: topE + per * n + 9 });
    K.balloons.push({ type: 'gas', x: cx, y: topE + per * n + 9, z: cz, s: 0.62, pal: 3, follow: -1, phase: 2.2 });
  }

  // --- термик: колона топъл въздух те вдига до горната площадка
  const dirH = dirG + 60;
  const uh = { x: Math.cos(dirH * D2R), z: Math.sin(dirH * D2R) };
  const tR = SKY.THERMAL.R, topF = deckF.y + deckF.hy;
  const tx = deckF.x + uh.x * (3.3 + 1.5 + tR), tz = deckF.z + uh.z * (3.3 + 1.5 + tR);
  const RISE_T = 12.5;
  const therm = K.add({ type: 'thermal', kind: 'lift', shape: 'cyl', r: tR, x: tx, z: tz, top: topF - 0.6, hy: 0.1, solid: false, render: false });
  K.fields.push({ id: therm.id, x: tx, z: tz, fr: tR, fy0: topF - 9, fy1: topF + RISE_T });
  P('thermal', therm);
  const deckG = K.add({ type: 'deck', shape: 'cyl', r: 3.0, x: tx + uh.x * (tR + 0.55 + 3.0), z: tz + uh.z * (tR + 0.55 + 3.0), top: topF + RISE_T - 0.55 });
  K.balloon(deckG, 'hot', 8.5);
  P('deck', deckG);

  // --- мек облак: изглежда като стъпало, но минаваш през него. Под него —
  // мрежа с първата сонда и пътечка обратно нагоре.
  const dirI = dirH + 50;
  const ui = { x: Math.cos(dirI * D2R), z: Math.sin(dirI * D2R) };
  const topG = deckG.y + deckG.hy;
  const cloudC = { x: deckG.x + ui.x * (3.0 + 1.6 + 2.2), z: deckG.z + ui.z * (3.0 + 1.6 + 2.2) };
  K.softClouds.push({ x: cloudC.x, y: topG + 0.3, z: cloudC.z, r: 2.4 });
  const left = { x: -ui.z, z: ui.x };
  const at = (u, l) => ({ x: deckG.x + ui.x * u + left.x * l, z: deckG.z + ui.z * u + left.z * l });
  const net2 = K.add({ type: 'net', shape: 'box', hx: 2.4, hz: 2.4, yaw: Math.atan2(ui.x, ui.z), x: cloudC.x, z: cloudC.z, top: topG - 4.0, hy: 0.12 });
  K.probes.push({ x: net2.x + ui.x * 0.8, y: net2.y + net2.hy + 0.7, z: net2.z + ui.z * 0.8 });
  // главният път заобикаля облака по дъски
  let p = deckG;
  const planks = [];
  for (const [d, rise] of [[dirI - 58, 0.7], [dirI - 20, 0.7], [dirI + 22, 0.7]]) {
    p = K.next(p, d, 1.2, rise, { type: 'plank', hx: 0.95, hz: 1.2, hy: 0.15 });
    p.hang = { auto: true };
    planks.push(p);
    P('plank', p);
  }
  // от мрежата обратно: две сандъчета на въжета до първата дъска
  const crate = (p, top) => K.add({ type: 'crate', shape: 'box', hx: 0.95, hz: 0.95, hy: 0.5, yaw: net2.yaw, x: p.x, z: p.z, top });
  const nb1 = crate(at(7.0, 4.35), topG - 3.0);
  const nb2 = crate(at(4.0, 5.3), topG - 2.0);
  const nb3 = crate(at(1.0, 5.4), topG - 1.0);
  for (const b of [net2, nb1, nb2, nb3]) b.hang = { auto: true };
  K.alts.push([{ ids: [net2.id], type: 'net' }, { ids: [nb1.id], type: 'crate' }, { ids: [nb2.id], type: 'crate' }, { ids: [nb3.id], type: 'crate' }, { ids: [deckG.id], type: 'deck' }]);

  const deckH = K.next(p, dirI + 40, 1.3, 0.7, { type: 'deck', r: 2.8 });
  K.balloon(deckH, 'gas', 7.5, { s: 0.9 });
  P('deck', deckH);

  // --- палет на макара по въжена линия до следващата площадка
  const dirJ = dirI + 70;
  const uj = { x: Math.cos(dirJ * D2R), z: Math.sin(dirJ * D2R) };
  const topH = deckH.y + deckH.hy;
  const SPAN = 7.0;
  const ax0 = deckH.x + uj.x * (2.8 + 0.35 + 1.15), az0 = deckH.z + uj.z * (2.8 + 0.35 + 1.15);
  const pallet = K.add({
    type: 'pallet', shape: 'box', hx: 1.15, hz: 1.15, yaw: Math.atan2(uj.x, uj.z), kind: 'mover', dynamic: true,
    x: ax0, z: az0, top: topH, hy: 0.15, period: SKY.PULLEY.PERIOD, phase: 0,
  });
  pallet.ax = ax0; pallet.ay = pallet.y; pallet.az = az0;
  pallet.bx = ax0 + uj.x * SPAN; pallet.by = pallet.y; pallet.bz = az0 + uj.z * SPAN;
  const lineY = topH + 7.2;              // въжената линия, по която се движи макарата
  pallet.hang = { trolley: true, y: lineY };
  P('pallet', pallet);
  const deckI = K.add({ type: 'deck', shape: 'cyl', r: 2.8, x: pallet.bx + uj.x * (1.15 + 0.35 + 2.8), z: pallet.bz + uj.z * (1.15 + 0.35 + 2.8), top: topH });
  const balI = K.balloon(deckI, 'hot', 8.5);
  P('deck', deckI);
  K.lines.push({ type: 'pulley', ax: deckH.x, az: deckH.z, bx: deckI.x, bz: deckI.z, y: lineY, mover: pallet.id });

  // --- дъска-люлка на две въжета (люлее се встрани от пътя)
  const dirK = dirJ + 35;
  const uk = { x: Math.cos(dirK * D2R), z: Math.sin(dirK * D2R) };
  const swing = K.next(deckI, dirK, 1.45, 0.6, { type: 'swing', hx: 1.0, hz: 1.2, hy: 0.12, kind: 'pendulum', dynamic: true, rest: true });
  swing.ax = swing.x; swing.ay = swing.y; swing.az = swing.z;
  swing.len = 6.5; swing.amp = SKY.PENDULUM.DEG * D2R; swing.period = SKY.PENDULUM.PERIOD; swing.phase = 0;
  swing.wnx = -uk.z; swing.wnz = uk.x;            // люлее се напряко на пътя
  swing.ox = swing.x; swing.oy = swing.y + swing.hy + swing.len; swing.oz = swing.z;
  swing.hang = { pivot: true };
  P('swing', swing);
  const deckJ = K.next(swing, dirK + 15, 1.4, 0.75, { type: 'deck', r: 2.9 });
  const balJ = K.balloon(deckJ, 'hot', 8.5);
  P('deck', deckJ);
  // напречната греда на люлката виси между товарните пръстени на двата съседни
  // балона; четирите въжета са успоредни, затова дъската остава хоризонтална
  K.lines.push({ type: 'swingbar', x: swing.ox, y: swing.oy, z: swing.oz, yaw: swing.yaw, hx: swing.hx, hz: swing.hz, a: balI, b: balJ });

  // --- втората сонда: на клапана на върха на газов балон (рисков скок надолу
  // и обратно)
  {
    const dirP = dirK - 75;
    const up = { x: Math.cos(dirP * D2R), z: Math.sin(dirP * D2R) };
    const topJ = deckJ.y + deckJ.hy;
    const R = 4.2, crown = topJ - 1.3;
    const bx = deckJ.x + up.x * (2.9 + 2.3 + 1.5), bz = deckJ.z + up.z * (2.9 + 2.3 + 1.5);
    const valve = K.add({ type: 'valve', shape: 'cyl', r: 1.5, x: bx, z: bz, top: crown, hy: 0.15 });
    // балонът е под клапана: товарният пръстен е под кълбото
    K.balloons.push({ type: 'gas', x: bx, y: crown - 1.0 - 2 * R - 0.15, z: bz, s: 1, pal: 2, follow: -1, phase: 4.1, valve: true, on: valve.id });
    K.probes.push({ x: bx, y: crown + 0.75, z: bz });
    K.alts.push([{ ids: [deckJ.id], type: 'deck' }, { ids: [valve.id], type: 'valve' }, { ids: [deckJ.id], type: 'deck' }]);
  }

  // --- втори въжен мост нагоре
  const dirL = dirK + 60;
  const bridge2 = ropeBridge(K, deckJ, dirL, 9, 2.2, 3.0, 'deck');
  P('bridge', bridge2.planks, bridge2.planks[0], bridge2.planks[bridge2.planks.length - 1]);
  P('deck', bridge2.end);

  // --- последната стълба от кошници към пристана на дирижаблите
  const st2 = basketSpiral(K, bridge2.end, dirL + 30, 7, 1.0, 4.8, -1, 'gas', 25, { s: 0.8 });   // (балонът е над пристана с място за скок)
  for (const b of st2.baskets) P('basket', b);

  // --- пристанът под първия дирижабъл: знаме; оттук трасето продължава нагоре
  const dock = K.next(st2.last, st2.exitDir, 1.4, 1.0, { type: 'dock', r: 4.0, hy: 0.35 });
  K.checkpoint(dock);
  const dockTop = dock.y + dock.hy;
  dock.hang = { x: dock.x, y: dockTop + SKY.AIRSHIP_HANG, z: dock.z, airship: true };   // виси на дирижабъла
  // площадката в края на моста е точно под пристана: виси на въжета под него
  bridge2.end.hang = { x: dock.x, y: dock.y - dock.hy, z: dock.z };
  P('deck', dock);
  // дирижабълът: гондолата е 9.1 м под оста на корпуса; въжетата до пристана
  // заемат колона над него (там не бива да има платформи)
  const ship = { x: dock.x, y: dockTop + SKY.AIRSHIP_HANG + 9.1, z: dock.z, yaw: 0.7, s: 1, fan: -1, dock: dock.id };
  K.airships.push(ship);
  const obs = airshipObstacles(ship, [dock.id]);
  for (let h = 4; h < SKY.AIRSHIP_HANG; h += 4) obs.push({ x: dock.x, y: dockTop + h, z: dock.z, r: 4.2, on: [dock.id], grp: obs[0].grp });
  K.obstacles.push(...obs);
  return { c: dock, dir: st2.exitDir };
}

// check: пълна проверка на цялото трасе (тестът я пуска; играта — не, защото
// всяка част вече е проверена при слагането ѝ)
export function generateSky(opts = {}) {
  const K = new Course();
  const t0 = Date.now();
  const tut = zone1(K);
  const g = buildUpper(K, tut.c, tut.dir);
  const goal = buildFinale(K, g);
  walkableBridges(K);
  // всяко знаме знае накъде е следващата платформа (за посоката след връщане)
  for (let i = 0; i < K.path.length; i++) {
    const s = K.path[i];
    const first = K.cols[s.exit !== undefined ? s.exit : s.ids[0]];
    if (first.cp >= 0 && first.kind === 'checkpoint' && i + 1 < K.path.length) {
      const nxt = K.cols[K.path[i + 1].entry !== undefined ? K.path[i + 1].entry : K.path[i + 1].ids[0]];
      K.checkpoints[first.cp].nx = nxt.x;
      K.checkpoints[first.cp].nz = nxt.z;
    }
  }
  goal.cp = K.checkpoints.length;
  K.checkpoints.push({ id: goal.id, x: goal.x, y: goal.y + goal.hy, z: goal.z, zone: goal.zone, nx: goal.x, nz: goal.z + 1, goal: true });
  // въртящите се и движещите се платформи трябва да знаят откъде тръгват
  for (const c of K.cols) {
    if (c.dynamic) { c.px = c.x; c.py = c.y; c.pz = c.z; c.baseY = c.y; }
    c.bnd = boundOf(c);
  }
  const problems = opts.check ? K.problemsSince(null) : [];
  // въжетата по ъглите и парапетите на мостовете са твърди (след проверката:
  // те не са платформи, а част от окачването им)
  attachSkyPosts({ colliders: K.cols });
  for (const r of [...bridgeRails({ colliders: K.cols, bridges: K.bridges }, (o) => o), ...propSolids({ signs: K.signs }, (o) => o)].map((o) => collider({
    kind: 'furn', solid: true, noGrab: true, noStand: true, render: false, pattern: PAT.NONE, ...o,
  }))) { r.id = K.cols.length; K.cols.push(r); }
  for (const w of counterweights({ colliders: K.cols, lines: K.lines }, (o) => collider({
    noGrab: true, noStand: true, ...o, zone: skyZoneAt(o.y),
  }))) { w.px = w.x; w.py = w.y; w.pz = w.z; w.bnd = boundOf(w); K.cols.push(w); }
  const ropes = routeRopes({ colliders: K.cols, balloons: K.balloons, lines: K.lines, fields: K.fields, obstacles: K.obstacles, path: K.path, alts: K.alts });
  return {
    routed: ropes,
    colliders: K.cols, dynamic: K.cols.filter((c) => c.dynamic), checkpoints: K.checkpoints, path: K.path, alts: K.alts,
    goal, summitY: goal.y + goal.hy, fields: K.fields, balloons: K.balloons, ropes: K.ropes, softClouds: K.softClouds,
    probes: K.probes, signs: K.signs, lines: K.lines, bridges: K.bridges, riskyLadder: K.riskyLadder,
    airships: K.airships, fans: K.fans, rods: K.rods, winds: K.winds, props: K.props, obstacles: K.obstacles,
    zones: SKY.ZONES, staticTypes: SKY_STATIC, problems, genMs: Date.now() - t0,
  };
}
