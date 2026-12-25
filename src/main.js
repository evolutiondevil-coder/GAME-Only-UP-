import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { PHYS, RESPAWN_DROP, FALL_MSG_DROP, LEVEL_VERSION as TOWER_VERSION } from './config.js';
import { generateLevel, updateDynamics, resetDynamics, ZONES, zoneIndexAt } from './level.js';
import { createPlayer, placePlayer, stepPlayer, groundBelow, setBounds, setFields, setWind, setHolds, setLand } from './physics.js';
import { Near } from './near.js';
import { measureClimb } from './measure.js';
import { RealWorld } from './real/RealWorld.js';
import { installLook } from './real/look.js';
import { generateRiver, RIVER_ZONES } from './river/riverLevel.js';
import { RiverWorld } from './river/RiverWorld.js';
import { flowSpeed } from './river/water.js';
import { PLAN as RIVER_PLAN } from './river/course.js';
import { generateCity, CITY_ZONES } from './city/cityLevel.js';
import { CS as CITY_CS } from './city/course.js';
import { CityWorld } from './city/CityWorld.js';
import { RealCityWorld } from './city/RealCityWorld.js';
import { World } from './world.js';
import { SKY as SKY_CFG, skyZoneAt } from './sky/skyConfig.js';
import { generateSky } from './sky/skyLevel.js';
import { updateSkyDynamics } from './sky/skyDynamics.js';
import { SkyWorld } from './sky/SkyWorld.js';
import { SkyAudio } from './sky/skyAudio.js';
import { SkyWeather } from './sky/skyWeather.js';
import { HOUSE as HOUSE_CFG, houseZoneAt, roofIn, roofOut } from './house/houseConfig.js';
import { generateHouse } from './house/houseLevel.js';
import { HouseWorld } from './house/HouseWorld.js';
import { HouseAudio } from './house/houseAudio.js';
import { makeHouseWind } from './house/houseWind.js';
import { GYM as GYM_CFG, gymZoneAt } from './gym/gymConfig.js';
import { generateGym } from './gym/gymLevel.js';
import { GymWorld } from './gym/GymWorld.js';
import { GymAudio } from './gym/gymAudio.js';
import { VOLCANO as VOLCANO_CFG, volcanoZoneAt } from './volcano/volcanoConfig.js';
import { generateVolcano } from './volcano/volcanoLevel.js';
import { VolcanoWorld } from './volcano/VolcanoWorld.js';
import { VolcanoAudio } from './volcano/volcanoAudio.js';
import { updateVolcanoDynamics, initVolcanoDynamics, volcanoHazard, bombHit, makeVolcanoWind } from './volcano/volcanoDynamics.js';
import { JUNGLE as JUNGLE_CFG, wayHeight } from './jungle/jungleConfig.js';
import { cableY } from './jungle/jungleHolds.js';
import { generateJungle } from './jungle/jungleLevel.js';
import { JungleWorld } from './jungle/JungleWorld.js';
import { JungleAudio } from './jungle/jungleAudio.js';
import { updateJungleDynamics, resetJungleDynamics } from './jungle/jungleDynamics.js';
import { TOWN as TOWN_CFG, townHeight } from './town/townConfig.js';
import { generateTown } from './town/townLevel.js';
import { TownWorld } from './town/TownWorld.js';
import { TownAudio } from './town/townAudio.js';
import { PEAK } from './peak/peakConfig.js';
import { ZONES as PEAK_ZONES, S_END as PEAK_END, peakZoneAt } from './peak/peakCourse.js';
import { generatePeak } from './peak/peakLevel.js';
import { PeakWorld } from './peak/PeakWorld.js';
import { PeakAudio } from './peak/peakAudio.js';
import { MARKET, ZONES as SHOP_ZONES } from './market/marketConfig.js';
import { generateMarket } from './market/marketLevel.js';
import { MarketWorld } from './market/MarketWorld.js';
import { MarketAudio } from './market/marketAudio.js';
import { BOOK, ZONES as BOOK_ZONES, secretLetters, SECRET } from './book/bookConfig.js';
import { generateBook } from './book/bookLevel.js';
import { BookWorld } from './book/BookWorld.js';
import { BookAudio } from './book/bookAudio.js';
import { FAIR, ZONES as FAIR_ZONES } from './fair/fairConfig.js';
import { generateFair } from './fair/fairLevel.js';
import { FairWorld } from './fair/FairWorld.js';
import { FairAudio } from './fair/fairAudio.js';
import { STATION as STATION_CFG, ZONES as STATION_ZONES } from './station/stationConfig.js';
import { generateStation } from './station/stationLevel.js';
import { StationWorld } from './station/StationWorld.js';
import { StationAudio } from './station/stationAudio.js';
import { HEROES, heroIndex } from './characters.js';
import { heroDetail, HERO_FX } from './heroes/paint.js';
import { Studio } from './heroes/studio.js';
import { HeroZoom } from './heroes/zoom.js';
import { PlayerView } from './playerView.js';
import { Fireworks } from './fireworks.js';
import { CameraRig } from './cameraRig.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { t, setLang, getLang, applyI18n, setVariant } from './i18n.js';
import * as baseStore from './storage.js';
import { canUpdate, initUpdater, checkForUpdate, appVersion, updaterOpen, updaterBack } from './updater.js';
import { supportLinks, openLink } from './support.js';
import { defaultLayout, sanitizeLayout, applyLayout, LayoutEditor } from './layout.js';
import { GhostRecorder, GhostView, encode, HZ as GHOST_HZ } from './ghost.js';
import { Achievements, ACH } from './achievements.js';
import { MP, ONLINE_URL } from './mp/mp.js';
import { Account, accountsURL } from './account/account.js';
import { bindAccountUI } from './account/accountUI.js';
import { bindAdmin } from './account/admin.js';
import { bindBoard } from './board.js';
import { nickProblem } from './account/nick.js';
import { MAX_PLAYERS } from './mp/net/room.js';
import { Score, SCORE } from './score.js';
import { bindLevelInfo } from './levelInfo.js';
import { createMenuRes } from './menuRes.js';
import { createAutoQ, deviceInfo, startQuality, Q_ORDER } from './autoQuality.js';
import { Pet } from './looks/pets.js';
import { Daily } from './daily/Daily.js';
import { bindDaily } from './daily/dailyUI.js';
import { Profile, COS, KINDS, levelOf, titleOf, wearHat, keepHat, wearBack, wearOutfit, Sparkles, trail, landing, preview as looksPreview, itemOf, OUTFITS } from './cosmetics.js';
import {
  POWERS, POWER, CLIMB_POWERS, PK_VERSION, PK_RESPAWN, PK_RADIUS, emptyEffects, sanitizeEffects, grant, active, consume, tickEffects,
  applyMods, worldRate, placePickups, PickupView, EffectsView, iconURL,
} from './powerups.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const isApp = /NeonSpireApp/.test(navigator.userAgent);
// full screen in a browser (see goFullscreen)
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
const canFS = !isApp && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
if (isTouch) document.body.classList.add('touch');

// ---------------------------------------------------------------- settings
const DEFAULTS = {
  // (medium on computers too: high is heavy for a weak graphics card; it is one tap away in the settings)
  sens: 1, camDist: 4.2, invertY: false, quality: 'medium', autoQ: false,
  sfx: true, music: true, vibrate: true, guide: true, lang: 'bg', mode: 'normal',
  world: 'real', map: 'tower', hero: 'alex', autoCam: true,
  ghost: true, splits: true, practiceSpeed: 1, contrast: false, bigText: false, vib: 0.6, seenHelp: false, cfgV: 4,
  powerups: true, shake: true, autoUpdate: true, fps: false, mpName: '', mpMode: 'race', ghostPick: 'me',
  // the title menu: large on phones and tablets, compact (all five maps in a row) on computers
  menuSize: isTouch ? 'big' : 'compact',
};
const stored = baseStore.load('settings', {});
const settings = Object.assign({}, DEFAULTS, stored);
if (stored.vib === undefined && stored.vibrate === false) settings.vib = 0; // older setting: vibration off
// older versions kept the camera farther back by default: bring it closer once
if (!(stored.cfgV >= 2)) { if (!(stored.camDist < 6.4) || stored.camDist === undefined) settings.camDist = DEFAULTS.camDist; settings.cfgV = 2; }
// the game starts in Bulgarian (earlier versions followed the phone's language)
if (!(stored.cfgV >= 3)) { settings.lang = 'bg'; settings.cfgV = 3; }
// the graphics no longer change on their own (they made the picture coarse and
// the view short): as before, "medium" unless the player chose more; "Auto" is
// still there in the settings, for whoever picks it
if (!(stored.cfgV >= 4)) {
  if (settings.autoQ) { settings.autoQ = false; if (!['medium', 'high'].includes(settings.quality)) settings.quality = 'medium'; }
  settings.cfgV = 4;
  baseStore.save('settings', settings);
}
settings.camDist = Math.min(9.5, Math.max(2.2, +settings.camDist || DEFAULTS.camDist));
settings.layout = sanitizeLayout(stored.layout);
if (!['normal', 'hardcore', 'practice'].includes(settings.mode)) settings.mode = 'normal';
if (![1, 0.75, 0.5].includes(+settings.practiceSpeed)) settings.practiceSpeed = 1;
const saveSettings = () => baseStore.save('settings', settings);
let booted = false;
let bootGone = false;            // the loading screen has faded: the menu is all there is
setLang(settings.lang);
document.body.classList.toggle('big-text', !!settings.bigText);
if (settings.menuSize !== 'compact') settings.menuSize = 'big';
document.body.classList.toggle('menu-big', settings.menuSize === 'big');
// three maps: the tower (climb up), the river (go upstream to the spring) and
// the city (run over the rooftops to the Zenith tower). The tower and the
// city come in two looks, neon and realistic; the river is realistic only.
// (One earlier version had the city in neon only: a choice of it made then
// keeps its neon look.)
if (settings.map === 'city' && !settings.cityV) { settings.world = 'neon'; settings.cityV = 1; saveSettings(); }
// The fourth map, the sky road (an Only Up climb through the sky), is realistic
// only and lives in its own modules (src/sky): here it is only wired in.
// The fifth, the giant's house (a tiny hero climbs from the kitchen floor to the
// aerial on the chimney), is realistic only too and lives in src/house.
// The sixth, the volcano (from the jungle at its foot up its cliffs and over
// the crater to the top of the lava spine), is realistic only: src/volcano.
// The seventh, the jungle (an expedition across a rain forest, not up: lianas,
// zip lines, monkeys and animals to the lost golden temple): src/jungle.
// The eighth, the town (a little town lost in a forest, at night, the fog on the
// ground: over cars, roofs, tombs and the sawmill, ups and downs, ten km to the
// dawn): src/town, on the jungle's machinery.
// The ninth, from the sea to the summit (one whole island: the sea, the beach, a
// river through meadows and a forest, a gorge of falls, the mountain, the clouds
// and the snow up to the top; more than ten km): src/peak, on the same machinery.
// The eleventh, the Supermarket (a toy hero in a real store: the car park, ten
// departments, the roof; almost eight km): src/market, on the same machinery.
// The twelfth, the Living Book (a tiny hero in a huge old book whose pages stand
// up round him: ten chapters, each drawn in its own way): src/book, on the
// supermarket's machinery.
// The thirteenth, the Night Fair (long after closing time, a fair that lights up
// as one comes: ten places full of rides, almost eight km): src/fair, on the
// machinery of the long ways (src/trail).
// The tenth, the Titan's gym (a tiny hero climbs four giant halls of a gym and
// its roof, up a golden dumbbell), is realistic only: src/gym.
const MAP = ['river', 'city', 'sky', 'house', 'volcano', 'jungle', 'town', 'peak', 'market', 'book', 'fair', 'station', 'gym'].includes(settings.map) ? settings.map : 'tower';
const RIVER = MAP === 'river', CITY = MAP === 'city', SKY = MAP === 'sky', HOUSE = MAP === 'house', VOLCANO = MAP === 'volcano', JUNGLE = MAP === 'jungle', TOWN = MAP === 'town', PEAK_MAP = MAP === 'peak', SHOP = MAP === 'market', LIVRE = MAP === 'book', FUNFAIR = MAP === 'fair', STATION = MAP === 'station', GYM = MAP === 'gym';
const LONG = LIVRE || FUNFAIR || STATION;     // the long ways (src/trail)
const LK = LIVRE ? 'bk_' : FUNFAIR ? 'fa_' : 'st_';   // (what their achievements begin with)
// the town runs on the jungle's machinery (a route, ropes, zip lines, things to find, a drop below)
const JLIKE = JUNGLE || TOWN || PEAK_MAP || SHOP || LONG;
const JCFG = TOWN ? TOWN_CFG : PEAK_MAP ? { ...PEAK, ZONES: PEAK_ZONES, S_END: PEAK_END } : SHOP ? { ...MARKET, ZONES: SHOP_ZONES } : LIVRE ? { ...BOOK, ZONES: BOOK_ZONES } : FUNFAIR ? { ...FAIR, ZONES: FAIR_ZONES } : STATION ? { ...STATION_CFG, ZONES: STATION_ZONES } : JUNGLE_CFG;
const jWay = TOWN ? townHeight : PEAK_MAP ? (s) => level.course.W(s) : SHOP || LONG ? (s) => level.course.way(s) : wayHeight;
const INDOOR = HOUSE || GYM;            // the giant's buildings: climbed hall by hall
const ROUTE = RIVER || CITY || JLIKE;     // maps where progress is the distance along a route
const WORLD = !RIVER && !SKY && !INDOOR && !VOLCANO && !JLIKE && settings.world === 'neon' ? 'neon' : 'real';
document.body.classList.add('world-' + WORLD, 'map-' + MAP);
setVariant(RIVER ? 'R' : CITY ? 'C' : SKY ? 'S' : HOUSE ? 'H' : GYM ? 'G' : VOLCANO ? 'V' : JUNGLE ? 'J' : TOWN ? 'T' : PEAK_MAP ? 'P' : SHOP ? 'M' : LIVRE ? 'B' : FUNFAIR ? 'L' : STATION ? 'O' : '');
if (!HEROES.some((h) => h.id === settings.hero)) settings.hero = 'alex';
const zoneKey = (z) => (RIVER ? 'v' : CITY ? 'c' : SKY ? 's' : HOUSE ? 'h' : GYM ? 'g' : VOLCANO ? 'o' : JUNGLE ? 'j' : TOWN ? 't' : PEAK_MAP ? 'p' : SHOP ? 'k' : LIVRE ? 'b' : FUNFAIR ? 'f' : STATION ? 'n' : WORLD === 'real' ? 'r' : 'z') + (z + 1);
const ZONE_TEXT = RIVER ? ['#c9ecff', '#d9f5b0', '#a8e2ff', '#e2f2a6', '#d6f6ff']
  : SKY ? ['#eef5ff', '#ffe2a8', '#d4dce8', '#f4f7ff', '#c9d8ff']
    : JUNGLE ? ['#dcf7b0', '#c4f0a0', '#b8ecff', '#e4d4ff', '#ffe08a']
    : TOWN ? ['#d8dee8', '#ffd8a0', '#e8d8c8', '#c8d0dc', '#b8d0b0', '#e0d0b8', '#ffc8a8']
    : PEAK_MAP ? ['#c4ecff', '#ffe9b4', '#dcf7b0', '#bff0a4', '#b4ecf4', '#ecdcc4', '#eef4ff', '#ffffff']
    : SHOP ? ['#cfe6ff', '#c8f2b0', '#ffd9a0', '#c4e6ff', '#ffc0b0', '#ffc6d6', '#d8ccff', '#ffc4e0', '#c0f0fa', '#b8f4dc', '#ffdf9a', '#ffd0a8']
    : LIVRE ? ['#ffe0b0', '#c8f2a8', '#ffd890', '#b4f0ee', '#ffffff', '#ffe45a', '#ffd4d8', '#d4ccff', '#dfe8f2', '#ffe6a8']
    : FUNFAIR ? ['#ffdca0', '#ffc4e0', '#ffe2a8', '#b4ffe4', '#ffe88a', '#c8ffa0', '#f0c0ff', '#b0ecff', '#ffc8a0', '#ffe9b8']
    : STATION ? ['#ffd8a8', '#ffe4c8', '#d4f8c0', '#c0f2ff', '#ffffff', '#ffd08a', '#ecc8ff', '#ffc09a', '#b8dcff', '#d4ccff']
    : HOUSE ? ['#ffe9c4', '#ffcf9a', '#cfe4ff', '#f0d8b0', '#dcefff'] : GYM ? ['#ffd8b0', '#c8f0ff', '#ffc890', '#ffb0a0', '#dceaff'] : VOLCANO ? ['#d8f4b0', '#ffc08a', '#dcd2f0', '#e8e0d8', '#ffb08a'] : ['#ffe1a8', '#ffc764', '#ffad52', '#eef5ff', '#d8f1ff'];
// (the sky road counts only the zones built so far: the finish is at the end of the last)
const NZONES = SKY ? SKY_CFG.BUILT_ZONES : HOUSE ? HOUSE_CFG.ZONES.length : GYM ? GYM_CFG.ZONES.length : VOLCANO ? VOLCANO_CFG.ZONES.length : JLIKE ? JCFG.ZONES.length : (RIVER ? RIVER_ZONES : CITY ? CITY_ZONES : ZONES).length;
// the zones by height (the tower and the sky road)
const ZLIST = SKY ? SKY_CFG.ZONES : HOUSE ? HOUSE_CFG.ZONES : GYM ? GYM_CFG.ZONES : VOLCANO ? VOLCANO_CFG.ZONES : ZONES;
const zoneAtY = SKY ? skyZoneAt : HOUSE ? houseZoneAt : GYM ? gymZoneAt : VOLCANO ? volcanoZoneAt : zoneIndexAt;
// runs, ghosts, save slots and records are kept apart for each map
const PREFIX = RIVER ? 'river.' : CITY ? 'city.' : SKY ? 'sky.' : HOUSE ? 'house.' : GYM ? 'gym.' : VOLCANO ? 'volcano.' : JUNGLE ? 'jungle.' : TOWN ? 'town.' : PEAK_MAP ? 'peak.' : SHOP ? 'market.' : LIVRE ? 'book.' : FUNFAIR ? 'fair.' : STATION ? 'station.' : '';
const store = PREFIX ? {
  load: (k, d) => baseStore.load(PREFIX + k, d), save: (k, v) => baseStore.save(PREFIX + k, v), remove: (k) => baseStore.remove(PREFIX + k),
} : baseStore;
// a changed map (the river re-laid with bigger pads; all three made half as
// long again): old saved runs and ghosts no longer fit it
const LEVEL_VERSION = RIVER ? 7 : JLIKE ? JCFG.VERSION : ROUTE ? 4 : SKY ? SKY_CFG.VERSION : HOUSE ? HOUSE_CFG.VERSION : GYM ? GYM_CFG.VERSION : VOLCANO ? VOLCANO_CFG.VERSION : TOWER_VERSION;   // river 4, city 2: half as long again; river 5: the tree, the falls and the pillar re-laid; river 6, city 3, jungle 2: about 6 km each; river 7, city 4 and every other map one up: wider gaps between the steps

const records = store.load('records', null) || { v: LEVEL_VERSION, height: { normal: 0, hardcore: 0 }, time: { normal: 0, hardcore: 0 } };
records.splits = records.splits || { normal: null, hardcore: null };
// best times and zone splits from before the map changed say nothing about
// this one (the best height or distance stays: it was reached)
if (records.v !== LEVEL_VERSION) {
  records.time = { normal: 0, hardcore: 0 };
  records.splits = { normal: null, hardcore: null };
  records.v = LEVEL_VERSION;
  store.save('records', records);
}
let recDirty = false;
const saveRecords = () => { store.save('records', records); recDirty = false; };
// practice runs never touch records, ghosts or progress achievements
const isRecMode = (m) => m === 'normal' || m === 'hardcore';
const hasCP = () => G.mode !== 'hardcore';

// ---------------------------------------------------------------- renderer
// the graphics for this device (autoQuality.js): a guess for a new device, then
// the menu's flight timed at the start ("min" builds the worlds as "low", with
// fewer pixels and no edge smoothing; the view as far as on "low")
const devInfo = deviceInfo(isTouch);
if (startQuality(settings, devInfo, stored.quality !== undefined && stored.autoQ === undefined)) baseStore.save('settings', settings);
const MINQ = settings.quality === 'min';
const worldQ = MINQ ? 'low' : settings.quality;
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !MINQ, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
// (the scene itself never moves: so each frame only the objects that move work
// out their matrices again, not all of the thousands a map has; see RealWorld.freeze)
scene.matrixAutoUpdate = false;
const camera = new THREE.PerspectiveCamera(70, 1, PEAK_MAP || SHOP || LONG ? 0.15 : 0.1, PEAK_MAP ? 4600 : 1500);   // (the island: the summit in sight from the sea)

let composer = null;
function setupComposer() {
  if (settings.quality !== 'high' || WORLD === 'real') {
    if (composer) { composer.dispose(); composer = null; }
    return;
  }
  if (composer) return;
  // half-float only where the GPU can render to it; elsewhere plain 8-bit
  const hf = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: hf ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = WORLD === 'real'
    ? new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.5, 0.92)
    : new UnrealBloomPass(new THREE.Vector2(256, 256), 0.48, 0.45, 0.78); // soft: thin lines must not bloom into flicker
  // The bright-pass is where bloom starts. A single NaN or infinite pixel (some
  // phone GPUs produce them) would be blurred into a flashing block across the
  // screen, and one tiny very bright pixel into a pulsing blob: drop the first,
  // cap the second.
  const hp = bloom.materialHighPassFilter;
  hp.fragmentShader = hp.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );',
    'vec4 texel = texture2D( tDiffuse, vUv );\n\t\t\tif ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 );\n\t\t\ttexel.rgb = min( texel.rgb, vec3( 2.0 ) );');
  hp.needsUpdate = true;
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}
// the flight behind the menu: a little less resolution where it cannot keep up (menuRes.js)
// the graphics for this device: the menu's flight timed at the start (autoQuality.js);
// a change starts the game again at once, still in the menu
let titleOn = true;
const autoQ = createAutoQ({ settings, info: devInfo, save: saveSettings, apply: () => reloadGame() });
const menuRes = createMenuRes(() => {
  renderer.setPixelRatio(pixelRatio());
  if (composer) { composer.setPixelRatio(pixelRatio()); composer.setSize(window.innerWidth, window.innerHeight); }
});
function pixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  const k = menuRes.scale();
  if (MINQ) return Math.min(dpr, 1) * 0.75 * k;
  if (settings.quality === 'low') return Math.min(dpr, 1) * k;
  if (settings.quality === 'medium') return Math.min(dpr, 1.5) * k;
  return Math.min(dpr, 2) * k;
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  if (booted) { relayout(); fitUI(); mapEdges(); if (document.body.classList.contains('editing')) editor.render(); if ($('scr-about').classList.contains('on')) aboutMore(); }
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 1 ? 82 : 70;
  camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(pixelRatio()); composer.setSize(w, h); }
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));

// ---------------------------------------------------------------- world
// (the colours, the haze: before the first material is built)
if (WORLD === 'real') installLook(MAP);
const level = RIVER ? generateRiver() : CITY ? generateCity() : SKY ? generateSky() : HOUSE ? generateHouse() : GYM ? generateGym() : VOLCANO ? generateVolcano() : JUNGLE ? generateJungle() : TOWN ? generateTown() : PEAK_MAP ? generatePeak() : SHOP ? generateMarket() : LIVRE ? generateBook() : FUNFAIR ? generateFair() : STATION ? generateStation() : generateLevel();
const cols = level.colliders;
const course = level.course || null;           // the centre line of the route (river, city)
if (course) setBounds((p) => course.clampPlayer(p));
// the giant's house: the roof is the attic's ceiling (it has no collider: it slopes)
else if (HOUSE) setBounds(houseBounds);
// the gym: only the world's edge (its halls are boxes of colliders)
else if (GYM) setBounds(worldEdge);
// the volcano: the hero is kept out of its slope, its crater's wall and the lava spine
else if (VOLCANO) { setBounds(level.bounds); initVolcanoDynamics(level); }
setFields(level.fields || []);                 // the city's grav beams, the sky's thermals
setHolds(level.holds || null);                 // the jungle's lianas and zip lines
setLand(level.landAt || null, level.land || null);   // the island's paths: the ground itself
// progress on every map: the metres walked along the path, not the height
// (the climbs get their distances here; the routes are laid out with them)
if (!ROUTE) measureClimb(level);
const SUMMIT = level.routeLen;
// a height kept from before (records, saves, ghosts of the climbs) as a distance
const fromHeight = (y) => (level.distAtHeight ? level.distAtHeight(y) : y);
if (!records.dist) {
  if (!ROUTE) for (const m of ['normal', 'hardcore']) records.height[m] = Math.floor(fromHeight(+records.height[m] || 0));
  records.dist = 1;
  saveRecords();
}
// a saved run's progress (a save from before, on a climb, kept only the height)
const savedProg = (r) => Math.max(0, ROUTE || r.dist ? +r.prog || 0 : fromHeight(+r.y || 0));
setupComposer();
// the sky road's zone signs: the name of the zone and its height
const signText = (z, top) => [t('s' + (z + 1)).toUpperCase(), `${Math.round(fromHeight(top))} m`];
const world = JUNGLE ? new JungleWorld(scene, level, renderer, { quality: worldQ })
  : TOWN ? new TownWorld(scene, level, renderer, { quality: worldQ })
  : PEAK_MAP ? new PeakWorld(scene, level, renderer, { quality: worldQ })
  : SHOP ? new MarketWorld(scene, level, renderer, { quality: worldQ })
  : LIVRE ? new BookWorld(scene, level, renderer, { quality: worldQ, lang: settings.lang })
  : FUNFAIR ? new FairWorld(scene, level, renderer, { quality: worldQ, lang: settings.lang })
  : STATION ? new StationWorld(scene, level, renderer, { quality: worldQ, lang: settings.lang })
  : SKY ? new SkyWorld(scene, level, renderer, { quality: worldQ, signText })
  : HOUSE ? new HouseWorld(scene, level, renderer, { quality: worldQ })
  : GYM ? new GymWorld(scene, level, renderer, { quality: worldQ })
  : VOLCANO ? new VolcanoWorld(scene, level, renderer, { quality: worldQ })
  : RIVER ? new RiverWorld(scene, level, renderer, { quality: worldQ })
  : CITY ? (WORLD === 'neon' ? new CityWorld(scene, level, renderer, { quality: worldQ }) : new RealCityWorld(scene, level, renderer, { quality: worldQ }))
    : WORLD === 'real' ? new RealWorld(scene, level, renderer, { quality: worldQ })
      : new World(scene, level, renderer, { quality: worldQ });
