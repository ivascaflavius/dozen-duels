# Dozen Duels: specification

How the game works and why it's built the way it is. For playing it and running the code, see the [README](README.md).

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

**Out of scope**
- Playing with strangers, public lobbies, global leaderboards
- More than two players, spectators, free-text chat
- Protection against a determined cheater (see 5.6)
- Twist cards, wagers, computer characters, unlockable themes (see 7)

## 2. Ways to play

### Opponents

| Mode | How it works |
|---|---|
| **Online** | One player hosts and reads out a five-character room code. The other types it in or scans a QR code. Friends who have played before can reconnect without a code (see 5.4). |
| **Same screen** | Players take turns on one screen. Games with secrets show a "pass it on" cover between turns. |
| **Computer** | Easy, Normal or Hard. Works offline. |

### Formats

| Format | Games | Bans | Who chooses |
|---|---|---|---|
| **Single game** | 1, with instant rematch and a running tally | None | The host |
| **Quick 5** | 5 | One each | See 3.2 |
| **Ten** | 10 | One each | See 3.2 |
| **Full Dozen** | All 12 | None | See 3.2 |
| **Playlist** | 2 to 12 different games, in a set order | None | The host, up front |

## 3. Match rules

### 3.1 Scoring

- Win: **3 points**. Draw: **1 point each**. Loss: 0.
- The **final game is worth double**: 6 for a win, 2 each for a draw.
- Most points wins the match.
- If someone's lead is bigger than the points still available, the match ends there. The result says so and offers to **play the remaining games anyway**, just for fun. Points keep adding up on screen, but the winner stays the same, even if someone leaves, and nothing more goes on record. Online, the host's phone offers it.
- If points are level at the end, **Rock Paper Scissors** decides it, first to 2 (see 3.6).

A single game awards no points, only a win, loss or draw.

### 3.2 Choosing games

1. In Quick 5 and Ten, each player secretly bans one game or taps **Skip** to ban nothing. Choices are revealed together. If both ban the same game, only that game is removed. Running out of time counts as Skip. Bans only happen when enough games would be left to fill the match.
2. A coin toss decides who chooses the first game.
3. After that, **the loser of the last game chooses**. After a draw, the player behind on points chooses. If points are level too, it's whoever didn't choose last.
4. No game is played twice in a series.
5. **Surprise me** picks at random from what's allowed.
6. A **Quick 5 contains at most one Strategy game**. Once one is played, the others are locked for that match.

The computer bans and chooses at random from what's allowed. It never skips its ban.

### 3.3 Who goes first

- **Most games alternate.** Whoever started the first game of a series also starts the third, the fifth and so on; the other player starts the rest.
- **A single Rock Paper Scissors throw** (see 3.6) decides instead for:
  - the first game of a match, single games included
  - the final of a series, which is worth double
  - every Four in a Row, where starting is a real advantage: a perfect starter always wins
- The winner of a throw starts, **except in Pig, where they go second.** There the second player knows the score to beat. In 3,000 simulated games they won 62% between Normal computers and 54% between Hard ones.
- A rematch swaps who started the first game, with no throw for it. Choosing another game after a single one is a new match, with a new throw.
- On one screen, and in the daily challenge, a coin toss replaces every one of these throws. In the daily challenge it falls the same way for everyone.

### 3.4 Time limits

- **Online:** 30 seconds per decision. Each phone runs only its own player's clock.
- **Same screen and computer:** off by default, available in Settings.
- When time runs out, the game plays a random legal move for you. Exceptions are listed under each game.
- Three timeouts in a row forfeits that game.

### 3.5 Leaving and pausing

- If a connection drops, the other player sees a 45-second countdown. After that they can keep waiting or claim the match.
- Pausing online pauses both players, and the other side sees why. A round of Shooting Gallery can't be paused, but the time between rounds can.
- Quitting deliberately counts as losing the match.
- **Undo** is available against the computer only. It takes back your last move and the computer's reply, but never a die roll, a flipped card, a drawn tile, a shot or a throw, since those reveal something or test skill. So it's offered in Tic-Tac-Toe, Four in a Row, Dots and Boxes, Nine Men's Morris, Reversi and Checkers. Not in the daily challenge, nor once a game is over.

### 3.6 Rock Paper Scissors

Both players choose secretly and the choices are revealed together. Matching choices are replayed. If time runs out, a choice is made at random.

It plays as a face-off: both fists shake three times, open together, and the winner's hand grows while the other fades. A draw says so before both pick again. Nothing else on screen gives the result away before the hands do.

| Used for | Format | On the same screen |
|---|---|---|
| Who starts the third round of Tic-Tac-Toe | One throw | Coin toss instead |
| Who starts the first game, the final, and any Four in a Row | One throw | Coin toss instead |
| A match that ends level on points | First to 2 | Played in full, passing the phone with choices covered |

