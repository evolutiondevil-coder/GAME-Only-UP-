// The other players in a multiplayer run: their heroes, moving smoothly
// between the snapshots that arrive 10-12 times a second, and their name tags.
//
// Each snapshot carries the sender's time on the room's shared clock. The
// heroes are drawn a little in the past (DELAY), between the two snapshots
// around that moment, so they move evenly however the messages bunch up on
// the way. A late snapshot is bridged for a moment with the last speed.
import { Vector3 } from 'three';
import { PlayerView } from '../playerView.js';
import { groundBelow } from '../physics.js';

export const COLORS = ['#ff5d6c', '#3fc8ff', '#ffd23f', '#7cff6b', '#c48bff', '#ff9a3d'];
export const colorOf = (id) => COLORS[(Math.max(1, id) - 1) % COLORS.length];

const DELAY = 170;        // ms behind the shared clock
const KEEP = 24;          // snapshots kept per player
const STALE = 3000;       // ms without news: the hero stands still (and fades from the tags)

// flags in a snapshot
export const F = { GROUND: 1, HANG: 2, CLIMB: 4, GLIDE: 8, HIDE: 16, FIN: 32 };

const lerp = (a, b, k) => a + (b - a) * k;
const lerpAng = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class Remotes {
  /**
   * @param {THREE.Scene} scene
   * @param {Array} cols the level's colliders (for the blob shadow)
   * @param {{shadows?: boolean, tags: HTMLElement, guideColor?: number}} o
   */
  constructor(scene, cols, o) {
    this.scene = scene;
    this.cols = cols;
    this.shadows = !!o.shadows;
    this.tags = o.tags;
    this.map = new Map();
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
      tag.innerHTML = '<b></b><small></small>';
      this.tags.appendChild(tag);
      e = {
        id: p.id, name: '', hero: '', color: colorOf(p.id), view, tag, buf: [], cur: null, groundY: -1e9,
        j: 0, dj: 0, events: [], wasGround: true, lastVy: 0, seen: 0, visible: false,
      };
      tag.style.setProperty('--c', e.color);
      this.map.set(p.id, e);
      view.holder.visible = false;
      if (view.shadow) view.shadow.visible = false;
      this.castShadows(e);
    }
    if (p.name && p.name !== e.name) { e.name = p.name; e.tag.firstChild.textContent = p.name; }
    if (p.hero && p.hero !== e.hero) {
      e.hero = p.hero;
      if (e.view.heroId !== p.hero) { e.view.setHero(p.hero); this.castShadows(e); }
    }
    return e;
  }

  castShadows(e) {
    if (!this.shadows) return;
    e.view.holder.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }

  get(id) { return this.map.get(id); }

  drop(id) {
    const e = this.map.get(id);
    if (!e) return;
    this.dispose(e);
    this.map.delete(id);
  }

  dispose(e) {
    const v = e.view;
    this.scene.remove(v.holder);
    v.holder.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.dispose) o.material.dispose(); } });
    if (v.shadow) { this.scene.remove(v.shadow); v.shadow.geometry.dispose(); v.shadow.material.dispose(); }
    for (const x of [v.guide, v.targetRing]) if (x) { this.scene.remove(x); x.geometry.dispose(); x.material.dispose(); }
    for (const b of v.bursts) { this.scene.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); }
    e.tag.remove();
  }

  clear() { for (const e of this.map.values()) this.dispose(e); this.map.clear(); }

  /** forget where everyone was (a new run) */
  reset() {
    for (const e of this.map.values()) {
      e.buf.length = 0; e.cur = null; e.events.length = 0;
      e.view.holder.visible = false; if (e.view.shadow) e.view.shadow.visible = false;
      e.tag.classList.remove('on');
    }
  }

  /**
   * a snapshot from a player: s = { ts, x, y, z, f, vx, vy, vz, fl, hk, j, dj, pg }
   * (j / dj: how many jumps / double jumps so far: the hero jumps when they go up)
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
        e.tag.classList.remove('on');
        e.visible = false;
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
      const n = c && k > 0.5 ? c : a;
      s.fl = n.fl; s.pg = n.pg;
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
      if (s.grounded && !e.wasGround && e.lastVy < -3) v.onLand(-e.lastVy);
      e.wasGround = s.grounded;
      e.lastVy = s.vy;

      if ((this.frame + e.id) % 4 === 0 || e.groundY < -1e8) e.groundY = groundBelow(this.cols, s.x, s.y + 0.05, s.z);
      const dx = s.x - camera.position.x, dy = s.y - camera.position.y, dz = s.z - camera.position.z;
      const far = dx * dx + dy * dy + dz * dz > 160 * 160;
      v.holder.visible = !far;
      e.visible = !far;
      if (!far) v.update(dt, s, e.groundY, time);
      else if (v.shadow) v.shadow.visible = false;
      this.placeTag(e, s, camera, w, h, Math.sqrt(dx * dx + dy * dy + dz * dz), now);
    }
  }

  placeTag(e, s, camera, w, h, dist, now) {
    const top = e.view.rig.quad ? 0.95 : 2.15;
    const p = this.tmp || (this.tmp = { x: 0, y: 0, z: 0 });
    const v = this.vec || (this.vec = new Vector3());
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
    const pg = Math.floor(s.pg || 0);
    if (e.tagPg !== pg) { e.tagPg = pg; e.tag.lastChild.textContent = `${pg} m`; }
  }
}
