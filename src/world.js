// The neon world: a cyberpunk city at night. A synthwave sky with a striped
// sun, a city of lit towers with billboards, flying traffic and searchlights,
// the glowing spire, and neon-edged platforms (instanced: 4 draw calls for
// ~300 platforms).
//
// Every procedural line is anti-aliased with screen-space derivatives and
// fades to its average brightness once it gets thinner than a pixel. Without
// that, far-away grid lines and edges crawl and sparkle as the camera moves,
// and the bloom on High turns the sparkle into flicker.
import * as THREE from 'three';
import { SPIRE_H, TY } from './level.js';
import { GLSL_ENV, GLSL_ROOM, SKY_FS, neon, neonAir, neonSetup, planetDir, roofUnits } from './neon.js';

// the platforms are drawn in chunks this tall (m), and only those within the
// draw distance (m) of the camera's height
const PLATFORM_CHUNK = 60;
const PLATFORM_DRAW = 260;
import { radialDisc } from './disc.js';

// ------------------------------------------------------------------ GLSL helpers
export const GLSL_AA = /* glsl */`
// a line of half-width w around d = 0, one pixel of smoothing; thinner than a
// pixel it gets dimmer instead of breaking up
float aaLineFw(float d, float w, float fw) {
  fw = max(fw, 1e-5);
  float dw = max(w, fw);
  float l = 1.0 - smoothstep(dw - fw, dw + fw, abs(d));
  return l * clamp(w / dw, 0.0, 1.0);
}
float aaLine(float d, float w) { return aaLineFw(d, w, fwidth(d)); }
// grid of lines at whole numbers of uv; turns into its average when cells get tiny
float aaGrid(vec2 uv, float width) {
  vec2 dd = fwidth(uv);
  vec2 dw = clamp(vec2(width), dd, vec2(0.5));
  vec2 g = 1.0 - abs(fract(uv) * 2.0 - 1.0);
  vec2 l = 1.0 - smoothstep(dw - dd * 1.5, dw + dd * 1.5, g);
  l *= clamp(vec2(width) / dw, 0.0, 1.0);
  l = mix(l, vec2(width), clamp(dd * 2.0 - 1.0, 0.0, 1.0));
  return mix(l.x, 1.0, l.y);
}
// distance to the nearest whole number (continuous, good for repeating lines)
float rep(float x) { return abs(fract(x + 0.5) - 0.5); }
`;
export const GLSL_HASH = /* glsl */`
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm2(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise2(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
`;

// ------------------------------------------------------------------ zones
// Each zone has its own air: the colour of the fog, the sky and the glow.
const C = (r, g, b) => new THREE.Color(r, g, b);
const ZONE_AIR = [
  { y: 0, fog: C(0.075, 0.025, 0.14), zen: C(0.010, 0.006, 0.040), mid: C(0.09, 0.02, 0.19), hor: C(0.55, 0.07, 0.38), neon: C(0.25, 0.95, 1.0) },
  { y: TY(42), fog: C(0.10, 0.025, 0.13), zen: C(0.014, 0.004, 0.040), mid: C(0.14, 0.02, 0.18), hor: C(0.72, 0.08, 0.45), neon: C(1.0, 0.25, 0.85) },
  { y: TY(86), fog: C(0.03, 0.06, 0.10), zen: C(0.004, 0.012, 0.040), mid: C(0.02, 0.07, 0.15), hor: C(0.10, 0.42, 0.52), neon: C(0.42, 0.9, 0.16) },
  { y: TY(130), fog: C(0.11, 0.045, 0.04), zen: C(0.020, 0.008, 0.035), mid: C(0.17, 0.05, 0.12), hor: C(0.85, 0.32, 0.12), neon: C(1.0, 0.55, 0.1) },
  { y: TY(175), fog: C(0.10, 0.02, 0.05), zen: C(0.012, 0.002, 0.020), mid: C(0.12, 0.01, 0.08), hor: C(0.78, 0.06, 0.22), neon: C(1.0, 0.23, 0.42) },
];
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ platforms
export const PLATFORM_VS = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 aState;   // x alpha, y pattern, z warn, w seed
varying vec3 vLocal;
varying vec3 vScale;
varying vec3 vN;
varying vec3 vW;
varying vec3 vCol;
varying vec4 vState;
void main() {
  mat4 im = instanceMatrix;
  vec3 sc = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz));
  vScale = sc;
  vLocal = position;
  vec4 wp = modelMatrix * im * vec4(position, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * (mat3(im) * (normal / (sc * sc))));
  vCol = instanceColor;
  vState = aState;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

