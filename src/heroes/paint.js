// How the heroes are painted. A hero is described with ordinary three.js
// materials (fabric, skin, leather, gloss, std, glow: colour, roughness,
// metalness, sheen, coat, and what the surface is made of), some of them with
// zones: colours painted by the position on the body, so a two-tone hoodie
// costs no extra mesh. weld() (skin.js) then turns a whole hero into one mesh
// with one material, heroMaterial() here: the plain materials become rows of a
// table, the zones branches of one shader.
import * as THREE from 'three';
import { fxTexture } from '../real/fxTextures.js';
import { studioLit } from './studio.js';

const WHITE = new THREE.Color(1, 1, 1);
// what a surface is made of: the fine relief drawn on it close up
export const KIND = { plain: 0, weave: 1, twill: 2, rib: 3, leather: 4, skin: 5, hair: 6, fur: 7, fleece: 8, scales: 9 };
export const kindOf = (m, k) => { m.userData.kind = KIND[k]; return m; };

const kind = kindOf;
export const fabric = (color, rough = 0.85, sheen = 0.7, k = 'weave') => kind(new THREE.MeshPhysicalMaterial({
  color, roughness: rough, metalness: 0, sheen, sheenRoughness: 0.55, sheenColor: new THREE.Color(color).lerp(WHITE, 0.35),
}), k);
export const skinMat = (color) => kind(new THREE.MeshPhysicalMaterial({
  color, roughness: 0.52, metalness: 0, sheen: 0.25, sheenRoughness: 0.45, sheenColor: new THREE.Color(0xff9a80), clearcoat: 0.06, clearcoatRoughness: 0.55,
}), 'skin');
export const std = (color, rough = 0.5, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
export const glowMat = (color, intensity = 2.2) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 0.3 });
// leather and glossy plastic or ceramic: a clear coat over the colour
export const leather = (color, rough = 0.55, coat = 0.3) => kind(new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: coat, clearcoatRoughness: 0.5 }), 'leather');
export const gloss = (color, rough = 0.25, metal = 0, coat = 0.8) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: 0.15 });
export const hairMat = (color, sheen = 0.9) => kind(new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, metalness: 0, sheen, sheenRoughness: 0.35, sheenColor: new THREE.Color(color).lerp(WHITE, 0.25) }), 'hair');
export const furMat = (color, sheen = 0.8, rough = 0.75) => kind(new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, sheen, sheenRoughness: 0.45, sheenColor: new THREE.Color(color).lerp(WHITE, 0.4) }), 'fur');
export const darker = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();

// Zones: { c: colour, m: a GLSL mask of p (the position, in the frame of the
// joint the part hangs from) and ax (|p.x|), k: strength, e: glow, r / mt:
// roughness / metalness there, d: how deep it is pressed in (metres), kd: what
// it is made of } or { g: GLSL of its own: col, hR, hM, hK, zEm may be set, uZ
// names its colours cs }. zIn / zGt / zLt are soft-edged steps.
export const ZONE_FN = /* glsl */`
float zAA(float v) { return max(0.0008, fwidth(v) * 0.75); }
float zIn(float v, float a, float b) { float w = zAA(v); return smoothstep(a - w, a + w, v) * (1.0 - smoothstep(b - w, b + w, v)); }
float zGt(float v, float a) { float w = zAA(v); return smoothstep(a - w, a + w, v); }
float zLt(float v, float a) { float w = zAA(v); return 1.0 - smoothstep(a - w, a + w, v); }
// a line of stitches along u at v = 0: w wide, l long
float zSt(float u, float v, float l, float w) { return zLt(abs(v), w) * zLt(abs(fract(u / l) - 0.5), 0.3); }
float zH(vec2 p) { p = fract(p * vec2(233.34, 851.73)); p += dot(p, p + 23.45); return fract(p.x * p.y); }
float zN(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); return mix(mix(zH(i), zH(i + vec2(1.0, 0.0)), u.x), mix(zH(i + vec2(0.0, 1.0)), zH(i + vec2(1.0, 1.0)), u.x), u.y); }
// a garment painted whole (sewn()): the arm, x outward, y along it (< 0 towards the hand), from the shoulder s
vec3 zArm(vec3 p, vec2 s) { vec2 q = vec2(abs(p.x), p.y) - s; return vec3(dot(q, vec2(0.76484, 0.64422)), dot(q, vec2(-0.64422, 0.76484)), p.z); }
vec3 hu(vec3 p) { return normalize((p - vec3(0.0, 0.105, 0.0)) / vec3(0.083, 0.112, 0.1)); }
float hairOut(vec3 p, float lo, float fringe) {
  vec3 u = hu(p);
  float front = smoothstep(0.2, 0.75, u.z);
  float side = smoothstep(0.5, 0.85, abs(u.x)) * (1.0 - front) * smoothstep(-0.75, -0.3, u.z);
  float lim = -0.55 + lo + front * 0.95 + side * 0.62 + fringe * front * (0.6 + 0.22 * sin(u.x * 17.0) + 0.1 * sin(u.x * 29.0 + 1.3)) * 0.06;
  return step(u.y, lim);
}
`;
export function zoned(mat, zones, cut = null) {
  mat.userData.zones = zones;
  mat.userData.cut = cut;
  mat.userData.zoneCols = zones.flatMap((z) => (z.cs || [z.c]).map((c) => new THREE.Color(c)));
  return mat;
}

