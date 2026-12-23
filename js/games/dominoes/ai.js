// The computer at Dominoes. It sees its own hand, the line and the counts.

import { TILES, plays, pips, ends } from './rules.js';
import { pickOne } from '../../shell/rng.js';

export function chooseAiMove(view, seat, level, random) {
  const options = plays(view.hand, view.line);
  if (!options.length) return { type: 'draw' };
  if (level === 'easy') return pickOne(options, random);
  const rival = seat === 'host' ? 'guest' : 'host';
  const rate = ({ tile, end }) => {
    let value = pips([tile]) + (TILES[tile][0] === TILES[tile][1] ? 4 : 0);
    if (level === 'normal') return value;
    // What the line's ends would be, and how well each side could follow.
    const [x, y] = TILES[tile];
    const open = ends(view.line) || { left: x, right: x };
    const fresh = { ...open, [end]: x === open[end] ? y : x };
    const rest = view.hand.filter((t) => t !== tile);
    const fits = (n) => rest.filter((t) => TILES[t].includes(n)).length;
    value += 2.5 * (fits(fresh.left) + (fresh.left === fresh.right ? 0 : fits(fresh.right)));
    // How many tiles with this number are out of the rival's reach already.
    for (const n of new Set([fresh.left, fresh.right])) {
      if (view.missing[rival].includes(n)) value += 9;
      value += fits(n) + view.line.filter((t) => TILES[t.tile].includes(n)).length;
    }
    if (view.missing[rival].includes(fresh.left) && view.missing[rival].includes(fresh.right)) value += 25;
    return value;
  };
  const rated = options.map((move) => ({ move, value: rate(move) }));
  const best = Math.max(...rated.map((r) => r.value));
  return pickOne(rated.filter((r) => r.value === best), random).move;
}
