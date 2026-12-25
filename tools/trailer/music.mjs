// The trailer's music and sounds, worked out here from nothing (no recordings): the game's
// own theme (src/music/pieces.js) played as an anthem. 60 seconds, 128 beats a minute.
//   node tools/trailer/music.mjs [out.wav]
import { writeFileSync } from 'node:fs';
import { synthKernel, INST, notesOf } from '../../src/music/kernel.js';
import { PIECES } from '../../src/music/pieces.js';
import { SHOTS } from './shots.mjs';
const SR = 48000, BEAT = 60 / 128, N = 60 * SR, TAU = Math.PI * 2, T = (b) => b * BEAT;
const hz = (n) => 440 * 2 ** ((n - 69) / 12), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, noise = () => rnd() * 2 - 1;
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const nn = (s) => { const m = /^([A-G])(#|b)?(-?\d)$/.exec(s); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };

// ---- the desk: buses in stereo, each with how much it goes to the hall
const bus = () => [new Float32Array(N + SR), new Float32Array(N + SR)];
const B = { drums: bus(), bass: bus(), synth: bus(), orch: bus(), lead: bus(), fx: bus(), hall: bus() };
const put = (b, i, l, r, send = 0) => { if (i < 0 || i >= N) return; B[b][0][i] += l; B[b][1][i] += r; if (send) { B.hall[0][i] += l * send; B.hall[1][i] += r * send; } };
class LP { constructor() { this.a = 0; this.b = 0; } run(x, f, q = 0.7) { const g = Math.tan(Math.PI * Math.min(f, SR * 0.45) / SR), k = 1 / q, a1 = 1 / (1 + g * (g + k)), v3 = x - this.b, v1 = a1 * this.a + g * a1 * v3, v2 = this.b + g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.band = v1; this.high = x - k * v1 - v2; return v2; } }
const env = (t, d, a, r) => (t < a ? t / a : t < d ? 1 : Math.max(0, 1 - (t - d) / r));

// ---- the game's own instruments
const make = synthKernel(), bank = {};
const sample = (inst, note) => { const o = INST[inst], all = notesOf(o), n = all.reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a)); const k = inst + n; return [bank[k] || (bank[k] = make(o, n)), n]; };
function play(inst, note, at, dur, v = 1, o = {}) {
  const drum = INST[inst].g === 'drum', [s, base] = sample(inst, drum ? 60 : note), rate = (s.sr / SR) * (drum ? (o.rate || 1) : 2 ** ((note - base) / 12));
  const L = s.ch[0], R = s.ch[1] || s.ch[0], len = L.length, a = o.a ?? 0.004, r = o.r ?? 0.25, pan = o.pan || 0, gl = Math.cos((pan + 1) * Math.PI / 4) * v * 1.25, gr = Math.sin((pan + 1) * Math.PI / 4) * v * 1.25;
  const i0 = Math.round(at * SR), n = Math.min(Math.round((drum ? len / rate / SR : dur + r) * SR), N - i0);
  for (let i = 0; i < n; i++) {
    let p = i * rate; if (s.loop) p %= len; else if (p >= len - 1) break;
    const j = p | 0, k = p - j, j2 = j + 1 < len ? j + 1 : 0, t = i / SR, e = drum ? 1 : env(t, dur, a, r), sw = o.swell ? Math.min(1, t / dur) ** 1.5 * o.swell + (1 - o.swell) : 1;
    put(o.bus || (drum ? 'drums' : 'orch'), i0 + i, (L[j] + (L[j2] - L[j]) * k) * e * gl * sw, (R[j] + (R[j2] - R[j]) * k) * e * gr * sw, o.send ?? 0.25);
  }
}
// ---- synthesisers of our own
const saw = (p, d) => { let v = 2 * p - 1; if (p < d) { const t = p / d; v -= t + t - t * t - 1; } else if (p > 1 - d) { const t = (p - 1) / d; v -= t * t + t + t + 1; } return v; };
function supersaw(note, at, dur, v, o = {}) {
  const n = o.voices || 7, det = o.det ?? 0.16, P = Array.from({ length: n }, () => rnd()), F = P.map((_, i) => hz(note + ((i / (n - 1)) * 2 - 1) * det) / SR), pan = P.map((_, i) => ((i % 2 ? 1 : -1) * (i / (n - 1))) * 0.9), fl = new LP(), fr = new LP();
  const i0 = Math.round(at * SR), r = o.r ?? 0.12, len = Math.round((dur + r) * SR), a = o.a ?? 0.004;
  for (let i = 0; i < len; i++) {
    const t = i / SR; let l = 0, rr = 0;
    for (let k = 0; k < n; k++) { P[k] += F[k]; if (P[k] >= 1) P[k] -= 1; const s = saw(P[k], F[k]); l += s * (1 - Math.max(0, pan[k])); rr += s * (1 + Math.min(0, pan[k])); }
    const c = (o.c0 ?? 900) * 1.4 + (o.c1 ?? 5200) * 1.5 * (o.open ? o.open(t / dur) : Math.exp(-t * (o.cd ?? 5))), e = env(t, dur, a, r) * v / n;
    put(o.bus || 'synth', i0 + i, fl.run(l, c, 0.8) * e, fr.run(rr, c, 0.8) * e, o.send ?? 0.22);
  }
}
function lead(notes, v, o = {}) {   // [[at, dur, note]]: one voice, sliding a little from note to note
  const f1 = new LP(), f2 = new LP(); let p1 = 0, p2 = 0.3, p3 = 0.6, cur = null;
  for (let q = 0; q < notes.length; q++) {
    const [at, dur, note] = notes[q], i0 = Math.round(at * SR), len = Math.round((dur + 0.09) * SR), next = notes[q + 1] && Math.abs(notes[q + 1][0] - at - dur) < 0.02;
    if (cur === null) cur = note;
    for (let i = 0; i < (next ? Math.round(dur * SR) : len); i++) {
      const t = i / SR; cur += (note - cur) * 0.0011; const vib = Math.min(1, Math.max(0, t - 0.18) * 4) * 0.16 * Math.sin(t * TAU * 5.6), f = hz(cur + vib) / SR;
      p1 = (p1 + f) % 1; p2 = (p2 + f * 1.006) % 1; p3 = (p3 + f * 0.5) % 1;
      const x = saw(p1, f) * 0.5 + saw(p2, f) * 0.5 + (p3 < 0.5 ? 0.22 : -0.22), e = env(t, dur, 0.008, 0.09) * v * (0.85 + 0.15 * Math.exp(-t * 9)), c = 3800 + 5200 * Math.exp(-t * 6);
      const y = f1.run(x, c, 0.9) * e, z = f2.run(x, c * 0.86, 0.9) * e;
      put('lead', i0 + i, y, z, 0.3);
      const d = Math.round(BEAT * 0.75 * SR); put('lead', i0 + i + d, z * 0.24, y * 0.12, 0.3); put('lead', i0 + i + d * 2, y * 0.06, z * 0.13, 0.3);
    }
  }
}
function bass(note, at, dur, v, bright = 1) {
  const i0 = Math.round(at * SR), len = Math.round((dur + 0.03) * SR), f = hz(note) / SR, F = new LP(); let p = 0, q = 0.4, s = 0;
  for (let i = 0; i < len; i++) { const t = i / SR; p = (p + f) % 1; q = (q + f * 1.008) % 1; s = (s + f * (note > 38 ? 0.5 : 1)) % 1; const c = 180 + 1500 * bright * Math.exp(-t * 9); const x = F.run(saw(p, f) * 0.5 + saw(q, f) * 0.5, c, 1.1) * 0.75 + Math.sin(s * TAU) * 0.6, e = env(t, dur, 0.004, 0.03) * v, y = Math.tanh(x * 1.5) * e; put('bass', i0 + i, y, y, 0); }
}
const kicks = [];
function kick(at, v = 1, deep = false) {
  const i0 = Math.round(at * SR), D = deep ? 0.75 : 0.34; if (!deep) kicks.push(at); let p = 0;
  for (let i = 0; i < D * SR; i++) { const t = i / SR, f = (deep ? 38 : 47) + (deep ? 70 : 150) * Math.exp(-t * (deep ? 16 : 34)); p += f / SR; const e = Math.exp(-t * (deep ? 5 : 8.5)) * Math.min(1, (D - t) * 40), c = t < 0.006 ? noise() * (1 - t / 0.006) * 0.5 : 0, y = (Math.tanh(Math.sin(p * TAU) * 1.7) * e * (deep ? 0.75 : 0.9) + c * 1.8) * v; put('drums', i0 + i, y, y, deep ? 0.25 : 0.02); }
}
function clap(at, v = 1) { const F = new LP(), G = new LP(), i0 = Math.round(at * SR); for (let i = 0; i < 0.3 * SR; i++) { const t = i / SR; let e = 0; for (const d of [0, 0.011, 0.023]) if (t >= d) e = Math.max(e, Math.exp(-(t - d) * (d === 0.023 ? 17 : 120))); F.run(noise(), 1500, 0.9); G.run(noise(), 1700, 0.9); put('drums', i0 + i, F.band * e * v * 1.3, G.band * e * v * 1.3, 0.35); } }
function snare(at, v = 1) { const F = new LP(), i0 = Math.round(at * SR); let p = 0; for (let i = 0; i < 0.26 * SR; i++) { const t = i / SR; p += (185 + 120 * Math.exp(-t * 60)) / SR; F.run(noise(), 2600, 0.6); const y = (Math.sin(p * TAU) * Math.exp(-t * 26) * 0.7 + (F.high * 0.5 + F.band * 0.7) * Math.exp(-t * 17)) * v; put('drums', i0 + i, y, y * 0.96, 0.3); } }
function hat(at, v = 1, open = false, pan = 0.2) { const F = new LP(), i0 = Math.round(at * SR), D = open ? 0.22 : 0.05; for (let i = 0; i < D * SR; i++) { const t = i / SR; F.run(noise(), 8200, 0.8); const y = F.high * Math.exp(-t * (open ? 14 : 75)) * v * 0.9; put('drums', i0 + i, y * (1 - pan), y * (1 + pan), 0.06); } }
function taiko(at, v = 1, note = 0) { const i0 = Math.round(at * SR), F = new LP(); let p = 0; for (let i = 0; i < 1.1 * SR; i++) { const t = i / SR, f = 2 ** (note / 12) * (58 + 60 * Math.exp(-t * 26)); p += f / SR; const y = (Math.sin(p * TAU) * Math.exp(-t * 5.2) + F.run(noise(), 900, 0.7) * Math.exp(-t * 34) * 1.4) * v; put('drums', i0 + i, y * (1 - note * 0.02), y * (1 + note * 0.02), 0.5); } }
// ---- things that rush, fall and break
function sweep(at, dur, f0, f1, v, o = {}) { const L = new LP(), R = new LP(), i0 = Math.round(at * SR), n = Math.round(dur * SR); for (let i = 0; i < n; i++) { const u = i / n, f = f0 * (f1 / f0) ** (o.curve ? u ** o.curve : u), e = (o.shape === 'up' ? u ** 2.2 * Math.min(1, (1 - u) * 60) : o.shape === 'down' ? (1 - u) ** 1.8 * Math.min(1, u * 80) : Math.sin(Math.PI * u) ** 2) * v, pan = (o.pan0 || 0) + ((o.pan1 || 0) - (o.pan0 || 0)) * u; L.run(noise(), f, o.q || 1.4); R.run(noise(), f, o.q || 1.4); put('fx', i0 + i, L.band * e * (1 - pan), R.band * e * (1 + pan), o.send ?? 0.3); } }
const whoosh = (b, v = 0.5, d = 0.42, dir = 1) => sweep(T(b) - d * 0.62, d, 380, 3200, v, { pan0: -0.7 * dir, pan1: 0.7 * dir });
function riser(at, dur, v) { sweep(at, dur, 260, 7200, v, { shape: 'up', q: 1.1 }); const i0 = Math.round(at * SR), n = Math.round(dur * SR), F = new LP(); let p = 0, q = 0.5; for (let i = 0; i < n; i++) { const u = i / n, f = hz(50 + 24 * u ** 1.6) / SR; p = (p + f) % 1; q = (q + f * 1.011) % 1; const y = F.run(saw(p, f) + saw(q, f), 500 + 5200 * u * u, 1) * v * 0.22 * u ** 1.6; put('fx', i0 + i, y, y, 0.4); } }
function impact(at, v = 1, big = true) { const i0 = Math.round(at * SR), F = new LP(), G = new LP(); let p = 0; for (let i = 0; i < 2.6 * SR; i++) { const t = i / SR; p += (34 + 70 * Math.exp(-t * 8)) / SR; const y = Math.tanh(Math.sin(p * TAU) * 1.6) * Math.exp(-t * (big ? 2.5 : 4.5)) * 0.8; const c = 5200 * Math.exp(-t * 5) + 160; put('fx', i0 + i, (y + F.run(noise(), c, 0.7) * Math.exp(-t * 3.4) * 0.9) * v, (y + G.run(noise(), c, 0.7) * Math.exp(-t * 3.4) * 0.9) * v, 0.4); } }
function crash(at, v = 1, rev = 0) { const [s] = sample('crash', 60), L = s.ch[0], R = s.ch[1] || L, n = rev ? Math.round(rev * SR) : Math.round(L.length * SR / s.sr), i0 = Math.round((rev ? at - rev : at) * SR); for (let i = 0; i < n; i++) { const j = Math.min(L.length - 1, ((rev ? n - 1 - i : i) * s.sr / SR) | 0), e = rev ? (i / n) ** 1.6 : 1; put('fx', i0 + i, L[j] * v * e, R[j] * v * e * 0.95, 0.25); } }
function blip(at, note, v) { const i0 = Math.round(at * SR); let p = 0; for (let i = 0; i < 0.4 * SR; i++) { const t = i / SR; p += hz(note) / SR; const y = (Math.sin(p * TAU) + 0.35 * Math.sin(p * TAU * 2.01)) * Math.exp(-t * 13) * v; put('fx', i0 + i, y, y, 0.5); } }
function boing(at, v) { const i0 = Math.round(at * SR); let p = 0; for (let i = 0; i < 0.34 * SR; i++) { const t = i / SR; p += (170 + 620 * (t / 0.34) ** 0.7 + 26 * Math.sin(t * 90)) / SR; const y = Math.sin(p * TAU) * Math.exp(-t * 6) * Math.min(1, t * 120) * v; put('fx', i0 + i, y, y, 0.35); } }
function boom(at, v, pan = 0) { const i0 = Math.round(at * SR), F = new LP(); let p = 0; for (let i = 0; i < 1.5 * SR; i++) { const t = i / SR; p += (44 + 50 * Math.exp(-t * 14)) / SR; const cr = t > 0.09 && rnd() < 0.005 * Math.exp(-t * 2.2) * 1.6 ? noise() * 2.2 : 0, y = (Math.sin(p * TAU) * Math.exp(-t * 7) + F.run(noise(), 1500 * Math.exp(-t * 6) + 120, 0.7) * Math.exp(-t * 6) * 1.6 + cr * Math.exp(-t * 1.4)) * v; put('fx', i0 + i, y * (1 - pan), y * (1 + pan), 0.6); } }

