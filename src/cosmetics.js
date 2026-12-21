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
import { BACK_MODELS } from './back/backModels.js';
import { modelParts } from './real/models.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { uberMaterial, uberAttrs } from './heroes/paint.js';

export const MAX_LV = 100;
// to 50 each level asks a little more; after it, each the same
const XP50 = 1500 * 49 + 500 * 49 * 48, FLAT = 50000;
/** experience from level lv to the next */
export const need = (lv) => (lv < 50 ? 1500 + 1000 * (lv - 1) : FLAT);
/** experience needed to reach level lv */
export const xpAt = (lv) => (lv <= 50 ? 1500 * (lv - 1) + 500 * (lv - 1) * (lv - 2) : XP50 + FLAT * (lv - 50));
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
  [60, 'Покорител на облаците', 'Cloud conqueror'], [70, 'Звезден скачач', 'Star jumper'], [80, 'Пазител на кулата', 'Keeper of the tower'],
  [90, 'Митичен', 'Mythic'], [100, 'Безкраен', 'Infinite'],
];
export const titleOf = (lv, lang) => { let r = TITLES[0]; for (const x of TITLES) if (lv >= x[0]) r = x; return lang === 'en' ? r[2] : r[1]; };

// the looks: [id, level, icon, bg, en]; every level from 2 to 100 brings
// something (every tenth from 50 on, something big)
const L = (id, lv, icon, bg, en) => ({ id, lv, icon, bg, en });
export const COS = {
  hat: [
    L('none', 1, '🚫', 'Без шапка', 'No hat'), L('cap', 2, '🧢', 'Каскет', 'Cap'), L('beanie', 6, '🧶', 'Шапка с помпон', 'Bobble hat'),
    L('party', 9, '🥳', 'Парти шапка', 'Party hat'), L('phones', 12, '🎧', 'Слушалки', 'Headphones'), L('cowboy', 15, '🤠', 'Каубойска шапка', 'Cowboy hat'),
    L('tophat', 19, '🎩', 'Цилиндър', 'Top hat'), L('viking', 23, '⚔️', 'Викингски шлем', 'Viking helmet'), L('crown', 27, '👑', 'Корона', 'Crown'),
    L('halo', 30, '😇', 'Ореол', 'Halo'), L('pirate', 32, '🏴‍☠️', 'Пиратска шапка', 'Pirate hat'), L('flame', 40, '🔥', 'Огнена корона', 'Crown of fire'),
    L('chef', 42, '👨‍🍳', 'Готварска шапка', 'Chef hat'), L('sombrero', 48, '🌵', 'Сомбреро', 'Sombrero'), L('propeller', 53, '🚁', 'Шапка с перка', 'Propeller cap'),
    L('grad', 58, '🎓', 'Абсолвентска шапка', 'Graduation cap'), L('bunny', 62, '🐰', 'Зайчешки уши', 'Bunny ears'), L('tiara', 68, '💍', 'Диадема', 'Tiara'),
    L('jester', 73, '🃏', 'Шутовска шапка', 'Jester hat'), L('antlers', 78, '🦌', 'Еленови рога', 'Antlers'), L('wizard', 85, '🧙', 'Магьоснишка шапка', 'Wizard hat'),
    L('samurai', 96, '🏯', 'Самурайски шлем', 'Samurai helmet'), L('dragon', 98, '🐉', 'Драконов шлем', 'Dragon helmet'),
  ],
  trail: [
    L('none', 1, '🚫', 'Без следа', 'No trail'), L('spark', 3, '✨', 'Искри', 'Sparks'), L('bubble', 7, '🫧', 'Мехурчета', 'Bubbles'),
    L('fire', 13, '🔥', 'Пламъци', 'Flames'), L('stars', 17, '⭐', 'Звезди', 'Stars'), L('hearts', 21, '💖', 'Сърца', 'Hearts'),
    L('rainbow', 26, '🌈', 'Дъга', 'Rainbow'), L('leaves', 31, '🍃', 'Листа', 'Leaves'), L('neon', 35, '💠', 'Неон', 'Neon'),
    L('snow', 41, '❄️', 'Снежинки', 'Snowflakes'), L('notes', 49, '🎵', 'Ноти', 'Music notes'), L('butterfly', 56, '🦋', 'Пеперуди', 'Butterflies'),
    L('pixels', 63, '👾', 'Пиксели', 'Pixels'), L('lightning', 71, '⚡', 'Мълнии', 'Lightning'), L('petals', 79, '🌸', 'Цветчета', 'Blossoms'),
    L('comet', 88, '☄️', 'Комета', 'Comet'),
  ],
  land: [
    L('none', 1, '🚫', 'Без ефект', 'No effect'), L('puff', 4, '💨', 'Облаче прах', 'Dust puff'), L('stars', 8, '🌟', 'Звездички', 'Starburst'),
    L('confetti', 14, '🎊', 'Конфети', 'Confetti'), L('hearts', 18, '💗', 'Сърчица', 'Hearts'), L('shock', 22, '⚡', 'Ударна вълна', 'Shockwave'),
    L('gold', 28, '🪙', 'Златни монети', 'Gold coins'), L('splash', 34, '💦', 'Плясък', 'Splash'), L('flowers', 43, '🌼', 'Цветя', 'Flowers'),
    L('ice', 51, '🧊', 'Лед', 'Ice'), L('lava', 59, '🌋', 'Лава', 'Lava'), L('notes', 67, '🎶', 'Музика', 'Music'),
    L('pixels', 75, '🕹️', 'Пикселен взрив', 'Pixel burst'), L('rainbow', 83, '🌈', 'Дъгов кръг', 'Rainbow ring'), L('meteor', 93, '☄️', 'Метеор', 'Meteor'),
  ],
  chute: [
    L('classic', 1, '🪂', 'Класически', 'Classic'), L('sunset', 5, '🌅', 'Залез', 'Sunset'), L('forest', 11, '🌲', 'Гора', 'Forest'),
    L('royal', 16, '💜', 'Кралски', 'Royal'), L('rainbow', 24, '🌈', 'Дъга', 'Rainbow'), L('night', 33, '🌌', 'Нощно небе', 'Night sky'),
    L('candy', 36, '🍭', 'Бонбон', 'Candy'), L('ocean', 52, '🌊', 'Океан', 'Ocean'), L('aurora', 64, '🌠', 'Северно сияние', 'Aurora'),
    L('galaxy', 76, '🪐', 'Галактика', 'Galaxy'), L('phoenix', 87, '🔥', 'Феникс', 'Phoenix'), L('legend', 97, '🏆', 'Легендарен', 'Legendary'),
  ],
  wing: [
    L('para', 1, '🪂', 'Парапланер', 'Paraglider'), L('dragon', 70, '🐲', 'Драконови криле', 'Dragon wings'), L('leaf', 86, '🍃', 'Голям лист', 'Giant leaf'),
    L('umbrella', 92, '☂️', 'Чадър', 'Umbrella'), L('kite', 94, '🪁', 'Хвърчило', 'Kite'),
  ],
  back: [
    L('none', 1, '🚫', 'Нищо', 'Nothing'), L('cape', 25, '🦸', 'Наметало', 'Cape'), L('backpack', 39, '🎒', 'Раница', 'Backpack'),
    L('angel', 50, '👼', 'Ангелски криле', 'Angel wings'), L('guitar', 55, '🎸', 'Китара', 'Guitar'), L('bat', 65, '🦇', 'Прилепови криле', 'Bat wings'),
    L('quiver', 72, '🏹', 'Колчан', 'Quiver'), L('butterfly', 77, '🦋', 'Крилца на пеперуда', 'Butterfly wings'), L('jetpack', 80, '🚀', 'Реактивна раница', 'Jetpack'),
    L('sword', 84, '🗡️', 'Катана', 'Katana'), L('phoenix', 95, '🔥', 'Криле на феникс', 'Phoenix wings'),
  ],
  outfit: [
    L('own', 1, '👕', 'Собствен', 'Own colours'), L('fire', 29, '🔥', 'Огнен', 'Fire'), L('ocean', 38, '🌊', 'Океан', 'Ocean'),
    L('forest', 46, '🌲', 'Горски', 'Forest'), L('candy', 54, '🍬', 'Бонбонен', 'Candy'), L('gold', 60, '🏆', 'Златен', 'Gold'),
    L('royal', 66, '👑', 'Кралски', 'Royal'), L('shadow', 74, '🌑', 'Сянка', 'Shadow'), L('snow', 81, '⛄', 'Снежен', 'Snow'),
    L('neon', 91, '💡', 'Неонов', 'Neon'), L('cosmic', 100, '🌌', 'Космически', 'Cosmic'),
  ],
  cheer: [
    L('hop', 1, '🙌', 'Скок от радост', 'Happy hops'), L('dance', 37, '💃', 'Танц', 'Dance'), L('flex', 47, '💪', 'Мускули', 'Flex'),
    L('bow', 57, '🙇', 'Поклон', 'Bow'), L('spin', 69, '🌀', 'Пирует', 'Spin'), L('flip', 82, '🤸', 'Салто', 'Backflip'),
    L('mega', 90, '🎆', 'Мега заря', 'Mega fireworks'),
  ],
  tag: [
    L('plain', 1, '🏷️', 'Обикновена', 'Plain'), L('silver', 10, '🥈', 'Сребърна', 'Silver'), L('gold', 20, '🥇', 'Златна', 'Gold'),
    L('diamond', 30, '💎', 'Диамантена', 'Diamond'), L('ruby', 44, '❤️', 'Рубинена', 'Ruby'), L('legend', 45, '🌟', 'Легендарна', 'Legendary'),
    L('emerald', 61, '💚', 'Изумрудена', 'Emerald'), L('fire', 89, '🔥', 'Огнена', 'Fiery'), L('cosmic', 99, '🌌', 'Космическа', 'Cosmic'),
  ],
};
export const KINDS = ['hat', 'outfit', 'back', 'trail', 'land', 'chute', 'wing', 'cheer', 'tag'];
export const DEFAULT_LOOK = { hat: 'none', outfit: 'own', back: 'none', trail: 'none', land: 'none', chute: 'classic', wing: 'para', cheer: 'hop', tag: 'plain' };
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
  candy: ['#ff8fc7', '#ffffff', '#8fe3ff', '#ffffff', '#fff08f', '#ffffff', '#b98fff', '#ffffff'],
  ocean: ['#04395e', '#0a7bb5', '#38c3e8', '#e8fbff', '#04395e', '#0a7bb5', '#38c3e8', '#e8fbff'],
  aurora: ['#0b1a2e', '#2bf5a5', '#0b1a2e', '#3dd8ff', '#0b1a2e', '#b65bff', '#0b1a2e', '#2bf5a5'],
  galaxy: ['#14062b', '#3b1670', '#7a2fb8', '#ff6bd6', '#14062b', '#3b1670', '#2a5bd6', '#9be7ff'],
  phoenix: ['#7a0d0d', '#d62a12', '#ff7a1a', '#ffc23d', '#fff2a8', '#ffc23d', '#ff7a1a', '#d62a12'],
  legend: ['#1a1408', '#f2c14e', '#1a1408', '#ffffff', '#1a1408', '#f2c14e', '#1a1408', '#ff4d6d'],
};

