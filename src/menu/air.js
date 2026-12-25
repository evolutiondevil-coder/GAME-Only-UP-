// The air round the menu's islands: the sky, the clouds, and the one material
// all the islands share (their colours and the shade of their corners are in
// the points: kit.js). Everything here is cheap on purpose: the menu has to run
// at the screen's full rate, also at 120.
import * as THREE from 'three';

/** draw (run) the menu's own way; the game's is put back afterwards */
export function drawMenu(r, shadows, exposure, run) {
  const sm = r.shadowMap, was = [r.toneMapping, r.toneMappingExposure, sm.enabled, sm.autoUpdate, sm.type];
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = exposure; sm.enabled = shadows; sm.autoUpdate = true; sm.type = THREE.PCFShadowMap;
  const x = run();
  [r.toneMapping, r.toneMappingExposure, sm.enabled, sm.autoUpdate, sm.type] = was;
  return x;
}

/** the islands' material; u: { uT: the time } */
export function islandMaterial(u, lite = false) {
  const m = new THREE.MeshStandardMaterial();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = u.uT;
    sh.vertexShader = 'attribute vec4 aC; attribute vec4 aX; varying vec4 vC; varying vec3 vX; uniform float uT;\n' + sh.vertexShader.replace('#include <color_vertex>', `
      vC = vec4(pow(aC.rgb, vec3(2.2)), aC.a);
      #ifdef USE_INSTANCING_COLOR
        vC.rgb = mix(vC.rgb, vC.rgb * instanceColor, aX.w);
      #endif
      vX = vec3(aX.x, aX.y, aX.z * 4.0 * (0.88 + 0.12 * sin(uT * 2.4 + dot(position, vec3(5.0, 3.0, 7.0)))));`)
      .replace('#include <color_pars_vertex>', '');
    sh.fragmentShader = 'varying vec4 vC; varying vec3 vX;\n' + sh.fragmentShader
      .replace('#include <color_pars_fragment>', '').replace('#include <color_fragment>', 'diffuseColor.rgb = vC.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vX.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vX.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vC.rgb * vX.z;')
      .replace('#include <aomap_fragment>', `
        float ao = vC.a;
        reflectedLight.indirectDiffuse *= ao * (0.55 + 0.45 * ao);
        reflectedLight.directDiffuse *= 0.4 + 0.6 * ao;
        ${lite ? '' : `// (what a smooth thing mirrors: the sky over it, the clouds under it)
        vec3 rd = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
        vec3 air = mix(vec3(0.95, 0.93, 0.9), vec3(0.72, 0.9, 1.0), smoothstep(-0.35, 0.05, rd.y)); air = mix(air, vec3(0.12, 0.42, 0.9), smoothstep(0.05, 0.9, rd.y));
        float gl = 1.0 - roughnessFactor, fr = pow(1.0 - saturate(dot(normal, geometryViewDir)), 5.0);
        reflectedLight.indirectSpecular += air * mix(vec3(0.04), diffuseColor.rgb, metalnessFactor) * (gl * gl * (0.6 + 1.1 * metalnessFactor)) * ao;
        reflectedLight.indirectSpecular += air * fr * gl * 0.32 * ao;`}`);
  };
  m.customProgramCacheKey = () => 'isle' + (lite ? 0 : 1);
  return m;
}

