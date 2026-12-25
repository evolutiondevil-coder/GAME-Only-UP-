import { THREE, M, E, put, box, cyl, cone, ball, tor, group, rock, flat, hero, text, canvasTex, sky, sun, frame, at, rnd, srand } from './kit.js';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
const PI = Math.PI, TAU = PI * 2; const C = { o: '#ff6a1f', y: '#ffc400', b: '#1557ff', g: '#12b76a', p: '#ff3d8b', k: '#15171c', w: '#f3f1ea', t: '#00b8c9', r: '#ef2f2f', v: '#7a3df0' };
const ply = (sc, W, H, col = ['#e6cfa6', '#dcc194', '#ebd7b2']) => {
  const PW = 4.2, PH = 5.4; for (let i = -Math.ceil(W / PW / 2); i <= Math.ceil(W / PW / 2); i++) for (let j = -Math.ceil(H / PH / 2); j <= Math.ceil(H / PH / 2); j++) {
    const t = canvasTex(840, 1080, (g, w, h) => { g.fillStyle = col[(rnd() * 3) | 0]; g.fillRect(0, 0, w, h); for (let k = 0; k < 420; k++) { const x = rnd(0, w), a = rnd(2, 14); g.strokeStyle = `rgba(${rnd() > 0.45 ? '140,96,46' : '255,244,214'},${rnd(0.03, 0.12)})`; g.lineWidth = rnd(0.6, 3); g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 40) g.lineTo(x + Math.sin(y * 0.006 + x) * a, y); g.stroke(); } for (let k = 0; k < 2; k++) { const x = rnd(80, w - 80), y = rnd(80, h - 80); for (let q = 9; q > 0; q--) { g.strokeStyle = `rgba(120,78,36,${0.16})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, q * 3, q * 9, 0, 0, TAU); g.stroke(); } } for (let x = 60; x < w; x += 120) for (let y = 60; y < h; y += 120) { g.fillStyle = 'rgba(60,38,18,.85)'; g.beginPath(); g.arc(x, y, 5.5, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,248,228,.55)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y + 1.4, 6, 0.3, 2.8); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.16)'; for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(20, 70), rnd(12, 40), rnd(0, 3), 0, TAU); g.fill(); } });
    const m = put(sc, box(PW - 0.035, PH - 0.035, 0.2, 0.02), new THREE.MeshStandardMaterial({ map: t, roughness: 0.72 }), i * PW, j * PH, -0.1); m.castShadow = false; for (const a of [-1, 1]) for (const b of [-1, 1]) put(sc, cyl(0.035, 0.035, 0.02, 12), M('#8d8f94', 0.35, { metalness: 0.8 }), i * PW + a * (PW / 2 - 0.14), j * PH + b * (PH / 2 - 0.14), 0.005, PI / 2);
  }
};
// a climbing hold: a smooth lump with a lip on top and a bolt
const hold = (sc, x, y, kind, c, s = 1, rz = 0, lit = 0) => {
  const g = group(sc, x, y, 0, 0, s); g.rotation.z = rz; const q = new THREE.SphereGeometry(0.5, 48, 32), p = q.attributes.position, f1 = rnd(0, 6), f2 = rnd(0, 6);
  for (let i = 0; i < p.count; i++) { let X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); const a = Math.atan2(Y, X), l = 1 + 0.07 * Math.sin(a * 3 + f1) + 0.05 * Math.sin(a * 5 + f2); X *= l; Y *= l;
    if (kind === 0) { X *= 1.35; Y *= 0.82; if (Y > 0) Z *= 1 - 0.55 * Math.max(0, 1 - Math.abs(Y - 0.24) * 5) * (Z > 0 ? 1 : 0); }   // a jug
    else if (kind === 1) { Y *= 0.42; X *= 1.25; Z *= 0.75; if (Y > 0.08) Z *= 0.8; }                                          // a crimp
    else if (kind === 2) { X *= 1.25; Y *= 1.12; Z *= 0.78; }                                                                // a sloper
    else if (kind === 3) { const h = Math.exp(-((X - 0.0) ** 2 + (Y - 0.08) ** 2) * 26); Z = Z > 0 ? Z * 0.95 - h * 0.42 : Z; }                       // a pocket
    else { Y *= 1.5; X *= 0.55; Z *= 0.9; }                                                                                   // a pinch
    p.setXYZ(i, X, Y, Math.max(-0.02, Z * 0.95)); }
  q.computeVertexNormals(); const m = put(g, q, M(c, 0.55)); const bz = kind === 3 ? 0.14 : kind === 1 ? 0.33 : 0.4; put(g, cyl(0.075, 0.075, 0.07, 20), M('#c9cdd4', 0.3, { metalness: 0.9 }), kind === 3 ? 0.25 : 0, kind === 0 ? -0.12 : -0.02, bz, PI / 2); put(g, cyl(0.042, 0.042, 0.08, 6), M('#1c1d20', 0.6), kind === 3 ? 0.25 : 0, kind === 0 ? -0.12 : -0.02, bz + 0.002, PI / 2);
  if (lit) { const R = kind === 0 || kind === 2 ? 0.86 : 0.74; put(sc, tor(R * s, 0.035, 64), E(lit, 3.2), x, y, 0.03).castShadow = false; const t = canvasTex(256, 256, (k) => { const e = k.createRadialGradient(128, 128, 40, 128, 128, 128); e.addColorStop(0, lit); e.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = e; k.fillRect(0, 0, 256, 256); }); const pl = put(sc, new THREE.PlaneGeometry(R * s * 3.4, R * s * 3.4), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.55, depthWrite: false }), x, y, 0.012); pl.castShadow = pl.receiveShadow = false; pl.userData.noAO = 1; }
  return g;
};
const volume = (sc, x, y, R, d, c, rz = 0, n = 3) => { const v = []; for (let i = 0; i < n; i++) { const a = rz + i / n * TAU; v.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0)); } v.push(new THREE.Vector3(Math.cos(rz + 0.7) * R * 0.22, Math.sin(rz + 0.7) * R * 0.22, d)); if (n > 3) v.push(new THREE.Vector3(-Math.cos(rz) * R * 0.3, -Math.sin(rz) * R * 0.2, d * 0.85)); const m = put(sc, new ConvexGeometry(v), flat(c, { roughness: 0.7 }), x, y, 0); for (let i = 0; i < n; i++) { const a = rz + i / n * TAU; put(sc, cyl(0.045, 0.045, 0.03, 12), M('#33353b', 0.4), x + Math.cos(a) * R * 0.78, y + Math.sin(a) * R * 0.78, d * 0.27, PI / 2); } return m; };
const lamp = (sc) => { sc.add(new THREE.HemisphereLight('#fff7ea', '#d9b98a', 0.75)); const l = sun(sc, -7, 11, 9, '#fff3df', 3.1, 13); l.shadow.radius = 4; };
export function wallHome() {
  srand(31); const sc = new THREE.Scene(); sc.background = new THREE.Color('#d9c49a'); ply(sc, 26, 14); lamp(sc);
  volume(sc, -1.6, 3.1, 2.1, 0.9, C.b, 0.5); volume(sc, 6.9, 2.7, 2.5, 1.0, C.w, 1.9, 4); volume(sc, 5.6, -4.3, 1.8, 0.8, C.k, 0.2); volume(sc, 9.4, -2.6, 1.9, 0.9, C.y, 1.2); volume(sc, -8.5, 3.6, 1.9, 0.9, C.p, 0.9, 4);
  const path = [[1.35, -4.35, 1, .1], [2.3, -3.1, 0, .05], [1.1, -2.0, 2, -.2], [2.45, -1.0, 4, .5], [1.45, 0.05, 0, 0.1], [2.75, 0.95, 0, -0.1], [3.9, 1.75, 3, 0], [2.95, 2.9, 0, .2], [4.15, 3.85, 2, .1], [3.3, 5.0, 1, 0]];
  const done = 5; path.forEach(([x, y, k, a], i) => hold(sc, x, y, k, C.o, 0.98, a, i <= done ? '#ff7a1f' : '#ffd9b8'));
  const cs = [C.b, C.g, C.y, C.p, C.w, C.t, C.r, C.v, C.k]; let n = 0; for (let t = 0; t < 900 && n < 44; t++) { const x = rnd(-11.5, 11.5), y = rnd(-5.2, 5.2); if (path.some((q) => Math.hypot(q[0] - x, q[1] - y) < 1.25) || (x > 0.2 && x < 4.6 && y > -3.6 && y < 1.6)) continue; if (sc.userData.h && sc.userData.h.some((q) => Math.hypot(q[0] - x, q[1] - y) < 1.05)) continue; (sc.userData.h = sc.userData.h || []).push([x, y]); if ([[-1.6, 3.1], [6.9, 2.7], [5.6, -4.3], [9.4, -2.6], [-8.5, 3.6]].some((q) => Math.hypot(q[0] - x, q[1] - y) < 2.2)) continue; hold(sc, x, y, (rnd() * 5) | 0, cs[n % 9], rnd(0.55, 0.85), rnd(-0.6, 0.6)); n++; }
  hero(sc, 'pincho', 2.62, -1.15, 1.0, PI + 0.42, { size: 3.3, s: { grounded: false, hang: 'hang' }, t: 0.8 });
  const cam = new THREE.PerspectiveCamera(30, 2340 / 1080, 0.5, 100); cam.position.set(-1.9, -0.9, 18.6); cam.lookAt(1.25, 0.05, 0); const u = frame(sc, cam, 2340, 1080, { exp: 0.86, envI: 0.35, aoR: 0.5 }); return [u, path.map(([x, y]) => at(cam, x, y, 0.4))];
}
export function wallTeam() {
  srand(77); const sc = new THREE.Scene(); sc.background = new THREE.Color('#d9c49a'); ply(sc, 30, 16); lamp(sc); volume(sc, -2.2, 2.6, 3.0, 1.2, C.y, 0.35); volume(sc, 1.6, 0.6, 2.4, 1.0, C.o, 1.35, 4); volume(sc, 7.6, 3.4, 2.4, 1.0, C.b, 0.6); volume(sc, -8.2, -0.8, 2.3, 1.0, C.t, 1.5, 4); volume(sc, 9.4, -2.4, 2.0, 0.9, C.p, 0.2);
  const cs = [C.b, C.g, C.r, C.p, C.w, C.t, C.v, C.k]; let n = 0; const H = []; for (let t = 0; t < 900 && n < 40; t++) { const x = rnd(-12, 12), y = rnd(-4.4, 5.4); if (H.some((q) => Math.hypot(q[0] - x, q[1] - y) < 1.15) || [[-2.2, 2.6], [1.6, 0.6], [7.6, 3.4], [-8.2, -0.8], [9.4, -2.4]].some((q) => Math.hypot(q[0] - x, q[1] - y) < 2.5)) continue; H.push([x, y]); hold(sc, x, y, (rnd() * 5) | 0, cs[n % 8], rnd(0.6, 0.95), rnd(-0.6, 0.6)); n++; }
  // the mat on the floor
  put(sc, box(34, 0.9, 7, 0.16), M('#20304f', 0.85), 0, -5.0, 3.4); for (let i = -5; i <= 5; i++) put(sc, box(0.05, 0.02, 7, 0.005), M('#5872a6', 0.8), i * 3, -4.55, 3.4);
  hero(sc, 'mira', -0.55, -4.55, 3.2, 0.32, { size: 3.5, t: 2 }); 
  const cam = new THREE.PerspectiveCamera(30, 2340 / 1080, 0.5, 100); cam.position.set(1.2, -1.0, 19.6); cam.lookAt(0.6, -0.95, 0); const u = frame(sc, cam, 2340, 1080, { exp: 0.86, envI: 0.35, aoR: 0.5 }); return [u, []];
}
export function wallAch() {
  srand(9); const sc = new THREE.Scene(); sc.background = new THREE.Color('#d9c49a'); ply(sc, 26, 14); lamp(sc); const out = []; const cs = [C.o, C.b, C.g, C.y, C.p, C.t, C.r, C.v]; let n = 0;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 17; i++) { const k = j * 17 + i, x = -9.75 + i * 0.86 + (j % 2 ? 0.2 : 0), y = 2.85 - j * 0.87, got = (k * 37) % 153 < 82; const sel = k === 60; hold(sc, x, y, (k * 7) % 5, got ? cs[(k * 5 + j) % 8] : '#efe6d2', sel ? 0.92 : 0.62, ((k * 13) % 7 - 3) * 0.12, sel ? '#ff7a1f' : 0); n += got; if (sel) out.push([k, ...at0(x, y)]); }
  function at0(x, y) { return [x, y]; }
  const cam = new THREE.PerspectiveCamera(30, 2340 / 1080, 0.5, 100); cam.position.set(0, -0.4, 18.6); cam.lookAt(0, 0, 0); const u = frame(sc, cam, 2340, 1080, { exp: 0.86, envI: 0.35, aoR: 0.4 }); return [u, [n, ...out.map(([k, x, y]) => [k, ...at(cam, x, y, 0.3)])]];
}
