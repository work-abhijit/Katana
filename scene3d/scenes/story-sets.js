// Everyday settings and props for story videos, in the same flat cartoon style as Kit
// (flat fills, dark outlines). Each setting has three layers:
//   bg    1536x1024 opaque     back wall / sky, plane at z=-20, bottom edge on the floor
//   mid   2048x1200 transparent props standing on the floor, plane at z=-6
//   floor 1024x1024 opaque     the ground, a horizontal plane (canvas top = far away)
// plus its lighting. Props are 512x512 transparent cut-outs that pop in beside Kit.
import { rng, makeCanvas } from './painters.js';

const LINE = '#2a1812';
const TAU = Math.PI * 2;

function box(g, x, y, w, h, fill, lw = 6, r = 0) {
  g.beginPath(); r ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
  g.fillStyle = fill; g.fill();
  if (lw) { g.lineWidth = lw; g.strokeStyle = LINE; g.lineJoin = 'round'; g.stroke(); }
}
function blob(g, x, y, rx, ry, fill, lw = 6) {
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fillStyle = fill; g.fill();
  if (lw) { g.lineWidth = lw; g.strokeStyle = LINE; g.stroke(); }
}
function poly(g, pts, fill, lw = 6) {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = fill; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = LINE; g.lineJoin = 'round'; g.stroke(); }
}
function strokeLine(g, x1, y1, x2, y2, lw = 6, color = LINE) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineWidth = lw; g.strokeStyle = color; g.lineCap = 'round'; g.stroke();
}
function sky(g, w, h, top, bottom) {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
function cloud(g, x, y, s) {
  g.fillStyle = '#ffffff';
  for (const [dx, dy, r] of [[0, 0, 46], [50, -18, 56], [104, 0, 44], [52, 14, 46]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, TAU); g.fill(); }
}
function noise(g, w, h, r, n, colors, size = 3) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[Math.floor(r() * colors.length)]; g.fillRect(r() * w, r() * h, size, size); }
}
function tree(g, x, base, s, r, leaf = '#4f9d3a') {
  box(g, x - 22 * s, base - 260 * s, 44 * s, 260 * s, '#7a4a2a', 6);
  const dark = '#3f7f2e';
  for (const [dx, dy, rr] of [[-70, -300, 90], [70, -300, 90], [0, -380, 110], [-40, -230, 80], [50, -230, 80]]) blob(g, x + dx * s, base + dy * s, rr * s, rr * s * 0.9, r() > 0.5 ? leaf : dark, 6);
}
function lamp(g, x, base, h) {
  box(g, x - 9, base - h, 18, h, '#3b4a5a', 5);
  box(g, x - 34, base - h - 50, 68, 54, '#ffe9a3', 6, 10);
  box(g, x - 40, base - h - 62, 80, 16, '#3b4a5a', 5, 6);
}

