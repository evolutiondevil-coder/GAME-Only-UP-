// Украсите стоят на всеки герой: всяка шапка и всяко нещо за гърба се слага на
// всеки от 13-те героя и се мери по самите триъгълници:
//  - допира се (не виси във въздуха) и не е потънало в тялото;
//  - нищо от главата (коса, уши, рога) не стърчи през шапката;
//  - очите се виждат;
//  - слушалките са на ушите, от двете страни;
//  - нищо от гърба не влиза в главата; собствената раница или меч се прибират;
//  - когато се свали, героят е точно какъвто беше.
import * as THREE from 'three';
import { HEROES, buildHero } from '../src/characters.js';
import { COS, wearHat, wearBack } from '../src/cosmetics.js';
import { headOf } from '../src/looks/hats.js';
import { wholeOf } from '../src/looks/parts.js';

const V = THREE.Vector3, errors = [], SHOW = process.argv.includes('--show'), only = (process.argv.find((a) => a.startsWith('--hero=')) || '').slice(7);
const say = (e) => errors.push(e);
const mm = (v) => (v * 1000).toFixed(1) + ' мм';

// триъгълниците на героя, които стоят на дадени кости (в позата, в която е), в рамката на `frame`
function heroTris(rig, bones, frame) {
  const out = [], inv = frame.matrixWorld.clone().invert(), a = new V(), b = new V();
  rig.root.traverse((o) => {
    if (!o.isSkinnedMesh || !o.geometry.attributes.skinIndex) return;
    const g = o.geometry, B = o.skeleton.bones, si = g.attributes.skinIndex, ax = g.attributes.aX, p = g.attributes.position, p1 = g.attributes.aP1, ix = g.index;
    const want = new Set(bones.map((q) => B.indexOf(q))), M = B.map((q) => q.matrixWorld.clone().premultiply(inv)), P = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i).applyMatrix4(M[si.getX(i)]);
      const w = ax.array[i * 4] / 255;
      if (w) a.lerp(b.fromBufferAttribute(p1, i).applyMatrix4(M[si.getY(i)]), w);
      a.toArray(P, i * 3);
    }
    for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (t.every((k) => want.has(si.getX(k)))) for (const k of t) out.push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); }
  });
  return Float32Array.from(out);
}
// триъгълниците на украсата в рамката на `frame`; n: само първите n индекса от всяка част
function itemTris(obj, frame, n = Infinity, from = 0) {
  const out = [], inv = frame.matrixWorld.clone().invert(), v = new V(), m = new THREE.Matrix4();
  obj.traverse((o) => {
    if (!o.isMesh || o.material.transparent) return;
    const g = o.geometry, ix = g.index, p = g.attributes.position, c = ix ? ix.count : p.count;
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      m.copy(o.matrixWorld); if (o.isInstancedMesh) { const q = new THREE.Matrix4(); o.getMatrixAt(k, q); m.multiply(q); }
      m.premultiply(inv);
      for (let i = from; i < Math.min(n, c); i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m); out.push(v.x, v.y, v.z); }
    }
  });
  return Float32Array.from(out);
}
// лъч: най-близкото и най-далечното попадение ([Infinity, -Infinity]: нищо)
function hits(t, o, d) {
  let near = Infinity, far = -Infinity;
  for (let i = 0; i < t.length; i += 9) {
    const ax = t[i], ay = t[i + 1], az = t[i + 2], e1x = t[i + 3] - ax, e1y = t[i + 4] - ay, e1z = t[i + 5] - az, e2x = t[i + 6] - ax, e2y = t[i + 7] - ay, e2z = t[i + 8] - az;
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (det > -1e-14 && det < 1e-14) continue;
    const q = 1 / det, sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) * q;
    if (u < 0 || u > 1) continue;
    const rx = sy * e1z - sz * e1y, ry = sz * e1x - sx * e1z, rz = sx * e1y - sy * e1x, w = (d[0] * rx + d[1] * ry + d[2] * rz) * q;
    if (w < 0 || u + w > 1) continue;
    const l = (e2x * rx + e2y * ry + e2z * rz) * q;
    if (l > 0) { near = Math.min(near, l); far = Math.max(far, l); }
  }
  return [near, far];
}
const unit = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
// равномерно във всички посоки
const DIRS = Array.from({ length: 420 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 420, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
// очите (в рамката на главата)
const EYE = { pincho: [0.0315, 0.0345, 0.0465], panther: [0.0315, 0.0215, 0.0405], fox: [0.0315, 0.0325, 0.0465], squirrel: [0.0355, 0.0265, 0.0345], dragon: [0.0385, 0.033, 0.045], frog: [0.0475, 0.058, 0.012] }, MAN_EYE = [0.031, 0.0975, 0.069];
const WING = { angel: 1, bat: 1, butterfly: 1, phoenix: 1 };
const BANDS = ['phones', 'bunny', 'antlers', 'tiara', 'party'];

const snap = (rig) => { const out = []; rig.root.traverse((o) => { if (o.isSkinnedMesh) { const g = o.geometry.attributes; out.push(g.position.array.slice(), g.skinIndex.array.slice(), g.aX.array.slice()); } }); for (const b of [...(rig.ears || []), ...(rig.tail || [])]) out.push([...b.position.toArray(), b.rotation.y, b.rotation.z, b.scale.x]); return out; };
const same = (a, b) => a.every((q, i) => q.every((v, k) => v === b[i][k]));

for (const { id: hero } of HEROES) {
  if (only && only !== hero) continue;
  const rig = buildHero(hero), view = { rig, heroId: hero }, quad = !!rig.quad;
  rig.root.updateMatrixWorld(true);
  const before = snap(rig), H = headOf(hero), eye = quad ? EYE[hero] : MAN_EYE;
  // ------------------------------------------------ шапките
  for (const { id } of COS.hat) {
    if (id === 'none') continue;
    wearHat(view, id);
    rig.root.updateMatrixWorld(true);
    const who = `${hero} + ${id}: `, item = itemTris(view.hatObj, rig.head), head = heroTris(rig, [rig.head], rig.head), ears = quad && !BANDS.includes(id) ? heroTris(rig, rig.ears || [], rig.head) : new Float32Array(0);
    const o = quad ? [0, 0.02, hero === 'frog' ? -0.01 : 0] : [0, 0.12, 0];
    // очите: право напред и малко встрани не ги закрива нищо
    for (const sx of [1, -1]) for (const [x, y] of [[0, 0], [0.12, -0.1], [-0.12, -0.1], [0, 0.1]]) if (hits(item, [eye[0] * sx, eye[1], eye[2]], unit(x + (hero === 'frog' ? sx * 0.8 : 0), y, 1))[0] < 0.4) { say(who + 'закрива окото'); break; }
    if (id === 'halo') {
      const low = item.reduce((m, v, i) => (i % 3 === 1 ? Math.min(m, v) : m), Infinity), top = [head, heroTris(rig, rig.ears || [], rig.head)].reduce((m, t) => t.reduce((q, v, i) => (i % 3 === 1 ? Math.max(q, v) : q), m), -Infinity);
      if (low < top - 0.004) say(who + `ореолът минава през главата (${mm(top - low)})`);
      if (low > top + 0.09) say(who + `ореолът е твърде високо (${mm(low - top)})`);
      continue;
    }
    // допир, и нищо не стърчи през нея
    let gap = Infinity, out = 0, n = 0, worst = 0;
    for (const d of DIRS) {
      const [a, b] = hits(item, o, d);
      if (a === Infinity) continue;
      n++;
      const h = hits(head, o, d)[1], e = ears.length ? hits(ears, o, d)[1] : -Infinity;
      if (h > 0) gap = Math.min(gap, a - h);
      const over = Math.max(h, e) - b;
      if (over > 0.0015) { out++; worst = Math.max(worst, over); }
    }
    if (SHOW) console.log(who, 'допир', mm(gap), 'стърчи', out + '/' + n, mm(worst));
    if (gap > (id === 'tiara' ? 0.008 : 0.005)) say(who + `виси на ${mm(gap)} от главата`);
    // (лента, диадема или пламъци: рог или кичур може да се подава зад тях)
    if (out > (BANDS.includes(id) || id === 'flame' ? Math.max(2, n * 0.1) : n * 0.02)) say(who + `главата стърчи през нея (${out} от ${n} лъча, до ${mm(worst)})`);
    if (id === 'phones') for (const sx of [1, -1]) {
      // (в средата и около нея: възглавничката е пръстен)
      let g = Infinity;
      for (const [y, z] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) { const at = [0, H.ear[0] + y * H.ear[2], H.ear[1] + z * H.ear[2]], a = hits(item, at, [sx, 0, 0])[0], h = hits(head, at, [sx, 0, 0])[1]; if (h > 0) g = Math.min(g, a - h); }
      if (SHOW) console.log('   чашка', mm(g));
      if (!(g < 0.004 && g > -0.012)) say(who + `чашката е на ${mm(g)} от ухото`);
    }
  }
  wearHat(view, 'none');
  if (!same(before, snap(rig))) say(hero + ': след сваляне на шапката героят не е същият');
  // ------------------------------------------------ гърбът
  const bone = quad ? rig.body : rig.spine;
  for (const { id } of COS.back) {
    if (id === 'none') continue;
    wearBack(view, id);
    rig.root.updateMatrixWorld(true);
    for (const b of rig.ownBack || []) if (b.scale.x > 0.01) say(`${hero} + ${id}: собственото нещо на гърба не е прибрано`);
    const who = `${hero} + ${id}: `, model = { backpack: quad ? 'packq' : id }[id] || id, own = ['guitar', 'quiver', 'sword', 'jetpack', 'backpack'].includes(id) ? wholeOf(model).index.count : Infinity;
    const obj = own < Infinity ? view.backObj.children[0] : view.backObj, item = itemTris(obj, bone, own), all = itemTris(obj, bone), body = heroTris(rig, [bone], bone);
    let gap = Infinity, deep = 0, n = 0;
    const ray = (o, d) => { const [a, b] = hits(item, o, d); if (a === Infinity) return; const h = hits(body, o, d)[1]; if (h < 0) return; n++; gap = Math.min(gap, a - h); if (b < h - 0.002) deep++; };
    if (quad) for (let x = -0.075; x < 0.08; x += 0.015) for (let z = -0.2; z < 0.21; z += 0.02) ray([x, 0, z], [0, 1, 0]);
    else for (let x = -0.14; x < 0.15; x += 0.02) for (let y = 0; y < 0.37; y += 0.02) ray([x, y, 0], [0, 0, -1]);
    // (коренът на крилата на животно е тесен: мери се по върховете му)
    if (quad && id in WING) {
      gap = Infinity; deep = n = 0;
      for (let i = 0; i < item.length; i += 3) { const b = hits(body, [item[i], 0, item[i + 2]], [0, 1, 0])[1]; if (b < 0) continue; const g = item[i + 1] - b; n++; gap = Math.min(gap, g); if (g < -0.004) deep++; }
      if (deep < n * 0.35) deep = 0;
      if (gap > -0.002) say(who + `крилата само се опират (${mm(gap)})`);
    }
    if (SHOW) console.log(who, 'допир', mm(gap), 'потънало', deep + '/' + n);
    if (!(gap < (id === 'cape' ? 0.01 : 0.006))) say(who + `виси на ${mm(gap)} от гърба`);
    if (gap < -0.045) say(who + `влиза в гърба с ${mm(-gap)}`);
    if (deep > n * 0.12) say(who + `потънало е в тялото (${deep} от ${n} лъча)`);
    // нищо в главата
    const head = heroTris(rig, [rig.head], rig.head), m = bone.matrixWorld.clone().premultiply(rig.head.matrixWorld.clone().invert()), v = new V(), c = quad ? [0, 0.01, 0] : [0, 0.12, 0];
    let inside = 0;
    for (let i = 0; i < all.length; i += 9) {
      v.set(all[i], all[i + 1], all[i + 2]).applyMatrix4(m);
      const d = [v.x - c[0], v.y - c[1], v.z - c[2]], l = Math.hypot(...d);
      if (l < 0.2 && hits(head, c, unit(...d))[1] > l + 0.004) inside++;
    }
    if (inside) say(who + `влиза в главата (${inside} точки)`);
  }
  wearBack(view, 'none');
  for (const b of [...(rig.ownBack || []), ...(rig.overBack || [])]) if (b.scale.x !== 1) say(hero + ': собственото нещо на гърба не се върна');
}
if (errors.length) { console.error(errors.slice(0, 60).join('\n')); console.error(`FAIL: ${errors.length}`); process.exit(1); }
console.log(`looks: ${HEROES.length} героя × ${COS.hat.length - 1} шапки и ${COS.back.length - 1} неща за гърба стоят на място`);
