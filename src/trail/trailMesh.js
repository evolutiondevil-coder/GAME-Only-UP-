// THE LONG WAYS: the material and the workshop of the maps that are lit by
// their own lamps (the Night Fair, the Space Station). The workshop is that of
// the book (book/bookMesh.js) without its folds; what it adds are LAMPS: a
// halo of light where a bulb is, all those of a stretch in one draw.
//   The material knows where the hero is: what shines wakes up as he comes
//   near and goes dim again behind him. Some pictures move by themselves
//   (belts, bulbs that run round, words that go by) and of some only the light
//   parts shine (windows, screens, signs). Walls with windows (fx.win) are
//   painted in greys and blue: what is blue is glass, and behind it a light
//   goes on here and there, the more the darker it is (u.lit).
import * as THREE from 'three';
import { RIM } from '../real/platforms.js';
import { Mesher, hexOf } from '../market/marketMesh.js';
import { Paper } from '../book/bookMesh.js';
import { RELIEF } from '../real/relief.js';

export { shape, starShape, flowerShape, gearShape, roundShape, once } from '../book/bookMesh.js';

// ---------------------------------------------------------------- the material
/** u: { tex, time, hero, wake } (each { value }); wake: (from here on it goes dim, is dim, how dim)
 *  o.fx: { belt: [layers], chase: [layers], run: [layers], mask: [layers], win: [layers] }; o.lite: without relief; o.rim; o.double */
export function trailMaterial(u, o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }), fx = o.fx || {};
  if (o.double) m.side = THREE.DoubleSide;
  const win = !!(fx.win && fx.win.length), is = (list) => (list && list.length ? list.map((k) => `q == ${k}`).join(' || ') : 'false');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTex: u.tex, uT: u.time, uHero: u.hero, uWake: u.wake });
    if (win) sh.uniforms.uLit = u.lit;
    sh.vertexShader = `uniform float uT; uniform vec3 uHero, uWake; attribute vec2 aUv; attribute vec4 aCol, aMat;
varying vec2 vTuv; varying vec4 vCol; flat varying vec4 vMat; varying float vWake; flat varying float vKind;
` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vTuv = aUv; vCol = vec4(aCol.rgb * aCol.rgb, aCol.a); vMat = vec4(aMat.x + 0.5, aMat.yz / 255.0, aMat.w / 40.0);
  int q = int(aMat.x + 0.5); vKind = 0.0;
  if (${is(fx.belt)}) vTuv.y -= fract(uT * 0.8);
  if (${is(fx.run)}) vTuv.x += fract(uT * 0.11);
  if (${is(fx.chase)}) vKind = 2.0; else if (${is(fx.mask)}) vKind = 1.0;${win ? ` else if (${is(fx.win)}) vKind = 3.0;` : ''}
  vec4 wpB = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wpB = instanceMatrix * wpB;
  #endif
  vWake = mix(1.0, uWake.z, smoothstep(uWake.x, uWake.y, distance((modelMatrix * wpB).xyz, uHero)));`);
    let fs = `uniform mediump sampler2DArray uTex; uniform float uT${win ? ', uLit' : ''};
varying vec2 vTuv; varying vec4 vCol; flat varying vec4 vMat; varying float vWake; flat varying float vKind;
` + sh.fragmentShader
      .replace('#include <map_fragment>', `vec4 tx = texture(uTex, vec3(vTuv, floor(vMat.x)), -0.5);
  diffuseColor.rgb = vCol.rgb * tx.rgb;${win ? `
  float pane = vKind > 2.5 ? smoothstep(0.05, 0.2, tx.b - tx.r) : 0.0; diffuseColor.rgb = mix(diffuseColor.rgb, tx.rgb * 0.42, pane);` : ''}`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(vMat.y, 0.06, 1.0);${win ? ' roughnessFactor = mix(roughnessFactor, 0.1, pane);' : ''}`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = vMat.z;${win ? ' metalnessFactor = mix(metalnessFactor, 0.55, pane);' : ''}`)
      .replace('#include <emissivemap_fragment>', `float shine = vMat.w * vWake;
  if (vKind > 0.5${win ? ' && vKind < 2.5' : ''}) { float lit = max(tx.r, max(tx.g, tx.b)); shine *= smoothstep(0.42, 0.9, lit); if (vKind > 1.5) shine *= 0.35 + 0.95 * step(0.34, fract((floor(vTuv.x * 8.0) - floor(uT * 7.0)) / 3.0)); }
  totalEmissiveRadiance = diffuseColor.rgb * shine;${win ? `
  if (pane > 0.0) { vec2 cell = floor(vTuv * 4.0), fw = fwidth(vTuv * 4.0); float h1 = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 57.31), far = smoothstep(0.35, 0.9, max(fw.x, fw.y));
    float fl = fract(sin(dot(vec2(floor(cell.x / 16.0), cell.y), vec2(39.346, 11.135))) * 43758.5453), on = mix(step(h1, uLit * (0.3 + 1.1 * fl)), uLit * 0.8, far) * (0.3 + 0.7 * fract(h1 * 91.7)); vec3 lamp = h2 < 0.78 ? mix(vec3(1.0, 0.5, 0.17), vec3(1.0, 0.74, 0.4), fract(h2 * 7.0)) : vec3(0.42, 0.72, 1.0);
    totalEmissiveRadiance += mix(lamp, vec3(0.9, 0.6, 0.34), far) * on * pane * (0.3 + 0.75 * smoothstep(0.02, 0.4, tx.b)); }` : ''}`)
      .replace('#include <aomap_fragment>', `float ao = vCol.a;
  reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= 0.35 + 0.65 * ao;
  #ifdef STANDARD
    reflectedLight.indirectSpecular *= ao * ao;
  #endif`);
    // the relief of a picture: its light parts stand out (only near: further off it would only flicker)
    if (!o.lite) fs = fs.replace('#include <normal_fragment_maps>', RELIEF);
    if (o.rim) {
      sh.uniforms.uRimColor = RIM.color; sh.uniforms.uRim = RIM.strength;
      fs = 'uniform vec3 uRimColor; uniform float uRim;\n' + fs.replace('#include <opaque_fragment>', `{
    float rk = 1.0 - max(0.0, dot(normalize(vViewPosition), normal)); rk *= rk; rk *= rk;
    outgoingLight += uRimColor * uRim * rk * (0.12 + 0.5 * diffuseColor.rgb);
  }
  #include <opaque_fragment>`);
    }
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => 'trail' + (o.key || '') + (win ? 'W' : '') + (o.lite ? 'L' : 'S') + (o.rim ? 'R' : '') + (o.double ? 'D' : '');
  return m;
}

