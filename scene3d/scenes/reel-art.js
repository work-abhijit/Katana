// Faceless Tactile Documentary 3D PBR Material, Lighting Palette & Stage Library.
// Provides procedural macro textures (parchment, hammered gold, burlap, weathered stone,
// brushed brass, dark obsidian water, teak planks), era lighting palettes, and distinct
// per-beat 3D environmental stages so consecutive cuts never sit on one static background.
import * as THREE from 'three';
import { rng, makeCanvas } from './painters.js';

const TAU = Math.PI * 2;

export const REEL_THEMES = {
  history: {
    name: 'Ancient History — Torchlight Gold & Obsidian',
    bgHex: 0x070504,
    fogHex: 0x0a0705,
    keyHex: 0xf4aa42,
    rimHex: 0xffcf70,
    fillHex: 0x4a2511,
    accentHex: '#f5b041',
    dustHex: 0xffd27d,
    tableMat: 'darkWood',
  },
  tech: {
    name: 'Science & Tech — Dark Glass, Slate & Electric Gold',
    bgHex: 0x060910,
    fogHex: 0x080d17,
    keyHex: 0xf3ba2f,
    rimHex: 0x38bdf8,
    fillHex: 0x102338,
    accentHex: '#f5b041',
    dustHex: 0x93c5fd,
    tableMat: 'obsidian',
  },
  money: {
    name: 'Money & Power — Vault Bronze & Bullion Gold',
    bgHex: 0x070604,
    fogHex: 0x0c0a07,
    keyHex: 0xf5b041,
    rimHex: 0xe6c07b,
    fillHex: 0x162d24,
    accentHex: '#f5b041',
    dustHex: 0xfde68a,
    tableMat: 'velvet',
  },
  geography: {
    name: 'Geography & Mystery — Moody Teal & Warm Amber',
    bgHex: 0x040c0e,
    fogHex: 0x071418,
    keyHex: 0xf5a623,
    rimHex: 0x2dd4bf,
    fillHex: 0x0b2a30,
    accentHex: '#f5b041',
    dustHex: 0x99f6e4,
    tableMat: 'stone',
  },
  psychology: {
    name: 'Dark Psychology — Noir Charcoal & Amber Spotlight',
    bgHex: 0x06060b,
    fogHex: 0x0b0a14,
    keyHex: 0xf59e0b,
    rimHex: 0xbe123c,
    fillHex: 0x181326,
    accentHex: '#f5b041',
    dustHex: 0xfcd34d,
    tableMat: 'obsidian',
  },
};

export function themeForNiche(niche = '') {
  const s = String(niche).toLowerCase();
  if (/tech|upi|rail|fan|aadhaar|coin|fastag|battery|dabbawala|highway|plug/.test(s)) return 'tech';
  if (/money|emi|gold|kirana|shrinkflation|mrp|card|ulip|coaching|restaurant|bargain/.test(s)) return 'money';
  if (/geo|station|train|kerala|bangalore|srinagar|lonar|punjab|timezone|fuel/.test(s)) return 'geography';
  if (/psych|bias|memory|serial|reels|sunk|goal|pratfall|vibration|doorway/.test(s)) return 'psychology';
  return 'history';
}

const pbrCache = new Map();

