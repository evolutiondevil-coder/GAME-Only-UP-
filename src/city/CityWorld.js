// The look of "The neon city": a megapolis at night. The route runs down a
// canyon of lit towers, high above glowing streets full of traffic; flying
// cars and drones carry you, boosters throw you, grav beams lift you, the
// club district flashes to the beat, and the Zenith tower waits at the end.
//
// Everything is instanced or merged: a few dozen draw calls for the whole city.
import * as THREE from 'three';
import {
  GLSL_AA, GLSL_HASH, platformMaterial, SKY_VS, SKY_FS, STAR_VS, POINT_FS, BUILD_VS, BUILD_FS, BOARD_VS, BOARD_FS,
  BEAM_VS, BEAM_FS, labelTexture, evenNeon, rng, NEONS, GLSL_WET,
} from '../world.js';
import { GLSL_ENV, GLSL_ROOM, neon, neonAir, neonSetup, planetDir, roofUnits } from '../neon.js';
import { radialDisc } from '../disc.js';
import { CITY_ZONES } from './cityLevel.js';
import { CPLAN, CS, smooth } from './course.js';
import { cityLayout, cityCenter } from './layout.js';

const TAU = Math.PI * 2;
const C = (r, g, b) => new THREE.Color(r, g, b);
// the air of each zone: fog, sky (zenith, middle, horizon) and the neon of the hero light
const CITY_AIR = [
  { fog: C(0.050, 0.030, 0.125), zen: C(0.006, 0.006, 0.036), mid: C(0.05, 0.03, 0.17), hor: C(0.34, 0.10, 0.50), neon: C(0.25, 0.95, 1.0) },
  { fog: C(0.10, 0.025, 0.13), zen: C(0.014, 0.004, 0.040), mid: C(0.14, 0.02, 0.18), hor: C(0.72, 0.08, 0.45), neon: C(1.0, 0.25, 0.85) },
  { fog: C(0.03, 0.06, 0.10), zen: C(0.004, 0.012, 0.040), mid: C(0.02, 0.07, 0.15), hor: C(0.10, 0.42, 0.52), neon: C(0.42, 0.9, 0.16) },
  { fog: C(0.11, 0.045, 0.06), zen: C(0.020, 0.008, 0.035), mid: C(0.17, 0.05, 0.14), hor: C(0.85, 0.30, 0.20), neon: C(1.0, 0.55, 0.1) },
  { fog: C(0.10, 0.02, 0.05), zen: C(0.012, 0.002, 0.020), mid: C(0.12, 0.01, 0.08), hor: C(0.78, 0.06, 0.22), neon: C(1.0, 0.23, 0.42) },
];

// ------------------------------------------------------------------ the ground and the streets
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
const GROUND_FS = /* glsl */`
uniform vec3 uHor;
#include <common>
#include <fog_pars_fragment>
uniform float uTime;
varying vec3 vW;
${GLSL_AA}
${GLSL_HASH}
${GLSL_ENV}
${GLSL_WET}
void main() {
  vec2 p = vW.xz;
  vec3 col = vec3(0.010, 0.007, 0.024);
  // the blocks of the city further out: streets every 34 m
  vec2 bd = abs(fract(p / 34.0 + 0.5) - 0.5) * 34.0;
  float street = max(1.0 - smoothstep(4.8, 5.2, bd.x), 1.0 - smoothstep(4.8, 5.2, bd.y));
  col += vec3(0.8, 0.25, 0.9) * max(aaLine(bd.x - 5.0, 0.1), aaLine(bd.y - 5.0, 0.1)) * 0.25;
  col += vec3(0.25, 0.8, 1.0) * max(aaLine(bd.x, 0.1), aaLine(bd.y, 0.1)) * street * 0.12;
  float inX = 1.0 - smoothstep(4.6, 5.0, bd.x), inY = 1.0 - smoothstep(4.6, 5.0, bd.y);
  col += cars(p.x, p.y, p.x / 34.0, inX * (1.0 - inY)) + cars(p.y, p.x, p.y / 34.0, inY * (1.0 - inX));
  col = wet(col, vW, 1.0);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
// the street under the route: lanes, kerbs and the traffic, a plaza at the tower
const STREET_VS = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec3 aSD;    // d, s, half width
varying vec3 vSD;
varying vec3 vW;
void main() {
  vSD = aSD;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const STREET_FS = /* glsl */`
