// diagnostics.js
// What happened with the connection, for the Connection details screen. Holds
// no names, IP addresses, player IDs or room codes, so it's safe to share.
// Nothing is sent anywhere.

import { APP_VERSION } from '../version.js';

const MAX_NOTES = 40;
const fresh = () => ({ state: 'not used', link: 'unknown', connectSeconds: null, failure: null, servers: null, startedAt: null, notes: [] });
let data = fresh();

export function startAttempt(role) {
  const { failure } = data; // still worth seeing after a retry
  data = { ...fresh(), failure, startedAt: Date.now(), state: 'connecting' };
  note(`started as ${role}`);
}

export function note(text) {
  const seconds = data.startedAt ? ((Date.now() - data.startedAt) / 1000).toFixed(1) : '0.0';
  data.notes = [...data.notes, `${seconds}s ${text}`].slice(-MAX_NOTES);
}

export const set = (values) => { data = { ...data, ...values }; };

export function connected() {
  data.state = 'connected';
  data.connectSeconds ??= Math.round((Date.now() - data.startedAt) / 100) / 10;
}

export function failed(reason) {
  set({ state: 'failed', failure: reason });
  note(`failed: ${reason}`);
}

export const current = () => data;

export function asText(browser = globalThis.navigator?.userAgent || 'unknown') {
  return [
    `Dozen Duels ${APP_VERSION}`,
    `State: ${data.state}`,
    `Link: ${data.link}`,
    `Matchmaking servers reached: ${data.servers ?? 'unknown'}`,
    `Time to connect: ${data.connectSeconds === null ? 'never connected' : `${data.connectSeconds}s`}`,
    `Last failure: ${data.failure || 'none'}`,
    `Browser: ${browser}`,
    '',
    ...data.notes,
  ].join('\n');
}
