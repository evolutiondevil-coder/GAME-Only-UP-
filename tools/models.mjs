// Builds the modelled props: every art/sculta/<set>/*.sculta script is run
// through the Sculta modeller (a separate program; it is only used here and is
// not part of the game) into a GLB, and the GLBs are packed into
// src/<set>/<set>Models.js, which the game reads with src/real/models.js.
//
//   node tools/models.mjs river --sculta /path/to/sculta/bin/sculta.mjs
//   node tools/models.mjs river --glb /dir/with/glbs     (pack GLBs made already)
//   node tools/models.mjs body --packed                  (only simplify the packed file again)
//
// The sets in SIMPLIFY (tools/simplify.mjs) get fewer triangles where the
// surface hardly bends (the heroes are drawn every frame, twice with the shadow).
//
// The packed file is committed: building the game does not need Sculta.
// Packed: per model, one piece per material, positions as int16 inside the
// piece's box, uint16 indices, no normals (the modeller splits the vertices
// at hard edges, so the game gets them back from the shared ones).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { simplifyPiece, SIMPLIFY } from './simplify.mjs';

const args = process.argv.slice(2);
const set = args[0];
const opt = (k) => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : null; };
if (!set) throw new Error('usage: node tools/models.mjs <set> (--sculta <sculta.mjs> | --glb <dir>)');
const src = join('art/sculta', set);
const names = readdirSync(src).filter((f) => f.endsWith('.sculta')).map((f) => basename(f, '.sculta')).sort();

const packed = args.includes('--packed');
let glbDir = opt('--glb');
if (!glbDir && !packed) {
  const sculta = opt('--sculta') || process.env.SCULTA;
  if (!sculta) throw new Error('give --sculta <path to sculta.mjs> (or SCULTA=...), or --glb <dir>');
  glbDir = mkdtempSync(join(tmpdir(), 'models-'));
  for (const n of names) {
    execFileSync('node', [sculta, 'eval', '--scene', '--strict', '--out', join(glbDir, n + '.glb'), join(src, n + '.sculta')], { stdio: ['ignore', 'ignore', 'inherit'] });
  }
}

// one GLB -> pieces in glTF's frame (Y up), merged per material
function pack(file) {
  const b = readFileSync(file);
  const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + jl).toString());
  const bin = b.subarray(20 + jl + 8);
  const acc = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView];
    const off = bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0);
    const n = a.count * { SCALAR: 1, VEC3: 3 }[a.type];
    const T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType];
    return new T(bin.buffer.slice(off, off + n * T.BYTES_PER_ELEMENT));
  };
  const byMat = new Map();
  for (const node of j.scenes[0].nodes.map((k) => j.nodes[k])) {
    if (node.matrix || node.translation || node.rotation || node.scale) throw new Error(file + ': node transforms are not handled');
    for (const pr of j.meshes[node.mesh].primitives) {
      const m = j.materials[pr.material].name;
      if (!byMat.has(m)) byMat.set(m, { pos: [], idx: [] });
      const e = byMat.get(m), base = e.pos.length / 3;
      for (const v of acc(pr.attributes.POSITION)) e.pos.push(v);
      for (const k of acc(pr.indices)) e.idx.push(base + k);
    }
  }
  const out = [];
  let tris = 0;
  for (const [m, { pos, idx }] of byMat) {
    if (pos.length / 3 > 65535) throw new Error(file + ': ' + m + ' has too many vertices');
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
    const ext = hi.map((v, k) => v - lo[k] || 1e-6);
    const q = new Int16Array(pos.length);
    pos.forEach((v, i) => { q[i] = Math.round((v - lo[i % 3]) / ext[i % 3] * 65534 - 32767); });
    const r5 = (v) => Math.round(v * 1e5) / 1e5;
    out.push({ m, b: [...lo.map(r5), ...ext.map(r5)], p: Buffer.from(q.buffer).toString('base64'), i: Buffer.from(Uint16Array.from(idx).buffer).toString('base64') });
    tris += idx.length / 3;
  }
  return { out, tris };
}

const dest = join('src', set, set + 'Models.js');
const NAME = set.toUpperCase() + '_MODELS';
const MARK = '// Simplified: ';
const lod = SIMPLIFY[set];
let old = null;
if (packed) {
  if (readFileSync(dest, 'utf8').includes(MARK)) throw new Error(dest + ' is simplified already: pack it from the modeller again');
  old = (await import(pathToFileURL(join(process.cwd(), dest)).href))[NAME];
}
const models = {};
let total = 0;
for (const n of names) {
  let out, tris;
  if (old) {
    if (!old[n]) throw new Error('missing ' + n + ' in ' + dest);
    out = old[n];
    tris = out.reduce((s, q) => s + Buffer.from(q.i, 'base64').length / 6, 0);
  } else {
    const f = join(glbDir, n + '.glb');
    if (!existsSync(f)) throw new Error('missing ' + f);
    ({ out, tris } = pack(f));
  }
  let note = '';
  if (lod) {
    const before = tris;
    tris = 0;
    out = await Promise.all(out.map(async (q) => { const r = await simplifyPiece(q, { ratio: lod[0], error: lod[1] }); tris += r.after; return r.piece; }));
    note = ` (from ${before})`;
  }
  models[n] = out;
  total += tris;
  console.log(n.padEnd(12), String(tris).padStart(6), 'triangles' + note, out.map((q) => q.m).join(', '));
}
writeFileSync(dest, `// Generated by tools/models.mjs from art/sculta/${set}/: do not edit.\n` +
  `// Read with modelParts() (src/real/models.js).\n` +
  (lod ? `${MARK}at most ${lod[0]} of the triangles, the surface within ${lod[1]} of each piece's size.\n` : '') +
  `export const ${NAME} = {\n${names.map((n) => `  ${n}: ${JSON.stringify(models[n])},`).join('\n')}\n};\n`);
console.log('wrote', dest, readFileSync(dest).length, 'bytes,', total, 'triangles in all');
