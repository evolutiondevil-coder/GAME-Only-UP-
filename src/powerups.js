// Power-ups: glowing capsules along the climb that grant a temporary ability
// (or a one-shot charge). Pure data + placement + effect timers live here, as
// do the 3D pickups and the effect visuals (paraglider, rescue bubble, own
// flag). Not used in Hardcore or when the player switches power-ups off.
import * as THREE from 'three';
import { mulberry32 } from './rng.js';
import { extentAlong } from './level.js';

export const PK_VERSION = 2;          // bump when placement changes (invalidates saved "taken" state)
export const PK_RESPAWN = 120;        // a taken capsule comes back after this many seconds of run time
export const PK_RADIUS = 1.05;        // pickup distance from the body centre
const PK_SEED = 0x70a3e5;

// dur: seconds; once: a charge that is spent by an action (max = most you can hold)
export const POWERS = [
  { id: 'grab', cat: 'move', dur: 60, color: '#ff8a3d', emoji: '🧗' },
  { id: 'glide', cat: 'move', dur: 45, color: '#4dd2ff', emoji: '🪂' },
  { id: 'triple', cat: 'move', dur: 45, color: '#7dff6a', draw: 'chevrons' },
  { id: 'super', cat: 'move', dur: 30, color: '#ff4d7a', emoji: '🚀' },
  { id: 'bubble', cat: 'safe', once: true, max: 3, color: '#8fe9ff', draw: 'bubble' },
  { id: 'stable', cat: 'safe', dur: 40, color: '#ffd34d', emoji: '⚓' },
  { id: 'slow', cat: 'safe', dur: 15, color: '#b18cff', emoji: '⏳' },
  { id: 'flag', cat: 'safe', once: true, max: 3, color: '#ff5a5a', emoji: '🚩' },
  { id: 'moon', cat: 'other', dur: 20, color: '#dfe6ff', emoji: '🌙' },
  // multiplayer battle (src/mp): capsules that hit the other players at once,
  // and the shield that stops one hit; never placed in a normal climb
  { id: 'gust', atk: true, color: '#8fe3ff', emoji: '🌪️' },
  { id: 'ice', atk: true, color: '#6fcfff', emoji: '❄️' },
  { id: 'fog', atk: true, color: '#a597ff', emoji: '🌫️' },
  { id: 'heavy', atk: true, color: '#d2a46c', emoji: '🪨' },
  { id: 'shield', atk: true, once: true, max: 1, color: '#ffe066', emoji: '🛡️' },
  // ...and what a hit does to you (shown with a timer like any power-up)
  { id: 'iced', hit: true, dur: 6, color: '#6fcfff', emoji: '🧊' },
  { id: 'heavied', hit: true, dur: 7, color: '#d2a46c', emoji: '🪨' },
  { id: 'fogged', hit: true, dur: 5, color: '#a597ff', emoji: '🌫️' },
];
export const POWER = Object.fromEntries(POWERS.map((p) => [p.id, p]));
/** the capsules of a normal climb (and of the help screen) */
export const CLIMB_POWERS = POWERS.filter((p) => !p.atk && !p.hit);
export const ATTACKS = POWERS.filter((p) => p.atk && p.id !== 'shield').map((p) => p.id);

// ---- effect state (lives in the run state, saved with it) --------------------
export function emptyEffects() { return { t: {}, n: {} }; }

export function sanitizeEffects(fx) {
  const out = emptyEffects();
  if (!fx || typeof fx !== 'object') return out;
  for (const p of POWERS) {
    if (p.once) {
      const n = fx.n && +fx.n[p.id];
      if (n > 0) out.n[p.id] = Math.min(p.max, Math.floor(n));
    } else {
      const t = fx.t && +fx.t[p.id];
      if (t > 0) out.t[p.id] = Math.min(p.dur, t);
    }
  }
  return out;
}

// Returns false when a one-shot is already at its maximum (the capsule stays).
export function grant(fx, id) {
  const p = POWER[id];
  if (p.once) {
    const n = fx.n[id] || 0;
    if (n >= p.max) return false;
    fx.n[id] = n + 1;
  } else fx.t[id] = p.dur;   // picking the same one again refills the timer
  return true;
}

