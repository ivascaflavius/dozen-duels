import { h, piece } from '../../shell/dom.js';
import { hop } from '../../shell/finish.js';
import { T } from '../../text.js';
import { createThrowPanel } from '../../shell/hands.js';
import { RECAP_MS } from './rules.js';

const text = T.ticTacToe;

export function mount(root, { onMove, playSound, redraw = () => {} }) {
  let view = null;
  let info = null;
  let shownRound = null; // the last finished round already shown
  let recap = null; // timer while a finished round is on screen

  const head = h('p', { class: 'round' });
  const cells = Array.from({ length: 9 }, (_, cell) => h('button', { class: 'cell', type: 'button', onclick: () => { if (!recap) onMove({ type: 'mark', cell }); } }));
  const board = h('div', { class: 'ttt board' }, cells);
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  const panel = createThrowPanel({ onPick: (choice) => onMove({ type: 'throw', choice }), playSound, onDone: () => { draw(); redraw(); } });
  root.append(h('div', { class: 'ttt-area' }, head, board, panel.el, hint));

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

  const round = (n) => `${T.styles['tic-tac-toe'][view.mode].name} · ${text.round(n)}`;
  const showThrow = (on) => { board.classList.toggle('hidden', on); hint.classList.toggle('hidden', on); panel.el.classList.toggle('hidden', !on); };

  function draw() {
    const { lastRound } = view;
    if (view.throw) {
      const { picks, last, winner, attempt } = view.throw;
      panel.update({ title: text.throwTitle, throw: view.throw, last: last && { picks: last, winner }, key: `${attempt}:${winner}`, over: !!winner, seat: view.seat, names: info.names, canAct: info.canAct && view.phase === 'throw' && !!picks });
      if (panel.busy) { showThrow(true); return; }
    }
    showThrow(false);
    if (lastRound && lastRound.round > shownRound) {
      shownRound = lastRound.round;
      head.replaceChildren(round(lastRound.round), wins());
      drawBoard(lastRound);
      hint.textContent = lastRound.winner ? text.roundWon(info.names[lastRound.winner]) : text.roundDrawn;
      if (view.phase !== 'done') recap = setTimeout(() => { recap = null; draw(); }, RECAP_MS);
      return;
    }
    if (view.phase === 'done') { drawBoard(lastRound); return; }
    head.replaceChildren(round(view.round), wins());
    if (view.phase === 'throw') { showThrow(true); return; }
    drawBoard({ marks: view.marks, fading: view.fading, playable: info.canAct });
    if (view.placed === 0 && view.round === 3 && view.throw) hint.textContent = text.starts(info.names[view.throw.winner]);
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
    // The winning line, or if the last round was drawn, all of the winner's marks.
    finish(winner) {
      const { line, marks } = view.lastRound;
      return hop((line || marks[winner]).map((cell) => cells[cell].firstChild).filter(Boolean));
    },
    // The result of a throw is still being shown.
    get revealing() { return panel.busy; },
    destroy() { clearTimeout(recap); panel.destroy(); root.replaceChildren(); },
  };
}
