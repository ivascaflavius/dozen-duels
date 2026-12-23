import { h } from '../../dom.js';
import { hands, threw } from '../../hands.js';
import { T } from '../../../text.js';

export function mount(root, { onMove }) {
  const area = h('div', { class: 'throw-area' });
  root.append(area);
  return {
    update(view, { names, canAct }) {
      const { last } = view;
      const mine = view.throw.picks[view.seat];
      const outcome = last && (last.winner ? T.throw.won(names[last.winner]) : T.throw.again);
      area.replaceChildren(...[
        h('p', { class: 'throw-title' }, view.target > 1 ? T.throw.decider : T.throw.starter),
        view.target > 1 && h('p', { class: 'pips big-pips' }, `${view.wins.host} – ${view.wins.guest}`),
        !view.done && hands(mine, canAct, (choice) => onMove({ type: 'throw', choice })),
        h('p', { class: 'hint', 'aria-live': 'polite' }, mine ? T.throw.picked : last ? `${threw(last.picks, names)} ${outcome}` : ''),
      ].filter(Boolean));
    },
    destroy() { root.replaceChildren(); },
  };
}