export const PLATFORM_FS = /* glsl */`
uniform float uTime;
uniform float uBeat;
uniform float uCyl;
uniform float uContrast;
#include <common>
#include <fog_pars_fragment>
varying vec3 vLocal;
varying vec3 vScale;
varying vec3 vN;
varying vec3 vW;
varying vec3 vCol;
varying vec4 vState;
${GLSL_AA}
${GLSL_HASH}
${GLSL_ENV}

float edgeDist() {
  if (uCyl > 0.5) {
    float dr = (0.5 - length(vLocal.xz)) * vScale.x;
    float dy = (0.5 - abs(vLocal.y)) * vScale.y;
    return max(dr, dy);
  }
  vec3 d = (0.5 - abs(vLocal)) * vScale;
  float mn = min(d.x, min(d.y, d.z));
  float mx = max(d.x, max(d.y, d.z));
  return d.x + d.y + d.z - mn - mx;
}

void main() {
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float ndv = abs(dot(n, V));
  float topFace = smoothstep(0.55, 0.85, n.y);
  float side = 1.0 - abs(n.y);
  float pat = vState.y;
  vec3 neon = vCol;

  // the deck: plates of dark metal, each a little different, brushed, seams
  // between them; the sides ribbed; under it the lights that hold it up
  vec3 q3 = vLocal * vScale;
  float botFace = smoothstep(0.55, 0.85, -n.y);
  // (smoothed edges are worked out a hair outside the face, where a distance to
  // the edge is below nought and a glow would blow up into a spark)
  float e = max(edgeDist(), 0.0);
  vec2 pq = q3.xz / 1.25 + vState.w;
  float seam = aaGrid(pq, 0.045), tone = hash12(floor(pq) + floor(vState.w * 64.0));
  float brush = 0.5;
  #ifndef LITE
  brush = texture2D(tCl, (tone > 0.5 ? q3.xz : q3.zx) * vec2(0.42, 0.05) + tone).b;
  #endif
  vec3 deck = mix(vec3(0.016, 0.015, 0.032), vec3(0.052, 0.048, 0.088), tone * 0.45 + brush * 0.6) * (1.0 - 0.6 * seam);
  float gapL = aaLine(e - 0.115, 0.022);                      // a groove inside the lit edge
  deck *= 1.0 - 0.75 * gapL;
  float ribX = (abs(n.x) > abs(n.z) ? q3.z : q3.x) / 0.42;
  if (uCyl > 0.5) ribX = atan(vLocal.z, vLocal.x) * vScale.x * 0.5 / 0.42;
  float rib = 1.0 - smoothstep(0.1, 0.42, abs(fract(ribX) - 0.5));
  vec3 wall = mix(vec3(0.010, 0.009, 0.022), vec3(0.036, 0.033, 0.062), mix(rib, 0.4, clamp(fwidth(ribX), 0.0, 1.0)));
  wall += neon * 0.075 * (vLocal.y + 0.5);
  vec3 body = mix(wall, deck, topFace);
  // what the metal mirrors: more of it the flatter the eye looks along it
  vec3 rn = normalize(n + vec3(brush - 0.5, 0.0, tone - 0.5) * 0.1 * topFace);
  float fres = 1.0 - clamp(dot(rn, V), 0.0, 1.0); fres = fres * fres * fres;
  body += cityGlow(reflect(-V, rn)) * (0.05 + 0.62 * fres) * (1.0 - 0.7 * seam * topFace) * (1.0 - botFace);

  float core = aaLine(e, 0.05 + uContrast * 0.03);
  float hot = aaLine(e, 0.018 + uContrast * 0.012);           // the white heart of the tube
  float glow = exp(-e * 7.0) * 0.24 + exp(-e * 2.2) * 0.055;
  float inset = aaLine(e - 0.26, 0.018) * topFace;
  float tiles = seam * topFace * 0.5;
  float extra = 0.0;
  float intensity = 1.0;

  if (pat > 0.5 && pat < 1.5) {           // bounce pad: rings rushing outwards
    float x = length(vLocal.xz) * vScale.x * 1.3 - uTime * 1.4;
    extra = topFace * aaLineFw(rep(x), 0.09, fwidth(x)) * 0.9;
    intensity = 1.25;
  } else if (pat > 1.5 && pat < 2.5) {    // crumble: dashed edge, cracks, pulses when about to fall
    float s = (vW.x + vW.z + vW.y) * 1.6;
    float fs = fwidth(s);
    core *= smoothstep(0.18 - fs, 0.18 + fs, rep(s));
    vec2 q = vW.xz * 1.7;
    float crack = abs(sin(q.x * 2.1 + sin(q.y * 1.3) * 2.0) * sin(q.y * 1.7 + sin(q.x * 1.1)));
    extra = topFace * aaLine(crack, 0.035) * 0.5;
    hot *= core;
    intensity = 1.0 + vState.z * (0.45 + 0.25 * sin(uTime * 9.0));
  } else if (pat > 2.5 && pat < 3.5) {    // blink: moving stripes, a soft pulse before vanishing
    float s = (vW.x - vW.z) * 1.2 + uTime * 0.6;
    extra = topFace * aaLineFw(rep(s), 0.1, fwidth(s)) * 0.35;
    if (vState.z > 0.5) intensity = 0.7 + 0.3 * (0.5 + 0.5 * cos(uTime * 9.0));
  } else if (pat > 3.5 && pat < 4.5) {    // checkpoint: slow rings
    // and a dial round them: ticks, and three arcs that turn
    float rr = length(vLocal.xz) * vScale.x, x = rr * 0.8 - uTime * 0.5, R = vScale.x * 0.5;
    extra = topFace * aaLineFw(rep(x), 0.06, fwidth(x)) * 0.42 * smoothstep(R * 0.2, R * 0.3, rr) * (1.0 - smoothstep(R * 0.66, R * 0.7, rr));
    float an = atan(vLocal.z, vLocal.x) / 6.2831853, da = length(fwidth(q3.xz)) / max(rr, 0.1) / 6.2831853;
    extra += topFace * aaLineFw(rep(an * 48.0), 0.09, da * 48.0) * aaLine(rr - R * 0.83, R * 0.035) * 0.8;
    float arcs = smoothstep(0.42, 0.45, abs(fract(an * 3.0 + uTime * 0.05) - 0.5) * 1.6 + 0.02);
    extra += topFace * aaLine(rr - R * 0.74, 0.06) * (1.0 - arcs) * 0.9;
    intensity = 1.15;
  } else if (pat > 4.5 && pat < 5.5) {    // plain
    core = 0.0; hot = 0.0; glow *= 0.3; inset = 0.0;
  } else if (pat > 5.5 && pat < 6.5) {    // spinning disc: spokes show the turn
    float a = atan(vLocal.z, vLocal.x + 1e-5) * 6.0 / 6.2831853;
    float fa = length(fwidth(vLocal.xz)) / max(length(vLocal.xz), 0.02) * 6.0 / 6.2831853;
    extra = topFace * aaLineFw(rep(a), 0.07, fa) * 0.6 * smoothstep(0.08, 0.2, length(vLocal.xz));
  } else if (pat > 6.5 && pat < 7.5) {    // goal: shimmering gold
    float r = length(vLocal.xz) * vScale.x;
    extra = topFace * (0.25 + 0.25 * sin(r * 3.0 - uTime * 3.0));
    intensity = 1.4;
  } else if (pat > 7.5 && pat < 8.5) {    // booster: chevrons racing the way it throws you
    float z = vLocal.z * vScale.z, x = abs(vLocal.x * vScale.x);
    float ch = (z - x * 0.9) * 1.4 - uTime * 2.6;
    extra = topFace * aaLineFw(rep(ch), 0.13, fwidth(ch)) * 1.1;
    intensity = 1.3;
  } else if (pat > 8.5 && pat < 9.5) {    // grav-beam emitter: rings drawn in to the middle
    float x = length(vLocal.xz) * vScale.x * 1.6 + uTime * 1.7;
    extra = topFace * aaLineFw(rep(x), 0.08, fwidth(x)) * 0.9;
    intensity = 1.25;
  } else if (pat > 9.5 && pat < 10.5) {   // beat tile: flashes on every beat, flickers before it goes out
    float flash = exp(-fract(uBeat) * 4.5);
    vec2 q = abs(vLocal.xz * vScale.xz);
    float sq = max(q.x, q.y) * 2.2 - flash * 0.9;
    extra = topFace * (aaLineFw(rep(sq), 0.1, fwidth(sq)) * 0.55 + 0.3) * (0.35 + 0.9 * flash);
    intensity = 0.85 + 0.55 * flash;
    if (vState.z > 0.5) intensity *= 0.55 + 0.45 * (0.5 + 0.5 * cos(uTime * 16.0));
  }

  // underneath: a lit frame and a slow pulse running out of the middle
  if (botFace > 0.01) {
    float m = uCyl > 0.5 ? length(q3.xz) : max(abs(q3.x), abs(q3.z)), px = m * 1.1 - uTime * 0.7;
    extra += botFace * (aaLine(e - 0.42, 0.06) * 0.8 + aaLineFw(rep(px), 0.05, fwidth(px)) * 0.22 + 0.07 + 0.25 * exp(-m * 1.4));
  }
  vec3 col = body + neon * (core * 1.3 + glow + inset * 0.6 + tiles * 0.05 + extra) * intensity + vec3(0.75) * hot * intensity;
  gl_FragColor = vec4(min(col, vec3(3.0)), vState.x);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export function platformMaterial(cyl, transparent) {
  return neon(new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      { uTime: { value: 0 }, uBeat: { value: 0 }, uCyl: { value: cyl ? 1 : 0 }, uContrast: { value: 0 } },
    ]),
    vertexShader: PLATFORM_VS,
    fragmentShader: PLATFORM_FS,
    fog: true,
    transparent,
  }));
}

// ------------------------------------------------------------------ sky
export const SKY_VS = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
export { SKY_FS };

// ------------------------------------------------------------------ ground
const GROUND_VS = /* glsl */`
#include <common>
#include <fog_pars_vertex>
varying vec3 vW;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
// what rain leaves behind, and the traffic of the streets
export const GLSL_WET = /* glsl */`
vec3 wet(vec3 col, vec3 w, float k) {
  vec3 V = normalize(cameraPosition - w);
  vec3 n = vec3(0.0, 1.0, 0.0); float pud = 0.5;
  #ifndef LITE
  float dist = length(cameraPosition - w);
  pud = smoothstep(0.42, 0.62, texture2D(tCl, w.xz * 0.011).a * 0.6 + texture2D(tCl, w.zx * 0.043).g * 0.45);
  vec2 rp = texture2D(tWa, w.xz * 0.09).xy - 0.5;
  n = normalize(vec3(rp.x, 1.0, rp.y) * vec3(mix(0.35, 0.07, pud) / (1.0 + dist * 0.01), 1.0, mix(0.35, 0.07, pud) / (1.0 + dist * 0.01)));
  #endif
  float f = 1.0 - clamp(dot(n, V), 0.0, 1.0); f = f * f; f *= f;
  return col * (1.0 - 0.45 * pud * k) + cityGlow(reflect(-V, n)) * (0.05 + 0.75 * f + 0.16 * pud) * k;
}
// across: the place over the street, along: down it, cell: which street, on: where it is a street
vec3 cars(float across, float along, float cell, float on) {
  float c0 = floor(cell + 0.5), d = across - c0 * 34.0, dir = d > 0.0 ? 1.0 : -1.0;
  float sp = 8.0 + 7.0 * hash12(vec2(c0, dir)), k = (along + dir * uTime * sp) / 21.0 + hash12(vec2(c0 * 3.1, dir)) * 7.0;
  float id = floor(k), f = dir > 0.0 ? fract(k) : 1.0 - fract(k);
  float body = smoothstep(0.0, 0.05, f) * exp(-f * 9.0) * step(0.45, hash12(vec2(id, c0 + dir * 9.0)));
  float lane = 1.0 - smoothstep(0.7, 1.5, abs(abs(d) - 2.4));
  return (dir > 0.0 ? vec3(1.0, 0.9, 0.75) : vec3(1.0, 0.16, 0.12)) * body * lane * on * 1.6;
}
`;
const GROUND_FS = /* glsl */`
uniform float uTime;
uniform vec3 uHor, uNeon;
#include <common>
#include <fog_pars_fragment>
varying vec3 vW;
${GLSL_AA}
${GLSL_HASH}
${GLSL_ENV}
${GLSL_WET}
void main() {
  vec2 p = vW.xz;
  float r = length(p);
  vec3 col = vec3(0.012, 0.008, 0.028);
  // streets between the blocks (blocks every 34 m, streets 10 m wide)
  vec2 bq = p / 34.0;
  vec2 bd = abs(fract(bq + 0.5) - 0.5) * 34.0;      // metres from the middle of a street
  float street = max(1.0 - smoothstep(4.8, 5.2, bd.x), 1.0 - smoothstep(4.8, 5.2, bd.y));
  // lane markings: dashed lines down the middle of each street
  float dashX = smoothstep(0.35, 0.4, rep(p.y / 6.0)), dashY = smoothstep(0.35, 0.4, rep(p.x / 6.0));
  float lanes = max(aaLine(bd.x, 0.12) * dashX, aaLine(bd.y, 0.12) * dashY) * street;
  // kerbs glow faintly
  float kerb = max(aaLine(bd.x - 5.0, 0.1), aaLine(bd.y - 5.0, 0.1));
  // blocks: fine tiles
  float tiles = aaGrid(p / 4.0, 0.03) * (1.0 - street);
  col += vec3(0.25, 0.85, 1.0) * lanes * 0.35 + vec3(0.8, 0.2, 0.9) * kerb * 0.35 + vec3(0.35, 0.15, 0.6) * tiles * 0.16;
  // cars in the streets: white one way, red the other
  float inX = 1.0 - smoothstep(4.6, 5.0, bd.x), inY = 1.0 - smoothstep(4.6, 5.0, bd.y);
  col += cars(p.x, p.y, bq.x, inX * (1.0 - inY)) + cars(p.y, p.x, bq.y, inY * (1.0 - inX));
  // the plaza round the tower: rings that slowly travel outwards
  float plaza = 1.0 - smoothstep(43.0, 44.0, r);
  float ringsX = r / 4.0 - uTime * 0.25;
  float rings = aaLineFw(rep(ringsX), 0.03, fwidth(ringsX)) * plaza;
  float rim = aaLine(r - 44.0, 0.15);
  col = mix(col, vec3(0.02, 0.012, 0.04), plaza * 0.6);
  col += uNeon * (rings * 0.35 + rim * 1.1) + uNeon * plaza * aaGrid(p / 2.0, 0.025) * 0.12;
  col += uNeon * exp(-max(r - 3.2, 0.0) * 0.12) * 0.25;   // light spilling from the spire
  // after the rain: the city stands on its head in the puddles
  col = wet(col, vW, 1.0);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ------------------------------------------------------------------ buildings
export const BUILD_VS = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 aB;       // x seed, y style, z lit fraction, w haze (far ring)
varying vec3 vLocal, vScale, vW, vTint, vLN, vRay;
varying vec4 vB;
void main() {
  mat4 im = instanceMatrix;
  vec3 sc = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz));
  vScale = sc; vLocal = position; vLN = normal;
  vec4 wp = modelMatrix * im * vec4(position, 1.0);
  vW = wp.xyz;
  vTint = instanceColor; vB = aB;
  vec3 ray = wp.xyz - cameraPosition;                    // the eye's ray in the frame of the building (m)
  vRay = vec3(dot(im[0].xyz, ray) / sc.x, dot(im[1].xyz, ray) / sc.y, dot(im[2].xyz, ray) / sc.z);
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
export const BUILD_FS = /* glsl */`
uniform float uTime;
uniform float uBeat;
uniform vec3 uHor, uFogC;
#include <common>
#include <fog_pars_fragment>
varying vec3 vLocal, vScale, vW, vTint, vLN, vRay;
varying vec4 vB;
${GLSL_AA}
${GLSL_HASH}
${GLSL_ENV}
${GLSL_ROOM}
void main() {
  #ifdef USE_FOG
  { float fd = fogDensity * vFogDepth;            // (lost in the haze: nothing to work out)
    if (fd * fd > 4.2) { gl_FragColor = vec4(fogColor, 1.0); return; } }
  #endif
  // per building values come in as varyings, which can wobble a hair from pixel
  // to pixel; snapped, the window hash cannot flicker between lit and dark
  float seed = floor(vB.x * 1024.0 + 0.5) / 1024.0, style = vB.y, litF = floor(vB.z * 1024.0 + 0.5) / 1024.0;
  vec3 base = mix(vec3(0.013, 0.011, 0.028), vec3(0.024, 0.024, 0.041), fract(seed * 7.31));
  vec3 col = base;
  vec3 ray = normalize(vRay);
  vec3 m = vLocal * vScale;
  if (vLN.y > 0.5) {
    // roof: wet felt with seams and puddles, a neon trim round the edge (a roof
    // on the route: a deck of plates, so it reads as a place to land)
    vec2 ed = (0.5 - abs(vLocal.xz)) * vScale.xz;
    float walk = step(1.5, vB.w), em = max(min(ed.x, ed.y), 0.0);
    vec4 st = texture2D(tCl, m.xz * 0.045 + seed);
    if (style > 3.5) {                       // the fan on a machine
      vec2 fq = m.xz / max(0.6, min(vScale.x, vScale.z)) * 2.4; float fr = length(fq), fa = atan(fq.y, fq.x);
      float blades = smoothstep(0.2, 0.5, abs(sin(fa * 2.5 + uTime * 5.0))) * step(fr, 0.85) * step(0.16, fr);
      col = vec3(0.075, 0.072, 0.098) * (0.7 + 0.6 * st.g) * (1.0 - 0.75 * step(fr, 0.92) + 0.45 * blades);
    } else {
      float seam = walk > 0.5 ? aaGrid(m.xz / 1.5, 0.03) : aaGrid(m.xz / vec2(3.4, 40.0), 0.02);
      float pud = smoothstep(0.5, 0.66, st.a * 0.55 + st.g * 0.5);
      col = mix(vec3(0.016, 0.014, 0.028), vec3(0.036, 0.034, 0.056), st.g) * (1.0 - 0.45 * seam);
      if (walk > 0.5) {
        float tone = hash12(floor(m.xz / 1.5) + seed * 91.0);
        col = mix(vec3(0.022, 0.020, 0.040), vec3(0.058, 0.054, 0.092), tone * 0.6 + st.b * 0.5) * (1.0 - 0.55 * seam);
        float hz = (m.x + m.z) * 1.1;       // the edge to jump from: a striped border
        float band = smoothstep(0.62, 0.66, em) * (1.0 - smoothstep(1.04, 1.08, em));
        col = mix(col, mix(vec3(0.012, 0.010, 0.022), vTint * 0.42, smoothstep(0.0, clamp(fwidth(hz), 0.02, 0.5), abs(fract(hz) - 0.5) - 0.25)), band * 0.75);
      }
      float f = 1.0 - clamp(-ray.y, 0.0, 1.0); f *= f; f *= f;
      col += cityGlow(vec3(ray.x + (st.g - 0.5) * 0.12, -ray.y, ray.z)) * (0.04 + 0.6 * f + 0.14 * pud);
      col += vTint * aaLine(em, 0.12 + walk * 0.06) * (0.9 + walk * 0.7) + vec3(0.6) * aaLine(em, 0.05) * walk;
      col += vTint * exp(-em * 0.8) * (0.05 + 0.06 * walk);
      col += walk * vTint * aaLine(em - 0.45, 0.025) * 0.5;
    }
  } else if (vLN.y > -0.5) {
    bool alongX = abs(vLN.z) > 0.5;
    float u = alongX ? m.x : m.z;
    float face = alongX ? (vLN.z > 0.0 ? 1.0 : 2.0) : (vLN.x > 0.0 ? 3.0 : 4.0);
    float halfW = (alongX ? vScale.x : vScale.z) * 0.5;
    float v = max(vLocal.y + 0.5, 0.0) * vScale.y;    // metres above the base
    float top = max(vScale.y - v, 0.0);
    // the eye's way seen from this face: across, up, into the house
    vec3 rd = alongX ? vec3(ray.x, ray.y, -sign(vLN.z) * ray.z) : vec3(ray.z, ray.y, -sign(vLN.x) * ray.x);
    rd.z = max(rd.z, 0.001);
    if (style > 3.5) {
      // a machine or a mast on a roof: louvres in sheet metal
      float lo = v / 0.22;
      col = vec3(0.055, 0.052, 0.075) * (0.55 + 0.55 * mix(smoothstep(0.1, 0.8, fract(lo)), 0.5, clamp(fwidth(lo), 0.0, 1.0)));
      col += cityGlow(vec3(rd.x, rd.y, -rd.z)) * 0.07 + vTint * 0.03;
    } else {
    vec3 cool = vTint * 1.1 + 0.18, warm = mix(vec3(1.0, 0.62, 0.30), vec3(1.0, 0.82, 0.58), fract(seed * 3.7));
    // the cells of the front: windows (0), a glass wall with strips of light (1), ribbons of offices (2), the club (3)
    vec2 cs = style < 0.5 ? vec2(2.4, 3.4) : style < 1.5 ? vec2(3.0, 3.4) : style < 2.5 ? vec2(4.8, 3.4) : vec2(5.0, 5.0);
    vec4 op = style < 0.5 ? vec4(0.17, 0.24, 0.83, 0.80) : style < 1.5 ? vec4(0.10, 0.07, 0.90, 0.95) : style < 2.5 ? vec4(0.012, 0.28, 0.988, 0.86) : vec4(0.04, 0.05, 0.96, 0.95);
    vec2 cu = vec2((u + halfW) / cs.x, v / cs.y), fw = fwidth(cu), f = fract(cu);
    float px = max(fw.x, fw.y), lod = smoothstep(0.13, 0.4, px);
    vec2 om = smoothstep(op.xy - fw, op.xy + fw, f) * (1.0 - smoothstep(op.zw - fw, op.zw + fw, f));
    float glass = mix(om.x * om.y, (op.z - op.x) * (op.w - op.y), lod);
    vec2 id = floor(cu) + vec2(face * 37.0, floor(seed * 113.0));
    float p = style < 0.5 ? litF : style < 1.5 ? litF * 0.3 : style < 2.5 ? litF * 1.15 : 0.12;
    float hl = hash12(id), h2 = hash12(id * 1.7 + 3.0), h3 = hash12(id + 9.0);
    if (style > 1.5 && style < 2.5) hl = mix(hash12(vec2(id.y, seed * 71.0 + face)), hl, 0.4);   // (whole floors work late)
    float lit = step(1.0 - p, hl), bri = 0.5 + 0.5 * h3;
    vec3 lamp = mix(mix(warm, vec3(1.0, 0.86, 0.68), h3 * 0.6), cool, step(style > 0.5 ? 0.3 : 0.66, h2));
    vec3 inside = lamp * 0.52;
    float nearK = 0.0;
    #ifdef LITE
    inside *= 0.62 + 0.7 * clamp((f.y - op.y) / (op.w - op.y), 0.0, 1.0) * (1.0 - lod) + 0.35 * lod;   // (the lamp is under the ceiling)
    #else
    // near by one sees into the rooms
    nearK = 1.0 - smoothstep(0.035, 0.11, px);
    if (nearK > 0.0 && lit > 0.5) {
      vec2 pc = f * cs;
      vec3 rm = room(pc, cs, rd, id, lamp);
      // blinds, some way down; frames
      float down = op.w - (op.w - op.y) * h2 * h2 * 0.85, bl = step(down, f.y) * step(0.35, h3);
      float slat = 0.72 + 0.28 * mix(smoothstep(0.1, 0.6, fract(pc.y * 9.0)), 0.6, clamp(fw.y * cs.y * 9.0, 0.0, 1.0));
      rm = mix(rm, lamp * 0.34 * slat, bl);
      float bar = max(aaLine((f.x - 0.5) * cs.x, 0.035), aaLine((f.y - mix(op.y, op.w, 0.68)) * cs.y, 0.03));
      if (style > 1.5 && style < 2.5) bar = aaLineFw(rep(f.x * 3.0) * 1.6, 0.03, fw.x * 4.8);
      rm *= 1.0 - 0.85 * bar;
      rm *= 0.55 + 0.45 * smoothstep(0.0, 0.10, op.w - f.y);        // (the lintel's shadow)
      inside = mix(inside, rm, nearK);
    }
    #endif
    vec3 win = mix(inside * lit * bri, mix(warm, cool, 0.38) * p * 0.4, lod);
    // the glass mirrors the city, the flatter the look the more
    float fr = 1.0 - clamp(rd.z, 0.0, 1.0); fr *= fr; fr *= fr;
    float ax = face < 1.5 ? -1.0 : face < 2.5 ? 1.0 : 0.6;
    vec3 mr = vec3(rd.x * ax + 0.3 * face, rd.y, -rd.z), mir = px < 0.16 ? cityGlow(mr) : cityDim(mr);
    vec3 gl = vec3(0.007, 0.008, 0.017) + win + mir * (0.065 + 0.85 * fr) * (1.0 - 0.5 * lit * (1.0 - lod));

    // the wall: plates with seams, stained by the rain, lit by its own neon
    float stain = 0.55;
    #ifndef LITE
    if (px < 0.3) stain = texture2D(tCl, vec2(u * 0.05 + seed, v * 0.017)).b;
    #endif
    float floors = aaLineFw(rep(cu.y), 0.022, fw.y) , piers = aaLineFw(rep(cu.x), 0.02, fw.x);
    vec3 wall = base * (0.65 + 1.0 * stain) * (1.0 - 0.6 * max(floors, piers)) + base * 1.6 * aaLineFw(rep(cu.y) - 0.05, 0.016, fw.y);
    wall += mir * (0.018 + 0.12 * fr);
    col = mix(wall, gl, glass);

    if (style > 0.5 && style < 1.5) {
      // strips of light up the front with slow pulses in them; they colour the glass beside
      float x = cu.x, s = aaLineFw(rep(x), 0.055, fw.x);
      float pw = clamp(0.5 + 0.5 * sin(v * 0.12 - uTime * 1.5 + floor(x + 0.5) * 1.3 + seed * 20.0), 0.0, 1.0); pw *= pw;
      float pulse = 0.35 + 0.65 * pw * pw;
      col += (cool * s * 1.1 + vec3(0.5) * aaLineFw(rep(x), 0.018, fw.x) + vTint * exp(-rep(x) * 9.0) * 0.16) * pulse;
    } else if (style > 2.5) {
      // the club district: chevrons of light that flash on the beat
      float flash = exp(-fract(uBeat) * 4.0);
      float y = v / 5.0 - abs(u) * 0.35 / 5.0, row = floor(y);
      float on = step(0.45, hash12(vec2(row, seed * 31.0 + face + floor(uBeat * 0.25)))), pw = 0.25 + 1.1 * flash * on;
      col += (cool * aaLineFw(rep(y), 0.09, fwidth(y)) + vTint * exp(-rep(y) * 8.0) * 0.14) * pw;
    }
    // shops at the foot: lit rooms behind panes, a sign of neon over each
    if (v < 5.4 && vW.y < 6.0) {
      vec2 sq = vec2((u + halfW) / 4.6, v); float sid = floor(sq.x) + face * 17.0, sh = hash12(vec2(sid, seed * 57.0)), sfw = fwidth(sq.x), sf = fract(sq.x);
      vec3 sc = sh < 0.35 ? vec3(0.2, 0.85, 1.0) : sh < 0.6 ? vec3(1.0, 0.25, 0.75) : sh < 0.8 ? vec3(1.0, 0.62, 0.3) : vec3(0.55, 0.35, 1.0);
      float on = step(0.22, hash12(vec2(sid, 7.0 + seed * 31.0)));
      float open = smoothstep(0.06, 0.06 + sfw, sf) * (1.0 - smoothstep(0.94 - sfw, 0.94, sf)) * smoothstep(0.4, 0.5, v) * (1.0 - smoothstep(3.2, 3.3, v));
      vec3 rm = mix(vec3(1.0, 0.8, 0.6), sc, 0.35) * 0.32;
      #ifndef LITE
      rm = mix(rm, room(vec2(sf * 4.6, v), vec2(4.6, 3.4), rd, vec2(sid, seed * 57.0), mix(vec3(1.0, 0.82, 0.64), sc, 0.4)), 1.0 - smoothstep(0.03, 0.12, sfw));
      #endif
      float bar = max(aaLineFw(rep(sf * 3.0) * 1.53, 0.035, sfw * 4.6), aaLine(v - 2.5, 0.04));
      col = mix(col, rm * (0.12 + 0.75 * on) * (1.0 - 0.8 * bar) + mir * 0.1, open);
      // the sign: a tube round a word of light
      vec2 sg = vec2((sf - 0.5) * 4.6, v - 4.15); float w = 0.9 + 0.8 * sh, bx = max(abs(sg.x) - w, abs(sg.y) - 0.42);
      float word = step(0.38, hash12(vec2(floor(sg.x * 4.5), sid))) * step(abs(sg.x), w - 0.25) * step(abs(sg.y), 0.17) * step(0.16, fract(sg.x * 4.5));
      float sn = clamp(sfw * 4.6 * 3.0, 0.0, 1.0);
      col += sc * on * (aaLine(bx, 0.045) * 1.1 + mix(word, 0.45 * step(bx, 0.0), sn) * 0.9 + 0.16 * exp(-max(bx, 0.0) * 2.4));
    }
    // neon at the roofline and up the corners, and what it throws on the wall
    float edU = max(halfW - abs(u), 0.0);   // (never below nought: see the platforms)
    col += vTint * (aaLine(top - 0.45, 0.16) * 1.2 + aaLine(edU, 0.07) * 0.35) + vec3(0.5) * aaLine(top - 0.45, 0.05);
    col += vTint * (exp(-abs(top - 0.45) * 0.9) * 0.10 + exp(-edU * 1.1) * 0.035) * (1.0 - 0.5 * glass);
    // light bouncing up from the street
    col += vTint * 0.05 * exp(-v * 0.08) + uHorG * 0.10 * exp(-max(vW.y, 0.0) * 0.045);
    }
  }
  // the far ring has its own haze, thicker near the ground
  if (vB.w > 0.5 && vB.w < 1.5) {
    float up = vW.y - cameraPosition.y;       // (below the eye they sink into the dark haze, above it they stand before the glow)
    float hz = 0.52 + 0.38 * (1.0 - smoothstep(-60.0, 170.0, up));
    col = mix(col, mix(uFogC, uHor * 0.36 + uFogC * 0.55, smoothstep(-90.0, 50.0, up)), hz);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ------------------------------------------------------------------ billboards
export const BOARD_VS = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 aBoard;   // x seed, rgb of the second colour in yzw
varying vec2 vUv;
varying vec3 vA, vB2;
varying float vSeed;
void main() {
  vUv = uv; vA = instanceColor; vB2 = aBoard.yzw; vSeed = aBoard.x;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
export const BOARD_FS = /* glsl */`
uniform float uTime;
#include <common>
#include <fog_pars_fragment>
varying vec2 vUv;
varying vec3 vA, vB2;
varying float vSeed;
${GLSL_AA}
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main() {
  vec2 uv = vUv;
  float s = floor(vSeed * 1024.0 + 0.5) / 1024.0;   // snapped: a varying can wobble per pixel
  vec3 col = mix(vA, vB2, uv.y) * 0.1 + 0.015;
  vec2 fd = min(uv, 1.0 - uv);
  col += mix(vA, vB2, 0.5) * aaLine(min(fd.x, fd.y * 1.7), 0.012) * 0.9;     // frame
  // a logo on the left
  vec2 p = (uv - vec2(0.24, 0.5)) * vec2(1.7, 1.0);
  float kind = floor(fract(s * 3.17) * 3.0);
  float g;
  if (kind < 0.5) g = aaLine(length(p) - 0.27, 0.04);
  else if (kind < 1.5) g = aaLine(abs(p.x) + abs(p.y) - 0.3, 0.04);
  else g = aaLine(max(abs(p.x) * 0.87 + p.y * 0.5, -p.y) - 0.16, 0.035);
  float spin = 0.5 + 0.5 * sin(uTime * 1.3 + s * 30.0);
  col += vA * g * (1.0 + 0.4 * spin);
  // three lines of "text" on the right
  float bars = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float len = 0.14 + 0.16 * fract(s * 7.3 + fi * 0.37);
    vec2 q = uv - vec2(0.5 + len, 0.7 - fi * 0.19);
    float d = box(q, vec2(len, 0.045 - fi * 0.008));
    bars += 1.0 - smoothstep(-fwidth(d), fwidth(d), d);
  }
  col += vB2 * bars * 0.85;
  // a slow sweep of light
  float sw = (uv.x - fract(uTime * 0.09 + s)) * 7.0;
  col += (vA + vB2) * exp(-sw * sw) * 0.12;
  // soft scanlines that fade away before they can shimmer
  float k = uv.y * 46.0;
  col *= mix(0.84 + 0.16 * cos(k * 6.2831853), 0.92, clamp(fwidth(k) * 1.5, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ------------------------------------------------------------------ soft points (traffic, beacons, stars)
export const POINT_FS = /* glsl */`
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = (1.0 - smoothstep(0.12, 0.5, d)) * vAlpha;
  gl_FragColor = vec4(vColor * a, a);
}`;
const TRAFFIC_VS = /* glsl */`
uniform float uTime, uScale, uFogD;
attribute vec4 aLane;    // radius, height, angular speed, phase
attribute vec2 aTrail;   // trail index (0 = the car), wobble seed
varying vec3 vColor;
varying float vAlpha;
void main() {
  float r = aLane.x;
  float ang = aLane.w + uTime * aLane.z - aTrail.x * (1.3 / r) * sign(aLane.z);
  vec3 p = vec3(cos(ang) * r, aLane.y + sin(uTime * 0.25 + aTrail.y) * 1.2, sin(ang) * r);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float dist = max(-mv.z, 0.5);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uScale * 220.0 / dist, 1.6 * uScale, 10.0 * uScale) * (1.0 - aTrail.x * 0.1);
  float fog = exp(-uFogD * uFogD * dist * dist);
  vAlpha = (1.0 - aTrail.x / 6.0) * fog;
  vColor = color;
}`;
const BEACON_VS = /* glsl */`
uniform float uTime, uScale, uFogD;
attribute float aPhase;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
  float dist = max(-mv.z, 0.5);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uScale * 300.0 / dist, 2.0 * uScale, 12.0 * uScale);
  float blink = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(uTime * 1.8 + aPhase));
  vAlpha = (0.15 + 0.85 * blink) * max(exp(-uFogD * uFogD * dist * dist), 0.15);
  vColor = vec3(1.0, 0.16, 0.12) * 1.6;
}`;
export const STAR_VS = /* glsl */`
uniform float uTime, uScale;
attribute float aPhase;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w * 0.99999;   // behind everything, in front of the sky
  float tw = 0.75 + 0.25 * sin(uTime * (0.6 + fract(aPhase) * 1.2) + aPhase * 10.0);
  gl_PointSize = uScale * (1.4 + fract(aPhase * 7.0) * 1.4);
  vAlpha = tw * smoothstep(0.04, 0.3, normalize(position).y) * (0.45 + 0.55 * fract(aPhase * 3.0));
  vColor = mix(vec3(0.75, 0.8, 1.0), vec3(1.0, 0.75, 0.9), fract(aPhase * 13.0));
}`;

// ------------------------------------------------------------------ spire
const SPIRE_VS = /* glsl */`
#include <common>
#include <fog_pars_vertex>
varying vec3 vW;
varying vec3 vN;
void main() {
  vec4 wp = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SPIRE_FS = /* glsl */`
uniform float uTime;
uniform vec3 uZ0, uZ1, uZ2, uZ3, uZ4;
#include <common>
#include <fog_pars_fragment>
varying vec3 vW;
varying vec3 vN;
${GLSL_AA}
${GLSL_HASH}
${GLSL_ENV}
vec3 zoneCol(float y) {
  vec3 c = mix(uZ0, uZ1, smoothstep(${(TY(42) - 6).toFixed(1)}, ${(TY(42) + 6).toFixed(1)}, y));
  c = mix(c, uZ2, smoothstep(${(TY(86) - 6).toFixed(1)}, ${(TY(86) + 6).toFixed(1)}, y));
  c = mix(c, uZ3, smoothstep(${(TY(130) - 6).toFixed(1)}, ${(TY(130) + 6).toFixed(1)}, y));
  return mix(c, uZ4, smoothstep(${(TY(175) - 6).toFixed(1)}, ${(TY(175) + 6).toFixed(1)}, y));
}
void main() {
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float r = max(length(vW.xz), 0.1);
  float a = atan(vW.z, vW.x) / 6.2831853;
  float da = length(fwidth(vW.xz)) / r / 6.2831853;      // seam-free derivative of the angle
  float y = vW.y;
  vec3 neon = zoneCol(y);
  // panels: 16 round, 2.5 m tall
  float pu = a * 16.0, pv = y / 2.5;
  float panels = max(aaLineFw(rep(pu), 0.025, da * 16.0), aaLine(rep(pv), 0.03));
  // eight light channels with pulses of data running up
  float cu = a * 8.0 + 0.5;
  float ch = aaLineFw(rep(cu), 0.07, da * 8.0);
  float lane = floor(cu + 0.5);
  float pulse = pow(clamp(0.5 + 0.5 * sin(y * 0.3 - uTime * 2.6 + lane * 1.9), 0.0, 1.0), 10.0);
  // bright rings every 20 m
  float ring = aaLine(rep(y / 20.0) * 20.0, 0.22);
  // plates of dark metal, every other pair a screen where data runs down
  vec2 pid = floor(vec2(pu, pv));
  float tone = hash12(mod(pid, vec2(16.0, 997.0)) + 3.0);
  vec3 body = mix(vec3(0.030, 0.027, 0.060), vec3(0.075, 0.068, 0.120), tone) * (1.0 - 0.6 * panels);
  vec2 dq = vec2(a * 128.0, y * 2.4 + uTime * (0.8 + 2.4 * hash12(vec2(floor(a * 128.0), 5.0))));
  float scr = step(0.62, hash12(vec2(pid.x, floor(pid.y / 4.0)))), dl = clamp(da * 128.0 + fwidth(y * 2.4), 0.0, 1.0);
  vec2 df = abs(fract(dq) - 0.5);
  float bits = step(0.72, hash12(floor(dq))) * step(df.x, 0.36) * step(df.y, 0.3);
  body += neon * scr * mix(bits, 0.12, smoothstep(0.3, 0.9, dl)) * 0.34 * (1.0 - panels);
  vec3 rn = normalize(n + vec3(tone - 0.5, 0.0, 0.5 - tone) * 0.08);
  body += cityGlow(reflect(-V, rn)) * (0.10 + 0.6 * pow(1.0 - clamp(dot(rn, V), 0.0, 1.0), 4.0));
  float fr = clamp(1.0 - abs(dot(n, V)), 0.0, 1.0);
  body += neon * fr * fr * fr * 0.25;
  vec3 col = body + neon * (panels * 0.06 + ch * (0.16 + 1.3 * pulse) + exp(-rep(cu) * 9.0) * pulse * 0.16 + ring * 1.4 + exp(-rep(y / 20.0) * 20.0 * 1.2) * 0.14) + vec3(0.6) * ring;
  gl_FragColor = vec4(min(col, vec3(3.0)), 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ------------------------------------------------------------------ light beams
export const BEAM_VS = /* glsl */`
varying vec3 vN, vW;
varying float vV;
void main() {
  vV = uv.y;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
export const BEAM_FS = /* glsl */`
uniform vec3 uColor;
uniform float uOpacity;
varying vec3 vN, vW;
varying float vV;
void main() {
  vec3 V = normalize(cameraPosition - vW);
  float f = abs(dot(normalize(vN), V));
  float a = f * f * (1.0 - vV) * (1.0 - vV) * uOpacity * smoothstep(0.0, 0.03, vV);
  gl_FragColor = vec4(uColor * a, a);
}`;

export function labelTexture(text, color) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 96;
  const g = cv.getContext('2d');
  g.font = '800 60px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 16;
  g.fillStyle = color;
  g.fillText(text, 128, 50);
  g.shadowBlur = 0; g.fillStyle = '#ffffff';
  g.fillText(text, 128, 50);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// bright colours (lime, cyan) bloom far more than deep ones (magenta, red):
// bring them all to a similar brightness so no zone drowns in glow
export function evenNeon(c) {
  const L = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  return c.multiplyScalar(Math.max(0.6, Math.min(1, 0.5 / Math.max(L, 1e-3))));
}
export const rng = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
export const NEONS = [0xff2bd6, 0x00e5ff, 0x8a5cff, 0xff8c1a, 0x39ffb0, 0xff3b6b];

export class World {
  constructor(scene, level, renderer, opts = {}) {
    neonSetup(renderer, opts.quality);
    this.scene = scene;
    this.level = level;
    this.time = 0;
    this.materials = [];
    this.timed = [];          // every material with a uTime uniform
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._c = new THREE.Color();
    this.air = { fog: new THREE.Color(), zen: new THREE.Color(), mid: new THREE.Color(), hor: new THREE.Color(), neon: new THREE.Color() };
    this.hs = 0;

    scene.fog = new THREE.FogExp2(0x1d0736, 0.0055);
    this.fog = scene.fog;
    this.buildSky();
    this.buildGround();
    this.buildCity();
    this.buildTraffic();
    this.buildBeams();
    this.buildSpire();
    this.buildPlatforms();
    this.buildCheckpoints();
    this.buildGoal();
    this.buildDust();
    // a coloured light that travels with the hero, so the hero picks up the neon
    this.heroLight = new THREE.PointLight(0xffffff, 14, 0, 2);
    scene.add(this.heroLight);
    this.applyAir(0, true);
  }

  timedMat(m) { this.timed.push(m); return m; }

  // ---------------------------------------------------------------- sky
  buildSky() {
    const sun = new THREE.Vector3(-0.8, 0.075, -0.55), planet = planetDir(sun);
    this.skyMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uSunDir: { value: sun }, uPlanet: { value: planet },
        uZen: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uFog: { value: new THREE.Color() },
      },
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false,
    }));
    neon(this.skyMat);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), this.skyMat);
    sky.renderOrder = 50;        // after everything solid: only the pixels nothing covers
    sky.frustumCulled = false;
    this.sky = sky;
    this.scene.add(sky);

    // stars as soft points: steady, no pixel crawl
    const N = 1400, pos = new Float32Array(N * 3), ph = new Float32Array(N);
    const r = rng(7);
    for (let i = 0; i < N; i++) {
      const y = 0.03 + r() * 0.97, a = r() * Math.PI * 2, k = Math.sqrt(1 - y * y);
      if (Math.cos(a) * k * planet.x + y * planet.y + Math.sin(a) * k * planet.z > 0.965) continue;   // (none before the planet)
      pos.set([Math.cos(a) * k * 900, y * 900, Math.sin(a) * k * 900], i * 3);
      ph[i] = r() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    this.starMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
      vertexShader: STAR_VS, fragmentShader: POINT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.stars = new THREE.Points(g, this.starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -9;
    this.scene.add(this.stars);
  }

  // ---------------------------------------------------------------- ground
  buildGround() {
    this.groundMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uHor: { value: new THREE.Color() }, uNeon: { value: new THREE.Color() } }]),
      vertexShader: GROUND_VS, fragmentShader: GROUND_FS, fog: true,
    }));
    neon(this.groundMat);
    const floor = new THREE.Mesh(radialDisc(1500, 56, 96), this.groundMat);
    floor.renderOrder = 40;      // (after the houses that stand on it)
    this.scene.add(floor);
  }

  // ---------------------------------------------------------------- city
  buildCity() {
    const r = rng(4242);
    const towers = [];   // { x, z, w, d, h, yaw, style, lit, tint, far }
    const STEP = 34;
    for (let gx = -12; gx <= 12; gx++) {
      for (let gz = -12; gz <= 12; gz++) {
        const cx = gx * STEP, cz = gz * STEP, dist = Math.hypot(cx, cz);
        if (dist < 64 || dist > 400) continue;
        const bw = STEP - 10;
        const n = 1 + Math.floor(r() * 3);
        const far = smooth(70, 330, dist);
        for (let k = 0; k < n; k++) {
          const w = n === 1 ? bw : bw / 2 - 1, d = n <= 2 ? bw : bw / 2 - 1;
          const ox = n === 1 ? 0 : (k % 2 ? 1 : -1) * (bw / 4 + 0.5);
          const oz = n <= 2 ? 0 : (k < 2 ? -1 : 1) * (bw / 4 + 0.5);
          let h = 12 + r() * 26 + far * r() * 90;
          if (r() < 0.05 + far * 0.1) h += 40 + r() * 90;    // landmark towers
          h = Math.round(h / 3.4) * 3.4;
          const tint = NEONS[Math.floor(r() * NEONS.length)];
          const style = r() < 0.62 ? 0 : r() < 0.55 ? 1 : 2;
          towers.push({ x: cx + ox, z: cz + oz, w, d, h, style, lit: 0.25 + r() * 0.4, tint, far: 0 });
          // a narrower setback on top of some towers
          if (h > 40 && r() < 0.45) {
            const h2 = Math.round((8 + r() * h * 0.4) / 3.4) * 3.4;
            towers.push({ x: cx + ox, z: cz + oz, w: w * 0.62, d: d * 0.62, h: h2, base: h, style: r() < 0.5 ? 1 : 0, lit: 0.3 + r() * 0.3, tint, far: 0 });
          }
        }
      }
    }
    // machines and masts on the roofs one looks down on
    towers.push(...roofUnits(towers, rng(99), (t) => t.h + (t.base || 0) < 90 && Math.hypot(t.x, t.z) < 260));
    // a far ring of tall silhouettes against the glowing horizon
    for (let i = 0; i < 260; i++) {
      const a = r() * Math.PI * 2, rad = 470 + r() * 280;
      const w = 16 + r() * 30, h = 50 + r() * r() * TY(260);
      towers.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad, w, d: w * (0.7 + r() * 0.6), h, yaw: r() * Math.PI, style: r() < 0.7 ? 0 : 1, lit: 0.3, tint: NEONS[Math.floor(r() * NEONS.length)], far: 1 });
    }

    this.cityMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uHor: { value: new THREE.Color() }, uFogC: { value: new THREE.Color() } }]),
      vertexShader: BUILD_VS, fragmentShader: BUILD_FS, fog: true,
    }));
    // the far ring makes its own haze and must not vanish in the fog
    this.farMat = this.cityMat.clone();
    this.farMat.fog = false;
    this.farMat.uniforms.uHor.value = this.cityMat.uniforms.uHor.value;
    this.farMat.uniforms.uFogC.value = this.cityMat.uniforms.uFogC.value;
    neon(this.cityMat); neon(this.farMat);
    this.timed.push(this.farMat);
    const beacons = [], boards = [];
    for (const far of [0, 1]) {
      // (from the middle outwards: those in front are drawn first and hide the rest)
      const list = towers.filter((t) => t.far === far).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
      const N = list.length;
      const geo = new THREE.BoxGeometry(1, 1, 1, 1, 8, 1);
      const aB = new Float32Array(N * 4);
      const mesh = new THREE.InstancedMesh(geo, far ? this.farMat : this.cityMat, N);
      list.forEach((t, i) => {
        const y0 = t.base || 0;
        this._p.set(t.x, y0 + t.h / 2, t.z);
        this._q.setFromAxisAngle(this._up, t.yaw || 0);
        this._s.set(t.w, t.h, t.d);
        this._m.compose(this._p, this._q, this._s);
        mesh.setMatrixAt(i, this._m);
        mesh.setColorAt(i, this._c.setHex(t.tint));
        aB.set([r(), t.style, t.lit, t.far], i * 4);
        const topY = y0 + t.h;
        if (!t.far && topY > 55 && r() < 0.7) beacons.push(t.x, topY + 1.2, t.z);
        // billboards on the faces that look towards the tower
        if (!t.far && !t.base && t.h > 18 && Math.hypot(t.x, t.z) < 230 && r() < 0.32) {
          const toC = Math.atan2(-t.x, -t.z);
          // the face (of four) that points most towards the tower
          const faces = [[0, t.d / 2], [Math.PI / 2, t.w / 2], [Math.PI, t.d / 2], [-Math.PI / 2, t.w / 2]];
          let best = faces[0], bd = 9;
          for (const f of faces) { const dd = Math.abs(Math.atan2(Math.sin(f[0] - toC), Math.cos(f[0] - toC))); if (dd < bd) { bd = dd; best = f; } }
          const span = best[0] === 0 || best[0] === Math.PI ? t.w : t.d;
          const bw = Math.min(span * 0.8, 8 + r() * 8), bh = bw * (0.45 + r() * 0.2);
          const by = Math.max(bh / 2 + 3, Math.min(t.h - bh / 2 - 2, 8 + r() * (t.h * 0.6)));
          boards.push({ x: t.x + Math.sin(best[0]) * (best[1] + 0.35), y: by, z: t.z + Math.cos(best[0]) * (best[1] + 0.35), yaw: best[0], w: bw, h: bh });
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      geo.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4));
      mesh.computeBoundingSphere();
      this.scene.add(mesh);
    }

    // billboards
    if (boards.length) {
      const bg = new THREE.PlaneGeometry(1, 1);
      const aBoard = new Float32Array(boards.length * 4);
      this.boardMat = this.timedMat(new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
        vertexShader: BOARD_VS, fragmentShader: BOARD_FS, fog: true,
      }));
      const bm = new THREE.InstancedMesh(bg, this.boardMat, boards.length);
      const c2 = new THREE.Color();
      boards.forEach((b, i) => {
        this._p.set(b.x, b.y, b.z);
        this._q.setFromAxisAngle(this._up, b.yaw);
        this._s.set(b.w, b.h, 1);
        this._m.compose(this._p, this._q, this._s);
        bm.setMatrixAt(i, this._m);
        const k = Math.floor(r() * NEONS.length);
        bm.setColorAt(i, this._c.setHex(NEONS[k]));
        c2.setHex(NEONS[(k + 1 + Math.floor(r() * (NEONS.length - 1))) % NEONS.length]);
        aBoard.set([r(), c2.r, c2.g, c2.b], i * 4);
      });
      bm.instanceMatrix.needsUpdate = true;
      bg.setAttribute('aBoard', new THREE.InstancedBufferAttribute(aBoard, 4));
      bm.computeBoundingSphere();
      this.scene.add(bm);
    }

    // red warning lights on the tall roofs, blinking slowly
    if (beacons.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(beacons, 3));
      const ph = new Float32Array(beacons.length / 3).map(() => r() * 6.28);
      g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
      this.beaconMat = this.timedMat(new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uFogD: { value: 0.005 } },
        vertexShader: BEACON_VS, fragmentShader: POINT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      const pts = new THREE.Points(g, this.beaconMat);
      pts.frustumCulled = false;
      this.scene.add(pts);
    }
  }

  // ---------------------------------------------------------------- flying traffic
  buildTraffic() {
    const r = rng(77);
    const CARS = 150, TRAIL = 6, n = CARS * TRAIL;
    const lane = new Float32Array(n * 4), trail = new Float32Array(n * 2), col = new Float32Array(n * 3);
    const pal = [[1, 0.9, 0.8], [1, 0.15, 0.12], [1, 0.15, 0.12], [0.5, 0.85, 1], [1, 0.4, 0.9]];
    for (let c = 0; c < CARS; c++) {
      // traffic flows in levels round the tower, more of it lower down
      const rad = 50 + r() * 190, h = 10 + Math.pow(r(), 1.6) * TY(190);
      const dir = r() < 0.5 ? -1 : 1, sp = (16 + r() * 16) / rad * dir, ph = r() * Math.PI * 2;
      const cc = pal[Math.floor(r() * pal.length)], wob = r() * 10;
      for (let k = 0; k < TRAIL; k++) {
        const i = c * TRAIL + k;
        lane.set([rad, h, sp, ph], i * 4);
        trail.set([k, wob], i * 2);
        col.set(cc.map((v) => v * 1.5), i * 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aLane', new THREE.BufferAttribute(lane, 4));
    g.setAttribute('aTrail', new THREE.BufferAttribute(trail, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.trafficMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uFogD: { value: 0.005 } },
      vertexShader: TRAFFIC_VS, fragmentShader: POINT_FS, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const pts = new THREE.Points(g, this.trafficMat);
    pts.frustumCulled = false;
    this.scene.add(pts);
  }

  // ---------------------------------------------------------------- searchlights
  buildBeams() {
    const geo = new THREE.CylinderGeometry(9, 0.5, 280, 24, 28, true);
    geo.translate(0, 140, 0);
    // uv.y: 0 at the lamp, 1 at the far end
    const uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setY(i, p.getY(i) / 280);
    this.beams = [];
    const cols = [0x29f6ff, 0xff2bd6, 0x8a5cff, 0x29f6ff];
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(cols[i]) }, uOpacity: { value: 0.13 } },
        vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(geo, mat);
      const a = i * Math.PI / 2 + 0.6;
      m.position.set(Math.cos(a) * 95, 0, Math.sin(a) * 95);
      m.frustumCulled = false;
      this.scene.add(m);
      this.beams.push({ m, a, ph: i * 1.7 });
    }
  }

  // ---------------------------------------------------------------- spire
  buildSpire() {
    const zc = ZONE_AIR.map((z) => z.neon);
    this.spireMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uTime: { value: 0 }, uZ0: { value: zc[0] }, uZ1: { value: zc[1] }, uZ2: { value: zc[2] }, uZ3: { value: zc[3] }, uZ4: { value: zc[4] },
      }]),
      vertexShader: SPIRE_VS, fragmentShader: SPIRE_FS, fog: true,
    }));
    neon(this.spireMat);
    const geo = new THREE.CylinderGeometry(3.2, 3.2, SPIRE_H, 64, Math.ceil(SPIRE_H / 3), false);
    geo.translate(0, SPIRE_H / 2, 0);
    const spire = new THREE.Mesh(geo, this.spireMat);
    spire.renderOrder = -4;
    this.scene.add(spire);
    // hoops of metal round it, over and under each ring of light
    const hoop = new THREE.InstancedMesh(new THREE.TorusGeometry(3.24, 0.13, 6, 40).rotateX(Math.PI / 2), this.spireMat, Math.max(1, (Math.ceil(SPIRE_H / 20) - 1) * 2));
    let hi = 0;
    for (let h = 20; h < SPIRE_H; h += 20) for (const k of [-0.42, 0.42]) if (hi < hoop.count) hoop.setMatrixAt(hi++, this._m.makeTranslation(0, h + k, 0));
    hoop.count = hi; hoop.frustumCulled = false;
    this.scene.add(hoop);
    // a glowing collar at the foot and a crown at the top
    const collar = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.12, 8, 64), new THREE.MeshBasicMaterial({ color: 0x29f6ff, fog: true }));
    collar.rotation.x = Math.PI / 2; collar.position.y = 0.15;
    this.scene.add(collar);
    // height labels every 20 m on four sides, printed on bands that wrap round
    // the spire (camera-facing sprites cut into the spire and into each other
    // as the camera moved, so their edges flickered)
    this.labels = [];
    for (let h = 20; h < SPIRE_H; h += 20) {
      const map = labelTexture(h + ' m', '#a879ff');
      const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: true });
      const lg = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const R = 3.36, len = 3.4 / R, th = k * Math.PI / 2 + h * 0.05;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.28, 20, 1, true, th - len / 2, len), mat);
        band.position.y = h + 0.9;
        lg.add(band);
      }
      this.scene.add(lg);
      this.labels.push({ mesh: lg, y0: h, y1: h + 2 });   // culled with the platforms (see cullChunks)
    }
    // antenna with a beacon
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.6, 18, 10), new THREE.MeshBasicMaterial({ color: 0x5a3cff, fog: true }));
    ant.position.set(0, SPIRE_H + 9, 0);
    this.scene.add(ant);
  }

  // ---------------------------------------------------------------- platforms
  buildPlatforms() {
    const cols = this.level.colliders.filter((c) => c.render);
    const groups = {
      boxS: cols.filter((c) => c.shape === 'box' && !c.dynamic),
      cylS: cols.filter((c) => c.shape === 'cyl' && !c.dynamic),
      boxD: cols.filter((c) => c.shape === 'box' && c.dynamic),
      cylD: cols.filter((c) => c.shape === 'cyl' && c.dynamic),
    };
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 48, 1);
    this.dynGroups = [];
    this.chunks = [];
    for (const [name, all] of Object.entries(groups)) {
      if (!all.length) continue;
      const cyl = name.startsWith('cyl');
      const dyn = name.endsWith('D');
      const mat = platformMaterial(cyl, dyn);
      this.materials.push(mat);
      this.timed.push(mat);
      // the tower is 1000 m tall: the platforms are drawn in height chunks, so
      // the ones far above or below the camera (and out of view) are skipped
      const byChunk = new Map();
      all.forEach((c, gi) => {
        const k = Math.floor(c.y / PLATFORM_CHUNK);
        if (!byChunk.has(k)) byChunk.set(k, []);
        byChunk.get(k).push([c, gi]);
      });
      for (const items of byChunk.values()) {
        const list = items.map(([c]) => c);
        const geo = (cyl ? cylGeo : boxGeo).clone();
        const mesh = new THREE.InstancedMesh(geo, mat, list.length);
        const state = new Float32Array(list.length * 4);
        const stateAttr = new THREE.InstancedBufferAttribute(state, 4);
        geo.setAttribute('aState', stateAttr);
        let y0 = Infinity, y1 = -Infinity;
        items.forEach(([c, gi], i) => {
          this.writeMatrix(mesh, i, c, 0, 0);
          mesh.setColorAt(i, evenNeon(this._c.setHex(c.color)));
          state.set([c.alpha, c.pattern, c.warn, (gi * 0.618) % 1], i * 4);
          const lo = c.kind === 'elevator' || c.kind === 'mover' ? Math.min(c.ay, c.by) : c.y;
          const hi = c.kind === 'elevator' || c.kind === 'mover' ? Math.max(c.ay, c.by) : c.y;
          y0 = Math.min(y0, lo - c.hy); y1 = Math.max(y1, hi + c.hy);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.renderOrder = -5;          // (nearest to the eye: before the city)
        if (dyn) {
          mesh.frustumCulled = false;   // they move: only the height test below
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          stateAttr.setUsage(THREE.DynamicDrawUsage);
          this.dynGroups.push({ mesh, list, state, stateAttr });
        } else {
          mesh.computeBoundingSphere();
        }
        this.chunks.push({ mesh, y0, y1 });
        this.scene.add(mesh);
      }
    }
  }

  // platforms further than the draw distance above or below the camera are
  // hidden (in the fog they would be tiny dots anyway)
  cullChunks(cam) {
    const D = PLATFORM_DRAW;
    for (const ch of this.chunks) ch.mesh.visible = cam.y > ch.y0 - D && cam.y < ch.y1 + D;
    for (const ch of this.labels) ch.mesh.visible = cam.y > ch.y0 - D && cam.y < ch.y1 + D;
  }

  writeMatrix(mesh, i, c, sx, sz) {
    this._p.set(c.x + sx, c.y, c.z + sz);
    this._q.setFromAxisAngle(this._up, c.yaw);
    if (c.shape === 'cyl') this._s.set(c.r * 2, c.hy * 2, c.r * 2);
    else this._s.set(c.hx * 2, c.hy * 2, c.hz * 2);
    this._m.compose(this._p, this._q, this._s);
    mesh.setMatrixAt(i, this._m);
  }

  // brighter, thicker edges (accessibility option)
  setContrast(on) {
    for (const m of this.materials) m.uniforms.uContrast.value = on ? 1 : 0;
  }

  // ---------------------------------------------------------------- checkpoints
  buildCheckpoints() {
    this.cpVisuals = [];
    // (a halo lying over the head, not a hoop to walk through: a light, but out of the way)
    const ringGeo = new THREE.TorusGeometry(1.0, 0.07, 8, 48).rotateX(Math.PI / 2);
    const beamGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 24, 1, true);
    beamGeo.translate(0, 0.5, 0);
    for (const cp of this.level.checkpoints) {
      if (cp.goal) continue;
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, fog: true });
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: true,
      });
      const g = new THREE.Group();
      g.position.set(cp.x, cp.y, cp.z);
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.y = 2.45;
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.scale.set(1.2, 9, 1.2);
      g.add(ring, beam);
      this.scene.add(g);
      this.cpVisuals.push({ g, ring, ringMat, beamMat, active: false, flash: 0 });
    }
    this.setCheckpointState(0);
  }

  setCheckpointState(activeIndex, flash = false) {
    this.cpVisuals.forEach((v, i) => {
      const on = i <= activeIndex;
      v.active = on;
      v.ringMat.color.setHex(on ? 0x39ffb0 : 0xbfc4ff);
      v.beamMat.color.setHex(on ? 0x39ffb0 : 0x8a8fff);
      if (flash && i === activeIndex) v.flash = 1;
    });
  }

  // ---------------------------------------------------------------- goal
  buildGoal() {
    const goal = this.level.goal;
    const top = goal.y + goal.hy;
    const g = new THREE.Group();
    g.position.set(goal.x, top, goal.z);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd34d, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 600, 24, 60, true), beamMat);
    beam.position.y = 300;
    g.add(beam);
    this.goalRings = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2 + i * 0.7, 0.08, 8, 48),
        new THREE.MeshBasicMaterial({ color: i === 1 ? 0xff2bd6 : 0xffd34d }));
      ring.position.y = 3.4 + i * 0.7;   // (over the head: they tip only a little)
      g.add(ring);
      this.goalRings.push(ring);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
    core.position.y = 3.6;
    g.add(core);
    this.goalCore = core;
    this.goalGroup = g;
    this.scene.add(g);
  }

  // ---------------------------------------------------------------- floating motes
  buildDust() {
    const N = 420;
    const pos = new Float32Array(N * 3);
    const r = rng(31);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = r() * 60; pos[i * 3 + 1] = r() * 60; pos[i * 3 + 2] = r() * 60;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uScale: { value: 1 }, uColor: { value: new THREE.Color(0.75, 0.6, 1.0) } },
      vertexShader: /* glsl */`
        uniform vec3 uCam; uniform float uTime; uniform float uScale;
        varying float vA;
        void main() {
          vec3 p = position + vec3(0.0, uTime * 0.35, 0.0);
          p = mod(p - uCam + 30.0, 60.0) - 30.0 + uCam;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float d = length(p - uCam);
          vA = (1.0 - smoothstep(10.0, 28.0, d)) * smoothstep(0.8, 3.0, d);
          gl_PointSize = uScale * 2.0 * (1.0 + 5.0 / max(-mv.z, 1.0));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor;
        varying float vA;
        void main() {
          float a = (1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5))) * vA * 0.45;
          gl_FragColor = vec4(uColor * a, a);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const pts = new THREE.Points(geo, this.dustMat);
    pts.frustumCulled = false;
    this.scene.add(pts);
  }

  // ---------------------------------------------------------------- air by altitude
  applyAir(y, force = false) {
    const A = this.air;
    let i = 0;
    while (i < ZONE_AIR.length - 1 && y > ZONE_AIR[i + 1].y - 6) i++;
    const a = ZONE_AIR[i], b = ZONE_AIR[Math.min(ZONE_AIR.length - 1, i + 1)];
    const k = b === a ? 0 : smooth(b.y - 6, b.y + 6, y);
    for (const key of ['fog', 'zen', 'mid', 'hor', 'neon']) A[key].copy(a[key]).lerp(b[key], k);
    this.fog.color.copy(A.fog);
    neonAir(A);
    this.fog.density = 0.0058 - smooth(0, TY(200), y) * 0.0018;
    const su = this.skyMat.uniforms;
    su.uZen.value.copy(A.zen); su.uMid.value.copy(A.mid); su.uHor.value.copy(A.hor); su.uFog.value.copy(A.fog);
    this.groundMat.uniforms.uHor.value.copy(A.hor);
    this.groundMat.uniforms.uNeon.value.copy(ZONE_AIR[0].neon).lerp(A.neon, 0.35);
    this.cityMat.uniforms.uHor.value.copy(A.hor);
    this.cityMat.uniforms.uFogC.value.copy(A.fog);
    this.dustMat.uniforms.uColor.value.copy(A.neon).lerp(new THREE.Color(0.75, 0.6, 1.0), 0.5);
    this.heroLight.color.copy(A.neon);
    if (force) this.hs = y;
  }

  update(dt, camera, pixelRatio, focus) {
    this.time += dt;
    const t = this.time;
    for (const m of this.timed) m.uniforms.uTime.value = t;
    this.dustMat.uniforms.uCam.value.copy(camera.position);
    for (const m of [this.dustMat, this.trafficMat, this.beaconMat, this.starMat]) if (m) m.uniforms.uScale.value = pixelRatio;
    for (const m of [this.trafficMat, this.beaconMat]) if (m) m.uniforms.uFogD.value = this.fog.density;
    this.sky.position.copy(camera.position);
    this.stars.position.copy(camera.position);

    // the air follows the height of the hero (or the camera in the menu)
    const fy = focus ? focus.y : camera.position.y;
    this.hs += (fy - this.hs) * Math.min(1, dt * 1.5);
    if (Math.abs(fy - this.hs) > 40) this.hs = fy;
    this.applyAir(this.hs);
    if (focus) this.heroLight.position.set(focus.x, focus.y + 2.6, focus.z);

    // searchlights sweep slowly
    for (const b of this.beams) {
      b.m.rotation.set(0.32 + Math.sin(t * 0.21 + b.ph) * 0.14, b.a + Math.sin(t * 0.13 + b.ph) * 0.9, 0.0, 'YXZ');
    }

    this.cullChunks(camera.position);
    for (const grp of this.dynGroups) {
      const { mesh, list, state, stateAttr } = grp;
      if (!mesh.visible) continue;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        let sx = 0, sz = 0;
        if (c.kind === 'crumble' && c.warn > 0) {
          sx = Math.sin(t * 70 + i) * 0.035 * c.warn; sz = Math.cos(t * 63 + i) * 0.035 * c.warn;
        }
        this.writeMatrix(mesh, i, c, sx, sz);
        state[i * 4] = c.alpha;
        state[i * 4 + 2] = c.warn;
      }
      mesh.instanceMatrix.needsUpdate = true;
      stateAttr.needsUpdate = true;
    }

    const cam = camera.position;
    for (const v of this.cpVisuals) {
      v.ring.rotation.y += dt * (v.active ? 1.6 : 0.6);
      if (v.flash > 0) {
        v.flash = Math.max(0, v.flash - dt * 1.5);
        v.ring.scale.setScalar(1 + v.flash * 1.2);
      }
      // fade the beam and ring out when the camera is close so they never block the view
      const dx = cam.x - v.g.position.x, dz = cam.z - v.g.position.z, dy = cam.y - v.g.position.y;
      const near = Math.hypot(dx, dz) < 9 && dy > -3 && dy < 10;
      const k = near ? Math.min(1, Math.max(0, (Math.hypot(dx, dz) - (this.heroStage ? 9 : 4)) / 5)) : 1;
      v.beamMat.opacity = (0.12 + v.flash * 0.5) * k;
      v.ringMat.opacity = 0.9 * Math.max(k, v.flash);
      v.g.visible = k > 0.01 || v.flash > 0;
    }
    this.goalRings.forEach((r, i) => {
      r.rotation.x = Math.sin(t * 0.7 + i) * 0.22 + Math.PI / 2;
      r.rotation.y = t * (0.5 + i * 0.3);
    });
    this.goalCore.rotation.y = t * 1.5;
    this.goalCore.position.y = 4.4 + Math.sin(t * 2) * 0.25;
  }
}