// ================================================================== STREET
const street = {
  light: { sun: 0xfff1d6, sunI: 3.2, amb: 0.55, sky: 0xbfe3ff, ground: 0x8a7a66, bloom: 0.18 },
  bg(r) {
    const c = makeCanvas(1536, 1024), g = c.getContext('2d');
    sky(g, 1536, 1024, '#6fbfef', '#d9f1ff');
    for (let i = 0; i < 6; i++) cloud(g, r() * 1500, 120 + r() * 360, 0.8 + r() * 0.8);
    // hazy skyline
    for (let x = -20; x < 1536;) { const w = 60 + r() * 110, h = 220 + r() * 380; g.fillStyle = r() > 0.5 ? '#a9c6dc' : '#9bb8d0'; g.fillRect(x, 1024 - h, w, h);
      g.fillStyle = 'rgba(255,255,255,0.35)'; for (let wy = 1024 - h + 20; wy < 1000; wy += 34) for (let wx = x + 10; wx < x + w - 14; wx += 22) g.fillRect(wx, wy, 10, 16); x += w + 6; }
    return c;
  },
  mid(r) {
    const c = makeCanvas(2048, 1200), g = c.getContext('2d');
    const colors = ['#c8553d', '#e8b04a', '#3e8e8a', '#efe0c2', '#7d6bb0', '#d9774b'];
    let x = 0;
    while (x < 2048) {
      const w = 260 + r() * 140, h = 620 + r() * 520, col = colors[Math.floor(r() * colors.length)];
      box(g, x, 1200 - h, w, h, col, 7);
      box(g, x - 8, 1200 - h - 26, w + 16, 30, '#4a3a34', 6);
      for (let wy = 1200 - h + 50; wy < 1200 - 260; wy += 120) for (let wx = x + 34; wx < x + w - 70; wx += 90) {
        box(g, wx, wy, 56, 76, '#bfe6ff', 5); strokeLine(g, wx + 28, wy, wx + 28, wy + 76, 4);
      }
      // storefront: door + striped awning
      box(g, x + w / 2 - 50, 1200 - 210, 100, 210, '#5a3a2a', 6);
      const ac = r() > 0.5 ? '#e5484d' : '#2f7bd6';
      for (let i = 0; i < 6; i++) poly(g, [[x + 20 + i * (w - 40) / 6, 1200 - 290], [x + 20 + (i + 1) * (w - 40) / 6, 1200 - 290], [x + 20 + (i + 1) * (w - 40) / 6, 1200 - 240], [x + 20 + i * (w - 40) / 6, 1200 - 240]], i % 2 ? '#ffffff' : ac, 4);
      x += w + 4;
    }
    lamp(g, 420, 1200, 520); lamp(g, 1260, 1200, 520);
    tree(g, 1640, 1200, 0.9, r);
    return c;
  },
  floor(r) {
    const c = makeCanvas(1024, 1024), g = c.getContext('2d');
    g.fillStyle = '#c9c4bb'; g.fillRect(0, 0, 1024, 1024);
    noise(g, 1024, 1024, r, 5000, ['#bdb7ad', '#d6d1c8', '#b3ada3']);
    g.strokeStyle = '#8f897f'; g.lineWidth = 4;
    for (let i = 0; i <= 1024; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
    return c;
  },
};

// =================================================================== STORE
const store = {
  light: { sun: 0xfff8ec, sunI: 2.6, amb: 0.7, sky: 0xfff6e0, ground: 0x9a9080, bloom: 0.15 },
  bg(r) {
    const c = makeCanvas(1536, 1024), g = c.getContext('2d');
    g.fillStyle = '#f3e6c4'; g.fillRect(0, 0, 1536, 1024);
    g.fillStyle = '#e2d2a8'; g.fillRect(0, 0, 1536, 140);
    for (let x = 80; x < 1536; x += 320) box(g, x, 30, 220, 26, '#fffbe8', 4, 8);           // ceiling lights
    // shelving units full of goods
    for (let sx = 20; sx < 1536; sx += 380) {
      box(g, sx, 260, 350, 764, '#a8743f', 7);
      for (let sy = 300; sy < 1000; sy += 150) {
        box(g, sx + 10, sy + 120, 330, 16, '#7a5230', 5);
        for (let px = sx + 22; px < sx + 320;) {
          const w = 34 + r() * 30, h = 60 + r() * 50, hue = Math.floor(r() * 360);
          box(g, px, sy + 120 - h, w, h, `hsl(${hue},70%,${55 + r() * 15}%)`, 4, r() > 0.6 ? 10 : 2);
          g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(px + 6, sy + 120 - h + 14, w - 12, 10);
          px += w + 6;
        }
      }
      box(g, sx + 95, 170, 160, 60, ['#e5484d', '#2f7bd6', '#3fa34d', '#f0a020'][Math.floor(r() * 4)], 5, 10);  // aisle sign
    }
    return c;
  },
  mid(r) {
    const c = makeCanvas(2048, 1200), g = c.getContext('2d');
    // checkout counter with belt and register
    box(g, 300, 760, 1200, 440, '#2f6f8f', 7, 14);
    box(g, 300, 740, 1200, 60, '#1f2a33', 6, 10);
    for (let x = 340; x < 1480; x += 60) strokeLine(g, x, 748, x, 792, 3, '#3d4a55');
    box(g, 1240, 560, 220, 190, '#e8e8ea', 7, 16);
    box(g, 1262, 582, 176, 90, '#5fd38a', 5, 8);
    for (let i = 0; i < 6; i++) box(g, 1270 + (i % 3) * 58, 690 + Math.floor(i / 3) * 26, 46, 18, '#b9bcc4', 3, 4);
    // goods on the belt
    for (let i = 0; i < 5; i++) box(g, 420 + i * 150, 650 - r() * 40, 90, 100 + r() * 40, `hsl(${Math.floor(r() * 360)},70%,60%)`, 5, 8);
    // candy rack + end-cap shelf
    box(g, 1620, 520, 300, 680, '#c0392b', 7, 10);
    for (let sy = 580; sy < 1150; sy += 120) for (let sx = 1640; sx < 1890; sx += 50) blob(g, sx + 20, sy, 20, 26, `hsl(${Math.floor(r() * 360)},80%,62%)`, 4);
    box(g, 40, 600, 220, 600, '#a8743f', 7);
    for (let sy = 640; sy < 1180; sy += 130) for (let sx = 56; sx < 240; sx += 46) box(g, sx, sy, 38, 90, `hsl(${Math.floor(r() * 360)},65%,58%)`, 4, 6);
    return c;
  },
  floor(r) {
    const c = makeCanvas(1024, 1024), g = c.getContext('2d');
    for (let y = 0; y < 1024; y += 128) for (let x = 0; x < 1024; x += 128) { g.fillStyle = ((x + y) / 128) % 2 ? '#e9e4da' : '#b9c3c9'; g.fillRect(x, y, 128, 128); }
    noise(g, 1024, 1024, r, 2000, ['rgba(0,0,0,0.05)', 'rgba(255,255,255,0.12)']);
    return c;
  },
};

// ================================================================= RAILWAY
const railway = {
  light: { sun: 0xffe9c4, sunI: 3.4, amb: 0.5, sky: 0xbfe3ff, ground: 0x7a6a50, bloom: 0.2 },
  bg(r) {
    const c = makeCanvas(1536, 1024), g = c.getContext('2d');
    sky(g, 1536, 1024, '#5fb3ea', '#ffe8c8');
    blob(g, 1180, 300, 70, 70, '#fff2b0', 0);
    for (let i = 0; i < 5; i++) cloud(g, r() * 1500, 120 + r() * 300, 0.7 + r() * 0.7);
    // far mountains, then rolling hills
    poly(g, [[0, 900], [200, 640], [380, 760], [620, 560], [880, 780], [1100, 620], [1350, 760], [1536, 660], [1536, 1024], [0, 1024]], '#8fa9c4', 0);
    g.fillStyle = '#7cb85a'; g.beginPath(); g.moveTo(0, 1024);
    for (let x = 0; x <= 1536; x += 16) g.lineTo(x, 860 + Math.sin(x / 180) * 40 + Math.sin(x / 70) * 12); g.lineTo(1536, 1024); g.fill();
    return c;
  },
  mid(r) {
    const c = makeCanvas(2048, 1200), g = c.getContext('2d');
    // telegraph poles with sagging wires
    const poles = [140, 760, 1380, 2000];
    poles.forEach((x) => { box(g, x - 14, 380, 28, 820, '#6b4426', 5); box(g, x - 80, 420, 160, 18, '#6b4426', 5); });
    for (let i = 0; i < poles.length - 1; i++) for (const dy of [0, 30]) {
      g.beginPath(); g.moveTo(poles[i] - 60, 420 + dy); g.quadraticCurveTo((poles[i] + poles[i + 1]) / 2, 500 + dy, poles[i + 1] - 60, 420 + dy); g.lineWidth = 3; g.strokeStyle = LINE; g.stroke();
    }
    // wooden fence
    for (let x = 0; x < 2048; x += 70) box(g, x, 980, 24, 220, '#c69253', 4, 4);
    box(g, 0, 1020, 2048, 22, '#b07e45', 4); box(g, 0, 1100, 2048, 22, '#b07e45', 4);
    // a little locomotive waiting on the right
    const tx = 1460, ty = 700;
    box(g, tx, ty, 520, 300, '#d1443b', 7, 18);
    box(g, tx + 340, ty - 120, 180, 140, '#d1443b', 7, 12);
    box(g, tx + 370, ty - 90, 120, 80, '#bfe6ff', 6, 8);
    box(g, tx + 60, ty - 90, 60, 100, '#3b3b44', 6, 6);
    box(g, tx - 10, ty + 120, 540, 30, '#f2c14e', 5);
    for (const wx of [tx + 80, tx + 230, tx + 400]) { blob(g, wx, ty + 330, 62, 62, '#3b3b44', 7); blob(g, wx, ty + 330, 20, 20, '#c9c9d1', 5); }
    for (let i = 0; i < 5; i++) blob(g, 160 + r() * 1200, 1140, 60 + r() * 40, 46, '#5f9e3f', 6);   // bushes
    return c;
  },
  floor(r) {
    const c = makeCanvas(1024, 1024), g = c.getContext('2d');
    g.fillStyle = '#8f8676'; g.fillRect(0, 0, 1024, 1024);
    noise(g, 1024, 1024, r, 14000, ['#7a7264', '#a39a88', '#6a6255', '#b5ad9b'], 4);
    // grass edges
    g.fillStyle = '#6fa84c'; g.fillRect(0, 0, 420, 1024); g.fillRect(820, 0, 204, 1024);
    noise(g, 420, 1024, r, 3000, ['#5f9640', '#82bb5c'], 4);
    // sleepers across, two rails along (they run toward the horizon)
    for (let y = 0; y < 1024; y += 64) box(g, 560, y + 10, 220, 30, '#6b4a2e', 4, 3);
    for (const x of [598, 728]) { g.fillStyle = '#c9ccd2'; g.fillRect(x, 0, 16, 1024); g.fillStyle = '#4a4d55'; g.fillRect(x + 12, 0, 4, 1024); }
    return c;
  },
};

// ================================================================= KITCHEN
const kitchen = {
  light: { sun: 0xfff3dc, sunI: 2.8, amb: 0.65, sky: 0xfff3e0, ground: 0x8a6a4a, bloom: 0.15 },
  bg(r) {
    const c = makeCanvas(1536, 1024), g = c.getContext('2d');
    g.fillStyle = '#cfe9f2'; g.fillRect(0, 0, 1536, 1024);
    g.strokeStyle = '#b0d3e0'; g.lineWidth = 3;
    for (let y = 0; y < 1024; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(1536, y); g.stroke();
      for (let x = (y / 40) % 2 ? 0 : 40; x < 1536; x += 80) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 40); g.stroke(); } }
    // window with sky + curtains
    box(g, 560, 180, 420, 360, '#9fd8ff', 8, 6);
    cloud(g, 640, 300, 0.6); strokeLine(g, 770, 180, 770, 540, 8); strokeLine(g, 560, 360, 980, 360, 8);
    poly(g, [[530, 160], [640, 160], [600, 560], [530, 560]], '#f07a5a', 6); poly(g, [[900, 160], [1010, 160], [1010, 560], [940, 560]], '#f07a5a', 6);
    // upper cabinets + clock
    for (const x of [40, 260, 1100, 1320]) { box(g, x, 120, 200, 300, '#f4f1ea', 7, 8); blob(g, x + 170, 380, 9, 9, '#c9a14a', 4); }
    blob(g, 770, 90, 52, 52, '#ffffff', 7); strokeLine(g, 770, 90, 770, 60, 6); strokeLine(g, 770, 90, 795, 100, 6);
    return c;
  },
  mid(r) {
    const c = makeCanvas(2048, 1200), g = c.getContext('2d');
    box(g, 120, 800, 1300, 400, '#f4f1ea', 7, 6);
    for (let x = 120; x < 1420; x += 260) { box(g, x + 14, 850, 232, 330, '#ebe5d8', 5, 6); blob(g, x + 130, 870, 30, 6, '#c9a14a', 3); }
    box(g, 100, 770, 1340, 44, '#8a6a4a', 6, 6);
    // stove + pot with steam
    box(g, 560, 720, 280, 60, '#3b3b44', 6, 6);
    box(g, 610, 600, 180, 130, '#d1443b', 7, 14); box(g, 590, 590, 220, 26, '#a8322b', 6, 10);
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(650 + i * 50, 570); g.bezierCurveTo(630 + i * 50, 520, 680 + i * 50, 500, 655 + i * 50, 450); g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.stroke(); }
    // fridge
    box(g, 1560, 360, 360, 840, '#f7f7fa', 8, 26); strokeLine(g, 1560, 640, 1920, 640, 6);
    box(g, 1590, 480, 20, 120, '#b9bcc4', 4, 6); box(g, 1590, 700, 20, 180, '#b9bcc4', 4, 6);
    for (let i = 0; i < 3; i++) box(g, 1680 + i * 60, 420 + (i % 2) * 40, 44, 44, `hsl(${i * 120 + 20},75%,60%)`, 4, 8);   // magnets
    // plant
    box(g, 260, 650, 120, 120, '#c8553d', 6, 10);
    for (let i = 0; i < 5; i++) blob(g, 290 + i * 16, 600 - (i % 2) * 40, 34, 60, '#4f9d3a', 5);
    return c;
  },
  floor(r) {
    const c = makeCanvas(1024, 1024), g = c.getContext('2d');
    for (let x = 0; x < 1024; x += 128) { g.fillStyle = (x / 128) % 2 ? '#c08a55' : '#b07a48'; g.fillRect(x, 0, 128, 1024);
      g.strokeStyle = '#7a5230'; g.lineWidth = 4; g.strokeRect(x, -2, 128, 1028);
      const off = r() * 512; g.beginPath(); g.moveTo(x, off); g.lineTo(x + 128, off); g.stroke(); }
    noise(g, 1024, 1024, r, 3000, ['rgba(90,50,20,0.15)', 'rgba(255,220,180,0.12)'], 2);
    return c;
  },
};

