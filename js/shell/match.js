// match.js
// Everything between two players from sitting down to leaving. A match moves
// through steps, each with its own event log:
//
//   single:  game
//   quick5:  choose > game > choose > ... > choose > starter > game (> decider)
//
// 'choose' is picking the next game. 'starter' and 'decider' are Rock Paper
// Scissors: who starts the final game, and who wins if points end level.

import { GameLog, other } from './sync.js';
import { GAMES, getGame } from '../games/index.js';
import { randomText } from './rng.js';
import { FORMATS, standing, nextChooser, availableGames, pointsFor } from './series.js';

// Carried from step to step and saved. `gameNumber` counts steps.
// `gameId` is what runs in this step, `pick` the game chosen for the next.
// `tally` counts earlier games (single) or earlier matches (series).
const FIELDS = ['id', 'mode', 'format', 'level', 'names', 'tally', 'gameNumber', 'kind', 'gameId', 'starter', 'options',
  'firstStarter', 'firstChooser', 'chooser', 'pick', 'history'];

const toss = (random) => (random() < 0.5 ? 'host' : 'guest');
const gaveUp = (forfeit) => (forfeit && forfeit.reason !== 'timeouts' ? forfeit : null);

export class Match {
  constructor(setup, log) {
    FIELDS.forEach((field) => { this[field] = setup[field] ?? null; });
    this.log = log;
  }

  // The first step. Its code must be loaded: `gameId`, or 'choose' for a series.
  static create({ mode, format = 'single', gameId = null, level = null, options = {}, names, random = Math.random }) {
    const setup = { id: randomText(16), mode, format, level, names, tally: { host: 0, guest: 0, draw: 0 }, gameNumber: 0 };
    return Match.start(Match.#opening(setup, { gameId, options, starter: toss(random) }, random), random);
  }

  static #opening(setup, { gameId, options, starter }, random) {
    const base = { ...setup, gameNumber: setup.gameNumber + 1, history: [], firstStarter: starter, pick: null, chooser: null };
    if (setup.format === 'single') return { ...base, kind: 'game', gameId, options, starter, firstChooser: null };
    const chooser = toss(random);
    return { ...base, kind: 'choose', gameId: 'choose', options: {}, starter: chooser, chooser, firstChooser: chooser };
  }

  static start(setup, random = Math.random) {
    const rules = getGame(setup.gameId);
    const options = {
      choose: () => ({ available: availableGames(setup.history, setup.format, GAMES) }),
      starter: () => ({ target: 1 }),
      decider: () => ({ target: 2 }),
      game: () => ({ ...setup.options, samePhone: setup.mode === 'local' }),
    }[setup.kind]();
    return new Match(setup, new GameLog(rules, rules.createState({ starter: setup.starter, options, random })));
  }

  get rules() { return this.log.rules; }

  get state() { return this.log.state; }

  get isSeries() { return this.format !== 'single'; }

  get games() { return FORMATS[this.format].games; }

  // Finished games, including this one if it's over.
  results() {
    const outcome = this.kind === 'game' && this.log.outcome();
    return outcome ? [...this.history, { gameId: this.gameId, winner: outcome.winner, chooser: this.chooser }] : this.history;
  }

  // Which game of the series this is, from 1. Choosing counts towards the next.
  get round() { return this.history.length + 1; }

  get isFinal() { return this.isSeries && this.round === this.games; }

  // { winner, forfeit, decider } once there's nothing left to play.
  finished() {
    const outcome = this.log.outcome();
    if (!this.isSeries) return outcome && { winner: outcome.winner, forfeit: outcome.forfeit };
    const forfeit = this.log.abandoned || gaveUp(outcome?.forfeit);
    if (this.kind === 'decider' && outcome) return { winner: outcome.winner, decider: true, forfeit };
    const { winner } = standing(this.results(), this.games);
    if (this.kind === 'game' && outcome && winner && !gaveUp(outcome.forfeit)) return { winner };
    return forfeit ? { winner: other(forfeit.seat), forfeit } : null;
  }

