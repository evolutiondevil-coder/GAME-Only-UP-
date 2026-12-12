// THE VOLCANO: the mountain itself as a wall for the hero. The slope, the
// crater's wall and the lava dome have no colliders (they are round and
// slope); instead the hero is kept out of them here, after each move.
import { PHYS } from '../config.js';
import { VOLCANO, coneR, craterR, domeR } from './volcanoConfig.js';

const RIM = VOLCANO.CONE.RIM, D = VOLCANO.DOME, K = VOLCANO.CRATER;
export const VOLCANO_WORLD_R = 262;

export function makeVolcanoBounds(level) {
  const g = level.goal, gTop = g.y + g.hy, neck = g.r * 0.72;
  const R = PHYS.RADIUS + 0.02;
  return (p) => {
    let d = Math.hypot(p.x, p.z);
    const push = (to) => { const k = to / (d || 1e-6); p.x *= k; p.z *= k; d = to; };
    const y = p.y;
    if (y < RIM) {
      // the slope outside, the crater's wall inside (rock between them)
      const cr = coneR(y), ir = craterR(y);
      if (d < cr + R && d > ir - R) {
        if (ir > 0 && d < (ir + cr) / 2) push(Math.max(0, ir - R)); else push(cr + R);
      }
    }
    // the lava dome, and the plug of rock under the top
    if (y > K.LAKE_Y - 2 && y < D.TOP) {
      const dr = domeR(y);
      if (d < dr + R) push(dr + R);
    } else if (y >= D.TOP && y < gTop - 0.3 && d < neck + R) push(neck + R);
    if (d > VOLCANO_WORLD_R) push(VOLCANO_WORLD_R);
  };
}

// the camera: is a point inside the mountain? (the camera's rig pulls in in front of it)
export function inVolcano(x, y, z, pad = 0.4) {
  const d = Math.hypot(x, z);
  if (y < 0) return true;
  if (y < RIM) {
    const cr = coneR(y), ir = craterR(y);
    if (d < cr + pad && d > ir - pad) return true;
  } else if (y < RIM + 0.6 && d > K.RIM_R - 0.5 && d < VOLCANO.CONE.TOP_R + 0.5) return true;
  if (y > K.LAKE_Y - 2 && y < D.TOP && d < domeR(y) + pad) return true;
  if (y > K.LAKE_Y - 40 && y < K.LAKE_Y + 0.3 && d < K.LAKE_R + 2) return true;   // (under the lake's lava)
  return false;
}
