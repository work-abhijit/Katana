// Procedural 2D asset painters for the 2.5D engine. Every painter is deterministic (seeded)
// and palette-driven, so a scene spec (from content/<id>.json, usually written by Groq)
// fully defines the look. Three layers: background (opaque), midground and hero (transparent).

export function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
export function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

function hexRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
/** rgba() string for a hex colour, optionally lightened (f > 0) or darkened (f < 0). */
export function col(hex, a = 1, f = 0) {
  let [r, g, b] = hexRgb(hex);
  if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
}
function glowDot(g, x, y, rad, hex, a = 0.9) {
  const gr = g.createRadialGradient(x, y, 0, x, y, rad);
  gr.addColorStop(0, col(hex, a, 0.4)); gr.addColorStop(1, col(hex, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
}
function stars(g, w, h, r, n, hex = '#ffffff') {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, s = r();
    g.fillStyle = col(hex, 0.25 + s * 0.6); g.beginPath(); g.arc(x, y, 0.6 + s * 2.2, 0, TAU); g.fill();
    if (s > 0.985) { glowDot(g, x, y, 22, hex, 0.7); g.fillRect(x - 18, y - 0.8, 36, 1.6); g.fillRect(x - 0.8, y - 18, 1.6, 36); }
  }
}

// ============================================================ BACKGROUNDS (1024x2048)
const BG_W = 1024, BG_H = 2048;

function tunnel(p, r) {
  const c = makeCanvas(BG_W, BG_H), g = c.getContext('2d');
  const bg = g.createRadialGradient(512, 980, 30, 512, 980, 1150);
  bg.addColorStop(0, '#010208'); bg.addColorStop(0.28, col(p.bgDark, 1, -0.4)); bg.addColorStop(0.6, p.bgDark); bg.addColorStop(1, p.bgGlow);
  g.fillStyle = bg; g.fillRect(0, 0, BG_W, BG_H);
  for (let i = 0; i < 16; i++) {
    const base = 120 + i * 62, pts = 72;
    g.beginPath();
    for (let k = 0; k <= pts; k++) {
      const a = (k / pts) * TAU;
      const rad = base * (1 + 0.07 * Math.sin(a * 3 + i * 1.7) + 0.04 * Math.sin(a * 7 + i) + 0.02 * r());
      const x = 512 + Math.cos(a) * rad * 0.95, y = 980 + Math.sin(a) * rad * 1.28;
      k ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
    g.strokeStyle = col(p.bgGlow, 0.05 + i * 0.012, 0.3); g.lineWidth = 6 + i * 1.5;
    g.shadowColor = col(p.bgGlow, 0.7, 0.3); g.shadowBlur = 30; g.stroke();
  }
  g.shadowBlur = 0;
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU, sx = 512 + Math.cos(a) * 1100, sy = 980 + Math.sin(a) * 1400;
    g.beginPath(); g.moveTo(sx, sy);
    g.bezierCurveTo(lerp(sx, 512, 0.35) + (r() - 0.5) * 300, lerp(sy, 980, 0.35) + (r() - 0.5) * 300,
      lerp(sx, 512, 0.7) + (r() - 0.5) * 200, lerp(sy, 980, 0.7) + (r() - 0.5) * 200, 512 + (r() - 0.5) * 120, 980 + (r() - 0.5) * 160);
    g.strokeStyle = col(p.accent, 0.10 + r() * 0.12); g.lineWidth = 3 + r() * 9; g.lineCap = 'round';
    g.shadowColor = col(p.accent, 0.6); g.shadowBlur = 18; g.stroke();
  }
  g.shadowBlur = 0;
  for (let i = 0; i < 260; i++) glowDot(g, r() * BG_W, r() * BG_H, 6 + r() * 20, r() > 0.5 ? p.mid : p.accent);
  return c;
}

function nebula(p, r) {
  const c = makeCanvas(BG_W, BG_H), g = c.getContext('2d');
  g.fillStyle = col(p.bgDark, 1, -0.6); g.fillRect(0, 0, BG_W, BG_H);
  for (let i = 0; i < 60; i++) {
    const x = r() * BG_W, y = r() * BG_H, rad = 150 + r() * 450, hex = [p.bgGlow, p.accent, p.bgDark][i % 3];
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, col(hex, 0.16 + r() * 0.12, 0.1)); gr.addColorStop(1, col(hex, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  stars(g, BG_W, BG_H, r, 900);
  return c;
}

function deepOcean(p, r) {
  const c = makeCanvas(BG_W, BG_H), g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, BG_H);
  bg.addColorStop(0, col(p.bgGlow, 1, 0.1)); bg.addColorStop(0.35, p.bgGlow); bg.addColorStop(0.75, p.bgDark); bg.addColorStop(1, col(p.bgDark, 1, -0.7));
  g.fillStyle = bg; g.fillRect(0, 0, BG_W, BG_H);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const x = r() * BG_W, w0 = 30 + r() * 60, w1 = 200 + r() * 260, sk = (r() - 0.5) * 500;
    const gr = g.createLinearGradient(0, 0, 0, BG_H * 0.85);
    gr.addColorStop(0, col(p.mid, 0.22, 0.5)); gr.addColorStop(1, col(p.mid, 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w0, 0); g.lineTo(x + w0, 0); g.lineTo(x + sk + w1, BG_H * 0.85); g.lineTo(x + sk - w1, BG_H * 0.85); g.closePath(); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = col(p.mid, 0.12, 0.6); g.lineWidth = 3;
  for (let i = 0; i < 40; i++) {
    const y = r() * 380; g.beginPath();
    for (let x = 0; x <= BG_W; x += 16) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 14);
    g.stroke();
  }
  for (let i = 0; i < 500; i++) { g.fillStyle = col('#ffffff', 0.1 + r() * 0.35); g.beginPath(); g.arc(r() * BG_W, r() * BG_H, 0.8 + r() * 2.4, 0, TAU); g.fill(); }
  return c;
}

function circuit(p, r) {
  const c = makeCanvas(BG_W, BG_H), g = c.getContext('2d');
  g.fillStyle = col(p.bgDark, 1, -0.65); g.fillRect(0, 0, BG_W, BG_H);
  const vg = g.createRadialGradient(512, 1000, 50, 512, 1000, 1200);
  vg.addColorStop(0, col(p.bgGlow, 0.35)); vg.addColorStop(1, col(p.bgGlow, 0));
  g.fillStyle = vg; g.fillRect(0, 0, BG_W, BG_H);
  g.strokeStyle = col(p.bgGlow, 0.10, 0.3); g.lineWidth = 1;
  for (let x = 0; x <= BG_W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, BG_H); g.stroke(); }
  for (let y = 0; y <= BG_H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(BG_W, y); g.stroke(); }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 70; i++) {
    let x = Math.round(r() * 16) * 64, y = Math.round(r() * 32) * 64;
    const hex = r() > 0.3 ? p.accent : p.mid;
    g.strokeStyle = col(hex, 0.55, 0.2); g.lineWidth = 3 + r() * 3; g.shadowColor = col(hex, 0.9); g.shadowBlur = 16;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 3 + r() * 5; k++) {
      if (r() > 0.5) x += (r() > 0.5 ? 1 : -1) * 64 * (1 + Math.floor(r() * 4)); else y += (r() > 0.5 ? 1 : -1) * 64 * (1 + Math.floor(r() * 4));
      g.lineTo(x, y);
    }
    g.stroke(); g.shadowBlur = 0;
    g.fillStyle = col(hex, 1, 0.5); g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill();
  }
  return c;
}

