// „НЕБЕСЕН ПЪТ“ — как изглежда всяка платформа. Частите са в собствената
// координатна система на платформата (център в 0, без завъртане); светът
// ги слива по материал, а движещите се платформи ги носят със себе си.
// Въжетата към балона над платформата също са част от нея: така люлеещата
// се кошница влачи въжетата си, а падащата дъска ги „скъсва“.
import * as THREE from 'three';
import { box, cylinder, merge, place, projectUV, clean, iBeam } from '../real/geometry.js';
import { rod, PAINT } from '../real/platforms.js';
import { mulberry32 } from '../rng.js';
import { POST, hangPosts, postHeight, swingRopes } from './skyPosts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// скалата е светъл, леко топъл варовик (иначе небето я оцветява в синьо)
const ROCK = 'rock::d9cbb4';
const ROPE = 'rope', STEEL = 'painted:' + PAINT.grey, DARK = 'painted:' + PAINT.dark;
// материалите на горните зони: мокра решетка (буря), скреж (над бурята), алуминий (стратосферата)
export const DECK_MAT = {
  deck: 'wood', dock: 'diamond', grate: 'diamond::6f777f:0.38', frost: 'diamond::e4ecf3:0.9', alu: 'diamond::cfd3d6:0.5',
};
const RUST_WET = 'painted:8a3b2a::0.4', ICE = 'painted:dde7ef::0.92', FROST_TOP = 'painted:f4f8fb::1';
const WING = 'painted:e9e7e0', WING_ICE = 'painted:eef3f6::0.85', SOLAR = 'painted:1d2a40::0.22', ALU = 'diamond::cfd3d6:0.5';
const YELLOW = 'painted:' + PAINT.yellow, WHITE = 'painted:' + PAINT.white;
const CARGO = ['painted:' + PAINT.orange, 'painted:' + PAINT.blue, 'painted:' + PAINT.red];

// подпори от долната страна на платформата до точка под нея (корпуса на дирижабъла)
function struts(parts, c, hx, hz, yTo) {
  const y0 = -c.hy, y1 = yTo - c.y;
  if (y1 > y0 - 0.05) return;
  for (const [x, z] of [[-hx * 0.75, -hz * 0.75], [hx * 0.75, -hz * 0.75], [hx * 0.75, hz * 0.75], [-hx * 0.75, hz * 0.75]]) {
    parts.push({ geo: rod(V(x, y0, z), V(x * 0.55, y1 - 0.2, z * 0.8), 0.06, 6), mat: STEEL });
  }
  for (const z of [-hz * 0.75, hz * 0.75]) parts.push({ geo: rod(V(-hx * 0.75, y0, z), V(hx * 0.75, y0, z), 0.05, 5), mat: STEEL });
}
// ниски парапети по дългите страни (не пречат да влезеш отпред и отзад)
function rails(parts, hx, hz, top, mat = YELLOW, h = 0.95) {
  for (const sx of [-1, 1]) {
    const x = sx * (hx - 0.05);
    parts.push({ geo: rod(V(x, top + h, -hz + 0.1), V(x, top + h, hz - 0.1), 0.03, 5), mat });
    const n = Math.max(2, Math.round(hz * 2 / 1.2) + 1);
    for (let i = 0; i < n; i++) {
      const z = -hz + 0.1 + (2 * hz - 0.2) * i / (n - 1);
      parts.push({ geo: rod(V(x, top, z), V(x, top + h, z), 0.025, 4), mat });
    }
  }
}

// световна точка → в координатите на платформата
export function toLocal(c, wx, wy, wz) {
  const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), dx = wx - c.x, dz = wz - c.z;
  return V(cs * dx - sn * dz, wy - c.y, sn * dx + cs * dz);
}

// скала: неправилна колона, която се разширява надолу и потъва в облаците
export function rockColumn(rTop, hTop, depth, seed, flare = 2.2) {
  const rnd = mulberry32(seed);
  const seg = 16, rings = 18;
  const pts = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const y = hTop - Math.pow(t, 1.15) * depth;
    // пластове: скалата се стеснява и разширява на пояси (като напукан варовик)
    const strata = j === 0 ? 0 : (rnd() - 0.5) * 0.16 + Math.sin(y * 0.9 + seed) * 0.05;
    const r = rTop * (1 + (flare - 1) * Math.pow(t, 1.6)) * (1 + strata) + (j === 0 ? 0.08 : 0);
    pts.push(new THREE.Vector2(r, y));
  }
  const g = new THREE.LatheGeometry(pts.reverse(), seg);
  // неравна повърхност: всяка точка се отмества навън/навътре (детерминирано)
  const p = g.attributes.position;
  const bumps = [];
  for (let i = 0; i < 46; i++) bumps.push([rnd() * Math.PI * 2, rnd(), 0.18 + rnd() * 0.3, rnd() < 0.5 ? 1 : -0.7]);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-4) continue;
    const a = Math.atan2(z, x), h = (hTop - y) / depth;
    let k = 0;
    for (const [ba, bh, bs, sg] of bumps) {
      const da = Math.atan2(Math.sin(a - ba), Math.cos(a - ba)), dh = h - bh;
      // буците са по-скоро широки, отколкото високи (не като гънки на завеса)
      k += Math.exp(-(da * da) / (bs * bs) - (dh * dh) / (bs * bs * 0.08)) * 0.2 * sg;
    }
    const top = y > hTop - 0.25 ? 0.2 : 1;      // горният ръб остава близо до платформата
    const s = 1 + k * top;
    p.setXYZ(i, x * s, y, z * s);
  }
  g.computeVertexNormals();
  return projectUV(clean(g), [3.2, 3.2]);
}

