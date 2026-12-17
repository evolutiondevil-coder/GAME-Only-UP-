// Saved data: localStorage, and on Android also the app's own preferences.
// The WebView writes localStorage to disk only every few seconds, so a choice
// made just before the app is closed (swiped away) could be lost and the menu
// would come back with the one before. The app's preferences are written for
// sure when it goes to the background, so they are read first. The large
// ghost recordings stay in localStorage only.
const PREFIX = 'neonspire.';
const N = (() => { try { return typeof window !== 'undefined' && window.NativeStore ? window.NativeStore : null; } catch { return null; } })();
const mirrored = (key) => !!N && !key.includes('ghost');

export function load(key, fallback) {
  try {
    const k = PREFIX + key;
    let raw = null;
    if (mirrored(key)) {
      raw = N.get(k);
      // first start after an update: carry over what localStorage has
      if (raw == null) { raw = localStorage.getItem(k); if (raw != null) N.set(k, raw); }
    } else raw = localStorage.getItem(k);
    if (raw == null) return fallback;
    const v = JSON.parse(raw);
    return v == null ? fallback : v;
  } catch { return fallback; }
}
// told of every save (the account: something new to keep in the cloud)
let saved = null;
export function onSave(fn) { saved = fn; }
export function save(key, value) {
  const raw = JSON.stringify(value);
  if (saved) try { saved(key); } catch { /* ignore */ }
  try { localStorage.setItem(PREFIX + key, raw); } catch { /* storage full or disabled */ }
  try { if (mirrored(key)) N.set(PREFIX + key, raw); } catch { /* ignore */ }
}
export function remove(key) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
  // (kept as an explicit "nothing", so an older copy in localStorage cannot come back)
  try { if (mirrored(key)) N.set(PREFIX + key, 'null'); } catch { /* ignore */ }
}
