// What the two neon maps share: the textures and the colours of the night all
// their shaders read, the night as wet stone and glass mirror it, the rooms
// behind the windows, the sky, and the machines on the roofs.
import * as THREE from 'three';
import { fxTexture } from './real/fxTextures.js';

/** what every neon material reads (the same objects for all: set once a frame) */
export const NEON = {
  lite: false,
  u: { tCl: { value: null }, tWa: { value: null }, uHorG: { value: new THREE.Color() }, uFogG: { value: new THREE.Color() } },
};
/** before the first material of a neon map is made */
export function neonSetup(renderer, quality) {
  NEON.lite = quality === 'low';
  NEON.u.tCl.value = fxTexture(renderer, 'clouds');
  NEON.u.tWa.value = fxTexture(renderer, 'water');
}
export function neon(mat) {
  Object.assign(mat.uniforms, NEON.u);
  if (NEON.lite) mat.defines = { ...mat.defines, LITE: 1 };
  return mat;
}
/** the glow of the horizon and the colour of the haze, for all of them */
export function neonAir(air) { NEON.u.uHorG.value.copy(air.hor); NEON.u.uFogG.value.copy(air.fog); }

export const GLSL_ENV = /* glsl */`
uniform sampler2D tCl, tWa;
uniform vec3 uHorG, uFogG;
// the night as it is mirrored: the glow over the horizon, the lights of the
// city smeared along it, the dark above
// (and a plain one without the lights, for what is far off)
vec3 cityDim(vec3 r) { return mix(uHorG * 0.72, uFogG * 0.55, smoothstep(0.0, 0.55, r.y)); }
vec3 cityGlow(vec3 r) {
  float up = max(r.y, 0.0);
  vec3 c = mix(uHorG * 0.62, uFogG * 0.55, smoothstep(0.0, 0.55, up));
  #ifndef LITE
  vec2 q = r.xz / max(length(r.xz), 1e-3);
  vec4 t = texture2D(tCl, q * 0.37 + vec2(0.13, 0.4));
  c += (vec3(0.1, 0.8, 1.0) * smoothstep(0.48, 0.72, t.g) + vec3(1.0, 0.2, 0.75) * smoothstep(0.5, 0.75, t.r) + vec3(1.0, 0.62, 0.3) * smoothstep(0.45, 0.8, t.b)) * exp(-up * 5.0) * 0.3;
  #endif
  return c;
}
`;

// a room behind a window: p the place in the cell (m), cs its size, rd the way
// the eye looks (x across, y up, z into the house), id the cell
export const GLSL_ROOM = /* glsl */`
vec3 room(vec2 p, vec2 cs, vec3 rd, vec2 id, vec3 lamp) {
  const float D = 3.6;
  vec3 w = vec3(rd.x > 0.0 ? cs.x - p.x : p.x, rd.y > 0.0 ? cs.y - p.y : p.y, D) / (abs(rd) + 1e-3);
  float t = min(w.x, min(w.y, w.z));
  vec3 h = vec3(p, 0.0) + rd * t, L = vec3(cs.x * 0.5, cs.y - 0.3, D * 0.5) - h;
  float li = 1.0 / (0.55 + dot(L, L) * 0.3);
  vec3 c = vec3(0.62, 0.58, 0.6);
  if (w.z <= min(w.x, w.y)) {            // the far wall: something tall and something low before it, a picture
    float a = hash12(id + 5.3), b = hash12(id + 11.7);
    float tall = step(abs(h.x - cs.x * a), 0.45) * step(h.y, 2.1), low = step(abs(h.x - cs.x * b), 0.75) * step(h.y, 0.95);
    vec2 pic = abs(h.xy - vec2(cs.x * b, 1.85));
    c *= 1.0 - 0.66 * max(tall, low);
    c = mix(c, vec3(0.3 + a * 0.6, 0.45, 0.35 + b * 0.6), step(pic.x, 0.42) * step(pic.y, 0.3) * (1.0 - tall));
  } else if (w.y < w.x) {
    if (rd.y > 0.0) { vec2 q = abs(h.xz - vec2(cs.x * 0.5, D * 0.5)); c = vec3(0.7) + 2.2 * step(q.x, 0.55) * step(q.y, 0.16); }
    else c = vec3(0.3, 0.26, 0.26);
  } else c *= 0.82;
  return c * lamp * li * 1.35;
}
`;

