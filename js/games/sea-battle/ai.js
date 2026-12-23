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

// `sea` is the other player's as the computer knows it.
function chooseCell(sea, level, random) {
  const tried = new Set(sea.shots.map((s) => s.cell));
  const free = ALL.filter((cell) => !tried.has(cell));
  const { score, hunting } = chances(sea);
  const guess = level === 'easy' ? random() < 0.65 : level === 'normal' && hunting;
  if (guess) return pickOne(free, random);
  const best = Math.max(...free.map((cell) => score[cell]));
  return pickOne(free.filter((cell) => score[cell] === best), random);
}

export function chooseAiMove(view, seat, level, random) {
  if (view.phase === 'place') return { type: 'place', ships: randomLayout(random) };
  if (view.mode !== 'salvo') return { type: 'shoot', cell: chooseCell(view.theirs, level, random) };
  // One at a time, spreading them out as if each were going to miss.
  let sea = view.theirs;
  const cells = [];
  while (cells.length < view.size) {
    const cell = chooseCell(sea, level, random);
    cells.push(cell);
    sea = { ...sea, shots: [...sea.shots, { cell, hit: false }] };
  }
  return { type: 'salvo', cells };
}
