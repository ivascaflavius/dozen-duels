import { h, piece } from '../../shell/dom.js';
import { disc3d } from '../../shell/icons.js';
import { pickSpot, cellAt } from '../../shell/touch.js';
import { hop, dim } from '../../shell/finish.js';
import { T } from '../../text.js';
import { SIZE, openCells, count } from './rules.js';

const text = T.reversi;

export function mount(root, { onMove }) {
  let view = null;
  let open = [];
  const play = (cell) => { if (open.includes(cell)) onMove({ type: 'disc', cell }); };
  const cells = Array.from({ length: SIZE * SIZE }, (_, cell) => h('button', { class: 'grid-cell', type: 'button', onclick: (e) => { if (e.detail === 0) play(cell); } }));
  const board = h('div', { class: 'grid-board felt' }, cells);
  const counts = { host: h('b'), guest: h('b') };
  const score = h('p', { class: 'versus' }, piece('host'), counts.host, h('span', {}, '–'), counts.guest, piece('guest'));
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  root.append(h('div', { class: 'center-area' }, score, board, hint));

  pickSpot(board, {
    spotAt(e) { const cell = cellAt(board, e, SIZE); return open.includes(cell) ? cell : null; },
    onAim: (aimed) => cells.forEach((el, cell) => el.classList.toggle('aimed', cell === aimed)),
    onPick: play,
  });

  return {
    update(next, { canAct, names }) {
      const before = view;
      view = next;
      open = canAct ? openCells(view.board, view.seat) : [];
      cells.forEach((el, cell) => {
        const owner = view.board[cell];
        if (owner && owner !== before?.board[cell]) {
          const disc = disc3d(owner);
          if (before) {
            const away = Math.max(Math.abs((cell % SIZE) - (view.last % SIZE)), Math.abs(Math.floor(cell / SIZE) - Math.floor(view.last / SIZE)));
            disc.classList.add(before.board[cell] ? 'turning' : 'placed');
            disc.style.animationDelay = `${away * 60}ms`;
          }
          el.replaceChildren(disc);
        }
        el.classList.toggle('open', open.includes(cell));
        el.classList.toggle('last', cell === view.last);
        el.disabled = !open.includes(cell);
        el.setAttribute('aria-label', text.square(`${'ABCDEFGH'[cell % SIZE]}${Math.floor(cell / SIZE) + 1}`, owner && names[owner]));
      });
      for (const seat of ['host', 'guest']) counts[seat].textContent = count(view.board, seat);
      hint.textContent = view.passed ? text.passed(names[view.passed]) : '';
    },
    // A wave from the corner through the winner's discs.
    finish(winner) {
      const discs = (isTheirs) => cells.filter((_, cell) => view.board[cell] && (view.board[cell] === winner) === isTheirs).map((el) => el.firstChild);
      dim(discs(false));
      return hop(discs(true), 40);
    },
    destroy() { root.replaceChildren(); },
  };
}
