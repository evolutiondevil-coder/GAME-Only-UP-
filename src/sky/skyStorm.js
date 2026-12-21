// „НЕБЕСЕН ПЪТ“ — небето над първите две зони: слоеве облаци (морето отдолу,
// основата и върхът на буреносния облак), дъждът, ивиците на вятъра,
// гръмоотводите с искрите и светкавицата, ветропоказателите над бурята.
// Всичко е евтино: дъждът и вятърът са частици, които видеокартата мести сама
// (позициите се „навиват“ около камерата), облачните слоеве са по един меш.
import * as THREE from 'three';
import { box, cylinder, place } from '../real/geometry.js';
import { rod, PAINT } from '../real/platforms.js';
import { mulberry32 } from '../rng.js';
import { SKY } from './skyConfig.js';
import { fxTexture } from '../real/fxTextures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const STEEL = 'painted:' + PAINT.grey;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// кръгъл слой облаци около камерата: гъсто отблизо, рядко отдалеч; далечното
// не се отрязва от далечната равнина на камерата, а остава „фон“
function ringGeometry(NR = 30, NS = 72) {
  const pos = [], idx = [];
  pos.push(0, 0, 0);
  for (let i = 1; i <= NR; i++) {
    const r = Math.pow(i / NR, 2.2);
    for (let j = 0; j < NS; j++) { const a = (j / NS) * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  }
  for (let j = 0; j < NS; j++) idx.push(0, 1 + ((j + 1) % NS), 1 + j);
  for (let i = 1; i < NR; i++) {
    const a0 = 1 + (i - 1) * NS, b0 = 1 + i * NS;
    for (let j = 0; j < NS; j++) {
      const j1 = (j + 1) % NS;
      idx.push(a0 + j, a0 + j1, b0 + j, a0 + j1, b0 + j1, b0 + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function cloudLayerMaterial(renderer) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tCl: { value: fxTexture(renderer, 'clouds') }, uTime: { value: 0 }, uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() },
      uFog: { value: new THREE.Color() }, uFogD: { value: 0.002 }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uWind: { value: new THREE.Vector2(SKY.WIND_DIR.X, SKY.WIND_DIR.Z) },
      uScale: { value: 0.0105 }, uCover: { value: new THREE.Vector2(0.28, 0.62) }, uFlash: { value: 0 },
    },
    vertexShader: `varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
        // далеч зад далечната равнина: остава като фон, вместо да се отреже
        if (gl_Position.w > 1300.0) gl_Position.z = gl_Position.w * 0.999995;
      }`,
    fragmentShader: `
      uniform vec3 uLit, uShade, uDeep, uFog; uniform float uTime, uFogD, uScale, uFlash; uniform vec2 uSun, uWind, uCover;
      varying vec3 vW;
      uniform sampler2D tCl;
      // купчини, раздробени на къдри; голямата форма се чете още веднъж в едър мащаб, за да не се повтаря
      float heap(vec2 p, float near){ return texture2D(tCl, p).r * 0.5 + texture2D(tCl, p * 0.27 + 0.4).r * 0.32 + texture2D(tCl, p * 3.7 + 0.2).g * 0.2 * near + 0.1 * (1.0 - near) - 0.07; }
      void main(){
        vec3 toE = vW - cameraPosition; float dist = length(toE), near = 1.0 / (1.0 + dist * 0.0022);
        vec2 p = (vW.xz * uScale + uWind * uTime * 0.004) * 0.115;
        float n = heap(p, near);
        // (издутите купчини закриват това зад тях: малко изместване по погледа)
        p -= toE.xz / max(20.0, abs(toE.y)) * (n - 0.5) * 0.014 * near;
        n = heap(p, near);
        // светлото е откъм слънцето: сравняваме с точки, отместени към него
        float n2 = heap(p + uSun * 0.009, near), n3 = heap(p + uSun * 0.03, near);
        float light = clamp(0.56 + (n - n2) * 3.4 + (n - n3) * 1.7, 0.0, 1.0);
        float cover = smoothstep(uCover.x, uCover.y, n);
        vec3 col = mix(uDeep, mix(uShade, uLit, light), cover);
        col += vec3(0.75, 0.8, 0.95) * uFlash * (0.4 + 0.6 * n);
        float fd = uFogD * dist; float f = 1.0 - exp(-fd * fd);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, f);
      }`,
    toneMapped: false, depthWrite: true, side: THREE.DoubleSide,
  });
}

