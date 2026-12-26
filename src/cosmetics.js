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
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { putHat, hatOff } from './looks/hats.js';
import { putBack, isWings } from './looks/back.js';
import { lookMat } from './looks/parts.js';
import { studioMaterial } from './heroes/studio.js';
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

// the titles that go with the levels: how far up the climber has come, a new one
// every five levels from the 10th on (so that none stays for months)
export const TITLES = [
  [1, 'Новак', 'Rookie'], [3, 'Катерач', 'Climber'], [6, 'Скачач', 'Jumper'], [10, 'Изследовател', 'Explorer'],
  [15, 'Планинар', 'Hiker'], [20, 'Майстор на скока', 'Jump master'], [25, 'Небесен бегач', 'Sky runner'], [30, 'Алпинист', 'Mountaineer'],
  [35, 'Скален майстор', 'Rock master'], [40, 'Планински водач', 'Mountain guide'], [45, 'Покорител на върхове', 'Peak conqueror'],
  [50, 'Планински орел', 'Mountain eagle'], [55, 'Приятел на вятъра', 'Friend of the wind'], [60, 'Покорител на облаците', 'Cloud conqueror'],
  [65, 'Пазител на върха', 'Keeper of the summit'], [70, 'Звезден скачач', 'Star jumper'], [75, 'Ловец на рекорди', 'Record hunter'],
  [80, 'Пазител на кулата', 'Keeper of the tower'], [85, 'Господар на височините', 'Master of heights'], [90, 'Легенда', 'Legend'],
  [95, 'Жива легенда', 'Living legend'], [100, 'Върхът на върховете', 'Top of the tops'],
];
export const titleOf = (lv, lang) => { let r = TITLES[0]; for (const x of TITLES) if (lv >= x[0]) r = x; return lang === 'en' ? r[2] : r[1]; };

// the looks: [id, level, icon, bg, en]; every level from 2 to 100 brings
// something (every tenth from 50 on, something big)
const L = (id, lv, icon, bg, en) => ({ id, lv, icon, bg, en });
// ...and those no level brings: the 7th, 14th, 21st and 28th step of the
// Mountain of Days (daily/days.js, DAY_LOOKS): day, the step (lv 0: in no level's list)
const D = (id, day, icon, bg, en) => ({ id, lv: 0, day, icon, bg, en });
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
    D('fireflies', 7, '💫', 'Светулки', 'Fireflies'), D('constellation', 35, '✴️', 'Съзвездие', 'Constellation'), D('crystals', 63, '🔷', 'Ледени кристали', 'Ice crystals'),
  ],
  land: [
    L('none', 1, '🚫', 'Без ефект', 'No effect'), L('puff', 4, '💨', 'Облаче прах', 'Dust puff'), L('stars', 8, '🌟', 'Звездички', 'Starburst'),
    L('confetti', 14, '🎊', 'Конфети', 'Confetti'), L('hearts', 18, '💗', 'Сърчица', 'Hearts'), L('shock', 22, '⚡', 'Ударна вълна', 'Shockwave'),
    L('gold', 28, '🪙', 'Златни монети', 'Gold coins'), L('splash', 34, '💦', 'Плясък', 'Splash'), L('flowers', 43, '🌼', 'Цветя', 'Flowers'),
    L('ice', 51, '🧊', 'Лед', 'Ice'), L('lava', 59, '🌋', 'Лава', 'Lava'), L('notes', 67, '🎶', 'Музика', 'Music'),
    L('pixels', 75, '🕹️', 'Пикселен взрив', 'Pixel burst'), L('rainbow', 83, '🌈', 'Дъгов кръг', 'Rainbow ring'), L('meteor', 93, '☄️', 'Метеор', 'Meteor'),
    D('ripples', 21, '💧', 'Водни кръгове', 'Ripples'), D('stardust', 49, '🪄', 'Звезден прах', 'Stardust'), D('snowburst', 77, '☃️', 'Снежен взрив', 'Snow burst'),
  ],
  chute: [
    L('classic', 1, '🪂', 'Класически', 'Classic'), L('sunset', 5, '🌅', 'Залез', 'Sunset'), L('forest', 11, '🌲', 'Гора', 'Forest'),
    L('royal', 16, '💜', 'Кралски', 'Royal'), L('rainbow', 24, '🌈', 'Дъга', 'Rainbow'), L('night', 33, '🌌', 'Нощно небе', 'Night sky'),
    L('candy', 36, '🍭', 'Бонбон', 'Candy'), L('ocean', 52, '🌊', 'Океан', 'Ocean'), L('aurora', 64, '🌠', 'Северно сияние', 'Aurora'),
    L('galaxy', 76, '🪐', 'Галактика', 'Galaxy'), L('phoenix', 87, '🔥', 'Феникс', 'Phoenix'), L('legend', 97, '🏆', 'Легендарен', 'Legendary'),
    D('sunrise', 14, '🌄', 'Изгрев над морето', 'Sunrise at sea'), D('moonlit', 42, '🌙', 'Лунна нощ', 'Moonlit night'), D('frost', 70, '🥶', 'Скреж', 'Frost'),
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
  pet: [
    L('none', 1, '🚫', 'Без спътник', 'No companion'),
    D('bird', 28, '🐦', 'Птичка', 'Little bird'), D('star', 56, '⭐', 'Звездичка', 'Little star'), D('owl', 84, '🦉', 'Снежна сова', 'Snowy owl'),
  ],
  tag: [
    L('plain', 1, '🏷️', 'Обикновена', 'Plain'), L('silver', 10, '🥈', 'Сребърна', 'Silver'), L('gold', 20, '🥇', 'Златна', 'Gold'),
    L('diamond', 30, '💎', 'Диамантена', 'Diamond'), L('ruby', 44, '❤️', 'Рубинена', 'Ruby'), L('legend', 45, '🌟', 'Легендарна', 'Legendary'),
    L('emerald', 61, '💚', 'Изумрудена', 'Emerald'), L('fire', 89, '🔥', 'Огнена', 'Fiery'), L('cosmic', 99, '🌌', 'Космическа', 'Cosmic'),
  ],
};
export const KINDS = ['hat', 'outfit', 'back', 'trail', 'land', 'chute', 'wing', 'cheer', 'pet', 'tag'];
export const DEFAULT_LOOK = { hat: 'none', outfit: 'own', back: 'none', trail: 'none', land: 'none', chute: 'classic', wing: 'para', cheer: 'hop', pet: 'none', tag: 'plain' };
export const itemOf = (kind, id) => (COS[kind] || []).find((x) => x.id === id) || null;