world.postFX = !!composer;
// panes of glass and the like, joined into wide pieces: before every other
// see-through thing (capsules, glows, trails), which they would else paint over
scene.traverse((o) => {
  const m = o.material, g = o.geometry;
  if (!o.isMesh || o.isInstancedMesh || o.renderOrder || !m || !m.transparent || m.depthWrite || m.blending !== THREE.NormalBlending || !m.isMeshStandardMaterial) return;
  if (!g.boundingSphere) g.computeBoundingSphere();
  if (g.boundingSphere.radius > 12) o.renderOrder = -10;
});
const realShadows = WORLD === 'real' && !SKY && worldQ !== 'low';   // (the sky: cloud shadows only)
// the heroes' cloth, leather, skin and fur (heroes/paint.js); lighter on the low levels
heroDetail(renderer);
HERO_FX.lite = worldQ === 'low';
const view = new PlayerView(scene, {
  lights: WORLD === 'neon', blob: !realShadows, guideColor: WORLD === 'real' ? 0xffffff : 0x29f6ff, hero: settings.hero,
});
if (realShadows) view.holder.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
// power-up capsules along the climb and the effect visuals
const pkSpots = placePickups(level);
const pickups = new PickupView(scene, pkSpots);
const fxView = new EffectsView(scene);
fxView.hero = view;   // (the paraglider hangs from the player's hero)
// the finish: fireworks over the goal (glowing at night, bright colours by day)
const fireworks = new Fireworks(scene, { additive: WORLD === 'neon' });
const rig = new CameraRig(camera);
// the river: the camera keeps out of the land, the rocks and the trees as they are drawn
if (RIVER) {
  rig.block = (ox, oy, oz, dx, dy, dz, t) => world.camSolid.sweep(ox, oy, oz, dx, dy, dz, t);
  rig.seeFeet = true;
  rig.towers = level.features.winds;
}
// the house: the camera stays on the hero's side of the roof
if (PEAK_MAP || SHOP || LONG) rig.towers = level.features.towers.map((t) => {
  const [a, b] = t.steps.map((id) => level.colliders[id]), top = level.colliders[t.steps[t.steps.length - 1]];
  return { x: t.x, z: t.z, r: t.r, y0: a.y - 0.7, y1: top.y + top.hy + 0.6, turn: Math.sign((a.x - t.x) * (b.z - t.z) - (a.z - t.z) * (b.x - t.x)) };
});
if (JLIKE) { rig.block = (ox, oy, oz, dx, dy, dz, t) => world.camSolid.sweep(ox, oy, oz, dx, dy, dz, t); rig.seeFeet = true; }
if (HOUSE || VOLCANO) rig.block = (ox, oy, oz, dx, dy, dz, t) => world.camSolid.sweep(ox, oy, oz, dx, dy, dz, t);
const sound = new Sound();
const skyAudio = SKY ? new SkyAudio(sound, level) : null;
const houseAudio = HOUSE ? new HouseAudio(sound, level) : null;
const gymAudio = GYM ? new GymAudio(sound, level) : null;
const volcanoAudio = VOLCANO ? new VolcanoAudio(sound, level, world) : null;
const jungleAudio = JUNGLE ? new JungleAudio(sound, level, world) : TOWN ? new TownAudio(sound, level, world) : PEAK_MAP ? new PeakAudio(sound, level, world) : SHOP ? new MarketAudio(sound, level) : LIVRE ? new BookAudio(sound, level) : FUNFAIR ? new FairAudio(sound, level) : STATION ? new StationAudio(sound, level, world) : null;
// the sky road's weather: gusts, lightning on the rods, the fans of the airship
// bases, the wind bands above the storm (all from the hazard clock, so it repeats)
const weather = SKY ? new SkyWeather(level) : null;
if (SKY) { world.weather = weather; setWind((p, dt) => weather.wind(p, dt, G.T)); }
else if (INDOOR) setWind(makeHouseWind(level));      // the fans beside the way
else if (VOLCANO) setWind(makeVolcanoWind(level));   // the vents of hot gas
else setWind(null);
const input = new Input({ layer: $('touch-layer'), joyBase: $('joy-base'), joyKnob: $('joy-knob'), jumpBtn: $('jump-btn'), canvas });
const ctlEls = { jump: $('jump-btn'), pause: $('btn-pause'), pcp: $('pcp-btn'), emo: $('emo-btn'), joyBase: $('joy-base'), joyKnob: $('joy-knob') };
const relayout = () => applyLayout(settings.layout, ctlEls, input);
const GUIDE_COLOR = WORLD === 'real' ? 0xffffff : 0x29f6ff;
function applyContrast() {
  view.setContrast(settings.contrast, GUIDE_COLOR);
  if (world.setContrast) world.setContrast(settings.contrast);
}

// ghost of the best climb
const recorder = new GhostRecorder();
const ghost = new GhostView(scene, WORLD === 'real' ? 0xbfe6ff : 0x29f6ff);
const ghostKey = (m) => 'ghost.' + m;
function loadGhost(m) {
  const g = isRecMode(m) ? store.load(ghostKey(m), null) : null;
  return g && g.v === LEVEL_VERSION && Array.isArray(g.data) ? g : null;
}
let ghostData = null;
// the ghost to race: your own best, or a friend's that came in a multiplayer room
const friendGhosts = () => (store.load('fghosts', []) || []).filter((g) => g && g.v === LEVEL_VERSION && Array.isArray(g.data) && typeof g.name === 'string');
function useGhost() {
  const fg = settings.ghostPick !== 'me' && isRecMode(G.mode) ? friendGhosts().find((g) => g.name === settings.ghostPick) : null;
  ghostData = fg || loadGhost(G.mode);
  ghost.set(ghostData);
}
// keep the current recording across app restarts (written when the game pauses)
function persistRecording() {
  if (!G.hasRun || !recorder.ok || !isRecMode(G.mode) || G.state === 'win') return;
  store.save('ghostRec', { runId: G.runId, mode: G.mode, data: encode(recorder.d) });
}
// a run ends (finished or abandoned): does it make a better ghost?
function offerGhost(finished) {
  if (!G.hasRun || !recorder.ok || !isRecMode(G.mode) || recorder.count < GHOST_HZ * 5) return;
  const old = loadGhost(G.mode);
  const better = finished
    ? !old || !old.finished || G.time < old.time
    : !old || (!old.finished && G.runBest > (old.dist || ROUTE ? old.maxY : fromHeight(old.maxY)) + 1);
  if (!better) return;
  store.save(ghostKey(G.mode), { v: LEVEL_VERSION, finished, time: G.time, maxY: G.runBest, dist: 1, hero: settings.hero, data: encode(recorder.d) });
}

// achievements
let achQueue = [], achBusy = false, achShowing = null;
// on the summit screen new achievements are listed in the panel instead of popping up over it
function addWinAch(a) {
  const box = $('win-ach');
  if (box.querySelector(`[data-id="${a.id}"]`)) return;
  box.insertAdjacentHTML('beforeend', `<span class="wa" data-id="${a.id}"><i>${a.icon}</i>${a[getLang()][0]}</span>`);
  box.classList.add('on');
}
function showAch(a) {
  if (G.state === 'win') { addWinAch(a); return; }
  achQueue.push(a);
  if (achBusy) return;
  const next = () => {
    const x = achQueue.shift();
    if (!x) { achBusy = false; achShowing = null; return; }
    achBusy = true; achShowing = x;
    const el = $('ach-toast');
    el.querySelector('i').textContent = x.icon;
    el.querySelector('small').textContent = t('achUnlocked');
    el.querySelector('b').textContent = x[getLang()][0];
    el.classList.toggle('low', G.state !== 'playing');
    noteHost(el);
    el.classList.add('show');
    sound.checkpoint();
    vibrate([15, 50, 15]);
    setTimeout(() => { el.classList.remove('show'); setTimeout(next, 450); }, achQueue.length ? 1700 : 2600);
  };
  next();
}
const ach = new Achievements(showAch);
// The profile's figures (kept with the achievements' counters, synced with
// them; shown on the player's card in the leaderboards): the way climbed (m,
// new ground along the map), the way travelled (m: walked, run, flown, up),
// the time played (s; and on each map, with each hero: the favourites), the
// tricks, the longest series. Gathered here, put in every 10 s (and on a save).
const pst = { d: 0, w: 0, t: 0, T: 0, x: NaN, y: 0, z: 0 };
// The goals of the day (src/daily/days.js, DAY_GOALS in this order: the way,
// the time, the steps, the flight, the tricks, the flags): a few sums a frame,
// looked at once a second.
const goalAcc = new Float64Array(6), goalNow = { t: 0, idle: 0, on: null, a: null, b: null };
const NO_STEP = new Set(['ground', 'spire']);
function goalFrame(ft, mv) {
  // (left alone for half a minute: nothing counts until the hero is led again)
  const w = goalNow, g = player.ground;
  w.idle = inp.mx || inp.mz || inp.jumpHeld ? 0 : w.idle + ft;
  if (w.idle < 30) {
    goalAcc[0] += mv; goalAcc[1] += ft;
    // the paraglider, the long jumps on the moon, the rising air, a booster's flight
    if (!player.grounded && G.respawnT < 0 && (player.gliding || player.lifting || player.boost > 0 || G.fx.t.moon > 0) && !player.hang && !player.hold) goalAcc[3] += ft;
    // a step: another platform than the last two
    if (g && g !== w.on) { if (g !== w.a && g !== w.b && !NO_STEP.has(g.kind)) goalAcc[2]++; w.b = w.a; w.a = w.on = g; }
  }
  if ((w.t += ft) >= 1) {
    w.t = 0;
    const ev = daily.addGoals(goalAcc);
    if (ev && dayUI) dayUI.goalsDone(ev);
  }
}
function statFlush() {
  pst.T = 0;
  if (pst.d >= 1) { const m = Math.floor(pst.d); pst.d -= m; ach.add('dist', m); }
  if (pst.w >= 1) { const m = Math.floor(pst.w); pst.w -= m; ach.add('walk', m); }
  if (pst.t >= 1) {
    const s = Math.floor(pst.t);
    pst.t -= s;
    ach.add('ptime', s); ach.add('tm_' + MAP, s); ach.add('th_' + settings.hero, s);
  }
  if (scoreOn()) ach.best('series', score.best);
}
// points and the series of the run (score.js); the player's level and looks (cosmetics.js)
// (each platform's step along the way: a jump that leaves one out is a trick)
const stepOrder = new Int32Array(cols.length).fill(-1);
if (level.path) level.path.forEach((e, i) => { for (const id of e.ids) if (id >= 0 && id < cols.length && stepOrder[id] < 0) stepOrder[id] = i; });
const score = new Score(cols.length, stepOrder);
const profile = new Profile(baseStore, settings.hero);
// ---------------------------------------------------------------- the account
// (the nickname, and the progress kept in the cloud: src/account/account.js)
const accURL = (() => { const q = /[?&]acc=([^&]+)/.exec(location.search); return q ? decodeURIComponent(q[1]) : accountsURL(ONLINE_URL); })();
// (a test may name its own server and Google client: ?acc=...&gcid=...)
const accParam = (k) => { const q = new RegExp('[?&]' + k + '=([^&]+)').exec(location.search); return q ? decodeURIComponent(q[1]) : ''; };
const account = new Account({
  url: accURL,
  googleClient: accParam('gcid'),
  flush: () => { statFlush(); if (ach.dirty) ach.save(); if (profile.dirty) profile.save(); if (recDirty) saveRecords(); daily.flush(true); },
  playing: () => G.state === 'playing',
  apply: () => reloadProgress(),
  changed: () => { if (booted) accountChip(); },
});
// something new to keep (an achievement, a record, the level...): to the cloud a little later
const ACC_KEYS = /^(ach|profile|daily|([a-z]+\.)?(records|crystals|idols|idolsV|probes|probesV))$/;
baseStore.onSave((k) => { if (ACC_KEYS.test(k)) account.soon(); });
// the Mountain of Days (src/daily/): a step and a gift for every day the game is opened
let dayUI = null;
const daily = new Daily({
  store: baseStore, account,
  points: (v) => { profile.readDays(); for (const u of profile.add(v)) levelUp(u); profile.save(); if (booted) heroChip(); },
  changed: () => { profile.readDays(); if (dayUI) dayUI.changed(); },
});
let accUI = null, lvInfo = null, board = null, adminUI = null;
function accountChip() { if (accUI) accUI.chip(); }
const sparkles = new Sparkles(scene);
const studio = new Studio(scene);   // (the hero screen's spotlights)
const trailAcc = { acc: 0 };
view.castsShadow = realShadows;
wearOutfit(view, profile.look.outfit);
wearHat(view, profile.look.hat);
wearBack(view, profile.look.back);
fxView.setChute(profile.look.chute);
fxView.setWing(profile.look.wing);
const pet = new Pet(scene);   // the companion that flies beside the hero
pet.set(profile.look.pet);

const player = createPlayer(0, 0, 0);
const inp = { mx: 0, mz: 0, jumpPressed: false, jumpHeld: false };
const prev = { x: 0, y: 0, z: 0 };

const G = {
  state: 'menu',      // menu | playing | paused | win
  mode: settings.mode,
  T: 0, acc: 0, time: 0, jumps: 0, falls: 0,
  cp: 0, zone: 0, runBest: 0,
  respawnT: -1, saveT: 0, hudT: 0, hintT: 0, menuT: 0,
  hasRun: false,
  moveYaw: 0, yawDebt: 0, manualT: 9, stickWas: false, heroIdx: 0,
  runId: 0, splits: [], pcp: null, cpsHit: 0, maxDrop: 0,
  fx: emptyEffects(),  // active power-ups: timers (t) and one-shot charges (n)
  pk: {},              // capsules taken: index -> run time when taken
  safe: null,          // last spot stood on firmly (where the rescue bubble brings you back)
  low: null,           // the paraglider: how low a glide took you on purpose (the fall back
                       // to the flag counts from there, not from the flag; null: from the flag)
  rescue: null,        // rescue bubble flight in progress
  prog: 0,             // river, city: distance along the route of the last platform stood on
  wet: 0,              // river: falls into the water this run
  beamed: false,       // city: in a grav beam now
};
// points count in the real runs and in multiplayer (not in practice, nor in tag: that is a chase)
const scoreOn = () => G.mode !== 'practice' && !(G.mp && G.mp.run && G.mp.run.mode === 'tag');
// the store: the tall boxes go over as the hero comes near them, and are bridges then
// (the book: the strips of paper fold out as he comes)
function shopStep(T) {
  const c = level.near(player, T, G.mp && LONG ? theOthers() : null);
  if (c) { jungleAudio.topple(false); shopFalls.push(c); }
  for (let i = shopFalls.length - 1; i >= 0; i--) { const q = shopFalls[i]; if (q.solid || q.crumbleT < 0) { shopFalls.splice(i, 1); if (q.solid) { jungleAudio.topple(true); addShake(0.12); } } }
}
const shopFalls = [];
const theOthers = () => { others.length = 0; for (const e of G.mp.remotes.map.values()) if (e.cur) others.push({ x: e.cur.x, y: e.cur.y, z: e.cur.z, plat: e.plat }); return others; };
const others = [];
// moving platforms: the sky road adds its own (baskets under balloons, the
// swing), set after the common ones in the same step
const nearby = new Near(level);   // the platforms round the hero: all that a step of the physics looks at
function moveDyn(list, T, stable) {
  updateDynamics(list, T, stable);
  if (SKY || INDOOR || VOLCANO) updateSkyDynamics(list, T);   // (the house's pendulums swing the same way)
}
function stepDyn(T, stable = 0, list = level.dynamic) {
  moveDyn(list, T, stable);
  if (VOLCANO) updateVolcanoDynamics(level, T);            // geysers, pools, falls and bombs of lava
  if (JUNGLE || PEAK_MAP) updateJungleDynamics(level, T);  // the turtles dive; the sea comes over the low stones
}
// the sky road: the lost weather probes found (kept for good, across runs)
// (the indices belong to one laying of the road: a new LEVEL_VERSION starts the hunt over)
const probesFound = new Set(SKY && store.load('probesV', 2) === LEVEL_VERSION ? (store.load('probes', []) || []).filter((i) => Number.isInteger(i)) : []);
if (SKY && store.load('probesV', 2) !== LEVEL_VERSION) { store.save('probesV', LEVEL_VERSION); store.save('probes', [...probesFound]); }
function syncProbes() { if (SKY) level.probes.forEach((p, i) => world.setProbeTaken(i, probesFound.has(i))); }
syncProbes();
// the volcano: the fire crystals found (kept for good, across runs)
const crystalsFound = new Set(VOLCANO ? (store.load('crystals', []) || []).filter((i) => Number.isInteger(i)) : []);
// the account brought more from the cloud (another phone, or the progress
// kept from before): the game takes it in (everything only ever grows)
function reloadProgress() {
  ach.reload();
  daily.reload();
  const look = JSON.stringify(profile.look);
  profile.reload();
  if (JSON.stringify(profile.look) !== look) applyLook();
  const r = store.load('records', null);
  if (r) {
    for (const k of ['height', 'score']) if (r[k]) records[k] = { ...records[k], ...r[k] };
    if (r.v === LEVEL_VERSION) { if (r.time) records.time = r.time; if (r.splits) records.splits = r.splits; }
  }
  const refill = (set, key, vKey, v0) => {
    if (vKey && store.load(vKey, v0) !== LEVEL_VERSION) return;
    for (const i of store.load(key, []) || []) if (Number.isInteger(i)) set.add(i);
  };
  if (VOLCANO) { refill(crystalsFound, 'crystals'); syncCrystals(); }
  if (JLIKE) { refill(idolsFound, 'idols', 'idolsV', 1); syncIdols(); }
  if (SKY) { refill(probesFound, 'probes', 'probesV', 2); syncProbes(); }
  if (booted && $('scr-title').classList.contains('on')) refreshTitle();
}
function syncCrystals() { if (VOLCANO) level.crystals.forEach((c, i) => world.setCrystalTaken(i, crystalsFound.has(i))); }
syncCrystals();
function checkCrystals() {
  const px = player.x, py = player.y + 0.8, pz = player.z, R = VOLCANO_CFG.CRYSTAL_R;
  level.crystals.forEach((c, i) => {
    if (crystalsFound.has(i) || Math.abs(c.y - py) > R + 0.8 || Math.hypot(c.x - px, c.z - pz) > R) return;
    crystalsFound.add(i);
    store.save('crystals', [...crystalsFound]);
    world.setCrystalTaken(i, true);
    volcanoAudio.crystal();
    vibrate(30);
    toast(`${t('crystalFound')} ${crystalsFound.size}/${level.crystals.length}`);
    if (scoreOn()) { score.find(); taskDone('find', 1); }
    if (crystalsFound.size >= level.crystals.length) ach.unlock('vo_crystals');
  });
}
// the jungle: the golden idols found (kept for good, across runs)
// (by number: on a re-laid jungle the numbers are other idols, so they start over)
const idolsFound = new Set(JLIKE && store.load('idolsV', 1) === LEVEL_VERSION ? (store.load('idols', []) || []).filter((i) => Number.isInteger(i)) : []);
if (JLIKE && store.load('idolsV', 1) !== LEVEL_VERSION) { store.save('idolsV', LEVEL_VERSION); store.save('idols', [...idolsFound]); }
function syncIdols() { if (JLIKE) level.idols.forEach((d, i) => world.setIdolTaken(i, idolsFound.has(i))); }
syncIdols();
// the book: the letters found so far, each in its place in what they say together
function bookPhrase(id) {
  const el = $(id); el.classList.toggle('hidden', !LIVRE || !idolsFound.size); if (!LIVRE) return;
  let i = -1;
  const line = [...SECRET[settings.lang === 'en' ? 'en' : 'bg']].map((c) => { if (!/\p{L}/u.test(c)) return c === ' ' ? '</i> <i>' : c; i++; return idolsFound.has(i) ? `<b>${c}</b>` : '<s>·</s>'; }).join('');
  el.innerHTML = `<small>${t('bookSays')}</small><span><i>${line}</i></span>`;
}
function checkIdols() {
  const px = player.x, py = player.y + 0.8, pz = player.z, R = JCFG.IDOL_R;
  level.idols.forEach((d, i) => {
    if (idolsFound.has(i) || Math.abs(d.y - py) > R + 0.8 || Math.hypot(d.x - px, d.z - pz) > R) return;
    idolsFound.add(i);
    store.save('idols', [...idolsFound]);
    world.idolBurst(i);
    world.setIdolTaken(i, true);
    jungleAudio.idol();
    vibrate([10, 30, 10]);
    if (LIVRE) toast(`„${secretLetters(settings.lang)[i]}“ · ${t('letterFound')} ${idolsFound.size}/${level.idols.length}`, false, 2200);
    else toast(`${t(TOWN ? 'keyFound' : PEAK_MAP ? 'dropFound' : SHOP ? 'tokenFound' : FUNFAIR ? 'ticketFound' : STATION ? 'cellFound' : 'idolFound')} ${idolsFound.size}/${level.idols.length}`);
    if (scoreOn()) { score.find(); taskDone('find', 1); }
    if (idolsFound.size >= level.idols.length) ach.unlock(TOWN ? 'tw_keys' : PEAK_MAP ? 'pk_drops' : SHOP ? 'mk_tokens' : LIVRE ? 'bk_letters' : LONG ? LK + 'all' : 'jg_idols');
  });
}
// the jungle's combo: landings (and catches of lianas and zip lines) one after
// another without stopping; from a few on, each one is shown (no sound)
const combo = { n: 0, last: null, idle: 0, best: 0 };
function comboHit(key) {
  if (!JLIKE || G.state !== 'playing' || key === combo.last) return;
  combo.last = key; combo.idle = 0; combo.n++;
  if (combo.n >= JCFG.COMBO.MIN) {
    combo.best = Math.max(combo.best, combo.n);
    comboShow(combo.n);
    if (combo.n >= 15 && G.mode !== 'practice') ach.unlock(TOWN ? 'tw_combo' : PEAK_MAP ? 'pk_combo' : SHOP ? 'mk_combo' : LIVRE ? 'bk_combo' : LONG ? LK + 'combo' : 'jg_combo');
  }
}
function comboStep(dt) {
  if (!combo.n) return;
  // standing still (or slowly) on one spot ends it; the flight between does not
  if (player.grounded && !player.hold) combo.idle += dt;
  if (combo.idle > JCFG.COMBO.GAP) comboEnd();
}
function comboEnd() {
  if (combo.n >= JCFG.COMBO.MIN) comboShow(0);
  combo.n = 0; combo.last = null; combo.idle = 0;
}
// the combo's counter on the screen (at the top, next to the points)
let comboEl = null;
function comboShow(n) {
  if (!comboEl) {
    comboEl = document.createElement('div');
    comboEl.id = 'combo';
    document.querySelector('#hud .hud-tr').appendChild(comboEl);   // at the top, left of the points
  }
  if (n) {
    comboEl.innerHTML = `<small>${t('combo')}</small>×${n}`;
    comboEl.classList.remove('pop'); void comboEl.offsetWidth; comboEl.classList.add('pop', 'on');
  } else comboEl.classList.remove('on');
}
function checkProbes() {
  const px = player.x, py = player.y + 0.6, pz = player.z, R = SKY_CFG.PROBE_R;
  level.probes.forEach((p, i) => {
    if (probesFound.has(i) || Math.abs(p.y - py) > R + 0.6 || Math.hypot(p.x - px, p.y - py, p.z - pz) > R) return;
    probesFound.add(i);
    store.save('probes', [...probesFound]);
    world.setProbeTaken(i, true);
    skyAudio.probe();
    vibrate(SKY_CFG.VIB.PROBE);
    toast(`${t('probeFound')} ${probesFound.size}/${level.probes.length}`);
    if (scoreOn()) { score.find(); taskDone('find', 1); }
    if (probesFound.size >= level.probes.length) ach.unlock('sk_probes');
  });
}
// a light camera shake (the sky road: hard landings; switchable)
let shakeK = 0;
const addShake = (k) => { if (settings.shake) shakeK = Math.max(shakeK, k); };
// the sky road's weather, once a step (in the run) or once a frame (behind the menu)
function stepWeather(T, dt, p) {
  weather.update(T, dt, p, camera.position.y);
  weatherEvents(!!p);
}
// what the weather did: sound, flash, shake and vibration (only in the run)
function weatherEvents(live) {
  const cy = camera.position.y;
  for (const e of weather.events) {
    if (e.t === 'gustWarn') { if (live) skyAudio.gustWarn(); }
    else if (e.t === 'gust') { if (live) { skyAudio.gust(); addShake(SKY_CFG.SHAKE.GUST); vibrate(SKY_CFG.VIB.GUST); } }
    else if (e.t === 'thunder') { world.storm.farFlash(0.25 + 0.35 / (1 + e.d)); skyAudio.thunder(e.d, live ? 1 : 0.5); }
    else if (e.t === 'rodWarn') {
      const r = e.rod, d = Math.hypot(r.x - camera.position.x, r.y1 - cy, r.z - camera.position.z);
      if (live && d < 45) skyAudio.crackle(1 - d / 50);
    } else if (e.t === 'strike') {
      world.storm.strike(e.i);
      const r = e.rod, d = Math.hypot(r.x - camera.position.x, r.y1 - cy, r.z - camera.position.z);
      skyAudio.thunder(Math.min(3, d / 40), live ? 1 : 0.5);
      if (live) {
        const k = e.hit ? 1 : Math.max(0, 1 - d / 60);
        addShake(SKY_CFG.SHAKE.STRIKE * k);
        if (k > 0.3) vibrate(SKY_CFG.VIB.STRIKE);
      }
    } else if (e.t === 'fanHit') { skyAudio.fanHit(); addShake(SKY_CFG.SHAKE.LAND); vibrate(SKY_CFG.VIB.FAN); }
  }
  weather.events.length = 0;
}
// the music of this map (music/pieces.js); how far up the hero is builds it up
const PIECE = `${MAP}:${WORLD}`;

// ---------------------------------------------------------------- map helpers
// How far the hero has come, on every map: the distance along the path of the
// last platform of it stood on.
const progNow = () => G.prog;
function trackProg() {
  const g = player.ground;
  if (!player.grounded || !g) return;
  if (level.distOf) { const d = level.distOf.get(g.id); if (d !== undefined) G.prog = d; return; }
  // (the island's paths: how far along on foot)
  if (level.land && g === level.land) { G.prog = level.progAt(course.project(player.x, player.z, course.hint).s); return; }
  const i = level.stepOf.get(g.id);
  if (i !== undefined) G.prog = level.path[i].R;
}
// the zone the hero is in now (on a route: of the platform last stood on)
let zoneHere = 0;
function zoneNow() {
  if (!ROUTE) return zoneAtY(Math.max(0, player.y));
  const g = player.ground;
  // (the ground of the island's paths is one for them all: its zone is where the hero stands)
  if (level.land && player.grounded && g === level.land) zoneHere = peakZoneAt(course.project(player.x, player.z, course.hint).s);
  else if (player.grounded && g && g.kind !== 'ground' && g.zone !== undefined) zoneHere = g.zone;
  return zoneHere;
}
// the river's water under the hero: falling in counts as a fall
const waterLevel = (x, z) => course.Wd(course.project(x, z, course.hint).s);
// (where the hero is drawn, for the liana in the hands)
const jungleHero = { x: 0, y: 0, z: 0 };
const gripAt = { x: 0, y: 0, z: 0 };
function heldPose(vs, h) {
  const o = h.o;
  vs.hold = h.kind;
  vs.grip = gripAt;
  if (h.kind === 'swing') {
    // the hands on the liana, the body along it: its angle from straight down
    gripAt.x = vs.x; gripAt.y = vs.y + JUNGLE_CFG.SWING.HAND; gripAt.z = vs.z;
    vs.tilt = Math.atan2((gripAt.x - o.x) * o.ux + (gripAt.z - o.z) * o.uz, o.y - gripAt.y);
    vs.swingW = h.w;
  } else {
    // the bar under the cable, right over the hero
    const t = Math.max(0, Math.min(1, ((vs.x - o.ax) * o.ux + (vs.z - o.az) * o.uz) / o.L));
    gripAt.x = o.ax + (o.bx - o.ax) * t; gripAt.z = o.az + (o.bz - o.az) * t;
    gripAt.y = cableY(o, t) - JUNGLE_CFG.ZIP.BAR;
  }
}
// the jungle: the water under the hero, or the forest floor where the bank is higher
const jungleFloor = (x, z) => {
  const g = world.groundAt(x, z, course.hint);
  if (PEAK_MAP) {
    // (the sea and the river; the white of the clouds and the depth of the snow's cracks are no water)
    const s = course.project(x, z, course.hint).s, w = world.waterAt(s);
    return g > w ? { y: g, wet: false } : { y: w, wet: peakZoneAt(s) < 6 };
  }
  // (the store: whoever touches its floor goes back to the last flag; on the roof there are two floors, one over the other)
  if (LONG) return { y: course.W(course.project(x, z, course.hint).s), wet: false };   // (the book: the page under him; the fair: its ground)
  if (SHOP) { const p = course.project(x, z, course.hint); return { y: course.floorBelow(p.s, p.d, player.y), wet: false }; }
  const w = JCFG.WATER;
  return g > w ? { y: g, wet: false } : { y: w, wet: true };
};
// the city: the streets far below are the drop
const voidLevel = (x, z) => course.voidAt(x, z);
// power-ups: never in Hardcore, and the player can switch them off for a clean climb
const pwOn = () => (G.mp ? G.mp.run.pw !== false : settings.powerups !== false && G.mode !== 'hardcore');
function onPowerupsToggle() {
  if (!pwOn()) {
    G.fx = emptyEffects(); G.rescue = null;
    if (G.mode === 'normal') G.pcp = null;   // a pocket flag goes with them
  }
  syncFlag(); syncPointBtn(); updatePwHud();
  pickups.setVisible(pwOn());
  if (G.hasRun) saveRun();
}
// a taken capsule comes back after PK_RESPAWN seconds of run time
function pkTaken(i) {
  const t0 = G.pk[i];
  if (t0 === undefined) return false;
  if (G.time - t0 >= PK_RESPAWN || G.time < t0) { delete G.pk[i]; return false; }
  return true;
}
// the dog and the cat always have the ledge grab: in every mode, with or without power-ups
const innateGrab = () => HEROES[heroIndex(settings.hero)].skill === 'grab';
// how tall the hero is (for the glider, the bubble and the arc)
const heroTop = () => (view.rig.quad ? 0.62 : 1.75);

