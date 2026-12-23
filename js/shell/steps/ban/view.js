import { h } from '../../dom.js';
import { gameIcon, labeled } from '../../icons.js';
import { GAMES } from '../../../games/index.js';
import { T } from '../../../text.js';

const SKIP = 'skip';
const text = T.ban;

export function mount(root, { onMove }) {
  let chosen = null;
  let last = null;
  const area = h('div', { class: 'choose-area' });
  root.append(area);

  function draw() {
    const [view, { names, canAct }] = last;
    const mine = view.picks[view.seat];
    const banned = view.done ? Object.values(view.picks) : [mine];
    const tile = ({ id, type }) => {
      const out = banned.includes(id);
      return h('button', {
        class: `tile type-${type}${chosen === id && canAct ? ' marked' : ''}${out ? ' banned' : ''}`, type: 'button', disabled: !canAct, 'aria-pressed': String(chosen === id),
        onclick: () => { chosen = chosen === id ? null : id; draw(); },
      }, gameIcon(id), h('b', {}, T.games[id].name), out && h('small', {}, text.banned));
    };
    const said = (seat) => (view.picks[seat] === SKIP ? text.nothing(names[seat]) : text.picked(names[seat], T.games[view.picks[seat]].name));
    area.replaceChildren(
      h('div', { class: 'tiles small-tiles' }, GAMES.map(tile)),
      canAct
        ? h('div', { class: 'row' },
          h('button', { class: 'btn', type: 'button', onclick: () => onMove({ type: 'ban', gameId: SKIP }) }, labeled('skip', text.skip)),
          h('button', { class: 'btn primary', type: 'button', disabled: !chosen, onclick: () => onMove({ type: 'ban', gameId: chosen }) }, labeled('ban', text.confirm)))
        : h('p', { class: 'hint big-hint', 'aria-live': 'polite' }, view.done ? `${said('host')} ${said('guest')}` : mine ? text.waiting : ''),
    );
  }

  return {
    update(view, info) { last = [view, info]; draw(); },
    destroy() { root.replaceChildren(); },
  };
}