function buildPbrPair(kind) {
  if (pbrCache.has(kind)) return pbrCache.get(kind);
  const S = 512;
  const dc = makeCanvas(S, S), d = dc.getContext('2d');
  const bc = makeCanvas(S, S), b = bc.getContext('2d');
  const r = rng(kind.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 17));

  b.fillStyle = '#808080';
  b.fillRect(0, 0, S, S);

  if (kind === 'parchment') {
    d.fillStyle = '#c9b38c'; d.fillRect(0, 0, S, S);
    for (let i = 0; i < 1400; i++) {
      const x = r() * S, y = r() * S, rad = 2 + r() * 24;
      d.fillStyle = r() > 0.5 ? 'rgba(98,66,32,0.06)' : 'rgba(244,230,200,0.08)';
      d.beginPath(); d.arc(x, y, rad, 0, TAU); d.fill();
      b.fillStyle = r() > 0.5 ? 'rgba(40,40,40,0.08)' : 'rgba(215,215,215,0.08)';
      b.fillRect(x, y, 2, 2);
    }
    // Fine cartographic creases & grid lines
    d.strokeStyle = 'rgba(84,54,28,0.16)'; d.lineWidth = 1.2;
    for (let k = 0; k < 10; k++) {
      d.beginPath();
      const y0 = k * 54 + 12;
      for (let x = 0; x <= S; x += 24) {
        const yy = y0 + Math.sin(x * 0.015 + k) * 9;
        x === 0 ? d.moveTo(x, yy) : d.lineTo(x, yy);
      }
      d.stroke();
    }
  } else if (kind === 'gold' || kind === 'brass' || kind === 'copper') {
    const base = kind === 'gold' ? '#c9932e' : kind === 'copper' ? '#aa5c34' : '#b28636';
    d.fillStyle = base; d.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      const x = r() * S, y = r() * S, rad = 3 + r() * 7;
      const g = d.createRadialGradient(x, y, 0.5, x, y, rad);
      g.addColorStop(0, 'rgba(255,235,180,0.08)');
      g.addColorStop(1, 'rgba(65,38,10,0.09)');
      d.fillStyle = g; d.beginPath(); d.arc(x, y, rad, 0, TAU); d.fill();
      const bg = b.createRadialGradient(x, y, 0.5, x, y, rad);
      bg.addColorStop(0, 'rgba(180,180,180,0.14)');
      bg.addColorStop(1, 'rgba(90,90,90,0.14)');
      b.fillStyle = bg; b.beginPath(); b.arc(x, y, rad, 0, TAU); b.fill();
    }
    if (kind === 'brass' || kind === 'copper') {
      d.strokeStyle = 'rgba(255,235,190,0.08)'; b.strokeStyle = 'rgba(220,220,220,0.14)';
      for (let i = 0; i < 180; i++) {
        const y = r() * S;
        d.beginPath(); d.moveTo(0, y); d.lineTo(S, y + (r() - 0.5) * 4); d.stroke();
        b.beginPath(); b.moveTo(0, y); b.lineTo(S, y); b.stroke();
      }
    }
  } else if (kind === 'burlap') {
    d.fillStyle = '#6f5133'; d.fillRect(0, 0, S, S);
    for (let i = 0; i < S; i += 8) {
      d.fillStyle = (i / 8) % 2 ? 'rgba(35,22,10,0.26)' : 'rgba(195,155,105,0.16)';
      d.fillRect(i, 0, 5, S);
      d.fillRect(0, i, S, 5);
      b.fillStyle = (i / 8) % 2 ? '#c8c8c8' : '#404040';
      b.fillRect(i, 0, 4, S);
      b.fillRect(0, i, S, 4);
    }
  } else if (kind === 'darkWood') {
    d.fillStyle = '#24150c'; d.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 3) {
      const shade = Math.sin(y * 0.08 + r() * 0.4) * 14;
      d.fillStyle = `rgb(${36 + shade}, ${21 + shade * 0.6}, ${12 + shade * 0.4})`;
      d.fillRect(0, y, S, 3);
      b.fillStyle = `rgb(${128 + shade * 2.5}, ${128 + shade * 2.5}, ${128 + shade * 2.5})`;
      b.fillRect(0, y, S, 3);
    }
    d.fillStyle = 'rgba(8,4,2,0.75)';
    for (let p = 1; p < 4; p++) { d.fillRect(0, p * 128, S, 3); b.fillStyle = '#181818'; b.fillRect(0, p * 128, S, 4); }
  } else if (kind === 'stone' || kind === 'obsidian' || kind === 'velvet') {
    d.fillStyle = kind === 'stone' ? '#493e34' : kind === 'velvet' ? '#1e0b10' : '#0f131b';
    d.fillRect(0, 0, S, S);
    for (let i = 0; i < 2400; i++) {
      const x = r() * S, y = r() * S, sz = kind === 'velvet' ? 2 : 2 + r() * 7;
      d.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.16)';
      d.fillRect(x, y, sz, sz);
      b.fillStyle = r() > 0.5 ? 'rgba(210,210,210,0.18)' : 'rgba(45,45,45,0.18)';
      b.fillRect(x, y, sz, sz);
    }
  } else if (kind === 'water') {
    d.fillStyle = '#071b22'; d.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 4) {
      const w = Math.sin(y * 0.07) * 24 + Math.cos(y * 0.19) * 12;
      d.fillStyle = `rgba(${16 + w * 0.3}, ${54 + w * 0.6}, ${68 + w * 0.7}, 0.55)`;
      d.fillRect(0, y, S, 4);
      const bv = Math.max(20, Math.min(240, Math.round(128 + w * 2.5)));
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(0, y, S, 4);
    }
  } else {
    d.fillStyle = '#2d3a32'; d.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      d.fillStyle = r() > 0.5 ? 'rgba(255,245,220,0.05)' : 'rgba(0,0,0,0.08)';
      d.fillRect(r() * S, r() * S, 6, 1.5);
    }
  }

  const map = new THREE.CanvasTexture(dc);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bc);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  const pair = { map, bumpMap };
  pbrCache.set(kind, pair);
  return pair;
}