function horizon(p, r) {
  const c = makeCanvas(BG_W, BG_H), g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 1400);
  sky.addColorStop(0, col(p.bgDark, 1, -0.6)); sky.addColorStop(0.6, p.bgDark); sky.addColorStop(1, p.bgGlow);
  g.fillStyle = sky; g.fillRect(0, 0, BG_W, BG_H);
  stars(g, BG_W, 800, r, 350);
  glowDot(g, 512, 1300, 520, p.accent, 0.55);
  g.fillStyle = col(p.accent, 1, 0.45); g.beginPath(); g.arc(512, 1300, 120, 0, TAU); g.fill();
  for (let layer = 0; layer < 4; layer++) {
    const yBase = 1250 + layer * 120, amp = 160 - layer * 25;
    g.fillStyle = col(p.bgDark, 1, -0.35 - layer * 0.15); g.beginPath(); g.moveTo(0, BG_H);
    for (let x = 0; x <= BG_W; x += 8) g.lineTo(x, yBase - Math.abs(Math.sin(x * 0.004 + layer * 2 + r() * 0.02)) * amp - Math.sin(x * 0.019 + layer) * 30);
    g.lineTo(BG_W, BG_H); g.closePath(); g.fill();
  }
  return c;
}

// =========================================================== MIDGROUNDS (2048x2048)
const MS = 2048;
function scatter(r, n, minR, maxR, maxTries = 500) {
  const out = [];
  for (let t = 0; t < maxTries && out.length < n; t++) {
    const rad = minR + r() * (maxR - minR), x = rad + r() * (MS - 2 * rad), y = rad + r() * (MS - 2 * rad);
    if (out.every((q) => Math.hypot(q.x - x, q.y - y) > (q.rad + rad) * 1.05)) out.push({ x, y, rad });
  }
  return out;
}