/** the sky: a few colours one over the other on the screen, a soft sun; stops: [share from the top, colour] × 4; o: { sun: [x, y], warm, wide: the colours of its light near and far } */
export function makeSky(stops, o = {}) {
  const mat = new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false, fog: false, toneMapped: false,
    uniforms: { c: { value: stops.map((s) => new THREE.Color(s[1])) }, s: { value: new THREE.Vector4(...stops.map((x) => x[0])) }, sun: { value: new THREE.Vector3(...(o.sun || [0.12, 0.98]), 1) }, sc: { value: new THREE.Color(o.warm || '#fff6dc') }, sw: { value: new THREE.Color(o.wide || '#aee7ff') } },
    vertexShader: 'varying vec2 v; void main() { v = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `varying vec2 v; uniform vec3 c[4]; uniform vec4 s; uniform vec3 sun; uniform vec3 sc, sw;
      void main() {
        float y = 1.0 - v.y;
        vec3 q = mix(c[0], c[1], smoothstep(s.x, s.y, y)); q = mix(q, c[2], smoothstep(s.y, s.z, y)); q = mix(q, c[3], smoothstep(s.z, s.w, y));
        vec2 d = (v - sun.xy) * vec2(sun.z, 1.0); float r = length(d);
        // (the light of the sun: wide and still blue, warm only near it)
        q = mix(q, sw, 0.62 * exp(-r * 2.6)); q = mix(q, sc, 0.85 * exp(-r * 7.5));
        gl_FragColor = vec4(q, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
      }`,
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const x = new THREE.Mesh(g, mat);
  x.frustumCulled = false; x.renderOrder = -10;
  return x;
}

// ------------------------------------------------------------ clouds
const cr = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
/** one cloud: balls grown into each other, only what is seen of them, darker where they meet and below */
function cloudGeometry(kind, detail) {
  const B = [];
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 3.7 + (cr(kind * 31 + i) - 0.5) * 0.3, k = 1.16 - Math.abs(a) * 0.36; B.push([a, (cr(kind * 17 + i * 3) - 0.35) * 0.4 * k, (cr(kind * 7 + i * 5) - 0.5) * 1.1 * k, (0.62 + 0.36 * cr(kind * 13 + i * 7)) * k]); }
  const S = new THREE.IcosahedronGeometry(1, detail), sp = S.attributes.position, pos = [], nor = [], sh = [];
  const sink = (x, y, z, me) => { let d = -9; B.forEach(([bx, by, bz, r], j) => { if (j !== me) d = Math.max(d, 1 - Math.hypot(x - bx, (y - by) / 0.74, z - bz) / r); }); return d; };
  B.forEach(([bx, by, bz, r], me) => {
    for (let i = 0; i < sp.count; i += 3) {
      const v = [0, 1, 2].map((k) => { const nx = sp.getX(i + k), ny = sp.getY(i + k), nz = sp.getZ(i + k), x = bx + nx * r, y = by + ny * r * 0.74, z = bz + nz * r; return { x, y, z, nx, ny: ny / 0.74, nz, d: sink(x, y, z, me) }; });
      if (v.every((q) => q.d > 0.03)) continue;
      for (const q of v) { const l = Math.hypot(q.nx, q.ny, q.nz); pos.push(q.x, q.y, q.z); nor.push(q.nx / l, q.ny / l, q.nz / l); sh.push(Math.max(0, Math.min(1, 1 - Math.exp(Math.min(0, q.d) * 5.5) * 0.55))); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(sh, 1));
  return g;
}
export function cloudMaterial(sun, lit = '#ffffff', dark = '#b9d6ee') {
  return new THREE.ShaderMaterial({
    fog: true, toneMapped: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uL: { value: new THREE.Vector3(...sun).normalize() }, a: { value: new THREE.Color(lit) }, b: { value: new THREE.Color(dark) } }]),
    vertexShader: `attribute float aS; varying float vS; varying vec3 vN;
      #include <fog_pars_vertex>
      void main() { vS = aS; mat4 M = modelMatrix * instanceMatrix; vN = mat3(M) * normal; vec4 mvPosition = viewMatrix * M * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      varying float vS; varying vec3 vN; uniform vec3 uL, a, b;
      #include <fog_pars_fragment>
      void main() { vec3 n = normalize(vN); float k = saturate(dot(n, uL) * 0.5 + 0.5); k = k * k * (3.0 - 2.0 * k); k = (0.18 + 0.82 * k) * (0.35 + 0.65 * vS) * (0.8 + 0.2 * smoothstep(-0.9, 0.5, n.y));
        gl_FragColor = vec4(mix(b, a, saturate(k * 1.12)), 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
/** clouds: list of [x, y, z, size, turn, drift]; three kinds, one draw each */
export class Clouds {
  constructor(list, mat, lite) {
    this.list = list; this.group = new THREE.Group(); this.sets = [];
    for (let k = 0; k < 3; k++) {
      const mine = list.filter((_, i) => i % 3 === k);
      if (!mine.length) continue;
      const m = new THREE.InstancedMesh(cloudGeometry(k + 1, lite ? 2 : 3), mat, mine.length);
      m.frustumCulled = false; this.group.add(m); this.sets.push([m, mine]);
    }
    this.o = new THREE.Object3D(); this.update(0);
  }
  update(t, dx = 0) {
    const o = this.o;
    for (const [m, list] of this.sets) {
      list.forEach(([x, y, z, s, a, d], i) => { const w = 62; let X = x + t * d + dx * (z > -20 ? 1 : 0.5); X = ((X + w) % (2 * w) + 2 * w) % (2 * w) - w; o.position.set(X, y + 0.12 * Math.sin(t * 0.3 + i), z); o.rotation.set(0, a, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.instanceMatrix.needsUpdate = true;
    }
  }
}
