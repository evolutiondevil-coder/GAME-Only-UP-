// The game built for the trailer: the same code, with a few of its insides within
// reach of the director (tools/trailer/director.js). Nothing of this is in the game itself.
//   node tools/trailer/build.mjs [folder]
import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
const out = process.argv[2] || '/tmp/tr/game';
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync('public', out, { recursive: true });
const reach = `
import { footprintHit } from './physics.js';
import { resetDynamics as resetDyn1 } from './level.js';
window.__tr = { THREE, PHYS, HEROES, stepPlayer, createPlayer, placePlayer, footprintHit, groundBelow, nearby, cols, mp, G, player, level, rig, camera, view, input, world, renderer, scene, settings, profile, sparkles, fxView, trail, landing, fireworks, syncHero, copyPrev, MAP, WORLD, course, heroTop, respawn, pickups, pet, physicsStep, keepHat, wearOutfit, wearHat, wearBack, stepDyn, moveDyn };
`;
await esbuild.build({
  entryPoints: ['src/main.js'], bundle: true, format: 'iife', target: ['chrome120'], outfile: out + '/game.js', legalComments: 'none',
  define: { __RELAY__: '""', __VERSION__: '""' }, logLevel: 'warning',
  plugins: [{ name: 'reach', setup(b) { b.onLoad({ filter: /src\/main\.js$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8').replace("if (G.mp) G.mp.onGoal(); else win(); }", "if (!window.DIR) win(); }") + reach, loader: 'js' })); } }],
});
