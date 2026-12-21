// Ghost of the best climb: the run is sampled 10 times a second (position,
// facing, on-ground flag) and stored compactly. A see-through copy of the hero
// replays it in step with the run clock, so you race against yourself.
import * as THREE from 'three';
import { PlayerView } from './playerView.js';
import { softBones } from './heroes/paint.js';

export const HZ = 10;
const MAX_SAMPLES = HZ * 60 * 120; // two hours

export class GhostRecorder {
  constructor() { this.reset(0); }
  reset(runId) { this.runId = runId; this.d = []; this.ok = true; }
  get count() { return this.d.length / 5; }
  // add samples up to run time t (normally one per frame at most)
  record(t, p) {
    if (!this.ok) return;
    const want = Math.floor(t * HZ) + 1;
    if (want > MAX_SAMPLES) { this.ok = false; return; }
    while (this.count < want) this.d.push(p.x, p.y, p.z, p.facing, p.grounded ? 1 : 0);
  }
  trim(t) { const n = Math.floor(t * HZ) + 1; if (this.count > n) this.d.length = n * 5; }
}

// delta-encoded integers: centimetres and centiradians, ground flag in bit 0
export function encode(d) {
  const out = new Array((d.length / 5) * 4);
  let px = 0, py = 0, pz = 0, pf = 0;
  for (let i = 0, j = 0; i < d.length; i += 5, j += 4) {
    const x = Math.round(d[i] * 100), y = Math.round(d[i + 1] * 100), z = Math.round(d[i + 2] * 100);
    const f = Math.round(d[i + 3] * 100) * 2 + (d[i + 4] ? 1 : 0);
    out[j] = x - px; out[j + 1] = y - py; out[j + 2] = z - pz; out[j + 3] = f - pf;
    px = x; py = y; pz = z; pf = f;
  }
  return out;
}
export function decode(e) {
  const n = Math.floor(e.length / 4), d = new Float32Array(n * 5);
  let x = 0, y = 0, z = 0, f = 0;
  for (let i = 0; i < n; i++) {
    x += e[i * 4]; y += e[i * 4 + 1]; z += e[i * 4 + 2]; f += e[i * 4 + 3];
    const g = ((f % 2) + 2) % 2;
    d[i * 5] = x / 100; d[i * 5 + 1] = y / 100; d[i * 5 + 2] = z / 100; d[i * 5 + 3] = ((f - g) / 2) / 100; d[i * 5 + 4] = g;
  }
  return d;
}

function ghostMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 } },
    // (the hero is one welded mesh on its joints, heroes/skin.js)
    vertexShader: softBones(`
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN; varying vec3 vV;
      void main() {
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
        vV = -mv.xyz; vN = normalize(normalMatrix * objectNormal);
        gl_Position = projectionMatrix * mv;
      }`),
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity;
      varying vec3 vN; varying vec3 vV;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        f = f * f;
        gl_FragColor = vec4(uColor * (0.55 + 0.9 * f), (0.14 + 0.7 * f) * uOpacity);
      }`,
    transparent: true, depthWrite: false,
  });
}

export class GhostView {
  constructor(scene, color) {
    this.mat = ghostMaterial(color);
    this.view = new PlayerView(scene, { ghostMat: this.mat, hero: 'alex' });
    this.view.holder.visible = false;
    this.data = null;
    this.s = { x: 0, y: 0, z: 0, facing: 0, vx: 0, vy: 0, vz: 0, grounded: true };
  }

  set(g) {
    this.data = g ? decode(g.data) : null;
    this.meta = g;
    if (g && g.hero && g.hero !== this.view.heroId) this.view.setHero(g.hero);
  }

  hide() { this.view.holder.visible = false; }

  update(dt, t, time, px, py, pz) {
    const d = this.data;
    if (!d || d.length < 10) { this.hide(); return; }
    const n = d.length / 5;
    const f = t * HZ;
    let i = Math.floor(f);
    // after the end of the recording: a finished ghost waits at the top a moment, then fades
    const over = f - (n - 1);
    if (over > (this.meta.finished ? 30 : 0)) { this.hide(); return; }
    i = Math.min(i, n - 2);
    const a = Math.min(1, f - i), b = i * 5, c = b + 5;
    const s = this.s;
    s.x = d[b] + (d[c] - d[b]) * a;
    s.y = d[b + 1] + (d[c + 1] - d[b + 1]) * a;
    s.z = d[b + 2] + (d[c + 2] - d[b + 2]) * a;
    let df = d[c + 3] - d[b + 3];
    df = Math.atan2(Math.sin(df), Math.cos(df));
    s.facing = d[b + 3] + df * a;
    const moving = over < 0;
    s.vx = moving ? (d[c] - d[b]) * HZ : 0;
    s.vy = moving ? (d[c + 1] - d[b + 1]) * HZ : 0;
    s.vz = moving ? (d[c + 2] - d[b + 2]) * HZ : 0;
    s.grounded = (a < 0.5 ? d[b + 4] : d[c + 4]) > 0.5;
    // fade out when it overlaps the player, and with distance
    const dist = Math.hypot(s.x - px, s.y - py, s.z - pz);
    const op = Math.min(1, Math.max(0, (dist - 0.6) / 1.6)) * (1 - Math.min(1, Math.max(0, (dist - 45) / 25)));
    this.mat.uniforms.uOpacity.value = op;
    this.view.holder.visible = op > 0.01;
    if (this.view.holder.visible) this.view.update(dt, s, -1e9, time);
  }
}