/** may a thing be worn: at this level, with so many steps up the Mountain of Days */
export const isOpen = (it, lv, days = Infinity) => it.lv <= lv && !(it.day > days);
/** a look from anywhere (a friend's message, an old save): only known things, each allowed at that level */
export function cleanLook(c, lv = MAX_LV, days = Infinity) {
  const out = { ...DEFAULT_LOOK };
  if (!c || typeof c !== 'object') return out;
  for (const k of KINDS) { const it = itemOf(k, c[k]); if (it && isOpen(it, lv, days)) out[k] = it.id; }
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
  sunrise: ['#ffe9a8', '#ffb45e', '#ff7d6b', '#e85d8a', '#8a5bb0', '#3f6fc4', '#1fa3c9', '#8fe6e0'],
  moonlit: ['#f4f1d6', '#c9d4f0', '#7d92cf', '#3c4f94', '#1a2450', '#0e1536', '#f4f1d6', '#0e1536'],
  frost: ['#ffffff', '#dff4ff', '#a9ddf5', '#ffffff', '#74bfe6', '#dff4ff', '#4a93c9', '#ffffff'],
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
    this.readDays();
    this.looks = {};
    this.readLooks(p);
    this.dirty = false;
  }
  /** the steps gone up the Mountain of Days (their gifts given): the looks they brought */
  readDays() { const d = this.store.load('daily', null); this.days = Math.max(this.days || 0, (d && +d.paid) || 0); }
  isOpen(it) { return isOpen(it, this.lv, this.days); }
  readLooks(p) {
    const lv = this.lv, days = this.days;
    if (p.looks && typeof p.looks === 'object') {
      for (const [h, l] of Object.entries(p.looks)) if (HERO_ID.test(h)) this.looks[h] = cleanLook(l, lv, days);
    } else if (p.look && !this.looks[this.hero]) {
      this.looks[this.hero] = cleanLook(p.look, lv, days);   // the one look of before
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
    if (!it || !this.isOpen(it)) return false;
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
    this.readDays();
    if (p.looks && typeof p.looks === 'object') this.looks = {};
    this.readLooks(p);
    this.dirty = false;
  }
}