export function active(fx, id) { return POWER[id].once ? (fx.n[id] || 0) > 0 : (fx.t[id] || 0) > 0; }

export function consume(fx, id) {
  if (!fx.n[id]) return false;
  fx.n[id]--;
  if (!fx.n[id]) delete fx.n[id];
  return true;
}

// Advance timers; returns the ids that just ran out.
export function tickEffects(fx, dt) {
  let ended = null;
  for (const id in fx.t) {
    fx.t[id] -= dt;
    if (fx.t[id] <= 0) { delete fx.t[id]; (ended || (ended = [])).push(id); }
  }
  return ended;
}

// Player movement modifiers for the active effects (they stack).
export function applyMods(fx, m, airJumpsBase) {
  const sup = (fx.t.super || 0) > 0, moon = (fx.t.moon || 0) > 0;
  m.jump = (sup ? 1.183 : 1) * (moon ? 0.8 : 1) * ((fx.t.heavied || 0) > 0 ? 0.87 : 1);   // super: ~40% higher; moon: softer kick (a battle's weight: lower)...
  m.grav = moon ? 0.45 : 1;                          // ...in much lower gravity
  m.fall = moon ? 0.45 : 1;
  m.airJumps = airJumpsBase + ((fx.t.triple || 0) > 0 ? 1 : 0);
  m.glide = (fx.t.glide || 0) > 0;
  m.grab = (fx.t.grab || 0) > 0;
}

// World clock rate: slow time halves it, the stabiliser calms moving parts.
export function worldRate(fx) {
  let r = 1;
  if ((fx.t.slow || 0) > 0) r *= 0.5;
  if ((fx.t.stable || 0) > 0) r *= 0.65;
  return r;
}

// ---- placement ----------------------------------------------------------------
const STATIC = new Set(['pad', 'disc', 'beam', 'pole']);
const STATIC_RIVER = new Set(['stone', 'wet', 'post', 'stump', 'trunk', 'shelf', 'ledge', 'slab', 'deck']);

export function placePickups(level) {
  const rnd = mulberry32(PK_SEED);
  const cols = level.colliders;
  const C = level.course || null;
  const spots = [];
  let bag = [];
  const nextType = () => {
    if (!bag.length) {
      bag = CLIMB_POWERS.map((p) => p.id);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    }
    return bag.pop();
  };
  const clear = (x, y, z, r, own) => {
    for (const c of cols) {
      if (c === own || c.kind === 'ground') continue;
      const b = c.bnd || { x: c.x, z: c.z, r: c.br, y0: c.y - c.hy, y1: c.y + c.hy };
      if (y + r < b.y0 || y - r > b.y1 - 2.4 + 0.6) continue;   // bnd.y1 includes the level's headroom
      if (b.rect) {   // (big furniture: a rectangle)
        const qx = Math.max(0, Math.abs(x - b.x) - b.rect[0]), qz = Math.max(0, Math.abs(z - b.z) - b.rect[1]);
        if (qx * qx + qz * qz < r * r) return false;
        continue;
      }
      if (Math.hypot(x - b.x, z - b.z) < b.r + r) return false;
    }
    return true;
  };
  let next = 5;
  for (let i = 0; i < level.path.length; i++) {
    if (i < next) continue;
    const e = level.path[i];
    if (!(level.staticTypes || (C ? STATIC_RIVER : STATIC)).has(e.type)) continue;
    const c = cols[e.ids[0]];
    const top = c.y + c.hy;
    if (!C && top < 4) continue;
    // the first capsule is always the ledge grab: it is the star of the show
    const type = spots.length === 0 ? 'grab' : nextType();
    let x = c.x, y = top + 1.05, z = c.z, risky = false;
    if (spots.length % 3 === 2) {
      // a riskier spot: hanging in the air off the outer edge of the platform
      // (on the river: out over the water, towards the middle of it)
      let dx, dz;
      if (C) {
        const pr = C.project(c.x, c.z), f = C.frame(pr.s), sg = pr.d > 0 ? -1 : 1;
        dx = -f.tz * sg; dz = f.tx * sg;
      } else { const R = Math.hypot(c.x, c.z) || 1; dx = c.x / R; dz = c.z / R; }
      const out = extentAlong(c, dx, dz) + 1.35;
      const rx = c.x + dx * out, rz = c.z + dz * out, ry = top + 1.25;
      if (clear(rx, ry, rz, 1.1, c)) { x = rx; y = ry; z = rz; risky = true; }
    }
    spots.push({ i: spots.length, type, x, y, z, risky, top, col: c.id });
    next = i + 8 + Math.floor(rnd() * 5);
  }
  return spots;
}

