// The computer at Dots and Boxes. Normal takes boxes and avoids giving them
// away. Hard also plays the ending perfectly, which is where chains matter.

import { BOX_LINES, LINE_BOXES, worthOf } from './rules.js';
import { pickOne } from '../../shell/rng.js';

const SOLVE_FROM = 15; // free lines left: few enough to look at every ending

const sides = (lines, box) => BOX_LINES[box].filter((l) => lines[l]).length;
// What closing boxes with this line is worth.
const closes = (lines, line, treasures) => LINE_BOXES[line].reduce((sum, box) => sum + (sides(lines, box) === 3 ? worthOf(treasures, box) : 0), 0);
const isSafe = (lines, line) => LINE_BOXES[line].every((box) => sides(lines, box) !== 2);

// How much the other player could take straight after this line.
function giveaway(lines, line, treasures) {
  const after = lines.slice();
  after[line] = 'x';
  let taken = 0;
  for (;;) {
    const next = after.findIndex((owner, l) => !owner && closes(after, l, treasures));
    if (next < 0) return taken;
    taken += closes(after, next, treasures);
    after[next] = 'x';
  }
}

// Best final margin for whoever is to move, from every possible ending.
function solver(lines, free, treasures) {
  const known = new Map();
  const now = lines.map(Boolean);
  const best = (mask) => {
    if (mask === (1 << free.length) - 1) return 0;
    if (known.has(mask)) return known.get(mask);
    let top = -Infinity;
    for (let i = 0; i < free.length; i++) if (!(mask & 1 << i)) top = Math.max(top, value(mask, i));
    known.set(mask, top);
    return top;
  };
  const value = (mask, i) => {
    const line = free[i];
    const gained = closes(now, line, treasures);
    now[line] = true;
    const rest = best(mask | 1 << i);
    now[line] = false;
    return gained ? gained + rest : -rest;
  };
  return (i) => value(0, i);
}

export function chooseAiMove({ lines, treasures }, seat, level, random) {
  const free = lines.flatMap((owner, line) => (owner ? [] : [line]));
  const play = (options) => ({ type: 'line', line: pickOne(options, random) });
  const taking = free.filter((line) => closes(lines, line, treasures));
  if (level === 'easy') return play(taking.length && random() < 0.6 ? taking : free);
  if (level === 'hard' && free.length <= SOLVE_FROM) {
    const value = solver(lines, free, treasures);
    const values = free.map((_, i) => value(i));
    const best = Math.max(...values);
    return play(free.filter((_, i) => values[i] === best));
  }
  if (taking.length) return play(taking);
  const safe = free.filter((line) => isSafe(lines, line));
  if (safe.length) return play(safe);
  const costs = free.map((line) => giveaway(lines, line, treasures));
  const least = Math.min(...costs);
  return play(level === 'hard' ? free.filter((_, i) => costs[i] === least) : free);
}
