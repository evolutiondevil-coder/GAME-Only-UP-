// What the menu tells of a map before it is loaded: how long its way is (m),
// the version its saved climbs belong to, where its things are kept, the
// ending its own texts have, its short name, and whether it also has a neon
// look. (The lengths are checked against the real levels by test/maps.mjs.)
import { LEVEL_VERSION as TOWER } from './config.js';
import { SKY } from './sky/skyConfig.js';
import { HOUSE } from './house/houseConfig.js';
import { GYM } from './gym/gymConfig.js';
import { VOLCANO } from './volcano/volcanoConfig.js';
import { JUNGLE } from './jungle/jungleConfig.js';
import { TOWN } from './town/townConfig.js';
import { PEAK } from './peak/peakConfig.js';
import { MARKET } from './market/marketConfig.js';
import { BOOK } from './book/bookConfig.js';
import { FAIR } from './fair/fairConfig.js';
import { STATION } from './station/stationConfig.js';
import { CITY } from './city/cityConfig.js';

const map = (len, v, end, name, o) => ({ len, v, end, name, two: false, way: true, ...o });
// (river 4, city 2: half as long again; river 5: the tree, the falls and the pillar re-laid; river 6, city 3,
// jungle 2: about 6 km each; river 7, city 4 and every other map one up: wider gaps between the steps)
export const MAPS = {
  tower: map(7670, TOWER, '', 'mapTower', { two: true, way: false }),
  city: map(8884, CITY.VERSION, 'C', 'mapCity', { two: true }),
  river: map(5972, 7, 'R', 'mapRiver'),
  sky: map(6128, SKY.VERSION, 'S', 'mapSky', { way: false }),
  house: map(7083, HOUSE.VERSION, 'H', 'mapHouseS', { way: false }),
  volcano: map(6147, VOLCANO.VERSION, 'V', 'mapVolcano', { way: false }),
  jungle: map(6088, JUNGLE.VERSION, 'J', 'mapJungle'),
  town: map(10580, TOWN.VERSION, 'T', 'mapTown'),
  station: map(7991, STATION.VERSION, 'O', 'mapStationS'),
  fair: map(8065, FAIR.VERSION, 'L', 'mapFairS'),
  book: map(8021, BOOK.VERSION, 'B', 'mapBook'),
  market: map(7976, MARKET.VERSION, 'M', 'mapMarketS'),
  peak: map(11457, PEAK.VERSION, 'P', 'mapPeak'),
  gym: map(7080, GYM.VERSION, 'G', 'mapGymS', { way: false }),
};
/** the key a map's thing is kept under (records, run, slot1, ...) */
export const keyOf = (m, k) => (m === 'tower' ? k : m + '.' + k);
