// „НЕБЕСЕН ПЪТ“ — реалистичното небе. Наследява общия реалистичен свят
// (материали, знамена, финал, птици), но рисува свое небе:
//   • лек градиентен шейдър: топло синьо → наситено синьо → почти черно горе,
//     слънце с ореол, звезди денем най-горе;
//   • море от облаци отдолу (една равнина с шейдър) и облаци-билбордове на
//     слоеве (instancing, алфа текстура) — паралакс без обемни облаци;
//   • мека мъгла по височина — тя крие и далечните неща;
//   • без истински сенки: по платформите се движат сенки от облаци (шум в шейдъра);
//   • балони (instancing), въжета, кошници, дирижабли, метеостанция, сонди;
//   • буреносният облак (таван отдолу, огрени върхове отгоре), дъжд, мълнии,
//     ивици на вятъра; най-горе — тъмно небе, звезди и извивката на Земята.
// Далечното не се рисува: платформите — по разстояние (SKY.DRAW), всичко
// останало — там, където мъглата и без това го скрива.
import * as THREE from 'three';
import { makeCloth, poleGeometry, poleMaterial } from '../real/flag.js';
import { RealWorld } from '../real/RealWorld.js';
import { LOOK } from '../real/look.js';
import { fxTexture } from '../real/fxTextures.js';
import { buildPlatforms, DrawCull, setShown } from '../real/platforms.js';
import { box, cylinder, merge, place } from '../real/geometry.js';
import { rod, PAINT, RIM } from '../real/platforms.js';
import { mulberry32 } from '../rng.js';
import { SKY } from './skyConfig.js';
import { skyParts, bridgeParts, lineParts, burnerParts } from './skyParts.js';
import { STATION } from './skyPosts.js';
import { envelopeAtlas, gasNetTexture, wickerTexture, netTexture, signTexture, moteTexture, ENVELOPE_PALETTES } from './skyTextures.js';
import { envelopeOf } from './skyCourse.js';
import { Airships } from './skyAirships.js';
import { SkyStorm } from './skyStorm.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const STEEL = 'painted:' + PAINT.grey;

// ключовете на атмосферата: цветовете като THREE.Color (линейни)
const KEYS = SKY.ATMO.map((k) => ({
  ...k, zenC: new THREE.Color(k.zen), horC: new THREE.Color(k.hor), fogC: new THREE.Color(k.fog), sunC: new THREE.Color(k.sun),
}));

