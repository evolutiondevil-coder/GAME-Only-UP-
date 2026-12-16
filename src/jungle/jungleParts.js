// THE JUNGLE: what the platforms look like. Parts are built in the platform's
// own frame (centre at the origin, yaw 0), as on the other maps.
//   the camp and the swamp: mossy stones, stumps, bamboo decks on stilts, lily
//     pads, giant leaves and mushrooms that throw you up, logs in the water;
//   the canopy: boughs, nests of twigs, decks hung from the boughs, shelf fungi
//     (the giant trees that hold them are drawn by the world);
//   the river: wet stones, roots, turtles and hippos (they dive), crocodiles,
//     rafts;
//   the gorge: carved ruins, pillars, glowing mushrooms, crumbling stones,
//     turning stone discs;
//   the temple: blocks of golden stone, statues, sliding blocks, the stairs
//     and the shrine on top.
import * as THREE from 'three';
import { box, cylinder, place } from '../real/geometry.js';
import { rod } from '../real/platforms.js';
import { boulder, rockBlock, riverParts, deckParts, piles, braces, logGeo } from '../river/props.js';
import { JUNGLE } from './jungleConfig.js';

const TAU = Math.PI * 2;
const W = JUNGLE.WATER;
const hash = (id, k) => { const x = Math.sin(id * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// materials of their own (the rest come from the shared library and the river's)
export function registerJungleMaterials(lib, uTime) {
  const reg = (key, m) => { lib.cache.set(key, m); lib.cache.set(key + '#rim', m); };
  const sets = lib.sets;
  // the boughs' bark: both faces drawn, so a camera brushing into one never sees through it
  for (const rim of [false, true]) lib.get('bark::9a8268', rim).side = THREE.DoubleSide;
  // a giant leaf: glossy green with a pale midrib and veins
  {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 66);
    grd.addColorStop(0, '#5fae3a'); grd.addColorStop(0.75, '#3c8a2a'); grd.addColorStop(1, '#2c6a22');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(210,240,150,0.55)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.stroke();
    g.lineWidth = 1.3;
    for (let i = -6; i <= 6; i++) {
      if (!i) continue;
      const y = 64 + i * 9;
      g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + 30, y - 10, 126, y - 26); g.stroke();
      g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 - 30, y - 10, 2, y - 26); g.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    reg('bigleaf', new THREE.MeshStandardMaterial({ map: t, roughness: 0.38, side: THREE.DoubleSide }));
  }
  reg('stem', new THREE.MeshStandardMaterial({ color: 0x4f7a2a, roughness: 0.75 }));
  reg('moss', new THREE.MeshStandardMaterial({ color: 0x5a7a2c, roughness: 0.95, map: sets.grass.map }));
  reg('bamboo', new THREE.MeshStandardMaterial({ color: 0xb8b05a, roughness: 0.5 }));
  reg('bambooNode', new THREE.MeshStandardMaterial({ color: 0x7a7a34, roughness: 0.6 }));
  reg('twig', new THREE.MeshStandardMaterial({ color: 0x7a5e3a, roughness: 0.95 }));
  reg('fungus', new THREE.MeshStandardMaterial({ color: 0xd89a4a, roughness: 0.7 }));
  reg('fungusRim', new THREE.MeshStandardMaterial({ color: 0xf2dcb0, roughness: 0.7 }));
  reg('vine', new THREE.MeshStandardMaterial({ color: 0x4a6a26, roughness: 0.9 }));
  // the turtle, the hippo and the crocodile
  reg('shell', new THREE.MeshStandardMaterial({ color: 0x8a8a4a, roughness: 0.5, map: sets.rock.map }));
  reg('shellPlate', new THREE.MeshStandardMaterial({ color: 0x5a6a2a, roughness: 0.45 }));
  reg('shellRim', new THREE.MeshStandardMaterial({ color: 0xc8b070, roughness: 0.6 }));
  reg('turtleSkin', new THREE.MeshStandardMaterial({ color: 0x8a9a5a, roughness: 0.75 }));
  reg('hippo', new THREE.MeshStandardMaterial({ color: 0x7e747c, roughness: 0.5 }));
  reg('hippoPink', new THREE.MeshStandardMaterial({ color: 0xc88a8a, roughness: 0.6 }));
  reg('croc', new THREE.MeshStandardMaterial({ color: 0x4a5a2a, roughness: 0.6, map: sets.rock.map }));
  reg('eye', new THREE.MeshStandardMaterial({ color: 0x141410, roughness: 0.2 }));
  reg('eyeWhite', new THREE.MeshStandardMaterial({ color: 0xf2eedc, roughness: 0.4 }));
  reg('tooth', new THREE.MeshStandardMaterial({ color: 0xf2ecd8, roughness: 0.5 }));
  // the glowing mushrooms of the gorge
  const glow = (key, col, em) => reg(key, new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, emissive: em, emissiveIntensity: 1.6 }));
  glow('glowCap', 0x58d8e8, 0x1a9ab8);
  glow('glowSpot', 0xd8fff8, 0x7ae8f0);
  glow('glowStalk', 0xb8e8d8, 0x1a5a5a);
  // the old stones: grey-green with moss, and the temple's warm golden stone
  reg('runes', new THREE.MeshBasicMaterial({ color: 0x7af0c8, toneMapped: false }));
  reg('goldRunes', new THREE.MeshBasicMaterial({ color: 0xffd25a, toneMapped: false }));
  reg('gem', new THREE.MeshStandardMaterial({ color: 0x2ad07a, roughness: 0.1, metalness: 0.2, emissive: 0x0a6a3a, emissiveIntensity: 1.2 }));
  void uTime;
}

