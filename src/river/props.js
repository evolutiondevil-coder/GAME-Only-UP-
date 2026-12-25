// What the platforms of the river look like: rocks, piles, stumps, fallen
// trunks, floating logs and rafts, lily pads, mushrooms, wooden decks, rope
// bridge planks and the boards of the mill wheel. Parts are built in the
// platform's own frame (centre at the origin, yaw 0), like the tower's.
// The made things (posts, decks, bridge planks, raft lashings, the pier, the
// landing stage, the wheel boards) are modelled: art/sculta/river.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, cylinder, merge, place, projectUV } from '../real/geometry.js';
import { rod } from '../real/platforms.js';
import { modelParts } from '../real/models.js';
import { MAT_INFO } from '../real/textures.js';
import { RIVER_MODELS as M } from './riverModels.js';

// metres one texture repeat covers, for a material key
export const tileOf = (key) => (MAT_INFO[key.split(':')[0]] || MAT_INFO.painted).tile;

const TAU = Math.PI * 2;
const hash = (id, k) => { const x = Math.sin(id * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// periodic noise around a ring (integer frequencies: no seam)
const ringNoise = (a, k, seed) =>
  Math.sin(a * 3 + seed) * 0.45 + Math.sin(a * 5 + seed * 1.7 + k * 0.9) * 0.3 + Math.sin(a * 8 + seed * 2.3 + k * 1.7) * 0.17 + Math.sin(a * 13 + seed * 3.1 + k * 2.3) * 0.08;

// A rock with a flat top at `top` reaching down to `bottom`: rings of points
// with a noisy radius, rounded at the top edge, a little wider below.
export function boulder(r, top, bottom, seed, o = {}) {
  const seg = o.seg || Math.max(14, Math.min(40, Math.round(r * 9)));
  const rough = o.rough !== undefined ? o.rough : 0.11;
  const bulge = o.bulge !== undefined ? o.bulge : 0.06;
  const H = Math.max(0.2, top - bottom);
  const prof = [[0.0, 0.025], [0.45, 0.022], [0.78, 0.0], [0.94, -0.05], [1.0 + bulge * 0.4, -0.16], [1.0 + bulge, Math.max(-0.42, -H * 0.4)]];
  let dy = -0.42;
  while (dy - 1.1 > -H) { dy -= 1.1; prof.push([1.0 + bulge * (0.7 + 0.3 * Math.sin(dy * 1.3 + seed)), dy]); }
  prof.push([1.0 + bulge * 0.8 + (o.foot || 0), -H]);
  const pos = [], idx = [];
  pos.push(0, top + 0.03, 0);
  for (let k = 0; k < prof.length; k++) {
    const [rf, oy] = prof[k];
    const edge = Math.min(1, rf);
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU;
      const n = ringNoise(a, k * 0.7, seed);
      const R = r * rf * (1 + rough * n * (0.25 + 0.75 * edge));
      const yy = top + oy + (k < 3 ? 0.012 * Math.sin(a * 4 + seed) : rough * 0.6 * Math.sin(a * 2 + k + seed) * Math.min(1, -oy));
      pos.push(Math.cos(a) * R, yy, Math.sin(a) * R);
    }
  }
  for (let j = 0; j < seg; j++) idx.push(0, 1 + ((j + 1) % seg), 1 + j);
  for (let k = 0; k + 1 < prof.length; k++) {
    for (let j = 0; j < seg; j++) {
      const a = 1 + k * seg + j, b = 1 + k * seg + ((j + 1) % seg), c = a + seg, d = b + seg;
      idx.push(a, b, c, b, d, c);
    }
  }
  // closed underneath too: a rock hanging on a trunk or the pillar, seen from
  // below, must not show its hollow inside
  const cb = pos.length / 3, last = 1 + (prof.length - 1) * seg;
  pos.push(0, top - H - 0.02, 0);
  for (let j = 0; j < seg; j++) idx.push(cb, last + j, last + ((j + 1) % seg));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (o.wrap) return wrapUV(g.toNonIndexed(), r, o.tile || [3.2, 3.2]);
  return projectUV(g.toNonIndexed(), o.tile || [3.2, 3.2], hash(seed, 3), hash(seed, 4));
}

// UVs that go round a tall rock (the pillar): projected on the box planes the
// texture stretches into rings where the side turns between them
function wrapUV(g, r, tile) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  const a = [0, 0, 0];
  for (let t = 0; t < p.count; t += 3) {
    const flat = Math.abs(n.getY(t)) + Math.abs(n.getY(t + 1)) + Math.abs(n.getY(t + 2)) > 2.1;
    for (let k = 0; k < 3; k++) a[k] = Math.atan2(p.getZ(t + k), p.getX(t + k));
    if (Math.max(a[0], a[1], a[2]) - Math.min(a[0], a[1], a[2]) > Math.PI) for (let k = 0; k < 3; k++) if (a[k] < 0) a[k] += TAU;
    for (let k = 0; k < 3; k++) {
      const i = t + k;
      if (flat) { uv[i * 2] = p.getX(i) / tile[0]; uv[i * 2 + 1] = p.getZ(i) / tile[1]; }
      else { uv[i * 2] = a[k] * r / tile[0]; uv[i * 2 + 1] = p.getY(i) / tile[1]; }
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// A rounded block of rock (a slab, a ledge): a box with every vertex pushed by noise.
export function rockBlock(w, h, d, seed, rough = 0.07, flatTop = true) {
  let g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w * 1.6)), 3, Math.max(2, Math.round(d * 1.6)));
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // round the corners
    const kx = Math.abs(x) / (w / 2), kz = Math.abs(z) / (d / 2);
    const corner = Math.max(0, kx + kz - 1.2);
    x *= 1 - corner * 0.12; z *= 1 - corner * 0.12;
    const n = Math.sin(x * 2.3 + seed) * Math.cos(z * 1.9 + seed * 1.3) + 0.5 * Math.sin(x * 5.1 + z * 4.3 + seed * 2.1);
    const top = y > h / 2 - 0.01;
    if (!top || !flatTop) { x += n * rough * Math.sign(x || 1); z += n * rough * Math.sign(z || 1); y += top ? 0 : n * rough * 0.6; }
    else y += 0.01 * Math.sin(x * 4 + z * 3 + seed);
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return projectUV(g.toNonIndexed(), [3.2, 3.2], hash(seed, 1), hash(seed, 2));
}

