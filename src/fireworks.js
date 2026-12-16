// Fireworks for the finish: rockets climb from around the goal, trail sparks
// and burst into spheres, rings, golden willows and crackling glitter. One
// draw call for every spark (points with their own size, colour and fade).
import * as THREE from 'three';

const MAX = 3000;
const PALETTE = [
  [1.0, 0.25, 0.35], [1.0, 0.78, 0.22], [0.2, 0.95, 1.0], [1.0, 0.35, 0.9],
  [0.45, 1.0, 0.4], [0.55, 0.5, 1.0], [1.0, 0.55, 0.15], [1, 1, 1],
];

function sprite() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.2, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Fireworks {
  // additive: sparks that add light (the night of the neon worlds); in daylight
  // they are drawn over the sky, so their colours stay
  constructor(scene, { additive = true } = {}) {
    this.scene = scene;
    this.day = !additive;
    this.n = 0;
    this.p = new Float32Array(MAX * 3);   // position
    this.v = new Float32Array(MAX * 3);   // velocity
    this.c = new Float32Array(MAX * 3);   // base colour
    this.life = new Float32Array(MAX);    // seconds left
    this.life0 = new Float32Array(MAX);
    this.sz = new Float32Array(MAX);
    this.drag = new Float32Array(MAX);
    this.kind = new Uint8Array(MAX);      // 0 spark, 1 rocket, 2 crackle, 3 trail
    this.pal = new Uint8Array(MAX);       // a rocket's burst: palette index
    this.style = new Uint8Array(MAX);     // a rocket's burst: style
    this.rockets = [];                    // queued launches {t, x, y, z, h}
    this.t = 0;

    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(new Float32Array(MAX), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('rgba', this.aCol);
    geo.setAttribute('size', this.aSize);
    geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: sprite() }, scale: { value: 600 }, core: { value: additive ? 0.6 : 0.3 } },
      vertexShader: `
        attribute vec4 rgba; attribute float size; uniform float scale; varying vec4 vC;
        void main() {
          vC = rgba;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(size * scale / max(0.1, -mv.z), 1.5, 96.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map; uniform float core; varying vec4 vC;
        void main() {
          vec4 s = texture2D(map, gl_PointCoord);
          // a white-hot core in the middle of each spark
          vec3 col = mix(vC.rgb, vec3(1.0), smoothstep(0.8, 1.0, s.a) * core);
          gl_FragColor = vec4(col, s.a * vC.a);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: false,
      fog: false,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    this.points.visible = false;
    scene.add(this.points);
  }

  // A show around (x, y, z): rockets rise from a ring of spots in front of
  // the camera's view of the hero (dir: from the hero towards the far side,
  // unit vector on the ground), for `dur` seconds.
  // (mega: the player's "mega fireworks" look: twice the rockets, three big ones)
  show(x, y, z, dir, dur = 4.2, mega = false) {
    this.clear();
    const rx = -dir.z, rz = dir.x;
    const count = mega ? 24 : 11, bigs = mega ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const last = i >= count - bigs;
      const back = 9 + Math.random() * 9, side = (Math.random() * 2 - 1) * (last ? 2 : 11);
      this.rockets.push({
        t: last ? dur - 0.9 - (count - 1 - i) * 0.45 : 0.15 + (i / (count - 1)) * (dur - 1.4) + Math.random() * 0.25,
        x: x + dir.x * back + rx * (last && mega ? (count - 1 - i - 1) * 6 : side), y: y - 1.5, z: z + dir.z * back + rz * (last && mega ? (count - 1 - i - 1) * 6 : side),
        h: (last ? 17 : 11 + Math.random() * 6), big: last,
      });
    }
    this.rockets.sort((a, b) => a.t - b.t);
    this.t = 0;
    this.points.visible = true;
  }

  clear() {
    this.n = 0;
    this.rockets.length = 0;
    this.points.visible = false;
    this.points.geometry.setDrawRange(0, 0);
  }

  get active() { return this.n > 0 || this.rockets.length > 0; }

  add(x, y, z, vx, vy, vz, r, g, b, life, size, drag, kind) {
    if (this.n >= MAX) return -1;
    const i = this.n++, k = i * 3;
    this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z;
    this.v[k] = vx; this.v[k + 1] = vy; this.v[k + 2] = vz;
    this.c[k] = r; this.c[k + 1] = g; this.c[k + 2] = b;
    this.life[i] = this.life0[i] = life;
    this.sz[i] = size; this.drag[i] = drag; this.kind[i] = kind;
    return i;
  }

  launch(R, onLaunch) {
    // up, leaning a little inwards, fast enough to reach the height
    const vy = Math.sqrt(2 * 9 * R.h) * 0.98;
    const i = this.add(R.x, R.y, R.z, (Math.random() - 0.5) * 1.2, vy, (Math.random() - 0.5) * 1.2, 1, 0.85, 0.6, vy / 9, 0.55, 0, 1);
    if (i < 0) return;
    this.pal[i] = Math.floor(Math.random() * PALETTE.length);
    this.style[i] = R.big ? 9 : Math.floor(Math.random() * 5);
    if (onLaunch) onLaunch(R);
  }

  burst(i, onBurst) {
    const k = i * 3, x = this.p[k], y = this.p[k + 1], z = this.p[k + 2];
    const style = this.style[i], big = style === 9;
    const A = PALETTE[this.pal[i]], B = PALETTE[(this.pal[i] + 3) % PALETTE.length];
    const n = big ? 260 : 120 + Math.floor(Math.random() * 60);
    const speed = big ? 12 : 8 + Math.random() * 3;
    // a ring lies in a tilted plane
    const ax = Math.random() - 0.5, az = Math.random() - 0.5, al = Math.hypot(ax, 1, az);
    const nx = ax / al, ny = 1 / al, nz = az / al;
    for (let j = 0; j < n; j++) {
      let dx, dy, dz;
      if (style === 1) {
        // ring
        const a = (j / n) * Math.PI * 2;
        let ux = 1, uy = 0, uz = 0;
        // two vectors across the ring's normal
        ux = ny; uy = -nx; uz = 0; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
        const wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux;
        dx = Math.cos(a) * ux + Math.sin(a) * wx; dy = Math.cos(a) * uy + Math.sin(a) * wy; dz = Math.cos(a) * uz + Math.sin(a) * wz;
      } else {
        // an even sphere
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
        dx = s * Math.cos(a); dy = u; dz = s * Math.sin(a);
      }
      const sp = speed * (style === 1 ? 1 : 0.75 + Math.random() * 0.3);
      const C = style === 3 || (big && j % 3 === 0) ? [1, 0.75, 0.35] : j % 2 && style !== 2 ? B : A;
      const willow = style === 3;
      this.add(x, y, z, dx * sp, dy * sp + 1, dz * sp, C[0], C[1], C[2],
        (willow ? 2.6 : big ? 2.2 : 1.5) + Math.random() * 0.6, willow ? 0.45 : big ? 0.7 : 0.6, willow ? 1.4 : 1.9,
        style === 2 || style === 4 && j % 2 ? 2 : 0);
    }
    // the flash of the burst
    this.add(x, y, z, 0, 0, 0, 1, 0.95, 0.85, 0.22, big ? 9 : 6, 0, 0);
    if (onBurst) onBurst(x, y, z, big);
  }

  update(dt, camera, viewH, cb = {}) {
    if (!this.points.visible) return;
    this.t += dt;
    while (this.rockets.length && this.rockets[0].t <= this.t) this.launch(this.rockets.shift(), cb.launch);
    const g = 9, P = this.p, V = this.v;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3;
      this.life[i] -= dt;
      const kind = this.kind[i];
      if (kind === 1 && (V[k + 1] < 2 || this.life[i] <= 0)) {
        this.burst(i, cb.burst);
        this.life[i] = 0;
      } else if (kind === 1 && Math.random() < 0.9) {
        // the rocket's trail
        this.add(P[k], P[k + 1], P[k + 2], (Math.random() - 0.5) * 1.5, -1 - Math.random() * 2, (Math.random() - 0.5) * 1.5, 1, 0.7, 0.35, 0.35 + Math.random() * 0.3, 0.28, 2.5, 3);
      }
      const d = Math.exp(-dt * this.drag[i]);
      V[k] *= d; V[k + 1] = V[k + 1] * d - (kind === 1 ? g : g * 0.35) * dt; V[k + 2] *= d;
      P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt;
    }
    // drop the dead: swap the last live one in
    for (let i = 0; i < this.n; i++) {
      while (i < this.n && this.life[i] <= 0) {
        const j = --this.n;
        if (j === i) break;
        const a = i * 3, b = j * 3;
        for (let q = 0; q < 3; q++) { P[a + q] = P[b + q]; V[a + q] = V[b + q]; this.c[a + q] = this.c[b + q]; }
        this.life[i] = this.life[j]; this.life0[i] = this.life0[j]; this.sz[i] = this.sz[j];
        this.drag[i] = this.drag[j]; this.kind[i] = this.kind[j]; this.pal[i] = this.pal[j]; this.style[i] = this.style[j];
      }
    }
    // to the GPU
    const pos = this.aPos.array, col = this.aCol.array, size = this.aSize.array;
    for (let i = 0; i < this.n; i++) {
      const k = i * 3, q = i * 4, u = this.life[i] / this.life0[i], kind = this.kind[i];
      pos[k] = P[k]; pos[k + 1] = P[k + 1]; pos[k + 2] = P[k + 2];
      // hot and white at first, then the colour, fading at the end
      const hot = kind === 0 || kind === 2 ? Math.max(0, (u - 0.82) / 0.18) : 0;
      col[q] = this.c[k] + (1 - this.c[k]) * hot;
      col[q + 1] = this.c[k + 1] + (1 - this.c[k + 1]) * hot;
      col[q + 2] = this.c[k + 2] + (1 - this.c[k + 2]) * hot;
      let a = Math.min(1, u * 2.2);
      if (kind === 2 && u < 0.6) a *= Math.random() < 0.5 ? 1 : 0.15;   // crackle: glitter at the end
      col[q + 3] = a;
      size[i] = this.sz[i] * (kind === 1 ? 1 : 0.6 + 0.4 * Math.min(1, u * 1.5));
    }
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aSize.needsUpdate = true;
    this.points.geometry.setDrawRange(0, this.n);
    // sizes in metres: pixels per metre at one metre away
    this.mat.uniforms.scale.value = (this.day ? 1.35 : 1) * viewH / (2 * Math.tan((camera.fov * Math.PI) / 360));
    if (!this.active) this.points.visible = false;
  }

  dispose() {
    this.scene.remove(this.points);
    this.points.geometry.dispose();
    this.mat.uniforms.map.value.dispose();
    this.mat.dispose();
  }
}
