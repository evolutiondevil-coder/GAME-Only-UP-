// The game on a site for web games (itch.io, CrazyGames...): tools/portal.mjs
// marks its page with <html data-portal>. Those sites do not want a sign-in of
// the game's own, links that lead out of the game or its own way to be paid, and
// their players come from everywhere. So there: no account (the progress stays in
// the browser), no leaderboard, no links, no Wi-Fi tab (it works only in the
// app), and the language is the browser's: Bulgarian, or else English.
export const PORTAL = typeof document !== 'undefined' && document.documentElement.hasAttribute('data-portal');
export const portalLang = (langs) => (/^bg\b/i.test(langs[0] || '') ? 'bg' : 'en');
