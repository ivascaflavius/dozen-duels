// The list of games. Only names and details live here; a game's own code is
// loaded when it's chosen.

export const GAMES = [
  { id: 'tic-tac-toe', type: 'quick', load: () => import('./tic-tac-toe/index.js') },
  { id: 'sea-battle', type: 'hidden', load: () => import('./sea-battle/index.js') },
];

const loaded = new Map();

export const isGame = (id) => GAMES.some((game) => game.id === id);

export async function loadGame(id) {
  if (!loaded.has(id)) loaded.set(id, (await GAMES.find((game) => game.id === id).load()).default);
  return loaded.get(id);
}

// For code that can't wait. Undefined until loadGame() has finished.
export const getGame = (id) => loaded.get(id);