// The outfits: the colours of a hero's clothes (characters.js paints them,
// a: the main colour, b: the trim); the animals take the trim on their collar.
export const OUTFITS = {
  fire: { a: 0xc81e1e, b: 0xffb21a }, ocean: { a: 0x0e4d8c, b: 0x3fe0ff }, forest: { a: 0x2f5d2a, b: 0xb68a3c },
  candy: { a: 0xff7ab8, b: 0x7fe8d8 }, gold: { a: 0xd9a521, b: 0x2a2018, metal: true }, royal: { a: 0x4b1f86, b: 0xf2c14e },
  shadow: { a: 0x15161a, b: 0xb3122e }, snow: { a: 0xeef3f8, b: 0x6fc4ff }, neon: { a: 0x121418, b: 0x39ff8e, glow: true },
  cosmic: { a: 0x1b0f45, b: 0xff5bd8, glow: true, stars: true },
};

// ---------------------------------------------------------------- the profile
// Each hero has looks of their own: what is put on one hero stays with that
// hero. (Before, one look was shared by all: the hero chosen when this came
// in keeps it.)
const HERO_ID = /^[a-z][a-z0-9_]{1,19}$/;
export class Profile {
  /** hero: the hero whose looks are worn now (the one chosen; on the hero screen, the one shown) */
  constructor(store, hero = 'alex') {
    this.store = store;
    this.hero = hero;
    const p = store.load('profile', null) || {};
    this.xp = Math.max(0, Math.round(+p.xp || 0));
    this.seenLv = Math.max(1, Math.round(+p.seenLv || 1));   // the level whose unlocks the player has seen
    this.looks = {};
    this.readLooks(p);
    this.dirty = false;
  }
  readLooks(p) {
    const lv = this.lv;
    if (p.looks && typeof p.looks === 'object') {
      for (const [h, l] of Object.entries(p.looks)) if (HERO_ID.test(h)) this.looks[h] = cleanLook(l, lv);
    } else if (p.look && !this.looks[this.hero]) {
      this.looks[this.hero] = cleanLook(p.look, lv);   // the one look of before
    }
  }
  /** the looks of the hero worn now (changed in place by wear) */
  get look() { return this.looks[this.hero] || (this.looks[this.hero] = { ...DEFAULT_LOOK }); }
  /** a hero's looks */
  lookOf(hero) { return this.looks[hero] ? { ...this.looks[hero] } : { ...DEFAULT_LOOK }; }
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
  save() {
    // (only the heroes dressed up; "look": the one worn now, for older versions of the game)
    const looks = {};
    for (const [h, l] of Object.entries(this.looks)) if (KINDS.some((k) => l[k] !== DEFAULT_LOOK[k])) looks[h] = l;
    this.store.save('profile', { xp: this.xp, look: this.look, looks, seenLv: this.seenLv });
    this.dirty = false;
  }
  /** read again (the account brought more from the cloud) */
  reload() {
    const p = this.store.load('profile', null) || {};
    this.xp = Math.max(this.xp, Math.round(+p.xp || 0));
    this.seenLv = Math.max(1, Math.round(+p.seenLv || 1));
    if (p.looks && typeof p.looks === 'object') this.looks = {};
    this.readLooks(p);
    this.dirty = false;
  }
}

// The hats are modelled (art/sculta/looks/, packed by tools/models.mjs into
// src/looks/looksModels.js) for a "unit head": the head is a circle of radius
// 1 at the hat line (y 0), its top about 0.95 above it, the front +z. Each is
// fitted to the hero's own head when worn (headFit below).
const mat = (color, rough = 0.6, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
const glow = (color, k = 1.6) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: k, roughness: 0.4 });
// the modelled materials: "kind::rrggbb" -> [roughness, metalness]
const KIND = {
  cloth: [0.82, 0], cord: [0.7, 0], strap: [0.75, 0], wool: [0.95, 0], fur: [1, 0], paper: [0.62, 0], felt: [0.9, 0], leather: [0.5, 0], plastic: [0.38, 0.1],
  metal: [0.32, 0.85], gold: [0.24, 0.95], gem: [0.12, 0.1], pearl: [0.3, 0], velvet: [0.88, 0], horn: [0.55, 0], char: [0.8, 0.2], leaf: [0.6, 0],
};
function lookMat(key) {
  const [kind, hex] = key.split('::'), c = parseInt(hex, 16);
  if (kind === 'glow') return glow(c, 2.0);
  const [r, m] = KIND[kind] || [0.6, 0];
  return mat(c, r, m);
}
/** a modelled look as one mesh: the materials' colour, roughness, metalness and glow
 *  ride on the vertices of one material (the heroes' own, characters.js), so
 *  a hat or a thing on the back is one draw (and one more for its shadow), not
 *  one for each of its materials */
