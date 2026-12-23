// The computer at Four in a Row: look-ahead search. Hard searches deeper and
// deeper until it has used up its budget of positions.

import { COLS, ROWS, LINES, MOVE_LIMIT, landing, canPop, popFrom } from './rules.js';
import { pickOne } from '../../shell/rng.js';
import { bestMove } from '../../shell/search.js';

const BUDGET = 25000;
const WIN = 10000;
const ORDER = [3, 2, 4, 1, 5, 0, 6]; // the middle is worth trying first
const VALUES = [0, 1, 6, 30];
const THROUGH = Array.from({ length: COLS * ROWS }, (_, cell) => LINES.filter((line) => line.includes(cell)));
const BESIDE = Array.from({ length: COLS }, (_, col) => LINES.filter((line) => line.some((cell) => cell % COLS === col)));
const wins = (board, cell, who) => THROUGH[cell].some((line) => line.every((c) => board[c] === who));

function evaluate(board, me) {
  let score = 0;
  for (const line of LINES) {
    let mine = 0;
    let theirs = 0;
    for (const cell of line) {
      if (board[cell] === me) mine++;
      else if (board[cell]) theirs++;
    }
    if (!theirs) score += VALUES[mine];
    else if (!mine) score -= VALUES[theirs];
  }
  return score;
}

function search(board, me, them, depth, alpha, beta, budget) {
  if (--budget.left < 0) return 0;
  if (depth === 0) return evaluate(board, me);
  let best = -Infinity;
  for (const col of ORDER) {
    const cell = landing(board, col);
    if (cell < 0) continue;
    board[cell] = me;
    const value = wins(board, cell, me) ? WIN + depth : -search(board, them, me, depth - 1, -beta, -alpha, budget);
    board[cell] = null;
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best === -Infinity ? 0 : best; // a full board is a draw
}

function scoreAll(board, me, them, depth, budget) {
  return ORDER.filter((col) => landing(board, col) >= 0).map((col) => {
    const cell = landing(board, col);
    board[cell] = me;
    const value = wins(board, cell, me) ? WIN + depth : -search(board, them, me, depth - 1, -Infinity, Infinity, budget);
    board[cell] = null;
    return { col, value };
  });
}

// Pop Out has twice the moves and boards that change under your feet, so it
// goes through the shared search instead.
const otherSeat = (seat) => (seat === 'host' ? 'guest' : 'host');
const POP_OUT = {
  turn: (s) => s.turn,
  winner: (s) => s.winner,
  score: (s, seat) => evaluate(s.board, seat),
  moves: (s) => [...ORDER.filter((col) => !s.board[col]).map((col) => ({ type: 'drop', col })), ...ORDER.filter((col) => canPop(s.board, s.turn, col)).map((col) => ({ type: 'pop', col }))],
  play(s, { type, col }) {
    const me = s.turn;
    const them = otherSeat(me);
    const cell = type === 'drop' ? landing(s.board, col) : null;
    const board = type === 'drop' ? s.board.slice() : popFrom(s.board, col);
    if (type === 'drop') board[cell] = me;
    const changed = type === 'drop' ? THROUGH[cell] : BESIDE[col];
    const has = (who) => changed.some((line) => line.every((c) => board[c] === who));
    let winner = has(me) ? me : type === 'pop' && has(them) ? them : null;
    const next = { board, turn: them, moves: s.moves + 1, winner };
    if (!winner && (next.moves >= MOVE_LIMIT || (!board.slice(0, COLS).includes(null) && !board.slice(-COLS).includes(them)))) winner = 'draw';
    next.winner = winner;
    return next;
  },
};
const POP_LEVELS = { easy: { depth: 1 }, normal: { depth: 3 }, hard: { depth: 4, deepest: 12, budget: 9000 } };

function chooseInPopOut(view, level, random) {
  const s = { board: view.board, turn: view.turn, moves: view.moves, winner: null };
  if (level === 'easy' && random() < 0.4) return pickOne(POP_OUT.moves(s), random);
  return bestMove(POP_OUT, s, POP_LEVELS[level], random);
}

export function chooseAiMove(view, seat, level, random) {
  if (view.mode === 'popout') return chooseInPopOut(view, level, random);
  const board = view.board.slice();
  const them = seat === 'host' ? 'guest' : 'host';
  const open = ORDER.filter((col) => landing(board, col) >= 0);
  if (level === 'easy' && random() < 0.4) return { type: 'drop', col: pickOne(open, random) };
  let scored = scoreAll(board, seat, them, level === 'easy' ? 1 : 3, { left: Infinity });
  if (level === 'hard') {
    const budget = { left: BUDGET };
    for (let depth = 4; depth <= 42; depth++) {
      const deeper = scoreAll(board, seat, them, depth, budget);
      if (budget.left < 0) break; // unfinished, so not to be trusted
      scored = deeper;
    }
  }
  const best = Math.max(...scored.map((s) => s.value));
  return { type: 'drop', col: pickOne(scored.filter((s) => s.value === best), random).col };
}
