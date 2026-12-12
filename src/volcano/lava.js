// THE VOLCANO: molten lava. A dark crust drifting over glowing rock, cracks of
// yellow heat between the plates. One shader for the pools, the crater's lake,
// the rivers of lava down the slope, the falls and the fountains.
//   mode 'flat': on a surface (world x, z), drifting slowly
//   mode 'fall': along the uv (v down the fall), pouring fast
import * as THREE from 'three';
import { NOISE_GLSL } from '../real/RealWorld.js';

export function lavaMaterial(uTime, o = {}) {
  const mode = o.mode || 'flat';
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uScale: { value: o.scale || 0.22 },
      uSpeed: { value: o.speed !== undefined ? o.speed : 0.05 },
      uHot: { value: o.hot !== undefined ? o.hot : 1 },
      uCut: { value: new THREE.Vector2(0, 1) },      // ('fall': the part of the fall that pours, along v)
      uFade: { value: o.fade || 0 },                 // ('fall': fade out at the foot, in v)
    }]),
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
      #include <fog_pars_fragment>
      varying vec3 vW; varying vec2 vUv;
      ${NOISE_GLSL}
      void main(){
        #ifdef FALL
          if (vUv.y < uCut.x || vUv.y > uCut.y) discard;
          vec2 p = vec2(vUv.x * 3.0, vUv.y * uScale - uTime * uSpeed);
          float n = fbm(p * vec2(1.0, 0.35)) * 0.8 + 0.4 * vnoise(p * vec2(3.0, 0.6) + 7.0);
          float vein = 0.6 + 0.4 * sin(vUv.x * 31.0 + n * 6.0);
        #else
          vec2 p = vW.xz * uScale;
          vec2 q = vec2(fbm(p + uTime * uSpeed), fbm(p + 5.2 - uTime * uSpeed * 0.8));
          float n = fbm(p + q * 1.6 + uTime * uSpeed * 0.5);
          float vein = 1.0;
        #endif
        // the crust (dark plates) and the glowing cracks between them
        float crack = 1.0 - smoothstep(0.03, 0.16, abs(n - 0.5));
        float plate = smoothstep(0.42, 0.62, n);
        vec3 crust = vec3(0.05, 0.028, 0.022) + vec3(0.12, 0.03, 0.0) * (1.0 - plate);
        vec3 glow = mix(vec3(1.6, 0.22, 0.02), vec3(4.2, 1.6, 0.35), crack) * uHot;
        float heat = clamp(crack * 1.2 + (1.0 - plate) * 0.55, 0.0, 1.0) * vein;
        vec3 col = mix(crust, glow, heat);
        // a slow breath of the whole surface
        col *= 0.85 + 0.15 * sin(uTime * 0.9 + vW.x * 0.05 + vW.z * 0.04);
        float a = 1.0;
        #ifdef FALL
          a = 1.0 - smoothstep(1.0 - uFade, 1.0, vUv.y);
          col = mix(col, glow * 0.8, 0.35);
        #endif
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    fog: true,
    transparent: mode === 'fall',
    side: o.side || THREE.FrontSide,
    depthWrite: mode !== 'fall',
  });
  m.uniforms.uTime = uTime;
  return m;
}
