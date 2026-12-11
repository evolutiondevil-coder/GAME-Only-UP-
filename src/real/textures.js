// Procedural PBR textures baked on the GPU at start-up: no image files, no
// downloads. Every material is a small GLSL function returning albedo, height,
// roughness, metalness and a "paint mask". The baker renders three maps per
// material (albedo+mask, tangent-space normal from the height, ORM) into
// tileable, mip-mapped render targets.
//
// One small program per material (only its own function in it), and the
// normal map made from a baked height map by one shared program. (It used to be
// one program with every material, five times over for the normals: on Windows
// the browser turns shaders into DirectX ones, and that one took minutes to
// build, freezing the whole browser on the loading screen.)
import * as THREE from 'three';

export const MAT = {
  concrete: 0, wood: 1, painted: 2, corrugated: 3, diamond: 4, brick: 5, stone: 6, marble: 7,
  ice: 8, snow: 9, asphalt: 10, pavers: 11, rubber: 12, hazard: 13, glassFacade: 14, brickFacade: 15, panelFacade: 16, grass: 17,
  rock: 18, bark: 19, rings: 20, dirt: 21,
};
// the sets the tower uses (the river bakes its own list)
export const TOWER_SETS = Object.keys(MAT).filter((k) => MAT[k] < 18);

// metres covered by one texture repeat (u, v), and bump strength
export const MAT_INFO = {
  concrete: { tile: [2.2, 2.2], bump: 2.5 },
  wood: { tile: [2.4, 1.0], bump: 3.0 },
  painted: { tile: [2.0, 2.0], bump: 2.0 },
  corrugated: { tile: [2.4, 2.4], bump: 5.0 },
  diamond: { tile: [0.9, 0.9], bump: 4.0 },
  brick: { tile: [2.0, 2.0], bump: 4.0 },
  stone: { tile: [3.0, 3.0], bump: 4.0 },
  marble: { tile: [2.4, 2.4], bump: 1.2 },
  ice: { tile: [2.6, 2.6], bump: 2.0 },
  snow: { tile: [2.0, 2.0], bump: 2.5 },
  asphalt: { tile: [6.0, 6.0], bump: 2.0 },
  pavers: { tile: [2.4, 2.4], bump: 4.0 },
  rubber: { tile: [1.0, 1.0], bump: 1.5 },
  hazard: { tile: [1.2, 1.2], bump: 1.5 },
  glassFacade: { tile: [6.0, 3.6], bump: 3.0 },
  brickFacade: { tile: [5.0, 3.2], bump: 3.5 },
  panelFacade: { tile: [6.0, 2.9], bump: 3.0 },
  grass: { tile: [3.0, 3.0], bump: 3.0 },
  rock: { tile: [3.2, 3.2], bump: 4.5 },
  bark: { tile: [1.6, 2.4], bump: 5.0 },
  rings: { tile: [1.0, 1.0], bump: 2.0 },
  dirt: { tile: [2.6, 2.6], bump: 3.5 },
};

const VS = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// the materials' functions (S name(vec2 uv)) and what they share; each material
// gets a program of its own made from these (see matShader)
const LIB = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform int uOut;

float h21(vec2 p) { p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
vec2 h22(vec2 p) { float n = h21(p); return vec2(n, h21(p + n + 17.17)); }
float vnoise(vec2 p, vec2 per) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = h21(mod(i, per)), b = h21(mod(i + vec2(1.0, 0.0), per));
  float c = h21(mod(i + vec2(0.0, 1.0), per)), d = h21(mod(i + vec2(1.0, 1.0), per));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 uv, float f0, int oct) {
  float s = 0.0, a = 0.5, f = f0, n = 0.0;
  for (int i = 0; i < 7; i++) { if (i >= oct) break; s += a * vnoise(uv * f, vec2(f)); n += a; f *= 2.0; a *= 0.5; }
  return s / n;
}
float fbm2(vec2 uv, vec2 f0, int oct) {
  float s = 0.0, a = 0.5, n = 0.0; vec2 f = f0;
  for (int i = 0; i < 6; i++) { if (i >= oct) break; s += a * vnoise(uv * f, f); n += a; f *= 2.0; a *= 0.5; }
  return s / n;
}
// x: distance to nearest point, y: distance to cell edge, z: cell id
vec3 voronoi(vec2 uv, float n) {
  vec2 p = uv * n, i = floor(p), f = fract(p);
  float md = 8.0; vec2 mr = vec2(0.0), mi = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 r = g + h22(mod(i + g, vec2(n))) - f;
    float d = dot(r, r);
    if (d < md) { md = d; mr = r; mi = i + g; }
  }
  float ed = 8.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 r = g + h22(mod(i + g, vec2(n))) - f;
    if (dot(mr - r, mr - r) > 1e-5) ed = min(ed, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return vec3(sqrt(md), ed, h21(mod(mi, vec2(n))));
}
float lines(float x, float w) { float d = min(x, 1.0 - x); return smoothstep(0.0, w, d); }