// ==================================================================== PARK
const park = {
  light: { sun: 0xfff0cc, sunI: 3.4, amb: 0.5, sky: 0xbfe3ff, ground: 0x5a7a3a, bloom: 0.2 },
  bg(r) {
    const c = makeCanvas(1536, 1024), g = c.getContext('2d');
    sky(g, 1536, 1024, '#69bdf0', '#e2f5ff');
    for (let i = 0; i < 6; i++) cloud(g, r() * 1500, 100 + r() * 340, 0.7 + r() * 0.9);
    for (let x = -40; x < 1600; x += 70 + r() * 40) blob(g, x, 900 - r() * 60, 80 + r() * 50, 110 + r() * 60, r() > 0.5 ? '#4c8f3a' : '#3f7f2e', 0);
    g.fillStyle = '#6fae4c'; g.fillRect(0, 940, 1536, 84);
    return c;
  },
  mid(r) {
    const c = makeCanvas(2048, 1200), g = c.getContext('2d');
    tree(g, 260, 1200, 1.5, r); tree(g, 1780, 1200, 1.7, r, '#5aa845');
    // bench
    box(g, 760, 980, 520, 40, '#b5743f', 6, 6); box(g, 760, 900, 520, 40, '#b5743f', 6, 6);
    for (const x of [790, 1230]) box(g, x, 1020, 24, 180, '#3b3b44', 5);
    lamp(g, 1420, 1200, 560);
    for (let i = 0; i < 6; i++) blob(g, 500 + r() * 1100, 1150, 70 + r() * 50, 50, r() > 0.5 ? '#5f9e3f' : '#4c8f3a', 6);
    for (let i = 0; i < 14; i++) { const x = 480 + r() * 1200, y = 1150 + r() * 40; blob(g, x, y, 10, 10, ['#ff6b8a', '#ffd23f', '#ffffff'][i % 3], 3); }
    return c;
  },
  floor(r) {
    const c = makeCanvas(1024, 1024), g = c.getContext('2d');
    for (let x = 0; x < 1024; x += 128) { g.fillStyle = (x / 128) % 2 ? '#79b856' : '#6fae4c'; g.fillRect(x, 0, 128, 1024); }
    noise(g, 1024, 1024, r, 9000, ['#5f9e3f', '#8ccc66', '#67a648'], 4);
    g.fillStyle = '#e3cc98'; g.fillRect(400, 0, 224, 1024);   // gravel path running away from us
    noise(g, 224, 1024, r, 0, []);
    for (let i = 0; i < 2500; i++) { g.fillStyle = r() > 0.5 ? '#cdb47e' : '#f0dcae'; g.fillRect(400 + r() * 224, r() * 1024, 4, 4); }
    return c;
  },
};

