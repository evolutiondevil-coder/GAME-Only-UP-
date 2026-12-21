// THE VOLCANO: molten lava. A dark crust drifting over glowing rock, cracks of
// yellow heat between the plates. One shader for the pools, the crater's lake,
// the rivers of lava down the slope, the falls and the fountains.
//   mode 'flat': on a surface (world x, z), drifting slowly
//   mode 'fall': along the uv (v down the fall), pouring fast
// And hotRock(): the same heat in the cracks of solid rock.
// The plates and cracks come from one baked picture (fxTextures.js, 'lava').
import * as THREE from 'three';
import { fxTexture } from '../real/fxTextures.js';

// how hot (0..1) to the light it gives: deep red, orange, yellow at the hottest
const HEAT = /* glsl */`
vec3 heatLight(float h){ h = clamp(h, 0.0, 1.0); float h2 = h * h; return vec3(3.4, 0.42, 0.03) * h2 * (0.35 + 0.65 * h) + vec3(1.6, 2.1, 0.35) * h2 * h2 * h; }
`;

export function lavaMaterial(uTime, renderer, o = {}) {
  const mode = o.mode || 'flat';
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime,
      tLava: { value: fxTexture(renderer, 'lava') },
      uScale: { value: o.scale || 0.22 },
      uSpeed: { value: o.speed !== undefined ? o.speed : 0.05 },
      uHot: { value: o.hot !== undefined ? o.hot : 1 },
      uCut: { value: new THREE.Vector2(0, 1) },      // ('fall': the part of the fall that pours, along v)
      uFade: { value: o.fade || 0 },                 // ('fall': fade out at the foot, in v)
    },
    defines: mode === 'fall' ? { FALL: '' } : {},
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 vW; varying vec2 vUv;
      void main(){
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime, uScale, uSpeed, uHot, uFade; uniform vec2 uCut;
      uniform sampler2D tLava;
      #include <fog_pars_fragment>
      varying vec3 vW; varying vec2 vUv;
      ${HEAT}
      void main(){
        #ifdef FALL
          if (vUv.y < uCut.x || vUv.y > uCut.y) discard;
          float v = vUv.y * uScale * 0.12 - uTime * uSpeed * 0.12;
          vec4 a = texture2D(tLava, vec2(vUv.x * 0.32 + 0.1, v)), b = texture2D(tLava, vec2(vUv.x * 0.9 + 0.4 + (a.a - 0.5) * 0.2, v * 1.9));
          // ropes of crust torn along the fall, hottest where it runs thin
          float open = smoothstep(0.34, 0.62, a.b * 0.6 + b.a * 0.5);
          float heat = clamp(0.42 + 0.5 * open + 0.4 * smoothstep(0.6, 1.0, b.r) - 0.35 * smoothstep(0.55, 0.75, b.b), 0.0, 1.0);
          float side = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 4.0);
          heat *= 0.55 + 0.45 * side;
          vec3 crust = vec3(0.045, 0.026, 0.02);
        #else
          vec2 p = vW.xz * uScale * 0.42;
          float t = uTime * uSpeed;
          vec4 big = texture2D(tLava, p * 0.23 + vec2(t * 0.05, -t * 0.036));
          vec2 q = p + (big.ba - 0.5) * 0.5 + vec2(t * 0.11, t * 0.07);
          vec4 a = texture2D(tLava, q), b = texture2D(tLava, q * 2.3 + 0.3 - t * 0.05);
          // plates of crust; between them the melt, and here and there a pool of it open to the air
          float open = smoothstep(0.52, 0.66, big.b * 0.75 + a.a * 0.35);
          float crack = smoothstep(0.62, 0.98, a.r), fine = smoothstep(0.72, 1.0, b.g);
          float heat = clamp(crack * 1.05 + open * (0.72 + 0.3 * b.a) + fine * 0.42 * (0.4 + big.a) + 0.16 * smoothstep(0.35, 0.62, a.r), 0.0, 1.0);
          vec3 crust = vec3(0.075, 0.052, 0.045) * (0.45 + 1.2 * b.b) * (0.7 + 0.6 * a.a);
          // the crust shines a little where the light of the sky catches its folds
          crust += vec3(0.05, 0.045, 0.05) * smoothstep(0.55, 0.75, b.a);
        #endif
        // a slow breath of the whole surface
        heat *= 0.93 + 0.07 * sin(uTime * 0.9 + vW.x * 0.05 + vW.z * 0.04);
        vec3 col = crust * (1.0 - heat) + heatLight(heat) * uHot * 1.25;
        float a1 = 1.0;
        #ifdef FALL
          a1 = 1.0 - smoothstep(1.0 - uFade, 1.0, vUv.y);
        #endif
        gl_FragColor = vec4(col, a1);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    fog: true,
    transparent: mode === 'fall',
    side: o.side || THREE.FrontSide,
    depthWrite: mode !== 'fall',
  });
  return m;
}

/**
 * Heat in the cracks of solid rock: added to a lit material's own light.
 * uvOf: the GLSL of where to read the cracks; k: how strong (GLSL); open: how
 * far the cracks gape (0..1)
 */
export function hotRock(sh, uTime, renderer, { uvOf = 'vMapUv * 0.55', k = '1.0', open = 0.5 } = {}) {
  sh.uniforms.uTime = uTime;
  sh.uniforms.tLava = { value: fxTexture(renderer, 'lava') };
  const w = (0.93 - open * 0.3).toFixed(3);
  sh.fragmentShader = 'uniform float uTime;\nuniform sampler2D tLava;\n' + HEAT + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec2 hu = ${uvOf}; vec4 l0 = texture2D(tLava, hu); vec4 l1 = texture2D(tLava, hu * 0.37 + vec2(uTime * 0.004, 0.2));
    float kk = ${k};
    // thin bright threads with a red glow round them, breathing as the heat moves underneath
    float pulse = 0.55 + 0.9 * smoothstep(0.3, 0.7, l1.b + 0.12 * sin(uTime * 0.8 + l1.a * 9.0));
    float core = smoothstep(${w}, 1.0, l0.r), halo = smoothstep(${w} - 0.45, 1.0, l0.r), thin = smoothstep(0.86, 1.0, l0.g) * 0.55;
    float heat = clamp(max(core, thin * smoothstep(0.42, 0.62, l1.a)) * pulse, 0.0, 1.0);
    totalEmissiveRadiance += (heatLight(heat) * 1.3 + vec3(0.55, 0.05, 0.004) * halo * halo * pulse) * kk;
    diffuseColor.rgb *= 1.0 - 0.75 * smoothstep(${w} - 0.12, 1.0, l0.r) * min(1.0, kk); }`);
}
