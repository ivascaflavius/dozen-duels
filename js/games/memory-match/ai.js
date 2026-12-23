// The computer at Memory Match. It gets only the cards turned so far, and
// forgets some of those too.

import { pickOne } from '../../shell/rng.js';

const MEMORY = { easy: { recent: 5, chance: 0.5 }, normal: { recent: 12, chance: 0.75 }, hard: { recent: 99, chance: 0.97 } };

export function chooseAiMove({ owners, open, seen }, seat, level, random) {
  const { recent, chance } = MEMORY[level];
  const known = new Map();
  seen.slice(-recent).forEach(({ card, face }) => { if (!owners[card] && random() < chance) known.set(card, face); });
  const flip = (card) => ({ type: 'flip', card });
  const down = owners.flatMap((owner, card) => (owner || card === open ? [] : [card]));
  const fresh = down.filter((card) => !known.has(card));

  if (open !== null) {
    const { face } = seen.at(-1);
    const twin = down.find((card) => known.get(card) === face);
    return flip(twin ?? pickOne(fresh.length ? fresh : down, random));
  }
  const pair = down.find((card) => known.has(card) && down.some((c) => c !== card && known.get(c) === known.get(card)));
  return flip(pair ?? pickOne(fresh.length ? fresh : down, random));
}
