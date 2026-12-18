// The realistic look of "The city": the same streets, roofs and towers as the
// neon city, by day. Afternoon light over the old quarter, the golden hour on
// the skyway and in the club district, sunset on the roof of the Zenith tower.
// Facades, roofs and the street are physically based (the realistic world's
// textures); the platforms are what a near-future city would hang in the air:
// hover pads, flying cabs, cargo drones, billboards on masts, launch pads,
// grav beams and a dance floor of LED tiles that plays to the beat.
import * as THREE from 'three';
import { RealWorld, prepareKeys, glowTexture } from '../real/RealWorld.js';
import { buildPlatforms, DrawCull, PAINT, rod, setShown } from '../real/platforms.js';
import { annulus, box, cylinder, merge, place } from '../real/geometry.js';
import { Forest, foliageMaterial } from '../real/vegetation.js';
import { radialDisc } from '../disc.js';
import { mulberry32 } from '../rng.js';
import { rng } from '../world.js';
import { cityLayout } from './layout.js';
import { cityZoneAt } from './cityLevel.js';
import { CPLAN, CS } from './course.js';

const TAU = Math.PI * 2;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// the sky along the route (s): afternoon at the start, sunset at the tower
const CITY_KEYS = prepareKeys([
  { y: -20, elev: 47, azim: 200, turb: 2.0, ray: 1.6, mie: 0.004, mieG: 0.8, sun: '#fff0dc', sunI: 2.55, env: 0.66, fog: '#b3c5d8', fogD: 0.0021, exp: 0.52, cov: 0.3 },
  { y: CS(230), elev: 37, azim: 212, turb: 2.2, ray: 1.6, mie: 0.0045, mieG: 0.8, sun: '#ffeeda', sunI: 2.5, env: 0.65, fog: '#b6c3d0', fogD: 0.002, exp: 0.52, cov: 0.32 },
  { y: CS(430), elev: 26, azim: 225, turb: 2.9, ray: 1.7, mie: 0.005, mieG: 0.83, sun: '#ffdcb4', sunI: 2.45, env: 0.62, fog: '#c6c4c2', fogD: 0.0019, exp: 0.52, cov: 0.28 },
  { y: CS(640), elev: 15, azim: 236, turb: 4.0, ray: 2.0, mie: 0.006, mieG: 0.86, sun: '#ffc48a', sunI: 2.4, env: 0.6, fog: '#d6bca6', fogD: 0.0016, exp: 0.54, cov: 0.22 },
  { y: CPLAN.ZENITH + 8, elev: 8, azim: 246, turb: 5.2, ray: 2.5, mie: 0.0075, mieG: 0.88, sun: '#ffa866', sunI: 2.3, env: 0.58, fog: '#d8a68e', fogD: 0.0013, exp: 0.58, cov: 0.18 },
  { y: CPLAN.TOWER_S + 38, elev: 4.5, azim: 250, turb: 6.0, ray: 2.7, mie: 0.008, mieG: 0.9, sun: '#ff9452', sunI: 2.2, env: 0.56, fog: '#cf9c88', fogD: 0.0012, exp: 0.6, cov: 0.16 },
]);

// the facades of each district (key: texture, then an optional colour the
// albedo is multiplied by)
const DISTRICT = [
  ['brickFacade', 'brickFacade::c9b29a', 'brickFacade::a8b0b8', 'panelFacade::d8cfc2'],      // the old quarter
  ['glassFacade', 'panelFacade', 'brickFacade', 'glassFacade::c8d8e8'],                      // the avenue
  ['glassFacade', 'panelFacade::c0c8d0', 'glassFacade::b8c8d8', 'panelFacade'],              // the skyway
  ['panelFacade::8a8494', 'glassFacade::a8a0b8', 'brickFacade::8a7a70', 'panelFacade'],      // the club district
  ['glassFacade', 'glassFacade::d8e0ea', 'panelFacade::d0d4d8', 'glassFacade::b0c4d8'],      // round the Zenith tower
];
// the trim along the edge of everything you stand on, per zone
const TRIM = ['hazard', 'painted:' + PAINT.yellow, 'painted:' + PAINT.orange, 'gold', 'painted:b8321c'];
const CAR_PAINT = ['b8321c', 'e8e4dc', '1d4c82', '2a2d31', 'd29a00', '2c6838', '8a8f96', 'c4561a'];

// ------------------------------------------------------------------ painted signs
function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
function texOf(cv) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// billboards: made-up brands, big shapes, a line of text
const ADS = [
  { bg: ['#0e3a66', '#2a86c8'], fg: '#ffffff', ac: '#ffd23f', title: 'AERO CAB', sub: '◆ 24/7 ◆', mark: 'wing' },
  { bg: ['#f4efe4', '#e8dcc4'], fg: '#3b2414', ac: '#c4561a', title: 'PIXEL CAFÉ', sub: 'espresso · bar', mark: 'cup' },
  { bg: ['#1d1d22', '#3a2a4a'], fg: '#ffd27a', ac: '#ff5a3c', title: 'ZENITH 128', sub: 'sky deck', mark: 'tower' },
  { bg: ['#d9372a', '#f06a3a'], fg: '#ffffff', ac: '#ffe08a', title: 'VOLTA', sub: 'e-bikes', mark: 'bolt' },
  { bg: ['#1f5a3a', '#3f8a52'], fg: '#f4f1e6', ac: '#c8e26a', title: 'LUNA PARK', sub: 'open air', mark: 'moon' },
  { bg: ['#2b2f6b', '#5a3a8a'], fg: '#ffffff', ac: '#6ad6ff', title: 'FM 101.7', sub: 'city radio', mark: 'wave' },
];
function adTexture(ad) {
  const cv = canvas(512, 256), g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 512, 256);
  grd.addColorStop(0, ad.bg[0]); grd.addColorStop(1, ad.bg[1]);
  g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
  // the mark on the left
  g.save(); g.translate(108, 128); g.fillStyle = ad.ac; g.strokeStyle = ad.ac; g.lineWidth = 12; g.lineCap = 'round';
  switch (ad.mark) {
    case 'wing': g.beginPath(); g.moveTo(-70, 30); g.quadraticCurveTo(0, -60, 70, -30); g.quadraticCurveTo(10, -10, -70, 30); g.fill(); break;
    case 'cup': g.fillRect(-45, -30, 70, 70); g.beginPath(); g.arc(38, 5, 22, -1.2, 1.2); g.stroke(); g.fillRect(-60, 46, 100, 10); break;
    case 'tower': g.fillRect(-14, -80, 28, 160); g.fillRect(-26, -40, 52, 120); g.fillRect(-3, -100, 6, 22); break;
    case 'bolt': g.beginPath(); g.moveTo(14, -80); g.lineTo(-40, 10); g.lineTo(-2, 10); g.lineTo(-16, 80); g.lineTo(44, -14); g.lineTo(4, -14); g.closePath(); g.fill(); break;
    case 'moon': g.beginPath(); g.arc(0, 0, 62, 0, TAU); g.fill(); g.fillStyle = ad.bg[0]; g.beginPath(); g.arc(26, -16, 54, 0, TAU); g.fill(); break;
    default: for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-50, 0, 24 + i * 22, -0.8, 0.8); g.stroke(); }
  }
  g.restore();
  g.fillStyle = ad.fg; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = 'bold 64px Arial, sans-serif';
  g.fillText(ad.title, 205, 108, 290);
  g.font = '32px Arial, sans-serif'; g.globalAlpha = 0.85;
  g.fillText(ad.sub, 208, 172, 280);
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 246);
  return texOf(cv);
}
// vertical blade signs on the facades
const BLADES = [['HOTEL', '#f4efe4', '#b8321c'], ['BAR', '#1d1d22', '#ffd27a'], ['CAFÉ', '#2c6838', '#ffffff'], ['KINO', '#1d4c82', '#ffffff'], ['CLUB', '#3a2a4a', '#ff7ad0'], ['24/7', '#d29a00', '#1d1d22']];
function bladeTexture([text, bg, fg]) {
  const cv = canvas(128, 512), g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 128, 512);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = text.length, step = 460 / n;
  g.font = `bold ${Math.min(96, step * 0.9)}px Arial, sans-serif`;
  for (let i = 0; i < n; i++) g.fillText(text[i], 64, 26 + step * (i + 0.5));
  g.strokeStyle = fg; g.globalAlpha = 0.6; g.lineWidth = 6; g.strokeRect(8, 8, 112, 496);
  return texOf(cv);
}
function adMaterial(tex) {
  // a printed, back-lit face: a little light of its own, so the shade of the canyon does not kill it
  return new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.32, roughness: 0.55, metalness: 0 });
}