struct S { vec3 a; float h; float r; float m; float k; };

S concrete(vec2 uv) {
  S s;
  float n1 = fbm(uv, 4.0, 6), n2 = fbm(uv + 0.37, 16.0, 4);
  float pores = smoothstep(0.74, 0.82, vnoise(uv * 128.0, vec2(128.0)));
  float pores2 = smoothstep(0.78, 0.86, vnoise(uv * 64.0 + 3.1, vec2(64.0)));
  vec3 v = voronoi(uv, 4.0);
  float crack = (1.0 - smoothstep(0.0, 0.01, v.y)) * smoothstep(0.55, 0.68, fbm(uv + 1.7, 3.0, 4));
  float stain = smoothstep(0.45, 0.78, fbm(uv + 5.3, 2.0, 5));
  float drip = smoothstep(0.55, 0.9, fbm2(uv + 2.0, vec2(24.0, 2.0), 4)) * 0.6;
  s.a = vec3(0.30, 0.295, 0.28) * (0.8 + 0.35 * n1) * (0.94 + 0.12 * n2);
  s.a = mix(s.a, s.a * vec3(0.7, 0.66, 0.6), max(stain * 0.65, drip * 0.5));
  s.a *= 1.0 - 0.45 * pores - 0.25 * pores2;
  s.a *= 1.0 - 0.6 * crack;
  s.h = 0.5 + 0.25 * n1 + 0.1 * n2 - 0.25 * pores - 0.12 * pores2 - 0.35 * crack;
  s.r = 0.86 + 0.08 * n2 - 0.12 * stain; s.m = 0.0; s.k = 0.0;
  return s;
}

S wood(vec2 uv) {
  S s;
  float rows = 5.0;
  float py = uv.y * rows, pi = floor(py), pf = fract(py);
  float off = h21(vec2(pi, 3.0));
  float px = uv.x * 2.0 + off, pj = mod(floor(px), 2.0), pxf = fract(px);
  float id = h21(vec2(pi, pj));
  float g = fbm2(uv + id * 7.0, vec2(2.0, 48.0), 5);
  float rings = 0.5 + 0.5 * sin((pf * 5.0 + g * 7.0 + id * 10.0) * 3.14159);
  float knot = smoothstep(0.86, 0.95, vnoise(uv * vec2(6.0, 10.0) + id, vec2(6.0, 10.0)));
  vec3 c1 = vec3(0.30, 0.17, 0.08), c2 = vec3(0.16, 0.085, 0.04);
  vec3 tint = mix(vec3(1.0), vec3(1.12, 1.02, 0.88), id) * (0.82 + 0.32 * h21(vec2(pi, pj + 9.0)));
  s.a = mix(c2, c1, clamp(rings * 0.55 + g * 0.6, 0.0, 1.0)) * tint;
  s.a = mix(s.a, c2 * 0.6, knot);
  float gap = lines(pf, 0.035) * lines(pxf, 0.012);
  float wear = fbm(uv + 2.3, 4.0, 5);
  s.a = mix(s.a, vec3(dot(s.a, vec3(0.33))) * vec3(1.0, 0.98, 0.95) + 0.02, smoothstep(0.55, 0.8, wear) * 0.55);
  s.a *= mix(0.2, 1.0, gap);
  s.h = 0.6 + 0.12 * g + 0.04 * rings - (1.0 - gap) * 0.6 - knot * 0.05;
  s.r = 0.7 + 0.18 * wear; s.m = 0.0; s.k = 0.0;
  return s;
}

