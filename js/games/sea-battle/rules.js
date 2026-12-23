// Sea Battle rules (SPEC 4.10). Cells are numbered 0 to 63, row by row. In
// Salvo, a turn is one shot for each ship still afloat, all fired together.

import { pickOne } from '../../shell/rng.js';

export const SIZE = 8;
export const FLEET = [4, 3, 3, 2];
const SEATS = ['host', 'guest'];
const other = (seat) => (seat === 'host' ? 'guest' : 'host');
const isInt = (n, max) => Number.isInteger(n) && n >= 0 && n < max;

export function createState({ starter, options = {} }) {
  return { ...(options.mode === 'salvo' && { mode: 'salvo' }), starter, phase: 'place', turn: null, ships: { host: null, guest: null }, shots: { host: [], guest: [] }, last: null, winner: null };
}

export function isValidState(s) {
  return !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter, options: { mode: s.mode } }));
}

// { x, y, across } -> the cells covered, or null if it leaves the board.
export function shipCells({ x, y, across }, length) {
  if (!isInt(x, SIZE) || !isInt(y, SIZE) || (across ? x : y) + length > SIZE) return null;
  return Array.from({ length }, (_, i) => (across ? y * SIZE + x + i : (y + i) * SIZE + x));
}

// Four { x, y, across }, in FLEET order -> lists of cells, or null if illegal.
export function fleetCells(layout) {
  if (!Array.isArray(layout) || layout.length !== FLEET.length) return null;
  const fleet = layout.map((ship, i) => (ship && typeof ship === 'object' ? shipCells(ship, FLEET[i]) : null));
  if (fleet.includes(null)) return null;
  const all = fleet.flat();
  return new Set(all).size === all.length ? fleet : null;
}

export function randomLayout(random) {
  for (;;) {
    const layout = FLEET.map((length) => {
      const across = random() < 0.5;
      const along = Math.floor(random() * (SIZE - length + 1));
      const side = Math.floor(random() * SIZE);
      return across ? { x: along, y: side, across } : { x: side, y: along, across };
    });
    if (fleetCells(layout)) return layout;
  }
}

export function activeSeats(s) {
  if (s.phase === 'place') return [s.starter, other(s.starter)].filter((seat) => !s.ships[seat]);
  return s.phase === 'shoot' ? [s.turn] : [];
}

// Placing has too many possibilities to list, so it offers one example.
export function legalMoves(s, seat, random = Math.random) {
  if (!activeSeats(s).includes(seat)) return [];
  if (s.phase === 'place') return [{ type: 'place', ships: randomLayout(random) }];
  const free = Array.from({ length: SIZE * SIZE }, (_, cell) => cell).filter((cell) => !s.shots[seat].includes(cell));
  if (s.mode !== 'salvo') return free.map((cell) => ({ type: 'shoot', cell }));
  return [{ type: 'salvo', cells: pickSome(free, salvoSize(s, seat), random) }]; // just one example here too
}

const pickSome = (list, n, random) => {
  const rest = [...list];
  return Array.from({ length: Math.min(n, rest.length) }, () => rest.splice(Math.floor(random() * rest.length), 1)[0]);
};
// How many shots a player has this turn. The very first salvo is a small one,
// or going first would win about two games in three.
const OPENING = 2;
const salvoSize = (s, seat) => (!s.last ? OPENING : Math.min(s.ships[seat].filter((ship) => !isSunk(ship, s.shots[other(seat)])).length, SIZE * SIZE - s.shots[seat].length));

function fireAll(s, seat, cells) {
  if (!Array.isArray(cells) || cells.length !== salvoSize(s, seat) || new Set(cells).size !== cells.length) return s;
  if (!cells.every((cell) => isInt(cell, SIZE * SIZE) && !s.shots[seat].includes(cell))) return s;
  const target = s.ships[other(seat)];
  const shots = { ...s.shots, [seat]: [...s.shots[seat], ...cells] };
  const down = (list) => target.filter((ship) => isSunk(ship, list));
  const sunk = down(shots[seat]).filter((ship) => !down(s.shots[seat]).includes(ship)).map((ship) => ship.length);
  const next = { ...s, shots, previous: s.last, last: { seat, cells: [...cells], hits: cells.filter((cell) => target.some((ship) => ship.includes(cell))).length, sunk } };
  return down(shots[seat]).length === target.length ? { ...next, phase: 'done', turn: null, winner: seat } : { ...next, turn: other(seat) };
}

