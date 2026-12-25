import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PlayerView } from '/home/user/GAME-Only-UP-/src/playerView.js';
import { wearHat, wearOutfit, wearBack } from '/home/user/GAME-Only-UP-/src/cosmetics.js';
import { heroDetail } from '/home/user/GAME-Only-UP-/src/heroes/paint.js';
const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
heroDetail(r); const pm = new THREE.PMREMGenerator(r), env = pm.fromScene(new RoomEnvironment(), 0.03).texture;
window.THREE = THREE; const views = {};
// spec: { hero, yaw, pitch, w, h, fov, pad, t, s (state), cheer, wave, key, rimA, rimB, keyI, rimI, envI }
window.shoot = (o) => {
  const sc = new THREE.Scene(); sc.environment = env; sc.environmentIntensity = o.envI ?? 0.55;
  const v = new PlayerView(sc, { lights: false, blob: false, hero: o.hero });
  const s = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, facing: o.yaw || 0, heading: o.yaw || 0, grounded: true, hang: null, hold: null, grip: null, ...(o.s || {}) };
  if (o.speed) { s.vx = Math.sin(s.facing) * o.speed; s.vz = Math.cos(s.facing) * o.speed; }
  if (o.cheer != null) { v.cheer = 0; v.cheerEnd = 99; }
  if (o.wave) v.wave = 99;
  if (o.outfit) wearOutfit(v, o.outfit); if (o.hat) wearHat(v, o.hat); if (o.back) wearBack(v, o.back);
  let t = 0; const N = Math.round((o.t ?? 1.2) * 60); for (let i = 0; i < N; i++) { t += 1 / 60; v.update(1 / 60, s, 0, t); }
  v.guide && (v.guide.visible = false); v.targetRing && (v.targetRing.visible = false);
  const h = v.holder; h.updateMatrixWorld(true);
  const key = new THREE.DirectionalLight(o.key ?? 0xfff1dd, o.keyI ?? 2.6), A = new THREE.DirectionalLight(o.rimA ?? 0x9fd4ff, o.rimI ?? 3), B = new THREE.DirectionalLight(o.rimB ?? 0xffc48a, (o.rimI ?? 3) * 0.9);
  key.position.set(-2.2, 3.4, 3.2); A.position.set(-3, 2.6, -3); B.position.set(3.2, 2.2, -2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.1, far: 12 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  sc.add(key, A, B);
  const cam = new THREE.PerspectiveCamera(o.fov || 24, 1, 0.05, 60), box = new THREE.Box3();
  // the real outline: seen by the camera, skinned vertices too
  const W = o.w || 900, H = o.h || 1200; r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
  const pit = o.pitch ?? 0.08; let c = new THREE.Vector3(0, 0.9, 0), d = 8;
  const place = () => { cam.position.set(c.x, c.y + Math.sin(pit) * d, c.z + Math.cos(pit) * d); cam.lookAt(c); cam.updateMatrixWorld(); };
  const rt = document.createElement('canvas'), g = rt.getContext('2d', { willReadFrequently: true });
  const bounds = () => { r.render(sc, cam); rt.width = 180; rt.height = Math.round(180 * H / W); g.clearRect(0, 0, 999, 999); g.drawImage(r.domElement, 0, 0, rt.width, rt.height); const q = g.getImageData(0, 0, rt.width, rt.height).data; let a = 1e9, b = -1, e = 1e9, f = -1; for (let y = 0; y < rt.height; y++) for (let x = 0; x < rt.width; x++) if (q[(y * rt.width + x) * 4 + 3] > 12) { a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, y); f = Math.max(f, y); } return [(a / rt.width) * 2 - 1, ((b + 1) / rt.width) * 2 - 1, 1 - (e / rt.height) * 2, 1 - ((f + 1) / rt.height) * 2]; };
  for (let i = 0; i < 4; i++) { place(); const [x0, x1, y1, y0] = bounds(), th = Math.tan(cam.fov * Math.PI / 360); const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1); c.addScaledVector(right, (x0 + x1) / 2 * th * cam.aspect * d).addScaledVector(up, (y0 + y1) / 2 * th * d); d *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / (o.pad ?? 0.94); }
  if (o.head) { const top = c.y + d * Math.tan(cam.fov * Math.PI / 360) * (o.pad ?? 0.94), k = o.head; c.y = top - d * Math.tan(cam.fov * Math.PI / 360) * k; c.x += o.hx || 0; d *= k; }
  place(); r.render(sc, cam);
  const u = r.domElement.toDataURL('image/png'); return u;
};
window.ready = true;
