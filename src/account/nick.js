// Nicknames: the same rules in the game and on the server.
//   3–16 characters: letters (Latin or Cyrillic), digits, a space, _ - .
//   no two alike: the same once lowercased and without spaces, _ - . (and with
//   look-alike Latin/Cyrillic letters taken as one), so "Bo_ri" and "bori" clash
export const NICK_MIN = 3, NICK_MAX = 16;

const OK = /^[A-Za-z0-9\u0400-\u04FF _.\-]+$/;
// Cyrillic letters that look like Latin ones count as the Latin letter
const LOOK = { а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's' };
// digits standing in for letters (for the word check only)
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };

const RESERVED = ['admin', 'administrator', 'moderator', 'mod', 'climbway', 'theclimbway', 'system', 'support', 'owner', 'official',
  'null', 'undefined', 'server', 'staff', 'admin1', 'bot', 'guest', 'player', 'igrach', 'играч', 'гост'];
// words a nickname may not hold (a short list; Bulgarian written in either alphabet)
const BAD = ['fuck', 'shit', 'bitch', 'cunt', 'nigg', 'fag', 'whore', 'slut', 'rape', 'nazi', 'hitler', 'porn', 'dick', 'pussy', 'asshole',
  'putka', 'путка', 'пичк', 'pichk', 'kurv', 'курв', 'eba', 'еба', 'ебе', 'шиб', 'shib', 'хуй', 'huj', 'мамка ти', 'mamka ti', 'педал', 'pedal', 'циган', 'cigan', 'kur', 'кур'];

/** the nickname as it is kept: trimmed, runs of spaces made one */
export function tidyNick(s) {
  return String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

/** the key two nicknames are compared by */
export function nickKey(s) {
  return tidyNick(s).toLowerCase().replace(/[ _.\-]/g, '').replace(/./g, (c) => LOOK[c] || c);
}

const plain = (s) => tidyNick(s).toLowerCase().replace(/./g, (c) => LOOK[c] || LEET[c] || c);

/** '' when it may be used, otherwise why not: 'short' | 'long' | 'chars' | 'taken' (reserved) | 'bad' */
export function nickProblem(s) {
  const n = tidyNick(s);
  if ([...n].length < NICK_MIN) return 'short';
  if ([...n].length > NICK_MAX) return 'long';
  if (!OK.test(n) || !/[A-Za-z\u0400-\u04FF0-9]/.test(n)) return 'chars';
  const k = nickKey(n);
  if (RESERVED.includes(k) || RESERVED.some((r) => r.length > 4 && k.startsWith(r))) return 'taken';
  const p = plain(n), q = p.replace(/[ _.\-]/g, '');
  // (a short bad word only as the whole word, a long one anywhere)
  for (const w of BAD) {
    const wl = plain(w);
    if (wl.length <= 3 ? p.split(/[ _.\-]+/).includes(wl) || q === wl : q.includes(wl.replace(/ /g, ''))) return 'bad';
  }
  return '';
}