It isn't used to settle drawn games, which score 1 point each. Darts and Pig have their own ways to break a tie.

## 4. The games

Lengths are estimates. "Starter" means the player going first under 3.3.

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
| 9 | Dominoes | Hidden information | 5 min | Yes |
| 10 | Sea Battle | Hidden information | 5 min | Yes |
| 11 | Darts | Touch skill | 3 min | No |
| 12 | Shooting Gallery | Touch skill | 2 min | No |

Computer levels follow one pattern: **Easy** makes obvious mistakes, **Normal** is a fair opponent for a casual player, and **Hard** plays well but never uses information a human wouldn't have.

### Styles
Eight games come in two styles. Each second style changes one thing about the game:

| Game | Classic | Second style |
|---|---|---|
| Tic-Tac-Toe | Marks stay | **Vanishing:** three marks each |
| Four in a Row | Drop only | **Pop Out:** drop, or pull your own disc out of the bottom row |
| Dots and Boxes | Every box counts one | **Treasure:** three boxes count three |
| Nine Men's Morris | Nine pieces each | **Five Men's:** a smaller board and five pieces each |
| Checkers | Take every piece | **Giveaway:** lose all of yours |
| Memory Match | Cards stay put | **Shuffle:** a wrong pair swaps places |
| Sea Battle | One shot at a time | **Salvo:** one shot for each ship left, fired together |
| Darts | Highest total | **Countdown:** from 101 to exactly zero |

- **Classic is always the default.** Surprise me, the computer, a choice that runs out of time and the daily challenge all use it.
- **Making a Playlist:** tap the game tiles in the order you want to play them, and tap one again to take it off. Each picked tile shows its number, and the last one's is gold, with "Double points" under the game's name. Below, a Styles section has one line for each picked game that has a choice.
- Whoever picks the game picks the style: on the setup screen for a single game, for each such game in a Playlist, otherwise when choosing the next game. Setup remembers the last style used for each game.
- Each style has its own quick help, shown the first time it's played. Both styles share one record.

### 4.1 Tic-Tac-Toe
- 3×3 grid. Three in a row wins a round. Best of three rounds: one player starts the first and the other starts the second. If a third is needed, **Rock Paper Scissors** decides who starts it (see 3.6).
- **Vanishing mode:** each player has at most three marks. Placing a fourth removes your oldest first, then the line is checked. You can't place into the square being vacated. The mark about to vanish is shown faded.
- **Classic mode:** normal rules. If rounds won are equal after three, the game is a draw.
- A Vanishing round with no winner after 40 marks is a drawn round.
- **Computer:** Easy often plays at random, Normal looks two moves ahead, Hard searches deeper.

### 4.2 Four in a Row
- 7 columns by 6 rows. Discs fall to the lowest free space. Four in a line in any direction wins. A full board is a draw.
- **Touch:** tap or drag over a column to preview, release to drop.
- **Pop Out:** instead of dropping, you may pull a disc of your own out of the bottom row, using the arrow under it. Everything above slides down. A pop can make four for either player, or both, in which case whoever popped wins. A full board isn't the end while discs can be popped. After 80 moves it's a draw, with a countdown over the last ten.
- **Computer:** look-ahead search, deeper at higher levels.

### 4.3 Dots and Boxes
- 4×4 boxes (5×5 dots). Draw one line per turn. Completing a box claims it and gives you another turn.
- Most boxes wins. 8 each is a draw.
- **Treasure:** three boxes, picked at random and marked with a gold coin from the start, are worth 3 points each. Most points wins; 11 each is a draw.
- **Touch:** tap near a line. The nearest free line highlights before you lift your finger.
- **Computer:** Easy takes boxes when it sees them, Normal avoids giving them away, Hard also counts chains.

### 4.4 Nine Men's Morris
- Standard 24-point board, 9 pieces each.
- **Place** pieces in turn, then **slide** them along lines to a neighboring point. With only three pieces left, yours may **fly** to any free point.
- Three in a line is a mill, and lets you remove one rival piece. It can't come from a mill unless they all are. Closing two mills at once still removes only one.
- You lose with fewer than three pieces after the placing phase, or with no legal move.
- **Draw:** the same position three times, or 25 moves each without a removal.
- **Five Men's:** the board without its inner square, so 16 points, and five pieces each. No flying. Six pieces each is the other traditional way, but then good players only block each other: 45 of 60 simulated Hard games were draws. With five it's 42 of 100 on Hard and 31 of 200 on Normal, and starting makes little difference.
- **Computer:** look-ahead search scoring mills, mobility and pieces.

### 4.5 Reversi
- 8×8 board, standard four-disc opening. The starter plays dark.
- Every move must trap at least one rival disc in a line, and all trapped discs flip. With no legal move you pass automatically.
- The game ends when neither can move. Most discs wins; 32 each is a draw.
- Legal moves are marked on the board.
- **Computer:** Easy grabs discs, Normal values corners and edges, Hard searches with mobility scoring.

