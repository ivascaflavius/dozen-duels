// Darts rules (SPEC 4.11). A dart lands at x, y in thousandths of the board's
// radius, from the middle; y grows downward. The thrower's phone decides
// where. Scoring uses whole numbers only, so two phones always agree.

export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const RINGS = { bull: 50, outer: 110, trebleIn: 560, trebleOut: 650, doubleIn: 910, double: 1000 };
export const VISIT = 3; // darts in a turn
export const DARTS = 9; // each, before any extra ones
const EXTRAS = 3;
const REACH = 2000; // nothing lands further out than this
const SEATS = ['host', 'guest'];
export const other = (seat) => (seat === 'host' ? 'guest' : 'host');
export const computerPause = 1100; // time to see the last one land

// Where each number begins, clockwise from just left of the 20.
const EDGES = ORDER.map((_, i) => {
  const angle = ((i - 0.5) * Math.PI) / 10;
  return [Math.round(Math.sin(angle) * 100000), Math.round(-Math.cos(angle) * 100000)];
});
const isPast = ([ex, ey], x, y) => ex * y - ey * x >= 0; // clockwise of an edge, by less than half a turn

export function numberAt(x, y) {
  return ORDER[EDGES.findIndex((edge, i) => isPast(edge, x, y) && !isPast(EDGES[(i + 1) % 20], x, y))];
}

// -> { points, times, number }: `times` is 0 for a miss.
export function scoreAt(x, y) {
  const far = x * x + y * y;
  const within = (r) => far <= r * r;
  if (within(RINGS.bull)) return { points: 50, times: 2, number: 25 };
  if (within(RINGS.outer)) return { points: 25, times: 1, number: 25 };
  if (!within(RINGS.double)) return { points: 0, times: 0, number: 0 };
  const number = numberAt(x, y);
  const times = !within(RINGS.doubleIn) ? 2 : within(RINGS.trebleOut) && !within(RINGS.trebleIn) ? 3 : 1;
  return { points: number * times, times, number };
}

export function createState({ starter }) {
  return {
    starter,
    turn: starter,
    scores: { host: 0, guest: 0 },
    thrown: { host: 0, guest: 0 },
    visit: { seat: starter, darts: [] }, // stays up until the next player's first dart
    winner: null,
  };
}

export const isValidState = (s) => !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter }));
export const activeSeats = (s) => (s.winner ? [] : [s.turn]);

const clamp = (n) => Math.max(-REACH, Math.min(REACH, Math.round(n) || 0));
export const dartAt = (x, y) => ({ type: 'dart', x: clamp(x), y: clamp(y) });

// Too many places to list, so it offers one: a loose throw toward the middle.
export const legalMoves = (s, seat, random = Math.random) => (activeSeats(s).includes(seat) ? [dartAt((random() + random() - 1) * 1100, (random() + random() - 1) * 1100)] : []);
export const timeoutMove = (s, seat, random) => legalMoves(s, seat, random)[0];
export const prepare = (s, seat, move) => ({ ...move, seat });

export const isExtra = (s) => Math.max(s.thrown.host, s.thrown.guest) >= DARTS && Math.min(s.thrown.host, s.thrown.guest) >= DARTS;

export function reduce(s, event) {
  const { type, seat, x, y } = event || {};
  const isPlace = (n) => Number.isInteger(n) && Math.abs(n) <= REACH;
  if (type !== 'dart' || !activeSeats(s).includes(seat) || !isPlace(x) || !isPlace(y)) return s;
  const wasExtra = isExtra(s) || s.thrown[seat] >= DARTS;
  const { points } = scoreAt(x, y);
  const thrown = { ...s.thrown, [seat]: s.thrown[seat] + 1 };
  const scores = { ...s.scores, [seat]: s.scores[seat] + points };
  // A visit is shown until someone throws the next one.
  const goesOn = s.visit.seat === seat && !wasExtra && s.thrown[seat] % VISIT !== 0;
  const next = { ...s, thrown, scores, visit: { seat, darts: [...(goesOn ? s.visit.darts : []), { x, y, points }] } };
  if (!wasExtra && thrown[seat] % VISIT !== 0) return next;
  if (thrown.host === thrown.guest && thrown.host >= DARTS) {
    if (scores.host !== scores.guest) return { ...next, winner: scores.host > scores.guest ? 'host' : 'guest' };
    if (thrown.host === DARTS + EXTRAS) return { ...next, winner: 'draw' };
  }
  return { ...next, turn: other(seat) };
}

export const result = (s) => (s.winner ? { winner: s.winner, detail: `${s.scores.host}–${s.scores.guest}` } : null);
export const viewFor = (s, seat) => ({ ...s, seat });
export function soundFor(s) {
  const { points } = s.visit.darts.at(-1);
  return points >= 40 ? 'dartGood' : points ? 'dart' : 'dartMiss';
}