// ------------------------------------------------------------------ sky
/** where the ringed planet stands: away from the sun, up in the sky */
export function planetDir(sun) {
  const v = new THREE.Vector3(-sun.x, 0, -sun.z).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.75);
  return v.setY(0.52).normalize();
}
export const SKY_FS = /* glsl */`
uniform float uTime;
uniform vec3 uSunDir, uZen, uMid, uHor, uFog, uPlanet;
uniform sampler2D tCl;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uMid, uZen, smoothstep(0.02, 0.7, h));
  col = mix(uHor, col, smoothstep(-0.03, 0.3, h));
  vec3 sd3 = normalize(uSunDir);
  float sd = dot(d, sd3), sp = max(sd, 0.0);

  if (h > -0.02) {
    // the band of a galaxy, seen through its own dust
    vec3 gN = normalize(vec3(0.42, 0.55, -0.72));
    float gd = dot(d, gN), band = exp(-gd * gd * 16.0) * smoothstep(0.12, 0.45, h);
    vec2 gq = vec2(dot(d, normalize(cross(gN, vec3(0.0, 1.0, 0.0)))), gd);
    vec4 gt = texture2D(tCl, gq * vec2(0.42, 0.75) + 0.2);
    vec3 gal = mix(vec3(0.30, 0.10, 0.52), vec3(0.08, 0.30, 0.55), gt.a) * (0.25 + 1.1 * gt.r) + vec3(0.5, 0.42, 0.6) * exp(-gd * gd * 90.0) * gt.g * 0.6;
    col += gal * band * smoothstep(0.25, 0.6, gt.g + 0.25 - abs(gd) * 0.3) * 0.55;
  }

  // the synthwave sun: a disc with gaps that widen towards its bottom
  float ang = acos(clamp(sd, -1.0, 1.0));
  float R = 0.085, fa = fwidth(ang);
  float disc = 1.0 - smoothstep(R - fa, R + fa, ang);
  float yy = (h - sd3.y) / R, sc = yy * 7.0;
  float gw = (1.0 - smoothstep(-0.9, 0.1, yy)) * 0.42;
  float gap = (1.0 - smoothstep(gw - fwidth(sc), gw + fwidth(sc), abs(fract(sc) - 0.5) * 2.0 * 0.5)) * smoothstep(0.0, 0.04, gw);
  disc *= 1.0 - gap;
  vec3 sunCol = mix(vec3(1.0, 0.18, 0.55), vec3(1.0, 0.86, 0.32), smoothstep(-0.9, 0.7, yy));
  col += sunCol * disc * 1.5;
  col += vec3(1.0, 0.25, 0.55) * (pow(sp, 40.0) * 0.45 + pow(sp, 6.0) * 0.08);

  // a great planet with its rings, lit by that sun
  float pc = dot(d, uPlanet);
  if (pc > 0.93) {
    vec3 px = normalize(cross(vec3(0.0, 1.0, 0.0), uPlanet)), py = cross(uPlanet, px);
    vec2 p = vec2(dot(d, px), dot(d, py)) / 0.125;
    p = mat2(0.93, 0.36, -0.36, 0.93) * p;                       // (it leans)
    float r2 = dot(p, p), fr = fwidth(p.x) + fwidth(p.y);
    float ball = 1.0 - smoothstep(1.0 - fr, 1.0 + fr, sqrt(r2));
    vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r2)));
    float lat = p.y + 0.12 * n.z;
    vec4 bt = texture2D(tCl, vec2(p.x * 0.05 + 0.3, lat * 0.35)), bw = texture2D(tCl, vec2(p.x * 0.3, lat * 0.5) + 0.6);
    float bands = 0.5 + 0.5 * sin(lat * 13.0 + (bw.a - 0.5) * 3.2 + (bt.b - 0.5) * 3.0);
    vec3 pcCol = mix(vec3(0.34, 0.14, 0.52), vec3(0.98, 0.50, 0.62), bands) * (0.7 + 0.5 * bt.b);
    float li = smoothstep(-0.15, 0.95, dot(n, normalize(vec3(-0.62, 0.28, 0.72))));
    vec3 pl = pcCol * (0.04 + 0.85 * li) + vec3(0.6, 0.4, 1.0) * pow(1.0 - n.z, 3.0) * 0.35 * (0.2 + li);
    vec2 q = vec2(p.x, p.y / 0.24);
    float rr = length(q), fq = fr * 2.5;
    float ring = smoothstep(1.38 - fq, 1.38 + fq, rr) * (1.0 - smoothstep(2.15 - fq, 2.15 + fq, rr));
    ring *= 0.35 + 0.65 * texture2D(tCl, vec2(0.37, rr * 0.55)).b;
    ring *= 1.0 - 0.9 * smoothstep(1.72 - fq, 1.72, rr) * (1.0 - smoothstep(1.78, 1.78 + fq, rr));   // (a gap)
    float shade = 1.0 - 0.8 * smoothstep(0.0, 0.5, q.x) * step(abs(p.y * 3.0), 1.0) * step(0.0, p.y);
    float rs = (p.y + 0.16) * 14.0;
    pl *= 1.0 - 0.35 * exp(-rs * rs);                                // (the shadow of the ring)
    float front = p.y < 0.0 ? 1.0 : 1.0 - ball;
    col = mix(col, pl + col * 0.35, ball * 0.94);
    col += vec3(0.95, 0.72, 0.9) * ring * front * shade * 0.55;
  }

  if (h > 0.0) {
    // clouds hang over the city and take its light from below
    vec2 q = d.xz / (h + 0.13);
    vec4 a = texture2D(tCl, q * 0.045 + vec2(uTime * 0.0005, 0.0)), b = texture2D(tCl, q * 0.15 - vec2(uTime * 0.0008, 0.13));
    float dn = a.r * 0.7 + (b.g - 0.5) * 0.42 + (a.a - 0.5) * 0.7;
    float cov = smoothstep(0.36, 0.72, dn) * smoothstep(0.015, 0.13, h);
    vec3 cc = mix(uHor * 0.72, uMid * 1.25 + uHor * 0.1, smoothstep(0.02, 0.5, h)) * (0.32 + 1.0 * b.g * (1.25 - 0.6 * cov));
    cc += vec3(1.0, 0.45, 0.5) * (pow(sp, 9.0) * 0.55 + 0.05) * (1.0 - cov * 0.6) * b.g;
    col = mix(col, cc, cov * 0.82);
    col += mix(uHor, vec3(0.5, 0.35, 0.8), 0.4) * smoothstep(0.42, 0.9, a.b) * smoothstep(0.1, 0.4, h) * 0.12 * (1.0 - cov);
  }
  // a glowing band along the horizon, the ground below fades into the fog
  col += uHor * exp(-abs(h) * 16.0) * 0.45;
  col = mix(col, uFog, 1.0 - smoothstep(-0.08, -0.005, h));
  if (h < -0.03) {
    // far below, under the haze, the lights of the endless city
    vec2 q = d.xz / (0.04 - h);
    vec4 c1 = texture2D(tCl, q * 0.93 + 0.3), c2 = texture2D(tCl, q.yx * 0.31), c3 = texture2D(tCl, q * 0.045);
    vec2 g = abs(fract(q * 1.3) - 0.5), gw = fwidth(q * 1.3) + 0.012;
    float st = max(smoothstep(gw.x * 1.6, 0.0, 0.5 - g.x), smoothstep(gw.y * 1.6, 0.0, 0.5 - g.y)) * (1.0 - smoothstep(0.1, 0.3, max(gw.x, gw.y)));
    col += (mix(uHor, vec3(1.0, 0.62, 0.4), 0.4) * smoothstep(0.42, 0.72, c1.g * (0.4 + c2.g)) * 0.12 + uHor * (st * 0.10 + 0.16 * c3.r)) * (0.15 + 1.1 * c3.r * c3.r) * smoothstep(0.03, 0.35, -h);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

// ------------------------------------------------------------------ on the roofs
/** machines and masts on the roofs: more boxes for the list of towers ({ x, z, w, d, h, base, yaw, style 4 }) */
export function roofUnits(towers, rnd, keep, axis = (t) => [t.w, t.d]) {
  const topped = new Set(), out = [];
  for (const t of towers) if (t.base) topped.add(t.x.toFixed(2) + ',' + t.z.toFixed(2) + ',' + t.base.toFixed(1));
  for (const t of towers) {
    if (t.far || t.walk || !keep(t)) continue;
    const top = (t.base || 0) + t.h;
    if (topped.has(t.x.toFixed(2) + ',' + t.z.toFixed(2) + ',' + top.toFixed(1))) continue;
    const [aw, ad] = axis(t), cs = Math.cos(t.yaw || 0), sn = Math.sin(t.yaw || 0);
    const put = (lx, lz, w, d, h) => out.push({ x: t.x + cs * lx + sn * lz, z: t.z - sn * lx + cs * lz, w, d, h, base: top, yaw: t.yaw || 0, style: 4, lit: 0, tint: t.tint, far: 0 });
    const n = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const w = Math.min(aw * 0.3, 1.8 + rnd() * 3.2), d = Math.min(ad * 0.3, 1.6 + rnd() * 2.6), q = i % 2 ? 1 : -1;
      put(q * aw * (0.14 + rnd() * 0.1), (i < 2 ? -1 : 1) * ad * (0.12 + rnd() * 0.12), w, d, 1.1 + rnd() * 1.7);
    }
    if (rnd() < 0.3) { const m = 0.22 + rnd() * 0.12; put(aw * 0.3 * (rnd() < 0.5 ? 1 : -1), ad * 0.3, m, m, 5 + rnd() * 12); }
  }
  return out;
}
