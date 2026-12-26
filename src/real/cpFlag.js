// The checkpoints: one look for all the maps, like no other step, so that one
// is known from several steps away:
//   - a tall flag beside the platform, its cloth across the way one comes by;
//   - a bright rim round the edge of the platform, running while it waits;
//   - a badge on the floor: a flag while it waits, a tick once it is yours.
// Orange: not reached yet. Green: saved. (Without checkpoints, in the hardcore
// mode, the badge and the rim are not drawn and the flag hangs grey.)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { placesOf } from '../level.js';
import { poleSolid, poleSpot } from '../flagPole.js';
import { makeCloth, poleGeometry, poleMaterial } from './flag.js';

export const CP = { WAIT: 0xff6a0a, DONE: 0x0a9a38, NONE: 0xdedad2, W: 2.0, H: 1.25, POLES: [4.6, 4.1, 3.6], UP: 0.025 };
const WAIT = new THREE.Color(CP.WAIT), DONE = new THREE.Color(CP.DONE), NONE = new THREE.Color(CP.NONE), LAMP = [new THREE.Color(0xffa040), new THREE.Color(0x55ff77)], TAU = Math.PI * 2;

/** how wide the badge on the floor of a checkpoint is, and whether its edge gets the bright rim */
export const badgeOf = (c) => { const m = c.shape === 'cyl' ? c.r : Math.min(c.hx, c.hz); return { r: Math.min(1.7, m * 0.6), rim: m < 3.6 && !c.sign }; };

/**
 * The badge and the rim in one mesh, in the frame of the platform (y = 0: its
 * top). aQ: where in the badge (x, z of -1..1), or how far round the rim and
 * across it; and which of the two.
 */
export function badgeGeometry(c, turn = 0) {
  const parts = [], { r, rim } = badgeOf(c), add = (pos, nor, q, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx); parts.push(g); };
  { const p = [0, CP.UP, 0], n = [0, 1, 0], q = [0, 0, 0], I = [], N = 40; for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, x = Math.sin(a), z = Math.cos(a); p.push(x * r, CP.UP, z * r); n.push(0, 1, 0); q.push(Math.sin(a - turn), Math.cos(a - turn), 0); if (i) I.push(0, i, i + 1); } add(p, n, q, I); }
  if (rim) {
    // its section: from the inside of the top, over the edge, down the side
    const sec = [[-0.19, CP.UP, 0, 1, 0], [0.02, CP.UP, 0, 1, 0.45], [0.045, CP.UP - 0.03, 1, 0, 0.5], [0.045, -0.24, 1, 0, 1]], cyl = c.shape === 'cyl', p = [], n = [], q = [], I = [], N = cyl ? 48 : 4, len = cyl ? c.r * TAU : 4 * (c.hx + c.hz), M = sec.length; let far = 0;
    const at = (i) => { if (cyl) { const a = (i / N) * TAU; return [Math.sin(a), Math.cos(a), c.r]; } const k = i % 4; return [k === 1 || k === 2 ? 1 : -1, k === 2 || k === 3 ? 1 : -1, 0]; };
    for (let i = 0; i <= N; i++) { const [sx, sz, R] = at(i); if (i) far += cyl ? len / N : 2 * (i % 2 ? c.hx : c.hz); for (const [o, y, out, up, v] of sec) { p.push(cyl ? sx * (R + o) : sx * (c.hx + o), y, cyl ? sz * (R + o) : sz * (c.hz + o)); const l = Math.hypot(sx * out, up, sz * out) || 1; n.push(sx * out / l, up / l, sz * out / l); q.push(far / len, v, 1); } if (i) for (let k = 0; k < M - 1; k++) { const a = (i - 1) * M + k, b = a + M; I.push(...(cyl ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); } }
    add(p, n, q, I);
  }
  return mergeGeometries(parts);
}

/** what they are made of: uOn 0 waits .. 1 saved, uHit 1..0 just after it is taken; k: how much it shines by itself; neon: light and nothing else
 *  (the white is held down there, or the glow of the picture would wash the sign out) */
