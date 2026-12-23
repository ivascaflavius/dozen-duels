// Checkers rules (SPEC 4.6). Cells run row by row from the top left. The
// host's pieces, 'h', start at the bottom and move up; the guest's, 'g', move
// down. Kings are 'H' and 'G'. Every jump of a chain is its own event.

import { pickOne } from '../../shell/rng.js';

export const SIZE = 8;
const SEATS = ['host', 'guest'];
export const QUIET_LIMIT = 80; // 40 moves each
export const other = (seat) => (seat === 'host' ? 'guest' : 'host');
export const ownerOf = (man) => (man === 'h' || man === 'H' ? 'host' : man ? 'guest' : null);
export const isKing = (man) => man === 'H' || man === 'G';
const rowOf = (cell) => cell >> 3;

// For each cell: up-left, up-right, down-left, down-right, as { next, jump }.
const WAYS = Array.from({ length: SIZE * SIZE }, (_, cell) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => {
  const at = (n) => {
    const x = (cell % SIZE) + dx * n;
    const y = rowOf(cell) + dy * n;
    return x >= 0 && x < SIZE && y >= 0 && y < SIZE ? y * SIZE + x : -1;
  };
  return { next: at(1), jump: at(2) };
}));

function movesFrom(board, cell, seat, jumps) {
  const man = board[cell];
  const from = isKing(man) || seat === 'host' ? 0 : 2;
  const to = isKing(man) || seat === 'guest' ? 4 : 2;
  const list = [];
  for (let i = from; i < to; i++) {
    const { next, jump } = WAYS[cell][i];
    if (jumps) {
      if (jump >= 0 && !board[jump] && ownerOf(board[next]) === other(seat)) list.push({ from: cell, to: jump });
    } else if (next >= 0 && !board[next]) list.push({ from: cell, to: next });
  }
  return list;
}

// Captures are compulsory. During a chain only the jumping piece may move.
export function movesFor(board, seat, chain = null) {
  if (chain !== null) return movesFrom(board, chain, seat, true);
  const mine = [];
  for (let cell = 0; cell < board.length; cell++) if (ownerOf(board[cell]) === seat) mine.push(cell);
  const jumps = mine.flatMap((cell) => movesFrom(board, cell, seat, true));
  return jumps.length ? jumps : mine.flatMap((cell) => movesFrom(board, cell, seat, false));
}

export const taken = ({ from, to }) => (Math.abs(rowOf(from) - rowOf(to)) === 2 ? (from + to) / 2 : null);

// -> { board, turn, chain }
export function play(board, seat, move) {
  const next = board.slice();
  const man = board[move.from];
  const crowned = !isKing(man) && rowOf(move.to) === (seat === 'host' ? 0 : 7);
  next[move.from] = null;
  next[move.to] = crowned ? man.toUpperCase() : man;
  const victim = taken(move);
  if (victim !== null) next[victim] = null;
  const more = victim !== null && !crowned && movesFrom(next, move.to, seat, true).length > 0;
  return { board: next, turn: more ? seat : other(seat), chain: more ? move.to : null };
}

// Whoever can't move has lost, or in Giveaway has won.
export const winnerWhenStuck = (mode, turn) => (mode === 'giveaway' ? turn : other(turn));

const keyFor = (board, turn) => turn[0] + board.map((man) => man || '-').join('');

export function createState({ starter, options = {} }) {
  const board = Array.from({ length: SIZE * SIZE }, (_, cell) => {
    const row = rowOf(cell);
    if ((row + cell) % 2 === 0) return null;
    return row < 3 ? 'g' : row > 4 ? 'h' : null;
  });
  return { ...(options.mode === 'giveaway' && { mode: 'giveaway' }), starter, turn: starter, board, chain: null, last: null, quiet: 0, seen: [keyFor(board, starter)], winner: null };
}

export const isValidState = (s) => !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter, options: { mode: s.mode } }));
export const activeSeats = (s) => (s.winner ? [] : [s.turn]);
export const legalMoves = (s, seat) => (activeSeats(s).includes(seat) ? movesFor(s.board, seat, s.chain).map((move) => ({ type: 'move', ...move })) : []);
export const prepare = (s, seat, move) => ({ ...move, seat });

export function reduce(s, event) {
  const { type, seat, from, to } = event || {};
  if (type !== 'move' || !legalMoves(s, seat).some((m) => m.from === from && m.to === to)) return s;
  const victim = taken({ from, to });
  // Neither a capture nor an ordinary piece advancing can ever be undone.
  const lasting = victim !== null || !isKing(s.board[from]);
  const { board, turn, chain } = play(s.board, seat, { from, to });
  const quiet = lasting ? 0 : s.quiet + 1;
  const key = keyFor(board, turn);
  const seen = chain !== null ? [] : [...(lasting ? [] : s.seen), key];
  const stuck = !movesFor(board, turn, chain).length;
  const over = quiet >= QUIET_LIMIT || seen.filter((k) => k === key).length >= 3;
  return { ...s, board, turn, chain, quiet, seen, last: { from, to, taken: victim }, winner: stuck ? winnerWhenStuck(s.mode, turn) : over ? unfinished(s.mode, board) : null };
}

const countMen = (board, seat) => board.filter((man) => ownerOf(man) === seat).length;

// Nobody is getting anywhere. In Giveaway, whoever has fewer pieces wins.
function unfinished(mode, board) {
  const lead = mode === 'giveaway' ? countMen(board, 'guest') - countMen(board, 'host') : 0;
  return lead > 0 ? 'host' : lead < 0 ? 'guest' : 'draw';
}

export const result = (s) => (s.winner ? { winner: s.winner, detail: s.mode === 'giveaway' ? `${countMen(s.board, 'host')}–${countMen(s.board, 'guest')}` : '' } : null);
export const viewFor = (s, seat) => ({ ...s, seat });
export const timeoutMove = (s, seat, random) => pickOne(legalMoves(s, seat), random);
export const soundFor = (s) => (s.last.taken === null ? 'place' : 'capture');
export { keyFor };

// Whether it's nearly over, going only by what both players can see.
export const isTense = (s) => !s.winner && SEATS.some((seat) => countMen(s.board, seat) <= 2);
