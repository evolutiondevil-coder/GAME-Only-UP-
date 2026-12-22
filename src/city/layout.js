// Where the buildings of the city stand, what height they are, and where the
// billboards, blade signs and roof beacons go. The neon and the realistic city
// share it, so both looks show the same streets. (r: the random stream; the
// neon world goes on drawing from it after the layout.)
import * as THREE from 'three';
import { evenNeon, NEONS } from '../world.js';
import { CITY_ZONES } from './cityLevel.js';
import { CPLAN, CS, smooth } from './course.js';

const TAU = Math.PI * 2;

// the middle of the city: half way from the start to the tower
export function cityCenter(course) {
  const a = course.frame(0), b = course.frame(CPLAN.TOWER_S);
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
}

// how far from that middle the route goes (m)
export function cityReach(course, c = cityCenter(course)) {
  let reach = 0;
  for (let i = 0; i < course.n; i += 8) reach = Math.max(reach, Math.hypot(course.px[i] - c.x, course.pz[i] - c.z));
  return reach;
}

// The ground is a disc far smaller than the long city: it goes with the camera.
// (By whole steps of 60 m, ten of the texture's tiles, so nothing on it moves.)
export function followGround(mesh, cam) {
  mesh.position.x = Math.round(cam.x / 60) * 60;
  mesh.position.z = Math.round(cam.z / 60) * 60;
}

