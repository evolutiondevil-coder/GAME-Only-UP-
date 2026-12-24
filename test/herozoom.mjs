// The hero screen: the hero seen close with two fingers (heroes/zoom.js), and
// the spotlights' code really gets into the shaders of what a hero wears
// (heroes/studio.js replaces a line of three's: a new version could lose it).
import assert from 'node:assert';
import * as THREE from 'three';
import { HeroZoom, ZOOM_MAX } from '../src/heroes/zoom.js';
import { studioLit, studioMaterial } from '../src/heroes/studio.js';
import { uberMaterial } from '../src/heroes/paint.js';

const near = (a, b, w, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${w}: ${a} != ${b}`);
const place = (z, x, y) => [(x - z.cx) / z.Z + z.X, (y - z.cy) / z.Z + z.Y];
let found = 0;
const z = new HeroZoom(() => found++);
z.update(0.016, 570, 170, 180, 290);
// what is under the fingers stays under them, near and far again
let p = place(z, 575, 100);
z.at(575, 100, 575, 100, 2.5);
near(z.Z, 2.5, 'as much as the fingers'); assert.ok(found > 0);
{ const q = place(z, 575, 100); near(p[0], q[0], 'the place x'); near(p[1], q[1], 'the place y'); }
p = place(z, 575, 100); z.at(575, 100, 560, 120, 1);
{ const q = place(z, 560, 120); near(p[0], q[0], 'moved together x'); near(p[1], q[1], 'moved together y'); }
// never past the hero, never closer than the most, never smaller than whole
for (const [dx, dy] of [[9000, 0], [-9000, 0], [0, 9000], [0, -9000]]) {
  z.at(500, 100, 500 + dx, 100 + dy, 1);
  assert.ok(Math.abs(z.X) <= z.w * 0.62 && Math.abs(z.Y) <= z.h * 0.56, 'past the hero');
}
z.at(570, 170, 570, 170, 100); near(z.Z, ZOOM_MAX, 'the closest');
z.at(400, 20, 400, 20, 0.001); near(z.Z, 1, 'whole'); near(z.X, 0, 'in the middle'); near(z.Y, 0, 'in the middle');
// it gets there smoothly, whatever the frame rate
for (const dt of [1 / 120, 1 / 20]) {
  z.reset(true); z.at(570, 60, 570, 60, 3);
  let last = 1;
  for (let t = 0; t < 0.5; t += dt) { z.update(dt, 570, 170, 180, 290); assert.ok(z.z >= last && z.z <= z.Z + 1e-9, 'smooth'); last = z.z; }
  near(z.z, 3, 'there in half a second', 0.01);
}
// the light: in every material a hero wears, before the parts are summed up
const compiled = (m, lib) => { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader }; m.onBeforeCompile(sh); return sh; };
const lit = (sh, w) => {
  const f = sh.fragmentShader, a = f.indexOf('if (uStu.x > 0.0)'), b = f.indexOf('vec3 totalDiffuse =');
  assert.ok(a > 0 && b > a && sh.uniforms.uStu && sh.uniforms.uStuP, `${w}: no spotlights`);
};
lit(compiled(uberMaterial('std', true), 'physical'), 'worn things'); lit(compiled(uberMaterial('phys', true), 'physical'), 'worn things, fine');
lit(compiled(studioMaterial(new THREE.MeshStandardMaterial()), 'physical'), 'a canopy');
{ const sh = { uniforms: {}, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; studioLit(sh, 'hAo'); lit(sh, 'a hero'); }
// (the gym's machines share the material, not the light)
assert.ok(!compiled(uberMaterial('std'), 'physical').fragmentShader.includes('uStu'));
assert.notEqual(uberMaterial('std').customProgramCacheKey(), uberMaterial('std', true).customProgramCacheKey());
console.log('herozoom: all passed');