// ---- icons -----------------------------------------------------------------------
const iconCache = new Map();
export function iconCanvas(id, size = 128, badge = false) {
  const key = id + size + badge;
  if (iconCache.has(key)) return iconCache.get(key);
  const p = POWER[id];
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  const s = size / 128;
  if (badge) {
    const grd = g.createRadialGradient(64 * s, 64 * s, 8 * s, 64 * s, 64 * s, 62 * s);
    grd.addColorStop(0, 'rgba(10,14,30,0.92)');
    grd.addColorStop(1, 'rgba(10,14,30,0.55)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(64 * s, 64 * s, 60 * s, 0, Math.PI * 2); g.fill();
    g.lineWidth = 6 * s; g.strokeStyle = p.color;
    g.beginPath(); g.arc(64 * s, 64 * s, 57 * s, 0, Math.PI * 2); g.stroke();
  }
  const k = badge ? 0.74 : 1;
  g.save();
  g.translate(64 * s, 64 * s); g.scale(s * k, s * k); g.translate(-64, -64);
  if (p.draw === 'chevrons') {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.shadowColor = p.color; g.shadowBlur = 10;
    for (let i = 0; i < 3; i++) {
      const y = 92 - i * 28;
      g.strokeStyle = i === 2 ? '#ffffff' : p.color; g.lineWidth = 14;
      g.beginPath(); g.moveTo(30, y); g.lineTo(64, y - 26); g.lineTo(98, y); g.stroke();
    }
  } else if (p.draw === 'bubble') {
    const grd = g.createRadialGradient(52, 48, 6, 64, 64, 50);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(0.25, 'rgba(160,240,255,0.35)');
    grd.addColorStop(0.85, 'rgba(90,200,255,0.25)');
    grd.addColorStop(1, 'rgba(160,240,255,0.95)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(64, 64, 48, 0, Math.PI * 2); g.fill();
    g.lineWidth = 5; g.strokeStyle = '#bff6ff';
    g.beginPath(); g.arc(64, 64, 48, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.arc(64, 64, 34, Math.PI * 1.1, Math.PI * 1.45); g.stroke();
  } else {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '84px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji","Twemoji Mozilla",sans-serif';
    g.fillText(p.emoji, 64, 70);
  }
  g.restore();
  iconCache.set(key, cv);
  return cv;
}

export function iconURL(id) {
  const k = 'url' + id;
  if (!iconCache.has(k)) iconCache.set(k, iconCanvas(id, 96).toDataURL());
  return iconCache.get(k);
}

// ---- 3D pickups -------------------------------------------------------------------
function glowShell(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: 1 } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uA;
      varying vec3 vN; varying vec3 vV;
      void main() {
        float f = clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
        float rim = f * f;
        gl_FragColor = vec4(uColor * (0.25 + rim * 1.6), (0.12 + rim * 0.85) * uA);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

function beamMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uA: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uA; varying vec2 vUv;
      void main(){ float a = (1.0 - vUv.y) * (1.0 - vUv.y) * 0.5 * uA; gl_FragColor = vec4(uColor * 1.4, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

export class PickupView {
  constructor(scene, spots) {
    this.root = new THREE.Group();
    scene.add(this.root);
    const shellGeo = new THREE.CapsuleGeometry(0.3, 0.34, 6, 18);
    const ringGeo = new THREE.TorusGeometry(0.5, 0.022, 8, 56);
    const beamGeo = new THREE.CylinderGeometry(0.05, 0.05, 7, 8, 6, true);
    beamGeo.translate(0, 3.5, 0);
    const mats = {};
    for (const p of POWERS) {
      const tex = new THREE.CanvasTexture(iconCanvas(p.id, 128, true));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 2;
      mats[p.id] = {
        shell: glowShell(p.color),
        ring: new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color).multiplyScalar(1.6), transparent: true, depthWrite: false }),
        beam: beamMat(p.color),
        icon: new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }),
      };
    }
    this.items = spots.map((s) => {
      const g = new THREE.Group();
      g.position.set(s.x, s.y, s.z);
      const m = mats[s.type];
      // each item gets its own material copies only for opacity; share geometry
      const shell = new THREE.Mesh(shellGeo, m.shell.clone());
      const ring = new THREE.Mesh(ringGeo, m.ring.clone());
      const beam = new THREE.Mesh(beamGeo, m.beam.clone());
      const icon = new THREE.Sprite(m.icon.clone());
      icon.scale.setScalar(0.52);
      shell.renderOrder = 6; icon.renderOrder = 7; ring.renderOrder = 6; beam.renderOrder = 5;
      ring.rotation.x = Math.PI / 2;
      beam.position.y = 0.1;
      g.add(beam, shell, icon, ring);
      this.root.add(g);
      return { s, g, shell, ring, beam, icon, show: 1, vis: true };
    });
  }

  setVisible(on) { this.root.visible = on; }

  // avail(i) -> is the capsule there right now
  update(dt, time, f, avail) {
    for (const it of this.items) {
      const dx = it.s.x - f.x, dz = it.s.z - f.z;
      const near = Math.abs(it.s.y - f.y) < 45 && dx * dx + dz * dz < 8100;
      const want = avail(it.s.i) ? 1 : 0;
      it.show += (want - it.show) * Math.min(1, dt * (want ? 4 : 9));
      const on = near && it.show > 0.01;
      it.g.visible = on;
      if (!on) continue;
      const k = it.s.i * 1.7;
      const pop = want ? 1 + (1 - it.show) * 0.6 : 0.4 + it.show * 0.6;
      it.g.position.y = it.s.y + Math.sin(time * 2.2 + k) * 0.1;
      it.shell.rotation.y = time * 1.3 + k;
      it.ring.rotation.z = time * 1.8 + k;
      it.ring.rotation.y = Math.sin(time * 0.9 + k) * 0.5;
      it.g.scale.setScalar(it.show * pop * 1.25);
      it.shell.material.uniforms.uA.value = 0.85 + 0.15 * Math.sin(time * 4 + k);
      it.beam.material.uniforms.uA.value = it.s.risky ? 0.9 : 0.6;
    }
  }
}

// ---- effect visuals ------------------------------------------------------------------
function canopyTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 32;
  const g = cv.getContext('2d');
  const cols = ['#4dd2ff', '#ffffff', '#ff4d7a', '#ffffff', '#4dd2ff', '#ffd34d', '#4dd2ff', '#ffffff'];
  for (let i = 0; i < 8; i++) { g.fillStyle = cols[i]; g.fillRect(i * 32, 0, 32, 32); }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class EffectsView {
  constructor(scene) {
    this.scene = scene;
    // glide: a little striped paraglider
    this.glider = new THREE.Group();
    const R = 1.25;
    const can = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.62, 24, 1, true, -0.85, 1.7),
      new THREE.MeshStandardMaterial({ map: canopyTexture(), side: THREE.DoubleSide, roughness: 0.6, emissive: 0x18344a, emissiveIntensity: 0.6 }));
    can.rotation.x = -Math.PI / 2;
    can.position.y = -R;          // arc top at the group origin
    const lines = [];
    for (const a of [-0.85, -0.3, 0.3, 0.85]) {
      const ex = Math.sin(a) * R, ey = Math.cos(a) * R - R;
      lines.push(ex, ey, 0, Math.sign(a) * 0.14, -1.25, 0);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    const ln = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.7 }));
    this.glider.add(can, ln);
    this.glider.visible = false;
    this.gliderK = 0;
    scene.add(this.glider);

    // rescue bubble
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), glowShell('#9ff0ff'));
    this.bubble.renderOrder = 9;
    this.bubble.visible = false;
    scene.add(this.bubble);
    this.pops = [];
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), glowShell('#ffffff'));
      m.visible = false; scene.add(m); this.pops.push({ m, t: 1 });
    }
  }

  // the player's own respawn point (practice point or pocket flag)
  setFlag(pt) {
    if (!this.flag) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 8), new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.6, roughness: 0.3 }));
      pole.position.y = 0.95;
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.4, 8, 2), new THREE.MeshStandardMaterial({ color: 0xff4a4a, emissive: 0x801010, side: THREE.DoubleSide, roughness: 0.7 }));
      cloth.position.set(0.31, 1.66, 0);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 40), new THREE.MeshBasicMaterial({ color: 0xff6a6a, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
      g.add(pole, cloth, ring);
      this.cloth = cloth; this.clothBase = cloth.geometry.attributes.position.array.slice();
      this.flag = g;
      this.scene.add(g);
    }
    this.flag.visible = !!pt;
    if (pt) this.flag.position.set(pt.x, pt.y, pt.z);
  }

  // s: interpolated player state; gliding: bool; heroH: hero height for the canopy
  update(dt, time, s, gliding, heroH, bubble) {
    if (this.flag && this.flag.visible) {
      const a = this.cloth.geometry.attributes.position, b = this.clothBase;
      for (let i = 0; i < a.count; i++) {
        const x = b[i * 3] + 0.31;
        a.array[i * 3 + 2] = Math.sin(time * 6 - x * 7) * 0.07 * x;
      }
      a.needsUpdate = true;
      this.flag.rotation.y = Math.sin(time * 0.4) * 0.3;
    }
    this.gliderK += ((gliding ? 1 : 0) - this.gliderK) * Math.min(1, dt * (gliding ? 10 : 7));
    this.glider.visible = this.gliderK > 0.02;
    if (this.glider.visible) {
      const k = this.gliderK, sc = Math.max(0.55, heroH / 1.75);
      this.glider.position.set(s.x, s.y + heroH + 1.2 * sc, s.z);
      this.glider.rotation.set(Math.sin(time * 2.3) * 0.05, s.facing, Math.sin(time * 1.7) * 0.07);
      this.glider.scale.set(sc * (0.3 + 0.7 * k), sc * k, sc * (0.3 + 0.7 * k));
    }
    this.bubble.visible = !!bubble;
    if (bubble) {
      const sc = Math.max(0.7, heroH / 1.75) * (1.05 + Math.sin(time * 7) * 0.03) * Math.min(1, bubble.t * 6);
      this.bubble.position.set(s.x, s.y + heroH * 0.52, s.z);
      this.bubble.scale.set(sc * 1.05, sc, sc * 1.05);
      this.bubble.material.uniforms.uA.value = 1;
    }
    for (const p of this.pops) {
      if (p.t >= 1) continue;
      p.t = Math.min(1, p.t + dt * 3);
      p.m.scale.setScalar(p.r * (1 + p.t * 1.4));
      p.m.material.uniforms.uA.value = 1 - p.t;
      if (p.t >= 1) p.m.visible = false;
    }
  }

  pop(x, y, z, r = 1) {
    const p = this.pops.find((q) => q.t >= 1) || this.pops[0];
    p.t = 0; p.r = r; p.m.visible = true; p.m.position.set(x, y, z);
    p.m.material.uniforms.uColor.value.set('#ffffff');
  }

  popColor(x, y, z, color, r = 0.5) {
    this.pop(x, y, z, r);
    const p = this.pops.find((q) => q.t === 0);
    if (p) p.m.material.uniforms.uColor.value.set(color);
  }
}
