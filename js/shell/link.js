// link.js
// Keeps two phones' copies of a match the same: finding each other in the
// room, locking it to two players, sending events, and catching up after a
// dropped connection. Knows nothing about screens or WebRTC.
//
//   host: HELLO  ->  guest: JOIN  ->  host: WELCOME (or ROOM_FULL)
//   guest: SYNC  ->  each side sends what the other lacks

import { APP_VERSION } from '../version.js';
import { parseMessage } from './messages.js';
import { Match } from './match.js';
import { loadGame, isGame } from '../games/index.js';

const HELLO_EVERY_MS = 3000;
const REACT_EVERY_MS = 800; // more often than this is ignored

export class Link {
  // transport: { send(data, peerId), peers(), onMessage(fn), onPeerJoin(fn), onPeerLeave(fn), leave() }
  // handlers:  { createMatch(guestName), onChange(), onNext(gameNumber), onReaction(face), onNote(text), pairKeyFor(id), onFriend({ id, name, pairKey }) }
  constructor({ role, transport, me, opponentId = null, match = null, version = APP_VERSION }, handlers) {
    Object.assign(this, { role, transport, me, opponentId, match, version, handlers });
    this.status = 'waiting'; // waiting | connected | lost | full | version | left
    this.peerId = null;
    this.opponentPaused = false;
    this.opponentReading = false; // the quick help before a game
    this.opponentWantsRematch = false;
    this.paused = false;
    this.reading = false;
    this.queue = Promise.resolve();
    // One at a time and in order, since a snapshot may need to load a game.
    transport.onMessage((data, peerId) => {
      this.queue = this.queue.then(() => this.#receive(data, peerId)).catch(() => this.#note('message failed'));
    });
    transport.onPeerJoin((peerId) => { this.#note('phone found'); this.#greet(peerId); });
    transport.onPeerLeave((peerId) => this.#peerLeft(peerId));
    if (role === 'host') {
      this.greeter = setInterval(() => { if (!this.peerId) transport.peers().forEach((id) => this.#greet(id)); }, HELLO_EVERY_MS);
    }
  }

  get seat() { return this.role; }

  sendEntry(entry) { this.#send({ type: 'EVENT', ...this.#place(), entry }); }

  setPaused(paused) {
    this.paused = paused;
    this.#send({ type: paused ? 'PAUSE' : 'RESUME' });
  }

  setReading(on) {
    this.reading = on;
    this.#sendReading();
  }

  #sendReading() { this.#send({ type: 'READING', gameNumber: this.match.gameNumber, on: this.reading }); }

  // Guest: asks the host to move the series on.
  requestNext() { this.#send({ type: 'NEXT', gameNumber: this.match.gameNumber }); }

  react(face) { this.#send({ type: 'REACT', face }); }

  requestRematch() { this.#send({ type: 'REMATCH' }); }

  // Host only: moves both phones on to a new game.
  startMatch(match) {
    this.match = match;
    this.opponentWantsRematch = false;
    this.opponentReading = false;
    this.#send({ type: 'SNAPSHOT', match: match.toSnapshot() });
  }

  // Tells the other phone we've gone for good, then leaves the room.
  async leave({ quit = false } = {}) {
    clearInterval(this.greeter);
    if (quit && this.peerId) {
      this.#send({ type: 'QUIT' });
      await new Promise((resolve) => { setTimeout(resolve, 400); }); // let it go out
    }
    this.closed = true;
    this.transport.leave();
  }

  #note(text) { this.handlers.onNote?.(text); }

  #place() { return { matchId: this.match.id, gameNumber: this.match.gameNumber }; }

  #send(message, peerId = this.peerId) {
    if (peerId && !this.closed) this.transport.send(message, peerId);
  }

  #greet(peerId) {
    if (this.role === 'host') this.#send({ type: 'HELLO', version: this.version }, peerId);
  }

  #peerLeft(peerId) {
    if (peerId !== this.peerId) return;
    this.peerId = null;
    this.#note('connection lost');
    if (this.status === 'connected') this.status = 'lost';
    this.opponentPaused = false;
    this.opponentReading = false;
    this.handlers.onChange();
  }

  #identity() { return { version: this.version, id: this.me.id, name: this.me.name }; }

  #setStatus(status) {
    if (this.status === status) return;
    this.status = status;
    this.#note(status);
    this.handlers.onChange();
  }

  #connect(peerId, { id, name }) {
    this.peerId = peerId;
    this.opponentId = id;
    this.opponentName = name;
    this.opponentPaused = false;
    if (this.match) this.match.names = { ...this.match.names, [this.role === 'host' ? 'guest' : 'host']: name };
    this.#setStatus('connected');
  }

  async #receive(data, peerId) {
    if (this.closed) return;
    const m = parseMessage(data);
    if (!m) { this.#note('ignored a bad message'); return; }

    if (m.type === 'HELLO') {
      // Answered even when already connected: a host that reloaded comes back
      // as a new peer before the old one has timed out.
      if (this.role !== 'guest') return;
      this.#send({ type: 'JOIN', ...this.#identity() }, peerId);
      if (m.version !== this.version && !this.peerId) this.#setStatus('version');
      return;
    }
    if (m.type === 'JOIN') {
      if (this.role !== 'host') return;
      if (this.opponentId && m.id !== this.opponentId) { this.#send({ type: 'ROOM_FULL' }, peerId); return; }
      if (m.version !== this.version) { this.#setStatus('version'); return; }
      this.#connect(peerId, m);
      const pairKey = this.handlers.pairKeyFor?.(m.id) || null;
      this.#send({ type: 'WELCOME', ...this.#identity(), pairKey });
      if (pairKey) this.handlers.onFriend({ id: m.id, name: m.name, pairKey });
      if (this.paused) this.#send({ type: 'PAUSE' });
      if (this.reading) this.#sendReading();
      return;
    }
    if (m.type === 'WELCOME') {
      if (this.role !== 'guest' || m.version !== this.version || (this.opponentId && m.id !== this.opponentId)) return;
      this.#connect(peerId, m);
      if (m.pairKey) this.handlers.onFriend?.({ id: m.id, name: m.name, pairKey: m.pairKey });
      this.#sendSync();
      if (this.paused) this.#send({ type: 'PAUSE' });
      if (this.reading) this.#sendReading();
      return;
    }
    if (m.type === 'ROOM_FULL') {
      if (this.role === 'guest' && !this.peerId) this.#setStatus('full');
      return;
    }

    if (peerId !== this.peerId) return; // only the locked-in opponent from here on
    await this.#fromOpponent(m);
  }

  async #fromOpponent(m) {
    switch (m.type) {
      case 'SYNC': this.#onSync(m); return;
      case 'SNAPSHOT': await this.#onSnapshot(m); return;
      case 'EVENT':
        if (m.entry.seat !== this.role) this.#onEntries(m, [m.entry]);
        return;
      case 'MISSING': this.#onEntries(m, m.entries); return;
      case 'PAUSE': this.opponentPaused = true; break;
      case 'RESUME': this.opponentPaused = false; break;
      case 'READING':
        if (!this.match || m.gameNumber !== this.match.gameNumber) return;
        this.opponentReading = m.on;
        break;
      case 'REMATCH': this.opponentWantsRematch = true; break;
      case 'NEXT': if (this.role === 'host') this.handlers.onNext?.(m.gameNumber); return;
      case 'REACT':
        if (Date.now() - (this.reactedAt || 0) < REACT_EVERY_MS) return;
        this.reactedAt = Date.now();
        this.handlers.onReaction?.(m.face);
        return;
      case 'QUIT': this.#setStatus('left'); return;
      default: return;
    }
    this.handlers.onChange();
  }

  #sendSync(reply = false) {
    this.#send(this.match ? { type: 'SYNC', ...this.#place(), counts: this.match.log.counts, reply } : { type: 'SYNC', matchId: null, reply });
  }

  #onSync(m) {
    const { match } = this;
    if (!match) {
      if (m.matchId === null && this.role === 'host') {
        this.startMatch(this.handlers.createMatch(this.opponentName));
        this.handlers.onChange();
      } else if (m.matchId !== null && !m.reply) this.#sendSync(true);
      return;
    }
    const sameMatch = m.matchId === match.id;
    const ahead = m.matchId === null || (sameMatch ? match.gameNumber > m.gameNumber : this.role === 'host');
    if (ahead) { this.#send({ type: 'SNAPSHOT', match: match.toSnapshot() }); return; }
    if (sameMatch && match.gameNumber === m.gameNumber) {
      const entries = match.log.missingFrom(m.counts);
      if (entries.length) this.#send({ type: 'MISSING', ...this.#place(), entries });
    }
    if (!m.reply) this.#sendSync(true);
  }

  async #onSnapshot({ match: snapshot, force }) {
    const { match } = this;
    const newer = !match || (snapshot.id === match.id && snapshot.gameNumber > match.gameNumber);
    const fromHost = this.role === 'guest' && (snapshot.id !== match?.id || force);
    if (!isGame(snapshot.gameId) || !(newer || fromHost)) return;
    await loadGame(snapshot.gameId);
    if (this.closed) return;
    const next = Match.fromSnapshot(snapshot);
    if (!next) { this.#note('ignored a bad snapshot'); return; }
    this.match = next;
    this.opponentWantsRematch = false;
    this.opponentReading = false;
    this.handlers.onChange();
  }

  #onEntries(m, entries) {
    const { match } = this;
    if (!match || m.matchId !== match.id || m.gameNumber !== match.gameNumber) {
      // An event for a game we haven't heard of yet: ask to catch up.
      if (!match || (m.matchId === match.id && m.gameNumber > match.gameNumber)) this.#sendSync();
      return;
    }
    const results = entries.map((entry) => match.log.receive(entry));
    if (results.includes('illegal')) {
      this.#note('copies differed');
      // The host's copy settles it.
      if (this.role === 'host') this.#send({ type: 'SNAPSHOT', match: match.toSnapshot(), force: true });
    } else if (match.log.held.length) this.#sendSync();
    if (results.includes('applied')) this.handlers.onChange();
  }
}
