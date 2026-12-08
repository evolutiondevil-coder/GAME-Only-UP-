// „НЕБЕСЕН ПЪТ“ — звукът на небето. Всичко е синтезирано (без файлове) върху
// общия Sound от audio.js: тук са само слоевете, които тази карта добавя.
//   • вятър, който расте с височината (два слоя шум, бавно „диша“);
//   • скърцане на въжета, когато си близо до нещо, което виси или се люлее;
//   • бръмчене на витлата на дирижабъла (по-силно, колкото си по-близо);
//   • „въздишка“ при влизане в термик и радиосигнал при намерена сонда;
//   • бурята (зона 3): дъжд, гръмотевици (близки и далечни), пукот на искри
//     преди мълния, свистене на порив и предупредителен вой преди него;
//   • над бурята (зона 4) вятърът почти утихва — тишина и слънце.
import { SKY } from './skyConfig.js';

const CREAKY = new Set(['sway', 'bob', 'pendulum', 'mover', 'elevator', 'crumble']);

export class SkyAudio {
  constructor(sound, level) {
    this.s = sound;
    this.ready = false;
    this.creakT = 2 + Math.random() * 3;
    this.gustK = 0;
    // нещата, които скърцат: люлеещи се, висящи и движещи се платформи
    this.creaky = level.colliders.filter((c) => c.solid !== false && (CREAKY.has(c.kind) || c.type === 'bridge' || c.type === 'drop'));
  }

  init() {
    const s = this.s, ctx = s.ctx;
    // вятърът: нисък тътен и по-висок свистящ слой
    const low = s.loop('lowpass', 300, 0.6);
    const high = s.loop('bandpass', 1050, 0.55);
    this.lowG = low.g; this.highG = high.g;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lg = ctx.createGain(); lg.gain.value = 380;
    lfo.connect(lg).connect(high.fl.frequency); lfo.start();
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.053;
    const lg2 = ctx.createGain(); lg2.gain.value = 90;
    lfo2.connect(lg2).connect(low.fl.frequency); lfo2.start();
    // витлата: две ниски хармоники през нискочестотен филтър, пулсиращи с лопатките
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 240; fl.Q.value = 0.8;
    const am = ctx.createGain(); am.gain.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0;
    for (const [f, v] of [[41, 1], [82, 0.5]]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const og = ctx.createGain(); og.gain.value = v;
      o.connect(og).connect(fl); o.start();
    }
    const blade = ctx.createOscillator(); blade.frequency.value = 7.5;
    const bg = ctx.createGain(); bg.gain.value = 0.3;
    blade.connect(bg).connect(am.gain); blade.start();
    fl.connect(am).connect(g).connect(s.sfx);
    this.propG = g;
    // дъждът: шум през горен филтър (капките) и малко по-нисък слой (плясъкът)
    const rain = s.loop('highpass', 2600, 0.4);
    const splash = s.loop('bandpass', 900, 0.7);
    this.rainG = rain.g; this.splashG = splash.g;
    this.ready = true;
  }

  // on: колко се чува (1 в играта, по-тихо в менюто, 0 — нищо)
  update(dt, f, on, ground, propDist) {
    const s = this.s;
    if (!s.ctx) return;
    if (!this.ready) { if (on <= 0) return; this.init(); }
    const amb = s.ambOn ? on : 0;
    const S = SKY.SOUND;
    let w = Math.min(S.WIND_MAX, S.WIND_BASE + Math.max(0, f.y) * S.WIND_PER_M) * amb;
    // над бурята: тишина (вятърът почти изчезва); в стратосферата — малко по-силен, тънък
    const top = SKY.STORM.TOP, y = f.y;
    const quiet = y < top ? 1 : y < top + 25 ? 1 - (1 - S.QUIET) * (y - top) / 25 : y < SKY.ZONES[4].y0 ? S.QUIET : S.QUIET + 0.2;
    w *= quiet;
    // в бурята — по-силен; поривът го надува още
    const inStorm = y > SKY.STORM.BASE - 4 && y < top;
    if (inStorm) w *= 1.25 + this.gustK * 0.9;
    s.glide(this.lowG.gain, w * 0.5, 0.8);
    s.glide(this.highG.gain, w * 0.35, 0.8);
    // дъждът: само в бурята; приглушен под нея (чува се отгоре)
    const rain = inStorm ? 1 : y > SKY.STORM.BASE - 40 && y < top ? (y - (SKY.STORM.BASE - 40)) / 36 : 0;
    s.glide(this.rainG.gain, amb * rain * S.RAIN, 0.9);
    s.glide(this.splashG.gain, amb * rain * S.RAIN * 0.45, 0.9);
    this.gustK = Math.max(0, this.gustK - dt * 0.6);
    const pk = Math.max(0, 1 - propDist / 70);
    s.glide(this.propG.gain, amb * pk * pk * 0.07, 0.5);
    // скърцане: от време на време, ако наблизо има нещо висящо
    this.creakT -= dt;
    if (this.creakT > 0 || amb <= 0 || !s.sfxOn) return;
    const [a, b] = S.CREAK_EVERY;
    const onIt = ground && this.creaky.includes(ground);
    this.creakT = (a + Math.random() * (b - a)) * (onIt ? 0.45 : 1);
    let best = Infinity;
    for (const c of this.creaky) {
      const d = Math.hypot(c.x - f.x, c.y - f.y, c.z - f.z);
      if (d < best) best = d;
    }
    if (best > S.CREAK_NEAR) return;
    this.creak(amb * (1 - best / S.CREAK_NEAR) * (onIt ? 1 : 0.7));
  }

