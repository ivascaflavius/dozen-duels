// The board, the darts and the aiming marks, drawn on a canvas.

import { ORDER, RINGS } from './rules.js';
import { clamp, FONT } from '../../shell/canvas.js';

export const DART = 74; // a dart's length at size 1
const r = Object.fromEntries(Object.entries(RINGS).map(([name, size]) => [name, size / 1000]));

export function drawBoard(g, cx, cy, R) {
  const ring = (size, color) => { g.beginPath(); g.arc(cx, cy, size * R, 0, 7); g.fillStyle = color; g.fill(); };
  ring(1.2, '#51311a'); ring(1.14, '#1f1510');
  ORDER.forEach((n, i) => {
    const from = ((i - 0.5) * Math.PI) / 10 - Math.PI / 2;
    const wedge = (size, color) => { g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, size * R, from, from + Math.PI / 10); g.fillStyle = color; g.fill(); };
    const [plain, bright] = i % 2 ? ['#f3e2c4', '#3f7d3a'] : ['#3a2718', '#d0432f'];
    wedge(r.double, bright); wedge(r.doubleIn, plain); wedge(r.trebleOut, bright); wedge(r.trebleIn, plain);
    g.fillStyle = '#fbe9cd'; g.font = `800 ${R * 0.1}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(n, cx + Math.sin((i * Math.PI) / 10) * R * 1.07, cy - Math.cos((i * Math.PI) / 10) * R * 1.07);
  });
  ring(r.outer, '#3f7d3a'); ring(r.bull, '#d0432f');
}

// Nearly over: a warm light around the board.
export function drawGlow(g, cx, cy, R) {
  const light = g.createRadialGradient(cx, cy, R * 1.15, cx, cy, R * 1.36);
  light.addColorStop(0, 'rgba(255, 176, 46, .85)');
  light.addColorStop(1, 'rgba(255, 176, 46, 0)');
  g.fillStyle = light;
  g.beginPath(); g.arc(cx, cy, R * 1.36, 0, 7); g.fill();
}

// Won: rings of light run out from the middle.
export function drawCheer(g, cx, cy, R, p) {
  for (let i = 0; i < 3; i++) {
    const q = p * 1.5 - i * 0.25;
    if (q <= 0 || q >= 1) continue;
    g.strokeStyle = `rgba(255, 224, 138, ${1 - q})`; g.lineWidth = 7 * (1 - q) + 2;
    g.beginPath(); g.arc(cx, cy, q * R * 1.15, 0, 7); g.stroke();
  }
}

const FLIGHTS = { host: ['#d0432f', '#8f2617', '#ee6a53', '#a8341f'], guest: ['#2478a8', '#124a6d', '#54abdc', '#1d5a80'] };

// The tip is at x, y. `squash` shortens it, as seen from behind in flight, and
// `spin` turns the flights.
export function drawDart(g, seat, x, y, size, { tilt = 0, squash = 1, spin = 0, shadow = 0 } = {}) {
  const shape = (paint) => { g.save(); g.rotate(tilt); g.scale(size, size * squash); paint(); g.restore(); };
  g.save(); g.translate(x, y);
  if (shadow) {
    g.save(); g.translate(shadow, shadow * 1.3); g.globalAlpha = 0.3;
    shape(() => {
      g.fillStyle = '#000'; g.fillRect(-1, 0, 2, 20); g.beginPath(); g.roundRect(-4, 18, 8, 28, 3); g.fill();
      g.beginPath(); g.moveTo(0, 48); g.lineTo(-12, 60); g.lineTo(-12, DART); g.lineTo(12, DART); g.lineTo(12, 60); g.fill();
    });
    g.restore();
  }
  shape(() => {
    const steel = g.createLinearGradient(-2, 0, 2, 0);
    steel.addColorStop(0, '#fff'); steel.addColorStop(1, '#8d8d92');
    g.fillStyle = steel; g.beginPath(); g.moveTo(0, 0); g.lineTo(1.6, 20); g.lineTo(-1.6, 20); g.fill();
    const brass = g.createLinearGradient(-4, 0, 4, 0);
    brass.addColorStop(0, '#f0c67c'); brass.addColorStop(0.45, '#b9783f'); brass.addColorStop(1, '#6d421d');
    g.fillStyle = brass; g.beginPath(); g.roundRect(-4, 18, 8, 28, 3); g.fill();
    g.fillStyle = '#0004'; for (let i = 0; i < 5; i++) g.fillRect(-4, 23 + i * 4, 8, 1.3);
    g.fillStyle = '#2b1e17'; g.fillRect(-1.5, 46, 3, 14);
    const wing = (width, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(0, 48); g.lineTo(width, 58); g.lineTo(width, DART - 3); g.lineTo(0, DART); g.fill(); };
    const [a, b, c, d] = FLIGHTS[seat];
    wing(13 * Math.cos(spin), a); wing(-13 * Math.cos(spin), b); wing(13 * Math.sin(spin), c); wing(-13 * Math.sin(spin), d);
  });
  g.restore();
}

export const COLORS = { good: '#8fcf88', soft: '#ffe08a', hard: '#ff8a70' };

// The green band is the power that lands on the aim.
export function drawGauge(g, { x, top, height }, { ideal, max, good }, power, quality, label, style) {
  const ink = style.color;
  const width = 16;
  const at = (p) => top + height * (1 - clamp(p / max, 0, 1));
  const band = at(ideal - good) - at(ideal + good);
  g.save();
  // A wooden frame, like the trays of the other games.
  for (const [colour, down] of [['--wood-dark', 4], ['--wood', 0]]) { g.fillStyle = style.getPropertyValue(colour); g.beginPath(); g.roundRect(x - 8, top - 8 + down, width + 16, height + 16, 14); g.fill(); }
  g.fillStyle = '#0006'; g.beginPath(); g.roundRect(x - 2, top - 2, width + 4, height + 4, 10); g.fill();
  g.save();
  g.beginPath(); g.roundRect(x, top, width, height, 8); g.clip();
  g.fillStyle = '#51311a'; g.fillRect(x, top, width, height);
  g.fillStyle = '#8fcf8866'; g.fillRect(x, at(ideal + good), width, band);
  if (power) { g.fillStyle = COLORS[quality]; g.fillRect(x, at(power), width, top + height - at(power)); }
  g.restore();
  g.strokeStyle = '#8fcf88'; g.lineWidth = 2; g.strokeRect(x - 2, at(ideal + good), width + 4, band);
  if (power) { g.fillStyle = ink; g.beginPath(); g.moveTo(x - 6, at(power)); g.lineTo(x - 18, at(power) - 7); g.lineTo(x - 18, at(power) + 7); g.fill(); }
  g.fillStyle = ink; g.font = `700 12px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillText(label, x + width / 2 - 4, top - 15);
  g.restore();
}

// From the tip: it points where the dart would go and grows with power.
export function drawArrow(g, tip, angle, length, color, frozen) {
  g.save();
  g.translate(tip.x, tip.y - 8);
  g.globalAlpha = frozen ? 0.45 : 1;
  g.setLineDash([3, 6]); g.strokeStyle = '#fff8'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -length); g.stroke(); // straight up, to compare
  g.setLineDash([]);
  g.rotate(Math.atan(angle));
  const fade = g.createLinearGradient(0, 0, 0, -length);
  fade.addColorStop(0, `${color}22`); fade.addColorStop(1, color);
  g.fillStyle = fade; g.beginPath(); g.moveTo(-5, 0); g.lineTo(-7, -length + 14); g.lineTo(7, -length + 14); g.lineTo(5, 0); g.fill();
  g.fillStyle = color; g.beginPath(); g.moveTo(0, -length - 6); g.lineTo(-15, -length + 16); g.lineTo(15, -length + 16); g.fill();
  g.restore();
}

export function drawSight(g, { x, y }) {
  const cross = () => {
    g.beginPath(); g.arc(x, y, 14, 0, 7);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + dx * 20, y + dy * 20); g.lineTo(x + dx * 7, y + dy * 7); }
    g.stroke();
  };
  g.strokeStyle = '#000a'; g.lineWidth = 6; cross();
  g.strokeStyle = '#ffe08a'; g.lineWidth = 3; cross();
}

export function drawPopup(g, text, x, y, size, alpha) {
  g.globalAlpha = alpha;
  g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = '#2b1e17'; g.strokeText(text, x, y);
  g.fillStyle = '#ffe08a'; g.fillText(text, x, y);
  g.globalAlpha = 1;
}
