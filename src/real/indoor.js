// What the maps inside a building share (the giant's house, the titan's gym):
//   bakeIndoor: their floors and walls, baked on the GPU at start-up (no
//     files): a picture with the roughness in its alpha, and a normal map with
//     the shadow of the grooves in its blue;
//   indoor(material, ...): put into a material's own shader, so there is no
//     extra pass: the fine grain of what each thing is made of (threads, brushed
//     steel, orange peel, pebbled rubber...), the dark of the corners of a room,
//     and the sun that falls through the windows on the floor and the walls.
import * as THREE from 'three';
import { HEAD, FN, DEPS, BAKE_VS } from './textures.js';
import { fxTexture } from './fxTextures.js';

// ------------------------------------------------------------------ the baked sets
// each: S name(vec2 uv): a colour, h height, r roughness (uA, uB, uC: the colours asked for)
const FUN = {
  // boards in a chevron: two columns that lean against each other
  chevron: /* glsl */`
S chevron(vec2 uv) {
  S s; float cols = 4.0, rows = 16.0;
  float cx = uv.x * cols, ci = floor(cx), fx = fract(cx), up = mod(ci, 2.0);
  float along = up > 0.5 ? fx : 1.0 - fx, y = uv.y * rows + along * rows / cols * 0.9, ri = floor(y), fy = fract(y);
  float id = h21(vec2(mod(ri, rows), ci + 3.0)), id2 = h21(vec2(mod(ri, rows) + 37.0, ci));
  // the grain runs along each board
  vec2 q = vec2(along * 0.35 + id, (mod(ri, rows) + fy) / rows);
  float g = fbm2(q + id * 3.0, vec2(3.0, 90.0), 4), f = fbm2(q + id2, vec2(8.0, 320.0), 3), ring = 0.5 + 0.5 * sin((fy * (1.5 + 2.0 * id) + g * 2.6 + along * 0.6 * id2) * 6.283);
  s.a = mix(uA, uB, clamp(ring * 0.4 + g * 0.55 + f * 0.25 - 0.1, 0.0, 1.0)) * (0.74 + 0.5 * id) * mix(vec3(1.0), vec3(1.08, 0.98, 0.86), id2);
  float ex = min(fx, 1.0 - fx) * rows / cols, ey = min(fy, 1.0 - fy), e = min(ex, ey), gap = smoothstep(0.02, 0.06, e);
  s.a *= mix(0.22, 1.0, gap) * (0.9 + 0.1 * smoothstep(0.05, 0.2, e));
  s.h = 0.5 + 0.035 * g + 0.02 * f + 0.05 * (id - 0.5) - 0.3 * (1.0 - gap);
  s.r = 0.3 + 0.14 * f + 0.12 * fbm(uv + 0.4, 5.0, 4) + 0.4 * (1.0 - gap); s.m = 0.0; s.k = 0.0; return s;
}`,
  // straight strips of a sports floor, lacquered
  strips: /* glsl */`
S strips(vec2 uv) {
  S s; float rows = 14.0, y = uv.y * rows, ri = floor(y), fy = fract(y), off = h21(vec2(ri, 5.0)), x = uv.x * 3.0 + off * 3.0, ci = floor(x), fx = fract(x);
  float id = h21(vec2(ri, mod(ci, 3.0) + 9.0)), id2 = h21(vec2(ri + 41.0, mod(ci, 3.0)));
  float g = fbm2(vec2(uv.x + id, uv.y), vec2(3.0, 80.0), 4), f = fbm2(uv + id2, vec2(10.0, 300.0), 3), ring = 0.5 + 0.5 * sin((fy * (1.2 + 2.4 * id) + g * 2.4) * 6.283);
  s.a = mix(uA, uB, clamp(ring * 0.35 + g * 0.5 + f * 0.25 - 0.1, 0.0, 1.0)) * (0.82 + 0.32 * id) * mix(vec3(1.0), vec3(1.07, 0.98, 0.88), id2);
  float e = min(min(fy, 1.0 - fy), min(fx, 1.0 - fx) * 4.5), gap = smoothstep(0.012, 0.045, e);
  s.a *= mix(0.35, 1.0, gap); s.h = 0.5 + 0.02 * g - 0.22 * (1.0 - gap) + 0.02 * id;
  s.r = 0.2 + 0.08 * f + 0.16 * smoothstep(0.45, 0.7, fbm(uv + 0.2, 4.0, 5)) + 0.4 * (1.0 - gap); s.m = 0.0; s.k = 0.0; return s;
}`,
  // big polished tiles, light and dark in turn, veined
  checker: /* glsl */`
S checker(vec2 uv) {
  S s; vec2 g = uv * 4.0, c = floor(g), f = fract(g); float dark = mod(c.x + c.y, 2.0), id = h21(c + 2.0);
  vec2 q = fract(uv + vec2(id, id * 1.7)); vec2 w = q + 0.12 * vec2(fbm(q, 4.0, 5), fbm(q + 0.5, 4.0, 5));
  float v1 = 1.0 - smoothstep(0.0, 0.05, abs(fbm(w, 5.0, 6) - 0.5)), v2 = 1.0 - smoothstep(0.0, 0.02, abs(fbm(w + 0.3, 11.0, 5) - 0.5)), cl = fbm(q + 0.7, 6.0, 5);
  vec3 lt = uA * (0.86 + 0.22 * cl); lt = mix(lt, uA * vec3(0.62, 0.62, 0.66), v1 * 0.42 + v2 * 0.22);
  vec3 dk = uB * (0.7 + 0.7 * cl); dk = mix(dk, vec3(0.34, 0.33, 0.32), v1 * 0.3 + v2 * 0.35);
  s.a = mix(lt, dk, dark);
  vec2 e2 = min(f, 1.0 - f); float e = min(e2.x, e2.y), t = smoothstep(0.008, 0.016, e), bev = smoothstep(0.012, 0.035, e), gr = vnoise(uv * 220.0, vec2(220.0));
  s.a = mix(uC * (0.7 + 0.5 * gr), s.a * (0.9 + 0.1 * bev), t);
  s.h = mix(0.2 + 0.05 * gr, 0.52 + 0.06 * bev + 0.012 * (id - 0.5), t);
  s.r = mix(0.92, 0.13 + 0.1 * fbm(uv, 9.0, 4) + 0.12 * smoothstep(0.5, 0.75, fbm(uv + 0.6, 3.0, 5)), t); s.m = 0.0; s.k = 0.0; return s;
}`,
  // small glazed wall tiles, one in a few with a painted flower
  tiles: /* glsl */`
S tiles(vec2 uv) {
  S s; vec2 g = uv * 6.0, c = floor(g), f = fract(g) - 0.5; float id = h21(c + 5.0), a = atan(f.y, f.x), d = length(f), gr = vnoise(uv * 200.0, vec2(200.0));
  float e = 0.5 - max(abs(f.x), abs(f.y)), t = smoothstep(0.022, 0.04, e), bev = smoothstep(0.03, 0.12, e), wob = fbm(uv + id, 12.0, 3);
  s.a = uA * (0.93 + 0.1 * id) * (0.97 + 0.05 * wob);
  if (id > 0.8) {
    float pet = d - 0.15 - 0.1 * abs(cos(a * 2.0)), in1 = smoothstep(0.012, -0.012, pet), line = smoothstep(0.016, 0.004, abs(pet));
    s.a = mix(s.a, uB * 1.5 + 0.12, in1 * 0.55); s.a = mix(s.a, uB, max(line, smoothstep(0.055, 0.04, d)));
    vec2 k = 0.5 - abs(f); float cor = length(k); s.a = mix(s.a, uB, smoothstep(0.016, 0.004, abs(cor - 0.17)) * t);
  }
  s.a = mix(uC * (0.8 + 0.3 * gr), s.a, t); s.h = mix(0.22 + 0.06 * gr, 0.5 + 0.12 * bev + 0.02 * wob + dot(f, h22(c) - 0.5) * 0.03, t);
  s.r = mix(0.9, 0.09 + 0.05 * wob, t); s.m = 0.0; s.k = 0.0; return s;
}`,
  // a carpet: tufts of wool, stars and dots woven in
  carpet: /* glsl */`
float star5(vec2 p, float r) { const vec2 k1 = vec2(0.809017, -0.587785), k2 = vec2(-0.809017, -0.587785); p.x = abs(p.x); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2; p.x = abs(p.x); p.y -= r; vec2 ba = 0.48 * vec2(0.587785, 0.809017) - vec2(0.0, 1.0); return length(p - ba * clamp(dot(p, ba) / dot(ba, ba), 0.0, r)) * sign(p.y * ba.x - p.x * ba.y); }
S carpet(vec2 uv) {
  S s; vec3 v = voronoi(uv, 92.0); float tuft = 1.0 - smoothstep(0.0, 0.75, v.x), n = fbm(uv, 7.0, 5), f = fbm(uv, 60.0, 3);
  vec2 w = uv + (h22(floor(uv * 92.0)) - 0.5) * 0.006;
  s.a = mix(uA * 0.84, uA * 1.12, n);
  vec2 g = w * 4.0; float row = floor(g.y); g.x += 0.5 * mod(row, 2.0); vec2 c = floor(g), p = fract(g) - 0.5; float id = h21(mod(c, 4.0) + 7.0), an = id * 6.28, ca = cos(an), sa = sin(an); p += (h22(mod(c, 4.0)) - 0.5) * 0.34; p = mat2(ca, -sa, sa, ca) * p;
  s.a = mix(s.a, uB, smoothstep(0.02, -0.01, star5(p, 0.13 + 0.1 * id)) * step(0.42, id));
  vec2 g2 = fract(w * 8.0 + 0.25) - 0.5; float i2 = h21(mod(floor(w * 8.0 + 0.25), 8.0) + 19.0);
  s.a = mix(s.a, uC, smoothstep(0.1, 0.07, length(g2)) * step(0.7, i2));
  s.a *= (0.55 + 0.6 * tuft) * (0.88 + 0.24 * v.z) * (0.9 + 0.2 * f); s.h = 0.3 + 0.3 * tuft + 0.12 * n + 0.05 * v.z; s.r = 1.0; s.m = 0.0; s.k = 0.0; return s;
}`,
  // paper with printed sprigs between fine stripes (the kitchen)
  sprigs: /* glsl */`
S sprigs(vec2 uv) {
  S s; float fib = fbm2(uv, vec2(60.0, 110.0), 3), n = fbm(uv, 3.0, 4); s.a = uA * (0.95 + 0.05 * n) * (0.95 + 0.08 * fib); s.h = 0.4 + 0.06 * fib;
  float sx = fract(uv.x * 4.0), st = smoothstep(0.012, 0.006, abs(sx - 0.06)) + smoothstep(0.012, 0.006, abs(sx - 0.94)); s.a = mix(s.a, uB, 0.5 * min(st, 1.0)); s.h += 0.03 * st;
  vec2 g = vec2(uv.x * 4.0, uv.y * 4.0); g.y += 0.5 * mod(floor(g.x), 2.0); vec2 p = fract(g) - vec2(0.5, 0.42);
  float stem = smoothstep(0.012, 0.005, abs(p.x - 0.05 * sin(p.y * 9.0))) * step(-0.26, p.y) * step(p.y, 0.1);
  float lf = 9.0; for (int i = 0; i < 4; i++) { float fi = float(i), sd = mod(fi, 2.0) * 2.0 - 1.0; vec2 q = p - vec2(0.05 * sin((-0.2 + fi * 0.075) * 9.0), -0.2 + fi * 0.075); float a = 0.7 * sd; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q; q.y -= 0.055; lf = min(lf, length(q * vec2(2.6, 1.0)) - 0.05); }
  float leaf = smoothstep(0.008, -0.008, lf);
  vec2 h = p - vec2(0.03, 0.15); float a = atan(h.y, h.x), d = length(h), fl = smoothstep(0.01, -0.01, d - 0.085 - 0.03 * cos(a * 5.0)), core = smoothstep(0.036, 0.024, d);
  s.a = mix(s.a, vec3(0.16, 0.24, 0.09), max(stem, leaf) * 0.85); s.a = mix(s.a, uC * (0.75 + 0.35 * smoothstep(0.0, 0.1, d)), fl * 0.92); s.a = mix(s.a, vec3(0.75, 0.42, 0.06), core);
  s.h += 0.05 * max(max(stem, leaf), fl); s.r = 0.82 - 0.12 * max(leaf, fl); s.m = 0.0; s.k = 0.0; return s;
}`,
  // damask: large ornaments, satin on matt (the living room)
  damask: /* glsl */`
float petal(vec2 p, vec2 c, float a, vec2 r) { p -= c; p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p; float t = clamp(p.y / r.y, -1.0, 1.0); return abs(p.x) - r.x * (1.0 - t * t) * (1.0 + 0.45 * t) + max(0.0, abs(p.y) - r.y); }
float curl(vec2 p, vec2 c, float r, float w) { vec2 q = p - c; float d = length(q), a = atan(q.y, q.x); return max(abs(d - r * (0.62 + 0.12 * a)) - w, 0.0); }
float ornament(vec2 p) {
  p.x = abs(p.x); float d = petal(p, vec2(0.0, 0.17), 0.0, vec2(0.062, 0.17));
  d = min(d, petal(p, vec2(0.1, 0.12), -0.62, vec2(0.04, 0.14))); d = min(d, petal(p, vec2(0.15, 0.0), -1.15, vec2(0.036, 0.13))); d = min(d, petal(p, vec2(0.115, -0.115), -2.05, vec2(0.032, 0.11)));
  d = min(d, petal(p, vec2(0.0, -0.2), 3.1416, vec2(0.045, 0.13))); d = min(d, curl(p, vec2(0.21, 0.17), 0.05, 0.009)); d = min(d, curl(p, vec2(0.2, -0.2), 0.045, 0.008));
  d = min(d, length(p - vec2(0.0, 0.39)) - 0.022); d = min(d, length(p - vec2(0.0, -0.37)) - 0.018); d = min(d, length(p - vec2(0.27, 0.02)) - 0.016);
  return d;
}
S damask(vec2 uv) {
  S s; vec2 g = vec2(uv.x * 4.0, uv.y * 2.0); g.y += 0.5 * mod(floor(g.x), 2.0); vec2 p = (fract(g) - 0.5) * vec2(0.62, 1.0);
  float d = ornament(p), in1 = smoothstep(0.004, -0.004, d), ed = smoothstep(0.008, 0.003, abs(d)), vein = smoothstep(0.006, 0.002, abs(d + 0.018));
  float fib = fbm2(uv, vec2(90.0, 260.0), 3), n = fbm(uv, 3.0, 4), silk = 0.5 + 0.5 * sin(uv.y * 6.2831853 * 170.0);
  s.a = uA * (0.92 + 0.1 * n) * (0.93 + 0.12 * fib); s.a = mix(s.a, uB * (0.92 + 0.12 * silk), in1); s.a = mix(s.a, uC, max(ed * 0.75, vein * 0.35 * in1));
  float st = abs(fract(uv.x * 4.0 + 0.5) - 0.5) * 0.25; 
  s.h = 0.4 + 0.04 * fib + 0.09 * in1 + 0.05 * ed; s.r = mix(0.86, 0.46 + 0.1 * silk, in1); s.m = 0.0; s.k = 0.0; return s;
}`,
  // the sky on a wall: soft clouds, stars, little balloons (the children's room)
  clouds: /* glsl */`
float star5(vec2 p, float r) { const vec2 k1 = vec2(0.809017, -0.587785), k2 = vec2(-0.809017, -0.587785); p.x = abs(p.x); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2; p.x = abs(p.x); p.y -= r; vec2 ba = 0.48 * vec2(0.587785, 0.809017) - vec2(0.0, 1.0); return length(p - ba * clamp(dot(p, ba) / dot(ba, ba), 0.0, r)) * sign(p.y * ba.x - p.x * ba.y); }
S clouds(vec2 uv) {
  S s; float fib = fbm2(uv, vec2(120.0, 120.0), 3), n = fbm(uv, 3.0, 4); s.a = uA * (0.95 + 0.08 * n) * (0.96 + 0.07 * fib); s.h = 0.4 + 0.05 * fib; s.r = 0.85;
  vec2 g = uv * 2.0; g.x += 0.5 * mod(floor(g.y), 2.0); vec2 c = mod(floor(g), 2.0), p = fract(g) - 0.5 + (h22(c + 3.0) - 0.5) * 0.2; float k = 0.8 + 0.3 * h21(c + 11.0); p /= k;
  float u = 1.0, lit = 0.0; for (int i = 0; i < 6; i++) { float fi = float(i); vec2 o = vec2((fi - 2.5) * 0.075, 0.05 * sin(fi * 1.9 + 1.0) + 0.02); float r = 0.075 + 0.035 * sin(fi * 2.7 + 0.6); float d = length(p - o) - r; if (d < u) { u = d; lit = (p.y - o.y) / r; } }
  u = max(u, -p.y - 0.045); float in1 = smoothstep(0.006, -0.006, u), sh = smoothstep(0.0, 0.05, u) * smoothstep(0.09, 0.0, u) * step(p.y, 0.02);
  s.a *= 1.0 - 0.16 * smoothstep(0.05, 0.0, max(u - 0.0, 0.0)); s.a = mix(s.a, mix(vec3(0.62, 0.72, 0.86), vec3(0.94), smoothstep(-0.9, 0.7, lit)), in1); s.h += 0.06 * in1;
  vec2 g2 = uv * 5.0; vec2 c2 = floor(g2), p2 = fract(g2) - 0.5 + (h22(c2 + 23.0) - 0.5) * 0.4; float id = h21(c2 + 31.0), sd = star5(p2, 0.09 + 0.08 * id);
  float in2 = smoothstep(0.012, -0.012, sd) * step(0.55, id) * (1.0 - in1); s.a = mix(s.a, uB * (0.85 + 0.3 * smoothstep(0.1, -0.1, p2.y)), in2); s.h += 0.05 * in2; s.r = mix(s.r, 0.45, in2);
  s.m = 0.0; s.k = 0.0; return s;
}`,
  // plaster laid on with a trowel
  plaster: /* glsl */`
S plaster(vec2 uv) {
  S s; vec2 w = uv + 0.05 * vec2(fbm(uv, 4.0, 3), fbm(uv + 0.5, 4.0, 3)); float n = fbm(uv, 3.0, 5), t = fbm2(w, vec2(9.0, 16.0), 5), g = vnoise(uv * 190.0, vec2(190.0)), rid = smoothstep(0.03, 0.0, abs(fbm(w + 0.2, 7.0, 4) - 0.5));
  s.a = uA * (0.9 + 0.14 * n) * (0.95 + 0.07 * g) * (0.97 + 0.05 * t); s.h = 0.4 + 0.22 * t + 0.05 * g + 0.08 * rid; s.r = 0.88 + 0.08 * g; s.m = 0.0; s.k = 0.0; return s;
}`,
  // clay roof tiles, row over row
  roof: /* glsl */`
S roof(vec2 uv) {
  S s; float rows = 6.0, cols = 6.0, y = (1.0 - uv.y) * rows; s.a = vec3(0.05, 0.03, 0.025); s.h = 0.0; s.r = 0.9;
  // (each row hides the top of the one below it)
  for (int i = 0; i < 2; i++) {
    float r = floor(y) - float(i), fy = y - r, rr = mod(r + rows, rows), x = uv.x * cols + 0.5 * mod(rr, 2.0), c = mod(floor(x), cols), fx = fract(x) - 0.5, id = h21(vec2(c, rr) + 3.0);
    float len = 1.22 - 0.22 * pow(abs(fx) * 2.0, 2.4) + 0.05 * (id - 0.5); if (fy > len || abs(fx) > 0.485 || (i == 1 && fy < 1.0)) continue;
    float n = fbm(uv + id, 14.0, 5), g = vnoise(uv * 180.0, vec2(180.0)), e = min(0.485 - abs(fx), (len - fy) * 0.8);
    vec3 b = mix(uA, uB, clamp(id * 0.8 + n * 0.5 - 0.15, 0.0, 1.0)) * (0.78 + 0.35 * n) * (0.88 + 0.2 * g); b = mix(b, uC, smoothstep(0.62, 0.8, fbm(uv + 4.0, 7.0, 5)) * 0.5);
    s.a = b * (0.72 + 0.28 * smoothstep(0.0, 0.06, e)) * (0.7 + 0.3 * smoothstep(0.02, 0.3, i == 1 ? fy - 1.0 + 0.3 : fy + 0.08)); s.h = 0.25 + 0.42 * fy / 1.22 + 0.1 * (1.0 - fx * fx * 4.0) - 0.12 * smoothstep(0.05, 0.0, e) + 0.05 * n + float(i) * 0.02; s.r = 0.74 + 0.2 * n;
    break;
  }
  s.m = 0.0; s.k = 0.0; return s;
}`,
  // cork: pressed crumbs
  cork: /* glsl */`
S cork(vec2 uv) {
  S s; vec3 v = voronoi(uv + 0.012 * vec2(fbm(uv, 20.0, 3), fbm(uv + 0.5, 20.0, 3)), 29.0), w = voronoi(uv + 0.33, 41.0); float n = fbm(uv, 24.0, 4);
  s.a = mix(uA, uB, clamp(v.z * 0.8 + n * 0.3 - 0.1, 0.0, 1.0)) * (0.82 + 0.3 * n); float gap = smoothstep(-0.06, 0.12, v.y + 0.12 * (n - 0.5)), dk = step(0.9, w.z) * smoothstep(0.45, 0.2, w.x);
  s.a *= mix(0.76, 1.0, gap); s.a = mix(s.a, uC, dk * 0.6); s.h = 0.4 + 0.14 * gap + 0.08 * v.z + 0.06 * n - 0.14 * dk; s.r = 0.9; s.m = 0.0; s.k = 0.0; return s;
}`,
  // the wood of furniture: one piece, long grain, varnished (pale: the colour comes from the material)
  timber: /* glsl */`
S timber(vec2 uv) {
  S s; float g = fbm2(uv, vec2(2.0, 14.0), 5), f = fbm2(uv + 0.3, vec2(4.0, 120.0), 4), v = uv.y - 0.5 + 0.10 * (g - 0.5) + 0.03 * sin(uv.x * 6.2831853 + 1.0);
  float ring = 0.5 + 0.5 * sin(v * 6.2831853 * 9.0 + g * 9.0), pore = smoothstep(0.6, 0.78, fbm2(uv + 0.7, vec2(9.0, 230.0), 3));
  s.a = vec3(1.0) * (0.42 + 0.3 * ring + 0.34 * g + 0.22 * f); s.a = mix(s.a, s.a * vec3(0.55, 0.5, 0.46), pore * 0.55); s.a *= mix(vec3(1.0), vec3(1.05, 0.98, 0.88), ring);
  s.h = 0.5 + 0.03 * ring + 0.05 * f - 0.09 * pore; s.r = 0.42 + 0.16 * f + 0.2 * pore; s.m = 0.0; s.k = 0.0; return s;
}`,
  // rubber tiles full of coloured crumbs, their edges interlocked
  rubberTile: /* glsl */`
S rubberTile(vec2 uv) {
  S s; vec2 g = uv * 2.0; float jag = 0.012 * (abs(fract(g.x * 12.0 + g.y * 0.0) - 0.5) + abs(fract(g.y * 12.0) - 0.5)); vec2 e2 = min(fract(g), 1.0 - fract(g)); float e = min(e2.x, e2.y) + jag - 0.006, gap = smoothstep(0.002, 0.008, e);
  float n = fbm(uv, 9.0, 4), gr = vnoise(uv * 230.0, vec2(230.0)); s.a = uA * (0.75 + 0.35 * n) * (0.8 + 0.4 * gr); s.h = 0.42 + 0.08 * gr + 0.05 * n;
  for (int l = 0; l < 2; l++) { vec4 f = facet(uv + 0.27 * float(l), l == 0 ? vec2(74.0) : vec2(47.0)); float on = step(l == 0 ? 0.8 : 0.86, f.z) * smoothstep(0.02, 0.09, f.y) * smoothstep(0.5, 0.36, f.w); vec3 c = fract(f.z * 91.0) > 0.45 ? uB : uC; s.a = mix(s.a, c * (0.7 + 0.45 * gr), on * 0.9); s.h += 0.05 * on; }
  s.a *= mix(0.25, 1.0, gap); s.h -= 0.3 * (1.0 - gap); s.r = 0.82 + 0.1 * gr; s.m = 0.0; s.k = 0.0; return s;
}`,
  // the mats of the fight hall: soft squares, a woven top
  mats: /* glsl */`
S mats(vec2 uv) {
  S s; vec2 g = uv * 4.0, c = floor(g), f = fract(g); float red = step(0.5, c.x) * step(c.x, 2.5) * step(0.5, c.y) * step(c.y, 2.5), id = h21(c + 4.0);
  vec2 t = uv * 128.0, w = fract(t) - 0.5; float ov = mod(floor(t.x) + floor(t.y), 2.0), rice = ov > 0.5 ? sqrt(max(0.0, 1.0 - 4.0 * w.x * w.x)) : sqrt(max(0.0, 1.0 - 4.0 * w.y * w.y)), n = fbm(uv, 6.0, 5);
  vec2 e2 = min(f, 1.0 - f); float e = min(e2.x, e2.y), gap = smoothstep(0.004, 0.02, e), puff = smoothstep(0.0, 0.09, e);
  s.a = mix(uA, uB, red) * (0.86 + 0.16 * id) * (0.86 + 0.2 * n) * (0.82 + 0.22 * rice) * mix(0.25, 1.0, gap); s.h = 0.3 + 0.24 * puff + 0.05 * rice - 0.1 * (1.0 - gap); s.r = 0.62 + 0.12 * n; s.m = 0.0; s.k = 0.0; return s;
}`,
  // concrete blocks under thick paint
  blocks: /* glsl */`
S blocks(vec2 uv) {
  S s; float rows = 8.0, cols = 4.0, y = uv.y * rows, r = floor(y), x = uv.x * cols + 0.5 * mod(r, 2.0), fx = fract(x), fy = fract(y), id = h21(vec2(mod(floor(x), cols), r) + 6.0);
  float e = min(min(fy, 1.0 - fy), min(fx, 1.0 - fx) * 2.0), jt = smoothstep(0.02, 0.075, e), pit = smoothstep(0.76, 0.86, fbm(uv + id, 46.0, 3)), n = fbm(uv, 4.0, 5), roll = vnoise(uv * 150.0, vec2(150.0)), wear = smoothstep(0.62, 0.78, fbm(uv + 3.3, 5.0, 6));
  s.a = uA * (0.9 + 0.12 * n) * (0.95 + 0.08 * id) * (0.94 + 0.1 * roll) * mix(0.66, 1.0, jt) * (1.0 - 0.3 * pit); s.a = mix(s.a, uA * 0.55 + 0.06, wear * 0.22);
  s.h = 0.24 + 0.34 * jt + 0.05 * roll - 0.16 * pit * jt + 0.03 * id; s.r = 0.5 + 0.14 * roll + 0.2 * pit + 0.12 * wear; s.m = 0.0; s.k = 0.0; return s;
}`,
  // a deck of folded steel sheets
  deckSteel: /* glsl */`
S deckSteel(vec2 uv) {
  S s; float x = fract(uv.x * 4.0), up = smoothstep(0.12, 0.2, x) * smoothstep(0.88, 0.8, x), rib = smoothstep(0.03, 0.0, abs(x - 0.42)) + smoothstep(0.03, 0.0, abs(x - 0.58)), n = fbm(uv, 5.0, 5), st = fbm2(uv, vec2(60.0, 3.0), 4);
  vec2 q = vec2(fract(uv.x * 4.0) - 0.0, fract(uv.y * 2.0)); float bolt = smoothstep(0.03, 0.02, length((q - vec2(0.02, 0.5)) * vec2(1.0, 2.0)));
  s.a = uA * (0.8 + 0.3 * n) * (0.85 + 0.25 * st) * (0.6 + 0.4 * up); s.a = mix(s.a, uB, smoothstep(0.66, 0.85, fbm(uv + 2.0, 6.0, 5)) * 0.5); s.h = 0.2 + 0.4 * up - 0.06 * rib + 0.1 * bolt; s.r = 0.46 + 0.3 * n; s.m = 0.0; s.k = 0.0; return s;
}`,
};
// name: which function, metres in a repeat, bump, colours (linear)
const NORMAL_FS = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D uH; uniform float uSize, uBump;
float hAt(vec2 uv) { vec4 t = texture2D(uH, uv); return (t.r + t.g / 255.0) * 3.0 - 1.0; }
void main() {
  float e = 1.0 / uSize, c = hAt(vUv), hR = hAt(vUv + vec2(e, 0.0)), hL = hAt(vUv - vec2(e, 0.0)), hU = hAt(vUv + vec2(0.0, e)), hD = hAt(vUv - vec2(0.0, e));
  vec3 n = normalize(vec3((hL - hR) * uBump, (hD - hU) * uBump, 1.0));
  float o = 0.0; for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; vec2 d = vec2(cos(a), sin(a)); o += max(0.0, hAt(vUv + d * e * 3.0) - c) + max(0.0, hAt(vUv + d * e * 7.0) - c) * 0.7; }
  gl_FragColor = vec4(n.xy * 0.5 + 0.5, clamp(1.0 - o * 0.32, 0.25, 1.0), 1.0);
}`;
const lin = (hex) => new THREE.Color(hex);
/** list: { name: { fn, tile: [u, v] metres, bump, a, b, c } } -> { name: { map, normalMap, tile } } */
export function bakeIndoor(renderer, list, size = 512) {
  const scene = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false; scene.add(quad);
  const rt = (s, mip) => {
    const t = new THREE.WebGLRenderTarget(s, s, { generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: mip ? THREE.LinearFilter : THREE.NearestFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false });
    t.texture.colorSpace = THREE.NoColorSpace; if (mip) t.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  };
  const nm = new THREE.ShaderMaterial({ vertexShader: BAKE_VS, fragmentShader: NORMAL_FS, uniforms: { uH: { value: null }, uSize: { value: size }, uBump: { value: 2 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const height = rt(size, false), prev = renderer.getRenderTarget(), tone = renderer.toneMapping, sh = renderer.shadowMap.enabled, progs = new Map(), out = {};
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = false;
  const draw = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(scene, cam); };
  for (const [name, q] of Object.entries(list)) {
    let m = progs.get(q.fn);
    if (!m) {
      m = new THREE.ShaderMaterial({ vertexShader: BAKE_VS, uniforms: { uOut: { value: 0 }, uA: { value: null }, uB: { value: null }, uC: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
        fragmentShader: HEAD + '\nuniform vec3 uA, uB, uC;\n' + (FUN[q.fn] || [...(DEPS[q.fn] || []), q.fn].map((k) => FN[k]).join('\n')) + `
