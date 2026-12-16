// The player's level and the looks it unlocks.
//
// Points (score.js) are experience: they add up across runs and maps, and
// every level unlocks something to wear or to leave behind: a hat, a trail in
// the air, an effect when landing, the colours of the paraglider, a frame for
// the name tag friends see. Friends in a multiplayer room see it all.
//
// Kept in the device's storage ('profile'), for every map at once.
import * as THREE from 'three';
import { LOOKS_MODELS } from './looks/looksModels.js';
import { modelParts } from './real/models.js';

export const MAX_LV = 50;
/** experience from level lv to the next */
export const need = (lv) => 1500 + 1000 * (lv - 1);
/** experience needed to reach level lv */
export const xpAt = (lv) => 1500 * (lv - 1) + 500 * (lv - 1) * (lv - 2);
/** the level for an amount of experience: { lv, into, need } */
export function levelOf(xp) {
  xp = Math.max(0, +xp || 0);
  let lv = 1;
  while (lv < MAX_LV && xp >= xpAt(lv + 1)) lv++;
  return { lv, into: xp - xpAt(lv), need: lv < MAX_LV ? need(lv) : 0 };
}

// the titles that go with the levels
export const TITLES = [
  [1, 'Новак', 'Rookie'], [3, 'Катерач', 'Climber'], [6, 'Скачач', 'Jumper'], [10, 'Изследовател', 'Explorer'],
  [15, 'Покорител', 'Conqueror'], [20, 'Майстор на скока', 'Jump master'], [25, 'Небесен бегач', 'Sky runner'],
  [30, 'Легенда', 'Legend'], [40, 'Безсмъртен', 'Immortal'], [50, 'Върхът', 'The Summit'],
];
export const titleOf = (lv, lang) => { let r = TITLES[0]; for (const x of TITLES) if (lv >= x[0]) r = x; return lang === 'en' ? r[2] : r[1]; };

// the looks: [id, level, icon, bg, en]
const L = (id, lv, icon, bg, en) => ({ id, lv, icon, bg, en });
export const COS = {
  hat: [
    L('none', 1, '🚫', 'Без шапка', 'No hat'), L('cap', 2, '🧢', 'Каскет', 'Cap'), L('beanie', 6, '🧶', 'Шапка с помпон', 'Bobble hat'),
    L('party', 9, '🥳', 'Парти шапка', 'Party hat'), L('phones', 12, '🎧', 'Слушалки', 'Headphones'), L('cowboy', 15, '🤠', 'Каубойска шапка', 'Cowboy hat'),
    L('tophat', 19, '🎩', 'Цилиндър', 'Top hat'), L('viking', 23, '⚔️', 'Викингски шлем', 'Viking helmet'), L('crown', 27, '👑', 'Корона', 'Crown'),
    L('halo', 30, '😇', 'Ореол', 'Halo'), L('flame', 40, '🔥', 'Огнена корона', 'Crown of fire'),
  ],
  trail: [
    L('none', 1, '🚫', 'Без следа', 'No trail'), L('spark', 3, '✨', 'Искри', 'Sparks'), L('bubble', 7, '🫧', 'Мехурчета', 'Bubbles'),
    L('fire', 13, '🔥', 'Пламъци', 'Flames'), L('stars', 17, '⭐', 'Звезди', 'Stars'), L('hearts', 21, '💖', 'Сърца', 'Hearts'),
    L('rainbow', 26, '🌈', 'Дъга', 'Rainbow'), L('neon', 35, '💠', 'Неон', 'Neon'),
  ],
  land: [
    L('none', 1, '🚫', 'Без ефект', 'No effect'), L('puff', 4, '💨', 'Облаче прах', 'Dust puff'), L('stars', 8, '🌟', 'Звездички', 'Starburst'),
    L('confetti', 14, '🎊', 'Конфети', 'Confetti'), L('hearts', 18, '💗', 'Сърчица', 'Hearts'), L('shock', 22, '⚡', 'Ударна вълна', 'Shockwave'),
    L('gold', 28, '🪙', 'Златни монети', 'Gold coins'),
  ],
  chute: [
    L('classic', 1, '🪂', 'Класически', 'Classic'), L('sunset', 5, '🌅', 'Залез', 'Sunset'), L('forest', 11, '🌲', 'Гора', 'Forest'),
    L('royal', 16, '💜', 'Кралски', 'Royal'), L('rainbow', 24, '🌈', 'Дъга', 'Rainbow'), L('night', 33, '🌌', 'Нощно небе', 'Night sky'),
  ],
  tag: [
    L('plain', 1, '🏷️', 'Обикновена', 'Plain'), L('silver', 10, '🥈', 'Сребърна', 'Silver'), L('gold', 20, '🥇', 'Златна', 'Gold'),
    L('diamond', 30, '💎', 'Диамантена', 'Diamond'), L('legend', 45, '🌟', 'Легендарна', 'Legendary'),
  ],
};
export const KINDS = ['hat', 'trail', 'land', 'chute', 'tag'];
export const DEFAULT_LOOK = { hat: 'none', trail: 'none', land: 'none', chute: 'classic', tag: 'plain' };
export const itemOf = (kind, id) => (COS[kind] || []).find((x) => x.id === id) || null;

