// In the comic a checkpoint is heard in letters: one word pops up beside the
// hero, for a moment. Never over him or the way on, and never large: it is
// placed by the picture, so it takes the same small part of it from anywhere.
import * as THREE from 'three';

export const SHOUT = { TIME: 1.3, SIZE: 0.2, X: 0.5, Y: 0.16, HALF: [0.78, 0.66] };   // (how high it is, and how far from the middle: of the half of the picture)
const R = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(), P = new THREE.Vector3();

/** which side is free: the one away from the way on, as the camera sees it (1: right) */
export function sideOf(camera, hero, next) { R.setFromMatrixColumn(camera.matrixWorld, 0); return R.x * (next.x - hero.x) + R.z * (next.z - hero.z) > 0 ? -1 : 1; }

/** puts it there (pos), and returns its size: k is how far it has popped out, 0..1 */
export function shoutAt(camera, hero, side, k, pos) {
  const m = camera.matrixWorld, e = camera.projectionMatrix.elements, tx = 1 / e[0], ty = 1 / e[5]; R.setFromMatrixColumn(m, 0); U.setFromMatrixColumn(m, 1); F.setFromMatrixColumn(m, 2).negate(); P.setFromMatrixPosition(m);
  const d = Math.max(1.5, (hero.x - P.x) * F.x + (hero.y + 1 - P.y) * F.y + (hero.z - P.z) * F.z);
  pos.copy(P).addScaledVector(F, d).addScaledVector(R, side * SHOUT.X * d * tx).addScaledVector(U, SHOUT.Y * d * ty);
  return (k * SHOUT.SIZE * d * Math.min(tx, ty)) / SHOUT.HALF[1];
}
