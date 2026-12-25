// The score. Everything here is written out by hand for this game: the theme of
// the menu ("The Climbway": a figure that climbs and reaches higher each time)
// and one theme for each map. A theme has two parts of eight bars, A and B; the
// last stretch of every climb brings the menu's theme back in the clothes of
// that map, so the whole game is one piece of music.
//
// How a part is written: ch: a chord a bar (two, with a space: half a bar each);
// mel: a bar of melody, note:length in sixteenths, "-" is a rest.
//
// What is heard is set by how far up the hero is (0..1). Every line of a piece
// has the height it comes in at, and its patterns get richer on the way:
// [[from, pattern], ...], one letter a sixteenth.
//   keys: 0-9 a note of the chord from below, c the whole chord, s the same, short
//   arp:  0-9 a note of the chord from below, over two octaves and more
//   bass: R root, 8 the octave, 5 the fifth
//   kit:  1-9 how hard

const THEME = {
  A: { ch: 'Dadd9 | A/C# | Bm7 | G^7 | D/F# | Em9 | G^9 | Asus A',
    mel: '-:4 A4:2 D5:2 E5:2 F#5:6 | E5:8 C#5:4 A4:4 | -:4 B4:2 D5:2 E5:2 F#5:6 | A5:6 F#5:2 D5:8 | -:4 D5:2 F#5:2 A5:2 B5:6 | A5:2 G5:6 E5:8 | D5:2 E5:2 F#5:4 A5:4 B5:4 | A5:12 -:4' },
  B: { ch: 'Bm7 | F#m7 | G^7 | D/F# | Em7 | A | G^9 | Asus A',
    mel: 'B5:6 A5:2 F#5:8 | A5:6 F#5:2 E5:4 C#5:4 | D5:4 E5:2 F#5:2 G5:4 B5:4 | A5:12 F#5:4 | G5:6 F#5:2 E5:4 D5:4 | C#5:4 E5:4 A5:8 | B5:4 A5:4 F#5:4 D5:4 | E5:12 -:4' },
};
const THEME3 = {
  A: { ch: THEME.A.ch,
    mel: '-:2 A4:2 D5:2 E5:2 F#5:4 | E5:8 C#5:4 | -:2 B4:2 D5:2 E5:2 F#5:4 | A5:4 F#5:2 D5:6 | -:2 D5:2 F#5:2 A5:2 B5:4 | A5:2 G5:4 E5:6 | D5:2 E5:2 F#5:2 A5:2 B5:4 | A5:10 -:2' },
  B: { ch: THEME.B.ch,
    mel: 'B5:6 A5:2 F#5:4 | A5:6 E5:2 C#5:4 | D5:4 G5:4 B5:4 | A5:12 | G5:6 F#5:2 E5:4 | C#5:4 E5:4 A5:4 | B5:4 A5:4 F#5:4 | E5:10 -:2' },
};

