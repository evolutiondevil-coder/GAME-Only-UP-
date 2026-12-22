// The sun's shadow. The box it is drawn in goes with the hero, and nearly all
// that casts a shadow never moves, so its shadow is drawn once and kept in a
// map of its own (again when the hero is a step further, or the sun has moved
// on). Each frame the kept depth is laid down with one quad and only the hero
// and what moves is drawn over it. A half of a frame's draw calls used to be
// shadows of things that stand still.
import * as THREE from 'three';

const STILL = 6, COPY = 5;            // layers: what never moves; the quad (only the shadow camera sees it)
const CAST = new THREE.MeshBasicMaterial();
const STEP = 1.5;                     // m the hero goes before the box follows
const TURN = Math.cos(0.2 * Math.PI / 180);
const EVERY = 60;                     // frames: drawn again anyway (something was shown or hidden)

/** The parts of one moving thing cast their shadow as one: a mesh of their positions
 *  that only the shadow camera sees, in place of a draw for each material. */
export function castAsOne(holder) {
  const list = holder.children.filter((o) => o.isMesh && !o.isInstancedMesh && o.castShadow && !o.geometry.index && o.material.side === THREE.FrontSide && !o.material.alphaTest && !o.material.transparent);
  if (list.length < 2) return;
  let n = 0;
  for (const m of list) n += m.geometry.attributes.position.array.length;
  const p = new Float32Array(n);
  n = 0;
  for (const m of list) { p.set(m.geometry.attributes.position.array, n); n += m.geometry.attributes.position.array.length; m.castShadow = false; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const one = new THREE.Mesh(geo, CAST);
  one.castShadow = true; one.matrixAutoUpdate = false;
  one.layers.set(COPY);
  holder.add(one);
}

export class SunShadow {
  constructor(renderer, scene, sun, span) {
    this.renderer = renderer; this.scene = scene; this.sun = sun;
    this.texel = span / sun.shadow.mapSize.x;
    this.L = new THREE.Vector3(0, 0, 0);
    this.u = this.v = this.w = Infinity;
    this.age = 0; this.stale = true;
    this.on = null;                   // (known at the first frame: a map may turn it off)
  }

  keep() {
    const { renderer, scene, sun } = this, size = sun.shadow.mapSize.x, sm = renderer.shadowMap;
    const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    depth.minFilter = depth.magFilter = THREE.NearestFilter;
    this.kept = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: depth });
    // the kept depth and the new one: the nearer of the two stays, in any order
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    quad.customDepthMaterial = new THREE.ShaderMaterial({
      uniforms: { tDepth: { value: depth } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform highp sampler2D tDepth;\nvoid main() { gl_FragDepth = texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r; gl_FragColor = vec4(1.0); }',
    });
    quad.castShadow = true; quad.frustumCulled = false; quad.matrixAutoUpdate = false;
    quad.layers.set(COPY);
    scene.add(quad);
    if (!sm.drawAll) sm.drawAll = sm.render;
    const draw = (...a) => sm.drawAll(...a);
    sm.render = (lights, sc, camera) => {
      if (sc !== scene || !lights.includes(sun)) { draw(lights, sc, camera); return; }
      const sh = sun.shadow;
      if (this.stale) {
        const map = sh.map;
        sh.map = this.kept;
        sh.camera.updateProjectionMatrix();
        sh.camera.layers.set(STILL);
        draw(lights, sc, camera);
        sh.map = map;
        this.stale = false; this.age = 0;
      }
      sh.camera.layers.set(0); sh.camera.layers.enable(COPY);
      draw(lights, sc, camera);
    };
  }

  // (what a map builds not to move has matrixAutoUpdate off and stands in the
  // scene itself, or in a group marked still)
  sort(list, camera) {
    for (const o of list) {
      if (o.userData.still) { this.sort(o.children, camera); continue; }
      if (o.isMesh && o.castShadow && !o.matrixAutoUpdate && !o.isSkinnedMesh && o.layers.mask === 1) o.layers.set(STILL);
    }
  }

  // f: the point the box is round, L: towards the sun. The box moves in whole
  // shadow texels measured in the light's own frame, so shadow edges stay put
  // instead of crawling as the hero moves.
  place(f, L, camera) {
    if (this.on === null && (this.on = this.sun.castShadow && this.renderer.shadowMap.enabled)) this.keep();
    if (this.L.dot(L) < TURN) { this.L.copy(L); this.u = Infinity; }
    const l = this.L, hl = Math.hypot(l.x, l.z) || 1, T = this.texel;
    const ax = l.z / hl, az = -l.x / hl;                                // light x axis = up × dir
    const bx = l.y * az, by = l.z * ax - l.x * az, bz = -l.y * ax;      // light y axis = dir × x
    const u = f.x * ax + f.z * az, v = f.x * bx + f.y * by + f.z * bz, w = f.x * l.x + f.y * l.y + f.z * l.z;
    const moved = !(Math.abs(u - this.u) < STEP && Math.abs(v - this.v) < STEP && Math.abs(w - this.w) < 10);
    if (moved) {
      this.u = Math.round(u / T) * T; this.v = Math.round(v / T) * T; this.w = w;
      const x = ax * this.u + bx * this.v + l.x * w, y = by * this.v + l.y * w, z = az * this.u + bz * this.v + l.z * w;
      this.sun.target.position.set(x, y, z);
      this.sun.position.set(x + l.x * 80, y + l.y * 80, z + l.z * 80);
    }
    if (this.on && (moved || ++this.age > EVERY)) {
      this.stale = true;
      camera.layers.enable(STILL);
      this.sort(this.scene.children, camera);
    }
  }
}
