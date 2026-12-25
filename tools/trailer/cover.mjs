// The cover for Reels, Shorts and TikTok, 1080 x 1920: the two worlds of the logo, taken from the game,
// and a hero who leaps from one to the other. What matters is inside the middle 1080 x 1440 (the grid of a profile).
//   node tools/trailer/build.mjs && node tools/trailer/cover.mjs [bg|en] [cover.jpg]
import { stage, done } from './stage.mjs';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire('/tmp/x.cjs')('playwright');
const [lang = 'bg', out = '/tmp/tr/cover.jpg'] = process.argv.slice(2), dir = process.env.GAME || '/tmp/tr/game';
const R = new URL('../../public/', import.meta.url).pathname, b64 = (f, t) => `data:${t};base64,${readFileSync(f).toString('base64')}`;
const W = { bg: ['ПЪРВИ ТРЕЙЛЪР', '14 СВЯТА  •  13 ГЕРОИ'], en: ['FIRST TRAILER', '14 WORLDS  •  13 HEROES'] }[lang];

// ---- the pictures: a place of a map with nobody in it, and a hero in a pose on nothing
async function place(map, world, step, key) {
  const S = await stage({ map, world, w: 1080, h: 1920, dir }), K = [[0, ...key], [1, ...key]];
  const u = await S.page.evaluate((s) => { DIR.setup(s); for (const d of window.__tr.world.idols || []) if (d.g) d.g.scale.setScalar(1e-4); DIR.go(1 / 60); DIR.go(1 / 60); return DIR.shot('image/jpeg', 0.96); }, { act: 'stand', step, pre: 0.1, dur: 1, hide: true, hero: 'alex', rate: 1, cam: { keys: K, tall: K, shake: 0 } });
  await S.close(); return u;
}
const HERO = {
  look: { back: 'cape' }, vz: 6, vy: -3, n: 120, tilt: -0.15, lx: -0.35, cam: [-1.95, -0.6, 2.5, 1.0, 43],
  pose: { thR: 0.85, knR: 0.95, anR: 0.5, thL: -1.5, knL: 1.7, anL: 0.1, shLx: -2.6, shLz: 0.25, elL: -0.2, shRx: 0.95, shRz: -0.7, elR: -0.85, lean: 0.22, twist: 0.25, hipTwist: 0.1, neck: -0.25 },
  cape: [0.42, 1.35, 1.08, 0.1],   // (how it leaves the shoulders, how it ends, its length, the ripples)
  light: [['h', '#f2f5ff', 1.7, '#7a6a9a'], ['d', '#fff0dc', 3.8, -3.5, 3, 2.8], ['d', '#35e0ff', 5, 2, 2, 5], ['d', '#ffb45a', 4, -2, 3, -5], ['d', '#ff4fd0', 2.4, 2, -3, 1]],
};
async function hero(q, w = 1800, h = 1800) {
  const S = await stage({ map: 'peak', w, h, dir });
  await S.page.evaluate(() => {
    window.POSE = async (q, w, h) => {
      const R = window.__tr, { THREE, renderer: r, scene, view, world } = R;
      DIR.setup({ act: 'stand', step: 17, hero: q.hero || 'alex', look: q.look || {}, pre: 0.1, dur: 2, rate: 1, cam: { keys: [[0, 0, 1, 4, 0, 1, 0, 40]] } });
      // the pose held, the cape let fly behind for a while
      const T0 = view.target, p = { ...q.pose }; view.target = () => { const T = {}; for (const j in view.pose) T[j] = p[j] || 0; return T; };
      const s = { x: 0, y: 500, z: 0, facing: 0, vx: 0, vy: q.vy ?? -3, vz: q.vz ?? 6, grounded: false, glide: false, hang: null, hangK: 0 };
      for (let i = 0; i < (q.n || 90); i++) view.update(1 / 60, s, -1e9, 1 + i / 60);
      if (q.cape) {   // the cape in the wind: bent along an arc from the shoulders, with ripples
        let G0 = null; view.holder.traverse((o) => { if (o.userData.anim && o.parent === view.rig.spine) G0 = o; });
        for (let i = 0; i < 300; i++) G0.userData.anim(10 + i * 0.1, null);
        const [a0, a1, len, rip, side = 0] = q.cape;
        G0.traverse((m) => { if (!m.isMesh) return; const P = m.geometry.attributes.position, p = P.array, y0 = 0.42;
          for (let i = 0; i < P.count; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], d = y0 - y; if (d <= 0 || z > -0.03) continue;
            let Y = y0, Z = z, th = 0; const n = 24, h = d * len / n; for (let j = 0; j < n; j++) { const u = (j + 0.5) * h; th = a0 + (a1 - a0) * Math.min(1, u / 0.7); th *= Math.min(1, u / 0.12); Y -= Math.cos(th) * h; Z -= Math.sin(th) * h; }
            const w = rip * d * (Math.sin(d * 9 + x * 5 + (q.ph || 0)) * 0.6 + Math.sin(x * 17 + d * 4) * 0.4); Y += Math.sin(th) * w; Z -= Math.cos(th) * w;
            p[i * 3] = x * (1 + 0.25 * d) + side * d * d; p[i * 3 + 1] = Y; p[i * 3 + 2] = Z; }
          P.needsUpdate = true; m.geometry.computeVertexNormals(); });
      }
      view.holder.rotation.set(q.tilt || 0, 0, q.roll || 0); view.holder.updateMatrixWorld(true);
      const hid = [], keep = (o) => { let a = view.holder; while (a) { if (a === o) return true; a = a.parent; } return false; };
      scene.traverse((o) => { if (o.isLight && o.visible) { o.visible = false; hid.push(o); } });
      for (const c of scene.children) if (!keep(c) && c.visible) { c.visible = false; hid.push(c); }
      const g = new THREE.Group(); scene.add(g);
      for (const [kind, col, power, x, y, z] of q.light) { const l = kind === 'h' ? new THREE.HemisphereLight(col, x, power) : new THREE.DirectionalLight(col, power); if (kind !== 'h') { l.position.set(x, 500 + y, z); l.target.position.set(0, 501, 0); g.add(l.target); } g.add(l); }
      const [side, up, dist, look, fov] = q.cam, cam = new THREE.PerspectiveCamera(fov, w / h, 0.05, 60); cam.position.set(side, 500 + up, dist); cam.up.set(0, 1, 0); cam.lookAt(q.lx || 0, 500 + look, 0); cam.updateMatrixWorld();
      const bg = scene.background, fog = scene.fog, env = scene.environment; scene.fog = null; if (q.env === 0) scene.environment = null; const ei = scene.environmentIntensity; if (q.env !== undefined) scene.environmentIntensity = q.env;
      const A = [];
      for (const c of [0x000000, 0xffffff]) {
        scene.background = new THREE.Color(c); r.setRenderTarget(null); r.setViewport(0, 0, w, h); r.setScissorTest(false); r.clear(); r.render(scene, cam);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.drawImage(r.domElement, 0, 0, w, h); A.push(x.getImageData(0, 0, w, h));
      }
      const a = A[0].data, b = A[1].data, o = new ImageData(w, h), d = o.data, W = [b[0], b[1], b[2]], K = [a[0], a[1], a[2]];
      for (let i = 0; i < d.length; i += 4) { let t = 0; for (let j = 0; j < 3; j++) t += (b[i + j] - a[i + j]) / (W[j] - K[j]); const al = Math.max(0, Math.min(1, 1 - t / 3)); if (al > 0.004) for (let j = 0; j < 3; j++) d[i + j] = Math.max(0, Math.min(255, (a[i + j] - K[j] * (1 - al)) / al)); d[i + 3] = al * 255; }
      scene.background = bg; scene.fog = fog; scene.environment = env; scene.environmentIntensity = ei; scene.remove(g); for (const c of hid) c.visible = true; delete view.target; view.target = T0;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(o, 0, 0); return cv.toDataURL('image/png');
    };
  });
  const u = await S.page.evaluate(([q, w, h]) => POSE(q, w, h), [q, w, h]); await S.close(); return u;
}
const [left, right, cut] = await Promise.all([place('peak', 'real', 17, [0, 3, -9, 0, 12, 60, 58]), place('tower', 'neon', 186, [0, 0.6, -7, -4, 6, 14, 72]), hero(HERO)]), P = { left, right, hero: cut };
await done();