// the grav beam: a soft column of light with streaks rising in it
const LIFT_VS = /* glsl */`
varying float vV, vA;
varying vec3 vN, vW;
void main() {
  vV = uv.y; vA = atan(position.x, position.z);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const LIFT_FS = /* glsl */`
uniform float uTime, uH;
uniform vec3 uColor;
varying float vV, vA;
varying vec3 vN, vW;
void main() {
  vec3 V = normalize(cameraPosition - vW);
  float edge = 1.0 - abs(dot(normalize(vN), V));
  float y = vV * uH;
  float s = 0.5 + 0.5 * sin(y * 1.3 - uTime * 4.5 + vA * 3.0);
  float streak = s * s * s * s * s * s;
  float a = (0.05 + 0.2 * edge * edge + 0.16 * streak) * smoothstep(0.0, 0.06, vV) * (1.0 - smoothstep(0.8, 1.0, vV));
  gl_FragColor = vec4(uColor * a, a);
}`;

export class RealCityWorld extends RealWorld {
  skyKeys() { return CITY_KEYS; }
  textureNames() {
    return ['concrete', 'wood', 'painted', 'corrugated', 'diamond', 'brick', 'stone', 'marble', 'asphalt', 'pavers', 'rubber', 'hazard', 'glassFacade', 'brickFacade', 'panelFacade', 'grass'];
  }
  cloudAt() { return 0; }
  progressOf(focus, camera) {
    const p = focus || camera.position;
    const C = this.level.course, T = this.level.features.tower;
    const pr = C.project(p.x, p.z, this.phint === undefined ? -1 : this.phint);
    this.phint = pr.i;
    // on the tower the sun goes on setting as you climb
    if (Math.hypot(p.x - T.x, p.z - T.z) < 40) return Math.max(pr.s, CPLAN.TOWER_S - 40 + Math.max(0, p.y - 60) * 0.6);
    return pr.s;
  }
  // flags stand on the side of the platform away from the middle of the street
  // (on the tower: out from its face)
  flagOut(c) {
    const T = this.level.features.tower;
    if (c.onTower) {
      const dx = c.x - T.x, dz = c.z - T.z, l = Math.hypot(dx, dz) || 1;
      return { x: dx / l, z: dz / l };
    }
    const C = this.level.course;
    const pr = C.project(c.x, c.z);
    const f = C.frame(pr.s), sg = pr.d >= 0 ? 1 : -1;
    return { x: -f.tz * sg, z: f.tx * sg };
  }
  routeTop(s) { const C = this.level.course; return C.Vd(Math.max(C.S0, Math.min(C.sMax, s))) + 4.5; }
  zoneOf(x, z) { return cityZoneAt(this.level.course.project(x, z).s); }

  // the platforms' draw distance (m): seen across the roofs, further than on the other maps
  drawDist() { return { low: 300, medium: 380, high: 480 }[this.quality] || 380; }

  build() {
    const { scene, level, lib } = this;
    this.hs = 0;
    this.beatT = 0;
    this.T = level.features.tower;
    this.registerMaterials();
    const lay = cityLayout(level, rng(9173));
    this.center = lay.center;
    this.statics = new Map();
    this.farList = [];
    this.forest = new Forest(mulberry32(4243));
    this.buildGround();
    this.buildStreet();
    this.buildBuildings(lay);
    this.buildSigns(lay);
    this.buildHills();
    this.buildZenith();
    this.buildPlaza();
    const { dyn, statics } = buildPlatforms(scene, level, lib, {
      parts: (c) => this.parts(c),
      extras: null,
      skip: (c) => !!c.beat,
      band: (c) => (c.onTower ? 't' + Math.floor(c.y / 24) : 's' + Math.floor(level.course.project(c.x, c.z).s / 140)),
    });
    this.dyn = dyn;
    // round the long route the roofs ahead and behind are far more than a
    // phone needs to draw: the platforms and the street's small things have a
    // draw distance (the buildings stay to the horizon)
    this.cull = new DrawCull(dyn, statics);
    this.buildBeatTiles();
    this.buildBeams();
    this.buildArcs();
    this.buildGondolaCables();
    this.flushStatics();
    const fol = foliageMaterial();
    this.foliage = fol;
    // (the street trees too go where the fog hides them)
    for (const m of this.forest.build(scene, fol.material)) this.farOf(m);
    this.buildTraffic();
    this.buildCheckpoints();
    this.buildGoal();
    this.buildParticles();
    this.buildBirds();
  }

  // merged, static geometry by material
  // (and by square of 320 m: round the long route a batch that spans the
  // whole city is in view from everywhere, and is drawn from everywhere)
  // (small: street lamps, rooftop units, sign frames, which have a draw distance)
  add(mat, geo, shadow = false, small = false) {
    const p = geo.attributes.position;
    const cell = Math.floor(p.getX(0) / 320) + ',' + Math.floor(p.getZ(0) / 320);
    const k = mat + (shadow ? '|s' : '') + (small ? '|c' : '') + '@' + cell;
    if (!this.statics.has(k)) this.statics.set(k, { mat, shadow, small, geos: [] });
    this.statics.get(k).geos.push(geo);
  }
  flushStatics() {
    for (const { mat, shadow, small, geos } of this.statics.values()) {
      // in pieces of a few thousand: one huge buffer is slow to build and never culled
      for (let i = 0; i < geos.length; i += 400) {
        const m = new THREE.Mesh(merge(geos.slice(i, i + 400)), this.lib.get(mat));
        m.receiveShadow = true;
        m.castShadow = shadow;
        this.scene.add(m);
        if (this.cull && small) {
          const g = m.geometry;
          g.computeBoundingSphere();
          const b = g.boundingSphere;
          this.cull.items.push({ o: m, x: b.center.x, y: b.center.y, z: b.center.z, r: b.radius, d: null, k: 1.5 });
        } else this.farOf(m);
      }
    }
    this.statics.clear();
  }

  registerMaterials() {
    const lib = this.lib;
    const reg = (key, m) => { lib.cache.set(key, m); lib.cache.set(key + '#rim', m); };
    reg('lampW', new THREE.MeshBasicMaterial({ color: 0xfff4dc }));
    reg('lampR', new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
    reg('lampC', new THREE.MeshBasicMaterial({ color: 0x7fe8ff }));
    reg('lampO', new THREE.MeshBasicMaterial({ color: 0xffa040 }));
    reg('glassDark', new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.08, metalness: 0.9 }));
    reg('chrome', new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.25, metalness: 1 }));
    reg('rotor', new THREE.MeshBasicMaterial({ color: 0x2a2d31, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
    reg('liftCore', new THREE.MeshBasicMaterial({ color: 0x8ff5ff }));
    this.adMats = ADS.map((ad, i) => { const m = adMaterial(adTexture(ad)); reg('ad' + i, m); return m; });
    this.bladeMats = BLADES.map((b, i) => { const m = adMaterial(bladeTexture(b)); reg('blade' + i, m); return m; });
  }

  // ------------------------------------------------------------------ the ground and the street
  buildGround() {
    const asphalt = this.lib.get('asphalt');
    asphalt.polygonOffset = true; asphalt.polygonOffsetFactor = 2; asphalt.polygonOffsetUnits = 6;
    const gm = new THREE.Mesh(radialDisc(1700, 56, 96, 6), asphalt);
    gm.position.set(this.center.x, -0.04, this.center.z);
    gm.receiveShadow = true;
    this.scene.add(gm);
  }

  // the street under the route: asphalt with painted lanes, kerbs, pavements,
  // street lamps and trees
  buildStreet() {
    const C = this.level.course, sets = this.sets, lib = this.lib;
    const s0 = -70, s1 = C.sMax + 40, ds = 2;
    const n = Math.ceil((s1 - s0) / ds) + 1;
    const road = (s) => Math.max(6, Math.min(18, C.lerp(C.cw, s) - 1.0));
    const walk = (s) => C.lerp(C.cw, s) + 3.4;
    // the road: one ribbon, the lanes are painted in its shader
    const pos = [], uv = [], sd = [], idx = [];
    for (let i = 0; i < n; i++) {
      const s = s0 + i * ds, W = road(s);
      for (const d of [W, -W]) {
        const p = C.toWorld(s, d);
        pos.push(p.x, 0.02, p.z); uv.push(d / 6, s / 6); sd.push(d, s, W);
      }
      if (i) { const a = (i - 1) * 2, b = i * 2; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('aSD', new THREE.Float32BufferAttribute(sd, 3));
    g.setIndex(idx);
    const set = sets.asphalt;
    const mat = new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.ormMap, metalnessMap: set.ormMap, roughness: 1, metalness: 1, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec3 aSD;\nvarying vec3 vSD;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSD = aSD;');
      sh.fragmentShader = 'varying vec3 vSD;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        {
          float d = vSD.x, s = vSD.y, W = vSD.z, ad = abs(d);
          float fw = max(fwidth(d), 0.002);
          // a double yellow line in the middle, dashed white lanes every 3.5 m, white edge lines
          float yel = 1.0 - smoothstep(0.06 - fw, 0.06 + fw, abs(ad - 0.16));
          float ln = ad / 3.5, lf = abs(fract(ln + 0.5) - 0.5) * 3.5;
          float dash = step(0.5, fract(s / 6.0)) * step(1.0, ad) * step(ad, W - 1.2);
          float wht = (1.0 - smoothstep(0.06 - fw, 0.06 + fw, lf)) * dash;
          wht = max(wht, 1.0 - smoothstep(0.08 - fw, 0.08 + fw, abs(ad - (W - 0.5))));
          // fades away where it would only shimmer
          float far = 1.0 - smoothstep(0.08, 0.3, fw);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.66, 0.16), yel * 0.85 * far);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88), wht * 0.8 * far);
        }`);
    };
    mat.customProgramCacheKey = () => 'city-road';
    mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -2;
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.scene.add(m);

    // pavements and kerbs on both sides (strips, so nothing lies on anything else)
    for (const sg of [1, -1]) {
      const pv = [], kb = [];
      for (let i = 0; i + 1 < n; i++) {
        const sa = s0 + i * ds, sb = sa + ds;
        const quad = (list, d0a, d1a, d0b, d1b, y0, y1) => {
          const a0 = C.toWorld(sa, sg * d0a), a1 = C.toWorld(sa, sg * d1a), b0 = C.toWorld(sb, sg * d0b), b1 = C.toWorld(sb, sg * d1b);
          list.push([a0.x, y0, a0.z, a1.x, y1, a1.z, b0.x, y0, b0.z, b1.x, y1, b1.z]);
        };
        quad(pv, road(sa), walk(sa), road(sb), walk(sb), 0.15, 0.15);
        quad(kb, road(sa), road(sa), road(sb), road(sb), 0.0, 0.15);
      }
      this.add('pavers', ribbonGeo(pv, sg, false, lib.tile('pavers')));
      this.add('concrete', ribbonGeo(kb, sg, true, lib.tile('concrete')));
    }
    // street lamps every 26 m, trees in between (where no building of the route stands)
    const roofs = this.level.colliders.filter((c) => c.tall && c.shape === 'box' && c.type !== 'tower');
    const free = (x, z, m) => roofs.every((c) => {
      const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), dx = x - c.x, dz = z - c.z;
      const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
      return Math.abs(lx) > c.hx + m || Math.abs(lz) > c.hz + m;
    });
    const steel = 'painted:' + PAINT.dark;
    let k = 0;
    for (let s = 4; s < CPLAN.ZENITH - 10; s += 13, k++) {
      for (const sg of [1, -1]) {
        const d = road(s) + 0.7;
        const p = C.toWorld(s, sg * d), f = C.frame(s);
        if (!free(p.x, p.z, 1.2)) continue;
        if ((k + (sg > 0 ? 0 : 1)) % 2 === 0) {
          const nx = -f.tz * sg, nz = f.tx * sg;
          this.add(steel, place(cylinder(0.09, 7.5, 0.01, [1, 1], 8), p.x, 3.75 + 0.15, p.z), false, true);
          this.add(steel, rod(V3(p.x, 7.6, p.z), V3(p.x - nx * 1.6, 7.9, p.z - nz * 1.6), 0.06, 6), false, true);
          this.add(steel, place(box(0.7, 0.16, 0.32, 0.03, [1, 1]), p.x - nx * 1.9, 7.84, p.z - nz * 1.9, Math.atan2(nx, nz)), false, true);
          this.add('lampW', place(box(0.5, 0.03, 0.22, 0, [1, 1]), p.x - nx * 1.9, 7.75, p.z - nz * 1.9, Math.atan2(nx, nz)), false, true);
        } else {
          const q = C.toWorld(s, sg * (d + 1.0));
          if (s < CPLAN.SKYWAY + 40 || s > CPLAN.BEAT + 60) this.forest.add('street', q.x, 0.15, q.z, 0.85 + ((k * 37) % 10) / 30, 'st' + Math.floor(s / 160));
        }
      }
    }
  }

  // ------------------------------------------------------------------ buildings
  buildBuildings(lay) {
    const lib = this.lib;
    const r = mulberry32(911);
    const facade = (zi) => { const L = DISTRICT[zi]; return L[Math.floor(r() * L.length)]; };
    const towers = lay.towers;
    for (const t of towers) {
      if (t.walk) continue;            // the roofs of the route are drawn with the platforms
      const near = !t.far;
      const zi = near ? this.zoneOf(t.x, t.z) : 0;
      let mat = t.far ? (r() < 0.6 ? 'glassFacade::9aa8b8' : 'panelFacade::a8aab0') : facade(zi);
      if (t.style === 3) mat = 'panelFacade::8a8494';
      const tile = lib.tile(mat);
      const y0 = t.base || 0;
      // whole floors, so the top of the texture meets the roof
      const floors = Math.max(2, Math.round(t.h / tile[1]));
      const h = floors * tile[1];
      const geo = place(box(t.d, h, t.w, 0, tile, t.d / 2 / tile[0], h / 2 / tile[1] + 0.001 + (y0 / tile[1])), t.x, y0 + h / 2, t.z, t.yaw || 0);
      // the canyon casts shadows onto the roofs; the rest of the city does not need to
      this.add(mat, geo, near && Math.hypot(t.x - this.center.x, t.z - this.center.z) < 700 && !t.far && this.inCanyon(t));
      if (t.far) continue;
      // a roof slab with a cornice, rooftop units on some
      this.add('concrete', place(box(t.d + 0.5, 0.5, t.w + 0.5, 0, lib.tile('concrete')), t.x, y0 + h + 0.25, t.z, t.yaw || 0));
      if (this.inCanyon(t) && r() < 0.55) {
        const cs = Math.cos(t.yaw || 0), sn = Math.sin(t.yaw || 0);
        const lx = (r() - 0.5) * t.d * 0.5, lz = (r() - 0.5) * t.w * 0.5;
        const ux = t.x + cs * lx + sn * lz, uz = t.z - sn * lx + cs * lz;
        if (r() < 0.5) this.add('painted:' + PAINT.grey, place(box(2.4 + r() * 2, 1.5, 1.8 + r() * 1.5, 0.05, [2, 2]), ux, y0 + h + 1.25, uz, t.yaw || 0), false, true);
        else this.add('corrugated:8a8f96', place(cylinder(1.1, 2.4, 0.05, lib.tile('corrugated'), 14), ux, y0 + h + 1.7, uz), false, true);
      }
      // a pavement under the buildings of the blocks
      if (!this.inCanyon(t) && !y0) this.add('concrete', place(box(t.d + 3, 0.16, t.w + 3, 0, lib.tile('concrete')), t.x, 0.0, t.z, t.yaw || 0));
    }
    // aviation lights on the tallest
    this.avSpots = [];
    for (const t of towers) if (!t.far && !t.walk && (t.base || 0) + t.h > 95) this.avSpots.push([t.x, (t.base || 0) + t.h + 1.2, t.z]);
  }
  inCanyon(t) {
    const C = this.level.course;
    const pr = C.project(t.x, t.z);
    return pr.s > C.S0 && pr.s < C.S1 && Math.abs(pr.d) < C.lerp(C.cw, pr.s) + 60;
  }

  // billboards and blade signs on the facades (the same places as the neon ones)
  buildSigns(lay) {
    const byMat = new Map();
    const put = (key, geo) => { if (!byMat.has(key)) byMat.set(key, []); byMat.get(key).push(geo); };
    const dark = 'painted:' + PAINT.dark;
    lay.boards.forEach((b, i) => {
      const k = i % ADS.length;
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
      put('ad' + k, place(new THREE.PlaneGeometry(b.w, b.h), b.x + fx * 0.06, b.y, b.z + fz * 0.06, b.yaw));
      this.add(dark, place(box(b.w + 0.3, b.h + 0.3, 0.3, 0.03, [1, 1]), b.x - fx * 0.12, b.y, b.z - fz * 0.12, b.yaw), false, true);
    });
    lay.blades.forEach((b, i) => {
      const k = (i * 7 + 3) % BLADES.length;
      // two faces back to back, along the street
      const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
      put('blade' + k, place(new THREE.PlaneGeometry(b.w, b.h), b.x + fx * 0.13, b.y, b.z + fz * 0.13, b.yaw));
      put('blade' + k, place(new THREE.PlaneGeometry(b.w, b.h), b.x - fx * 0.13, b.y, b.z - fz * 0.13, b.yaw + Math.PI));
      this.add(dark, place(box(b.w + 0.2, b.h + 0.2, 0.24, 0.03, [1, 1]), b.x, b.y, b.z, b.yaw), false, true);
    });
    for (const [key, geos] of byMat) {
      const m = new THREE.Mesh(merge(geos), this.lib.get(key));
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  // low hills round the city
  buildHills() {
    const seg = 200, rings = 7, cx = this.center.x, cz = this.center.z;
    const pos = [], col = [], idx = [];
    const green = new THREE.Color('#4a5a3c'), far = new THREE.Color('#6a7270');
    const n = (a, s) => Math.sin(a * 3 + s) * 0.5 + Math.sin(a * 7 + s * 2) * 0.3 + Math.sin(a * 17 + s * 3) * 0.15;
    for (let j = 0; j <= rings; j++) {
      const t = j / rings, R = 1250 + t * 380;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU;
        const prof = Math.sin(t * Math.PI);
        const hgt = (Math.max(0, n(a, 1.3) * 0.6 + 0.6) * 110 + 30) * prof - 10;
        pos.push(cx + Math.cos(a) * R, hgt, cz + Math.sin(a) * R);
        const c = green.clone().lerp(far, t);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b = a + seg + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    m.frustumCulled = false;
    this.scene.add(m);
  }

  // ------------------------------------------------------------------ the Zenith tower
  buildZenith() {
    const T = this.T, lib = this.lib, A = T.a, H = T.top;
    const parts = new Map();
    const add = (mat, geo) => { if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(geo); };
    const glass = 'zglass', tile = lib.tile('glassFacade');
    add(glass, box(A * 2, H - 0.6, A * 2, 0, tile, A / tile[0], (H - 0.6) / 2 / tile[1]).translate(0, (H - 0.6) / 2, 0));
    // the roof slab, corner columns and a steel band every 16 m
    add('concrete', box(A * 2 + 0.3, 0.6, A * 2 + 0.3, 0.02, lib.tile('concrete')).translate(0, H - 0.3, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      add('concrete', box(1.3, H - 0.6, 1.3, 0.04, lib.tile('concrete')).translate(sx * (A - 0.45), (H - 0.6) / 2, sz * (A - 0.45)));
    }
    for (let y = 16; y < H - 4; y += 16) add('painted:' + PAINT.grey, box(A * 2 + 0.24, 0.5, A * 2 + 0.24, 0.03, [2, 2]).translate(0, y, 0));
    // a lobby of dark glass and a canopy over the door
    add('glassDark', box(A * 2 + 0.1, 5.4, A * 2 + 0.1, 0.02, [2, 2]).translate(0, 2.7, 0));
    add('painted:' + PAINT.dark, box(8, 0.35, 3.2, 0.05, [2, 2]).translate(0, 5.6, A + 1.6));
    // the antenna by a corner
    const k = A - 3;
    add('painted:' + PAINT.grey, cylinder(0.18, 26, 0.02, [1, 1], 10).translate(k, H + 13, k));
    for (const a of [0, TAU / 3, 2 * TAU / 3]) add('painted:' + PAINT.grey, rod(V3(k + Math.cos(a) * 2.2, H + 0.1, k + Math.sin(a) * 2.2), V3(k, H + 11, k), 0.05));
    // its glass: at sunset the offices light up, more of them the closer you are
    const set = this.sets.glassFacade;
    const zm = new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.ormMap, metalnessMap: set.ormMap, roughness: 1, metalness: 1, color: 0xc8d8e8 });
    this.zLit = { value: 0.2 };
    zm.onBeforeCompile = (sh) => {
      sh.uniforms.uLit = this.zLit;
      sh.fragmentShader = 'uniform float uLit;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a = 1.0;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          // three panes a texture repeat, one floor high; the spandrel stays dark
          float fx = fract(vMapUv.x * 3.0), fy = fract(vMapUv.y);
          vec2 cell = vec2(floor(vMapUv.x * 3.0), floor(vMapUv.y));
          float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
          float pane = step(0.3, fy) * step(0.04, fx) * step(fx, 0.96);
          totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * pane * step(h, uLit) * (0.35 + 0.65 * fract(h * 13.7));
        }`);
    };
    zm.customProgramCacheKey = () => 'zenith-glass';
    for (const [mat, geos] of parts) {
      const g = merge(geos);
      place(g, T.x, 0, T.z, T.yaw);
      const m = new THREE.Mesh(g, mat === 'zglass' ? zm : lib.get(mat));
      m.castShadow = true; m.receiveShadow = true;
      this.scene.add(m);
    }
    // the name near the top, lit
    const cv = canvas(1024, 256), g = cv.getContext('2d');
    g.font = 'bold 170px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; g.fillText('ZENITH', 512, 134);
    const lm = new THREE.MeshBasicMaterial({ map: texOf(cv), transparent: true, depthWrite: false, color: 0xfff2d8 });
    for (let i = 0; i < 4; i++) {
      const a = T.yaw + i * Math.PI / 2;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.75), lm);
      pl.position.set(T.x + Math.sin(a) * (A + 0.1), H - 7.5, T.z + Math.cos(a) * (A + 0.1));
      pl.rotation.y = a;
      this.scene.add(pl);
    }
    // aviation lights: the antenna, the corners, the tall towers round
    const cs = Math.cos(T.yaw), sn = Math.sin(T.yaw);
    const W = (lx, y, lz) => [T.x + cs * lx + sn * lz, y, T.z - sn * lx + cs * lz];
    const spots = [W(k, H + 26.4, k), ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => W(a * (A + 0.2), H + 0.5, b * (A + 0.2)))];
    this.avMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff2a1a, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    for (const p of spots) {
      const s = new THREE.Sprite(this.avMat);
      s.position.set(...p);
      s.scale.setScalar(p[1] > H ? 1.6 : 2.2);
      this.scene.add(s);
    }
    // the lights on the tall towers round: hundreds of them, so one set of
    // points (a single draw) instead of a sprite each
    this.avPtsMat = new THREE.PointsMaterial({ map: this.avMat.map, color: 0xff2a1a, size: 2.2, sizeAttenuation: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    if (this.avSpots.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.avSpots.flat(), 3));
      this.scene.add(new THREE.Points(g, this.avPtsMat));
    }
  }

  // the plaza round the tower: paving, a ring of trees, benches
  buildPlaza() {
    const T = this.T, lib = this.lib, R = CPLAN.PLAZA_R + 8;
    const ring = annulus(T.a + 1.2, R, 0.12, lib.tile('pavers'), 96);
    this.add('pavers', place(ring, T.x, 0, T.z));
    this.add('concrete', place(new THREE.TorusGeometry(R, 0.12, 4, 96).rotateX(Math.PI / 2).scale(1, 0.6, 1), T.x, 0.1, T.z));
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU, rr = R - 3.5;
      const x = T.x + Math.cos(a) * rr, z = T.z + Math.sin(a) * rr;
      this.forest.add(i % 3 ? 'street' : 'poplar', x, 0.12, z, 0.9 + (i % 4) * 0.08, 'plaza');
      if (i % 2) {
        const b = a + Math.PI / 26, br = rr - 2.2;
        this.add('wood', place(box(1.8, 0.1, 0.5, 0.02, lib.tile('wood')), T.x + Math.cos(b) * br, 0.55, T.z + Math.sin(b) * br, -b));
        this.add('painted:' + PAINT.dark, place(box(1.6, 0.45, 0.4, 0.02, [1, 1]), T.x + Math.cos(b) * br, 0.32, T.z + Math.sin(b) * br, -b));
      }
    }
  }

  // ------------------------------------------------------------------ platforms
  parts(c) {
    const lib = this.lib;
    const parts = [];
    const H = c.hy * 2, top = c.hy, z = c.zone, type = c.type || 'pad';
    const ou = (c.id * 0.37) % 1, ov = (c.id * 0.61) % 1;
    const B = (key, w, h, d, bevel, x = 0, y = 0, zz = 0, yaw = 0, tile) =>
      parts.push({ geo: place(box(w, h, d, bevel, tile || lib.tile(key), ou, ov), x, y, zz, yaw), mat: key });
    const Cy = (key, r, h, bevel, x = 0, y = 0, zz = 0, seg = 32) =>
      parts.push({ geo: place(cylinder(r, h, bevel, lib.tile(key), seg, ou, ov), x, y, zz), mat: key });
    const G = (key, geo) => parts.push({ geo, mat: key });
    const trim = TRIM[z];
    const trimBox = (w2, d2, y0 = top) => {
      const t = 0.1, h = 0.075, y = y0 - h / 2 + 0.028;
      B(trim, w2, h, t, 0.012, 0, y, d2 / 2 - t / 2);
      B(trim, w2, h, t, 0.012, 0, y, -d2 / 2 + t / 2);
      B(trim, t, h, d2 - 2 * t, 0.012, w2 / 2 - t / 2, y, 0);
      B(trim, t, h, d2 - 2 * t, 0.012, -w2 / 2 + t / 2, y, 0);
    };
    const trimRing = (rr, y0 = top) => G(trim, new THREE.TorusGeometry(rr - 0.05, 0.05, 6, Math.max(24, Math.round(rr * 22))).rotateX(Math.PI / 2).scale(1, 0.7, 1).translate(0, y0 - 0.01, 0));
    // three small hover thrusters under a floating platform
    const thrusters = (rr, y) => {
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 + 0.5, x = Math.cos(a) * rr, zz = Math.sin(a) * rr;
        Cy('painted:' + PAINT.dark, 0.16, 0.3, 0.03, x, y - 0.15, zz, 12);
        G('lampC', new THREE.CircleGeometry(0.11, 12).rotateX(Math.PI / 2).translate(x, y - 0.305, zz));
      }
    };
    // a pylon from under the platform down to the street
    const pylon = (rr, mat = 'concrete') => {
      const h = c.y - c.hy - 0.05;
      if (h > 1) Cy(mat, rr, h, 0.04, 0, -c.hy - h / 2 - 0.05, 0, 16);
    };
    const w = c.hx * 2, d = c.hz * 2, r = c.r;
    switch (type) {
      case 'roof': {
        // a building of the route: facades from the street, a roof slab to land on
        const fac = DISTRICT[z][c.id % DISTRICT[z].length];
        const tile = lib.tile(fac);
        const fh = H - 0.4;
        parts.push({ geo: place(box(w, fh, d, 0, tile, w / 2 / tile[0], fh / 2 / tile[1]), 0, -top + fh / 2, 0), mat: fac });
        B('concrete', w + 0.16, 0.4, d + 0.16, 0.02, 0, top - 0.2, 0);
        trimBox(w + 0.16, d + 0.16);
        break;
      }
      case 'vent':
        B('painted:' + PAINT.grey, w, H, d, 0.04);
        for (let k = -2; k <= 2; k++) B('painted:' + PAINT.dark, 0.04, H * 0.5, d * 0.8, 0.005, c.hx + 0.01, -H * 0.05 + k * 0.001, 0, 0);
        for (let k = 0; k < 4; k++) B('painted:' + PAINT.dark, w * 0.9, 0.04, 0.03, 0.005, 0, -top + H * (0.25 + k * 0.15), c.hz + 0.01);
        trimBox(w, d);
        break;
      case 'tank':
        Cy('wood', r, H - 0.12, 0.02, 0, -0.06, 0, 28);
        for (const y of [-top + H * 0.25, -top + H * 0.6]) G('painted:' + PAINT.dark, new THREE.TorusGeometry(r + 0.01, 0.035, 5, 28).rotateX(Math.PI / 2).translate(0, y, 0));
        Cy('painted:' + PAINT.dark, r + 0.03, 0.12, 0.03, 0, top - 0.06, 0, 28);
        trimRing(r + 0.03);
        break;
      case 'hut':
        B('brick', w, H - 0.14, d, 0.03, 0, -0.07);
        B('painted:' + PAINT.dark, 0.9, Math.min(2.0, H - 0.3), 0.06, 0.01, 0, -top + Math.min(2.0, H - 0.3) / 2, -c.hz - 0.02);
        B('concrete', w + 0.12, 0.14, d + 0.12, 0.02, 0, top - 0.07);
        trimBox(w + 0.12, d + 0.12);
        break;
      case 'chimney':
        Cy('brick', r * 0.92, H - 0.3, 0.02, 0, -0.15, 0, 20);
        Cy('concrete', r, 0.3, 0.04, 0, top - 0.15, 0, 20);
        trimRing(r);
        break;
      case 'mast':
        Cy('painted:' + PAINT.grey, r * 0.35, H - 0.2, 0.01, 0, -0.1, 0, 10);
        for (let y = -top + 4; y < top - 2; y += 6) Cy('painted:' + PAINT.red, r * 0.42, 0.5, 0.02, 0, y, 0, 10);
        Cy('diamond', r, 0.2, 0.02, 0, top - 0.1, 0, 20);
        trimRing(r);
        break;
      case 'pad': {
        const look = [['wood', PAINT.dark], ['diamond', PAINT.blue], ['concrete', PAINT.grey], ['rubber', '1d1f22'], ['marble', PAINT.white]][z];
        if (c.onTower || z === 4) {
          B('concrete', w || r * 2, H, d || r * 2, 0.03);
        }
        if (c.shape === 'cyl') {
          Cy(look[0], r, 0.1, 0.02, 0, top - 0.05);
          Cy('painted:' + look[1], r - 0.04, H - 0.1, 0.03, 0, -0.05);
          trimRing(r);
          thrusters(r * 0.55, -top);
        } else { B(look[0], w, 0.1, d, 0.02, 0, top - 0.05); B('painted:' + look[1], w - 0.06, H - 0.1, d - 0.06, 0.03, 0, -0.05); trimBox(w, d); }
        break;
      }
      case 'checkpoint':
        if (c.shape === 'cyl') {
          // a helipad
          Cy('concrete', r, H, 0.05);
          G('painted:' + PAINT.white, new THREE.TorusGeometry(r * 0.72, 0.06, 4, 48).rotateX(Math.PI / 2).scale(1, 0.4, 1).translate(0, top + 0.004, 0));
          for (const sx of [-1, 1]) B('painted:' + PAINT.white, 0.16, 0.03, 1.2, 0.005, sx * 0.42, top + 0.004);
          B('painted:' + PAINT.white, 0.7, 0.03, 0.16, 0.005, 0, top + 0.004);
          trimRing(r);
          thrusters(r * 0.6, -top);
          if (c.y - c.hy > 6 && !c.onTower) pylon(0.5);
        } else { B('concrete', w, H, d, 0.04); trimBox(w, d); this.bracket(parts, c); }
        break;
      case 'board': case 'sign': {
        // the walkway on top of a billboard on a mast (a printed face each side)
        const fw = d - 0.1, ph = fw / 2;
        B('diamond', w, H, d, 0.02);
        trimBox(w, d);
        const key = 'ad' + ((c.id * 5 + (type === 'sign' ? 3 : 0)) % ADS.length);
        const py = -top - 0.05 - ph / 2;
        G(key, new THREE.PlaneGeometry(fw, ph).rotateY(Math.PI / 2).translate(0.13, py, 0));
        G(key, new THREE.PlaneGeometry(fw, ph).rotateY(-Math.PI / 2).translate(-0.13, py, 0));
        B('painted:' + PAINT.dark, 0.24, ph + 0.16, d, 0.03, 0, py);
        // the mast down to the street
        const h = c.y - c.hy - ph - 0.1;
        if (h > 1) Cy('painted:' + PAINT.grey, type === 'board' ? 0.22 : 0.14, h, 0.02, 0, py - ph / 2 - h / 2, 0, 12);
        break;
      }
      case 'deck':
        // a piece of the skyway on its pylon
        B('asphalt', w, 0.12, d, 0.01, 0, top - 0.06);
        B('concrete', w + 0.04, H - 0.12, d + 0.04, 0.04, 0, -0.06);
        B('painted:' + PAINT.white, 0.12, 0.02, d * 0.6, 0.004, 0, top + 0.004);
        trimBox(w, d);
        pylon(0.5);
        break;
      case 'lift':
        // the grav beam emitter: a steel ring round a glowing core
        Cy('painted:' + PAINT.dark, r, H, 0.04);
        Cy('liftCore', r * 0.72, 0.04, 0.005, 0, top + 0.002);
        G('chrome', new THREE.TorusGeometry(r * 0.78, 0.06, 6, 40).rotateX(Math.PI / 2).translate(0, top, 0));
        trimRing(r);
        if (c.pylon) pylon(0.45, 'painted:' + PAINT.grey);
        else this.bracket(parts, c);
        break;
      case 'boost': {
        // a launch pad: dark steel, orange chevrons the way it throws you
        B('painted:2a2d31', w, H, d, 0.04);
        for (let k = 0; k < 3; k++) {
          const zz = -0.55 + k * 0.5;
          for (const sx of [-1, 1]) B('painted:' + PAINT.orange, 0.14, 0.02, 0.62, 0.004, sx * 0.24, top + 0.004, zz, -sx * 0.9);
        }
        trimBox(w, d);
        thrusters(0.6, -top);
        break;
      }
      case 'speaker':
        // a big loudspeaker lying face up: you bounce on its cone
        Cy('painted:1c1d20', r, H - 0.06, 0.04, 0, -0.03, 0, 32);
        Cy('rubber', r * 0.8, 0.06, 0.01, 0, top - 0.03, 0, 32);
        Cy('chrome', r * 0.22, 0.08, 0.02, 0, top - 0.02, 0, 16);
        G('chrome', new THREE.TorusGeometry(r * 0.86, 0.05, 6, 36).rotateX(Math.PI / 2).translate(0, top - 0.01, 0));
        thrusters(r * 0.55, -top);
        break;
      case 'ledge':
        B('concrete', w, H, d, 0.03);
        trimBox(w, d);
        this.bracket(parts, c);
        break;
      case 'gondola': {
        // a window cleaners' cradle
        B('painted:' + PAINT.white, w, H, d, 0.03);
        trimBox(w, d);
        const y = 'painted:' + PAINT.grey;
        for (const sx of [-1, 0, 1]) Cy(y, 0.03, 1.0, 0.005, sx * (c.hx - 0.06), top + 0.5, c.hz - 0.06, 8);
        B(y, w - 0.06, 0.05, 0.05, 0.01, 0, top + 1.0, c.hz - 0.06);
        B(y, w - 0.06, 0.04, 0.04, 0.01, 0, top + 0.5, c.hz - 0.06);
        for (const sx of [-1, 1]) Cy(y, 0.05, 1.2, 0.01, sx * (c.hx - 0.06), top + 0.6, -c.hz + 0.08, 8);
        break;
      }
      case 'car': {
        // a flying cab: a rounded body you stand on, dark windows, lights, thrusters
        const paint = 'painted:' + CAR_PAINT[c.id % CAR_PAINT.length];
        B(paint, w, H, d, 0.16);
        for (const sx of [-1, 1]) B('glassDark', 0.04, H * 0.42, d * 0.56, 0.01, sx * (c.hx + 0.005), H * 0.08, -d * 0.04);
        B('glassDark', w * 0.8, H * 0.42, 0.04, 0.01, 0, H * 0.08, c.hz + 0.005);
        for (const sx of [-1, 1]) {
          B('lampW', 0.32, 0.1, 0.04, 0.01, sx * (c.hx - 0.3), -H * 0.18, c.hz + 0.01);
          B('lampR', 0.32, 0.1, 0.04, 0.01, sx * (c.hx - 0.3), -H * 0.18, -c.hz - 0.01);
        }
        for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
          Cy('painted:' + PAINT.dark, 0.24, 0.22, 0.04, sx * (c.hx - 0.3), -top - 0.08, sz * (c.hz - 0.55), 14);
          G('lampC', new THREE.CircleGeometry(0.17, 14).rotateX(Math.PI / 2).translate(sx * (c.hx - 0.3), -top - 0.195, sz * (c.hz - 0.55)));
        }
        trimBox(w - 0.1, d - 0.1, top + 0.0);
        break;
      }
      case 'drone': {
        // a cargo drone: a landing deck on a body, four arms and rotors
        Cy('diamond', r, 0.08, 0.01, 0, top - 0.04, 0, 28);
        Cy('painted:' + PAINT.yellow, r * 0.95, H - 0.08, 0.02, 0, -0.04, 0, 28);
        Cy('painted:' + PAINT.dark, r * 0.5, 0.35, 0.05, 0, -top - 0.17, 0, 16);
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2 + Math.PI / 4, ex = Math.cos(a) * (r + 0.55), ez = Math.sin(a) * (r + 0.55);
          parts.push({ geo: rod(V3(Math.cos(a) * r * 0.6, -top - 0.05, Math.sin(a) * r * 0.6), V3(ex, -top + 0.02, ez), 0.05, 6), mat: 'painted:' + PAINT.dark });
          Cy('painted:' + PAINT.dark, 0.07, 0.16, 0.01, ex, -top + 0.06, ez, 8);
          G('rotor', new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2).translate(ex, -top + 0.15, ez));
        }
        G('lampR', new THREE.SphereGeometry(0.05, 8, 6).translate(r * 0.7, -top - 0.12, 0));
        G('lampC', new THREE.SphereGeometry(0.05, 8, 6).translate(-r * 0.7, -top - 0.12, 0));
        trimRing(r);
        break;
      }
      default:
        if (c.shape === 'cyl') { Cy('concrete', r, H, 0.04); trimRing(r); } else { B('concrete', w, H, d, 0.04); trimBox(w, d); }
    }
    return parts;
  }

  // a steel bracket under a ledge on the tower, back to the facade
  bracket(parts, c) {
    if (!c.onTower) return;
    const dep = c.corner ? c.hx : c.hz;
    for (const sx of [-0.6, 0.6]) {
      const x = c.corner ? 0 : sx * Math.min(c.hx - 0.2, 0.9);
      parts.push({ geo: rod(V3(x, -c.hy, c.corner ? 0 : -dep + 0.05), V3(x, -c.hy - 1.1, c.corner ? 0 : -dep - 0.05), 0.05, 6), mat: 'painted:' + PAINT.dark });
      if (c.corner) break;
    }
  }

  // the LED tiles of the club district: lit glass on a steel frame, flashing to
  // the beat; when one is off it drops away into the floor
  buildBeatTiles() {
    const tiles = this.level.colliders.filter((c) => c.beat);
    this.beat = tiles;
    if (!tiles.length) return;
    const frame = new THREE.InstancedMesh(box(1, 1, 1, 0.04, [1, 1]), this.lib.get('painted:2a2d31', true), tiles.length);
    const led = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), tiles.length);
    for (const m of [frame, led]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; this.scene.add(m); }
    frame.castShadow = true; frame.receiveShadow = true;
    tiles.forEach((c, i) => led.setColorAt(i, new THREE.Color(c.color)));
    this.beatFrame = frame; this.beatLed = led;
    this.beatK = new Float32Array(tiles.length).fill(1);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
  }
  updateBeatTiles(dt) {
    if (!this.beat || !this.beat.length) return;
    const beats = this.beatT / (60 / this.level.features.bpm);
    const flash = Math.exp(-(beats - Math.floor(beats)) * 4.5);
    const up = new THREE.Vector3(0, 1, 0);
    this.beat.forEach((c, i) => {
      const want = c.solid ? 1 : 0;
      this.beatK[i] += (want - this.beatK[i]) * Math.min(1, dt * (c.solid ? 14 : 18));
      const k = Math.max(0.001, this.beatK[i]);
      this._q.setFromAxisAngle(up, c.yaw);
      this._p.set(c.x, c.y - (1 - k) * 0.6, c.z);
      this._s.set(c.hx * 2 * k, c.hy * 2, c.hz * 2 * k);
      this._m.compose(this._p, this._q, this._s);
      this.beatFrame.setMatrixAt(i, this._m);
      this._p.set(c.x, c.y - (1 - k) * 0.6 + c.hy, c.z);
      this._s.set((c.hx * 2 - 0.16) * k, 0.03, (c.hz * 2 - 0.16) * k);
      this._m.compose(this._p, this._q, this._s);
      this.beatLed.setMatrixAt(i, this._m);
      let b = 0.45 + 1.1 * flash;
      if (c.warn > 0 && c.solid) b *= 0.5 + 0.5 * Math.sign(Math.sin(this.time * 50));
      this.beatLed.setColorAt(i, this._c.setHex(c.color).multiplyScalar(b * k));
    });
    this.beatFrame.instanceMatrix.needsUpdate = true;
    this.beatLed.instanceMatrix.needsUpdate = true;
    this.beatLed.instanceColor.needsUpdate = true;
  }

  // the grav beams
  buildBeams() {
    this.liftBeams = [];
    for (const f of this.level.fields) {
      const H = f.fy1 + 0.6 - f.fy0;
      const geo = new THREE.CylinderGeometry(f.fr, f.fr, H, 32, 1, true).translate(0, H / 2, 0);
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(0x6fe8ff) }, uTime: { value: 0 }, uH: { value: H } },
        vertexShader: LIFT_VS, fragmentShader: LIFT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(geo, mat);
      m.position.set(f.x, f.fy0, f.z);
      this.scene.add(m);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(f.fr, 0.05, 6, 40), new THREE.MeshBasicMaterial({ color: 0x8ff5ff }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(f.x, f.fy1 - 0.85, f.z);
      this.scene.add(ring);
      this.liftBeams.push({ m, ring, mat });
    }
  }

  // where a launch pad throws you: a dotted arc of light
  buildArcs() {
    const pts = [];
    for (const c of this.level.colliders) {
      if (c.kind !== 'boost') continue;
      const T = c.flight, g = 26, top = c.y + c.hy;
      const vy = (c.tgy - top) / T + 0.5 * g * T;
      for (let k = 2; k <= 22; k++) {
        const u = k / 24, t = T * u;
        pts.push(c.x + (c.tgx - c.x) * u, top + 0.3 + vy * t - 0.5 * g * t * t, c.z + (c.tgz - c.z) * u);
      }
    }
    if (!pts.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.arcMat = new THREE.PointsMaterial({ map: glowTexture(), color: 0xffa040, size: 0.5, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const p = new THREE.Points(g, this.arcMat);
    p.frustumCulled = false;
    this.scene.add(p);
  }

  // the cables the cradles hang on, from the roof of the tower
  buildGondolaCables() {
    const T = this.T;
    for (const c of this.level.colliders) {
      if (c.kind !== 'elevator') continue;
      const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
      for (const sx of [-1, 1]) {
        const lx = sx * (c.hx - 0.06), lz = -c.hz + 0.08;
        const x = c.x + cs * lx + sn * lz, z = c.z - sn * lx + cs * lz;
        this.add('painted:' + PAINT.grey, rod(V3(x, Math.min(c.ay, c.by) + c.hy + 1.2, z), V3(x, T.top + 0.6, z), 0.02, 4));
      }
    }
  }

  // ------------------------------------------------------------------ traffic: cars on the street, cabs in the air
  buildTraffic() {
    const C = this.level.course, r = mulberry32(77);
    const body = merge([box(1.8, 0.6, 4.3, 0.18, [1, 1]).translate(0, 0.62, 0), box(1.62, 0.5, 2.3, 0.16, [1, 1]).translate(0, 1.12, -0.25)]);
    const glass = merge([box(1.66, 0.34, 2.0, 0.08, [1, 1]).translate(0, 1.15, -0.25)]);
    const wheel = (x, z) => cylinder(0.34, 0.26, 0.04, [1, 1], 14).rotateZ(Math.PI / 2).translate(x, 0.34, z);
    const wheels = merge([wheel(-0.82, 1.35), wheel(0.82, 1.35), wheel(-0.82, -1.35), wheel(0.82, -1.35)]);
    const N = this.quality === 'low' ? 60 : 110, NF = this.quality === 'low' ? 14 : 26;
    const total = N + NF;
    const paint = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.55 });
    this.carBody = new THREE.InstancedMesh(body, paint, total);
    this.carGlass = new THREE.InstancedMesh(glass, this.lib.get('glassDark'), total);
    this.carWheels = new THREE.InstancedMesh(wheels, this.lib.get('rubber'), N);
    for (const m of [this.carBody, this.carGlass, this.carWheels]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; this.scene.add(m); }
    this.cars = [];
    const lo = C.S0 + 10, hi = C.sMax + 30;
    for (let i = 0; i < total; i++) {
      const flying = i >= N;
      const lane = Math.floor(r() * 4);
      const dir = lane < 2 ? 1 : -1;
      this.cars.push({
        flying, s: lo + r() * (hi - lo), lane, dir,
        v: dir * (flying ? 16 + r() * 10 : 9 + r() * 5),
        dk: (r() * 2 - 1) * 0.7, dh: 16 + r() * 28, wob: r() * 10,
      });
      this.carBody.setColorAt(i, new THREE.Color('#' + CAR_PAINT[Math.floor(r() * CAR_PAINT.length)]));
    }
    this.carBody.instanceColor.needsUpdate = true;
    this.carLo = lo; this.carHi = hi;
    this._cm = new THREE.Matrix4(); this._cq = new THREE.Quaternion(); this._cp = new THREE.Vector3(); this._cs = new THREE.Vector3(1, 1, 1); this._ce = new THREE.Euler();
  }
  updateTraffic(dt, t) {
    const C = this.level.course, span = this.carHi - this.carLo;
    const zEnd = CPLAN.ZENITH - 30;
    this.cars.forEach((c, i) => {
      c.s += c.v * dt;
      if (c.s > this.carHi) c.s -= span; else if (c.s < this.carLo) c.s += span;
      let s = c.s, d, y, pitch = 0;
      const f = C.frame(s);
      if (c.flying) {
        // above the route, never through the Zenith tower
        if (s > zEnd) { s = zEnd - (s - zEnd); }
        d = c.dk * (C.halfW(s) - 2);
        y = this.routeTop(s) + c.dh + Math.sin(t * 0.4 + c.wob) * 1.2;
        pitch = Math.sin(t * 0.7 + c.wob) * 0.03;
      } else {
        const W = Math.max(6, Math.min(18, C.lerp(C.cw, s) - 1.0));
        const laneD = 1.75 + 3.5 * (c.lane % 2);
        d = (c.dir > 0 ? -1 : 1) * Math.min(laneD, W - 1.5);
        y = 0.02;
      }
      const p = C.toWorld(s, d);
      const yaw = Math.atan2(f.tx, f.tz) + (c.dir < 0 ? Math.PI : 0);
      this._cq.setFromEuler(this._ce.set(pitch, yaw, 0, 'YXZ'));
      this._cp.set(p.x, y, p.z);
      this._cm.compose(this._cp, this._cq, this._cs);
      this.carBody.setMatrixAt(i, this._cm);
      this.carGlass.setMatrixAt(i, this._cm);
      if (!c.flying) this.carWheels.setMatrixAt(i, this._cm);
    });
    this.carBody.instanceMatrix.needsUpdate = true;
    this.carGlass.instanceMatrix.needsUpdate = true;
    this.carWheels.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------------ the goal: a helipad and a flag on the roof of Zenith
  buildGoal() {
    const T = this.T, lib = this.lib, top = T.top;
    const group = new THREE.Group();
    group.position.set(T.x, top, T.z);
    group.rotation.y = T.yaw;
    const pad = merge([
      new THREE.TorusGeometry(6.5, 0.12, 4, 64).rotateX(Math.PI / 2).scale(1, 0.3, 1).translate(0, 0.02, 0),
      box(0.5, 0.04, 4.2, 0.01, [1, 1]).translate(-1.4, 0.01, 0), box(0.5, 0.04, 4.2, 0.01, [1, 1]).translate(1.4, 0.01, 0), box(2.3, 0.04, 0.5, 0.01, [1, 1]).translate(0, 0.01, 0),
    ]);
    group.add(new THREE.Mesh(pad, lib.get('painted:' + PAINT.yellow)));
    const pole = new THREE.Mesh(cylinder(0.08, 7, 0.02, [1, 1], 12), lib.get('painted:' + PAINT.white));
    pole.position.set(-T.a + 2, 3.5, -T.a + 2);
    pole.castShadow = true;
    group.add(pole);
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide });
    const sh = { t: { value: 0 } };
    clothMat.onBeforeCompile = (s) => {
      s.uniforms.uT = sh.t;
      s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         float k = position.x / 2.6;
         transformed.z += sin(position.x * 2.2 - uT * 5.0) * 0.22 * k + sin(position.x * 5.0 - uT * 8.0 + position.y * 2.0) * 0.05 * k;`);
    };
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7, 20, 10).translate(1.3, -0.85, 0), clothMat);
    cloth.position.set(-T.a + 2.08, 6.8, -T.a + 2);
    cloth.castShadow = true;
    group.add(cloth);
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    beacon.position.set(-T.a + 2, 7.2, -T.a + 2);
    beacon.scale.setScalar(4);
    group.add(beacon);
    this.scene.add(group);
    this.goal = { cloth, sh, beacon };
  }

  /** a batch to hide once it lies wholly in the fog (the buildings stay to the
   * horizon, but past 2.5 / density the fog is 99.8 % whole: from the menu's
   * flight over the roofs some ninety batches were drawn there all the same) */
  farOf(o) {
    let bs;
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); bs = o.boundingSphere; } else { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); bs = g.boundingSphere; }
    if (!bs || !Number.isFinite(bs.radius)) return;
    o.updateMatrixWorld();
    const c = bs.center.clone().applyMatrix4(o.matrixWorld);
    this.farList.push({ o, x: c.x, y: c.y, z: c.z, r: bs.radius * o.matrixWorld.getMaxScaleOnAxis() });
  }
  fogCull(cam) {
    const D = 2.5 / Math.max(1e-4, this.fog.density);
    for (const f of this.farList) {
      const dx = f.x - cam.x, dy = f.y - cam.y, dz = f.z - cam.z, lim = D + f.r;
      const on = dx * dx + dy * dy + dz * dz < lim * lim;
      if (on) setShown(f, true); else if (!f.home) setShown(f, false);   // (hidden: out of the scene too)
    }
  }

  // ------------------------------------------------------------------ per frame
  updateExtras(dt, camera) {
    this.fogCull(camera.position);
    this.zLit.value = 0.12 + 0.3 * Math.min(1, Math.max(0, (this.hs - CS(560)) / CS(300)));
    this.avMat.opacity = this.avPtsMat.opacity = (this.time % 1.5) < 0.5 ? 1 : 0.08;
    const cam = camera.position;
    this.snow.pts.visible = false;
    this.updateParticles(this.dust, cam, -0.05, 0.4, 1);
    const C = this.level.course;
    const a = C.frame(CS(150)), b = C.frame(CS(520));
    this.updateBirds([
      { r: 45, y: this.routeTop(CS(150)) + 22, w: 0.05, a0: 0, cx: a.x, cz: a.z },
      { r: 60, y: this.routeTop(CS(520)) + 26, w: -0.04, a0: 2, cx: b.x, cz: b.z },
    ]);
    this.updateTraffic(dt, this.time);
    this.updateBeatTiles(dt);
    for (const lb of this.liftBeams) {
      lb.mat.uniforms.uTime.value = this.time;
      lb.ring.scale.setScalar(1 + 0.05 * Math.sin(this.time * 4));
    }
    if (this.arcMat) this.arcMat.opacity = 0.6 + 0.25 * Math.sin(this.time * 3);
  }
}

// strips of quads (a, a', b, b' per piece) into one geometry with world-scaled
// UVs; walls get their UVs from length and height
function ribbonGeo(quads, sg, wall, tile) {
  const pos = [], uv = [], idx = [];
  let len = 0;
  for (const q of quads) {
    const base = pos.length / 3;
    pos.push(...q);
    const seg = Math.hypot(q[6] - q[0], q[8] - q[2]);
    if (wall) uv.push(len / tile[0], q[1] / tile[1], len / tile[0], q[4] / tile[1], (len + seg) / tile[0], q[7] / tile[1], (len + seg) / tile[0], q[10] / tile[1]);
    else uv.push(q[0] / tile[0], q[2] / tile[1], q[3] / tile[0], q[5] / tile[1], q[6] / tile[0], q[8] / tile[1], q[9] / tile[0], q[11] / tile[1]);
    len += seg;
    // facing up (or out of the road for the kerb)
    if (sg > 0) idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    else idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
