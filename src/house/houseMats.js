// THE GIANT'S HOUSE: the materials by key. "kind:#colour" (paint, matte, gloss,
// plastic, wax, paper, foam, fabric, rubber, leaf, thread), "metal:name", or
// a named one (wood, bread, honey, sugar...). Each key is made once.
import * as THREE from 'three';
import {
  woodTex, pagesTex, recordTex, blockTex, matchTex, toastTex, grilleTex, corkTex, brickTex, plasterTex,
} from './houseTextures.js';

const METAL = {
  silver: [0xd8dadf, 0.22], gold: [0xe0b04a, 0.25], copper: [0xc8743e, 0.3], brass: [0xc9a24a, 0.3],
  steel: [0xb8bcc2, 0.32], iron: [0x4a4a4e, 0.55],
};
// plain colours that can share a vertex-coloured material (fewer draws):
// key -> [kind, colour]
export const VC_ALIAS = {
  sugar: ['matte', '#fbfbf6'], bread: ['matte', '#b8793a'], terracotta: ['matte', '#b85a32'],
  black: ['paint', '#121214'], ceramic: ['gloss', '#f6f6f2'], thimble: ['metal', '#cfd2d8'],
};
for (const [k, [c]] of Object.entries(METAL)) VC_ALIAS['metal:' + k] = ['metal', '#' + c.toString(16).padStart(6, '0')];
const KIND = {
  metal: { metalness: 1, roughness: 0.32 },
  paint: { roughness: 0.6 }, matte: { roughness: 0.92 }, gloss: { roughness: 0.18 }, plastic: { roughness: 0.34 },
  wax: { roughness: 0.55 }, paper: { roughness: 0.85 }, foam: { roughness: 1 }, fabric: { roughness: 0.95 },
  rubber: { roughness: 0.8 }, leaf: { roughness: 0.75 }, thread: { roughness: 0.9 },
};