// towers: { x, z, w (along the street), d (across), h, base, yaw, style (0 windows,
// 1 light strips, 2 office floors, 3 club), lit, tint, far (the horizon ring),
// walk (a roof of the route) }
export function cityLayout(level, r) {
  const routeTop = (s) => level.course.Vd(s) + 4.5;
  const center = cityCenter(level.course);
  const col = new THREE.Color();
  const C = level.course, L = level;
  const rr = (a, b) => a + (b - a) * r();
  const T = level.features.tower;
  const towers = [];
  const boards = [], blades = [], beacons = [];
  const placed = [];   // { x, z, rad } footprints, for overlaps
  const inCorridor = (x, z, margin) => {
    const pr = C.project(x, z);
    if (pr.s < C.S0 + 2 || pr.s > C.S1 - 2) return false;
    return Math.abs(pr.d) < C.lerp(C.cw, pr.s) + margin;
  };
  const nearTower = (x, z, m) => Math.hypot(x - T.x, z - T.z) < CPLAN.PLAZA_R + m;
  const overlaps = (x, z, rad) => placed.some((p) => Math.hypot(p.x - x, p.z - z) < (p.rad + rad) * 0.82);
  const footprintOk = (x, z, w, d, yaw, margin) => {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    for (const [u, v] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      // local x = depth (across), local z = width (along)
      const lx = u * d / 2, lz = v * w / 2;
      const px = x + cs * lx + sn * lz, pz = z - sn * lx + cs * lz;
      if (inCorridor(px, pz, margin) || nearTower(px, pz, 2)) return false;
    }
    return true;
  };
  const zoneOfS = (s) => { let z = 0; for (let i = 0; i < CITY_ZONES.length; i++) if (s >= CITY_ZONES[i].s0) z = i; return z; };
  const tintFor = (zi) => {
    const pal = [[0x29f6ff, 0x8a5cff, 0x00e5ff, 0xff2bd6], [0xff2bd6, 0x8a5cff, 0xff3b6b, 0x29f6ff], [0x39ffb0, 0x29f6ff, 0xb4ff1f, 0x8a5cff], [0xff8c1a, 0xff2bd6, 0xffd34d, 0x8a5cff], [0xff3b6b, 0xff2bd6, 0xff8c1a, 0x8a5cff]][zi];
    return pal[Math.floor(r() * pal.length)];
  };
  const addTower = (t) => {
    towers.push(t);
    placed.push({ x: t.x, z: t.z, rad: Math.hypot(t.w, t.d) / 2 });
    const topY = (t.base || 0) + t.h;
    if (topY > 70 && r() < 0.6) beacons.push(t.x, topY + 1.2, t.z);
  };

  // the canyon: two rows on each side of the route
  for (const sg of [1, -1]) {
    let s = C.S0 + 6;
    while (s < C.S1 - 10) {
      const w = rr(11, 24);
      const sc = s + w / 2;
      const f = C.frame(sc);
      const yaw = Math.atan2(f.tx, f.tz);
      let edge = 0;
      for (let k = 0; k <= 4; k++) edge = Math.max(edge, C.lerp(C.cw, s + w * k / 4));
      edge += 2.6;
      const depth = rr(12, 22);
      const p = C.toWorld(sc, sg * (edge + depth / 2));
      const zi = zoneOfS(Math.max(0, Math.min(CPLAN.TOWER_S, sc)));
      const H = routeTop(Math.max(-5, Math.min(C.sMax, sc)));
      if (footprintOk(p.x, p.z, w, depth, yaw, 2.4) && !overlaps(p.x, p.z, Math.hypot(w, depth) / 2)) {
        // the height: towers that rise far above, roofs just under the route, now and then a low one to see out
        const u = r();
        const tallP = zi === 0 ? 0.32 : 0.6, midP = zi === 0 ? 0.85 : 0.86;
        let h;
        if (u < tallP) h = H + rr(16, 70) + (r() < 0.12 ? rr(40, 90) : 0);
        else if (u < midP) h = H - rr(3, 9);
        else h = Math.max(8, H - rr(14, 24));
        h = Math.max(6, Math.round(h / 3.4) * 3.4);
        const style = zi === 3 && r() < 0.55 ? 3 : r() < 0.6 ? 0 : r() < 0.55 ? 1 : 2;
        const tint = tintFor(zi);
        const t = { x: p.x, z: p.z, w, d: depth, h, yaw, style, lit: 0.25 + r() * 0.4, tint, far: 0 };
        addTower(t);
        // a narrower top on some tall ones
        if (h > H + 25 && r() < 0.4) {
          const h2 = Math.round((8 + r() * h * 0.3) / 3.4) * 3.4;
          towers.push({ x: p.x, z: p.z, w: w * 0.62, d: depth * 0.62, h: h2, base: h, yaw, style: r() < 0.5 ? 1 : 0, lit: 0.3 + r() * 0.3, tint, far: 0 });
        }
        // billboards and blade signs on the face towards the route
        const nx = -f.tz * sg, nz = f.tx * sg;     // out of the canyon
        if (h > H - 2 && r() < (zi === 1 ? 0.75 : 0.42)) {
          const bw = Math.min(w * 0.8, rr(7, 13)), bh = bw * rr(0.45, 0.62);
          const by = Math.max(bh / 2 + 4, Math.min(h - bh / 2 - 2, H + rr(-7, 12)));
          boards.push({ x: p.x - nx * (depth / 2 + 0.35), y: by, z: p.z - nz * (depth / 2 + 0.35), yaw: Math.atan2(-nx, -nz), w: bw, h: bh });
        }
        if (h > H + 4 && r() < (zi === 1 || zi === 3 ? 0.6 : 0.35)) {
          const end = r() < 0.5 ? -1 : 1;
          const bh = rr(7, 12), by = Math.min(h - bh / 2 - 1.5, H + rr(-4, 10));
          const ex = p.x + f.tx * end * (w / 2 - 1.2) - nx * (depth / 2 + 1.0), ez = p.z + f.tz * end * (w / 2 - 1.2) - nz * (depth / 2 + 1.0);
          blades.push({ x: ex, y: by, z: ez, yaw: Math.atan2(f.tx, f.tz), w: 1.5, h: bh });
        }
        // the second row: taller, further back
        const depth2 = rr(14, 24), w2 = w * rr(0.8, 1.2);
        const p2 = C.toWorld(sc + rr(-3, 3), sg * (edge + depth + rr(5, 10) + depth2 / 2));
        if (footprintOk(p2.x, p2.z, w2, depth2, yaw, 6) && !overlaps(p2.x, p2.z, Math.hypot(w2, depth2) / 2)) {
          const h2 = Math.round((H + rr(20, 110)) / 3.4) * 3.4;
          addTower({ x: p2.x, z: p2.z, w: w2, d: depth2, h: h2, yaw, style: r() < 0.55 ? 0 : r() < 0.5 ? 1 : 2, lit: 0.25 + r() * 0.35, tint: tintFor(zi), far: 0 });
        }
      }
      s += w + rr(2.5, 6);
    }
  }
  // across the street behind the start, and behind the tower
  for (const [sEnd, dirK] of [[-24, -1], [C.sMax + 16, 1]]) {
    const f = C.frame(sEnd);
    const W = C.lerp(C.cw, sEnd) + 6;
    const p = C.toWorld(sEnd + dirK * 10, 0);
    addTower({ x: p.x, z: p.z, w: 18, d: W * 2 + 8, h: Math.round((routeTop(Math.max(0, Math.min(C.sMax, sEnd))) + 50) / 3.4) * 3.4, yaw: Math.atan2(f.tx, f.tz), style: 0, lit: 0.4, tint: 0x8a5cff, far: 0 });
  }
  // the blocks of the city round it, on a 34 m grid (as far past the route
  // as round the first, shorter one)
  const cx = center.x, cz = center.z;
  const reach = cityReach(C, center);
  const extra = Math.max(0, reach - 302), RB = 560 + extra, NG = Math.ceil(RB / 34);
  for (let gx = -NG; gx <= NG; gx++) {
    for (let gz = -NG; gz <= NG; gz++) {
      const x = Math.round(cx / 34) * 34 + gx * 34, z = Math.round(cz / 34) * 34 + gz * 34;
      const dist = Math.hypot(x - cx, z - cz);
      if (dist > RB) continue;
      const pr = C.project(x, z);
      const off = Math.abs(pr.d) - C.lerp(C.cw, pr.s);
      if (off < 40 && pr.s > C.S0 + 2 && pr.s < C.S1 - 2) continue;
      // no deeper into the city than on the first, short route: round the
      // long one the disc is huge, and what lies further from the way is
      // hidden in the haze anyway (the neon city drew all 22 000 of them)
      if (off > 420) continue;
      if (nearTower(x, z, 30)) continue;
      const n = 1 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        const bw = 24;
        const w = n === 1 ? bw : bw / 2 - 1, d = n <= 2 ? bw : bw / 2 - 1;
        const ox = n === 1 ? 0 : (k % 2 ? 1 : -1) * (bw / 4 + 0.5);
        const oz = n <= 2 ? 0 : (k < 2 ? -1 : 1) * (bw / 4 + 0.5);
        if (overlaps(x + ox, z + oz, Math.hypot(w, d) / 2 * 0.7)) continue;
        const far = smooth(120, 520 + extra, dist);
        let h = 14 + r() * 40 + far * r() * 110;
        if (r() < 0.06) h += 40 + r() * 80;
        h = Math.round(h / 3.4) * 3.4;
        const t = { x: x + ox, z: z + oz, w, d, h, style: r() < 0.62 ? 0 : r() < 0.55 ? 1 : 2, lit: 0.25 + r() * 0.4, tint: NEONS[Math.floor(r() * NEONS.length)], far: 0 };
        towers.push(t);
        if (h > 60 && r() < 0.5) beacons.push(t.x, h + 1.2, t.z);
      }
    }
  }
  // a far ring of tall silhouettes against the glowing horizon (within sight
  // of the far end of the route)
  for (let i = 0; i < 240; i++) {
    const a = r() * TAU, rad = 640 + extra + r() * (260 - Math.min(80, extra));
    const w = 18 + r() * 30, h = 60 + r() * r() * 280;
    towers.push({ x: cx + Math.cos(a) * rad, z: cz + Math.sin(a) * rad, w, d: w * (0.7 + r() * 0.6), h, yaw: r() * Math.PI, style: r() < 0.7 ? 0 : 1, lit: 0.3, tint: NEONS[Math.floor(r() * NEONS.length)], far: 1 });
  }
  // the roofs of the route are buildings too (walkable: brighter trim and tiles)
  for (const c of L.colliders) {
    if (!(c.tall && c.shape === 'box') || c.type === 'tower') continue;
    const top = c.y + c.hy;
    towers.push({ x: c.x, z: c.z, w: c.hz * 2, d: c.hx * 2, h: top, yaw: c.yaw, style: r() < 0.6 ? 0 : 2, lit: 0.3 + r() * 0.3, tint: evenNeon(col.setHex(CITY_ZONES[c.zone].color)).getHex(), far: 0, walk: 1 });
  }

  return { center, reach, towers, boards, blades, beacons };
}
