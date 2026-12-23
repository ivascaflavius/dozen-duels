import * as rules from './rules.js';
import { chooseAiMove } from './ai.js';
import { mount } from './view.js';

export default { id: 'shooting-gallery', hasSecrets: false, ...rules, chooseAiMove, mount };