  // въже под товар: бързи, леко падащи пращения през тесен филтър (като дърво)
  creak(v) {
    const s = this.s;
    const n = 7 + Math.floor(Math.random() * 7), f = 520 + Math.random() * 420;
    for (let i = 0; i < n; i++) s.noiseHit(f * (1 - i * 0.012), 11, 0.035, 0.05 * v * (0.6 + 0.4 * Math.sin((i / n) * Math.PI)), i * (0.026 + Math.random() * 0.01));
  }

  // гръмотевица: d — разстояние (0 близо … 3 далеч); далечната е по-ниска и по-късна
  thunder(d, v = 1) {
    const s = this.s, ctx = s.ctx;
    if (!ctx || !s.sfxOn) return;
    const t = ctx.currentTime + Math.min(2.5, d * 0.7);
    const len = 2.2 + d * 0.8, vol = 0.32 * v / (1 + d * 0.9);
    // тътенът: дълъг шум през нисък филтър, на няколко вълни
    const src = ctx.createBufferSource(); src.buffer = s.noise; src.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = d < 0.6 ? 420 : 180; fl.Q.value = 0.5;
    fl.frequency.setTargetAtTime(90, t + 0.15, len * 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (d < 0.6 ? 0.02 : 0.25));
    for (let i = 1; i < 4; i++) g.gain.setTargetAtTime(vol * (0.75 - i * 0.15) * (0.6 + Math.random() * 0.4), t + i * len * 0.18, 0.12);
    g.gain.setTargetAtTime(0.0001, t + len * 0.6, len * 0.18);
    src.connect(fl).connect(g).connect(s.sfx);
    src.start(t, Math.random()); src.stop(t + len + 0.1);
    // близката има и рязък пукот в началото
    if (d < 0.6) { s.noiseHit(2400, 0.6, 0.25, 0.22 * v, Math.max(0, t - ctx.currentTime)); s.noiseHit(700, 0.8, 0.5, 0.18 * v, Math.max(0, t - ctx.currentTime) + 0.03); }
  }

  // искрите по гръмоотвода преди удара: пращене, което се сгъстява
  crackle(v = 1) {
    const s = this.s;
    if (!s.ctx || !s.sfxOn) return;
    for (let i = 0; i < 22; i++) {
      const k = i / 22;
      s.noiseHit(3000 + Math.random() * 3000, 4, 0.02 + Math.random() * 0.02, 0.05 * v * (0.4 + k), k * k * 1.35 + Math.random() * 0.03);
    }
    s.tone('sawtooth', 120, 120, 1.4, 0.012 * v, 0);
  }

  // предупреждение за порив: вой, който се надига (1 с преди него)
  gustWarn() {
    const s = this.s;
    if (!s.ctx || !s.sfxOn) return;
    s.tone('sine', 380, 760, 1.0, 0.025);
    s.noiseHit(900, 1.2, 1.1, 0.05, 0.1);
  }

  // самият порив: силно свистене
  gust() {
    const s = this.s;
    if (!s.ctx) return;
    this.gustK = 1;
    if (s.sfxOn) s.noiseHit(650, 0.8, 1.4, 0.16);
  }

  // перка те блъсна: метален удар
  fanHit() {
    const s = this.s;
    if (!s.ctx || !s.sfxOn) return;
    s.tone('square', 220, 90, 0.18, 0.08);
    s.noiseHit(1800, 2, 0.15, 0.2);
    s.tone('triangle', 880, 860, 0.4, 0.05, 0.02);
  }

  // термикът: топлият въздух те подема
  thermal() {
    const s = this.s;
    if (!s.ctx) return;
    s.noiseHit(500, 0.6, 1.1, 0.12);
    s.tone('sine', 180, 360, 1.0, 0.05);
  }

  // намерена сонда: кратки радиосигнали и мек акорд
  probe() {
    const s = this.s;
    if (!s.ctx) return;
    for (let i = 0; i < 3; i++) s.tone('square', 1320, 1320, 0.05, 0.025, i * 0.11);
    [72, 79, 84].forEach((n, i) => s.tone('sine', 440 * Math.pow(2, (n - 69) / 12), 440 * Math.pow(2, (n - 69) / 12), 0.6, 0.08, 0.36 + i * 0.07));
  }
}
