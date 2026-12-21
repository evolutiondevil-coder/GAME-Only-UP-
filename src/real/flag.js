// The flags of every map: sewn cloth that folds and flutters (hem, seams, a
// peak with a rising sun on it), a pole with its rope, collars and foot. One
// cloth picture for all of them, drawn once: R the weave and the stitches,
// G where the emblem is (its colour is chosen against the cloth's own).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { poleMount } from '../flagPole.js';

let art = null;
function clothArt() {
  if (art) return art;
  const W = 512, H = 336, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  // the emblem (green), alone first: read back into the G channel
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineCap = 'round';
  g.save(); g.translate(W * 0.47, H * 0.53);
  g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 118, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 105, 0, Math.PI * 2); g.stroke();
  // the sun behind the peak
  g.beginPath(); g.arc(24, -30, 27, 0, Math.PI * 2); g.fill();
  g.lineWidth = 6;
  for (let i = 0; i < 9; i++) { const a = Math.PI + 0.35 + i * 0.32; g.beginPath(); g.moveTo(24 + Math.cos(a) * 37, -30 + Math.sin(a) * 37); g.lineTo(24 + Math.cos(a) * 51, -30 + Math.sin(a) * 51); g.stroke(); }
  // two peaks, their snow cut out
  g.beginPath(); g.moveTo(-84, 56); g.lineTo(-22, -50); g.lineTo(12, 6); g.lineTo(34, -20); g.lineTo(84, 56); g.closePath();
  g.globalCompositeOperation = 'destination-out'; g.lineWidth = 12; g.stroke(); g.globalCompositeOperation = 'source-over'; g.fill();
  g.fillStyle = '#000'; g.beginPath(); g.moveTo(-22, -40); g.lineTo(-46, 1); g.lineTo(-31, -7); g.lineTo(-22, 8); g.lineTo(-10, -5); g.lineTo(1, 0); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(34, -11); g.lineTo(20, 10); g.lineTo(33, 6); g.lineTo(42, 13); g.lineTo(49, 9); g.closePath(); g.fill();
  g.restore();
  // a stripe along the fly
  g.fillStyle = '#fff'; g.fillRect(W * 0.885, 0, 15, H); g.fillRect(W * 0.93, 0, 6, H);
  const em = g.getImageData(0, 0, W, H).data;
  // the cloth: threads both ways, the double hem, stitches, the canvas band at the pole
  const out = g.createImageData(W, H), d = out.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, e = Math.min(x < 20 ? 99 : W - 1 - x, y, H - 1 - y);
    let v = 0.86 + 0.05 * (((x >> 1) + (y >> 1)) & 1) + 0.035 * Math.sin(y * 0.9 + Math.sin(x * 0.03) * 2) + 0.03 * Math.sin(x * 1.3 + Math.sin(y * 0.05)) + (Math.random() - 0.5) * 0.05;
    if (e < 13) v *= 0.9;
    if (e === 13 || e === 14) v *= 0.62;
    if ((e === 9 || e === 4) && (e === 9 ? x + y : x + y + 5) % 11 < 7) v *= 0.68;
    if (x < 20) v *= 1.08; if (x === 20 || x === 21) v *= 0.6;
    d[i] = Math.min(255, v * 255); d[i + 1] = em[i]; d[i + 2] = x < 20 ? 255 : 0; d[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  // brass eyelets in the band
  art = new THREE.CanvasTexture(cv);
  art.colorSpace = THREE.NoColorSpace;
  art.anisotropy = 4;
  return art;
}

const geos = new Map();
function clothGeometry(w, h) {
  const k = w + 'x' + h;
  if (!geos.has(k)) geos.set(k, new THREE.PlaneGeometry(w, h, 22, 8).translate(w / 2, -h / 2, 0));
  return geos.get(k);
}

/**
 * A flag's cloth: { mesh, mat, t } (t.value: the time). wind: how hard it blows
 * (0.6 indoors by a fan .. 1 outside)
 */