/** a look from anywhere (a friend's message, an old save): only known things, each allowed at that level */
export function cleanLook(c, lv = MAX_LV) {
  const out = { ...DEFAULT_LOOK };
  if (!c || typeof c !== 'object') return out;
  for (const k of KINDS) { const it = itemOf(k, c[k]); if (it && it.lv <= lv) out[k] = it.id; }
  return out;
}
/** what level lv unlocks: [{ kind, item }] */
export const unlocksAt = (lv) => KINDS.flatMap((kind) => COS[kind].filter((x) => x.lv === lv).map((item) => ({ kind, item })));

// the canopy colours of the paraglider (8 panels)
export const CHUTES = {
  classic: ['#4dd2ff', '#ffffff', '#ff4d7a', '#ffffff', '#4dd2ff', '#ffd34d', '#4dd2ff', '#ffffff'],
  sunset: ['#ff7a3d', '#ffb347', '#ffd86b', '#ff5e62', '#ff7a3d', '#ffb347', '#ffd86b', '#ff5e62'],
  forest: ['#2e7d32', '#a5d66b', '#1b5e20', '#e8f5c8', '#2e7d32', '#a5d66b', '#1b5e20', '#e8f5c8'],
  royal: ['#5b2a86', '#f2c14e', '#7d3cbf', '#f2c14e', '#5b2a86', '#f2c14e', '#7d3cbf', '#f2c14e'],
  rainbow: ['#ff4d4d', '#ff9f3d', '#ffe14d', '#5ee06b', '#3dc8ff', '#5b6bff', '#b45bff', '#ff5bc8'],
  night: ['#0d1033', '#2b2f7a', '#0d1033', '#29f6ff', '#0d1033', '#2b2f7a', '#0d1033', '#ff2bd6'],
};

// ---------------------------------------------------------------- the profile
export class Profile {
  constructor(store) {
    this.store = store;
    const p = store.load('profile', null) || {};
    this.xp = Math.max(0, Math.round(+p.xp || 0));
    this.seenLv = Math.max(1, Math.round(+p.seenLv || 1));   // the level whose unlocks the player has seen
    const lv = levelOf(this.xp).lv;
    this.look = cleanLook(p.look, lv);
    this.dirty = false;
  }
  get lv() { return levelOf(this.xp).lv; }
  get info() { return levelOf(this.xp); }
  /** experience in: the levels gained (each with what it unlocks) */
  add(v) {
    v = Math.round(v);
    if (!(v > 0)) return [];
    const before = this.lv;
    this.xp += v;
    this.dirty = true;
    const ups = [];
    for (let l = before + 1; l <= this.lv; l++) ups.push({ lv: l, items: unlocksAt(l) });
    return ups;
  }
  wear(kind, id) {
    const it = itemOf(kind, id);
    if (!it || it.lv > this.lv) return false;
    this.look[kind] = id;
    this.save();
    return true;
  }
  /** new things unlocked since the player last looked */
  get fresh() { return this.lv > this.seenLv; }
  markSeen() { if (this.seenLv !== this.lv) { this.seenLv = this.lv; this.save(); } }
  save() { this.store.save('profile', { xp: this.xp, look: this.look, seenLv: this.seenLv }); this.dirty = false; }
}

