// The cutting room (runs in a page): window.CUT.draw(f) puts frame f of the finished film on
// the canvas: the picture, its colours, the cuts, and the words over it. All of it is worked
// out from the frame's number alone, so any frame can be made by itself.
window.CUT = (() => {
  const cv = document.querySelector('canvas'), c = cv.getContext('2d', { alpha: false }), W = cv.width, H = cv.height, TALL = H > W, U = Math.min(W, H) / 1080;
  const { SHOTS, WORDS, LANG } = window.FILM, L = WORDS[LANG], FB = 28.125, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, u) => a + (b - a) * u;
  const out = (u) => 1 - (1 - clamp(u)) ** 3, inn = (u) => clamp(u) ** 3, back = (u) => { u = clamp(u) - 1; return 1 + 2.4 * u ** 3 + 1.4 * u ** 2; };
  const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const shotAt = (f) => SHOTS.find((s) => f >= s.f0 && f < s.f1);

  // ---- the cuts
  const HITS = [[12, 0.35, 0.5], [16, 0.3, 0.3], [29, 0.25, 0.6], [32, 1, 1], [48, 0.4, 0.4], [64, 0.6, 0.6], [68, 0.2, 0.2], [72, 0.2, 0.2], [76, 0.2, 0.2], [80, 0.45, 0.4], [93, 0.5, 0.5], [96, 0.75, 0.8], [112, 0.85, 0.9], [120, 1, 1]];   // [beat, light, force]
  const WHIP = new Set(['town', 'house', 'gym', 'market', 'book', 'station', 'jungle', 'volcano', 'city', 'sky', 'peak', 'swing', 'zip', 'fly', 'race2']);
  const since = (b, t) => (b >= t ? (b - t) * FB / 60 : 1e9);
  const whipDir = (s) => { const i = SHOTS.indexOf(s) % 4; return TALL ? [[0, -1], [0, 1], [1, 0], [0, -1]][i] : [[1, 0], [-1, 0], [0, -1], [-1, 0]][i]; };

  // the picture, W x H and more, moved by (x, y) with its mirror image beyond the edges
  function plate(img, x, y, k, rot) {
    c.save(); c.translate(W / 2 + x, H / 2 + y); if (rot) c.rotate(rot); c.scale(k, k);
    c.drawImage(img, -W / 2, -H / 2, W, H);
    const mx = Math.abs(x) > (k - 1) * W / 2 ? -Math.sign(x) : 0, my = Math.abs(y) > (k - 1) * H / 2 ? -Math.sign(y) : 0;
    if (mx) { c.save(); c.translate(mx * W, 0); c.scale(-1, 1); c.drawImage(img, -W / 2, -H / 2, W, H); c.restore(); }
    if (my) { c.save(); c.translate(0, my * H); c.scale(1, -1); c.drawImage(img, -W / 2, -H / 2, W, H); c.restore(); }
    c.restore();
  }
  const soft = document.createElement('canvas'); soft.width = W; soft.height = H; const sc = soft.getContext('2d', { alpha: false });
  function picture(img, f, s, b) {
    const fr = f - s.f0, n = s.f1 - s.f0, i = SHOTS.indexOf(s), nx = SHOTS[i + 1];
    let k = 1, x = 0, y = 0, rot = 0;
    // a push on the cut, and with every kick of the drum
    if (b >= 16 && b < 120) k += (s.beats === 1 ? 0.085 : 0.06) * Math.exp(-fr / 7);
    if ((b >= 32 && b < 80) || (b >= 96 && b < 103)) k += 0.014 * Math.exp(-((b % 1) * FB) / 6);
    if (b >= 30 && b < 32) k += 0.02 * Math.exp(-((b % 1) * FB) / 6);
    // hits shake it
    for (const [t, , a] of HITS) { const q = since(b, t); if (q < 0.55) { const e = a * (1 - q / 0.55) ** 2 * 15 * U; x += (hash(f * 1.7) * 2 - 1) * e; y += (hash(f * 2.3 + 9) * 2 - 1) * e; rot += (hash(f * 3.1 + 4) * 2 - 1) * e * 0.00022; k += a * 0.02 * (1 - q / 0.55); } }
    // thrown across to the next one
    let vx = 0, vy = 0; const IN = 6, OUT = 4;
    if (WHIP.has(s.id) && fr < IN) { const d = whipDir(s), u = 1 - out((fr + 1) / IN); x += d[0] * W * 0.5 * u; y += d[1] * H * 0.5 * u; const sp = 0.30 * (1 - fr / IN) ** 1.6; vx = d[0] * W * sp; vy = d[1] * H * sp; }
    if (nx && WHIP.has(nx.id) && n - fr <= OUT) { const d = whipDir(nx), u = inn((OUT - (n - fr) + 1) / OUT); x -= d[0] * W * 0.34 * u; y -= d[1] * H * 0.34 * u; vx = -d[0] * W * 0.26 * u; vy = -d[1] * H * 0.26 * u; }
    c.globalAlpha = 1; const v = Math.hypot(vx, vy);
    if (v > 6) { const N = Math.min(14, Math.max(5, Math.round(v / (16 * U)))); for (let j = 0; j < N; j++) { const u = j / (N - 1) - 0.5; c.globalAlpha = 1 / (j + 1); plate(img, x + vx * u, y + vy * u, k, rot); } c.globalAlpha = 1; }
    else plate(img, x, y, k, rot);
    // colours come apart for a moment at a hit
    let sp = 0; for (const [t, , a] of HITS) { const q = since(b, t); if (q < 0.3) sp = Math.max(sp, a * (1 - q / 0.3) ** 1.5); } if (s.id[0] === 'q' && fr < 8) sp = Math.max(sp, 0.5 * (1 - fr / 8));
    if (sp > 0.04) {
      const d = sp * 15 * U; sc.globalCompositeOperation = 'copy'; sc.drawImage(cv, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter';
      for (const [col, dx] of [['#f00', -d], ['#0f0', 0], ['#00f', d]]) { tint.globalCompositeOperation = 'copy'; tint.drawImage(soft, dx, 0, W, H); tint.globalCompositeOperation = 'multiply'; tint.fillStyle = col; tint.fillRect(0, 0, W, H); c.drawImage(tcv, 0, 0); }
      c.globalCompositeOperation = 'source-over';
    }
  }
  const tcv = document.createElement('canvas'); tcv.width = W; tcv.height = H; const tint = tcv.getContext('2d', { alpha: false });

  // ---- light over it: darker at the edges, a little more where words are
  let vig = null;
  function light(b, s) {
    if (!vig) { vig = c.createRadialGradient(W / 2, H * 0.48, Math.min(W, H) * 0.42, W / 2, H * 0.5, Math.hypot(W, H) * 0.56); vig.addColorStop(0, 'rgba(4,8,24,0)'); vig.addColorStop(1, 'rgba(4,8,24,0.42)'); }
    c.fillStyle = vig; c.fillRect(0, 0, W, H);
    if (b >= 29 && b < 32) { c.fillStyle = `rgba(3,5,18,${0.34 * clamp((b - 29) / 2.6)})`; c.fillRect(0, 0, W, H); }
  }
  function shade(y0, y1, a) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(4,10,30,0)'); g.addColorStop(1, `rgba(4,10,30,${a})`); c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }
  function flash(b) { let a = 0; for (const [t, l] of HITS) { const q = since(b, t); if (q < 0.4) a = Math.max(a, l * 0.92 * Math.exp(-q * 13)); } if (a > 0.01) { c.globalCompositeOperation = 'screen'; c.fillStyle = `rgba(255,250,240,${a})`; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; } }

  // ---- words
  const font = (px, w = 900) => { c.font = `${w} ${px}px Rubik`; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; };
  const wide = (t, sp) => { let w = 0; for (const ch of t) w += c.measureText(ch).width + sp; return w - sp; };
  // a letter in the game's way: white, on a block of colour, over a soft shadow
  function letter(ch, x, y, px, col, deep) {
    c.shadowColor = 'rgba(4,12,36,0.55)'; c.shadowBlur = px * 0.16; c.shadowOffsetY = px * 0.07; c.fillStyle = col; c.fillText(ch, x, y + deep); c.shadowColor = 'transparent';
    const n = Math.max(1, Math.round(deep / 2)); for (let i = n - 1; i > 0; i--) c.fillText(ch, x, y + deep * i / n); c.fillStyle = '#fff'; c.fillText(ch, x, y);
  }
  /** a line, letter by letter: at(i, n) says where each has got to: {x, y, a, r, k} from its place */
  function line(t, x, y, px, o = {}) {
    font(px, o.w); const sp = (o.sp ?? 0) * px, full = wide(t, sp), al = o.align ?? 0; let X = x - full * al; const n = t.length, deep = (o.deep ?? 0.055) * px; c.save(); if (o.skew) { c.translate(x, y); c.transform(1, 0, o.skew, 1, 0, 0); c.translate(-x, -y); }
    if (o.rot) { c.translate(o.px ?? x, o.py ?? y); c.rotate(o.rot); c.translate(-(o.px ?? x), -(o.py ?? y)); }
    for (let i = 0; i < n; i++) {
      const w = c.measureText(t[i]).width, m = o.at ? o.at(i, n) : { a: 1 }, a = clamp(m.a ?? 1) * (o.a ?? 1);
      if (a > 0.004 && t[i] !== ' ') { c.save(); c.globalAlpha = a; c.translate(X + w / 2 + (m.x || 0) * px, y - px * 0.35 + (m.y || 0) * px); if (m.r) c.rotate(m.r); if (m.k) c.scale(m.k, m.k); c.translate(-w / 2, px * 0.35); if (o.plain) { c.shadowColor = 'rgba(2,8,28,0.75)'; c.shadowBlur = px * 0.35; c.fillStyle = o.col || '#fff'; c.fillText(t[i], 0, 0); } else letter(t[i], 0, 0, px, o.col || '#0e4b8c', deep); c.restore(); }
      X += w + sp;
    }
    c.restore(); return full;
  }
  const fit = (t, px, max, w = 900, sp = 0) => { font(px, w); const f = wide(t, sp * px); return f > max ? px * max / f : px; };
  const T = (b, a) => (b - a) * FB / 60;   // seconds since beat a

  // a quiet sentence: comes out of the air, goes back into it
  function whisper(t, b, b0, b1, px, y, w = 600) {
    if (b < b0 || b > b1) return; const q = T(b, b0), e = T(b1, b), z = 1 + q * 0.012; px = fit(t, px, W * (TALL ? 0.84 : 0.8), w, 0.02);
    line(t, W / 2, y, px * z, { align: 0.5, w, sp: 0.02 + q * 0.004, plain: true, at: (i, n) => ({ a: Math.min(out((q - i * 0.028) / 0.55), clamp(e / 0.3)), y: 0.16 * (1 - out((q - i * 0.028) / 0.7)) }) });
  }
  // a word that lands
  function slam(t, b, b0, b1, px, x, y, o = {}) {
    if (b < b0 || b >= b1) return; const q = T(b, b0), e = T(b1, b), al = o.align ?? 0.5; px = fit(t, px, o.max ?? W * (TALL ? 0.88 : 0.86)); const u = clamp(q / 0.13), k = mix(1.9, 1, out(u)) + (o.still ? 0 : 0.02 * q), a = clamp(q / 0.05) * clamp(e / 0.07);
    c.save(); c.translate(x, y - px * 0.35); c.scale(k, k); if (q < 0.4) c.translate((hash(b * 91) - 0.5) * 9 * U * (1 - q / 0.4), (hash(b * 57) - 0.5) * 9 * U * (1 - q / 0.4)); c.translate(-x, -(y - px * 0.35)); line(t, x, y, px, { align: al, skew: o.skew ?? -0.1, col: o.col, a }); c.restore();
  }
  // the name of a world: a bar of its colour, the name out of it, a small line under
  function world(s, b, w) {
    const b0 = s.at, q = T(b, b0) - 0.04, e = T(b0 + s.beats, b), [name, sub, col] = w; let px = (TALL ? 108 : 104) * U, x = TALL ? W * 0.075 : W * 0.066, y = TALL ? H * 0.215 : H * 0.855;
    px = fit(name, px, TALL ? W * 0.82 : W * 0.6); const go = clamp(1 - e / 0.12) ** 2, bar = out(q / 0.2) * (1 - go); if (q < 0) return;
    c.save(); c.shadowColor = 'rgba(4,12,36,0.5)'; c.shadowBlur = 16 * U; c.fillStyle = col; const bh = px * 1.52; c.fillRect(x, y + px * 0.64 - bh * bar, 11 * U, bh * bar); c.restore();
    c.save(); c.beginPath(); c.rect(x + 11 * U, 0, W, H); c.clip();
    line(name, x + 38 * U - go * 90 * U, y, px, { col, a: 1 - go, at: (i) => { const u = back((q - 0.05 - i * 0.016) / 0.3); return { x: (1 - u) * -1.1, a: clamp((q - 0.05 - i * 0.016) / 0.1) }; } });
    line(sub, x + 40 * U - go * 60 * U, y + px * 0.53, px * 0.37, { w: 700, plain: true, sp: 0.02, a: out((q - 0.24) / 0.25) * (1 - go) });
    c.restore();
  }
  const VERB = {
    jump: (q) => ({ at: (i) => { const u = q - i * 0.05, v = clamp(u / 0.5); return { y: u < 0 ? 1.4 : -1.15 * Math.sin(Math.PI * v) * (1 - v * 0.2) + (1 - clamp(u / 0.1)) * 1.4, a: clamp(u / 0.06), r: (1 - v) * 0.3 }; } }),
    swing: (q, x, y, px) => ({ rot: 0.24 * Math.cos(q * 5.2) * Math.exp(-q * 1.35) * (q < 2 ? 1 : 0), py: y - px * 3.4, at: (i) => ({ a: clamp(q / 0.1) }) }),
    zip: (q) => ({ skew: -0.16 - 0.35 * (1 - out(q / 0.4)), at: (i, n) => { const u = 1 - out((q - i * 0.012) / 0.42); return { x: -7 * u, y: -2.4 * u, a: clamp((q - i * 0.012) / 0.12) }; } }),
    fly: (q) => ({ sp: 0.02 + 0.1 * out(q / 1.6), at: (i, n) => ({ a: clamp((q - i * 0.05) / 0.25), y: 0.9 * (1 - out((q - i * 0.05) / 0.9)) - 0.07 * Math.sin(q * 3.2 + i * 0.8), r: 0.03 * Math.sin(q * 2.6 + i) }) }),
  };
  function verb(s, b, t, col) {
    const q = T(b, s.at), e = T(s.at + s.beats, b); let px = (TALL ? 210 : 214) * U, x = TALL ? W / 2 : W * 0.07, y = TALL ? H * 0.235 : H * 0.88, al = TALL ? 0.5 : 0; px = fit(t, px, TALL ? W * 0.86 : W * 0.72);
    const o = VERB[s.id](q, x, y, px); if (s.id === 'swing') { font(px); o.px = TALL ? x : x + wide(t, 0) / 2; } line(t, x, y, px, { align: al, col, a: clamp(e / 0.08), ...o });
  }
  function hero(s, b, t, i) {
    const q = T(b, s.at), left = s.cam.keys[0][1] < 0, col = ['#ff7a1a', '#12b5a6', '#3a8bff', '#a8622a', '#ff6a1f', '#5a6cff', '#7b3ff2', '#f0a400', '#17a86b', '#c0273d', '#d0602a', '#38b54a', '#e0522e'][i];
    let px = (TALL ? 176 : 190) * U; const max = TALL ? W * 0.86 : W * 0.43; px = fit(t, px, max); const x = TALL ? W / 2 : left ? W * 0.07 : W * 0.93, al = TALL ? 0.5 : left ? 0 : 1, y = TALL ? H * 0.23 : H * 0.6, u = out(q / 0.12), d = left ? -1 : 1;
    // a strip of the hero's colour goes by under the name
    c.save(); c.globalAlpha = 0.92; c.fillStyle = col; const g = out(q / 0.16), h = px * 0.13; if (TALL) c.fillRect(W / 2 - W * 0.43 * g, y + px * 0.22, W * 0.86 * g, h); else c.fillRect(left ? 0 : W - W * 0.47 * g, y + px * 0.22, W * 0.47 * g, h); c.restore();
    line(t, x + d * (1 - u) * 420 * U + d * q * -14 * U, y, px, { align: al, skew: -0.08, col, a: clamp(q / 0.05) });
  }
  let emblem = null; const PET = [];
  function name(b) {
    const q = T(b, 120), y0 = TALL ? H * 0.20 : H * 0.15, sz = (TALL ? 250 : 206) * U, k = mix(2.4, 1, out(q / 0.18)) + 0.006 * q, title = 'THE CLIMBWAY', px = fit(title, (TALL ? 132 : 158) * U, W * (TALL ? 0.9 : 0.8), 900, 0.01), yt = y0 + sz + px * (TALL ? 1.15 : 1.08);
    // a deeper sky, and a light behind the name
    { const g = c.createLinearGradient(0, 0, 0, H * 0.72); g.addColorStop(0, 'rgba(16,84,170,0.78)'); g.addColorStop(0.55, 'rgba(26,110,196,0.5)'); g.addColorStop(1, 'rgba(40,130,210,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H * 0.72); }
    c.save(); c.globalCompositeOperation = 'screen'; const g = c.createRadialGradient(W / 2, y0 + sz * 0.75, 0, W / 2, y0 + sz * 0.75, Math.min(W, H) * 0.85); g.addColorStop(0, `rgba(255,236,190,${0.42 * Math.exp(-q * 0.9) + 0.14})`); g.addColorStop(1, 'rgba(255,236,190,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
    c.save(); c.translate(W / 2, yt - px * 0.35); c.scale(k, k); if (q < 0.45) c.translate((hash(b * 91) - 0.5) * 16 * U * (1 - q / 0.45), (hash(b * 57) - 0.5) * 16 * U * (1 - q / 0.45)); c.translate(-W / 2, -(yt - px * 0.35)); c.globalAlpha = clamp(q / 0.04);
    // the emblem as it is in the game: round corners, a white edge
    const ex = W / 2 - sz / 2, r = sz * 0.26; c.shadowColor = 'rgba(8,34,80,0.45)'; c.shadowBlur = 40 * U; c.shadowOffsetY = 12 * U; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(ex - 4 * U, y0 - 4 * U, sz + 8 * U, sz + 8 * U, r + 4 * U); c.fill(); c.shadowColor = 'transparent'; c.save(); c.beginPath(); c.roundRect(ex, y0, sz, sz, r); c.clip(); c.drawImage(emblem, ex, y0, sz, sz); 
    const sh = (q - 0.7) / 0.7; if (sh > 0 && sh < 1) { const X = ex + sz * (sh * 2.2 - 0.6), gg = c.createLinearGradient(X - sz * 0.25, 0, X + sz * 0.25, 0); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gg; c.fillRect(ex, y0, sz, sz); } c.restore();
    line(title, W / 2, yt, px, { align: 0.5, sp: 0.01, col: '#0e4b8c', deep: 0.06 });
    c.restore();
    const by = L.by, p2 = px * 0.235, yb = yt + px * 0.5; line(by, W / 2, yb, p2, { align: 0.5, w: 800, plain: true, sp: 0.05, a: out((q - 0.45) / 0.4) });
    // and the question
    const qb = T(b, 123.5), yq = TALL ? H * 0.475 : H * 0.655; if (qb > 0) line(L.end, W / 2, yq, fit(L.end, (TALL ? 82 : 76) * U, W * 0.84), { align: 0.5, w: 800, plain: true, a: 1, at: (i) => ({ a: out((qb - i * 0.03) / 0.4), y: 0.25 * (1 - out((qb - i * 0.03) / 0.6)) }) });
  }

  function words(b, s) {
    const wy = TALL ? H * 0.225 : H * 0.765;
    whisper(L.w1, b, 1.6, 7.4, (TALL ? 92 : 86) * U, TALL ? H * 0.24 : H * 0.3); whisper(L.w2, b, 8.25, 11.75, (TALL ? 82 : 78) * U, wy);
    if (b >= 16 && b < 29) L.build.forEach(([t, b0, b1]) => slam(t, b, b0, b1, (TALL ? 170 : 128) * U, W / 2, TALL ? H * 0.235 : H * 0.825, { col: '#e2621b' }));
    whisper(L.w3, b, 29.35, 31.9, (TALL ? 104 : 96) * U, TALL ? H * 0.235 : H * 0.77, 700);
    if (L.worlds[s.id]) { world(s, b, L.worlds[s.id]); }
    if (L.verbs[s.id]) verb(s, b, L.verbs[s.id], { jump: '#e2387f', swing: '#2f9a3f', zip: '#c03be0', fly: '#1f7fe0' }[s.id]);
    if (s.id.startsWith('h-')) hero(s, b, L.heroes[s.id.slice(2)], SHOTS.indexOf(s) - SHOTS.findIndex((x) => x.id === 'h-alex'));
    if (s.id === 'all') slam(L.all, b, 93, 96, (TALL ? 210 : 230) * U, W / 2, TALL ? H * 0.235 : H * 0.87, { col: '#e2387f' });
    if (b >= 96 && b < 103) { const px = (TALL ? 150 : 132) * U; if (TALL) { slam(L.together[0], b, 96, 103, px, W / 2, H * 0.70, { col: '#1f7fe0' }); slam(L.together[1], b, 97.5, 103, px, W / 2, H * 0.70 + px * 0.92, { col: '#1f7fe0' }); } else { font(132 * U); const gap = 34 * U, a = wide(L.together[0], 0), z = wide(L.together[1], 0), x0 = W / 2 - (a + gap + z) / 2; slam(L.together[0], b, 96, 103, px, x0, H * 0.87, { col: '#1f7fe0', align: 0, still: true }); slam(L.together[1], b, 97.5, 103, px, x0 + a + gap, H * 0.87, { col: '#1f7fe0', align: 0, still: true }); } }
    if (s.id === 'fall') { const q = T(b, 103), px = (TALL ? 190 : 200) * U, y = TALL ? H * 0.235 : H * 0.82; line(L.fall, W / 2, y, px, { align: 0.5, col: '#5b6b8c', at: (i) => { const u = q - 0.22 - i * 0.045; return { a: clamp(q / 0.08), y: u > 0 ? 5.5 * u * u : 0, r: u > 0 ? u * (i % 2 ? 1 : -1) * 0.9 : 0 }; } }); }
    for (const [t, b0, b1] of L.again) slam(t, b, b0, b1, (TALL ? 190 : 210) * U, W / 2, TALL ? H * 0.235 : H * 0.84, { col: '#e2621b' });
    if (b >= 120) name(b);
  }

  async function draw(f, img) {
    const b = f / FB, s = shotAt(f); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.shadowColor = 'transparent';
    c.filter = 'contrast(1.07) saturate(1.1)'; picture(img, f, s, b); c.filter = 'none'; light(b, s);
    if (TALL) { if (b >= 96 && b < 103) shade(H * 0.5, H, 0.5); else if (b >= 1.6 && b < 120 && s.id !== 'top' && !(s.id === 'leap')) shade(H * 0.42, 0, s.id === 'sea' || s.id === 'peak' || s.id === 'fly' ? 0.2 : 0.36); }
    else if (b >= 8 && b < 112 && s.id !== 'leap' && !s.id.startsWith('h-')) shade(H * 0.58, H, 0.5);
    flash(b);
    // a film's narrow picture, until the music opens it
    if (!TALL && b < 32.4) { const h = b < 29 ? H * 0.128 : b < 32 ? H * mix(0.128, 0.17, out((b - 29) / 2.6)) : H * 0.17 * (1 - out((b - 32) * FB / 9)); c.fillStyle = '#000'; c.fillRect(0, 0, W, h); c.fillRect(0, H - h, W, h); }
    words(b, s);
    const dark = Math.max(1 - clamp(f / 60) ** 1.4, clamp((f - 3565) / 34) ** 1.5); if (dark > 0.002) { c.fillStyle = `rgba(0,0,0,${dark})`; c.fillRect(0, 0, W, H); }
  }
  return { draw, shotAt, ready: async (src) => { emblem = await load(src); await Promise.all([300, 600, 700, 800, 900].map((w) => document.fonts.load(`${w} 40px Rubik`, 'Аб Ab'))); }, frame: async (f, src) => { await draw(f, await load(src)); return cv.toDataURL('image/jpeg', 0.96); } };
  async function load(src) { const r = await fetch(src); if (!r.ok) throw Error('no picture ' + src); return createImageBitmap(await r.blob()); }
})();
