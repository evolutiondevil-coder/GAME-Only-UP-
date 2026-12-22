// THE TOWN: what the platforms look like. Parts are built in the platform's
// own frame (centre at the origin, yaw 0, +z along the way), as on the other
// maps. The things are modelled in Sculta (art/sculta/town, packed into
// townModels.js) and fitted here: a car keeps a car's height (a taller one
// stands on blocks, a lower one sinks into the ground), a crate stack gets
// as many layers as it is tall.
//   the road in, the main street: abandoned cars, vans, trucks, a bus,
//     shop awnings, flat roofs, street lamps, billboards;
//   the houses: gables, porches, sheds, trampolines in the yards, roundabouts;
//   the cemetery: chest tombs, crypts, brick gate pillars;
//   the forest: stumps, broken trees, boughs, rocks, log piles, rotten planks;
//   the sawmill: log piles, crates, log carriages on rails, tanks;
//   the towers: steel walkways, the water tower, the radio mast at the end.
import * as THREE from 'three';
import { box, cylinder, place } from '../real/geometry.js';
import { rod } from '../real/platforms.js';
import { modelParts } from '../real/models.js';
import { boulder, riverParts, deckParts, piles, logGeo, tileOf } from '../river/props.js';
import { TOWN_MODELS as M } from './townModels.js';
import { TOWN } from './townConfig.js';

const TAU = Math.PI * 2;
const BED = TOWN.GROUND;
const hash = (id, k) => { const x = Math.sin(id * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// faded paints and weathered boards (a platform's c.tint picks one)
export const PAINT = ['8a2a24', '2a4a6a', '6a6a5a', 'c8c0a8', '3a5a3a', '8a6a2a', '4a4a4e', 'a8a49a'];
export const BOARDS = ['8a8a80', '6a7a7a', '9a8a6a', '7a6a5a', 'a8a49a', '5a6a6a', '8a7a6a', '6a5a4a'];

// materials of their own (the rest come from the shared library and the river's)
export function registerTownMaterials(lib) {
  const reg = (key, m) => { lib.cache.set(key, m); lib.cache.set(key + '#rim', m); };
  const sets = lib.sets;
  reg('glass', new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.08, metalness: 0.6 }));
  reg('window', new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.1, metalness: 0.5 }));
  // a lit window: warm light behind old curtains (someone is home)
  const lit = new THREE.MeshStandardMaterial({ color: 0x3a2a14, emissive: 0xff8c30, emissiveIntensity: 1.15, roughness: 0.5 });
  lit.onBeforeCompile = (sh) => {
    // (folds of the curtains, a lamp somewhere behind them: brighter in the middle, each house its own)
    sh.vertexShader = 'varying vec3 vWin;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWin = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'varying vec3 vWin;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `
      float wu = vWin.x + vWin.z, wf = 0.5 + 0.5 * sin(wu * 21.0 + sin(vWin.y * 2.3) * 0.8), wl = 0.5 + 0.5 * sin(wu * 1.9 + floor(vWin.y * 0.38) * 2.1);
      totalEmissiveRadiance *= (0.55 + 0.3 * wf) * (0.6 + 0.75 * wl) * mix(vec3(1.0), vec3(1.0, 1.35, 1.9), wl * wl * 0.6);`);
  };
  lit.customProgramCacheKey = () => 'townWindow';
  reg('windowLit', lit);
  reg('headlamp', new THREE.MeshStandardMaterial({ color: 0xc8c8b8, roughness: 0.2, metalness: 0.3 }));
  reg('headlampOn', new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffe6a8, emissiveIntensity: 2.2, roughness: 0.3 }));
  reg('taillamp', new THREE.MeshStandardMaterial({ color: 0x5a0a0a, roughness: 0.3 }));
  reg('lamp', new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb347, emissiveIntensity: 1.6, roughness: 0.3 }));
  reg('neon', new THREE.MeshStandardMaterial({ color: 0x3a0a0a, emissive: 0xff3a2a, emissiveIntensity: 1.4, roughness: 0.4 }));
  reg('redlight', new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false }));
  reg('brass', new THREE.MeshStandardMaterial({ color: 0xc89a4a, roughness: 0.32, metalness: 0.9, emissive: 0x3a2408, emissiveIntensity: 0.6 }));
  reg('roofing', new THREE.MeshStandardMaterial({ color: 0x3a3634, roughness: 0.9, map: sets.corrugated ? sets.corrugated.map : null }));
  reg('rail', new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 0.5, metalness: 0.7 }));
  // rotten boards: grey-green, damp
  reg('rotten', new THREE.MeshStandardMaterial({ color: 0x6a6a58, roughness: 0.95, map: sets.wood.map }));
  reg('moss', new THREE.MeshStandardMaterial({ color: 0x4a5a2c, roughness: 0.95, map: sets.grass.map }));
}