// a round log lying along z, with cut ends
export function logGeo(r, len, seed, tileKeyBark, lib) {
  const side = cylinder(r, len, 0.04, lib.tile('bark'), 14, hash(seed, 1), hash(seed, 2), false).rotateX(Math.PI / 2);
  const capA = new THREE.CircleGeometry(r * 0.97, 14).translate(0, 0, 0).rotateY(0).translate(0, 0, len / 2);
  const capB = new THREE.CircleGeometry(r * 0.97, 14).rotateY(Math.PI).translate(0, 0, -len / 2);
  return { side, caps: [capA, capB] };
}

// a flat round deck of planks on two joists in a rim (modelled at r 2.4 m and
// 0.16 m thick, fitted here)
export function deckParts(parts, r, top, thick) {
  const s = r / 2.4;
  parts.push(...modelParts(M.deck, tileOf, [s, thick / 0.16, s], [0, top, 0]));
}

export function piles(parts, list, top, bottom, r = 0.13) {
  for (const [x, z] of list) {
    parts.push({ geo: place(cylinder(r, top - bottom, 0.02, [1.6, 2.4], 8), x, (top + bottom) / 2, z), mat: 'bark::8c7a66' });
  }
}

// diagonal braces between neighbouring piles of a tall deck (a deck on stilts)
export function braces(parts, list, yTop, yBot) {
  if (yTop - yBot < 1.6) return;
  const n = list.length;
  for (let k = 0; k < n; k++) {
    const [x0, z0] = list[k], [x1, z1] = list[(k + 1) % n];
    if (Math.hypot(x1 - x0, z1 - z0) < 0.3) continue;
    // one X per storey of about 2.2 m
    const storeys = Math.max(1, Math.round((yTop - yBot) / 2.2)), hS = (yTop - yBot) / storeys;
    for (let st = 0; st < storeys; st++) {
      const ya = yTop - st * hS, yb = ya - hS;
      parts.push({ geo: rod(new THREE.Vector3(x0, ya, z0), new THREE.Vector3(x1, yb, z1), 0.055, 5), mat: 'bark::8c7a66' });
      parts.push({ geo: rod(new THREE.Vector3(x1, ya, z1), new THREE.Vector3(x0, yb, z0), 0.055, 5), mat: 'bark::8c7a66' });
    }
  }
}

