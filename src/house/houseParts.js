// THE GIANT'S HOUSE: how each platform looks. partsOf(c) gives the pieces of
// one platform in its own frame (centre of the collider at 0, top at +hy) as
// { geo, mat } with a material key of HouseMats (houseMats.js).
import * as THREE from 'three';
import { box, cylinder } from '../real/geometry.js';

const P = (geo, mat) => ({ geo, mat });
// a stable pick from a list by the platform's id
export const pick = (arr, id, salt = 0) => arr[((id + salt * 7919) * 2654435761 >>> 0) % arr.length];
const at = (g, x, y, z) => g.translate(x, y, z);

const CAP = ['#c8302a', '#1f5fae', '#2e8b3e', '#d9a21c', '#e8e8e8', '#7b2fa0'];
const BOOK = ['#7a1f1f', '#1f3f7a', '#2f6a3a', '#8a6a1a', '#5a2a6a', '#b04a1a', '#1a5a6a', '#333a44'];
const LEGO = ['#d42a1e', '#1e5ad4', '#f2c414', '#2a9a3a', '#f4f4f4', '#ff7a1a'];
const CRAYON = ['#e8312a', '#2a5ae8', '#f2d21a', '#2ab04a', '#9a3ae8', '#ff8a1a', '#e84aa8', '#3ac8e8'];
const THREAD = ['#c8302a', '#2a6ac8', '#e8c41a', '#2e9a4a', '#e85aa0', '#f0f0f0'];
const LEAF = ['#d2691e', '#c0392b', '#e0a030', '#7a9a2a', '#b8541a'];
const TOP = [['#e63946', '#f1faee'], ['#1d6fd8', '#ffd23f'], ['#2a9d4a', '#ffffff'], ['#ff7a1a', '#3a2aa8']];

// a zigzag edge for a bottle cap
function crimp(g, r, n, k) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
    if (d < r * 0.9) continue;
    const s = 1 + k * Math.cos(Math.atan2(z, x) * n);
    p.setX(i, x * s); p.setZ(i, z * s);
  }
  g.computeVertexNormals();
  return g;
}
// a flat outline (in x, z) given a depth, top at y = top
function slab(shape, depth, top) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(Math.PI / 2);
  g.translate(0, top, 0);
  return g;
}
// a leaf or a feather: pointed at both ends, widest a little forward
function leafShape(hw, hl, fat = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, -hl);
  s.bezierCurveTo(hw * 1.2 * fat, -hl * 0.6, hw * 1.15 * fat, hl * 0.4, 0, hl);
  s.bezierCurveTo(-hw * 1.15 * fat, hl * 0.4, -hw * 1.2 * fat, -hl * 0.6, 0, -hl);
  return s;
}
function starShape(r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.48 : r;
    if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
  return s;
}
const disc = (r, y, seg = 40) => new THREE.CircleGeometry(r, seg).rotateX(-Math.PI / 2).translate(0, y, 0);
const ring = (r0, r1, y, seg = 48) => new THREE.RingGeometry(r0, r1, seg).rotateX(-Math.PI / 2).translate(0, y, 0);
const cyl = (r0, r1, h, seg = 24) => new THREE.CylinderGeometry(r0, r1, h, seg);
const ball = (r, w = 16, h = 10) => new THREE.SphereGeometry(r, w, h);

