// THE TITAN'S GYM: how each platform looks. partsOf(c) gives the pieces of one
// platform in its own frame (centre of the collider at 0, top at +hy) as
// { geo, mat } with a material key of GymMats ("kind:#colour" keys share one
// vertex-coloured material per kind: see Batcher).
// Most of them are modelled (art/sculta/gym, packed into gymModels.js), each
// at unit size and stretched here to its collider.
import * as THREE from 'three';
import { box, cylinder } from '../real/geometry.js';
import { modelParts } from '../real/models.js';
import { GYM_MODELS } from './gymModels.js';

const P = (geo, mat) => ({ geo, mat });
export const pick = (arr, id, salt = 0) => arr[((id + salt * 7919) * 2654435761 >>> 0) % arr.length];
const at = (g, x, y, z) => g.translate(x, y, z);
const ring = (r0, r1, y, seg = 40) => new THREE.RingGeometry(r0, r1, seg).rotateX(-Math.PI / 2).translate(0, y, 0);

export const PLATE = ['#c8302a', '#1f5fae', '#e8b41a', '#2e8b3e'];
const SHAKER = ['#e84a8a', '#2ac8d8', '#f2f2ee', '#8a3ae8'];
const TOWEL = ['#f2f2ee', '#2a6ad8', '#e8b41a', '#c8302a'];
const TATAMI = ['#2a4a9a', '#b8302a'];
const MEDAL = ['#e0b04a', '#c9ccd2', '#c8743e'];
const KICK = ['#ff7a1a', '#2ac8d8', '#f2c414', '#e84a8a'];
const WRAPS = ['#c8302a', '#26272c', '#2a6ad8', '#f2f2ee'];
const FLOAT = ['#ff5a3a', '#f2c414', '#2ac8d8', '#e84a8a'];

const tile = () => [1, 1];
// a model's material name ("kind::rrggbb", "kind::TINT" or a named one) -> a key
export function gkey(name, tint) {
  const i = name.indexOf('::');
  if (i < 0) return name;
  const kind = name.slice(0, i), hex = name.slice(i + 2);
  return kind + ':' + (hex === 'TINT' ? tint || '#888888' : '#' + hex);
}
// the pieces of a modelled thing: stretched by s, turned by yaw (and tipped
// over by tilt round x, before the yaw), moved to o; `key` may replace every
// material (a golden dumbbell)
export function model(name, s, o = [0, 0, 0], { tint, yaw = 0, tilt = 0, roll = 0, key } = {}) {
  const out = [];
  for (const p of modelParts(GYM_MODELS[name], tile, s)) {
    const g = p.geo;
    if (tilt) g.rotateX(tilt);
    if (roll) g.rotateZ(roll);
    if (yaw) g.rotateY(yaw);
    g.translate(o[0], o[1], o[2]);
    out.push(P(g, key ? key(p.mat) : gkey(p.mat, tint)));
  }
  return out;
}

