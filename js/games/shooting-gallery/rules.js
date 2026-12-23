// Shooting Gallery rules (SPEC 4.12). Players take turns at one stall: six
// shots in eight seconds, four times each. Targets are worked out from a
// seed, so the other phone shows the same ones and every shot as it's fired.
// The shooter's phone judges the aim; what's checked here is that the shot
// was possible.

import { seededRandom } from '../../shell/rng.js';

export const COUNTDOWN_MS = 1500;
export const RUN_MS = 8000;
export const SHOTS = 6;
export const ROUNDS = 4;
export const MISS = -1;
const SEATS = ['host', 'guest'];
export const other = (seat) => (seat === 'host' ? 'guest' : 'host');

// `cross` is how long it takes from one side to the other.
export const KINDS = {
  can: { points: 10, cross: 5600 },
  bottle: { points: 25, cross: 3900 },
  star: { points: 50, cross: 2100 },
  duck: { points: -20, cross: 4800 },
};
export const LANES = 3;
const EVERY_MS = 620;
const EARLY_MS = 4000; // so the shelves are already busy when a round starts
const BAG = ['can', 'can', 'can', 'can', 'bottle', 'bottle', 'bottle', 'duck', 'duck'];
const GAP = 0.23; // the least space between two on a shelf, in board widths

// How far across a target is: 0 on the left, 1 on the right, a little beyond
// at both ends. `t` counts from the start of the round.
export function placeOf(target, t) {
  const p = (t - target.from) / KINDS[target.kind].cross;
  if (p < 0 || p > 1) return null;
  const x = -0.12 + p * 1.24;
  return target.way > 0 ? x : 1 - x;
}

function tooClose(a, b) {
  const from = Math.max(a.from, b.from);
  const to = Math.min(a.from + KINDS[a.kind].cross, b.from + KINDS[b.kind].cross);
  if (from > to) return false;
  // Both move steadily, so the closest is at an end or where they'd cross.
  const [d1, d2] = [from, to].map((t) => placeOf(a, t) - placeOf(b, t));
  return d1 * d2 <= 0 || Math.min(Math.abs(d1), Math.abs(d2)) < GAP;
}

// Every target of a round: { id, kind, from, lane, way }. The star flies over
// the shelves, in lane -1. `flipped` gives whoever shoots second the same
// values, speeds and timing on different paths.
export function targetsFor(seed, round = 0, flipped = false) {
  const random = seededRandom(`gallery${seed}:${round}`);
  const list = [];
  let bag = [];
  for (let from = -EARLY_MS; from < RUN_MS - 1500; from += EVERY_MS) {
    if (!bag.length) bag = [...BAG];
    const [kind] = bag.splice(Math.floor(random() * bag.length), 1);
    const way = random() < 0.5 ? 1 : -1;
    const first = Math.floor(random() * LANES);
    for (let i = 0; i < LANES * 2; i++) {
      const target = { kind, from, lane: (first + i) % LANES, way: i < LANES ? way : -way };
      if (list.some((t) => t.lane === target.lane && tooClose(t, target))) continue;
      list.push(target);
      break;
    }
  }
  list.push({ kind: 'star', from: Math.floor(500 + random() * 5000), lane: -1, way: random() < 0.5 ? 1 : -1 });
  return list.map((t, id) => ({ id, ...t, ...(flipped && { way: -t.way, lane: t.lane < 0 ? t.lane : (t.lane + 1) % LANES }) }));
}

export function createState({ starter, random }) {
  return {
    starter,
    turn: starter,
    seed: Math.floor(random() * 2 ** 31),
    // The round being shot, or the last one until the next begins:
    // { seat, round, at, shots: [{ id, t, x, y }], over }. `at` is the
    // shooter's own clock. x and y are thousandths of the stall.
    run: null,
    scores: { host: 0, guest: 0 },
    rounds: { host: [], guest: [] }, // points from each finished one
  };
}

