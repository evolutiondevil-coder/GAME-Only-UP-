// THE GIANT'S HOUSE: everything that is not a platform. The rooms (floors,
// walls with their windows, ceilings with the hole the warm air goes up
// through), the attic under the roof, the roof and the chimney outside, the
// garden round the house and the sky; the furniture of each room.
// Each room is one group (the world shows only the rooms near the camera);
// inside a group the pieces are merged by material, so a room is a few draws.
import * as THREE from 'three';
import { box, cylinder, clean } from '../real/geometry.js';
import { HOUSE, roofIn, roofOut } from './houseConfig.js';
import { pictureTex } from './houseTextures.js';
import { UberBatcher } from '../gym/gymBatch.js';
import { fxTexture } from '../real/fxTextures.js';
import { Forest, foliageMaterial } from '../real/vegetation.js';
import { mulberry32 } from '../rng.js';

const H = HOUSE.HALF, W = HOUSE.WALL, Z = HOUSE.ZONES.map((z) => z.y0);
const KNEE = HOUSE.KNEE, RIDGE = HOUSE.RIDGE;
const ceilingOf = (zi) => Z[zi + 1] - HOUSE.SLAB;          // rooms 0..2
const SLOPE = (RIDGE - KNEE) / H;                          // the roof rises 1.25 m per metre
const SLOPE_L = Math.hypot(1, SLOPE);                      // metres of roof per metre of z

// a flat outline (with holes) mapped into the world: fn(u, v) -> [x, y, z];
// uv in metres (u, and v scaled by vs)
export function sheet(outline, holes, fn, normal, vs = 1) {
  const s = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const h of holes) s.holes.push(h);
  const g = new THREE.ShapeGeometry(s, 10);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i);
    const [x, y, z] = fn(u, v);
    p.setXYZ(i, x, y, z);
    uv.setXY(i, u, v * vs);
  }
  if (normal && g.index) {
    // (the front of the sheet is the side its normal is on: it takes the light from there)
    const ix = g.index.array, v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, ix[k]));
    if (v[1].sub(v[0]).cross(v[2].sub(v[0])).dot(new THREE.Vector3(...normal)) < 0) for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  }
  if (normal) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, normal[0], normal[1], normal[2]); }
  else g.computeVertexNormals();
  return g;
}
export const rectPath = (u0, u1, v0, v1) => {
  const p = new THREE.Path();
  p.moveTo(u0, v0); p.lineTo(u0, v1); p.lineTo(u1, v1); p.lineTo(u1, v0); p.closePath();
  return p;
};
const roundPath = (cu, cv, r) => { const p = new THREE.Path(); p.absarc(cu, cv, r, 0, Math.PI * 2, true); return p; };
// a quad from four corners (counter-clockwise seen from the front)
export function quad(a, b, c, d, tile = 1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  const lu = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / tile, lv = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / tile;
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, lu, 0, lu, lv, 0, 0, lu, lv, 0, lv], 2));
  g.computeVertexNormals();
  return g;
}
const at = (g, x, y, z) => g.translate(x, y, z);

// a wall's plane: (u along the wall, y) -> world, d = how far out from the inner face
const WALLS = {
  n: { map: (u, y, d) => [u, y, -H - d], n: [0, 0, 1] },
  s: { map: (u, y, d) => [u, y, H + d], n: [0, 0, -1] },
  e: { map: (u, y, d) => [H + d, y, u], n: [-1, 0, 0] },
  w: { map: (u, y, d) => [-H - d, y, u], n: [1, 0, 0] },
};

// the floors and walls (metres in a repeat; the colours are what the paint, the wood or the paper is)
export const HOUSE_SETS = {
  'sh:floor0': { fn: 'checker', tile: [52, 52], bump: 3, a: '#e6dfd0', b: '#1c1d20', c: '#8a8478' },
  'sh:floor1': { fn: 'chevron', tile: [40, 40], bump: 3, a: '#6a3d1e', b: '#bd8450' },
  'sh:floor2': { fn: 'carpet', tile: [46, 46], bump: 4, a: '#4a78ba', b: '#f0d060', c: '#e8f0fa' },
  'sh:boards': { fn: 'wood', tile: [88, 40], bump: 3 },
  'sh:wall0': { fn: 'sprigs', tile: [34, 34], bump: 2, a: '#f0e0b0', b: '#c89a4a', c: '#c8553a' },
  'sh:wall1': { fn: 'damask', tile: [32, 42], bump: 2.4, a: '#5f7d62', b: '#7f9c7c', c: '#bfa86c' },
  'sh:wall2': { fn: 'clouds', tile: [64, 64], bump: 2, a: '#92c6ec', b: '#f6c646' },
  'sh:tiles': { fn: 'tiles', tile: [26, 26], bump: 3, a: '#eeece4', b: '#2a5a9a', c: '#a8a296' },
  'sh:ceiling': { fn: 'plaster', tile: [30, 30], bump: 2, a: '#ece8de' },
  'sh:roof': { fn: 'roof', tile: [64, -64], bump: 4, a: '#7a3420', b: '#b05a34', c: '#5a5a3a' },
  'sh:grass': { fn: 'grass', tile: [34, 34], bump: 3 },
  brick: { fn: 'brick', tile: [30, 24], bump: 4 },
};
export function makeShellMats(mats) {
  const S = mats.sets, on = (m, key, set, x) => mats.cache.set(key, mats.finish(m, key, null, { set: S[set || key], ...x }));
  const M = (key, set, o = {}, x = {}) => on(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, ...o }), key, set, x);
  // paper, plaster, carpet and roof tiles never shine
  const D = (key, set, o = {}, x = {}) => on(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o }), key, set, x);
  for (const k of ['sh:floor0', 'sh:floor1', 'sh:tiles']) M(k);
  for (const k of ['sh:floor2', 'sh:wall0', 'sh:wall1', 'sh:wall2', 'sh:ceiling', 'sh:roof']) D(k);
  M('sh:floor3', 'sh:boards', { color: 0xc8b49c });
  D('sh:wall3', 'sh:boards', { color: 0xb89878 }, { turn: true });
  D('sh:roofIn', 'sh:boards', { color: 0xa08468 });
  D('sh:outer', 'sh:ceiling', { color: 0xf6e4c0 });
  D('sh:grass', 'sh:grass', { side: THREE.FrontSide }, { room: null });
  mats.cache.set('sh:glass', new THREE.MeshStandardMaterial({ color: 0xbfe0ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
  mats.cache.set('sh:frame', mats.finish(new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.42 }), 'paint'));
}