export function partsOf(c) {
  const { hx, hy, hz, r, id } = c;
  const out = [];
  const add = (geo, mat) => out.push(P(geo, mat));
  const M = (name, o) => out.push(...model(name, c.shape === 'cyl' ? [r, hy, r] : [hx, hy, hz], [0, 0, 0], o));
  switch (c.type) {
    // ------------------------------------------------------------ the free weights
    case 'plate': M('plate', { tint: PLATE[(c.tint || 0) % 4] }); break;
    case 'stack': M('stack', { tint: PLATE[(c.tint || 0) % 4] }); break;
    case 'bench': M('bench'); break;
    case 'dumbbell': M('dumbbell'); break;
    case 'chalk': M('chalk'); break;
    case 'smith': M('lift'); break;
    case 'swing': M('plate', { tint: pick(PLATE, id) }); break;
    // ------------------------------------------------------------ the cardio hall
    case 'tread': M('tread'); break;
    case 'step': M('step'); break;
    case 'shaker': M('shaker', { tint: SHAKER[(c.tint || 0) % 4] }); break;
    case 'flywheel': M('flywheel'); break;
    case 'rower': M('rowseat'); break;
    case 'rail': {
      // (the beam ends inside the end caps and lies a little under their tops and
      // under the seat: no faces of the two in one plane, no flicker)
      add(at(box(hx * 0.5, hy * 2 - 0.06, (hz - 0.3) * 2, 0.05, [1, 1]), 0, -0.03, 0), 'metal:#b8bcc2');
      for (const s of [-1, 1]) add(at(box(hx * 2, hy * 2 + 0.3, 0.5, 0.06, [1, 1]), 0, -0.15, s * (hz - 0.3)), 'plastic:#1c1d22');
      break;
    }
    case 'towel': M('towel', { tint: TOWEL[(c.tint || 0) % 4] }); break;
    // ------------------------------------------------------------ the CrossFit box
    case 'plyo': M('plyo'); break;
    case 'tire': M('tire'); break;
    case 'beam': M('beam'); break;
    case 'sandbag': M('sandbag'); break;
    case 'tramp': M('tramp'); break;
    case 'trx': M('trx'); break;
    case 'cable': {
      // the weight stack of a cable machine: black plates, the pin in one
      const n = 5, t = (hy * 2) / n;
      for (let i = 0; i < n; i++) add(at(box(hx * 2, t - 0.04, hz * 2, 0.04, [1, 1]), 0, -hy + t * (i + 0.5), 0), 'metal:#2a2c30');
      add(at(box(hx * 1.2, 0.06, hz * 1.2, 0.02, [1, 1]), 0, hy + 0.01, 0), 'metal:#8a9098');
      // the pin in the front (the guides stand at the sides), and a lug on each
      // side where the cables (beside the guides, never over the top) hold it
      add(at(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8).rotateX(Math.PI / 2), 0, hy - t * 1.5, -hz), 'paint:#d42a1e');
      for (const s of [-1, 1]) add(at(box(0.16, 0.14, 0.24, 0.02, [1, 1]), s * (hx + 0.06), hy - 0.09, 0), 'metal:#30333a');
      break;
    }
    case 'ropeMat': {
      add(cylinder(r, hy * 2, 0.06, [1, 1], 40), 'rubber:#2a4a9a');
      add(ring(r * 0.86, r * 0.92, hy + 0.01), 'paint:#f2f2ee');
      break;
    }
    case 'ropeArm': {
      // the jump rope going round, its handles at the ends
      add(new THREE.CylinderGeometry(0.07, 0.07, hz * 2 - 0.6, 6).rotateX(Math.PI / 2), 'fabric:#ff7a1a');
      for (const s of [-1, 1]) add(at(new THREE.CylinderGeometry(0.11, 0.11, 0.6, 8).rotateX(Math.PI / 2), 0, 0, s * (hz - 0.3)), 'plastic:#1c1d22');
      break;
    }
    case 'ropeHub': add(cylinder(r, hy * 2, 0.04, [1, 1], 14), 'metal:#8a9098'); break;
    // ------------------------------------------------------------ the fight hall
    case 'tatami': M('tatami', { tint: TATAMI[(c.tint || 0) % 2] }); break;
    case 'stool': M('stool'); break;
    case 'belt': M('champbelt'); break;
    case 'bag': {
      const L = (hy * 2 + (c.hang || 0)) / 2;
      out.push(...model('heavybag', [r, L, r], [0, hy - L, 0]));
      break;
    }
    case 'reflex': M('bar', { tint: '#c8302a' }); break;
    case 'mitt': M('mitt'); break;
    case 'wraps': M('wraps', { tint: pick(WRAPS, id) }); break;
    // ------------------------------------------------------------ the roof
    case 'medal': M('medal', { tint: MEDAL[(c.tint || 0) % 3] }); break;
    case 'kick': M('kick', { tint: KICK[(c.tint || 0) % 4] }); break;
    case 'lounger': M('lounger'); break;
    case 'scale': M('scale'); break;
    case 'float': M('float', { tint: pick(FLOAT, id) }); break;
    case 'hurdle': M('bar', { tint: '#f2c414' }); break;
    case 'pbar': M('pbar'); break;
    case 'bosu': M('bosu'); break;
    // ------------------------------------------------------------ blinking lights
    case 'monitor': case 'timer': case 'neon': {
      const rim = c.type === 'neon' ? 'metal:#30333a' : 'plastic:#1c1d22';
      add(at(box(hx * 2, hy * 2 - 0.1, hz * 2, 0.08, [1, 1]), 0, -0.05, 0), rim);
      add(at(box(hx * 2 - 0.3, 0.1, hz * 2 - 0.3, 0.03, [1, 1]), 0, hy - 0.05, 0), 'glow');
      break;
    }
    // ------------------------------------------------------------ the way up
    case 'checkpoint': {
      add(cylinder(r, hy * 2, 0.08, [1, 1], 40), 'rubber:#2a2c30');
      add(ring(r * 0.72, r * 0.86, hy + 0.012), 'paint:#f2c414');
      add(ring(r * 0.2, r * 0.3, hy + 0.012, 24), 'paint:#f2c414');
      break;
    }
    case 'draft': {
      add(new THREE.CircleGeometry(r * 0.88, 32).rotateX(-Math.PI / 2).translate(0, hy - 0.02, 0), 'grille');
      add(at(new THREE.TorusGeometry(r * 0.94, 0.1, 6, 32).rotateX(Math.PI / 2), 0, hy - 0.06, 0), 'paint:#f2c414');
      add(at(new THREE.CylinderGeometry(r, r, hy * 2 - 0.1, 32, 1, true), 0, -0.05, 0), 'metal:#30333a');
      break;
    }
    default: add(box(hx * 2 || r * 2, hy * 2, hz * 2 || r * 2, 0.05, [1, 1]), 'paint:#888888');
  }
  return out;
}
