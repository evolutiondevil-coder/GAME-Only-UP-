// Generative soundtrack. Every zone has its own piece (tempo, harmony,
// instruments, groove); when you climb into a new zone the music changes at
// the next bar with a soft swell. Instruments are synthesised: a Rhodes-like
// FM electric piano, warm detuned pads, a round bass, plucked arps, bells and a
// soft lo-fi drum kit, all through a stereo hall reverb and a tempo delay.
// Melodies are built from short motifs that repeat and vary (A A' B A), so
// they are memorable instead of random.
import { mulberry32 } from './rng.js';

const F = (n) => 440 * Math.pow(2, (n - 69) / 12);

// The scheduler runs on the page's main thread, which on a phone can be busy
// for a few hundred milliseconds (a heavy frame, garbage collection); notes are
// therefore queued well ahead, and notes that are already late are dropped
// rather than all played at once.
const LOOKAHEAD = 0.8, TICK_MS = 60, LATE = 0.06;
// filter sweeps computed once per 128 samples instead of every sample: the ear
// cannot tell, the audio thread can
const kRate = (param) => { try { param.automationRate = 'k-rate'; } catch (e) { /* older WebViews */ } };

// chord = [root midi, intervals]
const MAJ7 = [0, 4, 7, 11], MIN7 = [0, 3, 7, 10], MIN9 = [0, 3, 7, 10, 14], MAJ9 = [0, 4, 7, 11, 14];
const ADD9 = [0, 4, 7, 14], SUS2 = [0, 2, 7, 12], DOM9 = [0, 4, 10, 14], SIX9 = [0, 4, 9, 14];