export const PIECES = {
  // ---- the menu: a felt piano, then flute and strings; no drums
  menu: {
    bpm: 76, tonic: 2, menu: true, ...THEME,
    leads: ['felt', 'flute', 'felt', 'strings'], harm: 'strings',
    pad: { i: 'strings', v: 0.8 }, pad2: { i: 'choir', at: 0.34, v: 0.7 },
    keys: { i: 'felt', lo: 50, v: 0.85, p: [[0, '0...1...2...1...'], [0.12, '0.1.2.3.4.3.2.1.']] },
    arp: { i: 'harp', lo: 62, v: 0.6, p: [[0.2, '0.1.2.3.4.5.4.3.'], [0.5, '0123456765432123']] },
    bass: { i: 'roundb', v: 0.7, p: [[0.1, 'R...............'], [0.4, 'R.......5.......']] },
    ctr: { i: 'strings', at: 0.42, v: 0.6 }, bells: { i: 'celesta', at: 0, v: 0.6 }, kit: [],
  },

  // ---- the tower in neon: night drive, soft synthesisers
  'tower:neon': {
    bpm: 92, tonic: 0, fin: -2, lift: 2,
    A: { ch: 'F^9 | G6 | Am7 | Em7 | F^9 | G6 | Am7 | Em7',
      mel: 'A4:3 C5:3 E5:6 D5:4 | D5:6 B4:2 G4:8 | A4:3 C5:3 E5:6 G5:4 | E5:6 D5:2 B4:8 | C5:3 E5:3 G5:6 A5:4 | G5:6 E5:2 D5:8 | C5:4 D5:4 E5:4 G5:4 | E5:12 -:4' },
    B: { ch: 'Dm9 | G6 | C^7 | Am7 | Dm9 | Em7 | F^7 | Gsus G',
      mel: 'F5:4 E5:4 D5:4 A4:4 | B4:3 D5:3 G5:10 | G5:4 E5:4 C5:4 B4:4 | C5:6 A4:2 E5:8 | F5:4 E5:4 F5:4 A5:4 | G5:6 E5:2 B4:8 | A4:4 C5:4 E5:4 A5:4 | G5:12 -:4' },
    leads: ['ep', 'lead', 'flute', 'lead'], harm: 'lead',
    pad: { i: 'saws', v: 0.7 }, pad2: { i: 'oohs', at: 0.42, v: 0.8 },
    keys: { i: 'ep', lo: 53, v: 0.6, p: [[0, 'c...............'], [0.16, 'c.....c...c.....'], [0.55, 'c..c..c...c..c..']] },
    arp: { i: 'synpl', lo: 57, v: 0.6, p: [[0.05, '0...2...4...2...'], [0.14, '0.2.4.5.4.2.5.4.'], [0.48, '0245424502454245']] },
    bass: { i: 'synb', v: 0.8, p: [[0.03, 'R.......R.......'], [0.28, 'R..R..R...R.R...'], [0.55, 'R.R8R.R8R.R8R.R8']] },
    ctr: { i: 'strings', at: 0.55, v: 0.6 }, bells: { i: 'celesta', at: 0.08, v: 0.6 },
    kit: [['hat', 0.35, [[0.18, '..3...3...3...3.'], [0.5, '2.4.2.4.2.4.2.43']]], ['thump', 0.8, [[0.24, '7.......7.......'], [0.42, '8...7...8...7...']]],
      ['snap', 0.5, [[0.33, '....6.......6...']]], ['clap', 0.4, [[0.6, '....6.......6...']]], ['open', 0.22, [[0.72, '..5...5...5...5.']]]],
  },

  // ---- the tower in daylight: piano, guitar and strings, a warm slow beat
  'tower:real': {
    bpm: 84, swing: 0.1, tonic: 5, fin: 3, lift: 2,
    A: { ch: 'Bb^7 | F/A | Gm7 | C | Bb^7 | F/A | Dm7 | Csus C',
      mel: 'D5:4 F5:4 A5:6 G5:2 | F5:4 C5:12 | Bb4:4 D5:4 F5:6 D5:2 | E5:4 D5:2 C5:10 | D5:4 F5:4 A5:4 C6:4 | A5:6 G5:2 F5:8 | F5:4 E5:4 D5:4 A4:4 | G4:12 -:4' },
    B: { ch: 'Dm7 | Am7 | Bb^7 | F | Gm7 | Am7 | Bb^7 | Csus C',
      mel: 'A5:8 F5:4 D5:4 | G5:6 E5:2 C5:8 | D5:3 F5:3 A5:6 F5:4 | C5:4 F5:4 A5:8 | Bb5:6 A5:2 G5:4 D5:4 | C5:4 E5:4 G5:8 | F5:4 D5:4 F5:4 A5:4 | G5:12 -:4' },
    leads: ['felt', 'flute', 'nylon', 'strings'], harm: 'strings',
    pad: { i: 'strings', v: 0.75 }, pad2: { i: 'oohs', at: 0.5, v: 0.7 },
    keys: { i: 'felt', lo: 50, v: 0.8, p: [[0, '0...2...1...2...'], [0.1, '0.1.2.3.2.1.2.3.'], [0.5, '0.1.2.3.4.3.2.31']] },
    arp: { i: 'nylon', lo: 57, v: 0.55, p: [[0.13, '0.1.2.3.4.3.2.1.'], [0.55, '0.1.2.345.4.3.21']] },
    bass: { i: 'upright', v: 0.8, p: [[0.04, 'R.......5.......'], [0.24, 'R.....R...5.....'], [0.6, 'R..R..5...R.8...']] },
    ctr: { i: 'strings', at: 0.4, v: 0.75 }, bells: { i: 'celesta', at: 0.1, v: 0.45 },
    kit: [['shaker', 0.32, [[0.17, '3.2.4.2.3.2.4.2.'], [0.6, '3242324232423242']]], ['kick', 0.7, [[0.25, '7.......6.......'], [0.45, '8......5..7.....']]],
      ['brush', 0.42, [[0.32, '....6.......6...']]], ['snare', 0.26, [[0.62, '....6.......6..2']]], ['tamb', 0.16, [[0.74, '..3...4...3...4.']]]],
  },

  // ---- the city at night: on the beat of its tiles (112), warm and deep
  'city:neon': {
    bpm: 112, lock: true, tonic: 7, fin: -7, lift: 0,
    A: { ch: 'Em9 | Em9 | C^7 | C^7 | G | G | D6 | D6',
      mel: '-:4 B4:3 E5:3 F#5:6 | G5:4 F#5:2 E5:10 | -:4 B4:3 E5:3 G5:6 | E5:4 D5:2 B4:10 | -:4 D5:3 G5:3 A5:6 | B5:4 A5:2 G5:10 | F#5:6 E5:2 D5:8 | A4:4 D5:4 E5:4 F#5:4' },
    B: { ch: 'Am9 | Am9 | Bm7 | Bm7 | C^7 | C^7 | D | D',
      mel: 'C5:4 E5:4 G5:8 | B5:6 A5:2 E5:8 | D5:4 F#5:4 A5:8 | F#5:6 E5:2 D5:4 B4:4 | E5:4 G5:4 B5:8 | A5:4 G5:4 E5:8 | F#5:3 A5:3 D6:6 A5:4 | F#5:12 -:4' },
    leads: ['lead', 'ep', 'flute', 'lead'], harm: 'lead',
    pad: { i: 'warm', v: 0.9 }, pad2: { i: 'oohs', at: 0.38, v: 0.8 },
    keys: { i: 'ep', lo: 55, v: 0.55, p: [[0, '...s..s.........'], [0.2, '...s..s...s..s..']] },
    arp: { i: 'synpl', lo: 59, v: 0.5, p: [[0.1, '0..2..4...5..4..'], [0.45, '0.24.24.0.25.254']] },
    bass: { i: 'synb', v: 0.75, p: [[0.02, 'R.....R.........'], [0.22, 'R.....R...R..5..'], [0.6, '..R...R...R..58.']] },
    ctr: { i: 'strings', at: 0.52, v: 0.6 }, bells: { i: 'vibes', at: 0.06, v: 0.5 },
    kit: [['thump', 0.75, [[0, '6...5...6...5...'], [0.3, '8...8...8...8...']]], ['hat', 0.32, [[0.1, '..4...4...4...4.'], [0.5, '2.4.2.4.2.4.2.4.']]],
      ['snap', 0.45, [[0.26, '....6.......6...']]], ['shaker', 0.2, [[0.42, '3242324232423242']]], ['clap', 0.32, [[0.66, '....6.......6...']]], ['open', 0.2, [[0.74, '..5...5...5...5.']]]],
  },

  // ---- the city by day: a stroll with an electric piano, a double bass and brushes
  'city:real': {
    bpm: 112, lock: true, swing: 0.16, tonic: 10, fin: -4, lift: 0,
    A: { ch: 'Eb^9 | Dm7 | Cm9 | F9 | Eb^9 | Dm7 | Gm9 | Gm9',
      mel: 'G4:3 Bb4:3 D5:6 F5:4 | F5:3 D5:3 C5:2 A4:8 | Eb5:3 D5:3 C5:2 G4:8 | A4:3 C5:3 Eb5:2 G5:8 | G5:3 F5:3 D5:2 Bb4:8 | A4:4 C5:4 F5:8 | D5:3 F5:3 A5:6 F5:4 | G5:10 -:6' },
    B: { ch: 'Eb^7 | F6 | Gm7 | Bb/D | Eb^7 | F6 | Bb | Bb',
      mel: 'Bb5:6 G5:2 F5:8 | A5:6 F5:2 C5:8 | D5:3 F5:3 G5:2 Bb5:8 | F5:4 D5:4 F5:8 | G5:3 Bb5:3 D6:6 C6:4 | A5:4 C6:4 A5:4 F5:4 | D5:4 F5:4 Bb5:8 | F5:12 -:4' },
    leads: ['vibes', 'clar', 'nylon', 'flute'], harm: 'vibes',
    pad: { i: 'warm', v: 0.6 }, pad2: { i: 'strings', at: 0.45, v: 0.8 },
    keys: { i: 'ep', lo: 55, v: 0.6, p: [[0, 'c.....s.........'], [0.15, 'c.....s...s.....'], [0.5, 'c..s..s...s..s..']] },
    arp: { i: 'nylon', lo: 57, v: 0.45, p: [[0.12, '..0...2...3...2.'], [0.45, '0.2.3.2.4.2.3.2.']] },
    bass: { i: 'upright', v: 0.9, p: [[0, 'R.......5.......'], [0.2, 'R.....R.5.....5.'], [0.5, 'R...5...8...5...']] },
    ctr: { i: 'strings', at: 0.55, v: 0.65 }, bells: { i: 'celesta', at: 0.1, v: 0.4 },
    kit: [['hat', 0.3, [[0, '4...4..34...4..3'], [0.45, '4.2.4..34.2.4..3']]], ['kick', 0.6, [[0.06, '6.......5.......'], [0.35, '7.....4.7.......'], [0.65, '7...6...7...6...']]],
      ['brush', 0.42, [[0.16, '....6.......6...'], [0.5, '....6..2.2..6...']]], ['snap', 0.3, [[0.4, '....5.......5...']]], ['tamb', 0.16, [[0.66, '..3...4...3...4.']]]],
  },

  // ---- the river: a folk waltz for guitar and flute that flows and grows
  'river:real': {
    bpm: 100, steps: 12, tonic: 7, fin: -7, lift: 2,
    A: { ch: 'G | D/F# | Em7 | C^7 | G/B | C | Am7 | Dsus D',
      mel: 'D5:4 B4:2 G4:4 A4:2 | B4:2 A4:4 F#4:6 | G4:4 B4:2 D5:4 E5:2 | E5:6 D5:2 B4:4 | D5:4 E5:2 G5:4 A5:2 | G5:6 E5:6 | C5:4 D5:2 E5:4 G5:2 | D5:10 -:2' },
    B: { ch: 'Em7 | Bm7 | C | G | Am7 | Em7 | C^7 | D',
      mel: 'G5:4 F#5:2 E5:6 | F#5:4 D5:2 B4:6 | E5:4 G5:2 C6:6 | B5:4 A5:2 G5:6 | A5:4 G5:2 E5:6 | G5:4 E5:2 B4:6 | C5:4 D5:2 E5:4 G5:2 | F#5:6 A5:6' },
    leads: ['flute', 'nylon', 'flute', 'strings'], harm: 'strings',
    pad: { i: 'strings', v: 0.6 }, pad2: { i: 'oohs', at: 0.5, v: 0.7 },
    keys: { i: 'nylon', lo: 50, v: 0.8, p: [[0, '0.2.3.4.3.2.'], [0.4, '0.2.3.4.3.24']] },
    arp: { i: 'harp', lo: 62, v: 0.5, p: [[0.13, '0...2...4...'], [0.3, '0.1.2.3.4.5.'], [0.6, '012345654321']] },
    bass: { i: 'upright', v: 0.8, p: [[0.05, 'R...........'], [0.25, 'R.......5...'], [0.6, 'R...5...8...']] },
    ctr: { i: 'strings', at: 0.42, v: 0.75 }, bells: { i: 'celesta', at: 0.1, v: 0.5 },
    kit: [['shaker', 0.28, [[0.2, '4...2...3...'], [0.45, '4.2.3.2.3.2.']]], ['conga', 0.32, [[0.32, '6.....3...4.'], [0.6, '6...3.4.3.4.']]], ['kick', 0.6, [[0.42, '7...........']]],
      ['brush', 0.34, [[0.52, '....4...5...']]], ['tamb', 0.18, [[0.68, '....4...5...']]]],
  },

  // ---- the road in the sky: harp, choir and long lines; above the storm the horns
  'sky:real': {
    bpm: 80, tonic: 9, fin: -5, lift: 0,
    A: { ch: 'D^9 | E/D | C#m7 | F#m7 | D^9 | E | A | A/C#',
      mel: 'F#5:8 E5:4 C#5:4 | G#5:8 E5:4 B4:4 | E5:6 G#5:2 B5:8 | A5:8 E5:4 C#5:4 | F#5:4 A5:4 C#6:8 | B5:8 G#5:4 E5:4 | C#5:4 E5:4 A5:8 | E5:12 -:4' },
    B: { ch: 'F#m7 | C#m7 | D^7 | A | Bm7 | F#m7 | D^7 | Esus E',
      mel: 'C#6:8 A5:4 F#5:4 | B5:6 G#5:2 E5:8 | A5:4 F#5:4 D5:4 F#5:4 | E5:4 A5:4 C#6:8 | D6:6 C#6:2 B5:8 | A5:4 C#6:4 A5:4 E5:4 | F#5:4 A5:4 C#6:4 A5:4 | B5:12 -:4' },
    leads: ['flute', 'celesta', 'strings', 'horns'], harm: 'strings',
    pad: { i: 'glass', v: 0.6 }, pad2: { i: 'choir', at: 0.06, v: 0.8 },
    keys: { i: 'harp', lo: 52, v: 0.8, p: [[0, '0.1.2.3.4.3.2.1.'], [0.45, '0.1.2.3.4.5.4.32']] },
    arp: { i: 'celesta', lo: 64, v: 0.6, p: [[0.12, '0...2...4...3...'], [0.4, '0.2.4.5.4.2.3.1.']] },
    bass: { i: 'roundb', v: 0.75, p: [[0.05, 'R...............'], [0.4, 'R.......5.......'], [0.62, 'R.....R...5.....']] },
    ctr: { i: 'strings', at: 0.26, v: 0.8 }, bells: { i: 'celesta', at: 0, v: 0.55 },
    kit: [['shaker', 0.22, [[0.3, '3...2...3...2...'], [0.6, '3.2.3.2.3.2.3.2.']]], ['tom', 0.6, [[0.4, '6...............'], [0.6, '7.....4...6.....']]], ['kick', 0.6, [[0.55, '7.......6.......']]],
      ['brush', 0.34, [[0.66, '........6.......']]], ['tamb', 0.16, [[0.76, '..3...3...3...3.']]]],
  },

  // ---- the giant's house: plucked strings, marimba and a clarinet, on tiptoe
  'house:real': {
    bpm: 100, swing: 0.2, tonic: 0, fin: -2, lift: 2,
    A: { ch: 'C6 | Em7 | F^7 | G6 | Am7 | D9 | F^7 | Gsus G',
      mel: 'E5:2 G5:2 -:2 E5:2 C5:4 E5:4 | G5:2 B5:2 -:2 G5:2 E5:8 | A5:2 C6:2 -:2 A5:2 F5:4 E5:4 | D5:6 E5:2 G5:8 | C5:2 E5:2 -:2 G5:2 A5:4 G5:4 | F#5:2 A5:2 -:2 F#5:2 E5:8 | F5:4 A5:4 G5:4 E5:4 | D5:10 -:6' },
    B: { ch: 'F^7 | Em7 | Dm7 | C | F^7 | Em7 | D9 | G',
      mel: 'A5:6 G5:2 E5:8 | G5:6 E5:2 B4:8 | F5:3 E5:3 D5:2 A4:8 | C5:4 E5:4 G5:8 | C6:6 A5:2 F5:4 A5:4 | B5:4 G5:4 E5:8 | F#5:4 A5:4 C6:4 A5:4 | B5:6 A5:2 G5:4 -:4' },
    leads: ['marimba', 'clar', 'pizz', 'flute'], harm: 'marimba',
    pad: { i: 'warm', v: 0.55 }, pad2: { i: 'strings', at: 0.42, v: 0.75 },
    keys: { i: 'pizz', lo: 55, v: 0.8, p: [[0, '0...s...0...s...'], [0.3, '0...s.3.0...s.2.']] },
    arp: { i: 'mbox', lo: 72, v: 0.5, p: [[0.12, '0...2...4...2...'], [0.4, '0.2.4.5.4.2.4.3.']] },
    bass: { i: 'upright', v: 0.8, p: [[0.03, 'R.......5.......'], [0.35, 'R.....R.5.......'], [0.62, 'R...5...8...5...']] },
    ctr: { i: 'strings', at: 0.52, v: 0.65 }, bells: { i: 'mbox', at: 0, v: 0.45 },
    kit: [['block', 0.22, [[0.1, '....4.......4..3']]], ['shaker', 0.24, [[0.2, '3..23..23..23..2']]], ['kick', 0.55, [[0.32, '6.......6.......'], [0.6, '7.....4.7.......']]],
      ['brush', 0.36, [[0.4, '....5.......5...']]], ['snap', 0.3, [[0.55, '....5.......5...']]], ['tamb', 0.16, [[0.72, '..3...3...3...3.']]]],
  },

  // ---- the volcano: deep drums and a reed over low strings; at the crater the horns
  'volcano:real': {
    bpm: 88, tonic: 5, fin: 3, lift: 2,
    A: { ch: 'Dm | Bb^7 | F | C | Dm | Bb^7 | Gm7 | Am7',
      mel: 'D5:6 E5:2 F5:4 A5:4 | A5:4 F5:4 D5:8 | C5:6 D5:2 F5:4 G5:4 | E5:12 C5:4 | D5:6 E5:2 F5:4 A5:4 | D6:6 C6:2 A5:8 | Bb5:4 A5:4 G5:4 D5:4 | E5:12 -:4' },
    B: { ch: 'Bb^7 | C | Am7 | Dm | Bb^7 | C | Dm | Dm',
      mel: 'F5:4 A5:4 D6:8 | E5:4 G5:4 C6:8 | C6:6 A5:2 E5:8 | F5:4 E5:4 D5:8 | D5:4 F5:4 A5:8 | G5:6 E5:2 C5:8 | D5:4 E5:4 F5:4 A5:4 | D5:12 -:4' },
    leads: ['duduk', 'flute', 'strings', 'horns'], harm: 'horns',
    pad: { i: 'strings', v: 0.85, lo: 48 }, pad2: { i: 'horns', at: 0.44, v: 0.6 },
    keys: { i: 'harp', lo: 50, v: 0.6, p: [[0, '0.....2...3.....'], [0.2, '0..2..3...4..2..']] },
    arp: { i: 'nylon', lo: 50, v: 0.5, p: [[0.12, '0.2.3.2.0.2.3.2.'], [0.5, '0.23.23.0.23.232']] },
    bass: { i: 'roundb', v: 0.8, p: [[0.03, 'R...............'], [0.3, 'R.....R...R.....'], [0.6, 'R..R..R...R.R...']] },
    ctr: { i: 'strings', at: 0.34, v: 0.75 }, bells: { i: 'vibes', at: 0.1, v: 0.35 },
    kit: [['tom', 0.7, [[0.05, '6...............'], [0.18, '7.....4...5.....'], [0.45, '8..4..6...7.4...'], [0.7, '8..5..7.5.8.5.6.']]], ['conga', 0.26, [[0.26, '....4..3....4.3.'], [0.55, '..3.4.33..3.4.34']]],
      ['shaker', 0.22, [[0.38, '3.2.3.2.3.2.3.2.']]], ['kick', 0.6, [[0.5, '7.......7.......']]], ['clap', 0.24, [[0.66, '....5.......5...']]]],
  },

  // ---- the jungle: thumb piano, marimba and pan pipes over hand drums
  'jungle:real': {
    bpm: 100, tonic: 0, fin: -2, lift: 2,
    A: { ch: 'Am7 | Am7 | D9 | D9 | F^7 | G6 | Am7 | Am7',
      mel: 'E5:3 G5:3 A5:6 G5:4 | E5:6 D5:2 C5:4 A4:4 | F#5:3 A5:3 C6:6 A5:4 | E5:12 -:4 | C5:3 E5:3 A5:6 G5:4 | D5:6 E5:2 G5:8 | A5:4 G5:4 E5:4 C5:4 | A4:12 -:4' },
    B: { ch: 'C^7 | G/B | Am7 | Em7 | F^7 | C/E | Dm7 | Em7',
      mel: 'G5:6 E5:2 C5:8 | D5:4 G5:4 B5:8 | C6:4 B5:2 A5:2 E5:8 | G5:6 E5:2 B4:8 | A5:4 C6:4 A5:4 E5:4 | G5:12 E5:4 | F5:4 E5:4 D5:4 A4:4 | B4:4 E5:4 G5:8' },
    leads: ['pan', 'kalimba', 'flute', 'pan'], harm: 'pan',
    pad: { i: 'warm', v: 0.75 }, pad2: { i: 'choir', at: 0.45, v: 0.7 },
    keys: { i: 'kalimba', lo: 57, v: 0.7, p: [[0, '0..2..3...2..1..'], [0.3, '0..2..3.4.2..13.']] },
    arp: { i: 'marimba', lo: 57, v: 0.5, p: [[0.14, '0.2...3.2.....2.'], [0.36, '0.2.3.2.4.2.3.1.'], [0.62, '0.23.2342.23.243']] },
    bass: { i: 'upright', v: 0.8, p: [[0.05, 'R.......R.......'], [0.24, 'R.....R...5.....'], [0.55, 'R..R..5...R.8...']] },
    ctr: { i: 'strings', at: 0.5, v: 0.6 }, bells: { i: 'kalimba', at: 0, v: 0.4 },
    kit: [['shaker', 0.28, [[0.04, '4...2...4...2...'], [0.2, '4.2.3.2.4.2.3.2.'], [0.6, '4232323242323232']]], ['conga', 0.36, [[0.16, '5.....3...4.....'], [0.34, '5..3..4...4.3...'], [0.58, '5.33..4.3.4.3.34']]],
      ['tom', 0.5, [[0.36, '6.........5.....'], [0.62, '7.....4...6.....']]], ['block', 0.18, [[0.44, '..4..4....4..4..']]], ['kick', 0.55, [[0.55, '7.......7.......']]], ['tamb', 0.14, [[0.72, '..3...4...3...4.']]]],
  },

  // ---- the little town: a music box in the fog; with the dawn it turns to major
  'town:real': {
    bpm: 84, steps: 12, tonic: 7, fin: 2, finTonic: 4, lift: 0,
    A: { ch: 'Em9 | C^7 | G | D/F# | Em9 | Am9 | C^7 | B7',
      mel: 'B4:4 E5:4 F#5:4 | G5:8 E5:4 | D5:4 B4:4 D5:4 | A4:12 | B4:4 E5:4 G5:4 | C6:6 B5:2 A5:4 | G5:4 E5:4 C5:4 | D#5:4 F#5:8' },
    B: { ch: 'Am7 | D | G | C^7 | Am7 | Em7 | C^7 | B7sus B7',
      mel: 'E5:6 C5:2 A4:4 | F#5:6 D5:2 A4:4 | G5:4 B5:8 | B5:4 G5:4 E5:4 | A5:6 G5:2 E5:4 | G5:4 D5:2 E5:6 | C5:4 E5:4 G5:4 | F#5:12' },
    leads: ['felt', 'mbox', 'clar', 'strings'], harm: 'strings',
    pad: { i: 'oohs', v: 0.7 }, pad2: { i: 'strings', at: 0.22, v: 0.85 },
    keys: { i: 'felt', lo: 50, v: 0.7, p: [[0, '0...2...3...'], [0.3, '0.2.3.4.3.2.']] },
    arp: { i: 'mbox', lo: 71, v: 0.55, p: [[0.05, '0...2...1...'], [0.35, '0.2.3.4.3.2.'], [0.7, '0.2.3.5.4.3.']] },
    bass: { i: 'roundb', v: 0.75, p: [[0.05, 'R...........'], [0.5, 'R.......5...']] },
    ctr: { i: 'strings', at: 0.4, v: 0.7 }, bells: { i: 'mbox', at: 0, v: 0.4 },
    kit: [['tom', 0.4, [[0.3, '5...........']]], ['brush', 0.26, [[0.45, '....4...4...']]], ['shaker', 0.18, [[0.55, '3.2.3.2.3.2.']]], ['kick', 0.5, [[0.62, '6...........']]], ['tamb', 0.14, [[0.8, '....4...4...']]]],
  },

  // ---- from the sea to the summit: a barcarolle that rocks like a boat, strides
  //      through the woods and ends broad, with horns, over the clouds
  'peak:real': {
    bpm: 104, steps: 12, tonic: 4, fin: 2, lift: 0,
    A: { ch: 'Eadd9 | B/D# | C#m7 | A^7 | E/G# | F#m9 | A^9 | Bsus B',
      mel: 'B4:4 E5:2 G#5:6 | F#5:6 D#5:2 B4:4 | E5:4 G#5:2 B5:6 | C#6:6 B5:2 G#5:4 | B5:4 G#5:2 E5:6 | A5:4 G#5:2 F#5:6 | E5:4 F#5:2 G#5:6 | F#5:10 -:2' },
    B: { ch: 'C#m7 | G#m7 | A^7 | E | F#m7 | C#m7 | A^7 | Bsus B',
      mel: 'G#5:6 B5:2 C#6:4 | B5:6 F#5:6 | E5:4 A5:2 C#6:6 | B5:6 G#5:6 | A5:4 C#6:2 E6:6 | C#6:4 B5:2 G#5:6 | A5:4 G#5:2 E5:6 | F#5:6 B5:4 -:2' },
    leads: ['nylon', 'flute', 'strings', 'horns'], harm: 'strings',
    pad: { i: 'warm', v: 0.65 }, pad2: { i: 'choir', at: 0.5, v: 0.75 },
    keys: { i: 'harp', lo: 50, v: 0.8, p: [[0, '0..2..3..2..'], [0.22, '0.12.34.32.1'], [0.6, '0.23.45.43.2']] },
    arp: { i: 'celesta', lo: 64, v: 0.45, p: [[0.1, '0.....3.....'], [0.34, '0..2..4..3..'], [0.7, '0.24.54.23.1']] },
    bass: { i: 'upright', v: 0.85, p: [[0.02, 'R...........'], [0.2, 'R.....5.....'], [0.5, 'R...R.5...8.']] },
    ctr: { i: 'strings', at: 0.36, v: 0.8 }, bells: { i: 'celesta', at: 0, v: 0.5 },
    kit: [['shaker', 0.26, [[0.06, '4.....3.....'], [0.24, '4.22..3.22..'], [0.6, '4.23.23.23.2']]], ['conga', 0.34, [[0.2, '5...3.4.....'], [0.42, '5..33.4..3.4']]], ['kick', 0.6, [[0.34, '7...........'], [0.62, '7.....5.....']]],
      ['tamb', 0.17, [[0.46, '......4...3.']]], ['brush', 0.36, [[0.54, '......6.....']]], ['tom', 0.6, [[0.72, '6...4.5...4.']]]],
  },

  // ---- the supermarket: a light bossa from the ceiling's speakers, rim clicks and
  //      marimba; the lower halls turn it into a dance, the roof opens it wide
  'market:real': {
    bpm: 116, swing: 0.05, tonic: 3, fin: 1, lift: 2,
    A: { ch: 'Eb^9 | Cm9 | Fm9 | Bb9 | Gm7 | C9 | Fm9 | Bb9',
      mel: 'G5:3 F5:3 D5:2 Bb4:8 | C5:3 D5:3 Eb5:2 G5:8 | Ab5:3 G5:3 Eb5:2 C5:8 | D5:3 F5:3 G5:2 F5:8 | Bb5:6 G5:2 F5:4 D5:4 | E5:3 G5:3 Bb5:2 G5:8 | Ab5:4 G5:4 F5:4 C5:4 | D5:12 -:4' },
    B: { ch: 'Ab^7 | Bb6 | Gm7 | Cm7 | Fm7 | Gm7 | Ab^7 | Bbsus Bb',
      mel: 'C6:6 Bb5:2 G5:8 | D6:3 Bb5:3 G5:2 F5:8 | Bb5:3 D6:3 Bb5:2 F5:8 | G5:6 F5:2 Eb5:8 | Ab5:3 C6:3 Eb6:10 | D6:6 Bb5:2 G5:8 | C6:4 Bb5:4 G5:4 Eb5:4 | F5:12 -:4' },
    leads: ['marimba', 'flute', 'vibes', 'lead'], harm: 'vibes',
    pad: { i: 'warm', v: 0.65 }, pad2: { i: 'oohs', at: 0.36, v: 0.75 },
    keys: { i: 'nylon', lo: 52, v: 0.75, p: [[0, 'c.....c...c.....'], [0.1, 'c..c..c...c..c..'], [0.55, 'c..c..cs..c..cs.']] },
    arp: { i: 'kalimba', lo: 60, v: 0.45, p: [[0.14, '0...2...4.....3.'], [0.4, '0..2..4...3..2..'], [0.66, '0.23.24.0.23.254']] },
    bass: { i: 'upright', v: 0.88, p: [[0, 'R.......5.......'], [0.12, 'R.....5.5.....R.'], [0.5, 'R..R..5.5..5..8.']] },
    ctr: { i: 'strings', at: 0.46, v: 0.7 }, bells: { i: 'celesta', at: 0.05, v: 0.45 },
    kit: [['shaker', 0.26, [[0, '4.2.3.2.4.2.3.2.'], [0.45, '4232324242323242']]], ['rim', 0.34, [[0.08, '6..5..6...5..5..']]], ['kick', 0.55, [[0.2, '6.......6.......'], [0.42, '7.....4.7.....4.']]],
      ['snap', 0.36, [[0.34, '....6.......6...']]], ['conga', 0.24, [[0.48, '....4..3....4.33']]], ['thump', 0.6, [[0.6, '7...7...7...7...']]], ['open', 0.18, [[0.7, '..5...5...5...5.']]], ['tamb', 0.15, [[0.8, '..3...4...3...4.']]]],
  },

  // ---- the living book: a waltz of an old music box that a small band joins page
  //      by page: a harp, a clarinet, plucked strings, and at the end all of them
  'book:real': {
    bpm: 132, steps: 12, tonic: 5, fin: 3, lift: 2,
    A: { ch: 'Fadd9 | C/E | Dm7 | Bb^7 | F/A | Gm9 | Csus C | F',
      mel: 'C5:2 F5:2 G5:2 A5:6 | G5:4 E5:2 C5:6 | D5:2 F5:2 A5:2 C6:6 | A5:4 F5:2 D5:6 | C5:2 F5:2 A5:2 C6:4 A5:2 | Bb5:4 A5:2 G5:6 | F5:2 G5:4 E5:6 | C5:10 -:2' },
    B: { ch: 'Dm7 | Am7 | Bb^7 | F | Gm7 | Dm7 | Bb^7 | Csus C',
      mel: 'F5:4 A5:2 D6:6 | C6:4 A5:2 E5:6 | D5:4 F5:2 A5:6 | C6:8 A5:4 | Bb5:4 A5:2 G5:6 | A5:4 F5:2 D5:6 | D5:2 F5:2 A5:2 Bb5:6 | G5:6 C6:4 -:2' },
    leads: ['mbox', 'clar', 'flute', 'strings'], harm: 'strings',
    pad: { i: 'strings', v: 0.6 }, pad2: { i: 'oohs', at: 0.4, v: 0.7 },
    keys: { i: 'harp', lo: 52, v: 0.75, p: [[0, '0...2...3...'], [0.12, '0...s...s...'], [0.42, '0.2.s.3.s.2.'], [0.72, '0.2.4.5.4.2.']] },
    arp: { i: 'celesta', lo: 65, v: 0.45, p: [[0.08, '....2...4...'], [0.3, '0.2.4.3.4.2.'], [0.64, '0.2.4.5.4.2.']] },
    bass: { i: 'upright', v: 0.8, p: [[0.06, 'R...........'], [0.3, 'R.......5...'], [0.62, 'R...5...8...']] },
    ctr: { i: 'strings', at: 0.34, v: 0.75 }, bells: { i: 'mbox', at: 0, v: 0.5 },
    kit: [['brush', 0.26, [[0.16, '....4...4...'], [0.5, '3...5.3.5.3.']]], ['rim', 0.22, [[0.26, '........4...']]], ['kick', 0.5, [[0.38, '6...........'], [0.7, '7.......4...']]],
      ['tamb', 0.16, [[0.46, '....4...3...']]], ['shaker', 0.2, [[0.58, '4.2.3.2.3.2.']]], ['tom', 0.45, [[0.78, '6.......4.5.']]]],
  },

  // ---- the night fair: a swing that lights up lamp by lamp: a clarinet over
  //      plucked strings and a walking bass, then the whole band under the great wheel
  'fair:real': {
    bpm: 120, swing: 0.14, tonic: 9, fin: 2, lift: 3,
    A: { ch: 'Am6 | Am6 | Dm7 | E7 | Am6 | F9 | Dm7 E7 | Am6',
      mel: 'A4:2 C5:2 E5:3 F#5:1 E5:8 | -:4 C5:2 E5:2 A5:3 G5:1 E5:4 | F5:3 D5:1 A4:4 D5:2 F5:2 A5:4 | G#5:6 E5:2 B4:8 | A4:2 C5:2 E5:3 F#5:1 E5:4 A5:4 | A5:3 G5:1 F5:4 C5:8 | D5:2 F5:2 A5:4 G#5:2 B5:2 E5:4 | A5:12 -:4' },
    B: { ch: 'F^7 | G6 | C^7 | Am7 | Dm7 | G9 | C E7 | Am6',
      mel: 'C6:4 A5:4 F5:3 E5:1 C5:4 | D6:4 B5:4 G5:8 | E5:2 G5:2 B5:4 C6:3 B5:1 G5:4 | A5:6 E5:2 C5:8 | F5:2 A5:2 D6:4 C6:3 A5:1 F5:4 | B5:6 A5:2 G5:8 | G5:4 E5:4 G#5:4 B5:4 | A5:12 -:4' },
    leads: ['clar', 'marimba', 'clar', 'lead'], harm: 'clar',
    pad: { i: 'warm', v: 0.5 }, pad2: { i: 'oohs', at: 0.44, v: 0.65 },
    keys: { i: 'nylon', lo: 52, v: 0.72, p: [[0, '....s.......s...'], [0.1, 's...s...s...s...'], [0.5, 's..ss...s..ss..s']] },
    arp: { i: 'mbox', lo: 69, v: 0.42, p: [[0.05, '0...2...3...2...'], [0.32, '0.2.3.2.4.3.2.3.'], [0.68, '0.234.320.234.32']] },
    bass: { i: 'upright', v: 0.9, p: [[0, 'R.......5.......'], [0.16, 'R...5...8...5...'], [0.56, 'R...5.R.8...5.8.']] },
    ctr: { i: 'strings', at: 0.4, v: 0.7 }, bells: { i: 'celesta', at: 0, v: 0.5 },
    kit: [['brush', 0.28, [[0.04, '....5.......5...'], [0.3, '3...5..33...5..3']]], ['hat', 0.24, [[0.14, '4...4..34...4..3']]], ['kick', 0.55, [[0.22, '6.......6.......'], [0.46, '7...5...7...5...']]],
      ['snap', 0.4, [[0.34, '....6.......6...']]], ['rim', 0.24, [[0.42, '..4...4..4....4.']]], ['thump', 0.6, [[0.6, '7...7...7...7...']]], ['clap', 0.3, [[0.72, '....6.......6...']]], ['tamb', 0.16, [[0.8, '..4...4...4...4.']]]],
  },

  // ---- the space station: one wakes up in a great silent hall: glass bells and a
  //      slow pulse, then the engines come in, and at the star gate a whole choir
  'station:real': {
    bpm: 100, tonic: 4, fin: 2, lift: 2,
    A: { ch: 'E^9 | C#m9 | A^9 | B6 | E^9 | G#m7 | A^9 | Bsus B',
      mel: 'B4:6 D#5:2 G#5:8 | F#5:6 E5:2 C#5:8 | E5:4 G#5:4 B5:6 A5:2 | G#5:6 F#5:10 | B4:6 D#5:2 G#5:4 B5:4 | B5:6 F#5:2 D#5:8 | C#5:4 E5:4 G#5:4 B5:4 | F#5:12 -:4' },
    B: { ch: 'C#m7 | G#m7 | A^7 | E/G# | F#m9 | G#m7 | A^9 | Bsus B',
      mel: 'G#5:3 B5:3 E6:6 D#6:4 | B5:6 G#5:2 F#5:8 | A5:4 C#6:4 E6:4 C#6:4 | B5:12 G#5:4 | A5:3 C#6:3 B5:2 A5:4 F#5:4 | G#5:4 B5:4 D#6:8 | E6:6 C#6:2 B5:4 G#5:4 | F#5:12 -:4' },
    leads: ['vibes', 'flute', 'lead', 'strings'], harm: 'strings',
    pad: { i: 'warm', v: 0.85 }, pad2: { i: 'choir', at: 0.36, v: 0.8 },
    keys: { i: 'ep', lo: 52, v: 0.6, p: [[0, 'c...............'], [0.14, 'c.....s...s.....'], [0.5, 'c..s..c...s..s..']] },
    arp: { i: 'synpl', lo: 59, v: 0.5, p: [[0.04, '0...3...2...4...'], [0.2, '0.2.4.3.5.4.3.2.'], [0.56, '0243546524354231']] },
    bass: { i: 'synb', v: 0.78, p: [[0.06, 'R...............'], [0.24, 'R.....R...5.....'], [0.52, 'R..R..R.8..R..5.']] },
    ctr: { i: 'strings', at: 0.48, v: 0.7 }, bells: { i: 'celesta', at: 0, v: 0.6 },
    kit: [['thump', 0.7, [[0.16, '7.........5.....'], [0.4, '8.....5.8.....5.'], [0.68, '8...6...8...6.4.']]], ['shaker', 0.2, [[0.24, '3.2.4.2.3.2.4.2.'], [0.62, '3242324232423242']]], ['snap', 0.42, [[0.3, '....6.......6...']]], ['hat', 0.24, [[0.42, '..4...4...4...4.'], [0.7, '4.3.4.334.3.4.33']]],
      ['clap', 0.34, [[0.6, '....6.......6...']]], ['open', 0.18, [[0.78, '..5...5...5...5.']]]],
  },

  // ---- the titan's gym: a steady, good-humoured groove that pushes you on
  'gym:real': {
    bpm: 104, swing: 0.08, tonic: 2, fin: 0, lift: 2,
    A: { ch: 'Bm9 | E9 | Bm9 | E9 | G^7 | A6 | Bm7 | Bm7',
      mel: 'F#5:3 E5:3 D5:2 B4:8 | -:4 G#4:2 B4:2 D5:4 E5:4 | F#5:3 E5:3 F#5:2 A5:8 | G#5:6 F#5:2 E5:8 | D5:3 F#5:3 B5:6 A5:4 | A5:3 F#5:3 E5:2 C#5:8 | D5:4 E5:4 F#5:4 A5:4 | B5:10 -:6' },
    B: { ch: 'G^7 | A6 | F#m7 | Bm7 | G^7 | A6 | D | D',
      mel: 'B5:6 A5:2 F#5:8 | C#6:6 A5:2 E5:8 | A5:3 F#5:3 E5:2 C#5:8 | D5:4 F#5:4 A5:8 | B5:4 A5:4 F#5:4 D5:4 | E5:4 F#5:4 A5:8 | F#5:3 A5:3 D6:10 | A5:12 -:4' },
    leads: ['ep', 'lead', 'vibes', 'lead'], harm: 'ep',
    pad: { i: 'warm', v: 0.7 }, pad2: { i: 'horns', at: 0.48, v: 0.55 },
    keys: { i: 'ep', lo: 54, v: 0.55, p: [[0, 'c.....s.........'], [0.2, '...s..s....s..s.']] },
    arp: { i: 'mute', lo: 54, v: 0.6, p: [[0.08, '0..2..0...2.0...'], [0.35, '0.02.02.0.02.030']] },
    bass: { i: 'synb', v: 0.85, p: [[0, 'R.........R.....'], [0.18, 'R..R......R.5...'], [0.5, 'R..R..8...R.5.8.']] },
    ctr: { i: 'strings', at: 0.56, v: 0.65 }, bells: { i: 'vibes', at: 0.1, v: 0.4 },
    kit: [['thump', 0.75, [[0, '7.........6.....'], [0.3, '8..5......8.....'], [0.62, '8...6...8...6..4']]], ['snap', 0.5, [[0.08, '....6.......6...']]], ['hat', 0.3, [[0.16, '4.3.4.3.4.3.4.3.'], [0.5, '4.3.4.334.3.4.33']]],
      ['clap', 0.36, [[0.4, '....6.......6...']]], ['shaker', 0.18, [[0.6, '3242324232423242']]], ['tamb', 0.16, [[0.74, '..3...4...3...4.']]]],
  },
};

