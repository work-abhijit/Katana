// Kit: Katana's own mascot, a curious fox with a teal scarf. Drawn procedurally on canvas
// (thick cartoon outlines, flat fills), so every expression is consistent and needs no assets.
//
//   paintKit('surprised')            -> 640x960 transparent canvas, feet at the bottom edge
//   paintKit('happy', { blink: true })
// Expressions: neutral, happy, surprised, worried, angry, thinking, smug.
import { makeCanvas } from './painters.js';

export const EXPRESSIONS = ['neutral', 'happy', 'surprised', 'worried', 'angry', 'thinking', 'smug'];
export const KIT_W = 640, KIT_H = 960;

const C = {
  line: '#2a1812', fur: '#f08a3c', furDark: '#c9662a', cream: '#fff1dc', inner: '#5a2e22',
  leg: '#3a2620', scarf: '#1fb5a8', scarfLight: '#7fe3d8', eye: '#ffffff', pupil: '#1c1210',
  blush: 'rgba(255,110,110,0.45)', angryBlush: 'rgba(230,40,40,0.35)', sweat: '#8fd6ff',
};
const LW = 9;

function shape(g, fill, draw, lw = LW) {
  g.beginPath(); draw(); g.fillStyle = fill; g.fill();
  if (lw) { g.lineWidth = lw; g.strokeStyle = C.line; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
}
function line(g, draw, lw = LW, color = C.line) {
  g.beginPath(); draw(); g.lineWidth = lw; g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
const ell = (g, x, y, rx, ry, rot = 0) => g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);

// Arm poses: shoulder -> elbow -> hand, per side (L = viewer's left).
const ARMS = {
  down:  { L: [[222, 640], [196, 715], [204, 790]], R: [[418, 640], [444, 715], [436, 790]] },
  up:    { L: [[222, 640], [160, 590], [128, 500]], R: [[418, 640], [480, 590], [512, 500]] },
  chin:  { L: [[222, 640], [196, 715], [204, 790]], R: [[418, 640], [420, 590], [356, 540]] },
  hips:  { L: [[222, 640], [158, 700], [222, 742]], R: [[418, 640], [482, 700], [418, 742]] },
  wave:  { L: [[222, 640], [196, 715], [204, 790]], R: [[418, 640], [490, 600], [520, 500]] },
  shrug: { L: [[222, 640], [150, 650], [118, 590]], R: [[418, 640], [490, 650], [522, 590]] },
};
const POSE = { neutral: 'wave', happy: 'up', surprised: 'up', worried: 'shrug', angry: 'hips', thinking: 'chin', smug: 'hips' };

function arm(g, pts) {
  const [[sx, sy], [ex, ey], [hx, hy]] = pts;
  line(g, () => { g.moveTo(sx, sy); g.quadraticCurveTo(ex, ey, hx, hy); }, 46);          // outline
  line(g, () => { g.moveTo(sx, sy); g.quadraticCurveTo(ex, ey, hx, hy); }, 30, C.fur);    // fill
  shape(g, C.cream, () => ell(g, hx, hy, 24, 24));                                        // paw
}

function body(g, expr) {
  // tail (behind everything), bushy with a cream tip
  shape(g, C.fur, () => {
    g.moveTo(400, 800); g.bezierCurveTo(520, 820, 600, 700, 560, 560);
    g.bezierCurveTo(540, 500, 480, 520, 500, 580); g.bezierCurveTo(520, 660, 470, 740, 390, 740); g.closePath();
  });
  shape(g, C.cream, () => {
    g.moveTo(560, 560); g.bezierCurveTo(540, 500, 480, 520, 500, 580); g.bezierCurveTo(515, 600, 545, 600, 560, 560); g.closePath();
  });
  // legs + feet
  for (const x of [278, 362]) {
    shape(g, C.leg, () => g.roundRect(x - 26, 800, 52, 120, 22));
    shape(g, C.leg, () => ell(g, x + (x < 320 ? -8 : 8), 922, 44, 22));
  }
  // torso + belly
  shape(g, C.fur, () => ell(g, 320, 715, 118, 140));
  shape(g, C.cream, () => ell(g, 320, 748, 72, 98), 0);
  const pose = ARMS[POSE[expr] || 'down'];
  arm(g, pose.L);
  if (POSE[expr] !== 'chin') arm(g, pose.R); // the chin paw goes in front of the head (drawn in paintKit)
  // scarf: a soft curved band wrapped round the neck + a hanging tail with a fringe
  shape(g, C.scarf, () => { g.moveTo(360, 600); g.quadraticCurveTo(404, 640, 412, 706); g.lineTo(374, 712); g.quadraticCurveTo(366, 650, 334, 612); g.closePath(); });
  line(g, () => { for (const x of [380, 393, 406]) { g.moveTo(x, 712); g.lineTo(x - 2, 730); } }, 6);
  shape(g, C.scarf, () => { g.moveTo(200, 566); g.quadraticCurveTo(320, 600, 440, 566); g.quadraticCurveTo(452, 590, 440, 612);
    g.quadraticCurveTo(320, 650, 200, 612); g.quadraticCurveTo(188, 590, 200, 566); g.closePath(); });
  line(g, () => { g.moveTo(222, 580); g.quadraticCurveTo(320, 610, 418, 580); }, 7, C.scarfLight);
}

function head(g, expr, blink) {
  const hx = 320, hy = 410;
  // ears
  for (const s of [-1, 1]) {
    shape(g, C.fur, () => { g.moveTo(hx + s * 70, hy - 110); g.lineTo(hx + s * 140, hy - 250); g.lineTo(hx + s * 165, hy - 60); g.closePath(); });
    shape(g, C.inner, () => { g.moveTo(hx + s * 92, hy - 110); g.lineTo(hx + s * 136, hy - 205); g.lineTo(hx + s * 148, hy - 92); g.closePath(); }, 0);
  }
  // head: wide with cheek tufts
  shape(g, C.fur, () => {
    g.moveTo(hx - 150, hy - 40);
    g.bezierCurveTo(hx - 150, hy - 150, hx + 150, hy - 150, hx + 150, hy - 40);
    g.bezierCurveTo(hx + 170, hy + 20, hx + 190, hy + 60, hx + 150, hy + 80);
    g.bezierCurveTo(hx + 100, hy + 140, hx - 100, hy + 140, hx - 150, hy + 80);
    g.bezierCurveTo(hx - 190, hy + 60, hx - 170, hy + 20, hx - 150, hy - 40); g.closePath();
  });
  // cream muzzle mask
  shape(g, C.cream, () => {
    g.moveTo(hx - 140, hy + 40); g.bezierCurveTo(hx - 90, hy - 10, hx - 40, hy + 10, hx, hy + 20);
    g.bezierCurveTo(hx + 40, hy + 10, hx + 90, hy - 10, hx + 140, hy + 40);
    g.bezierCurveTo(hx + 100, hy + 125, hx - 100, hy + 125, hx - 140, hy + 40); g.closePath();
  }, 0);
  // forehead stripe
  shape(g, C.furDark, () => { g.moveTo(hx - 18, hy - 128); g.lineTo(hx + 18, hy - 128); g.lineTo(hx, hy - 80); g.closePath(); }, 0);

  // blush
  const blush = expr === 'angry' ? C.angryBlush : C.blush;
  if (expr !== 'worried') for (const s of [-1, 1]) { g.fillStyle = blush; g.beginPath(); ell(g, hx + s * 108, hy + 52, 26, 14); g.fill(); }

  eyes(g, hx, hy, expr, blink);
  brows(g, hx, hy, expr);

  // nose
  shape(g, C.pupil, () => { g.moveTo(hx - 17, hy + 32); g.quadraticCurveTo(hx, hy + 24, hx + 17, hy + 32); g.quadraticCurveTo(hx, hy + 56, hx - 17, hy + 32); g.closePath(); }, 4);
  mouth(g, hx, hy + 70, expr);

  if (expr === 'worried') shape(g, C.sweat, () => { const x = hx + 150, y = hy - 70; g.moveTo(x, y - 34); g.quadraticCurveTo(x + 24, y, x, y + 14); g.quadraticCurveTo(x - 24, y, x, y - 34); }, 5);
  if (expr === 'thinking') {
    for (const [x, y, r] of [[470, 250, 10], [500, 210, 15]]) shape(g, '#ffffff', () => ell(g, x, y, r, r), 5);
  }
}

function eyes(g, hx, hy, expr, blink) {
  const ex = [hx - 64, hx + 64], ey = hy - 20;
  for (const [i, x] of ex.entries()) {
    if (blink || expr === 'happy') {
      // closed: arcs (happy curves up, blink is a flat lid)
      line(g, () => { if (expr === 'happy' && !blink) { g.moveTo(x - 30, ey + 8); g.quadraticCurveTo(x, ey - 30, x + 30, ey + 8); } else { g.moveTo(x - 30, ey + 4); g.quadraticCurveTo(x, ey + 16, x + 30, ey + 4); } }, 10);
      continue;
    }
    const big = expr === 'surprised';
    const rx = big ? 36 : 30, ry = big ? 46 : 38;
    shape(g, C.eye, () => ell(g, x, ey, rx, ry), 7);
    let px = 0, py = 4, pr = big ? 13 : 17;
    if (expr === 'thinking') { px = 10; py = -14; }
    if (expr === 'worried') { py = 8; }
    if (expr === 'smug') px = -6;
    if (expr === 'angry') { py = 10; pr = 15; }
    g.fillStyle = C.pupil; g.beginPath(); ell(g, x + px, ey + py, pr, pr * 1.1); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); ell(g, x + px - 6, ey + py - 7, 5.5, 5.5); g.fill();
    if (expr === 'smug') {
      // heavy upper lid
      shape(g, C.fur, () => { g.moveTo(x - rx - 4, ey - 2); g.lineTo(x + rx + 4, ey - 2); g.lineTo(x + rx + 4, ey - ry - 6); g.lineTo(x - rx - 4, ey - ry - 6); g.closePath(); }, 0);
      line(g, () => { g.moveTo(x - rx, ey - 2); g.lineTo(x + rx, ey - 2); }, 7);
    }
  }
}