export function makeCloth({ w = 1.3, h = 0.85, color = 0xdedad2, wind = 1, gold = false } = {}) {
  const mat = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  const t = { value: 0 }, map = { value: clothArt() }, size = { value: new THREE.Vector3(w, h, wind * (w / 1.3)) };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = t; sh.uniforms.tCloth = map; sh.uniforms.uSize = size;
    sh.vertexShader = `uniform float uT; uniform vec3 uSize;
varying vec2 vCl; varying float vFold;
// the folds run from the pole to the fly, deeper the further out; the free corner lifts and drops
float fold(vec2 p) {
  float k = p.x, a = pow(k, 0.8);
  return a * (0.115 * sin(k * 4.2 - uT * 6.0 + p.y * 1.1) + 0.05 * sin(k * 9.5 - uT * 9.3 + p.y * 3.4) + 0.016 * sin(k * 21.0 - uT * 15.0 - p.y * 8.0)) * uSize.z;
}
` + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `
  vCl = uv; vec2 cp = vec2(uv.x, 1.0 - uv.y); float f0 = fold(cp);
  vec3 objectNormal = normalize(vec3(-(fold(cp + vec2(0.02, 0.0)) - f0) / (0.02 * uSize.x), (fold(cp + vec2(0.0, 0.03)) - f0) / (0.03 * uSize.y), 1.0));
  vFold = f0;`)
      .replace('#include <begin_vertex>', `
  vec2 cq = vec2(uv.x, 1.0 - uv.y);
  vec3 transformed = position + vec3(-0.05 * uSize.x * cq.x * cq.x, -0.07 * cq.x * cq.x * uSize.y + 0.035 * cq.x * sin(uT * 3.3 + cq.x * 2.0) * uSize.z, fold(cq));`);
    sh.fragmentShader = 'uniform sampler2D tCloth;\nvarying vec2 vCl; varying float vFold;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
  vec3 ca = texture2D(tCloth, vCl).rgb;
  float lum = dot(diffuse, vec3(0.3, 0.55, 0.15));
  vec3 mark = ${gold ? 'vec3(0.62, 0.09, 0.05)' : 'lum > 0.42 ? vec3(0.055, 0.1, 0.2) : vec3(0.93, 0.9, 0.82)'};
  diffuseColor.rgb = mix(diffuseColor.rgb, mark, ca.g * 0.94) * ca.r;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.58, 0.5) * ca.r, ca.b);`)
      // the light of the sun through the thin cloth
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * 0.11 * clamp(-dot(normal, directionalLights[0].direction) + 0.15, 0.0, 1.0);
  #endif`);
  };
  mat.customProgramCacheKey = () => 'cloth' + (gold ? 'G' : '');
  const mesh = new THREE.Mesh(clothGeometry(w, h), mat);
  mesh.castShadow = true;
  return { mesh, mat, t };
}

let poleMat = null;
/** what every pole is made of: painted metal, its fittings of brass (colours in the vertices) */
export const poleMaterial = () => poleMat || (poleMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.32 }));

/**
 * The pole with everything on it (one mesh); its foot at y = 0. Out along
 * (dx, dz) from its platform's edge, held by a bracket; without them it stands
 * on the ground.
 */
export function poleGeometry(dx, dz, { h = 3.45, r = 0.042, paint = '#e6e8ec', trim = '#d9a441' } = {}) {
  const parts = [], cp = new THREE.Color(paint), ct = new THREE.Color(trim), cr = new THREE.Color('#d8cdb4');
  const add = (g0, x = 0, y = 0, z = 0, c = ct) => {
    const g = (g0.index ? g0.toNonIndexed() : g0).translate(x, y, z), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    parts.push(g);
  };
  const cyl = (a, b, len, seg = 14) => new THREE.CylinderGeometry(a, b, len, seg);
  add(cyl(r * 0.78, r, h, 14), 0, h / 2, 0, cp);
  // collars where the pieces of the pole meet
  for (const [y, k] of [[0.05, 1.9], [0.13, 1.45], [h * 0.36, 1.32], [h * 0.69, 1.28], [h - 0.05, 1.35]]) add(cyl(r * k, r * k * 1.05, 0.05, 14), 0, y);
  // the knob, turned: a neck, a ball, a point
  add(new THREE.LatheGeometry([[0.001, 0], [r * 1.1, 0.0], [r * 0.6, 0.04], [r * 0.7, 0.06], [r * 1.9, 0.11], [r * 2.1, 0.16], [r * 1.7, 0.21], [r * 0.7, 0.25], [r * 0.35, 0.3], [0.001, 0.36]].map(([x, y]) => new THREE.Vector2(x, y)), 14), 0, h - 0.02);
  // the rope down its side, a cleat to tie it to
  add(cyl(0.006, 0.006, h - 0.75, 5), r + 0.022, (h - 0.75) / 2 + 0.66, 0.012, cr);
  add(cyl(0.006, 0.006, h - 0.75, 5), r + 0.022, (h - 0.75) / 2 + 0.66, -0.012, cr);
  add(new THREE.BoxGeometry(0.05, 0.025, 0.02), r + 0.012, 0.7); add(new THREE.CapsuleGeometry(0.011, 0.12, 3, 6), r + 0.036, 0.7);
  add(new THREE.TorusGeometry(0.03, 0.009, 5, 12), r + 0.024, 0.68, 0, cr);
  if (dx !== undefined) add(poleMount(dx, dz, r), 0, 0, 0, cp);
  else { add(cyl(r * 3.6, r * 4.2, 0.06, 20), 0, 0.03); add(cyl(r * 1.6, r * 3.2, 0.16, 20), 0, 0.14); }
  return mergeGeometries(parts);
}
