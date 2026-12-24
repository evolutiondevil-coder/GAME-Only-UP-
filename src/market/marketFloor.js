// THE SUPERMARKET: its floor. Polished tiles in which the lines of light under
// the ceiling and the goods on the shelves are mirrored. Nothing is drawn a
// second time for that: the ceiling and the shelves are planes in known places,
// so the shader works out for itself where the mirrored look goes and what
// it meets there. Along the way ("s") and to the side ("d") are carried by the
// corners; every department has its own tiles.
import * as THREE from 'three';
import { L } from './marketTex.js';
import { STYLE, SHELF_FRONT } from './marketShell.js';
import { ZONES, CLIMBS, PARK, FRUIT, STORE, ROOF, ROOF_Y, ROOF_S0, ROOF_S1, HATCH } from './marketConfig.js';

export const SEG = 36;               // a stretch of the halls (m)
/** the stretches of a department: [[from, to], ...] (its shelves, its lamps and what the floor mirrors keep to them) */
export function stretches(z, len = SEG) {
  const a = ZONES[z].s0, b = z === STORE ? 6716 : ZONES[z + 1].s0, n = Math.round((b - a) / len);
  return Array.from({ length: n }, (_, k) => [a + ((b - a) * k) / n, a + ((b - a) * (k + 1)) / n]);
}
// the kind of floor: 0 asphalt, 1 tiles in two colours, 2 boards, 3 smooth concrete, 4 great dark tiles, 5 the roof
const KIND = [0, 1, 1, 1, 1, 2, 4, 1, 4, 1, 3, 5];

