// The other players in a multiplayer run: their heroes, moving smoothly
// between the snapshots that arrive 10-12 times a second, and their name tags.
//
// Each snapshot carries the sender's time on the room's shared clock. The
// heroes are drawn a little in the past (DELAY), between the two snapshots
// around that moment, so they move evenly however the messages bunch up on
// the way. A late snapshot is bridged for a moment with the last speed.
import * as THREE from 'three';
import { PlayerView } from '../playerView.js';
import { groundBelow } from '../physics.js';
import { wearHat, keepHat, wearBack, wearOutfit, trail, landing, makeGlider, placeGlider } from '../cosmetics.js';
import { Pet, isPet } from '../looks/pets.js';

export const COLORS = ['#ff5d6c', '#3fc8ff', '#ffd23f', '#7cff6b', '#c48bff', '#ff9a3d'];
export const colorOf = (id) => COLORS[(Math.max(1, id) - 1) % COLORS.length];

const DELAY = 170;        // ms behind the shared clock
const KEEP = 24;          // snapshots kept per player
const STALE = 3000;       // ms without news: the hero stands still (and fades from the tags)

// flags in a snapshot (SPIRIT: fallen in Together and waiting for a friend; IT: the chaser in tag)
export const F = { GROUND: 1, HANG: 2, CLIMB: 4, GLIDE: 8, HIDE: 16, FIN: 32, SPIRIT: 64, IT: 128 };

/** a hero drawn see-through (a spirit waiting for help) or as it was */
export function ghostly(view, on) {
  view.rig.root.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (on && !m.userData.solid) {
      m.userData.solid = [m.transparent, m.opacity, m.depthWrite];
      m.transparent = true; m.opacity = 0.42; m.depthWrite = false; m.needsUpdate = true;
    } else if (!on && m.userData.solid) {
      [m.transparent, m.opacity, m.depthWrite] = m.userData.solid;
      delete m.userData.solid; m.needsUpdate = true;
    }
  });
}

/** a tall beam of light over a player, seen from far away (a spirit: pale blue; the chaser: red) */
export function makeBeam() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 40, 16, 1, true), mat);
  beam.position.y = 20;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
  ring.rotation.x = Math.PI / 2;
  g.add(beam, ring);
  g.beam = beam; g.ring = ring;
  g.visible = false;
  g.setKind = (k) => {
    const c = k === 'it' ? 0xff3b3b : 0x9fe0ff;
    beam.material.color.setHex(c); ring.material.color.setHex(c);
  };
  g.dispose = () => { for (const m of [beam, ring]) { m.geometry.dispose(); m.material.dispose(); } };
  return g;
}

const lerp = (a, b, k) => a + (b - a) * k;
const lerpAng = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// Someone on a moving platform (a lift, a spinning disc, a train) is drawn
// where they stand on it, carried by the platform as it is NOW here: their
// snapshots say where they are on it (g: its number, the place in its own
// frame), so the delay does not leave them sunk into a lift going up or
// floating over one going down. Too far from where they said they are (the
// platform is in another state here, a crumbling step already gone): as sent.
const PLAT_FAR = 2.5;   // m between the two before the platform is not trusted
const SNAP_BACK = 10;   // 1/s: a jump between the two ways of placing them fades out

/** a point in a platform's own frame (lx, ly, lz) in the world, as the platform is now */
export function platToWorld(c, lx, ly, lz, out) {
  const yaw = c.yaw || 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
  out.x = c.x + cs * lx + sn * lz; out.y = c.y + ly; out.z = c.z - sn * lx + cs * lz;
  return out;
}

/** where a player stands on a platform, in its own frame (for a snapshot): [lx, ly, lz, facing] */
export function worldToPlat(c, x, y, z, f) {
  const yaw = c.yaw || 0, cs = Math.cos(yaw), sn = Math.sin(yaw);
  const rx = x - c.x, rz = z - c.z;
  return [cs * rx - sn * rz, y - c.y, sn * rx + cs * rz, f - yaw];
}

