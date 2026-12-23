// phone.js
// Small things that make a web page behave on a phone.

let lock = null;
let wanted = false;

async function requestLock() {
  if (!wanted || lock || document.hidden || !navigator.wakeLock) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => { lock = null; });
    if (!wanted) lock.release();
  } catch (err) {
    lock = null; // low battery, or not allowed: the screen just dims as usual
  }
}

// The browser drops the lock whenever the page is hidden, so ask again.
document.addEventListener('visibilitychange', requestLock);

export function keepAwake(on) {
  wanted = on;
  if (on) requestLock();
  else lock?.release();
}

export function preventAccidents() {
  document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
  // Safari ignores the zoom limits in the viewport tag.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}