// ---------------------------------------------------------------- helpers
const fmtTime = (s) => {
  s = Math.max(0, s);
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  const h = Math.floor(m / 60);
  return h ? `${h}:${String(m % 60).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
};
// vibration strength: longer pulses feel stronger on phone motors
const vibrate = (p) => {
  const k = settings.vib;
  if (!(k > 0) || !navigator.vibrate) return;
  const f = 0.35 + 1.3 * k;
  const pat = Array.isArray(p) ? p.map((v, i) => (i % 2 ? v : Math.max(4, Math.round(v * f)))) : Math.max(4, Math.round(p * f));
  try { navigator.vibrate(pat); } catch { /* ignore */ }
};
const copyPrev = () => { prev.x = player.x; prev.y = player.y; prev.z = player.z; };

let toastTimer = 0;
// A notice while playing goes in the lane at the side (#notes, under the
// height): never over the middle of the screen, where the hero and the way are;
// in the menus it is shown as before, by itself.
function noteHost(el) {
  const host = $('hud').classList.contains('hidden') ? document.body : $('notes');
  if (el.parentNode !== host) { el.classList.remove('show'); host.appendChild(el); void el.offsetWidth; }
}
function toast(text, bad = false, ms = 1600) {
  const el = $('toast');
  el.textContent = text;
  el.classList.toggle('bad', bad);
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}
let bannerTimer = 0;
function zoneBanner(z, delta = null) {
  const el = $('zone-banner');
  const sp = el.querySelector('.zb-split');
  sp.textContent = settings.splits && isRecMode(G.mode) && z > 0 ? `${fmtSplit(G.time)}${delta == null ? '' : '   ' + fmtDelta(delta)}` : '';
  sp.className = 'zb-split ' + (delta == null ? '' : delta <= 0 ? 'good' : 'bad');
  el.querySelector('.zb-small').textContent = `${t('zone')} ${z + 1}`;
  const big = el.querySelector('.zb-big');
  big.textContent = t(zoneKey(z));
  const c = WORLD === 'real' ? ZONE_TEXT[z] : '#' + (CITY ? CITY_ZONES : ZONES)[z].color.toString(16).padStart(6, '0');
  big.style.color = c;
  big.style.textShadow = WORLD === 'real' ? '0 2px 14px rgba(0,0,0,0.6)' : `0 0 18px ${c}`;
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function buildProgressTicks() {
  const track = document.querySelector('#progress .track');
  track.querySelectorAll('.tick').forEach((e) => e.remove());
  level.checkpoints.forEach((cp, i) => {
    if (i === 0 || cp.goal) return;
    const d = document.createElement('div');
    d.className = 'tick';
    d.dataset.i = i;
    d.style.bottom = (cp.dist / SUMMIT * 100) + '%';
    track.appendChild(d);
  });
}

// ---------------------------------------------------------------- run state
function spawnAt(cpIndex) {
  G.footY = null;
  const cp = level.checkpoints[cpIndex];
  const heading = Math.atan2(cp.nx - cp.x, cp.nz - cp.z);
  placePlayer(player, cp.x, cp.y, cp.z, heading);
  copyPrev();
  rig.snap(cp.x, cp.y, cp.z, heading);
}

function snapshot() {
  return {
    v: LEVEL_VERSION, mode: G.mode, x: player.x, y: player.y, z: player.z,
    vx: player.vx, vy: player.vy, vz: player.vz, facing: player.facing, camYaw: rig.yaw, camPitch: rig.pitch,
    cp: G.cp, cpv: level.cpv || 1, time: G.time, jumps: G.jumps, falls: G.falls, T: G.T, zone: G.zone, runBest: G.runBest,
    date: Date.now(), hero: settings.hero, world: WORLD,
    runId: G.runId, splits: G.splits, pcp: G.pcp, cpsHit: G.cpsHit,
    fx: G.fx, pk: G.pk, pkv: PK_VERSION, safe: G.safe, low: G.low, prog: G.prog, dist: 1, wet: G.wet, map: MAP,
    sc: score.save(),
  };
}
function saveRun() {
  if (!G.hasRun || G.state === 'win') return;
  store.save('run', snapshot());
}
function loadRun() {
  const r = store.load('run', null);
  return r && r.v === LEVEL_VERSION ? r : null;
}
// manual save slots
const SLOTS = 3;
const loadSlot = (i) => store.load('slot' + i, null);

function newGame() {
  offerGhost(false); // the run being abandoned may still be the best so far
  G.mode = settings.mode;
  G.T = 0; G.acc = 0; G.time = 0; G.jumps = 0; G.falls = 0; G.cp = 0; G.zone = 0; G.runBest = 0;
  G.respawnT = -1; G.hasRun = true;
  G.runId = Date.now(); G.splits = []; G.pcp = null; G.cpsHit = 0;
  G.fx = emptyEffects(); G.pk = {}; G.safe = null; G.rescue = null; G.low = null;
  G.prog = 0; G.wet = 0; zoneHere = 0; G.beamed = false;
  score.reset(); scoreHud(true);
  taskFrom();
  recorder.reset(G.runId);
  store.remove('ghostRec');
  useGhost();
  resetDynamics(level); if (JUNGLE || PEAK_MAP) resetJungleDynamics(level);
  stepDyn(0);
  spawnAt(0);
  world.setCheckpointState(hasCP() ? 0 : -1);
  startPlaying();
  setTimeout(() => zoneBanner(0), 300);
  showHint();
  saveRun();
}

function continueGame(from) {
  const r = from || loadRun();
  if (!r) { newGame(); return; }
  if (from && G.hasRun && G.runId !== r.runId) offerGhost(false);
  G.mode = ['normal', 'hardcore', 'practice'].includes(r.mode) ? r.mode : 'normal';
  G.T = r.T || 0; G.acc = 0; G.time = r.time; G.jumps = r.jumps; G.falls = r.falls;
  // (a run saved before the jungle's and the town's flags were thinned: its flag now)
  const cpOk = (i) => (Number.isInteger(i) && i >= 0 && i < level.checkpoints.length ? i : 0);
  G.cp = cpOk(level.cpMap && (r.cpv || 1) !== level.cpv ? level.cpMap[r.cp] : r.cp); G.zone = r.zone || 0; G.runBest = ROUTE || r.dist ? +r.runBest || +r.prog || 0 : fromHeight(r.runBest || r.y); G.respawnT = -1; G.hasRun = true;
  G.runId = r.runId || 0; G.splits = Array.isArray(r.splits) ? r.splits.slice() : []; G.pcp = r.pcp || null; G.cpsHit = r.cpsHit || 0;
  G.fx = pwOn() ? sanitizeEffects(r.fx) : emptyEffects();
  G.pk = r.pkv === PK_VERSION && r.pk && typeof r.pk === 'object' ? Object.assign({}, r.pk) : {};
  G.safe = r.safe && typeof r.safe.y === 'number' ? r.safe : null; G.rescue = null;
  G.low = Number.isFinite(r.low) ? r.low : null;
  G.prog = savedProg(r); G.wet = +r.wet || 0; zoneHere = G.zone;
  score.load(r.sc); scoreHud(true);
  taskFrom();
  if (G.mode === 'hardcore' || (G.mode === 'normal' && !pwOn())) G.pcp = null;
  // pick the ghost recording of this run back up, if it was kept
  const rec = store.load('ghostRec', null);
  recorder.reset(G.runId);
  if (rec && G.runId && rec.runId === G.runId && Array.isArray(rec.data)) {
    let x = 0, y = 0, z = 0, f = 0;
    for (let i = 0; i + 3 < rec.data.length; i += 4) {
      x += rec.data[i]; y += rec.data[i + 1]; z += rec.data[i + 2]; f += rec.data[i + 3];
      const g = ((f % 2) + 2) % 2;
      recorder.d.push(x / 100, y / 100, z / 100, (f - g) / 200, g);
    }
    recorder.trim(G.time);
    // a gap (the autosave was newer than the recording): fill it with the saved spot
  } else recorder.ok = !G.runId ? false : G.time < 1; // no recording to continue
  useGhost();
  resetDynamics(level); if (JUNGLE || PEAK_MAP) resetJungleDynamics(level);
  stepDyn(G.T);
  placePlayer(player, r.x, r.y + 0.02, r.z, r.facing);
  player.vx = r.vx || 0; player.vy = r.vy || 0; player.vz = r.vz || 0;
  copyPrev();
  rig.snap(r.x, r.y, r.z, r.facing);
  if (typeof r.camYaw === 'number') rig.yaw = r.camYaw;
  if (typeof r.camPitch === 'number') rig.pitch = r.camPitch;
  world.setCheckpointState(hasCP() ? G.cp : -1);
  startPlaying();
  if (from) saveRun();
}

function startPlaying() {
  stopCele();
  G.state = 'playing';
  G.moveYaw = rig.yaw;
  sound.setLevel(progNow() / SUMMIT);
  sound.setPiece(PIECE);
  showScreen(null);
  $('hud').classList.remove('hidden');
  const touchUI = isTouch || input.usedTouch;
  $('jump-btn').classList.toggle('hidden', !touchUI);
  $('btn-pause').classList.remove('hidden');
  syncPointBtn();
  syncFlag();
  pickups.setVisible(pwOn());
  updatePwHud();
  scoreHud(true);
  relayout();
  document.body.classList.add('playing');
  document.body.classList.remove('paused');
  input.releaseAll();
  input.enabled = true;
  sound.resume();
  goFullscreen();
}

// small figures side by side: a word over a number (the main one in the accent)
const figs = (list) => list.filter(Boolean).map(([k, v, hi]) => `<span${hi ? ' class="hi"' : ''}><small>${t(k)}</small><b>${v}</b></span>`).join('');
function pause() {
  if (G.state !== 'playing') return;
  G.state = 'paused';
  document.body.classList.add('paused');
  input.enabled = false;
  input.releaseAll();
  if (document.pointerLockElement) document.exitPointerLock();
  $('btn-tocp').classList.toggle('hidden', !hasCP());
  $('tocp-label').textContent = t(G.pcp ? 'toPoint' : 'toCheckpoint');
  $('zone-pick').classList.toggle('hidden', G.mode !== 'practice');
  // multiplayer: no saving or restarting; "menu" goes back to the room
  const inMp = !!G.mp;
  $('btn-save').classList.toggle('hidden', inMp);
  $('btn-restart').classList.toggle('hidden', inMp);
  $('pause-tiles').classList.toggle('two', inMp);
  $('menu-label').textContent = t(inMp ? 'mpLobbyT' : 'menuT');
  $('pause-stats').innerHTML = figs([['time', fmtTime(G.time), 1], ['jumps', G.jumps], ['falls', G.falls],
    SKY && ['probes', `${probesFound.size}/${level.probes.length}`],
    VOLCANO && ['crystals', `${crystalsFound.size}/${level.crystals.length}`],
    JLIKE && [TOWN ? 'keys' : PEAK_MAP ? 'drops' : SHOP ? 'tokens' : LIVRE ? 'letters' : FUNFAIR ? 'tickets' : STATION ? 'cells' : 'idols', `${idolsFound.size}/${level.idols.length}`]]);
  // the sky road is built zone by zone: only the zones there are can be jumped to
  document.querySelectorAll('#zone-seg button').forEach((b) => b.classList.toggle('hidden', SKY && +b.dataset.z >= SKY_CFG.BUILT_ZONES));
  bookPhrase('pause-phrase');
  dayLine('pause-task');
  showScreen('scr-pause');
  sound.setWind(0);
  saveRun();
  if (recDirty) saveRecords();
  persistRecording();
  statFlush(); if (ach.dirty) ach.save();
  if (profile.dirty) profile.save();
  daily.flush(true);
  if (dayUI) dayUI.closeTray();
}
function resume() {
  if (G.state !== 'paused') return;
  startPlaying();
}

function toMenu() {
  saveRun();
  if (recDirty) saveRecords();
  persistRecording();
  statFlush(); if (ach.dirty) ach.save();
  if (profile.dirty) profile.save();
  ghost.hide();
  stopCele();
  G.state = 'menu';
  sound.setPiece('menu');
  if (!RIVER && !SKY && !INDOOR && !VOLCANO && !JLIKE) sound.setAmbience(0);
  sound.beatLock(null);
  input.enabled = false;
  input.releaseAll();
  if (document.pointerLockElement) document.exitPointerLock();
  $('hud').classList.add('hidden');
  $('jump-btn').classList.add('hidden');
  $('btn-pause').classList.add('hidden');
  $('pcp-btn').classList.add('hidden');
  document.body.classList.remove('playing', 'paused');
  sound.setWind(0);
  refreshTitle();
  showScreen('scr-title');
}

// the player's own point: the practice point or a pocket flag
function syncFlag() { fxView.setFlag(G.mode !== 'hardcore' ? G.pcp : null); }
function syncPointBtn() {
  const touchUI = isTouch || input.usedTouch;
  const show = G.state === 'playing' && touchUI && (G.mode === 'practice' || ((G.mode === 'normal' || G.mode === 'mp') && pwOn() && (G.fx.n.flag || 0) > 0));
  $('pcp-btn').classList.toggle('hidden', !show);
}
/** how far along the way the player's own point stands (one of an older save: by the step it stands on) */
function pointProg(p) {
  if (Number.isFinite(p.prog)) return p.prog;
  let best = 0, bd = Infinity;
  for (const st of level.path) for (const id of st.ids) { const c = cols[id], d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2 + 4 * (c.y + c.hy - p.y) ** 2; if (d < bd) { bd = d; best = st.R; } }
  return (p.prog = best || 0);
}
function respawnPoint() {
  if (G.pcp && G.mode !== 'hardcore') return G.pcp;
  const c = level.checkpoints[G.cp];
  return { x: c.x, y: c.y, z: c.z, facing: Math.atan2(c.nx - c.x, c.nz - c.z) };
}
function spawnAtPoint() {
  G.rescue = null; G.low = null; G.footY = null;
  if (G.pcp && G.mode !== 'hardcore') {
    const p = G.pcp;
    placePlayer(player, p.x, p.y, p.z, p.facing);
    copyPrev();
    rig.snap(p.x, p.y, p.z, p.facing);
  } else if (G.mp && G.mp.slotOffset) besideCp(G.cp, G.mp.slotOffset);
  else spawnAt(G.cp);
}
// multiplayer: at a flag side by side with the others (where there is ground)
function besideCp(i, off) {
  spawnAt(i);
  const cp = level.checkpoints[i], h = Math.atan2(cp.nx - cp.x, cp.nz - cp.z);
  const x = cp.x + Math.cos(h) * off, z = cp.z - Math.sin(h) * off;
  if (Math.abs(groundBelow(cols, x, cp.y + 0.5, z) - cp.y) < 0.3) { placePlayer(player, x, cp.y, z, h); copyPrev(); rig.snap(x, cp.y, z, h); }
}
// back to the flag (o.force: not as a spirit in Together; o.team: the rope pulled you down with a friend)
function respawn(water = false, o = {}) {
  if (scoreOn()) {
    score.fall(G.prog);
    // (one team: my fall ends the team's series; not the second time for the same fall)
    if (G.mp && !o.team && !o.noCount) G.mp.onFallScore();
  }
  if (!o.force && !o.team && G.mp && G.mp.trySpirit(water)) { G.falls++; toast(t('mpSpirit'), true); sound.fall(); vibrate(40); return; }
  G.respawnT = water ? 0.45 : 0.28;
  $('fade').classList.add('on');
  if (!o.noCount && !o.team) G.falls++;
  toast(o.team || t(water ? 'splash' : o.burn ? 'burned' : o.floor ? floorWord() : 'fell'), true);
  if (water) sound.splash(); else if (!o.burn) sound.fall();
  vibrate(40);
  if (G.mp && !o.team) G.mp.onRespawn();
}
// the river: in the water. The rescue bubble still saves you; otherwise back
// to the last flag (or the start in Hardcore).
function fellInWater(wl) {
  world.splash(player.x, wl, player.z, 1.3);
  if (pwOn() && (G.fx.n.bubble || 0) > 0 && G.safe) { startRescue(); return; }
  G.wet++;
  respawn(true);
}

// the volcano: into lava (a pool, the crater's lake, a fall or a fountain of it).
// The rescue bubble still saves you; otherwise back to the last flag.
function burnedInLava() {
  if (volcanoAudio) volcanoAudio.burn();
  vibrate([40, 30, 60]);
  if (pwOn() && (G.fx.n.bubble || 0) > 0 && G.safe) { startRescue(); return; }
  respawn(false, { burn: true });
}

function win() {
  G.state = 'win';
  $('win-ach').innerHTML = '';
  $('win-rank-t').textContent = '';
  $('win-ach').classList.remove('on');
  if (achShowing) addWinAch(achShowing);
  while (achQueue.length) addWinAch(achQueue.shift());
  document.body.classList.add('paused');
  input.enabled = false;
  input.releaseAll();
  if (document.pointerLockElement) document.exitPointerLock();
  const rec = isRecMode(G.mode);
  const prevBest = rec ? records.time[G.mode] : 0;
  const isBest = rec && (!prevBest || G.time < prevBest);
  const pbSplits = rec ? records.splits[G.mode] : null;
  addSplit(NZONES - 1); // the finish
  // the map climbed to the end: counted (the title menu marks it), the first time a big bonus
  let first = null;
  if (rec) {
    const fin = records.fin || (records.fin = { normal: 0, hardcore: 0 });
    first = { map: !(fin.normal > 0 || fin.hardcore > 0), hard: G.mode === 'hardcore' && !(fin.hardcore > 0) };
    fin[G.mode] = (+fin[G.mode] || 0) + 1;
  }
  if (scoreOn()) score.finish(G.falls, G.mode === 'hardcore', first);
  scoreFrame(0);
  const beatGhost = rec && ghostData && ghostData.finished && G.time < ghostData.time;
  if (rec) {
    if (isBest) { records.time[G.mode] = G.time; records.splits[G.mode] = G.splits.slice(); }
    records.height[G.mode] = Math.max(records.height[G.mode], SUMMIT);
    saveRecords();
    // the time up to the world's leaderboard, then the place in it
    if (board) { const md = G.mode; setTimeout(() => board.placeAfterWin(MAP, md, $('win-rank-t')), 1500); }
    offerGhost(true);
    if (RIVER) {
      ach.unlock('rv_spring');
      if (G.mode === 'hardcore') ach.unlock('rv_hard');
      if (G.wet === 0) ach.unlock('rv_dry');
      if (G.time < 75 * 60) ach.unlock('rv_fast');   // (some 6 km now)
    } else if (CITY) {
      ach.unlock('ct_top');
      if (G.mode === 'hardcore') ach.unlock('ct_hard');
      if (G.falls === 0) ach.unlock('ct_clean');
      if (G.time < 70 * 60) ach.unlock('ct_fast');
    } else if (SKY) ach.unlock('sk_top');
    else if (HOUSE) {
      ach.unlock('hs_top');
      if (G.falls === 0) ach.unlock('hs_clean');
    } else if (GYM) {
      ach.unlock('gy_top');
      if (G.falls === 0) ach.unlock('gy_clean');
    } else if (VOLCANO) {
      ach.unlock('vo_top');
      if (G.falls === 0) ach.unlock('vo_clean');
    } else if (PEAK_MAP) {
      ach.unlock('pk_top');
      if (G.falls === 0 && G.wet === 0) ach.unlock('pk_clean');
      if (idolsFound.size >= level.idols.length) ach.unlock('pk_drops');
      if (G.time < 60 * 60) ach.unlock('pk_fast');
    } else if (SHOP) {
      ach.unlock('mk_top');
      if (G.falls === 0) ach.unlock('mk_clean');
      if (idolsFound.size >= level.idols.length) ach.unlock('mk_tokens');
      if (G.time < 50 * 60) ach.unlock('mk_fast');
    } else if (LONG) {
      ach.unlock(LK + 'top');
      if (G.falls === 0) ach.unlock(LK + 'clean');
      if (idolsFound.size >= level.idols.length) ach.unlock(LIVRE ? 'bk_letters' : LK + 'all');
      if (G.time < 50 * 60) ach.unlock(LK + 'fast');
    } else if (TOWN) {
      ach.unlock('tw_top');
      if (G.falls === 0 && G.wet === 0) ach.unlock('tw_clean');
      if (idolsFound.size >= level.idols.length) ach.unlock('tw_keys');
    } else if (JUNGLE) {
      ach.unlock('jg_top');
      if (G.falls === 0 && G.wet === 0) ach.unlock('jg_clean');
      if (G.time < 55 * 60) ach.unlock('jg_fast');
    } else {
      ach.unlock('summit');
      if (G.mode === 'hardcore') ach.unlock('hardcore');
      if (G.falls === 0) ach.unlock('flawless');
      if (G.time < 60 * 60) ach.unlock('sub15');   // (the ids are from when the tower was shorter)
      if (G.time < 35 * 60) ach.unlock('sub8');
    }
    if (beatGhost) ach.unlock('ghost');
    if (G.mode === 'normal' && G.cpsHit >= level.checkpoints.length - 2) ach.unlock('allcp');
  }
  statFlush(); ach.save(); daily.flush(true);
  store.remove('run');
  store.remove('ghostRec');
  G.hasRun = false;
  ghost.hide();
  $('win-newbest').classList.toggle('on', isBest);
  $('win-ghost').classList.toggle('on', !!beatGhost);
  bookPhrase('win-phrase');
  $('win-stats').innerHTML = figs([['time', fmtTime(G.time), 1], ['jumps', G.jumps], ['falls', G.falls], ['mode', t(G.mode)]]);
  winScore(rec);
  profile.save();
  // split table: zone by zone against the best run before this one
  const tb = $('win-splits');
  tb.innerHTML = '';
  if (rec && settings.splits) {
    G.splits.forEach((v, i) => {
      if (v == null) return;
      const name = i < NZONES - 1 ? `${t('zone')} ${i + 2}` : t('finish');
      const d = pbSplits && pbSplits[i] != null ? v - pbSplits[i] : null;
      tb.insertAdjacentHTML('beforeend', `<span>${name}</span><span>${fmtSplit(v)}</span><span class="${d == null ? '' : d <= 0 ? 'good' : 'bad'}">${d == null ? '' : fmtDelta(d)}</span>`);
    });
  }
  sound.win();
  sound.setWind(0);
  vibrate([30, 60, 30, 60, 80]);
  $('cele').querySelector('b').textContent = t('celeTitle');
  startCele();
}

// ---------------------------------------------------------------- multiplayer runs
// A run in a multiplayer room (src/mp/mp.js): everyone from the start, timed
// by the room's clock. Your own climb stays saved for later, apart from it.
function startMpRun(run, off) {
  mpWatch(false);
  stopCele();
  ghost.hide();
  if (G.hasRun) saveRun();
  G.mp = mp;
  G.mode = 'mp';
  G.T = 0; G.acc = 0; G.time = 0; G.jumps = 0; G.falls = 0; G.cp = 0; G.zone = 0; G.runBest = 0;
  G.respawnT = -1; G.hasRun = false;
  G.runId = run.id; G.splits = []; G.pcp = null; G.cpsHit = 0;
  G.fx = emptyEffects(); G.pk = {}; G.safe = null; G.rescue = null; G.low = null;
  G.prog = 0; G.wet = 0; zoneHere = 0; G.beamed = false;
  score.reset(); scoreHud(true);
  taskFrom();
  document.body.classList.add('mp-run');
  recorder.reset(G.runId);
  ghostData = null; ghost.set(null);
  resetDynamics(level); if (JUNGLE || PEAK_MAP) resetJungleDynamics(level);
  stepDyn(0);
  // side by side with the others, where there is ground
  if (off) besideCp(0, off); else spawnAt(0);
  $('fade').classList.remove('on');
  world.setCheckpointState(0);
  startPlaying();
  showHint();
}
// out of the multiplayer run (back to the room's lobby)
function leaveMpRun() {
  mpWatch(false);
  G.mp = null;
  score.team = 0;
  document.body.classList.remove('mp-run');
  stopCele();
  ghost.hide();
  G.state = 'menu';
  G.mode = settings.mode;
  G.fx = emptyEffects(); G.rescue = null; G.pcp = null; G.respawnT = -1;
  syncFlag();
  sound.setPiece('menu');
  if (!RIVER && !SKY && !INDOOR && !VOLCANO && !JLIKE) sound.setAmbience(0);
  sound.beatLock(null);
  sound.setWind(0);
  input.enabled = false;
  input.releaseAll();
  if (document.pointerLockElement) document.exitPointerLock();
  for (const id of ['hud', 'jump-btn', 'btn-pause', 'pcp-btn']) $(id).classList.add('hidden');
  $('fade').classList.remove('on');
  document.body.classList.remove('playing', 'paused');
  mp.clearDots();
  // the hero behind the lobby: your own climb, or the start
  const r = loadRun();
  if (r) placePlayer(player, r.x, r.y, r.z, r.facing); else spawnAt(0);
  copyPrev();
}
// at the top in a multiplayer run: the cheer, then the room's results
function mpFinish(label) {
  G.state = 'win';
  document.body.classList.add('paused');
  input.enabled = false;
  input.releaseAll();
  if (document.pointerLockElement) document.exitPointerLock();
  ghost.hide();
  statFlush(); if (ach.dirty) ach.save();
  if (scoreOn()) score.finish(G.falls, false);
  scoreFrame(0);
  profile.save();
  sound.win();
  sound.setWind(0);
  vibrate([30, 60, 30, 60, 80]);
  $('cele').querySelector('b').textContent = label;
  startCele();
}
// at the top: watch a friend who is still climbing (the camera follows them; drag to look around)
function mpWatch(on) {
  if (!!G.spec === on) return;
  G.spec = on;
  G.specManualT = 9;
  document.body.classList.toggle('spec', on);
  $('hud').classList.toggle('hidden', !on);
  input.releaseAll();
  if (on) { showScreen(null); input.enabled = true; rig.dist = settings.camDist; }
  else input.enabled = false;
}
// the camera behind the friend being watched (it swings in behind them while they move)
function specCamera(dt, s) {
  const c = input.consumeCamera();
  const base = c.src === 'mouse' ? 0.0024 : 0.0058, k0 = base * settings.sens;
  rig.rotate(-c.dx * k0, (settings.invertY ? -1 : 1) * c.dy * k0);
  if (c.dx || c.dy) G.specManualT = 0; else G.specManualT += dt;
  const sp = Math.hypot(s.vx, s.vz);
  if (G.specManualT < 1.2 || sp < 1.2) return;
  const d = Math.atan2(Math.sin(Math.atan2(-s.vx, -s.vz) - rig.yaw), Math.cos(Math.atan2(-s.vx, -s.vz) - rig.yaw));
  rig.yaw += d * (1 - Math.exp(-dt * 2 * Math.min(1, sp / 5))) * (Math.abs(d) > 2.4 ? 0 : 1);
  rig.pitch += (0.3 - rig.pitch) * (1 - Math.exp(-dt * 1.2));
}
// the rope: a friend fell back to the flag, and you with them
function mpTeamFall(msg) { respawn(false, { team: msg }); }
// co-op: a friend raised a flag higher up: it is yours too
function mpCheckpoint(i) {
  G.cp = i;
  G.pcp = null;
  // (far below it: no "fall" for that; the fall is measured from where you climb now, as after a glide down)
  const c = level.checkpoints[i];
  if (player.y < c.y - 1) G.low = G.low == null ? player.y : Math.min(G.low, player.y);
  syncFlag();
  world.setCheckpointState(i, true);
  sound.checkpoint();
  vibrate([12, 40, 12]);
}
// a friend's flag, taken: there now (as "to the flag" from the pause menu; a comeback
// waiting from an earlier fall is not won by it)
function mpToFlag() {
  if (G.state !== 'playing' || G.respawnT >= 0) return;
  if (score.back) score.back = null;
  spawnAtPoint();
  if (G.mp) G.mp.onRespawn();
}
// an attack capsule or a shield taken (battle)
function mpPicked(sp, type) {
  fxView.popColor(sp.x, sp.y, sp.z, POWER[type].color, 0.55);
  sound.powerUp();
  vibrate([8, 30, 14]);
  pwToast(type);
  ach.add('pickups');
  updatePwHud();
}
// hit by a friend's attack
function mpHitToast(k, who) {
  const icon = { gust: 'gust', ice: 'iced', heavy: 'heavied', fog: 'fogged' }[k] || k;
  const el = $('pw-toast');
  el.style.setProperty('--c', POWER[icon].color);
  el.querySelector('img').src = iconURL(icon);
  el.querySelector('b').textContent = `${who}: ${t('pw_' + k)}`;
  el.querySelector('small').textContent = t('hit_' + k);
  el.classList.add('show');
  clearTimeout(pwToastTimer);
  pwToastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

// ---------------------------------------------------------------- the finish
// First the joy: the hero cheers and hops, fireworks go up over the goal and
// the camera comes round to the front, looking up. Then (or at a tap) the
// results.
function startCele() {
  player.vx = player.vz = 0;
  copyPrev();
  view.startCheer(profile.look.cheer);
  $('hud').classList.add('hidden');
  $('btn-pause').classList.add('hidden');
  $('pcp-btn').classList.add('hidden');
  $('ach-toast').classList.remove('show');
  // The camera stands on the far side of the hero from the middle of the goal
  // (the flag and the fireworks behind the hero), or else in front; the
  // first of a few directions with room for it. The hero turns to face it.
  const g = level.goal, ox = player.x - g.x, oz = player.z - g.z;
  const base = Math.hypot(ox, oz) > 1.2 ? Math.atan2(ox, oz) : player.facing;
  const hy = player.y + (view.rig.lookH || 1.45), room = 4.6 * (view.rig.camScale || 1);
  let yaw = base, best = -1;
  for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, Math.PI]) {
    const f = rig.clearance(player.x, hy, player.z, base + o, 0, cols);
    if (f >= room) { yaw = base + o; break; }
    if (f > best) { best = f; yaw = base + o; }
  }
  G.cele = { t: 0, dur: 5.2, yaw, d: rig.curDist, aim: 0, done: false, face: player.facing, faceT: yaw };
  // the sky road: the hero rides the weather balloon up; the camera draws back to the curve of the Earth
  if (SKY) Object.assign(G.cele, { dur: 10, lift: 0, v: 0 });
  const mega = profile.look.cheer === 'mega';
  fireworks.show(player.x, player.y, player.z, { x: -Math.sin(yaw), z: -Math.cos(yaw) }, mega ? 5.4 : 4.8, mega);
  if (mega) { landing(sparkles, 'gold', player.x, player.y, player.z, 1, heroTop()); landing(sparkles, 'confetti', player.x, player.y, player.z, 1, heroTop()); }
  // the marker over the goal has done its work (it would only stand in the way)
  if (world.goalGroup) world.goalGroup.visible = false;
  if (VOLCANO) world.eruptAt(world.time);   // the volcano erupts for you
  $('cele').classList.add('on');
}
// the celebration gives way to the results
function endCele(show) {
  const C = G.cele;
  if (!C || C.done) return;
  C.done = true;
  $('cele').classList.remove('on');
  $('ach-toast').classList.remove('show');
  if (!show) return;
  showScreen(G.mp ? 'scr-mpres' : 'scr-win');
  if (G.mp) G.mp.renderResults();
  // (the tap that skipped must not land on a button of the results)
  const w = $(G.mp ? 'scr-mpres' : 'scr-win');
  w.style.pointerEvents = 'none';
  setTimeout(() => { w.style.pointerEvents = ''; }, 400);
}
// leaving the finish for good: a new run or the menu
function stopCele() {
  endCele(false);
  G.cele = null;
  if (SKY) world.setFinale(0);
  if (VOLCANO) world.eruptAt(null);
  view.stopCheer();
  fireworks.clear();
  if (world.goalGroup) world.goalGroup.visible = true;
}
function skipCele() {
  if (G.state === 'win' && G.cele && !G.cele.done && G.cele.t > 0.5) endCele(true);
}
window.addEventListener('pointerdown', skipCele, true);
window.addEventListener('keydown', (e) => { if (e.code !== 'Escape') skipCele(); }, true);
// the camera during the cheer: round to the front, a little lower, closer
function celeCamera(dt) {
  const C = G.cele, k = 1 - Math.exp(-dt * 2.2);
  if (C.lift !== undefined && C.t > 2.2) {
    // the balloon takes off: slowly round and back, a little from above
    const k2 = 1 - Math.exp(-dt * 0.45);
    C.yaw += dt * 0.1;
    rig.yaw += Math.atan2(Math.sin(C.yaw - rig.yaw), Math.cos(C.yaw - rig.yaw)) * k2;
    rig.pitch += (0.12 - rig.pitch) * k2;
    C.d += (21 - C.d) * k2;
    rig.dist = C.d;
    return;
  }
  const d = Math.atan2(Math.sin(C.yaw - rig.yaw), Math.cos(C.yaw - rig.yaw));
  rig.yaw += d * k;
  rig.pitch += (-0.08 - rig.pitch) * k;
  C.d += (Math.min(rig.dist, 4.4 * (view.rig.camScale || 1)) - C.d) * k;
  rig.dist = C.d;
}
const fwSound = {
  launch: () => sound.fwLaunch(),
  burst: (x, y, z, big) => { sound.fwBoom(big); if (big) vibrate(25); },
};

// ---------------------------------------------------------------- splits
const fmtSplit = (s) => { s = Math.floor(s * 10) / 10; const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`; };
const fmtDelta = (d) => (d <= 0 ? '−' : '+') + (Math.abs(d) >= 60 ? fmtSplit(Math.abs(d)) : Math.abs(d).toFixed(1));
let splitTimer = 0;
// split i: entering zone i + 2 (i = 0..3), i = 4: the finish
function addSplit(i) {
  if (!isRecMode(G.mode)) return null;
  for (let k = 0; k < i; k++) if (G.splits[k] == null) G.splits[k] = G.time; // zones passed in one go
  if (G.splits[i] != null) return null;
  G.splits[i] = G.time;
  const pb = records.splits[G.mode];
  const d = pb && pb[i] != null ? G.time - pb[i] : null;
  if (settings.splits && i < NZONES - 1) {
    const el = $('split-delta');
    el.textContent = d == null ? fmtSplit(G.time) : fmtDelta(d);
    el.className = 'show ' + (d == null ? '' : d <= 0 ? 'good' : 'bad');
    clearTimeout(splitTimer);
    splitTimer = setTimeout(() => { el.className = ''; }, 5000);
  }
  return d;
}