// ===================================================================== LAB
const lab = {
  light: { sun: 0xf2f8ff, sunI: 2.6, amb: 0.65, sky: 0xeaf4ff, ground: 0x707880, bloom: 0.15 },
  bg(r) {
    const c = makeCanvas(1536, 1024), g = c.getContext('2d');
    g.fillStyle = '#d9e8e0'; g.fillRect(0, 0, 1536, 1024);
    g.fillStyle = '#c3d6cc'; g.fillRect(0, 760, 1536, 264);
    // chalkboard with scribbles
    box(g, 340, 160, 860, 480, '#2f4a3e', 10, 10);
    box(g, 330, 630, 880, 22, '#b5743f', 6, 4);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 5; g.lineCap = 'round';
    for (let row = 0; row < 5; row++) { let x = 390 + r() * 40; const y = 220 + row * 80;
      while (x < 1120) { const w = 30 + r() * 80; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo(x + (k / 5) * w, y + (r() - 0.5) * 22); g.stroke(); x += w + 30; } }
    g.beginPath(); g.arc(1040, 300, 50, 0, TAU); g.stroke(); strokeLine(g, 960, 470, 1100, 420, 5, 'rgba(255,255,255,0.85)');
    // poster grid + clock
    box(g, 60, 220, 220, 300, '#ffffff', 6, 6);
    for (let i = 0; i < 24; i++) box(g, 78 + (i % 4) * 48, 240 + Math.floor(i / 4) * 44, 40, 36, `hsl(${(i * 37) % 360},60%,70%)`, 3, 3);
    blob(g, 1360, 260, 70, 70, '#ffffff', 8); strokeLine(g, 1360, 260, 1360, 215, 6); strokeLine(g, 1360, 260, 1395, 280, 6);
    return c;
  },
  mid(r) {
    const c = makeCanvas(2048, 1200), g = c.getContext('2d');
    box(g, 100, 820, 1840, 380, '#5f6f7a', 7, 6); box(g, 80, 790, 1880, 44, '#3b4650', 6, 6);
    for (let x = 140; x < 1900; x += 300) box(g, x, 870, 260, 300, '#6f808b', 5, 6);
    // flasks with coloured liquid
    for (let i = 0; i < 5; i++) { const x = 200 + i * 130, col = ['#5fd38a', '#ff6b8a', '#4fb3ff', '#ffd23f', '#b07bff'][i];
      poly(g, [[x - 18, 640], [x + 18, 640], [x + 18, 700], [x + 55, 790], [x - 55, 790], [x - 18, 700]], 'rgba(220,240,255,0.9)', 5);
      poly(g, [[x - 34, 745], [x + 34, 745], [x + 55, 790], [x - 55, 790]], col, 0); }
    // microscope
    box(g, 1040, 760, 160, 30, '#3b3b44', 5, 6); box(g, 1100, 600, 30, 170, '#3b3b44', 5, 4);
    poly(g, [[1110, 560], [1160, 540], [1200, 650], [1150, 670]], '#e8e8ea', 6); box(g, 1060, 690, 120, 18, '#b9bcc4', 4, 4);
    // monitor with a chart
    box(g, 1400, 500, 400, 270, '#2a2f36', 8, 14); box(g, 1424, 524, 352, 222, '#122030', 0, 6);
    g.beginPath(); g.moveTo(1440, 720); for (let k = 0; k <= 10; k++) g.lineTo(1440 + k * 32, 720 - k * 14 - (k % 3) * 20); g.lineWidth = 6; g.strokeStyle = '#5fd38a'; g.stroke();
    box(g, 1580, 770, 40, 30, '#2a2f36', 5);
    return c;
  },
  floor(r) {
    const c = makeCanvas(1024, 1024), g = c.getContext('2d');
    g.fillStyle = '#a7b0b5'; g.fillRect(0, 0, 1024, 1024);
    noise(g, 1024, 1024, r, 4000, ['#9aa3a8', '#b5bec3'], 3);
    g.strokeStyle = '#8a9398'; g.lineWidth = 3;
    for (let i = 0; i <= 1024; i += 256) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
    return c;
  },
};