function cells(p, r, count) {
  const c = makeCanvas(MS, MS), g = c.getContext('2d');
  for (const { x, y, rad } of scatter(r, count, 80, 230)) {
    const glow = g.createRadialGradient(x, y, rad * 0.8, x, y, rad * 1.7);
    glow.addColorStop(0, col(p.mid, 0.2)); glow.addColorStop(1, col(p.mid, 0));
    g.fillStyle = glow; g.beginPath(); g.arc(x, y, rad * 1.7, 0, TAU); g.fill();
    const body = g.createRadialGradient(x - rad * 0.2, y - rad * 0.2, rad * 0.1, x, y, rad);
    body.addColorStop(0, col(p.mid, 0.75, -0.55)); body.addColorStop(1, col(p.mid, 0.55, 0.1));
    g.fillStyle = body; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
    g.strokeStyle = col(p.mid, 1, 0.65); g.lineWidth = 12; g.shadowColor = col(p.mid, 1); g.shadowBlur = 44; g.stroke(); g.shadowBlur = 0;
    const nx = x + (r() - 0.5) * rad * 0.35, ny = y + (r() - 0.5) * rad * 0.35, nr = rad * (0.30 + r() * 0.1);
    glowDot(g, nx, ny, nr * 1.6, p.mid, 0.95);
    for (let k = 0; k < 9; k++) {
      const a = r() * TAU, d = rad * (0.45 + r() * 0.4);
      g.fillStyle = col(p.mid, 0.7, 0.7); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 4 + r() * 6, 0, TAU); g.fill();
    }
  }
  return c;
}

function bubbles(p, r, count) {
  const c = makeCanvas(MS, MS), g = c.getContext('2d');
  for (const { x, y, rad } of scatter(r, count, 60, 210)) {
    const b = g.createRadialGradient(x, y, rad * 0.55, x, y, rad);
    b.addColorStop(0, col(p.mid, 0.04)); b.addColorStop(1, col(p.mid, 0.35, 0.3));
    g.fillStyle = b; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
    g.strokeStyle = col(p.mid, 0.9, 0.6); g.lineWidth = 5; g.shadowColor = col(p.mid, 0.9); g.shadowBlur = 24; g.stroke(); g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(x - rad * 0.35, y - rad * 0.4, rad * 0.18, rad * 0.09, -0.6, 0, TAU); g.fill();
  }
  return c;
}

function shards(p, r, count) {
  const c = makeCanvas(MS, MS), g = c.getContext('2d');
  for (const { x, y, rad } of scatter(r, count, 70, 200)) {
    const n = 5 + Math.floor(r() * 3), rot = r() * TAU, pts = [];
    for (let k = 0; k < n; k++) { const a = rot + (k / n) * TAU, d = rad * (0.55 + r() * 0.45) * (k % 2 ? 0.7 : 1.15); pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 1.3]); }
    const gr = g.createLinearGradient(x - rad, y - rad, x + rad, y + rad);
    gr.addColorStop(0, col(p.mid, 0.75, 0.5)); gr.addColorStop(1, col(p.mid, 0.35, -0.4));
    g.fillStyle = gr; g.beginPath(); pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fill();
    g.strokeStyle = col(p.mid, 1, 0.7); g.lineWidth = 5; g.shadowColor = col(p.mid, 1); g.shadowBlur = 30; g.stroke(); g.shadowBlur = 0;
    g.strokeStyle = col('#ffffff', 0.35); g.lineWidth = 2;
    pts.forEach(([px, py]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(px, py); g.stroke(); });
  }
  return c;
}