// ================================================================ the piece
const chord = (...n) => n.map(nn), CH = {
  D: chord('D3', 'A3', 'D4', 'F#4', 'A4'), Dadd9: chord('D3', 'A3', 'E4', 'F#4', 'A4'), AC: chord('C#3', 'A3', 'C#4', 'E4', 'A4'), Bm: chord('B2', 'F#3', 'B3', 'D4', 'F#4'), Fsm: chord('F#3', 'C#4', 'F#4', 'A4'), G: chord('G2', 'D3', 'B3', 'D4', 'G4'),
  G9: chord('G2', 'D3', 'A3', 'B3', 'F#4'), DF: chord('F#2', 'D3', 'A3', 'D4', 'F#4'), Em: chord('E3', 'B3', 'E4', 'G4'), A: chord('A2', 'E3', 'A3', 'C#4', 'E4'), As: chord('A2', 'E3', 'A3', 'D4', 'E4'),
};
const ROOT = { D: 38, Dadd9: 38, AC: 37, Bm: 35, Fsm: 42, G: 43, G9: 43, DF: 42, Em: 40, A: 45, As: 45 };
const melody = (mel, b0, unit, up = 0) => { const out = []; let b = b0; for (const bar of mel.split('|')) for (const w of bar.trim().split(/\s+/)) { const [n, l] = w.split(':'); if (n !== '-') out.push([T(b), T(+l * unit) * 0.98, nn(n) + up]); b += +l * unit; } return out; };
const TH = PIECES.menu, bars = (p, a, z) => p.mel.split('|').slice(a, z).join('|');