// a model's material name ("kind:TINT", "kind::TINT", a library key, a named one) -> a key
function keyOf(name, tint, swap) {
  let k = name.replace('TINT', tint || '888888');
  if (swap && swap[k]) k = swap[k];
  return k;
}
// the parts of a modelled thing: stretched by s, moved to at, turned by yaw;
// skip: material names to leave out
function model(out, name, s, at = [0, 0, 0], { tint, yaw = 0, swap, skip } = {}) {
  for (const p of modelParts(M[name], tileOf, s)) {
    if (skip && skip.includes(p.mat)) continue;
    if (yaw) p.geo.rotateY(yaw);
    p.geo.translate(at[0], at[1], at[2]);
    out.push({ geo: p.geo, mat: keyOf(p.mat, tint, swap) });
  }
}

export function townParts() {
  // (the river's stumps, posts and decks: their 'water' is the top of the fog)
  const river = riverParts({ treeCores: new Set(), treeOf: () => null, water: () => TOWN.WATER });
  return (c, lib) => {
    const parts = [];
    const top = c.hy, H = c.hy * 2, bottom = -c.hy;
    const seed = c.id * 1.37 + 0.5;
    const tint = c.tint || 0;
    const P = (geo, mat, extra) => parts.push(Object.assign({ geo, mat }, extra));
    const asRiver = (type, o = {}) => {
      const t = c.type; c.type = type;
      Object.assign(c, o);
      const ps = river(c, lib);
      c.type = t;
      parts.push(...ps);
    };
    const foot = () => (c.foot ? c.foot.y - c.foot.hy - c.y : bottom - 2);
    const zone = c.zone;
    // a vehicle (modelled with its roof at `h` m): its own height, on cinder blocks if it must stand taller
    const vehicle = (name, h, rx, rz, lo, hi, wheels) => {
      const hm = Math.min(hi, Math.max(lo, H));
      const y0 = top - hm;
      model(parts, name, [c.hx / rx, hm / h, c.hz / rz], [0, y0, 0], {
        tint: PAINT[tint % PAINT.length],
        // now and then one headlamp left on, its battery nearly flat
        swap: hash(c.id, 9) < 0.18 ? { headlamp: 'headlampOn' } : null,
      });
      if (y0 > bottom + 0.05) for (const [x, z] of wheels) {
        const sx = x * c.hx / rx, sz = z * c.hz / rz;
        P(place(box(0.42, y0 - bottom, 0.42, 0.02, [1, 1], hash(c.id, x + z), 0), sx, (y0 + bottom) / 2, sz), 'concrete::7a7a76');
      }
    };
    switch (c.type) {
      // ------------------------------------------------------------ the road and the main street
      case 'car': vehicle('car', 1.5, 0.9, 1.3, 1.35, 1.7, [[0.86, -1.45], [-0.86, -1.45], [0.86, 1.4], [-0.86, 1.4]]); break;
      case 'van': vehicle('van', 2.2, 1.0, 2.4, 2.0, 2.5, [[0.9, -2.3], [-0.9, -2.3], [0.9, 1.6], [-0.9, 1.6]]); break;
      case 'truck': vehicle('truck', 3.2, 1.15, 3.0, 2.6, 3.5, [[0.98, -4.1], [-0.98, -4.1], [0.98, 2.0], [-0.98, 2.0]]); break;
      case 'bus': vehicle('bus', 3.0, 1.25, 5.0, 2.8, 3.6, [[1.08, -3.4], [-1.08, -3.4], [1.08, 3.3], [-1.08, 3.3]]); break;
      case 'lamp': {
        // a round stone pillar, an iron lantern on its side
        model(parts, 'lamp', [c.r, H / 3, c.r], [0, bottom, 0]);
        break;
      }
      case 'sign': {
        // a billboard: its walkway on top, the poles carried down to the ground
        const hm = Math.min(5, Math.max(3.4, H));
        const y0 = top - hm;
        model(parts, 'billboard', [c.hx / 0.45, hm / 4, c.hz / 2], [0, y0, 0], { tint: PAINT[(tint + 3) % PAINT.length] });
        if (y0 > bottom + 0.05) for (const z of [-1.4, 1.4]) P(place(cylinder(0.12, y0 - bottom + 0.1, 0.01, [1, 1], 8), 0.2 * c.hx / 0.45, (y0 + bottom) / 2 + 0.05, z * c.hz / 2), 'wood::4a3a2c');
        break;
      }
      case 'awning': {
        // a shop's flat metal awning on two posts, the shop front behind it (+x)
        P(box(c.hx * 2, 0.12, c.hz * 2, 0.02, [1, 1]).translate(0, top - 0.06, 0), 'corrugated::' + PAINT[tint % PAINT.length]);
        P(box(c.hx * 2 + 0.06, 0.3, 0.06, 0.01, [1, 1]).translate(0, top - 0.2, -c.hz), 'painted:' + PAINT[(tint + 2) % PAINT.length]);
        for (const z of [-c.hz + 0.15, c.hz - 0.15]) P(place(cylinder(0.07, H - 0.1, 0.01, [1, 1], 6), -c.hx + 0.15, -0.05, z), 'iron');
        const wall = c.hx + 0.25, wh = H + 1.2;
        P(box(0.4, wh, c.hz * 2 + 1.6, 0.02, lib.tile('brick')).translate(wall + 0.2, bottom + wh / 2, 0), 'brick::' + ['8a4a3a', '7a5a4a', '8a7a6a', '6a4a3a'][tint % 4]);
        P(box(0.06, Math.min(2.2, H - 0.6), c.hz * 1.4, 0.01, [1, 1]).translate(wall - 0.02, bottom + Math.min(2.2, H - 0.6) / 2 + 0.3, 0), hash(c.id, 4) < 0.35 ? 'windowLit' : 'window');
        break;
      }
      case 'roof': {
        // a little flat-roofed house: board walls, windows, a door; the roof
        // has a low rim (below the top) and tar paper
        const w = c.hx * 2, d = c.hz * 2, wh = H - 0.2;
        P(box(w - 0.2, wh, d - 0.2, 0.02, lib.tile('wood')).translate(0, bottom + wh / 2, 0), 'wood::' + BOARDS[tint % BOARDS.length]);
        P(box(w, 0.2, d, 0.02, [1, 1]).translate(0, top - 0.1, 0), 'concrete::4a4846');
        P(box(w + 0.1, 0.12, d + 0.1, 0.01, [1, 1]).translate(0, top - 0.26, 0), 'wood::d8d2c4');
        const lit = hash(c.id, 3) < 0.6;
        for (let y = bottom + 1.6; y < top - 0.8; y += 2.6) for (const sz of [-1, 1]) {
          P(box(0.9, 1.1, 0.06, 0.01, [1, 1]).translate(sz * (c.hx - 0.9) * 0.6, y, sz * (c.hz - 0.08)), lit && sz > 0 ? 'windowLit' : 'window');
        }
        if (H > 2.6) P(box(0.06, 2.0, 0.9, 0.01, [1, 1]).translate(c.hx - 0.08, bottom + 1.0, 0), 'wood::4a3426');
        break;
      }
      case 'ridge': {
        // the ridge of a gabled house: you walk along its top
        const pitch = 0.7, run = 3.2;
        for (const sx of [-1, 1]) {
          const len = run / Math.cos(pitch);
          const g = box(len, 0.16, c.hz * 2 + 0.6, 0.01, lib.tile('corrugated')).rotateZ(-sx * pitch).translate(sx * run / 2, top - 0.08 - Math.tan(pitch) * run / 2, 0);
          P(g, 'roofing');
        }
        P(box(0.5, 0.22, c.hz * 2 + 0.6, 0.02, [1, 1]).translate(0, top - 0.11, 0), 'concrete::3a3836');
        const eave = top - Math.tan(pitch) * run;
        if (eave > bottom) {
          const wh = eave - bottom;
          P(box(run * 2 - 0.4, wh, c.hz * 2, 0.02, lib.tile('wood')).translate(0, bottom + wh / 2, 0), 'wood::' + BOARDS[tint % BOARDS.length]);
          // the gable ends
          for (const sz of [-1, 1]) {
            const sh = new THREE.Shape([new THREE.Vector2(-run + 0.2, 0), new THREE.Vector2(run - 0.2, 0), new THREE.Vector2(0, top - eave - 0.05)]);
            const g = new THREE.ShapeGeometry(sh);
            if (sz < 0) g.rotateY(Math.PI);
            g.translate(0, eave, sz * c.hz);
            P(g, 'wood::' + BOARDS[tint % BOARDS.length]);
          }
          const lit = hash(c.id, 5) < 0.6;
          for (let y = bottom + 1.6; y < eave - 0.7; y += 2.6) for (const sx of [-1, 1]) {
            P(box(0.06, 1.1, 0.9, 0.01, [1, 1]).translate(sx * (run - 0.18), y, (hash(c.id, y) - 0.5) * c.hz), lit && sx > 0 ? 'windowLit' : 'window');
          }
        }
        break;
      }
      case 'porch': {
        // a porch roof on four posts, a rail round it below
        P(box(c.hx * 2, 0.16, c.hz * 2, 0.02, [1, 1]).translate(0, top - 0.08, 0), 'wood::' + BOARDS[(tint + 1) % BOARDS.length]);
        P(box(c.hx * 2 + 0.2, 0.1, c.hz * 2 + 0.2, 0.01, [1, 1]).translate(0, top - 0.2, 0), 'roofing');
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(place(cylinder(0.09, H - 0.2, 0.01, [1, 1], 8), sx * (c.hx - 0.2), -0.1, sz * (c.hz - 0.2)), 'wood::d8d2c4');
        if (H > 2.2) for (const sx of [-1, 1]) P(box(0.06, 0.06, c.hz * 2 - 0.4, 0.01, [1, 1]).translate(sx * (c.hx - 0.2), bottom + 0.9, 0), 'wood::d8d2c4');
        break;
      }
      case 'shed': {
        const hm = Math.min(3.0, Math.max(2.1, H));
        const y0 = top - hm;
        model(parts, 'shed', [c.hx / 1.6, hm / 2.5, c.hz / 1.8], [0, y0, 0]);
        if (y0 > bottom + 0.05) for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(place(box(0.5, y0 - bottom, 0.5, 0.02, [1, 1]), sx * (c.hx - 0.4), (y0 + bottom) / 2, sz * (c.hz - 0.4)), 'concrete::7a7a76');
        break;
      }
      case 'tramp': {
        // a trampoline in a yard; up high, on a garage's roof
        const base = top - 1.0;
        model(parts, 'tramp', [c.r, 1, c.r], [0, base, 0]);
        const lb = BED - c.y;
        if (base > lb + 0.1) {
          const s = c.r + 0.5;
          P(box(s * 2, base - lb, s * 2.4, 0.02, lib.tile('wood')).translate(0, (base + lb) / 2, 0), 'wood::' + BOARDS[tint % BOARDS.length]);
          P(box(s * 2 + 0.2, 0.12, s * 2.4 + 0.2, 0.01, [1, 1]).translate(0, base, 0), 'roofing');
        }
        break;
      }
      case 'spin': {
        // a playground roundabout that turns, on its iron post
        model(parts, 'roundabout', [c.r, 1, c.r], [0, top, 0], { tint: PAINT[(tint + 1) % PAINT.length] });
        const fb = foot();
        P(cylinder(0.22, bottom - fb + 0.2, 0.02, [1, 1], 10).translate(0, (bottom + fb) / 2 - 0.1, 0), 'iron');
        break;
      }
      case 'cart': {
        // a log carriage on a tall trestle that rolls on the rails (drawn by the world)
        model(parts, 'cart', [c.hx / 0.75, 1, c.hz / 1.15], [0, top, 0]);
        const fb = c.foot ? c.foot.y - c.foot.hy - c.y : bottom - 2;
        if (top - 0.45 - fb > 0.4) {
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(place(box(0.14, top - 0.45 - fb, 0.14, 0.01, [1, 1]), sx * (c.hx - 0.15), (top - 0.45 + fb) / 2, sz * (c.hz - 0.2)), 'wood::5a4634');
          for (let y = fb + 0.8; y < top - 0.8; y += 1.2) for (const sz of [-1, 1]) P(rod(V(-c.hx + 0.15, y, sz * (c.hz - 0.2)), V(c.hx - 0.15, y + 0.9, sz * (c.hz - 0.2)), 0.04, 4), 'wood::5a4634');
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(place(cylinder(0.18, 0.08, 0.01, [1, 1], 10).rotateZ(Math.PI / 2), sx * (c.hx - 0.15), fb + 0.18, sz * (c.hz - 0.2)), 'iron');
        }
        break;
      }
      // ------------------------------------------------------------ the cemetery
      case 'tomb': {
        const hm = Math.min(2.0, Math.max(1.35, H));
        const y0 = top - hm;
        model(parts, 'tomb', [c.hx, hm / 1.6, c.hz / 0.6], [0, y0, 0]);
        if (y0 > bottom + 0.05) P(box(c.hx * 2 + 0.5, y0 - bottom, c.hz * 2 + 0.5, 0.03, lib.tile('stone')).translate(0, (y0 + bottom) / 2, 0), 'stone::6a6a64');
        break;
      }
      case 'crypt': {
        const hm = Math.max(2.6, H);
        model(parts, 'crypt', [c.hx / 1.5, hm / 3, c.hz / 1.8], [0, top - hm, 0]);
        break;
      }
      case 'pillar': {
        // a brick gate pillar (in the towers: a concrete pier)
        if (zone === 6) {
          P(box(c.hx * 2, H, c.hz * 2, 0.04, lib.tile('concrete')), 'concrete::8a8a86');
          P(box(c.hx * 2 + 0.1, 0.14, c.hz * 2 + 0.1, 0.02, [1, 1]).translate(0, top - 0.07, 0), 'diamond::6a6c6e');
        } else model(parts, 'gatepost', [c.hx, H / 2, c.hz], [0, bottom, 0]);
        break;
      }
      // ------------------------------------------------------------ the forest and the sawmill
      case 'stump': asRiver('stump'); break;
      case 'post': asRiver('post'); break;
      case 'rock': {
        P(boulder(c.r, top, bottom, seed, { rough: 0.12, bulge: 0.08 }), 'rock::6a6a62');
        P(boulder(c.r * 0.7, top + 0.02, top - 0.06, seed + 3, { rough: 0.05, bulge: 0 }), 'moss');
        break;
      }
      case 'logpile': {
        const n = Math.max(1, Math.round(H / 2.2)), lh = H / n;
        for (let k = 0; k < n; k++) model(parts, 'logpile', [c.hx, lh / 2, c.hz], [0, bottom + lh * k, 0], { yaw: k % 2 ? Math.PI : 0 });
        break;
      }
      case 'crates': {
        const n = Math.max(1, Math.round(H / 2.0)), lh = H / n;
        for (let k = 0; k < n; k++) model(parts, 'crates', [c.hx, lh / 2, c.hz], [0, bottom + lh * k, 0], { yaw: k % 2 ? Math.PI / 2 : 0 });
        break;
      }
      case 'tank': model(parts, 'tank', [c.r, H / 4, c.r], [0, bottom, 0], { tint: ['6a6a5a', '5a6a6a', '8a8a80', '6a4a3a', '7a7060', '4a5a5a', '8a7a6a', '5a5a52'][tint % 8] }); break;
      case 'rotten': {
        // rotten boards on an old post: they give way a moment after you land
        const n = 5, w = (c.r * 2) / n;
        for (let k = 0; k < n; k++) {
          const x = -c.r + w * (k + 0.5), len = 2 * Math.sqrt(Math.max(0.1, c.r * c.r - x * x)) * (0.92 + 0.08 * hash(c.id, k));
          P(place(box(w - 0.05, 0.12, len, 0.01, lib.tile('wood'), hash(c.id, k + 3), 0), x, top - 0.06 - 0.03 * hash(c.id, k + 7), (hash(c.id, k + 11) - 0.5) * 0.15, 0, 0, (hash(c.id, k + 13) - 0.5) * 0.06), 'rotten');
        }
        for (const sx of [-1, 1]) P(box(c.r * 1.8, 0.1, 0.14, 0.01, [1, 1]).translate(0, top - 0.17, sx * c.r * 0.5), 'wood::4a3a2c');
        const fb = foot();
        P(place(cylinder(0.16, top - 0.2 - fb, 0.01, [1.6, 2.4], 8), 0, (top - 0.2 + fb) / 2, 0), 'bark::4a3a2c');
        P(new THREE.CircleGeometry(c.r * 0.3, 8).rotateX(-Math.PI / 2).translate(c.r * 0.3, top + 0.005, 0), 'moss');
        break;
      }
      case 'branch': {
        // a bough of a dead tree (the tree is drawn by the world)
        const r = 0.42, len = c.hz * 2 + 0.6;
        const { side, caps } = logGeo(r, len, seed, 'bark', lib);
        P(place(side, 0, top - r, -0.3), 'bark::4a4038');
        for (const cp of caps) P(place(cp, 0, top - r, -0.3), 'rings');
        P(box(0.36, 0.04, c.hz * 1.1, 0.01, [1, 1]).translate(0, top - 0.005, (hash(c.id, 3) - 0.5) * 0.6), 'moss');
        break;
      }
      case 'deck': case 'launch': {
        asRiver('deck');
        if (c.type === 'launch') P(new THREE.TorusGeometry(c.r * 0.6, 0.04, 4, 20).rotateX(Math.PI / 2).translate(0, top + 0.005, 0), 'painted:d8c040');
        break;
      }
      case 'landing': {
        // a wide platform of planks on piles (where a rope or a zip line puts you down)
        const n = Math.max(3, Math.round(c.hz * 2 / 0.34)), pl = (c.hz * 2) / n;
        for (let k = 0; k < n; k++) P(place(box(c.hx * 2, 0.1, pl - 0.04, 0.015, [2.4, 1.0], hash(c.id, k), 0), 0, top - 0.05, -c.hz + pl * (k + 0.5)), 'wood::8a8070');
        for (const sx of [-1, 1]) P(place(box(0.14, 0.14, c.hz * 2, 0.02, [2.4, 1.0]), sx * (c.hx - 0.15), top - 0.17, 0), 'wood::4a3a2c');
        const list = [];
        for (const sx of [-1, 1]) for (let z = -c.hz + 0.3; z <= c.hz - 0.2; z += 1.6) list.push([sx * (c.hx - 0.15), z]);
        piles(parts, list, top - 0.24, BED - c.y - 1, 0.14);
        break;
      }
      // ------------------------------------------------------------ the towers
      case 'grate': case 'stair': {
        // steel grating on a lattice of angle iron
        P(box(c.hx * 2, 0.1, c.hz * 2, 0.01, lib.tile('diamond')).translate(0, top - 0.05, 0), 'diamond::6a6c6e');
        P(box(c.hx * 2 + 0.08, 0.16, c.hz * 2 + 0.08, 0.01, [1, 1]).translate(0, top - 0.16, 0), 'painted:6a6a64');
        const lb = BED - c.y - 0.2;
        if (top - lb > 0.6) {
          const lx = c.hx - 0.12, lz = c.hz - 0.12;
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(place(box(0.12, top - 0.2 - lb, 0.12, 0.01, [1, 1]), sx * lx, (top - 0.2 + lb) / 2, sz * lz), 'painted:6a6a64');
          for (let y = lb + 0.6; y < top - 0.8; y += 1.8) {
            for (const sz of [-1, 1]) P(rod(V(-lx, y, sz * lz), V(lx, y + 1.2, sz * lz), 0.03, 4), 'iron');
            for (const sx of [-1, 1]) P(rod(V(sx * lx, y + 0.6, -lz), V(sx * lx, y + 1.6, lz), 0.03, 4), 'iron');
          }
        }
        break;
      }
      case 'checkpoint': {
        // a big wooden cable spool on a concrete pier (the cemetery: a round stone plinth)
        const sh = Math.min(1.2, H);
        if (zone === 3) {
          P(cylinder(c.r - 0.06, H - 0.1, 0.02, lib.tile('stone'), 30, hash(c.id, 1), hash(c.id, 2)).translate(0, -0.05, 0), 'stone::8e8c84');
          P(cylinder(c.r + 0.02, 0.22, 0.04, lib.tile('stone'), 40, hash(c.id, 2), hash(c.id, 1)).translate(0, top - 0.11, 0), 'stone::b4b2a8');
          P(new THREE.RingGeometry(c.r * 0.78, c.r * 0.82, 48, 1).rotateX(-Math.PI / 2).translate(0, top + 0.008, 0), 'iron');
        } else {
          // two round boards with an iron hoop, bolted to a core of staves
          const w = lib.tile('wood'), h1 = hash(c.id, 1), h2 = hash(c.id, 2);
          P(cylinder(c.r, 0.15, 0.025, w, 40, h1, h2).translate(0, top - 0.075, 0), 'wood::9a6a46');
          P(cylinder(c.r + 0.03, 0.075, 0.015, [1, 1], 40).translate(0, top - 0.085, 0), 'iron');
          P(cylinder(c.r * 0.97, 0.13, 0.02, w, 36, h2, h1).translate(0, top - sh + 0.065, 0), 'wood::7a5238');
          P(cylinder(c.r * 0.52, sh - 0.28, 0.01, w, 20).translate(0, top - sh / 2, 0), 'wood::6a4630');
          for (let k = 0; k < 10; k++) {
            const a = k * TAU / 10 + h1, x = Math.cos(a) * c.r * 0.52, z = Math.sin(a) * c.r * 0.52;
            P(place(cylinder(0.05, 0.035, 0.012, [1, 1], 8), x, top + 0.005, z), 'iron');
          }
          P(new THREE.RingGeometry(c.r * 0.84, c.r * 0.875, 48, 1).rotateX(-Math.PI / 2).translate(0, top + 0.008, 0), 'painted:c8b46a');
          if (H > sh + 0.05) P(cylinder(c.r * 0.55, H - sh + 0.05, 0.03, lib.tile('concrete'), 14).translate(0, bottom + (H - sh) / 2, 0), zone === 6 ? 'painted:6a6a64' : 'concrete::7a7a76');
        }
        break;
      }
      case 'goal': {
        // the top of the radio mast: a round steel deck, the mast under it
        P(cylinder(c.r, 0.3, 0.03, lib.tile('diamond'), 28).translate(0, top - 0.15, 0), 'diamond::7a7c7e');
        P(cylinder(c.r + 0.1, 0.2, 0.02, [1, 1], 28).translate(0, top - 0.4, 0), 'painted:8a2a24');
        model(parts, 'mast', [1.4, (H - 0.4) / 30, 1.4], [0, bottom, 0], { skip: ['iron', 'redlight'] });
        break;
      }
      case 'bridge': asRiver('bridge'); break;
      default:
        P(boulder(c.shape === 'cyl' ? c.r : Math.min(c.hx, c.hz), top, bottom, seed), 'rock::6a6a62');
    }
    return parts;
  };
}
