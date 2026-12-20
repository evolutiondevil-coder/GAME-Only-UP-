// A flag's pole stands just outside its platform's edge (a bracket holds it
// to the side, under the top), so nobody walks through it: the platform's top
// is all free, the pole is solid, and its cloth streams out away from the
// platform. The same for every map; each world draws its own pole and cloth.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addSolid, extentAlong } from './level.js';

export const POLE_OUT = 0.12;   // the pole's axis, outside the edge
export const POLE_LOW = 0.45;   // it reaches this far below the top (the bracket's there)

// where the pole of a platform's flag goes, out along (dx, dz) from its centre
export function poleSpot(c, dx, dz) {
  const off = (c.shape === 'cyl' ? c.r : extentAlong(c, dx, dz)) + POLE_OUT;
  return { x: c.x + dx * off, z: c.z + dz * off };
}

// the pole as a solid: from under the top to `h` over it (no step, no grab)
export function poleSolid(level, x, top, z, h, r = 0.08) {
  const hy = (h + POLE_LOW) / 2;
  return addSolid(level, { shape: 'cyl', r, hy, x, y: top - POLE_LOW + hy, z, type: 'flagpole' });
}

// the pole's foot under the top and the bracket back to the platform's side,
// in the flag's own frame (origin at the pole, on the top); (dx, dz) points out
export function poleMount(dx, dz, r = 0.05) {
  const L = POLE_OUT + 0.08;
  const stub = new THREE.CylinderGeometry(r, r, POLE_LOW + 0.02, 8).translate(0, -(POLE_LOW - 0.02) / 2, 0);
  const arm = new THREE.BoxGeometry(L, 0.1, 0.14).translate(-L / 2, -POLE_LOW + 0.12, 0).rotateY(Math.atan2(-dz, dx));
  return mergeGeometries([stub, arm]);
}
