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
  'sea-battle': '<path d="M5 34q4.750-4 9.500 0t9.500 0 9.500 0 9.500 0v8H5z" fill="var(--water)"/><path d="M8 26h32l-5 9H13z" fill="#fff6e4"/><rect x="17" y="18" width="13" height="8" rx="2" fill="#fff6e4"/><path d="M24 18V8l8 4-8 3" fill="var(--host)" stroke="#3f2614" stroke-width="1.500"/>',
};

export const gameIcon = (id) => drawing(`<svg viewBox="0 0 48 48" fill="none">${ICONS[id] || ''}</svg>`, 'game-icon');

const PIPS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };

export const dieFace = (n) => drawing(`<svg viewBox="0 0 60 64"><rect x="2" y="6" width="56" height="56" rx="13" fill="#b98a57"/><rect x="2" y="2" width="56" height="56" rx="13" fill="#fff6e4"/>${PIPS[n].map(([x, y]) => `<circle cx="${15 + x * 15}" cy="${15 + y * 15}" r="5.500" fill="${n === 1 ? '#d0432f' : '#3f2614'}"/>`).join('')}</svg>`, 'die');

// A painted disc carrying its owner's shape, so color is never the only clue.
export const disc3d = (seat) => drawing(`<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="19" fill="var(--${seat}-dark)"/><circle cx="20" cy="19" r="17.500" fill="var(--${seat})"/>${seat === 'host'
  ? '<path d="M14 13l12 12M26 13l-12 12" stroke="var(--host-dark)" stroke-width="4" stroke-linecap="round"/>'
  : '<circle cx="20" cy="19" r="7" fill="none" stroke="var(--guest-dark)" stroke-width="4"/>'}<path d="M7.500 14a14 14 0 0 1 9-8.500" stroke="#fff" stroke-opacity=".4" stroke-width="2.500" fill="none" stroke-linecap="round"/></svg>`, `disc ${seat}`);
