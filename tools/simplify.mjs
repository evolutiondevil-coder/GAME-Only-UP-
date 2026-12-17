// Fewer triangles for a packed model piece (tools/models.mjs's format: int16
// positions inside the piece's box, uint16 indices), with meshoptimizer's
// simplifier (MIT; a tool here, not part of the game). The modeller's meshes
// are even all over, so a flat cheek has as many triangles as a knuckle; the
// simplifier takes them out where the surface hardly bends, and never moves it
// by more than `error` (a fraction of the piece's size). Kept vertices keep
// their exact packed values; the open edges (where a part meets the next) stay.
import { MeshoptSimplifier as S } from 'meshoptimizer';

const b64 = (s) => Buffer.from(s, 'base64');

/** a piece { m, b, p, i } with at most `ratio` of its triangles, as long as
 *  the surface moves by no more than `error` of its size */
export async function simplifyPiece(q, { ratio = 0.5, error = 0.004 } = {}) {
  await S.ready;
  const qb = b64(q.p), qp = new Int16Array(qb.buffer, qb.byteOffset, qb.length / 2);
  const ib = b64(q.i), idx = new Uint16Array(ib.buffer, ib.byteOffset, ib.length / 2);
  const n = qp.length / 3;
  // positions in metres (the box's axes are scaled differently)
  const pos = new Float32Array(qp.length);
  for (let k = 0; k < qp.length; k++) { const a = k % 3; pos[k] = q.b[a] + (qp[k] + 32767) / 65534 * q.b[a + 3]; }
  const want = Math.max(3, Math.floor((idx.length / 3) * ratio) * 3);
  const [out] = S.simplify(Uint32Array.from(idx), pos, 3, want, error, ['LockBorder']);
  if (out.length >= idx.length) return { piece: q, before: idx.length / 3, after: idx.length / 3 };
  // drop the vertices no triangle uses any more
  const map = new Int32Array(n).fill(-1), keep = [];
  for (const v of out) if (map[v] < 0) { map[v] = keep.length; keep.push(v); }
  const np = new Int16Array(keep.length * 3);
  keep.forEach((v, j) => { np[j * 3] = qp[v * 3]; np[j * 3 + 1] = qp[v * 3 + 1]; np[j * 3 + 2] = qp[v * 3 + 2]; });
  const ni = new Uint16Array(out.length);
  for (let k = 0; k < out.length; k++) ni[k] = map[out[k]];
  return {
    piece: { m: q.m, b: q.b, p: Buffer.from(np.buffer).toString('base64'), i: Buffer.from(ni.buffer).toString('base64') },
    before: idx.length / 3, after: out.length / 3,
  };
}

// How far each set may go: [ratio, error]. The heroes' bodies and the animals
// are seen close up (the error is 0.25% of a part: a millimetre or two), the
// hats and the things on the back are small on the screen. The river's props
// are already plain.
export const SIMPLIFY = {
  body: [0.4, 0.0025], cat: [0.45, 0.0025], dog: [0.45, 0.0025], fox: [0.45, 0.0025], squirrel: [0.45, 0.0025], dragon: [0.45, 0.0025], frog: [0.45, 0.0025],
  looks: [0.45, 0.003], back: [0.45, 0.003],
  gym: [0.45, 0.008],
};