// ------------------------------------------------------------------ the rooms
export function buildRooms(level, mats, groups) {
  const vents = level.vents || [];
  const B = () => new UberBatcher((k) => mats.get(k), mats.uber, [44, 16]);
  const bat = groups.map(B), outside = B();
  const winOn = (zi, wall) => level.windows.filter((w) => w.zone === zi && w.wall === wall);
  const holeOf = (w) => (w.round ? roundPath((w.a0 + w.a1) / 2, (w.y0 + w.y1) / 2, (w.a1 - w.a0) / 2) : rectPath(w.a0, w.a1, w.y0, w.y1));

  // floors and ceilings with the vent holes
  const floorHoles = (zi) => vents.filter((v) => v.zone === zi && !v.roof).map((v) => rectPath(v.x - v.half, v.x + v.half, v.z - v.half, v.z + v.half));
  const sq = [[-H, -H], [H, -H], [H, H], [-H, H]];
  for (let zi = 0; zi <= 3; zi++) {
    const F = Z[zi];
    bat[zi].add('sh:floor' + zi, sheet(sq, floorHoles(zi), (u, v) => [u, F, v], [0, 1, 0]));
    if (zi <= 2) {
      const C = ceilingOf(zi);
      bat[zi].add('sh:ceiling', sheet(sq, floorHoles(zi + 1), (u, v) => [u, C, v], [0, -1, 0]));
      // the sides of the hole through the floor above
      for (const v of vents.filter((q) => q.zone === zi + 1 && !q.roof)) {
        const x0 = v.x - v.half, x1 = v.x + v.half, z0 = v.z - v.half, z1 = v.z + v.half, y1 = Z[zi + 1];
        bat[zi].add('sh:ceiling', quad([x0, C, z0], [x1, C, z0], [x1, y1, z0], [x0, y1, z0]));
        bat[zi].add('sh:ceiling', quad([x0, C, z1], [x1, C, z1], [x1, y1, z1], [x0, y1, z1]));
        bat[zi].add('sh:ceiling', quad([x0, C, z0], [x0, C, z1], [x0, y1, z1], [x0, y1, z0]));
        bat[zi].add('sh:ceiling', quad([x1, C, z0], [x1, C, z1], [x1, y1, z1], [x1, y1, z0]));
        // a brass grille round the hole in the floor above
        for (const [a, b, c, d] of [[x0 - 0.6, x1 + 0.6, z0 - 0.6, z0], [x0 - 0.6, x1 + 0.6, z1, z1 + 0.6], [x0 - 0.6, x0, z0, z1], [x1, x1 + 0.6, z0, z1]]) {
          bat[zi + 1].add('brass', at(box(b - a, 0.12, d - c, 0.02, [1, 1]), (a + b) / 2, y1 + 0.06, (c + d) / 2));
        }
      }
    }
  }
  // the inner walls (with their window holes), skirting and cornice
  for (let zi = 0; zi <= 3; zi++) {
    const F = Z[zi], top = zi <= 2 ? ceilingOf(zi) : KNEE;
    for (const [k, w] of Object.entries(WALLS)) {
      const gable = zi === 3 && (k === 'e' || k === 'w');
      const way = winOn(zi, k).find((q) => q.door);
      const outline = way ? [[-H, F], [way.a0, F], [way.a0, way.y1], [way.a1, way.y1], [way.a1, F], [H, F], [H, top], [-H, top]] : gable ? [[-H, F], [H, F], [H, KNEE], [0, RIDGE], [-H, KNEE]] : [[-H, F], [H, F], [H, top], [-H, top]];
      const wins = winOn(zi, k);
      const holes = wins.filter((q) => !q.door).map(holeOf);
      bat[zi].add('sh:wall' + zi, sheet(outline, holes, (u, y) => w.map(u, y, 0), w.n));
      // skirting board along the floor (not across the door)
      const door = wins.find((q) => q.door);
      const runs = door ? [[-H, door.a0], [door.a1, H]] : [[-H, H]];
      for (const [a0, a1] of runs) {
        const L = a1 - a0, mid = (a0 + a1) / 2;
        const g = box(L, 7, 1.2, 0.3, [1, 1]);
        const [x, , z] = w.map(mid, 0, -0.6);
        if (k === 'e' || k === 'w') g.rotateY(Math.PI / 2);
        bat[zi].add(zi === 3 ? 'woodDark' : 'paint:#f2efe6', at(g, x, F + 3.5, z));
        if (zi <= 2) {
          const c = box(L, 4, 2.4, 0.6, [1, 1]);
          if (k === 'e' || k === 'w') c.rotateY(Math.PI / 2);
          bat[zi].add('paint:#f6f4ee', at(c, x, top - 2, z));
        }
      }
      // the kitchen: tiles behind the worktop
      if (zi === 0 && k === 'n') {
        const win = wins.find((q) => !q.door && q.y0 < 128);
        const parts = win ? [[-78, win.a0, 90, 128], [win.a1, 42, 90, 128], [win.a0, win.a1, 90, win.y0]] : [[-78, 42, 90, 128]];
        for (const [u0, u1, y0, y1] of parts) bat[0].add('sh:tiles', sheet([[u0, y0], [u1, y0], [u1, y1], [u0, y1]], [], (u, y) => w.map(u, y, -0.15), w.n));
      }
      for (const win of wins) buildWindow(bat[zi], outside, win, k);
    }
  }

  // the attic: the roof inside, rafters, the ridge beam
  const roofVents = vents.filter((v) => v.roof);
  const slopeHoles = (side) => roofVents
    .filter((v) => Math.sign(v.z) === side || (v.z === 0 && side > 0))
    .map((v) => {
      // (a skylight right on the ridge keeps to the side it is mostly on)
      const a = Math.max(0.4, Math.abs(v.z) - v.half), b = Math.abs(v.z) + v.half;
      return rectPath(v.x - v.half, v.x + v.half, a, b);
    });
  for (const side of [-1, 1]) {
    // u = x, v = |z|; outline counter-clockwise in (u, v)
    const inner = [[-H, 0], [H, 0], [H, H], [-H, H]];
    bat[3].add('sh:roofIn', sheet(inner, slopeHoles(side), (u, v) => [u, roofIn(v), side * v], null, SLOPE_L));
    const E = H + W + 6, X = H + W + 1;
    const outer = [[-X, 0], [X, 0], [X, E], [-X, E]];
    outside.add('sh:roof', sheet(outer, slopeHoles(side), (u, v) => [u, roofOut(v), side * v], null, SLOPE_L));
    // the edge of the roof along the eaves and up the gables
    const ye = roofOut(E);
    outside.add('paint:#f4f0e6', at(box(2 * X + 0.6, HOUSE.ROOF_T + 1.2, 0.6, 0.1, [1, 1]), 0, ye - HOUSE.ROOF_T / 2 - 0.4, side * E));
    // a gutter under the eaves
    outside.add('metal:iron', at(new THREE.CylinderGeometry(0.9, 0.9, 2 * X, 12, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI), 0, ye - HOUSE.ROOF_T - 0.6, side * (E + 0.6)));
    for (const sx of [-1, 1]) {
      const g = box(0.6, HOUSE.ROOF_T + 1.2, E * SLOPE_L, 0.1, [1, 1]);
      g.rotateX(side * Math.atan(SLOPE));
      outside.add('paint:#f4f0e6', at(g, sx * (X + 0.3), (roofOut(0) + roofOut(E)) / 2 - HOUSE.ROOF_T / 2 - 0.3, side * E / 2));
    }
    // rafters under the roof (thin: platforms may come close to it)
    for (let x = -70; x <= 70; x += 20) {
      const g = box(1.6, 0.5, H * SLOPE_L, 0.1, [1, 1]);
      g.rotateX(side * Math.atan(SLOPE));
      bat[3].add('woodDark', at(g, x, (roofIn(0) + roofIn(H)) / 2 - 0.25, side * H / 2));
    }
  }
  // the ridge cap outside and the ridge beam inside
  outside.add('terracotta', at(box(2 * (H + W + 1), 0.35, 1.6, 0.12, [1, 1]), 0, roofOut(0) + 0.1, 0));
  bat[3].add('woodDark', at(box(2 * H, 1.4, 1.6, 0.1, [1, 1]), 0, RIDGE - 0.7, 0));
  // the skylight: the sides of the hole and a frame round it outside
  for (const v of roofVents) {
    const x0 = v.x - v.half, x1 = v.x + v.half, s = Math.sign(v.z) || 1;
    const a = Math.max(0.4, Math.abs(v.z) - v.half), b = Math.abs(v.z) + v.half;
    const P = (x, az, out) => [x, out ? roofOut(az) : roofIn(az), s * az];
    outside.add('woodLight', quad(P(x0, a, 0), P(x1, a, 0), P(x1, a, 1), P(x0, a, 1)));
    outside.add('woodLight', quad(P(x0, b, 0), P(x1, b, 0), P(x1, b, 1), P(x0, b, 1)));
    outside.add('woodLight', quad(P(x0, a, 0), P(x0, b, 0), P(x0, b, 1), P(x0, a, 1)));
    outside.add('woodLight', quad(P(x1, a, 0), P(x1, b, 0), P(x1, b, 1), P(x1, a, 1)));
    const ang = s * Math.atan(SLOPE), L = (b - a) * SLOPE_L, my = roofOut((a + b) / 2) + 0.25, mz = s * (a + b) / 2;
    for (const x of [x0 - 0.3, x1 + 0.3]) outside.add('woodLight', at(box(0.6, 0.5, L + 1.2, 0.08, [1, 1]).rotateX(ang), x, my, mz));
    for (const az of [a - 0.3, b + 0.3]) outside.add('woodLight', at(box(x1 - x0 + 1.2, 0.5, 0.6, 0.08, [1, 1]), (x0 + x1) / 2, roofOut(az) + 0.25, s * az));
  }

  // the outside of the walls (the long ones up under the eaves, the gables up to the ridge)
  const eave = roofOut(H + W);
  for (const [k, w] of Object.entries(WALLS)) {
    const E = H + W;
    const gable = k === 'e' || k === 'w';
    const way = level.windows.find((q) => q.wall === k && q.door);
    const outline = way ? [[-E, 0], [way.a0, 0], [way.a0, way.y1], [way.a1, way.y1], [way.a1, 0], [E, 0], [E, eave], [-E, eave]] : gable ? [[-E, 0], [E, 0], [E, eave], [0, roofOut(0) - 0.2], [-E, eave]] : [[-E, 0], [E, 0], [E, eave], [-E, eave]];
    const wins = level.windows.filter((q) => q.wall === k && !q.door);
    outside.add('sh:outer', sheet(outline, wins.map(holeOf), (u, y) => w.map(u, y, W), w.n.map((c) => -c)));
    // a stone plinth along the ground (not across the door)
    const [x, , z] = w.map(0, 0, W + 0.5);
    for (const [a0, a1] of way ? [[-E - 1, way.a0 - 2.4], [way.a1 + 2.4, E + 1]] : [[-E - 1, E + 1]]) {
      const g = box(a1 - a0, 14, 1.4, 0.3, [1, 1]);
      if (gable) g.rotateY(Math.PI / 2);
      const [px, , pz] = w.map((a0 + a1) / 2, 0, W + 0.5);
      outside.add('stone', at(g, px, 7, pz));
    }
    // the line of each floor outside
    for (let zi = 1; zi <= 3; zi++) {
      const b = box(2 * E + 1.2, 3, 1.0, 0.3, [1, 1]);
      if (gable) b.rotateY(Math.PI / 2);
      outside.add('paint:#e2d2b0', at(b, x, Z[zi] - 2, z));
    }
  }
  // the kitchen door: a leaf of its own, on hinges (it stands open for who comes home by parachute, HouseWorld.openWay)
  const door = new THREE.Group();
  for (const d of level.windows.filter((q) => q.door)) {
    const w = WALLS[d.wall], y0 = d.y0 + 0.93, hinge = w.map(d.a0, 0, W + 1.2), leaf = B(), turned = d.wall === 'e' || d.wall === 'w';
    const piece = (mat, u, y, dd, du, dy, dep, r) => {
      const g = box(du, dy, dep, r, [1, 1]); if (turned) g.rotateY(Math.PI / 2);
      const [x, yy, z] = w.map(u, y, dd); leaf.add(mat, at(g, x - hinge[0], yy, z - hinge[2]));
    };
    const L = d.a1 - d.a0 - 0.6, mid = d.a0 + 0.1 + L / 2;
    piece('woodDark', mid, (y0 + d.y1 - 0.2) / 2, W / 2, L, d.y1 - 0.2 - y0, W + 1.8, 0.3);
    for (const dd of [-1.1, W + 1.1]) for (const [u, a, b] of [[-L / 4, d.y0 + 12, d.y0 + 62], [L / 4, d.y0 + 12, d.y0 + 62], [-L / 4, d.y0 + 76, d.y1 - 12], [L / 4, d.y0 + 76, d.y1 - 12]]) piece('wood', mid + u, (a + b) / 2, dd, L / 2 - 8, b - a, 0.6, 0.2);
    for (const dd of [-2.1, W + 2.1]) { const [kx, , kz] = w.map(d.a1 - 6, 0, dd); leaf.add('brass', at(new THREE.SphereGeometry(1.6, 14, 10), kx - hinge[0], d.y0 + 70, kz - hinge[2])); }
    leaf.build(door);
    door.position.set(hinge[0], 0, hinge[2]);
    // the opening in the wall: its sides, the sill, a frame round it inside and out
    const P = (u, y, dd) => w.map(u, y, dd), { a0, a1, y1 } = d, F = d.y0;
    outside.add('sh:frame', quad(P(a0, F, 0), P(a0, y1, 0), P(a0, y1, W), P(a0, F, W)));
    outside.add('sh:frame', quad(P(a1, F, 0), P(a1, y1, 0), P(a1, y1, W), P(a1, F, W)));
    outside.add('sh:frame', quad(P(a0, y1, 0), P(a1, y1, 0), P(a1, y1, W), P(a0, y1, W)));
    for (const [dd, dep, grp] of [[-0.45, 1.1, bat[d.zone]], [W + 0.35, 0.9, outside]]) for (const [u, y, du, dy] of [[a0 - 1.2, (F + y1) / 2 + 1.2, 2.4, y1 - F + 2.4], [a1 + 1.2, (F + y1) / 2 + 1.2, 2.4, y1 - F + 2.4], [(a0 + a1) / 2, y1 + 1.2, a1 - a0, 2.4]]) {
      const g = box(du, dy, dep, 0.2, [1, 1]); if (turned) g.rotateY(Math.PI / 2);
      grp.add('sh:frame', at(g, ...w.map(u, y, dd)));
    }
    // (what the leaf closes against, in the room: no light round its edges)
    for (const [u, y, du, dy] of [[a0, (F + y1) / 2 + 0.4, 2.2, y1 - F + 0.6], [a1, (F + y1) / 2 + 0.4, 2.2, y1 - F + 0.6], [(a0 + a1) / 2, y1, a1 - a0, 2]]) {
      const g = box(du, dy, 0.5, 0.15, [1, 1]); if (turned) g.rotateY(Math.PI / 2);
      bat[d.zone].add('sh:frame', at(g, ...w.map(u, y, -1.17)));
    }
    const sill = box(a1 - a0, 1, W + 1, 0.2, [1, 1]); if (turned) sill.rotateY(Math.PI / 2);
    bat[d.zone].add('stone', at(sill, ...w.map((a0 + a1) / 2, F + 0.4, W / 2)));
  }
  return { bat, outside, door };
}

