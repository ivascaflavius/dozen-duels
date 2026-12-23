import { h } from '../../shell/dom.js';
import { labeled } from '../../shell/icons.js';
import { reducedMotion } from '../../shell/canvas.js';
import { isAiming, onLeave } from '../../shell/touch.js';
import { T } from '../../text.js';
import { boat } from './ships.js';
import { SIZE, FLEET, shipCells, fleetCells, randomLayout } from './rules.js';

const text = T.seaBattle;
const FIRE_MS = 1200; // after the last mark of a salvo, to take one back
const squareName = (cell) => `${'ABCDEFGH'[cell % SIZE]}${Math.floor(cell / SIZE) + 1}`;
const percent = (n) => `${(n / SIZE) * 100}%`;

function positionShip(el, { x, y, across }, length) {
  Object.assign(el.style, {
    left: percent(x), top: percent(y), width: percent(across ? length : 1), height: percent(across ? 1 : length),
  });
  if (el.dataset.across !== String(across)) {
    el.dataset.across = across;
    el.replaceChildren(boat(length, across));
  }
}

// The wooden frame, with its letters and numbers carved in.
const framed = (grid, small = false) => h('div', { class: `sea-board${small ? ' small' : ''}` },
  !small && [h('div', { class: 'ruler across', 'aria-hidden': 'true' }, [...'ABCDEFGH'].map((letter) => h('i', {}, letter))), h('div', { class: 'ruler down', 'aria-hidden': 'true' }, [...'12345678'].map((n) => h('i', {}, n)))], grid);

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
        screen?.stop?.();
        area.replaceChildren();
        screen = wanted === 'place' ? placement(area, onMove) : shooting(area, onMove);
      }
      screen.update(view, info);
    },
    finish: (winner) => screen?.finish?.(winner) || 0,
    destroy() { screen?.stop?.(); root.replaceChildren(); },
  };
}

// ---------------------------------------------------------------- placing
function placement(area, onMove) {
  let layout = randomLayout(Math.random);
  let canAct = false;
  const ships = FLEET.map((length, i) => h('button', { class: 'ship', type: 'button', 'aria-label': text.ship(length), onclick: (e) => { if (e.detail === 0) turn(i); } }));
  const grid = h('div', { class: 'sea mine placing' }, h('span', { class: 'peg-holes' }), ships);
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  const shuffle = h('button', { class: 'btn', type: 'button', onclick: () => { layout = randomLayout(Math.random); draw(); } }, labeled('shuffle', text.shuffle));
  const ready = h('button', { class: 'btn primary', type: 'button', onclick: () => onMove({ type: 'place', ships: layout }) }, labeled('check', text.ready));
  area.append(hint, framed(grid), h('div', { class: 'row' }, shuffle, ready));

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
    grid.addEventListener('pointermove', (e) => { if (open && isAiming(grid, e)) aim(squareAt(grid, e)); });
    grid.addEventListener('pointerup', () => { const cell = aimed; aim(null); if (open && cell !== null) onFire(cell); });
    grid.addEventListener('pointercancel', () => aim(null));
    onLeave(grid, () => aim(null));
  }

  // The ship on this square goes down, stern last.
  function sink(cell, delay) {
    const el = [...ships.children].find((ship) => ship.cells?.includes(cell));
    if (!el) return 0;
    const timing = { duration: 1300, delay, easing: 'ease-in', fill: 'forwards' };
    if (reducedMotion()) { el.animate([{ opacity: 1 }, { opacity: 0.2 }], timing); return delay + timing.duration; }
    el.classList.add('sinking');
    el.cells.forEach((c) => cells[c].classList.add('gone'));
    el.animate([{ transform: 'none', opacity: 1 }, { transform: 'rotate(10deg) translateY(4%)', opacity: 1, offset: 0.3 }, { transform: 'rotate(-16deg) translateY(16%) scale(.86)', opacity: 0.85, offset: 0.65 }, { transform: 'rotate(-26deg) translateY(35%) scale(.5)', opacity: 0 }], timing);
    const x = el.offsetLeft + el.offsetWidth / 2;
    const y = el.offsetTop + el.offsetHeight / 2;
    [0.35, 0.55, 0.75].forEach((from) => {
      const ring = h('i', { class: 'ripple', style: `left:${x}px;top:${y}px` });
      grid.append(ring);
      ring.animate([{ transform: 'scale(.3)', opacity: 0.9 }, { transform: 'scale(2.2)', opacity: 0 }], { duration: 800, delay: delay + from * timing.duration, easing: 'ease-out' });
    });
    return delay + timing.duration + 200;
  }

  return {
    grid,
    sink,
    draw({ shots, sunk, ships: known }, { playable = false, last = [], marked = [] } = {}) {
      open = playable;
      grid.classList.toggle('open', playable);
      const results = new Map(shots.map((s) => [s.cell, s.hit ? 'hit' : 'miss']));
      cells.forEach((el, cell) => {
        const state = results.get(cell) || 'open';
        el.className = `square ${state}${last.includes(cell) ? ' last' : ''}${marked.includes(cell) ? ' marked' : ''}`;
        el.style.setProperty('--nth', Math.max(0, last.indexOf(cell)));
        if (!onFire) return;
        el.disabled = !playable || state !== 'open';
        el.setAttribute('aria-label', text.square(squareName(cell), text.states[marked.includes(cell) ? 'marked' : state]));
      });
      ships.replaceChildren(...(known || sunk).map((ship) => {
        const el = h('span', { class: `ship${sunk.some((s) => s[0] === ship[0]) ? ' sunk' : ''}` });
        positionShip(el, shipShape(ship), ship.length);
        el.cells = ship;
        return el;
      }));
    },
  };
}