### 4.6 Checkers
- 8×8 board, 12 pieces each, on dark squares.
- Ordinary pieces move and capture diagonally forward. Kings move and capture one step in both directions.
- **Captures are mandatory**, including every further jump in a chain. If there are several, you choose. Pieces that must capture are highlighted.
- Reaching the far row makes a king and ends the turn.
- You lose with no pieces or no legal move.
- **Draw:** the same position three times, or 40 moves each without a capture or an ordinary piece advancing.
- **Giveaway:** the same moves, but losing your last piece or having no legal move wins. Where Classic would be a draw, whoever has fewer pieces left wins, and only equal numbers are a draw. Without that, 40% of simulated games were drawn; with it, 4% or fewer.
- **Computer:** look-ahead search that follows captures through to the end.

### 4.7 Pig
- One die. Roll as often as you like to build a turn total, then **bank** it. Roll a 1 and the turn total is lost.
- First to **50**, with equal turns: if the starter gets there first, the other player has one last turn. Highest banked score wins. If level, each takes one more turn until it isn't.
- **Timeout:** banks the current total, or rolls once if it's zero.
- **Computer:** Easy banks at erratic totals, Normal banks near 20, Hard adjusts to both scores.

### 4.8 Memory Match
- 24 cards, 12 pairs, laid out 4 across by 6 down.
- Flip two. A match keeps the pair and gives you another go. Otherwise both flip back after about a second and the turn passes.
- Most pairs wins. 6 each is a draw.
- Pictures differ in shape as well as color.
- **Shuffle:** two cards that don't match flip back and then visibly swap places. Pairs stay where they are. The computer forgets a little more than in Classic.
- **Computer:** remembers cards it has seen, with a chance of forgetting. It never looks at a card that hasn't been flipped.

### 4.9 Dominoes
- Double-six set, 28 tiles. 7 each, 14 in the stock.
- The starter plays any tile, then players match either end of the line.
- If you can't play, draw until you can. If the stock is empty, you pass. If you can play, you must.
- First to empty their hand wins. If both are blocked, the lowest pip total wins; equal is a draw. One hand per game.
- **Same screen:** the screen is covered between turns.
- **Computer:** Easy plays at random, Normal sheds heavy tiles, Hard also tracks which numbers you couldn't match.

### 4.10 Sea Battle
- Each player has an **8×8 sea** and four ships of length **4, 3, 3 and 2**. Smaller than the traditional board, so it stays short and squares are big enough to tap.
- Ships lie across or down, and may touch. Placement has a 60-second limit online and a Shuffle button. Unplaced ships are placed at random.
- One shot per turn, and **a hit gives you another shot**. Sinking a ship is announced. Sink all four to win. There are no draws.
- **Salvo:** you mark one square for each ship you have left, and about a second after the last mark they're all fired together. Tapping a marked square before then takes it back, and pausing holds fire. Hits don't earn extra shots, and losing a ship costs you one. The very first salvo is only two shots: with four, whoever starts won 64% of simulated games, and with two it's 52%. A turn has 45 seconds; out of time, what's marked is fired and the rest go at random.
- **Salvo's shots** are shown as a row of pegs above the board: empty, marked, then red for a hit or white for a miss. A large count follows ("3 hits!", "Ship sunk!"). The row stays until the player marks again, and the other player's last salvo is shown the same way by "Your sea".
- **Same screen:** the screen is covered before each player's placement and at each change of turn. After a salvo there are three seconds to see the result first.
- **Computer:** Easy shoots mostly at random, Normal follows up hits, Hard also targets where the remaining ships could fit.

### 4.11 Darts
- Standard board. Three rounds of three darts each, highest total wins.
- Singles score 1 to 20, with double and triple rings, 25 for the outer bull and 50 for the bull.
- **Touch:** hold and drag to aim. The sight drifts, and drifts more the longer you hold. Each hold drifts differently, so it can't be learned by heart. An arrow shows the angle and a gauge the power, and both stay up after the throw to learn from. Flick up to throw. A flick that's too soft lands low, too hard lands high. Lifting without a flick doesn't throw.
- If level, one extra dart each, up to three times, then it's a draw.
- **Countdown:** both start at 101 and must land on exactly zero, with any dart. Going below zero ends the turn and undoes all of it. If the starter finishes first, the other player has one last turn; if both finish in the same round, fewer darts wins, and equal is a draw. After eight rounds each, the lowest score wins.
- **Timeout:** throws at the current aim, or loosely toward the middle if nothing is being aimed.
- **Keyboard:** arrow keys aim, Space throws.
- **Computer:** picks a target and misses by a random amount that shrinks with difficulty.

