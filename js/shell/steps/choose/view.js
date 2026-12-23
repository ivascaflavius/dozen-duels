import { h } from '../../dom.js';
import { gameIcon, labeled } from '../../icons.js';
import { styleButtons } from '../../hands.js';
import { GAMES } from '../../../games/index.js';
import { T } from '../../../text.js';

const STYLED = 'tic-tac-toe';

export function mount(root, { onMove }) {
  let styling = false; // Tic-Tac-Toe is tapped, its style isn't picked yet
  let last = null;
  const area = h('div', { class: 'choose-area' });
  root.append(area);
  function draw() {
    const [view, { names, canAct, history, bans }] = last;
    const tile = ({ id, type }) => {
      const played = history.find((game) => game.gameId === id);
      const note = played ? (played.winner === 'draw' ? T.choose.drawn : T.choose.won(names[played.winner])) : bans.includes(id) ? T.ban.banned : !view.available.includes(id) && T.choose.locked;
      return h('button', {
        class: `tile type-${type}${view.picked === id || (canAct && styling && id === STYLED) ? ' on' : ''}${note ? ' gone' : ''}`, type: 'button', disabled: !canAct || !!note, onclick: () => { styling = id === STYLED; if (styling) draw(); else onMove({ type: 'choose', gameId: id }); },
      }, gameIcon(id), h('b', {}, T.games[id].name), note && h('small', {}, note));
    };
    const name = view.picked && `${T.games[view.picked].name}${view.mode ? ` (${T.setup.modes[view.mode]})` : ''}`;
    const picked = name && (view.surprise ? T.choose.surprised(name) : T.choose.picked(name));
    area.replaceChildren(
      h('div', { class: 'tiles small-tiles' }, GAMES.map(tile)),
      view.picked || !canAct ? h('p', { class: 'hint big-hint', 'aria-live': 'polite' }, picked || '')
        : styling ? styleButtons((mode) => onMove({ type: 'choose', gameId: STYLED, mode }))
          : h('button', { class: 'btn', type: 'button', onclick: () => onMove({ type: 'choose' }) }, labeled('dice', T.choose.surprise)),
    );
  }

  return {
    update(view, info) { last = [view, info]; draw(); },
    destroy() { root.replaceChildren(); },
  };
}
