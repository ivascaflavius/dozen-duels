import { h } from '../../shell/dom.js';
import { labeled } from '../../shell/icons.js';
import { T } from '../../text.js';
import { SIZE, FLEET, shipCells, fleetCells, randomLayout } from './rules.js';

const text = T.seaBattle;
const squareName = (cell) => `${'ABCDEFGH'[cell % SIZE]}${Math.floor(cell / SIZE) + 1}`;
const percent = (n) => `${(n / SIZE) * 100}%`;

function positionShip(el, { x, y, across }, length) {
  Object.assign(el.style, {
    left: percent(x), top: percent(y), width: percent(across ? length : 1), height: percent(across ? 1 : length),
  });
}

const shipShape = (cells) => ({ x: cells[0] % SIZE, y: Math.floor(cells[0] / SIZE), across: cells.length < 2 || cells[1] === cells[0] + 1 });

// The square under a finger, or null outside the grid.
function squareAt(grid, event) {
  const box = grid.getBoundingClientRect();
  const x = Math.floor(((event.clientX - box.left) / box.width) * SIZE);
  const y = Math.floor(((event.clientY - box.top) / box.height) * SIZE);
  return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? { x, y, cell: y * SIZE + x } : null;
}

export function mount(root, { onMove }) {
  const area = h('div', { class: 'sea-area' });
  root.append(area);
  let screen = null;

  return {
    update(view, info) {
      const wanted = view.phase === 'place' ? 'place' : 'shoot';
      if (screen?.kind !== wanted) {
        area.replaceChildren();
        screen = wanted === 'place' ? placement(area, onMove) : shooting(area, onMove);
      }
      screen.update(view, info);
    },
    destroy() { root.replaceChildren(); },
  };
}

// ---------------------------------------------------------------- placing
function placement(area, onMove) {
  let layout = randomLayout(Math.random);
  let canAct = false;
  const ships = FLEET.map((length, i) => h('button', { class: 'ship', type: 'button', 'aria-label': text.ship(length), onclick: (e) => { if (e.detail === 0) turn(i); } }));
  const grid = h('div', { class: 'sea mine placing' }, ships);
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  const shuffle = h('button', { class: 'btn', type: 'button', onclick: () => { layout = randomLayout(Math.random); draw(); } }, labeled('shuffle', text.shuffle));
  const ready = h('button', { class: 'btn primary', type: 'button', onclick: () => onMove({ type: 'place', ships: layout }) }, labeled('check', text.ready));
  area.append(hint, grid, h('div', { class: 'row' }, shuffle, ready));

  const withShip = (i, ship) => layout.map((old, j) => (j === i ? ship : old));
  const draw = () => layout.forEach((ship, i) => positionShip(ships[i], ship, FLEET[i]));

  // Turns a ship, sliding it to the nearest place it fits.
  function turn(i) {
    if (!canAct) return;
    const { x, y, across } = layout[i];
    const options = [];
    for (let ny = 0; ny < SIZE; ny++) {
      for (let nx = 0; nx < SIZE; nx++) {
        const ship = { x: nx, y: ny, across: !across };
        if (shipCells(ship, FLEET[i])) options.push({ ship, far: Math.abs(nx - x) + Math.abs(ny - y) });
      }
    }
    const found = options.sort((a, b) => a.far - b.far).find(({ ship }) => fleetCells(withShip(i, ship)));
    if (found) layout = withShip(i, found.ship);
    draw();
  }

  ships.forEach((el, i) => {
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      const at = squareAt(grid, e);
      if (!canAct || !at) return;
      el.setPointerCapture(e.pointerId);
      drag = { dx: at.x - layout[i].x, dy: at.y - layout[i].y, from: at.cell, moved: false, to: layout[i] };
      el.classList.add('held');
    });
    el.addEventListener('pointermove', (e) => {
      const at = drag && squareAt(grid, e);
      if (!at || (at.cell === drag.from && !drag.moved)) return;
      drag.moved = true;
      const { across } = layout[i];
      const limit = (n, along) => Math.max(0, Math.min(SIZE - (along ? FLEET[i] : 1), n));
      drag.to = { x: limit(at.x - drag.dx, across), y: limit(at.y - drag.dy, !across), across };
      positionShip(el, drag.to, FLEET[i]);
      el.classList.toggle('bad', !fleetCells(withShip(i, drag.to)));
    });
    const drop = (keep) => {
      if (!drag) return;
      if (keep && !drag.moved) turn(i);
      else if (keep && fleetCells(withShip(i, drag.to))) layout = withShip(i, drag.to);
      drag = null;
      el.classList.remove('held', 'bad');
      draw();
    };
    el.addEventListener('pointerup', () => drop(true));
    el.addEventListener('pointercancel', () => drop(false));
  });
  draw();

  return {
    kind: 'place',
    update(view, info) {
      const done = view.ready[view.seat];
      canAct = info.canAct && !done;
      if (done && view.mine.ships) layout = view.mine.ships.map(shipShape);
      shuffle.disabled = !canAct;
      ready.disabled = !canAct;
      hint.textContent = done ? text.placed : text.place;
      draw();
    },
  };
}