// a window: the sides of the hole, the glass, the frame inside and out
function buildWindow(bat, outside, win, k) {
  if (win.door) return;
  const w = WALLS[k];
  const vert = k === 'e' || k === 'w';
  if (win.round) {
    const r = (win.a1 - win.a0) / 2, cu = (win.a0 + win.a1) / 2, cy = (win.y0 + win.y1) / 2;
    const [x, y, z] = w.map(cu, cy, W / 2);
    const side = new THREE.CylinderGeometry(r, r, W, 32, 1, true).rotateX(Math.PI / 2);
    if (vert) side.rotateY(Math.PI / 2);
    bat.add('sh:frame', at(side, x, y, z));
    const glass = new THREE.CircleGeometry(r, 32);
    if (vert) glass.rotateY(Math.PI / 2);
    bat.add('sh:glass', at(glass, x, y, z));
    for (const d of [-0.2, W + 0.2]) {
      const [fx, fy, fz] = w.map(cu, cy, d);
      const ring = new THREE.TorusGeometry(r + 0.6, 0.8, 8, 32);
      if (vert) ring.rotateY(Math.PI / 2);
      (d < 0 ? bat : outside).add('sh:frame', at(ring, fx, fy, fz));
      for (const rot of [0, Math.PI / 2]) {
        const bar = box(2 * r, 0.7, 0.5, 0.1, [1, 1]).rotateZ(rot);
        if (vert) bar.rotateY(Math.PI / 2);
        (d < 0 ? bat : outside).add('sh:frame', at(bar, fx, fy, fz));
      }
    }
    return;
  }
  const { a0, a1, y0, y1 } = win;
  const P = (u, y, d) => w.map(u, y, d);
  // the sides of the opening through the wall
  bat.add('sh:frame', quad(P(a0, y0, 0), P(a1, y0, 0), P(a1, y0, W), P(a0, y0, W)));
  bat.add('sh:frame', quad(P(a0, y1, 0), P(a1, y1, 0), P(a1, y1, W), P(a0, y1, W)));
  bat.add('sh:frame', quad(P(a0, y0, 0), P(a0, y1, 0), P(a0, y1, W), P(a0, y0, W)));
  bat.add('sh:frame', quad(P(a1, y0, 0), P(a1, y1, 0), P(a1, y1, W), P(a1, y0, W)));
  const mid = (a0 + a1) / 2, L = a1 - a0, Hh = y1 - y0;
  const [gx, gy, gz] = P(mid, (y0 + y1) / 2, W / 2);
  const glass = new THREE.PlaneGeometry(L, Hh);
  if (vert) glass.rotateY(Math.PI / 2);
  bat.add('sh:glass', at(glass, gx, gy, gz));
  // the frame: round the edge, a cross in the middle (inside), a sill
  const piece = (u, y, du, dy, d, dep, grp) => {
    const g = box(du, dy, dep, Math.min(0.25, du / 3, dy / 3), [1, 1]);
    if (vert) g.rotateY(Math.PI / 2);
    const [x, yy, z] = P(u, y, d);
    grp.add('sh:frame', at(g, x, yy, z));
  };
  for (const [d, grp] of [[W / 2, bat], [W + 0.3, outside]]) {
    const dep = d === W / 2 ? 1.0 : 0.6;
    piece(mid, y0 + 0.8, L, 1.6, d, dep, grp);
    piece(mid, y1 - 0.8, L, 1.6, d, dep, grp);
    piece(a0 + 0.8, (y0 + y1) / 2, 1.6, Hh, d, dep, grp);
    piece(a1 - 0.8, (y0 + y1) / 2, 1.6, Hh, d, dep, grp);
    if (d === W / 2) {
      piece(mid, (y0 + y1) / 2, 1.2, Hh, d, 0.8, grp);
      piece(mid, y0 + Hh * 0.62, L, 1.2, d, 0.8, grp);
    }
  }
  piece(mid, y0 - 0.8, L + 6, 1.6, -1.6, 3.6, bat);           // the sill inside
  piece(mid, y0 - 0.8, L + 4, 1.4, W + 1.4, 3, outside);     // and outside
}