// ===================================================================== FORT (history / heritage)
const fort = {
  light: { sun: 0xffe4b8, sunI: 3.3, amb: 0.52, sky: 0xffd9b0, ground: 0x8b6748, bloom: 0.2 },
  bg(r) {
    const c = makeCanvas(1536, 1024), g = c.getContext('2d');
    sky(g, 1536, 1024, '#e87a48', '#ffd99e');
    blob(g, 1180, 320, 90, 90, '#fff2ba', 0);
    for (let i = 0; i < 4; i++) cloud(g, r() * 1400, 120 + r() * 240, 0.7 + r() * 0.6);
    poly(g, [[0, 960], [260, 720], [540, 820], [880, 680], [1220, 790], [1536, 700], [1536, 1024], [0, 1024]], '#9d684c', 0);
    // distant palace domes & battlements
    box(g, 380, 520, 780, 504, '#d89b66', 7);
    for (let x = 380; x < 1160; x += 65) box(g, x, 480, 40, 44, '#d89b66', 5, 4);
    for (const dx of [540, 770, 1000]) {
      blob(g, dx, 480, 86, 78, '#e8b37d', 6);
      box(g, dx - 6, 370, 12, 40, '#ffd23f', 3);
    }
    return c;
  },
  mid(r) {
    const c = makeCanvas(2048, 1200), g = c.getContext('2d');
    // sandstone pillars and arches
    for (const x of [160, 1680]) {
      box(g, x, 260, 180, 940, '#c87e4d', 7, 10);
      box(g, x - 24, 230, 228, 48, '#a96236', 6, 8);
      box(g, x - 20, 1130, 220, 70, '#a96236', 6, 8);
    }
    // carved arch & warm torches
    box(g, 420, 780, 1208, 420, '#b56c40', 7);
    for (let x = 520; x < 1520; x += 240) {
      box(g, x, 840, 140, 260, '#4f2b1c', 6, 65);
    }
    for (const tx of [380, 1630]) {
      box(g, tx - 14, 620, 28, 180, '#4a3525', 5);
      blob(g, tx, 590, 32, 46, '#ff8b2c', 4);
      blob(g, tx, 596, 16, 26, '#ffe066', 0);
    }
    return c;
  },
  floor(r) {
    const c = makeCanvas(1024, 1024), g = c.getContext('2d');
    g.fillStyle = '#cfa074'; g.fillRect(0, 0, 1024, 1024);
    noise(g, 1024, 1024, r, 7000, ['#b98558', '#deb185', '#a67449'], 4);
    g.strokeStyle = '#8b5d38'; g.lineWidth = 4;
    for (let y = 0; y < 1024; y += 128) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke();
      for (let x = (y / 128) % 2 ? 0 : 64; x < 1024; x += 128) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 128); g.stroke();
      }
    }
    return c;
  },
};

