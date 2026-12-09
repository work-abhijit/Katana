// Documentary / Viral Reel 2.5D art library for scene3d/scenes/reel.html.
// Generates themed backdrops, parallax midground plates, crisp 512x512 illustrated motifs,
// and bold upper-third stat callout badges. Zero external assets; 100% copyright-free.
import { rng, makeCanvas } from './painters.js';

const TAU = Math.PI * 2;
const INK = '#0a0910';

export const REEL_THEMES = {
  history: {
    bgTop: '#1c0e06', bgBot: '#381a0a', glow: '#f59e0b', accent: '#fbbf24',
    grid: 'rgba(245,158,11,0.14)', particle: '#fde68a', floor: '#261309',
    sun: 0xffd599, hemiTop: 0xffc078, hemiBot: 0x1a0c04, rim: 0xff6b2b,
  },
  tech: {
    bgTop: '#050b18', bgBot: '#0d1f3a', glow: '#00d2ff', accent: '#38bdf8',
    grid: 'rgba(56,189,248,0.18)', particle: '#7dd3fc', floor: '#081224',
    sun: 0xdbeafe, hemiTop: 0x38bdf8, hemiBot: 0x050a14, rim: 0xa855f7,
  },
  money: {
    bgTop: '#05140c', bgBot: '#0d2b1a', glow: '#22c55e', accent: '#facc15',
    grid: 'rgba(34,197,94,0.16)', particle: '#86efac', floor: '#071a10',
    sun: 0xfef08a, hemiTop: 0x4ade80, hemiBot: 0x04120a, rim: 0xfacc15,
  },
  geography: {
    bgTop: '#061420', bgBot: '#0e2c3d', glow: '#38bdf8', accent: '#fb923c',
    grid: 'rgba(125,211,252,0.16)', particle: '#fed7aa', floor: '#091926',
    sun: 0xffe8c2, hemiTop: 0x7dd3fc, hemiBot: 0x07141f, rim: 0xfb923c,
  },
  psychology: {
    bgTop: '#120516', bgBot: '#290a28', glow: '#e11d48', accent: '#c084fc',
    grid: 'rgba(225,29,72,0.16)', particle: '#fda4af', floor: '#17071a',
    sun: 0xf5d0fe, hemiTop: 0xf43f5e, hemiBot: 0x0d0410, rim: 0xa855f7,
  },
};

export function themeForNiche(niche = '') {
  const s = String(niche).toLowerCase();
  if (/tech|upi|rail|fan|aadhaar|coin|fastag|battery|dabbawala|highway/.test(s)) return 'tech';
  if (/money|emi|gold|kirana|shrinkflation|mrp|card|ulip|coaching|restaurant/.test(s)) return 'money';
  if (/geo|station|train|kerala|bangalore|srinagar|lonar|punjab|timezone|fuel/.test(s)) return 'geography';
  if (/psych|bias|memory|serial|reels|sunk|goal|bargain|pratfall|vibration|doorway/.test(s)) return 'psychology';
  return 'history';
}