// въжетата към балона: от всеки ъгъл, ОТВЪН ръба, слизат отвесно до
// платформата (там са твърди — skyPosts) и чак над главата се събират към
// окачването. Отгоре стълбчетата държи лека рамка по ръба (не над средата).
// single: първо до малка разпънка над платформата, оттам едно въже.
const RING = 0.42;
const onRing = (A, p, R = RING) => V(A.x + Math.sign(p.x || 1) * R, A.y, A.z + Math.sign(p.z || 1) * R);
function hangRopes(parts, c, top, r = 0.024, mat = ROPE, At = null) {
  const h = c.hang;
  if (!At && (!h || h.x === undefined)) return;
  const P = hangPosts(c);
  if (!P) return;
  const A = At || toLocal(c, h.x, h.y, h.z);
  const H = postHeight(c, A.y - top), y1 = top + H;
  const tp = P.map(([x, z]) => V(x, y1, z));
  postRig(parts, c, P, top, H, r, mat);
  // рамката горе: кръг около кръглите площадки, правоъгълник около останалите
  if (c.shape === 'cyl') parts.push({ geo: place(new THREE.TorusGeometry(c.r + POST.OUT, 0.03, 4, 28).rotateX(Math.PI / 2), 0, y1, 0), mat: STEEL });
  else {
    // (по разширения правоъгълник: стълбчетата са по него, рамката не минава над пода)
    const X = c.hx + POST.OUT, Z = c.hz + POST.OUT, rc = [V(-X, y1, -Z), V(X, y1, -Z), V(X, y1, Z), V(-X, y1, Z)];
    for (let i = 0; i < 4; i++) parts.push({ geo: rod(rc[i], rc[(i + 1) % 4], 0.03, 4), mat: STEEL });
  }
  if (h && h.single && !At) {
    const hy = y1 + 0.9, hub = V(0, hy, 0);
    const fr = tp.map((p) => onRing(hub, p, 0.3));
    for (let i = 0; i < tp.length; i++) parts.push({ geo: rod(tp[i], fr[i], r * 0.8, 4), mat });
    for (let i = 0; i < fr.length; i++) parts.push({ geo: rod(fr[i], fr[(i + 1) % fr.length], 0.025, 4), mat: STEEL });
    for (const f of fr) parts.push({ geo: rod(f, V(0, hy + 0.5, 0), 0.012, 3), mat });
    parts.push({ geo: rod(V(0, hy + 0.5, 0), A, r, 5), mat });
  } else {
    for (const p of tp) parts.push({ geo: rod(p, onRing(A, p), r, 5), mat });
  }
}
// отвесните въжета и конзолките, с които са закрепени за ръба
function postRig(parts, c, P, top, H, r, mat) {
  for (const [x, z] of P) {
    parts.push({ geo: rod(V(x, top - POST.LOW + 0.1, z), V(x, top + H, z), r, 5), mat });
    // конзолка от ръба навън до въжето и халка, през която минава
    let ix, iz;
    if (c.shape === 'cyl') { const k = (c.r - 0.08) / Math.hypot(x, z); ix = x * k; iz = z * k; }
    else { ix = Math.sign(x) * (Math.abs(x) - POST.OUT - 0.1); iz = Math.sign(z) * (Math.abs(z) - POST.OUT - 0.1); }
    parts.push({ geo: rod(V(ix, top - 0.12, iz), V(x, top - 0.12, z), 0.04, 5), mat: STEEL });
    parts.push({ geo: place(cylinder(0.06, 0.12, 0.01, [1, 1], 8), x, top - 0.12, z), mat: DARK });
  }
}

// товарният пръстен на балон с горещ въздух: рамка + горелка (когато кошницата се движи с балона)
export function burnerParts(parts, at) {
  const s = 0.42;
  for (const [a, b] of [[[-s, -s], [s, -s]], [[s, -s], [s, s]], [[s, s], [-s, s]], [[-s, s], [-s, -s]]]) {
    parts.push({ geo: rod(V(at.x + a[0], at.y, at.z + a[1]), V(at.x + b[0], at.y, at.z + b[1]), 0.03, 5), mat: STEEL });
  }
  parts.push({ geo: place(cylinder(0.16, 0.42, 0.02, [1, 1], 10), at.x, at.y + 0.2, at.z), mat: STEEL });
  parts.push({ geo: place(cylinder(0.09, 0.18, 0.01, [1, 1], 8), at.x, at.y + 0.5, at.z), mat: DARK });
}

