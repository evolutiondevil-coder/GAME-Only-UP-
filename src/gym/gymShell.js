// THE TITAN'S GYM: everything that is not a platform. The four halls (rubber
// and wooden floors, painted block walls with big windows, dark steel
// ceilings with light strips and the hole the air goes up through), the roof
// with its pool and the sign, the giant machines of each hall, the posters,
// and the city round the gym.
// Each hall is one group (the world shows only the halls near the camera);
// inside a group the pieces are merged by material, so a hall is a few draws.
import * as THREE from 'three';
import { box, cylinder } from '../real/geometry.js';
import { sheet, rectPath, quad } from '../house/houseShell.js';
import { UberBatcher } from './gymBatch.js';
import { mulberry32 } from '../rng.js';
import { GYM } from './gymConfig.js';
import { model, PLATE } from './gymParts.js';
import { posterTex, signTex } from './gymTextures.js';
import { fxTexture } from '../real/fxTextures.js';

const H = GYM.HALF, W = GYM.WALL, Z = GYM.ZONES.map((z) => z.y0), ROOF = Z[4], TOP = ROOF + GYM.PARAPET;
const ceilingOf = (zi) => Z[zi + 1] - GYM.SLAB;
const at = (g, x, y, z) => g.translate(x, y, z);
const WALLS = {
  n: { map: (u, y, d) => [u, y, -H - d], n: [0, 0, 1] },
  s: { map: (u, y, d) => [u, y, H + d], n: [0, 0, -1] },
  e: { map: (u, y, d) => [H + d, y, u], n: [-1, 0, 0] },
  w: { map: (u, y, d) => [-H - d, y, u], n: [1, 0, 0] },
};
const vertOf = (k) => k === 'e' || k === 'w';
// (the halls' plain pieces share one material: see gymBatch.js)
const batcher = (mats) => new UberBatcher((k) => mats.get(k), mats.uber, [44, 16]);

// the floors and walls (metres in a repeat; the colours are the paint's, the rubber's, the wood's)
export const GYM_SETS = {
  'gs:floor0': { fn: 'rubberTile', tile: [40, 40], bump: 3, a: '#26272b', b: '#c8302a', c: '#b8bac0' },
  'gs:floor1': { fn: 'strips', tile: [44, 44], bump: 2, a: '#a06c36', b: '#dcae74' },
  'gs:floor2': { fn: 'rubberTile', tile: [36, 36], bump: 3, a: '#1c1f26', b: '#f2c414', c: '#8a8c94' },
  'gs:floor3': { fn: 'mats', tile: [64, 64], bump: 4, a: '#22408a', b: '#a82c26' },
  'gs:floor4': { fn: 'pavers', tile: [40, 40], bump: 4 },
  'gs:blocks': { fn: 'blocks', tile: [40, 40], bump: 4, a: '#ffffff' },
  'gs:brick': { fn: 'brick', tile: [38, 32], bump: 4 },
  'gs:ceiling': { fn: 'deckSteel', tile: [26, 40], bump: 4, a: '#565a64', b: '#6a4a38' },
  'gs:asphalt': { fn: 'asphalt', tile: [60, 60], bump: 2 },
  'gs:facade0': { fn: 'glassFacade', tile: [96, 58], bump: 3 },
  'gs:facade1': { fn: 'brickFacade', tile: [100, 64], bump: 3 },
  'gs:facade2': { fn: 'panelFacade', tile: [110, 54], bump: 3 },
};
// painted bands at two heights of a hall
const bands = (zi, col, col2) => [[Z[zi] + 34, Z[zi] + 45, col], [Z[zi] + 47, Z[zi] + 48.6, col2], [ceilingOf(zi) - 34, ceilingOf(zi) - 23, col]];
export function makeGymShellMats(mats, renderer) {
  const S = mats.sets, on = (m, key, set, x) => mats.cache.set(key, mats.finish(m, key, null, { set: S[set || key], ...x }));
  const M = (key, set, o = {}, x = {}) => on(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, ...o }), key, set, x);
  // rubber, blocks, brick and asphalt never shine
  const D = (key, set, o = {}, x = {}) => on(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, ...o }), key, set, x);
  for (const k of ['gs:floor1', 'gs:floor3']) M(k);
  for (const k of ['gs:floor0', 'gs:floor2', 'gs:floor4']) D(k);
  D('gs:wall0', 'gs:blocks', { color: 0x565860 }, { band: bands(0, '#c8302a', '#e8e4dc') });
  D('gs:wall1', 'gs:blocks', { color: 0xeceef2 }, { band: bands(1, '#22b4c6', '#12323c') });
  D('gs:wall2', 'gs:brick');
  D('gs:wall3', 'gs:blocks', { color: 0x32343c }, { band: bands(3, '#d8a440', '#e8e4dc') });
  D('gs:ceiling');
  D('gs:outer', 'gs:blocks', { color: 0x7a7e88 }, { band: [[ROOF - 26, ROOF - 14, '#ffd23f']] });
  D('gs:asphalt', null, { side: THREE.FrontSide }, { room: null });
  for (const k of ['gs:facade0', 'gs:facade1', 'gs:facade2']) M(k, null, {}, { room: null });
  mats.cache.set('gs:water', poolWater(renderer));
  mats.cache.set('gs:glass', new THREE.MeshStandardMaterial({ color: 0xbfe0ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }));
  mats.cache.set('gs:mirror', new THREE.MeshStandardMaterial({ color: 0x9aa4ae, metalness: 1, roughness: 0.04 }));
  mats.cache.set('gs:frame', mats.finish(new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: 0.42, metalness: 0.5 }), 'paint'));
  mats.cache.set('gs:sign', new THREE.MeshBasicMaterial({ map: signTex(), side: THREE.DoubleSide, toneMapped: false }));
}
// the pool: tiles under clear water, the web of light on them, small waves
function poolWater(renderer) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0.0 }), uT = { value: 0 }, uW = { value: fxTexture(renderer, 'water') };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uT, uW });
    sh.vertexShader = 'varying vec3 vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    sh.fragmentShader = 'varying vec3 vP; uniform float uT; uniform sampler2D uW; vec2 wS;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `
        wS = texture2D(uW, vP.xz * 0.045 + uT * vec2(0.011, 0.006)).rg + texture2D(uW, vP.zx * 0.071 - uT * vec2(0.009, 0.004)).rg - 1.0;
        vec3 V = normalize(vP - cameraPosition); vec2 q = vP.xz + V.xz / max(0.3, -V.y) * 2.6 + wS * 1.4, g = abs(fract(q / 2.4) - 0.5) * 2.4;
        float gr = smoothstep(1.2, 1.12, max(g.x, g.y)), ca = texture2D(uW, q * 0.031 + uT * 0.006).b * texture2D(uW, q * 0.026 - uT * 0.007 + 0.4).b;
        diffuseColor.rgb = mix(vec3(0.30, 0.62, 0.66), vec3(0.06, 0.40, 0.56), gr * 0.85) * (0.86 + 0.2 * fract(sin(dot(floor(q / 2.4), vec2(12.9, 78.2))) * 43758.5)) + vec3(0.5, 0.7, 0.7) * ca * 0.9;`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(wS.x * 0.22, 0.0, wS.y * 0.22, 0.0)).xyz);');
  };
  m.customProgramCacheKey = () => 'gymPool';
  m.userData.uT = uT;
  return m;
}

