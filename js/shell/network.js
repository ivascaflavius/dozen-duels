// network.js
// The only file that talks to Trystero. Everything else sees the small
// transport object returned by openRoom().

import { randomText } from './rng.js';

const TRYSTERO_URL = 'https://esm.sh/trystero@0.20.0/es2022/torrent.bundle.mjs';
const APP_ID = 'dozen-duels-v1'; // never the same as Ladders & Fangs
// Checked in December 2026. Two of Trystero's own four no longer answer.
const SERVERS = ['wss://tracker.webtorrent.dev', 'wss://tracker.openwebtorrent.com', 'wss://tracker.novage.com.ua'];
// No TURN relay, so some mobile networks may block the connection (SPEC 9).
const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};

export const CODE_LENGTH = 5;
const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // no 0/O or 1/I
export const newRoomCode = () => randomText(CODE_LENGTH, CODE_ALPHABET);
export const cleanCode = (text) => String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);

// Each connection runs in a hidden frame of its own. Browsers hide local
// addresses behind temporary names that can stop working after two minutes, and
// only a new page gets new ones. Removing the frame also closes everything
// Trystero leaves open.
async function openFrame(code) {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.title = '';
  document.body.append(frame);
  try {
    const load = new frame.contentWindow.Function('url', 'return import(url)');
    const { joinRoom, getRelaySockets } = await load(TRYSTERO_URL);
    const room = joinRoom({ appId: APP_ID, rtcConfig: RTC_CONFIG, relayUrls: SERVERS, relayRedundancy: SERVERS.length }, code);
    const [send, receive] = room.makeAction('msg');
    return { frame, room, send, receive, sockets: () => Object.values(getRelaySockets()) };
  } catch (err) {
    frame.remove();
    throw err;
  }
}

function closeFrame({ frame, room }) {
  Promise.resolve(room.leave()).catch(() => {}).then(() => setTimeout(() => frame.remove(), 200));
}

// While nobody is connected the room is reopened every `retryMs`, since one
// failed try is otherwise not repeated for a minute or two.
export async function openRoom(code, { retryMs, onNote = () => {} }) {
  const on = { message() {}, join() {}, leave() {} };
  const peers = () => Object.keys(current.room.getPeers());
  let current = null;
  let closed = false;
  let blocked = 0;
  let openedAt = 0;

  function use(opened) {
    current = opened;
    openedAt = Date.now();
    opened.receive((data, peerId) => { if (current === opened) on.message(data, peerId); });
    opened.room.onPeerJoin((peerId) => { if (current === opened) on.join(peerId); });
    opened.room.onPeerLeave((peerId) => { if (current === opened) { openedAt = Date.now(); on.leave(peerId); } });
    opened.frame.contentWindow.addEventListener('error', (e) => {
      // The other phone was found, but no direct link could be made to it.
      if (/connection failed/i.test(e.message) && current === opened && !peers().length) { blocked++; onNote('direct link failed'); }
    });
  }

  use(await openFrame(code));
  let opening = false;
  const retry = setInterval(async () => {
    if (opening || peers().length || Date.now() - openedAt < retryMs) return;
    opening = true;
    const next = await openFrame(code).catch(() => null);
    opening = false;
    if (!next) return;
    if (closed || peers().length) { closeFrame(next); return; } // too late, or just connected
    closeFrame(current);
    use(next);
    onNote('trying again');
  }, 1000);

  return {
    send(data, peerId) { Promise.resolve(current.send(data, peerId)).catch(() => {}); },
    peers,
    onMessage(fn) { on.message = fn; },
    onPeerJoin(fn) { on.join = fn; },
    onPeerLeave(fn) { on.leave = fn; },
    leave() { closed = true; clearInterval(retry); closeFrame(current); },
    // How many matchmaking servers we're in touch with.
    serversOpen: () => current.sockets().filter((s) => s?.readyState === 1).length,
    wasBlocked: () => blocked > 0,
    async linkType(peerId) {
      const stats = await current.room.getPeers()[peerId]?.getStats();
      return stats ? describeLink([...stats.values()]) : 'unknown';
    },
  };
}

// 'relay' if either end goes through a TURN server, otherwise 'direct'.
export function describeLink(reports) {
  const byId = new Map(reports.map((r) => [r.id, r]));
  const transport = reports.find((r) => r.type === 'transport' && r.selectedCandidatePairId);
  const pair = transport ? byId.get(transport.selectedCandidatePairId)
    : reports.find((r) => r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected));
  if (!pair) return 'unknown';
  const ends = [byId.get(pair.localCandidateId), byId.get(pair.remoteCandidateId)];
  return ends.some((c) => c?.candidateType === 'relay') ? 'relay' : 'direct';
}