// ---- 0-16: alone, at the foot of it
sweep(0, T(9), 300, 500, 0.09, { q: 0.5, send: 0.1 }); sweep(T(0.5), T(3.4), 240, 900, 0.10, { q: 0.6 }); sweep(T(4), T(4), 260, 800, 0.10, { q: 0.6 });   // (the sea)
for (const [at, d, n] of melody(bars(TH.A, 0, 2), 0, 0.5)) play('felt', n, at, d + 0.8, 1.05, { send: 0.55, r: 0.9 });
for (const [b, n] of [[0, 'D3'], [0, 'A3'], [4, 'F#3'], [8, 'C#3'], [8, 'A3'], [12, 'E3']]) play('felt', nn(n), T(b), 2.2, 0.7, { send: 0.5, r: 1 });
for (const n of [38, 50, 57]) play('strings', Math.max(40, n), T(0), T(8), 0.34, { a: 2.2, r: 1.2, swell: 0.7, send: 0.5 });
for (const n of CH.Dadd9) play('warm', n, T(2), T(6), 0.16, { a: 1.6, r: 1, send: 0.5 });
for (const n of CH.AC) play('strings', n + 12 > 89 ? n : n, T(8), T(8), 0.2, { a: 0.9, r: 0.6, swell: 0.6, send: 0.5 });
for (const n of [nn('E4'), nn('A4'), nn('C#5')]) play('choir', n, T(12), T(4), 0.22, { a: 0.5, r: 0.5, swell: 0.7, send: 0.6 });
for (const b of [4, 8, 9.98, 12]) kick(T(b), b === 12 ? 1 : 0.62, true);
for (const b of [4.5, 8.5]) kick(T(b), 0.36, true);
impact(T(12), 0.8); crash(T(12), 0.35, 1.2); whoosh(8, 0.3, 0.7); whoosh(12, 0.35);
[62, 66, 69, 74, 76, 78, 81, 86].forEach((n, i) => { play('harp', n, T(12 + i * 0.5), 0.8, 0.4 + i * 0.05, { send: 0.5, pan: i % 2 ? 0.4 : -0.4 }); });

