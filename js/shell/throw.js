// throw.js
// Rock Paper Scissors, used by games (inside their own state) and by the shell.
// Pure. The two picks can arrive in either order and give the same result.

export const PICKS = ['rock', 'paper', 'scissors'];
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

export const FACE_OFF_MS = 3300; // how long showing the result takes

export const createThrow = () => ({ picks: { host: null, guest: null }, attempt: 1, last: null, winner: null });

export const waitingFor = (t) => (t.winner ? [] : ['host', 'guest'].filter((seat) => !t.picks[seat]));

export function pick(t, seat, choice) {
  if (!PICKS.includes(choice) || !waitingFor(t).includes(seat)) return t;
  const picks = { ...t.picks, [seat]: choice };
  if (!picks.host || !picks.guest) return { ...t, picks };
  if (picks.host === picks.guest) {
    return { picks: { host: null, guest: null }, attempt: t.attempt + 1, last: picks, winner: null };
  }
  return { ...t, picks, last: picks, winner: BEATS[picks.host] === picks.guest ? 'host' : 'guest' };
}

// What one player may see: not the other's pick until both are in.
export function throwViewFor(t, seat) {
  if (t.winner) return t;
  const other = seat === 'host' ? 'guest' : 'host';
  return { ...t, picks: { ...t.picks, [other]: null }, otherReady: !!t.picks[other] };
}
