// icons.js
// A small painted-wood picture for each game, drawn on a 48 by 48 square.

import { h, drawing } from './dom.js';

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

// Small signs for buttons and choices, in the color of the words beside them.
// Thick lines, so they read at a glance. `F` marks the filled parts.
const F = 'fill="currentColor" stroke="none"';
const SIGNS = {
  play: `<path ${F} d="M7 4.500v15a1 1 0 0 0 1.500.9l12-7.500a1 1 0 0 0 0-1.800l-12-7.500A1 1 0 0 0 7 4.500z"/>`,
  next: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  back: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M4.500 12.500l5 5 10-11"/>',
  host: `<circle ${F} cx="12" cy="10" r="2.600"/><path d="M12 12v9M7.500 14.500a6.300 6.300 0 0 1 0-9M16.500 14.500a6.300 6.300 0 0 0 0-9M4.300 17.500a10.500 10.500 0 0 1 0-15M19.700 17.500a10.500 10.500 0 0 0 0-15"/>`,
  join: '<path d="M13 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M3 12h11M10 8l4 4-4 4"/>',
  leave: '<path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M10 12h11M17 8l4 4-4 4"/>',
  phone: `<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="M11 18.300h2"/><path ${F} d="M12 6.500l2.500 3.200h-5zM12 14.500l2.500-3.200h-5z"/>`,
  computer: `<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4.500M1.500 13v3M22.500 13v3M9 16.500h6"/><circle ${F} cx="12" cy="3.500" r="1.700"/><circle ${F} cx="9" cy="12.500" r="1.500"/><circle ${F} cx="15" cy="12.500" r="1.500"/>`,
  person: '<circle cx="12" cy="8" r="4.200"/><path d="M4 20.500c.8-4 4-6 8-6s7.200 2 8 6"/>',
  people: '<circle cx="9" cy="8" r="3.700"/><path d="M2 20c.6-3.700 3.300-5.500 7-5.500s6.400 1.800 7 5.500M15.500 4.700a3.700 3.700 0 0 1 0 6.600M18.500 15c2 .8 3.200 2.500 3.500 5"/>',
  help: `<circle cx="12" cy="12" r="9.500"/><path d="M9.300 9.500a2.800 2.800 0 1 1 4.200 2.400c-1 .6-1.500 1-1.500 2"/><circle ${F} cx="12" cy="17" r="1.400"/>`,
  settings: '<path d="M3 7h9M18 7h3M3 17h3M12 17h9"/><circle cx="15" cy="7" r="2.800"/><circle cx="9" cy="17" r="2.800"/>',
  signal: '<path d="M4 20v-4M9.300 20v-8M14.700 20V8M20 20V4"/>',
  sound: `<path ${F} d="M3 9v6h4l5.500 4.500v-15L7 9z"/><path d="M16 9a4.200 4.200 0 0 1 0 6M18.700 6a8.500 8.500 0 0 1 0 12"/>`,
  mute: `<path ${F} d="M3 9v6h4l5.500 4.500v-15L7 9z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>`,
  home: '<path d="M3 11.500L12 4l9 7.500M5.500 10v10h13V10M10 20v-5.500h4V20"/>',
  again: '<path d="M20 12a8 8 0 1 1-2.500-5.800M20.500 3v5h-5"/>',
  games: '<rect x="3.500" y="3.500" width="7" height="7" rx="1.500"/><rect x="13.500" y="3.500" width="7" height="7" rx="1.500"/><rect x="3.500" y="13.500" width="7" height="7" rx="1.500"/><rect x="13.500" y="13.500" width="7" height="7" rx="1.500"/>',
  trash: '<path d="M4 6.500h16M9 6.500V4h6v2.500M6 6.500l1 14h10l1-14M10 10.500v6M14 10.500v6"/>',
  copy: '<rect x="8.500" y="8.500" width="12" height="12" rx="2"/><path d="M5.500 15.500h-2v-12h12v2"/>',
  wait: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
  trophy: '<path d="M7 3.500h10V10a5 5 0 0 1-10 0zM7 5.500H3.500c0 3.500 1.500 5 3.800 5M17 5.500h3.500c0 3.500-1.500 5-3.800 5M12 15v4M7.500 20.500h9"/>',
  dice: `<rect x="3.500" y="3.500" width="17" height="17" rx="4"/><circle ${F} cx="8.500" cy="8.500" r="1.700"/><circle ${F} cx="15.500" cy="8.500" r="1.700"/><circle ${F} cx="12" cy="12" r="1.700"/><circle ${F} cx="8.500" cy="15.500" r="1.700"/><circle ${F} cx="15.500" cy="15.500" r="1.700"/>`,
  bank: '<path d="M12 2.500v8M8.500 7.500l3.500 3.500 3.500-3.500M3.500 12v7.500h17V12"/>',
  shuffle: '<path d="M3 7h3.500l9 10H21M3 17h3.500l2.700-3M13 9.800L15.500 7H21M18 4l3 3-3 3M18 14l3 3-3 3"/>',
  add: '<path d="M12 4.500v15M4.500 12h15"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M5.700 5.700l12.600 12.600"/>',
  skip: `<path ${F} d="M4 5.500v13l9-6.500z"/><path d="M18 5.500v13"/>`,
  one: '<rect x="6" y="6" width="12" height="12" rx="2.500"/>',
  bolt: `<path ${F} d="M13.500 2L5 13.500h5.500L9.500 22 19 10h-6z"/>`,
  star: `<path ${F} d="M12 2.500l2.900 6.200 6.800.8-5 4.700 1.300 6.800-6-3.400L6 21l1.300-6.800-5-4.700 6.800-.8z"/>`,
  list: `<path d="M9.500 6H21M9.500 12H21M9.500 18H21"/><circle ${F} cx="4.500" cy="6" r="1.700"/><circle ${F} cx="4.500" cy="12" r="1.700"/><circle ${F} cx="4.500" cy="18" r="1.700"/>`,
  easy: '<path d="M5 19v-4"/><path d="M12 19V10M19 19V5" opacity=".3"/>',
  normal: '<path d="M5 19v-4M12 19V10"/><path d="M19 19V5" opacity=".3"/>',
  hard: '<path d="M5 19v-4M12 19V10M19 19V5"/>',
  auto: `<circle cx="12" cy="12" r="8.500"/><path ${F} d="M12 3.500a8.500 8.500 0 0 1 0 17z"/>`,
  light: '<circle cx="12" cy="12" r="4.200"/><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19"/>',
  dark: `<path ${F} d="M20.500 14.500A9 9 0 0 1 9.500 3.500a9 9 0 1 0 11 11z"/>`,
  grid: '<path d="M9 3.500v17M15 3.500v17M3.500 9h17M3.500 15h17"/>',
  info: `<circle cx="12" cy="12" r="9.500"/><path d="M12 11v6"/><circle ${F} cx="12" cy="7.300" r="1.500"/>`,
  salvo: `<circle ${F} cx="6.500" cy="7" r="3"/><circle ${F} cx="17.500" cy="7" r="3"/><circle ${F} cx="6.500" cy="17" r="3"/><circle ${F} cx="17.500" cy="17" r="3"/>`,
  five: '<rect x="4" y="4" width="16" height="16"/><rect x="9" y="9" width="6" height="6"/><path d="M12 4v5M12 15v5M4 12h5M15 12h5"/>',
  giveaway: '<rect x="4" y="11" width="16" height="9" rx="1"/><path d="M3 7.500h18V11H3zM12 7.500V20M12 7.500C9 7.500 7 6 8 4.300S12 5 12 7.500zM12 7.500c3 0 5-1.500 4-3.200S12 5 12 7.500z"/>',
  treasure: '<path d="M7 4h10l4 5.500L12 20.500 3 9.500zM3 9.500h18M12 20.500l-4-11L12 4l4 5.500z"/>',
  countdown: '<path d="M12 3v17M5 13l7 7 7-7"/>',
  code: '<path d="M8 6.500L2.500 12 8 17.500M16 6.500l5.500 5.500-5.500 5.500M13.500 4.500l-3 15"/>',
  smile: `<circle cx="12" cy="12" r="9.500"/><circle ${F} cx="8.700" cy="9.800" r="1.500"/><circle ${F} cx="15.300" cy="9.800" r="1.500"/><path d="M7.500 14q4.500 4.500 9 0"/>`,
  undo: '<path d="M4 9h10.500a5.500 5.500 0 0 1 0 11H8M8.500 4L3.500 9l5 5"/>',
  calendar: `<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 2.800V6M16 2.800V6"/><circle ${F} cx="12" cy="15.200" r="2"/>`,
  language: '<circle cx="12" cy="12" r="9.500"/><path d="M2.500 12h19M12 2.500c-6 6-6 13 0 19M12 2.500c6 6 6 13 0 19"/>',
  music: `<path d="M9 18V5.500l10-2V16"/><circle ${F} cx="6.500" cy="18" r="3"/><circle ${F} cx="16.500" cy="16" r="3"/>`,
  share: '<path d="M12 14.500V3M8 6.500L12 2.500l4 4M7 10.500H4.500v10h15v-10H17"/>',
  install: '<path d="M12 3v11M7.500 10l4.500 4.500 4.500-4.500M4 16.500v4h16v-4"/>',
  save: '<path d="M4 4h12.500L20 7.500V20H4zM8 4v5h7V4M8 20v-6h8v6"/>',
  restore: '<path d="M4 12a8 8 0 1 0 2.500-5.800M3.500 3v5h5M12 8v4.500l3 1.800"/>',
  clock: '<circle cx="12" cy="12.500" r="8.500"/><path d="M12 7.500v5l3.500 2"/>',
};

