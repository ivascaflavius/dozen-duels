// touch.js
// Touch and keyboard input shared by the board games.

// A mouse shows where a move would go before anything is pressed. A finger
// can't, so there it takes a press.
export const isAiming = (el, e) => el.hasPointerCapture(e.pointerId) || (e.pointerType === 'mouse' && !e.buttons);
export const onLeave = (el, leave) => el.addEventListener('pointerleave', (e) => { if (!el.hasPointerCapture(e.pointerId)) leave(); });

// Pick one spot: press, slide to adjust, and it counts when the finger lifts.
// spotAt(event) -> spot or null, already limited to what may be picked.
export function pickSpot(el, { spotAt, onAim, onPick }) {
  let aimed = null;
  const aim = (spot) => { if (spot !== aimed) { aimed = spot; onAim(spot); } };
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); aim(spotAt(e)); });
  el.addEventListener('pointermove', (e) => { if (isAiming(el, e)) aim(spotAt(e)); });
  el.addEventListener('pointerup', () => { const spot = aimed; aim(null); if (spot !== null) onPick(spot); });
  el.addEventListener('pointercancel', () => aim(null));
  onLeave(el, () => aim(null));
}

// Move a piece: tap it and then where it goes, or drag it there.
//   spotAt(event) -> spot or null     moves() -> [{ from, to }], [] when not your turn
//   onSelect(spot or null)            onMove({ from, to }, dragged)
//   onDrag(spot, dx, dy) while dragging; dx is null once it's let go
export function movePiece(el, { spotAt, moves, onSelect, onDrag, onMove }) {
  let from = null;
  let press = null;
  const select = (spot) => { if (spot !== from) { from = spot; onSelect(spot); } };

  // True if this spot meant something.
  function tap(spot, dragged = false) {
    const list = moves();
    if (from !== null && list.some((m) => m.from === from && m.to === spot)) {
      const move = { from, to: spot };
      select(null);
      onMove(move, dragged);
      return true;
    }
    if (!list.some((m) => m.from === spot)) return false;
    select(spot);
    return true;
  }

  el.addEventListener('pointerdown', (e) => {
    const spot = spotAt(e);
    if (spot === null || !moves().length) return;
    el.setPointerCapture(e.pointerId);
    const isPiece = moves().some((m) => m.from === spot);
    press = { spot, x: e.clientX, y: e.clientY, isPiece, again: from === spot, moved: false };
    if (isPiece) select(spot);
  });
  el.addEventListener('pointermove', (e) => {
    if (!press?.isPiece) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (Math.hypot(dx, dy) > 8) press.moved = true;
    if (press.moved) onDrag(press.spot, dx, dy);
  });
  el.addEventListener('pointerup', (e) => {
    if (!press) return;
    const { spot, isPiece, again, moved } = press;
    press = null;
    if (moved) onDrag(spot, null);
    if (isPiece && !moved) { if (again) select(null); return; }
    if (!tap(spotAt(e), moved) && !isPiece) select(null);
  });
  el.addEventListener('pointercancel', () => { if (press?.moved) onDrag(press.spot, null); press = null; });

  return { tap, select, get from() { return from; } };
}

// The cell of an evenly divided square board under a finger, or null.
export function cellAt(el, event, size) {
  const box = el.getBoundingClientRect();
  const x = Math.floor(((event.clientX - box.left) / box.width) * size);
  const y = Math.floor(((event.clientY - box.top) / box.height) * size);
  return x >= 0 && y >= 0 && x < size && y < size ? y * size + x : null;
}