S painted(vec2 uv) {
  S s;
  float n = fbm(uv, 3.0, 6);
  float rust = smoothstep(0.6, 0.68, n + 0.12 * fbm(uv + 4.0, 12.0, 4));
  float deep = smoothstep(0.68, 0.78, n);
  float sc = smoothstep(0.86, 0.9, vnoise(uv * vec2(5.0, 110.0), vec2(5.0, 110.0))) * smoothstep(0.5, 0.7, fbm(uv + 8.0, 3.0, 3));
  float grime = smoothstep(0.5, 0.85, fbm(uv + 7.7, 2.0, 5));
  vec3 rustC = mix(vec3(0.26, 0.10, 0.035), vec3(0.13, 0.05, 0.02), deep) * (0.8 + 0.4 * fbm(uv + 9.0, 32.0, 3));
  s.a = vec3(0.82) * (0.94 + 0.06 * fbm(uv, 24.0, 3)) * (1.0 - 0.3 * grime);
  s.k = 1.0; s.r = 0.4 + 0.12 * fbm(uv, 32.0, 2) + 0.2 * grime; s.m = 0.0;
  s.a = mix(s.a, vec3(0.56, 0.56, 0.57), sc); s.m = mix(s.m, 1.0, sc); s.r = mix(s.r, 0.3, sc); s.k = mix(s.k, 0.0, sc);
  s.a = mix(s.a, rustC, rust); s.r = mix(s.r, 0.88, rust); s.m = mix(s.m, 0.05, rust); s.k = mix(s.k, 0.0, rust);
  s.h = 0.5 + 0.015 * fbm(uv, 64.0, 2) + rust * (0.06 + 0.1 * fbm(uv + 2.0, 40.0, 4)) - sc * 0.04;
  return s;
}

S corrugated(vec2 uv) {
  S s;
  float x = fract(uv.x * 14.0);
  float prof = smoothstep(0.08, 0.22, x) - smoothstep(0.58, 0.72, x);
  float streak = smoothstep(0.55, 0.9, vnoise(uv * vec2(48.0, 3.0), vec2(48.0, 3.0))) * smoothstep(0.4, 0.7, fbm(uv, 2.0, 3));
  float rust = smoothstep(0.62, 0.7, fbm(uv, 3.0, 6));
  float dent = fbm(uv + 3.0, 2.0, 3);
  vec3 rustC = vec3(0.24, 0.09, 0.03) * (0.8 + 0.4 * fbm(uv + 9.0, 24.0, 3));
  s.a = vec3(0.8) * (0.9 + 0.1 * prof) * (0.92 + 0.08 * fbm(uv, 16.0, 3));
  s.k = 1.0; s.r = 0.48; s.m = 0.0;
  s.a = mix(s.a, rustC, max(rust, streak * 0.75));
  s.k = 1.0 - max(rust, streak * 0.75);
  s.r = mix(s.r, 0.85, max(rust, streak * 0.6));
  s.h = prof * 0.55 + 0.25 * dent + rust * 0.04;
  return s;
}

S diamond(vec2 uv) {
  S s;
  vec2 g = uv * 9.0, c = floor(g), f = fract(g) - 0.5;
  float alt = mod(c.x + c.y, 2.0);
  float ang = alt > 0.5 ? 0.785 : -0.785;
  vec2 rf = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * f;
  float d = length(rf * vec2(3.2, 1.0));
  float bump = 1.0 - smoothstep(0.26, 0.34, d);
  float grime = fbm(uv, 3.0, 5);
  float rust = smoothstep(0.66, 0.74, fbm(uv + 6.0, 4.0, 5));
  s.a = vec3(0.52, 0.53, 0.55) * (0.75 + 0.35 * grime) * (1.0 - 0.25 * (1.0 - bump) * grime);
  s.a = mix(s.a, vec3(0.22, 0.09, 0.03), rust * 0.8);
  s.h = bump * 0.7 + grime * 0.1;
  s.r = mix(0.5, 0.28, bump) + 0.15 * grime + rust * 0.3;
  s.m = 1.0 - rust * 0.9; s.k = 0.0;
  return s;
}

S brick(vec2 uv) {
  S s;
  float rows = 16.0, cols = 6.0;
  float y = uv.y * rows, ry = floor(y), fy = fract(y);
  float x = uv.x * cols + 0.5 * mod(ry, 2.0), rx = mod(floor(x), cols), fx = fract(x);
  float id = h21(vec2(rx, ry));
  float edge = min(min(fx, 1.0 - fx) * rows / cols * 0.5, min(fy, 1.0 - fy));
  float m = smoothstep(0.06, 0.12, edge);
  float chip = fbm(uv, 32.0, 3);
  vec3 bc = mix(vec3(0.30, 0.09, 0.05), vec3(0.42, 0.17, 0.08), id);
  bc = mix(bc, vec3(0.16, 0.07, 0.05), step(0.9, id));
  bc *= 0.85 + 0.3 * fbm(uv + id, 24.0, 4);
  vec3 mortar = vec3(0.36, 0.34, 0.31) * (0.85 + 0.3 * chip);
  s.a = mix(mortar, bc, m);
  s.h = mix(0.15, 0.7 + 0.12 * chip, m);
  s.r = mix(0.95, 0.82, m); s.m = 0.0; s.k = 0.0;
  return s;
}

