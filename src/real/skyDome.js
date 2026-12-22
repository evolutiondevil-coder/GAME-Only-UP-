// The sky of the realistic maps: scattered light, the sun and moving clouds.
//
// The light of a clear sky (Preetham's model, as in three's Sky) depends only
// on the height above the horizon and the angle to the sun, so it is worked
// out into a small picture (128 × 64) and only when the sun has moved; each
// pixel of the screen then reads it once. The clouds come from the shared
// cloud texture on a curved layer over the world, lit from the sun's side.
// Before, every pixel of the sky worked all of this out from noise again,
// every frame: on a phone the sky alone was a good part of the picture's cost.
import * as THREE from 'three';
import { fxTexture, drawTo } from './fxTextures.js';

const LUT_FS = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float uElev, turbidity, rayleigh, mieCoefficient, mieDirectionalG;
const vec3 totalRayleigh = vec3(5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5);
const vec3 MieConst = vec3(1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14);
const float PI = 3.14159265358979;
void main(){
  // across: the angle round from the sun; up: the height above the horizon (finer near it)
  float az = vUv.x * PI, y = vUv.y * vUv.y;
  vec3 dir = vec3(cos(az) * sqrt(max(0.0, 1.0 - y * y)), y, sin(az) * sqrt(max(0.0, 1.0 - y * y)));
  vec3 sun = vec3(cos(uElev), sin(uElev), 0.0);
  float sunE = 1000.0 * max(0.0, 1.0 - exp(-((1.6110731556870734 - acos(clamp(sun.y, -1.0, 1.0))) / 1.5)));
  vec3 bR = totalRayleigh * rayleigh, bM = 0.434 * (0.2 * turbidity) * 10E-18 * MieConst * mieCoefficient;
  float zen = acos(max(0.0, dir.y));
  float inv = 1.0 / (cos(zen) + 0.15 * pow(93.885 - (zen * 180.0 / PI), -1.253));
  vec3 Fex = exp(-(bR * 8.4E3 * inv + bM * 1.25E3 * inv));
  float c = dot(dir, sun), rc = c * 0.5 + 0.5;
  vec3 bRt = bR * 0.05968310365946075 * (1.0 + rc * rc);
  float g = mieDirectionalG;
  vec3 bMt = bM * 0.07957747154594767 * (1.0 - g * g) / pow(1.0 - 2.0 * g * c + g * g, 1.5);
  vec3 k = sunE * ((bRt + bMt) / (bR + bM));
  vec3 Lin = pow(k * (1.0 - Fex), vec3(1.5));
  Lin *= mix(vec3(1.0), sqrt(k * Fex), clamp(pow(1.0 - sun.y, 5.0), 0.0, 1.0));
  gl_FragColor = vec4((Lin + 0.1 * Fex) * 0.04 + vec3(0.0, 0.0003, 0.00075), 1.0);
}`;

const SKY_VS = /* glsl */`
varying vec3 vDir;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vDir = w.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * w;
  gl_Position.z = gl_Position.w;               // behind everything
}`;

/** the clouds over a sky colour: shared with the other maps' skies. Needs uClouds, uSunDir, time, uCover, uCloudLit, uCloudShade */
export const CLOUD_GLSL = /* glsl */`
uniform sampler2D uClouds;
uniform vec3 uSunDir, uCloudLit, uCloudShade;
uniform float time, uCover;
#ifndef CLOUD_L
#define CLOUD_L uSunDir                       // (what lights them)
#endif
// on a layer of cloud that curves away with the world (units: its height)
vec2 cloudAt(vec3 d, float R){ float b = R * d.y; return d.xz * (sqrt(b * b + 2.0 * R + 1.0) - b); }
vec3 skyClouds(vec3 col, vec3 d, float cs){
  float up = smoothstep(0.0, 0.16, d.y);
  if (up <= 0.0) return col;
  // thin streaks, very high
  vec2 q = cloudAt(d, 22.0) * 0.052 + vec2(time * 0.00035, time * 0.00012);
  float ci = texture2D(uClouds, q).b;
  ci = smoothstep(0.42, 1.0, ci) * (0.25 + 0.5 * uCover) * up;
  col = mix(col, uCloudLit * (0.9 + 0.5 * pow(cs, 6.0)), ci * 0.55);
  // heaps
  if (uCover > 0.001) {
    vec2 p = cloudAt(d, 9.0) * 0.085 + vec2(time * 0.0011, time * 0.0004);
    vec4 t = texture2D(uClouds, p);
    float fine = texture2D(uClouds, p * 3.7 + vec2(time * 0.0009, 0.0)).g;
    float th = 0.86 - 0.5 * uCover - (t.a - 0.5) * 0.35;
    float dens = t.r + (fine - 0.5) * 0.2 - th;
    if (dens > 0.0) {
      // the light: from the sun's side, less where there is more cloud on the way to it
      vec2 to = normalize(CLOUD_L.xz + 1e-4) * mix(0.022, 0.008, clamp(CLOUD_L.y, 0.0, 1.0));
      float block = max(0.0, texture2D(uClouds, p + to).r - th);
      float a = 1.0 - exp(-dens * 15.0);
      float lit = exp(-block * 5.5) * (0.62 + 0.38 * smoothstep(0.0, 0.16, dens)) + 0.12 * fine;
      float rim = pow(cs, 10.0) * (1.0 - smoothstep(0.0, 0.14, dens)) * 1.6;
      vec3 c = mix(uCloudShade, uCloudLit, clamp(lit, 0.0, 1.15)) + uCloudLit * rim;
      col = mix(col, mix(col, c, 0.35 + 0.65 * smoothstep(0.02, 0.3, d.y)), a * up);
    }
  }
  return col;
}
`;

const SKY_FS = /* glsl */`
uniform sampler2D uLut;
uniform vec3 uFogColor, uFogSun, uSunC;
uniform float uFogMix, uDisc, uAsh, uGrey;
varying vec3 vDir;
#ifdef NIGHT
uniform vec3 uMoonDir, uNight, uNightH, uMoonC;
uniform float uNightK;
vec3 cloudL;
#define CLOUD_L cloudL
#endif
${CLOUD_GLSL}
#ifdef NIGHT
// the night: deep blue, lighter towards the horizon; the stars, the Milky Way; a big moon with its seas
vec3 nightSky(vec3 d, float mc){
  float y = max(d.y, 0.0);
  vec3 n = mix(uNightH, uNight, pow(y, 0.5));
  float band = dot(d, vec3(0.62, 0.36, -0.697));
  band = exp(-band * band * 14.0) * smoothstep(0.05, 0.5, d.y);
  vec4 t = texture2D(uClouds, d.xz * 0.34 + d.y * 0.2);
  n += vec3(0.030, 0.034, 0.052) * band * (0.25 + 1.5 * t.g * t.r);
  vec3 p = d * 120.0, ip = floor(p), fp = fract(p) - 0.5;
  float h = fract(sin(dot(ip, vec3(12.9898, 78.233, 37.719))) * 43758.5453), th = 0.984 - 0.02 * band;
  if (h > th) {
    float b = fract(h * 917.31), tw = 0.75 + 0.25 * sin(time * (1.5 + 3.0 * b) + h * 900.0);
    n += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.88, 0.7), step(0.8, fract(h * 377.7))) * (0.25 + 1.5 * b * b * b) * tw * smoothstep(0.3, 0.05, length(fp)) * smoothstep(0.03, 0.3, d.y) * (1.0 - smoothstep(0.97, 0.99, mc));
  }
  n += uMoonC * (pow(mc, 8.0) * 0.035 + pow(mc, 90.0) * 0.12 + pow(mc, 700.0) * 0.5);
  if (mc > 0.998) {
    vec3 r = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))), u = cross(r, uMoonDir);
    vec2 m = vec2(dot(d, r), dot(d, u)) / 0.052;
    float q = dot(m, m);
    if (q < 1.0) {
      vec2 g = m * (1.0 + 0.25 * q);                                  // (round, like a ball)
      float sea = smoothstep(0.42, 0.62, texture2D(uClouds, g * 0.13 + vec2(0.31, 0.62)).r), cr = texture2D(uClouds, g * 0.55 + 0.17).g;
      vec3 c = mix(vec3(1.0, 0.965, 0.88), vec3(0.60, 0.63, 0.70), sea * 0.72) * (0.78 + 0.44 * cr) * (0.72 + 0.28 * sqrt(1.0 - q));
      n = mix(n, c * 1.25, smoothstep(1.0, 0.94, q));
    }
  }
  return n;
}
#endif
void main(){
  vec3 d = normalize(vDir);
  float cs = clamp(dot(d, uSunDir), 0.0, 1.0);
  float hl = length(d.xz) * length(uSunDir.xz);
  float az = acos(clamp(dot(d.xz, uSunDir.xz) / max(hl, 1e-4), -1.0, 1.0)) / 3.14159265;
  vec3 col = texture2D(uLut, vec2(az, sqrt(max(d.y, 0.0)))).rgb;
  // the sun: its disc, a tight halo and a wide glow
  col += uSunC * uDisc * (pow(cs, 1800.0) * 6.0 + pow(cs, 220.0) * 0.55 + pow(cs, 24.0) * 0.08);
  col += uSunC * uDisc * 30.0 * smoothstep(0.99985, 0.99993, cs);
#ifdef NIGHT
  float mc = max(dot(d, uMoonDir), 0.0);
  cloudL = uNightK > 0.5 ? uMoonDir : uSunDir;
  if (uNightK > 0.002) col += nightSky(d, mc) * uNightK;
  cs = mix(cs, mc, step(0.5, uNightK));
#endif
  col = skyClouds(col, d, cs);
  col = mix(col, vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), uGrey);   // (as a light: less blue than it looks)
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // near the horizon the haze of the land below, brighter on the sun's side
  vec3 haze = mix(uFogColor, uFogSun, pow(cs, 5.0) * 0.55);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, smoothstep(0.1, -0.03, d.y) * uFogMix);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, uAsh);
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
}`;

const vsQuad = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class SkyDome {
  constructor(renderer, { night = false } = {}) {
    this.renderer = renderer;
    const hf = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.lut = new THREE.WebGLRenderTarget(128, 64, { type: hf ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.lut.texture.colorSpace = THREE.NoColorSpace;
    this.lutMat = new THREE.ShaderMaterial({
      vertexShader: vsQuad, fragmentShader: LUT_FS, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: { uElev: { value: 0 }, turbidity: { value: 2 }, rayleigh: { value: 1 }, mieCoefficient: { value: 0.005 }, mieDirectionalG: { value: 0.8 } },
    });
    this.material = new THREE.ShaderMaterial({
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false,
      uniforms: {
        uLut: { value: this.lut.texture }, uClouds: { value: fxTexture(renderer, 'clouds') },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 1, 1) },
        uCloudLit: { value: new THREE.Color(1, 1, 1) }, uCloudShade: { value: new THREE.Color(0.6, 0.66, 0.75) },
        uFogColor: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() }, uFogMix: { value: 1 },
        uDisc: { value: 1 }, uAsh: { value: 0 }, uGrey: { value: 0 }, uCover: { value: 0.3 }, time: { value: 0 },
        ...(night ? { uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uNight: { value: new THREE.Color() }, uNightH: { value: new THREE.Color() }, uMoonC: { value: new THREE.Color(1, 1, 1) }, uNightK: { value: 1 } } : {}),
      },
      defines: night ? { NIGHT: 1 } : {},
    });
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.material);
    m.scale.setScalar(1000);
    m.frustumCulled = false;
    m.renderOrder = 50;                        // after everything solid: only the pixels nothing covers
    this.mesh = m;
    this.key = null;
  }
  /** the clear sky for this light (worked out again only when it has changed enough to see) */
  setLight(elev, s, force = false) {
    const k = this.key;
    if (!force && k && Math.abs(k[0] - elev) < 0.0035 && Math.abs(k[1] - s.turb) < 0.04 && Math.abs(k[2] - s.ray) < 0.02 && Math.abs(k[3] - s.mie) < 0.0002 && Math.abs(k[4] - s.mieG) < 0.002) return;
    this.key = [elev, s.turb, s.ray, s.mie, s.mieG];
    const u = this.lutMat.uniforms;
    u.uElev.value = elev; u.turbidity.value = s.turb; u.rayleigh.value = s.ray; u.mieCoefficient.value = s.mie; u.mieDirectionalG.value = s.mieG;
    drawTo(this.renderer, this.lut, this.lutMat);
  }
}