function rocks(p, r, count) {
  const c = makeCanvas(MS, MS), g = c.getContext('2d');
  for (const { x, y, rad } of scatter(r, count, 60, 220)) {
    const n = 18, pts = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU, d = rad * (0.75 + r() * 0.3); pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); }
    const path = () => { g.beginPath(); pts.forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); };
    const gr = g.createRadialGradient(x - rad * 0.35, y - rad * 0.35, rad * 0.1, x, y, rad * 1.1);
    gr.addColorStop(0, '#9a8f86'); gr.addColorStop(0.6, '#4a423d'); gr.addColorStop(1, '#151210');
    g.fillStyle = gr; path(); g.fill();
    g.save(); path(); g.clip();
    for (let k = 0; k < 7; k++) {
      const cx = x + (r() - 0.5) * rad, cy = y + (r() - 0.5) * rad, cr = rad * (0.08 + r() * 0.18);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(cx, cy, cr, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.15)'; g.lineWidth = 3; g.beginPath(); g.arc(cx - 2, cy - 2, cr, Math.PI, Math.PI * 1.6); g.stroke();
    }
    g.restore();
    g.strokeStyle = col(p.mid, 0.8, 0.3); g.lineWidth = 6; g.shadowColor = col(p.mid, 0.8); g.shadowBlur = 20;
    g.beginPath(); pts.slice(0, 7).forEach(([px, py], k) => (k ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke(); g.shadowBlur = 0;
  }
  return c;
}

function hexgrid(p, r, count) {
  const c = makeCanvas(MS, MS), g = c.getContext('2d');
  for (const { x, y, rad } of scatter(r, count, 70, 190)) {
    g.beginPath();
    for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k / 6) * TAU; k ? g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad) : g.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
    g.closePath();
    g.fillStyle = col(p.mid, 0.12); g.fill();
    g.strokeStyle = col(p.mid, 0.95, 0.5); g.lineWidth = 6; g.shadowColor = col(p.mid, 1); g.shadowBlur = 28; g.stroke(); g.shadowBlur = 0;
    g.strokeStyle = col(p.mid, 0.6, 0.3); g.lineWidth = 4;
    for (let k = 0; k < 3; k++) { const yy = y - rad * 0.3 + k * rad * 0.3, w = rad * (0.4 + r() * 0.6); g.beginPath(); g.moveTo(x - rad * 0.5, yy); g.lineTo(x - rad * 0.5 + w, yy); g.stroke(); }
    glowDot(g, x + rad * 0.45, y - rad * 0.3, rad * 0.18, p.accent, 1);
  }
  return c;
}

function particles(p, r, count) {
  const c = makeCanvas(MS, MS), g = c.getContext('2d');
  for (let i = 0; i < count * 20; i++) glowDot(g, r() * MS, r() * MS, 10 + r() * 60, r() > 0.3 ? p.mid : p.accent, 0.5 + r() * 0.5);
  return c;
}

// =============================================================== HEROES (1024x1536)
const HW = 1024, HH = 1536;

function capsulePoint(s, L, rr) {
  const half = L / 2, arc = Math.PI * rr, P = 2 * L + 2 * arc;
  s = ((s % P) + P) % P;
  if (s < L) return { x: -half + s, y: -rr, nx: 0, ny: -1 };
  s -= L;
  if (s < arc) { const a = -Math.PI / 2 + s / rr; return { x: half + Math.cos(a) * rr, y: Math.sin(a) * rr, nx: Math.cos(a), ny: Math.sin(a) }; }
  s -= arc;
  if (s < L) return { x: half - s, y: rr, nx: 0, ny: 1 };
  s -= L;
  const a = Math.PI / 2 + s / rr;
  return { x: -half + Math.cos(a) * rr, y: Math.sin(a) * rr, nx: Math.cos(a), ny: Math.sin(a) };
}

