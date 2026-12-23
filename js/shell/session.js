// session.js
// Runs the current game the same way in all three modes: who may act, the
// computer's turns, passing the phone, pausing and the turn timer. Screens
// read from it and are told through onChange when something is different.

import { Countdown } from './timer.js';
import { Match } from './match.js';
import { loadGame } from '../games/index.js';
import { dailyRandom } from './daily.js';
import { FACE_OFF_MS } from './throw.js';

const COMPUTER = 'guest';
const COMPUTER_PAUSE_MS = 700;
const PASS_DELAY_MS = 1500; // time to see your last move before the cover
const DECISION_SECONDS = 30;
// Steps that lead straight on, once there's been time to see how they ended.
const READING_LIMIT_MS = 20000; // online, so nobody waits for long
const LEADS_ON_MS = { ban: 2600, choose: 1300, starter: FACE_OFF_MS + 500 };

// Some games need more time after certain moves.
const valueFor = (value, state) => (typeof value === 'function' ? value(state) : value);

export class Session {
  // callbacks: { onChange(), onTick(time | null), save(match), needsHelp(gameId, mode)? }
  constructor({ match, link = null, timerOn = false, random = Math.random }, callbacks) {
    Object.assign(this, { link, timerOn, random, callbacks });
    this.localMatch = match;
    this.paused = false;
    this.reading = false; // the quick help before a game is up
    this.helpFor = null; // the step it was last considered for
    this.viewer = this.mode === 'computer' ? 'host' : link ? link.seat : null;
    this.cover = null; // the seat the phone is being passed to
    this.countdown = new Countdown((time) => callbacks.onTick(time));
    if (this.mode === 'local') this.#seatFirst();
  }

  get match() { return this.link ? this.link.match : this.localMatch; }

  get mode() { return this.link ? 'online' : this.localMatch.mode; }

  get outcome() { return this.match.log.outcome(); }

  get connected() { return !this.link || this.link.status === 'connected'; }

  // Nothing should move while either player is away.
  // A run against the clock, which nothing may interrupt.
  get runsOn() {
    const { state, rules } = this.match || {};
    if (!this.viewer || !rules?.runsOn || this.outcome) return false;
    return rules.runsOn(state, this.viewer) || (this.mode === 'computer' && rules.runsOn(state, COMPUTER));
  }

  get stopped() { return !this.runsOn && this.isHeld; }

  get isHeld() { return this.paused || this.reading || !this.connected || !!this.link?.opponentPaused || !!this.link?.opponentReading; }

  // Nearly over, as far as both players can see.
  get tense() { return this.match.kind === 'game' && !this.outcome && !!this.match.rules.isTense?.(this.match.state); }

  canAct() {
    return !this.stopped && !this.cover && !!this.viewer && this.match.log.activeSeats().includes(this.viewer);
  }

  view() {
    return this.viewer && this.match.rules.viewFor(this.match.state, this.viewer);
  }

  act(move, auto = false) {
    return this.canAct() && this.#play(this.viewer, move, auto);
  }

  // Against the computer only.
  get undoable() { return this.mode === 'computer' && !!this.match.rules.canUndo && !this.match.daily; }

  get canUndo() { return this.undoable && !this.stopped && this.match.undoPoint(this.viewer) !== null; }

  undo() {
    if (!this.canUndo || !this.match.undo(this.viewer)) return;
    this.undone = (this.undone || 0) + 1; // the board is drawn afresh
    this.update();
  }

  // In a daily challenge the same move always has the same luck and the same
  // reply, for everyone.
  luckFor(seat, what) {
    const { daily, gameNumber, log } = this.match;
    return daily ? dailyRandom(daily, `${gameNumber} ${what} ${seat} ${log.counts[seat]}`) : this.random;
  }

  setPaused(paused) {
    if (this.paused === paused || (paused && this.runsOn)) return;
    this.paused = paused;
    this.link?.setPaused(paused);
    this.update();
  }

  doneReading() {
    clearTimeout(this.readingTimer);
    if (!this.reading) return;
    this.reading = false;
    this.link?.setReading(false);
    this.update();
  }