export function makePbrMaterial(kind, opts = {}) {
  const { map, bumpMap } = buildPbrPair(kind);
  const m = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: opts.bumpScale ?? (kind === 'obsidian' ? 0.015 : 0.045),
    roughness: opts.roughness ?? (kind === 'gold' ? 0.28 : kind === 'brass' ? 0.34 : kind === 'water' ? 0.18 : kind === 'obsidian' ? 0.22 : 0.78),
    metalness: opts.metalness ?? (kind === 'gold' || kind === 'brass' || kind === 'copper' ? 0.86 : kind === 'obsidian' ? 0.35 : 0.06),
    color: opts.color ?? 0xffffff,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    side: opts.side ?? THREE.FrontSide,
  });
  return m;
}

// Semantic mapping so every beat lands on a matching physical 3D stage (never one repeating radar)
export function stageForBeat(motif, beatIndex, themeKey) {
  if (['boat_ocean', 'dam_water'].includes(motif)) return 'ocean_horizon';
  if (['map_pin', 'observatory'].includes(motif)) return 'map_desk';
  if (['brass_loupe', 'cutaway_slab', 'aadhaar_math', 'brain_spotlight', 'fossil_ammonite'].includes(motif)) return 'archival_lab';
  if (['train_wire', 'plug_pin', 'fastag_car', 'battery_signal', 'lpg_cylinder', 'airplane_window', 'fuel_nozzle'].includes(motif)) return 'engineering_slate';
  if (['gold_bars', 'coin_note', 'balance_scale', 'shield_lock', 'crown_sword'].includes(motif)) return 'vault_plinth';
  if (['pepper', 'potato', 'price_tag', 'biscuit_holes', 'coffee_cups'].includes(motif)) return 'bazaar_crate';
  if (['globe_arcs'].includes(motif)) return 'cosmos_glass';
  const cycle = themeKey === 'tech' ? ['engineering_slate', 'archival_lab', 'vault_plinth', 'cosmos_glass']
    : themeKey === 'geography' ? ['map_desk', 'ocean_horizon', 'bazaar_crate', 'cosmos_glass']
    : ['tomb_colonade', 'map_desk', 'bazaar_crate', 'archival_lab', 'vault_plinth', 'cosmos_glass'];
  return cycle[beatIndex % cycle.length];
}