// Drawing primitives
function rrect(g, x, y, w, h, r, fill, stroke = INK, lw = 8) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw && stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.lineJoin = 'round'; g.stroke(); }
}
function circ(g, x, y, r, fill, stroke = INK, lw = 8) {
  g.beginPath(); g.arc(x, y, r, 0, TAU);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw && stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.stroke(); }
}
function poly(g, pts, fill, stroke = INK, lw = 8) {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw && stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.lineJoin = 'round'; g.stroke(); }
}
function line(g, x1, y1, x2, y2, color = INK, lw = 8) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineWidth = lw; g.strokeStyle = color; g.lineCap = 'round'; g.stroke();
}
function glowHalo(g, x, y, r, color) {
  const gr = g.createRadialGradient(x, y, r * 0.08, x, y, r);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

// Backdrop & Midground generators
export function paintThemeBackdrop(themeKey, seed = 1) {
  const T = REEL_THEMES[themeKey] || REEL_THEMES.history;
  const r = rng(seed * 13 + 3);
  const bg = makeCanvas(1024, 1536), g = bg.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 1536);
  gr.addColorStop(0, T.bgTop); gr.addColorStop(0.55, T.bgBot); gr.addColorStop(1, T.bgTop);
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 1536);
  glowHalo(g, 512, 620, 520, T.glow + '44');

  // Subtle thematic pattern
  g.strokeStyle = T.grid; g.lineWidth = 2.5;
  if (themeKey === 'tech' || themeKey === 'money') {
    for (let x = 0; x <= 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1536); g.stroke(); }
    for (let y = 0; y <= 1536; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  } else if (themeKey === 'geography') {
    for (let k = 0; k < 10; k++) {
      g.beginPath();
      const y0 = 180 + k * 125;
      for (let x = 0; x <= 1024; x += 32) {
        const y = y0 + Math.sin(x * 0.008 + k) * 45 + Math.cos(x * 0.017 - k) * 20;
        x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
  } else {
    for (let i = 0; i < 6; i++) {
      g.beginPath(); g.arc(512, 660, 140 + i * 110, 0, TAU); g.stroke();
    }
  }
  // Subtle grain
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    g.fillRect(r() * 1024, r() * 1536, 3, 3);
  }

  // Midground floating graphic rings/radar/arches (transparent)
  const mid = makeCanvas(1280, 1280), mg = mid.getContext('2d');
  mg.strokeStyle = T.accent + '40'; mg.lineWidth = 4;
  for (let rad = 220; rad <= 540; rad += 110) {
    mg.beginPath(); mg.setLineDash([28, 22]); mg.arc(640, 640, rad, 0, TAU); mg.stroke();
  }
  mg.setLineDash([]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    line(mg, 640 + Math.cos(a) * 160, 640 + Math.sin(a) * 160, 640 + Math.cos(a) * 580, 640 + Math.sin(a) * 580, T.accent + '28', 3);
  }

  // Floor plane
  const floor = makeCanvas(1024, 1024), fg = floor.getContext('2d');
  fg.fillStyle = T.floor; fg.fillRect(0, 0, 1024, 1024);
  fg.strokeStyle = T.grid; fg.lineWidth = 3;
  for (let i = 0; i <= 1024; i += 128) {
    fg.beginPath(); fg.moveTo(i, 0); fg.lineTo(i, 1024); fg.moveTo(0, i); fg.lineTo(1024, i); fg.stroke();
  }
  return { bg, mid, floor, theme: T };
}