export function floorMaterial(tex, { low = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTex = tex;
    sh.vertexShader = `attribute vec4 aSD, aA, aB, aL, aW;
varying vec4 vSD, vL, vW; varying vec3 vP, vA, vB; varying vec2 vK;
` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vSD = aSD; vA = aA.rgb * aA.rgb; vB = aB.rgb * aB.rgb; vK = vec2(aA.a, floor(aB.a * 255.0 / 25.0 + 0.5)); vL = aL; vW = aW; vP = position;`);
    sh.fragmentShader = `uniform mediump sampler2DArray uTex;
varying vec4 vSD, vL, vW; varying vec3 vP, vA, vB; varying vec2 vK;
float h2(vec2 p) { p = fract(p * vec2(0.1234, 0.4567)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bar(float x, float w, float f) { return clamp((w - abs(x)) / f + 0.5, 0.0, 1.0); }      // a line round 0, half as wide as w
vec3 mirrored = vec3(0.0);
` + sh.fragmentShader
      .replace('#include <map_fragment>', `
  vec2 p = vSD.xy; vec2 fw = fwidth(p) + 1e-5; float kind = vK.y, gloss = vK.x, hall = step(vW.y, 63.0);
  vec3 col = vA; vec2 tilt = vec2(0.0); float ad = abs(p.y);
  if (kind < 0.5) {              // asphalt with its white lines
    vec4 t = texture(uTex, vec3(p / 7.0, ${L.asphalt}.0)), t2 = texture(uTex, vec3(p / 31.0 + 0.37, ${L.asphalt}.0));
    col = vA * mix(vec3(dot(t.rgb, vec3(0.33))), vec3(dot(t2.rgb, vec3(0.33))), 0.4) * 2.6;
    float u = mod(p.x + 60.0 + 16.5, 33.0) - 16.5;      // (from the middle of the nearest car)
    float ln = bar(mod(p.x + 60.0, 33.0) - 16.5, 0.45, fw.x) * step(50.0, ad) * step(ad, 104.0);
    ln = max(ln, bar(ad - 34.0, 0.4, fw.y) * bar(mod(p.x, 14.0) - 7.0, 4.0, fw.x) * step(p.x, 440.0));
    float zebra = bar(mod(p.y + 100.0, 6.0) - 3.0, 1.5, fw.y) * bar(p.x - 468.0, 9.0, fw.x) * bar(p.y, 21.0, fw.y);
    ln = max(ln, zebra);
    col = mix(col, vec3(0.82, 0.84, 0.86), ln * (0.75 + 0.25 * t.a) * 0.9);
    // (darker where the cars stand and drip)
    col *= 1.0 - 0.25 * smoothstep(12.0, 0.0, length(vec2(u, max(0.0, abs(ad - 76.0) - 22.0))));
  } else if (kind > 4.5) {       // the roof: broad sheets with their seams
    vec4 t = texture(uTex, vec3(p / 9.0, ${L.asphalt}.0));
    vec2 q = vec2(p.x / 11.0, p.y / 7.0), f = abs(fract(q) - 0.5);
    col = mix(vA, vB, h2(floor(q))) * (0.72 + 0.5 * t.r) * (1.0 - 0.35 * max(bar((0.5 - f.x) * 11.0, 0.1, fw.x), bar((0.5 - f.y) * 7.0, 0.1, fw.y)));
  } else if (kind > 2.5 && kind < 3.5) {   // concrete, ground smooth; yellow lines to keep behind
    vec4 t = texture(uTex, vec3(p / 17.0, ${L.asphalt}.0));
    vec2 q = p / 17.0, f = (0.5 - abs(fract(q) - 0.5)) * 17.0;
    col = mix(vA, vB, h2(floor(q))) * (0.86 + 0.24 * t.g) * (1.0 - 0.3 * max(bar(f.x, 0.09, fw.x), bar(f.y, 0.09, fw.y)));
    float y = bar(ad - (vW.y - 6.4), 0.42, fw.y); y = max(y, bar(ad - (vW.y - 8.0), 0.8, fw.y) * step(0.5, fract((p.x + p.y) / 3.2)));
    col = mix(col, vec3(0.93, 0.6, 0.05), y * 0.85); gloss *= 0.8 + 0.4 * t.g;
  } else if (kind > 1.5 && kind < 2.5) {   // boards along the way
    vec2 q = vec2(p.x / 9.0, p.y / 1.9); q.x += h2(vec2(floor(q.y), 3.0)); vec2 id = floor(q), f = (0.5 - abs(fract(q) - 0.5)) * vec2(9.0, 1.9);
    vec4 t = texture(uTex, vec3(q.x * 1.4 + h2(id.yx), fract(q.y) * 0.24 + 0.005 + 0.25 * floor(h2(id) * 4.0), ${L.planks}.0));
    col = mix(vA, vB, h2(id + 7.0)) * (0.55 + 0.75 * t.rgb) * (1.0 - 0.5 * max(bar(f.x, 0.035, fw.x), bar(f.y, 0.035, fw.y)));
    gloss *= 0.8 + 0.3 * t.g; tilt = (vec2(h2(id), h2(id + 3.0)) - 0.5) * 0.012;
  } else {                       // tiles
    float T = kind > 3.5 ? 8.4 : 5.6; vec2 q = p / T, id = floor(q), f = (0.5 - abs(fract(q) - 0.5)) * T;
    float two = kind > 3.5 ? step(2.0, abs(id.y + 0.5)) * step(abs(id.y + 0.5), 2.0) : mod(id.x + id.y, 2.0);
    // (a broad band either side in the second colour, chequers between)
    if (kind < 3.5) { float a = abs(id.y + 0.5); two = a > 2.0 && a < 3.0 ? 1.0 : two * 0.55; }
    col = mix(vA, vB, two) * (0.955 + 0.09 * h2(id));
    float g = max(bar(f.x, 0.045, fw.x) , bar(f.y, 0.045, fw.y)); col *= 1.0 - 0.32 * g; gloss *= 1.0 - 0.8 * g;
    tilt = (vec2(h2(id + 1.0), h2(id + 9.0)) - 0.5) * 0.010;
  }
  diffuseColor.rgb = col;
  // the shelves throw their shade on the floor in front of them
  float edge = vW.y - ${SHELF_FRONT.toFixed(1)};
  if (hall > 0.5) diffuseColor.rgb *= mix(0.42, 1.0, smoothstep(-0.5, 5.5, edge - ad));
  if (gloss > 0.02) {
    vec3 N = normalize(vec3(vSD.z * tilt.x - vSD.w * tilt.y, 1.0, vSD.w * tilt.x + vSD.z * tilt.y));
    vec3 I = normalize(vP - cameraPosition), R = reflect(I, N); R.y = max(R.y, 0.012);
    float c = clamp(dot(-I, N), 0.0, 1.0), F = 0.045 + 0.955 * pow(1.0 - c, 5.0);
    float rs = R.x * vSD.z + R.z * vSD.w, rd = -R.x * vSD.w + R.z * vSD.z;       // along the way, to the side
    float k = (vL.w - vP.y) / R.y; vec2 hit = p + vec2(rs, rd) * k;
    if (abs(hit.y) > edge) {     // it meets the shelves
      float kw = (edge * sign(rd) - p.y) / rd, y = R.y * kw, soft = 2.6 + kw * 0.06;
      vec2 u = vec2((p.x + rs * kw) / 11.6 + sign(rd) * 0.31, y / 18.4);
      mirrored = ${low ? 'vec3(0.34, 0.32, 0.3)' : `textureLod(uTex, vec3(u, ${L.goodsA}.0), min(6.5, soft)).rgb * 0.8`};
      float lv = abs(fract((y - 0.2) / 4.6) - 0.5);
      mirrored *= (0.62 + 0.38 * smoothstep(0.5, 0.36, lv)) * vL.rgb;
      mirrored = mix(mirrored, vL.rgb * 0.42, smoothstep(27.0, 30.0, y));
    } else {                     // or the ceiling, with two pairs of lines of light
      float b = 0.22 + k * 0.012, a = abs(hit.y);
      float w = 0.75, e = min(1.0, w / b);
      float s = abs(fract(hit.x / vW.x) - 0.5) * vW.x, on = clamp((0.38 * vW.x - s) / (2.0 * b) + 0.5, 0.0, 1.0);
      float q = clamp((w + b - abs(a - vW.z)) / (2.0 * b), 0.0, 1.0) + clamp((w + b - abs(a - vW.w)) / (2.0 * b), 0.0, 1.0);
      mirrored = vL.rgb * (0.22 + 3.4 * q * e * on);
    }
    mirrored *= F * gloss * 1.35;
  }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.9, 0.42, clamp(gloss, 0.0, 1.0));')
      // (indoors the light from above stands for all the lamps: no single bright spot of it on the floor)
      .replace('#include <aomap_fragment>', 'reflectedLight.directSpecular *= 1.0 - hall; reflectedLight.indirectSpecular *= mix(1.0, 0.35, hall * clamp(gloss, 0.0, 1.0));')
      .replace('#include <opaque_fragment>', 'outgoingLight += mirrored;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'marketFloor' + (low ? 'L' : '');
  return m;
}

/** what the corners of the floor carry: aSD: s in the department, d, the way's direction; aA: colour, gloss; aB: the other colour, kind;
 *  aL: the lamps' colour, how high they hang; aW: how far from one lamp to the next, half the hall's width, how far from the middle the two lines of lamps run */
class Ribbon {
  constructor() { this.P = []; this.N = []; this.S = []; this.A = []; this.B = []; this.L = []; this.W = []; this.I = []; this.n = 0; }
  style(z) {
    const st = STYLE[z], c = (h) => { const q = new THREE.Color(h); return [q.r, q.g, q.b].map((x) => Math.sqrt(x)); };
    const [p, q] = stretches(z === PARK || z === ROOF ? FRUIT : z)[0];
    this.a = [...c(st.floor[0]), st.floor[2]]; this.b = [...c(st.floor[1]), KIND[z] * 25 / 255];
    const l = new THREE.Color(st.lamp); this.l = [l.r, l.g, l.b, (ZONES[z].floor + ZONES[z].top) - 2.2]; this.w = [(q - p) / Math.max(1, Math.round((q - p) / 9)), ZONES[z].hw, ...st.lines];
    this.s0 = z === PARK || z === ROOF ? 0 : ZONES[z].s0; this.gl = undefined;
    return this;
  }
  v(x, y, z, n, s, d, tx, tz) { this.P.push(x, y, z); this.N.push(...n); this.S.push(s - this.s0, d, tx, tz); this.A.push(...this.a); this.B.push(...this.b); this.L.push(...this.l); this.W.push(...this.w); return this.n++; }
  /** the floor from s0 to s1, between the sides ds; y(s) */
  run(C, s0, s1, ds, y, step = 3) {
    const N = Math.max(1, Math.ceil((s1 - s0) / step)), K = ds.length, m = this.n;
    for (let k = 0; k <= N; k++) {
      const s = s0 + ((s1 - s0) * k) / N, f = C.frame(s), out = s < C.S0 ? s - C.S0 : 0, sl = (y(Math.min(s1, s + 0.5)) - y(Math.max(s0, s - 0.5))), l = Math.hypot(1, sl), n = [-f.tx * sl / l, 1 / l, -f.tz * sl / l];
      const g = this.gl === undefined ? (this.gl = this.a[3]) : this.gl; this.a[3] = g / (1 + Math.abs(sl) * 5);      // (a slope shines less: what it mirrors would be drawn out long)
      for (const d of ds) this.v(f.x - f.tz * d + f.tx * out, y(s), f.z + f.tx * d + f.tz * out, n, s, d, f.tx, f.tz);
    }
    for (let k = 0; k < N; k++) for (let i = 0; i + 1 < K; i++) { const a = m + k * K + i, b = a + K; this.I.push(a, a + 1, b, b, a + 1, b + 1); }
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (k, a) => new THREE.BufferAttribute(new Float32Array(a), k), u = (k, a) => new THREE.BufferAttribute(new Uint8Array(a.map((x) => Math.round(Math.min(1, x) * 255))), k, true);
    g.setAttribute('position', f(3, this.P)); g.setAttribute('normal', f(3, this.N)); g.setAttribute('aSD', f(4, this.S)); g.setAttribute('aA', u(4, this.A)); g.setAttribute('aB', u(4, this.B)); g.setAttribute('aL', f(4, this.L)); g.setAttribute('aW', f(4, this.W));
    g.setIndex(this.I); g.computeBoundingSphere();
    return g;
  }
}
/** the floors, one geometry a department: [{ z, geo }] */
export function floorGeometries(C) {
  const out = [];
  for (let z = PARK; z <= STORE; z++) {
    const hw = ZONES[z].hw + 1.5, a = z === PARK ? -170 : ZONES[z].s0, b = z === STORE ? 6716.2 : ZONES[z + 1].s0, y = (s) => (z === STORE ? ZONES[STORE].floor : C.W(Math.max(a, Math.min(b - 0.01, s))));
    const steep = CLIMBS.find((c) => c.k === 'esc' && c.zone === z), R = new Ribbon().style(z), ds = z === PARK ? [-150, -64, 0, 64, 150] : [-hw, 0, hw];
    if (steep) R.run(C, a, steep.s0, ds, y).run(C, steep.s0, steep.s1, ds, y, 2).run(C, steep.s1, b, ds, y); else R.run(C, a, b, ds, y, z === PARK ? 6 : 3);
    out.push({ z, geo: R.geometry() });
  }
  const R = new Ribbon().style(ROOF), O = 59, y = () => ROOF_Y, [h0, h1, w] = HATCH;
  R.run(C, ROOF_S0, h0, [-O, 0, O], y).run(C, h0, h1, [-O, -w], y).run(C, h0, h1, [w, O], y).run(C, h1, ROOF_S1, [-O, 0, O], y);
  out.push({ z: ROOF, geo: R.geometry() });
  return out;
}
