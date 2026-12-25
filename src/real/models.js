// Modelled props (art/sculta/, packed by tools/models.mjs into src/<set>/<set>Models.js).
// A model is a list of pieces, one per material: int16 positions inside the
// piece's box and uint16 indices. Normals come back from the shared vertices
// (the modeller splits them at hard edges); UVs are made here, by the mode
// after the material key ("wood|rows:0.1"):
//   box (default)  box-projected at the texture's real size
//   rows:ov        the same, the texture scaled with the model and moved by ov,
//                  so its plank rows (0.2 m) meet the modelled planks' gaps
//   post           a log standing up: bark round the side, rings on the ends
import * as THREE from 'three';
import { clean, projectUV } from './geometry.js';

const unpacked = new WeakMap();
const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };

function pieces(model) {
  let out = unpacked.get(model);
  if (out) return out;
  out = model.map((q) => {
    const qp = new Int16Array(bytes(q.p).buffer), pos = new Float32Array(qp.length);
    for (let i = 0; i < qp.length; i++) { const k = i % 3; pos[i] = q.b[k] + (qp[i] + 32767) / 65534 * q.b[k + 3]; }
    const [key, uv = 'box'] = q.m.split('|');
    return { key, uv, pos, idx: new Uint16Array(bytes(q.i).buffer) };
  });
  unpacked.set(model, out);
  return out;
}

// a standing log: the side gets bark (u round it, v up), the ends the rings
// texture centred on the axis; returns [side, ends]
function postUV(g, tile) {
  const p = g.attributes.position, n = g.attributes.normal;
  let R = 0;
  for (let i = 0; i < p.count; i++) R = Math.max(R, Math.hypot(p.getX(i), p.getZ(i)));
  const side = [], ends = [];
  for (let t = 0; t < p.count; t += 3) {
    let ny = 0;
    for (let k = 0; k < 3; k++) ny += n.getY(t + k);
    (Math.abs(ny / 3) > 0.75 ? ends : side).push(t);
  }
  const build = (list, uvOf) => {
    const pos = new Float32Array(list.length * 9), nrm = new Float32Array(list.length * 9), uv = new Float32Array(list.length * 6);
    list.forEach((t, j) => {
      const tri = [0, 1, 2].map((k) => uvOf(t + k));
      // a triangle across the seam of the bark: bring its u together
      const C = 2 * Math.PI * R / tile[0];
      if (uvOf === bark) for (const w of tri) { const u0 = tri[0][0]; if (w[0] - u0 > C / 2) w[0] -= C; else if (u0 - w[0] > C / 2) w[0] += C; }
      for (let k = 0; k < 3; k++) {
        const i = t + k;
        pos.set([p.getX(i), p.getY(i), p.getZ(i)], (j * 3 + k) * 3);
        nrm.set([n.getX(i), n.getY(i), n.getZ(i)], (j * 3 + k) * 3);
        uv.set(tri[k], (j * 3 + k) * 2);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geo;
  };
  const bark = (i) => [Math.atan2(p.getX(i), p.getZ(i)) * R / tile[0], p.getY(i) / tile[1]];
  const rings = (i) => [p.getX(i) / (2 * R) + 0.5, p.getZ(i) / (2 * R) + 0.5];
  return [build(side, bark), build(ends, rings)];
}

// The parts ({ geo, mat }) of a model, scaled by s = [sx, sy, sz] and then
// moved by at = [x, y, z]; tile(key) gives the metres one texture repeat covers.
export function modelParts(model, tile, s = [1, 1, 1], at = [0, 0, 0]) {
  const out = [];
  for (const q of pieces(model)) {
    const pos = new Float32Array(q.pos.length);
    for (let i = 0; i < pos.length; i++) pos[i] = q.pos[i] * s[i % 3];
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setIndex(new THREE.BufferAttribute(q.idx, 1));
    g.computeVertexNormals();
    g = clean(g);
    const [mode, arg] = q.uv.split(':');
    const t = tile(q.key);
    if (mode === 'post') {
      const [side, ends] = postUV(g, tile('bark'));
      out.push({ geo: side, mat: q.key }, { geo: ends, mat: 'rings' });
    } else {
      if (mode === 'rows') projectUV(g, [t[0] * s[0], t[1] * s[2]], 0, +arg || 0);
      else projectUV(g, t);
      out.push({ geo: g, mat: q.key });
    }
  }
  for (const p of out) p.geo.translate(at[0], at[1], at[2]);
  return out;
}

/** A wheel of two rims, its axle along z, as the ones who step onto its boards from +z need it: only the rim on the far side stays
    (nobody walks through spokes), close by the boards, and the hub ends short of them. */
export function farRim(parts, end = 0.45, near = 0.38) {
  const out = [];
  for (const p of parts) {
    const P = p.geo.attributes.position, I = p.geo.index;
    if (p.mat.startsWith('bark')) { for (let i = 0; i < P.count; i++) if (P.getZ(i) > end) P.setZ(i, end); out.push(p); continue; }
    const n = I ? I.count : P.count, keep = [];
    for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k)); if (P.getZ(t[0]) + P.getZ(t[1]) + P.getZ(t[2]) < 0) keep.push(...t); }
    if (!keep.length) continue;
    p.geo.setIndex(keep).translate(0, 0, near); out.push(p);
  }
  return out;
}
