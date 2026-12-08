// „НЕБЕСЕН ПЪТ“ — времето и опасностите: поривите в бурята, постоянните
// ветрове над нея, светкавиците в гръмоотводите и перките на дирижаблите.
// Всичко зависи само от часовника T (както движещите се платформи), затова
// е еднакво при всеки опит и за призрака. Всяка опасност се предупреждава:
// поривът — 1 s преди удара, светкавицата — 1,5 s (искри и пращене).
import { PHYS } from '../config.js';
import { SKY } from './skyConfig.js';

const TAU = Math.PI * 2;
// число от 0 до 1 за всяко k (едно и също всеки път)
function hash(k, s) {
  let x = Math.imul((k | 0) ^ Math.imul(s, 0x27d4eb2d), 0x9e3779b1);
  x ^= x >>> 15; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

const G = SKY.GUST, L = SKY.LIGHTNING, F = SKY.FAN;
const CYCLE = (G.EVERY[0] + G.EVERY[1]) / 2 + G.LEN;
const BASE_DIR = Math.atan2(SKY.WIND_DIR.Z, SKY.WIND_DIR.X);

export class SkyWeather {
  constructor(level) {
    this.level = level;
    this.events = [];
    // поривът сега: w — предупреждение 0..1, s — сила 0..1, посока (dx, dz)
    this.gust = { k: -1, w: 0, s: 0, dx: 1, dz: 0 };
    this.rods = (level.rods || []).map(() => ({ t: -1, warn: 0, flash: 0 }));
    this.fans = level.fans || [];
    this.winds = level.winds || [];
    this.lastT = -1;
    this.nextFar = -1;
    this.cool = 0;
  }

  // поривът в момента T (без странични ефекти)
  gustAt(T, out = {}) {
    const k = Math.floor(T / CYCLE), t = T - k * CYCLE;
    const span = CYCLE - G.LEN - G.WARN - 0.6;
    const start = G.WARN + 0.3 + hash(k, 1) * span;
    const a = BASE_DIR + (hash(k, 2) - 0.5) * 2 * G.JITTER * Math.PI / 180 + (hash(k, 3) < G.BACK ? Math.PI : 0);
    out.k = k;
    out.dx = Math.cos(a); out.dz = Math.sin(a);
    out.w = t >= start - G.WARN && t < start ? (t - (start - G.WARN)) / G.WARN : 0;
    out.s = t >= start && t < start + G.LEN ? Math.sin(Math.PI * (t - start) / G.LEN) : 0;
    return out;
  }

  // в бурята ли е тази височина (поривите духат само там)
  inStorm(y) { return y > SKY.STORM.BASE - 4 && y < SKY.STORM.TOP; }

  // постоянният вятър в точка (лентите над бурята): { dx, dz, air, ground } или null
  bandAt(x, y, z, T) {
    for (const b of this.winds) {
      if (Math.abs(y - b.y) > b.hy) continue;
      const cs = Math.cos(b.yaw), sn = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z;
      const lx = cs * dx - sn * dz, lz = sn * dx + cs * dz;
      if (Math.abs(lx) > b.hx || Math.abs(lz) > b.hz) continue;
      const k = 0.8 + 0.2 * Math.sin(T * 0.7 + b.ph);     // диша бавно
      return { b, dx: b.dx, dz: b.dz, k };
    }
    return null;
  }

  // веднъж на кадър (преди физиката): поривите, светкавиците, перките
  // p: героят (или null в менюто); y: височината на камерата (за далечните гръмотевици)
  update(T, dt, p, camY) {
    this.events.length = 0;
    if (this.lastT >= 0 && Math.abs(T - this.lastT) > 0.5) this.reset();   // скок във времето (продължаване)
    this.lastT = T;
    // --- порив
    const g = this.gust, prevW = g.w, prevS = g.s;
    this.gustAt(T, g);
    if (this.inStorm(camY)) {
      if (g.w > 0 && prevW === 0) this.events.push({ t: 'gustWarn', dx: g.dx, dz: g.dz });
      if (g.s > 0 && prevS === 0) this.events.push({ t: 'gust', dx: g.dx, dz: g.dz });
      // далечни гръмотевици (само картина и звук)
      if (this.nextFar < 0) this.nextFar = T + 1 + hash(Math.floor(T), 7) * 3;
      if (T >= this.nextFar) {
        const n = Math.floor(T * 10);
        this.events.push({ t: 'thunder', far: true, a: hash(n, 8) * TAU, d: 0.4 + hash(n, 9) * 2.2 });
        this.nextFar = T + L.FAR_EVERY[0] + hash(n, 10) * (L.FAR_EVERY[1] - L.FAR_EVERY[0]);
      }
    } else this.nextFar = -1;
    // --- гръмоотводите: искри преди удара, после удар
    const rods = this.level.rods || [];
    for (let i = 0; i < rods.length; i++) {
      const r = rods[i], st = this.rods[i];
      const t = (((T + r.phase) % r.period) + r.period) % r.period;
      const warn = t > r.period - L.WARN ? (t - (r.period - L.WARN)) / L.WARN : 0;
      const near = Math.abs(camY - r.y0) < 70;
      if (near && warn > 0 && st.warn === 0) this.events.push({ t: 'rodWarn', i, rod: r });
      if (st.t >= 0 && t < st.t) {
        // удар
        st.flash = 1;
        let hit = false;
        if (p && Math.hypot(p.x - r.x, p.z - r.z) < r.r && p.y > r.y0 - 1.2 && p.y < r.y1 + 1) {
          hit = true;
          this.knock(p, p.x - r.x, p.z - r.z, L.KNOCK, L.UP);
        }
        if (near) this.events.push({ t: 'strike', i, rod: r, hit });
      }
      st.t = t; st.warn = warn;
      if (st.flash > 0) st.flash = Math.max(0, st.flash - dt * 4);
    }
    if (this.cool > 0) this.cool -= dt;
  }

  // след физиката: докосна ли героят лопатка на перка
  hazards(p, T) {
    if (!p || this.cool > 0) return;
    const R0 = PHYS.RADIUS + F.BLADE_W / 2;
    for (let i = 0; i < this.fans.length; i++) {
      const f = this.fans[i];
      const ox = p.x - f.x, oz = p.z - f.z;
      if (Math.abs(p.y - f.y) > f.R + 2 || ox * ox + oz * oz > (f.R + 1.5) * (f.R + 1.5)) continue;
      const a = ox * f.ax + oz * f.az;                       // по оста (напред-назад)
      if (Math.abs(a) > R0) continue;
      const l = -ox * f.az + oz * f.ax;                       // встрани в равнината на перката
      const v0 = p.y - f.y, v1 = v0 + PHYS.HEIGHT;            // героят от стъпалата до главата
      let hit = false;
      for (let k = 0; k < f.blades && !hit; k++) {
        const th = this.fanAngle(f, T) + k * TAU / f.blades;
        const cx = Math.cos(th), cy = Math.sin(th);
        for (let s = 0; s <= f.R; s += 0.15) {
          const bl = cx * s, bv = cy * s;
          const dv = bv < v0 ? v0 - bv : bv > v1 ? bv - v1 : 0;
          if ((bl - l) * (bl - l) + dv * dv < R0 * R0) { hit = true; break; }
        }
      }
      if (!hit) continue;
      // отхвърля те назад от равнината на перката (накъдето си дошъл)
      let sgn = a > 0.05 ? 1 : a < -0.05 ? -1 : -Math.sign(p.vx * f.ax + p.vz * f.az) || 1;
      this.knock(p, f.ax * sgn, f.az * sgn, F.KNOCK, F.UP);
      this.cool = F.COOL;
      this.events.push({ t: 'fanHit', i });
      return;
    }
  }

  fanAngle(f, T) { return f.phase + f.omega * T; }

  // тласък: хоризонтално от посоката (dx, dz), плюс нагоре; дъгата е фиксирана за миг
  knock(p, dx, dz, K, up) {
    const d = Math.hypot(dx, dz) || 1;
    if (p.hang) p.hang = null;
    p.vx = dx / d * K; p.vz = dz / d * K; p.vy = up;
    p.grounded = false; p.ground = null; p.coyote = 0;
    p.boost = 0.35;
  }

  // вятърът за физиката (вика се във всяка стъпка): носи героя като платформа
  wind(p, dt, T) {
    let wx = 0, wz = 0, gx = 0, gz = 0;
    if (this.inStorm(p.y)) {
      const g = this.gustAt(T, this._g || (this._g = {}));
      if (g.s > 0) { wx += g.dx * G.AIR * g.s; wz += g.dz * G.AIR * g.s; gx += g.dx * G.GROUND * g.s; gz += g.dz * G.GROUND * g.s; }
    }
    if (this.winds.length && p.y > SKY.STORM.TOP) {
      const b = this.bandAt(p.x, p.y, p.z, T);
      if (b) { wx += b.dx * b.b.air * b.k; wz += b.dz * b.b.air * b.k; gx += b.dx * b.b.ground * b.k; gz += b.dz * b.b.ground * b.k; }
    }
    if (wx === 0 && wz === 0) return;
    if (p.grounded) {
      // на земята: плъзга по-слабо; ако вървиш срещу вятъра — още по-слабо
      const g = Math.hypot(gx, gz);
      const against = Math.max(0, Math.min(1, -(p.vx * gx + p.vz * gz) / (g * PHYS.RUN * 0.5)));
      p.x += gx * (1 - against) * dt; p.z += gz * (1 - against) * dt;
    } else {
      p.x += wx * dt; p.z += wz * dt;
    }
  }

  // вятърът за картината (накъде се навеждат знамената, дъждът): x, z и сила
  visualWind(x, y, z, T, out = {}) {
    out.x = SKY.WIND_DIR.X * 0.25; out.z = SKY.WIND_DIR.Z * 0.25; out.k = 0.25; out.warn = 0;
    if (this.inStorm(y)) {
      const g = this.gust;
      const k = Math.max(g.s, g.w * 0.6);
      out.x = out.x * (1 - k) + g.dx * k * 1.4; out.z = out.z * (1 - k) + g.dz * k * 1.4;
      out.k = 0.4 + k; out.warn = g.w;
    } else if (y > SKY.STORM.TOP) {
      const b = this.bandAt(x, y, z, T);
      if (b) { out.x = b.dx * b.k; out.z = b.dz * b.k; out.k = b.k; }
    }
    return out;
  }

  reset() {
    for (const st of this.rods) { st.t = -1; st.warn = 0; st.flash = 0; }
    this.gust.w = 0; this.gust.s = 0;
    this.nextFar = -1; this.cool = 0;
  }
}