S stone(vec2 uv) {
  S s;
  vec2 w = uv + 0.02 * vec2(fbm(uv, 8.0, 3), fbm(uv + 3.0, 8.0, 3));
  float rows = 3.0, y = w.y * rows, ry = floor(y), fy = fract(y);
  float x = w.x * 2.0 + 0.5 * mod(ry, 2.0), rx = mod(floor(x), 2.0), fx = fract(x);
  float id = h21(vec2(rx, ry + 2.0));
  float edge = min(min(fx, 1.0 - fx) * 1.5, min(fy, 1.0 - fy));
  float m = smoothstep(0.015, 0.05, edge);
  float n = fbm(uv + id * 3.0, 6.0, 6);
  float pits = smoothstep(0.7, 0.8, vnoise(uv * 64.0, vec2(64.0)));
  float moss = smoothstep(0.55, 0.75, fbm(uv + 9.0, 3.0, 5)) * (0.6 + 0.4 * smoothstep(0.6, 1.0, fy));
  vec3 sc = mix(vec3(0.38, 0.36, 0.32), vec3(0.47, 0.44, 0.39), id) * (0.75 + 0.4 * n);
  s.a = mix(vec3(0.12, 0.11, 0.1), sc * (1.0 - 0.3 * pits), m);
  s.a = mix(s.a, vec3(0.11, 0.16, 0.05) * (0.7 + 0.6 * n), moss * m * 0.85);
  s.h = mix(0.05, 0.6 + 0.3 * n - 0.1 * pits, m) + moss * 0.05;
  s.r = 0.9 - 0.05 * n; s.m = 0.0; s.k = 0.0;
  return s;
}

S marble(vec2 uv) {
  S s;
  vec2 q = uv + 0.12 * vec2(fbm(uv, 3.0, 5), fbm(uv + 5.0, 3.0, 5));
  float v = abs(sin((q.x * 2.0 + q.y) * 6.2831853 + fbm(uv, 4.0, 6) * 7.0));
  float vein = 1.0 - smoothstep(0.0, 0.07, v);
  float v2 = 1.0 - smoothstep(0.0, 0.03, abs(sin((q.y * 3.0 - q.x) * 6.2831853 + fbm(uv + 2.0, 6.0, 5) * 9.0)));
  vec2 t = fract(uv * 2.0);
  float grout = lines(t.x, 0.006) * lines(t.y, 0.006);
  s.a = vec3(0.78, 0.77, 0.74) * (0.95 + 0.05 * fbm(uv, 8.0, 4));
  s.a = mix(s.a, vec3(0.33, 0.34, 0.36), vein * 0.6 + v2 * 0.25);
  s.a *= mix(0.6, 1.0, grout);
  s.h = 0.5 - (1.0 - grout) * 0.4;
  s.r = 0.14 + 0.12 * vein + (1.0 - grout) * 0.5; s.m = 0.0; s.k = 0.0;
  return s;
}

S ice(vec2 uv) {
  S s;
  vec3 v1 = voronoi(uv, 4.0), v2 = voronoi(uv + 0.5, 9.0);
  float cr = (1.0 - smoothstep(0.0, 0.012, v1.y)) + 0.5 * (1.0 - smoothstep(0.0, 0.008, v2.y));
  float frost = smoothstep(0.45, 0.78, fbm(uv, 4.0, 6));
  float bub = smoothstep(0.8, 0.9, vnoise(uv * 90.0, vec2(90.0)));
  s.a = mix(vec3(0.32, 0.52, 0.64), vec3(0.62, 0.78, 0.86), fbm(uv + 1.0, 3.0, 5));
  s.a = mix(s.a, vec3(0.82, 0.88, 0.93), frost * 0.7);
  s.a += cr * 0.22 + bub * 0.08;
  s.h = 0.5 + 0.05 * fbm(uv, 16.0, 4) - 0.25 * cr + 0.12 * frost;
  s.r = mix(0.06, 0.55, frost) + cr * 0.2; s.m = 0.0; s.k = 0.0;
  return s;
}

