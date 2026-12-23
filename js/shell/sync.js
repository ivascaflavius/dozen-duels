// sync.js
// The event log of one game. Both phones apply the same entries through the
// game's own rules, so they always reach the same state.
//
// Each entry carries `n` (its seat's own counter) and `after` (how many of the
// other seat's entries had been applied when it was made). An entry waits
// until everything it depends on has arrived.

const TIMEOUTS_TO_FORFEIT = 3;
const MAX_HELD = 200;
export const other = (seat) => (seat === 'host' ? 'guest' : 'host');

export class GameLog {
  constructor(rules, initial) {
    this.rules = rules;
    this.initial = initial;
    this.state = initial;
    this.entries = [];
    this.counts = { host: 0, guest: 0 };
    this.timeouts = { host: 0, guest: 0 }; // in a row
    this.forfeit = null; // { seat, reason: 'quit' | 'claim' | 'timeouts' }
    this.abandoned = null; // the same, for someone leaving after the game was over
    this.held = [];
  }

  // Rebuilds a log from saved or received entries; null if any don't fit.
  static replay(rules, initial, entries) {
    const log = new GameLog(rules, initial);
    for (const entry of entries) if (log.receive(entry) !== 'applied') return null;
    return log;
  }

  outcome() {
    if (this.forfeit) return { winner: other(this.forfeit.seat), detail: '', forfeit: this.forfeit };
    return this.rules.result(this.state);
  }

  activeSeats() {
    return this.outcome() ? [] : this.rules.activeSeats(this.state);
  }

  // A new event made on this phone. Returns the entry to send, or null.
  play(seat, event, auto = false) {
    const entry = { seat, n: this.counts[seat] + 1, after: this.counts[other(seat)], event };
    if (auto) entry.auto = true;
    return this.#apply(entry) ? entry : null;
  }

  // An entry from elsewhere: 'applied', 'duplicate', 'held' or 'illegal'.
  receive(entry) {
    if (entry.n <= this.counts[entry.seat]) return 'duplicate';
    if (!this.#isDue(entry)) {
      const known = this.held.some((e) => e.seat === entry.seat && e.n === entry.n);
      if (!known && this.held.length < MAX_HELD) this.held.push(entry);
      return 'held';
    }
    if (!this.#apply(entry)) return 'illegal';
    for (let next = this.#takeDue(); next; next = this.#takeDue()) if (!this.#apply(next)) return 'illegal';
    return 'applied';
  }

  missingFrom(counts) {
    return this.entries.filter((e) => e.n > counts[e.seat]);
  }

  #isDue(entry) {
    return entry.n === this.counts[entry.seat] + 1 && entry.after <= this.counts[other(entry.seat)];
  }

  #takeDue() {
    this.held = this.held.filter((e) => e.n > this.counts[e.seat]);
    const index = this.held.findIndex((e) => this.#isDue(e));
    return index < 0 ? null : this.held.splice(index, 1)[0];
  }

  #apply(entry) {
    const { seat, event } = entry;
    const over = !!this.outcome();
    const gone = { '@quit': { seat, reason: 'quit' }, '@claim': { seat: other(seat), reason: 'claim' } }[event.type];
    // Something played just before a forfeit was known still counts as
    // received, but changes nothing.
    if (gone && over) this.abandoned ||= gone;
    else if (gone) this.forfeit = gone;
    else if (!over) {
      if (event.seat !== seat) return false;
      const next = this.rules.reduce(this.state, event);
      if (next === this.state) return false;
      this.state = next;
      this.timeouts[seat] = entry.auto ? this.timeouts[seat] + 1 : 0;
      if (this.timeouts[seat] >= TIMEOUTS_TO_FORFEIT && !this.rules.result(next)) this.forfeit = { seat, reason: 'timeouts' };
    }
    this.counts[seat] = entry.n;
    this.entries.push(entry);
    return true;
  }
}