/** zones over a whole garment: p is where a point was in the pose it was sculpted in (metres, the feet at 0, the arms
 *  0.7 rad out), so a panel runs over a seam without a break */
export function sewn(mat, zones, cut = null) { zoned(mat, zones, cut); mat.userData.rest = 1; return mat; }

// ------------------------------------------------------------------ one material for all of a hero
export const HERO_FX = { lite: false, rim: { value: 1 }, detail: { value: null } };
let detailTex = null;
/** the fine relief of cloth, leather, fur (baked once on the graphics card) */
export function heroDetail(renderer) {
  if (!detailTex) detailTex = fxTexture(renderer, 'hero');
  HERO_FX.detail.value = detailTex;
}

const ROWS = 4;   // vec4s of a material in the table
export function rowOf(m) {
  const c = m.color, e = m.emissive, k = m.emissiveIntensity, ph = m.isMeshPhysicalMaterial, s = ph ? m.sheen : 0;
  return [c.r, c.g, c.b, m.roughness, e.r * k, e.g * k, e.b * k, m.metalness,
    ph ? m.sheenColor.r * s : 0, ph ? m.sheenColor.g * s : 0, ph ? m.sheenColor.b * s : 0, ph ? m.sheenRoughness : 1,
    ph ? m.clearcoat : 0, ph ? m.clearcoatRoughness : 0.5, m.userData.kind || 0, m.userData.rest || 0];
}
// the bones: a point follows one joint or is shared by two (aP1 / aN1: where it is in the second one's frame)
const BONES = {
  '#include <common>': '#include <common>\n#ifdef USE_SKINNING\nattribute vec4 aP1;\nattribute vec4 aN1;\nattribute vec4 aX;\n#define aW ( aX.x * 1.00393701 )\n#endif',
  '#include <skinbase_vertex>': '#ifdef USE_SKINNING\n\tmat4 boneMatX = getBoneMatrix( skinIndex.x );\n\tmat4 boneMatY = getBoneMatrix( skinIndex.y );\n#endif',
  '#include <skinnormal_vertex>': '#ifdef USE_SKINNING\n\tobjectNormal = mat3( bindMatrixInverse ) * ( normalize( mat3( boneMatX ) * objectNormal ) * ( 1.0 - aW ) + normalize( mat3( boneMatY ) * aN1.xyz + 1e-6 ) * aW );\n#endif',
  '#include <skinning_vertex>': '#ifdef USE_SKINNING\n\ttransformed = ( bindMatrixInverse * ( boneMatX * vec4( transformed, 1.0 ) * ( 1.0 - aW ) + boneMatY * vec4( aP1.xyz, 1.0 ) * aW ) ).xyz;\n#endif',
};
export function softBones(vs) { for (const [a, b] of Object.entries(BONES)) vs = vs.replace(a, b); return vs; }

