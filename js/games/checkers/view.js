import { h } from '../../shell/dom.js';
import { disc3d, king3d } from '../../shell/icons.js';
import { movePiece, cellAt } from '../../shell/touch.js';
import { T } from '../../text.js';
import { SIZE, ownerOf, isKing, movesFor, taken } from './rules.js';

const text = T.checkers;

export function mount(root, { onMove }) {
  let view = null;
  let moves = [];
  let flipped = false; // your own pieces are always at the bottom, except on a shared phone
  let dragged = false;
  const cellOf = (index) => (flipped ? 63 - index : index);
  const squares = Array.from({ length: SIZE * SIZE }, (_, index) => {
    const dark = (Math.floor(index / SIZE) + index) % 2 === 1;
    return dark ? h('button', { class: 'grid-cell dark', type: 'button', onclick: (e) => { if (e.detail === 0) input.tap(cellOf(index)); } }) : h('span', { class: 'grid-cell' });
  });
  const board = h('div', { class: 'grid-board checks board' }, squares);
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  root.append(h('div', { class: 'center-area' }, board, hint));

  const input = movePiece(board, {
    spotAt(e) { const index = cellAt(board, e, SIZE); return index === null ? null : cellOf(index); },
    moves: () => moves,
    onSelect: () => mark(),
    onDrag(cell, dx, dy) {
      const el = squares[cellOf(cell)];
      el.classList.toggle('held', dx !== null);
      if (el.firstChild) el.firstChild.style.translate = dx === null ? '' : `${dx}px ${dy}px`;
    },
    onMove(move, wasDragged) { dragged = wasDragged; onMove({ type: 'move', ...move }); },
  });

  function mark() {
    const forced = moves.length > 0 && taken(moves[0]) !== null;
    const targets = moves.filter((m) => m.from === input.from).map((m) => m.to);
    squares.forEach((el, index) => {
      const cell = cellOf(index);
      el.classList.toggle('chosen', cell === input.from);
      el.classList.toggle('must', forced && cell !== input.from && moves.some((m) => m.from === cell));
      el.classList.toggle('open', targets.includes(cell));
    });
  }

  return {
    update(next, { canAct, names, samePhone }) {
      const before = view;
      view = next;
      flipped = !samePhone && view.seat === 'guest';
      moves = canAct ? movesFor(view.board, view.seat, view.chain) : [];
      const moved = before && view.last && JSON.stringify(before.board) !== JSON.stringify(view.board);
      squares.forEach((el, index) => {
        const cell = cellOf(index);
        const man = view.board[cell];
        if (!before || before.board[cell] !== man) {
          el.replaceChildren(...(man ? [isKing(man) ? king3d(ownerOf(man)) : disc3d(ownerOf(man))] : []));
          if (moved && cell === view.last.to && !dragged) {
            const way = flipped ? -1 : 1;
            el.firstChild.classList.add('slid');
            el.firstChild.style.setProperty('--dx', way * ((view.last.from % SIZE) - (cell % SIZE)));
            el.firstChild.style.setProperty('--dy', way * (Math.floor(view.last.from / SIZE) - Math.floor(cell / SIZE)));
          }
        }
        el.classList.toggle('last', cell === view.last?.to || cell === view.last?.from);
        if (el.tagName === 'BUTTON') {
          el.disabled = !canAct;
          el.setAttribute('aria-label', text.square(`${'ABCDEFGH'[cell % SIZE]}${SIZE - Math.floor(cell / SIZE)}`, man && names[ownerOf(man)], isKing(man)));
        }
      });
      if (moved) dragged = false;
      // In the middle of a chain there's only one piece to move.
      input.select(canAct && view.chain !== null ? view.chain : null);
      mark();
      const forced = moves.length > 0 && taken(moves[0]) !== null;
      hint.textContent = !forced ? (view.mode === 'giveaway' && !view.winner ? text.giveaway : '') : view.chain !== null ? text.again : text.must;
    },
    destroy() { root.replaceChildren(); },
  };
}
