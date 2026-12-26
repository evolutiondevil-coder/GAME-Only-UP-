// Support for the game: voluntary donations through the maker's own pages.
// Nothing in the game depends on them and nothing is unlocked by them.
// (A link with no address is not shown.)
export const SUPPORT = [
  { id: 'kofi', label: 'Ko-fi', url: 'https://ko-fi.com/borislavvartigorov' },
  { id: 'revolut', label: 'Revolut', url: 'https://revolut.me/borisldmt7' },
];

export const supportLinks = () => SUPPORT.filter((s) => s.url);

// Whether to ask him now, back in the menu, if he wants to support the game. Never while he plays; the first time
// when he has played for a while; then seldom, and only after he has played a good deal more; after a visit to one
// of the pages not for two months. (There is no "never again": he says "not now" and it is gone.)
//   s: what is kept { at: when he was asked last, p: how long he had played by then, gave: when he went to a page }
//   played: seconds played in all; here: seconds since the game was opened (a glance is no play)
export const ASK = { first: 5 * 60, here: 90, days: 7, more: 45 * 60, after: 60 };
const DAY = 864e5;
export function askNow(s, played, here, now = Date.now()) {
  s = s || {}; if (!supportLinks().length || played < ASK.first || here < ASK.here) return false;
  if (s.gave && now - s.gave < ASK.after * DAY && now >= s.gave) return false;
  return !s.at || now < s.at || (now - s.at >= ASK.days * DAY && played - (s.p || 0) >= ASK.more);
}

// Open a page in the phone's browser (the Android app never leaves the game
// itself, so it hands the link to the system); in a browser, in a new tab
export function openLink(url) {
  const A = window.AndroidLinks;
  if (A && typeof A.open === 'function') { A.open(url); return; }
  window.open(url, '_blank', 'noopener');
}
