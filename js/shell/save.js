// save.js
// Everything kept on this device. All keys start with "dozenDuels." because
// Ladders & Fangs shares the same address, and so the same storage.

import { cleanName, parseSnapshot, cleanPlaylist } from './messages.js';
import { randomText } from './rng.js';
import { isDay } from './daily.js';

const PREFIX = 'dozenDuels.';

export function read(key) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key));
  } catch (err) {
    return null;
  }
}

export function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (err) {
    /* storage is full or blocked: the game still works, it just isn't saved */
  }
}

// ---- settings
const DEFAULTS = { name: '', rivalName: '', theme: 'auto', language: null, timer: false, level: 'normal', format: 'quick5', game: 'tic-tac-toe', styles: {}, volume: 80, music: 40, muted: false, reactions: true, help: 'first', helped: [], playlist: [], finished: false, installLater: false };
let settings = { ...DEFAULTS, ...read('settings.v1') };

export const getSettings = () => settings;

export function changeSettings(changes) {
  settings = { ...settings, ...changes };
  write('settings.v1', settings);
}

// ---- who this phone is, so it can get back into a room
export function myself() {
  let id = read('player.v1');
  if (typeof id !== 'string' || id.length < 16) {
    id = randomText(24);
    write('player.v1', id);
  }
  return { id, name: cleanName(settings.name) };
}

// ---- unfinished matches: 'local' (also the computer), 'today' (the daily
// challenge) and 'online'
// local:  { match }
// online: { role, code | null, friendId | null, opponentId, format, game, options, over, match | null }
export function saveSlot(slot, value) {
  write(`${slot}.v1`, value && { ...value, savedAt: Date.now() });
}

export function loadSlot(slot) {
  const saved = read(`${slot}.v1`);
  if (!saved || typeof saved !== 'object') return null;
  if (saved.match) {
    const clean = parseSnapshot(saved.match);
    if (!clean) return null;
    saved.match = { ...clean, mode: saved.match.mode, level: saved.match.level, daily: isDay(saved.match.daily) ? saved.match.daily : null };
  }
  saved.playlist = cleanPlaylist(saved.playlist);
  return slot !== 'online' && !saved.match ? null : saved;
}