function bacterium(p, r) {
  const c = makeCanvas(HW, HH), g = c.getContext('2d');
  const L = 480, R = 170, half = L / 2;
  g.translate(512, 768); g.rotate(-1.28);
  const bodyPath = () => { g.beginPath(); g.arc(half, 0, R, -Math.PI / 2, Math.PI / 2); g.arc(-half, 0, R, Math.PI / 2, Math.PI * 1.5); g.closePath(); };
  g.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const y0 = (k - 1) * 55, ph = k * 1.7;
    for (let u = 0; u < 1; u += 0.01) {
      const x0 = -half - R * 0.85 - u * 330, y1 = y0 + Math.sin(u * 9 + ph) * 48 * u;
      const x1 = -half - R * 0.85 - (u + 0.01) * 330, y2 = y0 + Math.sin((u + 0.01) * 9 + ph) * 48 * (u + 0.01);
      g.strokeStyle = col(p.hero, 0.95 - u * 0.4, 0.2 + u * 0.2); g.lineWidth = 15 - u * 11;
      g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y2); g.stroke();
    }
  }
  const P = 2 * L + 2 * Math.PI * R;
  const spike = (s, len, base, fill) => {
    const q = capsulePoint(s, L, R), tx = -q.ny, ty = q.nx;
    g.fillStyle = fill; g.beginPath();
    g.moveTo(q.x - tx * base - q.nx * 6, q.y - ty * base - q.ny * 6);
    g.lineTo(q.x + q.nx * len, q.y + q.ny * len);
    g.lineTo(q.x + tx * base - q.nx * 6, q.y + ty * base - q.ny * 6);
    g.closePath(); g.fill();
  };
  for (let i = 0; i < 170; i++) spike(r() * P, 28 + r() * 62, 6 + r() * 5, col(p.hero, 1, -0.45));
  for (let i = 0; i < 12; i++) spike((i / 12) * P + r() * 40, 120 + r() * 50, 15, col(p.hero, 1, -0.62));
  g.save(); bodyPath(); g.clip();
  const gr = g.createLinearGradient(0, -R, 0, R);
  gr.addColorStop(0, col(p.hero, 1, -0.65)); gr.addColorStop(0.2, col(p.hero, 1, -0.25)); gr.addColorStop(0.42, col(p.hero, 1, 0.12));
  gr.addColorStop(0.7, col(p.hero, 1, -0.15)); gr.addColorStop(1, col(p.hero, 1, -0.7));
  g.fillStyle = gr; g.fillRect(-half - R, -R, L + 2 * R, 2 * R);
  for (let i = 0; i < 46; i++) {
    const x = (r() - 0.5) * (L + R), y = (r() - 0.5) * 2 * R, rad = 14 + r() * 38;
    const bl = g.createRadialGradient(x, y, 0, x, y, rad);
    bl.addColorStop(0, r() > 0.5 ? col(p.hero, 0.45, -0.6) : col(p.hero, 0.35, 0.35)); bl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = bl; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = r() > 0.5 ? col(p.hero, 0.35, -0.7) : col(p.hero, 0.30, 0.45);
    g.beginPath(); g.arc((r() - 0.5) * (L + 2 * R), (r() - 0.5) * 2 * R, 1.5 + r() * 3.5, 0, TAU); g.fill();
  }
  g.strokeStyle = col(p.hero, 0.55, -0.55); g.lineWidth = 7;
  for (let k = 0; k < 6; k++) {
    g.beginPath();
    for (let u = 0; u <= 1; u += 0.02) { const x = -half * 0.6 + u * half * 1.2, y = Math.sin(u * 14 + k) * R * 0.45 + (k - 3) * 14; u ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  const hl = g.createRadialGradient(-half * 0.2, -R * 0.55, 5, -half * 0.2, -R * 0.55, R * 1.2);
  hl.addColorStop(0, 'rgba(255,240,200,0.55)'); hl.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = hl; g.fillRect(-half - R, -R, L + 2 * R, 2 * R);
  g.restore();
  bodyPath(); g.strokeStyle = col(p.hero, 1, -0.85); g.lineWidth = 16; g.stroke();
  bodyPath(); g.strokeStyle = col(p.hero, 0.55, 0.5); g.lineWidth = 5; g.stroke();
  for (const ey of [-62, 62]) {
    g.save(); g.translate(half + 20, ey); g.rotate(ey < 0 ? 0.5 : -0.5);
    g.shadowColor = '#ffd23a'; g.shadowBlur = 26;
    g.fillStyle = '#ffe36a'; g.beginPath(); g.moveTo(-48, 0); g.lineTo(0, -15); g.lineTo(48, 0); g.lineTo(0, 11); g.closePath(); g.fill();
    g.shadowBlur = 0; g.strokeStyle = col(p.hero, 1, -0.85); g.lineWidth = 7; g.stroke();
    g.fillStyle = '#1a0500'; g.beginPath(); g.ellipse(6, -1, 7, 11, 0, 0, TAU); g.fill();
    g.restore();
  }
  return c;
}

function sphereBase(g, x, y, R, hex) {
  const gr = g.createRadialGradient(x - R * 0.35, y - R * 0.35, R * 0.05, x, y, R);
  gr.addColorStop(0, col(hex, 1, 0.45)); gr.addColorStop(0.55, col(hex, 1, -0.05)); gr.addColorStop(1, col(hex, 1, -0.7));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fill();
}

function virus(p, r) {
  const c = makeCanvas(HW, HH), g = c.getContext('2d'), x = 512, y = 768, R = 300;
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU + r() * 0.05, len = 90 + r() * 30;
    const sx = x + Math.cos(a) * R * 0.92, sy = y + Math.sin(a) * R * 0.92, ex = x + Math.cos(a) * (R + len), ey = y + Math.sin(a) * (R + len);
    g.strokeStyle = col(p.hero, 1, -0.35); g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
    sphereBase(g, ex, ey, 26, p.accent);
  }
  sphereBase(g, x, y, R, p.hero);
  g.save(); g.beginPath(); g.arc(x, y, R, 0, TAU); g.clip();
  for (let i = 0; i < 160; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * R, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    g.fillStyle = col(p.hero, 0.5, r() > 0.5 ? 0.4 : -0.5); g.beginPath(); g.arc(px, py, 6 + r() * 16, 0, TAU); g.fill();
  }
  g.restore();
  g.strokeStyle = col(p.hero, 1, -0.85); g.lineWidth = 10; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke();
  return c;
}

