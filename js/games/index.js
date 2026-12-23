// The list of games. Only names and details live here; a game's own code is
// loaded when it's chosen. `styles` are ways to play it, the usual one first.
// `edge` is who has a clear advantage: whoever plays 'first' or 'second'.

export const GAMES = [
  { id: 'tic-tac-toe', type: 'quick', styles: ['classic', 'vanishing'], load: () => import('./tic-tac-toe/index.js') },
  { id: 'four-in-a-row', type: 'quick', edge: 'first', styles: ['classic', 'popout'], load: () => import('./four-in-a-row/index.js') },
  { id: 'dots-and-boxes', type: 'quick', styles: ['classic', 'treasure'], load: () => import('./dots-and-boxes/index.js') },
  { id: 'nine-mens-morris', type: 'strategy', styles: ['classic', 'five'], load: () => import('./nine-mens-morris/index.js') },
  { id: 'reversi', type: 'strategy', load: () => import('./reversi/index.js') },
  { id: 'checkers', type: 'strategy', styles: ['classic', 'giveaway'], load: () => import('./checkers/index.js') },
  { id: 'pig', type: 'luck', edge: 'second', load: () => import('./pig/index.js') },
  { id: 'memory-match', type: 'luck', styles: ['classic', 'shuffle'], load: () => import('./memory-match/index.js') },
  { id: 'dominoes', type: 'hidden', load: () => import('./dominoes/index.js') },
  { id: 'sea-battle', type: 'hidden', styles: ['classic', 'salvo'], load: () => import('./sea-battle/index.js') },
  { id: 'darts', type: 'skill', styles: ['classic', 'countdown'], load: () => import('./darts/index.js') },
  { id: 'shooting-gallery', type: 'skill', load: () => import('./shooting-gallery/index.js') },
];

// Steps before and between games. They follow the same contract but
// can't be chosen.
export const STEPS = [
  { id: 'ban', load: () => import('../shell/steps/ban/index.js') },
  { id: 'choose', load: () => import('../shell/steps/choose/index.js') },
  { id: 'throw', load: () => import('../shell/steps/throw/index.js') },
];

const loaded = new Map();
const find = (id) => [...GAMES, ...STEPS].find((game) => game.id === id);

export const isListed = (id) => GAMES.some((game) => game.id === id);
export const CLASSIC = 'classic';
// The styles of a game that has more than one, or null.
export const stylesOf = (id) => GAMES.find((game) => game.id === id)?.styles || null;
export const edgeOf = (id) => GAMES.find((game) => game.id === id)?.edge || null;
export const cleanStyle = (id, mode) => (stylesOf(id)?.includes(mode) ? mode : CLASSIC);
export const isGame = (id) => !!find(id);

export async function loadGame(id) {
  if (!loaded.has(id)) loaded.set(id, (await find(id).load()).default);
  return loaded.get(id);
}

// A short scripted game for the quick help card.
export const loadDemo = async (id) => (await import(`./${id}/demo.js`)).default;

// For code that can't wait. Undefined until loadGame() has finished.
export const getGame = (id) => loaded.get(id);
