// match.js
// A run of games between the same two players: who starts each one and the
// running tally. Pure apart from the IDs. Series scoring, bans and choosing
// arrive in stage 2.

import { GameLog, other } from './sync.js';
import { getGame } from '../games/index.js';
import { randomText } from './rng.js';

export class Match {
  constructor({ id, mode, gameId, gameNumber, starter, level = null, options = {}, names, tally }, log) {
    Object.assign(this, { id, mode, gameId, gameNumber, starter, level, options, names, tally, log });
  }

  // The game's code must already be loaded.
  static create({ mode, gameId, level, options, names, random = Math.random }) {
    const starter = random() < 0.5 ? 'host' : 'guest';
    const setup = { id: randomText(16), mode, gameId, gameNumber: 1, starter, level, options, names, tally: { host: 0, guest: 0, draw: 0 } };
    return Match.#start(setup, random);
  }

  static #start(setup, random) {
    const rules = getGame(setup.gameId);
    const options = { ...setup.options, samePhone: setup.mode === 'local' };
    return new Match(setup, new GameLog(rules, rules.createState({ starter: setup.starter, options, random })));
  }

  get rules() { return this.log.rules; }

  get state() { return this.log.state; }

  // Including the current game, once it's over.
  score() {
    const outcome = this.log.outcome();
    return outcome ? { ...this.tally, [outcome.winner]: this.tally[outcome.winner] + 1 } : this.tally;
  }

  nextGame({ gameId = this.gameId, options = this.options, random = Math.random } = {}) {
    const { id, mode, level, names } = this;
    return Match.#start({ id, mode, level, names, gameId, options, tally: this.score(), gameNumber: this.gameNumber + 1, starter: other(this.starter) }, random);
  }

  toSnapshot() {
    const { id, mode, gameId, gameNumber, starter, level, options, names, tally, log } = this;
    return { id, mode, gameId, gameNumber, starter, level, options, names, tally, initial: log.initial, entries: log.entries };
  }

  // Null unless the snapshot is one the rules could really have produced.
  static fromSnapshot(snapshot) {
    try {
      const rules = getGame(snapshot.gameId);
      if (!rules || !rules.isValidState(snapshot.initial) || snapshot.initial.starter !== snapshot.starter) return null;
      const log = GameLog.replay(rules, snapshot.initial, snapshot.entries);
      return log && new Match(snapshot, log);
    } catch (err) {
      return null;
    }
  }
}
