// THE VOLCANO: what the platforms look like. Parts are built in the
// platform's own frame (centre at the origin, yaw 0), as on the other maps.
//   the jungle: mossy boulders, carved temple stones, fallen branches, stumps,
//     stone idols, wet stones in the spray, giant flowers (they throw you up),
//     cracked slabs, stones hanging on lianas;
//   the lava: hexagonal basalt columns, red scoria, crusts of cooled lava over
//     glowing cracks (they break), columns that ride up and down;
//   the obsidian: glassy black slabs and shards (slippery), turning wheels of rock;
//   the ash: grey rocks, pale pumice floating on the heat, slabs on chains;
//   the crater: rocks of the lava spine, floating rocks with glowing undersides.
import * as THREE from 'three';
import { box, cylinder, merge, place, projectUV } from '../real/geometry.js';
import { rod } from '../real/platforms.js';
import { boulder, rockBlock } from '../river/props.js';
import { pendulumRopes } from './volcanoLevel.js';

const TAU = Math.PI * 2;
const hash = (id, k) => { const x = Math.sin(id * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// a canvas texture of glowing cracks (the crusts, the spine's rocks, the hot undersides)
export function crackTexture(seed = 3) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.lineCap = 'round';
  for (let k = 0; k < 18; k++) {
    let x = rnd() * 256, y = rnd() * 256, a = rnd() * TAU;
    const w = 1 + rnd() * 3.5;
    for (let i = 0; i < 14; i++) {
      const nx = x + Math.cos(a) * (8 + rnd() * 14), ny = y + Math.sin(a) * (8 + rnd() * 14);
      for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) {
        g.strokeStyle = 'rgba(255,120,30,0.35)'; g.lineWidth = w * 3.2;
        g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(nx + ox, ny + oy); g.stroke();
        g.strokeStyle = '#ffd27a'; g.lineWidth = w;
        g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(nx + ox, ny + oy); g.stroke();
      }
      x = nx; y = ny; a += (rnd() - 0.5) * 1.4;
      if (rnd() < 0.15) a += (rnd() < 0.5 ? 1 : -1) * 1.2;
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// materials of their own (the rest come from the shared library: 'rock::tint', 'stone', 'bark'...)
export function registerVolcanoMaterials(lib, uTime) {
  const reg = (key, m) => { lib.cache.set(key, m); lib.cache.set(key + '#rim', m); };
  const sets = lib.sets;
  const cracks = crackTexture(7);
  // a crust of cooled lava: dark, glowing in its cracks (the glow breathes)
  const hot = (key, tint, glow, rough = 0.9) => {
    const m = new THREE.MeshStandardMaterial({
      map: sets.rock.map, normalMap: sets.rock.normalMap, color: new THREE.Color(tint), roughness: rough, metalness: 0,
      emissive: new THREE.Color(glow), emissiveMap: cracks, emissiveIntensity: 2.2,
    });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime;
      sh.fragmentShader = 'uniform float uTime;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         totalEmissiveRadiance *= 0.75 + 0.25 * sin(uTime * 1.7 + vEmissiveMapUv.x * 6.0 + vEmissiveMapUv.y * 4.0);`);
    };
    m.customProgramCacheKey = () => 'volcano-hot';
    reg(key, m);
  };
  hot('crust', '#2a2220', '#ff5a10');
  hot('spine', '#2c2220', '#ff4a0a', 0.8);
  hot('hotbelly', '#3a2c26', '#ff6a18');
  // glassy obsidian: black, glossy, a little blue in its sheen
  reg('obsidian', new THREE.MeshStandardMaterial({ color: 0x0c0c12, roughness: 0.12, metalness: 0.35, normalMap: sets.rock.normalMap, normalScale: new THREE.Vector2(0.35, 0.35) }));
  reg('obsidianEdge', new THREE.MeshStandardMaterial({ color: 0x2a2a3a, roughness: 0.2, metalness: 0.5 }));
  // the giant jungle flower
  reg('petal', new THREE.MeshStandardMaterial({ color: 0xe8402a, roughness: 0.55, emissive: 0x3a0806, side: THREE.DoubleSide }));
  reg('petalTip', new THREE.MeshStandardMaterial({ color: 0xffc23a, roughness: 0.5, emissive: 0x2a1800 }));
  reg('leaf', new THREE.MeshStandardMaterial({ color: 0x3d7a2a, roughness: 0.7, side: THREE.DoubleSide }));
  reg('liana', new THREE.MeshStandardMaterial({ color: 0x4a5a26, roughness: 0.9 }));
  reg('chain', new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 0.45, metalness: 0.85 }));
  reg('sulfur', new THREE.MeshStandardMaterial({ color: 0xd8c24a, roughness: 0.85, map: sets.rock.map }));
  reg('eyes', new THREE.MeshBasicMaterial({ color: 0xffb040, toneMapped: false }));
  reg('runes', new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false }));
  reg('ventGlow', new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false }));
}