export function skyParts() {
  return (c, lib) => {
    const parts = [];
    const add = (geo, mat) => parts.push({ geo, mat });
    const T = (k) => lib.tile(k);
    const top = c.hy;
    const corners = (hx, hz, y, k = 0.92) => [V(-hx * k, y, -hz * k), V(hx * k, y, -hz * k), V(hx * k, y, hz * k), V(-hx * k, y, hz * k)];

    switch (c.type) {
      case 'summit': {
        // дървена площадка на метеостанцията, върху скалния връх
        add(place(cylinder(c.r - 0.05, 0.3, 0.03, T('wood'), 16), 0, top - 0.15, 0), 'wood');
        add(place(cylinder(c.r + 0.05, 0.18, 0.02, T('painted'), 16, 0, 0, false), 0, top - 0.12, 0), STEEL);
        add(rockColumn(c.r + 0.35, top - 0.3, 40 + c.y, 11, 3.2), ROCK);
        break;
      }
      case 'spire': {
        add(rockColumn(c.r, top, 38 + c.y, 100 + c.id * 7, 2.1), ROCK);
        // плоският връх, на който се стъпва (затваря колоната отгоре)
        add(place(cylinder(c.r + 0.06, 0.3, 0.06, T(ROCK), 16), 0, top - 0.15, 0), ROCK);
        break;
      }
      case 'deck': case 'dock': case 'grate': case 'frost': case 'alu': {
        const metal = c.type !== 'deck';
        const dm = DECK_MAT[c.type];
        add(place(cylinder(c.r, 0.34, 0.03, T(dm), 24), 0, top - 0.17, 0), dm);
        add(place(cylinder(c.r + 0.05, 0.16, 0.02, T('painted'), 24, 0, 0, false), 0, top - 0.1, 0), c.type === 'frost' ? FROST_TOP : STEEL);
        // носещи греди отдолу
        for (const yaw of [0, Math.PI / 2]) add(place(box(c.r * 1.9, 0.18, 0.24, 0.02, T('wood')), 0, -top - 0.09, 0, yaw), metal ? STEEL : 'wood');
        hangRopes(parts, c, top, metal ? 0.035 : 0.026);
        break;
      }
      case 'basket': {
        // плетена кошница с капак от дъски и кожен ръб
        add(place(box(c.hx * 2, c.hy * 2 - 0.1, c.hz * 2, 0.06, [0.7, 0.55]), 0, -0.05, 0), 'wicker');
        add(place(box(c.hx * 2 - 0.08, 0.08, c.hz * 2 - 0.08, 0.02, T('wood')), 0, top - 0.04, 0), 'wood');
        for (const [x, z, w, d] of [[0, -c.hz, c.hx * 2 + 0.1, 0.12], [0, c.hz, c.hx * 2 + 0.1, 0.12], [-c.hx, 0, 0.12, c.hz * 2], [c.hx, 0, 0.12, c.hz * 2]]) {
          add(place(box(w, 0.12, d, 0.04, [1, 1]), x, top - 0.06, z), 'leather');
        }
        hangRopes(parts, c, top);
        // кошница под собствен балон: горелката е над нея и се люлее заедно с нея
        if (c.kind === 'bob' && c.hang && !c.hang.single) burnerParts(parts, toLocal(c, c.hang.x, c.hang.y, c.hang.z));
        break;
      }
      case 'crate': {
        add(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.04, T('wood')), 'wood::c9b79a');
        // рамка по ръбовете
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(place(box(0.12, c.hy * 2 + 0.02, 0.12, 0.02, T('wood')), x * (c.hx - 0.05), 0, z * (c.hz - 0.05)), 'wood::7a6448');
        hangRopes(parts, c, top);
        break;
      }
      case 'drop': {
        // стари дъски (сиви от времето) на две протрити въжета
        const n = 3, w = (c.hx * 2) / n;
        for (let i = 0; i < n; i++) add(place(box(w - 0.05, 0.1, c.hz * 2, 0.02, T('wood')), -c.hx + w * (i + 0.5), top - 0.05, 0), 'wood::b7ab95');
        for (const z of [-c.hz * 0.6, c.hz * 0.6]) add(place(box(c.hx * 2, 0.08, 0.16, 0.02, T('wood')), 0, top - 0.14, z), 'wood::8f816a');
        hangRopes(parts, c, top, 0.018, 'ropeOld');
        break;
      }
      case 'plank': {
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.03, T('wood')), 0, 0, 0), 'wood');
        for (const z of [-c.hz * 0.7, c.hz * 0.7]) add(place(box(c.hx * 2 + 0.06, 0.08, 0.14, 0.02, T('wood')), 0, -c.hy - 0.04, z), 'wood::7a6448');
        const h = c.hang;
        if (h && h.mast) {
          // закрепена за въжето в средата: метална конзола и две въжета отгоре
          const A = toLocal(c, h.x, h.y, h.z);
          const d = Math.hypot(A.x, A.z) || 1, ux = A.x / d, uz = A.z / d;
          add(rod(V(ux * 0.4, -c.hy - 0.05, uz * 0.4), V(A.x, -c.hy - 0.05, A.z), 0.045, 6), STEEL);
          // две подпори ОТДОЛУ: от мачтата под дъската до далечните ѝ ъгли
          // (над дъската няма въжета: скачаш от една на друга около мачтата)
          for (const s of [-1, 1]) {
            const m = Math.min(c.hx, c.hz), fx = -ux * m * 0.6 - uz * s * m * 0.55, fz = -uz * m * 0.6 + ux * s * m * 0.55;
            add(rod(V(A.x, -c.hy - 1.3, A.z), V(fx, -c.hy - 0.02, fz), 0.03, 5), STEEL);
          }
        } else hangRopes(parts, c, top);
        break;
      }
      case 'net': {
        const ng = new THREE.PlaneGeometry(c.hx * 2, c.hz * 2, 1, 1).rotateX(-Math.PI / 2);
        const nuv = ng.attributes.uv;
        for (let i = 0; i < nuv.count; i++) nuv.setXY(i, nuv.getX(i) * c.hx * 2 / 0.8, nuv.getY(i) * c.hz * 2 / 0.8);  // око ~20 см
        add(place(ng, 0, top - 0.06, 0), 'net');
        const pts = corners(c.hx, c.hz, top - 0.06, 1);
        for (let i = 0; i < 4; i++) add(rod(pts[i], pts[(i + 1) % 4], 0.05, 5), ROPE);
        hangRopes(parts, c, top);
        break;
      }
      case 'liftcage': {
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.03, T('diamond')), 0, 0, 0), 'diamond');
        // рамката е отвън пода (стълбовете и парапетите са твърди — skyPosts)
        const H = 2.3, X = c.hx + 0.06, Z = c.hz + 0.06;
        const bp = [V(-X, 0, -Z), V(X, 0, -Z), V(X, 0, Z), V(-X, 0, Z)];
        for (const p of bp) add(rod(V(p.x, -c.hy, p.z), V(p.x, top + H, p.z), 0.045, 6), YELLOW);
        const tp = bp.map((p) => V(p.x, top + H, p.z));
        for (let i = 0; i < 4; i++) add(rod(tp[i], tp[(i + 1) % 4], 0.04, 6), YELLOW);
        for (const p of tp) add(rod(p, V(0, top + H + 0.7, 0), 0.02, 4), STEEL);
        add(place(new THREE.TorusGeometry(0.12, 0.03, 6, 12), 0, top + H + 0.8, 0), STEEL);
        // ниски парапети от две страни (не пречат да влезеш и излезеш отпред и отзад)
        for (const s of [-1, 1]) for (const y of [0.5, 1.0]) add(rod(V(s * X, top + y, -Z), V(s * X, top + y, Z), y > 0.7 ? 0.03 : 0.022, 5), YELLOW);
        break;
      }
      case 'pallet': {
        const n = 5, w = (c.hz * 2) / n;
        for (let i = 0; i < n; i++) add(place(box(c.hx * 2, 0.08, w - 0.06, 0.015, T('wood')), 0, top - 0.04, -c.hz + w * (i + 0.5)), 'wood::d0bd98');
        for (const x of [-c.hx + 0.1, 0, c.hx - 0.1]) add(place(box(0.16, 0.2, c.hz * 2, 0.02, T('wood')), x, top - 0.18, 0), 'wood::9c8562');
        // четири въжета към количката на въжената линия (отвесно до ъглите, отвън)
        const ly = c.hang.y - c.y;
        hangRopes(parts, c, top, 0.022, ROPE, V(0, ly - 0.35, 0));
        add(place(box(0.5, 0.3, 0.22, 0.03, T('painted')), 0, ly - 0.2, 0), STEEL);
        add(place(cylinder(0.17, 0.08, 0.01, [1, 1], 12).rotateZ(Math.PI / 2), 0, ly, 0), DARK);
        break;
      }
      case 'swing': {
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.03, T('wood')), 0, 0, 0), 'wood');
        // четири успоредни въжета нагоре до напречната греда (успоредник):
        // дъската не се накланя, само се люлее по дъга — като във физиката.
        // (въжетата са отделна част: SkyWorld ги накланя с ъгъла на люлеенето)
        // (отпред и отзад, отвън ръба: люлката се люлее настрани и те не минават над дъската)
        for (const [x, z] of swingRopes(c)) {
          add(rod(V(x, -c.hy, z), V(x, top + c.len, z), 0.022, 4), ROPE);
          add(place(box(0.1, c.hy * 2 + 0.04, 0.16, 0.01, [1, 1]), x, 0, z - Math.sign(z) * 0.06), STEEL);
        }
        break;
      }
      case 'counterweight': {
        // противотежестта на асансьора: чугунени плочи в рамка с кука
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.03, [1, 1]), 0, 0, 0), DARK);
        for (const y of [-c.hy * 0.5, 0, c.hy * 0.5]) add(place(box(c.hx * 2 + 0.04, 0.05, c.hz * 2 + 0.04, 0.01, [1, 1]), 0, y, 0), STEEL);
        add(place(new THREE.TorusGeometry(0.08, 0.025, 5, 10), 0, c.hy + 0.08, 0), STEEL);
        break;
      }
      case 'valve': {
        // клапанът на върха на газовия балон: метален пръстен за обслужване
        add(place(cylinder(c.r, 0.3, 0.04, T('diamond'), 20), 0, 0, 0), 'diamond');
        add(place(cylinder(0.35, 0.05, 0.02, [1, 1], 12), 0, top + 0.02, 0), STEEL);   // (плосък: не е стъпало в краката)
        break;
      }
      case 'bridge': {
        const bm = c.slip ? 'wood::7d756c:0.45' : c.frost ? 'wood::dfe4e8:0.9' : c.metal ? 'diamond' : 'wood';
        add(place(box(c.hx * 2, 0.1, c.hz * 2 - 0.06, 0.015, T(bm)), 0, top - 0.05, 0), bm);
        break;
      }
      // ---------------------------------------------------------------- горните зони
      case 'girder': {
        // стоманена греда (мокра и ръждива в бурята, заледена над нея)
        add(place(iBeam(c.hx * 2, c.hy * 2, c.hz * 2, 0.07, T('painted')), 0, 0, 0), c.ice ? ICE : RUST_WET);
        if (c.ice) add(place(box(c.hx * 2 - 0.04, 0.03, c.hz * 2 - 0.1, 0.01, [1, 1]), 0, top + 0.012, 0), FROST_TOP);
        const h = c.hang;
        hangRopes(parts, c, top, 0.03, h && h.two ? STEEL : ROPE);
        break;
      }
      case 'wing': case 'tailplane': {
        // останка от планер: тънко крило с червен край, заскрежено отгоре
        const wm = c.zone >= 3 ? WING_ICE : WING;
        const tip = c.flip ? -1 : 1;
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.05, [1, 1]), 0, 0, 0), wm);
        add(place(box(c.hx * 2 + 0.02, c.hy * 2 + 0.02, 0.35, 0.02, [1, 1]), 0, 0, tip * (c.hz - 0.18)), 'painted:' + PAINT.red);
        // предният ръб е заоблен, отчупеното място — тъмно
        add(place(cylinder(c.hy, c.hz * 2 - 0.1, 0.01, [1, 1], 8).rotateX(Math.PI / 2), -c.hx, 0, 0), wm);
        add(place(box(0.3, c.hy * 2 + 0.06, 0.12, 0.02, [1, 1]), c.hx * 0.3, 0, -tip * (c.hz - 0.04)), DARK);
        if (c.type === 'tailplane') add(place(box(0.08, 0.9, 0.7, 0.02, [1, 1]), c.hx * 0.6, -c.hy - 0.45, 0), wm);   // кил, висящ надолу
        hangRopes(parts, c, top);
        break;
      }
      case 'fuselage': {
        const wm = c.zone >= 3 ? WING_ICE : WING;
        // тяло на планер: овално, с пътечка отгоре и тъмна рамка на кабината
        add(place(cylinder(c.hx * 1.02, c.hz * 2, 0.04, [1, 1], 14).scale(1, 0.62, 1).rotateX(Math.PI / 2), 0, -0.05, 0), wm);
        add(place(box(c.hx * 1.3, 0.04, c.hz * 2 - 0.3, 0.01, [1, 1]), 0, top - 0.02, 0), c.zone >= 3 ? FROST_TOP : 'wood::cfc7b8');
        add(place(box(c.hx * 1.5, 0.28, 0.9, 0.04, [1, 1]), 0, top - 0.1, c.hz - 0.55), DARK);
        hangRopes(parts, c, top);
        break;
      }
      case 'gondola': {
        // алуминиева гондола на изследователски балон: под, ниски перила
        add(place(box(c.hx * 2, c.hy * 2 - 0.2, c.hz * 2, 0.05, [1, 1]), 0, -0.1, 0), ALU);
        add(place(box(c.hx * 2 - 0.06, 0.06, c.hz * 2 - 0.06, 0.01, T('diamond')), 0, top - 0.03, 0), 'diamond');
        for (const [x, z, w, d] of [[0, -c.hz, c.hx * 2, 0.08], [0, c.hz, c.hx * 2, 0.08], [-c.hx, 0, 0.08, c.hz * 2], [c.hx, 0, 0.08, c.hz * 2]]) add(place(box(w, 0.1, d, 0.02, [1, 1]), x, top - 0.05, z), 'painted:' + PAINT.orange);
        hangRopes(parts, c, top);
        if (c.kind === 'bob' && c.hang && !c.hang.single) {
          // кутия с уреди под гондолата
          add(place(box(0.5, 0.35, 0.4, 0.03, [1, 1]), 0, -c.hy - 0.2, 0), WHITE);
        }
        break;
      }
      case 'panel': {
        // слънчев панел: тъмни клетки в алуминиева рамка
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.02, [1, 1]), 0, 0, 0), ALU);
        const nx = 2, nz = Math.max(2, Math.round(c.hz * 2 / 0.8));
        const cw = (c.hx * 2 - 0.12) / nx, cd = (c.hz * 2 - 0.12) / nz;
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
          add(place(box(cw - 0.04, 0.02, cd - 0.04, 0.005, [1, 1]), -c.hx + 0.06 + cw * (i + 0.5), top + 0.005, -c.hz + 0.06 + cd * (j + 0.5)), SOLAR);
        }
        const h = c.hang;
        if (h && h.x !== undefined) hangRopes(parts, c, top, 0.02);
        break;
      }
      case 'step': case 'perch': {
        const sm = c.zone >= 4 ? ALU : c.zone === 3 ? DECK_MAT.frost : c.zone === 2 ? DECK_MAT.grate : 'diamond';
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.02, T('diamond')), 0, 0, 0), sm);
        const h = c.hang;
        if (h && h.mast) {
          const A = toLocal(c, h.x, h.y, h.z);
          const d = Math.hypot(A.x, A.z) || 1, ux = A.x / d, uz = A.z / d;
          add(rod(V(ux * 0.3, -c.hy - 0.04, uz * 0.3), V(A.x, -c.hy - 0.04, A.z), 0.04, 6), STEEL);
          add(rod(V(-ux * 0.5, -c.hy, -uz * 0.5), V(A.x, -c.hy - 0.6, A.z), 0.03, 5), STEEL);
        } else hangRopes(parts, c, top, 0.02);
        break;
      }
      case 'hullstep': {
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.02, T('diamond')), 0, 0, 0), 'diamond');
        add(place(box(c.hx * 2 + 0.02, 0.05, 0.08, 0.01, [1, 1]), 0, top - 0.02, -c.hz + 0.04), YELLOW);
        if (c.hang && c.hang.struts) struts(parts, c, c.hx, c.hz, c.hang.y);
        break;
      }
      case 'hulldeck': case 'gangway': {
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.03, T('diamond')), 0, 0, 0), 'diamond');
        if (c.type === 'gangway') {
          // жълто-черни ивици: тук минава перката
          for (const z of [-c.hz + 0.12, c.hz - 0.12]) add(place(box(c.hx * 2 + 0.02, 0.02, 0.2, 0.005, [1, 1]), 0, top + 0.005, z), YELLOW);
        }
        if (c.hang && c.hang.struts) struts(parts, c, c.hx, c.hz, c.hang.y);
        break;
      }
      case 'cargo': {
        // товарен контейнер на кран: боядисана ламарина с ребра
        const cm = CARGO[c.id % CARGO.length];
        add(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.04, T('painted')), cm);
        for (let i = -2; i <= 2; i++) for (const sx of [-1, 1]) add(place(box(0.05, c.hy * 2 - 0.1, 0.08, 0.01, [1, 1]), sx * (c.hx + 0.02), 0, i * c.hz * 0.4), cm);
        add(place(box(c.hx * 2 - 0.1, 0.05, c.hz * 2 - 0.1, 0.01, T('diamond')), 0, top + 0.01, 0), 'diamond');
        // въжетата нагоре (накланят се с люлеенето, като на люлката)
        // (от уши на предната и задната стена, отвън ръба: товарът се люлее настрани)
        for (const [x, z] of swingRopes(c)) {
          add(rod(V(x, top - 0.25, z), V(x, top + c.len, z), 0.026, 4), ROPE);
          add(place(box(0.12, 0.3, 0.14, 0.01, [1, 1]), x, top - 0.2, z - Math.sign(z) * 0.06), STEEL);
        }
        break;
      }
      case 'railcar': {
        // вагонетка: решетъчен под, перила отстрани, рамка нагоре до количката на релсата
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.03, T('diamond')), 0, 0, 0), 'diamond');
        rails(parts, c.hx + 0.11, c.hz - 0.1, top - 0.15, YELLOW, 1.1);
        const H = c.hang && c.hang.h ? c.hang.h : 3.6, X = c.hx + 0.06;
        // рамката: отвесно отвън парапетите, чак над главата навътре към количката
        for (const sx of [-1, 1]) {
          add(rod(V(sx * X, -c.hy, 0), V(sx * X, top + H - 0.6, 0), 0.05, 6), YELLOW);
          add(rod(V(sx * X, top + H - 0.6, 0), V(sx * 0.3, top + H - 0.35, 0), 0.05, 6), YELLOW);
        }
        add(rod(V(-0.32, top + H - 0.35, 0), V(0.32, top + H - 0.35, 0), 0.05, 6), YELLOW);
        add(place(box(0.5, 0.35, 0.9, 0.03, [1, 1]), 0, top + H - 0.15, 0), DARK);
        for (const z of [-0.3, 0.3]) add(place(cylinder(0.13, 0.08, 0.01, [1, 1], 10).rotateZ(Math.PI / 2), 0, top + H + 0.02, z), STEEL);
        break;
      }
      case 'payload': {
        // финалът: уредите на големия метеорологичен балон
        add(place(box(c.hx * 2, c.hy * 2, c.hz * 2, 0.05, [1, 1]), 0, 0, 0), WHITE);
        add(place(box(c.hx * 2 - 0.1, 0.05, c.hz * 2 - 0.1, 0.01, T('diamond')), 0, top + 0.01, 0), ALU);
        add(place(box(c.hx * 2 + 0.04, 0.12, 0.5, 0.02, [1, 1]), 0, 0, 0), 'painted:' + PAINT.orange);
        // радарен отражател и антена под кутията
        add(place(new THREE.OctahedronGeometry(0.35), 0, -c.hy - 0.6, 0), ALU);
        add(rod(V(0.6, -c.hy, 0.6), V(0.6, -c.hy - 1.4, 0.6), 0.015, 3), STEEL);
        hangRopes(parts, c, top, 0.03);
        break;
      }
      default:
        if (c.render) add(c.shape === 'cyl' ? cylinder(c.r, c.hy * 2, 0.03, T('wood'), 16) : box(c.hx * 2, c.hy * 2, c.hz * 2, 0.03, T('wood')), 'wood');
    }
    return parts;
  };
}

