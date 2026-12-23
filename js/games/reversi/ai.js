// The computer at Reversi. Easy grabs discs. Normal values corners and edges.
// Hard searches, and counts how many moves each side has.

import { openCells, put, nextTurn, flips, other, count } from './rules.js';
import { bestMove } from '../../shell/search.js';
import { pickOne } from '../../shell/rng.js';

const QUARTER = [[100, -25, 10, 6], [-25, -45, -3, -3], [10, -3, 4, 1], [6, -3, 1, 1]];
const fold = (n) => Math.min(n, 7 - n);
const WORTH = Array.from({ length: 64 }, (_, cell) => QUARTER[fold(Math.floor(cell / 8))][fold(cell % 8)]);

const placeValue = (board, seat) => board.reduce((sum, owner, cell) => (owner ? sum + (owner === seat ? WORTH[cell] : -WORTH[cell]) : sum), 0);

const game = (mobility) => ({
  turn: (s) => s.turn || s.mover,
  moves: (s) => openCells(s.board, s.turn).sort((a, b) => WORTH[b] - WORTH[a]),
  play(s, cell) {
    const board = put(s.board, cell, s.turn);
    return { board, turn: nextTurn(board, s.turn), mover: s.turn };
  },
  winner(s) {
    if (s.turn) return null;
    const lead = count(s.board, 'host') - count(s.board, 'guest');
    return lead ? (lead > 0 ? 'host' : 'guest') : 'draw';
  },
  score: (s, seat) => placeValue(s.board, seat) + (mobility ? 8 * (openCells(s.board, seat).length - openCells(s.board, other(seat)).length) : 0),
});

export function chooseAiMove({ board }, seat, level, random) {
  const s = { board, turn: seat };
  const disc = (cell) => ({ type: 'disc', cell });
  if (level === 'easy') {
    const cells = openCells(board, seat);
    if (random() < 0.3) return disc(pickOne(cells, random));
    const most = Math.max(...cells.map((cell) => flips(board, cell, seat).length));
    return disc(pickOne(cells.filter((cell) => flips(board, cell, seat).length === most), random));
  }
  if (level === 'normal') return disc(bestMove(game(false), s, { depth: 1 }, random));
  return disc(bestMove(game(true), s, { depth: 2, deepest: 12, budget: 5000 }, random));
}
