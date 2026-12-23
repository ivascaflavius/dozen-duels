# Dozen Duels: specification

Status: agreed concept, nothing built yet. Last updated 2026-12-23.

**†** marks a detail chosen as a sensible default rather than discussed one by one. Change any of them freely, ideally before the game in question is built.

## 1. Overview

Dozen Duels is a phone-first collection of 12 quick two-player games. Play one on its own, or a series where points across several games decide the winner.

The individual games are familiar and free elsewhere. What makes this worth playing is the **match**: a mixed set of short games, one running score, and a rivalry that carries over to the next time.

**Players:** two people who know each other, on two phones or sharing one, or one person against the computer.

**Principles**
- Every game is understandable within about 10 seconds.
- A Quick 5 should take roughly 15 to 20 minutes.
- Portrait phone first. Tablets and desktops work, but don't drive the design.
- No accounts and no game server. A static site on GitHub Pages.
- Everything except online play works offline.

**Out of scope for version one**
- Playing with strangers, public lobbies, global leaderboards
- More than two players, spectators, free-text chat
- Protection against a determined cheater (see 5.6)
- Twist cards, wagers, computer characters, unlockable themes (see 7)

## 2. Ways to play

### Opponents

| Mode | How it works |
|---|---|
| **Online** | One player hosts and reads out a five-character room code. The other types it in. |
| **Same phone** | Players take turns on one screen. Games with secrets show a "pass the phone" cover between turns. |
| **Computer** | Easy, Normal or Hard. Works offline. |

### Formats

| Format | Games | Bans | Who chooses |
|---|---|---|---|
| **Single game** | 1, with instant rematch and a running tally | None | The host |
| **Quick 5** | 5 | One each | See 3.2 |
| **Ten** | 10 | One each | See 3.2 |
| **Full Dozen** | All 12 | None | See 3.2 |
| **Playlist** | 2 to 12, in a set order, repeats allowed† | None | The host, up front |

## 3. Match rules

### 3.1 Scoring

- Win: **3 points**. Draw: **1 point each**. Loss: 0.
- The **final game is worth double**: 6 for a win, 2 each for a draw.
- Most points wins the match.
- If someone's lead is bigger than the points still available, the match ends there.†
- If points are level at the end, **Rock Paper Scissors** decides it, first to 2.†

A single game awards no points, only a win, loss or draw.

### 3.2 Choosing games

1. In Quick 5 and Ten, both players secretly ban one game. Bans are revealed together. If both ban the same game, only that game is removed.†
2. A coin toss decides who chooses the first game.†
3. After that, **the loser of the last game chooses**. After a draw, the player behind on points chooses. If points are level too, it's whoever didn't choose last.†
4. No game is played twice in a series, except in a Playlist.
5. A **Quick 5 contains at most one Strategy game**. Once one is played, the others are locked for that match.

The computer bans and chooses at random from what's allowed.†

### 3.3 Who goes first

A coin toss decides the first game, then it alternates from game to game.† A rematch of a single game swaps the starter.

### 3.4 Time limits

- **Online:** 30 seconds per decision.† Each phone runs only its own player's clock.
- **Same phone and computer:** off by default, available in Settings.
- When time runs out, the game plays a random legal move for you. Exceptions are listed under each game.
- Three timeouts in a row forfeits that game.†

### 3.5 Leaving and pausing

- If a connection drops, the other player sees a 45-second countdown. After that they can keep waiting or claim the match.†
- Pausing online pauses both players, and the other side sees why.
- Quitting deliberately counts as losing the match.†

## 4. The games

Lengths are estimates until playtested. "Starter" means the player going first under 3.3.