// ------------------------------------------------------------------ the halls
export function buildHalls(level, mats, groups) {
  const vents = level.vents || [];
  const bat = groups.map(() => batcher(mats));
  const outside = batcher(mats);
  const winOn = (zi, wall) => level.windows.filter((w) => w.zone === zi && w.wall === wall);
  // the lower part of the window over the start: a sash that slides up for who comes back by parachute (GymWorld.openWay)
  const sash = { bat: batcher(mats), group: new THREE.Group(), up: 0 };
  const holeOf = (w) => rectPath(w.a0, w.a1, w.y0, w.y1);
  const holes = (zi) => vents.filter((v) => v.zone === zi).map((v) => rectPath(v.x - v.half, v.x + v.half, v.z - v.half, v.z + v.half));
  const sq = [[-H, -H], [H, -H], [H, H], [-H, H]];

  for (let zi = 0; zi <= 4; zi++) {
    // the floor (on the roof: the deck), with the hole the air came up through
    bat[zi].add('gs:floor' + zi, sheet(sq, holes(zi), (u, v) => [u, Z[zi], v], [0, 1, 0]));
    if (zi === 4) continue;
    const C = ceilingOf(zi);
    bat[zi].add('gs:ceiling', sheet(sq, holes(zi + 1), (u, v) => [u, C, v], [0, -1, 0]));
    for (const v of vents.filter((q) => q.zone === zi + 1)) {
      // the sides of the hole up, a yellow and black edge round it above
      const x0 = v.x - v.half, x1 = v.x + v.half, z0 = v.z - v.half, z1 = v.z + v.half, y1 = Z[zi + 1];
      bat[zi].add('metal:#5a5e66', quad([x0, C, z0], [x1, C, z0], [x1, y1, z0], [x0, y1, z0]));
      bat[zi].add('metal:#5a5e66', quad([x0, C, z1], [x1, C, z1], [x1, y1, z1], [x0, y1, z1]));
      bat[zi].add('metal:#5a5e66', quad([x0, C, z0], [x0, C, z1], [x0, y1, z1], [x0, y1, z0]));
      bat[zi].add('metal:#5a5e66', quad([x1, C, z0], [x1, C, z1], [x1, y1, z1], [x1, y1, z0]));
      const edge = [[x0 - 0.8, x1 + 0.8, z0 - 0.8, z0], [x0 - 0.8, x1 + 0.8, z1, z1 + 0.8], [x0 - 0.8, x0, z0, z1], [x1, x1 + 0.8, z0, z1]];
      edge.forEach(([a, b, c, d], i) => bat[zi + 1].add(i % 2 ? 'paint:#141518' : 'paint:#f2c414', at(box(b - a, 0.14, d - c, 0.02, [1, 1]), (a + b) / 2, y1 + 0.07, (c + d) / 2)));
    }
    // light strips and two air ducts under the ceiling
    for (const z of [-50, -17, 17, 50]) bat[zi].add('bulb', at(box(120, 0.8, 2.2, 0.2, [1, 1]), 0, C - 1.2, z));
    for (const z of [-68, 68]) {
      bat[zi].add('metal:#b8bcc2', at(new THREE.CylinderGeometry(4, 4, 2 * H, 16, 1, true).rotateZ(Math.PI / 2), 0, C - 8, z));
      for (let x = -70; x <= 70; x += 35) bat[zi].add('metal:#5a5e66', at(new THREE.CylinderGeometry(0.2, 0.2, 4, 4), x, C - 2, z));
    }
  }

  // the inner walls (with their windows) and a rubber skirting
  for (let zi = 0; zi <= 3; zi++) {
    const F = Z[zi], top = ceilingOf(zi);
    for (const [k, w] of Object.entries(WALLS)) {
      const wins = winOn(zi, k);
      bat[zi].add('gs:wall' + zi, sheet([[-H, F], [H, F], [H, top], [-H, top]], wins.map(holeOf), (u, y) => w.map(u, y, 0), w.n));
      const g = box(2 * H, 3, 0.8, 0.2, [1, 1]);
      if (vertOf(k)) g.rotateY(Math.PI / 2);
      const [x, , z] = w.map(0, 0, -0.4);
      bat[zi].add('rubber:#141518', at(g, x, F + 1.5, z));
      for (const win of wins) buildWindow(bat[zi], outside, win, k, zi === 0 && k === 's' ? sash : null);
    }
  }
  // the parapet round the roof (inside face) and its cap
  for (const [k, w] of Object.entries(WALLS)) {
    bat[4].add('gs:outer', sheet([[-H, ROOF], [H, ROOF], [H, TOP], [-H, TOP]], [], (u, y) => w.map(u, y, 0), w.n));
    const g = box(2 * (H + W) + 1, 0.6, W + 1, 0.1, [1, 1]);
    if (vertOf(k)) g.rotateY(Math.PI / 2);
    const [x, , z] = w.map(0, 0, W / 2);
    outside.add('paint:#d8dade', at(g, x, TOP + 0.3, z));
  }
  // the outside of the walls, the line of each floor, the base
  const E = H + W;
  for (const [k, w] of Object.entries(WALLS)) {
    const wins = level.windows.filter((q) => q.wall === k);
    outside.add('gs:outer', sheet([[-E, 0], [E, 0], [E, TOP], [-E, TOP]], wins.map(holeOf), (u, y) => w.map(u, y, W), w.n.map((c) => -c)));
    const [x, , z] = w.map(0, 0, W + 0.5);
    for (let zi = 1; zi <= 4; zi++) {
      const b = box(2 * E + 1.2, 3, 1.0, 0.3, [1, 1]);
      if (vertOf(k)) b.rotateY(Math.PI / 2);
      outside.add('paint:#24262b', at(b, x, Z[zi] - 2, z));
    }
    const b = box(2 * E + 2, 10, 1.4, 0.3, [1, 1]);
    if (vertOf(k)) b.rotateY(Math.PI / 2);
    outside.add('paint:#24262b', at(b, x, 5, z));
  }
  // the entrance (south): a glass door with a canopy
  outside.add('gs:frame', at(box(60, 2, 14, 0.3, [1, 1]), 0, 60, E + 7));
  outside.add('gs:glass', at(new THREE.PlaneGeometry(40, 54), 0, 27, E + 0.4));
  outside.add('gs:frame', at(box(42, 2, 1, 0.2, [1, 1]), 0, 54, E + 0.5));
  for (const x of [-20, 0, 20]) outside.add('gs:frame', at(box(1.5, 54, 1, 0.2, [1, 1]), x, 27, E + 0.5));

  // the pool on the roof (south-west corner)
  const px0 = -74, px1 = -30, pz0 = 14, pz1 = 70;
  bat[4].add('gs:water', at(new THREE.PlaneGeometry(px1 - px0, pz1 - pz0).rotateX(-Math.PI / 2), (px0 + px1) / 2, ROOF + 0.06, (pz0 + pz1) / 2));
  for (const [a, b, c, d] of [[px0 - 1.5, px1 + 1.5, pz0 - 1.5, pz0], [px0 - 1.5, px1 + 1.5, pz1, pz1 + 1.5], [px0 - 1.5, px0, pz0, pz1], [px1, px1 + 1.5, pz0, pz1]]) {
    bat[4].add('paint:#f2f0ea', at(box(b - a, 0.5, d - c, 0.1, [1, 1]), (a + b) / 2, ROOF + 0.25, (c + d) / 2));
  }
  for (const z of [30, 54]) {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(px1 + 1.5 - Math.sin(t * Math.PI) * 1.4, ROOF + 0.2 + Math.sin(t * Math.PI * 0.5) * 3, z)); }
    bat[4].add('metal:#d8dadf', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.12, 6));
  }
  return { bat, outside, sash };
}

