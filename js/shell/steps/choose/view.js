import { h } from '../../dom.js';
import { gameIcon, labeled } from '../../icons.js';
import { GAMES } from '../../../games/index.js';
import { T } from '../../../text.js';

export function mount(root, { onMove }) {
  const area = h('div', { class: 'choose-area' });
  root.append(area);
  return {
    update(view, { names, canAct, history, bans }) {
      const tile = ({ id, type }) => {
        const played = history.find((game) => game.gameId === id);
        const note = played ? (played.winner === 'draw' ? T.choose.drawn : T.choose.won(names[played.winner])) : bans.includes(id) ? T.ban.banned : !view.available.includes(id) && T.choose.locked;
        return h('button', {
          class: `tile type-${type}${view.picked === id ? ' on' : ''}${note ? ' gone' : ''}`, type: 'button', disabled: !canAct || !!note, onclick: () => onMove({ type: 'choose', gameId: id }),
        }, gameIcon(id), h('b', {}, T.games[id].name), note && h('small', {}, note));
      };
      const picked = view.picked && (view.surprise ? T.choose.surprised(T.games[view.picked].name) : T.choose.picked(T.games[view.picked].name));
      area.replaceChildren(
        h('div', { class: 'tiles small-tiles' }, GAMES.map(tile)),
        view.picked || !canAct ? h('p', { class: 'hint big-hint', 'aria-live': 'polite' }, picked || '')
          : h('button', { class: 'btn', type: 'button', onclick: () => onMove({ type: 'choose' }) }, labeled('dice', T.choose.surprise)),
      );
    },
    destroy() { root.replaceChildren(); },
  };
}
