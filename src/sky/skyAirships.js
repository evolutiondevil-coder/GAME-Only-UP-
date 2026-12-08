// „НЕБЕСЕН ПЪТ“ — дирижаблите (първият над пристана и базите в Зона 2) и
// перките на базите. Геометрията е обща за всички: всеки дирижабъл е няколко
// меша с едни и същи буфери. Далечните не се рисуват (мъглата ги крие).
import * as THREE from 'three';
import { box, cylinder, merge, place } from '../real/geometry.js';
import { rod, PAINT } from '../real/platforms.js';
import { HULL } from './skyPieces.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const STEEL = 'painted:' + PAINT.grey, DARK = 'painted:' + PAINT.dark, YELLOW = 'painted:' + PAINT.yellow;

export class Airships {
  constructor(world) {
    this.world = world;
    const { scene, lib, level } = world;
    // --- общите части
    const hull = new THREE.LatheGeometry(HULL.map(([y, r]) => new THREE.Vector2(r, y)), 24).rotateZ(-Math.PI / 2);
    hull.computeVertexNormals();
    // плат с шевове по дължината
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const cg = cv.getContext('2d');
    cg.fillStyle = '#c4c1b8'; cg.fillRect(0, 0, 256, 64);
    for (let i = 0; i < 12; i++) { cg.fillStyle = 'rgba(0,0,0,0.12)'; cg.fillRect(0, (i / 12) * 64, 256, 1.5); }
    for (let i = 0; i < 8; i++) { cg.fillStyle = 'rgba(0,0,0,0.07)'; cg.fillRect((i / 8) * 256, 0, 2, 64); }
    const ht = new THREE.CanvasTexture(cv); ht.colorSpace = THREE.SRGBColorSpace; ht.wrapS = ht.wrapT = THREE.RepeatWrapping;
    const hullMat = new THREE.MeshStandardMaterial({ map: ht, roughness: 0.7, metalness: 0.05 });
    const fins = [];
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      fins.push(place(box(7, 0.22, 4.2, 0.05, [2, 2]), -19, Math.sin(a) * 4.6, Math.cos(a) * 4.6, 0, a, 0));
    }
    // (гладка боя: текстурата с маска на петна изглежда като шарка от толкова близо)
    const finMat = new THREE.MeshStandardMaterial({ color: 0x7e2a1d, roughness: 0.55, metalness: 0.1 });
    const finGeo = merge(fins);
    // гондола, двигатели и рамената им (стомана)
    const steelParts = [place(box(9, 2.4, 3.0, 0.4, [2, 2]), 1, -7.9, 0)];
    for (const s of [-1, 1]) {
      steelParts.push(place(cylinder(0.55, 2.6, 0.2, [1, 1], 12).rotateZ(Math.PI / 2), -2, -6.2, s * 5.2));
      steelParts.push(rod(V(-2, -6.2, s * 4.7), V(-2, -7.4, s * 1.5), 0.08, 6));
    }
    const steelGeo = merge(steelParts);
    const winGeo = place(box(7.4, 0.7, 3.04, 0.05, [2, 2]), 1, -7.7, 0);
    const blades = [];
    for (let k = 0; k < 3; k++) blades.push(place(box(0.08, 2.6, 0.32, 0.02, [1, 1]), 0, 0, 0, 0, (k / 3) * Math.PI * 2));
    const propGeo = merge(blades);
    const steel = lib.get(STEEL, true), dark = lib.get(DARK, true);
    world.extraMats.push(hullMat, finMat);

    this.ships = [];
    for (const a of level.airships) {
      const g = new THREE.Group();
      g.position.set(a.x, a.y, a.z);
      g.rotation.y = a.yaw;
      g.scale.setScalar(a.s || 1);
      g.add(new THREE.Mesh(hull, hullMat));
      g.add(new THREE.Mesh(finGeo, finMat));
      g.add(new THREE.Mesh(steelGeo, steel));
      g.add(new THREE.Mesh(winGeo, dark));
      const props = [];
      for (const s of [-1, 1]) {
        const hub = new THREE.Group();
        hub.position.set(-3.45, -6.2, s * 5.2);
        const prop = new THREE.Mesh(propGeo, dark);
        prop.rotation.y = Math.PI / 2;
        hub.add(prop);
        g.add(hub);
        props.push(prop);
      }
      scene.add(g);
      this.ships.push({ a, g, props, r: 26 * (a.s || 1) });
    }

