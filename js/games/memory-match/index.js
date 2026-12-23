import * as rules from './rules.js';
import { chooseAiMove } from './ai.js';
import { mount } from './view.js';

export default { id: 'memory-match', hasSecrets: false, ...rules, chooseAiMove, mount };
