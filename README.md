# Dozen Duels

Quick two-player games for a phone: online with a friend, on one phone, or against the computer. The plan is 12 games and a match that runs across several of them. See [SPEC.md](SPEC.md).

**Built so far (stage 1):** Tic-Tac-Toe and Sea Battle, one game at a time, in all three modes.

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

Change `APP_VERSION` in `js/version.js` whenever messages, events or game states change shape. Two phones must be on the same version to play.

## Where things are

- `js/games/`: one folder per game, with its rules, computer player and view
- `js/shell/`: everything the games share. `session.js` runs a game, `sync.js` and `link.js` keep two phones the same, and `network.js` is the only file that talks to [Trystero](https://github.com/dmotz/trystero)
- `js/main.js`: menus, dialogs and startup
- `js/text.js`: all wording