// ---------------------------------------------------------------- simulation
function handleEvent(e) {
  switch (e.t) {
    case 'jump':
      G.jumps++; sound.jump(); view.onJump(); ach.add('jumps'); if (G.mp) G.mp.jumped(false); break;
    case 'jump2':
      G.jumps++; sound.doubleJump(); view.onDoubleJump(player.x, player.y, player.z); vibrate(10); ach.add('jumps'); ach.add('doubles'); if (G.mp) G.mp.jumped(true); break;
    case 'bounce':
      score.assist();
      sound.bounce(); view.onJump(); vibrate(18); ach.add('bounces'); if (G.mp) G.mp.jumped(false); break;
    case 'boost':
      score.assist();
      if (JLIKE && e.c.type === 'monkey') {
        // a monkey throws you on
        world.monkeyThrow(e.c.id); jungleAudio.monkey(); view.onJump(); vibrate([12, 30, 20]);
        if (G.mode !== 'practice') ach.unlock('jg_monkey');
        if (G.mp) G.mp.jumped(false);
        break;
      }
      if (PEAK_MAP) {
        // the whale's spout, a geyser, a goat, a whirlwind, a snow cannon
        world.monkeyThrow(e.c.id); jungleAudio.thrown(e.c.zone); view.onJump(); vibrate([12, 30, 20]);
        if (G.mode !== 'practice') { if (e.c.zone === 0) ach.unlock('pk_whale'); else if (e.c.zone === 5) ach.unlock('pk_goat'); }
        if (G.mp) G.mp.jumped(false);
        break;
      }
      if (SHOP || LONG) {
        // a pad of the store: a toaster, a cork, a spring; the book: a ruler, a mushroom, a drum
        world.monkeyThrow(e.c.id); jungleAudio.thrown(e.c.zone); view.onJump(); vibrate([12, 30, 20]);
        if (G.mode !== 'practice') ach.unlock(SHOP ? 'mk_throw' : LK + 'throw');
        if (G.mp) G.mp.jumped(false);
        break;
      }
      sound.boost(); view.onJump(); vibrate([12, 30, 20]); if (G.mode !== 'practice') ach.unlock('ct_boost'); if (G.mp) G.mp.jumped(false); break;
    // the jungle: a liana caught and let go, a zip line taken and left
    case 'catch':
      jungleAudio.grab(); vibrate(14); comboHit('r' + e.r.id); ach.add('swings'); taskDone('swing', 1);
      if (scoreOn()) score.hold('r' + e.r.id);
      if (G.mode !== 'practice') ach.unlock(TOWN ? 'tw_rope' : PEAK_MAP ? 'pk_rope' : SHOP ? 'mk_rope' : LIVRE ? 'bk_rope' : LONG ? LK + 'rope' : 'jg_swing');
      break;
    case 'swingOff':
      jungleAudio.whoosh(); if (G.mp) G.mp.jumped(false); break;
    case 'zipOn':
      jungleAudio.zipOn(); vibrate(12); comboHit('z' + e.z.id);
      if (scoreOn()) score.hold('z' + e.z.id);
      if (G.mode !== 'practice') ach.unlock(TOWN ? 'tw_zip' : PEAK_MAP ? 'pk_zip' : SHOP ? 'mk_zip' : LIVRE ? 'bk_zip' : LONG ? LK + 'zip' : 'jg_zip');
      break;
    case 'zipOff':
      jungleAudio.zipOff(e.end); break;
    case 'grab':
      sound.grab(); vibrate(14);
      seriesFall(e.c, e.c.y + e.c.hy);
      break;
    case 'climb':
      sound.climb(); break;
    case 'climbed':
      view.onLand(4); break;
    case 'land': {
      if (e.impact > 3) { sound.land(e.impact / 26); view.onLand(e.impact); }
      if (JLIKE) comboHit(e.c.id);
      if ((FUNFAIR || STATION) && e.c.type === 'car' && G.mode !== 'practice') ach.unlock(LK + 'ride');
      if (e.impact > 16) vibrate(Math.min(60, e.impact * 2));
      if (SKY && e.impact > 16) addShake(SKY_CFG.SHAKE.LAND * Math.min(1.4, e.impact / 24));
      if (e.drop >= 30 && G.mode !== 'practice') ach.unlock('freefall');
      // down on the floor again from the 10th step on: straight back (counted as a fall there)
      const floorBack = onFloorBack(e.c);
      if (!floorBack && e.drop > FALL_MSG_DROP && G.respawnT < 0) {
        G.falls++;
        toast(`${t('fell')} −${Math.round(e.drop)} m`, true);
        sound.fall();
        if (scoreOn()) { score.fall(G.prog); if (G.mp) G.mp.onFallScore(); }
      } else if (!floorBack) seriesFall(e.c, player.y);
      if (scoreOn()) score.land(e.c, player.x, player.z, player.y);
      if (floorBack) respawn(false, { floor: true });
      // the player's landing effect (cosmetics.js)
      if (e.impact > 4.5 && G.respawnT < 0) landing(sparkles, profile.look.land, player.x, player.y, player.z, Math.min(1, e.impact / 18), heroTop());
      break;
    }
    case 'stand': {
      const c = e.c;
      if (c.kind === 'crumble' && c.crumbleT < 0) {
        if (!active(G.fx, 'stable')) { c.crumbleT = G.T; sound.crumble(); vibrate(15); }
      } else if (c.kind === 'sink' && c.crumbleT < 0) {
        // lilies and mossy stones go down under you
        if (!active(G.fx, 'stable')) { c.crumbleT = G.T; sound.sinkStep(); vibrate(10); }
      }
      else if (c.kind === 'checkpoint' && hasCP() && c.cp > G.cp) {
        G.cp = c.cp; G.low = null;
        G.cpsHit++;
        // a new flag replaces the player's own point (a pocket flag only when that is not further on: by the way
        // gone, not by the height, as a way goes down here and there too)
        if (G.pcp && (G.mode === 'practice' || level.checkpoints[c.cp].dist >= pointProg(G.pcp) - 0.5)) { G.pcp = null; syncFlag(); }
        world.setCheckpointState(G.cp, true);
        sound.checkpoint();
        toast(t('checkpoint'));
        if (scoreOn()) { score.flag(); taskDone('flag', 1); goalAcc[5]++; }
        vibrate([12, 40, 12]);
        saveRun();
        if (G.mp) G.mp.onCheckpoint(G.cp);
      } else if (c.kind === 'goal' && G.state === 'playing') { if (G.mp) G.mp.onGoal(); else win(); }
      break;
    }
  }
}

function physicsStep(dt) {
  G.T += dt * worldRate(G.fx);
  nearby.at(player.x, player.y, player.z);
  if (SHOP || LONG) shopStep(G.T);
  stepDyn(G.T, G.fx.t.stable || 0, nearby.dyn);   // (the rest once a frame, below)
  if (SKY && G.state === 'playing') stepWeather(G.T, dt, player);
  applyMods(G.fx, player.mods, PHYS.AIR_JUMPS);
  if (LONG) { const q = level.gravity(player.x, player.z); player.mods.grav *= q; player.mods.fall *= q; }   // (among the paper planets one falls slowly)
  const hd = HEROES[heroIndex(settings.hero)];
  if (hd.skill === 'grab') player.mods.grab = true;
  else if (hd.skill === 'edge' && !player.mods.grab) player.mods.grab = 'edge';   // the people: only a real touch of the edge (a capsule: the full grab)
  const mv = hd.move;                     // the animals: a little slower and calmer to steer
  player.mods.run = mv ? mv.run : 1; player.mods.acc = mv ? mv.acc : 1; player.mods.turn = mv ? mv.turn : 1;
  player.mods.hangY = view.rig.quad ? 0.95 : 1.9;
  if (G.mp) G.mp.mods(player.mods);
  if (G.rescue) { stepRescue(dt); return; }
  if (G.mp && G.mp.driveStep(dt)) return;   // a lift pad's flight, a friend's hand
  const m = input.getMove();
  const sy = Math.sin(G.moveYaw), cy = Math.cos(G.moveYaw);
  const f = { x: -sy, z: -cy }, r = { x: cy, z: -sy };
  inp.mx = f.x * m.y + r.x * m.x;
  inp.mz = f.z * m.y + r.z * m.x;
  inp.jumpHeld = input.jumpHeld;
  if (input.jumpPressed) { inp.jumpPressed = true; input.jumpPressed = false; }
  if (G.mp) G.mp.preStep(dt, inp);   // the rope's pull
  stepPlayer(player, inp, nearby.at(player.x, player.y, player.z), dt);
  if (SKY && G.respawnT < 0) { weather.hazards(player, G.T); weatherEvents(true); }
  for (let i = 0; i < player.events.length; i++) handleEvent(player.events[i]);
  if (G.state !== 'playing') return;
  if (scoreOn()) score.step(dt, player);
  // (the last firm footing: a fall for the series is measured from it)
  if (player.grounded && player.ground && G.respawnT < 0) G.footY = player.y;
  if (pwOn()) powerStep(dt);
  if (G.mp) G.mp.step(dt);
  if (G.rescue) return;

  trackLow();
  if (JLIKE) {
    // the water (and the forest floor beside it) is the drop; on the way the
    // route goes down at times, so a fall is only into it
    if (G.respawnT < 0 && !player.hold) {
      const f = jungleFloor(player.x, player.z);
      if (player.y < f.y - 0.3) {
        comboEnd();
        if (f.wet) fellInWater(f.y);
        else if (pwOn() && (G.fx.n.bubble || 0) > 0 && G.safe) startRescue();
        else respawn();
        if (G.rescue) return;
      } else if (PEAK_MAP && hasCP() && fellTooFar()) { comboEnd(); respawn(); }   // (a long way down the mountain)
    }
    // a column of vapour takes you up
    if (PEAK_MAP) {
      if (player.lifting && !G.beamed) { G.beamed = true; jungleAudio.whoosh(); if (G.mode !== 'practice') ach.unlock('pk_vapour'); }
      else if (!player.lifting) G.beamed = false;
    } else if (SHOP || LONG) {
      // warm air, bubbles, a whirl of leaves: they take you up
      if (player.lifting && !G.beamed) { G.beamed = true; jungleAudio.whoosh(); if (G.mode !== 'practice') ach.unlock(SHOP ? 'mk_lift' : LK + 'lift'); }
      else if (!player.lifting) G.beamed = false;
    }
    comboStep(dt);
    checkIdols();
  } else if (RIVER) {
    // the water is the drop here (the route itself goes down at times)
    if (G.respawnT < 0) {
      const wl = waterLevel(player.x, player.z);
      if (player.y < wl - 0.3) { fellInWater(wl); if (G.rescue) return; }
    }
  } else if (CITY) {
    // the streets far below are the drop; with flags also a long way under the last one
    if (G.respawnT < 0 && (player.y < voidLevel(player.x, player.z) || (hasCP() && fellTooFar()))) respawn();
    if (player.lifting && !G.beamed) { G.beamed = true; sound.lift(); if (G.mode !== 'practice') ach.unlock('ct_lift'); }
    else if (!player.lifting) G.beamed = false;
  } else if (HOUSE) {
    // off the house or onto the roof (too steep to stand on): back to the last flag (or the start)
    if (G.respawnT < 0 && (offHouse(player) || (hasCP() && fellTooFar()))) respawn();
    // the warm air from a vent takes you up
    if (player.lifting && !G.beamed) { G.beamed = true; sound.lift(); }
    else if (!player.lifting) G.beamed = false;
  } else if (GYM) {
    // off the gym (out past its walls): back to the last flag (or the start)
    if (G.respawnT < 0 && (offGym(player) || (hasCP() && fellTooFar()))) respawn();
    // the air from a vent takes you up
    if (player.lifting && !G.beamed) { G.beamed = true; sound.lift(); }
    else if (!player.lifting) G.beamed = false;
  } else if (VOLCANO) {
    if (G.respawnT < 0) {
      // lava burns: back to the last flag (or the start)
      if (volcanoHazard(level, player)) { burnedInLava(); if (G.rescue) return; }
      else if (hasCP() && fellTooFar()) respawn();
    }
    // a bomb of lava comes down by you: the blast throws you
    const bh = G.respawnT < 0 ? bombHit(level, player) : null;
    if (bh) {
      player.vx += bh.nx * bh.k; player.vz += bh.nz * bh.k; player.vy = Math.max(player.vy, bh.up);
      player.grounded = false; player.ground = null; player.coyote = 0;
      addShake(0.3); vibrate(70);
    }
    // a geyser takes you up
    if (player.lifting && !G.beamed) { G.beamed = true; volcanoAudio.whoosh(); }
    else if (!player.lifting) G.beamed = false;
    checkCrystals();
  } else if (SKY) {
    // under the sea of clouds there is nothing: back to the last flag (or the start)
    if (G.respawnT < 0 && (player.y < SKY_CFG.VOID_Y || (hasCP() && fellTooFar()))) respawn();
    // a thermal takes you up: a soft rush of air as you enter it
    if (player.lifting && !G.beamed) { G.beamed = true; skyAudio.thermal(); }
    else if (!player.lifting) G.beamed = false;
    checkProbes();
  } else if (hasCP() && G.respawnT < 0) {
    if (fellTooFar()) respawn();
  }
  if (player.grounded) {
    trackProg();
    const z = zoneNow();
    if (z > G.zone) {
      G.zone = z;
      const d = addSplit(z - 1);
      zoneBanner(z, d);
      sound.zone();
      if (scoreOn()) score.zone();
      if (G.mode !== 'practice') {
        if (CITY) { if (z === 3) ach.unlock('ct_club'); }
        else if (SKY) { if (z === 1) ach.unlock('sk_harbor'); else if (z === 3) ach.unlock('sk_storm'); }
        else if (HOUSE) { if (z === 1) ach.unlock('hs_living'); else if (z === 3) ach.unlock('hs_attic'); }
        else if (GYM) { if (z === 1) ach.unlock('gy_cardio'); else if (z === 3) ach.unlock('gy_fight'); }
        else if (VOLCANO) { if (z === 1) ach.unlock('vo_lava'); else if (z === 4) ach.unlock('vo_crater'); }
        else if (JUNGLE) { if (z === 2) ach.unlock('jg_river'); else if (z === 3) ach.unlock('jg_gorge'); }
        else if (TOWN) { if (z === 3) ach.unlock('tw_cemetery'); else if (z === 5) ach.unlock('tw_mill'); }
        else if (PEAK_MAP) { if (z === 2) ach.unlock('pk_beach'); else if (z === 5) ach.unlock('pk_gorge'); else if (z === 6) ach.unlock('pk_clouds'); }
        else if (SHOP) { if (z === 1) ach.unlock('mk_in'); else if (z === 6) ach.unlock('mk_half'); else if (z === 9) ach.unlock('mk_tills'); else if (z === 11) ach.unlock('mk_roof'); }
        else if (LIVRE) { if (z === 1) ach.unlock('bk_in'); else if (z === 4) ach.unlock('bk_ink'); else if (z === 5) ach.unlock('bk_half'); else if (z === 7) ach.unlock('bk_space'); else if (z === 9) ach.unlock('bk_last'); }
        else if (FUNFAIR) { if (z === 1) ach.unlock('fa_in'); else if (z === 5) ach.unlock('fa_half'); else if (z === 7) ach.unlock('fa_splash'); else if (z === 9) ach.unlock('fa_last'); }
        else if (STATION) { if (z === 1) ach.unlock('st_in'); else if (z === 5) ach.unlock('st_half'); else if (z === 7) ach.unlock('st_splash'); else if (z === 9) ach.unlock('st_last'); }
        else if (!RIVER) ach.unlock('z' + (z + 1));
        else if (z === 2) ach.unlock('rv_mill');
        else if (z === 3) ach.unlock('rv_forest');
      }
    }
    if (RIVER && player.ground && player.ground.behindFalls && G.mode !== 'practice') ach.unlock('rv_falls');
  }
  const pg = progNow();
  sound.setLevel(pg / SUMMIT);
  if (pg > G.runBest) {
    // (the way climbed: new ground only; a jump of the count, a flight to a flag, not)
    if (G.mode !== 'practice' && pg - G.runBest < 20) { pst.d += pg - G.runBest; taskWas.dist += pg - G.runBest; }
    G.runBest = pg;
    if (G.mode !== 'practice') {
      if (G.runBest >= 10) { if (!ROUTE && !SKY && !INDOOR && !VOLCANO) ach.unlock('start'); ach.heroUsed(settings.hero); }
      if (RIVER && G.runBest >= 25) ach.unlock('rv_start');
      if (CITY && G.runBest >= 25) ach.unlock('ct_start');
      if (!ROUTE && !SKY && !INDOOR && !VOLCANO && G.runBest >= 50 && G.falls === 0) ach.unlock('clean50');
    }
  }
  if (scoreOn()) score.progress(pg);
}

// The climbs that start on a floor (the tower, the giant's house, the volcano;
// in the house also the floor of each room above): back down on it from the
// 10th step above it on, you are taken straight back to the start (or to your
// flag) instead of walking all the way to the first step.
const FLOOR_STEP = 10;
const floorFrom = new Map();   // floor collider id -> the way walked to the 10th step above it
if (!ROUTE && level.path) {
  const cp0 = level.checkpoints[0], P = level.path;
  for (const c of cols) {
    const top = c.y + c.hy;
    if (!(c.kind === 'ground' && Math.abs(top - cp0.y) < 1.5) && c.kind !== 'slab') continue;
    // the first step of the way above this floor, and the 10th after it
    let i = 0;
    while (i < P.length && cols[P[i].ids[0]].y + cols[P[i].ids[0]].hy < top + 0.3) i++;
    if (i + FLOOR_STEP < P.length) floorFrom.set(c.id, P[i + FLOOR_STEP].R);
  }
}
function onFloorBack(c) {
  const from = c ? floorFrom.get(c.id) : undefined;
  if (from === undefined || G.prog < from - 0.01) return false;
  if (G.state !== 'playing' || G.respawnT >= 0 || G.rescue || (G.mp && G.mp.held())) return false;
  // (only up: never back to a flag on a floor below this one)
  return respawnPoint().y >= c.y + c.hy - 0.5;
}
// where the floor sends you: your own point, the start or the flag
const floorWord = () => (G.pcp && G.mode !== 'hardcore' ? 'floorPoint' : G.cp > 0 ? 'floorFlag' : 'floorStart');

// A fall ends the series, however far: down on a platform already climbed (or
// on the floor, or hanging from an old ledge) at least FALL_LOSS m under where
// you last stood. (A new platform lower down is the way on, not a fall; the
// long falls are counted as falls too, above.)
function seriesFall(c, y) {
  if (!scoreOn() || G.respawnT >= 0 || G.footY == null || !c) return;
  if (G.footY - y < SCORE.FALL_LOSS || score.isNew(c)) return;
  const hadSeries = score.series > 0;
  // (with no series left it still counts: the way back up is worth its points again)
  score.fall(G.prog);
  if (G.mp && hadSeries) G.mp.onFallScore();
}

