# Spar: design

Why Spar is built the way it is. See the [README](README.md) for what it is, [CONTRIBUTING.md](CONTRIBUTING.md) for how to work on it, and the [specs](docs/specs/README.md) for what each feature does.

## Goals

- Play a full **15-minute (15+0)** game against a bot, in the browser. Only the player is on the clock.
- The bot adapts to the player's **Glicko-2 rating** and plays slightly **above** it by default, so the player is stretched rather than coasting.
- Games are **stored locally** (the latest 1,000) and can be **replayed**, including clock times.
- **Accessible:** meets **WCAG 2.2 Level AA**. A whole game can be played with only a keyboard or a screen reader.
- **Mobile-friendly:** responsive and mobile-first, from a 320 px phone to a desktop, and an **installable PWA** that works offline.
- **Runs in Docker** for development, testing and production-like builds.
- Clean, tested code that's easy to read and change.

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
| Engine | Stockfish (WebAssembly, lite single-threaded) in a Web Worker | Strong and free; keeps the UI responsive while it thinks. About 1.9 MB, and far stronger than any player |
| Board | Built from scratch, with its own SVG pieces | Full control over accessibility and touch |
| Rating | Glicko-2 | Tracks uncertainty, so a new player's rating settles within 5–10 games |
| Difficulty | Player picks a mode in Settings, set at or above their rating; it stays until changed | People improve fastest when stretched; the player stays in control |
| Time control | 15+0, on the player's clock only | Matches the original inspiration; one time control keeps calibration simple |
| Timeouts | Running out of time is always a loss | Only the player has a clock, so one simple rule is enough |
| Interruptions | The clock pauses when the app is hidden; games resume after closing | A phone call shouldn't lose a game; personal app, no one to cheat |
| Storage | Plain IndexedDB, no wrapper library | Small needs; no dependency |
| Game format | PGN with `%clk` clock comments | Standard; games open in other chess tools |
| Accessibility | WCAG 2.2 AA | Chess apps are often unusable without a mouse or sight |
| Mobile | Mobile-first, installable PWA | Most casual chess is on phones, and an installed app works offline |
| Development | Test-driven: red, green, refactor, starting from each spec criterion | Criteria become tests first, so code is tested by construction |
| Containers | Docker for dev, tests and an nginx production image | Repeatable environment |
| Hosting | Netlify, deployed by the project owner | Static hosting that can set the headers Spar needs |
| License | GPL-3.0 | Required to bundle Stockfish (GPL-3.0). The site sends Stockfish to every visitor, so the app links to its credits and licenses (`FLOW-13`) |
| Build order | The adaptive bot came after the full game loop | Tuning is much easier with real games to play and replay |

## Architecture

- **chess.js** referees every game. **Stockfish** runs in a Web Worker and only suggests the bot's moves, through a `BotPolicy` interface.
- The core logic (`game/`, `engine/`, `rating/`, `storage/`) is plain TypeScript, with its own unit tests. The React screens use it, but it never uses React, so the rules of the app don't depend on how it looks.
- Storage sits behind a `GameRepository` interface, so a backend could be added later without changing the UI.

Screens: [App flow](docs/specs/app-flow.md).

### Security headers

The production image and Netlify send the same headers:

- **Cross-origin isolation** (`Cross-Origin-Opener-Policy`, `Cross-Origin-Embedder-Policy`): a multi-threaded Stockfish would need it.
- **Content Security Policy:** allows only Spar's own files. `'wasm-unsafe-eval'` lets Stockfish run.
