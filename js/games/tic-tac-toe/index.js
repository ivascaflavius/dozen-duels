import * as rules from './rules.js';
import { chooseAiMove } from './ai.js';
import { mount } from './view.js';

export default { id: 'tic-tac-toe', hasSecrets: false, ...rules, canUndo: ({ type }) => type === 'mark', chooseAiMove, mount };