// The paraglider: a glide down is on purpose, so it never sends you back to the
// flag. While you glide, and from where the glide ends (and wherever you then
// stand), the fall that does counts from there instead of from the flag. The
// world's own floor (water, streets, the void under the clouds) still does.
function trackLow() {
  if (!hasCP()) return;
  const ref = respawnPoint().y;
  if (player.gliding) { if (player.y < ref) G.low = G.low == null ? player.y : Math.min(G.low, player.y); }
  else if (G.low != null && player.grounded) G.low = player.y >= ref - 1 ? null : player.y;
}
// the giant's house: off it (out past the walls below the eaves), or down on
// the roof from above (it slopes: nothing stands on it)
// (the skylight the warm air takes you out through is a hole in the roof)
const skylights = HOUSE ? level.vents.filter((v) => v.roof) : [];
const inSkylight = (p) => skylights.some((v) => Math.abs(p.x - v.x) < v.half && Math.abs(p.z - v.z) < v.half);
function offHouse(p) {
  const H = HOUSE_CFG.HALF, W = HOUSE_CFG.WALL;
  const ax = Math.abs(p.x), az = Math.abs(p.z);
  if ((ax > H + W || az > H + W) && p.y < HOUSE_CFG.KNEE - 6) return true;
  return ax < H + W + 1 && az < H + W + 6 && p.y < roofOut(az) + 0.05 && p.y > roofIn(az) + 0.3 && !inSkylight(p);
}
// the attic's ceiling is the roof: the head stops under it; and the world's edge
function houseBounds(p) {
  const H = HOUSE_CFG.HALF;
  if (Math.abs(p.x) < H && Math.abs(p.z) < H && p.y > HOUSE_CFG.KNEE - 12) {
    const top = roofIn(Math.abs(p.z)) - PHYS.HEIGHT - 0.05;
    if (p.y > top && p.y < top + 1.6 && !inSkylight(p)) { p.y = top; if (p.vy > 0) p.vy = 0; }
  }
  const rr = Math.hypot(p.x, p.z);
  if (rr > PHYS.WORLD_R) { p.x *= PHYS.WORLD_R / rr; p.z *= PHYS.WORLD_R / rr; }
}
// the Titan's gym: off it (outside its walls, below the roof)
function offGym(p) {
  const E = GYM_CFG.HALF + GYM_CFG.WALL;
  return (Math.abs(p.x) > E || Math.abs(p.z) > E) && p.y < GYM_CFG.ZONES[4].y0 - 6;
}
function worldEdge(p) {
  const rr = Math.hypot(p.x, p.z);
  if (rr > PHYS.WORLD_R) { p.x *= PHYS.WORLD_R / rr; p.z *= PHYS.WORLD_R / rr; }
}
function fellTooFar() {
  if (player.gliding || (G.mp && G.mp.held())) return false;   // (hanging on the rope under a friend: held)
  const ref = respawnPoint().y;
  return player.y < (G.low != null ? Math.min(G.low, ref) : ref) - RESPAWN_DROP;
}

// ---------------------------------------------------------------- power-ups
function powerStep(dt) {
  // timers
  const ended = tickEffects(G.fx, dt);
  if (ended) { sound.powerEnd(); updatePwHud(); }
  // remember the last firm footing for the rescue bubble
  const g = player.ground;
  // (not on the volcano's tide stones: the lava comes up over them)
  if (player.grounded && g && !g.dynamic && g.kind !== 'bounce' && g.type !== 'tidestone') {
    const s = G.safe || (G.safe = { x: 0, y: 0, z: 0, facing: 0 });
    s.x = player.x; s.y = player.y; s.z = player.z; s.facing = player.facing;
  }
  // capsules
  const cy = player.y + 0.8, innate = innateGrab();
  for (let i = 0; i < pkSpots.length; i++) {
    const sp = pkSpots[i];
    if (Math.abs(sp.y - cy) > 2.2 || (sp.type === 'grab' && innate) || (G.mp && G.mp.hidesSpot(i))) continue;
    const dx = sp.x - player.x, dy = sp.y - cy, dz = sp.z - player.z;
    if (dx * dx + dy * dy + dz * dz > PK_RADIUS * PK_RADIUS || pkTaken(i)) continue;
    if (!grant(G.fx, sp.type)) { if (!sp.full) { sp.full = true; toast(t('pwFull')); } continue; }
    sp.full = false;
    G.pk[i] = G.time;
    // a fresh extra jump at once, even in mid-air
    if (sp.type === 'triple' && !player.grounded) player.airJumps = Math.max(player.airJumps, 1) + 1;
    fxView.popColor(sp.x, sp.y, sp.z, POWER[sp.type].color, 0.55);
    sound.powerUp();
    vibrate([8, 30, 14]);
    pwToast(sp.type);
    ach.add('pickups');
    if (sp.type === 'flag') syncPointBtn();
    updatePwHud();
  }
  // rescue bubble: a long fall below where you last stood carries you back there
  // (on the river: just before you hit the water)
  // (not while gliding down on purpose, nor just after: from where the glide ended)
  const falling = !player.grounded && !player.hang && !player.hold && !player.gliding && G.respawnT < 0;
  const deep = player.vy < -3 && player.y < Math.min(G.safe ? G.safe.y : 0, G.low != null ? G.low : Infinity) - 5;
  const water = (RIVER && player.vy < -1 && player.y < waterLevel(player.x, player.z) + 0.25)
    || (JLIKE && player.vy < -1 && player.y < jungleFloor(player.x, player.z).y + 0.25)
    || (CITY && player.vy < -1 && player.y < voidLevel(player.x, player.z) + 2.5);
  if ((G.fx.n.bubble || 0) > 0 && G.safe && falling && (deep || water)) startRescue();
}
function startRescue() {
  consume(G.fx, 'bubble');
  G.rescue = { t: 0, fx: player.x, fy: player.y, fz: player.z, to: { ...G.safe } };
  player.vx = player.vy = player.vz = 0;
  sound.bubble();
  toast(t('rescued'));
  vibrate([10, 40, 10]);
  updatePwHud();
}

function stepRescue(dt) {
  const R = G.rescue;
  R.t += dt;
  const u = Math.min(1, R.t / 1.35);
  // caught, a short hover, then a float back along a gentle arc
  const w = u < 0.2 ? 0 : (u - 0.2) / 0.8, e = w * w * (3 - 2 * w);
  const hover = Math.min(1, u / 0.2);
  player.x = R.fx + (R.to.x - R.fx) * e;
  player.z = R.fz + (R.to.z - R.fz) * e;
  player.y = R.fy + hover * 0.6 * (1 - e) + (R.to.y + 0.15 - R.fy) * e + Math.sin(e * Math.PI) * 1.6;
  player.vx = player.vy = player.vz = 0;
  player.grounded = false;
  if (u >= 1) {
    placePlayer(player, R.to.x, R.to.y + 0.05, R.to.z, R.to.facing);
    G.footY = null;
    G.rescue = null;
    fxView.pop(player.x, player.y + heroTop() * 0.52, player.z, Math.max(0.7, heroTop() / 1.75));
    sound.pop();
  }
}