// One salvo as a row of pegs, one for each shot: empty, marked, hit or miss.
function pegRow(className) {
  const row = h('span', { class: `pegs ${className}`, role: 'img' });
  return {
    row,
    draw(states, label, fresh = false) {
      // Change only what's new, so a peg lands once.
      if (row.children.length !== states.length) row.replaceChildren(...states.map((_, i) => h('i', { style: `--nth:${i}` })));
      states.forEach((state, i) => { const name = `${state}${fresh ? ' fresh' : ''}`; if (row.children[i].className !== name) row.children[i].className = name; });
      row.setAttribute('aria-label', label);
    },
  };
}

function shooting(area, onMove) {
  // In Salvo, taps mark squares. The last mark fires them all, after a moment.
  let latest = null;
  let marked = [];
  let timer = null;
  const size = () => latest.view.size;
  function mark(cell) {
    if (marked.includes(cell)) marked = marked.filter((c) => c !== cell);
    else marked = [...marked.slice(size() === 1 ? 1 : 0), cell].slice(0, size());
    hold();
    draw();
  }
  function hold() {
    clearTimeout(timer);
    timer = null;
  }
  // Pausing holds fire too. The marks stay.
  function arm() {
    if (!latest.info.canAct || !marked.length || marked.length !== size()) hold();
    else timer ??= setTimeout(() => { timer = null; onMove({ type: 'salvo', cells: marked }); }, FIRE_MS);
  }
  const theirs = sea('theirs', (cell) => (latest.view.mode === 'salvo' ? mark(cell) : onMove({ type: 'shoot', cell })));
  const mine = sea('mine small');
  const hint = h('p', { class: 'hint', 'aria-live': 'polite' });
  const afloat = h('div', { class: 'afloat inset' });
  const myPegs = pegRow('');
  const theirPegs = pegRow('small');
  const tally = h('div', { class: 'tally', 'aria-live': 'polite' });
  const board = framed(theirs.grid);
  board.append(tally);
  let seen; // the last salvo shown, so a match picked up again doesn't replay it
  area.append(
    hint, myPegs.row, board,
    h('div', { class: 'sea-lower' },
      h('div', {}, h('p', { class: 'label' }, text.mine, theirPegs.row), framed(mine.grid, true)),
      h('div', {}, h('p', { class: 'label' }, text.left), afloat)),
  );

  function message(view) {
    const { last } = view;
    if (view.mode === 'salvo' && marked.length) return marked.length === size() ? text.aimed : text.mark(size() - marked.length);
    if (view.phase === 'done' && (last?.sunk?.length ?? last?.sunk)) return last.seat === view.seat ? text.allSunk : text.allLost;
    const isSalvo = view.mode === 'salvo';
    if (!last) return view.turn !== view.seat ? '' : isSalvo ? text.mark(size()) : text.aim;
    if (isSalvo) return view.turn === view.seat ? text.mark(size()) : '';
    if (last.seat === view.seat) return last.sunk ? text.sunk(last.sunk) : last.hit ? text.hit : text.miss;
    return last.sunk ? text.theySank(last.sunk) : last.hit ? text.theyHit : text.theyMissed;
  }

  // Each side's last salvo stays up by the sea it was fired at.
  function drawSalvos(view) {
    const { last, previous, seat, turn } = view;
    const salvoBy = (mineToo) => [last, previous].find((salvo) => salvo && (salvo.seat === seat) === mineToo);
    const landed = (salvo, { shots }) => salvo.cells.map((cell) => (shots.find((s) => s.cell === cell).hit ? 'hit' : 'miss'));
    const [ours, reply] = [salvoBy(true), salvoBy(false)];
    if (marked.length || !ours) {
      const shots = turn === seat ? size() : 0;
      myPegs.draw(Array.from({ length: shots }, (_, i) => (i < marked.length ? 'marked' : 'empty')), text.mark(shots - marked.length));
    } else myPegs.draw(landed(ours, view.theirs), text.salvo(ours.hits, ours.sunk), last === ours);
    theirPegs.draw(reply ? landed(reply, view.mine) : [], reply ? text.theirSalvo(reply.hits, reply.sunk) : '', last === reply);

    const key = last ? `${last.seat} ${last.cells}` : '';
    // The last salvo of all has a sinking ship to show instead.
    if (seen !== undefined && key !== seen && last === ours && !view.winner) {
      const { hits, sunk, cells } = ours;
      tally.replaceChildren(h('span', { class: hits ? '' : 'missed', style: `--shots:${cells.length}` },
        h('b', {}, text.salvo(hits, [])), sunk.length > 0 && h('small', {}, text.shipsSunk(sunk.length))));
    } else if (key !== seen && last?.seat !== seat) tally.replaceChildren();
    seen = key;
  }

  function draw() {
    const { view, info } = latest;
    const { last, seat } = view;
    const cells = last ? last.cells || [last.cell] : [];
    if (view.turn !== seat) marked = [];
    area.classList.toggle('salvo', view.mode === 'salvo');
    if (view.mode === 'salvo') { arm(); drawSalvos(view); }
    theirs.draw(view.theirs, { playable: info.canAct, last: last?.seat === seat ? cells : [], marked });
    mine.draw(view.mine, { last: last && last.seat !== seat ? cells : [] });
    theirs.grid.classList.toggle('firing', timer !== null);
    // The whole fleet, with a dark shape where a ship has gone down.
    const left = [...view.theirs.afloat];
    afloat.replaceChildren(...FLEET.map((n) => {
      const at = left.indexOf(n);
      if (at < 0) return h('span', { class: 'mini gone', 'aria-hidden': 'true' }, boat(n));
      left.splice(at, 1);
      return h('span', { class: 'mini', role: 'img', 'aria-label': text.ship(n) }, boat(n));
    }));
    hint.textContent = message(view);
  }

  return {
    kind: 'shoot',
    update(view, info) { latest = { view, info }; draw(); },
    stop: hold,
    // The last ship sinks, in whichever sea it was.
    finish(winner) {
      const { last } = latest.view;
      const { shots, sunk } = latest.view[winner === latest.view.seat ? 'theirs' : 'mine'];
      const hits = shots.filter(({ hit }) => hit).map(({ cell }) => cell);
      const cell = (last.cells || [last.cell]).findLast((c) => hits.includes(c) && sunk.some((ship) => ship.includes(c)));
      return (winner === latest.view.seat ? theirs : mine).sink(cell, last.cells ? 400 : 0);
    },
    // Out of time: what's marked still goes, with the rest at random.
    lateMove() {
      if (latest?.view.mode !== 'salvo' || !latest.info.canAct) return null;
      const tried = new Set([...latest.view.theirs.shots.map((s) => s.cell), ...marked]);
      const free = Array.from({ length: SIZE * SIZE }, (_, cell) => cell).filter((cell) => !tried.has(cell)).sort(() => Math.random() - 0.5);
      return { type: 'salvo', cells: [...marked, ...free].slice(0, size()) };
    },
  };
}