const _merged = new Map();
export function lookMerged(name, set = LOOKS_MODELS) {
  const key = (set === LOOKS_MODELS ? 'l:' : 'b:') + name;
  let geo = _merged.get(key);
  if (!geo) {
    const geos = modelParts(set[name], () => [1, 1]).map((q) => {
      const m = lookMat(q.mat), g = new THREE.BufferGeometry();
      g.setAttribute('position', q.geo.getAttribute('position'));
      g.setAttribute('normal', q.geo.getAttribute('normal'));
      uberAttrs(g, m, 'std', g.getAttribute('position').count);
      m.dispose(); q.geo.dispose();
      return g;
    });
    geo = mergeVertices(mergeGeometries(geos));
    geos.forEach((g) => g.dispose());
    _merged.set(key, geo);
  }
  // (a copy for each wearer: the cape's is bent every frame, and a hat taken
  // off gives its geometry back)
  return new THREE.Mesh(geo.clone(), uberMaterial('std'));
}

/** a hat for the unit head (y up, z forward); null for none */
export function makeHat(id) {
  const g = new THREE.Group();
  g.userData.anim = null;
  switch (id) {
    case 'cap': case 'beanie': case 'phones': case 'cowboy': case 'tophat': case 'viking': case 'crown':
    case 'pirate': case 'chef': case 'sombrero': case 'grad': case 'bunny': case 'tiara': case 'jester':
    case 'antlers': case 'wizard': case 'samurai': case 'dragon':
      g.add(lookMerged(id));
      break;
    case 'propeller': {
      g.add(lookMerged('propeller'));
      const p = lookMerged('propblade');
      p.position.y = 1.29; p.userData.fit = 'move';
      g.add(p);
      g.userData.anim = (t) => { p.rotation.y = t * 14; };
      break;
    }
    case 'party': {
      const m = lookMerged('party');
      m.rotation.z = -0.16; m.position.x = 0.12;
      g.userData.onTop = [m];
      g.add(m);
      break;
    }
    case 'flame': {
      g.add(lookMerged('flame'));
      const tips = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, tip = lookMerged('flametip');
        tip.position.set(Math.sin(a) * 1.0, 0.6, Math.cos(a) * 1.0);
        tip.rotation.set(Math.cos(a) * -0.18, a, Math.sin(a) * 0.18);
        tip.userData.fit = 'move';
        g.add(tip); tips.push(tip);
      }
      g.userData.anim = (t) => tips.forEach((o, i) => { o.scale.set(1, 0.72 + 0.4 * Math.abs(Math.sin(t * 9 + i * 1.7)), 1); });
      break;
    }
    case 'halo': {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.1, 12, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe68a }));
      const soft = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.26, 10, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe68a, transparent: true, opacity: 0.22, depthWrite: false }));
      // (level, also over an animal's pitched head: wearHat)
      const lv = new THREE.Group();
      ring.add(soft); lv.add(ring); g.add(lv);
      g.userData.level = lv;
      lv.userData.fit = ring.userData.fit = soft.userData.fit = 'free';
      g.userData.y = 0;
      g.userData.anim = (t) => { ring.position.y = 1.55 + g.userData.y + Math.sin(t * 2.2) * 0.08; ring.rotation.y = t * 0.6; };
      g.userData.anim(0);
      break;
    }
    default: return null;
  }
  return g;
}

