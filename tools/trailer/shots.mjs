// The trailer, shot by shot. 60 seconds at 128 beats a minute: 128 beats, and every cut on one.
//   beats: how long; rate: how fast time goes (a number, or [[0..1, rate], ...]); step: where on the way it begins
//   cam.keys: [0..1, right, up, ahead, look right, look up, look ahead, field, tilt], from the hero, in the way it goes
export const BPM = 128, FPS = 60, BEAT = 60 / BPM;
export const SHOTS = [
  // ---- a quiet beginning
  { id: 'sea', map: 'peak', beats: 8, step: 17, act: 'stand', hero: 'alex', look: { back: 'cape' }, rate: 1, cam: { keys: [[0, 0.9, 0.7, -2.6, 0, 1.2, 6, 48], [1, -1.6, 4.6, -9, 0, 3.4, 12, 54]], shake: 0.05, shakeV: 0.5 } },
  { id: 'feet', map: 'tower', world: 'neon', beats: 4, step: 86, back: 0.9, hero: 'alex', look: { back: 'cape', trail: 'spark' }, rate: [[0, 0.5], [0.5, 0.35], [1, 0.9]], cam: { keys: [[0, 1.0, 0.25, 0.7, 0, 0.35, 0.1, 46], [1, 1.5, 0.35, -1.3, 0, 1.0, 1.2, 60]], shake: 0.02 } },
  { id: 'leap', map: 'tower', world: 'neon', beats: 4, step: 186, pre: 0.2, hero: 'alex', look: { back: 'cape', trail: 'neon' }, rate: 0.75, cam: { keys: [[0, 2.4, -0.2, 2.4, 0, 1.2, 0, 56], [1, -1.8, 0.1, 3.4, 0, 1.4, 0, 64]] } },
  // ---- it builds
  { id: 'river', map: 'river', beats: 4, step: 510, pre: 0.3, hero: 'mira', look: { trail: 'petals' }, rate: 1.15, cam: { keys: [[0, 4.4, 0.9, 1.2, 0, 1.1, 1, 60], [1, 3.4, 1.7, -4.6, 0, 1.1, 3, 66]] } },
  { id: 'town', map: 'town', beats: 3, step: 300, pre: 0.3, hero: 'sheriff', rate: 1.1, cam: { keys: [[0, -1.8, 0.4, -2.8, 0.2, 1.2, 1.5, 58], [1, -2.2, 1.0, -2.2, 0.3, 1.2, 2.5, 64]] } },
  { id: 'house', map: 'house', beats: 3, step: 592, pre: 0.3, hero: 'fox', look: { trail: 'stars' }, rate: 1.1, cam: { keys: [[0, 2.6, 0.6, -2.4, 0, 0.6, 1.2, 58], [1, 2.0, 1.4, 2.4, 0, 0.6, 0.4, 62]] } },
  { id: 'gym', map: 'gym', beats: 3, step: 265, pre: 0.3, hero: 'ivo', rate: 1.15, cam: { keys: [[0, -3.4, 0.7, 2.0, 0, 1.1, 0.4, 60], [1, -3.0, 1.5, -2.6, 0, 1.1, 1.6, 64]] } },
  { id: 'hush', map: 'station', beats: 3, step: 570, pre: 0.25, hero: 'orbit', rate: [[0, 0.8], [0.4, 0.4], [1, 0.3]], cam: { keys: [[0, 1.9, 0.5, -2.7, -0.3, 1.1, 3, 58], [1, 0.9, 0.2, -3.0, -0.4, 1.5, 3, 66, 5]] } },
  // ---- the drop: the worlds
  { id: 'fair', map: 'fair', beats: 4, step: 333, pre: 0.3, hero: 'squirrel', look: { trail: 'neon', land: 'confetti' }, rate: 1.2, cam: { keys: [[0, 1.3, 0.45, 1.7, 0, 0.5, 0, 60], [0.5, 1.5, 0.35, 1.1, 0, 0.6, 0, 66], [1, -1.2, 1.0, -1.9, 0, 0.6, 1.6, 72]], hits: [[0.3, 1]] } },
  { id: 'market', map: 'market', beats: 3, step: 184, pre: 0.3, hero: 'pincho', look: { hat: 'chef', land: 'stars' }, rate: 1.15, cam: { keys: [[0, 1.3, 0.35, 1.9, 0, 0.45, 0, 60], [1, -1.2, 0.9, 1.8, 0, 0.45, -0.3, 66]] } },
  { id: 'book', map: 'book', beats: 3, step: 799, pre: 0.3, hero: 'panther', look: { trail: 'stars' }, rate: 1.2, cam: { keys: [[0, 2.0, 0.5, 1.2, 0, 0.6, 0.2, 60], [1, 1.2, 1.0, -2.4, 0, 0.7, 2.0, 70]] } },
  { id: 'station', map: 'station', beats: 3, step: 827, pre: 0.3, hero: 'orbit', look: { trail: 'comet' }, rate: 1.25, cam: { keys: [[0, -2.2, 0.4, 2.6, 0, 1.1, 0, 62], [1, 1.9, 0.8, 2.4, 0, 1.1, 0, 68]] } },
  { id: 'jungle', map: 'jungle', beats: 3, step: 89, pre: 0.3, hero: 'frog', look: { land: 'splash' }, rate: 1.15, soft: 0.16, cam: { keys: [[0, 1.7, 0.3, 1.5, 0, 0.45, 0, 60], [1, 1.5, 0.9, -2.0, 0, 0.5, 1.6, 68]] } },
  { id: 'volcano', map: 'volcano', beats: 4, step: 443, pre: 0.3, hero: 'dragon', look: { trail: 'fire', land: 'lava' }, rate: 1.15, cam: { keys: [[0, -1.6, 0.4, 1.9, 0, 0.55, 0, 60], [1, -1.9, 1.3, -2.4, 0.3, 0.7, 2, 70]] } },
  { id: 'city', map: 'city', world: 'neon', beats: 4, step: 685, pre: 0.3, hero: 'spark', look: { trail: 'lightning', land: 'shock' }, rate: 1.2, cam: { keys: [[0, -1.8, 0.5, 3.0, 0, 1.1, 0, 60], [0.55, 2.0, 0.7, 2.2, 0, 1.1, 0, 66], [1, 2.4, 1.6, -3.0, 0, 1.1, 2.4, 74]] } },
  { id: 'sky', map: 'sky', beats: 4, step: 134, pre: 0.3, hero: 'mira', look: { back: 'angel', trail: 'bubble' }, rate: 1.1, cam: { keys: [[0, 2.8, 0.2, 1.6, 0, 1.1, 0.2, 58], [1, 2.4, 1.8, -3.2, 0, 1.2, 2.4, 68]] } },
  { id: 'peak', map: 'peak', beats: 4, step: 1567, pre: 0.3, hero: 'alex', look: { hat: 'beanie', trail: 'snow' }, rate: 1.15, cam: { keys: [[0, -3.0, 0.5, 2.6, 0, 1.1, 0, 62], [1, -2.4, 2.4, -4.8, 0, 1.0, 4, 70]] } },
  // ---- what there is to do
  { id: 'jump', map: 'peak', beats: 4, step: 27, pre: 0.3, hero: 'mira', look: { trail: 'rainbow', land: 'confetti' }, rate: [[0, 1.3], [0.5, 1], [1, 0.8]], cam: { keys: [[0, 2.4, 0.3, -2.8, 0, 1.2, 1, 62], [1, 1.9, -0.2, -3.2, 0, 1.5, 2, 70]] } },
  { id: 'swing', map: 'jungle', beats: 4, step: 302, pre: 0.35, hero: 'ivo', look: { trail: 'leaves' }, rate: 1.15, cam: { keys: [[0, -3.6, 0.6, 2.4, 0, 1.4, 0, 60], [1, 3.0, 0.4, 3.6, 0, 1.4, 0, 68]] } },
  { id: 'zip', map: 'fair', beats: 4, step: 211, pre: 0.45, hero: 'spark', look: { trail: 'hearts' }, rate: 1.2, cam: { keys: [[0, 2.4, 0.8, 2.6, 0, 1.4, 0, 62], [1, -2.0, 0.1, 3.0, 0, 1.4, 0, 72]] } },
  { id: 'fly', map: 'peak', beats: 4, over: [2.4, 150, 6], flying: true, v0: 5, act: 'glide', h: 2.4, turn: 0.1, pre: 0.8, fx: { glide: 40 }, hero: 'sheriff', look: { chute: 'rainbow', trail: 'comet' }, rate: 1.1, cam: { keys: [[0, 2.6, 0.2, 4.2, 0, 1.7, 0, 60], [1, -3.4, 1.4, 4.0, 0, 1.7, 0, 72]] } },
  // ---- the heroes: one on every beat, then all of them
  ...[
    ['alex', 'peak', 'real', 1205, 'flex'], ['mira', 'jungle', 'real', 208, 'dance'], ['spark', 'city', 'neon', 694, 'dance'], ['sheriff', 'town', 'real', 300, 'dance'],
    ['fox', 'house', 'real', 592, 'hop'], ['orbit', 'station', 'real', 1223, 'flex'], ['panther', 'fair', 'real', 331, 'hop'], ['ivo', 'gym', 'real', 193, 'flex'],
    ['dragon', 'volcano', 'real', 310, 'hop'], ['shade', 'tower', 'neon', 943, 'bow'], ['pincho', 'market', 'real', 357, 'hop'], ['frog', 'river', 'real', 160, 'hop'], ['squirrel', 'book', 'real', 193, 'hop'],
  ].map(([hero, map, world, step, cheer], i) => {
    const small = ['pincho', 'panther', 'fox', 'squirrel', 'dragon', 'frog'].includes(hero), k = small ? 0.74 : 1, up = small ? 0.58 : hero === 'orbit' ? 1.5 : 1.15, s = i % 2 ? 1 : -1;
    return { id: 'h-' + hero, map, world, beats: 1, step, act: 'stand', hero, portrait: true, cheer, pre: 0.62, rate: 0.9,
      cam: { keys: [[0, s * 0.9 * k, 0.35 * k, 2.9 * k, -s * 0.5 * k, up, 0, 44, s * 4], [1, s * 0.35 * k, 0.5 * k, 2.25 * k, -s * 0.42 * k, up, 0, 40, s * 2]], shake: 0.015 } };
  }),
  { id: 'all', map: 'fair', beats: 3, goal: true, h: 2.6, act: 'stand', hero: 'alex', cheer: 'hop', pre: 0.5, rate: 1.1, crew: true, cam: { keys: [[0, -1.6, 0.7, 4.4, 0, 0.9, 0, 60], [1, 1.0, 1.5, 6.2, 0, 1.2, 0, 62]], tall: [[0, -1.0, 1.0, 6.6, 0.2, 1.2, 0, 62], [1, 0.6, 2.2, 8.6, 0.2, 1.5, 0, 62]] } },
  // ---- together
  { id: 'race', map: 'book', beats: 4, step: 190, pre: 0.3, hero: 'spark', look: { trail: 'lightning' }, rate: 1.2, cast: [{ hero: 'mira', back: 0.2, side: 0.5, bot: { delay: 0.28 }, look: { trail: 'hearts' } }, { hero: 'sheriff', side: -0.5, bot: { delay: 0.55 }, look: { trail: 'stars' } }, { hero: 'shade', bot: { delay: 0.85 }, look: { trail: 'neon' } }], cam: { keys: [[0, 1.6, 1.3, 4.6, 0, 0.9, -1, 60], [1, -2.4, 1.8, 4.4, 0, 0.9, -2, 66]] } },
  { id: 'race2', map: 'market', beats: 3, step: 640, pre: 0.3, hero: 'fox', look: { trail: 'fire' }, rate: 1.1, cast: [{ hero: 'dragon', bot: { delay: 0.13 }, look: { trail: 'comet' } }, { hero: 'frog', bot: { delay: 0.27 }, look: { trail: 'bubble' } }], cam: { keys: [[0, 2.1, 0.7, 4.3, 0, 0.6, 0.8, 47], [1, 1.3, 1.1, 4.6, 0, 0.6, 1.0, 51]], tall: [[0, 1.2, 0.8, 5.0, 0, 0.85, 0.8, 54], [1, 0.7, 1.2, 5.3, 0, 0.85, 1.0, 58]] } },
  { id: 'fall', map: 'sky', beats: 2, step: 137, pre: 0.15, act: 'run', h: 0.4, hero: 'ivo', rate: 1.2, cam: { keys: [[0, 0.8, 4.6, -1.6, 0, 0.4, 0.6, 66], [1, 0.4, 3.4, -0.6, 0, 0.2, 0.4, 84, 12]] } },
  { id: 'q1', map: 'book', beats: 1, step: 424, pre: 0.3, hero: 'alex', rate: 1.4, cam: { keys: [[0, 2.8, 0.6, -2.6, 0, 1.1, 2, 66], [1, 2.2, 1.2, -3.2, 0, 1.1, 3, 74]] } },
  { id: 'q2', map: 'volcano', beats: 1, step: 1009, pre: 0.3, hero: 'sheriff', rate: 1.4, cam: { keys: [[0, -2.8, 0.6, 2.4, 0, 1.1, 0, 66], [1, -3.0, 0.9, 0.6, 0, 1.1, 0, 74]] } },
  { id: 'q3', map: 'fair', beats: 1, step: 1028, pre: 0.3, hero: 'frog', rate: 1.4, cam: { keys: [[0, 1.6, 0.4, 2.2, 0, 0.5, 0, 66], [1, 1.9, 0.8, 0.6, 0, 0.5, 0, 74]] } },
  { id: 'q4', map: 'gym', beats: 1, step: 349, pre: 0.3, hero: 'panther', rate: 1.4, cam: { keys: [[0, -1.8, 0.5, -1.8, 0, 0.6, 1.2, 66], [1, -1.6, 0.9, -2.2, 0, 0.6, 2, 74]] } },
  { id: 'q5', map: 'station', beats: 1, step: 1013, pre: 0.3, hero: 'shade', rate: 1.4, cam: { keys: [[0, 2.6, 0.4, 2.8, 0, 1.1, 0, 66], [1, 2.8, 0.7, 1.2, 0, 1.1, 0, 74]] } },
  { id: 'q6', map: 'tower', beats: 1, step: 720, pre: 0.3, hero: 'mira', rate: 1.4, cam: { keys: [[0, -2.6, 0.6, 2.4, 0, 1.1, 0, 64], [1, -2.4, 0.4, 1.0, 0, 1.2, 0, 72]] } },
  { id: 'q7', map: 'city', world: 'neon', beats: 1, step: 838, pre: 0.3, hero: 'orbit', rate: 1.4, cam: { keys: [[0, 2.4, 0.5, 2.6, 0, 1.1, 0, 66], [1, 2.8, 0.9, 1.0, 0, 1.1, 0, 74]] } },
  // ---- the top
  { id: 'top', map: 'peak', beats: 8, goal: true, back: -2.7, h: 0.6, act: 'stand', hero: 'alex', look: { back: 'cape' }, cheer: 'hop', fireworks: { h: 3.7, dur: 8 }, pre: 1.3, rate: 1, cam: { keys: [[0, 0.9, 0.3, 2.9, -0.2, 1.7, 0, 54], [0.45, -0.6, 1.4, 6.5, 0, 2.6, 0, 60], [1, -4.0, 5.0, 14, 0, 4.4, -2, 64]], shake: 0.03 } },
  { id: 'end', map: 'peak', beats: 8, over: [2.4, 420, 60], act: 'hover', hide: true, h: 5.54, rate: 1, cam: { keys: [[0, -60, 30, -40, 0, 24, 420, 50], [1, 60, 60, 10, 0, 24, 420, 50]], shake: 0.2, shakeV: 0.3 } },
];
let at = 0;
for (const s of SHOTS) { s.world = s.world || 'real'; s.at = at; at += s.beats; s.f0 = Math.round(s.at * BEAT * FPS); s.f1 = Math.round(at * BEAT * FPS); }
export const BEATS = at;
/** the seconds of game time each frame of a shot goes on by */
export function times(s, n = s.f1 - s.f0) {
  const r = s.rate ?? 1, K = Array.isArray(r) ? r : [[0, r], [1, r]];
  return Array.from({ length: n }, (_, f) => { const u = f / Math.max(1, n - 1); let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const k = Math.max(0, Math.min(1, (u - K[i][0]) / (K[i + 1][0] - K[i][0]))); return (K[i][1] + (K[i + 1][1] - K[i][1]) * k) / FPS; });
}
