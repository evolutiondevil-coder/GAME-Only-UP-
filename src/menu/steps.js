// The steps in the air between the islands (and under the heroes): cream
// stones with a coloured top, of three kinds, many in one draw.
import * as THREE from 'three';
import { Kit, M, put, box, cyl, rock, shape } from './kit.js';

export const TOPS = ['#ff7a2b', '#ffc531', '#29b9f0', '#3ddc84', '#ff5fa2', '#8a7bff'];
const hex = () => shape('hex', () => new THREE.CylinderGeometry(1, 1, 1, 6));
const KINDS = [
  (o) => { put(o, box(1.05, 0.2, 1.05, 0.07), M('#fff8ea', 0.55)); put(o, box(0.82, 0.07, 0.82, 0.03), M('#ffffff', 0.45, { tint: 1 }), 0, 0.1, 0); },
  (o) => { put(o, cyl(0.58, 0.5, 0.2, 28), M('#fff8ea', 0.55)); put(o, cyl(0.46, 0.46, 0.07, 28), M('#ffffff', 0.45, { tint: 1 }), 0, 0.1, 0); },
  (o) => { put(o, hex(), M('#fff8ea', 0.55, { flat: true }), 0, 0, 0, 0, 0, 0, [0.6, 0.2, 0.6]); put(o, hex(), M('#ffffff', 0.45, { tint: 1, flat: true }), 0, 0.1, 0, 0, 0, 0, [0.47, 0.07, 0.47]); },
  // (under a hero: larger, on a stone)
  (o) => { put(o, cyl(0.95, 0.84, 0.28, 32), M('#fff8ea', 0.55), 0, -0.14, 0); put(o, cyl(0.8, 0.8, 0.07, 32), M('#ffffff', 0.45, { tint: 1 }), 0, 0, 0); put(o, rock(1, 1, 0.17), M('#8a7b6c', 0.9, { flat: true }), 0, -0.72, 0, 0, 0.6, 0, [0.74, 0.72, 0.74]); },
];
/** the height of a step's top over its middle */
export const TOP = 0.135;

export class Steps {
  /** list: { kind, color } for each */
  constructor(list, material, parent) {
    this.at = list.map(() => null); this.o = new THREE.Object3D(); this.sets = [];
    const c = new THREE.Color();
    KINDS.forEach((f, k) => {
      const mine = list.map((s, i) => [s, i]).filter(([s]) => s.kind === k);
      if (!mine.length) return;
      const kit = new Kit(400); f(kit.top); kit.shade(0.1, 4, 0.5);
      const m = new THREE.InstancedMesh(kit.geometry(), material, mine.length);
      mine.forEach(([s, i], j) => { this.at[i] = [m, j]; m.setColorAt(j, c.set(s.color)); });
      m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
      parent.add(m); this.sets.push(m);
    });
  }
  set(i, x, y, z, yaw = 0, s = 1) { const [m, j] = this.at[i], o = this.o; o.position.set(x, y, z); o.rotation.set(0, yaw, 0); o.scale.setScalar(Math.max(1e-3, s)); o.updateMatrix(); m.setMatrixAt(j, o.matrix); }
  done() { for (const m of this.sets) m.instanceMatrix.needsUpdate = true; }
}
