// messages.js
// Everything arriving from another phone passes through parseMessage(), which
// returns a clean copy or null. Nothing else may be trusted.

import { FORMATS, PLAYLIST_MIN, PLAYLIST_MAX } from './series.js';
import { NOTE_KINDS, NOTES_MAX } from './highlights.js';
import { isListed, stylesOf } from '../games/index.js';

export const NAME_LENGTH = 16;
const MAX_SIZE = 64 * 1024;
const MAX_ENTRIES = 1000;
const SEATS = ['host', 'guest'];
const KINDS = ['game', 'ban', 'choose', 'starter', 'decider'];

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const isText = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
const isCount = (v) => Number.isInteger(v) && v >= 0 && v <= 100000;

export function cleanName(name, fallback = 'Player') {
  const text = typeof name === 'string' ? name.replace(/[\p{C}\s]+/gu, ' ').trim() : '';
  return [...text].slice(0, NAME_LENGTH).join('').trim() || fallback;
}

function seatCounts(v, extra = []) {
  if (!isObject(v)) return null;
  const keys = [...SEATS, ...extra];
  return keys.every((k) => isCount(v[k])) ? Object.fromEntries(keys.map((k) => [k, v[k]])) : null;
}

function parseEntry(v) {
  if (!isObject(v) || !SEATS.includes(v.seat) || !isCount(v.n) || v.n < 1 || !isCount(v.after)) return null;
  if (!isObject(v.event) || !isText(v.event.type, 20)) return null;
  const entry = { seat: v.seat, n: v.n, after: v.after, event: v.event };
  if (v.auto === true) entry.auto = true;
  return entry;
}

function parseEntries(v) {
  if (!Array.isArray(v) || v.length > MAX_ENTRIES) return null;
  const entries = v.map(parseEntry);
  return entries.includes(null) ? null : entries;
}

// A playlist has nobody choosing.
function parseHistory(v, noChooser) {
  if (!Array.isArray(v) || v.length > 12) return null;
  const ok = v.every((h) => isObject(h) && isText(h.gameId, 30) && [...SEATS, 'draw'].includes(h.winner) && (noChooser ? h.chooser === null : SEATS.includes(h.chooser)));
  return ok ? v.map(({ gameId, winner, chooser }) => ({ gameId, winner, chooser })) : null;
}

// Only for show, so anything odd is simply dropped.
function cleanNotes(v) {
  if (!Array.isArray(v)) return null;
  return v.slice(0, NOTES_MAX).filter((x) => isObject(x) && isListed(x.gameId) && NOTE_KINDS.includes(x.kind) && SEATS.includes(x.seat) && [x.n, x.m, x.weight].every(isCount))
    .map(({ gameId, kind, seat, n, m, weight }) => ({ gameId, kind, seat, n, m, weight }));
}

export const cleanPlaylist = (v) => (Array.isArray(v) && v.length >= PLAYLIST_MIN && v.length <= PLAYLIST_MAX && v.every(isListed) ? [...v] : null);
// { mode } for one game, { modes: { gameId: mode } } for a playlist.
function cleanOptions(v) {
  if (!isObject(v)) return {};
  if (isObject(v.modes)) return { modes: Object.fromEntries(Object.entries(v.modes).filter(([id, mode]) => stylesOf(id)?.includes(mode))) };
  return isText(v.mode, 20) ? { mode: v.mode } : {};
}
const seatOrNull = (v) => (SEATS.includes(v) ? v : null);

export function parseSnapshot(v) {
  if (!isObject(v) || !isText(v.id, 40) || !isText(v.gameId, 30) || !isCount(v.gameNumber) || !SEATS.includes(v.starter)) return null;
  const entries = parseEntries(v.entries);
  const tally = seatCounts(v.tally, ['draw']);
  const isPlaylist = v.format === 'playlist';
  const history = parseHistory(v.history, isPlaylist || v.format === 'single');
  const playlist = isPlaylist ? cleanPlaylist(v.playlist) : null;
  if (isPlaylist && !playlist) return null;
  if (!Array.isArray(v.bans) || v.bans.length > 2 || !v.bans.every(isListed)) return null;
  if (!history || !Object.hasOwn(FORMATS, v.format) || !KINDS.includes(v.kind)) return null;
  if (v.format !== 'single' && !isPlaylist && (!SEATS.includes(v.firstChooser) || !SEATS.includes(v.chooser))) return null;
  if (!entries || !tally || !isObject(v.initial) || !isObject(v.names)) return null;
  return {
    id: v.id,
    mode: 'online',
    format: v.format,
    kind: v.kind,
    history,
    firstStarter: seatOrNull(v.firstStarter),
    firstChooser: seatOrNull(v.firstChooser),
    chooser: seatOrNull(v.chooser),
    pick: isListed(v.pick) ? v.pick : null,
    bans: [...v.bans],
    playlist,
    extra: v.extra === true || null,
    notes: cleanNotes(v.notes),
    gameId: v.gameId,
    gameNumber: v.gameNumber,
    starter: v.starter,
    level: null,
    options: cleanOptions(v.options),
    names: { host: cleanName(v.names.host), guest: cleanName(v.names.guest) },
    tally,
    initial: v.initial,
    entries,
  };
}

const person = (m) => (isText(m.version, 20) && isText(m.id, 40) ? { version: m.version, id: m.id, name: cleanName(m.name) } : null);
const place = (m) => (isText(m.matchId, 40) && isCount(m.gameNumber) ? { matchId: m.matchId, gameNumber: m.gameNumber } : null);

const PARSERS = {
  HELLO: (m) => (isText(m.version, 20) ? { version: m.version } : null),
  JOIN: person,
  WELCOME(m) {
    const who = person(m);
    return who && { ...who, pairKey: isText(m.pairKey, 40) ? m.pairKey : null };
  },
  NEXT: (m) => (isCount(m.gameNumber) ? { gameNumber: m.gameNumber } : null),
  ROOM_FULL: () => ({}),
  EVENT(m) {
    const where = place(m);
    const entry = parseEntry(m.entry);
    return where && entry ? { ...where, entry } : null;
  },
  SYNC(m) {
    const reply = m.reply === true;
    if (m.matchId === null) return { matchId: null, reply };
    const where = place(m);
    const counts = seatCounts(m.counts);
    return where && counts ? { ...where, counts, reply } : null;
  },
  MISSING(m) {
    const where = place(m);
    const entries = parseEntries(m.entries);
    return where && entries ? { ...where, entries } : null;
  },
  SNAPSHOT(m) {
    const match = parseSnapshot(m.match);
    return match ? { match, force: m.force === true } : null;
  },
  PAUSE: () => ({}),
  RESUME: () => ({}),
  READING: (m) => (isCount(m.gameNumber) ? { gameNumber: m.gameNumber, on: m.on === true } : null),
  REMATCH: () => ({}),
  REACT: (m) => (isCount(m.face) && m.face < 6 ? { face: m.face } : null),
  QUIT: () => ({}),
};

export function parseMessage(data) {
  try {
    if (!isObject(data) || !Object.hasOwn(PARSERS, data.type) || JSON.stringify(data).length > MAX_SIZE) return null;
    const body = PARSERS[data.type](data);
    return body && { type: data.type, ...body };
  } catch (err) {
    return null;
  }
}
