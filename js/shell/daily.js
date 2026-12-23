// daily.js
// The daily challenge: three games a day against the Normal computer, set up
// the same for everyone. The date is the only thing it's made from, so no
// server is needed. The first finished attempt is the one that counts.

import { GAMES, isListed } from '../games/index.js';
import { seededRandom, pickOne } from './rng.js';
import { read, write } from './save.js';

const KEY = 'daily.v1'; // { '2026-12-23': { points: [you, computer], winner, games: [{ gameId, winner }], at, id } }
export const DAILY_GAMES = 3;
const WINNERS = ['host', 'guest', 'draw'];

// The player's own calendar day.
export const dayOf = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const toDate = (day) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d); };
export const isDay = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && dayOf(toDate(v)) === v;
export const dayBefore = (day) => { const d = toDate(day); d.setDate(d.getDate() - 1); return dayOf(d); };
export const readableDay = (day, locale) => toDate(day).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

// Every bit of luck in a daily match comes from here, named by what it's for.
export const dailyRandom = (day, what) => seededRandom(`dozen-duels:${day}:${what}`);

// Three different types of game.
export function dailyGames(day, games = GAMES) {
  const random = dailyRandom(day, 'games');
  const types = [...new Set(games.map((g) => g.type))];
  return Array.from({ length: DAILY_GAMES }, () => {
    const type = types.splice(Math.floor(random() * types.length), 1)[0];
    return pickOne(games.filter((g) => g.type === type), random).id;
  });
}

const isScore = (n) => Number.isInteger(n) && n >= 0 && n <= 99;
function clean(r) {
  if (!r || !Array.isArray(r.points) || r.points.length !== 2 || !r.points.every(isScore) || !WINNERS.includes(r.winner) || !Number.isFinite(r.at)) return null;
  if (!Array.isArray(r.games) || r.games.length > DAILY_GAMES || !r.games.every((g) => isListed(g?.gameId) && WINNERS.includes(g.winner))) return null;
  return { points: [...r.points], winner: r.winner, games: r.games.map(({ gameId, winner }) => ({ gameId, winner })), at: r.at, id: typeof r.id === 'string' ? r.id.slice(0, 40) : '' };
}
const cleanAll = (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {})
  .filter(([day]) => isDay(day)).map(([day, r]) => [day, clean(r)]).filter(([, r]) => r));

export const getDailies = () => cleanAll(read(KEY));
export const dailyResult = (day) => getDailies()[day] || null;

export function saveDaily(match, now = Date.now()) {
  const end = match.finished();
  if (!match.daily || !end || end.forfeit || dailyResult(match.daily)) return;
  const { host, guest } = match.score();
  mergeDailies({ [match.daily]: { points: [host, guest], winner: end.winner, games: match.results(), at: now, id: match.id } });
}

// Where both have a day, the earlier attempt is the first one.
export function mergeDailies(others) {
  const mine = getDailies();
  for (const [day, r] of Object.entries(cleanAll(others))) if (!mine[day] || r.at < mine[day].at) mine[day] = r;
  write(KEY, mine);
}

// Days in a row, counting back from today, or yesterday if today isn't done.
export function dailyStats(today = dayOf()) {
  const all = getDailies();
  let day = all[today] ? today : dayBefore(today);
  let streak = 0;
  for (; all[day]; day = dayBefore(day)) streak++;
  return { played: Object.keys(all).length, won: Object.values(all).filter((r) => r.winner === 'host').length, streak };
}
