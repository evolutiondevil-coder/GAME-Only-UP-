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

export const BAKE_VS = /* glsl */`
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
// cells drawn out (n cells each way): x the height of the cell's own tilted face, y the distance to its edge, z its id, w to its middle
vec4 facet(vec2 uv, vec2 n) {
  vec2 p = uv * n, i = floor(p), f = fract(p);
  float a = 8.0, b = 8.0; vec2 mr = vec2(0.0), mi = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), r = g + h22(mod(i + g, n)) - f;
    float d = dot(r, r);
    if (d < a) { b = a; a = d; mr = r; mi = i + g; } else if (d < b) b = d;
  }
  vec2 t = h22(mod(mi, n) + 7.7) * 2.0 - 1.0;
  return vec4(dot(mr, t), sqrt(b) - sqrt(a), h21(mod(mi, n)), sqrt(a));
}
float lines(float x, float w) { float d = min(x, 1.0 - x); return smoothstep(0.0, w, d); }

struct S { vec3 a; float h; float r; float m; float k; };

S concrete(vec2 uv) {
  S s;
  float n1 = fbm(uv, 4.0, 6), n2 = fbm(uv + 0.37, 16.0, 4), sand = vnoise(uv * 210.0, vec2(210.0));
  // round bubbles left by the pour, of all sizes, gathered in places
  vec3 b1 = voronoi(uv, 26.0), b2 = voronoi(uv + 0.31, 61.0);
  float dense = smoothstep(0.4, 0.62, fbm(uv + 2.2, 5.0, 4));
  float R1 = 0.05 + 0.13 * fract(b1.z * 9.7), R2 = 0.1 + 0.16 * fract(b2.z * 7.3);
  float pores = smoothstep(R1, R1 * 0.55, b1.x) * step(0.86 - 0.2 * dense, b1.z), pores2 = smoothstep(R2, R2 * 0.5, b2.x) * step(0.9 - 0.22 * dense, b2.z);
  // the boards it was cast against
  float by = uv.y * 6.0, board = h21(vec2(mod(floor(by), 6.0), 2.0)), seam = 1.0 - smoothstep(0.0, 0.03, min(fract(by), 1.0 - fract(by)));
  float bg = fbm2(uv + board, vec2(3.0, 60.0), 4);
  vec4 v = facet(uv + 0.03 * vec2(n2, n1), vec2(3.0));
  float crack = (1.0 - smoothstep(0.0, 0.018, v.y)) * smoothstep(0.52, 0.64, fbm(uv + 1.7, 3.0, 4));
  float stain = smoothstep(0.48, 0.78, fbm(uv + 5.3, 2.0, 5));
  float drip = smoothstep(0.55, 0.9, fbm2(uv + 2.0, vec2(24.0, 2.0), 4)) * 0.6;
  s.a = vec3(0.315, 0.30, 0.275) * (0.72 + 0.46 * n1) * (0.93 + 0.14 * n2) * (0.93 + 0.14 * sand) * (0.94 + 0.12 * board) * (0.95 + 0.1 * bg);
  s.a = mix(s.a, s.a * vec3(0.72, 0.68, 0.62), max(stain * 0.6, drip * 0.5));
  s.a *= (1.0 - 0.55 * pores) * (1.0 - 0.4 * pores2) * (1.0 - 0.65 * crack) * (1.0 - 0.22 * seam);
  s.h = 0.5 + 0.18 * n1 + 0.07 * n2 + 0.05 * bg + 0.03 * sand - 0.22 * pores - 0.1 * pores2 - 0.3 * crack - 0.1 * seam + 0.04 * board;
  s.r = 0.86 + 0.08 * n2 - 0.1 * stain; s.m = 0.0; s.k = 0.0;
  return s;
}

S wood(vec2 uv) {
  S s;
  float rows = 5.0;
  float py = uv.y * rows, pi = floor(py), pf = fract(py);
  float off = h21(vec2(pi, 3.0));
  float px = uv.x * 2.0 + off, pj = mod(floor(px), 2.0), pxf = fract(px);
  float id = h21(vec2(pi, pj)), id2 = h21(vec2(pi, pj + 9.0));
  // one or two knots in a plank; the grain runs round them
  vec2 q = vec2(pxf * 1.2, pf * 0.48);                               // (metres)
  float push = 0.0, knot = 0.0, eye = 0.0;
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    vec2 c = vec2(0.15 + 0.9 * h21(vec2(pi + 3.0 * fk, pj + 21.0)), 0.1 + 0.28 * h21(vec2(pj + 5.0 * fk, pi + 33.0)));
    float on = step(0.45 + 0.2 * fk, h21(vec2(pi * 3.0 + fk, pj + 41.0))), r = 0.014 + 0.012 * h21(vec2(pi, pj + 51.0 + fk));
    vec2 d = q - c; float e = length(d * vec2(0.55, 1.0));
    push += on * sign(d.y) * r * 1.3 * exp(-abs(d.y) / (r * 3.0)) * exp(-d.x * d.x / (r * r * 14.0));
    knot = max(knot, on * smoothstep(r, r * 0.75, e)); eye = max(eye, on * smoothstep(r * 1.5, r, e));
  }
  float g = fbm2(vec2(uv.x, uv.y - push) + id * 7.0, vec2(2.0, 44.0), 5), fine = fbm2(vec2(uv.x, uv.y - push * 0.6) + id2, vec2(5.0, 150.0), 3);
  float arch = (pf * 0.48 - push - 0.24) * (3.0 + 5.0 * id) + 0.9 * (pxf - 0.5) * (pxf - 0.5) * (id2 - 0.3);      // the long arches of a sawn board
  float ringsL = 0.5 + 0.5 * sin((arch * 6.0 + g * 5.0 + id * 10.0) * 3.14159);
  vec3 c1 = mix(vec3(0.36, 0.215, 0.105), vec3(0.42, 0.29, 0.165), id2), c2 = vec3(0.175, 0.092, 0.042);
  vec3 tint = mix(vec3(0.92), vec3(1.12, 1.03, 0.9), id) * (0.8 + 0.36 * id2);
  s.a = mix(c2, c1, clamp(ringsL * 0.42 + g * 0.45 + fine * 0.35 - 0.08, 0.0, 1.0)) * tint;
  s.a = mix(s.a, vec3(0.085, 0.042, 0.02) * (0.8 + 0.6 * fine), max(knot * 0.9, eye * 0.45));
  float ex = min(pxf, 1.0 - pxf) * 1.2, ey = min(pf, 1.0 - pf) * 0.48;
  float gap = smoothstep(0.004, 0.011, ey) * smoothstep(0.003, 0.009, ex), bev = smoothstep(0.004, 0.03, min(ex, ey));
  // two nails at each end
  vec2 nq = vec2(ex - 0.045, abs(pf - 0.5) * 0.48 - 0.14); float nd = length(nq), nail = smoothstep(0.0085, 0.0065, nd), nring = smoothstep(0.02, 0.008, nd) * (1.0 - nail);
  // walked on: greyer and paler along the middle, small splits at the ends
  float wear = smoothstep(0.42, 0.75, fbm(uv + 2.3, 4.0, 5)) * bev;
  float split = smoothstep(0.62, 0.72, fbm2(uv + 6.0, vec2(6.0, 70.0), 3)) * smoothstep(0.34, 0.0, ex);
  s.a = mix(s.a, vec3(dot(s.a, vec3(0.4))) * vec3(1.06, 1.0, 0.92) + 0.035, wear * 0.38);
  s.a *= mix(0.72, 1.0, bev) * (1.0 - 0.5 * nring) * (1.0 - 0.6 * split);
  s.a = mix(s.a, vec3(0.2, 0.19, 0.18), nail);
  s.a *= mix(0.12, 1.0, gap);
  s.h = 0.55 + 0.08 * g + 0.05 * fine + 0.03 * ringsL + 0.1 * bev - (1.0 - gap) * 0.55 - knot * 0.04 - nail * 0.05 - split * 0.12;
  s.r = 0.62 + 0.2 * wear + 0.1 * fine - 0.2 * nail; s.m = nail * 0.7; s.k = 0.0;
  return s;
}

S painted(vec2 uv) {
  S s;
  float n = fbm(uv, 5.0, 7), n2 = fbm(uv + 4.0, 24.0, 4);
  // chips in the paint: the bare steel's edge, rust in the middle and running down
  float chip = n + 0.16 * (n2 - 0.5) - 0.025;
  float rust = smoothstep(0.665, 0.69, chip), rim = smoothstep(0.635, 0.66, chip) * (1.0 - rust), deep = smoothstep(0.69, 0.78, chip);
  float run = smoothstep(0.6, 0.95, fbm2(uv + 1.0, vec2(40.0, 2.0), 4)) * smoothstep(0.52, 0.66, fbm(uv + vec2(0.0, 0.06), 5.0, 4));
  float sc = smoothstep(0.885, 0.91, vnoise(uv * vec2(6.0, 130.0), vec2(6.0, 130.0))) * smoothstep(0.55, 0.7, fbm(uv + 8.0, 4.0, 3));
  float grime = smoothstep(0.45, 0.85, fbm(uv + 7.7, 2.0, 6)), peel = fbm(uv, 90.0, 2);
  vec3 rustC = mix(vec3(0.33, 0.13, 0.045), vec3(0.14, 0.055, 0.024), deep) * (0.65 + 0.7 * fbm(uv + 9.0, 40.0, 4));
  s.a = vec3(0.84) * (0.95 + 0.07 * fbm(uv, 24.0, 3)) * (1.0 - 0.24 * grime);
  s.a = mix(s.a, vec3(0.42, 0.24, 0.12), run * 0.45);
  s.k = 1.0 - run * 0.4; s.r = 0.36 + 0.1 * peel + 0.22 * grime; s.m = 0.0;
  float bare = max(sc, rim * 0.85);
  s.a = mix(s.a, vec3(0.52, 0.52, 0.53), bare); s.m = mix(s.m, 0.9, bare); s.r = mix(s.r, 0.36, bare); s.k = mix(s.k, 0.0, bare);
  s.a = mix(s.a, rustC, rust); s.r = mix(s.r, 0.9, rust); s.m = mix(s.m, 0.05, rust); s.k = mix(s.k, 0.0, rust);
  s.h = 0.5 + 0.012 * peel + 0.02 * n2 - rust * (0.05 - 0.07 * fbm(uv + 2.0, 50.0, 4)) - bare * 0.03;
  return s;
}

S corrugated(vec2 uv) {
  S s;
  float x = fract(uv.x * 14.0);
  float prof = smoothstep(0.08, 0.22, x) - smoothstep(0.58, 0.72, x);
  float streak = smoothstep(0.5, 0.9, vnoise(uv * vec2(56.0, 3.0), vec2(56.0, 3.0))) * smoothstep(0.42, 0.7, fbm(uv, 2.0, 4));
  float rust = smoothstep(0.62, 0.66, fbm(uv, 5.0, 7)), edge = smoothstep(0.59, 0.62, fbm(uv, 5.0, 7)) * (1.0 - rust);
  float dent = fbm(uv + 3.0, 2.0, 3), grime = fbm(uv + 6.0, 3.0, 5);
  // a row of screws, each with its stain
  vec2 sq = vec2((fract(uv.x * 7.0 + 0.3) - 0.5) / 7.0, fract(uv.y * 2.0) * 0.5 - 0.06); float sd = length(sq);
  float screw = smoothstep(0.0062, 0.005, sd), stain = smoothstep(0.012, 0.0, abs(sq.x)) * smoothstep(-0.005, -0.02, sq.y) * smoothstep(-0.2, -0.02, sq.y) * 0.5;
  vec3 rustC = vec3(0.28, 0.11, 0.04) * (0.65 + 0.7 * fbm(uv + 9.0, 32.0, 4));
  s.a = vec3(0.82) * (0.86 + 0.14 * prof) * (0.92 + 0.08 * fbm(uv, 16.0, 3)) * (1.0 - 0.25 * smoothstep(0.45, 0.8, grime));
  float ru = max(max(rust, streak * 0.55), stain);
  s.a = mix(s.a, rustC, ru); s.a = mix(s.a, vec3(0.5), edge * 0.7);
  s.k = 1.0 - max(ru, edge * 0.7);
  s.a = mix(s.a, vec3(0.45), screw); s.k *= 1.0 - screw;
  s.r = mix(0.44 + 0.2 * grime, 0.86, ru); s.m = screw * 0.8;
  s.h = prof * 0.55 + 0.25 * dent + rust * 0.04 + screw * 0.12;
  return s;
}

S diamond(vec2 uv) {
  S s;
  vec2 g = uv * 9.0, c = floor(g), f = fract(g) - 0.5;
  float alt = mod(c.x + c.y, 2.0);
  float ang = alt > 0.5 ? 0.785 : -0.785;
  vec2 rf = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * f;
  float d = length(rf * vec2(3.2, 1.0));
  float bump = 1.0 - smoothstep(0.24, 0.35, d), foot = smoothstep(0.5, 0.33, d) * (1.0 - bump);
  float grime = fbm(uv, 3.0, 6), fine = fbm(uv + 2.0, 40.0, 3);
  float sc = smoothstep(0.86, 0.9, vnoise(uv * vec2(9.0, 150.0) + uv.yx * 4.0, vec2(9.0, 150.0))) * smoothstep(0.4, 0.7, fbm(uv + 8.0, 5.0, 3));
  float rust = smoothstep(0.5, 0.9, fbm(uv + 6.0, 14.0, 5)) * foot;      // (only at the foot of the studs)
  s.a = vec3(0.50, 0.51, 0.53) * (0.72 + 0.34 * grime + 0.12 * fine) * (1.0 - 0.42 * foot) * (1.0 + 0.2 * bump);
  s.a = mix(s.a, vec3(0.27, 0.12, 0.05) * (0.7 + 0.6 * fine), rust * 0.65);
  s.a = mix(s.a, vec3(0.7), sc * 0.5);
  s.h = bump * 0.7 + grime * 0.06 + fine * 0.03 - sc * 0.03;
  s.r = mix(0.52, 0.26, bump) + 0.14 * grime + rust * 0.3 + 0.2 * foot;
  s.m = 0.72 - rust * 0.5; s.k = 0.0;
  return s;
}

S brick(vec2 uv) {
  S s;
  float rows = 16.0, cols = 6.0;
  vec2 w = uv + 0.0022 * vec2(vnoise(uv * 40.0, vec2(40.0)) - 0.5, vnoise(uv * 40.0 + 9.0, vec2(40.0)) - 0.5);
  float y = w.y * rows, ry = mod(floor(y), rows), fy = fract(y);
  float x = w.x * cols + 0.5 * mod(ry, 2.0), rx = mod(floor(x), cols), fx = fract(x);
  float id = h21(vec2(rx, ry)), id2 = h21(vec2(rx + 31.0, ry));
  float edge = min(min(fx, 1.0 - fx) * rows / cols * 0.5, min(fy, 1.0 - fy));
  float chip = fbm(uv, 32.0, 4), sand = vnoise(uv * 200.0, vec2(200.0));
  float m = smoothstep(0.05, 0.11, edge + 0.05 * (chip - 0.5)), bev = smoothstep(0.06, 0.2, edge);
  vec3 bc = mix(vec3(0.30, 0.095, 0.055), vec3(0.41, 0.185, 0.095), id);
  bc = mix(bc, vec3(0.17, 0.08, 0.062), step(0.88, id)); bc = mix(bc, vec3(0.46, 0.27, 0.165), step(0.92, id2));
  bc *= (0.72 + 0.4 * fbm(uv + id, 24.0, 5)) * (0.86 + 0.28 * sand) * (0.82 + 0.18 * bev);
  float pit = smoothstep(0.72, 0.8, vnoise(uv * 90.0 + id, vec2(90.0)));
  bc *= 1.0 - 0.35 * pit;
  // white bloom and soot on the wall
  float soot = smoothstep(0.5, 0.85, fbm(uv + 4.4, 2.0, 5)), salt = smoothstep(0.6, 0.85, fbm(uv + 8.4, 3.0, 5));
  bc = mix(bc * (1.0 - 0.3 * soot), vec3(0.5, 0.45, 0.4), salt * 0.2);
  vec3 mortar = vec3(0.40, 0.375, 0.335) * (0.7 + 0.45 * chip) * (0.88 + 0.24 * sand) * (1.0 - 0.25 * soot);
  s.a = mix(mortar, bc, m);
  s.h = mix(0.16 + 0.1 * chip, 0.58 + 0.14 * bev + 0.1 * chip + 0.05 * id2 - 0.14 * pit, m);
  s.r = mix(0.95, 0.84, m); s.m = 0.0; s.k = 0.0;
  return s;
}

S stone(vec2 uv) {
  S s;
  vec2 w = uv + 0.022 * vec2(fbm(uv, 8.0, 4) - 0.5, fbm(uv + 3.0, 8.0, 4) - 0.5);
  float rows = 3.0, y = w.y * rows, ry = mod(floor(y), rows), fy = fract(y);
  float x = w.x * 2.0 + 0.5 * mod(ry, 2.0), rx = mod(floor(x), 2.0), fx = fract(x);
  float id = h21(vec2(rx, ry + 2.0));
  float edge = min(min(fx, 1.0 - fx) * 1.5, min(fy, 1.0 - fy));
  float n = fbm(uv + id * 3.0, 6.0, 6), n2 = fbm(uv + 1.9, 30.0, 4), sand = vnoise(uv * 190.0, vec2(190.0));
  float m = smoothstep(0.012, 0.04, edge + 0.03 * (n2 - 0.5)), bev = smoothstep(0.02, 0.1, edge);
  // hewn with a chisel: small flat faces; a few round holes and hairline cracks
  vec4 ch = facet(w + 0.03 * n + id * 0.5, vec2(16.0, 19.0)), ck = facet(w + 0.4, vec2(5.0, 6.0));
  vec3 b = voronoi(uv, 38.0); float R = 0.1 + 0.16 * fract(b.z * 7.7), pits = smoothstep(R, R * 0.5, b.x) * step(0.72, b.z);
  float crack = (1.0 - smoothstep(0.0, 0.035, ck.y)) * smoothstep(0.55, 0.68, fbm(uv + 6.6, 4.0, 4));
  float moss = smoothstep(0.52, 0.7, fbm(uv + 9.0, 4.0, 6) + 0.12 * (1.0 - bev)) * (0.55 + 0.45 * smoothstep(0.5, 1.0, fy));
  vec3 sc = mix(vec3(0.41, 0.385, 0.335), vec3(0.51, 0.475, 0.41), id) * (0.66 + 0.42 * n + 0.16 * n2) * (0.9 + 0.2 * sand) * (0.93 + 0.14 * (ch.z - 0.5));
  sc *= (0.78 + 0.22 * bev) * (1.0 - 0.45 * pits) * (1.0 - 0.55 * crack);
  s.a = mix(vec3(0.115, 0.102, 0.085) * (0.7 + 0.6 * n2), sc, m);
  s.a = mix(s.a, mix(vec3(0.09, 0.135, 0.04), vec3(0.16, 0.2, 0.07), n2) * (0.7 + 0.6 * sand), moss * 0.62);
  s.h = mix(0.08 + 0.08 * n2, 0.5 + 0.2 * n + 0.07 * n2 + 0.09 * ch.x + 0.1 * bev - 0.16 * pits - 0.22 * crack, m) + moss * 0.05;
  s.r = 0.9 - 0.06 * n; s.m = 0.0; s.k = 0.0;
  return s;
}

S marble(vec2 uv) {
  S s;
  vec2 t = uv * 2.0, tc = mod(floor(t), 2.0), tf = fract(t);
  float id = h21(tc + 3.0), flip = mod(tc.x + tc.y, 2.0);
  vec2 q = uv + 0.16 * vec2(fbm(uv, 3.0, 6), fbm(uv + 5.0, 3.0, 6)) + id * 0.37;
  float v = abs(sin((q.x * 2.0 + q.y) * 6.2831853 + fbm(uv + id, 4.0, 7) * 8.0));
  float thick = 0.03 + 0.1 * fbm(uv + 2.6, 5.0, 3), vein = 1.0 - smoothstep(0.0, thick, v), halo = 1.0 - smoothstep(0.0, 0.45, v);
  float v2 = 1.0 - smoothstep(0.0, 0.035, abs(sin((q.y * 3.0 - q.x) * 6.2831853 + fbm(uv + 2.0 + id, 6.0, 6) * 10.0)));
  float gold = 1.0 - smoothstep(0.0, 0.022, abs(sin((q.x - q.y * 2.0) * 6.2831853 + fbm(uv + 7.0 + id, 5.0, 6) * 9.0)));
  float grout = lines(tf.x, 0.006) * lines(tf.y, 0.006);
  s.a = mix(vec3(0.80, 0.785, 0.755), vec3(0.72, 0.715, 0.70), flip) * (0.9 + 0.14 * fbm(uv, 6.0, 6));
  s.a = mix(s.a, vec3(0.52, 0.52, 0.53), halo * 0.3);
  s.a = mix(s.a, vec3(0.27, 0.28, 0.31), vein * 0.72 + v2 * 0.3 * (1.0 - vein));
  s.a = mix(s.a, vec3(0.62, 0.45, 0.22), gold * 0.45 * halo);
  s.a *= mix(0.5, 1.0, grout);
  s.h = 0.5 - (1.0 - grout) * 0.4;
  s.r = 0.12 + 0.08 * vein + (1.0 - grout) * 0.5 + 0.06 * fbm(uv + 1.0, 8.0, 3); s.m = 0.0; s.k = 0.0;
  return s;
}

S ice(vec2 uv) {
  S s;
  vec2 w = uv + 0.03 * vec2(fbm(uv, 6.0, 4) - 0.5, fbm(uv + 0.5, 6.0, 4) - 0.5);
  vec4 v1 = facet(w, vec2(4.0)), v2 = facet(w + 0.5, vec2(9.0)), v3 = facet(w + 0.2, vec2(5.0));
  float g1 = smoothstep(0.35, 0.6, fbm(uv + 3.0, 4.0, 4));
  float cr = (1.0 - smoothstep(0.0, 0.03, v1.y)) + 0.5 * (1.0 - smoothstep(0.0, 0.03, v2.y)) * g1;
  float deep = (1.0 - smoothstep(0.0, 0.22, v3.y)) * 0.35;                // broad milky sheets under the surface
  float frost = smoothstep(0.5, 0.78, fbm(uv, 4.0, 7) + 0.08 * (vnoise(uv * 120.0, vec2(120.0)) - 0.5));
  vec3 b = voronoi(uv, 44.0); float R = 0.08 + 0.16 * fract(b.z * 9.0), bub = smoothstep(R, R * 0.6, b.x) * step(0.7, b.z);
  s.a = mix(vec3(0.17, 0.40, 0.55), vec3(0.50, 0.74, 0.84), fbm(uv + 1.0, 3.0, 6));
  s.a = mix(s.a, vec3(0.70, 0.86, 0.92), deep + bub * 0.5);
  s.a = mix(s.a, vec3(0.86, 0.91, 0.95), frost * 0.75);
  s.a = mix(s.a, vec3(0.93, 0.97, 1.0), clamp(cr, 0.0, 1.0) * 0.7);
  s.h = 0.5 + 0.05 * fbm(uv, 16.0, 4) + 0.05 * v1.x - 0.16 * cr + 0.1 * frost;
  s.r = mix(0.05, 0.6, frost) + cr * 0.25; s.m = 0.0; s.k = 0.0;
  return s;
}

S snow(vec2 uv) {
  S s;
  float n = fbm(uv, 4.0, 6), n2 = fbm(uv + 3.0, 32.0, 4), drift = fbm2(uv + 0.05 * n, vec2(3.0, 12.0), 5);
  float sparkle = smoothstep(0.93, 0.97, vnoise(uv * 220.0, vec2(220.0))), grain = vnoise(uv * 160.0 + 3.0, vec2(160.0));
  float hollow = smoothstep(0.55, 0.3, drift * 0.6 + n * 0.4);
  s.a = mix(vec3(0.83, 0.86, 0.90), vec3(0.62, 0.72, 0.86), hollow * 0.55) * (0.95 + 0.07 * grain) + sparkle * 0.15;
  s.h = 0.35 * n + 0.35 * drift + 0.12 * n2 + 0.04 * grain;
  s.r = 0.8 - sparkle * 0.55; s.m = 0.0; s.k = 0.0;
  return s;
}

S asphalt(vec2 uv) {
  S s;
  float n = fbm(uv, 8.0, 5), tone = fbm(uv + 1.0, 3.0, 5);
  vec4 g1 = facet(uv, vec2(120.0)), g2 = facet(uv + 0.3, vec2(74.0));
  float st1 = smoothstep(0.05, 0.3, g1.y) * step(0.45, g1.z), st2 = smoothstep(0.05, 0.3, g2.y) * step(0.7, g2.z);
  vec4 v = facet(uv + 0.02 * vec2(n, tone), vec2(3.0)), v2 = facet(uv + 0.015 * vec2(tone, n) + 0.5, vec2(17.0));
  float crackA = smoothstep(0.52, 0.66, fbm(uv + 4.0, 2.0, 5)), crack = max((1.0 - smoothstep(0.0, 0.012, v.y)) * crackA, (1.0 - smoothstep(0.0, 0.06, v2.y)) * smoothstep(0.66, 0.74, fbm(uv + 4.0, 2.0, 5)));
  float patchM = smoothstep(0.6, 0.615, fbm(uv + 7.0, 2.0, 5)), oil = smoothstep(0.7, 0.85, fbm(uv + 11.0, 4.0, 5));
  s.a = vec3(0.066, 0.066, 0.07) * (0.7 + 0.6 * tone) * (0.85 + 0.3 * n);
  s.a += vec3(0.06, 0.058, 0.055) * st1 * (0.3 + g1.z) + vec3(0.05, 0.047, 0.042) * st2;
  s.a = mix(s.a, vec3(0.034) + 0.02 * st1, patchM * 0.75);
  s.a *= (1.0 - crack * 0.7) * (1.0 - oil * 0.45);
  s.h = 0.5 + 0.14 * st1 + 0.14 * st2 - 0.4 * crack + 0.05 * patchM;
  s.r = 0.9 - patchM * 0.1 - oil * 0.35; s.m = 0.0; s.k = 0.0;
  return s;
}

S pavers(vec2 uv) {
  S s;
  vec2 g = uv * 6.0, c = mod(floor(g), 6.0), f = fract(g);
  float id = h21(c + 4.0), id2 = h21(c + 14.0), n = fbm(uv + id, 12.0, 5), sand = vnoise(uv * 180.0, vec2(180.0)), chip = fbm(uv + 2.0, 30.0, 3);
  float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) + 0.05 * (chip - 0.5);
  float m = smoothstep(0.02, 0.055, e), bev = smoothstep(0.03, 0.14, e);
  vec3 pc = mix(vec3(0.115, 0.12, 0.128), vec3(0.20, 0.195, 0.188), id) * (0.75 + 0.5 * n) * (0.88 + 0.24 * sand);
  pc = mix(pc, pc * vec3(1.15, 1.0, 0.85), id2) * (0.8 + 0.2 * bev) * (1.0 + 0.25 * smoothstep(0.03, 0.08, e) * (1.0 - smoothstep(0.08, 0.15, e)));
  // moss and sand in the joints
  float moss = smoothstep(0.5, 0.7, fbm(uv + 7.0, 4.0, 5));
  s.a = mix(mix(vec3(0.075, 0.066, 0.05), vec3(0.055, 0.085, 0.026), moss) * (0.7 + 0.6 * sand), pc, m);
  s.h = mix(0.1 + 0.05 * sand, 0.5 + 0.1 * n + 0.12 * bev + 0.08 * (id2 - 0.5), m);
  s.r = 0.84 + 0.06 * n; s.m = 0.0; s.k = 0.0;
  return s;
}

S rubber(vec2 uv) {
  S s;
  float n = fbm(uv, 32.0, 4);
  // small round studs
  vec2 f = fract(uv * 16.0) - 0.5; float st = smoothstep(0.32, 0.24, length(f));
  float dust = smoothstep(0.45, 0.8, fbm(uv + 3.0, 4.0, 5));
  s.a = vec3(0.028) * (0.85 + 0.3 * n) + vec3(0.028, 0.026, 0.023) * dust * (1.0 - 0.6 * st) + 0.008 * st;
  s.h = n * 0.12 + 0.45 * st; s.r = 0.9 - 0.16 * st; s.m = 0.0; s.k = 0.0;
  return s;
}

S hazard(vec2 uv) {
  S s;
  float d = fract((uv.x + uv.y) * 4.0), st = smoothstep(0.49, 0.51, d) * (1.0 - smoothstep(0.985, 1.0, d));
  float w = fbm(uv, 6.0, 7) + 0.14 * (fbm(uv + 3.0, 40.0, 3) - 0.5) - 0.045, wear = smoothstep(0.66, 0.69, w), rim = smoothstep(0.62, 0.66, w) * (1.0 - wear), grime = smoothstep(0.4, 0.8, fbm(uv + 5.0, 3.0, 5));
  float sc = smoothstep(0.88, 0.91, vnoise(uv * vec2(120.0, 7.0), vec2(120.0, 7.0))) * smoothstep(0.5, 0.7, fbm(uv + 8.0, 4.0, 3));
  s.a = mix(vec3(0.026), vec3(0.80, 0.55, 0.03), st) * (0.92 + 0.12 * fbm(uv, 30.0, 3)) * (1.0 - 0.3 * grime);
  float bare = max(rim * 0.8, sc * 0.8);
  s.a = mix(s.a, vec3(0.5, 0.5, 0.52), bare);
  s.a = mix(s.a, vec3(0.24, 0.12, 0.055) * (0.7 + 0.6 * fbm(uv, 40.0, 3)), wear * 0.85);
  s.h = 0.5 - wear * 0.06 - bare * 0.03; s.r = mix(0.42 + 0.2 * grime, 0.8, wear); s.m = bare * 0.9; s.k = 0.0;
  return s;
}

S glassFacade(vec2 uv) {
  S s;
  float cols = 3.0, cx = fract(uv.x * cols), cid = floor(uv.x * cols), fy = uv.y;
  float spandrel = 1.0 - smoothstep(0.255, 0.26, fy), n = fbm(uv, 5.0, 5);
  // mullions, the thin transom, a dark gasket along each pane
  float ex = min(cx, 1.0 - cx) * 2.0, ey = min(min(fy, 1.0 - fy), abs(fy - 0.258)) * 3.6;
  float mul = smoothstep(0.045, 0.052, ex) * smoothstep(0.035, 0.042, ey), gas = smoothstep(0.052, 0.075, min(ex, ey + 0.012));
  s.a = mix(vec3(0.05, 0.065, 0.08), vec3(0.15, 0.162, 0.175) * (0.85 + 0.3 * n), spandrel) * mix(0.35, 1.0, gas);
  s.a = mix(vec3(0.42, 0.435, 0.45) * (0.85 + 0.25 * n), s.a, mul);
  s.m = mix(0.9, mix(0.0, 0.5, spandrel), mul);
  s.r = mix(0.34, mix(0.05, 0.38, spandrel), mul);
  s.h = mix(0.85, 0.3, mul) - 0.06 * (1.0 - gas) * mul; s.k = mul * (1.0 - spandrel) * gas;
  return s;
}

S brickFacade(vec2 uv) {
  S s = brick(uv * vec2(2.5, 1.6));
  // (metres in one bay: 2.5 wide, 3.2 high)
  vec2 c = vec2(fract(uv.x * 2.0) * 2.5, uv.y * 3.2), q = abs(c - vec2(1.25, 1.84)) - vec2(0.62, 0.82);
  float out1 = max(q.x, q.y), frame = 1.0 - smoothstep(0.0, 0.008, out1), glass = 1.0 - smoothstep(-0.092, -0.084, out1);
  float bar = 1.0 - smoothstep(0.022, 0.028, min(abs(c.x - 1.25), abs(c.y - 2.18)));
  glass *= 1.0 - bar;
  // the lintel: a row of bricks on end, a key stone; the sill, with soot under it
  float lin = step(abs(c.x - 1.25), 0.78) * step(2.68, c.y) * step(c.y, 2.93), lj = smoothstep(0.004, 0.012, abs(fract(c.x / 0.078) - 0.5) * 0.078 - 0.0) ;
  float key = step(abs(c.x - 1.25), 0.12) * step(2.66, c.y) * step(c.y, 2.98);
  float sill = step(abs(c.x - 1.25), 0.78) * step(0.9, c.y) * step(c.y, 1.03);
  float run = step(abs(c.x - 1.25), 0.72) * smoothstep(0.1, 0.9, c.y) * step(c.y, 0.9) * smoothstep(0.35, 0.8, fbm2(uv, vec2(60.0, 2.0), 3));
  float n = fbm(uv + 4.0, 12.0, 4);
  // a band of stone at each floor
  float band = smoothstep(3.06, 3.065, c.y) + 1.0 - smoothstep(0.075, 0.08, c.y);
  s.a *= 1.0 - 0.35 * run;
  s.a = mix(s.a, vec3(0.34, 0.12, 0.07) * (0.75 + 0.5 * n) * mix(0.55, 1.0, lj), lin);
  vec3 pale = vec3(0.52, 0.49, 0.43) * (0.78 + 0.35 * n);
  s.a = mix(s.a, pale, clamp(max(max(key, sill), band), 0.0, 1.0));
  s.h = mix(s.h, 0.9, clamp(max(max(key, sill), band), 0.0, 1.0)) + lin * 0.08;
  s.a = mix(s.a, vec3(0.70, 0.69, 0.65) * (0.85 + 0.2 * n), frame); s.h = mix(s.h, 0.55, frame); s.r = mix(s.r, 0.55, frame);
  s.a = mix(s.a, vec3(0.05, 0.06, 0.07), glass); s.h = mix(s.h, 0.25, glass); s.r = mix(s.r, 0.06, glass); s.m = 0.0;
  s.k = glass;
  return s;
}

S panelFacade(vec2 uv) {
  S s = concrete(uv * vec2(2.0, 1.0));
  s.a *= vec3(1.16, 1.08, 0.97);
  // (metres in one bay: 3 wide, 2.9 high)
  vec2 c = vec2(fract(uv.x * 2.0) * 3.0, uv.y * 2.9), q = abs(c - vec2(1.5, 1.6)) - vec2(0.9, 0.8);
  float sd = min(min(c.x, 3.0 - c.x), min(c.y, 2.9 - c.y)), seam = 1.0 - smoothstep(0.012, 0.02, sd), bev = 1.0 - smoothstep(0.02, 0.05, sd);
  float o = max(q.x, q.y), rec = 1.0 - smoothstep(0.03, 0.05, o), frame = 1.0 - smoothstep(-0.006, 0.002, o), glass = 1.0 - smoothstep(-0.084, -0.076, o);
  float bar = 1.0 - smoothstep(0.026, 0.034, abs(c.x - 1.9));
  glass *= 1.0 - bar;
  float sill = step(abs(c.x - 1.5), 0.98) * step(0.72, c.y) * step(c.y, 0.8);
  float streak = step(abs(c.x - 1.5), 0.95) * step(c.y, 0.72) * smoothstep(0.0, 0.72, c.y) * smoothstep(0.3, 0.8, fbm2(uv, vec2(60.0, 2.0), 3));
  s.a *= (1.0 - seam * 0.6) * (1.0 - bev * 0.12) * (1.0 - streak * 0.4) * (1.0 - 0.35 * rec * (1.0 - frame));
  s.a = mix(s.a, vec3(0.42, 0.42, 0.41), sill);
  s.a = mix(s.a, vec3(0.66, 0.66, 0.64), frame);
  s.a = mix(s.a, vec3(0.05, 0.06, 0.07), glass);
  s.r = mix(mix(s.r, 0.5, frame), 0.06, glass); s.m = 0.0;
  s.h = s.h * 0.4 + 0.45 - seam * 0.3 - bev * 0.06 - rec * 0.14 + frame * 0.06 - glass * 0.14 + sill * 0.25;
  s.k = glass;
  return s;
}

S grass(vec2 uv) {
  S s;
  // blades lying over one another, each layer of them a little higher than the last
  float n = fbm(uv, 4.0, 5), dry = smoothstep(0.5, 0.8, fbm(uv + 3.3, 3.0, 5));
  vec3 soil = vec3(0.085, 0.075, 0.04) * (0.7 + 0.6 * vnoise(uv * 90.0, vec2(90.0)));
  s.a = mix(soil, vec3(0.05, 0.085, 0.022), 0.72); s.h = 0.12 * n;
  for (int l = 0; l < 9; l++) {
    float fl = float(l), N = 26.0 + 3.0 * mod(fl, 3.0);
    vec2 p = uv * N + fl * 0.37, i0 = floor(p), f0 = fract(p);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y)), c = mod(i0 + g, N) + fl * 31.0;
      vec2 r = h22(c), q = f0 - g - r;
      float a = h21(c + 5.7) * 6.2831853, L = 0.9 + 0.75 * h21(c + 9.1);
      vec2 dir = vec2(cos(a), sin(a)), nrm = vec2(-dir.y, dir.x);
      float t = clamp(dot(q, dir) / L, 0.0, 1.0);
      float bend = (h21(c + 2.3) - 0.5) * 0.5;
      float d = abs(dot(q, nrm) - bend * t * t) + max(0.0, -dot(q, dir)) + max(0.0, dot(q, dir) - L);
      float w = 0.1 * (1.0 - 0.75 * t);
      float k = smoothstep(w, w * 0.45, d);
      float id = h21(c + 13.0), top = 0.2 + 0.07 * fl + 0.25 * t;
      k *= step(s.h, top);
      vec3 bc = mix(vec3(0.075, 0.135, 0.028), vec3(0.17, 0.255, 0.058), 0.25 * n + 0.45 * id + 0.12 * fl / 9.0 + 0.22 * t);
      bc = mix(bc, vec3(0.30, 0.255, 0.105), step(0.86 - dry * 0.3, id) * 0.8);
      bc *= 0.62 + 0.5 * t + 0.16 * smoothstep(0.0, w, dot(q, nrm) - bend * t * t);
      s.a = mix(s.a, bc, k); s.h = mix(s.h, top, k);
    }
  }
  s.a *= 0.82 + 0.4 * n;
  s.a = mix(s.a, s.a * vec3(1.3, 1.08, 0.75), dry * 0.55);
  s.r = 0.9; s.m = 0.0; s.k = clamp(s.h, 0.0, 1.0);
  return s;
}

// natural rock: weathered, with cracks and patches of lichen
S rock(vec2 uv) {
  S s;
  float n1 = fbm(uv, 3.0, 6), n2 = fbm(uv + 2.7, 9.0, 5), n3 = fbm(uv + 5.1, 32.0, 4), grain = vnoise(uv * 170.0, vec2(170.0));
  // broken faces, big ones chipped into small ones, each tilted its own way
  vec2 w = uv + 0.05 * vec2(fbm(uv, 5.0, 5) - 0.5, fbm(uv + 0.5, 5.0, 5) - 0.5);
  vec4 f1 = facet(w, vec2(3.0, 5.0)), f2 = facet(w + 0.21, vec2(8.0, 12.0)), f3 = facet(w + 0.47, vec2(21.0, 29.0));
  float gate = smoothstep(0.35, 0.6, fbm(uv + 9.0, 3.0, 4));
  float crack = (1.0 - smoothstep(0.0, 0.05, f1.y)) * gate, crack2 = (1.0 - smoothstep(0.0, 0.07, f2.y)) * smoothstep(0.5, 0.75, n2);
  float relief = 0.5 + 0.26 * f1.x + 0.13 * f2.x + 0.05 * f3.x + 0.12 * (f1.z - 0.5);
  float hh = relief + 0.3 * (n1 - 0.5) + 0.16 * (n2 - 0.5) + 0.09 * (n3 - 0.5);
  vec3 c1 = vec3(0.42, 0.40, 0.365), c2 = vec3(0.20, 0.193, 0.182), c3 = vec3(0.50, 0.45, 0.375);
  s.a = mix(c2, c1, clamp((hh - 0.5) * 1.5 + 0.55 + 0.25 * (f2.z - 0.5), 0.0, 1.0));
  s.a = mix(s.a, c3, smoothstep(0.5, 0.75, fbm(uv + 6.1, 5.0, 5)) * 0.45);
  s.a *= (0.74 + 0.42 * n3) * (0.88 + 0.24 * grain);
  float lichen = smoothstep(0.58, 0.64, fbm(uv + 3.3, 9.0, 6)) * (0.5 + 0.5 * n3);
  s.a = mix(s.a, vec3(0.45, 0.455, 0.31), lichen * 0.4);
  s.a *= 1.0 - 0.6 * crack - 0.35 * crack2;
  s.h = hh - 0.16 * crack - 0.07 * crack2 + 0.015 * grain;
  s.r = 0.82 + 0.1 * n3 - 0.06 * lichen; s.m = 0.0; s.k = clamp(s.h, 0.0, 1.0);
  return s;
}

// tree bark: deep furrows running along v, some moss
S bark(vec2 uv) {
  S s;
  // plates drawn out along the trunk, no two alike, deep furrows between them
  vec2 w = uv + vec2(0.03 * (fbm2(uv, vec2(7.0, 4.0), 5) - 0.5), 0.05 * (fbm2(uv + 0.5, vec2(9.0, 5.0), 4) - 0.5));
  vec4 f = facet(w, vec2(11.0, 3.0)), g = facet(w + 0.37, vec2(26.0, 7.0));
  float jag = fbm2(uv + 3.0, vec2(48.0, 16.0), 4), fib = fbm2(uv + vec2(jag * 0.01, 0.0), vec2(90.0, 6.0), 4), n = fbm(uv + 1.3, 20.0, 4);
  float plate = smoothstep(0.03, 0.3, f.y + 0.16 * (jag - 0.5)), chip = smoothstep(0.0, 0.22, g.y + 0.1 * (jag - 0.5));
  vec3 c1 = mix(vec3(0.235, 0.165, 0.108), vec3(0.31, 0.25, 0.185), f.z), c2 = vec3(0.055, 0.037, 0.024);
  s.a = mix(c2, c1 * (0.5 + 0.8 * fib) * (0.72 + 0.28 * chip), plate) * (0.8 + 0.4 * n);
  float moss = smoothstep(0.56, 0.72, fbm(uv + 7.0, 4.0, 5)) * (0.4 + 0.6 * plate);
  s.a = mix(s.a, vec3(0.095, 0.14, 0.042) * (0.7 + 0.6 * n), moss * 0.55);
  s.h = 0.15 + (0.42 + 0.12 * f.z) * plate + 0.1 * chip * plate + 0.2 * fib * plate + 0.08 * n + 0.04 * moss;
  s.r = 0.92; s.m = 0.0; s.k = 0.0;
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
  float n1 = fbm(uv, 4.0, 6), n2 = fbm(uv + 3.1, 20.0, 5), grain = vnoise(uv * 200.0, vec2(200.0)), n3 = fbm(uv + 8.8, 9.0, 4);
  vec3 c1 = vec3(0.29, 0.225, 0.15), c2 = vec3(0.135, 0.098, 0.064);
  s.a = mix(c2, c1, clamp(n1 * 0.75 + n2 * 0.65 - 0.2, 0.0, 1.0)) * (0.8 + 0.4 * grain);
  s.h = 0.22 + 0.3 * n1 + 0.2 * n2 + 0.04 * grain;
  s.r = 0.95;
  // stones in three sizes, uneven, half sunk in the earth, gathered in patches
  vec2 w = uv + 0.012 * vec2(fbm(uv, 24.0, 3) - 0.5, fbm(uv + 0.5, 24.0, 3) - 0.5);
  for (int l = 0; l < 3; l++) {
    float fl = float(l), N = l == 0 ? 44.0 : l == 1 ? 23.0 : 11.0;
    vec4 f = facet(w + 0.13 * fl, vec2(N, N * 1.25 - 0.25 * mod(N, 4.0)));
    float id = fract(f.z * 17.3), on = step(l == 0 ? 0.5 : l == 1 ? 0.66 : 0.84, f.z + (n3 - 0.5) * 0.9);
    float R = 0.28 + 0.2 * id, k = min(R - f.w, f.y * 0.8);     // (round, cut flat where a neighbour is near)
    float in1 = smoothstep(0.0, 0.05, k) * on, foot = smoothstep(-0.14, 0.0, k) * on * (1.0 - in1), dome = smoothstep(0.0, 0.22, k);
    vec3 pc = mix(vec3(0.30, 0.285, 0.262), mix(vec3(0.40, 0.35, 0.285), vec3(0.20, 0.172, 0.152), id), step(0.4, fract(id * 7.0)));
    s.a *= 1.0 - 0.5 * foot;
    s.a = mix(s.a, pc * (0.6 + 0.45 * dome + 0.25 * f.x) * (0.78 + 0.44 * n2), in1);
    s.h = mix(s.h, 0.36 + (0.1 + 0.1 * fl) * dome + 0.08 * f.x, in1);
    s.r = mix(s.r, 0.82, in1);
  }
  s.m = 0.0; s.k = clamp(s.h, 0.0, 1.0);
  return s;
}

`;

// the functions of the library by name, and the ones a material calls
export const FN = {};
for (const m of LIB.matchAll(/^S (\w+)\(vec2 uv\) \{[\s\S]*?^\}$/gm)) FN[m[1]] = m[0];
export const HEAD = LIB.slice(0, LIB.indexOf('\nS concrete(vec2 uv) {'));
export const DEPS = { brickFacade: ['brick'], panelFacade: ['concrete'] };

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
    vertexShader: BAKE_VS, fragmentShader: NORMAL_FS,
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
      vertexShader: BAKE_VS, fragmentShader: matShader(name),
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