// ---- 16-32: it gathers
for (const [c, b, l] of [['Bm', 16, 4], ['Bm', 20, 4], ['G', 24, 2.5], ['A', 26.5, 2.5]]) {
  for (const n of CH[c]) { play('strings', n, T(b), T(l), 0.24, { a: 0.05, r: 0.2, send: 0.4 }); if (b >= 20) play('horns', Math.max(41, n), T(b), T(l), 0.16, { a: 0.1, r: 0.2, send: 0.4 }); }
  for (let s = 0; s < l * 4; s++) { const A = CH[c], n = A[[0, 2, 1, 3, 2, 4, 3, 1][s % 8] % A.length] + 12, u = (b - 16 + s / 4) / 13; play('mute', n, T(b + s / 4), 0.2, 0.42 + 0.35 * u, { send: 0.2, pan: s % 2 ? 0.3 : -0.3 }); supersaw(n, T(b + s / 4), 0.09, 0.10 + 0.24 * u, { c0: 500, c1: 700 + 3600 * u, cd: 14, voices: 3 }); }
  for (let s = 0; s < l * 2; s++) bass(ROOT[c], T(b + s / 2), T(0.42), 0.34 + (b - 16) * 0.012, 0.35);
}
for (const [at, d, n] of melody(bars(TH.A, 2, 4), 16, 0.5)) if (at < T(29)) { play('strings', n, at, Math.min(d, T(29) - at), 0.46, { a: 0.04, r: 0.2, send: 0.4 }); play('horns', n - 12, at, Math.min(d, T(29) - at), 0.3, { a: 0.05, r: 0.2, send: 0.4 }); }
for (let b = 16; b < 24; b++) { taiko(T(b), b % 4 ? 0.42 : 0.8); if (b >= 20) taiko(T(b + 0.5), 0.34, 5); }
for (let b = 24; b < 29; b++) { kick(T(b), 0.85); taiko(T(b), 0.6); taiko(T(b + 0.5), 0.45, 4); taiko(T(b + 0.75), 0.35, 7); }
for (let i = 0; i < 8; i++) snare(T(25 + i / 4), 0.16 + i * 0.03); for (let i = 0; i < 16; i++) snare(T(27 + i / 8), 0.24 + i * 0.025);
for (const b of [20, 23, 26]) whoosh(b, 0.36, 0.4, b % 2 ? 1 : -1); crash(T(16), 0.3); impact(T(16), 0.45, false);
riser(T(21), T(8), 0.5);
// ---- 29-32: a breath held
impact(T(29), 0.7); for (const n of [74, 81, 86]) play('strings', n, T(29), T(2.7), 0.2, { a: 0.3, r: 0.1, send: 0.8 }); play('choir', 74, T(29), T(2.7), 0.2, { a: 0.5, r: 0.1, send: 0.8 });
for (const b of [30, 31]) { kick(T(b), 0.6, true); kick(T(b + 0.33), 0.32, true); }
crash(T(32), 0.75, 1.15); sweep(T(30), T(2), 300, 9000, 0.34, { shape: 'up' });