// a window: the sides of the hole, the glass, a black steel grid (sash: the
// three panes in the middle of its two lowest rows are one that slides up)
function buildWindow(bat, outside, win, k, sash = null) {
  const w = WALLS[k], vert = vertOf(k);
  const { a0, a1, y0, y1 } = win;
  const P = (u, y, d) => w.map(u, y, d);
  bat.add('gs:frame', quad(P(a0, y0, 0), P(a1, y0, 0), P(a1, y0, W), P(a0, y0, W)));
  bat.add('gs:frame', quad(P(a0, y1, 0), P(a1, y1, 0), P(a1, y1, W), P(a0, y1, W)));
  bat.add('gs:frame', quad(P(a0, y0, 0), P(a0, y1, 0), P(a0, y1, W), P(a0, y0, W)));
  bat.add('gs:frame', quad(P(a1, y0, 0), P(a1, y1, 0), P(a1, y1, W), P(a1, y0, W)));
  const L = a1 - a0, Hh = y1 - y0;
  const nu = Math.max(1, Math.round(L / 12)), nv = Math.max(1, Math.round(Hh / 14)), pw = L / nu, ph = Hh / nv;
  const S = sash && nu >= 5 && nv >= 3 ? { u0: a0 + pw, u1: a0 + 4 * pw, y1: y0 + 2 * ph } : null;
  bat.add('gs:glass', sheet(S ? [[a0, y0], [S.u0, y0], [S.u0, S.y1], [S.u1, S.y1], [S.u1, y0], [a1, y0], [a1, y1], [a0, y1]] : [[a0, y0], [a1, y0], [a1, y1], [a0, y1]], [], (u, y) => P(u, y, W / 2), w.n));
  const bar = (u, y, du, dy, to = bat, dep = 0.8) => {
    const g = box(du, dy, dep, 0.1, [1, 1]);
    if (vert) g.rotateY(Math.PI / 2);
    to.add('gs:frame', at(g, ...P(u, y, W / 2)));
  };
  const cross = (y) => S && y > y0 && y < S.y1 - 0.1;
  for (let i = 1; i < nu; i++) { const u = a0 + pw * i, lo = S && u > S.u0 + 0.1 && u < S.u1 - 0.1 ? S.y1 : y0; bar(u, (lo + y1) / 2, 0.8, y1 - lo); }
  for (let i = 1; i < nv; i++) { const y = y0 + ph * i; if (cross(y)) { bar((a0 + S.u0) / 2, y, S.u0 - a0, 0.8); bar((S.u1 + a1) / 2, y, a1 - S.u1, 0.8); } else bar((a0 + a1) / 2, y, L, 0.8); }
  if (!S) return;
  // (the sash itself: its own frame, inside the bars round it)
  const u0 = S.u0 + 0.5, u1 = S.u1 - 0.5, b0 = y0 + 0.1, b1 = S.y1 - 0.5, um = (u0 + u1) / 2, bm = (b0 + b1) / 2, T = sash.bat;
  T.add('gs:glass', sheet([[u0, b0], [u1, b0], [u1, b1], [u0, b1]], [], (u, y) => P(u, y, W / 2), w.n));
  for (const y of [b0 + 0.6, b1 - 0.6]) bar(um, y, u1 - u0, 1.2, T, 0.9);
  bar(um, y0 + ph, u1 - u0, 0.8, T);
  for (const u of [u0 + 0.6, u1 - 0.6]) bar(u, bm, 1.2, b1 - b0, T, 0.9);
  for (const u of [S.u0 + pw, S.u0 + 2 * pw]) bar(u, bm, 0.8, b1 - b0, T);
  T.build(sash.group);
  sash.up = 2 * ph;
}