### 4.12 Shooting Gallery
- Players take turns at the same stall, four rounds each. A round is six shots in eight seconds, after a short call that names whose turn it is, then "Go!" for the shooter. Tap moving targets to hit them. Highest score wins; equal is a draw.
- Targets:

| Target | Points | Behavior |
|---|---|---|
| Can | 10 | Slow, common |
| Bottle | 25 | Smaller, faster |
| Gold star | 50 | Rare, very quick |
| Decoy (duckling) | −20 | Looks friendly; leave it alone |

- A round ends with the sixth shot or when time is up. Then you watch the other player's round while your cylinder is loaded again, one shell at a time over their eight seconds. If they finish early, the rest go in quickly, so nobody waits for it. A score can't go below zero.
- **Watching:** the same in every mode. You see the other player's targets, every hit and every miss as they happen. The stall is framed in the shooter's color throughout.
- **Fair rounds:** in each round, whoever shoots second gets targets with the same values, speeds and timing on different paths, so it's fair but not a preview.
- Each round starts when its player taps Start, which leaves time to hand over a shared phone. Out of time, it starts by itself.
- **Online:** both phones work out the targets from the same seed. The shooter's phone judges the aim and sends each shot.
- Leaving the app or reloading the page doesn't stop the clock. Points already scored are kept.
- **Computer:** a time between shots and a hit chance for each target. It shoots its round live.
- Use original art and this name. Nothing should resemble Nintendo's Duck Hunt.

### Names
Games go by the generic names above. Avoid Connect Four, Battleship, Othello and Duck Hunt, which are other companies' brands.

## 5. Technical design

