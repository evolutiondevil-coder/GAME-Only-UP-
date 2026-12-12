// THE JUNGLE: what moves on its own, on the shared clock T (the same for every
// player in a room). Called each physics step after the common platforms move.
//   • turtles and hippos dive now and then: bubbles first (warn), then down
//     under the water for a little while, then up again;
//   • the idols turn and bob (drawn only).

// where in its cycle a diving animal is: { y offset (0 up .. -depth), solid, warn 0..1 }
const DOWN_T = 0.55, UP_T = 0.8;
export function diveState(c, T) {
  const P = c.period, ph = (((T + c.phase) % P) + P) % P;
  const up = P - c.under - DOWN_T - UP_T;      // time on top
  if (ph < up - c.warnT) return { off: 0, warn: 0, solid: true };
  if (ph < up) return { off: 0, warn: (ph - (up - c.warnT)) / c.warnT, solid: true };
  if (ph < up + DOWN_T) {
    const k = (ph - up) / DOWN_T, off = -c.depth * k * k;
    return { off, warn: 1, solid: c.baseY + c.hy + off > c.wl - 0.12 };
  }
  if (ph < up + DOWN_T + c.under) return { off: -c.depth, warn: 0, solid: false };
  const k = 1 - (ph - up - DOWN_T - c.under) / UP_T, off = -c.depth * k * k;
  return { off, warn: 0, solid: c.baseY + c.hy + off > c.wl - 0.12 };
}

export function updateJungleDynamics(level, T) {
  const dyn = level.dives;
  for (let i = 0; i < dyn.length; i++) {
    const c = dyn[i];
    const st = diveState(c, T);
    // (a turtle on top paddles: a gentle bob)
    c.y = c.baseY + st.off + (st.off === 0 ? 0.03 * Math.sin(T * 1.7 + c.phase * 2) : 0);
    c.solid = st.solid;
    c.warn = st.warn;
    c.alpha = 1;
  }
}

export function resetJungleDynamics(level) {
  for (const c of level.dives) { c.y = c.baseY; c.solid = true; c.warn = 0; }
}