// ------------------------------------------------------------------ the giant machines
export function buildFurniture(level, mats, bat) {
  for (const it of level.furniture || []) {
    if (it.part === 'none') continue;
    const b = bat[it.zone];
    const add = (parts) => { for (const p of parts) b.add(p.mat, p.geo); };
    const { x, y, z, hx, hy, hz, r } = it;
    const y0 = y - hy, y1 = y + hy;
    switch (it.part) {
      // ------------------------------------------------------------ 1. the free weights
      case 'rack': {
        // two sloped shelves of dumbbells, the mirror over them on the wall
        b.add('metal:#30333a', at(box(hx * 2, 3, hz * 2, 0.2, [1, 1]), x, y0 + 1.5, z));
        for (const sx of [-1, 1]) b.add('metal:#30333a', at(box(3, hy * 2, hz * 2, 0.2, [1, 1]), x + sx * (hx - 1.5), y, z));
        for (const [sy, sz] of [[0.42, 0.25], [0.9, -0.25]]) {
          const yy = y0 + hy * 2 * sy;
          b.add('metal:#30333a', at(box(hx * 2, 1.4, hz, 0.1, [1, 1]).rotateX(0.18), x, yy - 1, z + sz * hz));
          const n = Math.floor((hx * 2 - 6) / 8);
          for (let i = 0; i < n; i++) {
            const dx = x - hx + 3 + 4 + i * 8, s = 2.6 + 0.12 * i;
            add(model('dumbbell', [s, s, 6.5], [dx, yy + s, z + sz * hz]));
          }
        }
        b.add('gs:mirror', at(new THREE.PlaneGeometry(hx * 2, 70), x, y1 + 40, -H + 0.3));
        b.add('gs:frame', at(box(hx * 2 + 2, 2, 1, 0.2, [1, 1]), x, y1 + 5, -H + 0.5));
        b.add('gs:frame', at(box(hx * 2 + 2, 2, 1, 0.2, [1, 1]), x, y1 + 75, -H + 0.5));
        break;
      }
      case 'powerRack': {
        for (const [px, pz] of [[60, -34], [78, -34], [60, 34], [78, 34]]) b.add('paint:#1c1d22', at(box(4, hy * 2, 4, 0.3, [1, 1]), px, y, pz));
        for (const pz of [-34, 34]) b.add('paint:#1c1d22', at(box(22, 4, 4, 0.3, [1, 1]), 69, y1 - 2, pz));
        for (const px of [60, 78]) b.add('paint:#1c1d22', at(box(4, 4, 72, 0.3, [1, 1]), px, y1 - 2, 0));
        // the J-hooks: out of the front uprights' inner faces, a lip at the end
        for (const pz of [-34, 34]) {
          b.add('paint:#c8302a', at(box(5, 2.4, 3, 0.3, [1, 1]), 64.5, y0 + 97.6, pz));
          b.add('paint:#c8302a', at(box(1, 3.2, 3, 0.2, [1, 1]), 67.9, y0 + 98.4, pz));
        }
        // the barbell racked on them (clear of the uprights), a big plate at each end
        b.add('metal:#c9ccd2', at(new THREE.CylinderGeometry(1.2, 1.2, 104, 16).rotateX(Math.PI / 2), 66, y0 + 100, 0));
        for (const s of [-1, 1]) add(model('plate', [10, 1.6, 10], [66, y0 + 100, s * 44], { tint: PLATE[0], tilt: Math.PI / 2 }));
        break;
      }
      case 'bigBench': add(model('bench', [hz, hy, hx], [x, y, z], { yaw: Math.PI / 2 })); break;
      case 'bigKettle': add(model('kettlebell', [hy, hy, hy], [x, y, z], { yaw: x * 0.1 })); break;   // (round: the ball fills the collider)
      case 'plateTree': {
        b.add('metal:#30333a', at(new THREE.CylinderGeometry(2, 2, hy * 2, 12), x, y, z));
        b.add('metal:#30333a', at(cylinder(r, 2, 0.3, [1, 1], 24), x, y0 + 1, z));
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2, pr = 9.5 - i * 0.8, py = y0 + 22 + (i % 2) * 30, d = 4.6;
          const ca = Math.cos(a), sa = Math.sin(a);
          b.add('metal:#30333a', at(new THREE.CylinderGeometry(0.9, 0.9, 7, 10).rotateZ(Math.PI / 2).rotateY(-a), x + ca * 4.5, py, z + sa * 4.5));
          add(model('plate', [pr, 1.5, pr], [x + ca * d, py, z + sa * d], { tint: PLATE[i], tilt: Math.PI / 2, yaw: -a + Math.PI / 2 }));
        }
        break;
      }
      case 'leanPlate': {
        for (const [px, pz, pr, c] of [[-H + 3.4, 34, 26, 1], [-H + 10, 48, 22, 2]]) add(model('plate', [pr, 3, pr], [px, y0 + pr, pz], { tint: PLATE[c], tilt: Math.PI / 2, yaw: Math.PI / 2 }));
        break;
      }
      case 'bigBarbell': {
        b.add('metal:#c9ccd2', at(new THREE.CylinderGeometry(1.4, 1.4, hx * 2 + 10, 16).rotateZ(Math.PI / 2), x, y0 + hy, z));
        for (const s of [-1, 1]) add(model('plate', [hy, hz * 0.5, hy], [x + s * (hx - hz * 0.5), y0 + hy, z], { tint: PLATE[0], tilt: Math.PI / 2, yaw: Math.PI / 2 }));
        for (const s of [-1, 1]) add(model('plate', [hy * 0.75, hz * 0.35, hy * 0.75], [x + s * (hx - hz * 1.25), y0 + hy, z], { tint: PLATE[1], tilt: Math.PI / 2, yaw: Math.PI / 2 }));
        break;
      }
      // ------------------------------------------------------------ 2. the cardio hall
      case 'bigTread': {
        add(model('tread', [hx * 0.97, 5, hz * 0.7], [x, y0 + 5, z + hz * 0.2]));
        for (const s of [-1, 1]) b.add('metal:#5a5f68', at(box(1.6, 40, 2, 0.3, [1, 1]).rotateX(-0.2), x + s * (hx - 1), y0 + 24, z - hz + 8.5));
        b.add('plastic:#2a2c30', at(box(hx * 2, 8, 6, 0.6, [1, 1]).rotateX(-0.5), x, y0 + 44, z - hz + 6));
        b.add('screen', at(new THREE.PlaneGeometry(hx * 1.2, 5).rotateX(-0.5 - Math.PI / 2 + Math.PI / 2), x, y0 + 46.5, z - hz + 7.6));
        break;
      }
      case 'bigBike': add(model('bike', [hz * 1.4, hy, hx * 0.8], [x, y, z], { yaw: Math.PI / 2 })); break;
      case 'bigRower': {
        b.add('metal:#b8bcc2', at(box(4, 3, hz * 2, 0.3, [1, 1]), x, y0 + 4, z));
        for (const s of [-1, 1]) b.add('plastic:#1c1d22', at(box(hx * 1.2, 4, 3, 0.3, [1, 1]), x, y0 + 2, z + s * (hz - (s < 0 ? 6 : 2))));
        add(model('rowseat', [6, 2.5, 5], [x, y0 + 8, z + 10]));
        b.add('plastic:#2a2c30', at(cylinder(9, 6, 0.5, [1, 1], 24).rotateZ(Math.PI / 2), x, y0 + 10, z - hz + 9));
        break;
      }
      case 'cooler': {
        b.add('plastic:#e8eaee', at(box(r * 1.6, hy * 2 * 0.62, r * 1.6, 1, [1, 1]), x, y0 + hy * 0.62, z));
        b.add('glass', at(new THREE.CylinderGeometry(r * 0.75, r * 0.75, hy * 0.7, 20), x, y0 + hy * 1.24 + hy * 0.35, z));
        b.add('plastic:#2a6ad8', at(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 2, 12), x, y1 - 1, z));
        b.add('plastic:#2a2c30', at(box(4, 3, 2, 0.3, [1, 1]), x, y0 + hy * 0.9, z - r * 0.8));
        break;
      }
      case 'towels': {
        for (let i = 0; i < 3; i++) add(model('towel', [hx / 3 - 0.5, hy, hz], [x - hx + (hx / 3) * (2 * i + 1), y, z], { tint: ['#f2f2ee', '#2a6ad8', '#c8302a'][i] }));
        break;
      }
      case 'bigBall': {
        b.add('plastic:#2a6ad8', at(new THREE.SphereGeometry(r, 32, 20), x, y0 + r, z));
        b.add('plastic:#f2f2ee', at(new THREE.TorusGeometry(r * 0.999, 0.25, 4, 48).rotateX(Math.PI / 2), x, y0 + r, z));
        break;
      }
      // ------------------------------------------------------------ 3. the CrossFit box
      case 'rig': {
        for (let px = -70; px <= 70; px += 35) b.add('paint:#1c1d22', at(box(4, hy * 2, 4, 0.3, [1, 1]), px, y, -71));
        b.add('paint:#1c1d22', at(box(144, 4, 4, 0.3, [1, 1]), 0, y1 - 2, -71));
        for (let px = -52.5; px <= 52.5; px += 35) {
          b.add('metal:#c9ccd2', at(new THREE.CylinderGeometry(0.9, 0.9, 20, 10).rotateX(Math.PI / 2), px, y1 - 10, -64));
          for (const s of [-1, 1]) b.add('paint:#1c1d22', at(box(2, 12, 2, 0.2, [1, 1]), px + s * 15, y1 - 6, -64));
        }
        b.add('paint:#1c1d22', at(box(144, 3, 2, 0.2, [1, 1]), 0, y1 - 1.5, -64));
        // rings hanging from the rig
        for (const px of [-35, 0, 35]) for (const s of [-1, 1]) {
          b.add('fabric:#f2c414', at(new THREE.CylinderGeometry(0.3, 0.3, 30, 4), px + s * 4, y1 - 17, -60));
          b.add('plastic:#141518', at(new THREE.TorusGeometry(2.4, 0.5, 6, 20), px + s * 4, y1 - 34, -60));
        }
        break;
      }
      case 'bigPlyo': add(model('plyo', [hx * 0.98, hy, hz * 0.98], [x, y, z])); break;
      case 'kbRack': {
        b.add('metal:#30333a', at(box(hx * 2, 2, hz * 2, 0.3, [1, 1]), x, y1 - 1, z));
        for (const s of [-1, 1]) b.add('metal:#30333a', at(box(hx * 2, hy * 2, 2, 0.3, [1, 1]), x, y, z + s * (hz - 1)));
        for (let i = 0; i < 5; i++) {
          const kz = z - hz + 5 + i * ((hz * 2 - 10) / 4), s = 3 + i * 0.4;
          add(model('kettlebell', [s, s, s], [x, y1 + s, kz], { yaw: i }));
        }
        break;
      }
      case 'leanTire': add(model('tire', [hz * 1.4, 7, hz * 1.4], [x + 6, y0 + hz * 1.4 * 1.03, z], { tilt: Math.PI / 2, yaw: Math.PI / 2 })); break;
      case 'wallBall': {
        b.add('rubber:#26272c', at(new THREE.SphereGeometry(r, 24, 16), x, y0 + r, z));
        b.add('rubber:#c8302a', at(new THREE.TorusGeometry(r - 0.3, 0.35, 4, 32), x, y0 + r, z));
        break;
      }
      case 'climbRope': {
        b.add('fabric:#c8a66a', at(new THREE.CylinderGeometry(r * 0.7, r * 0.7, hy * 2, 8), x, y, z));
        b.add('fabric:#c8a66a', at(new THREE.SphereGeometry(r * 1.4, 10, 8), x, y0, z));
        b.add('metal:#30333a', at(box(5, 2, 5, 0.3, [1, 1]), x, y1 - 1, z));
        break;
      }
      case 'bigTire': add(model('tire', [r, hy, r], [x, y, z])); break;
      // ------------------------------------------------------------ 4. the fight hall
      case 'ring': {
        b.add('fabric:#2a4a9a', at(box(hx * 2, hy * 2, hz * 2, 0.3, [1, 1]), x, y, z));
        b.add('fabric:#e8e8ec', at(box(hx * 2 - 2, 0.2, hz * 2 - 2, 0.05, [1, 1]), x, y1 + 0.1, z));
        const P = hx - 1.5;
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add('paint:#e8e8ec', at(new THREE.CylinderGeometry(0.7, 0.7, 14, 10), x + sx * P, y1 + 7, z + sz * P));
        ['#c8302a', '#f2f2ee', '#2a5ad4'].forEach((col, i) => {
          const yy = y1 + 4 + i * 3.5;
          for (const [a, len, rx, rz] of [[0, 2 * P, 0, -P], [0, 2 * P, 0, P], [Math.PI / 2, 2 * P, -P, 0], [Math.PI / 2, 2 * P, P, 0]]) {
            b.add('fabric:' + col, at(new THREE.CylinderGeometry(0.22, 0.22, len, 6).rotateZ(Math.PI / 2).rotateY(a), x + rx, yy, z + rz));
          }
        });
        break;
      }
      case 'bigBag': {
        add(model('heavybag', [r, hy, r], [x, y, z]));
        b.add('metal:#8a9098', at(new THREE.CylinderGeometry(0.5, 0.5, ceilingOf(it.zone) - y1, 6), x, (y1 + ceilingOf(it.zone)) / 2, z));
        break;
      }
      case 'bleach': {
        b.add('paint:#3a3d44', at(box(hx * 2, hy * 2, hz * 2, 0.3, [1, 1]), x, y, z));
        b.add('plastic:#c8302a', at(box(hx * 2 - 4, 1.2, 5, 0.3, [1, 1]), x, y1 + 0.6, z - hz + 3));
        break;
      }
      case 'lockers': {
        b.add('paint:#5a6a7a', at(box(hx * 2, hy * 2, hz * 2, 0.4, [1, 1]), x, y, z));
        const n = Math.round(hz * 2 / 8);
        for (let i = 1; i < n; i++) b.add('paint:#2a3038', at(box(0.6, hy * 2 - 4, 0.6, 0.1, [1, 1]), x - hx - 0.1, y, z - hz + (hz * 2 * i) / n));
        for (let i = 0; i < n; i++) b.add('metal:#c9ccd2', at(box(0.6, 6, 1.2, 0.1, [1, 1]), x - hx - 0.2, y + 6, z - hz + (hz * 2 * (i + 0.8)) / n));
        b.add('paint:#2a3038', at(box(0.6, 0.6, hz * 2, 0.1, [1, 1]), x - hx - 0.1, y, z));
        break;
      }
      case 'speedBag': {
        b.add('woodLight', at(box(hx * 2, hy * 2, hz * 2, 0.4, [1, 1]), x, y, z));
        for (const s of [-1, 1]) b.add('metal:#30333a', at(box(2, 1.5, 2, 0.2, [1, 1]), x - hx + 1, y0 + 4, z + s * (hz - 6)));
        b.add('leather:#c8302a', at(new THREE.SphereGeometry(4, 16, 12).scale(1, 1.4, 1), x + 2, y0 - 6, z));
        break;
      }
      // ------------------------------------------------------------ 5. the roof
      case 'ac': {
        b.add('metal:#c9ccd2', at(box(hx * 2, hy * 2, hz * 2, 0.4, [1, 1]), x, y, z));
        for (const s of [-0.5, 0.5]) {
          b.add('grille', at(new THREE.CircleGeometry(hz * 0.7, 24).rotateX(-Math.PI / 2), x + s * hx, y1 + 0.05, z));
          b.add('metal:#30333a', at(new THREE.CylinderGeometry(hz * 0.72, hz * 0.72, 0.6, 24, 1, true), x + s * hx, y1 - 0.2, z));
        }
        break;
      }
      case 'tank': {
        b.add('metal:#d8dadf', at(cylinder(r, hy * 2, 1, [1, 1], 28), x, y, z));
        for (let i = 1; i < 4; i++) b.add('metal:#8a9098', at(new THREE.TorusGeometry(r + 0.05, 0.25, 4, 28).rotateX(Math.PI / 2), x, y0 + i * hy / 2, z));
        break;
      }
      case 'sign': {
        for (const s of [-1, 1]) b.add('metal:#30333a', at(box(1.5, hy * 2, 1.5, 0.2, [1, 1]), x + s * (hx - 8), y, z));
        b.add('gs:frame', at(box(hx * 2, hy * 2 - 4, 1.4, 0.3, [1, 1]), x, y + 2, z));
        const g = new THREE.PlaneGeometry(hx * 2 - 2, hy * 2 - 6);
        b.add('gs:sign', at(g.clone(), x, y + 2, z + 0.75));
        b.add('gs:sign', at(g.rotateY(Math.PI), x, y + 2, z - 0.75));
        break;
      }
      default: break;
    }
  }
}