// въжените мостове: парапети и странични въжета (неподвижни; дъските се люлеят сами)
export function bridgeParts(level) {
  const out = [];
  const C = level.colliders;
  for (const b of level.bridges) {
    const planks = b.planks.map((id) => C[id]);
    const first = planks[0], last = planks[planks.length - 1];
    const ux = Math.cos(b.dir * Math.PI / 180), uz = Math.sin(b.dir * Math.PI / 180), nx = -uz, nz = ux;
    const from = C[b.from], to = C[b.to];
    const y0 = from.y + from.hy, y1 = to.y + to.hy;
    // начало и край: на ръба на площадките
    const sx = first.x - ux * 0.55, sz = first.z - uz * 0.55, ex = last.x + ux * 0.55, ez = last.z + uz * 0.55;
    for (const s of [-1, 1]) {
      const off = 0.88 * s;
      const pts = [V(sx + nx * off, y0, sz + nz * off)];
      for (const p of planks) pts.push(V(p.x + nx * off, p.y + p.hy, p.z + nz * off));
      pts.push(V(ex + nx * off, y1, ez + nz * off));
      // долно въже (под дъските) и парапет на 0.95 м
      for (let i = 0; i + 1 < pts.length; i++) {
        out.push({ geo: rod(pts[i].clone().setY(pts[i].y - 0.05), pts[i + 1].clone().setY(pts[i + 1].y - 0.05), 0.03, 4), mat: ROPE });
        const ra = pts[i].clone(), rb = pts[i + 1].clone();
        ra.y += 0.95 - 0.12 * Math.sin(Math.PI * i / (pts.length - 1)); rb.y += 0.95 - 0.12 * Math.sin(Math.PI * (i + 1) / (pts.length - 1));
        out.push({ geo: rod(ra, rb, 0.032, 5), mat: ROPE });
        if (i > 0) out.push({ geo: rod(pts[i], ra, 0.014, 3), mat: ROPE });
      }
      // стълбове в двата края
      for (const [p, yb] of [[pts[0], y0], [pts[pts.length - 1], y1]]) {
        out.push({ geo: place(cylinder(0.07, 1.15, 0.02, [1, 1], 8), p.x, yb + 0.55, p.z), mat: 'wood::8a6d4a' });
      }
    }
  }
  return out;
}

