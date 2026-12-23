// A pair, which gives another go, and then a miss.
const flip = (card) => ({ type: 'flip', seat: 'host', card });
const DECK = [3, 0, 7, 1, 5, 2, 0, 8, 6, 4, 9, 10, 11, 3, 1, 2, 7, 5, 8, 6, 4, 9, 10, 11];

export default {
  start: (rules) => ({ ...rules.createState({ starter: 'host', random: () => 0 }), deck: DECK }),
  steps: [1, 6, 8, 15].map((card) => ({ tap: `.card:nth-child(${card + 1})`, event: flip(card) })),
};
