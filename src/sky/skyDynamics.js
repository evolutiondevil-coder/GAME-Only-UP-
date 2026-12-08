// „НЕБЕСЕН ПЪТ“ — движенията, които другите карти нямат. Вика се СЛЕД
// updateDynamics от level.js, в същата стъпка: тя вече е запомнила старите
// позиции (px, py, pz), а тук само се задават новите. Така физиката вози
// героя върху тези платформи точно както върху всички останали.
const TAU = Math.PI * 2;

export function updateSkyDynamics(dyn, T) {
  for (let i = 0; i < dyn.length; i++) {
    const c = dyn[i];
    switch (c.kind) {
      case 'bob': {
        // кошница под свободен балон: бавно се носи в малък кръг и леко подскача
        const w = TAU / c.period, a = w * T + c.phase;
        c.x = c.ax + Math.sin(a) * c.bobA;
        c.z = c.az + Math.sin(a * 0.77 + c.phase * 1.3) * c.bobA * 0.7;
        c.y = c.ay + Math.sin(a * 1.31 + 0.6) * c.bobY;
        break;
      }
      case 'pendulum': {
        // дъска на две въжета: махало около точката на окачване (ox, oy, oz)
        const th = c.amp * Math.sin(TAU * T / c.period + c.phase);
        const s = Math.sin(th) * c.len;
        c.x = c.ox + c.wnx * s;
        c.z = c.oz + c.wnz * s;
        c.y = c.oy - Math.cos(th) * c.len - c.hy;
        c.tilt = th;          // за картината: дъската се накланя с въжетата
        break;
      }
    }
  }
}

// в покой (за теста за достижимост и за менюто)
export function restSkyDynamics(dyn) {
  for (const c of dyn) {
    if (!c.rest) continue;
    c.x = c.ax; c.y = c.ay; c.z = c.az;
    c.px = c.x; c.py = c.y; c.pz = c.z;
  }
}
