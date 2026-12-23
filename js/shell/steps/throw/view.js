import { h } from '../../dom.js';
import { createThrowPanel } from '../../hands.js';
import { T } from '../../../text.js';

export function mount(root, { onMove, playSound }) {
  const panel = createThrowPanel({ onPick: (choice) => onMove({ type: 'throw', choice }), playSound });
  root.append(h('div', { class: 'throw-area' }, panel.el));
  return {
    update(view, { names, canAct, samePhone }) {
      const { wins, target, last, done } = view;
      panel.update({
        title: target > 1 ? T.throw.decider : T.throw.starter,
        score: target > 1 && `${wins.host} – ${wins.guest}`,
        key: `${wins.host}:${wins.guest}:${view.throw.attempt}`,
        throw: view.throw,
        seat: view.seat,
        covered: samePhone,
        over: done,
        last,
        names,
        canAct,
      });
    },
    destroy() { panel.destroy(); root.replaceChildren(); },
  };
}
