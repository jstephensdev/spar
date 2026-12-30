# Spar

**An adaptive chess opponent that plays just above your level.**

A good sparring partner doesn't let you win every game, and doesn't crush you either. Spar tracks your rating and sets its bot slightly above it, so every game is a stretch, but a winnable one. Play a 15-minute game, then replay it move by move to see where it was won or lost.

[Play Spar](https://chess-spar.netlify.app/)

## Features

- **Adaptive opponent:** a weakened Stockfish that follows your rating and makes believable mistakes.
- **15-minute games:** only you are on the clock.
- **Glicko-2 rating:** moves quickly while Spar learns your level, then settles.
- **History and replay:** filter your latest 1,000 games, and step through any of them with your clock times.
- **Accessible:** built to WCAG 2.2 AA. Play with a mouse, touch, the keyboard or a screen reader, or type your moves.
- **Installable and offline:** add Spar to your home screen, on a phone or desktop.
- **Local-first:** no account and no server. Back up your games, or download them as PGN.

Pick how hard you want to be pushed in Settings:

| Mode | Bot strength | You should win about |
|---|---|---|
| Warm-up | Your rating | 50% |
| Spar | +75 | 40% |
| Challenge | +175 | 27% |

## How it works

Stockfish suggests several moves, and Spar picks among them with controlled randomness, choosing weaker ones more often at lower ratings. Your rating is updated after every game, and the bot's strength follows it. The [adaptive bot spec](docs/specs/adaptive-bot.md) has the details.

## Run it yourself

You only need [Docker](https://www.docker.com/).

```bash
git clone https://github.com/jstephensdev/spar.git
cd spar
docker compose up -d --build web
```

Then open http://localhost:8080. After that, start and stop it from Docker Desktop, or with `docker compose start web` and `docker compose stop web`.

## Documentation

- [CONTRIBUTING.md](CONTRIBUTING.md): how to work on Spar
- [DESIGN.md](DESIGN.md): why it's built this way
- [Specs](docs/specs/README.md): what each feature does
- [Standards](docs/standards.md): accessibility and responsive design

Built with TypeScript, React, Vite, chess.js, Stockfish, IndexedDB and Docker.

## Roadmap

- [ ] **Small improvements** from continued testing
- [ ] **Fix the 2200 level:** it plays about 150 points too strong (see the [known issue](docs/specs/adaptive-bot.md#notes))
- [ ] **Compare with real play:** check that players' scores match the expected ones for each mode

Later ideas:

- Engine analysis in replay: evaluation graph, flagged mistakes
- Automatic difficulty variety (a mix of stretch, even and challenge games)
- Other time controls, including a longer or untimed mode
- Maia, a neural network trained on human games, as another bot
- Rating history chart
- Move and capture sounds, board themes
- A backend for accounts and sync

## Articles

- [Spar: A Weekend Challenge](https://dev.to/jstephensdev/spar-a-weekend-challenge-1ipj): how it was planned and built
- [Calibrating Spar's bot](https://dev.to/jstephensdev/calibrating-spars-bot-1mi9): how the bot's strength was measured and corrected

## License and credits

Spar is licensed under the [GNU General Public License v3.0](LICENSE).

- [Stockfish](https://stockfishchess.org/), the chess engine behind the bot (GPL-3.0)
- [Stockfish.js](https://github.com/nmrugg/stockfish.js), its WebAssembly port by Nathan Rugg (GPL-3.0)
- [chess.js](https://github.com/jhlywa/chess.js), chess rules and move validation