S snow(vec2 uv) {
  S s;
  float n = fbm(uv, 4.0, 6), n2 = fbm(uv + 3.0, 32.0, 3);
  float sparkle = smoothstep(0.92, 0.97, vnoise(uv * 200.0, vec2(200.0)));
  s.a = vec3(0.80, 0.84, 0.9) * (0.92 + 0.08 * n) + sparkle * 0.15;
  s.h = 0.55 * n + 0.15 * n2;
  s.r = 0.82 - sparkle * 0.5; s.m = 0.0; s.k = 0.0;
  return s;
}

S asphalt(vec2 uv) {
  S s;
  float n = fbm(uv, 8.0, 5);
  float agg = smoothstep(0.72, 0.8, vnoise(uv * 300.0, vec2(300.0)));
  float agg2 = smoothstep(0.75, 0.85, vnoise(uv * 160.0 + 2.0, vec2(160.0)));
  vec3 v = voronoi(uv, 3.0);
  float crack = (1.0 - smoothstep(0.0, 0.006, v.y)) * smoothstep(0.5, 0.7, fbm(uv + 4.0, 2.0, 4));
  float patchM = smoothstep(0.62, 0.66, fbm(uv + 7.0, 2.0, 4));
  s.a = vec3(0.055, 0.055, 0.06) * (0.8 + 0.4 * n) + agg * 0.05 + agg2 * 0.025;
  s.a = mix(s.a, vec3(0.03), patchM * 0.7);
  s.a *= 1.0 - crack * 0.6;
  s.h = 0.5 + 0.2 * agg + 0.1 * agg2 - 0.4 * crack;
  s.r = 0.9 - patchM * 0.15; s.m = 0.0; s.k = 0.0;
  return s;
}

S pavers(vec2 uv) {
  S s;
  vec2 g = uv * 6.0, c = mod(floor(g), 6.0), f = fract(g);
  float id = h21(c + 4.0);
  float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float m = smoothstep(0.02, 0.07, e);
  float n = fbm(uv + id, 12.0, 4);
  vec3 pc = mix(vec3(0.085, 0.09, 0.098), vec3(0.15, 0.148, 0.145), id) * (0.85 + 0.3 * n);
  s.a = mix(vec3(0.03, 0.03, 0.032), pc, m);
  s.h = mix(0.1, 0.55 + 0.15 * n, smoothstep(0.02, 0.12, e));
  s.r = 0.85; s.m = 0.0; s.k = 0.0;
  return s;
}

S rubber(vec2 uv) {
  S s;
  float n = fbm(uv, 32.0, 4);
  s.a = vec3(0.025) * (0.9 + 0.2 * n);
  s.h = n * 0.4; s.r = 0.93; s.m = 0.0; s.k = 0.0;
  return s;
}

S hazard(vec2 uv) {
  S s;
  float st = step(0.5, fract((uv.x + uv.y) * 4.0));
  float wear = smoothstep(0.6, 0.75, fbm(uv, 4.0, 5));
  s.a = mix(vec3(0.02), vec3(0.75, 0.52, 0.02), st);
  s.a = mix(s.a, vec3(0.5, 0.5, 0.52), wear * 0.7);
  s.h = 0.5 - wear * 0.05; s.r = mix(0.5, 0.35, wear); s.m = wear; s.k = 0.0;
  return s;
}

S glassFacade(vec2 uv) {
  S s;
  float cols = 3.0, cx = fract(uv.x * cols), cid = floor(uv.x * cols);
  float fy = uv.y;
  float spandrel = step(fy, 0.26);
  float mul = lines(cx, 0.025) * lines(fy, 0.02) * (1.0 - (smoothstep(0.24, 0.25, fy) - smoothstep(0.27, 0.28, fy)));
  float pane = h21(vec2(cid, 1.0));
  vec3 glass = mix(vec3(0.015, 0.025, 0.035), vec3(0.03, 0.045, 0.06), pane);
  vec3 blinds = vec3(0.25, 0.24, 0.22) * step(0.75, pane) * smoothstep(0.62, 0.6, fy);
  s.a = mix(glass + blinds * 0.5, vec3(0.12, 0.13, 0.14), spandrel);
  s.a = mix(vec3(0.45, 0.46, 0.48), s.a, mul);
  s.m = mix(1.0, mix(0.0, 0.6, spandrel), mul);
  s.r = mix(0.3, mix(0.04, 0.5, spandrel), mul);
  s.h = mix(0.8, 0.3, mul); s.k = 0.0;
  return s;
}

