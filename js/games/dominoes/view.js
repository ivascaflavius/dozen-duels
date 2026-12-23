import { h, drawing } from '../../shell/dom.js';
import { labeled } from '../../shell/icons.js';
import { hop } from '../../shell/finish.js';
import { T } from '../../text.js';
import { TILES, plays, ends } from './rules.js';
import { layOut, frame } from './layout.js';

const text = T.dominoes;
const SPOTS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];

const spots = (n, x) => SPOTS[n].map(([dx, dy]) => `<circle cx="${x + dx * 0.25}" cy="${dy * 0.25}" r=".092"/>`).join('');
// Lying along x, centered on 0, near half on the left.
const bone = (near, far) => `<rect x="-.96" y="-.44" width="1.920" height=".94" rx=".14" class="bone-side"/><rect x="-.96" y="-.47" width="1.920" height=".9" rx=".14" class="bone-face"/><path d="M0-.36V.32" class="bone-split"/><g class="bone-pips">${spots(near, -0.48)}${spots(far, 0.48)}</g>`;
const upright = (tile) => drawing(`<svg viewBox="-.52 -1 1.040 2"><g transform="rotate(90)">${bone(...TILES[tile])}</g></svg>`, 'bone');

export function mount(root, { onMove }) {
  let view = null;
  let info = null;
  let chosen = null; // a tile that fits both ends, waiting for which
  const theirs = h('div', { class: 'their-tiles' });
  const table = h('div', { class: 'domino-table felt' });
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  const hand = h('div', { class: 'domino-hand inset' });
  const draw = h('button', { class: 'btn primary', type: 'button', onclick: () => onMove({ type: 'draw' }) });
  root.append(h('div', { class: 'dominoes' }, theirs, table, hint, hand, draw));

  const options = (tile) => (info.canAct ? plays([tile], view.line) : []);
  const go = (move) => { chosen = null; onMove(move); };

  function pick(tile) {
    const fits = options(tile);
    if (!fits.length) return;
    const open = ends(view.line);
    if (fits.length === 1 || open.left === open.right) { go(fits.at(-1)); return; }
    chosen = chosen === tile ? null : tile;
    drawAll();
  }

  // The line, plus where the chosen tile could go.
  function drawTable() {
    const placed = layOut(view.line, view.first);
    const ghosts = chosen === null ? [] : options(chosen).map(({ end }) => {
      const [x, y] = TILES[chosen];
      const at = ends(view.line)[end];
      const tile = end === 'left' ? { tile: chosen, a: y === at ? x : y, b: at } : { tile: chosen, a: at, b: x === at ? y : x };
      const line = end === 'left' ? [tile, ...view.line] : [...view.line, tile];
      return { end, ...layOut(line, view.first + (end === 'left' ? 1 : 0)).at(end === 'left' ? 0 : -1) };
    });
    if (!placed.length) { table.replaceChildren(h('p', { class: 'table-note' }, info.canAct ? text.first : '')); return; }
    const [x, y, w, height] = frame([...placed, ...ghosts]);
    // Never so close that a few tiles look huge.
    const width = Math.max(w + 0.6, 8);
    const tall = Math.max(height + 0.6, 4);
    const box = [x + w / 2 - width / 2, y + height / 2 - tall / 2, width, tall];
    const show = (t, attrs) => `<g transform="translate(${t.x} ${t.y}) rotate(${t.turn})" ${attrs}><g class="tip">${bone(t.near, t.far)}</g></g>`;
    const last = view.last?.type === 'tile' ? view.last.tile : null;
    const svg = drawing(`<svg viewBox="${box.join(' ')}">${placed.map((t) => show(t, t.tile === last ? 'class="last-bone"' : '')).join('')}${ghosts.map((t) => show(t, `class="ghost" data-end="${t.end}" tabindex="0" role="button" aria-label="${text.end[t.end]}"`)).join('')}</svg>`);
    svg.removeAttribute('aria-hidden');
    table.replaceChildren(svg);
  }

  // Anywhere on the table counts as the nearer of the two places.
  const nearest = (e) => [...table.querySelectorAll('.ghost')].map((el) => {
    const box = el.getBoundingClientRect();
    return { end: el.dataset.end, far: Math.hypot(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2) };
  }).sort((a, b) => a.far - b.far)[0];
  table.addEventListener('click', (e) => { const spot = nearest(e); if (spot) go({ type: 'tile', tile: chosen, end: spot.end }); });
  table.addEventListener('keydown', (e) => { const { end } = e.target.dataset || {}; if (end && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go({ type: 'tile', tile: chosen, end }); } });

  function message() {
    const { last, seat } = view;
    if (chosen !== null) return text.which;
    if (!last) return '';
    const parts = [last.type === 'draw' && !(last.seat === seat && last.passed !== seat) && text.drew(info.names[last.seat], last.count), last.passed && text.passed(info.names[last.passed])];
    return parts.filter(Boolean).join(' ');
  }

  function drawAll() {
    const rival = view.seat === 'host' ? 'guest' : 'host';
    const stuck = info.canAct && !plays(view.hand, view.line).length;
    theirs.replaceChildren(
      h('span', { class: 'their-count' }, text.counts(info.names[rival], view.counts[rival], view.stock)),
      h('span', { class: `backs${view.theirs ? ' shown' : ''}`, 'aria-hidden': String(!view.theirs) }, view.theirs ? view.theirs.map(upright) : Array.from({ length: view.counts[rival] }, () => h('i'))),
    );
    drawTable();
    hand.className = `domino-hand inset${view.hand.length > 16 ? ' tiny' : view.hand.length > 7 ? ' many' : ''}`;
    hand.replaceChildren(...view.hand.map((tile) => h('button', {
      class: `domino${tile === chosen ? ' chosen' : ''}${options(tile).length ? ' fits' : ''}`, type: 'button', disabled: !options(tile).length, 'data-tile': tile,
      'aria-label': text.tile(...TILES[tile]), 'aria-pressed': String(tile === chosen), onclick: () => pick(tile),
    }, upright(tile))));
    draw.replaceChildren(...labeled('add', text.draw(view.stock)));
    draw.classList.toggle('away', !stuck);
    draw.disabled = !stuck;
    hint.textContent = message();
  }

  return {
    update(next, nextInfo) {
      view = next;
      info = nextInfo;
      if (!info.canAct || !view.hand.includes(chosen)) chosen = null;
      drawAll();
    },
    // The whole line goes up one after another, from the last tile played.
    finish() {
      const line = [...table.querySelectorAll('.tip')];
      return hop(line.at(-1)?.parentNode.classList.contains('last-bone') ? line.reverse() : line, 90);
    },
    destroy() { root.replaceChildren(); },
  };
}