// ---- the anthem: [chords], from beat b0; full: how much of the band
function anthem(prog, b0, mel, o = {}) {
  prog.forEach(([c, l], i) => {
    const b = b0 + prog.slice(0, i).reduce((a, x) => a + x[1], 0), A = CH[c];
    // chords: the off-beat push of a dance floor
    for (const h of [0, 0.75, 1.5, 2, 2.75, 3.5].filter((x) => x < l)) for (const n of A.slice(1)) supersaw(n + (n < 57 ? 12 : 0), T(b + h), T(h === 1.5 || h === 3.5 ? 0.42 : 0.6), 0.36 * (o.v || 1), { c0: 700, c1: 6200, cd: 6 });
    for (const n of A) { play('strings', n + 12, T(b), T(l), 0.17, { a: 0.03, r: 0.1, send: 0.35 }); if (o.choir) play('choir', clamp(n + 12, 47, 82), T(b), T(l), 0.19, { a: 0.06, r: 0.15, send: 0.5 }); }
    for (let s = 0; s < l * 2; s++) { bass(ROOT[c] - (ROOT[c] > 42 ? 12 : 0), T(b + s / 2), T(s % 2 ? 0.44 : 0.4), s % 2 ? 0.62 : 0.42); }
    for (let s = 0; s < l * 4; s++) { const n = A[[1, 3, 2, 4, 3, 1, 4, 2][s % 8] % A.length] + 24; play('synpl', clamp(n, 48, 90), T(b + s / 4), 0.2, 0.24, { send: 0.3, pan: s % 2 ? 0.55 : -0.55 }); }
  });
  const m = melody(mel, b0, 0.25); lead(m, o.lead ?? 0.34); if (o.high) for (const [at, d, n] of m) play('strings', n + 12 > 89 ? n : n + 12, at, d, 0.24, { a: 0.02, r: 0.1, send: 0.4 });
  for (const [at, d, n] of m) play('horns', n - 12, at, d, 0.24, { a: 0.03, r: 0.12, send: 0.35 });
}
function floor(b0, n, o = {}) { for (let b = b0; b < b0 + n; b++) { kick(T(b), 1); if ((b - b0) % 2) { clap(T(b), 0.62); snare(T(b), 0.34); } hat(T(b + 0.5), 0.5, true); for (const q of [0.25, 0.75]) hat(T(b + q), 0.3, false, q > 0.5 ? 0.4 : -0.3); if (o.busy) for (const q of [0.125, 0.625]) hat(T(b + q), 0.16); } }
const P1 = [['Bm', 4], ['Fsm', 4], ['G', 4], ['DF', 4], ['Em', 4], ['A', 4], ['G9', 4], ['As', 2], ['A', 2]];
// ---- 32-64: the drop, the second part of the theme
impact(T(32), 1.1); crash(T(32), 0.7); crash(T(48), 0.5); impact(T(48), 0.5, false);
anthem(P1, 32, TH.B.mel); floor(32, 32); for (const i of [60, 61, 62, 63]) for (const q of [0, 0.25, 0.5, 0.75]) if (i > 61 || !q) snare(T(i + q), 0.2 + (i - 60 + q) * 0.09);
// ---- 64-80: higher
impact(T(64), 0.8, false); crash(T(64), 0.6);
anthem([['DF', 4], ['Em', 4], ['G9', 4], ['As', 2], ['A', 2]], 64, bars(TH.A, 4, 8), { choir: true, high: true, lead: 0.36 }); floor(64, 15, { busy: true });
riser(T(76), T(4), 0.4); taiko(T(79), 0.8); taiko(T(79.33), 0.8, 3); taiko(T(79.66), 0.9, 5);
// ---- 80-96: the heroes: a step up on every beat, thirteen of them
const UP = ['D4', 'E4', 'F#4', 'G4', 'A4', 'B4', 'C#5', 'D5', 'E5', 'F#5', 'G5', 'A5', 'B5'], UNDER = ['D', 'A', 'DF', 'G', 'A', 'Bm', 'AC', 'D', 'A', 'DF', 'G', 'A', 'G9'];
UP.forEach((u, i) => {
  const b = 80 + i, n = nn(u), v = 0.75 + i * 0.022; kick(T(b), 1); taiko(T(b), 0.6 * v); clap(T(b), 0.42); snare(T(b + 0.5), 0.12 + i * 0.012); hat(T(b + 0.5), 0.3 + i * 0.02, i > 5); if (i > 6) { hat(T(b + 0.25), 0.22); hat(T(b + 0.75), 0.22); }
  for (const x of [n, n + 12, n - 12]) supersaw(x, T(b), T(0.5), 0.62 * v, { c0: 900, c1: 7000, cd: 5 });
  for (const x of CH[UNDER[i]]) { supersaw(x + 12, T(b), T(0.34), 0.24 * v, { c0: 600, c1: 5200, cd: 8 }); play('strings', x + 12, T(b), T(0.8), 0.16 * v, { a: 0.01, r: 0.08, send: 0.35 }); }
  play('horns', clamp(n - 12, 41, 83), T(b), T(0.8), 0.4, { a: 0.01, r: 0.1, send: 0.3 }); play('celesta', n + 12, T(b), 0.5, 0.3, { send: 0.5 });
  bass(45 - 12, T(b), T(0.42), 0.6); bass(45 - 12, T(b + 0.5), T(0.4), 0.45); whoosh(b, 0.16, 0.22, i % 2 ? 1 : -1);
});
impact(T(93), 0.8, false); crash(T(93), 0.65); for (const n of CH.A) { supersaw(n + 12, T(93), T(2.6), 0.4, { c0: 1200, c1: 5200, open: (u) => u }); play('choir', clamp(n + 12, 47, 82), T(93), T(2.8), 0.26, { a: 0.04, r: 0.1, send: 0.5 }); }
lead([[T(93), T(2.8), nn('C#6')]], 0.26); for (let i = 0; i < 24; i++) snare(T(93 + i / 8), 0.14 + i * 0.017); kick(T(93), 1); kick(T(94), 1); kick(T(95), 1); bass(33, T(93), T(2.8), 0.5); riser(T(92), T(4), 0.45); boom(T(93.1), 0.5, -0.4); boom(T(94), 0.45, 0.5); boom(T(94.9), 0.4, -0.2);
// ---- 96-112: together
impact(T(96), 1.1); crash(T(96), 0.7);
anthem([['Bm', 4], ['Fsm', 3]], 96, 'B5:6 A5:2 F#5:8 | A5:6 F#5:2 E5:4', { choir: true, high: true, lead: 0.38 }); floor(96, 7, { busy: true });
sweep(T(103), T(1.9), 6000, 180, 0.5, { shape: 'down' }); { const i0 = Math.round(T(103) * SR); let p = 0; for (let i = 0; i < T(1.8) * SR; i++) { const u = i / (T(1.8) * SR); p += hz(86 - 40 * u) / SR; const y = Math.sin(p * TAU) * 0.13 * (1 - u); put('fx', i0 + i, y, y, 0.5); } } play('strings', 73, T(103), T(1.8), 0.2, { a: 0.02, r: 0.1, send: 0.7 });   // (someone falls)
['D5', 'E5', 'F#5', 'A5', 'B5', 'C#6', 'E6'].forEach((u, i) => { const b = 105 + i, n = nn(u); kick(T(b), 1); taiko(T(b), 0.7, i); clap(T(b), 0.5); for (const q of [0.25, 0.5, 0.75]) snare(T(b + q), 0.12 + i * 0.04); for (const x of [n, n - 12]) supersaw(x, T(b), T(0.55), 0.66, { c0: 1000, c1: 7000, cd: 5 }); const c = i < 3 ? 'G' : i < 5 ? 'As' : 'A'; for (const x of CH[c]) supersaw(x + 12, T(b), T(0.4), 0.3, { c0: 700, c1: 6000, cd: 6 }); bass(i < 3 ? 31 : 33, T(b), T(0.42), 0.6); bass(i < 3 ? 31 : 33, T(b + 0.5), T(0.4), 0.5); crash(T(b), 0.16); });
riser(T(106), T(6), 0.5); crash(T(112), 0.6, 0.9);
// ---- 112-128: the top
impact(T(112), 1.2); crash(T(112), 0.8);
for (const [c, b, l] of [['D', 112, 4], ['G9', 116, 2], ['A', 118, 2]]) {
  for (const n of CH[c]) { supersaw(n + 12, T(b), T(l) * 0.98, 0.4, { c0: 1500, c1: 5000, cd: 0.8, send: 0.35 }); play('strings', n + 12, T(b), T(l), 0.3, { a: 0.03, r: 0.2, send: 0.5 }); play('choir', clamp(n + 12, 47, 82), T(b), T(l), 0.34, { a: 0.05, r: 0.2, send: 0.6 }); play('horns', clamp(n, 41, 83), T(b), T(l), 0.24, { a: 0.03, r: 0.2, send: 0.4 }); }
  bass(ROOT[c] - (ROOT[c] > 42 ? 12 : 0), T(b), T(l) * 0.95, 0.55, 0.6);
}
const TOP = melody('A4:2 D5:2 E5:2 F#5:2 A5:8 | B5:4 A5:4 E5:4 C#5:4', 112, 0.25, 12); lead(TOP.map(([a, d, n]) => [a, d, n - 12]), 0.4); for (const [a, d, n] of TOP) { play('strings', n > 89 ? n - 12 : n, a, d, 0.34, { a: 0.02, r: 0.15, send: 0.5 }); play('horns', n - 24, a, d, 0.36, { a: 0.02, r: 0.15, send: 0.4 }); }
for (const b of [112, 114, 116, 118]) { kick(T(b), 1); kick(T(b + 1.5), 0.8); taiko(T(b), 0.7); snare(T(b + 1), 0.6); clap(T(b + 1), 0.7); hat(T(b + 0.5), 0.35, true); hat(T(b + 1.5), 0.35, true); }
for (const [b, p] of [[112.6, -0.5], [113.7, 0.5], [114.9, -0.2], [115.8, 0.6], [117, -0.6], [118.2, 0.3], [119, -0.3]]) boom(T(b), 0.42, p);
for (let i = 0; i < 8; i++) snare(T(119 + i / 8), 0.2 + i * 0.05); riser(T(117), T(3), 0.35); crash(T(120), 0.7, 0.8);
// ---- 120: the name
impact(T(120), 1.35); crash(T(120), 0.8); kick(T(120), 1, true); taiko(T(120), 1);
for (const n of [26, 38, 50, 57, 62, 66, 69, 74, 78]) { if (n > 37) supersaw(n, T(120), T(1.6), 0.4, { c0: 500, c1: 5200, cd: 1.5, r: 2.2, send: 0.5 }); if (n >= 50) play('strings', n, T(120), T(4.5), 0.26, { a: 0.02, r: 1.6, send: 0.6 }); if (n >= 50) play('choir', n, T(120), T(3.6), 0.3, { a: 0.04, r: 1.8, send: 0.7 }); }
bass(26, T(120), T(3), 0.5, 0.3);
[['A4', 122, 0.9], ['D5', 122.5, 0.95], ['E5', 123, 1], ['F#5', 123.5, 1.05], ['A5', 124, 1.2]].forEach(([n, b, v]) => { play('felt', nn(n), T(b), 2.4, v * 1.2, { send: 0.7, r: 0.8 }); play('celesta', nn(n) + 12, T(b), 2, 0.22, { send: 0.7 }); });
play('felt', nn('D4'), T(124), 2.5, 0.9, { send: 0.6, r: 0.6 }); play('felt', nn('D3'), T(124), 2.5, 0.9, { send: 0.6, r: 0.6 }); kick(T(124), 0.6, true);