function brows(g, hx, hy, expr) {
  const y = hy - 78;
  // [inner dy, outer dy] per expression; negative = up
  const tilt = { neutral: [0, 0], happy: [-8, -8], surprised: [-26, -22], worried: [-18, 8], angry: [16, -10], thinking: [0, 0], smug: [4, -6] }[expr];
  for (const s of [-1, 1]) {
    let [inner, outer] = tilt;
    if (expr === 'thinking' && s === 1) { inner = -22; outer = -16; }
    line(g, () => { g.moveTo(hx + s * 30, y + inner); g.quadraticCurveTo(hx + s * 64, y + Math.min(inner, outer) - 8, hx + s * 96, y + outer); }, 13);
  }
}

function mouth(g, x, y, expr) {
  switch (expr) {
    case 'happy':
      shape(g, '#7a1f1f', () => { g.moveTo(x - 46, y - 8); g.quadraticCurveTo(x, y + 60, x + 46, y - 8); g.closePath(); }, 7);
      shape(g, '#ff7a8a', () => ell(g, x, y + 22, 18, 9), 0); break;
    case 'surprised':
      shape(g, '#7a1f1f', () => ell(g, x, y + 10, 20, 26), 7); break;
    case 'worried':
      line(g, () => { g.moveTo(x - 34, y + 10); g.bezierCurveTo(x - 14, y - 6, x + 12, y + 22, x + 34, y + 4); }, 8); break;
    case 'angry':
      shape(g, '#ffffff', () => { g.moveTo(x - 36, y + 16); g.quadraticCurveTo(x, y - 8, x + 36, y + 16); g.closePath(); }, 7); break;
    case 'thinking':
      line(g, () => { g.moveTo(x - 10, y + 8); g.quadraticCurveTo(x + 14, y + 2, x + 32, y - 6); }, 8); break;
    case 'smug':
      line(g, () => { g.moveTo(x - 34, y + 2); g.quadraticCurveTo(x, y + 16, x + 36, y - 12); }, 8); break;
    default:
      line(g, () => { g.moveTo(x - 30, y); g.quadraticCurveTo(x, y + 22, x + 30, y); }, 8);
  }
}

export function paintKit(expr = 'neutral', { blink = false } = {}) {
  if (!EXPRESSIONS.includes(expr)) expr = 'neutral';
  const c = makeCanvas(KIT_W, KIT_H), g = c.getContext('2d');
  body(g, expr);
  head(g, expr, blink);
  if (POSE[expr] === 'chin') arm(g, ARMS.chin.R);
  return c;
}
