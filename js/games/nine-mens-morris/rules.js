// Nine Men's Morris rules (SPEC 4.4). Points 0 to 7 are the outer square
// clockwise from its top left corner, 8 to 15 the middle one, 16 to 23 the
// inner one. Odd points are the middles of sides, where the squares join.

import { pickOne } from '../../shell/rng.js';

export const MEN = 9;
export const QUIET_LIMIT = 50; // 25 moves each
const SEATS = ['host', 'guest'];
export const other = (seat) => (seat === 'host' ? 'guest' : 'host');

export const NEXT_TO = Array.from({ length: 24 }, (_, p) => {
  const ring = p - (p % 8);
  const i = p % 8;
  const list = [ring + ((i + 1) % 8), ring + ((i + 7) % 8)];
  if (i % 2 && p >= 8) list.push(p - 8);
  if (i % 2 && p < 16) list.push(p + 8);
  return list;
});
export const MILLS = [
  ...[0, 8, 16].flatMap((ring) => [0, 2, 4, 6].map((i) => [ring + i, ring + i + 1, ring + ((i + 2) % 8)])),
  ...[1, 3, 5, 7].map((i) => [i, i + 8, i + 16]),
];
const MILLS_AT = Array.from({ length: 24 }, (_, p) => MILLS.filter((mill) => mill.includes(p)));

export const inMill = (board, p) => MILLS_AT[p].some(([a, b, c]) => board[a] === board[p] && board[b] === board[p] && board[c] === board[p]);

export const pointsOf = (board, seat) => {
  const list = [];
  for (let p = 0; p < 24; p++) if (board[p] === seat) list.push(p);
  return list;
};

export function removable(board, rival) {
  const all = pointsOf(board, rival);
  const loose = all.filter((p) => !inMill(board, p));
  return loose.length ? loose : all;
}

// The part of the state that decides which moves exist: { board, hand, turn, removing }
export function movesFor({ board, hand, turn, removing }) {
  if (removing) return removable(board, other(turn)).map((at) => ({ type: 'remove', at }));
  const free = [];
  for (let p = 0; p < 24; p++) if (!board[p]) free.push(p);
  if (hand[turn]) return free.map((to) => ({ type: 'put', to }));
  const mine = pointsOf(board, turn);
  return mine.flatMap((from) => (mine.length === 3 ? free : NEXT_TO[from].filter((to) => !board[to])).map((to) => ({ type: 'slide', from, to })));
}

export function play({ board, hand, turn, removing }, move) {
  const next = board.slice();
  if (removing) {
    next[move.at] = null;
    return { board: next, hand, turn: other(turn), removing: false };
  }
  if (move.type === 'slide') next[move.from] = null;
  next[move.to] = turn;
  const left = move.type === 'put' ? { ...hand, [turn]: hand[turn] - 1 } : hand;
  const mill = inMill(next, move.to);
  return { board: next, hand: left, turn: mill ? turn : other(turn), removing: mill };
}

// The loser is always the one to move: too few pieces, or nowhere to go.
export function hasLost(s) {
  if (s.removing) return false;
  return s.hand[s.turn] + pointsOf(s.board, s.turn).length < 3 || !movesFor(s).length;
}

export const keyFor = ({ board, turn }) => turn[0] + board.map((owner) => (owner ? owner[0] : '-')).join('');

export function createState({ starter }) {
  return { starter, turn: starter, board: Array(24).fill(null), hand: { host: MEN, guest: MEN }, removing: false, last: null, quiet: 0, seen: [], winner: null };
}

export const isValidState = (s) => !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter }));
export const activeSeats = (s) => (s.winner ? [] : [s.turn]);
export const legalMoves = (s, seat) => (activeSeats(s).includes(seat) ? movesFor(s) : []);
export const prepare = (s, seat, move) => ({ ...move, seat });

export function reduce(s, event) {
  const { type, seat, from, to, at } = event || {};
  const move = legalMoves(s, seat).find((m) => m.type === type && m.from === from && m.to === to && m.at === at);
  if (!move) return s;
  const next = play(s, move);
  const quiet = type === 'slide' ? s.quiet + 1 : 0;
  const key = keyFor(next);
  const seen = type === 'slide' ? (next.removing ? s.seen : [...s.seen, key]) : [];
  const drawn = !next.removing && (quiet >= QUIET_LIMIT || seen.filter((k) => k === key).length >= 3);
  return { ...s, ...next, quiet, seen, last: move, winner: hasLost(next) ? other(next.turn) : drawn ? 'draw' : null };
}

export const result = (s) => (s.winner ? { winner: s.winner, detail: '' } : null);
export const viewFor = (s, seat) => ({ ...s, seat });
export const timeoutMove = (s, seat, random) => pickOne(legalMoves(s, seat), random);
export const soundFor = (s, event) => (event.type === 'remove' ? 'capture' : s.removing ? 'bank' : 'place');