export const prepare = (s, seat, move) => ({ ...move, seat });

const isSunk = (ship, shots) => ship.every((cell) => shots.includes(cell));

export function reduce(s, event) {
  const { type, seat } = event || {};
  if (!activeSeats(s).includes(seat)) return s;
  if (type === 'place' && s.phase === 'place') {
    const fleet = fleetCells(event.ships);
    if (!fleet) return s;
    const ships = { ...s.ships, [seat]: fleet };
    return ships.host && ships.guest ? { ...s, ships, phase: 'shoot', turn: s.starter } : { ...s, ships };
  }
  if (s.mode === 'salvo') return type === 'salvo' && s.phase === 'shoot' ? fireAll(s, seat, event.cells) : s;
  if (type !== 'shoot' || s.phase !== 'shoot' || !isInt(event.cell, SIZE * SIZE) || s.shots[seat].includes(event.cell)) return s;
  const target = s.ships[other(seat)];
  const mine = [...s.shots[seat], event.cell];
  const ship = target.find((cells) => cells.includes(event.cell));
  const next = {
    ...s,
    shots: { ...s.shots, [seat]: mine },
    last: { seat, cell: event.cell, hit: !!ship, sunk: ship && isSunk(ship, mine) ? ship.length : 0 },
  };
  if (!ship) return { ...next, turn: other(seat) };
  return target.every((cells) => isSunk(cells, mine)) ? { ...next, phase: 'done', turn: null, winner: seat } : next;
}

export const result = (s) => (s.winner ? { winner: s.winner, detail: '' } : null);

// One side's sea as the other side knows it.
function seaFrom(ships, shots, reveal) {
  const fleet = ships || [];
  const sunk = fleet.filter((cells) => isSunk(cells, shots));
  return {
    shots: shots.map((cell) => ({ cell, hit: fleet.some((cells) => cells.includes(cell)) })),
    sunk,
    afloat: fleet.filter((cells) => !sunk.includes(cells)).map((cells) => cells.length),
    ships: reveal ? ships : null,
  };
}

export function viewFor(s, seat) {
  const them = other(seat);
  return {
    seat,
    ...(s.mode && { mode: s.mode, previous: s.previous || null, size: s.phase === 'shoot' ? salvoSize(s, seat) : 0 }),
    phase: s.phase,
    turn: s.turn,
    last: s.last,
    winner: s.winner,
    ready: { host: !!s.ships.host, guest: !!s.ships.guest },
    mine: seaFrom(s.ships[seat], s.shots[them], true),
    // During placement even the number of ships afloat would say something.
    theirs: seaFrom(s.phase === 'place' ? null : s.ships[them], s.shots[seat], s.phase === 'done'),
  };
}

export const decisionSeconds = (s) => (s.phase === 'place' ? 60 : s.mode === 'salvo' ? 45 : 30);
// Time to see how a whole salvo went.
const isSalvo = (s) => s.mode === 'salvo' && s.phase === 'shoot' && !!s.last;
export const passDelay = (s) => (isSalvo(s) ? 3200 : 1500);
export const computerPause = (s) => (isSalvo(s) ? 2200 : 700);

export const timeoutMove = (s, seat, random) => pickOne(legalMoves(s, seat, random), random);
export const soundFor = (s, event) => (event.type === 'place' ? 'place' : (event.type === 'salvo' ? s.last.sunk.length : s.last.sunk) ? 'sunk' : s.last.hit || s.last.hits ? 'hit' : 'splash');

// Whether it's nearly over, going only by what both players can see.
export const isTense = (s) => s.phase === 'shoot' && SEATS.some((seat) => s.ships[seat].filter((ship) => !isSunk(ship, s.shots[other(seat)])).length === 1);