// ---------------------------------------------------------------- hats
// The hats are modelled (art/sculta/looks/, packed by tools/models.mjs into
// src/looks/looksModels.js) for a "unit head": the head is a circle of radius
// 1 at the hat line (y 0), its top about 0.95 above it, the front +z. Each is
// fitted to the hero's own head when worn (headFit below).
const mat = (color, rough = 0.6, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const glow = (color, k = 1.6) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: k, roughness: 0.4 });
// the modelled materials: "kind::rrggbb" -> [roughness, metalness]
const KIND = {
  cloth: [0.82, 0], cord: [0.7, 0], strap: [0.75, 0], wool: [0.95, 0], fur: [1, 0], paper: [0.62, 0], felt: [0.9, 0], leather: [0.5, 0], plastic: [0.38, 0.1],
  metal: [0.32, 0.85], gold: [0.24, 0.95], gem: [0.12, 0.1], pearl: [0.3, 0], velvet: [0.88, 0], horn: [0.55, 0], char: [0.8, 0.2],
};
function lookMat(key) {
  const [kind, hex] = key.split('::'), c = parseInt(hex, 16);
  if (kind === 'glow') return glow(c, 2.0);
  const [r, m] = KIND[kind] || [0.6, 0];
  return mat(c, r, m);
}
/** a modelled look as a group of meshes (one per material) */
export function lookModel(name) {
  const g = new THREE.Group();
  for (const q of modelParts(LOOKS_MODELS[name], () => [1, 1])) g.add(new THREE.Mesh(q.geo, lookMat(q.mat)));
  return g;
}

/** a hat for the unit head (y up, z forward); null for none */
export function makeHat(id) {
  const g = new THREE.Group();
  g.userData.anim = null;
  switch (id) {
    case 'cap': case 'beanie': case 'phones': case 'cowboy': case 'tophat': case 'viking': case 'crown':
      g.add(lookModel(id));
      break;
    case 'party': {
      const m = lookModel('party');
      m.rotation.z = -0.16; m.position.x = 0.12;
      g.add(m);
      break;
    }
    case 'flame': {
      g.add(lookModel('flame'));
      const tips = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, tip = lookModel('flametip');
        tip.position.set(Math.sin(a) * 1.0, 0.6, Math.cos(a) * 1.0);
        tip.rotation.set(Math.cos(a) * -0.18, a, Math.sin(a) * 0.18);
        g.add(tip); tips.push(tip);
      }
      g.userData.anim = (t) => tips.forEach((o, i) => { o.scale.set(1, 0.72 + 0.4 * Math.abs(Math.sin(t * 9 + i * 1.7)), 1); });
      break;
    }
    case 'halo': {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.1, 12, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe68a }));
      const soft = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.26, 10, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe68a, transparent: true, opacity: 0.22, depthWrite: false }));
      ring.add(soft); g.add(ring);
      g.userData.anim = (t) => { ring.position.y = 1.55 + Math.sin(t * 2.2) * 0.08; ring.rotation.y = t * 0.6; };
      g.userData.anim(0);
      break;
    }
    default: return null;
  }
  return g;
}