// въжени линии, макари и мачта (неподвижните им части)
export function lineParts(level, balloonsOf) {
  const out = [];
  const C = level.colliders;
  for (const L of level.lines) {
    if (L.type === 'pulley') {
      out.push({ geo: rod(V(L.ax, L.y, L.az), V(L.bx, L.y, L.bz), 0.035, 6), mat: STEEL });
      // краищата на линията висят на балоните над площадките
      for (const [x, z] of [[L.ax, L.az], [L.bx, L.bz]]) {
        const b = balloonsOf(x, z);
        if (b) out.push({ geo: rod(V(x, L.y, z), V(b.x, b.y, b.z), 0.03, 5), mat: ROPE });
        out.push({ geo: place(cylinder(0.2, 0.12, 0.01, [1, 1], 12).rotateX(Math.PI / 2), x, L.y, z), mat: DARK });
      }
    } else if (L.type === 'hoist') {
      // макарата горе: колело, рамка, въже към балона на горната площадка
      const b = balloonsOf(L.x, L.z, 14);
      out.push({ geo: place(cylinder(0.42, 0.14, 0.02, [1, 1], 16).rotateX(Math.PI / 2), L.x, L.y1, L.z), mat: DARK });
      out.push({ geo: place(box(0.12, 0.9, 0.5, 0.02, [1, 1]), L.x, L.y1 + 0.3, L.z), mat: STEEL });
      if (b) out.push({ geo: rod(V(L.x, L.y1 + 0.75, L.z), V(b.x, b.y, b.z), 0.04, 5), mat: ROPE });
      // противотежестта виси отстрани на кабината: греда до втора макара над нея
      // (въжето ѝ се мени с движението — SkyWorld)
      if (L.cx !== undefined) {
        out.push({ geo: rod(V(L.x, L.y1 + 0.5, L.z), V(L.cx, L.y1 + 0.5, L.cz), 0.06, 6), mat: STEEL });
        const a = Math.atan2(L.cz - L.z, L.cx - L.x);
        out.push({ geo: place(cylinder(0.3, 0.12, 0.01, [1, 1], 14).rotateX(Math.PI / 2).rotateY(-a), L.cx, L.y1, L.cz), mat: DARK });
        out.push({ geo: place(box(0.12, 0.6, 0.4, 0.02, [1, 1]).rotateY(-a), L.cx, L.y1 + 0.25, L.cz), mat: STEEL });
      }
    } else if (L.type === 'swingbar') {
      // рамка: две греди напряко + една по средата; виси на два балона
      const cy = Math.cos(L.yaw), sy = Math.sin(L.yaw);
      const W = (lx, lz, y = L.y) => V(L.x + lx * cy + lz * sy, y, L.z - lx * sy + lz * cy);
      const ax = L.hx - 0.05 + 0.2, az = L.hz + 0.08;   // над въжетата на люлката (skyPosts.swingRopes)
      for (const z of [-az, az]) out.push({ geo: rod(W(-ax, z), W(ax, z), L.crane ? 0.08 : 0.06, 6), mat: L.crane ? YELLOW : STEEL });
      out.push({ geo: rod(W(0, -az - 0.1), W(0, az + 0.1), L.crane ? 0.09 : 0.07, 6), mat: L.crane ? YELLOW : STEEL });
      for (const b of [L.a, L.b]) if (b) out.push({ geo: rod(W(0, 0, L.y + 0.05), V(b.x, b.y, b.z), 0.035, 5), mat: ROPE });
    } else if (L.type === 'mast') {
      out.push({ geo: rod(V(L.x, L.y0, L.z), V(L.x, L.y1, L.z), 0.06, 6), mat: STEEL });
    } else if (L.type === 'rail') {
      // релсата: стоманен профил, окачен в двата края на балоните над площадките
      out.push({ geo: rod(V(L.ax, L.ay, L.az), V(L.bx, L.by, L.bz), 0.09, 6), mat: YELLOW });
      out.push({ geo: rod(V(L.ax, L.ay + 0.16, L.az), V(L.bx, L.by + 0.16, L.bz), 0.05, 5), mat: STEEL });
      for (const [x, y, z] of [[L.ax, L.ay, L.az], [L.bx, L.by, L.bz]]) {
        const b = balloonsOf(x, z, 12);
        if (b) out.push({ geo: rod(V(x, y + 0.2, z), V(b.x, b.y, b.z), 0.035, 5), mat: STEEL });
        out.push({ geo: place(box(0.5, 0.5, 0.5, 0.04, [1, 1]), x, y + 0.1, z), mat: DARK });
      }
    } else if (L.type === 'antenna') {
      // решетъчна антенна мачта: три пръта и диагонали
      const r = 0.28;
      const P = (k, y) => V(L.x + Math.cos(k * 2.094) * r, y, L.z + Math.sin(k * 2.094) * r);
      for (let k = 0; k < 3; k++) out.push({ geo: rod(P(k, L.y0), P(k, L.y1), 0.035, 4), mat: WHITE });
      for (let y = L.y0 + 0.8, i = 0; y < L.y1 - 0.5; y += 1.4, i++) {
        for (let k = 0; k < 3; k++) out.push({ geo: rod(P(k, y), P(k + 1, y + 1.4), 0.018, 3), mat: i % 4 === 3 ? 'painted:' + PAINT.red : WHITE });
      }
      out.push({ geo: rod(V(L.x, L.y1, L.z), V(L.x, L.y1 + 2.2, L.z), 0.03, 4), mat: STEEL });
    }
  }
  void C;
  return out;
}
