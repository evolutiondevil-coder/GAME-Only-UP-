// The account's screens: the nickname (chosen at the first start, needed to
// play), the account itself (the cloud, a new name, the recovery code, another
// phone, deleting it) and what is kept about the player (privacy).
import { NICK_MAX, nickProblem, tidyNick } from './nick.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * d: { account, t, getLang, showScreen, toTitle(), toast, sound, isTitle(), suggest(), openAdmin() }
 */
export function bindAccountUI(d) {
  const { account: A, t } = d;
  let privBack = 'scr-acc';
  const tap = (id, fn) => $(id).addEventListener('click', (e) => { e.preventDefault(); d.sound.resume(); d.sound.click(); fn(e); });
  const dateOf = (ms) => new Date(ms).toLocaleDateString(d.getLang() === 'bg' ? 'bg-BG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const timeOf = (ms) => new Date(ms).toLocaleTimeString(d.getLang() === 'bg' ? 'bg-BG' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  const why = (w) => t('nick_' + (w || 'chars'));

  // ------------------------------------------------------------ the chip on the title screen
  function chip() {
    const ok = A.linked && !A.err;
    for (const id of ['hero-nick', 'set-acc-nick']) {
      const el = $(id);
      el.textContent = A.nick || (id === 'hero-nick' ? t('heroT') : '—');
      el.classList.toggle('on', !!A.nick);
      el.classList.toggle('synced', ok);
    }
    // (a nickname taken meanwhile: chosen again, right away, from the menu)
    // (after this turn: the menu may be on its way in)
    setTimeout(() => { if (A.needsNick && d.isTitle()) openNick(); }, 0);
  }

  // ------------------------------------------------------------ the nickname
  let checkT = 0, checkN = 0;
  function openNick() {
    const inp = $('nick-in');
    if (!inp.value) inp.value = A.nick || d.suggest() || '';
    $('nick-taken').classList.toggle('hidden', A.err !== 'taken' && !A.gone);
    $('nick-taken').textContent = t(A.gone ? 'nickGone' : 'nickTakenAgain');
    $('nick-rec').classList.add('hidden');
    $('nick-rec-msg').textContent = '';
    $('btn-nick-google').classList.toggle('hidden', !A.googleOn);
    setMsg($('nick-g-msg'), '', '');
    d.showScreen('scr-nick');
    checkNick();
  }
  function setMsg(el, text, kind) {
    el.textContent = text;
    el.className = 'acc-msg' + (kind ? ' ' + kind : '');
  }
  function checkNick() {
    const n = tidyNick($('nick-in').value), w = nickProblem(n);
    clearTimeout(checkT);
    const btn = $('btn-nick-ok');
    btn.disabled = !!w;
    if (w) { setMsg($('nick-msg'), n ? why(w) : '', 'bad'); return; }
    setMsg($('nick-msg'), t('nick_checking'), '');
    const my = ++checkN;
    checkT = setTimeout(async () => {
      const r = await A.check(n);
      if (my !== checkN) return;
      if (r.why === 'offline') setMsg($('nick-msg'), t('nick_offline'), '');
      else if (r.free) setMsg($('nick-msg'), t('nick_free'), 'good');
      else { setMsg($('nick-msg'), why(r.why), 'bad'); btn.disabled = true; }
    }, 350);
  }
  $('nick-in').addEventListener('input', checkNick);
  $('nick-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('btn-nick-ok').click(); } });
  tap('btn-nick-ok', async () => {
    const btn = $('btn-nick-ok');
    if (btn.disabled) return;
    btn.disabled = true;
    setMsg($('nick-msg'), t('nick_saving'), '');
    const r = await A.choose($('nick-in').value);
    btn.disabled = false;
    if (r) { setMsg($('nick-msg'), why(r), 'bad'); return; }
    d.toast(t('nickHello').replace('{n}', A.nick));
    d.toTitle();
  });
  tap('btn-nick-rec', () => { $('nick-rec').classList.toggle('hidden'); $('nick-code').focus(); });
  async function recover(inp, msg) {
    setMsg(msg, t('nick_saving'), '');
    const r = await A.recover(inp.value);
    if (r) { setMsg(msg, t(r === 'code' ? 'accRecBad' : 'nick_offline'), 'bad'); return false; }
    inp.value = '';
    d.toast(t('accRecOk').replace('{n}', A.nick));
    return true;
  }
  tap('btn-nick-rec-go', async () => { if (await recover($('nick-code'), $('nick-rec-msg'))) d.toTitle(); });

  // ------------------------------------------------------------ Google
  // into the account linked with a Google account (this phone's progress joins in)
  let gBusy = false;
  async function googleIn(msg, noneText) {
    if (gBusy) return false;
    gBusy = true;
    setMsg(msg, t('gWait'), '');
    const r = await A.googleLogin();
    gBusy = false;
    if (!r) { setMsg(msg, '', ''); d.toast(t('accRecOk').replace('{n}', A.nick)); return true; }
    setMsg(msg, r === 'cancel' ? '' : t(r === 'none' ? noneText : r === 'offline' ? 'nick_offline' : 'gFail'), r === 'none' ? '' : 'bad');
    return false;
  }
  tap('btn-nick-google', async () => {
    if (await googleIn($('nick-g-msg'), 'gNone')) d.toTitle();
    else if (A.pendingG) $('nick-in').focus();
  });
  tap('btn-acc-rec-google', async () => { if (await googleIn($('acc-rec-msg'), 'gNoneAcc')) { fill(); chip(); } });
  tap('btn-acc-google', async () => {
    if (gBusy) return;
    gBusy = true;
    const msg = $('acc-g-msg'), was = A.google;
    setMsg(msg, t('gWait'), '');
    const r = was ? await A.googleUnlink() : await A.googleLink();
    gBusy = false;
    fill();
    if (!r) { setMsg(msg, t(was ? 'gUnlinked' : 'gLinked'), 'good'); return; }
    if (r === 'cancel') { setMsg(msg, '', ''); return; }
    setMsg(msg, r === 'other' ? t('gOther').replace('{n}', A.otherNick) : t(r === 'offline' ? 'nick_offline' : 'gFail'), 'bad');
  });

  // ------------------------------------------------------------ the account
  function fill() {
    $('acc-name').textContent = A.nick;
    let st;
    if (!A.url) st = t('accLocal');
    else if (A.ban) st = t('banT');
    else if (A.busy) st = t('accSyncing');
    else if (A.linked && !A.err && A.syncedAt) st = t('accSynced').replace('{t}', timeOf(A.syncedAt));
    else st = t('accOffline');
    $('acc-state').textContent = st;
    $('acc-state').className = A.linked && !A.err ? 'good' : '';
    $('btn-acc-sync').classList.toggle('hidden', !A.url);
    // a ban: until when and why; the administrators' screen for them
    const ban = A.ban;
    $('acc-ban').classList.toggle('hidden', !ban);
    if (ban) {
      $('acc-ban-d').textContent = (ban.until ? t('banUntil').replace('{d}', `${dateOf(ban.until)} ${timeOf(ban.until)}`) : t('banForever'))
        + (ban.why ? ' ' + t('banWhy').replace('{w}', ban.why) : '');
    }
    $('btn-acc-admin').classList.toggle('hidden', !A.role || !!ban || !d.openAdmin);
    const wait = A.renameAt > Date.now();
    $('acc-rename-when').textContent = wait ? t('accRenameAt').replace('{d}', dateOf(A.renameAt)) : '';
    $('acc-nick-in').disabled = wait;
    $('btn-acc-rename').disabled = wait;
    // the code: shown here if this phone has it (it made the account, or was
    // brought in with it); else a new one can be made
    $('acc-code-box').classList.toggle('hidden', !A.linked);
    $('acc-code').textContent = A.code ? '•••••-•••••-•••••' : '—';
    $('btn-acc-code').textContent = t(A.code ? 'accShow' : 'accNewCode');
    $('acc-code-d').textContent = t(A.code ? 'accCodeD' : 'accNoCode');
    $('acc-rec-box').classList.toggle('hidden', !A.url);
    $('btn-acc-rec-google').classList.toggle('hidden', !A.googleOn);
    // Google: link, or unlink
    $('acc-g-box').classList.toggle('hidden', !(A.googleOn && A.linked));
    $('acc-g-state').textContent = A.google ? '✓ ' + t('gOn') : '';
    $('acc-g-state').className = A.google ? 'good' : '';
    $('acc-g-d').textContent = t(A.google ? 'gOnD' : 'gD');
    $('acc-g-btn').textContent = t(A.google ? 'gUnlink' : 'gLink');
    $('btn-acc-google').classList.toggle('off', A.google);
    if (d.fitUI && $('scr-acc').classList.contains('on')) d.fitUI();
    $('btn-acc-del').textContent = t('accDel');
    $('btn-acc-del').classList.remove('armed');
  }
  let accBack = 'scr-title';
  function openAcc(e) {
    accBack = (e && e.currentTarget && e.currentTarget.dataset.ret) || 'scr-title';
    $('acc-nick-in').value = '';
    $('acc-nick-in').placeholder = A.nick;
    setMsg($('acc-rename-msg'), '', '');
    setMsg($('acc-rec-msg'), '', '');
    setMsg($('acc-g-msg'), '', '');
    fill();
    d.showScreen('scr-acc');
  }
  tap('btn-acc', openAcc);
  tap('btn-set-acc', openAcc);
  // back where it was opened from: the hero screen, the settings or the menu
  const leaveAcc = () => (accBack === 'scr-title' ? d.toTitle() : d.showScreen(accBack));
  tap('btn-acc-back', leaveAcc);
  tap('btn-acc-admin', () => d.openAdmin());
  tap('btn-acc-sync', async () => {
    const p = A.sync();
    fill();
    const r = await p;
    fill();
    d.toast(t(r ? 'accOffline' : 'accSyncDone'));
  });
  $('acc-nick-in').addEventListener('input', () => {
    const n = $('acc-nick-in').value, w = n ? nickProblem(n) : '';
    setMsg($('acc-rename-msg'), w ? why(w) : '', w ? 'bad' : '');
  });
  tap('btn-acc-rename', async () => {
    const n = $('acc-nick-in').value;
    if (!tidyNick(n)) return;
    setMsg($('acc-rename-msg'), t('nick_saving'), '');
    const r = await A.rename(n);
    if (r) { setMsg($('acc-rename-msg'), r === 'offline' ? t('nick_offline') : why(r), 'bad'); return; }
    $('acc-nick-in').value = '';
    setMsg($('acc-rename-msg'), t('accRenamed'), 'good');
    fill();
    chip();
  });
  tap('btn-acc-code', async () => {
    if (!A.code) {
      const r = await A.newCode();
      if (r) { d.toast(t('nick_offline')); return; }
      $('acc-code').textContent = A.code; $('acc-code-d').textContent = t('accCodeD');
      $('btn-acc-code').textContent = t('accCopy');
      d.toast(t('accCodeNew'));
      return;
    }
    const shown = $('acc-code').textContent === A.code;
    if (!shown) { $('acc-code').textContent = A.code; $('btn-acc-code').textContent = t('accCopy'); return; }
    const done = () => d.toast(t('accCopied'));
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(A.code).then(done, () => {});
  });
  tap('btn-acc-rec', async () => { if (await recover($('acc-rec-in'), $('acc-rec-msg'))) { fill(); chip(); } });
  // deleting: a second tap to be sure
  let armT = 0;
  tap('btn-acc-del', async () => {
    const b = $('btn-acc-del');
    if (!b.classList.contains('armed')) {
      b.classList.add('armed');
      b.textContent = t('accDelSure');
      clearTimeout(armT);
      armT = setTimeout(() => { b.classList.remove('armed'); b.textContent = t('accDel'); }, 5000);
      return;
    }
    clearTimeout(armT);
    const r = await A.remove();
    if (r) { d.toast(t('nick_offline')); fill(); return; }
    d.toast(t('accDeleted'));
    $('nick-in').value = '';
    openNick();
  });

  // ------------------------------------------------------------ privacy
  document.querySelectorAll('[data-priv]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault(); d.sound.resume(); d.sound.click();
    privBack = $('scr-nick').classList.contains('on') ? 'scr-nick' : 'scr-acc';
    $('priv-text').innerHTML = t('privHtml');
    $('priv-body').scrollTop = 0;
    d.showScreen('scr-priv');
  }));
  tap('btn-priv-back', () => d.showScreen(privBack));

  /** the back key (Android) or Esc: 'handled' when one of these screens took it */
  function back() {
    if ($('scr-priv').classList.contains('on')) { d.showScreen(privBack); return 'handled'; }
    if ($('scr-acc').classList.contains('on')) { leaveAcc(); return 'handled'; }
    return '';
  }
  return { chip, openNick, back, fill, maxLen: NICK_MAX, esc };
}
