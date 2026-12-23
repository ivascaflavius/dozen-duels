// The computer at Pig. Hard works out the chance of winning from every
// position once, then always takes the better of rolling and banking.

import { TARGET } from './rules.js';

let chances = null; // chance of winning for whoever is to roll

const at = (me, them, pot) => (me * TARGET + them) * TARGET + pot;
const ifBanked = (table, me, them, pot) => (me + pot >= TARGET ? 1 : 1 - table[at(them, me + pot, 0)]);

function ifRolled(table, me, them, pot) {
  let total = 1 - table[at(them, me, 0)];
  for (let die = 2; die <= 6; die++) total += me + pot + die >= TARGET ? 1 : table[at(me, them, pot + die)];
  return total / 6;
}

function solve() {
  const table = new Float64Array(TARGET ** 3).fill(0.5);
  for (let change = 1, round = 0; change > 0.0005 && round < 60; round++) {
    change = 0;
    for (let me = TARGET - 1; me >= 0; me--) {
      for (let them = TARGET - 1; them >= 0; them--) {
        for (let pot = TARGET - 1 - me; pot >= 0; pot--) {
          const roll = ifRolled(table, me, them, pot);
          const value = pot ? Math.max(roll, ifBanked(table, me, them, pot)) : roll;
          change = Math.max(change, Math.abs(value - table[at(me, them, pot)]));
          table[at(me, them, pot)] = value;
        }
      }
    }
  }
  return table;
}

export function chooseAiMove({ scores, pot, lastChance }, seat, level, random) {
  const roll = { type: 'roll' };
  const bank = { type: 'bank' };
  if (!pot) return roll;
  const me = scores[seat];
  const them = scores[seat === 'host' ? 'guest' : 'host'];
  if (level === 'easy') return random() < 0.3 ? bank : roll;
  if (lastChance) return me + pot > them ? bank : roll;
  if (me + pot >= TARGET) return bank;
  if (level === 'normal') return pot >= 20 ? bank : roll;
  if (them >= TARGET) return roll;
  chances ||= solve();
  return ifBanked(chances, me, them, pot) >= ifRolled(chances, me, them, pot) ? bank : roll;
}