    // --- перките на базите: рамка-порта (неподвижна) и витло, което се върти
    const fanParts = [];
    const bladeDark = [], bladeTip = [];
    const R0 = level.fans.length ? level.fans[0].R : 2.4;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      // лопатка по местната ос x (в равнината XY), върти се около z
      const b = box(R0 - 0.65, 0.3, 0.07, 0.02, [1, 1]).translate((R0 - 0.65) / 2 + 0.3, 0, 0);
      const t = box(0.35, 0.31, 0.075, 0.01, [1, 1]).translate(R0 - 0.35 / 2, 0, 0);
      bladeDark.push(b.rotateZ(a)); bladeTip.push(t.rotateZ(a));
    }
    bladeDark.push(cylinder(0.32, 0.5, 0.05, [1, 1], 12).rotateX(Math.PI / 2));
    const fanDark = merge(bladeDark), fanTip = merge(bladeTip);
    this.fans = [];
    level.fans.forEach((f) => {
      const ship = level.airships[f.ship];
      const lx = -f.az, lz = f.ax;                 // встрани от пътя
      const top = f.y + f.R + 0.35;
      // пилоните стъпват на корпуса
      const hullTop = (ox, oz) => {
        const dx = ox - ship.x, dz = oz - ship.z;
        const cs = Math.cos(ship.yaw), sn = Math.sin(ship.yaw);
        const lxx = dx * cs - dz * sn, lzz = dx * sn + dz * cs;
        let r = 0;
        for (let i = 0; i + 1 < HULL.length; i++) if (lxx >= HULL[i][0] && lxx <= HULL[i + 1][0]) r = HULL[i][1] + (HULL[i + 1][1] - HULL[i][1]) * (lxx - HULL[i][0]) / (HULL[i + 1][0] - HULL[i][0]);
        return ship.y + Math.sqrt(Math.max(0, r * r - lzz * lzz));
      };
      for (const s of [-1, 1]) {
        const px = f.x + lx * f.gate * s, pz = f.z + lz * f.gate * s;
        fanParts.push({ geo: rod(V(px, hullTop(px, pz) - 0.3, pz), V(px, top, pz), 0.1, 6), mat: STEEL });
        fanParts.push({ geo: place(box(0.32, 0.6, 0.32, 0.03, [1, 1]), px, top - 0.6, pz), mat: YELLOW });
      }
      fanParts.push({ geo: rod(V(f.x - lx * f.gate, top, f.z - lz * f.gate), V(f.x + lx * f.gate, top, f.z + lz * f.gate), 0.1, 6), mat: STEEL });
      // стойката на оста: от гредата надолу зад диска, после оста напред до главината
      const bx = f.x - f.ax * 0.55, bz = f.z - f.az * 0.55;
      fanParts.push({ geo: rod(V(bx, top, bz), V(bx, f.y, bz), 0.08, 6), mat: STEEL });
      fanParts.push({ geo: rod(V(bx, f.y, bz), V(f.x, f.y, f.z), 0.07, 6), mat: DARK });
      fanParts.push({ geo: place(cylinder(0.3, 0.8, 0.05, [1, 1], 12), bx, f.y, bz), mat: DARK });   // моторът
      const g = new THREE.Group();
      g.position.set(f.x, f.y, f.z);
      g.rotation.y = Math.atan2(f.ax, f.az) + Math.PI;     // местната x е встрани от пътя (както в skyWeather)
      const spin = new THREE.Group();
      spin.add(new THREE.Mesh(fanDark, dark));
      spin.add(new THREE.Mesh(fanTip, lib.get(YELLOW, true)));
      spin.scale.setScalar(f.R / R0);
      g.add(spin);
      scene.add(g);
      this.fans.push({ f, g, spin });
    });
    this.fanParts = fanParts;
    // за звука и за менюто: първият дирижабъл (над пристана)
    this.first = this.ships.length ? this.ships[0].g : null;
  }

  // най-близкият дирижабъл или перка до точка (за бръмченето на двигателите)
  nearestDist(p) {
    let best = Infinity;
    for (const s of this.ships) {
      const d = Math.hypot(s.a.x - p.x, s.a.y - p.y, s.a.z - p.z) - 8;
      if (d < best) best = d;
    }
    // перките на базите бръмчат по-силно отблизо
    for (const F of this.fans) {
      const d = (Math.hypot(F.f.x - p.x, F.f.y - p.y, F.f.z - p.z) - 3) * 0.6;
      if (d < best) best = d;
    }
    return Math.max(0, best);
  }

  // t: времето на картината; T: часовникът на опасностите (за перките); D: докъде се вижда
  update(t, T, cam, D, fanAngle) {
    for (const s of this.ships) {
      const dx = s.a.x - cam.x, dy = s.a.y - cam.y, dz = s.a.z - cam.z, lim = D + s.r;
      s.g.visible = dx * dx + dy * dy + dz * dz < lim * lim;
      if (s.g.visible) for (const p of s.props) p.rotation.x = t * 2.4;
    }
    for (const F of this.fans) {
      const dx = F.f.x - cam.x, dy = F.f.y - cam.y, dz = F.f.z - cam.z;
      F.g.visible = dx * dx + dy * dy + dz * dz < 140 * 140;
      if (F.g.visible) F.spin.rotation.z = fanAngle(F.f, T);
    }
  }
}