// how high a platform's top is above the water (world)
const above = (c) => c.y + c.hy - W;

// a bamboo deck: canes side by side along x, on stilts down into the water
function bambooDeck(P, c, top) {
  const n = Math.max(5, Math.round(c.hx * 2 / 0.2)), cr = c.hx / n;
  for (let k = 0; k < n; k++) {
    const x = -c.hx + cr * (2 * k + 1);
    P(cylinder(cr * 0.98, c.hz * 2 + 0.1, 0.01, [1, 1], 7).rotateX(Math.PI / 2).translate(x, top - cr, 0), 'bamboo');
  }
  for (const z of [-c.hz + 0.25, c.hz - 0.25]) P(cylinder(0.07, c.hx * 2 + 0.2, 0.01, [1, 1], 6).rotateZ(Math.PI / 2).translate(0, top - cr * 2 - 0.05, z), 'bambooNode');
  const wy = W - c.y - 1.2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (c.hx - 0.2), z = sz * (c.hz - 0.25);
    P(cylinder(0.09, top - wy, 0.01, [1, 1], 7).translate(x, (top + wy) / 2, z), 'bamboo');
    // the joints of the stilt: plain open rings (a bevelled cylinder each is a hundred triangles)
    for (let y = wy + 1.1; y < top - 0.3; y += 1.1) P(new THREE.CylinderGeometry(0.105, 0.105, 0.07, 7, 1, true).translate(x, y, z), 'bambooNode');
  }
}

// hanging ropes from a deck up to the bough over it (the bough is drawn by the world)
function hangers(P, r, top, up = 3.4) {
  for (let k = 0; k < 4; k++) {
    const a = k * TAU / 4 + 0.6;
    P(rod(V(Math.cos(a) * (r - 0.15), top - 0.1, Math.sin(a) * (r - 0.15)), V(Math.cos(a) * 0.25, top + up, Math.sin(a) * 0.25), 0.03, 4), 'rope');
  }
}