// Each hero's hat line (in the head's frame, metres up), and a tilt for the
// animals, who carry their heads pitched forward; zmax leaves the snout out.
// The rest is measured on the hero's own head (hair and all): where the head
// is at and above that line, how wide, how deep and how high.
const HAT_AT = {
  alex: { line: 0.14 }, mira: { line: 0.14 }, ivo: { line: 0.135 }, shade: { line: 0.135 }, spark: { line: 0.13 },
  orbit: { line: 0.17 }, pincho: { line: 0.07, rx: 0.3, zmax: 0.04, s: 0.86 }, panther: { line: 0.06, rx: 0.3, zmax: 0.04, s: 0.78 },
};
/** where the hero's head is, above the hat line (cached on the rig) */
function headFit(rig, heroId) {
  if (rig.hatFit && rig.hatFit.id === heroId) return rig.hatFit;
  const a = HAT_AT[heroId] || HAT_AT.alex, t = a.rx || 0, ct = Math.cos(t), st = Math.sin(t);
  const head = rig.head, v = new THREE.Vector3();
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = -Infinity;
  const pts = [];
  const take = (x, y, z) => {
    // into the hat's frame (tilted with it)
    const yy = y * ct + z * st, zz = -y * st + z * ct;
    if (yy < a.line || (a.zmax != null && zz > a.zmax)) return;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, zz); z1 = Math.max(z1, zz); top = Math.max(top, yy);
    pts.push(x, yy, zz);
  };
  rig.root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const p = o.geometry.attributes.position;
    if (o.isSkinnedMesh) {
      // the head's own vertices (not the ears' or a hat's of its own): in the head's frame already
      const si = o.geometry.attributes.skinIndex, k = o.skeleton.bones.indexOf(head);
      if (k < 0 || !si) return;
      for (let i = 0; i < p.count; i++) if (si.getX(i) === k) take(p.getX(i), p.getY(i), p.getZ(i));
    } else if (o.parent === head) {
      o.updateMatrix();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrix); take(v.x, v.y, v.z); }
    }
  });
  if (!(top > a.line)) { x0 = -0.09; x1 = 0.09; z0 = -0.1; z1 = 0.1; top = a.line + 0.09; }
  const M = 1.05, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) / 2 * M, rz = (z1 - z0) / 2 * M;
  // the hat's dome is about an ellipsoid (half-widths 1, height 0.95 over the
  // unit circle): high enough for the top of the head, then grown evenly
  // (up to a quarter) until it covers every point of head and hair above the line
  let sy = Math.max((rx + rz) / 2, (top - a.line) * M / 0.95), k = 1;
  for (let i = 0; i < pts.length; i += 3) {
    const nx = (pts[i] - cx) / rx, nz = (pts[i + 2] - cz) / rz, ny = (pts[i + 1] - a.line) / (sy * 0.95);
    k = Math.max(k, Math.sqrt(nx * nx + nz * nz + ny * ny));
  }
  k = Math.min(k, 1.25) * (a.s || 1);
  // back into the head's frame
  const pos = new THREE.Vector3(cx, a.line * ct - cz * st, a.line * st + cz * ct);
  rig.hatFit = { id: heroId, pos, scale: new THREE.Vector3(rx * k, sy * k, rz * k), rx: t };
  return rig.hatFit;
}

/** put a hat on a hero (PlayerView); id 'none' takes it off */
export function wearHat(view, id) {
  const rig = view.rig;
  if (view.hatObj) {
    view.hatObj.parent && view.hatObj.parent.remove(view.hatObj);
    view.hatObj.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    view.hatObj = null;
  }
  view.hatId = id;
  view.hatHero = view.heroId;
  // a hero with a hat of their own (Ivo's hard hat) takes it off for the player's
  // (merged into the hero's skinned body, characters.js, its group is a bone:
  // shrunk to nothing to hide it)
  const own = !id || id === 'none';
  if (rig && rig.ownHat) for (const m of rig.ownHat) { m.visible = own; m.scale.setScalar(own ? 1 : 1e-4); }
  if (own || !rig || !rig.head) return;
  const h = makeHat(id);
  if (!h) return;
  const f = headFit(rig, view.heroId);
  h.position.copy(f.pos);
  h.scale.copy(f.scale);
  h.rotation.x = f.rx;
  if (view.ghostMat) h.traverse((o) => { if (o.isMesh) { o.material.dispose(); o.material = view.ghostMat; } });
  rig.head.add(h);
  view.hatObj = h;
  if (view.castsShadow) h.traverse((o) => { if (o.isMesh) o.castShadow = true; });
}
/** keep the hat on after the hero changed (setHero builds a new body) */
export function keepHat(view, time) {
  if (view.hatId && view.hatId !== 'none' && (view.hatHero !== view.heroId || (view.hatObj && !view.hatObj.parent))) wearHat(view, view.hatId);
  const h = view.hatObj;
  if (h && h.userData.anim) h.userData.anim(time);
}