// Each hero's hat line (in the head's frame, metres up), and a tilt for the
// animals, who carry their heads pitched forward; zmax leaves the snout out,
// ymax the horns.
// The rest is measured on the hero's own head (hair and all): where the head
// is at and above that line, how wide, how deep and how high.
const HAT_AT = {
  alex: { line: 0.14 }, mira: { line: 0.14 }, ivo: { line: 0.135 }, shade: { line: 0.135 }, spark: { line: 0.13 }, sheriff: { line: 0.135 },
  orbit: { line: 0.17 }, pincho: { line: 0.06, rx: 0.3, zmax: 0.045, s: 1.12 }, panther: { line: 0.06, rx: 0.3, zmax: 0.04 },
  fox: { line: 0.057, rx: 0.3, zmax: 0.045, s: 1.12 }, squirrel: { line: 0.055, rx: 0.25, zmax: 0.04 },
  dragon: { line: 0.075, rx: 0.3, zmax: 0.03, ymax: 0.095 }, frog: { line: 0.05, rx: 0.0, zmax: 0.06, s: 0.7, dz: -0.03 },
};
/** where the hero's head is, above the hat line (cached on the rig) */
function headFit(rig, heroId) {
  if (rig.hatFit && rig.hatFit.id === heroId) return rig.hatFit;
  const a = HAT_AT[heroId] || HAT_AT.alex, t = a.rx || 0, ct = Math.cos(t), st = Math.sin(t);
  const head = rig.head, v = new THREE.Vector3();
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, top = -Infinity;
  const pts = [], low = [], near = [];
  const take = (x, y, z) => {
    if (a.ymax != null && y > a.ymax) return;   // (the dragon's horns: through the hat, not under it)
    // into the hat's frame (tilted with it)
    const yy = y * ct + z * st, zz = -y * st + z * ct;
    if (a.zmax != null && zz > a.zmax) return;
    if (yy > a.line - 0.2) near.push(x, yy, zz);
    if (yy < a.line) { if (yy > a.line - 0.16) low.push(x, yy); return; }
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
  // The hats are made for a unit head: a band of radius 1 at y 0 and a dome
  // about 1 high over it. Snug, not grown evenly: the band as wide and deep as
  // the head (a little more at the corners, a head being squarer than an egg),
  // then the dome as high as the head and hair under it need.
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2 + (a.dz || 0), h = top - a.line, M = 1.04;
  let sx = ((x1 - x0) / 2) * M, sz = ((z1 - z0) / 2) * M, kh = 1;
  for (let i = 0; i < pts.length; i += 3) {
    if (pts[i + 1] - a.line > h * 0.4) continue;
    const nx = (pts[i] - cx) / sx, nz = (pts[i + 2] - cz) / sz;
    kh = Math.max(kh, Math.sqrt(nx * nx + nz * nz));
  }
  kh = Math.min(kh, 1.1); sx *= kh; sz *= kh;
  // (a flat head (the animals') still gets a hat's round dome; a tuft of hair
  // right at the brim (Alex's quiff) may peek out from under it)
  const sy0 = Math.max(h * M, ((sx + sz) / 2) * 0.9);
  let sy = sy0;
  for (let i = 0; i < pts.length; i += 3) {
    const nx = (pts[i] - cx) / sx, nz = (pts[i + 2] - cz) / sz, q = 1 - nx * nx - nz * nz;
    if (q > 0.05) sy = Math.max(sy, ((pts[i + 1] - a.line) * 1.02) / Math.sqrt(q));
  }
  sy = Math.min(sy, sy0 * 1.12);
  const s = a.s || 1;
  // the top of the head in the middle (in the dome's unit): what sits on top
  // (a party hat, a halo above it) sits on that, not on the dome
  let topC = 0;
  for (let i = 0; i < pts.length; i += 3) {
    const nx = (pts[i] - cx) / sx, nz = (pts[i + 2] - cz) / sz;
    if (nx * nx + nz * nz < 0.4) topC = Math.max(topC, (pts[i + 1] - a.line) / sy);
  }
  // the headphones' cushions (x 0.96, at y -0.2 to -0.9) on the sides of the
  // head, as wide as it is there, not as the hat line
  // and the band down on the top of a flat head (not on the dome)
  const phY = sy * s * Math.min(1, Math.max(0.75, (topC || 0.96) / 0.96 + 0.04));
  let ear = 0;
  for (let i = 0; i < low.length; i += 2) if (Math.abs(low[i + 1] - (a.line - 0.55 * phY)) < 0.012) ear = Math.max(ear, Math.abs(low[i] - cx));
  // back into the head's frame
  const pos = new THREE.Vector3(cx, a.line * ct - cz * st, a.line * st + cz * ct);
  // (the head about the band's centre, for snug())
  const P = new Float32Array(near.length);
  for (let i = 0; i < near.length; i += 3) { P[i] = near[i] - cx; P[i + 1] = near[i + 1] - a.line; P[i + 2] = near[i + 2] - cz; }
  rig.hatFit = { id: heroId, pos, scale: new THREE.Vector3(sx * s, sy * s, sz * s), rx: t, ear: ear ? (ear + 0.004) / 0.96 : sx * s, phY, near: P, topC: topC || 0.96 };
  return rig.hatFit;
}

// The dome is an egg and a head (with its hair) is not: where the head reaches
// past the hat (a quiff, a square crown, a cheek under a helmet's guard) the
// hat gives way, by as much as the head needs in that direction and smoothly
// around it, so it looks worn over it, not dented. A grid of how far the head
// reaches (in the hat's unit space, by direction from the band's centre),
// widened and blurred; then each point of the hat out along its direction by
// that much (by a share of it near the centre, the whole of it further out, so
// a brim or a top hat's crown moves without growing); the parts that move (a
// propeller's blade, the flames) moved whole.
const SN_A = 32, SN_E = 16, SN_E0 = -0.8, SN_E1 = 1;
const _snG = new Float32Array(SN_A * SN_E), _snL = new Float32Array(SN_A * SN_E), _snD = new Float32Array(SN_A * SN_E);
function snCell(x, y, z) {
  const r = Math.hypot(x, y, z);
  return [r, (Math.atan2(x, z) / (2 * Math.PI) + 0.5) * SN_A, ((y / r - SN_E0) / (SN_E1 - SN_E0)) * SN_E];
}
function snPass(src, dst, op, da, de) {
  for (let e = 0; e < SN_E; e++) for (let a = 0; a < SN_A; a++) {
    const at = (k) => {
      const ee = Math.min(SN_E - 1, Math.max(0, e + k * de));
      return src[ee * SN_A + ((a + k * da + SN_A) % SN_A)];
    };
    const l = at(-1), c = at(0), r = at(1);
    dst[e * SN_A + a] = op ? Math.max(l, c, r) : (l + 2 * c + r) / 4;
  }
}
function snug(hat, f) {
  // two grids: the head above the band (for the hat), and all of it (for what
  // hangs below the band: headphones, a helmet's guards; the band itself must
  // not flare out over a head wider below it)
  const sc = hat.scale, P = f.near, g = _snG, L = _snL, d = _snD;
  g.fill(0); L.fill(0);
  let any = false;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i] / sc.x, z = P[i + 2] / sc.z;
    // (only the head under the hat: a small hat on a big head (the frog's)
    // sits on it, it does not swell to cover the rest)
    if (x * x + z * z > 1.44) continue;
    const [r, fa, fe] = snCell(x, P[i + 1] / sc.y, z);
    if (r < 0.5 || fe < 0) continue;
    const k = Math.min(SN_E - 1, fe | 0) * SN_A + ((fa | 0) % SN_A), need = r * 1.05 - 1;
    if (need > L[k]) { L[k] = need; any = true; }
    if (P[i + 1] >= 0 && need > g[k]) g[k] = need;
  }
  if (!any) return;
  // widened two cells each way, then blurred twice (the peaks kept, the edges soft)
  for (const G of [g, L]) {
    for (let i = 0; i < 2; i++) { snPass(G, d, 1, 1, 0); snPass(d, G, 1, 0, 1); }
    for (let i = 0; i < 2; i++) { snPass(G, d, 0, 1, 0); snPass(d, G, 0, 0, 1); }
  }
  const look = (G, a0, ta, e0, te) => {
    const A0 = (a0 + SN_A) % SN_A, A1 = (a0 + 1) % SN_A;
    return (G[e0 * SN_A + A0] * (1 - ta) + G[e0 * SN_A + A1] * ta) * (1 - te) + (G[(e0 + 1) * SN_A + A0] * (1 - ta) + G[(e0 + 1) * SN_A + A1] * ta) * te;
  };
  const at = (x, y, z) => {
    const [r, fa, fe] = snCell(x, y, z);
    if (!(r > 1e-6)) return 0;
    const a0 = Math.floor(fa - 0.5), ta = fa - 0.5 - a0, ef = Math.min(Math.max(fe - 0.5, 0), SN_E - 1), e0 = Math.min(ef | 0, SN_E - 2), te = ef - e0;
    let n = look(g, a0, ta, e0, te);
    if (y < 0) { const w = Math.min(1, -y / 0.15); n = n * (1 - w) + look(L, a0, ta, e0, te) * w; }
    return n > 0 ? (n * Math.min(r, 1)) / r : 0;   // (as a share of r)
  };
  const v = new THREE.Vector3(), m = new THREE.Matrix4(), mi = new THREE.Matrix4();
  hat.traverse((o) => {
    if (o === hat || o.userData.fit === 'free') return;
    // (the part's place in the hat's own frame)
    m.identity();
    for (let p = o; p && p !== hat; p = p.parent) { p.updateMatrix(); m.premultiply(p.matrix); }
    if (o.userData.fit === 'move') {
      v.setFromMatrixPosition(m);
      o.position.multiplyScalar(1 + at(v.x, v.y, v.z));
      return;
    }
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    mi.copy(m).invert();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      v.multiplyScalar(1 + at(v.x, v.y, v.z)).applyMatrix4(mi);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    o.geometry.computeBoundingSphere();
  });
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
  view.hatRig = rig;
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
  if (id === 'phones') { h.scale.x = f.ear; h.scale.y = f.phY; }
  h.rotation.x = f.rx;
  // (made for a round head's top at 0.96: down onto a flat one)
  const dy = Math.min(0, f.topC - 0.96);
  if (h.userData.onTop) for (const m of h.userData.onTop) m.position.y += dy;
  if (h.userData.y != null) { h.userData.y = dy; h.userData.anim(0); }
  if (h.userData.level) h.userData.level.rotation.x = -f.rx;
  snug(h, f);
  if (view.ghostMat) h.traverse((o) => { if (o.isMesh) { o.material.dispose(); o.material = view.ghostMat; } });
  rig.head.add(h);
  view.hatObj = h;
  if (view.castsShadow) h.traverse((o) => { if (o.isMesh) o.castShadow = true; });
}
/** keep the hat (and the thing on the back) on after the hero changed
 *  (setHero builds a new body), and move them */
export function keepHat(view, time) {
  if (view.hatId && view.hatId !== 'none' && (view.hatHero !== view.heroId || view.hatRig !== view.rig)) wearHat(view, view.hatId);
  const h = view.hatObj;
  if (h && h.userData.anim) h.userData.anim(time);
  if (view.backId && view.backId !== 'none' && view.backRig !== view.rig) wearBack(view, view.backId);
  const b = view.backObj;
  if (b && b.userData.anim) b.userData.anim(time, view);
}
function dropObj(o) {
  if (!o) return;
  o.parent && o.parent.remove(o);
  o.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
}

/** a hero's clothes in an outfit's colours (characters.js paints them as the
 *  body is built: a new body, then the hat and the back again) */
export function wearOutfit(view, id) {
  const o = OUTFITS[id] ? id : 'own';
  if ((view.outfit || 'own') === o) return;
  view.outfit = o;
  if (view.rig && view.heroId) {
    const hat = view.hatId, back = view.backId;
    view.setHero(view.heroId);
    if (hat) wearHat(view, hat);
    if (back) wearBack(view, back);
  }
}