// ---- what is heard in the pictures: a rush at every cut, a tick for every name, and what happens there
const soft = new Set(['sea', 'feet', 'leap']); let dir = 1;
for (const s of SHOTS) {
  if (soft.has(s.id) || s.id.startsWith('h-') || s.id === 'end' || s.id === 'hush') continue;
  whoosh(s.at, s.id[0] === 'q' ? 0.28 : 0.4, s.beats > 2 ? 0.42 : 0.24, dir = -dir);
}
export const at = (id, k = 0) => { const s = SHOTS.find((x) => x.id === id); return T(s.at + s.beats * k); };
for (const id of ['river', 'town', 'house', 'gym', 'fair', 'market', 'book', 'station', 'jungle', 'volcano', 'city', 'sky', 'peak', 'leap']) blip(at(id, 0.06), id.length % 2 ? 90 : 93, 0.07);
for (const id of ['jump', 'swing', 'zip', 'fly']) impact(at(id), 0.35, false);
sweep(at('zip', 0.05), T(3.6), 900, 2600, 0.2, { q: 5, pan0: -0.4, pan1: 0.4 }); sweep(at('fly', 0), T(4), 400, 900, 0.3, { q: 0.7 }); sweep(at('swing', 0.42), T(1.4), 300, 1500, 0.34, { pan0: -0.6, pan1: 0.6 });
boing(at('jump', 0.62), 0.35); sweep(at('jump', 0.6), 1.0, 2600, 700, 0.42, { shape: 'down', q: 0.6 }); sweep(at('river', 0), T(4), 1200, 1600, 0.07, { q: 0.5 });