// въже точно пред камерата не бива да закрива героя: съвсем отблизо то
// се разрежда на точици (без прозрачност — евтино и без сортиране)
function nearFade(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = 'varying vec3 vFadeW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vFadeW = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = 'varying vec3 vFadeW;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float fd = distance(vFadeW, cameraPosition);
        if (fd < 3.4) { float th = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (th > (fd - 0.8) / 2.6) discard; } }`);
  };
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '|near-fade';
  return mat;
}

export class SkyWorld extends RealWorld {
  constructor(scene, level, renderer, opts = {}) {
    // (настройките за качество трябват още по време на строенето)
    SkyWorld.pendingQ = SKY.QUALITY[opts.quality] || SKY.QUALITY.medium;
    SkyWorld.pendingSigns = opts.signText || null;
    super(scene, level, renderer, opts);
  }

  // ------------------------------------------------------------------ какво сменя тази карта
  useShadows() { return false; }   // само сенки от облаци (текстура) и мека сянка под героя
  skyKeys() { return KEYS; }
  textureNames() { return ['wood', 'painted', 'rock', 'diamond']; }
  cloudAt() { return 0; }
  progressOf(focus, camera) { return focus ? focus.y : camera.position.y; }
  sample(h) {
    const keys = this.keys;
    let i = 0;
    while (i < keys.length - 2 && h > keys[i + 1].y) i++;
    const a = keys[i], b = keys[i + 1], k = smooth(a.y, b.y, h);
    const o = {};
    for (const key of ['fogD', 'sunI', 'exp', 'halo']) o[key] = lerp(a[key], b[key], k);
    o.env = 0.7;
    o.zenC = a.zenC.clone().lerp(b.zenC, k);
    o.horC = a.horC.clone().lerp(b.horC, k);
    o.fogC = a.fogC.clone().lerp(b.fogC, k);
    o.sunC = a.sunC.clone().lerp(b.sunC, k);
    o.stars = smooth(SKY.STARS_FROM, SKY.STARS_FROM + 60, h);
    return o;
  }
  // знамето е встрани на площадката (не зад героя: там е камерата при връщане)
  flagOut(c) {
    const cp = this.level.checkpoints.find((k) => k.id === c.id);
    const dx = cp ? cp.nx - c.x : 1, dz = cp ? cp.nz - c.z : 0, l = Math.hypot(dx, dz) || 1;
    // вдясно от посоката към следващата площадка
    return { x: -dz / l, z: dx / l };
  }

  // ------------------------------------------------------------------ небето
  buildSky() {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uHalo: { value: 0.5 }, uStars: { value: 0 }, uFogColor: { value: new THREE.Color() }, uFogMix: { value: 1 },
        uDip: { value: 0 }, uLimb: { value: 0 }, tCl: { value: fxTexture(this.renderer, 'clouds') }, uCirrus: { value: 0.5 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main(){
          vec4 w = modelMatrix * vec4(position, 1.0);
          vDir = w.xyz - cameraPosition;
          gl_Position = projectionMatrix * viewMatrix * w;
          gl_Position.z = gl_Position.w;
        }`,
      fragmentShader: `
        uniform vec3 uZen, uHor, uSunC, uSunDir, uFogColor; uniform float uHalo, uStars, uFogMix, time, uDip, uLimb, uCirrus; uniform sampler2D tCl;
        varying vec3 vDir;
        float sh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main(){
          vec3 d = normalize(vDir);
          // най-горе хоризонтът пада под хоризонталата: Земята е кълбо
          float h = d.y + uDip;
          // градиент: хоризонт → зенит
          vec3 col = mix(uHor, uZen, smoothstep(0.0, 1.0, pow(clamp(h, 0.0, 1.0), 0.42)));
          col = mix(col, uHor * 1.05, exp(-abs(h) * 26.0) * 0.35);
          // слънцето: диск, тесен ореол и широко сияние
          float cs = clamp(dot(d, uSunDir), 0.0, 1.0);
          col += uSunC * (pow(cs, 900.0) * 1.2 + pow(cs, 64.0) * 0.28 * uHalo + pow(cs, 7.0) * 0.09 * uHalo);
          col = mix(col, uSunC * 4.0, smoothstep(0.99962, 0.99978, cs));
          // перести облаци много високо: тънки нишки, разчесани от вятъра
          if (uCirrus > 0.01 && h > 0.02) {
            vec2 q = d.xz / (h + 0.16) * 0.13 + vec2(time * 0.00035, time * 0.0001);
            float st = texture2D(tCl, q).b * 0.65 + texture2D(tCl, q * 2.6 + 0.3).b * 0.35, pt = texture2D(tCl, q.yx * 0.37 + 0.1).a;
            float ci = smoothstep(0.42, 0.85, st * 0.8 + (pt - 0.5) * 1.3) * smoothstep(0.02, 0.22, h) * uCirrus;
            col = mix(col, uSunC * (0.82 + 0.5 * pow(cs, 6.0)), ci * 0.62);
          }
          // звезди (само най-горе, където небето е почти черно)
          if (uStars > 0.001) {
            vec3 q = d * 240.0; vec3 id = floor(q); float r = sh(id);
            float star = step(0.9972, r) * smoothstep(0.45, 0.05, length(fract(q) - 0.5));
            col += vec3(star * uStars * (0.6 + 0.4 * sin(time * 1.7 + r * 60.0))) * smoothstep(0.02, 0.2, h);
          }
          // тънката синя ивица на атмосферата над ръба на Земята
          col += vec3(0.32, 0.55, 1.0) * uLimb * (exp(-abs(h) * 70.0) * 0.55 + exp(-max(h, 0.0) * 14.0) * 0.12);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          // под хоризонта: мараня над морето от облаци
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, smoothstep(0.03, -0.1, h) * uFogMix);
        }`,
      side: THREE.BackSide, depthWrite: false, toneMapped: false,
    });
    const sky = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    sky.scale.setScalar(1000);
    sky.frustumCulled = false;
    sky.renderOrder = 50;   // след всичко плътно: само където нищо не го закрива
    this.scene.add(sky);
    this.sky = sky;
    this.sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - SKY.SUN.ELEV), THREE.MathUtils.degToRad(SKY.SUN.AZIM));
  }

  setSkyUniforms(u, s, forEnv = false) {
    u.uSunDir.value.copy(this.sunDir);
    u.uZen.value.copy(s.zenC);
    u.uHor.value.copy(s.horC);
    u.uSunC.value.copy(s.sunC);
    u.uHalo.value = s.halo;
    u.uStars.value = forEnv ? 0 : s.stars;
    u.uCirrus.value = forEnv ? 0 : 0.85 * (1 - s.stars);
    u.uFogColor.value.copy(s.fogC);
  }

  buildLights() {
    super.buildLights();
    this.sun.castShadow = false;
    // небето отвсякъде: синкаво отгоре, светло (от облаците) отдолу
    this.hemi.color.set(0xbcd4ff);
    this.hemi.groundColor.set(0xd8dde4);
  }

  // ------------------------------------------------------------------ строене
  build() {
    const { scene, level, lib } = this;
    this.Q = SkyWorld.pendingQ;
    this.signText = SkyWorld.pendingSigns;
    this.hs = 0;
    this.csT = { value: 0 };            // време за сенките от облаците
    this.registerMaterials();
    this.resolveHangs();

    // (товарът на финала е отделно: излита с балона)
    const { dyn, statics } = buildPlatforms(scene, level, lib, { parts: skyParts(), extras: null, band: (c) => 's' + Math.floor((c.y + 40) / 30), skip: (c) => c.kind === 'goal' });
    this.dyn = dyn;
    this.cull = new DrawCull(dyn, statics);
    this.glow = moteTexture();
    this.airships = new Airships(this);
    this.airship = this.airships.first;
    this.storm = new SkyStorm(this);
    this.buildDecor();
    this.buildBalloons();
    this.buildStation();
    this.buildSigns();
    this.buildCheckpoints();
    for (const f of this.flags) this.cull.items.push({ o: f.g, x: f.g.position.x, y: f.g.position.y + 1.8, z: f.g.position.z, r: 2.5, d: null, small: true });
    this.buildGoal();
    this.buildPayload();
    this.buildCloudBillboards();
    this.buildSoftClouds();
    this.buildThermals();
    this.buildProbes();
    this.buildBirds();
    this.buildLiftCable();
    // сенки от облаци по всичко плътно
    for (const m of this.lib.cache.values()) this.cloudShadow(m);
    for (const m of this.extraMats) this.cloudShadow(m);
    this.collectFar();
  }

  registerMaterials() {
    const lib = this.lib;
    const reg = (key, m) => { lib.cache.set(key, m); lib.cache.set(key + '#rim', m); };
    reg('rope', nearFade(new THREE.MeshStandardMaterial({ color: 0x9a8360, roughness: 0.95 })));
    reg('ropeOld', nearFade(new THREE.MeshStandardMaterial({ color: 0x8a7a64, roughness: 1 })));
    reg('leather', new THREE.MeshStandardMaterial({ color: 0x4a301c, roughness: 0.65 }));
    const wicker = wickerTexture();
    reg('wicker', new THREE.MeshStandardMaterial({ map: wicker, roughness: 0.85 }));
    const nt = netTexture();
    reg('net', new THREE.MeshStandardMaterial({ map: nt, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }));
    this.extraMats = [];
  }

  // въжетата на сандъчетата и мрежите: към най-близкия неподвижен балон над тях;
  // ако няма такъв — малък пилотен балон точно отгоре
  resolveHangs() {
    const level = this.level;
    for (const c of level.colliders) {
      const h = c.hang;
      if (!h || !h.auto) continue;
      const top = c.y + c.hy;
      let best = null, bs = Infinity;
      for (const b of level.balloons) {
        if (b.follow >= 0 || b.pilot) continue;
        const dy = b.y - top;
        if (dy < 4) continue;
        const dh = Math.hypot(b.x - c.x, b.z - c.z);
        if (dh > 12) continue;
        const sc = dh + dy * 0.35;
        if (sc < bs) { bs = sc; best = b; }
      }
      if (!best) {
        best = { type: 'gas', x: c.x, y: top + 6.5, z: c.z, s: 0.3, pal: 0, follow: -1, pilot: true, phase: c.id * 1.3 };
        level.balloons.push(best);
      }
      c.hang = { x: best.x, y: best.y, z: best.z, single: !h.two, two: !!h.two };
    }
  }

  // неподвижни части: мостове, въжени линии, горелки на неподвижните балони, мрежи на газовите
  buildDecor() {
    const level = this.level;
    const parts = [...bridgeParts(level)];
    const loadNear = (x, z, R = 9) => {
      let best = null, bd = R;
      for (const b of level.balloons) { if (b.follow >= 0) continue; const d = Math.hypot(b.x - x, b.z - z); if (d < bd) { bd = d; best = b; } }
      return best;
    };
    parts.push(...lineParts(level, loadNear), ...this.airships.fanParts, ...this.storm.parts);
    for (const b of level.balloons) {
      if (b.follow >= 0) continue;
      if (b.type === 'hot') burnerParts(parts, V(b.x, b.y, b.z));
      else {
        // газов балон: шнуровете на мрежата слизат до товарния пръстен
        const e = envelopeOf(b);
        const n = 8;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          const p = V(e.x + Math.cos(a) * e.r * 0.72, e.y - e.r * 0.69, e.z + Math.sin(a) * e.r * 0.72);
          parts.push({ geo: rod(p, V(b.x, b.y + 0.1, b.z), 0.02 + 0.01 * (b.s || 1), 4), mat: 'rope' });
        }
        parts.push({ geo: place(new THREE.TorusGeometry(0.28 * (b.s || 1) + 0.1, 0.04, 6, 14).rotateX(Math.PI / 2), b.x, b.y + 0.1, b.z), mat: STEEL });
      }
    }
    // слети по материал и по височина (далечните пояси се скриват наведнъж)
    const buckets = new Map();
    for (const p of parts) {
      const pos = p.geo.attributes.position;
      const y = pos.getY(0);
      const key = Math.floor((y + 40) / 30);
      if (!buckets.has(key)) buckets.set(key, new Map());
      const b = buckets.get(key);
      if (!b.has(p.mat)) b.set(p.mat, []);
      b.get(p.mat).push(p.geo);
    }
    for (const b of buckets.values()) for (const { geo, mat } of this.lib.batch(b, true)) {
      const m = new THREE.Mesh(geo, mat);
      this.scene.add(m);
      m.geometry.computeBoundingSphere();
      const b = m.geometry.boundingSphere;
      this.cull.items.push({ o: m, x: b.center.x, y: b.center.y, z: b.center.z, r: b.radius, d: null });
    }
  }

  // ------------------------------------------------------------------ балони
  // три вида (горещ въздух, газов, латексов метеорологичен), по един
  // InstancedMesh; всеки кадър се рисуват само тези, които мъглата не крие
  buildBalloons() {
    const level = this.level;
    const hot = level.balloons.filter((b) => b.type === 'hot');
    const gas = level.balloons.filter((b) => b.type === 'gas');
    const lat = level.balloons.filter((b) => b.type === 'latex');
    // балон с горещ въздух: 16 клина, отвор долу, корона горе (височина ~11.4 м при s = 1)
    const prof = [[0.9, 0], [1.25, 0.6], [2.2, 2.2], [3.4, 3.9], [4.25, 5.6], [4.5, 7.0], [4.35, 8.4], [3.7, 9.7], [2.6, 10.7], [1.2, 11.3], [0.01, 11.45]];
    const hg = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 16);
    hg.computeVertexNormals();
    const envTex = envelopeAtlas();
    const hm = new THREE.MeshStandardMaterial({ map: envTex, roughness: 0.78, metalness: 0 });
    hm.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float aPal;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        vMapUv.y = (vMapUv.y * 0.98 + 0.01 + aPal) / ${ENVELOPE_PALETTES.toFixed(1)};`);
    };
    hm.customProgramCacheKey = () => 'sky-envelope';
    this.hotMesh = new THREE.InstancedMesh(hg, hm, Math.max(1, hot.length));
    this.hotPal = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, hot.length)), 1);
    hg.setAttribute('aPal', this.hotPal);
    this.hotMesh.frustumCulled = false;
    this.scene.add(this.hotMesh);
    // газов балон: светъл плат с мрежа (в бурята — потъмнял от дъжда)
    const gg = new THREE.SphereGeometry(4.2, 22, 14);
    const gt = gasNetTexture();
    gt.repeat.set(5, 3);
    const gm = new THREE.MeshStandardMaterial({ map: gt, roughness: 0.72 });
    this.gasMesh = new THREE.InstancedMesh(gg, gm, Math.max(1, gas.length));
    this.gasMesh.frustumCulled = false;
    this.gasMesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.scene.add(this.gasMesh);
    // латексов балон (изследователски, метеорологичен): гладък, бледо-кремав, леко издължен
    const lg = new THREE.SphereGeometry(5.0, 24, 16).scale(1, 1.08, 1);
    const lm = new THREE.MeshStandardMaterial({ color: 0xf1ebdc, roughness: 0.42, metalness: 0 });
    this.latMesh = new THREE.InstancedMesh(lg, lm, Math.max(1, lat.length));
    this.latMesh.frustumCulled = false;
    this.scene.add(this.latMesh);
    this.extraMats.push(hm, gm, lm);
    // далечните балони: същите материали, много по-малко триъгълници (от ~600 на ~100)
    const far = (geo, mat, n) => {
      const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    };
    const hgFar = new THREE.LatheGeometry(prof.filter((_, i) => i % 2 === 0 || i === prof.length - 1).map(([r, y]) => new THREE.Vector2(r, y)), 9);
    hgFar.computeVertexNormals();
    this.hotFarPal = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, hot.length)), 1);
    hgFar.setAttribute('aPal', this.hotFarPal);
    const gasFar = far(new THREE.SphereGeometry(4.2, 11, 7), gm, gas.length);
    gasFar.setColorAt(0, new THREE.Color(1, 1, 1));
    const gasCol = [0xffffff, 0xf3ecdc, 0xe6e8ea];
    this.balloonSets = [
      { mesh: this.hotMesh, far: far(hgFar, hm, hot.length), list: hot, lift: 1.3, up: 0, pal: (b) => b.pal % ENVELOPE_PALETTES },
      { mesh: this.gasMesh, far: gasFar, list: gas, lift: 1.0, up: 4.2, col: gas.map((b, i) => new THREE.Color(b.pilot ? 0xf0e6c8 : b.storm ? 0xb4b8bc : gasCol[i % 3])) },
      { mesh: this.latMesh, far: far(new THREE.SphereGeometry(5.0, 11, 7).scale(1, 1.08, 1), lm, lat.length), list: lat, lift: 1.2, up: 5.0 },
    ];
    this.updateBalloons(new THREE.Vector3(0, 0, 0), 1e9);
  }

  updateBalloons(cam, D) {
    const t = this.time, C = this.level.colliders;
    const NEAR = SKY.BALLOON_LOD[this.quality] || 70, N2 = NEAR * NEAR;
    const m4 = this.m4 || (this.m4 = new THREE.Matrix4()), q = this.q4 || (this.q4 = new THREE.Quaternion()), e = this.e4 || (this.e4 = new THREE.Euler());
    const pos = this.p4 || (this.p4 = new THREE.Vector3()), sc = this.s4 || (this.s4 = new THREE.Vector3());
    for (const S of this.balloonSets) {
      const { list } = S;
      let n = 0, nf = 0;
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        let x = b.x, y = b.y, z = b.z;
        if (b.follow >= 0) { const c = C[b.follow]; x = c.x + b.dx; y = c.y + b.dy; z = c.z + b.dz; }
        if (b.finale && this.finaleLift) y += this.finaleLift;
        const s = b.s || 1;
        const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, lim = D + 8 * s;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > lim * lim) continue;
        const isFar = d2 > N2 * s * s, mesh = isFar ? S.far : S.mesh, k = isFar ? nf : n;
        // балоните с горещ въздух се поклащат леко около отвора си
        const sw = b.type === 'hot' ? 0.022 : 0.012;
        e.set(Math.sin(t * 0.37 + b.phase) * sw, b.phase, Math.cos(t * 0.31 + b.phase * 1.7) * sw);
        q.setFromEuler(e);
        pos.set(x, y + S.lift * s + S.up * s, z);
        sc.set(s, s, s);
        m4.compose(pos, q, sc);
        mesh.setMatrixAt(k, m4);
        if (S.pal) (isFar ? this.hotFarPal : this.hotPal).array[k] = S.pal(b);
        if (S.col) mesh.setColorAt(k, S.col[i]);
        if (isFar) nf++; else n++;
      }
      for (const [mesh, c] of [[S.mesh, n], [S.far, nf]]) {
        mesh.count = c;
        mesh.visible = c > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (S.col && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      if (S.pal) { this.hotPal.needsUpdate = true; this.hotFarPal.needsUpdate = true; }
    }
  }

  // ------------------------------------------------------------------ метеостанцията на върха
  buildStation() {
    const lib = this.lib;
    const S = new Map();
    const add = (mat, geo) => { if (!S.has(mat)) S.set(mat, []); S.get(mat).push(geo); };
    const [mx, mz] = STATION.mast;
    add(STEEL, rod(V(mx, 0, mz), V(mx, 5.6, mz), 0.06, 8));
    add(STEEL, rod(V(mx - 0.8, 5.4, mz), V(mx + 0.8, 5.4, mz), 0.035, 6));
    for (const [dx, dz] of STATION.guys) add('rope', rod(V(mx, 5.0, mz), V(mx + dx, 0, mz + dz), 0.012, 3));  // обтяжки
    // ниска оградка около мачтата (обтяжките са вътре в нея; тя е твърда — skyPosts)
    const F = STATION.fence;
    for (const y of [0.55, 0.98]) add(STEEL, place(new THREE.TorusGeometry(F, 0.025, 4, 24).rotateX(Math.PI / 2), mx, y, mz));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; add(STEEL, rod(V(mx + Math.cos(a) * F, 0, mz + Math.sin(a) * F), V(mx + Math.cos(a) * F, 1.0, mz + Math.sin(a) * F), 0.03, 5)); }
    // ветропоказател (стрелката гледа срещу вятъра)
    add('painted:' + PAINT.white, place(box(0.9, 0.05, 0.08, 0.01, [1, 1]), mx - 0.8, 5.62, mz, Math.atan2(SKY.WIND_DIR.X, SKY.WIND_DIR.Z) + Math.PI / 2));
    add(STEEL, rod(V(mx - 0.8, 5.4, mz), V(mx - 0.8, 5.65, mz), 0.025, 5));
    // метеорологична будка: бяла, на крачета
    const [bx, bz] = STATION.box;
    add('painted:' + PAINT.white, place(box(0.8, 0.8, 0.65, 0.03, [1, 1]), bx, 1.55, bz));
    add('painted:' + PAINT.white, place(box(0.95, 0.06, 0.8, 0.02, [1, 1]), bx, 2.0, bz));
    for (const [dx, dz] of [[-0.3, -0.25], [0.3, -0.25], [0.3, 0.25], [-0.3, 0.25]]) add('painted:' + PAINT.white, rod(V(bx + dx, 0, bz + dz), V(bx + dx, 1.15, bz + dz), 0.03, 5));
    // слънчев панел
    const [px, pz] = STATION.panel;
    add(STEEL, rod(V(px, 0, pz), V(px, 1.1, pz), 0.04, 6));
    add('painted:1e2c44', place(box(1.2, 0.05, 0.8, 0.01, [1, 1]), px, 1.2, pz, 0, -0.6));
    // ветрилото на анемометъра се върти
    for (const [mat, geos] of S) this.scene.add(new THREE.Mesh(merge(geos), lib.get(mat, true)));
    const cups = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      cups.push(rod(V(0, 0, 0), V(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45), 0.012, 3));
      cups.push(place(new THREE.SphereGeometry(0.09, 8, 6, 0, Math.PI), Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45, -a));
    }
    const ane = new THREE.Mesh(merge(cups), lib.get('painted:' + PAINT.white, true));
    ane.position.set(mx + 0.8, 5.65, mz);
    this.scene.add(ane);
    this.anemo = ane;
    // ръкав за вятъра на ръба на площадката
    const [wx, wz] = STATION.sock;
    this.scene.add(new THREE.Mesh(rod(V(wx, 0, wz), V(wx, 3.1, wz), 0.04, 6), lib.get(STEEL, true)));
    const sockMat = this.sockMaterial();
    const sockGeo = new THREE.CylinderGeometry(0.28, 0.13, 1.4, 12, 1, true).rotateZ(-Math.PI / 2).translate(0.7, 0, 0);
    // (u на цилиндъра върви около него: шарката трябва да е по дължината)
    const uv = sockGeo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i));
    const sock = new THREE.Mesh(sockGeo, sockMat);
    sock.position.set(wx, 3.0, wz);
    sock.rotation.y = -Math.atan2(SKY.WIND_DIR.Z, SKY.WIND_DIR.X);
    sock.rotation.z = -0.35;
    this.scene.add(sock);
    this.sock = sock;
  }

  // ръкав за вятъра: бели и оранжеви ивици (един материал за всички)
  sockMaterial() {
    if (this.sockMat) return this.sockMat;
    const sockCv = document.createElement('canvas'); sockCv.width = 64; sockCv.height = 16;
    const sg = sockCv.getContext('2d');
    for (let i = 0; i < 5; i++) { sg.fillStyle = i % 2 ? '#e8e2d4' : '#c4552a'; sg.fillRect((i / 5) * 64, 0, 64 / 5 + 1, 16); }
    const st = new THREE.CanvasTexture(sockCv); st.colorSpace = THREE.SRGBColorSpace;
    this.sockMat = new THREE.MeshStandardMaterial({ map: st, roughness: 0.85, side: THREE.DoubleSide });
    this.extraMats.push(this.sockMat);
    return this.sockMat;
  }

  // ------------------------------------------------------------------ табели на зоните
  buildSigns() {
    this.signs = [];
    for (const s of this.level.signs) {
      const g = new THREE.Group();
      g.position.set(s.x, s.top, s.z);
      g.rotation.y = s.yaw;
      const post = this.lib.get('wood::8a6d4a', true);
      for (const px of [-0.9, 0.9]) { const p = new THREE.Mesh(box(0.12, 2.3, 0.12, 0.02, [1, 1]), post); p.position.set(px, 1.15, -0.046); g.add(p); } // (6 mm behind the board: never in its plane)
      const back = new THREE.Mesh(box(2.2, 1.12, 0.06, 0.01, [1, 1]), this.lib.get('wood', true));
      back.position.set(0, 1.75, -0.07);
      g.add(back);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), new THREE.MeshStandardMaterial({ roughness: 0.85 }));
      face.position.set(0, 1.75, -0.035);
      g.add(face);
      this.scene.add(g);
      this.signs.push({ s, face });
      this.extraMats.push(face.material);
    }
    this.refreshSigns();
  }
  // надписите (и при смяна на езика)
  refreshSigns(fn) {
    if (fn) this.signText = fn;
    for (const { s, face } of this.signs || []) {
      const [title, sub] = this.signText ? this.signText(s.zone, s.top) : ['ZONE ' + (s.zone + 1), Math.round(s.top) + ' m'];
      if (face.material.map) face.material.map.dispose();
      face.material.map = signTexture(title, sub);
      face.material.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ финалът: знаме на товара на метеорологичния балон
  buildGoal() {
    const g = this.level.goal;
    const top = g.y + g.hy;
    const group = new THREE.Group();
    group.position.set(g.x, top, g.z);
    const pole = new THREE.Mesh(poleGeometry(undefined, 0, { h: 6, r: 0.07 }), poleMaterial());
    group.add(pole);
    const { mesh: cloth, t } = makeCloth({ w: 2.4, h: 1.5, color: 0xf0b01c, gold: true, wind: 1 }), sh = { t };
    cloth.position.set(0.07, 5.85, 0);
    cloth.rotation.y = -Math.atan2(SKY.WIND_DIR.Z, SKY.WIND_DIR.X);
    group.add(cloth);
    // сигнална лампа на върха на пилона (мека, като истинска)
    const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow || (this.glow = moteTexture()), color: 0xffc070, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, opacity: 0.6 }));
    beacon.position.y = 6.1;
    beacon.scale.setScalar(2.2);
    group.add(beacon);
    this.scene.add(group);
    this.goal = { cloth, sh, beacon };
    this.goalGroup = group;
  }

  // товарът на метеорологичния балон: своя група, за да излети на финала
  buildPayload() {
    const c = this.level.goal, lib = this.lib;
    const byMat = new Map();
    for (const p of skyParts()(c, lib)) {
      if (p.world) p.geo.translate(-c.x, -c.y, -c.z);
      if (!byMat.has(p.mat)) byMat.set(p.mat, []);
      byMat.get(p.mat).push(p.geo);
    }
    const g = new THREE.Group();
    for (const { geo, mat } of lib.batch(byMat, true)) g.add(new THREE.Mesh(geo, mat));
    g.position.set(c.x, c.y, c.z);
    g.rotation.y = c.yaw || 0;
    this.scene.add(g);
    this.payload = g;
    this.finaleLift = 0;
  }
  // финалът: товарът и балонът се издигат с lift метра
  setFinale(lift) {
    this.finaleLift = lift;
    this.payload.position.y = this.level.goal.y + lift;
  }

  // ------------------------------------------------------------------ облаци-билбордове
  billboardMaterial(near) {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: {
        uMap: { value: fxTexture(this.renderer, 'cumulus') }, uLit: { value: new THREE.Color(1, 1, 1) }, uShade: { value: new THREE.Color(0.6, 0.65, 0.75) },
        uFog: { value: new THREE.Color() }, uFogD: { value: 0.002 }, uNear: { value: near }, uSunDir: { value: this.sunDir },
        uCamY: { value: 0 }, uTopsY: { value: 0 }, uMidA: { value: 1 },
      },
      vertexShader: `
        attribute float aTile;
        varying vec2 vUv; varying vec3 vW; varying float vSun; varying float vLA;
        uniform vec3 uSunDir; uniform float uCamY, uTopsY, uMidA;
        void main(){
          vec4 c = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          // слоеве: 0 — на място; 1 и 3 — върхове и далечни (над бурята се качват
          // на върха ѝ); 2 — около героя (навиват се по височина с камерата)
          float layer = floor(aTile / 4.0 + 0.01), tl = aTile - layer * 4.0;
          vLA = 1.0;
          if (layer > 1.5 && layer < 2.5) { float o = uCamY - 230.0; c.y = o + mod(c.y - o, 460.0); vLA = uMidA; }
          else if (layer > 0.5) c.y += uTopsY;
          float s = length(instanceMatrix[0].xyz);
          vec4 mv = viewMatrix * c;
          mv.xy += position.xy * vec2(s, s * 0.62);
          vec2 o = vec2(mod(tl, 2.0), 0.5 - floor(tl / 2.0) * 0.5) * vec2(0.5, 1.0);
          vUv = o + uv * 0.5;
          vW = c.xyz;
          // облак срещу слънцето е по-светъл по ръба (сребърна ивица)
          vSun = max(0.0, dot(normalize(c.xyz - cameraPosition), uSunDir));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uLit, uShade, uFog; uniform float uFogD, uNear;
        varying vec2 vUv; varying vec3 vW; varying float vSun; varying float vLA;
        void main(){
          vec4 t = texture2D(uMap, vUv);
          t.a *= vLA;
          vec3 col = mix(uShade, uLit, t.r) * (1.0 + pow(vSun, 6.0) * 0.25 * (1.0 - t.a));
          float dist = length(vW - cameraPosition);
          float fd = uFogD * dist; float f = 1.0 - exp(-fd * fd);
          // (далечните облаци се стопяват в небето, вместо да го белят)
          float a = t.a * smoothstep(uNear * 0.35, uNear, dist) * (1.0 - f * 0.7);
          if (a < 0.01) discard;
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, f);
        }`,
    });
  }

  buildCloudBillboards() {
    const rnd = mulberry32(77);
    const n = this.Q.clouds;
    const geo = new THREE.PlaneGeometry(1, 1);
    const tile = new Float32Array(n);
    const mat = this.billboardMaterial(30);
    const inst = new THREE.InstancedMesh(geo, mat, n);
    const m4 = new THREE.Matrix4();
    const cx = SKY.COURSE.CX, cz = SKY.COURSE.CZ;   // оста на спиралата
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      let r, y, s;
      const k = i / n;
      if (k < 0.45) {        // върхове на облаци, подаващи се от морето
        r = 60 + Math.pow(rnd(), 0.8) * 900; y = SKY.CLOUD_SEA_Y + 2 + rnd() * 14; s = 30 + rnd() * 70; tile[i] = 4 + Math.floor(rnd() * 3);
      } else if (k < 0.85) { // разпръснати купести облаци около трасето (около героя по височина)
        r = 90 + rnd() * 650; y = rnd() * 460; s = 35 + rnd() * 80; tile[i] = 8 + Math.floor(rnd() * 3);
      } else {               // далечни слоести облаци и купести кули при хоризонта
        r = 700 + rnd() * 900; y = rnd() < 0.5 ? 60 + rnd() * 140 : SKY.CLOUD_SEA_Y + 30 + rnd() * 60; s = 160 + rnd() * 220; tile[i] = 12 + (rnd() < 0.5 ? 3 : Math.floor(rnd() * 3));
      }
      m4.makeScale(s, s, s).setPosition(cx + Math.cos(a) * r, y + s * 0.18, cz + Math.sin(a) * r);
      inst.setMatrixAt(i, m4);
    }
    geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tile, 1));
    inst.frustumCulled = false;
    inst.renderOrder = -2;
    this.scene.add(inst);
    this.clouds = inst;
  }

  // меките облаци по пътя: минаваш през тях (нищо твърдо)
  buildSoftClouds() {
    const list = this.level.softClouds;
    const per = 6;
    const n = Math.max(1, list.length * per);
    const geo = new THREE.PlaneGeometry(1, 1);
    const tile = new Float32Array(n);
    const inst = new THREE.InstancedMesh(geo, this.billboardMaterial(3.2), n);
    const rnd = mulberry32(9);
    this.softPuffs = [];
    list.forEach((c, k) => {
      for (let j = 0; j < per; j++) {
        const a = rnd() * Math.PI * 2, r = rnd() * c.r * 0.6;
        const i = k * per + j;
        tile[i] = Math.floor(rnd() * 3);
        this.softPuffs.push({ i, x: c.x + Math.cos(a) * r, y: c.y - 0.6 + rnd() * 1.6, z: c.z + Math.sin(a) * r, s: c.r * (1.2 + rnd() * 0.9), ph: rnd() * 6 });
      }
    });
    geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tile, 1));
    inst.count = list.length * per;
    inst.frustumCulled = false;
    this.scene.add(inst);
    this.soft = inst;
  }

  // облаците по височина: около героя под бурята; над нея — върховете ѝ отдолу
  updateClouds(cam) {
    if (!this.clouds) return;
    const u = this.clouds.material.uniforms, y = cam.y;
    u.uCamY.value = y;
    u.uTopsY.value = y > SKY.STORM.TOP ? SKY.STORM.TOP - SKY.CLOUD_SEA_Y - 6 : 0;
    u.uMidA.value = 1 - smooth(SKY.STORM.BASE - 60, SKY.STORM.BASE - 5, y);
    this.clouds.visible = y < SKY.STORM.BASE + 10 || y > SKY.STORM.TOP - 10;
  }

  // ------------------------------------------------------------------ термики: прашинки, които се издигат
  buildThermals() {
    this.thermals = [];
    const n = this.Q.motes;
    for (const f of this.level.fields) {
      const g = new THREE.BufferGeometry();
      const p = new Float32Array(n * 3);
      const rnd = mulberry32(f.id + 3);
      const seed = [];
      for (let i = 0; i < n; i++) seed.push({ a: rnd() * Math.PI * 2, r: Math.sqrt(rnd()) * f.fr * 0.95, h: rnd(), v: 0.6 + rnd() * 0.6, w: (rnd() - 0.5) * 1.6 });
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      // прашинки и семенца в два тона: светлите се виждат на синьото небе,
      // по-тъмните — на белите облаци (иначе колоната не се забелязва)
      const col = new Float32Array(n * 3), light = new THREE.Color(0xfff4e0), dark = new THREE.Color(0x8c7a5e);
      for (let i = 0; i < n; i++) (i % 3 === 0 ? dark : light).toArray(col, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.PointsMaterial({ map: this.glow || (this.glow = moteTexture()), vertexColors: true, size: 0.17, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true });
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      this.scene.add(pts);
      this.thermals.push({ f, pts, seed });
    }
  }
  updateThermals(cam) {
    const t = this.time;
    for (const T of this.thermals) {
      const { f, pts, seed } = T;
      // (далечните термики не се рисуват и не се смятат)
      pts.visible = cam.y > f.fy0 - 70 && cam.y < f.fy1 + 70 && Math.hypot(f.x - cam.x, f.z - cam.z) < 110;
      if (!pts.visible) continue;
      const a = pts.geometry.attributes.position;
      const H = f.fy1 + 3 - f.fy0;
      for (let i = 0; i < seed.length; i++) {
        const s = seed[i];
        const y = ((s.h * H + t * 3.2 * s.v) % H);
        const ang = s.a + t * s.w + y * 0.15;
        // по-нагоре колоната леко се разширява
        const r = s.r * (0.85 + 0.25 * y / H);
        a.setXYZ(i, f.x + Math.cos(ang) * r, f.fy0 + y, f.z + Math.sin(ang) * r);
      }
      a.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ изгубените сонди
  buildProbes() {
    this.probes = [];
    const white = new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.9 });
    const orange = new THREE.MeshStandardMaterial({ color: 0xc8551f, roughness: 0.8, side: THREE.DoubleSide });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xff3020 });
    this.extraMats.push(white, orange);
    this.level.probes.forEach((p, i) => {
      const g = new THREE.Group();
      g.position.set(p.x, p.y - 0.55, p.z);
      g.rotation.y = i * 1.9;
      const body = new THREE.Mesh(box(0.28, 0.36, 0.22, 0.03, [1, 1]), white);
      body.position.y = 0.18;
      body.rotation.z = 0.25;
      g.add(body);
      const tag = new THREE.Mesh(box(0.29, 0.06, 0.23, 0.01, [1, 1]), orange);
      tag.position.set(0, 0.26, 0); tag.rotation.z = 0.25;
      g.add(tag);
      const ant = new THREE.Mesh(rod(V(0.05, 0.3, 0), V(0.32, 0.62, 0.08), 0.008, 3), this.lib.get(STEEL, true));
      g.add(ant);
      // остатъкът от спукания балон и парашутчето
      const chute = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.18, 10, 1, true), orange);
      chute.position.set(-0.45, 0.06, 0.2); chute.rotation.z = 1.2;
      g.add(chute);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), ledMat);
      led.position.set(0.1, 0.32, 0.11);
      g.add(led);
      this.scene.add(g);
      this.probes.push({ g, led, taken: false });
    });
  }
  setProbeTaken(i, taken) {
    const p = this.probes[i];
    if (!p) return;
    p.taken = taken;
    p.g.visible = !taken;
  }

  // ------------------------------------------------------------------ въжето на асансьора (дължината му се мени)
  buildLiftCable() {
    this.cables = [];
    const g = new THREE.CylinderGeometry(0.025, 0.025, 1, 5, 1, true).translate(0, 0.5, 0);
    for (const hoist of this.level.lines) {
      if (hoist.type !== 'hoist') continue;
      const cage = this.level.colliders[hoist.cage];
      if (!cage) continue;
      const m = new THREE.Mesh(g, this.lib.get('rope', true));
      m.frustumCulled = false;
      this.scene.add(m);
      // и въжето на противотежестта (от втората макара до куката ѝ)
      let w = null;
      if (hoist.cw !== undefined) { w = new THREE.Mesh(g, this.lib.get('rope', true)); w.frustumCulled = false; this.scene.add(w); }
      this.cables.push({ m, c: cage, top: hoist.y1, w, cw: this.level.colliders[hoist.cw] });
    }
  }

  // ------------------------------------------------------------------ сенки от облаци (вместо истински сенки)
  cloudShadow(mat) {
    if (!mat || !mat.isMeshStandardMaterial || mat.userData.cs) return;
    mat.userData.cs = true;
    const prev = mat.onBeforeCompile;
    // (ключът на програмата пази разликите от досегашните промени по шейдъра)
    const key = mat.customProgramCacheKey();
    const T = this.csT, CS = SKY.CLOUD_SHADOW, W = SKY.WIND_DIR;
    mat.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      sh.uniforms.uCloudT = T; sh.uniforms.tCl = { value: fxTexture(this.renderer, 'clouds') };
      sh.vertexShader = 'varying vec2 vCloudW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 cw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          cw = instanceMatrix * cw;
        #endif
          vCloudW = (modelMatrix * cw).xz; }`);
      sh.fragmentShader = 'uniform float uCloudT;\nuniform sampler2D tCl;\nvarying vec2 vCloudW;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec2 cp = vCloudW * ${CS.SCALE.toFixed(4)} + vec2(${W.X.toFixed(3)}, ${W.Z.toFixed(3)}) * uCloudT * ${(CS.SPEED * CS.SCALE).toFixed(5)};
          float cn = texture2D(tCl, cp * 0.17).r;
          float cs = mix(${(1 - CS.DARK).toFixed(3)}, 1.0, smoothstep(0.36, 0.6, cn));
          reflectedLight.directDiffuse *= cs; reflectedLight.directSpecular *= cs; }`);
    };
    mat.customProgramCacheKey = () => key + '|sky-cs';
    mat.needsUpdate = true;
  }

  // ------------------------------------------------------------------ далечното не се рисува (мъглата го крие)
  collectFar() {
    this.farList = [];
    const own = new Set(this.cull ? this.cull.items.map((it) => it.o) : []);
    for (const o of this.scene.children) {
      if (!o.isMesh || !o.frustumCulled || !o.visible || own.has(o)) continue;
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (!g.boundingSphere || !Number.isFinite(g.boundingSphere.radius)) continue;
      o.updateMatrixWorld();
      const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
      this.farList.push({ o, x: c.x, y: c.y, z: c.z, r: g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() });
    }
  }
  fogCull(cam) {
    const D = 2.5 / Math.max(1e-4, this.fog.density);
    for (const f of this.farList) {
      const dx = f.x - cam.x, dy = f.y - cam.y, dz = f.z - cam.z, lim = D + f.r;
      const on = dx * dx + dy * dy + dz * dz < lim * lim;
      if (on) setShown(f, true); else if (!f.home) setShown(f, false);   // (hidden: out of the scene too)
    }
  }

  // ------------------------------------------------------------------ всеки кадър
  apply(s, camera) {
    void camera;
    this.lastS = s;
    const u = this.sky.material.uniforms;
    this.setSkyUniforms(u, s);
    this.fog.color.copy(s.fogC);
    this.fog.density = s.fogD * (this.Q ? this.Q.fogK : 1);
    // мълния: небето и мъглата светват за миг
    const fl = this.storm ? this.storm.flash : 0;
    if (fl > 0) {
      const fc = this.flashC || (this.flashC = new THREE.Color(0.75, 0.8, 0.92));
      this.fog.color.lerp(fc, fl * 0.35);
      u.uHor.value.lerp(fc, fl * 0.4);
      u.uZen.value.lerp(fc, fl * 0.25);
    }
    const fogOut = this.fogOut || (this.fogOut = new THREE.Color());
    this.fog.color.getRGB(fogOut, this.postFX ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace);
    u.uFogColor.value.copy(fogOut);
    u.uFogMix.value = 1;
    // най-горе: хоризонтът пада (Земята е кълбо), над него — синя ивица
    const ek = smooth(SKY.EARTH.FROM, SKY.EARTH.TO, this.hs);
    u.uDip.value = Math.sin(SKY.EARTH.DIP * ek);
    u.uLimb.value = ek;
    this.renderer.toneMappingExposure = s.exp;
    this.sun.color.copy(s.sunC);
    // мека светлина по ръба (за четимост), без да свети: по-слаба от другите карти
    RIM.color.value.copy(s.sunC).lerp(this.rimSky || (this.rimSky = new THREE.Color(0xbcd4ff)), 0.4).multiplyScalar(0.4);
    this.sun.intensity = s.sunI * LOOK.key;
    this.hemi.intensity = 0.45 + fl * 1.4;
    this.scene.environmentIntensity = s.env * LOOK.fill;
    let best = 0;
    const keys = this.keys;
    for (let i = 1; i < keys.length; i++) if (Math.abs(keys[i].y - this.hs) < Math.abs(keys[best].y - this.hs)) best = i;
    if (best !== this.envIndex) { this.envIndex = best; this.scene.environment = this.envs ? this.envs[best] : null; }
    // облаците: огряната страна е топлобяла, сенчестата — синкавосива като небето
    const lit = this.cLit || (this.cLit = new THREE.Color());
    const shade = this.cShade || (this.cShade = new THREE.Color());
    lit.set(0xffffff).lerp(s.sunC, 0.25);
    shade.copy(s.horC).lerp(s.zenC, 0.25).multiplyScalar(0.92);
    for (const m of [this.clouds, this.soft]) {
      if (!m) continue;
      const cu = m.material.uniforms;
      cu.uLit.value.copy(lit); cu.uShade.value.copy(shade); cu.uFog.value.copy(fogOut); cu.uFogD.value = s.fogD * 0.7;
    }
  }

  // платформите се рисуват до това разстояние (м)
  drawDist() { return SKY.DRAW[this.quality] || SKY.DRAW.medium; }
  // докъде се вижда изобщо (мъглата крие останалото)
  fogDist() { return 2.5 / Math.max(1e-4, this.fog.density); }
  // разстояние до най-близкия дирижабъл (за звука)
  airshipDist(p) { return this.airships ? this.airships.nearestDist(p) : Infinity; }

  updateExtras(dt, camera) {
    const t = this.time, cam = camera.position;
    const T = this.T !== undefined ? this.T : t;
    this.csT.value = t;
    const D = this.fogDist();
    this.updateBalloons(cam, D);
    this.updateThermals(cam);
    this.updateClouds(cam);
    // меките облаци бавно „дишат“
    if (this.soft && this.softPuffs.length) {
      const m4 = this.m4;
      for (const p of this.softPuffs) {
        const s = p.s * (1 + 0.06 * Math.sin(t * 0.5 + p.ph));
        m4.makeScale(s, s, s).setPosition(p.x + Math.sin(t * 0.21 + p.ph) * 0.3, p.y, p.z);
        this.soft.setMatrixAt(p.i, m4);
      }
      this.soft.instanceMatrix.needsUpdate = true;
    }
    // люлката и товарите на крана: платформата остава хоризонтална, накланят се
    // само четирите успоредни въжета (всяко около долния си край) — както във физиката
    for (const d of this.dyn) {
      const c = d.c;
      if (c.kind !== 'pendulum' || d.far) continue;
      if (!d.ropes) {
        const rm = this.lib.get('rope', true);
        d.ropes = d.group.children.find((o) => o.material === rm) || null;
        if (d.ropes) d.ropes.matrixAutoUpdate = false;
      }
      if (!d.ropes) continue;
      const th = c.tilt || 0, sn = Math.sin(th), cs = Math.cos(th), top = c.hy;
      // x' = x + sin(θ)·(y − горе), y' = горе + cos(θ)·(y − горе)  (местните оси на платформата)
      d.ropes.matrix.set(1, sn, 0, -sn * top, 0, cs, 0, top * (1 - cs), 0, 0, 1, 0, 0, 0, 0, 1);
      d.ropes.matrixWorldNeedsUpdate = true;
    }
    // въжетата на асансьорите
    for (const k of this.cables) {
      const near = Math.abs(k.c.y - cam.y) < 120;
      k.m.visible = near;
      if (k.w) k.w.visible = near;
      if (!near) continue;
      const y0 = k.c.y + k.c.hy + 3.1;
      k.m.position.set(k.c.x, y0, k.c.z);
      k.m.scale.set(1, Math.max(0.1, k.top - y0), 1);
      if (k.w) {
        const y = k.cw.y + k.cw.hy + 0.1;
        k.w.position.set(k.cw.x, y, k.cw.z);
        k.w.scale.set(1, Math.max(0.1, k.top - 0.3 - y), 1);
      }
    }
    if (this.anemo) this.anemo.rotation.y = t * 4.2;
    if (this.sock) this.sock.rotation.z = -0.35 + Math.sin(t * 1.3) * 0.06;
    this.airships.update(t, T, cam, D, (f, TT) => (this.weather ? this.weather.fanAngle(f, TT) : f.phase + f.omega * TT));
    this.storm.update(dt, t, cam, this.lastS, this.weather, T, this.fogOut, this.cLit, this.cShade);
    for (const p of this.probes) {
      const g = p.g, dx = g.position.x - cam.x, dy = g.position.y - cam.y, dz = g.position.z - cam.z;
      g.visible = !p.taken && dx * dx + dy * dy + dz * dz < 70 * 70;
      if (g.visible) p.led.visible = (t % 1.4) < 0.12;
    }
    // птиците: под бурята. Ято кръжи в най-близкия термик, друго — около героя
    if (this.birds) {
      const low = cam.y < SKY.STORM.BASE - 20;
      this.birds.visible = low;
      if (low) {
        let f = null, fd = 140;
        for (const q of this.level.fields) { const d = Math.abs(q.fy1 - cam.y) + Math.hypot(q.x - cam.x, q.z - cam.z) * 0.3; if (d < fd) { fd = d; f = q; } }
        this.updateBirds([
          f ? { r: 7, y: f.fy1 + 8, w: 0.32, a0: 0, cx: f.x, cz: f.z } : { r: 26, y: cam.y + 22, w: 0.08, a0: 0, cx: SKY.COURSE.CX, cz: SKY.COURSE.CZ },
          { r: 34, y: Math.max(16, cam.y + 14), w: -0.055, a0: 2, cx: SKY.COURSE.CX, cz: SKY.COURSE.CZ },
        ]);
      }
    }
    this.fogCull(cam);
  }
}
