// highlights.js
// What was worth remembering about a match. Each finished game is replayed
// from its own log, so both phones find the same things. Pure.
//
// A note is { gameId, kind, seat, n, m, weight }: who did it, a number or two
// for the sentence, and how remarkable it was. The sentences are in
// T.highlights, by kind.

import { other } from './sync.js';
import { standing } from './series.js';

const SEATS = ['host', 'guest'];
const PER_GAME = 2;
const most = (list) => list.reduce((best, item) => (item && (!best || item.n > best.n) ? item : best), null);
const flat = ({ host, guest }) => (host === guest ? null : Math.abs(host - guest));

// Adds up what each turn earned: `gain(step)` is a number, or null when it ends a run.
function runs(steps, gain) {
  const found = [];
  let run = null;
  for (const step of steps) {
    const n = gain(step);
    if (n === null) { run = null; continue; }
    if (run?.seat !== step.seat) found.push(run = { seat: step.seat, n: 0 });
    run.n += n;
  }
  return found;
}

// A few games keep a running score. `score(state)` is null while one player
// has had more turns than the other, when being behind means nothing.
const SCORED = {
  'dots-and-boxes': { score: (s, rules) => ({ host: rules.countPoints(s, 'host'), guest: rules.countPoints(s, 'guest') }), behind: 3, each: 6, close: 2 },
  'memory-match': { score: (s, rules) => ({ host: rules.countPairs(s.owners, 'host'), guest: rules.countPairs(s.owners, 'guest') }), behind: 3, each: 6, close: 2 },
  pig: { score: (s) => (s.turn === s.starter && !s.pot || s.winner ? s.scores : null), behind: 15, each: 1, close: 3 },
  darts: { score: (s) => (s.thrown.host !== s.thrown.guest ? null : s.mode ? { host: -s.scores.host, guest: -s.scores.guest } : s.scores), behind: 30, each: 0.4, close: 5 },
  'shooting-gallery': { score: (s) => (s.rounds.host.length === s.rounds.guest.length ? s.scores : null), behind: 50, each: 0.4, close: 10 },
  reversi: { score: (s, rules) => (s.turn ? null : { host: rules.count(s.board, 'host'), guest: rules.count(s.board, 'guest') }), behind: Infinity, each: 0, close: 4 },
};

function scoreNotes({ steps, rules, winner }, { score, behind, each, close }) {
  if (winner === 'draw') return [];
  const loser = other(winner);
  const down = Math.max(0, ...steps.map(({ after }) => { const s = score(after, rules); return s ? s[loser] - s[winner] : 0; }));
  const margin = flat(score(steps.at(-1).after, rules) || { host: 0, guest: 0 });
  return [
    down >= behind && { kind: 'comeback', seat: winner, n: down, weight: 50 + down * each },
    margin && margin <= close && !steps[0].after.mode?.startsWith('count') && { kind: 'close', seat: winner, n: margin, weight: 52 },
  ];
}

const made = (kind, best, least, weight) => best && best.n >= least && { kind, ...best, weight: weight(best.n) };

