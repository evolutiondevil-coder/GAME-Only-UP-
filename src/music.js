// The soundtrack's player. The score is written in music/pieces.js, the
// instruments are worked out once, in a worker, by music/kernel.js; here the
// notes are set going a little ahead of time.
//
// The music builds with the climb: setLevel(0..1) says how far up the hero is.
// Each line of a piece comes in at its own height and its pattern gets richer;
// near the top the key lifts and the theme of the menu returns, played by the
// instruments of the map. The tune also keeps away for whole sections, so that
// it does not wear out in a long climb.
import { mulberry32 } from './rng.js';
import { synthKernel, INST, notesOf } from './music/kernel.js';
import { PIECES, readPiece, instrumentsOf } from './music/pieces.js';

// The scheduler runs on the page's main thread, which on a phone can be busy
// for a few hundred milliseconds (a heavy frame, garbage collection); notes are
// therefore queued well ahead, and notes that are already late are dropped
// rather than all played at once.
const LOOKAHEAD = 0.8, TICK_MS = 60, LATE = 0.06;
const LIFT = 0.6, FINALE = 0.86;      // where the key lifts, where the menu's theme returns
// a round of a piece: i a short opening, A and B its parts, a and b the same
// chords without the tune
const FORM = 'iABaABb';

// where an instrument sounds best (the tune is put into the octave that fits)
const REG = {
  felt: [62, 88], ep: [60, 86], flute: [66, 91], pan: [62, 86], clar: [58, 82], duduk: [55, 79], lead: [57, 81], strings: [62, 87],
  horns: [53, 77], nylon: [57, 83], harp: [62, 90], pizz: [60, 86], marimba: [58, 86], vibes: [60, 88], kalimba: [62, 88], mbox: [74, 98], celesta: [69, 95],
};
// how loud each plays a tune, so that they come out even
const TUNE = { felt: 1.05, ep: 0.95, flute: 0.82, pan: 0.9, clar: 0.8, duduk: 0.8, lead: 0.78, strings: 0.95, horns: 0.95, nylon: 1.1, pizz: 1.3, marimba: 1.15, vibes: 0.95, kalimba: 1.1, mbox: 0.8, celesta: 0.85 };
const HELD = new Set(['strings', 'horns', 'flute', 'pan', 'clar', 'duduk', 'lead', 'choir', 'oohs', 'warm', 'saws', 'glass']);

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const patOf = (list, lv) => { let p = null; for (const [at, s] of list) if (lv >= at) p = s; return p; };

export class Music {
  constructor(ctx, out, { sync = false } = {}) {
    this.ctx = ctx;
    this.bus = ctx.createGain(); this.bus.gain.value = 0.54;

    // the hall: one mono convolution (a stereo one costs twice as much), made
    // wide again by a short delay on the right channel
    this.verb = ctx.createConvolver();
    this.verb.channelCount = 1; this.verb.channelCountMode = 'explicit';
    this.verb.buffer = this.impulse(2.8, 2.6);
    this.verbIn = ctx.createGain(); this.verbIn.channelCount = 1; this.verbIn.channelCountMode = 'explicit';
    const verbOut = ctx.createGain(); verbOut.gain.value = 0.62;
    const verbHp = ctx.createBiquadFilter(); verbHp.type = 'highpass'; verbHp.frequency.value = 190;
    verbHp.channelCount = 1; verbHp.channelCountMode = 'explicit';
    this.verbIn.connect(verbHp).connect(this.verb).connect(verbOut);
    const wide = ctx.createChannelMerger(2), late = ctx.createDelay(0.1); late.delayTime.value = 0.019;
    verbOut.connect(wide, 0, 0); verbOut.connect(late).connect(wide, 0, 1);
    wide.connect(this.bus);

    // an echo in time with the music (a dotted eighth), darker each time
    this.dly = ctx.createDelay(2);
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    this.dlyIn = ctx.createGain();
    this.dlyIn.connect(this.dly).connect(lp).connect(fb).connect(this.dly);
    const dOut = ctx.createGain(); dOut.gain.value = 0.45;
    lp.connect(dOut); dOut.connect(this.bus); dOut.connect(this.verbIn);

    // gentle glue
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 3200; air.gain.value = 3;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 2.2; comp.attack.value = 0.03; comp.release.value = 0.35;
    this.bus.connect(air).connect(comp).connect(out);

    this.bank = {};                 // instrument -> [{ note, buf, loop }]
    this.asked = new Set();
    this.queue = [];
    this.sync = sync;
    this.rnd = mulberry32(20 + Math.floor(Math.random() * 1e6));

    this.timer = null;
    this.next = 0;                  // when the next sixteenth is due
    this.step = 0;
    this.pieceId = null;
    this.wanted = 'menu';
    this.level = 0; this.target = 0;
    this.lockT0 = null;             // audio time of the beat-0 of the city's tiles (see Sound.beatLock)
    this.key = 0;                   // the major key the music is in, in semitones from C (-5..6): the jingles follow it
  }

