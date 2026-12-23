import { h, drawing } from '../../shell/dom.js';
import { hop, dim } from '../../shell/finish.js';
import { isAiming, onLeave } from '../../shell/touch.js';
import { T } from '../../text.js';
import { SIZE, LINE_COUNT, countPoints } from './rules.js';

const text = T.dotsAndBoxes;
const STEP = 22;
const EDGE = 6;
const REACH = 11; // how far from a line a finger may be, on a 100-wide board
const at = (n) => EDGE + n * STEP;

const ENDS = Array.from({ length: LINE_COUNT }, (_, line) => {
  if (line < 20) return [at(line % SIZE), at(Math.floor(line / SIZE)), at(line % SIZE + 1), at(Math.floor(line / SIZE))];
  const x = (line - 20) % (SIZE + 1);
  const y = Math.floor((line - 20) / (SIZE + 1));
  return [at(x), at(y), at(x), at(y + 1)];
});

const boxMark = (seat, x, y) => (seat === 'host'
  ? `<path d="M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8" stroke="var(--host)" stroke-width="3" stroke-linecap="round"/>`
  : `<circle cx="${x}" cy="${y}" r="4.500" fill="none" stroke="var(--guest)" stroke-width="3"/>`);

// A gold coin, which moves into the corner once the box is taken.
const coin = (x, y, isTaken) => `<g class="coin" transform="translate(${isTaken ? `${x + 6.5} ${y - 6.5}) scale(.5` : `${x} ${y}`})"><circle cy=".9" r="6.200" fill="#a8741a"/><circle r="6.200" fill="#f0b93a"/><circle r="4.800" fill="none" stroke="#fff0bd" stroke-width=".8"/><text y="2.700" text-anchor="middle">3</text></g>`;

const DOTS = Array.from({ length: (SIZE + 1) ** 2 }, (_, i) => `<circle cx="${at(i % (SIZE + 1))}" cy="${at(Math.floor(i / (SIZE + 1)))}" r="2.600" class="dot"/>`).join('');

export function mount(root, { onMove }) {
  let view = null;
  let canAct = false;
  let aimed = null;
  const board = h('div', { class: 'dots board', role: 'group', 'aria-label': T.games['dots-and-boxes'].name });
  const score = h('p', { class: 'pips big-pips' });
  root.append(h('div', { class: 'center-area' }, score, board));

  function draw() {
    const lines = ENDS.map(([x1, y1, x2, y2], line) => {
      const owner = view.lines[line];
      const kind = owner ? `drawn ${owner}${line === view.last ? ' last' : ''}` : line === aimed ? `aimed ${view.seat}` : 'free';
      const access = !owner && canAct ? `tabindex="0" role="button" aria-label="${text.line(line + 1)}"` : '';
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${kind}" data-line="${line}" ${access}/>`;
    }).join('');
    const boxes = view.boxes.map((owner, i) => {
      const x = at(i % SIZE);
      const y = at(Math.floor(i / SIZE));
      const gold = view.treasures?.includes(i) ? coin(x + STEP / 2, y + STEP / 2, !!owner) : '';
      if (!owner) return gold;
      return `<g class="taken ${owner}"><rect x="${x}" y="${y}" width="${STEP}" height="${STEP}" class="box ${owner}"/>${boxMark(owner, x + STEP / 2, y + STEP / 2)}${gold}</g>`;
    }).join('');
    board.replaceChildren(drawing(`<svg viewBox="0 0 100 100" fill="none">${boxes}${lines}${DOTS}</svg>`));
    board.firstChild.removeAttribute('aria-hidden');
  }

  // The nearest free line, if one is close enough.
  function lineAt(e) {
    const box = board.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 100;
    const y = ((e.clientY - box.top) / box.height) * 100;
    let best = null;
    let near = REACH;
    ENDS.forEach(([x1, y1, x2, y2], line) => {
      if (view.lines[line]) return;
      const far = Math.hypot(x - Math.max(x1, Math.min(x2, x)), y - Math.max(y1, Math.min(y2, y)));
      if (far < near) { near = far; best = line; }
    });
    return best;
  }
  const aim = (line) => { if (line !== aimed) { aimed = line; draw(); } };
  const play = (line) => { if (canAct && line !== null) onMove({ type: 'line', line }); };
  board.addEventListener('pointerdown', (e) => { if (canAct) { board.setPointerCapture(e.pointerId); aim(lineAt(e)); } });
  board.addEventListener('pointermove', (e) => { if (canAct && isAiming(board, e)) aim(lineAt(e)); });
  board.addEventListener('pointerup', () => { const line = aimed; aim(null); play(line); });
  board.addEventListener('pointercancel', () => aim(null));
  onLeave(board, () => aim(null));
  board.addEventListener('keydown', (e) => {
    const { line } = e.target.dataset || {};
    if (line !== undefined && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); play(Number(line)); }
  });

  return {
    update(next, info) {
      view = next;
      canAct = info.canAct;
      if (!canAct || view.lines[aimed]) aimed = null;
      score.textContent = text[view.mode ? 'points' : 'score'](countPoints(view, 'host'), countPoints(view, 'guest'));
      draw();
    },
    finish(winner) {
      dim([...board.querySelectorAll(`.taken:not(.${winner})`)]);
      return hop([...board.querySelectorAll(`.taken.${winner}`)], 80);
    },
    destroy() { root.replaceChildren(); },
  };
}
