// THE GIANT'S HOUSE: the fans beside the route blow the hero sideways.
// The wind carries you like a moving platform does (it moves you, it does not
// change your speed); on the ground it pushes less, and less again when you
// walk against it.
import { PHYS } from '../config.js';
import { HOUSE } from './houseConfig.js';

const F = HOUSE.FAN;

// how hard a fan blows at a point (0: not at all), and the fan
export function fanAt(fans, x, y, z) {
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

export function makeHouseWind(level) {
  const fans = level.fans || [];
  if (!fans.length) return null;
  return (p, dt) => {
    const h = fanAt(fans, p.x, p.y + PHYS.HEIGHT * 0.5, p.z);
    if (!h) return;
    const { f, k } = h;
    let v = F.AIR * k;
    if (p.grounded) {
      const against = Math.max(0, Math.min(1, -(p.vx * f.nx + p.vz * f.nz) / (PHYS.RUN * 0.5)));
      v = F.GROUND * k * (1 - against);
    }
    p.x += f.nx * v * dt; p.z += f.nz * v * dt;
  };
}