  impulse(sec, decay) {
    const ctx = this.ctx, rate = ctx.sampleRate, len = Math.floor(rate * sec);
    const buf = ctx.createBuffer(1, len, rate), d = buf.getChannelData(0), rnd = mulberry32(5);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      lp += (rnd() * 2 - 1 - lp) * (0.5 - 0.38 * t);       // (darker towards the end)
      d[i] = lp * Math.pow(1 - t, decay) * (i < rate * 0.014 ? i / (rate * 0.014) : 1);
    }
    return buf;
  }

  // ---- the instruments ---------------------------------------------------------
  /** have the instruments of a piece made (in the worker, the main ones first) */
  need(id) {
    for (const i of instrumentsOf(id)) {
      if (this.asked.has(i)) continue;
      this.asked.add(i);
      this.bank[i] = [];
      const ns = notesOf(INST[i]);
      // (from the middle out: the notes most played first)
      const mid = ns[ns.length >> 1];
      for (const n of [...ns].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))) this.queue.push([i, n]);
    }
    if (this.sync) { const r = synthKernel(); for (const [i, n] of this.queue) this.store(i, n, r(INST[i], n)); this.queue.length = 0; return; }
    this.pump();
  }
  store(i, note, s) {
    const buf = this.ctx.createBuffer(s.ch.length, s.ch[0].length, s.sr);
    s.ch.forEach((c, k) => buf.copyToChannel(c, k));
    this.bank[i].push({ note, buf, loop: s.loop });
  }
  pump() {
    if (this.busy || !this.queue.length) return;
    if (this.worker === undefined) {
      this.worker = null;
      try {
        const src = `const r=(${synthKernel.toString()})();onmessage=(e)=>{const s=r(e.data[0],e.data[1]);postMessage(s,s.ch.map((c)=>c.buffer));};`;
        const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        const w = new Worker(url);
        const lost = () => { this.worker = null; this.busy = false; if (this.job) { this.queue.unshift(this.job); this.job = null; } this.pump(); };
        w.onmessage = (e) => { const [i, n] = this.job; this.job = null; this.busy = false; try { this.store(i, n, e.data); } catch (err) { /* without this note */ } this.pump(); };
        w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); lost(); };
        this.worker = w;
      } catch (e) { /* no workers here: a note at a time between the frames */ }
    }
    const job = this.queue.shift();
    this.busy = true;
    if (this.worker) { this.job = job; this.worker.postMessage([INST[job[0]], job[1]]); return; }
    setTimeout(() => {
      this.kernel = this.kernel || synthKernel();
      try { this.store(job[0], job[1], this.kernel(INST[job[0]], job[1])); } catch (e) { /* without this note */ }
      this.busy = false; this.pump();
    }, 40);
  }
  // enough of a piece's instruments to begin it
  ready(id) {
    const p = PIECES[id];
    return [p.pad.i, p.keys.i, p.leads[0]].every((i) => (this.bank[i] || []).length >= 3);
  }

  // ---- from outside --------------------------------------------------------------
  setPiece(id) {
    if (!PIECES[id]) return;
    if (id !== this.wanted) this.swellDue = false;
    this.wanted = id;
    this.need(id);
  }
  /** how far up the climb is (0..1) */
  setLevel(x) { this.target = clamp(x || 0, 0, 1); }
  /** a new part of the map: the music swells into its next bar */
  zoneUp() { this.swellDue = true; }

  start() {
    this.need(this.wanted);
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
    // (its instruments are not ready yet: wait, at most a few seconds)
    if (this.pieceId === null && !this.ready(this.wanted)) {
      this.waitT = this.waitT || now;
      if (now - this.waitT < 6) { this.next = now + 0.1; return; }
    }
    let n = 0;
    while (this.next < now + LOOKAHEAD && n++ < 600) this.advance(this.next < now - LATE);
  }

  // ---- the flow ------------------------------------------------------------------
  // one sixteenth: change the piece or the bar where due, play what falls on it
  // (unless it is already too late for it) and move on
  advance(late) {
    if (this.pieceId === null) this.open(this.wanted);
    // another piece: at the next beat, the old one fading under the new
    else if (this.wanted !== this.pieceId && this.step % 4 === 0 && this.ready(this.wanted)) this.open(this.wanted);
    const p = this.piece, s16 = 60 / p.bpm / 4;
    // locked to the city's beat: snap the next step onto the nearest sixteenth of
    // the tiles' grid (a shift of at most half of one) and to its place in the bar
    if (p.lock && this.lockT0 != null && !late) {
      const pos = (this.next - this.lockT0) / s16, k = Math.round(pos), err = (pos - k) * s16;
      if (Math.abs(err) > 0.015 && this.next - err > this.ctx.currentTime + 0.01) this.next -= err;
      const want = ((k % 16) + 16) % 16;
      if (this.step !== want) { if (want < this.step && this.step !== 0) this.nextBar(); this.step = want; }
    }
    if (!late) { try { this.play(this.step, this.next + (this.step % 2 ? (p.swing || 0) * s16 : 0), s16); } catch (e) { /* skip the step */ } }
    this.next += s16;
    if (++this.step >= p.steps) { this.step = 0; this.nextBar(); }
  }

  open(id) {
    const c = this.ctx, t = Math.max(this.next, c.currentTime);
    // the old piece's lines fade together and are let go
    const old = this.group;
    if (old) {
      for (const g of [old.dry, old.verb, old.dly]) { g.gain.setValueAtTime(1, t); g.gain.linearRampToValueAtTime(0, t + 1.1); }
      const gone = () => { for (const g of [old.dry, old.verb, old.dly]) g.disconnect(); };
      if (!this.sync) setTimeout(gone, (t - c.currentTime + 1.4) * 1000);
    }
    const mk = (to) => { const g = c.createGain(); g.connect(to); return g; };
    this.group = { dry: mk(this.bus), verb: mk(this.verbIn), dly: mk(this.dlyIn) };
    this.chans = {};
    this.pieceId = id;
    this.piece = readPiece(id);
    this.dly.delayTime.setValueAtTime(clamp(0.75 * 60 / this.piece.bpm, 0.1, 1.9), t);
    this.step = 0;
    this.form = 0; this.barIn = 0; this.tunes = 0; this.round = 0;
    this.level = id === 'menu' ? 0 : this.target;
    this.menuBars = 0;
    this.prevPad = this.prevCtr = null;
    this.section(FORM[0]);
    this.bar();
  }
  // the next eight bars (or the opening four): what is played in them and by whom
  section(k) {
    const p = this.piece, lv = this.level;
    this.sec = k;
    this.fin = !p.menu && lv >= FINALE;
    this.shift = lv >= LIFT && !p.menu ? p.lift || 0 : 0;
    const part = k === 'B' || k === 'b' ? 'B' : 'A';
    this.bars = p.parts[(this.fin ? 't' : '') + part];
    if (this.fin) this.shift += p.fin;
    this.len = k === 'i' ? 4 : 8;
    this.tune = k === 'A' || k === 'B';
    this.rest = !this.tune; this.low = false;
    const tonic = this.fin ? 2 + this.shift : p.tonic + this.shift;
    this.key = ((tonic % 12) + 12 + 5) % 12 - 5;
    if (this.tune) {
      const L = this.fin && p.leads.length > 2 ? p.leads.slice(-3) : p.leads;
      this.who = L[this.tunes++ % L.length];
      // the octave that suits the player
      let lo = 200, hi = 0;
      for (const b of this.bars) for (const n of b.mel) { lo = Math.min(lo, n.n); hi = Math.max(hi, n.n); }
      const reg = REG[this.who] || [60, 86];
      let best = 0, bc = 1e9;
      for (const o of [-24, -12, 0, 12, 24]) {
        const a = lo + this.shift + o, b = hi + this.shift + o, cost = Math.max(0, reg[0] - a) * 1.4 + Math.max(0, b - reg[1]) + Math.abs((a + b) / 2 - (reg[0] + reg[1]) / 2) * 0.1;
        if (cost < bc) { bc = cost; best = o; }
      }
      this.oct = best;
      this.low = (lo + hi) / 2 + this.shift + best < 73;
      this.both = lv >= 0.66 && this.round + (k === 'B' ? 1 : 0) > 0;
    }
  }
  nextBar() {
    // the level follows the climb without a jump: up a little each bar, down sooner
    const p = this.piece;
    if (p.menu) this.level = Math.min(0.6, ++this.menuBars / 75);
    else this.level += clamp(this.target - this.level, -0.12, 0.05);
    if (++this.barIn >= this.len) {
      this.barIn = 0;
      if (++this.form >= FORM.length) { this.form = 1; this.round++; }
      this.section(FORM[this.form]);
    }
    this.bar();
  }
  // a new bar: its tune with small liberties, its chords laid out
  bar() {
    const b = this.bars[this.barIn];
    this.cur = b;
    this.mel = this.tune ? this.vary(b.mel) : [];
    this.due = 0;                    // the next chord of the bar to lay
  }
  // the second time round the tune is not played quite the same
  vary(mel) {
    if (this.round === 0 && this.form < 4) return mel;
    const out = mel.map((n) => ({ ...n })), r = this.rnd;
    if (out.length > 3 && r() < 0.3) {                    // a short weak note left out, the one before it held
      const i = 1 + Math.floor(r() * (out.length - 1));
      if (out[i].len <= 2 && out[i].s % 4 !== 0) { out[i - 1].len += out[i].len; out.splice(i, 1); }
    }
    return out;
  }

  // The chord under the tune. A long note of the tune takes away its close
  // neighbours: one a semitone below it (heard as a rub even octaves apart), and
  // for the lines in its own register also the one a semitone above.
  under(ch, from, to) {
    const long = this.mel.filter((n) => n.len >= 3 && n.s < to && n.s + n.len > from).map((n) => n.n % 12);
    const cut = (d) => (x) => !long.includes((x + d + 12) % 12);
    const keep = (a, b) => (b.length >= 2 ? b : a);
    const pcs = keep(ch.pcs, ch.pcs.filter(cut(1))), near = keep(pcs, pcs.filter(cut(-1)));
    return [{ ...ch, pcs }, { ...ch, pcs: near }];
  }

  // the notes of a chord from lo up, close together, moving as little as can be from the last ones
  voice(ch, lo, prev, count = 4) {
    let pcs = ch.pcs.map((x) => (x + this.shift + 120) % 12);
    if (pcs.length > count) pcs = pcs.filter((_, i) => i !== 0 || ch.bass !== ch.root).filter((_, i, a) => a.length <= count || i !== (a.length === pcs.length ? 2 : 1)).slice(0, count);
    let best = null, bc = 1e9;
    for (let base = lo - 4; base < lo + 9; base++) {
      if (!pcs.includes(((base % 12) + 12) % 12)) continue;
      const v = pcs.map((x) => base + ((x - base) % 12 + 12) % 12).sort((a, b) => a - b);
      for (const k = v.length; v.length < count;) v.push(v[v.length - k] + 12);
      let cost = Math.abs(base - lo) * 0.4;
      for (let i = 1; i < v.length; i++) if (v[i] - v[i - 1] === 1) cost += 5;     // (no two notes side by side)
      if (prev) for (let i = 0; i < v.length; i++) cost += Math.abs(v[i] - (prev[i] ?? v[i])) * 0.8;
      if (cost < bc) { bc = cost; best = v; }
    }
    return best;
  }
  // the notes of a chord going up from lo, as many as a pattern asks for
  ladder(ch, lo) {
    const out = [], pcs = ch.pcs.slice(0, 4).map((x) => (x + this.shift + 120) % 12);
    for (let n = lo; out.length < 10 && n < lo + 40; n++) if (pcs.includes(n % 12)) out.push(n);
    return out;
  }

  play(s, t, s16) {
    const p = this.piece, lv = this.level, b = this.cur;
    // a chord begins
    while (this.due < b.ch.length && b.ch[this.due].at <= s) {
      const c = b.ch[this.due++];
      [this.ch, this.chN] = this.under(c.chord, c.at, c.at + c.len);
      this.chord(t, (c.at + c.len - s) * s16, lv);
    }
    const rest = this.rest, hum = p.lock ? 0 : 0.006;

    // chords on the keys, and the figure over them
    const kp = patOf(p.keys.p, lv), kc = kp && kp[s];
    if (kc && kc !== '.') {
      const v = p.keys.v * (s === 0 ? 0.5 : 0.4) * (rest ? 1.1 : 1);
      if (kc === 'c' || kc === 's') this.keyN.forEach((n, i) => this.note('keys', p.keys.i, n, t + (kc === 'c' ? i * 0.014 : 0), kc === 'c' ? s16 * 7 : s16 * 1.6, v * (kc === 'c' ? 0.62 : 0.5)));
      else this.note('keys', p.keys.i, this.keyL[+kc] ?? this.keyL[0], t + this.rnd() * hum, s16 * 5, v * (0.9 + this.rnd() * 0.2));
    }
    const ap = patOf(p.arp.p, lv), ac = ap && ap[s];
    if (ac && ac !== '.') this.note('arp', p.arp.i, this.arpL[+ac] ?? this.arpL[0], t + this.rnd() * hum, s16 * 3, p.arp.v * (s % 4 === 0 ? 0.42 : 0.33) * (rest ? 1.25 : 1) * (0.9 + this.rnd() * 0.2));
    // the bass
    const bp = patOf(p.bass.p, lv), bc = bp && bp[s];
    if (bc && bc !== '.') {
      let e = s + 1; while (e < p.steps && bp[e] === '.') e++;
      const r = this.bassN, n = bc === '8' ? r + 12 : bc === '5' ? this.fifth : r;
      this.note('bass', p.bass.i, n, t, (e - s) * s16 * 0.95, p.bass.v * (bc === 'R' ? 0.4 : 0.32));
    }

    // the tune, and from some height on a second voice under it
    for (const n of this.mel) {
      if (n.s !== s) continue;
      const m = n.n + this.shift + this.oct, dur = n.len * s16, held = HELD.has(this.who);
      const v = TUNE[this.who] * (0.44 + 0.1 * lv + (s % 8 === 0 ? 0.03 : 0)) * (0.95 + this.rnd() * 0.1);
      this.note('lead', this.who, m, t + this.rnd() * hum, held ? dur * 0.98 : dur + 0.5, v);
      if (this.both && n.len >= 3) {
        const u = this.second(m);
        if (u) this.note('harm', p.harm, u, t, HELD.has(p.harm) ? dur : dur + 0.4, (TUNE[p.harm] || 0.8) * 0.24);
      }
      if (this.fin && held && n.len >= 2) this.note('harm', 'strings', m - 12, t, dur, 0.22);
    }
    // without the tune: now and then a few high notes of the chord
    if (rest && this.sec !== 'i' && lv >= p.bells.at && s === 8 && this.barIn % 2 === 1) {
      const up = this.rnd() < 0.6, k = Math.floor(this.rnd() * 3);
      for (let i = 0; i < 3; i++) this.note('bells', p.bells.i, this.bellL[k + (up ? i : 2 - i)], t + i * s16 * 2, 1.6, p.bells.v * (0.5 - i * 0.08));
    }

    // the drums: fewer where the tune is away
    const thin = this.sec === 'i' ? 0.55 : rest ? 0.7 : 1;
    for (const [i, v, list] of p.kit) {
      const dp = patOf(list, this.sec === 'i' ? lv - 0.1 : rest ? Math.min(lv, 0.5) : lv), d = dp && dp[s];
      if (d && d !== '.') this.note(i === 'shaker' || i === 'hat' || i === 'open' || i === 'tamb' ? 'high' : 'drum', i, 60, t, 3, v * thin * (+d / 9) * (0.92 + this.rnd() * 0.16));
    }
    // the last bar of a section leads into the next; a cymbal swells into a new
    // part of the map and into the bigger sections
    const last = this.barIn === this.len - 1;
    if (p.kit.length && last) {
      if (s === 0 && ((lv > 0.34 && rest) || lv >= FINALE || this.swellDue)) { this.swellDue = false; this.note('drum', 'swell', 60, t + p.steps * s16 - 2.2, 4, 0.16 + 0.1 * lv); }
      const left = p.steps - s;
      if (lv > 0.44 && (left === 4 || left === 2 || (left === 1 && lv > 0.7))) this.note('drum', 'tom', left === 4 ? 64 : left === 2 ? 61 : 59, t, 1, 0.3);
    } else if (this.swellDue && s === 0 && p.kit.length) { this.swellDue = false; this.note('drum', 'swell', 60, Math.max(t, t + p.steps * s16 - 2.2), 4, 0.2); }
    if (p.kit.length && s === 0 && this.barIn === 0 && this.tune && lv > 0.6) this.note('high', 'crash', 60, t, 3, 0.14);
  }

  // what sounds through a chord: the pad, the voices over it, a line in the strings
  chord(t, dur, lv) {
    const p = this.piece, ch = this.low ? this.chN : this.ch;     // (a tune in the middle: the chords make room above it too)
    const lo = p.pad.lo || 55;
    const v = this.voice(ch, lo, this.prevPad);
    this.prevPad = v;
    const grow = 0.72 + 0.4 * lv;
    for (const n of v) this.note('pad', p.pad.i, n, t, dur, p.pad.v * 0.22 * grow);
    if (lv >= p.pad2.at) { const k = clamp((lv - p.pad2.at) / 0.12, 0.35, 1); const near = this.chN.pcs.map((x) => (x + this.shift + 120) % 12); for (const n of v.slice(1)) if (near.includes(n % 12)) this.note('pad2', p.pad2.i, n + 12, t, dur, p.pad2.v * 0.15 * k * grow); }
    // the bass between C1 and B2, never too low for a phone to say
    this.bassN = 36 + (ch.bass + this.shift + 120) % 12; if (this.bassN < 38) this.bassN += 12;
    const five = (ch.root + 7 + this.shift + 120) % 12, x = 36 + five; this.fifth = ch.pcs.includes((ch.root + 7) % 12) ? (Math.abs(x + 12 - this.bassN) < Math.abs(x - this.bassN) ? x + 12 : x) : this.bassN;
    this.keyL = this.ladder(ch, p.keys.lo); this.keyN = this.voice(ch, p.keys.lo + 2, this.keyN && this.keyN.length === 4 ? this.keyN : null);
    this.arpL = this.ladder(this.chN, p.arp.lo);
    this.bellL = this.ladder(this.chN, 78);
    // the strings' own line: a note of the chord a step or so from the last one
    if (lv >= p.ctr.at && !(this.tune && this.who === 'strings')) {
      const c = this.ladder(this.chN, 64).filter((n) => n < 80), from = this.prevCtr || 69;
      let best = c[0], bc = 1e9;
      for (const n of c) { const d = Math.abs(n - from), cost = (d === 0 ? 1.6 : d) + Math.abs(n - 71) * 0.25; if (cost < bc) { bc = cost; best = n; } }
      this.prevCtr = best;
      const k = clamp((lv - p.ctr.at) / 0.15, 0.4, 1);
      this.note('ctr', p.ctr.i, best, t, dur, p.ctr.v * 0.24 * k);
      if (lv > 0.74) this.note('ctr', p.ctr.i, best + 12, t, dur, p.ctr.v * 0.13 * k);
    }
  }
  // the second voice: the nearest note of the chord a third to a sixth below
  second(m) {
    const pcs = this.chN.pcs.map((x) => (x + this.shift + 120) % 12);
    for (let d = 3; d <= 9; d++) if (pcs.includes((m - d + 120) % 12) && !pcs.includes((m - d + 119) % 12)) return m - d;
    return 0;
  }

  // ---- sound ------------------------------------------------------------------------
  // a channel: its place left to right, how bright it is, how much of it goes to
  // the hall and the echo; made on first use, one set for each piece
  chan(name) {
    let g = this.chans[name];
    if (g) return g;
    const C = CHANNELS[name], c = this.ctx;
    g = c.createGain();
    let out = g;
    if (C.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = C.lp[0] + (C.lp[1] - C.lp[0]) * this.level; f.Q.value = 0.4; try { f.frequency.automationRate = 'k-rate'; } catch (e) { /* older WebViews */ } out.connect(f); out = f; }
    if (C.pan && c.createStereoPanner) { const q = c.createStereoPanner(); q.pan.value = C.pan; out.connect(q); out = q; }
    for (const [k, v] of [['dry', C.dry], ['verb', C.verb], ['dly', C.dly]]) if (v) { const s = c.createGain(); s.gain.value = v; out.connect(s).connect(this.group[k]); }
    return (this.chans[name] = g);
  }
  note(name, inst, midi, t, dur, vol) {
    const set = this.bank[inst];
    if (!set || !set.length || !(vol > 0.002) || midi == null) return;
    let b = set[0];
    for (const x of set) if (Math.abs(x.note - midi) < Math.abs(b.note - midi)) b = x;
    if (Math.abs(b.note - midi) > 16) return;              // (its sample is still being made)
    const c = this.ctx, now = c.currentTime;
    let from = 0;
    if (t < now) { from = Math.min(0.5, now - t); t = now; }
    const s = c.createBufferSource(), g = c.createGain(), e = CHANNELS[name], held = HELD.has(inst);
    s.buffer = b.buf;
    const rate = Math.pow(2, (midi - b.note) / 12);
    if (rate !== 1) s.playbackRate.value = rate;
    s.connect(g).connect(this.chan(name));
    const a = b.loop ? Math.min(e.a, dur * 0.4) : 0, r = held ? e.r : 0.16;
    let end = t + dur;
    if (b.loop) { s.loop = true; from = this.rnd() * b.buf.duration; } else end = Math.min(end, t + b.buf.duration / rate - from);
    if (a) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); } else g.gain.setValueAtTime(vol, t);
    if (b.loop || t + dur < end + 0.01) {
      g.gain.setValueAtTime(vol, Math.max(t + a, end)); g.gain.linearRampToValueAtTime(0, Math.max(t + a, end) + r);
      s.start(t, from); s.stop(Math.max(t + a, end) + r + 0.02);
    } else s.start(t, from);
  }
}

