// The levels screen: opened from the level on the hero screen. Where the
// player is (level, title, experience to the next and to the top), how the
// experience comes (a point of the climb is a point of experience) and every
// level: what it asks, in all, and the title and looks it brings.
import { MAX_LV, TITLES, levelOf, need, xpAt, titleOf, unlocksAt, COS, KINDS } from './cosmetics.js';
import { SCORE } from './score.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** d: { profile, t, getLang, fmtPts, showScreen, sound } */
export function bindLevelInfo(d) {
  const { t, fmtPts } = d;
  let back = 'scr-heroes', built = '';

  // how the experience comes (from SCORE: the same numbers the climb uses)
  function earnHtml() {
    const tiers = SCORE.TIERS.filter(([, k]) => k > 1).map(([n, k]) => `×${String(k).replace('.', t('dec'))} ${t('lvFrom')} ${n}`).join(' · ');
    const rows = [
      ['🪜', t('lvE_step'), `+${SCORE.STEP}`, 1], ['✨', t('lvE_clean'), `+${SCORE.CLEAN}`, 1], ['🌿', t('lvE_hold'), `+${SCORE.HOLD}`, 1],
      ['🚩', t('lvE_flag'), `+${SCORE.FLAG}`, 1], ['🗺️', t('lvE_zone'), `+${SCORE.ZONE}`, 0], ['💎', t('lvE_find'), `+${SCORE.FIND}`, 0],
      ['↩️', t('lvE_back'), `+${SCORE.BACK_BASE}…${SCORE.BACK_MAX}`, 0], ['🏁', t('lvE_finish'), `+${fmtPts(SCORE.FINISH)}`, 0],
      ['🛡️', t('lvE_flawless'), `+${fmtPts(SCORE.FLAWLESS)}`, 0], ['💀', t('lvE_hard'), `×${String(SCORE.HARD_K).replace('.', t('dec'))}`, 0],
    ];
    return `<p class="lvi-p">${t('lvEarnP')}</p><div class="lvi-earn">${rows.map(([i, n, v, m]) =>
      `<span><i>${i}</i>${esc(n)}${m ? ' <em>×</em>' : ''}</span><b>${v}</b>`).join('')}</div>
      <p class="lvi-p small"><em>×</em> ${t('lvEarnMult')}: ${tiers}</p>`;
  }
  // every level (built once for a language: the rows do not change, only which is "now")
  function tableHtml(L) {
    const name = (it) => (L === 'en' ? it.en : it.bg);
    let h = `<div class="lvi-row head"><span>${t('lvShort')}</span><span>${t('lvT_need')}</span><span>${t('lvT_total')}</span><span>${t('lvT_brings')}</span></div>`;
    for (let lv = 1; lv <= MAX_LV; lv++) {
      const title = TITLES.find((x) => x[0] === lv);
      const items = unlocksAt(lv).map(({ item }) => `<span class="lvi-it">${item.icon} ${esc(name(item))}</span>`);
      if (title && lv > 1) items.unshift(`<span class="lvi-it ttl">🏅 ${esc(L === 'en' ? title[2] : title[1])}</span>`);
      h += `<div class="lvi-row" data-lv="${lv}"><b>${lv}</b><span>${lv === 1 ? '—' : fmtPts(need(lv - 1))}</span><span>${fmtPts(xpAt(lv))}</span>`
        + `<span class="lvi-gets">${items.join('') || '<span class="lvi-none">—</span>'}</span></div>`;
    }
    return h;
  }

  function fill() {
    const L = d.getLang(), xp = d.profile.xp, i = levelOf(xp), top = xpAt(MAX_LV);
    $('lvi-lv').textContent = i.lv;
    $('lvi-title').textContent = titleOf(i.lv, L);
    $('lvi-of').textContent = t('lvOf').replace('{n}', i.lv).replace('{m}', MAX_LV);
    // to the next level
    $('lvi-next').textContent = i.need ? t('lvToNext').replace('{n}', i.lv + 1) : t('lvMax');
    $('lvi-next-v').textContent = i.need ? `${fmtPts(i.into)} / ${fmtPts(i.need)}` : '✓';
    $('lvi-next-bar').style.width = (i.need ? (100 * i.into) / i.need : 100).toFixed(1) + '%';
    $('lvi-next-left').textContent = i.need ? t('lvLeft').replace('{n}', fmtPts(i.need - i.into)) : '';
    // to the top
    const pct = Math.min(100, (100 * xp) / top);
    $('lvi-top-v').textContent = `${fmtPts(Math.min(xp, top))} / ${fmtPts(top)}`;
    $('lvi-top-bar').style.width = pct.toFixed(2) + '%';
    $('lvi-top-left').textContent = xp < top ? t('lvTopLeft').replace('{n}', fmtPts(top - xp)).replace('{p}', pct.toFixed(1).replace('.', t('dec'))) : t('lvMax');
    // the next title and the looks still to come
    const nt = TITLES.find((x) => x[0] > i.lv);
    $('lvi-ntitle').textContent = nt ? `${L === 'en' ? nt[2] : nt[1]} · ${t('lvShort')} ${nt[0]}` : '—';
    let all = 0, got = 0;
    for (const k of KINDS) for (const it of COS[k]) { all++; if (d.profile.isOpen(it)) got++; }
    $('lvi-looks').textContent = `${got} / ${all}`;
    $('lvi-total').textContent = fmtPts(xp);
    $('lvi-rule').textContent = t('lvRule').replace('{a}', fmtPts(need(1))).replace('{b}', fmtPts(need(49))).replace('{c}', fmtPts(need(50)));
    if (built !== L) { built = L; $('lvi-earn').innerHTML = earnHtml(); $('lvi-table').innerHTML = tableHtml(L); }
    for (const r of $('lvi-table').querySelectorAll('.lvi-row[data-lv]')) {
      const lv = +r.dataset.lv;
      r.classList.toggle('done', lv < i.lv); r.classList.toggle('now', lv === i.lv);
    }
  }
  function open(ret) {
    back = ret || 'scr-heroes';
    fill();
    d.showScreen('scr-lv');
    // the table at the player's level
    const body = $('lvi-body'), now = $('lvi-table').querySelector('.lvi-row.now');
    body.scrollTop = 0;
    $('lvi-go').onclick = () => { d.sound.click(); if (now) body.scrollTo({ top: now.offsetTop - body.clientHeight / 2, behavior: 'smooth' }); };
  }
  const close = () => d.showScreen(back);
  $('btn-lv-back').addEventListener('click', () => { d.sound.click(); close(); });
  // the level on the hero screen opens it
  for (const id of ['hp-lvbtn']) {
    const el = $(id);
    el.setAttribute('aria-label', t('lvInfoT'));
    el.addEventListener('click', (e) => { e.stopPropagation(); d.sound.click(); open('scr-heroes'); });
  }
  /** the back key: 'handled' when this screen took it */
  const backKey = () => ($('scr-lv').classList.contains('on') ? (close(), 'handled') : '');
  return { open, back: backKey, refresh: () => { built = ''; if ($('scr-lv').classList.contains('on')) fill(); } };
}
