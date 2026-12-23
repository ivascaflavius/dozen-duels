// Four in a Row rules (SPEC 4.2). Cells run row by row from the top left. In Pop
// Out you may instead pull a disc of your own out of the bottom row, and
// everything above it slides down.

import { pickOne } from '../../shell/rng.js';

export const COLS = 7;
export const ROWS = 6;
export const MOVE_LIMIT = 80; // in Pop Out, which might otherwise go on for ever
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

export function createState({ starter, options = {} }) {
  return { ...(options.mode === 'popout' && { mode: 'popout', moves: 0, popped: null }), starter, turn: starter, board: Array(COLS * ROWS).fill(null), last: null, line: null, winner: null };
}

export const isValidState = (s) => !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter, options: { mode: s.mode } }));

export const activeSeats = (s) => (s.winner ? [] : [s.turn]);

// The cell a disc would land in, or -1 for a full column.
export function landing(board, col) {
  for (let cell = (ROWS - 1) * COLS + col; cell >= 0; cell -= COLS) if (!board[cell]) return cell;
  return -1;
}

export function legalMoves(s, seat) {
  if (!activeSeats(s).includes(seat)) return [];
  const columns = Array.from({ length: COLS }, (_, col) => col);
  const drops = columns.filter((col) => !s.board[col]).map((col) => ({ type: 'drop', col }));
  return s.mode === 'popout' ? [...drops, ...columns.filter((col) => canPop(s.board, seat, col)).map((col) => ({ type: 'pop', col }))] : drops;
}

export const canPop = (board, seat, col) => board[(ROWS - 1) * COLS + col] === seat;
export const popFrom = (board, col) => board.map((owner, i) => (i % COLS !== col ? owner : i < COLS ? null : board[i - COLS]));
const lineOf = (board, seat) => LINES.find((cells) => cells.every((c) => board[c] === seat)) || null;

function pop(s, seat, col) {
  if (!canPop(s.board, seat, col)) return s;
  const board = popFrom(s.board, col);
  // Four for both at once: whoever popped wins.
  const mine = lineOf(board, seat);
  const line = mine || lineOf(board, other(seat));
  return settle({ ...s, board, last: null, popped: col, line, winner: line ? (mine ? seat : other(seat)) : null }, seat);
}

// Out of moves, one way or the other: a draw.
function settle(s, seat) {
  const next = { ...s, moves: s.moves + 1, turn: other(seat) };
  if (!next.winner && (next.moves >= MOVE_LIMIT || !legalMoves(next, next.turn).length)) next.winner = 'draw';
  return next;
}

export const prepare = (s, seat, move) => ({ ...move, seat });

export function reduce(s, event) {
  const { type, seat, col } = event || {};
  if (type === 'pop' && s.mode === 'popout' && activeSeats(s).includes(seat) && Number.isInteger(col) && col >= 0 && col < COLS) return pop(s, seat, col);
  if (type !== 'drop' || !activeSeats(s).includes(seat) || !Number.isInteger(col) || col < 0 || col >= COLS) return s;
  const cell = landing(s.board, col);
  if (cell < 0) return s;
  const board = s.board.map((owner, i) => (i === cell ? seat : owner));
  const line = LINES.find((cells) => cells.includes(cell) && cells.every((c) => board[c] === seat)) || null;
  if (s.mode === 'popout') return settle({ ...s, board, last: cell, popped: null, line, winner: line ? seat : null }, seat);
  const winner = line ? seat : board.includes(null) ? null : 'draw';
  return { ...s, board, last: cell, line, winner, turn: other(seat) };
}

export const result = (s) => (s.winner ? { winner: s.winner, detail: '' } : null);
export const viewFor = (s, seat) => ({ ...s, seat });
export const timeoutMove = (s, seat, random) => pickOne(legalMoves(s, seat), random);
export const soundFor = (s, { type }) => (type === 'pop' ? 'pop' : 'drop');

// Whether it's nearly over, going only by what both players can see.
// Never three in a row: whoever missed that shouldn't be told.
export const isTense = (s) => !s.winner && (s.mode === 'popout' ? s.moves >= MOVE_LIMIT - 10 : s.board.filter((owner) => !owner).length <= 10);