// ------------------------------------------------------------------ the furniture
const BOOK = ['#7a1f1f', '#1f3f7a', '#2f6a3a', '#8a6a1a', '#5a2a6a', '#b04a1a', '#1a5a6a', '#333a44', '#c8a24a', '#2a2a2a'];
const TOY = ['#e63946', '#1d6fd8', '#ffd23f', '#2a9d4a', '#ff7a1a', '#8a3ae8', '#2ac8d8'];
const JAM = ['#8a1a2a', '#e8a21a', '#6a3a1a', '#f2e6c8', '#3a6a2a', '#c8501a'];
const tintOf = (list, t) => list[Math.floor((t || 0) * list.length) % list.length];

export function buildFurniture(level, mats, bat, anim) {
  for (const it of level.furniture) {
    const b = bat[Math.min(4, it.zone)];
    const bot = it.y - it.hy, top = it.y + it.hy;
    const w = (it.hx || it.r) * 2, h = it.hy * 2, d = (it.hz || it.r) * 2;
    // which way it faces: into the room, away from the nearer wall
    const fz = Math.abs(it.z) >= Math.abs(it.x);
    const nrm = fz ? -Math.sign(it.z) || 1 : -Math.sign(it.x) || 1;
    // a piece on the front face: du along the face, dv up from the bottom, size, depth out
    const front = (du, dv, fw, fh, dep, mat, bevel = 0.2) => {
      const g = box(fz ? fw : dep, fh, fz ? dep : fw, bevel, [1, 1]);
      const x = fz ? it.x + du : it.x + nrm * (it.hx + dep / 2);
      const z = fz ? it.z + nrm * (it.hz + dep / 2) : it.z + du;
      b.add(mat, at(g, x, bot + dv, z));
    };
    const faceW = fz ? w : d;
    const plain = () => {
      if (it.shape === 'cyl') b.add(it.mat, at(cylinder(it.r, h, Math.min(0.6, it.r * 0.2, h * 0.2), [1, 1], it.r > 5 ? 40 : 20), it.x, it.y, it.z));
      else b.add(it.mat, at(box(w, h, d, Math.min(0.8, w * 0.1, h * 0.1, d * 0.1), [1, 1]), it.x, it.y, it.z));
    };
    switch (it.part) {
      case 'cupboards': case 'wardrobe': {
        plain();
        const n = Math.max(1, Math.round(faceW / 22)), dw = faceW / n;
        for (let i = 0; i < n; i++) {
          const du = -faceW / 2 + dw * (i + 0.5);
          front(du, h / 2, dw - 1.6, h - 3, 0.6, it.mat === 'paintBlue' ? 'paint:#7ab4e0' : 'paint:#f6eedc', 0.3);
          const kx = du + (i % 2 ? -1 : 1) * (dw / 2 - 4);
          front(kx, h > 100 ? h * 0.5 : bot > 60 ? 8 : h - 8, 1.2, h > 100 ? 14 : 1.2, 1.6, 'brass', 0.3);
        }
        break;
      }
      case 'fridge': {
        plain();
        front(0, h * 0.68, faceW - 1, 0.8, 0.4, 'paint:#c8ccd0', 0.1);
        front(faceW / 2 - 5, h * 0.82, 1.6, 22, 2.4, 'metal:steel', 0.5);
        front(faceW / 2 - 5, h * 0.42, 1.6, 30, 2.4, 'metal:steel', 0.5);
        for (let i = 0; i < 5; i++) front(-faceW / 2 + 6 + i * 5, h * 0.78 + (i % 2) * 6, 3.4, 3.4, 0.8, 'paint:' + TOY[i % TOY.length], 0.6);
        break;
      }
      case 'oven': {
        plain();
        front(0, h * 0.42, faceW - 8, h * 0.5, 0.6, 'black', 0.4);
        front(0, h * 0.42, faceW - 14, h * 0.36, 0.8, 'screen', 0.3);
        front(0, h * 0.73, faceW - 10, 1.6, 2.6, 'metal:steel', 0.6);
        for (let i = 0; i < 4; i++) front(-faceW / 2 + 6 + i * (faceW - 12) / 3, h * 0.9, 3, 3, 1.4, 'black', 0.8);
        break;
      }
      case 'hob': {
        plain();
        for (const [ox, oz] of [[-5, -10], [5, -10], [-5, 10], [5, 10]]) {
          b.add('metal:iron', at(new THREE.TorusGeometry(3.4, 0.45, 6, 24).rotateX(Math.PI / 2), it.x + ox, top + 0.3, it.z + oz));
        }
        break;
      }
      case 'sink': b.add(it.mat, at(box(w, h, d, 0.1, [1, 1]), it.x, it.y, it.z)); b.add('black', at(new THREE.CircleGeometry(1.2, 16).rotateX(-Math.PI / 2), it.x + 4, top + 0.02, it.z)); break;
      case 'tap': {
        b.add('metal:silver', at(cylinder(it.r, h, 0.3, [1, 1], 16), it.x, it.y, it.z));
        b.add('metal:silver', at(new THREE.TorusGeometry(5, it.r, 8, 20, Math.PI).rotateY(Math.PI / 2), it.x, top, it.z + 5));
        break;
      }
      case 'jar': {
        const col = tintOf(JAM, it.tint), hh = h * (0.45 + (it.tint || 0) * 0.4);
        b.add('glass', at(cylinder(it.r, h, 0.4, [1, 1], 20), it.x, it.y, it.z));
        b.add('gloss:' + col, at(cylinder(it.r * 0.9, hh, 0.3, [1, 1], 16), it.x, bot + hh / 2 + 0.1, it.z));
        b.add(it.tint > 0.5 ? 'paint:#c8302a' : 'metal:gold', at(cylinder(it.r * 1.05, 1.4, 0.3, [1, 1], 20), it.x, top + 0.5, it.z));
        break;
      }
      case 'broom': {
        b.add('woodLight', at(cylinder(0.9, h - 20, 0.2, [1, 1], 10), it.x, bot + 20 + (h - 20) / 2, it.z));
        b.add('paint:#c8a24a', at(box(w + 12, 22, d + 3, 1.2, [1, 1]), it.x, bot + 11, it.z));
        break;
      }
      case 'bowl': {
        b.add('ceramic', at(new THREE.SphereGeometry(it.r, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).rotateX(Math.PI), it.x, top, it.z));
        for (const [ox, oz, col] of [[-2, 1, '#d8301a'], [2.2, -0.6, '#f29a1a'], [0.3, -2.4, '#8ac83a'], [0.5, 2, '#d8301a']]) b.add('gloss:' + col, at(new THREE.SphereGeometry(2.1, 14, 10), it.x + ox, top + 0.8, it.z + oz));
        break;
      }
      case 'shade': {
        b.add('shade', at(new THREE.CylinderGeometry(it.r * 0.45, it.r, h, 32, 1, true), it.x, it.y, it.z));
        b.add('bulb', at(new THREE.SphereGeometry(2.2, 14, 10), it.x, bot + 2, it.z));
        break;
      }
      case 'cushion': case 'pillow': b.add(it.part === 'cushion' ? 'cushion' : 'white', at(box(w, h + 2, d, Math.min(3, h / 2), [1, 1]), it.x, it.y + 1, it.z)); break;
      case 'book': {
        // cloth covers, gold bands and a label on the spine, the pages seen from above
        const col = 'fabric:' + tintOf(BOOK, it.tint), k = Math.floor((it.tint || 0) * 97), gold = k % 3 ? 'metal:gold' : 'paint:#e8dcc0', tall = h > faceW;
        b.add(col, at(box(w, h, d, Math.min(0.6, faceW * 0.12), [1, 1]), it.x, it.y, it.z));
        if (tall && faceW > 1.5) {
          for (const v of k % 2 ? [0.1, 0.13, 0.87, 0.9] : [0.08, 0.3, 0.7, 0.92]) front(0, h * v, faceW * 0.98, h * 0.012, 0.12, gold, 0);
          front(0, h * (k % 2 ? 0.66 : 0.5), faceW * 0.62, h * 0.2, 0.1, k % 5 ? 'paint:#1c1a18' : 'paint:#efe6d0', 0);
          front(0, h * (k % 2 ? 0.7 : 0.54), faceW * 0.4, h * 0.012, 0.16, gold, 0); front(0, h * (k % 2 ? 0.63 : 0.47), faceW * 0.46, h * 0.012, 0.16, gold, 0);
          b.add('paper:#e9dfc4', at(box(fz ? w * 0.78 : w * 0.94, 0.3, fz ? d * 0.94 : d * 0.78, 0, [1, 1]), it.x, top, it.z));
        }
        break;
      }
      case 'tv': plain(); front(0, h / 2, faceW - 3, h - 3, 0.3, 'screen', 0.1); break;
      case 'record': {
        b.add('black', at(cylinder(it.r, h, 0.1, [1, 1], 40), it.x, it.y, it.z));
        b.add('paint:#d8352a', at(cylinder(it.r * 0.3, h + 0.1, 0.05, [1, 1], 24), it.x, it.y, it.z));
        anim.record = { x: it.x, y: top, z: it.z };
        break;
      }
      case 'gclock': {
        plain();
        // the face, the glass door with the pendulum behind it
        const fy = h - 26;
        const cx = fz ? it.x : it.x + nrm * (it.hx + 0.4), cz = fz ? it.z + nrm * (it.hz + 0.4) : it.z;
        const face = new THREE.CircleGeometry(6.2, 32);
        if (!fz) face.rotateY(nrm * Math.PI / 2); else if (nrm < 0) face.rotateY(Math.PI);
        b.add('cream', at(face, cx, bot + fy, cz));
        front(0, fy, 14.5, 14.5, 0.3, 'brass', 0.4);
        front(0, h * 0.42, faceW - 4, h * 0.55, 0.25, 'black', 0.2);
        anim.clock = { x: cx + (fz ? 0 : nrm * 0.6), y: bot + fy, z: cz + (fz ? nrm * 0.6 : 0), fz, nrm, len: h * 0.42 };
        break;
      }
      case 'vase': {
        const pts = [[0, 0], [2, 0], [2.6, 3], [2.2, 8], [1.2, 11], [1.6, 12]].map(([r, y]) => new THREE.Vector2(r * it.r / 2.5, y * h / 12));
        b.add('blue', at(new THREE.LatheGeometry(pts, 24), it.x, bot, it.z));
        // a bunch of tulips
        const cup = [[0, 0], [0.75, 0.25], [1.05, 1], [0.95, 1.9], [0.6, 2.6], [0.45, 2.5]].map(([r, y]) => new THREE.Vector2(r, y));
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4, lean = i ? 0.16 + (i % 3) * 0.12 : 0, L = 9 + (i * 5) % 4;
          const put = (g) => at(g.rotateX(lean).rotateY(a), it.x, top - 2.5, it.z);
          b.add('leaf:#4a8a34', put(new THREE.CylinderGeometry(0.16, 0.2, L, 6).translate(0, L / 2, 0)));
          b.add('leaf:' + ['#e8443a', '#ffd23f', '#f27ab0'][i % 3], put(new THREE.LatheGeometry(cup, 12).translate(0, L - 0.3, 0)));
          if (i % 2) b.add('leaf:#3a7a2c', put(new THREE.SphereGeometry(1, 8, 8).scale(0.7, 3.6, 0.12).rotateX(0.25).translate(0, 5, 0.9)));
        }
        break;
      }
      case 'chandelier': {
        b.add('brass', at(new THREE.TorusGeometry(it.r, 0.45, 8, 40).rotateX(Math.PI / 2), it.x, bot + 2, it.z));
        b.add('brass', at(new THREE.SphereGeometry(2.4, 16, 10), it.x, bot + 4, it.z));
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4, x = it.x + Math.cos(a) * it.r, z = it.z + Math.sin(a) * it.r;
          b.add('brass', at(cylinder(0.9, 1.4, 0.2, [1, 1], 10), x, bot + 2.7, z));
          b.add('bulb', at(new THREE.SphereGeometry(1.0, 10, 8).scale(1, 1.6, 1), x, bot + 4.6, z));
        }
        b.add('brass', at(new THREE.TorusGeometry(it.r * 0.5, 0.3, 6, 24).rotateX(Math.PI / 2), it.x, bot + 8, it.z));
        break;
      }
      case 'desklamp': {
        b.add('paint:#f2c42a', at(cylinder(it.r, 1.2, 0.3, [1, 1], 20), it.x, bot + 0.6, it.z));
        b.add('paint:#f2c42a', at(cylinder(0.5, 16, 0.1, [1, 1], 8).rotateZ(0.5), it.x + 4, bot + 8, it.z));
        b.add('paint:#f2c42a', at(new THREE.ConeGeometry(4, 6, 20, 1, true).rotateZ(-0.9), it.x + 10, bot + 15, it.z));
        b.add('bulb', at(new THREE.SphereGeometry(1.2, 10, 8), it.x + 11, bot + 13.8, it.z));
        break;
      }
      case 'toybox': b.add('plastic:' + tintOf(TOY, it.tint), at(box(w, h, d, 0.6, [1, 1]), it.x, it.y, it.z)); break;
      case 'toyball': b.add('plastic:' + tintOf(TOY, it.tint), at(new THREE.SphereGeometry(it.r, 18, 12), it.x, bot + it.r, it.z)); break;
      case 'toycone': b.add('plastic:' + tintOf(TOY, it.tint), at(new THREE.ConeGeometry(it.r, h, 20), it.x, it.y, it.z)); break;
      case 'teddy': case 'teddyHead': {
        // it sits in the corner and looks out towards the middle of the room
        const L = Math.hypot(it.x, it.z) || 1, dx = -it.x / L, dz = -it.z / L, px = -dz, pz = dx;
        const P = (f, s, y) => [it.x + dx * f + px * s, y, it.z + dz * f + pz * s];
        const S = (r, f, s, y, mat = 'teddy', sx = 1, sy = 1, sz = 1) => b.add(mat, at(new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz), ...P(f, s, y)));
        if (it.part === 'teddy') {
          S(it.r, 0, 0, bot + 16.5, 'teddy', 1, 1.4, 1);
          S(6.5, 7, 0, bot + 15, 'fabric:#e8c8a0', 1, 1.2, 1);
          S(8.6, 0.4, 0, bot + 31, 'teddy', 1, 0.8, 1);          // the neck, under the head
          b.add('fabric:#c8302a', at(new THREE.TorusGeometry(7.4, 1.5, 10, 28).rotateX(Math.PI / 2), it.x, bot + 33, it.z));
          for (const s of [-1, 1]) b.add('fabric:#c8302a', at(new THREE.ConeGeometry(2.6, 5.6, 14).scale(1, 1, 0.55).rotateZ(s * Math.PI / 2).rotateY(Math.atan2(dx, dz)), ...P(9.4, s * 3.2, bot + 32.4)));
          S(1.5, 9.8, 0, bot + 32.4, 'fabric:#e8574a');
          for (const s of [-1, 1]) S(3.1, 11.4, s * 6.5, bot + 5, 'fabric:#e8c8a0', 0.8, 1, 0.8);
          for (const s of [-1, 1]) { S(4.6, 7, s * 6.5, bot + 4.2, 'teddy', 1.4, 1, 1.4); S(3.8, 1, s * 11.5, bot + 19, 'teddy', 1, 1.7, 1); }
        } else {
          S(it.r, 0, 0, it.y, 'teddy', 1.08, 1.04, 1.08);
          for (const s of [-1, 1]) { S(3.6, -1, s * 6.6, it.y + 6.6, 'teddy'); S(2.3, 0.9, s * 6.8, it.y + 6.8, 'fabric:#e8c8a0'); S(1.15, 8.1, s * 2.9, it.y + 2.2, 'gloss:#111111'); }
          S(3.9, 6.9, 0, it.y - 2, 'fabric:#e8c8a0');
          S(1.4, 10.4, 0, it.y - 1, 'gloss:#1a1010');
        }
        break;
      }
      case 'beachball': {
        const cols = ['#e63946', '#f4f4f4', '#1d6fd8', '#f4f4f4', '#ffd23f', '#f4f4f4'];
        for (let i = 0; i < 6; i++) b.add('plastic:' + cols[i], at(new THREE.SphereGeometry(it.r, 6, 14, i * Math.PI / 3, Math.PI / 3).rotateX(0.3), it.x, bot + it.r, it.z));
        break;
      }
      case 'mobile': anim.mobile = { x: it.x, y0: bot, y1: top, z: it.z, r: it.r }; break;
      case 'carton': {
        plain();
        b.add('paint:#cdb98e', at(box(fz ? 5 : w + 0.4, 0.4, fz ? d + 0.4 : 5, 0.1, [1, 1]), it.x, top + 0.1, it.z));
        break;
      }
      case 'chest': {
        plain();
        for (const u of [-faceW * 0.3, faceW * 0.3]) front(u, h / 2, 2, h + 0.4, 0.5, 'metal:iron', 0.2);
        front(0, h * 0.7, 3, 4, 0.9, 'brass', 0.4);
        break;
      }
      case 'sheet': b.add('sheet', at(box(w, h, d, Math.min(10, h * 0.4), [1, 1]), it.x, it.y, it.z)); break;
      case 'mirror': {
        plain();
        b.add('mirror', at(new THREE.PlaneGeometry(d - 6, h - 6).rotateY(Math.PI / 2), it.x + it.hx + 0.05, it.y, it.z));
        break;
      }
      case 'bulb': b.add('bulb', at(new THREE.SphereGeometry(it.r * 1.6, 14, 10).scale(1, 1.3, 1), it.x, it.y, it.z)); break;
      default:
        if (it.mat === 'curtain') {
          // cloth in folds
          const n = 40, g = new THREE.BoxGeometry(w * 0.45, h, d * 0.98, 1, 6, n), p = g.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const v = p.getY(i) / h + 0.5, k = 0.55 + 0.45 * v;
            p.setX(i, p.getX(i) + Math.sin(p.getZ(i) * Math.PI * 1.05 + Math.sin(v * 3) * 0.7) * w * 0.26 * k);
          }
          g.computeVertexNormals();
          b.add('curtain', at(g, it.x, it.y, it.z));
        } else if (it.mat === 'sofa') {
          b.add('sofa', at(box(w, h, d, Math.min(3.2, w * 0.3, d * 0.3), [1, 1]), it.x, it.y, it.z));
          // the padded back: buttons and seams
          if (w > 60 && d < 12) for (let r = 0; r < 3; r++) for (let c = 0; c < 8 - (r % 2); c++) front(-faceW / 2 + (c + 0.5 + (r % 2) * 0.5) * faceW / 8, h * (0.42 + r * 0.2), 1.3, 1.3, 0.7, 'brass', 0.6);
          if (h < 40 && w > 60) front(0, h * 0.62, faceW - 6, 0.5, 0.3, 'fabric:#4a0e12', 0.1);
        } else if (it.mat === 'rug') {
          b.add('fabric:#e8d2a0', at(box(w, h, d, 0.1, [1, 1]), it.x, it.y, it.z));
          b.add('fabric:#3a1a1c', at(box(w - 3, h, d - 3, 0.1, [1, 1]), it.x, it.y + 0.06, it.z));
          b.add('rug', at(box(w - 7, h, d - 7, 0.1, [1, 1]), it.x, it.y + 0.12, it.z));
          for (const s of [-1, 1]) for (let i = 0; i < 40; i++) b.add('fabric:#e8d2a0', at(box(2.6, 0.12, 0.6, 0, [1, 1]), it.x + s * (w / 2 + 1.2), bot + 0.08, it.z - d / 2 + (i + 0.5) * d / 40));
        } else if (it.mat === 'rugK') {
          // a sleeping moon: a round rug with a woven edge
          plain();
          b.add('fabric:#e8963a', at(new THREE.RingGeometry(it.r - 3.2, it.r - 1.4, 64).rotateX(-Math.PI / 2), it.x, top + 0.03, it.z));
          b.add('fabric:#e8b43a', at(new THREE.RingGeometry(it.r * 0.5, it.r * 0.84, 48, 1, 0.5, 3.6).rotateX(-Math.PI / 2), it.x, top + 0.03, it.z));
          for (const s of [-1, 1]) b.add('fabric:#7a4a2a', at(new THREE.RingGeometry(3, 3.9, 24, 1, Math.PI, Math.PI).rotateX(-Math.PI / 2), it.x + s * 6.5, top + 0.05, it.z - 3));
          b.add('fabric:#7a4a2a', at(new THREE.RingGeometry(5, 6, 32, 1, Math.PI * 1.2, Math.PI * 0.6).rotateX(-Math.PI / 2), it.x, top + 0.05, it.z + 3));
        } else if (it.mat === 'blanket') {
          plain();
          b.add('fabric:#f4f2ea', at(box(w + 0.5, h + 0.5, 7, 1, [1, 1]), it.x, it.y + 0.15, it.z + d / 2 - 2));
        } else plain();
    }
  }
}

