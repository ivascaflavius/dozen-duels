// The computer at Nine Men's Morris: look-ahead scoring pieces, mills, lines of
// two and room to move.

import { movesFor, play, hasLost, other, mapFor, keyFor } from './rules.js';
import { bestMove } from '../../shell/search.js';
import { pickOne } from '../../shell/rng.js';

function score(s, seat) {
  const { nextTo, mills } = mapFor(s.board);
  let total = 0;
  for (let p = 0; p < s.board.length; p++) {
    const owner = s.board[p];
    if (!owner) continue;
    const sign = owner === seat ? 1 : -1;
    total += sign * (100 + nextTo[p].length * 2);
    for (const q of nextTo[p]) if (!s.board[q]) total += sign * 3;
  }
  total += 100 * (s.hand[seat] - s.hand[other(seat)]);
  for (const mill of mills) {
    let mine = 0;
    let theirs = 0;
    for (const p of mill) if (s.board[p] === seat) mine++; else if (s.board[p]) theirs++;
    if (mine === 3) total += 22;
    else if (theirs === 3) total -= 22;
    else if (mine === 2 && !theirs) total += 14;
    else if (theirs === 2 && !mine) total -= 14;
  }
  // About to take a piece.
  return s.removing ? total + (s.turn === seat ? 90 : -90) : total;
}

const game = {
  turn: (s) => s.turn,
  moves: movesFor,
  play,
  winner: (s) => (hasLost(s) ? other(s.turn) : null),
  score,
};

export function chooseAiMove(view, seat, level, random) {
  const s = { board: view.board, hand: view.hand, turn: seat, removing: view.removing };
  if (level === 'easy') return random() < 0.4 ? pickOne(movesFor(s), random) : bestMove(game, s, { depth: 1 }, random);
  const behind = score(s, seat) < -60;
  const adjust = (next) => (view.seen.includes(keyFor(next)) ? (behind ? 40 : -40) : 0);
  if (level === 'normal') return bestMove(game, s, { depth: 2, adjust }, random);
  return bestMove(game, s, { depth: 2, deepest: 10, budget: 9000, adjust }, random);
}
