// The computer at Darts: it picks a target and misses by a random amount.

import { ORDER, dartAt } from './rules.js';

// spread: how far off it usually is, in thousandths of the board.
const LEVELS = { easy: { spread: 330, number: null }, normal: { spread: 190, number: 19 }, hard: { spread: 85, number: 20 } };
const TREBLE = 605;

export function chooseAiMove(view, seat, level, random) {
  const { spread, number } = LEVELS[level] || LEVELS.normal;
  const angle = number ? (ORDER.indexOf(number) * Math.PI) / 10 : 0;
  const far = number ? TREBLE : 0; // Easy just aims at the middle
  const off = spread * Math.sqrt(-2 * Math.log(1 - random()));
  const way = random() * Math.PI * 2;
  return dartAt(Math.sin(angle) * far + Math.cos(way) * off, -Math.cos(angle) * far + Math.sin(way) * off);
}
