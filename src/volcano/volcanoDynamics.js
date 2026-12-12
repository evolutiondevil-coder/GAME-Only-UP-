// THE VOLCANO: what moves and burns, on the shared clock T (the same for
// every player in a room). Called each physics step after the platforms move.
//   • the geysers blow ON seconds of every PERIOD (a field that is off does not lift);
//   • the pools of lava rise and fall (a tide);
//   • the falls of lava pour, then stop for a while;
//   • the fountains of lava spout up from the lake;
//   • the lava bombs come down where a glowing ring shows.
import { PHYS } from '../config.js';
import { VOLCANO, cycle, poolLevel, craterR } from './volcanoConfig.js';

const V = VOLCANO, GY = V.GEYSER, FT = V.FOUNTAIN, BM = V.BOMB, GS = V.GAS;
const RISE_T = 0.35;      // a fountain shoots up to its full height in this long

export function updateVolcanoDynamics(level, T) {
  for (const f of level.fields) {
    if (!f.geyser) continue;
    const ph = cycle(f, T);
    f.off = ph >= f.dur;
    // (rumbling before it blows: 0..1)
    f.warn = f.off && ph > f.period - GY.WARN ? (ph - (f.period - GY.WARN)) / GY.WARN : 0;
    f.ph = ph;
  }
  for (const p of level.pools) p.level = poolLevel(p, T);
  for (const f of level.lavafalls) {
    const ph = cycle(f, T);
    f.ph = ph;
    f.on = ph >= f.rest;                   // stops for `rest` seconds, then pours to the end of the cycle
    f.warn = !f.on && ph > f.rest - 0.9 ? (ph - (f.rest - 0.9)) / 0.9 : 0;   // (it drips before it pours again)
  }
  for (const f of level.fountains) {
    const ph = cycle(f, T);
    f.ph = ph;
    f.on = ph < f.dur;
    f.warn = !f.on && ph > f.period - FT.WARN ? (ph - (f.period - FT.WARN)) / FT.WARN : 0;
    const k = f.on ? Math.min(1, ph / RISE_T) * (ph > f.dur - 0.4 ? (f.dur - ph) / 0.4 : 1) : 0;
    f.top = f.y0 + (f.y1 - f.y0) * k;
  }
  for (const b of level.bombs) {
    const ph = cycle(b, T);
    b.hit = b.ph !== undefined && ph < b.ph;   // it came down this step
    b.ph = ph;
    b.warn = ph > b.period - BM.WARN ? (ph - (b.period - BM.WARN)) / BM.WARN : 0;
  }
}

export function initVolcanoDynamics(level) {
  for (const f of level.fountains) f.top = f.y0;
  updateVolcanoDynamics(level, 0);
}

// is the hero in lava (or under a fall or in a fountain of it)? null if not
export function volcanoHazard(level, p) {
  const R = PHYS.RADIUS;
  for (const q of level.pools) {
    if (p.y > q.level + 1 || p.y < q.y0 - 4) continue;
    const dx = p.x - q.x, dz = p.z - q.z;
    if (dx * dx + dz * dz < (q.r - 0.2) * (q.r - 0.2) && p.y < q.level - 0.06) return 'lava';
  }
  // the crater's lake
  const K = V.CRATER;
  if (p.y < K.LAKE_Y + 0.15 && Math.hypot(p.x, p.z) < craterR(K.LAKE_Y + 2) + 1) return 'lava';
  for (const f of level.lavafalls) {
    if (!f.on || p.y > f.y1 || p.y + PHYS.HEIGHT < f.y0) continue;
    const dx = p.x - f.x, dz = p.z - f.z;
    const a = dx * f.ux + dz * f.uz, b = -dx * f.uz + dz * f.ux;
    if (Math.abs(a) < f.thick + R && Math.abs(b) < f.half) return 'fall';
  }
  for (const f of level.fountains) {
    if (!f.on || p.y > f.top - 0.2 || p.y < f.y0) continue;
    const dx = p.x - f.x, dz = p.z - f.z;
    if (dx * dx + dz * dz < (f.r + R * 0.4) * (f.r + R * 0.4)) return 'fountain';
  }
  return null;
}

// a lava bomb that just came down near the hero: the push (or null)
export function bombHit(level, p) {
  for (const b of level.bombs) {
    if (!b.hit) continue;
    const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz);
    if (d > b.r + PHYS.RADIUS || p.y < b.y - 1 || p.y > b.y + 2.6) continue;
    // away from the middle of the blast (from the middle itself: out from the mountain)
    let nx = dx / (d || 1), nz = dz / (d || 1);
    if (d < 0.3) { const R = Math.hypot(b.x, b.z) || 1; nx = b.x / R; nz = b.z / R; }
    return { b, nx, nz, k: BM.KNOCK * (1 - 0.35 * d / b.r), up: BM.UP };
  }
  return null;
}

// the vents of hot gas: they carry you sideways (as the house's fans do)
export function makeVolcanoWind(level) {
  const fans = level.fans || [];
  if (!fans.length) return null;
  return (p, dt) => {
    const f = gasAt(fans, p.x, p.y + PHYS.HEIGHT * 0.5, p.z);
    if (!f) return;
    let v = GS.AIR * f.k;
    if (p.grounded) {
      const against = Math.max(0, Math.min(1, -(p.vx * f.f.nx + p.vz * f.f.nz) / (PHYS.RUN * 0.5)));
      v = GS.GROUND * f.k * (1 - against);
    }
    p.x += f.f.nx * v * dt; p.z += f.f.nz * v * dt;
  };
}
export function gasAt(fans, x, y, z) {
  for (let i = 0; i < fans.length; i++) {
    const f = fans[i];
    const ly = y - f.y;
    if (ly > f.r || ly < -f.r) continue;
    const dx = x - f.x, dz = z - f.z;
    const a = dx * f.nx + dz * f.nz;
    if (a < 0 || a > f.len) continue;
    const lx = dx - a * f.nx, lz = dz - a * f.nz;
    const d2 = lx * lx + lz * lz + ly * ly;
    if (d2 > f.r * f.r) continue;
    return { f, k: (1 - 0.5 * a / f.len) * (1 - 0.45 * Math.sqrt(d2) / f.r) };
  }
  return null;
}