// ===================================================================== NIGHT (dark psychology / mystery)
const night = {
  light: { sun: 0x9ecbff, sunI: 2.0, amb: 0.38, sky: 0x1e2c48, ground: 0x26293a, bloom: 0.32 },
  bg(r) {
    const c = makeCanvas(1536, 1024), g = c.getContext('2d');
    sky(g, 1536, 1024, '#0c1026', '#242e54');
    for (let i = 0; i < 80; i++) blob(g, r() * 1536, r() * 760, 2 + r() * 3, 2 + r() * 3, '#fff6d6', 0);
    blob(g, 1180, 240, 82, 82, '#eef4ff', 0);
    for (let x = 0; x < 1536;) {
      const w = 80 + r() * 120, h = 240 + r() * 360;
      g.fillStyle = '#141932'; g.fillRect(x, 1024 - h, w, h);
      g.fillStyle = 'rgba(255,210,100,0.45)';
      for (let wy = 1024 - h + 30; wy < 980; wy += 44) for (let wx = x + 16; wx < x + w - 20; wx += 30) if (r() > 0.55) g.fillRect(wx, wy, 12, 18);
      x += w + 8;
    }
    return c;
  },
  mid(r) {
    const c = makeCanvas(2048, 1200), g = c.getContext('2d');
    for (const x of [240, 1740]) lamp(g, x, 1200, 620);
    box(g, 520, 680, 1000, 520, '#1e2438', 7, 14);
    box(g, 600, 740, 840, 320, '#0d1424', 6, 10);
    for (let i = 0; i < 6; i++) strokeLine(g, 640 + i * 140, 960 - (i % 3) * 60, 720 + i * 140, 880 - ((i + 1) % 3) * 50, 5, '#4fb3ff');
    return c;
  },
  floor(r) {
    const c = makeCanvas(1024, 1024), g = c.getContext('2d');
    g.fillStyle = '#252b3d'; g.fillRect(0, 0, 1024, 1024);
    noise(g, 1024, 1024, r, 5000, ['#1b2030', '#31384f'], 3);
    g.strokeStyle = '#141824'; g.lineWidth = 4;
    for (let i = 0; i <= 1024; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
    return c;
  },
};

// ===================================================================== STUDIO (tech / facts / explainer)
const studio = {
  light: { sun: 0xe6f2ff, sunI: 2.7, amb: 0.58, sky: 0x354a78, ground: 0x3a4052, bloom: 0.28 },
  bg(r) {
    const c = makeCanvas(1536, 1024), g = c.getContext('2d');
    sky(g, 1536, 1024, '#1b2238', '#2a3758');
    g.strokeStyle = 'rgba(110,180,255,0.16)'; g.lineWidth = 3;
    for (let x = 0; x <= 1536; x += 96) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); }
    for (let y = 0; y <= 1024; y += 96) { g.beginPath(); g.moveTo(0, y); g.lineTo(1536, y); g.stroke(); }
    box(g, 380, 180, 776, 460, '#121828', 8, 18);
    box(g, 404, 204, 728, 412, '#18243c', 4, 10);
    for (let i = 0; i < 6; i++) box(g, 450 + i * 110, 480 - (i % 3) * 70, 70, 90 + (i % 3) * 70, ['#4fb3ff', '#ffd23f', '#5fd38a'][i % 3], 4, 6);
    return c;
  },
  mid(r) {
    const c = makeCanvas(2048, 1200), g = c.getContext('2d');
    box(g, 280, 790, 1488, 410, '#2e3548', 7, 14);
    box(g, 240, 760, 1568, 46, '#434d66', 6, 8);
    box(g, 760, 510, 520, 260, '#1e2432', 8, 16);
    box(g, 784, 534, 472, 212, '#102438', 0, 8);
    box(g, 990, 760, 60, 30, '#1e2432', 5);
    for (const sx of [420, 1540]) { box(g, sx, 610, 110, 150, '#222838', 6, 10); blob(g, sx + 55, 685, 34, 34, '#4fb3ff', 4); }
    return c;
  },
  floor(r) {
    const c = makeCanvas(1024, 1024), g = c.getContext('2d');
    g.fillStyle = '#363d4f'; g.fillRect(0, 0, 1024, 1024);
    noise(g, 1024, 1024, r, 4000, ['#2b3142', '#424b61'], 3);
    g.strokeStyle = '#4f88c6'; g.lineWidth = 2;
    for (let i = 0; i <= 1024; i += 256) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1024); g.moveTo(0, i); g.lineTo(1024, i); g.stroke(); }
    return c;
  },
};