// ---------------------------------------------------------------- shooting
function sea(className, onFire) {
  let open = false;
  let aimed = null;
  const cells = Array.from({ length: SIZE * SIZE }, (_, cell) => (onFire
    ? h('button', { class: 'square', type: 'button', onclick: (e) => { if (e.detail === 0 && open) onFire(cell); } })
    : h('span', { class: 'square' })));
  const ships = h('div', { class: 'ships' });
  const grid = h('div', { class: `sea ${className}` }, ships, cells);

  if (onFire) {
    // Slide to adjust; the shot goes when the finger lifts.
    const aim = (at) => {
      if (aimed !== null) cells[aimed].classList.remove('aimed');
      aimed = at && !cells[at.cell].disabled ? at.cell : null;
      if (aimed !== null) cells[aimed].classList.add('aimed');
    };
    grid.addEventListener('pointerdown', (e) => { if (open) { grid.setPointerCapture(e.pointerId); aim(squareAt(grid, e)); } });
    grid.addEventListener('pointermove', (e) => { if (open && grid.hasPointerCapture(e.pointerId)) aim(squareAt(grid, e)); });
    grid.addEventListener('pointerup', () => { const cell = aimed; aim(null); if (open && cell !== null) onFire(cell); });
    grid.addEventListener('pointercancel', () => aim(null));
  }

  return {
    grid,
    draw({ shots, sunk, ships: known }, { playable = false, last = null } = {}) {
      open = playable;
      grid.classList.toggle('open', playable);
      const results = new Map(shots.map((s) => [s.cell, s.hit ? 'hit' : 'miss']));
      cells.forEach((el, cell) => {
        const state = results.get(cell) || 'open';
        el.className = `square ${state}${cell === last ? ' last' : ''}`;
        if (!onFire) return;
        el.disabled = !playable || state !== 'open';
        el.setAttribute('aria-label', text.square(squareName(cell), text.states[state]));
      });
      ships.replaceChildren(...(known || sunk).map((ship) => {
        const el = h('span', { class: `ship${sunk.some((s) => s[0] === ship[0]) ? ' sunk' : ''}` });
        positionShip(el, shipShape(ship), ship.length);
        return el;
      }));
    },
  };
}

function shooting(area, onMove) {
  const theirs = sea('theirs', (cell) => onMove({ type: 'shoot', cell }));
  const mine = sea('mine small');
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  const afloat = h('div', { class: 'afloat' });
  area.append(
    hint, theirs.grid,
    h('div', { class: 'sea-lower' },
      h('div', {}, h('p', { class: 'label' }, text.mine), mine.grid),
      h('div', {}, h('p', { class: 'label' }, text.left), afloat)),
  );

  function message(view) {
    const { last } = view;
    if (!last) return view.turn === view.seat ? text.aim : '';
    if (last.seat === view.seat) return last.sunk ? text.sunk(last.sunk) : last.hit ? text.hit : text.miss;
    return last.sunk ? text.theySank(last.sunk) : last.hit ? text.theyHit : text.theyMissed;
  }

  return {
    kind: 'shoot',
    update(view, info) {
      const { last, seat } = view;
      theirs.draw(view.theirs, { playable: info.canAct, last: last?.seat === seat ? last.cell : null });
      mine.draw(view.mine, { last: last && last.seat !== seat ? last.cell : null });
      afloat.replaceChildren(...view.theirs.afloat.map((n) => h('span', { class: 'mini', role: 'img', 'aria-label': text.ship(n) }, Array.from({ length: n }, () => h('i')))));
      hint.textContent = message(view);
    },
  };
}
