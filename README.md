![Dozen Duels: twelve quick games for two](art/cover.png)

# Dozen Duels

Twelve quick two-player games for your phone. Play a friend online, share one screen, or take on the computer.

### [▶ Play it now](https://ivascaflavius.github.io/dozen-duels/)

Nothing to download and no account. It runs in the browser, and you can install it from there to play offline.

| | | | |
|---|---|---|---|
| ![The main menu](art/menu.webp) | ![A game of Reversi](art/reversi.webp) | ![A game of Sea Battle](art/sea-battle.webp) | ![A game of Darts](art/darts.webp) |

## The games

| Type | Games |
|---|---|
| **Quick classics** | Tic-Tac-Toe, Four in a Row, Dots and Boxes |
| **Strategy** | Nine Men's Morris, Reversi, Checkers |
| **Luck and memory** | Pig, Memory Match |
| **Hidden information** | Dominoes, Sea Battle |
| **Touch skill** | Darts, Shooting Gallery |

Eight of them have a second style that changes one thing:

- **Tic-Tac-Toe, Vanishing:** a fourth mark makes your oldest one disappear.
- **Four in a Row, Pop Out:** pull your own disc out of the bottom row, and everything above slides down.
- **Dots and Boxes, Treasure:** three boxes hold gold and are worth three.
- **Nine Men's Morris, Five Men's:** a smaller board and five pieces each, so it's quicker.
- **Checkers, Giveaway:** be first to lose all your pieces.
- **Memory Match, Shuffle:** two cards that don't match swap places.
- **Sea Battle, Salvo:** one shot for each ship you have left, all fired together.
- **Darts, Countdown:** from 101 to exactly zero.

Each one has a short animated guide, so you can start a game you've never played.

## Ways to play

- **Online:** one player hosts and the other types a five-character code or scans a QR code. After that, you can meet again without a code. Send each other quick reactions while you play. The two devices connect directly, with no game server in between.
- **Same screen:** take turns on one phone, tablet or computer. Games with secrets cover the screen while you hand it over.
- **Computer:** Easy, Normal or Hard. It never peeks.

Play a single game, or make a match of it:

- **Quick 5** or **Ten:** each player bans a game in secret, then the loser of each game picks the next one.
- **Full Dozen:** all twelve.
- **Playlist:** your own list, in your own order.

A win is 3 points, a draw is 1 each, and the last game counts double.

There's also a **daily challenge** that's the same for everyone, and **records** against each friend, with a backup you can save.

## Good to know

- Both players need the same version. The game looks for updates before you go online.
- Some mobile networks block direct connections between players. If you can't connect, try Wi-Fi.
- Names, matches and records stay on your device. Playing online shows your internet address to the other player and to the services that help you find each other.

## Run it yourself

There's no build step and nothing to install. Serve the folder and open it:

```
python3 -m http.server 4173
```

To try online play on one computer, open `http://localhost:4173` in one window and `http://127.0.0.1:4173` in another. The browser treats them as two different players.

Run the tests with Node 22 or later:

```
npm test
```

### Change it

[SPEC.md](SPEC.md) explains the rules of every game and how it all works. In short:

- `js/games/`: one folder per game, with its rules, computer player, screen and guide
- `js/shell/`: everything the games share, such as matches, scoring, online play and sound
- `js/main.js` and `js/extras.js`: menus and dialogs
- `js/text/`: all wording, in English and Romanian
- `art/`: the cover and the screenshots above

Two things to remember:

- Change `APP_VERSION` in `js/version.js` whenever messages, moves or saved games change shape.
- List new files in `sw.js`, so they work offline. A test checks this.

Local copies skip the offline copy, so your edits always show. Add `?sw` to the address to try it.

### Publish it

Pushing to `main` runs the tests and publishes to GitHub Pages if they pass. In the repository, Settings > Pages > Source must be "GitHub Actions". In your own copy, change the web addresses in `index.html` and `js/extras.js` too.

## Credits

An idea by [Flavius Ivașca](https://github.com/ivascaflavius), expanded and built using AI.

Online play uses [Trystero](https://github.com/dmotz/trystero) by Dan Motzenbecker, under the MIT license.

## License

[MIT](LICENSE). Use it, change it and share it.
