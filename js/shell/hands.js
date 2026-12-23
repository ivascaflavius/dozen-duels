// hands.js
// The three Rock Paper Scissors buttons, for Tic-Tac-Toe and for the match.

import { h, drawing } from './dom.js';
import { PICKS } from './throw.js';
import { T } from '../text.js';

const SHAPES = { rock: '✊', paper: '✋', scissors: '✌️' };

export function hands(mine, canAct, onPick) {
  return h('div', { class: 'hands' }, PICKS.map((choice) => h('button', {
    class: `hand${mine === choice ? ' chosen' : ''}`, type: 'button', disabled: !canAct, onclick: () => onPick(choice),
  }, drawing(SHAPES[choice]), T.throw.picks[choice])));
}

export const threw = (picks, names) => T.throw.threw(names.host, T.throw.picks[picks.host], names.guest, T.throw.picks[picks.guest]);
