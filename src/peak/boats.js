// The boats of the Island, as one shape for the eye and for the feet: the floor
// goes on past the box one stands on (hx, hz) right up into the bow. The parts
// (peakParts.js) are drawn from it, and the physics stands on it (c.deck).
//   bow: m past the box; from: where the sides begin to close (of hz); full: how blunt
import { ovalDeck } from '../level.js';

export const BOATS = Object.freeze({
  rowboat: Object.freeze({ bow: 0.72, from: 0.5, full: 2.3 }),
  barge: Object.freeze({ bow: 0.45, from: 0.6, full: 4 }),
  motor: Object.freeze({ bow: 1.05, from: 0.4, full: 2.4 }),
  airship: Object.freeze({ bow: 0.8, from: 0.5, full: 2.3 }),
});
export const RAIL = 0.065;            // how thick the sides are
export const halfWide = (hx) => hx + RAIL + 0.03;      // half the width over the rails
/** how much of the width is left at z (1 at the middle, 0 at the tip) */
export const closes = (o, hz) => { const zt = hz * o.from, L = hz + o.bow; return (z) => Math.max(0, 1 - Math.max(0, (z - zt) / (L - zt)) ** o.full); };

/** the outline of the floor from the middle of the boat round its bow: [x, z, ...], its corners all bulging outwards */
export function bowDeck(o, hx, hz, n = 6) {
  const w = closes(o, hz), zt = hz * o.from, L = hz + o.bow, W = halfWide(hx) - RAIL, side = [];
  for (let k = 0; k < n; k++) { const z = zt + (L - zt) * Math.sin((k / n) * Math.PI / 2); side.push([W * w(z), z]); }
  return [...side.flat(), 0, L, ...side.reverse().flatMap(([x, z]) => [-x, z])];
}

/** what of a step reaches past its box and has to carry the hero too (SEA .. SNOW: the zones by number) */
export function deckOf(c) {
  switch (c.type) {
    case 'rowboat': return bowDeck(BOATS.rowboat, c.hx, c.hz);
    case 'box': return bowDeck(BOATS.barge, c.hx, c.hz);
    case 'ferry': return c.zone <= 1 ? bowDeck(BOATS.motor, c.hx, c.hz) : c.zone === 6 ? bowDeck(BOATS.airship, c.hx, c.hz) : null;
    // the whale's back, the rim of the geyser, the goat's own stone
    case 'throw': return c.zone <= 2 ? ovalDeck(2.15, 1.62) : c.zone === 4 ? ovalDeck(1.58, 1.58) : c.zone === 5 ? ovalDeck(0.78, 0.74, -c.hx - 0.72, 0) : null;
    default: return null;
  }
}