function zoneCode(mats) {
  // mats: the zoned materials in order; their colours one after another in uZ[]
  let code = '', cutCode = '', n = 0;
  const cols = [];
  mats.forEach((m, j) => {
    const { zones, cut, zoneCols } = m.userData;
    let c = cut ? `if (${cut} > 0.5) discard;\n` : '', q = 0;
    if (cut) cutCode += `${cutCode ? 'else ' : ''}if (zid == ${j + 1}) { if (${cut} > 0.5) discard; }\n`;
    for (const z of zones) {
      if (z.g) { const base = n + q; c += '{ ' + z.g.replace(/uZ(\d+)/g, (_, i) => `uZ[${base + +i}]`) + ' }\n'; q += (z.cs || [z.c]).length; continue; }
      c += `{ float zm = clamp(${z.m}, 0.0, 1.0)${z.k !== undefined ? ' * ' + z.k.toFixed(3) : ''}; col = mix(col, uZ[${n + q}], zm);`
        + (z.e ? ` zEm += uZ[${n + q}] * zm * ${z.e.toFixed(2)};` : '') + (z.r !== undefined ? ` hR = mix(hR, ${z.r.toFixed(3)}, zm);` : '') + (z.mt !== undefined ? ` hM = mix(hM, ${z.mt.toFixed(3)}, zm);` : '')
        + (z.d ? ` hH -= zm * ${z.d.toFixed(5)};` : '') + (z.kd ? ` if (zm > 0.5) hK = ${KIND[z.kd].toFixed(1)};` : '') + ' }\n';
      q++;
    }
    cols.push(...zoneCols); n += zoneCols.length;
    code += `${j ? 'else ' : ''}if (zid == ${j + 1}) {\n${c}}\n`;
  });
  return { code, cutCode, cols };
}

