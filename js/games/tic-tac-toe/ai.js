// The computer at Tic-Tac-Toe: look-ahead search on the current round.

import { lineFor, freeCells, place, ROUND_LIMIT } from './rules.js';
import { PICKS } from '../../shell/throw.js';
import { pickOne } from '../../shell/rng.js';

const other = (seat) => (seat === 'host' ? 'guest' : 'host');

// Value for the player to move; sooner wins score higher.
function search(marks, seat, mode, placed, depth, alpha, beta) {
  const cells = freeCells(marks);
  if (depth === 0 || cells.length === 0 || (mode === 'vanishing' && placed >= ROUND_LIMIT)) return 0;
  let best = -Infinity;
  for (const cell of cells) {
    const next = place(marks, seat, cell, mode);
    const value = lineFor(next[seat]) ? 100 + depth : -search(next, other(seat), mode, placed + 1, depth - 1, -beta, -alpha);
    if (value > best) best = value;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

function depthFor(view, level) {
  if (level !== 'hard') return 2;
  if (view.mode === 'classic') return 9;
  return view.placed < 4 ? 7 : 11; // few marks on the board means many more branches
}

export function chooseAiMove(view, seat, level, random) {
  if (view.phase === 'throw') return { type: 'throw', choice: pickOne(PICKS, random) };
  const cells = freeCells(view.marks);
  // Every opening square is close to equal, so don't spend time on it.
  if (view.placed === 0) return { type: 'mark', cell: level === 'hard' ? pickOne([0, 2, 4, 6, 8], random) : pickOne(cells, random) };
  if (level === 'easy' && random() < 0.6) return { type: 'mark', cell: pickOne(cells, random) };
  const depth = depthFor(view, level);
  const scored = cells.map((cell) => {
    const next = place(view.marks, seat, cell, view.mode);
    const value = lineFor(next[seat]) ? 100 + depth : -search(next, other(seat), view.mode, view.placed + 1, depth - 1, -Infinity, Infinity);
    return { cell, value };
  });
  const best = Math.max(...scored.map((s) => s.value));
  return { type: 'mark', cell: pickOne(scored.filter((s) => s.value === best), random).cell };
}