export class Remotes {
  /**
   * @param {THREE.Scene} scene
   * @param {Array} cols the level's colliders (for the blob shadow)
   * @param {{shadows?: boolean, tags: HTMLElement, guideColor?: number, fx?: object}} o
   *   (fx: the shared sparkles for the others' trails and landings, cosmetics.js)
   */
  constructor(scene, cols, o) {
    this.scene = scene;
    this.cols = cols;
    this.shadows = !!o.shadows;
    this.tags = o.tags;
    this.map = new Map();
    this.fx = o.fx || null; this.tone = o.tone || 1;
    this.looks = new Map();   // id -> { look, lv } (also before their hero is here)
    this.frame = 0;
  }

  /** make sure a player has a hero (p: {id, name, hero}) */
  ensure(p) {
    let e = this.map.get(p.id);
    if (!e) {
      const view = new PlayerView(this.scene, { lights: false, blob: !this.shadows, hero: p.hero || 'alex' });
      view.showGuide = false;
      const tag = document.createElement('div');
      tag.className = 'mp-tag';
      tag.innerHTML = '<i class="emo"></i><b><i class="lv"></i><span class="nm"></span></b><small></small>';
      this.tags.appendChild(tag);
      e = {
        id: p.id, name: '', hero: '', color: colorOf(p.id), view, tag, buf: [], cur: null, groundY: -1e9,
        j: 0, dj: 0, events: [], wasGround: true, lastVy: 0, seen: 0, visible: false,
        ghost: false, beam: null, beamKind: '', emoT: 0,
        look: null, lv: 0, trailAcc: {}, glider: null, gliderK: 0, pet: null,
        plat: -1, offX: 0, offY: 0, offZ: 0, pdX: 0, pdY: 0, pdZ: 0,
      };
      tag.style.setProperty('--c', e.color);
      this.map.set(p.id, e);
      view.holder.visible = false;
      if (view.shadow) view.shadow.visible = false;
      this.castShadows(e);
      const l = this.looks.get(p.id);
      if (l) this.applyLook(e, l.look, l.lv);
      else e.tag.querySelector('.lv').style.display = 'none';
    }
    if (p.name && p.name !== e.name) { e.name = p.name; e.tag.querySelector('.nm').textContent = p.name; }
    if (p.hero && p.hero !== e.hero) {
      e.hero = p.hero;
      if (e.view.heroId !== p.hero) { e.view.setHero(p.hero); keepHat(e.view, 0); this.castShadows(e); if (e.ghost) ghostly(e.view, true); }
    }
    return e;
  }

  castShadows(e) {
    if (!this.shadows) return;
    e.view.holder.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }

  get(id) { return this.map.get(id); }

  /** a player's looks (cosmetics.js; already checked against their level) and level */
  setLook(id, look, lv) {
    this.looks.set(id, { look, lv });
    const e = this.map.get(id);
    if (e) this.applyLook(e, look, lv);
  }

  applyLook(e, look, lv) {
    e.look = look; e.lv = lv;
    const v = e.view, was = v.rig;
    wearOutfit(v, look.outfit);
    if (v.rig !== was || v.hatId !== look.hat) wearHat(v, look.hat);
    if (v.rig !== was || v.backId !== look.back) wearBack(v, look.back);
    if (v.rig !== was || v.hatId !== look.hat || v.backId !== look.back) { this.castShadows(e); if (e.ghost) ghostly(v, true); }
    if (e.glider) { e.glider.setWing(look.wing); e.glider.setChute(look.chute); }
    if (isPet(look.pet) || e.pet) (e.pet || (e.pet = new Pet(this.scene))).set(look.pet);
    const el = e.tag.querySelector('.lv');
    el.textContent = lv; el.style.display = lv > 0 ? '' : 'none';
    for (const c of [...e.tag.classList]) if (c.startsWith('tg-')) e.tag.classList.remove(c);
    if (look.tag && look.tag !== 'plain') e.tag.classList.add('tg-' + look.tag);
  }

