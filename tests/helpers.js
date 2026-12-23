import { Match } from '../js/shell/match.js';
import { Link } from '../js/shell/link.js';
import { loadGame } from '../js/games/index.js';
import { seededRandom } from '../js/shell/rng.js';

export const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => { setImmediate(r); }); };

// A pretend Trystero room. Messages are copied, as they would be by the network.
export class FakeRoom {
  constructor() { this.members = new Map(); this.count = 0; this.dropping = false; }

  join() {
    const id = `peer${++this.count}`;
    const me = { id, live: true, inbox: () => {}, joined: () => {}, left: () => {} };
    this.members.set(id, me);
    const others = () => [...this.members.values()].filter((m) => m !== me);
    const drop = () => {
      if (!this.members.delete(id)) return;
      this.members.forEach((m) => { m.left(id); me.left(m.id); });
    };
    setImmediate(() => { if (this.members.has(id)) others().forEach((m) => { m.joined(id); me.joined(m.id); }); });
    return {
      id,
      send: (data, to) => {
        const copy = structuredClone(data);
        if (!this.dropping && this.members.has(id)) setImmediate(() => this.members.get(to)?.inbox(copy, id));
      },
      peers: () => (this.members.has(id) ? others().map((m) => m.id) : []),
      onMessage: (fn) => { me.inbox = fn; },
      onPeerJoin: (fn) => { me.joined = fn; },
      onPeerLeave: (fn) => { me.left = fn; },
      leave: drop,
      drop,
    };
  }
}

export async function openLink(room, role, id, extra = {}) {
  for (const id of ['tic-tac-toe', 'sea-battle', 'ban', 'choose', 'throw']) await loadGame(id);
  const transport = room.join();
  const link = new Link({ role, transport, me: { id, name: id }, ...extra }, {
    createMatch: (guest) => Match.create({ mode: 'online', format: extra.format || 'single', starter: extra.format || extra.throws ? null : 'host', gameId: extra.game || 'sea-battle', names: { host: id, guest }, random: seededRandom('match') }),
    onChange() {},
  });
  clearInterval(link.greeter);
  return Object.assign(link, { drop: transport.drop });
}

// Plays one random legal move for a phone's own player, if it's their turn.
export function playOne(link, random) {
  const { log, rules } = link.match;
  if (!log.activeSeats().includes(link.seat)) return false;
  const move = rules.timeoutMove(log.state, link.seat, random);
  link.sendEntry(log.play(link.seat, rules.prepare(log.state, link.seat, move, random)));
  return true;
}
