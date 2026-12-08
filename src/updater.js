// Обновления от GitHub (само в приложението за Android).
// Нативната част (android/.../Updater.java) проверява последното издание на
// играта в GitHub, сваля APK файла и го подава на инсталатора на Android.
// Тук е прозорецът: пита играча дали да изтегли новата версия, показва
// напредъка и грешките. Никога не прекъсва изкачване: ако новата версия се
// намери по време на игра, питането чака до менюто. В браузъра нищо от това
// не се показва (там играта винаги е последната версия).
import { t } from './i18n.js';
import * as store from './storage.js';

const A = window.AndroidUpdater || null;
/** има ли обновления (само в приложението) */
export const canUpdate = !!A;

const $ = (id) => document.getElementById(id);
let offer = null;          // последната намерена версия: { version, current, url, size, notes }
let mode = '';             // '' (затворен), 'offer', 'download', 'permission', 'installing', 'error'
let errStage = '';         // къде беше грешката: check / download / verify / install
let pending = false;       // намерена по време на изкачване: питаме в менюто
let manualPending = false; // играчът натисна „Провери сега“ и чака отговор
let opts = { canAsk: () => true, toast: () => {} };

/** версията на инсталираното приложение (например „1.1.0“) */
export function appVersion() {
  if (!A) return '';
  try { return JSON.parse(A.version()).name || ''; } catch { return ''; }
}

/**
 * o.canAsk(): може ли сега да се покаже прозорецът (не по време на изкачване)
 * o.toast(text): кратко съобщение в играта
 */
export function initUpdater(o) {
  Object.assign(opts, o);
  if (!A) return;
  window.__upd = onEvent;
  $('upd-yes').addEventListener('click', yes);
  $('upd-no').addEventListener('click', no);
  $('upd-skip').addEventListener('click', skip);
  setInterval(() => {
    if (pending && !mode && opts.canAsk()) { pending = false; show('offer'); }
  }, 1000);
}

/** провери за нова версия; manual — от бутона в настройките (казва и „няма нова“) */
export function checkForUpdate(manual) {
  if (!A) return;
  if (manual) { manualPending = true; setChecking(true); }
  A.check(!!manual);
}

export const updaterOpen = () => !!mode;
/** бутонът „назад“ на Android: като „По-късно“ / „Откажи“ */
export function updaterBack() { no(); }

// ------------------------------------------------------------------ събития от Android

function onEvent(e) {
  switch (e.t) {
    case 'found': {
      const manual = e.manual || manualPending;
      manualPending = false;
      setChecking(false);
      offer = e;
      if (!manual && store.load('updSkip', '') === e.version) return;   // играчът я пропусна
      if (mode === 'download' || mode === 'installing') return;
      if (opts.canAsk()) show('offer');
      else { pending = true; opts.toast(t('updFoundLater')); }
      break;
    }
    case 'none': {
      const manual = e.manual || manualPending;
      manualPending = false;
      setChecking(false);
      if (manual) opts.toast(t('updLatest').replace('{v}', appVersion()));
      break;
    }
    case 'progress':
      if (mode === 'download') progress(e.done, e.total);
      break;
    case 'cancelled':
      if (mode === 'download') close();
      break;
    case 'permission':
      show('permission');
      break;
    case 'installing':
      show('installing');
      break;
    case 'error': {
      const manual = e.manual || manualPending;
      if (e.stage === 'check') { manualPending = false; setChecking(false); }
      if (e.stage === 'check' && !manual) return;   // тихо: ще опита при следващо пускане
      errStage = e.stage;
      show('error', e.code);
      break;
    }
    default:
  }
}

// ------------------------------------------------------------------ прозорецът

function show(m, code) {
  mode = m;
  const el = $('upd'), yesB = $('upd-yes'), noB = $('upd-no'), skipB = $('upd-skip');
  const set = (title, text, yesT, noT, notes = '', bar = false, skipT = '') => {
    $('upd-title').textContent = title;
    $('upd-text').textContent = text;
    $('upd-notes').textContent = notes;
    $('upd-bar').classList.toggle('on', bar);
    yesB.textContent = yesT; yesB.classList.toggle('hidden', !yesT);
    noB.textContent = noT;
    skipB.textContent = skipT; skipB.classList.toggle('hidden', !skipT);
    $('upd-btns').classList.toggle('one', !yesT);
  };
  const o = offer || {};
  if (m === 'offer') {
    const mb = o.size ? ` (${(o.size / 1048576).toFixed(1)} MB)` : '';
    set(t('updTitle'), t('updText').replace('{v}', o.version).replace('{c}', o.current) + mb,
      t('updDownload'), t('updLaterBtn'), o.notes ? `${t('updNew')}\n${o.notes}` : '', false, t('updSkip'));
  } else if (m === 'download') {
    set(t('updTitle'), t('updProgress').replace('{p}', '0'), '', t('updCancel'), '', true);
    progress(0, o.size || 0);
  } else if (m === 'permission') {
    set(t('updTitle'), t('updPerm'), t('updInstall'), t('updLaterBtn'));
  } else if (m === 'installing') {
    set(t('updTitle'), t('updInstalling'), '', t('updOk'));
  } else if (m === 'error') {
    set(t('updFailT'), t('updFail').replace('{e}', t('updErr_' + code) === 'updErr_' + code ? code : t('updErr_' + code)),
      t('updRetry'), t('updClose'));
  }
  el.classList.add('on');
}

function progress(done, total) {
  const p = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  $('upd-bar').firstElementChild.style.width = p + '%';
  $('upd-text').textContent = t('updProgress').replace('{p}', String(p));
}

function close() {
  mode = '';
  $('upd').classList.remove('on');
}

function yes() {
  if (mode === 'offer' && offer) { show('download'); A.download(offer.url); }
  else if (mode === 'permission') A.install();
  else if (mode === 'error') {
    if (errStage === 'check' || !offer) { close(); checkForUpdate(true); }
    else if (errStage === 'install') A.install();
    else { show('download'); A.download(offer.url); }
  }
}

function no() {
  if (mode === 'download') A.cancel();
  close();
}

function skip() {
  if (offer) store.save('updSkip', offer.version);
  close();
}

function setChecking(on) {
  const b = $('btn-upd-check');
  if (!b) return;
  b.disabled = on;
  b.firstElementChild.textContent = t(on ? 'updChecking' : 'checkNow');
}
