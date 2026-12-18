import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

const out = 'dist';
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync('public', out, { recursive: true });
await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: !process.env.DEV,
  format: 'iife',
  target: ['chrome90', 'safari15'],
  outfile: `${out}/game.js`,
  legalComments: 'none',
  // the online room server (server/worker.mjs): its wss:// address, given by the
  // release workflow after it deploys the server; without it online play waits
  // (and the version the release is built as, shown on the screen about the game)
  define: { __RELAY__: JSON.stringify(process.env.RELAY_URL || ''), __VERSION__: JSON.stringify(process.env.APP_VERSION || '') },
  logLevel: 'info',
});
