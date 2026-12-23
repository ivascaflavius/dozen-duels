import { h, drawing } from '../../shell/dom.js';
import { disc3d } from '../../shell/icons.js';
import { movePiece } from '../../shell/touch.js';
import { hop, sweep } from '../../shell/finish.js';
import { T } from '../../text.js';
import { movesFor, pointsOf, inMill, canFly } from './rules.js';

const text = T.morris;
const REACH = 9; // how far from a point a finger may be, on a 100-wide board
// Clockwise from the top left corner, as in the rules. The rings are given by
// how far they are from the edge.
function layout(rings) {
  const points = rings.flatMap((edge) => {
    const far = 100 - edge;
    return [[edge, edge], [50, edge], [far, edge], [far, 50], [far, far], [50, far], [edge, far], [edge, 50]];
  });
  const [out, inn] = [rings[0], rings.at(-1)];
  const lines = `${rings.map((edge) => `<rect x="${edge}" y="${edge}" width="${100 - 2 * edge}" height="${100 - 2 * edge}" rx="1"/>`).join('')}<path d="M50 ${out}V${inn}M50 ${100 - inn}V${100 - out}M${out} 50H${inn}M${100 - inn} 50H${100 - out}"/>${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.900"/>`).join('')}`;
  return { points, drawing: `<svg viewBox="0 0 100 100">${lines}</svg>` };
}
const LAYOUTS = { 24: layout([8, 22, 36]), 16: layout([9, 30]) };

export function mount(root, { onMove }) {
  let view = null;
  let moves = [];
  let dragged = false;
  let spots = [];
  const tap = (p) => {
    const single = moves.find((m) => (m.type === 'put' && m.to === p) || (m.type === 'remove' && m.at === p));
    if (single) onMove(single);
    else input.tap(p);
  };
  let points = [];
  const board = h('div', { class: 'morris board' });
  const hands = { host: h('div', { class: 'reserve inset' }), guest: h('div', { class: 'reserve inset' }) };
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  root.append(h('div', { class: 'center-area' }, h('div', { class: 'reserves' }, hands.host, hands.guest), board, hint));

  // Which board it is only shows once there's something to draw.
  function lay(size) {
    if (points.length === size) return;
    spots = LAYOUTS[size].points;
    points = spots.map(([x, y], p) => h('button', { class: 'point', type: 'button', style: `left:${x}%;top:${y}%`, onclick: (e) => { if (e.detail === 0) tap(p); } }));
    board.replaceChildren(drawing(LAYOUTS[size].drawing), ...points);
  }

  function spotAt(e) {
    const box = board.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * 100;
    const y = ((e.clientY - box.top) / box.height) * 100;
    let best = null;
    let near = REACH;
    spots.forEach(([px, py], p) => { const far = Math.hypot(px - x, py - y); if (far < near) { near = far; best = p; } });
    return best;
  }
  const input = movePiece(board, {
    spotAt,
    moves: () => moves.filter((m) => m.type === 'slide'),
    onSelect: () => mark(),
    onDrag(p, dx, dy) {
      points[p].classList.toggle('held', dx !== null);
      if (points[p].firstChild) points[p].firstChild.style.translate = dx === null ? '' : `${dx}px ${dy}px`;
    },
    onMove(move, wasDragged) { dragged = wasDragged; onMove({ type: 'slide', ...move }); },
  });
  // Placing and removing are single taps, so they skip the piece mover.
  let pressed = null;
  board.addEventListener('pointerdown', (e) => { pressed = moves.length && moves[0].type !== 'slide' ? spotAt(e) : null; });
  board.addEventListener('pointerup', (e) => { if (pressed !== null && spotAt(e) === pressed) tap(pressed); pressed = null; });

  function mark() {
    const targets = moves.filter((m) => m.type === 'slide' && m.from === input.from).map((m) => m.to);
    points.forEach((el, p) => {
      el.classList.toggle('chosen', p === input.from);
      el.classList.toggle('open', targets.includes(p) || moves.some((m) => m.type === 'put' && m.to === p));
      el.classList.toggle('movable', moves.some((m) => m.type === 'slide' && m.from === p));
      el.classList.toggle('target', moves.some((m) => m.type === 'remove' && m.at === p));
    });
  }

  // They keep their room when they go, so the board stays where it is.
  const trays = () => hands.host.parentElement.classList.toggle('away', !view.hand.host && !view.hand.guest);

  function message(names) {
    if (!moves.length) return view.removing ? text.taking(names[view.turn]) : '';
    if (view.removing) return text.take;
    if (moves[0].type === 'put') return text.place(view.hand[view.seat]);
    return canFly(view.board, pointsOf(view.board, view.seat).length) ? text.fly : text.slide;
  }

  return {
    update(next, { canAct, names }) {
      const before = view;
      view = next;
      lay(view.board.length);
      moves = canAct ? movesFor(view) : [];
      const { last } = view;
      const isNew = before && JSON.stringify(before.board) !== JSON.stringify(view.board);
      points.forEach((el, p) => {
        const owner = view.board[p];
        if (!before || before.board[p] !== owner) {
          el.replaceChildren(...(owner ? [disc3d(owner)] : []));
          if (isNew && owner && last.type === 'slide' && !dragged) {
            el.firstChild.classList.add('slid');
            // In widths of the piece itself.
            el.firstChild.style.setProperty('--dx', (spots[last.from][0] - spots[p][0]) / 12);
            el.firstChild.style.setProperty('--dy', (spots[last.from][1] - spots[p][1]) / 12);
          } else if (isNew && owner && !dragged) el.firstChild.classList.add('placed');
        }
        el.classList.toggle('last', last?.to === p && !!owner);
        el.classList.toggle('milled', !!owner && inMill(view.board, p));
        el.disabled = !canAct;
        el.setAttribute('aria-label', text.point(p + 1, owner && names[owner]));
      });
      if (isNew) dragged = false;
      for (const [seat, el] of Object.entries(hands)) {
        el.setAttribute('aria-label', text.left(names[seat], view.hand[seat]));
        if (el.childElementCount !== view.hand[seat]) el.replaceChildren(...Array.from({ length: view.hand[seat] }, () => disc3d(seat)));
      }
      trays();
      input.select(null);
      mark();
      hint.textContent = message(names);
    },
    finish(winner) {
      const discs = (seat) => pointsOf(view.board, seat).map((p) => points[p].firstChild);
      return Math.max(sweep(discs(winner === 'host' ? 'guest' : 'host')), hop(discs(winner), 90));
    },
    destroy() { root.replaceChildren(); },
  };
}
