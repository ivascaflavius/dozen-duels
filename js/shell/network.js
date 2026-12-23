// network.js
// The only file that talks to Trystero. Everything else sees the small
// transport object returned by openRoom().

import { randomText } from './rng.js';

const TRYSTERO_URL = 'https://esm.sh/trystero@0.20.0/torrent';
const APP_ID = 'dozen-duels-v1'; // never the same as Ladders & Fangs
// No TURN relay yet: stage 1 measures whether one is needed (SPEC 9).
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

let library = null;
function loadLibrary() {
  // A failed download may be tried again.
  library ||= import(TRYSTERO_URL).catch((err) => { library = null; throw err; });
  return library;
}

export async function openRoom(code) {
  const { joinRoom, getRelaySockets } = await loadLibrary();
  const room = joinRoom({ appId: APP_ID, rtcConfig: RTC_CONFIG }, code);
  const [send, receive] = room.makeAction('msg');
  return {
    send(data, peerId) { Promise.resolve(send(data, peerId)).catch(() => {}); },
    peers: () => Object.keys(room.getPeers()),
    onMessage: (fn) => receive(fn),
    onPeerJoin: (fn) => room.onPeerJoin(fn),
    onPeerLeave: (fn) => room.onPeerLeave(fn),
    leave: () => room.leave(),
    // How many matchmaking servers we're in touch with.
    serversOpen: () => Object.values(getRelaySockets?.() || {}).filter((s) => s?.readyState === 1).length,
    async linkType(peerId) {
      const stats = await room.getPeers()[peerId]?.getStats();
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
