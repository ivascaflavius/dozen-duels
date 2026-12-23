import * as rules from './rules.js';
import { chooseAiMove } from './ai.js';
import { mount } from './view.js';

export default { id: 'nine-mens-morris', hasSecrets: false, ...rules, canUndo: () => true, chooseAiMove, mount };