| # | Game | Type | Length | Secrets |
|---|---|---|---|---|
| 1 | Tic-Tac-Toe | Quick classic | 1 to 2 min | No |
| 2 | Four in a Row | Quick classic | 3 min | No |
| 3 | Dots and Boxes | Quick classic | 4 min | No |
| 4 | Nine Men's Morris | Strategy | 8 min | No |
| 5 | Reversi | Strategy | 7 min | No |
| 6 | Checkers | Strategy | 10 min | No |
| 7 | Pig | Luck and memory | 3 min | No |
| 8 | Memory Match | Luck and memory | 3 min | No |
| 9 | Dominoes | Luck and memory | 5 min | Yes |
| 10 | Sea Battle | Hidden information | 5 min | Yes |
| 11 | Darts | Touch skill | 3 min | No |
| 12 | Shooting Gallery | Touch skill | 1 min | No |

Computer levels follow one pattern: **Easy** makes obvious mistakes, **Normal** is a fair opponent for a casual player, and **Hard** plays well but never uses information a human wouldn't have.

### 4.1 Tic-Tac-Toe
- 3×3 grid. Three in a row wins a round. Best of three rounds, alternating who starts.†
- **Vanishing mode:** each player has at most three marks. Placing a fourth removes your oldest first, then the line is checked. You can't place into the square being vacated. The mark about to vanish is shown faded.
- **Classic mode:** normal rules. If rounds won are equal after three, the game is a draw.
- A series always uses Vanishing, because Classic is usually a draw between experienced players. A single game lets you choose.†
- A Vanishing round with no winner after 40 marks is a drawn round.†
- **Computer:** Easy often plays at random, Normal looks two moves ahead, Hard searches deeper.

### 4.2 Four in a Row
- 7 columns by 6 rows.† Discs fall to the lowest free space. Four in a line in any direction wins. A full board is a draw.
- **Touch:** tap or drag over a column to preview, release to drop.
- **Computer:** look-ahead search, deeper at higher levels.

### 4.3 Dots and Boxes
- 4×4 boxes (5×5 dots).† Draw one line per turn. Completing a box claims it and gives you another turn.
- Most boxes wins. 8 each is a draw.
- **Touch:** tap near a line. The nearest free line highlights before you lift your finger.
- **Computer:** Easy takes boxes when it sees them, Normal avoids giving them away, Hard also counts chains.

### 4.4 Nine Men's Morris
- Standard 24-point board, 9 pieces each.
- **Place** pieces in turn, then **slide** them along lines to a neighboring point. With only three pieces left, yours may **fly** to any free point.
- Three in a line is a mill, and lets you remove one rival piece. It can't come from a mill unless they all are. Closing two mills at once still removes only one.†
- You lose with fewer than three pieces after the placing phase, or with no legal move.
- **Draw:** the same position three times, or 25 moves each without a removal.†
- **Computer:** look-ahead search scoring mills, mobility and pieces.

### 4.5 Reversi
- 8×8 board, standard four-disc opening. The starter plays dark.
- Every move must trap at least one rival disc in a line, and all trapped discs flip. With no legal move you pass automatically.
- The game ends when neither can move. Most discs wins; 32 each is a draw.
- Legal moves are marked on the board.
- **Computer:** Easy grabs discs, Normal values corners and edges, Hard searches with mobility scoring.

### 4.6 Checkers
- 8×8 board, 12 pieces each, on dark squares.†
- Ordinary pieces move and capture diagonally forward. Kings move and capture one step in both directions.
- **Captures are mandatory**, including every further jump in a chain. If there are several, you choose. Pieces that must capture are highlighted.
- Reaching the far row makes a king and ends the turn.
- You lose with no pieces or no legal move.
- **Draw:** the same position three times, or 40 moves each without a capture or an ordinary piece advancing.†
- **Computer:** look-ahead search that follows captures through to the end.

### 4.7 Pig
- One die. Roll as often as you like to build a turn total, then **bank** it. Roll a 1 and the turn total is lost.
- First to **50**, with equal turns: if the starter gets there first, the other player has one last turn.† Highest banked score wins. If level, each takes one more turn until it isn't.†
- **Timeout:** banks the current total, or rolls once if it's zero.†
- **Computer:** Easy banks at erratic totals, Normal banks near 20, Hard adjusts to both scores.