export class CloudLayer {
  constructor(scene, renderer) {
    this.mesh = new THREE.Mesh(ringGeometry(), cloudLayerMaterial(renderer));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -5;
    scene.add(this.mesh);
    this.u = this.mesh.material.uniforms;
  }
  // y: височина на слоя; R: радиус (докъдето стига до хоризонта)
  place(cam, y, R) {
    this.mesh.position.set(cam.x, y, cam.z);
    this.mesh.scale.set(R, 1, R);
  }
}

// ============================================================================
// частици около камерата, които видеокартата мести сама (дъжд, вятър)
function streakMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uCam: { value: new THREE.Vector3() }, uOff: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3(0, -1, 0) }, uA: { value: 0 }, uLen: { value: 1 }, uBox: { value: 24 }, uColor: { value: new THREE.Color(color) } },
    vertexShader: `
      attribute vec3 aSeed; attribute float aEnd;
      uniform vec3 uCam, uWind, uOff; uniform float uLen, uBox;
      varying float vA;
      void main(){
        // uOff: докъдето са стигнали частиците (натрупва се на процесора)
        vec3 p = aSeed * uBox + mod(uOff, uBox);
        vec3 o = uCam - uBox * 0.5;
        p = mod(p - o, uBox) + o;
        p -= normalize(uWind) * uLen * aEnd;
        // по-слабо в краищата на кутията и съвсем отблизо
        float d = length(p - uCam);
        vA = (1.0 - aEnd * 0.8) * smoothstep(0.6, 2.5, d) * (1.0 - smoothstep(uBox * 0.35, uBox * 0.5, d));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uA; varying float vA;
      void main(){ gl_FragColor = vec4(uColor, uA * vA);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, toneMapped: false,
  });
}
function streaks(n, seed) {
  const rnd = mulberry32(seed);
  const s = new Float32Array(n * 6), e = new Float32Array(n * 2), p = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const x = rnd(), y = rnd(), z = rnd();
    s.set([x, y, z, x, y, z], i * 6);
    e[i * 2] = 0; e[i * 2 + 1] = 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(s, 3));
  g.setAttribute('aEnd', new THREE.BufferAttribute(e, 1));
  return g;
}

// ============================================================================
export class SkyStorm {
  constructor(world) {
    this.world = world;
    const { scene, level, lib } = world;
    const Q = world.Q;
    // --- облачните слоеве
    this.sea = new CloudLayer(scene, world.renderer);
    this.storm = new CloudLayer(scene, world.renderer);
    // --- дъждът (само в бурята)
    const nr = SKY.RAIN[world.quality] || SKY.RAIN.medium;
    this.rain = new THREE.LineSegments(streaks(nr, 5), streakMaterial(0xc9d3de));
    this.rain.frustumCulled = false;
    this.rain.material.uniforms.uBox.value = 22;
    this.rain.material.uniforms.uLen.value = 0.75;
    scene.add(this.rain);
    // --- ивиците на вятъра (порив, ветрова лента)
    this.wind = new THREE.LineSegments(streaks(Q.streaks, 6), streakMaterial(0xffffff));
    this.wind.frustumCulled = false;
    this.wind.material.uniforms.uBox.value = 26;
    this.wind.material.uniforms.uLen.value = 2.6;
    scene.add(this.wind);
    this.windVis = { x: 0, z: 0, k: 0, warn: 0 };


    // --- гръмоотводите: мачта с медно връхче и заземяване (неподвижни)
    const parts = [];
    for (const r of level.rods) {
      parts.push({ geo: rod(V(r.x, r.y0, r.z), V(r.x, r.y1, r.z), 0.07, 6), mat: STEEL });
      parts.push({ geo: place(new THREE.ConeGeometry(0.09, 0.6, 8), r.x, r.y1 + 0.3, r.z), mat: 'gold' });
      parts.push({ geo: place(cylinder(0.32, 0.25, 0.03, [1, 1], 10), r.x, r.y0 + 0.12, r.z), mat: 'painted:' + PAINT.dark });
      for (const a of [0.4, 2.5, 4.6]) parts.push({ geo: rod(V(r.x, r.y1 - 1.2, r.z), V(r.x + Math.cos(a) * 1.4, r.y0 + 0.05, r.z + Math.sin(a) * 1.4), 0.015, 3), mat: STEEL });
      // предупредителна табела на мачтата
      parts.push({ geo: place(box(0.36, 0.36, 0.03, 0.01, [1, 1]), r.x, r.y0 + 1.6, r.z + 0.08), mat: 'painted:' + PAINT.yellow });
    }
    // --- ветропоказатели в краищата на ветровите ленти (над бурята)
    this.socks = [];
    const sockMat = world.sockMaterial();
    const sockGeo = new THREE.CylinderGeometry(0.26, 0.12, 1.3, 10, 1, true).rotateZ(-Math.PI / 2).translate(0.65, 0, 0);
    const uv = sockGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i));
    for (const w of level.winds) {
      for (const id of w.ends || []) {
        const c = level.colliders[id];
        const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
        // на ъгъла на гредата, откъм вятъра
        const side = -Math.sign(w.dx * cs - w.dz * sn) || 1;
        const lx = side * (c.hx - 0.08), lz = (id === w.ends[0] ? -1 : 1) * (c.hz - 0.1);
        const x = c.x + lx * cs + lz * sn, z = c.z - lx * sn + lz * cs, top = c.y + c.hy;
        parts.push({ geo: rod(V(x, top, z), V(x, top + 2.1, z), 0.03, 5), mat: STEEL });
        const m = new THREE.Mesh(sockGeo, sockMat);
        m.position.set(x, top + 2.0, z);
        m.rotation.y = -Math.atan2(w.dz, w.dx);
        scene.add(m);
        this.socks.push({ m, w, ph: id * 1.7 });
      }
    }
    this.parts = parts;

    // --- светещите връхчета и искрите на гръмоотводите (по един меш за всички)
    const glow = world.glow;
    const nRod = Math.max(1, level.rods.length);
    const tipG = new THREE.BufferGeometry();
    tipG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nRod * 3), 3));
    tipG.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nRod * 3), 3));
    level.rods.forEach((r, i) => tipG.attributes.position.setXYZ(i, r.x, r.y1 + 0.45, r.z));
    this.tips = new THREE.Points(tipG, new THREE.PointsMaterial({ map: glow, size: 2.6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
    this.tips.frustumCulled = false;
    scene.add(this.tips);
    const NS = 10;
    const spG = new THREE.BufferGeometry();
    spG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nRod * NS * 3), 3));
    spG.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nRod * NS * 3), 3));
    this.sparks = new THREE.Points(spG, new THREE.PointsMaterial({ map: glow, size: 0.35, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
    this.sparks.frustumCulled = false;
    scene.add(this.sparks);
    this.NS = NS;
    this.rnd = mulberry32(31);

    // --- мълнията: начупена линия от облака до гръмоотвода (сменя се при всеки удар)
    this.boltMat = new THREE.MeshBasicMaterial({ color: 0xeef2ff, toneMapped: false, fog: false, transparent: true });
    this.bolt = null;
    this.boltT = 0;
    this.boltGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xcfe0ff, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    this.boltGlow.visible = false;
    scene.add(this.boltGlow);
    this.flash = 0;           // светването на небето (0..1)
    void lib;
  }

  // удар в гръмоотвод i: нова мълния
  strike(i) {
    const r = this.world.level.rods[i];
    if (!r) return;
    if (this.bolt) { this.world.scene.remove(this.bolt); this.bolt.geometry.dispose(); }
    const rnd = this.rnd;
    const geos = [];
    let p = V(r.x + (rnd() - 0.5) * 30, r.y1 + 70, r.z + (rnd() - 0.5) * 30);
    const end = V(r.x, r.y1 + 0.6, r.z);
    const N = 14;
    for (let k = 1; k <= N; k++) {
      const t = k / N;
      const q = p.clone().lerp(end, 1 / (N - k + 1));
      if (k < N) { q.x += (rnd() - 0.5) * 5 * (1 - t); q.z += (rnd() - 0.5) * 5 * (1 - t); }
      geos.push(rod(p, q, 0.09 * (1.4 - t * 0.6), 4));
      // разклонения
      if (k < N - 3 && rnd() < 0.35) {
        const b = q.clone().add(V((rnd() - 0.5) * 8, -3 - rnd() * 5, (rnd() - 0.5) * 8));
        geos.push(rod(q, b, 0.04, 3));
      }
      p = q;
    }
    const g = new THREE.BufferGeometry();
    // (сливаме ръчно: тези пръчки нямат еднакви атрибути с другите)
    const merged = geos.length ? mergeRods(geos) : g;
    this.bolt = new THREE.Mesh(merged, this.boltMat);
    this.bolt.frustumCulled = false;
    this.world.scene.add(this.bolt);
    this.boltT = 0.22;
    this.boltGlow.position.set(r.x, r.y1 + 0.6, r.z);
    this.boltGlow.scale.setScalar(9);
    this.boltGlow.visible = true;
    this.flash = Math.max(this.flash, 1);
  }
  // далечна гръмотевица: само небето светва за миг
  farFlash(k = 0.45) { this.flash = Math.max(this.flash, k); }

  // всеки кадър. cam: камерата; s: атмосферата; weather: времето; T: часовникът на опасностите
  update(dt, t, cam, s, weather, T, fogOut, lit, shade) {
    const y = cam.y;
    const B = SKY.STORM.BASE, TOP = SKY.STORM.TOP;
    // --- облачните слоеве
    const dip = SKY.EARTH.DIP * smooth(SKY.EARTH.FROM, SKY.EARTH.TO, y);
    const tanA = Math.tan(Math.max(dip, 0.0) + 0.012);
    const below = y < B - 2, above = y > TOP + 2;
    // морето отдолу: само под бурята (над нея върхът на облака го закрива)
    this.sea.mesh.visible = y < TOP;
    if (this.sea.mesh.visible) this.sea.place(cam, SKY.CLOUD_SEA_Y, Math.min(60000, Math.max(2600, (y - SKY.CLOUD_SEA_Y) / tanA)));
    // буреносният облак: отдолу — тъмен таван; отгоре — огряни върхове; вътре — нищо (мъгла и дъжд)
    this.storm.mesh.visible = below || above;
    if (below) this.storm.place(cam, B, 5200);
    else if (above) this.storm.place(cam, TOP - 2, Math.min(60000, Math.max(2600, (y - TOP) / tanA)));
    const su = this.sea.u, stu = this.storm.u;
    for (const u of [su, stu]) { u.uTime.value = t; u.uSun.value.set(this.world.sunDir.x, this.world.sunDir.z).normalize(); u.uFog.value.copy(fogOut); }
    su.uLit.value.copy(lit); su.uShade.value.copy(shade).lerp(lit, 0.35); su.uDeep.value.copy(shade).multiplyScalar(0.82); su.uFogD.value = s.fogD * 0.55;
    if (below) {
      // таванът на бурята: тъмен, тежък, с по-светли гънки
      const k = smooth(B - 260, B - 20, y);
      stu.uLit.value.setRGB(0.36, 0.39, 0.44).lerp(s.fogC, 0.3);
      stu.uShade.value.setRGB(0.22, 0.24, 0.28);
      stu.uDeep.value.setRGB(0.17, 0.18, 0.21);
      stu.uFogD.value = s.fogD * (0.7 + k * 0.6);
      stu.uScale.value = 0.006;
      stu.uCover.value.set(0.2, 0.7);
    } else if (above) {
      stu.uLit.value.copy(lit).multiplyScalar(1.02);
      stu.uShade.value.copy(shade).lerp(lit, 0.45);
      stu.uDeep.value.copy(shade).multiplyScalar(0.9);
      stu.uFogD.value = s.fogD * 0.5;
      stu.uScale.value = 0.0085;
      stu.uCover.value.set(0.22, 0.58);
    }
    stu.uFlash.value = below ? this.flash * 0.6 : 0;

    // --- дъжд: в бурята (и малко под нея)
    const rainK = smooth(B - 30, B + 8, y) * (1 - smooth(TOP - 10, TOP + 2, y));
    this.rain.visible = rainK > 0.01;
    const vw = weather ? weather.visualWind(cam.x, y, cam.z, T, this.windVis) : this.windVis;
    if (this.rain.visible) {
      const u = this.rain.material.uniforms;
      // (изминатият път се натрупва: при порив дъждът завива, без да „скача“)
      u.uWind.value.set(vw.x * 6, -15, vw.z * 6);
      u.uOff.value.addScaledVector(u.uWind.value, dt);
      wrap(u.uOff.value, u.uBox.value);
      u.uCam.value.copy(cam);
      u.uA.value = 0.32 * rainK;
    }
    // --- вятърът: ивици при порив и в лентите над бурята
    const windA = vw.k > 0.42 ? Math.min(1, (vw.k - 0.42) * 1.8) : 0;
    this.wind.visible = windA > 0.01 && y > B - 20 && y < SKY.EARTH.TO;
    if (this.wind.visible) {
      const u = this.wind.material.uniforms;
      const l = Math.hypot(vw.x, vw.z) || 1;
      u.uWind.value.set(vw.x / l * 13, -0.3, vw.z / l * 13);
      u.uOff.value.addScaledVector(u.uWind.value, dt);
      wrap(u.uOff.value, u.uBox.value);
      u.uCam.value.copy(cam);
      u.uA.value = 0.22 * windA;
    }
    // --- ветропоказателите: пълни, когато лентата духа
    for (const sk of this.socks) {
      const k = 0.8 + 0.2 * Math.sin(T * 0.7 + sk.w.ph);
      sk.m.rotation.z = -0.55 * (1 - k) - 0.05 + Math.sin(t * 7 + sk.ph) * 0.05;
      sk.m.rotation.x = Math.sin(t * 5.3 + sk.ph) * 0.12;
    }
    // --- гръмоотводите: връхчето свети и пращи преди удара
    if (weather && weather.rods.length) {
      const tc = this.tips.geometry.attributes.color, sp = this.sparks.geometry.attributes, NS = this.NS;
      const rods = this.world.level.rods;
      for (let i = 0; i < rods.length; i++) {
        const st = weather.rods[i], r = rods[i];
        const near = Math.abs(r.y1 - y) < 90;
        const w = near ? st.warn : 0;
        const fl = (0.5 + 0.5 * Math.sin(t * 60 + i)) * w;
        const k = Math.min(1, w * 0.4 + fl * 0.8 + st.flash);
        tc.setXYZ(i, 0.55 * k, 0.7 * k, 1.0 * k);
        for (let j = 0; j < NS; j++) {
          const on = w > 0 && this.rnd() < 0.5 + w * 0.5;
          const a = this.rnd() * Math.PI * 2, rr = this.rnd() * 0.6 * (0.4 + w), h = this.rnd() * 1.2;
          sp.position.setXYZ(i * NS + j, r.x + Math.cos(a) * rr, r.y1 + 0.6 - h, r.z + Math.sin(a) * rr);
          const c = on ? 0.6 + this.rnd() * 0.4 : 0;
          sp.color.setXYZ(i * NS + j, c * 0.8, c * 0.9, c);
        }
      }
      tc.needsUpdate = true; sp.position.needsUpdate = true; sp.color.needsUpdate = true;
    }
    // --- мълнията и светването
    if (this.boltT > 0) {
      this.boltT -= dt;
      const on = this.boltT > 0;
      this.bolt.visible = on && (this.boltT > 0.14 || this.boltT % 0.06 < 0.035);   // трепти
      this.boltMat.opacity = Math.min(1, this.boltT * 8);
      this.boltGlow.visible = on;
      this.boltGlow.material.opacity = Math.min(1, this.boltT * 6);
    }
    this.flash = Math.max(0, this.flash - dt * 5);
  }
}

const wrap = (v, b) => { v.x = ((v.x % b) + b) % b; v.y = ((v.y % b) + b) % b; v.z = ((v.z % b) + b) % b; };

// пръчките (rod) имат еднакви атрибути: сливаме ги в една геометрия
function mergeRods(list) {
  let n = 0, ni = 0;
  for (const g of list) { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(n * 3), idx = new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const g of list) {
    const p = g.attributes.position;
    pos.set(p.array, o * 3);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi++] = g.index.array[i] + o;
    else for (let i = 0; i < p.count; i++) idx[oi++] = i + o;
    o += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
