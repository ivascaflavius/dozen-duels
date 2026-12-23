// Nine Men's Morris rules (SPEC 4.4). Points 0 to 7 are the outer square
// clockwise from its top left corner, 8 to 15 the middle one, 16 to 23 the
// inner one. Odd points are the middles of sides, where the squares join.
// Five Men's leaves out the inner square, so its board has 16 points. (With
// six pieces each on it, good players only block each other.)

import { pickOne } from '../../shell/rng.js';

const MEN = 9;
const FIVE = { men: 5, points: 16 };
export const QUIET_LIMIT = 50; // 25 moves each
const SEATS = ['host', 'guest'];
export const other = (seat) => (seat === 'host' ? 'guest' : 'host');

const NEXT_TO = Array.from({ length: 24 }, (_, p) => {
  const ring = p - (p % 8);
  const i = p % 8;
  const list = [ring + ((i + 1) % 8), ring + ((i + 7) % 8)];
  if (i % 2 && p >= 8) list.push(p - 8);
  if (i % 2 && p < 16) list.push(p + 8);
  return list;
});
const MILLS = [
  ...[0, 8, 16].flatMap((ring) => [0, 2, 4, 6].map((i) => [ring + i, ring + i + 1, ring + ((i + 2) % 8)])),
  ...[1, 3, 5, 7].map((i) => [i, i + 8, i + 16]),
];
// The lines of a board with this many points.
const mapOf = (size) => {
  const mills = MILLS.filter((mill) => mill.every((p) => p < size));
  return { nextTo: NEXT_TO.slice(0, size).map((list) => list.filter((p) => p < size)), mills, millsAt: Array.from({ length: size }, (_, p) => mills.filter((mill) => mill.includes(p))) };
};
const MAPS = { 24: mapOf(24), 16: mapOf(16) };
export const mapFor = (board) => MAPS[board.length];

export const inMill = (board, p) => mapFor(board).millsAt[p].some(([a, b, c]) => board[a] === board[p] && board[b] === board[p] && board[c] === board[p]);

export const pointsOf = (board, seat) => {
  const list = [];
  for (let p = 0; p < board.length; p++) if (board[p] === seat) list.push(p);
  return list;
};

export function removable(board, rival) {
  const all = pointsOf(board, rival);
  const loose = all.filter((p) => !inMill(board, p));
  return loose.length ? loose : all;
}

// On the small board everything is close enough already.
export const canFly = (board, men) => men === 3 && board.length === 24;

// The part of the state that decides which moves exist: { board, hand, turn, removing }
export function movesFor({ board, hand, turn, removing }) {
  if (removing) return removable(board, other(turn)).map((at) => ({ type: 'remove', at }));
  const free = [];
  for (let p = 0; p < board.length; p++) if (!board[p]) free.push(p);
  if (hand[turn]) return free.map((to) => ({ type: 'put', to }));
  const mine = pointsOf(board, turn);
  return mine.flatMap((from) => (canFly(board, mine.length) ? free : mapFor(board).nextTo[from].filter((to) => !board[to])).map((to) => ({ type: 'slide', from, to })));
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

export function createState({ starter, options = {} }) {
  const { men, points } = options.mode === 'five' ? FIVE : { men: MEN, points: 24 };
  return { ...(options.mode === 'five' && { mode: 'five' }), starter, turn: starter, board: Array(points).fill(null), hand: { host: men, guest: men }, removing: false, last: null, quiet: 0, seen: [], winner: null };
}

export const isValidState = (s) => !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter, options: { mode: s.mode } }));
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

// Whether it's nearly over, going only by what both players can see.
export const isTense = (s) => !s.winner && !s.hand.host && !s.hand.guest && SEATS.some((seat) => pointsOf(s.board, seat).length === 3);