### 4.8 Memory Match
- 24 cards, 12 pairs, laid out 4 across by 6 down.†
- Flip two. A match keeps the pair and gives you another go. Otherwise both flip back after about a second and the turn passes.
- Most pairs wins. 6 each is a draw.
- Pictures differ in shape as well as color.
- **Computer:** remembers cards it has seen, with a chance of forgetting. It never looks at a card that hasn't been flipped.

### 4.9 Dominoes
- Double-six set, 28 tiles. 7 each, 14 in the stock.†
- The starter plays any tile, then players match either end of the line.
- If you can't play, draw until you can. If the stock is empty, you pass. If you can play, you must.†
- First to empty their hand wins. If both are blocked, the lowest pip total wins; equal is a draw. One hand per game.†
- **Same phone:** the screen is covered between turns.
- **Computer:** Easy plays at random, Normal sheds heavy tiles, Hard also tracks which numbers you couldn't match.

### 4.10 Sea Battle
- Each player has an **8×8 sea** and four ships of length **4, 3, 3 and 2**.† Smaller than the traditional board, so it stays short and squares are big enough to tap.
- Ships lie across or down, and may touch.† Placement has a 60-second limit online and a Shuffle button. Unplaced ships are placed at random.
- One shot per turn, and **a hit gives you another shot**.† Sinking a ship is announced. Sink all four to win. There are no draws.
- **Same phone:** the screen is covered before each player's placement and at each change of turn.
- **Computer:** Easy shoots mostly at random, Normal follows up hits, Hard also targets where the remaining ships could fit.

### 4.11 Darts
- Standard board. Three rounds of three darts each, highest total wins.
- Singles score 1 to 20, with double and triple rings, 25 for the outer bull and 50 for the bull.
- **Touch:** hold and drag to aim. The sight drifts, and drifts more the longer you hold.† Flick up to throw. A flick that's too soft lands low, too hard lands high. Lifting without a flick doesn't throw.
- If level, one extra dart each, up to three times, then it's a draw.†
- **Timeout:** throws at the current aim.
- **Computer:** picks a target and misses by a random amount that shrinks with difficulty.

### 4.12 Shooting Gallery
- 30 seconds. Tap moving targets to hit them. Highest score wins; equal is a draw.
- Starting values:†

| Target | Points | Behavior |
|---|---|---|
| Can | 10 | Slow, common |
| Bottle | 25 | Smaller, faster |
| Gold star | 50 | Rare, very quick |
| Decoy (duckling) | −20 | Looks friendly; leave it alone |

- Six shots, then a one-second reload by tapping the ammo bar.† A score can't go below zero.†
- **Online:** both play at once after a shared countdown, with identical targets from the same seed. Each phone scores its own player and sends the result.
- **Same phone:** players go one after the other. The second gets the same values, speeds and timing on different paths, so it's fair but not a preview.
- Leaving the app doesn't stop the clock.†
- **Computer:** simulated with a reaction time and a hit chance for each target.
- Use original art and this name. Nothing should resemble Nintendo's Duck Hunt.

### Names
Use the generic names above. Avoid Connect Four, Battleship, Othello and Duck Hunt, which are other companies' brands.

## 5. Technical design