// ---- the pieces -----------------------------------------------------------
// style: 'real' (acoustic-ish, warm) or 'neon' (synthwave)
const PIECES = {
  // menu: slow and calm
  menu: { bpm: 72, swing: 0, prog: [[53, MAJ9], [57, MIN7], [50, MIN9], [55, SUS2]],
    scale: [0, 2, 4, 7, 9], key: 60, keys: 'ep', pad: 0.8, bass: 'long', drums: null, arp: null, lead: 'ep', bells: 0.4, density: 0.35 },
  // zone 1: lo-fi chill hop, sunny streets
  r0: { bpm: 84, swing: 0.14, prog: [[53, MAJ9], [52, MIN7], [50, MIN9], [55, DOM9]],
    scale: [0, 2, 4, 7, 9], key: 60, keys: 'ep', pad: 0.45, bass: 'groove', drums: 'lofi', arp: null, lead: 'ep', bells: 0, density: 0.55 },
  // zone 2: construction, a bit more drive, plucked guitar-ish arps
  r1: { bpm: 92, swing: 0.1, prog: [[57, MIN9], [53, MAJ7], [48, ADD9], [55, SIX9]],
    scale: [0, 2, 3, 7, 9], key: 57, keys: 'ep', pad: 0.4, bass: 'groove', drums: 'lofi', arp: 'pluck8', lead: 'pluck', bells: 0, density: 0.5 },
  // zone 3: cranes, wide and hopeful, steady 16th arp
  r2: { bpm: 100, swing: 0.04, prog: [[50, MIN9], [46, MAJ7], [53, ADD9], [48, SUS2]],
    scale: [0, 2, 4, 7, 9], key: 62, keys: 'ep', pad: 0.6, bass: 'pulse', drums: 'soft', arp: 'pluck16', lead: 'bell', bells: 0.2, density: 0.45 },
  // zone 4: above the clouds, ambient and airy
  r3: { bpm: 76, swing: 0, prog: [[51, MAJ9], [46, SUS2], [48, MIN9], [44, MAJ9]],
    scale: [0, 2, 4, 7, 9], key: 63, keys: 'ep', pad: 1.0, bass: 'long', drums: 'shaker', arp: 'bell8', lead: 'bell', bells: 0.5, density: 0.35 },
  // zone 5: ice and summit, glassy and majestic
  r4: { bpm: 70, swing: 0, prog: [[52, MAJ9], [49, MIN9], [45, MAJ9], [47, SUS2]],
    scale: [0, 2, 4, 7, 11], key: 64, keys: 'glass', pad: 1.0, bass: 'long', drums: null, arp: 'bell8', lead: 'glass', bells: 0.7, density: 0.3 },

  // neon world: synthwave per zone
  n0: { bpm: 96, swing: 0, prog: [[57, MIN7], [53, MAJ7], [48, ADD9], [55, SIX9]],
    scale: [0, 2, 3, 7, 9], key: 57, keys: 'saw', pad: 0.6, bass: 'octave', drums: 'synth', arp: 'saw16', lead: 'saw', bells: 0, density: 0.45 },
  n1: { bpm: 104, swing: 0, prog: [[50, MIN9], [46, MAJ7], [53, ADD9], [48, SIX9]],
    scale: [0, 2, 3, 7, 10], key: 62, keys: 'saw', pad: 0.5, bass: 'octave', drums: 'synth', arp: 'saw16', lead: 'saw', bells: 0, density: 0.5 },
  n2: { bpm: 110, swing: 0, prog: [[52, MIN7], [48, MAJ9], [55, ADD9], [50, SIX9]],
    scale: [0, 3, 5, 7, 10], key: 64, keys: 'saw', pad: 0.5, bass: 'octave', drums: 'synth', arp: 'saw16', lead: 'saw', bells: 0.1, density: 0.5 },
  n3: { bpm: 90, swing: 0, prog: [[51, MAJ9], [46, SUS2], [48, MIN9], [44, MAJ9]],
    scale: [0, 2, 4, 7, 9], key: 63, keys: 'saw', pad: 0.9, bass: 'long', drums: 'synthsoft', arp: 'saw8', lead: 'bell', bells: 0.4, density: 0.35 },
  n4: { bpm: 80, swing: 0, prog: [[52, MAJ9], [49, MIN9], [45, MAJ9], [47, SUS2]],
    scale: [0, 2, 4, 7, 11], key: 64, keys: 'glass', pad: 1.0, bass: 'long', drums: 'synthsoft', arp: 'bell8', lead: 'glass', bells: 0.6, density: 0.3 },

  // the neon city: all at 112 bpm and locked to the beat of the tiles
  c0: { bpm: 112, swing: 0, lock: true, prog: [[57, MIN9], [53, MAJ7], [50, MIN7], [52, SUS2]],
    scale: [0, 2, 3, 7, 9], key: 57, keys: 'saw', pad: 0.7, bass: 'long', drums: 'synthsoft', arp: 'saw8', lead: 'saw', bells: 0.2, density: 0.35 },
  c1: { bpm: 112, swing: 0, lock: true, prog: [[50, MIN9], [46, MAJ7], [53, ADD9], [48, SIX9]],
    scale: [0, 2, 3, 7, 10], key: 62, keys: 'saw', pad: 0.5, bass: 'octave', drums: 'synth', arp: 'saw16', lead: 'saw', bells: 0, density: 0.5 },
  c2: { bpm: 112, swing: 0, lock: true, prog: [[52, MIN7], [48, MAJ9], [55, ADD9], [50, SIX9]],
    scale: [0, 3, 5, 7, 10], key: 64, keys: 'saw', pad: 0.5, bass: 'pulse', drums: 'synth', arp: 'pluck16', lead: 'saw', bells: 0.1, density: 0.5 },
  c3: { bpm: 112, swing: 0, lock: true, prog: [[53, MIN9], [49, MAJ7], [51, DOM9], [48, MIN7]],
    scale: [0, 2, 3, 7, 10], key: 65, keys: 'saw', pad: 0.4, bass: 'octave', drums: 'club', arp: 'saw16', lead: 'saw', bells: 0, density: 0.55 },
  c4: { bpm: 112, swing: 0, lock: true, prog: [[52, MAJ9], [49, MIN9], [45, MAJ9], [47, SUS2]],
    scale: [0, 2, 4, 7, 11], key: 64, keys: 'glass', pad: 1.0, bass: 'long', drums: 'synthsoft', arp: 'bell8', lead: 'glass', bells: 0.6, density: 0.3 },
};

