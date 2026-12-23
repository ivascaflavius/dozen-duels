// The computer at Darts: it picks a target and misses by a random amount.

import { ORDER, RINGS, dartAt, scoreAt } from './rules.js';

// spread: how far off it usually is, in thousandths of the board.
const LEVELS = { easy: { spread: 330, number: null }, normal: { spread: 190, number: 19 }, hard: { spread: 85, number: 20 } };
const TREBLE = 605;
const TRIES = 40; // imagined throws at each target

const spot = (number, far) => { const angle = (ORDER.indexOf(number) * Math.PI) / 10; return { x: Math.sin(angle) * far, y: -Math.cos(angle) * far }; };
const MIDDLE = { x: 0, y: 0 };
const TARGETS = [MIDDLE, ...ORDER.flatMap((n) => [spot(n, 330), spot(n, 780), spot(n, TREBLE), spot(n, (RINGS.doubleIn + RINGS.double) / 2)])];

function throwAt({ x, y }, spread, random) {
  const off = spread * Math.sqrt(-2 * Math.log(1 - random()));
  const way = random() * Math.PI * 2;
  return dartAt(x + Math.cos(way) * off, y + Math.sin(way) * off);
}

// Near zero, it imagines throwing at everything and takes what works out best.
function finishing(left, risk, spread, random) {
  const worth = (points) => {
    if (points === left) return 60;
    if (points > left) return -8 - risk * 0.4;
    return points * 0.3 + (left - points <= 20 ? 6 : 0);
  };
  let best = null;
  for (const target of TARGETS) {
    let value = 0;
    for (let i = 0; i < TRIES; i++) { const { x, y } = throwAt(target, spread, random); value += worth(scoreAt(x, y).points); }
    if (!best || value > best.value) best = { target, value };
  }
  return best.target;
}

export function chooseAiMove(view, seat, level, random) {
  const { spread, number } = LEVELS[level] || LEVELS.normal;
  const left = view.mode === 'countdown' ? view.scores[seat] : Infinity;
  if (left <= 60 && level !== 'easy') {
    const { visit } = view;
    const soFar = visit.seat === seat && !visit.over ? visit.from - left : 0;
    return throwAt(finishing(left, soFar, spread, random), spread, random);
  }
  return throwAt(number ? spot(number, TREBLE) : MIDDLE, spread, random); // Easy just aims at the middle
}
