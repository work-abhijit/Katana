// 3D Sculpted Physical Artifacts & Macro Documentary Props for reel.html.
// Zero flat cartoon sprites or banned icons — every motif builds multi-part 3D PBR geometry
// with realistic surface materials (hammered gold, burlap, weathered stone, brushed brass,
// cut crystal, dark glass) and motivated micro-motion.
import * as THREE from 'three';
import { makePbrMaterial } from './reel-art.js';
import { rng } from './painters.js';

function addShadow(obj) {
  obj.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return obj;
}

export function buildHeroArtifact(motif, theme) {
  const g = new THREE.Group();
  let animateFn = null;

  const gold = makePbrMaterial('gold');
  const brass = makePbrMaterial('brass');
  const copper = makePbrMaterial('copper');
  const stone = makePbrMaterial('stone');
  const wood = makePbrMaterial('darkWood');
  const parchment = makePbrMaterial('parchment');
  const burlap = makePbrMaterial('burlap');
  const obsidian = makePbrMaterial('obsidian');
  const velvet = makePbrMaterial('velvet');
  const keyGlow = new THREE.MeshStandardMaterial({
    color: theme.keyHex,
    emissive: theme.keyHex,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.4,
  });

  if (motif === 'pepper') {
    // Open burlap spice sack + antique brass scoop + cascading 3D peppercorns falling in slow-motion
    const sackPts = [
      new THREE.Vector2(0.01, -1.25), new THREE.Vector2(1.05, -1.18),
      new THREE.Vector2(1.32, -0.55), new THREE.Vector2(1.18, 0.15),
      new THREE.Vector2(0.88, 0.58), new THREE.Vector2(1.14, 0.78),
    ];
    const sack = new THREE.Mesh(new THREE.LatheGeometry(sackPts, 24), burlap);
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.06, 10, 32), makePbrMaterial('parchment', { color: 0xa68150 }));
    rope.rotation.x = Math.PI / 2; rope.position.y = 0.52;
    const pepperMat = new THREE.MeshStandardMaterial({ color: 0x1e140e, roughness: 0.85, bumpMap: stone.bumpMap, bumpScale: 0.06 });
    const corns = [];
    const r = rng(101);
    for (let i = 0; i < 42; i++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075 + r() * 0.04, 1), pepperMat);
      if (i < 24) {
        const a = r() * Math.PI * 2, d = r() * 0.78;
        m.position.set(Math.cos(a) * d, 0.52 + (1 - d) * 0.35 + r() * 0.12, Math.sin(a) * d);
      } else {
        // Raining peppercorns macro slow-mo above sack
        m.position.set((r() - 0.5) * 1.4, 0.9 + r() * 2.2, (r() - 0.5) * 0.9);
        m.userData = { fallY: m.position.y, speed: 0.45 + r() * 0.35, spin: (r() - 0.5) * 2.4 };
        corns.push(m);
      }
      g.add(m);
    }
    const scoop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.8, 16, 1, false, 0, Math.PI * 1.4), brass);
    scoop.rotation.set(0.3, 0.4, 1.15); scoop.position.set(0.75, 0.95, 0.35);
    g.add(sack, rope, scoop);
    animateFn = (t) => {
      corns.forEach((c) => {
        c.position.y = 0.7 + ((c.userData.fallY - t * c.userData.speed) % 2.4 + 2.4) % 2.4;
        c.rotation.x += 0.02 * c.userData.spin;
      });
      g.rotation.y = Math.sin(t * 0.4) * 0.18;
    };
  } else if (motif === 'mummy') {
    // Hammered Gold Pharaoh Sarcophagus Mask + Flared Nemes Headdress + Khol Eyes & Cobra Uraeus
    const lapis = makePbrMaterial('obsidian', { color: 0x10326e, roughness: 0.25, metalness: 0.45 });
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.56, 1.38, 24), gold);
    face.position.y = 0.22;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 4), gold);
    nose.position.set(0, 0.18, 0.68); nose.rotation.y = Math.PI / 4;
    // Khôl eye outlines + brow bar
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.1), lapis);
    eyeL.position.set(-0.24, 0.36, 0.64); eyeL.rotation.z = -0.1;
    const eyeR = eyeL.clone(); eyeR.position.x = 0.24; eyeR.rotation.z = 0.1;
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.12), lapis);
    brow.position.set(0, 0.56, 0.62);
    // Flared Nemes Headdress wings
    const hoodWingShape = new THREE.Shape();
    hoodWingShape.moveTo(0, 0.95); hoodWingShape.lineTo(1.22, 0.15); hoodWingShape.lineTo(0.85, -0.78); hoodWingShape.lineTo(0, -0.45);
    const wingGeo = new THREE.ExtrudeGeometry(hoodWingShape, { depth: 0.32, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 });
    const hoodR = new THREE.Mesh(wingGeo, lapis); hoodR.position.set(0.32, 0.05, -0.16);
    const hoodL = new THREE.Mesh(wingGeo, lapis); hoodL.scale.x = -1; hoodL.position.set(-0.32, 0.05, -0.16);
    for (let i = 0; i < 4; i++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.15 - i * 0.22, 0.08, 0.42), gold);
      band.position.set(0, 0.55 - i * 0.28, -0.02);
      g.add(band);
    }
    const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.72, 10), gold);
    beard.position.set(0, -0.68, 0.52); beard.rotation.x = -0.22;
    const cobra = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 8, 16, Math.PI * 1.4), gold);
    cobra.position.set(0, 0.98, 0.62); cobra.rotation.y = Math.PI / 2;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.16, 12, 32, Math.PI), lapis);
    collar.rotation.set(Math.PI * 0.72, 0, Math.PI); collar.position.set(0, -0.52, 0.14);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.18, 0.42, 24), stone);
    pedestal.position.y = -1.38;
    g.add(face, nose, eyeL, eyeR, brow, hoodL, hoodR, beard, cobra, collar, pedestal);
    animateFn = (t) => { g.rotation.y = Math.sin(t * 0.45) * 0.26; };
  } else if (motif === 'map_pin') {
    // Johnny Harris 3D Tilted Parchment Relief Map + Topographical Peaks + Glowing Crimson Thread Route + Brass Pins
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 2.2), parchment);
    slab.rotation.set(0.45, -0.15, 0.02);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.1, 2.38), wood);
    frame.position.copy(slab.position); frame.position.y -= 0.05; frame.rotation.copy(slab.rotation);
    // Contour elevation ridges on the map
    const mapGroup = new THREE.Group();
    mapGroup.add(slab);
    const ridge1 = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.35, 7), makePbrMaterial('parchment', { color: 0x9b8259 }));
    ridge1.position.set(-0.75, 0.22, -0.3);
    const ridge2 = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 7), makePbrMaterial('parchment', { color: 0x8f7750 }));
    ridge2.position.set(0.55, 0.18, 0.45);
    // Route curve connecting Origin -> Destination
    const pts = [
      new THREE.Vector3(-0.95, 0.12, -0.45),
      new THREE.Vector3(-0.2, 0.22, 0.05),
      new THREE.Vector3(0.45, 0.2, -0.18),
      new THREE.Vector3(0.95, 0.12, 0.48),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const route = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.032, 8, false), keyGlow);
    // Two turned brass pins
    const pinMat = new THREE.MeshStandardMaterial({ color: 0xd9381e, roughness: 0.3, metalness: 0.3 });
    const pinA = new THREE.Group();
    const stemA = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.01, 0.45, 10), brass);
    const headA = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), pinMat); headA.position.y = 0.24;
    pinA.add(stemA, headA); pinA.position.set(-0.95, 0.3, -0.45);
    const pinB = pinA.clone(); pinB.position.set(0.95, 0.3, 0.48);
    // Brass compass divider beside pin
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 10, 28), brass);
    ring.rotation.x = Math.PI / 2; ring.position.set(0.85, 0.1, -0.55);
    mapGroup.add(ridge1, ridge2, route, pinA, pinB, ring);
    mapGroup.rotation.set(0.62, -0.2, 0.05);
    mapGroup.position.y = -0.1;
    g.add(mapGroup);
    animateFn = (t) => {
      mapGroup.rotation.y = -0.2 + Math.sin(t * 0.5) * 0.18;
      pinA.position.y = 0.3 + Math.sin(t * 3) * 0.03;
      pinB.position.y = 0.3 + Math.cos(t * 3) * 0.03;
    };
  } else if (motif === 'boat_ocean') {
    // Sculpted Ancient Kalinga Wooden Ship + Twin Lateen Sails + Maritime Brass Compass
    const ship = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.36, 2.5, 16, 1, false, 0, Math.PI), wood);
    hull.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    const keel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.16), wood); keel.position.y = -0.32;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.35, 10), wood); mast.position.set(-0.1, 0.85, 0);
    const sailGeo = new THREE.PlaneGeometry(1.35, 1.55, 8, 8);
    const pos = sailGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.cos(pos.getX(i) * 1.4) * 0.22);
    sailGeo.computeVertexNormals();
    const sail = new THREE.Mesh(sailGeo, makePbrMaterial('parchment', { side: THREE.DoubleSide, color: 0xe2d2b5 }));
    sail.position.set(0.12, 1.05, 0.12); sail.rotation.y = 0.35;
    const deckTrim = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.85), brass); deckTrim.position.y = 0.02;
    ship.add(hull, keel, mast, sail, deckTrim);
    ship.position.y = -0.25;
    g.add(ship);
    animateFn = (t) => {
      ship.rotation.z = Math.sin(t * 1.7) * 0.06;
      ship.rotation.x = Math.cos(t * 1.3) * 0.04;
      ship.position.y = -0.22 + Math.sin(t * 1.9) * 0.08;
    };
  } else if (motif === 'crown_sword') {
    // Royal Faceted Gold Crown + Curved Steel Sword resting over Dark Stone
    const steel = makePbrMaterial('obsidian', { color: 0x9aa4b2, metalness: 0.92, roughness: 0.2 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 1.3), velvet);
    base.position.y = -1.25;
    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.65, 0.48, 24, 1, true), gold);
    crownBand.material.side = THREE.DoubleSide;
    crownBand.position.set(0, -0.35, 0.1);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.48, 4), gold);
      spike.position.set(Math.cos(ang) * 0.72, 0.08, 0.1 + Math.sin(ang) * 0.72);
      g.add(spike);
      if (i % 2 === 0) {
        const ruby = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), new THREE.MeshPhysicalMaterial({ color: 0x991b1b, roughness: 0.1, clearcoat: 1 }));
        ruby.position.set(Math.cos(ang) * 0.76, -0.35, 0.1 + Math.sin(ang) * 0.76);
        g.add(ruby);
      }
    }
    const bladeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.35, -0.65, 0.35),
      new THREE.Vector3(-0.2, -0.82, 0.42),
      new THREE.Vector3(1.15, -0.52, 0.25),
    ]);
    const blade = new THREE.Mesh(new THREE.TubeGeometry(bladeCurve, 24, 0.065, 6, false), steel);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.5, 10), brass);
    hilt.rotation.z = 1.25; hilt.position.set(-1.55, -0.55, 0.35);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.12), gold);
    guard.position.set(-1.35, -0.62, 0.35);
    g.add(base, crownBand, blade, hilt, guard);
    animateFn = (t) => { g.rotation.y = Math.sin(t * 0.45) * 0.25; };
  } else if (motif === 'potato') {
    // Slatted Timber Crate Tilting Forward Spilling Organic Lumpy Potatoes + Gleaming Silver Coins
    const crate = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.15, 1.35), wood);
    crate.add(box);
    for (let i = -1; i <= 1; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.16, 1.42), makePbrMaterial('darkWood', { color: 0x4b2f1c }));
      slat.position.y = i * 0.36; crate.add(slat);
    }
    crate.position.set(-0.35, -0.45, -0.15); crate.rotation.set(0.28, 0.32, -0.22);
    const potMat = makePbrMaterial('parchment', { color: 0x8e6b43, roughness: 0.9, bumpScale: 0.08 });
    const r = rng(404);
    for (let i = 0; i < 16; i++) {
      const geo = new THREE.SphereGeometry(0.24 + r() * 0.09, 14, 12);
      const pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const vx = pos.getX(k), vy = pos.getY(k), vz = pos.getZ(k);
        const s = 1 + 0.18 * Math.sin(vx * 5 + i) + 0.12 * Math.cos(vy * 6 - vz * 4);
        pos.setXYZ(k, vx * s * 1.25, vy * s * 0.88, vz * s);
      }
      geo.computeVertexNormals();
      const spud = new THREE.Mesh(geo, potMat);
      spud.position.set(-0.4 + r() * 1.55, -1.25 + (i > 10 ? 0.45 : r() * 0.3), -0.4 + r() * 1.2);
      spud.rotation.set(r() * 3, r() * 3, r() * 3);
      g.add(spud);
    }
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.95, roughness: 0.22 });
    for (let c = 0; c < 8; c++) {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 20), silverMat);
      coin.position.set(0.75 + (c % 2) * 0.22, -1.42 + c * 0.045, 0.45 + (c % 3) * 0.12);
      g.add(coin);
    }
    g.add(crate);
    animateFn = (t) => { g.rotation.y = Math.sin(t * 0.4) * 0.22; };
  } else if (motif === 'observatory') {
    // Jantar Mantar Carved Sandstone Samrat Yantra Sundial + Rotating Brass Azimuth Ring
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.5, 0.35, 24), stone);
    base.position.y = -1.35;
    const gnomon = new THREE.Mesh(new THREE.ExtrudeGeometry((() => {
      const s = new THREE.Shape();
      s.moveTo(-1.1, -1.2); s.lineTo(1.1, -1.2); s.lineTo(1.1, 1.35); s.closePath();
      return s;
    })(), { depth: 0.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), makePbrMaterial('stone', { color: 0x9b5d47 }));
    gnomon.position.set(0, 0, -0.11);
    const dialArc = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 12, 48, Math.PI), stone);
    dialArc.rotation.set(0.35, Math.PI / 2, Math.PI); dialArc.position.set(0.25, -0.1, 0);
    const armillary = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 10, 36), brass);
    armillary.position.set(-0.3, 0.9, 0.35); armillary.rotation.x = 0.6;
    g.add(base, gnomon, dialArc, armillary);
    animateFn = (t) => {
      armillary.rotation.y = t * 0.6;
      g.rotation.y = -0.35 + Math.sin(t * 0.4) * 0.25;
    };
  } else if (motif === 'diamond') {
    // Cut Octahedral Koh-i-Noor Diamond on Velvet Cushion + Brass Loupe Ring
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.42, 24), velvet);
    cushion.position.y = -1.15;
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe, roughness: 0.04, metalness: 0.1,
      transmission: 0.72, thickness: 1.2, ior: 2.41, clearcoat: 1.0,
      emissive: 0x38bdf8, emissiveIntensity: 0.12,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), gemMat);
    gem.scale.set(1, 1.25, 1); gem.position.y = 0.15;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.045, 10, 48), gold);
    ring.rotation.x = Math.PI / 2; ring.position.y = -0.88;
    g.add(cushion, gem, ring);
    animateFn = (t) => {
      gem.rotation.y = t * 0.65;
      gem.position.y = 0.15 + Math.sin(t * 1.4) * 0.08;
    };
  } else if (motif === 'gold_bars' || motif === 'coin_note') {
    // Stacked Beveled Bullion Ingots + Embossed Metal Coins (or Giant ₹10 Bi-Metallic Coin)
    const stack = new THREE.Group();
    if (motif === 'coin_note') {
      const nickel = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.9, roughness: 0.22, bumpMap: brass.bumpMap, bumpScale: 0.04 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.22, 16, 48), brass);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.24, 36), nickel);
      core.rotation.x = Math.PI / 2;
      stack.add(ring, core);
      for (let i = 0; i < 6; i++) {
        const sub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 20), i % 2 ? brass : gold);
        sub.position.set(1.1 + (i % 2) * 0.12, -1.35 + i * 0.07, 0.4);
        g.add(sub);
      }
      stack.position.y = 0.15;
    } else {
      const positions = [[-0.58, -1.1, 0], [0.58, -1.1, 0], [-0.58, -1.1, 0.85], [0.58, -1.1, 0.85], [0, -0.58, 0.42]];
      positions.forEach(([px, py, pz], idx) => {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 1.35, 4), gold);
        bar.rotation.set(Math.PI / 2, Math.PI / 4, Math.PI / 2);
        bar.scale.set(0.65, 1, 0.52);
        bar.position.set(px, py, pz);
        bar.rotation.y += (idx % 2) * 0.06;
        stack.add(bar);
      });
    }
    g.add(stack);
    animateFn = (t) => { stack.rotation.y = Math.sin(t * 0.55) * 0.35; };
  } else if (motif === 'hourglass' || motif === 'clock_time') {
    // Antique Brass & Hardwood Hourglass with Falling Amber Sand Stream
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, roughness: 0.08, transmission: 0.6, opacity: 0.55, transparent: true, ior: 1.5 });
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 28), wood); topCap.position.y = 1.25;
    const botCap = topCap.clone(); botCap.position.y = -1.25;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 10), brass);
      rod.position.set(Math.cos(a) * 0.78, 0, Math.sin(a) * 0.78);
      g.add(rod);
    }
    const bulbTop = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 24), glassMat); bulbTop.rotation.x = Math.PI; bulbTop.position.y = 0.62;
    const bulbBot = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 24), glassMat); bulbBot.position.y = -0.62;
    const sandPile = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.62, 24), makePbrMaterial('gold', { roughness: 0.95, metalness: 0.05 }));
    sandPile.position.y = -0.88;
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 1.0, 8), makePbrMaterial('gold', { roughness: 0.9, emissive: theme.keyHex, emissiveIntensity: 0.25 }));
    stream.position.y = -0.2;
    g.add(topCap, botCap, bulbTop, bulbBot, sandPile, stream);
    animateFn = (t) => {
      g.rotation.y = Math.sin(t * 0.45) * 0.3;
      sandPile.scale.y = 0.85 + Math.sin(t * 1.1) * 0.15;
    };
  } else if (motif === 'balance_scale' || motif === 'chart_rise') {
    // Antique Brass Jeweler/Merchant Balance Scale Tipping Physically
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.25, 24), wood); pedestal.position.y = -1.45;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.5, 12), brass); pillar.position.y = -0.15;
    const beamGrp = new THREE.Group(); beamGrp.position.y = 1.05;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 0.12), brass);
    const panMat = gold;
    const panL = new THREE.Group(); panL.position.set(-1.1, -0.95, 0);
    panL.add(new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.35, 0.12, 24), panMat));
    const rodL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 6), brass); rodL.position.y = 0.48;
    const weightL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.34, 16), gold); weightL.position.y = 0.2;
    panL.add(rodL, weightL);

    const panR = new THREE.Group(); panR.position.set(1.1, -0.95, 0);
    panR.add(new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.35, 0.12, 24), panMat));
    const rodR = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 6), brass); rodR.position.y = 0.48;
    const weightR = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), obsidian); weightR.position.y = 0.22;
    panR.add(rodR, weightR);

    beamGrp.add(beam, panL, panR);
    g.add(pedestal, pillar, beamGrp);
    animateFn = (t) => {
      const tilt = Math.sin(t * 1.4) * 0.16;
      beamGrp.rotation.z = tilt;
      panL.rotation.z = -tilt;
      panR.rotation.z = -tilt;
      g.rotation.y = Math.sin(t * 0.35) * 0.2;
    };
  } else if (motif === 'globe_arcs') {
    // Dark Obsidian Glass Earth Globe + Golden Trade / Connectivity Arcs (Section 4 Loop Shot!)
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.88, 0.3, 24), brass); base.position.y = -1.42;
    const arcStand = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.055, 10, 48, Math.PI * 1.15), brass);
    arcStand.rotation.z = -Math.PI * 0.58; arcStand.position.y = 0.05;
    const earth = new THREE.Mesh(new THREE.SphereGeometry(1.02, 32, 32), obsidian);
    earth.position.y = 0.05;
    // Lat/Lon inlaid brass meridians + pulsing golden trade flight arcs
    const meridian1 = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.014, 6, 48), gold);
    const meridian2 = meridian1.clone(); meridian2.rotation.y = Math.PI / 2;
    const arcPts = [new THREE.Vector3(0.4, 0.35, 0.92), new THREE.Vector3(0.0, 1.38, 0.4), new THREE.Vector3(-0.75, 0.28, 0.7)];
    const tradeArc = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 24, 0.025, 8, false), keyGlow);
    const globeSpin = new THREE.Group(); globeSpin.position.y = 0.05;
    globeSpin.add(earth, meridian1, meridian2, tradeArc);
    g.add(base, arcStand, globeSpin);
    animateFn = (t) => { globeSpin.rotation.y = t * 0.38; };
  } else if (motif === 'brass_loupe' || motif === 'magnifying_glass' || motif === 'cutaway_slab' || motif === 'lightbulb_idea') {
    // Museum Inspection Station: Cast Brass Lens + Steel Tweezers over Engraved Archival Stone Specimen
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.65), stone);
    slab.rotation.set(0.35, 0.1, 0); slab.position.y = -0.75;
    const relic = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), gold);
    relic.position.set(0, -0.45, 0.1);
    const loupe = new THREE.Group(); loupe.position.set(0.1, 0.25, 0.45);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.075, 14, 36), brass);
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.66, 0.66, 0.06, 32),
      new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, transmission: 0.75, roughness: 0.04, ior: 1.52, clearcoat: 1 })
    );
    lens.rotation.x = Math.PI / 2;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1.15, 12), wood);
    handle.position.set(0.75, -0.75, 0); handle.rotation.z = 0.78;
    loupe.add(bezel, lens, handle);
    loupe.rotation.x = 0.42;
    g.add(slab, relic, loupe);
    animateFn = (t) => {
      loupe.position.x = Math.sin(t * 0.9) * 0.25;
      loupe.position.y = 0.25 + Math.cos(t * 0.7) * 0.1;
      relic.rotation.y = t * 0.4;
    };
  } else if (motif === 'stone_arch' || motif === 'doorway' || motif === 'protest_crowd') {
    // Towering Carved Sandstone Archway / Palisade Gate with Volumetric Amber Threshold Light
    const colL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.6, 0.65), stone); colL.position.set(-0.92, -0.2, 0);
    const colR = colL.clone(); colR.position.x = 0.92;
    const topArch = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.55, 0.75), stone); topArch.position.set(0, 1.25, 0);
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.26, 1.6), stone); step.position.set(0, -1.48, 0.2);
    const threshold = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 2.35), new THREE.MeshBasicMaterial({ color: theme.keyHex, transparent: true, opacity: 0.42 }));
    threshold.position.set(0, -0.25, -0.15);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.36, 6), keyGlow);
    lantern.position.set(-0.92, 0.15, 0.42);
    g.add(colL, colR, topArch, step, threshold, lantern);
    animateFn = (t) => {
      threshold.material.opacity = 0.34 + Math.sin(t * 2.2) * 0.08;
      g.rotation.y = Math.sin(t * 0.35) * 0.16;
    };
  } else if (motif === 'plug_pin') {
    // Macro Bakelite 3-Pin Plug — Oversized Solid Brass Earth Pin Above Copper Live/Neutral Pins
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.98, 0.62, 6), obsidian);
    body.position.y = -0.35; body.rotation.y = Math.PI / 6;
    const earthPin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.38, 20), brass);
    earthPin.position.set(0, 0.58, -0.28);
    const livePin = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.96, 18), copper);
    livePin.position.set(-0.46, 0.38, 0.28);
    const neutPin = livePin.clone(); neutPin.position.x = 0.46;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.42, 16), brass);
    collar.position.set(0, -0.86, 0);
    g.add(body, earthPin, livePin, neutPin, collar);
    animateFn = (t) => { g.rotation.y = -0.45 + Math.sin(t * 0.5) * 0.35; g.rotation.x = 0.24; };
  } else if (motif === 'train_wire' || motif === 'battery_signal') {
    // High-Voltage Copper Zig-Zag Catenary Wire + Brass Pantograph Frame (or Copper Pulse Node)
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 4.0), obsidian); railL.position.set(-0.65, -1.45, 0);
    const railR = railL.clone(); railR.position.x = 0.65;
    for (let i = -3; i <= 3; i++) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.24), wood);
      tie.position.set(0, -1.55, i * 0.55); g.add(tie);
    }
    const wirePts = [
      new THREE.Vector3(-0.35, 0.95, -1.8), new THREE.Vector3(0.35, 0.95, -0.6),
      new THREE.Vector3(-0.35, 0.95, 0.6), new THREE.Vector3(0.35, 0.95, 1.8),
    ];
    const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wirePts), 24, 0.032, 8, false), copper);
    const pantoArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), brass);
    pantoArmL.position.set(-0.28, 0.28, 0); pantoArmL.rotation.z = -0.45;
    const pantoArmR = pantoArmL.clone(); pantoArmR.position.x = 0.28; pantoArmR.rotation.z = 0.45;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 0.16), keyGlow); shoe.position.set(0, 0.88, 0);
    const baseCoach = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.85, 2.2), makePbrMaterial('obsidian', { color: 0x1e293b, metalness: 0.7 }));
    baseCoach.position.y = -0.82;
    g.add(railL, railR, wire, pantoArmL, pantoArmR, shoe, baseCoach);
    animateFn = (t) => {
      shoe.position.x = Math.sin(t * 2.2) * 0.22;
      g.rotation.y = 0.35 + Math.sin(t * 0.4) * 0.2;
    };
  } else if (motif === 'ceiling_fan') {
    // Sculpted Brushed-Bronze Ceiling Motor + 3 Pitched Blades + Helical Airflow Ribbons
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 12), brass); rod.position.y = 1.1;
    const rotor = new THREE.Group(); rotor.position.y = 0.38;
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 0.28, 24), bronzeMat(brass));
    rotor.add(motor);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const bladeWrap = new THREE.Group(); bladeWrap.rotation.y = a;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.035, 0.34), wood);
      blade.position.x = 0.92; blade.rotation.x = 0.26;
      bladeWrap.add(blade); rotor.add(bladeWrap);
    }
    const flowRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.025, 8, 48), keyGlow);
    flowRing.rotation.x = Math.PI / 2; flowRing.position.y = -0.35;
    g.add(rod, rotor, flowRing);
    g.rotation.x = 0.36;
    animateFn = (t) => {
      rotor.rotation.y = t * 4.2;
      flowRing.position.y = -0.35 - ((t * 0.6) % 0.7);
      flowRing.scale.setScalar(1 + ((t * 0.6) % 0.7) * 0.35);
    };
  } else if (motif === 'upi_qr' || motif === 'fastag_car' || motif === 'aadhaar_math' || motif === 'brain_spotlight') {
    // Precision Dark Glass & Glowing Gold Architectural Circuit/Cipher/Cortex Relief
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.3, clearcoat: 1, transmission: 0.35 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.35, 0.14), glass);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.74, 2.44, 0.1), brass); frame.position.z = -0.03;
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 10, 40), keyGlow); coil.position.z = 0.1;
    const coil2 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 10, 32), gold); coil2.position.z = 0.14;
    const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), gold); node.position.z = 0.18;
    g.add(frame, slab, coil, coil2, node);
    animateFn = (t) => {
      g.rotation.y = Math.sin(t * 0.55) * 0.32;
      coil.rotation.z = t * 0.5;
      node.rotation.y = -t * 1.1;
    };
  } else if (motif === 'lpg_cylinder') {
    const redSteel = new THREE.MeshStandardMaterial({ color: 0x991b1b, metalness: 0.55, roughness: 0.38 });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 1.55, 28), redSteel); tank.position.y = -0.5;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.88, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), redSteel); dome.position.y = 0.27;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.65, 20, 1, true), redSteel); collar.material.side = THREE.DoubleSide; collar.position.y = 0.95;
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.45, 14), brass); valve.position.y = 0.85;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.895, 0.895, 0.24, 28, 1, true), gold); band.position.y = 0.05;
    g.add(tank, dome, collar, valve, band);
    animateFn = (t) => { g.rotation.y = Math.sin(t * 0.45) * 0.42; };
  } else if (motif === 'biscuit_holes') {
    const dough = makePbrMaterial('parchment', { color: 0xc88b43, roughness: 0.88 });
    const biscuit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 1.35), dough); biscuit.rotation.set(0.55, 0.15, 0);
    g.add(biscuit);
    for (let ix = -2; ix <= 2; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.27, 12), obsidian);
        hole.position.set(ix * 0.36, 0, iz * 0.36);
        biscuit.add(hole);
      }
    }
    animateFn = (t) => { g.rotation.y = Math.sin(t * 0.48) * 0.32; g.position.y = 0.68 + Math.sin(t * 1.2) * 0.05; };
  } else if (motif === 'airplane_window') {
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.22, 16, 36), makePbrMaterial('obsidian', { color: 0x334155, roughness: 0.35, metalness: 0.4 }));
    bezel.scale.set(0.82, 1.15, 1);
    const sky = new THREE.Mesh(new THREE.CircleGeometry(0.88, 32), new THREE.MeshBasicMaterial({ color: 0x0c4a6e }));
    sky.scale.set(0.82, 1.15, 1); sky.position.z = -0.14;
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.88, 32), new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transmission: 0.7, roughness: 0.06, ior: 1.49, transparent: true, opacity: 0.45 }));
    glass.scale.set(0.82, 1.15, 1); glass.position.z = 0.04;
    const bleedHole = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.085, 20), keyGlow);
    bleedHole.position.set(0, -0.58, 0.06);
    g.add(bezel, sky, glass, bleedHole);
    animateFn = (t) => { g.rotation.y = Math.sin(t * 0.4) * 0.28; };
  } else if (motif === 'fuel_nozzle') {
    const steel = makePbrMaterial('obsidian', { color: 0x94a3b8, metalness: 0.92, roughness: 0.22 });
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.1, 0.35), obsidian); grip.position.set(-0.45, -0.55, 0); grip.rotation.z = -0.25;
    const valveBody = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.48, 0.38), steel); valveBody.position.set(-0.2, 0.1, 0);
    const spoutCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, 0.12, 0), new THREE.Vector3(0.85, 0.22, 0), new THREE.Vector3(1.38, -0.35, 0)]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 20, 0.11, 14, false), steel);
    const tipGlow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 20), keyGlow); tipGlow.position.set(1.38, -0.35, 0); tipGlow.rotation.y = Math.PI / 2;
    g.add(grip, valveBody, spout, tipGlow);
    animateFn = (t) => { g.rotation.y = -0.25 + Math.sin(t * 0.45) * 0.28; };
  } else if (motif === 'fossil_ammonite') {
    const spiral = [];
    for (let i = 0; i <= 48; i++) {
      const a = i * 0.28, rad = 0.08 + i * 0.024;
      spiral.push(new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, Math.sin(i * 0.4) * 0.04));
    }
    const shell = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral), 60, 0.16, 12, false), makePbrMaterial('stone', { color: 0xa18868 }));
    const matrix = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.9, 0.42), stone); matrix.position.z = -0.28;
    g.add(matrix, shell);
    animateFn = (t) => { g.rotation.y = Math.sin(t * 0.42) * 0.32; };
  } else if (motif === 'coffee_cups') {
    const cupMat = makePbrMaterial('parchment', { color: 0xe7dcc8, roughness: 0.42 });
    const lidMat = obsidian;
    [[-0.95, 0.62, 0.72], [0, 0.78, 0.96], [0.95, 0.92, 1.22]].forEach(([x, rTop, h], idx) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(rTop * 0.55, rTop * 0.38, h, 22), idx === 1 ? gold : cupMat);
      cup.position.set(x, -1.2 + h / 2, 0);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(rTop * 0.58, rTop * 0.58, 0.12, 22), lidMat);
      lid.position.set(x, -1.2 + h + 0.05, 0);
      g.add(cup, lid);
    });
    animateFn = (t) => { g.rotation.y = Math.sin(t * 0.45) * 0.28; };
  } else if (motif === 'temple_monolith' || motif === 'dam_water') {
    const rock = makePbrMaterial('stone', { color: 0x5c4738, roughness: 0.9 });
    for (let i = 0; i < 4; i++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(2.1 - i * 0.42, 0.48, 1.8 - i * 0.35), rock);
      tier.position.y = -1.1 + i * 0.5;
      g.add(tier);
    }
    const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), gold); kalash.position.y = 0.82;
    g.add(kalash);
    if (motif === 'dam_water') {
      const flow = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 0.95), makePbrMaterial('water'));
      flow.position.set(0, -1.22, 1.1); g.add(flow);
    }
    animateFn = (t) => { g.rotation.y = Math.sin(t * 0.38) * 0.25; };
  } else {
    // Tactile Heavy Vault Lock, Ledger, and Embossed Parchment Seal (`shield_lock`, `price_tag`, default)
    const lockBody = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.45, 0.55), obsidian); lockBody.position.y = -0.3;
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.11, 14, 32, Math.PI), brass); shackle.position.y = 0.42;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.58, 20), gold); plate.rotation.x = Math.PI / 2; plate.position.y = -0.28;
    const tag = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.08), parchment); tag.position.set(0.85, -0.95, 0.4); tag.rotation.z = -0.22;
    g.add(lockBody, shackle, plate, tag);
    animateFn = (t) => { g.rotation.y = Math.sin(t * 0.45) * 0.28; };
  }

  return { group: addShadow(g), animate: animateFn || (() => {}) };
}

function bronzeMat(fallback) {
  return fallback;
}