// ---- motif-based melody ----------------------------------------------------
function makeMelody(piece, seed) {
  const rnd = mulberry32(seed);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const rhythms = [
    [0, 3, 6, 8, 10], [0, 2, 4, 7, 10, 12], [0, 4, 6, 8], [0, 3, 4, 8, 11], [2, 4, 6, 10], [0, 6, 8, 12, 14],
  ];
  // a motif is a list of {step, deg, len} over 16 steps; degrees are scale steps
  const motif = () => {
    const r = pick(rhythms).filter(() => rnd() < 0.5 + piece.density);
    if (!r.length) r.push(0);
    let deg = Math.floor(rnd() * 3) + 2;
    return r.map((s, i) => {
      deg += pick([-1, -1, 0, 1, 1, 2, -2]);
      deg = Math.max(0, Math.min(8, deg));
      const next = r[i + 1] ?? 16;
      return { s, deg, len: Math.max(1, Math.min(6, next - s)) };
    });
  };
  const A = motif(), B = motif(), C = motif();
  const vary = (m, shift) => m.map((n) => ({ ...n, deg: Math.max(0, Math.min(9, n.deg + shift)) }));
  // 8-bar phrase: A, A', B, rest, A, A', C, long note
  return [A, vary(A, 1), B, null, A, vary(A, -1), C, [{ s: 0, deg: 0, len: 12 }]];
}

function degreeToMidi(piece, chordRoot, deg) {
  const sc = piece.scale;
  const oct = Math.floor(deg / sc.length);
  let n = piece.key + sc[deg % sc.length] + oct * 12;
  // pull the note towards a chord tone if it clashes by a semitone
  const rel = ((n - chordRoot) % 12 + 12) % 12;
  if (rel === 1 || rel === 6) n -= 1;
  return n;
}

export class Music {
  constructor(ctx, out) {
    this.ctx = ctx;
    this.out = out;
    this.bus = ctx.createGain(); this.bus.gain.value = 1;

    // hall reverb: one mono convolution (a stereo one costs twice as much), made
    // wide again by a short delay on the right channel
    this.verb = ctx.createConvolver();
    this.verb.channelCount = 1; this.verb.channelCountMode = 'explicit';
    this.verb.buffer = this.impulse(2.6, 2.4);
    this.verbIn = ctx.createGain(); this.verbIn.gain.value = 1;
    this.verbIn.channelCount = 1; this.verbIn.channelCountMode = 'explicit';
    const verbOut = ctx.createGain(); verbOut.gain.value = 0.55 * 1.25;
    const verbHp = ctx.createBiquadFilter(); verbHp.type = 'highpass'; verbHp.frequency.value = 180;
    verbHp.channelCount = 1; verbHp.channelCountMode = 'explicit';
    this.verbIn.connect(verbHp).connect(this.verb).connect(verbOut);
    const wide = ctx.createChannelMerger(2), late = ctx.createDelay(0.1); late.delayTime.value = 0.019;
    verbOut.connect(wide, 0, 0); verbOut.connect(late).connect(wide, 0, 1);
    wide.connect(this.bus);

    // tempo delay (dotted eighth), filtered
    this.dly = ctx.createDelay(2);
    const fb = ctx.createGain(); fb.gain.value = 0.36;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    this.dlyIn = ctx.createGain(); this.dlyIn.gain.value = 1;
    this.dlyIn.connect(this.dly);
    this.dly.connect(lp).connect(fb).connect(this.dly);
    const dOut = ctx.createGain(); dOut.gain.value = 0.5;
    lp.connect(dOut); dOut.connect(this.bus); dOut.connect(this.verbIn);

    // gentle glue: low shelf warmth + soft compression
    const shelf = ctx.createBiquadFilter(); shelf.type = 'lowshelf'; shelf.frequency.value = 160; shelf.gain.value = 2;
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 9000; air.gain.value = -3;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 2.5; comp.attack.value = 0.02; comp.release.value = 0.3;
    this.bus.connect(shelf).connect(air).connect(comp).connect(out);

    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;

    // every instrument plays into a few shared buses that own the panning, the
    // filters and the reverb/delay sends, so one note is just its oscillators
    // and an envelope (it used to carry its own panner, filters and sends)
    this.buses = {};

    this.timer = null;
    this.step = 0;
    this.bar = 0;
    this.next = 0;
    this.pieceId = null;
    this.wanted = 'menu';
    this.melodies = {};
    this.lockT0 = null;      // audio time of the beat-0 of the city's tiles (see Sound.beatLock)
  }

