// Support for the game: voluntary donations through the maker's own pages.
// Nothing in the game depends on them and nothing is unlocked by them.
// (A link with no address is not shown.)
import { PORTAL } from './portal.js';

export const SUPPORT = [
  { id: 'kofi', label: 'Ko-fi', url: 'https://ko-fi.com/borislavvartigorov' },
  { id: 'revolut', label: 'Revolut', url: 'https://revolut.me/borisldmt7' },
];

export const supportLinks = () => (PORTAL ? [] : SUPPORT.filter((s) => s.url));

// Open a page in the phone's browser (the Android app never leaves the game
// itself, so it hands the link to the system); in a browser, in a new tab
export function openLink(url) {
  const A = window.AndroidLinks;
  if (A && typeof A.open === 'function') { A.open(url); return; }
  window.open(url, '_blank', 'noopener');
}