S brickFacade(vec2 uv) {
  S s = brick(uv * vec2(2.5, 1.6));
  vec2 c = vec2(fract(uv.x * 2.0), uv.y);
  float win = step(0.22, c.x) * step(c.x, 0.78) * step(0.3, c.y) * step(c.y, 0.85);
  float frame = win * (1.0 - step(0.26, c.x) * step(c.x, 0.74) * step(0.34, c.y) * step(c.y, 0.81));
  float bar = win * (1.0 - frame) * (1.0 - smoothstep(0.0, 0.008, abs(c.x - 0.5)));
  float sill = step(0.2, c.x) * step(c.x, 0.8) * step(0.26, c.y) * step(c.y, 0.3);
  float g = win * (1.0 - frame) * (1.0 - bar);
  vec3 glass = vec3(0.02, 0.025, 0.03) + 0.05 * h21(floor(uv * vec2(2.0, 1.0)) + 3.0);
  s.a = mix(s.a, vec3(0.75, 0.74, 0.7), max(frame, bar));
  s.a = mix(s.a, vec3(0.45, 0.44, 0.42), sill);
  s.a = mix(s.a, glass, g);
  s.r = mix(s.r, 0.05, g); s.m = mix(0.0, 0.8, g);
  s.h = mix(s.h, 0.2, g) + sill * 0.3;
  return s;
}

S panelFacade(vec2 uv) {
  S s = concrete(uv * vec2(2.0, 1.0));
  s.a *= vec3(1.12, 1.05, 0.95);
  vec2 c = vec2(fract(uv.x * 2.0), uv.y);
  float seam = (1.0 - lines(c.x, 0.008)) + (1.0 - lines(c.y, 0.012));
  float win = step(0.2, c.x) * step(c.x, 0.8) * step(0.28, c.y) * step(c.y, 0.82);
  float frame = win * (1.0 - step(0.23, c.x) * step(c.x, 0.77) * step(0.31, c.y) * step(c.y, 0.79));
  float g = win * (1.0 - frame);
  float streak = (1.0 - win) * step(0.22, c.x) * step(c.x, 0.78) * step(c.y, 0.28) * smoothstep(0.0, 0.28, c.y) * fbm2(uv, vec2(40.0, 2.0), 3);
  float id = h21(floor(uv * vec2(2.0, 1.0)) + 7.0);
  vec3 glass = vec3(0.02, 0.025, 0.03) + vec3(0.06, 0.05, 0.03) * step(0.8, id);
  s.a *= 1.0 - seam * 0.35 - streak * 0.4;
  s.a = mix(s.a, vec3(0.7), frame);
  s.a = mix(s.a, glass, g);
  s.r = mix(s.r, 0.06, g); s.m = mix(0.0, 0.7, g);
  s.h = s.h * 0.4 + 0.4 - seam * 0.3 - g * 0.3;
  return s;
}

S grass(vec2 uv) {
  S s;
  float n = fbm(uv, 5.0, 6);
  float blades = vnoise(uv * vec2(190.0, 70.0), vec2(190.0, 70.0));
  float fine = vnoise(uv * 256.0, vec2(256.0));
  float clover = smoothstep(0.62, 0.8, fbm(uv + 7.1, 9.0, 4));
  float dry = smoothstep(0.55, 0.85, fbm(uv + 3.3, 3.0, 5));
  vec3 g1 = vec3(0.035, 0.075, 0.018), g2 = vec3(0.08, 0.135, 0.03), dc = vec3(0.15, 0.13, 0.055);
  s.a = mix(g1, g2, clamp(n * 0.8 + blades * 0.45 - 0.1, 0.0, 1.0)) * (0.78 + 0.42 * fine);
  s.a = mix(s.a, vec3(0.05, 0.1, 0.03), clover * 0.5);
  s.a = mix(s.a, dc, dry * 0.4);
  s.h = 0.35 + 0.35 * blades + 0.2 * fine + 0.1 * clover;
  s.r = 0.88 + 0.08 * dry; s.m = 0.0; s.k = 0.0;
  return s;
}

