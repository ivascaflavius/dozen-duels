// timer.js
// A countdown that can be held (paused, disconnected) and carried on.

export class Countdown {
  constructor(onTick, now = () => Date.now()) {
    this.onTick = onTick;
    this.now = now;
    this.key = null;
  }

  // Starts afresh for a new key; the same key just carries on.
  run(key, seconds, onEnd) {
    if (this.key !== key) {
      this.clear();
      Object.assign(this, { key, total: seconds * 1000, left: seconds * 1000 });
    }
    this.onEnd = onEnd;
    if (this.interval) return;
    this.endsAt = this.now() + this.left;
    this.interval = setInterval(() => this.#tick(), 250);
    this.#tick();
  }

  hold() {
    if (!this.interval) return;
    clearInterval(this.interval);
    this.interval = null;
    this.left = Math.max(0, this.endsAt - this.now());
  }

  clear() {
    clearInterval(this.interval);
    this.interval = null;
    this.key = null;
    this.onTick(null);
  }

  #tick() {
    const left = Math.max(0, this.endsAt - this.now());
    this.onTick({ seconds: Math.ceil(left / 1000), fraction: left / this.total });
    if (left > 0) return;
    const { onEnd } = this;
    this.clear();
    onEnd();
  }
}
