// Sign in with Google (optional, on top of the nickname).
//
// The phone (Android, Credential Manager) or, in a browser, the server's own
// sign-in page (/acc/gweb, server/accounts.mjs) gives a Google ID token; the server
// checks it against Google's public keys and keeps only a SHA-256 of the
// Google account's number ("sub") with the game account: no e-mail, no name.
//
// GOOGLE_CLIENT_ID is the "Web application" OAuth client of the game's Google
// Cloud project (the Android client is matched by the app's package and its
// signing key; the token's audience is this one). Empty: no Google buttons.
// It is not a secret: it is in every token Google issues for the game.
export const GOOGLE_CLIENT_ID = '664671831086-60sibvlru2ff64vn2kj5hrar6k97v1dd.apps.googleusercontent.com';

const ISS = new Set(['accounts.google.com', 'https://accounts.google.com']);
export const GOOGLE_CERTS = 'https://www.googleapis.com/oauth2/v3/certs';

function b64d(s) {
  s = String(s).replace(/-/g, '+').replace(/_/g, '/');
  s += '='.repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
const json = (u8) => JSON.parse(new TextDecoder().decode(u8));

/** Google's public keys, kept as long as Google says they may be (at most a day) */
export function googleKeys(fetchFn = (u) => fetch(u)) {
  let keys = null, until = 0;
  return async (now = Date.now(), fresh = false) => {
    if (keys && now < until && !fresh) return keys;
    const r = await fetchFn(GOOGLE_CERTS);
    if (!r.ok) throw new Error('google certs ' + r.status);
    const m = /max-age=(\d+)/.exec((r.headers && r.headers.get && r.headers.get('cache-control')) || '');
    keys = (await r.json()).keys || [];
    until = now + Math.min(86400, m ? +m[1] : 3600) * 1000;
    return keys;
  };
}

/**
 * a Google ID token checked: signed by Google (RS256), for this game, not
 * expired -> { sub } or { error }
 * o: { clientId, keys(now, fresh) -> JWKs, now }
 */
export async function verifyGoogle(token, o) {
  const now = o.now || Date.now();
  const parts = String(token || '').split('.');
  if (parts.length !== 3 || token.length > 4096) return { error: 'form' };
  let head, body;
  try { head = json(b64d(parts[0])); body = json(b64d(parts[1])); } catch { return { error: 'form' }; }
  if (head.alg !== 'RS256' || !head.kid) return { error: 'alg' };
  let keys;
  try {
    keys = await o.keys(now);
    // (Google turns its keys over now and then: once more, fresh)
    if (!keys.some((k) => k.kid === head.kid)) keys = await o.keys(now, true);
  } catch { return { error: 'keys' }; }
  const jwk = keys.find((k) => k.kid === head.kid);
  if (!jwk) return { error: 'kid' };
  let ok = false;
  try {
    const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64d(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  } catch { ok = false; }
  if (!ok) return { error: 'sig' };
  const aud = Array.isArray(body.aud) ? body.aud : [body.aud];
  if (!o.clientId || !aud.includes(o.clientId)) return { error: 'aud' };
  if (!ISS.has(body.iss)) return { error: 'iss' };
  // (a minute of grace for clocks that differ)
  if (!(body.exp * 1000 > now - 60000)) return { error: 'exp' };
  if (body.iat && body.iat * 1000 > now + 300000) return { error: 'iat' };
  if (typeof body.sub !== 'string' || !body.sub || body.sub.length > 255) return { error: 'sub' };
  return { sub: body.sub };
}