  // Quick help comes up before a game's first move, if this player wants it.
  #considerHelp() {
    const { id, gameNumber, kind, gameId, log } = this.match;
    const step = `${id}:${gameNumber}`;
    if (this.helpFor === step) return;
    this.helpFor = step;
    clearTimeout(this.readingTimer);
    const wanted = kind === 'game' && !log.entries.length && !this.outcome && !!this.callbacks.needsHelp?.(gameId, this.match.state.mode);
    if (wanted === this.reading) return;
    this.reading = wanted;
    this.link?.setReading(wanted);
    if (wanted && this.link) this.readingTimer = setTimeout(() => this.doneReading(), READING_LIMIT_MS);
  }

  acceptCover() {
    this.viewer = this.cover;
    this.cover = null;
    this.update();
  }

  // '@quit' gives the game away; '@claim' takes it from someone who has gone.
  giveUp(type) {
    const seat = this.viewer || 'host';
    if (this.match.finished()) return;
    const entry = this.match.log.play(seat, { type });
    if (entry) this.link?.sendEntry(entry);
    this.update();
  }

  // The host's phone moves an online match along; a guest can only ask.
  get leads() { return !this.link || this.link.seat === 'host'; }

  // From a finished game to whatever follows it in the series.
  advance() {
    if (!this.leads) { this.link.requestNext(); return Promise.resolve(); }
    return this.#begin(this.match.plan(this.random));
  }

  // The rest of a match that's already won.
  playOn() {
    return this.#begin(this.leads && this.match.plan(this.random, { playOn: true }));
  }

  // The same again, or with { format, gameId, options }.
  playAgain(choice) {
    return this.#begin(this.match.finished() && this.match.planAgain(choice, this.random));
  }

  async #begin(setup) {
    const from = this.match;
    if (!setup || this.moving === from) return; // not over yet, or pressed twice
    this.moving = from;
    try {
      await loadGame(setup.gameId);
    } finally {
      this.moving = null;
    }
    if (this.closed || this.match !== from || from.log.abandoned) return;
    const next = Match.start(setup, this.random);
    next.names = from.names;
    if (this.link) this.link.startMatch(next);
    else this.localMatch = next;
    clearTimeout(this.leadTimer);
    this.leadTimer = null;
    this.countdown.clear();
    if (this.mode === 'local') this.#seatFirst();
    this.update();
  }

  #leadOn() {
    const delay = LEADS_ON_MS[this.match.kind];
    if (!delay || !this.leads || this.leadTimer || this.stopped || !this.outcome || this.match.finished()) return;
    this.leadTimer = setTimeout(() => {
      this.leadTimer = null;
      if (!this.closed && !this.stopped) this.advance();
    }, delay);
  }

  // Call after anything changes, including from the link.
  update() {
    if (this.closed || !this.match) return;
    this.callbacks.save(this.match);
    this.#considerHelp();
    if (this.mode === 'local') this.#seatNext();
    if (this.mode === 'computer') this.#runComputer();
    this.#runTimer();
    this.#leadOn();
    this.callbacks.onChange();
  }

  close() {
    this.closed = true;
    clearTimeout(this.computerTimer);
    clearTimeout(this.passTimer);
    clearTimeout(this.leadTimer);
    clearTimeout(this.readingTimer);
    this.countdown.clear();
  }

  #play(seat, move, auto) {
    const { log, rules } = this.match;
    const entry = log.play(seat, rules.prepare(log.state, seat, move, this.luckFor(seat, 'luck')), auto);
    if (!entry) return false;
    this.link?.sendEntry(entry);
    this.update();
    return true;
  }

  // ---- same phone
  #seatFirst() {
    clearTimeout(this.passTimer);
    this.passTimer = null;
    const next = this.match.log.activeSeats()[0] || null;
    this.cover = this.match.rules.hasSecrets ? next : null;
    this.viewer = this.cover ? null : next || 'host';
  }

  #seatNext() {
    const active = this.match.log.activeSeats();
    if (!active.length || this.cover || active.includes(this.viewer)) return;
    if (!this.match.rules.hasSecrets) { [this.viewer] = active; return; }
    if (this.passTimer) return;
    this.passTimer = setTimeout(() => {
      this.passTimer = null;
      const [next] = this.match.log.activeSeats();
      if (this.closed || !next) return;
      this.viewer = null;
      this.cover = next;
      this.update();
    }, valueFor(this.match.rules.passDelay, this.match.state) ?? PASS_DELAY_MS);
  }

  // ---- computer
  #runComputer() {
    clearTimeout(this.computerTimer);
    if (this.stopped || !this.match.log.activeSeats().includes(COMPUTER)) return;
    const { rules: game, state: now } = this.match;
    // A game against the clock knows when the computer's next move is due.
    const wait = game.computerWait ? game.computerWait(game.viewFor(now, COMPUTER), COMPUTER, this.match.level) : (valueFor(game.computerPause, now) ?? COMPUTER_PAUSE_MS) + this.random() * 500;
    this.computerTimer = setTimeout(() => {
      const { rules, state, level } = this.match;
      if (this.closed || this.stopped) return;
      this.#play(COMPUTER, rules.chooseAiMove(rules.viewFor(state, COMPUTER), COMPUTER, level, this.luckFor(COMPUTER, 'choice')), false);
    }, wait);
  }

  // ---- turn timer: each phone only runs its own player's clock
  #runTimer() {
    const { log, rules, state, gameNumber } = this.match;
    if (!this.timerOn || !this.viewer || !log.activeSeats().includes(this.viewer)) { this.countdown.clear(); return; }
    if (!this.canAct()) { this.countdown.hold(); return; }
    const key = `${gameNumber}:${this.viewer}:${log.counts[this.viewer]}`;
    const seconds = rules.decisionSeconds ? rules.decisionSeconds(state, this.viewer) : DECISION_SECONDS;
    if (!seconds) { this.countdown.clear(); return; }
    this.countdown.run(key, seconds, () => this.act(this.callbacks.lateMove?.() || rules.timeoutMove(this.match.state, this.viewer, this.random), true));
  }
}
