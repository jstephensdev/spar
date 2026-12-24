# Spar

**An adaptive chess opponent that plays just above your level.**

Spar is a web app for playing 15-minute chess games against a bot that adapts to your rating. Pick how hard you want to be pushed, play a timed game, then replay it move by move to see where it was won or lost.

[Play Spar](https://chess-spar.netlify.app/)

> **Status:** version 1 is live. Testing and small improvements continue. See the [roadmap](#roadmap).

---

## Why Spar?

A good sparring partner doesn't let you win every game, and doesn't crush you either. They play just hard enough to make you better. Spar tracks your rating and sets the bot slightly above it, so every game is a stretch, but a winnable one.

## Features

- **Adaptive opponent:** the bot's strength follows your rating, using a weakened Stockfish engine with human-like move choices and timing.
- **Choose your challenge:** pick a mode in Settings:

  | Mode | Bot strength | You should win about |
  |---|---|---|
  | Warm-up | Your rating | 50% |
  | Spar | +75 | 40% |
  | Challenge | +175 | 27% |

- **15-minute games:** a 15+0 clock, with every way a game can end handled correctly.
- **Glicko-2 rating:** moves quickly while Spar is still learning your level, then settles.
- **Game history:** your latest 1,000 games are saved and grouped by month, 20 to a page. Filter them by result, difficulty or your color.
- **Replay:** step through any saved game, or play it back, with your clock as it stood at each move.
- **Accessible:** built to WCAG 2.2 AA. Play with a mouse, the keyboard, or a screen reader, or type your moves in algebraic notation.
- **Mobile-friendly:** a responsive layout from small phones to desktops, with tap-to-move on touch screens.
- **Installable and offline:** add Spar to your home screen and play without a connection.
- **Local-first:** everything runs in your browser. No account, no server. Save a backup and restore it at any time, or download your games as PGN.

## How it works

1. **Rating:** Spar keeps a Glicko-2 rating for you, updated after every game.
2. **Target:** each game, the bot's target rating is your rating plus the offset for the mode you picked.
3. **Moves:** Stockfish suggests several candidate moves. Spar chooses among them with controlled randomness, picking weaker moves more often at lower ratings, so the bot makes believable mistakes instead of playing perfectly or randomly.
4. **Timing:** only you are on the clock. The bot takes about a second per move.

## Design

Each feature's behavior is written as numbered acceptance criteria, and tests name the criteria they cover.

- [DESIGN.md](DESIGN.md): overview, key decisions and milestones
- [Specs](docs/specs/README.md): what Spar does, feature by feature
- [Standards](docs/standards.md): accessibility (WCAG 2.2 AA) and responsive design
- [Engineering](docs/engineering.md): testing, Docker and deployment

## Tech stack

| | |
|---|---|
| Language / UI | TypeScript, React, Vite |
| Chess rules | [chess.js](https://github.com/jhlywa/chess.js) |
| Engine | [Stockfish](https://stockfishchess.org/) (WebAssembly, in a Web Worker) |
| Rating | Glicko-2 (implemented from scratch) |
| Storage | IndexedDB (plain browser API, no wrapper library) |
| Offline / install | PWA (vite-plugin-pwa) |
| Code quality | ESLint, Prettier, TypeScript strict mode |
| Testing | Vitest, Playwright, axe-core |
| Containers | Docker (dev setup, test runner and nginx production image) |
| Hosting | Netlify |

## Roadmap

Version 1 is complete:

- [x] **1. Board and pieces:** a hand-built board with legal moves and promotion
- [x] **2. Bot opponent:** play a full game against Stockfish
- [x] **3. Clock and game endings:** 15+0 games that end correctly every way they can
- [x] **4. Save and replay:** game history, replay view, backups, install and offline play
- [x] **5. Adaptive bot:** Glicko-2, difficulty modes and a calibrated, weakened bot
- [x] **6. Polish and deploy:** live demo

Next:

- [ ] **Small improvements** from continued testing, like the pages and filters added to Past games
- [ ] **Fix the 2200 level:** it plays about 150 points too strong. The other 12 levels measured within about 100 points of their ratings (see the [known issue](docs/specs/adaptive-bot.md))
- [ ] **Compare with real play:** check that players' scores match the expected ones for each mode

Bigger possibilities are in [Later ideas](DESIGN.md#later-ideas).

## Articles

- [Spar: A Weekend Challenge](https://dev.to/jstephensdev/spar-a-weekend-challenge-1ipj): how it was planned and built
- [Calibrating Spar's bot](https://dev.to/jstephensdev/calibrating-spars-bot-1mi9): how the bot's strength was measured and corrected

## Getting started

You only need Docker.

```bash
docker compose up --build -V dev
```

The other commands (tests, production image) are in [CLAUDE.md](CLAUDE.md#commands). Spar runs at fixed addresses:

| | Address |
|---|---|
| Development server | `http://localhost:5173` |
| Production image | `http://localhost:8080` |

Games are stored in your browser, separately for each address, so keep to these ports. To move games between them, save a backup in Settings and restore it.

Installing and offline play work in the production image (`docker compose up --build web`), not on the development server.

## Project structure

```
src/
  board/     chess board and pieces (React)
  game/      game state, clock, game endings
  engine/    Stockfish worker and bot move selection
  rating/    Glicko-2
  storage/   game storage (IndexedDB)
  replay/    game history and replay (React)
  app/       screens and routing (React)
tests/
  unit/      unit and component tests, by feature
  e2e/       end-to-end tests (Playwright)
```

## License

Spar is licensed under the [GNU General Public License v3.0](https://www.gnu.org/licenses/gpl-3.0.html).

## Credits

- [Stockfish](https://stockfishchess.org/), the chess engine behind the bot (GPL-3.0)
- [Stockfish.js](https://github.com/nmrugg/stockfish.js), its WebAssembly port by Nathan Rugg (GPL-3.0)
- [chess.js](https://github.com/jhlywa/chess.js), chess rules and move validation