void main() {
  S s = ${q.fn}(fract(vUv));
  if (uOut == 0) gl_FragColor = vec4(sqrt(clamp(s.a, 0.0, 1.0)) + (h21(gl_FragCoord.xy) - 0.5) / 255.0, clamp(s.r, 0.05, 1.0));
  else { float hn = clamp((s.h + 1.0) / 3.0, 0.0, 1.0) * 255.0; gl_FragColor = vec4(floor(hn) / 255.0, fract(hn), 0.0, 1.0); }
}` });
      progs.set(q.fn, m);
    }
    m.uniforms.uA.value = lin(q.a || '#ffffff'); m.uniforms.uB.value = lin(q.b || '#888888'); m.uniforms.uC.value = lin(q.c || '#888888');
    const A = rt(size, true), N = rt(size, true);
    m.uniforms.uOut.value = 0; draw(m, A);
    m.uniforms.uOut.value = 1; draw(m, height);
    nm.uniforms.uH.value = height.texture; nm.uniforms.uBump.value = (q.bump || 3) * size / 512; draw(nm, N);
    out[name] = { map: A.texture, normalMap: N.texture, tile: q.tile };
  }
  renderer.setRenderTarget(prev); renderer.toneMapping = tone; renderer.shadowMap.enabled = sh;
  for (const m of progs.values()) m.dispose();
  nm.dispose(); height.dispose(); quad.geometry.dispose();
  return out;
}

// ------------------------------------------------------------------ in a material's shader
/** what a plain piece is made of (the grain drawn on it) */
export const GRAIN = { none: 0, paint: 1, plastic: 2, rubber: 3, fabric: 4, leather: 5, metal: 6, paper: 7, foam: 8, stone: 9, leaf: 10 };
export const GRAIN_OF = {
  paint: 1, matte: 9, stone: 9, gloss: 0, plastic: 2, wax: 2, paper: 7, foam: 8, fabric: 4, rubber: 3, leaf: 10, thread: 4, leather: 5, metal: 6, glow: 0,
};

// what each looks like: how fine (across, along), which channel of the grain (0 b, 1 a, 2 r), how deep; its colour (base, by the grain), its shine
const f2 = (v) => (Number.isInteger(v) ? v + '.0' : String(v));
const GR = [
  [1, 1, 0, 0, 1, 0, 0], [1.3, 1.3, 0, 0.0045, 0.97, 0.06, 0.1], [0.9, 0.2, 1, 0, 0.98, 0.04, 0.14], [2.6, 2.6, 0, 0.008, 0.82, 0.36, 0.16],
  [0.9, 0.9, 2, 0.02, 0.74, 0.42, 0], [1.1, 1.1, 0, 0.014, 0.8, 0.34, 0.26], [1.1, 0.35, 1, 0.0012, 0.9, 0.18, 0.22], [1.6, 1.6, 1, 0.003, 0.92, 0.14, 0],
  [1.9, 1.9, 0, 0.03, 0.46, 1.0, 0], [1.7, 1.7, 0, 0.012, 0.84, 0.3, 0], [1, 0.7, 1, 0.012, 0.8, 0.4, 0],
];

/** the rooms: { half, floors: [y...], top: [y or 0...], windows: [{ zone, wall, a0, a1, y0, y1, round, slope, side, k }] } -> uniforms */
export function roomLight({ half, floors, tops, windows, bars = 2 }) {
  const NZ = floors.length, W = Math.max(1, windows.length), rect = [], dir = [], pl = [];
  const N = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
  // (in the order of the rooms: a point looks only through the windows of its own room)
  windows = windows.slice().sort((a, b) => a.zone - b.zone);
  const span = floors.map((f, z) => { const a = windows.findIndex((w) => w.zone === z); return new THREE.Vector2(a < 0 ? 0 : a, a < 0 ? 0 : a + windows.filter((w) => w.zone === z).length); });
  for (const w of windows) {
    const [nx, nz] = N[w.wall], side = w.side || 0;
    rect.push(new THREE.Vector4(w.a0, w.a1, w.y0, w.y1));
    dir.push(new THREE.Vector4(nx + (nz ? side : 0), w.slope || 1, nz + (nx ? side : 0), w.k === undefined ? 1 : w.k));   // (not normalized: the horizontal part is 1)
    pl.push(new THREE.Vector4(nx, nz, w.zone, w.round ? 1 : 0));
  }
  while (rect.length < W) { rect.push(new THREE.Vector4()); dir.push(new THREE.Vector4(0, 1, 1, 0)); pl.push(new THREE.Vector4(1, 0, -9, 0)); }
  return {
    NZ, W, bars, half,
    u: {
      uRoomY: { value: floors.map((f, i) => new THREE.Vector2(f, tops[i])) },
      uWinR: { value: rect }, uWinD: { value: dir }, uWinP: { value: pl }, uWinS: { value: span },
      uWinC: { value: new THREE.Color(1, 1, 1) }, uFill: { value: 1 },
    },
  };
}

let DET = null;
/** the grain texture (once, before the materials) */
export function indoorDetail(renderer) { DET = { value: fxTexture(renderer, 'hero') }; }

/**
 * m: a MeshStandardMaterial, or a Lambert one for what never shines (half the work for the phone). set: a baked set (over the mesh's uv, which is in metres). grain: a GRAIN number, or
 * 'attr' (in the whole part of aPbr.x). room: roomLight(...). rim: { color, strength } uniforms.
 * band: [[y0, y1, '#colour'], ...] painted stripes at heights. lite: a baked set without its relief; fine: the grain has a relief of its own.
 */
export function indoor(m, { set = null, grain = 0, room = null, rim = null, band = null, lite = false, fine = true, scale = 1, normal = 1, turn = false } = {}) {
  if (set) {
    m.map = set.map; if (!lite) m.normalMap = set.normalMap; m.normalScale = new THREE.Vector2(normal, normal);
    m.userData.tile = set.tile;
  }
  const prev = m.onBeforeCompile, attr = grain === 'attr', G = attr || grain > 0, big = !!set;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uDet = DET;
    if (rim) { sh.uniforms.uRimColor = rim.color; sh.uniforms.uRim = rim.strength; }
    if (room) Object.assign(sh.uniforms, room.u);
    const V = 'varying vec3 vLP; varying vec3 vLN; varying vec3 vWP; varying vec3 vWN;\n';
    sh.vertexShader = V + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vLP = position; vLN = normal; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = mat3(modelMatrix) * normal;`);
    if (set) sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = uv${turn ? '.yx' : ''} * vec2(${(1 / set.tile[0]).toFixed(6)}, ${(1 / set.tile[1]).toFixed(6)}); ${lite ? '' : 'vNormalMapUv = vMapUv;'}`);
    let fs = V + 'uniform sampler2D uDet;\nfloat iAo = 1.0, iR = 0.0, iH = 0.0, iAmp = 0.0;\n' + (attr ? `const vec4 GA[11] = vec4[11](${GR.map((g) => `vec4(${g.slice(0, 4).map(f2).join(', ')})`).join(', ')});\nconst vec4 GB[11] = vec4[11](${GR.map((g) => `vec4(${[...g.slice(4), 0].map(f2).join(', ')})`).join(', ')});\n` : '')
      + (rim ? 'uniform vec3 uRimColor; uniform float uRim;\n' : '')
      + (room ? `uniform vec2 uRoomY[${room.NZ}]; uniform vec4 uWinR[${room.W}]; uniform vec4 uWinD[${room.W}]; uniform vec4 uWinP[${room.W}]; uniform vec2 uWinS[${room.NZ}]; uniform vec3 uWinC; uniform float uFill; vec3 iSun = vec3(0.0); float iFill = 1.0;\n` : '')
      + sh.fragmentShader;
    if (set) fs = fs.replace('#include <map_fragment>', 'vec4 iT = texture2D(map, vMapUv, -0.4); diffuseColor.rgb *= iT.rgb * iT.rgb;');
    fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 an = abs(vLN); vec2 q = (an.y > max(an.x, an.z) ? vLP.xz : an.x > an.z ? vLP.zy : vLP.xy) * ${scale.toFixed(3)};
        ${big ? 'float wide = textureLod(uDet, q * 0.021 + 0.37, 4.0).b;   // (blurred: only its soft patches)' : 'const float wide = 0.5;'}
        ${band ? band.map(([a, b, c]) => { const k = new THREE.Color(c); return `{ float bw = fwidth(vLP.y) + 0.02, bk = smoothstep(${a.toFixed(2)} - bw, ${a.toFixed(2)} + bw, vLP.y) * smoothstep(${b.toFixed(2)} + bw, ${b.toFixed(2)} - bw, vLP.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${k.r.toFixed(4)}, ${k.g.toFixed(4)}, ${k.b.toFixed(4)}) * (0.75 + 0.5 * wide), bk * 0.94); }`; }).join('\n') : ''}
        ${big ? 'diffuseColor.rgb *= 0.74 + 0.5 * wide; iR += 0.14 * (0.5 - wide);' : ''}
        ${G ? (attr ? `
        // (one look into the texture, whatever the thing is made of: its row says where and how much)
        int gk = int(vPbr.x + 0.001); vec4 g1 = GA[gk], g2 = GB[gk];
        vec4 gt = texture2D(uDet, (gk == 6 ? q.yx : q) * g1.xy); float t = g1.z < 0.5 ? gt.b : g1.z < 1.5 ? gt.a : gt.r; iAmp = g1.w;
        diffuseColor.rgb *= g2.x + g2.y * t; iR += g2.z * (0.5 - t);` : `
        vec4 gt = texture2D(uDet, ${grain === 6 ? 'q.yx' : 'q'} * vec2(${f2(GR[grain][0])}, ${f2(GR[grain][1])})); float t = gt.${'bar'[GR[grain][2]]}; iAmp = ${f2(GR[grain][3])};
        diffuseColor.rgb *= ${f2(GR[grain][4])} + ${f2(GR[grain][5])} * t; iR += ${f2(GR[grain][6])} * (0.5 - t);`) + `
        iH = t;` : ''}
      }
      ${room ? `
      {
        // the room this point is in: how near its floor, its walls and its ceiling are
        vec3 N = normalize(vWN) * (gl_FrontFacing ? 1.0 : -1.0); vec2 ry = uRoomY[0], ws = uWinS[0];
        for (int i = 1; i < ${room.NZ}; i++) if (vWP.y > uRoomY[i].x - 2.0) { ry = uRoomY[i]; ws = uWinS[i]; }
        if (abs(vWP.x) < ${(room.half + 0.5).toFixed(1)} && abs(vWP.z) < ${(room.half + 0.5).toFixed(1)} && ry.y > 0.0) {
          vec2 side = ${room.half.toFixed(1)} - abs(vWP.xz), wl = 1.0 - max(vec2(0.0), -sign(vWP.xz) * N.xz);
          vec2 c = 1.0 - 0.42 * exp2(-max(side, 0.0) * 0.13) * wl;
          float fl = 1.0 - 0.46 * exp2(-max(vWP.y - ry.x, 0.0) * 0.12) * (1.0 - max(0.0, N.y)), cl = 1.0 - 0.3 * exp2(-max(ry.y - vWP.y, 0.0) * 0.1) * (1.0 - max(0.0, -N.y));
          iAo = c.x * c.y * fl * cl;
          iFill = uFill;
          for (int i = int(ws.x); i < int(ws.y); i++) {
            vec4 pl = uWinP[i], D = uWinD[i]; float nl = dot(N, D.xyz), dl = dot(D.xz, pl.xy); if (nl <= 0.0 || dl <= 0.0) continue;   // (turned away from this window's sun)
            float t = (${room.half.toFixed(1)} - dot(vWP.xz, pl.xy)) / dl; if (t < 0.0) continue;
            vec3 hit = vWP + D.xyz * t; float u = abs(pl.x) > 0.5 ? hit.z : hit.x; vec4 R = uWinR[i];
            float so = 0.25 + t * 0.016, k; if (u < R.x - so || u > R.y + so || hit.y < R.z - so || hit.y > R.w + so) continue;
            if (pl.w > 0.5) { vec2 o = vec2(u - 0.5 * (R.x + R.y), hit.y - 0.5 * (R.z + R.w)); float rr = 0.5 * (R.y - R.x); k = smoothstep(rr + so, rr - so, length(o)) * smoothstep(0.3, 0.3 + so, abs(o.x)) * smoothstep(0.3, 0.3 + so, abs(o.y)); }
            else {
              k = smoothstep(R.x - so, R.x + so, u) * smoothstep(R.y + so, R.y - so, u) * smoothstep(R.z - so, R.z + so, hit.y) * smoothstep(R.w + so, R.w - so, hit.y);
              ${room.bars === 2 ? 'k *= 1.0 - (1.0 - smoothstep(0.7 - so * 0.5, 0.7 + so, abs(u - 0.5 * (R.x + R.y)))) * 0.85; k *= 1.0 - (1.0 - smoothstep(0.7 - so * 0.5, 0.7 + so, abs(hit.y - mix(R.z, R.w, 0.62)))) * 0.85;'
    : 'vec2 n = max(vec2(1.0), floor(vec2(R.y - R.x, R.w - R.z) / vec2(12.0, 14.0) + 0.5)), g = vec2(u - R.x, hit.y - R.z) / vec2(R.y - R.x, R.w - R.z) * n, ce = (R.yw - R.xz) / n; g = abs(fract(g + 0.5) - 0.5) * ce; k *= (0.12 + 0.88 * smoothstep(0.45 - so * 0.4, 0.45 + so, g.x)) * (0.12 + 0.88 * smoothstep(0.45 - so * 0.4, 0.45 + so, g.y));'}
            }
            iSun += uWinC * D.w * k * nl * inversesqrt(dot(D.xyz, D.xyz));
          }
        }
      }` : ''}`);
    fs = fs.replace('#include <roughnessmap_fragment>', set ? 'float roughnessFactor = clamp(roughness * iT.a + iR, 0.05, 1.0);' : attr ? 'float roughnessFactor = clamp(fract(vPbr.x + 0.001) + iR, 0.05, 1.0);' : 'float roughnessFactor = clamp(roughness + iR, 0.05, 1.0);');
    if (attr) fs = fs.replace('float roughnessFactor = vPbr.x;', 'float roughnessFactor = clamp(fract(vPbr.x) + iR, 0.05, 1.0);');
    if (set && !lite) fs = fs.replace('#include <normal_fragment_maps>', `{
      vec4 iN = texture2D(normalMap, vNormalMapUv, -0.4); iAo *= iN.b; vec2 nx = (iN.xy * 2.0 - 1.0) * normalScale; normal = normalize(tbn * vec3(nx, sqrt(max(0.05, 1.0 - dot(nx, nx)))));
    }`);
    else if (!set && G && fine) fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (iAmp > 0.0) {
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); float px = length(sx);
        vec2 dh = vec2(dFdx(iH), dFdy(iH)) * iAmp * (1.0 - smoothstep(0.02, 0.09, px));
        vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1) * faceDirection;
        normal = normalize(abs(dt) * normal - sign(dt) * (dh.x * r1 + dh.y * r2));
      }`);
    fs = fs.replace('#include <aomap_fragment>', `
      reflectedLight.indirectDiffuse *= iAo; reflectedLight.indirectSpecular *= iAo * iAo; reflectedLight.directDiffuse *= 0.4 + 0.6 * iAo; reflectedLight.directSpecular *= iAo;
      ${room ? `reflectedLight.directDiffuse *= iFill; reflectedLight.directSpecular *= iFill; reflectedLight.directDiffuse += diffuseColor.rgb * iSun * iAo${m.isMeshLambertMaterial ? '' : ' * (1.0 - metalnessFactor * 0.6)'};` : ''}`);
    if (rim) fs = fs.replace('#include <opaque_fragment>', `float rimF = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      outgoingLight += uRimColor * uRim * rimF * rimF * rimF * (0.35 + 0.65 * diffuseColor.rgb / max(0.05, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));
      #include <opaque_fragment>`);
    sh.fragmentShader = fs;
  };
  const pk = m.customProgramCacheKey ? m.customProgramCacheKey.call(m) : '';
  const key = `in|${/^(heroUber|gymUber|in\|)/.test(pk) ? pk : ''}|${set ? set.tile.join('x') : ''}|${grain}|${room ? room.W + '.' + room.NZ + '.' + room.bars : ''}|${rim ? 1 : 0}|${band ? JSON.stringify(band) : ''}|${lite ? 1 : 0}${fine ? 1 : 0}|${scale}|${turn ? 1 : 0}|${m.isMeshLambertMaterial ? 'L' : ''}`;
  m.customProgramCacheKey = () => key;
  return m;
}