// a, r: how a held sound comes and goes; lp: its brightness at the start and at the top
const CHANNELS = {
  pad: { dry: 0.8, verb: 0.55, a: 0.7, r: 0.9, lp: [2000, 7500] },
  pad2: { dry: 0.7, verb: 0.75, a: 0.8, r: 1.0, lp: [3000, 8000] },
  keys: { dry: 0.9, verb: 0.34, dly: 0.05, a: 0.02, r: 0.2, pan: -0.14 },
  arp: { dry: 0.75, verb: 0.42, dly: 0.24, a: 0.02, r: 0.2, pan: 0.24, lp: [3500, 11000] },
  bass: { dry: 1, verb: 0.03, a: 0.01, r: 0.12 },
  lead: { dry: 0.95, verb: 0.5, dly: 0.16, a: 0.09, r: 0.22 },
  harm: { dry: 0.7, verb: 0.55, dly: 0.08, a: 0.16, r: 0.3, pan: 0.18 },
  ctr: { dry: 0.75, verb: 0.65, a: 0.5, r: 0.7, pan: -0.2 },
  bells: { dry: 0.55, verb: 0.85, dly: 0.34, a: 0.02, r: 0.3, pan: 0.3 },
  drum: { dry: 0.9, verb: 0.14, a: 0, r: 0.05 },
  high: { dry: 1.9, verb: 0.24, a: 0, r: 0.05, pan: -0.16 },
};