// =================================================================== MOTIFS (512x512)
export const MOTIFS = {
  mummy(g) {
    glowHalo(g, 256, 256, 230, 'rgba(251,191,36,0.35)');
    // Sarcophagus body
    poly(g, [[180, 86], [332, 86], [372, 220], [332, 466], [180, 466], [140, 220]], '#d97706');
    poly(g, [[200, 106], [312, 106], [344, 220], [310, 446], [202, 446], [168, 220]], '#fbbf24');
    // Nemes headdress stripes
    for (let y = 120; y <= 230; y += 24) line(g, 168, y, 344, y, '#1e3a8a', 8);
    // Face
    circ(g, 256, 178, 52, '#fde68a');
    circ(g, 236, 172, 7, INK, null, 0); circ(g, 276, 172, 7, INK, null, 0);
    line(g, 256, 182, 256, 198, INK, 6);
    // Glowing spice dot at nose + crossed arms
    circ(g, 256, 192, 12, '#ef4444', '#ffffff', 4);
    for (let y = 270; y <= 410; y += 36) line(g, 195, y, 317, y, '#92400e', 6);
  },
  pepper(g) {
    glowHalo(g, 256, 270, 220, 'rgba(239,68,68,0.32)');
    // Spice bowl
    poly(g, [[80, 280], [432, 280], [380, 410], [132, 410]], '#b45309');
    rrect(g, 70, 260, 372, 34, 16, '#f59e0b');
    // Heap of dark peppercorns
    const pts = [[165,245,36],[225,220,40],[290,222,40],[345,246,35],[195,180,36],[260,165,42],[320,185,35],[255,250,38]];
    for (const [x, y, r] of pts) {
      circ(g, x, y, r, '#27272a');
      circ(g, x - r * 0.28, y - r * 0.28, r * 0.22, '#71717a', null, 0);
    }
    // Gold sparkle
    poly(g, [[400, 96], [412, 128], [444, 140], [412, 152], [400, 184], [388, 152], [356, 140], [388, 128]], '#fde047', INK, 5);
  },
  potato(g) {
    glowHalo(g, 256, 260, 220, 'rgba(250,204,21,0.3)');
    rrect(g, 110, 190, 292, 240, 42, '#a16207');
    line(g, 130, 220, 382, 220, '#fde047', 6);
    for (const [x, y, rx, ry] of [[190, 180, 62, 46], [305, 175, 68, 48], [250, 295, 76, 54]]) {
      g.beginPath(); g.ellipse(x, y, rx, ry, 0.2, 0, TAU);
      g.fillStyle = '#d97706'; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
      circ(g, x - 18, y - 10, 5, '#78350f', null, 0);
      circ(g, x + 22, y + 8, 5, '#78350f', null, 0);
    }
    circ(g, 375, 360, 56, '#facc15');
    g.fillStyle = INK; g.font = '900 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₹', 375, 364);
  },
  crown_sword(g) {
    glowHalo(g, 256, 256, 220, 'rgba(251,191,36,0.35)');
    line(g, 110, 410, 402, 110, '#e2e8f0', 22);
    line(g, 110, 410, 402, 110, INK, 6);
    line(g, 110, 110, 402, 410, '#cbd5e1', 22);
    line(g, 110, 110, 402, 410, INK, 6);
    poly(g, [[120, 310], [140, 160], [205, 230], [256, 130], [307, 230], [372, 160], [392, 310]], '#fbbf24');
    rrect(g, 116, 300, 280, 46, 12, '#d97706');
    circ(g, 256, 256, 18, '#ef4444');
  },
  protest_crowd(g) {
    glowHalo(g, 256, 240, 230, 'rgba(225,29,72,0.38)');
    rrect(g, 130, 80, 252, 130, 14, '#ef4444');
    line(g, 256, 210, 256, 420, '#cbd5e1', 12);
    for (const [x, y, s] of [[120, 340, 0.85], [200, 320, 0.95], [312, 320, 0.95], [392, 340, 0.85]]) {
      circ(g, x, y - 48 * s, 32 * s, '#1e293b', '#f8fafc', 5);
      rrect(g, x - 36 * s, y - 12 * s, 72 * s, 110 * s, 24, '#1e293b', '#f8fafc', 5);
    }
  },
  boat_ocean(g) {
    glowHalo(g, 256, 240, 220, 'rgba(56,189,248,0.35)');
    poly(g, [[70, 310], [442, 310], [380, 395], [132, 395]], '#b45309');
    line(g, 256, 100, 256, 310, '#78350f', 12);
    poly(g, [[264, 110], [400, 245], [264, 270]], '#fef3c7');
    poly(g, [[120, 260], [248, 125], [248, 270]], '#fde68a');
    for (let x = 50; x <= 460; x += 64) {
      g.beginPath(); g.arc(x, 412, 36, 0, Math.PI, true); g.lineWidth = 10; g.strokeStyle = '#38bdf8'; g.stroke();
    }
  },
  observatory(g) {
    glowHalo(g, 256, 240, 220, 'rgba(251,191,36,0.3)');
    poly(g, [[110, 420], [250, 110], [290, 110], [290, 420]], '#ea580c');
    g.beginPath(); g.arc(270, 300, 150, 0.15, Math.PI - 0.15); g.lineWidth = 22; g.strokeStyle = '#fdba74'; g.stroke();
    circ(g, 130, 130, 36, '#fde047');
    line(g, 165, 165, 250, 240, '#fde047', 6);
  },
  diamond(g) {
    glowHalo(g, 256, 256, 230, 'rgba(56,189,248,0.45)');
    poly(g, [[140, 140], [372, 140], [440, 220], [256, 430], [72, 220]], '#38bdf8');
    poly(g, [[140, 140], [256, 140], [200, 220], [72, 220]], '#bae6fd', INK, 6);
    poly(g, [[256, 140], [372, 140], [440, 220], [312, 220]], '#7dd3fc', INK, 6);
    poly(g, [[200, 220], [312, 220], [256, 430]], '#0284c7', INK, 6);
    line(g, 72, 220, 440, 220, INK, 6);
  },
  upi_qr(g) {
    glowHalo(g, 256, 256, 230, 'rgba(34,197,94,0.35)');
    rrect(g, 136, 56, 240, 400, 32, '#1e293b', '#94a3b8', 8);
    rrect(g, 156, 96, 200, 300, 16, '#f8fafc', INK, 6);
    // QR blocks
    for (const [x, y] of [[176, 118], [276, 118], [176, 218]]) {
      rrect(g, x, y, 60, 60, 8, '#0f172a', null, 0);
      rrect(g, x + 14, y + 14, 32, 32, 4, '#f8fafc', null, 0);
      rrect(g, x + 22, y + 22, 16, 16, 2, '#0f172a', null, 0);
    }
    circ(g, 332, 326, 62, '#22c55e', '#ffffff', 8);
    line(g, 304, 326, 324, 348, '#ffffff', 12);
    line(g, 324, 348, 362, 302, '#ffffff', 12);
  },
  plug_pin(g) {
    glowHalo(g, 256, 256, 220, 'rgba(56,189,248,0.32)');
    // Thick & long top earth pin
    rrect(g, 226, 58, 60, 150, 24, '#facc15');
    // Left & right thinner pins
    rrect(g, 128, 132, 42, 90, 18, '#e2e8f0');
    rrect(g, 342, 132, 42, 90, 18, '#e2e8f0');
    // Body
    rrect(g, 102, 210, 308, 190, 38, '#1e293b', '#cbd5e1', 8);
    rrect(g, 226, 400, 60, 62, 12, '#334155');
    poly(g, [[262, 244], [228, 308], [260, 308], [244, 366], [292, 294], [258, 294]], '#facc15', INK, 5);
  },
  fastag_car(g) {
    glowHalo(g, 256, 256, 220, 'rgba(56,189,248,0.32)');
    rrect(g, 60, 80, 392, 36, 10, '#f59e0b');
    line(g, 90, 116, 90, 420, '#94a3b8', 14);
    line(g, 422, 116, 422, 420, '#94a3b8', 14);
    for (const rad of [45, 80, 115]) {
      g.beginPath(); g.arc(256, 120, rad, 0.2 * Math.PI, 0.8 * Math.PI);
      g.lineWidth = 8; g.strokeStyle = '#38bdf8'; g.stroke();
    }
    poly(g, [[100, 370], [130, 295], [200, 285], [235, 235], [330, 235], [375, 285], [412, 305], [412, 370]], '#3b82f6');
    circ(g, 165, 375, 34, '#1e293b', '#e2e8f0', 6);
    circ(g, 350, 375, 34, '#1e293b', '#e2e8f0', 6);
  },
  train_wire(g) {
    glowHalo(g, 256, 256, 220, 'rgba(56,189,248,0.34)');
    line(g, 60, 110, 260, 145, '#fde047', 8);
    line(g, 260, 145, 452, 110, '#fde047', 8);
    line(g, 256, 145, 210, 195, '#cbd5e1', 10);
    line(g, 210, 195, 256, 240, '#cbd5e1', 10);
    rrect(g, 116, 240, 280, 190, 32, '#ef4444', '#f8fafc', 8);
    rrect(g, 152, 268, 208, 72, 14, '#7dd3fc');
    circ(g, 165, 385, 20, '#fde047'); circ(g, 347, 385, 20, '#fde047');
  },
  ceiling_fan(g) {
    glowHalo(g, 256, 256, 220, 'rgba(56,189,248,0.32)');
    line(g, 256, 60, 256, 190, '#cbd5e1', 14);
    rrect(g, 60, 185, 170, 34, 16, '#e2e8f0');
    rrect(g, 282, 185, 170, 34, 16, '#e2e8f0');
    circ(g, 256, 202, 42, '#38bdf8');
    for (const x of [150, 256, 362]) {
      line(g, x, 260, x, 400, '#38bdf8', 12);
      poly(g, [[x - 24, 376], [x + 24, 376], [x, 424]], '#38bdf8', INK, 5);
    }
  },
  aadhaar_math(g) {
    glowHalo(g, 256, 256, 220, 'rgba(56,189,248,0.3)');
    rrect(g, 66, 130, 380, 250, 24, '#f8fafc', '#38bdf8', 8);
    rrect(g, 66, 130, 380, 42, 16, '#f97316', null, 0);
    rrect(g, 92, 196, 86, 102, 12, '#cbd5e1', INK, 5);
    rrect(g, 202, 204, 210, 24, 6, '#94a3b8', null, 0);
    rrect(g, 202, 246, 160, 24, 6, '#94a3b8', null, 0);
    g.fillStyle = '#0f172a'; g.font = '900 40px monospace'; g.textAlign = 'center';
    g.fillText('1234 5678 9012', 256, 346);
    circ(g, 396, 342, 42, '#22c55e', '#ffffff', 6);
    line(g, 376, 342, 390, 358, '#ffffff', 8); line(g, 390, 358, 418, 326, '#ffffff', 8);
  },
  battery_signal(g) {
    glowHalo(g, 256, 256, 220, 'rgba(239,68,68,0.38)');
    rrect(g, 136, 96, 240, 330, 28, '#1e293b', '#94a3b8', 8);
    rrect(g, 210, 62, 92, 38, 10, '#94a3b8');
    rrect(g, 158, 320, 196, 84, 14, '#ef4444', null, 0);
    poly(g, [[268, 148], [218, 232], [258, 232], [240, 300], [298, 212], [258, 212]], '#facc15', INK, 5);
  },
  coin_note(g) {
    glowHalo(g, 256, 256, 220, 'rgba(250,204,21,0.38)');
    circ(g, 256, 256, 168, '#eab308', '#fef08a', 8);
    circ(g, 256, 256, 118, '#cbd5e1', INK, 8);
    g.fillStyle = INK; g.font = '900 94px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('₹10', 256, 260);
  },
  price_tag(g) {
    glowHalo(g, 256, 256, 220, 'rgba(250,204,21,0.34)');
    rrect(g, 76, 130, 164, 240, 22, '#22c55e', '#ffffff', 6);
    rrect(g, 272, 130, 164, 240, 22, '#ef4444', '#ffffff', 6);
    g.fillStyle = '#ffffff'; g.font = '900 54px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('₹20', 158, 250);
    g.fillText('₹100', 354, 250);
    line(g, 226, 250, 286, 250, '#fde047', 12);
    poly(g, [[270, 224], [304, 250], [270, 276]], '#fde047', INK, 4);
  },
  gold_bars(g) {
    glowHalo(g, 256, 256, 230, 'rgba(250,204,21,0.42)');
    for (const [x, y] of [[156, 280], [276, 280], [216, 180]]) {
      poly(g, [[x - 80, y + 60], [x - 50, y - 40], [x + 50, y - 40], [x + 80, y + 60]], '#facc15');
      poly(g, [[x - 50, y - 40], [x + 50, y - 40], [x + 62, y + 40], [x - 62, y + 40]], '#fde047', INK, 5);
    }
  },
  brain_spotlight(g) {
    glowHalo(g, 256, 256, 230, 'rgba(225,29,72,0.42)');
    // Spotlight cone
    poly(g, [[256, 40], [70, 440], [442, 440]], 'rgba(253,224,71,0.22)', null, 0);
    circ(g, 224, 252, 88, '#f43f5e', '#fda4af', 8);
    circ(g, 288, 252, 88, '#e11d48', '#fda4af', 8);
    circ(g, 256, 200, 74, '#fb7185', '#fda4af', 6);
    // Watching eyes
    for (const [ex, ey] of [[106, 140], [406, 140], [90, 340], [422, 340]]) {
      g.beginPath(); g.ellipse(ex, ey, 36, 20, 0, 0, TAU); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
      circ(g, ex, ey, 11, '#e11d48', INK, 3);
    }
  },
  doorway(g) {
    glowHalo(g, 256, 256, 230, 'rgba(192,132,252,0.4)');
    rrect(g, 136, 72, 240, 368, 12, '#3b0764', '#e9d5ff', 8);
    poly(g, [[156, 92], [296, 128], [296, 400], [156, 420]], '#fde047');
    circ(g, 270, 266, 12, '#7c2d12', INK, 4);
  },
  map_pin(g) {
    glowHalo(g, 256, 256, 220, 'rgba(251,146,60,0.35)');
    rrect(g, 76, 110, 360, 290, 24, '#0f172a', '#38bdf8', 8);
    g.beginPath(); g.setLineDash([14, 12]); g.moveTo(130, 310); g.quadraticCurveTo(256, 160, 376, 250);
    g.lineWidth = 8; g.strokeStyle = '#facc15'; g.stroke(); g.setLineDash([]);
    for (const [px, py, col] of [[130, 310, '#ef4444'], [376, 250, '#22c55e']]) {
      circ(g, px, py - 24, 24, col, '#ffffff', 5);
      poly(g, [[px - 14, py - 8], [px + 14, py - 8], [px, py + 16]], col, '#ffffff', 4);
    }
  },
  clock_time(g) {
    glowHalo(g, 256, 256, 220, 'rgba(250,204,21,0.35)');
    circ(g, 256, 256, 164, '#f8fafc', '#f59e0b', 10);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      line(g, 256 + Math.cos(a) * 124, 256 + Math.sin(a) * 124, 256 + Math.cos(a) * 144, 256 + Math.sin(a) * 144, INK, 6);
    }
    line(g, 256, 256, 256, 148, INK, 12);
    line(g, 256, 256, 344, 290, '#ef4444', 10);
    circ(g, 256, 256, 16, '#ef4444');
  },
  chart_rise(g) {
    glowHalo(g, 256, 256, 220, 'rgba(34,197,94,0.35)');
    rrect(g, 76, 96, 360, 320, 20, '#0f172a', '#4ade80', 8);
    [[118, 80, '#38bdf8'], [190, 140, '#facc15'], [262, 110, '#fb923c'], [334, 210, '#22c55e']].forEach(([x, h, c]) => {
      rrect(g, x, 368 - h, 50, h, 8, c, INK, 5);
    });
    line(g, 102, 368, 410, 368, '#e2e8f0', 8);
  },
  shield_lock(g) {
    glowHalo(g, 256, 256, 220, 'rgba(56,189,248,0.38)');
    poly(g, [[256, 68], [404, 126], [386, 304], [256, 440], [126, 304], [108, 126]], '#0284c7', '#e0f2fe', 10);
    rrect(g, 204, 228, 104, 92, 14, '#facc15', INK, 6);
    g.beginPath(); g.arc(256, 228, 34, Math.PI, 0); g.lineWidth = 14; g.strokeStyle = '#f8fafc'; g.stroke();
  },
  magnifying_glass(g) {
    glowHalo(g, 256, 256, 220, 'rgba(250,204,21,0.35)');
    line(g, 300, 300, 424, 424, '#b45309', 28);
    line(g, 300, 300, 424, 424, INK, 8);
    circ(g, 216, 216, 126, 'rgba(125,211,252,0.45)', '#f8fafc', 14);
    g.fillStyle = '#fde047'; g.font = '900 130px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('?', 216, 224);
  },
  lightbulb_idea(g) {
    glowHalo(g, 256, 220, 230, 'rgba(250,204,21,0.45)');
    circ(g, 256, 205, 118, '#fde047', INK, 8);
    rrect(g, 204, 310, 104, 86, 14, '#94a3b8');
    line(g, 212, 342, 300, 342, INK, 6);
    line(g, 212, 370, 300, 370, INK, 6);
    line(g, 222, 238, 256, 184, '#ea580c', 10);
    line(g, 256, 184, 290, 238, '#ea580c', 10);
  },
};

export const MOTIF_NAMES = Object.keys(MOTIFS);

export function paintMotif(name) {
  const c = makeCanvas(512, 512), g = c.getContext('2d');
  const fn = MOTIFS[name] || MOTIFS.magnifying_glass;
  fn(g);
  return c;
}

export function paintStatBadge(text, accent = '#facc15') {
  const c = makeCanvas(720, 130), g = c.getContext('2d');
  if (!text) return c;
  const label = String(text).toUpperCase().slice(0, 22);
  g.font = '900 44px "Arial Black", Arial, sans-serif';
  const tw = Math.min(620, g.measureText(label).width);
  const bw = tw + 68;
  const bx = (720 - bw) / 2;
  rrect(g, bx, 18, bw, 88, 22, 'rgba(10, 12, 20, 0.88)', accent, 6);
  g.fillStyle = accent;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 360, 64, 620);
  return c;
}
