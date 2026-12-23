// text.js
// All wording, in the player's language. It's chosen once, as the game opens,
// so changing it means opening the game again.

import { en } from './text/en.js';
import { ro } from './text/ro.js';
import { getSettings } from './shell/save.js';

export const TEXTS = { en, ro };
export const LANGUAGES = { en: 'English', ro: 'Română' };

const chosen = getSettings().language;
export const language = Object.hasOwn(TEXTS, chosen) ? chosen : 'en';
export const T = TEXTS[language];

// Another language this phone is set to, if the player hasn't chosen yet.
export function languageToOffer(wanted = globalThis.navigator?.languages || []) {
  if (chosen) return null;
  const first = wanted.map((tag) => String(tag).slice(0, 2).toLowerCase()).find((code) => Object.hasOwn(TEXTS, code));
  return first && first !== language ? first : null;
}
