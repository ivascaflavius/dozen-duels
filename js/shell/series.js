// series.js
// The rules of a match made of several games (SPEC 3). Pure. `history` is a
// list of finished games: { gameId, winner, chooser }.

import { other } from './sync.js';

export const FORMATS = {
  single: { games: 1 },
  quick5: { games: 5, strategyLimit: 1, bans: 2 },
  ten: { games: 10, bans: 2 },
  playlist: { games: null }, // as many as are on the list
};
export const PLAYLIST_MIN = 2;
export const PLAYLIST_MAX = 12;

// Bans only happen when enough games would be left, so not in a Ten until
// all twelve games are built.
export const hasBans = (format, games) => !!FORMATS[format].bans && games.length - FORMATS[format].bans >= FORMATS[format].games;

const WIN = 3;
const DRAW = 1;
const worth = (index, games) => (index === games - 1 ? 2 : 1); // the final counts double

// Points for one game, as { host, guest }.
export function pointsFor(winner, index, games) {
  const times = worth(index, games);
  if (winner === 'draw') return { host: DRAW * times, guest: DRAW * times };
  return { host: 0, guest: 0, [winner]: WIN * times };
}

export function standing(history, games) {
  const points = { host: 0, guest: 0 };
  history.forEach(({ winner }, index) => {
    const won = pointsFor(winner, index, games);
    points.host += won.host;
    points.guest += won.guest;
  });
  let available = 0;
  for (let index = history.length; index < games; index++) available += WIN * worth(index, games);
  const lead = Math.abs(points.host - points.guest);
  const leader = points.host > points.guest ? 'host' : 'guest';
  return {
    points,
    winner: lead > available ? leader : null, // out of reach, or simply ahead at the end
    level: available === 0 && lead === 0,
  };
}

// The loser chooses next; after a draw whoever is behind; if that's level too,
// whoever didn't choose last.
export function nextChooser(history, games, firstChooser) {
  const last = history.at(-1);
  if (!last) return firstChooser;
  if (last.winner !== 'draw') return other(last.winner);
  const { host, guest } = standing(history, games).points;
  if (host !== guest) return host < guest ? 'host' : 'guest';
  return other(last.chooser);
}

// games: the full list of { id, type }.
export function availableGames(history, format, games, bans = []) {
  const played = new Set(history.map((h) => h.gameId));
  const strategy = games.filter((g) => g.type === 'strategy' && played.has(g.id)).length;
  const locked = strategy >= (FORMATS[format].strategyLimit ?? Infinity);
  return games.filter((g) => !played.has(g.id) && !bans.includes(g.id) && !(locked && g.type === 'strategy')).map((g) => g.id);
}
