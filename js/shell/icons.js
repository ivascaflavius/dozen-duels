// icons.js
// A small painted-wood picture for each game, drawn on a 48 by 48 square.

import { drawing } from './dom.js';

const X = (x, y, r, w = 4) => `<path d="M${x - r} ${y - r}l${2 * r} ${2 * r}M${x + r} ${y - r}l${-2 * r} ${2 * r}" stroke="var(--host)" stroke-width="${w}" stroke-linecap="round"/>`;
const O = (x, y, r, w = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="var(--guest)" stroke-width="${w}"/>`;
const disc = (x, y, seat) => `<circle cx="${x}" cy="${y}" r="5" fill="var(--${seat})"/>`;
const hole = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="#0003"/>`;
const pip = (x, y) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#3f2614"/>`;

const ICONS = {
  'tic-tac-toe': `<path d="M18 6v36M30 6v36M6 18h36M6 30h36" stroke="#0004" stroke-width="2.5" stroke-linecap="round"/>${X(12, 12, 3)}${O(24, 24, 3.6)}${X(36, 36, 3)}${O(36, 12, 3.6)}`,
  'four-in-a-row': `${[12, 24, 36].flatMap((y, r) => [12, 24, 36].map((x, c) => [[hole, hole, 'guest'], [hole, 'guest', 'host'], ['guest', 'host', 'host']][r][c]).map((k, c) => (typeof k === 'string' ? disc(12 + c * 12, y, k) : k(12 + c * 12, y)))).join('')}`,
  'dots-and-boxes': `<rect x="11" y="11" width="13" height="13" fill="var(--host)" opacity=".55"/><path d="M11 11h26M11 24h13M11 11v13M24 11v26" stroke="#fff6e4" stroke-width="3" stroke-linecap="round"/>${[11, 24, 37].flatMap((y) => [11, 24, 37].map((x) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#3f2614"/>`)).join('')}`,
  pig: `<g transform="rotate(-10 24 24)"><rect x="9" y="11" width="30" height="30" rx="7" fill="#0003"/><rect x="9" y="8" width="30" height="30" rx="7" fill="#fff6e4"/>${pip(17, 16)}${pip(31, 16)}${pip(24, 23)}${pip(17, 30)}${pip(31, 30)}</g>`,
  'memory-match': `<rect x="6" y="12" width="17" height="24" rx="4" fill="#fff6e4"/><rect x="25" y="12" width="17" height="24" rx="4" fill="#fff6e4"/><path d="M14.500 18l1.900 4 4.300.5-3.200 2.900.9 4.300-3.900-2.100-3.900 2.100.9-4.300-3.200-2.900 4.300-.5z" fill="var(--host)"/><path d="M33.500 18l1.900 4 4.300.5-3.200 2.900.9 4.300-3.900-2.100-3.900 2.100.9-4.300-3.200-2.900 4.300-.5z" fill="var(--host)"/>`,
  'nine-mens-morris': `<g stroke="#0006" stroke-width="2"><rect x="7" y="7" width="34" height="34"/><rect x="16" y="16" width="16" height="16"/><path d="M24 7v9M24 32v9M7 24h9M32 24h9"/></g>${disc(7, 7, 'host')}${disc(24, 7, 'host')}${disc(41, 7, 'host')}${disc(16, 24, 'guest')}${disc(24, 41, 'guest')}`,
  reversi: `<rect x="5" y="5" width="38" height="38" rx="5" fill="var(--felt)"/><path d="M24 5v38M5 24h38" stroke="#0004" stroke-width="1.500"/>${[[14.5, 14.5, 'guest'], [33.5, 14.5, 'host'], [14.5, 33.5, 'host'], [33.5, 33.5, 'guest']].map(([x, y, seat]) => `<circle cx="${x}" cy="${y}" r="7" fill="var(--${seat})"/>`).join('')}`,
  checkers: `<rect x="5" y="5" width="38" height="38" rx="4" fill="#f0d9b0"/><path d="M5 5h12.700v12.700H5zM30.300 5H43v12.700H30.300zM17.700 17.700h12.600v12.600H17.700zM5 30.300h12.700V43H5zM30.300 30.300H43V43H30.300z" fill="#7a4a26"/>${disc(11.3, 36.7, 'host')}${disc(24, 24, 'host')}${disc(36.7, 11.3, 'guest')}`,
  dominoes: '<g transform="rotate(20 24 24)"><rect x="14" y="6" width="20" height="38" rx="4" fill="#0003"/><rect x="14" y="4" width="20" height="38" rx="4" fill="#fff6e4"/><path d="M17 23h14" stroke="#3f2614" stroke-width="1.500"/><g fill="#3f2614"><circle cx="19" cy="9" r="2"/><circle cx="24" cy="13.500" r="2"/><circle cx="29" cy="18" r="2"/><circle cx="19.500" cy="28" r="2"/><circle cx="28.500" cy="28" r="2"/><circle cx="19.500" cy="37" r="2"/><circle cx="28.500" cy="37" r="2"/></g></g>',
  darts: `<circle cx="22" cy="24" r="18" fill="#2b1e17"/><circle cx="22" cy="24" r="15" fill="#f3e2c4"/><circle cx="22" cy="24" r="15" stroke="#3f7d3a" stroke-width="2.500"/><circle cx="22" cy="24" r="8.500" stroke="var(--host)" stroke-width="2.500"/><circle cx="22" cy="24" r="3" fill="var(--host)"/><path d="M23 23l9-7" stroke="#8d8d92" stroke-width="2"/><path d="M31 17l6-5" stroke="#b9783f" stroke-width="5" stroke-linecap="round"/><path d="M37 12l1-7 6 1-1 6z" fill="var(--guest)"/>`,
  'shooting-gallery': '<path d="M4 6h40v6a4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0z" fill="var(--host)"/><path d="M12 6h8v6a4 4 0 0 1-8 0zM28 6h8v6a4 4 0 0 1-8 0z" fill="#fff6e4"/><rect x="4" y="38" width="40" height="5" rx="1.500" fill="#fff6e4"/><rect x="8" y="24" width="11" height="14" rx="1.500" fill="var(--host)"/><path d="M8 28.500h11v5H8z" fill="#fff6e4"/><path d="M29 38v-9q0-3 2-4v-5h4v5q2 1 2 4v9z" fill="#6fc07a"/><circle cx="33" cy="30" r="9" stroke="#3f2614" stroke-width="2"/><path d="M33 18v6M33 36v6M21 30h6M39 30h6" stroke="#3f2614" stroke-width="2"/>',
  'sea-battle': '<path d="M5 34q4.750-4 9.500 0t9.500 0 9.500 0 9.500 0v8H5z" fill="var(--water)"/><path d="M8 26h32l-5 9H13z" fill="#fff6e4"/><rect x="17" y="18" width="13" height="8" rx="2" fill="#fff6e4"/><path d="M24 18V8l8 4-8 3" fill="var(--host)" stroke="#3f2614" stroke-width="1.500"/>',
};

export const gameIcon = (id) => drawing(`<svg viewBox="0 0 48 48" fill="none">${ICONS[id] || ''}</svg>`, 'game-icon');

const PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };

export const dieFace = (n) => drawing(`<svg viewBox="0 0 60 64"><rect x="2" y="6" width="56" height="56" rx="13" fill="#b98a57"/><rect x="2" y="2" width="56" height="56" rx="13" fill="#fff6e4"/>${PIPS[n].map(([x, y]) => `<circle cx="${15 + x * 15}" cy="${15 + y * 15}" r="5.500" fill="${n === 1 ? '#d0432f' : '#3f2614'}"/>`).join('')}</svg>`, 'die');

// A painted disc carrying its owner's shape, so color is never the only clue.
export const disc3d = (seat) => drawing(`<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="var(--${seat}-dark)"/><circle cx="20" cy="19" r="17.500" fill="var(--${seat})"/>${seat === 'host'
  ? '<path d="M14 13l12 12M26 13l-12 12" stroke="var(--host-dark)" stroke-width="4" stroke-linecap="round"/>'
  : '<circle cx="20" cy="19" r="7" fill="none" stroke="var(--guest-dark)" stroke-width="4"/>'}<path d="M7.500 14a14 14 0 0 1 9-8.500" stroke="#fff" stroke-opacity=".4" stroke-width="2.500" fill="none" stroke-linecap="round"/></svg>`, `disc ${seat}`);

// A crowned one is stacked two high.
export const king3d = (seat) => drawing(`<svg viewBox="0 0 40 40"><circle cx="20" cy="22" r="17.500" fill="var(--${seat}-dark)"/><circle cx="20" cy="19.500" r="17" fill="var(--${seat}-dark)" stroke="#ffe08a" stroke-width="1"/><circle cx="20" cy="17" r="16.500" fill="var(--${seat})"/><path d="M10.500 11l4.500 4 5-7.500 5 7.500 4.500-4-1.800 9.500H12.300z" fill="#ffe08a" stroke="#7c5a1e" stroke-width="1" stroke-linejoin="round"/>${seat === 'host'
  ? '<path d="M17 24l6 6M23 24l-6 6" stroke="var(--host-dark)" stroke-width="2.800" stroke-linecap="round"/>'
  : '<circle cx="20" cy="27" r="3.500" fill="none" stroke="var(--guest-dark)" stroke-width="2.600"/>'}</svg>`, `disc king ${seat}`);