### 5.1 Stack
- Plain HTML, CSS and JavaScript modules. No framework and no build step.
- [Trystero](https://github.com/dmotz/trystero) for peer-to-peer connections over WebRTC.
- `node --test` for tests.
- Installable, with a service worker for offline play.

### 5.2 Layout

```
index.html  style.css  LICENSE
manifest.webmanifest  icons/   what installing needs
sw.js                offline copy of every file
art/                 the cover
js/
  main.js            startup, menus, dialogs
  extras.js          daily challenge and records screens, backup, install and About dialogs
  text.js            picks the language
  text/              all wording: en.js and ro.js
  version.js         bump when messages, events or states change shape
  shell/
    match.js         a run of games: who starts, the tally, what comes next
    series.js        the rules of a match of several games: formats, bans, points
    steps/           what happens between games: ban, choose, throw
    search.js        look-ahead for the computer in board games
    touch.js         picking a square, moving a piece
    demo.js          plays the quick help animations
    session.js       runs the current game; the same for all three modes
    sync.js          the event log of one game
    link.js          keeps two phones the same; reconnecting
    messages.js      checks everything received
    network.js       the only file that talks to Trystero
    diagnostics.js   connection details
    records.js  daily.js  backup.js   what's kept after a match
    updates.js       installing, and moving to a newer version
    audio.js  music.js   sounds and tunes, made in the browser
    navigation.js    the back button
    phone.js         keeping the screen awake, preventing accidents
    throw.js         Rock Paper Scissors, for the shell and for games (pure)
    highlights.js    what a match is remembered for
    finish.js        the moves pieces make when a game is won
    timer.js  save.js  rng.js  qr.js  dom.js
  games/
    index.js         the list of all games
    tic-tac-toe/     index.js  rules.js  ai.js  view.js  demo.js
    sea-battle/      ...
tests/
```

The shell never contains rules for a particular game, and a game never touches the network, storage or other games. The one shared piece of rules is `throw.js`, which Tic-Tac-Toe uses inside its own state.

### 5.3 What every game provides

```js
export default {
  id: 'sea-battle',
  hasSecrets: true,          // use the "pass it on" cover

  // Rules: pure, with no DOM, clock, network or unseeded randomness
  createState({ starter, options, random }),
  isValidState(state),       // could this starting state be real? For received matches
  activeSeats(state),        // ['host'], ['guest'], or both at once
  legalMoves(state, seat),
  prepare(state, seat, move, random),  // move -> event, with any luck filled in
  reduce(state, event),      // -> new state; illegal events change nothing
  result(state),             // null | { winner: 'host' | 'guest' | 'draw', detail }
  viewFor(state, seat),      // the state with the other side's secrets removed

  // Behavior
  timeoutMove(state, seat, random),
  decisionSeconds(state, seat), // optional; 30 if missing, no limit if null
  runsOn(state, seat),       // optional; true while nothing may pause this player
  chooseAiMove(view, seat, level, random),
  computerWait(view, seat, level), // optional; for games against the clock
  canUndo(event),            // optional; true if taking this move back gives nothing away

  computerPause,             // optional; milliseconds before the computer moves
  soundFor(state, event),    // which sound a move makes
  isTense(state),            // true when it's nearly over, from what both players can see

  // Screen
  mount(root, { onMove, playSound, settings }),   // -> { update(view, { canAct, names, ... }), destroy(), finish?(winner) -> ms }
};
```

Its type and how to load it are listed in `games/index.js`, and its name and wording are in each file of `text/`.

Rules that matter:
- **Luck happens once.** Dice, shuffles and throws are decided by the acting player's phone in `prepare`, then travel inside the event. Both phones run the same `reduce` and reach the same state.
- **The starting state is made once** by the host and sent to the guest.
- **The screen and the computer only receive `viewFor`.** That makes it impossible for the computer to peek by accident.
- **Physical games send results.** The thrower's phone works out where a dart lands; the other phone only animates it.
- **Touch games validate structure, not skill.** `legalMoves` returns the kind of move allowed, such as "throw a dart".
- **When both seats are active,** events must give the same result in either order. Keep each player's part of the state separate.
- **The computer answers within 300 ms** on a mid-range phone, plus a deliberate pause.

### 5.4 Online messages

| Message | Purpose |
|---|---|
| `HELLO` | Host tells a phone that arrives it's the host, with its app version |
| `JOIN` | Guest answers with name, player ID and app version |
| `WELCOME` / `ROOM_FULL` | Host accepts the first guest, with a pair key if they're new, and turns away anyone else |
| `EVENT` | A game move or match action (ban, choose, Rock Paper Scissors) |
| `SYNC` / `MISSING` | Compare progress after a reconnect, then send what's missing |
| `SNAPSHOT` | The full match, if one side has lost it |
| `PAUSE` / `RESUME` / `QUIT` | Match control |
| `READING` | A player has the quick help open, or has finished with it |
| `NEXT` | Guest asks the host to move the series on |
| `REMATCH` | Guest asks the host for another game |
| `REACT` | A reaction, sent by number (see 7) |

Every `EVENT` carries `matchId`, `gameNumber`, `seat`, `n` (that seat's own counter) and `after` (how many of the other seat's events had been applied). A phone:
- accepts events only from the locked-in opponent, and only for the opponent's seat
- ignores duplicates
- holds an event until everything it depends on has arrived

**Joining with a QR code.** The host's screen shows the room code and a QR code for a link that contains it. Scanning opens the game with the code filled in, and one tap joins. The QR code is drawn on the phone, never by an outside service. On iPhone the link opens in Safari even if the game is installed, so typing the code in the installed app stays an equal option.

**Playing again without a code.** The first time two people connect, the host creates a long random **pair key** and sends it to the guest. Both phones keep it with that friend's record.
- The menu then shows "Play with Ana". Both players tap it and meet in a private room worked out from the pair key.
- Both need the app open at the same time. The waiting screen says so, and offers a normal room code instead.
- If both arrive together, the player whose ID sorts first is the host.
- Player IDs alone aren't used for this, because a shared friend would know both.
- Removing a friend deletes the pair key.

**Incoming messages are untrusted.**
- Check the type, size and shape of every message, and ignore anything malformed.
- Limit names to 16 characters and only ever show them as plain text.
- Check a received snapshot before using it.
- A bad message never crashes or ends the match.

### 5.5 Reconnecting

Phones drop connections whenever the player switches apps, so this is a core feature.

- Each phone saves the match and its event log after every event.
- On return, both compare counters and exchange only the missing events.
- If one side lost its data, the other sends a snapshot.
- A guest is recognized by a random player ID stored on their phone, so they can get back into a locked room.
- If the app versions don't match, both are asked to refresh.

**Finding each other.** `network.js` works around a few things that aren't obvious from the code:
- Each connection runs in a hidden frame of its own. Browsers hide a phone's local address behind a temporary name, and a name more than about two minutes old may no longer be found. A new frame gets a fresh one.
- Trystero repeats a failed attempt only every minute or two, so the app reopens the room itself: every 16 seconds for the guest, every minute for the host. The different times keep both from restarting together.
- It lists its own matchmaking servers, because some of Trystero's defaults have stopped answering. Check them now and then.

### 5.6 Fairness and privacy

- With no referee server, both phones hold the full state, and secrets are only hidden on screen. Someone with developer tools could peek. That's acceptable between friends, and it makes reconnecting much simpler.
- The app stores names, settings, records and pair keys on the device only. An online opponent receives your chosen name, your random player ID and the pair key for the two of you.
- A direct connection reveals each player's IP address to the other, and the connection services involved can see it too. The About page says so.

### 5.7 Living next to Ladders & Fangs

Both games share the address `ivascaflavius.github.io`, and therefore browser storage. Everything here uses its own prefix: `dozenDuels.` for storage and `dozen-duels-` for caches.

Two lessons came from that game:
- Don't add a "share room code" button. On Android, opening the share sheet broke the connection while it was being made.
- Pause when the page is hidden, not when it merely loses focus. Shooting Gallery is the exception (see 5.12).

### 5.8 Layout and accessibility

- Works from 320 px wide, in portrait, with no page scrolling during a game.
- The board stays the same size for the whole game.
- Controls are at least 44 px where the board allows it. On denser boards, show a preview before the move counts.
- Players differ by shape or pattern as well as color.
- Respect the reduced-motion setting. The game is fully playable with sound and vibration off.
- Every game has a quick help card, shown before the game starts (see 5.15).
- It speaks **English** and **Romanian**. All wording lives in `js/text/`, one file per language with the same shape, and `text.js` picks one as the game opens. A test fails if a phrase is missing or left in English.
- English is the default. A phone set to Romanian is asked once whether to switch. Settings has the choice at any time outside a match, and changing it reopens the game.
- Each phone in an online match uses its own language, since only moves and names are sent.
- Phrases with a player's name must also work for "You". Romanian avoids putting a name in the genitive, which can't be formed for every name.
- Link previews and the installed app's name stay in English.
- To add a language, copy `en.js`, translate it, then list it in `text.js` and `sw.js`.

### 5.9 Look: the wooden toy box

All 12 games feel like pieces from the same box: warm wood boards, chunky painted pieces, rounded corners, soft shadows and a felt or tabletop background.

- **Menus:** buttons, game tiles and tabs are planks with grain, and green ones are painted wood. Text fields, sliders and plain buttons stay plain, so they're easy to read. The background is a tabletop of wide, pale planks on the menus only; in a game it's plain, so the board stands out.
- **The logo:** the X and O drop in when the game opens, then do something small every six to ten seconds: hop, spin, roll, bump or change places. Tapping one makes it jump. It rests behind dialogs, in the background and with reduced motion.
- **Shared parts:** one set of colors, wood textures, piece styles, buttons and type used by every game. A game doesn't invent its own.
- **Player colors:** the same two everywhere, always paired with a different shape or pattern.
- **Accent color** for each game type, used on tiles, headers and highlights.
- **Light and dark themes:** a daylight table and an evening one. The default follows the phone's setting. Browsers that darken light pages by themselves, such as Safari 27.3 and Chrome on Android, are asked not to.
- **Drawing:** SVG and CSS for board games, canvas for Darts and Shooting Gallery. Wood grain is drawn in code or as small repeating images, not large photos.
- **Trays:** what waits beside a board sits in a shallow wooden box: your dominoes, the ships still afloat, pieces to place in Nine Men's Morris, shots in Shooting Gallery. The cards of Memory Match and the power gauge in Darts are framed the same way. A tray is darker and flatter than the board and never glows, so the board stays the thing to look at. Sunk ships leave a dark shape in theirs. Trays keep their size as they empty, so nothing moves.
- **Pressing and pointing:** wooden buttons go down when pressed. Buttons without wood, such as Back, get a soft patch of colour instead. With a mouse, buttons brighten under it and the boards show what can be played: a disc over the column, the line about to be drawn, a piece that can move. A touch screen gets none of the mouse highlights, as they'd stay behind after a tap.
- **Motion:** pieces slide, drop and flip with a little weight. Most animations last under 400 ms and never hold up the next move. With reduced motion on, they become simple fades.
- Every button and choice has a small icon beside its words, never instead of them. They're drawn in `icons.js` in the color of the text.
- **Results:** a gold trophy with confetti for a win, a silver medal for a loss, two gold medals for a draw. A player's X or O never stands for a result, because a red X over good news reads as a mistake. On a shared phone somebody always wins, so it's always the trophy.
- **Finishes:** a won game ends with a moment of its own on the board: the winning line hops piece by piece, the loser's pieces are swept off, the last ship goes down, the totals race up. It takes one to two seconds and a tap skips it. Draws and forfeits go straight to the result. With reduced motion everything only fades.
- **Tension:** when a game is nearly over the board's edge glows and the music thins out to a heartbeat. It reacts only to what both players can see, such as the last round, one ship left or one tile in hand. It never gives away a threat: three in a row in Four in a Row changes nothing.
- **Highlights:** the result of a match shows up to three things worth remembering, such as the best throw, a comeback or a very quick win, each from a different game. A single game shows up to two. They're found by replaying each finished game's log, and carried along with the match.
- **Frames:** every board has the same beveled, grained wooden frame, with its surface set a little deeper. A new game should reuse it.
- Darts looks like a painted board, and Shooting Gallery like a wooden fairground stall. Sea Battle is a pegboard with carved boats, drawn in its `ships.js`: a small white peg is a miss, a big red one a hit.

### 5.10 Sound and music

- **Generated in the browser.** No audio files to download.
- **Shared effects:** tap, place, capture, your turn, win, lose, draw. Wooden knocks and clacks, to match the look.
- **Signature effects,** a few per game where they help: a dart's thud, a splash and a hit in Sea Battle, dice, a can being knocked over.
- **Music:** one calm track for the menu and one per game type. It gets slightly livelier in a double-points final game. Each is a loop of chords on a marimba, with a few written phrases to choose from, so it never repeats exactly. Where the browser allows it, it plays alongside the player's own music.
- **Controls:** separate volume for effects and music, plus one mute button that's always reachable from the pause menu. Defaults: effects 80%, music 40%.
- Audio starts after the first tap, because browsers require it, and stops whenever the app is hidden or muted. The browser's sound system is put to sleep then too, to save the battery.
- Nothing is communicated by sound alone.

### 5.11 Performance

Targets for a mid-range phone:

| What | Target |
|---|---|
| Darts and Shooting Gallery | 60 frames a second |
| Response to a tap | Visible within 100 ms |
| Computer's thinking time | Up to 300 ms, without freezing the screen |
| First load, excluding Trystero | Under 300 KB compressed |
| Opening a game | Under half a second |

- `games/index.js` holds only names and details. A game's code loads when it's chosen, and the online code loads only for online play.
- Leaving a game must release its timers, listeners and canvas, so a Full Dozen doesn't slow down as it goes.
- Stop drawing while the app is hidden or the screen isn't changing.
- Animate with movement and opacity rather than changes that force the page to be laid out again.
- Limit canvas resolution on very sharp screens.

### 5.12 Behaving well on phones

**Back button and back swipe.** One handler in `navigation.js`, applied in this order:

1. A dialog or menu is open: close it.
2. In a match: open the pause menu. Leaving from there needs a confirmation.
3. On the pause menu: resume.
4. On any other screen: go back one step. Leaving the room-code screen cancels the room.
5. On the main menu: leave the app as normal.

A web page can't block Back completely, and Chrome can ignore history entries added before the player has tapped anything. So this is a courtesy, and **the saved match is the real protection**: reopening the app offers to continue or rejoin.

**Other protections**
- Turn off pull-to-refresh, double-tap zoom, text selection and the long-press menu during games.
- Keep important swipes away from the screen edges, where phones use them to go back. This matters most for Darts.
- Keep the screen awake during a match where the browser supports it, and ask again when the player returns. Let it dim as usual on menus, when paused, on a result, and after 5 minutes without a touch. Online it stays awake for 15 minutes without a touch, even when paused or on a result, because a phone that goes to sleep drops out of the match.
- Respect notches and rounded corners.
- Shooting Gallery is the exception to pausing: a round's eight seconds keep running if a player leaves or presses Back. The match then pauses once the round is over, if they asked for that.

**iPhone limits**
- Web apps can't reliably vibrate, so vibration is only ever an extra. Darts uses it.
- The installed app may keep its data separately from Safari, so records may not carry over. Say so when suggesting installation.

### 5.13 Installing and updating

- Installable, with its own icon, name, splash color, and no browser bars, locked to portrait where supported.
- On Android, offer an Install button when the browser allows it. On iPhone, show short "Add to Home Screen" steps instead. Offer it on the menu after a finished match, not on the first visit. "Not now" hides it there, and Settings keeps it.
- The service worker stores every game, so all of them work offline against the computer or on the same screen. Online options show a clear message when there's no connection.
- **An update never interrupts a match.** It downloads in the background as a whole new copy, and an Update button on the main menu switches to it. Files of two versions never mix.
- Look for an update before hosting or joining, since both players need the same version. If there is one, the page reloads into it and carries on by itself. After four seconds without an answer it goes ahead anyway.
- Publishing stamps every build, so there's nothing to remember. Local copies skip the offline copy, unless `?sw` is added to the address.
- Installation and saved files are limited to `/dozen-duels/`, so they never affect Ladders & Fangs.

### 5.14 Publishing and diagnosing problems

- Installing, offline play and keeping the screen awake need a secure address, so test them on the real GitHub Pages site.
- A GitHub Actions workflow runs the tests on every push to `main` and publishes only if they pass.
- **Connection details,** reached from Settings and from any failed connection, shows the app version, connection state, whether the link is direct or relayed, the time taken to connect, and the reason for the last failure.
- A **Copy details** button makes it easy to report a problem. It leaves out names, IP addresses, player IDs, pair keys and room codes.
- Nothing is sent anywhere automatically.

### 5.15 Quick help

Anyone should be able to start a game they've never played after a few seconds of help.

- **One card per game:** a short looping animation and at most three short lines: the goal, what you do on your turn, and how it ends.
- **The animation** lasts 5 to 8 seconds and shows a finger making real moves on a small copy of the game's own board. It plays a scripted list of moves through the game's normal rules and view, so there are no videos to download and it can't drift out of date. With reduced motion on, it becomes two or three still pictures.
- **Before a game:** the card appears the first time you play that game on this phone. A setting changes this to Always or Never.
- **Online:** each player sees the card only if their own setting calls for it. The game and its timer start when both have tapped Ready, or after 20 seconds. The other player sees "Reading the rules…".
- **Same screen:** one card for both players. **Computer:** it waits until you're ready.
- **From the main menu:** "How to play" lists all 12 games, and tapping one opens its card with a button to try it against the computer.
- **From the pause menu:** the card for the current game.
- Touch games also show the gesture itself: how to hold, aim and flick in Darts, and how to tap in Shooting Gallery.
- **How it's made:** each game has a `demo.js` with a starting position and a list of moves. A test plays every one through the rules, so a rule change can't leave a wrong demo behind.

## 6. Screens

1. **Menu:** Host, Join, Same screen, Computer, Continue match, recent friends, Daily, Records, How to play, Settings, About
2. **Set up:** format, difficulty or names, game options
3. **Connect:** show the room code and QR code, enter a code, or wait for a recent friend
4. **Ban:** all 12 games as tiles, with Confirm and Skip
5. **Choose the next game:** available, played, banned and locked games, plus Surprise me
6. **Game:** both players and the match score on top, board in the middle, actions within thumb reach below
7. **Game result:** points won, the running score, who chooses next
8. **Rock Paper Scissors,** when 3.6 calls for it
9. **Match result:** final score, game-by-game summary, rematch
10. **Daily challenge** and **Records**
11. **Quick help:** before a game, from the menu and from the pause menu (see 5.15)
12. **About:** the author, privacy, credits, license, version and a link to the code

**Pages and dialogs:** setup, Join, Daily and Records are pages with a Back button. Settings, How to play, About and other quick visits are dialogs over the menu. Every dialog that's only for looking ends with the same plain Close button at the bottom, and a tap outside or Escape also closes it. A paused game, a result and a question can only be answered. Green always means going ahead with something, never closing.

On menus that can be longer than the phone, the title and the main buttons stay in place and only the middle scrolls.

A single game skips 4, 5 and 9. Full Dozen and Playlist skip 4, and Playlist also skips 5.

## 7. Replay features

- **Friend record:** lifetime match score against each online opponent, plus best and worst games. Kept on each phone and matched by player ID. Computer results are kept separately; same-phone results aren't recorded. A single game counts as one match, and so does a whole series. A game someone walked out of counts for the match only. The latest 5,000 results are kept.
- **Daily challenge:** the same three games and setups for everyone, against the Normal computer, with a result to share as text. The first finished attempt counts. It's made from the date alone, so it needs no server: three games of different types, in the player's own calendar day. The same moves also meet the same dice and the same replies. An unfinished one can be continued until midnight, and it can be replayed for fun.
- **Backup:** Safari can delete a website's saved data after about a week without a visit if it isn't installed, and clearing browser data always does. Records offers a backup to copy or save as a file, and a way to restore it. Restoring merges rather than overwrites. Friends come back too, if the phone hasn't met anyone new since. The backup contains the player ID and pair keys, so the screen says to keep it private.
- **Quick rematch** after every match.
- **Reactions** in online games: six faces behind the smiley next to the turn text, and on the result. They pop up by the sender's name for a few seconds, at most one every second and a half, and never touch the game or its clock. Settings can turn them off.

**Ideas for later:** twist cards, one wager per match, computer characters with a boss run through all 12, unlockable themes, and more games. Shuffleboard and Penalty Shootout are first in line, followed by Bowling.

## 8. Tests

For every game:
- its rules, including each way to win, lose and draw
- random full games always finish, and only legal moves are accepted
- two copies fed the same events always end up identical
- `viewFor` never contains the other side's secrets

For the shell:
- scoring, bans and skipped bans, choosing, the Strategy limit, early finish
- who starts each game, Rock Paper Scissors, level matches
- events that arrive late, twice or out of order
- a third person can't join, with a room code or in a pair room
- malformed, oversized and unexpected messages are ignored
- records, undo and the daily challenge
- backup and restore, including restoring over existing records
- the service worker's file list is complete
- Back does the right thing on every screen, with and without a dialog open

## 9. Open questions

- **A relay for blocked connections.** Some mobile networks block direct connections between phones, and there's no fallback. A relay (TURN) needs credentials, and any placed in a public static site can be copied. Prefer a provider with short-lived credentials, which needs a tiny helper service, or a strict usage cap.
- **The Trystero version.** Online play loads version 0.20.0 with the torrent strategy from a CDN, so it depends on both. Try newer versions and other strategies on real phones before switching.
- **Vanishing Tic-Tac-Toe between strong players.** In 300 simulated rounds, two Normal computers were even, but between two Hard ones the starter won 87%. Each player starts one round, so it evens out, but the third is then largely settled by the Rock Paper Scissors throw.