  // Points in a series; otherwise games won.
  score() {
    if (this.isSeries) return standing(this.results(), this.games).points;
    const { host, guest } = this.totals();
    return { host, guest };
  }

  // The tally including this game or match, if it's over.
  totals() {
    const end = this.finished();
    return end ? { ...this.tally, [end.winner]: this.tally[end.winner] + 1 } : this.tally;
  }

  pointsJustWon() {
    const outcome = this.log.outcome();
    return this.isSeries && this.kind === 'game' && outcome ? pointsFor(outcome.winner, this.history.length, this.games) : null;
  }

  // Set once the last game has ended with points level.
  get needsDecider() { return this.isSeries && this.kind === 'game' && standing(this.results(), this.games).level; }

  // Who chooses after this game.
  get nextChooser() { return nextChooser(this.results(), this.games, this.firstChooser); }

  // The setup for the next step of a series, or null if this one isn't over
  // or nothing follows it. Pass it to Match.start once its code is loaded.
  plan(random = Math.random) {
    const outcome = this.log.outcome();
    if (!this.isSeries || !outcome || this.finished()) return null;
    const setup = { ...this.#fields(), gameNumber: this.gameNumber + 1, options: {}, history: this.results(), pick: null };
    const game = (gameId, starter) => ({ ...setup, kind: 'game', gameId, starter });
    if (this.kind === 'choose') {
      const { picked } = this.state;
      if (!this.isFinal) return game(picked, this.history.length % 2 ? other(this.firstStarter) : this.firstStarter);
      if (this.mode === 'local') return game(picked, toss(random)); // no passing back and forth for this
      return { ...setup, kind: 'starter', gameId: 'throw', starter: this.chooser, pick: picked };
    }
    if (this.kind === 'starter') return game(this.pick, outcome.winner);
    if (this.needsDecider) return { ...setup, kind: 'decider', gameId: 'throw', starter: this.nextChooser };
    const chooser = this.nextChooser;
    return { ...setup, kind: 'choose', gameId: 'choose', starter: chooser, chooser };
  }

  // The setup for playing again once finished: the same, or something else.
  planAgain({ format = this.format, gameId = this.gameId, options = this.options } = {}, random = Math.random) {
    // Wins only add up between matches of the same kind.
    const same = (format === 'single') === !this.isSeries;
    const setup = { ...this.#fields(), format, tally: same ? this.totals() : { host: 0, guest: 0, draw: 0 } };
    return Match.#opening(setup, { gameId, options, starter: other(this.firstStarter) }, random);
  }

  #fields() { return Object.fromEntries(FIELDS.map((field) => [field, this[field]])); }

  toSnapshot() {
    return { ...this.#fields(), initial: this.log.initial, entries: this.log.entries };
  }

  // Null unless the snapshot is one the rules could really have produced.
  static fromSnapshot(snapshot) {
    try {
      const rules = getGame(snapshot.gameId);
      const isGame = GAMES.some((g) => g.id === snapshot.gameId);
      const fits = { game: isGame, choose: snapshot.gameId === 'choose', starter: snapshot.gameId === 'throw' && !!snapshot.pick, decider: snapshot.gameId === 'throw' };
      if (!rules || !fits[snapshot.kind] || (snapshot.format === 'single' && snapshot.kind !== 'game')) return null;
      if (snapshot.history.length >= FORMATS[snapshot.format].games + (snapshot.kind === 'decider' ? 1 : 0)) return null;
      if (!rules.isValidState(snapshot.initial) || snapshot.initial.starter !== snapshot.starter) return null;
      const log = GameLog.replay(rules, snapshot.initial, snapshot.entries);
      return log && new Match(snapshot, log);
    } catch (err) {
      return null;
    }
  }
}