// A tall broken tree standing in the water: the trunk flares out to its roots
// at the waterline, the flat break on top is ringed by a few splinters.
function brokenTrunk(parts, r, top, bottom, wy, seed, lib) {
  const seg = 18, n = Math.max(4, Math.round((top - bottom) / 0.6));
  const pos = [], uv = [], idx = [];
  const tile = lib.tile('bark');
  for (let k = 0; k <= n; k++) {
    const y = bottom + (top - 0.02 - bottom) * (k / n);
    const flare = 1 + 0.28 * Math.max(0, Math.min(1, (wy + 1.1 - y) / 1.4)) ** 2;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * TAU;
      const R = r * flare * (k === n ? 1 : 1 + 0.05 * ringNoise(a, k * 0.5, seed));
      pos.push(Math.cos(a) * R, y, Math.sin(a) * R);
      uv.push((a * r) / tile[0], y / tile[1]);
    }
  }
  for (let k = 0; k < n; k++) for (let j = 0; j < seg; j++) {
    const a = k * (seg + 1) + j, b = a + 1, c = a + seg + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  parts.push({ geo: g.toNonIndexed(), mat: 'bark' });
  parts.push({ geo: new THREE.CircleGeometry(r - 0.015, 18).rotateX(-Math.PI / 2).translate(0, top - 0.004, 0), mat: 'rings' });
  // splinters round the back half of the break, leaning out
  const k0 = hash(seed, 7) * TAU;
  for (let k = 0; k < 6; k++) {
    const a = k0 + (k / 6) * Math.PI * 1.1 + hash(seed, k + 30) * 0.3;
    const h = 0.18 + 0.3 * hash(seed, k + 40);
    const sp = new THREE.ConeGeometry(0.1 + 0.05 * hash(seed, k + 50), h, 3).translate(0, h / 2, 0).rotateZ(-0.25).rotateY(-a)
      .translate(Math.cos(a) * (r - 0.07), top - 0.03, Math.sin(a) * (r - 0.07));
    parts.push({ geo: sp, mat: 'bark::c8b49a' });
  }
}

// Materials the river needs beyond the texture sets: registered in the
// material library under their own keys (with and without the rim light).
export function registerRiverMaterials(lib) {
  const reg = (key, m) => { lib.cache.set(key, m); lib.cache.set(key + '#rim', m); };
  // lily pad: green with veins, a little shiny
  {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, '#5f8a2c'); grd.addColorStop(0.8, '#3f6d1f'); grd.addColorStop(1, '#6b4f22');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(170,210,110,0.45)'; g.lineWidth = 1.2;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU;
      g.beginPath(); g.moveTo(64, 64); g.quadraticCurveTo(64 + Math.cos(a + 0.15) * 30, 64 + Math.sin(a + 0.15) * 30, 64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); g.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    reg('lily', new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0, side: THREE.DoubleSide }));
  }
  reg('petal', new THREE.MeshStandardMaterial({ color: 0xf3c6d8, roughness: 0.6, emissive: 0x3a1a26 }));
  reg('mushCap', new THREE.MeshStandardMaterial({ color: 0xb3241a, roughness: 0.42 }));
  reg('mushSpot', new THREE.MeshStandardMaterial({ color: 0xf2eee2, roughness: 0.7 }));
  reg('mushStalk', new THREE.MeshStandardMaterial({ color: 0xe7dcc4, roughness: 0.8 }));
  reg('rope', new THREE.MeshStandardMaterial({ color: 0x8a7350, roughness: 0.95 }));
  reg('iron', new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.55, metalness: 0.8 }));
  // the glass of the pier's lantern
  reg('lamp', new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb347, emissiveIntensity: 1.1, roughness: 0.3 }));
}