// ---------------------------------------------------------------- on the back
// Modelled (art/sculta/back/, src/back/backModels.js) in metres for a person's
// back: x across, y up, -z away from the back, the origin on the back between
// the shoulder blades. A wing is one side (the right), the left its mirror; on
// the animals the wings stand up from the back and the rest lies along it.
const WINGS = { angel: 'angelwing', bat: 'batwing', butterfly: 'butterfly', phoenix: 'phoenixwing' };
const backMesh = (name) => lookMerged(name, BACK_MODELS);
export function makeBack(id) {
  const g = new THREE.Group();
  g.userData.anim = null;
  g.userData.up = !!WINGS[id];
  if (WINGS[id]) {
    const piv = [];
    for (const sx of [1, -1]) {
      const side = new THREE.Group(), p = new THREE.Group();
      side.scale.x = sx; side.position.x = 0.05 * sx;
      p.add(backMesh(WINGS[id]));
      side.add(p); g.add(side); piv.push(p);
    }
    const fast = id === 'butterfly' ? 2.2 : 1;
    let ph = 0, last = 0;
    g.userData.anim = (t, v) => {
      const air = v && v.airNow ? 1 : 0, dt = Math.min(0.1, Math.max(0, t - last));
      last = t;
      ph += dt * fast * (air ? 9 : 2.2);
      const a = (air ? 0.12 : 0.32) + (air ? 0.38 : 0.1) * Math.sin(ph);
      for (const p of piv) p.rotation.y = a;
    };
    return g;
  }
  switch (id) {
    case 'cape': {
      const m = backMesh('cape');
      g.add(m);
      const parts = [];
      m.traverse((o) => { if (o.isMesh) parts.push({ a: o.geometry.attributes.position, b: o.geometry.attributes.position.array.slice() }); });
      let k = 0, last = 0;
      g.userData.anim = (t, v) => {
        const dt = Math.min(0.1, Math.max(0, t - last));
        last = t;
        const want = v ? Math.min(1, (v.speedNow || 0) / 6) * 0.85 + (v.airNow ? 0.35 : 0) : 0;
        k += (want - k) * Math.min(1, dt * 4);
        const flat = g.userData.flat;
        for (const { a, b } of parts) {
          for (let i = 0; i < a.count; i++) {
            const y = b[i * 3 + 1], z = b[i * 3 + 2], d = Math.max(0, 0.14 - y);
            const f = (flat ? 0.04 : 0.12 + k * (0.35 + 0.9 * d)) * d + 0.025 * d * Math.sin(t * (3 + 6 * k) - d * 6);
            a.array[i * 3 + 1] = y + d * (1 - Math.cos(f)) * 0.9;
            a.array[i * 3 + 2] = z - Math.sin(f) * d * 1.2;
          }
          a.needsUpdate = true;
        }
      };
      break;
    }
    case 'jetpack': {
      g.add(backMesh('jetpack'));
      const fl = [];
      for (const sx of [-1, 1]) {
        const f = backMesh('jetflame');
        f.position.set(sx * 0.095, -0.26, -0.13);
        g.add(f); fl.push(f);
      }
      let k = 0, last = 0;
      g.userData.anim = (t, v) => {
        const dt = Math.min(0.1, Math.max(0, t - last));
        last = t;
        k += ((v && v.airNow ? 1 : 0.12) - k) * Math.min(1, dt * 8);
        fl.forEach((f, i) => { const s = k * (0.85 + 0.25 * Math.sin(t * 37 + i * 2)); f.scale.set(0.8 + 0.3 * k, Math.max(0.01, s), 0.8 + 0.3 * k); f.visible = k > 0.05; });
      };
      break;
    }
    case 'backpack': case 'guitar': case 'quiver': case 'sword':
      g.add(backMesh(id));
      break;
    default: return null;
  }
  return g;
}
// where the back is: on a person between the shoulder blades (measured on the
// hero's own body and clothes), on an animal on top of the body
const BACK_S = { pincho: 0.55, panther: 0.5, fox: 0.55, squirrel: 0.45, dragon: 0.58, frog: 0.5 };   // the size of a thing on an animal's back
function backFit(rig, heroId) {
  if (rig.backFit && rig.backFit.id === heroId) return rig.backFit;
  const quad = !!rig.quad, bone = quad ? rig.body : rig.spine;
  let zMin = Infinity, yMax = -Infinity, z0 = Infinity, z1 = -Infinity;
  const v = new THREE.Vector3();
  const take = (x, y, z) => {
    if (quad) { if (Math.abs(x) < 0.04) { yMax = Math.max(yMax, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } }
    else if (Math.abs(x) < 0.09 && y > 0.17 && y < 0.33) zMin = Math.min(zMin, z);
  };
  rig.root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const p = o.geometry.attributes.position;
    if (o.isSkinnedMesh) {
      const si = o.geometry.attributes.skinIndex, k = o.skeleton.bones.indexOf(bone);
      if (k < 0 || !si) return;
      for (let i = 0; i < p.count; i++) if (si.getX(i) === k) take(p.getX(i), p.getY(i), p.getZ(i));
    } else if (o.parent === bone) {
      o.updateMatrix();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrix); take(v.x, v.y, v.z); }
    }
  });
  const s = quad ? (BACK_S[heroId] || 0.55) : 1;
  // on an animal: the middle of its back (between the withers and the croup, as the cape)
  let qz = z0 < z1 ? z0 + (z1 - z0) * 0.55 : 0, qy = yMax > -1e9 ? yMax : 0.1;
  if (quad && QCAPE[heroId]) {
    const cf = QCAPE[heroId], top = trunkR(trunkOf(rig, heroId), cf.yc, (cf.zf + cf.zr) / 2, 0);
    if (top != null) { qz = (cf.zf + cf.zr) / 2; qy = cf.yc + top; }
  }
  rig.backFit = quad
    ? { id: heroId, pos: new THREE.Vector3(0, qy - 0.005, qz), s, quad }
    : { id: heroId, pos: new THREE.Vector3(0, 0.25, (zMin < 1e9 ? zMin : -0.12) + 0.006), s, quad };
  return rig.backFit;
}
// An animal's cape, cut to its own back: a cloth laid over the trunk from the
// withers to the croup (in front of the tail, so the tail stays out over it),
// following the back and hanging a little down the flanks, a gold cord along
// the neckline and two clasps at the shoulders. Measured once per animal by
// casting rays at the trunk (its triangles on the body bone), in the body's
// own space, so the cape rides the body as it trots and tilts.
const QCAPE = {
  pincho: { zf: 0.185, zr: -0.215, yc: 0.0 }, panther: { zf: 0.19, zr: -0.205, yc: 0.0 }, fox: { zf: 0.185, zr: -0.22, yc: 0.0 },
  squirrel: { zf: 0.13, zr: -0.13, yc: 0.0 }, dragon: { zf: 0.19, zr: -0.22, yc: 0.0 }, frog: { zf: 0.1, zr: -0.12, yc: 0.0 },
};
const _qcape = new Map();
// the trunk of an animal: its triangles that all ride the body bone, as one
// mesh in the body's own space to cast rays at (built once per animal)
const _trunk = new Map();
function trunkOf(rig, heroId) {
  if (_trunk.has(heroId)) return _trunk.get(heroId);
  const tri = [];
  rig.root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const k = o.skeleton.bones.indexOf(rig.body), g = o.geometry;
    if (k < 0 || !g.attributes.skinIndex) return;
    const p = g.attributes.position, si = g.attributes.skinIndex, ix = g.index;
    const n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
      if (si.getX(a) !== k || si.getX(b) !== k || si.getX(c) !== k) continue;
      for (const v of [a, b, c]) tri.push(p.getX(v), p.getY(v), p.getZ(v));
    }
  });
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  const trunk = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  trunk.updateMatrixWorld(true);
  _trunk.set(heroId, trunk);
  return trunk;
}
// how far the coat is from the trunk's axis (y = yc) at z, at the angle a from
// straight up towards +x; null where the ray finds nothing
const _tray = new THREE.Raycaster(), _to = new THREE.Vector3(), _td = new THREE.Vector3();
function trunkR(trunk, yc, z, a) {
  _to.set(Math.sin(a) * 0.6, yc + Math.cos(a) * 0.6, z);
  _td.set(-Math.sin(a), -Math.cos(a), 0);
  _tray.set(_to, _td); _tray.far = 0.6;
  const h = _tray.intersectObject(trunk, false)[0];
  return h ? 0.6 - h.distance : null;
}
function quadCapeGeo(rig, heroId) {
  if (_qcape.has(heroId)) return _qcape.get(heroId);
  const cf = QCAPE[heroId] || QCAPE.pincho;
  const trunk = trunkOf(rig, heroId);
  // rows from the withers back, columns over the back; a cape, not a coat: tied
  // narrow at the neck (+-52 deg), spreading wider towards the hem (+-86 deg)
  const NZ = 11, NA = 13, angA = (t) => 0.9 + 0.6 * t;
  const ang = (i, j) => { const A = angA(i / (NZ - 1)); return -A + (2 * A * j) / (NA - 1); };
  // how far the cloth stands off the coat: close at the neck, then more and more
  // air under it towards the back and down the sides, and soft folds in it
  const off = (t, a) => 0.009 + 0.042 * t ** 1.2 + 0.03 * t * Math.abs(Math.sin(a)) + 0.007 * t * Math.sin(a * 7 + 1);
  // radius from the trunk's axis for each row and column (a miss: none yet)
  const R = [];
  for (let i = 0; i < NZ; i++) {
    const z = cf.zf + (cf.zr - cf.zf) * (i / (NZ - 1)), row = [];
    for (let j = 0; j < NA; j++) row.push(trunkR(trunk, cf.yc, z, ang(i, j)));
    R.push(row);
  }
  // fill the misses from the neighbours (or a plain oval), then drape: cloth
  // bridges the dips of the coat instead of sinking into them
  for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) {
    if (R[i][j] != null) continue;
    const near = [R[i - 1] && R[i - 1][j], R[i + 1] && R[i + 1][j], R[i][j - 1], R[i][j + 1]].filter((v) => v != null);
    R[i][j] = near.length ? near.reduce((x, y) => x + y, 0) / near.length : 0.09;
  }
  for (let it = 0; it < 12; it++) {
    for (let i = 1; i < NZ - 1; i++) for (let j = 0; j < NA; j++) R[i][j] = Math.max(R[i][j], (R[i - 1][j] + R[i + 1][j]) / 2);
    for (let i = 0; i < NZ; i++) for (let j = 1; j < NA - 1; j++) R[i][j] = Math.max(R[i][j], (R[i][j - 1] + R[i][j + 1]) / 2);
  }
  // the grid: NA columns over the back and a hem on each side that hangs straight down
  const NC = NA + 2, out = [], tv = [], sv = [];
  for (let i = 0; i < NZ; i++) {
    const t = i / (NZ - 1), z = cf.zf + (cf.zr - cf.zf) * t;
    const rowPts = [];
    for (let j = 0; j < NA; j++) {
      const a = ang(i, j), r = R[i][j] + off(t, a);
      // a rounded hem at the back: the middle reaches a little farther over the croup
      rowPts.push([Math.sin(a) * r, cf.yc + Math.cos(a) * r, z - 0.024 * t ** 4 * Math.cos(a) ** 2]);
    }
    // the hems: longer and flaring out towards the back
    const L = rowPts[0], Rr = rowPts[NA - 1], drop = 0.015 + 0.035 * t, flare = 0.006 + 0.03 * t;
    const hemL = [L[0] - flare, L[1] - drop, L[2]], hemR = [Rr[0] + flare, Rr[1] - drop, Rr[2]];
    [hemL, ...rowPts, hemR].forEach((q, j) => { out.push(q); tv.push(t); sv.push(j === 0 ? -1.5 : j === NC - 1 ? 1.5 : -1 + (2 * (j - 1)) / (NA - 1)); });
  }
  // two layers (the inner one a little in, facing the coat) and the rims between them
  const pos = [], tt = [], ss = [], idx = [];
  const center = (q) => [0, cf.yc, q[2]];
  const push = (q, t, sd, inner) => {
    let x = q[0], y = q[1], z = q[2];
    if (inner) { const c = center(q), dx = x - c[0], dy = y - c[1], l = Math.hypot(dx, dy) || 1; x -= (dx / l) * 0.006; y -= (dy / l) * 0.006; }
    pos.push(x, y, z); tt.push(t); ss.push(sd);
  };
  for (const inner of [false, true]) for (let v = 0; v < out.length; v++) push(out[v], tv[v], sv[v], inner);
  const N = out.length, at = (i, j, l) => l * N + i * NC + j;
  for (let i = 0; i < NZ - 1; i++) for (let j = 0; j < NC - 1; j++) {
    const a = at(i, j, 0), b = at(i, j + 1, 0), c = at(i + 1, j, 0), e = at(i + 1, j + 1, 0);
    idx.push(a, c, b, b, c, e);                       // outside, facing away from the coat
    idx.push(a + N, b + N, c + N, b + N, e + N, c + N); // inside
  }
  const rim = (p0, p1) => { idx.push(p0, p1, p0 + N, p1, p1 + N, p0 + N); };
  for (let j = 0; j < NC - 1; j++) { rim(at(0, j + 1, 0), at(0, j, 0)); rim(at(NZ - 1, j, 0), at(NZ - 1, j + 1, 0)); }
  for (let i = 0; i < NZ - 1; i++) { rim(at(i, 0, 0), at(i + 1, 0, 0)); rim(at(i + 1, NC - 1, 0), at(i, NC - 1, 0)); }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cloth.setAttribute('aT', new THREE.Float32BufferAttribute(tt, 1));
  cloth.setAttribute('aS', new THREE.Float32BufferAttribute(ss, 1));
  cloth.setIndex(idx);
  cloth.computeVertexNormals();
  const vel = lookMat('velvet::b3122e');
  uberAttrs(cloth, vel, 'std', cloth.getAttribute('position').count); vel.dispose();
  // the gold cord along the neckline and the clasps at its ends
  const front = [];
  for (let j = 0; j < NC; j++) { const q = out[j]; front.push(new THREE.Vector3(q[0], q[1] + 0.002, q[2] + 0.002)); }
  const cord = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(front), 20, 0.0075, 5, false);
  const gold = lookMat('gold::f2c14e');
  const golds = [cord];
  for (const q of [front[0], front[NC - 1]]) golds.push(new THREE.SphereGeometry(0.014, 8, 6).translate(q.x, q.y, q.z));
  const gg = mergeGeometries(golds.map((g) => g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g).map((g) => { g.deleteAttribute('uv'); return g; }));
  golds.forEach((g) => g.dispose());
  const gn = gg.getAttribute('position').count;
  uberAttrs(gg, gold, 'std', gn); gold.dispose();
  gg.setAttribute('aT', new THREE.Float32BufferAttribute(new Float32Array(gn), 1));
  gg.setAttribute('aS', new THREE.Float32BufferAttribute(new Float32Array(gn), 1));
  const geo = mergeGeometries([cloth.index ? cloth.toNonIndexed() : cloth, gg]);
  cloth.dispose(); gg.dispose();
  _qcape.set(heroId, geo);
  return geo;
}
function quadCape(rig, heroId) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(quadCapeGeo(rig, heroId).clone(), uberMaterial('std'));
  g.add(m);
  g.userData.fitted = true;
  const a = m.geometry.attributes.position, base = a.array.slice();
  const T = m.geometry.attributes.aT.array, S = m.geometry.attributes.aS.array;
  let k = 0, last = 0;
  // running or in the air: the back of the cape lifts and ripples, the hems swing out
  g.userData.anim = (t, v) => {
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    const want = v ? Math.min(1, (v.speedNow || 0) / 6) * 0.8 + (v.airNow ? 0.4 : 0) : 0;
    k += (want - k) * Math.min(1, dt * 4);
    const w = t * (3 + 6 * k);
    for (let i = 0; i < a.count; i++) {
      const u = T[i];
      if (u === 0) continue;
      const sd = S[i], hem = Math.max(0, Math.abs(sd) - 1);
      const lift = u * u * (0.006 + 0.03 * k) + 0.004 * u * Math.sin(w - u * 5);
      a.array[i * 3] = base[i * 3] + Math.sign(sd) * hem * (0.004 + 0.012 * k) * (0.6 + 0.4 * Math.sin(w * 0.8 + u * 3));
      a.array[i * 3 + 1] = base[i * 3 + 1] + lift * (1 - 0.6 * Math.abs(Math.min(1, Math.abs(sd))));
      a.array[i * 3 + 2] = base[i * 3 + 2] - lift * 0.35;
    }
    a.needsUpdate = true;
  };
  return g;
}

