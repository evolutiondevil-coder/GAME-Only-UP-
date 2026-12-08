// A flat disc facing up, made of rings that get wider further out.
//
// Why not one big quad: a GPU interpolates positions and texture coordinates
// across a triangle hundreds of metres wide (and cut by the camera's near
// plane) with too little precision, especially on phones. Lines and textures
// drawn on it then wobble by a pixel or more from frame to frame whenever the
// camera moves: the ground "shimmers". With small triangles near the camera
// the error becomes invisible.
import * as THREE from 'three';

export function radialDisc(R, rings = 56, segs = 96, tile = 0) {
  const pos = [0, 0, 0], idx = [];
  for (let i = 1; i <= rings; i++) {
    const r = R * Math.pow(i / rings, 2.2);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      pos.push(Math.cos(a) * r, 0, -Math.sin(a) * r);
    }
  }
  const at = (i, j) => 1 + (i - 1) * segs + (j % segs);
  for (let j = 0; j < segs; j++) idx.push(0, at(1, j), at(1, j + 1));
  for (let i = 1; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = at(i, j), b = at(i, j + 1), c = at(i + 1, j), d = at(i + 1, j + 1);
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  if (tile) {
    const uv = new Float32Array((pos.length / 3) * 2);
    for (let k = 0, n = pos.length / 3; k < n; k++) { uv[k * 2] = pos[k * 3] / tile; uv[k * 2 + 1] = -pos[k * 3 + 2] / tile; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
