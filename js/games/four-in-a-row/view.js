import { h } from '../../shell/dom.js';
import { disc3d, sign } from '../../shell/icons.js';
import { hop } from '../../shell/finish.js';
import { isAiming, onLeave } from '../../shell/touch.js';
import { T } from '../../text.js';
import { COLS, ROWS, MOVE_LIMIT, landing, canPop } from './rules.js';

const text = T.fourInARow;

export function mount(root, { onMove }) {
  let view = null;
  let canAct = false;
  let aimed = null;
  const drop = (col) => { if (canAct && landing(view.board, col) >= 0) onMove({ type: 'drop', col }); };
  // One button per column: they show the preview, and work from a keyboard.
  const tops = Array.from({ length: COLS }, (_, col) => h('button', { class: 'four-top', type: 'button', 'aria-label': text.column(col + 1), onclick: (e) => { if (e.detail === 0) drop(col); } }));
  const cells = Array.from({ length: COLS * ROWS }, () => h('span', { class: 'four-cell' }));
  const area = h('div', { class: 'four' }, h('div', { class: 'four-tops' }, tops), h('div', { class: 'four-board board' }, cells));
  // Pop Out: an arrow under each of your own discs in the bottom row.
  const arrows = Array.from({ length: COLS }, (_, col) => h('button', { class: 'four-pop', type: 'button', 'aria-label': text.pop(col + 1), onclick: () => { if (canAct && canPop(view.board, view.seat, col)) onMove({ type: 'pop', col }); } }, sign('countdown')));
  const pops = h('div', { class: 'four-pops' }, arrows);
  const note = h('p', { class: 'hint' });
  root.append(h('div', { class: 'center-area' }, area, pops, note));

  function aim(col) {
    if (aimed === col) return;
    if (aimed !== null) tops[aimed].replaceChildren();
    cells.forEach((el, i) => el.classList.toggle('aimed', col !== null && i % COLS === col));
    aimed = col;
    if (col !== null) tops[col].replaceChildren(disc3d(view.seat));
  }
  const columnAt = (e) => {
    const box = area.getBoundingClientRect();
    const col = Math.floor(((e.clientX - box.left) / box.width) * COLS);
    const inside = e.clientY > box.top - 30 && e.clientY < box.bottom + 30;
    return inside && col >= 0 && col < COLS && landing(view.board, col) >= 0 ? col : null;
  };
  area.addEventListener('pointerdown', (e) => { if (canAct) { area.setPointerCapture(e.pointerId); aim(columnAt(e)); } });
  area.addEventListener('pointermove', (e) => { if (canAct && isAiming(area, e)) aim(columnAt(e)); });
  area.addEventListener('pointerup', () => { const col = aimed; aim(null); if (col !== null) drop(col); });
  area.addEventListener('pointercancel', () => aim(null));
  onLeave(area, () => aim(null));

  return {
    update(next, info) {
      const first = !view;
      const before = view?.board;
      view = next;
      canAct = info.canAct;
      if (!canAct) aim(null);
      area.classList.toggle('open', canAct);
      tops.forEach((el, col) => { el.disabled = !canAct || landing(view.board, col) < 0; });
      const isPopOut = view.mode === 'popout';
      const popped = isPopOut && !first && view.board !== before ? view.popped : null;
      pops.hidden = !isPopOut;
      note.hidden = !isPopOut;
      note.textContent = isPopOut && !view.winner && MOVE_LIMIT - view.moves <= 10 ? text.movesLeft(MOVE_LIMIT - view.moves) : '';
      arrows.forEach((el, col) => {
        const can = canAct && canPop(view.board, view.seat, col);
        el.disabled = !can;
        el.classList.toggle('can', can);
        el.querySelector('.disc')?.remove();
        if (col === popped) { const gone = disc3d(before[(ROWS - 1) * COLS + col]); gone.classList.add('popped'); el.append(gone); }
      });
      if (popped !== null) cells.forEach((el, i) => { if (i % COLS === popped) el.replaceChildren(); });
      cells.forEach((el, i) => {
        const owner = view.board[i];
        if (owner && !el.firstChild) {
          const disc = disc3d(owner);
          if (!first) { disc.classList.add('falling'); disc.style.setProperty('--rows', i % COLS === popped ? 1 : Math.floor(i / COLS) + 1); }
          el.append(disc);
        }
        el.classList.toggle('last', i === view.last && !view.line);
        el.classList.toggle('won', !!view.line?.includes(i));
      });
    },
    finish: () => hop((view.line || []).map((cell) => cells[cell].firstChild)),
    destroy() { root.replaceChildren(); },
  };
}
