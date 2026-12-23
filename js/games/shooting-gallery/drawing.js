// The fairground stall and its targets. Each target is drawn once at the size
// needed, then stamped, which keeps every frame cheap.

import { FONT } from '../../shell/canvas.js';

// All shapes sit in a box from -1 to 1, standing on y = 1.
const SHAPES = {
  can(g) {
    const tin = g.createLinearGradient(-0.6, 0, 0.6, 0);
    tin.addColorStop(0, '#8f2617'); tin.addColorStop(0.35, '#ee6a53'); tin.addColorStop(1, '#a8341f');
    g.fillStyle = tin; g.fillRect(-0.6, -0.65, 1.2, 1.5);
    g.beginPath(); g.ellipse(0, 0.85, 0.6, 0.15, 0, 0, 7); g.fill();
    g.fillStyle = '#fff6e4'; g.fillRect(-0.6, -0.2, 1.2, 0.6);
    g.fillStyle = '#e6e2da'; g.beginPath(); g.ellipse(0, -0.65, 0.6, 0.17, 0, 0, 7); g.fill();
    g.strokeStyle = '#8d8d92'; g.lineWidth = 0.06; g.stroke();
  },
  bottle(g) {
    const glass = g.createLinearGradient(-0.45, 0, 0.45, 0);
    glass.addColorStop(0, '#1f5a33'); glass.addColorStop(0.35, '#6fc07a'); glass.addColorStop(1, '#2d7443');
    g.fillStyle = glass; g.beginPath(); g.roundRect(-0.42, -0.1, 0.84, 1.1, 0.14); g.fill();
    g.beginPath(); g.moveTo(-0.42, 0.05); g.quadraticCurveTo(-0.4, -0.3, -0.16, -0.45); g.lineTo(-0.16, -0.9); g.lineTo(0.16, -0.9); g.lineTo(0.16, -0.45); g.quadraticCurveTo(0.4, -0.3, 0.42, 0.05); g.fill();
    g.fillStyle = '#ffe08a'; g.fillRect(-0.19, -1, 0.38, 0.16); g.fillRect(-0.42, 0.2, 0.84, 0.42);
  },
  star(g) {
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; const r = i % 2 ? 0.46 : 1; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); }
    g.closePath();
    g.fillStyle = '#ffd34d'; g.fill(); g.lineWidth = 0.12; g.lineJoin = 'round'; g.strokeStyle = '#a86f12'; g.stroke();
    g.fillStyle = '#fff6'; g.beginPath(); g.arc(-0.2, -0.25, 0.2, 0, 7); g.fill();
  },
  // Faces right, with a heart to say it's a friend.
  duck(g) {
    g.fillStyle = '#ffdf6b'; g.beginPath(); g.ellipse(-0.12, 0.45, 0.72, 0.5, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(-0.7, 0.4); g.lineTo(-1, -0.02); g.lineTo(-0.4, 0.1); g.fill();
    g.beginPath(); g.arc(0.38, -0.3, 0.44, 0, 7); g.fill();
    g.fillStyle = '#e98a2b'; g.beginPath(); g.moveTo(0.76, -0.42); g.lineTo(1.1, -0.22); g.lineTo(0.76, -0.08); g.fill();
    g.fillStyle = '#2b1e17'; g.beginPath(); g.arc(0.5, -0.4, 0.075, 0, 7); g.fill();
    g.fillStyle = '#d0432f'; g.beginPath(); g.moveTo(-0.2, 0.72); g.bezierCurveTo(-0.62, 0.42, -0.42, 0.14, -0.2, 0.33); g.bezierCurveTo(0.02, 0.14, 0.22, 0.42, -0.2, 0.72); g.fill();
  },
};
export const SCALE = { can: 1, bottle: 0.98, star: 0.8, duck: 1 };
// How much of the box counts as a hit, across and down.
export const REACH = { can: [0.62, 0.92], bottle: [0.45, 1], star: [0.9, 0.9], duck: [0.9, 0.85] };

export function makeStamps(size, ratio = 2) {
  const stamps = {};
  for (const [kind, shape] of Object.entries(SHAPES)) {
    const half = size * SCALE[kind] * 1.2;
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = Math.ceil(half * 2 * ratio);
    const g = stamp.getContext('2d');
    g.scale(ratio, ratio); g.translate(half, half); g.scale(size * SCALE[kind], size * SCALE[kind]);
    shape(g);
    stamps[kind] = { stamp, half };
  }
  return stamps;
}

export function stampAt(g, { stamp, half }, x, y, { way = 1, turn = 0, alpha = 1, scale = 1 } = {}) {
  g.save();
  g.translate(x, y); g.rotate(turn); g.scale(way * scale, scale); g.globalAlpha = alpha;
  g.drawImage(stamp, -half, -half, half * 2, half * 2);
  g.restore();
}

// Everything that never moves: back wall, shelves and awning.
export function drawStall(g, W, H, shelves) {
  g.fillStyle = '#1f3f4c'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ffffff0a'; for (let x = 0; x < W; x += 28) g.fillRect(x, 0, 14, H);
  shelves.forEach((y) => {
    const wood = g.createLinearGradient(0, y, 0, y + H * 0.05);
    wood.addColorStop(0, '#e2b07a'); wood.addColorStop(0.25, '#c98d52'); wood.addColorStop(1, '#7c4d26');
    g.fillStyle = '#0004'; g.fillRect(0, y + H * 0.05, W, H * 0.025);
    g.fillStyle = wood; g.fillRect(0, y, W, H * 0.05);
  });
  const stripes = 9;
  const deep = H * 0.055;
  for (let i = 0; i < stripes; i++) {
    const w = W / stripes;
    g.fillStyle = i % 2 ? '#fff6e4' : '#d0432f';
    g.beginPath(); g.moveTo(i * w, 0); g.lineTo((i + 1) * w, 0); g.lineTo((i + 1) * w, deep); g.arc((i + 0.5) * w, deep, w / 2, 0, Math.PI); g.fill();
  }
}

export function drawLabel(g, text, x, y, size, color, alpha = 1) {
  g.save(); g.globalAlpha = alpha;
  g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = size * 0.25; g.strokeStyle = '#2b1e17'; g.strokeText(text, x, y);
  g.fillStyle = color; g.fillText(text, x, y);
  g.restore();
}
