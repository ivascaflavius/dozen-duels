// Reversi rules (SPEC 4.5). Cells run row by row from the top left.

import { pickOne } from '../../shell/rng.js';

export const SIZE = 8;
const SEATS = ['host', 'guest'];
export const other = (seat) => (seat === 'host' ? 'guest' : 'host');

// For each cell, the cells leading away from it in all eight directions.
const RAYS = Array.from({ length: SIZE * SIZE }, (_, cell) => {
  const rays = [];
  for (const [dx, dy] of [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]) {
    const ray = [];
    for (let x = (cell % SIZE) + dx, y = Math.floor(cell / SIZE) + dy; x >= 0 && x < SIZE && y >= 0 && y < SIZE; x += dx, y += dy) ray.push(y * SIZE + x);
    if (ray.length > 1) rays.push(ray);
  }
  return rays;
});

export function flips(board, cell, seat) {
  if (board[cell]) return [];
  const all = [];
  for (const ray of RAYS[cell]) {
    let n = 0;
    while (n < ray.length && board[ray[n]] && board[ray[n]] !== seat) n++;
    if (n && n < ray.length && board[ray[n]] === seat) for (let i = 0; i < n; i++) all.push(ray[i]);
  }
  return all;
}

export function openCells(board, seat) {
  const cells = [];
  for (let cell = 0; cell < board.length; cell++) if (!board[cell] && flips(board, cell, seat).length) cells.push(cell);
  return cells;
}

export function put(board, cell, seat) {
  const next = board.slice();
  next[cell] = seat;
  for (const c of flips(board, cell, seat)) next[c] = seat;
  return next;
}

// Who moves after `seat`: the other player, the same one if they can't, or
// null when neither can.
export const nextTurn = (board, seat) => (openCells(board, other(seat)).length ? other(seat) : openCells(board, seat).length ? seat : null);

export function createState({ starter }) {
  const board = Array(SIZE * SIZE).fill(null);
  board[28] = starter; board[35] = starter;
  board[27] = other(starter); board[36] = other(starter);
  return { starter, turn: starter, board, last: null, passed: null };
}

export const isValidState = (s) => !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter }));
export const activeSeats = (s) => (s.turn ? [s.turn] : []);
export const legalMoves = (s, seat) => (s.turn === seat ? openCells(s.board, seat).map((cell) => ({ type: 'disc', cell })) : []);
export const prepare = (s, seat, move) => ({ ...move, seat });

export function reduce(s, event) {
  const { type, seat, cell } = event || {};
  if (type !== 'disc' || !s.turn || s.turn !== seat || !Number.isInteger(cell) || s.board[cell] !== null || !flips(s.board, cell, seat).length) return s;
  const board = put(s.board, cell, seat);
  const turn = nextTurn(board, seat);
  return { ...s, board, last: cell, turn, passed: turn === seat ? other(seat) : null };
}

export const count = (board, seat) => board.filter((owner) => owner === seat).length;

export function result(s) {
  if (s.turn) return null;
  const [host, guest] = SEATS.map((seat) => count(s.board, seat));
  return { winner: host === guest ? 'draw' : host > guest ? 'host' : 'guest', detail: `${host}–${guest}` };
}

export const viewFor = (s, seat) => ({ ...s, seat });
export const timeoutMove = (s, seat, random) => pickOne(legalMoves(s, seat), random);
export const soundFor = () => 'place';

// Whether it's nearly over, going only by what both players can see.
export const isTense = (s) => !!s.turn && s.board.filter((owner) => !owner).length <= 8;