let nextKey = 1; const keys = new Map();
/** the material of a welded hero: rows, a table of its plain materials; zones, the materials with zones */
export function heroMaterial(rows, zones, rest = null) {
  const lite = HERO_FX.lite, { code, cutCode, cols } = zoneCode(zones);
  const m = lite ? new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })
    : new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 0, clearcoat: 1, sheen: 1, sheenColor: 0xffffff });
  const table = [];
  for (const r of rows) for (let i = 0; i < ROWS; i++) table.push(new THREE.Vector4(r[i * 4], r[i * 4 + 1], r[i * 4 + 2], r[i * 4 + 3]));
  const uM = { value: table }, uZ = { value: cols.length ? cols : [new THREE.Color()] }, N = table.length, NZ = uZ.value.length;
  m.userData.table = table; m.userData.zoneCols = cols;
  m.onBeforeCompile = (sh) => {
    if (rest) sh.uniforms.uRest = { value: rest };
    Object.assign(sh.uniforms, { uM, uZ, uDetail: HERO_FX.detail, uHeroRim: HERO_FX.rim });
    sh.vertexShader = softBones(`uniform vec4 uM[${N}];${rest ? `uniform mat4 uRest[${rest.length}];` : ''}\nflat varying vec4 vM0; flat varying vec4 vM1; flat varying vec4 vM2; flat varying vec4 vM3; flat varying float vZid; varying vec3 vZP; varying vec3 vON; varying vec2 vAo;\n` + sh.vertexShader)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { int mi = int(skinIndex.z + 0.5) * ${ROWS}; vM0 = uM[mi]; vM1 = uM[mi + 1]; vM2 = uM[mi + 2]; vM3 = uM[mi + 3]; }
        vZid = skinIndex.w; vZP = ${rest ? 'vM3.w > 0.5 ? (uRest[int(skinIndex.x + 0.5)] * vec4(position, 1.0)).xyz : position' : 'position'}; vON = normal; vAo = aX.yz;`);
    let fs = `flat varying vec4 vM0; flat varying vec4 vM1; flat varying vec4 vM2; flat varying vec4 vM3; flat varying float vZid; varying vec3 vZP; varying vec3 vON; varying vec2 vAo;
      uniform vec3 uZ[${NZ}]; uniform sampler2D uDetail; uniform float uHeroRim; float gSkin = 0.0;\n` + ZONE_FN + sh.fragmentShader;
    fs = fs.replace('#include <color_fragment>', `
      vec3 col = vM0.rgb, zEm = vec3(0.0); float hR = vM0.a, hM = vM1.a, hK = vM3.z, hH = 0.0, hAo = vAo.x, hX = vAo.y, hF = 0.0, hL = 1.0;
      { vec3 p = vZP; float ax = abs(p.x); int zid = int(vZid + 0.5);\n${code} }
      {
        // what it is made of: the threads, the grain, the strands
        vec3 an = abs(vON); vec3 q = vZP;
        vec2 uv = an.y > max(an.x, an.z) ? q.xz : an.x > an.z ? q.zy : q.xy;
        int kd = int(hK + 0.5);
        if (kd == ${KIND.weave} || kd == ${KIND.rib} || kd == ${KIND.fleece}) {
          float t = texture2D(uDetail, uv * 27.0).r;
          if (kd == ${KIND.fleece}) t = texture2D(uDetail, uv * 9.0).b;
          col *= 0.92 + 0.15 * t; hH += t * (kd == ${KIND.fleece} ? 0.0016 : 0.0003); hR += 0.06 * (0.5 - t);
        } else if (kd == ${KIND.twill}) {
          float t = texture2D(uDetail, uv * 13.0).g, w = texture2D(uDetail, uv * 2.3 + 0.37).b;
          col *= 0.76 + 0.42 * t + 0.14 * (w - 0.5); hH += t * 0.0005;
        } else if (kd == ${KIND.leather}) {
          float t = texture2D(uDetail, uv * 10.0).b, w = texture2D(uDetail, uv * 2.0).b;
          col *= 0.86 + 0.2 * t + 0.14 * (w - 0.5); hH += t * 0.0005; hR += 0.16 * (0.5 - t);
        } else if (kd == ${KIND.skin}) {
          float w = texture2D(uDetail, uv * 2.6).b, t = texture2D(uDetail, uv * 22.0).b;
          gSkin = 1.0; col *= mix(vec3(0.985, 0.965, 0.96), vec3(1.015, 1.025, 1.025), w); hR += 0.1 * (0.5 - t); hH += t * 0.00012;
        } else if (kd == ${KIND.hair}) {
          float t = texture2D(uDetail, vec2(hX * 1.7, uv.y * 1.2 + hX)).a;
          col *= 0.62 + 0.76 * t; hH += t * 0.0011; hR += 0.24 * (0.5 - t);
        } else if (kd == ${KIND.fur}) {
          // the hairs lie along the body (hF 0) or down (1)
          float wv = texture2D(uDetail, uv * 1.7).b * 0.012, t = 0.0; an += (vec3(texture2D(uDetail, q.zy * 5.0).b, texture2D(uDetail, q.xz * 5.0).b, 0.5) - 0.5) * 0.5;
          if (hF < 0.99) t += (1.0 - hF) * texture2D(uDetail, (an.x > max(an.y, an.z) ? vec2(q.y + q.z * 0.25, q.z) : an.y > an.z ? q.xz : vec2(q.x, q.y)) * vec2(8.0, 4.4) + wv).a;
          if (hF > 0.01) t += hF * texture2D(uDetail, (an.y > max(an.x, an.z) ? q.xz : vec2(an.x > an.z ? q.z : q.x, q.y)) * vec2(8.0, 4.4) + wv).a;
          t = mix(0.5, t, 0.45 + 0.55 * hL); col *= 0.68 + 0.64 * t; hH += t * 0.0014 * hL; hR += 0.2 * (0.5 - t);
        } else if (kd == ${KIND.scales}) {
          float t = texture2D(uDetail, uv * 4.2).b;
          col *= 0.8 + 0.4 * t; hH += t * 0.0012; hR += 0.2 * (0.5 - t);
        }
      }
      diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(hR, 0.04, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = hM;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 dh = vec2(dFdx(hH), dFdy(hH)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1) * faceDirection;
          normal = normalize(abs(dt) * normal - clamp(length(sx) * 260.0, 0.0, 1.0) * sign(dt) * (dh.x * r1 + dh.y * r2) * (1.0 - smoothstep(0.004, 0.012, length(sx))));
        }`)
      .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vM1.rgb;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += zEm;')
      // skin: the light goes round into the shadow a little, red first
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',
        `vec3 irradiance = dotNL * directLight.color;
        if (gSkin > 0.0) { float dw = dot(geometryNormal, directLight.direction); irradiance = directLight.color * mix(vec3(dotNL), smoothstep(vec3(-0.42, -0.2, -0.16), vec3(1.0), vec3(dw)), 0.75); }`))
      .replace('#include <aomap_fragment>', `
        {
          vec3 ao = mix(vec3(hAo), pow(vec3(max(hAo, 0.02)), vec3(0.62, 0.95, 1.05)), gSkin);
          reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= hAo * hAo; reflectedLight.directDiffuse *= mix(vec3(0.45), vec3(1.0), ao); reflectedLight.directSpecular *= hAo;
          float fr = 1.0 - saturate(dot(normal, normalize(vViewPosition))); fr = fr * fr * fr;
          reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * fr * 2.2 * uHeroRim * (0.6 + 0.4 * (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).y * normal.y);
        }`);
    if (!lite) fs = fs.replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment
      .replace('material.clearcoat = clearcoat;', 'material.clearcoat = vM3.x;').replace('material.clearcoatRoughness = clearcoatRoughness;', 'material.clearcoatRoughness = vM3.y;')
      .replace('material.sheenColor = sheenColor;', 'material.sheenColor = vM2.rgb;').replace('material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );', 'material.sheenRoughness = clamp( vM2.a, 0.0001, 1.0 );'));
    sh.fragmentShader = fs;
    studioLit(sh, 'hAo');
  };
  const src = `${lite ? 'L' : 'H'}${N}|${NZ}|${rest ? rest.length : 0}|${code}`;
  if (!keys.has(src)) keys.set(src, 'hero' + nextKey++);
  const key = keys.get(src);
  m.customProgramCacheKey = () => key;
  // the shadow: the same joints, and the same holes
  const d = new THREE.MeshDepthMaterial();
  d.onBeforeCompile = (sh) => {
    sh.vertexShader = softBones(sh.vertexShader);
    if (!cutCode) return;
    sh.vertexShader = 'varying vec3 vZP; flat varying float vZid;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvZP = position; vZid = skinIndex.w;');
    sh.fragmentShader = 'varying vec3 vZP; flat varying float vZid;\n' + ZONE_FN + sh.fragmentShader.replace('void main() {', `void main() {\n{ vec3 p = vZP; float ax = abs(p.x); int zid = int(vZid + 0.5);\n${cutCode} }`);
  };
  d.customProgramCacheKey = () => (cutCode ? key + 'd' : 'heroDepth');
  m.userData.depth = d;
  return m;
}

// ------------------------------------------------------------------ the plain shared material (hats, wings, the gym's machines)
// Materials that differ only in colour, roughness, metalness and glow: those
// become values on the vertices of one standard material.
const UBER_VS = (phys) => (sh) => {
  sh.vertexShader = 'attribute vec2 aPbr;\nattribute vec3 aEmis;\nvarying vec2 vPbr;\nvarying vec3 vEmis;\n'
    + (phys ? 'attribute vec2 aCc;\nattribute vec4 aSh;\nvarying vec2 vCc;\nvarying vec4 vSh;\n' : '')
    + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = aPbr; vEmis = aEmis;' + (phys ? ' vCc = aCc; vSh = aSh;' : ''));
  let fs = 'varying vec2 vPbr;\nvarying vec3 vEmis;\n' + (phys ? 'varying vec2 vCc;\nvarying vec4 vSh;\n' : '') + sh.fragmentShader;
  fs = fs.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.y;')
    .replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vEmis;');
  if (phys) {
    fs = fs.replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment
      .replace('material.clearcoat = clearcoat;', 'material.clearcoat = vCc.x;')
      .replace('material.clearcoatRoughness = clearcoatRoughness;', 'material.clearcoatRoughness = vCc.y;')
      .replace('material.sheenColor = sheenColor;', 'material.sheenColor = vSh.rgb;')
      .replace('material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );', 'material.sheenRoughness = clamp( vSh.a, 0.0001, 1.0 );'));
  }
  sh.fragmentShader = fs;
};
/** worn: by a hero (the hero screen's spotlights fall on it, studio.js) */
export function uberMaterial(kind, worn = false) {
  const m = kind === 'phys'
    ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 0, clearcoat: 1, sheen: 1, sheenColor: 0xffffff })
    : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const own = UBER_VS(kind === 'phys');
  m.onBeforeCompile = worn ? (sh) => { own(sh); studioLit(sh); } : own;
  m.customProgramCacheKey = () => 'heroUber-' + kind + (worn ? '-w' : '');
  return m;
}
// the per-vertex values of a plain material (n vertices)
export function uberAttrs(g, m, kind, n) {
  const fill = (k, vals) => { const a = new Float32Array(n * vals.length); for (let i = 0; i < n; i++) a.set(vals, i * vals.length); g.setAttribute(k, new THREE.BufferAttribute(a, vals.length)); };
  fill('color', [m.color.r, m.color.g, m.color.b]);
  fill('aPbr', [m.roughness, m.metalness]);
  const e = m.emissiveIntensity;
  fill('aEmis', [m.emissive.r * e, m.emissive.g * e, m.emissive.b * e]);
  if (kind === 'phys') {
    fill('aCc', [m.clearcoat, m.clearcoatRoughness]);
    fill('aSh', [m.sheenColor.r * m.sheen, m.sheenColor.g * m.sheen, m.sheenColor.b * m.sheen, m.sheenRoughness]);
  }
}
