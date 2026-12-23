// match.js
// Everything between two players from sitting down to leaving. A match moves
// through steps, each with its own event log:
//
//   single:  game
//   quick5:  ban > choose > game > choose > ... > choose > starter > game (> decider)
//   ten:     the same
//   dozen:   the same without 'ban'
//   playlist: game > game > ... > starter > game (> decider)
//
// 'ban' is each player ruling out a game. 'choose' is picking the next one. 'starter' and 'decider' are Rock Paper
// Scissors: who starts the final game, and who wins if points end level.

import { GameLog, other } from './sync.js';
import { GAMES, getGame, cleanStyle } from '../games/index.js';
import { randomText } from './rng.js';
import { dailyRandom, isDay } from './daily.js';
import { FORMATS, standing, nextChooser, availableGames, pointsFor, hasBans } from './series.js';

// Carried from step to step and saved. `gameNumber` counts steps.
// `gameId` is what runs in this step, `pick` the game chosen for the next.
// `bans` lists the games ruled out, `playlist` the games in order for that format.
// `daily` is the date, if this is a daily challenge.
// `extra` means the winner is already settled and the rest is just for fun.
// `tally` counts earlier games (single) or earlier matches (series).
const FIELDS = ['id', 'mode', 'format', 'level', 'names', 'tally', 'gameNumber', 'kind', 'gameId', 'starter', 'options',
  'firstStarter', 'firstChooser', 'chooser', 'pick', 'history', 'bans', 'playlist', 'daily', 'extra'];

const toss = (random) => (random() < 0.5 ? 'host' : 'guest');

// What a match opens with, so its code can be loaded first.
export const openingStep = ({ format, gameId = null, playlist = null }) => {
  if (format === 'single') return gameId;
  if (format === 'playlist') return playlist[0];
  return hasBans(format, GAMES) ? 'ban' : 'choose';
};
// A playlist has a style for each game in it: { modes }. Otherwise it's { mode }.
const styleFor = ({ gameId, options }) => options?.modes?.[gameId] || options?.mode;
const gaveUp = (forfeit) => (forfeit && forfeit.reason !== 'timeouts' ? forfeit : null);

export class Match {
  constructor(setup, log) {
    FIELDS.forEach((field) => { this[field] = setup[field] ?? null; });
    this.log = log;
  }

  // The first step. Its code, from openingStep(), must be loaded.
  static create({ mode, format = 'single', gameId = null, playlist = null, level = null, options = {}, names, daily = null, random = Math.random }) {
    const luck = daily ? dailyRandom(daily, 'opening') : random;
    const setup = { id: randomText(16), mode, format, level, names, daily, tally: { host: 0, guest: 0, draw: 0 }, gameNumber: 0 };
    return Match.start(Match.#opening(setup, { gameId, options, playlist, starter: toss(luck) }, luck), random);
  }

  static #opening(setup, { gameId, options, playlist, starter }, random) {
    const base = { ...setup, gameNumber: setup.gameNumber + 1, history: [], bans: [], playlist: null, firstStarter: starter, pick: null, chooser: null, extra: null };
    const first = openingStep({ format: setup.format, gameId, playlist });
    if (setup.format === 'single') return { ...base, kind: 'game', gameId, options, starter, firstChooser: null };
    if (setup.format === 'playlist') return { ...base, kind: 'game', gameId: first, options, starter, playlist, firstChooser: null };
    const chooser = toss(random);
    return { ...base, kind: first, gameId: first, options: {}, starter: chooser, chooser, firstChooser: chooser };
  }

  static start(setup, random = Math.random) {
    const rules = getGame(setup.gameId);
    const options = {
      ban: () => ({ games: GAMES.map((g) => g.id) }),
      choose: () => ({ available: availableGames(setup.history, setup.format, GAMES, setup.bans) }),
      starter: () => ({ target: 1 }),
      decider: () => ({ target: 2 }),
      game: () => ({ mode: cleanStyle(setup.gameId, styleFor(setup)), samePhone: setup.mode === 'local' }),
    }[setup.kind]();
    const luck = setup.daily ? dailyRandom(setup.daily, `start ${setup.gameNumber}`) : random;
    return new Match(setup, new GameLog(rules, rules.createState({ starter: setup.starter, options, random: luck })));
  }

  get rules() { return this.log.rules; }

  get state() { return this.log.state; }

  get isSeries() { return this.format !== 'single'; }

