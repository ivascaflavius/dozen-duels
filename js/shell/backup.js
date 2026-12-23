// backup.js
// Everything worth keeping, as one piece of text. Restoring adds to what's
// already here and never takes anything away.

import { read, write, getSettings, changeSettings, myself } from './save.js';
import { cleanName } from './messages.js';
import { getFriends, rememberFriend } from './friends.js';
import { getLines, getNames, mergeRecords } from './records.js';
import { getDailies, mergeDailies } from './daily.js';

const APP = 'dozen-duels';
const MAX_SIZE = 2 * 1024 * 1024;

export function makeBackup(now = new Date()) {
  const { id, name } = myself();
  return JSON.stringify({ app: APP, backup: 1, made: now.toISOString(), player: { id, name }, friends: getFriends(), records: getLines(), names: getNames(), daily: getDailies() });
}

// True if it was a backup. Every part checks its own data and drops the rest.
export function restoreBackup(text) {
  let data;
  try {
    data = text.length <= MAX_SIZE && JSON.parse(text);
  } catch (err) {
    return false;
  }
  if (data?.app !== APP || data.backup !== 1) return false;
  // Friends know this player by ID, and so their private room too. On a phone
  // that has met nobody yet the old ID comes back, and the friends with it.
  // Otherwise it keeps its own, and old friends need a room code once more.
  const { id, name } = data.player || {};
  const goodId = typeof id === 'string' && /^[a-z0-9]{16,40}$/.test(id);
  if (goodId && (!getFriends().length || id === read('player.v1'))) {
    write('player.v1', id);
    const known = getFriends().map((f) => f.id);
    const friends = Array.isArray(data.friends) ? data.friends : [];
    friends.filter((f) => f && typeof f.id === 'string' && f.id.length <= 40 && !known.includes(f.id)).reverse()
      .forEach((f) => rememberFriend({ id: f.id, name: cleanName(f.name), pairKey: f.pairKey }));
  }
  if (!getSettings().name && typeof name === 'string') changeSettings({ name: cleanName(name) });
  mergeRecords(data.records, data.names);
  mergeDailies(data.daily);
  return true;
}
