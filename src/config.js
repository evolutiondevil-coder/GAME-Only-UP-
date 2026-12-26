// Global tuning. All physics runs at a fixed 120 Hz step, so it behaves the
// same on a 30 fps phone and a 144 Hz monitor.
// The jump is set by its height and how far it carries (as in "Building a
// Better Jump", GDC 2016): rise at GRAVITY to about 1.67 m, fall back with
// FALL_G times that, and fly at AIR_RUN of the run. A full-speed jump on the
// flat then carries about 3.3 m: from a platform's edge you land around the
// middle of the next one, where the levels' targets are (2.4-2.7 m from the
// edge on average). The old jump carried 4.7 m and ended on the far edge.
export const PHYS = Object.freeze({
  DT: 1 / 120,
  GRAVITY: 30,
  JUMP_V: 10.0,       // apex ~1.67 m
  JUMP_CUT_V: 6.0,    // releasing jump early caps upward speed to this
  AIR_JUMP_V: 9.33,   // double jump: one extra jump in mid-air, ~1.45 m
  AIR_JUMPS: 1,
  RUN: 6.2,
  ACC_GROUND: 55,
  DEC_GROUND: 42,
  ACC_AIR: 18,        // air control: steering towards a new direction
  AIR_BRAKE: 32,      // stick pulled back in the air: a quick stop that does not drift backwards
  DEC_AIR: 7,         // stick let go in the air: a gentle slow-down
  AIR_RUN: 0.9,       // top speed in the air, as a share of the run
  FALL_G: 1.7,        // gravity is stronger on the way down: a shorter, snappier arc
  MAX_FALL: 30,
  COYOTE: 0.12,       // can still jump this long after walking off an edge
  BUFFER: 0.15,       // a jump pressed this long before landing still fires
  RADIUS: 0.32,
  HEIGHT: 1.7,
  STEP: 0.32,         // ledges lower than this are climbed automatically
  SUPPORT: 0.72,      // fraction of radius that must overlap ground to stand
  BOUNCE_V: 18.26,   // a mushroom or pad still throws you ~5.6 m up
  WORLD_R: 150,
});

export const CRUMBLE_DELAY = 0.7;
export const CRUMBLE_RESPAWN = 3.5;
export const RESPAWN_DROP = 8;     // normal mode: respawn when this far below checkpoint
export const FALL_MSG_DROP = 8;    // show "-N m" when a fall is at least this big
export const LEVEL_VERSION = 9;  // 7: the tower is 1000 m tall; 8: wider gaps between the steps; 9: room over the head, real cranes
export const TAU = Math.PI * 2;

// Pattern ids used by the platform shader.
export const PAT = Object.freeze({
  NORMAL: 0, BOUNCE: 1, CRUMBLE: 2, BLINK: 3, CHECK: 4, NONE: 5, SPIN: 6, GOAL: 7,
  BOOST: 8, LIFT: 9, BEAT: 10,
});
