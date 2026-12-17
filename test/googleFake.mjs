// A stand-in for Google in tests: a key pair of our own, its public half as a
// JWK set (as Google publishes its keys), and ID tokens signed with it.
const enc = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');

export async function fakeGoogle(kid = 'test-key') {
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const pub = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const jwks = { keys: [{ kty: 'RSA', kid, alg: 'RS256', use: 'sig', n: pub.n, e: pub.e }] };
  /** an ID token: { sub, aud, ... } over the usual fields */
  async function token(claims, o = {}) {
    const now = Math.floor((o.now || Date.now()) / 1000);
    const head = enc({ alg: o.alg || 'RS256', kid: o.kid || kid, typ: 'JWT' });
    const body = enc({ iss: 'https://accounts.google.com', iat: now, exp: now + 3600, email: 'nobody@example.com', ...claims });
    const sig = Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', (o.key || pair).privateKey, new TextEncoder().encode(head + '.' + body))).toString('base64url');
    return head + '.' + body + '.' + sig;
  }
  return { jwks, token, keys: async () => jwks.keys, pair };
}
