// The animals' rig, built from the numbers they were sculpted with
// (art/sculpt/beast.mjs: INFO.rig): a body, a neck, a head with two ears, four
// legs of three joints, a tail of n, perhaps wings. And how their coats are
// painted: one material over the whole animal, its colours laid out in GLSL.
import * as THREE from 'three';
import { sewn, zoned, furMat, std } from './paint.js';

const tailTurn = (R, i) => (i ? (R.cat ? -0.18 - (i > 5 ? 0.62 : 0) : R.tailBend ?? -0.15) : R.tailRest);

export function quadRig(I, extra = {}) {
  const R = I.rig, root = new THREE.Group(), body = new THREE.Group(), J = { body }, turn = [];
  root.add(body); root.scale.setScalar(R.scale);
  const g = (k, parent, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); J[k] = o; turn.push([o, rx, ry, rz]); o.rotation.set(rx, ry, rz); return o; };
  const neck = g('neck', body, 0, R.neck[0], R.neck[1], R.neckRest), head = g('head', neck, 0, R.head[0], 0, R.headRest);
  head.scale.setScalar(R.head[1]);
  const legs = {}, ears = [], tail = [], wings = [];
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    if (R.ears) { const [[x, y, z], [rx, ry, rz]] = R.ears; ears.push(g('ea' + s, head, sx * x, y, z, rx, sx * ry, sx * rz)); }
    for (const k of ['F', 'H']) {
      const [a, b] = R[k], ru = R.ru[k], rl = R.rl[k];
      const u = g('u' + k + s, body, sx * R['x' + k], R['jY' + k], k === 'F' ? R.zF : -R.zH, ru, 0, k === 'H' ? sx * (R.splay || 0) : 0);
      const l = g('l' + k + s, u, 0, -a, 0, rl), p = g('p' + k + s, l, 0, -b, 0, -ru - rl, k === 'H' ? sx * (R.toe || 0) : 0);
      legs[s + k] = { u, l, p, a, b, ru, rl };
    }
    if (R.wings) { const [[x, y, z], [rx, ry, rz]] = R.wings; wings.push({ g: g('wi' + s, body, sx * x, y, z, rx, sx * ry, sx * rz), sx }); }
  }
  if (R.tail) for (let i = 0, P = body; i < R.tail[0]; i++) { P = g('t' + i, P, 0, i ? -R.tail[1] : R.tail[2], i ? 0 : R.tail[3], tailTurn(R, i)); tail.push(P); }
  const r = {
    ...R, root, body, quad: true, legs, ears, tail, P: {}, neck, head, update: null, calm: !!R.cat, joints: J,
    // the pose it was sculpted in, at its own size (skin.js: restFrames)
    pose0: (on) => { root.scale.setScalar(on ? 1 : R.scale); for (const [o, x, y, z] of turn) o.rotation.set(x, y, z); },
    ...extra,
  };
  if (wings.length) r.wings = wings;
  return r;
}

const f = (v) => v.toFixed(5);
/** GLSL: a point of the body (p, as sculpted) in the frame of a joint; mirrored ones fold onto the left side (ax) */
export function into(r, name) {
  const q = r.rest[name], e = q.i.elements;
  return `(mat3(${[0, 1, 2, 4, 5, 6, 8, 9, 10].map((i) => f(e[i])).join()}) * vec3(${/L$/.test(name) ? 'ax' : 'p.x'}, p.y, p.z) + vec3(${f(e[12])}, ${f(e[13])}, ${f(e[14])}))`;
}
export const BEAST_FN = `
#define EL(q, c, k) (1.0 - smoothstep(0.8, 1.2, length(((q) - (c)) / (k))))
`;
/** a coat painted whole: code sets col (and hR, hM, hK, hH, hF: which way the hair lies, 0 along the body, 1 down); cs its colours, uZ0.. */
export const coat = (base, code, cs, mat = furMat(base)) => sewn(mat, [{ g: BEAST_FN + code, cs }]);

/** the eyes: balls painted with an iris (and a slit or a round pupil), lying behind the sculpted lids */
export function beastEyes(r, I, o) {
  const T = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-(I.eye.pitch || 0), I.eye.yaw, 0)).elements, ax = (k) => [0, 1, 2].map((i) => f(T[k * 4 + i])).join();
  const E = I.eye, R = E.r, ir = o.iris || 0.86, pu = o.pupil || 0.42;
  const m = zoned(std(o.white || 0xe8e0d4, 0.1), [{ g: `
    vec3 d = vec3(ax, p.y, p.z) - vec3(${E.c.map(f).join()}), q = vec3(dot(d, vec3(${ax(0)})), dot(d, vec3(${ax(1)})), dot(d, vec3(${ax(2)}))) / ${f(R)}; float sd = sign(p.x), r = length(q.xy), a = atan(q.y, q.x), in1 = smoothstep(${f(ir)}, ${f(ir * 0.95)}, r);
    float ray = 0.5 + 0.5 * sin(a * 21.0 + sin(a * 8.0) * 2.2);
    vec3 irc = mix(uZ0, uZ2, clamp(0.28 * ray + smoothstep(0.05, -0.55, q.y) * 0.8, 0.0, 1.0));
    irc = mix(irc, uZ1, smoothstep(${f(ir * 0.66)}, ${f(ir)}, r) * 0.9 + smoothstep(0.1, 0.8, q.y) * 0.5);
    col = mix(col, irc, in1); ${o.glow ? `zEm += irc * in1 * ${f(o.glow)};` : ''}
    float pp = ${o.flat ? `length(q.xy / vec2(${f(pu * 1.35)}, ${f(pu * 0.8)}))` : o.slit ? `length(q.xy / vec2(${f(pu * 0.42)}, ${f(pu * 1.75)}))` : `length(q.xy) / ${f(pu)}`}; float pk = smoothstep(1.06, 0.92, pp); col = mix(col, vec3(0.004), pk); ${o.glow ? 'zEm *= 1.0 - pk;' : ''}
    float sh = mix(0.4, 1.0, smoothstep(0.75, 0.05, q.y)); col *= sh; zEm *= sh;
    float gl = smoothstep(0.2, 0.13, length(q.xy - vec2(0.24 * sd, 0.32))) + 0.45 * smoothstep(0.12, 0.05, length(q.xy + vec2(0.26 * sd, 0.3)));
    zEm += vec3(gl); hR = 0.05;`, cs: [o.color, o.dark, o.light] }]);
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(R, 20, 14), m);
    e.position.set(sx * E.c[0], E.c[1], E.c[2]); e.rotation.set(-(E.pitch || 0), sx * E.yaw, 0);
    r.head.add(e);
  }
}