// An animal's pack, fitted to its own trunk: the pack lies along the middle of
// the back, a pouch hangs from it down each flank (leaning on the coat), and
// two straps go round the chest and the belly just in front of and behind the
// pouches. (A person's backpack, laid flat, had its shoulder straps sticking
// out under it like legs.)
const PACK = { TH: 0.96, STRAP: 0.068, R0: 0.07, SINK: 0.012 };
const _qstrap = new Map();
function quadPack(rig, heroId) {
  const cf = QCAPE[heroId] || QCAPE.pincho, trunk = trunkOf(rig, heroId);
  const zc = (cf.zf + cf.zr) / 2;
  const top = trunkR(trunk, cf.yc, zc, 0) ?? 0.08, flank = trunkR(trunk, cf.yc, zc, Math.PI / 2) ?? 0.08;
  const s = Math.min(1.15, Math.max(0.75, (top + flank) / 2 / PACK.R0));
  const g = new THREE.Group();
  g.userData.fitted = true; g.userData.anim = null;
  const pack = backMesh('packq');
  pack.scale.setScalar(s);
  pack.position.set(0, cf.yc + top - PACK.SINK * s, zc);
  g.add(pack);
  const r = trunkR(trunk, cf.yc, zc, PACK.TH) ?? flank;
  for (const sx of [1, -1]) {
    const side = new THREE.Group(), p = backMesh('packpouch');
    side.scale.x = sx;
    p.scale.setScalar(s);
    p.position.set(Math.sin(PACK.TH) * (r + 0.002), cf.yc + Math.cos(PACK.TH) * (r + 0.002), zc);
    p.rotation.z = Math.PI / 2 - PACK.TH;   // the pouch's back against the coat
    side.add(p); g.add(side);
  }
  // the straps: rings round the trunk, a little off the coat (one mesh)
  let geo = _qstrap.get(heroId);
  if (!geo) {
    const N = 28, rings = [];
    for (const dz of [-PACK.STRAP, PACK.STRAP]) {
      const z = zc + dz * s, rr = [];
      for (let i = 0; i < N; i++) rr.push(trunkR(trunk, cf.yc, z, (i / N) * Math.PI * 2));
      for (let i = 0; i < N; i++) if (rr[i] == null) rr[i] = rr.find((v) => v != null) ?? 0.08;
      const pts = rr.map((v, i) => { const a = (i / N) * Math.PI * 2, q = v + 0.004; return new THREE.Vector3(Math.sin(a) * q, cf.yc + Math.cos(a) * q, z); });
      const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), N * 2, 0.005 * s, 5, true);
      t.deleteAttribute('uv');
      rings.push(t.toNonIndexed()); t.dispose();
    }
    geo = mergeVertices(mergeGeometries(rings));
    rings.forEach((t) => t.dispose());
    const m = lookMat('strap::1d2026');
    uberAttrs(geo, m, 'std', geo.getAttribute('position').count); m.dispose();
    _qstrap.set(heroId, geo);
  }
  g.add(new THREE.Mesh(geo.clone(), uberMaterial('std')));
  return g;
}

