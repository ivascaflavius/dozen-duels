// Shooting Gallery rules (SPEC 4.12). Both players shoot at the same targets,
// worked out from a seed. Each phone scores its own player and sends the
// result, so what's checked here is that the result was possible.

import { seededRandom } from '../../shell/rng.js';

export const COUNTDOWN_MS = 3000;
export const RUN_MS = 30000;
export const SHOTS = 6;
export const RELOAD_MS = 1000;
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
const NO_HITS = { can: 0, bottle: 0, star: 0, duck: 0 };
const EVERY_MS = 620;
const BAG = ['can', 'can', 'can', 'can', 'bottle', 'bottle', 'bottle', 'duck', 'duck'];
const GAP = 0.23; // the least space between two on a shelf, in board widths

// How far across a target is: 0 on the left, 1 on the right, a little beyond
// at both ends. `t` counts from the start of the run.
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

// Every target of a run: { id, kind, from, lane, way }. Stars fly over the
// shelves, in lane -1. `flipped` gives the second player on a shared phone the
// same values, speeds and timing on different paths.
export function targetsFor(seed, flipped = false) {
  const random = seededRandom(`gallery${seed}`);
  const list = [];
  let bag = [];
  for (let from = 0; from < RUN_MS - 1500; from += EVERY_MS) {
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
  for (let i = 0; i < 3; i++) list.push({ kind: 'star', from: Math.floor(2500 + i * 9000 + random() * 6500), lane: -1, way: random() < 0.5 ? 1 : -1 });
  return list.map((t, id) => ({ id, ...t, ...(flipped && { way: -t.way, lane: t.lane < 0 ? t.lane : (t.lane + 1) % LANES }) }));
}

export function createState({ starter, options = {}, random }) {
  return {
    starter,
    seed: Math.floor(random() * 2 ** 31),
    inTurn: !!options.samePhone, // one after the other
    ready: { host: false, guest: false }, // the countdown waits for both, unless it's in turn
    started: { host: null, guest: null }, // { at }: that phone's own clock, for after a reload
    results: { host: null, guest: null }, // { score, hits }
  };
}

export function isValidState(s) {
  return !!s && SEATS.includes(s.starter) && Number.isInteger(s.seed) && s.seed >= 0 && s.seed < 2 ** 31 && typeof s.inTurn === 'boolean'
    && JSON.stringify(s) === JSON.stringify({ ...createState({ starter: s.starter, options: { samePhone: s.inTurn }, random: () => 0 }), seed: s.seed });
}

const mayStart = (s, seat) => s.ready[seat] && (s.inTurn || s.ready[other(seat)]);

export function activeSeats(s) {
  const left = [s.starter, other(s.starter)].filter((seat) => !s.results[seat]);
  if (s.inTurn) return left.slice(0, 1);
  return left.filter((seat) => !s.ready[seat] || mayStart(s, seat));
}

// A run can't be paused, and goes on through a lost connection.
export const runsOn = (s, seat) => !!s.started[seat] && !s.results[seat];

export const isFlipped = (s, seat) => s.inTurn && seat !== s.starter;

export function legalMoves(s, seat) {
  if (!activeSeats(s).includes(seat)) return [];
  if (!s.ready[seat]) return [{ type: 'ready' }];
  return [s.started[seat] ? { type: 'score', score: 0, hits: NO_HITS } : { type: 'start', at: null }];
}
export const timeoutMove = (s, seat) => legalMoves(s, seat)[0];
export const prepare = (s, seat, move) => ({ ...move, seat });
// The run keeps its own time.
export const decisionSeconds = (s, seat) => (s.started[seat] ? null : 30);

function isPossible(s, seat, { score, hits }) {
  if (!Number.isInteger(score) || !hits || typeof hits !== 'object') return false;
  const list = targetsFor(s.seed, isFlipped(s, seat));
  let won = 0;
  let lost = 0;
  for (const [kind, { points }] of Object.entries(KINDS)) {
    const n = hits[kind];
    if (!Number.isInteger(n) || n < 0 || n > list.filter((t) => t.kind === kind).length) return false;
    if (points > 0) won += n * points; else lost -= n * points;
  }
  // It never drops below zero, so losing points can cost less than they're worth.
  return score >= Math.max(0, won - lost) && score <= won;
}

export function reduce(s, event) {
  const { type, seat, at } = event || {};
  if (!activeSeats(s).includes(seat)) return s;
  if (type === 'ready' && !s.ready[seat]) return { ...s, ready: { ...s.ready, [seat]: true } };
  if (type === 'start' && mayStart(s, seat) && !s.started[seat] && (at === null || (Number.isSafeInteger(at) && at >= 0))) return { ...s, started: { ...s.started, [seat]: { at } } };
  if (type !== 'score' || !s.started[seat] || !isPossible(s, seat, event)) return s;
  const { can, bottle, star, duck } = event.hits;
  return { ...s, results: { ...s.results, [seat]: { score: event.score, hits: { can, bottle, star, duck } } } };
}

export function result(s) {
  const { host, guest } = s.results;
  if (!host || !guest) return null;
  return { winner: host.score === guest.score ? 'draw' : host.score > guest.score ? 'host' : 'guest', detail: `${host.score}–${guest.score}` };
}

// The other score stays hidden until both are in, unless you just watched it.
export function viewFor(s, seat) {
  const done = !!result(s);
  const them = other(seat);
  return { ...s, seat, done, flipped: isFlipped(s, seat), rivalDone: !!s.results[them], results: done || s.inTurn ? s.results : { ...s.results, [them]: null } };
}

export const soundFor = () => null; // the view makes its own