function planet(p, r) {
  const c = makeCanvas(HW, HH), g = c.getContext('2d'), x = 512, y = 768, R = 330, tilt = -0.35;
  const ring = (front) => {
    g.save(); g.translate(x, y); g.rotate(tilt);
    for (let k = 0; k < 5; k++) {
      g.strokeStyle = col(p.accent, 0.55 - k * 0.07, 0.3 - k * 0.1); g.lineWidth = 16 - k * 2;
      g.beginPath(); g.ellipse(0, 0, R * (1.45 + k * 0.08), R * (0.32 + k * 0.02), 0, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
    }
    g.restore();
  };
  ring(false);
  sphereBase(g, x, y, R, p.hero);
  g.save(); g.beginPath(); g.arc(x, y, R, 0, TAU); g.clip();
  for (let k = 0; k < 14; k++) {
    const yy = y - R + (k / 14) * 2 * R;
    g.fillStyle = col(p.hero, 0.35, k % 2 ? 0.35 : -0.4); g.beginPath(); g.moveTo(x - R, yy);
    for (let xx = -R; xx <= R; xx += 10) g.lineTo(x + xx, yy + Math.sin(xx * 0.02 + k) * 10);
    g.lineTo(x + R, yy + 2 * R / 14 + 4); g.lineTo(x - R, yy + 2 * R / 14 + 4); g.closePath(); g.fill();
  }
  const sh = g.createLinearGradient(x - R, y - R, x + R, y + R);
  sh.addColorStop(0.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.75)');
  g.fillStyle = sh; g.fillRect(x - R, y - R, 2 * R, 2 * R);
  g.restore();
  ring(true);
  return c;
}

function atom(p, r) {
  const c = makeCanvas(HW, HH), g = c.getContext('2d'), x = 512, y = 768;
  for (let k = 0; k < 3; k++) {
    g.save(); g.translate(x, y); g.rotate((k / 3) * Math.PI);
    g.strokeStyle = col(p.accent, 0.85, 0.3); g.lineWidth = 7; g.shadowColor = col(p.accent, 1); g.shadowBlur = 24;
    g.beginPath(); g.ellipse(0, 0, 440, 150, 0, 0, TAU); g.stroke(); g.shadowBlur = 0;
    const a = r() * TAU; glowDot(g, Math.cos(a) * 440, Math.sin(a) * 150, 60, p.accent, 1);
    g.fillStyle = col(p.accent, 1, 0.7); g.beginPath(); g.arc(Math.cos(a) * 440, Math.sin(a) * 150, 18, 0, TAU); g.fill();
    g.restore();
  }
  glowDot(g, x, y, 260, p.hero, 0.6);
  for (let i = 0; i < 22; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 95;
    sphereBase(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 42, i % 2 ? p.hero : p.mid);
  }
  return c;
}

function crystal(p, r) {
  const c = makeCanvas(HW, HH), g = c.getContext('2d'), x = 512;
  const top = [x, 260], bottom = [x, 1290], ring = [];
  for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; ring.push([x + Math.cos(a) * 330, 640 + Math.sin(a) * 90]); }
  const faces = [];
  for (let k = 0; k < 7; k++) { const a = ring[k], b = ring[(k + 1) % 7]; faces.push([top, a, b]); faces.push([bottom, b, a]); }
  faces.sort((f1, f2) => (f1[1][1] + f1[2][1]) - (f2[1][1] + f2[2][1]));
  faces.forEach((f, i) => {
    g.fillStyle = col(p.hero, 0.92, -0.55 + ((i * 7) % 10) / 10); g.beginPath(); g.moveTo(...f[0]); g.lineTo(...f[1]); g.lineTo(...f[2]); g.closePath(); g.fill();
    g.strokeStyle = col(p.hero, 0.9, 0.7); g.lineWidth = 3; g.stroke();
  });
  glowDot(g, x - 90, 560, 140, '#ffffff', 0.55);
  for (let i = 0; i < 6; i++) { const sx = x + (r() - 0.5) * 500, sy = 300 + r() * 900; g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(sx - 26, sy - 1.5, 52, 3); g.fillRect(sx - 1.5, sy - 26, 3, 52); }
  return c;
}

