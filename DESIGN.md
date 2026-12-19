# Spar — Design

> An adaptive chess opponent that plays just above your level.

Spar is a web app for playing timed chess games against a bot whose strength adapts to your rating. Games are saved locally and can be replayed move by move.

This is the design overview for version 1. The details are in:
- [`docs/specs/`](docs/specs/README.md): what each feature does, as numbered, testable acceptance criteria
- [`docs/standards.md`](docs/standards.md): accessibility and responsive-design rules every feature must meet
- [`docs/engineering.md`](docs/engineering.md): code structure, testing, Docker and deployment

Specs are kept up to date with the code: when behavior changes, its spec changes in the same pull request.

## Goals

- Play a full **15-minute (15+0)** game against a bot, in the browser. Only the player is on the clock.
- The bot adapts to the player's **Glicko-2 rating** and plays slightly **above** it by default, so the player is stretched rather than coasting.
- Games are **stored locally** (the latest 1,000) and can be **replayed**, including clock times.
- **Accessible:** meets **WCAG 2.2 Level AA**. A whole game can be played with only a keyboard or a screen reader.
- **Mobile-friendly:** responsive and mobile-first, from a 320 px phone to a desktop, and an **installable PWA** that works offline.
- **Runs in Docker** for development, testing and production-like builds.
- Clean, tested, well-structured code that is pleasant to read on GitHub.

## Non-goals (v1)

- Lessons, puzzles or structured teaching content
- Accounts, a backend, or syncing across devices
- Playing against other people
- Engine analysis or evaluation graphs in replay
- Opening books, premoves, takebacks, draw offers
- Native iOS or Android apps

## Key decisions

| Area | Decision | Why |
|---|---|---|
| Platform | Web app, local-only, no backend | Keeps the focus on the bot; nothing to host or secure |
| Language / UI | TypeScript, React, Vite | Typed, fast tooling, widely understood |
| Rules | chess.js is the single source of truth; Stockfish only suggests moves | Stockfish's UCI interface can't validate moves, report how a game ended, or produce notation |
| Engine | Stockfish (WebAssembly, lite single-threaded) in a Web Worker | Strong and free; keeps the UI responsive while it thinks |
| Board | Built from scratch, with its own SVG pieces | Shows frontend skill; full control over accessibility and touch |
| Rating | Glicko-2 | Tracks uncertainty, so a new player's rating settles within 5–10 games |
| Difficulty | Player picks a mode in Settings, set above their rating; it stays until changed | People improve fastest when stretched; the player stays in control |
| Time control | 15+0, on the player's clock only | Matches the original inspiration; one time control keeps calibration simple |
| Timeouts | Running out of time is always a loss | Only the player has a clock, so one simple rule is enough |
| Interruptions | The clock pauses when the app is hidden; games resume after closing | A phone call shouldn't lose a game; personal app, no one to cheat |
| Storage | Plain IndexedDB, no wrapper library | Small needs; no dependency; a chance to learn the platform API |
| Game format | PGN with `%clk` clock comments | Standard; games open in other chess tools |
| Accessibility | WCAG 2.2 AA | Chess apps are often unusable without a mouse or sight |
| Mobile | Mobile-first, installable PWA | Most casual chess is on phones; installing protects games from Safari's 7-day data deletion |
| Development | Test-driven: red, green, refactor, starting from each spec criterion | Criteria become tests first, so code is tested by construction |
| Containers | Docker for dev, tests and an nginx production image | Repeatable environment; all tests run locally before every push |
| Hosting | Netlify, deployed by the project owner | Static hosting that can set the headers Spar needs |
| License | GPL-3.0 | Required to bundle Stockfish (GPL-3.0) |

## Architecture

- **chess.js** referees every game. **Stockfish** runs in a Web Worker and only suggests the bot's moves, through a `BotPolicy` interface.
- Core logic (`game/`, `engine/`, `rating/`, `storage/`) is plain TypeScript with no React, and is unit-tested on its own.
- Storage sits behind a `GameRepository` interface, so a backend could be added later without changing the UI.

Folder layout and tooling: [Engineering](docs/engineering.md). Screens: [App flow](docs/specs/app-flow.md).

## Milestones

A milestone is done when its specs' criteria pass, the [standards](docs/standards.md) are met for what it adds, and it works on a phone as well as a desktop.

| # | Milestone | Specs | Done when |
|---|---|---|---|
| 1 | Board + pieces | [Board](docs/specs/board.md) | Both sides can be played legally on one screen, by mouse, touch, keyboard and screen reader, including typed moves (A11Y-05). Runs in Docker |
| 2 | Bot opponent | [Game rules](docs/specs/game-rules.md), [Adaptive bot](docs/specs/adaptive-bot.md) | A full game against full-strength Stockfish |
| 3 | Clock + game endings | [Clock](docs/specs/clock.md), [Game rules](docs/specs/game-rules.md) | A 15+0 game, with a clock for the player, ends correctly in every way it can |
| 4 | Save + replay | [Storage](docs/specs/storage.md), [Replay](docs/specs/replay.md), [PWA](docs/specs/pwa.md) | Games are stored and replayable; export/import works; Spar installs and plays offline |
| 5 | Adaptive bot | [Rating](docs/specs/rating.md), [Adaptive bot](docs/specs/adaptive-bot.md) | Ratings, difficulty modes and the weakened bot are wired up and calibrated |
| 6 | Polish + deploy | — | Deployed to Netlify, with [its source public](docs/engineering.md#licensing); the screen stays awake during a game (RESP-09); complete README, first blog post |

Specs that span milestones tag each criterion with its milestone, such as `[M5]`. [App flow](docs/specs/app-flow.md) grows across milestones 2–5.

The adaptive bot comes after the full game loop on purpose: tuning is much easier with real games to play and replay.

## Later ideas

- Engine analysis in replay: evaluation graph, flagged mistakes
- Automatic difficulty variety (a mix of stretch, even and challenge games)
- Other time controls, including a longer or untimed mode
- Maia (a human-trained neural network) as an alternative `BotPolicy`
- Rating history chart
- Move and capture sounds, board themes
- A backend for accounts and sync

## Open questions

- **Criteria marked _(proposed)_** were filled in to make them testable and haven't been decided. Confirm or change each one before its milestone.
