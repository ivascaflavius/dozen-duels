// dom.js
// h('button', { class: 'x', onclick }, 'text', child) -> element. Text is
// always added as text, never as HTML, so names from another phone are safe.

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'value') el.value = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

// Keeps a menu's title at the top and its buttons at the bottom, so only what's
// between them scrolls. `buttons` is how many at the end to keep in view;
// a page has them in its .end already.
export function pinned(el, buttons = 0) {
  const all = [...el.children];
  const title = all.findIndex((child) => child.matches('h2'));
  const top = all.slice(0, title + 1);
  let bottom = all.filter((child) => child.matches('.end'));
  if (!bottom.length) {
    for (const child of all.slice(title + 1).reverse()) {
      if (bottom.length === buttons || !child.matches('.btn')) break;
      bottom.unshift(child);
    }
    bottom = [h('div', { class: 'stack end' }, bottom)];
  }
  const middle = all.filter((child) => !top.includes(child) && !bottom.includes(child) && child.parentNode === el);
  el.classList.add('pinned');
  el.replaceChildren(h('div', { class: 'top' }, top), h('div', { class: 'scroll' }, middle), ...bottom);
  return el;
}

// Only for drawings written in this project, never for received text.
export function drawing(markup, className = '') {
  const el = h('span', { class: `drawing ${className}`, 'aria-hidden': 'true' });
  el.innerHTML = markup;
  return el;
}

// Each player always has the same color and the same shape.
const PIECES = {
  host: '<svg viewBox="0 0 40 40"><g stroke-linecap="round" fill="none"><path d="M10 11.5l20 20M30 11.5l-20 20" stroke="var(--host-dark)" stroke-width="8.5"/><path d="M10 10l20 20M30 10l-20 20" stroke="var(--host)" stroke-width="8"/><path d="M10 8.6l9 9M30 8.6l-6 6" stroke="#fff" stroke-opacity=".35" stroke-width="2"/></g></svg>',
  guest: '<svg viewBox="0 0 40 40"><g fill="none"><circle cx="20" cy="21.5" r="11.5" stroke="var(--guest-dark)" stroke-width="7.5"/><circle cx="20" cy="20" r="11.5" stroke="var(--guest)" stroke-width="7"/><path d="M10.5 16a11 11 0 0 1 8-6.6" stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/></g></svg>',
};

export const piece = (seat) => drawing(PIECES[seat], `piece ${seat}`);