function dna(p, r) {
  const c = makeCanvas(HW, HH), g = c.getContext('2d'), x = 512;
  const pt = (t, side) => ({ x: x + Math.sin(t * 0.0105 + side * Math.PI) * 260, z: Math.cos(t * 0.0105 + side * Math.PI) });
  for (let yy = 140; yy < 1400; yy += 46) {
    const a = pt(yy, 0), b = pt(yy, 1);
    g.strokeStyle = col(yy % 92 ? p.accent : p.mid, 0.85, 0.2); g.lineWidth = 12; g.lineCap = 'round';
    g.beginPath(); g.moveTo(a.x, yy); g.lineTo(b.x, yy); g.stroke();
  }
  for (const side of [0, 1]) {
    for (let yy = 120; yy < 1420; yy += 6) {
      const q = pt(yy, side);
      g.fillStyle = col(p.hero, 1, q.z * 0.35); g.beginPath(); g.arc(q.x, yy, 22 + q.z * 6, 0, TAU); g.fill();
    }
  }
  return c;
}

// ================================================================ catalogue
export const BACKGROUNDS = { tunnel, nebula, deep_ocean: deepOcean, circuit, horizon };
export const MIDGROUNDS = { cells, bubbles, shards, rocks, hexgrid, particles };
export const HEROES = { bacterium, virus, planet, atom, crystal, dna };

const DEFAULT_VISUAL = {
  background: 'tunnel', midground: 'cells', hero: 'bacterium', count: 26,
  palette: { bgDark: '#150a2e', bgGlow: '#2a0c3a', mid: '#3ec8ff', hero: '#ff8a1e', accent: '#ff3c78' },
};
const HEX = /^#[0-9a-fA-F]{6}$/;

/** Validate a (possibly AI-written) visual spec; unknown values fall back to defaults. */
export function resolveVisual(v = {}) {
  const pick = (val, table, def) => (Object.prototype.hasOwnProperty.call(table, val) ? val : def);
  const pal = { ...DEFAULT_VISUAL.palette };
  for (const k of Object.keys(pal)) if (v.palette && HEX.test(v.palette[k] || '')) pal[k] = v.palette[k];
  const count = Math.min(40, Math.max(8, Number(v.count) || DEFAULT_VISUAL.count));
  return {
    background: pick(v.background, BACKGROUNDS, DEFAULT_VISUAL.background),
    midground: pick(v.midground, MIDGROUNDS, DEFAULT_VISUAL.midground),
    hero: pick(v.hero, HEROES, DEFAULT_VISUAL.hero),
    count, palette: pal,
  };
}

export function paintAll(visual, seed = 1) {
  const v = resolveVisual(visual);
  return {
    visual: v,
    background: BACKGROUNDS[v.background](v.palette, rng(seed * 11 + 1)),
    midground: MIDGROUNDS[v.midground](v.palette, rng(seed * 11 + 2), v.count),
    hero: HEROES[v.hero](v.palette, rng(seed * 11 + 3)),
  };
}