const pwEls = {};
function pwEl(key, p, first) {
  let el = pwEls[key];
  if (el) return el;
  el = document.createElement('div');
  el.className = 'pw in' + (key === 'innate' ? ' innate' : '');
  el.style.setProperty('--c', p.color);
  el.innerHTML = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/><circle class="fg" cx="20" cy="20" r="17"/></svg><img src="${iconURL(p.id)}" alt=""><span class="s"></span>`;
  el.fg = el.querySelector('.fg'); el.sv = el.querySelector('.s');
  if (first) $('pw-bar').prepend(el); else $('pw-bar').appendChild(el);
  pwEls[key] = el;
  return el;
}
function updatePwHud() {
  const innate = innateGrab();
  // the hero's own skill is always shown; capsule effects only while power-ups are on
  const want = (id) => (id === 'innate' ? innate : pwOn() && active(G.fx, id) && !(innate && id === 'grab'));
  for (const id in pwEls) if (!want(id)) { pwEls[id].remove(); delete pwEls[id]; }
  if (innate) {
    const el = pwEl('innate', POWER.grab, true);
    el.fg.style.strokeDashoffset = '0';
    el.sv.textContent = '∞';
  }
  if (!pwOn()) return;
  for (const p of POWERS) {
    if (!want(p.id)) continue;
    const el = pwEl(p.id, p);
    if (p.once) {
      el.fg.style.strokeDashoffset = '0';
      el.sv.textContent = '×' + G.fx.n[p.id];
    } else {
      const left = G.fx.t[p.id];
      el.fg.style.strokeDashoffset = (106.8 * (1 - left / p.dur)).toFixed(1);
      el.sv.textContent = Math.ceil(left);
      el.classList.toggle('blink', left < 5);
    }
  }
}

let pwToastTimer = 0;
const pwToldOf = new Set();   // (what a power does is told the first time it is taken in a session; then only its name)
function pwToast(id) {
  const p = POWER[id], el = $('pw-toast'), first = !pwToldOf.has(id);
  pwToldOf.add(id);
  el.style.setProperty('--c', p.color);
  el.querySelector('img').src = iconURL(id);
  el.querySelector('b').textContent = t('pw_' + id);
  el.querySelector('small').textContent = first ? t('pw_' + id + '_d') : '';
  el.classList.add('show');
  clearTimeout(pwToastTimer);
  pwToastTimer = setTimeout(() => el.classList.remove('show'), first ? 3000 : 1600);
}

// What the screen shows during a run is written only when it changes: the same
// text set again still makes the browser lay the page out anew.
const setText = (el, v) => { v = String(v); if (el.textContent !== v) el.textContent = v; };
const hudCss = new Map();
function setCss(id, prop, v) {
  const k = id + prop;
  if (hudCss.get(k) === v) return;
  hudCss.set(k, v);
  $(id).style[prop] = v;
}
function updateHud() {
  const h = progNow();
  setText($('h-val'), Math.floor(h));
  const recH = isRecMode(G.mode) ? records.height[G.mode] : 0;
  const best = Math.max(recH, G.runBest);
  if (isRecMode(G.mode) && G.runBest > recH) { records.height[G.mode] = G.runBest; recDirty = true; }
  setText($('best-val'), Math.floor(best));
  setText($('zone-name'), t(zoneKey(zoneNow())));
  setText($('timer'), fmtTime(G.time));
  const at = Math.min(100, h / SUMMIT * 100);
  setCss('prog-fill', 'height', at.toFixed(1) + '%');
  setCss('prog-marker', 'top', (100 - at).toFixed(1) + '%');
  setCss('prog-best', 'bottom', Math.min(100, best / SUMMIT * 100).toFixed(1) + '%');
  document.querySelectorAll('#progress .tick').forEach((el) => el.classList.toggle('on', hasCP() && +el.dataset.i <= G.cp));
  // double-jump pips: first = ground jump available, second = air jump available
  $('pip1').classList.toggle('on', player.grounded || player.coyote > 0);
  $('pip2').classList.toggle('on', player.airJumps > 0);
  const tri = player.mods.airJumps > 1 || player.airJumps > 1;
  $('pip3').classList.toggle('hidden', !tri);
  $('pip3').classList.toggle('on', player.airJumps > 1);
  updatePwHud();
  syncPointBtn();
  scoreHud();
  if (scoreOn()) taskFrame();
  $('sc-x2').classList.toggle('hidden', !scoreOn() || !daily.doubleLeft);
  dayUI.bag();
}

function showHint() {
  const el = $('hint');
  el.textContent = (isTouch ? t('hintTouch') : t('hintDesk')) + (G.mode === 'practice' ? (isTouch ? ' · 📍 ' : ' · C ') + t('pointHint') : '');
  el.classList.add('show');
  G.hintT = 9;
}

// ---------------------------------------------------------------- points and the level
// (score.js counts, cosmetics.js keeps the level and the looks; here they are shown)
const fmtPts = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const fmtMult = (m) => '×' + (getLang() === 'bg' ? String(m).replace('.', ',') : String(m));
let scShown = -1, scMult = 0;
function scoreHud(force = false) {
  const on = scoreOn();
  $('score-box').classList.toggle('hidden', !on);
  if (!on) return;
  if (force || scShown !== score.pts) {
    if (!force && score.pts > scShown) { const v = $('sc-val'); v.classList.remove('bump'); void v.offsetWidth; v.classList.add('bump'); }
    scShown = score.pts;
    $('sc-val').textContent = fmtPts(score.pts);
  }
  const m = score.mult;
  if (force || m !== scMult) {
    scMult = m;
    const el = $('sc-mult');
    el.textContent = fmtMult(m);
    el.className = 'tier' + SCORE.TIERS.findIndex(([, k]) => k === m);
  }
  setCss('sc-bar', 'width', score.series > 0 ? (100 * Math.max(0, score.win) / SCORE.WINDOW).toFixed(1) + '%' : '0%');
  setText($('sc-n'), score.series + score.team > 0 ? `${t('scSeries')} ${score.series + score.team}` : '');
}
// a few words beside the points: what they were for
function scPop(html, cls = '') {
  const box = $('sc-pops');
  while (box.children.length >= 4) box.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'scp ' + cls;
  el.innerHTML = html;
  box.appendChild(el);
  setTimeout(() => el.remove(), 1700);
}
function scoreEvent(e) {
  if (e.t === 'pts') {
    const what = { clean: ['✨', 'scClean'], flag: ['🚩', 'scFlag'], zone: ['🗺️', 'scZone'], find: ['💎', 'scFind'] }[e.why];
    if (!what) return;
    // shown, not heard: a sound on (nearly) every landing grows tiresome
    scPop(`<b>+${fmtPts(e.v)}</b> ${what[0]} ${t(what[1])}`, e.why);
  } else if (e.t === 'tier') {
    scPop(`<b>${fmtMult(e.m)}</b> ${t('scTier')}`, 'tier');
    sound.tier(SCORE.TIERS.findIndex(([, k]) => k === e.m));
    vibrate(12);
  } else if (e.t === 'end') {
    if (e.n >= 5) { scPop(`${t('scEnd')} <b>${e.n}</b>`, 'end'); if (e.why === 'time') sound.seriesEnd(); }
  } else if (e.t === 'trick') {
    // the tricks of one jump: "Skip ×2 + Flight", a combo when there are more
    const names = e.parts.map((k) => (k.startsWith('skip') && k.length > 4 ? `${t('tkSkip')} ×${k.slice(4)}` : t('tk' + k[0].toUpperCase() + k.slice(1))));
    scPop(`<b>+${fmtPts(e.v)}</b> ${e.parts.length > 1 ? t('tkCombo') + ' ' : ''}${names.join(' + ')}`, 'trick');
    sound.trick(e.parts.length);
    ach.add('tricks');
    vibrate(e.parts.length > 1 ? [10, 25, 10] : 12);
  } else if (e.t === 'back') {
    scPop(`<b>+${fmtPts(e.v)}</b> ↩️ ${t('scBack')}`, 'back');
    sound.comeback();
    vibrate([10, 30, 10]);
  }
}
// the task of the day (when it is on this map) and the double points, in a line: the pause and the finish
function dayLine(id, x2 = false) {
  const el = $(id), a = scoreOn() && dayUI ? dayUI.taskLine() : '';
  el.innerHTML = (id === 'pause-task' && dayUI ? dayUI.goalsLine() : '') + (a ? `<div>${a}</div>` : '') + (x2 ? `<div><i>×2</i><span><b>${t('dayX2')}</b><small>+${fmtPts(runX2)} ${t('xp')}</small></span></div>` : '');
  el.classList.toggle('hidden', !el.innerHTML);
}
// a helper out of the backpack, by hand: never in Hardcore, never in a race (or tag, or battle)
const bagOn = () => G.state === 'playing' && pwOn() && G.mode !== 'hardcore' && (!G.mp || G.mp.run.mode === 'coop' || G.mp.run.mode === 'rope');
function useHelper(id) {
  if (id === 'grab' && innateGrab()) { toast(t('pwFull')); return false; }
  if (!grant(G.fx, id)) { toast(t('pwFull')); return false; }
  if (id === 'triple' && !player.grounded) player.airJumps = Math.max(player.airJumps, 1) + 1;
  fxView.popColor(player.x, player.y + heroTop() * 0.6, player.z, POWER[id].color, 0.7);
  sound.powerUp(); vibrate([8, 30, 14]);
  pwToast(id);
  if (id === 'flag') syncPointBtn();
  updatePwHud();
  return true;
}
// every frame: what the points did, and the experience they bring
let profT = 0;
// the task of the day and the double points of the day's first climb (src/daily/)
const taskWas = { clean: 0, tricks: 0, series: 0, falls: 0, dist: 0, from: null, at: 0 };
let runX2 = 0;   // the double points of this run (shown at the finish)
function taskDone(kind, n, abs = false) {
  if (!scoreOn() || !dayUI) return;
  const was = daily.s.task ? daily.s.task.v : 0, done = daily.progress(kind, n, MAP, abs);
  if (done || (daily.s.task && daily.s.task.v !== was)) dayUI.taskMoved(done);
}
/** a new run, or one gone on with: what it brought so far is not counted again */
function taskFrom() { Object.assign(taskWas, { clean: score.clean, tricks: score.tricks, series: score.series, falls: G.falls, dist: 0, from: null, at: 0 }); runX2 = 0; }
function taskFrame() {
  const w = taskWas;
  if (score.clean > w.clean) taskDone('clean', score.clean - w.clean);
  if (score.tricks > w.tricks) { taskDone('trick', score.tricks - w.tricks); goalAcc[4] += score.tricks - w.tricks; }
  if (score.series > w.series) taskDone('series', score.series, true);
  w.clean = score.clean; w.tricks = score.tricks; w.series = score.series;
  if (w.dist >= 5) { const m = Math.floor(w.dist); w.dist -= m; taskDone('dist', m); }
  // the way since the last fall (a flight to a flag starts it anew)
  const p = progNow();
  if (G.falls !== w.falls || G.respawnT >= 0 || Math.abs(p - w.at) > 25) { w.falls = G.falls; w.from = null; }
  w.at = p;
  if (w.from == null) { if (player.grounded && G.respawnT < 0) w.from = p; } else if (p - w.from >= 5) taskDone('nofall', Math.floor(p - w.from), true);
}
function scoreFrame(dt) {
  for (const e of score.ev) scoreEvent(e);
  score.ev.length = 0;
  if (score.gained > 0) {
    const v = score.gained;
    score.gained = 0;
    const x = scoreOn() ? daily.double(v) : 0;
    runX2 += x;
    for (const u of profile.add(v + x)) levelUp(u);
  }
  profT -= dt;
  if (profT <= 0) { profT = 5; if (profile.dirty) profile.save(); daily.flush(); }
}
// a new level: what it brings
const lvQueue = [];
let lvBusy = false;
function levelUp(u) {
  lvQueue.push(u);
  if (!bootGone || (dayUI && dayUI.on)) return;   // (a gift of the Mountain of Days: told after it, below)
  if (G.state === 'win' && !G.mp) return;   // (the finish screen shows it)
  if (!lvBusy) nextLevelToast();
}
function nextLevelToast() {
  const u = lvQueue.shift();
  if (!u) { lvBusy = false; return; }
  lvBusy = true;
  const L = getLang(), el = $('lvl-toast');
  noteHost(el);
  el.querySelector('.lv-n').textContent = u.lv;
  // (the level said in words too: "Level 2 · Rookie", the number big in the badge)
  el.querySelector('.lv-title').textContent = `${t('lvShort')} ${u.lv} · ${titleOf(u.lv, L)}`;
  el.querySelector('.lv-new').innerHTML = u.items.length ? `${t('lvUnlocked')} ${u.items.map((x) => `<span>${x.item.icon} ${x.item[L]}</span>`).join(' ')}` : '';
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  sound.levelUp();
  vibrate([20, 40, 20, 40, 60]);
  heroChip();
  setTimeout(() => { el.classList.remove('show'); setTimeout(nextLevelToast, 500); }, 3600);
}
// the level on the title screen: a ring round the hero chip's badge
function heroChip() {
  const i = profile.info;
  $('hero-lv').textContent = i.lv;
  $('btn-hero').style.setProperty('--xp', (i.need ? (100 * i.into) / i.need : 100).toFixed(1) + '%');
  $('btn-hero').classList.toggle('dot', profile.fresh);
}
// the finish: the points, the record and the experience
function winScore(rec) {
  const box = $('win-score');
  if (!scoreOn() && !G.mp) { box.innerHTML = ''; box.classList.remove('on'); return; }
  const b = score.by, L = getLang();
  const rows = [
    ['step', `${t('scSteps')} (${score.steps})`], ['clean', `${t('scCleanN')} (${score.clean})`], ['trick', `${t('scTricks')} (${score.tricks})`], ['flag', t('scFlags')], ['zone', t('scZones')],
    ['find', t('scFinds')], ['back', `${t('scBacks')} (${score.backs})`], ['finish', t('scFinish')], ['flawless', t('scFlawless')], ['hard', t('scHard')], ['first', t('scFirst')],
  ].filter(([k]) => b[k] > 0);
  let isBest = false;
  if (rec) {
    records.score = records.score || { normal: 0, hardcore: 0 };
    isBest = score.pts > (records.score[G.mode] || 0);
    if (isBest) { records.score[G.mode] = score.pts; saveRecords(); }
  }
  box.innerHTML = `<div class="ws-total"><small>${t('scTotal')}</small><b>${fmtPts(score.pts)}</b>${isBest ? `<em>${t('scBest')}</em>` : ''}</div>`
    + `<div class="ws-rows">${rows.map(([k, n]) => `<span>${n}</span><b>+${fmtPts(b[k])}</b>`).join('')}</div>`
    + `<div class="ws-meta">${t('scLongest')} <b>${score.best}</b></div>`;
  box.classList.add('on');
  dayLine('win-task', runX2 > 0);
  // the level: where it was, where it is now
  const i = profile.info;
  const ups = lvQueue.splice(0);
  $('win-lv').innerHTML = `<div class="wl-top"><span class="lv-badge"><small>${t('lvShort')}</small><b>${i.lv}</b></span><span class="wl-t"><b>${titleOf(i.lv, L)}</b><small>${i.need ? `${fmtPts(i.into)} / ${fmtPts(i.need)} ${t('xp')}` : t('lvMax')}</small></span></div>`
    + `<div class="wl-bar"><i style="width:${i.need ? ((100 * i.into) / i.need).toFixed(1) : 100}%"></i></div>`
    + (ups.length ? `<div class="wl-ups">${ups.map((u) => `<div><b>${t('lvShort')} ${u.lv}</b> ${u.items.map((x) => `${x.item.icon} ${x.item[L]}`).join(' · ') || titleOf(u.lv, L)}</div>`).join('')}</div>` : '');
  $('win-lv').classList.add('on');
  if (ups.length) sound.levelUp();
  lvBusy = false;
}

// ---------------------------------------------------------------- the looks (on the hero screen)
let looksKind = 'hat', looksOpen = false, lookPrev = 0;
const chuteShown = () => looksOpen && (looksKind === 'chute' || looksKind === 'wing');
function heroProfile() {
  const i = profile.info, L = getLang();
  $('hp-lv').textContent = i.lv;
  const ttl = $('hp-title');
  ttl.textContent = titleOf(i.lv, L);
  ttl.classList.toggle('long', ttl.textContent.length > 16);
  $('hp-xp').textContent = i.need ? `${fmtPts(i.into)} / ${fmtPts(i.need)} ${t('xp')}` : t('lvMax');
  $('hp-bar').style.width = (i.need ? (100 * i.into) / i.need : 100).toFixed(1) + '%';
  $('hero-looks').classList.toggle('dot', profile.fresh);
}
function openLooks(on) {
  looksOpen = on;
  heroFrameT = 0; // (the hero moves over to the free part)
  $('scr-heroes').classList.toggle('looks-on', on);
  heroZoom.reset();
  if (on) { renderLooks(); profile.markSeen(); heroProfile(); heroChip(); if (!settings.zoomKnown) heroHint(); }
}
function renderLooks() {
  const L = getLang();
  document.querySelectorAll('#lk-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.k === looksKind));
  $('lk-grid').innerHTML = COS[looksKind].map((x) => {
    const lock = !profile.isOpen(x), on = profile.look[looksKind] === x.id;
    return `<button class="lk${on ? ' on' : ''}${lock ? ' lock' : ''}" data-id="${x.id}"><i>${x.icon}</i><span>${x[L]}</span>${lock ? `<small>🔒 ${x.day ? t('dayN').replace('{n}', x.day) : lookNeeds(x)}</small>` : on ? `<small>✓</small>` : ''}</button>`;
  }).join('');
  const nx = KINDS.flatMap((k) => COS[k]).filter((x) => x.lv > profile.lv).sort((a, b) => a.lv - b.lv)[0];
  $('lk-next').innerHTML = nx ? `${t('lkNext')} <b>${nx.icon} ${nx[L]}</b> · ${t('lvShort')} ${nx.lv}` : '';
}
/** what a look still asks: a level, or a step of the Mountain of Days */
const lookNeeds = (x) => (x.day ? t('lkDay').replace('{n}', x.day) : `${t('lvShort')} ${x.lv}`);
function pickLook(id) {
  const it = itemOf(looksKind, id);
  if (!it) return;
  if (!profile.isOpen(it)) { toast(`🔒 ${lookNeeds(it)}`, true); sound.click(); return; }
  profile.wear(looksKind, id);
  sound.click();
  applyLook();
  renderLooks();
  // show it: a hat is on the hero already; a trail or a landing plays round them; the paraglider opens a moment
  const h = view.holder.position;
  if (looksKind === 'trail' || looksKind === 'land') looksPreview(sparkles, looksKind, id, h.x, h.y, h.z, heroTop());
  if (looksKind === 'chute' || looksKind === 'wing') lookPrev = 2.2;
  if (looksKind === 'cheer') { lookPrev = 0; view.previewCheer(id); }
  mp.sendLook();
}
function applyLook() {
  wearOutfit(view, profile.look.outfit);
  wearHat(view, profile.look.hat);
  wearBack(view, profile.look.back);
  shadowHero();
  fxView.setChute(profile.look.chute);
  fxView.setWing(profile.look.wing);
  pet.set(profile.look.pet);
}

// ---------------------------------------------------------------- camera
// On touch screens the camera swings in behind the hero while it moves, so the
// way ahead is always visible. While the hero stands still the player can look
// around freely. The stick keeps the direction it had when pressed, so the
// swinging camera never bends the run into a circle. With a mouse the camera
// is fully manual.
function autoCamera(dt, dYaw, c) {
  const touchCam = c.src !== 'mouse' && (isTouch || input.usedTouch);
  const stick = input.joyId !== null || input.getMove().x !== 0 || input.getMove().y !== 0;
  if (!stick || !G.stickWas) { G.moveYaw = rig.yaw; G.yawDebt = 0; } // re-sync when the stick is pressed / released
  else G.moveYaw += dYaw;                          // manual turning still steers
  G.stickWas = stick;
  if (c.dx || c.dy) G.manualT = 0; else G.manualT += dt;
  if (!touchCam || !settings.autoCam) { if (!stick) G.moveYaw = rig.yaw; return; }
  if (input.camId !== null || G.manualT < 0.5) return;
  const y0 = rig.yaw;
  if (rig.follow(dt, player.x, player.y, player.z, player.vx, player.vz, player.grounded, G.manualT)) G.yawDebt += rig.yaw - y0;
  // (round a tower the stick turns along with the camera, once the feet are on a step: a jump goes on where it was aimed)
  if (player.grounded && G.yawDebt) { const k = 1 - Math.exp(-dt * 14); G.moveYaw += G.yawDebt * k; G.yawDebt *= 1 - k; }
}

// the river's voice: a murmur by calm water, a rush by the rapids and the
// falls, and now and then a bird in the trees
let sndHint = -1, sndLX = 0, sndLZ = 0;
function riverSound(dt, f) {
  if (!sound.ctx) return;
  // after a jump across the map the walk from the old sample could get stuck
  if (Math.abs(f.x - sndLX) + Math.abs(f.z - sndLZ) > 6) sndHint = -1;
  sndLX = f.x; sndLZ = f.z;
  const pr = course.project(f.x, f.z, sndHint);
  sndHint = pr.i;
  const near = Math.max(0, Math.min(1, 1 - (f.y - course.W(pr.s) - 1.5) / 16));
  const fast = Math.max(0, Math.min(1, (flowSpeed(pr.s) - 0.5) / 2));
  const roar = Math.max(0, 1 - Math.abs(pr.s - RIVER_PLAN.FALL) / 75);
  const on = G.state !== 'win' ? 1 : 0.4;
  sound.setWater(on * near * (1 - fast * 0.6), on * Math.min(1, fast * near + roar * roar));
  const birds = roar < 0.5 && (G.state === 'playing' || G.state === 'menu');
  if (birds && Math.random() < dt * 0.22) sound.chirp();
}

// ---------------------------------------------------------------- main loop
const focus = { x: 0, y: 0, z: 0 };
const menuFocus = { x: 0, y: 0, z: 0 };
let camHint = -1, camLX = 0, camLZ = 0;
let last = performance.now();
let menuAngle = 0.6;
// the middle of the sky road's climb (the menu flies round it)
const SKY_MID = { x: 0, z: 0 };
if (SKY) {
  const ids = level.path.map((s) => s.ids[0]);
  for (const i of ids) { SKY_MID.x += cols[i].x / ids.length; SKY_MID.z += cols[i].z / ids.length; }
}
// ---------------------------------------------------------------- FPS counter
// Turned on in the settings (graphics and sound): every half second the
// frames drawn per second, the slowest frame of that half second (as frames
// per second: a stutter shows there) and the average time of a frame.
const fpsM = { n: 0, ms: 0, worst: 0 };
function showFps() {
  $('fps').classList.toggle('hidden', !settings.fps);
  $('fps').classList.remove('mid', 'low');
  $('fps-v').textContent = '–'; $('fps-d').textContent = '';   // until the first half second is measured
  fpsM.n = fpsM.ms = fpsM.worst = 0;
}
function fpsFrame(ms) {
  if (!settings.fps) return;
  if (!(ms > 0) || ms > 1000) return;   // the first frame, or back from the background
  fpsM.n++; fpsM.ms += ms; fpsM.worst = Math.max(fpsM.worst, ms);
  if (fpsM.ms < 500) return;
  const fps = Math.round(fpsM.n * 1000 / fpsM.ms);
  $('fps-v').textContent = fps;
  $('fps-d').textContent = `${t('fpsMin')} ${Math.round(1000 / fpsM.worst)} · ${(fpsM.ms / fpsM.n).toFixed(1)} ms`;
  const el = $('fps');
  el.classList.toggle('mid', fps < 50 && fps >= 30);
  el.classList.toggle('low', fps < 30);
  fpsM.n = fpsM.ms = fpsM.worst = 0;
}

function frame(now) {
  requestAnimationFrame(frame);
  const frameMs = now - last;
  fpsFrame(frameMs);
  let dt = frameMs / 1000;
  last = now;
  if (!(dt > 0)) dt = 0;
  if (dt > 0.1) dt = 0.1;
  const realDt = dt;
  // the Mountain of Days is open: only it is drawn
  if (dayUI && dayUI.frame(dt, renderer)) return;
  // practice can run the world slower
  if (G.mode === 'practice' && G.state === 'playing') dt *= settings.practiceSpeed;

  if (G.state === 'playing') {
    const c = input.consumeCamera();
    const base = c.src === 'mouse' ? 0.0024 : 0.0058;
    const s = base * settings.sens;
    const dYaw = -c.dx * s;
    rig.rotate(dYaw, (settings.invertY ? -1 : 1) * c.dy * s);
    autoCamera(dt, dYaw, c);

    G.acc += dt;
    if (G.mp && G.mp.frozen()) G.acc = 0;   // the countdown: everyone waits at the start
    let steps = 0;
    while (G.acc >= PHYS.DT && steps < 12) {
      copyPrev();
      physicsStep(PHYS.DT);
      G.acc -= PHYS.DT;
      steps++;
      if (G.state !== 'playing') break;
    }
    if (steps) nearby.frame((list) => moveDyn(list, G.T, G.fx.t.stable || 0));
    if (steps >= 12) G.acc = 0;
    if (G.mp) {
      // multiplayer: the run's clock is the room's; the moving platforms follow it
      G.time = Math.max(0, G.mp.runTime());
      const d = G.time - G.T;
      if (Math.abs(d) > 0.5) G.T = G.time; else G.T += d * Math.min(1, dt * 3);
    } else G.time += dt;

    if (G.respawnT >= 0) {
      G.respawnT -= realDt;
      if (G.respawnT < 0) {
        spawnAtPoint();
        $('fade').classList.remove('on');
      }
    }
    if (G.state === 'playing' && (isRecMode(G.mode) || (G.mp && G.mp.run.mode === 'race'))) recorder.record(G.time, player);
    sound.setWind(Math.max(0, Math.min(1, (-player.vy - 7) / 18)));

    scoreFrame(realDt);
    // (the time played: the real time, also on a very slow device; a pause in the background not)
    const ft = Math.min(1, Math.max(0, frameMs / 1000));
    pst.t += ft;
    // (the way travelled: across, and up; a fall down not; a jump to a flag, a respawn not)
    const mx = player.x - pst.x, my = player.y - pst.y, mz = player.z - pst.z, mv = Math.hypot(mx, mz) + Math.max(0, my);
    const went = mv < 5 && G.respawnT < 0 && !G.rescue ? mv : 0;   // (NaN on the first frame: 0)
    pst.w += went;
    goalFrame(ft, went);
    pst.x = player.x; pst.y = player.y; pst.z = player.z;
    if ((pst.T += ft) >= 10) statFlush();
    G.hudT -= dt;
    if (G.hudT <= 0) { updateHud(); G.hudT = 0.1; }
    G.saveT -= dt;
    if (G.saveT <= 0 && player.grounded) { saveRun(); if (recDirty) saveRecords(); G.saveT = 4; }
    if (G.hintT > 0) { G.hintT -= realDt; if (G.hintT <= 0) $('hint').classList.remove('show'); }
  }

  const a = G.state === 'playing' ? Math.min(1, G.acc / PHYS.DT) : 1;
  const rx = prev.x + (player.x - prev.x) * a;
  const ry = prev.y + (player.y - prev.y) * a + (G.cele && G.cele.lift ? G.cele.lift : 0);
  const rz = prev.z + (player.z - prev.z) * a;

  if (G.state === 'menu' && !G.heroView && RIVER) {
    // attract mode: a slow flight up the river, low over the water
    G.menuT += dt;
    const s = -12 + (G.menuT * 3.2) % (RIVER_PLAN.FOREST - 20);   // the lake, the ford and the rapids
    const sw = Math.sin(G.menuT * 0.07);
    const p = course.toWorld(s, sw * 5), q = course.toWorld(s + 22, -sw * 3);
    const w = course.maxW(s - 4, s + 30);
    camera.position.set(p.x, Math.max(w + 3.2, course.W(s) + 3.2), p.z);
    camera.lookAt(q.x, course.W(s + 22) + 1.2, q.z);
    menuFocus.x = q.x; menuFocus.y = course.W(s + 22); menuFocus.z = q.z;
  } else if (G.state === 'menu' && !G.heroView && CITY) {
    // attract mode: a flight along the route, over the roofs and down the avenue
    G.menuT += dt;
    const s = -6 + (G.menuT * 4.2) % CITY_CS(600);
    const sw = Math.sin(G.menuT * 0.08);
    const top = (k) => course.Vd(k) + 4.5;
    const p = course.toWorld(s, sw * 4), q = course.toWorld(s + 24, -sw * 3);
    camera.position.set(p.x, Math.max(top(s), top(s + 12)) + 7, p.z);
    camera.lookAt(q.x, top(s + 24) + 2.5, q.z);
    menuFocus.x = q.x; menuFocus.y = top(s + 24); menuFocus.z = q.z;
  } else if (G.state === 'menu' && !G.heroView && SKY) {
    // attract mode: a slow flight round the climb, rising and sinking through the sky
    menuAngle += dt * 0.045;
    G.menuT += dt;
    const camH = 14 + Math.sin(G.menuT * 0.04) * 12;
    camera.position.set(SKY_MID.x + Math.cos(menuAngle) * 58, camH, SKY_MID.z + Math.sin(menuAngle) * 58);
    camera.lookAt(SKY_MID.x, camH + 7, SKY_MID.z);
    menuFocus.x = SKY_MID.x; menuFocus.y = camH; menuFocus.z = SKY_MID.z;
  } else if (G.state === 'menu' && !G.heroView && HOUSE) {
    // attract mode: a slow turn round the kitchen, low over the floor, looking up the climb
    menuAngle += dt * 0.05;
    G.menuT += dt;
    const camH = 9 + Math.sin(G.menuT * 0.05) * 5;
    camera.position.set(Math.cos(menuAngle) * 52, camH, Math.sin(menuAngle) * 52);
    camera.lookAt(0, camH + 14, 0);
    menuFocus.x = 0; menuFocus.y = camH; menuFocus.z = 0;
  } else if (G.state === 'menu' && !G.heroView && GYM) {
    // attract mode: a slow turn round the free-weights hall, low over the floor, looking up
    menuAngle += dt * 0.05;
    G.menuT += dt;
    const camH = 9 + Math.sin(G.menuT * 0.05) * 5;
    camera.position.set(Math.cos(menuAngle) * 46, camH, Math.sin(menuAngle) * 46);
    camera.lookAt(0, camH + 12, 0);
    menuFocus.x = 0; menuFocus.y = camH; menuFocus.z = 0;
  } else if (G.state === 'menu' && !G.heroView && JLIKE) {
    // attract mode: a slow flight along the way, over the water (the fog) and through the trees
    // (the island: higher and quicker, the mountain in the picture)
    G.menuT += dt;
    const far = PEAK_MAP ? 60 : 24;
    const s = PEAK_MAP ? 30 + (G.menuT * 7) % (JCFG.S_END - 220) : 6 + (G.menuT * 3.4) % (JCFG.S_END - 60);
    const sw = Math.sin(G.menuT * 0.07);
    const p = course.toWorld(s, sw * 4), q = course.toWorld(s + far, -sw * 3);
    const h = Math.max(jWay(s), jWay(s + far / 2)) + (PEAK_MAP ? 17 : 4.5);
    camera.position.set(p.x, SHOP || LONG ? h : Math.max(h, world.groundAt(p.x, p.z) + 3), p.z);
    camera.lookAt(q.x, jWay(s + far) + (PEAK_MAP ? 13 : 1.5), q.z);
    menuFocus.x = q.x; menuFocus.y = jWay(s + far); menuFocus.z = q.z;
  } else if (G.state === 'menu' && !G.heroView && VOLCANO) {
    // attract mode: a slow flight round the island, looking up at the volcano
    menuAngle += dt * 0.03;
    G.menuT += dt;
    const camH = 150 + Math.sin(G.menuT * 0.04) * 90;
    camera.position.set(Math.cos(menuAngle) * 320, camH, Math.sin(menuAngle) * 320);
    camera.lookAt(0, camH + 120, 0);
    menuFocus.x = Math.cos(menuAngle) * 200; menuFocus.y = camH; menuFocus.z = Math.sin(menuAngle) * 200;
  } else if (G.state === 'menu' && !G.heroView) {
    // attract mode: slow orbit around the spire
    menuAngle += dt * 0.06;
    G.menuT += dt;
    const camH = 16 + Math.sin(G.menuT * 0.05) * 6; // never down in the tree crowns
    camera.position.set(Math.cos(menuAngle) * 40, camH, Math.sin(menuAngle) * 40);
    camera.lookAt(0, camH + 10, 0);
  } else if (G.spec && mp.specTarget()) {
    // watching a friend who is still climbing
    const s = mp.specTarget(), e = mp.remotes.get(mp.spec.id);
    rig.dist = settings.camDist * ((e && e.view.rig.camScale) || 1);
    rig.lookH = (e && e.view.rig.lookH) || 1.45;
    specCamera(dt, s);
    if (RIVER) world.camSolid.hint = camHint;
    rig.update(dt, s.x, s.y, s.z, s.vy, cols);
  } else {
    // the animals are smaller: the camera comes closer and aims lower
    rig.dist = settings.camDist * (view.rig.camScale || 1);
    rig.lookH = view.rig.lookH || 1.45;
    if (G.cele) celeCamera(dt);
    if (RIVER) world.camSolid.hint = camHint;
    rig.wire = !!player.hold && player.hold.kind === 'zip';
    rig.update(dt, rx, ry, rz, player.vy, nearby.at(rx, ry, rz));
    // a light shake (hard landings on the sky road): the camera only moves, it does not turn
    if (shakeK > 0.001) {
      const w = world.time;
      camera.position.x += Math.sin(w * 41) * shakeK; camera.position.y += Math.sin(w * 37 + 1.3) * shakeK * 0.7; camera.position.z += Math.sin(w * 29 + 2.1) * shakeK;
      shakeK *= Math.exp(-SKY_CFG.SHAKE.DECAY * dt);
    }
  }
  // (the camera's place on the route: looked for anew after a jump across the map)
  if (ROUTE) {
    const cp = camera.position;
    if (Math.abs(cp.x - camLX) + Math.abs(cp.z - camLZ) > 6) camHint = -1;
    camLX = cp.x; camLZ = cp.z;
  }
  // the river: keep the camera out of the water and the banks
  if (RIVER && !(G.state === 'menu' && !G.heroView)) {
    const cp = camera.position;
    const pr = course.project(cp.x, cp.z, camHint);
    camHint = pr.i;
    // (the land as drawn; the rig has already kept the line of sight clear of it)
    const floor = world.camSolid.floorAt(cp.x, cp.z, pr);
    if (cp.y < floor) { cp.y = floor; camera.lookAt(rig.tx, rig.ty, rig.tz); }
  }
  // the jungle: keep the camera out of the water and the forest floor
  if (JLIKE && !(G.state === 'menu' && !G.heroView)) {
    const cp = camera.position;
    const g = (SHOP || LONG ? world.floorAt(cp.x, cp.y, cp.z, camHint) : world.groundAt(cp.x, cp.z, camHint)) + 0.45;
    camHint = world.gh;
    const floor = Math.max(PEAK_MAP ? world.waterAt(course.project(cp.x, cp.z, camHint).s) + 0.4 : SHOP || LONG ? -1e9 : JCFG.WATER + 0.35, g);
    if (cp.y < floor) { cp.y = floor; camera.lookAt(rig.tx, rig.ty, rig.tz); }
  }
  // the city: keep the camera inside the street canyon, out of the buildings
  if (CITY && !G.heroView && !(G.state === 'menu')) {
    const cp = camera.position;
    const pr = course.project(cp.x, cp.z, camHint);
    camHint = pr.i;
    const lim = course.lerp(course.cw, pr.s) + 1.6;
    if (Math.abs(pr.d) > lim) {
      const f = course.frame(pr.s), k = (Math.abs(pr.d) - lim) * Math.sign(pr.d);
      cp.x += f.tz * k; cp.z -= f.tx * k;
      camera.lookAt(rig.tx, rig.ty, rig.tz);
    }
  }
  // the finish: look up a little, to the fireworks
  if (G.cele && !G.heroView && !G.spec) {
    const C = G.cele;
    C.t += realDt;
    if (!C.done && C.t >= C.dur) endCele(true);
    if (C.lift !== undefined) {
      // the weather balloon: a short pause, then up, ever faster (to 5 m/s)
      if (C.t > 1.8) { C.v = Math.min(5, C.v + realDt * 1.3); C.lift = Math.min(400, C.lift + C.v * realDt); }
      world.setFinale(C.lift);
    }
    C.aim += ((C.lift !== undefined && C.t > 2.2 ? 3 : 1.25 * (view.rig.camScale || 1)) - C.aim) * (1 - Math.exp(-dt * 1.5));
    C.face += Math.atan2(Math.sin(C.faceT - C.face), Math.cos(C.faceT - C.face)) * (1 - Math.exp(-dt * 5));
    camera.lookAt(rig.tx, rig.ty + C.aim, rig.tz);
  }
  fireworks.update(realDt, camera, renderer.domElement.height, fwSound);
  if (G.heroView) {
    // hero showcase: camera in front of the hero. Drag to turn the hero (it
    // keeps spinning a little after you let go); left alone it turns slowly.
    const hs = heroSpin;
    if (hs.drag == null && !heroZoom.pinch) {
      hs.idle = heroZoom.Z > 1.1 ? 0 : hs.idle + dt;   // (seen close it does not turn away by itself)
      hs.yaw += hs.vel * dt;
      hs.vel *= Math.exp(-dt * 3);
      if (Math.abs(hs.vel) < 0.02) hs.vel = 0;
      hs.yaw += Math.min(1, Math.max(0, (hs.idle - 2.5) / 1.5)) * 0.5 * dt;
    }
    view.turnYaw = hs.yaw;
    const fx = Math.sin(G.heroYaw), fz = Math.cos(G.heroYaw);
    const fh = view.rig.frameH || 1.75; // a small animal fills the frame like a person
    // (the paragliders: the canopy above the hero in view too)
    G.lookUp = (G.lookUp || 0) + ((chuteShown() ? 1 : 0) - (G.lookUp || 0)) * (1 - Math.exp(-dt * 5));
    // The hero fits the part of the screen the menus leave free (heroFrame):
    // far enough to be whole in it (also turning: a long animal), and the
    // picture shifted so that it stands in the middle of that part.
    const W = window.innerWidth, H = window.innerHeight;
    if (!G.heroR) G.heroR = { ...heroFrameNow() }; // (at once when opened)
    const R = G.heroR, Rt = heroFrameNow(), kR = 1 - Math.exp(-dt * 9);
    for (const k of ['cx', 'cy', 'w', 'h']) R[k] += (Rt[k] - R[k]) * kR;
    // (a tall hat (a party hat, a wizard's) in the frame too, all of it)
    G.hatUp = (G.hatUp || 0) + (hatTop(ry) - (G.hatUp || 0)) * (1 - Math.exp(-dt * 8));
    const hE = Math.max(fh * (1 + 1.15 * G.lookUp), G.hatUp * 1.04), tanH = Math.tan((camera.fov * Math.PI) / 360);
    const d = Math.max((hE * H) / (2 * tanH * 0.78 * R.h), (fh * (view.rig.quad ? 1.5 : 0.7) * H) / (2 * tanH * 0.9 * R.w));
    const midY = ry + hE * 0.5;
    camera.position.set(rx + fx * d, midY + d * 0.2, rz + fz * d);
    camera.lookAt(rx, midY, rz);
    // seen close (two fingers): the same picture enlarged round the place looked at
    const hz = heroZoom, px = H / (2 * tanH * d);
    hz.update(realDt, R.cx, R.cy, fh * (view.rig.quad ? 1.5 : 0.7) * px, hE * px);
    camera.setViewOffset(W * hz.z, H * hz.z, (W / 2 + hz.x) * hz.z - R.cx, (H / 2 + hz.y) * hz.z - R.cy, W, H);
    zoomChip(R);
    studio.update(realDt, true, camera, rx, ry, rz, fh, hE, renderer.toneMapping === THREE.NoToneMapping ? 0.76 : 0.92 / renderer.toneMappingExposure);
  } else if (camera.view && camera.view.enabled) {
    camera.clearViewOffset();
  }
  if (!G.heroView) studio.update(realDt, false);
  world.heroStage = G.heroView;   // (the neon maps: no checkpoint's pillar of light round the hero)
  // Near plane as far out as the view allows: depth precision depends on it,
  // and with too little the far city and platforms flicker on phones.
  const near = G.state === 'menu' && !G.heroView ? 1 : G.heroView ? 0.25 : Math.min(0.3, Math.max(0.1, rig.curDist * 0.055));
  if (Math.abs(near - camera.near) > 0.004) { camera.near = near; camera.updateProjectionMatrix(); }

  view.showGuide = settings.guide;
  const vs = {
    x: rx, y: ry, z: rz, facing: G.cele ? G.cele.face : player.facing, vx: player.vx, vy: player.vy, vz: player.vz, grounded: player.grounded,
    hang: player.hang ? player.hang.phase : null, hangK: player.hang ? player.hang.k : 0, glide: player.gliding || !!player.hold,
  };
  // a liana or a zip line in the hands: where the hands hold (from where the hero is drawn)
  if (JLIKE && player.hold && G.state !== 'menu') heldPose(vs, player.hold);
  nearby.at(rx, ry, rz);
  let gb = groundBelow(nearby.under, rx, ry + 0.05, rz);
  if (RIVER) gb = Math.max(gb, course.W(course.project(rx, rz, course.hint).s));
  else if (JLIKE) gb = Math.max(gb, jungleFloor(rx, rz).y);
  // (on the hero screen, while the paraglider is shown, a person holds its lines)
  if (G.heroView && !view.rig.quad && (lookPrev > 0 || chuteShown())) vs.glide = true;
  view.update(dt, vs, gb, world.time);
  keepHat(view, world.time);
  // the player's trail (cosmetics.js), and every trail and landing effect in the scene
  if (G.state === 'playing' && G.respawnT < 0) trail(sparkles, profile.look.trail, vs, dt, trailAcc, heroTop(), world.time);
  sparkles.setView(camera, renderer.domElement.height * (G.heroView ? heroZoom.z : 1));
  sparkles.update(realDt);
  // power-up visuals (and the paraglider shown on the looks screen)
  const inRun = G.state === 'playing' || G.state === 'paused';
  if (G.heroView || (G.state !== 'menu' && !G.spec)) pet.update(dt, vs, heroTop(), { glad: view.cheer >= 0, show: G.heroView, fx: sparkles, eye: camera.position });
  else pet.hide();
  if (lookPrev > 0) lookPrev -= realDt;
  fxView.update(dt, world.time, vs, (inRun && player.gliding) || (G.heroView && (lookPrev > 0 || chuteShown())), heroTop(), inRun ? G.rescue : null, !inRun && G.heroView);
  const noGrabPk = innateGrab();
  const sf = G.spec && mp.specTarget();   // (watching a friend: the world around them)
  focus.x = sf ? sf.x : rx; focus.y = sf ? sf.y : ry; focus.z = sf ? sf.z : rz;
  pickups.update(dt, world.time, focus, (i) => !(noGrabPk && pkSpots[i].type === 'grab') && !(G.mp && G.mp.hidesSpot(i)) && (G.state === 'menu' || !pkTaken(i)));
  if (G.state === 'menu') { stepDyn(G.menuT); if (SKY) stepWeather(G.menuT, dt, null); } // the tower stays alive behind the menu
  if (CITY) {
    // the beat of the tiles, and the music locked to it while the clock runs at its own pace
    world.beatT = G.state === 'menu' ? G.menuT : G.T;
    const steady = G.state === 'playing' && !(G.mode === 'practice' && settings.practiceSpeed !== 1) && worldRate(G.fx) === 1;
    sound.beatLock(steady ? G.T : null);
  }
  const attract = G.state === 'menu' && !G.heroView;
  // the graphics checked at the start, on the title screen only (never in a run or a room);
  // the menu's own resolution steps come after that
  autoQ.frame(attract && bootGone && !G.mp && titleOn, frameMs);
  if (autoQ.done) menuRes.frame(attract && bootGone, frameMs);
  if (SKY) world.T = G.state === 'menu' ? G.menuT : G.T;
  // the jungle: the liana or the zip line's handle follows the hero's hands
  if (JLIKE) { world.holdState = G.state === 'menu' ? null : player.hold; world.heroPos = jungleHero; jungleHero.x = rx; jungleHero.y = ry; jungleHero.z = rz; }
  world.update(dt, camera, renderer.getPixelRatio(), (ROUTE || SKY || INDOOR || VOLCANO) && attract ? menuFocus : focus);
  if (RIVER) riverSound(dt, attract ? menuFocus : focus);
  else if (SKY) {
    // the wind grows with the height; ropes creak; the airship's engines hum
    const f = attract ? menuFocus : focus;
    const on = G.state === 'playing' ? 1 : G.state === 'menu' ? 0.5 : G.state === 'win' ? 0.6 : 0.3;
    skyAudio.update(dt, f, on, G.state === 'playing' && player.grounded ? player.ground : null, world.airshipDist(f));
  }
  else if (HOUSE) {
    // the fridge, the clock, a fan as you pass it, the warm air, the wind on the roof
    const on = G.state === 'playing' ? 1 : G.state === 'menu' ? 0.5 : G.state === 'win' ? 0.6 : 0.3;
    houseAudio.update(dt, attract ? menuFocus : focus, on);
  }
  else if (GYM) {
    // weights set down, the treadmills, punch bags, a fan as you pass it, the wind on the roof
    const on = G.state === 'playing' ? 1 : G.state === 'menu' ? 0.5 : G.state === 'win' ? 0.6 : 0.3;
    gymAudio.update(dt, attract ? menuFocus : focus, on);
  }
  else if (VOLCANO) {
    // the jungle, the mountain's rumble, geysers, falls of lava, thunder in the ash
    const on = G.state === 'playing' ? 1 : G.state === 'menu' ? 0.5 : G.state === 'win' ? 0.6 : 0.3;
    volcanoAudio.update(dt, attract ? menuFocus : focus, on);
  }
  else if (JLIKE) {
    // birds and insects, the river, a monkey's chatter, the temple's hum (the town: the wind, the night, the fog's whisper)
    const on = G.state === 'playing' ? 1 : G.state === 'menu' ? 0.5 : G.state === 'win' ? 0.6 : 0.3;
    jungleAudio.update(dt, attract ? menuFocus : focus, on, player.hold);
  }
  else if (G.state === 'playing') sound.setAmbience(CITY ? Math.max(0, ry - 18) : ry);
  if ((G.state === 'playing' || G.state === 'paused') && settings.ghost && isRecMode(G.mode)) ghost.update(G.state === 'playing' ? dt : 0, G.time, world.time, rx, ry, rz);
  else ghost.hide();

  mp.update(realDt, camera);

  if (view.key) { const h = view.holder.position; view.lightFrom(Math.atan2(camera.position.x - h.x, camera.position.z - h.z)); }
  if (composer) composer.render(dt);
  else renderer.render(scene, camera);
}

// ---------------------------------------------------------------- UI wiring
let settingsReturn = 'scr-title';
function showScreen(id) {
  titleOn = id === 'scr-title';
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  $('screens').classList.toggle('on', !!id);
  fitUI();
  if (id === 'scr-title') showPickedMap(false);
}

// the large menu shows 3½ maps and scrolls sideways: bring the chosen one into view
function showPickedMap(smooth) {
  const row = $('world-seg'), c = row.querySelector('.mcard.on');
  if (c && row.scrollWidth > row.clientWidth + 1) {
    const pad = 6, a = c.offsetLeft - pad, b = c.offsetLeft + c.offsetWidth + pad - row.clientWidth;
    const x = a < row.scrollLeft ? a : b > row.scrollLeft ? b : null;
    if (x !== null) row.scrollTo({ left: x, behavior: smooth ? 'smooth' : 'auto' });
  }
  mapEdges();
}
// fade the edge of the map row that has more maps past it
function mapEdges() {
  const row = $('world-seg'), end = row.scrollWidth - row.clientWidth;
  row.classList.toggle('more-l', end > 1 && row.scrollLeft > 2);
  row.classList.toggle('more-r', end > 1 && row.scrollLeft < end - 2);
}

// Shrink the open menu until it fits the screen (short landscape phones,
// large system fonts). Below 62% it scrolls instead of getting tiny.
function fitUI() {
  const scr = document.querySelector('.screen.on');
  if (!scr) return;
  const cs = getComputedStyle(scr);
  const aw = scr.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const ah = scr.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  scr.querySelectorAll('.fit').forEach((el) => {
    el.style.transform = ''; el.style.maxHeight = ''; el.classList.remove('scroll');
    // the title's top row wider than the menu (long names, big system fonts):
    // as wide as it needs, out over both sides alike (not only to the right,
    // where the last buttons went off the screen)
    let over = 0;
    for (const row of el.querySelectorAll('.tm-top')) {
      row.style.marginLeft = row.style.marginRight = '';
      const o = row.scrollWidth - row.clientWidth;
      if (o > 0) { row.style.marginLeft = row.style.marginRight = `${-o / 2}px`; over = Math.max(over, o); }
    }
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // a row that runs past the box (a long label, big system fonts) counts too
    const w = Math.max(r.width + over, el.scrollWidth);
    // the title screen may also grow a little on big screens (tablets, desktop)
    let k = Math.min(el.classList.contains('grow') ? 1.3 : 1, aw / w, ah / r.height);
    if (k < 0.62) { k = 0.62; el.style.maxHeight = (ah / k) + 'px'; el.classList.add('scroll'); }
    if (Math.abs(k - 1) > 0.001) el.style.transform = `scale(${k})`;
  });
}

// the best distance on a map (the map now in play keeps its records in memory)
function mapBest(map) {
  const r = map === MAP ? records : baseStore.load(map === 'tower' ? 'records' : map + '.records', null);
  // a climb's record from before is a height: it is turned into the distance
  // walked the next time that map is opened, until then it is not shown
  if (r && !r.dist && ['tower', 'sky', 'house', 'volcano', 'gym'].includes(map)) return 0;
  const h = r && r.height;
  return h ? Math.floor(Math.max(+h.normal || 0, +h.hardcore || 0)) : 0;
}
// a map climbed to the end: how many times, in Hardcore too, the best time
// (a finish from before the count: its best time says it was done)
function mapDone(map) {
  const r = map === MAP ? records : baseStore.load(map === 'tower' ? 'records' : map + '.records', null);
  if (!r) return null;
  const f = r.fin || {}, tm = r.time || {};
  const hard = +f.hardcore || (+tm.hardcore > 0 ? 1 : 0);
  const n = Math.max(+f.normal || 0, +tm.normal > 0 ? 1 : 0) + hard;
  if (!(n > 0)) return null;
  const ts = [+tm.normal, +tm.hardcore].filter((x) => x > 0);
  return { n, hard: hard > 0, time: ts.length ? Math.min(...ts) : 0 };
}
function refreshTitle() {
  const L = getLang();
  const heroName = HEROES[heroIndex(settings.hero)].name[L] || '';
  $('hero-name').textContent = heroName;
  heroChip();
  // the three maps as picture cards; the tower and the city show the look they
  // will have (neon or real), the river is real only
  const look = settings.world === 'neon' ? 'neon' : 'real';
  document.querySelectorAll('#world-seg .mcard').forEach((c) => {
    const v = c.dataset.v, on = v === MAP;
    c.classList.toggle('on', on);
    c.querySelector('.mc-pick').setAttribute('aria-pressed', String(on));
    const img = c.querySelector('.mc-img');
    const path = `img/maps/${v === 'river' || v === 'sky' || v === 'house' || v === 'volcano' || v === 'jungle' || v === 'town' || v === 'peak' || v === 'market' || v === 'book' || v === 'fair' || v === 'station' || v === 'gym' ? v : v + '-' + (on ? WORLD : look)}.webp`;
    // (the one-file game for the browser carries its pictures inside: tools/single.mjs)
    const src = (window.__ASSETS && window.__ASSETS[path]) || path;
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    c.querySelectorAll('.mc-style button').forEach((b) => {
      const sel = b.dataset.v === (on ? WORLD : look);
      b.classList.toggle('on', sel);
      b.setAttribute('aria-pressed', String(sel));
    });
    const best = mapBest(v), done = mapDone(v);
    c.classList.toggle('done', !!done);
    const dm = c.querySelector('.mc-done');
    if (done) {
      const html = `<svg class="ic"><use href="#i-flag"/></svg>${done.n > 1 ? t('mcDoneN').replace('{n}', done.n) : t('mcDone')}${done.hard ? '<em>☠</em>' : ''}`;
      if (dm.innerHTML !== html) dm.innerHTML = html;
    }
    c.querySelector('.mc-sub').textContent = done && done.time ? t('mcRecord').replace('{t}', fmtTime(done.time))
      : best > 0 ? `${t('best')} ${best} m` : t('map' + v[0].toUpperCase() + v.slice(1) + 'Sub');
  });
  const r = loadRun();
  const m = settings.mode;
  // one obvious main action: continue the climb if there is one, otherwise play
  $('btn-continue').classList.toggle('hidden', !r);
  $('play-row').classList.toggle('two', !!r);
  $('new-ic').setAttribute('href', r ? '#i-plus' : '#i-play');
  $('new-label').textContent = t(r ? 'newGame' : 'play');
  $('new-info').textContent = r ? t('fromStart') : `${t(m)} · ${heroName}`;
  if (r) $('continue-info').textContent = `${Math.floor(savedProg(r))} m · ${t(r.mode)}`;
  document.querySelectorAll('#mode-seg button').forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === m);
    b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  });
  $('mode-desc').textContent = t(m === 'normal' ? 'normalDesc' : m === 'hardcore' ? 'hardcoreDesc' : 'practiceDesc');
  $('ach-count').textContent = `${ach.count()}/${ACH.length}`;
  accountChip();
  if (dayUI) dayUI.card();
  $('btn-help').classList.toggle('dot', !settings.seenHelp);
  syncFS();
  for (const [id, k] of [['btn-hero', 'heroT'], ['btn-mp', 'mpChipT'], ['btn-load', 'loadT'], ['btn-ach', 'achT'], ['btn-help', 'helpT'], ['btn-settings', 'setT'], ['btn-about', 'aboutT']]) {
    $(id).title = t(k); $(id).setAttribute('aria-label', id === 'btn-hero' ? `${t(k)}: ${heroName}` : t(k));
  }
  fitUI();
}

// ---------------------------------------------------------------- how to play
let helpReturn = 'scr-title';
function openHelp(from = 'scr-title') {
  helpReturn = from;
  const touch = isTouch || input.usedTouch;
  const items = [
    ['joy', 'hMoveT', touch ? 'hMoveTouch' : 'hMoveDesk'],
    ['swipe', 'hCamT', touch ? 'hCamTouch' : 'hCamDesk'],
    ['jump', 'hJumpT', touch ? 'hJumpTouch' : 'hJumpDesk'],
    ['flag', 'hFlagT', 'hFlagD'],
    ['spring', 'hPlatT', 'hPlatD'],
    ...(SKY ? [['bolt', 'hWeatherT', 'hWeatherD']] : []),
    ...(HOUSE ? [['bolt', 'hHouseT', 'hHouseD']] : []),
    ...(GYM ? [['bolt', 'hGymT', 'hGymD']] : []),
    ...(VOLCANO ? [['bolt', 'hVolcT', 'hVolcD']] : []),
    ...(JUNGLE ? [['jump', 'hJungT', 'hJungD']] : []),
    ...(TOWN ? [['jump', 'hTownT', 'hTownD']] : []),
    ...(PEAK_MAP ? [['jump', 'hPeakT', 'hPeakD']] : []),
    ...(SHOP ? [['jump', 'hShopT', 'hShopD']] : []),
    ...(LIVRE ? [['jump', 'hBookT', 'hBookD']] : []),
    ...(FUNFAIR ? [['jump', 'hFairT', 'hFairD']] : []),
    ...(STATION ? [['jump', 'hStationT', 'hStationD']] : []),
    ['goal', 'hGoalT', 'hGoalD'],
    ['trophy', 'helpPtsT', 'helpPts'],
    ['pin', 'hPracT', 'hPracD'],
    ['save', 'hSaveT', 'hSaveD'],
  ];
  $('help-list').innerHTML = items.map(([ic, h, d]) =>
    `<div class="help-item"><svg class="ic"><use href="#i-${ic}"/></svg><b>${t(h)}</b><span>${t(d)}</span></div>`).join('') +
    `<div class="help-item pw-head"><svg class="ic"><use href="#i-bolt"/></svg><b>${t('hPwT')}</b><span>${t('hPwD')}</span></div>` +
    CLIMB_POWERS.map((p) => `<div class="help-item"><img class="ic" src="${iconURL(p.id)}" alt=""><b>${t('pw_' + p.id)}</b><span>${t('pw_' + p.id + '_d')}</span></div>`).join('');
  $('help-list').scrollTop = 0;
  if (!settings.seenHelp) { settings.seenHelp = true; saveSettings(); }
  showScreen('scr-help');
}
function closeHelp() {
  if (helpReturn === 'scr-title') refreshTitle();
  showScreen(helpReturn);
}

// ---------------------------------------------------------------- about the game (a tap on the logo)
const ABOUT_MAPS = ['tower', 'city', 'river', 'sky', 'house', 'volcano', 'jungle', 'town', 'peak', 'market', 'book', 'fair', 'station', 'gym'];
const MAP_KEY = { tower: 'mapTower', city: 'mapCity', river: 'mapRiver', sky: 'mapSky', house: 'mapHouse', volcano: 'mapVolcano', jungle: 'mapJungle', town: 'mapTown', peak: 'mapPeak', market: 'mapMarket', book: 'mapBook', fair: 'mapFair', station: 'mapStation', gym: 'mapGym' };
// the version: the Android app's own, or the one the release was built as (none in a local build)
const gameVersion = () => appVersion() || (typeof __VERSION__ === 'string' ? __VERSION__ : '');
function openAbout() {
  const L = getLang(), and = L === 'bg' ? ' и ' : ' and ';
  const names = (list) => { const n = list.map((h) => h.name[L] || h.name.en); return n.length > 1 ? n.slice(0, -1).join(', ') + and + n[n.length - 1] : n.join(''); };
  const fact = (n, k) => `<div class="ab-fact"><b>${n}</b><span>${t(k)}</span></div>`;
  $('ab-facts').innerHTML = fact(ABOUT_MAPS.length, 'abMaps') + fact(HEROES.length, 'abHeroes') + fact(ACH.length, 'abAch') + fact(MAX_PLAYERS, 'abPlayers');
  $('ab-maps').innerHTML = ABOUT_MAPS.map((m) => {
    const path = `img/maps/${m === 'tower' || m === 'city' ? m + '-' + WORLD : m}.webp`;
    const img = (window.__ASSETS && window.__ASSETS[path]) || path;   // (the one-file game: the picture is in the page)
    return `<div class="ab-map"><img src="${img}" alt="" width="600" height="400" loading="lazy"><b>${t(MAP_KEY[m])}</b><small>${t(MAP_KEY[m] + 'Sub')}</small></div>`;
  }).join('');
  const items = [
    ['flag', 'abModesT', t('abModesD')],
    ['user', 'abHeroesT', t('abHeroesD').replace('{h}', names(HEROES.filter((h) => h.skill !== 'grab'))).replace('{p}', names(HEROES.filter((h) => h.skill === 'grab')))],
    ['users', 'abMpT', t('abMpD').replace('{m}', MAX_PLAYERS)],
    ['trophy', 'abPtsT', t('abPtsD')],
    ['bolt', 'abMoreT', t('abMoreD').replace('{n}', ACH.length)],
    ['joy', 'abPlayT', t('abPlayD')],
  ];
  $('ab-grid').innerHTML = items.map(([ic, h, d]) =>
    `<div class="help-item"><svg class="ic"><use href="#i-${ic}"/></svg><b>${t(h)}</b><span>${d}</span></div>`).join('');
  // support the game (only the links that have an address)
  const sup = supportLinks();
  $('ab-sup-btns').innerHTML = sup.map((l) => `<button class="btn" data-url="${l.url}">${l.label}</button>`).join('');
  $('ab-support').classList.toggle('hidden', !sup.length);
  $('btn-support').classList.toggle('hidden', !sup.length);
  const v = gameVersion();
  $('ab-ver').textContent = v ? `${t('version')} ${v}` : '';
  $('ab-body').scrollTop = 0;
  showScreen('scr-about');
  aboutMore();
}
// more below the fold: its bottom edge fades out
function aboutMore() {
  const b = $('ab-body');
  b.classList.toggle('more', b.scrollTop < b.scrollHeight - b.clientHeight - 4);
}
function closeAbout() {
  refreshTitle();
  showScreen('scr-title');
}

// confirmation before throwing a climb away
let confirmReturn = 'scr-title';
function askRestart(from) {
  confirmReturn = from;
  $('confirm-text').textContent = t(from === 'scr-pause' ? 'confirmPause' : 'confirmRestart');
  showScreen('scr-confirm');
}

// ---------------------------------------------------------------- settings tabs
let settingsTab = 'game';
function showTab(tab) {
  settingsTab = tab;
  document.querySelectorAll('#set-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  document.querySelectorAll('#scr-settings .settings').forEach((d) => d.classList.toggle('on', d.dataset.tab === tab));
  fitUI();
}

// ---------------------------------------------------------------- achievements screen
function openAch() {
  const L = getLang();
  const list = $('ach-list');
  list.innerHTML = '';
  for (const a of ACH) {
    const done = ach.has(a.id);
    const el = document.createElement('div');
    el.className = 'ach' + (done ? ' done' : '');
    let bar = '';
    if (a.goal && !done) bar = `<div class="bar"><u style="width:${Math.min(100, ach.value(a) / a.goal * 100)}%"></u></div>`;
    const prog = a.goal && !done ? ` (${Math.min(a.goal, ach.value(a))}/${a.goal})` : '';
    el.innerHTML = `<i>${a.icon}</i><b>${a[L][0]}</b><span>${a[L][1]}${prog}</span>${bar}`;
    list.appendChild(el);
  }
  $('ach-total').textContent = `${ach.count()} / ${ACH.length}`;
  showScreen('scr-ach');
}

// ---------------------------------------------------------------- controls editor
let layoutReturn = 'scr-settings';
const editor = new LayoutEditor($('scr-layout'), { t });
function openLayout() {
  layoutReturn = 'scr-settings';
  document.body.classList.add('editing');
  editor.open(settings.layout);
  showScreen('scr-layout');
  editor.render();
}
function closeLayout(save) {
  if (save) { settings.layout = sanitizeLayout(editor.L); saveSettings(); }
  document.body.classList.remove('editing');
  relayout();
  showScreen(layoutReturn);
}

// ---------------------------------------------------------------- practice point
function placePoint() {
  if (G.state !== 'playing' || G.mode === 'hardcore') return;
  const pocket = G.mode !== 'practice';            // normal mode: spends a pocket flag
  if (pocket && !((G.fx.n.flag || 0) > 0)) return;
  const g = player.ground;
  if (!player.grounded || !g || g.dynamic || g.kind === 'crumble') { toast(t('pointBad'), true); vibrate(25); return; }
  if (pocket && G.prog < level.checkpoints[G.cp].dist - 0.5) { toast(t('pointBehind'), true); vibrate(25); return; }   // (it would only take one further back)
  G.pcp = { x: player.x, y: player.y, z: player.z, facing: player.facing, prog: G.prog };
  syncFlag();
  if (pocket) { consume(G.fx, 'flag'); syncPointBtn(); updatePwHud(); toast(t('flagSet')); } else {
    ach.add('points');
    toast(t('pointSet'));
  }
  sound.checkpoint();
  vibrate([10, 30, 10]);
  saveRun();
}
function goZone(z) {
  // practice: jump straight to the first flag of a zone
  let i = z === 0 ? 0 : level.checkpoints.findIndex((c) => !c.goal && (ROUTE ? c.zone >= z : c.y >= ZLIST[z].y0 - 0.5));
  if (i < 0) i = level.checkpoints.length - 2;
  const cp = level.checkpoints[i];
  G.cp = i; G.pcp = null; G.zone = ROUTE ? cp.zone : zoneAtY(cp.y + 0.5);
  if (ROUTE) zoneHere = cp.zone;
  G.prog = cp.dist;
  world.setCheckpointState(G.cp);
  spawnAt(i);
  resume();
}

function showValues() {
  $('v-sens').textContent = '×' + (+settings.sens).toFixed(2);
  $('v-dist').textContent = (+settings.camDist).toFixed(1) + ' m';
  $('v-vib').textContent = settings.vib > 0 ? Math.round(settings.vib * 100) + '%' : t('off');
  // (how far each slider is filled)
  for (const id of ['set-sens', 'set-dist', 'set-vib']) { const e = $(id); e.style.setProperty('--p', (100 * (e.value - e.min) / (e.max - e.min)).toFixed(1) + '%'); }
}
function syncSettingsUI() {
  $('set-acc-row').classList.toggle('hidden', settingsReturn !== 'scr-title'); // (not in the middle of a run)
  $('set-sens').value = settings.sens;
  $('set-dist').value = settings.camDist;
  $('set-vib').value = settings.vib;
  showValues();
  $('set-invert').checked = settings.invertY;
  $('set-autocam').checked = settings.autoCam;
  $('set-guide').checked = settings.guide;
  $('set-sfx').checked = settings.sfx;
  $('set-music').checked = settings.music;
  $('set-ghost').checked = settings.ghost;
  $('set-powerups').checked = settings.powerups !== false;
  $('set-splits').checked = settings.splits;
  $('set-contrast').checked = settings.contrast;
  $('set-bigtext').checked = settings.bigText;
  $('set-shake').checked = settings.shake !== false;
  $('set-fps').checked = !!settings.fps;
  $('set-autoupd').checked = settings.autoUpdate !== false;
  // a friend's ghost to race (from a multiplayer room, on this map)
  const fg = friendGhosts();
  $('set-fghost-row').classList.toggle('hidden', !fg.length);
  const pick = fg.some((g) => g.name === settings.ghostPick) ? settings.ghostPick : 'me';
  $('set-fghost').innerHTML = [`<button data-v="me" class="${pick === 'me' ? 'on' : ''}">${t('ghostMine')}</button>`]
    .concat(fg.map((g) => `<button data-v="${encodeURIComponent(g.name)}" class="${pick === g.name ? 'on' : ''}">${g.name.replace(/[&<>"']/g, '')} · ${fmtTime(g.time)}</button>`)).join('');
  $('v-appver').textContent = canUpdate ? `${t('version')} ${appVersion()}` : '';
  document.querySelectorAll('#set-pspeed button').forEach((b) => b.classList.toggle('on', +b.dataset.v === +settings.practiceSpeed));
  showTab(settingsTab);
  // (auto: "Auto" lit, and the level it picked marked)
  document.querySelectorAll('#set-quality button').forEach((b) => {
    const v = b.dataset.v;
    b.classList.toggle('on', settings.autoQ ? v === 'auto' : v === settings.quality);
    b.classList.toggle('cur', !!settings.autoQ && v === settings.quality);
  });
  document.querySelectorAll('#set-lang button').forEach((b) => b.classList.toggle('on', b.dataset.v === settings.lang));
  document.querySelectorAll('#set-menusize button').forEach((b) => b.classList.toggle('on', b.dataset.v === settings.menuSize));
}

function bindUI() {
  // new versions from GitHub: only in the Android app; asked in a menu, never mid-climb
  document.querySelectorAll('.upd-only').forEach((el) => el.classList.toggle('hidden', !canUpdate));
  initUpdater({
    canAsk: () => $('boot').classList.contains('gone') && !$('scr-layout').classList.contains('on')
      && (G.state === 'menu' || G.state === 'paused' || (G.state === 'win' && !(G.cele && !G.cele.done))),
    toast: (text) => toast(text),
  });
  const click = (id, fn) => $(id).addEventListener('click', (e) => { e.preventDefault(); sound.resume(); sound.click(); fn(); });
  click('btn-continue', () => continueGame());
  click('btn-new', () => { if (loadRun()) askRestart('scr-title'); else newGame(); });
  click('btn-yes', () => { store.remove('run'); newGame(); });
  click('btn-no', () => { if (confirmReturn === 'scr-title') refreshTitle(); showScreen(confirmReturn); });
  click('btn-help', () => openHelp('scr-title'));
  click('btn-about', openAbout);
  $('btn-about').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sound.resume(); sound.click(); openAbout(); } });
  click('btn-about-back', closeAbout);
  // the heart in the footer: down to the support card
  click('btn-support', () => { const b = $('ab-body'), c = $('ab-support'); b.scrollTo({ top: c.offsetTop - b.offsetTop - 8, behavior: 'smooth' }); });
  $('ab-sup-btns').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-url]');
    if (!btn) return;
    sound.resume(); sound.click();
    openLink(btn.dataset.url);
  });
  $('ab-body').addEventListener('scroll', aboutMore, { passive: true });
  click('btn-help-back', () => closeHelp());
  click('btn-settings', () => { settingsReturn = 'scr-title'; syncSettingsUI(); showScreen('scr-settings'); });
  click('btn-psettings', () => { settingsReturn = 'scr-pause'; syncSettingsUI(); showScreen('scr-settings'); });
  click('btn-sback', () => { if (settingsReturn === 'scr-title') refreshTitle(); showScreen(settingsReturn); });
  click('btn-fs', toggleFullscreen);
  click('btn-pfs', toggleFullscreen);
  click('btn-resume', () => resume());
  click('btn-tocp', () => { spawnAtPoint(); if (G.mp) G.mp.onRespawn(); resume(); });
  click('btn-ach', () => openAch());
  click('btn-ach-back', () => { refreshTitle(); showScreen('scr-title'); });
  click('btn-layout', () => openLayout());
  click('lay-done', () => closeLayout(true));
  click('lay-reset', () => editor.reset());
  document.querySelectorAll('#set-tabs button').forEach((b) => b.addEventListener('click', () => { sound.click(); showTab(b.dataset.tab); }));
  document.querySelectorAll('#zone-seg button').forEach((b) => b.addEventListener('click', () => { sound.resume(); sound.click(); goZone(+b.dataset.z); }));
  document.querySelectorAll('#set-pspeed button').forEach((b) => b.addEventListener('click', () => {
    sound.click(); settings.practiceSpeed = +b.dataset.v; saveSettings(); syncSettingsUI();
  }));
  // practice point button: react on touch down
  const pcp = $('pcp-btn');
  pcp.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); pcp.classList.add('down'); placePoint(); }, { passive: false });
  pcp.addEventListener('touchend', (e) => { e.preventDefault(); pcp.classList.remove('down'); }, { passive: false });
  pcp.addEventListener('mousedown', (e) => { e.preventDefault(); placePoint(); });
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyC' && G.state === 'playing') placePoint(); });
  click('btn-restart', () => askRestart('scr-pause'));
  click('btn-menu', () => { if (G.mp) G.mp.quitRun(); else toMenu(); });
  click('btn-mp', () => { if (account.ban) toast(t('banMp'), true); else mp.openLobby(); });
  const boardMode = () => (isRecMode(G.mode) ? G.mode : settings.mode === 'hardcore' ? 'hardcore' : 'normal');
  click('btn-top', () => board.open({ map: MAP, mode: boardMode(), from: 'scr-title' }));
  click('win-rank', () => board.open({ map: MAP, mode: boardMode(), from: 'scr-win' }));
  click('btn-again', () => { store.remove('run'); newGame(); });
  click('btn-wmenu', () => toMenu());
  click('btn-load', () => openSlots('load'));
  click('btn-save', () => openSlots('save'));
  click('btn-slots-back', () => closeSlots());
  click('btn-hero', () => openHeroes());
  click('hero-prev', () => showHero(G.heroIdx - 1));
  click('hero-next', () => showHero(G.heroIdx + 1));
  click('hero-pick', () => { settings.hero = HEROES[G.heroIdx].id; saveSettings(); closeHeroes(); });
  click('hero-back', () => { heroBack(); closeHeroes(); });
  click('hero-looks', () => openLooks(!looksOpen));
  click('lk-done', () => openLooks(false));
  document.querySelectorAll('#lk-tabs button').forEach((b) => b.addEventListener('click', () => { sound.click(); looksKind = b.dataset.k; renderLooks(); }));
  $('lk-grid').addEventListener('click', (e) => { const b = e.target.closest('.lk'); if (b) pickLook(b.dataset.id); });
  // a map card picks the map; its neon / real switch picks the map in that look.
  // The choice is saved at once (and kept after the app is closed), then the
  // game loads the new world.
  const pickMap = (map, look) => {
    sound.resume(); sound.click();
    const world = look || settings.world;
    const same = map === MAP && (map === 'river' || map === 'sky' || map === 'house' || map === 'volcano' || map === 'jungle' || map === 'town' || map === 'peak' || map === 'market' || map === 'book' || map === 'fair' || map === 'station' || map === 'gym' || (world === 'neon' ? 'neon' : 'real') === WORLD);
    if (same) return;
    settings.map = map; settings.world = world; settings.cityV = 1;
    saveSettings(); reloadGame();
  };
  $('world-seg').addEventListener('scroll', mapEdges, { passive: true });
  document.querySelectorAll('#world-seg .mcard').forEach((c) => {
    c.querySelector('.mc-pick').addEventListener('click', () => pickMap(c.dataset.v));
    c.querySelectorAll('.mc-style button').forEach((b) => b.addEventListener('click', () => pickMap(c.dataset.v, b.dataset.v)));
  });
  $('btn-pause').addEventListener('click', (e) => { e.preventDefault(); pause(); });
  $('btn-pause').addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true });

  document.querySelectorAll('#mode-seg button').forEach((b) => b.addEventListener('click', () => {
    sound.resume(); sound.click();
    settings.mode = b.dataset.mode; saveSettings(); refreshTitle();
  }));
  document.querySelectorAll('#set-quality button').forEach((b) => b.addEventListener('click', () => {
    sound.click();
    const v = b.dataset.v;
    if (v === 'auto') {
      // auto again: a fresh guess for this device and a fresh check at the start
      if (settings.autoQ) return;
      settings.autoQ = true; settings.aq = {}; saveSettings(); reloadGame(); return;
    }
    if (settings.quality === v && !settings.autoQ) return;
    const was = settings.quality;
    settings.autoQ = false; settings.quality = v; saveSettings();
    if (was === v) { syncSettingsUI(); return; }
    // ("min" is set when the game starts: edge smoothing cannot be changed later)
    if (WORLD === 'real' || MINQ || v === 'min') { reloadGame(); return; }
    setupComposer(); resize(); syncSettingsUI();
  }));
  document.querySelectorAll('#set-menusize button').forEach((b) => b.addEventListener('click', () => {
    sound.click();
    settings.menuSize = b.dataset.v; saveSettings();
    document.body.classList.toggle('menu-big', settings.menuSize === 'big');
    syncSettingsUI(); fitUI(); mapEdges();
  }));
  document.querySelectorAll('#set-lang button').forEach((b) => b.addEventListener('click', () => {
    sound.click();
    settings.lang = b.dataset.v; saveSettings(); setLang(settings.lang); applyI18n(); syncSettingsUI(); refreshTitle(); fitUI();
    if (world.refreshSigns) world.refreshSigns(LONG ? settings.lang : undefined);
  }));
  $('set-sens').addEventListener('input', (e) => { settings.sens = +e.target.value; saveSettings(); showValues(); });
  $('set-dist').addEventListener('input', (e) => { settings.camDist = +e.target.value; saveSettings(); showValues(); });
  const tog = (id, key, after) => $(id).addEventListener('change', (e) => { settings[key] = e.target.checked; saveSettings(); if (after) after(); });
  tog('set-invert', 'invertY');
  tog('set-autocam', 'autoCam');
  tog('set-guide', 'guide');
  tog('set-sfx', 'sfx', () => sound.setSfx(settings.sfx));
  tog('set-music', 'music', () => sound.setMusic(settings.music));
  tog('set-ghost', 'ghost');
  tog('set-powerups', 'powerups', onPowerupsToggle);
  tog('set-splits', 'splits');
  tog('set-contrast', 'contrast', applyContrast);
  tog('set-bigtext', 'bigText', () => { document.body.classList.toggle('big-text', settings.bigText); fitUI(); });
  tog('set-shake', 'shake', () => { if (!settings.shake) shakeK = 0; });
  tog('set-fps', 'fps', showFps);
  tog('set-autoupd', 'autoUpdate');
  $('btn-upd-check').addEventListener('click', () => checkForUpdate(true));
  $('set-fghost').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sound.click();
    settings.ghostPick = decodeURIComponent(b.dataset.v); saveSettings(); syncSettingsUI();
    if (G.hasRun) useGhost();
  });
  $('set-vib').addEventListener('input', (e) => { settings.vib = +e.target.value; saveSettings(); showValues(); });
  $('set-vib').addEventListener('change', () => vibrate(40)); // feel the new strength

  input.onPause = () => {
    if (G.state === 'playing') pause();
    else if (G.state === 'paused') {
      if ($('scr-layout').classList.contains('on')) closeLayout(true);
      else if (onPauseSubScreen()) showScreen('scr-pause'); else resume();
    } else if ($('scr-about').classList.contains('on')) closeAbout();   // Esc on a computer
    else if (accUI) accUI.back();
  };
  input.onAnyInput = () => sound.resume();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { pause(); saveRun(); persistRecording(); statFlush(); if (ach.dirty) ach.save(); sound.suspend(); account.sync({ keepalive: true }); presence(true); }
    else if (sound.ctx) sound.resume();   // the menu's music comes back too
  });
  window.addEventListener('pagehide', () => { saveRun(); persistRecording(); statFlush(); if (ach.dirty) ach.save(); if (recDirty) saveRecords(); });
  // the mouse leaving pointer lock pauses (desktop)
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && G.state === 'playing' && !isTouch && input.mouseLocked) pause();
    input.mouseLocked = !!document.pointerLockElement;
  });
  // stop long-press menus and pinch zoom
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}

