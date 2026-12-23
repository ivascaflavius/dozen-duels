// canvas.js
// A canvas that fills its parent, stays sharp, and only draws while something
// is moving. For Darts and Shooting Gallery.

// draw(now) returns true while there's more to come. onResize(width, height)
// runs before the first drawing and after every change of size.
export function createCanvas(canvas, { draw, onResize }) {
  const g = canvas.getContext('2d');
  let frame = null;
  let width = 0;
  let height = 0;

  function tick() {
    frame = null;
    if (!width || !height) return;
    if (draw(performance.now())) wake();
  }
  // Call whenever something may have changed.
  function wake() { frame ??= requestAnimationFrame(tick); }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(2, devicePixelRatio || 1); // sharper than this only costs speed
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    onResize(width, height);
    wake();
  }
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);

  return {
    g,
    wake,
    // Where a finger is on the canvas, even when it's shown smaller.
    pointAt(e) {
      const box = canvas.getBoundingClientRect();
      return { x: ((e.clientX - box.left) / box.width) * width, y: ((e.clientY - box.top) / box.height) * height };
    },
    destroy() { cancelAnimationFrame(frame); frame = null; watcher.disconnect(); },
  };
}

// Keeps a drag going off the edge. Pretend touches, as in the quick help, can't.
export function capture(el, e) {
  try { el.setPointerCapture(e.pointerId); } catch (err) { /* it still works while on the canvas */ }
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
export const mix = (a, b, p) => a + (b - a) * p;
export const FONT = 'ui-rounded, "SF Pro Rounded", Nunito, system-ui, sans-serif';
