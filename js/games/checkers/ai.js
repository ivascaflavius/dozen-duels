// The computer at Checkers: look-ahead that always follows captures to the end.

import { movesFor, play, ownerOf, isKing, other, taken, keyFor } from './rules.js';
import { bestMove } from '../../shell/search.js';
import { pickOne } from '../../shell/rng.js';

function score(s, seat) {
  let total = 0;
  let mine = 0;
  let theirs = 0;
  for (let cell = 0; cell < 64; cell++) {
    const man = s.board[cell];
    if (!man) continue;
    const row = cell >> 3;
    const col = cell & 7;
    const own = ownerOf(man);
    const middle = col > 1 && col < 6 ? 3 : 0;
    const home = own === 'host' ? row === 7 : row === 0;
    const value = isKing(man) ? 160 + (row > 0 && row < 7 ? 6 : 0) + middle * 2 : 100 + (own === 'host' ? 7 - row : row) * 3 + middle + (home ? 9 : 0);
    if (own === seat) { total += value; mine++; } else { total -= value; theirs++; }
  }
  // When ahead, swapping pieces off is good.
  return total + (mine > theirs ? 24 - mine - theirs : mine < theirs ? mine + theirs - 24 : 0) * 3;
}

const game = {
  turn: (s) => s.turn,
  moves: (s) => (s.list ||= movesFor(s.board, s.turn, s.chain)),
  play: (s, move) => play(s.board, s.turn, move),
  winner: (s) => (game.moves(s).length ? null : other(s.turn)),
  noisy: (s) => taken(game.moves(s)[0]) !== null,
  score,
};

export function chooseAiMove({ board, chain, seen }, seat, level, random) {
  const s = { board, turn: seat, chain };
  const as = (move) => ({ type: 'move', ...move });
  if (level === 'easy' && random() < 0.35) return as(pickOne(movesFor(board, seat, chain), random));
  if (level === 'easy') return as(bestMove(game, s, { depth: 1 }, random));
  // Going back to an old position leads to a draw, so avoid it unless losing.
  const behind = score(s, seat) < -60;
  const adjust = (next) => (seen.includes(keyFor(next.board, next.turn)) ? (behind ? 40 : -40) : 0);
  if (level === 'normal') return as(bestMove(game, s, { depth: 3, adjust }, random));
  return as(bestMove(game, s, { depth: 4, deepest: 14, budget: 12000, adjust }, random));
}