// Parts of one platform. `ctx` knows which cores are trees and which is the rock pillar.
export function riverParts(ctx) {
  return (c, lib) => {
    const parts = [];
    const top = c.hy, H = c.hy * 2, bottom = -c.hy;
    const seed = c.id * 1.37 + 0.5;
    const P = (geo, mat, extra) => parts.push(Object.assign({ geo, mat }, extra));
    const type = c.type;
    const onTree = c.core !== undefined && ctx.treeCores.has(c.core);
    // how far the top stands out of the water
    const above = c.y + c.hy - ctx.water(c);
    // a rock standing well out of the water (at the foot of a cascade): rough,
    // and wider at the waterline, not a smooth column
    const tallRock = () => (above > 1.3 ? { rough: 0.14, bulge: 0.1, foot: 0.32 } : {});
    switch (type) {
      case 'stone':
        P(boulder(c.r, top, bottom, seed, tallRock(c)), c.zone >= 3 ? 'rock::8c8c80' : 'rock::9a948a');
        break;
      case 'wet':
        // dark, polished by the water, glossy
        P(boulder(c.r, top, bottom, seed, { rough: 0.09, ...tallRock(c) }), 'rock::6f7a78:0.42');
        break;
      case 'sinkstone':
        // loose round stones covered in green algae: they go under
        P(boulder(c.r, top, bottom, seed, { rough: 0.05, bulge: 0.12 }), 'rock::7d9a5e:0.55');
        break;
      case 'goal':
        P(boulder(c.r, top, bottom, seed, { rough: 0.06, bulge: 0.04, seg: 40 }), 'rock::a09c90');
        break;
      case 'slab':
        P(place(rockBlock(c.hx * 2, H, c.hz * 2, seed), 0, 0, 0), 'rock::9a948a');
        break;
      case 'ledge':
        // rock ledges on the pillar and behind the falls
        P(place(rockBlock(c.hx * 2 + 0.05, Math.max(0.5, H), c.hz * 2 + 0.05, seed, 0.06), 0, top - Math.max(0.5, H) / 2, 0), c.behindFalls ? 'rock::c4bcaa:0.42' : 'rock::9a948a');
        break;
      case 'post': {
        // the post fitted to its height; the band and the rope round its top
        // keep their size
        const s = c.r / 0.8;
        parts.push(...modelParts(M.post, tileOf, [s, H / 2.4, s]));
        parts.push(...modelParts(M.postring, tileOf, [s, 1, s], [0, top, 0]));
        break;
      }
      case 'stump': {
        if (above > 1.8) {
          // high above the water: a broken tree, not a sawn-off stump
          brokenTrunk(parts, c.r, top, bottom, ctx.water(c) - c.y, seed, lib);
          break;
        }
        P(place(cylinder(c.r, H - 0.04, 0.03, lib.tile('bark'), 16, hash(c.id, 1), hash(c.id, 2), false), 0, -0.02, 0), 'bark');
        P(place(new THREE.CircleGeometry(c.r - 0.015, 16).rotateX(-Math.PI / 2), 0, top - 0.004, 0), 'rings');
        // roots spreading at the waterline
        const wy = ctx.water(c) - c.y;
        for (let k = 0; k < 5; k++) {
          const a = k * TAU / 5 + hash(c.id, k);
          const a0 = new THREE.Vector3(Math.cos(a) * c.r * 0.8, wy + 0.25, Math.sin(a) * c.r * 0.8);
          const a1 = new THREE.Vector3(Math.cos(a) * (c.r + 0.7), wy - 0.35, Math.sin(a) * (c.r + 0.7));
          P(rod(a0, a1, 0.12, 6), 'bark');
        }
        break;
      }
      case 'trunk': case 'log': {
        // a fallen tree lying in the water, or a log floating down the river
        const r = type === 'log' ? 0.43 : 0.5;
        const len = c.hz * 2 + (type === 'log' ? 0.1 : 0.5);
        const { side, caps } = logGeo(r, len, seed, 'bark', lib);
        P(place(side, 0, top - r, 0), 'bark');
        for (const cp of caps) P(place(cp, 0, top - r, 0), 'rings');
        if (type === 'trunk') {
          for (let k = 0; k < 2; k++) {
            const zz = (hash(c.id, k + 5) - 0.5) * len * 0.7, sd = k ? 1 : -1;
            P(rod(new THREE.Vector3(sd * r * 0.7, top - r + 0.1, zz), new THREE.Vector3(sd * (r + 0.7), top - r + 0.35, zz + 0.4), 0.09, 6), 'bark');
          }
        }
        if (type === 'log') c.roll = 0.035;
        break;
      }
      case 'raft': {
        const n = 5, lr = c.hx / n;
        for (let k = 0; k < n; k++) {
          const x = -c.hx + lr * (2 * k + 1);
          const { side, caps } = logGeo(lr * 1.02, c.hz * 2, seed + k, 'bark', lib);
          P(place(side, x, top - lr, 0), 'bark::b09a80');
          for (const cp of caps) P(place(cp, x, top - lr, 0), 'rings');
        }
        // two lashings over the logs and round under them (modelled for
        // logs of r 0.265 m, 2.6 m across)
        parts.push(...modelParts(M.raft, tileOf, [c.hx / 1.3, c.hx / 1.3, c.hz / 1.45], [0, top - 0.25 * c.hx / 1.3, 0]));
        c.roll = 0.025;
        break;
      }
      case 'lily': {
        // a floating pad with a notch, sometimes with a flower
        const notch = 0.42;
        const g = new THREE.CircleGeometry(c.r, 28, notch / 2, TAU - notch).rotateX(-Math.PI / 2).rotateY(hash(c.id, 3) * TAU);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const rr = Math.hypot(p.getX(i), p.getZ(i)) / c.r;
          p.setY(i, 0.04 * rr * rr * rr);
        }
        g.computeVertexNormals();
        P(place(g, 0, top - 0.015, 0), 'lily');
        if (hash(c.id, 9) < 0.45) {
          const fx = (hash(c.id, 10) - 0.5) * c.r * 0.8, fz = (hash(c.id, 11) - 0.5) * c.r * 0.8;
          for (let k = 0; k < 7; k++) {
            const a = k * TAU / 7;
            const pt = new THREE.ConeGeometry(0.07, 0.24, 4).rotateZ(-0.8).translate(0.09, 0.07, 0).rotateY(a).translate(fx, top + 0.02, fz);
            P(pt, 'petal');
          }
        }
        break;
      }
      case 'mush': {
        // a giant mushroom: a springy cap on a pale stalk
        const st = c.stalk || 1;
        P(place(cylinder(c.r * 0.28, st, 0.05, [1, 1], 14), 0, -c.hy - st / 2 + 0.05, 0), 'mushStalk');
        const cap = new THREE.SphereGeometry(c.r * 1.02, 26, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.42, 1).translate(0, top - c.r * 0.42 - 0.005, 0);
        // flatten the very top where you land
        const p = cap.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 0.03) p.setY(i, top - 0.01);
        cap.computeVertexNormals();
        P(cap, 'mushCap');
        P(new THREE.CircleGeometry(c.r * 1.0, 26).rotateX(Math.PI / 2).translate(0, top - c.r * 0.42 - 0.004, 0), 'mushStalk');
        for (let k = 0; k < 11; k++) {
          const a = hash(c.id, k + 20) * TAU, rr = (0.25 + 0.65 * hash(c.id, k + 40)) * c.r;
          const yy = top - c.r * 0.42 + c.r * 0.42 * Math.sqrt(Math.max(0, 1 - (rr / c.r) ** 2));
          const spot = new THREE.SphereGeometry(0.06 + 0.05 * hash(c.id, k + 60), 8, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.35, 1);
          P(place(spot, Math.cos(a) * rr, yy - 0.012, Math.sin(a) * rr), 'mushSpot');
        }
        break;
      }
      case 'checkpoint': {
        if (c.dock) {
          // the start: a wooden landing stage (modelled for 5.2 x 4.6 m)
          parts.push(...modelParts(M.dock, tileOf, [c.hx / 2.6, 1, c.hz / 2.3], [0, top, 0]));
          const list = [];
          for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) list.push([sx * (c.hx - 0.2), sz * (c.hz - 0.2)]);
          piles(parts, list, top - 0.14, bottom, 0.15);
          for (const sx of [-1, 1]) P(place(box(0.16, 0.18, c.hz * 2, 0.02, [2.4, 1.0]), sx * (c.hx - 0.2), top - 0.23, 0), 'bark::8c7a66');
        } else if (c.core !== undefined && !onTree) {
          // a flat shelf of rock on the pillar
          P(boulder(c.r, top, top - 1.6, seed, { rough: 0.07, bulge: -0.25, seg: 28 }), 'rock::9a948a');
        } else {
          deckParts(parts, c.r, top, 0.16);
          if (onTree) {
            // brackets into the trunk
            const tc = ctx.treeOf(c.core);
            const dx = tc.x - c.x, dz = tc.z - c.z, dl = Math.hypot(dx, dz) || 1;
            for (const k of [-0.6, 0, 0.6]) {
              const ox = -dz / dl * k * c.r, oz = dx / dl * k * c.r;
              P(rod(new THREE.Vector3(ox, top - 0.2, oz), new THREE.Vector3(dx / dl * (dl - tc.r + 0.1) + ox * 0.3, top - 2.2, dz / dl * (dl - tc.r + 0.1) + oz * 0.3), 0.07, 6), 'bark::8c7a66');
            }
          } else {
            const list = [[0, 0]];
            for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + 0.3; list.push([Math.cos(a) * (c.r - 0.3), Math.sin(a) * (c.r - 0.3)]); }
            piles(parts, list, top - 0.16, bottom, 0.14);
            braces(parts, list.slice(1), top - 0.35, ctx.water(c) - c.y + 0.25);
          }
        }
        break;
      }
      case 'deck': {
        deckParts(parts, c.r, top, 0.16);
        const list = [];
        for (let k = 0; k < 5; k++) { const a = k * TAU / 5; list.push([Math.cos(a) * (c.r - 0.3), Math.sin(a) * (c.r - 0.3)]); }
        const wb = ctx.water(c) - 2 - c.y;
        piles(parts, list, top - 0.16, wb, above > 2 ? 0.16 : 0.13);
        braces(parts, list, top - 0.35, wb + 2.25);
        break;
      }
      case 'shelf': {
        if (onTree) {
          deckParts(parts, c.r, top, 0.14);
          const tc = ctx.treeOf(c.core);
          const dx = tc.x - c.x, dz = tc.z - c.z, dl = Math.hypot(dx, dz) || 1;
          P(rod(new THREE.Vector3(0, top - 0.16, 0), new THREE.Vector3(dx / dl * (dl - tc.r + 0.15), top - 1.5, dz / dl * (dl - tc.r + 0.15)), 0.07, 6), 'bark::8c7a66');
        } else {
          P(boulder(c.r, top, top - 1.2, seed, { rough: 0.08, bulge: -0.3, seg: 22 }), 'rock::9a948a');
        }
        break;
      }
      case 'branch': {
        const r = 0.44;
        const { side, caps } = logGeo(r, c.hz * 2 + 0.6, seed, 'bark', lib);
        P(place(side, 0, top - r, -0.3), 'bark');
        P(place(caps[0], 0, top - r, -0.3), 'rings');
        // a few twigs with leaves at the tip are left to the tree's crown
        break;
      }
      case 'bridge': {
        // planks across, two stringers below (modelled for 1.12 x 1.4 m, top
        // at 0.08), hand ropes at both sides
        parts.push(...modelParts(M.bridge, tileOf, [c.hx / 0.56, 1, c.hz / 0.7], [0, top - 0.08, 0]));
        for (const sx of [-1, 1]) {
          P(rod(new THREE.Vector3(sx * (c.hx + 0.04), top + 0.95, -c.hz - 0.03), new THREE.Vector3(sx * (c.hx + 0.04), top + 0.95, c.hz + 0.03), 0.022, 5), 'rope');
          P(rod(new THREE.Vector3(sx * (c.hx + 0.02), top - 0.05, c.hz), new THREE.Vector3(sx * (c.hx + 0.04), top + 0.95, c.hz), 0.014, 4), 'rope');
          P(rod(new THREE.Vector3(sx * (c.hx + 0.02), top + 0.02, -c.hz), new THREE.Vector3(sx * (c.hx + 0.04), top + 0.5, c.hz), 0.01, 4), 'rope');
        }
        break;
      }
      case 'wheel': {
        // a board of the mill wheel (two planks strapped with iron), held by
        // the rim on its far side, two irons under it
        parts.push(...modelParts(M.wheelboard, tileOf, [c.hx / 0.85, c.hy / 0.1, c.hz / 0.6]));
        P(rod(new THREE.Vector3(0, 0, c.hz - 0.05), new THREE.Vector3(0, 0, 0.86), 0.055, 6), 'iron');
        for (const sx of [-1, 1]) P(rod(new THREE.Vector3(sx * c.hx * 0.7, -c.hy - 0.015, -c.hz * 0.7), new THREE.Vector3(sx * 0.05, -0.03, 0.8), 0.03, 5), 'iron');
        break;
      }
      case 'pier': {
        // planks, a mooring bollard and a post with a lantern (modelled for
        // 2.2 x 8.4 m)
        parts.push(...modelParts(M.pier, tileOf, [c.hx / 1.1, 1, c.hz / 4.2], [0, top, 0]));
        const list = [];
        for (let z = -c.hz + 0.3; z <= c.hz - 0.2; z += 1.4) for (const sx of [-1, 1]) list.push([sx * (c.hx - 0.15), z]);
        piles(parts, list, top - 0.14, bottom, 0.13);
        break;
      }
      default:
        P(boulder(c.shape === 'cyl' ? c.r : Math.min(c.hx, c.hz), top, bottom, seed), 'rock::9a948a');
    }
    return parts;
  };
}
