// session.js
// Runs the current game the same way in all three modes: who may act, the
// computer's turns, passing the phone, pausing and the turn timer. Screens
// read from it and are told through onChange when something is different.

import { Countdown } from './timer.js';
import { Match } from './match.js';
import { loadGame } from '../games/index.js';

const COMPUTER = 'guest';
const COMPUTER_PAUSE_MS = 700;
const PASS_DELAY_MS = 1500; // time to see your last move before the cover
const DECISION_SECONDS = 30;
// Steps that lead straight on, once there's been time to see how they ended.
const READING_LIMIT_MS = 20000; // online, so nobody waits for long
const LEADS_ON_MS = { ban: 2600, choose: 1300, starter: 2200 };

export class Session {
  // callbacks: { onChange(), onTick(time | null), save(match), needsHelp(gameId)? }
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
  get runsOn() { return !!this.viewer && !!this.match?.rules.runsOn?.(this.match.state, this.viewer) && !this.outcome; }

  get stopped() { return !this.runsOn && this.isHeld; }

  get isHeld() { return this.paused || this.reading || !this.connected || !!this.link?.opponentPaused || !!this.link?.opponentReading; }

  canAct() {
    return !this.stopped && !this.cover && !!this.viewer && this.match.log.activeSeats().includes(this.viewer);
  }

  view() {
    return this.viewer && this.match.rules.viewFor(this.match.state, this.viewer);
  }

  act(move, auto = false) {
    return this.canAct() && this.#play(this.viewer, move, auto);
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
    const wanted = kind === 'game' && !log.entries.length && !this.outcome && !!this.callbacks.needsHelp?.(gameId);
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
    const entry = log.play(seat, rules.prepare(log.state, seat, move, this.random), auto);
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
    }, this.match.rules.passDelay ?? PASS_DELAY_MS);
  }

  // ---- computer
  #runComputer() {
    clearTimeout(this.computerTimer);
    if (this.stopped || !this.match.log.activeSeats().includes(COMPUTER)) return;
    this.computerTimer = setTimeout(() => {
      const { rules, state, level } = this.match;
      if (this.closed || this.stopped) return;
      this.#play(COMPUTER, rules.chooseAiMove(rules.viewFor(state, COMPUTER), COMPUTER, level, this.random), false);
    }, (this.match.rules.computerPause ?? COMPUTER_PAUSE_MS) + this.random() * 500);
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