/** put something on a hero's back (PlayerView); 'none' takes it off */
export function wearBack(view, id) {
  dropObj(view.backObj);
  view.backObj = null;
  view.backId = id;
  view.backRig = view.rig;
  const rig = view.rig;
  // the dragon's own wings fold away under anything worn on the back
  if (rig && rig.wings) for (const w of rig.wings) w.g.scale.setScalar(id && id !== 'none' ? 1e-4 : 1);
  if (!id || id === 'none' || !rig) return;
  const f = backFit(rig, view.heroId);
  const b = f.quad && id === 'cape' ? quadCape(rig, view.heroId) : f.quad && id === 'backpack' ? quadPack(rig, view.heroId) : makeBack(id);
  if (!b) return;
  if (!b.userData.fitted) {
    b.position.copy(f.pos);
    b.scale.setScalar(f.s);
    if (f.quad && !b.userData.up) { b.rotation.x = Math.PI / 2; b.userData.flat = true; }
  }
  (f.quad ? rig.body : rig.spine).add(b);
  if (view.ghostMat) b.traverse((o) => { if (o.isMesh) { o.material.dispose(); o.material = view.ghostMat; } });
  view.backObj = b;
  if (view.castsShadow) b.traverse((o) => { if (o.isMesh) o.castShadow = true; });
}