  get games() { return this.playlist ? this.playlist.length : FORMATS[this.format].games; }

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
    if (this.extra) {
      const { winner } = standing(this.history, this.games); // nothing can change it now
      if (forfeit) return { winner, forfeit };
      return this.kind === 'game' && outcome && !this.gamesLeft ? { winner } : null;
    }
    if (this.kind === 'decider' && outcome) return { winner: outcome.winner, decider: true, forfeit };
    const { winner } = standing(this.results(), this.games);
    if (this.kind === 'game' && outcome && winner && !gaveUp(outcome.forfeit)) return { winner };
    return forfeit ? { winner: other(forfeit.seat), forfeit } : null;
  }

  get gamesLeft() { return this.isSeries ? this.games - this.results().length : 0; }

  // Won with games to spare, which can still be played for fun.
  get canPlayOn() {
    const end = !this.extra && this.gamesLeft > 0 && this.finished();
    return !!end && !end.forfeit;
  }

  // How far undoing would go back: this seat's last move and all that came
  // after it. Null if there's nothing, or if something in there gave away a
  // secret, was luck, or was a test of skill.
  undoPoint(seat) {
    const { entries } = this.log;
    const index = entries.findLastIndex((entry) => entry.seat === seat);
    if (index < 0 || this.daily || this.log.outcome()) return null;
    return entries.slice(index).every(({ event }) => this.rules.canUndo?.(event)) ? index : null;
  }

  undo(seat) {
    const index = this.undoPoint(seat);
    if (index === null) return false;
    this.log = GameLog.replay(this.rules, this.log.initial, this.log.entries.slice(0, index));
    return true;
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

  // The next game of a playlist, if this one isn't the last.
  get nextUp() { return this.playlist?.[this.results().length] || null; }

  // Who chooses after this game.
  get nextChooser() { return nextChooser(this.results(), this.games, this.firstChooser); }

  // The setup for the next step of a series, or null if this one isn't over
  // or nothing follows it. `playOn` carries on after an early win. Pass it to Match.start once its code is loaded.
  plan(random = Math.random, { playOn = false } = {}) {
    const outcome = this.log.outcome();
    if (!this.isSeries || !outcome || (playOn ? !this.canPlayOn : this.finished())) return null;
    // A playlist's options hold throughout. Otherwise they come with the
    // choice of a game, and wait while a throw decides who starts it.
    const keeps = this.playlist || this.kind === 'starter';
    const options = (keeps ? this.options : this.kind === 'choose' && this.state.mode && { mode: this.state.mode }) || {};
    const setup = { ...this.#fields(), gameNumber: this.gameNumber + 1, options, history: this.results(), pick: null, extra: this.extra || playOn || null };
    const game = (gameId, starter) => ({ ...setup, kind: 'game', gameId, starter });
    // What follows once the next game is known. It will be number `index`, from 0.
    const lead = (picked, index) => {
      if (index < this.games - 1) return game(picked, index % 2 ? other(this.firstStarter) : this.firstStarter);
      if (this.daily) return game(picked, toss(dailyRandom(this.daily, 'final')));
      if (this.mode === 'local') return game(picked, toss(random)); // no passing back and forth for this
      return { ...setup, kind: 'starter', gameId: 'throw', starter: this.chooser || this.firstStarter, pick: picked };
    };
    if (this.kind === 'ban') {
      const bans = [...new Set(Object.values(this.state.picks))].filter((id) => GAMES.some((g) => g.id === id));
      return { ...setup, kind: 'choose', gameId: 'choose', starter: this.chooser, bans };
    }
    if (this.kind === 'choose') return lead(this.state.picked, this.history.length);
    if (this.kind === 'starter') return game(this.pick, outcome.winner);
    if (this.needsDecider) return { ...setup, kind: 'decider', gameId: 'throw', starter: this.playlist ? this.firstStarter : this.nextChooser };
    if (this.playlist) return lead(this.nextUp, setup.history.length);
    const chooser = this.nextChooser;
    return { ...setup, kind: 'choose', gameId: 'choose', starter: chooser, chooser };
  }

  // The setup for playing again once finished: the same, or something else.
  planAgain({ format = this.format, gameId = this.gameId, options = this.options, playlist = this.playlist } = {}, random = Math.random) {
    // Wins only add up between matches of the same kind.
    const same = (format === 'single') === !this.isSeries;
    const setup = { ...this.#fields(), daily: null, format, tally: same ? this.totals() : { host: 0, guest: 0, draw: 0 } };
    return Match.#opening(setup, { gameId, options, playlist, starter: other(this.firstStarter) }, random);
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
      const fits = { game: isGame, ban: snapshot.gameId === 'ban', choose: snapshot.gameId === 'choose', starter: snapshot.gameId === 'throw' && !!snapshot.pick, decider: snapshot.gameId === 'throw' };
      const { format, kind, history, playlist, daily } = snapshot;
      if (daily && (!isDay(daily) || format !== 'playlist')) return null;
      if (!rules || !fits[kind] || (format === 'single' && kind !== 'game') || (format === 'playlist') !== !!playlist) return null;
      if (playlist && (kind === 'choose' || kind === 'ban' || (kind === 'game' && playlist[history.length] !== snapshot.gameId))) return null;
      if (snapshot.extra && (format === 'single' || kind === 'ban' || kind === 'decider' || !standing(history, playlist ? playlist.length : FORMATS[format].games).winner)) return null;
      if (kind === 'ban' && (history.length || !FORMATS[format].bans)) return null;
      if (history.length >= (playlist ? playlist.length : FORMATS[format].games) + (kind === 'decider' ? 1 : 0)) return null;
      if (!rules.isValidState(snapshot.initial) || snapshot.initial.starter !== snapshot.starter) return null;
      const log = GameLog.replay(rules, snapshot.initial, snapshot.entries);
      return log && new Match(snapshot, log);
    } catch (err) {
      return null;
    }
  }
}