  impulse(sec, decay) {
    const ctx = this.ctx, rate = ctx.sampleRate, len = Math.floor(rate * sec);
    const buf = ctx.createBuffer(1, len, rate);
    for (let ch = 0; ch < 1; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // early reflections + smooth tail, darker towards the end
        const n = Math.random() * 2 - 1;
        lp += (n - lp) * (0.55 - 0.4 * t);
        d[i] = lp * Math.pow(1 - t, decay) * (i < rate * 0.012 ? i / (rate * 0.012) : 1);
      }
    }
    return buf;
  }

  setPiece(id) { this.wanted = id; }

  start() {
    if (this.timer) return;
    // carry on from where the music was; only if its queue ran dry start afresh
    const now = this.ctx.currentTime;
    if (this.next < now + 0.05) this.next = now + 0.1;
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }
  stop() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }

  tick() {
    const now = this.ctx.currentTime;
    let n = 0;
    while (this.next < now + LOOKAHEAD && n++ < 600) this.advance(this.next < now - LATE);
  }

  // one 16th step: switch the piece on a bar line, play the step's notes
  // (unless it is already too late for them) and move on
  advance(late) {
    // locked to the city's beat: snap the next step onto the nearest 16th of
    // the tiles' grid (a shift of at most half a 16th) and to its place in the bar
    const lp = this.piece;
    if (lp && lp.lock && this.lockT0 != null && !late) {
      const q = 60 / lp.bpm / 4;
      const pos = (this.next - this.lockT0) / q, k = Math.round(pos), err = (pos - k) * q;
      if (Math.abs(err) > 0.015 && this.next - err > this.ctx.currentTime + 0.01) this.next -= err;
      const want = ((k % 16) + 16) % 16;
      if (this.step % 16 !== want) this.step += ((want - this.step % 16) + 16) % 16 || 16;
    }
    if (this.step % 16 === 0) {
      // change piece only on a 2-bar boundary for a smooth musical switch
      const want = PIECES[this.wanted] ? this.wanted : (this.pieceId || 'menu');
      if (want !== this.pieceId && (this.pieceId === null || this.bar % 2 === 0)) {
        const first = this.pieceId === null;
        this.pieceId = want;
        this.piece = PIECES[this.pieceId];
        this.bar = 0;
        if (!this.melodies[this.pieceId]) this.melodies[this.pieceId] = makeMelody(this.piece, this.pieceId.charCodeAt(0) * 97 + this.pieceId.charCodeAt(1) * 13 + 7);
        this.dly.delayTime.setValueAtTime(0.75 * 60 / this.piece.bpm, Math.max(this.next, this.ctx.currentTime));
        if (!first && !late) { try { this.swell(this.next); } catch (e) { /* only an effect */ } }
      }
    }
    const p = this.piece;
    const s16 = 60 / p.bpm / 4;
    const sw = (this.step % 2 === 1) ? p.swing * s16 : 0;
    // a note that cannot be scheduled must never stall the music: the step
    // always moves on
    if (!late) { try { this.play(this.step % 16, this.next + sw, s16); } catch (e) { /* skip the step */ } }
    this.next += s16;
    this.step++;
    if (this.step % 16 === 0) this.bar++;
  }

  play(s, t, s16) {
    const p = this.piece;
    const ci = this.bar % p.prog.length;
    const [root, iv] = p.prog[ci];
    const chord = iv.map((x) => root + x);
    const beat = s16 * 4;
    const sectionB = Math.floor(this.bar / 8) % 2 === 1;  // every other 8 bars: fuller

    // chords
    if (p.keys === 'ep') {
      if (s === 0) this.voicing(chord, (n, k) => this.ep(F(n), t + k * 0.012, beat * 3.6, 0.07));
      if (s === 10 && p.drums === 'lofi') this.voicing(chord, (n, k) => this.ep(F(n), t + k * 0.01, beat * 1.4, 0.045));
    } else if (p.keys === 'glass') {
      if (s === 0 || s === 8) this.voicing(chord, (n, k) => this.bell(F(n + 12), t + k * 0.03, beat * 3, 0.03, 3));
    } else if (p.keys === 'saw') {
      if (s === 0) { const v = []; this.voicing(chord, (n) => v.push(n)); this.padChord(v, t, beat * 4, 0.022, 1800, 'sawtooth'); }
    }
    // pad
    if (s === 0 && p.pad > 0) {
      const lvl = 0.03 * p.pad * (sectionB ? 1.15 : 1);
      const notes = [chord[0] + 12, chord[1] + 12, chord[2] + 12, chord[3] !== undefined ? chord[3] + 12 : chord[0] + 24];
      this.padChord(notes, t, beat * 4 + 0.6, lvl, p.keys === 'saw' ? 1400 : 900, p.keys === 'saw' ? 'sawtooth' : 'triangle');
    }
    // bass
    const b = root - 24 + (root - 24 < 33 ? 12 : 0);
    if (p.bass === 'groove') {
      if (s === 0) this.bass(F(b), t, s16 * 5, 0.2);
      if (s === 6) this.bass(F(b), t, s16 * 2, 0.13);
      if (s === 10) this.bass(F(b + (sectionB ? 7 : 12)), t, s16 * 3, 0.14);
    } else if (p.bass === 'pulse') {
      if (s % 2 === 0) this.bass(F(b), t, s16 * 1.6, s % 8 === 0 ? 0.17 : 0.11);
    } else if (p.bass === 'octave') {
      if (s % 2 === 0) this.bass(F(b + (s % 4 === 2 ? 12 : 0)), t, s16 * 1.7, 0.14, 'sawtooth');
    } else if (p.bass === 'long') {
      if (s === 0) this.bass(F(b), t, beat * 3.8, 0.15);
    }
    // arps
    const arpNotes = [chord[0] + 12, chord[1] + 12, chord[2] + 12, (chord[3] ?? chord[0] + 12) + 12];
    const order = [0, 1, 2, 3, 2, 1, 3, 1];
    if (p.arp === 'pluck8' && s % 2 === 0) this.pluck(F(arpNotes[order[(s / 2) % 8]]), t, 0.045);
    if (p.arp === 'pluck16') this.pluck(F(arpNotes[order[s % 8]] + (s >= 8 && sectionB ? 12 : 0)), t, s % 4 === 0 ? 0.05 : 0.032);
    if (p.arp === 'bell8' && s % 2 === 0 && (sectionB || s % 4 === 0)) this.bell(F(arpNotes[order[(s / 2) % 8]] + 12), t, 1.4, 0.02, 3);
    if (p.arp === 'saw16') this.pluck(F(arpNotes[order[s % 8]] + 12), t, 0.03, 'sawtooth', 3000);
    if (p.arp === 'saw8' && s % 2 === 0) this.pluck(F(arpNotes[order[(s / 2) % 8]] + 12), t, 0.03, 'sawtooth', 2200);

    // melody (only in the second and later 8-bar sections so the intro breathes)
    if (this.bar >= 4) {
      const mel = this.melodies[this.pieceId];
      const m = mel[this.bar % 8];
      if (m) for (const n of m) {
        if (n.s !== s) continue;
        const note = degreeToMidi(p, root, n.deg);
        const dur = n.len * s16 * 1.1;
        if (p.lead === 'ep') this.ep(F(note + 12), t, dur + 0.6, 0.06, true);
        else if (p.lead === 'pluck') this.pluck(F(note + 12), t, 0.07, 'triangle', 3200, dur + 0.3);
        else if (p.lead === 'bell') this.bell(F(note + 12), t, 2.2, 0.045);
        else if (p.lead === 'glass') { this.bell(F(note + 12), t, 2.8, 0.04); this.bell(F(note + 24), t + 0.004, 1.6, 0.012); }
        else if (p.lead === 'saw') this.lead(F(note + 12), t, dur, 0.04);
      }
    }
    // occasional bell sparkles
    if (p.bells > 0 && s === 14 && this.bar % 2 === 1) {
      const n = arpNotes[(this.bar >> 1) % 4] + 24;
      this.bell(F(n), t, 2.5, 0.02 * p.bells);
    }

    // drums
    const d = p.drums;
    if (d === 'lofi' || d === 'soft') {
      const soft = d === 'soft';
      if (s === 0 || s === 10 || (s === 7 && sectionB)) this.kick(t, soft ? 0.5 : 0.65);
      if (s === 4 || s === 12) this.snare(t, soft ? 0.12 : 0.18);
      if (s % 2 === 0) this.hat(t, s % 4 === 2 ? 0.05 : 0.03);
      if (soft && s % 2 === 1 && sectionB) this.hat(t, 0.015);
    } else if (d === 'shaker') {
      if (s % 2 === 0) this.shaker(t, s % 4 === 2 ? 0.035 : 0.02);
      if (s === 0 && this.bar % 2 === 0) this.kick(t, 0.35);
    } else if (d === 'synth') {
      if (s % 4 === 0) this.kick(t, 0.7);
      if (s === 4 || s === 12) this.clap(t, 0.16);
      if (s % 4 === 2) this.hat(t, 0.06);
    } else if (d === 'club') {
      // four on the floor, offbeat hats, claps on two and four
      if (s % 4 === 0) this.kick(t, 0.8);
      if (s === 4 || s === 12) this.clap(t, 0.17);
      if (s % 4 === 2) this.hat(t, 0.08);
      if (s % 2 === 1 && sectionB) this.hat(t, 0.022);
    } else if (d === 'synthsoft') {
      if (s === 0 || s === 8) this.kick(t, 0.45);
      if (s % 4 === 2) this.hat(t, 0.03);
    }
  }

  voicing(chord, fn) {
    // open voicing: root low, rest spread
    const v = [chord[0], chord[2], chord[1] + 12, (chord[3] ?? chord[0] + 12) + 0, chord[4] !== undefined ? chord[4] : null].filter((x) => x !== null);
    v.forEach((n, k) => fn(n, k));
  }

  // ---- shared buses ----------------------------------------------------------
  // A bus: gain -> (optional insert, e.g. a filter) -> (optional pan) -> dry,
  // reverb and delay sends. Made once, on first use, and kept.
  busFor(name, pan, dry, verb, delay, insert) {
    const key = name + '|' + pan;
    let b = this.buses[key];
    if (b) return b;
    const c = this.ctx;
    b = c.createGain(); b.gain.value = 1;
    let out = insert ? insert(b) : b;
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; out.connect(p); out = p; }
    this.sendTo(out, dry, verb, delay);
    this.buses[key] = b;
    return b;
  }
  filterInsert(type, freq, q) {
    return (g) => { const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; g.connect(f); return f; };
  }
  // the electric piano's gentle tremolo, once for the whole bus
  tremolo(depth) {
    return (g) => {
      const c = this.ctx, lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 4.2; lg.gain.value = depth;
      lfo.connect(lg).connect(g.gain); lfo.start();
      return g;
    };
  }
  // a pan position from a small fixed set, so a handful of buses serve all notes
  static spread(v, w) { return Math.round(Math.max(-1, Math.min(1, v)) * 2) / 2 * w; }

  // ---- instruments ---------------------------------------------------------
  env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  sendTo(node, dry, verb, delay = 0) {
    const a = this.ctx.createGain(); a.gain.value = dry; node.connect(a); a.connect(this.bus);
    const b = this.ctx.createGain(); b.gain.value = verb; node.connect(b); b.connect(this.verbIn);
    if (delay > 0) { const c = this.ctx.createGain(); c.gain.value = delay; node.connect(c); c.connect(this.dlyIn); }
  }

  // FM electric piano (Rhodes-like): bell-ish attack fading into a sine body
  ep(f, t, dur, vol, lead = false) {
    const c = this.ctx;
    const car = c.createOscillator(); car.frequency.value = f;
    const mod = c.createOscillator(); mod.frequency.value = f;
    const mg = c.createGain();
    mg.gain.setValueAtTime(f * 1.6, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.6);
    mod.connect(mg).connect(car.frequency);
    const g = c.createGain(); this.env(g, t, 0.006, vol, dur);
    car.connect(g);
    // short metallic tine: it only sounds for 80 ms, so it stops then too
    if (f * 14 < 15000) {
      const tine = c.createOscillator(); tine.frequency.value = f * 14;
      const tg = c.createGain(); this.env(tg, t, 0.002, vol * 0.12, 0.08);
      tine.connect(tg).connect(g);
      tine.start(t); tine.stop(t + 0.1);
    }
    g.connect(lead
      ? this.busFor('epLead', Music.spread(Math.random() * 2 - 1, 0.25), 0.9, 0.35, 0.25, this.tremolo(0.15))
      : this.busFor('ep', Music.spread(Math.random() * 2 - 1, 0.25), 0.9, 0.35, 0.06, this.tremolo(0.15)));
    for (const o of [car, mod]) { o.start(t); o.stop(t + dur + 0.05); }
  }

  // warm pad: the whole chord shares one filter and one envelope per side; the
  // left side is detuned down and the right side up, which gives the width the
  // old per-note panners gave
  padChord(notes, t, dur, vol, cutoff, type = 'triangle') {
    const c = this.ctx;
    const lvl = vol * 1.2;  // two voices per note instead of three
    for (const side of [-1, 1]) {
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(lvl, t + Math.min(1.2, dur * 0.3));
      g.gain.setValueAtTime(lvl, t + dur - 0.6);
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4;
      kRate(lp.frequency);
      lp.frequency.setValueAtTime(cutoff * 0.6, t);
      lp.frequency.linearRampToValueAtTime(cutoff, t + dur * 0.5);
      lp.connect(g).connect(this.busFor('pad', side * 0.4, 0.7, 0.6, 0));
      for (const n of notes) {
        const o = c.createOscillator(); o.type = type; o.frequency.value = F(n); o.detune.value = side * 8.5;
        o.connect(lp); o.start(t); o.stop(t + dur + 0.7);
      }
    }
  }

  bass(f, t, dur, vol, type = 'sine') {
    const c = this.ctx;
    const g = c.createGain(); this.env(g, t, 0.012, vol, dur);
    const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(g);
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2;
    const g2 = c.createGain(); g2.gain.value = 0.18; o2.connect(g2).connect(g);
    const saw = type === 'sawtooth';
    g.connect(this.busFor(saw ? 'bassSaw' : 'bass', 0, 1, 0.04, 0, this.filterInsert('lowpass', saw ? 520 : 900, 0.7)));
    o.start(t); o.stop(t + dur + 0.05); o2.start(t); o2.stop(t + dur + 0.05);
  }

  pluck(f, t, vol, type = 'triangle', cutoff = 2400, dur = 0.5) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type; o.frequency.value = f;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass';
    kRate(lp.frequency);
    lp.frequency.setValueAtTime(cutoff, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff * 0.18), t + 0.25);
    const g = c.createGain(); this.env(g, t, 0.004, vol, dur);
    o.connect(lp).connect(g).connect(this.busFor('pluck', Music.spread(Math.sin(t * 2.1), 0.5), 0.8, 0.3, 0.35));
    o.start(t); o.stop(t + dur + 0.05);
  }

  // bell partials: each stops when it has faded (they used to ring on silently
  // for the whole note)
  bell(f, t, dur, vol, parts = 4) {
    const c = this.ctx;
    const g = c.createGain(); this.env(g, t, 0.003, vol, dur);
    const P = [[1, 1], [2.76, 0.35], [5.4, 0.14], [8.93, 0.05]];
    for (let i = 0; i < parts; i++) {
      const [ratio, amp] = P[i];
      if (f * ratio > 16000) break;
      const end = t + dur / ratio;
      const o = c.createOscillator(); o.frequency.value = f * ratio;
      const og = c.createGain(); og.gain.setValueAtTime(amp, t); og.gain.exponentialRampToValueAtTime(0.001, end);
      o.connect(og).connect(g);
      o.start(t); o.stop(end + 0.03);
    }
    g.connect(this.busFor('bell', Music.spread(Math.random() * 2 - 1, 0.45), 0.6, 0.7, 0.3));
  }

  lead(f, t, dur, vol) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.03);
    g.gain.setTargetAtTime(0.0001, t + dur, 0.12);
    const oscs = [];
    for (const det of [-6, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(g); oscs.push(o); }
    const vib = c.createOscillator(); vib.frequency.value = 5.2;
    const vg = c.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(6, t + 0.4);
    vib.connect(vg); for (const o of oscs) vg.connect(o.detune);
    g.connect(this.busFor('lead', 0, 0.8, 0.4, 0.4, this.filterInsert('lowpass', 2400, 0.7)));
    for (const o of [...oscs, vib]) { o.start(t); o.stop(t + dur + 0.8); }
  }

  kick(t, vol) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    const g = c.createGain(); this.env(g, t, 0.003, vol, 0.32);
    o.connect(g).connect(this.busFor('kick', 0, 0.9, 0.02, 0, this.filterInsert('lowpass', 600, 0.7)));
    o.start(t); o.stop(t + 0.36);
  }
  // noise drums: the filter lives on the drum's bus, a hit is a buffer and an envelope
  noiseShot(t, name, type, freq, q, vol, dur, verb) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const g = c.createGain(); this.env(g, t, 0.002, vol, dur);
    s.connect(g).connect(this.busFor(name, 0, 1, verb, 0, this.filterInsert(type, freq, q)));
    s.start(t, Math.random() * 0.7); s.stop(t + dur + 0.02);
  }
  snare(t, vol) {
    this.noiseShot(t, 'snare', 'bandpass', 1800, 0.8, vol, 0.18, 0.3);
    const c = this.ctx;
    const o = c.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    const g = c.createGain(); this.env(g, t, 0.002, vol * 0.5, 0.1);
    o.connect(g).connect(this.busFor('snareTone', 0, 1, 0.1, 0));
    o.start(t); o.stop(t + 0.12);
  }
  hat(t, vol) { this.noiseShot(t, 'hat', 'highpass', 7500, 0.7, vol, 0.045, 0.05); }
  shaker(t, vol) { this.noiseShot(t, 'shaker', 'bandpass', 6000, 1.2, vol, 0.09, 0.2); }
  clap(t, vol) { for (let i = 0; i < 3; i++) this.noiseShot(t + i * 0.011, 'clap', 'bandpass', 1300, 1.1, vol, 0.12 + i * 0.03, 0.4); }

  // soft rising swell when the music changes zone
  swell(t) {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    const t0 = Math.max(0, t - 1.6);
    kRate(f.frequency);
    f.frequency.setValueAtTime(400, t0); f.frequency.exponentialRampToValueAtTime(5000, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.06, t - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    s.connect(f).connect(g).connect(this.busFor('swell', 0, 0.6, 0.8, 0));
    const st = Math.max(c.currentTime, t0);
    s.start(st); s.stop(t + 0.5);
    this.bell(F(84), t, 3, 0.03);
  }
}