// ---------------------------------------------------------------- worn
// (how each thing is fitted to each hero: looks/hats.js and looks/back.js)
/** put a hat on a hero (PlayerView); id 'none' takes it off */
export function wearHat(view, id) {
  const rig = view.rig;
  dropObj(view.hatObj);
  view.hatObj = null;
  if (view.hatRig === rig && rig) hatOff(rig);
  view.hatId = id;
  view.hatHero = view.heroId;
  view.hatRig = rig;
  // a hero with a hat of their own (Ivo's hard hat) takes it off for the player's
  // (merged into the hero's skinned body, characters.js, its group is a bone:
  // shrunk to nothing to hide it)
  const own = !id || id === 'none';
  if (rig && rig.ownHat) for (const m of rig.ownHat) { m.visible = own; m.scale.setScalar(own ? 1 : 1e-4); }
  if (own || !rig || !rig.head) return;
  const h = putHat(rig, view.heroId, id);
  if (!h) return;
  if (view.ghostMat) h.traverse((o) => { if (o.isMesh) { o.material.dispose(); o.material = view.ghostMat; } });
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
/** put something on a hero's back (PlayerView); 'none' takes it off */
export function wearBack(view, id) {
  const rig = view.rig, off = !id || id === 'none';
  dropObj(view.backObj);
  view.backObj = null;
  view.backId = id;
  view.backRig = rig;
  if (!rig) return;
  // what a hero has on the back of their own is put away under anything worn:
  // the dragon's wings, Orbit's pack, Shade's sword (each on a bone of its own)
  if (rig.wings) for (const w of rig.wings) w.g.scale.setScalar(off ? 1 : 1e-4);
  if (rig.ownBack) for (const m of rig.ownBack) { m.visible = off; m.scale.setScalar(off ? 1 : 1e-4); }
  if (rig.overBack) for (const m of rig.overBack) m.scale.setScalar(off || isWings(id) ? 1 : 1e-4);
  if (off) return;
  const b = putBack(rig, view.heroId, id);
  if (!b) return;
  if (view.ghostMat) b.traverse((o) => { if (o.isMesh) { o.material.dispose(); o.material = view.ghostMat; } });
  view.backObj = b;
  if (view.castsShadow) b.traverse((o) => { if (o.isMesh) o.castShadow = true; });
}

// ---------------------------------------------------------------- particles
// One pool of soft sprites for every trail and landing effect in the scene
// (one draw call), drawn from one small picture of 3 x 4 shapes: a dot, a
// star, a heart, a square, a leaf, a snowflake, a note, a butterfly and a
// flower.
function atlas() {
  const S = 64, cv = document.createElement('canvas');
  cv.width = S * 3; cv.height = S * 4;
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
  // 9: a cut crystal, its facets lighter and darker
  at(9, () => {
    g.rotate(0.3);
    for (const [a, p] of [[1, [[0, -28], [-11, -12], [0, -8]]], [0.7, [[0, -28], [11, -12], [0, -8]]], [0.85, [[-11, -12], [0, -8], [0, 28]]], [0.5, [[11, -12], [0, -8], [0, 28]]]]) {
      g.globalAlpha = a; g.beginPath(); for (const [x, y] of p) g.lineTo(x, y); g.closePath(); g.fill();
    }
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
          vOff = vec2(mod(cell, 3.0) / 3.0, (3.0 - floor(cell / 3.0)) / 4.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * uScale / max(0.1, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map;
        varying vec3 vC; varying float vA; varying vec2 vOff;
        void main() {
          vec2 uv = vOff + vec2(gl_PointCoord.x / 3.0, (1.0 - gl_PointCoord.y) / 4.0);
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

  /** where the last one sent out is, and how it goes */
  last(k) { return this.n ? this.pos[(this.n - 1) * 3 + k] : 0; }
  lastV(k) { return this.n ? this.vel[(this.n - 1) * 3 + k] : 0; }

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
      // (the Mountain of Days) small lights that hang in the air where the hero went, and wander off
      case 'fireflies': if (Math.random() < 0.6) { const c = Math.random(), l = rnd(1.1, 1.9); fx.emit(x + rnd(-0.25, 0.25) * k, y + rnd(-0.2, 0.3) * k, z + rnd(-0.25, 0.25) * k, rnd(-0.45, 0.45), rnd(-0.05, 0.4), rnd(-0.45, 0.45), l, 0.2 * k, '#9be22a', 0, -0.05, 0.5, -0.3); fx.emit(fx.last(0), fx.last(1), fx.last(2), fx.lastV(0), fx.lastV(1), fx.lastV(2), l, 0.075 * k, c < 0.5 ? '#fdffc4' : '#fff2a0', 0, -0.05, 0.5, -0.2); } break;
      case 'constellation': {
        const big = Math.random() < 0.25;
        fx.emit(x + rnd(-0.3, 0.3) * k, y + rnd(-0.25, 0.35) * k, z + rnd(-0.3, 0.3) * k, 0, rnd(-0.04, 0.04), 0, rnd(1.0, 1.7), (big ? 0.27 : 0.14) * k, big ? '#fff3c4' : Math.random() < 0.5 ? '#a9caff' : '#f2f5ff', 1, 0, 0, -0.5);
        if (Math.random() < 0.7) fx.emit(x, y, z, rnd(-0.15, 0.15), rnd(-0.1, 0.1), rnd(-0.15, 0.15), rnd(0.6, 1.1), 0.05 * k, '#cfe0ff', 0, 0, 0, -0.3);
        break;
      }
      case 'crystals': fx.emit(x, y, z, rnd(-0.35, 0.35), rnd(-0.2, 0.3), rnd(-0.35, 0.35), rnd(0.7, 1.1), rnd(0.17, 0.28) * k, Math.random() < 0.6 ? '#e4faff' : '#8fdcff', Math.random() < 0.5 ? 9 : 5, 0.9, 1.2, -0.2); break;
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
    // (the Mountain of Days) circles running out over water, one after another
    case 'ripples':
      for (let j = 0; j < 3; j++) for (let i = 0; i < 34; i++) {
        const a = (i / 34) * Math.PI * 2, v = (1.1 + j * 0.95) * s;
        fx.emit(x + Math.cos(a) * 0.12 * s, y + 0.06, z + Math.sin(a) * 0.12 * s, Math.cos(a) * v, 0, Math.sin(a) * v, 0.95, (0.17 - j * 0.025) * s, ['#ffffff', '#a8ecff', '#4fc3f0'][j], 0, 0, 0.6, 0.5);
      }
      for (let i = 0; i < 9; i++) fx.emit(x, y + 0.1 * s, z, rnd(-0.7, 0.7) * s, rnd(2, 3.4) * s, rnd(-0.7, 0.7) * s, 0.7, 0.09 * s, '#e8fbff', 0, 8, 0.4);
      break;
    case 'stardust':
      ring(1, (i) => (i % 3 ? '#cfdcff' : '#fff3c4'), 2.6, 0.9, 0.18, 1.6, 0.6, 2.4);
      for (let i = 0; i < n + 10; i++) fx.emit(x + rnd(-0.5, 0.5) * s, y + rnd(0, 0.3) * s, z + rnd(-0.5, 0.5) * s, rnd(-0.5, 0.5), rnd(0.5, 1.9) * s, rnd(-0.5, 0.5), rnd(0.8, 1.5), rnd(0.05, 0.12) * s, i % 2 ? '#9fb8ff' : '#ffffff', i % 4 ? 0 : 1, 0, 1.2, -0.4);
      break;
    case 'snowburst':
      ring(0, '#ffffff', 2.8, 0.7, 0.36, 0.7, 0, 3.4, n + 6);
      for (let i = 0; i < n + 6; i++) fx.emit(x, y + 0.15 * s, z, rnd(-1.8, 1.8) * s, rnd(1.6, 3.8) * s, rnd(-1.8, 1.8) * s, rnd(0.9, 1.4), rnd(0.1, 0.22) * s, i % 3 ? '#ffffff' : '#bfe6ff', i % 2 ? 5 : 0, 4.5, 1.3);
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
 *  the hero holds them, turned with the hero; k: how far it has opened; big: a parachute's size */
export function placeGlider(g, view, k, time, seed = 0, big = 1) {
  const sc = (view.rig.quad ? 0.55 : 1) * big;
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
// (tone: how light the cloth is; in the neon look it would shine like a lamp)
export function makeGlider(chute = 'classic', wing = 'para', tone = 1) {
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
    const rest = [];   // (everything but the canopy: one mesh)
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
        can = new THREE.Mesh(q.geo, studioMaterial(new THREE.MeshStandardMaterial({ map: tex(g.chuteId), roughness: 0.7, emissive: 0x18344a, emissiveIntensity: 0.35, side: round || w === 'kite' ? THREE.DoubleSide : THREE.FrontSide })));
        can.material.color.setScalar(tone);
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
      const geo = mergeVertices(mergeGeometries(rest)), m = uberMaterial('std', true);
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