export function badgeMaterial(k = 0.38, dash = 14, neon = false) {
  const mat = new (neon ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial)({ color: 0xffffff, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), u = { uOn: { value: 0 }, uHit: { value: 0 }, uT: { value: 0 }, uDash: { value: dash }, uK: { value: k }, uC0: { value: WAIT }, uC1: { value: DONE } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute vec3 aQ; varying vec3 vQ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vQ = aQ;');
    sh.fragmentShader = `uniform float uOn, uHit, uT, uDash, uK; uniform vec3 uC0, uC1; varying vec3 vQ;
float cpSeg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
float cpTri(vec2 p, vec2 a, vec2 b, vec2 c) { vec2 e0 = b - a, e1 = c - b, e2 = a - c, v0 = p - a, v1 = p - b, v2 = p - c, n0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0), n1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0), n2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x); vec2 d = min(min(vec2(dot(n0, n0), s * (v0.x * e0.y - v0.y * e0.x)), vec2(dot(n1, n1), s * (v1.x * e1.y - v1.y * e1.x))), vec2(dot(n2, n2), s * (v2.x * e2.y - v2.y * e2.x))); return -sqrt(d.x) * sign(d.y); }
` + sh.fragmentShader
      .replace('#include <map_fragment>', `
  // (just taken: the new colour spreads from the middle)
  float cpR = (1.0 - uHit) * 1.25, cpN = vQ.z < 0.5 && uHit > 0.001 ? smoothstep(0.02, -0.02, length(vQ.xy) - cpR) * step(0.5, uOn) : step(0.5, uOn);
  vec3 cpC = mix(uC0, uC1, cpN), cpW = vec3(${neon ? '0.62' : '0.95'}), cpD = vec3(0.012, 0.018, 0.045); float cpE = uK;
  if (vQ.z < 0.5) {
    float r = length(vQ.xy), w = max(fwidth(r), 1e-4); vec2 p = vec2(-vQ.x, vQ.y);
    vec3 c = mix(cpC, cpW, smoothstep(0.72 - w, 0.72 + w, r)); c = mix(c, cpD, smoothstep(0.9 - w, 0.9 + w, r));
    // the flag on its pole, or the tick
    float flag = min(cpSeg(p, vec2(-0.2, -0.46), vec2(-0.2, 0.46)) - 0.055, cpTri(p, vec2(-0.2, 0.47), vec2(-0.2, -0.03), vec2(0.42, 0.22)) - 0.02);
    float tick = min(cpSeg(p, vec2(-0.34, 0.0), vec2(-0.09, -0.26)), cpSeg(p, vec2(-0.09, -0.26), vec2(0.37, 0.28))) - 0.09;
    float d = cpN < 0.5 ? flag : tick; c = mix(cpW, c, smoothstep(-w, w, d));
    c = mix(c, cpW, uHit * smoothstep(0.14, 0.0, abs(r - cpR)));
    diffuseColor.rgb = c;
  } else {
    // the rim: it runs round while it waits, and is whole once it is yours
    float f = fract(vQ.x * uDash - uT * 0.55), w = fwidth(vQ.x * uDash) + 1e-4; w = min(w, 0.3);
    float k = smoothstep(0.0, w, f) * (1.0 - smoothstep(0.42, 0.42 + w, f)) * (1.0 - cpN); diffuseColor.rgb = mix(cpC, cpW, k); cpE = uK * 1.35;
    float v = fwidth(vQ.y) + 1e-4, e = min(vQ.y, 1.0 - vQ.y); diffuseColor.rgb = mix(cpD, diffuseColor.rgb, smoothstep(0.075 - v, 0.075 + v, e));   // (a dark line along both edges)
  }
  cpE += uHit * 0.4;${neon ? ' diffuseColor.rgb *= 1.0 + 0.12 * uHit;' : ''}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * cpE;');
  };
  mat.customProgramCacheKey = () => (neon ? 'cpBadgeNeon' : 'cpBadge'); mat.userData.u = u;
  return mat;
}

/** the way one comes to checkpoint i by, and the way on (unit vectors) */
export function waysOf(level, i) {
  const cp = level.checkpoints[i], c = level.colliders[cp.id], k = level.path.findIndex((p) => p.ids.includes(cp.id)), b = k > 0 ? level.colliders[level.path[k - 1].ids[0]] : null, unit = (x, z) => { const l = Math.hypot(x, z); return l > 0.05 ? { x: x / l, z: z / l } : null; };
  const on = unit(cp.nx - c.x, cp.nz - c.z) || { x: 0, z: 1 }; return { on, by: (b && unit(c.x - b.x, c.z - b.z)) || on };
}

/** what stands near a checkpoint: every place of every solid that could be in the way of its flag */
function around(level, c, top) {
  const out = []; for (const q of level.colliders) {
    if (q === c || q.kind === 'ground' || q.type === 'flagpole' || Math.abs(q.x - c.x) > 40 || Math.abs(q.z - c.z) > 40) continue;
    for (const [x, y, z] of q.dynamic ? placesOf(q) : [[q.x, q.y, q.z]]) { const R = q.shape === 'cyl' ? q.r : Math.hypot(q.hx, q.hz); if (y - q.hy < top + 5.5 && y + q.hy + 2.2 > top && Math.hypot(x - c.x, z - c.z) < R + 9) out.push([q, x, y, z, R]); }
  } return out;
}
/** is there room for the cloth from (x, z) along (ux, uz), y0 to y1 (over a step: also for the head of who stands there) */
export function clothFits(near, x, z, ux, uz, y0, y1) {
  for (const [q, qx, qy, qz, R] of near) {
    if (qy - q.hy > y1 + 0.15 || qy + q.hy + 2.1 < y0) continue; const cs = Math.cos(q.yaw || 0), sn = Math.sin(q.yaw || 0);
    for (let k = 0; k <= CP.W + 0.1; k += 0.3) { const dx = x + ux * k - qx, dz = z + uz * k - qz; if (q.shape === 'cyl' ? Math.hypot(dx, dz) < R + 0.2 : Math.abs(cs * dx - sn * dz) < q.hx + 0.2 && Math.abs(sn * dx + cs * dz) < q.hz + 0.2) return false; }
  }
  return true;
}

/** does a pole at (x, z), y0 to y1, stand in none of what is near */
function poleFree(near, x, z, y0, y1) {
  for (const [q, qx, qy, qz] of near) { if (qy - q.hy > y1 || qy + q.hy < y0 || q.solid === false) continue; const dx = x - qx, dz = z - qz, cs = Math.cos(q.yaw || 0), sn = Math.sin(q.yaw || 0); if (q.shape === 'cyl' ? Math.hypot(dx, dz) < q.r + 0.1 : Math.abs(cs * dx - sn * dz) < q.hx + 0.1 && Math.abs(sn * dx + cs * dz) < q.hz + 0.1) return false; }
  return true;
}

/**
 * The flag, the rim and the badge of checkpoint i. out: which side of the
 * platform its pole stands on; fits(x, z, y): is (x, z) free over the ground.
 */
export function makeCheckpoint(level, i, { out, glow, wind = 1, paint, trim, shine = 0.38, fits = null }) {
  const cp = level.checkpoints[i], c = level.colliders[cp.id], { on, by } = waysOf(level, i), near = around(level, c, cp.y); let at = poleSpot(c, out.x, out.z);
  // (a trunk or a wall on that side: the nearest free side that is not the way on)
  if (!poleFree(near, at.x, at.z, cp.y - 0.3, cp.y + 3)) for (const a of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, Math.PI]) { const o = { x: out.x * Math.cos(a) - out.z * Math.sin(a), z: out.x * Math.sin(a) + out.z * Math.cos(a) }, s = poleSpot(c, o.x, o.z); if (o.x * on.x + o.z * on.z < 0.7 && poleFree(near, s.x, s.z, cp.y - 0.3, cp.y + 3)) { out = o; at = s; break; } }
  // the cloth lies across the way one comes by, out over the edge and away from the way on
  const ways = [[-by.z, by.x], [by.z, -by.x], [out.x, out.z]].map(([x, z]) => ({ x, z, k: x * out.x + z * out.z - 0.8 * Math.max(0, x * on.x + z * on.z) })); if (ways[1].k > ways[0].k) [ways[0], ways[1]] = [ways[1], ways[0]];
  let best = null; for (const h of CP.POLES) { for (const w of ways) if (w.k > -0.35 && clothFits(near, at.x, at.z, w.x, w.z, cp.y + h - CP.H - 0.2, cp.y + h) && (!fits || fits(at.x + w.x * CP.W, at.z + w.z * CP.W, cp.y + h - CP.H - 0.4))) { best = { h, w }; break; } if (best) break; }
  const { h, w } = best || { h: CP.POLES[CP.POLES.length - 1], w: { x: out.x, z: out.z } };
  poleSolid(level, at.x, cp.y, at.z, h);
  const g = new THREE.Group(); g.position.set(at.x, cp.y, at.z);
  const pole = new THREE.Mesh(poleGeometry(out.x, out.z, { h, r: 0.05, ...(paint && { paint }), ...(trim && { trim }) }), poleMaterial()); pole.castShadow = true; g.add(pole);
  const { mesh: cloth, mat: clothMat, t } = makeCloth({ w: CP.W, h: CP.H, wind: wind * 0.8 }); cloth.position.set(w.x * 0.05, h - 0.12, w.z * 0.05); cloth.rotation.y = Math.atan2(-w.z, w.x); g.add(cloth);
  const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: LAMP[0], blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0 })); lamp.position.y = h + 0.2; g.add(lamp);
  let badge = null; if (i > 0) { badge = new THREE.Mesh(badgeGeometry(c, c.shape === 'cyl' ? 0 : Math.atan2(by.x, by.z) - (c.yaw || 0)), badgeMaterial(shine)); badge.receiveShadow = true; badge.position.set(c.x - at.x, 0, c.z - at.z); badge.rotation.y = c.shape === 'cyl' ? Math.atan2(by.x, by.z) : c.yaw || 0; g.add(badge); }
  return { i, g, cloth, clothMat, shader: { t }, lamp, badge, u: badge && badge.material.userData.u, h, w, fits: !!best, on: 0, target: 0, flash: 0, phase: i * 1.7 };
}

/** checkpoint `active` is the last one taken (-1: there are none in this mode) */
export function setCheckpoints(flags, active, flash) {
  for (const f of flags) { f.target = active >= 0 && f.i <= active ? 1 : 0; f.none = active < 0; f.current = f.i === active; f.next = active >= 0 && f.i === active + 1; if (flash && f.current) f.flash = 1; else f.on = f.target; if (f.badge) f.badge.visible = !f.none; }
}

export function updateCheckpoints(flags, t, dt) {
  for (const f of flags) {
    if (!f.g.visible) continue;
    f.shader.t.value = t + f.phase; f.on += (f.target - f.on) * Math.min(1, dt * 7); f.flash = Math.max(0, f.flash - dt * 1.5);
    f.clothMat.color.copy(f.none ? NONE : f.on > 0.5 ? DONE : WAIT); f.clothMat.emissive.copy(f.clothMat.color).multiplyScalar(f.none ? 0 : 0.42 + f.flash * 0.3);
    // the lamp on the pole: the next one calls, the last one taken burns green (others are not drawn at all)
    f.lamp.visible = !!(f.current || f.next); f.lamp.material.color.copy(LAMP[f.current ? 1 : 0]); f.lamp.material.opacity = 0.75 + 0.25 * Math.sin(t * (f.next ? 5 : 3)); f.lamp.scale.setScalar(1.5 + f.flash * 4);
    if (f.u) { f.u.uOn.value = f.on; f.u.uHit.value = f.flash; f.u.uT.value = t; }
  }
}

// ---------------------------------------------------------------- the neon look (its scene has no lights)
/** the same badge and rim, shining by themselves; instead of the flag the badge also hangs high over the platform, in a pillar of light */
export function neonCheckpoints(scene, level) {
  const beamGeo = new THREE.CylinderGeometry(0.6, 0.6, 9, 24, 1, true).translate(0, 4.5, 0), signGeo = badgeGeometry({ shape: 'cyl', r: 1.3 / 0.6, sign: 1 }), list = [];
  level.checkpoints.forEach((cp, i) => {
    if (cp.goal || !i) return; const c = level.colliders[cp.id], { by } = waysOf(level, i), cyl = c.shape === 'cyl', turn = Math.atan2(by.x, by.z), mat = badgeMaterial(0, 14, true), g = new THREE.Group(); g.position.set(c.x, cp.y, c.z);
    const badge = new THREE.Mesh(badgeGeometry(c, cyl ? 0 : turn - (c.yaw || 0)), mat); badge.rotation.y = cyl ? turn : c.yaw || 0;
    const sign = new THREE.Mesh(signGeo, mat); sign.position.y = 4.1; sign.rotation.set(-Math.PI / 2, 0, 0, 'YXZ');
    const beamMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), beam = new THREE.Mesh(beamGeo, beamMat);
    g.add(badge, sign, beam); scene.add(g); list.push({ i, g, badge, sign, beam, beamMat, u: mat.userData.u, on: 0, target: 0, flash: 0 });
  });
  return list;
}
export function setNeonCheckpoints(list, active, flash) {
  for (const v of list) { v.target = active >= 0 && v.i <= active ? 1 : 0; v.g.visible = active >= 0; if (flash && v.i === active) v.flash = 1; else v.on = v.target; v.beamMat.color.setHex(v.target ? 0x39ff8a : 0xff8a2a); }
}
/** the sign and the pillar go out as one comes close, so they never hide the view; off: how far off that is on the hero's own screen */
export function updateNeonCheckpoints(list, t, dt, cam, off = 4) {
  for (const v of list) {
    if (!v.g.visible) continue; const dx = cam.x - v.g.position.x, dz = cam.z - v.g.position.z, d = Math.hypot(dx, dz), k = Math.min(1, Math.max(0, (d - off - 3) / 5));
    v.on += (v.target - v.on) * Math.min(1, dt * 7); v.flash = Math.max(0, v.flash - dt * 1.5); v.u.uOn.value = v.on; v.u.uHit.value = v.flash; v.u.uT.value = t;
    v.beamMat.opacity = (v.target ? 0.08 : 0.16) * k; v.beam.visible = v.sign.visible = k > 0.01; v.sign.scale.setScalar(Math.max(0.01, k)); v.sign.rotation.y = Math.atan2(dx, dz) + Math.PI; v.sign.position.y = 4.1 + Math.sin(t * 1.6 + v.i) * 0.12;
  }
}