/** the halos of lamps: points as large as they are in the world, dim far from the hero; the phase of one (0: steady) makes it run or blink */
export function haloMaterial(u, o = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: u.time, uHero: u.hero, uWake: u.wake, uPx: u.px, uFar: u.far },
    vertexShader: `attribute vec4 aC; attribute float aS; uniform float uT, uPx, uFar; uniform vec3 uHero, uWake; varying vec3 vC;
void main() { vec4 wp = modelMatrix * vec4(position, 1.0), mv = viewMatrix * wp; float d = -mv.z, S = abs(aS); if (aS > 0.0) mv.xyz *= 1.0 - min(S * 0.42, d * 0.45) / max(d, 0.1);   // (nearer than what it hangs on, or its round light would be cut in two; one behind a sign, aS < 0, stays there)
 
  float w = mix(1.0, uWake.z, smoothstep(uWake.x, uWake.y, distance(wp.xyz, uHero))) * smoothstep(0.5, 3.4, d), k = aC.w < 0.004 ? 1.0 : 0.28 + 0.9 * step(0.5, fract(aC.w * 7.0 + uT * 0.8 + aC.w));
  vC = aC.rgb * aC.rgb * w * k * exp(-d * uFar); gl_Position = projectionMatrix * mv; gl_PointSize = min(S * uPx / max(0.5, d), ${(o.most || 220).toFixed(1)}); if (dot(vC, vC) < 0.0004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `varying vec3 vC; void main() { vec2 q = gl_PointCoord - 0.5; float r = 1.0 - min(1.0, length(q) * 2.0), a = r * r * (0.32 + 0.72 * r * r * r); gl_FragColor = vec4(vC * a, 1.0);
  #include <colorspace_fragment>
}`,
  });
}

// ---------------------------------------------------------------- the workshop
export class Kit extends Paper {
  constructor() { super(); this.halo = null; this.coarse = false; }
  // what stands far off (coarse) is made of fewer sides; a small ball never needs many
  rings(list, seg, o) { return super.rings(list, this.coarse ? Math.min(seg, 9) : seg, o); }
  disc(r, y, seg, up, o) { return super.disc(r, y, this.coarse ? Math.min(seg, 9) : seg, up, o); }
  // (a bulb is seen as its light: six sides do)
  ball(rx, ry, rz, seg = 14, rows = 8, o) { const m = Math.max(rx, ry, rz), s = m < 0.5; if (m < 0.2 && this.G > 80) { seg = Math.min(seg, 6); rows = Math.min(rows, 4); } return super.ball(rx, ry, rz, Math.min(seg, this.coarse ? (s ? 5 : 8) : s ? 8 : 99), Math.min(rows, this.coarse ? (s ? 3 : 5) : s ? 5 : 99), o); }
  tube(pts, r, seg = 6, o) { return super.tube(pts, r, this.coarse ? Math.min(seg, 4) : seg, o); }
  ring(R, r, seg = 20, s2 = 6, o) { return super.ring(R, r, this.coarse ? Math.min(seg, 12) : seg, this.coarse ? Math.min(s2, 5) : s2, o); }
  reset() { this.lamps = []; return super.reset(); }
  v(x, y, z, nx, ny, nz, u, v) { return Mesher.prototype.v.call(this, x, y, z, nx, ny, nz, u, v); }
  geometry() { return Mesher.prototype.geometry.call(this); }
  /** light round a lamp at (x, y, z) of the piece's frame: its colour, how large (m), its place in a row that runs (0: it burns steadily) */
  lamp(x, y, z, col = '#ffd890', size = 1, ph = 0) {
    const m = this.m, c = hexOf(col); this.lamps.push([this.tx + m[0] * x + m[1] * y + m[2] * z, this.ty + m[3] * x + m[4] * y + m[5] * z, this.tz + m[6] * x + m[7] * y + m[8] * z, c[0], c[1], c[2], Math.round(ph * 255), size]); return this;
  }
  /** the lamps as a thing to draw (or null) */
  halos() {
    const L = this.lamps, n = L.length; if (!n || !this.halo) return null;
    const P = new Float32Array(n * 3), C = new Uint8Array(n * 4), S = new Float32Array(n); L.forEach((l, i) => { P.set([l[0], l[1], l[2]], i * 3); C.set([l[3], l[4], l[5], l[6]], i * 4); S[i] = l[7]; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); g.computeBoundingSphere(); g.boundingSphere.radius += 3;
    const p = new THREE.Points(g, this.halo); p.renderOrder = 5; return p;
  }
}