// Build a full 3-layer stage backdrop & surface group that animates gently
export function buildStageGroup(stageKey, theme) {
  const g = new THREE.Group();
  const backdrop = new THREE.Group();
  const surface = new THREE.Group();
  const foreground = new THREE.Group();
  g.add(backdrop, surface, foreground);

  // Tabletop / floor plane so spotlight shadows anchor the hero object physically
  const floorMat = stageKey === 'ocean_horizon'
    ? makePbrMaterial('water', { roughness: 0.16, metalness: 0.45, bumpScale: 0.08 })
    : stageKey === 'map_desk'
    ? makePbrMaterial('parchment', { roughness: 0.85, color: 0x6b5a42 })
    : stageKey === 'archival_lab' || stageKey === 'engineering_slate'
    ? makePbrMaterial('obsidian', { roughness: 0.35, metalness: 0.25, color: 0x1a222f })
    : stageKey === 'cosmos_glass'
    ? makePbrMaterial('obsidian', { roughness: 0.14, metalness: 0.65, color: 0x0a0d14 })
    : makePbrMaterial(theme.tableMat || 'darkWood', { roughness: 0.72, color: 0x5c4b3c });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34, 24, 24), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -1.65, -2);
  floor.receiveShadow = true;
  surface.add(floor);

  // Atmospheric volumetric glow haze on rear wall so depth/architecture reads cleanly behind silhouettes
  const hazeCanvas = makeCanvas(512, 512), hz = hazeCanvas.getContext('2d');
  const hGr = hz.createRadialGradient(256, 230, 12, 256, 240, 240);
  const rimCol = new THREE.Color(stageKey === 'ocean_horizon' || stageKey === 'map_desk' ? theme.rimHex : theme.keyHex);
  hGr.addColorStop(0, `rgba(${Math.round(rimCol.r*255)},${Math.round(rimCol.g*255)},${Math.round(rimCol.b*255)},0.34)`);
  hGr.addColorStop(0.55, `rgba(${Math.round(rimCol.r*255)},${Math.round(rimCol.g*255)},${Math.round(rimCol.b*255)},0.10)`);
  hGr.addColorStop(1, 'rgba(0,0,0,0)');
  hz.fillStyle = hGr; hz.fillRect(0, 0, 512, 512);
  const hazePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 20),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hazeCanvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  hazePlane.position.set(0, 1.4, -10.5);
  backdrop.add(hazePlane);

  // Architectural / environmental background elements at z = -7 .. -14 (distinct per stage!)
  if (stageKey === 'tomb_colonade' || stageKey === 'vault_plinth') {
    const colMat = makePbrMaterial('stone', { color: stageKey === 'vault_plinth' ? 0x262220 : 0x453526, roughness: 0.88 });
    for (const sx of [-4.2, -2.5, 2.5, 4.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 12, 12), colMat);
      col.position.set(sx, 2.2, -7.5 - Math.abs(sx) * 0.4);
      col.castShadow = true; col.receiveShadow = true;
      backdrop.add(col);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(11, 1.2, 1.4), colMat);
    lintel.position.set(0, 6.2, -8.5);
    backdrop.add(lintel);
  } else if (stageKey === 'map_desk') {
    const wood = makePbrMaterial('darkWood', { color: 0x3b2416 });
    const brass = makePbrMaterial('brass');
    const folio = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.12, 6.8), makePbrMaterial('parchment', { color: 0xa68e67 }));
    folio.position.set(0, -1.58, -1.4); folio.receiveShadow = true;
    surface.add(folio);
    const ruler = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.08, 0.42), wood);
    ruler.position.set(-0.5, -1.48, -3.5); ruler.rotation.y = 0.08;
    const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.6, 12), brass);
    inkwell.position.set(-2.9, -1.25, -3.2);
    backdrop.add(ruler, inkwell);
  } else if (stageKey === 'ocean_horizon') {
    const crestMat = makePbrMaterial('water', { roughness: 0.22, metalness: 0.55 });
    for (let i = 0; i < 6; i++) {
      const wave = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 22, 10), crestMat);
      wave.rotation.z = Math.PI / 2;
      wave.position.set((i % 2 ? -1 : 1) * 0.5, -1.55, -2.5 - i * 1.9);
      backdrop.add(wave);
    }
    const moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.2, 32),
      new THREE.MeshBasicMaterial({ color: theme.rimHex, transparent: true, opacity: 0.22 })
    );
    moonDisc.position.set(0, 3.2, -16);
    backdrop.add(moonDisc);
  } else if (stageKey === 'archival_lab' || stageKey === 'engineering_slate') {
    const panelMat = makePbrMaterial('obsidian', { color: 0x161d29, metalness: 0.5 });
    const trimMat = makePbrMaterial('brass', { roughness: 0.3 });
    for (let i = -2; i <= 2; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 11, 0.6), trimMat);
      rib.position.set(i * 2.1, 2.5, -8.5);
      backdrop.add(rib);
    }
    const vitrine = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.25, 4.4), panelMat);
    vitrine.position.set(0, -1.52, -0.5); vitrine.receiveShadow = true;
    surface.add(vitrine);
  } else if (stageKey === 'bazaar_crate') {
    const slatMat = makePbrMaterial('darkWood', { color: 0x4b301b });
    for (let i = 0; i < 5; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(10, 0.55, 0.24), slatMat);
      plank.position.set(0, -0.6 + i * 1.15, -7.2);
      plank.rotation.z = (i % 2 ? 0.015 : -0.015);
      backdrop.add(plank);
    }
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.08, 4.8), makePbrMaterial('burlap'));
    cloth.position.set(0, -1.59, -0.2); cloth.rotation.y = 0.14; cloth.receiveShadow = true;
    surface.add(cloth);
  } else {
    // cosmos_glass — Subtle golden orbital rings far back in deep shadow
    const ringMat = makePbrMaterial('gold', { roughness: 0.35, metalness: 0.8 });
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(4.2 + i * 1.6, 0.025, 8, 64), ringMat);
      r.position.set(0, 1.2, -9.5);
      r.rotation.set(0.6 + i * 0.35, 0.3 * i, 0);
      backdrop.add(r);
    }
  }

  // Soft Out-of-Focus Foreground Frame Anchor (Layer 1 — true 3-layer parallax depth at z = +4.2..+5.1)
  const fgDarkMat = new THREE.MeshBasicMaterial({ color: theme.bgHex, transparent: true, opacity: 0.48, depthWrite: false });
  const fgRimMat = new THREE.MeshBasicMaterial({ color: theme.keyHex, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false });

  if (stageKey === 'archival_lab' || stageKey === 'cosmos_glass') {
    // Soft out-of-focus microscope/camera lens aperture curve at corners
    const lensArc = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.4, 48), fgDarkMat);
    lensArc.position.set(0, 0.5, 4.5);
    foreground.add(lensArc);
  } else {
    // Subtle dark edge bokeh silhouette anchors pushed safely to extreme frame edges
    const archL = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 11, 8), fgDarkMat);
    archL.position.set(-2.85, 0.5, 4.3); archL.rotation.z = 0.08;
    const warmEdge = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 16), fgRimMat);
    warmEdge.position.set(2.3, 2.7, 4.4);
    foreground.add(archL, warmEdge);
  }

  return {
    group: g,
    foreground,
    backdrop,
    animate(t) {
      if (stageKey === 'ocean_horizon') {
        backdrop.children.forEach((c, idx) => {
          if (idx < 6) c.position.y = -1.55 + Math.sin(t * 1.6 + idx * 1.1) * 0.09;
        });
      }
      foreground.position.x = Math.sin(t * 0.55) * 0.12;
      foreground.position.y = Math.cos(t * 0.45) * 0.08;
    },
  };
}