### 5.1 Stack
- Plain HTML, CSS and JavaScript modules. No framework and no build step.
- [Trystero](https://github.com/dmotz/trystero) for peer-to-peer connections over WebRTC.
- `node --test` for tests.
- Installable, with a service worker for offline play.

### 5.2 Layout

```
index.html  style.css  sw.js  manifest.webmanifest
js/
  main.js            startup and menu
  shell/
    match.js         series rules: bans, choosing, scoring (pure)
    session.js       runs the current game; the same for all three modes
    network.js       Trystero room and messages
    sync.js          event log and reconnecting
    computer.js      asks a game for its AI move, adds a natural pause
    timer.js  save.js  settings.js  records.js
    screens.js  dialogs.js  audio.js  icons.js  rng.js
  games/
    index.js         the list of all games
    tic-tac-toe/     rules.js  ai.js  view.js
    sea-battle/      ...
tests/
```

The shell never contains rules for a particular game, and a game never touches the network, storage or other games.

### 5.3 What every game provides

```js
export default {
  id: 'sea-battle',
  name: 'Sea Battle',
  type: 'hidden',            // quick | strategy | luck | hidden | touch
  hasSecrets: true,          // use the "pass the phone" cover

  // Rules: pure, with no DOM, clock, network or unseeded randomness
  createState({ starter, options, random }),
  activeSeats(state),        // ['host'], ['guest'], or both at once
  legalMoves(state, seat),
  prepare(state, seat, move, random),  // move -> event, with any luck filled in
  reduce(state, event),      // -> new state; illegal events change nothing
  result(state),             // null | { winner: 'host' | 'guest' | 'draw', detail }
  viewFor(state, seat),      // the state with the other side's secrets removed

  // Behavior
  timeoutMove(state, seat, random),
  chooseAiMove(view, seat, level, random),

  // Screen
  mount(root, { onMove, settings }),   // -> { update(view), destroy() }
};
```

Rules that matter:
- **Luck happens once.** Dice, shuffles and throws are decided by the acting player's phone in `prepare`, then travel inside the event. Both phones run the same `reduce` and reach the same state.
- **The starting state is made once** by the host and sent to the guest.
- **The screen and the computer only receive `viewFor`.** That makes it impossible for the computer to peek by accident.
- **Physical games send results.** The thrower's phone works out where a dart lands; the other phone only animates it.
- **Touch games validate structure, not skill.** `legalMoves` returns the kind of move allowed, such as "throw a dart".
- **When both seats are active,** events must give the same result in either order. Keep each player's part of the state separate.
- **The computer answers within 300 ms** on a mid-range phone, plus a deliberate pause.†

### 5.4 Online messages

| Message | Purpose |
|---|---|
| `HELLO` | Name, player ID, app version |
| `WELCOME` / `ROOM_FULL` | Host accepts the first guest, turns away anyone else |
| `EVENT` | A game move or match action (ban, choose, next game) |
| `SYNC` / `MISSING` | Compare progress after a reconnect, then send what's missing |
| `SNAPSHOT` | The full match, if one side has lost it |
| `PAUSE` / `RESUME` / `QUIT` | Match control |
| `EMOTE` | One of a fixed set of reactions, sent by number |

Every `EVENT` carries `matchId`, `gameNumber`, `seat`, `n` (that seat's own counter) and `after` (how many of the other seat's events had been applied). A phone:
- accepts events only from the locked-in opponent, and only for the opponent's seat
- ignores duplicates
- holds an event until everything it depends on has arrived

### 5.5 Reconnecting

Phones drop connections whenever the player switches apps, so this is a core feature.

- Each phone saves the match and its event log after every event.
- On return, both compare counters and exchange only the missing events.
- If one side lost its data, the other sends a snapshot.
- A guest is recognized by a random player ID stored on their phone, so they can get back into a locked room.
- If the app versions don't match, both are asked to refresh.

### 5.6 Fairness and privacy

- With no referee server, both phones hold the full state, and secrets are only hidden on screen. Someone with developer tools could peek. That's acceptable between friends, and it makes reconnecting much simpler.
- The app stores names, settings and records on the device only. An online opponent receives your chosen name and random player ID.
- A direct connection reveals each player's IP address to the other, and the connection services involved can see it too. Say so briefly on the About screen.

### 5.7 Reusing Ladders & Fangs

| From Ladders & Fangs | Plan |
|---|---|
| `network.js` | Copy. New `APP_ID`; add the two-player lock and sender checks |
| `rng.js`, `audio.js`, `screens.js`, `icons.js` | Copy and trim |
| `settings.js`, `solo-save.js`, `sw.js` | Copy with new names |
| `main.js` | Take the ideas (rejoin, pause, handover, rematch, emotes), rewrite the code as shell modules |
| Rules, board, dice, cards, AI, tutorial | Don't copy |

Both games will share the address `ivascaflavius.github.io`, and therefore browser storage. Everything here must use its own prefix: `dozenDuels.` for storage and `dozen-duels-` for caches.

Two lessons to keep:
- Don't add a "share room code" button. On Android, opening the share sheet broke the connection while it was being made.
- Pause when the page is hidden, not when it merely loses focus.

### 5.8 Layout and accessibility

- Works from 320 px wide, in portrait, with no page scrolling during a game.
- The board stays the same size for the whole game.
- Controls are at least 44 px where the board allows it. On denser boards, show a preview before the move counts.
- Players differ by shape or pattern as well as color.
- Respect the reduced-motion setting. Sound and vibration are optional.
- Every game has a one-screen "How to play" with a picture, shown the first time.

## 6. Screens

1. **Menu:** Play online, Same phone, Computer, Continue match, Records, Settings
2. **Set up:** format, difficulty or names, game options
3. **Connect:** show the code, or enter it
4. **Ban**
5. **Choose the next game:** available, played, banned and locked games
6. **Game:** both players and the match score on top, board in the middle, actions within thumb reach below
7. **Game result:** points won, the running score, who chooses next
8. **Match result:** final score, game-by-game summary, rematch
9. **Records**

A single game skips 4, 5 and 8.

## 7. Replay features

**Version one**
- **Friend record:** lifetime match score against each online opponent, plus best and worst games. Kept on each phone and matched by player ID, so clearing browser data resets it. Computer results are kept separately; same-phone results aren't recorded.†
- **Daily challenge:** the same three games and setups for everyone, against the Normal computer, with a result to share as text. The first finished attempt counts.†
- **Reactions** and quick rematch.

**Later, if the core is fun:** twist cards, one wager per match, computer characters with a boss run through all 12, unlockable themes, and more games. Shuffleboard and Penalty Shootout are first in line, followed by Bowling.

## 8. Build order

| Stage | What | Done when |
|---|---|---|
| **1. Prove it** | Shell, all three modes, single-game format, Tic-Tac-Toe, Sea Battle | Two real phones on **different mobile networks** finish both games, including after one switches apps and after one reloads |
| **2. The match** | Four in a Row, Dots and Boxes, Pig, Memory Match, Quick 5, scoring, choosing | A Quick 5 plays from start to finish in all three modes. Bans stay off, since only six games exist |
| **3. Depth** | Reversi, Checkers, Nine Men's Morris, Dominoes, bans, Ten, Playlist | Ten games work, and Hard clearly beats Easy in simulated matches of each |
| **4. Touch** | Darts, Shooting Gallery, Full Dozen | Both feel fair on one iPhone and one Android phone, and a Full Dozen can be completed |
| **5. Finish** | Records, daily challenge, How to play, offline, sound, polish | Installs and plays offline. Someone new can start a match without help |

Stop after stage 2 and play it with a few people. If they don't ask for a rematch, fix that before adding games.

### Tests

For every game:
- its rules, including each way to win, lose and draw
- random full games always finish, and only legal moves are accepted
- two copies fed the same events always end up identical
- `viewFor` never contains the other side's secrets

For the shell:
- scoring, bans, choosing, the Strategy limit, early finish, tiebreaker
- events that arrive late, twice or out of order
- a third person can't join
- the service worker's file list is complete

## 9. Risks and open questions

| Question | Why it matters | Current thinking |
|---|---|---|
| **Which TURN relay?** | Some mobile networks block direct connections, and Ladders & Fangs has no fallback | Measure in stage 1. A relay needs credentials, and any placed in a public static site can be copied. Prefer a provider with short-lived credentials (which needs a tiny helper service) or a strict usage cap |
| **Which Trystero version and strategy?** | Ladders & Fangs loads version 0.20.0 with the torrent strategy from a CDN, so online play depends on both | Start with the same, then compare other strategies on real phones |
| **Is the name free?** | A web search found no game called Dozen Duels, but stores and trademarks weren't checked | Check before publicizing it |
| **Are the lengths right?** | A Quick 5 that drags loses its appeal | Time real games in stage 2, then adjust boards and limits |
| **Is Vanishing Tic-Tac-Toe fair to both starters?** | Going first may be a big advantage | Simulate it. Three rounds with alternating starters should soften it |
