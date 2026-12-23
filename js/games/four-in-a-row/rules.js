// Four in a Row rules (SPEC 4.2). Cells run row by row from the top left.

import { pickOne } from '../../shell/rng.js';

export const COLS = 7;
export const ROWS = 6;
const SEATS = ['host', 'guest'];
const other = (seat) => (seat === 'host' ? 'guest' : 'host');

// Every possible line of four.
export const LINES = [];
for (let y = 0; y < ROWS; y++) {
  for (let x = 0; x < COLS; x++) {
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      const endX = x + 3 * dx;
      if (endX >= 0 && endX < COLS && y + 3 * dy < ROWS) LINES.push([0, 1, 2, 3].map((i) => (y + i * dy) * COLS + x + i * dx));
    }
  }
}

export function createState({ starter }) {
  return { starter, turn: starter, board: Array(COLS * ROWS).fill(null), last: null, line: null, winner: null };
}

export const isValidState = (s) => !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter }));

export const activeSeats = (s) => (s.winner ? [] : [s.turn]);

// The cell a disc would land in, or -1 for a full column.
export function landing(board, col) {
  for (let cell = (ROWS - 1) * COLS + col; cell >= 0; cell -= COLS) if (!board[cell]) return cell;
  return -1;
}

export function legalMoves(s, seat) {
  if (!activeSeats(s).includes(seat)) return [];
  return Array.from({ length: COLS }, (_, col) => ({ type: 'drop', col })).filter(({ col }) => !s.board[col]);
}

export const prepare = (s, seat, move) => ({ ...move, seat });

export function reduce(s, event) {
  const { type, seat, col } = event || {};
  if (type !== 'drop' || !activeSeats(s).includes(seat) || !Number.isInteger(col) || col < 0 || col >= COLS) return s;
  const cell = landing(s.board, col);
  if (cell < 0) return s;
  const board = s.board.map((owner, i) => (i === cell ? seat : owner));
  const line = LINES.find((cells) => cells.includes(cell) && cells.every((c) => board[c] === seat)) || null;
  const winner = line ? seat : board.includes(null) ? null : 'draw';
  return { ...s, board, last: cell, line, winner, turn: other(seat) };
}

export const result = (s) => (s.winner ? { winner: s.winner, detail: '' } : null);
export const viewFor = (s, seat) => ({ ...s, seat });
export const timeoutMove = (s, seat, random) => pickOne(legalMoves(s, seat), random);
export const soundFor = () => 'drop';
