// The computer at Four in a Row: look-ahead search. Hard searches deeper and
// deeper until it has used up its budget of positions.

import { COLS, ROWS, LINES, landing } from './rules.js';
import { pickOne } from '../../shell/rng.js';

const BUDGET = 25000;
const WIN = 10000;
const ORDER = [3, 2, 4, 1, 5, 0, 6]; // the middle is worth trying first
const VALUES = [0, 1, 6, 30];
const THROUGH = Array.from({ length: COLS * ROWS }, (_, cell) => LINES.filter((line) => line.includes(cell)));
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

export function chooseAiMove(view, seat, level, random) {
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
