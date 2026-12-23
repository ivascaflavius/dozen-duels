// ships.js
// The carved wooden boats, seen from above. Each square of a boat is 40 wide
// and has a peg hole in the middle, so everything else sits between them.

import { drawing } from '../../shell/dom.js';

const UNIT = 40;

// The outline, `m` in from the edge: a flat stern on the left, the bow right.
function hull(width, m) {
  const [l, t, b, r] = [4 + m, 6 + m, 34 - m, width - 3 - m * 1.7];
  return `M${l + 6} ${t}H${r - 24}Q${r - 7} ${t} ${r} 20Q${r - 7} ${b} ${r - 24} ${b}H${l + 6}Q${l} ${b} ${l} ${b - 7}V${t + 7}Q${l} ${t} ${l + 6} ${t}Z`;
}

const cabin = (x) => `<rect x="${x - 7}" y="12.500" width="14" height="17" rx="2.500" fill="#3f2614" opacity=".35"/><rect x="${x - 7}" y="11" width="14" height="17" rx="2.500" fill="#fff2d8" stroke="#7a4723"/><path d="M${x} 11.500v16" stroke="#cda573"/>`;
const hatch = (x) => `<rect x="${x - 5}" y="14" width="10" height="12" rx="1.500" fill="#7a4723"/><path d="M${x - 5} 18h10M${x - 5} 22h10M${x} 14v12" stroke="#c98d52"/>`;
const bench = (x) => `<rect x="${x - 3.5}" y="9" width="7" height="22" rx="1.500" fill="#a5673a" stroke="#6b3c1c" stroke-width=".8"/>`;
const guns = (x) => `<path d="M${x} 5v5M${x} 30v5" stroke="#2f2018" stroke-width="4" stroke-linecap="round"/>`;
const EXTRAS = {
  2: () => bench(40),
  3: () => guns(60) + cabin(40) + hatch(80),
  4: () => guns(60) + guns(100) + cabin(40) + hatch(80) + bench(120),
};

export function boat(length, across = true) {
  const width = length * UNIT;
  const holes = Array.from({ length }, (_, i) => `<circle cx="${i * UNIT + 20}" cy="20.600" r="4.200" fill="#fff2d8" opacity=".6"/><circle cx="${i * UNIT + 20}" cy="20" r="3.900" fill="#3f2614"/>`).join('');
  const planks = [13.5, 20, 26.5].map((y) => `M9 ${y}H${width - 13 - Math.abs(20 - y) * 0.9}`).join('');
  const body = `<path d="${hull(width, 0)}" fill="#6b3c1c"/><path d="${hull(width, 1.4)}" fill="#bd7d45"/><path d="${hull(width, 4.4)}" fill="#e8c18b"/>
    <path d="${planks}" stroke="#a9713f" stroke-width=".9" opacity=".75"/><path d="M12 8.300H${width - 29}" stroke="#ffe6bd" stroke-width="1.300" stroke-linecap="round" opacity=".8"/>${EXTRAS[length]()}${holes}`;
  return drawing(across
    ? `<svg viewBox="0 0 ${width} 40" fill="none">${body}</svg>`
    : `<svg viewBox="0 0 40 ${width}" fill="none"><g transform="translate(40 0) rotate(90)">${body}</g></svg>`, 'boat');
}