// ---------------------------------------------------------------- save slots
let slotMode = 'load';
const fmtDate = (ms) => {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
function openSlots(mode) {
  slotMode = mode;
  $('slots-title').textContent = t(mode === 'save' ? 'saveTitle' : 'loadTitle');
  const box = $('slots');
  box.innerHTML = '';
  for (let i = 1; i <= SLOTS; i++) {
    const r = loadSlot(i);
    const ok = r && r.v === LEVEL_VERSION;
    const el = document.createElement('div');
    el.className = 'slot' + (r ? '' : ' empty') + (mode === 'load' && !ok ? ' disabled' : '');
    const hero = r && HEROES[heroIndex(r.hero)] ? HEROES[heroIndex(r.hero)].name[getLang()] : '';
    const info = r
      ? `${Math.floor(savedProg(r))} m · ${t(zoneKey(ROUTE ? r.zone || 0 : zoneAtY(Math.max(0, r.y))))} · ${t(r.mode)} · ${fmtTime(r.time)}<br>${hero} · ${fmtDate(r.date || 0)}${ok ? '' : ' · ' + t('oldSave')}`
      : t('empty');
    el.innerHTML = `<div><b>${t('slot')} ${i}</b><span>${info}</span></div>`;
    if (r && mode === 'load') {
      const del = document.createElement('button');
      del.className = 'del'; del.textContent = '✕'; del.setAttribute('aria-label', 'Delete');
      del.addEventListener('click', (e) => { e.stopPropagation(); sound.click(); store.remove('slot' + i); openSlots(slotMode); });
      el.appendChild(del);
      el.classList.remove('disabled');
      if (!ok) el.querySelector('div').style.opacity = '0.4';
    }
    el.addEventListener('click', () => {
      sound.resume(); sound.click();
      if (mode === 'save') {
        store.save('slot' + i, snapshot());
        toast(`${t('saved')} ${i}`);
        openSlots('save');
      } else if (ok) {
        continueGame(r);
      }
    });
    box.appendChild(el);
  }
  showScreen('scr-slots');
}
function closeSlots() {
  if (G.state === 'paused') showScreen('scr-pause');
  else { refreshTitle(); showScreen('scr-title'); }
}

// How high the top of the hero's hat is above their feet (0: no hat), for the
// hero screen's camera: measured once for each hat put on (a new object each time).
const _hatBox = new THREE.Box3();
function hatTop(ry) {
  const h = view.hatObj;
  if (!h) return 0;
  if (h.userData.top == null) {
    h.updateWorldMatrix(true, true);
    _hatBox.setFromObject(h);
    h.userData.top = Number.isFinite(_hatBox.max.y) ? _hatBox.max.y - ry : 0;
  }
  return h.userData.top;
}
// ---------------------------------------------------------------- hero select
function shadowHero() {
  if (realShadows) view.holder.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}
// a row of faces under the hero's name (pictures of the heroes themselves)
function heroFaces() {
  const box = $('hero-faces'), L = getLang();
  if (!box.children.length) {
    box.innerHTML = HEROES.map((h, k) => {
      const path = `img/heroes/${h.id}.webp`;
      return `<button class="hface" data-i="${k}"><img src="${(window.__ASSETS && window.__ASSETS[path]) || path}" alt="" width="96" height="96" draggable="false"></button>`;
    }).join('');
    box.addEventListener('click', (e) => { const b = e.target.closest('.hface'); if (!b) return; sound.resume(); sound.click(); showHero(+b.dataset.i); });
  }
  [...box.children].forEach((b, k) => {
    b.classList.toggle('on', k === G.heroIdx);
    b.classList.toggle('mine', HEROES[k].id === settings.hero);
    b.setAttribute('aria-label', HEROES[k].name[L]);
  });
}
function showHero(i) {
  G.heroIdx = (i + HEROES.length) % HEROES.length;
  const h = HEROES[G.heroIdx];
  dressHero(h.id); // (each hero in their own looks)
  const L = getLang();
  heroFaces();
  $('hero-title').textContent = h.name[L];
  $('hero-desc').textContent = h.desc[L];
  const sk = $('hero-skill');
  sk.classList.toggle('hidden', !h.skill);
  if (h.skill) { sk.querySelector('img').src = iconURL(h.skill === 'edge' ? 'grab' : h.skill); sk.querySelector('span').textContent = t('skill_' + h.skill); }
  $('hero-pick').classList.toggle('chosen', h.id === settings.hero);
}
const heroSpin = { yaw: 0, vel: 0, idle: 0, drag: null, lx: 0, ly: 0, lt: 0, x0: 0, y0: 0, t0: 0 };
const heroZoom = new HeroZoom(() => { if (!settings.zoomKnown) { settings.zoomKnown = true; saveSettings(); } });
let zoomShown = '';
// the small button in the corner by the hero: how close, and back to the whole hero
function zoomChip(R) {
  const hz = heroZoom, on = hz.Z > 1.05, s = on ? `${Math.round(R.cx - R.w / 2)},${Math.round(R.cy - R.h / 2)},${hz.Z.toFixed(1)}` : '';
  if (s === zoomShown) return;
  zoomShown = s;
  const el = $('hero-zoom');
  el.classList.toggle('on', on);
  if (!on) return;
  el.style.left = Math.round(R.cx - R.w / 2) + 'px'; el.style.top = Math.round(R.cy - R.h / 2) + 'px';
  el.querySelector('b').textContent = `${hz.Z.toFixed(1)}×`;
}
function bindHeroDrag() {
  const el = $('scr-heroes'), hs = heroSpin, hz = heroZoom, pts = new Map();   // (the fingers on the hero's part of the screen)
  let tapT = 0, tapX = 0, tapY = 0;
  const take = (id, p) => { hs.drag = id; hs.lx = p.x; hs.ly = p.y; hs.lt = performance.now(); hs.vel = 0; };
  const two = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  el.addEventListener('pointerdown', (e) => {
    if (e.isPrimary) { pts.clear(); hz.pinch = null; hs.drag = null; }   // (a finger whose lifting was never told)
    if (e.target.closest('button, .looks, .hero-prof, .hero-side') || pts.size > 1) return;
    const p = { x: e.clientX, y: e.clientY };
    pts.set(e.pointerId, p);
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    $('hero-hint').classList.add('gone');
    if (pts.size === 2) { hs.drag = null; hs.vel = 0; hz.pinch = two(); return; }
    take(e.pointerId, p); hs.x0 = p.x; hs.y0 = p.y; hs.t0 = hs.lt;
  });
  el.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (hz.pinch && pts.size === 2) {
      const a = hz.pinch, b = hz.pinch = two();
      hz.at(a.x, a.y, b.x, b.y, b.d / a.d);
      return;
    }
    if (e.pointerId !== hs.drag) return;
    const now = performance.now(), dx = p.x - hs.lx;
    const turn = dx * (6.5 / Math.max(320, innerWidth)) / Math.sqrt(hz.Z); // a full screen width is about one turn
    hs.yaw += turn;
    if (hz.Z > 1.05) hz.at(p.x, hs.ly, p.x, p.y, 1);
    const dtm = Math.max(8, now - hs.lt) / 1000;
    hs.vel = hs.vel * 0.5 + (turn / dtm) * 0.5;
    hs.lx = p.x; hs.ly = p.y; hs.lt = now;
  });
  const up = (e) => {
    if (!pts.delete(e.pointerId)) return;
    if (hz.pinch) {   // (one finger left: it goes on turning the hero)
      hz.pinch = null;
      if (hz.Z < 1.08) hz.reset();
      const [id] = pts.keys();
      if (id !== undefined) { take(id, pts.get(id)); hs.t0 = 0; }
      return;
    }
    if (e.pointerId !== hs.drag) return;
    hs.drag = null; hs.idle = 0;
    const now = performance.now();
    if (now - hs.lt > 90) hs.vel = 0; // held still before letting go
    hs.vel = Math.max(-9, Math.min(9, hs.vel));
    // two quick taps: close at that place, or the whole hero again
    if (e.type !== 'pointerup' || now - hs.t0 > 260 || Math.hypot(e.clientX - hs.x0, e.clientY - hs.y0) > 12) { tapT = 0; return; }
    if (now - tapT < 340 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 40) {
      tapT = 0;
      if (hz.Z > 1.05) hz.reset(); else hz.at(e.clientX, e.clientY, hz.cx, hz.cy, 2.4);
    } else { tapT = now; tapX = e.clientX; tapY = e.clientY; }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => {
    if (e.target.closest('.looks, .hero-side')) return;
    hz.at(e.clientX, e.clientY, e.clientX, e.clientY, Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0018));
    if (hz.Z < 1.02) hz.reset();
    $('hero-hint').classList.add('gone');
  }, { passive: true });
  $('hero-zoom').addEventListener('click', () => { sound.click(); hz.reset(); });
}
// the free part of the screen on the hero screen (CSS pixels): beside the
// column on the left (landscape), between the level and the name (upright),
// or beside the looks panel
let heroFrameT = 0, heroFrameLast = null, hintT = 0;
function heroFrame() {
  const W = window.innerWidth, H = window.innerHeight, m = 10;
  let l = 0, r = W, t = 0, b = H;
  // (the looks button is right under the hero; the hint over it only until the first drag)
  const hint = $('hero-hint'), under = (W < H || hint.classList.contains('gone') ? $('hero-looks') : hint).getBoundingClientRect().top;
  if (looksOpen) r = $('looks').getBoundingClientRect().left;
  else if (W >= H) { l = $('hero-side').getBoundingClientRect().right; b = under; }
  else { t = $('hero-prof').getBoundingClientRect().bottom; b = under; }
  if (r - l < W * 0.3) { l = 0; r = W; }   // (no room: the whole screen)
  if (b - t < H * 0.24) { t = 0; b = H; }
  return { cx: (l + r) / 2, cy: (t + b) / 2, w: Math.max(50, r - l - 2 * m), h: Math.max(50, b - t - 2 * m) };
}
/** (measured again a few times a second, not every frame) */
function heroFrameNow() {
  const now = performance.now();
  if (!heroFrameLast || now - heroFrameT > 250) { heroFrameLast = heroFrame(); heroFrameT = now; }
  return heroFrameLast;
}
/** a hero shown in their own looks (the clothes set first: the hero is built once) */
function dressHero(id) {
  profile.hero = id;
  view.outfit = OUTFITS[profile.look.outfit] ? profile.look.outfit : 'own';
  view.setHero(id);
  applyLook();
}
/** the hero screen left without choosing: the chosen hero again, in their looks */
function heroBack() { dressHero(settings.hero); }
/** how to turn the hero and see it close, for a few seconds (then its room is the hero's) */
function heroHint() {
  $('hero-hint').querySelector('span').textContent = t(isTouch ? 'heroDrag' : 'heroDragDesk');
  $('hero-hint').classList.remove('gone');
  clearTimeout(hintT); hintT = setTimeout(() => $('hero-hint').classList.add('gone'), 6000);
}
function openHeroes() {
  G.heroView = true;
  G.heroYaw = player.facing;
  view.turntable = true;
  Object.assign(heroSpin, { yaw: player.facing, vel: 0, idle: 0, drag: null });
  view.turnYaw = heroSpin.yaw;
  heroZoom.reset(true);
  $('hero-zoom').setAttribute('aria-label', t('heroWhole'));
  heroHint();
  showHero(heroIndex(settings.hero));
  openLooks(false);
  heroProfile();
  showScreen('scr-heroes');
  G.heroR = null; heroFrameT = 0;
}
function closeHeroes() {
  openLooks(false);
  G.heroView = false;
  view.turntable = false;
  refreshTitle();
  showScreen('scr-title');
}

