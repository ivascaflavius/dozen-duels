// search.js
// Look-ahead for the computer in board games. Pure. A game describes itself:
//
//   turn(s) -> seat       moves(s) -> list       play(s, move) -> new s
//   winner(s) -> seat | 'draw' | null            score(s, seat) -> whole number
//   noisy(s) -> true to look further rather than stop here (optional)
//
// A player may move twice in a row, as in a chain of jumps.

import { pickOne } from './rng.js';

const WIN = 1000000;

function value(game, s, depth, alpha, beta, budget) {
  if (--budget.left < 0) return 0;
  const me = game.turn(s);
  const winner = game.winner(s);
  if (winner) return winner === 'draw' ? 0 : winner === me ? WIN + depth : -WIN - depth;
  if (depth <= 0 && !(depth > -12 && game.noisy?.(s))) return game.score(s, me);
  let best = -Infinity;
  for (const move of game.moves(s)) {
    const next = game.play(s, move);
    const result = game.turn(next) === me ? value(game, next, depth - 1, alpha, beta, budget) : -value(game, next, depth - 1, -beta, -alpha, budget);
    if (result > best) best = result;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

function rate(game, s, moves, depth, budget, adjust) {
  const me = game.turn(s);
  let best = -Infinity;
  return moves.map((move) => {
    const next = game.play(s, move);
    // Anything clearly worse than the best so far needs no exact value.
    const floor = best - 1;
    const result = (game.turn(next) === me ? value(game, next, depth - 1, floor, Infinity, budget) : -value(game, next, depth - 1, -Infinity, -floor, budget)) + adjust(next);
    if (result > best) best = result;
    return { move, result };
  });
}

// Looks `depth` moves ahead, then deeper while the budget of positions lasts.
// adjust(next) can make a move more or less attractive.
export function bestMove(game, s, { depth, deepest = depth, budget = Infinity, adjust = () => 0 }, random) {
  let moves = game.moves(s);
  if (moves.length === 1) return moves[0];
  let rated = rate(game, s, moves, depth, { left: Infinity }, adjust);
  const left = { left: budget };
  for (let d = depth + 1; d <= deepest; d++) {
    moves = [...rated].sort((a, b) => b.result - a.result).map((r) => r.move);
    const deeper = rate(game, s, moves, d, left, adjust);
    if (left.left < 0) break; // unfinished, so not to be trusted
    rated = deeper;
  }
  const top = Math.max(...rated.map((r) => r.result));
  return pickOne(rated.filter((r) => r.result === top), random).move;
}