// natural rock: weathered, with cracks and patches of lichen
S rock(vec2 uv) {
  S s;
  float n1 = fbm(uv, 3.0, 6), n2 = fbm(uv + 2.7, 9.0, 5), n3 = fbm(uv + 5.1, 24.0, 4);
  vec3 v = voronoi(uv, 5.0);
  float crack = (1.0 - smoothstep(0.0, 0.03, v.y)) * smoothstep(0.35, 0.6, fbm(uv + 9.0, 4.0, 3));
  float strata = 0.5 + 0.5 * sin((uv.y * 6.0 + n1 * 2.5) * 6.2831853);
  vec3 c1 = vec3(0.36, 0.345, 0.32), c2 = vec3(0.22, 0.215, 0.205), c3 = vec3(0.45, 0.41, 0.35);
  s.a = mix(c2, c1, n1);
  s.a = mix(s.a, c3, smoothstep(0.55, 0.8, n2) * 0.45);
  s.a *= 0.85 + 0.25 * n3 + 0.06 * strata;
  float lichen = smoothstep(0.62, 0.7, fbm(uv + 3.3, 7.0, 5));
  s.a = mix(s.a, vec3(0.42, 0.42, 0.30), lichen * 0.35);
  s.a *= 1.0 - 0.55 * crack;
  s.h = 0.45 + 0.35 * n1 + 0.15 * n2 + 0.08 * n3 - 0.35 * crack;
  s.r = 0.8 + 0.1 * n3 - 0.08 * lichen; s.m = 0.0; s.k = 0.0;
  return s;
}

// tree bark: deep furrows running along v, some moss
S bark(vec2 uv) {
  S s;
  float w = fbm2(uv, vec2(10.0, 2.0), 5);
  float ridge = fbm2(uv + vec2(w * 0.15, 0.0), vec2(14.0, 3.0), 4);
  float groove = smoothstep(0.0, 0.4, abs(sin((uv.x * 12.0 + w * 1.6) * 3.14159265)));
  float n = fbm(uv + 1.3, 16.0, 4);
  vec3 c1 = vec3(0.25, 0.165, 0.10), c2 = vec3(0.085, 0.058, 0.038);
  s.a = mix(c2, c1, groove * (0.6 + 0.5 * ridge)) * (0.85 + 0.3 * n);
  float moss = smoothstep(0.58, 0.75, fbm(uv + 7.0, 4.0, 5));
  s.a = mix(s.a, vec3(0.075, 0.115, 0.04), moss * 0.6);
  s.h = 0.3 + 0.5 * groove * (0.7 + 0.3 * ridge) + 0.1 * n;
  s.r = 0.9; s.m = 0.0; s.k = 0.0;
  return s;
}

// the cut end of a log: growth rings, radial cracks, a rim of bark
S rings(vec2 uv) {
  S s;
  vec2 p = uv - 0.5;
  float n = fbm(uv, 4.0, 4);
  float r = length(p) * 2.0 + n * 0.08;
  float ring = 0.5 + 0.5 * sin(r * 70.0);
  float crack = smoothstep(0.985, 1.0, sin(atan(p.y, p.x) * 3.0 + n * 4.0)) * smoothstep(0.1, 0.5, r);
  vec3 c1 = vec3(0.50, 0.37, 0.22), c2 = vec3(0.34, 0.23, 0.13);
  s.a = mix(c2, c1, ring * 0.7 + 0.3 * n);
  float edge = smoothstep(0.86, 0.95, r);
  s.a = mix(s.a, vec3(0.13, 0.095, 0.065), edge);
  s.a *= 1.0 - 0.6 * crack;
  s.h = 0.5 + 0.08 * ring - 0.4 * crack - 0.2 * edge;
  s.r = 0.82; s.m = 0.0; s.k = 0.0;
  return s;
}

// earth of a river bank: mud with pebbles
S dirt(vec2 uv) {
  S s;
  float n1 = fbm(uv, 4.0, 6), n2 = fbm(uv + 3.1, 16.0, 4);
  vec3 v = voronoi(uv, 22.0);
  float pebble = smoothstep(0.42, 0.25, v.x) * step(0.55, v.z);
  vec3 c1 = vec3(0.25, 0.20, 0.14), c2 = vec3(0.15, 0.115, 0.08);
  s.a = mix(c2, c1, n1) * (0.85 + 0.25 * n2);
  s.a = mix(s.a, vec3(0.36, 0.34, 0.31) * (0.7 + 0.6 * v.z), pebble);
  s.h = 0.4 + 0.25 * n1 + 0.1 * n2 + 0.3 * pebble * smoothstep(0.42, 0.1, v.x);
  s.r = 0.93 - 0.12 * pebble; s.m = 0.0; s.k = 0.0;
  return s;
}