  drop(id) {
    this.looks.delete(id);
    const e = this.map.get(id);
    if (!e) return;
    this.dispose(e);
    this.map.delete(id);
  }

  dispose(e) {
    const v = e.view;
    this.scene.remove(v.holder);
    v.holder.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.dispose) o.material.dispose(); if (o.skeleton) o.skeleton.dispose(); } });
    if (v.shadow) { this.scene.remove(v.shadow); v.shadow.geometry.dispose(); v.shadow.material.dispose(); }
    for (const x of [v.guide, v.targetRing]) if (x) { this.scene.remove(x); x.geometry.dispose(); x.material.dispose(); }
    for (const b of v.bursts) { this.scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); }
    if (e.beam) { this.scene.remove(e.beam); e.beam.dispose(); e.beam = null; }
    if (e.pet) { e.pet.dispose(); e.pet = null; }
    if (e.glider) {
      this.scene.remove(e.glider);
      e.glider.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
      e.glider = null;
    }
    e.tag.remove();
  }

  clear() { for (const e of this.map.values()) this.dispose(e); this.map.clear(); this.looks.clear(); }

  /** forget where everyone was (a new run) */
  reset() {
    for (const e of this.map.values()) {
      e.buf.length = 0; e.cur = null; e.events.length = 0;
      e.plat = -1; e.offX = e.offY = e.offZ = e.pdX = e.pdY = e.pdZ = 0;
      e.view.holder.visible = false; if (e.view.shadow) e.view.shadow.visible = false;
      if (e.glider) { e.glider.visible = false; e.gliderK = 0; }
      if (e.pet) e.pet.hide();
      e.tag.classList.remove('on', 'sos', 'it');
      if (e.ghost) { ghostly(e.view, false); e.ghost = false; }
      if (e.beam) e.beam.visible = false;
    }
  }

  /** a player's emote: a bubble on the name tag for a few seconds (and the hero waves or cheers) */
  emote(id, text, anim) {
    const e = this.map.get(id);
    if (!e) return false;
    const el = e.tag.querySelector('.emo');
    el.textContent = text;
    e.tag.classList.add('talk');
    e.emoT = 3.2;
    if (anim && e.view.startEmote) e.view.startEmote(anim);
    return e.visible && e.tag.classList.contains('on');
  }

  /**
   * where a player is now (not as drawn, a little in the past): the latest
   * snapshot carried on with its speed for the time since (at most 0.25 s)
   */
  present(id, now) {
    const e = this.map.get(id);
    if (!e || !e.buf.length) return null;
    const a = e.buf[e.buf.length - 1];
    const k = Math.max(0, Math.min(0.25, (now - a.ts) / 1000));
    const air = !(a.fl & F.GROUND) && !(a.fl & F.HANG);
    const o = this.tmpP || (this.tmpP = {});
    const P = this.platOf(a);
    if (P) { platToWorld(P, a.g[1], a.g[2], a.g[3], o); o.x += a.vx * k; o.z += a.vz * k; }
    else { o.x = a.x + a.vx * k; o.z = a.z + a.vz * k; o.y = a.y + (air ? a.vy * k : 0); }
    o.vx = a.vx; o.vy = a.vy; o.vz = a.vz;
    o.fl = a.fl; o.ts = a.ts; o.grounded = !!(a.fl & F.GROUND);
    return o;
  }

  /**
   * a snapshot from a player: s = { ts, x, y, z, f, vx, vy, vz, fl, hk, j, dj, pg, g }
   * (j / dj: how many jumps / double jumps so far: the hero jumps when they go up;
   *  g: on a moving platform, [its number, lx, ly, lz, facing] in its own frame, or null)
   */
  push(id, s) {
    const e = this.map.get(id);
    if (!e) return;
    const b = e.buf;
    if (b.length && s.ts <= b[b.length - 1].ts) {
      if (s.ts < b[b.length - 1].ts - 2000) b.length = 0;   // the clock jumped (a new estimate): start again
      else return;                                            // late and out of order
    }
    if (b.length) {
      const p = b[b.length - 1];
      if (s.j > p.j) e.events.push({ ts: s.ts, t: 'jump' });
      if (s.dj > p.dj) e.events.push({ ts: s.ts, t: 'dj' });
    }
    b.push(s);
    if (b.length > KEEP) b.shift();
    e.seen = performance.now();
  }

  /** where a player is now, as drawn (null if not known) */
  pos(id) { const e = this.map.get(id); return e && e.cur; }

  /**
   * the moving platform a snapshot stands on, if it can be trusted here:
   * there, solid, and not far from where they said they were
   */
  platOf(sn) {
    const g = sn.g;
    if (!g) return null;
    const c = this.cols[g[0]];
    if (!c || !c.dynamic || !c.solid) return null;
    const q = platToWorld(c, g[1], g[2], g[3], this.tmpW || (this.tmpW = {}));
    const dx = q.x - sn.x, dy = q.y - sn.y, dz = q.z - sn.z;
    return dx * dx + dy * dy + dz * dz < PLAT_FAR * PLAT_FAR ? c : null;
  }

  /**
   * @param {number} dt seconds
   * @param {number} now the shared clock (ms)
   * @param {number} time the world's animation time
   * @param {THREE.Camera} camera
   * @param {number} w screen width (css px)
   * @param {number} h screen height
   * @param {boolean} show draw them at all (in a run)
   */
  update(dt, now, time, camera, w, h, show) {
    this.frame++;
    const rt = now - DELAY;
    for (const e of this.map.values()) {
      const b = e.buf;
      const on = show && b.length > 0 && !(b[b.length - 1].fl & F.HIDE);
      if (!on) {
        e.view.holder.visible = false; if (e.view.shadow) e.view.shadow.visible = false;
        if (e.pet) e.pet.hide();
        e.tag.classList.remove('on');
        e.visible = false;
        if (e.beam) e.beam.visible = false;
        if (e.glider) { e.glider.visible = false; e.gliderK = 0; }
        continue;
      }
      // the two snapshots around the moment drawn
      let a = b[0], c = null, k = 0;
      if (rt <= b[0].ts) { a = b[0]; }
      else if (rt >= b[b.length - 1].ts) { a = b[b.length - 1]; }
      else {
        for (let i = b.length - 1; i > 0; i--) if (b[i - 1].ts <= rt) { a = b[i - 1]; c = b[i]; break; }
        k = c ? (rt - a.ts) / Math.max(1, c.ts - a.ts) : 0;
      }
      const s = e.cur || (e.cur = { x: 0, y: 0, z: 0, facing: 0, vx: 0, vy: 0, vz: 0, grounded: true, hang: null, hangK: 0, glide: false, fl: 0, pg: 0 });
      // on the same moving platform at both ends: where they stand on it, carried by it as it is now
      const Pa = this.platOf(a), P = Pa && (!c || (c.g && c.g[0] === a.g[0] && this.platOf(c))) ? Pa : null;
      if (c) {
        s.x = lerp(a.x, c.x, k); s.y = lerp(a.y, c.y, k); s.z = lerp(a.z, c.z, k);
        s.facing = lerpAng(a.f, c.f, k);
        s.vx = lerp(a.vx, c.vx, k); s.vy = lerp(a.vy, c.vy, k); s.vz = lerp(a.vz, c.vz, k);
      } else {
        // ahead of the news: carry on a moment with the last speed, then wait
        const over = Math.min(0.2, Math.max(0, (rt - a.ts) / 1000));
        const air = !(a.fl & F.GROUND) && !(a.fl & F.HANG);
        s.x = a.x + a.vx * over; s.z = a.z + a.vz * over;
        s.y = a.y + (air ? a.vy * over : 0);
        s.facing = a.f;
        const still = rt - a.ts > 400;
        s.vx = still ? 0 : a.vx; s.vy = still ? 0 : a.vy; s.vz = still ? 0 : a.vz;
      }
      // (dX..: the platform's way less the world's way, at this moment)
      let dX = 0, dY = 0, dZ = 0;
      if (P) {
        const W = this.tmpW || (this.tmpW = {});
        if (c) {
          platToWorld(P, lerp(a.g[1], c.g[1], k), lerp(a.g[2], c.g[2], k), lerp(a.g[3], c.g[3], k), W);
          s.facing = lerpAng(a.g[4], c.g[4], k) + (P.yaw || 0);
        } else {
          platToWorld(P, a.g[1], a.g[2], a.g[3], W);
          const over = Math.min(0.2, Math.max(0, (rt - a.ts) / 1000));
          W.x += a.vx * over; W.z += a.vz * over;
          s.facing = a.g[4] + (P.yaw || 0);
        }
        dX = W.x - s.x; dY = W.y - s.y; dZ = W.z - s.z;
      }
      // stepping on or off a platform: the two ways of placing them differ by the delay's
      // worth of its motion; the hero glides across that instead of jumping
      const pid = P ? P.id : -1;
      if (pid !== e.plat) {
        e.offX += e.pdX - dX; e.offY += e.pdY - dY; e.offZ += e.pdZ - dZ;
        if (e.offX * e.offX + e.offY * e.offY + e.offZ * e.offZ > PLAT_FAR * PLAT_FAR) e.offX = e.offY = e.offZ = 0;
        e.plat = pid;
      }
      e.pdX = dX; e.pdY = dY; e.pdZ = dZ;
      if (e.offX || e.offY || e.offZ) {
        const f = Math.exp(-dt * SNAP_BACK);
        e.offX *= f; e.offY *= f; e.offZ *= f;
        if (Math.abs(e.offX) + Math.abs(e.offY) + Math.abs(e.offZ) < 0.002) e.offX = e.offY = e.offZ = 0;
      }
      s.x += dX + e.offX; s.y += dY + e.offY; s.z += dZ + e.offZ;
      const n = c && k > 0.5 ? c : a;
      s.fl = n.fl; s.pg = n.pg;
      // a spirit (Together: fallen, waiting for a friend): see-through, with a beam over it
      const spirit = !!(n.fl & F.SPIRIT);
      if (spirit !== e.ghost) { ghostly(e.view, spirit); e.ghost = spirit; e.tag.classList.toggle('sos', spirit); }
      const it = !!(n.fl & F.IT);
      e.tag.classList.toggle('it', it);
      const bk = spirit ? 'sos' : it ? 'it' : '';
      if (bk && !e.beam) { e.beam = makeBeam(); this.scene.add(e.beam); }
      if (e.beam) {
        if (bk !== e.beamKind) { e.beamKind = bk; if (bk) e.beam.setKind(bk); }
        e.beam.visible = !!bk;
        if (bk) {
          e.beam.position.set(s.x, s.y, s.z);
          const w = 0.75 + 0.25 * Math.sin(time * 5);
          e.beam.beam.material.opacity = 0.16 + 0.1 * w;
          e.beam.ring.scale.setScalar(1 + 0.15 * Math.sin(time * 4));
        }
      }
      if (e.emoT > 0) { e.emoT -= dt; if (e.emoT <= 0) e.tag.classList.remove('talk'); }
      s.grounded = !!(n.fl & F.GROUND);
      s.hang = n.fl & F.HANG ? (n.fl & F.CLIMB ? 'climb' : 'hang') : null;
      s.hangK = n.hk || 0;
      s.glide = !!(n.fl & F.GLIDE);
      s.ts = n.ts;

      // jumps and landings, as they happen in the drawn past
      const v = e.view;
      while (e.events.length && e.events[0].ts <= rt) {
        const ev = e.events.shift();
        if (ev.t === 'jump') v.onJump(); else v.onDoubleJump(s.x, s.y, s.z);
      }
      const hh = v.rig.quad ? 0.62 : 1.75, near = Math.hypot(s.x - camera.position.x, s.y - camera.position.y, s.z - camera.position.z) < 70;
      if (s.grounded && !e.wasGround && e.lastVy < -3) {
        v.onLand(-e.lastVy);
        // their landing effect (cosmetics.js)
        if (this.fx && e.look && near && -e.lastVy > 4.5 && !e.ghost) landing(this.fx, e.look.land, s.x, s.y, s.z, Math.min(1, -e.lastVy / 18), hh);
      }
      e.wasGround = s.grounded;
      // their trail, their hat's sparkle and their paraglider
      if (this.fx && e.look && near && !e.ghost) trail(this.fx, e.look.trail, s, dt, e.trailAcc, hh, time);
      keepHat(v, time);
      this.glide(e, s, dt, time, hh);
      e.lastVy = s.vy;

      if ((this.frame + e.id) % 4 === 0 || e.groundY < -1e8) e.groundY = groundBelow(this.cols, s.x, s.y + 0.05, s.z);
      const dx = s.x - camera.position.x, dy = s.y - camera.position.y, dz = s.z - camera.position.z;
      const far = dx * dx + dy * dy + dz * dz > 160 * 160;
      v.holder.visible = !far;
      e.visible = !far;
      if (!far) v.update(dt, s, e.groundY, time);
      else if (v.shadow) v.shadow.visible = false;
      // their companion (glad when they are)
      if (e.pet) { if (near && !e.ghost) e.pet.update(dt, s, hh, { glad: v.cheer >= 0, fx: this.fx, eye: camera.position }); else e.pet.hide(); }
      this.placeTag(e, s, camera, w, h, Math.sqrt(dx * dx + dy * dy + dz * dz), now);
    }
  }

  /** a friend's paraglider (their colours), opened while they glide */
  glide(e, s, dt, time, hh) {
    const on = s.glide && !e.ghost;
    if (!on && !e.glider) return;
    if (!e.glider) { e.glider = makeGlider((e.look && e.look.chute) || 'classic', (e.look && e.look.wing) || 'para', this.tone); e.glider.visible = false; this.scene.add(e.glider); }
    e.gliderK += ((on ? 1 : 0) - e.gliderK) * Math.min(1, dt * (on ? 10 : 7));
    const g = e.glider;
    g.visible = e.gliderK > 0.02 && e.visible;
    if (!g.visible) return;
    placeGlider(g, e.view, e.gliderK, time, e.id);
  }

  placeTag(e, s, camera, w, h, dist, now) {
    const top = e.view.rig.quad ? 0.95 : 2.15;
    const p = this.tmp || (this.tmp = { x: 0, y: 0, z: 0 });
    const v = this.vec || (this.vec = new THREE.Vector3());
    v.set(s.x, s.y + top, s.z).project(camera);
    const behind = v.z > 1 || v.z < -1;
    const on = !behind && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && dist < 220;
    e.tag.classList.toggle('on', on);
    if (!on) return;
    p.x = (v.x * 0.5 + 0.5) * w; p.y = (-v.y * 0.5 + 0.5) * h;
    const sc = Math.max(0.6, Math.min(1, 26 / Math.max(1, dist)));
    e.tag.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%) scale(${sc.toFixed(2)})`;
    const stale = now - (s.ts || 0) > STALE;
    e.tag.classList.toggle('stale', stale);
    // (the height climbed; in tag: how far away)
    const txt = this.tagText ? this.tagText(e, s, dist) : `${Math.floor(s.pg || 0)} m`;
    if (e.tagTxt !== txt) { e.tagTxt = txt; e.tag.lastChild.textContent = txt; }
  }
}
