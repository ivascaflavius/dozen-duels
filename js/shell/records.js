// records.js
// What happened in finished games, kept on this phone only: every online
// opponent, and the computer at each level. Same-phone matches aren't kept.
//
// It's a plain list rather than running totals, because each line has its own
// ID. Adding the same one twice changes nothing, so a backup can be restored
// over existing records without counting anything double.

import { read, write } from './save.js';
import { cleanName } from './messages.js';
import { FORMATS } from './series.js';
import { isListed } from '../games/index.js';

const LINES = 'records.v1'; // [[id, time, rival, 'match' | 'game', format or game, 1 | 0 | -1]]
const NAMES = 'rivals.v1'; // { rival: name }
const LIMIT = 5000;
export const LEVELS = ['easy', 'normal', 'hard'];

const isText = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
const isLine = (l) => Array.isArray(l) && l.length === 6 && isText(l[0], 60) && Number.isFinite(l[1]) && isText(l[2], 40)
  && (l[3] === 'match' ? Object.hasOwn(FORMATS, l[4]) : l[3] === 'game' && isListed(l[4])) && [1, 0, -1].includes(l[5]);

const cleanLines = (v) => (Array.isArray(v) ? v.filter(isLine) : []);
const cleanNames = (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {})
  .filter(([id, name]) => isText(id, 40) && isText(name, 200)).map(([id, name]) => [id, cleanName(name)]));

export const getLines = () => cleanLines(read(LINES));
export const getNames = () => cleanNames(read(NAMES));

export function mergeRecords(lines, names = {}) {
  const all = new Map([...cleanLines(lines), ...getLines()].map((line) => [line[0], line]));
  write(LINES, [...all.values()].sort((a, b) => a[1] - b[1]).slice(-LIMIT));
  write(NAMES, { ...cleanNames(names), ...getNames() });
}

const scoreFor = (winner, seat) => (winner === 'draw' ? 0 : winner === seat ? 1 : -1);

// The lines a match adds right now, seen from `seat`. A game someone walked
// out of says nothing about how well it was played, so only the match counts.
export function linesFrom(match, seat, rival, now) {
  if (match.extra) return []; // just for fun
  const outcome = match.log.outcome();
  const end = match.finished();
  const id = `${match.id}:${match.gameNumber}`;
  const lines = [];
  if (match.kind === 'game' && outcome && !outcome.forfeit) lines.push([`${id}:g`, now, rival, 'game', match.gameId, scoreFor(outcome.winner, seat)]);
  if (end) lines.push([`${id}:m`, now, rival, 'match', match.format, scoreFor(end.winner, seat)]);
  return lines;
}

// Safe to call as often as you like.
export function record(match, seat, rival, name, now = Date.now()) {
  const known = getLines();
  const fresh = linesFrom(match, seat, rival, now).filter(([id]) => !known.some((line) => line[0] === id));
  if (!fresh.length) return;
  write(LINES, [...known, ...fresh].slice(-LIMIT));
  if (name) write(NAMES, { ...getNames(), [rival]: cleanName(name) });
}

function groupBy(list, keyOf) {
  const groups = {};
  for (const item of list) (groups[keyOf(item)] ||= []).push(item);
  return groups;
}
const count = (lines) => ({ won: lines.filter((l) => l[5] === 1).length, lost: lines.filter((l) => l[5] === -1).length, drawn: lines.filter((l) => l[5] === 0).length });

// { matches, best, worst } against one rival; best and worst may be null.
export function summary(lines) {
  const games = Object.entries(groupBy(lines.filter((l) => l[3] === 'game'), (l) => l[4]))
    .map(([gameId, list]) => ({ gameId, played: list.length, ...count(list) }))
    .map((g) => ({ ...g, edge: (g.won - g.lost) / g.played }))
    .sort((a, b) => b.edge - a.edge || b.played - a.played);
  const worst = [...games].sort((a, b) => a.edge - b.edge || b.played - a.played)[0];
  return { matches: count(lines.filter((l) => l[3] === 'match')), best: games[0]?.edge > 0 ? games[0] : null, worst: worst?.edge < 0 ? worst : null };
}

// Friends first, most recent at the top, then the computer from Easy to Hard.
export function allRecords() {
  const names = getNames();
  const rivals = groupBy(getLines(), (l) => l[2]);
  const last = (id) => rivals[id].at(-1)[1];
  const people = Object.keys(rivals).filter((id) => !LEVELS.includes(id)).sort((a, b) => last(b) - last(a));
  return {
    people: people.map((id) => ({ id, name: names[id] || cleanName(''), ...summary(rivals[id]) })),
    computer: LEVELS.filter((level) => rivals[level]).map((level) => ({ level, ...summary(rivals[level]) })),
  };
}

export function forgetRecords(rival) {
  write(LINES, getLines().filter((l) => l[2] !== rival));
  const { [rival]: gone, ...names } = getNames();
  write(NAMES, names);
}
