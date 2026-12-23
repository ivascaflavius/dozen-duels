// Dots and Boxes rules (SPEC 4.3). Lines 0 to 19 are horizontal, five rows of
// four; 20 to 39 are vertical, four rows of five.

import { pickOne } from '../../shell/rng.js';

export const SIZE = 4;
export const LINE_COUNT = 40;
const SEATS = ['host', 'guest'];
const other = (seat) => (seat === 'host' ? 'guest' : 'host');

// The four lines around each box, and the boxes beside each line.
export const BOX_LINES = Array.from({ length: SIZE * SIZE }, (_, box) => {
  const x = box % SIZE;
  const y = Math.floor(box / SIZE);
  return [y * SIZE + x, (y + 1) * SIZE + x, 20 + y * (SIZE + 1) + x, 20 + y * (SIZE + 1) + x + 1];
});
export const LINE_BOXES = Array.from({ length: LINE_COUNT }, (_, line) => BOX_LINES.flatMap((lines, box) => (lines.includes(line) ? [box] : [])));

export function createState({ starter }) {
  return { starter, turn: starter, lines: Array(LINE_COUNT).fill(null), boxes: Array(SIZE * SIZE).fill(null), last: null, closed: 0 };
}

export const isValidState = (s) => !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter }));

const isOver = (s) => !s.lines.includes(null);
export const activeSeats = (s) => (isOver(s) ? [] : [s.turn]);

export function legalMoves(s, seat) {
  if (!activeSeats(s).includes(seat)) return [];
  return s.lines.flatMap((owner, line) => (owner ? [] : [{ type: 'line', line }]));
}

export const prepare = (s, seat, move) => ({ ...move, seat });

export function reduce(s, event) {
  const { type, seat, line } = event || {};
  if (type !== 'line' || !activeSeats(s).includes(seat) || !Number.isInteger(line) || s.lines[line] !== null) return s;
  const lines = s.lines.map((owner, i) => (i === line ? seat : owner));
  const closed = LINE_BOXES[line].filter((box) => BOX_LINES[box].every((l) => lines[l]));
  const boxes = s.boxes.map((owner, box) => (closed.includes(box) ? seat : owner));
  return { ...s, lines, boxes, last: line, closed: closed.length, turn: closed.length ? seat : other(seat) };
}

export const countBoxes = (s, seat) => s.boxes.filter((owner) => owner === seat).length;

export function result(s) {
  if (!isOver(s)) return null;
  const [host, guest] = SEATS.map((seat) => countBoxes(s, seat));
  return { winner: host === guest ? 'draw' : host > guest ? 'host' : 'guest', detail: `${host}–${guest}` };
}

export const viewFor = (s, seat) => ({ ...s, seat });
export const timeoutMove = (s, seat, random) => pickOne(legalMoves(s, seat), random);
export const soundFor = (s) => (s.closed ? 'capture' : 'place');
