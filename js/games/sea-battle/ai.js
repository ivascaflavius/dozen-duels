// The computer at Sea Battle. It only ever gets viewFor(), so it can't know
// where unsunk ships are.

import { SIZE, shipCells, randomLayout } from './rules.js';
import { pickOne } from '../../shell/rng.js';

const ALL = Array.from({ length: SIZE * SIZE }, (_, cell) => cell);

// How many ways each untried square could be part of a ship still afloat.
// Ways that explain squares already hit count far more.
export function chances({ shots, sunk, afloat }) {
  const tried = new Set(shots.map((s) => s.cell));
  const gone = new Set(sunk.flat());
  const open = new Set(shots.filter((s) => s.hit && !gone.has(s.cell)).map((s) => s.cell));
  const score = Array(SIZE * SIZE).fill(0);
  for (const length of afloat) {
    for (const cell of ALL) {
      for (const across of [true, false]) {
        const cells = shipCells({ x: cell % SIZE, y: Math.floor(cell / SIZE), across }, length);
        if (!cells || cells.some((c) => tried.has(c) && !open.has(c))) continue;
        const explained = cells.filter((c) => open.has(c)).length;
        cells.forEach((c) => { if (!tried.has(c)) score[c] += explained ? 100 ** explained : 1; });
      }
    }
  }
  return { score, hunting: open.size === 0 };
}

export function chooseAiMove(view, seat, level, random) {
  if (view.phase === 'place') return { type: 'place', ships: randomLayout(random) };
  const tried = new Set(view.theirs.shots.map((s) => s.cell));
  const free = ALL.filter((cell) => !tried.has(cell));
  const { score, hunting } = chances(view.theirs);
  const guess = level === 'easy' ? random() < 0.65 : level === 'normal' && hunting;
  if (guess) return { type: 'shoot', cell: pickOne(free, random) };
  const best = Math.max(...free.map((cell) => score[cell]));
  return { type: 'shoot', cell: pickOne(free.filter((cell) => score[cell] === best), random) };
}
