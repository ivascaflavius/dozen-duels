# Dozen Duels

Quick two-player games for a phone: online with a friend, on one phone, or against the computer. Twelve games, and matches that run across several of them. See [SPEC.md](SPEC.md).

**Built so far (stages 1 to 5):** all twelve games: Tic-Tac-Toe, Four in a Row, Dots and Boxes, Nine Men's Morris, Reversi, Checkers, Pig, Memory Match, Dominoes, Sea Battle, Darts and Shooting Gallery. Play them online, on one phone or against the computer, as single games, a Quick 5, a Ten, a Full Dozen or your own playlist. Each game has a short animated guide. People who have played online before can meet again without a code. There's a daily challenge, records with a backup, and undo against the computer. It can be installed, and everything except online play works offline.

## Run it

No build step. Serve the folder with any static server and open it:

```
python3 -m http.server 4173
```

## Test it

```
npm test
```

Needs Node 22 or later. There's nothing to install.

To try online play on one computer, open `http://localhost:4173` in one window and `http://127.0.0.1:4173` in another. The browser treats them as two different players.

## Publish it

Pushing to `main` runs the tests and publishes to GitHub Pages if they pass. In the repository, Settings > Pages > Source must be "GitHub Actions".

Change `APP_VERSION` in `js/version.js` whenever messages, events or game states change shape. Two phones must be on the same version to play. When you add a file, list it in `sw.js` too; a test checks this.

Local copies don't use the offline copy, so edits always show. Add `?sw` to the address to try it.

## Where things are

- `js/games/`: one folder per game, with its rules, computer player, view and the short demo shown in its guide
- `js/shell/`: everything the games share. `match.js` and `series.js` run a match of several games, `session.js` runs a game, `sync.js` and `link.js` keep two phones the same, and `network.js` is the only file that talks to [Trystero](https://github.com/dmotz/trystero)
- `js/main.js`: menus, dialogs and startup
- `js/extras.js`: the daily challenge, records, backup and install screens
- `sw.js`: the offline copy. Publishing stamps it, so phones notice each new version
- `js/text.js`: all wording