// a frame and a canvas on the wall for each picture
export function buildPictures(level, bat, groups) {
  const out = [];
  for (const p of level.pictures) {
    const w = WALLS[p.wall], vert = p.wall === 'e' || p.wall === 'w';
    const [x, y, z] = w.map(p.a, p.y, -0.9);
    const fr = box(p.w + 2.4, p.h + 2.4, 1.0, 0.3, [1, 1]);
    if (vert) fr.rotateY(Math.PI / 2);
    bat[p.zone].add(p.kind === 'clock' ? 'paint:#f4f2ec' : 'woodDark', at(fr, ...w.map(p.a, p.y, -0.5)));
    const res = 192;
    const tex = pictureTex(p.kind, Math.round(res * Math.min(1, p.w / p.h)), Math.round(res * Math.min(1, p.h / p.w)));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    m.position.set(x + w.n[0] * 0.15, y, z + w.n[2] * 0.15);
    m.lookAt(m.position.x + w.n[0], y, m.position.z + w.n[2]);
    m.receiveShadow = true;
    groups[p.zone].add(m);
    out.push(m);
  }
  return out;
}

// ------------------------------------------------------------------ outside
export function buildOutside(scene, mats) {
  const g = new THREE.Group();
  const bat = new UberBatcher((k) => mats.get(k), mats.uber, [44, 16]);
  const E = H + W;
  // the lawn round the house (a hole where the house stands)
  const R = 1400;
  bat.add('sh:grass', sheet([[-R, -R], [R, -R], [R, R], [-R, R]], [rectPath(-E, E, -E, E)], (u, v) => [u, -0.02, v], [0, 1, 0]));
  // a path of stepping stones from the door
  for (let i = 0; i < 9; i++) bat.add('stone', at(cylinder(9, 1.2, 0.5, [1, 1], 16), Math.sin(i * 0.7) * 10, 0.3, E + 18 + i * 24));
  // giant trees and bushes (taller than the house: the garden of a giant)
  const rnd = mulberry32(0x7ee5), forest = new Forest(rnd), { material: leaves, uTime } = foliageMaterial();
  for (const [x, z, s] of [[-300, -260, 1], [320, -340, 1.2], [-420, 180, 0.9], [380, 260, 1.1], [60, -520, 1.3], [-80, 480, 1], [520, -40, 0.8], [-560, -60, 1.15], [230, 520, 1.05], [-330, -520, 1.2], [560, -420, 1], [-620, 340, 1.1]]) {
    forest.add('oak', x, -4, z, 120 * s, 'q');
  }
  for (let i = 0; i < 44; i++) {
    const a = rnd() * Math.PI * 2, d = 150 + rnd() * 260;
    forest.add(i % 5 ? 'bush' : 'flowers', Math.cos(a) * d, -1, Math.sin(a) * d, (i % 5 ? 26 : 34) + rnd() * 26, 'q');
  }
  for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2 + rnd() * 0.1, d = 780 + rnd() * 260; forest.add('treeLo', Math.cos(a) * d, -10, Math.sin(a) * d, 90 + rnd() * 60, 'far'); }   // the wood behind the fence
  for (const m of forest.build(g, leaves)) { m.castShadow = false; m.receiveShadow = false; }
  g.userData.uTime = uTime;
  // a picket fence round the garden
  const FR = 700, N = 140;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const x = Math.cos(a) * FR, z = Math.sin(a) * FR;
    bat.add('paint:#f2f0ea', at(box(14, 120, 4, 1, [1, 1]).rotateY(-a), x, 60, z));
  }
  bat.add('paint:#f2f0ea', at(new THREE.TorusGeometry(FR, 3, 4, 160).rotateX(Math.PI / 2), 0, 90, 0));
  bat.add('paint:#f2f0ea', at(new THREE.TorusGeometry(FR, 3, 4, 160).rotateX(Math.PI / 2), 0, 34, 0));
  bat.build(g, { receive: true });
  scene.add(g);
  return g;
}