// the graphics changed on their own at the start: say so once, after the loading screen
function aqNote() {
  const aq = settings.aq;
  if (!aq || !aq.msg) return;
  const q = t(settings.quality === 'min' ? 'qMin' : settings.quality);
  toast(t(aq.msg === 'down' ? 'aqDown' : 'aqUp').replace('{q}', q), false, 3800);
  aq.msg = ''; saveSettings();
}

function reloadGame() {
  saveRun();
  $('boot').classList.remove('gone', 'ready');
  $('boot-msg').classList.add('dots');
  setTimeout(() => location.reload(), 60);
}

// Full screen in a browser (the app is full screen by itself): on a phone at
// every start; on a computer when the player asked for it (the button on the
// title screen and in the pause menu, or the F key), and then at every start too.
function enterFullscreen() {
  const el = document.documentElement;
  const req = el.requestFullscreen ? el.requestFullscreen.bind(el) : el.webkitRequestFullscreen ? el.webkitRequestFullscreen.bind(el) : null;
  if (!req || fsEl()) return;
  try {
    const p = req({ navigationUI: 'hide' });
    const lock = () => { if (isTouch && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); };
    if (p && p.then) p.then(lock).catch(() => {}); else lock();
  } catch (e) { /* not allowed here */ }
}
function goFullscreen() {
  if (isApp || !canFS) return;
  if (!isTouch && !settings.fullscreen) return;
  enterFullscreen();
}
function toggleFullscreen() {
  if (!canFS) return;
  if (fsEl()) {
    settings.fullscreen = false;
    const ex = document.exitFullscreen || document.webkitExitFullscreen;
    if (ex) { try { const p = ex.call(document); if (p && p.then) p.then(syncFS, () => {}); } catch (e) { /* */ } }
  } else {
    settings.fullscreen = true;
    enterFullscreen();
  }
  fsOwn = true;
  // (a browser may be slow to tell, or not tell at all: look again in a moment)
  setTimeout(syncFS, 350);
  setTimeout(() => { fsOwn = false; syncFS(); }, 1500);
  saveSettings();
}
let fsOwn = false;
function syncFS() {
  const on = !!fsEl();
  for (const id of ['btn-fs', 'btn-pfs']) {
    const b = $(id);
    if (!b) continue;
    b.classList.toggle('hidden', !canFS);
    b.querySelector('use').setAttribute('href', on ? '#i-shrink' : '#i-expand');
    b.querySelector('.fs-label').textContent = t(on ? 'fsOff' : 'fsOn');
    b.title = t(on ? 'fsOff' : 'fsT');
    b.setAttribute('aria-label', t(on ? 'fsOff' : 'fsOn'));
    b.setAttribute('aria-pressed', String(on));
  }
}
// out of full screen by the browser's own Esc (the game never hears that key): a pause
const onFSChange = () => {
  syncFS();
  if (!fsEl() && !fsOwn && G.state === 'playing') pause();
  fsOwn = false;
};
document.addEventListener('fullscreenchange', onFSChange);
document.addEventListener('webkitfullscreenchange', onFSChange);
window.addEventListener('keydown', (e) => {
  if (e.code !== 'KeyF' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const tg = e.target;
  if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
  toggleFullscreen();
});

// ---------------------------------------------------------------- presence
// Who plays now and where (seen only by the administrators): a word to the
// server each minute while the game is in view, soon after the player starts
// or leaves a climb, and 'off' when it is hidden.
let presKey = '', presAt = 0, presSoon = 0;
function presInfo() {
  const st = G.state === 'playing' || G.state === 'paused' ? (G.mp ? 'mp' : 'play') : 'menu';
  return { map: MAP, mode: G.mode, st, room: G.mp && mp.code ? mp.code : '', hero: settings.hero, app: !!(window.AndroidUpdater || window.AndroidLinks) };
}
function presence(off) {
  if (!account.linked || account.ban) return;
  if (off) { presKey = ''; account.ping({ st: 'off' }, { keepalive: true }); return; }
  const i = presInfo();
  presKey = i.st + i.mode + i.room;
  presAt = performance.now();
  account.ping(i);
}
function presenceTick() {
  if (document.hidden || !booted) return;
  const i = presInfo(), k = i.st + i.mode + i.room, now = performance.now();
  // (a change: told 3 s later, so a quick back-and-forth is one word)
  if (k !== presKey) { if (!presSoon) presSoon = now + 3000; else if (now >= presSoon) { presSoon = 0; presence(); } return; }
  presSoon = 0;
  if (now - presAt > 60000) presence();
}

const onPauseSubScreen = () => ['scr-settings', 'scr-slots', 'scr-confirm'].some((id) => $(id).classList.contains('on'));
// Android hardware back button (called from the native wrapper).
window.__androidBack = () => {
  if (updaterOpen()) { updaterBack(); return 'handled'; }
  if (dayUI && dayUI.back()) return 'handled';
  if (accUI && accUI.back()) return 'handled';
  if (lvInfo && lvInfo.back()) return 'handled';
  if (adminUI && adminUI.back()) return 'handled';
  if (board && board.back()) return 'handled';
  if ($('scr-layout').classList.contains('on')) { closeLayout(true); return 'handled'; }
  if (G.state === 'playing') { pause(); return 'handled'; }
  if (G.state === 'paused') {
    if (onPauseSubScreen()) showScreen('scr-pause'); else resume();
    return 'handled';
  }
  if (G.state === 'win' && G.mp && G.cele && !G.cele.done) { endCele(true); return 'handled'; }
  if (mp.back()) return 'handled';
  if ($('scr-heroes').classList.contains('on') && looksOpen) { openLooks(false); return 'handled'; }
  if ($('scr-heroes').classList.contains('on')) { heroBack(); closeHeroes(); return 'handled'; }
  if ($('scr-slots').classList.contains('on')) { closeSlots(); return 'handled'; }
  if ($('scr-ach').classList.contains('on')) { refreshTitle(); showScreen('scr-title'); return 'handled'; }
  if ($('scr-help').classList.contains('on')) { closeHelp(); return 'handled'; }
  if ($('scr-about').classList.contains('on')) { closeAbout(); return 'handled'; }
  if ($('scr-settings').classList.contains('on') || $('scr-confirm').classList.contains('on')) {
    refreshTitle(); showScreen('scr-title'); return 'handled';
  }
  if (G.state === 'win') { toMenu(); return 'handled'; }
  return 'exit';
};
// ---------------------------------------------------------------- multiplayer
const mp = new MP({
  MAP, WORLD, level, cols, scene, player, G, settings, saveSettings, store, sound, ach, recorder, pkSpots, realShadows,
  SUMMIT, levelVersion: LEVEL_VERSION, t, getLang, toast, vibrate, fmtTime, showScreen, fitUI, progNow, updatePwHud,
  worldTime: () => world.time,
  zoneBanner: () => zoneBanner(0),
  makePickups: (spots) => new PickupView(scene, spots),
  loadGhost: () => loadGhost('normal') || loadGhost('hardcore'),
  startRun: startMpRun, leaveRun: leaveMpRun, finishRun: mpFinish, setCheckpoint: mpCheckpoint, picked: mpPicked, hitToast: mpHitToast,
  toFlag: mpToFlag,
  // (the mouse out of pointer lock without a pause: to pick from a panel)
  freeMouse: () => { if (document.pointerLockElement) { input.mouseLocked = false; document.exitPointerLock(); } },
  heroView: view, watch: mpWatch, teamFall: mpTeamFall,
  // points and looks (score.js, cosmetics.js)
  score, profile, sparkles, fmtPts,
  nick: () => account.nick,
  finishScore: () => { if (scoreOn()) score.finish(G.falls, false); },
  respawnNow: (water) => respawn(water, { force: true, noCount: true }),
  place: (x, y, z, f) => { placePlayer(player, x, y, z, f); },
  toTitle: () => { refreshTitle(); showScreen('scr-title'); },
  // the room plays another map: load it (back in the room after the reload)
  loadMap: (map, look) => {
    settings.map = map;
    if (map === 'tower' || map === 'city') { settings.world = look === 'neon' ? 'neon' : 'real'; settings.cityV = 1; }
    saveSettings(); reloadGame();
  },
});

window.__appPause = () => { pause(); saveRun(); persistRecording(); statFlush(); if (ach.dirty) ach.save(); if (recDirty) saveRecords(); sound.suspend(); account.sync({ keepalive: true }); presence(true); };
window.__appResume = () => { if (sound.ctx && !document.hidden) sound.resume(); };

// Test hook, only with ?debug in the URL (used by the automated browser tests).
if (/[?&]debug\b/.test(location.search)) {
  window.__ns = { heroSpin, heroZoom, studio, mp, applyLookDbg: () => applyLook(), glidePrev: () => { lookPrev = 3; }, groundAt: (x, y, z) => groundBelow(cols, x, y, z), voidAt: (x, z) => (CITY ? voidLevel(x, z) : -Infinity), step: (n) => { for (let i = 0; i < n && G.state === 'playing'; i++) { copyPrev(); physicsStep(PHYS.DT); } }, G, player, level, course, MAP, spawnAt, records, settings, placePlayer, renderer, world, rig, camera, view, sound, ghost, recorder, ach, input, scene, pkSpots, pickups, fxView, newGame, continueGame, placePoint, snapshot, score, profile, sparkles, wearHat, daily, pet, taskDone, get dayUI() { return dayUI; }, get composer() { return composer; } };
}

// ---------------------------------------------------------------- boot
function boot() {
  applyI18n();
  sound.setSfx(settings.sfx);
  sound.musicOn = settings.music;
  sound.setPiece('menu');
  sound.nextPiece = PIECE;
  resize();
  buildProgressTicks();
  bindUI();
  bindHeroDrag();
  relayout();
  applyContrast();
  showFps();
  booted = true;
  lvInfo = bindLevelInfo({ profile, t, getLang, fmtPts, showScreen, sound });
  const toTitle = () => { refreshTitle(); showScreen('scr-title'); };
  board = bindBoard({ account, t, getLang, showScreen, sound, fitUI, map: MAP, toTitle, xp: () => profile.xp });
  adminUI = bindAdmin({ account, t, getLang, showScreen, sound, fitUI, back: () => { showScreen('scr-acc'); accUI.fill(); } });
  accUI = bindAccountUI({
    account, t, getLang, showScreen, toast, sound, fitUI,
    toTitle: () => {
      if (G.heroView) { heroBack(); closeHeroes(); return; }
      refreshTitle(); showScreen('scr-title');
    },
    isTitle: () => $('scr-title').classList.contains('on'),
    // (the name already used in multiplayer, when it may be a nickname)
    suggest: () => { const n = (settings.mpName || '').trim(); return n && !nickProblem(n) ? n : ''; },
    openAdmin: () => adminUI.open(),
  });
  dayUI = bindDaily({
    daily, profile, t, getLang, fmtPts, showScreen, sound, vibrate, toast, noteHost, toTitle, bagOn, useHelper,
    map: MAP, hero: () => settings.hero, look: () => profile.look,
    unlock: (id) => ach.unlock(id),
    isTitle: () => $('scr-title').classList.contains('on') && G.state === 'menu' && !G.mp,
    wear: (kind, id) => { profile.wear(kind, id); applyLook(); mp.sendLook(); },
    playOn: (map) => { if (map === MAP) { $('btn-continue').classList.contains('hidden') ? $('btn-new').click() : $('btn-continue').click(); } else $('world-seg').querySelector(`.mc-pick[data-v="${map}"]`).click(); },
  });
  dayUI.changed();
  setInterval(presenceTick, 1000);
  refreshTitle();
  // no nickname yet: chosen first (the progress so far goes with it); else a sync
  if (account.needsNick) accUI.openNick();
  else setTimeout(() => { if (daily.waits || daily.owed()) daily.claim(); else account.sync(); }, 1500);
  // the Mountain of Days: a new day (also when the game stayed open over
  // midnight), a step that waits for the network, and the mountain shown once a day
  daily.visit();
  let dayAt = performance.now(), dayWas = daily.today(), dayNick = account.nick;
  setInterval(() => {
    if (document.hidden) return;
    const now = performance.now(), d = daily.today();
    if (d !== dayWas || account.nick !== dayNick || (daily.waits && now - dayAt > (daily.state === 'offline' ? 60000 : 20000))) { dayWas = d; dayNick = account.nick; dayAt = now; daily.visit(); }
    // (the server's word first, when it comes quickly)
    if (bootGone && G.state === 'menu' && !dayUI.telling) { dayUI.awards(); if (lvQueue.length && !lvBusy && !daily.news) nextLevelToast(); }
    if (bootGone && daily.news && (!daily.busy || now - dayAt > 4000)) dayUI.auto();
  }, 700);
  showPickedMap(false);
  // back into a multiplayer room after the page was reloaded for its map
  mp.resume();
  // show the robot at its saved spot (or the start) behind the menu
  const r = loadRun();
  if (r) { placePlayer(player, r.x, r.y, r.z, r.facing); stepDyn(r.T || 0); }
  else { spawnAt(0); stepDyn(0); }
  copyPrev();
  // The shaders are built before the first frame, in the background where the
  // browser can (KHR_parallel_shader_compile): drawing first would build them
  // all at once on the page's own thread, and on some computers (Windows) that
  // freezes the browser for a long time. At most 12 s: then it draws anyway.
  let looping = false;
  const startLoop = () => { if (looping) return; looping = true; requestAnimationFrame((n) => { last = n; frame(n); }); };
  const warm = new Promise((done) => {
    try { renderer.compileAsync(scene, camera).then(done, done); } catch { done(); }
    setTimeout(done, 12000);
  }).then(startLoop);
  // The loading screen goes only when the menu is really ready:
  // - its font is in (the text does not jump as the font swaps in);
  // - every material of the world has its shader built, so nothing stutters
  //   later when a new part of the world comes into view;
  // - the world has then been drawn a few times.
  // It stays 0.5 s more, and on fast devices at least 2 s in all, so the logo
  // and the maker's name can be read. (At most about 4.5 s after this point.)
  const fontsIn = document.fonts && document.fonts.load
    ? Promise.all(['Кулата', 'Tower'].map((txt) => document.fonts.load('800 16px "Exo 2"', txt))).catch(() => {})
    : Promise.resolve();
  const drawn = warm.then(() => new Promise((done) => { let n = 0; const tick = () => (++n >= 4 ? done() : requestAnimationFrame(tick)); requestAnimationFrame(tick); }));
  const cap = warm.then(() => new Promise((done) => setTimeout(done, 4000)));
  Promise.race([Promise.all([fontsIn, drawn]), cap]).then(() => {
    const shownAt = window.__bootShownAt || 0;
    const hold = Math.max(500, shownAt + 2000 - performance.now());
    // (barely see-through while it waits: the browser then draws the menu and
    // the world under it already, and the fade does not start with a stall)
    $('boot').classList.add('ready');
    setTimeout(() => { fitUI(); $('boot').classList.add('gone'); bootGone = true; aqNote(); }, hold);
    // the Android app: a new version on GitHub? (asked in a menu, never mid-climb)
    if (canUpdate && settings.autoUpdate !== false) setTimeout(() => checkForUpdate(false), hold + 2500);
  });
  // a font that comes in later still gets the menu fitted to the screen again
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => fitUI());
}

try {
  boot();
} catch (err) {
  console.error(err);
  if (window.__bootFail) window.__bootFail(err.message, /webgl/i.test(err.message) ? window.__bootNoGL : null);
  else $('boot').textContent = 'WebGL error: ' + err.message;
}