// Per game: ({ steps, rules, winner, last }) -> notes, with false for none.
// A step is { seat, event, before, after }.
const FINDERS = {
  'tic-tac-toe': ({ winner, last }) => [winner !== 'draw' && last.wins[other(winner)] === 0 && last.wins[winner] === 2 && last.round === 2 && { kind: 'rounds', seat: winner, n: 2, weight: 42 }],
  'four-in-a-row': ({ steps, winner }) => {
    const n = steps.filter((s) => s.seat === winner).length;
    return [n > 0 && n <= 8 && { kind: 'quick', seat: winner, n, weight: 90 - 5 * n }];
  },
  'dots-and-boxes': ({ steps }) => [made('boxes', most(runs(steps, ({ after }) => after.closed || null)), 4, (n) => 40 + 5 * n)],
  'memory-match': ({ steps }) => [made('pairs', most(runs(steps, ({ after }) => (!after.last ? 0 : after.last.matched ? 1 : null))), 3, (n) => 45 + 6 * n)],
  reversi: ({ steps, rules }) => [made('flips', most(steps.map(({ seat, event, before }) => ({ seat, n: rules.flips(before.board, event.cell, seat).length }))), 7, (n) => 35 + 4 * n)],
  checkers: ({ steps, last }) => [last.mode !== 'giveaway' && made('jumps', most(runs(steps, ({ after }) => (after.last.taken === null ? null : 1))), 2, (n) => 40 + 9 * n)],
  'nine-mens-morris': ({ steps, winner }) => [winner !== 'draw' && !steps.some(({ seat, event }) => event.type === 'remove' && seat !== winner) && { kind: 'pieces', seat: winner, n: 0, weight: 75 }],
  pig: ({ steps }) => {
    const turns = (type) => most(steps.filter(({ after }) => after.last.type === type).map(({ seat, after }) => ({ seat, n: after.last.points })));
    return [made('bank', turns('bank'), 18, (n) => 32 + n), made('bust', turns('bust'), 12, (n) => 35 + n)];
  },
  dominoes: ({ steps }) => [made('drew', most(steps.filter(({ event }) => event.type === 'draw').map(({ seat, after }) => ({ seat, n: after.last.count }))), 5, (n) => 32 + 4 * n)],
  'sea-battle': ({ steps, last, winner }) => {
    const shots = last.shots[winner].length;
    const safe = !last.ships[winner].some((ship) => ship.every((cell) => last.shots[other(winner)].includes(cell)));
    const fired = steps.filter(({ event }) => event.type !== 'place');
    return [
      last.mode
        ? made('salvo', most(fired.map(({ seat, after }) => ({ seat, n: after.last.hits }))), 3, (n) => 40 + 9 * n)
        : made('hits', most(runs(fired, ({ after }) => (after.last.hit ? 1 : null))), 3, (n) => 40 + 7 * n),
      shots <= 30 && { kind: 'shots', seat: winner, n: shots, weight: 90 - shots },
      safe && { kind: 'ships', seat: winner, n: 0, weight: 74 },
    ];
  },
  darts: ({ steps, rules, last, winner }) => {
    const best = most(steps.map(({ seat, event }) => { const { points, times, number } = rules.scoreAt(event.x, event.y); return { seat, n: points, m: number * 10 + times }; }));
    return [
      made('dart', best, 40, (n) => 26 + n / 2),
      last.mode && winner !== 'draw' && last.scores[winner] === 0 && last.visit.seat === winner && { kind: 'checkout', seat: winner, n: last.visit.from, weight: 48 + last.visit.from / 4 },
    ];
  },
  'shooting-gallery': ({ last, steps, rules }) => {
    const rounds = SEATS.flatMap((seat) => last.rounds[seat].map((n) => ({ seat, n })));
    const isDuck = ({ event, before }) => event.type === 'shot' && event.id >= 0 && rules.listFor(before, before.run)[event.id].kind === 'duck';
    const ducks = SEATS.map((seat) => ({ seat, n: steps.filter((s) => s.seat === seat && isDuck(s)).length }));
    return [made('round', most(rounds), 90, (n) => 32 + n / 5), made('ducks', most(ducks), 2, (n) => 36 + 5 * n)];
  },
};

const byWeight = (a, b) => b.weight - a.weight;

// The best of one finished game.
export function notesOf(gameId, { rules, initial, entries }, winner) {
  if (!FINDERS[gameId]) return [];
  let state = initial;
  const steps = [];
  for (const { seat, event } of entries) {
    if (event.type.startsWith('@')) continue;
    const before = state;
    state = rules.reduce(before, event);
    steps.push({ seat, event, before, after: state });
  }
  if (!steps.length) return [];
  const game = { steps, rules, winner, last: state };
  return [...FINDERS[gameId](game), ...(SCORED[gameId] ? scoreNotes(game, SCORED[gameId]) : [])]
    .filter(Boolean)
    .map(({ kind, seat, n, m = 0, weight }) => ({ gameId, kind, seat, n, m, weight: Math.round(weight) }))
    .sort(byWeight)
    .slice(0, PER_GAME);
}

// How a whole match went.
export function matchNotes(history, games, winner) {
  if (winner === 'draw' || history.length < 3) return [];
  const down = Math.max(0, ...history.map((_, i) => { const { points } = standing(history.slice(0, i + 1), games); return points[other(winner)] - points[winner]; }));
  return [
    history.every((h) => h.winner === winner) && { gameId: null, kind: 'every', seat: winner, n: history.length, m: 0, weight: 110 },
    down >= 3 && { gameId: null, kind: 'match', seat: winner, n: down, m: 0, weight: 100 },
  ].filter(Boolean);
}

// The few to show: never two of a kind, and in a longer match never two from
// the same game.
export function pickNotes(notes, { limit, perGame = 1 }) {
  const chosen = [];
  for (const note of [...notes].sort(byWeight)) {
    if (chosen.length === limit) break;
    if (chosen.some((c) => c.kind === note.kind) || chosen.filter((c) => c.gameId === note.gameId).length >= perGame) continue;
    chosen.push(note);
  }
  return chosen;
}

export const NOTE_KINDS = ['comeback', 'close', 'rounds', 'quick', 'boxes', 'pairs', 'flips', 'jumps', 'pieces', 'bank', 'bust', 'drew', 'salvo', 'hits', 'shots', 'ships', 'dart', 'checkout', 'round', 'ducks'];
export const NOTES_MAX = 12 * PER_GAME;
