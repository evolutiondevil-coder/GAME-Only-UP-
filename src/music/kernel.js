// The instruments of the soundtrack, worked out as short samples: strings and
// choirs, a felt piano, harp and guitar strings, mallets, flutes, basses and
// drums. No recordings: each is computed from how such a sound is made up.
//
// synthKernel is one closed function (it uses nothing from outside), so that
// it can run in a worker: the game never waits for it. A note of the music is
// then one sample and one envelope, which costs the audio thread far less than
// building the sound from oscillators and filters every time.
export function synthKernel() {
  const TAU = Math.PI * 2;
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const rng = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const bump = (f, c, w) => { const x = Math.log2(f / c) / w; return Math.exp(-x * x); };

  // ---- small tools ---------------------------------------------------------
  function ifft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const a = TAU / len, wr = Math.cos(a), wi = Math.sin(a), h = len >> 1;
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = i; k < i + h; k++) {
          const ur = re[k], ui = im[k], xr = re[k + h], xi = im[k + h];
          const vr = xr * cr - xi * ci, vi = xr * ci + xi * cr;
          re[k] = ur + vr; im[k] = ui + vi; re[k + h] = ur - vr; im[k + h] = ui - vi;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  }
  // a filter over a whole sample, in place (RBJ's formulas)
  function filt(x, sr, type, f, q) {
    const w = TAU * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -1 - c; b2 = b0; } else { b0 = al; b1 = 0; b2 = -al; }
    const a0 = 1 + al, a1 = -2 * c / a0, a2 = (1 - al) / a0; b0 /= a0; b1 /= a0; b2 /= a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
    return x;
  }
  const noise = (n, r) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = r() * 2 - 1; return o; };
  const add = (a, b, g) => { const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) a[i] += b[i] * g; return a; };
  // ringing modes: [frequency, level, seconds to fall by 60 dB]
  function modes(n, sr, list, r) {
    const o = new Float32Array(n);
    for (const [f, a, t60] of list) {
      if (f > sr * 0.44) continue;
      const w = TAU * f / sr, k = Math.pow(10, -3 / (t60 * sr)), c = 2 * k * Math.cos(w), d = k * k, ph = r ? r() * 0.6 : 0;
      let y1 = a * Math.sin(ph - w) / k, y2 = a * Math.sin(ph - 2 * w) / d;
      const end = Math.min(n, (t60 * 1.5 * sr) | 0);
      for (let i = 0; i < end; i++) { const y = c * y1 - d * y2; y2 = y1; y1 = y; o[i] += y; }
    }
    return o;
  }

  // ---- how the held sounds are made up: the level of a harmonic at f ---------
  const SPECTRA = {
    strings: (f, h) => Math.pow(h, -1.05) * Math.exp(-f / 5200) * (0.45 + 0.7 * bump(f, 480, 0.8) + 0.4 * bump(f, 1150, 0.5) + 0.5 * bump(f, 2900, 0.55)),
    warm: (f, h) => Math.pow(h, -1.55) * Math.exp(-f / 2600),
    saw: (f, h) => Math.pow(h, -1) / (1 + Math.pow(f / 2100, 3)),
    aah: (f, h) => Math.pow(h, -0.9) * (0.10 * Math.exp(-f / 900) + bump(f, 620, 0.42) + 0.55 * bump(f, 1080, 0.3) + 0.24 * bump(f, 2800, 0.3)),
    ooh: (f, h) => Math.pow(h, -1.1) * (0.35 * Math.exp(-f / 700) + bump(f, 360, 0.55) + 0.32 * bump(f, 780, 0.35) + 0.08 * bump(f, 2700, 0.3)),
    horn: (f, h) => Math.pow(h, -0.5) * Math.exp(-f / 620) * (0.6 + bump(f, 420, 0.8)),
    glass: (f, h) => ([0, 1, 0.42, 0.05, 0.2, 0, 0.05, 0, 0.05][h] || 0) * Math.exp(-f / 5000),
  };
  // Many players at once: every harmonic is smeared over a small band with
  // random phases and turned into sound with one transform (Paul Nasca's
  // PADsynth). The result has no seam however long it is held; left and right
  // are independent, which makes it wide.
  function pad(o, note, r) {
    const N = 65536, re = new Float64Array(N), im = new Float64Array(N), f0 = hz(note), bin = o.sr / N, sp = SPECTRA[o.sp];
    for (let h = 1; h < 60; h++) {
      const f = f0 * h;
      if (f > o.sr * 0.44) break;
      const a = sp(f, h);
      if (a < 1e-5) continue;
      const sg = Math.max(0.7, (Math.pow(2, o.bw / 1200) - 1) * f * Math.pow(h, -0.15) / bin / 2), c = f / bin, p = a / Math.sqrt(sg);
      for (let k = Math.max(1, Math.ceil(c - 3.4 * sg)), e = Math.min(N / 2 - 1, c + 3.4 * sg); k <= e; k++) {
        const x = (k - c) / sg, g = p * Math.exp(-0.5 * x * x), u = r() * TAU, v = r() * TAU;
        re[k] += g * Math.cos(u); im[k] += g * Math.sin(u);
        re[N - k] += g * Math.cos(v); im[N - k] += g * Math.sin(v);
      }
    }
    ifft(re, im);
    return { ch: [Float32Array.from(re), Float32Array.from(im)], loop: true };
  }

  // ---- strings that are plucked: a travelling wave that loses its edge -------
  function string(o, note, r) {
    const { sr } = o, f = hz(note), n = (o.len * sr) | 0, out = new Float32Array(n);
    const S = o.damp, per = sr / f - S, D = Math.floor(per - 0.2), fr = per - D, C = (1 - fr) / (1 + fr);
    const t60 = o.t60 * Math.pow(2, (60 - note) / 24), rho = Math.pow(10, -3 / (f * t60));
    // the finger: a soft burst, without the harmonics that have a knot where it plucks
    let e = noise(D + 1, r); const cut = Math.min(0.95, o.soft * Math.pow(f / 260, 0.35));
    for (let k = 0; k < 2; k++) { let y = e[D]; for (let i = 0; i <= D; i++) { y += (e[i] - y) * cut; e[i] = y; } }
    const pk = Math.max(1, Math.round(o.pick * D)), q = Float32Array.from(e);
    let mean = 0;
    for (let i = 0; i <= D; i++) { q[i] = e[i] - 0.9 * e[(i - pk + D + 1) % (D + 1)]; mean += q[i]; }
    mean /= D + 1;
    const line = new Float32Array(D); for (let i = 0; i < D; i++) line[i] = q[i] - mean;
    let p = 0, x1 = 0, v1 = 0, y1 = 0;
    for (let i = 0; i < n; i++) {
      const x = line[p], v = rho * ((1 - S) * x + S * x1); x1 = x;
      const y = C * v + v1 - C * y1; v1 = v; y1 = y;
      line[p] = y; if (++p === D) p = 0;
      out[i] = x;
    }
    if (o.body) { const b = Float32Array.from(out), c = Float32Array.from(out); filt(b, sr, 'bp', 210, 1.4); filt(c, sr, 'bp', 480, 1.6); add(out, b, o.body); add(out, c, o.body * 0.7); }
    if (o.lp) filt(out, sr, 'lp', o.lp, 0.6);
    return { ch: [out] };
  }

  // a piano with felt on its hammers: soft, dark, each partial with its own fall
  function felt(o, note, r) {
    const { sr } = o, f = hz(note), n = (o.len * sr) | 0, L = [], T = 7.5 * Math.pow(2, (48 - note) / 22), B = 0.00028 * Math.pow(2, (note - 60) / 14);
    for (let h = 1; h < 22; h++) {
      const fh = f * h * Math.sqrt(1 + B * h * h);
      if (fh > 6500) break;
      const a = Math.pow(h, -1.15) * Math.exp(-fh / o.cut) * (h % 7 === 0 ? 0.4 : 1), t = T / (1 + 0.3 * (h - 1));
      L.push([fh * 1.00025, a * 0.55, t], [fh * 0.99972, a * 0.45, t * 0.7], [fh, a * 0.5, t * 0.16]);
    }
    const out = modes(n, sr, L, r);
    // the hammer and the key: a dull knock
    const k = filt(noise((0.09 * sr) | 0, r), sr, 'lp', 420, 0.8);
    for (let i = 0; i < k.length; i++) out[i] += k[i] * 0.5 * Math.exp(-i / sr * 60);
    for (let i = 0, a = (0.005 * sr) | 0; i < a; i++) out[i] *= i / a;
    return { ch: [out] };
  }

  // bars, tines and bells: a few modes and the touch of the mallet
  function bars(o, note, r) {
    const { sr } = o, f = hz(note), n = (o.len * sr) | 0, sc = Math.pow(2, (72 - note) / (o.fall || 30));
    const out = modes(n, sr, o.m.map(([q, a, t]) => [f * q, a, t * sc]), r);
    if (o.trem) for (let i = 0; i < n; i++) out[i] *= 1 - o.trem * (0.5 - 0.5 * Math.cos(TAU * 4.6 * i / sr));
    if (o.click) { const k = filt(noise((0.03 * sr) | 0, r), sr, 'bp', o.cf || 1400, 0.9); for (let i = 0; i < k.length; i++) out[i] += k[i] * o.click * Math.exp(-i / sr * 160); }
    for (let i = 0, a = ((o.a || 0.0015) * sr) | 0; i < a; i++) out[i] *= i / a;
    return { ch: [out] };
  }
  // an electric piano: a tine that rings into a round tone
  function ep(o, note) {
    const { sr } = o, f = hz(note), n = (o.len * sr) | 0, out = new Float32Array(n), T = 3.4 * Math.pow(2, (60 - note) / 30), w = TAU * f / sr;
    let p = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, env = Math.exp(-t * 6.9 / T) * Math.min(1, t / 0.004);
      p += w;
      out[i] = env * (Math.sin(p + (0.75 * Math.exp(-t * 4) + 0.10) * Math.sin(p)) + 0.07 * Math.exp(-t * 32) * Math.sin(p * 14)) * (1 - 0.10 * (0.5 - 0.5 * Math.cos(TAU * 4.2 * t)));
    }
    return { ch: [out] };
  }

  // sounds with one player's breath or bow: harmonics on one phase, with a
  // vibrato that comes in after a moment, a soft start and some air
  function breath(o, note, r) {
    const { sr } = o, f = hz(note), n = (o.len * sr) | 0, out = new Float32Array(n), H = [];
    for (let h = 1; h <= o.h.length && f * h < sr * 0.44; h++) H.push(o.h[h - 1] * Math.exp(-Math.max(0, f * h - 700) / o.cut));
    const air = filt(filt(noise(n, r), sr, 'bp', Math.min(f * 2, 3200), 0.8), sr, 'lp', 5200, 0.7);
    const voices = o.two ? [-o.two, o.two] : [0];
    for (const cents of voices) {
      let p = r();
      const w = f / sr * Math.pow(2, cents / 1200), g = 1 / voices.length;
      for (let i = 0; i < n; i++) {
        const t = i / sr, on = Math.min(1, Math.max(0, (t - 0.28) / 0.6)), vib = Math.sin(TAU * o.rate * t + cents) * on;
        p += w * (1 + 0.000578 * (o.vib * vib - o.scoop * Math.exp(-t * 26)));
        if (p > 1) p -= 1;
        const x = p * TAU, s1 = Math.sin(x), c2 = 2 * Math.cos(x);
        let a = 0, b = s1, y = H[0] * s1;
        const br = 1 + 0.10 * vib;                 // (louder is brighter)
        for (let h = 1; h < H.length; h++) { const c = c2 * b - a; a = b; b = c; y += H[h] * c * br; }
        out[i] += y * g * (1 + o.trem * vib);
      }
    }
    for (let i = 0; i < n; i++) {
      const t = i / sr, up = t < o.a ? 0.5 - 0.5 * Math.cos(Math.PI * t / o.a) : 1;
      out[i] = out[i] * up + air[i] * o.air * (Math.min(1, t / 0.012) * (1 + 2.2 * Math.exp(-t * 28)));
    }
    return { ch: [out] };
  }

  // a synthesiser string whose filter closes: harmonics that fall the faster the higher
  function closing(o, note, r) {
    const { sr } = o, f = hz(note), n = (o.len * sr) | 0, L = [];
    for (let h = 1; h < 26; h++) {
      const fh = f * h; if (fh > o.cut * 3.2) break;
      const a = Math.pow(h, -o.slope) / (1 + Math.pow(fh / o.cut, 2)), t = o.t60 / (1 + o.close * (h - 1));
      L.push([fh * 1.0012, a * 0.5, t], [fh * 0.9988, a * 0.5, t]);
    }
    const out = modes(n, sr, L, r);
    for (let i = 0, a = ((o.a || 0.004) * sr) | 0; i < a; i++) out[i] *= i / a;
    return { ch: [out] };
  }

  // ---- drums -----------------------------------------------------------------
  const hit = (n, sr, r, type, f, q, up, fall) => { const x = filt(noise(n, r), sr, type, f, q); for (let i = 0; i < n; i++) { const t = i / sr; x[i] *= Math.min(1, t / up) * Math.exp(-t * fall); } return x; };
  const sweep = (n, sr, f0, f1, tau, fall) => { const o = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / sr; p += (f1 + (f0 - f1) * Math.exp(-t / tau)) / sr; o[i] = Math.sin(TAU * p) * Math.exp(-t * fall) * Math.min(1, t / 0.002); } return o; };
  const DRUMS = {
    kick: (sr, r) => add(add(sweep(sr * 0.42 | 0, sr, 135, 50, 0.028, 11), sweep(sr * 0.1 | 0, sr, 330, 110, 0.012, 42), 0.35), hit(sr * 0.03 | 0, sr, r, 'lp', 900, 0.7, 0.001, 190), 0.5),
    thump: (sr, r) => add(add(sweep(sr * 0.5 | 0, sr, 150, 46, 0.036, 9.5), sweep(sr * 0.14 | 0, sr, 420, 95, 0.016, 32), 0.5), hit(sr * 0.02 | 0, sr, r, 'lp', 2200, 0.7, 0.001, 260), 0.45),
    snare: (sr, r) => add(hit(sr * 0.3 | 0, sr, r, 'bp', 1900, 0.55, 0.001, 23), sweep(sr * 0.2 | 0, sr, 250, 185, 0.02, 30), 0.28),
    brush: (sr, r) => add(hit(sr * 0.3 | 0, sr, r, 'bp', 3000, 0.6, 0.012, 19), hit(sr * 0.05 | 0, sr, r, 'bp', 900, 0.8, 0.001, 70), 0.6),
    clap: (sr, r) => { const n = sr * 0.35 | 0, o = new Float32Array(n), b = hit(n, sr, r, 'bp', 1500, 0.8, 0.001, 22), s = hit(sr * 0.02 | 0, sr, r, 'bp', 1500, 0.8, 0.001, 170); for (const d of [0, 0.011, 0.021]) for (let i = 0, k = d * sr | 0; i < s.length; i++) o[i + k] += s[i] * 0.8; for (let i = 0, k = 0.03 * sr | 0; i + k < n; i++) o[i + k] += b[i]; return o; },
    snap: (sr, r) => { const n = sr * 0.25 | 0; return add(add(hit(n, sr, r, 'bp', 2300, 2.4, 0.001, 38), hit(n, sr, r, 'bp', 1250, 3, 0.001, 55), 0.7), hit(n, sr, r, 'bp', 3100, 1, 0.004, 26), 0.12); },
    hat: (sr, r) => hit(sr * 0.09 | 0, sr, r, 'hp', 7600, 0.7, 0.001, 75),
    open: (sr, r) => hit(sr * 0.4 | 0, sr, r, 'hp', 7000, 0.7, 0.002, 15),
    shaker: (sr, r) => hit(sr * 0.16 | 0, sr, r, 'bp', 6200, 0.9, 0.022, 34),
    tamb: (sr, r) => add(hit(sr * 0.25 | 0, sr, r, 'hp', 6500, 0.8, 0.002, 26), modes(sr * 0.25 | 0, sr, [[6120, 0.05, 0.2], [7340, 0.05, 0.18], [8790, 0.04, 0.15]], r), 1),
    rim: (sr, r) => add(modes(sr * 0.12 | 0, sr, [[820, 1, 0.05], [1730, 0.6, 0.04], [2640, 0.2, 0.03]], r), hit(sr * 0.02 | 0, sr, r, 'bp', 2500, 1, 0.001, 300), 0.5),
    tom: (sr, r) => add(add(sweep(sr * 0.75 | 0, sr, 128, 92, 0.05, 6.8), modes(sr * 0.4 | 0, sr, [[147, 0.32, 0.35], [203, 0.2, 0.25], [262, 0.12, 0.2]], r), 1), hit(sr * 0.06 | 0, sr, r, 'lp', 700, 0.7, 0.001, 60), 0.9),
    conga: (sr, r) => add(modes(sr * 0.4 | 0, sr, [[232, 1, 0.32], [368, 0.35, 0.16], [521, 0.2, 0.1]], r), hit(sr * 0.03 | 0, sr, r, 'bp', 1300, 0.8, 0.001, 160), 0.9),
    block: (sr, r) => add(modes(sr * 0.2 | 0, sr, [[610, 1, 0.10], [1490, 0.35, 0.05]], r), hit(sr * 0.01 | 0, sr, r, 'bp', 1900, 1, 0.001, 420), 0.5),
    crash: (sr, r) => { const n = sr * 2.4 | 0, o = hit(n, sr, r, 'hp', 3600, 0.6, 0.004, 2.6); return add(o, hit(n, sr, r, 'bp', 6200, 0.8, 0.02, 1.7), 0.5); },
    // a cymbal struck softly again and again, swelling
    swell: (sr, r) => { const n = sr * 3.4 | 0, o = add(filt(noise(n, r), sr, 'hp', 3000, 0.6), filt(noise(n, r), sr, 'bp', 5600, 0.7), 0.8), up = 2.2; for (let i = 0; i < n; i++) { const t = i / sr; o[i] *= t < up ? Math.pow(t / up, 3.2) : Math.exp(-(t - up) * 4.4); } return o; },
  };
  const drum = (o, note, r) => ({ ch: [DRUMS[o.d](o.sr, r)] });

  const MAKE = { pad, string, felt, bars, ep, breath, closing, drum };
  // one sample of an instrument, brought to an even loudness
  return function render(o, note) {
    const r = rng(((note + 1) * 7919) ^ (o.seed || 1) * 104729), s = MAKE[o.g](o, note, r);
    let peak = 1e-9, sum = 0;
    const n = s.ch[0].length, w = s.loop ? n : Math.min(n, o.g === 'drum' ? n : o.sr * 0.45 | 0);
    for (const c of s.ch) { for (let i = 0; i < n; i++) { const a = Math.abs(c[i]); if (a > peak) peak = a; } 
      // (as the ear weighs it: less of the lowest, more of the high middle)
      const lo = Math.exp(-TAU * 60 / o.sr), hi = 1 - Math.exp(-TAU * 1700 / o.sr);
      for (let i = 0, h = 0, px = 0, y = 0; i < w; i++) { h = lo * (h + c[i] - px); px = c[i]; y += (h - y) * hi; const v = y + (h - y) * 1.58; sum += v * v; } }
    const rms = Math.sqrt(sum / w / s.ch.length) + 1e-9, g = o.g === 'drum' ? 0.9 / peak : Math.min(0.2 / rms, 2 / peak);
    for (const c of s.ch) {
      for (let i = 0; i < n; i++) c[i] *= g;
      if (!s.loop) for (let i = 0, e = Math.min(n, 0.04 * o.sr | 0); i < e; i++) c[n - 1 - i] *= i / e;
    }
    return { ch: s.ch, sr: o.sr, loop: !!s.loop };
  };
}