// a column of carved stone from the bed (ruins, pillars, the temple)
function carved(P, c, mat, bandMat, seed) {
  const top = c.hy, bottom = -c.hy, H = c.hy * 2;
  if (c.shape === 'cyl') {
    P(cylinder(c.r, H, 0.06, [2.2, 2.2], 12, hash(seed, 1), hash(seed, 2)), mat);
    for (let y = top - 0.35; y > Math.max(bottom, top - 9); y -= 2.6) P(cylinder(c.r + 0.06, 0.18, 0.03, [1, 1], 12).translate(0, y, 0), bandMat);
  } else {
    P(rockBlock(c.hx * 2, H, c.hz * 2, seed, 0.025), mat);
    P(box(c.hx * 2 + 0.08, 0.16, c.hz * 2 + 0.08, 0.03, [1, 1]).translate(0, top - 0.3, 0), bandMat);
  }
}
// moss on the top of an old stone (a patch, off the middle)
function mossPatch(P, c, top, seed) {
  const rr = (c.shape === 'cyl' ? c.r : Math.min(c.hx, c.hz)) * (0.35 + 0.25 * hash(seed, 7));
  const a = hash(seed, 8) * TAU, o = (c.shape === 'cyl' ? c.r : Math.min(c.hx, c.hz)) - rr - 0.05;
  P(new THREE.CircleGeometry(rr, 10).rotateX(-Math.PI / 2).translate(Math.cos(a) * o, top + 0.006, Math.sin(a) * o), 'moss');
}