// ---------------------------------------------------------------- particles
// One pool of soft sprites for every trail and landing effect in the scene
// (one draw call), drawn from one small picture of 3 x 3 shapes: a dot, a
// star, a heart, a square, a leaf, a snowflake, a note, a butterfly and a
// flower.
function atlas() {
  const S = 64, cv = document.createElement('canvas');
  cv.width = cv.height = S * 3;
  const g = cv.getContext('2d');
  const at = (i, f) => { g.save(); g.translate((i % 3) * S + S / 2, Math.floor(i / 3) * S + S / 2); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; f(); g.restore(); };
  // 0: a soft dot
  at(0, () => {
    const r = g.createRadialGradient(0, 0, 1, 0, 0, S / 2 - 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.85)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(-S / 2, -S / 2, S, S);
  });
  // 1: a star
  at(1, () => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? 11 : 28; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); });
  // 2: a heart
  at(2, () => { g.translate(0, 4); g.beginPath(); g.moveTo(0, 20); g.bezierCurveTo(-30, -2, -20, -26, 0, -12); g.bezierCurveTo(20, -26, 30, -2, 0, 20); g.fill(); });
  // 3: a square (confetti, neon, pixels)
  at(3, () => g.fillRect(-18, -18, 36, 36));
  // 4: a leaf with its vein
  at(4, () => {
    g.rotate(-0.6); g.beginPath(); g.moveTo(0, -27); g.quadraticCurveTo(22, -6, 0, 27); g.quadraticCurveTo(-22, -6, 0, -27); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -20); g.lineTo(0, 22); g.stroke();
  });
  // 5: a snowflake
  at(5, () => {
    g.lineWidth = 4.5; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.save(); g.rotate((i / 6) * Math.PI * 2); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -26);
      g.moveTo(0, -15); g.lineTo(-8, -22); g.moveTo(0, -15); g.lineTo(8, -22); g.stroke(); g.restore();
    }
  });
  // 6: a music note
  at(6, () => {
    g.beginPath(); g.ellipse(-8, 16, 11, 8, -0.4, 0, Math.PI * 2); g.fill();
    g.fillRect(1, -24, 5, 40);
    g.beginPath(); g.moveTo(6, -24); g.quadraticCurveTo(22, -14, 16, 2); g.quadraticCurveTo(16, -10, 6, -12); g.fill();
  });
  // 7: a butterfly
  at(7, () => {
    for (const sx of [-1, 1]) {
      g.beginPath(); g.ellipse(sx * 13, -8, 13, 15, sx * 0.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(sx * 10, 13, 9, 10, -sx * 0.4, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'destination-out'; g.fillRect(-1.5, -22, 3, 44);
  });
  // 8: a flower with five petals
  at(8, () => {
    for (let i = 0; i < 5; i++) { g.save(); g.rotate((i / 5) * Math.PI * 2); g.beginPath(); g.ellipse(0, -14, 9, 14, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.lineWidth = 3; g.stroke();
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Sparkles {
  constructor(scene, max = 1000) {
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
          vOff = vec2(mod(cell, 3.0), 2.0 - floor(cell / 3.0)) / 3.0;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * uScale / max(0.1, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map;
        varying vec3 vC; varying float vA; varying vec2 vOff;
        void main() {
          vec2 uv = vOff + vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y) / 3.0;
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
const LEAVES = ['#5fae3a', '#8fcf4a', '#e0a53a', '#c8622a'];
const NOTES = ['#ffffff', '#ffe14d', '#7fe8ff', '#ff8fd0'];
const BUTTERFLY = ['#ff9a3d', '#5bb8ff', '#ffd84d', '#ff6bc1', '#b88cff'];
const PIXELS = ['#ff3b6b', '#ffd23f', '#3bff8a', '#3bc8ff', '#b85bff'];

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
      case 'leaves': fx.emit(x, y, z, rnd(-0.5, 0.5), rnd(-0.1, 0.3), rnd(-0.5, 0.5), rnd(0.7, 1.1), 0.17 * k, LEAVES[Math.floor(Math.random() * LEAVES.length)], 4, 0.9, 1.4); break;
      case 'snow': fx.emit(x, y, z, rnd(-0.3, 0.3), rnd(-0.2, 0.1), rnd(-0.3, 0.3), rnd(0.8, 1.2), 0.15 * k, Math.random() < 0.7 ? '#ffffff' : '#bfe6ff', 5, 0.5, 1.6); break;
      case 'notes': fx.emit(x, y, z, rnd(-0.3, 0.3), rnd(0.3, 0.8), rnd(-0.3, 0.3), rnd(0.6, 0.9), 0.18 * k, NOTES[Math.floor(Math.random() * NOTES.length)], 6, -0.2, 1.4); break;
      case 'butterfly': if (Math.random() < 0.55) fx.emit(x, y, z, rnd(-0.6, 0.6), rnd(0.1, 0.6), rnd(-0.6, 0.6), rnd(0.8, 1.2), 0.2 * k, BUTTERFLY[Math.floor(Math.random() * BUTTERFLY.length)], 7, -0.1, 1.2); break;
      case 'pixels': fx.emit(x, y, z, 0, 0, 0, rnd(0.35, 0.6), 0.1 * k, PIXELS[Math.floor(time * 7 + Math.random() * 2) % PIXELS.length], 3, 0.8, 0); break;
      case 'lightning': {
        const c = Math.random() < 0.3 ? '#ffffff' : '#9fd8ff';
        fx.emit(x, y, z, rnd(-1.5, 1.5), rnd(-1.5, 1.5), rnd(-1.5, 1.5), rnd(0.12, 0.25), 0.07 * k, c, 3, 0, 6);
        if (Math.random() < 0.25) fx.emit(x, y, z, 0, 0, 0, 0.12, 0.45 * k, '#7fc4ff', 0, 0, 0, 1.5);
        break;
      }
      case 'petals': fx.emit(x, y, z, rnd(-0.5, 0.5), rnd(-0.2, 0.2), rnd(-0.5, 0.5), rnd(0.8, 1.2), 0.14 * k, Math.random() < 0.6 ? '#ffb7d5' : '#fff0f6', 8, 0.6, 1.5); break;
      case 'comet':
        fx.emit(s.x, s.y + 0.65 * k, s.z, rnd(-0.1, 0.1), rnd(-0.1, 0.1), rnd(-0.1, 0.1), 0.55, 0.42 * k, Math.random() < 0.5 ? '#9fe8ff' : '#ffffff', 0, 0, 2.2, -0.8);
        if (Math.random() < 0.5) fx.emit(x, y, z, rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(-0.4, 0.4), rnd(0.5, 0.8), 0.12 * k, '#c9a8ff', 1, 0, 1.4);
        break;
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
    case 'splash':
      ring(0, '#bfeaff', 1.6, 0.45, 0.22, 0.4, 0, 3);
      for (let i = 0; i < n; i++) fx.emit(x + rnd(-0.15, 0.15) * s, y + 0.05, z + rnd(-0.15, 0.15) * s, rnd(-1.3, 1.3) * s, rnd(2.5, 4.2) * s, rnd(-1.3, 1.3) * s, rnd(0.5, 0.8), 0.1 * s, i % 3 ? '#7fd4ff' : '#ffffff', 0, 10, 0.5);
      break;
    case 'flowers': ring(8, (i) => ['#ff7ab8', '#ffd84d', '#ffffff', '#b88cff'][i % 4], 1.6, 0.9, 0.22, 1.6, 1.2, 2.5); ring(4, '#6fc24a', 1.2, 0.8, 0.16, 1.2, 1.5, 2.5, 8); break;
    case 'ice':
      ring(5, (i) => (i % 2 ? '#e8f8ff' : '#9fe0ff'), 2.4, 0.7, 0.22, 1.4, 2, 3);
      ring(3, '#cff2ff', 1.2, 0.5, 0.09, 3.5, 9, 1, n);
      break;
    case 'lava':
      ring(0, '#ff5a1a', 1.8, 0.5, 0.3, 0.3, 0, 3);
      for (let i = 0; i < n; i++) fx.emit(x, y + 0.1 * s, z, rnd(-1.2, 1.2) * s, rnd(2.5, 4.5) * s, rnd(-1.2, 1.2) * s, rnd(0.6, 0.9), 0.13 * s, i % 3 ? '#ff7a1a' : '#ffd23f', 0, 9, 0.5, -0.3);
      break;
    case 'notes': ring(6, (i) => NOTES[i % NOTES.length], 1.4, 1.0, 0.26, 2.2, -0.3, 2, Math.round(n * 0.6)); break;
    case 'pixels':
      for (let i = 0; i < n + 8; i++) fx.emit(x, y + 0.15 * s, z, rnd(-2, 2) * s, rnd(1.5, 4) * s, rnd(-2, 2) * s, rnd(0.5, 0.8), 0.12 * s, PIXELS[i % PIXELS.length], 3, 8, 1.5);
      break;
    case 'rainbow':
      for (let j = 0; j < RAINBOW.length; j++) ring(0, RAINBOW[j], 1.4 + j * 0.35, 0.6, 0.16, 0.2, 0, 2.5, 18);
      break;
    case 'meteor':
      ring(0, '#ffb23d', 5, 0.4, 0.34, 0, 0, 5, n + 10);
      ring(0, '#ff5a1a', 2.6, 0.6, 0.4, 0.6, 0, 3);
      for (let i = 0; i < n; i++) fx.emit(x, y + 0.1 * s, z, rnd(-2.2, 2.2) * s, rnd(3, 6) * s, rnd(-2.2, 2.2) * s, rnd(0.7, 1.0), 0.14 * s, i % 2 ? '#ffd23f' : '#ff7a1a', i % 3 ? 0 : 1, 10, 0.6, -0.4);
      fx.emit(x, y + 0.3 * s, z, 0, 0.4, 0, 0.35, 1.6 * s, '#fff2c8', 0, 0, 0, 1.2);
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
 *  lines ending at the hands, (+-0.14, -1.25, 0)), or another wing of the
 *  same frame (cosmetics 'wing'): dragon wings, a leaf, an umbrella, a kite.
 *  The canopies painted in the player's colours take them by cell: across
 *  the span (the paraglider, the kite) or round the middle (the umbrella). */
const WING_MODEL = { para: 'glider', dragon: 'wingdragon', leaf: 'wingleaf', umbrella: 'wingumbrella', kite: 'wingkite' };
function angleTexture(cols) {
  const cv = document.createElement('canvas');
  cv.width = 8 * 32; cv.height = 8;
  const g = cv.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % cols.length]; g.fillRect(i * 32, 0, 32, 8); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function makeGlider(chute = 'classic', wing = 'para') {
  const g = new THREE.Group();
  let can = null, round = false;
  const tex = (id) => (round ? angleTexture : canopyTexture)(CHUTES[id] || CHUTES.classic);
  g.chuteId = chute;
  g.setWing = (w) => {
    w = WING_MODEL[w] ? w : 'para';
    if (g.wingId === w) return;
    g.wingId = w;
    for (const o of [...g.children]) { g.remove(o); o.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
    can = null;
    round = w === 'umbrella';
    const rest = [];   // (everything but the canopy: one mesh, see lookMerged)
    for (const q of modelParts(LOOKS_MODELS[WING_MODEL[w]], () => [1, 1])) {
      if (q.mat.startsWith('canopy::')) {
        const p = q.geo.attributes.position, uv = new Float32Array(p.count * 2);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
          let u;
          if (round) u = ((Math.atan2(x, z) / (Math.PI * 2) + 0.5) + 1 / 16) % 1;     // by the angle round the shaft
          else if (w === 'kite') u = Math.min(1, Math.max(0, (x / 1.3 + 1) / 2));
          else u = Math.min(1, Math.max(0, (Math.atan2(x, y + GLIDE_R) / GLIDE_TH + 1) / 2)); // along the arc of the span
          uv[i * 2] = u; uv[i * 2 + 1] = 0.5;
        }
        q.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        can = new THREE.Mesh(q.geo, new THREE.MeshStandardMaterial({ map: tex(g.chuteId), roughness: 0.7, emissive: 0x18344a, emissiveIntensity: 0.35, side: round || w === 'kite' ? THREE.DoubleSide : THREE.FrontSide }));
        g.add(can);
      } else {
        const m = lookMat(q.mat), r = new THREE.BufferGeometry();
        r.setAttribute('position', q.geo.getAttribute('position'));
        r.setAttribute('normal', q.geo.getAttribute('normal'));
        uberAttrs(r, m, 'std', r.getAttribute('position').count);
        m.dispose(); q.geo.dispose();
        rest.push(r);
      }
    }
    if (rest.length) {
      const geo = mergeVertices(mergeGeometries(rest)), m = uberMaterial('std');
      rest.forEach((r) => r.dispose());
      if (w !== 'para') m.side = THREE.DoubleSide;
      g.add(new THREE.Mesh(geo, m));
    }
    g.canopy = can;
  };
  g.setChute = (id) => {
    g.chuteId = id;
    if (!can) return;
    const m = can.material;
    if (m.map) m.map.dispose();
    m.map = tex(id);
    m.needsUpdate = true;
  };
  g.setWing(wing);
  return g;
}
