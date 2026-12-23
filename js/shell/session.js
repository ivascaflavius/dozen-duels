// session.js
// Runs the current game the same way in all three modes: who may act, the
// computer's turns, passing the phone, pausing and the turn timer. Screens
// read from it and are told through onChange when something is different.

import { Countdown } from './timer.js';

const COMPUTER = 'guest';
const COMPUTER_PAUSE_MS = 700;
const PASS_DELAY_MS = 1500; // time to see your last move before the cover
const DECISION_SECONDS = 30;

export class Session {
  // callbacks: { onChange(), onTick(time | null), save(match) }
  constructor({ match, link = null, timerOn = false, random = Math.random }, callbacks) {
    Object.assign(this, { link, timerOn, random, callbacks });
    this.localMatch = match;
    this.paused = false;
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
  get stopped() { return this.paused || !this.connected || !!this.link?.opponentPaused; }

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
    if (this.paused === paused) return;
    this.paused = paused;
    this.link?.setPaused(paused);
    this.update();
  }

  acceptCover() {
    this.viewer = this.cover;
    this.cover = null;
    this.update();
  }

  // '@quit' gives the game away; '@claim' takes it from someone who has gone.
  giveUp(type) {
    const seat = this.viewer || 'host';
    if (this.outcome) return;
    const entry = this.match.log.play(seat, { type });
    if (entry) this.link?.sendEntry(entry);
    this.update();
  }

  // Only for the host when online.
  nextGame(choice) {
    const next = this.match.nextGame({ ...choice, random: this.random });
    if (this.link) this.link.startMatch(next);
    else this.localMatch = next;
    this.countdown.clear();
    if (this.mode === 'local') this.#seatFirst();
    this.update();
  }

  // Call after anything changes, including from the link.
  update() {
    if (this.closed || !this.match) return;
    this.callbacks.save(this.match);
    if (this.mode === 'local') this.#seatNext();
    if (this.mode === 'computer') this.#runComputer();
    this.#runTimer();
    this.callbacks.onChange();
  }

  close() {
    this.closed = true;
    clearTimeout(this.computerTimer);
    clearTimeout(this.passTimer);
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
    }, PASS_DELAY_MS);
  }

  // ---- computer
  #runComputer() {
    clearTimeout(this.computerTimer);
    if (this.stopped || !this.match.log.activeSeats().includes(COMPUTER)) return;
    this.computerTimer = setTimeout(() => {
      const { rules, state, level } = this.match;
      if (this.closed || this.stopped) return;
      this.#play(COMPUTER, rules.chooseAiMove(rules.viewFor(state, COMPUTER), COMPUTER, level, this.random), false);
    }, COMPUTER_PAUSE_MS + this.random() * 500);
  }

  // ---- turn timer: each phone only runs its own player's clock
  #runTimer() {
    const { log, rules, state, gameNumber } = this.match;
    if (!this.timerOn || !this.viewer || !log.activeSeats().includes(this.viewer)) { this.countdown.clear(); return; }
    if (!this.canAct()) { this.countdown.hold(); return; }
    const key = `${gameNumber}:${this.viewer}:${log.counts[this.viewer]}`;
    const seconds = rules.decisionSeconds ? rules.decisionSeconds(state) : DECISION_SECONDS;
    this.countdown.run(key, seconds, () => this.act(rules.timeoutMove(this.match.state, this.viewer, this.random), true));
  }
}