export function jungleParts(ctx) {
  const river = riverParts({ treeCores: new Set(), treeOf: () => null, water: () => W });
  return (c, lib) => {
    const parts = [];
    const top = c.hy, H = c.hy * 2, bottom = -c.hy;
    const seed = c.id * 1.37 + 0.5;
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
    switch (c.type) {
      // ------------------------------------------------------------ the camp and the swamp
      case 'camp': {
        deckParts(parts, c.r, top, 0.18);
        const list = [[0, 0]];
        for (let k = 0; k < 7; k++) { const a = k * TAU / 7; list.push([Math.cos(a) * (c.r - 0.3), Math.sin(a) * (c.r - 0.3)]); }
        piles(parts, list, top - 0.18, bottom - 1, 0.16);
        // a tent at the back, crates, a lantern on a post
        const tg = new THREE.ConeGeometry(1.1, 1.4, 4).rotateY(Math.PI / 4).scale(1, 1, 1.4).translate(-1.6, top + 0.7, -1.2);
        P(tg, 'painted:' + 'c86a2a');
        P(box(0.55, 0.45, 0.55, 0.03, [1, 1]).translate(1.7, top + 0.225, -1.4), 'wood');
        P(box(0.45, 0.35, 0.45, 0.03, [1, 1]).translate(1.75, top + 0.62, -1.38), 'wood');
        P(cylinder(0.06, 2.2, 0.01, [1, 1], 6).translate(2.3, top + 1.1, 1.3), 'bark::8c7a66');
        break;
      }
      case 'rock': {
        P(boulder(c.r, top, bottom, seed, { rough: 0.12, bulge: 0.08 }), 'rock::7d8a68');
        P(boulder(c.r * 0.8, top + 0.03, top - 0.06, seed + 3, { rough: 0.05, bulge: 0 }), 'moss');
        break;
      }
      case 'wet': asRiver('wet'); break;
      case 'stump': asRiver('stump'); break;
      case 'pole': asRiver('post'); break;
      case 'lily': asRiver('lily'); break;
      case 'log': asRiver('log'); break;
      case 'raft': asRiver('raft'); break;
      case 'bamboo': bambooDeck(P, c, top); break;
      case 'root': {
        // a knot of great roots rising out of the water, a flat mossy top
        P(cylinder(c.r * 0.92, H, 0.05, lib.tile('bark'), 14, hash(c.id, 1), hash(c.id, 2)), 'bark::6a5a44');
        P(new THREE.CircleGeometry(c.r * 0.9, 14).rotateX(-Math.PI / 2).translate(0, top + 0.004, 0), 'moss');
        for (let k = 0; k < 6; k++) {
          const a = k * TAU / 6 + hash(c.id, k);
          const y0 = top - 0.5 - hash(c.id, k + 9) * 1.2;
          P(rod(V(Math.cos(a) * c.r * 0.7, y0, Math.sin(a) * c.r * 0.7), V(Math.cos(a) * (c.r + 1.2), W - c.y - 0.6, Math.sin(a) * (c.r + 1.2)), 0.16 + 0.06 * hash(c.id, k + 20), 6), 'bark::6a5a44');
        }
        break;
      }
      case 'leaf': {
        // a giant leaf on its stalk: you bounce off it
        const g = new THREE.CircleGeometry(c.r * 1.05, 24).rotateX(-Math.PI / 2);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i);
          // a little cupped, pointed at the tip (+z)
          const rr = Math.hypot(x, z) / c.r;
          p.setY(i, 0.12 * rr * rr - 0.03);
          if (z > 0) p.setZ(i, z * (1 + 0.35 * Math.max(0, z / c.r) ** 2));
        }
        g.computeVertexNormals();
        P(g.translate(0, top, 0).rotateY(hash(c.id, 3) * TAU), 'bigleaf');
        const wy = W - c.y;
        P(rod(V(0, top - 0.02, 0), V(0.25, wy - 0.5, -0.4), 0.09, 6), 'stem');
        // a second leaf lower down
        const g2 = new THREE.CircleGeometry(c.r * 0.6, 14).rotateX(-Math.PI / 2 + 0.5).translate(0.7, (top + wy) / 2, 0.3).rotateY(hash(c.id, 4) * TAU);
        P(g2, 'bigleaf');
        break;
      }
      case 'mush': {
        asRiver('mush', { stalk: Math.max(1, above(c) + 0.8) });
        break;
      }
      case 'glow': {
        // a glowing mushroom of the gorge: a cyan cap on a pale stalk
        const st = Math.max(1, above(c) + 0.8);
        P(place(cylinder(c.r * 0.28, st, 0.05, [1, 1], 14), 0, -c.hy - st / 2 + 0.05, 0), 'glowStalk');
        const cap = new THREE.SphereGeometry(c.r * 1.02, 26, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.42, 1).translate(0, top - c.r * 0.42 - 0.005, 0);
        const p = cap.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 0.03) p.setY(i, top - 0.01);
        cap.computeVertexNormals();
        P(cap, 'glowCap');
        for (let k = 0; k < 9; k++) {
          const a = hash(c.id, k + 20) * TAU, rr = (0.25 + 0.65 * hash(c.id, k + 40)) * c.r;
          const yy = top - c.r * 0.42 + c.r * 0.42 * Math.sqrt(Math.max(0, 1 - (rr / c.r) ** 2));
          P(place(new THREE.SphereGeometry(0.07, 8, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.35, 1), Math.cos(a) * rr, yy - 0.012, Math.sin(a) * rr), 'glowSpot');
        }
        break;
      }
      case 'checkpoint': {
        if (zone === 1) {
          // the top of a great broken tree in the canopy, a deck on it
          P(cylinder(c.r * 0.95, H - 0.18, 0.04, lib.tile('bark'), 18, hash(c.id, 1), hash(c.id, 2), false).translate(0, -0.09, 0), 'bark::7a6a52');
          deckParts(parts, c.r, top, 0.18);
          for (let k = 0; k < 3; k++) {
            const a = k * TAU / 3 + hash(c.id, 5);
            P(rod(V(Math.cos(a) * c.r * 0.8, top - 3, Math.sin(a) * c.r * 0.8), V(Math.cos(a) * (c.r + 2.4), top - 1.2, Math.sin(a) * (c.r + 2.4)), 0.22, 6), 'bark::7a6a52');
          }
        } else if (zone === 3 || zone === 4) {
          carved(P, c, zone === 4 ? 'stone::d8c49a' : 'stone::a8ab94', zone === 4 ? 'gold' : 'stone::7a806a', seed);
          P(new THREE.TorusGeometry(c.r * 0.7, 0.05, 4, 16).rotateX(Math.PI / 2).translate(0, top + 0.006, 0), zone === 4 ? 'goldRunes' : 'runes');
        } else {
          // a broad stone with a deck of planks on it
          P(boulder(c.r, top - 0.16, bottom, seed, { rough: 0.1, bulge: 0.08 }), 'rock::7d8a68');
          deckParts(parts, c.r * 0.92, top, 0.16);
        }
        break;
      }
      case 'goal': {
        // the shrine on top of the temple: golden stone, a ring of golden runes
        P(cylinder(c.r, H, 0.08, [2.4, 2.4], 16, hash(c.id, 1), hash(c.id, 2)), 'stone::e0c890');
        P(cylinder(c.r + 0.12, 0.3, 0.04, [1, 1], 16).translate(0, top - 0.15, 0), 'gold');
        for (let y = top - 2; y > bottom + 2; y -= 3.2) P(cylinder(c.r + 0.1, 0.22, 0.03, [1, 1], 16).translate(0, y, 0), 'gold');
        P(new THREE.TorusGeometry(c.r * 0.72, 0.07, 4, 32).rotateX(Math.PI / 2).translate(0, top + 0.006, 0), 'goldRunes');
        P(new THREE.TorusGeometry(c.r * 0.4, 0.05, 4, 24).rotateX(Math.PI / 2).translate(0, top + 0.006, 0), 'goldRunes');
        break;
      }
      // ------------------------------------------------------------ the canopy
      case 'branch': case 'monkey': {
        // a bough lying on a limb of its tree: closed at both ends (the river's
        // branch leaves one end open, as it runs into a trunk; here none does,
        // and through an open end the log looked hollow, as if see-through)
        const r = 0.44, len = c.hz * 2 + 0.6;
        const { side, caps } = logGeo(r, len, seed, 'bark', lib);
        P(place(side, 0, top - r, -0.3), 'bark::9a8268');
        for (const cp of caps) P(place(cp, 0, top - r, -0.3), 'rings');
        // moss and a few leaves along the bough
        P(box(0.42, 0.05, c.hz * 1.3, 0.02, [1, 1]).translate(0, top - 0.005, (hash(c.id, 3) - 0.5) * 0.6), 'moss');
        break;
      }
      case 'nest': {
        // a nest of twigs: a ring of sticks round a flat floor
        P(cylinder(c.r * 0.86, 0.2, 0.05, [1, 1], 20).translate(0, top - 0.1, 0), 'twig');
        for (let k = 0; k < 26; k++) {
          const a = k * TAU / 26 + hash(c.id, k) * 0.3, b = a + 0.9 + hash(c.id, k + 30) * 0.6;
          const y = top - 0.45 + hash(c.id, k + 60) * 0.5;
          P(rod(V(Math.cos(a) * c.r, y, Math.sin(a) * c.r), V(Math.cos(b) * c.r * 0.95, y + 0.12, Math.sin(b) * c.r * 0.95), 0.05, 4), 'twig');
        }
        P(new THREE.TorusGeometry(c.r * 0.93, 0.16, 5, 24).rotateX(Math.PI / 2).scale(1, 2, 1).translate(0, top - 0.28, 0), 'twig');
        // eggs, sometimes
        if (hash(c.id, 9) < 0.4) for (let k = 0; k < 3; k++) P(new THREE.SphereGeometry(0.14, 10, 8).scale(1, 1.3, 1).translate(c.r * 0.55 + k * 0.16, top + 0.08, -0.2 + k * 0.1), 'mushStalk');
        break;
      }
      case 'deck': case 'launch': {
        if (above(c) > 6) {
          deckParts(parts, c.r, top, 0.16);
          hangers(P, c.r, top, 3.6);
        } else asRiver('deck');
        if (c.type === 'launch') P(new THREE.TorusGeometry(c.r * 0.6, 0.04, 4, 20).rotateX(Math.PI / 2).translate(0, top + 0.005, 0), 'painted:e8c040');
        break;
      }
      case 'landing': {
        // a wide platform of planks (where a liana or a zip line puts you down)
        const n = Math.max(3, Math.round(c.hz * 2 / 0.34)), pl = (c.hz * 2) / n;
        for (let k = 0; k < n; k++) P(place(box(c.hx * 2, 0.1, pl - 0.04, 0.015, [2.4, 1.0], hash(c.id, k), 0), 0, top - 0.05, -c.hz + pl * (k + 0.5)), 'wood');
        for (const sx of [-1, 1]) P(place(box(0.14, 0.14, c.hz * 2, 0.02, [2.4, 1.0]), sx * (c.hx - 0.15), top - 0.17, 0), 'bark::8c7a66');
        if (above(c) > 6) {
          for (const sz of [-1, 1]) for (const sx of [-1, 1]) P(rod(V(sx * (c.hx - 0.15), top - 0.1, sz * (c.hz - 0.3)), V(sx * 0.4, top + 4.2, sz * (c.hz - 0.6)), 0.035, 4), 'rope');
        } else {
          const list = [];
          for (const sx of [-1, 1]) for (let z = -c.hz + 0.3; z <= c.hz - 0.2; z += 1.6) list.push([sx * (c.hx - 0.15), z]);
          piles(parts, list, top - 0.24, W - c.y - 1.5, 0.14);
        }
        break;
      }
      case 'fungus': {
        // a big fungus on a dead tree: the tree stands under it, a little to the
        // back, and ends inside the cap (its top hidden under the cap's dome,
        // whose rim is well below the platform's top)
        const back = -c.r * 0.15, tt = top - c.r * 0.32 + 0.06, tb = W - c.y - 1.2;
        P(cylinder(c.r * 0.5, tt - tb, 0.03, lib.tile('bark'), 12, hash(c.id, 1), hash(c.id, 2)).translate(back, (tt + tb) / 2, 0), 'bark::6a5e4a');
        const cap = new THREE.SphereGeometry(c.r, 22, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.32, 1).translate(0, top - c.r * 0.32, 0);
        const p = cap.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 0.03) p.setY(i, top - 0.01);
        cap.computeVertexNormals();
        P(cap, 'fungus');
        P(new THREE.TorusGeometry(c.r * 0.97, 0.06, 5, 26).rotateX(Math.PI / 2).translate(0, top - c.r * 0.32 + 0.02, 0), 'fungusRim');
        P(new THREE.CircleGeometry(c.r, 22).rotateX(Math.PI / 2).translate(0, top - c.r * 0.32, 0), 'fungusRim');
        break;
      }
      // ------------------------------------------------------------ the river's animals
      case 'turtle': {
        // a big turtle: you stand on its shell (flat on top)
        const r = c.r;
        const sh = new THREE.SphereGeometry(r, 24, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.5, 1.12).translate(0, top - r * 0.5, 0);
        const p = sh.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 0.02) p.setY(i, top - 0.005);
        sh.computeVertexNormals();
        P(sh, 'shell');
        P(new THREE.TorusGeometry(r * 0.99, 0.08, 5, 28).rotateX(Math.PI / 2).scale(1, 1, 1.12).translate(0, top - r * 0.5 + 0.02, 0), 'shellRim');
        // plates on the shell, laid onto the dome (a flat plate would float over its slope)
        const dome = (x, z) => Math.min(top - 0.005, top - r * 0.5 + r * 0.5 * Math.sqrt(Math.max(0, 1 - (x / r) ** 2 - (z / (r * 1.12)) ** 2)));
        const plate = (x0, z0, pr) => {
          const g = new THREE.CircleGeometry(pr, 6).rotateX(-Math.PI / 2).translate(x0, 0, z0), q = g.attributes.position;
          for (let i = 0; i < q.count; i++) q.setY(i, dome(q.getX(i), q.getZ(i)) + 0.03);
          g.computeVertexNormals();
          P(g, 'shellPlate');
        };
        plate(0, 0, r * 0.3);
        for (let k = 0; k < 6; k++) {
          const a = k * TAU / 6 + TAU / 12;
          plate(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.62, r * 0.24);
        }
        P(new THREE.SphereGeometry(r * 0.3, 12, 8).scale(1, 0.8, 1.2).translate(0, top - r * 0.5, r * 1.25), 'turtleSkin');
        for (const sx of [-0.12, 0.12]) P(new THREE.SphereGeometry(0.05, 8, 6).translate(sx * r * 1.4, top - r * 0.38, r * 1.5), 'eye');
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          P(new THREE.SphereGeometry(r * 0.28, 10, 6).scale(1.5, 0.3, 0.8).rotateY(sx * sz * 0.6).translate(sx * r * 0.9, top - r * 0.55, sz * r * 0.7), 'turtleSkin');
        }
        break;
      }
      case 'hippo': {
        // a hippo's broad back above the water, its head to the front
        const body = new THREE.SphereGeometry(1, 24, 12).scale(c.hx * 1.05, c.hy * 1.6, c.hz * 1.05).translate(0, top - c.hy * 1.6, 0);
        const p = body.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 0.02) p.setY(i, top - 0.005);
        body.computeVertexNormals();
        P(body, 'hippo');
        const hz = c.hz + 0.45;
        P(new THREE.SphereGeometry(1, 16, 10).scale(c.hx * 0.72, 0.5, 0.75).translate(0, top - 0.42, hz), 'hippo');
        P(new THREE.SphereGeometry(1, 14, 8).scale(c.hx * 0.8, 0.36, 0.5).translate(0, top - 0.6, hz + 0.55), 'hippoPink');
        for (const sx of [-1, 1]) {
          P(new THREE.SphereGeometry(0.13, 10, 8).translate(sx * 0.42, top - 0.05, hz - 0.15), 'eyeWhite');
          P(new THREE.SphereGeometry(0.07, 8, 6).translate(sx * 0.42, top - 0.02, hz - 0.04), 'eye');
          P(new THREE.SphereGeometry(0.12, 8, 6).scale(0.7, 1, 0.5).translate(sx * 0.45, top - 0.03, hz - 0.35), 'hippo');
          P(new THREE.SphereGeometry(0.06, 8, 6).translate(sx * 0.25, top - 0.32, hz + 1.0), 'eye');
        }
        break;
      }
      case 'croc': {
        // a crocodile: a long ridged back, a snout with teeth, a tail
        const L = c.hz;
        P(new THREE.SphereGeometry(1, 20, 10).scale(c.hx * 1.05, c.hy * 1.25, L * 0.9).translate(0, top - c.hy * 1.25, 0), 'croc');
        P(box(c.hx * 1.7, 0.06, L * 1.6, 0.02, [1, 1]).translate(0, top - 0.03, 0), 'croc');
        for (let k = 0; k < 9; k++) {
          const z = -L * 0.8 + k * L * 0.2;
          for (const sx of [-0.22, 0.22]) P(new THREE.ConeGeometry(0.06, 0.12, 4).translate(sx, top + 0.03, z), 'croc');
        }
        P(new THREE.SphereGeometry(1, 14, 8).scale(c.hx * 0.6, 0.18, 0.9).translate(0, top - 0.22, L + 0.6), 'croc');
        for (let k = 0; k < 6; k++) for (const sx of [-1, 1]) P(new THREE.ConeGeometry(0.03, 0.08, 3).rotateX(Math.PI).translate(sx * c.hx * 0.5, top - 0.32, L + 0.2 + k * 0.2), 'tooth');
        for (const sx of [-1, 1]) {
          P(new THREE.SphereGeometry(0.1, 10, 8).translate(sx * 0.25, top + 0.02, L - 0.05), 'eyeWhite');
          P(new THREE.SphereGeometry(0.055, 8, 6).translate(sx * 0.27, top + 0.06, L - 0.0), 'eye');
        }
        P(new THREE.ConeGeometry(c.hx * 0.6, 2.2, 8).rotateX(-Math.PI / 2).scale(1, 0.4, 1).translate(0, top - 0.3, -L - 1.0), 'croc');
        for (const sx of [-1, 1]) for (const sz of [-0.5, 0.5]) P(new THREE.SphereGeometry(0.2, 8, 6).scale(1.6, 0.4, 0.7).translate(sx * (c.hx + 0.15), top - 0.35, sz * L), 'croc');
        break;
      }
      // ------------------------------------------------------------ the gorge's ruins
      case 'ruin': {
        carved(P, c, 'stone::a8ab94', 'stone::7a806a', seed);
        mossPatch(P, c, top, seed);
        break;
      }
      case 'pillar': {
        carved(P, c, zone === 4 ? 'stone::d8c49a' : 'stone::a8ab94', zone === 4 ? 'gold' : 'stone::7a806a', seed);
        P(new THREE.TorusGeometry(c.r * 0.62, 0.035, 4, 14).rotateX(Math.PI / 2).translate(0, top + 0.005, 0), zone === 4 ? 'goldRunes' : 'runes');
        if (zone !== 4) mossPatch(P, c, top, seed);
        break;
      }
      case 'crumble': {
        // a loose block of the ruin, cracked across: it falls a moment after you land
        P(rockBlock(c.r * 1.6, H, c.r * 1.6, seed, 0.04).rotateY(hash(c.id, 3)), zone === 4 ? 'stone::c8b48a' : 'stone::9a9c86');
        P(box(0.05, 0.02, c.r * 1.3, 0.005, [1, 1]).rotateY(0.4).translate(0.1, top + 0.005, 0), zone === 4 ? 'goldRunes' : 'runes');
        P(box(0.05, 0.02, c.r * 0.8, 0.005, [1, 1]).rotateY(-0.9).translate(-0.3, top + 0.005, 0.2), zone === 4 ? 'goldRunes' : 'runes');
        break;
      }
      case 'spin': case 'goldspin': {
        // a carved stone disc turning on its column
        const gold = c.type === 'goldspin';
        P(cylinder(c.r, H, 0.06, [2.2, 2.2], 28), gold ? 'gold' : 'stone::b0b49c');
        P(new THREE.TorusGeometry(c.r * 0.74, 0.05, 4, 24).rotateX(Math.PI / 2).translate(0, top + 0.005, 0), gold ? 'goldRunes' : 'runes');
        for (let k = 0; k < 4; k++) P(box(0.08, 0.015, c.r * 0.6, 0.005, [1, 1]).translate(0, top + 0.006, c.r * 0.42).rotateY(k * TAU / 4), gold ? 'goldRunes' : 'runes');
        const fb = foot();
        P(cylinder(c.r * 0.45, bottom - fb, 0.03, [2.2, 2.2], 14).translate(0, (bottom + fb) / 2, 0), gold ? 'stone::d8c49a' : 'stone::8a8c78');
        break;
      }
      // ------------------------------------------------------------ the temple
      case 'block': {
        carved(P, c, 'stone::d8c49a', 'gold', seed);
        if (hash(c.id, 4) < 0.35) P(box(c.hx * 0.6, 0.012, c.hz * 0.6, 0.004, [1, 1]).translate(0, top + 0.004, 0), 'goldRunes');
        break;
      }
      case 'statue': {
        // a column with a carved face of the temple's monkey god; its eyes are jewels
        carved(P, c, 'stone::c8b48a', 'gold', seed);
        const f = c.r + 0.02;
        for (const sx of [-0.32, 0.32]) P(new THREE.SphereGeometry(0.11, 10, 8).translate(sx, top - 0.6, f - 0.04), 'gem');
        P(box(0.26, 0.4, 0.16, 0.04, [1, 1]).translate(0, top - 0.95, f - 0.02), 'stone::9a8a66');
        P(box(0.7, 0.1, 0.1, 0.02, [1, 1]).translate(0, top - 1.35, f - 0.02), 'stone::6e604a');
        for (const sx of [-1, 1]) P(new THREE.SphereGeometry(0.28, 10, 8).scale(0.5, 1, 1).translate(sx * (c.r + 0.05), top - 0.8, 0), 'stone::c8b48a');
        break;
      }
      case 'slide': {
        // a block of the temple sliding on its rails (the column under it slides too)
        P(rockBlock(c.hx * 2, H, c.hz * 2, seed, 0.02), 'stone::d8c49a');
        P(box(c.hx * 2 + 0.06, 0.1, c.hz * 2 + 0.06, 0.02, [1, 1]).translate(0, top - 0.16, 0), 'gold');
        const fb = foot();
        P(box(c.hx * 1.2, bottom - fb, c.hz * 1.2, 0.03, [1, 1]).translate(0, (bottom + fb) / 2, 0), 'stone::b8a47a');
        P(new THREE.TorusGeometry(Math.min(c.hx, c.hz) * 0.6, 0.04, 4, 4).rotateX(Math.PI / 2).rotateY(Math.PI / 4).translate(0, top + 0.005, 0), 'goldRunes');
        break;
      }
      case 'stair': {
        P(rockBlock(c.hx * 2, H, c.hz * 2, seed, 0.015), 'stone::dcc8a0');
        P(box(c.hx * 2 + 0.04, 0.08, 0.1, 0.02, [1, 1]).translate(0, top - 0.04, c.hz - 0.02), 'gold');
        break;
      }
      case 'bridge': asRiver('bridge'); break;
      default:
        P(boulder(c.shape === 'cyl' ? c.r : Math.min(c.hx, c.hz), top, bottom, seed), 'rock::7d8a68');
    }
    void ctx; void braces;
    return parts;
  };
}
