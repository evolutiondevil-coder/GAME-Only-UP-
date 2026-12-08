// The Java relay of the Wi-Fi host (LanRelay.java) against the same room tests
// as the JavaScript one. Needs a JDK and the org.json jar:
//   JSON_JAR=/path/to/json.jar node test/lanrelay.mjs
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const jar = process.env.JSON_JAR;
if (!jar) { console.log('set JSON_JAR to the org.json jar'); process.exit(2); }
const out = mkdtempSync(join(tmpdir(), 'lanrelay-'));
execFileSync('javac', ['-d', out, '-cp', jar,
  join(root, 'android/app/src/main/java/com/neonspire/game/LanRelay.java'),
  join(root, 'test/lanrelay/RunRelay.java')], { stdio: 'inherit' });
const port = 47000 + Math.floor(Math.random() * 900);
const java = spawn('java', ['-cp', `${out}:${jar}`, 'com.neonspire.game.RunRelay', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok) => java.stdout.on('data', (d) => { if (String(d).includes('ready')) ok(); }));
let code = 1;
try {
  execFileSync('node', [join(root, 'test/room.mjs'), 'tcp:' + port], { stdio: 'inherit' });
  code = 0;
} catch { code = 1; }
java.kill();
process.exit(code);