`;

// the functions of the library by name, and the ones a material calls
const FN = {};
for (const m of LIB.matchAll(/^S (\w+)\(vec2 uv\) \{[\s\S]*?^\}$/gm)) FN[m[1]] = m[0];
const HEAD = LIB.slice(0, LIB.indexOf('\nS concrete(vec2 uv) {'));
const DEPS = { brickFacade: ['brick'], panelFacade: ['concrete'] };

// a material's program: 0 albedo + paint mask, 1 height (packed in two bytes), 2 ORM
function matShader(name) {
  const fns = [...(DEPS[name] || []), name].map((n) => FN[n]).join('\n\n');
  return HEAD + '\n' + fns + `
void main() {
  S s = ${name}(fract(vUv));
  if (uOut == 0) {
    float dither = (h21(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(clamp(s.a + dither, 0.0, 1.0), s.k);
  } else if (uOut == 1) {
    // height -1..2 in 16 bits: high byte, low byte
    float hn = clamp((s.h + 1.0) / 3.0, 0.0, 1.0) * 255.0;
    gl_FragColor = vec4(floor(hn) / 255.0, fract(hn), 0.0, 1.0);
  } else {
    gl_FragColor = vec4(1.0, clamp(s.r, 0.03, 1.0), clamp(s.m, 0.0, 1.0), 1.0);
  }
}
`;
}
// the normal map from the height map (its four neighbour texels, wrapping round)
const NORMAL_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D uH;
uniform float uSize;
uniform float uBump;
float hAt(vec2 uv) { vec4 t = texture2D(uH, uv); return (t.r + t.g / 255.0) * 3.0 - 1.0; }
void main() {
  float e = 1.0 / uSize;
  float hR = hAt(vUv + vec2(e, 0.0)), hL = hAt(vUv - vec2(e, 0.0));
  float hU = hAt(vUv + vec2(0.0, e)), hD = hAt(vUv - vec2(0.0, e));
  vec3 n = normalize(vec3((hL - hR) * uBump, (hD - hU) * uBump, 1.0));
  gl_FragColor = vec4(n * 0.5 + 0.5, 1.0);
}
`;

export function bakeTextures(renderer, size = 512, names = null) {
  const scene = new THREE.Scene();
  const cam = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const normalMat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: NORMAL_FS,
    uniforms: { uH: { value: null }, uSize: { value: size }, uBump: { value: 2 } },
    depthTest: false, depthWrite: false,
  });
  // the height map of the material being baked (exact texels: no filtering)
  const heightRT = new THREE.WebGLRenderTarget(size, size, {
    generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false,
  });
  heightRT.texture.colorSpace = THREE.NoColorSpace;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const prevTarget = renderer.getRenderTarget();
  const prevTone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  const target = () => {
    const rt = new THREE.WebGLRenderTarget(size, size, {
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false,
    });
    rt.texture.anisotropy = aniso;
    rt.texture.colorSpace = THREE.NoColorSpace;
    return rt;
  };
  const draw = (mat, rt) => { quad.material = mat; renderer.setRenderTarget(rt); renderer.render(scene, cam); };
  const sets = {};
  for (const name of Object.keys(MAT)) {
    if (names && !names.includes(name) && name !== 'painted') continue;
    const info = MAT_INFO[name];
    const mat = new THREE.ShaderMaterial({
      vertexShader: VS, fragmentShader: matShader(name),
      uniforms: { uOut: { value: 0 } },
      depthTest: false, depthWrite: false,
    });
    const maps = [target(), target(), target()];
    mat.uniforms.uOut.value = 0; draw(mat, maps[0]);
    mat.uniforms.uOut.value = 2; draw(mat, maps[2]);
    mat.uniforms.uOut.value = 1; draw(mat, heightRT);
    normalMat.uniforms.uH.value = heightRT.texture;
    normalMat.uniforms.uBump.value = info.bump * size / 512;
    draw(normalMat, maps[1]);
    mat.dispose();
    sets[name] = { map: maps[0].texture, normalMap: maps[1].texture, ormMap: maps[2].texture, tile: info.tile, targets: maps };
  }
  renderer.setRenderTarget(prevTarget);
  renderer.toneMapping = prevTone;
  normalMat.dispose();
  heightRT.dispose();
  quad.geometry.dispose();
  return sets;
}