// a hexagonal basalt column: a flat top at `top`, reaching down to `bottom`
function hexCol(r, top, bottom, seed, tile = [1.6, 1.6]) {
  const h = top - bottom;
  const g = cylinder(r, h, Math.min(0.06, r * 0.1), tile, 6, hash(seed, 1), hash(seed, 2));
  g.rotateY(hash(seed, 3) * TAU);
  return g.translate(0, (top + bottom) / 2, 0);
}
// a cluster of thinner columns round a big one (it looks like the cliffs of basalt)
function hexCluster(parts, P, r, top, bottom, seed, mat) {
  P(hexCol(r, top, bottom, seed), mat);
  const n = 3 + Math.floor(hash(seed, 9) * 3);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + hash(seed, k + 11);
    const rr = r * (0.32 + hash(seed, k + 21) * 0.18);
    const d = r * 0.82 + rr * 0.5;
    const t = top - 0.25 - hash(seed, k + 31) * 1.1;
    const g = hexCol(rr, t, bottom - hash(seed, k + 41) * 1.5, seed + k * 7);
    P(g.translate(Math.cos(a) * d, 0, Math.sin(a) * d), mat);
  }
}

export function volcanoParts() {
  return (c, lib) => {
    const parts = [];
    const top = c.hy, H = c.hy * 2, bottom = -c.hy;
    const seed = c.id * 1.37 + 0.5;
    const P = (geo, mat, extra) => parts.push(Object.assign({ geo, mat }, extra));
    const deep = (k = 1) => bottom - k * (1.2 + hash(c.id, 5) * 1.6);   // rocks reach down below their collider
    switch (c.type) {
      // ------------------------------------------------------------ the jungle
      case 'mossy':
        P(boulder(c.r, top, deep(1.4), seed, { rough: 0.12, bulge: 0.1 }), 'rock::7d9060');
        P(boulder(c.r * 0.86, top + 0.04, top - 0.05, seed + 3, { rough: 0.05, bulge: 0 }), 'grass::9ab070');
        break;
      case 'ruin': case 'checkpoint': case 'slab': {
        // carved stones of an old temple, moss in the joints
        const w = c.shape === 'cyl' ? c.r * 1.8 : c.hx * 2, d = c.shape === 'cyl' ? c.r * 1.8 : c.hz * 2;
        if (c.shape === 'cyl') {
          P(cylinder(c.r, H, 0.08, [2.2, 2.2], 10, hash(c.id, 1), hash(c.id, 2)), c.type === 'checkpoint' ? 'stone::d8ccb0' : 'stone::b8ab90');
          P(new THREE.TorusGeometry(c.r * 0.72, 0.05, 4, 10).rotateX(Math.PI / 2).translate(0, top + 0.005, 0), 'runes');
        } else {
          P(rockBlock(w, H, d, seed, 0.03), c.type === 'slab' ? 'stone::a09478' : 'stone::b8ab90');
          // a carved band round the side
          P(box(w + 0.06, 0.12, d + 0.06, 0.02, [1, 1]).translate(0, top - 0.22, 0), 'stone::8a7e66');
          if (c.type === 'slab') {
            // the crack it breaks along
            P(box(0.06, 0.02, d * 0.92, 0.005, [1, 1]).translate(0.1, top + 0.005, 0).rotateY(0.35), 'runes');
          }
        }
        break;
      }
      case 'branch': {
        // a fallen tree, its trunk lying along z
        const r = 0.5, len = c.hz * 2 + 0.4;
        const side = cylinder(r, len, 0.04, lib.tile('bark'), 14, hash(c.id, 1), hash(c.id, 2), false).rotateX(Math.PI / 2);
        P(side.translate(0, top - r, 0), 'bark::8a7a60');
        P(new THREE.CircleGeometry(r * 0.97, 14).translate(0, 0, len / 2).translate(0, top - r, 0), 'rings');
        P(new THREE.CircleGeometry(r * 0.97, 14).rotateY(Math.PI).translate(0, top - r, -len / 2), 'rings');
        // moss on top, a broken branch
        P(box(0.5, 0.06, len * 0.7, 0.02, [1, 1]).translate(0, top - 0.01, (hash(c.id, 3) - 0.5) * 0.6), 'grass::7a9a50');
        const sd = hash(c.id, 4) < 0.5 ? -1 : 1;
        P(rod(new THREE.Vector3(sd * r * 0.7, top - r + 0.1, 0.3), new THREE.Vector3(sd * (r + 1.1), top - r + 0.6, 1.0), 0.11, 6), 'bark::8a7a60');
        break;
      }
      case 'stump': {
        P(place(cylinder(c.r, H + 1.4, 0.03, lib.tile('bark'), 16, hash(c.id, 1), hash(c.id, 2), false), 0, -0.72, 0), 'bark::7a6a50');
        P(place(new THREE.CircleGeometry(c.r - 0.015, 16).rotateX(-Math.PI / 2), 0, top - 0.004, 0), 'rings');
        for (let k = 0; k < 4; k++) {
          const a = k * TAU / 4 + hash(c.id, k);
          P(rod(new THREE.Vector3(Math.cos(a) * c.r * 0.8, bottom - 0.6, Math.sin(a) * c.r * 0.8), new THREE.Vector3(Math.cos(a) * (c.r + 0.8), bottom - 1.6, Math.sin(a) * (c.r + 0.8)), 0.14, 6), 'bark::7a6a50');
        }
        break;
      }
      case 'idol': {
        // a great stone head of the old temple: you stand on its flat crown; its eyes glow
        P(rockBlock(c.hx * 2, H + 1.2, c.hz * 2, seed, 0.03).translate(0, -0.6, 0), 'stone::9a8e74');
        const f = c.hz + 0.02;
        for (const sx of [-0.42, 0.42]) {
          P(box(0.34, 0.2, 0.06, 0.02, [1, 1]).translate(sx, top - 0.55, f), 'eyes');
          P(box(0.5, 0.1, 0.12, 0.02, [1, 1]).translate(sx, top - 0.38, f), 'stone::6e6450');
        }
        P(box(0.3, 0.5, 0.2, 0.04, [1, 1]).translate(0, top - 0.95, f + 0.04), 'stone::8a7e66');
        P(box(0.9, 0.12, 0.1, 0.02, [1, 1]).translate(0, top - 1.45, f), 'stone::4e4636');
        break;
      }
      case 'wetstone':
        P(boulder(c.r, top, deep(1.2), seed, { rough: 0.09, bulge: 0.08 }), 'rock::5f7268:0.32');
        break;
      case 'flower': {
        // a giant jungle flower: the springy middle throws you up
        P(cylinder(c.r * 0.62, H, 0.08, [1, 1], 18), 'petalTip');
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * TAU + hash(c.id, k) * 0.2;
          const pg = new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2).scale(0.75, 0.18, 1.25);
          // (the petals stay below the springy middle's top: you don't stand in them)
          P(place(pg, Math.cos(a) * (c.r * 0.55 + 0.6), top - 0.62, Math.sin(a) * (c.r * 0.55 + 0.6), -a + Math.PI / 2, 0.35, 0), 'petal');
        }
        P(cylinder(0.22, 3.2, 0.02, [1, 1], 8).translate(0, bottom - 1.6, 0), 'liana');
        for (let k = 0; k < 2; k++) {
          const lg = new THREE.SphereGeometry(1, 8, 5, 0, TAU, 0, Math.PI / 2).scale(0.5, 0.1, 1.2);
          P(place(lg, (k ? 1 : -1) * 0.9, bottom - 1.6, 0, k * Math.PI + 0.4, 0.5, 0), 'leaf');
        }
        break;
      }
      case 'vine': case 'chain': {
        // a stone hanging on lianas (or a slab of basalt on chains)
        const isVine = c.type === 'vine';
        if (isVine) {
          P(boulder(c.r, top, bottom - 0.5, seed, { rough: 0.08, bulge: 0.02 }), 'rock::7d9060');
        } else {
          P(hexCol(c.r, top, bottom - 0.4, seed), 'rock::3a3634');
        }
        // the ropes, up to the bough (or the arm of rock) it hangs from: one mesh, tilted each frame
        const mat = isVine ? 'liana' : 'chain', rr = isVine ? 0.07 : 0.06;
        // two on each side, out from the rim across the swing, straight up to the
        // spreader under the bough: they lean with the swing (along it), so they
        // never come over the stone; where they come down they are solid.
        // Tied to the stone: a collar round it under the top, from its side out
        // to the ropes (lianas wound twice, or two iron hoops with an eye for
        // each chain), so the stone is seen to hang on them
        const RP = pendulumRopes(c), dr = Math.hypot(RP[0][0], RP[0][1]);
        const yb = top - 0.34, Rb = (c.r - 0.04 + dr + 0.05) / 2, tb = (dr + 0.05 - c.r + 0.04) / 2;
        const band = (y, k, m) => P(new THREE.TorusGeometry(Rb, tb * k, 5, 32).rotateX(Math.PI / 2).scale(1, 0.5, 1).translate(0, y, 0), m);
        if (isVine) { band(yb, 1, 'liana'); band(yb - 0.16, 0.85, 'liana'); }
        else { band(yb, 1, 'chain'); band(yb - 0.2, 0.7, 'chain'); }
        for (const [px, pz] of RP) {
          if (!isVine) P(new THREE.TorusGeometry(0.09, 0.025, 4, 10).translate(px, yb + 0.07, pz), 'chain');
          P(rod(new THREE.Vector3(px, yb - 0.08, pz), new THREE.Vector3(px, top + c.len - 0.15, pz), rr, 5), mat, { rope: true });
        }
        break;
      }
      // ------------------------------------------------------------ the lava
      case 'basalt': case 'sinkcol':
        hexCluster(parts, P, c.r, top, c.type === 'sinkcol' ? bottom - 0.4 : deep(2.2), seed, c.type === 'sinkcol' ? 'rock::7a5a4a' : 'rock::645c56');
        break;
      case 'hexcol':
        P(hexCol(c.r, top, bottom - 0.2, seed), 'rock::3c3836');
        // (turned to the column's corners: a sixth of a half turn)
        P(new THREE.TorusGeometry(c.r * 0.98, 0.06, 4, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6 + hash(seed, 3) * TAU).translate(0, top - 0.25, 0), 'runes');
        break;
      case 'scoria':
        P(boulder(c.r, top, deep(1.2), seed, { rough: 0.16, bulge: 0.1 }), 'rock::8a4a36');
        break;
      case 'crust':
        P(rockBlock(c.hx * 2, H + 0.1, c.hz * 2, seed, 0.06).translate(0, -0.05, 0), 'crust');
        break;
      case 'poolstone': case 'tidestone':
        P(boulder(c.r, top, bottom - 2.5, seed, { rough: 0.12, bulge: 0.14 }), c.type === 'tidestone' ? 'crust' : 'rock::4a3c36');
        break;
      case 'raft':
        P(rockBlock(c.hx * 2, H + 0.2, c.hz * 2, seed, 0.08).translate(0, -0.1, 0), 'crust');
        break;
      // ------------------------------------------------------------ the obsidian
      case 'obsidian': {
        P(rockBlock(c.hx * 2, H, c.hz * 2, seed, 0.05), 'obsidian');
        // a sharp crest of glass at one end, growing out of its side (not on the top you walk on)
        const ch = 1.6 + hash(c.id, 2);
        const g = new THREE.ConeGeometry(0.3, ch, 5).translate(0, ch / 2, 0).rotateZ(-0.32).translate(c.hx + 0.12, top - 0.95, -c.hz * 0.55);
        P(g, 'obsidianEdge');
        P(new THREE.ConeGeometry(Math.min(c.hx, c.hz) * 0.9, 2.6, 5).rotateX(Math.PI).translate(0, bottom - 1.3, 0), 'obsidian');
        break;
      }
      case 'shard':
        P(rockBlock(c.hx * 2, H, c.hz * 2, seed, 0.03), 'obsidian');
        P(new THREE.ConeGeometry(0.5, 2.4, 4).rotateX(Math.PI).scale(1, 1, 2.2).translate(0, bottom - 1.2, 0), 'obsidian');
        break;
      case 'spinner': {
        // a wheel of rock turning on the heat: glowing runes show it turns
        P(cylinder(c.r, H, 0.08, [2, 2], 24, hash(c.id, 1), hash(c.id, 2)), 'rock::4a4038');
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * TAU;
          P(box(0.16, 0.02, c.r * 1.5, 0.005, [1, 1]).rotateY(a).translate(Math.sin(a) * c.r * 0.12, top + 0.006, Math.cos(a) * c.r * 0.12), 'runes');
        }
        P(new THREE.ConeGeometry(c.r * 0.7, 2.2, 10).rotateX(Math.PI).translate(0, bottom - 1.1, 0), 'hotbelly');
        break;
      }
      // ------------------------------------------------------------ the ash
      case 'ashrock':
        P(boulder(c.r, top, deep(1.3), seed, { rough: 0.13, bulge: 0.1 }), 'rock::8c8680');
        break;
      case 'pumice':
        // pale, full of holes, light enough to float on the hot air
        P(boulder(c.r, top, bottom - 0.6, seed, { rough: 0.17, bulge: 0.04 }), 'rock::c8bfae');
        P(new THREE.ConeGeometry(c.r * 0.8, 1.4, 9).rotateX(Math.PI).translate(0, bottom - 1.2, 0), 'rock::b0a898');
        break;
      // ------------------------------------------------------------ the crater
      case 'dome': case 'rimstone':
        P(rockBlock(c.hx * 2, H, c.hz * 2, seed, 0.07), c.type === 'dome' ? 'rock::4a3430' : 'rock::5a4c44');
        P(new THREE.ConeGeometry(Math.min(c.hx, c.hz) * 1.05, 3.2, 7).rotateX(Math.PI).translate(0, bottom - 1.6, 0), c.type === 'dome' ? 'hotbelly' : 'rock::5a4c44');
        break;
      case 'float':
        P(boulder(c.r, top, bottom - 0.3, seed, { rough: 0.1, bulge: 0.02 }), 'rock::4a3430');
        P(new THREE.ConeGeometry(c.r * 0.92, 2.6, 9).rotateX(Math.PI).translate(0, bottom - 1.6, 0), 'hotbelly');
        break;
      case 'perch':
        P(hexCol(c.r, top, deep(1.5), seed), c.zone === 0 ? 'stone::b8ab90' : c.zone >= 3 ? 'rock::6a5a50' : 'rock::3c3836');
        break;
      case 'geyser': case 'heat': {
        // a cone of sulphur round a vent
        P(cylinder(c.r, H, 0.1, [1.6, 1.6], 16), c.type === 'heat' ? 'rock::4a3430' : 'sulfur');
        P(new THREE.TorusGeometry(c.r * 0.55, 0.12, 6, 16).rotateX(Math.PI / 2).translate(0, top + 0.02, 0), c.type === 'heat' ? 'ventGlow' : 'rock::a89a50');
        P(new THREE.ConeGeometry(c.r * 1.1, 2.4, 12).rotateX(Math.PI).translate(0, bottom - 1.2, 0), 'rock::5a4c44');
        break;
      }
      case 'ledge':
        P(rockBlock(c.r * 1.9, H, c.r * 1.9, seed, 0.06), c.zone >= 4 ? 'rock::4a3430' : 'rock::3c3836');
        P(new THREE.ConeGeometry(c.r * 1.05, 2.2, 8).rotateX(Math.PI).translate(0, bottom - 1.1, 0), 'rock::3c3836');
        break;
      case 'goal':
        P(boulder(c.r, top, bottom - 1, seed, { rough: 0.05, bulge: 0.03, seg: 40 }), 'spine');
        break;
      default:
        P(c.shape === 'cyl' ? cylinder(c.r, H, 0.05, [2, 2], 16) : box(c.hx * 2, H, c.hz * 2, 0.05, [2, 2]), 'rock::6a6058');
    }
    return parts;
  };
}

export { projectUV, merge, hash };
