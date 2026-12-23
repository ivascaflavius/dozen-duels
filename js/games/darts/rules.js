// Darts rules (SPEC 4.11). A dart lands at x, y in thousandths of the board's
// radius, from the middle; y grows downward. The thrower's phone decides
// where. Scoring uses whole numbers only, so two phones always agree.
//
// In Countdown, scores go down from 101 and must land on exactly zero. Going
// below undoes the whole turn. If the starter gets there first, the other
// player has one last turn; if both do, fewer darts in it wins.

export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const RINGS = { bull: 50, outer: 110, trebleIn: 560, trebleOut: 650, doubleIn: 910, double: 1000 };
export const VISIT = 3; // darts in a turn
export const DARTS = 9; // each, before any extra ones
export const START = 101; // for Countdown
export const TURNS = 8; // each, in Countdown; then the lowest score wins
const EXTRAS = 3;
const REACH = 2000; // nothing lands further out than this
const SEATS = ['host', 'guest'];
export const other = (seat) => (seat === 'host' ? 'guest' : 'host');
export const computerPause = (s) => (s.visit.bust ? 2000 : 1100); // time to see the last one land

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

export function createState({ starter, options = {} }) {
  if (options.mode === 'countdown') {
    return {
      mode: 'countdown',
      starter,
      turn: starter,
      scores: { host: START, guest: START },
      thrown: { host: 0, guest: 0 },
      turns: { host: 0, guest: 0 }, // finished ones
      visit: { seat: starter, darts: [], from: START, bust: false },
      winner: null,
    };
  }
  return {
    starter,
    turn: starter,
    scores: { host: 0, guest: 0 },
    thrown: { host: 0, guest: 0 },
    visit: { seat: starter, darts: [] }, // stays up until the next player's first dart
    winner: null,
  };
}

export const isValidState = (s) => !!s && SEATS.includes(s.starter) && JSON.stringify(s) === JSON.stringify(createState({ starter: s.starter, options: { mode: s.mode } }));
export const activeSeats = (s) => (s.winner ? [] : [s.turn]);

const clamp = (n) => Math.max(-REACH, Math.min(REACH, Math.round(n) || 0));
export const dartAt = (x, y) => ({ type: 'dart', x: clamp(x), y: clamp(y) });

// Too many places to list, so it offers one: a loose throw toward the middle.
export const legalMoves = (s, seat, random = Math.random) => (activeSeats(s).includes(seat) ? [dartAt((random() + random() - 1) * 1100, (random() + random() - 1) * 1100)] : []);
export const timeoutMove = (s, seat, random) => legalMoves(s, seat, random)[0];
export const prepare = (s, seat, move) => ({ ...move, seat });

export const isExtra = (s) => s.mode !== 'countdown' && Math.max(s.thrown.host, s.thrown.guest) >= DARTS && Math.min(s.thrown.host, s.thrown.guest) >= DARTS;

function countDown(s, seat, x, y) {
  const { points } = scoreAt(x, y);
  // A visit is shown until the next one begins.
  const goesOn = s.visit.seat === seat && !s.visit.over && s.visit.darts.length > 0;
  const from = goesOn ? s.visit.from : s.scores[seat];
  const left = s.scores[seat] - points;
  const bust = left < 0;
  const darts = [...(goesOn ? s.visit.darts : []), { x, y, points }];
  const over = left <= 0 || darts.length === VISIT;
  const scores = { ...s.scores, [seat]: bust ? from : left };
  const turns = over ? { ...s.turns, [seat]: s.turns[seat] + 1 } : s.turns;
  const next = { ...s, scores, turns, thrown: { ...s.thrown, [seat]: s.thrown[seat] + 1 }, visit: { seat, darts, from, bust, ...(over && { over }) } };
  if (!over) return next;
  const { host, guest } = scores;
  const level = turns.host === turns.guest;
  if (level && (!host || !guest || turns.host === TURNS)) {
    const [a, b] = host === guest && !host ? [next.thrown.host, next.thrown.guest] : [host, guest];
    return { ...next, winner: a === b ? 'draw' : a < b ? 'host' : 'guest' };
  }
  return { ...next, turn: other(seat) };
}

export function reduce(s, event) {
  const { type, seat, x, y } = event || {};
  const isPlace = (n) => Number.isInteger(n) && Math.abs(n) <= REACH;
  if (type !== 'dart' || !activeSeats(s).includes(seat) || !isPlace(x) || !isPlace(y)) return s;
  if (s.mode === 'countdown') return countDown(s, seat, x, y);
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
  if (s.visit.bust) return 'dartMiss';
  if (s.mode === 'countdown' && !s.scores[s.visit.seat]) return 'dartGood';
  return points >= 40 ? 'dartGood' : points ? 'dart' : 'dartMiss';
}

// Whether it's nearly over, going only by what both players can see.
export const isTense = (s) => !s.winner && (s.mode === 'countdown' ? Math.min(s.scores.host, s.scores.guest) <= 40 : Math.min(s.thrown.host, s.thrown.guest) >= DARTS - VISIT);
