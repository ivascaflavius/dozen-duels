import { h, piece, drawing } from '../../shell/dom.js';
import { T } from '../../text.js';
import { PICKS } from '../../shell/throw.js';

const text = T.ticTacToe;
const RECAP_MS = 1700;
const HANDS = { rock: '✊', paper: '✋', scissors: '✌️' };

export function mount(root, { onMove }) {
  let view = null;
  let info = null;
  let shownRound = null; // the last finished round already shown
  let recap = null; // timer while a finished round is on screen

  const head = h('p', { class: 'round' });
  const cells = Array.from({ length: 9 }, (_, cell) => h('button', { class: 'cell', type: 'button', onclick: () => { if (!recap) onMove({ type: 'mark', cell }); } }));
  const board = h('div', { class: 'ttt board' }, cells);
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  const throwPanel = h('div', { class: 'throw' });
  root.append(h('div', { class: 'ttt-area' }, head, board, throwPanel, hint));

  function drawBoard({ marks, line = null, fading = null, playable = false }) {
    cells.forEach((el, cell) => {
      const owner = ['host', 'guest'].find((seat) => marks[seat].includes(cell)) || '';
      if (el.dataset.owner !== owner) {
        el.dataset.owner = owner;
        el.replaceChildren(...(owner ? [piece(owner)] : []));
      }
      el.classList.toggle('fading', cell === fading);
      el.classList.toggle('won', !!line?.includes(cell));
      el.disabled = !playable || !!owner;
      el.setAttribute('aria-label', text.square(cell + 1, owner && info.names[owner]));
    });
  }

  const wins = () => h('span', { class: 'pips' }, `${view.wins.host} – ${view.wins.guest}`);

  function throwMessage() {
    const { last } = view.throw;
    return text.threw(info.names.host, text.picks[last.host], info.names.guest, text.picks[last.guest], info.names[view.throw.winner]);
  }

  function draw() {
    const { lastRound } = view;
    if (lastRound && lastRound.round > shownRound) {
      shownRound = lastRound.round;
      head.replaceChildren(text.round(lastRound.round), wins());
      drawBoard(lastRound);
      throwPanel.replaceChildren();
      hint.textContent = lastRound.winner ? text.roundWon(info.names[lastRound.winner]) : text.roundDrawn;
      if (view.phase !== 'done') recap = setTimeout(() => { recap = null; draw(); }, RECAP_MS);
      return;
    }
    if (view.phase === 'done') { drawBoard(lastRound); return; }
    head.replaceChildren(text.round(view.round), wins());
    const throwing = view.phase === 'throw';
    board.classList.toggle('hidden', throwing);
    throwPanel.replaceChildren();
    if (throwing) {
      const mine = view.throw.picks[view.seat];
      throwPanel.append(
        h('p', { class: 'throw-title' }, text.throwTitle),
        h('div', { class: 'hands' }, PICKS.map((choice) => h('button', {
          class: `hand${mine === choice ? ' chosen' : ''}`, type: 'button', disabled: !info.canAct, onclick: () => onMove({ type: 'throw', choice }),
        }, drawing(HANDS[choice]), text.picks[choice]))),
      );
      hint.textContent = mine ? text.picked : view.throw.attempt > 1 ? text.throwAgain : '';
      return;
    }
    drawBoard({ marks: view.marks, fading: view.fading, playable: info.canAct });
    if (view.placed === 0 && view.round === 3 && view.throw) hint.textContent = throwMessage();
    else if (view.placed === 0 && view.tossed) hint.textContent = text.tossed(info.names[view.turn]);
    else hint.textContent = view.fading !== null ? text.fading : '';
  }

  return {
    update(nextView, nextInfo) {
      view = nextView;
      info = nextInfo;
      shownRound ??= view.lastRound ? view.lastRound.round : 0;
      if (!recap) draw();
    },
    destroy() { clearTimeout(recap); root.replaceChildren(); },
  };
}