export const SETTINGS = { street, store, railway, kitchen, park, lab, fort, night, studio };

// =================================================================== PROPS
function star(g, x, y, R, fill) {
  const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
  poly(g, pts, fill, 6);
}
export const PROPS = {
  ticket(g) {
    g.save(); g.translate(256, 256); g.rotate(-0.18); g.translate(-256, -256);
    box(g, 70, 150, 372, 212, '#ffd23f', 8, 14);
    for (const y of [180, 330]) for (let x = 100; x < 420; x += 34) blob(g, x, y, 6, 6, '#e5484d', 0);
    for (let i = 0; i < 6; i++) blob(g, 120 + i * 54, 256, 22, 22, '#ffffff', 5);
    star(g, 400, 160, 40, '#e5484d'); g.restore();
  },
  coins(g) {
    for (let i = 0; i < 6; i++) box(g, 150, 380 - i * 40, 200, 46, '#f2c14e', 6, 23);
    blob(g, 360, 200, 90, 90, '#f2c14e', 8); blob(g, 360, 200, 62, 62, '#ffd86b', 5);
    g.fillStyle = LINE; g.font = '900 90px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 360, 204);
  },
  car(g) {
    poly(g, [[60, 330], [90, 250], [170, 240], [220, 170], [340, 170], [400, 240], [460, 260], [460, 330]], '#2f7bd6', 8);
    poly(g, [[235, 185], [330, 185], [375, 240], [205, 240]], '#bfe6ff', 6);
    for (const x of [150, 370]) { blob(g, x, 340, 52, 52, '#2a2f36', 8); blob(g, x, 340, 20, 20, '#c9c9d1', 5); }
    box(g, 440, 270, 24, 24, '#ffe9a3', 4, 6);
  },
  train(g) {
    box(g, 70, 200, 300, 170, '#d1443b', 8, 16); box(g, 290, 120, 140, 250, '#d1443b', 8, 12);
    box(g, 315, 150, 90, 70, '#bfe6ff', 6, 8); box(g, 110, 130, 50, 80, '#3b3b44', 6, 6);
    for (const x of [130, 250, 380]) { blob(g, x, 390, 46, 46, '#3b3b44', 7); blob(g, x, 390, 14, 14, '#c9c9d1', 4); }
    box(g, 60, 280, 380, 22, '#f2c14e', 5);
  },
  phone(g) {
    box(g, 156, 60, 200, 392, '#2a2f36', 8, 32); box(g, 174, 100, 164, 300, '#7fd3ff', 0, 10);
    for (let i = 0; i < 6; i++) box(g, 190 + (i % 3) * 50, 130 + Math.floor(i / 3) * 60, 38, 38, `hsl(${i * 60},70%,62%)`, 3, 10);
    blob(g, 256, 426, 14, 14, '#555b66', 3);
  },
  lightbulb(g) {
    blob(g, 256, 210, 130, 135, '#ffe066', 8);
    box(g, 196, 330, 120, 90, '#b9bcc4', 7, 10); strokeLine(g, 200, 360, 312, 360, 5); strokeLine(g, 200, 390, 312, 390, 5);
    strokeLine(g, 220, 250, 256, 200, 6); strokeLine(g, 256, 200, 292, 250, 6);
    for (let i = 0; i < 7; i++) { const a = -Math.PI * 0.95 + i * Math.PI * 0.15; strokeLine(g, 256 + Math.cos(a) * 160, 210 + Math.sin(a) * 160, 256 + Math.cos(a) * 200, 210 + Math.sin(a) * 200, 8, '#ffb020'); }
  },
  clock(g) {
    blob(g, 256, 256, 190, 190, '#ffffff', 10); blob(g, 256, 256, 190, 190, 'rgba(0,0,0,0)', 0);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; strokeLine(g, 256 + Math.cos(a) * 150, 256 + Math.sin(a) * 150, 256 + Math.cos(a) * 172, 256 + Math.sin(a) * 172, 8); }
    strokeLine(g, 256, 256, 256, 140, 12); strokeLine(g, 256, 256, 340, 290, 10); blob(g, 256, 256, 14, 14, '#e5484d', 4);
  },
  question(g) {
    blob(g, 256, 256, 200, 200, '#ffd23f', 10);
    g.fillStyle = LINE; g.font = '900 300px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 256, 270);
  },
  chart(g) {
    box(g, 60, 60, 392, 392, '#ffffff', 8, 18);
    [[110, 120], [190, 200], [270, 150], [350, 280]].forEach(([x, h], i) => box(g, x, 400 - h, 60, h, ['#4fb3ff', '#5fd38a', '#ffd23f', '#e5484d'][i], 6, 6));
    strokeLine(g, 100, 400, 420, 400, 7);
  },
  globe(g) {
    blob(g, 256, 256, 190, 190, '#4fb3ff', 10);
    for (const pts of [[[150, 150], [230, 120], [260, 200], [200, 260], [140, 230]], [[290, 260], [370, 240], [400, 330], [320, 390], [280, 330]], [[300, 120], [360, 130], [340, 170]]]) poly(g, pts, '#5fd38a', 6);
  },
};
export const PROP_NAMES = Object.keys(PROPS);

export function paintProp(name) {
  const c = makeCanvas(512, 512), g = c.getContext('2d');
  (PROPS[name] || PROPS.question)(g);
  return c;
}

export function paintSetting(name, seed = 1) {
  const s = SETTINGS[name] || SETTINGS.street;
  return { light: s.light, bg: s.bg(rng(seed * 7 + 1)), mid: s.mid(rng(seed * 7 + 2)), floor: s.floor(rng(seed * 7 + 3)) };
}