// ---- the instruments ---------------------------------------------------------
// g: how it is made; lo..hi in steps of st semitones: the notes sampled (those
// between are the nearest one played faster or slower)
const P = (sp, bw, lo, hi, st = 7) => ({ g: 'pad', sp, bw, lo, hi, st, sr: 24000 });
const D = (d, sr = 32000) => ({ g: 'drum', d, lo: 60, hi: 60, st: 1, sr });
export const INST = {
  strings: P('strings', 40, 40, 89),
  warm: P('warm', 26, 40, 82),
  saws: P('saw', 42, 40, 82),
  choir: P('aah', 30, 47, 82),
  oohs: P('ooh', 26, 47, 82),
  horns: P('horn', 9, 41, 83, 6),
  glass: P('glass', 12, 52, 87),
  felt: { g: 'felt', lo: 36, hi: 91, st: 5, sr: 24000, len: 3.6, cut: 2700 },
  ep: { g: 'ep', lo: 43, hi: 91, st: 6, sr: 32000, len: 2.8 },
  harp: { g: 'string', lo: 43, hi: 95, st: 5, sr: 32000, len: 2.6, damp: 0.28, t60: 4.6, soft: 0.62, pick: 0.42, lp: 8000 },
  nylon: { g: 'string', lo: 40, hi: 88, st: 5, sr: 32000, len: 2.2, damp: 0.4, t60: 3.0, soft: 0.58, pick: 0.2, body: 0.5, lp: 7500 },
  pizz: { g: 'string', lo: 43, hi: 88, st: 5, sr: 24000, len: 0.7, damp: 0.5, t60: 0.6, soft: 0.42, pick: 0.3, body: 0.8, lp: 3600 },
  mute: { g: 'string', lo: 43, hi: 84, st: 5, sr: 24000, len: 0.5, damp: 0.5, t60: 0.34, soft: 0.5, pick: 0.14, body: 0.4, lp: 4200 },
  marimba: { g: 'bars', lo: 45, hi: 93, st: 6, sr: 32000, len: 1.3, m: [[1, 1, 0.9], [3.98, 0.2, 0.2], [9.7, 0.05, 0.06]], click: 0.35, cf: 900 },
  vibes: { g: 'bars', lo: 53, hi: 93, st: 6, sr: 32000, len: 2.8, m: [[1, 1, 3.2], [4, 0.11, 1.0], [10, 0.02, 0.2]], trem: 0.22, click: 0.12, a: 0.003 },
  kalimba: { g: 'bars', lo: 53, hi: 93, st: 6, sr: 32000, len: 1.6, m: [[1, 1, 1.3], [1.004, 0.3, 0.9], [2.01, 0.10, 0.5], [5.95, 0.08, 0.10]], click: 0.45, cf: 700 },
  mbox: { g: 'bars', lo: 65, hi: 100, st: 6, sr: 32000, len: 2.2, m: [[1, 1, 2.0], [2.002, 0.2, 1.1], [3.01, 0.05, 0.6], [6.27, 0.07, 0.22]], click: 0.08, cf: 3000, a: 0.002 },
  celesta: { g: 'bars', lo: 60, hi: 100, st: 6, sr: 32000, len: 2.6, m: [[1, 1, 2.6], [2, 0.14, 1.6], [4.02, 0.06, 0.7]], click: 0.05, a: 0.004 },
  synpl: { g: 'closing', lo: 48, hi: 90, st: 6, sr: 32000, len: 0.9, t60: 1.1, close: 0.36, cut: 2900, slope: 1.05 },
  flute: { g: 'breath', lo: 60, hi: 92, st: 6, sr: 24000, len: 3.6, h: [1, 0.42, 0.2, 0.08, 0.04], cut: 3400, vib: 11, rate: 5.1, trem: 0.10, scoop: 20, a: 0.07, air: 0.05 },
  pan: { g: 'breath', lo: 57, hi: 89, st: 6, sr: 24000, len: 3.2, h: [1, 0.10, 0.16, 0.03, 0.04], cut: 2400, vib: 9, rate: 4.7, trem: 0.12, scoop: 34, a: 0.05, air: 0.16 },
  clar: { g: 'breath', lo: 52, hi: 88, st: 6, sr: 24000, len: 3.4, h: [1, 0.05, 0.42, 0.05, 0.2, 0.05, 0.09], cut: 2100, vib: 5, rate: 4.8, trem: 0.05, scoop: 10, a: 0.05, air: 0.02 },
  duduk: { g: 'breath', lo: 50, hi: 86, st: 6, sr: 24000, len: 3.8, h: [1, 0.75, 0.42, 0.28, 0.14, 0.09, 0.05], cut: 1900, vib: 15, rate: 4.9, trem: 0.12, scoop: 40, a: 0.09, air: 0.035 },
  lead: { g: 'breath', lo: 54, hi: 90, st: 6, sr: 24000, len: 3.6, h: [1, 0.55, 0.36, 0.26, 0.2, 0.15, 0.11, 0.08, 0.06, 0.05], cut: 2100, vib: 9, rate: 5.2, trem: 0.03, scoop: 0, a: 0.035, air: 0, two: 6 },
  upright: { g: 'closing', lo: 28, hi: 55, st: 5, sr: 16000, len: 1.7, t60: 2.4, close: 0.3, cut: 620, slope: 0.75, a: 0.009 },
  roundb: { g: 'closing', lo: 28, hi: 55, st: 5, sr: 16000, len: 2.8, t60: 5.5, close: 0.12, cut: 330, slope: 0.95, a: 0.014 },
  synb: { g: 'closing', lo: 28, hi: 60, st: 5, sr: 16000, len: 0.9, t60: 1.7, close: 0.22, cut: 820, slope: 0.9, a: 0.005 },
  kick: D('kick'), thump: D('thump'), snare: D('snare'), brush: D('brush'), clap: D('clap'), snap: D('snap'), hat: D('hat', 44100), open: D('open', 44100),
  shaker: D('shaker', 44100), tamb: D('tamb', 44100), rim: D('rim'), tom: D('tom'), conga: D('conga'), block: D('block'), crash: D('crash', 44100), swell: D('swell', 44100),
};
let seed = 1;
for (const k of Object.keys(INST)) INST[k].seed = seed++;
/** the notes an instrument is sampled at */
export const notesOf = (o) => { const a = []; for (let n = o.lo; n <= o.hi; n += o.st) a.push(n); return a; };
