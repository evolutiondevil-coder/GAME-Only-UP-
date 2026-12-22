// Geometry helpers for the realistic world. Everything is built at its true
// size in metres and gets "box-projected" UVs, so textures keep a constant
// real-world scale on every platform no matter how long or wide it is.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const KEEP = ['position', 'normal', 'uv'];

export function clean(geo) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (!KEEP.includes(name)) g.deleteAttribute(name);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.clearGroups();
  return g;
}

// UVs from local position, choosing the projection plane per vertex by its normal.
export function projectUV(geo, tile, ou = 0, ov = 0) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i) * Math.sign(n.getX(i) || 1); v = p.getY(i); }
    else { u = -p.getX(i) * Math.sign(n.getZ(i) || 1); v = p.getY(i); }
    uv[i * 2] = u / tile[0] + ou;
    uv[i * 2 + 1] = v / tile[1] + ov;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

export function box(w, h, d, bevel, tile, ou = 0, ov = 0) {
  const r = Math.max(0.001, Math.min(bevel, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  const g = bevel > 0 ? new RoundedBoxGeometry(w, h, d, bevel >= 0.035 ? 2 : 1, r) : new THREE.BoxGeometry(w, h, d);
  return projectUV(clean(g), tile, ou, ov);
}

// Cylinder with bevelled rims: lathe side + flat caps; side UVs wrap around (u = arc length).
export function cylinder(r, h, bevel, tile, seg = 32, ou = 0, ov = 0, caps = true) {
  const b = Math.max(0.001, Math.min(bevel, r * 0.4, h * 0.45));
  const pts = [];
  const steps = 3;
  for (let i = 0; i <= steps; i++) {               // bottom bevel arc
    const a = -Math.PI / 2 + (i / steps) * Math.PI / 2;
    pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, -h / 2 + b + Math.sin(a) * b));
  }
  for (let i = 0; i <= steps; i++) {               // top bevel arc
    const a = (i / steps) * Math.PI / 2;
    pts.push(new THREE.Vector2(r - b + Math.cos(a) * b, h / 2 - b + Math.sin(a) * b));
  }
  const side = new THREE.LatheGeometry(pts, seg);
  // lathe UVs: recompute as (arc length, height) in metres
  const pos = side.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  const nP = pts.length;
  for (let i = 0; i < pos.count; i++) {
    const col = Math.floor(i / nP);
    const phi = (col / seg) * Math.PI * 2;
    uv[i * 2] = (phi * r) / tile[0] + ou;
    uv[i * 2 + 1] = pos.getY(i) / tile[1] + ov;
  }
  side.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const parts = [clean(side)];
  if (caps) {
    // (the caps start a quarter turn round, where the lathe's corners are: with a
    // number of sides that 4 does not divide, a hexagon's say, the lid was turned
    // against the column and its corners stuck out of the sides)
    const top = new THREE.CircleGeometry(r - b + 0.0005, seg, -Math.PI / 2).rotateX(-Math.PI / 2).translate(0, h / 2, 0);
    const bot = new THREE.CircleGeometry(r - b + 0.0005, seg, Math.PI / 2).rotateX(Math.PI / 2).translate(0, -h / 2, 0);
    parts.push(projectUV(clean(top), tile, ou, ov), projectUV(clean(bot), tile, ou, ov));
  }
  return mergeGeometries(parts);
}

// Steel I-beam running along z.
export function iBeam(w, h, len, t, tile) {
  const s = new THREE.Shape();
  const web = t * 0.8;
  s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, -h / 2 + t); s.lineTo(web / 2, -h / 2 + t);
  s.lineTo(web / 2, h / 2 - t); s.lineTo(w / 2, h / 2 - t); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2);
  s.lineTo(-w / 2, h / 2 - t); s.lineTo(-web / 2, h / 2 - t); s.lineTo(-web / 2, -h / 2 + t); s.lineTo(-w / 2, -h / 2 + t);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, -len / 2);
  g.computeVertexNormals();
  return projectUV(clean(g), tile);
}

/** the same, each piece with its own two colours at its corners ([r, g, b, a] in 0..255; see MaterialLib.shared) */
export function mergeTinted(list) {
  return mergeGeometries(list.map(({ geo, tint, mul }) => {
    const g = clean(geo), n = g.attributes.position.count, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { a.set(tint, i * 4); b.set(mul, i * 4); }
    g.setAttribute('aTint', new THREE.BufferAttribute(a, 4, true));
    g.setAttribute('aMul', new THREE.BufferAttribute(b, 4, true));
    return g;
  }));
}

export function merge(list) {
  if (!list.length) return null;
  return mergeGeometries(list.map(clean));
}

export function place(geo, x, y, z, yaw = 0, rx = 0, rz = 0) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, yaw, rz, 'YXZ'));
  m.setPosition(x, y, z);
  return geo.applyMatrix4(m);
}

// Flat ring facing up at height y, world-scaled UVs. Rings that share a radius
// and a segment count share their edge vertices exactly, so neighbouring rings
// meet without cracks and never overlap (no flickering coplanar layers).
export function annulus(r0, r1, y, tile, seg = 128) {
  // rings across the width too: a 30 m long sliver triangle wobbles (see disc.js)
  const g = new THREE.RingGeometry(r0, r1, seg, Math.max(1, Math.ceil((r1 - r0) / 2.5))).rotateX(-Math.PI / 2).translate(0, y, 0);
  return projectUV(clean(g), tile);
}