// ================================================================ the mix
const FFT = (re, im, inv) => { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let len = 2; len <= n; len <<= 1) { const h = len >> 1, W = new Float64Array(h), V = new Float64Array(h); for (let k = 0; k < h; k++) { W[k] = Math.cos(TAU * k / len); V[k] = (inv ? 1 : -1) * Math.sin(TAU * k / len); } for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) { const a = i + k, b = a + h, xr = re[b] * W[k] - im[b] * V[k], xi = re[b] * V[k] + im[b] * W[k]; re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi; } } if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; } };
const M = 1 << 22;
// the hall: both channels in one transform (left real, right imaginary; the same for a mono hall each side made different)
const hall = (ch) => { const re = new Float64Array(M), im = new Float64Array(M), F = new LP(); for (let i = 0; i < N; i++) re[i] = B.hall[ch][i]; const n = 2.6 * SR | 0; let hp = 0, px = 0; for (let i = 0; i < n; i++) { const t = i / SR; let x = t < 0.018 ? 0 : F.run(noise(), 6800 * Math.exp(-t * 1.3) + 500, 0.6) * Math.exp(-t * 2.5) * Math.min(1, (t - 0.018) * 60); hp = 0.975 * (hp + x - px); px = x; im[i] = hp; } FFT(re, im); for (let i = 0; i <= M / 2; i++) { const j = (M - i) % M, ar = (re[i] + re[j]) / 2, ai = (im[i] - im[j]) / 2, br = (im[i] + im[j]) / 2, bi = (re[j] - re[i]) / 2, pr = ar * br - ai * bi, pi = ar * bi + ai * br; re[i] = pr; im[i] = pi; re[j] = pr; im[j] = -pi; } FFT(re, im, true); return re; };
const HL = hall(0), HR = hall(1);
let hallRms = 0; for (let i = 0; i < N; i += 7) hallRms += HL[i] * HL[i]; hallRms = Math.sqrt(hallRms / (N / 7));
const kH = 0.055 / hallRms, out = [new Float32Array(N), new Float32Array(N)];
// everything but the drums leans back for a moment under each kick
const duck = new Float32Array(N).fill(1); for (const k of kicks) { const i0 = Math.round(k * SR); for (let i = 0; i < 0.3 * SR && i0 + i < N; i++) duck[i0 + i] = Math.min(duck[i0 + i], 0.36 + 0.64 * Math.min(1, (i / SR / 0.27) ** 1.3)); }
const G = { drums: 0.52, bass: 0.3, synth: 1.0, orch: 0.66, lead: 1.0, fx: 0.46 };
// how loud, along the way: the beginning is quiet, so that the drop is not
const RIDE = [[0, 0.42], [11.9, 0.5], [12, 0.62], [15.9, 0.6], [16, 0.6], [28.9, 0.95], [29, 0.6], [31.9, 0.62], [32, 1.06], [79.9, 1.06], [80, 0.94], [96, 1.1], [120, 1.08], [128, 0.9]];
const ride = (b) => { let i = 0; while (i < RIDE.length - 2 && b > RIDE[i + 1][0]) i++; const [a, x] = RIDE[i], [c, y] = RIDE[i + 1]; return x + (y - x) * clamp((b - a) / (c - a), 0, 1); };
const rmsOf = (b) => { let s = 0; for (let i = 0; i < N; i += 5) s += b[0][i] ** 2; return Math.sqrt(s / (N / 5)).toFixed(3); };
console.log('buses', Object.entries(B).map(([k, b]) => k + ' ' + rmsOf(b)).join('  '), 'hall', hallRms.toFixed(3));
for (let c = 0; c < 2; c++) { const H = c ? HR : HL; let hp = 0, px = 0, sh = 0; for (let i = 0; i < N; i++) { const d = duck[i], x0 = B.drums[c][i] * G.drums + (B.bass[c][i] * G.bass + B.synth[c][i] * G.synth) * d + (B.orch[c][i] * G.orch + B.lead[c][i] * G.lead) * (0.45 + 0.55 * d) + B.fx[c][i] * G.fx + H[i] * kH * (0.55 + 0.45 * d); sh += (x0 - sh) * 0.42; const x = (x0 + (x0 - sh) * 1.1) * ride(i / SR / BEAT); hp = 0.9965 * (hp + x - px); px = x; out[c][i] = hp; } }
// a limiter that sees 4 ms ahead, then the ends
const LIM = 0.89, LA = 0.004 * SR | 0, gain = new Float32Array(N); const drive = +(process.env.DRIVE || 1.0);
let g = 1, held = 1, till = 0; for (let i = 0; i < N; i++) { const j = Math.min(N - 1, i + LA), pk = Math.max(Math.abs(out[0][j]), Math.abs(out[1][j])) * drive, want = pk > LIM ? LIM / pk : 1; if (want <= held || i > till) { held = want; till = i + LA * 2; } g = held < g ? g + (held - g) * 0.02 : g + (held - g) * 0.00018; gain[i] = g; }
const wav = Buffer.alloc(44 + N * 4); wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const f = Math.min(1, i / (0.05 * SR)) * Math.min(1, (N - i) / (0.7 * SR)); for (let c = 0; c < 2; c++) { let x = out[c][i] * drive * gain[i]; x = Math.abs(x) > 0.8 ? Math.sign(x) * (0.8 + 0.18 * Math.tanh((Math.abs(x) - 0.8) / 0.18)) : x; wav.writeInt16LE(Math.round(clamp(x * f, -0.985, 0.985) * 32767), 44 + (i * 2 + c) * 2); } }
writeFileSync(process.argv[2] || '/tmp/tr/music.wav', wav);