// How a game or match ended. Never a player's own X or O: a red X over good
// news reads as a mistake. The ribbon has the color of whoever it's for.
const ribbon = (x, seat) => `<path d="M${x - 15} 4h12l9 25h-12z" fill="var(--${seat}-dark)"/><path d="M${x + 15} 4h-12l-9 25h12z" fill="var(--${seat})"/>`;
const medal = (x, seat, number, [light, main, dark]) => `${ribbon(x, seat)}<circle cx="${x}" cy="43" r="19" fill="${dark}"/><circle cx="${x}" cy="41" r="19" fill="${main}"/><circle cx="${x}" cy="41" r="14" fill="${light}"/><path d="${number === 1 ? `M${x - 4} 36.500l5-3.500v16` : `M${x - 5} 37q0-5 5-5t5 4.500q0 3-10 12h10.500`}" stroke="${dark}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
const GOLD = ['#ffe08a', '#f0b93a', '#a8741a'];
const SILVER = ['#f1ece2', '#c9c2b6', '#857b6d'];
const other = (seat) => (seat === 'host' ? 'guest' : 'host');
const EMBLEMS = {
  win: (seat) => `<svg viewBox="0 0 90 78" fill="none"><path d="M24 15H12q-1 22 18 24M66 15h12q1 22-18 24" stroke="#a8741a" stroke-width="7" stroke-linecap="round"/><path d="M24 13H12q-1 22 18 24M66 13h12q1 22-18 24" stroke="#f0b93a" stroke-width="5.500" stroke-linecap="round"/>
    <path d="M40 44h10v14H40z" fill="#c98f24"/><rect x="24" y="60" width="42" height="15" rx="4" fill="#6b3c1c"/><rect x="24" y="57" width="42" height="14" rx="4" fill="#c98d52"/><path d="M30 57q15-8 30 0z" fill="#f0b93a"/>
    <path d="M22 6h46q1 42-23 44Q21 48 22 6z" fill="#f0b93a"/><path d="M57 6h11q1 42-23 44 13-9 12-44z" fill="#d39a28"/><ellipse cx="45" cy="6.500" rx="23" ry="4" fill="#ffe08a"/><path d="M23.300 21h43.400q-.9 7-2.700 12H26q-1.900-5-2.700-12z" fill="var(--${seat})"/><path d="M29 11q0 5 .8 8M31 36q2 4 5 7" stroke="#fff6d8" stroke-width="3.500" stroke-linecap="round"/>
    <path d="M45 19.500l2.300 4.800 5.200.7-3.800 3.600.9 5.200-4.600-2.500-4.600 2.500.9-5.200-3.800-3.600 5.200-.7z" fill="#fff6e4"/></svg>`,
  lose: (seat) => `<svg viewBox="0 0 48 66" fill="none">${medal(24, seat, 2, SILVER)}</svg>`,
  draw: (seat) => `<svg viewBox="0 0 92 66" fill="none">${medal(24, seat, 1, GOLD)}${medal(68, other(seat), 1, GOLD)}</svg>`,
};
export const emblem = (kind, seat = 'host') => drawing(EMBLEMS[kind](seat), `emblem ${kind}`);

export const sign = (name) => drawing(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round">${SIGNS[name]}</svg>`, 'sign');
// What goes inside a button: a sign, then its words.
export const labeled = (name, words) => [sign(name), h('span', {}, words)];
export const styleSign = (mode) => ({ vanishing: 'wait', popout: 'bank', shuffle: 'shuffle', salvo: 'salvo', countdown: 'countdown', five: 'five', giveaway: 'giveaway', treasure: 'treasure' }[mode] || 'grid');
export const isSign = (name) => Object.hasOwn(SIGNS, name);