export function isValidState(s) {
  return !!s && SEATS.includes(s.starter) && Number.isInteger(s.seed) && s.seed >= 0 && s.seed < 2 ** 31
    && JSON.stringify(s) === JSON.stringify({ ...createState({ starter: s.starter, random: () => 0 }), seed: s.seed });
}

const isOver = (s) => s.rounds.host.length === ROUNDS && s.rounds.guest.length === ROUNDS;
export const activeSeats = (s) => (isOver(s) ? [] : [s.turn]);
// A round can't be paused, and goes on through a lost connection.
export const runsOn = (s, seat) => !!s.run && !s.run.over && s.run.seat === seat;

// The same list is asked for with every shot.
let last = { key: null, list: null };
export function listFor(s, { seat, round }) {
  const flipped = seat !== s.starter;
  const key = `${s.seed}:${round}:${flipped}`;
  if (last.key !== key) last = { key, list: targetsFor(s.seed, round, flipped) };
  return last.list;
}

export function legalMoves(s, seat) {
  if (!activeSeats(s).includes(seat)) return [];
  return [runsOn(s, seat) ? { type: 'done' } : { type: 'start', at: null }];
}
export const timeoutMove = (s, seat) => legalMoves(s, seat)[0];
export const prepare = (s, seat, move) => ({ ...move, seat });
// A round keeps its own time.
export const decisionSeconds = (s, seat) => (runsOn(s, seat) ? null : 30);

const inRange = (n, most) => Number.isInteger(n) && n >= 0 && n <= most;

function isPossible(s, { id, t, x, y }) {
  const { shots } = s.run;
  if (!inRange(t, RUN_MS) || t < (shots.at(-1)?.t ?? 0) || !inRange(x, 1000) || !inRange(y, 1000)) return false;
  if (id === MISS) return true;
  const target = Number.isInteger(id) && listFor(s, s.run)[id];
  return !!target && placeOf(target, t) !== null && !shots.some((shot) => shot.id === id);
}

function finish(s) {
  const { seat } = s.run;
  const before = s.rounds[seat].reduce((a, b) => a + b, 0);
  return { ...s, turn: other(seat), run: { ...s.run, over: true }, rounds: { ...s.rounds, [seat]: [...s.rounds[seat], s.scores[seat] - before] } };
}

export function reduce(s, event) {
  const { type, seat, at } = event || {};
  if (!activeSeats(s).includes(seat)) return s;
  if (!runsOn(s, seat)) {
    if (type !== 'start' || !(at === null || (Number.isSafeInteger(at) && at >= 0))) return s;
    return { ...s, run: { seat, round: s.rounds[seat].length, at, shots: [], over: false } };
  }
  if (type === 'done') return finish(s);
  if (type !== 'shot' || !isPossible(s, event)) return s;
  const { id, t, x, y } = event;
  const points = id === MISS ? 0 : KINDS[listFor(s, s.run)[id].kind].points;
  const next = { ...s, run: { ...s.run, shots: [...s.run.shots, { id, t, x, y }] }, scores: { ...s.scores, [seat]: Math.max(0, s.scores[seat] + points) } };
  return next.run.shots.length === SHOTS ? finish(next) : next;
}

export function result(s) {
  if (!isOver(s)) return null;
  const { host, guest } = s.scores;
  return { winner: host === guest ? 'draw' : host > guest ? 'host' : 'guest', detail: `${host}–${guest}` };
}

export const viewFor = (s, seat) => ({ ...s, seat });

export function soundFor(s, { type, id }) {
  if (type !== 'shot') return type === 'start' ? 'tap' : null;
  if (id === MISS) return 'shot';
  return { duck: 'quack', star: 'star' }[listFor(s, s.run)[id].kind] || 'ping';
}

// Whether it's nearly over, going only by what both players can see.
export const isTense = (s) => !isOver(s) && Math.min(s.rounds.host.length, s.rounds.guest.length) === ROUNDS - 1;