// ---- the cover
const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
// the line between the worlds: a slant, as sharp as in the logo
const X0 = 640, X1 = 440;
const sparks = Array.from({ length: 46 }, () => { const y = 380 + rnd() * 1250, x = 1080 * rnd(), mid = X0 + (X1 - X0) * y / 1920, right = x > mid, s = 5 + rnd() * 13; return right ? `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="2" fill="${rnd() < 0.5 ? '#46f3ff' : '#ff5ad8'}" opacity="${0.35 + rnd() * 0.6}" transform="rotate(${rnd() * 60} ${x} ${y})"/>` : `<path d="M${x} ${y} q${s * 0.9} ${-s * 0.9} ${s * 1.8} 0 q${-s * 0.9} ${s * 0.9} ${-s * 1.8} 0" fill="${rnd() < 0.55 ? '#ffd9a0' : '#ffffff'}" opacity="${0.4 + rnd() * 0.5}" transform="rotate(${rnd() * 180} ${x} ${y})"/>`; }).join('');
const lines = Array.from({ length: 16 }, () => { const a = -0.62 + (rnd() - 0.5) * 0.1, x = 60 + rnd() * 560, y = 900 + rnd() * 520, l = 120 + rnd() * 260; return `<path d="M${x} ${y} l${-Math.cos(a) * l} ${-Math.sin(a) * l}" stroke="url(#sp)" stroke-width="${2 + rnd() * 6}" stroke-linecap="round" opacity="${0.25 + rnd() * 0.5}"/>`; }).join('');
const html = `<meta charset="utf-8"><style>
@font-face{font-family:Rubik;font-weight:300 900;src:url(${b64(R + 'fonts/rubik-cyrillic.woff2', 'font/woff2')});unicode-range:U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116}
@font-face{font-family:Rubik;font-weight:300 900;src:url(${b64(R + 'fonts/rubik-latin.woff2', 'font/woff2')});unicode-range:U+0000-00FF,U+2000-206F}
*{margin:0;box-sizing:border-box} body{width:1080px;height:1920px;overflow:hidden;position:relative;background:#000;font-family:Rubik;color:#fff}
.a{position:absolute;inset:0}
.l{background:url(${P.left}) 0 0/1080px 1920px;clip-path:polygon(0 0,${X0}px 0,${X1}px 100%,0 100%);filter:saturate(1.3) contrast(1.1) brightness(1.06)}
.lw{clip-path:polygon(0 0,${X0}px 0,${X1}px 100%,0 100%);background:radial-gradient(900px 900px at 560px 760px,rgba(255,214,140,.62),rgba(255,170,90,.18) 55%,transparent 75%),linear-gradient(rgba(255,150,60,.16),transparent 60%);mix-blend-mode:soft-light}
.r{background:url(${P.right}) 0 0/1080px 1920px;clip-path:polygon(${X0}px 0,100% 0,100% 100%,${X1}px 100%);filter:saturate(1.22) contrast(1.12)}
.glow{background:radial-gradient(520px 560px at 560px 1010px,rgba(255,255,255,.62),rgba(190,235,255,.24) 45%,transparent 72%);mix-blend-mode:screen}
.dark{background:linear-gradient(rgba(3,8,30,.3),rgba(3,8,30,.06) 22%,transparent 42%,transparent 66%,rgba(3,6,24,.5) 79%,rgba(3,6,24,.84))}
.vig{background:radial-gradient(900px 1300px at 540px 940px,transparent 62%,rgba(2,4,20,.42))}
.hero{position:absolute;left:-150px;top:290px;width:1410px;filter:contrast(1.05) saturate(1.08) drop-shadow(0 0 2px rgba(255,255,255,.8)) drop-shadow(0 0 30px rgba(150,235,255,.6)) drop-shadow(0 34px 34px rgba(2,6,30,.45))}
.logo{position:absolute;left:50%;top:262px;width:196px;height:196px;margin-left:-98px;border-radius:46px;border:7px solid #fff;box-shadow:0 14px 40px rgba(2,6,30,.6),0 0 60px rgba(120,225,255,.45)}
.t{position:absolute;left:0;right:0;top:474px;text-align:center;font-weight:900;font-style:normal;line-height:.86;letter-spacing:-.005em;transform:skewX(-7deg)}
.t i{font-style:normal;display:block;font-size:78px;letter-spacing:.12em;margin-right:-.12em}
.t b{display:block;font-weight:900;font-size:173px}
.x{color:#fff;-webkit-text-stroke:0;text-shadow:0 3px 0 #dfe9ff,0 6px 0 #0a2f66,0 9px 0 #0a2f66,0 13px 0 #08224d,0 24px 34px rgba(2,6,30,.75)}
.bd{position:absolute;left:50%;top:1432px;transform:translateX(-50%) skewX(-7deg);white-space:nowrap;font-weight:900;font-size:78px;line-height:1;padding:24px 42px 24px;border-radius:22px;background:linear-gradient(95deg,#ff8a1f,#ff4d5e 48%,#d63bff);box-shadow:0 8px 0 rgba(60,8,70,.75),0 24px 50px rgba(2,6,30,.6),inset 0 3px 0 rgba(255,255,255,.45)}
.sub{position:absolute;left:0;right:0;top:1582px;text-align:center;font-weight:800;font-size:50px;letter-spacing:.06em;text-shadow:0 3px 0 rgba(4,10,40,.9),0 6px 24px rgba(2,6,30,.95);white-space:pre}
</style><body>
<div class="a l"></div><div class="a lw"></div><div class="a r"></div>
<svg class="a" width="1080" height="1920"><defs><linearGradient id="sp"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><filter id="g" x="-300%" width="700%"><feGaussianBlur stdDeviation="16"/></filter><filter id="g2" x="-300%" width="700%"><feGaussianBlur stdDeviation="46"/></filter></defs>
<path d="M${X0} -20 L${X1} 1940" stroke="#7fe9ff" stroke-width="90" filter="url(#g2)" opacity=".5"/><path d="M${X0} -20 L${X1} 1940" stroke="#bff6ff" stroke-width="22" filter="url(#g)"/><path d="M${X0} -20 L${X1} 1940" stroke="#fff" stroke-width="6"/></svg>
<div class="a glow"></div><div class="a dark"></div><div class="a vig"></div>
<svg class="a" width="1080" height="1920">${lines}${sparks}</svg>
<img class="hero" src="${P.hero}">
<img class="logo" src="${b64(R + 'img/logo.webp', 'image/webp')}">
<div class="t x"><i>THE</i><b>CLIMBWAY</b></div>
<div class="bd">${W[0]}</div><div class="sub">${W[1]}</div>`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
await p.setContent(html); await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())])); await p.waitForTimeout(300);
await p.screenshot({ path: out, ...(out.endsWith('.png') ? {} : { type: 'jpeg', quality: 95 }) }); await b.close(); console.log(out);