export class HouseMats {
  constructor() {
    this.cache = new Map();
    this.wood = { wood: woodTex('#a8743f'), woodDark: woodTex('#5e3a20'), woodLight: woodTex('#d0a670') };
    for (const t of Object.values(this.wood)) t.repeat.set(1 / 6, 1 / 6);
    this.glows = [];      // the blinking lights: on, warning, off
  }
  tex(t, rep = 1) { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rep, rep); return c; }
  get(key) {
    if (this.cache.has(key)) return this.cache.get(key);
    const m = this.make(key);
    this.cache.set(key, m);
    return m;
  }
  make(key) {
    const S = (o) => new THREE.MeshStandardMaterial(o);
    const [kind, arg] = key.split(':');
    // the same, one colour per vertex: many colours in one draw (see Batcher)
    if (kind === 'vc') return S({ color: 0xffffff, vertexColors: true, metalness: 0, ...KIND[arg] });
    if (kind === 'metal') { const [c, r] = METAL[arg] || METAL.steel; return S({ color: c, metalness: 1, roughness: r }); }
    if (KIND[kind]) return S({ color: arg, metalness: 0, ...KIND[kind] });
    if (kind === 'record') return S({ map: recordTex(['#d8352a', '#2a6ad8', '#e8b41a', '#2e9a4a'][+arg % 4]), roughness: 0.3 });
    if (kind === 'block') {
      const L = [['A', '#d63a2a'], ['B', '#2a6ad6'], ['C', '#2e9a3e'], ['D', '#e8a21a']][+arg % 4];
      return S({ map: blockTex(L[0], L[1]), roughness: 0.6 });
    }
    switch (key) {
      case 'wood': case 'woodDark': case 'woodLight': return S({ map: this.wood[key], roughness: 0.62 });
      case 'sugar': return S({ color: 0xfbfbf6, roughness: 0.95 });
      case 'bread': return S({ color: 0xb8793a, roughness: 0.9 });
      case 'toast': return S({ map: toastTex(), roughness: 0.85 });
      case 'honey': return S({ color: 0xe8941a, roughness: 0.08, metalness: 0, emissive: 0x4a2400, emissiveIntensity: 0.4 });
      case 'slime': return S({ color: 0x5fe04a, roughness: 0.1, emissive: 0x0f3a08, emissiveIntensity: 0.5 });
      case 'cookie': return S({ color: 0xd09a5a, roughness: 0.9 });
      case 'ceramic': return S({ color: 0xf6f6f2, roughness: 0.18 });
      case 'glass': return S({ color: 0xcfe6ee, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false });
      case 'black': return S({ color: 0x121214, roughness: 0.5 });
      case 'white': return S({ color: 0xf2f2ee, roughness: 0.55 });
      case 'cream': return S({ color: 0xf0e6cc, roughness: 0.5 });
      case 'counter': return S({ color: 0xd8d4cc, roughness: 0.3 });
      case 'steel': return S({ color: 0xc2c6cc, metalness: 0.9, roughness: 0.35 });
      case 'brass': return S({ color: 0xc9a24a, metalness: 1, roughness: 0.3 });
      case 'pages': return S({ map: this.tex(pagesTex(), 1), roughness: 0.9 });
      case 'match': return S({ map: matchTex(), roughness: 0.8 });
      case 'cork': { const t = corkTex(); t.repeat.set(0.35, 0.35); return S({ map: t, roughness: 0.95 }); }
      case 'grille': return S({ map: grilleTex(), color: 0x9a9aa0, metalness: 0.8, roughness: 0.4, transparent: true, alphaTest: 0.5 });
      case 'thimble': return S({ color: 0xcfd2d8, metalness: 1, roughness: 0.38 });
      case 'cardboard': return S({ color: 0xb8915e, roughness: 0.95 });
      case 'terracotta': return S({ color: 0xb85a32, roughness: 0.85 });
      case 'verdigris': return S({ color: 0x4f8f78, metalness: 0.5, roughness: 0.55 });
      case 'shade': return S({ color: 0xf4e6c8, roughness: 0.8, side: THREE.DoubleSide, emissive: 0xffd48a, emissiveIntensity: 0.35 });
      case 'sofa': return S({ color: 0x7a2e2a, roughness: 0.95 });
      case 'cushion': return S({ color: 0xd8b46a, roughness: 0.95 });
      case 'curtain': return S({ color: 0x8a2a3a, roughness: 0.95 });
      case 'blue': return S({ color: 0x2a5aa8, roughness: 0.25 });
      case 'rug': return S({ color: 0x9a3a2a, roughness: 1 });
      case 'rugK': return S({ color: 0xf2c84a, roughness: 1 });
      case 'blanket': return S({ color: 0x3a8ad0, roughness: 0.95 });
      case 'paintBlue': return S({ color: 0x6aa8d8, roughness: 0.55 });
      case 'red': return S({ color: 0xc8352a, roughness: 0.5 });
      case 'yellow': return S({ color: 0xf2c42a, roughness: 0.5 });
      case 'teddy': return S({ color: 0x9a6a3a, roughness: 1 });
      case 'sheet': return S({ color: 0xe8e6e0, roughness: 0.9 });
      case 'bulb': return S({ color: 0xfff4d8, emissive: 0xffe0a0, emissiveIntensity: 2.2 });
      case 'mirror': return S({ color: 0xffffff, metalness: 1, roughness: 0.04 });
      case 'screen': return S({ color: 0x0a0f1a, emissive: 0x22406a, emissiveIntensity: 0.6, roughness: 0.15 });
      case 'brick': { const t = brickTex(); t.repeat.set(1 / 14, 1 / 14); return S({ map: t, roughness: 0.9 }); }
      case 'stone': return S({ color: 0x9a948a, roughness: 0.85 });
      case 'plaster': return S({ map: this.tex(plasterTex(), 1 / 30), roughness: 0.95 });
      case 'glow': {
        // the blinking lights share three looks: on, about to go out, off
        const mk = (e, k) => S({ color: 0xfff4c8, emissive: e, emissiveIntensity: k, roughness: 0.4 });
        this.glows = [mk(0xffe28a, 1.6), mk(0xff8a2a, 1.8), S({ color: 0x3a3a40, roughness: 0.6, transparent: true, opacity: 0.35, depthWrite: false })];
        return this.glows[0];
      }
      default: return S({ color: 0xcccccc, roughness: 0.7 });
    }
  }
}
