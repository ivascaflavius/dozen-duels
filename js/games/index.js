// The list of games. Only names and details live here; a game's own code is
// loaded when it's chosen.

export const GAMES = [
  { id: 'tic-tac-toe', type: 'quick', load: () => import('./tic-tac-toe/index.js') },
  { id: 'four-in-a-row', type: 'quick', load: () => import('./four-in-a-row/index.js') },
  { id: 'dots-and-boxes', type: 'quick', load: () => import('./dots-and-boxes/index.js') },
  { id: 'pig', type: 'luck', load: () => import('./pig/index.js') },
  { id: 'memory-match', type: 'luck', load: () => import('./memory-match/index.js') },
  { id: 'sea-battle', type: 'hidden', load: () => import('./sea-battle/index.js') },
];

// Steps between the games of a series. They follow the same contract but
// can't be chosen.
export const STEPS = [
  { id: 'choose', load: () => import('../shell/steps/choose/index.js') },
  { id: 'throw', load: () => import('../shell/steps/throw/index.js') },
];

const loaded = new Map();
const find = (id) => [...GAMES, ...STEPS].find((game) => game.id === id);

export const isListed = (id) => GAMES.some((game) => game.id === id);
export const isGame = (id) => !!find(id);

export async function loadGame(id) {
  if (!loaded.has(id)) loaded.set(id, (await find(id).load()).default);
  return loaded.get(id);
}

// For code that can't wait. Undefined until loadGame() has finished.
export const getGame = (id) => loaded.get(id);