// the sky: a gradient, the sun with a glow (seen through the windows and from the roof)
export function buildSkyDome(scene, renderer) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uZen: { value: new THREE.Color('#3f86d8') }, uHor: { value: new THREE.Color('#cfe4f4') }, uSun: { value: new THREE.Vector3(0.35, 0.72, -0.6).normalize() }, uCl: { value: fxTexture(renderer, 'clouds') }, uT: { value: 0 } },
    vertexShader: `varying vec3 vDir;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vDir = w.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 uZen, uHor, uSun; uniform sampler2D uCl; uniform float uT; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); float h = max(d.y, 0.0);
        vec3 col = mix(uHor, uZen, pow(h, 0.5));
        float s = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.92, 0.75) * (pow(s, 600.0) * 3.0 + pow(s, 24.0) * 0.25);
        if (h > 0.01) {
          // white clouds, lit from the side of the sun
          vec2 q = d.xz / (d.y + 0.14) * 0.16 + vec2(uT * 0.0012, uT * 0.0004), L = uSun.xz * 0.012;
          vec4 c = texture2D(uCl, q), c2 = texture2D(uCl, q * 3.1 + 0.3), c3 = texture2D(uCl, q + L);
          float a = smoothstep(0.52, 0.74, c.r + (c2.g - 0.5) * 0.16 + (c.a - 0.5) * 0.4), lit = clamp(0.72 + (c.r - c3.r) * 3.2 + 0.2 * (1.0 - a), 0.35, 1.15);
          col = mix(col, vec3(1.0, 0.99, 0.97) * lit + vec3(0.02, 0.05, 0.1) * (1.0 - lit), a * smoothstep(0.01, 0.16, h) * 0.92);
          col += c.b * 0.12 * smoothstep(0.1, 0.5, h) * (1.0 - a);
        }
        col = mix(col, uHor * 0.92, smoothstep(0.0, -0.08, d.y));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, toneMapped: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  sky.scale.setScalar(1000);
  sky.frustumCulled = false;
  sky.renderOrder = 50;   // after everything solid: only the pixels nothing covers
  scene.add(sky);
  return sky;
}