uniform float uTime;
uniform vec3 uHor, uNeon;
uniform vec3 uTower;   // x, z, plaza radius
#include <common>
#include <fog_pars_fragment>
varying vec3 vSD;
varying vec3 vW;
${GLSL_AA}
${GLSL_HASH}
${GLSL_ENV}
${GLSL_WET}
void main() {
  float d = vSD.x, s = vSD.y, hw = vSD.z;
  float ad = abs(d);
  vec3 col = vec3(0.014, 0.011, 0.03);
  float walk = smoothstep(hw - 3.3, hw - 3.0, ad);
  col = mix(col, vec3(0.03, 0.026, 0.055), walk);
  col += vec3(0.04, 0.03, 0.07) * aaGrid(vec2(d, s) / 1.5, 0.04) * walk;
  float road = 1.0 - walk;
  // kerbs and the centre line
  col += uNeon * aaLine(ad - (hw - 3.0), 0.09) * 0.55;
  col += vec3(1.0, 0.72, 0.25) * aaLine(ad - 0.18, 0.05) * 0.55 * road;
  // dashed lane lines every 3.5 m
  float ln = ad / 3.5;
  float dash = step(0.45, fract(s / 6.0));
  col += vec3(0.85, 0.9, 1.0) * aaLineFw(rep(ln), 0.025, fwidth(ln)) * dash * road * 0.22 * step(0.6, ad);
  // the traffic: cars as soft streaks of light, white heading one way, red the other
  float li = floor(ad / 3.5);
  float lc = (li + 0.5) * 3.5;
  float across = 1.0 - smoothstep(0.55, 0.95, abs(ad - lc));
  float dir = d > 0.0 ? 1.0 : -1.0;
  float sp = 9.0 + 6.0 * hash12(vec2(li, dir));
  float k = (s + dir * uTime * sp) / 19.0 + hash12(vec2(li * 3.1, dir)) * 7.0;
  float cell = floor(k), f = fract(k);
  float car = step(0.35, hash12(vec2(cell, li + dir * 9.0)));
  float fb = dir > 0.0 ? f : 1.0 - f;                       // (the lamps in front, their light on the wet road behind)
  float body = smoothstep(0.0, 0.03, fb) * (exp(-fb * 5.5) * 0.75 + (1.0 - smoothstep(0.02, 0.06, fb)));
  vec3 tint = dir > 0.0 ? vec3(1.0, 0.9, 0.75) : vec3(1.0, 0.18, 0.15);
  col += tint * body * car * across * road * step(ad + 1.0, hw - 3.0) * 1.3;
  // the plaza round the tower: rings travelling outwards
  float r = length(vW.xz - uTower.xy);
  float plaza = 1.0 - smoothstep(uTower.z - 1.0, uTower.z, r);
  float rx = r / 4.0 - uTime * 0.25;
  col = mix(col, vec3(0.02, 0.012, 0.04), plaza * 0.7);
  col += uNeon * (aaLineFw(rep(rx), 0.03, fwidth(rx)) * 0.35 * plaza + aaLine(r - uTower.z, 0.2) * 0.9);
  col += uNeon * exp(-max(r - 10.0, 0.0) * 0.08) * 0.3 * plaza;
  col = wet(col, vW, 1.0 - 0.4 * walk);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ------------------------------------------------------------------ the Zenith tower
const TOWER_VS = /* glsl */`
varying vec3 vW, vN, vL, vRay;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz; vL = position;
  vN = normal;                             // the box's own frame: the tower is turned
  vRay = transpose(mat3(modelMatrix)) * (wp.xyz - cameraPosition);

  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const TOWER_FS = /* glsl */`
uniform float uTime, uA, uH, uFogD;
uniform vec3 uNeon, uFogC, uGold;
varying vec3 vW, vN, vL, vRay;
${GLSL_AA}
${GLSL_HASH}
${GLSL_ENV}
${GLSL_ROOM}
void main() {
  vec3 n = normalize(vN);
  vec3 col = vec3(0.02, 0.016, 0.04);
  if (abs(n.y) < 0.5) {
    bool alongX = abs(n.z) > 0.5;
    float u = alongX ? vL.x : vL.z;          // across the face, -uA..uA
    float y = vL.y + uH * 0.5;               // metres above the street
    // glass: mullions every 2.5 m, a floor every 4 m
    float mu = u / 2.5, fl = y / 4.0;
    col += uNeon * (aaLineFw(rep(mu), 0.03, fwidth(mu)) * 0.12 + aaLineFw(rep(fl), 0.03, fwidth(fl)) * 0.15);
    // a few lit offices behind the glass; far away they melt into their average
    vec2 cu = vec2(mu, fl), fw = fwidth(cu), fc = fract(cu);
    float face = alongX ? (n.z > 0.0 ? 1.0 : 2.0) : (n.x > 0.0 ? 3.0 : 4.0);
    float lit = step(0.7, hash12(floor(cu) + vec2(face * 41.0, 7.0)));
    vec2 wm = smoothstep(0.14 - fw, 0.14 + fw, fc) * (1.0 - smoothstep(0.86 - fw, 0.86 + fw, fc));
    float lod = smoothstep(0.15, 0.4, max(fw.x, fw.y));
    vec3 ray = normalize(vRay), rd = alongX ? vec3(ray.x, ray.y, -sign(n.z) * ray.z) : vec3(ray.z, ray.y, -sign(n.x) * ray.x);
    rd.z = max(rd.z, 0.001);
    vec3 lamp = mix(vec3(1.0, 0.70, 0.55), uNeon, 0.35), rm = lamp * 0.42;
    #ifdef LITE
    rm *= 0.62 + 0.7 * fc.y;
    #else
    float nk = 1.0 - smoothstep(0.035, 0.11, max(fw.x, fw.y));
    if (nk > 0.0) rm = mix(rm, room(fc * vec2(2.5, 4.0), vec2(2.5, 4.0), rd, floor(cu) + face * 41.0, lamp), nk);
    #endif
    float fr = 1.0 - clamp(rd.z, 0.0, 1.0); fr *= fr; fr *= fr;
    col = mix(col, vec3(0.008, 0.007, 0.018) + cityGlow(vec3(rd.x + face * 0.4, rd.y, -rd.z)) * (0.12 + 0.8 * fr), mix(wm.x * wm.y, 0.5, lod));
    col += mix(rm * wm.x * wm.y * lit, lamp * 0.07, lod) * 0.75;
    // bright corners and four channels with data pulses running up
    col += uNeon * aaLine(uA - abs(u), 0.18) * 1.2;
    float ch = (u + uA) / (uA * 0.5);
    float lane = floor(ch + 0.5);
    float pulse = pow(clamp(0.5 + 0.5 * sin(y * 0.22 - uTime * 2.4 + lane * 1.7), 0.0, 1.0), 12.0);
    col += uNeon * aaLineFw(rep(ch), 0.03, fwidth(ch)) * (0.12 + 1.4 * pulse) * (abs(u) < uA - 0.6 ? 1.0 : 0.0);
    // rings every 16 m, the gold crown at the top
    col += uNeon * aaLine(rep(y / 16.0) * 16.0, 0.16) * 0.7;
    col += uGold * smoothstep(uH - 5.0, uH - 0.5, y) * (0.25 + 0.15 * sin(uTime * 2.0 + y));
    col += uNeon * 0.1 * exp(-y * 0.05);
  } else if (n.y > 0.5) {
    // the roof one climbs to: plates of dark metal, wet, a golden dial round the goal
    float em = max(min(uA - abs(vL.x), uA - abs(vL.z)), 0.0), r = length(vL.xz), an = atan(vL.z, vL.x) / 6.2831853, da = length(fwidth(vL.xz)) / max(r, 0.1) / 6.2831853;
    vec4 st = texture2D(tCl, vL.xz * 0.05);
    float seam = aaGrid(vL.xz / 2.0, 0.025);
    col = mix(vec3(0.018, 0.015, 0.030), vec3(0.060, 0.052, 0.080), hash12(floor(vL.xz / 2.0) + 40.0) * 0.5 + st.b * 0.55) * (1.0 - 0.55 * seam);
    vec3 V = normalize(cameraPosition - vW);
    float f = 1.0 - clamp(V.y, 0.0, 1.0); f *= f; f *= f;
    col += cityGlow(vec3(-V.x + (st.g - 0.5) * 0.12, V.y, -V.z)) * (0.05 + 0.6 * f + 0.14 * smoothstep(0.5, 0.66, st.a * 0.55 + st.g * 0.5));
    float R = uA * 0.62, rays = aaLineFw(rep(an * 12.0), 0.05, da * 12.0) * smoothstep(R * 0.42, R * 0.46, r) * (1.0 - smoothstep(R * 0.86, R * 0.9, r));
    float ticks = aaLineFw(rep(an * 72.0), 0.12, da * 72.0) * aaLine(r - R * 1.07, 0.32);
    float run = 0.5 + 0.5 * sin(r * 1.4 - uTime * 2.0);
    col += uGold * (aaLine(r - R, 0.10) + aaLine(r - R * 0.4, 0.07) + (rays * 0.55 + ticks * 0.8) * (0.55 + 0.45 * run) + 0.10 * exp(-r * 0.22));
    col += uGold * (aaLine(em, 0.15) * 1.2 + aaLine(em - 0.6, 0.04) * 0.7 + 0.12 * exp(-em * 0.9)) + vec3(0.5) * aaLine(em, 0.05);
  }
  // its own, thinner haze: the tower is the landmark you see from the start
  float dist = length(vW - cameraPosition);
  float f = 1.0 - exp(-uFogD * uFogD * dist * dist);
  col = mix(col, uFogC, f * 0.85);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// ------------------------------------------------------------------ signs, beams, arcs
// vertical blade signs on the facades: a stack of glowing glyphs
const SIGN_FS = /* glsl */`
uniform float uTime;
#include <common>
#include <fog_pars_fragment>
varying vec2 vUv;
varying vec3 vA, vB2;
varying float vSeed;
${GLSL_AA}
${GLSL_HASH}
void main() {
  vec2 uv = vUv;
  float seed = floor(vSeed * 1024.0 + 0.5) / 1024.0;   // a varying: snap it, the hash would sparkle
  vec3 col = vA * 0.06 + 0.01;
  vec2 fd = min(uv, 1.0 - uv);
  col += vA * aaLine(min(fd.x * 4.0, fd.y), 0.02) * 1.1;
  // glyphs: one per cell down the sign
  float n = 5.0 + floor(seed * 3.0);
  float cy = uv.y * n, row = floor(cy);
  vec2 q = vec2(uv.x, fract(cy)) - 0.5;
  float g = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float h = hash12(vec2(row, seed * 50.0 + fi));
    vec2 o = vec2(h - 0.5, hash12(vec2(fi, row + seed * 9.0)) - 0.5) * 0.45;
    vec2 e = abs(q - o * vec2(0.6, 0.8));
    float bar = h > 0.5 ? max(e.x - 0.26, e.y - 0.035) : max(e.x - 0.035, e.y - 0.3);
    g = max(g, 1.0 - smoothstep(-fwidth(bar), fwidth(bar), bar));
  }
  float flick = 0.85 + 0.15 * step(0.04, fract(uTime * 0.37 + seed * 3.0));
  col += mix(vA, vB2, step(0.5, fract(row * 0.5))) * g * 1.25 * flick;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
// a grav beam: a column of rising light
const LIFT_VS = /* glsl */`
varying vec3 vN, vW;
varying float vV;
void main() {
  vV = uv.y;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const LIFT_FS = /* glsl */`
uniform vec3 uColor;
uniform float uTime, uH;
varying vec3 vN, vW;
varying float vV;
void main() {
  vec3 V = normalize(cameraPosition - vW);
  float f = abs(dot(normalize(vN), V));
  float edge = pow(1.0 - f, 1.5);
  float y = vV * uH;
  float rings = pow(0.5 + 0.5 * sin((y - uTime * 4.0) * 1.6), 6.0);
  float a = (0.10 + edge * 0.45 + rings * 0.35) * smoothstep(0.0, 0.04, vV) * (1.0 - smoothstep(0.86, 1.0, vV));
  gl_FragColor = vec4(uColor * a, a);
}`;
// the arc of a booster: dots with a pulse running along them
const ARC_VS = /* glsl */`
uniform float uTime, uScale;
attribute float aU;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
  float dist = max(-mv.z, 0.5);
  gl_Position = projectionMatrix * mv;
  float k = fract(uTime * 0.7) * 1.3 - 0.15;
  float pulse = exp(-pow((aU - k) * 9.0, 2.0));
  gl_PointSize = clamp(uScale * 70.0 / dist, 1.5 * uScale, 9.0 * uScale) * (0.8 + pulse * 0.6);
  vAlpha = (0.25 + pulse * 0.75) * (1.0 - smoothstep(30.0, 70.0, dist));
  vColor = vec3(1.0, 0.82, 0.3) * 1.4;
}`;
// flying traffic: soft points (positions written every frame)
const TRAFFIC_VS = /* glsl */`
uniform float uScale, uFogD;
attribute float aFade;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0);
  float dist = max(-mv.z, 0.5);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uScale * 260.0 / dist, 1.6 * uScale, 11.0 * uScale) * (1.0 - aFade * 0.12);
  vAlpha = (1.0 - aFade / 5.0) * max(exp(-uFogD * uFogD * dist * dist), 0.08);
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
// small lights that move with the cars and drones
const LAMP_VS = /* glsl */`
uniform float uScale, uTime;
attribute vec3 aCol;
attribute float aBlink;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mv = viewMatrix * vec4(position, 1.0);
  float dist = max(-mv.z, 0.5);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uScale * 90.0 / dist, 2.0 * uScale, 14.0 * uScale);
  float b = aBlink > 0.0 ? step(0.6, fract(uTime * 1.1 + aBlink)) : 1.0;
  vAlpha = b * (1.0 - smoothstep(60.0, 140.0, dist));
  vColor = aCol;
}`;

const smoothK = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class CityWorld {
  constructor(scene, level, renderer, opts = {}) {
    neonSetup(renderer, opts.quality);
    this.scene = scene;
    this.level = level;
    this.course = level.course;
    this.quality = opts.quality || 'high';
    this.time = 0;
    this.beatT = 0;          // the dynamics clock (the beat tiles go by it)
    this.materials = [];
    this.timed = [];
    this.beatMats = [];
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._s2 = new THREE.Vector3(0.75, 1, 1);
    this._up = new THREE.Vector3(0, 1, 0);
    this._c = new THREE.Color();
    this.air = { fog: new THREE.Color(), zen: new THREE.Color(), mid: new THREE.Color(), hor: new THREE.Color(), neon: new THREE.Color() };
    this.hs = 0; this.phint = -1;
    this.rnd = rng(9173);

    scene.fog = new THREE.FogExp2(0x1d0736, 0.0055);
    this.fog = scene.fog;
    const T = level.features.tower;
    this.towerF = T;
    this.buildSky();
    this.buildGround();
    this.buildStreet();
    this.buildCity();
    this.buildTower();
    this.buildPlatforms();
    this.buildExtras();
    this.buildTraffic();
    this.buildBeams();
    this.buildCheckpoints();
    this.buildGoal();
    this.buildDust();
    this.heroLight = new THREE.PointLight(0xffffff, 14, 0, 2);
    scene.add(this.heroLight);
    this.applyAir(0, true);
  }

  timedMat(m) { this.timed.push(m); return m; }
  routeTop(s) { return this.course.Vd(s) + 4.5; }

  // ---------------------------------------------------------------- sky
  buildSky() {
    const T = this.towerF, c0 = this.course.frame(0);
    // the striped sun sits low behind the Zenith tower, seen from the start
    const dx = T.x - c0.x, dz = T.z - c0.z, l = Math.hypot(dx, dz) || 1;
    const sun = new THREE.Vector3(dx / l, 0.09, dz / l), planet = planetDir(sun);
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
    const N = 1200, pos = new Float32Array(N * 3), ph = new Float32Array(N);
    const r = rng(7);
    for (let i = 0; i < N; i++) {
      const y = 0.05 + r() * 0.95, a = r() * TAU, k = Math.sqrt(1 - y * y);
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

  // ---------------------------------------------------------------- the ground far below
  buildGround() {
    this.groundMat = this.timedMat(neon(new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uHor: { value: new THREE.Color() } }]),
      vertexShader: GROUND_VS, fragmentShader: GROUND_FS, fog: true,
    })));
    // centred on the route
    const C = this.course;
    const a = C.frame(0), b = C.frame(CPLAN.TOWER_S);
    const floor = new THREE.Mesh(radialDisc(1600, 56, 96), this.groundMat);
    floor.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
    floor.renderOrder = 41;      // (after the houses that stand on it)
    this.center = { x: floor.position.x, z: floor.position.z };
    this.scene.add(floor);
  }

  buildStreet() {
    const C = this.course, T = this.towerF;
    const s0 = -70, s1 = C.sMax + 40, ds = 2;
    const n = Math.ceil((s1 - s0) / ds) + 1;
    const pos = new Float32Array(n * 2 * 3), sd = new Float32Array(n * 2 * 3), idx = [];
    for (let i = 0; i < n; i++) {
      const s = s0 + i * ds;
      const W = C.lerp(C.cw, s) + 2.5;
      for (let k = 0; k < 2; k++) {
        const d = k ? -W : W;
        const p = C.toWorld(s, d);
        pos.set([p.x, 0.04, p.z], (i * 2 + k) * 3);
        sd.set([d, s, W], (i * 2 + k) * 3);
      }
      if (i) { const a = (i - 1) * 2, b = i * 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSD', new THREE.BufferAttribute(sd, 3));
    g.setIndex(idx);
    // the inside of a turn folds over itself: draw both sides
    this.streetMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uTime: { value: 0 }, uHor: { value: new THREE.Color() }, uNeon: { value: new THREE.Color() },
        uTower: { value: new THREE.Vector3(T.x, T.z, CPLAN.PLAZA_R + 4) },
      }]),
      vertexShader: STREET_VS, fragmentShader: STREET_FS, fog: true, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    neon(this.streetMat);
    const m = new THREE.Mesh(g, this.streetMat);
    m.renderOrder = 40;
    m.frustumCulled = false;
    this.scene.add(m);
  }

  // ---------------------------------------------------------------- the city
  // Towers line the route on both sides (a canyon), a second row stands
  // behind them, blocks fill the rest and a ring of silhouettes the horizon.
  buildCity() {
    const { towers, boards, blades, beacons } = cityLayout(this.level, this.rnd);
    const r = this.rnd;
    // machines and masts on the roofs one looks down on from the way
    const C0 = this.course;
    towers.push(...roofUnits(towers, rng(99), (t) => t.h + (t.base || 0) < 130 && Math.abs(C0.project(t.x, t.z).d) < 75, (t) => [t.d, t.w]));

    this.cityMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uBeat: { value: 0 }, uHor: { value: new THREE.Color() }, uFogC: { value: new THREE.Color() } }]),
      vertexShader: BUILD_VS, fragmentShader: BUILD_FS, fog: true,
    }));
    this.beatMats.push(this.cityMat);
    this.farMat = this.cityMat.clone();
    this.farMat.fog = false;
    this.farMat.uniforms.uHor.value = this.cityMat.uniforms.uHor.value;
    this.farMat.uniforms.uFogC.value = this.cityMat.uniforms.uFogC.value;
    neon(this.cityMat); neon(this.farMat);
    this.timed.push(this.farMat);
    // the near buildings in squares of 240 m, each its own batch: only those
    // in view are drawn (round the long route there are some 13 000 of them)
    const batches = [towers.filter((t) => t.far === 1)];
    const cells = new Map();
    for (const t of towers) {
      if (t.far) continue;
      const k = Math.floor(t.x / 240) + ',' + Math.floor(t.z / 240);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(t);
    }
    batches.push(...cells.values());
    // (the first row along the way first: it hides most of what stands behind it)
    const off = new Map(), offOf = (t) => { if (!off.has(t)) off.set(t, Math.abs(C0.project(t.x, t.z).d)); return off.get(t); };
    for (const list of cells.values()) list.sort((a, b) => offOf(a) - offOf(b));
    this.batches = [];
    for (const list of batches) {
      const far = list[0] && list[0].far ? 1 : 0;
      const N = list.length;
      if (!N) continue;
      const geo = new THREE.BoxGeometry(1, 1, 1, 1, 8, 1);
      const aB = new Float32Array(N * 4);
      const mesh = new THREE.InstancedMesh(geo, far ? this.farMat : this.cityMat, N);
      list.forEach((t, i) => {
        const y0 = t.base || 0;
        this._p.set(t.x, y0 + t.h / 2, t.z);
        this._q.setFromAxisAngle(this._up, t.yaw || 0);
        // local x across the route (depth), local z along it (width)
        this._s.set(t.d, t.h, t.w);
        this._m.compose(this._p, this._q, this._s);
        mesh.setMatrixAt(i, this._m);
        mesh.setColorAt(i, this._c.setHex(t.tint));
        aB.set([r(), t.style, t.lit, t.far ? 1 : t.walk ? 2 : 0], i * 4);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      geo.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4));
      mesh.computeBoundingSphere();
      mesh.frustumCulled = !far;
      if (!far) this.batches.push(mesh); else mesh.renderOrder = 30;
      this.scene.add(mesh);
    }

    // billboards on the facades
    const planes = (list, fs, double) => {
      if (!list.length) return null;
      const bg = new THREE.PlaneGeometry(1, 1);
      const aBoard = new Float32Array(list.length * 4);
      const mat = this.timedMat(new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
        vertexShader: BOARD_VS, fragmentShader: fs, fog: true, side: double ? THREE.DoubleSide : THREE.FrontSide,
      }));
      const bm = new THREE.InstancedMesh(bg, mat, list.length);
      const c2 = new THREE.Color();
      list.forEach((b, i) => {
        this._p.set(b.x, b.y, b.z);
        this._q.setFromAxisAngle(this._up, b.yaw);
        this._s.set(b.w, b.h, 1);
        this._m.compose(this._p, this._q, this._s);
        bm.setMatrixAt(i, this._m);
        const k = b.tint !== undefined ? NEONS.indexOf(b.tint) : Math.floor(r() * NEONS.length);
        bm.setColorAt(i, this._c.setHex(NEONS[Math.max(0, k)]));
        c2.setHex(NEONS[(Math.max(0, k) + 1 + Math.floor(r() * (NEONS.length - 1))) % NEONS.length]);
        aBoard.set([r(), c2.r, c2.g, c2.b], i * 4);
      });
      bm.instanceMatrix.needsUpdate = true;
      bg.setAttribute('aBoard', new THREE.InstancedBufferAttribute(aBoard, 4));
      bm.computeBoundingSphere();
      bm.frustumCulled = false;
      this.scene.add(bm);
      return bm;
    };
    this.boardsMesh = planes(boards, BOARD_FS, false);
    this.bladesMesh = planes(blades, SIGN_FS, true);
    this.planes = planes;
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

  // ---------------------------------------------------------------- the Zenith tower
  buildTower() {
    const T = this.towerF;
    this.towerMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uA: { value: T.a }, uH: { value: T.top }, uFogD: { value: 0.003 },
        uNeon: { value: new THREE.Color(0xff3b6b) }, uFogC: { value: new THREE.Color() }, uGold: { value: new THREE.Color(1.0, 0.75, 0.25) },
      },
      vertexShader: TOWER_VS, fragmentShader: TOWER_FS,
    }));
    neon(this.towerMat);
    const geo = new THREE.BoxGeometry(T.a * 2, T.top, T.a * 2, 1, 32, 1);
    const m = new THREE.Mesh(geo, this.towerMat);
    m.position.set(T.x, T.top / 2, T.z);
    m.rotation.y = T.yaw;
    this.scene.add(m);
    // the name in lights near the top, on all four faces
    const map = labelTexture('ZENITH', '#ff3b6b');
    const lm = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let k = 0; k < 4; k++) {
      const a = T.yaw + k * Math.PI / 2;
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(15, 5.6), lm);
      pl.position.set(T.x + Math.sin(a) * (T.a + 0.12), T.top - 9, T.z + Math.cos(a) * (T.a + 0.12));
      pl.rotation.y = a;
      this.scene.add(pl);
    }
    // an antenna with a beacon
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.7, 26, 10), new THREE.MeshBasicMaterial({ color: 0x5a1c3c }));
    const k = T.a - 3, cs = Math.cos(T.yaw), sn = Math.sin(T.yaw);
    ant.position.set(T.x + cs * k + sn * k, T.top + 13, T.z - sn * k + cs * k);
    this.scene.add(ant);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([ant.position.x, T.top + 26.5, ant.position.z], 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array([0]), 1));
    if (!this.beaconMat) {
      this.beaconMat = this.timedMat(new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uFogD: { value: 0.005 } },
        vertexShader: BEACON_VS, fragmentShader: POINT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
    }
    const pts = new THREE.Points(g, this.beaconMat);
    pts.frustumCulled = false;
    this.scene.add(pts);
  }

  // ---------------------------------------------------------------- platforms
  buildPlatforms() {
    const cols = this.level.colliders.filter((c) => c.render && c.kind !== 'ground' && !(c.tall && c.shape === 'box'));
    const groups = {
      boxS: cols.filter((c) => c.shape === 'box' && !c.dynamic),
      cylS: cols.filter((c) => c.shape === 'cyl' && !c.dynamic),
      boxD: cols.filter((c) => c.shape === 'box' && c.dynamic),
      cylD: cols.filter((c) => c.shape === 'cyl' && c.dynamic),
    };
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 48, 1);
    this.dynGroups = [];
    for (const [name, list] of Object.entries(groups)) {
      if (!list.length) continue;
      const cyl = name.startsWith('cyl');
      const dyn = name.endsWith('D');
      const geo = (cyl ? cylGeo : boxGeo).clone();
      const mat = platformMaterial(cyl, dyn);
      this.materials.push(mat);
      this.timed.push(mat);
      this.beatMats.push(mat);
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      const state = new Float32Array(list.length * 4);
      const stateAttr = new THREE.InstancedBufferAttribute(state, 4);
      geo.setAttribute('aState', stateAttr);
      list.forEach((c, i) => {
        this.writeMatrix(mesh, i, c);
        mesh.setColorAt(i, evenNeon(this._c.setHex(c.color)));
        state.set([c.alpha, c.pattern, c.warn, (i * 0.618) % 1], i * 4);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      if (dyn) {
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        stateAttr.setUsage(THREE.DynamicDrawUsage);
        this.dynGroups.push({ mesh, list, state, stateAttr });
      }
      mesh.renderOrder = -5;          // (nearest to the eye: before the city)
      this.scene.add(mesh);
    }
  }

  writeMatrix(mesh, i, c) {
    this._p.set(c.x, c.y, c.z);
    this._q.setFromAxisAngle(this._up, c.yaw);
    if (c.shape === 'cyl') this._s.set(c.r * 2, c.hy * 2, c.r * 2);
    else this._s.set(c.hx * 2, c.hy * 2, c.hz * 2);
    this._m.compose(this._p, this._q, this._s);
    mesh.setMatrixAt(i, this._m);
  }

  setContrast(on) {
    for (const m of this.materials) m.uniforms.uContrast.value = on ? 1 : 0;
  }

  // ---------------------------------------------------------------- what goes with the platforms
  buildExtras() {
    const L = this.level, cols = L.colliders, r = this.rnd;
    // pylons under the skyway decks and the beam emitters
    const pyl = cols.filter((c) => c.pylon && c.kind !== 'ground');
    if (pyl.length) {
      const geo = new THREE.BoxGeometry(1, 1, 1, 1, 6, 1);
      const aB = new Float32Array(pyl.length * 4);
      const mesh = new THREE.InstancedMesh(geo, this.cityMat, pyl.length);
      pyl.forEach((c, i) => {
        const bot = c.y - c.hy;
        this._p.set(c.x, bot / 2, c.z);
        this._q.setFromAxisAngle(this._up, c.yaw);
        this._s.set(0.7, bot, 0.7);
        this._m.compose(this._p, this._q, this._s);
        mesh.setMatrixAt(i, this._m);
        mesh.setColorAt(i, this._c.setHex(CITY_ZONES[c.zone].color));
        aB.set([r(), 1, 0.3, 0], i * 4);
      });
      geo.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4));
      mesh.instanceColor.needsUpdate = true;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
    // hanging panels under the billboards and signs you run on
    const panels = [];
    for (const c of cols) {
      if (c.type !== 'board' && c.type !== 'sign') continue;
      const h = c.type === 'board' ? 3.2 : 1.5;
      panels.push({ x: c.x, y: c.y - c.hy - h / 2 - 0.02, z: c.z, yaw: c.yaw + Math.PI / 2, w: c.hz * 2, h, tint: NEONS[Math.floor(r() * NEONS.length)] });
    }
    this.planes(panels, BOARD_FS, true);

    // the grav beams
    this.liftBeams = [];
    for (const f of L.fields) {
      const H = f.fy1 + 0.6 - f.fy0;
      const geo = new THREE.CylinderGeometry(f.fr, f.fr, H, 32, 1, true);
      geo.translate(0, H / 2, 0);
      const mat = this.timedMat(new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(0x39ffb0) }, uTime: { value: 0 }, uH: { value: H } },
        vertexShader: LIFT_VS, fragmentShader: LIFT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }));
      const m = new THREE.Mesh(geo, mat);
      m.position.set(f.x, f.fy0, f.z);
      this.scene.add(m);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(f.fr, 0.05, 6, 40), new THREE.MeshBasicMaterial({ color: 0x39ffb0, fog: true }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(f.x, f.fy1 - 0.85, f.z);
      this.scene.add(ring);
      this.liftBeams.push({ m, ring, f });
    }

    // the arcs of the boosters
    const arcP = [], arcU = [];
    for (const c of cols) {
      if (c.kind !== 'boost') continue;
      const T = c.flight, g = 26, top = c.y + c.hy;
      const vy = (c.tgy - top) / T + 0.5 * g * T;
      for (let k = 2; k <= 22; k++) {
        const u = k / 24, t = T * u;
        arcP.push(c.x + (c.tgx - c.x) * u, top + 0.3 + vy * t - 0.5 * g * t * t, c.z + (c.tgz - c.z) * u);
        arcU.push(u);
      }
    }
    if (arcP.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(arcP, 3));
      g.setAttribute('aU', new THREE.Float32BufferAttribute(arcU, 1));
      this.arcMat = this.timedMat(new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uScale: { value: 1 } },
        vertexShader: ARC_VS, fragmentShader: POINT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      const pts = new THREE.Points(g, this.arcMat);
      pts.frustumCulled = false;
      this.scene.add(pts);
    }

    // the cables of the gondolas on the tower
    const cab = [];
    for (const c of cols) {
      if (c.kind !== 'elevator') continue;
      const ox = Math.sin(c.yaw) * c.hz * 0.8, oz = Math.cos(c.yaw) * c.hz * 0.8;
      const lx = Math.cos(c.yaw) * c.hx * 0.85, lz = -Math.sin(c.yaw) * c.hx * 0.85;
      for (const k of [-1, 1]) {
        const x = c.x + ox + lx * k, z = c.z + oz + lz * k;
        cab.push(x, c.ay - 0.6, z, x, c.by + c.hy + 3.5, z);
      }
    }
    if (cab.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(cab, 3));
      this.scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x8a5c9f, fog: true, transparent: true, opacity: 0.7 })));
    }

    // lights on the flying cars and drones, rotors under the drones
    this.movers = cols.filter((c) => c.kind === 'mover' || c.kind === 'orbit');
    const nL = this.movers.length * 4;
    const lp = new Float32Array(nL * 3), lc = new Float32Array(nL * 3), lb = new Float32Array(nL);
    this.movers.forEach((c, i) => {
      for (let k = 0; k < 4; k++) {
        const j = i * 4 + k;
        if (c.kind === 'mover') {
          const front = k < 2;
          lc.set(front ? [1.6, 1.5, 1.3] : [1.6, 0.15, 0.12], j * 3);
        } else {
          lc.set(k % 2 ? [0.2, 1.6, 0.4] : [1.6, 0.2, 0.15], j * 3);
          lb[j] = k === 0 ? 0.3 + i * 0.37 : 0;
        }
      }
    });
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lp, 3).setUsage(THREE.DynamicDrawUsage));
    lg.setAttribute('aCol', new THREE.BufferAttribute(lc, 3));
    lg.setAttribute('aBlink', new THREE.BufferAttribute(lb, 1));
    this.lampMat = this.timedMat(new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 1 }, uTime: { value: 0 } },
      vertexShader: LAMP_VS, fragmentShader: POINT_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.lamps = new THREE.Points(lg, this.lampMat);
    this.lamps.frustumCulled = false;
    this.scene.add(this.lamps);
    // underglow: a soft disc under every car and drone
    const ug = new THREE.PlaneGeometry(1, 1);
    ug.rotateX(-Math.PI / 2);
    const ugMat = new THREE.ShaderMaterial({
      uniforms: {},
      vertexShader: /* glsl */`
        varying vec2 vUv; varying vec3 vC;
        void main() { vUv = uv; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        varying vec2 vUv; varying vec3 vC;
        void main() { vec2 q = (vUv - 0.5) * 2.0; float a = exp(-dot(q, q) * 3.0) * 0.55; gl_FragColor = vec4(vC * a, a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.glow = new THREE.InstancedMesh(ug, ugMat, Math.max(1, this.movers.length));
    this.movers.forEach((c, i) => this.glow.setColorAt(i, evenNeon(this._c.setHex(c.color))));
    if (this.glow.instanceColor) this.glow.instanceColor.needsUpdate = true;
    this.glow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.glow.frustumCulled = false;
    this.scene.add(this.glow);
    const drones = this.movers.filter((c) => c.kind === 'orbit');
    this.drones = drones;
    if (drones.length) {
      const bg = new THREE.BoxGeometry(1, 0.04, 0.09);
      this.rotors = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0x9fa6c8, fog: true }), drones.length * 4);
      this.rotors.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.rotors.frustumCulled = false;
      this.scene.add(this.rotors);
    }
  }

  // ---------------------------------------------------------------- flying traffic over and under the route
  buildTraffic() {
    const C = this.course, r = rng(77);
    const CARS = this.quality === 'low' ? 80 : 150, TRAIL = 5;
    this.cars = [];
    const pal = [[1, 0.9, 0.8], [1, 0.15, 0.12], [1, 0.15, 0.12], [0.5, 0.85, 1], [1, 0.4, 0.9]];
    for (let i = 0; i < CARS; i++) {
      const s = C.S0 + 20 + r() * (C.sMax - C.S0 - 20);
      const up = r() < 0.55;
      this.cars.push({
        s, dk: (r() * 2 - 1) * 0.85, dh: up ? 10 + r() * 45 : -(6 + r() * 16),
        v: (r() < 0.5 ? -1 : 1) * (14 + r() * 14), col: pal[Math.floor(r() * pal.length)], wob: r() * 10,
      });
    }
    const n = CARS * TRAIL;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), fade = new Float32Array(n);
    this.cars.forEach((c, i) => {
      for (let k = 0; k < TRAIL; k++) { col.set(c.col.map((v) => v * 1.5), (i * TRAIL + k) * 3); fade[i * TRAIL + k] = k; }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aFade', new THREE.BufferAttribute(fade, 1));
    this.trafficMat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 1 }, uFogD: { value: 0.005 } },
      vertexShader: TRAFFIC_VS, fragmentShader: POINT_FS, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.traffic = new THREE.Points(g, this.trafficMat);
    this.traffic.frustumCulled = false;
    this.scene.add(this.traffic);
    this.TRAIL = TRAIL;
  }

  updateTraffic(dt, t) {
    const C = this.course, pos = this.traffic.geometry.attributes.position, a = pos.array, TR = this.TRAIL;
    const lo = C.S0 + 10, hi = C.sMax + 20, span = hi - lo;
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      c.s += c.v * dt;
      if (c.s > hi) c.s -= span; else if (c.s < lo) c.s += span;
      const hw = C.halfW(c.s), f = C.frame(c.s);
      const d = c.dk * (hw - 1);
      const y = Math.max(4, this.routeTop(Math.max(0, Math.min(C.sMax, c.s))) + c.dh + Math.sin(t * 0.3 + c.wob) * 1.2);
      const x = f.x - f.tz * d, z = f.z + f.tx * d;
      const sg = Math.sign(c.v);
      for (let k = 0; k < TR; k++) {
        const j = (i * TR + k) * 3, back = k * 1.1 * sg;
        a[j] = x - f.tx * back; a[j + 1] = y; a[j + 2] = z - f.tz * back;
      }
    }
    pos.needsUpdate = true;
  }

  // ---------------------------------------------------------------- searchlights from the streets
  buildBeams() {
    const geo = new THREE.CylinderGeometry(7, 0.5, 240, 24, 24, true);
    geo.translate(0, 120, 0);
    const uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setY(i, p.getY(i) / 240);
    this.beams = [];
    const cl = [0x29f6ff, 0xff2bd6, 0x39ffb0, 0xff8c1a, 0xff2bd6, 0xff3b6b];
    [110, 300, 470, 650, 720, 790].map(CS).forEach((s, i) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(cl[i]) }, uOpacity: { value: 0.12 } },
        vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(geo, mat);
      const p0 = this.course.toWorld(s, (i % 2 ? 1 : -1) * this.course.halfW(s) * 0.7);
      m.position.set(p0.x, 0, p0.z);
      m.frustumCulled = false;
      this.scene.add(m);
      this.beams.push({ m, a: i * 1.3, ph: i * 1.7 });
    });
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

  // ---------------------------------------------------------------- the goal on the roof of the tower
  buildGoal() {
    const T = this.towerF;
    const g = new THREE.Group();
    g.position.set(T.x, T.top, T.z);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffd34d, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 600, 24, 60, true), beamMat);
    beam.position.y = 300;
    g.add(beam);
    this.goalRings = [];
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4 + i * 0.8, 0.09, 8, 48),
        new THREE.MeshBasicMaterial({ color: i === 1 ? 0xff3b6b : 0xffd34d }));
      ring.position.y = 3.4 + i * 0.7;   // (over the head: they tip only a little)
      g.add(ring);
      this.goalRings.push(ring);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.0, 0), new THREE.MeshBasicMaterial({ color: 0xfff2b0 }));
    core.position.y = 3.8;
    g.add(core);
    this.goalCore = core;
    this.goalGroup = g;
    this.scene.add(g);
  }

  // ---------------------------------------------------------------- floating motes
  buildDust() {
    const N = 360;
    const pos = new Float32Array(N * 3);
    const r = rng(31);
    for (let i = 0; i < N; i++) { pos[i * 3] = r() * 60; pos[i * 3 + 1] = r() * 60; pos[i * 3 + 2] = r() * 60; }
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

  // ---------------------------------------------------------------- the air along the route
  applyAir(s, force = false) {
    const A = this.air;
    let i = 0;
    while (i < CITY_ZONES.length - 1 && s > CITY_ZONES[i + 1].s0 - 14) i++;
    const a = CITY_AIR[i], b = CITY_AIR[Math.min(CITY_AIR.length - 1, i + 1)];
    const k = b === a ? 0 : smoothK(CITY_ZONES[i + 1].s0 - 14, CITY_ZONES[i + 1].s0 + 14, s);
    for (const key of ['fog', 'zen', 'mid', 'hor', 'neon']) A[key].copy(a[key]).lerp(b[key], k);
    this.fog.color.copy(A.fog);
    neonAir(A);
    this.fog.density = 0.0052;
    const su = this.skyMat.uniforms;
    su.uZen.value.copy(A.zen); su.uMid.value.copy(A.mid); su.uHor.value.copy(A.hor); su.uFog.value.copy(A.fog);
    this.groundMat.uniforms.uHor.value.copy(A.hor);
    this.streetMat.uniforms.uHor.value.copy(A.hor);
    this.streetMat.uniforms.uNeon.value.copy(A.neon);
    this.cityMat.uniforms.uHor.value.copy(A.hor);
    this.cityMat.uniforms.uFogC.value.copy(A.fog);
    this.towerMat.uniforms.uFogC.value.copy(A.fog);
    this.dustMat.uniforms.uColor.value.copy(A.neon).lerp(new THREE.Color(0.75, 0.6, 1.0), 0.5);
    this.heroLight.color.copy(A.neon);
    if (force) this.hs = s;
  }

  update(dt, camera, pixelRatio, focus) {
    this.time += dt;
    const t = this.time;
    for (const m of this.timed) m.uniforms.uTime.value = t;
    const beats = this.beatT / (60 / this.level.features.bpm);
    for (const m of this.beatMats) m.uniforms.uBeat.value = beats;
    this.dustMat.uniforms.uCam.value.copy(camera.position);
    for (const m of [this.dustMat, this.trafficMat, this.beaconMat, this.starMat, this.arcMat, this.lampMat]) if (m) m.uniforms.uScale.value = pixelRatio;
    for (const m of [this.trafficMat, this.beaconMat]) if (m) m.uniforms.uFogD.value = this.fog.density;
    this.sky.position.copy(camera.position);
    this.stars.position.copy(camera.position);

    // the air follows the place along the route (of the hero, or the camera in the menu)
    const p = focus || camera.position;
    const pr = this.course.project(p.x, p.z, this.phint);
    this.phint = pr.i;
    const sNow = p.y > 60 && Math.hypot(p.x - this.towerF.x, p.z - this.towerF.z) < 40 ? CPLAN.TOWER_S : pr.s;
    this.hs += (sNow - this.hs) * Math.min(1, dt * 1.5);
    if (Math.abs(sNow - this.hs) > 60) this.hs = sNow;
    this.applyAir(this.hs);
    if (focus) this.heroLight.position.set(focus.x, focus.y + 2.6, focus.z);

    // the blocks of houses from the nearest to the furthest (looked at now and then)
    if ((this.orderT = (this.orderT || 0) - dt) <= 0) {
      this.orderT = 0.4;
      const c = camera.position;
      for (const m of this.batches) { const q = m.boundingSphere.center; m.renderOrder = Math.min(29, Math.hypot(q.x - c.x, q.z - c.z) / 60); }
    }
    for (const b of this.beams) b.m.rotation.set(0.3 + Math.sin(t * 0.21 + b.ph) * 0.16, b.a + Math.sin(t * 0.13 + b.ph) * 0.9, 0, 'YXZ');
    this.updateTraffic(dt, t);

    for (const grp of this.dynGroups) {
      const { mesh, list, state, stateAttr } = grp;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        this.writeMatrix(mesh, i, c);
        state[i * 4] = c.alpha;
        state[i * 4 + 2] = c.warn;
      }
      mesh.instanceMatrix.needsUpdate = true;
      stateAttr.needsUpdate = true;
    }
    // lights, glow and rotors that go with the cars and drones
    const lp = this.lamps.geometry.attributes.position, la = lp.array;
    let di = 0;
    this.movers.forEach((c, i) => {
      const top = c.y + c.hy, bot = c.y - c.hy;
      if (c.kind === 'mover') {
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), sx = Math.cos(c.yaw), sz = -Math.sin(c.yaw);
        for (let k = 0; k < 4; k++) {
          const end = k < 2 ? 1 : -1, side = k % 2 ? 1 : -1;
          const j = (i * 4 + k) * 3;
          la[j] = c.x + fx * end * (c.hz + 0.05) + sx * side * c.hx * 0.7; la[j + 1] = c.y; la[j + 2] = c.z + fz * end * (c.hz + 0.05) + sz * side * c.hx * 0.7;
        }
        this._s.set(c.hx * 3.2, 1, c.hz * 2.6);
      } else {
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2 + Math.PI / 4, j = (i * 4 + k) * 3;
          la[j] = c.x + Math.cos(a) * c.r * 1.02; la[j + 1] = top - 0.05; la[j + 2] = c.z + Math.sin(a) * c.r * 1.02;
        }
        this._s.set(c.r * 3, 1, c.r * 3);
        const rotY = t * 40;
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI / 2 + Math.PI / 4;
          this._p.set(c.x + Math.cos(a) * c.r * 0.95, bot - 0.12, c.z + Math.sin(a) * c.r * 0.95);
          this._q.setFromAxisAngle(this._up, rotY + k);
          this._m.compose(this._p, this._q, this._s2);
          this.rotors.setMatrixAt(di * 4 + k, this._m);
        }
        di++;
      }
      this._p.set(c.x, bot - 0.35, c.z);
      this._q.setFromAxisAngle(this._up, c.yaw);
      this._m.compose(this._p, this._q, this._s);
      this.glow.setMatrixAt(i, this._m);
    });
    lp.needsUpdate = true;
    this.glow.instanceMatrix.needsUpdate = true;
    if (this.rotors) this.rotors.instanceMatrix.needsUpdate = true;
    for (const lb of this.liftBeams) lb.ring.scale.setScalar(1 + 0.06 * Math.sin(t * 4));

    const cam = camera.position;
    for (const v of this.cpVisuals) {
      v.ring.rotation.y += dt * (v.active ? 1.6 : 0.6);
      if (v.flash > 0) {
        v.flash = Math.max(0, v.flash - dt * 1.5);
        v.ring.scale.setScalar(1 + v.flash * 1.2);
      }
      const dx = cam.x - v.g.position.x, dz = cam.z - v.g.position.z, dy = cam.y - v.g.position.y;
      const near = Math.hypot(dx, dz) < 9 && dy > -3 && dy < 10;
      const k = near ? Math.min(1, Math.max(0, (Math.hypot(dx, dz) - 4) / 5)) : 1;
      v.beamMat.opacity = (0.12 + v.flash * 0.5) * k;
      v.ringMat.opacity = 0.9 * Math.max(k, v.flash);
      v.g.visible = k > 0.01 || v.flash > 0;
    }
    this.goalRings.forEach((g, i) => {
      g.rotation.x = Math.sin(t * 0.7 + i) * 0.22 + Math.PI / 2;
      g.rotation.y = t * (0.5 + i * 0.3);
    });
    this.goalCore.rotation.y = t * 1.5;
    this.goalCore.position.y = 4.6 + Math.sin(t * 2) * 0.25;
  }
}