// ---------------------------------------------------------------- particles
// One pool of soft sprites for every trail and landing effect in the scene
// (one draw call): a dot, a star, a heart and a square in one small picture.
function atlas() {
  const S = 64, cv = document.createElement('canvas');
  cv.width = cv.height = S * 2;
  const g = cv.getContext('2d');
  // 0: a soft dot
  const r = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2 - 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.85)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, S, S);
  g.fillStyle = '#fff';
  // 1: a star
  g.save(); g.translate(S * 1.5, S / 2); g.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 11 : 28; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  g.closePath(); g.fill(); g.restore();
  // 2: a heart
  g.save(); g.translate(S / 2, S * 1.5 + 4); g.beginPath();
  g.moveTo(0, 20); g.bezierCurveTo(-30, -2, -20, -26, 0, -12); g.bezierCurveTo(20, -26, 30, -2, 0, 20);
  g.fill(); g.restore();
  // 3: a square (confetti, neon)
  g.fillRect(S + 14, S + 14, S - 28, S - 28);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Sparkles {
  constructor(scene, max = 700) {
    this.max = max;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max); this.alpha = new Float32Array(max); this.cell = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.age = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.s0 = new Float32Array(max); this.grow = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('cell', new THREE.BufferAttribute(this.cell, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: atlas() }, uScale: { value: 400 } },
      vertexShader: `
        attribute vec3 color; attribute float size; attribute float alpha; attribute float cell;
        varying vec3 vC; varying float vA; varying vec2 vOff;
        uniform float uScale;
        void main() {
          vC = color; vA = alpha;
          vOff = vec2(mod(cell, 2.0), 1.0 - floor(cell / 2.0)) * 0.5;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * uScale / max(0.1, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map;
        varying vec3 vC; varying float vA; varying vec2 vOff;
        void main() {
          vec2 uv = vOff + vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y) * 0.5;
          vec4 t = texture2D(map, uv);
          float a = t.a * vA;
          if (a < 0.02) discard;
          gl_FragColor = vec4(vC * t.rgb, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, toneMapped: false,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    scene.add(this.points);
    this.n = 0;
    this.c = new THREE.Color();
  }

  /** the size of a sprite on screen: from the camera and the canvas height */
  setView(camera, heightPx) { this.mat.uniforms.uScale.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)); }

  emit(x, y, z, vx, vy, vz, life, size, color, cell = 0, grav = 0, drag = 0, grow = 0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.c.set(color);
    this.col[i * 3] = this.c.r; this.col[i * 3 + 1] = this.c.g; this.col[i * 3 + 2] = this.c.b;
    this.life[i] = life; this.age[i] = 0; this.s0[i] = size; this.size[i] = size; this.alpha[i] = 1;
    this.cell[i] = cell; this.grav[i] = grav; this.drag[i] = drag; this.grow[i] = grow;
  }

  update(dt) {
    let n = this.n;
    for (let i = 0; i < n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        // the last one takes its place
        n--;
        if (i !== n) this.copy(n, i);
        i--;
        continue;
      }
      const k = this.age[i] / this.life[i], dr = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= dr; this.vel[i * 3 + 2] *= dr; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * dr - this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.alpha[i] = k < 0.15 ? k / 0.15 : 1 - Math.pow((k - 0.15) / 0.85, 1.6);
      this.size[i] = this.s0[i] * (1 + this.grow[i] * k);
    }
    this.n = n;
    const g = this.points.geometry;
    g.setDrawRange(0, n);
    for (const a of ['position', 'color', 'size', 'alpha', 'cell']) g.attributes[a].needsUpdate = true;
    this.points.visible = n > 0;
  }

  copy(from, to) {
    for (let k = 0; k < 3; k++) { this.pos[to * 3 + k] = this.pos[from * 3 + k]; this.vel[to * 3 + k] = this.vel[from * 3 + k]; this.col[to * 3 + k] = this.col[from * 3 + k]; }
    this.life[to] = this.life[from]; this.age[to] = this.age[from]; this.s0[to] = this.s0[from]; this.size[to] = this.size[from];
    this.alpha[to] = this.alpha[from]; this.cell[to] = this.cell[from]; this.grav[to] = this.grav[from]; this.drag[to] = this.drag[from]; this.grow[to] = this.grow[from];
  }

  clear() { this.n = 0; this.points.geometry.setDrawRange(0, 0); }
}

const rnd = (a, b) => a + Math.random() * (b - a);
const RAINBOW = ['#ff4d4d', '#ff9f3d', '#ffe14d', '#5ee06b', '#3dc8ff', '#7b6bff', '#ff5bc8'];
const CONFETTI = ['#ff4d6d', '#ffd23f', '#3fc8ff', '#7cff6b', '#c48bff', '#ff9a3d'];

/**
 * A trail behind a hero in the air or running fast.
 * o: { acc } a per-hero accumulator; s: the hero's state; h: how tall the hero is
 */
export function trail(fx, kind, s, dt, o, h = 1.75, time = 0) {
  if (!kind || kind === 'none') return;
  const sp = Math.hypot(s.vx, s.vz), air = !s.grounded && !s.hang;
  if (!air && sp < 4.2) { o.acc = 0; return; }
  const rate = air ? 26 : 14;
  o.acc = (o.acc || 0) + dt * rate;
  const k = h / 1.75;
  while (o.acc >= 1) {
    o.acc -= 1;
    const x = s.x + rnd(-0.18, 0.18) * k, y = s.y + rnd(0.35, 1.0) * k, z = s.z + rnd(-0.18, 0.18) * k;
    switch (kind) {
      case 'spark': fx.emit(x, y, z, rnd(-0.3, 0.3), rnd(-0.2, 0.4), rnd(-0.3, 0.3), rnd(0.4, 0.7), 0.13 * k, Math.random() < 0.5 ? '#fff6c8' : '#ffd34d', Math.random() < 0.3 ? 1 : 0, 0.5, 1.5); break;
      case 'bubble': fx.emit(x, y, z, rnd(-0.2, 0.2), rnd(0.3, 0.9), rnd(-0.2, 0.2), rnd(0.6, 1.0), 0.13 * k, '#bfefff', 0, -0.3, 1.2, 0.6); break;
      case 'fire': fx.emit(x, y - 0.2 * k, z, rnd(-0.25, 0.25), rnd(0.6, 1.4), rnd(-0.25, 0.25), rnd(0.35, 0.6), 0.2 * k, Math.random() < 0.5 ? '#ff7a1a' : '#ffc23d', 0, -0.5, 1.4, -0.5); break;
      case 'stars': fx.emit(x, y, z, rnd(-0.3, 0.3), rnd(-0.1, 0.4), rnd(-0.3, 0.3), rnd(0.5, 0.8), 0.17 * k, '#ffe14d', 1, 0.3, 1.2); break;
      case 'hearts': fx.emit(x, y, z, rnd(-0.25, 0.25), rnd(0.2, 0.6), rnd(-0.25, 0.25), rnd(0.55, 0.85), 0.16 * k, Math.random() < 0.5 ? '#ff5b9e' : '#ff8cc0', 2, -0.2, 1.3); break;
      case 'rainbow': fx.emit(x, y, z, rnd(-0.15, 0.15), rnd(-0.1, 0.2), rnd(-0.15, 0.15), 0.7, 0.16 * k, RAINBOW[Math.floor(time * 10) % RAINBOW.length], 0, 0, 1.5, 0.3); break;
      case 'neon': fx.emit(x, y, z, rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(-0.2, 0.2), rnd(0.4, 0.65), 0.11 * k, Math.random() < 0.5 ? '#29f6ff' : '#ff2bd6', 3, 0, 1.0); break;
      default: return;
    }
  }
}

/** an effect at the feet when a hero lands (k: how hard, 0..1) */
export function landing(fx, kind, x, y, z, k = 0.5, h = 1.75) {
  if (!kind || kind === 'none') return;
  const s = h / 1.75, n = Math.round(10 + 14 * k);
  const ring = (cell, color, sp, life, size, up = 0.3, grav = 0, drag = 3, cnt = n) => {
    for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * Math.PI * 2 + rnd(-0.2, 0.2), v = sp * rnd(0.75, 1.15) * s;
      fx.emit(x + Math.cos(a) * 0.15 * s, y + 0.05, z + Math.sin(a) * 0.15 * s, Math.cos(a) * v, rnd(0.1, 1) * up * s, Math.sin(a) * v, life * rnd(0.8, 1.1), size * s,
        typeof color === 'function' ? color(i) : color, cell, grav, drag, 0.4);
    }
  };
  switch (kind) {
    case 'puff': ring(0, '#e8e2d6', 2.2, 0.55, 0.32, 0.6, 0, 4); break;
    case 'stars': ring(1, '#ffe14d', 3.2, 0.6, 0.22, 2.5, 5, 2); break;
    case 'confetti':
      for (let i = 0; i < n + 6; i++) fx.emit(x, y + 0.2 * s, z, rnd(-1.6, 1.6) * s, rnd(2.5, 4.5) * s, rnd(-1.6, 1.6) * s, rnd(0.8, 1.2), 0.11 * s, CONFETTI[i % CONFETTI.length], 3, 7, 1.2);
      break;
    case 'hearts': ring(2, (i) => (i % 2 ? '#ff5b9e' : '#ff9ccb'), 1.8, 0.8, 0.22, 2.2, 1.5, 2); break;
    case 'shock':
      ring(0, '#9ff8ff', 5.5, 0.35, 0.2, 0, 0, 5, n + 10);
      ring(3, '#29f6ff', 3.0, 0.45, 0.1, 1.2, 0, 3);
      break;
    case 'gold':
      for (let i = 0; i < n; i++) fx.emit(x, y + 0.1 * s, z, rnd(-1.4, 1.4) * s, rnd(3, 5) * s, rnd(-1.4, 1.4) * s, rnd(0.8, 1.1), 0.15 * s, i % 3 ? '#ffd34d' : '#fff2a8', i % 4 ? 0 : 1, 9, 0.8);
      break;
    default:
  }
}

/** a little effect of every trail and landing for the looks screen (round the hero) */
export function preview(fx, kind, id, x, y, z, h = 1.75) {
  if (kind === 'land') { landing(fx, id, x, y, z, 1, h); return; }
  if (kind !== 'trail') return;
  const o = { acc: 0 };
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2.4;
    trail(fx, id, { x: x + Math.cos(a) * 0.55, y: y + i * 0.025, z: z + Math.sin(a) * 0.55, vx: 0, vz: 0, grounded: false }, 1 / 26, o, h, i * 0.1);
  }
}

// ---------------------------------------------------------------- the paraglider
// the wing's cells (art/sculta/glider-gen.mjs): CELLS across, coloured from
// the middle out, the same on both sides
const CELLS = 14, GLIDE_R = 1.32, GLIDE_TH = 0.95;
export function canopyTexture(cols = CHUTES.classic) {
  const cv = document.createElement('canvas');
  cv.width = CELLS * 32; cv.height = 8;
  const g = cv.getContext('2d');
  for (let i = 0; i < CELLS; i++) { g.fillStyle = cols[Math.min(i, CELLS - 1 - i) % cols.length]; g.fillRect(i * 32, 0, 32, 8); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Where a hero holds the paraglider's lines (in the world): between the
// hands (up on the lines while gliding), or on an animal's back, behind the
// shoulders.
const _ga = new THREE.Vector3(), _gb = new THREE.Vector3();
export function gliderAnchor(view, out) {
  const r = view.rig;
  if (r.quad) {
    r.body.updateWorldMatrix(true, false);
    return r.body.localToWorld(out.set(0, 0.09, 0.02));
  }
  const L = r.arms.L.hand, R = r.arms.R.hand;
  L.updateWorldMatrix(true, false); R.updateWorldMatrix(true, false);
  L.getWorldPosition(_ga); R.getWorldPosition(_gb);
  return out.addVectors(_ga, _gb).multiplyScalar(0.5);
}
/** place a paraglider over a hero (PlayerView): the ends of its lines where
 *  the hero holds them, turned with the hero; k: how far it has opened */
export function placeGlider(g, view, k, time, seed = 0) {
  const sc = view.rig.quad ? 0.55 : 1;
  gliderAnchor(view, _ga);
  g.rotation.set(Math.sin(time * 2.3 + seed) * 0.05, view.holder.rotation.y, Math.sin(time * 1.7 + seed) * 0.07);
  g.scale.set(sc * (0.3 + 0.7 * k), sc * k, sc * (0.3 + 0.7 * k));
  // the lines end 1.25 below the wing's top: hang it from there
  _gb.set(0, -1.25 * g.scale.y, 0).applyEuler(g.rotation);
  g.position.copy(_ga).sub(_gb);
}
/** a paraglider (modelled: the top of the wing at the group's origin, the
 *  lines ending at the hands, (+-0.14, -1.25, 0)) */
export function makeGlider(chute = 'classic') {
  const g = new THREE.Group();
  let can = null;
  for (const q of modelParts(LOOKS_MODELS.glider, () => [1, 1])) {
    if (q.mat.startsWith('canopy::')) {
      // the colours by cell: u along the arc of the span
      const p = q.geo.attributes.position, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) {
        uv[i * 2] = Math.min(1, Math.max(0, (Math.atan2(p.getX(i), p.getY(i) + GLIDE_R) / GLIDE_TH + 1) / 2));
        uv[i * 2 + 1] = 0.5;
      }
      q.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      can = new THREE.Mesh(q.geo, new THREE.MeshStandardMaterial({ map: canopyTexture(CHUTES[chute] || CHUTES.classic), roughness: 0.7, emissive: 0x18344a, emissiveIntensity: 0.35 }));
      g.add(can);
    } else g.add(new THREE.Mesh(q.geo, lookMat(q.mat)));
  }
  g.canopy = can;
  g.setChute = (id) => {
    const m = can.material;
    if (m.map) m.map.dispose();
    m.map = canopyTexture(CHUTES[id] || CHUTES.classic);
    m.needsUpdate = true;
  };
  return g;
}