export function partsOf(c) {
  const { hx, hy, hz, r, id } = c;
  const w = hx * 2, h = hy * 2, d = hz * 2;
  const out = [];
  const add = (geo, mat) => out.push(P(geo, mat));
  switch (c.type) {
    // ------------------------------------------------------------ the kitchen
    case 'cap': {
      add(crimp(cyl(r, r, h, 48), r, 24, 0.045), 'paint:' + pick(CAP, id));
      add(ring(r * 0.5, r * 0.66, hy + 0.012), 'paint:#f4f1e8');
      break;
    }
    case 'sugar': add(box(w, h, d, 0.1, [0.6, 0.6]), 'sugar'); break;
    case 'spoon': {
      add(at(box(w * 0.5, 0.12, d - 1.8, 0.04, [1, 1]), 0, hy - 0.06, -0.9), 'metal:silver');
      const bowl = new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(hx, 0.3, 1.0);
      add(at(bowl, 0, hy, hz - 1.0), 'metal:silver');
      add(at(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2).scale(hx, 1, 1.0), 0, hy, hz - 1.0), 'metal:silver');
      break;
    }
    case 'matchbox': {
      add(box(w, h, d, 0.04, [1, 1]), 'paint:#e9dcc0');
      add(new THREE.PlaneGeometry(w * 0.96, d * 0.94).rotateX(-Math.PI / 2).translate(0, hy + 0.015, 0), 'match');
      add(at(box(0.05, h * 0.8, d * 0.9, 0, [1, 1]), hx + 0.01, 0, 0), 'matte:#5a3a28');
      add(at(box(0.05, h * 0.8, d * 0.9, 0, [1, 1]), -hx - 0.01, 0, 0), 'matte:#5a3a28');
      break;
    }
    case 'honey': {
      add(at(box(w, h - 0.06, d, 0.14, [1, 1]), 0, -0.03, 0), 'bread');
      add(new THREE.PlaneGeometry(w - 0.2, d - 0.2).rotateX(-Math.PI / 2).translate(0, hy - 0.055, 0), 'toast');
      add(at(box(w * 0.78, 0.1, d * 0.74, 0.05, [1, 1]), 0, hy - 0.05, 0), 'honey');
      for (const [x, z] of [[hx * 0.8, 0.2], [-hx * 0.5, hz * 0.8]]) add(at(ball(0.16, 10, 6).scale(1, 1.6, 1), x, hy - 0.3, z), 'honey');
      break;
    }
    case 'slime': add(box(w, h, d, 0.22, [1, 1]), 'slime'); break;
    case 'cookie': {
      add(cylinder(r, h, 0.09, [1, 1], 32), 'cookie');
      const n = 7;
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + id, rr = r * (0.2 + 0.6 * ((i * 37 + id) % 10) / 10);
        add(at(ball(0.13, 8, 5), Math.cos(a) * rr, hy - 0.04, Math.sin(a) * rr), 'matte:#4a2812');
      }
      break;
    }
    case 'sponge': {
      add(at(cylinder(r, h - 0.14, 0.06, [1, 1], 28), 0, -0.07, 0), 'foam:#f2cf3a');
      add(at(cylinder(r, 0.14, 0.03, [1, 1], 28), 0, hy - 0.07, 0), 'foam:#2f8a3a');
      break;
    }
    case 'plate': {
      add(cylinder(r, h, 0.08, [1, 1], 48), 'ceramic');
      add(ring(r * 0.84, r * 0.95, hy + 0.01), 'paint:#2f5fa8');
      break;
    }
    case 'hub': {
      add(cyl(0.36, 0.36, 0.8, 16).translate(0, -0.1, 0), 'glass');
      add(cyl(0.37, 0.37, 0.25, 16).translate(0, 0.38, 0), 'metal:steel');
      break;
    }
    case 'spoonArm': add(box(w * 1.4, h * 0.45, d, 0.08, [1, 1]), 'metal:silver'); break;
    case 'toast': {
      add(box(w, h, d, 0.1, [1, 1]), 'bread');
      add(new THREE.PlaneGeometry(w - 0.16, d - 0.16).rotateX(-Math.PI / 2).translate(0, hy + 0.004, 0), 'toast');
      break;
    }
    case 'toaster': {
      add(box(w, h, d, 0.35, [1, 1]), 'metal:steel');
      for (const x of [-0.45, 0.45]) add(new THREE.PlaneGeometry(0.28, d * 0.7).rotateX(-Math.PI / 2).translate(x, hy + 0.01, 0), 'black');
      add(at(box(0.2, 0.3, 0.5, 0.05, [1, 1]), hx + 0.1, hy * 0.3, 0), 'black');
      break;
    }
    // ------------------------------------------------------------ the living room
    case 'book': {
      const col = 'paint:' + pick(BOOK, id);
      add(at(box(w, 0.07, d, 0.02, [1, 1]), 0, hy - 0.035, 0), col);
      add(at(box(w, 0.07, d, 0.02, [1, 1]), 0, -hy + 0.035, 0), col);
      add(at(box(0.09, h, d, 0.02, [1, 1]), -hx + 0.045, 0, 0), col);
      add(at(box(w - 0.14, h - 0.12, d - 0.1, 0, [0.4, 0.4]), 0.02, 0, 0), 'pages');
      break;
    }
    case 'coin': {
      const pts = [[0, hy - 0.025], [r - 0.17, hy - 0.025], [r - 0.12, hy], [r - 0.03, hy], [r, hy - 0.03], [r, -hy + 0.03], [r - 0.03, -hy], [0, -hy]]
        .map(([a, b]) => new THREE.Vector2(a, b));
      add(new THREE.LatheGeometry(pts, 48), pick(['metal:gold', 'metal:silver', 'metal:copper'], id));
      add(ring(r * 0.3, r * 0.36, hy - 0.02), pick(['metal:gold', 'metal:silver', 'metal:copper'], id));
      break;
    }
    case 'domino': {
      add(box(w, h, d, 0.1, [1, 1]), 'gloss:#141414');
      add(new THREE.PlaneGeometry(w * 0.8, 0.06).rotateX(-Math.PI / 2).translate(0, hy + 0.012, 0), 'paint:#f2f2f2');
      const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
      for (const [half, n] of [[-1, (id * 3) % 7], [1, (id * 5 + 2) % 7]]) {
        for (const [px, pz] of PIPS[n]) add(at(cyl(0.11, 0.11, 0.03, 10), px * 0.36, hy + 0.0, half * 0.7 + pz * 0.36), 'paint:#f2f2f2');
      }
      break;
    }
    case 'record': {
      add(cylinder(r, h, 0.05, [1, 1], 64), 'metal:steel');
      add(disc(r * 0.97, hy + 0.006, 64), 'record:' + (id % 4));
      break;
    }
    case 'cushion': {
      const pts = [];
      for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 10; pts.push(new THREE.Vector2(r * (0.82 + 0.18 * Math.cos(a)), Math.sin(a) * hy)); }
      pts.unshift(new THREE.Vector2(0, -hy)); pts.push(new THREE.Vector2(0, hy));
      add(new THREE.LatheGeometry(pts, 28), 'fabric:#b3382c');
      add(at(cyl(0.16, 0.16, 0.06, 12), 0, hy, 0), 'paint:#f0c24a');
      break;
    }
    case 'lamp': add(box(w, h, d, 0.12, [1, 1]), 'glow'); break;
    case 'hand': {
      add(box(0.5, h, d - 1.2, 0.04, [1, 1]).translate(0, 0, -0.6), 'gloss:#1a1a1a');
      add(at(new THREE.CylinderGeometry(0.62, 0.62, h, 4).scale(1, 1, 1.9), 0, 0, hz - 1.0), 'gloss:#1a1a1a');
      add(cyl(0.55, 0.55, h + 0.02, 20), 'metal:brass');
      add(at(cyl(0.38, 0.38, h, 16), 0, 0, -hz + 0.4), 'gloss:#1a1a1a');
      break;
    }
    // ------------------------------------------------------------ the children's room
    case 'block': add(box(w, h, d, 0.06, [w, h], 0.5, 0.5), 'block:' + (id % 4)); break;
    case 'lego': {
      const col = 'plastic:' + pick(LEGO, id);
      add(at(box(w, h - 0.17, d, 0.03, [1, 1]), 0, -0.085, 0), col);
      for (const x of [-0.42, 0.42]) for (const z of [-1.23, -0.41, 0.41, 1.23]) add(at(cyl(0.25, 0.25, 0.17, 16), x, hy - 0.085, z), col);
      break;
    }
    case 'crayon': {
      const col = 'wax:' + pick(CRAYON, id);
      const g = cyl(0.58, 0.58, d - 0.9, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6).translate(0, 0, -0.45);
      add(g, col);
      add(cyl(0.6, 0.6, d * 0.55, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6).translate(0, 0, -0.5), 'paper:' + pick(CRAYON, id));
      add(new THREE.ConeGeometry(0.58, 0.9, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6).translate(0, 0, hz - 0.45), col);
      break;
    }
    case 'top': {
      const [a, b] = pick(TOP, id);
      add(cylinder(r, 0.3, 0.06, [1, 1], 40).translate(0, hy - 0.15, 0), 'plastic:' + a);
      for (let i = 0; i < 8; i++) add(new THREE.CircleGeometry(r * 0.96, 5, i * Math.PI / 4, Math.PI / 4).rotateX(-Math.PI / 2).translate(0, hy + 0.006, 0), 'plastic:' + (i % 2 ? a : b));
      add(new THREE.ConeGeometry(r * 0.92, 2.4, 32).rotateX(Math.PI).translate(0, hy - 0.3 - 1.2, 0), 'plastic:' + b);
      add(at(ring(r * 0.45, r * 0.55, 0), 0, hy - 0.9, 0), 'plastic:' + a);
      break;
    }
    case 'trampoline': {
      add(at(new THREE.TorusGeometry(r - 0.12, 0.13, 8, 32).rotateX(Math.PI / 2), 0, hy - 0.12, 0), 'plastic:#2a6ad8');
      add(disc(r - 0.2, hy - 0.06, 32), 'rubber:#1a1a1a');
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; add(at(cyl(0.07, 0.07, 1.2, 8), Math.cos(a) * (r - 0.15), hy - 0.75, Math.sin(a) * (r - 0.15)), 'metal:steel'); }
      break;
    }
    case 'star': {
      add(slab(starShape(1.45), h, hy), 'glow');
      break;
    }
    case 'train': {
      const col = 'plastic:' + pick(['#d63a2a', '#2a6ad6', '#2e9a3e', '#e8b41a'], id);
      add(at(box(w, h - 0.62, d, 0.08, [1, 1]), 0, 0.19, 0), col);
      add(at(box(w + 0.1, 0.14, d + 0.1, 0.03, [1.2, 1.2]), 0, hy - 0.07, 0), 'wood');
      for (const x of [-hx + 0.08, hx - 0.08]) for (const z of [-hz + 0.5, hz - 0.5]) add(at(cyl(0.4, 0.4, 0.18, 18).rotateZ(Math.PI / 2), x, -hy + 0.4, z), 'gloss:#1a1a1a');
      for (const z of [-hz - 0.1, hz + 0.1]) add(at(cyl(0.16, 0.16, 0.2, 10).rotateX(Math.PI / 2), 0, -0.2, z), 'metal:brass');
      break;
    }
    case 'track': {
      for (const x of [-0.55, 0.55]) add(at(box(0.14, 0.12, d, 0, [1, 1]), x, hy - 0.06, 0), 'metal:steel');
      for (let z = -hz + 0.3; z <= hz - 0.3; z += 0.9) add(at(box(w * 0.98, 0.1, 0.34, 0.02, [1, 1]), 0, hy - 0.17, z), 'woodDark');
      break;
    }
    // ------------------------------------------------------------ the attic
    case 'trunk': {
      add(box(w, h, d, 0.08, [2.4, 1]), 'woodDark');
      for (const z of [-hz * 0.55, hz * 0.55]) add(at(box(w + 0.06, h, 0.2, 0.02, [1, 1]), 0, 0, z), 'metal:iron');
      add(at(box(w + 0.04, 0.06, d + 0.04, 0, [1, 1]), 0, hy * 0.35, 0), 'metal:iron');
      break;
    }
    case 'spool': {
      add(at(cylinder(r, 0.24, 0.05, [1, 1], 28), 0, hy - 0.12, 0), 'woodLight');
      add(at(cylinder(r, 0.24, 0.05, [1, 1], 28), 0, -hy + 0.12, 0), 'woodLight');
      add(cyl(r * 0.78, r * 0.78, h - 0.46, 28), 'thread:' + pick(THREAD, id));
      add(ring(0.12, 0.22, hy + 0.01, 16), 'black');
      break;
    }
    case 'thimble': add(cyl(r * 0.9, r, h, 32), 'thimble'); break;
    case 'carton': {
      add(box(w, h, d, 0.04, [1.4, 1.4]), 'cardboard');
      add(new THREE.PlaneGeometry(0.5, d * 1.0).rotateX(-Math.PI / 2).translate(0, hy + 0.01, 0), 'matte:#cdb98e');
      break;
    }
    case 'bucket': {
      add(box(w, h, d, 0.04, [1.2, 1.2]), 'wood');
      for (const z of [-hz + 0.1, hz - 0.1]) add(at(box(w + 0.04, h + 0.02, 0.14, 0, [1, 1]), 0, 0, z), 'woodDark');
      break;
    }
    case 'coil': {
      const pts = [];
      for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * Math.PI * 2 * 4; pts.push(new THREE.Vector3(Math.cos(a) * (r - 0.15), -hy - 1.1 + t * (h + 0.9), Math.sin(a) * (r - 0.15))); }
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.09, 6), 'metal:steel');
      add(at(cylinder(r, 0.12, 0.03, [1, 1], 28), 0, hy - 0.06, 0), 'metal:steel');
      break;
    }
    // ------------------------------------------------------------ the roof
    case 'tile': add(box(w, h, d, 0.08, [0.9, 0.9]), 'terracotta'); break;
    case 'leaf': case 'dry': {
      const col = c.type === 'dry' ? 'matte:#8a6a3a' : 'leaf:' + pick(LEAF, id);
      add(slab(leafShape(hx, hz), h, hy), col);
      add(at(box(0.08, 0.02, d * 0.95, 0, [1, 1]), 0, hy + 0.008, 0), c.type === 'dry' ? 'matte:#5a4020' : 'matte:#f0d8a0');
      break;
    }
    case 'feather': {
      add(slab(leafShape(hx * 0.95, hz, 0.9), h, hy), pick(['matte:#f2f0ea', 'matte:#c8c4bc', 'matte:#8a7a6a'], id));
      add(at(box(0.1, 0.03, d, 0, [1, 1]), 0, hy + 0.01, 0), 'matte:#f8f4e8');
      break;
    }
    case 'vane': {
      add(box(0.5, h, d - 1.6, 0.03, [1, 1]).translate(0, 0, -0.3), 'verdigris');
      const head = new THREE.Shape(); head.moveTo(-0.9, 0); head.lineTo(0, 1.2); head.lineTo(0.9, 0); head.closePath();
      add(slab(head, h, hy).translate(0, 0, hz - 1.2), 'verdigris');
      add(at(box(0.08, h * 3.2, 1.0, 0.02, [1, 1]), 0, hy * 1.2, -hz + 0.6), 'verdigris');
      add(cyl(0.3, 0.3, h + 0.04, 12), 'metal:brass');
      break;
    }
    case 'ball': {
      add(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, hy, 0), 'rubber:#e03a2a');
      add(disc(r, hy, 28), 'rubber:#f4f4f4');
      add(ring(r * 0.45, r * 0.62, hy + 0.01), 'rubber:#e03a2a');
      break;
    }
    // ------------------------------------------------------------ swinging pans (the rod is drawn by the world)
    case 'pendulum': add(cylinder(r, h, 0.06, [1, 1], 32), 'metal:brass'); break;
    case 'lantern': add(cylinder(r, h, 0.05, [1, 1], 28), 'woodDark'); add(ring(r - 0.12, r, hy + 0.01), 'metal:iron'); break;
    case 'feeder': {
      add(cylinder(r, h, 0.05, [1, 1], 28), 'wood');
      for (let i = 0; i < 9; i++) { const a = i * 2.1 + id, rr = r * 0.25 + (i % 3) * r * 0.2; add(at(ball(0.1, 6, 4), Math.cos(a) * rr, hy, Math.sin(a) * rr), 'matte:#d8b46a'); }
      break;
    }
    // ------------------------------------------------------------ flags, the vents
    case 'checkpoint': {
      add(cylinder(r, h, 0.06, [1, 1], 40), 'cork');
      add(at(new THREE.TorusGeometry(r - 0.06, 0.07, 6, 40).rotateX(Math.PI / 2), 0, hy - 0.05, 0), 'paint:#c43a2a');
      break;
    }
    case 'draft': {
      const rim = ['metal:copper', 'metal:brass', 'plastic:#2a8ad8', 'metal:iron'][c.zone] || 'metal:iron';
      add(at(new THREE.TorusGeometry(r - 0.1, 0.14, 8, 40).rotateX(Math.PI / 2), 0, hy - 0.12, 0), rim);
      add(disc(r - 0.1, hy - 0.04, 40), 'grille');
      add(at(cyl(r, r * 0.9, h + 0.6, 32), 0, -0.3, 0), 'gloss:#2a2a2e');
      break;
    }
    default: add(box(w || r * 2, h, d || r * 2, 0.05, [1, 1]), 'paint:#cccccc');
  }
  return out;
}