// ------------------------------------------------------------------ the posters
export function buildPosters(level, bat, groups) {
  for (const p of level.pictures) {
    const w = WALLS[p.wall], vert = vertOf(p.wall);
    const fr = box(p.w + 2, p.h + 2, 0.8, 0.2, [1, 1]);
    if (vert) fr.rotateY(Math.PI / 2);
    bat[p.zone].add('gs:frame', at(fr, ...w.map(p.u, p.y, -0.4)));
    const res = 192;
    const tex = posterTex(p.kind, Math.round(res * Math.min(1, p.w / p.h)), Math.round(res * Math.min(1, p.h / p.w)));
    const glow = p.kind === 'screen';
    const mat = glow ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), mat);
    const [x, y, z] = w.map(p.u, p.y, -0.85);
    m.position.set(x, y, z);
    m.lookAt(x + w.n[0], y, z + w.n[2]);
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    groups[p.zone].add(m);
  }
}

// ------------------------------------------------------------------ the city
export function buildCity(scene, mats) {
  const g = new THREE.Group();
  const bat = batcher(mats);
  const E = H + W;
  const R = 1600;
  bat.add('gs:asphalt', sheet([[-R, -R], [R, -R], [R, R], [-R, R]], [rectPath(-E - 30, E + 30, -E - 30, E + 30)], (u, v) => [u, -0.02, v], [0, 1, 0]));
  // the pavement round the gym, kerbs and road lines
  bat.add('paint:#9a9aa0', sheet([[-E - 30, -E - 30], [E + 30, -E - 30], [E + 30, E + 30], [-E - 30, E + 30]], [rectPath(-E, E, -E, E)], (u, v) => [u, 0.4, v], [0, 1, 0]));
  for (const s of [-1, 1]) {
    bat.add('paint:#f2f0ea', at(box(2 * R, 0.1, 2, 0, [1, 1]), 0, 0.03, s * (E + 110)));
    bat.add('paint:#f2f0ea', at(box(2, 0.1, 2 * R, 0, [1, 1]), s * (E + 110), 0.03, 0));
  }
  // giant buildings round the block (a giant's city: the gym is a small one)
  const rnd = mulberry32(0x6a1);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rnd() * 0.2, d = 420 + rnd() * 420;
    const w2 = 90 + rnd() * 80, h2 = 500 + rnd() * 900;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    bat.add('gs:facade' + (i % 3), at(box(w2 * 2, h2, w2 * 2, 0, [1, 1]).rotateY(a), x, h2 / 2, z));
    bat.add('paint:#3a3d44', at(box(w2 * 1.7, 20, w2 * 1.7, 0, [1, 1]).rotateY(a), x, h2 + 10, z));
  }
  bat.build(g, { receive: true });
  scene.add(g);
  return g;
}
