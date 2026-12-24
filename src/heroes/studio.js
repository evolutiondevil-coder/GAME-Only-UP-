// The hero screen's studio: spotlights that shine on the hero alone, the same on
// every map (by night in the town, against the sun by the sea), so that the
// hero and what they wear can be seen well. No real lights: one more light in
// the scene would build every shader of the map anew. The hero's own materials
// work the four spots out themselves, and only while the studio is on (uStu.x);
// in the game it is one test of a number. All the spots look at the hero, none
// at the player: two from the front, two from behind over the shoulders. Of
// these two the beams are seen (Beams), and the round of light on the floor.
import * as THREE from 'three';

const uStu = { value: new THREE.Vector3(0, 1, 1) };   // how much on; how much the map's own light counts; the strength
const uStuP = { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) };   // where the spots stand, as the camera sees it

const PARS = 'uniform vec3 uStu;\nuniform vec3 uStuP[4];\n';
const SUM = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
const CODE = (ao) => `
  if (uStu.x > 0.0) {
    float own = mix(1.0, uStu.y, uStu.x);
    reflectedLight.directDiffuse *= own; reflectedLight.indirectDiffuse *= own; reflectedLight.directSpecular *= own; reflectedLight.indirectSpecular *= own;
    vec3 stC[4]; stC[0] = vec3(0.84, 0.80, 0.74); stC[1] = vec3(0.34, 0.37, 0.42); stC[2] = vec3(0.80, 0.90, 1.05); stC[3] = vec3(1.05, 0.90, 0.72);
    vec3 stV = normalize(vViewPosition), stF = mix(vec3(0.04), diffuseColor.rgb, metalnessFactor);
    vec3 stD = mix(vec3(0.15, 0.16, 0.19), vec3(0.27, 0.28, 0.31), normal.y * 0.5 + 0.5) * ${ao}, stS = stD * 0.6;
    float stR = max(roughnessFactor, 0.16), stA = stR * stR * stR * stR;
    for (int i = 0; i < 4; i++) {
      vec3 stL = normalize(uStuP[i] + vViewPosition); float nl = dot(normal, stL), nh = saturate(dot(normal, normalize(stL + stV))), dn = nh * nh * (stA - 1.0) + 1.0;
      stD += stC[i] * (i < 2 ? saturate(nl * 0.82 + 0.18) * mix(0.5, 1.0, ${ao}) : saturate(nl) * 0.8);
      stS += stC[i] * saturate(nl) * min(stA / (dn * dn) * 0.25, 5.0);
    }
    float stK = uStu.x * uStu.z;
    // (dark clothes a little lighter, white armour not burnt out)
    float stW = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
    reflectedLight.directDiffuse += diffuseColor.rgb * (1.14 - 0.5 * stW) * (1.0 - 0.6 * metalnessFactor) * stD * stK;
    reflectedLight.directSpecular += stF * stS * stK;
  }
  `;
/** a compiled standard material takes the studio's light too (ao: its own shade in the creases, if it has one) */
export function studioLit(sh, ao = '1.0') {
  sh.uniforms.uStu = uStu; sh.uniforms.uStuP = uStuP;
  sh.fragmentShader = PARS + sh.fragmentShader.replace(SUM, CODE(ao) + SUM);
}
/** the same for a plain material (the canopy of a paraglider) */
export function studioMaterial(m) {
  m.onBeforeCompile = (sh) => studioLit(sh);
  m.customProgramCacheKey = () => 'studio';
  return m;
}

// ---------------------------------------------------------------- the beams, and the light on the floor
const BEAM_V = `varying vec3 vN; varying vec3 vP; varying float vY;
  void main() { vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vP = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const BEAM_F = `uniform vec3 uC; uniform float uK; varying vec3 vN; varying vec3 vP; varying float vY;
  void main() { float e = abs(dot(normalize(vN), normalize(vP))); gl_FragColor = vec4(uC * uK * e * e * smoothstep(0.0, 0.55, vY) * (0.45 + 0.55 * vY), 1.0); }`;
const POOL_V = 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const POOL_F = 'uniform vec3 uC; uniform float uK; varying vec2 vU; void main() { float r = 1.0 - smoothstep(0.25, 1.0, length(vU)); gl_FragColor = vec4(uC * uK * r, 1.0); }';
const glow = (vertexShader, fragmentShader, hex, k) => {
  const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uC: { value: new THREE.Color(hex) }, uK: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
  m.userData.k = k;
  return m;
};
const F = new THREE.Vector3(), R = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
//                  to the side, up, to the front (in heights of the hero)
const SPOTS = [[-0.95, 1.25, 1.35], [1.15, 0.75, 1.2], [-0.95, 1.75, -0.8], [0.95, 1.75, -0.8]];

export class Studio {
  constructor(scene) { this.scene = scene; this.on = 0; this.g = null; }
  // (made when the hero screen is first opened)
  build() {
    const g = this.g = new THREE.Group(); g.visible = false;
    const cone = new THREE.CylinderGeometry(0.03, 0.34, 1, 28, 1, true).translate(0, -0.5, 0);   // (from the lamp down)
    this.beams = ['#cfe4ff', '#ffe2b8'].map((c) => { const m = new THREE.Mesh(cone, glow(BEAM_V, BEAM_F, c, 0.55)); m.renderOrder = 4; g.add(m); return m; });
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), glow(POOL_V, POOL_F, '#fff0d8', 0.11));
    // (a floor of stones or a little round: the light lies on it whole, not cut by what stands up of it)
    Object.assign(this.pool.material, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -50000 });
    this.pool.renderOrder = 1; g.add(this.pool);
    g.traverse((o) => { o.frustumCulled = false; });
    this.scene.add(g);
  }
  /**
   * Every frame: lit or not, the hero's feet (x, y, z), their height, the height
   * the picture shows (a paraglider over them), and how strong (for the map's exposure).
   */
  update(dt, lit, camera, x, y, z, high, tall, strength) {
    if (!lit && !this.on) return;
    this.on = lit ? Math.min(1, this.on + dt * 2.6) : 0;
    const k = this.on * this.on * (3 - 2 * this.on);
    uStu.value.set(k, 0.3, strength);
    if (!this.g) this.build();
    this.g.visible = k > 0;
    if (!k) return;
    camera.updateMatrixWorld();
    F.set(camera.position.x - x, 0, camera.position.z - z).normalize(); R.set(F.z, 0, -F.x);
    const at = (o, [r, u, f], h) => o.set(x + (R.x * r + F.x * f) * h, y + u * h, z + (R.z * r + F.z * f) * h);
    SPOTS.forEach((s, i) => at(uStuP.value[i], s, high).applyMatrix4(camera.matrixWorldInverse));
    this.beams.forEach((m, i) => {
      // (the lamp out of the picture, over it)
      at(A, SPOTS[2 + i], Math.max(high, tall * 0.9)); B.set(x, y, z).sub(A);
      const len = B.length();
      m.position.copy(A); m.quaternion.setFromUnitVectors(UP, B.multiplyScalar(-1 / len)); m.scale.set(high * 1.5, len, high * 1.5);
      m.material.uniforms.uK.value = m.material.userData.k * k;
    });
    this.pool.position.set(x, y + 0.02, z); this.pool.scale.setScalar(high * 0.8);
    this.pool.material.uniforms.uK.value = this.pool.material.userData.k * k;
  }
}
