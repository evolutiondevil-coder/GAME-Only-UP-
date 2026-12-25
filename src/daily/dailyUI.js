// The Mountain of Days on the screen: the card on the title screen, the
// mountain itself (MountainView.js) with today's gift, the task and the
// backpack beside it, and in a climb the backpack's button, the line of the
// task and the double points. (The rules: days.js, what is kept: Daily.js.)
import { STEPS, giftAt, DOUBLE_MAX, TASK_PTS, BACK_PTS, DAY_GOALS, GOAL_PTS, CHEST_PTS, chestOf } from './days.js';
import { itemOf } from '../cosmetics.js';
import { iconURL, POWER } from '../powerups.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * d: { daily, profile, t, getLang, fmtPts, showScreen, sound, vibrate, toast, fitUI,
 *      mountain(): makes the 3D view, map, hero(): the chosen hero's id, look(): their looks, wear(kind, id), toTitle(), playOn(map), isTitle(), useHelper(id), bagOn() }
 */
export function bindDaily(d) {
  const { daily, t, fmtPts } = d;
  let mv = null, on = false, backs = 0, said = 0, lookedAt = -1, tray = false, trayKey = '', bagRev = -2, free = null, freeT = 0;

  // ------------------------------------------------------------ words
  const L = () => d.getLang();
  const mapName = (m) => t('map' + m[0].toUpperCase() + m.slice(1) + (m === 'house' ? 'S' : m === 'gym' ? 'S' : ''));
  const taskText = (k) => t(k.kind === 'find' ? 'dt_find_' + k.map : 'dt_' + k.kind).replace('{n}', fmtPts(k.goal));
  const helperName = (id) => t('pw_' + id);
  /** a gift in words: { ic (html), name, sub } */
  function giftWords(g) {
    if (g.kind === 'pts') return { ic: g.big ? '🎁' : '🪙', name: `+${fmtPts(g.pts)}`, sub: t('dayPts') };
    if (g.kind === 'help') return { ic: `<img src="${iconURL(g.help)}" alt="">`, name: helperName(g.help), sub: t('dayHelp') };
    const it = itemOf(g.look.kind, g.look.id);
    return { ic: it.icon, name: it[L()], sub: t(g.look.kind === 'chute' ? 'dayChute' : 'lk_' + g.look.kind) + ' · ' + t('dayOnly') };
  }
  const stepIn = (n) => (n > 0 ? ((n - 1) % STEPS) + 1 : 0), mountOf = (n) => Math.max(0, Math.floor((n - 1) / STEPS));

  // ------------------------------------------------------------ the title's card
  function card() {
    const n = daily.step, k = stepIn(n), b = $('btn-day'), left = t('dgLeft').replace('{n}', `${daily.goalsDone}/${DAY_GOALS.length}`);
    // (the number of the day; round it, how much of today's goals is done)
    $('day-card-n').textContent = k || 1;
    b.style.setProperty('--p', ((100 * daily.goalsDone) / DAY_GOALS.length).toFixed(1) + '%');
    b.classList.toggle('dot', daily.news);
    b.title = `${t('dayT')}: ${k ? t('dayN').replace('{n}', k) : t('dayFirst')} · ${left}`;
    b.setAttribute('aria-label', b.title);
  }

  // ------------------------------------------------------------ the panel
  function panel() {
    const n = daily.step, k = stepIn(n), w = Math.floor((Math.max(1, k) - 1) / 7), m = mountOf(Math.max(1, n));
    $('day-title').textContent = t('dayN').replace('{n}', Math.max(1, k));
    $('day-sub').textContent = `${t('dayT')} ${m + 1}`; $('day-sub').title = t('dayM' + (m % 3));
    takeRow();
    // this week
    $('day-week').innerHTML = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const x = m * STEPS + w * 7 + i + 1, g = giftAt(x), W = giftWords(g), got = x <= n - daily.waits, wait = x <= n && !got;
      return `<button class="dw${got ? ' got' : ''}${wait ? ' wait' : ''}${x === n ? ' now' : ''}${i === 6 ? ' big' : ''}" data-k="${stepIn(x)}"><small>${stepIn(x)}</small><i>${W.ic}</i>${got ? '<u>✓</u>' : wait ? '<u>…</u>' : ''}</button>`;
    }).join('');
    // today's gift (and those of the days before that came with it)
    const g = giftAt(Math.max(1, n)), W = giftWords(g), wait = daily.waits > 0;
    let sub = wait ? t(daily.state === 'nick' ? 'dayWaitNick' : daily.busy ? 'dayWaitNow' : 'dayWait') : W.sub, btn = '';
    if (g.kind === 'look' && !wait) btn = d.profile.look[g.look.kind] === g.look.id ? `<em class="day-on">✓ ${t('dayWorn')}</em>` : `<button class="day-go" id="day-wear">${t('dayWear')}</button>`;
    $('day-gift').className = 'day-row day-gift ta ' + g.kind + (wait ? ' wait' : '');
    $('day-gift').innerHTML = `<i>${W.ic}</i><span><small>${t('dayGift')}</small><b>${esc(W.name)}</b><em>${esc(sub)}</em></span>${btn}`;
    if ($('day-wear')) $('day-wear').onclick = () => { d.wear(g.look.kind, g.look.id); d.sound.levelUp(); mv.dress(d.hero(), d.look()); panel(); };
    goalsPanel();
    // the task
    const k2 = daily.task, pc = Math.min(100, (100 * k2.v) / k2.goal);
    $('day-task').classList.toggle('done', !!k2.done);
    $('day-task').innerHTML = `<i>${k2.done ? '✅' : '🎯'}</i><span><small>${t('dayTask')} · ${mapName(k2.map)}</small><b>${esc(taskText(k2))}</b>`
      + `<em>${k2.done ? t('dayTaskDone') : `${fmtPts(k2.v)} / ${fmtPts(k2.goal)} · +${fmtPts(TASK_PTS)} ${t('dayPts')}`}</em><u class="bar"><s style="width:${pc.toFixed(1)}%"></s></u></span>`
      + (k2.done ? '' : `<button class="day-go" id="day-play">${t(k2.map === d.map ? 'play' : 'dayGo')}</button>`);
    if ($('day-play')) $('day-play').onclick = () => { d.sound.click(); close(); d.playOn(k2.map); };
    // the first climb
    const left = daily.doubleLeft;
    $('day-x2').classList.toggle('done', !left);
    $('day-x2').innerHTML = `<i>×2</i><span><b>${t('dayX2')}</b><em>${left ? t('dayX2Left').replace('{n}', fmtPts(left)) : t('dayX2Done')}</em></span>`;
    // the backpack
    const bag = daily.bag;
    $('day-bag').innerHTML = `<i>🎒</i><span class="day-bagt"><b>${t('dayBag')}</b>${bag.length ? `<span class="day-items">${bag.map(([id, c]) => `<span title="${esc(helperName(id))}"><img src="${iconURL(id)}" alt="${esc(helperName(id))}"><u>${c}</u></span>`).join('')}</span><em>${t('dayBagUse')}</em>` : `<em>${t('dayBagEmpty')}</em>`}</span>`;
    $('day-note').textContent = t('dayMiss');
  }
  // ------------------------------------------------------------ the goals of the day
  /** how far a goal is, in its own measure */
  function goalFig(id, v) {
    if (id === 'way') { const s = (Math.floor(v / 100) / 10).toFixed(1).replace('.0', ''); return L() === 'bg' ? s.replace('.', ',') : s; }
    if (id === 'time') return String(Math.floor(v / 60));
    if (id === 'fly') return `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
    return fmtPts(v);
  }
  const goalUnit = (id) => (id === 'way' ? ' km' : id === 'time' ? ' ' + t('dgMin') : '');
  const pic = (id) => `<img src="${iconURL(id)}" alt="${esc(helperName(id))}">`;
  function goalsPanel() {
    const g = daily.goals, n = daily.goalsDone, all = DAY_GOALS.length;
    $('day-tab-n').textContent = `${n}/${all}`;
    $('day-goals').innerHTML = DAY_GOALS.map((G, i) => {
      const k = g.got[i], done = k >= 3, top = G.at[2], pc = Math.min(100, (100 * g.v[i]) / top);
      return `<div class="dg${done ? ' done' : ''}"><span class="ring" style="--p:${done ? 100 : pc.toFixed(1)}%"><b>${done ? '✓' : Math.floor(pc) + '%'}</b></span>`
        + `<span><small>${t('dg_' + G.id)}${done ? '' : `<i>+${GOAL_PTS[k]}</i>${k === 2 ? pic(G.help) : ''}`}</small><b>${goalFig(G.id, Math.min(g.v[i], top))}<em>${done ? '' : '/' + goalFig(G.id, G.at[Math.min(2, k)])}${goalUnit(G.id)}</em></b></span></div>`;
    }).join('');
    $('day-chest').classList.toggle('done', !!g.all);
    $('day-chest').innerHTML = `<i>${g.all ? '✅' : '👑'}</i><span><b>${t(g.all ? 'dgAllDone' : 'dgAll')}</b><em>+${fmtPts(CHEST_PTS)} ${t('dayPts')} · ${chestOf(g.day).map(pic).join('')}</em><u class="bar"><s style="width:${(100 * n) / all}%"></s></u></span><strong>${n}/${all}</strong>`;
  }
  /** the big button: a step not made yet, with its gift */
  function takeRow() {
    const wait = !!(mv && mv.held), k = wait ? mv.queue.length : 0, g = giftAt(Math.max(1, daily.step)), W = giftWords(g);
    $('day-take').classList.toggle('hidden', !wait);
    if (wait) $('day-take-s').textContent = k > 1 ? t('dayTakeN').replace('{n}', k) : g.kind === 'pts' ? `${W.name} ${W.sub}` : W.name;
  }
  /** the goals in one small row (the pause) */
  function goalsLine() {
    const g = daily.goals;
    return `<div class="dgs">${DAY_GOALS.map((G, i) => `<span class="${g.got[i] >= 3 ? 'done' : ''}"><i>${G.icon}</i><b>${goalFig(G.id, g.v[i])}<small>/${goalFig(G.id, G.at[2])}${G.id === 'time' ? "'" : G.id === 'way' ? ' km' : ''}</small></b><u class="bar"><s style="width:${((100 * g.v[i]) / G.at[2]).toFixed(1)}%"></s></u></span>`).join('')}</div>`;
  }
  /** the rewards the goals brought in a climb (Daily.addGoals) */
  function goalsDone(ev) {
    const wait = !daily.sure(daily.goals.day);
    for (const e of ev) {
      const hold = wait ? `<em>${t('dayHold')}</em>` : '';
      if (e.all) { note(`<i>👑</i><div><small>${t('dgAllDone')}</small><b>+${fmtPts(e.pts)} ${t('dayPts')} ${e.helps.map(pic).join('')}</b>${hold}</div>`, 4200, 3); continue; }
      const G = DAY_GOALS[e.i];
      note(`<i>${G.icon}</i><div><small>${t('dgGoal')} · ${t('dg_' + G.id)} ${goalFig(G.id, G.at[e.k])}${goalUnit(G.id)}</small><b>+${fmtPts(e.pts)} ${t('dayPts')}${e.help ? ' ' + pic(e.help) : ''}</b>${hold}</div>`, 3000, e.k === 2 ? 2 : 1);
    }
    card();
  }
  let tab = 'a';
  function setTab(v) {
    tab = v;
    $('day-side').classList.toggle('goals', v === 'b');
    $('day-scroll').scrollTop = 0;
    $('day-tabs').querySelectorAll('button').forEach((b) => { b.classList.toggle('on', b.dataset.t === v); b.setAttribute('aria-selected', String(b.dataset.t === v)); });
  }

  // a gift comes in: big, over the mountain, for a moment
  function pop(html, cls = '', ms = 2600) {
    const el = $('day-pop');
    el.className = 'day-pop ' + cls; el.innerHTML = html; void el.offsetWidth; el.classList.add('show');
    clearTimeout(pop.t); pop.t = setTimeout(() => el.classList.remove('show'), ms);
  }
  function landed(k) {
    const n = mountOf(Math.max(1, daily.step)) * STEPS + k, g = giftAt(n), W = giftWords(g), wait = n > daily.s.n;
    if (wait) d.sound.checkpoint(); else if (g.kind === 'look') d.sound.levelUp(); else d.sound.powerUp();
    d.vibrate(k === STEPS ? [30, 60, 30, 60, 90] : [10, 30, 14]);
    const top = k === STEPS;
    pop(`<small>${t(top ? 'dayTop' : 'dayN').replace('{n}', k)}</small><i>${wait ? '🎁' : W.ic}</i><b>${wait ? t('dayWaitT') : esc(W.name)}</b><em>${esc(wait ? t('dayWaitS') : W.sub)}</em>`, g.kind + (wait ? ' wait' : ''), top ? 4200 : 2600);
    if (n === daily.step) {
      daily.markSeen(); panel(); card();
      if (g.kind === 'look' && !wait) setTab('a');   // (it can be put on there)
      if (backs > 0) { const b = backs; backs = 0; said = performance.now() + 7200; setTimeout(() => { if (on) { pop(`<small>${t('dayBackS')}</small><i>🎉</i><b>+${fmtPts(BACK_PTS * b)}</b><em>${t('dayBackD')}</em>`, 'look', 4200); d.sound.levelUp(); } }, 2700); }
    }
  }

  // ------------------------------------------------------------ open, close
  function open() {
    if (on) return;
    if (!mv) mv = d.mountain();
    const n = daily.step, m = mountOf(Math.max(1, n)), to = stepIn(n), seen = daily.p.seen, from = daily.news && n > seen ? (mountOf(Math.max(1, seen)) === m || !seen ? Math.min(stepIn(seen), to) : 0) : to;
    mv.dress(d.hero(), d.look());
    mv.start(m, from, to);
    backs = Math.max(0, daily.s.backPaid - daily.p.backSeen);
    on = true; free = null; lookedAt = -1;
    $('day-pop').classList.remove('show'); $('day-tip').classList.remove('show');
    setTab('b');
    for (const b of $('day-tabs').children) { b.title = t(b.dataset.t === 'a' ? 'dayTabA' : 'dayTabB'); b.setAttribute('aria-label', b.title); }
    $('btn-day-back').setAttribute('aria-label', t('heroBackT'));
    labels();
    panel();
    d.showScreen('scr-day');
    $('day-scroll').scrollTop = 0;
    if (n > seen && seen > 0 && seen % STEPS === 0 && from === 0) pop(`<small>${t('dayT')}</small><i>⛰️</i><b>${t('dayNew')}</b><em>${t('dayM' + (m % 3))}</em>`, 'look', 1500);
    if (n <= seen) { daily.markSeen(); if (backs) landed(to); }
    // a step that waits: asked again now
    if (daily.waits && !daily.busy) daily.claim();
  }
  function close() {
    if (!on) return;
    on = false;
    if (mv.held) daily.markShown(); else daily.markSeen();   // (a gift not taken waits for the next time)
    clearTimeout(pop.t);
    card();
    d.toTitle();
  }
  /** something changed (a day confirmed, more from the cloud) */
  function changed() {
    card();
    if (on) panel();
  }
  /** what the days bring besides their gifts (asked for when it can be seen) */
  function awards() {
    const n = daily.s.n;
    if (n >= 7) d.unlock('dy_7'); if (n >= 28) d.unlock('dy_28'); if (daily.s.tasks >= 10) d.unlock('dy_t10'); if (daily.s.full) d.unlock('dy_full');
  }
  /** once a day by itself, on the title screen, when the hero has a new step to make */
  function auto() { if (!on && daily.news && daily.p.shown !== daily.today() && d.isTitle()) open(); }

  // ------------------------------------------------------------ the drag along the way, the week's days
  const pad = $('day-pad');
  let drag = null;
  pad.addEventListener('pointerdown', (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; pad.setPointerCapture(e.pointerId); });
  pad.addEventListener('pointermove', (e) => { if (!drag || drag.id !== e.pointerId || !on) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.on && Math.hypot(dx, dy) < 6) return; drag.on = true; drag.x = e.clientX; drag.y = e.clientY; mv.look(-dx * 0.02 + dy * 0.012); });
  // (a tap on a step: what waits on it)
  const drop = (e) => { if (!drag || drag.id !== e.pointerId) return; if (!drag.on && e.type === 'pointerup' && on) { const k = mv.hit(e.clientX, e.clientY, innerWidth, innerHeight); if (k) { d.sound.click(); mv.look(k - mv.focus); } } drag = null; };
  pad.addEventListener('pointerup', drop); pad.addEventListener('pointercancel', drop);
  pad.addEventListener('wheel', (e) => { if (on) mv.look(-Math.sign(e.deltaY) * 0.8); }, { passive: true });
  $('day-week').addEventListener('click', (e) => { const b = e.target.closest('.dw'); if (b && on) { d.sound.click(); mv.look(+b.dataset.k - mv.focus); } });
  $('day-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.t !== tab) { d.sound.click(); setTab(b.dataset.t); } });
  $('btn-day').addEventListener('click', () => { d.sound.click(); open(); });
  $('day-take').addEventListener('click', () => { if (!on || !mv.held) return; d.sound.checkpoint(); mv.go(); takeRow(); });
  $('btn-day-back').addEventListener('click', () => { d.sound.click(); close(); });
  window.addEventListener('keydown', (e) => { if (!on) return; if (e.code === 'Escape') { d.sound.click(); close(); } else if (e.code === 'ArrowLeft' || e.code === 'ArrowDown') mv.look(-1); else if (e.code === 'ArrowRight' || e.code === 'ArrowUp') mv.look(1); });

  // the part of the screen beside the panel
  function room() {
    const W = innerWidth, H = innerHeight, r = $('day-side').getBoundingClientRect(), up = H > W, x = up ? W / 2 : (r.right + W) / 2, y = up ? r.top / 2 : H / 2;
    $('day-pop').style.left = x.toFixed(0) + 'px';
    return { cx: x, cy: y, w: Math.max(160, up ? W : W - r.right), h: Math.max(120, up ? r.top : H), l: up ? 0 : r.right, b: up ? r.top : H };
  }
  // the days with a big gift, and today, named on the mountain
  let labs = [];
  function labels() {
    const now = Math.max(1, stepIn(daily.step));
    labs = [7, 14, 21, 28].filter((k) => Math.abs(k - now) > 1).concat(now);
    $('day-labs').innerHTML = labs.map((k) => `<span class="lab${k === now ? ' now' : ''}">${t('dayN').replace('{n}', k)}</span>`).join('');
  }
  function placeLabels(W, H) {
    const el = $('day-labs').children;
    labs.forEach((k, i) => {
      const g = mv.goods[k - 1], now = i === labs.length - 1;
      let show = mv.front(k) && k !== mv.looking && !(now && (mv.hop || mv.held || mv.near > 0.5));
      const p = show && mv.onScreen(g.p, W, H, now ? mv.who.high * mv.size + 0.5 : 0.62);
      show = show && p.x > free.l + 34 && p.x < W - 30 && p.y > 12 && p.y < free.b - 8;
      el[i].style.opacity = show ? 1 : 0;
      if (show) el[i].style.transform = now ? `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)` : `translate(${(p.x + 9 + 0.42 * mv.px(g.p, H)).toFixed(1)}px, ${p.y.toFixed(1)}px) translate(0, -50%)`;
    });
  }
  /** a frame of the open mountain (then the world is not drawn): true when it was drawn */
  function frame(dt, renderer) {
    if (!on) return false;
    freeT -= dt;
    if (!free || freeT <= 0) { free = room(); freeT = 0.3; }
    mv.update(dt, innerWidth, innerHeight, free, landed);
    mv.fx.update(dt);
    // (what waits on the step looked at)
    const k = mv.looking;
    if (k !== lookedAt) {
      lookedAt = k;
      const tip = $('day-tip');
      if (k) { const g = giftAt(mountOf(Math.max(1, daily.step)) * STEPS + k), W = giftWords(g); tip.innerHTML = `<small>${t('dayN').replace('{n}', k)}</small><i>${W.ic}</i><b>${esc(W.name)}</b>`; }
      tip.classList.toggle('show', !!k);
    }
    if (k) { const p = mv.onScreen(mv.goods[k - 1].p, innerWidth, innerHeight), tip = $('day-tip'); const up = mv.px(mv.goods[k - 1].p, innerHeight) * (k === mv.at ? mv.who.high * mv.size + 0.2 : k < mv.at ? 0.3 : 1.45); tip.style.transform = `translate(${p.x.toFixed(1)}px, ${Math.max(46, p.y - up).toFixed(1)}px) translate(-50%, -100%)`; }
    placeLabels(innerWidth, innerHeight);
    mv.render(renderer);
    return true;
  }

  // ------------------------------------------------------------ in a climb
  /** the task goes on: the line under the notes when a good part more is done */
  let toldK = 0;
  function taskMoved(done) {
    const k = daily.task;
    if (done) {
      const wait = !daily.sure(k.day);
      note(`<i>🎯</i><div><small>${t('dayTaskDone')}</small><b>+${fmtPts(TASK_PTS)} ${t('dayPts')}</b>${wait ? `<em>${t('dayHold')}</em>` : ''}</div>`, 4200, 2);
      card();
      return;
    }
    const q = Math.floor((4 * k.v) / k.goal);
    if (q > toldK || (k.goal <= 8 && k.v > 0)) { toldK = q; note(`<i>🎯</i><div><small>${t('dayTask')}</small><b>${esc(taskText(k))}: ${fmtPts(k.v)} / ${fmtPts(k.goal)}</b></div>`, 2200); }
  }
  // one line at a time: a reward (loud: 1 a part, 2 a whole goal, 3 the chest) waits for the one
  // before it, how far the task is only shows when nothing else does
  const notes = [];
  let noting = false;
  function note(html, ms, loud = 0) {
    if (!loud && noting) return;
    notes.push([html, ms, loud]);
    if (!noting) nextNote();
  }
  function nextNote() {
    const x = notes.shift(), el = $('day-toast');
    noting = !!x;
    if (!x) return;
    d.noteHost(el);
    el.innerHTML = x[0]; el.classList.add('show');
    if (x[2] > 1) { d.sound.levelUp(); d.vibrate([20, 40, 20, 40, 60]); } else if (x[2]) { d.sound.powerUp(); d.vibrate(20); }
    setTimeout(() => { el.classList.remove('show'); setTimeout(nextNote, 350); }, x[1]);
  }
  /** the task in a line for the pause and the finish ('' when it is on another map) */
  function taskLine() {
    const k = daily.task;
    if (k.map !== d.map) return '';
    return `<i>${k.done ? '✅' : '🎯'}</i><span><b>${esc(taskText(k))}</b><small>${k.done ? t('dayTaskDone') : `${fmtPts(k.v)} / ${fmtPts(k.goal)}`}</small></span>`;
  }
  // the backpack's button: shown while there is something in it and it may be used
  const btn = $('bag-btn'), box = $('bag-tray');
  function bag() {
    if (mv && !on) { mv.dispose(); mv = null; }   // (a climb: the mountain's memory is free for it)
    // (asked ten times a second: nothing is made while nothing has changed)
    const show = d.bagOn(), rev = show ? daily.rev : -1;
    if (rev === bagRev && trayKey) return;
    bagRev = rev;
    const list = show ? daily.bag : [], key = list.map((x) => x.join('')).join('|') + L();
    btn.classList.toggle('hidden', !list.length);
    if (!list.length && tray) setTray(false);
    if (key === trayKey) return;
    trayKey = key;
    btn.querySelector('u').textContent = list.reduce((s, x) => s + x[1], 0);
    btn.setAttribute('aria-label', t('dayBag'));
    box.innerHTML = list.map(([id, c], i) => `<button data-id="${id}" style="--c:${POWER[id].color}"><img src="${iconURL(id)}" alt=""><u>${c}</u><span>${esc(helperName(id))}</span><kbd>${i + 1}</kbd></button>`).join('');
  }
  function setTray(v) { tray = v; box.classList.toggle('on', v); btn.classList.toggle('on', v); }
  function use(id) { if (daily.have(id) && d.useHelper(id)) { daily.spend(id); trayKey = ''; bag(); setTray(false); } }
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); setTray(!tray); d.sound.click(); });
  box.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); e.stopPropagation(); if (!b) return; e.preventDefault(); use(b.dataset.id); });
  window.addEventListener('keydown', (e) => {
    if (e.repeat || !d.bagOn() || !daily.bag.length) return;
    if (e.code === 'KeyB') { setTray(!tray); return; }
    const m = tray && /^Digit([1-9])$/.exec(e.code);
    if (m && daily.bag[m[1] - 1]) { e.stopImmediatePropagation(); use(daily.bag[m[1] - 1][0]); }
  }, true);

  return {
    open, close, card, changed, awards, auto, frame, panel, taskMoved, taskLine, goalsLine, goalsDone, setTab, bag, taskText, mapName,
    get on() { return on; },
    /** something is still being shown on the mountain */
    get telling() { return on && (!mv.arrived || mv.rest < 2.4 || performance.now() < said); },
    back: () => { if (on) { close(); return true; } if (tray) { setTray(false); return false; } return false; },
    closeTray: () => setTray(false),
    refresh: () => { trayKey = ''; card(); if (on) panel(); },
    get view() { return mv; },
    DOUBLE_MAX,
  };
}