// ---- reading it ---------------------------------------------------------------
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pcOf = (s) => (PC[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12) % 12;
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], 9: [0, 4, 10, 14], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], '^7': [0, 4, 7, 11], '^9': [0, 4, 7, 11, 14], add9: [0, 4, 7, 14], sus: [0, 5, 7], '7sus': [0, 5, 7, 10] };
export function parseChord(s) {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s);
  if (!m || !QUAL[m[2]]) throw new Error('chord ' + s);
  const root = pcOf(m[1]);
  return { name: s, root, pcs: QUAL[m[2]].map((x) => (root + x) % 12), bass: m[3] ? pcOf(m[3]) : root };
}
export function parseNote(s) {
  const m = /^([A-G][#b]?)(\d)$/.exec(s);
  if (!m) throw new Error('note ' + s);
  return pcOf(m[1]) + 12 * (+m[2] + 1);
}
/** a part as bars: { ch: [{ at, len, chord }], mel: [{ s, n, len }] } */
export function readPart(part, steps) {
  const ch = part.ch.split('|'), mel = part.mel.split('|');
  return ch.map((c, i) => {
    const list = c.trim().split(/\s+/), half = steps / list.length;
    let s = 0;
    const notes = [];
    for (const tok of mel[i].trim().split(/\s+/)) {
      const [n, l] = tok.split(':');
      if (n !== '-') notes.push({ s, n: parseNote(n), len: +l });
      s += +l;
    }
    if (s !== steps) throw new Error(`bar ${i + 1} is ${s} long, not ${steps}: ${mel[i]}`);
    return { ch: list.map((x, k) => ({ at: k * half, len: half, chord: parseChord(x) })), mel: notes };
  });
}
/** a piece ready to be played, with the theme for its last stretch */
export function readPiece(id) {
  const p = PIECES[id];
  if (p.parts) return p;
  p.steps = p.steps || 16;
  const th = p.steps === 12 ? THEME3 : THEME;
  p.parts = { A: readPart(p.A, p.steps), B: readPart(p.B, p.steps), tA: readPart(th.A, p.steps), tB: readPart(th.B, p.steps) };
  return p;
}
/** the instruments a piece needs, the most important first */
export function instrumentsOf(id) {
  const p = PIECES[id], s = [p.pad.i, p.keys.i, p.leads[0], p.bass.i, p.arp.i, ...p.leads, p.bells.i, p.pad2.i, p.ctr.i, p.harm, ...p.kit.map((k) => k[0])];
  if (p.kit.length) s.push('swell', 'crash', 'tom');
  return [...new Set(s)];
}
