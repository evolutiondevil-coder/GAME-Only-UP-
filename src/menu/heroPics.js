// The heroes who only stand beside the chosen one are pictures of themselves:
// one image with all of them (public/img/heroes/all.webp, made by
// tools/heropics.mjs from the very same models), so their screen opens at once
// and costs next to nothing. Only the chosen hero is a real model.
// A hero dressed up by the player gets a picture of their own, taken from the
// model once it is there (MenuWorld.snap) and kept for the next time.
import * as THREE from 'three';
import { CELL, GRID, FOOT, LIST } from './heroPicsData.js';

export { CELL, FOOT, LIST };
const KEY = 'neonspire.pic.';

const VS = /* glsl */`
uniform vec4 uR; uniform vec2 uC; uniform float uT, uS, uFlip, uFoot, uPull; varying vec2 vU;
void main() {
  vec2 p = position.xy;                       // x: -0.5 .. 0.5, y: 0 .. 1
  vU = uR.xy + uR.zw * vec2(0.5 + p.x * uFlip, p.y);
  float h = max(0.0, p.y - uFoot);            // (a breath: the feet stay where they are)
  p.x += sin(uT * 0.8 + uS) * 0.007 * h * h; p.y += sin(uT * 1.7 + uS) * 0.0045 * h;
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  c.xy += vec2(p.x, p.y - uFoot) * uC;
  c.xyz *= 1.0 - uPull / length(c.xyz);       // (nearer along the ray, the same on the screen: never cut by its step)
  gl_Position = projectionMatrix * c;
}`;
const FS = 'uniform sampler2D uMap; uniform float uA; varying vec2 vU; void main() { vec4 c = texture2D(uMap, vU) * uA; if (c.a < 0.004) discard; gl_FragColor = c; }';

const plain = (t) => { t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; return t; };
function blob() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  q.addColorStop(0, 'rgba(0,0,0,0.85)'); q.addColorStop(0.6, 'rgba(0,0,0,0.45)'); q.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class HeroPics {
  /** src: where the image with all of them is */
  constructor(src) {
    this.uT = { value: 0 }; this.ready = false;
    this.quad = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
    this.disc = new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2);
    this.shade = new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, fog: false, toneMapped: false });
    this.all = plain(new THREE.Texture());
    const img = new Image(), done = () => { this.all.image = img; this.all.needsUpdate = true; this.ready = true; };
    img.decoding = 'async'; img.src = src;
    this.loaded = (img.decode ? img.decode() : new Promise((ok, no) => { img.onload = ok; img.onerror = no; })).then(done, () => { /* no picture: only the chosen hero is seen */ });
  }
  /** put on the graphics card now (not in the first frame that needs it) */
  warm(r) { if (this.ready && !this.warmed) { this.warmed = true; r.initTexture(this.all); } }
  sleep() { if (this.warmed) { this.warmed = false; this.all.dispose(); } }
  /** the picture of one hero, on its feet at the group's origin */
  stand(id, parent) {
    const I = LIST[id], g = new THREE.Group(), n = I.i, w = 1 / GRID[0], h = 1 / GRID[1];
    const u = { uMap: { value: this.all }, uR: { value: new THREE.Vector4((n % GRID[0]) * w, 1 - (Math.floor(n / GRID[0]) + 1) * h, w, h) }, uC: { value: new THREE.Vector2() }, uA: { value: 1 }, uT: this.uT, uS: { value: n * 1.7 }, uFlip: { value: 1 }, uFoot: { value: FOOT }, uPull: { value: 0 } };
    const m = new THREE.Mesh(this.quad, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u, transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: false }));
    m.frustumCulled = false; m.renderOrder = 4;
    const d = new THREE.Mesh(this.disc, this.shade); d.renderOrder = 2; d.position.y = 0.02;
    g.add(m, d); g.visible = false; parent.add(g);
    return { g, m, d, u, fill: I.fill, base: u.uR.value.clone(), look: '' };
  }
  /** a player's own picture of a hero (a canvas or an image of one cell), in place of the common one; null: the common one */
  own(P, look, img, fill) {
    const t = P.u.uMap.value; if (t !== this.all) t.dispose();
    P.look = look;
    if (!img) { P.u.uMap.value = this.all; P.u.uR.value.copy(P.base); P.fill = LIST[P.id].fill; return; }
    const q = plain(new THREE.Texture(img)); q.needsUpdate = true;
    P.u.uMap.value = q; P.u.uR.value.set(0, 0, 1, 1); P.fill = fill;
  }
  /** kept on this device: { look, fill, d: the image } */
  save(id, look, fill, canvas) { try { localStorage.setItem(KEY + id, JSON.stringify({ look, fill, d: canvas.toDataURL('image/webp', 0.9) })); } catch { /* storage full or off */ } }
  load(id, look) {
    let o = null; try { o = JSON.parse(localStorage.getItem(KEY + id) || 'null'); } catch { /* nothing */ }
    if (!o || o.look !== look || !/^data:image\//.test(o.d)) return Promise.resolve(null);
    const img = new Image(); img.src = o.d;
    return (img.decode ? img.decode() : new Promise((ok, no) => { img.onload = ok; img.onerror = no; })).then(() => ({ img, fill: +o.fill || 0.66 }), () => null);
  }
}

/**
 * A picture of what `draw` draws, with its transparency: drawn over black and
 * over white in the corner of the game's own canvas (so nothing new is made
 * for it on the graphics card), read back without waiting for it.
 * draw(color) -> Promise of a canvas w × h
 */
export function cutOut(gl, w, h, draw) {
  const grab = () => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); return b;
  };
  draw('#000000'); const B = grab(); draw('#ffffff'); const W = grab();
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  const back = (b) => { const a = new Uint8Array(w * h * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, a); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(b); return a; };
  return new Promise((done, fail) => {
    let n = 0;
    const look = () => {
      const q = gl.clientWaitSync(s, 0, 0);
      if (q === gl.WAIT_FAILED || ++n > 400) { gl.deleteSync(s); gl.deleteBuffer(B); gl.deleteBuffer(W); fail(new Error('no picture')); return; }
      if (q === gl.TIMEOUT_EXPIRED) { setTimeout(look, 8); return; }
      gl.deleteSync(s);
      const k = back(B), l = back(W), c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'), im = x.createImageData(w, h), o = im.data;
      for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) {
        const p = ((h - 1 - y) * w + i) * 4, z = (y * w + i) * 4, a = 255 - Math.max(0, ((l[p] - k[p]) + (l[p + 1] - k[p + 1]) + (l[p + 2] - k[p + 2])) / 3);
        if (a < 2) continue;
        o[z] = Math.min(255, (k[p] * 255) / a); o[z + 1] = Math.min(255, (k[p + 1] * 255) / a); o[z + 2] = Math.min(255, (k[p + 2] * 255) / a); o[z + 3] = a;
      }
      x.putImageData(im, 0, 0); done(c);
    };
    look();
  });
}
