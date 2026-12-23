import { h, piece } from '../../shell/dom.js';
import { dieFace, labeled } from '../../shell/icons.js';
import { hop } from '../../shell/finish.js';
import { T } from '../../text.js';
import { TARGET } from './rules.js';

const text = T.pig;

export function mount(root, { onMove }) {
  let shown = null;
  const bars = Object.fromEntries(['host', 'guest'].map((seat) => {
    const done = h('i', { class: `done ${seat}` });
    const risk = h('i', { class: `risk ${seat}` });
    const number = h('b');
    return [seat, { done, risk, number, el: h('div', { class: 'track' }, piece(seat), h('div', { class: 'track-bar' }, done, risk), number) }];
  }));
  const die = h('div', { class: 'die-spot' });
  const tray = h('div', { class: 'tray felt' }, die);
  const pot = h('p', { class: 'pot' });
  const message = h('p', { class: 'hint', 'aria-live': 'polite' });
  const roll = h('button', { class: 'btn primary', type: 'button', onclick: () => onMove({ type: 'roll' }) }, labeled('dice', text.roll));
  const bank = h('button', { class: 'btn', type: 'button', onclick: () => onMove({ type: 'bank' }) });
  root.append(h('div', { class: 'pig' }, bars.host.el, bars.guest.el, tray, pot, message, h('div', { class: 'row' }, bank, roll)));

  function say({ last, lastChance, seat, turn }, names) {
    if (last?.type === 'bust') return text.bust(names[last.seat], last.points);
    if (last?.type === 'bank') return text.banked(names[last.seat], last.points) + (lastChance ? ` ${text.lastChance(names[turn])}` : '');
    if (lastChance) return text.lastChance(names[turn]);
    return last || turn !== seat ? '' : text.first(TARGET);
  }

  return {
    update(view, { canAct, names }) {
      for (const [seat, bar] of Object.entries(bars)) {
        const score = view.scores[seat];
        bar.number.textContent = score;
        bar.done.style.width = `${Math.min(100, (score / TARGET) * 100)}%`;
        bar.risk.style.width = `${view.turn === seat ? Math.min(100 - Math.min(100, (score / TARGET) * 100), (view.pot / TARGET) * 100) : 0}%`;
      }
      const { last } = view;
      const key = JSON.stringify([last, view.pot, view.rolls, view.scores]);
      if (key !== shown) {
        const face = dieFace(last?.die || 6);
        if (shown && last?.die) face.classList.add('rolled');
        if (last?.type !== 'bank' || !shown) die.replaceChildren(face);
        shown = key;
      }
      pot.textContent = text.pot(view.pot);
      message.textContent = say(view, names);
      roll.disabled = !canAct;
      bank.disabled = !canAct || !view.pot;
      bank.replaceChildren(...labeled('bank', view.pot ? text.bank(view.pot) : text.bankNone));
    },
    finish: (winner) => hop([bars[winner].el, die, bars[winner].el], 330),
    destroy() { root.replaceChildren(); },
  };
}
