// friends.js
// People played online before, so they can meet again without a code. The host
// makes a random pair key the first time; both phones keep it, and it names a
// private room only those two can work out.

import { read, write } from './save.js';
import { cleanName } from './messages.js';
import { randomText } from './rng.js';

const KEY = 'friends.v1';
const LIMIT = 30;
const isKey = (v) => typeof v === 'string' && /^[a-z0-9]{20,40}$/.test(v);

// Most recent first.
export function getFriends() {
  const saved = read(KEY);
  if (!Array.isArray(saved)) return [];
  return saved.filter((f) => f && typeof f.id === 'string' && isKey(f.pairKey)).map((f) => ({ id: f.id, name: cleanName(f.name), pairKey: f.pairKey }));
}

export const findFriend = (id) => getFriends().find((f) => f.id === id) || null;

export function rememberFriend({ id, name, pairKey }) {
  if (!isKey(pairKey)) return;
  write(KEY, [{ id, name, pairKey }, ...getFriends().filter((f) => f.id !== id)].slice(0, LIMIT));
}

export const forgetFriend = (id) => write(KEY, getFriends().filter((f) => f.id !== id));

export const pairKeyFor = (id) => findFriend(id)?.pairKey || randomText(32);

export const pairRoom = (pairKey) => `pair-${pairKey}`;

// Both phones must agree on who hosts without talking first.
export const pairRole = (myId, friendId) => (myId < friendId ? 'host' : 'guest');
